/* Prenos uradnega zreba iz Stupe na turnir, ki se VODI v Turnirku (samo admin;
   lastnik 22. 12. 2026, pravila v docs/pravila/prenos-zreba-stupa.md).

   Zrebi tekmovanj NTZS morajo uradno nastati v Stupi, turnir pa tece v Turnirku.
   Prvi prenos zapise tekmovanja, prijave, nosilce in skupine z mesti, poznejsi pa
   izlocilni del ali finalne skupine. Drugace kot uvoz (UvozStupeStoritev) turnir
   ostane last organizatorja in se ureja; povezave so v tabelah stupa_* (V85).

   Pravila:
   - Vsaka kategorija je svoja transakcija, vse ali nic: predogled jo zapise in
     razveljavi, prenos potrdi. Oba teceta nad ISTIM posnetkom in po isti kodi.
   - Po zapisu se zreb prebere nazaj iz baze in primerja s posnetkom; ce ni enak,
     se kategorija razveljavi.
   - Zreb se nadomesti samo, dokler se njegov del ni zacel igrati.
   - Izlocilni del stoji na URADNEM vrstnem redu skupin (Prijava.uradnoMesto), tudi
     kadar Turnirko izenacene razvrsti drugace. Uradni red, ki nasprotuje zmagam ali
     je nastal iz drugih izidov, se ne zapise in admin dobi opozorilo. */
package si.turnirko.uvoz.stupa;

import java.io.IOException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.function.Function;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import com.fasterxml.jackson.databind.JsonNode;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import si.turnirko.dto.PorociloUvozaDto;
import si.turnirko.dto.PovezavaStupeDto;
import si.turnirko.dto.PrenosZrebaDto;
import si.turnirko.dto.PrenosZrebaDto.Del;
import si.turnirko.dto.PrenosZrebaDto.ManjkajociIzid;
import si.turnirko.dto.PrenosZrebaDto.StanjeDela;
import si.turnirko.dto.PrenosZrebaDto.VrstaDela;
import si.turnirko.dto.PrenosZrebaZahtevaDto;
import si.turnirko.dto.VrsticaLestviceDto;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.izjeme.NeveljavenVnosIzjema;
import si.turnirko.izjeme.NiNajdenoIzjema;
import si.turnirko.modeli.Dogodek;
import si.turnirko.modeli.FazaTekme;
import si.turnirko.modeli.Igralec;
import si.turnirko.modeli.Prijava;
import si.turnirko.modeli.SistemTekmovanja;
import si.turnirko.modeli.Skupina;
import si.turnirko.modeli.StatusTekme;
import si.turnirko.modeli.StatusTekmovanja;
import si.turnirko.modeli.StupaDogodek;
import si.turnirko.modeli.StupaPrijava;
import si.turnirko.modeli.StupaTekma;
import si.turnirko.modeli.StupaTurnir;
import si.turnirko.modeli.Tekma;
import si.turnirko.modeli.Turnir;
import si.turnirko.modeli.ZunanjaPovezava;
import si.turnirko.repozitoriji.StupaDogodekRepozitorij;
import si.turnirko.repozitoriji.StupaPrijavaRepozitorij;
import si.turnirko.repozitoriji.StupaTekmaRepozitorij;
import si.turnirko.repozitoriji.StupaTurnirRepozitorij;
import si.turnirko.storitve.AnonimizacijaIgralcevStoritev;
import si.turnirko.storitve.IzlocilniZrebStoritev;
import si.turnirko.storitve.LastnistvoStoritev;
import si.turnirko.storitve.RazvrstitevStoritev;
import si.turnirko.storitve.SkupineStoritev;
import si.turnirko.storitve.TekmaStoritev;
import si.turnirko.storitve.Zaklepi;
import si.turnirko.storitve.ZrebStoritev;
import si.turnirko.uvoz.UvozOblike;
import si.turnirko.uvoz.stupa.ZrebStupe.Mreza;
import si.turnirko.uvoz.stupa.ZrebStupe.SkupinaZreba;
import si.turnirko.uvoz.stupa.ZrebStupe.TekmaZreba;

@Service
public class PrenosZrebaStoritev {

    private static final Logger dnevnik = LoggerFactory.getLogger(PrenosZrebaStoritev.class);

    /* Koliko dni od turnirja sme biti dogodek Stupe na seznamu za izbiro. */
    private static final int DNI_ZA_IZBIRO = 14;
    /* Koliko sprememb zreba se izpise poimensko. */
    private static final int NAJVEC_SPREMEMB = 12;

    private static final Pattern LETNIK = Pattern.compile("\\bU\\s*-?\\s*(\\d{1,2})\\b");

    private final UvozStupeStoritev posnetki;
    private final StupaOdjemalec odjemalec;
    private final RepozitorijiUvoza repo;
    private final StupaTurnirRepozitorij stupaTurnirji;
    private final StupaDogodekRepozitorij stupaDogodki;
    private final StupaPrijavaRepozitorij stupaPrijave;
    private final StupaTekmaRepozitorij stupaTekme;
    private final ZrebStoritev zreb;
    private final IzlocilniZrebStoritev izlocilni;
    private final TekmaStoritev tekmeStoritev;
    private final PrepisStupaStoritev prepis;
    private final LastnistvoStoritev lastnistvo;
    private final AnonimizacijaIgralcevStoritev anonimizacije;
    private final RazvrstitevStoritev razvrstitev;
    private final Zaklepi zaklepi;
    private final TransactionTemplate transakcija;

    public PrenosZrebaStoritev(UvozStupeStoritev posnetki, StupaOdjemalec odjemalec, RepozitorijiUvoza repo,
                               StupaTurnirRepozitorij stupaTurnirji, StupaDogodekRepozitorij stupaDogodki,
                               StupaPrijavaRepozitorij stupaPrijave, StupaTekmaRepozitorij stupaTekme,
                               ZrebStoritev zreb, IzlocilniZrebStoritev izlocilni, TekmaStoritev tekmeStoritev,
                               PrepisStupaStoritev prepis, LastnistvoStoritev lastnistvo,
                               AnonimizacijaIgralcevStoritev anonimizacije, RazvrstitevStoritev razvrstitev,
                               Zaklepi zaklepi, PlatformTransactionManager upravitelj) {
        this.posnetki = posnetki;
        this.odjemalec = odjemalec;
        this.repo = repo;
        this.stupaTurnirji = stupaTurnirji;
        this.stupaDogodki = stupaDogodki;
        this.stupaPrijave = stupaPrijave;
        this.stupaTekme = stupaTekme;
        this.zreb = zreb;
        this.izlocilni = izlocilni;
        this.tekmeStoritev = tekmeStoritev;
        this.prepis = prepis;
        this.lastnistvo = lastnistvo;
        this.anonimizacije = anonimizacije;
        this.razvrstitev = razvrstitev;
        this.zaklepi = zaklepi;
        this.transakcija = new TransactionTemplate(upravitelj);
    }

    // ---------------------------------------------------------------------
    // Povezava z dogodkom Stupe
    // ---------------------------------------------------------------------

    public PovezavaStupeDto povezava(Long idTurnir) {
        Turnir turnir = turnir(idTurnir);
        StupaTurnir povezan = stupaTurnirji.findById(idTurnir).orElse(null);
        if (povezan != null) {
            return new PovezavaStupeDto(povezan.getIdDogodkaStupe(), povezan.getIme(), povezan.getPrenesenoOb(),
                    List.of());
        }
        return new PovezavaStupeDto(null, null, null, kandidati(turnir));
    }

