/* Ligaski vecer s tablicami (V91): LigaskiVecerStoritev, NapraveLigeStoritev in
   ZapisnikTabliceStoritev od razporeda do potrjenega zapisnika.

   Domenska pravila, ki jih ta test varuje (docs/pravila/lige.md, »Vodenje s tablicami«):
   - vecer za dan pobere srecanja dneva in jih razporedi; zaceta ostanejo na svojih mizah;
     srecanje je v kvecjemu enem odprtem veceru;
   - postava ene ekipe je skrita do razkritja, v nobenem odgovoru;
   - par za dvojice je lahko drug kot posamicna igralca;
   - osnutek lestvice in ratinga ne spremeni, potrditev obeh ekip zapise vse naenkrat;
     ponovljena potrditev je uspeh, sprememba organizatorja jo razveljavi;
   - tablica preide na naslednje srecanje sama; pise ena tablica para;
   - organizator sme potrditi, prevzeti in dolociti predajo;
   - sodnikov nacin: vsaka tablica svojo tekmo, igralec ni na dveh mizah hkrati;
   - odpovedano srecanje (brez boja) se registrira in razveljavi. */
package si.turnirko.storitve;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import si.turnirko.dto.EkipaVnos;
import si.turnirko.dto.KaderVnos;
import si.turnirko.dto.LigaVnos;
import si.turnirko.dto.NapravaDto;
import si.turnirko.dto.NapravaVnosi;
import si.turnirko.dto.NizVnos;
import si.turnirko.dto.PostavaVnos;
import si.turnirko.dto.PotekDto;
import si.turnirko.dto.SrecanjeDto;
import si.turnirko.dto.VecerDto;
import si.turnirko.dto.VecerDto.StanjeV;
import si.turnirko.dto.VecerVnosi;
import si.turnirko.dto.VecerVnosi.VrstaDejanja;
import si.turnirko.dto.VnosRezultataSrecanja;
import si.turnirko.dto.ZapisnikTablice;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.izjeme.NeveljavenVnosIzjema;
import si.turnirko.izjeme.NiNajdenoIzjema;
import si.turnirko.izjeme.PrepovedanoIzjema;
import si.turnirko.modeli.FormatSrecanja;
import si.turnirko.modeli.Igralec;
import si.turnirko.modeli.Klub;
import si.turnirko.modeli.NacinTablic;
import si.turnirko.modeli.RavenTekmovanja;
import si.turnirko.modeli.SpolKategorija;
import si.turnirko.modeli.StatusRacuna;
import si.turnirko.modeli.StatusSrecanja;
import si.turnirko.modeli.StranEkipe;
import si.turnirko.modeli.Uporabnik;
import si.turnirko.modeli.Vloga;
import si.turnirko.modeli.ZapisnikSrecanja;
import si.turnirko.repozitoriji.SrecanjeRepozitorij;
import si.turnirko.repozitoriji.UporabnikRepozitorij;

class LigaskiVecerTest extends IntegracijskiTest {

    static final String IP = "10.0.0.9";

    @Autowired LigaskiVecerStoritev veceri;
    @Autowired NapraveStoritev naprave;
    @Autowired NapraveLigeStoritev napraveLige;
    @Autowired LigaStoritev lige;
    @Autowired SrecanjeStoritev srecanja;
    @Autowired SrecanjeRepozitorij srecanjeRepozitorij;
    @Autowired UporabnikRepozitorij uporabniki;
    @PersistenceContext EntityManager seja;

    LocalDate danes;
    Long liga;
    Long vecer;

    /* Savinja liga stirih ekip s po stirimi igralci; prvo kolo (dve srecanji) je danes. */
    @BeforeEach
    void pripravi() {
        danes = PotekLige.danes();
        liga = novaLiga("Savinja liga", FormatSrecanja.SAVINJA, null, danes.atTime(19, 30), 4, "");
        vecer = veceri.odpri(new VecerVnosi.Nov(danes, liga, null));
    }

    @AfterEach
    void odjava() {
        SecurityContextHolder.clearContext();
    }

    // ---------- razpored ----------

    @Test
    void vecerPobereSrecanjaDnevaInJihRazporedi() {
        VecerDto v = pregled();
        assertEquals(2, v.srecanja().size());
        assertEquals(2, v.steviloParov());
        assertEquals(List.of(1, 2), v.srecanja().stream().map(VecerDto.SrecanjeV::par).sorted().toList());
        assertTrue(v.srecanja().stream().allMatch(s -> s.vrstniRed() == 1 && s.nacin() == NacinTablic.ZAPISNIK
                && s.stanje() == StanjeV.CAKA));
        // isti dan ista liga: isti vecer
        assertEquals(vecer, veceri.odpri(new VecerVnosi.Nov(danes, liga, 5)));
        assertEquals(1, veceri.seznam().stream().filter(p -> p.id().equals(vecer)).count());

        // srecanje drugega kola: kandidat, po dodajanju v drugo vrsto
        VecerDto.Kandidat k = veceri.kandidati(vecer, "ekipa 1").get(0);
        veceri.dodaj(vecer, List.of(k.idSrecanja()));
        assertEquals(2, srecanje(k.idSrecanja()).vrstniRed());
        assertThrows(DomenskaIzjema.class, () -> veceri.dodaj(vecer, List.of(k.idSrecanja())));
        assertTrue(veceri.kandidati(vecer, null).stream().noneMatch(x -> x.idSrecanja().equals(k.idSrecanja())));
    }

