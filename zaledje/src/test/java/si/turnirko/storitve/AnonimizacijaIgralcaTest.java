/* Anonimizacija igralca na njegovo zahtevo (V83, AnonimizacijaIgralcevStoritev).

   Test drzi obljubo, ki jo damo osebi, in obljubo, ki jo damo ostalim:
   - osebni podatki so iz zapisa izbrisani (ime, datum, e-posta, licenca,
     klub tudi na prijavah), racun odvezan, spremljanja izbrisana,
   - profila, mesta na lestvici in dvoboja ni vec,
   - rocni vpis iste osebe ne ustvari znova zapisa z imenom,
   - tekme ostanejo in rating vseh (tudi po preracunu) je natanko isti -
     sidro bere samo letnik, zato 1. 1. letnika nicesar ne premakne. */
package si.turnirko.storitve;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;

import si.turnirko.dto.AnonimizacijaIgralcaDto;
import si.turnirko.dto.IgralecVnos;
import si.turnirko.dto.VnosRezultata;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.izjeme.NiNajdenoIzjema;
import si.turnirko.modeli.Dogodek;
import si.turnirko.modeli.Igralec;
import si.turnirko.modeli.Klub;
import si.turnirko.modeli.Prijava;
import si.turnirko.modeli.ProfilnaSlika;
import si.turnirko.modeli.ProfilnaSlikaVsebina;
import si.turnirko.modeli.RacunDogodek;
import si.turnirko.modeli.RatingStanje;
import si.turnirko.modeli.Spol;
import si.turnirko.modeli.SpremljanIgralec;
import si.turnirko.modeli.StanjeProfilneSlike;
import si.turnirko.modeli.StatusRacuna;
import si.turnirko.modeli.StatusTekme;
import si.turnirko.modeli.Tekma;
import si.turnirko.modeli.Uporabnik;
import si.turnirko.modeli.Vloga;
import si.turnirko.repozitoriji.OdtisIgralcaRepozitorij;
import si.turnirko.repozitoriji.ProfilnaSlikaRepozitorij;
import si.turnirko.repozitoriji.ProfilnaSlikaVsebinaRepozitorij;
import si.turnirko.repozitoriji.RacunDogodekRepozitorij;
import si.turnirko.repozitoriji.SpremljanIgralecRepozitorij;
import si.turnirko.repozitoriji.UporabnikRepozitorij;

class AnonimizacijaIgralcaTest extends IntegracijskiTest {

    @Autowired private AnonimizacijaIgralcevStoritev anonimizacija;
    @Autowired private IgralciStoritev igralciStoritev;
    @Autowired private IgralciZdruzitevStoritev zdruzitev;
    @Autowired private ProfilStoritev profilStoritev;
    @Autowired private PreracunRatingaStoritev preracun;
    @Autowired private UporabnikRepozitorij uporabnikRepozitorij;
    @Autowired private SpremljanIgralecRepozitorij spremljanRepozitorij;
    @Autowired private OdtisIgralcaRepozitorij odtisRepozitorij;
    @Autowired private ProfilnaSlikaRepozitorij slikaRepozitorij;
    @Autowired private ProfilnaSlikaVsebinaRepozitorij vsebinaRepozitorij;
    @Autowired private RacunDogodekRepozitorij dnevnikRepozitorij;
    @Autowired private ProfilneSlikeStoritev profilneSlike;
    @PersistenceContext private EntityManager em;

