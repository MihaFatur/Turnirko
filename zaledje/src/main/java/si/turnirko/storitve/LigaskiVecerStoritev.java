/* Ligaski vecer (V91; docs/NACRT-LIGA-TABLICE.md, pravila v docs/pravila/lige.md, »Vodenje s
   tablicami«): organizator v dvorani odpre vecer, razdeli srecanja ene ali vec svojih lig na
   pare miz, poveze tablice in med vecerom odgovarja na klice.

   Vecer pozna samo razpored. Izidi, postave in lestvica so stvar srecanja: brisanje ali
   zakljucek vecera jih ne spremeni. Srecanje je hkrati v kvecjemu enem odprtem veceru -
   sicer bi ga dve tablici vpisovali vsaka zase.

   Pravica: vecer ureja, kdor ga je odprl (in njegov klub, admin); srecanje vanj doda samo,
   kdor sme urejati njegovo ligo. */
package si.turnirko.storitve;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import si.turnirko.dto.NapravaDto;
import si.turnirko.dto.VecerDto;
import si.turnirko.dto.VecerVnosi;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.izjeme.NeveljavenVnosIzjema;
import si.turnirko.izjeme.NiNajdenoIzjema;
import si.turnirko.izjeme.PrepovedanoIzjema;
import si.turnirko.modeli.Liga;
import si.turnirko.modeli.LigaskiVecer;
import si.turnirko.modeli.NacinTablic;
import si.turnirko.modeli.NapravaMize;
import si.turnirko.modeli.Srecanje;
import si.turnirko.modeli.SrecanjeVecera;
import si.turnirko.modeli.StatusSrecanja;
import si.turnirko.modeli.StatusTekmovanja;
import si.turnirko.modeli.StranEkipe;
import si.turnirko.modeli.Uporabnik;
import si.turnirko.modeli.Vloga;
import si.turnirko.modeli.ZapisnikSrecanja;
import si.turnirko.repozitoriji.LigaRepozitorij;
import si.turnirko.repozitoriji.LigaskiVecerRepozitorij;
import si.turnirko.repozitoriji.NapravaMizeRepozitorij;
import si.turnirko.repozitoriji.SrecanjeRepozitorij;
import si.turnirko.repozitoriji.SrecanjeVeceraRepozitorij;
import si.turnirko.repozitoriji.ZapisnikSrecanjaRepozitorij;

@Service
public class LigaskiVecerStoritev {

    static final int NAJVEC_PAROV = 20;
    private static final int NAJVEC_KANDIDATOV = 30;
    /* Zakljuceni veceri ostanejo na seznamu se toliko dni. */
    private static final int DNI_NA_SEZNAMU = 30;

    private final LigaskiVecerRepozitorij vecerRepozitorij;
    private final SrecanjeVeceraRepozitorij razpored;
    private final SrecanjeRepozitorij srecanjeRepozitorij;
    private final ZapisnikSrecanjaRepozitorij osnutki;
    private final LigaRepozitorij ligaRepozitorij;
    private final NapravaMizeRepozitorij napravaRepozitorij;
    private final ZapisnikTabliceStoritev zapisnik;
    private final PregledSrecanjaNaTablici pregled;
    private final IgreSrecanjaNaNapravi igre;
    private final NapravaPristop pristop;
    private final LastnistvoStoritev lastnistvo;
    private final Zaklepi zaklepi;

    public LigaskiVecerStoritev(LigaskiVecerRepozitorij vecerRepozitorij, SrecanjeVeceraRepozitorij razpored,
                                SrecanjeRepozitorij srecanjeRepozitorij, ZapisnikSrecanjaRepozitorij osnutki,
                                LigaRepozitorij ligaRepozitorij, NapravaMizeRepozitorij napravaRepozitorij,
                                ZapisnikTabliceStoritev zapisnik,
                                PregledSrecanjaNaTablici pregled, IgreSrecanjaNaNapravi igre,
                                NapravaPristop pristop, LastnistvoStoritev lastnistvo, Zaklepi zaklepi) {
        this.vecerRepozitorij = vecerRepozitorij;
        this.razpored = razpored;
        this.srecanjeRepozitorij = srecanjeRepozitorij;
        this.osnutki = osnutki;
        this.ligaRepozitorij = ligaRepozitorij;
        this.napravaRepozitorij = napravaRepozitorij;
        this.zapisnik = zapisnik;
        this.pregled = pregled;
        this.igre = igre;
        this.pristop = pristop;
        this.lastnistvo = lastnistvo;
        this.zaklepi = zaklepi;
    }

