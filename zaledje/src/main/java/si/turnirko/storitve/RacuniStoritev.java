/* Racuni igralcev: potrjevanje s strani administratorja, razvezava,
   zamenjava gesla in upravljanje dostopa. Registracija, potrditev e-poste in
   pozabljeno geslo so v RegistracijaStoritev.

   Racun nastane v stanju CAKA in sam po sebi ne daje nobene pravice - dokler
   ni povezan z zapisom igralca (administrator ali samodejna povezava),
   uporabnik ne vidi nicesar zasebnega. Povezava je enolicna v obe smeri:
   en igralec ima najvec en racun. */
package si.turnirko.storitve;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import si.turnirko.dto.PotrditevRacunaVnos;
import si.turnirko.dto.RacunIgralcaDto;
import si.turnirko.dto.SpremembaGeslaVnos;
import si.turnirko.dto.UporabnikDto;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.izjeme.NeveljavenVnosIzjema;
import si.turnirko.izjeme.NiNajdenoIzjema;
import si.turnirko.modeli.Igralec;
import si.turnirko.modeli.Klub;
import si.turnirko.modeli.Narocnina;
import si.turnirko.modeli.Paket;
import si.turnirko.modeli.StatusRacuna;
import si.turnirko.modeli.Uporabnik;
import si.turnirko.modeli.VirPovezave;
import si.turnirko.modeli.Vloga;
import si.turnirko.pomozno.SlovenskaAbeceda;
import si.turnirko.posta.PostaStoritev;
import si.turnirko.posta.SporocilaPoste;
import si.turnirko.repozitoriji.DostopOrganizatorjaRepozitorij;
import si.turnirko.repozitoriji.IgralecRepozitorij;
import si.turnirko.repozitoriji.KlubRepozitorij;
import si.turnirko.repozitoriji.NarocninaRepozitorij;
import si.turnirko.repozitoriji.UporabnikRepozitorij;

@Service
public class RacuniStoritev {

    private final UporabnikRepozitorij uporabnikRepozitorij;
    private final IgralecRepozitorij igralecRepozitorij;
    private final KlubRepozitorij klubRepozitorij;
    private final NarocninaRepozitorij narocninaRepozitorij;
    private final DostopOrganizatorjaRepozitorij dostopRepozitorij;
    private final CenikStoritev cenik;
    private final PasswordEncoder kodirnik;
    private final KodeStoritev kode;
    private final RacunDnevnikStoritev dnevnik;
    private final NarocninaStoritev narocninaStoritev;
    private final PreizkusPremiumStoritev preizkus;
    private final KodePopustaStoritev kodePopusta;
    private final UpravljanjeNarocnineStoritev upravljanjeNarocnine;
    private final PovezavaRacunaStoritev povezava;
    private final DostopDoBranja dostopDoBranja;
    private final PostaStoritev posta;
    private final String koren;

    public RacuniStoritev(UporabnikRepozitorij uporabnikRepozitorij,
                          IgralecRepozitorij igralecRepozitorij,
                          KlubRepozitorij klubRepozitorij,
                          NarocninaRepozitorij narocninaRepozitorij,
                          DostopOrganizatorjaRepozitorij dostopRepozitorij,
                          CenikStoritev cenik,
                          PasswordEncoder kodirnik,
                          KodeStoritev kode,
                          RacunDnevnikStoritev dnevnik,
                          NarocninaStoritev narocninaStoritev,
                          PreizkusPremiumStoritev preizkus,
                          KodePopustaStoritev kodePopusta,
                          UpravljanjeNarocnineStoritev upravljanjeNarocnine,
                          PovezavaRacunaStoritev povezava,
                          DostopDoBranja dostopDoBranja,
                          PostaStoritev posta,
                          @Value("${turnirko.stripe.vrni-na}") String koren) {
        this.uporabnikRepozitorij = uporabnikRepozitorij;
        this.igralecRepozitorij = igralecRepozitorij;
        this.klubRepozitorij = klubRepozitorij;
        this.narocninaRepozitorij = narocninaRepozitorij;
        this.dostopRepozitorij = dostopRepozitorij;
        this.cenik = cenik;
        this.kodirnik = kodirnik;
        this.kode = kode;
        this.dnevnik = dnevnik;
        this.narocninaStoritev = narocninaStoritev;
        this.preizkus = preizkus;
        this.kodePopusta = kodePopusta;
        this.upravljanjeNarocnine = upravljanjeNarocnine;
        this.povezava = povezava;
        this.dostopDoBranja = dostopDoBranja;
        this.posta = posta;
        this.koren = koren;
    }

