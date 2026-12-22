/* Prepis izidov v Stupo (V85): turnir tece v Turnirku, uradni rezultati pa morajo biti
   v Stupi, kamor jih nekdo prepisuje rocno. Seznam mu pove, kaj se manjka; Turnirko v
   Stupo NE pise.

   Kljukica velja za izid, ne za tekmo: hrani se odtis vpisanega izida, zato se
   popravljena tekma sama vrne med nevpisane (glej StupaTekma). */
package si.turnirko.uvoz.stupa;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import com.fasterxml.jackson.databind.JsonNode;

import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import si.turnirko.dto.NizVnos;
import si.turnirko.dto.PrepisStupaDto;
import si.turnirko.dto.PrepisStupaDto.TekmaPrepisa;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.izjeme.NiNajdenoIzjema;
import si.turnirko.modeli.Dogodek;
import si.turnirko.modeli.FazaTekme;
import si.turnirko.modeli.IzidTekme;
import si.turnirko.modeli.Skupina;
import si.turnirko.modeli.StatusTekme;
import si.turnirko.modeli.StupaDogodek;
import si.turnirko.modeli.StupaPrijava;
import si.turnirko.modeli.StupaTekma;
import si.turnirko.modeli.StupaTurnir;
import si.turnirko.modeli.Tekma;
import si.turnirko.modeli.Turnir;
import si.turnirko.repozitoriji.StupaDogodekRepozitorij;
import si.turnirko.repozitoriji.StupaPrijavaRepozitorij;
import si.turnirko.repozitoriji.StupaTekmaRepozitorij;
import si.turnirko.repozitoriji.StupaTurnirRepozitorij;
import si.turnirko.storitve.LastnistvoStoritev;

@Service
public class PrepisStupaStoritev {

    private final StupaOdjemalec odjemalec;
    private final RepozitorijiUvoza repo;
    private final StupaTurnirRepozitorij stupaTurnirji;
    private final StupaDogodekRepozitorij stupaDogodki;
    private final StupaPrijavaRepozitorij stupaPrijave;
    private final StupaTekmaRepozitorij stupaTekme;
    private final LastnistvoStoritev lastnistvo;
    private final TransactionTemplate transakcija;

    public PrepisStupaStoritev(StupaOdjemalec odjemalec, RepozitorijiUvoza repo, StupaTurnirRepozitorij stupaTurnirji,
                               StupaDogodekRepozitorij stupaDogodki, StupaPrijavaRepozitorij stupaPrijave,
                               StupaTekmaRepozitorij stupaTekme, LastnistvoStoritev lastnistvo,
                               PlatformTransactionManager upravitelj) {
        this.odjemalec = odjemalec;
        this.repo = repo;
        this.stupaTurnirji = stupaTurnirji;
        this.stupaDogodki = stupaDogodki;
        this.stupaPrijave = stupaPrijave;
        this.stupaTekme = stupaTekme;
        this.lastnistvo = lastnistvo;
        this.transakcija = new TransactionTemplate(upravitelj);
    }

    @Transactional(readOnly = true)
    public PrepisStupaDto seznam(Long idTurnir) {
        lastnistvo.preveriTurnirPoId(idTurnir);
        return sestavi(idTurnir);
    }

    @Transactional(readOnly = true)
    public PrepisStupaDto.Povzetek povzetek(Long idTurnir) {
        lastnistvo.preveriTurnirPoId(idTurnir);
        if (!stupaTurnirji.existsById(idTurnir)) {
            return new PrepisStupaDto.Povzetek(false, 0);
        }
        return new PrepisStupaDto.Povzetek(true, (int) sestavi(idTurnir).kategorije().stream()
                .flatMap(k -> k.tekme().stream()).filter(t -> !t.vpisano()).count());
    }

