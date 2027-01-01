/* Registracija racuna s potrditvijo e-poste, soglasje skrbnika, pozabljeno
   geslo in samodejna povezava racuna z igralcem.

   Nacela:
   - Naslov steje sele, ko lastnik vpise kodo, ki jo je dobil nanj. Do takrat
     je racun samo rezervacija, ki jo nova registracija z istim naslovom
     zamenja, nocno ciscenje pa po 48 urah pobrise. Naslova z ocitno
     tipkarsko napako v domeni (gmail.con) zato sploh ne sprejmemo.
   - Racun z narocnino ni rezervacija, tudi ce kode se ni: nova registracija ga
     ne zamenja, ampak lastniku naslova poslje novo kodo zanj.
   - Odgovori ne povedo, ali naslov ze obstaja (registracija, ponovno
     posiljanje, pozabljeno geslo vrnejo vedno isto). Lastnika obstojecega
     racuna obvesti posta, klicatelja ne.
   - Mlajsi od 15 let (ZVOP-2) navedejo naslov starsa oz. skrbnika, ki dobi
     svojo kodo; brez nje racun ne pride do povezave z igralcem.
   - Povezavo z zapisom v sifrantu naredi ADMIN ali SAMODEJNO: ce se ob
     potrjenem naslovu ime, priimek in datum rojstva ujemajo z natanko enim
     igralcem brez racuna. Dva zadetka ali nobeden pomenita cakanje na admina,
     ki o tem dobi e-posto (ObvestiloAdminuStoritev). Prav tako zapis, ki ga je
     oseba ob registraciji zavrnila (»Ni moj zapis«, V88).
   - Ob povezavi racun igralca dobi mesec Premium brez placila
     (PreizkusPremiumStoritev; enkrat na racun).
   - Navijac (oseba, ki ne igra; V55) se z zapisom ne primerja in admina ne
     caka: potrjen naslov (in skrbnik) racun potrdi. Placljivega paketa in
     kod popusta zanj ni.
   - Admin se ne registrira in gesla ne ponastavlja po posti: najmocnejsi
     racun ostane izven te poti. */
package si.turnirko.storitve;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Period;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import si.turnirko.dto.NovoGesloVnos;
import si.turnirko.dto.PonovnoPosiljanjeVnos;
import si.turnirko.dto.PotrditevKodeVnos;
import si.turnirko.dto.PotrditevOdgovorDto;
import si.turnirko.dto.PredogledZapisaDto;
import si.turnirko.dto.PredogledZapisaVnos;
import si.turnirko.dto.PrejsnjaRegistracija;
import si.turnirko.dto.RegistracijaOdgovorDto;
import si.turnirko.dto.RegistracijaVnos;
import si.turnirko.izjeme.NeveljavenVnosIzjema;
import si.turnirko.izjeme.NiNajdenoIzjema;
import si.turnirko.izjeme.PrevecZahtevIzjema;
import si.turnirko.modeli.Igralec;
import si.turnirko.modeli.Klub;
import si.turnirko.modeli.KodaPopusta;
import si.turnirko.modeli.NamenKode;
import si.turnirko.modeli.Narocnina;
import si.turnirko.modeli.StatusRacuna;
import si.turnirko.modeli.Uporabnik;
import si.turnirko.modeli.VirPovezave;
import si.turnirko.modeli.Vloga;
import si.turnirko.pomozno.ZatipkanaEposta;
import si.turnirko.posta.PostaStoritev;
import si.turnirko.posta.SporocilaPoste;
import si.turnirko.repozitoriji.KlubRepozitorij;
import si.turnirko.repozitoriji.NarocninaRepozitorij;
import si.turnirko.repozitoriji.UporabnikRepozitorij;

@Service
public class RegistracijaStoritev {

    private static final Logger dnevnik = LoggerFactory.getLogger(RegistracijaStoritev.class);

    /* Pod to starostjo ZVOP-2 zahteva privolitev starsa oz. skrbnika. */
    static final int STAROST_SKRBNIKA = 15;

    /* Isto sporocilo za napacno, potekleo ali neobstojeco kodo - drugace bi
       odgovor povedal, ali racun obstaja. */
    public static final String NAPACNA_KODA = "Koda ni pravilna ali je potekla.";