    // ---------- Lastni racun ----------

    /* Profil trenutno prijavljenega uporabnika. */
    @Transactional(readOnly = true)
    public UporabnikDto profil(String prijavnoIme) {
        Uporabnik u = najdiPoPrijavnemImenu(prijavnoIme);
        Boolean starejsiOd21 = u.getVloga() == Vloga.IGRALEC && u.getPrijavljeniDatumRojstva() != null
                ? cenik.stariEnaindvajset(u.getPrijavljeniDatumRojstva())
                : null;
        UporabnikDto dto = UporabnikDto.iz(u, narocninaRepozitorij.findByUporabnikId(u.getId()).orElse(null),
                starejsiOd21);
        // dodeljena tekmovanja (V62): vmesnik po njih pokaze urejanje
        if (u.getVloga() == Vloga.ORGANIZATOR) {
            dto = dto.zDostopom(dostopRepozitorij.idjiTurnirjev(u.getId()), dostopRepozitorij.idjiLig(u.getId()));
        }
        // Premium prek druzine (V59): vmesnik ga bere iz paketa racuna, zato ga vidi kot lastnega
        if (!(dto.paket() == Paket.PREMIUM && dto.paketAktiven()) && narocninaStoritev.imaDruzinskiPremium(u)) {
            return dto.zDruzinskimPremiumom();
        }
        return dto;
    }

    /* Zamenjava lastnega gesla; staro geslo se mora ujemati. */
    @Transactional
    public void zamenjajGeslo(String prijavnoIme, SpremembaGeslaVnos v) {
        Uporabnik u = najdiPoPrijavnemImenu(prijavnoIme);
        if (!kodirnik.matches(v.staro(), u.getGesloHash())) {
            throw new NeveljavenVnosIzjema("Staro geslo ni pravilno.");
        }
        if (kodirnik.matches(v.novo(), u.getGesloHash())) {
            throw new NeveljavenVnosIzjema("Novo geslo mora biti drugacno od starega.");
        }
        u.setGesloHash(kodirnik.encode(v.novo()));
        uporabnikRepozitorij.save(u);
    }

    // ---------- Administracija racunov ----------