    // ---------- seznam in odpiranje ----------

    /* Veceri, ki jih prijavljeni sme urejati: odprti in zakljuceni zadnjih dni. */
    @Transactional(readOnly = true)
    public List<VecerDto.Povzetek> seznam() {
        List<VecerDto.Povzetek> povzetki = new ArrayList<>();
        for (LigaskiVecer v : vecerRepozitorij.najdiOdprteInOd(PotekLige.danes().minusDays(DNI_NA_SEZNAMU))) {
            if (!smeUrejati(v)) {
                continue;
            }
            List<Srecanje> srecanja = srecanja(razpored.zaVecer(v.getId()));
            povzetki.add(new VecerDto.Povzetek(v.getId(), v.getDatum(), v.getIme(), v.jeOdprt(), srecanja.size(),
                    (int) srecanja.stream().filter(s -> s.getStatus() == StatusSrecanja.KONCANO).count(),
                    srecanja.stream().map(s -> s.getLiga().getIme()).distinct().sorted().toList()));
        }
        return povzetki;
    }

    /* Vecer za dan: ze odprti ali nov s srecanji organizatorjevih lig, ki imajo termin ta
       dan. Srecanja dobijo predlagan razpored, organizator ga popravi. */
    @Transactional
    public Long odpri(VecerVnosi.Nov vnos) {
        zaklepi.zakleni(Zaklepi.Vrsta.VECER, 0);
        LocalDate danes = PotekLige.danes();
        LocalDate datum = vnos.datum() == null ? danes : vnos.datum();
        if (vnos.idLiga() != null) {
            lastnistvo.preveriLigaPoId(vnos.idLiga());
        }
        zapriPozabljene(danes);
        LigaskiVecer obstojeci = odprtiZaLigo(datum, vnos.idLiga());
        if (obstojeci != null) {
            return obstojeci.getId();
        }
        Uporabnik jaz = lastnistvo.trenutni();
        List<Long> lige = ligeVecera(jaz, vnos.idLiga());
        List<Srecanje> srecanja = lige.isEmpty() ? List.of()
                : srecanjeRepozitorij.nekoncanaLig(lige).stream()
                        .filter(s -> s.getPredvidenZacetek() != null
                                && s.getPredvidenZacetek().toLocalDate().equals(datum))
                        .toList();
        Set<Long> zasedena = srecanja.isEmpty() ? Set.of()
                : new HashSet<>(razpored.zeVOdprtemVeceru(srecanja.stream().map(Srecanje::getId).toList()));
        srecanja = srecanja.stream().filter(s -> !zasedena.contains(s.getId())).toList();

        int parov = vnos.steviloParov() != null ? vnos.steviloParov()
                : Math.min(NAJVEC_PAROV, RazporedVecera.najvecHkrati(vRazpored(srecanja)));
        LigaskiVecer v = vecerRepozitorij.save(new LigaskiVecer(datum, parov, jaz == null ? null : jaz.getId(),
                jaz == null || jaz.getKlub() == null ? null : jaz.getKlub().getId(), NapravaPristop.zdaj()));
        uvrsti(v, srecanja, List.of());
        return v.getId();
    }

    /* Odprti vecer tega dne: tisti, v katerem so srecanja te lige, sicer moj. Admin sme
       urejati vse, zato tujega (brez srecanj lige) ne dobi. */
    private LigaskiVecer odprtiZaLigo(LocalDate datum, Long idLiga) {
        LigaskiVecer moj = null;
        Uporabnik jaz = lastnistvo.trenutni();
        for (LigaskiVecer v : vecerRepozitorij.odprtiNaDan(datum)) {
            if (!smeUrejati(v)) {
                continue;
            }
            if (idLiga != null && srecanja(razpored.zaVecer(v.getId())).stream()
                    .anyMatch(s -> s.getLiga().getId().equals(idLiga))) {
                return v;
            }
            if (moj == null && (jaz == null || jaz.getVloga() != Vloga.ADMIN || jaz.getId().equals(v.getIdLastnik()))) {
                moj = v;
            }
        }
        return moj;
    }