    @Test
    void premikZamenjaMestiInZavrneEkipoNaDvehMizah() {
        VecerDto.SrecanjeV a = pregled().srecanja().get(0);
        VecerDto.SrecanjeV b = pregled().srecanja().get(1);
        premakni(a.idSrecanja(), b.par(), 1, NacinTablic.ZAPISNIK);
        assertEquals(b.par(), srecanje(a.idSrecanja()).par());
        assertEquals(a.par(), srecanje(b.idSrecanja()).par());

        Long drugo = veceri.kandidati(vecer, null).get(0).idSrecanja();
        veceri.dodaj(vecer, List.of(drugo));
        veceri.uredi(vecer, new VecerVnosi.Uredi("  Dvorana Žalec ", 3));
        assertEquals("Dvorana Žalec", pregled().ime());
        // ekipe drugega kola so v prvi vrsti ze na mizah
        assertThrows(DomenskaIzjema.class, () -> premakni(drugo, 3, 1, NacinTablic.ZAPISNIK));
        seja.clear();
        premakni(drugo, 3, 2, NacinTablic.ZAPISNIK);
        // manj miz: srecanje ostane v veceru brez miz
        veceri.uredi(vecer, new VecerVnosi.Uredi(null, 2));
        assertNull(srecanje(drugo).par());
        veceri.predlagaj(vecer);
        assertNotNull(srecanje(drugo).par());
        veceri.odstrani(vecer, drugo);
        assertEquals(2, pregled().srecanja().size());
    }

    @Test
    void zacetoSrecanjeOstaneNaMizahInVecerSeNeZakljuci() {
        Long s = prvo();
        String zeton = povezi(1);
        razkrij(zeton, s);
        assertThrows(DomenskaIzjema.class, () -> premakni(s, 2, 2, NacinTablic.ZAPISNIK));
        seja.clear();
        assertThrows(DomenskaIzjema.class, () -> premakni(s, 1, 1, NacinTablic.SODNIK));
        seja.clear();
        assertThrows(DomenskaIzjema.class, () -> veceri.odstrani(vecer, s));
        assertThrows(DomenskaIzjema.class, () -> veceri.zakljuci(vecer));
        assertThrows(DomenskaIzjema.class, () -> veceri.izbrisi(vecer));
        veceri.dejanje(vecer, s, dejanje(VrstaDejanja.PREVZEMI, null, null));
        veceri.zakljuci(vecer);
        assertFalse(pregled().odprt());
        assertThrows(NiNajdenoIzjema.class, () -> stanje(zeton)); // tablica je odklopljena
    }

    @Test
    void tujOrganizatorVeceraNeVidi() {
        prijavi("tuj@test");
        assertThrows(PrepovedanoIzjema.class, () -> veceri.vecer(vecer));
        assertThrows(PrepovedanoIzjema.class, () -> veceri.novaKoda(vecer, 1));
        assertThrows(PrepovedanoIzjema.class, () -> veceri.odpri(new VecerVnosi.Nov(danes, liga, null)));
        assertTrue(veceri.seznam().stream().noneMatch(p -> p.id().equals(vecer)));
        // v svoj vecer tujega srecanja ne doda
        Long svoj = veceri.odpri(new VecerVnosi.Nov(danes, null, 2));
        assertEquals(0, veceri.vecer(svoj).srecanja().size());
        assertTrue(veceri.kandidati(svoj, null).isEmpty());
        Long s = drugoKolo();
        assertThrows(PrepovedanoIzjema.class, () -> veceri.dodaj(svoj, List.of(s)));
    }

    // ---------- zapisnik ----------