    private List<PovezavaStupeDto.Kandidat> kandidati(Turnir turnir) {
        List<JsonNode> dogodki;
        try {
            dogodki = odjemalec.dogodki();
        } catch (IOException e) {
            throw new DomenskaIzjema("Stupa ni dosegljiva: " + e.getMessage());
        }
        LocalDate od = turnir.getDatumZacetka();
        LocalDate konec = turnir.getDatumKonca() != null ? turnir.getDatumKonca() : od;
        record Ocena(PovezavaStupeDto.Kandidat kandidat, int ujemanje, long odmik) {}
        List<Ocena> ocene = new ArrayList<>();
        for (JsonNode d : dogodki) {
            LocalDate z = UvozOblike.datum(d.path("event_start_date").asText(null));
            if ("L".equals(d.path("event_type").asText()) || z == null
                    || (od != null && (z.isBefore(od.minusDays(DNI_ZA_IZBIRO)) || z.isAfter(konec.plusDays(DNI_ZA_IZBIRO))))) {
                continue;
            }
            long id = d.path("id").asLong();
            String ime = UvozOblike.ocisti(d.path("name").asText(null));
            Long zaseden = stupaTurnirji.findByIdDogodkaStupe(id).map(StupaTurnir::getIdTurnir)
                    .or(() -> PovezaveStupe.lokalni(repo.povezave(), ZunanjaPovezava.Vrsta.TURNIR, id)).orElse(null);
            long odmik = od == null ? 0 : Math.abs(ChronoUnit.DAYS.between(od, z));
            // testnega dogodka zveze in dogodka drugega termina se ne predlaga, izbrati ga je mogoce
            boolean mogoc = zaseden == null && od != null && odmik <= PrevzemKoledarja.DNI_ODMIKA
                    && !UvozStupeStoritev.jeTestni(ime);
            ocene.add(new Ocena(new PovezavaStupeDto.Kandidat(id, ime, z,
                    UvozOblike.datum(d.path("event_end_date").asText(null)), d.path("published").asBoolean(false),
                    false, zaseden), mogoc ? PrevzemKoledarja.ujemanje(ime, turnir.getIme()) : -1, odmik));
        }
        ocene.sort(Comparator.comparingInt((Ocena o) -> -o.ujemanje()).thenComparingLong(Ocena::odmik)
                .thenComparing(o -> o.kandidat().id()));
        boolean enolicen = !ocene.isEmpty() && ocene.get(0).ujemanje() > 0
                && (ocene.size() == 1 || ocene.get(1).ujemanje() < ocene.get(0).ujemanje()
                        || ocene.get(1).odmik() > ocene.get(0).odmik());
        List<PovezavaStupeDto.Kandidat> r = new ArrayList<>();
        for (Ocena o : ocene) {
            PovezavaStupeDto.Kandidat k = o.kandidat();
            r.add(enolicen && r.isEmpty() ? new PovezavaStupeDto.Kandidat(k.id(), k.ime(), k.zacetek(), k.konec(),
                    k.objavljen(), true, k.zaseden()) : k);
        }
        return r;
    }

    /* Dogodek Stupe za ta turnir: po prvem prenosu ga doloca povezava. */
    private long dolociDogodek(Long idTurnir, Long izbran) {
        StupaTurnir povezan = stupaTurnirji.findById(idTurnir).orElse(null);
        if (povezan != null) {
            if (izbran != null && !izbran.equals(povezan.getIdDogodkaStupe())) {
                throw new DomenskaIzjema("Turnir je že povezan z drugim dogodkom Stupe (" + povezan.getIme() + ").");
            }
            return povezan.getIdDogodkaStupe();
        }
        if (izbran == null) {
            throw new NeveljavenVnosIzjema("Izberi dogodek v Stupi.");
        }
        stupaTurnirji.findByIdDogodkaStupe(izbran).ifPresent(d -> {
            throw new DomenskaIzjema("Ta dogodek Stupe je že povezan s turnirjem " + d.getIdTurnir() + ".");
        });
        PovezaveStupe.lokalni(repo.povezave(), ZunanjaPovezava.Vrsta.TURNIR, izbran).ifPresent(id -> {
            throw new DomenskaIzjema("Ta dogodek Stupe je v Turnirka že uvožen (turnir " + id + ").");
        });
        return izbran;
    }

    private Turnir turnir(Long idTurnir) {
        Turnir t = repo.turnirji().najdiZLastnistvom(idTurnir)
                .orElseThrow(() -> new NiNajdenoIzjema("Turnir z id " + idTurnir + " ne obstaja."));
        lastnistvo.preveriTurnir(t);
        return t;
    }

    // ---------------------------------------------------------------------
    // Predogled in prenos
    // ---------------------------------------------------------------------

    /* Kaj bi prenos naredil; nic se ne zapise. */
    public PrenosZrebaDto predogled(Long idTurnir, PrenosZrebaZahtevaDto zahteva) {
        turnir(idTurnir);
        long idDogodka = dolociDogodek(idTurnir, zahteva.idDogodkaStupe());
        String oznaka = zahteva.posnetek() != null ? zahteva.posnetek() : posnetki.posnemiNov(idDogodka, true);
        return izvedi(idTurnir, idDogodka, oznaka, zahteva, false);
    }

    /* Prenos nad posnetkom iz predogleda. */
    public PrenosZrebaDto prenesi(Long idTurnir, PrenosZrebaZahtevaDto zahteva) {
        if (zahteva.posnetek() == null) {
            throw new NeveljavenVnosIzjema("Prenos potrebuje posnetek iz predogleda.");
        }
        turnir(idTurnir);
        return izvedi(idTurnir, dolociDogodek(idTurnir, zahteva.idDogodkaStupe()), zahteva.posnetek(), zahteva, true);
    }

    private PrenosZrebaDto izvedi(Long idTurnir, long idDogodka, String oznaka, PrenosZrebaZahtevaDto zahteva,
                                  boolean potrdi) {
        PosnetekDogodka p = posnetki.posnetek(idDogodka, oznaka);
        if (p.jeLiga()) {
            throw new DomenskaIzjema("Dogodek Stupe je liga, žreb pa se prenaša samo na turnir.");
        }
        Map<Long, IdentitetaStupe.Odlocitev> odlocitve = UvozStupeStoritev.odlocitve(zahteva.odlocitve());
        List<JsonNode> kategorije = new ArrayList<>(p.kategorije());
        kategorije.sort(Comparator.comparingInt((JsonNode k) -> k.path("order").asInt())
                .thenComparingLong(k -> k.path("id").asLong()));

        List<PrenosZrebaDto.Kategorija> izidi = new ArrayList<>();
        Map<Long, PorociloUvozaDto.Odlocitev> dvomi = new LinkedHashMap<>();
        Map<Long, PorociloUvozaDto.NovIgralec> novi = new LinkedHashMap<>();
        for (JsonNode kat : kategorije) {
            long idKat = kat.path("id").asLong();
            if (potrdi && zahteva.kategorije() != null && !zahteva.kategorije().contains(idKat)) {
                continue;
            }
            ZrebStupe z = ZrebStupe.preberi(p, kat);
            // predogled prevzem izidov preizkusi, prenos ga izvede samo na adminovo zeljo
            boolean prevzemi = !potrdi || (zahteva.prevzemiIzide() != null && zahteva.prevzemiIzide().contains(idKat));
            Prenos prenos = new Prenos(idTurnir, p, kat, z, odlocitve, prevzemi, oznaka, potrdi);
            izidi.add(prenos.izvedi());
            PorociloUvozaDto porocilo = prenos.porocilo.vDto();
            porocilo.odlocitve().forEach(o -> dvomi.putIfAbsent(o.idOsebe(), o));
            porocilo.noviIgralci().forEach(n -> novi.putIfAbsent(n.idOsebe(), n));
            if (prenos.zapisano) {
                /* Oseba, ki jo je ta kategorija ustvarila, ima zdaj povezavo. Odlocitev »nov
                   igralec« bi jo v naslednji kategoriji (U15 in U17) ustvarila se enkrat. */
                porocilo.noviIgralci().forEach(n -> odlocitve.remove(n.idOsebe()));
            }
        }
        dvomi.keySet().forEach(novi::remove);
        return new PrenosZrebaDto(idDogodka, p.ime(), oznaka, izidi, List.copyOf(dvomi.values()),
                List.copyOf(novi.values()));
    }

