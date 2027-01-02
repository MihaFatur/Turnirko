/* Tablice ligaskega vecera (V91; docs/NACRT-LIGA-TABLICE.md, pravila v docs/pravila/lige.md,
   »Vodenje s tablicami«). Vrata so ista kot na turnirju (NapraveStoritev: koda, zeton,
   stanje, potek, konec), pravila svoja:

   Tablica je povezana z mizo vecera; par miz (1+2, 3+4 ...) igra srecanja po vrstnem redu
   razporeda. Na vrsti je prvo, ki se ni koncano in ga ni prevzel organizator - tablica
   torej na naslednje preide sama.

   ZAPISNIK: pise ena tablica para. Ce sta povezani dve, pise tista na lihi mizi.
   SODNIK: vsaka tablica vodi svoje tekme (IgreSrecanjaNaNapravi), postavo vpise
   organizator.

   Pravica: tablica sme pisati samo, ko velja vse: zeton velja, vecer je odprt, srecanje je
   ZDAJ na vrsti na njenem paru miz, nacin je pravi in liga ni uvozena. */
package si.turnirko.storitve;

import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import si.turnirko.dto.NapravaDto;
import si.turnirko.dto.NapravaVnosi;
import si.turnirko.dto.NizVnos;
import si.turnirko.dto.PotekDto;
import si.turnirko.dto.VecerDto;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.izjeme.NiNajdenoIzjema;
import si.turnirko.modeli.FormatSrecanja;
import si.turnirko.modeli.LigaskiVecer;
import si.turnirko.modeli.NacinTablic;
import si.turnirko.modeli.NapravaMize;
import si.turnirko.modeli.Srecanje;
import si.turnirko.modeli.SrecanjeVecera;
import si.turnirko.modeli.StatusSrecanja;
import si.turnirko.modeli.StatusTekmeSrecanja;
import si.turnirko.modeli.StranEkipe;
import si.turnirko.modeli.TekmaSrecanja;
import si.turnirko.modeli.TipTekmeSrecanja;
import si.turnirko.modeli.ZapisnikSrecanja;
import si.turnirko.repozitoriji.LigaskiVecerRepozitorij;
import si.turnirko.repozitoriji.NapravaMizeRepozitorij;
import si.turnirko.repozitoriji.PostavaSrecanjaRepozitorij;
import si.turnirko.repozitoriji.PotekTekmeSrecanjaRepozitorij;
import si.turnirko.repozitoriji.SrecanjeRepozitorij;
import si.turnirko.repozitoriji.SrecanjeVeceraRepozitorij;
import si.turnirko.repozitoriji.TekmaSrecanjaRepozitorij;
import si.turnirko.repozitoriji.ZapisnikSrecanjaRepozitorij;

@Service
public class NapraveLigeStoritev {

    static final String VECER_ZAKLJUCEN = "Ligaški večer je zaključen.";
    static final String NI_NA_VRSTI = "To srečanje ni več na vrsti na teh mizah. Pokliči organizatorja.";
    static final String LIGASKI_VECER = "Ligaški večer";
    private static final DateTimeFormatter URA = DateTimeFormatter.ofPattern("HH:mm");

    private final LigaskiVecerRepozitorij vecerRepozitorij;
    private final SrecanjeVeceraRepozitorij razpored;
    private final SrecanjeRepozitorij srecanjeRepozitorij;
    private final TekmaSrecanjaRepozitorij tekmaRepozitorij;
    private final PotekTekmeSrecanjaRepozitorij potekRepozitorij;
    private final PostavaSrecanjaRepozitorij postavaRepozitorij;
    private final ZapisnikSrecanjaRepozitorij osnutki;
    private final NapravaMizeRepozitorij napravaRepozitorij;
    private final NapravaPristop pristop;
    private final IgreSrecanjaNaNapravi igre;
    private final ZapisnikTabliceStoritev zapisnik;
    private final PregledSrecanjaNaTablici pregled;
    private final ZacetekNaTablici zacetek;
    private final SrecanjeStoritev srecanjeStoritev;
    private final Zaklepi zaklepi;
    private final TransactionTemplate transakcija;

