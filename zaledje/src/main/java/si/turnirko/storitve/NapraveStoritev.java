/* Naprave na mizah: digitalno vodenje turnirja (V81; docs/NACRT-DIGITALNO-VODENJE.md,
   pravila v docs/pravila/mize.md, razdelek »Naprave na mizah«).

   Organizator na strani Mize za mizo zahteva kodo povezave (QR); tablica ali telefon
   sodnika jo zamenja za zeton in postane naprava te mize. Tekma, ki jo organizator
   pokliče na mizo, se pokaze na njeni napravi. Sodnik med igro vpisuje nize (ali steje
   tocke), casovnike in kartone; naprava vsako spremembo poslje kot celotno stanje z
   narascajoco razlicico (potek). Ob koncu izid velja takoj: gre skozi
   TekmaStoritev.vnesiRezultatSodnika (iste preverbe in posledice kot rocni vnos), miza
   se sprosti in organizator dobi predlog naslednje tekme.

   Pravica naprave je izjema od »gost sme samo GET« (PRODUCT.md). Naprava sme pisati
   samo, ko velja vse: zeton velja (ni potekel, ni odklopljen), turnir (glavni skupnih
   miz) ima vklopljene naprave na mizah in ni uvozen, tekma je ZDAJ v igri na mizi
   naprave in ni ekipna. Kdor ima zeton, torej lahko pise samo tekmo, ki jo je
   organizator poklical na to mizo - enako kot na papirju lahko izid zapise, kdor ima
   listek te mize. Na mizo je povezana ena naprava naenkrat: nova povezava prejsnjo
   odklopi, sicer bi si dve napravi prepisovali stanje iste tekme.

   Odgovori na napacen zeton ne razkrijejo, ali naprava obstaja: vedno isti 404. */
package si.turnirko.storitve;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import si.turnirko.dto.NapravaDto;
import si.turnirko.dto.NapravaVnosi;
import si.turnirko.dto.NizVnos;
import si.turnirko.dto.PotekDto;
import si.turnirko.dto.VnosRezultata;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.izjeme.NeveljavenVnosIzjema;
import si.turnirko.izjeme.NiNajdenoIzjema;
import si.turnirko.izjeme.PrevecZahtevIzjema;
import si.turnirko.modeli.FazaTekme;
import si.turnirko.modeli.IzidTekme;
import si.turnirko.modeli.NapravaMize;
import si.turnirko.modeli.PotekTekme;
import si.turnirko.modeli.Prijava;
import si.turnirko.modeli.StatusTekme;
import si.turnirko.modeli.Tekma;
import si.turnirko.modeli.Turnir;
import si.turnirko.repozitoriji.NapravaMizeRepozitorij;
import si.turnirko.repozitoriji.PotekTekmeRepozitorij;
import si.turnirko.repozitoriji.SkupinaRepozitorij;
import si.turnirko.repozitoriji.TekmaRepozitorij;
import si.turnirko.repozitoriji.TurnirRepozitorij;

@Service
public class NapraveStoritev {

    /* Koda povezave: 8 znakov brez dvoumnih (0/O, 1/I), 40 bitov. Velja kratko in je
       enkratna; ugibanje ustavi omejitev po naslovu IP. */
    static final String ABECEDA_KODE = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    static final int DOLZINA_KODE = 8;
    static final Duration KODA_VELJA = Duration.ofMinutes(15);
    /* Poskusov kode z enega naslova (za njim je lahko cela dvorana). */
    static final int NAJVEC_KOD_Z_NASLOVA = 40;
    /* Neuspelih zahtev z zetonom z enega naslova: zeton je 256-biten, meja varuje
       streznik pred poplavo, ne ugibanja. */
    static final int NAJVEC_NAPAK_ZETONA = 300;
    static final Duration OKNO = Duration.ofMinutes(10);
    /* Zadnji stik naprave se zapise najvec tako pogosto (naprava sprasuje na 3 s). */
    static final Duration STIK_NA = Duration.ofSeconds(10);
    static final int NAJVEC_TOCK = 99;

    static final String NI_NAPRAVE = "Naprava ni več povezana z mizo. Organizator naj jo poveže znova.";
    static final String NI_KODE = "Koda ne velja ali je potekla. Organizator naj pokaže novo.";
    static final String NI_NA_MIZI = "Tekma ni več na tej mizi. Pokliči organizatorja.";
    static final String IZKLOPLJENO = "Organizator je izklopil naprave na mizah. Pokliči ga.";