    @Transactional(readOnly = true)
    public List<RacunIgralcaDto> racuni() {
        // naročnine vseh računov naenkrat - ena poizvedba, ne ena na račun
        Map<Long, Narocnina> narocnine = new HashMap<>();
        for (Narocnina n : narocninaRepozitorij.najdiVseZRacuni()) {
            narocnine.put(n.getUporabnik().getId(), n);
        }
        // prijave in dnevnik: ena poizvedba za vse racune, ne ena na racun
        Map<Long, RacunIgralcaDto.Prijave> prijave = dnevnik.prijaveVsehRacunov();
        Map<Long, List<RacunIgralcaDto.Dogodek>> dnevniki = dnevnik.dnevnikVsehRacunov();
        LocalDate danes = LocalDate.now();
        List<RacunIgralcaDto> seznam = new ArrayList<>();
        List<Uporabnik> vsi = uporabnikRepozitorij.najdiRacuneOseb();
        // sifrant samo, ce kdo caka, in enkrat za vse cakajoce
        List<Igralec> aktivni = vsi.stream().anyMatch(RacuniStoritev::cakaPovezavo)
                ? igralecRepozitorij.najdiAktivne() : List.of();
        // igralci z racunom: tudi tisti, na katere racun sele caka (zacasna povezava)
        Map<Long, Uporabnik> poIgralcu = new HashMap<>();
        for (Uporabnik u : vsi) {
            if (u.getIgralec() != null) {
                poIgralcu.put(u.getIgralec().getId(), u);
            }
        }
        for (Uporabnik u : vsi) {
            // predlogi za povezavo veljajo le pri cakajocem racunu IGRALCA
            // (organizatorja ne povezujemo z zapisom v sifrantu igralcev)
            boolean predlagaj = cakaPovezavo(u);
            Narocnina n = narocnine.get(u.getId());
            seznam.add(RacunIgralcaDto.iz(u, predlagaj ? predlogi(u, aktivni, poIgralcu) : List.of(),
                    predlagaj ? povezava.razlogCakanja(u, aktivni) : null,
                    narocnina(u, n), prijave.get(u.getId()), poraba(u, n, danes),
                    dnevniki.getOrDefault(u.getId(), List.of())));
        }
        return seznam;
    }

    /* Igralci IN organizatorji, ki cakajo na admina in so za to pripravljeni
       (naslov potrjen, skrbnik tudi) - nepotrjene registracije ne stejejo. */
    @Transactional(readOnly = true)
    public long steviloCakajocih() {
        return uporabnikRepozitorij.steviloCakajocihNaAdmina();
    }

    /* Potrditev igralca: racun se poveze z igralcem in s tem dobi dostop do
       svoje statistike (zacasno povezan ga ze ima in ga tu obdrzi). Igralec, ki
       potrjen racun ze ima, se ne sme povezati se enkrat; zacasno povezavo
       drugega racuna potrditev izrine. Prva povezava zacne preizkus Premium
       (PreizkusPremiumStoritev), igralec pa o potrditvi dobi e-posto. */
    @Transactional
    public RacunIgralcaDto potrdi(Long idRacuna, PotrditevRacunaVnos v) {
        Uporabnik u = najdiRacun(idRacuna);
        if (u.getVloga() != Vloga.IGRALEC) {
            throw new DomenskaIzjema("Ta racun ni igralski - uporabi potrditev organizatorja.");
        }
        Igralec igralec = igralecRepozitorij.najdiZVsem(v.idIgralec())
                .orElseThrow(() -> new NiNajdenoIzjema("Igralec z id " + v.idIgralec() + " ne obstaja."));
        if (igralec.isArhiviran()) {
            throw new DomenskaIzjema("Arhiviranemu igralcu ni mogoce dodeliti dostopa.");
        }
        if (!povezava.sprosti(igralec.getId(), u)) {
            throw new DomenskaIzjema("Igralec " + igralec.polnoIme() + " ima dostop ze dodeljen.");
        }
        boolean jeCakal = u.getStatus() == StatusRacuna.CAKA;
        u.setIgralec(igralec);
        u.setStatus(StatusRacuna.POTRJEN);
        u.setAktiven(true);
        u.setVirPovezave(VirPovezave.ADMIN);
        // odlocil je admin: po morebitni razvezavi razlog cakanja ni vec »Ni moj zapis«
        u.setNiMojZapis(false);
        u.setPovezanOb(LocalDateTime.now());
        uporabnikRepozitorij.save(u);
        dnevnik.zabelezi(u.getId(), "Administrator povezal z igralcem " + igralec.polnoIme());
        dopolniDatumRojstva(igralec, u);
        preizkus.zacni(u, LocalDateTime.now());
        // naslov brez vpisane kode ni dokazano njegov, zato nanj ne gre nic o igralcu
        if (jeCakal && u.jeEmailPotrjen()) {
            posta.poslji(u.getUporabniskoIme(), SporocilaPoste.racunPotrjen(igralec.polnoIme(), koren + "/moj-profil"));
        }
        return racunDto(u, List.of());
    }

