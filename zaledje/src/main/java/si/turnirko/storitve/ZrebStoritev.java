/* Zreb tekem za dogodek. Podprti so stirje sistemi:

   - IZLOCILNI: klasicna izlocilna mreza za poljubno stevilo igralcev
     (>= 2); mreza se razsiri na najblizjo potenco 2, manjkajoca mesta so
     PROSTA MESTA (bye). Prosta mesta so enakomerno razprsena po "seed"
     vrstnem redu, tako da se dve nikoli ne srecata.

   - KROZNI (vsak z vsakim): po krozni metodi se ustvarijo vse tekme;
     razvrstitev doloca lestvica (glej RazvrstitevStoritev).

   - SKUPINE_IZLOCILNI: igralci se razdelijo v skupine (krozni del znotraj
     skupine), najboljsi napredujejo v izlocilno mrezo. Izlocilni del se
     zgenerira sele, ko so vse skupine odigrane (glej SkupineStoritev),
     zato se tu ustvarijo samo skupine in njihove tekme.

   - SKUPINE (format TOP): igra najboljsih N; skupine so RANGI in ne
     enakovredne skupine, izlocilnega dela ni.

   KDO JE NOSILEC IN KAM PADE, doloca NosilciStoritev. Zreb sam samo prebere
   jakostni vrstni red (IzborStoritev), ga zabelezi v Prijava.stNosilca in iz
   razporeditve sestavi tekme. Izjema so DVOJICE: para ni mogoce jakostno
   umestiti (rating para ne obstaja, dvojice v rating ne stejejo), zato se
   zrebajo povsem nakljucno.

   Vse tekme izlocilne mreze dobijo EKSPLICITNE povezave na izvorni tekmi
   (idIzvorTekma1/2 + vloga ZMAGOVALEC), po katerih tece napredovanje. */
package si.turnirko.storitve;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import si.turnirko.dto.IzlocilniPredlogDto;
import si.turnirko.dto.RocniSkupineVnos;
import si.turnirko.dto.SkupinePredlogDto;
import si.turnirko.dto.SvVnos;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.izjeme.NeveljavenVnosIzjema;
import si.turnirko.izjeme.NiNajdenoIzjema;
import si.turnirko.modeli.Dogodek;
import si.turnirko.modeli.FazaTekme;
import si.turnirko.modeli.IzidTekme;
import si.turnirko.modeli.Prijava;
import si.turnirko.modeli.RatingStanje;
import si.turnirko.modeli.SistemTekmovanja;
import si.turnirko.modeli.Skupina;
import si.turnirko.modeli.StatusTekme;
import si.turnirko.modeli.StatusTekmovanja;
import si.turnirko.modeli.Tekma;
import si.turnirko.modeli.Turnir;
import si.turnirko.modeli.VlogaIzvora;
import si.turnirko.pomozno.OznakaSkupine;
import si.turnirko.repozitoriji.DogodekRepozitorij;
import si.turnirko.repozitoriji.KaderEkipeRepozitorij;
import si.turnirko.repozitoriji.PrijavaRepozitorij;
import si.turnirko.repozitoriji.RatingStanjeRepozitorij;
import si.turnirko.repozitoriji.SkupinaRepozitorij;
import si.turnirko.repozitoriji.StupaDogodekRepozitorij;
import si.turnirko.repozitoriji.TekmaRepozitorij;

@Service
public class ZrebStoritev {

    /* Najmanjse stevilo igralcev za smiselen skupinski sistem (vsaj 2
       skupini po vsaj 3 igralce). */
    public static final int NAJMANJ_ZA_SKUPINE = 6;

    /* Skupine za mesta: vsaj dve skupini po dve prijavi - ekipna prvenstva
       mladih imajo pogosto le nekaj ekip. */
    public static final int NAJMANJ_ZA_SKUPINE_ZA_MESTA = 4;

    /* Iz vsake skupine napredujeta dva najboljsa v izlocilni del. */
    static final int NAPREDUJE_IZ_SKUPINE = 2;

    private final DogodekRepozitorij dogodekRepozitorij;
    private final PrijavaRepozitorij prijavaRepozitorij;
    private final TekmaRepozitorij tekmaRepozitorij;
    private final SkupinaRepozitorij skupinaRepozitorij;
    private final RatingStanjeRepozitorij ratingStanjeRepozitorij;
    private final IzborStoritev izborStoritev;
    private final NosilciStoritev nosilci;
    private final EkipneTekmeStoritev ekipneTekme;
    private final KaderEkipeRepozitorij kaderRepozitorij;
    private final LastnistvoStoritev lastnistvo;
    private final SvRegijaStoritev svRegija;
    private final StupaDogodekRepozitorij stupaDogodki;

    public ZrebStoritev(DogodekRepozitorij dogodekRepozitorij,
                        PrijavaRepozitorij prijavaRepozitorij,
                        TekmaRepozitorij tekmaRepozitorij,
                        SkupinaRepozitorij skupinaRepozitorij,
                        RatingStanjeRepozitorij ratingStanjeRepozitorij,
                        IzborStoritev izborStoritev,
                        NosilciStoritev nosilci,
                        EkipneTekmeStoritev ekipneTekme,
                        KaderEkipeRepozitorij kaderRepozitorij,
                        LastnistvoStoritev lastnistvo,
                        SvRegijaStoritev svRegija,
                        StupaDogodekRepozitorij stupaDogodki) {
        this.dogodekRepozitorij = dogodekRepozitorij;
        this.prijavaRepozitorij = prijavaRepozitorij;
        this.tekmaRepozitorij = tekmaRepozitorij;
        this.skupinaRepozitorij = skupinaRepozitorij;
        this.ratingStanjeRepozitorij = ratingStanjeRepozitorij;
        this.izborStoritev = izborStoritev;
        this.nosilci = nosilci;
        this.ekipneTekme = ekipneTekme;
        this.kaderRepozitorij = kaderRepozitorij;
        this.lastnistvo = lastnistvo;
        this.svRegija = svRegija;
        this.stupaDogodki = stupaDogodki;
    }

    /* Nakljucje zivi v NosilciStoritev, da je ves zreb - razporeditev nosilcev
       IN krozni razpored - ponovljiv iz enega samega semena. */
    void nastaviNakljucje(Random nakljucje) {
        nosilci.nastaviNakljucje(nakljucje);
    }

    private Random nakljucje() {
        return nosilci.nakljucje();
    }