    private final NapravaMizeRepozitorij napravaRepozitorij;
    private final PotekTekmeRepozitorij potekRepozitorij;
    private final TekmaRepozitorij tekmaRepozitorij;
    private final TurnirRepozitorij turnirRepozitorij;
    private final SkupinaRepozitorij skupinaRepozitorij;
    private final TekmaStoritev tekmaStoritev;
    private final LastnistvoStoritev lastnistvo;
    private final Zaklepi zaklepi;
    private final OmejevalnikPoskusov omejevalnik;
    private final TransactionTemplate transakcija;
    private final SecureRandom nakljucje = new SecureRandom();

    public NapraveStoritev(NapravaMizeRepozitorij napravaRepozitorij, PotekTekmeRepozitorij potekRepozitorij,
                           TekmaRepozitorij tekmaRepozitorij, TurnirRepozitorij turnirRepozitorij,
                           SkupinaRepozitorij skupinaRepozitorij, TekmaStoritev tekmaStoritev,
                           LastnistvoStoritev lastnistvo, Zaklepi zaklepi, OmejevalnikPoskusov omejevalnik,
                           PlatformTransactionManager transakcije) {
        this.napravaRepozitorij = napravaRepozitorij;
        this.potekRepozitorij = potekRepozitorij;
        this.tekmaRepozitorij = tekmaRepozitorij;
        this.turnirRepozitorij = turnirRepozitorij;
        this.skupinaRepozitorij = skupinaRepozitorij;
        this.tekmaStoritev = tekmaStoritev;
        this.lastnistvo = lastnistvo;
        this.zaklepi = zaklepi;
        this.omejevalnik = omejevalnik;
        this.transakcija = new TransactionTemplate(transakcije);
    }

    // ---------- organizator ----------

    /* Nova koda povezave za mizo. Prejsnja nepovezana koda iste mize ugasne; ze
       povezana naprava ostane, dokler je nova ne nadomesti (zamenjava tablice, ki ji je
       zmanjkalo baterije). */
    @Transactional
    public NapravaDto.Koda novaKoda(Long idTurnir, int miza) {
        lastnistvo.preveriTurnirPoId(idTurnir);
        Skupina skupina = zakleniSkupino(idTurnir);
        Turnir glavni = skupina.glavni();
        if (!glavni.isNapraveNaMizah()) {
            throw new DomenskaIzjema("Naprave na mizah niso vklopljene. Vklopi jih v nastavitvah miz.");
        }
        preveriMizo(glavni, miza);
        LocalDateTime zdaj = zdaj();
        for (NapravaMize n : napravaRepozitorij.neodklopljene(skupina.idji())) {
            if (n.getMiza() == miza && n.getZeton() == null) {
                n.setOdklopljenaOb(zdaj);
                n.setKoda(null);
            }
        }
        String koda = novaKoda();
        LocalDateTime veljaDo = zdaj.plus(KODA_VELJA);
        napravaRepozitorij.save(new NapravaMize(idTurnir, miza,
                SodniskaBranjaStoritev.zgostitev(koda), veljaDo, zdaj));
        return new NapravaDto.Koda(koda, miza, veljaDo);
    }

    /* Odklop: naprava mize (in nepovezana koda) ne velja vec. */
    @Transactional
    public void odklopi(Long idTurnir, int miza) {
        lastnistvo.preveriTurnirPoId(idTurnir);
        Skupina skupina = zakleniSkupino(idTurnir);
        LocalDateTime zdaj = zdaj();
        for (NapravaMize n : napravaRepozitorij.neodklopljene(skupina.idji())) {
            if (n.getMiza() == miza) {
                n.setOdklopljenaOb(zdaj);
                n.setKoda(null);
            }
        }
    }