    /* Lige, katerih srecanja gredo v nov vecer sama: vse, ki jih organizator sme urejati.
       Admin sme vse, zato se pri njem vzame lastnik lige, s strani katere je prisel. */
    private List<Long> ligeVecera(Uporabnik jaz, Long idLiga) {
        List<Liga> odprte = odprteLige();
        if (jaz == null || jaz.getVloga() != Vloga.ADMIN) {
            return odprte.stream().filter(lastnistvo::smeUrejatiLigo).map(Liga::getId).toList();
        }
        Liga izvorna = odprte.stream().filter(l -> l.getId().equals(idLiga)).findFirst().orElse(null);
        if (izvorna == null) {
            return List.of();
        }
        return odprte.stream().filter(l -> l.getId().equals(idLiga)
                || (izvorna.getKlubLastnik() != null && l.getKlubLastnik() != null
                        && izvorna.getKlubLastnik().getId().equals(l.getKlubLastnik().getId()))
                || (izvorna.getUstvaril() != null && l.getUstvaril() != null
                        && izvorna.getUstvaril().getId().equals(l.getUstvaril().getId())))
                .map(Liga::getId).toList();
    }

    private List<Liga> odprteLige() {
        return ligaRepozitorij.najdiVse().stream()
                .filter(l -> !l.jeUvozena() && l.getStatus() != StatusTekmovanja.ZAKLJUCEN).toList();
    }

    /* Vecer, ki ga organizator ni zakljucil, bi drzal svoja neodigrana srecanja. Ko mine
       dan po njem in na njem nic ne tece, se zakljuci sam. */
    private void zapriPozabljene(LocalDate danes) {
        for (LigaskiVecer v : vecerRepozitorij.najdiOdprteInOd(danes.plusYears(10))) {
            if (v.jeOdprt() && v.getDatum().isBefore(danes.minusDays(1)) && vTeku(v).isEmpty()) {
                v.setZakljucenOb(NapravaPristop.zdaj());
            }
        }
    }

    // ---------- pregled ----------

    @Transactional(readOnly = true)
    public VecerDto vecer(Long id) {
        LigaskiVecer v = najdi(id);
        List<SrecanjeVecera> mesta = razpored.zaVecer(id);
        Map<Long, Srecanje> srecanja = poId(mesta);
        Map<Long, ZapisnikSrecanja> zapisniki = mesta.isEmpty() ? Map.of()
                : osnutki.findAllById(srecanja.keySet()).stream()
                        .collect(Collectors.toMap(ZapisnikSrecanja::getIdSrecanje, z -> z));
        List<VecerDto.SrecanjeV> vrstice = mesta.stream()
                .map(m -> vrstica(m, srecanja.get(m.getIdSrecanje()), zapisniki.get(m.getIdSrecanje()))).toList();
        return new VecerDto(id, v.getDatum(), v.getIme(), v.getSteviloParov(), v.jeOdprt(),
                NapravaPristop.zdaj(), System.currentTimeMillis(), vrstice,
                NapraveStoritev.poMizah(napravaRepozitorij.neodklopljeneVecera(id)).values().stream()
                        .sorted(Comparator.comparingInt(NapravaDto.Mize::miza)).toList());
    }

    @Transactional(readOnly = true)
    public VecerDto.Podrobno srecanje(Long id, Long idSrecanja) {
        najdi(id);
        SrecanjeVecera m = mesto(id, idSrecanja);
        Srecanje s = srecanjeRepozitorij.najdiPodrobno(idSrecanja).orElseThrow();
        ZapisnikSrecanja z = osnutki.findById(idSrecanja).orElse(null);
        return new VecerDto.Podrobno(vrstica(m, s, z), pregled.tekme(s, z), igre.clani(s.getEkipaDomaci()),
                igre.clani(s.getEkipaGost()));
    }