    /* Omejitve posiljanja kod: na naslov najvec 1 na minuto in 5 na uro,
       na naslov IP 20 na uro (za enim naslovom je lahko cel klub). */
    static final int NA_NASLOV_NA_MINUTO = 1;
    static final int NA_NASLOV_NA_URO = 5;
    static final int NA_IP_NA_URO = 20;
    /* Predogled zapisa (ime + priimek + datum rojstva) je brez posledic za
       racun, zato mu ni treba deliti omejitve s posiljanjem kod - a brez
       lastne meje bi bil orodje za ugibanje datuma rojstva znanega imena
       (ime in priimek sta itak javna). Meja je zato izrecno nizja od splosne
       IP meje zgoraj. */
    static final int NA_IP_NA_URO_PREDOGLED = 30;
    /* Zamenjave registracije z napacnim naslovom: preverijo geslo, zato imajo
       svojo mejo - sicer bi bile obvoz okoli omejitve prijav. */
    static final int NA_IP_NA_URO_ZAMENJAVA = 20;
    private static final Duration MINUTA = Duration.ofMinutes(1);
    private static final Duration URA = Duration.ofHours(1);

    private final UporabnikRepozitorij uporabnikRepozitorij;
    private final KlubRepozitorij klubRepozitorij;
    private final NarocninaRepozitorij narocninaRepozitorij;
    private final PasswordEncoder kodirnik;
    private final KodeStoritev kode;
    private final PostaStoritev posta;
    private final OmejevalnikPoskusov omejevalnik;
    private final IgralciStoritev igralci;
    private final RacunDnevnikStoritev racunDnevnik;
    private final PreizkusPremiumStoritev preizkus;
    private final ObvestiloAdminuStoritev obvestiloAdminu;
    private final KodePopustaStoritev kodePopusta;
    private final PovezavaRacunaStoritev povezava;

    public RegistracijaStoritev(UporabnikRepozitorij uporabnikRepozitorij,
                                KlubRepozitorij klubRepozitorij,
                                NarocninaRepozitorij narocninaRepozitorij,
                                PasswordEncoder kodirnik,
                                KodeStoritev kode,
                                PostaStoritev posta,
                                OmejevalnikPoskusov omejevalnik,
                                IgralciStoritev igralci,
                                RacunDnevnikStoritev racunDnevnik,
                                PreizkusPremiumStoritev preizkus,
                                ObvestiloAdminuStoritev obvestiloAdminu,
                                KodePopustaStoritev kodePopusta,
                                PovezavaRacunaStoritev povezava) {
        this.uporabnikRepozitorij = uporabnikRepozitorij;
        this.klubRepozitorij = klubRepozitorij;
        this.narocninaRepozitorij = narocninaRepozitorij;
        this.kodirnik = kodirnik;
        this.kode = kode;
        this.posta = posta;
        this.omejevalnik = omejevalnik;
        this.igralci = igralci;
        this.racunDnevnik = racunDnevnik;
        this.preizkus = preizkus;
        this.obvestiloAdminu = obvestiloAdminu;
        this.kodePopusta = kodePopusta;
        this.povezava = povezava;
    }

    // ---------- Registracija ----------

    /* Rezultat preverbe polj BREZ ustvarjanja racuna - deli ga brezplacna
       registracija in placilni tok (PlacilaStoritev), da vnosa, ki bi ga
       registriraj() itak zavrnil, ne zaracuna prek Stripe. Oboje prazno pri
       organizatorju (nima datuma rojstva). */
    record PreverjenVnos(LocalDate datumRojstva, String emailSkrbnika) {}

    /* Isti validatorji kot registriraj(), locen od ustvarjanja racuna. */
    PreverjenVnos preveriPolja(RegistracijaVnos v) {
        if (v.jeOrganizator() && v.jeNavijac()) {
            throw new NeveljavenVnosIzjema("Račun je lahko organizatorski ali navijaški, ne oboje.");
        }
        if (v.jeOrganizator()) {
            return new PreverjenVnos(null, null);
        }
        LocalDate datumRojstva = preverjenDatumRojstva(v.datumRojstva());
        String emailSkrbnika = potrebujeSkrbnika(datumRojstva)
                ? preverjenEmailSkrbnika(v.emailSkrbnika(), normalizirajEmail(v.email()))
                : null;
        return new PreverjenVnos(datumRojstva, emailSkrbnika);
    }

