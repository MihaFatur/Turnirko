/* Tedenski samodejni uvoz iz Stupe: izidi lig, ki se vodijo v Turnirku, nato koncani
   turnirji zveze, na koncu porocilo adminu po e-posti.

   Tece v aplikaciji na strezniku, zato ne potrebuje ne prijave ne dostopa do streznika;
   edini zunanji klic je javni API Stupe. Prej je bil uvoz samo rocen (odlocitev 12. 9.
   2026) - rocna pot na strani /uvoz ostane in resuje, cesar samodejna ne sme odlociti.

   Nacelo: samodejno se zapise le, kar je nedvoumno in se po zapisu ujema z virom. Vse
   drugo ostane nedotaknjeno in je v porocilu z razlogom; naslednji zagon poskusi znova.

   Zagon tece na svoji niti: urnik aplikacije ima eno samo in preracun ratinga (minute)
   bi na njej ustavil obvestila, varovalko ratinga in druga opravila.

   Vklop: turnirko.stupa.samodejno.vklop. V testnem okolju je izklopljen, rocni zagon s
   strani /uvoz pa dela tudi tam. */
package si.turnirko.uvoz.stupa;

import java.nio.file.Path;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.support.CronExpression;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import jakarta.annotation.PreDestroy;
import si.turnirko.dto.PorociloSamodejnegaUvozaDto;
import si.turnirko.dto.PorociloSamodejnegaUvozaDto.Stanje;
import si.turnirko.dto.SamodejniUvozDto;
import si.turnirko.dto.UvozDogodekDto;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.posta.PostaStoritev;
import si.turnirko.posta.SporociloOUvozu;
import si.turnirko.storitve.PreracunRatingaStoritev;

@Service
public class SamodejniUvozStoritev {

    private static final Logger dnevnik = LoggerFactory.getLogger(SamodejniUvozStoritev.class);

    static final String IZVEDEL = "samodejno";
    static final ZoneId SLOVENIJA = ZoneId.of("Europe/Ljubljana");
    /* Neuspel zagon (Stupa nedosegljiva) se ponovi cez pol ure, najvec toliko krat; po
       DOHITI_UR od termina caka na naslednji teden. */
    static final int POSKUSOV = 4;
    private static final int DOHITI_UR = 12;

    private final UvozStupeStoritev uvoz;
    private final IzidiLigeStoritev izidiLig;
    private final SamodejniTurnirjiStoritev turnirji;
    private final PreracunRatingaStoritev preracun;
    private final PostaStoritev posta;
    private final VodenoVTurnirku vodeno = VodenoVTurnirku.privzeto();
    private final PosnetkiSamodejnega datoteke;
    private final boolean vklopljen;
    private final CronExpression urnik;
    private final int preveriDni;
    private final String prejemnik;
    private final String koren;

    private final AtomicBoolean tece = new AtomicBoolean();
    /* Zadnje porocilo tega procesa. Kadar v mapo ni mogoce pisati, ponovitve in z njimi
       e-posta o napaki sicer ne bi vedele, da je zagon ze spodletel. */
    private volatile PorociloSamodejnegaUvozaDto vSpominu;
    private final ExecutorService izvajalec = Executors.newSingleThreadExecutor(opravilo -> {
        Thread nit = new Thread(opravilo, "samodejni-uvoz");
        nit.setDaemon(true);
        return nit;
    });

    SamodejniUvozStoritev(UvozStupeStoritev uvoz, IzidiLigeStoritev izidiLig, SamodejniTurnirjiStoritev turnirji,
                          PreracunRatingaStoritev preracun, PostaStoritev posta,
                          @Value("${turnirko.uvoz.posnetki:./podatki/stupa-posnetki}") String mapaPosnetkov,
                          @Value("${turnirko.stupa.samodejno.vklop:false}") boolean vklopljen,
                          @Value("${turnirko.stupa.samodejno.urnik:0 0 0 * * MON}") String urnik,
                          @Value("${turnirko.stupa.samodejno.preveri-dni:45}") int preveriDni,
                          @Value("${turnirko.posta.admin:}") String prejemnik,
                          @Value("${turnirko.stripe.vrni-na}") String koren) {
        this.uvoz = uvoz;
        this.izidiLig = izidiLig;
        this.turnirji = turnirji;
        this.preracun = preracun;
        this.posta = posta;
        this.datoteke = new PosnetkiSamodejnega(Path.of(mapaPosnetkov));
        this.vklopljen = vklopljen;
        this.urnik = CronExpression.parse(urnik);
        this.preveriDni = preveriDni;
        this.prejemnik = prejemnik == null ? "" : prejemnik.trim();
        this.koren = koren;
    }

    @PreDestroy
    void ustavi() {
        izvajalec.shutdown();
    }

    // ---------- Zagon ----------