    @Test
    void postavaJeSkritaDoRazkritjaParJeLoceno() {
        Long s = prvo();
        String zeton = povezi(1);
        NapravaDto.Zapisnik z = zapisnik(zeton);
        assertEquals(s, z.idSrecanja());
        assertEquals(4, z.kader1().size());
        // par je pri formatu z dvojicami obvezen
        assertThrows(NeveljavenVnosIzjema.class,
                () -> napraveLige.postavaEkipe(postava(zeton, z, StranEkipe.DOMACI, 0, 1, null, null), IP));

        NapravaDto.Stanje poPrvi = napraveLige.postavaEkipe(postava(zeton, z, StranEkipe.DOMACI, 0, 1, 1, 2), IP);
        assertTrue(poPrvi.liga().zapisnik().postava1());
        assertFalse(poPrvi.liga().zapisnik().postava2());
        assertTrue(poPrvi.liga().zapisnik().tekme().isEmpty());
        assertEquals(StanjeV.POSTAVA, srecanje(s).stanje());
        assertTrue(veceri.srecanje(vecer, s).tekme().isEmpty());
        assertEquals(StatusSrecanja.RAZPORED, srecanja.podrobno(s).srecanje().status());
        assertThrows(DomenskaIzjema.class, () -> napraveLige.zacni(new NapravaVnosi.ZacniZapisnik(zeton, s), IP));

        // tuj igralec v postavi
        assertThrows(DomenskaIzjema.class, () -> napraveLige.postavaEkipe(new NapravaVnosi.PostavaEkipe(zeton, s,
                StranEkipe.GOST, List.of(mesto(StranEkipe.GOST, "X", z.kader1().get(0).id()),
                        mesto(StranEkipe.GOST, "Y", z.kader2().get(1).id())),
                List.of(z.kader2().get(0).id(), z.kader2().get(1).id())), IP));
        napraveLige.postavaEkipe(postava(zeton, z, StranEkipe.GOST, 0, 1, 2, 3), IP);
        NapravaDto.Zapisnik odprt = napraveLige.zacni(new NapravaVnosi.ZacniZapisnik(zeton, s), IP).liga().zapisnik();
        assertTrue(odprt.zacet());
        assertEquals(5, odprt.tekme().size());
        NapravaDto.TekmaZapisnika dvojice = odprt.tekme().stream().filter(NapravaDto.TekmaZapisnika::dvojice)
                .findFirst().orElseThrow();
        // domaci par: posamicni B in rezerva; gostje sta dva, ki posamicno ne igrata
        assertEquals(List.of(z.kader1().get(1).id(), z.kader1().get(2).id()), dvojice.igralca1());
        assertEquals(List.of(z.kader2().get(2).id(), z.kader2().get(3).id()), dvojice.igralca2());
        // ponovljen zacetek je uspeh, nova postava ne
        napraveLige.zacni(new NapravaVnosi.ZacniZapisnik(zeton, s), IP);
        assertThrows(DomenskaIzjema.class,
                () -> napraveLige.postavaEkipe(postava(zeton, z, StranEkipe.DOMACI, 0, 1, 1, 2), IP));
        assertEquals(StanjeV.IGRA, srecanje(s).stanje());
    }

    @Test
    void odVpisaDoPotrditveInNaslednjegaSrecanja() {
        Long s = prvo();
        Long naslednje = drugoKolo();
        veceri.dodaj(vecer, List.of(naslednje));
        premakni(naslednje, 1, 2, NacinTablic.ZAPISNIK);
        String zeton = povezi(1);
        NapravaDto.Zapisnik z = razkrij(zeton, s);
        assertEquals(naslednje, stanje(zeton).liga().nato().idSrecanja());

        // vpis prve tekme: gledalci in organizator jo vidijo, uradno se ni nic zapisalo
        List<ZapisnikTablice.Tekma> tekme = new ArrayList<>();
        tekme.add(tekma(z, 0, 11, 5, 11, 7, 9, 11, 11, 3));
        assertEquals(1, shrani(zeton, s, 1, tekme).razlicica());
        assertEquals(1, srecanje(s).dobljene1());
        assertEquals(0, srecanja.podrobno(s).srecanje().dobljeneDomaci());
        VecerDto.VZivoLige zivo = veceri.vZivo(liga).get(0);
        assertEquals(1, zivo.dobljene1());
        assertFalse(zivo.uradno());
        assertEquals(1, zivo.miza1());
        // starejsa razlicica ne prepise novejse
        shrani(zeton, s, 3, tekme);
        assertEquals(3, shrani(zeton, s, 2, List.of()).razlicica());
        assertEquals(1, srecanje(s).tekem());

        // nepopolnega zapisnika ni mogoce potrditi
        assertThrows(DomenskaIzjema.class, () -> potrdi(zeton, s, 4, tekme));
        seja.clear();
        // menjava drugega iz domacega para in ostale tekme
        Long rezerva = z.kader1().get(3).id();
        ZapisnikTablice.Tekma dvojice = tekme.get(0);
        tekme.set(0, new ZapisnikTablice.Tekma(dvojice.id(), dvojice.nizi(), null, null, null,
                List.of(z.tekme().get(0).igralca1().get(0), rezerva), null));
        tekme.add(tekma(z, 1, 11, 5, 11, 7, 11, 3));
        tekme.add(tekma(z, 2, 5, 11, 7, 11, 3, 11));
        tekme.add(tekma(z, 3, 11, 5, 11, 7, 11, 3));
        tekme.add(new ZapisnikTablice.Tekma(z.tekme().get(4).id(), null, 2, 3, null, null, null)); // brez tock
        shrani(zeton, s, 5, tekme);
        assertEquals(StanjeV.POTRDITEV, srecanje(s).stanje());

        NapravaDto.Stanje po = potrdi(zeton, s, 6, tekme);
        assertEquals(naslednje, po.liga().zapisnik().idSrecanja());
        assertEquals(s, po.liga().zadnje().idSrecanja());
        assertEquals(3, po.liga().zadnje().dobljene1());
        seja.flush();
        seja.clear();
        var uradno = srecanja.podrobno(s);
        assertEquals(StatusSrecanja.KONCANO, uradno.srecanje().status());
        assertEquals(3, uradno.srecanje().dobljeneDomaci());
        assertEquals(2, uradno.srecanje().dobljeneGost());
        assertEquals(4, uradno.tekme().get(0).nizi().size());
        assertEquals(StanjeV.KONCANO, srecanje(s).stanje());
        assertTrue(veceri.vZivo(liga).isEmpty());
        // izgubljen odgovor: ponovitev je uspeh
        potrdi(zeton, s, 6, tekme);
        assertThrows(DomenskaIzjema.class, () -> shrani(zeton, s, 7, tekme));

        // razveljavitev: srecanje je spet na vrsti na istih mizah, z novo postavo
        srecanja.razveljaviZapisnik(s);
        seja.flush();
        seja.clear();
        assertEquals(StanjeV.CAKA, srecanje(s).stanje());
        assertEquals(s, zapisnik(zeton).idSrecanja());
        assertFalse(zapisnik(zeton).postava1());
    }