    public NapraveLigeStoritev(LigaskiVecerRepozitorij vecerRepozitorij, SrecanjeVeceraRepozitorij razpored,
                               SrecanjeRepozitorij srecanjeRepozitorij, TekmaSrecanjaRepozitorij tekmaRepozitorij,
                               PotekTekmeSrecanjaRepozitorij potekRepozitorij,
                               PostavaSrecanjaRepozitorij postavaRepozitorij, ZapisnikSrecanjaRepozitorij osnutki,
                               NapravaMizeRepozitorij napravaRepozitorij, NapravaPristop pristop,
                               IgreSrecanjaNaNapravi igre, ZapisnikTabliceStoritev zapisnik,
                               PregledSrecanjaNaTablici pregled, ZacetekNaTablici zacetek,
                               SrecanjeStoritev srecanjeStoritev, Zaklepi zaklepi,
                               PlatformTransactionManager transakcije) {
        this.vecerRepozitorij = vecerRepozitorij;
        this.razpored = razpored;
        this.srecanjeRepozitorij = srecanjeRepozitorij;
        this.tekmaRepozitorij = tekmaRepozitorij;
        this.potekRepozitorij = potekRepozitorij;
        this.postavaRepozitorij = postavaRepozitorij;
        this.osnutki = osnutki;
        this.napravaRepozitorij = napravaRepozitorij;
        this.pristop = pristop;
        this.igre = igre;
        this.zapisnik = zapisnik;
        this.pregled = pregled;
        this.zacetek = zacetek;
        this.srecanjeStoritev = srecanjeStoritev;
        this.zaklepi = zaklepi;
        this.transakcija = new TransactionTemplate(transakcije);
    }

    // ---------- povezava (klice NapraveStoritev v svoji transakciji) ----------

    /* Zeton velja do poldneva po veceru: nekoncan zapisnik lahko se odide, novih srecanj
       pa naslednji dan nihce vec ne zacne. */
    NapravaDto.Povezana povezi(NapravaMize n, String opis, LocalDateTime zdaj) {
        zaklepi.zakleni(Zaklepi.Vrsta.VECER, 0);
        LigaskiVecer v = vecer(n);
        if (!v.jeOdprt()) {
            throw new NiNajdenoIzjema(NapraveStoritev.NI_KODE);
        }
        LocalDateTime veljaDo = (v.getDatum().isAfter(zdaj.toLocalDate()) ? v.getDatum() : zdaj.toLocalDate())
                .plusDays(1).atTime(LocalTime.NOON);
        String zeton = pristop.povezi(n, napravaRepozitorij.neodklopljeneVecera(v.getId()), opis, veljaDo, zdaj);
        return new NapravaDto.Povezana(zeton, n.getMiza(), ime(v), veljaDo);
    }

    // ---------- nacin SODNIK (klice NapraveStoritev) ----------

    int potek(NapravaMize n, NapravaVnosi.Potek vnos) {
        // prvi zapis tekme pod zaklepom lige, vzetim PRED branjem: lahko zacne srecanje in
        // premakne njegov termin. Poznejsi vpisi (vsaka tocka) lige ne zaklepajo.
        if (vnos.idTekmeSrecanja() != null && !potekRepozitorij.existsById(vnos.idTekmeSrecanja())) {
            zaklepi.zakleniTekmovanjePoTekmiSrecanja(vnos.idTekmeSrecanja());
            zaklepi.zakleni(Zaklepi.Vrsta.VECER, 0);
        }
        Na na = naVrsti(n);
        TekmaSrecanja igra = igra(na, n, vnos.idTekmeSrecanja());
        PotekDto potek = NapraveStoritev.preveriPotek(vnos.potek(), igra.getSteviloNizov(), igra.nizovZaZmago());
        int razlicica = igre.zapisiPotek(igra, n, vnos.razlicica(), vnos.casNaprave(), potek, () -> { });
        zacetek.zabelezi(na.mesto(), na.srecanje(), na.vecer().getDatum());
        return razlicica;
    }

