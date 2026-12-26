/* Izidi srecanj iz Stupe v ligo, ki se vodi v Turnirku (VodenoVTurnirku.Liga).

   Liga ima razpored, ekipe in termine iz Turnirka; od Stupe dobi samo, kar je bilo
   odigrano. Vsako srecanje se vpise PO ISTI POTI KOT ROCNI VNOS (kader, termin, postava,
   menjave, izidi - LigaStoritev in SrecanjeStoritev), zato veljajo vsa njegova pravila,
   in v SVOJI transakciji: srecanje, ki ga ni mogoce zapisati brez dvoma, se razveljavi in
   gre v porocilo, ostala pa se vpisejo.

   Pravila, ki varujejo ligo brez admina ob strani:
   - ze vpisano srecanje se NIKOLI ne spremeni; ce ga ima Stupa drugace, je to v porocilu,
   - srecanje, ki ga je kdo zacel vnasati rocno, ostane njegovo,
   - izid po vpisu mora biti enak izidu pri Stupi, sicer se vpis razveljavi,
   - oseba, ki je ni mogoce zanesljivo povezati z igralcem, ustavi srecanje.

   Rating se obracuna sproti, preracun za nazaj pa pozene klicatelj ENKRAT za vse lige
   (preracunOd v izidu; SrecanjeStoritev.vnesiRezultatPaketno). */
package si.turnirko.uvoz.stupa;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.function.Consumer;
import java.util.stream.Stream;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

import si.turnirko.dto.KaderVnos;
import si.turnirko.dto.NizVnos;
import si.turnirko.dto.PorociloSamodejnegaUvozaDto;
import si.turnirko.dto.PorociloUvozaDto;
import si.turnirko.dto.TerminiVnos;
import si.turnirko.dto.VnosRezultataSrecanja;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.izjeme.NeveljavenVnosIzjema;
import si.turnirko.izjeme.NiNajdenoIzjema;
import si.turnirko.modeli.Ekipa;
import si.turnirko.modeli.Igralec;
import si.turnirko.modeli.IzidTekme;
import si.turnirko.modeli.KaderEkipe;
import si.turnirko.modeli.Liga;
import si.turnirko.modeli.Srecanje;
import si.turnirko.modeli.StatusSrecanja;
import si.turnirko.modeli.StatusTekmeSrecanja;
import si.turnirko.modeli.StranEkipe;
import si.turnirko.modeli.TekmaSrecanja;
import si.turnirko.modeli.UvozZagon;
import si.turnirko.modeli.VirTekmovanja;
import si.turnirko.modeli.ZunanjaPovezava;
import si.turnirko.pomozno.OdtisOsebe;
import si.turnirko.repozitoriji.UvozZagonRepozitorij;
import si.turnirko.storitve.AnonimizacijaIgralcevStoritev;
import si.turnirko.storitve.LigaStoritev;
import si.turnirko.storitve.NiziPravila;
import si.turnirko.storitve.SrecanjeStoritev;
import si.turnirko.uvoz.UvozOblike;

@Service
class IzidiLigeStoritev {

    private static final Logger dnevnik = LoggerFactory.getLogger(IzidiLigeStoritev.class);
    private static final DateTimeFormatter DAN = DateTimeFormatter.ofPattern("d. M. yyyy");

    /* preracunOd: najzgodnejsi dan vpisanih srecanj; null, ce ni bilo vpisano nobeno. */
    record Izid(PorociloSamodejnegaUvozaDto.Liga porocilo, LocalDate preracunOd) {}

    /* Srecanje Turnirka, prebrano pred vpisi. */
    private record Nase(long id, String domaci, String gost, String opis, StatusSrecanja status,
                        LocalDateTime zacetek, int kolo, Integer izvirnoKolo, int dobljeneDomaci, int dobljeneGost) {
        LocalDate dan() {
            return zacetek == null ? null : zacetek.toLocalDate();
        }

        int prvotnoKolo() {
            return izvirnoKolo != null ? izvirnoKolo : kolo;
        }
    }

    private record Par(Nase nase, SrecanjeLigeStupe stupa) {
        LocalDate danPriStupi() {
            return stupa.zacetek() == null ? null : stupa.zacetek().toLocalDate();
        }
    }

    private record Vpis(PorociloSamodejnegaUvozaDto.Srecanje srecanje, List<String> opombe, LocalDate dan) {}

    private final RepozitorijiUvoza repo;
    private final LigaStoritev lige;
    private final SrecanjeStoritev srecanja;
    private final VarneOdlocitve varne;
    private final AnonimizacijaIgralcevStoritev anonimizacije;
    private final UvozZagonRepozitorij zagoni;
    private final TransactionTemplate transakcija;
    private final ObjectMapper json = new ObjectMapper();

