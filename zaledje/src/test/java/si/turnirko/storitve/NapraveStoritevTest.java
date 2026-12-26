/* Naprave na mizah (digitalno vodenje, V81; NapraveStoritev).

   Domenska pravila, ki jih ta test varuje (docs/pravila/mize.md, »Naprave na mizah«):
   - kodo povezave dobi samo organizator turnirja z vklopljenimi napravami na mizah,
     za obstojeco, vklopljeno mizo; koda je enkratna in se vpise tudi z malimi crkami
     in vezajem;
   - na mizo je povezana ena naprava: nova povezava prejsnjo odklopi;
   - naprava vidi tekmo, ki je poklicana na njeno mizo, z imeni, klubi in delom
     tekmovanja;
   - potek: strezik shrani samo novejso razlicico, nize preveri po pravilih namiznega
     tenisa in zavrne tekmo, ki ni na mizi naprave, in izklopljen nacin;
   - konec: izid velja takoj (tocke nizov, miza se sprosti), ponovljen konec iste naprave
     uspe, neodlocena tekma ne gre; predaja zapise delni izid;
   - gledalci vidijo nize in tocke tekme v igri, servis se izracuna po pravilih;
   - dvorana za gledalce: stevilo in izklopljene mize da glavni turnir skupnih miz, od
     drugih turnirjev istih miz pridejo samo stevilke zasedenih miz; minute od klica
     steje streznik;
   - tuj organizator kode ne dobi;
   - igralec ni prisel (V84): prvo javljanje sodnika = organizator ga poklice znova;
     ko ga tudi po klicu ni, odloci organizator (klic se enkrat ali brez boja za
     nasprotnika); prihod igralca klice ponastavi; tuj organizator ne odloca;
   - klic organizatorja: stran Mize dobi, kdaj ga je sodnik poklical (v uri streznika),
     in ali je klic preklical; nov klic preklic izbrise;
   - preklican in ponovljen klic: potek prejsnjega klica pult in gledalci ne vidijo,
     naprava dobi oznako, da sodnik izbere nadaljevanje ali nov zacetek; premik na drugo
     mizo poteka ne skrije;
   - popravek, ki tekmi izbrise izid ali zamenja igralca, izbrise tudi potek z naprave;
   - ura kode in streznika gre na stran Mize tudi v milisekundah (streznik tece v UTC). */
package si.turnirko.storitve;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import si.turnirko.dto.KlicTekmeVnos;
import si.turnirko.dto.MizeTurnirjaDto;
import si.turnirko.dto.NapravaDto;
import si.turnirko.dto.NapravaVnosi;
import si.turnirko.dto.NastavitveMizVnos;
import si.turnirko.dto.NizVnos;
import si.turnirko.dto.PotekDto;
import si.turnirko.dto.PovezavaMizVnos;
import si.turnirko.dto.VnosRezultata;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.izjeme.NeveljavenVnosIzjema;
import si.turnirko.izjeme.NiNajdenoIzjema;
import si.turnirko.izjeme.PrepovedanoIzjema;
import si.turnirko.modeli.Dogodek;
import si.turnirko.modeli.IzidTekme;
import si.turnirko.modeli.NacinPopravka;
import si.turnirko.modeli.StatusRacuna;
import si.turnirko.modeli.StatusTekme;
import si.turnirko.modeli.Tekma;
import si.turnirko.modeli.Turnir;
import si.turnirko.modeli.Uporabnik;
import si.turnirko.modeli.Vloga;
import si.turnirko.repozitoriji.UporabnikRepozitorij;

class NapraveStoritevTest extends IntegracijskiTest {

    static final String IP = "10.0.0.7";

    @Autowired NapraveStoritev naprave;
    @Autowired MizeStoritev mize;
    @Autowired UporabnikRepozitorij uporabnikRepozitorij;
    @PersistenceContext EntityManager seja;

    @AfterEach
    void pocisti() {
        SecurityContextHolder.clearContext();
    }

    // ---------- povezava ----------

    @Test
    void kodaSamoZVklopljenimiNapravamiInVeljavnoMizo() {
        Dogodek dogodek = izlocilni(4);
        Long idTurnir = dogodek.getTurnir().getId();
        mize.nastavi(idTurnir, new NastavitveMizVnos(3, List.of(3), false, 3));
        assertThrows(DomenskaIzjema.class, () -> naprave.novaKoda(idTurnir, 1));

        mize.nastavi(idTurnir, new NastavitveMizVnos(3, List.of(3), false, 3, true));
        assertThrows(NeveljavenVnosIzjema.class, () -> naprave.novaKoda(idTurnir, 4));
        assertThrows(DomenskaIzjema.class, () -> naprave.novaKoda(idTurnir, 3));
        NapravaDto.Koda koda = naprave.novaKoda(idTurnir, 1);
        assertEquals(8, koda.koda().length());
        assertEquals(1, koda.miza());
    }

    @Test
    void kodaJeEnkratnaInSeVpiseNaRoke() {
        Long idTurnir = vklopi(izlocilni(4));
        String koda = naprave.novaKoda(idTurnir, 2).koda();
        String naRoke = koda.substring(0, 4).toLowerCase() + "-" + koda.substring(4).toLowerCase();

        NapravaDto.Povezana p = naprave.povezi(new NapravaVnosi.Povezi(naRoke, "Android · Chrome"), IP);
        assertEquals(2, p.miza());
        assertNotNull(p.zeton());
        assertTrue(p.veljaDo().isAfter(LocalDateTime.now()));
        assertThrows(NiNajdenoIzjema.class, () -> naprave.povezi(new NapravaVnosi.Povezi(koda, null), IP));

        MizeTurnirjaDto pregled = mize.pregled(idTurnir);
        assertTrue(pregled.napraveNaMizah());
        assertEquals("POVEZANA", pregled.mize().get(1).naprava().stanje());
        assertEquals("Android · Chrome", pregled.mize().get(1).naprava().opis());
        assertNull(pregled.mize().get(0).naprava());
    }