    public SamodejniUvozDto stanje() {
        LocalDateTime zdaj = LocalDateTime.now(SLOVENIJA);
        Optional<PorociloSamodejnegaUvozaDto> redno = zadnjeRedno();
        Optional<PorociloSamodejnegaUvozaDto> poskus = datoteke.porocilo(true);
        PorociloSamodejnegaUvozaDto zadnji = redno.isPresent()
                && (poskus.isEmpty() || !redno.get().konec().isBefore(poskus.get().konec()))
                ? redno.get() : poskus.orElse(null);
        return new SamodejniUvozDto(vklopljen, vklopljen ? urnik.next(zdaj) : null, tece.get(), zadnji);
    }

    /* Rocni zagon s strani /uvoz: tece v ozadju, stran bere stanje(). */
    public SamodejniUvozDto zazeni(boolean poskus) {
        Authentication a = SecurityContextHolder.getContext().getAuthentication();
        if (!oddaj(poskus, a == null ? null : a.getName(), 1)) {
            throw new DomenskaIzjema("Samodejni uvoz že teče - počakaj, da se konča.");
        }
        return stanje();
    }

    /* Termin urnika (OpravilaUvoza). */
    void poUrniku() {
        if (vklopljen && !oddaj(false, IZVEDEL, 1)) {
            dnevnik.warn("Samodejni uvoz ob terminu preskocen: prejsnji se tece.");
        }
    }

    /* Vsake pol ure: ponovi neuspel zagon in dohiti termin, ki ga je streznik zamudil
       (ponovni zagon aplikacije ob polnoci). */
    void dohiti() {
        dohiti(LocalDateTime.now(SLOVENIJA)).ifPresent(kateri -> oddaj(false, IZVEDEL, kateri));
    }

    /* Kateri poskus zadnjega termina je na vrsti; prazno, ce ni za narediti nicesar. Brez
       porocila (prvi vklop) ni kaj dohiteti - prvi zagon je prvi naslednji termin. */
    Optional<Integer> dohiti(LocalDateTime zdaj) {
        if (!vklopljen || tece.get()) {
            return Optional.empty();
        }
        LocalDateTime termin = zadnjiTermin(zdaj);
        PorociloSamodejnegaUvozaDto zadnje = zadnjeRedno().orElse(null);
        if (termin == null || zadnje == null || zdaj.isAfter(termin.plusHours(DOHITI_UR))) {
            return Optional.empty();
        }
        if (zadnje.zacetek().isBefore(termin)) {
            return Optional.of(1);
        }
        return zadnje.napaka() != null && zadnje.poskusov() < POSKUSOV
                ? Optional.of(zadnje.poskusov() + 1) : Optional.empty();
    }

    private Optional<PorociloSamodejnegaUvozaDto> zadnjeRedno() {
        Optional<PorociloSamodejnegaUvozaDto> shranjeno = datoteke.porocilo(false);
        PorociloSamodejnegaUvozaDto spomin = vSpominu;
        return spomin != null && shranjeno.map(p -> p.konec().isBefore(spomin.konec())).orElse(true)
                ? Optional.of(spomin) : shranjeno;
    }

    private LocalDateTime zadnjiTermin(LocalDateTime zdaj) {
        LocalDateTime zadnji = null;
        for (LocalDateTime t = urnik.next(zdaj.minusDays(8)); t != null && !t.isAfter(zdaj); t = urnik.next(t)) {
            zadnji = t;
        }
        return zadnji;
    }

    private boolean oddaj(boolean poskus, String izvedel, int kateri) {
        if (!tece.compareAndSet(false, true)) {
            return false;
        }
        try {
            izvajalec.execute(() -> {
                try {
                    izvedi(poskus, izvedel, kateri);
                } catch (RuntimeException e) {
                    dnevnik.error("Samodejni uvoz iz Stupe se je ustavil", e);
                } finally {
                    tece.set(false);
                }
            });
            return true;
        } catch (RuntimeException e) {
            tece.set(false);
            throw e;
        }
    }

    // ---------- Potek ----------

    /* En zagon od zacetka do porocila (na niti klicatelja). kateri: poskus istega termina. */
    PorociloSamodejnegaUvozaDto izvedi(boolean poskus, String izvedel, int kateri) {
        PorociloSamodejnegaUvozaDto prejsnje = zadnjeRedno().orElse(null);
        boolean ponovitev = !poskus && kateri > 1 && prejsnje != null;
        PorociloSamodejnegaUvozaDto porocilo = opravi(poskus, izvedel, kateri,
                prejsnje == null ? List.of() : ponovitev ? prejsnje.zeJavljeno() : prejsnje.razlikeZaJavo());
        if (ponovitev) {
            porocilo = porocilo.dopolnjenoS(prejsnje);
        }
        if (!poskus) {
            vSpominu = porocilo;
        }
        datoteke.shrani(porocilo);
        dnevnik.info("Samodejni uvoz iz Stupe{}: {} srecanj, {} turnirjev{}", poskus ? " (poskus)" : "",
                porocilo.vpisanihSrecanj(), porocilo.turnirji(Stanje.UVOZEN).size(),
                porocilo.napaka() == null ? "" : ", napaka: " + porocilo.napaka());
        if (!poskus && IZVEDEL.equals(izvedel) && !prejemnik.isEmpty()
                && (porocilo.napaka() == null || kateri >= POSKUSOV)) {
            posta.poslji(prejemnik, SporociloOUvozu.sestavi(porocilo, koren));
        }
        return porocilo;
    }