    @Test
    void odlocitevOrganizatorjaMedPotrjevanjem() {
        Long s = prvo();
        String zeton = povezi(1);
        NapravaDto.Zapisnik z = razkrij(zeton, s);
        List<ZapisnikTablice.Tekma> tekme = new ArrayList<>();
        for (int i = 0; i < 4; i++) {
            tekme.add(tekma(z, i, 11, 5, 11, 7, 11, 3));
        }
        shrani(zeton, s, 1, tekme);
        napraveLige.klic(new NapravaVnosi.Klic(zeton, s, ZapisnikSrecanja.VrstaKlica.PREDAJA, StranEkipe.GOST), IP);
        assertEquals(StranEkipe.GOST, srecanje(s).klic().stran());
        assertNotNull(zapisnik(zeton).klic());

        Long peta = z.tekme().get(4).id();
        assertThrows(NeveljavenVnosIzjema.class,
                () -> veceri.dejanje(vecer, s, dejanje(VrstaDejanja.PREDAJA, peta, null)));
        veceri.dejanje(vecer, s, dejanje(VrstaDejanja.PREDAJA, peta, StranEkipe.DOMACI));
        assertNull(srecanje(s).klic(), "z odlocitvijo je klic opravljen");
        assertEquals(StanjeV.POTRDITEV, srecanje(s).stanje());
        assertEquals(1, zapisnik(zeton).razlicicaOdlocitev());
        // ekipi sta potrjevali stanje pred odlocitvijo
        assertThrows(DomenskaIzjema.class, () -> potrdi(zeton, s, 2, tekme, 0));
        seja.clear();
        potrdi(zeton, s, 2, tekme, 1);
        assertEquals(5, srecanja.podrobno(s).srecanje().dobljeneDomaci());
    }

    @Test
    void organizatorPotrdiNamestoEkip() {
        Long s = prvo();
        String zeton = povezi(1);
        NapravaDto.Zapisnik z = razkrij(zeton, s);
        assertThrows(DomenskaIzjema.class, () -> veceri.dejanje(vecer, s, dejanje(VrstaDejanja.POTRDI, null, null)));
        seja.clear();
        List<ZapisnikTablice.Tekma> tekme = new ArrayList<>();
        for (int i = 0; i < 5; i++) {
            tekme.add(tekma(z, i, 11, 5, 11, 7, 11, 3));
        }
        shrani(zeton, s, 1, tekme);
        veceri.dejanje(vecer, s, dejanje(VrstaDejanja.POTRDI, null, null));
        assertEquals(StatusSrecanja.KONCANO, srecanja.podrobno(s).srecanje().status());
    }

    /* Dokler zapisnik tece na tablici, ga stran srecanja ne spreminja; po prevzemu vpisane
       tekme postanejo uradne, menjava ostane, tablica gre naprej. */
    @Test
    void prevzemPreneseVpisaneTekme() {
        Long s = prvo();
        String zeton = povezi(1);
        NapravaDto.Zapisnik z = razkrij(zeton, s);
        Long prva = z.tekme().get(0).id();
        VnosRezultataSrecanja izid = new VnosRezultataSrecanja(null, 3, 0, null, null);
        assertThrows(DomenskaIzjema.class, () -> srecanja.vnesiRezultat(prva, izid));
        assertThrows(DomenskaIzjema.class, () -> srecanja.razveljaviZapisnik(s));
        seja.clear();

        Long rezerva = z.kader1().get(3).id();
        shrani(zeton, s, 1, List.of(tekma(z, 0, 11, 5, 11, 7, 11, 3), tekma(z, 1, 11, 5),
                new ZapisnikTablice.Tekma(z.tekme().get(2).id(), List.of(), null, null, null, List.of(rezerva), null)));
        veceri.dejanje(vecer, s, dejanje(VrstaDejanja.PREVZEMI, null, null));
        seja.flush();
        seja.clear();
        assertEquals(StanjeV.PREVZETO, srecanje(s).stanje());
        var p = srecanja.podrobno(s);
        assertEquals(1, p.srecanje().dobljeneDomaci());
        assertNotEquals(s, stanje(zeton).liga().zapisnik() == null ? null : zapisnik(zeton).idSrecanja());
        assertTrue(stanje(zeton).liga().zadnje().prevzeto());
        assertThrows(DomenskaIzjema.class, () -> shrani(zeton, s, 2, List.of()));
        srecanja.vnesiRezultat(z.tekme().get(1).id(), izid);
        assertEquals(2, srecanja.podrobno(s).srecanje().dobljeneDomaci());
    }

