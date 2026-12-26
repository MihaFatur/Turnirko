/* Naprave na mizah, drugi krog (V82; NapraveStoritev): ekipno srecanje na napravi in
   prikaz naprave na strani Mize.

   Domenska pravila, ki jih ta test varuje (docs/pravila/mize.md, »Naprave na mizah«):
   - naprava mize, na katero je poklicana ekipna tekma, vidi srecanje: brez postave
     izbiro iz kadra obeh ekip, s postavo tekme srecanja po vrsti;
   - postavo naprava vpise samo enkrat (ne prepise organizatorjeve ali druge mize);
   - izid tekme srecanja velja takoj; ponovljen konec uspe; ko ekipa doseze prag zmag,
     se srecanje in ekipna tekma v mrezi koncata, miza se sprosti, ostale tekme so
     neodigrane, naprava pokaze zadnje srecanje;
   - pri srecanju na dveh mizah tekmo vodi miza, ki jo je zacela; druga je ne prevzame;
     predaja zapise zmago nasprotne ekipe;
   - stran Mize in gledalci vidijo dobljene tekme in tekme v teku z mizo; srecanje na
     dveh mizah gledalcu zasede obe, tudi v dvorani drugega turnirja istih miz;
   - naprava sporoci prikaz (namescena aplikacija, brskalnik) in odhod z zaslona,
     stran Mize ga pokaze takoj. */
package si.turnirko.storitve;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import si.turnirko.dto.DogodekVnos;
import si.turnirko.dto.EkipaDto;
import si.turnirko.dto.EkipaVnos;
import si.turnirko.dto.KaderVnos;
import si.turnirko.dto.KlicTekmeVnos;
import si.turnirko.dto.MizeTurnirjaDto;
import si.turnirko.dto.NapravaDto;
import si.turnirko.dto.NapravaVnosi;
import si.turnirko.dto.NastavitveMizVnos;
import si.turnirko.dto.NizVnos;
import si.turnirko.dto.PostavaVnos;
import si.turnirko.dto.PotekDto;
import si.turnirko.dto.PovezavaMizVnos;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.modeli.Disciplina;
import si.turnirko.modeli.Dogodek;
import si.turnirko.modeli.FormatSrecanja;
import si.turnirko.modeli.Igralec;
import si.turnirko.modeli.Klub;
import si.turnirko.modeli.RavenTekmovanja;
import si.turnirko.modeli.SistemTekmovanja;
import si.turnirko.modeli.SpolKategorija;
import si.turnirko.modeli.StatusTekme;
import si.turnirko.modeli.StranEkipe;
import si.turnirko.modeli.Tekma;
import si.turnirko.modeli.Turnir;

class NapraveEkipnoTest extends IntegracijskiTest {

    static final String IP = "10.0.0.8";

    @Autowired NapraveStoritev naprave;
    @Autowired MizeStoritev mize;
    @Autowired EkipeDogodkaStoritev ekipeDogodka;
    @PersistenceContext EntityManager seja;