    NapravaDto.Stanje konec(NapravaVnosi.Konec vnos, String naslovIp) {
        if (vnos.idTekmeSrecanja() == null) {
            throw new DomenskaIzjema(NI_NA_VRSTI);
        }
        zaklepi.zakleniTekmovanjePoTekmiSrecanja(vnos.idTekmeSrecanja());
        zaklepi.zakleni(Zaklepi.Vrsta.VECER, 0);
        NapravaMize n = pristop.naprava(vnos.zeton(), naslovIp);
        Long idNaprava = n.getId();
        Long idIgre = vnos.idTekmeSrecanja();
        TekmaSrecanja odigrana = tekmaRepozitorij.findById(idIgre).orElse(null);
        if (odigrana != null && odigrana.getStatus() == StatusTekmeSrecanja.KONCANA) {
            if (igre.jeKoncalaNaprava(idIgre, idNaprava)) {
                return stanje(n); // ponovljen zahtevek
            }
            throw new DomenskaIzjema("Izid te tekme je že vpisal organizator. Pokliči ga, če se ne ujema.");
        }
        Na na = naVrsti(n);
        TekmaSrecanja igra = igra(na, n, idIgre);
        PotekDto potek = NapraveStoritev.preveriPotek(vnos.potek(), igra.getSteviloNizov(), igra.nizovZaZmago());
        igre.zapisiPotek(igra, n, vnos.razlicica(), vnos.casNaprave(), potek, () -> { });
        zacetek.zabelezi(na.mesto(), na.srecanje(), na.vecer().getDatum());
        srecanjeStoritev.vnesiRezultatTablice(idIgre,
                NapraveStoritev.izidIgre(igra.nizovZaZmago(), potek, vnos.vrsta(), vnos.predal()));
        igre.oznaciKonec(idIgre, idNaprava);
        return stanje(napravaRepozitorij.findById(idNaprava).orElseThrow());
    }

    /* Tekma srecanja, ki je na vrsti na paru miz te tablice. */
    private TekmaSrecanja igra(Na na, NapravaMize n, Long idIgre) {
        TekmaSrecanja igra = na == null || na.mesto().getNacin() != NacinTablic.SODNIK || idIgre == null ? null
                : tekmaRepozitorij.findById(idIgre).orElse(null);
        if (igra == null || !igra.getSrecanje().getId().equals(na.srecanje().getId())) {
            throw new DomenskaIzjema(NI_NA_VRSTI);
        }
        igre.preveriIgro(igra, n);
        return igra;
    }

    // ---------- nacin ZAPISNIK (klice kontroler) ----------

    public NapravaDto.Stanje postavaEkipe(NapravaVnosi.PostavaEkipe vnos, String naslovIp) {
        return vTransakciji(vnos.zeton(), naslovIp, vnos.idSrecanja(), true, (n, na) ->
                zapisnik.shraniPostavo(vnos.idSrecanja(), vnos));
    }

    public NapravaDto.Stanje zacni(NapravaVnosi.ZacniZapisnik vnos, String naslovIp) {
        return vTransakciji(vnos.zeton(), naslovIp, vnos.idSrecanja(), true, (n, na) ->
                zapisnik.zacni(na.mesto(), na.vecer().getDatum()));
    }

    /* Vpis v zapisnik: samo vrstica osnutka, brez zaklepa lige (poslje se po vsakem nizu). */
    public NapravaDto.Sprejeto shrani(NapravaVnosi.Zapisnik vnos, String naslovIp) {
        return transakcija.execute(s -> {
            NapravaMize n = pristop.naprava(vnos.zeton(), naslovIp);
            pristop.zabeleziStik(n);
            preveriZapisnik(n, naVrsti(n), vnos.idSrecanja());
            return new NapravaDto.Sprejeto(zapisnik.shrani(vnos.idSrecanja(), vnos, n.getId()));
        });
    }

    public NapravaDto.Stanje potrdi(NapravaVnosi.PotrdiZapisnik vnos, String naslovIp) {
        transakcija.executeWithoutResult(s -> pristop.naprava(vnos.zeton(), naslovIp));
        return transakcija.execute(s -> {
            zaklepi.zakleniTekmovanjePoSrecanju(vnos.idSrecanja());
            NapravaMize n = pristop.naprava(vnos.zeton(), naslovIp);
            Long idNaprava = n.getId();
            // ponovljena potrditev: srecanje medtem ni vec na vrsti
            if (!jePotrjenNaParu(n, vnos.idSrecanja())) {
                preveriZapisnik(n, naVrsti(n), vnos.idSrecanja());
                zapisnik.potrdi(vnos.idSrecanja(), vnos, idNaprava);
            }
            return stanje(napravaRepozitorij.findById(idNaprava).orElseThrow());
        });
    }

    public NapravaDto.Stanje klic(NapravaVnosi.Klic vnos, String naslovIp) {
        return vTransakciji(vnos.zeton(), naslovIp, vnos.idSrecanja(), false, (n, na) ->
                zapisnik.klic(vnos.idSrecanja(), vnos.vrsta(), vnos.stran()));
    }

