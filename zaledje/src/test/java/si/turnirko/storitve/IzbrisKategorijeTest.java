/* Izbris kategorije (dogodka) pred zrebom.

   Domenska pravila, ki jih ta test varuje:
   - turnir se zakljuci sele, ko so zakljucene vse kategorije; odvecna, ki ne bo
     nikoli odigrana, ga zato drzi odprtega, dokler je organizator ne izbrise,
   - izbris velja samo v pripravi: po zrebu so tekme, iz njih izidi in rating,
   - s kategorijo gre vse, kar zunaj nje ne obstaja (prijave, tudi odjavljene, pari,
     ekipe s kadrom, vez s Stupo), igralci, klubi in druge kategorije pa ostanejo,
   - kadar zakljucek ni mogoc, sporocilo poimenuje kategorije in pove, kaj storiti.

   Po izbrisu test vsakic izprazni sejo (poIzbrisu): tuje kljuce preveri sele baza ob
   zapisu, ostanek pa bi se sicer bral iz predpomnilnika seje. Kdo sme brisati, je v
   LastnistvoTest, SamoZaBranjeTest in IzbrisKategorijeDostopTest. */
package si.turnirko.storitve;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;

import si.turnirko.dto.DogodekVnos;
import si.turnirko.dto.EkipaDto;
import si.turnirko.dto.EkipaVnos;
import si.turnirko.dto.KaderVnos;
import si.turnirko.dto.VnosRezultata;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.izjeme.NiNajdenoIzjema;
import si.turnirko.modeli.Disciplina;
import si.turnirko.modeli.Dogodek;
import si.turnirko.modeli.FormatSrecanja;
import si.turnirko.modeli.Igralec;
import si.turnirko.modeli.Klub;
import si.turnirko.modeli.Prijava;
import si.turnirko.modeli.SistemTekmovanja;
import si.turnirko.modeli.SpolKategorija;
import si.turnirko.modeli.StatusTekme;
import si.turnirko.modeli.StatusTekmovanja;
import si.turnirko.modeli.StupaDogodek;
import si.turnirko.modeli.StupaPrijava;
import si.turnirko.modeli.Tekma;
import si.turnirko.modeli.Turnir;
import si.turnirko.repozitoriji.EkipaRepozitorij;
import si.turnirko.repozitoriji.KaderEkipeRepozitorij;
import si.turnirko.repozitoriji.StupaDogodekRepozitorij;
import si.turnirko.repozitoriji.StupaPrijavaRepozitorij;

class IzbrisKategorijeTest extends IntegracijskiTest {

    @Autowired private EkipeDogodkaStoritev ekipeDogodka;
    @Autowired private EkipaRepozitorij ekipaRepozitorij;
    @Autowired private KaderEkipeRepozitorij kaderRepozitorij;
    @Autowired private StupaDogodekRepozitorij stupaDogodekRepozitorij;
    @Autowired private StupaPrijavaRepozitorij stupaPrijavaRepozitorij;
    @PersistenceContext private EntityManager seja;

    // ---------- Kaj gre s kategorijo ----------

    /* Odjava je mehak izbris (vrstica prijave ostane), zato bi pozabljena odjavljena
       prijava izbris ustavila na tujem kljucu. Igralca kategorija nima v lasti. */
    @Test
    void izbrisPobriseTudiOdjavljenePrijaveIgralciPaOstanejo() {
        Dogodek dogodek = pripraviDogodek(3);
        Long id = dogodek.getId();
        List<Prijava> prijave = prijavePoVrsti(id);
        List<Long> igralci = prijave.stream().map(p -> p.getIgralec().getId()).toList();
        turnirjiStoritev.odjavi(prijave.get(0).getId());

        turnirjiStoritev.izbrisiDogodek(id);
        poIzbrisu();

        assertFalse(dogodekRepozitorij.existsById(id));
        assertTrue(prijavaRepozitorij.najdiZaDogodek(id).isEmpty());
        assertEquals(3, igralecRepozitorij.findAllById(igralci).size(), "igralci so ostali");
        assertTrue(turnirRepozitorij.existsById(dogodek.getTurnir().getId()), "turnir je ostal");
    }

    @Test
    void izbrisKategorijeDvojicPobriseParInIgralcaBrezPara() {
        Dogodek dogodek = pripraviDogodekDvojic(3);
        Long id = dogodek.getId();
        List<Prijava> prijave = prijavePoVrsti(id);
        turnirjiStoritev.poveziVPar(id, prijave.get(0).getId(), prijave.get(1).getId());

        turnirjiStoritev.izbrisiDogodek(id);
        poIzbrisu();

        assertFalse(dogodekRepozitorij.existsById(id));
        assertTrue(prijavaRepozitorij.najdiZaDogodek(id).isEmpty());
    }