    @Test
    void novaNapravaMizeOdklopiPrejsnjo() {
        Long idTurnir = vklopi(izlocilni(4));
        String prva = povezi(idTurnir, 1);
        String druga = povezi(idTurnir, 1);
        assertThrows(NiNajdenoIzjema.class, () -> naprave.stanje(new NapravaVnosi.Zeton(prva), IP));
        assertEquals(1, naprave.stanje(new NapravaVnosi.Zeton(druga), IP).miza());

        naprave.odklopi(idTurnir, 1);
        assertThrows(NiNajdenoIzjema.class, () -> naprave.stanje(new NapravaVnosi.Zeton(druga), IP));
        assertThrows(NiNajdenoIzjema.class, () -> naprave.stanje(new NapravaVnosi.Zeton("smeti"), IP));
    }

    @Test
    void tujOrganizatorKodeNeDobi() {
        Dogodek dogodek = izlocilni(4);
        Turnir turnir = dogodek.getTurnir();
        Long idTurnir = vklopi(dogodek);
        Uporabnik lastnik = racun("lastnik-naprave@test", Vloga.ORGANIZATOR);
        racun("tujec-naprave@test", Vloga.ORGANIZATOR);
        turnir.setUstvaril(lastnik);
        turnirRepozitorij.save(turnir);

        prijava("tujec-naprave@test");
        assertThrows(PrepovedanoIzjema.class, () -> naprave.novaKoda(idTurnir, 1));
        assertThrows(PrepovedanoIzjema.class, () -> naprave.odklopi(idTurnir, 1));
        prijava("lastnik-naprave@test");
        assertNotNull(naprave.novaKoda(idTurnir, 1));
    }

    // ---------- stanje in potek ----------

    @Test
    void napravaVidiPoklicanoTekmo() {
        Dogodek dogodek = izlocilni(4);
        Long idTurnir = vklopi(dogodek);
        String zeton = povezi(idTurnir, 1);
        NapravaDto.Stanje prazno = naprave.stanje(new NapravaVnosi.Zeton(zeton), IP);
        assertNull(prazno.tekma());
        assertTrue(prazno.vklopljeno());

        Tekma prvi = pripravljene(dogodek).get(0);
        mize.poklici(prvi.getId(), new KlicTekmeVnos(1, null, null));
        NapravaDto.Stanje s = naprave.stanje(new NapravaVnosi.Zeton(zeton), IP);
        assertEquals(prvi.getId(), s.tekma().id());
        assertEquals("polfinale", s.tekma().del());
        assertEquals(prvi.getPrijava1().getIgralec().getPriimek(), s.tekma().igralec1().priimek());
        assertEquals(3, s.tekma().nizovZaZmago());
        assertNull(s.tekma().potek());
        assertEquals(0, s.tekma().razlicica());
    }

    @Test
    void potekShraniSamoNovejsoRazlicico() {
        Dogodek dogodek = izlocilni(4);
        Long idTurnir = vklopi(dogodek);
        String zeton = povezi(idTurnir, 1);
        Tekma prvi = pripravljene(dogodek).get(0);
        mize.poklici(prvi.getId(), new KlicTekmeVnos(1, null, null));

        long zdaj = System.currentTimeMillis();
        assertEquals(1, naprave.potek(potek(zeton, prvi, 1, nizi(11, 7)), IP).razlicica());
        // ponovljena (ali zamujena) razlicica ne prepise novejse
        assertEquals(1, naprave.potek(potek(zeton, prvi, 1, nizi(11, 7, 3, 11)), IP).razlicica());
        assertEquals(1, naprave.stanje(new NapravaVnosi.Zeton(zeton), IP).tekma().potek().nizi().size());
        assertEquals(2, naprave.potek(potek(zeton, prvi, 2, nizi(11, 7, 3, 11)), IP).razlicica());

        MizeTurnirjaDto.TekmaMizeDto naMizi = mize.pregled(idTurnir).mize().get(0).tekma();
        assertEquals(2, naMizi.potek().nizi().size());
        assertNotNull(naMizi.potekOb());
        // zacetek igre je v uri streznika (zamik ure naprave je upostevan)
        assertNotNull(naMizi.zacetekOb());
        assertTrue(Math.abs(naMizi.potek().zacetekOb() - zdaj) < 60_000);
    }

    @Test
    void nizTimeoutaPrezivizapisInVrnitevNapravi() {
        Dogodek dogodek = izlocilni(4);
        Long idTurnir = vklopi(dogodek);
        String zeton = povezi(idTurnir, 1);
        Tekma prvi = pripravljene(dogodek).get(0);
        mize.poklici(prvi.getId(), new KlicTekmeVnos(1, null, null));

        // stran 1 je vzela time-out v 2. nizu; stran 2 ga ni, njen niz se zavrze
        PotekDto p = new PotekDto(PotekDto.Nacin.NIZ, nizi(11, 7), null, null, true, false, false, false, 0, 0,
                null, null, System.currentTimeMillis(), 2, 3);
        naprave.potek(new NapravaVnosi.Potek(zeton, prvi.getId(), 1, System.currentTimeMillis(), p), IP);

        PotekDto nazaj = naprave.stanje(new NapravaVnosi.Zeton(zeton), IP).tekma().potek();
        assertEquals(2, nazaj.timeoutNiz1());
        assertNull(nazaj.timeoutNiz2());
        assertEquals(2, mize.pregled(idTurnir).mize().get(0).tekma().potek().timeoutNiz1());
    }