    private interface Dejanje {
        void izvedi(NapravaMize n, Na na);
    }

    /* Zeton se preveri PRED zaklepom lige: poplava smeti ne sme cakati na istem zaklepu kot
       vnosi izidov. */
    private NapravaDto.Stanje vTransakciji(String zeton, String naslovIp, Long idSrecanja, boolean zakleniLigo,
                                           Dejanje dejanje) {
        transakcija.executeWithoutResult(s -> pristop.naprava(zeton, naslovIp));
        return transakcija.execute(s -> {
            if (zakleniLigo) {
                zaklepi.zakleniTekmovanjePoSrecanju(idSrecanja);
                // organizator istega srecanja medtem ne premakne na druge mize
                zaklepi.zakleni(Zaklepi.Vrsta.VECER, 0);
            }
            NapravaMize n = pristop.naprava(zeton, naslovIp);
            pristop.zabeleziStik(n);
            Long idNaprava = n.getId();
            Na na = naVrsti(n);
            preveriZapisnik(n, na, idSrecanja);
            dejanje.izvedi(n, na);
            return stanje(napravaRepozitorij.findById(idNaprava).orElseThrow());
        });
    }

    private void preveriZapisnik(NapravaMize n, Na na, Long idSrecanja) {
        if (na == null || na.mesto().getNacin() != NacinTablic.ZAPISNIK
                || !na.srecanje().getId().equals(idSrecanja)) {
            throw new DomenskaIzjema(NI_NA_VRSTI);
        }
        int pise = piseMiza(n);
        if (pise != n.getMiza()) {
            throw new DomenskaIzjema("Zapisnik tega srečanja pišejo na mizi " + pise + ".");
        }
    }

    private boolean jePotrjenNaParu(NapravaMize n, Long idSrecanja) {
        if (n.getIdVecer() == null) {
            return false;
        }
        int par = LigaskiVecer.parMize(n.getMiza());
        return razpored.zaVecer(n.getIdVecer()).stream()
                .anyMatch(m -> m.getIdSrecanje().equals(idSrecanja) && Integer.valueOf(par).equals(m.getPar()))
                && osnutki.findById(idSrecanja).map(z -> z.getPotrjenOb() != null).orElse(false);
    }

    /* Katera tablica para pise zapisnik: liha miza, ce je povezana, sicer soda. */
    private int piseMiza(NapravaMize n) {
        int liha = LigaskiVecer.prvaMiza(LigaskiVecer.parMize(n.getMiza()));
        if (n.getMiza() == liha) {
            return liha;
        }
        LocalDateTime zdaj = NapravaPristop.zdaj();
        return napravaRepozitorij.neodklopljeneVecera(n.getIdVecer()).stream()
                .anyMatch(x -> x.getMiza() == liha && x.jeAktivna(zdaj)) ? liha : n.getMiza();
    }

    // ---------- kaj je na vrsti ----------

    /* Srecanje, ki je na vrsti na paru miz, in kaj pride za njim. */
    record Na(LigaskiVecer vecer, SrecanjeVecera mesto, Srecanje srecanje) {}

    private record Par(Na na, Srecanje nato, Srecanje zadnje, ZapisnikSrecanja zadnjiZapisnik) {}

    private Na naVrsti(NapravaMize n) {
        if (n.getIdVecer() == null) {
            throw new DomenskaIzjema(NapraveStoritev.NI_NA_MIZI);
        }
        LigaskiVecer v = vecer(n);
        if (!v.jeOdprt()) {
            throw new DomenskaIzjema(VECER_ZAKLJUCEN);
        }
        return par(v, LigaskiVecer.parMize(n.getMiza())).na();
    }

