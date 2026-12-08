/* Profil igralca: njegove dejanske statistike prek vseh tekmovanj.

   Vir sta oba dnevnika tekem (turnirske "tekma" in ligaske posamicne
   "tekma_srecanja") ter dnevnik ratinga. Vse tekme se najprej prevedejo v
   enoten zapis Nastop (izid z vidika lastnika profila), nato se iz njega
   racunajo vse razclenitve - tako je pravilo za turnir in ligo eno samo.

   Delitev na javno in zasebno: javno je tisto, kar izhaja iz ze javnih
   rezultatov (rating, graf, seznam tekem, izkupicek), zasebne pa so analize
   (nasprotniki, forma, tocke, konteksti), ki jih vidi samo igralec sam ali
   administrator. */
package si.turnirko.storitve;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.ToIntFunction;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import si.turnirko.dto.ProfilDto;
import si.turnirko.dto.ProfilZasebnoDto;
import si.turnirko.dto.ProfilZasebnoDto.Delez;
import si.turnirko.izjeme.NiNajdenoIzjema;
import si.turnirko.modeli.FazaTekme;
import si.turnirko.modeli.Dogodek;
import si.turnirko.modeli.Ekipa;
import si.turnirko.modeli.Igralec;
import si.turnirko.modeli.IgralnaRoka;
import si.turnirko.modeli.IzidTekme;
import si.turnirko.modeli.Prijava;
import si.turnirko.modeli.RatingStanje;
import si.turnirko.modeli.RatingZgodovina;
import si.turnirko.modeli.RazlogSpremembe;
import si.turnirko.modeli.Srecanje;
import si.turnirko.modeli.StranEkipe;
import si.turnirko.modeli.Tekma;
import si.turnirko.modeli.TekmaSrecanja;
import si.turnirko.repozitoriji.IgralecRepozitorij;
import si.turnirko.repozitoriji.NizRepozitorij;
import si.turnirko.repozitoriji.NizSrecanjaRepozitorij;
import si.turnirko.repozitoriji.PrijavaRepozitorij;
import si.turnirko.repozitoriji.RatingStanjeRepozitorij;
import si.turnirko.repozitoriji.RatingZgodovinaRepozitorij;
import si.turnirko.repozitoriji.TekmaRepozitorij;
import si.turnirko.repozitoriji.TekmaSrecanjaRepozitorij;

@Service
public class ProfilStoritev {

    /* Meja, od katere naprej velja nasprotnik za mocnejsega oz. sibkejsega. */
    private static final int MEJA_PODOBNIH = 50;

    /* Niz je "tesen", ko sta oba dosegla vsaj toliko tock (izid 9:9 in vec). */
    private static final int TOCK_ZA_TESEN_NIZ = 9;

    /* Razrez po nizu gre do sedmega niza, kot ga zahteva stran profila. Najdaljsi
       zapisani niz v lokalni bazi je sedmi (turnir) oz. peti (liga), zato meja
       doslej ni odrezala nobene tekme. */
    private static final int NAJVEC_NIZOV_V_RAZREZU = 7;

    private final IgralecRepozitorij igralecRepozitorij;
    private final TekmaRepozitorij tekmaRepozitorij;
    private final TekmaSrecanjaRepozitorij tekmaSrecanjaRepozitorij;
    private final RatingZgodovinaRepozitorij zgodovinaRepozitorij;
    private final RatingStanjeRepozitorij stanjeRepozitorij;
    private final NizRepozitorij nizRepozitorij;
    private final NizSrecanjaRepozitorij nizSrecanjaRepozitorij;
    private final DostopDoProfila dostop;
    private final RekreativecStoritev rekreativecStoritev;
    private final PrijavaRepozitorij prijavaRepozitorij;
    private final PredpomnilnikBranja predpomnilnik;

    public ProfilStoritev(IgralecRepozitorij igralecRepozitorij,
                          TekmaRepozitorij tekmaRepozitorij,
                          TekmaSrecanjaRepozitorij tekmaSrecanjaRepozitorij,
                          RatingZgodovinaRepozitorij zgodovinaRepozitorij,
                          RatingStanjeRepozitorij stanjeRepozitorij,
                          NizRepozitorij nizRepozitorij,
                          NizSrecanjaRepozitorij nizSrecanjaRepozitorij,
                          DostopDoProfila dostop,
                          RekreativecStoritev rekreativecStoritev,
                          PrijavaRepozitorij prijavaRepozitorij,
                          PredpomnilnikBranja predpomnilnik) {
        this.igralecRepozitorij = igralecRepozitorij;
        this.tekmaRepozitorij = tekmaRepozitorij;
        this.tekmaSrecanjaRepozitorij = tekmaSrecanjaRepozitorij;
        this.zgodovinaRepozitorij = zgodovinaRepozitorij;
        this.stanjeRepozitorij = stanjeRepozitorij;
        this.nizRepozitorij = nizRepozitorij;
        this.nizSrecanjaRepozitorij = nizSrecanjaRepozitorij;
        this.dostop = dostop;
        this.rekreativecStoritev = rekreativecStoritev;
        this.prijavaRepozitorij = prijavaRepozitorij;
        this.predpomnilnik = predpomnilnik;
    }

    /* Ena odigrana posamicna tekma, prevedena v pogled lastnika profila.
       "kdaj" je najboljsi razpolozljivi cas: cas tekme iz dnevnika ratinga
       (velja_ob), sicer termin srecanja oz. dan turnirja - po njem so tekme
       urejene in iz njega tecejo nizi zmag in forma. */
    private record Nastop(
            Long idTekme, boolean ligaska, LocalDateTime kdaj, LocalDate datum,
            String tekmovanje, String del,
            Igralec nasprotnik,
            int niziZa, int niziProti, boolean zmaga, IzidTekme izidTip,
            Integer spremembaRatinga, Integer mojRatingPred, Integer ratingNasprotnikaPred,
            Boolean doma, String pozicija, FazaTekme faza, boolean jazPrvi,
            Tekmovanje tekmovanjeNastopa) {}

    /* Tekmovanje, na katerem je bila tekma: kategorija turnirja (tudi ekipni
       dogodek) ali liga. "mesto" je igralcevo koncno mesto v kategoriji (pri
       ekipnem dogodku mesto njegove ekipe), pri ligi ga ni. */
    private record Tekmovanje(String kljuc, boolean ligaska, Long idTurnir, Long idDogodek, Long idLiga,
                              String ime, String del, Integer mesto) {}

    // ---------- Javni del ----------