    /* Izvede zreb za dogodek in ustvari vse tekme (glede na sistem). */
    @Transactional
    public List<Tekma> izvediZreb(Long idDogodka) {
        lastnistvo.preveriTurnirPoDogodku(idDogodka);
        preveriRacunalniski(idDogodka);
        Dogodek dogodek = dogodekRepozitorij.najdiSTurnirjem(idDogodka)
                .orElseThrow(() -> new NiNajdenoIzjema("Dogodek z id " + idDogodka + " ne obstaja."));

        // ponovni zreb je popravek do prve tekme: prejsnji zreb se razveljavi
        // (razveljaviZreb sam zavrne zacet zreb)
        if (tekmaRepozitorij.existsByDogodekId(idDogodka)) {
            razveljaviZreb(dogodek);
        }
        if (dogodek.getStatus() != StatusTekmovanja.PRIPRAVA) {
            throw new DomenskaIzjema("Zreb je mogoc samo, dokler je dogodek v pripravi.");
        }

        List<Prijava> prijave = prijavaRepozitorij.najdiZaDogodekSStatusom(
                idDogodka, Prijava.StatusPrijave.PRIJAVLJEN);
        if (dogodek.jeDvojice()) {
            preveriSestavljenePare(prijave);
        }
        if (dogodek.jeEkipno()) {
            preveriKadre(dogodek, prijave);
        }
        if (prijave.size() < 2) {
            throw new DomenskaIzjema("Za zreb sta potrebna vsaj 2 "
                    + (dogodek.jeDvojice() ? "sestavljena para"
                            : dogodek.jeEkipno() ? "prijavljeni ekipi" : "prijavljena igralca")
                    + " (trenutno: " + prijave.size() + ").");
        }

        zabeleziRatingObZrebu(prijave);

        List<Tekma> vseTekme = switch (dogodek.getSistemTekmovanja()) {
            case IZLOCILNI -> zrebIzlocilni(dogodek, prijave);
            case KROZNI -> zrebKrozni(dogodek, prijave);
            case SKUPINE_IZLOCILNI -> zrebSkupine(dogodek, prijave);
            case SKUPINE -> zrebSkupinePoJakosti(dogodek, prijave);
            case SKUPINE_ZA_MESTA -> zrebSkupine(dogodek, prijave);
            case SV_REGIJA -> svRegija.izvediZrebSkupin(dogodek, zabeleziJakostnaMesta(prijave));
        };
        // ekipne tekme z obema ekipama dobijo srecanje (postava, posamicne tekme)
        if (dogodek.jeEkipno()) {
            ekipneTekme.zagotoviSrecanja(dogodek.getId());
        }

        zacniDogodek(dogodek);
        return vseTekme;
    }

    /* Tekmovanje, povezano s Stupo (V85): uradni zreb nastane tam in se prenese.
       Racunalniski zreb Turnirka bi bil drug, neveljaven; rocni vpis ostane za silo. */
    void preveriRacunalniski(Long idDogodka) {
        if (stupaDogodki.existsById(idDogodka)) {
            throw new DomenskaIzjema("Uradni žreb tega tekmovanja nastane v Stupi in se prenese v Turnirka."
                    + " Za silo ga vpiši ročno.");
        }
    }

    /* Zreb pomeni zacetek tekmovanja. */
    public static void zacniDogodek(Dogodek dogodek) {
        dogodek.setStatus(StatusTekmovanja.V_TEKU);
        if (dogodek.getTurnir().getStatus() == StatusTekmovanja.PRIPRAVA) {
            dogodek.getTurnir().setStatus(StatusTekmovanja.V_TEKU);
        }
    }

    /* SV_REGIJA: ROCNI vpis skupin namesto nakljucnega zreba. Nivoji po vrsti
       (prvi je najmocnejsi), vsak s skupinami, vsaka s prijavami po id-ju.

       Konca v isti tocki kot zreb (SvRegijaStoritev.zapisiSkupine), zato vse, kar
       sledi - zreba nivojev, napredovanje, lestvice, rating - tece po
       nespremenjeni kodi. Ce zreb ze obstaja in se ni zacel, se najprej
       razveljavi: tako je isto dejanje tudi "popravi skupine po zrebu". */
    @Transactional
    public List<Tekma> izvediRocniZrebSv(Long idDogodka, SvVnos.Skupine vnos) {
        lastnistvo.preveriTurnirPoDogodku(idDogodka);
        Dogodek dogodek = dogodekRepozitorij.najdiSTurnirjem(idDogodka)
                .orElseThrow(() -> new NiNajdenoIzjema("Dogodek z id " + idDogodka + " ne obstaja."));
        if (dogodek.getSistemTekmovanja() != SistemTekmovanja.SV_REGIJA) {
            throw new DomenskaIzjema("Ročni vpis skupin je mogoč samo pri sistemu SV regija.");
        }
        if (dogodek.getStatus() == StatusTekmovanja.V_TEKU) {
            svRegija.razveljaviZrebSkupin(idDogodka);
        }
        if (dogodek.getStatus() != StatusTekmovanja.PRIPRAVA) {
            throw new DomenskaIzjema("Skupine je mogoče vpisati samo, dokler je dogodek v pripravi.");
        }

        List<Prijava> prijave = prijavaRepozitorij.najdiZaDogodekSStatusom(
                idDogodka, Prijava.StatusPrijave.PRIJAVLJEN);
        if (prijave.size() < 2) {
            throw new DomenskaIzjema("Za žreb sta potrebna vsaj 2 prijavljena igralca"
                    + " (trenutno: " + prijave.size() + ").");
        }
        java.util.Map<Long, Prijava> poId = new java.util.HashMap<>();
        for (Prijava p : prijave) {
            poId.put(p.getId(), p);
        }
        if (vnos == null || vnos.nivoji() == null) {
            throw new NeveljavenVnosIzjema("Vpisana mora biti vsaj ena Skupina.");
        }
        List<List<List<Prijava>>> nivoji = new ArrayList<>();
        java.util.Set<Long> videni = new java.util.HashSet<>();
        for (SvVnos.Skupine.Nivo nivo : vnos.nivoji()) {
            List<List<Prijava>> skupine = new ArrayList<>();
            for (List<Long> idji : nivo.skupine()) {
                List<Prijava> clani = new ArrayList<>();
                for (Long id : idji) {
                    Prijava prijava = poId.get(id);
                    if (prijava == null) {
                        throw new NeveljavenVnosIzjema(
                                "Prijava " + id + " ni prijavljena na ta dogodek.");
                    }
                    videni.add(id);
                    clani.add(prijava);
                }
                skupine.add(clani);
            }
            nivoji.add(skupine);
        }
        if (videni.size() != prijave.size()) {
            throw new NeveljavenVnosIzjema("V skupine morajo biti razporejeni vsi prijavljeni ("
                    + prijave.size() + "), vpisanih je " + videni.size() + ".");
        }

        zabeleziRatingObZrebu(prijave);
        zabeleziJakostnaMesta(prijave);
        List<Tekma> tekme = svRegija.zapisiSkupine(dogodek, nivoji);
        zacniDogodek(dogodek);
        return tekme;
    }

    /* Ali sistem skupinski del vpisuje z jakostnimi skupinami (rocni vpis skupin).
       SV regija ima svoj vpis (izvediRocniZrebSv) zaradi nivojev in zrebov nivojev. */
    static boolean imaRocneSkupine(SistemTekmovanja sistem) {
        return sistem == SistemTekmovanja.SKUPINE_IZLOCILNI
                || sistem == SistemTekmovanja.SKUPINE
                || sistem == SistemTekmovanja.SKUPINE_ZA_MESTA;
    }