    /* Zatipkana domena (gmail.con): koda ne bi prisla nikoli. Loceno od preveriPolja,
       ker ta tece tudi PO placilu (registrirajPoPlacilu) - takrat zavrnitev ne bi
       vec varovala, ampak bi placanemu racunu vzela narocnino. */
    void preveriDomenoNaslovov(RegistracijaVnos v, PreverjenVnos preverjen) {
        ZatipkanaEposta.napaka(v.email(), "e-pošti").ifPresent(n -> {
            throw new NeveljavenVnosIzjema(n);
        });
        if (preverjen.emailSkrbnika() != null) {
            ZatipkanaEposta.napaka(preverjen.emailSkrbnika(), "e-pošti skrbnika").ifPresent(n -> {
                throw new NeveljavenVnosIzjema(n);
            });
        }
    }

    /* Ustvari racun v stanju CAKA in poslje kodo za potrditev naslova (pri
       mlajsih od 15 let se kodo skrbniku). Odgovor je enak, ce naslov ze
       pripada potrjenemu racunu - takrat nov racun ne nastane, lastnik pa
       dobi obvestilo. */
    @Transactional
    public RegistracijaOdgovorDto registriraj(RegistracijaVnos v, String naslovIp) {
        String email = normalizirajEmail(v.email());
        PreverjenVnos preverjen = preveriPolja(v);
        preveriDomenoNaslovov(v, preverjen);
        // pred kodo popusta: stara registracija drzi njeno mesto (najvec uporab)
        pobrisiPrejsnjo(v.prejsnja(), email, naslovIp);
        /* Koda popusta se preveri PRED omejitvijo posiljanja: napacna koda ne sme
           porabiti minute, ki jo oseba potem potrebuje za nov poskus. Odgovor je
           odvisen samo od vnosa (ne od naslova), zato ne razkrije, ali racun obstaja;
           ugibanje kod omejuje KodePopustaStoritev po naslovu IP. */
        KodaPopusta koda = kodePopusta.zaBrezplacnoRegistracijo(
                v.kodaPopusta(), KodePopustaStoritev.vlogaRegistracije(v.jeOrganizator(), v.jeNavijac()),
                naslovIp, email).orElse(null);
        preveriOmejitevPosiljanja(email, naslovIp);

        /* Zgostitev gesla se izracuna VEDNO, tudi ce racun ne bo nastal - BCrypt
           je najdrazji korak in brez njega bi bil odgovor za zaseden naslov
           merljivo hitrejsi, torej bi cas razkril, kaj odgovor skriva. */
        String gesloHash = kodirnik.encode(v.geslo());

        ustvariRacunInPosljiKodo(v, email, gesloHash, preverjen, koda);
        return new RegistracijaOdgovorDto(email, preverjen.emailSkrbnika() != null);
    }

    /* Popravek naslova na koraku s kodo: racun z napacnim naslovom ne sme cakati
       48 ur na ciscenje - drzi mesto kode popusta, admin vidi osebo dvakrat, tujec,
       ki je dobil kodo, pa bi ga lahko potrdil. Izbrise se samo rezervacija brez
       potrjenega naslova in placila, in samo s svojim geslom. Neuspeh je tih
       (racun pobrise ciscenje): odgovor ne sme povedati, ali racun obstaja in
       ali je geslo pravo. */
    private void pobrisiPrejsnjo(PrejsnjaRegistracija prejsnja, String noviEmail, String naslovIp) {
        String email = prejsnja == null ? "" : normalizirajEmail(prejsnja.email());
        // isti naslov zamenja ze ustvariRacunInPosljiKodo
        if (email.isEmpty() || prejsnja.geslo() == null || email.equals(noviEmail)
                || !omejevalnik.dovoliInZabelezi("zamenjava-ip:" + (naslovIp == null ? "?" : naslovIp),
                        NA_IP_NA_URO_ZAMENJAVA, URA)) {
            return;
        }
        Uporabnik u = najdi(email);
        if (u == null || jeZaseden(u) || imaNarocnino(u)) {
            // enak strosek kot primerjava gesla
            kode.preveriNeznanega(prejsnja.geslo());
            return;
        }
        if (kodirnik.matches(prejsnja.geslo(), u.getGesloHash())) {
            izbrisiRezervacijo(u);
        }
    }

    /* Potrjen naslov, administrator ali racun, ki ga je admin zavrnil (zavrnitev
       je odlocitev, ki je nova registracija ne sme obiti), ostane zaseden. */
    private static boolean jeZaseden(Uporabnik u) {
        return u.jeEmailPotrjen() || u.getVloga() == Vloga.ADMIN || u.getStatus() == StatusRacuna.ZAVRNJEN;
    }