    private VecerDto.SrecanjeV vrstica(SrecanjeVecera m, Srecanje s, ZapisnikSrecanja z) {
        boolean koncano = s.getStatus() == StatusSrecanja.KONCANO;
        boolean tece = !koncano && m.getNacin() == NacinTablic.ZAPISNIK && z != null && z.tece();
        boolean caka = s.getStatus() == StatusSrecanja.RAZPORED;
        PregledSrecanjaNaTablici.Osnutek o = caka || koncano ? null : pregled.osnutek(s, tece ? z : null);
        int[] d = o == null ? new int[] {s.getDobljeneDomaci(), s.getDobljeneGost()} : o.dobljene();
        boolean postava1 = z != null && z.postava(StranEkipe.DOMACI) != null;
        boolean postava2 = z != null && z.postava(StranEkipe.GOST) != null;
        VecerDto.StanjeV stanje = koncano ? VecerDto.StanjeV.KONCANO
                : z != null && z.getPrevzetOb() != null ? VecerDto.StanjeV.PREVZETO
                : tece && o.popoln() ? VecerDto.StanjeV.POTRDITEV
                : m.getZacetekOb() != null ? VecerDto.StanjeV.IGRA
                : postava1 || postava2 ? VecerDto.StanjeV.POSTAVA : VecerDto.StanjeV.CAKA;
        LocalDateTime konec = z == null ? null : z.getPotrjenOb();
        return new VecerDto.SrecanjeV(s.getId(), s.getLiga().getId(), s.getLiga().getIme(), s.getKolo(),
                s.getIzvirnoKolo(), s.jeKoncnica(), s.getEkipaDomaci().prikazanoIme(),
                s.getEkipaGost().prikazanoIme(), s.getEkipaDomaci().getId(), s.getEkipaGost().getId(), m.getPar(),
                m.getVrstniRed(), m.getNacin(), s.getPredvidenZacetek(), stanje, d[0], d[1],
                koncano ? d[0] + d[1] : o == null ? 0 : o.odlocenih(), s.pravila().format().stTekem(),
                postava1 || !caka, postava2 || !caka, tece && o.stanje().potrditev1(),
                tece && o.stanje().potrditev2(), koncano ? null : NapraveLigeStoritev.klic(z),
                m.getZacetekOb() == null ? null : NapraveStoritev.vMilisekunde(m.getZacetekOb()),
                konec == null ? null : NapraveStoritev.vMilisekunde(konec), s.isBrezBoja());
    }

    /* Nekoncana srecanja organizatorjevih lig, ki niso v nobenem odprtem veceru. Brez
       iskanega niza so prva po terminu, sicer po imenu ekipe ali lige. */
    @Transactional(readOnly = true)
    public List<VecerDto.Kandidat> kandidati(Long id, String iskano) {
        LigaskiVecer v = najdi(id);
        List<Long> lige = odprteLige().stream().filter(lastnistvo::smeUrejatiLigo).map(Liga::getId).toList();
        if (lige.isEmpty()) {
            return List.of();
        }
        String q = iskano == null ? "" : iskano.strip().toLowerCase(Locale.ROOT);
        List<Srecanje> srecanja = srecanjeRepozitorij.nekoncanaLig(lige).stream()
                .filter(s -> q.isEmpty() || Stream.of(s.getEkipaDomaci().prikazanoIme(),
                        s.getEkipaGost().prikazanoIme(), s.getLiga().getIme())
                        .anyMatch(ime -> ime.toLowerCase(Locale.ROOT).contains(q)))
                .toList();
        Set<Long> zasedena = srecanja.isEmpty() ? Set.of()
                : new HashSet<>(razpored.zeVOdprtemVeceru(srecanja.stream().map(Srecanje::getId).toList()));
        LocalDateTime dan = v.getDatum().atStartOfDay();
        return srecanja.stream().filter(s -> !zasedena.contains(s.getId()))
                // najblizja dnevu vecera, brez termina na koncu
                .sorted(Comparator.comparing((Srecanje s) -> s.getPredvidenZacetek() == null ? Long.MAX_VALUE
                        : Math.abs(java.time.Duration.between(dan, s.getPredvidenZacetek()).toMinutes())))
                .limit(NAJVEC_KANDIDATOV)
                .map(s -> new VecerDto.Kandidat(s.getId(), s.getLiga().getIme(), s.getKolo(),
                        s.getEkipaDomaci().prikazanoIme(), s.getEkipaGost().prikazanoIme(),
                        s.getPredvidenZacetek(), s.isCakaNaTermin()))
                .toList();
    }

    // ---------- urejanje ----------

    /* Ime in stevilo parov miz. Zmanjsanje odvzame mize srecanjem, ki se niso zacela, in
       odklopi tablice teh miz. */
    @Transactional
    public void uredi(Long id, VecerVnosi.Uredi vnos) {
        LigaskiVecer v = zaUrejanje(id);
        String ime = vnos.ime() == null ? null : vnos.ime().strip();
        v.setIme(ime == null || ime.isEmpty() ? null : ime);
        int parov = vnos.steviloParov();
        if (parov < v.getSteviloParov()) {
            List<SrecanjeVecera> mesta = razpored.zaVecer(id);
            Set<Long> tecejo = vTeku(v).stream().map(Srecanje::getId).collect(Collectors.toSet());
            for (SrecanjeVecera m : mesta) {
                if (m.getPar() != null && m.getPar() > parov) {
                    if (tecejo.contains(m.getIdSrecanje())) {
                        throw new DomenskaIzjema("Na mizah " + mize(m.getPar()) + " srečanje že teče.");
                    }
                    m.setPar(null);
                }
            }
            LocalDateTime zdaj = NapravaPristop.zdaj();
            napravaRepozitorij.neodklopljeneVecera(id).stream().filter(n -> n.getMiza() > 2 * parov)
                    .forEach(n -> NapravaPristop.odklopi(n, zdaj));
        }
        v.setSteviloParov(parov);
    }