    @Test
    void piseEnaTablicaParaDrugaPomaga() {
        Long s = prvo();
        String soda = povezi(2);
        assertTrue(stanje(soda).liga().pise(), "sama tablica para pise tudi na sodi mizi");
        String liha = povezi(1);
        assertTrue(stanje(liha).liga().pise());
        assertFalse(stanje(soda).liga().pise());
        assertEquals(1, stanje(soda).liga().piseMiza());
        NapravaDto.Zapisnik z = zapisnik(liha);
        assertThrows(DomenskaIzjema.class,
                () -> napraveLige.postavaEkipe(postava(soda, z, StranEkipe.DOMACI, 0, 1, 0, 1), IP));
        // tablica drugega para za to srecanje nima pravice
        String tuja = povezi(3);
        assertThrows(DomenskaIzjema.class,
                () -> napraveLige.postavaEkipe(postava(tuja, z, StranEkipe.DOMACI, 0, 1, 0, 1), IP));
        veceri.odklopi(vecer, 1);
        assertTrue(stanje(soda).liga().pise());
        assertEquals(s, zapisnik(soda).idSrecanja());
    }

    /* Postavo lahko vpise tudi organizator na strani srecanja; tablica zapisnik samo odpre. */
    @Test
    void postavoVpiseOrganizator() {
        Long s = prvo();
        String zeton = povezi(1);
        NapravaDto.Zapisnik z = zapisnik(zeton);
        srecanja.nastaviPostavo(s, organizatorjeva(z));
        assertTrue(zapisnik(zeton).postava1() && zapisnik(zeton).postava2());
        assertThrows(DomenskaIzjema.class,
                () -> napraveLige.postavaEkipe(postava(zeton, z, StranEkipe.DOMACI, 0, 1, 0, 1), IP));
        NapravaDto.Zapisnik odprt = napraveLige.zacni(new NapravaVnosi.ZacniZapisnik(zeton, s), IP).liga().zapisnik();
        assertEquals(List.of(z.kader1().get(2).id(), z.kader1().get(3).id()), odprt.tekme().get(0).igralca1());
    }

    /* Liga s pragom zmag (SNTL: prvi do sestih): srecanje je odloceno, ko ekipa prag doseze;
       tekma, koncana po tem, ni del zapisnika, ostale so neodigrane. */
    @Test
    void srecanjeSPragomZmag() {
        Long sntl = novaLiga("SNTL", FormatSrecanja.SNTL, 6, danes.atTime(17, 0), 2, " SNTL");
        Long s = srecanja.zaLigo(sntl).get(0).id();
        veceri.uredi(vecer, new VecerVnosi.Uredi(null, 3));
        veceri.dodaj(vecer, List.of(s));
        premakni(s, 3, 1, NacinTablic.ZAPISNIK);
        String zeton = povezi(5);
        NapravaDto.Zapisnik z = zapisnik(zeton);
        assertEquals(6, z.prag());
        for (StranEkipe stran : StranEkipe.values()) {
            boolean d = stran == StranEkipe.DOMACI;
            List<NapravaDto.Clan> kader = d ? z.kader1() : z.kader2();
            List<String> mesta = d ? z.mesta1() : z.mesta2();
            List<PostavaVnos.MestoVnos> vsa = new ArrayList<>();
            for (int i = 0; i < 3; i++) {
                vsa.add(mesto(stran, mesta.get(i), kader.get(i).id()));
            }
            napraveLige.postavaEkipe(new NapravaVnosi.PostavaEkipe(zeton, s, stran, vsa,
                    z.imaDvojice() ? List.of(kader.get(0).id(), kader.get(3).id()) : null), IP);
        }
        napraveLige.zacni(new NapravaVnosi.ZacniZapisnik(zeton, s), IP);
        NapravaDto.Zapisnik odprt = zapisnik(zeton);
        long zdaj = System.currentTimeMillis();
        List<ZapisnikTablice.Tekma> tekme = new ArrayList<>();
        for (int i = 0; i < 7; i++) {
            // sedma tekma se je koncala pred sesto in odlocila
            long ob = zdaj - 100_000 + (i == 5 ? 90_000 : i == 6 ? 80_000 : i * 1000);
            tekme.add(new ZapisnikTablice.Tekma(odprt.tekme().get(i).id(), null, 3, 1, ob, null, null));
        }
        shrani(zeton, s, 1, tekme);
        assertEquals(6, srecanje(s).dobljene1());
        assertEquals(StanjeV.POTRDITEV, srecanje(s).stanje());
        potrdi(zeton, s, 2, tekme);
        seja.flush();
        seja.clear();
        var p = srecanja.podrobno(s);
        assertEquals(StatusSrecanja.KONCANO, p.srecanje().status());
        assertEquals(6, p.srecanje().dobljeneDomaci());
        assertEquals("NEODIGRANA", p.tekme().get(5).status().name());
        assertEquals("KONCANA", p.tekme().get(6).status().name());
    }