    /* Igralcu, ki mu cel datum rojstva ni znan (samo letnik, ugiban ali neznan),
       ga potrditev zapise iz registracije: admin je s povezavo potrdil, da gre
       za isto osebo. Tocnega datuma nikoli ne prepise. Datum, ki je letniku v
       nasprotju, ostane neuporabljen - vpisal bi ga npr. stars, ki je ob
       registraciji otroka navedel svoj datum. */
    private void dopolniDatumRojstva(Igralec igralec, Uporabnik u) {
        LocalDate navedeni = u.getPrijavljeniDatumRojstva();
        if (navedeni == null || igralec.isAnonimiziran() || igralec.imaTocenDatumRojstva()
                || !PovezavaRacunaStoritev.datumDopusca(igralec, navedeni)
                || (navedeni.equals(igralec.getDatumRojstva()) && !igralec.isDatumRojstvaUgiban())) {
            return;
        }
        igralec.setDatumRojstva(navedeni);
        igralec.setDatumRojstvaUgiban(false);
        igralecRepozitorij.save(igralec);
        // datuma v dnevniku racuna ni: anonimizacija iz njega brise samo ime
        dnevnik.zabelezi(u.getId(), "Igralcu zapisan datum rojstva iz registracije");
    }

    /* Racun igralca, ki ga mora povezati admin: samo zanj so predlogi in razlog. */
    private static boolean cakaPovezavo(Uporabnik u) {
        return u.getVloga() == Vloga.IGRALEC && u.getStatus() == StatusRacuna.CAKA;
    }

    /* Razvezava: racun ostane (z e-posto in geslom), a brez igralca in spet v
       stanju CAKA - za primer, ko je samodejna povezava zgresila soimenjaka
       ali je admin izbral napacnega. Nato ga lahko poveze znova. */
    @Transactional
    public RacunIgralcaDto razvezi(Long idRacuna) {
        Uporabnik u = najdiRacun(idRacuna);
        if (u.getVloga() != Vloga.IGRALEC || u.getIgralec() == null) {
            throw new DomenskaIzjema("Racun ni povezan z igralcem.");
        }
        u.setIgralec(null);
        u.setStatus(StatusRacuna.CAKA);
        u.setVirPovezave(null);
        u.setPovezanOb(null);
        uporabnikRepozitorij.save(u);
        dnevnik.zabelezi(u.getId(), "Administrator razvezal račun od igralca");
        return racunDto(u, List.of());
    }

    /* Potrditev organizatorja: racun dobi vlogo organizatorja in (neobvezno)
       pripadnost klubu, po katerem se doloci klubsko soupravljanje tekmovanj.
       Za razliko od igralca se ne poveze z zapisom v sifrantu igralcev.
       Organizator s kodo popusta za paket brez placila (ORGANIZATOR_MESECI) ga
       dobi ob tej potrditvi. O prvi potrditvi dobi e-posto; ponovna (zamenjava
       kluba) in povratek zavrnjenega racuna sta brez nje, enako kot pri igralcu. */
    @Transactional
    public RacunIgralcaDto potrdiOrganizatorja(Long idRacuna, Long idKlub) {
        Uporabnik u = najdiRacun(idRacuna);
        if (u.getVloga() != Vloga.ORGANIZATOR) {
            throw new DomenskaIzjema("Ta racun ni organizatorski - uporabi potrditev igralca.");
        }
        if (idKlub != null) {
            Klub klub = klubRepozitorij.findById(idKlub)
                    .orElseThrow(() -> new NiNajdenoIzjema("Klub z id " + idKlub + " ne obstaja."));
            u.setKlub(klub);
        } else {
            u.setKlub(null); // organizator brez kluba upravlja samo svoja tekmovanja
        }
        boolean jeCakal = u.getStatus() == StatusRacuna.CAKA;
        u.setStatus(StatusRacuna.POTRJEN);
        u.setAktiven(true);
        // pri organizatorju je to datum potrditve (karton ga kaze kot »Potrjen«)
        u.setPovezanOb(LocalDateTime.now());
        uporabnikRepozitorij.save(u);
        dnevnik.zabelezi(u.getId(), "Administrator potrdil organizatorja"
                + (u.getKlub() != null ? " (" + u.getKlub().getIme() + ")" : ""));
        // paket brez placila iz kode popusta (V53) zacne teci sele zdaj, ne ze ob registraciji
        kodePopusta.uveljaviZaOrganizatorja(u, LocalDateTime.now());
        if (jeCakal && u.jeEmailPotrjen()) {
            posta.poslji(u.getUporabniskoIme(), SporocilaPoste.organizatorPotrjen(koren + "/moj-profil"));
        }
        return racunDto(u, List.of());
    }