    /* Prenos ene kategorije v svoji transakciji. */
    private final class Prenos {
        private final Long idTurnir;
        private final PosnetekDogodka p;
        private final JsonNode kat;
        private final ZrebStupe z;
        private final Map<Long, IdentitetaStupe.Odlocitev> odlocitve;
        private final boolean prevzemiIzide;
        private final String oznaka;
        private final boolean potrdi;

        private final PorociloUvoza porocilo = new PorociloUvoza();
        private final List<Del> deli = new ArrayList<>();
        private final List<ManjkajociIzid> manjkajoci = new ArrayList<>();
        private final List<String> opozorila = new ArrayList<>();
        private boolean cakaOdlocitev = false;
        private boolean zapisano = false;
        private Long idDogodek;

        Prenos(Long idTurnir, PosnetekDogodka p, JsonNode kat, ZrebStupe z,
               Map<Long, IdentitetaStupe.Odlocitev> odlocitve, boolean prevzemiIzide, String oznaka, boolean potrdi) {
            this.idTurnir = idTurnir;
            this.p = p;
            this.kat = kat;
            this.z = z;
            this.odlocitve = odlocitve;
            this.prevzemiIzide = prevzemiIzide;
            this.oznaka = oznaka;
            this.potrdi = potrdi;
        }

        PrenosZrebaDto.Kategorija izvedi() {
            idDogodek = stupaDogodki.findByIdKategorijeStupe(z.idKategorije).map(StupaDogodek::getIdDogodek).orElse(null);
            opozorila.addAll(z.opozorila());
            if (z.zadrzek() != null) {
                return vDto(z.zadrzek());
            }
            Long prej = idDogodek;
            String zadrzek = null;
            try {
                transakcija.executeWithoutResult(stanje -> {
                    prenesi();
                    if (!potrdi || cakaOdlocitev) {
                        stanje.setRollbackOnly();
                    }
                });
                zapisano = potrdi && !cakaOdlocitev;
            } catch (DomenskaIzjema | NeveljavenVnosIzjema | NiNajdenoIzjema e) {
                zadrzek = e.getMessage();
            } catch (RuntimeException e) {
                dnevnik.error("Prenos zreba kategorije {} (Stupa) ni uspel", z.idKategorije, e);
                zadrzek = "Nepričakovana napaka pri prenosu: " + e.getMessage();
            }
            if (!zapisano) {
                idDogodek = prej; // nov dogodek je sel z razveljavljeno transakcijo
            }
            return vDto(zadrzek);
        }

        private PrenosZrebaDto.Kategorija vDto(String zadrzek) {
            return new PrenosZrebaDto.Kategorija(z.idKategorije, idDogodek, z.ime, z.disciplina(), z.sistem(), zadrzek,
                    cakaOdlocitev, zapisano, List.copyOf(deli), List.copyOf(manjkajoci), List.copyOf(opozorila));
        }

        private void prenesi() {
            zaklepi.zakleni(Zaklepi.Vrsta.TURNIR, idTurnir);
            Turnir turnir = turnir(idTurnir);
            Dogodek d = dogodek(turnir);
            if (!prviDel(turnir, d)) {
                return;
            }
            drugiDel();
            preveriZapis();
            povezi();
        }

        /* Povezan dogodek; sicer se nezreban dogodek iste kategorije, ki ga je organizator
           ze ustvaril (da ne nastane dvojnik); sicer null = nov. */
        private Dogodek dogodek(Turnir turnir) {
            if (idDogodek != null) {
                Dogodek d = nalozi(idDogodek);
                if (!d.getTurnir().getId().equals(turnir.getId())) {
                    throw new DomenskaIzjema("Kategorija je povezana s tekmovanjem na drugem turnirju.");
                }
                return d;
            }
            String kljuc = kljucKategorije(z.ime);
            List<Dogodek> podobni = repo.dogodki().findByTurnirIdOrderByIdAsc(turnir.getId()).stream()
                    .filter(d -> !stupaDogodki.existsById(d.getId()))
                    .filter(d -> d.getDisciplina() == z.disciplina() && kljucKategorije(d.getIme()).equals(kljuc)
                            && d.getSpolKategorija() == PreslikavaTurnirjaStupe.spolKategorije(kat,
                                    kat.path("participant_type_id").asInt()))
                    .toList();
            if (podobni.size() == 1 && podobni.get(0).getStatus() == StatusTekmovanja.PRIPRAVA) {
                opozorila.add("Žreb se zapiše v obstoječe tekmovanje »" + podobni.get(0).getIme() + "«.");
                return nalozi(podobni.get(0).getId());
            }
            if (!podobni.isEmpty()) {
                opozorila.add("Turnir že ima podobno tekmovanje »" + podobni.get(0).getIme()
                        + "«; prenos ustvari novo.");
            }
            return null;
        }

        private Dogodek nalozi(Long id) {
            return repo.dogodki().najdiSTurnirjem(id)
                    .orElseThrow(() -> new NiNajdenoIzjema("Dogodek z id " + id + " ne obstaja."));
        }

        // ---------- Prvi del: skupine, krozni sistem ali cista mreza ----------

        /* false: igralci cakajo na odlocitev admina, zapisa ni. */
        private boolean prviDel(Turnir turnir, Dogodek d) {
            boolean mreza = z.sistem() == SistemTekmovanja.IZLOCILNI;
            VrstaDela vrsta = mreza ? VrstaDela.MREZA
                    : z.sistem() == SistemTekmovanja.KROZNI ? VrstaDela.VSAK_Z_VSAKIM : VrstaDela.SKUPINE;
            int igralcev = z.udelezenci().size();
            int skupin = mreza ? 0 : z.skupine().size();
            int tekem = mreza ? z.mreza().tekme().size() : z.skupine().stream().mapToInt(s -> s.tekme().size()).sum();

            Zapisano zapis = d == null ? null : new Zapisano(d, z);
            StanjeDela stanje;
            List<String> spremembe = List.of();
            if (zapis == null || zapis.tekme.isEmpty()) {
                stanje = StanjeDela.NOVO;
            } else {
                spremembe = mreza ? zapis.razlikeMreze(z.mreza()) : zapis.razlikeSkupin(z.skupine(), 1);
                stanje = spremembe.isEmpty() ? StanjeDela.ENAKO
                        : zapis.tekme.stream().anyMatch(ZrebStoritev::zacet) ? StanjeDela.ZAKLENJENO
                                : StanjeDela.SPREMENJENO;
            }
            deli.add(new Del(vrsta, stanje, igralcev, skupin, tekem, spremembe));
            if (stanje == StanjeDela.ENAKO) {
                zapis.osveziTekme(mreza ? List.of() : z.skupine(), mreza ? z.mreza() : null);
                if (z.sistem() == SistemTekmovanja.KROZNI || z.sistem() == SistemTekmovanja.SKUPINE) {
                    uradniVrstniRed(zapis);
                }
                return true;
            }
            if (stanje == StanjeDela.ZAKLENJENO) {
                return true;
            }
            if (stanje == StanjeDela.SPREMENJENO) {
                zreb.razveljaviZreb(d);
                pocistiSejo();
                turnir = turnir(idTurnir);
                d = nalozi(d.getId());
            }

            Map<Long, Osebe> osebe = osebe(turnir);
            if (osebe == null) {
                cakaOdlocitev = true;
                return false;
            }
            d = shraniDogodek(turnir, d);
            idDogodek = d.getId();
            Map<Long, Prijava> prijave = prijave(d, osebe);
            zreb.zabeleziRatingObZrebu(List.copyOf(prijave.values()));
            nastaviNosilce(prijave);
            if (mreza) {
                zapisiMrezo(d, z.mreza(), prijave);
            } else {
                zapisiSkupine(d, z.skupine(), prijave, 0, List.of());
            }
            ZrebStoritev.zacniDogodek(d);
            repo.em().flush();
            return true;
        }