    IzidiLigeStoritev(RepozitorijiUvoza repo, LigaStoritev lige, SrecanjeStoritev srecanja, VarneOdlocitve varne,
                      AnonimizacijaIgralcevStoritev anonimizacije, UvozZagonRepozitorij zagoni,
                      PlatformTransactionManager upravitelj) {
        this.repo = repo;
        this.lige = lige;
        this.srecanja = srecanja;
        this.varne = varne;
        this.anonimizacije = anonimizacije;
        this.zagoni = zagoni;
        this.transakcija = new TransactionTemplate(upravitelj);
    }

    /* primerjajOd: ze vpisana srecanja, starejsa od tega dne, se s Stupo ne primerjajo vec.
       predVpisom: poklican tik pred potrditvijo vsakega vpisa z dnem, od katerega bo treba
       rating preracunati (klicatelj si ga zapomni za primer, da se zagon prekine). */
    Izid prenesi(PosnetekDogodka p, VodenoVTurnirku.Liga zapis, boolean poskus, LocalDate danes,
                 LocalDate primerjajOd, String izvedel, Consumer<LocalDate> predVpisom) {
        List<PorociloSamodejnegaUvozaDto.Srecanje> vpisana = new ArrayList<>();
        List<PorociloSamodejnegaUvozaDto.Caka> cakajo = new ArrayList<>();
        List<String> brezIzida = new ArrayList<>();
        List<String> razlike = new ArrayList<>();
        List<String> opombe = new ArrayList<>();
        LocalDate preracunOd = null;
        LocalDateTime zacetek = LocalDateTime.now();

        List<Nase> nasa;
        try {
            nasa = transakcija.execute(s -> nasaSrecanja(zapis));
        } catch (DomenskaIzjema | NiNajdenoIzjema e) {
            return new Izid(new PorociloSamodejnegaUvozaDto.Liga(zapis.dogodek(), zapis.liga(), zapis.ime(),
                    e.getMessage(), vpisana, cakajo, brezIzida, razlike, opombe), null);
        }
        List<SrecanjeLigeStupe> izStupe = SrecanjeLigeStupe.beri(p);
        long koncnica = izStupe.stream().filter(s -> !s.redniDel() && s.odigrano()).count();
        if (koncnica > 0) {
            opombe.add("Pri Stupi so odigrana srečanja končnice (" + koncnica + "); teh samodejni uvoz ne vpisuje.");
        }
        List<SrecanjeLigeStupe> redna = izStupe.stream().filter(SrecanjeLigeStupe::redniDel).toList();
        List<Par> pari = spari(nasa, redna, zapis, cakajo, razlike);

        List<String> imena = redna.stream().flatMap(s -> s.podtekme().stream())
                .flatMap(t -> Stream.concat(t.domaci().osebe().stream(), t.gost().osebe().stream()))
                .map(IdentitetaStupe.Oseba::polnoIme).filter(Objects::nonNull).distinct().toList();
        Map<Long, IdentitetaStupe.Oseba> znane = ZnaneOsebeStupe.izSkupin(p);

        for (Par par : pari.stream().sorted(Comparator.comparing(Par::stupa, SrecanjeLigeStupe.PO_CASU)).toList()) {
            Nase n = par.nase();
            if (n.status() == StatusSrecanja.KONCANO) {
                if (n.zacetek() == null || !n.zacetek().toLocalDate().isBefore(primerjajOd)) {
                    transakcija.executeWithoutResult(s -> primerjaj(par, razlike));
                }
                continue;
            }
            if (n.status() != StatusSrecanja.RAZPORED) {
                cakajo.add(new PorociloSamodejnegaUvozaDto.Caka(n.opis(),
                        "v Turnirku je vnos že začet, zato ga samodejni uvoz ne spreminja"));
                continue;
            }
            try {
                Vpis v = transakcija.execute(s -> {
                    Vpis vpis = vpisi(par, zapis, imena, znane, danVpisa(par, nasa, pari, danes));
                    if (poskus) {
                        s.setRollbackOnly();
                    } else {
                        predVpisom.accept(vpis.dan()); // sele tu: razveljavljen vpis preracuna ne potrebuje
                    }
                    return vpis;
                });
                vpisana.add(v.srecanje());
                opombe.addAll(v.opombe());
                preracunOd = preracunOd == null || v.dan().isBefore(preracunOd) ? v.dan() : preracunOd;
            } catch (DomenskaIzjema | NeveljavenVnosIzjema | NiNajdenoIzjema e) {
                cakajo.add(new PorociloSamodejnegaUvozaDto.Caka(n.opis(), e.getMessage()));
            } catch (RuntimeException e) {
                dnevnik.error("Izida srecanja {} ({}) iz Stupe ni bilo mogoce vpisati", n.id(), n.opis(), e);
                cakajo.add(new PorociloSamodejnegaUvozaDto.Caka(n.opis(),
                        "nepričakovana napaka: " + e.getClass().getSimpleName()));
            }
        }

        Set<Long> zIzidom = new HashSet<>();
        pari.forEach(x -> zIzidom.add(x.nase().id()));
        for (Nase n : nasa) {
            if (n.status() != StatusSrecanja.KONCANO && !zIzidom.contains(n.id())
                    && n.zacetek() != null && n.zacetek().toLocalDate().isBefore(danes)) {
                brezIzida.add(n.opis() + " (" + n.zacetek().format(DAN) + ")");
            }
        }
        if (!poskus && !vpisana.isEmpty()) {
            zabelezi(p, zapis, vpisana, opombe, zacetek, izvedel);
        }
        return new Izid(new PorociloSamodejnegaUvozaDto.Liga(zapis.dogodek(), zapis.liga(), zapis.ime(), null,
                List.copyOf(vpisana), List.copyOf(cakajo), List.copyOf(brezIzida), List.copyOf(razlike),
                List.copyOf(opombe)), preracunOd);
    }