    /* Kljukica na eni tekmi. Odtis je izid, ki ga je clovek pravkar prepisal: ce je
       bil medtem v Turnirku popravljen, se ne potrdi. */
    @Transactional
    public void oznaci(Long idTurnir, Long idTekme, PrepisStupaDto.Kljukica kljukica) {
        lastnistvo.preveriTurnirPoId(idTurnir);
        Tekma t = repo.tekme().findById(idTekme)
                .filter(x -> x.getDogodek().getTurnir().getId().equals(idTurnir)
                        && stupaDogodki.existsById(x.getDogodek().getId()))
                .orElseThrow(() -> new NiNajdenoIzjema("Tekme " + idTekme + " ni na seznamu za prepis."));
        if (!kljukica.vpisano()) {
            stupaTekme.findById(idTekme).ifPresent(StupaTekma::odznaci);
            return;
        }
        String odtis = zaPrepis(t) ? odtis(t, tocke(t.getDogodek().getId()).getOrDefault(idTekme, List.of())) : null;
        if (odtis == null || !odtis.equals(kljukica.odtis())) {
            throw new DomenskaIzjema("Izid te tekme se je medtem spremenil. Osveži seznam in ga preveri.");
        }
        povezava(idTekme).oznaciVpisano(odtis, LocalDateTime.now());
    }

    /* Izidi, prevzeti iz Stupe, so tam ze vpisani. Klice prenos zreba v svoji transakciji. */
    void oznaciVpisane(Collection<Long> idjiTekem) {
        for (Tekma t : repo.tekme().findAllById(idjiTekem)) {
            povezava(t.getId()).oznaciVpisano(
                    odtis(t, tocke(t.getDogodek().getId()).getOrDefault(t.getId(), List.of())), LocalDateTime.now());
        }
    }

    private StupaTekma povezava(Long idTekme) {
        return stupaTekme.findById(idTekme).orElseGet(() -> stupaTekme.save(new StupaTekma(idTekme, null)));
    }

    /* Primerja s trenutnim stanjem v Stupi: enake izide odkljuka, razlicne nasteje, kljukico
       pri njih pa umakne. Prenos tece PRED transakcijo - vir lahko odgovarja vec sekund. */
    public PrepisStupaDto.Preverba preveri(Long idTurnir) {
        lastnistvo.preveriTurnirPoId(idTurnir);
        StupaTurnir povezan = povezan(idTurnir);
        List<JsonNode> tekmeVira;
        try {
            tekmeVira = odjemalec.tekme(povezan.getIdDogodkaStupe());
        } catch (IOException e) {
            throw new DomenskaIzjema("Stupa ni dosegljiva: " + e.getMessage());
        }
        Map<Long, JsonNode> vir = tekmeVira.stream()
                .collect(Collectors.toMap(t -> t.path("id").asLong(), Function.identity(), (a, b) -> a));
        return transakcija.execute(s -> primerjaj(idTurnir, vir));
    }

    private PrepisStupaDto.Preverba primerjaj(Long idTurnir, Map<Long, JsonNode> vir) {
        List<PrepisStupaDto.Razlika> razlike = new ArrayList<>();
        int potrjenih = 0;
        for (Dogodek d : dogodki(idTurnir)) {
            Map<Long, StupaTekma> povezave = povezave(d.getId());
            Map<Long, Long> udelezenci = stupaPrijave.najdiZaDogodek(d.getId()).stream()
                    .collect(Collectors.toMap(StupaPrijava::getIdPrijava, StupaPrijava::getIdUdelezenca));
            Map<Long, List<NizVnos>> tocke = tocke(d.getId());
            List<Tekma> tekme = repo.tekme().najdiZaDogodek(d.getId());
            Function<Tekma, String> sklopi = sklopi(d, tekme);
            for (Tekma t : tekme) {
                StupaTekma s = povezave.get(t.getId());
                if (!zaPrepis(t) || s == null || s.getIdTekmeStupe() == null || !vir.containsKey(s.getIdTekmeStupe())) {
                    continue;
                }
                List<NizVnos> moje = tocke.getOrDefault(t.getId(), List.of());
                IzidStupe izid = IzidStupe.beri(vir.get(s.getIdTekmeStupe()), udelezenci.get(t.getPrijava1().getId()),
                        udelezenci.get(t.getPrijava2().getId()));
                String odtis = odtis(t, moje);
                if (izid != null && enak(t, moje, izid)) {
                    if (!odtis.equals(s.getVpisanIzid())) {
                        s.oznaciVpisano(odtis, LocalDateTime.now());
                        potrjenih++;
                    }
                } else if (izid != null || s.getVpisanIzid() != null) {
                    // v Stupi je drugace ali pa je kljukica ostala brez vpisa
                    s.odznaci();
                    razlike.add(new PrepisStupaDto.Razlika(t.getId(), d.getIme(), sklopi.apply(t),
                            t.getPrijava1().prikazanoIme(), t.getPrijava2().prikazanoIme(), opis(t, moje),
                            izid == null ? "brez izida" : izid.opis()));
                }
            }
        }
        repo.em().flush();
        return new PrepisStupaDto.Preverba(sestavi(idTurnir), potrjenih, razlike);
    }