        /* Uradni vrstni red brez zreba drugega dela: TOP in vsak z vsakim ga nimata, pri
           skupinah z ze preneseno mrezo pa ga je lahko razveljavil popravek izida
           (PoslediceIzidaStoritev.razveljaviUradniRed). Prenese se, ko je skupina v celoti
           odigrana na obeh straneh z enakimi izidi, in samo, kadar se razlikuje. */
        private void uradniVrstniRed(Zapisano zapis) {
            List<String> spremembe = new ArrayList<>();
            for (SkupinaZreba s : z.skupine()) {
                boolean koncana = s.tekme().stream().allMatch(t -> ZrebStupe.jeOdigrana(t.vir()))
                        && zapis.tekmeSkupine(s).stream().allMatch(t -> t.getStatus() == StatusTekme.KONCANA);
                if (!koncana || s.uradnaMesta().isEmpty() || !zapis.istiClani(s)) {
                    continue;
                }
                Map<Prijava, Integer> prej = new LinkedHashMap<>();
                for (Long id : s.clani()) {
                    Prijava pr = zapis.poUdelezencu.get(id);
                    prej.put(pr, mesto(pr));
                }
                if (s.clani().stream().allMatch(id -> s.uradnaMesta().get(id)
                        .equals(prej.get(zapis.poUdelezencu.get(id))))) {
                    continue;
                }
                List<String> razlike = razlikeIzidov(zapis, s);
                if (!razlike.isEmpty()) {
                    opozorila.addAll(razlike);
                    continue;
                }
                zapisiUradnaMesta(zapis, s);
                prej.forEach((pr, moje) -> {
                    if (!Objects.equals(mesto(pr), moje)) {
                        spremembe.add(pr.prikazanoIme() + ": " + (moje == null ? "–" : moje + ".") + " → "
                                + mesto(pr) + ". mesto");
                    }
                });
            }
            if (!spremembe.isEmpty()) {
                deli.add(new Del(VrstaDela.VRSTNI_RED, StanjeDela.NOVO, spremembe.size(), z.skupine().size(), 0,
                        skrajsaj(spremembe)));
            }
        }

        private Dogodek shraniDogodek(Turnir turnir, Dogodek obstojeci) {
            Dogodek d = obstojeci != null ? obstojeci : new Dogodek();
            if (obstojeci == null) {
                d.setTurnir(turnir);
                d.setIme(z.ime);
                d.setDisciplina(z.disciplina());
                d.setSpolKategorija(PreslikavaTurnirjaStupe.spolKategorije(kat, kat.path("participant_type_id").asInt()));
                d.setStarostnaKategorija(UvozOblike.prirezi(kat.path("category_description").asText(null), 40));
                d.setStatus(StatusTekmovanja.PRIPRAVA);
            }
            List<JsonNode> tekme = new ArrayList<>();
            z.skupine().forEach(s -> s.tekme().forEach(t -> tekme.add(t.vir())));
            if (z.mreza() != null) {
                tekme.addAll(z.mreza().tekme().values().stream().filter(t -> !ZrebStupe.strani(t).isEmpty()).toList());
            }
            d.setPrivzetoSteviloNizov(PreslikavaTurnirjaStupe.privzetoSteviloNizov(tekme, z.disciplina()));
            d.setSistemTekmovanja(z.sistem());
            d.setSteviloSkupin(null);
            d.setVelikostSkupine(null);
            if (z.sistem() == SistemTekmovanja.SKUPINE) {
                d.setSteviloSkupin(Math.min(26, z.skupine().size()));
                d.setVelikostSkupine(Math.min(24, z.skupine().stream().mapToInt(s -> s.clani().size()).max().orElse(2)));
            }
            return repo.dogodki().save(d);
        }

        // ---------- Prijave ----------

        private record Osebe(Igralec prvi, IdentitetaStupe.Oseba o1, Igralec drugi, IdentitetaStupe.Oseba o2) {
            Set<Long> idji() {
                return drugi == null ? Set.of(prvi.getId()) : Set.of(prvi.getId(), drugi.getId());
            }
        }

        private IdentitetaStupe identiteta;

        /* Igralci registra za vse udelezence zreba; null, dokler je kdo dvomljiv. */
        private Map<Long, Osebe> osebe(Turnir turnir) {
            identiteta = new IdentitetaStupe(IdentitetaStupe.Nacin.STROGO, odlocitve, repo.igralci(), repo.klubi(),
                    repo.prijave(), repo.kadri(), repo.povezave(), porocilo);
            identiteta.upostevajAnonimizacije(anonimizacije);
            identiteta.upostevajZnaneOsebe(ZnaneOsebeStupe.izSkupin(p));
            identiteta.najaviImena(PreslikavaTurnirjaStupe.imenaOseb(p));
            LocalDate datum = turnir.getDatumZacetka();
            Map<Long, Osebe> r = new LinkedHashMap<>();
            Set<Long> videni = new HashSet<>();
            for (Long id : z.udelezenci()) {
                JsonNode u = p.udelezenec(id);
                List<JsonNode> det = u == null ? List.of() : SrecanjaStupe.urejeni(u.path("event_participant_details")).stream()
                        .filter(x -> !x.path("is_deleted").asBoolean(false)).toList();
                int potrebnih = z.disciplina().jeDvojice() ? 2 : 1;
                if (det.size() < potrebnih) {
                    throw new DomenskaIzjema("Udeleženec " + z.imeUdelezenca(id) + " v Stupi nima podatkov o "
                            + (potrebnih == 2 ? "obeh igralcih." : "igralcu."));
                }
                IdentitetaStupe.Oseba o1 = IdentitetaStupe.oseba(det.get(0));
                IdentitetaStupe.Oseba o2 = potrebnih == 2 ? IdentitetaStupe.oseba(det.get(1)) : null;
                Igralec i1 = identiteta.igralec(o1, datum);
                Igralec i2 = o2 == null ? null : identiteta.igralec(o2, datum);
                if (i1 == null || (o2 != null && i2 == null)) {
                    continue; // v porocilu je odlocitev ali napaka
                }
                Osebe osebe = new Osebe(i1, o1, i2, o2);
                for (Long idIgralca : osebe.idji()) {
                    if (!videni.add(idIgralca)) {
                        throw new DomenskaIzjema("Igralec " + z.imeUdelezenca(id) + " bi bil v tej kategoriji dvakrat"
                                + " (dva udeleženca Stupe kažeta na istega igralca Turnirka).");
                    }
                }
                r.put(id, osebe);
            }
            PorociloUvozaDto dto = porocilo.vDto();
            if (!dto.odlocitve().isEmpty()) {
                return null;
            }
            if (!dto.napake().isEmpty() || r.size() != z.udelezenci().size()) {
                throw new DomenskaIzjema("Vseh igralcev ni mogoče zapisati: " + dto.napake().stream()
                        .map(n -> n.vrsta() + " (" + String.join(", ", n.primeri()) + ")").collect(Collectors.joining("; ")));
            }
            return r;
        }

