/* Poslovna logika lig: konfiguracija lige, ekipe, kader in generiranje
   razporeda po kroznem sistemu. Prehodi stanj:
   PRIPRAVA (ureja se konfiguracija, ekipe, kader) -> V_TEKU (razpored
   generiran, srecanja tecejo) -> ZAKLJUCEN.

   Spremembe strukture (ekipe, format) so mozne le v PRIPRAVI, da se ze
   generiran razpored ne razveljavi. Kader na razpored ne vpliva, zato se sme
   dopolnjevati tudi med sezono (glej dodajVKader). */
package si.turnirko.storitve;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import si.turnirko.dto.DodatnoKoloDto;
import si.turnirko.dto.EkipaDto;
import si.turnirko.dto.EkipaImeVnos;
import si.turnirko.dto.EkipaVnos;
import si.turnirko.dto.KaderIgralecDto;
import si.turnirko.dto.KaderVnos;
import si.turnirko.dto.LestvicaDvojiceDto;
import si.turnirko.dto.LestvicaEkipeDto;
import si.turnirko.dto.LestvicaIgralcaLigeDto;
import si.turnirko.dto.LigaDto;
import si.turnirko.dto.LigaVnos;
import si.turnirko.dto.ParRazporedaDto;
import si.turnirko.dto.PrehodiVnos;
import si.turnirko.dto.RocniRazporedVnos;
import si.turnirko.dto.SrecanjeDto;
import si.turnirko.dto.TekmaIgralcaLigeDto;
import si.turnirko.dto.TerminiVnos;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.izjeme.NeveljavenVnosIzjema;
import si.turnirko.izjeme.NiNajdenoIzjema;
import si.turnirko.modeli.Ekipa;
import si.turnirko.modeli.Igralec;
import si.turnirko.modeli.KaderEkipe;
import si.turnirko.modeli.Klub;
import si.turnirko.modeli.Liga;
import si.turnirko.modeli.NacinTablic;
import si.turnirko.modeli.LigaDodatnoKolo;
import si.turnirko.modeli.PredlogaLige;
import si.turnirko.modeli.RavenTekmovanja;
import si.turnirko.modeli.Srecanje;
import si.turnirko.modeli.StatusSrecanja;
import si.turnirko.modeli.StatusTekmovanja;
import si.turnirko.modeli.StranEkipe;
import si.turnirko.modeli.TekmaSrecanja;
import si.turnirko.modeli.Uporabnik;
import si.turnirko.modeli.Vloga;
import si.turnirko.repozitoriji.EkipaRepozitorij;
import si.turnirko.repozitoriji.IgralecRepozitorij;
import si.turnirko.repozitoriji.KaderEkipeRepozitorij;
import si.turnirko.repozitoriji.KlubRepozitorij;
import si.turnirko.repozitoriji.LigaDodatnoKoloRepozitorij;
import si.turnirko.repozitoriji.LigaRepozitorij;
import si.turnirko.repozitoriji.SrecanjeRepozitorij;
import si.turnirko.repozitoriji.TekmaSrecanjaRepozitorij;
import si.turnirko.storitve.LestvicaLigeStoritev.Bilanca;
import si.turnirko.storitve.LestvicaLigeStoritev.BilanceLige;

@Service
public class LigaStoritev {

    /* Koliko lig sme hkrati stati na domaci strani. Sklop je povzetek in ne
       seznam: tretja liga potisne lestvico pod rob zaslona telefona. Meja je
       tu in ne v shemi, ker je stvar predstavitve (glej V17). */
    public static final int LIG_NA_DOMACI = 2;

    private final LigaRepozitorij ligaRepozitorij;
    private final EkipaRepozitorij ekipaRepozitorij;
    private final KaderEkipeRepozitorij kaderRepozitorij;
    private final SrecanjeRepozitorij srecanjeRepozitorij;
    private final LigaDodatnoKoloRepozitorij dodatnoKoloRepozitorij;
    private final TekmaSrecanjaRepozitorij tekmaSrecanjaRepozitorij;
    private final KlubRepozitorij klubRepozitorij;
    private final IgralecRepozitorij igralecRepozitorij;
    private final RazporedStoritev razporedStoritev;
    private final LestvicaLigeStoritev lestvicaLigeStoritev;
    private final SpremembeRatingaStoritev spremembeRatinga;
    private final LastnistvoStoritev lastnistvo;
    private final NarocninaStoritev narocnina;
    private final Zaklepi zaklepi;

    public LigaStoritev(LigaRepozitorij ligaRepozitorij,
                        EkipaRepozitorij ekipaRepozitorij,
                        KaderEkipeRepozitorij kaderRepozitorij,
                        SrecanjeRepozitorij srecanjeRepozitorij,
                        LigaDodatnoKoloRepozitorij dodatnoKoloRepozitorij,
                        TekmaSrecanjaRepozitorij tekmaSrecanjaRepozitorij,
                        KlubRepozitorij klubRepozitorij,
                        IgralecRepozitorij igralecRepozitorij,
                        RazporedStoritev razporedStoritev,
                        LestvicaLigeStoritev lestvicaLigeStoritev,
                        SpremembeRatingaStoritev spremembeRatinga,
                        LastnistvoStoritev lastnistvo,
                        NarocninaStoritev narocnina,
                        Zaklepi zaklepi) {
        this.ligaRepozitorij = ligaRepozitorij;
        this.ekipaRepozitorij = ekipaRepozitorij;
        this.kaderRepozitorij = kaderRepozitorij;
        this.srecanjeRepozitorij = srecanjeRepozitorij;
        this.dodatnoKoloRepozitorij = dodatnoKoloRepozitorij;
        this.tekmaSrecanjaRepozitorij = tekmaSrecanjaRepozitorij;
        this.klubRepozitorij = klubRepozitorij;
        this.igralecRepozitorij = igralecRepozitorij;
        this.razporedStoritev = razporedStoritev;
        this.lestvicaLigeStoritev = lestvicaLigeStoritev;
        this.spremembeRatinga = spremembeRatinga;
        this.lastnistvo = lastnistvo;
        this.narocnina = narocnina;
        this.zaklepi = zaklepi;
    }

    // ---------- Liga ----------

    @Transactional(readOnly = true)
    public List<LigaDto> vse() {
        Map<Long, PotekLige.Potek> poteki = potekPoLigah();
        Map<Long, LocalDate> aktivnosti = zadnjaAktivnostPoLigah();
        return ligaRepozitorij.najdiVse().stream()
                .map(l -> vDto(l, (int) ekipaRepozitorij.countByLigaId(l.getId()),
                        poteki.getOrDefault(l.getId(), PotekLige.Potek.PRAZEN),
                        aktivnosti.get(l.getId())))
                .toList();
    }

    @Transactional(readOnly = true)
    public LigaDto najdi(Long id) {
        Liga l = ligaRepozitorij.najdiZVisjo(id)
                .orElseThrow(() -> new NiNajdenoIzjema("Liga z id " + id + " ne obstaja."));
        return vDto(l, (int) ekipaRepozitorij.countByLigaId(id), potek(id), zadnjaAktivnostLige(id));
    }

    private static LigaDto vDto(Liga l, int steviloEkip, PotekLige.Potek potek, LocalDate zadnjaAktivnost) {
        PotekLige.Naslednje n = potek.naslednje();
        return LigaDto.iz(l, steviloEkip, potek.odigranaKola(), potek.vseh(),
                n == null ? null : new LigaDto.Naslednje(n.kolo(), n.datum()), zadnjaAktivnost);
    }

    /* Zadnja aktivnost (glej PotekLige.zadnjaAktivnost) za vse lige naenkrat - seznam
       lig jo potrebuje za vsako vrstico, poizvedba na ligo bi bila N+1. */
    private Map<Long, LocalDate> zadnjaAktivnostPoLigah() {
        Map<Long, List<PotekLige.Aktivnost>> poLigah = new HashMap<>();
        for (Object[] r : srecanjeRepozitorij.datumiAktivnostiPoLigah()) {
            poLigah.computeIfAbsent(((Number) r[0]).longValue(), k -> new ArrayList<>())
                    .add(aktivnostIzVrstice(r, 1));
        }
        LocalDate danes = PotekLige.danes();
        Map<Long, LocalDate> rezultat = new HashMap<>();
        poLigah.forEach((idLiga, srecanja) -> {
            LocalDate zadnja = PotekLige.zadnjaAktivnost(srecanja, danes);
            if (zadnja != null) {
                rezultat.put(idLiga, zadnja);
            }
        });
        return rezultat;
    }

    private LocalDate zadnjaAktivnostLige(Long idLiga) {
        List<PotekLige.Aktivnost> srecanja = new ArrayList<>();
        for (Object[] r : srecanjeRepozitorij.datumiAktivnostiLige(idLiga)) {
            srecanja.add(aktivnostIzVrstice(r, 0));
        }
        return PotekLige.zadnjaAktivnost(srecanja, PotekLige.danes());
    }

    /* Vrstica [.., predvidenZacetek, odigranOb]; "odmik" pove, kje se v vrstici
       zacne srecanje (skupinska poizvedba ima spredaj se id lige). */
    private static PotekLige.Aktivnost aktivnostIzVrstice(Object[] r, int odmik) {
        return new PotekLige.Aktivnost((LocalDateTime) r[odmik], (LocalDateTime) r[odmik + 1]);
    }

    /* Potek rednega dela lige (odigrana kola, naslednje kolo) po istem pravilu
       kot domaca stran - glej PotekLige. */
    private PotekLige.Potek potek(Long idLiga) {
        List<PotekLige.Termin> termini = new ArrayList<>();
        for (Object[] r : srecanjeRepozitorij.terminiRednegaDela(idLiga)) {
            termini.add(termin(r, 0));
        }
        return PotekLige.izracunaj(termini, PotekLige.danes());
    }

    private Map<Long, PotekLige.Potek> potekPoLigah() {
        Map<Long, List<PotekLige.Termin>> poLigah = new HashMap<>();
        for (Object[] r : srecanjeRepozitorij.terminiRednegaDelaPoLigah()) {
            poLigah.computeIfAbsent(((Number) r[0]).longValue(), k -> new ArrayList<>()).add(termin(r, 1));
        }
        LocalDate danes = PotekLige.danes();
        Map<Long, PotekLige.Potek> rezultat = new HashMap<>();
        poLigah.forEach((idLiga, termini) -> rezultat.put(idLiga, PotekLige.izracunaj(termini, danes)));
        return rezultat;
    }