    /* Zavrnitev: racun ostane (da se ista e-posta ne registrira znova),
       a nima ne povezave ne dostopa. Zacasno povezan racun tu izgubi pravice, ki
       jih je imel med cakanjem. */
    @Transactional
    public RacunIgralcaDto zavrni(Long idRacuna) {
        Uporabnik u = najdiRacun(idRacuna);
        u.setStatus(StatusRacuna.ZAVRNJEN);
        u.setIgralec(null);
        u.setVirPovezave(null);
        u.setPovezanOb(null);
        u.setAktiven(false);
        uporabnikRepozitorij.save(u);
        dnevnik.zabelezi(u.getId(), "Administrator zavrnil zahtevo");
        return racunDto(u, List.of());
    }

    /* Vklop/izklop dostopa ze potrjenemu racunu. */
    @Transactional
    public RacunIgralcaDto nastaviAktiven(Long idRacuna, boolean aktiven) {
        Uporabnik u = najdiRacun(idRacuna);
        u.setAktiven(aktiven);
        uporabnikRepozitorij.save(u);
        dnevnik.zabelezi(u.getId(), aktiven ? "Administrator vklopil račun" : "Administrator izklopil račun");
        return racunDto(u, List.of());
    }

    /* Branje listkov in zapisnikov s fotografije za enega organizatorja, dokler je
       v preizkusu (V89, DostopDoBranja). Velja od naslednje zahteve. Izklop ustavi
       tudi sodnike, ki slikajo listke na njegovih turnirjih; dnevnik pove, na
       katerih, ker se slikanje ob ponovnem vklopu ne vrne samo. */
    @Transactional
    public RacunIgralcaDto nastaviBranjeListkov(Long idRacuna, boolean vklopljeno) {
        Uporabnik u = najdiRacun(idRacuna);
        if (!u.jePotrjenOrganizator()) {
            throw new DomenskaIzjema("Branje listkov se vklopi samo potrjenemu organizatorju.");
        }
        if (u.isBranjeListkov() == vklopljeno) {
            return racunDto(u, List.of());
        }
        u.setBranjeListkov(vklopljeno);
        uporabnikRepozitorij.save(u);
        List<String> brezSodnikov = vklopljeno ? List.of() : dostopDoBranja.ugasniSodnike(u);
        dnevnik.zabelezi(u.getId(), "Administrator " + (vklopljeno ? "vklopil" : "izklopil") + " branje listkov"
                + (brezSodnikov.isEmpty() ? "" : "; sodniki ne slikajo več: " + String.join(", ", brezSodnikov)));
        return racunDto(u, List.of());
    }