        /* Prijave po udelezencih Stupe. Seznam zveze je edini veljaven: kdor je v
           Turnirku prijavljen, v uradnem zrebu pa ga ni, se odjavi. */
        private Map<Long, Prijava> prijave(Dogodek d, Map<Long, Osebe> osebe) {
            List<Prijava> obstojece = repo.prijave().najdiZaDogodek(d.getId());
            Map<Set<Long>, Prijava> poIgralcih = new HashMap<>();
            for (Prijava pr : obstojece) {
                poIgralcih.put(pr.igralci().stream().map(Igralec::getId).collect(Collectors.toSet()), pr);
            }
            Set<Set<Long>> vZrebu = osebe.values().stream().map(Osebe::idji).collect(Collectors.toSet());
            List<String> odjavljeni = new ArrayList<>();
            for (Map.Entry<Set<Long>, Prijava> e : poIgralcih.entrySet()) {
                if (vZrebu.contains(e.getKey())) {
                    continue;
                }
                if (e.getValue().getStatus() != Prijava.StatusPrijave.ODJAVLJEN) {
                    odjavljeni.add(e.getValue().prikazanoIme());
                }
                if (d.jeDvojice()) {
                    // igralec razpadlega para sme biti v novem (enolicnost dogodek + igralec)
                    repo.prijave().delete(e.getValue());
                } else {
                    e.getValue().setStatus(Prijava.StatusPrijave.ODJAVLJEN);
                }
            }
            if (!odjavljeni.isEmpty()) {
                opozorila.add("Prijavljeni v Turnirku, a jih v uradnem žrebu ni (odjavljeni): "
                        + String.join(", ", odjavljeni) + ".");
            }
            repo.em().flush();
            Map<Long, Prijava> r = new LinkedHashMap<>();
            osebe.forEach((idUdelezenca, o) -> {
                Prijava pr = poIgralcih.get(o.idji());
                if (pr == null) {
                    pr = new Prijava(d, o.prvi());
                    if (o.drugi() != null) {
                        pr.nastaviSoigralca(o.drugi());
                    }
                }
                boolean obrnjen = !pr.getIgralec().getId().equals(o.prvi().getId());
                pr.setKlubObPrijavi(identiteta.klubObPrijavi(obrnjen ? o.o2() : o.o1(), pr.getIgralec()));
                if (o.drugi() != null) {
                    pr.setKlubObPrijavi2(identiteta.klubObPrijavi(obrnjen ? o.o1() : o.o2(), pr.getIgralec2()));
                }
                pr.setStatus(Prijava.StatusPrijave.PRIJAVLJEN);
                pr = repo.prijave().save(pr);
                StupaPrijava povezava = stupaPrijave.findById(pr.getId()).orElse(null);
                if (povezava == null) {
                    repo.em().persist(new StupaPrijava(pr.getId(), idUdelezenca));
                } else {
                    povezava.setIdUdelezenca(idUdelezenca);
                }
                r.put(idUdelezenca, pr);
            });
            return r;
        }

        /* Jakostna stevilka = nosilec iz Stupe. Vrstni red v skupini pred prvo tekmo gre po
           njej, zato si clani skupine svoje stevilke razdelijo po mestih (zveza mesta 2 in 3
           vcasih zamenja zaradi klubov). Brez popolnih nosilcev se stevilke izpeljejo iz
           mest, kot pri rocnem vpisu skupin. */
        private void nastaviNosilce(Map<Long, Prijava> prijave) {
            Map<Long, Integer> nosilci = new HashMap<>();
            prijave.keySet().forEach(id -> nosilci.put(id, z.nosilec(id)));
            boolean popolni = nosilci.values().stream().allMatch(Objects::nonNull)
                    && new HashSet<>(nosilci.values()).size() == nosilci.size();
            if (popolni) {
                for (SkupinaZreba s : z.skupine()) {
                    List<Integer> stevilke = s.clani().stream().map(nosilci::get).sorted().toList();
                    for (int i = 0; i < stevilke.size(); i++) {
                        nosilci.put(s.clani().get(i), stevilke.get(i));
                    }
                }
            } else {
                nosilci.clear();
                int naslednji = 1;
                int najvec = z.skupine().stream().mapToInt(s -> s.clani().size()).max().orElse(0);
                for (int mesto = 0; mesto < najvec; mesto++) {
                    for (SkupinaZreba s : z.skupine()) {
                        if (mesto < s.clani().size()) {
                            nosilci.put(s.clani().get(mesto), naslednji++);
                        }
                    }
                }
            }
            prijave.forEach((id, pr) -> pr.setStNosilca(nosilci.get(id)));
        }

        // ---------- Zapis tekem ----------

        /* Skupine in njihove tekme v kolih in vrstnem redu Stupe. Prenesene: dvoboj, ki sta
           ga igralca finalne skupine ze odigrala v predtekmovanju in ga ima tudi Stupa. */
        private void zapisiSkupine(Dogodek d, List<SkupinaZreba> skupine, Map<Long, Prijava> prijave,
                                   int zadnjaPozicija, List<Tekma> prejsnje) {
            int pozicija = zadnjaPozicija;
            for (SkupinaZreba s : skupine) {
                Skupina sk = null;
                if (z.sistem() != SistemTekmovanja.KROZNI) {
                    sk = new Skupina(d, s.oznaka());
                    sk.setStopnja(s.stopnja());
                    sk.setIme(s.ime());
                    sk.setPrvoMesto(s.prvoMesto());
                    sk = repo.skupine().save(sk);
                    if (s.stopnja() == 1) {
                        for (Long id : s.clani()) {
                            prijave.get(id).setIdSkupina(sk.getId());
                        }
                    }
                }
                for (TekmaZreba tz : s.tekme()) {
                    Tekma t = new Tekma();
                    t.setDogodek(d);
                    t.setFaza(FazaTekme.SKUPINA);
                    t.setKolo(tz.kolo());
                    t.setPozicija(++pozicija);
                    t.setIdSkupina(sk == null ? null : sk.getId());
                    t.setPrijava1(prijava(prijave, tz.a()));
                    t.setPrijava2(prijava(prijave, tz.b()));
                    t.setSteviloNizov(nizov(tz.vir(), d));
                    t.setStatus(StatusTekme.PRIPRAVLJENA);
                    if (s.stopnja() > 1 && ZrebStupe.jeOdigrana(tz.vir())) {
                        prejsnje.stream().filter(x -> x.getStatus() == StatusTekme.KONCANA && istiPar(x, t))
                                .findFirst().ifPresent(x -> {
                                    SkupineStoritev.prepisiIzid(x, t);
                                    t.setSteviloNizov(x.getSteviloNizov());
                                    t.setStatus(StatusTekme.KONCANA);
                                    t.setIdPrenesena(x.getId());
                                });
                    }
                    poveziTekmo(repo.tekme().save(t), tz.id());
                }
            }
        }

        private void zapisiMrezo(Dogodek d, Mreza m, Map<Long, Prijava> prijave) {
            Prijava[] mesta = new Prijava[m.mesta().length];
            for (int i = 0; i < mesta.length; i++) {
                mesta[i] = m.mesta()[i] == null ? null : prijava(prijave, m.mesta()[i]);
            }
            d.setTekmaZaTretjeMesto(m.zaTretje() != null);
            for (Tekma t : zreb.zgradiIzlocilnoMrezoIzMest(d, mesta)) {
                JsonNode vir = t.getFaza() == FazaTekme.TOLAZILNI ? m.zaTretje()
                        : m.tekme().get(Mreza.kljuc(t.getKolo(), t.getPozicija()));
                if (vir != null) {
                    t.setSteviloNizov(nizov(vir, d));
                    poveziTekmo(t, vir.path("id").asLong());
                }
            }
        }

        private void poveziTekmo(Tekma t, long idTekmeStupe) {
            repo.em().persist(new StupaTekma(t.getId(), idTekmeStupe));
        }

        private int nizov(JsonNode t, Dogodek d) {
            int dolzina = t.path("participants").path(0).path("sets").size();
            return dolzina == 0 ? d.getPrivzetoSteviloNizov() : SrecanjaStupe.steviloNizov(dolzina);
        }