    @Test
    void potekZavrneNeveljavneNize() {
        Dogodek dogodek = izlocilni(4);
        Long idTurnir = vklopi(dogodek);
        String zeton = povezi(idTurnir, 1);
        Tekma prvi = pripravljene(dogodek).get(0);
        mize.poklici(prvi.getId(), new KlicTekmeVnos(1, null, null));

        assertThrows(NeveljavenVnosIzjema.class, () -> naprave.potek(potek(zeton, prvi, 1, nizi(11, 10)), IP));
        assertThrows(NeveljavenVnosIzjema.class, () -> naprave.potek(potek(zeton, prvi, 1, nizi(13, 9)), IP));
        // po odlocenem nizu se ne igra nic vec
        assertThrows(NeveljavenVnosIzjema.class, () -> naprave.potek(
                potek(zeton, prvi, 1, nizi(11, 1, 11, 2, 11, 3, 4, 11)), IP));
    }

    @Test
    void potekSamoZaTekmoNaMiziNaprave() {
        Dogodek dogodek = izlocilni(4);
        Long idTurnir = vklopi(dogodek);
        String zeton = povezi(idTurnir, 1);
        List<Tekma> polfinala = pripravljene(dogodek);
        // nepoklicana tekma
        assertThrows(DomenskaIzjema.class, () -> naprave.potek(potek(zeton, polfinala.get(0), 1, nizi(11, 7)), IP));
        // tekma na drugi mizi
        mize.poklici(polfinala.get(1).getId(), new KlicTekmeVnos(2, null, null));
        assertThrows(DomenskaIzjema.class, () -> naprave.potek(potek(zeton, polfinala.get(1), 1, nizi(11, 7)), IP));
        // izklopljen nacin
        mize.poklici(polfinala.get(0).getId(), new KlicTekmeVnos(1, null, null));
        mize.nastavi(idTurnir, new NastavitveMizVnos(2, List.of(), false, 3, false));
        assertThrows(DomenskaIzjema.class, () -> naprave.potek(potek(zeton, polfinala.get(0), 1, nizi(11, 7)), IP));
        assertNull(naprave.stanje(new NapravaVnosi.Zeton(zeton), IP).tekma());
    }

    // ---------- konec ----------

    @Test
    void konecVeljaTakojInSprostiMizo() {
        Dogodek dogodek = izlocilni(4);
        Long idTurnir = vklopi(dogodek);
        String zeton = povezi(idTurnir, 1);
        Tekma prvi = pripravljene(dogodek).get(0);
        mize.poklici(prvi.getId(), new KlicTekmeVnos(1, null, null));

        // neodlocena tekma se ne konca
        assertThrows(NeveljavenVnosIzjema.class, () -> naprave.konec(konec(zeton, prvi, 1, nizi(11, 7, 11, 5),
                NapravaVnosi.VrstaKonca.IGRANO, null), IP));

        NapravaVnosi.Konec k = konec(zeton, prvi, 2, nizi(11, 7, 9, 11, 11, 5, 13, 11), NapravaVnosi.VrstaKonca.IGRANO, null);
        NapravaDto.Stanje po = naprave.konec(k, IP);
        assertNull(po.tekma());
        assertNotNull(po.zadnja());
        assertEquals(3, po.zadnja().nizi1());
        assertEquals(1, po.zadnja().nizi2());

        Tekma koncana = sveza(prvi.getId());
        assertEquals(StatusTekme.KONCANA, koncana.getStatus());
        assertEquals(IzidTekme.IGRANO, koncana.getIzidTip());
        assertEquals(prvi.getPrijava1().getId(), koncana.getZmagovalec().getId());
        assertEquals(4, nizRepozitorij.findByTekmaIdOrderByZaporednaStAsc(prvi.getId()).size());
        assertNull(mize.pregled(idTurnir).mize().get(0).tekma());

        // ponovljen konec (izgubljen odgovor) uspe in ne vpise nicesar znova
        assertEquals(3, naprave.konec(k, IP).zadnja().nizi1());
    }

    @Test
    void predajaZapiseDelniIzid() {
        Dogodek dogodek = izlocilni(4);
        Long idTurnir = vklopi(dogodek);
        String zeton = povezi(idTurnir, 1);
        Tekma prvi = pripravljene(dogodek).get(0);
        mize.poklici(prvi.getId(), new KlicTekmeVnos(1, null, null));

        naprave.konec(konec(zeton, prvi, 1, nizi(11, 7), NapravaVnosi.VrstaKonca.PREDAJA, 2), IP);
        Tekma koncana = sveza(prvi.getId());
        assertEquals(IzidTekme.PREDAJA, koncana.getIzidTip());
        assertEquals(prvi.getPrijava1().getId(), koncana.getZmagovalec().getId());
        assertEquals(1, koncana.getDobljeniNizi1());
        assertEquals(0, koncana.getDobljeniNizi2());
    }

    // ---------- zaslon cakanja (lastnik 14. 12. 2026) ----------