    /* Vrstica [.., kolo, status, predvidenZacetek]; "odmik" pove, kje se v
       vrstici zacne kolo (skupinska poizvedba cez vse lige ima spredaj se id). */
    /* Vrstica poizvedbe terminiRednegaDela: [kolo, status, zacetek, izvirnoKolo,
       cakaNaTermin]. */
    private static PotekLige.Termin termin(Object[] r, int odmik) {
        int kolo = ((Number) r[odmik]).intValue();
        Integer izvirno = r[odmik + 3] == null ? null : ((Number) r[odmik + 3]).intValue();
        return new PotekLige.Termin(kolo, (StatusSrecanja) r[odmik + 1],
                (LocalDateTime) r[odmik + 2], false,
                izvirno != null && izvirno != kolo, Boolean.TRUE.equals(r[odmik + 4]));
    }

    @Transactional
    public LigaDto ustvari(LigaVnos v) {
        Liga liga = new Liga();
        uporabiVnos(liga, v);
        // organizator sme ustvariti samo toliko lig na sezono, kolikor
        // dovoljuje njegov paket; admin ni organizator in sem ne pride
        Uporabnik jaz = lastnistvo.trenutni();
        if (jaz != null && jaz.getVloga() == Vloga.ORGANIZATOR) {
            narocnina.preveriOmejitevLige(jaz);
        }
        // zabelezi lastnika (organizator oz. admin, ki jo ustvarja)
        lastnistvo.oznaciLastnika(liga);
        liga = ligaRepozitorij.save(liga);
        /* Mesto v piramidi sme organizator vpisati ze ob nastanku (Savinja
           liga B ve, da je pod A, preden ima ekipe) - v isti transakciji, da
           liga ne nastane brez prehodov, ce jih povezava zavrne. */
        if (v.prehodi() != null) {
            return nastaviPrehode(liga.getId(), v.prehodi());
        }
        return LigaDto.iz(liga, 0);
    }

    @Transactional
    public LigaDto uredi(Long id, LigaVnos v) {
        lastnistvo.preveriLigaPoId(id);
        Liga liga = ligaRepozitorij.findById(id)
                .orElseThrow(() -> new NiNajdenoIzjema("Liga z id " + id + " ne obstaja."));
        if (liga.getStatus() != StatusTekmovanja.PRIPRAVA) {
            throw new DomenskaIzjema("Ligo je mogoce urejati samo, dokler je v pripravi.");
        }
        uporabiVnos(liga, v);
        liga = ligaRepozitorij.save(liga);
        return LigaDto.iz(liga, (int) ekipaRepozitorij.countByLigaId(id));
    }

    /* Liga na domaci strani: uredniska odlocitev, katero tekmovanje je izlozba
       zveze.

       Kot prehodi in termini kol NI del "uredi": pravila se ob generiranju
       razporeda zaklenejo, ligo na domaci strani pa je treba zamenjati prav
       takrat, ko tece. Iz istega razloga tu ni preverbe lastnistva -
       organizator sme svojo ligo, domaca stran pa ni njegova; koncno tocko
       varnostna veriga omeji na ADMIN.

       Meja LIG_NA_DOMACI se preveri tu in ne v shemi: pogoj cez vec vrstic bi
       v SQLite terjal prozilec, sporocilo pa mora povedati, katera liga je na
       poti (drugace admin ugiba, kaj mora odkljukati). */
    @Transactional
    public LigaDto nastaviNaDomaci(Long id, boolean naDomaci) {
        Liga liga = ligaRepozitorij.findById(id)
                .orElseThrow(() -> new NiNajdenoIzjema("Liga z id " + id + " ne obstaja."));

        if (naDomaci && !liga.isNaDomaci()) {
            // dve hkratni kljukici bi sicer obe videli eno prosto mesto
            zaklepi.zakleni(Zaklepi.Vrsta.DOMACA_STRAN, 0);
            List<Liga> ze = ligaRepozitorij.najdiNaDomaci();
            if (ze.size() >= LIG_NA_DOMACI) {
                throw new DomenskaIzjema("Na domaci strani sta lahko najvec "
                        + LIG_NA_DOMACI + " ligi. Najprej odstrani eno od teh: "
                        + ze.stream().map(Liga::getIme).collect(Collectors.joining(", ")) + ".");
            }
        }

        liga.setNaDomaci(naDomaci);
        liga = ligaRepozitorij.save(liga);
        /* Zastavica se preklaplja sredi sezone, zato kol ne smemo zanemariti -
           odgovor je isti pogled kot pri najdi() (enako kot nastaviPrehode). */
        return vDto(liga, (int) ekipaRepozitorij.countByLigaId(id), potek(id), zadnjaAktivnostLige(id));
    }

    /* Privzeti nacin vodenja s tablicami (V91): ekipi sami v zapisnik ali sodnik na vsaki
       mizi. Kot prehodi ni pravilo tekmovanja, zato velja v vsakem stanju lige; srecanja,
       ki so ze v veceru, obdrzijo svoj nacin. */
    @Transactional
    public LigaDto nastaviNacinTablic(Long id, NacinTablic nacin) {
        lastnistvo.preveriLigaPoId(id);
        Liga liga = ligaRepozitorij.findById(id)
                .orElseThrow(() -> new NiNajdenoIzjema("Liga z id " + id + " ne obstaja."));
        liga.setNacinTablic(nacin);
        return vDto(liga, (int) ekipaRepozitorij.countByLigaId(id), potek(id), zadnjaAktivnostLige(id));
    }

    /* Mesto lige v piramidi (visja liga, nizje lige, koliko napreduje/izpade).

       Namenoma NI del "uredi": pravila lige so po generiranju razporeda
       zaklenjena, ker bi popravek razveljavil odigrano, povezave med ligami pa
       na razpored ne vplivajo - so opis sezone in jih je treba smeti popraviti
       tudi sredi tekmovanja (npr. ko nastane nova nizja liga).

       Nizje lige nosijo povezavo v SVOJEM stolpcu, zato jih tu spreminjamo -
       in zato mora imeti urejevalec pravico tudi nad njimi.

       Uvozena liga je sicer samo za branje, piramido pa sme dobiti: vir
       povezav med ligami ne pozna, zato jih uvoz ne more prenesti in jih ne
       bo povozil (preveriLigaZaOpis). */
    @Transactional
    public LigaDto nastaviPrehode(Long id, PrehodiVnos v) {
        lastnistvo.preveriLigaZaOpis(id);
        Liga liga = ligaRepozitorij.findById(id)
                .orElseThrow(() -> new NiNajdenoIzjema("Liga z id " + id + " ne obstaja."));

        liga.setStNapreduje(v.stNapreduje() != null ? Math.max(0, v.stNapreduje()) : 0);
        liga.setStIzpade(v.stIzpade() != null ? Math.max(0, v.stIzpade()) : 0);
        liga.setStKvalifikacijeGor(v.stKvalifikacijeGor() != null ? Math.max(0, v.stKvalifikacijeGor()) : 0);
        liga.setStKvalifikacijeDol(v.stKvalifikacijeDol() != null ? Math.max(0, v.stKvalifikacijeDol()) : 0);

        if (v.idVisjaLiga() != null) {
            if (v.idVisjaLiga().equals(id)) {
                throw new NeveljavenVnosIzjema("Liga ne more biti sama sebi nadrejena.");
            }
            liga.setVisjaLiga(ligaRepozitorij.findById(v.idVisjaLiga()).orElseThrow(
                    () -> new NiNajdenoIzjema("Visja liga z id " + v.idVisjaLiga() + " ne obstaja.")));
        } else {
            liga.setVisjaLiga(null);
        }

        List<Liga> spremenjene = new ArrayList<>();
        spremenjene.add(liga);

        // null = odjemalec nizjih lig ne ureja; prazen seznam = nobene ni
        if (v.idNizjeLige() != null) {
            Set<Long> zelene = new LinkedHashSet<>(v.idNizjeLige());
            if (zelene.contains(id)) {
                throw new NeveljavenVnosIzjema("Liga ne more biti sama sebi podrejena.");
            }
            for (Liga obstojeca : ligaRepozitorij.najdiNizje(id)) {
                // kar je bilo spodaj in v novem izboru ni vec, se odveze
                if (!zelene.remove(obstojeca.getId())) {
                    lastnistvo.preveriLigaZaOpis(obstojeca.getId());
                    obstojeca.setVisjaLiga(null);
                    spremenjene.add(obstojeca);
                }
            }
            for (Long idNizja : zelene) {
                Liga nizja = ligaRepozitorij.findById(idNizja)
                        .orElseThrow(() -> new NiNajdenoIzjema("Liga z id " + idNizja + " ne obstaja."));
                lastnistvo.preveriLigaZaOpis(idNizja);
                nizja.setVisjaLiga(liga);
                spremenjene.add(nizja);
            }
        }

        for (Liga s : spremenjene) {
            preveriBrezKroga(s);
            preveriZunajKvalifikacij(s);
        }
        ligaRepozitorij.saveAll(spremenjene);
        /* Prehode je mogoce urejati tudi sredi sezone, zato tu kol ne smemo
           zanemariti - odgovor je isti pogled kot pri najdi(). */
        return vDto(liga, (int) ekipaRepozitorij.countByLigaId(id), potek(id), zadnjaAktivnostLige(id));
    }