    /* Izbris racuna. Potreben je, ker zavrnjen racun sicer za vedno zasede
       svojo e-posto - brisanje je edini nacin, da se ista oseba lahko
       registrira znova (ali da se odstrani lazna oz. testna registracija).
       Zapisi igralca in njegovih tekem se s tem ne dotaknejo.

       Placljiva narocnina: njena vrstica izgine z racunom, zato se obnova v
       Stripu ustavi NAJPREJ. Ce Stripe odpove, izjema izbris prepreci - racun
       brez vrstice narocnine, ki mu Stripe se zaracunava, je slabsi od racuna,
       ki ga je treba izbrisati se enkrat. */
    @Transactional
    public void zbrisi(Long idRacuna) {
        Uporabnik u = najdiRacun(idRacuna);
        upravljanjeNarocnine.odstraniNarocninoPredIzbrisom(u);
        kode.pobrisiVse(u);
        uporabnikRepozitorij.delete(u);
    }

    /* Ponastavitev gesla: administrator ga ne vidi, zato mu vrnemo novo
       nakljucno geslo, ki ga izroci igralcu. */
    @Transactional
    public String ponastaviGeslo(Long idRacuna) {
        Uporabnik u = najdiRacun(idRacuna);
        String novo = nakljucnoGeslo();
        u.setGesloHash(kodirnik.encode(novo));
        uporabnikRepozitorij.save(u);
        dnevnik.zabelezi(u.getId(), "Administrator ponastavil geslo");
        return novo;
    }

    /* Administrator nastavi racunu geslo, ki si ga izbere sam (za razliko od
       ponastaviGeslo, ki ga generira). Shranjena je le zgostitev; ker gesla
       kasneje ni mogoce prebrati, je nastavljanje edini nacin, da ga admin
       pozna in izroci igralcu. Staro geslo ni potrebno - administrator
       upravlja tuje racune, ne svojega. */
    @Transactional
    public void nastaviGeslo(Long idRacuna, String geslo) {
        Uporabnik u = najdiRacun(idRacuna);
        u.setGesloHash(kodirnik.encode(geslo));
        uporabnikRepozitorij.save(u);
        dnevnik.zabelezi(u.getId(), "Administrator nastavil geslo");
    }

    // ---------- Pomozno ----------

    /* Odgovor mutacije nosi isti zapis kot seznam - sicer bi po mutaciji
       administrator za trenutek videl drug paket kot v seznamu. */
    private RacunIgralcaDto racunDto(Uporabnik u, List<RacunIgralcaDto.PredlogIgralcaDto> predlogi) {
        Narocnina n = narocninaRepozitorij.findByUporabnikId(u.getId()).orElse(null);
        return RacunIgralcaDto.iz(u, predlogi, null, narocnina(u, n),
                dnevnik.prijave(u.getId()).orElse(null), poraba(u, n, LocalDate.now()),
                dnevnik.dnevnik(u.getId()));
    }

    /* Poraba paketa: samo organizator z organizatorskim paketom. Isti stevili,
       ki ju preverja ustvarjanje turnirja in lige (NarocninaStoritev) - zato ju
       kartona ne sestavljamo iz stetja vrstic. Paket se bere iz zapisa in ne iz
       tega, ali velja: organizator, ki mu je placilo zapadlo, mora administratorju
       se vedno pokazati, koliko je porabil. */
    private RacunIgralcaDto.Poraba poraba(Uporabnik u, Narocnina n, LocalDate danes) {
        if (u.getVloga() != Vloga.ORGANIZATOR || n == null || n.getPaket() == null) {
            return null;
        }
        return narocninaStoritev.omejitev(n.getPaket())
                .map(o -> new RacunIgralcaDto.Poraba(
                        new RacunIgralcaDto.Kvota(
                                (int) narocninaStoritev.steviloLigVSezoni(u.getId(), danes), o.lig()),
                        new RacunIgralcaDto.Kvota(
                                (int) narocninaStoritev.steviloTurnirjevVSezoni(u.getId(), danes),
                                o.turnirjev())))
                .orElse(null);
    }