    @Test
    void zaslonCakanjaListekZadnjeTekmeInSodnikNaslednje() {
        Dogodek dogodek = izlocilni(4);
        Long idTurnir = dogodek.getTurnir().getId();
        // porazenec sodi
        mize.nastavi(idTurnir, new NastavitveMizVnos(2, List.of(), true, 3, true));
        String zeton = povezi(idTurnir, 1);
        List<Tekma> polfinala = pripravljene(dogodek);
        Tekma prvi = polfinala.get(0);
        mize.poklici(prvi.getId(), new KlicTekmeVnos(1, null, null));
        // porazenec sodi: naprava tekmo zacne z vpisom niza (lastnik 14. 12. 2026)
        assertTrue(naprave.stanje(new NapravaVnosi.Zeton(zeton), IP).porazenecSodi());

        // tekma je trajala 20 minut, gost je dobil rumeni karton
        long zdaj = System.currentTimeMillis();
        PotekDto potek = new PotekDto(PotekDto.Nacin.NIZ, nizi(11, 7, 9, 11, 11, 5, 13, 11), null, null,
                false, false, false, true, 0, 0, null, null, zdaj - 20 * 60_000L, null, null);
        naprave.konec(new NapravaVnosi.Konec(zeton, prvi.getId(), 2, zdaj, potek,
                NapravaVnosi.VrstaKonca.IGRANO, null), IP);

        NapravaDto.Stanje s = naprave.stanje(new NapravaVnosi.Zeton(zeton), IP);
        NapravaDto.Zadnja z = s.zadnja();
        assertEquals(nizi(11, 7, 9, 11, 11, 5, 13, 11), z.tocke());
        assertEquals(1, z.zmagovalec());
        assertFalse(z.predaja());
        assertFalse(z.rumeni1());
        assertTrue(z.rumeni2());
        assertEquals(dogodek.getIme(), z.kategorija());
        assertEquals("polfinale", z.del());
        assertEquals(prvi.getPrijava1().getIgralec().getPriimek(), z.prvi().priimek());
        assertEquals(prvi.getPrijava2().getIgralec().getIme(), z.drugi().ime());
        assertNotNull(z.koncanaObMs());
        assertTrue(Math.abs(z.trajanjeMs() - 20 * 60_000L) < 5_000, "trajanje " + z.trajanjeMs());
        assertNotNull(s.prostaOdMs());
        // porazenec ostane pri mizi in sodi naslednjo
        assertEquals(prvi.getPrijava2().getIgralec().polnoIme(), s.sodnikNaslednje());

        // poklican je za sodnika na drugi mizi: na tej ne caka vec
        mize.poklici(polfinala.get(1).getId(),
                new KlicTekmeVnos(2, null, prvi.getPrijava2().getIgralec().getId()));
        assertNull(naprave.stanje(new NapravaVnosi.Zeton(zeton), IP).sodnikNaslednje());
    }

    @Test
    void zaslonCakanjaBrezSodnikaKoPorazenecNeSodi() {
        Dogodek dogodek = izlocilni(4);
        Long idTurnir = vklopi(dogodek);
        String zeton = povezi(idTurnir, 1);
        Tekma prvi = pripravljene(dogodek).get(0);
        mize.poklici(prvi.getId(), new KlicTekmeVnos(1, null, null));
        // naprava zacne z nacinom, ki ga je sodnik izbral zadnji
        assertFalse(naprave.stanje(new NapravaVnosi.Zeton(zeton), IP).porazenecSodi());
        naprave.konec(konec(zeton, prvi, 2, nizi(11, 7, 11, 9, 11, 5), NapravaVnosi.VrstaKonca.IGRANO, null), IP);

        NapravaDto.Stanje s = naprave.stanje(new NapravaVnosi.Zeton(zeton), IP);
        assertNull(s.sodnikNaslednje());
        assertNotNull(s.prostaOdMs());
        assertEquals(3, s.zadnja().tocke().size());
    }

    // ---------- igralec ni prisel (V84) ----------

    @Test
    void niPriselKlicOrganizatorjaInPrihod() {
        Dogodek dogodek = izlocilni(4);
        Long idTurnir = vklopi(dogodek);
        String zeton = povezi(idTurnir, 1);
        Tekma prvi = pripravljene(dogodek).get(0);
        mize.poklici(prvi.getId(), new KlicTekmeVnos(1, null, null));

        // prvo javljanje: organizator naj ga poklice znova, odlocitve se ni
        naprave.potek(niPrisel(zeton, prvi, 1, 2, 1), IP);
        MizeTurnirjaDto.TekmaMizeDto naMizi = mize.pregled(idTurnir).mize().get(0).tekma();
        assertEquals(2, naMizi.potek().niPrisel());
        assertNotNull(naMizi.potek().niPriselOb());
        assertFalse(naMizi.potek().cakaOdlocitev(naMizi.ponovniKlici()));
        // klic pred drugim javljanjem nicesar ne spremeni
        naprave.niPrisel(idTurnir, 1, new NapravaVnosi.NiPrisel(prvi.getId(), NapravaVnosi.OdlocitevNiPrisel.KLIC));
        assertEquals(0, mize.pregled(idTurnir).mize().get(0).tekma().ponovniKlici());

        // tudi po klicu ga ni: sodnik caka na odlocitev
        naprave.potek(niPrisel(zeton, prvi, 2, 2, 2), IP);
        naMizi = mize.pregled(idTurnir).mize().get(0).tekma();
        assertTrue(naMizi.potek().cakaOdlocitev(naMizi.ponovniKlici()));

        // organizator ga poklice se enkrat: naprava spet caka na igralca (ponovljen klic ne steje dvakrat)
        NapravaVnosi.NiPrisel klic = new NapravaVnosi.NiPrisel(prvi.getId(), NapravaVnosi.OdlocitevNiPrisel.KLIC);
        naprave.niPrisel(idTurnir, 1, klic);
        naprave.niPrisel(idTurnir, 1, klic);
        NapravaDto.Tekma naNapravi = naprave.stanje(new NapravaVnosi.Zeton(zeton), IP).tekma();
        assertEquals(1, naNapravi.ponovniKlici());
        assertFalse(naNapravi.potek().cakaOdlocitev(naNapravi.ponovniKlici()));

        // igralec je prisel: klici se ponastavijo, odlocitev ni vec mogoca
        naprave.potek(potek(zeton, prvi, 3, List.of()), IP);
        assertEquals(0, mize.pregled(idTurnir).mize().get(0).tekma().ponovniKlici());
        assertThrows(DomenskaIzjema.class, () -> naprave.niPrisel(idTurnir, 1, klic));
    }