    /* Placan, a nepotrjen racun. Izbris bi odnesel narocnino (ON DELETE CASCADE),
       Stripe pa bi placniku zaracunaval naprej. Velja vsaka vrstica, tudi
       preklicana - isto merilo ima nocno ciscenje (najdiNepotrjeneStarejseOd). */
    private boolean imaNarocnino(Uporabnik u) {
        return narocninaRepozitorij.findByUporabnikId(u.getId()).isPresent();
    }

    /* Placan racun ostane tak, kot je, z geslom vred: novo geslo bi veljalo,
       se preden klicatelj dokaze lastnistvo naslova, in lastnik bi s svojo kodo
       potrdil racun s tujim geslom. */
    private void posljiKodeZaPlacanRacun(Uporabnik u) {
        posta.poslji(u.getUporabniskoIme(),
                SporocilaPoste.potrditevPlacaneRegistracije(kode.ustvari(u, NamenKode.EPOSTA)));
        if (u.cakaSkrbnika()) {
            posljiKodo(u, NamenKode.SKRBNIK);
        }
        racunDnevnik.zabelezi(u.getId(), "Ponovna registracija s tem naslovom: plačan račun ostane, "
                + "poslana je nova koda");
    }

    /* Zacetek placila za naslov, katerega registracija je ze placana in caka samo
       se kodo: true pomeni, da se novo placilo ne sme zaceti (druga narocnina bi
       tekla vzporedno). Omejitev posiljanja tu ni napaka - prejsnja koda je se
       na poti in oseba gre na isti korak. */
    @Transactional
    public boolean posljiKodoZePlacani(String vnosEmail, String naslovIp) {
        String email = normalizirajEmail(vnosEmail);
        Uporabnik u = najdi(email);
        if (u == null || jeZaseden(u) || !imaNarocnino(u)) {
            return false;
        }
        try {
            preveriOmejitevPosiljanja(email, naslovIp);
        } catch (PrevecZahtevIzjema prejsnjaKodaVelja) {
            return true;
        }
        posljiKodeZaPlacanRacun(u);
        return true;
    }

    private void izbrisiRezervacijo(Uporabnik u) {
        kode.pobrisiVse(u);
        uporabnikRepozitorij.delete(u);
        uporabnikRepozitorij.flush();
    }

    /* Isto kot registriraj(), a za placljiv paket: geslo je ze zgosceno
       (izracunano ob zacetku Stripe placila) in racuna se ne sme ustvariti,
       dokler PlacilaStoritev ne dobi potrditve placila prek webhooka - zato
       tu ni ne omejitve posiljanja (klic pride s Stripovega streznika, ne
       s klientovega IP-ja) ne ponovnega izracuna zgostitve. Vnos je bil
       preverjen ze ob zacetku placila (preveriPolja), a se preveri znova -
       med placilom je lahko admin racun ze povezal ali zavrnil.

       Vrne prazno, ce racun NI nastal (naslov je medtem postal potrjen,
       admin, zavrnjen ali ze placan - glej ustvariRacunInPosljiKodo): PlacilaStoritev
       takrat placane narocnine noce obesiti na tuj racun in placilo pusti
       za rocno obravnavo. */
    @Transactional
    public Optional<Uporabnik> registrirajPoPlacilu(RegistracijaVnos v, String gesloHash) {
        String email = normalizirajEmail(v.email());
        // koda popusta (ODSTOTEK) je bila ze uporabljena v Stripovem kuponu in jo zabelezi
        // PlacilaStoritev iz cakajoce registracije - tu je nikoli ni
        return ustvariRacunInPosljiKodo(v, email, gesloHash, preveriPolja(v), null);
    }