    /* Ekipa obstaja samo znotraj svoje kategorije, klub in igralci kadra pa ne. */
    @Test
    void izbrisEkipneKategorijePobriseEkipeInKader() {
        Turnir turnir = pripraviDogodek(0).getTurnir();
        Long id = turnirjiStoritev.dodajDogodek(turnir.getId(),
                new DogodekVnos("U15 ekipno", SpolKategorija.MOSKI, "U15", 5, null, null,
                        Disciplina.EKIPNO, SistemTekmovanja.IZLOCILNI, null, null,
                        FormatSrecanja.EKIPNI_DP, null, null)).getId();
        Klub klub = klubRepozitorij.save(new Klub("Klub z ekipo", null));
        EkipaDto polna = ekipeDogodka.dodajEkipo(id, new EkipaVnos(klub.getId(), 1, null));
        ekipeDogodka.dodajEkipo(id, new EkipaVnos(null, null, "Ekipa brez kadra"));
        Igralec igralec = noviIgralec("Ana", "Kadrova");
        ekipeDogodka.dodajVKader(polna.id(), new KaderVnos(igralec.getId(), 1));

        turnirjiStoritev.izbrisiDogodek(id);
        poIzbrisu();

        assertFalse(dogodekRepozitorij.existsById(id));
        assertTrue(ekipaRepozitorij.najdiZaDogodek(id).isEmpty());
        assertTrue(kaderRepozitorij.najdiZaEkipo(polna.id()).isEmpty());
        assertTrue(klubRepozitorij.existsById(klub.getId()), "klub je ostal");
        assertTrue(igralecRepozitorij.existsById(igralec.getId()), "igralec je ostal");
    }

    /* Prenos iz Stupe veze kategorijo in prijave z njihovim izvirnikom (V85). Vezi
       pobrise baza; ce bi jih ohranila, izbris ne bi uspel, naslednji prenos pa bi
       kategorijo iskal pri vrstici, ki je ni vec. */
    @Test
    void izbrisPobriseVezSStupo() {
        Dogodek dogodek = pripraviDogodek(1);
        Long id = dogodek.getId();
        Long idPrijave = prijavePoVrsti(id).get(0).getId();
        stupaDogodekRepozitorij.save(new StupaDogodek(id, 990_001L));
        stupaPrijavaRepozitorij.save(new StupaPrijava(idPrijave, 990_002L));
        seja.flush();

        turnirjiStoritev.izbrisiDogodek(id);
        poIzbrisu();

        assertFalse(dogodekRepozitorij.existsById(id));
        assertFalse(stupaDogodekRepozitorij.existsById(id));
        assertFalse(stupaPrijavaRepozitorij.existsById(idPrijave));
    }

    @Test
    void drugaKategorijaIstegaTurnirjaOstane() {
        Dogodek ostane = pripraviDogodek(2);
        Dogodek odvecna = dodajKategorijo(ostane.getTurnir(), "Ženske U15");
        turnirjiStoritev.prijaviIgralce(odvecna.getId(),
                List.of(prijavePoVrsti(ostane.getId()).get(0).getIgralec().getId()));

        turnirjiStoritev.izbrisiDogodek(odvecna.getId());
        poIzbrisu();

        assertEquals(List.of(ostane.getId()),
                dogodekRepozitorij.findByTurnirIdOrderByIdAsc(ostane.getTurnir().getId()).stream()
                        .map(Dogodek::getId).toList());
        assertEquals(2, prijavaRepozitorij.najdiZaDogodek(ostane.getId()).size());
    }

    // ---------- Kdaj izbris ni mogoc ----------

    @Test
    void poZrebuKategorijeNiMogoceIzbrisati() {
        Dogodek dogodek = pripraviDogodek(4);
        zrebStoritev.izvediZreb(dogodek.getId());

        DomenskaIzjema napaka = assertThrows(DomenskaIzjema.class,
                () -> turnirjiStoritev.izbrisiDogodek(dogodek.getId()));

        assertEquals("Kategorije »Clani posamicno« ni mogoče izbrisati, ker je žreb že narejen.",
                napaka.getMessage());
        assertEquals(4, prijavaRepozitorij.najdiZaDogodek(dogodek.getId()).size());
        assertFalse(tekmeDogodka(dogodek.getId()).isEmpty());
    }

    @Test
    void zakljuceneKategorijeNiMogoceIzbrisati() {
        Dogodek dogodek = pripraviDogodek(2);
        odigraj(dogodek.getId());

        assertThrows(DomenskaIzjema.class, () -> turnirjiStoritev.izbrisiDogodek(dogodek.getId()));
        assertTrue(dogodekRepozitorij.existsById(dogodek.getId()));
    }

    /* Drugi klik na isti gumb (ali drugo odprto okno) dobi jasen 404, ne napake baze. */
    @Test
    void ponovniIzbrisPoveDaKategorijeNi() {
        Dogodek dogodek = pripraviDogodek(0);
        turnirjiStoritev.izbrisiDogodek(dogodek.getId());
        poIzbrisu();

        assertThrows(NiNajdenoIzjema.class, () -> turnirjiStoritev.izbrisiDogodek(dogodek.getId()));
    }

    // ---------- Zakljucek turnirja ----------