    private Par par(LigaskiVecer v, int par) {
        List<SrecanjeVecera> mesta = razpored.zaVecer(v.getId()).stream()
                .filter(m -> Integer.valueOf(par).equals(m.getPar())).toList();
        if (mesta.isEmpty()) {
            return new Par(null, null, null, null);
        }
        List<Long> idji = mesta.stream().map(SrecanjeVecera::getIdSrecanje).toList();
        Map<Long, Srecanje> srecanja = srecanjeRepozitorij.najdiLigaska(idji).stream()
                .collect(Collectors.toMap(Srecanje::getId, s -> s));
        Map<Long, ZapisnikSrecanja> zapisniki = osnutki.findAllById(idji).stream()
                .collect(Collectors.toMap(ZapisnikSrecanja::getIdSrecanje, z -> z));
        Na na = null;
        Srecanje nato = null;
        Srecanje zadnje = null;
        for (SrecanjeVecera m : mesta) {
            Srecanje s = srecanja.get(m.getIdSrecanje());
            ZapisnikSrecanja z = zapisniki.get(m.getIdSrecanje());
            if (s.getStatus() == StatusSrecanja.KONCANO || (z != null && z.getPrevzetOb() != null)) {
                if (na == null) {
                    zadnje = s;
                }
            } else if (na == null) {
                na = new Na(v, m, s);
            } else if (nato == null) {
                nato = s;
            }
        }
        return new Par(na, nato, zadnje, zadnje == null ? null : zapisniki.get(zadnje.getId()));
    }

    // ---------- odgovor ----------

    NapravaDto.Stanje stanje(NapravaMize n) {
        LigaskiVecer v = vecer(n);
        long cas = System.currentTimeMillis();
        if (!v.jeOdprt()) {
            return new NapravaDto.Stanje(n.getMiza(), ime(v), false, cas, null, null, VECER_ZAKLJUCEN, null);
        }
        int par = LigaskiVecer.parMize(n.getMiza());
        int miza1 = LigaskiVecer.prvaMiza(par);
        Par p = par(v, par);
        NapravaDto.Srecanje srecanje = null;
        NapravaDto.Zapisnik zap = null;
        Integer piseMiza = null;
        NacinTablic nacin = null;
        if (p.na() != null) {
            nacin = p.na().mesto().getNacin();
            Srecanje s = p.na().srecanje();
            if (nacin == NacinTablic.SODNIK) {
                srecanje = igre.dto(s, new IgreSrecanjaNaNapravi.Kraj(null, s.getLiga().getIme(), kolo(s), miza1,
                        miza1 + 1));
            } else {
                piseMiza = piseMiza(n);
                zap = zapisnikDto(s);
            }
        }
        boolean pise = nacin == NacinTablic.SODNIK || (piseMiza != null && piseMiza == n.getMiza());
        return new NapravaDto.Stanje(n.getMiza(), ime(v), true, cas, null, srecanje, null, null, null, null, false,
                new NapravaDto.Liga(par, miza1, miza1 + 1, nacin, pise, piseMiza, zap, napoved(p.nato()),
                        zadnje(p.zadnje(), p.zadnjiZapisnik())));
    }

    private NapravaDto.Zapisnik zapisnikDto(Srecanje s) {
        ZapisnikSrecanja z = osnutki.findById(s.getId()).orElse(null);
        Srecanje.Pravila pravila = s.pravila();
        FormatSrecanja format = pravila.format();
        boolean uradna = postavaRepozitorij.countBySrecanjeId(s.getId()) > 0;
        PregledSrecanjaNaTablici.Osnutek o = pregled.osnutek(s, z);
        Map<Long, List<NizVnos>> nizi = pregled.niziTekem(o.tekme());
        List<NapravaDto.TekmaZapisnika> tekme = o.tekme().stream().map(t -> new NapravaDto.TekmaZapisnika(t.getId(),
                t.getZaporedje(), t.getOznaka(), t.getTip() == TipTekmeSrecanja.DVOJICE,
                PregledSrecanjaNaTablici.idji(t.getIgralecDomaci(), t.getIgralecDomaci2()),
                PregledSrecanjaNaTablici.idji(t.getIgralecGost(), t.getIgralecGost2()),
                t.getStatus() == StatusTekmeSrecanja.KONCANA, t.getDobljeniNiziDomaci(), t.getDobljeniNiziGost(),
                nizi.getOrDefault(t.getId(), List.of()))).toList();
        int nizov = pravila.steviloNizov();
        return new NapravaDto.Zapisnik(s.getId(), s.getLiga().getIme(), kolo(s), s.getEkipaDomaci().prikazanoIme(),
                s.getEkipaGost().prikazanoIme(), nizov, nizov / 2 + 1, pravila.zmagZaSrecanje(),
                format.pozicijeDomaci(), format.pozicijeGost(), format.imaDvojice(),
                kader(s, StranEkipe.DOMACI, o.tekme()), kader(s, StranEkipe.GOST, o.tekme()),
                uradna || (z != null && z.postava(StranEkipe.DOMACI) != null),
                uradna || (z != null && z.postava(StranEkipe.GOST) != null),
                z != null && z.getRazkritaOb() != null, tekme,
                z == null || z.getStanje() == null ? null : o.stanje(), z == null ? 0 : z.getRazlicica(),
                o.odlocitve(), z == null ? 0 : z.getRazlicicaOdlocitev(), klic(z));
    }

