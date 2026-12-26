/* Koncani turnirji zveze iz Stupe brez admina.

   Tece po isti poti kot stran /uvoz (UvozStupeStoritev): predogled, odlocitve, uvoz nad
   istim posnetkom. Admina nadomesti samo tam, kjer je odgovor en sam:
   - osebo poveze z igralcem, kadar na istega kazeta dva podatka (VarneOdlocitve),
   - prazen turnir iz koledarja prevzame, kadar ga predogled sam predlaga.
   Vsak drug dvom turnir pusti neuvozen in v porocilu; admin ga uvozi na strani /uvoz.

   Turnir, ki mu pri Stupi se manjkajo izidi, pocaka na naslednji zagon: uvozeno tekmovanje
   je samo za branje in nepopolnega bi moral nekdo uvoziti znova. Po DNI_CAKANJA se uvozi
   tudi tak, ker vir neodigranih tekem ne pobrise. */
package si.turnirko.uvoz.stupa;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Stream;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import com.fasterxml.jackson.databind.JsonNode;

import si.turnirko.dto.IzidUvozaDto;
import si.turnirko.dto.PorociloSamodejnegaUvozaDto;
import si.turnirko.dto.PorociloSamodejnegaUvozaDto.Stanje;
import si.turnirko.dto.PorociloUvozaDto;
import si.turnirko.dto.PredogledUvozaDto;
import si.turnirko.dto.UvozDogodekDto;
import si.turnirko.dto.UvozZahtevaDto;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.modeli.Igralec;
import si.turnirko.modeli.Spol;
import si.turnirko.modeli.Turnir;
import si.turnirko.modeli.UvozZagon;
import si.turnirko.pomozno.OdtisOsebe;
import si.turnirko.repozitoriji.TurnirRepozitorij;

@Service
class SamodejniTurnirjiStoritev {

    private static final Logger dnevnik = LoggerFactory.getLogger(SamodejniTurnirjiStoritev.class);

    static final int DNI_CAKANJA = 10;
    /* Povezava osebe lahko odpre novo vprasanje (dve osebi za istega igralca); vec kot
       toliko krogov pomeni, da se vprasanja ne iztecejo. */
    private static final int KROGOV = 3;

    private final UvozStupeStoritev uvoz;
    private final VarneOdlocitve varne;
    private final StupaOdjemalec odjemalec;
    private final TurnirRepozitorij turnirji;
    private final VodenoVTurnirku vodeno = VodenoVTurnirku.privzeto();

    @Value("${turnirko.uvoz.posnetki:./podatki/stupa-posnetki}")
    private String mapaPosnetkov;

    SamodejniTurnirjiStoritev(UvozStupeStoritev uvoz, VarneOdlocitve varne, StupaOdjemalec odjemalec,
                              TurnirRepozitorij turnirji) {
        this.uvoz = uvoz;
        this.varne = varne;
        this.odjemalec = odjemalec;
        this.turnirji = turnirji;
    }

    /* dogodki: seznam sezone pri Stupi; obdelajo se turnirji, koncani od dneva od do vceraj. */
    List<PorociloSamodejnegaUvozaDto.Turnir> uvozi(List<UvozDogodekDto> dogodki, boolean poskus, LocalDate danes,
                                                    LocalDate od, String izvedel) {
        List<PorociloSamodejnegaUvozaDto.Turnir> r = new ArrayList<>();
        for (UvozDogodekDto d : dogodki) {
            LocalDate konec = d.konec() != null ? d.konec() : d.zacetek();
            if (!"TURNIR".equals(d.vrsta()) || konec == null || !konec.isBefore(danes) || konec.isBefore(od)
                    || d.idVodenega() != null || vodeno.neUvazaj().containsKey(d.id())) {
                continue;
            }
            try {
                Optional<PorociloSamodejnegaUvozaDto.Turnir> t = d.idTurnir() != null
                        ? spremenjen(d, konec, poskus)
                        : Optional.of(nov(d, konec, poskus, danes, izvedel));
                t.ifPresent(r::add);
            } catch (RuntimeException e) {
                dnevnik.error("Samodejni uvoz dogodka {} ni uspel", d.id(), e);
                r.add(vrstica(d, konec, Stanje.NAPAKA, null, List.of(String.valueOf(e.getMessage())), List.of()));
            }
        }
        return r;
    }