    @Test
    void srecanjeNaNapraviDoPragaZmag() {
        Dogodek dogodek = ekipni();
        Long idTurnir = vklopi(dogodek);
        String zeton = povezi(idTurnir, 1);
        Tekma polfinale = pripravljene(dogodek).get(0);
        mize.poklici(polfinale.getId(), new KlicTekmeVnos(1, null, null));

        NapravaDto.Srecanje s = stanje(zeton).srecanje();
        assertNotNull(s);
        assertNull(stanje(zeton).tekma());
        assertEquals(3, s.prag());
        NapravaDto.PostavaIzbira izbira = s.postava();
        assertEquals(List.of("A", "B", "C"), izbira.mesta1());
        assertEquals(List.of("X", "Y", "Z"), izbira.mesta2());
        assertEquals(3, izbira.kader1().size());
        assertTrue(s.igre().isEmpty());

        NapravaDto.Srecanje sPostavo = naprave.postava(postava(zeton, polfinale, izbira), IP).srecanje();
        assertNull(sPostavo.postava());
        assertEquals(5, sPostavo.igre().size());
        assertEquals("A-Y", sPostavo.igre().get(0).oznaka());
        assertEquals(izbira.kader1().get(0).priimek(), sPostavo.igre().get(0).igralec1().priimek());
        assertEquals(s.ekipa1(), sPostavo.igre().get(0).igralec1().klub());
        // postave naprava ne prepise
        assertThrows(DomenskaIzjema.class, () -> naprave.postava(postava(zeton, polfinale, izbira), IP));
        assertEquals(StatusTekme.V_IGRI, sveza(polfinale.getId()).getStatus());

        // prva tekma: potek, nato konec (ponovljen konec uspe)
        NapravaDto.Igra prva = sPostavo.igre().get(0);
        naprave.potek(potek(zeton, polfinale, prva, 1, nizi(11, 5)), IP);
        assertEquals(1, stanje(zeton).srecanje().igre().get(0).potek().nizi().size());
        assertEquals(1, stanje(zeton).srecanje().igre().get(0).miza());
        naprave.konec(konec(zeton, polfinale, prva, 2, nizi(11, 5, 11, 7, 11, 9), null), IP);
        naprave.konec(konec(zeton, polfinale, prva, 2, nizi(11, 5, 11, 7, 11, 9), null), IP);
        NapravaDto.Srecanje poPrvi = stanje(zeton).srecanje();
        assertEquals(1, poPrvi.dobljene1());
        assertEquals("KONCANA", poPrvi.igre().get(0).stanje());
        // druge tekme srecanja kot zmaga na napravi ne gre: tekma se ni odlocena
        NapravaDto.Igra druga = poPrvi.igre().get(1);
        assertThrows(si.turnirko.izjeme.NeveljavenVnosIzjema.class,
                () -> naprave.konec(konec(zeton, polfinale, druga, 1, nizi(11, 5), null), IP));

        naprave.konec(konec(zeton, polfinale, druga, 1, nizi(11, 5, 11, 7, 11, 9), null), IP);
        naprave.konec(konec(zeton, polfinale, poPrvi.igre().get(2), 1, nizi(11, 5, 11, 7, 11, 9), null), IP);

        // prag 3: srecanje in ekipna tekma sta koncana, miza je prosta
        Tekma koncana = sveza(polfinale.getId());
        assertEquals(StatusTekme.KONCANA, koncana.getStatus());
        assertEquals(3, koncana.getDobljeniNizi1());
        assertEquals(0, koncana.getDobljeniNizi2());
        NapravaDto.Stanje prosta = stanje(zeton);
        assertNull(prosta.srecanje());
        assertNotNull(prosta.zadnja());
        assertTrue(prosta.zadnja().ekipno());
        assertEquals(3, prosta.zadnja().nizi1());
        // neodigrane tekme naprava ne more vec voditi
        NapravaDto.Igra cetrta = poPrvi.igre().get(3);
        assertThrows(DomenskaIzjema.class,
                () -> naprave.potek(potek(zeton, polfinale, cetrta, 1, nizi(11, 5)), IP));
    }

    @Test
    void dveMiziSiTekemNeDelitaPredajaInPult() {
        Dogodek dogodek = ekipni();
        Long idTurnir = vklopi(dogodek);
        String prva = povezi(idTurnir, 1);
        String druga = povezi(idTurnir, 2);
        Tekma polfinale = pripravljene(dogodek).get(0);
        mize.poklici(polfinale.getId(), new KlicTekmeVnos(1, 2, null));

        NapravaDto.Srecanje s = stanje(druga).srecanje();
        assertNotNull(s);
        assertEquals(2, s.miza2());
        s = naprave.postava(postava(prva, polfinale, s.postava()), IP).srecanje();
        NapravaDto.Igra a = s.igre().get(0);
        NapravaDto.Igra b = s.igre().get(1);

        // miza 2 zacne drugo tekmo; miza 1 je ne more prevzeti
        naprave.potek(potek(druga, polfinale, b, 1, nizi()), IP);
        assertThrows(DomenskaIzjema.class, () -> naprave.potek(potek(prva, polfinale, b, 1, nizi(11, 3)), IP));
        assertEquals(2, stanje(prva).srecanje().igre().get(1).miza());
        naprave.potek(potek(prva, polfinale, a, 1, nizi(11, 3)), IP);

        // pult in gledalci: dobljene tekme in tekmi v teku z mizama
        MizeTurnirjaDto.TekmaMizeDto naMizi = mize.pregled(idTurnir).mize().get(0).tekma();
        assertNotNull(naMizi.ekipnoNaMizah());
        assertEquals(2, naMizi.ekipnoNaMizah().igre().size());
        assertEquals(1, naMizi.ekipnoNaMizah().igre().get(0).miza());
        assertEquals(1, naMizi.ekipnoNaMizah().igre().get(0).potek().nizi().size());

        // predaja domacega igralca na mizi 2: zmaga gosta
        naprave.konec(konec(druga, polfinale, b, 2, nizi(11, 4), 1), IP);
        NapravaDto.VZivo vZivo = naprave.vZivo(idTurnir).stream()
                .filter(v -> v.idTekme().equals(polfinale.getId())).findFirst().orElseThrow();
        assertEquals(0, vZivo.dobljene1());
        assertEquals(1, vZivo.dobljene2());
        assertEquals(1, vZivo.igre().size());
        assertEquals(1, vZivo.igre().get(0).miza());
        assertEquals(1, vZivo.miza());
        assertEquals(2, vZivo.miza2());
        assertEquals("KONCANA", stanje(prva).srecanje().igre().get(1).stanje());
    }