    // ---------- dan igranja ----------

    /* Srecanje drugega kola, odigrano ta vecer, za rating steje na dan vecera. */
    @Test
    void srecanjeDrugegaKolaSePrestaviNaDanVecera() {
        Long s = drugoKolo();
        for (VecerDto.SrecanjeV v : pregled().srecanja()) {
            veceri.odstrani(vecer, v.idSrecanja());
        }
        veceri.dodaj(vecer, List.of(s));
        assertNotEquals(danes, srecanja.podrobno(s).srecanje().predvidenZacetek().toLocalDate());
        razkrij(povezi(1), s);
        SrecanjeDto dto = srecanja.podrobno(s).srecanje();
        assertEquals(danes, dto.predvidenZacetek().toLocalDate());
        assertEquals(1, dto.kolo());
        assertEquals(2, dto.izvirnoKolo());
    }

    // ---------- nacin SODNIK ----------

    @Test
    void sodnikaVsakNaSvojiMizi() {
        Long s = prvo();
        premakni(s, 1, 1, NacinTablic.SODNIK);
        String ena = povezi(1);
        String dve = povezi(2);
        NapravaDto.Stanje pred = stanje(ena);
        assertNull(pred.liga().zapisnik());
        assertTrue(pred.srecanje().igre().isEmpty());
        assertNull(pred.srecanje().postava(), "postavo vpise organizator");
        Kadri k = kadri(s);
        srecanja.nastaviPostavo(s, organizatorjeva(s, k));

        List<NapravaDto.Igra> igre = stanje(ena).srecanje().igre();
        // dvojice igrata rezervi, zato A-X lahko tece hkrati na drugi mizi
        naprave.potek(potek(ena, igre.get(0), 1, nizi(11, 5)), IP);
        naprave.potek(potek(dve, igre.get(1), 1, nizi()), IP);
        assertEquals(StanjeV.IGRA, srecanje(s).stanje());
        assertThrows(DomenskaIzjema.class, () -> naprave.potek(potek(ena, igre.get(1), 2, nizi(11, 1)), IP));
        seja.clear();
        // A je se na mizi 2: A-Y na mizi 1 ne gre
        naprave.konec(konec(ena, igre.get(0), 2, nizi(11, 5, 11, 7, 11, 9), null), IP);
        DomenskaIzjema zaseden = assertThrows(DomenskaIzjema.class,
                () -> naprave.potek(potek(ena, igre.get(3), 1, nizi()), IP));
        assertTrue(zaseden.getMessage().contains("mizi 2"), zaseden.getMessage());
        seja.clear();
        // izid velja takoj
        assertEquals(1, srecanja.podrobno(s).srecanje().dobljeneDomaci());
        VecerDto.VZivoLige zivo = veceri.vZivo(liga).get(0);
        assertTrue(zivo.uradno());
        assertEquals(2, zivo.tekme().get(1).miza());
        assertThrows(DomenskaIzjema.class, () -> veceri.zakljuci(vecer));

        naprave.konec(konec(dve, igre.get(1), 2, nizi(11, 4), 1), IP); // predaja domacega
        for (int i = 2; i < 5; i++) {
            naprave.konec(konec(ena, igre.get(i), 1, nizi(11, 5, 11, 7, 11, 9), null), IP);
        }
        assertEquals(StatusSrecanja.KONCANO, srecanja.podrobno(s).srecanje().status());
        assertEquals(4, srecanja.podrobno(s).srecanje().dobljeneDomaci());
        NapravaDto.Stanje po = stanje(ena);
        assertEquals(s, po.liga().zadnje().idSrecanja());
        assertNull(po.srecanje());
        // ponovljen konec je uspeh, zapisnikovih poti v tem nacinu ni
        naprave.konec(konec(ena, igre.get(4), 1, nizi(11, 5, 11, 7, 11, 9), null), IP);
        veceri.zakljuci(vecer);
    }

    // ---------- brez boja ----------

