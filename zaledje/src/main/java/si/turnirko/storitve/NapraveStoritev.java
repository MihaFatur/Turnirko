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

   Odgovori na napacen zeton ne razkrijejo, ali naprava obstaja: vedno isti 404.

   Ekipno srecanje (V82, lastnik 7. 12. 2026): naprava mize, na katero je poklicana
   ekipna tekma turnirja, vodi njeno srecanje. Ce postave se ni, jo sodnik vpise z
   vodjema ekip (samo enkrat: organizatorjeve ne prepise). Nato vodi tekme srecanja po
   vrsti, vsako kot posamicno tekmo (potek s svojo razlicico, izid velja takoj po poti
   SrecanjeStoritev.vnesiRezultatNaprave: prag zmag, konec ekipne tekme v mrezi). Pri
   srecanju na dveh mizah tekmo vodi miza, katere naprava jo je zacela; druga miza je ne
   more prevzeti, vzame naslednjo prosto.

   Zaklep tablice (V82): naprava ob vsakem vprasanju pove, kako je Turnirko odprt
   (namescena aplikacija cez cel zaslon, z vrstico stanja, zavihek) in ali je na
   zaslonu; ob odhodu sodnika v drugo aplikacijo to sporoci takoj. Stran Mize opozori. */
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

import org.springframework.context.annotation.Lazy;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import si.turnirko.dto.NapravaDto;
import si.turnirko.dto.NapravaVnosi;
import si.turnirko.dto.NizVnos;
import si.turnirko.dto.PostavaVnos;
import si.turnirko.dto.PotekDto;
import si.turnirko.dto.VnosRezultata;
import si.turnirko.dto.VnosRezultataSrecanja;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.izjeme.NeveljavenVnosIzjema;
import si.turnirko.izjeme.NiNajdenoIzjema;
import si.turnirko.izjeme.PrevecZahtevIzjema;
import si.turnirko.modeli.Ekipa;
import si.turnirko.modeli.FazaTekme;
import si.turnirko.modeli.FormatSrecanja;
import si.turnirko.modeli.IzidTekme;
import si.turnirko.modeli.NapravaMize;
import si.turnirko.modeli.PotekTekme;
import si.turnirko.modeli.PotekTekmeSrecanja;
import si.turnirko.modeli.Prijava;
import si.turnirko.modeli.Srecanje;
import si.turnirko.modeli.StatusTekme;
import si.turnirko.modeli.StatusTekmeSrecanja;
import si.turnirko.modeli.StranEkipe;
import si.turnirko.modeli.Tekma;
import si.turnirko.modeli.TekmaSrecanja;
import si.turnirko.modeli.TipTekmeSrecanja;
import si.turnirko.modeli.Turnir;
import si.turnirko.repozitoriji.KaderEkipeRepozitorij;
import si.turnirko.repozitoriji.NapravaMizeRepozitorij;
import si.turnirko.repozitoriji.NizRepozitorij;
import si.turnirko.repozitoriji.PostavaSrecanjaRepozitorij;
import si.turnirko.repozitoriji.PotekTekmeRepozitorij;
import si.turnirko.repozitoriji.PotekTekmeSrecanjaRepozitorij;
import si.turnirko.repozitoriji.SkupinaRepozitorij;
import si.turnirko.repozitoriji.SrecanjeRepozitorij;
import si.turnirko.repozitoriji.TekmaRepozitorij;
import si.turnirko.repozitoriji.TekmaSrecanjaRepozitorij;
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
    static final String NI_SRECANJA = "Ekipna tekma še nima zapisnika srečanja. Pokliči organizatorja.";

    private final NapravaMizeRepozitorij napravaRepozitorij;
    private final PotekTekmeRepozitorij potekRepozitorij;
    private final PotekTekmeSrecanjaRepozitorij potekIgreRepozitorij;
    private final TekmaRepozitorij tekmaRepozitorij;
    private final TurnirRepozitorij turnirRepozitorij;
    private final SkupinaRepozitorij skupinaRepozitorij;
    private final SrecanjeRepozitorij srecanjeRepozitorij;
    private final TekmaSrecanjaRepozitorij igraRepozitorij;
    private final PostavaSrecanjaRepozitorij postavaRepozitorij;
    private final KaderEkipeRepozitorij kaderRepozitorij;
    private final TekmaStoritev tekmaStoritev;
    private final SrecanjeStoritev srecanjeStoritev;
    private final LastnistvoStoritev lastnistvo;
    private final Zaklepi zaklepi;
    private final OmejevalnikPoskusov omejevalnik;
    private final NizRepozitorij nizRepozitorij;
    /* sodnik naslednje tekme na prosti mizi (isti izracun kot stran Mize); MizeStoritev
       uporablja to storitev za poteke na mizah, zato je odvisnost lena */
    private final MizeStoritev mize;
    private final TransactionTemplate transakcija;
    private final SecureRandom nakljucje = new SecureRandom();

    public NapraveStoritev(NapravaMizeRepozitorij napravaRepozitorij, PotekTekmeRepozitorij potekRepozitorij,
                           PotekTekmeSrecanjaRepozitorij potekIgreRepozitorij,
                           TekmaRepozitorij tekmaRepozitorij, TurnirRepozitorij turnirRepozitorij,
                           SkupinaRepozitorij skupinaRepozitorij, SrecanjeRepozitorij srecanjeRepozitorij,
                           TekmaSrecanjaRepozitorij igraRepozitorij, PostavaSrecanjaRepozitorij postavaRepozitorij,
                           KaderEkipeRepozitorij kaderRepozitorij, TekmaStoritev tekmaStoritev,
                           SrecanjeStoritev srecanjeStoritev,
                           LastnistvoStoritev lastnistvo, Zaklepi zaklepi, OmejevalnikPoskusov omejevalnik,
                           NizRepozitorij nizRepozitorij, @Lazy MizeStoritev mize,
                           PlatformTransactionManager transakcije) {
        this.napravaRepozitorij = napravaRepozitorij;
        this.potekRepozitorij = potekRepozitorij;
        this.potekIgreRepozitorij = potekIgreRepozitorij;
        this.tekmaRepozitorij = tekmaRepozitorij;
        this.turnirRepozitorij = turnirRepozitorij;
        this.skupinaRepozitorij = skupinaRepozitorij;
        this.srecanjeRepozitorij = srecanjeRepozitorij;
        this.igraRepozitorij = igraRepozitorij;
        this.postavaRepozitorij = postavaRepozitorij;
        this.kaderRepozitorij = kaderRepozitorij;
        this.tekmaStoritev = tekmaStoritev;
        this.srecanjeStoritev = srecanjeStoritev;
        this.lastnistvo = lastnistvo;
        this.zaklepi = zaklepi;
        this.omejevalnik = omejevalnik;
        this.nizRepozitorij = nizRepozitorij;
        this.mize = mize;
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
        return new NapravaDto.Koda(koda, miza, veljaDo, vMilisekunde(veljaDo));
    }

    /* Odlocitev organizatorja, ko igralca ni niti po ponovnem klicu (V84, lastnik
       13. 12. 2026): poklici ga se enkrat (naprava spet caka na igralca) ali tekmo dobi
       nasprotnik brez boja (izid po poti organizatorja, miza se sprosti, naprava jo
       pokaze kot zadnjo tekmo). Samo posamicna tekma in dvojice; »ni prisel« v ekipnem
       srecanju uredi organizator v zapisniku srecanja. */
    @Transactional
    public void niPrisel(Long idTurnir, int miza, NapravaVnosi.NiPrisel vnos) {
        lastnistvo.preveriTurnirPoId(idTurnir);
        zaklepi.zakleniTurnirPoTekmi(vnos.idTekme());
        Skupina skupina = skupina(turnirRepozitorij.idGlavnegaZaMize(idTurnir)
                .orElseThrow(() -> new NiNajdenoIzjema("Turnir z id " + idTurnir + " ne obstaja.")));
        Tekma tekma = tekmaRepozitorij.najdiZVsem(vnos.idTekme()).orElse(null);
        if (tekma == null || !skupina.idji().contains(tekma.getDogodek().getTurnir().getId())
                || tekma.getStatus() != StatusTekme.V_IGRI || !tekma.naMizi(miza)
                || tekma.getDogodek().jeEkipno()) {
            throw new DomenskaIzjema("Tekma ni več na mizi " + miza + ".");
        }
        PotekTekme z = potekRepozitorij.zaZapis(tekma.getId()).orElse(null);
        PotekDto p = z == null || jeIzPrejsnjegaKlica(tekma, z) ? null : izJson(z.getStanje());
        if (p == null || p.niPrisel() == null) {
            throw new DomenskaIzjema("Igralec je medtem prišel: sodnik je tekmo že nadaljeval.");
        }
        if (vnos.odlocitev() == NapravaVnosi.OdlocitevNiPrisel.KLIC) {
            // vsak klic odgovori na eno javljanje po prvem; ponovljen klic ne steje dvakrat
            z.setPonovniKlici(Math.max(z.getPonovniKlici(), p.javljenNiPrisel() - 1));
            return;
        }
        int zmagovalec = p.niPrisel() == 1 ? 2 : 1;
        Long idNaprava = z.getIdNaprava();
        tekmaStoritev.vnesiRezultat(tekma.getId(), new VnosRezultata(IzidTekme.BREZ_BOJA, null, null,
                zmagovalec, List.of()));
        // napredovanje v mrezi lahko izprazni sejo; naprava naj tekmo pokaze kot zadnjo
        PotekTekme po = potekRepozitorij.findById(tekma.getId()).orElseThrow();
        po.setKoncanoOb(zdaj());
        po.setIdNaprava(idNaprava);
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
                        n.getZadnjiStikOb(), prej == null ? null : prej.kodaVeljaDo(), n.getPrikaz(), n.getSkritaOb(),
                        n.getBaterija(), n.getPolniSe()));
            } else if (n.cakaNaNapravo(zdaj)) {
                NapravaDto.Mize prej = mize.get(n.getMiza());
                mize.put(n.getMiza(), prej != null && "POVEZANA".equals(prej.stanje())
                        ? new NapravaDto.Mize(prej.miza(), prej.stanje(), prej.opis(), prej.povezanaOb(),
                                prej.zadnjiStikOb(), n.getKodaVeljaDo(), prej.prikaz(), prej.skritaOb(),
                                prej.baterija(), prej.polniSe())
                        : new NapravaDto.Mize(n.getMiza(), "KODA", null, null, null, n.getKodaVeljaDo(), null, null,
                                null, null));
            }
        }
        return mize;
    }

    /* Ekipna srecanja v igri za stran Mize (V82): dobljene tekme in tekme, ki jih zdaj
       vodijo naprave miz. Klice MizeStoritev v svoji transakciji. */
    Map<Long, NapravaDto.EkipnoNaMizah> ekipnoNaMizah(List<Long> idjiEkipnihTekem) {
        Map<Long, NapravaDto.EkipnoNaMizah> rezultat = new HashMap<>();
        for (Long idTekme : idjiEkipnihTekem) {
            Srecanje s = srecanjeRepozitorij.najdiZaTekmo(idTekme).orElse(null);
            if (s == null) {
                continue;
            }
            List<NapravaDto.IgraNaMizi> igre = new ArrayList<>();
            for (IgraVTeku v : igreVTeku(s)) {
                igre.add(new NapravaDto.IgraNaMizi(v.potek().getMiza(), v.igra().getOznaka(),
                        priimki(v.igra().getIgralecDomaci(), v.igra().getIgralecDomaci2()),
                        priimki(v.igra().getIgralecGost(), v.igra().getIgralecGost2()),
                        izJson(v.potek().getStanje()), v.potek().getSpremenjenoOb()));
            }
            rezultat.put(idTekme, new NapravaDto.EkipnoNaMizah(s.getDobljeneDomaci(), s.getDobljeneGost(), igre));
        }
        return rezultat;
    }

    private record IgraVTeku(TekmaSrecanja igra, PotekTekmeSrecanja potek) {}

    /* Tekme srecanja, ki jih vodi naprava in se niso koncane (po mizi). */
    private List<IgraVTeku> igreVTeku(Srecanje s) {
        List<TekmaSrecanja> igre = igraRepozitorij.najdiZaSrecanje(s.getId());
        if (igre.isEmpty()) {
            return List.of();
        }
        Map<Long, PotekTekmeSrecanja> poteki = potekIgreRepozitorij
                .findAllById(igre.stream().map(TekmaSrecanja::getId).toList()).stream()
                .collect(Collectors.toMap(PotekTekmeSrecanja::getIdTekmaSrecanja, p -> p));
        List<IgraVTeku> vTeku = new ArrayList<>();
        for (TekmaSrecanja ig : igre) {
            PotekTekmeSrecanja z = poteki.get(ig.getId());
            if (z != null && z.getKoncanoOb() == null && ig.getStatus() == StatusTekmeSrecanja.CAKA) {
                vTeku.add(new IgraVTeku(ig, z));
            }
        }
        vTeku.sort(Comparator.comparingInt((IgraVTeku v) -> v.potek().getMiza()));
        return vTeku;
    }

    /* Poteki tekem v igri (stran Mize, gledalci); tekma brez poteka tega klica manjka. */
    Map<Long, PotekTekme> poteki(List<Tekma> tekme) {
        if (tekme.isEmpty()) {
            return Map.of();
        }
        Map<Long, Tekma> poIdju = tekme.stream().collect(Collectors.toMap(Tekma::getId, t -> t));
        return potekRepozitorij.zaTekme(poIdju.keySet()).stream()
                .filter(z -> !jeIzPrejsnjegaKlica(poIdju.get(z.getIdTekma()), z))
                .collect(Collectors.toMap(PotekTekme::getIdTekma, p -> p));
    }

    /* Potek je nastal pred zdajsnjim klicem: tekma je bila poklicana, klic preklican in
       zdaj poklicana znova. Takega poteka pult in gledalci ne vidijo, sodnik pa na napravi
       izbere, ali nadaljuje ali zacne znova. Premik na drugo mizo casa klica ne spremeni
       (Tekma.poklici), zato tekma, ki tece, ostane v zivo. */
    static boolean jeIzPrejsnjegaKlica(Tekma t, PotekTekme z) {
        return z != null && t.getPoklicanaOb() != null && z.getSpremenjenoOb().isBefore(t.getPoklicanaOb());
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
        zabeleziPrikaz(n, vnos.prikaz(), vnos.vidna(), zdaj());
        zabeleziBaterijo(n, vnos.baterija(), vnos.polniSe());
        return stanjeNaprave(n);
    }

    /* Novo stanje tekme (ali tekme ekipnega srecanja). Starejsa ali ponovljena razlicica
       se ne zapise (odgovor pove, katero ima streznik). */
    @Transactional
    public NapravaDto.Sprejeto potek(NapravaVnosi.Potek vnos, String naslovIp) {
        NapravaMize n = naprava(vnos.zeton(), naslovIp);
        zabeleziStik(n);
        if (vnos.idTekmeSrecanja() != null) {
            TekmaSrecanja igra = igraNaMizi(n, vnos.idTekme(), vnos.idTekmeSrecanja());
            PotekDto potek = preveriPotek(vnos.potek(), igra.getSteviloNizov(), igra.nizovZaZmago());
            return new NapravaDto.Sprejeto(
                    zapisiPotekIgre(vnos.idTekme(), igra.getId(), n, vnos.razlicica(), vnos.casNaprave(), potek));
        }
        Tekma tekma = tekmaNaMizi(n, vnos.idTekme());
        PotekDto potek = preveriPotek(vnos.potek(), tekma);
        return new NapravaDto.Sprejeto(zapisiPotek(tekma, n, vnos.razlicica(), vnos.casNaprave(), potek));
    }

    /* Konec tekme: izid velja takoj (odlocitev lastnika 29. 11. 2026). Ponovljen konec
       (izgubljen odgovor) iste naprave vrne stanje, kot da je uspel. */
    public NapravaDto.Stanje konec(NapravaVnosi.Konec vnos, String naslovIp) {
        // zeton se preveri PRED zaklepom turnirja: poplava smeti ne sme cakati na
        // istem zaklepu kot vnosi izidov
        transakcija.executeWithoutResult(s -> naprava(vnos.zeton(), naslovIp));
        return transakcija.execute(s -> vnos.idTekmeSrecanja() != null
                ? koncajIgroPodZaklepom(vnos, naslovIp)
                : koncajPodZaklepom(vnos, naslovIp));
    }

    /* Postava ekipnega srecanja z naprave (V82): samo, ce je se ni (organizatorjeve ali
       druge mize srecanja naprava ne prepise). Brez povezave ne gre: postava ustvari
       tekme srecanja, ki jih naprava potem vodi. */
    public NapravaDto.Stanje postava(NapravaVnosi.Postava vnos, String naslovIp) {
        transakcija.executeWithoutResult(s -> naprava(vnos.zeton(), naslovIp));
        return transakcija.execute(s -> {
            zaklepi.zakleniTurnirPoTekmi(vnos.idTekme());
            NapravaMize n = naprava(vnos.zeton(), naslovIp);
            zabeleziStik(n);
            Long idNaprava = n.getId();
            Tekma tekma = tekmaVIgriNaMizi(n, vnos.idTekme());
            if (!tekma.getDogodek().jeEkipno()) {
                throw new DomenskaIzjema(NI_NA_MIZI);
            }
            Srecanje srecanje = srecanjeRepozitorij.najdiZaTekmo(tekma.getId())
                    .orElseThrow(() -> new DomenskaIzjema(NI_SRECANJA));
            if (postavaRepozitorij.countBySrecanjeId(srecanje.getId()) > 0) {
                throw new DomenskaIzjema("Postava je že vpisana (organizator ali druga miza srečanja).");
            }
            srecanjeStoritev.nastaviPostavoNaprave(srecanje.getId(), new PostavaVnos(vnos.mesta()));
            return stanjeNaprave(napravaRepozitorij.findById(idNaprava).orElseThrow());
        });
    }

    /* Prikaz in vidnost naprave (V82). Odhod z zaslona se zapise takoj (opozorilo na
       strani Mize), vrnitev ob prvem vprasanju z vidna = true. */
    static void zabeleziPrikaz(NapravaMize n, String prikaz, Boolean vidna, LocalDateTime zdaj) {
        if (prikaz != null) {
            n.setPrikaz(prikaz);
        }
        if (Boolean.FALSE.equals(vidna)) {
            if (n.getSkritaOb() == null) {
                n.setSkritaOb(zdaj);
            }
        } else if (Boolean.TRUE.equals(vidna)) {
            n.setSkritaOb(null);
        }
    }

    /* Baterija naprave (V87). Sporocilo brez podatka (brskalnik ga ne pozna, odhod z
       zaslona) zadnjega znanega ne pobrise. */
    private static void zabeleziBaterijo(NapravaMize n, Integer baterija, Boolean polniSe) {
        if (baterija != null) {
            n.setBaterija(baterija);
            n.setPolniSe(polniSe);
        }
    }

    /* Konec tekme ekipnega srecanja: izid gre po poti organizatorja (prag zmag, konec
       ekipne tekme v mrezi, ko je srecanje odloceno; tedaj se miza sprosti). */
    private NapravaDto.Stanje koncajIgroPodZaklepom(NapravaVnosi.Konec vnos, String naslovIp) {
        zaklepi.zakleniTurnirPoTekmi(vnos.idTekme());
        NapravaMize n = naprava(vnos.zeton(), naslovIp);
        Long idNaprava = n.getId();
        Long idIgre = vnos.idTekmeSrecanja();
        TekmaSrecanja igra = igraRepozitorij.findById(idIgre).orElse(null);
        if (igra != null && igra.getStatus() == StatusTekmeSrecanja.KONCANA) {
            PotekTekmeSrecanja z = potekIgreRepozitorij.findById(idIgre).orElse(null);
            if (z != null && z.getKoncanoOb() != null && idNaprava.equals(z.getIdNaprava())) {
                return stanjeNaprave(n);
            }
            throw new DomenskaIzjema("Izid te tekme je že vpisan na pultu. Pokliči organizatorja, če se ne ujema.");
        }
        igra = igraNaMizi(n, vnos.idTekme(), idIgre);
        PotekDto potek = preveriPotek(vnos.potek(), igra.getSteviloNizov(), igra.nizovZaZmago());
        zapisiPotekIgre(vnos.idTekme(), idIgre, n, vnos.razlicica(), vnos.casNaprave(), potek);
        srecanjeStoritev.vnesiRezultatNaprave(idIgre,
                izidIgre(igra.nizovZaZmago(), potek, vnos.vrsta(), vnos.predal()));
        // konec ekipne tekme v mrezi lahko izprazni sejo
        PotekTekmeSrecanja z = potekIgreRepozitorij.findById(idIgre).orElseThrow();
        z.setKoncanoOb(zdaj());
        z.setIdNaprava(idNaprava);
        return stanjeNaprave(napravaRepozitorij.findById(idNaprava).orElseThrow());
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
        zapisiPotek(tekma, n, vnos.razlicica(), vnos.casNaprave(), potek);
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
        Map<Long, PotekTekme> poteki = poteki(tekme);
        Map<Long, String> skupine = oznakeSkupin(tekme);
        LocalDateTime zdaj = zdaj();
        List<NapravaDto.VZivo> rezultat = new ArrayList<>();
        for (Tekma t : tekme) {
            if (t.getDogodek().jeEkipno()) {
                rezultat.add(vZivoEkipno(t, skupine.get(t.getIdSkupina()), zdaj));
                continue;
            }
            PotekTekme z = poteki.get(t.getId());
            PotekDto p = z == null ? null : izJson(z.getStanje());
            rezultat.add(new NapravaDto.VZivo(t.getId(), t.getDogodek().getId(), t.getDogodek().getIme(),
                    del(t, skupine.get(t.getIdSkupina())), t.getMiza(), t.getMiza2(),
                    ime(t.getPrijava1()), ime(t.getPrijava2()), priimek(t.getPrijava1()), priimek(t.getPrijava2()),
                    p == null ? List.of() : p.nizi(), p == null ? null : p.tocke(),
                    p == null ? null : kdoServira(p), z != null && z.getZacetekOb() != null, t.getPoklicanaOb(),
                    minutOdKlica(t.getPoklicanaOb(), zdaj), null, null, null));
        }
        return rezultat;
    }

    /* Ekipna tekma za gledalce: dobljene tekme srecanja in tekme, ki se zdaj igrajo na
       napravah miz (imena igralcev so javna kot v zapisniku srecanja). */
    private NapravaDto.VZivo vZivoEkipno(Tekma t, String oznakaSkupine, LocalDateTime zdaj) {
        Srecanje s = srecanjeRepozitorij.najdiZaTekmo(t.getId()).orElse(null);
        List<NapravaDto.IgraVZivo> igre = new ArrayList<>();
        if (s != null) {
            for (IgraVTeku v : igreVTeku(s)) {
                PotekDto p = izJson(v.potek().getStanje());
                igre.add(new NapravaDto.IgraVZivo(v.potek().getMiza(), v.igra().getOznaka(),
                        priimki(v.igra().getIgralecDomaci(), v.igra().getIgralecDomaci2()),
                        priimki(v.igra().getIgralecGost(), v.igra().getIgralecGost2()),
                        p.nizi(), p.tocke(), kdoServira(p)));
            }
        }
        return new NapravaDto.VZivo(t.getId(), t.getDogodek().getId(), t.getDogodek().getIme(),
                del(t, oznakaSkupine), t.getMiza(), t.getMiza2(), ime(t.getPrijava1()), ime(t.getPrijava2()),
                priimek(t.getPrijava1()), priimek(t.getPrijava2()),
                List.of(), null, null, s != null && postavaRepozitorij.countBySrecanjeId(s.getId()) > 0,
                t.getPoklicanaOb(), minutOdKlica(t.getPoklicanaOb(), zdaj),
                s == null ? 0 : s.getDobljeneDomaci(), s == null ? 0 : s.getDobljeneGost(), igre);
    }

    /* Mize dvorane za gledalce (javno). Stevilo in izklopljene mize nastavi glavni turnir
       skupnih miz (V78); o drugih turnirjih teh miz odgovor pove samo stevilke zasedenih,
       da miza, na kateri igra drug turnir, ni videti prosta. Lastnistva ne preverja:
       gledalec ni prijavljen. */
    @Transactional(readOnly = true)
    public NapravaDto.Dvorana dvorana(Long idTurnir) {
        Skupina skupina = skupina(turnirRepozitorij.idGlavnegaZaMize(idTurnir)
                .orElseThrow(() -> new NiNajdenoIzjema("Turnir z id " + idTurnir + " ne obstaja.")));
        List<Long> drugi = skupina.idji().stream().filter(id -> !id.equals(idTurnir)).toList();
        List<Integer> zasedene = drugi.isEmpty() ? List.of()
                : tekmaRepozitorij.naMizahTurnirjev(drugi).stream()
                        .flatMap(t -> MizeStoritev.mizeTekme(t).stream()).distinct().sorted().toList();
        return new NapravaDto.Dvorana(skupina.glavni().getSteviloMiz(),
                List.copyOf(skupina.glavni().getIzklopljeneMize()), zasedene);
    }

    /* Cele minute od klica na mizo; ura streznika, ki se vmes popravi nazaj, ne da
       negativnih minut. */
    static Integer minutOdKlica(LocalDateTime poklicanaOb, LocalDateTime zdaj) {
        return poklicanaOb == null ? null : (int) Math.max(0, ChronoUnit.MINUTES.between(poklicanaOb, zdaj));
    }

    // ---------- pravila poteka ----------

    /* Preveri stanje, ki ga je poslala naprava, in vrne njegovo cisto obliko: odigrani
       nizi so veljavni nizi namiznega tenisa po vrsti in po odlocenem nizu ni nobenega
       (NiziPravila), tocke trenutnega niza so v mejah in jih ni, ko je tekma odlocena
       ali ko sodnik vpisuje cele nize. */
    static PotekDto preveriPotek(PotekDto p, Tekma tekma) {
        return preveriPotek(p, tekma.getSteviloNizov(), tekma.nizovZaZmago());
    }

    static PotekDto preveriPotek(PotekDto p, int steviloNizov, int zaZmago) {
        List<NizVnos> nizi = p.nizi() == null ? List.of() : List.copyOf(p.nizi());
        if (nizi.size() > steviloNizov) {
            throw new NeveljavenVnosIzjema("Tekma ima največ " + steviloNizov + " nizov.");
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
        // niz time-outa ima pomen samo, ce je stran time-out vzela
        // javljanje in cas »ni prisel« imata pomen samo, ce igralca res pogresajo
        boolean niPrisel = p.niPrisel() != null;
        // preklic velja samo, dokler sodnik organizatorja ne poklice znova
        Boolean preklican = p.organizatorOb() == null && Boolean.TRUE.equals(p.organizatorPreklican()) ? true : null;
        return new PotekDto(p.nacin(), nizi, tocke, p.servisPrvi(), p.timeout1(), p.timeout2(),
                p.rumeni1(), p.rumeni2(), p.rdeci1(), p.rdeci2(), p.casovnik(), p.niPrisel(), p.zacetekOb(),
                p.timeout1() ? p.timeoutNiz1() : null, p.timeout2() ? p.timeoutNiz2() : null,
                niPrisel ? p.niPriselJavljen() : null, niPrisel ? p.niPriselOb() : null,
                p.organizatorOb(), preklican);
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

    /* Izid tekme ekipnega srecanja. Stran 1 je domaca ekipa srecanja. Pri predaji
       srecanje (kot pri w.o.) zmagovalcu pripise nize brez tock (SrecanjeStoritev). */
    static VnosRezultataSrecanja izidIgre(int zaZmago, PotekDto potek, NapravaVnosi.VrstaKonca vrsta,
                                          Integer predal) {
        if (vrsta == NapravaVnosi.VrstaKonca.PREDAJA) {
            if (predal == null) {
                throw new NeveljavenVnosIzjema("Povej, kdo je predal tekmo.");
            }
            return new VnosRezultataSrecanja(IzidTekme.PREDAJA, null, null,
                    predal == 1 ? StranEkipe.GOST : StranEkipe.DOMACI, List.of());
        }
        int d1 = 0;
        int d2 = 0;
        for (NizVnos n : potek.nizi()) {
            if (n.tocke1() > n.tocke2()) d1++;
            else d2++;
        }
        if (Math.max(d1, d2) != zaZmago) {
            throw new NeveljavenVnosIzjema("Tekma še ni odločena: zmagovalec potrebuje " + zaZmago + " dobljene nize.");
        }
        return new VnosRezultataSrecanja(null, d1, d2, null, potek.nizi());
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

    /* Tekma posameznikov ali dvojic, ki je zdaj v igri na mizi naprave. */
    private Tekma tekmaNaMizi(NapravaMize n, Long idTekme) {
        Tekma tekma = tekmaVIgriNaMizi(n, idTekme);
        if (tekma.getDogodek().jeEkipno()) {
            throw new DomenskaIzjema(NI_NA_MIZI);
        }
        return tekma;
    }

    /* Tekma, ki je zdaj v igri na mizi naprave (pri ekipni tudi na drugi mizi srecanja),
       v turnirju z vklopljenimi napravami. */
    private Tekma tekmaVIgriNaMizi(NapravaMize n, Long idTekme) {
        Skupina skupina = skupinaNaprave(n);
        if (!skupina.glavni().isNapraveNaMizah() || skupina.glavni().jeUvozen()) {
            throw new DomenskaIzjema(IZKLOPLJENO);
        }
        Tekma tekma = idTekme == null ? null : tekmaRepozitorij.najdiZVsem(idTekme).orElse(null);
        if (tekma == null || !skupina.idji().contains(tekma.getDogodek().getTurnir().getId())
                || tekma.getStatus() != StatusTekme.V_IGRI || !tekma.naMizi(n.getMiza())) {
            throw new DomenskaIzjema(NI_NA_MIZI);
        }
        return tekma;
    }

    /* Tekma ekipnega srecanja, ki jo naprava sme voditi: srecanje je na mizi naprave,
       tekma se caka na izid in je ne vodi druga miza srecanja. */
    private TekmaSrecanja igraNaMizi(NapravaMize n, Long idTekme, Long idIgre) {
        Tekma tekma = tekmaVIgriNaMizi(n, idTekme);
        TekmaSrecanja igra = tekma.getDogodek().jeEkipno() ? igraRepozitorij.findById(idIgre).orElse(null) : null;
        if (igra == null || igra.getSrecanje().getTekma() == null
                || !tekma.getId().equals(igra.getSrecanje().getTekma().getId())) {
            throw new DomenskaIzjema(NI_NA_MIZI);
        }
        if (igra.getStatus() == StatusTekmeSrecanja.NEODIGRANA) {
            throw new DomenskaIzjema("Srečanje je že odločeno, ta tekma se ne igra.");
        }
        if (igra.getStatus() != StatusTekmeSrecanja.CAKA) {
            throw new DomenskaIzjema("Izid te tekme je že vpisan na pultu. Pokliči organizatorja, če se ne ujema.");
        }
        PotekTekmeSrecanja z = potekIgreRepozitorij.findById(idIgre).orElse(null);
        if (z != null && z.getMiza() != n.getMiza()) {
            throw new DomenskaIzjema("To tekmo vodi miza " + z.getMiza() + ".");
        }
        return igra;
    }

    /* Zapise novejso razlicico poteka tekme srecanja. Prvi zapis tekmo dodeli mizi
       naprave: tece pod zaklepom turnirja, da je dve mizi ne zacneta hkrati. */
    private int zapisiPotekIgre(Long idTekme, Long idIgre, NapravaMize n, int razlicica, long casNaprave,
                                PotekDto potek) {
        long zamik = System.currentTimeMillis() - casNaprave;
        PotekDto p = vCasStreznika(potek, zamik);
        PotekTekmeSrecanja z = potekIgreRepozitorij.zaZapis(idIgre).orElse(null);
        if (z == null) {
            zaklepi.zakleniTurnirPoTekmi(idTekme);
            z = potekIgreRepozitorij.zaZapis(idIgre).orElse(null);
            if (z != null && z.getMiza() != n.getMiza()) {
                throw new DomenskaIzjema("To tekmo vodi miza " + z.getMiza() + ".");
            }
            if (z == null) {
                z = new PotekTekmeSrecanja(idIgre, n.getMiza());
            }
        }
        if (z.getRazlicica() > 0 && razlicica <= z.getRazlicica()) {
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
        potekIgreRepozitorij.save(z);
        return razlicica;
    }

    /* Zapise novejso razlicico poteka; casi gredo iz ure naprave v uro streznika. */
    private int zapisiPotek(Tekma tekma, NapravaMize n, int razlicica, long casNaprave, PotekDto potek) {
        long zamik = System.currentTimeMillis() - casNaprave;
        PotekDto p = vCasStreznika(potek, zamik);
        PotekTekme z = potekRepozitorij.zaZapis(tekma.getId()).orElse(null);
        if (z == null) {
            z = new PotekTekme(tekma.getId());
        } else if (razlicica <= z.getRazlicica()) {
            return z.getRazlicica();
        } else if (jeIzPrejsnjegaKlica(tekma, z)) {
            // prvi potek novega klica: zacetek pove naprava (nadaljevanje ga prinese s seboj)
            z.setZacetekOb(null);
            z.setKoncanoOb(null);
            z.setPonovniKlici(0);
        }
        z.setStanje(JsonBranja.zapisi(p));
        z.setRazlicica(razlicica);
        z.setIdNaprava(n.getId());
        z.setSpremenjenoOb(zdaj());
        if (z.getZacetekOb() == null && p.zacetekOb() != null) {
            z.setZacetekOb(LocalDateTime.ofInstant(Instant.ofEpochMilli(p.zacetekOb()), ZoneId.systemDefault())
                    .truncatedTo(ChronoUnit.MILLIS));
        }
        // igralec je prisel: klici organizatorja veljajo samo za to »ni prisel«
        if (p.niPrisel() == null) {
            z.setPonovniKlici(0);
        }
        potekRepozitorij.save(z);
        return razlicica;
    }

    static PotekDto vCasStreznika(PotekDto p, long zamik) {
        PotekDto.Casovnik c = p.casovnik() == null ? null
                : new PotekDto.Casovnik(p.casovnik().vrsta(), p.casovnik().zacetekOb() + zamik, p.casovnik().trajanje());
        return new PotekDto(p.nacin(), p.nizi(), p.tocke(), p.servisPrvi(), p.timeout1(), p.timeout2(),
                p.rumeni1(), p.rumeni2(), p.rdeci1(), p.rdeci2(), c, p.niPrisel(),
                p.zacetekOb() == null ? null : p.zacetekOb() + zamik, p.timeoutNiz1(), p.timeoutNiz2(),
                p.niPriselJavljen(), p.niPriselOb() == null ? null : p.niPriselOb() + zamik,
                p.organizatorOb() == null ? null : p.organizatorOb() + zamik, p.organizatorPreklican());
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
            MizeStoritev.ProstaMiza prosta = vklopljeno ? mize.prostaMiza(glavni.getId(), n.getMiza()) : null;
            return new NapravaDto.Stanje(n.getMiza(), ime, vklopljeno, cas, null, null,
                    vklopljeno ? null : IZKLOPLJENO, zadnja,
                    prosta == null || prosta.prostaOd() == null ? null : vMilisekunde(prosta.prostaOd()),
                    prosta == null ? null : prosta.sodnik(), false);
        }
        if (!vklopljeno) {
            return new NapravaDto.Stanje(n.getMiza(), ime, false, cas, null, null, IZKLOPLJENO, zadnja);
        }
        Tekma t = tekmaRepozitorij.najdiZVsem(naMizi.getId()).orElseThrow();
        String del = delZKolom(t);
        if (t.getDogodek().jeEkipno()) {
            Srecanje s = srecanjeRepozitorij.najdiZaTekmo(t.getId()).orElse(null);
            return s == null
                    ? new NapravaDto.Stanje(n.getMiza(), ime, true, cas, null, null, NI_SRECANJA, zadnja)
                    : new NapravaDto.Stanje(n.getMiza(), ime, true, cas, null, srecanje(t, s, del), null, zadnja);
        }
        PotekTekme z = potekRepozitorij.findById(t.getId()).orElse(null);
        boolean prejsnjiKlic = jeIzPrejsnjegaKlica(t, z);
        NapravaDto.Tekma tekma = new NapravaDto.Tekma(t.getId(), t.getDogodek().getIme(), del,
                t.getSteviloNizov(), t.nizovZaZmago(), t.getDogodek().jeDvojice(),
                igralec(t.getPrijava1()), igralec(t.getPrijava2()),
                t.getSodnik() == null ? null : t.getSodnik().polnoIme(), t.getPoklicanaOb(),
                z == null ? null : izJson(z.getStanje()), z == null ? 0 : z.getRazlicica(),
                z == null || prejsnjiKlic ? 0 : z.getPonovniKlici(), prejsnjiKlic);
        // nastavitev dvorane (pri skupnih mizah glavnega turnirja), kot na strani Mize
        return new NapravaDto.Stanje(n.getMiza(), ime, true, cas, tekma, null, null, zadnja, null, null,
                glavni.isPorazenecSodi());
    }

    /* Ekipno srecanje za napravo: izbira postave (ce je se ni) ali tekme po vrsti s
       poteki (tudi tiste, ki jih vodi druga miza: naprava jih pokaze, ne vodi). */
    private NapravaDto.Srecanje srecanje(Tekma t, Srecanje s, String del) {
        Srecanje.Pravila pravila = s.pravila();
        FormatSrecanja format = pravila.format();
        String ekipa1 = s.getEkipaDomaci().prikazanoIme();
        String ekipa2 = s.getEkipaGost().prikazanoIme();
        boolean brezPostave = postavaRepozitorij.countBySrecanjeId(s.getId()) == 0;
        NapravaDto.PostavaIzbira izbira = brezPostave
                ? new NapravaDto.PostavaIzbira(format.pozicijeDomaci(), format.pozicijeGost(), format.imaDvojice(),
                        format.izbiraDvojice(), clani(s.getEkipaDomaci()), clani(s.getEkipaGost()))
                : null;
        List<TekmaSrecanja> igre = brezPostave ? List.of() : igraRepozitorij.najdiZaSrecanje(s.getId());
        Map<Long, PotekTekmeSrecanja> poteki = igre.isEmpty() ? Map.of()
                : potekIgreRepozitorij.findAllById(igre.stream().map(TekmaSrecanja::getId).toList()).stream()
                        .collect(Collectors.toMap(PotekTekmeSrecanja::getIdTekmaSrecanja, p -> p));
        List<NapravaDto.Igra> igreDto = new ArrayList<>();
        for (TekmaSrecanja ig : igre) {
            PotekTekmeSrecanja z = poteki.get(ig.getId());
            igreDto.add(new NapravaDto.Igra(ig.getId(), ig.getZaporedje(), ig.getOznaka(),
                    ig.getTip() == TipTekmeSrecanja.DVOJICE,
                    igralecIgre(ig.getIgralecDomaci(), ig.getIgralecDomaci2(), ekipa1),
                    igralecIgre(ig.getIgralecGost(), ig.getIgralecGost2(), ekipa2),
                    ig.getStatus().name(), ig.getDobljeniNiziDomaci(), ig.getDobljeniNiziGost(),
                    z == null ? null : z.getMiza(), z == null ? null : izJson(z.getStanje()),
                    z == null ? 0 : z.getRazlicica()));
        }
        int nizov = pravila.steviloNizov();
        return new NapravaDto.Srecanje(t.getId(), s.getId(), t.getDogodek().getIme(), del, ekipa1, ekipa2,
                pravila.zmagZaSrecanje(), s.getDobljeneDomaci(), s.getDobljeneGost(), nizov, nizov / 2 + 1,
                t.getMiza(), t.getMiza2(), izbira, igreDto);
    }

    private List<NapravaDto.Clan> clani(Ekipa e) {
        return kaderRepozitorij.najdiZaEkipo(e.getId()).stream()
                .map(k -> new NapravaDto.Clan(k.getIgralec().getId(), k.getIgralec().getIme(), k.getIgralec().getPriimek()))
                .toList();
    }

    private static NapravaDto.Igralec igralecIgre(si.turnirko.modeli.Igralec a, si.turnirko.modeli.Igralec b,
                                                   String ekipa) {
        if (a == null) {
            return new NapravaDto.Igralec(null, "?", ekipa);
        }
        if (b == null) {
            return new NapravaDto.Igralec(a.getIme(), a.getPriimek(), ekipa);
        }
        return new NapravaDto.Igralec(null, a.getPriimek() + " / " + b.getPriimek(), ekipa);
    }

    private static String priimki(si.turnirko.modeli.Igralec a, si.turnirko.modeli.Igralec b) {
        if (a == null) {
            return "?";
        }
        return b == null ? a.getPriimek() : a.getPriimek() + " / " + b.getPriimek();
    }

    /* Zadnja tekma, ki jo je naprava koncala; pri ekipni tekmi celo srecanje, ko je
       koncano (dokler tece, je na zaslonu srecanje samo). */
    private NapravaDto.Zadnja zadnja(NapravaMize n) {
        PotekTekme z = potekRepozitorij.findFirstByIdNapravaAndKoncanoObNotNullOrderByKoncanoObDesc(n.getId())
                .orElse(null);
        PotekTekmeSrecanja zs = potekIgreRepozitorij
                .findFirstByIdNapravaAndKoncanoObNotNullOrderByKoncanoObDesc(n.getId()).orElse(null);
        if (zs != null && (z == null || zs.getKoncanoOb().isAfter(z.getKoncanoOb()))) {
            TekmaSrecanja igra = igraRepozitorij.findById(zs.getIdTekmaSrecanja()).orElse(null);
            Tekma t = igra == null || igra.getSrecanje().getTekma() == null ? null
                    : tekmaRepozitorij.najdiZVsem(igra.getSrecanje().getTekma().getId()).orElse(null);
            if (t == null || t.getStatus() != StatusTekme.KONCANA) {
                return null;
            }
            // ekipno: samo izid ekip (lastnik 14. 12. 2026), brez tekem srecanja
            return new NapravaDto.Zadnja(t.getId(), ime(t.getPrijava1()), ime(t.getPrijava2()),
                    t.getDobljeniNizi1(), t.getDobljeniNizi2(), true, false,
                    t.getDogodek().getIme(), delZKolom(t), igralec(t.getPrijava1()), igralec(t.getPrijava2()),
                    List.of(), zmagovalec(t), false, false, false, 0, 0, milisekunde(t.getKoncanaOb()), null);
        }
        if (z == null) {
            return null;
        }
        Tekma t = tekmaRepozitorij.najdiZVsem(z.getIdTekma()).orElse(null);
        if (t == null || t.getStatus() != StatusTekme.KONCANA) {
            return null;
        }
        boolean brezBoja = t.getIzidTip() == IzidTekme.BREZ_BOJA;
        // uradne tocke nizov (tudi po popravku organizatorja); brez boja jih ni
        List<NizVnos> tocke = brezBoja ? List.of()
                : nizRepozitorij.findByTekmaIdOrderByZaporednaStAsc(t.getId()).stream()
                        .map(x -> new NizVnos(x.getTocke1(), x.getTocke2())).toList();
        // kartoni niso del uradnega izida: so samo na poteku naprave
        PotekDto p = izJson(z.getStanje());
        Long trajanje = brezBoja || z.getZacetekOb() == null || z.getKoncanoOb() == null ? null
                : Duration.between(z.getZacetekOb(), z.getKoncanoOb()).toMillis();
        return new NapravaDto.Zadnja(t.getId(), ime(t.getPrijava1()), ime(t.getPrijava2()),
                t.getDobljeniNizi1(), t.getDobljeniNizi2(), false, brezBoja,
                t.getDogodek().getIme(), delZKolom(t), igralec(t.getPrijava1()), igralec(t.getPrijava2()),
                tocke, zmagovalec(t), t.getIzidTip() == IzidTekme.PREDAJA,
                p.rumeni1(), p.rumeni2(), p.rdeci1(), p.rdeci2(), milisekunde(t.getKoncanaOb()), trajanje);
    }

    /* 1 ali 2 po strani zmagovalca; 0 = zmagovalec ni znan. */
    private static int zmagovalec(Tekma t) {
        if (t.getZmagovalec() == null) {
            return 0;
        }
        return t.getPrijava1() != null && t.getZmagovalec().getId().equals(t.getPrijava1().getId()) ? 1 : 2;
    }

    private static Long milisekunde(LocalDateTime cas) {
        return cas == null ? null : vMilisekunde(cas);
    }

    /* Del tekmovanja za glavo naprave in listek zadnje tekme (»Skupina 3 · 2. kolo«,
       »polfinale«). */
    private String delZKolom(Tekma t) {
        String oznakaSkupine = t.getIdSkupina() == null ? null
                : skupinaRepozitorij.findById(t.getIdSkupina()).map(s -> s.getOznaka()).orElse(null);
        String del = del(t, oznakaSkupine);
        return t.getFaza() == FazaTekme.SKUPINA ? del + " · " + t.getKolo() + ". kolo" : del;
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

    private static String priimek(Prijava p) {
        return p == null ? null : p.prikazaniPriimek();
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

    /* Cas streznika v milisekundah od 1. 1. 1970 (streznik tece v UTC; brez tega bi
       vmesnik LocalDateTime prebral kot slovenski cas in se zmotil za uro ali dve). */
    static long vMilisekunde(LocalDateTime cas) {
        return cas.atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
    }
}