    /* Tocke se primerjajo, kadar jih ima Turnirko: manjkajoce v Stupi so nepopoln prepis. */
    private static boolean enak(Tekma t, List<NizVnos> moje, IzidStupe izid) {
        if (izid.prviZmagal() != prviZmagal(t)) {
            return false;
        }
        boolean brezBoja = !t.getIzidTip().jeOdigrana();
        if (brezBoja || izid.brezBoja()) {
            return brezBoja == izid.brezBoja();
        }
        return izid.nizi1() == t.getDobljeniNizi1() && izid.nizi2() == t.getDobljeniNizi2()
                && (moje.isEmpty() || moje.equals(izid.tocke()));
    }

    private PrepisStupaDto sestavi(Long idTurnir) {
        StupaTurnir povezan = povezan(idTurnir);
        Turnir turnir = repo.turnirji().findById(idTurnir).orElseThrow();
        List<PrepisStupaDto.Kategorija> kategorije = new ArrayList<>();
        for (Dogodek d : dogodki(idTurnir)) {
            Map<Long, StupaTekma> povezave = povezave(d.getId());
            Map<Long, List<NizVnos>> tocke = tocke(d.getId());
            List<Tekma> tekme = repo.tekme().najdiZaDogodek(d.getId());
            Function<Tekma, String> sklopi = sklopi(d, tekme);
            List<TekmaPrepisa> vrstice = tekme.stream().filter(PrepisStupaStoritev::zaPrepis)
                    .sorted(Comparator.comparing((Tekma t) -> t.getFaza() != FazaTekme.SKUPINA)
                            .thenComparingInt(t -> t.getFaza() == FazaTekme.SKUPINA ? 0 : t.getKolo())
                            .thenComparingInt(Tekma::getPozicija))
                    .map(t -> {
                        List<NizVnos> moje = tocke.getOrDefault(t.getId(), List.of());
                        String odtis = odtis(t, moje);
                        StupaTekma s = povezave.get(t.getId());
                        String vpisan = s == null ? null : s.getVpisanIzid();
                        boolean vpisano = odtis.equals(vpisan);
                        return new TekmaPrepisa(t.getId(), sklopi.apply(t), t.getKolo(),
                                t.getPrijava1().prikazanoIme(), t.getPrijava2().prikazanoIme(), prviZmagal(t) ? 1 : 2,
                                t.getIzidTip(), t.getDobljeniNizi1(), t.getDobljeniNizi2(), moje, odtis, vpisano,
                                vpisano ? s.getVpisanoOb() : null, vpisan != null && !vpisano);
                    }).toList();
            kategorije.add(new PrepisStupaDto.Kategorija(d.getId(), d.getIme(), vrstice));
        }
        return new PrepisStupaDto(idTurnir, turnir.getIme(), povezan.getIdDogodkaStupe(), povezan.getIme(), kategorije);
    }