    // ---------- Nov turnir ----------

    private PorociloSamodejnegaUvozaDto.Turnir nov(UvozDogodekDto d, LocalDate konec, boolean poskus,
                                                   LocalDate danes, String izvedel) {
        String oznaka = uvoz.posnemiNov(d.id(), false);
        PosnetekDogodka p = uvoz.posnetek(d.id(), oznaka);
        if (p.tekme().stream().noneMatch(t -> veljavna(p, t) && odigrana(t))) {
            return vrstica(d, konec, Stanje.CAKA_IZIDE, null, List.of("Pri Stupi ni še nobenega izida."), List.of());
        }
        List<String> manjka = manjka(p);
        if (!manjka.isEmpty() && !konec.isBefore(danes.minusDays(DNI_CAKANJA))) {
            return vrstica(d, konec, Stanje.CAKA_IZIDE, null, manjka, List.of());
        }
        Optional<String> odigran = zeVTurnirku(p, d.zacetek() != null ? d.zacetek() : konec, konec);
        if (odigran.isPresent()) {
            return vrstica(d, konec, Stanje.CAKA_ADMINA, null, List.of("V Turnirku je v teh dneh že turnir »"
                    + odigran.get() + "« z večino istih igralcev. Uvoz bi ga podvojil in rating štel dvakrat."),
                    List.of());
        }
        List<Turnir> izKoledarja = uvoz.kandidatiPrevzema(p).stream().map(PrevzemKoledarja.Kandidat::turnir)
                .filter(PrevzemKoledarja::izKoledarja).toList();
        List<Turnir> isti = izKoledarja.stream()
                .filter(t -> PrevzemKoledarja.istoTekmovanje(p.ime(), t.getIme())).toList();
        if (!izKoledarja.isEmpty() && isti.size() != 1) {
            return vrstica(d, konec, Stanje.CAKA_ADMINA, null, List.of("Iz imena ni jasno, kateri prazen turnir iz"
                    + " koledarja je to: " + String.join(", ", izKoledarja.stream().map(Turnir::getIme).toList())
                    + "."), List.of());
        }
        Long prevzem = isti.isEmpty() ? null : isti.get(0).getId();

        Map<Long, UvozZahtevaDto.Odlocitev> odlocitve = new LinkedHashMap<>();
        PredogledUvozaDto predogled = uvoz.predogledPosnetka(d.id(), oznaka, zahteva(oznaka, odlocitve, prevzem));
        Map<Long, IdentitetaStupe.Oseba> osebe = ZnaneOsebeStupe.izPosnetka(p);
        List<String> razlogi = new ArrayList<>();
        for (int krog = 0; krog < KROGOV && !predogled.dovoljuje(); krog++) {
            razlogi = dopolni(predogled.porocilo(), osebe, odlocitve);
            if (!razlogi.isEmpty()) {
                break;
            }
            predogled = uvoz.predogledPosnetka(d.id(), oznaka, zahteva(oznaka, odlocitve, prevzem));
        }
        if (!predogled.dovoljuje()) {
            return vrstica(d, konec, Stanje.CAKA_ADMINA, null,
                    razlogi.isEmpty() ? List.of("Predogled uvoza ne dovoli.") : razlogi, List.of());
        }
        if (poskus) {
            return vrstica(d, konec, Stanje.PRIPRAVLJEN, prevzem, List.of(), novi(predogled.porocilo()));
        }
        IzidUvozaDto izid = uvoziSSledjo(d.id(), zahteva(oznaka, odlocitve, prevzem), izvedel, p.zacetek());
        if (izid.izid() != UvozZagon.Izid.USPEH) {
            return vrstica(d, konec, Stanje.NAPAKA, null, List.of("Uvoz ni uspel (" + izid.izid() + ")"
                    + (izid.napaka() == null ? "." : ": " + izid.napaka())), List.of());
        }
        datoteke().shraniOdtis(d.id(), odtisIzidov(p.vseTekme()));
        return vrstica(d, konec, Stanje.UVOZEN, izid.idTurnir(),
                izid.napaka() == null ? List.of() : List.of(izid.napaka()), novi(izid.porocilo()));
    }