    @Transactional
    public void dodaj(Long id, List<Long> idjiSrecanj) {
        LigaskiVecer v = zaUrejanje(id);
        List<Srecanje> nova = srecanjeRepozitorij.najdiLigaska(new HashSet<>(idjiSrecanj));
        if (nova.size() != new HashSet<>(idjiSrecanj).size()) {
            throw new NiNajdenoIzjema("Srečanje ne obstaja.");
        }
        for (Srecanje s : nova) {
            lastnistvo.preveriPoSrecanju(s.getId());
            if (s.getStatus() == StatusSrecanja.KONCANO) {
                throw new DomenskaIzjema("Srečanje " + imeni(s) + " je že končano.");
            }
        }
        if (!razpored.zeVOdprtemVeceru(nova.stream().map(Srecanje::getId).toList()).isEmpty()) {
            throw new DomenskaIzjema("Srečanje je že v odprtem večeru.");
        }
        // srecanje, ki ga je organizator prevzel s prejsnjega vecera, se na tablici lahko nadaljuje
        for (Srecanje s : nova) {
            osnutki.findById(s.getId()).filter(z -> z.getPrevzetOb() != null).ifPresent(osnutki::delete);
        }
        uvrsti(v, nova, razpored.zaVecer(id));
    }

    /* Nova srecanja na prosta mesta; ze razporejena ostanejo. */
    private void uvrsti(LigaskiVecer v, List<Srecanje> nova, List<SrecanjeVecera> obstojeca) {
        Map<Long, Srecanje> srecanja = poId(obstojeca);
        Map<RazporedVecera.Srecanje, RazporedVecera.Mesto> dolocena = new HashMap<>();
        for (SrecanjeVecera m : obstojeca) {
            if (m.getPar() != null) {
                dolocena.put(vRazpored(srecanja.get(m.getIdSrecanje())),
                        new RazporedVecera.Mesto(m.getPar(), m.getVrstniRed()));
            }
        }
        Map<Long, RazporedVecera.Mesto> predlog = RazporedVecera.predlagaj(vRazpored(nova), dolocena,
                v.getSteviloParov());
        for (Srecanje s : nova) {
            SrecanjeVecera m = new SrecanjeVecera(v.getId(), s.getId(), s.getLiga().getNacinTablic());
            m.setPar(predlog.get(s.getId()).par());
            m.setVrstniRed(predlog.get(s.getId()).vrsta());
            razpored.save(m);
        }
    }

    /* Predlog razporeda znova, za vse, kar se se ni zacelo. */
    @Transactional
    public void predlagaj(Long id) {
        LigaskiVecer v = zaUrejanje(id);
        List<SrecanjeVecera> mesta = razpored.zaVecer(id);
        Map<Long, Srecanje> srecanja = poId(mesta);
        Map<RazporedVecera.Srecanje, RazporedVecera.Mesto> dolocena = new HashMap<>();
        List<Srecanje> prosta = new ArrayList<>();
        for (SrecanjeVecera m : mesta) {
            Srecanje s = srecanja.get(m.getIdSrecanje());
            if (!jeZaceto(m, s)) {
                prosta.add(s);
            } else if (m.getPar() != null) {
                dolocena.put(vRazpored(s), new RazporedVecera.Mesto(m.getPar(), m.getVrstniRed()));
            }
        }
        Map<Long, RazporedVecera.Mesto> predlog = RazporedVecera.predlagaj(vRazpored(prosta), dolocena,
                v.getSteviloParov());
        for (SrecanjeVecera m : mesta) {
            RazporedVecera.Mesto p = predlog.get(m.getIdSrecanje());
            if (p != null) {
                m.setPar(p.par());
                m.setVrstniRed(p.vrsta());
            }
        }
    }