    /* ROCNI vpis skupin namesto nakljucnega zreba: organizator pove, kdo je v kateri
       skupini in na kateri poziciji v njej (1 = najmocnejsi v skupini; to ni nosilec
       turnirja). Pri formatu TOP ostali prijavljeni niso v izboru - so rezerve, kot pri zrebu.

       Konca v isti tocki kot zreb (zapisiSkupineIzlocilni), zato krozne tekme, lestvice,
       izlocilni del in rating tecejo po nespremenjeni kodi. Ce skupine ze obstajajo in se
       nobena tekma se ni zacela, se najprej razveljavijo - tako je vpis tudi popravek. */
    @Transactional
    public List<Tekma> izvediRocniZrebSkupin(Long idDogodka, List<List<RocniSkupineVnos.Clan>> skupine) {
        lastnistvo.preveriTurnirPoDogodku(idDogodka);
        Dogodek dogodek = dogodekRepozitorij.najdiSTurnirjem(idDogodka)
                .orElseThrow(() -> new NiNajdenoIzjema("Dogodek z id " + idDogodka + " ne obstaja."));
        if (!imaRocneSkupine(dogodek.getSistemTekmovanja())) {
            throw new DomenskaIzjema("Ročni vpis skupin ni mogoč za ta sistem tekmovanja.");
        }
        if (tekmaRepozitorij.existsByDogodekId(idDogodka)) {
            razveljaviZreb(dogodek);
        }
        if (dogodek.getStatus() != StatusTekmovanja.PRIPRAVA) {
            throw new DomenskaIzjema("Skupine je mogoče vpisati samo, dokler je dogodek v pripravi.");
        }

        List<Prijava> prijave = prijavaRepozitorij.najdiZaDogodekSStatusom(
                idDogodka, Prijava.StatusPrijave.PRIJAVLJEN);
        if (dogodek.jeDvojice()) {
            preveriSestavljenePare(prijave);
        }
        if (dogodek.jeEkipno()) {
            preveriKadre(dogodek, prijave);
        }
        int najmanj = switch (dogodek.getSistemTekmovanja()) {
            case SKUPINE_IZLOCILNI -> NAJMANJ_ZA_SKUPINE;
            case SKUPINE_ZA_MESTA -> NAJMANJ_ZA_SKUPINE_ZA_MESTA;
            // format TOP: dve skupini po dve prijavi, manj ni skupin
            default -> 4;
        };
        if (prijave.size() < najmanj) {
            throw new DomenskaIzjema("Za vpis skupin je potrebnih vsaj " + najmanj
                    + " prijav (trenutno: " + prijave.size() + ").");
        }
        if (skupine == null || skupine.size() < 2) {
            throw new NeveljavenVnosIzjema("Vpisani morata biti vsaj dve skupini.");
        }

        Map<Long, Prijava> poId = new HashMap<>();
        for (Prijava p : prijave) {
            poId.put(p.getId(), p);
        }
        Map<Long, Integer> pozicijaPoId = new HashMap<>();
        List<List<Prijava>> poSkupinah = new ArrayList<>();
        for (List<RocniSkupineVnos.Clan> skupina : skupine) {
            if (skupina == null || skupina.size() < 2) {
                throw new NeveljavenVnosIzjema("V vsaki skupini morata biti vsaj dve prijavi.");
            }
            // mesta 1..velikost; ker je vsako mesto zasedeno natanko enkrat, je skupina po vrsti
            Prijava[] poMestih = new Prijava[skupina.size()];
            for (RocniSkupineVnos.Clan clan : skupina) {
                if (clan == null || clan.idPrijave() == null || clan.pozicija() == null) {
                    throw new NeveljavenVnosIzjema("Vsak igralec v skupini mora imeti pozicijo v skupini.");
                }
                Prijava prijava = poId.get(clan.idPrijave());
                if (prijava == null) {
                    throw new NeveljavenVnosIzjema("Prijava " + clan.idPrijave()
                            + " ni prijavljena na ta dogodek.");
                }
                if (pozicijaPoId.containsKey(prijava.getId())) {
                    throw new NeveljavenVnosIzjema("Prijava " + clan.idPrijave() + " je vpisana v več skupin.");
                }
                int pozicija = clan.pozicija();
                if (pozicija < 1 || pozicija > skupina.size()) {
                    throw new NeveljavenVnosIzjema("Pozicija v skupini mora biti od 1 do " + skupina.size()
                            + ", vpisana je " + pozicija + ".");
                }
                if (poMestih[pozicija - 1] != null) {
                    throw new NeveljavenVnosIzjema("V skupini sta dva igralca na " + pozicija + ". mestu.");
                }
                poMestih[pozicija - 1] = prijava;
                pozicijaPoId.put(prijava.getId(), pozicija);
            }
            poSkupinah.add(new ArrayList<>(Arrays.asList(poMestih)));
        }

        int vpisanih = pozicijaPoId.size();
        if (dogodek.getSistemTekmovanja() == SistemTekmovanja.SKUPINE) {
            if (dogodek.getSteviloSkupin() == null || dogodek.getVelikostSkupine() == null) {
                throw new DomenskaIzjema("Dogodek nima nastavljenega števila skupin in velikosti skupine.");
            }
            int meja = dogodek.getSteviloSkupin() * dogodek.getVelikostSkupine();
            if (vpisanih > meja) {
                throw new NeveljavenVnosIzjema("Igrati sme največ " + meja + " prijav, vpisanih je "
                        + vpisanih + ".");
            }
        } else if (vpisanih != prijave.size()) {
            throw new NeveljavenVnosIzjema("V skupine morajo biti razporejeni vsi prijavljeni ("
                    + prijave.size() + "), vpisanih je " + vpisanih + ".");
        }
        /* Jakostno mesto (Prijava.stNosilca) se izpelje iz pozicij: najprej pozicija v skupini,
           nato skupina (A pred B). Vrstni red v vsaki skupini ostane tisti, ki ga je vpisal
           organizator. */
        Map<Long, Integer> nosilecPoId = new HashMap<>();
        int naslednje = 1;
        int najvecPozicij = poSkupinah.stream().mapToInt(List::size).max().orElse(0);
        for (int pozicija = 0; pozicija < najvecPozicij; pozicija++) {
            for (List<Prijava> skupina : poSkupinah) {
                if (pozicija < skupina.size()) {
                    nosilecPoId.put(skupina.get(pozicija).getId(), naslednje++);
                }
            }
        }

        zabeleziRatingObZrebu(prijave);
        for (Map.Entry<Long, Integer> vnos : nosilecPoId.entrySet()) {
            poId.get(vnos.getKey()).setStNosilca(vnos.getValue());
        }
        // rezerve (pri TOP) dobijo naslednje jakostne stevilke po ratingu
        List<Prijava> rezerve = new ArrayList<>(prijave);
        rezerve.removeIf(p -> nosilecPoId.containsKey(p.getId()));
        int mesto = vpisanih + 1;
        for (Prijava rezerva : izborStoritev.vrstniRed(rezerve)) {
            rezerva.setStNosilca(mesto++);
            rezerva.setStatus(Prijava.StatusPrijave.REZERVA);
        }
        prijavaRepozitorij.saveAll(prijave);

        List<Tekma> tekme = zapisiSkupineIzlocilni(dogodek, poSkupinah);
        if (dogodek.jeEkipno()) {
            ekipneTekme.zagotoviSrecanja(dogodek.getId());
        }
        zacniDogodek(dogodek);
        return tekme;
    }

    /* Predlog skupin za rocni vpis: razporeditev, kot bi jo naredil zreb, brez zapisa v
       bazo. Organizator jo popravi in vrne kot RocniSkupineVnos. Vzame iste prijave kot
       zreb (tudi rezerve, ce je zreb ze bil), zato predlog ustreza ponovnemu zrebu. */
    @Transactional(readOnly = true)
    public SkupinePredlogDto predlogSkupin(Long idDogodka) {
        lastnistvo.preveriTurnirPoDogodku(idDogodka);
        Dogodek dogodek = dogodekRepozitorij.najdiSTurnirjem(idDogodka)
                .orElseThrow(() -> new NiNajdenoIzjema("Dogodek z id " + idDogodka + " ne obstaja."));
        SistemTekmovanja sistem = dogodek.getSistemTekmovanja();
        if (!imaRocneSkupine(sistem)) {
            throw new DomenskaIzjema("Predlog skupin ni na voljo za ta sistem tekmovanja.");
        }

        List<Prijava> prijave = prijavaRepozitorij.najdiZaDogodek(idDogodka).stream()
                .filter(p -> p.getStatus() == Prijava.StatusPrijave.PRIJAVLJEN
                        || p.getStatus() == Prijava.StatusPrijave.REZERVA)
                .toList();
        List<Prijava> poJakosti = izborStoritev.vrstniRed(prijave);
        if (sistem == SistemTekmovanja.SKUPINE) {
            return predlogTop(dogodek, poJakosti);
        }

        int najmanj = sistem == SistemTekmovanja.SKUPINE_ZA_MESTA
                ? NAJMANJ_ZA_SKUPINE_ZA_MESTA : NAJMANJ_ZA_SKUPINE;
        if (poJakosti.size() < najmanj) {
            throw new DomenskaIzjema("Za sistem " + (sistem == SistemTekmovanja.SKUPINE_ZA_MESTA
                    ? "skupin za mesta" : "skupine+izločilni") + " je potrebnih vsaj " + najmanj
                    + " prijav (trenutno: " + poJakosti.size() + ").");
        }
        int stSkupin = steviloSkupin(dogodek, poJakosti.size());
        if (stSkupin < 1 || poJakosti.size() / stSkupin < 2) {
            throw new DomenskaIzjema("V vsaki skupini morata biti vsaj dve prijavi ("
                    + poJakosti.size() + " prijav v " + stSkupin + " skupinah).");
        }
        List<List<Prijava>> razpored = nosilci.vSkupine(poJakosti, stSkupin);
        List<List<SkupinePredlogDto.Clan>> skupine = new ArrayList<>();
        for (List<Prijava> skupina : razpored) {
            skupine.add(clani(skupina));
        }
        return new SkupinePredlogDto(skupine, List.of());
    }