        private Prijava prijava(Map<Long, Prijava> prijave, long idUdelezenca) {
            Prijava pr = prijave.get(idUdelezenca);
            if (pr == null) {
                throw new DomenskaIzjema("Igralca " + z.imeUdelezenca(idUdelezenca)
                        + " iz žreba v Stupi ni med igralci tega tekmovanja v Turnirku.");
            }
            return pr;
        }

        // ---------- Drugi del: izlocilni del ali finalne skupine ----------

        private void drugiDel() {
            boolean mreza = z.sistem() == SistemTekmovanja.SKUPINE_IZLOCILNI && z.mreza() != null;
            if (!mreza && z.finalne().isEmpty()) {
                return;
            }
            pocistiSejo();
            Dogodek d = nalozi(idDogodek);
            Zapisano zapis = new Zapisano(d, z);
            VrstaDela vrsta = mreza ? VrstaDela.MREZA : VrstaDela.FINALNE_SKUPINE;
            int igralcev = mreza ? z.mreza().igralcev()
                    : (int) z.finalne().stream().flatMap(s -> s.clani().stream()).distinct().count();
            int skupin = mreza ? 0 : z.finalne().size();
            int tekem = mreza ? z.mreza().tekme().size() : z.finalne().stream().mapToInt(s -> s.tekme().size()).sum();
            Function<StanjeDela, Function<List<String>, Del>> del =
                    s -> r -> new Del(vrsta, s, igralcev, skupin, tekem, r);

            List<Tekma> drugega = zapis.tekmeDrugegaDela();
            List<String> spremembe = List.of();
            StanjeDela stanje = StanjeDela.NOVO;
            if (!drugega.isEmpty()) {
                spremembe = mreza ? zapis.razlikeMreze(z.mreza()) : zapis.razlikeSkupin(z.finalne(), 2);
                if (spremembe.isEmpty()) {
                    zapis.osveziTekme(mreza ? List.of() : z.finalne(), mreza ? z.mreza() : null);
                    deli.add(del.apply(StanjeDela.ENAKO).apply(spremembe));
                    uradniVrstniRed(zapis);
                    return;
                }
                if (drugega.stream().anyMatch(t -> ZrebStoritev.zacet(t) && !t.jePrenesena())) {
                    deli.add(del.apply(StanjeDela.ZAKLENJENO).apply(spremembe));
                    uradniVrstniRed(zapis);
                    return;
                }
                stanje = StanjeDela.SPREMENJENO;
            }

            if (!skupineKoncane(zapis)) {
                deli.add(del.apply(StanjeDela.CAKA_IZIDE).apply(List.of()));
                return;
            }
            if (stanje == StanjeDela.SPREMENJENO) {
                odstraniDrugiDel(d, zapis, mreza);
            }
            pocistiSejo();
            d = nalozi(idDogodek);
            zapis = new Zapisano(d, z);
            primerjajIzide(zapis);
            uradnaMesta(zapis);
            Map<Long, Prijava> prijave = zapis.poUdelezencu;
            if (mreza) {
                d.setSistemTekmovanja(SistemTekmovanja.SKUPINE_IZLOCILNI);
                zapisiMrezo(d, z.mreza(), prijave);
            } else {
                d.setSistemTekmovanja(SistemTekmovanja.SKUPINE_ZA_MESTA);
                zapisiSkupine(d, z.finalne(), prijave,
                        zapis.tekme.stream().filter(t -> t.getFaza() == FazaTekme.SKUPINA)
                                .mapToInt(Tekma::getPozicija).max().orElse(0),
                        zapis.tekme);
            }
            deli.add(del.apply(stanje).apply(spremembe));
            repo.em().flush();
        }

        private void odstraniDrugiDel(Dogodek d, Zapisano zapis, boolean mreza) {
            if (mreza) {
                izlocilni.razveljaviIzlocilni(d);
                return;
            }
            zreb.izbrisiTekme(zapis.tekmeDrugegaDela());
            repo.skupine().deleteAll(zapis.skupine.stream().filter(s -> s.getStopnja() > 1).toList());
        }

        /* Izlocilni del stoji na koncanih skupinah. Izide, ki jih ima samo Stupa, je
           mogoce prevzeti (kdo jih je vpisal naravnost tja); gredo po isti poti kot rocni
           vnos, z ratingom in mesti vred, in so takoj oznaceni kot vpisani v Stupo. */
        private boolean skupineKoncane(Zapisano zapis) {
            Map<Long, TekmaZreba> vir = new HashMap<>();
            z.skupine().forEach(s -> s.tekme().forEach(t -> vir.put(t.id(), t)));
            Map<Long, String> skupine = zapis.skupine.stream().collect(Collectors.toMap(Skupina::getId, Skupina::getOznaka));
            record Prevzem(Long idTekme, IzidStupe izid) {}
            List<Prevzem> prevzemi = new ArrayList<>();
            boolean vsi = true;
            for (Tekma t : zapis.tekme) {
                if (t.getFaza() != FazaTekme.SKUPINA || t.getStatus() == StatusTekme.KONCANA) {
                    continue;
                }
                TekmaZreba tz = vir.get(zapis.idTekmeStupe(t));
                IzidStupe izid = tz == null ? null
                        : IzidStupe.beri(tz.vir(), zapis.udelezenecPrijave.get(t.getPrijava1().getId()),
                                zapis.udelezenecPrijave.get(t.getPrijava2().getId()));
                manjkajoci.add(new ManjkajociIzid(skupine.get(t.getIdSkupina()), t.getPrijava1().prikazanoIme(),
                        t.getPrijava2().prikazanoIme(), izid == null ? null : izid.opis()));
                if (izid == null) {
                    vsi = false;
                } else {
                    prevzemi.add(new Prevzem(t.getId(), izid));
                }
            }
            if (manjkajoci.isEmpty()) {
                return true;
            }
            if (!vsi || !prevzemiIzide) {
                return false;
            }
            for (Prevzem x : prevzemi) {
                tekmeStoritev.vnesiRezultat(x.idTekme(), x.izid().vVnos());
            }
            pocistiSejo();
            prepis.oznaciVpisane(prevzemi.stream().map(Prevzem::idTekme).toList());
            return true;
        }

        /* Neujemanje izidov skupin prenosa ne ustavi (lastnik 22. 12. 2026), admin pa ga
           mora videti: napaka je v prepisu ali v Turnirku. */
        private void primerjajIzide(Zapisano zapis) {
            z.skupine().forEach(s -> opozorila.addAll(razlikeIzidov(zapis, s)));
        }

        private List<String> razlikeIzidov(Zapisano zapis, SkupinaZreba s) {
            Map<Long, TekmaZreba> vir = new HashMap<>();
            s.tekme().forEach(t -> vir.put(t.id(), t));
            List<String> razlike = new ArrayList<>();
            for (Tekma t : zapis.tekme) {
                TekmaZreba tz = vir.get(zapis.idTekmeStupe(t));
                if (t.getFaza() != FazaTekme.SKUPINA || t.getStatus() != StatusTekme.KONCANA || tz == null) {
                    continue;
                }
                IzidStupe izid = IzidStupe.beri(tz.vir(), zapis.udelezenecPrijave.get(t.getPrijava1().getId()),
                        zapis.udelezenecPrijave.get(t.getPrijava2().getId()));
                boolean prvi = t.getZmagovalec().getId().equals(t.getPrijava1().getId());
                if (izid == null || izid.prviZmagal() != prvi || izid.nizi1() != t.getDobljeniNizi1()
                        || izid.nizi2() != t.getDobljeniNizi2()) {
                    razlike.add("Izid se ne ujema: " + t.getPrijava1().prikazanoIme() + " – "
                            + t.getPrijava2().prikazanoIme() + ", Turnirko " + t.getDobljeniNizi1() + ":"
                            + t.getDobljeniNizi2() + ", Stupa " + (izid == null ? "brez izida" : izid.opis()) + ".");
                }
            }
            return razlike;
        }