    @Test
    void izbriseOsebnePodatkeTekmeInRatingPaOstanejo() {
        Dogodek dogodek = pripraviDogodek(4);
        Igralec oseba = prijavePoVrsti(dogodek.getId()).get(0).getIgralec();
        Klub klub = klubRepozitorij.save(new Klub("Klub Anonimni", "KAN"));
        oseba.setIme("Erazem");
        oseba.setPriimek("Preizkusnik");
        oseba.setDatumRojstva(LocalDate.of(2004, 6, 15));
        oseba.setEmail("erazem@primer.si");
        oseba.setTelefonskaSt("041 000 000");
        oseba.setNaslov("Ulica 1");
        oseba.setNtzsLicenca("999/24/25");
        oseba.setKlub(klub);
        igralecRepozitorij.save(oseba);
        for (Prijava p : prijavePoVrsti(dogodek.getId())) {
            p.setKlubObPrijavi(klub);
            prijavaRepozitorij.save(p);
        }
        odigraj(dogodek);

        Uporabnik racun = new Uporabnik("anonimna-oseba@primer.si", "zgostitev", Vloga.IGRALEC);
        racun.setStatus(StatusRacuna.POTRJEN);
        racun.setIgralec(oseba);
        uporabnikRepozitorij.save(racun);
        Uporabnik navijac = new Uporabnik("navijac-anonimne@primer.si", "zgostitev", Vloga.NAVIJAC);
        navijac.setStatus(StatusRacuna.POTRJEN);
        uporabnikRepozitorij.save(navijac);
        spremljanRepozitorij.save(new SpremljanIgralec(navijac.getId(), oseba.getId()));
        em.flush();

        Map<Long, List<Integer>> pred = stanja();
        long tekemPred = tekmeDogodka(dogodek.getId()).stream()
                .filter(t -> jeIgral(t, oseba.getId())).count();

        AnonimizacijaIgralcaDto izid = anonimizacija.anonimiziraj(oseba.getId());
        em.flush();
        em.clear();

        assertTrue(izid.imaRacun(), "admin izve, da je racun osebe treba izbrisati posebej");
        Igralec po = igralecRepozitorij.findById(oseba.getId()).orElseThrow();
        assertTrue(po.isAnonimiziran());
        assertEquals("Anonimni igralec " + stevilka(po), po.polnoIme());
        assertEquals(LocalDate.of(2004, 1, 1), po.getDatumRojstva(), "ostane le letnik");
        assertTrue(po.isDatumRojstvaUgiban());
        assertNull(po.getEmail());
        assertNull(po.getTelefonskaSt());
        assertNull(po.getNaslov());
        assertNull(po.getNtzsLicenca());
        assertNull(po.getKlub());
        assertEquals(Spol.MOSKI, po.getSpol(), "spol ostane (lestvici M in Z)");

        Prijava njegova = prijavePoVrsti(dogodek.getId()).stream()
                .filter(p -> p.getIgralec().getId().equals(oseba.getId())).findFirst().orElseThrow();
        assertNull(njegova.getKlubObPrijavi(), "klub ob prijavi je izbrisan");
        assertTrue(prijavePoVrsti(dogodek.getId()).stream()
                .filter(p -> !p.getIgralec().getId().equals(oseba.getId()))
                .allMatch(p -> p.getKlubObPrijavi() != null), "drugim klub ostane");

        assertEquals(oseba.getId(), uporabnikRepozitorij.findById(racun.getId()).orElseThrow().getIgralec().getId(),
                "potrjen racun igralca mora ostati povezan (uporabnik_check)");
        assertTrue(spremljanRepozitorij.findAll().stream().noneMatch(s -> s.getIdIgralec().equals(oseba.getId())),
                "drugi racuni ga ne spremljajo vec");
        assertEquals(3, odtisRepozitorij.findAll().stream()
                .filter(o -> o.getIgralec().getId().equals(oseba.getId())).count(),
                "ime z letnikom, licenca z letnikom, samo ime");

        assertEquals(tekemPred, tekmeDogodka(dogodek.getId()).stream()
                .filter(t -> jeIgral(t, oseba.getId())).count(), "tekme ostanejo");
        assertEquals(pred, stanja(), "rating se ne spremeni");

        preracun.preracunajOd(dogodek.getTurnir().getDatumZacetka());
        em.clear();
        assertEquals(pred, stanja(), "tudi preracun da iste stevilke: sidro bere samo letnik");
    }