    /* Vrne novo ustvarjen racun, ali prazno, ce je naslov medtem postal
       neuporaben za novo registracijo (glej komentar ob registrirajPoPlacilu).
       `koda` je koda popusta, ki jo racun uporabi (prosta registracija), ali null. */
    private Optional<Uporabnik> ustvariRacunInPosljiKodo(RegistracijaVnos v, String email,
                                                          String gesloHash, PreverjenVnos preverjen,
                                                          KodaPopusta koda) {
        Vloga vloga = v.jeOrganizator() ? Vloga.ORGANIZATOR : v.jeNavijac() ? Vloga.NAVIJAC : Vloga.IGRALEC;
        LocalDate datumRojstva = preverjen.datumRojstva();
        String emailSkrbnika = preverjen.emailSkrbnika();

        Optional<Uporabnik> obstojeci = uporabnikRepozitorij.findByUporabniskoImeIgnoreCase(email);
        if (obstojeci.isPresent()) {
            Uporabnik o = obstojeci.get();
            if (jeZaseden(o)) {
                posta.poslji(email, SporocilaPoste.obstojeciRacun());
                // enak strosek kot zgostitev kode, ki bi sicer nastala
                kode.preveriNeznanega("000000");
                return Optional.empty();
            }
            if (imaNarocnino(o)) {
                posljiKodeZaPlacanRacun(o);
                return Optional.empty();
            }
            /* Nepotrjen ostanek prejsnjega poskusa: lastnistva naslova ni
               dokazal nihce, zato ga nova registracija zamenja. */
            izbrisiRezervacijo(o);
        }

        Uporabnik u = new Uporabnik(email, gesloHash, vloga);
        u.setStatus(StatusRacuna.CAKA);
        u.setPrijavljenoIme(v.ime().trim());
        u.setPrijavljeniPriimek(v.priimek().trim());
        u.setPrijavljeniDatumRojstva(datumRojstva);
        u.setEmailSkrbnika(emailSkrbnika);
        u.setNiMojZapis(vloga == Vloga.IGRALEC && v.jeZapisZavrnjen());
        if (v.idKlub() != null) {
            Klub klub = klubRepozitorij.findById(v.idKlub())
                    .orElseThrow(() -> new NiNajdenoIzjema("Klub z id " + v.idKlub() + " ne obstaja."));
            u.setKlubZelja(klub);
        }
        u = uporabnikRepozitorij.save(u);
        racunDnevnik.zabelezi(u.getId(), "Registracija (" + switch (vloga) {
            case ORGANIZATOR -> "organizator";
            case NAVIJAC -> "navijač";
            default -> "igralec";
        } + ")");
        if (u.isNiMojZapis()) {
            racunDnevnik.zabelezi(u.getId(), "Pri najdenem zapisu izbrano »Ni moj zapis«");
        }
        if (koda != null) {
            kodePopusta.zabeleziUporabo(u, koda);
        }

        posljiKodo(u, NamenKode.EPOSTA);
        if (emailSkrbnika != null) {
            posljiKodo(u, NamenKode.SKRBNIK);
        }
        return Optional.of(u);
    }

    /* Isti pogoj kot v ustvariRacunInPosljiKodo - izpostavljen placilnemu
       toku, da ne zaracuna registracije na naslov, ki bi jo tako ali tako
       zavrnil. Namenoma preverja SAMO ta pogoj (ne posilja obvestila kot
       registriraj) - klicatelj se odloci, kaj z odgovorom. */
    boolean jeEmailProstZaRegistracijo(String email) {
        return uporabnikRepozitorij.findByUporabniskoImeIgnoreCase(email)
                .map(o -> !jeZaseden(o))
                .orElse(true);
    }

    /* Vpis kode s potrjenega naslova. Ob uspehu se racun poskusi samodejno
       povezati z igralcem. */
    @Transactional
    public PotrditevOdgovorDto potrdiEposto(PotrditevKodeVnos v) {
        Uporabnik u = najdi(v.email());
        boolean pravilna;
        if (u == null || u.jeEmailPotrjen()) {
            kode.preveriNeznanega(v.koda());
            pravilna = false;
        } else {
            pravilna = kode.preveri(u, NamenKode.EPOSTA, v.koda());
        }
        if (!pravilna) {
            throw new NeveljavenVnosIzjema(NAPACNA_KODA);
        }
        u.setEmailPotrjenOb(LocalDateTime.now());
        racunDnevnik.zabelezi(u.getId(), "E-pošta potrjena s kodo");
        return poPotrditvi(u);
    }

    /* Vpis kode, ki jo je dobil skrbnik (otrok jo prepise). */
    @Transactional
    public PotrditevOdgovorDto potrdiSkrbnika(PotrditevKodeVnos v) {
        Uporabnik u = najdi(v.email());
        boolean pravilna;
        if (u == null || !u.cakaSkrbnika()) {
            kode.preveriNeznanega(v.koda());
            pravilna = false;
        } else {
            pravilna = kode.preveri(u, NamenKode.SKRBNIK, v.koda());
        }
        if (!pravilna) {
            throw new NeveljavenVnosIzjema(NAPACNA_KODA);
        }
        u.setSkrbnikPotrjenOb(LocalDateTime.now());
        racunDnevnik.zabelezi(u.getId(), "Skrbnik potrdil soglasje s kodo");
        return poPotrditvi(u);
    }