    /* Mesto in nacin enega srecanja. Zasedeno mesto: srecanji zamenjata mesti. */
    @Transactional
    public void premakni(Long id, Long idSrecanja, VecerVnosi.Mesto vnos) {
        LigaskiVecer v = zaUrejanje(id);
        SrecanjeVecera m = mesto(id, idSrecanja);
        List<SrecanjeVecera> mesta = razpored.zaVecer(id);
        Map<Long, Srecanje> srecanja = poId(mesta);
        Srecanje s = srecanja.get(idSrecanja);
        boolean istoMesto = Objects.equals(m.getPar(), vnos.par())
                && (vnos.par() == null || Objects.equals(vnos.vrstniRed(), m.getVrstniRed()));
        if (istoMesto && m.getNacin() == vnos.nacin()) {
            return;
        }
        if (jeZaceto(m, s)) {
            throw new DomenskaIzjema("Srečanje " + imeni(s) + " se je že začelo.");
        }
        if (vnos.nacin() == NacinTablic.SODNIK && m.getNacin() != NacinTablic.SODNIK) {
            // v tem nacinu postavo vpise organizator; skrita bi ostala brez razkritja
            osnutki.findById(idSrecanja).ifPresent(osnutki::delete);
        }
        m.setNacin(vnos.nacin());
        if (istoMesto) {
            return;
        }
        if (vnos.par() == null) {
            m.setPar(null);
            return;
        }
        if (vnos.par() > v.getSteviloParov() || vnos.vrstniRed() == null) {
            throw new NeveljavenVnosIzjema("Tega mesta v večeru ni.");
        }
        SrecanjeVecera zaseda = mesta.stream().filter(x -> !x.getId().equals(m.getId())
                && Objects.equals(x.getPar(), vnos.par()) && x.getVrstniRed() == vnos.vrstniRed())
                .findFirst().orElse(null);
        if (zaseda != null) {
            if (jeZaceto(zaseda, srecanja.get(zaseda.getIdSrecanje()))) {
                throw new DomenskaIzjema("Na teh mizah se je srečanje že začelo.");
            }
            zaseda.setPar(m.getPar());
            zaseda.setVrstniRed(m.getVrstniRed());
        }
        m.setPar(vnos.par());
        m.setVrstniRed(vnos.vrstniRed());
        preveriHkratna(mesta, srecanja, m);
        if (zaseda != null && zaseda.getPar() != null) {
            preveriHkratna(mesta, srecanja, zaseda);
        }
    }

    /* Ekipa v isti vrsti ne more igrati na dveh parih miz. */
    private static void preveriHkratna(List<SrecanjeVecera> mesta, Map<Long, Srecanje> srecanja, SrecanjeVecera m) {
        Srecanje s = srecanja.get(m.getIdSrecanje());
        for (SrecanjeVecera x : mesta) {
            if (x == m || x.getPar() == null || x.getVrstniRed() != m.getVrstniRed()) {
                continue;
            }
            Srecanje d = srecanja.get(x.getIdSrecanje());
            for (var e : List.of(s.getEkipaDomaci(), s.getEkipaGost())) {
                if (e.getId().equals(d.getEkipaDomaci().getId()) || e.getId().equals(d.getEkipaGost().getId())) {
                    throw new DomenskaIzjema("Ekipa " + e.prikazanoIme() + " bi igrala dve srečanji hkrati.");
                }
            }
        }
    }

    @Transactional
    public void odstrani(Long id, Long idSrecanja) {
        zaUrejanje(id);
        SrecanjeVecera m = mesto(id, idSrecanja);
        Srecanje s = srecanjeRepozitorij.najdiPodrobno(idSrecanja).orElseThrow();
        if (jeZaceto(m, s)) {
            throw new DomenskaIzjema("Srečanje " + imeni(s) + " se je že začelo.");
        }
        osnutki.findById(idSrecanja).ifPresent(osnutki::delete); // skrita postava brez srecanja
        razpored.delete(m);
    }

    /* Zakljucek: kar tece, je treba najprej dokoncati ali prevzeti. Neodigrana srecanja se
       sprostijo za drug vecer. */
    @Transactional
    public void zakljuci(Long id) {
        LigaskiVecer v = zaUrejanje(id);
        List<Srecanje> tecejo = vTeku(v);
        if (!tecejo.isEmpty()) {
            throw new DomenskaIzjema("Še teče: " + tecejo.stream().map(LigaskiVecerStoritev::imeni)
                    .collect(Collectors.joining(", ")) + ". Počakaj na konec ali prevzemi zapisnik.");
        }
        LocalDateTime zdaj = NapravaPristop.zdaj();
        v.setZakljucenOb(zdaj);
        napravaRepozitorij.neodklopljeneVecera(id).forEach(n -> NapravaPristop.odklopi(n, zdaj));
    }