    @Transactional(readOnly = true)
    public ProfilDto profil(Long idIgralec) {
        Igralec igralec = najdiJavnega(idIgralec);
        List<Nastop> nastopi = nastopi(idIgralec);
        Integer rating = stanjeRepozitorij
                .findByIgralecIdAndSistem(idIgralec, RatingStanje.SISTEM_TURNIRKO)
                .map(RatingStanje::getVrednost).orElse(null);

        int zmage = (int) nastopi.stream().filter(Nastop::zmaga).count();
        int porazi = nastopi.size() - zmage;
        int dobljeniNizi = nastopi.stream().mapToInt(Nastop::niziZa).sum();
        int prejetiNizi = nastopi.stream().mapToInt(Nastop::niziProti).sum();
        int ligaskih = (int) nastopi.stream().filter(Nastop::ligaska).count();

        return new ProfilDto(
                new ProfilDto.Glava(igralec.getId(), igralec.polnoIme(),
                        igralec.getKlub() != null ? igralec.getKlub().getIme() : null,
                        igralec.getIgralnaRoka(), rating),
                new ProfilDto.Pregled(nastopi.size(), zmage, porazi, odstotek(zmage, nastopi.size()),
                        dobljeniNizi, prejetiNizi, nastopi.size() - ligaskih, ligaskih),
                uvrstitev(igralec, rating),
                graf(idIgralec, nastopi),
                nastopi.stream().map(ProfilStoritev::vTekmoProfila).toList(),
                tekmovanja(nastopi),
                dvojice(idIgralec));
    }

    /* Tekme dvojic so svoj seznam: v pregled, graf in nize zgoraj namenoma ne
       stejejo, ker izida para ni mogoce pripisati posamezniku. Zato jih tudi
       ne beremo skozi "nastope", ampak z lastno poizvedbo. */
    private List<ProfilDto.TekmaDvojic> dvojice(Long idIgralec) {
        List<ProfilDto.TekmaDvojic> tekme = new ArrayList<>();
        for (Tekma t : tekmaRepozitorij.najdiDvojiceZaIgralca(idIgralec)) {
            boolean mojaPrva = t.getPrijava1().vsebujeIgralca(idIgralec);
            Prijava moj = mojaPrva ? t.getPrijava1() : t.getPrijava2();
            Prijava nasprotna = mojaPrva ? t.getPrijava2() : t.getPrijava1();
            Igralec soigralec = moj.getIgralec().getId().equals(idIgralec)
                    ? moj.getIgralec2() : moj.getIgralec();
            LocalDate datum = t.getDogodek().getTurnir().getDatumZacetka();
            tekme.add(new ProfilDto.TekmaDvojic(
                    t.getId(),
                    datum,
                    t.getDogodek().getTurnir().getIme(),
                    t.getDogodek().getIme(),
                    soigralec != null ? soigralec.getId() : null,
                    soigralec != null ? soigralec.polnoIme() : null,
                    nasprotna.prikazanoIme(),
                    mojaPrva ? t.getDobljeniNizi1() : t.getDobljeniNizi2(),
                    mojaPrva ? t.getDobljeniNizi2() : t.getDobljeniNizi1(),
                    t.getZmagovalec() != null && t.getZmagovalec().getId().equals(moj.getId()),
                    t.getIzidTip()));
        }
        return tekme;
    }

    // ---------- Zasebni del ----------

    /* Zasebne analize; dostop ima samo igralec sam ali administrator.
       "prijavnoIme" je ime prijavljenega uporabnika iz varnostnega konteksta. */
    @Transactional(readOnly = true)
    public ProfilZasebnoDto zasebno(Long idIgralec, String prijavnoIme) {
        dostop.preveriLastnistvo(idIgralec, prijavnoIme);
        najdiJavnega(idIgralec);
        List<Nastop> nastopi = nastopi(idIgralec);
        return new ProfilZasebnoDto(
                nasprotniki(nastopi),
                niziInTocke(nastopi),
                forma(idIgralec, nastopi),
                poTekmovanjih(idIgralec, nastopi));
    }

    // ---------- Zbiranje nastopov ----------