    // ---------- Branje in ujemanje srecanj ----------

    /* Srecanja lige; ime lige mora biti tisto iz zapisa - id lige je id iz baze in bi v
       drugi bazi (test, obnovljena kopija) lahko pomenil drugo ligo. */
    private List<Nase> nasaSrecanja(VodenoVTurnirku.Liga zapis) {
        Liga liga = repo.lige().findById(zapis.liga())
                .orElseThrow(() -> new DomenskaIzjema("Lige " + zapis.liga() + " v Turnirku ni."));
        if (!VodenoVTurnirku.kljuc(liga.getIme()).equals(VodenoVTurnirku.kljuc(zapis.ime()))) {
            throw new DomenskaIzjema("Liga " + zapis.liga() + " je v Turnirku »" + liga.getIme()
                    + "«, pričakovana pa je »" + zapis.ime() + "«.");
        }
        if (liga.jeUvozena()) {
            throw new DomenskaIzjema("Liga je v Turnirku uvožena iz drugega vira, zato je samo za branje.");
        }
        return repo.srecanja().najdiRednaZaLigo(liga.getId()).stream()
                .map(s -> new Nase(s.getId(), kljuc(s.getEkipaDomaci()), kljuc(s.getEkipaGost()),
                        s.getEkipaDomaci().prikazanoIme() + " : " + s.getEkipaGost().prikazanoIme(), s.getStatus(),
                        s.getPredvidenZacetek(), s.getKolo(), s.getIzvirnoKolo(), s.getDobljeneDomaci(),
                        s.getDobljeneGost()))
                .toList();
    }

    private static String kljuc(Ekipa e) {
        return VodenoVTurnirku.kljuc(e.prikazanoIme());
    }

    /* Vsakemu srecanju Turnirka odigrano srecanje Stupe istih ekip. Stupa ima isto srecanje
       vcasih zapisano veckrat (1. SNTL zenske: trikrat, odigrano je eno); dve odigrani sta
       dvom. Ekipi v obratnem redu veljata samo, kadar srecanja v pravem redu pri Stupi sploh
       ni - sicer bi izid prvega dela sezone pristal pri povratnem srecanju. */
    private static List<Par> spari(List<Nase> nasa, List<SrecanjeLigeStupe> stupa, VodenoVTurnirku.Liga zapis,
                                   List<PorociloSamodejnegaUvozaDto.Caka> cakajo, List<String> razlike) {
        Map<String, List<SrecanjeLigeStupe>> poEkipah = new HashMap<>();
        for (SrecanjeLigeStupe s : stupa) {
            poEkipah.computeIfAbsent(zapis.kljucEkipe(s.domaci()) + "|" + zapis.kljucEkipe(s.gost()),
                    k -> new ArrayList<>()).add(s);
        }
        Set<String> nasiPari = new HashSet<>();
        nasa.forEach(n -> nasiPari.add(n.domaci() + "|" + n.gost()));
        Set<Long> porabljena = new HashSet<>();
        List<Par> pari = new ArrayList<>();
        for (Nase n : nasa) {
            String naravnost = n.domaci() + "|" + n.gost();
            String obrnjeno = n.gost() + "|" + n.domaci();
            boolean obrni = !poEkipah.containsKey(naravnost) && !nasiPari.contains(obrnjeno);
            List<SrecanjeLigeStupe> odigrana = poEkipah.getOrDefault(obrni ? obrnjeno : naravnost, List.of()).stream()
                    .filter(SrecanjeLigeStupe::odigrano).toList();
            odigrana.forEach(s -> porabljena.add(s.id()));
            if (odigrana.size() == 1) {
                pari.add(new Par(n, obrni ? odigrana.get(0).obrnjeno() : odigrana.get(0)));
            } else if (odigrana.size() > 1 && n.status() != StatusSrecanja.KONCANO) {
                cakajo.add(new PorociloSamodejnegaUvozaDto.Caka(n.opis(),
                        "pri Stupi je za isto srečanje več izidov (" + odigrana.size() + ")"));
            } else if (odigrana.size() > 1) {
                // odvecni izid je lahko povratno srecanje, vpisano z napacno domaco ekipo
                razlike.add(n.opis() + ": pri Stupi je za to srečanje več izidov (" + odigrana.size()
                        + "); morda je med njimi povratno srečanje.");
            }
        }
        for (SrecanjeLigeStupe s : stupa) {
            if (s.odigrano() && !porabljena.contains(s.id())) {
                cakajo.add(new PorociloSamodejnegaUvozaDto.Caka(s.domaci() + " : " + s.gost(),
                        "tega srečanja v razporedu lige v Turnirku ni (ime ekipe ali domača ekipa se razlikuje)"));
            }
        }
        return pari;
    }