    /* Stanje naprav po mizah za stran Mize (povezana naprava ima prednost pred kodo,
       ki se caka). Klice MizeStoritev v svoji transakciji. */
    Map<Integer, NapravaDto.Mize> napraveMiz(List<Long> idjiTurnirjev) {
        LocalDateTime zdaj = zdaj();
        Map<Integer, NapravaDto.Mize> mize = new HashMap<>();
        for (NapravaMize n : napravaRepozitorij.neodklopljene(idjiTurnirjev)) {
            if (n.jeAktivna(zdaj)) {
                NapravaDto.Mize prej = mize.get(n.getMiza());
                mize.put(n.getMiza(), new NapravaDto.Mize(n.getMiza(), "POVEZANA", n.getOpis(), n.getPovezanaOb(),
                        n.getZadnjiStikOb(), prej == null ? null : prej.kodaVeljaDo()));
            } else if (n.cakaNaNapravo(zdaj)) {
                NapravaDto.Mize prej = mize.get(n.getMiza());
                mize.put(n.getMiza(), prej != null && "POVEZANA".equals(prej.stanje())
                        ? new NapravaDto.Mize(prej.miza(), prej.stanje(), prej.opis(), prej.povezanaOb(),
                                prej.zadnjiStikOb(), n.getKodaVeljaDo())
                        : new NapravaDto.Mize(n.getMiza(), "KODA", null, null, null, n.getKodaVeljaDo()));
            }
        }
        return mize;
    }

    /* Poteki tekem (stran Mize, gledalci); tekma brez poteka manjka. */
    Map<Long, PotekTekme> poteki(List<Long> idjiTekem) {
        if (idjiTekem.isEmpty()) {
            return Map.of();
        }
        return potekRepozitorij.zaTekme(idjiTekem).stream()
                .collect(Collectors.toMap(PotekTekme::getIdTekma, p -> p));
    }

    // ---------- naprava ----------

    /* Naprava zamenja kodo za zeton. Druge naprave iste mize se odklopijo. */
    @Transactional
    public NapravaDto.Povezana povezi(NapravaVnosi.Povezi vnos, String naslovIp) {
        String naslov = SodniskaBranjaStoritev.kljucNaslova(naslovIp);
        if (!omejevalnik.dovoliInZabelezi("naprava-koda:" + naslov, NAJVEC_KOD_Z_NASLOVA, OKNO)) {
            throw new PrevecZahtevIzjema("Preveč poskusov. Počakaj nekaj minut.");
        }
        String koda = normalizirajKodo(vnos.koda());
        NapravaMize n = koda == null ? null
                : napravaRepozitorij.findByKoda(SodniskaBranjaStoritev.zgostitev(koda)).orElse(null);
        LocalDateTime zdaj = zdaj();
        if (n == null || !n.cakaNaNapravo(zdaj)) {
            throw new NiNajdenoIzjema(NI_KODE);
        }
        Skupina skupina = zakleniSkupino(n.getIdTurnir());
        for (NapravaMize druga : napravaRepozitorij.neodklopljene(skupina.idji())) {
            if (druga.getMiza() == n.getMiza() && !druga.getId().equals(n.getId())) {
                druga.setOdklopljenaOb(zdaj);
                druga.setKoda(null);
            }
        }
        String zeton = novZeton();
        LocalDateTime veljaDo = veljaDo(skupina.turnirji(), zdaj);
        n.setKoda(null);
        n.setZeton(SodniskaBranjaStoritev.zgostitev(zeton));
        n.setPovezanaOb(zdaj);
        n.setVeljaDo(veljaDo);
        n.setZadnjiStikOb(zdaj);
        n.setOpis(opis(vnos.opis()));
        return new NapravaDto.Povezana(zeton, n.getMiza(), imeTurnirja(skupina, n.getIdTurnir()), veljaDo);
    }

    /* Kar naprava vidi zdaj: svojo mizo in tekmo na njej. */
    @Transactional
    public NapravaDto.Stanje stanje(NapravaVnosi.Zeton vnos, String naslovIp) {
        NapravaMize n = naprava(vnos.zeton(), naslovIp);
        zabeleziStik(n);
        return stanjeNaprave(n);
    }

    /* Novo stanje tekme. Starejsa ali ponovljena razlicica se ne zapise (odgovor pove,
       katero ima streznik). */
    @Transactional
    public NapravaDto.Sprejeto potek(NapravaVnosi.Potek vnos, String naslovIp) {
        NapravaMize n = naprava(vnos.zeton(), naslovIp);
        zabeleziStik(n);
        Tekma tekma = tekmaNaMizi(n, vnos.idTekme());
        PotekDto potek = preveriPotek(vnos.potek(), tekma);
        return new NapravaDto.Sprejeto(zapisiPotek(tekma.getId(), n, vnos.razlicica(), vnos.casNaprave(), potek));
    }