    @Test
    void srecanjeBrezBojaInRazveljavitev() {
        Long s = prvo();
        String zeton = povezi(1);
        NapravaDto.Zapisnik z = zapisnik(zeton);
        napraveLige.postavaEkipe(postava(zeton, z, StranEkipe.GOST, 0, 1, 0, 1), IP);
        srecanja.zapisiBrezBoja(s, StranEkipe.GOST);
        seja.flush();
        seja.clear();
        var p = srecanja.podrobno(s).srecanje();
        assertEquals(StatusSrecanja.KONCANO, p.status());
        assertEquals(0, p.dobljeneDomaci());
        assertEquals(5, p.dobljeneGost());
        assertTrue(srecanje(s).brezBoja());
        assertThrows(DomenskaIzjema.class, () -> srecanja.zapisiBrezBoja(s, StranEkipe.GOST));
        seja.clear();
        srecanja.razveljaviZapisnik(s);
        seja.flush();
        seja.clear();
        assertEquals(StatusSrecanja.RAZPORED, srecanja.podrobno(s).srecanje().status());
        assertFalse(srecanje(s).brezBoja());
    }

    @Test
    void zakljucenVecerTablicoUstavi() {
        String koda = veceri.novaKoda(vecer, 1).koda();
        veceri.zakljuci(vecer);
        assertThrows(NiNajdenoIzjema.class, () -> naprave.povezi(new NapravaVnosi.Povezi(koda, "t"), IP));
        // srecanja zakljucenega vecera so prosta za novega
        Long nov = veceri.odpri(new VecerVnosi.Nov(danes, liga, null));
        assertNotEquals(vecer, nov);
        assertEquals(2, veceri.vecer(nov).srecanja().size());
    }

    // ---------- pomozno ----------

    private Long novaLiga(String ime, FormatSrecanja format, Integer prag, LocalDateTime zacetek, int ekip,
                          String oznaka) {
        Long id = lige.ustvari(new LigaVnos(ime, "2026/27", SpolKategorija.MOSKI, format, 5, prag, false, 2, 1, 0,
                true, false, RavenTekmovanja.URADNO, false, null, zacetek, 7, null, null, null)).id();
        for (int e = 1; e <= ekip; e++) {
            Klub klub = klubRepozitorij.save(new Klub("Ekipa " + e + oznaka, null));
            Long ekipa = lige.dodajEkipo(id, new EkipaVnos(klub.getId(), null, null)).id();
            for (int i = 1; i <= 4; i++) {
                Igralec ig = noviIgralec("Ig" + i, "Ekipa" + e + oznaka + i);
                lige.dodajVKader(ekipa, new KaderVnos(ig.getId(), i));
            }
        }
        lige.generirajRazpored(id);
        seja.flush();
        seja.clear();
        return id;
    }

    private VecerDto pregled() {
        seja.flush();
        seja.clear();
        return veceri.vecer(vecer);
    }

    private VecerDto.SrecanjeV srecanje(Long id) {
        return pregled().srecanja().stream().filter(s -> s.idSrecanja().equals(id)).findFirst().orElseThrow();
    }

    private Long prvo() {
        return pregled().srecanja().stream().filter(s -> s.par() == 1).findFirst().orElseThrow().idSrecanja();
    }

    private Long drugoKolo() {
        return srecanja.zaLigo(liga).stream().filter(s -> s.kolo() == 2).findFirst().orElseThrow().id();
    }

    private void premakni(Long s, Integer par, Integer vrsta, NacinTablic nacin) {
        veceri.premakni(vecer, s, new VecerVnosi.Mesto(par, vrsta, nacin));
    }

    private String povezi(int miza) {
        return naprave.povezi(new NapravaVnosi.Povezi(veceri.novaKoda(vecer, miza).koda(), "tablica"), IP).zeton();
    }

    private NapravaDto.Stanje stanje(String zeton) {
        seja.flush();
        seja.clear();
        return naprave.stanje(new NapravaVnosi.Zeton(zeton), IP);
    }

    private NapravaDto.Zapisnik zapisnik(String zeton) {
        return stanje(zeton).liga().zapisnik();
    }

    private static PostavaVnos.MestoVnos mesto(StranEkipe stran, String pozicija, Long igralec) {
        return new PostavaVnos.MestoVnos(stran, pozicija, igralec, false);
    }

    /* Postava ekipe z indeksi v kadru: dve posamicni mesti in par (null = brez). */
    private static NapravaVnosi.PostavaEkipe postava(String zeton, NapravaDto.Zapisnik z, StranEkipe stran, int a,
                                                     int b, Integer p1, Integer p2) {
        boolean d = stran == StranEkipe.DOMACI;
        List<NapravaDto.Clan> kader = d ? z.kader1() : z.kader2();
        List<String> mesta = d ? z.mesta1() : z.mesta2();
        return new NapravaVnosi.PostavaEkipe(zeton, z.idSrecanja(), stran,
                List.of(mesto(stran, mesta.get(0), kader.get(a).id()), mesto(stran, mesta.get(1), kader.get(b).id())),
                p1 == null ? null : List.of(kader.get(p1).id(), kader.get(p2).id()));
    }