    /* Vse odigrane posamicne tekme igralca iz obeh virov, najnovejse prve. */
    private List<Nastop> nastopi(Long idIgralec) {
        List<Tekma> turnirske = tekmaRepozitorij.najdiZaIgralca(idIgralec);
        List<TekmaSrecanja> ligaske = tekmaSrecanjaRepozitorij.najdiPosamicneZaIgralca(idIgralec);

        Map<Long, Map<Long, Integer>> ratingPredT =
                ratingiPredZa(turnirske.stream().map(Tekma::getId).toList(), false);
        Map<Long, Map<Long, Integer>> ratingPredL =
                ratingiPredZa(ligaske.stream().map(TekmaSrecanja::getId).toList(), true);
        /* Cas tekme in njeno mesto v casovni vrsti ratinga. Seznam tece po
           CASU TEKME (velja_ob), ne po casu obracuna (ustvarjen_ob): uvozena
           zgodovina je obracunana v enem dnevu in ustvarjen_ob nosi samo datum,
           zato bi bil vrstni red po njem vrstni red poizvedb (najprej vsi
           turnirji, nato vse lige) in ne vrstni red tekem. Pri istem casu
           odloci mesto v dnevniku - to je vrstni red, v katerem jih je
           preracun odigral. Tekma brez znanega casa (BREZ_DATUMA) casa nima. */
        Map<Long, LocalDateTime> casT = new HashMap<>();
        Map<Long, LocalDateTime> casL = new HashMap<>();
        Map<String, Integer> red = new HashMap<>();
        Map<Long, Integer> spremembaT = new HashMap<>();
        Map<Long, Integer> spremembaL = new HashMap<>();
        int mesto = 0;
        for (RatingZgodovina z : zgodovinaRepozitorij.najdiZaIgralca(idIgralec,
                RatingStanje.SISTEM_TURNIRKO)) {
            LocalDateTime cas = VrstaRatinskeTekme.BREZ_DATUMA.equals(z.getVeljaOb())
                    ? null : z.getVeljaOb();
            if (z.getTekma() != null) {
                if (cas != null) {
                    casT.put(z.getTekma().getId(), cas);
                }
                red.put(kljuc(z.getTekma().getId(), false), mesto);
                spremembaT.put(z.getTekma().getId(), z.getSprememba());
            } else if (z.getTekmaSrecanja() != null) {
                if (cas != null) {
                    casL.put(z.getTekmaSrecanja().getId(), cas);
                }
                red.put(kljuc(z.getTekmaSrecanja().getId(), true), mesto);
                spremembaL.put(z.getTekmaSrecanja().getId(), z.getSprememba());
            }
            mesto++;
        }

        List<Nastop> nastopi = new ArrayList<>();
        for (Tekma t : turnirske) {
            boolean jazPrvi = t.getPrijava1().getIgralec().getId().equals(idIgralec);
            Igralec nasprotnik = (jazPrvi ? t.getPrijava2() : t.getPrijava1()).getIgralec();
            LocalDateTime kdaj = casT.getOrDefault(t.getId(),
                    casIz(t.getDogodek().getTurnir().getDatumZacetka()));
            Map<Long, Integer> ratingi = ratingPredT.getOrDefault(t.getId(), Map.of());
            nastopi.add(new Nastop(
                    t.getId(), false,
                    kdaj,
                    datumIz(t.getDogodek().getTurnir().getDatumZacetka(), kdaj),
                    t.getDogodek().getTurnir().getIme(), t.getDogodek().getIme(),
                    nasprotnik,
                    jazPrvi ? t.getDobljeniNizi1() : t.getDobljeniNizi2(),
                    jazPrvi ? t.getDobljeniNizi2() : t.getDobljeniNizi1(),
                    t.getZmagovalec() != null
                            && t.getZmagovalec().getIgralec().getId().equals(idIgralec),
                    t.getIzidTip(),
                    spremembaT.get(t.getId()),
                    ratingi.get(idIgralec), ratingi.get(nasprotnik.getId()),
                    null, null, t.getFaza(), jazPrvi,
                    tekmovanjeDogodka(t.getDogodek(), (jazPrvi ? t.getPrijava1() : t.getPrijava2()).getKoncnoMesto())));
        }
        for (TekmaSrecanja t : ligaske) {
            boolean jazDomaci = t.getIgralecDomaci().getId().equals(idIgralec);
            Igralec nasprotnik = jazDomaci ? t.getIgralecGost() : t.getIgralecDomaci();
            Srecanje s = t.getSrecanje();
            LocalDateTime kdaj = casL.getOrDefault(t.getId(), casSrecanja(s));
            Map<Long, Integer> ratingi = ratingPredL.getOrDefault(t.getId(), Map.of());
            nastopi.add(new Nastop(
                    t.getId(), true,
                    kdaj,
                    datumIz(casSrecanja(s) != null ? casSrecanja(s).toLocalDate() : null, kdaj),
                    OpisSrecanja.tekmovanje(s),
                    OpisSrecanja.del(s),
                    nasprotnik,
                    jazDomaci ? t.getDobljeniNiziDomaci() : t.getDobljeniNiziGost(),
                    jazDomaci ? t.getDobljeniNiziGost() : t.getDobljeniNiziDomaci(),
                    (t.getZmagovalecStran() == StranEkipe.DOMACI) == jazDomaci,
                    t.getIzidTip(),
                    spremembaL.get(t.getId()),
                    ratingi.get(idIgralec), ratingi.get(nasprotnik.getId()),
                    jazDomaci, mojaPozicija(t.getOznaka(), jazDomaci), null, jazDomaci,
                    tekmovanjeSrecanja(s, jazDomaci)));
        }

        // najnovejse prve; tekme brez znanega casa na konec; pri istem casu
        // kasneje obracunana prej (vrstni red preracuna)
        nastopi.sort(Comparator.comparing(Nastop::kdaj,
                        Comparator.nullsLast(Comparator.<LocalDateTime>reverseOrder()))
                .thenComparing(n -> red.getOrDefault(kljuc(n.idTekme(), n.ligaska()), -1),
                        Comparator.reverseOrder()));
        return nastopi;
    }

    private static Tekmovanje tekmovanjeDogodka(Dogodek d, Integer mesto) {
        return new Tekmovanje("d" + d.getId(), false, d.getTurnir().getId(), d.getId(), null,
                d.getTurnir().getIme(), d.getIme(), mesto);
    }

    /* Ligasko srecanje: tekmovanje je liga, "del" ekipa, za katero je igral.
       Srecanje ekipnega dogodka turnirja je kategorija turnirja, mesto pa
       mesto njegove ekipe v njej. */
    private static Tekmovanje tekmovanjeSrecanja(Srecanje s, boolean jazDomaci) {
        Ekipa moja = jazDomaci ? s.getEkipaDomaci() : s.getEkipaGost();
        if (s.jeTurnirsko()) {
            Tekma t = s.getTekma();
            Integer mesto = null;
            for (Prijava p : new Prijava[] {t.getPrijava1(), t.getPrijava2()}) {
                if (p != null && p.getEkipa() != null && p.getEkipa().getId().equals(moja.getId())) {
                    mesto = p.getKoncnoMesto();
                }
            }
            return tekmovanjeDogodka(t.getDogodek(), mesto);
        }
        String sezona = s.getLiga().getSezona();
        String ime = sezona == null || sezona.isBlank()
                ? s.getLiga().getIme()
                : s.getLiga().getIme() + " · " + sezona;
        return new Tekmovanje("l" + s.getLiga().getId(), true, null, null, s.getLiga().getId(),
                ime, moja.prikazanoIme(), null);
    }

    /* Nastopi, zbrani po tekmovanju, v vrstnem redu zadnje tekme (najnovejse
       prvo - nastopi so ze tako urejeni). Stevilo udelezencev in deljena mesta
       preberemo za vse kategorije z eno poizvedbo. */
    private List<ProfilDto.TekmovanjeProfila> tekmovanja(List<Nastop> nastopi) {
        Map<String, List<Nastop>> poTekmovanju = new LinkedHashMap<>();
        for (Nastop n : nastopi) {
            poTekmovanju.computeIfAbsent(n.tekmovanjeNastopa().kljuc(), k -> new ArrayList<>()).add(n);
        }
        Set<Long> dogodki = new HashSet<>();
        for (List<Nastop> skupina : poTekmovanju.values()) {
            Tekmovanje t = skupina.get(0).tekmovanjeNastopa();
            if (t.idDogodek() != null) {
                dogodki.add(t.idDogodek());
            }
        }
        // [idDogodek -> (mesto -> stevilo)], mesto null = brez mesta
        Map<Long, Map<Integer, Integer>> mesta = new HashMap<>();
        if (!dogodki.isEmpty()) {
            for (Object[] v : prijavaRepozitorij.mestaPoDogodkih(dogodki, Prijava.StatusPrijave.ODJAVLJEN)) {
                mesta.computeIfAbsent(((Number) v[0]).longValue(), k -> new HashMap<>())
                        .put(v[1] == null ? null : ((Number) v[1]).intValue(), ((Number) v[2]).intValue());
            }
        }

        List<ProfilDto.TekmovanjeProfila> izid = new ArrayList<>();
        for (List<Nastop> skupina : poTekmovanju.values()) {
            Tekmovanje t = skupina.get(0).tekmovanjeNastopa();
            int zmage = (int) skupina.stream().filter(Nastop::zmaga).count();
            Integer sprememba = skupina.stream().map(Nastop::spremembaRatinga)
                    .filter(Objects::nonNull).reduce(Integer::sum).orElse(null);
            LocalDate datum = skupina.stream().map(Nastop::datum)
                    .filter(Objects::nonNull).max(Comparator.naturalOrder()).orElse(null);
            Map<Integer, Integer> mestaDogodka = t.idDogodek() != null ? mesta.getOrDefault(t.idDogodek(), Map.of()) : Map.of();
            Integer mestoDo = null;
            Integer udelezencev = null;
            if (t.mesto() != null) {
                int deli = mestaDogodka.getOrDefault(t.mesto(), 1);
                mestoDo = t.mesto() + Math.max(deli, 1) - 1;
            }
            int uvrsceni = mestaDogodka.entrySet().stream()
                    .filter(e -> e.getKey() != null).mapToInt(Map.Entry::getValue).sum();
            if (uvrsceni > 0) {
                udelezencev = uvrsceni;
            }
            izid.add(new ProfilDto.TekmovanjeProfila(t.kljuc(), t.ligaska(), t.idTurnir(), t.idDogodek(),
                    t.idLiga(), t.ime(), t.del(), datum, zmage, skupina.size() - zmage, sprememba,
                    t.mesto(), mestoDo, udelezencev));
        }
        return izid;
    }