    /* Format TOP: predlog je zaporedni, kot zreb - najboljsih N v skupine po pasovih
       (A = najmocnejsa), ostali so rezerve. */
    private SkupinePredlogDto predlogTop(Dogodek dogodek, List<Prijava> poJakosti) {
        if (dogodek.getSteviloSkupin() == null || dogodek.getVelikostSkupine() == null) {
            throw new DomenskaIzjema("Dogodek nima nastavljenega števila skupin in velikosti skupine.");
        }
        int igra = Math.min(dogodek.getSteviloSkupin() * dogodek.getVelikostSkupine(), poJakosti.size());
        List<Integer> velikosti = velikostiSkupin(igra, dogodek.getVelikostSkupine());
        String zadrzek = zadrzekRazreza(velikosti);
        if (zadrzek != null) {
            throw new DomenskaIzjema(zadrzek);
        }
        List<List<SkupinePredlogDto.Clan>> skupine = new ArrayList<>();
        int od = 0;
        for (int velikost : velikosti) {
            skupine.add(clani(poJakosti.subList(od, od + velikost)));
            od += velikost;
        }
        return new SkupinePredlogDto(skupine, claniRezerv(poJakosti.subList(igra, poJakosti.size())));
    }

    /* Clani skupine po vrsti, najmocnejsi prvi: pozicija v skupini je mesto v seznamu. */
    private static List<SkupinePredlogDto.Clan> clani(List<Prijava> skupina) {
        List<SkupinePredlogDto.Clan> clani = new ArrayList<>();
        for (int i = 0; i < skupina.size(); i++) {
            clani.add(new SkupinePredlogDto.Clan(skupina.get(i).getId(), i + 1));
        }
        return clani;
    }

    /* Rezerve nimajo pozicije v skupini. */
    private static List<SkupinePredlogDto.Clan> claniRezerv(List<Prijava> prijave) {
        return prijave.stream()
                .map(p -> new SkupinePredlogDto.Clan(p.getId(), null))
                .toList();
    }

    /* Stevilo skupin: ce je dogodek nastavil stevilo (zaporedni za mesta), ga vzame, sicer
       izracuna iz stevila prijav. Enako za zreb in za predlog. */
    private static int steviloSkupin(Dogodek dogodek, int steviloIgralcev) {
        return dogodek.getSistemTekmovanja() == SistemTekmovanja.SKUPINE_ZA_MESTA
                && dogodek.getSteviloSkupin() != null
                ? dogodek.getSteviloSkupin()
                : izberiSteviloSkupin(steviloIgralcev);
    }

    /* Razveljavi zreb (skupine in vse tekme) in dogodek vrne v pripravo. Mogoce samo,
       dokler nobena tekma ni zacela: sicer bi se z zrebom izbrisali rezultati in rating.
       SV regija ima zreb nivojev, zato ga razveljavi njena storitev. */
    @Transactional
    public void razveljaviZreb(Dogodek dogodek) {
        if (dogodek.getSistemTekmovanja() == SistemTekmovanja.SV_REGIJA) {
            svRegija.razveljaviZrebSkupin(dogodek.getId());
            return;
        }
        if (dogodek.getStatus() != StatusTekmovanja.V_TEKU) {
            throw new DomenskaIzjema("Žreb je mogoče razveljaviti samo, dokler dogodek teče.");
        }
        List<Tekma> tekme = tekmaRepozitorij.najdiZaDogodek(dogodek.getId());
        if (tekme.stream().anyMatch(ZrebStoritev::zacet)) {
            throw new DomenskaIzjema("Žreba ni mogoče ponoviti: nekatere tekme so že začete ali odigrane.");
        }
        if (dogodek.jeEkipno()) {
            for (Tekma tekma : tekme) {
                ekipneTekme.odstraniNezacetoSrecanje(tekma.getId());
            }
        }
        izbrisiTekme(tekme);
        skupinaRepozitorij.deleteAll(skupinaRepozitorij.findByDogodekIdOrderByOznakaAsc(dogodek.getId()));

        List<Prijava> prijave = prijavaRepozitorij.najdiZaDogodek(dogodek.getId());
        for (Prijava prijava : prijave) {
            prijava.setIdSkupina(null);
            prijava.setMestoVSkupini(null);
            prijava.setUradnoMesto(null);
            prijava.setKoncnoMesto(null);
            // rezerve (TOP) so med zrebom odlozene - zreb jih zdaj znova obravnava
            if (prijava.getStatus() == Prijava.StatusPrijave.REZERVA) {
                prijava.setStatus(Prijava.StatusPrijave.PRIJAVLJEN);
            }
        }
        prijavaRepozitorij.saveAll(prijave);
        prijavaRepozitorij.flush();

        dogodek.setStatus(StatusTekmovanja.PRIPRAVA);
        // turnir se vrne v pripravo samo, ce noben njegov dogodek ni zacel
        Turnir turnir = dogodek.getTurnir();
        boolean kakDrugZacel = dogodekRepozitorij.findByTurnirIdOrderByIdAsc(turnir.getId()).stream()
                .anyMatch(d -> d.getStatus() != StatusTekmovanja.PRIPRAVA);
        if (!kakDrugZacel && turnir.getStatus() == StatusTekmovanja.V_TEKU) {
            turnir.setStatus(StatusTekmovanja.PRIPRAVA);
        }
    }

    /* Izbrise tekme; najprej pretrga povezave med izvornimi in odvisnimi tekmami mreze,
       sicer brisanje trci ob tuje kljuce. */
    public void izbrisiTekme(List<Tekma> tekme) {
        for (Tekma tekma : tekme) {
            tekma.setIdIzvorTekma1(null);
            tekma.setVlogaIzvora1(null);
            tekma.setIdIzvorTekma2(null);
            tekma.setVlogaIzvora2(null);
        }
        tekmaRepozitorij.saveAll(tekme);
        tekmaRepozitorij.flush();
        tekmaRepozitorij.deleteAll(tekme);
        tekmaRepozitorij.flush();
    }

    /* Ali je tekma ze zacela: igra se ali je bila odigrana. Prosti prehod (bye) je
       KONCANA ze ob nastanku, zato ga ne steje - sicer se mreze z prostimi mesti ne bi
       dalo nikoli ponoviti. */
    public static boolean zacet(Tekma tekma) {
        return tekma.getStatus() == StatusTekme.V_IGRI
                || (tekma.getStatus() == StatusTekme.KONCANA && tekma.getIzidTip() != IzidTekme.PROSTO);
    }