    /* Uvoz turnirja preracuna rating sam. Ce se preracun ne izide ali se streznik med njim
       ustavi, ostane sled in preracun ponovi SamodejniUvozStoritev; sled lig, ki jim je
       preracun ze spodletel, mora ostati tudi po uspesnem uvozu turnirja. */
    private IzidUvozaDto uvoziSSledjo(long idDogodka, UvozZahtevaDto zahteva, String izvedel, LocalDate zacetek) {
        PosnetkiSamodejnega datoteke = datoteke();
        boolean cista = datoteke.preracunOd().isEmpty();
        datoteke.zapomniPreracun(zacetek);
        IzidUvozaDto izid = uvoz.uvozi(idDogodka, zahteva, izvedel);
        if (cista && (izid.izid() != UvozZagon.Izid.USPEH || izid.napaka() == null)) {
            datoteke.preracunOpravljen();
        }
        return izid;
    }

    /* Kaj kaze, da turnir pri Stupi se ni vpisan do konca (prazno = nic). Neodigranih tekem
       koncan turnir nima: prosti prehodi pri viru niso tekme (109 dogodkov 2024-2026, izjeme
       so opusceni zrebi, ki po DNI_CAKANJA vseeno gredo v uvoz). Izlocilni del, ki ga se ni,
       se pozna po vec skupinah brez poznejse stopnje. */
    private static List<String> manjka(PosnetekDogodka p) {
        List<String> r = new ArrayList<>();
        List<JsonNode> veljavne = p.tekme().stream().filter(t -> veljavna(p, t)).toList();
        long brezIzida = veljavne.stream().filter(t -> !odigrana(t)).count();
        if (brezIzida > 0) {
            r.add("Tekem brez izida pri Stupi: " + brezIzida + " od " + veljavne.size() + ".");
        }
        Set<Long> odigrane = new HashSet<>();
        veljavne.stream().filter(SamodejniTurnirjiStoritev::odigrana)
                .forEach(t -> odigrane.add(p.stopnjaTekme(t).path("id").asLong()));
        boolean prazenDel = false;
        boolean samoSkupine = false;
        for (JsonNode kategorija : p.kategorije()) {
            List<JsonNode> stopnje = p.stopnjeKategorije(kategorija.path("id").asLong()).stream()
                    .filter(SamodejniTurnirjiStoritev::niIzbrisan).toList();
            prazenDel |= stopnje.stream().anyMatch(s -> !odigrane.contains(s.path("id").asLong()));
            samoSkupine |= stopnje.size() == 1 && p.skupineStopnje(stopnje.get(0).path("id").asLong()).stream()
                    .filter(SamodejniTurnirjiStoritev::niIzbrisan).count() > 1;
        }
        if (prazenDel) {
            r.add("Del tekmovanja pri Stupi nima še nobenega izida.");
        }
        if (samoSkupine) {
            r.add("Pri Stupi so samo skupine, finalnega dela še ni.");
        }
        return r;
    }

    private static boolean niIzbrisan(JsonNode zapis) {
        return !zapis.path("is_deleted").asBoolean(false);
    }