    /* Konec tekme: izid velja takoj (odlocitev lastnika 29. 11. 2026). Ponovljen konec
       (izgubljen odgovor) iste naprave vrne stanje, kot da je uspel. */
    public NapravaDto.Stanje konec(NapravaVnosi.Konec vnos, String naslovIp) {
        // zeton se preveri PRED zaklepom turnirja: poplava smeti ne sme cakati na
        // istem zaklepu kot vnosi izidov
        transakcija.executeWithoutResult(s -> naprava(vnos.zeton(), naslovIp));
        return transakcija.execute(s -> koncajPodZaklepom(vnos, naslovIp));
    }

    private NapravaDto.Stanje koncajPodZaklepom(NapravaVnosi.Konec vnos, String naslovIp) {
        zaklepi.zakleniTurnirPoTekmi(vnos.idTekme());
        NapravaMize n = naprava(vnos.zeton(), naslovIp);
        Long idNaprava = n.getId();
        Tekma tekma = tekmaRepozitorij.najdiZVsem(vnos.idTekme()).orElse(null);
        if (tekma != null && tekma.getStatus() == StatusTekme.KONCANA) {
            PotekTekme z = potekRepozitorij.findById(tekma.getId()).orElse(null);
            if (z != null && z.getKoncanoOb() != null && idNaprava.equals(z.getIdNaprava())) {
                return stanjeNaprave(n);
            }
            throw new DomenskaIzjema("Izid te tekme je že vpisan na pultu. Pokliči organizatorja, če se ne ujema.");
        }
        tekma = tekmaNaMizi(n, vnos.idTekme());
        PotekDto potek = preveriPotek(vnos.potek(), tekma);
        zapisiPotek(tekma.getId(), n, vnos.razlicica(), vnos.casNaprave(), potek);
        Long idTekme = tekma.getId();
        tekmaStoritev.vnesiRezultatSodnika(idTekme, izidKonca(tekma, potek, vnos.vrsta(), vnos.predal()));
        // napredovanje v mrezi s skupinskimi posodobitvami lahko izprazni sejo
        PotekTekme z = potekRepozitorij.findById(idTekme).orElseThrow();
        z.setKoncanoOb(zdaj());
        z.setIdNaprava(idNaprava);
        return stanjeNaprave(napravaRepozitorij.findById(idNaprava).orElseThrow());
    }

    // ---------- gledalci ----------

    /* Tekme turnirja, ki se zdaj igrajo, z nizi in tockami iz poteka (javno; brez
       kartonov, casovnikov in sodnikov). */
    @Transactional(readOnly = true)
    public List<NapravaDto.VZivo> vZivo(Long idTurnir) {
        if (!turnirRepozitorij.existsById(idTurnir)) {
            throw new NiNajdenoIzjema("Turnir z id " + idTurnir + " ne obstaja.");
        }
        List<Long> idji = tekmaRepozitorij.naMizahTurnirjev(List.of(idTurnir)).stream().map(Tekma::getId).toList();
        if (idji.isEmpty()) {
            return List.of();
        }
        List<Tekma> tekme = new ArrayList<>(tekmaRepozitorij.najdiZVsemPoIdjih(idji));
        tekme.sort(Comparator.comparing((Tekma t) -> t.getMiza() == null ? 999 : t.getMiza()).thenComparing(Tekma::getId));
        Map<Long, PotekTekme> poteki = poteki(idji);
        Map<Long, String> skupine = oznakeSkupin(tekme);
        List<NapravaDto.VZivo> rezultat = new ArrayList<>();
        for (Tekma t : tekme) {
            PotekTekme z = poteki.get(t.getId());
            PotekDto p = z == null ? null : izJson(z.getStanje());
            rezultat.add(new NapravaDto.VZivo(t.getId(), t.getDogodek().getId(), t.getDogodek().getIme(),
                    del(t, skupine.get(t.getIdSkupina())), t.getMiza(),
                    ime(t.getPrijava1()), ime(t.getPrijava2()),
                    p == null ? List.of() : p.nizi(), p == null ? null : p.tocke(),
                    p == null ? null : kdoServira(p), z != null && z.getZacetekOb() != null, t.getPoklicanaOb()));
        }
        return rezultat;
    }

    // ---------- pravila poteka ----------