    private NapravaDto.Zapisnik razkrij(String zeton, Long s) {
        NapravaDto.Zapisnik z = zapisnik(zeton);
        napraveLige.postavaEkipe(postava(zeton, z, StranEkipe.DOMACI, 0, 1, 0, 1), IP);
        napraveLige.postavaEkipe(postava(zeton, z, StranEkipe.GOST, 0, 1, 0, 1), IP);
        napraveLige.zacni(new NapravaVnosi.ZacniZapisnik(zeton, s), IP);
        return zapisnik(zeton);
    }

    private record Kadri(List<Long> domaci, List<Long> gost) {}

    private Kadri kadri(Long s) {
        var p = veceri.srecanje(vecer, s);
        return new Kadri(p.kader1().stream().map(NapravaDto.Clan::id).toList(),
                p.kader2().stream().map(NapravaDto.Clan::id).toList());
    }

    /* Posamicno igrata prva dva, dvojice tretji in cetrti. */
    private PostavaVnos organizatorjeva(NapravaDto.Zapisnik z) {
        return organizatorjeva(z.idSrecanja(), new Kadri(z.kader1().stream().map(NapravaDto.Clan::id).toList(),
                z.kader2().stream().map(NapravaDto.Clan::id).toList()));
    }

    private PostavaVnos organizatorjeva(Long s, Kadri k) {
        var p = srecanja.podrobno(s);
        return new PostavaVnos(List.of(mesto(StranEkipe.DOMACI, p.pozicijeDomaci().get(0), k.domaci().get(0)),
                mesto(StranEkipe.DOMACI, p.pozicijeDomaci().get(1), k.domaci().get(1)),
                mesto(StranEkipe.GOST, p.pozicijeGost().get(0), k.gost().get(0)),
                mesto(StranEkipe.GOST, p.pozicijeGost().get(1), k.gost().get(1))),
                k.domaci().subList(2, 4), k.gost().subList(2, 4));
    }

    private static ZapisnikTablice.Tekma tekma(NapravaDto.Zapisnik z, int i, int... tocke) {
        return new ZapisnikTablice.Tekma(z.tekme().get(i).id(), nizi(tocke), null, null,
                System.currentTimeMillis(), null, null);
    }

    private NapravaDto.Sprejeto shrani(String zeton, Long s, int razlicica, List<ZapisnikTablice.Tekma> tekme) {
        return napraveLige.shrani(new NapravaVnosi.Zapisnik(zeton, s, razlicica, System.currentTimeMillis(),
                new ZapisnikTablice.Stanje(tekme, false, false)), IP);
    }

    private NapravaDto.Stanje potrdi(String zeton, Long s, int razlicica, List<ZapisnikTablice.Tekma> tekme) {
        return potrdi(zeton, s, razlicica, tekme, 0);
    }

    private NapravaDto.Stanje potrdi(String zeton, Long s, int razlicica, List<ZapisnikTablice.Tekma> tekme,
                                     int odlocitev) {
        return napraveLige.potrdi(new NapravaVnosi.PotrdiZapisnik(zeton, s, razlicica, System.currentTimeMillis(),
                odlocitev, new ZapisnikTablice.Stanje(tekme, true, true)), IP);
    }

    private static VecerVnosi.Dejanje dejanje(VrstaDejanja vrsta, Long tekma, StranEkipe zmagovalec) {
        return new VecerVnosi.Dejanje(vrsta, tekma, zmagovalec);
    }

    private void prijavi(String eposta) {
        Uporabnik u = new Uporabnik(eposta, "{bcrypt}x", Vloga.ORGANIZATOR);
        u.setStatus(StatusRacuna.POTRJEN);
        uporabniki.save(u);
        Consumer<String> vloga = v -> SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(eposta, null, List.of(new SimpleGrantedAuthority(v))));
        vloga.accept("ROLE_ORGANIZATOR");
    }

    private static List<NizVnos> nizi(int... tocke) {
        List<NizVnos> nizi = new ArrayList<>();
        for (int i = 0; i < tocke.length; i += 2) {
            nizi.add(new NizVnos(tocke[i], tocke[i + 1]));
        }
        return nizi;
    }

    private static NapravaVnosi.Potek potek(String zeton, NapravaDto.Igra igra, int razlicica, List<NizVnos> nizi) {
        return new NapravaVnosi.Potek(zeton, null, igra.id(), razlicica, System.currentTimeMillis(), potek(nizi));
    }

    private static NapravaVnosi.Konec konec(String zeton, NapravaDto.Igra igra, int razlicica, List<NizVnos> nizi,
                                            Integer predal) {
        return new NapravaVnosi.Konec(zeton, null, igra.id(), razlicica, System.currentTimeMillis(), potek(nizi),
                predal == null ? NapravaVnosi.VrstaKonca.IGRANO : NapravaVnosi.VrstaKonca.PREDAJA, predal);
    }

    private static PotekDto potek(List<NizVnos> nizi) {
        return new PotekDto(PotekDto.Nacin.NIZ, nizi, null, null, false, false, false, false, 0, 0, null, null,
                System.currentTimeMillis(), null, null);
    }
}