    @Test
    void niPriselBrezBojaZaNasprotnika() {
        Dogodek dogodek = izlocilni(4);
        Long idTurnir = vklopi(dogodek);
        String zeton = povezi(idTurnir, 1);
        Tekma prvi = pripravljene(dogodek).get(0);
        mize.poklici(prvi.getId(), new KlicTekmeVnos(1, null, null));
        naprave.potek(niPrisel(zeton, prvi, 1, 1, 2), IP);

        NapravaVnosi.NiPrisel brezBoja =
                new NapravaVnosi.NiPrisel(prvi.getId(), NapravaVnosi.OdlocitevNiPrisel.BREZ_BOJA);
        // odlocitev velja samo za tekmo na tej mizi
        assertThrows(DomenskaIzjema.class, () -> naprave.niPrisel(idTurnir, 2, brezBoja));
        naprave.niPrisel(idTurnir, 1, brezBoja);

        Tekma koncana = sveza(prvi.getId());
        assertEquals(StatusTekme.KONCANA, koncana.getStatus());
        assertEquals(IzidTekme.BREZ_BOJA, koncana.getIzidTip());
        assertEquals(prvi.getPrijava2().getId(), koncana.getZmagovalec().getId());
        assertNull(mize.pregled(idTurnir).mize().get(0).tekma());
        // naprava pokaze tekmo kot zadnjo, z oznako brez boja
        NapravaDto.Stanje s = naprave.stanje(new NapravaVnosi.Zeton(zeton), IP);
        assertNull(s.tekma());
        assertTrue(s.zadnja().brezBoja());
        assertThrows(DomenskaIzjema.class, () -> naprave.niPrisel(idTurnir, 1, brezBoja));
    }

    @Test
    void tujOrganizatorNeOdlocaONiPrisel() {
        Dogodek dogodek = izlocilni(4);
        Turnir turnir = dogodek.getTurnir();
        Long idTurnir = vklopi(dogodek);
        String zeton = povezi(idTurnir, 1);
        Tekma prvi = pripravljene(dogodek).get(0);
        mize.poklici(prvi.getId(), new KlicTekmeVnos(1, null, null));
        naprave.potek(niPrisel(zeton, prvi, 1, 1, 2), IP);
        turnir.setUstvaril(racun("lastnik-np@test", Vloga.ORGANIZATOR));
        turnirRepozitorij.save(turnir);
        racun("tujec-np@test", Vloga.ORGANIZATOR);

        prijava("tujec-np@test");
        assertThrows(PrepovedanoIzjema.class, () -> naprave.niPrisel(idTurnir, 1,
                new NapravaVnosi.NiPrisel(prvi.getId(), NapravaVnosi.OdlocitevNiPrisel.BREZ_BOJA)));
        assertEquals(StatusTekme.V_IGRI, sveza(prvi.getId()).getStatus());
    }

    // ---------- ponoven klic in popravek ----------

    @Test
    void potekPreklicanegaKlicaCakaNaIzbiroSodnika() throws InterruptedException {
        Dogodek dogodek = izlocilni(4);
        Long idTurnir = vklopi(dogodek);
        String zeton = povezi(idTurnir, 1);
        Tekma prvi = pripravljene(dogodek).get(0);
        mize.poklici(prvi.getId(), new KlicTekmeVnos(1, null, null));
        naprave.potek(potek(zeton, prvi, 7, nizi(11, 5, 11, 8)), IP);
        assertFalse(naprave.stanje(new NapravaVnosi.Zeton(zeton), IP).tekma().prejsnjiKlic());

        mize.preklici(prvi.getId());
        Thread.sleep(5); // cas klica je v milisekundah
        mize.poklici(prvi.getId(), new KlicTekmeVnos(1, null, null));

        // pult in gledalci vidijo tekmo, ki se se ni zacela
        assertNull(mize.pregled(idTurnir).mize().get(0).tekma().potek());
        assertTrue(naprave.vZivo(idTurnir).getFirst().nizi().isEmpty());
        assertFalse(naprave.vZivo(idTurnir).getFirst().igraSe());
        // naprava dobi stari potek z oznako, da ga ne prevzame sama
        NapravaDto.Tekma naNapravi = naprave.stanje(new NapravaVnosi.Zeton(zeton), IP).tekma();
        assertTrue(naNapravi.prejsnjiKlic());
        assertEquals(2, naNapravi.potek().nizi().size());
        assertEquals(7, naNapravi.razlicica());

        // sodnik zacne znova: visja razlicica velja, stari zacetek ne ostane
        PotekDto prazen = new PotekDto(PotekDto.Nacin.NIZ, List.of(), null, null, false, false, false, false, 0, 0,
                null, null, null, null, null);
        naprave.potek(new NapravaVnosi.Potek(zeton, prvi.getId(), 8, System.currentTimeMillis(), prazen), IP);
        assertFalse(naprave.stanje(new NapravaVnosi.Zeton(zeton), IP).tekma().prejsnjiKlic());
        assertFalse(naprave.vZivo(idTurnir).getFirst().igraSe());
        naprave.potek(potek(zeton, prvi, 9, nizi(3, 11)), IP);
        assertEquals(1, naprave.vZivo(idTurnir).getFirst().nizi().size());
        assertNotNull(mize.pregled(idTurnir).mize().get(0).tekma().potek());
    }

    @Test
    void niPriselPreklicanegaKlicaNeVeljaZaNovKlic() throws InterruptedException {
        Dogodek dogodek = izlocilni(4);
        Long idTurnir = vklopi(dogodek);
        String zeton = povezi(idTurnir, 1);
        Tekma prvi = pripravljene(dogodek).get(0);
        mize.poklici(prvi.getId(), new KlicTekmeVnos(1, null, null));
        naprave.potek(niPrisel(zeton, prvi, 1, 1, 2), IP);

        mize.preklici(prvi.getId());
        Thread.sleep(5);
        mize.poklici(prvi.getId(), new KlicTekmeVnos(1, null, null));

        assertNull(mize.pregled(idTurnir).mize().get(0).tekma().potek());
        assertThrows(DomenskaIzjema.class, () -> naprave.niPrisel(idTurnir, 1,
                new NapravaVnosi.NiPrisel(prvi.getId(), NapravaVnosi.OdlocitevNiPrisel.BREZ_BOJA)));
        assertEquals(StatusTekme.V_IGRI, sveza(prvi.getId()).getStatus());
    }