    // ---------- Vpis enega srecanja (v tekoci transakciji) ----------

    private Vpis vpisi(Par par, VodenoVTurnirku.Liga zapis, List<String> imena,
                       Map<Long, IdentitetaStupe.Oseba> znane, LocalDate dan) {
        SrecanjeLigeStupe st = par.stupa();
        Srecanje s = repo.srecanja().najdiPodrobno(par.nase().id())
                .orElseThrow(() -> new DomenskaIzjema("srečanja v Turnirku ni več"));
        if (s.getStatus() != StatusSrecanja.RAZPORED) {
            throw new DomenskaIzjema("v Turnirku je vnos že začet");
        }
        List<String> opombe = new ArrayList<>();
        LocalDate priStupi = par.danPriStupi();
        if (priStupi != null && !priStupi.equals(par.nase().dan())) {
            opombe.add(par.nase().opis() + ": termin v Turnirku "
                    + (par.nase().dan() == null ? "ni bil vpisan" : "je bil " + par.nase().dan().format(DAN))
                    + ", pri Stupi " + priStupi.format(DAN) + "; vpisano je na dan " + dan.format(DAN) + ".");
        }
        if (!dan.equals(par.nase().dan())) {
            LocalTime ura = st.zacetek().toLocalTime().equals(LocalTime.MIDNIGHT) && s.getPredvidenZacetek() != null
                    ? s.getPredvidenZacetek().toLocalTime() : st.zacetek().toLocalTime();
            lige.nastaviTermine(zapis.liga(), new TerminiVnos(List.of(),
                    List.of(new TerminiVnos.TerminSrecanja(s.getId(), dan.atTime(ura))), null));
        }

        PorociloUvoza r = new PorociloUvoza();
        Map<Long, IdentitetaStupe.Odlocitev> odlocitve = new HashMap<>();
        IdentitetaStupe identiteta = new IdentitetaStupe(IdentitetaStupe.Nacin.STROGO, odlocitve, repo.igralci(),
                repo.klubi(), repo.prijave(), repo.kadri(), repo.povezave(), r);
        identiteta.upostevajZnaneOsebe(znane);
        identiteta.upostevajAnonimizacije(anonimizacije);
        identiteta.najaviImena(imena);
        Osebe osebe = new Osebe(identiteta, odlocitve, znane, r, dan);

        int zaZmago = s.pravila().steviloNizov() / 2 + 1;
        List<NacrtZapisnika.Igra> igre = new ArrayList<>();
        for (SrecanjeLigeStupe.Podtekma t : st.podtekme().stream().filter(SrecanjeLigeStupe.Podtekma::odigrana).toList()) {
            igre.add(new NacrtZapisnika.Igra(t.zaporedje(),
                    osebe.igralci(t.domaci(), s.getEkipaDomaci()), osebe.igralci(t.gost(), s.getEkipaGost()),
                    izid(t, zaZmago, par.nase().opis(), opombe)));
        }
        osebe.preveri();
        for (SrecanjeLigeStupe.Podtekma t : st.podtekme().stream().filter(x -> !x.odigrana()).toList()) {
            int naStran = t.dvojice() ? 2 : 1;
            List<Long> domaci = osebe.znani(t.domaci(), s.getEkipaDomaci());
            List<Long> gost = osebe.znani(t.gost(), s.getEkipaGost());
            if (domaci.size() == naStran && gost.size() == naStran) {
                igre.add(new NacrtZapisnika.Igra(t.zaporedje(), domaci, gost, null));
            }
        }
        NacrtZapisnika nacrt = NacrtZapisnika.sestavi(s.pravila().format(), igre);

        dopolniKader(s.getEkipaDomaci(), nacrt, StranEkipe.DOMACI);
        dopolniKader(s.getEkipaGost(), nacrt, StranEkipe.GOST);
        srecanja.nastaviPostavo(s.getId(), nacrt.postava());
        Map<Integer, Long> tekme = new HashMap<>();
        repo.tekmeSrecanj().najdiZaSrecanje(s.getId()).forEach(t -> tekme.put(t.getZaporedje(), t.getId()));
        // menjave pred prvim izidom: ko je srecanje odloceno, jih ni vec mogoce vpisati
        for (NacrtZapisnika.Vnos v : nacrt.vnosi()) {
            if (v.menjava() != null) {
                srecanja.zamenjajIgralce(tekme.get(v.zaporedje()), v.menjava());
            }
        }
        for (NacrtZapisnika.Vnos v : nacrt.vnosi()) {
            srecanja.vnesiRezultatPaketno(tekme.get(v.zaporedje()), v.izid());
        }

        repo.em().flush();
        repo.em().clear();
        Srecanje po = repo.srecanja().najdiPodrobno(s.getId()).orElseThrow();
        String izid = po.getDobljeneDomaci() + " : " + po.getDobljeneGost();
        if (po.getStatus() != StatusSrecanja.KONCANO || po.getDobljeneDomaci() != st.dobljeneDomaci()
                || po.getDobljeneGost() != st.dobljeneGost()) {
            throw new DomenskaIzjema("po vpisu je izid " + izid + ", pri Stupi pa " + st.dobljeneDomaci() + " : "
                    + st.dobljeneGost());
        }
        List<String> novi = new ArrayList<>();
        for (PorociloUvozaDto.NovIgralec n : r.vDto().noviIgralci()) {
            novi.add(n.ime() + " " + n.priimek() + (n.zanesljivo() ? "" : " (preveri, kaj je ime in kaj priimek)"));
        }
        return new Vpis(new PorociloSamodejnegaUvozaDto.Srecanje(s.getId(), par.nase().opis(), izid,
                po.getPredvidenZacetek(), novi), opombe, dan);
    }