    /* Preveri stanje, ki ga je poslala naprava, in vrne njegovo cisto obliko: odigrani
       nizi so veljavni nizi namiznega tenisa po vrsti in po odlocenem nizu ni nobenega
       (NiziPravila), tocke trenutnega niza so v mejah in jih ni, ko je tekma odlocena
       ali ko sodnik vpisuje cele nize. */
    static PotekDto preveriPotek(PotekDto p, Tekma tekma) {
        int zaZmago = tekma.nizovZaZmago();
        List<NizVnos> nizi = p.nizi() == null ? List.of() : List.copyOf(p.nizi());
        if (nizi.size() > tekma.getSteviloNizov()) {
            throw new NeveljavenVnosIzjema("Tekma ima največ " + tekma.getSteviloNizov() + " nizov.");
        }
        int d1 = 0;
        int d2 = 0;
        for (NizVnos n : nizi) {
            if (n.tocke1() == null || n.tocke2() == null || n.tocke1() > NAJVEC_TOCK || n.tocke2() > NAJVEC_TOCK) {
                throw new NeveljavenVnosIzjema("Točke niza morajo biti med 0 in " + NAJVEC_TOCK + ".");
            }
            if (n.tocke1() > n.tocke2()) d1++;
            else d2++;
        }
        NiziPravila.preveri(nizi, d1, d2, zaZmago);
        boolean odloceno = d1 == zaZmago || d2 == zaZmago;
        NizVnos tocke = p.nacin() == PotekDto.Nacin.TOCKE && !odloceno ? p.tocke() : null;
        if (tocke != null && (tocke.tocke1() == null || tocke.tocke2() == null
                || tocke.tocke1() < 0 || tocke.tocke2() < 0
                || tocke.tocke1() > NAJVEC_TOCK || tocke.tocke2() > NAJVEC_TOCK)) {
            throw new NeveljavenVnosIzjema("Točke niza morajo biti med 0 in " + NAJVEC_TOCK + ".");
        }
        return new PotekDto(p.nacin(), nizi, tocke, p.servisPrvi(), p.timeout1(), p.timeout2(),
                p.rumeni1(), p.rumeni2(), p.rdeci1(), p.rdeci2(), p.casovnik(), p.niPrisel(), p.zacetekOb());
    }

    /* Izid iz poteka: odigrana tekma potrebuje odlocene nize, predaja delni izid. */
    static VnosRezultata izidKonca(Tekma tekma, PotekDto potek, NapravaVnosi.VrstaKonca vrsta, Integer predal) {
        int d1 = 0;
        int d2 = 0;
        for (NizVnos n : potek.nizi()) {
            if (n.tocke1() > n.tocke2()) d1++;
            else d2++;
        }
        if (vrsta == NapravaVnosi.VrstaKonca.PREDAJA) {
            if (predal == null) {
                throw new NeveljavenVnosIzjema("Povej, kdo je predal tekmo.");
            }
            return new VnosRezultata(IzidTekme.PREDAJA, d1, d2, predal == 1 ? 2 : 1, potek.nizi());
        }
        int zaZmago = tekma.nizovZaZmago();
        if (Math.max(d1, d2) != zaZmago) {
            throw new NeveljavenVnosIzjema("Tekma še ni odločena: zmagovalec potrebuje " + zaZmago + " dobljene nize.");
        }
        return new VnosRezultata(IzidTekme.IGRANO, d1, d2, null, potek.nizi());
    }

    /* Kdo servira zdaj (samo pri stetju tock z znanim prvim serviserjem): menjava na dve
       tocki, od 10 : 10 na vsako; v naslednjem nizu zacne drugi. */
    static Integer kdoServira(PotekDto p) {
        if (p.nacin() != PotekDto.Nacin.TOCKE || p.servisPrvi() == null || p.tocke() == null) {
            return null;
        }
        int prvi = p.nizi().size() % 2 == 0 ? p.servisPrvi() : 3 - p.servisPrvi();
        int tock = p.tocke().tocke1() + p.tocke().tocke2();
        int menjav = tock >= 20 ? 10 + (tock - 20) : tock / 2;
        return menjav % 2 == 0 ? prvi : 3 - prvi;
    }

    static PotekDto izJson(String json) {
        return JsonBranja.preberi(json, PotekDto.class);
    }

    // ---------- pomozno ----------

    private record Skupina(Turnir glavni, List<Turnir> turnirji) {
        List<Long> idji() {
            return turnirji.stream().map(Turnir::getId).toList();
        }
    }