    /* Rocni termini kol: termin kola dobijo vsa njegova srecanja, liga z urami
       srecanj pa lahko vsakemu srecanju popravi se svojega (obvelja za
       terminom kola). Kot prehodi in za razliko od pravil to NI zaklenjeno s
       stanjem lige - kolo se prestavi tudi sredi sezone.

       Seme (zacetek prvega kola, razmik, ure) ostane, kakrsno je bilo: opisuje
       nacrt ob nastanku lige in je privzetek za polnjenje v vmesniku, ne pa
       zapis o tem, kdaj se kolo dejansko igra.

       PRESTAVITEV srecanja (V47) je del istega vnosa, ker je tudi ona termin:
       srecanje se igra v drugem kolu ali pa novega termina se nima. Vrstni red
       dela je pomemben: najprej prestavitve (kolo srecanja je zdaj tisto, v
       katerem se igra), nato termini kol za srecanja v njih in nazadnje
       izrecni zacetki srecanj, ki obveljajo. Srecanje, ki ga vnos ne nasteje,
       zato dobi termin kola, v katerem je; nastetemu obvelja njegov zacetek
       (tudi null = brez termina).

       DODANA KOLA (V86) se uskladijo pred vsem drugim, ker sme isti vnos kolo
       dodati in vanj srecanje ze prestaviti. */
    @Transactional
    public List<SrecanjeDto> nastaviTermine(Long id, TerminiVnos v) {
        lastnistvo.preveriLigaPoId(id);
        if (!ligaRepozitorij.existsById(id)) {
            throw new NiNajdenoIzjema("Liga z id " + id + " ne obstaja.");
        }
        Map<Integer, LocalDateTime> poKolih = new HashMap<>();
        Set<Integer> nasteta = new HashSet<>();
        for (TerminiVnos.TerminKola t : v.kola()) {
            if (!nasteta.add(t.kolo())) {
                throw new NeveljavenVnosIzjema("Kolo " + t.kolo() + " je v seznamu dvakrat.");
            }
            // null je veljaven vnos (kolo termin izgubi), zato loceno od "kolo ni nasteto"
            poKolih.put(t.kolo(), t.zacetek());
        }
        Map<Long, TerminiVnos.TerminSrecanja> poSrecanjih = new HashMap<>();
        for (TerminiVnos.TerminSrecanja t : v.srecanja() != null ? v.srecanja() : List.<TerminiVnos.TerminSrecanja>of()) {
            if (poSrecanjih.containsKey(t.id())) {
                throw new NeveljavenVnosIzjema("Srecanje z id " + t.id() + " je v seznamu dvakrat.");
            }
            poSrecanjih.put(t.id(), t);
        }

        // termin kola je last rednega dela; tekme koncnice imajo vsaka svoj
        // termin (KoncnicaStoritev.nastaviTermin)
        List<Srecanje> srecanja = srecanjeRepozitorij.najdiRednaZaLigo(id);
        if (srecanja.isEmpty()) {
            throw new DomenskaIzjema("Termine je mogoce vpisati sele, ko je razpored generiran.");
        }
        /* Kolo je znano, ce se v njem srecanje igra ALI ga je zreb dodelil
           srecanju, ki se igra drugje - kolo, iz katerega so se vsa srecanja
           izselila, je se vedno kolo lige in vanj se da vrniti. */
        Set<Integer> obstojeca = new HashSet<>();
        for (Srecanje s : srecanja) {
            obstojeca.add(s.getKolo());
            if (s.getIzvirnoKolo() != null) {
                obstojeca.add(s.getIzvirnoKolo());
            }
        }
        Set<Integer> odstranjenaKola = uskladiDodatnaKola(id, v.dodatnaKola(), srecanja, nasteta);
        for (LigaDodatnoKolo k : dodatnoKoloRepozitorij.findByIdLigaOrderByKolo(id)) {
            obstojeca.add(k.getKolo());
            /* Termin kola dobijo srecanja samo, ce vnos dodana kola nasteje;
               sicer bi popravek enega datuma prepisal ure srecanj v njih. */
            if (v.dodatnaKola() != null) {
                poKolih.put(k.getKolo(), k.getZacetek());
            }
        }
        for (Integer kolo : nasteta) {
            if (!obstojeca.contains(kolo)) {
                throw new NeveljavenVnosIzjema("Liga nima " + kolo + ". kola.");
            }
        }
        Set<Long> obstojecaSrecanja = srecanja.stream().map(Srecanje::getId).collect(Collectors.toSet());
        for (TerminiVnos.TerminSrecanja t : poSrecanjih.values()) {
            if (!obstojecaSrecanja.contains(t.id())) {
                throw new NeveljavenVnosIzjema("Srecanje z id " + t.id() + " ni srecanje rednega dela te lige.");
            }
            boolean caka = Boolean.TRUE.equals(t.cakaNaTermin());
            if (!caka && t.kolo() != null && !obstojeca.contains(t.kolo())) {
                throw new NeveljavenVnosIzjema("Liga nima " + t.kolo() + ". kola.");
            }
        }

        Set<Long> spremenjena = new HashSet<>();
        Map<Long, LocalDateTime> prejZacetek = new HashMap<>();
        Map<Long, Integer> prejKolo = new HashMap<>();
        for (Srecanje s : srecanja) {
            prejZacetek.put(s.getId(), s.getPredvidenZacetek());
            prejKolo.put(s.getId(), s.getKolo());
            TerminiVnos.TerminSrecanja t = poSrecanjih.get(s.getId());
            if (t != null) {
                uporabiPrestavitev(s, t);
            }
            /* Preverba sele po prestavitvi: isti vnos sme srecanje iz kola
               umakniti in kolo odstraniti. */
            if (odstranjenaKola.contains(s.getKolo())) {
                throw new NeveljavenVnosIzjema(s.getKolo() + ". kola ni mogoce odstraniti: v njem je srecanje "
                        + s.getEkipaDomaci().prikazanoIme() + " : " + s.getEkipaGost().prikazanoIme() + ".");
            }
        }
        for (Srecanje s : srecanja) {
            // srecanje brez termina ne sodi v noben dan, tudi v dan svojega kola ne
            if (s.isCakaNaTermin()) {
                continue;
            }
            if (poKolih.containsKey(s.getKolo())) {
                s.setPredvidenZacetek(poKolih.get(s.getKolo()));
            }
            TerminiVnos.TerminSrecanja t = poSrecanjih.get(s.getId());
            if (t != null) {
                s.setPredvidenZacetek(t.zacetek());
            }
        }
        for (Srecanje s : srecanja) {
            if (!Objects.equals(prejZacetek.get(s.getId()), s.getPredvidenZacetek())
                    || prejKolo.get(s.getId()) != s.getKolo()) {
                spremenjena.add(s.getId());
            }
        }
        preveriHkratnaSrecanja(srecanja, spremenjena);
        srecanjeRepozitorij.saveAll(srecanja);
        return srecanja.stream()
                .sorted(Comparator.comparingInt(Srecanje::getKolo)
                        .thenComparing(Srecanje::getPredvidenZacetek, Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(Srecanje::getId))
                .map(SrecanjeDto::iz)
                .toList();
    }

    /* Kola, ki jih je organizator dodal na konec razporeda (V86). Bere jih samo
       tisti, ki sme ligo urejati: prazno kolo gledalcu ni del razporeda. */
    @Transactional(readOnly = true)
    public List<DodatnoKoloDto> dodatnaKola(Long id) {
        lastnistvo.preveriLigaPoId(id);
        return dodatnoKoloRepozitorij.findByIdLigaOrderByKolo(id).stream()
                .map(DodatnoKoloDto::iz)
                .toList();
    }

    /* Zapisana dodana kola izenaci z vnosom in vrne stevilke odstranjenih (zanje
       klicatelj po prestavitvah preveri, da so prazna).

       Stevilka nadaljuje zreb brez vrzeli: kolo iz zreba svoj obstoj dokazuje s
       srecanji, zato ga tu ni mogoce ne dodati ne odstraniti, vrzel pa bi v
       razporedu pokazala kolo, ki ga ni. */
    private Set<Integer> uskladiDodatnaKola(Long idLiga, List<TerminiVnos.DodatnoKolo> vnos,
                                            List<Srecanje> srecanja, Set<Integer> kolaVnosa) {
        if (vnos == null) {
            return Set.of();
        }
        int zadnjeIzZreba = srecanja.stream()
                .mapToInt(s -> s.getIzvirnoKolo() != null ? s.getIzvirnoKolo() : s.getKolo())
                .max().orElse(0);
        Map<Integer, LocalDateTime> nova = new TreeMap<>();
        for (TerminiVnos.DodatnoKolo k : vnos) {
            if (nova.put(k.kolo(), k.zacetek()) != null || kolaVnosa.contains(k.kolo())) {
                throw new NeveljavenVnosIzjema("Kolo " + k.kolo() + " je v seznamu dvakrat.");
            }
        }
        int pricakovano = zadnjeIzZreba;
        for (Integer kolo : nova.keySet()) {
            pricakovano++;
            if (kolo <= zadnjeIzZreba) {
                throw new NeveljavenVnosIzjema(kolo + ". kolo je ze v razporedu, zato ga ni mogoce dodati.");
            }
            if (kolo != pricakovano) {
                throw new NeveljavenVnosIzjema("Dodana kola morajo teci brez vrzeli: pred " + kolo
                        + ". kolom manjka " + pricakovano + ". kolo.");
            }
        }

        Set<Integer> odstranjena = new HashSet<>();
        for (LigaDodatnoKolo obstojece : dodatnoKoloRepozitorij.findByIdLigaOrderByKolo(idLiga)) {
            LocalDateTime zacetek = nova.remove(obstojece.getKolo());
            if (zacetek == null) {
                odstranjena.add(obstojece.getKolo());
                dodatnoKoloRepozitorij.delete(obstojece);
            } else {
                obstojece.setZacetek(zacetek);
            }
        }
        nova.forEach((kolo, zacetek) ->
                dodatnoKoloRepozitorij.save(new LigaDodatnoKolo(idLiga, kolo, zacetek)));
        // branje za tem mora videti novo stanje, ne zapisov pred uskladitvijo
        dodatnoKoloRepozitorij.flush();
        return odstranjena;
    }

    /* Kolo in razlog enega srecanja iz vnosa; zacetek obdela klicatelj.

       Srecanje, ki trenutno caka na termin in dobi zacetek, se vrne v kolo, v
       katerem je (kolo iz zreba), tudi ce vnos kola ne pove. Razlog: prazen niz
       ga zbrise, "ni podan" (null) ga pusti - vmesnik ob navadnem popravku ure
       razloga ne nosi. */
    private static void uporabiPrestavitev(Srecanje s, TerminiVnos.TerminSrecanja t) {
        String razlog = t.razlog() == null ? null : t.razlog().strip();
        if (Boolean.TRUE.equals(t.cakaNaTermin())) {
            /* Srecanje, ki ima izid ali je v teku, se je ze igralo: njegov dan
               je znan, brez dne pa bi ostal izid, ki ga razpored ne bi nikjer
               pokazal. Premakne se v kolo, ne pusti brez termina. */
            if (s.getStatus() != StatusSrecanja.RAZPORED) {
                throw new NeveljavenVnosIzjema("Srecanje " + s.getEkipaDomaci().prikazanoIme() + " : "
                        + s.getEkipaGost().prikazanoIme() + " je ze zacelo, zato ne more cakati na termin.");
            }
            s.zacniCakatiNaTermin(razlog == null || razlog.isEmpty() ? null : razlog);
            return;
        }
        Integer novoKolo = t.kolo();
        if (novoKolo == null && s.isCakaNaTermin() && t.zacetek() != null) {
            novoKolo = s.getKolo();
        }
        if (novoKolo != null && (novoKolo != s.getKolo() || s.isCakaNaTermin())) {
            s.prestaviVKolo(novoKolo, razlog == null || razlog.isEmpty() ? null : razlog);
        } else if (razlog != null) {
            s.nastaviRazlog(razlog.isEmpty() ? null : razlog);
        }
    }

    /* Ekipa ne more igrati dveh srecanj hkrati. Pri kolu kroznega sistema se to
       ne more zgoditi (ekipa v kolu igra enkrat), pri ligi z urami pa en sam
       zamenjan cas postavi obe srecanja ekipe na 18.30.

       Steje le dolocena ura (00:00 = ura ni dolocena) in samo trk, v katerem je
       vsaj eno srecanje spremenil ta vnos - star zapis ne sme ustaviti popravka
       kola, ki z njim nima nic. */
    private static void preveriHkratnaSrecanja(List<Srecanje> srecanja, Set<Long> spremenjena) {
        Map<String, Srecanje> zasedeno = new HashMap<>();
        for (Srecanje s : srecanja) {
            LocalDateTime cas = s.getPredvidenZacetek();
            if (cas == null || cas.toLocalTime().equals(LocalTime.MIDNIGHT)) {
                continue;
            }
            for (Ekipa e : List.of(s.getEkipaDomaci(), s.getEkipaGost())) {
                Srecanje drugo = zasedeno.putIfAbsent(e.getId() + "|" + cas, s);
                if (drugo != null && (spremenjena.contains(s.getId()) || spremenjena.contains(drugo.getId()))) {
                    String kola = drugo.getKolo() == s.getKolo()
                            ? s.getKolo() + ". kolo"
                            : drugo.getKolo() + ". in " + s.getKolo() + ". kolo";
                    throw new NeveljavenVnosIzjema("Ekipa " + e.prikazanoIme() + " bi " + cas.getDayOfMonth()
                            + ". " + cas.getMonthValue() + ". ob " + oblikujUro(cas.toLocalTime())
                            + " igrala dve srecanji hkrati (" + kola + ").");
                }
            }
        }
    }

    private static String oblikujUro(LocalTime ura) {
        return ura.getHour() + "." + String.format("%02d", ura.getMinute());
    }

    @Transactional
    public void zbrisi(Long id) {
        lastnistvo.preveriLigaPoId(id);
        Liga liga = ligaRepozitorij.findById(id)
                .orElseThrow(() -> new NiNajdenoIzjema("Liga z id " + id + " ne obstaja."));
        if (srecanjeRepozitorij.existsByLigaId(id)) {
            throw new DomenskaIzjema("Lige z generiranim razporedom ni mogoce izbrisati.");
        }
        for (Ekipa e : ekipaRepozitorij.najdiZaLigo(id)) {
            kaderRepozitorij.deleteAll(kaderRepozitorij.najdiZaEkipo(e.getId()));
        }
        ekipaRepozitorij.deleteAll(ekipaRepozitorij.najdiZaLigo(id));
        ligaRepozitorij.delete(liga);
    }

    // ---------- Ekipe ----------

    /* Vrstni red seznama je odvisen od tega, kaj seznam JE. Pri navadni ligi je
       to šifrant prijavljenih in se bere po abecedi; pri ligi z enakomerno
       razvrstitvijo pa jakostna lestvica, iz katere zreb sestavi pare - tam bi
       abecedni izpis skril prav tisto, kar organizator ureja. */
    @Transactional(readOnly = true)
    public List<EkipaDto> ekipe(Long idLiga) {
        Map<Long, Integer> velikostKadra = new HashMap<>();
        for (Object[] r : kaderRepozitorij.steviloPoEkipah(idLiga)) {
            velikostKadra.put(((Number) r[0]).longValue(), ((Number) r[1]).intValue());
        }
        return ekipeVPravemRedu(idLiga).stream()
                .map(e -> EkipaDto.iz(e, velikostKadra.getOrDefault(e.getId(), 0)))
                .toList();
    }

    private List<Ekipa> ekipeVPravemRedu(Long idLiga) {
        boolean poJakosti = ligaRepozitorij.findById(idLiga)
                .map(Liga::isEnakomernaRazvrstitev)
                .orElse(false);
        return poJakosti
                ? ekipaRepozitorij.najdiZaLigoPoJakosti(idLiga)
                : ekipaRepozitorij.najdiZaLigo(idLiga);
    }

    /* Jakostni vrstni red ekip lige. Pricakuje VSE ekipe natanko enkrat - delni
       seznam bi tiho pustil koga brez mesta, po mestih pa tece razdelitev na
       pare in celoten zreb (isto pravilo kot IzborStoritev.shraniVrstniRed).

       Vezano na PRIPRAVO: po zrebu bi bila sprememba mest brez ucinka, ker je
       razpored ze zapisan, in bi trdila nekaj, kar ni res. */
    @Transactional
    public List<EkipaDto> shraniVrstniRedEkip(Long idLiga, List<Long> idjiEkipPoVrsti) {
        lastnistvo.preveriLigaPoId(idLiga);
        Liga liga = ligaRepozitorij.findById(idLiga)
                .orElseThrow(() -> new NiNajdenoIzjema("Liga z id " + idLiga + " ne obstaja."));
        preveriVPripravi(liga);

        List<Ekipa> ekipe = ekipaRepozitorij.najdiZaLigoPoJakosti(idLiga);
        Map<Long, Ekipa> poId = new HashMap<>();
        for (Ekipa e : ekipe) {
            poId.put(e.getId(), e);
        }

        Set<Long> videne = new LinkedHashSet<>();
        List<Ekipa> urejene = new ArrayList<>();
        for (Long idEkipa : idjiEkipPoVrsti) {
            Ekipa ekipa = poId.get(idEkipa);
            if (ekipa == null) {
                throw new NeveljavenVnosIzjema(
                        "Ekipa z id " + idEkipa + " ni prijavljena v to ligo.");
            }
            if (!videne.add(idEkipa)) {
                throw new NeveljavenVnosIzjema(
                        "Ekipa z id " + idEkipa + " se v vrstnem redu pojavi veckrat.");
            }
            urejene.add(ekipa);
        }
        if (videne.size() != ekipe.size()) {
            throw new NeveljavenVnosIzjema("Vrstni red mora vsebovati vse ekipe lige ("
                    + ekipe.size() + "), prejetih pa je " + videne.size() + ".");
        }

        prestevilci(urejene);
        Map<Long, Integer> velikostKadra = new HashMap<>();
        for (Object[] r : kaderRepozitorij.steviloPoEkipah(idLiga)) {
            velikostKadra.put(((Number) r[0]).longValue(), ((Number) r[1]).intValue());
        }
        return urejene.stream()
                .map(e -> EkipaDto.iz(e, velikostKadra.getOrDefault(e.getId(), 0)))
                .toList();
    }

    /* Mesta zapise od 1 naprej. Enolicnost mest v ligi stoji na tem, da se
       vedno prestevilci CEL seznam - zato je shema (za razliko od zaporedne
       stevilke ekipe) ne vsiljuje z indeksom. Kliceta jo tudi dodajanje in
       odstranjevanje ekipe, da so mesta v ligi vedno strnjen niz 1..N. */
    private void prestevilci(List<Ekipa> poVrsti) {
        int mesto = 1;
        for (Ekipa e : poVrsti) {
            e.setStNosilca(mesto++);
        }
        ekipaRepozitorij.saveAll(poVrsti);
    }

    /* Ekipo je mogoce prijaviti na dva nacina:

       KLUBSKA (idKlub izpolnjen) - nastop kluba iz registra; zaporedna jo loci
       od drugih ekip istega kluba, ime je neobvezno.

       PROSTA (idKlub prazen) - zasedba, ki kluba nima in ga ne bo dobila
       (rekreacijske, medpodjetniske lige). Zivi samo v tej ligi, zato registra
       klubov ne zasuje z enkratnimi zapisi; poimenuje jo lastno ime, ki je
       zato obvezno. Kader ostane skupen register igralcev - prosta je ekipa,
       ne igralci. */
    @Transactional
    public EkipaDto dodajEkipo(Long idLiga, EkipaVnos v) {
        lastnistvo.preveriLigaPoId(idLiga);
        Liga liga = ligaRepozitorij.findById(idLiga)
                .orElseThrow(() -> new NiNajdenoIzjema("Liga z id " + idLiga + " ne obstaja."));
        preveriVPripravi(liga);

        String ime = v.ime() != null && !v.ime().isBlank() ? v.ime().trim() : null;
        List<Ekipa> obstojece = ekipaRepozitorij.najdiZaLigo(idLiga);

        Klub klub = null;
        int zaporedna = 1;
        if (v.idKlub() != null) {
            klub = klubRepozitorij.findById(v.idKlub())
                    .orElseThrow(() -> new NiNajdenoIzjema("Klub z id " + v.idKlub() + " ne obstaja."));
            zaporedna = v.zaporedna() != null ? v.zaporedna() : naslednjaZaporedna(obstojece, klub.getId());
            if (zaporedna < 1) {
                throw new NeveljavenVnosIzjema("Zaporedna stevilka ekipe mora biti vsaj 1.");
            }
            if (ekipaRepozitorij.existsByLigaIdAndKlubIdAndZaporedna(idLiga, klub.getId(), zaporedna)) {
                throw new DomenskaIzjema("Ekipa " + klub.getIme() + " " + zaporedna + " v tej ligi ze obstaja.");
            }
        } else if (ime == null) {
            throw new NeveljavenVnosIzjema("Ekipa brez kluba mora imeti ime.");
        }

        /* V razporedu, na lestvici in v zapisniku se ekipi locita samo po
           prikazanem imenu - dve enaki bi bili gledalcu nelocljivi. Zato se
           preveri prikazano ime in ne le (klub, zaporedna): odslej ima lastno
           ime lahko tudi klubska ekipa in trk je mogoc cez oba tipa. */
        String prikazano = ime != null ? ime : klub.getIme() + " " + zaporedna;
        if (obstojece.stream().anyMatch(e -> e.prikazanoIme().equalsIgnoreCase(prikazano))) {
            throw new DomenskaIzjema("Ekipa \"" + prikazano + "\" v tej ligi ze obstaja.");
        }

        Ekipa ekipa = ekipaRepozitorij.save(new Ekipa(liga, klub, zaporedna, ime));
        /* Nova ekipa gre na dno jakostne lestvice: kam sodi, ve samo
           organizator, in dokler tega ne pove, je edino posteno mesto zadnje.
           Prestevilcimo cel seznam in ne vpisemo le naslednje stevilke: lige od
           prej mest nimajo (stolpec je iz V16) in prvi vpis jih tako uredi po
           vrstnem redu prijave, namesto da bi nova ekipa z mestom 1 pristala
           pred njimi. Mesta dobi tudi liga brez enakomerne razvrstitve - tam
           nicesar ne pomenijo, zato pa je lestvica ze pripravljena, ce
           organizator oznako prizge. */
        ekipaRepozitorij.flush();
        prestevilci(ekipaRepozitorij.najdiZaLigoPoJakosti(idLiga));
        // za DTO potrebujemo klub (nalozen); ponovno preberi z join fetch
        return EkipaDto.iz(ekipaRepozitorij.najdiZKlubomInLigo(ekipa.getId()).orElseThrow(), 0);
    }

    /* Preimenovanje ekipe je dovoljeno v VSAKEM stanju lige, tudi ko ta tece ali
       je ze zakljucena. Ime ni pravilo tekmovanja: razpored je razpored ekip
       (id-jev), lestvica, zapisniki in rating ga ne berejo, ime se bere sproti
       iz ekipe. Napako v imenu pa organizator opazi prav, ko so ekipe ze
       razposlane in se igra - odstranitev in ponoven vpis ekipe takrat ni vec
       mogoca (preveriVPripravi).

       Spremeni se samo LASTNO ime; klub in zaporedna ostaneta. Prazno ime pri
       klubski ekipi jo vrne na "Klub N".

       Kvalifikacije med ligami imajo KOPIJE ekip obeh lig (KvalifikacijeStoritev)
       in z izvirnikom nimajo druge zveze kot enak klub, zaporedno in ime. Kopija,
       ki je se enaka izvirniku, se preimenuje z njim - drugace bi liga
       kvalifikacij do konca kazala staro ime. Kopija, ki jo je kdo ze
       preimenoval sam, se ne dotakne. */
    @Transactional
    public EkipaDto preimenujEkipo(Long idEkipa, EkipaImeVnos v) {
        lastnistvo.preveriPoEkipi(idEkipa);
        Ekipa ekipa = ekipaRepozitorij.najdiZKlubomInLigo(idEkipa)
                .orElseThrow(() -> new NiNajdenoIzjema("Ekipa z id " + idEkipa + " ne obstaja."));
        Long idLiga = ekipa.getLiga().getId();

        String staroIme = ekipa.getIme();
        String novoIme = PravilaImenaEkipe.preberi(ekipa, v.ime());
        if (!Objects.equals(staroIme, novoIme)) {
            PravilaImenaEkipe.preveriEnolicno(ekipa, PravilaImenaEkipe.prikazano(ekipa, novoIme),
                    ekipaRepozitorij.najdiZaLigoNeurejene(idLiga), "v tej ligi");
            preimenujKopijeVKvalifikacijah(ekipa, staroIme, novoIme);
            ekipa.setIme(novoIme);
            ekipaRepozitorij.saveAndFlush(ekipa);
        }
        return EkipaDto.iz(ekipa, kaderRepozitorij.najdiZaEkipo(idEkipa).size());
    }

    private void preimenujKopijeVKvalifikacijah(Ekipa izvirna, String staroIme, String novoIme) {
        Long idKlub = izvirna.jeProsta() ? null : izvirna.getKlub().getId();
        for (Liga kval : ligaRepozitorij.najdiKvalifikacijeZaLigo(izvirna.getLiga().getId())) {
            List<Ekipa> ekipe = ekipaRepozitorij.najdiZaLigoNeurejene(kval.getId());
            for (Ekipa kopija : ekipe) {
                Long idKlubKopije = kopija.jeProsta() ? null : kopija.getKlub().getId();
                boolean jeKopija = Objects.equals(idKlubKopije, idKlub)
                        && kopija.getZaporedna() == izvirna.getZaporedna()
                        && Objects.equals(kopija.getIme(), staroIme);
                if (!jeKopija) continue;
                String prikazano = PravilaImenaEkipe.prikazano(kopija, novoIme);
                PravilaImenaEkipe.preveriEnolicno(kopija, prikazano, ekipe,
                        "v ligi kvalifikacij " + kval.getIme());
                kopija.setIme(novoIme);
                ekipaRepozitorij.save(kopija);
            }
        }
    }

    @Transactional
    public void odstraniEkipo(Long idEkipa) {
        lastnistvo.preveriPoEkipi(idEkipa);
        Ekipa ekipa = ekipaRepozitorij.najdiZKlubomInLigo(idEkipa)
                .orElseThrow(() -> new NiNajdenoIzjema("Ekipa z id " + idEkipa + " ne obstaja."));
        preveriVPripravi(ekipa.getLiga());
        Long idLiga = ekipa.getLiga().getId();
        kaderRepozitorij.deleteAll(kaderRepozitorij.najdiZaEkipo(idEkipa));
        ekipaRepozitorij.delete(ekipa);
        /* Odhod ekipe s sredine lestvice pusti vrzel; mesta so za organizatorja
           stevilke, ki jih bere ob imenih, zato jih strnemo nazaj v 1..N. */
        ekipaRepozitorij.flush();
        prestevilci(ekipaRepozitorij.najdiZaLigoPoJakosti(idLiga));
    }

    // ---------- Kader ----------

    /* Kader ekipe z ratingom in bilanco posamicnih tekem, ki jih je igralec
       odigral ZA TO ekipo v tej ligi. Bilanca je del izpisa kadra pod vrstico
       lestvice, zato jo prilozimo ze tu - vmesnik z eno poizvedbo dobi vse, kar
       razsirjena vrstica pokaze.

       Vrstni red je izkupicek in ne organizatorjev seznam: kader se odpre pod
       vrstico lestvice, kjer je vprasanje "kdo ekipo nosi", zato gredo zmage v
       tej ligi na vrh. Ob enakih zmagah odloca manj porazov (pri enakih zmagah
       je to isto kot boljsa uspesnost), nato organizatorjev vrstni red in
       abeceda - v pripravi, ko so bilance se 0 : 0, je izpis zato tak kot prej.
       Postava srecanja tega vrstnega reda NE deli (glej SrecanjeStoritev.kader):
       tam mesta A/B/C dolocajo vrstni red kadra in ne izkupicek. */
    @Transactional(readOnly = true)
    public List<KaderIgralecDto> kader(Long idEkipa) {
        Ekipa ekipa = ekipaRepozitorij.najdiZKlubomInLigo(idEkipa)
                .orElseThrow(() -> new NiNajdenoIzjema("Ekipa z id " + idEkipa + " ne obstaja."));
        List<KaderEkipe> kader = kaderRepozitorij.najdiZaEkipo(idEkipa);
        Map<Long, Integer> ratingi = spremembeRatinga.trenutniRatingi(
                kader.stream().map(k -> k.getIgralec().getId()).toList());
        BilanceLige bilance = lestvicaLigeStoritev.bilancePosamicnih(ekipa.getLiga().getId());
        /* Seznam iz repozitorija je ze urejen po vrstnem redu in abecedi, zato
           stabilno razvrscanje po izkupicku ta dva kljuca ohrani kot zadnji. */
        return kader.stream()
                .map(k -> {
                    Long idIgralec = k.getIgralec().getId();
                    Bilanca b = bilance.za(idEkipa, idIgralec);
                    return KaderIgralecDto.iz(k, ratingi.get(idIgralec), b.zmage(), b.porazi());
                })
                .sorted(Comparator.comparingInt(KaderIgralecDto::zmage).reversed()
                        .thenComparingInt(KaderIgralecDto::porazi))
                .toList();
    }

    /* Tekme igralca v tej ligi, na katerih je nastopil: posamicne in dvojice, doma
       in v gostih, tudi se neodigrane. Razteg igralca v kadru jih pokaze vse na
       enem mestu, vmesnik ne sestavlja postave vsakega srecanja posebej. Igralec
       z eno ekipo v ligi dobi samo njene tekme. */
    @Transactional(readOnly = true)
    public List<TekmaIgralcaLigeDto> tekmeIgralca(Long idLiga, Long idIgralec) {
        return tekmaSrecanjaRepozitorij.najdiZaIgralcaVLigi(idLiga, idIgralec).stream()
                .map(t -> tekmaIgralcaZaLigo(t, idIgralec))
                .toList();
    }

    /* Tekma z vidika igralca: stran, na kateri igra, soigralec pri dvojici in
       nasprotniki. Zmaga je "zmagala je njegova stran", zato jo primerjamo s
       stranjo igralca, ne z oznako doma/gost. */
    private static TekmaIgralcaLigeDto tekmaIgralcaZaLigo(TekmaSrecanja t, Long idIgralec) {
        Srecanje s = t.getSrecanje();
        boolean domaci = je(t.getIgralecDomaci(), idIgralec) || je(t.getIgralecDomaci2(), idIgralec);
        List<Igralec> mojaStran = domaci
                ? stran(t.getIgralecDomaci(), t.getIgralecDomaci2())
                : stran(t.getIgralecGost(), t.getIgralecGost2());
        List<Igralec> tujaStran = domaci
                ? stran(t.getIgralecGost(), t.getIgralecGost2())
                : stran(t.getIgralecDomaci(), t.getIgralecDomaci2());
        String soigralec = mojaStran.stream()
                .filter(i -> !je(i, idIgralec))
                .map(Igralec::polnoIme)
                .findFirst()
                .orElse(null);
        Ekipa ekipa = domaci ? s.getEkipaDomaci() : s.getEkipaGost();
        Boolean zmaga = t.getZmagovalecStran() == null
                ? null
                : (t.getZmagovalecStran() == StranEkipe.DOMACI) == domaci;
        return new TekmaIgralcaLigeDto(
                t.getId(),
                s.getId(),
                ekipa.getId(),
                ekipa.prikazanoIme(),
                t.getTip(),
                domaci,
                soigralec,
                tujaStran.stream().map(Igralec::polnoIme).toList(),
                domaci ? t.getDobljeniNiziDomaci() : t.getDobljeniNiziGost(),
                domaci ? t.getDobljeniNiziGost() : t.getDobljeniNiziDomaci(),
                t.getIzidTip(),
                zmaga);
    }

    private static boolean je(Igralec igralec, Long id) {
        return igralec != null && igralec.getId().equals(id);
    }

    private static List<Igralec> stran(Igralec prvi, Igralec drugi) {
        List<Igralec> stran = new ArrayList<>();
        if (prvi != null) stran.add(prvi);
        if (drugi != null) stran.add(drugi);
        return stran;
    }

    /* Kader se sme dopolnjevati v vsakem stanju lige, tudi ko ta ze tece: ekipa
       sredi sezone pripelje novega igralca, razpored pa je razpored EKIP in ga
       nov clan kadra ne spremeni. Brez tega bi organizator igralca, ki je prisel
       na srecanje, lahko vpisal le tako, da bi razpored razveljavil. */
    @Transactional
    public KaderIgralecDto dodajVKader(Long idEkipa, KaderVnos v) {
        lastnistvo.preveriPoEkipi(idEkipa);
        Ekipa ekipa = ekipaRepozitorij.najdiZKlubomInLigo(idEkipa)
                .orElseThrow(() -> new NiNajdenoIzjema("Ekipa z id " + idEkipa + " ne obstaja."));
        Igralec igralec = igralecRepozitorij.najdiZVsem(v.idIgralec())
                .orElseThrow(() -> new NiNajdenoIzjema("Igralec z id " + v.idIgralec() + " ne obstaja."));

        if (kaderRepozitorij.existsByEkipaIdAndIgralecId(idEkipa, igralec.getId())) {
            throw new DomenskaIzjema("Igralec " + igralec.polnoIme() + " je ze v kadru te ekipe.");
        }
        if (ekipa.getLiga().isPrepovedDvojneRegistracije()
                && kaderRepozitorij.steviloVLigi(ekipa.getLiga().getId(), igralec.getId()) > 0) {
            throw new DomenskaIzjema("Igralec " + igralec.polnoIme()
                    + " je v tej ligi ze registriran za drugo ekipo (dvojna registracija ni dovoljena).");
        }
        KaderEkipe vnos = kaderRepozitorij.save(new KaderEkipe(ekipa, igralec, v.vrstniRed()));
        Integer rating = spremembeRatinga.trenutniRatingi(List.of(igralec.getId())).get(igralec.getId());
        /* Za ekipo igra samo, kdor je v njenem kadru, iz kadra pa ne gre nihce,
           ki je ze nastopil (odstraniIzKadra) - bilanca novega clana je zato
           nujno 0 : 0 tudi sredi sezone in je ni treba sestevati. */
        return KaderIgralecDto.iz(vnos, rating, 0, 0);
    }

    /* Odstraniti ni mogoce igralca, ki je za ekipo ze nastopil ali je postavljen
       v tekmo, ki caka: njegove tekme bi ostale brez clana kadra, kader pod
       vrstico lestvice pa bi njegove zmage za ekipo tiho izgubil. Isto pravilo
       ima kader ekipnega dogodka (EkipeDogodkaStoritev). V pripravi nihce se ni
       nastopil, zato tam odstranitev ostane prosta. */
    @Transactional
    public void odstraniIzKadra(Long idKader) {
        lastnistvo.preveriPoKadru(idKader);
        KaderEkipe k = kaderRepozitorij.findById(idKader)
                .orElseThrow(() -> new NiNajdenoIzjema("Vnos kadra z id " + idKader + " ne obstaja."));
        if (tekmaSrecanjaRepozitorij.steviloNastopovZaEkipo(k.getEkipa().getId(), k.getIgralec().getId()) > 0) {
            throw new DomenskaIzjema("Igralec je za ekipo ze nastopil - iz kadra ga ni mogoce odstraniti.");
        }
        kaderRepozitorij.delete(k);
    }

    // ---------- Razpored ----------

    /* Razpored nastane na dva izkljucujoca se nacina: sestavi ga zreb
       (generirajRazpored) ali pa ga VPISE organizator (rocniRazpored). Oba
       zapiseta isto vrsto srecanj, zato lestvica, termini, zapisniki in rating
       tecejo nespremenjeno - loci ju samo zastavica liga.rocniZreb, ki gre na
       javno stran lige (glej migracijo V26). */

    @Transactional
    public void generirajRazpored(Long idLiga) {
        Liga liga = ligaPredZrebom(idLiga);
        List<Ekipa> ekipe = ekipeZaZreb(liga);

        List<NovoSrecanje> srecanja = new ArrayList<>();
        for (RazporedStoritev.ParObUri par : razporedLige(liga, ekipe.size())) {
            srecanja.add(new NovoSrecanje(
                    new Srecanje(liga, par.kolo(), ekipe.get(par.domaci()), ekipe.get(par.gost())),
                    par.uraVKolu()));
        }
        zapisiRazpored(liga, srecanja, false);
    }

    /* Pari po pravilih lige: krozni sistem (navaden ali po parih) in, kadar
       liga igra ob urah, vec krogov v kolu. Isti racun za zreb in predlog. */
    private List<RazporedStoritev.ParObUri> razporedLige(Liga liga, int stEkip) {
        return razporedStoritev.razpored(stEkip, liga.isDvokrozno(), liga.isEnakomernaRazvrstitev(),
                liga.getUreSrecanj());
    }

    /* Rocno vpisan razpored: pare je dolocil clovek in ne zreb.

       Liga, ki se je doslej vodila na roke, pride v aplikacijo z razporedom, ki
       je ze razposlan igralcem - naklucni zreb bi ga zavrgel. Vpis zato tece na
       isto mesto kot zreb (liga v pripravi, se brez srecanj) in se konca enako:
       srecanja dobijo termine iz semena, liga gre v V_TEKU.

       Preverimo tisto, kar bi razpored pokvarilo, ne pa tudi, ali je "pravilen"
       krozni sistem. Ekipa sama proti sebi in vrzel med koli sta napaka v
       vsakem primeru (kola lige tecejo od 1 naprej), prav tako ekipa, ki bi
       igrala dve srecanji hkrati: v kolu kroznega sistema to pomeni dve
       srecanji v kolu, v ligi z urami dve srecanji ob isti uri kola. Ali kak
       par igra dvakrat ali nikoli, pa je stvar tekmovanja in ne sheme: rocno
       vodene lige imajo tudi nepopolne razporede, zato vmesnik na to samo
       opozori, strezniku pa je to veljaven vnos. */
    @Transactional
    public List<SrecanjeDto> rocniRazpored(Long idLiga, RocniRazporedVnos v) {
        Liga liga = ligaPredZrebom(idLiga);
        Map<Long, Ekipa> poId = new HashMap<>();
        for (Ekipa e : ekipeZaZreb(liga)) {
            poId.put(e.getId(), e);
        }
        List<LocalTime> ure = liga.getUreSrecanj();

        // kljuc "kolo|ura v kolu"; pri kolu kroznega sistema je ura vedno 0
        Map<String, Set<Long>> zasedene = new HashMap<>();
        Set<Integer> kola = new HashSet<>();
        List<NovoSrecanje> srecanja = new ArrayList<>();
        for (RocniRazporedVnos.ParVnos p : v.srecanja()) {
            if (p.kolo() < 1) {
                throw new NeveljavenVnosIzjema(
                        "Stevilka kola mora biti vsaj 1, prejeta pa je " + p.kolo() + ".");
            }
            Ekipa domaci = ekipaLige(poId, p.idDomaci());
            Ekipa gost = ekipaLige(poId, p.idGost());
            if (domaci.getId().equals(gost.getId())) {
                throw new NeveljavenVnosIzjema(p.kolo() + ". kolo: ekipa "
                        + domaci.prikazanoIme() + " ne more igrati sama s sabo.");
            }

            int uraVKolu = ure != null && p.uraVKolu() != null ? p.uraVKolu() : 0;
            String opis;
            if (ure == null) {
                /* Kolo kroznega sistema je en igralni dan, zato ekipa v njem
                   odigra eno srecanje. Dve bi razdrli lestvico in termin kola. */
                opis = " ima dve srecanji, kolo pa je en igralni dan.";
            } else {
                if (uraVKolu < 0 || uraVKolu >= ure.size()) {
                    throw new NeveljavenVnosIzjema(p.kolo() + ". kolo: liga igra ob " + ure.size()
                            + " urah, " + (uraVKolu + 1) + ". ure ni.");
                }
                /* Ob vsaki uri kola se odigra en krog: ekipa ob njej igra najvec
                   enkrat, cez vecer pa veckrat. */
                String ura = oblikujUro(ure.get(uraVKolu));
                opis = ure.get(uraVKolu).equals(LocalTime.MIDNIGHT)
                        ? " ima ob " + (uraVKolu + 1) + ". uri kola dve srecanji hkrati."
                        : " ima ob " + ura + " dve srecanji hkrati.";
            }
            Set<Long> hkrati = zasedene.computeIfAbsent(p.kolo() + "|" + uraVKolu, k -> new HashSet<>());
            for (Ekipa e : List.of(domaci, gost)) {
                if (!hkrati.add(e.getId())) {
                    throw new NeveljavenVnosIzjema(p.kolo() + ". kolo: ekipa " + e.prikazanoIme() + opis);
                }
            }
            kola.add(p.kolo());
            srecanja.add(new NovoSrecanje(new Srecanje(liga, p.kolo(), domaci, gost), uraVKolu));
        }

        /* Kola morajo teci od 1 naprej brez vrzeli: prazno kolo med polnimi je
           bodisi napaka pri prepisu bodisi kolo brez srecanj, ki bi ga razpored
           izpisal kot prazno stran. */
        int najvisje = kola.stream().mapToInt(Integer::intValue).max().orElse(0);
        for (int kolo = 1; kolo <= najvisje; kolo++) {
            if (!kola.contains(kolo)) {
                throw new NeveljavenVnosIzjema("Razpored nima " + kolo
                        + ". kola; kola morajo teci od 1 naprej brez vrzeli.");
            }
        }

        zapisiRazpored(liga, srecanja, true);
        /* Preberemo nazaj: DTO potrebuje id-je zapisanih srecanj, poizvedba pa
           ekipe s klubom nalozi vnaprej. */
        return srecanjeRepozitorij.najdiZaLigo(idLiga).stream().map(SrecanjeDto::iz).toList();
    }

    /* Predlog razporeda, kakrsnega bi sestavil zreb - brez zapisa v bazo.

       Vmesnik iz njega dobi OBLIKO lige (koliko kol in koliko srecanj je v
       kolu) za prazno mrezo rocnega vpisa in jo na zahtevo napolni s
       predlaganimi pari, ki jih organizator nato popravi. Racun je isti kot pri
       pravem zrebu, zato pravila razporeda ostanejo na enem mestu in se kopija
       v vmesniku ne more raziti z njimi. */
    @Transactional(readOnly = true)
    public List<ParRazporedaDto> predlogRazporeda(Long idLiga) {
        Liga liga = ligaRepozitorij.findById(idLiga)
                .orElseThrow(() -> new NiNajdenoIzjema("Liga z id " + idLiga + " ne obstaja."));
        List<Ekipa> ekipe = ekipeZaZreb(liga);
        return razporedLige(liga, ekipe.size())
                .stream()
                .map(par -> {
                    Ekipa domaci = ekipe.get(par.domaci());
                    Ekipa gost = ekipe.get(par.gost());
                    return new ParRazporedaDto(par.kolo(), par.uraVKolu(), domaci.getId(),
                            domaci.prikazanoIme(), gost.getId(), gost.prikazanoIme());
                })
                .toList();
    }

    /* Razveljavitev razporeda: srecanja se zbrisejo, liga se vrne v pripravo.

       Rocni vpis je prepis s papirja in v sedemdesetih srecanjih se zatipka -
       popravek mora biti mogoc, ne da bi organizator brisal celo ligo z ekipami
       in kadrom vred. Isto velja za zreb, ki je stekel prezgodaj, zato je
       pravilo eno za oba nacina in ne izjema rocnega vpisa.

       Meja je prvo srecanje, ki se je zacelo: srecanje zunaj stanja RAZPORED
       ima doloceno postavo in generirane tekme (SrecanjeStoritev.nastaviPostavo),
       z njimi pa lahko vpisane rezultate in obracunan rating. Tega izbris
       razporeda ne sme tiho odnesti. */
    @Transactional
    public void razveljaviRazpored(Long idLiga) {
        lastnistvo.preveriLigaPoId(idLiga);
        Liga liga = ligaRepozitorij.findById(idLiga)
                .orElseThrow(() -> new NiNajdenoIzjema("Liga z id " + idLiga + " ne obstaja."));
        List<Srecanje> srecanja = srecanjeRepozitorij.najdiZaLigo(idLiga);
        if (srecanja.isEmpty()) {
            throw new DomenskaIzjema("Ta liga razporeda nima.");
        }
        for (Srecanje s : srecanja) {
            if (s.getStatus() != StatusSrecanja.RAZPORED) {
                throw new DomenskaIzjema("Razporeda ni mogoce razveljaviti: srecanje "
                        + s.getEkipaDomaci().prikazanoIme() + " - " + s.getEkipaGost().prikazanoIme()
                        + " (" + s.getKolo() + ". kolo) se je ze zacelo. Izbris bi odnesel"
                        + " vpisane postave in rezultate.");
            }
        }
        srecanjeRepozitorij.deleteAll(srecanja);
        // dodana kola nadaljujejo stevilke tega zreba; nov zreb jih ima lahko drugace
        dodatnoKoloRepozitorij.deleteAll(dodatnoKoloRepozitorij.findByIdLigaOrderByKolo(idLiga));
        liga.setRocniZreb(false);
        liga.setStatus(StatusTekmovanja.PRIPRAVA);
        ligaRepozitorij.save(liga);
    }

    /* Liga, pripravljena na dolocitev razporeda: v pripravi in se brez
       srecanj. Pogoj je skupen obema nacinoma - razpored nastane enkrat. */
    private Liga ligaPredZrebom(Long idLiga) {
        lastnistvo.preveriLigaPoId(idLiga);
        Liga liga = ligaRepozitorij.findById(idLiga)
                .orElseThrow(() -> new NiNajdenoIzjema("Liga z id " + idLiga + " ne obstaja."));
        if (liga.getStatus() != StatusTekmovanja.PRIPRAVA) {
            throw new DomenskaIzjema("Razpored je mogoce dolociti samo, ko je liga v pripravi.");
        }
        if (srecanjeRepozitorij.existsByLigaId(idLiga)) {
            throw new DomenskaIzjema("Razpored za to ligo ze obstaja; najprej ga razveljavi.");
        }
        return liga;
    }

    /* Vrstni red ekip je vhod v zreb, zato mora biti dolocen. Pri enakomerni
       razvrstitvi je to jakostna lestvica (indeks 0 = najmocnejsa, po njej se
       sestavijo pari), sicer pa zgolj stabilen vrstni red vpisa - da je
       razpored ponovljiv in ni odvisen od tega, kako baza vrne vrstice. */
    private List<Ekipa> ekipeZaZreb(Liga liga) {
        List<Ekipa> ekipe = new ArrayList<>(liga.isEnakomernaRazvrstitev()
                ? ekipaRepozitorij.najdiZaLigoPoJakosti(liga.getId())
                : ekipaRepozitorij.najdiZaLigo(liga.getId()));
        if (!liga.isEnakomernaRazvrstitev()) {
            ekipe.sort(Comparator.comparing(Ekipa::getId));
        }
        if (ekipe.size() < 2) {
            throw new DomenskaIzjema("Za razpored sta potrebni vsaj dve ekipi.");
        }
        return ekipe;
    }

    /* Vpisana ekipa mora biti prijavljena prav v to ligo - tuja ekipa v
       razporedu bi bila srecanje, ki ga ni mogoce odigrati. */
    private static Ekipa ekipaLige(Map<Long, Ekipa> poId, Long idEkipa) {
        Ekipa ekipa = poId.get(idEkipa);
        if (ekipa == null) {
            throw new NeveljavenVnosIzjema("Ekipa z id " + idEkipa + " ni prijavljena v to ligo.");
        }
        return ekipa;
    }

    /* Srecanje, ki se sele zapisuje, z uro v kolu - po njej dobi zacetek. */
    private record NovoSrecanje(Srecanje srecanje, int uraVKolu) {}

    /* Zapis razporeda je sklepni korak obeh nacinov. Sele tu je znano, koliko
       kol liga ima, zato se datumi iz semena (zacetek prvega kola + razmik)
       izracunajo zdaj in ne ob vpisu lige. */
    private void zapisiRazpored(Liga liga, List<NovoSrecanje> nova, boolean rocno) {
        boolean zUrami = liga.getUreSrecanj() != null;
        List<Srecanje> srecanja = new ArrayList<>();
        for (NovoSrecanje n : nova) {
            Srecanje s = n.srecanje();
            s.setPredvidenZacetek(terminSrecanja(liga, s.getKolo(), n.uraVKolu()));
            s.setUraVKolu(zUrami ? n.uraVKolu() : null);
            srecanja.add(s);
        }
        srecanjeRepozitorij.saveAll(srecanja);
        liga.setRocniZreb(rocno);
        liga.setStatus(StatusTekmovanja.V_TEKU);
        ligaRepozitorij.save(liga);
    }

    @Transactional(readOnly = true)
    public List<LestvicaEkipeDto> lestvica(Long idLiga) {
        return lestvicaLigeStoritev.lestvica(idLiga);
    }

    /* Lestvici posameznikov in dvojic te lige - obe stejeta samo tekme te lige
       (glej LestvicaLigeStoritev). */
    @Transactional(readOnly = true)
    public List<LestvicaIgralcaLigeDto> lestvicaIgralcev(Long idLiga) {
        return lestvicaLigeStoritev.lestvicaIgralcev(idLiga);
    }

    @Transactional(readOnly = true)
    public List<LestvicaDvojiceDto> lestvicaDvojic(Long idLiga) {
        return lestvicaLigeStoritev.lestvicaDvojic(idLiga);
    }

    // ---------- Pomozno ----------

    private void uporabiVnos(Liga liga, LigaVnos v) {
        if (v.steviloNizov() == null || (v.steviloNizov() != 3 && v.steviloNizov() != 5 && v.steviloNizov() != 7)) {
            throw new NeveljavenVnosIzjema("Stevilo nizov mora biti 3, 5 ali 7.");
        }
        if (v.zmagZaSrecanje() != null) {
            if (v.zmagZaSrecanje() < 1) {
                throw new NeveljavenVnosIzjema("Prag zmag za srecanje mora biti vsaj 1.");
            }
            if (v.zmagZaSrecanje() > v.formatSrecanja().stTekem()) {
                throw new NeveljavenVnosIzjema("Prag zmag za srecanje ne sme presegati stevila tekem ("
                        + v.formatSrecanja().stTekem() + ").");
            }
        }
        Integer fiksni = v.formatSrecanja().fiksniPragZmag();
        if (fiksni != null && !fiksni.equals(v.zmagZaSrecanje())) {
            throw new NeveljavenVnosIzjema("Format " + v.formatSrecanja() + " se igra do " + fiksni
                    + " zmag - prag zmag mora biti " + fiksni + ".");
        }
        if (v.razmikDni() != null && (v.razmikDni() < 1 || v.razmikDni() > 365)) {
            throw new NeveljavenVnosIzjema("Razmik med koli mora biti med 1 in 365 dnevi.");
        }
        if (v.formatSrecanja().samoZaTurnir()) {
            throw new NeveljavenVnosIzjema("Format " + v.formatSrecanja()
                    + " je namenjen ekipnim dogodkom turnirja, ne ligi.");
        }
        preveriKoncnico(v);
        preveriUreSrecanj(v.ureSrecanj());
        liga.setIme(zVelikoZacetnico(v.ime().trim()));
        liga.setSezona(v.sezona() != null && !v.sezona().isBlank() ? v.sezona().trim() : null);
        liga.setOpombe(v.opombe() != null && !v.opombe().isBlank() ? v.opombe().trim() : null);
        liga.setSpolKategorija(v.spolKategorija());
        liga.setFormatSrecanja(v.formatSrecanja());
        liga.setSteviloNizov(v.steviloNizov());
        liga.setZmagZaSrecanje(v.zmagZaSrecanje());
        liga.setDvokrozno(v.dvokrozno() == null || v.dvokrozno());
        liga.setTockeZmaga(v.tockeZmaga() != null ? v.tockeZmaga() : 2);
        liga.setTockeNeodloceno(v.tockeNeodloceno() != null ? v.tockeNeodloceno() : 1);
        liga.setTockePoraz(v.tockePoraz() != null ? v.tockePoraz() : 0);
        liga.setDovoljenoNeodloceno(v.dovoljenoNeodloceno() == null || v.dovoljenoNeodloceno());
        liga.setPrepovedDvojneRegistracije(Boolean.TRUE.equals(v.prepovedDvojneRegistracije()));
        liga.setRaven(v.raven() == null ? RavenTekmovanja.KLUBSKO : v.raven());
        liga.setEnakomernaRazvrstitev(Boolean.TRUE.equals(v.enakomernaRazvrstitev()));
        liga.setPredlogaListka(v.predlogaListka() != null ? v.predlogaListka() : PredlogaLige.SNTL_23);
        liga.setUreSrecanj(v.ureSrecanj());
        /* Ura v semenu je ura prvega srecanja kola. Pri ligi z urami je to prva
           ura seznama - poravnamo ju, da seme in ure ne povesta dveh razlicnih
           stvari (seme bere tudi koledar kadra in obrazec lige). */
        liga.setZacetekPrvegaKola(v.zacetekPrvegaKola() != null && liga.getUreSrecanj() != null
                ? v.zacetekPrvegaKola().toLocalDate().atTime(liga.getUreSrecanj().get(0))
                : v.zacetekPrvegaKola());
        /* Razmik brez datuma prvega kola ne pomeni nicesar, datum brez razmika
           pa je najpogostejsi primer (tedenska liga) - zato se privzame teden
           in ne zavrne vnos. */
        liga.setRazmikDni(v.zacetekPrvegaKola() == null
                ? null
                : (v.razmikDni() != null ? v.razmikDni() : PRIVZET_RAZMIK_DNI));
        liga.setKoncnicaEkip(v.koncnicaEkip());
        liga.setKoncnicaZmag(v.koncnicaEkip() == null ? null
                : (v.koncnicaZmag() != null ? v.koncnicaZmag() : PRIVZETE_ZMAGE_V_SERIJI));
    }

    /* Ime lige se vedno zacne z veliko crko (obrazec jo popravi sproti, tu je
       zadnja obramba: vnos mimo obrazca ne sme pustiti "savinja liga"). Stevka
       ("1. SNTL") ostane, kar je - velike crke nima. Uvoz iz Stupe in stare
       strani pise mimo te poti in imen zveze ne spreminja. */
    static String zVelikoZacetnico(String ime) {
        if (ime.isEmpty()) return ime;
        int prva = ime.codePointAt(0);
        return new String(Character.toChars(Character.toUpperCase(prva)))
                + ime.substring(Character.charCount(prva));
    }

    /* Privzeta serija koncnice: na dve zmagi (tako igra 1. SNTL). */
    public static final int PRIVZETE_ZMAGE_V_SERIJI = 2;

    /* Koncnica je pravilo tekmovanja, zato se preveri ob vnosu lige in ne sele
       ob koncu rednega dela - organizator mora vedeti, kaj je liga obljubila.
       Serija potrebuje zmagovalca vsake tekme: srecanje, ki se lahko konca
       neodloceno, bi serijo pustilo brez odlocitve. */
    private static void preveriKoncnico(LigaVnos v) {
        if (v.koncnicaEkip() == null) {
            if (v.koncnicaZmag() != null) {
                throw new NeveljavenVnosIzjema("Stevilo zmag za serijo brez koncnice ne pomeni nicesar.");
            }
            return;
        }
        if (v.koncnicaEkip() != 2 && v.koncnicaEkip() != 4 && v.koncnicaEkip() != 8) {
            throw new NeveljavenVnosIzjema("V koncnici igrajo 2, 4 ali 8 ekip.");
        }
        if (v.koncnicaZmag() != null && (v.koncnicaZmag() < 1 || v.koncnicaZmag() > 4)) {
            throw new NeveljavenVnosIzjema("Serija koncnice traja do 1, 2, 3 ali 4 zmag.");
        }
        boolean sodoTekem = v.formatSrecanja().stTekem() % 2 == 0;
        if (v.zmagZaSrecanje() == null && sodoTekem) {
            throw new NeveljavenVnosIzjema("Liga s koncnico potrebuje srecanje brez neodlocenega izida:"
                    + " nastavi prag zmag za srecanje.");
        }
    }

    /* Privzeti razmik med koli: liga se praviloma igra tedensko. */
    public static final int PRIVZET_RAZMIK_DNI = 7;

    /* Predviden zacetek srecanja po semenu lige: dan kola iz prvega kola in
       razmika, ura iz ure lige (liga z urami) oz. iz semena (kolo kroznega
       sistema). Brez semena termina ni. */
    private static LocalDateTime terminSrecanja(Liga liga, int kolo, int uraVKolu) {
        if (liga.getZacetekPrvegaKola() == null) {
            return null;
        }
        int razmik = liga.getRazmikDni() != null ? liga.getRazmikDni() : PRIVZET_RAZMIK_DNI;
        LocalDateTime termin = liga.getZacetekPrvegaKola().plusDays((long) (kolo - 1) * razmik);
        List<LocalTime> ure = liga.getUreSrecanj();
        return ure != null && uraVKolu < ure.size() ? termin.toLocalDate().atTime(ure.get(uraVKolu)) : termin;
    }

    /* Najvec ur (in s tem srecanj vsake ekipe) v kolu. Varovalka pred pomoto in
       ne pravilo: liga, ki v enem dnevu odigra deset krogov, je ze turnir. */
    public static final int NAJVEC_UR_V_KOLU = 10;

    /* Ure kola so vsaj dve - liga z eno uro je navadna liga z uro v semenu in
       dveh zapisov za isto stvar ne sme biti. Ure morajo teci STROGO naprej: ob
       vsaki se odigra cel krog, zato bi enaki uri pomenili, da vsaka ekipa igra
       dve srecanji hkrati. Nedolocena ura (00:00) se ne primerja. */
    private static void preveriUreSrecanj(List<LocalTime> ure) {
        if (ure == null) {
            return;
        }
        if (ure.size() < 2 || ure.size() > NAJVEC_UR_V_KOLU) {
            throw new NeveljavenVnosIzjema("Liga z urami igra v kolu od 2 do " + NAJVEC_UR_V_KOLU
                    + " krogov; pri enem je ura kola ura prvega kola.");
        }
        LocalTime prejsnja = null;
        for (LocalTime ura : ure) {
            if (ura == null) {
                throw new NeveljavenVnosIzjema("Vsaka ura kola mora biti vpisana (00:00 = ura ni dolocena).");
            }
            if (ura.equals(LocalTime.MIDNIGHT)) {
                continue;
            }
            if (prejsnja != null && !ura.isAfter(prejsnja)) {
                throw new NeveljavenVnosIzjema("Ure kola morajo teci naprej: " + oblikujUro(ura)
                        + " ni za " + oblikujUro(prejsnja) + " (ob isti uri bi ekipe igrale dve srecanji hkrati).");
            }
            prejsnja = ura;
        }
    }

    /* Povezave "visja liga" morajo tvoriti drevo. Ce se pri hoji navzgor
       vrnemo na ze videno ligo, je nastal krog - baza vidi le najkrajsega
       (liga sama sebi), daljse mora ujeti koda, sicer se izris piramide
       zavrti v neskoncnost. */
    private void preveriBrezKroga(Liga zacetek) {
        Set<Long> videne = new HashSet<>();
        for (Liga t = zacetek; t != null; t = t.getVisjaLiga()) {
            if (!videne.add(t.getId())) {
                throw new NeveljavenVnosIzjema(
                        "Tako bi se lige povezale v krog - preveri, katera je visja in katera nizja.");
            }
        }
    }

    /* Kvalifikacije stojijo MED dvema nivojema piramide in niso nivo zase:
       njuni ligi nosi liga kvalifikacij sama (id_kvalifikacije_*). Kot visja
       ali nizja liga bi piramido zamaknila za cel nivo. */
    private static void preveriZunajKvalifikacij(Liga liga) {
        Liga visja = liga.getVisjaLiga();
        if (visja != null && (liga.jeKvalifikacijska() || visja.jeKvalifikacijska())) {
            throw new NeveljavenVnosIzjema("Kvalifikacije niso del piramide - povezane so z ligama, "
                    + "med katerima se igrajo.");
        }
    }

    private void preveriVPripravi(Liga liga) {
        if (liga.getStatus() != StatusTekmovanja.PRIPRAVA) {
            throw new DomenskaIzjema("Ekipe je mogoce spreminjati samo, dokler je liga v pripravi.");
        }
    }

    /* Prve proste zaporedne stevilke kluba med ze prijavljenimi ekipami lige.
       Proste ekipe se ne stejejo - te kluba nimajo. */
    private static int naslednjaZaporedna(List<Ekipa> obstojece, Long idKlub) {
        int najvecja = obstojece.stream()
                .filter(e -> !e.jeProsta() && e.getKlub().getId().equals(idKlub))
                .mapToInt(Ekipa::getZaporedna)
                .max().orElse(0);
        return najvecja + 1;
    }
}