    static VecerDto.Klic klic(ZapisnikSrecanja z) {
        return z == null || z.getKlicVrsta() == null ? null
                : new VecerDto.Klic(z.getKlicVrsta(), z.getKlicStran(), NapraveStoritev.vMilisekunde(z.getKlicOb()));
    }

    /* Kader ekipe in kdor je v tekmah, a ga v kadru ni vec (sicer bi zapisnik ostal brez
       imena). */
    private List<NapravaDto.Clan> kader(Srecanje s, StranEkipe stran, List<TekmaSrecanja> tekme) {
        boolean domaci = stran == StranEkipe.DOMACI;
        Map<Long, NapravaDto.Clan> clani = new LinkedHashMap<>();
        igre.clani(domaci ? s.getEkipaDomaci() : s.getEkipaGost()).forEach(c -> clani.put(c.id(), c));
        List<si.turnirko.modeli.Igralec> igralci = new ArrayList<>();
        for (TekmaSrecanja t : tekme) {
            igralci.add(domaci ? t.getIgralecDomaci() : t.getIgralecGost());
            igralci.add(domaci ? t.getIgralecDomaci2() : t.getIgralecGost2());
        }
        igralci.stream().filter(java.util.Objects::nonNull)
                .forEach(i -> clani.putIfAbsent(i.getId(), IgreSrecanjaNaNapravi.clan(i)));
        return List.copyOf(clani.values());
    }

    private static NapravaDto.Napoved napoved(Srecanje s) {
        if (s == null) {
            return null;
        }
        LocalDateTime termin = s.getPredvidenZacetek();
        return new NapravaDto.Napoved(s.getId(), s.getLiga().getIme(), s.getEkipaDomaci().prikazanoIme(),
                s.getEkipaGost().prikazanoIme(),
                termin == null || termin.toLocalTime().equals(LocalTime.MIDNIGHT) ? null : termin.format(URA));
    }

    /* Izid zadnjega srecanja para: cas je potrditev zapisnika ali konec zadnje tekme; brez
       obojega (izid je vpisal organizator) tablica zaslona izida ne kaze. */
    private NapravaDto.ZadnjeSrecanje zadnje(Srecanje s, ZapisnikSrecanja z) {
        if (s == null) {
            return null;
        }
        Optional<LocalDateTime> cas = z != null && z.getPotrjenOb() != null ? Optional.of(z.getPotrjenOb())
                : z != null && z.getPrevzetOb() != null ? Optional.of(z.getPrevzetOb())
                : potekRepozitorij.findAllById(tekmaRepozitorij.najdiZaSrecanje(s.getId()).stream()
                        .map(TekmaSrecanja::getId).toList()).stream()
                        .map(si.turnirko.modeli.PotekTekmeSrecanja::getKoncanoOb).filter(java.util.Objects::nonNull)
                        .max(LocalDateTime::compareTo);
        return cas.map(c -> new NapravaDto.ZadnjeSrecanje(s.getId(), s.getEkipaDomaci().prikazanoIme(),
                s.getEkipaGost().prikazanoIme(), s.getDobljeneDomaci(), s.getDobljeneGost(),
                NapraveStoritev.vMilisekunde(c), s.getStatus() != StatusSrecanja.KONCANO)).orElse(null);
    }

    /* »7. kolo« ali krog koncnice. */
    static String kolo(Srecanje s) {
        return s.jeKoncnica() ? KoncnicaStoritev.opisTekme(s) : s.getKolo() + ". kolo";
    }

    private LigaskiVecer vecer(NapravaMize n) {
        return vecerRepozitorij.findById(n.getIdVecer())
                .orElseThrow(() -> new NiNajdenoIzjema(NapraveStoritev.NI_NAPRAVE));
    }

    static String ime(LigaskiVecer v) {
        return v.getIme() == null ? LIGASKI_VECER : v.getIme();
    }
}