    /* Skupina skupnih miz turnirja pod zaklepom miz (dve kodi ali povezavi iste mize
       naenkrat ne prestaneta obe odklopa prejsnjih). */
    private Skupina zakleniSkupino(Long idTurnir) {
        Long g = zaklepi.zakleniMizePoTurnirju(idTurnir);
        if (g == null) {
            throw new DomenskaIzjema(MizeStoritev.SKUPNE_SPREMENJENE);
        }
        return skupina(g);
    }

    private Skupina skupina(Long idGlavni) {
        List<Turnir> turnirji = turnirRepozitorij.skupneMize(idGlavni);
        if (turnirji.isEmpty()) {
            throw new NiNajdenoIzjema("Turnir z id " + idGlavni + " ne obstaja.");
        }
        return new Skupina(turnirji.getFirst(), turnirji);
    }

    private Skupina skupinaNaprave(NapravaMize n) {
        Long g = turnirRepozitorij.idGlavnegaZaMize(n.getIdTurnir()).orElseThrow(() -> new NiNajdenoIzjema(NI_NAPRAVE));
        return skupina(g);
    }

    private static void preveriMizo(Turnir glavni, int miza) {
        if (glavni.getSteviloMiz() == null) {
            throw new DomenskaIzjema("Turnir nima nastavljenih miz - najprej vpiši število miz.");
        }
        if (miza < 1 || miza > glavni.getSteviloMiz()) {
            throw new NeveljavenVnosIzjema("Miza " + miza + " ne obstaja.");
        }
        if (glavni.getIzklopljeneMize().contains(miza)) {
            throw new DomenskaIzjema("Miza " + miza + " je izklopljena.");
        }
    }

    /* Naprava z veljavnim zetonom; sicer vedno isti odgovor. */
    private NapravaMize naprava(String zeton, String naslovIp) {
        String kljucNapak = "naprava-zeton:" + SodniskaBranjaStoritev.kljucNaslova(naslovIp);
        if (omejevalnik.jeCezMejo(kljucNapak, NAJVEC_NAPAK_ZETONA, OKNO)) {
            throw new PrevecZahtevIzjema("Preveč neuspelih poskusov. Počakaj nekaj minut.");
        }
        NapravaMize n = zeton == null || zeton.isBlank() ? null
                : napravaRepozitorij.findByZeton(SodniskaBranjaStoritev.zgostitev(zeton)).orElse(null);
        if (n == null || !n.jeAktivna(zdaj())) {
            omejevalnik.zabelezi(kljucNapak);
            throw new NiNajdenoIzjema(NI_NAPRAVE);
        }
        return n;
    }

    private void zabeleziStik(NapravaMize n) {
        LocalDateTime zdaj = zdaj();
        if (n.getZadnjiStikOb() == null || n.getZadnjiStikOb().plus(STIK_NA).isBefore(zdaj)) {
            n.setZadnjiStikOb(zdaj);
        }
    }

    /* Tekma, ki je zdaj v igri na mizi naprave in jo naprava sme voditi. */
    private Tekma tekmaNaMizi(NapravaMize n, Long idTekme) {
        Skupina skupina = skupinaNaprave(n);
        if (!skupina.glavni().isNapraveNaMizah() || skupina.glavni().jeUvozen()) {
            throw new DomenskaIzjema(IZKLOPLJENO);
        }
        Tekma tekma = idTekme == null ? null : tekmaRepozitorij.najdiZVsem(idTekme).orElse(null);
        if (tekma == null || !skupina.idji().contains(tekma.getDogodek().getTurnir().getId())
                || tekma.getStatus() != StatusTekme.V_IGRI || !tekma.naMizi(n.getMiza())
                || tekma.getDogodek().jeEkipno()) {
            throw new DomenskaIzjema(NI_NA_MIZI);
        }
        return tekma;
    }