        private void uradnaMesta(Zapisano zapis) {
            for (SkupinaZreba s : z.skupine()) {
                if (s.uradnaMesta().isEmpty()) {
                    opozorila.add("Skupina " + s.oznaka() + " v Stupi nima uradnega vrstnega reda;"
                            + " velja izračun Turnirka.");
                    continue;
                }
                // drugi clani ali izidi: uradni red je nastal iz necesa drugega (razlike so ze med opozorili)
                if (zapis.istiClani(s) && razlikeIzidov(zapis, s).isEmpty()) {
                    zapisiUradnaMesta(zapis, s);
                }
            }
        }

        /* Uradni red se zapise samo, ce ga lestvica skupine res prevzame: red, ki nasprotuje
           zmagam, zavrne (RazvrstitevStoritev), admin pa dobi opozorilo. Mesta se zapisejo
           po lestvici v obeh primerih, da ne ostanejo pri prejsnjem uradnem redu. */
        private void zapisiUradnaMesta(Zapisano zapis, SkupinaZreba s) {
            Map<Long, Prijava> clani = new LinkedHashMap<>();
            for (Long id : s.clani()) {
                Prijava pr = zapis.poUdelezencu.get(id);
                pr.setUradnoMesto(s.uradnaMesta().get(id));
                clani.put(pr.getId(), pr);
            }
            List<Tekma> tekmeSkupine = zapis.tekmeSkupine(s);
            List<VrsticaLestviceDto> lestvica = razvrstitev.lestvica(List.copyOf(clani.values()), tekmeSkupine);
            if (!lestvica.stream().allMatch(v -> v.mesto().equals(clani.get(v.idPrijave()).getUradnoMesto()))) {
                clani.values().forEach(pr -> pr.setUradnoMesto(null));
                lestvica = razvrstitev.lestvica(List.copyOf(clani.values()), tekmeSkupine);
                opozorila.add("Skupina " + s.oznaka() + ": uradni vrstni red v Stupi nasprotuje zmagam v Turnirku;"
                        + " velja izračun Turnirka. Preveri izide skupine.");
            }
            for (VrsticaLestviceDto v : lestvica) {
                Prijava pr = clani.get(v.idPrijave());
                if (jeKrozni()) {
                    pr.setKoncnoMesto(v.mesto());
                } else {
                    pr.setMestoVSkupini(v.mesto());
                }
            }
        }

        private boolean jeKrozni() {
            return z.sistem() == SistemTekmovanja.KROZNI;
        }

        /* Mesto v (edini) skupini: pri kroznem sistemu je to ze koncno mesto. */
        private Integer mesto(Prijava pr) {
            return jeKrozni() ? pr.getKoncnoMesto() : pr.getMestoVSkupini();
        }

        // ---------- Zakljucek ----------

        /* Zapisano se prebere nazaj iz baze in primerja s posnetkom. */
        private void preveriZapis() {
            pocistiSejo();
            Zapisano zapis = new Zapisano(nalozi(idDogodek), z);
            for (Del del : deli) {
                if (del.stanje() == StanjeDela.ZAKLENJENO || del.stanje() == StanjeDela.CAKA_IZIDE) {
                    continue;
                }
                List<String> razlike = switch (del.vrsta()) {
                    case SKUPINE, VSAK_Z_VSAKIM -> zapis.razlikeSkupin(z.skupine(), 1);
                    case MREZA -> zapis.razlikeMreze(z.mreza());
                    case FINALNE_SKUPINE -> zapis.razlikeSkupin(z.finalne(), 2);
                    case VRSTNI_RED -> List.of();
                };
                if (!razlike.isEmpty()) {
                    throw new DomenskaIzjema("Zapisani žreb se ne ujema s Stupo (" + String.join("; ", razlike)
                            + "). Kategorija ni prenesena.");
                }
            }
        }

        private void povezi() {
            if (!stupaDogodki.existsById(idDogodek)) {
                repo.em().persist(new StupaDogodek(idDogodek, z.idKategorije));
            }
            StupaTurnir t = stupaTurnirji.findById(idTurnir).orElse(null);
            boolean nov = t == null;
            if (nov) {
                t = new StupaTurnir(idTurnir, p.id());
            }
            t.zabeleziPrenos(UvozOblike.prirezi(p.ime(), 200), oznaka, LocalDateTime.now());
            if (nov) {
                repo.em().persist(t);
            }
            repo.em().flush();
        }

        private void pocistiSejo() {
            repo.em().flush();
            repo.em().clear();
        }
    }

    // ---------------------------------------------------------------------
    // Stanje v bazi in primerjava s Stupo
    // ---------------------------------------------------------------------

    /* Zapisan zreb dogodka, izrazen z udelezenci Stupe. */
    private final class Zapisano {
        final List<Tekma> tekme;
        final List<Skupina> skupine;
        final Map<Long, Prijava> poUdelezencu = new HashMap<>();
        final Map<Long, Long> udelezenecPrijave = new HashMap<>();
        private final Map<Long, StupaTekma> povezave;
        private final Dogodek dogodek;
        private final ZrebStupe z;

        Zapisano(Dogodek d, ZrebStupe z) {
            this.dogodek = d;
            this.z = z;
            this.tekme = repo.tekme().najdiZaDogodek(d.getId());
            this.skupine = repo.skupine().findByDogodekIdOrderByOznakaAsc(d.getId());
            Map<Long, Prijava> prijave = repo.prijave().najdiZaDogodek(d.getId()).stream()
                    .collect(Collectors.toMap(Prijava::getId, x -> x));
            for (StupaPrijava s : stupaPrijave.najdiZaDogodek(d.getId())) {
                Prijava pr = prijave.get(s.getIdPrijava());
                if (pr != null && pr.getStatus() != Prijava.StatusPrijave.ODJAVLJEN) {
                    poUdelezencu.put(s.getIdUdelezenca(), pr);
                    udelezenecPrijave.put(pr.getId(), s.getIdUdelezenca());
                }
            }
            this.povezave = stupaTekme.najdiZaDogodek(d.getId()).stream()
                    .collect(Collectors.toMap(StupaTekma::getIdTekma, x -> x));
        }

        Long idTekmeStupe(Tekma t) {
            StupaTekma s = povezave.get(t.getId());
            return s == null ? null : s.getIdTekmeStupe();
        }

        /* Ali so v skupini isti igralci na obeh straneh; po zaklepu zreba jih Stupa lahko se
           zamenja, uradna mesta pa potem niso mesta nasih clanov. */
        boolean istiClani(SkupinaZreba s) {
            if (!poUdelezencu.keySet().containsAll(s.clani())) {
                return false;
            }
            Set<Long> skupina = s.clani().stream().map(id -> poUdelezencu.get(id).getIdSkupina())
                    .collect(Collectors.toSet());
            return skupina.size() == 1 && s.clani().size()
                    == poUdelezencu.values().stream().filter(pr -> skupina.contains(pr.getIdSkupina())).count();
        }

        /* Tekme med clani predtekmovalne skupine (krozni sistem skupine nima: null na obeh
           straneh); dvoboj, prenesen v finalno skupino, ni med njimi. */
        List<Tekma> tekmeSkupine(SkupinaZreba s) {
            Set<Long> clani = s.clani().stream().map(poUdelezencu::get).filter(Objects::nonNull).map(Prijava::getId)
                    .collect(Collectors.toSet());
            return tekme.stream().filter(t -> t.getFaza() == FazaTekme.SKUPINA
                    && t.getPrijava1() != null && clani.contains(t.getPrijava1().getId())
                    && t.getPrijava2() != null && clani.contains(t.getPrijava2().getId())
                    && Objects.equals(t.getIdSkupina(), t.getPrijava1().getIdSkupina())).toList();
        }