    /* Korak po vsaki pravilni kodi (naslov, skrbnik): samodejna povezava, sicer
       zacasna z obvestilom adminu. Navijac povezave nima in admina ne caka. */
    private PotrditevOdgovorDto poPotrditvi(Uporabnik u) {
        boolean povezan = poskusiSamodejnoPovezavo(u);
        if (!povezan && !potrdiNavijaca(u)) {
            if (povezava.poveziZacasno(u)) {
                dnevnik.info("Racun {} zacasno povezan z igralcem {}.", u.getId(), u.getIgralec().getId());
                // racun ze deluje kot povezan, zato preizkus tece od zdaj in ne od adminove potrditve
                preizkus.zacni(u, LocalDateTime.now());
            }
            obvestiAdminaCeCaka(u);
        }
        uporabnikRepozitorij.save(u);
        return odgovor(u, povezan);
    }

    /* Nova koda za naslov ali skrbnika. Brez odgovora o obstoju racuna. */
    @Transactional
    public void ponovnoPoslji(PonovnoPosiljanjeVnos v, String naslovIp) {
        if (v.namen() == NamenKode.GESLO) {
            throw new NeveljavenVnosIzjema("Za geslo uporabi »Pozabljeno geslo«.");
        }
        String email = normalizirajEmail(v.email());
        preveriOmejitevPosiljanja(email, naslovIp);
        Uporabnik u = najdi(email);
        if (u == null || u.getVloga() == Vloga.ADMIN) {
            return;
        }
        if (v.namen() == NamenKode.EPOSTA && !u.jeEmailPotrjen()) {
            posljiKodo(u, NamenKode.EPOSTA);
        } else if (v.namen() == NamenKode.SKRBNIK && u.cakaSkrbnika()) {
            posljiKodo(u, NamenKode.SKRBNIK);
        }
    }

    // ---------- Pozabljeno geslo ----------

    /* Koda za novo geslo gre samo na POTRJEN naslov aktivnega racuna osebe;
       administratorjevega gesla ta pot ne ponastavlja. */
    @Transactional
    public void pozabljenoGeslo(String vnosEmail, String naslovIp) {
        String email = normalizirajEmail(vnosEmail);
        preveriOmejitevPosiljanja(email, naslovIp);
        Uporabnik u = najdi(email);
        if (u == null || u.getVloga() == Vloga.ADMIN || !u.jeEmailPotrjen() || !u.isAktiven()) {
            return;
        }
        posljiKodo(u, NamenKode.GESLO);
    }

    @Transactional
    public void novoGeslo(NovoGesloVnos v) {
        Uporabnik u = najdi(v.email());
        boolean pravilna;
        if (u == null || u.getVloga() == Vloga.ADMIN) {
            kode.preveriNeznanega(v.koda());
            pravilna = false;
        } else {
            pravilna = kode.preveri(u, NamenKode.GESLO, v.koda());
        }
        if (!pravilna) {
            throw new NeveljavenVnosIzjema(NAPACNA_KODA);
        }
        u.setGesloHash(kodirnik.encode(v.geslo()));
        uporabnikRepozitorij.save(u);
        /* Kdor je dokazal lastnistvo naslova, ni napadalec: morebitna blokada
           prijave zaradi prejsnjega ugibanja odpade. */
        omejevalnik.pocistiPrijaveRacuna(u.getUporabniskoIme());
    }

    // ---------- Predogled zapisa (pred registracijo) ----------

    /* Predogled zapisa med igralci PRED registracijo (korak "Klub in zapis"
       registracijskega toka v vmesniku): isto ujemanje kot samodejna
       povezava (ime, priimek, datum rojstva - brez sumnikov/velikih crk), a
       brez racuna in e-poste, da gost vidi, kateri zapis se bo povezal, se
       preden vpise geslo. Odgovor samo NAPOVE ujemanje; dejansko povezavo
       naredi sele poskusiSamodejnoPovezavo ob potrditvi e-poste (isti
       pogoji, plus da racun med tem ni bil ze povezan drugam). Zacasne povezave
       ne napove: gost brez racuna ne izve, da igralca poznamo le po letniku. */
    @Transactional(readOnly = true)
    public PredogledZapisaDto predogledZapisa(PredogledZapisaVnos v, String naslovIp) {
        preveriOmejitevPredogleda(naslovIp);
        List<Igralec> kandidati = povezava.natancni(v.ime(), v.priimek(), preverjenDatumRojstva(v.datumRojstva()));
        if (kandidati.size() != 1 || povezava.imaPotrjenRacun(kandidati.get(0).getId())) {
            return PredogledZapisaDto.BREZ_ZADETKA;
        }
        return PredogledZapisaDto.iz(igralci.najdi(kandidati.get(0).getId()));
    }