    private PorociloSamodejnegaUvozaDto opravi(boolean poskus, String izvedel, int kateri, List<String> zeJavljeno) {
        LocalDateTime zacetek = LocalDateTime.now(SLOVENIJA);
        LocalDate danes = zacetek.toLocalDate();
        LocalDate od = danes.minusDays(preveriDni);
        List<PorociloSamodejnegaUvozaDto.Liga> lige = new ArrayList<>();
        List<PorociloSamodejnegaUvozaDto.Turnir> uvozeni = new ArrayList<>();
        List<String> opombe = new ArrayList<>();
        List<String> napake = new ArrayList<>();
        try {
            List<UvozDogodekDto> dogodki = uvoz.dogodki(null);
            for (VodenoVTurnirku.Liga l : vodeno.lige()) {
                if (dogodki.stream().noneMatch(d -> d.id() == l.dogodek())) {
                    opombe.add("Lige »" + l.ime() + "« v tekoči sezoni pri Stupi ni. Za novo sezono je treba"
                            + " dopolniti seznam lig samodejnega uvoza.");
                    continue;
                }
                try {
                    lige.add(liga(l, poskus, danes, od, izvedel));
                } catch (RuntimeException e) {
                    dnevnik.error("Samodejni prenos izidov lige {} ni uspel", l.ime(), e);
                    napake.add(l.ime() + ": " + e.getMessage());
                }
            }
            if (!poskus) {
                preracunaj(napake);
            }
            uvozeni.addAll(turnirji.uvozi(dogodki, poskus, danes, od, izvedel));
            uvozeni.stream().filter(t -> t.stanje() == Stanje.NAPAKA)
                    .forEach(t -> napake.add(t.ime() + ": " + String.join(" ", t.razlogi())));
            if (!poskus && napake.isEmpty()) {
                preracunaj(napake); // sled turnirja, ki se mu preracun po uvozu ni izsel
            }
            opombe.addAll(nepovezaneLige(dogodki));
        } catch (DomenskaIzjema e) {
            napake.add(e.getMessage());
        } catch (RuntimeException e) {
            dnevnik.error("Samodejni uvoz iz Stupe ni uspel", e);
            napake.add("Nepričakovana napaka: " + e.getClass().getSimpleName() + " " + e.getMessage());
        }
        return new PorociloSamodejnegaUvozaDto(zacetek, LocalDateTime.now(SLOVENIJA), poskus, izvedel, kateri,
                napake.isEmpty() ? null : String.join(" · ", napake), List.copyOf(lige), List.copyOf(uvozeni),
                List.copyOf(opombe), List.copyOf(zeJavljeno));
    }

    private PorociloSamodejnegaUvozaDto.Liga liga(VodenoVTurnirku.Liga l, boolean poskus, LocalDate danes,
                                                  LocalDate od, String izvedel) {
        PosnetekDogodka p = uvoz.posnetek(l.dogodek(), uvoz.posnemiNov(l.dogodek(), false));
        PorociloSamodejnegaUvozaDto.Liga porocilo = izidiLig.prenesi(p, l, poskus, danes, od, izvedel,
                datoteke::zapomniPreracun).porocilo();
        datoteke.obdrziZadnja(l.dogodek(), 2);
        return porocilo;
    }

    /* En preracun za vse lige, od najzgodnejsega vpisanega dne. Tece brez transakcije in
       PRED turnirji: uvoz turnirja preracuna rating od svojega dneva sam. */
    private void preracunaj(List<String> napake) {
        Optional<LocalDate> od = datoteke.preracunOd();
        if (od.isEmpty()) {
            return;
        }
        try {
            preracun.preracunajOd(od.get());
            datoteke.preracunOpravljen();
        } catch (RuntimeException e) {
            dnevnik.error("Preracun ratinga po samodejnem uvozu ni uspel", e);
            napake.add("Izidi so vpisani, preračun ratinga pa ni uspel: " + e.getMessage());
        }
    }

    /* Liga pri Stupi, za katero nihce ni povedal, kam sodi. */
    private List<String> nepovezaneLige(List<UvozDogodekDto> dogodki) {
        Set<Long> znane = new HashSet<>(vodeno.neUvazaj().keySet());
        vodeno.lige().forEach(l -> znane.add(l.dogodek()));
        return dogodki.stream()
                .filter(d -> "LIGA".equals(d.vrsta()) && d.idLiga() == null && !znane.contains(d.id()))
                .map(d -> "Liga »" + d.ime() + "« (Stupa " + d.id() + ") ni povezana z ligo v Turnirku.")
                .toList();
    }
}