    private StupaTurnir povezan(Long idTurnir) {
        return stupaTurnirji.findById(idTurnir)
                .orElseThrow(() -> new NiNajdenoIzjema("Turnir ni povezan s Stupo."));
    }

    private List<Dogodek> dogodki(Long idTurnir) {
        List<Long> povezani = stupaDogodki.najdiZaTurnir(idTurnir).stream().map(StupaDogodek::getIdDogodek).toList();
        return repo.dogodki().findByTurnirIdOrderByIdAsc(idTurnir).stream()
                .filter(d -> povezani.contains(d.getId())).toList();
    }

    private Map<Long, StupaTekma> povezave(Long idDogodek) {
        return stupaTekme.najdiZaDogodek(idDogodek).stream().collect(Collectors.toMap(StupaTekma::getIdTekma, x -> x));
    }

    /* Proste tekme in dvoboji, preneseni v finalno skupino, v Stupi niso za vpis. */
    private static boolean zaPrepis(Tekma t) {
        return t.getStatus() == StatusTekme.KONCANA && t.getIzidTip() != IzidTekme.PROSTO && !t.jePrenesena()
                && t.getPrijava1() != null && t.getPrijava2() != null && t.getZmagovalec() != null;
    }

    private Map<Long, List<NizVnos>> tocke(Long idDogodek) {
        Map<Long, List<NizVnos>> r = new HashMap<>();
        for (Object[] n : repo.nizi().tockeZaDogodek(idDogodek)) {
            r.computeIfAbsent((Long) n[0], k -> new ArrayList<>())
                    .add(new NizVnos(((Number) n[2]).intValue(), ((Number) n[3]).intValue()));
        }
        return r;
    }

    private static boolean prviZmagal(Tekma t) {
        return t.getZmagovalec().getId().equals(t.getPrijava1().getId());
    }

    private static String zapis(List<NizVnos> tocke, String locilo) {
        return tocke.stream().map(n -> n.tocke1() + ":" + n.tocke2()).collect(Collectors.joining(locilo));
    }

    static String odtis(Tekma t, List<NizVnos> tocke) {
        return t.getIzidTip() + "|" + (prviZmagal(t) ? 1 : 2) + "|" + t.getDobljeniNizi1() + ":" + t.getDobljeniNizi2()
                + "|" + zapis(tocke, ",");
    }

    private static String opis(Tekma t, List<NizVnos> tocke) {
        if (!t.getIzidTip().jeOdigrana()) {
            return "brez boja, zmaga " + (prviZmagal(t) ? "prvega" : "drugega");
        }
        return t.getDobljeniNizi1() + ":" + t.getDobljeniNizi2() + (tocke.isEmpty() ? "" : " (" + zapis(tocke, ", ") + ")");
    }

    /* Ime dela tekmovanja, v katerem tekma stoji - tako jo je v Stupi treba poiskati. */
    private Function<Tekma, String> sklopi(Dogodek d, List<Tekma> tekme) {
        Map<Long, String> skupine = repo.skupine().findByDogodekIdOrderByOznakaAsc(d.getId()).stream()
                .collect(Collectors.toMap(Skupina::getId,
                        s -> s.getIme() != null ? s.getIme() : "Skupina " + s.getOznaka()));
        int kol = tekme.stream().filter(t -> t.getFaza() == FazaTekme.GLAVNI).mapToInt(Tekma::getKolo).max().orElse(0);
        return t -> switch (t.getFaza()) {
            case SKUPINA -> t.getIdSkupina() == null ? t.getKolo() + ". kolo" : skupine.get(t.getIdSkupina());
            case TOLAZILNI -> "Za 3. mesto";
            default -> switch (kol - t.getKolo()) {
                case 0 -> "Finale";
                case 1 -> "Polfinale";
                case 2 -> "Četrtfinale";
                default -> "1/" + (1 << (kol - t.getKolo())) + " finala";
            };
        };
    }
}