    /* Izbris vecera, v katerem se ni se nic zgodilo (napacen dan). */
    @Transactional
    public void izbrisi(Long id) {
        LigaskiVecer v = zaUrejanje(id);
        List<SrecanjeVecera> mesta = razpored.zaVecer(id);
        if (mesta.stream().anyMatch(m -> m.getZacetekOb() != null)) {
            throw new DomenskaIzjema("V tem večeru so se srečanja že začela. Večer lahko zaključiš.");
        }
        osnutki.deleteAll(osnutki.findAllById(mesta.stream().map(SrecanjeVecera::getIdSrecanje).toList()));
        razpored.deleteAll(mesta);
        napravaRepozitorij.deleteAll(napravaRepozitorij.neodklopljeneVecera(id));
        napravaRepozitorij.flush();
        vecerRepozitorij.delete(v);
    }

    // ---------- tablice ----------

    @Transactional
    public NapravaDto.Koda novaKoda(Long id, int miza) {
        LigaskiVecer v = zaUrejanje(id);
        preveriMizo(v, miza);
        LocalDateTime zdaj = NapravaPristop.zdaj();
        napravaRepozitorij.neodklopljeneVecera(id).stream()
                .filter(n -> n.getMiza() == miza && n.getZeton() == null)
                .forEach(n -> NapravaPristop.odklopi(n, zdaj));
        String koda = pristop.novaKoda();
        LocalDateTime veljaDo = zdaj.plus(NapraveStoritev.KODA_VELJA);
        napravaRepozitorij.save(NapravaMize.zaVecer(id, miza, SodniskaBranjaStoritev.zgostitev(koda), veljaDo, zdaj));
        return new NapravaDto.Koda(koda, miza, veljaDo, NapraveStoritev.vMilisekunde(veljaDo));
    }

    @Transactional
    public void odklopi(Long id, int miza) {
        LigaskiVecer v = zaUrejanje(id);
        preveriMizo(v, miza);
        LocalDateTime zdaj = NapravaPristop.zdaj();
        napravaRepozitorij.neodklopljeneVecera(id).stream().filter(n -> n.getMiza() == miza)
                .forEach(n -> NapravaPristop.odklopi(n, zdaj));
    }

    private static void preveriMizo(LigaskiVecer v, int miza) {
        if (miza < 1 || miza > 2 * v.getSteviloParov()) {
            throw new NeveljavenVnosIzjema("Miza " + miza + " ne obstaja.");
        }
    }

    // ---------- dejanja med srecanjem ----------

    @Transactional
    public void dejanje(Long id, Long idSrecanja, VecerVnosi.Dejanje vnos) {
        // liga pred vecerom (Zaklepi.Vrsta.VECER)
        zaklepi.zakleniTekmovanjePoSrecanju(idSrecanja);
        LigaskiVecer v = najdi(id);
        if (!v.jeOdprt()) {
            throw new DomenskaIzjema(NapraveLigeStoritev.VECER_ZAKLJUCEN);
        }
        lastnistvo.preveriPoSrecanju(idSrecanja);
        SrecanjeVecera m = mesto(id, idSrecanja);
        if (m.getNacin() != NacinTablic.ZAPISNIK && vnos.vrsta() != VecerVnosi.VrstaDejanja.KLIC_OPRAVLJEN) {
            throw new DomenskaIzjema("To srečanje vodijo sodniki. Izid vpiši v zapisniku srečanja.");
        }
        zapisnik.izvedi(idSrecanja, vnos);
    }

    // ---------- gledalci ----------