    /* Dan, na katerega se srecanje vpise: dan pri Stupi, ce je ze mimo; dan v prihodnosti
       pomeni, da so odigrali pred terminom in ga pri viru niso popravili - takrat ostane
       termin Turnirka. Ostane tudi, kadar je srecanje prestavljeno samo v Turnirku: napacen
       dan bi bil na strani lige, rating pa bi tekme uvrstil mesece prezgodaj. */
    private static LocalDate danVpisa(Par par, List<Nase> nasa, List<Par> pari, LocalDate danes) {
        LocalDate priStupi = par.danPriStupi();
        LocalDate nas = par.nase().dan();
        if (priStupi != null && !priStupi.isAfter(danes)) {
            return nas != null && !nas.isAfter(danes) && prestavljenoSamoPriNas(par, nasa, pari) ? nas : priStupi;
        }
        if (nas == null || nas.isAfter(danes)) {
            throw new DomenskaIzjema("dan srečanja ni znan (pri Stupi je izid, datum pa manjka ali je v prihodnosti)");
        }
        return nas;
    }

    /* Pri Stupi je srecanje ostalo na dnevu, ko je igralo se kaksno iz istega kola, nas dan pa
       ni obicajni dan kola. Dneve kola povedo druga srecanja PRI STUPI: termini v Turnirku so
       lahko prestavljeni za vec srecanj ali celo kolo hkrati. Kjer je popravljen dan pri Stupi,
       je ta med drugimi osamljen in velja. Dokler ni pri Stupi iz kola nobenega drugega izida,
       povedo dneve kola nasi termini. */
    private static boolean prestavljenoSamoPriNas(Par par, List<Nase> nasa, List<Par> pari) {
        Nase n = par.nase();
        List<LocalDate> dnevi = pari.stream()
                .filter(x -> x.nase().id() != n.id() && x.nase().prvotnoKolo() == n.prvotnoKolo())
                .map(Par::danPriStupi).filter(Objects::nonNull).toList();
        if (dnevi.isEmpty()) {
            dnevi = nasa.stream()
                    .filter(x -> x.id() != n.id() && x.izvirnoKolo() == null && x.kolo() == n.prvotnoKolo())
                    .map(Nase::dan).filter(Objects::nonNull).toList();
        }
        Map<LocalDate, Integer> koliko = new HashMap<>();
        dnevi.forEach(d -> koliko.merge(d, 1, Integer::sum));
        int najvec = koliko.values().stream().mapToInt(Integer::intValue).max().orElse(0);
        return koliko.containsKey(par.danPriStupi()) && koliko.getOrDefault(n.dan(), 0) < najvec;
    }