    /* Predlog mreze za rocni vpis pri IZLOCILNI: razporeditev, kot bi jo naredil zreb
       (jakostna, pri dvojicah nakljucna), brez zapisa v bazo. */
    @Transactional(readOnly = true)
    public IzlocilniPredlogDto predlogIzlocilni(Long idDogodka) {
        lastnistvo.preveriTurnirPoDogodku(idDogodka);
        Dogodek dogodek = dogodekRepozitorij.najdiSTurnirjem(idDogodka)
                .orElseThrow(() -> new NiNajdenoIzjema("Dogodek z id " + idDogodka + " ne obstaja."));
        if (dogodek.getSistemTekmovanja() != SistemTekmovanja.IZLOCILNI) {
            throw new DomenskaIzjema("Predlog mreže je na voljo samo pri izločilnem sistemu.");
        }
        List<Prijava> prijave = prijavaRepozitorij.najdiZaDogodekSStatusom(
                idDogodka, Prijava.StatusPrijave.PRIJAVLJEN);
        List<Prijava> poSeedu;
        if (dogodek.jeDvojice()) {
            poSeedu = new ArrayList<>(prijave);
            Collections.shuffle(poSeedu, nakljucje());
        } else {
            poSeedu = nosilci.vMrezo(izborStoritev.vrstniRed(prijave));
        }
        return new IzlocilniPredlogDto(
                prijave.stream().map(Prijava::getId).toList(),
                idjiPoMestih(mestaIzSeeda(poSeedu)));
    }

    /* ROCNA mreza pri IZLOCILNI: organizator vpise, kdo stoji na katerem mestu mreze.
       Konca v isti tocki kot zreb (zgradiIzlocilnoMrezoIzMest), zato napredovanje in
       rating tecejo nespremenjeno. Ponovitev je popravek do prve tekme, kot pri zrebu. */
    @Transactional
    public List<Tekma> rocniZrebIzlocilni(Long idDogodka, List<Long> idjiPoMestih) {
        lastnistvo.preveriTurnirPoDogodku(idDogodka);
        Dogodek dogodek = dogodekRepozitorij.najdiSTurnirjem(idDogodka)
                .orElseThrow(() -> new NiNajdenoIzjema("Dogodek z id " + idDogodka + " ne obstaja."));
        if (dogodek.getSistemTekmovanja() != SistemTekmovanja.IZLOCILNI) {
            throw new DomenskaIzjema("Ročna mreža je mogoča samo pri izločilnem sistemu.");
        }
        if (tekmaRepozitorij.existsByDogodekId(idDogodka)) {
            razveljaviZreb(dogodek);
        }
        if (dogodek.getStatus() != StatusTekmovanja.PRIPRAVA) {
            throw new DomenskaIzjema("Mrežo je mogoče vpisati samo, dokler je dogodek v pripravi.");
        }

        List<Prijava> prijave = prijavaRepozitorij.najdiZaDogodekSStatusom(
                idDogodka, Prijava.StatusPrijave.PRIJAVLJEN);
        if (dogodek.jeDvojice()) {
            preveriSestavljenePare(prijave);
        }
        if (dogodek.jeEkipno()) {
            preveriKadre(dogodek, prijave);
        }
        if (prijave.size() < 2) {
            throw new DomenskaIzjema("Za mrežo sta potrebna vsaj 2 prijavljena (trenutno: "
                    + prijave.size() + ").");
        }
        Prijava[] mesta = mestaZaRocniVpis(prijave, idjiPoMestih);

        zabeleziRatingObZrebu(prijave);
        zabeleziJakostnaMesta(prijave);
        List<Tekma> tekme = zgradiIzlocilnoMrezoIzMest(dogodek, mesta);
        if (dogodek.jeEkipno()) {
            ekipneTekme.zagotoviSrecanja(dogodek.getId());
        }
        zacniDogodek(dogodek);
        return tekme;
    }

    /* Rocna razporeditev mest: id-ji po mestih od vrha navzdol, null za prosto mesto.
       Udelezenci morajo biti vsi in vsak samo enkrat; mest je toliko, kolikor zahteva
       mreza (najblizja potenca 2), in dve sosednji prosti mesti ne smeta biti (v prvem
       kolu bi igrali drug proti drugemu, a nobeden ne bi igral). */
    public static Prijava[] mestaZaRocniVpis(List<Prijava> udelezenci, List<Long> idjiPoMestih) {
        int velikost = NosilciStoritev.najblizjaPotencaDve(udelezenci.size());
        if (idjiPoMestih == null || idjiPoMestih.size() != velikost) {
            throw new NeveljavenVnosIzjema("Mrežo sestavlja " + velikost + " mest, prejetih je "
                    + (idjiPoMestih == null ? 0 : idjiPoMestih.size()) + ".");
        }
        Map<Long, Prijava> poId = new HashMap<>();
        for (Prijava p : udelezenci) {
            poId.put(p.getId(), p);
        }
        Prijava[] mesta = new Prijava[velikost];
        Set<Long> videni = new HashSet<>();
        for (int i = 0; i < velikost; i++) {
            Long id = idjiPoMestih.get(i);
            if (id == null) {
                continue;
            }
            Prijava prijava = poId.get(id);
            if (prijava == null) {
                throw new NeveljavenVnosIzjema("Prijava " + id + " ne sodi v ta žreb.");
            }
            if (!videni.add(id)) {
                throw new NeveljavenVnosIzjema("Prijava " + id + " je v mreži dvakrat.");
            }
            mesta[i] = prijava;
        }
        if (videni.size() != udelezenci.size()) {
            throw new NeveljavenVnosIzjema("V mreži mora biti vseh " + udelezenci.size()
                    + " udeležencev žreba (vpisanih: " + videni.size() + ").");
        }
        for (int i = 0; i < velikost; i += 2) {
            if (mesta[i] == null && mesta[i + 1] == null) {
                throw new NeveljavenVnosIzjema("Dve sosednji prosti mesti ne smeta biti skupaj"
                        + " - v prvem kolu bi ne igral nihče.");
            }
        }
        return mesta;
    }

    /* Jakostni seznam (po nosilcih) razporedi po mestih mreze: nosilca 1 in 2 na svojih
       mestih, ostali po seed polozajih. Prosta mesta so null. */
    public static Prijava[] mestaIzSeeda(List<Prijava> poSeedu) {
        int steviloIgralcev = poSeedu.size();
        int velikostMreze = NosilciStoritev.najblizjaPotencaDve(steviloIgralcev);
        int[] vrstniRedPolozajev = NosilciStoritev.seedVrstniRed(velikostMreze);
        Prijava[] mesta = new Prijava[velikostMreze];
        for (int i = 0; i < velikostMreze; i++) {
            int zaporednaStevilka = vrstniRedPolozajev[i]; // 1..velikostMreze
            if (zaporednaStevilka <= steviloIgralcev) {
                mesta[i] = poSeedu.get(zaporednaStevilka - 1);
            }
        }
        return mesta;
    }

    static List<Long> idjiPoMestih(Prijava[] mesta) {
        return Arrays.stream(mesta).map(m -> m == null ? null : m.getId()).toList();
    }

    // ---------------------------------------------------------------------
    // IZLOCILNI
    // ---------------------------------------------------------------------

    private List<Tekma> zrebIzlocilni(Dogodek dogodek, List<Prijava> prijave) {
        if (dogodek.jeDvojice()) {
            // par nima jakostnega mesta (rating para ne obstaja), zato cist zreb
            List<Prijava> premesani = new ArrayList<>(prijave);
            Collections.shuffle(premesani, nakljucje());
            return zgradiIzlocilnoMrezo(dogodek, premesani);
        }
        List<Prijava> poJakosti = zabeleziJakostnaMesta(prijave);
        return zgradiIzlocilnoMrezo(dogodek, nosilci.vMrezo(poJakosti));
    }