    /* Zapise novejso razlicico poteka; casi gredo iz ure naprave v uro streznika. */
    private int zapisiPotek(Long idTekme, NapravaMize n, int razlicica, long casNaprave, PotekDto potek) {
        long zamik = System.currentTimeMillis() - casNaprave;
        PotekDto p = vCasStreznika(potek, zamik);
        PotekTekme z = potekRepozitorij.zaZapis(idTekme).orElse(null);
        if (z == null) {
            z = new PotekTekme(idTekme);
        } else if (razlicica <= z.getRazlicica()) {
            return z.getRazlicica();
        }
        z.setStanje(JsonBranja.zapisi(p));
        z.setRazlicica(razlicica);
        z.setIdNaprava(n.getId());
        z.setSpremenjenoOb(zdaj());
        if (z.getZacetekOb() == null && p.zacetekOb() != null) {
            z.setZacetekOb(LocalDateTime.ofInstant(Instant.ofEpochMilli(p.zacetekOb()), ZoneId.systemDefault())
                    .truncatedTo(ChronoUnit.MILLIS));
        }
        potekRepozitorij.save(z);
        return razlicica;
    }

    static PotekDto vCasStreznika(PotekDto p, long zamik) {
        PotekDto.Casovnik c = p.casovnik() == null ? null
                : new PotekDto.Casovnik(p.casovnik().vrsta(), p.casovnik().zacetekOb() + zamik, p.casovnik().trajanje());
        return new PotekDto(p.nacin(), p.nizi(), p.tocke(), p.servisPrvi(), p.timeout1(), p.timeout2(),
                p.rumeni1(), p.rumeni2(), p.rdeci1(), p.rdeci2(), c, p.niPrisel(),
                p.zacetekOb() == null ? null : p.zacetekOb() + zamik);
    }

    private NapravaDto.Stanje stanjeNaprave(NapravaMize n) {
        Skupina skupina = skupinaNaprave(n);
        Turnir glavni = skupina.glavni();
        boolean vklopljeno = glavni.isNapraveNaMizah() && !glavni.jeUvozen();
        String ime = imeTurnirja(skupina, n.getIdTurnir());
        long cas = System.currentTimeMillis();
        NapravaDto.Zadnja zadnja = zadnja(n);
        Tekma naMizi = tekmaRepozitorij.naMizahTurnirjev(skupina.idji()).stream()
                .filter(t -> t.naMizi(n.getMiza())).findFirst().orElse(null);
        if (naMizi == null) {
            return new NapravaDto.Stanje(n.getMiza(), ime, vklopljeno, cas, null,
                    vklopljeno ? null : IZKLOPLJENO, zadnja);
        }
        if (naMizi.getDogodek().jeEkipno()) {
            return new NapravaDto.Stanje(n.getMiza(), ime, vklopljeno, cas, null,
                    "Na mizi je ekipno srečanje. Vodi se z zapisnikom.", zadnja);
        }
        if (!vklopljeno) {
            return new NapravaDto.Stanje(n.getMiza(), ime, false, cas, null, IZKLOPLJENO, zadnja);
        }
        Tekma t = tekmaRepozitorij.najdiZVsem(naMizi.getId()).orElseThrow();
        PotekTekme z = potekRepozitorij.findById(t.getId()).orElse(null);
        String oznakaSkupine = t.getIdSkupina() == null ? null
                : skupinaRepozitorij.findById(t.getIdSkupina()).map(s -> s.getOznaka()).orElse(null);
        String del = del(t, oznakaSkupine);
        if (t.getFaza() == FazaTekme.SKUPINA) {
            del = del + " · " + t.getKolo() + ". kolo";
        }
        NapravaDto.Tekma tekma = new NapravaDto.Tekma(t.getId(), t.getDogodek().getIme(), del,
                t.getSteviloNizov(), t.nizovZaZmago(), t.getDogodek().jeDvojice(),
                igralec(t.getPrijava1()), igralec(t.getPrijava2()),
                t.getSodnik() == null ? null : t.getSodnik().polnoIme(), t.getPoklicanaOb(),
                z == null ? null : izJson(z.getStanje()), z == null ? 0 : z.getRazlicica());
        return new NapravaDto.Stanje(n.getMiza(), ime, true, cas, tekma, null, zadnja);
    }

    private NapravaDto.Zadnja zadnja(NapravaMize n) {
        PotekTekme z = potekRepozitorij.findFirstByIdNapravaAndKoncanoObNotNullOrderByKoncanoObDesc(n.getId())
                .orElse(null);
        if (z == null) {
            return null;
        }
        Tekma t = tekmaRepozitorij.najdiZVsem(z.getIdTekma()).orElse(null);
        if (t == null || t.getStatus() != StatusTekme.KONCANA) {
            return null;
        }
        return new NapravaDto.Zadnja(t.getId(), ime(t.getPrijava1()), ime(t.getPrijava2()),
                t.getDobljeniNizi1(), t.getDobljeniNizi2());
    }