    @Test
    void nimaProfilaMestaNaLestviciInDvoboja() {
        Dogodek dogodek = pripraviDogodek(4);
        odigraj(dogodek);
        List<Prijava> prijave = prijavePoVrsti(dogodek.getId());
        Long id = prijave.get(0).getIgralec().getId();
        Long nasprotnik = prijave.get(1).getIgralec().getId();
        assertTrue(statistikaStoritev.globalnaLestvica().stream().anyMatch(v -> v.idIgralca().equals(id)));

        anonimizacija.anonimiziraj(id);
        em.flush();
        em.clear();

        assertThrows(NiNajdenoIzjema.class, () -> profilStoritev.profil(id));
        assertTrue(statistikaStoritev.globalnaLestvica().stream().noneMatch(v -> v.idIgralca().equals(id)));
        assertThrows(NiNajdenoIzjema.class, () -> statistikaStoritev.dvoboj(id, nasprotnik));
        assertThrows(NiNajdenoIzjema.class, () -> statistikaStoritev.dvoboj(nasprotnik, id));
        assertTrue(igralciStoritev.najdi(id).anonimiziran(), "javni izpis nosi oznako za vmesnik");
    }

    @Test
    void rocniVpisIsteOsebeJeZavrnjenDrugaOsebaPaNe() {
        Igralec oseba = noviIgralec("Erazem", "Gregorič");
        oseba.setDatumRojstva(LocalDate.of(2004, 3, 3));
        igralecRepozitorij.save(oseba);
        anonimizacija.anonimiziraj(oseba.getId());
        String oznaka = igralecRepozitorij.findById(oseba.getId()).orElseThrow().polnoIme();

        // ime brez sumnikov in v obratnem vrstnem redu je isto ime
        DomenskaIzjema izjema = assertThrows(DomenskaIzjema.class,
                () -> igralciStoritev.ustvari(vnos("Gregoric", "Erazem", LocalDate.of(2004, 1, 1))));
        assertTrue(izjema.getMessage().contains(oznaka), izjema.getMessage());

        // soimenjak z drugim letnikom je druga oseba
        assertNotNull(igralciStoritev.ustvari(vnos("Erazem", "Gregorič", LocalDate.of(1970, 5, 5))).id());
    }

    @Test
    void anonimiziranegaNeMoresUrejatiNitiAnonimiziratiZnova() {
        Igralec oseba = noviIgralec("Urejanje", "Zaklenjeno");
        anonimizacija.anonimiziraj(oseba.getId());

        assertThrows(DomenskaIzjema.class, () -> igralciStoritev.posodobi(oseba.getId(),
                vnos("Urejanje", "Zaklenjeno", LocalDate.of(2000, 1, 1))));
        assertThrows(DomenskaIzjema.class, () -> anonimizacija.anonimiziraj(oseba.getId()));
    }

    @Test
    void stevilkaRasteInIgralkaJeAnonimna() {
        Igralec prvi = noviIgralec("Prva", "Stevilka");
        Igralec druga = noviIgralec("Druga", "Stevilka", Spol.ZENSKI);

        anonimizacija.anonimiziraj(prvi.getId());
        anonimizacija.anonimiziraj(druga.getId());
        em.flush();
        em.clear();

        Igralec a = igralecRepozitorij.findById(prvi.getId()).orElseThrow();
        Igralec b = igralecRepozitorij.findById(druga.getId()).orElseThrow();
        assertEquals(stevilka(a) + 1, stevilka(b));
        assertEquals("Anonimna igralka " + stevilka(b), b.polnoIme());
    }