    private static LocalDateTime casIz(LocalDate datum) {
        return datum != null ? datum.atStartOfDay() : null;
    }

    /* Kdaj je bilo srecanje odigrano (Srecanje.casOdigranja): termin kola,
       razen ce je bil izid vpisan ze pred njim. Uvozena zgodovina prvega izida
       nima - termin kola pa ima vsako uvozeno srecanje. Brez tega bi vsaka
       uvozena ligaska tekma nosila dan uvoza in bi izbirnik obdobja v grafu
       rating ne odrezal nicesar. */
    private static LocalDateTime casSrecanja(Srecanje s) {
        return OpisSrecanja.cas(s);
    }

    /* Datum tekmovanja, sicer cas tekme iz dnevnika ratinga. Dan OBRACUNA ni
       datum tekme: uvozena tekma brez termina bi sicer nosila dan uvoza in bi
       se brala, kot da je bila odigrana ta teden. Kjer casa ni, datuma ni. */
    private static LocalDate datumIz(LocalDate datumTekmovanja, LocalDateTime kdaj) {
        if (datumTekmovanja != null) {
            return datumTekmovanja;
        }
        return kdaj != null ? kdaj.toLocalDate() : null;
    }

    /* Iz oznake tekme ("A-X") vrne pozicijo lastnika profila. */
    private static String mojaPozicija(String oznaka, boolean domaci) {
        if (oznaka == null || !oznaka.contains("-")) {
            return null;
        }
        String[] deli = oznaka.split("-", 2);
        return domaci ? deli[0] : deli[1];
    }

    /* Prazen seznam id-jev ne sme v poizvedbo "IN (...)", zato ga prestrezemo. */
    private Map<Long, Map<Long, Integer>> ratingiPredZa(List<Long> idjiTekem, boolean ligaske) {
        if (idjiTekem.isEmpty()) {
            return Map.of();
        }
        return ratingiPred(ligaske
                ? zgodovinaRepozitorij.ratingiPredLigaskimi(idjiTekem, RatingStanje.SISTEM_TURNIRKO)
                : zgodovinaRepozitorij.ratingiPredTurnirskimi(idjiTekem, RatingStanje.SISTEM_TURNIRKO));
    }

    private static Map<Long, Map<Long, Integer>> ratingiPred(List<Object[]> vrstice) {
        Map<Long, Map<Long, Integer>> po = new HashMap<>();
        for (Object[] v : vrstice) {
            po.computeIfAbsent(((Number) v[0]).longValue(), k -> new HashMap<>())
                    .put(((Number) v[1]).longValue(), ((Number) v[2]).intValue());
        }
        return po;
    }

    // ---------- Javni izracuni ----------

    /* Uvrstitev mora meriti TISTO lestvico, ki jo gledalec vidi: isti spol,
       ista skupina (tekmovalci / rekreativci) in samo igralci, ki na javni
       lestvici sploh so. Prej je merila vse po vrsti - zato je igralec, ki ga
       je pravilo 18 mesecev umaknilo z lestvice, na profilu vseeno bral
       "4. od 1545", moska in zenska stevilka pa sta se primerjali med sabo,
       ceprav med spoloma ni niti ene obracunane tekme. */
    private ProfilDto.Uvrstitev uvrstitev(Igralec igralec, Integer rating) {
        LocalDateTime zdaj = LocalDateTime.now();
        /* Ratingi VSEH igralcev so za vsak profil isti, zato pridejo iz
           predpomnilnika (razveljavi ga vsak zapis v bazo, glej
           PredpomnilnikBranja); enako stetje tekmovalnih tekem v
           RekreativecStoritev. Vrstice si delijo vsi zahtevki - samo branje. */
        List<Object[]> vsi = predpomnilnik.vrni("ratingi-vseh-igralcev", null,
                () -> List.copyOf(stanjeRepozitorij.vsiRatingi(RatingStanje.SISTEM_TURNIRKO)));

        /* Skupina gledanega igralca; kdor ratinga nima, ni v nobeni. Gledani je
           v istem klicu kot vsi ostali (in ne posebej), ker vsak klic prebere
           ves dnevnik; ratinga pa morda nima, zato ga dodamo izrecno. */
        List<Long> idji = new ArrayList<>(vsi.stream().map(v -> ((Number) v[0]).longValue()).toList());
        idji.add(igralec.getId());
        Set<Long> rekreativci = rekreativecStoritev.rekreativci(idji);
        boolean rekreativec = rekreativci.contains(igralec.getId());

        List<Object[]> lestvica = vsi.stream()
                .filter(v -> v[3] == igralec.getSpol())
                .filter(v -> Neaktivnost.naJavniLestvici(svezOb(v), zdaj))
                .filter(v -> rekreativci.contains(((Number) v[0]).longValue()) == rekreativec)
                .toList();
        int skupaj = lestvica.size();

        /* Kdor je z lestvice skrit, na njej mesta nima - stevilka ostane, mesto
           pa bi bilo izmisljeno. */
        boolean naLestvici = lestvica.stream()
                .anyMatch(v -> ((Number) v[0]).longValue() == igralec.getId().longValue());
        if (rating == null || skupaj == 0 || !naLestvici) {
            return new ProfilDto.Uvrstitev(null, skupaj, null, klubskoPovprecje(igralec, lestvica),
                    igralec.getSpol(), rekreativec);
        }

        // mesto = koliko igralcev ima strogo visji rating, plus ena
        int boljsih = (int) lestvica.stream()
                .filter(v -> ((Number) v[2]).intValue() > rating).count();
        int mesto = boljsih + 1;
        int percentil = skupaj <= 1 ? 100 : Math.round((skupaj - mesto) * 100f / (skupaj - 1));

        return new ProfilDto.Uvrstitev(mesto, skupaj, percentil,
                klubskoPovprecje(igralec, lestvica), igralec.getSpol(), rekreativec);
    }