    private void preveriOmejitevPredogleda(String naslovIp) {
        String kljuc = "predogled-ip:" + (naslovIp == null ? "?" : naslovIp);
        if (omejevalnik.jeCezMejo(kljuc, NA_IP_NA_URO_PREDOGLED, URA)) {
            throw new PrevecZahtevIzjema("Preveč poskusov. Poskusi čez eno uro.");
        }
        omejevalnik.zabelezi(kljuc);
    }

    // ---------- Samodejna povezava ----------

    /* Racun igralca se povezze z zapisom v sifrantu, ce so pogoji izpolnjeni
       (potrjen naslov, soglasje skrbnika, ce je potrebno) in ce se ime,
       priimek in TOCEN datum rojstva ujemajo z NATANKO ENIM igralcem brez
       potrjenega racuna. Zapisa, ki ga je oseba zavrnila, ji ne vsilimo.
       Vrne true, ce je povezava nastala. */
    boolean poskusiSamodejnoPovezavo(Uporabnik u) {
        if (u.getVloga() != Vloga.IGRALEC || u.getIgralec() != null
                || u.getStatus() != StatusRacuna.CAKA || u.isNiMojZapis()
                || !u.jeEmailPotrjen() || u.cakaSkrbnika()
                || u.getPrijavljeniDatumRojstva() == null) {
            return false;
        }
        List<Igralec> kandidati = povezava.natancni(u.getPrijavljenoIme(), u.getPrijavljeniPriimek(),
                u.getPrijavljeniDatumRojstva());
        if (kandidati.size() != 1) {
            return false;
        }
        Igralec igralec = kandidati.get(0);
        if (!povezava.sprosti(igralec.getId(), u)) {
            return false;
        }
        u.setIgralec(igralec);
        u.setStatus(StatusRacuna.POTRJEN);
        u.setAktiven(true);
        u.setVirPovezave(VirPovezave.SAMODEJNO);
        u.setPovezanOb(LocalDateTime.now());
        dnevnik.info("Racun {} samodejno povezan z igralcem {}.", u.getId(), igralec.getId());
        racunDnevnik.zabelezi(u.getId(), "Samodejno povezan z igralcem " + igralec.polnoIme());
        preizkus.zacni(u, LocalDateTime.now());
        return true;
    }

    /* Navijac nima zapisa, s katerim bi ga admin povezal, in nicesar, kar bi
       admin presojal: racun je potrjen, ko je dokazano lastnistvo naslova (in
       soglasje skrbnika pri mlajsih od 15 let). Vrne true, ce je ravno zdaj
       postal potrjen. */
    boolean potrdiNavijaca(Uporabnik u) {
        if (u.getVloga() != Vloga.NAVIJAC || u.getStatus() != StatusRacuna.CAKA
                || !u.jeEmailPotrjen() || u.cakaSkrbnika()) {
            return false;
        }
        u.setStatus(StatusRacuna.POTRJEN);
        u.setAktiven(true);
        racunDnevnik.zabelezi(u.getId(), "Račun navijača potrjen (brez administratorja)");
        // koda NAVIJAC_MESECI: paket Navijač brez plačila teče od tu, ne od registracije
        kodePopusta.uveljaviZaNavijaca(u, LocalDateTime.now());
        return true;
    }

    /* Racun, ki po potrditvi naslova (in skrbnika) caka na admina - igralec brez
       samodejne povezave ali organizator, ki ga potrdi vedno admin -, mu to
       javi z e-posto. Ravno takrat in ne ze ob registraciji (nepotrjen naslov
       je le rezervacija). Klic je na obeh mestih, kjer racun lahko pride do
       tega stanja (koda naslova, koda skrbnika): pogoj postane resnicen
       natanko enkrat, zato obvestilo ne gre dvakrat. Zacasno povezan racun se
       vedno caka na odlocitev in obvestilo dobi; samodejno povezan je ze
       POTRJEN, kot admin, zato ju pogoj statusa izloci. */
    private void obvestiAdminaCeCaka(Uporabnik u) {
        // navijac admina ne caka nikoli (potrdiNavijaca)
        if (u.getStatus() != StatusRacuna.CAKA
                || !u.jeEmailPotrjen() || u.cakaSkrbnika() || u.getVloga() == Vloga.NAVIJAC) {
            return;
        }
        obvestiloAdminu.zahtevaCaka(u, u.getVloga() == Vloga.ORGANIZATOR
                ? ObvestiloAdminuStoritev.RAZLOG_ORGANIZATOR : povezava.razlogCakanja(u));
    }