    /* Racun osebe ostane, obraz in ime pa ne: profilna slika bi stala ob anonimnem imenu,
       dnevnik racunov (tudi starsev) pa nosi polno ime. */
    @Test
    void slikaInImeVDnevnikuRacunovNeOstaneta() {
        Igralec oseba = noviIgralec("Jan", "Preizkus");
        Uporabnik racun = racun("jan-preizkus@primer.si", oseba);
        ProfilnaSlika slika = slikaRepozitorij.save(
                new ProfilnaSlika(racun, "a".repeat(64), StanjeProfilneSlike.OBJAVLJENA));
        vsebinaRepozitorij.save(new ProfilnaSlikaVsebina(slika.getId(), "MALA", new byte[] {1}));
        Uporabnik stars = racun("stars-jana@primer.si", null);
        dnevnikRepozitorij.save(new RacunDogodek(racun.getId(), LocalDateTime.now(),
                "Administrator povezal z igralcem Jan Preizkus"));
        dnevnikRepozitorij.save(new RacunDogodek(stars.getId(), LocalDateTime.now(),
                "Družina: povezava z igralcem Jan Preizkus umaknjena"));
        List<String> drugi = List.of("Družina: povezava z igralcem Jan Preizkusnik potrjena",
                "Družina: povezava z igralcem Žan Jan Preizkus potrjena",
                "Družina: povezava z igralcem Jan Preizkus Vzorec potrjena",
                "Družina: povezava z igralcem Jan Preizkus-Vzorec potrjena");
        drugi.forEach(t -> dnevnikRepozitorij.save(new RacunDogodek(stars.getId(), LocalDateTime.now(), t)));
        em.flush();

        anonimizacija.anonimiziraj(oseba.getId());
        em.flush();
        em.clear();

        assertTrue(slikaRepozitorij.findByUporabnikId(racun.getId()).isEmpty());
        assertEquals(0, vsebinaRepozitorij.count(), "bajti slike gredo z njo");
        String oznaka = igralecRepozitorij.findById(oseba.getId()).orElseThrow().polnoIme();
        assertEquals(List.of("Administrator povezal z igralcem " + oznaka), dnevnik(racun));
        List<String> pricakovano = new ArrayList<>(drugi);
        pricakovano.add(0, "Družina: povezava z igralcem " + oznaka + " umaknjena");
        assertEquals(pricakovano, dnevnik(stars), "samo celo ime: daljsa imena drugih ljudi ostanejo");
        assertTrue(profilneSlike.zakajNeSme(uporabnikRepozitorij.findById(racun.getId()).orElseThrow())
                .contains("anonimiziran"), "nove slike ne more naloziti");
    }

    /* Soimenjak ni zahteval nicesar: njegovo ime v dnevniku ostane. */
    @Test
    void imeSoimenjakaVDnevnikuOstane() {
        Igralec oseba = noviIgralec("Jan", "Preizkus");
        Igralec soimenjak = noviIgralec("Jan", "Preizkus");
        Uporabnik racun = racun("jan-prvi@primer.si", oseba);
        Uporabnik drugi = racun("jan-drugi@primer.si", soimenjak);
        for (Uporabnik u : List.of(racun, drugi)) {
            dnevnikRepozitorij.save(new RacunDogodek(u.getId(), LocalDateTime.now(),
                    "Administrator povezal z igralcem Jan Preizkus"));
        }
        em.flush();

        anonimizacija.anonimiziraj(oseba.getId());
        em.flush();
        em.clear();

        assertTrue(dnevnik(racun).get(0).contains("Anonimni igralec"));
        assertEquals(List.of("Administrator povezal z igralcem Jan Preizkus"), dnevnik(drugi));
    }