    /* Kdaj smo o igralcu nazadnje kaj izvedeli: poznejsi od zadnje tekme in
       zadnje zunanje uvrstitve (isto pravilo kot RatingStanje.svezOb, le da je
       tu vrstica projekcije in ne entiteta). */
    private static LocalDateTime svezOb(Object[] vrstica) {
        LocalDateTime tekma = (LocalDateTime) vrstica[4];
        LocalDateTime zunanja = (LocalDateTime) vrstica[5];
        if (zunanja == null) {
            return tekma;
        }
        return (tekma == null || zunanja.isAfter(tekma)) ? zunanja : tekma;
    }

    /* Povprecje kluba znotraj ISTE lestvice - primerjava z povprecjem, ki
       meša spola, igralcu ne pove nicesar. */
    private static Integer klubskoPovprecje(Igralec igralec, List<Object[]> lestvica) {
        if (igralec.getKlub() == null) {
            return null;
        }
        Long idKluba = igralec.getKlub().getId();
        List<Integer> klubski = lestvica.stream()
                .filter(v -> v[1] != null && ((Number) v[1]).longValue() == idKluba)
                .map(v -> ((Number) v[2]).intValue())
                .toList();
        return klubski.isEmpty() ? null : (int) Math.round(
                klubski.stream().mapToInt(Integer::intValue).average().orElse(0));
    }

    /* Graf napredka: dnevnik ratinga od najstarejsega, obogaten z nasprotnikom
       in tekmovanjem, da je ob tocki jasno, katera tekma jo je povzrocila -
       ime nasprotnika samo pove, kdo, ne pa kje. Podatki so prepisani iz
       istega Nastopa kot vrstica v seznamu tekem, zato se zapisa ujemata in
       tocka lahko kaze na vrstico. */
    private List<ProfilDto.TockaGrafa> graf(Long idIgralec, List<Nastop> nastopi) {
        Map<String, Nastop> poKljucu = new HashMap<>();
        for (Nastop n : nastopi) {
            poKljucu.put(kljuc(n.idTekme(), n.ligaska()), n);
        }
        List<ProfilDto.TockaGrafa> tocke = new ArrayList<>();
        for (RatingZgodovina z : zgodovinaRepozitorij.najdiZaIgralca(idIgralec,
                RatingStanje.SISTEM_TURNIRKO)) {
            boolean ligaska = z.getTekmaSrecanja() != null;
            Long idTekme = ligaska ? z.getTekmaSrecanja().getId()
                    : (z.getTekma() != null ? z.getTekma().getId() : null);
            Nastop n = idTekme != null ? poKljucu.get(kljuc(idTekme, ligaska)) : null;
            /* Datum: pri tekmi iz nastopa, sicer iz veljavnosti zapisa -
               odbitek za neaktivnost mora na casovni osi stati tam, kjer je
               zapadel, ne nikjer. */
            tocke.add(new ProfilDto.TockaGrafa(
                    z.getUstvarjenOb(),
                    n != null ? n.datum() : z.getVeljaOb().toLocalDate(),
                    z.getNovaVrednost(), z.getSprememba(),
                    idTekme, ligaska,
                    n != null ? n.nasprotnik().polnoIme() : null,
                    n != null ? n.tekmovanje() : null,
                    n != null ? n.del() : null,
                    z.getRazlog(),
                    nacin(z), razclenitev(z), z.getVir(), z.getPojasnilo()));
        }
        return tocke;
    }

    /* Kako je sprememba nastala. Zapis brez tekme nosi razlog; zapis s tekmo
       je korak, kadar ima sestavine, in uvrstitev novinca, kadar jih ne - tam
       se rating ni sestel po korakih, ampak izracunal znova. */
    private static ProfilDto.NacinSpremembe nacin(RatingZgodovina z) {
        if (z.getRazlog() == RazlogSpremembe.NEAKTIVNOST) {
            return ProfilDto.NacinSpremembe.NEAKTIVNOST;
        }
        if (z.getRazlog() == RazlogSpremembe.POSTAVITEV) {
            return ProfilDto.NacinSpremembe.POSTAVITEV;
        }
        if (z.getRazlog() == RazlogSpremembe.ZUNANJA_UVRSTITEV) {
            return ProfilDto.NacinSpremembe.ZUNANJA_UVRSTITEV;
        }
        return z.getK() != null
                ? ProfilDto.NacinSpremembe.KORAK
                : ProfilDto.NacinSpremembe.UVRSTITEV;
    }

    private static ProfilDto.Razclenitev razclenitev(RatingZgodovina z) {
        if (z.getK() == null || z.getTocke() == null) {
            return null;
        }
        return new ProfilDto.Razclenitev(z.getK(), z.getTeza(),
                z.getPricakovano(), z.getTocke());
    }

    private static String kljuc(Long idTekme, boolean ligaska) {
        return (ligaska ? "L" : "T") + idTekme;
    }

    private static ProfilDto.TekmaProfila vTekmoProfila(Nastop n) {
        return new ProfilDto.TekmaProfila(
                n.idTekme(), n.ligaska(), n.datum(), n.tekmovanje(), n.del(),
                n.nasprotnik().getId(), n.nasprotnik().polnoIme(),
                n.nasprotnik().getKlub() != null ? n.nasprotnik().getKlub().getIme() : null,
                n.niziZa(), n.niziProti(), n.zmaga(), n.izidTip(), n.spremembaRatinga(),
                n.tekmovanjeNastopa().kljuc());
    }

    // ---------- Zasebni izracuni ----------