    // ---------- Pomozno ----------

    static boolean potrebujeSkrbnika(LocalDate datumRojstva) {
        return Period.between(datumRojstva, LocalDate.now()).getYears() < STAROST_SKRBNIKA;
    }

    static String normalizirajEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    private Uporabnik najdi(String email) {
        return uporabnikRepozitorij.findByUporabniskoImeIgnoreCase(normalizirajEmail(email)).orElse(null);
    }

    private PotrditevOdgovorDto odgovor(Uporabnik u, boolean povezan) {
        // preizkus in paket iz kode popusta nista placana: Stripove narocnine nimata
        Optional<Narocnina> placana = narocninaRepozitorij.findByUporabnikId(u.getId())
                .filter(n -> n.getStripeNarocninaId() != null);
        return new PotrditevOdgovorDto(povezan, u.cakaSkrbnika(), u.getVloga() == Vloga.ORGANIZATOR,
                u.jePovezanIgralec() ? preizkus.veljaDo(u, LocalDateTime.now()) : null, u.jePotrjenNavijac(),
                u.jeZacasnoPovezan(), placana.map(Narocnina::getPaket).orElse(null),
                placana.map(Narocnina::getCiklus).orElse(null));
    }

    private void posljiKodo(Uporabnik u, NamenKode namen) {
        String koda = kode.ustvari(u, namen);
        switch (namen) {
            case EPOSTA -> posta.poslji(u.getUporabniskoIme(), SporocilaPoste.potrditevEposte(koda));
            case SKRBNIK -> posta.poslji(u.getEmailSkrbnika(), SporocilaPoste.soglasjeSkrbnika(
                    u.getPrijavljenoIme() + " " + u.getPrijavljeniPriimek(), koda));
            case GESLO -> posta.poslji(u.getUporabniskoIme(), SporocilaPoste.pozabljenoGeslo(koda));
        }
    }

    private void preveriOmejitevPosiljanja(String email, String naslovIp) {
        String kljucNaslova = "koda:" + email;
        String kljucIp = "koda-ip:" + (naslovIp == null ? "?" : naslovIp);
        if (omejevalnik.jeCezMejo(kljucNaslova, NA_NASLOV_NA_MINUTO, MINUTA)) {
            throw new PrevecZahtevIzjema("Kodo smo pravkar poslali. Počakaj minuto, preden zahtevaš novo.");
        }
        if (omejevalnik.jeCezMejo(kljucNaslova, NA_NASLOV_NA_URO, URA)
                || omejevalnik.jeCezMejo(kljucIp, NA_IP_NA_URO, URA)) {
            throw new PrevecZahtevIzjema("Preveč zahtev za kodo. Poskusi čez eno uro.");
        }
        omejevalnik.zabelezi(kljucNaslova);
        omejevalnik.zabelezi(kljucIp);
    }

    private static LocalDate preverjenDatumRojstva(LocalDate datum) {
        if (datum == null) {
            throw new NeveljavenVnosIzjema("Datum rojstva je obvezen.");
        }
        LocalDate danes = LocalDate.now();
        if (!datum.isBefore(danes) || datum.isBefore(danes.minusYears(110))) {
            throw new NeveljavenVnosIzjema("Datum rojstva ni veljaven.");
        }
        return datum;
    }

    private static String preverjenEmailSkrbnika(String vnos, String emailOtroka) {
        if (vnos == null || vnos.isBlank()) {
            throw new NeveljavenVnosIzjema(
                    "Za mlajše od 15 let je obvezna e-pošta starša oz. skrbnika.");
        }
        String email = normalizirajEmail(vnos);
        if (!email.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+")) {
            throw new NeveljavenVnosIzjema("E-pošta skrbnika ni veljavna.");
        }
        if (email.equals(emailOtroka)) {
            throw new NeveljavenVnosIzjema("E-pošta skrbnika mora biti drugačna od e-pošte otroka.");
        }
        return email;
    }
}