    /* Zgradi izlocilno mrezo iz seznama igralcev v "seed" vrstnem redu
       (poSeedu.get(0) = prvi nosilec). Metodo uporablja tudi skupinski
       sistem za izlocilni del iz kvalificiranih igralcev. */
    public List<Tekma> zgradiIzlocilnoMrezo(Dogodek dogodek, List<Prijava> poSeedu) {
        return zgradiIzlocilnoMrezoIzMest(dogodek, mestaIzSeeda(poSeedu));
    }

    /* Zgradi mrezo iz razporeditve po mestih (null = prosto mesto). Dolzina mest je
       potenca 2; ce razporeditev prihaja od organizatorja, to preveri mestaZaRocniVpis. */
    public List<Tekma> zgradiIzlocilnoMrezoIzMest(Dogodek dogodek, Prijava[] mesta) {
        int velikostMreze = mesta.length;

        // 1. kolo: pari sosednjih mest; kjer je eno mesto prazno, je prost prehod
        List<Tekma> prvoKolo = new ArrayList<>();
        for (int i = 0; i < velikostMreze / 2; i++) {
            Prijava prvi = mesta[2 * i];
            Prijava drugi = mesta[2 * i + 1];

            Tekma tekma = novaTekma(dogodek, FazaTekme.GLAVNI, 1, i + 1);
            tekma.setPrijava1(prvi);
            tekma.setPrijava2(drugi);

            if (prvi != null && drugi != null) {
                tekma.setStatus(StatusTekme.PRIPRAVLJENA);
            } else {
                // prosto mesto: prisotni igralec napreduje brez igranja
                tekma.setStatus(StatusTekme.KONCANA);
                tekma.setIzidTip(IzidTekme.PROSTO);
                tekma.setZmagovalec(prvi != null ? prvi : drugi);
            }
            prvoKolo.add(tekma);
        }
        tekmaRepozitorij.saveAll(prvoKolo); // shranimo, da tekme dobijo id-je

        // visja kola: prazne tekme z eksplicitnimi povezavami na izvorni tekmi
        List<Tekma> vseTekme = new ArrayList<>(prvoKolo);
        List<Tekma> prejsnjeKolo = prvoKolo;
        int steviloKol = (int) (Math.log(velikostMreze) / Math.log(2));

        for (int kolo = 2; kolo <= steviloKol; kolo++) {
            List<Tekma> trenutnoKolo = new ArrayList<>();
            for (int pozicija = 1; pozicija <= prejsnjeKolo.size() / 2; pozicija++) {
                Tekma izvor1 = prejsnjeKolo.get(2 * (pozicija - 1));
                Tekma izvor2 = prejsnjeKolo.get(2 * (pozicija - 1) + 1);

                Tekma tekma = novaTekma(dogodek, FazaTekme.GLAVNI, kolo, pozicija);
                tekma.setIdIzvorTekma1(izvor1.getId());
                tekma.setVlogaIzvora1(VlogaIzvora.ZMAGOVALEC);
                tekma.setIdIzvorTekma2(izvor2.getId());
                tekma.setVlogaIzvora2(VlogaIzvora.ZMAGOVALEC);
                trenutnoKolo.add(tekma);
            }
            tekmaRepozitorij.saveAll(trenutnoKolo);
            vseTekme.addAll(trenutnoKolo);
            prejsnjeKolo = trenutnoKolo;
        }

        prenesiProstePrehode(vseTekme);
        tekmaRepozitorij.saveAll(vseTekme);
        if (dogodek.isTekmaZaTretjeMesto() && steviloKol >= 2) {
            Tekma zaTretje = tekmaZaTretjeMesto(dogodek, vseTekme, steviloKol);
            if (zaTretje != null) {
                vseTekme.add(zaTretje);
            }
        }
        return vseTekme;
    }

    /* Tekma za 3. mesto: porazenca obeh polfinalov. Stoji v tolazilni fazi na
       kolu finala, da je v mrezi ob finalu, napredovanje pa jo polni po isti
       poti kot glavno mrezo (vloga PORAZENEC).
       Polfinale s prostim prehodom porazenca nima (mreza treh) - takrat tekme
       ni in tretji je porazenec edinega odigranega polfinala. */
    private Tekma tekmaZaTretjeMesto(Dogodek dogodek, List<Tekma> vseTekme, int steviloKol) {
        List<Tekma> polfinale = vseTekme.stream()
                .filter(t -> t.getFaza() == FazaTekme.GLAVNI && t.getKolo() == steviloKol - 1)
                .sorted(java.util.Comparator.comparingInt(Tekma::getPozicija))
                .toList();
        if (polfinale.size() != 2 || polfinale.stream().anyMatch(t -> t.getIzidTip() == IzidTekme.PROSTO)) {
            return null;
        }
        Tekma zaTretje = novaTekma(dogodek, FazaTekme.TOLAZILNI, steviloKol, 1);
        zaTretje.setIdIzvorTekma1(polfinale.get(0).getId());
        zaTretje.setVlogaIzvora1(VlogaIzvora.PORAZENEC);
        zaTretje.setIdIzvorTekma2(polfinale.get(1).getId());
        zaTretje.setVlogaIzvora2(VlogaIzvora.PORAZENEC);
        return tekmaRepozitorij.save(zaTretje);
    }

    // ---------------------------------------------------------------------
    // KROZNI (vsak z vsakim)
    // ---------------------------------------------------------------------

    private List<Tekma> zrebKrozni(Dogodek dogodek, List<Prijava> prijave) {
        List<Tekma> tekme = kroznaMetoda(dogodek, prijave, null);
        tekmaRepozitorij.saveAll(tekme);
        return tekme;
    }

    /* Krozni sistem z zrebom: vrstni red igralcev doloci nakljucje. */
    private List<Tekma> kroznaMetoda(Dogodek dogodek, List<Prijava> igralci, Long idSkupina) {
        List<Prijava> premesani = new ArrayList<>(igralci);
        Collections.shuffle(premesani, nakljucje());
        return kroznePare(dogodek, premesani, idSkupina);
    }

    /* Krozna ("berger") metoda nad ZE UREJENIM seznamom: v vsakem kolu se prvi
       igralec drzi na mestu, ostali pa se zavrtijo. Pri lihem stevilu doda
       navideznega igralca (prosto) - tisti, ki je z njim v paru, pociva.
       idSkupina je null za cist krozni sistem oz. id skupine v skupinskem.

       Ker vrstni red vstopa nedotaknjen, pri jakostno urejenem seznamu ta
       metoda sama od sebe da zeleni razpored: prvi nosilec v prvem kolu igra
       z najsibkejsim, dvoboj prvih dveh nosilcev pa pade v zadnje kolo. */
    static List<Tekma> kroznePare(Dogodek dogodek, List<Prijava> igralci, Long idSkupina) {
        List<Prijava> krog = new ArrayList<>(igralci);
        boolean liho = krog.size() % 2 != 0;
        if (liho) {
            krog.add(null); // navidezni igralec (prosto)
        }
        int velikost = krog.size();
        int steviloKol = velikost - 1;
        int tekemNaKolo = velikost / 2;

        List<Tekma> tekme = new ArrayList<>();
        for (int kolo = 1; kolo <= steviloKol; kolo++) {
            for (int i = 0; i < tekemNaKolo; i++) {
                Prijava prvi = krog.get(i);
                Prijava drugi = krog.get(velikost - 1 - i);
                if (prvi == null || drugi == null) {
                    continue; // igralec v tem kolu pociva - tekme ni
                }
                Tekma tekma = novaTekma(dogodek, FazaTekme.SKUPINA, kolo, i + 1);
                tekma.setIdSkupina(idSkupina);
                tekma.setPrijava1(prvi);
                tekma.setPrijava2(drugi);
                tekma.setStatus(StatusTekme.PRIPRAVLJENA);
                tekme.add(tekma);
            }
            // zavrti: prvi ostane, zadnji gre na drugo mesto
            krog.add(1, krog.remove(velikost - 1));
        }
        return tekme;
    }