    private ProfilZasebnoDto.Nasprotniki nasprotniki(List<Nastop> nastopi) {
        int[] desna = new int[2];
        int[] leva = new int[2];
        int[] neznana = new int[2];
        int[] mocnejsi = new int[2];
        int[] podobni = new int[2];
        int[] sibkejsi = new int[2];
        int zZnanimRatingom = 0;

        Map<Long, int[]> poNasprotniku = new HashMap<>();
        Map<Long, Igralec> nasprotnikiPoId = new HashMap<>();
        Map<String, int[]> poKlubih = new LinkedHashMap<>();
        Nastop najboljsaZmaga = null;

        for (Nastop n : nastopi) {
            int i = n.zmaga() ? 0 : 1;
            IgralnaRoka roka = n.nasprotnik().getIgralnaRoka();
            if (roka == IgralnaRoka.DESNA) {
                desna[i]++;
            } else if (roka == IgralnaRoka.LEVA) {
                leva[i]++;
            } else {
                neznana[i]++;
            }

            if (n.mojRatingPred() != null && n.ratingNasprotnikaPred() != null) {
                zZnanimRatingom++;
                int razlika = n.ratingNasprotnikaPred() - n.mojRatingPred();
                if (razlika > MEJA_PODOBNIH) {
                    mocnejsi[i]++;
                } else if (razlika < -MEJA_PODOBNIH) {
                    sibkejsi[i]++;
                } else {
                    podobni[i]++;
                }
                if (n.zmaga() && (najboljsaZmaga == null
                        || n.ratingNasprotnikaPred() > najboljsaZmaga.ratingNasprotnikaPred())) {
                    najboljsaZmaga = n;
                }
            }

            nasprotnikiPoId.put(n.nasprotnik().getId(), n.nasprotnik());
            poNasprotniku.computeIfAbsent(n.nasprotnik().getId(), k -> new int[2])[i]++;
            String klub = n.nasprotnik().getKlub() != null
                    ? n.nasprotnik().getKlub().getIme() : "brez kluba";
            poKlubih.computeIfAbsent(klub, k -> new int[2])[i]++;
        }

        ProfilZasebnoDto.Nasprotnik zmaga = null;
        if (najboljsaZmaga != null) {
            int[] izid = poNasprotniku.get(najboljsaZmaga.nasprotnik().getId());
            zmaga = new ProfilZasebnoDto.Nasprotnik(
                    najboljsaZmaga.nasprotnik().getId(),
                    najboljsaZmaga.nasprotnik().polnoIme(),
                    klubIme(najboljsaZmaga.nasprotnik()),
                    najboljsaZmaga.ratingNasprotnikaPred(), izid[0], izid[1]);
        }

        return new ProfilZasebnoDto.Nasprotniki(
                Delez.iz("proti desničarjem", desna[0], desna[1]),
                Delez.iz("proti levičarjem", leva[0], leva[1]),
                Delez.iz("roka ni znana", neznana[0], neznana[1]),
                Delez.iz("proti močnejšim", mocnejsi[0], mocnejsi[1]),
                Delez.iz("proti enakovrednim", podobni[0], podobni[1]),
                Delez.iz("proti šibkejšim", sibkejsi[0], sibkejsi[1]),
                zZnanimRatingom,
                zmaga,
                // nemesis: najvec porazov; najpogostejsi: najvec medsebojnih tekem
                izbrani(poNasprotniku, nasprotnikiPoId, izid -> izid[1]),
                izbrani(poNasprotniku, nasprotnikiPoId, izid -> izid[0] + izid[1]),
                poKlubih.entrySet().stream()
                        .map(e -> Delez.iz(e.getKey(), e.getValue()[0], e.getValue()[1]))
                        .sorted(Comparator.comparingInt(Delez::odigrane).reversed())
                        .toList());
    }

    /* Nasprotnik z najvisjo vrednostjo merila (npr. najvec porazov); ce je
       merilo pri vseh nic, ni kaj izpostaviti. Izid je [zmage, porazi]. */
    private static ProfilZasebnoDto.Nasprotnik izbrani(Map<Long, int[]> poNasprotniku,
                                                       Map<Long, Igralec> igralci,
                                                       ToIntFunction<int[]> merilo) {
        return poNasprotniku.entrySet().stream()
                .filter(e -> merilo.applyAsInt(e.getValue()) > 0)
                .max(Comparator.comparingInt(e -> merilo.applyAsInt(e.getValue())))
                .map(e -> {
                    Igralec i = igralci.get(e.getKey());
                    return new ProfilZasebnoDto.Nasprotnik(i.getId(), i.polnoIme(), klubIme(i),
                            null, e.getValue()[0], e.getValue()[1]);
                })
                .orElse(null);
    }

    private static String klubIme(Igralec i) {
        return i.getKlub() != null ? i.getKlub().getIme() : null;
    }

    private ProfilZasebnoDto.NiziInTocke niziInTocke(List<Nastop> nastopi) {
        int dobljeni = nastopi.stream().mapToInt(Nastop::niziZa).sum();
        int prejeti = nastopi.stream().mapToInt(Nastop::niziProti).sum();

        Map<String, int[]> razmerja = new LinkedHashMap<>();
        int[] odlocilni = new int[2];
        int brezIzgube = 0;
        for (Nastop n : nastopi) {
            razmerja.computeIfAbsent(n.niziZa() + ":" + n.niziProti(), k -> new int[2])
                    [n.zmaga() ? 0 : 1]++;
            // odlocilni niz: porazenec je zaostal za natanko en niz
            if (Math.abs(n.niziZa() - n.niziProti()) == 1) {
                odlocilni[n.zmaga() ? 0 : 1]++;
            }
            if (n.niziProti() == 0) {
                brezIzgube++;
            }
        }

        return new ProfilZasebnoDto.NiziInTocke(dobljeni, prejeti,
                razmerja.entrySet().stream()
                        .flatMap(e -> java.util.stream.Stream.of(
                                e.getValue()[0] > 0
                                        ? new ProfilZasebnoDto.Razmerje(e.getKey(), e.getValue()[0], true) : null,
                                e.getValue()[1] > 0
                                        ? new ProfilZasebnoDto.Razmerje(e.getKey(), e.getValue()[1], false) : null))
                        .filter(Objects::nonNull)
                        .sorted(Comparator.comparingInt(ProfilZasebnoDto.Razmerje::stevilo).reversed())
                        .toList(),
                Delez.iz("odločilni niz", odlocilni[0], odlocilni[1]),
                Delez.iz("brez izgubljenega niza", brezIzgube, nastopi.size() - brezIzgube),
                poNizu(nastopi),
                tocke(nastopi));
    }