        List<Tekma> tekmeDrugegaDela() {
            Set<Long> finalne = skupine.stream().filter(s -> s.getStopnja() > 1).map(Skupina::getId)
                    .collect(Collectors.toSet());
            return tekme.stream().filter(t -> t.getFaza() != FazaTekme.SKUPINA || finalne.contains(t.getIdSkupina()))
                    .toList();
        }

        private String ime(Prijava pr) {
            return pr == null ? "prosto" : pr.prikazanoIme();
        }

        /* Igralec po Turnirkovo, sicer po Stupi (se ni prijavljen). */
        private String kdo(Long idUdelezenca) {
            Prijava pr = poUdelezencu.get(idUdelezenca);
            return pr != null ? pr.prikazanoIme() : z.imeUdelezenca(idUdelezenca);
        }

        /* Razlike skupin stopnje (1 = predtekmovalne ali krozni sistem, 2 = finalne). */
        List<String> razlikeSkupin(List<SkupinaZreba> vir, int stopnja) {
            Map<Long, String> oznake = new HashMap<>();
            skupine.stream().filter(s -> stopnja == 1 ? s.getStopnja() == 1 : s.getStopnja() > 1)
                    .forEach(s -> oznake.put(s.getId(), s.getOznaka()));
            boolean krozni = dogodek.getSistemTekmovanja() == SistemTekmovanja.KROZNI;
            Map<String, Set<String>> pari = new TreeMap<>();
            Map<String, Map<Long, String>> clani = new HashMap<>();
            for (Tekma t : tekme) {
                String oznaka = t.getFaza() != FazaTekme.SKUPINA ? null
                        : krozni && stopnja == 1 && t.getIdSkupina() == null ? vir.get(0).oznaka()
                                : oznake.get(t.getIdSkupina());
                if (oznaka == null) {
                    continue;
                }
                long a = udelezenec(t.getPrijava1());
                long b = udelezenec(t.getPrijava2());
                pari.computeIfAbsent(oznaka, k -> new TreeSet<>()).add(t.getKolo() + "|" + a + "|" + b);
                Map<Long, String> c = clani.computeIfAbsent(oznaka, k -> new LinkedHashMap<>());
                c.put(a, ime(t.getPrijava1()));
                c.put(b, ime(t.getPrijava2()));
            }
            List<String> r = new ArrayList<>();
            Set<String> obravnavane = new HashSet<>();
            for (SkupinaZreba s : vir) {
                obravnavane.add(s.oznaka());
                Set<String> uradni = s.tekme().stream().map(t -> t.kolo() + "|" + t.a() + "|" + t.b())
                        .collect(Collectors.toCollection(TreeSet::new));
                if (uradni.equals(pari.getOrDefault(s.oznaka(), Set.of()))) {
                    continue;
                }
                Map<Long, String> moji = clani.getOrDefault(s.oznaka(), Map.of());
                List<String> manjkajo = s.clani().stream().filter(id -> !moji.containsKey(id))
                        .map(id -> "+ " + kdo(id)).toList();
                List<String> odvec = moji.entrySet().stream().filter(e -> !s.clani().contains(e.getKey()))
                        .map(e -> "− " + e.getValue()).toList();
                List<String> vse = new ArrayList<>(manjkajo);
                vse.addAll(odvec);
                r.add((s.ime() != null ? s.ime() : "Skupina " + s.oznaka()) + ": "
                        + (vse.isEmpty() ? "drug razpored tekem" : String.join(", ", vse)));
            }
            for (String oznaka : pari.keySet()) {
                if (!obravnavane.contains(oznaka)) {
                    r.add("Skupine " + oznaka + " v Stupi ni");
                }
            }
            return skrajsaj(r);
        }

        List<String> razlikeMreze(Mreza m) {
            List<Tekma> prvoKolo = tekme.stream()
                    .filter(t -> t.getFaza() == FazaTekme.GLAVNI && t.getKolo() == 1)
                    .sorted(Comparator.comparingInt(Tekma::getPozicija)).toList();
            List<String> r = new ArrayList<>();
            if (prvoKolo.size() * 2 != m.mesta().length) {
                r.add("Mreža za " + m.mesta().length + " namesto za " + prvoKolo.size() * 2);
                return r;
            }
            for (int i = 0; i < m.mesta().length; i++) {
                Tekma t = prvoKolo.get(i / 2);
                Prijava moja = i % 2 == 0 ? t.getPrijava1() : t.getPrijava2();
                Long uradni = m.mesta()[i];
                if (!Objects.equals(moja == null ? null : (Long) udelezenec(moja), uradni)) {
                    r.add((i + 1) + ". mesto: " + ime(moja) + " → "
                            + (uradni == null ? "prosto" : kdo(uradni)));
                }
            }
            if ((m.zaTretje() != null) != dogodek.isTekmaZaTretjeMesto()) {
                r.add(m.zaTretje() != null ? "Stupa ima tekmo za 3. mesto" : "Stupa nima tekme za 3. mesto");
            }
            return skrajsaj(r);
        }

        private long udelezenec(Prijava pr) {
            // prijava brez povezave (rocni vpis) se z nobenim udelezencem ne ujema
            return pr == null ? 0 : udelezenecPrijave.getOrDefault(pr.getId(), -pr.getId());
        }

        /* Isti zreb, ki ga je zveza izvedla znova, ima pri viru nove tekme. */
        void osveziTekme(List<SkupinaZreba> vir, Mreza m) {
            Map<String, Long> uradne = new HashMap<>();
            vir.forEach(s -> s.tekme().forEach(t -> uradne.put(t.kolo() + "|" + t.a() + "|" + t.b(), t.id())));
            for (Tekma t : tekme) {
                Long id;
                if (m != null) {
                    JsonNode v = t.getFaza() == FazaTekme.SKUPINA ? null
                            : t.getFaza() == FazaTekme.TOLAZILNI ? m.zaTretje()
                                    : m.tekme().get(Mreza.kljuc(t.getKolo(), t.getPozicija()));
                    id = v == null ? null : v.path("id").asLong();
                } else {
                    id = t.getFaza() != FazaTekme.SKUPINA ? null
                            : uradne.get(t.getKolo() + "|" + udelezenec(t.getPrijava1()) + "|" + udelezenec(t.getPrijava2()));
                }
                StupaTekma s = povezave.get(t.getId());
                if (id != null && s == null) {
                    repo.em().persist(new StupaTekma(t.getId(), id));
                } else if (id != null && !id.equals(s.getIdTekmeStupe())) {
                    s.setIdTekmeStupe(id);
                }
            }
        }
    }

    private static List<String> skrajsaj(List<String> r) {
        if (r.size() <= NAJVEC_SPREMEMB) {
            return r;
        }
        List<String> kratko = new ArrayList<>(r.subList(0, NAJVEC_SPREMEMB));
        kratko.add("in še " + (r.size() - NAJVEC_SPREMEMB));
        return kratko;
    }

    private static boolean istiPar(Tekma x, Tekma t) {
        return x.getPrijava1() != null && x.getPrijava2() != null
                && Set.of(x.getPrijava1().getId(), x.getPrijava2().getId())
                        .equals(Set.of(t.getPrijava1().getId(), t.getPrijava2().getId()));
    }

    /* Kljuc, po katerem je tekmovanje "U15 fantje" ista kategorija kot "U15, POSAMEZNO,
       MOŠKI" (spol in disciplina se primerjata posebej). */
    static String kljucKategorije(String ime) {
        String n = PreslikavaTurnirjaStupe.brezSumnikov(ime == null ? "" : ime).toUpperCase(Locale.ROOT);
        Matcher m = LETNIK.matcher(n);
        if (m.find()) {
            return "U" + m.group(1);
        }
        return n.contains("CLAN") ? "CLANI" : n.contains("VETERAN") ? "VETERANI" : n.replaceAll("[^A-Z0-9]", "");
    }
}