    @Test
    void premikNaDrugoMizoOhraniPotekVZivo() throws InterruptedException {
        Dogodek dogodek = izlocilni(4);
        Long idTurnir = vklopi(dogodek);
        String prva = povezi(idTurnir, 1);
        String druga = povezi(idTurnir, 2);
        Tekma prvi = pripravljene(dogodek).get(0);
        mize.poklici(prvi.getId(), new KlicTekmeVnos(1, null, null));
        naprave.potek(potek(prva, prvi, 2, nizi(11, 5)), IP);

        Thread.sleep(5);
        mize.poklici(prvi.getId(), new KlicTekmeVnos(2, null, null));

        assertEquals(1, naprave.vZivo(idTurnir).getFirst().nizi().size());
        assertFalse(naprave.stanje(new NapravaVnosi.Zeton(druga), IP).tekma().prejsnjiKlic());
    }

    @Test
    void popravekKiIzbriseIzidIzbriseTudiPotek() {
        Dogodek dogodek = izlocilni(4);
        Long idTurnir = vklopi(dogodek);
        String zeton = povezi(idTurnir, 1);
        Tekma polfinale = pripravljene(dogodek).get(0);
        for (Tekma t : pripravljene(dogodek)) {
            mize.poklici(t.getId(), new KlicTekmeVnos(1, null, null));
            naprave.konec(konec(zeton, t, 1, nizi(11, 5, 11, 5, 11, 5), NapravaVnosi.VrstaKonca.IGRANO, null), IP);
        }
        seja.flush();
        seja.clear();
        Tekma finale = pripravljene(dogodek).get(0);
        mize.poklici(finale.getId(), new KlicTekmeVnos(1, null, null));
        naprave.konec(konec(zeton, finale, 1, nizi(11, 1, 11, 2, 11, 3), NapravaVnosi.VrstaKonca.IGRANO, null), IP);

        // v finalu je po popravku polfinala drug igralec
        tekmaStoritev.popraviRezultat(polfinale.getId(), new VnosRezultata(null, 0, 3, null, null),
                NacinPopravka.IZBRISI_IZIDE);
        seja.flush();
        seja.clear();
        mize.poklici(finale.getId(), new KlicTekmeVnos(1, null, null));

        NapravaDto.Tekma naNapravi = naprave.stanje(new NapravaVnosi.Zeton(zeton), IP).tekma();
        assertEquals(finale.getId(), naNapravi.id());
        assertNull(naNapravi.potek());
        assertFalse(naNapravi.prejsnjiKlic());
        assertTrue(naprave.vZivo(idTurnir).getFirst().nizi().isEmpty());
        // popravljeni polfinale svoj potek obdrzi
        assertEquals(StatusTekme.KONCANA, sveza(polfinale.getId()).getStatus());
    }

    // ---------- klic organizatorja (lastnik 22. 12. 2026) ----------

    @Test
    void klicOrganizatorjaPreklicInNovKlic() {
        Dogodek dogodek = izlocilni(4);
        Long idTurnir = vklopi(dogodek);
        String zeton = povezi(idTurnir, 1);
        Tekma prvi = pripravljene(dogodek).get(0);
        mize.poklici(prvi.getId(), new KlicTekmeVnos(1, null, null));

        // ura naprave zaostaja za uro: stran Mize dobi cas klica v uri streznika
        long zdaj = System.currentTimeMillis();
        long uraNaprave = zdaj - 3_600_000;
        naprave.potek(new NapravaVnosi.Potek(zeton, prvi.getId(), 1, uraNaprave,
                klicOrganizatorja(uraNaprave - 60_000, null)), IP);
        PotekDto p = mize.pregled(idTurnir).mize().get(0).tekma().potek();
        assertTrue(Math.abs(p.organizatorOb() - (zdaj - 60_000)) < 5_000);
        assertNull(p.organizatorPreklican());
        // klic ni zacetek tekme in ne »ni prisel«
        assertNull(p.zacetekOb());
        assertNull(p.niPrisel());
        // nadomestna naprava dobi klic s streznika
        assertNotNull(naprave.stanje(new NapravaVnosi.Zeton(zeton), IP).tekma().potek().organizatorOb());

        naprave.potek(new NapravaVnosi.Potek(zeton, prvi.getId(), 2, zdaj, klicOrganizatorja(null, true)), IP);
        p = mize.pregled(idTurnir).mize().get(0).tekma().potek();
        assertNull(p.organizatorOb());
        assertTrue(p.organizatorPreklican());

        // nov klic: prejsnji preklic ne velja vec, tudi ce ga naprava poslje
        naprave.potek(new NapravaVnosi.Potek(zeton, prvi.getId(), 3, zdaj, klicOrganizatorja(zdaj, true)), IP);
        p = mize.pregled(idTurnir).mize().get(0).tekma().potek();
        assertNotNull(p.organizatorOb());
        assertNull(p.organizatorPreklican());

        // organizator je prisel: ne klica ne preklica
        naprave.potek(potek(zeton, prvi, 4, List.of()), IP);
        p = mize.pregled(idTurnir).mize().get(0).tekma().potek();
        assertNull(p.organizatorOb());
        assertNull(p.organizatorPreklican());
    }

    /* Streznik tece v UTC: vmesnik bere ure kode in casovnikov iz milisekund, ne iz
       LocalDateTime (koda »velja do 13:45« ob 14:40, time-out »60:59«). */
    @Test
    void uraKodeInStreznikaVMilisekundah() {
        Long idTurnir = vklopi(izlocilni(4));
        NapravaDto.Koda koda = naprave.novaKoda(idTurnir, 1);
        assertEquals(koda.veljaDo().atZone(java.time.ZoneId.systemDefault()).toInstant().toEpochMilli(),
                koda.veljaDoMs());
        long doKonca = koda.veljaDoMs() - System.currentTimeMillis();
        assertTrue(doKonca > 14 * 60_000 && doKonca <= 15 * 60_000, "koda velja 15 minut: " + doKonca);
        assertTrue(Math.abs(mize.pregled(idTurnir).casStreznikaMs() - System.currentTimeMillis()) < 5_000);
    }

    // ---------- gledalci ----------