    /* Uspesnost po zaporednem nizu: pri vsakem nizu posebej, ne glede na izid
       tekme. Tekma 1:3 steje vse stiri nize, tudi tiste, ki jih je igralec dobil,
       ker je tekla do njih. Niz z enakim stevilom tock ni ne zmaga ne poraz, zato
       se ne steje. Dvojice niso med nastopi, njihovi nizi se ne stejejo. */
    private List<ProfilZasebnoDto.Delez> poNizu(List<Nastop> nastopi) {
        Map<Long, Boolean> turnirske = new HashMap<>();
        Map<Long, Boolean> ligaske = new HashMap<>();
        for (Nastop n : nastopi) {
            (n.ligaska() ? ligaske : turnirske).put(n.idTekme(), n.jazPrvi());
        }

        // izidi[k][0] = zmage v k-tem nizu, izidi[k][1] = porazi; indeks 0 se ne uporablja
        int[][] izidi = new int[NAJVEC_NIZOV_V_RAZREZU + 1][2];
        if (!turnirske.isEmpty()) {
            stejNize(izidi, nizRepozitorij.zaporedneTockeZaTekme(turnirske.keySet()), turnirske);
        }
        if (!ligaske.isEmpty()) {
            stejNize(izidi, nizSrecanjaRepozitorij.zaporedneTockeZaTekme(ligaske.keySet()), ligaske);
        }

        List<ProfilZasebnoDto.Delez> poNizu = new ArrayList<>();
        for (int k = 1; k <= NAJVEC_NIZOV_V_RAZREZU; k++) {
            poNizu.add(Delez.iz(k + ". niz", izidi[k][0], izidi[k][1]));
        }
        return poNizu;
    }

    /* Vrstice [idTekme, zaporedna, tockePrve strani, tockeDruge strani] razvrsti
       v izidi. "stran" pove, ali je lastnik profila prva stran te tekme - enako
       kot v Sestevek.dodaj. Ligaska vrstica nosi tocke domacih in gostov, zato
       je "prva stran" tam domaci. */
    private static void stejNize(int[][] izidi, List<Object[]> vrstice, Map<Long, Boolean> stran) {
        for (Object[] v : vrstice) {
            Long idTekme = ((Number) v[0]).longValue();
            Boolean jazPrvi = stran.get(idTekme);
            int zaporedna = ((Number) v[1]).intValue();
            if (jazPrvi == null || zaporedna > NAJVEC_NIZOV_V_RAZREZU) {
                continue;
            }
            int moje = ((Number) (jazPrvi ? v[2] : v[3])).intValue();
            int njegove = ((Number) (jazPrvi ? v[3] : v[2])).intValue();
            if (moje == njegove) {
                continue;
            }
            izidi[zaporedna][moje > njegove ? 0 : 1]++;
        }
    }

    /* Tocke po nizih so pri obeh vrstah tekem neobvezne, zato se stejejo samo
       tekme, pri katerih so res vpisane; "steviloTekem" pove, na koliko tekmah
       izracun stoji. Turnirske in ligaske tekme imajo svoji tabeli nizov
       (niz / niz_srecanja) in s tem dva locena id-prostora - zato dve
       poizvedbi in dve mapi, ne ena. */
    private ProfilZasebnoDto.Tocke tocke(List<Nastop> nastopi) {
        Map<Long, Boolean> turnirske = new HashMap<>();
        Map<Long, Boolean> ligaske = new HashMap<>();
        for (Nastop n : nastopi) {
            (n.ligaska() ? ligaske : turnirske).put(n.idTekme(), n.jazPrvi());
        }

        Sestevek s = new Sestevek();
        if (!turnirske.isEmpty()) {
            s.dodaj(nizRepozitorij.tockeZaTekme(turnirske.keySet()), turnirske);
        }
        if (!ligaske.isEmpty()) {
            s.dodaj(nizSrecanjaRepozitorij.tockeZaTekme(ligaske.keySet()), ligaske);
        }
        return s.vDto();
    }

    /* Sestevek tock po nizih cez oba vira. Loceno od tocke() zato, ker se ista
       zanka izvede za turnirske in ligaske tekme. */
    private static final class Sestevek {
        private final java.util.Set<Long> stekmami = new HashSet<>();
        private int za;
        private int proti;
        private int nizov;
        private int najvec;
        private int tesnihNizov;
        private int tesneZa;
        private int tesneSkupaj;

        /* "vrstice" so [idTekme, tockePrve strani, tockeDruge strani],
           "stran" pa pove, ali je lastnik profila prva stran te tekme. */
        void dodaj(List<Object[]> vrstice, Map<Long, Boolean> stran) {
            for (Object[] v : vrstice) {
                Long idTekme = ((Number) v[0]).longValue();
                Boolean jazPrvi = stran.get(idTekme);
                if (jazPrvi == null) {
                    continue;
                }
                int moje = ((Number) (jazPrvi ? v[1] : v[2])).intValue();
                int njegove = ((Number) (jazPrvi ? v[2] : v[1])).intValue();
                za += moje;
                proti += njegove;
                nizov++;
                najvec = Math.max(najvec, moje);
                stekmami.add(idTekme);
                if (Math.min(moje, njegove) >= TOCK_ZA_TESEN_NIZ) {
                    tesnihNizov++;
                    tesneZa += moje;
                    tesneSkupaj += moje + njegove;
                }
            }
        }

        ProfilZasebnoDto.Tocke vDto() {
            int skupaj = za + proti;
            return new ProfilZasebnoDto.Tocke(stekmami.size(), za, proti,
                    skupaj == 0 ? 0 : Math.round(za * 100f / skupaj),
                    nizov == 0 ? 0 : Math.round(za * 10.0 / nizov) / 10.0,
                    najvec,
                    tesnihNizov,
                    tesneSkupaj == 0 ? 0 : Math.round(tesneZa * 100f / tesneSkupaj));
        }
    }

    /* Pricakovane zmage po mesecih: vsota verjetnosti zmage po formuli rating
       (1 / (1 + 10^((nasprotnik - jaz) / 400))) cez tekme meseca. Mesec brez
       tekme z znanima ratingoma v seznam ne pride - prazen stolpec ne pove nic. */
    private static List<ProfilZasebnoDto.Mesec> poMesecih(List<Nastop> nastopi) {
        Map<String, double[]> po = new java.util.TreeMap<>();
        for (Nastop n : nastopi) {
            if (n.mojRatingPred() == null || n.ratingNasprotnikaPred() == null) {
                continue;
            }
            LocalDate d = n.datum() != null ? n.datum()
                    : (n.kdaj() != null ? n.kdaj().toLocalDate() : null);
            if (d == null) {
                continue;
            }
            String kljuc = String.format("%04d-%02d", d.getYear(), d.getMonthValue());
            double[] v = po.computeIfAbsent(kljuc, k -> new double[2]);
            if (n.zmaga()) {
                v[0]++;
            }
            v[1] += 1.0 / (1.0 + Math.pow(10,
                    (n.ratingNasprotnikaPred() - n.mojRatingPred()) / 400.0));
        }
        return po.entrySet().stream()
                .map(e -> new ProfilZasebnoDto.Mesec(e.getKey(), (int) e.getValue()[0],
                        Math.round(e.getValue()[1] * 100) / 100.0))
                .toList();
    }