    /* Ime za del tekmovanja kot na strani Mize; zadnje kolo veje za izlocilni del. */
    private String del(Tekma t, String oznakaSkupine) {
        Integer zadnje = t.getFaza() == FazaTekme.SKUPINA ? null
                : tekmaRepozitorij.zadnjeKoloVeje(t.getDogodek().getId(), t.getFaza(),
                        t.getIdZreb() == null ? -1L : t.getIdZreb());
        return MizeStoritev.delTekme(t, oznakaSkupine, zadnje);
    }

    private Map<Long, String> oznakeSkupin(List<Tekma> tekme) {
        Set<Long> idji = tekme.stream().map(Tekma::getIdSkupina).filter(Objects::nonNull).collect(Collectors.toSet());
        Map<Long, String> oznake = new HashMap<>();
        if (!idji.isEmpty()) {
            skupinaRepozitorij.findAllById(idji).forEach(s -> oznake.put(s.getId(), s.getOznaka()));
        }
        return oznake;
    }

    private static NapravaDto.Igralec igralec(Prijava p) {
        if (p == null) {
            return new NapravaDto.Igralec(null, "?", null);
        }
        if (p.jeEkipa()) {
            return new NapravaDto.Igralec(null, p.prikazanoIme(), null);
        }
        String klub1 = p.getKlubObPrijavi() == null ? null : p.getKlubObPrijavi().getIme();
        if (p.getIgralec2() == null) {
            return new NapravaDto.Igralec(p.getIgralec().getIme(), p.getIgralec().getPriimek(), klub1);
        }
        String klub2 = p.getKlubObPrijavi2() == null ? null : p.getKlubObPrijavi2().getIme();
        String klub = Objects.equals(klub1, klub2) || klub2 == null ? klub1
                : klub1 == null ? klub2 : klub1 + " / " + klub2;
        return new NapravaDto.Igralec(null, p.getIgralec().getPriimek() + " / " + p.getIgralec2().getPriimek(), klub);
    }

    private static String ime(Prijava p) {
        return p == null ? null : p.prikazanoIme();
    }

    private static String imeTurnirja(Skupina skupina, Long idTurnir) {
        return skupina.turnirji().stream().filter(t -> t.getId().equals(idTurnir)).findFirst()
                .orElse(skupina.glavni()).getIme();
    }

    /* Zeton velja do konca zadnjega dne turnirjev skupnih miz (najmanj do konca danes). */
    static LocalDateTime veljaDo(List<Turnir> turnirji, LocalDateTime zdaj) {
        LocalDate zadnji = zdaj.toLocalDate();
        for (Turnir t : turnirji) {
            LocalDate d = t.getDatumKonca() != null ? t.getDatumKonca() : t.getDatumZacetka();
            if (d != null && d.isAfter(zadnji)) {
                zadnji = d;
            }
        }
        return zadnji.plusDays(1).atStartOfDay();
    }

    static String normalizirajKodo(String koda) {
        if (koda == null) {
            return null;
        }
        String k = koda.toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]", "");
        if (k.length() != DOLZINA_KODE) {
            return null;
        }
        for (char c : k.toCharArray()) {
            if (ABECEDA_KODE.indexOf(c) < 0) {
                return null;
            }
        }
        return k;
    }

    private String novaKoda() {
        StringBuilder sb = new StringBuilder(DOLZINA_KODE);
        for (int i = 0; i < DOLZINA_KODE; i++) {
            sb.append(ABECEDA_KODE.charAt(nakljucje.nextInt(ABECEDA_KODE.length())));
        }
        return sb.toString();
    }

    private String novZeton() {
        byte[] b = new byte[32];
        nakljucje.nextBytes(b);
        return java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(b);
    }

    /* Opis naprave za organizatorja: samo izpisljivi znaki, najvec 120. */
    static String opis(String opis) {
        if (opis == null) {
            return null;
        }
        String o = opis.replaceAll("[\\p{Cntrl}]", " ").strip();
        return o.isEmpty() ? null : o.length() > 120 ? o.substring(0, 120) : o;
    }

    private static LocalDateTime zdaj() {
        return LocalDateTime.now().truncatedTo(ChronoUnit.MILLIS);
    }
}