    /* Krozni razpored finalne skupine za mesta nad ze urejenimi clani (brez
       mesanja). Tekme niso shranjene - prenesene izide doloci SkupineStoritev. */
    List<Tekma> kroznePareFinalneSkupine(Dogodek dogodek, List<Prijava> clani, Long idSkupina) {
        return kroznePare(dogodek, clani, idSkupina);
    }

    // ---------------------------------------------------------------------
    // SKUPINE_IZLOCILNI (skupinski del; izlocilni del zgenerira SkupineStoritev)
    // ---------------------------------------------------------------------

    private List<Tekma> zrebSkupine(Dogodek dogodek, List<Prijava> prijave) {
        boolean zaMesta = dogodek.getSistemTekmovanja() == SistemTekmovanja.SKUPINE_ZA_MESTA;
        int najmanj = zaMesta ? NAJMANJ_ZA_SKUPINE_ZA_MESTA : NAJMANJ_ZA_SKUPINE;
        if (prijave.size() < najmanj) {
            throw new DomenskaIzjema("Za sistem " + (zaMesta ? "skupin za mesta" : "skupine+izlocilni")
                    + " je potrebnih vsaj " + najmanj + " prijav (trenutno: " + prijave.size() + ").");
        }

        List<Prijava> poJakosti = zabeleziJakostnaMesta(prijave);
        int stSkupin = steviloSkupin(dogodek, poJakosti.size());
        if (stSkupin < 1 || poJakosti.size() / stSkupin < 2) {
            throw new DomenskaIzjema("V vsaki skupini morata biti vsaj dve prijavi ("
                    + poJakosti.size() + " prijav v " + stSkupin + " skupinah).");
        }

        // razdelitev po jakostnih pasovih: 1. nosilec v A, 2. v B ...,
        // vsak naslednji pas nakljucno po eden v vsako skupino
        List<List<Prijava>> poSkupinah = nosilci.vSkupine(poJakosti, stSkupin);
        return zapisiSkupineIzlocilni(dogodek, poSkupinah);
    }

    /* Zapise skupine (1, 2, 3 ...) in v vsaki krozni razpored. Kdo je v kateri skupini,
       odloca klicatelj - nakljucni zreb ali organizator z rocnim vpisom; od tu naprej
       je vse enako. */
    private List<Tekma> zapisiSkupineIzlocilni(Dogodek dogodek, List<List<Prijava>> poSkupinah) {
        // ustvari skupine (1, 2, 3 ...) in jih shrani, da dobijo id-je
        List<Skupina> skupine = new ArrayList<>();
        for (int i = 0; i < poSkupinah.size(); i++) {
            skupine.add(new Skupina(dogodek, OznakaSkupine.zaIndeks(i)));
        }
        skupinaRepozitorij.saveAll(skupine);

        // krozne tekme znotraj vsake skupine; pozicija je enolicna cez ves
        // dogodek (UNIQUE dogodek+faza+kolo+pozicija), zato jo stejemo globalno
        List<Tekma> vse = new ArrayList<>();
        int globalnaPozicija = 1;
        for (int i = 0; i < poSkupinah.size(); i++) {
            List<Prijava> clani = poSkupinah.get(i);
            for (Prijava clan : clani) {
                clan.setIdSkupina(skupine.get(i).getId());
            }
            // clani so najmocnejsi prvi (zreb in rocni vpis): krozni razpored igra
            // prvega z najsibkejsim, dvoboj prvih dveh pade v zadnje kolo
            for (Tekma tekma : kroznePare(dogodek, clani, skupine.get(i).getId())) {
                tekma.setPozicija(globalnaPozicija++);
                vse.add(tekma);
            }
        }
        tekmaRepozitorij.saveAll(vse);
        return vse;
    }

    // ---------------------------------------------------------------------
    // SKUPINE (format TOP): izbor najboljsih N in zaporedna razporeditev
    // ---------------------------------------------------------------------

    /* Format TOP: igra najboljsih N (N = stevilo skupin x velikost skupine),
       razdeljenih ZAPOREDNO po jakosti - skupina 1 dobi prvih 8, 2 naslednjih
       8 in tako naprej. Skupine torej niso uravnotezene, ampak so rangi.
       Kdor ne pride v izbor, postane rezerva in ne igra.

       Izlocilnega dela ni: vsaka skupina ima svojo lestvico in tekmovanje se
       konca po zadnjem kolu. */
    private List<Tekma> zrebSkupinePoJakosti(Dogodek dogodek, List<Prijava> prijave) {
        if (dogodek.getSteviloSkupin() == null || dogodek.getVelikostSkupine() == null) {
            throw new DomenskaIzjema(
                    "Dogodek nima nastavljenega stevila skupin in velikosti skupine.");
        }

        int meja = dogodek.getSteviloSkupin() * dogodek.getVelikostSkupine();
        int igra = Math.min(meja, prijave.size());

        List<Integer> velikosti = velikostiSkupin(igra, dogodek.getVelikostSkupine());
        String zadrzek = zadrzekRazreza(velikosti);
        if (zadrzek != null) {
            throw new DomenskaIzjema(zadrzek);
        }

        // isti vrstni red, kot ga administrator vidi in ureja v pripravi
        List<Prijava> poJakosti = zabeleziJakostnaMesta(prijave);
        // kdor ni v izboru, ne igra
        for (int i = igra; i < poJakosti.size(); i++) {
            poJakosti.get(i).setStatus(Prijava.StatusPrijave.REZERVA);
        }
        prijavaRepozitorij.saveAll(poJakosti);

        List<Skupina> skupine = new ArrayList<>();
        for (int i = 0; i < velikosti.size(); i++) {
            skupine.add(new Skupina(dogodek, OznakaSkupine.zaIndeks(i)));
        }
        skupinaRepozitorij.saveAll(skupine);

        // pozicija je enolicna cez ves dogodek (UNIQUE dogodek+faza+kolo+
        // pozicija), zato jo stejemo globalno
        List<Tekma> vse = new ArrayList<>();
        int globalnaPozicija = 1;
        int odMesta = 0;
        for (int i = 0; i < velikosti.size(); i++) {
            List<Prijava> clani = new ArrayList<>(poJakosti.subList(odMesta, odMesta + velikosti.get(i)));
            odMesta += velikosti.get(i);

            Skupina skupina = skupine.get(i);
            for (Prijava clan : clani) {
                clan.setIdSkupina(skupina.getId());
            }
            // clani so ze urejeni po jakosti, zato brez mesanja
            for (Tekma tekma : kroznePare(dogodek, clani, skupina.getId())) {
                tekma.setPozicija(globalnaPozicija++);
                vse.add(tekma);
            }
        }
        tekmaRepozitorij.saveAll(vse);
        return vse;
    }

    /* Velikosti skupin po vrsti: polne skupine najprej, ostanek v zadnjo.
       Pri 20 igralcih in velikosti 8 vrne [8, 8, 4] - najmocnejse skupine so
       vedno polne, manjka le na dnu. */
    public static List<Integer> velikostiSkupin(int steviloIgralcev, int velikostSkupine) {
        List<Integer> velikosti = new ArrayList<>();
        int preostanek = steviloIgralcev;
        while (preostanek >= velikostSkupine) {
            velikosti.add(velikostSkupine);
            preostanek -= velikostSkupine;
        }
        if (preostanek > 0) {
            velikosti.add(preostanek);
        }
        return velikosti;
    }