    private ProfilZasebnoDto.Forma forma(Long idIgralec, List<Nastop> nastopi) {
        List<Boolean> zadnjih10 = nastopi.stream().limit(10).map(Nastop::zmaga).toList();

        int trenutni = 0;
        boolean nizZmag = !zadnjih10.isEmpty() && zadnjih10.get(0);
        for (Nastop n : nastopi) {
            if (n.zmaga() != nizZmag) {
                break;
            }
            trenutni++;
        }

        // najdaljsi niz racunamo v casovnem zaporedju (od najstarejsega)
        int najdaljseZmage = 0;
        int najdaljsiPorazi = 0;
        int tekociZ = 0;
        int tekociP = 0;
        for (int i = nastopi.size() - 1; i >= 0; i--) {
            if (nastopi.get(i).zmaga()) {
                tekociZ++;
                tekociP = 0;
            } else {
                tekociP++;
                tekociZ = 0;
            }
            najdaljseZmage = Math.max(najdaljseZmage, tekociZ);
            najdaljsiPorazi = Math.max(najdaljsiPorazi, tekociP);
        }

        List<RatingZgodovina> dnevnik = zgodovinaRepozitorij.najdiZaIgralca(idIgralec,
                RatingStanje.SISTEM_TURNIRKO);
        /* Po casu TEKME (velja_ob), ne po casu obracuna: preracun zapise ves
           dnevnik na isti dan, zato bi "zadnjih 30 dni" po ustvarjen_ob po
           vsakem preracunu zajelo celo kariero (izmerjeno: +696 pri igralki,
           ki dve leti ni igrala). Tekma brez znanega datuma ni v nobenem oknu. */
        LocalDateTime meja = LocalDateTime.now().minusDays(30);
        Integer sprememba30 = dnevnik.isEmpty() ? null : dnevnik.stream()
                .filter(z -> z.getVeljaOb() != null && z.getVeljaOb().isAfter(meja))
                .mapToInt(RatingZgodovina::getSprememba).sum();
        RatingZgodovina najvisji = dnevnik.stream()
                .max(Comparator.comparingInt(RatingZgodovina::getNovaVrednost)).orElse(null);
        LocalDateTime casVrha = najvisji == null || VrstaRatinskeTekme.BREZ_DATUMA.equals(najvisji.getVeljaOb())
                ? null : najvisji.getVeljaOb();

        return new ProfilZasebnoDto.Forma(zadnjih10, trenutni, nizZmag,
                najdaljseZmage, najdaljsiPorazi, sprememba30,
                najvisji != null ? najvisji.getNovaVrednost() : null,
                casVrha != null ? casVrha.toLocalDate() : null,
                poMesecih(nastopi));
    }

    private ProfilZasebnoDto.PoTekmovanjih poTekmovanjih(Long idIgralec, List<Nastop> nastopi) {
        int[] turnir = new int[2];
        int[] liga = new int[2];
        int[] doma = new int[2];
        int[] gosti = new int[2];
        Map<String, int[]> poPoziciji = new LinkedHashMap<>();
        Map<FazaTekme, int[]> poFazi = new LinkedHashMap<>();

        for (Nastop n : nastopi) {
            int i = n.zmaga() ? 0 : 1;
            if (n.ligaska()) {
                liga[i]++;
                if (Boolean.TRUE.equals(n.doma())) {
                    doma[i]++;
                } else if (Boolean.FALSE.equals(n.doma())) {
                    gosti[i]++;
                }
                if (n.pozicija() != null) {
                    poPoziciji.computeIfAbsent(n.pozicija(), k -> new int[2])[i]++;
                }
            } else {
                turnir[i]++;
                if (n.faza() != null) {
                    poFazi.computeIfAbsent(n.faza(), k -> new int[2])[i]++;
                }
            }
        }

        int[] dvojice = new int[2];
        for (TekmaSrecanja t : tekmaSrecanjaRepozitorij.najdiDvojiceZaIgralca(idIgralec)) {
            boolean jazDomaci = jeNaStrani(t, idIgralec, true);
            boolean zmaga = (t.getZmagovalecStran() == StranEkipe.DOMACI) == jazDomaci;
            dvojice[zmaga ? 0 : 1]++;
        }

        return new ProfilZasebnoDto.PoTekmovanjih(
                Delez.iz("turnirji", turnir[0], turnir[1]),
                Delez.iz("lige", liga[0], liga[1]),
                Delez.iz("doma", doma[0], doma[1]),
                Delez.iz("v gosteh", gosti[0], gosti[1]),
                poPoziciji.entrySet().stream()
                        .sorted(Map.Entry.comparingByKey())
                        .map(e -> Delez.iz("pozicija " + e.getKey(), e.getValue()[0], e.getValue()[1]))
                        .toList(),
                poFazi.entrySet().stream()
                        .map(e -> Delez.iz(oznakaFaze(e.getKey()), e.getValue()[0], e.getValue()[1]))
                        .toList(),
                Delez.iz("dvojice", dvojice[0], dvojice[1]));
    }

    private static boolean jeNaStrani(TekmaSrecanja t, Long idIgralec, boolean domaca) {
        Igralec prvi = domaca ? t.getIgralecDomaci() : t.getIgralecGost();
        Igralec drugi = domaca ? t.getIgralecDomaci2() : t.getIgralecGost2();
        return (prvi != null && prvi.getId().equals(idIgralec))
                || (drugi != null && drugi.getId().equals(idIgralec));
    }

    private static String oznakaFaze(FazaTekme faza) {
        return switch (faza) {
            case SKUPINA -> "skupine";
            case GLAVNI -> "izločilni del";
            case TOLAZILNI -> "tolažilni del";
        };
    }

    private static int odstotek(int del, int celota) {
        return celota == 0 ? 0 : Math.round(del * 100f / celota);
    }

    private Igralec najdiIgralca(Long id) {
        return igralecRepozitorij.najdiZVsem(id)
                .orElseThrow(() -> new NiNajdenoIzjema("Igralec z id " + id + " ne obstaja."));
    }

    /* Profil je pregled OSEBE: anonimiziran igralec (V83) ga nima. Njegove
       tekme ostanejo v tekmovanjih, zbrane po osebi pa ne. */
    private Igralec najdiJavnega(Long id) {
        Igralec igralec = najdiIgralca(id);
        if (igralec.isAnonimiziran()) {
            throw new NiNajdenoIzjema("Profil tega igralca ni javen.");
        }
        return igralec;
    }
}