    /* Turnir, ki je v istih dneh v Turnirku ze voden, a s Stupo ni povezan (organizator je
       zreb vpisal rocno): uvoz bi ga zapisal drugic in rating obracunal dvakrat. Pozna se po
       igralcih - ime in kraj sta pri obeh vpisana prosto. Steje polovica manjsega od obeh,
       ker je lahko en dogodek Stupe pri nas voden kot vec turnirjev; razlicna turnirja istega
       konca tedna imata skupnih najvec tretjino (baza, december 2026). */
    private Optional<String> zeVTurnirku(PosnetekDogodka p, LocalDate zacetek, LocalDate konec) {
        Set<String> priStupi = new HashSet<>();
        ZnaneOsebeStupe.izPosnetka(p).values().stream().map(IdentitetaStupe.Oseba::polnoIme).filter(Objects::nonNull)
                .forEach(ime -> priStupi.add(OdtisOsebe.kljucImena(ime)));
        LocalDate od = zacetek.minusDays(PrevzemKoledarja.DNI_ODMIKA);
        LocalDate doKdaj = konec.plusDays(PrevzemKoledarja.DNI_ODMIKA);
        Map<Long, Set<String>> priNas = new HashMap<>();
        Map<Long, String> imena = new HashMap<>();
        Stream.concat(turnirji.prijavljeniVodenih(od, doKdaj).stream(), turnirji.kadriVodenih(od, doKdaj).stream())
                .forEach(v -> {
                    imena.put((Long) v[0], (String) v[1]);
                    priNas.computeIfAbsent((Long) v[0], k -> new HashSet<>())
                            .add(OdtisOsebe.kljucImena(v[2] + " " + v[3]));
                });
        return priNas.entrySet().stream()
                .filter(e -> {
                    long skupnih = e.getValue().stream().filter(priStupi::contains).count();
                    return skupnih > 0 && skupnih * 2 >= Math.min(priStupi.size(), e.getValue().size());
                })
                .map(e -> imena.get(e.getKey())).sorted().reduce((a, b) -> a + "«, »" + b);
    }

    /* Na vprasanja predogleda odgovori, kjer sme; vrne razloge, zaradi katerih mora
       odlociti admin (prazno = na vse je odgovorjeno). */
    private List<String> dopolni(PorociloUvozaDto porocilo, Map<Long, IdentitetaStupe.Oseba> osebe,
                                 Map<Long, UvozZahtevaDto.Odlocitev> odlocitve) {
        List<String> razlogi = new ArrayList<>();
        porocilo.napake().forEach(n -> razlogi.add("Napaka: " + n.vrsta() + " (" + n.stevilo() + ")."));
        porocilo.preverbe().stream().filter(v -> v.obvezna() && !v.ujemanje())
                .forEach(v -> razlogi.add("Ne ujema se z virom: " + v.podrocje() + ", " + v.opis() + "."));
        for (PorociloUvozaDto.Odlocitev o : porocilo.odlocitve()) {
            Optional<Igralec> igralec = odlocitve.containsKey(o.idOsebe()) ? Optional.empty()
                    : varne.igralec(new IdentitetaStupe.Oseba(o.idOsebe(), o.ime(), o.rojstvo(),
                            o.spol() == null ? null : Spol.valueOf(o.spol()), o.licenca(), null, klub(osebe, o)));
            if (igralec.isPresent()) {
                odlocitve.put(o.idOsebe(), new UvozZahtevaDto.Odlocitev(o.idOsebe(), igralec.get().getId(),
                        null, null, null, null));
            } else {
                razlogi.add((o.ime() == null ? "Oseba brez imena" : o.ime()) + ": " + o.razlog());
            }
        }
        return razlogi;
    }

    private static IdentitetaStupe.KlubStupe klub(Map<Long, IdentitetaStupe.Oseba> osebe, PorociloUvozaDto.Odlocitev o) {
        IdentitetaStupe.Oseba oseba = osebe.get(o.idOsebe());
        return oseba == null ? null : oseba.klub();
    }

    private static UvozZahtevaDto zahteva(String oznaka, Map<Long, UvozZahtevaDto.Odlocitev> odlocitve, Long prevzem) {
        return new UvozZahtevaDto(oznaka, List.copyOf(odlocitve.values()), false, prevzem);
    }