    private void dopolniKader(Ekipa ekipa, NacrtZapisnika nacrt, StranEkipe stran) {
        Set<Long> igralci = new HashSet<>();
        nacrt.postava().mesta().stream().filter(m -> m.stran() == stran).forEach(m -> igralci.add(m.idIgralec()));
        nacrt.vnosi().stream().filter(v -> v.menjava() != null)
                .forEach(v -> igralci.add(stran == StranEkipe.DOMACI ? v.menjava().idDomaci() : v.menjava().idGost()));
        for (Long id : igralci) {
            if (!repo.kadri().existsByEkipaIdAndIgralecId(ekipa.getId(), id)) {
                lige.dodajVKader(ekipa.getId(), new KaderVnos(id, null));
            }
        }
    }

    /* Izid podtekme za rocno pot vnosa. Kar pri Stupi ni nedvoumno, ustavi srecanje. */
    private static VnosRezultataSrecanja izid(SrecanjeLigeStupe.Podtekma t, int zaZmago, String srecanje,
                                              List<String> opombe) {
        int d = t.domaci().nizi();
        int g = t.gost().nizi();
        if (t.brezBoja()) {
            if (t.zmagovalec() == 0 && d == g) {
                throw new DomenskaIzjema(t.zaporedje() + ". tekma je pri Stupi brez boja, zmagovalca pa nima");
            }
            boolean domaci = t.zmagovalec() == 0 ? d > g : t.zmagovalec() == 1;
            return new VnosRezultataSrecanja(IzidTekme.BREZ_BOJA, null, null,
                    domaci ? StranEkipe.DOMACI : StranEkipe.GOST, null);
        }
        if (Math.max(d, g) != zaZmago || Math.min(d, g) >= zaZmago) {
            throw new DomenskaIzjema(t.zaporedje() + ". tekma ima pri Stupi izid " + d + " : " + g
                    + (d == g ? " (zapisan je samo zmagovalec)" : ", torej ni odigrana do konca"));
        }
        if (t.zmagovalec() != 0 && (t.zmagovalec() == 1) != (d > g)) {
            throw new DomenskaIzjema(t.zaporedje() + ". tekma: zmagovalec pri Stupi se ne ujema z nizi "
                    + d + " : " + g);
        }
        List<NizVnos> nizi = new ArrayList<>();
        for (int i = 0; i < Math.min(t.domaci().tocke().size(), t.gost().tocke().size()); i++) {
            int a = t.domaci().tocke().get(i);
            int b = t.gost().tocke().get(i);
            if (a != 0 || b != 0) {
                nizi.add(new NizVnos(a, b));
            }
        }
        if (!nizi.isEmpty()) {
            try {
                NiziPravila.preveri(nizi, d, g, zaZmago);
            } catch (NeveljavenVnosIzjema e) {
                opombe.add(srecanje + ", " + t.zaporedje() + ". tekma: točke nizov pri Stupi niso veljavne, "
                        + "vpisan je samo izid v nizih.");
                nizi = List.of();
            }
        }
        return new VnosRezultataSrecanja(IzidTekme.IGRANO, d, g, null, nizi.isEmpty() ? null : nizi);
    }

    /* Osebe enega srecanja. Lestev za ligo je krajsa od uvoza turnirja, ker ima oseba tu se
       en podatek: ekipo. Isto ime v kadru iste ekipe je dovolj, dokler mu spol, licenca ali
       datum rojstva ne nasprotuje. */
    private final class Osebe {
        private final IdentitetaStupe identiteta;
        private final Map<Long, IdentitetaStupe.Odlocitev> odlocitve;
        private final Map<Long, IdentitetaStupe.Oseba> znane;
        private final PorociloUvoza r;
        private final LocalDate dan;
        private final Map<Long, List<Igralec>> kadri = new HashMap<>();
        private final Map<Long, Long> povezani = new HashMap<>();

        Osebe(IdentitetaStupe identiteta, Map<Long, IdentitetaStupe.Odlocitev> odlocitve,
              Map<Long, IdentitetaStupe.Oseba> znane, PorociloUvoza r, LocalDate dan) {
            this.identiteta = identiteta;
            this.odlocitve = odlocitve;
            this.znane = znane;
            this.r = r;
            this.dan = dan;
        }