    /* Igralec in navijac brez zapisa sta Free; organizator brez zapisa nima
       paketa, admin pa ga nima nikoli. Datum konca obdobja gre skozi isti rez kot
       pri naročnini igralca. */
    private static RacunIgralcaDto.NarocninaRacuna narocnina(Uporabnik u, Narocnina n) {
        if (n == null) {
            boolean free = u.getVloga() == Vloga.IGRALEC || u.getVloga() == Vloga.NAVIJAC;
            return new RacunIgralcaDto.NarocninaRacuna(
                    free ? Paket.BREZPLACNO : null, null, null, null, false);
        }
        return new RacunIgralcaDto.NarocninaRacuna(n.getPaket(), n.getStatus(), n.getCiklus(),
                UpravljanjeNarocnineStoritev.dan(n.getTrenutnoObdobjeDo()),
                n.jeVeljavna(LocalDateTime.now()));
    }

    /* Kandidati za povezavo: ujemanje po priimku in imenu, sicer po priimku.
       Namen je prihraniti iskanje - administrator lahko izbere kogarkoli. */
    private static List<RacunIgralcaDto.PredlogIgralcaDto> predlogi(Uporabnik u, List<Igralec> aktivni,
                                                                    Map<Long, Uporabnik> poIgralcu) {
        String ime = normaliziraj(u.getPrijavljenoIme());
        String priimek = normaliziraj(u.getPrijavljeniPriimek());
        if (priimek.isEmpty()) {
            return List.of();
        }
        List<Igralec> ujemajoci = new ArrayList<>(aktivni.stream()
                .filter(i -> normaliziraj(i.getPriimek()).equals(priimek))
                .toList());
        // ujemanje priimka je pogoj; kdor se ujema tudi po imenu, gre na vrh
        ujemajoci.sort(java.util.Comparator
                .comparing((Igralec i) -> !normaliziraj(i.getIme()).equals(ime))
                .thenComparing(Igralec::abecedno, SlovenskaAbeceda.RED));

        return ujemajoci.stream()
                .map(i -> {
                    Uporabnik drugi = poIgralcu.get(i.getId());
                    boolean drug = drugi != null && !drugi.getId().equals(u.getId());
                    return RacunIgralcaDto.PredlogIgralcaDto.iz(i,
                            drug && !drugi.jeZacasnoPovezan(), drug && drugi.jeZacasnoPovezan(),
                            u.getPrijavljeniDatumRojstva() != null
                                    && PovezavaRacunaStoritev.datumDopusca(i, u.getPrijavljeniDatumRojstva()));
                })
                .toList();
    }

    /* Primerjava brez sumnikov in velikih crk, da "Zagar" najde "Žagar".
       Isto pravilo uporablja samodejna povezava (RegistracijaStoritev). */
    static String normaliziraj(String v) {
        if (v == null) {
            return "";
        }
        return java.text.Normalizer.normalize(v.trim().toLowerCase(Locale.ROOT),
                        java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "");
    }

    private static String nakljucnoGeslo() {
        String znaki = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        java.security.SecureRandom nakljucje = new java.security.SecureRandom();
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 10; i++) {
            sb.append(znaki.charAt(nakljucje.nextInt(znaki.length())));
        }
        return sb.toString();
    }

    private Uporabnik najdiPoPrijavnemImenu(String prijavnoIme) {
        return uporabnikRepozitorij.najdiZVsem(prijavnoIme)
                .orElseThrow(() -> new NiNajdenoIzjema("Uporabnik ne obstaja."));
    }

    /* Racun osebe (igralca ali organizatorja); adminovega racuna te poti ne
       urejajo (admin se ne registrira in ne potrjuje). */
    private Uporabnik najdiRacun(Long id) {
        Uporabnik u = uporabnikRepozitorij.najdiZVsemPoId(id)
                .orElseThrow(() -> new NiNajdenoIzjema("Racun z id " + id + " ne obstaja."));
        if (u.getVloga() == Vloga.ADMIN) {
            throw new DomenskaIzjema("Administratorskega racuna ta pot ne ureja.");
        }
        return u;
    }
}