    @Test
    void srecanjeNaDvehMizahZasedeObeTudiDrugemuTurnirju() {
        Dogodek dogodek = ekipni();
        Dogodek drugi = pripraviDogodek(4);
        Long idTurnir = vklopi(dogodek);
        Long idDrugega = drugi.getTurnir().getId();
        mize.povezi(idDrugega, new PovezavaMizVnos(idTurnir));
        Tekma polfinale = pripravljene(dogodek).get(0);
        mize.poklici(polfinale.getId(), new KlicTekmeVnos(2, 3, null));

        // srecanje brez postave: ekipi ze imata mizi, tekem se ni
        NapravaDto.VZivo v = naprave.vZivo(idTurnir).getFirst();
        assertEquals(2, v.miza());
        assertEquals(3, v.miza2());
        assertEquals(v.ime1(), v.priimek1());
        assertEquals(0, v.minutOdKlica());
        assertTrue(v.igre().isEmpty());

        assertTrue(naprave.dvorana(idTurnir).zasedeneDrugje().isEmpty());
        assertEquals(List.of(2, 3), naprave.dvorana(idDrugega).zasedeneDrugje());
        assertEquals(4, naprave.dvorana(idDrugega).steviloMiz());
    }

    @Test
    void prikazInOdhodZZaslona() {
        Dogodek dogodek = ekipni();
        Long idTurnir = vklopi(dogodek);
        String zeton = povezi(idTurnir, 3);

        naprave.stanje(new NapravaVnosi.Zeton(zeton, "CEL_ZASLON", false), IP);
        NapravaDto.Mize n = mize.pregled(idTurnir).mize().get(2).naprava();
        assertEquals("CEL_ZASLON", n.prikaz());
        assertNotNull(n.skritaOb());

        // brez podatka se nic ne spremeni, vrnitev na zaslon opozorilo pobrise
        naprave.stanje(new NapravaVnosi.Zeton(zeton), IP);
        assertNotNull(mize.pregled(idTurnir).mize().get(2).naprava().skritaOb());
        naprave.stanje(new NapravaVnosi.Zeton(zeton, "BRSKALNIK", true), IP);
        n = mize.pregled(idTurnir).mize().get(2).naprava();
        assertEquals("BRSKALNIK", n.prikaz());
        assertNull(n.skritaOb());
    }

    /* Baterija (V87): organizator vidi zadnji javljeni odstotek; sporocilo brez podatka ga
       ne pobrise, nova naprava na mizi pa zacne brez njega. */
    @Test
    void baterijaNapraveNaStraniMize() {
        Long idTurnir = vklopi(ekipni());
        String zeton = povezi(idTurnir, 3);
        assertNull(mize.pregled(idTurnir).mize().get(2).naprava().baterija());

        naprave.stanje(new NapravaVnosi.Zeton(zeton, "CEL_ZASLON", true, 64, true), IP);
        NapravaDto.Mize n = mize.pregled(idTurnir).mize().get(2).naprava();
        assertEquals(64, n.baterija());
        assertEquals(true, n.polniSe());

        naprave.stanje(new NapravaVnosi.Zeton(zeton, "CEL_ZASLON", true, 63, false), IP);
        naprave.stanje(new NapravaVnosi.Zeton(zeton, "CEL_ZASLON", false), IP);
        // koda za zamenjavo caka: podatki povezane naprave ostanejo
        String koda = naprave.novaKoda(idTurnir, 3).koda();
        n = mize.pregled(idTurnir).mize().get(2).naprava();
        assertEquals("POVEZANA", n.stanje());
        assertEquals(63, n.baterija());
        assertEquals(false, n.polniSe());

        naprave.povezi(new NapravaVnosi.Povezi(koda, null), IP);
        assertNull(mize.pregled(idTurnir).mize().get(2).naprava().baterija());
    }

    @Test
    void tekmeSrecanjaNiMogocePisatiZDrugeMize() {
        Dogodek dogodek = ekipni();
        Long idTurnir = vklopi(dogodek);
        String zeton = povezi(idTurnir, 1);
        String tuja = povezi(idTurnir, 3);
        Tekma polfinale = pripravljene(dogodek).get(0);
        mize.poklici(polfinale.getId(), new KlicTekmeVnos(1, null, null));
        NapravaDto.Srecanje s = naprave.postava(postava(zeton, polfinale, stanje(zeton).srecanje().postava()), IP)
                .srecanje();
        NapravaDto.Igra a = s.igre().get(0);
        assertNull(stanje(tuja).srecanje());
        assertThrows(DomenskaIzjema.class, () -> naprave.potek(potek(tuja, polfinale, a, 1, nizi(11, 3)), IP));
        assertThrows(DomenskaIzjema.class,
                () -> naprave.konec(konec(tuja, polfinale, a, 1, nizi(11, 5, 11, 7, 11, 9), null), IP));
    }