    private static List<String> novi(PorociloUvozaDto porocilo) {
        return porocilo.noviIgralci().stream()
                .map(n -> n.ime() + " " + n.priimek() + (n.zanesljivo() ? "" : " (preveri, kaj je ime in kaj priimek)"))
                .toList();
    }

    private static boolean veljavna(PosnetekDogodka p, JsonNode tekma) {
        JsonNode skupina = p.skupina(tekma.path("group_id").asLong());
        return !tekma.path("is_deleted").asBoolean(false) && tekma.path("parent_match_id").asLong(0) == 0
                && (skupina == null || !skupina.path("is_deleted").asBoolean(false));
    }

    private static boolean odigrana(JsonNode tekma) {
        return "SCORED".equals(tekma.path("status").asText());
    }

    // ---------- Ze uvozen turnir ----------

    /* Popravek izida pri viru po uvozu - javljen enkrat. Samodejno se turnir ne uvozi znova:
       ponovni uvoz ga zapise na novo in bi povozil, kar je admin medtem popravil.

       Primerja se odtis IZIDOV, ne zgostitev celega posnetka: Stupa med letom dodaja polja in
       kola vraca v drugem vrstnem redu (OT Muta, decembra 2026: cel posnetek "spremenjen",
       izidi isti). Prvi pregled rocno uvozenega turnirja odtis samo zapise. */
    private Optional<PorociloSamodejnegaUvozaDto.Turnir> spremenjen(UvozDogodekDto d, LocalDate konec, boolean poskus) {
        String prej = datoteke().odtisi().get(String.valueOf(d.id()));
        String zdaj;
        try {
            zdaj = odtisIzidov(odjemalec.tekme(d.id()));
        } catch (IOException e) {
            throw new DomenskaIzjema("Stupa ni dosegljiva: " + e.getMessage());
        }
        if (!poskus && !zdaj.equals(prej)) {
            datoteke().shraniOdtis(d.id(), zdaj);
        }
        return prej == null || prej.equals(zdaj) ? Optional.empty()
                : Optional.of(vrstica(d, konec, Stanje.SPREMENJEN, d.idTurnir(),
                        List.of("Izidi pri Stupi so se po uvozu spremenili."), List.of()));
    }

    /* Odtis vsega, kar odloca o izidu tekem: stanje, zmagovalec, nizi in tocke. */
    static String odtisIzidov(List<JsonNode> tekme) {
        StringBuilder b = new StringBuilder();
        tekme.stream().filter(t -> !t.path("is_deleted").asBoolean(false))
                .sorted(Comparator.comparingLong(t -> t.path("id").asLong())).forEach(t -> {
                    izid(b, t);
                    SrecanjaStupe.urejeni(t.path("sub_matches")).forEach(pod -> izid(b, pod));
                });
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(b.toString().getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 ni na voljo", e);
        }
    }

    private static void izid(StringBuilder b, JsonNode tekma) {
        b.append(tekma.path("id").asLong()).append('|').append(tekma.path("status").asText()).append('|')
                .append(tekma.path("winner").asLong(0));
        SrecanjaStupe.urejeni(tekma.path("participants")).forEach(u -> b.append('|')
                .append(u.path("participant_id").asLong(0)).append(':').append(u.path("sets_won").asInt())
                .append(':').append(u.path("points")).append(':').append(u.path("walkover").asBoolean(false)));
        b.append('\n');
    }

    private PosnetkiSamodejnega datoteke() {
        return new PosnetkiSamodejnega(Path.of(mapaPosnetkov));
    }

    private static PorociloSamodejnegaUvozaDto.Turnir vrstica(UvozDogodekDto d, LocalDate konec, Stanje stanje,
                                                              Long idTurnir, List<String> razlogi, List<String> novi) {
        return new PorociloSamodejnegaUvozaDto.Turnir(d.id(), d.ime(), d.zacetek() != null ? d.zacetek() : konec,
                stanje, idTurnir, List.copyOf(razlogi), List.copyOf(novi));
    }
}