    @Test
    void gledalciVidijoNizeVZivo() {
        Dogodek dogodek = izlocilni(4);
        Long idTurnir = vklopi(dogodek);
        String zeton = povezi(idTurnir, 1);
        Tekma prvi = pripravljene(dogodek).get(0);
        mize.poklici(prvi.getId(), new KlicTekmeVnos(1, null, null));
        NapravaDto.VZivo poklicana = naprave.vZivo(idTurnir).getFirst();
        assertFalse(poklicana.igraSe());
        assertEquals(0, poklicana.minutOdKlica());
        assertNull(poklicana.miza2());
        assertEquals(prvi.getPrijava1().getIgralec().getPriimek(), poklicana.priimek1());
        assertEquals(prvi.getPrijava2().getIgralec().getPriimek(), poklicana.priimek2());

        PotekDto p = new PotekDto(PotekDto.Nacin.TOCKE, nizi(11, 7), new NizVnos(6, 4), 1,
                false, false, false, false, 0, 0, null, null, System.currentTimeMillis(), null, null);
        naprave.potek(new NapravaVnosi.Potek(zeton, prvi.getId(), 1, System.currentTimeMillis(), p), IP);

        NapravaDto.VZivo v = naprave.vZivo(idTurnir).getFirst();
        assertEquals(1, v.miza());
        assertEquals(1, v.nizi().size());
        assertEquals(6, v.tocke().tocke1());
        assertTrue(v.igraSe());
        // drugi niz zacne drugi serviser (2); po 10 tockah je menjav 5 -> spet 1
        assertEquals(1, v.servis());
    }

    @Test
    void minuteOdKlicaStejeStreznik() {
        LocalDateTime klic = LocalDateTime.of(2026, 12, 26, 10, 0, 30);
        assertNull(NapraveStoritev.minutOdKlica(null, klic));
        assertEquals(0, NapraveStoritev.minutOdKlica(klic, klic.plusSeconds(59)));
        assertEquals(4, NapraveStoritev.minutOdKlica(klic, klic.plusSeconds(299)));
        assertEquals(5, NapraveStoritev.minutOdKlica(klic, klic.plusSeconds(300)));
        // popravljena ura streznika ne da negativnih minut
        assertEquals(0, NapraveStoritev.minutOdKlica(klic, klic.minusMinutes(3)));
    }

    @Test
    void dvoranaPoveMizeZaGledalca() {
        Dogodek dogodek = izlocilni(4);
        Long idTurnir = dogodek.getTurnir().getId();
        NapravaDto.Dvorana prazna = naprave.dvorana(idTurnir);
        assertNull(prazna.steviloMiz());
        assertTrue(prazna.izklopljeneMize().isEmpty());

        mize.nastavi(idTurnir, new NastavitveMizVnos(6, List.of(5, 3), false, 3));
        mize.poklici(pripravljene(dogodek).get(0).getId(), new KlicTekmeVnos(2, null, null));
        NapravaDto.Dvorana d = naprave.dvorana(idTurnir);
        assertEquals(6, d.steviloMiz());
        assertEquals(List.of(3, 5), d.izklopljeneMize());
        // lastna tekma pride z v-zivo, ne kot »drug turnir«
        assertTrue(d.zasedeneDrugje().isEmpty());

        assertThrows(NiNajdenoIzjema.class, () -> naprave.dvorana(999_999_999L));
    }

    /* Skupne mize (V78): oba turnirja imata mize glavnega, vsak vidi kot zasedeno drugje
       samo mizo drugega. Turnir brez skupnih miz ne vidi nicesar tujega. */
    @Test
    void dvoranaSkupnihMizLociDrugTurnir() {
        Dogodek d1 = izlocilni(4);
        Dogodek d2 = izlocilni(4);
        Dogodek tuj = izlocilni(4);
        Long t1 = d1.getTurnir().getId();
        Long t2 = d2.getTurnir().getId();
        Long t3 = tuj.getTurnir().getId();
        mize.nastavi(t1, new NastavitveMizVnos(8, List.of(7), false, 3));
        mize.nastavi(t3, new NastavitveMizVnos(8, List.of(), false, 3));
        mize.povezi(t2, new PovezavaMizVnos(t1));
        mize.poklici(pripravljene(d1).get(0).getId(), new KlicTekmeVnos(1, null, null));
        List<Tekma> tekmeDrugega = pripravljene(d2);
        mize.poklici(tekmeDrugega.get(0).getId(), new KlicTekmeVnos(4, null, null));
        mize.poklici(tekmeDrugega.get(1).getId(), new KlicTekmeVnos(2, null, null));
        mize.poklici(pripravljene(tuj).get(0).getId(), new KlicTekmeVnos(5, null, null));

        assertEquals(new NapravaDto.Dvorana(8, List.of(7), List.of(2, 4)), naprave.dvorana(t1));
        assertEquals(new NapravaDto.Dvorana(8, List.of(7), List.of(1)), naprave.dvorana(t2));
        assertEquals(new NapravaDto.Dvorana(8, List.of(), List.of()), naprave.dvorana(t3));
        // tekme drugega turnirja ne pridejo med tekme v zivo
        assertEquals(List.of(1), naprave.vZivo(t1).stream().map(NapravaDto.VZivo::miza).toList());
    }

    /* Dvojica ima na mizi oba priimka, osebni imeni pa samo v polnem imenu. */
    @Test
    void priimkaDvojiceVZivo() {
        Dogodek dogodek = pripraviDogodekDvojic(8);
        poveziVsePare(dogodek.getId());
        zrebStoritev.izvediZreb(dogodek.getId());
        Long idTurnir = vklopi(dogodek);
        Tekma prvi = pripravljene(dogodek).get(0);
        mize.poklici(prvi.getId(), new KlicTekmeVnos(1, null, null));

        NapravaDto.VZivo v = naprave.vZivo(idTurnir).getFirst();
        assertEquals(prvi.getPrijava1().getIgralec().getPriimek() + "/"
                + prvi.getPrijava1().getIgralec2().getPriimek(), v.priimek1());
        assertEquals(prvi.getPrijava1().prikazanoIme(), v.ime1());
    }