    @Test
    void dvojnikZImenomSeZdruziVAnonimiziranegaObratnoPaNe() {
        Igralec anonimen = noviIgralec("Dvojnik", "Zahteve");
        anonimizacija.anonimiziraj(anonimen.getId());
        Igralec zImenom = noviIgralec("Dvojnikov", "Soimenjak");
        zImenom.setNtzsLicenca("123/45/67");
        igralecRepozitorij.save(zImenom);
        Uporabnik racun = racun("dvojnik@primer.si", zImenom);
        slikaRepozitorij.save(new ProfilnaSlika(racun, "b".repeat(64), StanjeProfilneSlike.OBJAVLJENA));
        dnevnikRepozitorij.save(new RacunDogodek(racun.getId(), LocalDateTime.now(),
                "Samodejno povezan z igralcem Dvojnikov Soimenjak"));
        em.flush();

        assertThrows(DomenskaIzjema.class, () -> zdruzitev.zdruzi(zImenom.getId(), anonimen.getId()),
                "zgodovina anonimiziranega ne sme dobiti imena");

        zdruzitev.zdruzi(anonimen.getId(), zImenom.getId());
        em.clear();

        Igralec odvec = igralecRepozitorij.findById(zImenom.getId()).orElseThrow();
        Igralec obdrzan = igralecRepozitorij.findById(anonimen.getId()).orElseThrow();
        assertTrue(odvec.isArhiviran());
        assertTrue(odvec.isAnonimiziran(), "dvojnik izgubi osebne podatke");
        assertNull(odvec.getNtzsLicenca());
        assertEquals(obdrzan.polnoIme(), odvec.polnoIme());
        assertNull(obdrzan.getNtzsLicenca(), "anonimiziranemu se licenca dvojnika ne prepise");
        assertTrue(anonimizacija.zanesljivZadetek("Dvojnikov Soimenjak", LocalDate.of(2000, 1, 1), null)
                .map(i -> i.getId().equals(anonimen.getId())).orElse(false), "dvojnikovo ime je odtis");
        assertTrue(slikaRepozitorij.findByUporabnikId(racun.getId()).isEmpty(), "slika dvojnikovega racuna gre");
        assertEquals(List.of("Samodejno povezan z igralcem " + obdrzan.polnoIme()), dnevnik(racun));
    }

    // ---------- pomozno ----------

    private Uporabnik racun(String naslov, Igralec igralec) {
        Uporabnik u = new Uporabnik(naslov, "zgostitev", igralec == null ? Vloga.NAVIJAC : Vloga.IGRALEC);
        u.setStatus(StatusRacuna.POTRJEN);
        u.setIgralec(igralec);
        return uporabnikRepozitorij.save(u);
    }

    private List<String> dnevnik(Uporabnik racun) {
        return dnevnikRepozitorij.findAll().stream().filter(d -> d.getIdRacun().equals(racun.getId()))
                .sorted(Comparator.comparing(RacunDogodek::getId)).map(RacunDogodek::getTekst).toList();
    }

    /* Izlocilni turnir stirih igralcev, odigran pred mesecem dni. */
    private void odigraj(Dogodek dogodek) {
        var turnir = dogodek.getTurnir();
        turnir.setDatumZacetka(LocalDate.now().minusMonths(1));
        turnirRepozitorij.save(turnir);
        zrebStoritev.izvediZreb(dogodek.getId());
        for (int i = 0; i < 3; i++) {
            Tekma tekma = tekmeDogodka(dogodek.getId()).stream()
                    .filter(t -> t.getStatus() == StatusTekme.PRIPRAVLJENA)
                    .findFirst().orElseThrow();
            tekmaStoritev.vnesiRezultat(tekma.getId(), new VnosRezultata(null, 3, i % 3, null, null));
        }
    }

    private static boolean jeIgral(Tekma t, Long idIgralec) {
        return (t.getPrijava1() != null && idIgralec.equals(t.getPrijava1().getIgralec().getId()))
                || (t.getPrijava2() != null && idIgralec.equals(t.getPrijava2().getIgralec().getId()));
    }

    private Map<Long, List<Integer>> stanja() {
        Map<Long, List<Integer>> po = new HashMap<>();
        for (RatingStanje s : ratingStanjeRepozitorij.findBySistem(RatingStanje.SISTEM_TURNIRKO)) {
            po.put(s.getIgralec().getId(), List.of(s.getVrednost(), s.getStTekem()));
        }
        return po;
    }

    private static int stevilka(Igralec igralec) {
        String priimek = igralec.getPriimek();
        return Integer.parseInt(priimek.substring(priimek.lastIndexOf(' ') + 1));
    }

    private static IgralecVnos vnos(String ime, String priimek, LocalDate rojstvo) {
        return new IgralecVnos(ime, priimek, Spol.MOSKI, rojstvo, null, null, null, null,
                "SLO", null, null, null, null, null);
    }
}