        /* Igralci odigrane tekme; neznana oseba sme postati nov igralec. */
        List<Long> igralci(SrecanjeLigeStupe.Stran stran, Ekipa ekipa) {
            List<Long> idji = new ArrayList<>();
            for (IdentitetaStupe.Oseba oseba : stran.osebe()) {
                Long id = povezani.get(oseba.id());
                if (id == null) {
                    IdentitetaStupe.Oseba o = dopolnjena(oseba);
                    obstojeci(o, ekipa).ifPresent(i -> odlocitve.put(o.id(), IdentitetaStupe.Odlocitev.povezi(i)));
                    int prejNovih = r.stevec("novih igralcev");
                    Igralec i = identiteta.igralec(o, dan);
                    if (i == null) {
                        continue; // razlog je odlocitev v porocilu - preveri() jo vrne kot napako
                    }
                    if (r.stevec("novih igralcev") > prejNovih && i.getKlub() == null) {
                        // podtekma lige kluba osebe nima, klub nove osebe je klub ekipe
                        i.setKlub(ekipa.getKlub());
                        repo.igralci().save(i);
                    }
                    id = i.getId();
                    povezani.put(oseba.id(), id);
                }
                idji.add(id);
            }
            return idji;
        }

        /* Igralci neodigrane tekme: odlocajo samo o postavi, zato zaradi njih ne nastane
           nihce in srecanje se zaradi njih ne ustavi. */
        List<Long> znani(SrecanjeLigeStupe.Stran stran, Ekipa ekipa) {
            List<Long> idji = new ArrayList<>();
            for (IdentitetaStupe.Oseba oseba : stran.osebe()) {
                Long id = povezani.get(oseba.id());
                if (id == null) {
                    id = obstojeci(dopolnjena(oseba), ekipa).orElse(null);
                }
                if (id != null) {
                    idji.add(id);
                }
            }
            return idji;
        }

        void preveri() {
            PorociloUvozaDto porocilo = r.vDto();
            if (!porocilo.odlocitve().isEmpty()) {
                PorociloUvozaDto.Odlocitev o = porocilo.odlocitve().get(0);
                throw new DomenskaIzjema("igralca " + (o.ime() == null ? "brez imena" : o.ime())
                        + " ni mogoče zanesljivo povezati s šifrantom: " + o.razlog()
                        + (porocilo.odlocitve().size() > 1 ? " (in še " + (porocilo.odlocitve().size() - 1) + ")" : ""));
            }
            if (!porocilo.napake().isEmpty()) {
                throw new DomenskaIzjema(porocilo.napake().get(0).vrsta());
            }
        }

        private IdentitetaStupe.Oseba dopolnjena(IdentitetaStupe.Oseba o) {
            IdentitetaStupe.Oseba z = znane.get(o.id());
            return z == null ? o : new IdentitetaStupe.Oseba(o.id(),
                    IdentitetaStupe.besed(o.polnoIme()) >= 2 || z.polnoIme() == null ? o.polnoIme() : z.polnoIme(),
                    o.rojstvo() != null ? o.rojstvo() : z.rojstvo(), o.spol() != null ? o.spol() : z.spol(),
                    o.licenca() != null ? o.licenca() : z.licenca(), o.drzava() != null ? o.drzava() : z.drzava(),
                    o.klub());
        }

        private Optional<Long> obstojeci(IdentitetaStupe.Oseba o, Ekipa ekipa) {
            Optional<Long> povezan = PovezaveStupe.lokalni(repo.povezave(), ZunanjaPovezava.Vrsta.IGRALEC, o.id());
            if (povezan.isPresent()) {
                return povezan;
            }
            if (o.polnoIme() == null || varne.mozneAnonimizacije(o)) {
                return Optional.empty();
            }
            String kljuc = OdtisOsebe.kljucImena(o.polnoIme());
            List<Igralec> vKadru = kadri.computeIfAbsent(ekipa.getId(), id -> repo.kadri().najdiZaEkipo(id).stream()
                            .map(KaderEkipe::getIgralec).toList()).stream()
                    .filter(i -> !i.isAnonimiziran() && OdtisOsebe.kljucImena(i.polnoIme()).equals(kljuc))
                    .toList();
            if (IdentitetaStupe.besed(o.polnoIme()) >= 2 && vKadru.size() == 1 && neNasprotuje(vKadru.get(0), o)) {
                return Optional.of(vKadru.get(0).getId());
            }
            return varne.igralec(o).map(Igralec::getId);
        }

        private static boolean neNasprotuje(Igralec i, IdentitetaStupe.Oseba o) {
            return (o.spol() == null || o.spol() == i.getSpol()) && VarneOdlocitve.licenciNistaRazlicni(i, o)
                    && (o.rojstvo() == null || VarneOdlocitve.rojstvoNeNasprotuje(i, o.rojstvo()));
        }
    }

    // ---------- Primerjava ze vpisanega srecanja ----------