    // ---------- pomozno ----------

    private NapravaDto.Stanje stanje(String zeton) {
        return naprave.stanje(new NapravaVnosi.Zeton(zeton), IP);
    }

    private Long vklopi(Dogodek dogodek) {
        Long idTurnir = dogodek.getTurnir().getId();
        mize.nastavi(idTurnir, new NastavitveMizVnos(4, List.of(), false, 3, true));
        return idTurnir;
    }

    private String povezi(Long idTurnir, int miza) {
        String koda = naprave.novaKoda(idTurnir, miza).koda();
        return naprave.povezi(new NapravaVnosi.Povezi(koda, null), IP).zeton();
    }

    /* Postava po vrsti kadra: A, B, C domacih in X, Y, Z gostov. */
    private static NapravaVnosi.Postava postava(String zeton, Tekma t, NapravaDto.PostavaIzbira izbira) {
        List<PostavaVnos.MestoVnos> mesta = new ArrayList<>();
        for (int i = 0; i < izbira.mesta1().size(); i++) {
            mesta.add(new PostavaVnos.MestoVnos(StranEkipe.DOMACI, izbira.mesta1().get(i),
                    izbira.kader1().get(i).id(), false));
        }
        for (int i = 0; i < izbira.mesta2().size(); i++) {
            mesta.add(new PostavaVnos.MestoVnos(StranEkipe.GOST, izbira.mesta2().get(i),
                    izbira.kader2().get(i).id(), false));
        }
        return new NapravaVnosi.Postava(zeton, t.getId(), mesta);
    }

    private static List<NizVnos> nizi(int... tocke) {
        List<NizVnos> nizi = new ArrayList<>();
        for (int i = 0; i < tocke.length; i += 2) {
            nizi.add(new NizVnos(tocke[i], tocke[i + 1]));
        }
        return nizi;
    }

    private static PotekDto potekNizov(List<NizVnos> nizi) {
        return new PotekDto(PotekDto.Nacin.NIZ, nizi, null, null, false, false, false, false, 0, 0, null, null,
                System.currentTimeMillis(), null, null);
    }

    private static NapravaVnosi.Potek potek(String zeton, Tekma t, NapravaDto.Igra igra, int razlicica,
                                            List<NizVnos> nizi) {
        return new NapravaVnosi.Potek(zeton, t.getId(), igra.id(), razlicica, System.currentTimeMillis(),
                potekNizov(nizi));
    }

    private static NapravaVnosi.Konec konec(String zeton, Tekma t, NapravaDto.Igra igra, int razlicica,
                                            List<NizVnos> nizi, Integer predal) {
        return new NapravaVnosi.Konec(zeton, t.getId(), igra.id(), razlicica, System.currentTimeMillis(),
                potekNizov(nizi), predal == null ? NapravaVnosi.VrstaKonca.IGRANO : NapravaVnosi.VrstaKonca.PREDAJA,
                predal);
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

    /* Ekipni dogodek s stirimi ekipami po tri igralce, format POKAL_NTZS (brez dvojic,
       prvi do treh zmag: A-Y, B-X, C-Z, A-X, B-Y). */
    private Dogodek ekipni() {
        Turnir turnir = new Turnir();
        turnir.setIme("Ekipni turnir naprav");
        turnir.setDatumZacetka(LocalDate.now());
        turnir.setRaven(RavenTekmovanja.URADNO);
        turnirRepozitorij.save(turnir);
        Dogodek dogodek = turnirjiStoritev.dodajDogodek(turnir.getId(), new DogodekVnos("U15 ekipno",
                SpolKategorija.MOSKI, "U15", 5, null, null, Disciplina.EKIPNO, SistemTekmovanja.IZLOCILNI,
                null, null, FormatSrecanja.POKAL_NTZS, null, null));
        for (int i = 1; i <= 4; i++) {
            String ime = String.format("Ekipa N%02d", i);
            Klub klub = klubRepozitorij.save(new Klub(ime, null));
            EkipaDto ekipa = ekipeDogodka.dodajEkipo(dogodek.getId(), new EkipaVnos(klub.getId(), 1, ime));
            for (int j = 1; j <= 3; j++) {
                Igralec ig = noviIgralec("Np" + i + "x" + j, "Napravni" + i + "x" + j);
                ekipeDogodka.dodajVKader(ekipa.id(), new KaderVnos(ig.getId(), j));
            }
        }
        zrebStoritev.izvediZreb(dogodek.getId());
        return dogodekRepozitorij.findById(dogodek.getId()).orElseThrow();
    }
}