    /* Srecanja lige, ki se zdaj igrajo na tablicah (javno). */
    @Transactional(readOnly = true)
    public List<VecerDto.VZivoLige> vZivo(Long idLiga) {
        List<VecerDto.VZivoLige> rezultat = new ArrayList<>();
        List<SrecanjeVecera> mesta = razpored.vZivoLige(idLiga);
        Map<Long, Srecanje> srecanja = poId(mesta);
        for (SrecanjeVecera m : mesta) {
            Srecanje s = srecanja.get(m.getIdSrecanje());
            ZapisnikSrecanja z = osnutki.findById(s.getId()).orElse(null);
            boolean tece = m.getNacin() == NacinTablic.ZAPISNIK && z != null && z.tece();
            int[] d = pregled.osnutek(s, tece ? z : null).dobljene();
            rezultat.add(new VecerDto.VZivoLige(m.getIdVecer(), s.getId(), s.getKolo(),
                    s.getEkipaDomaci().prikazanoIme(), s.getEkipaGost().prikazanoIme(), s.getEkipaDomaci().getId(), s.getEkipaGost().getId(),
                    d[0], d[1], m.getPar() == null ? null : LigaskiVecer.prvaMiza(m.getPar()),
                    m.getPar() == null ? null : LigaskiVecer.prvaMiza(m.getPar()) + 1, !tece, pregled.tekme(s, z)));
        }
        return rezultat;
    }

    // ---------- pomozno ----------

    /* Srecanja, ki tecejo: zapisnik je odprt na tablici ali sodnik vodi tekmo. */
    private List<Srecanje> vTeku(LigaskiVecer v) {
        List<SrecanjeVecera> mesta = razpored.zaVecer(v.getId());
        Map<Long, Srecanje> srecanja = poId(mesta);
        List<Srecanje> tecejo = new ArrayList<>();
        for (SrecanjeVecera m : mesta) {
            Srecanje s = srecanja.get(m.getIdSrecanje());
            if (s.getStatus() == StatusSrecanja.KONCANO || m.getZacetekOb() == null) {
                continue;
            }
            boolean tece = m.getNacin() == NacinTablic.SODNIK ? !igre.vTeku(s.getId()).isEmpty()
                    : osnutki.findById(s.getId()).map(ZapisnikSrecanja::tece).orElse(false);
            if (tece) {
                tecejo.add(s);
            }
        }
        return tecejo;
    }

    /* Zaceto srecanje ostane na svojih mizah: tablica ga ze vodi. */
    private static boolean jeZaceto(SrecanjeVecera m, Srecanje s) {
        return m.getZacetekOb() != null || s.getStatus() == StatusSrecanja.KONCANO;
    }

    private LigaskiVecer najdi(Long id) {
        LigaskiVecer v = vecerRepozitorij.findById(id)
                .orElseThrow(() -> new NiNajdenoIzjema("Ligaški večer ne obstaja."));
        lastnistvo.preveriVecer(v);
        return v;
    }

    private LigaskiVecer zaUrejanje(Long id) {
        zaklepi.zakleni(Zaklepi.Vrsta.VECER, 0);
        LigaskiVecer v = najdi(id);
        if (!v.jeOdprt()) {
            throw new DomenskaIzjema(NapraveLigeStoritev.VECER_ZAKLJUCEN);
        }
        return v;
    }

    private boolean smeUrejati(LigaskiVecer v) {
        try {
            lastnistvo.preveriVecer(v);
            return true;
        } catch (PrepovedanoIzjema e) {
            return false;
        }
    }

    private SrecanjeVecera mesto(Long idVecer, Long idSrecanja) {
        return razpored.zaVecer(idVecer).stream().filter(m -> m.getIdSrecanje().equals(idSrecanja)).findFirst()
                .orElseThrow(() -> new NiNajdenoIzjema("Srečanja ni v tem večeru."));
    }

    private List<Srecanje> srecanja(Collection<SrecanjeVecera> mesta) {
        return mesta.isEmpty() ? List.of()
                : srecanjeRepozitorij.najdiLigaska(mesta.stream().map(SrecanjeVecera::getIdSrecanje).toList());
    }

    private Map<Long, Srecanje> poId(Collection<SrecanjeVecera> mesta) {
        return srecanja(mesta).stream().collect(Collectors.toMap(Srecanje::getId, s -> s));
    }

    private static List<RazporedVecera.Srecanje> vRazpored(List<Srecanje> srecanja) {
        return srecanja.stream().map(LigaskiVecerStoritev::vRazpored).toList();
    }

    private static RazporedVecera.Srecanje vRazpored(Srecanje s) {
        return new RazporedVecera.Srecanje(s.getId(), s.getLiga().getId(), s.getPredvidenZacetek(),
                s.getEkipaDomaci().getId(), s.getEkipaGost().getId());
    }

    private static String imeni(Srecanje s) {
        return s.getEkipaDomaci().prikazanoIme() + " – " + s.getEkipaGost().prikazanoIme();
    }

    private static String mize(int par) {
        return LigaskiVecer.prvaMiza(par) + " in " + (LigaskiVecer.prvaMiza(par) + 1);
    }
}