    /* Zakaj danega razreza ni mogoce odigrati (null = razrez je v redu).
       Isto pravilo uporabljata zreb (zavrne) in predogled v pripravi (opozori),
       da administrator vidi tezavo, se preden klikne zreb. */
    public static String zadrzekRazreza(List<Integer> velikosti) {
        if (velikosti.isEmpty()) {
            return "Za skupinski del sta potrebna vsaj dva igralca.";
        }
        int zadnja = velikosti.get(velikosti.size() - 1);
        if (zadnja < 2) {
            return "Zadnja skupina bi imela enega samega igralca, kar ni tekmovanje."
                    + " Prijavi ali odjavi enega igralca oz. spremeni velikost skupine.";
        }
        return null;
    }

    /* Najvec igralcev v skupini pri racunalniskem zrebu (skupine+izlocilni). */
    public static final int NAJVEC_V_SKUPINI = 4;

    /* Stevilo skupin, pri katerem v nobeni ni vec kot 4 igralci: n/4 navzgor. Skupine so
       po zrebu po velikosti enake ali se razlikujejo za enega (4 in 3). Pri 65 igralcih je
       to 17 skupin (14 po 4, 3 po 3); zaokrozanje na najblizje bi dalo 16 skupin in eno s
       petimi. Pod 3 igralce v skupini ne pade, razen pri 5 (3 + 2) - manj skupin od dveh
       ni. */
    public static int izberiSteviloSkupin(int steviloIgralcev) {
        int najmanjSkupin = (steviloIgralcev + NAJVEC_V_SKUPINI - 1) / NAJVEC_V_SKUPINI;
        return Math.max(2, najmanjSkupin);
    }

    // ---------------------------------------------------------------------
    // Skupno
    // ---------------------------------------------------------------------

    /* Igralce ob prostih prehodih takoj vpise v tekme 2. kola.
       Tu se ne uporablja NapredovanjeStoritev, ker so vse tekme sele
       nastale v tej transakciji in socasnost ni mozna - neposredni
       vpis v objekte je enostavnejsi in pregleden. */
    private void prenesiProstePrehode(List<Tekma> vseTekme) {
        for (Tekma tekma : vseTekme) {
            if (tekma.getIzidTip() != IzidTekme.PROSTO) {
                continue;
            }
            for (Tekma kandidat : vseTekme) {
                if (tekma.getId().equals(kandidat.getIdIzvorTekma1())) {
                    kandidat.setPrijava1(tekma.getZmagovalec());
                }
                if (tekma.getId().equals(kandidat.getIdIzvorTekma2())) {
                    kandidat.setPrijava2(tekma.getZmagovalec());
                }
                if (kandidat.getStatus() == StatusTekme.CAKA
                        && kandidat.getPrijava1() != null && kandidat.getPrijava2() != null) {
                    kandidat.setStatus(StatusTekme.PRIPRAVLJENA);
                }
            }
        }
    }

    /* Ekipni dogodek: vsaka ekipa mora imeti v kadru vsaj toliko igralcev,
       kolikor jih format postavi za mizo - sicer srecanja ne more odigrati.
       Zreb ustavimo in povemo, kateri ekipi koga manjka. */
    private void preveriKadre(Dogodek dogodek, List<Prijava> prijave) {
        int potrebno = dogodek.getFormatSrecanja().getStIgralcev();
        java.util.Map<Long, Integer> velikosti = new java.util.HashMap<>();
        for (Object[] r : kaderRepozitorij.steviloPoEkipahDogodka(dogodek.getId())) {
            velikosti.put(((Number) r[0]).longValue(), ((Number) r[1]).intValue());
        }
        List<String> premajhne = prijave.stream()
                .filter(p -> velikosti.getOrDefault(p.getEkipa().getId(), 0) < potrebno)
                .map(p -> p.getEkipa().prikazanoIme())
                .toList();
        if (!premajhne.isEmpty()) {
            throw new DomenskaIzjema("Pred zrebom mora imeti vsaka ekipa v kadru vsaj " + potrebno
                    + " igralce. Premajhen kader: " + String.join(", ", premajhne) + ".");
        }
    }

    /* Dvojice: v zreb gredo samo SESTAVLJENI pari. Igralca brez soigralca ne
       smemo tiho izpustiti - organizator ga je prijavil in bi ga na mrezi
       zaman iskal -, zato zreb ustavimo in povemo, koga je treba se povezati. */
    private void preveriSestavljenePare(List<Prijava> prijave) {
        List<String> brezPara = prijave.stream()
                .filter(p -> !p.jePar())
                .map(p -> p.getIgralec().polnoIme())
                .toList();
        if (!brezPara.isEmpty()) {
            throw new DomenskaIzjema("Pred zrebom morajo biti vsi prijavljeni v parih."
                    + " Brez soigralca: " + String.join(", ", brezPara)
                    + ". Sestavi par ali igralca odjavi.");
        }
    }

    /* Prijave v jakostnem vrstnem redu; vsaki zabelezi njeno jakostno mesto.

       Mesto zabelezimo VSEM - tudi ce ga administrator ni rocno urejal in je
       obveljal predlog po ratingu. Brez tega po turnirju ne bi bilo vec
       razvidno, po kaksnem vrstnem redu je tekel zreb: kdo je bil nosilec,
       kako so nastale skupine in kdo je bil prvi pod crto reza (rating se
       medtem spreminja). */
    private List<Prijava> zabeleziJakostnaMesta(List<Prijava> prijave) {
        List<Prijava> poJakosti = izborStoritev.vrstniRed(prijave);
        int mesto = 1;
        for (Prijava prijava : poJakosti) {
            prijava.setStNosilca(mesto++);
        }
        prijavaRepozitorij.saveAll(poJakosti);
        return poJakosti;
    }

    /* V prijave zabelezi trenutni rating igralcev - posnetek za sledljivost.
       Pri dvojicah se zabelezi za oba clana para. */
    public void zabeleziRatingObZrebu(List<Prijava> prijave) {
        List<Long> idjiIgralcev = prijave.stream()
                .flatMap(p -> p.igralci().stream())
                .map(si.turnirko.modeli.Igralec::getId)
                .distinct()
                .toList();
        List<RatingStanje> stanja = ratingStanjeRepozitorij
                .findByIgralecIdInAndSistem(idjiIgralcev, RatingStanje.SISTEM_TURNIRKO);
        for (Prijava prijava : prijave) {
            if (prijava.jeEkipa()) {
                continue; // ekipa ratinga nima - nosijo ga igralci kadra
            }
            vrednostRatinga(stanja, prijava.getIgralec().getId())
                    .ifPresent(prijava::setRatingObZrebu);
            if (prijava.jePar()) {
                vrednostRatinga(stanja, prijava.getIgralec2().getId())
                        .ifPresent(prijava::setRatingObZrebu2);
            }
        }
    }

    private static java.util.Optional<Integer> vrednostRatinga(List<RatingStanje> stanja, Long idIgralca) {
        return stanja.stream()
                .filter(s -> s.getIgralec().getId().equals(idIgralca))
                .findFirst()
                .map(RatingStanje::getVrednost);
    }

    private static Tekma novaTekma(Dogodek dogodek, FazaTekme faza, int kolo, int pozicija) {
        Tekma tekma = new Tekma();
        tekma.setDogodek(dogodek);
        tekma.setFaza(faza);
        tekma.setKolo(kolo);
        tekma.setPozicija(pozicija);
        tekma.setSteviloNizov(dogodek.getPrivzetoSteviloNizov());
        tekma.setStatus(StatusTekme.CAKA);
        return tekma;
    }

}