    /* Razlog za izbris: odigran turnir z eno odvecno kategorijo. */
    @Test
    void turnirSeZakljuciPoIzbrisuOdvecneKategorije() {
        Dogodek odigrana = pripraviDogodek(2);
        Long idTurnirja = odigrana.getTurnir().getId();
        Dogodek odvecna = dodajKategorijo(odigrana.getTurnir(), "Ženske U15");
        odigraj(odigrana.getId());

        DomenskaIzjema napaka = assertThrows(DomenskaIzjema.class,
                () -> turnirjiStoritev.zakljuci(idTurnirja));
        assertEquals("Turnirja še ni mogoče zaključiti. Brez žreba: Ženske U15. Če je kategorija odveč,"
                + " jo odpri in pod »Uredi dogodek« izbriši, sicer izvedi žreb in jo odigraj.",
                napaka.getMessage());

        turnirjiStoritev.izbrisiDogodek(odvecna.getId());
        poIzbrisu();
        turnirjiStoritev.zakljuci(idTurnirja);
        poIzbrisu();

        assertEquals(StatusTekmovanja.ZAKLJUCEN,
                turnirRepozitorij.findById(idTurnirja).orElseThrow().getStatus());
    }

    /* Neizzrebane in neodigrane potrebujejo razlicno dejanje, zato jih sporocilo loci;
       zakljucenih ne omenja. */
    @Test
    void sporociloLociNeizzrebaneOdNeodigranih() {
        Dogodek odigrana = pripraviDogodek(2);
        Turnir turnir = odigrana.getTurnir();
        odigraj(odigrana.getId());
        dodajKategorijo(turnir, "Ženske U15");
        dodajKategorijo(turnir, "Moški U15");
        Dogodek vTeku = dodajKategorijo(turnir, "Rekreativci");
        prijaviDva(vTeku);
        zrebStoritev.izvediZreb(vTeku.getId());

        assertEquals("Turnirja še ni mogoče zaključiti. Brez žreba: Ženske U15, Moški U15. Odvečne odpri"
                + " in pod »Uredi dogodek« izbriši, za druge izvedi žreb in jih odigraj."
                + " Ni še odigrano: Rekreativci. Vpiši manjkajoče izide.",
                assertThrows(DomenskaIzjema.class,
                        () -> turnirjiStoritev.zakljuci(turnir.getId())).getMessage());
    }

    /* Po odigranih skupinah izidov ne manjka: izlocilni del izbere organizator. */
    @Test
    void sporociloOpozoriNaIzlocilniDelPoSkupinah() {
        Dogodek dogodek = pripraviDogodek(8, SistemTekmovanja.SKUPINE_IZLOCILNI);
        zrebStoritev.izvediZreb(dogodek.getId());

        assertEquals("Turnirja še ni mogoče zaključiti. Ni še odigrano: Clani posamicno. Vpiši manjkajoče"
                + " izide, po skupinah pa izberi izločilni del.",
                assertThrows(DomenskaIzjema.class,
                        () -> turnirjiStoritev.zakljuci(dogodek.getTurnir().getId())).getMessage());
    }

    /* Brez kategorij ni cesa poimenovati; turnir, ki se ni zacel, ostane v pripravi. */
    @Test
    void turnirBrezKategorijOstaneVPripravi() {
        Dogodek edina = pripraviDogodek(0);
        Long idTurnirja = edina.getTurnir().getId();
        turnirjiStoritev.izbrisiDogodek(edina.getId());
        poIzbrisu();

        assertThrows(DomenskaIzjema.class, () -> turnirjiStoritev.zakljuci(idTurnirja));
        assertEquals(StatusTekmovanja.PRIPRAVA,
                turnirRepozitorij.findById(idTurnirja).orElseThrow().getStatus());
    }

    // ---------- Pomozno ----------

    private void poIzbrisu() {
        seja.flush();
        seja.clear();
    }

    private Dogodek dodajKategorijo(Turnir turnir, String ime) {
        return turnirjiStoritev.dodajDogodek(turnir.getId(),
                new DogodekVnos(ime, SpolKategorija.KDORKOLI, null, 5, null, null, null,
                        SistemTekmovanja.IZLOCILNI, null, null));
    }

    private void prijaviDva(Dogodek dogodek) {
        turnirjiStoritev.prijaviIgralce(dogodek.getId(), List.of(
                noviIgralec("Bor", "Prvi" + dogodek.getId()).getId(),
                noviIgralec("Bor", "Drugi" + dogodek.getId()).getId()));
    }

    /* Izzreba in odigra kategorijo dveh igralcev: ena tekma in kategorija je zakljucena. */
    private void odigraj(Long idDogodka) {
        zrebStoritev.izvediZreb(idDogodka);
        Tekma finale = tekmeDogodka(idDogodka).stream()
                .filter(t -> t.getStatus() == StatusTekme.PRIPRAVLJENA).findFirst().orElseThrow();
        tekmaStoritev.vnesiRezultat(finale.getId(), new VnosRezultata(null, 3, 0, null, null));
        assertEquals(StatusTekmovanja.ZAKLJUCEN,
                dogodekRepozitorij.findById(idDogodka).orElseThrow().getStatus());
    }
}