    /* Ze vpisano srecanje, ki ga ima Stupa drugace: popravek pri viru ali tipkarska napaka
       pri vnosu. Samo javi - kaj drzi, odloci admin. */
    private void primerjaj(Par par, List<String> razlike) {
        Nase n = par.nase();
        SrecanjeLigeStupe st = par.stupa();
        List<String> r = new ArrayList<>();
        if (n.dobljeneDomaci() != st.dobljeneDomaci() || n.dobljeneGost() != st.dobljeneGost()) {
            r.add("izid " + n.dobljeneDomaci() + " : " + n.dobljeneGost() + ", pri Stupi " + st.dobljeneDomaci()
                    + " : " + st.dobljeneGost());
        }
        Map<Integer, SrecanjeLigeStupe.Podtekma> poZaporedju = new HashMap<>();
        st.podtekme().forEach(t -> poZaporedju.put(t.zaporedje(), t));
        for (TekmaSrecanja t : repo.tekmeSrecanj().najdiZaSrecanje(n.id())) {
            SrecanjeLigeStupe.Podtekma x = poZaporedju.get(t.getZaporedje());
            boolean odigrana = t.getStatus() == StatusTekmeSrecanja.KONCANA;
            if (x == null || x.odigrana() != odigrana) {
                if (odigrana || x != null && x.odigrana()) {
                    r.add(t.getZaporedje() + ". tekma je odigrana samo " + (odigrana ? "v Turnirku" : "pri Stupi"));
                }
                continue;
            }
            if (!odigrana) {
                continue;
            }
            // pri srecanju brez boja vira ne primerjamo po nizih: Stupa jih ne pripise vedno
            if (!x.brezBoja() && t.getIzidTip() == IzidTekme.IGRANO
                    && (t.getDobljeniNiziDomaci() != x.domaci().nizi() || t.getDobljeniNiziGost() != x.gost().nizi())) {
                r.add(t.getZaporedje() + ". tekma " + t.getDobljeniNiziDomaci() + " : " + t.getDobljeniNiziGost()
                        + ", pri Stupi " + x.domaci().nizi() + " : " + x.gost().nizi());
            }
            drugIgralec(x.domaci(), t.getIgralecDomaci(), t.getIgralecDomaci2())
                    .or(() -> drugIgralec(x.gost(), t.getIgralecGost(), t.getIgralecGost2()))
                    .ifPresent(ime -> r.add(t.getZaporedje() + ". tekmo je po Stupi igral(a) " + ime));
        }
        if (!r.isEmpty()) {
            razlike.add(n.opis() + ": " + String.join("; ", r));
        }
    }

    /* Oseba Stupe, ki je povezana z drugim igralcem, kot je v zapisniku. */
    private Optional<String> drugIgralec(SrecanjeLigeStupe.Stran stran, Igralec prvi, Igralec drugi) {
        for (IdentitetaStupe.Oseba o : stran.osebe()) {
            Optional<Long> povezan = PovezaveStupe.lokalni(repo.povezave(), ZunanjaPovezava.Vrsta.IGRALEC, o.id());
            if (povezan.isPresent() && (prvi == null || !povezan.get().equals(prvi.getId()))
                    && (drugi == null || !povezan.get().equals(drugi.getId()))) {
                return Optional.of(repo.igralci().findById(povezan.get()).map(Igralec::polnoIme).orElse(o.polnoIme()));
            }
        }
        return Optional.empty();
    }

    // ---------- Dnevnik ----------

    /* Vrstica v dnevniku uvozov (stran /uvoz) za ligo, v katero je kaj prislo. */
    private void zabelezi(PosnetekDogodka p, VodenoVTurnirku.Liga zapis,
                          List<PorociloSamodejnegaUvozaDto.Srecanje> vpisana, List<String> opombe,
                          LocalDateTime zacetek, String izvedel) {
        Map<String, Object> povzetek = new LinkedHashMap<>();
        povzetek.put("stevci", Map.of("vpisanih srecanj", vpisana.size()));
        povzetek.put("opozorila", opombe);
        povzetek.put("preverbe", vpisana.stream().map(v -> v.ekipi() + "  " + v.izid()).toList());
        transakcija.executeWithoutResult(s -> {
            UvozZagon z = new UvozZagon(VirTekmovanja.STUPA, String.valueOf(zapis.dogodek()),
                    UvozOblike.prirezi(zapis.ime() + " - izidi", 200), p.zgostitev(), izvedel, zacetek);
            String besedilo;
            try {
                besedilo = json.writeValueAsString(povzetek);
            } catch (JsonProcessingException e) {
                besedilo = null;
            }
            z.zakljuci(UvozZagon.Izid.USPEH, besedilo);
            zagoni.save(z);
        });
    }
}