    @Test
    void servisPoPravilih() {
        assertEquals(1, servis(0, 0, 0));
        assertEquals(1, servis(0, 1, 0));
        assertEquals(2, servis(0, 2, 0));
        assertEquals(1, servis(0, 10, 10));
        assertEquals(2, servis(0, 11, 10));
        assertEquals(1, servis(0, 11, 11));
        // v drugem nizu zacne drugi
        assertEquals(2, servis(1, 0, 0));
        assertNull(NapraveStoritev.kdoServira(new PotekDto(PotekDto.Nacin.NIZ, List.of(), null, 1,
                false, false, false, false, 0, 0, null, null, null, null, null)));
    }

    @Test
    void zetonVeljaDoKoncaZadnjegaDneTurnirja() {
        Turnir t = new Turnir();
        t.setDatumZacetka(LocalDate.of(2026, 12, 5));
        t.setDatumKonca(LocalDate.of(2026, 12, 6));
        assertEquals(LocalDateTime.of(2026, 12, 7, 0, 0),
                NapraveStoritev.veljaDo(List.of(t), LocalDateTime.of(2026, 12, 5, 9, 0)));
        // turnir za nami: do konca danes
        assertEquals(LocalDateTime.of(2026, 12, 9, 0, 0),
                NapraveStoritev.veljaDo(List.of(t), LocalDateTime.of(2026, 12, 8, 9, 0)));
        assertNull(NapraveStoritev.normalizirajKodo("ABCD-EFG0"));
        assertEquals("ABCDEFGH", NapraveStoritev.normalizirajKodo(" abcd efgh "));
    }

    // ---------- pomozno ----------

    private static Integer servis(int odigranih, int t1, int t2) {
        List<NizVnos> nizi = odigranih == 0 ? List.of() : List.of(new NizVnos(11, 5));
        return NapraveStoritev.kdoServira(new PotekDto(PotekDto.Nacin.TOCKE, nizi, new NizVnos(t1, t2), 1,
                false, false, false, false, 0, 0, null, null, null, null, null));
    }

    private Long vklopi(Dogodek dogodek) {
        Long idTurnir = dogodek.getTurnir().getId();
        mize.nastavi(idTurnir, new NastavitveMizVnos(2, List.of(), false, 3, true));
        return idTurnir;
    }

    private String povezi(Long idTurnir, int miza) {
        String koda = naprave.novaKoda(idTurnir, miza).koda();
        return naprave.povezi(new NapravaVnosi.Povezi(koda, null), IP).zeton();
    }

    private static List<NizVnos> nizi(int... tocke) {
        List<NizVnos> nizi = new java.util.ArrayList<>();
        for (int i = 0; i < tocke.length; i += 2) {
            nizi.add(new NizVnos(tocke[i], tocke[i + 1]));
        }
        return nizi;
    }

    private static PotekDto potekNizov(List<NizVnos> nizi) {
        return new PotekDto(PotekDto.Nacin.NIZ, nizi, null, null, false, false, false, false, 0, 0, null, null,
                System.currentTimeMillis(), null, null);
    }

    private static NapravaVnosi.Potek potek(String zeton, Tekma t, int razlicica, List<NizVnos> nizi) {
        return new NapravaVnosi.Potek(zeton, t.getId(), razlicica, System.currentTimeMillis(), potekNizov(nizi));
    }

    /* Sodnik je javil, da igralec strani `stran` ni prisel (javljen-krat). */
    private static NapravaVnosi.Potek niPrisel(String zeton, Tekma t, int razlicica, int stran, int javljen) {
        long zdaj = System.currentTimeMillis();
        PotekDto p = new PotekDto(PotekDto.Nacin.NIZ, List.of(), null, null, false, false, false, false, 0, 0,
                null, stran, null, null, null, javljen, zdaj);
        return new NapravaVnosi.Potek(zeton, t.getId(), razlicica, zdaj, p);
    }

    /* Tekma pred zacetkom: sodnik je poklical organizatorja (ob) ali klic preklical. */
    private static PotekDto klicOrganizatorja(Long ob, Boolean preklican) {
        return new PotekDto(PotekDto.Nacin.NIZ, List.of(), null, null, false, false, false, false, 0, 0,
                null, null, null, null, null, null, null, ob, preklican);
    }

    private static NapravaVnosi.Konec konec(String zeton, Tekma t, int razlicica, List<NizVnos> nizi,
                                            NapravaVnosi.VrstaKonca vrsta, Integer predal) {
        return new NapravaVnosi.Konec(zeton, t.getId(), razlicica, System.currentTimeMillis(), potekNizov(nizi),
                vrsta, predal);
    }

    private Dogodek izlocilni(int igralcev) {
        Dogodek dogodek = pripraviDogodek(igralcev);
        zrebStoritev.izvediZreb(dogodek.getId());
        return dogodek;
    }

    private List<Tekma> pripravljene(Dogodek dogodek) {
        return tekmaRepozitorij.najdiZaDogodek(dogodek.getId()).stream()
                .filter(t -> t.getStatus() == StatusTekme.PRIPRAVLJENA)
                .sorted(Comparator.comparing(Tekma::getPozicija))
                .toList();
    }

    private Tekma sveza(Long id) {
        seja.flush();
        seja.clear();
        return tekmaRepozitorij.najdiZVsem(id).orElseThrow();
    }

    private Uporabnik racun(String prijavnoIme, Vloga vloga) {
        Uporabnik u = new Uporabnik(prijavnoIme, "{bcrypt}x", vloga);
        u.setStatus(StatusRacuna.POTRJEN);
        return uporabnikRepozitorij.save(u);
    }

    private void prijava(String prijavnoIme) {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(prijavnoIme, null,
                        List.of(new SimpleGrantedAuthority("ROLE_ORGANIZATOR"))));
    }
}
