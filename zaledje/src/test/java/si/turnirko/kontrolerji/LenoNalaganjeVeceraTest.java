/* Regresija lenega nalaganja in pisanja za ligaski vecer (V91): kontrolerji klicejo vsako
   pot v svoji transakciji, kot na strezniku. Razred zato namenoma ni @Transactional (glej
   LenoNalaganjeTest) in za seboj pocisti sam.

   Cesar testi v skupni transakciji (LigaskiVecerTest) ne ujamejo:
   - da se osnutek, razkritje in potrditev zares zapisejo (sprememba entitete brez save),
   - da zavrnjena potrditev ne pusti niti delnega zapisa. */
package si.turnirko.kontrolerji;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.test.context.ActiveProfiles;

import si.turnirko.dto.EkipaVnos;
import si.turnirko.dto.KaderVnos;
import si.turnirko.dto.LigaVnos;
import si.turnirko.dto.NapravaDto;
import si.turnirko.dto.NapravaVnosi;
import si.turnirko.dto.NizVnos;
import si.turnirko.dto.PostavaVnos;
import si.turnirko.dto.VecerDto;
import si.turnirko.dto.VecerVnosi;
import si.turnirko.dto.ZapisnikTablice;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.modeli.FormatSrecanja;
import si.turnirko.modeli.Igralec;
import si.turnirko.modeli.Klub;
import si.turnirko.modeli.NacinTablic;
import si.turnirko.modeli.RavenTekmovanja;
import si.turnirko.modeli.Spol;
import si.turnirko.modeli.SpolKategorija;
import si.turnirko.modeli.StatusSrecanja;
import si.turnirko.modeli.StranEkipe;
import si.turnirko.modeli.ZapisnikSrecanja;
import si.turnirko.repozitoriji.IgralecRepozitorij;
import si.turnirko.repozitoriji.KlubRepozitorij;
import si.turnirko.storitve.LigaStoritev;

@SpringBootTest
@ActiveProfiles("test")
class LenoNalaganjeVeceraTest {

    @Autowired VeceriKontroler veceri;
    @Autowired NapraveKontroler naprave;
    @Autowired SrecanjaKontroler srecanja;
    @Autowired LigaStoritev lige;
    @Autowired KlubRepozitorij klubi;
    @Autowired IgralecRepozitorij igralci;
    @Autowired JdbcTemplate jdbc;

    private final MockHttpServletRequest zahteva = new MockHttpServletRequest();
    private Long liga;

    @BeforeEach
    void pripravi() {
        LocalDate danes = LocalDate.now(ZoneId.of("Europe/Ljubljana"));
        liga = lige.ustvari(new LigaVnos("Liga brez seje", "2026/27", SpolKategorija.MOSKI, FormatSrecanja.SAVINJA,
                5, null, false, 2, 1, 0, true, false, RavenTekmovanja.URADNO, false, null, danes.atTime(19, 30), 7,
                null, null, null)).id();
        for (int e = 1; e <= 4; e++) {
            Klub klub = klubi.save(new Klub("Klub " + e, "K" + e));
            Long ekipa = lige.dodajEkipo(liga, new EkipaVnos(klub.getId(), null, null)).id();
            for (int i = 1; i <= 3; i++) {
                Igralec ig = new Igralec();
                ig.setIme("Ig" + i);
                ig.setPriimek("Vecerni" + e + i);
                ig.setSpol(Spol.MOSKI);
                ig.setDatumRojstva(LocalDate.of(1990, 1, 1));
                ig.setKlub(klub);
                lige.dodajVKader(ekipa, new KaderVnos(igralci.save(ig).getId(), i));
            }
        }
        lige.generirajRazpored(liga);
    }

    @AfterEach
    void pocisti() {
        for (String sql : List.of("DELETE FROM naprava_mize", "DELETE FROM zapisnik_srecanja",
                "DELETE FROM srecanje_vecera", "DELETE FROM ligaski_vecer", "DELETE FROM potek_tekme_srecanja",
                "DELETE FROM niz_srecanja", "DELETE FROM rating_zgodovina", "DELETE FROM rating_stanje",
                "DELETE FROM postava_srecanja", "DELETE FROM tekma_srecanja", "DELETE FROM srecanje",
                "DELETE FROM kader_ekipe", "DELETE FROM ekipa", "DELETE FROM liga", "DELETE FROM igralec",
                "DELETE FROM klub")) {
            jdbc.update(sql);
        }
    }

    @Test
    void vecerOdOdprtjaDoZakljucka() {
        VecerDto v = veceri.odpri(new VecerVnosi.Nov(null, liga, null));
        Long id = v.id();
        assertEquals(2, v.srecanja().size());
        assertEquals(List.of("Liga brez seje"), veceri.seznam().get(0).lige());
        assertEquals(4, veceri.kandidati(id, null).size());
        Long s = v.srecanja().get(0).idSrecanja();
        Long drugo = v.srecanja().get(1).idSrecanja();
        veceri.uredi(id, new VecerVnosi.Uredi("Dvorana", 3));
        assertEquals(3, veceri.premakni(id, drugo, new VecerVnosi.Mesto(3, 1, NacinTablic.SODNIK)).srecanja().stream()
                .filter(x -> x.idSrecanja().equals(drugo)).findFirst().orElseThrow().par());

        String zeton = naprave.povezi(new NapravaVnosi.Povezi(veceri.koda(id, 1).getBody().koda(), "t"), zahteva)
                .getBody().zeton();
        NapravaDto.Zapisnik z = stanje(zeton).liga().zapisnik();
        for (StranEkipe stran : StranEkipe.values()) {
            List<NapravaDto.Clan> kader = stran == StranEkipe.DOMACI ? z.kader1() : z.kader2();
            List<String> mesta = stran == StranEkipe.DOMACI ? z.mesta1() : z.mesta2();
            naprave.postavaEkipe(new NapravaVnosi.PostavaEkipe(zeton, s, stran, List.of(
                    new PostavaVnos.MestoVnos(stran, mesta.get(0), kader.get(0).id(), false),
                    new PostavaVnos.MestoVnos(stran, mesta.get(1), kader.get(1).id(), false)),
                    List.of(kader.get(1).id(), kader.get(2).id())), zahteva);
        }
        assertEquals(5, naprave.zacniZapisnik(new NapravaVnosi.ZacniZapisnik(zeton, s), zahteva).getBody().liga()
                .zapisnik().tekme().size());
        z = stanje(zeton).liga().zapisnik();
        assertTrue(z.zacet());

        List<ZapisnikTablice.Tekma> tekme = new ArrayList<>();
        for (NapravaDto.TekmaZapisnika t : z.tekme().subList(0, 4)) {
            tekme.add(tekma(t.id()));
        }
        naprave.zapisnik(new NapravaVnosi.Zapisnik(zeton, s, 1, System.currentTimeMillis(),
                new ZapisnikTablice.Stanje(tekme, false, false)), zahteva);
        assertEquals(4, stanje(zeton).liga().zapisnik().stanje().tekme().size());
        naprave.klic(new NapravaVnosi.Klic(zeton, s, ZapisnikSrecanja.VrstaKlica.DRUGO, null), zahteva);
        VecerDto.Podrobno p = veceri.srecanje(id, s);
        assertNotNull(p.srecanje().klic());
        assertEquals(4, p.srecanje().dobljene1());
        assertEquals(4, veceri.vZivo(liga).getBody().get(0).dobljene1());

        // nepopoln zapisnik: zavrnjeno, v bazi ni nic uradnega
        assertThrows(DomenskaIzjema.class, () -> potrdi(zeton, s, tekme));
        assertEquals(0, srecanja.podrobno(s).srecanje().dobljeneDomaci());
        tekme.add(tekma(z.tekme().get(4).id()));
        NapravaDto.Stanje po = potrdi(zeton, s, tekme);
        assertEquals(s, po.liga().zadnje().idSrecanja());
        assertEquals(StatusSrecanja.KONCANO, srecanja.podrobno(s).srecanje().status());
        assertEquals(5, srecanja.podrobno(s).srecanje().dobljeneDomaci());

        srecanja.brezBoja(drugo, new VecerVnosi.BrezBoja(StranEkipe.DOMACI));
        assertTrue(veceri.vecer(id).srecanja().stream().allMatch(x -> x.stanje() == VecerDto.StanjeV.KONCANO));
        assertFalse(veceri.zakljuci(id).odprt());
    }

    private static ZapisnikTablice.Tekma tekma(Long id) {
        return new ZapisnikTablice.Tekma(id, List.of(new NizVnos(11, 3), new NizVnos(11, 5), new NizVnos(12, 10)),
                null, null, System.currentTimeMillis(), null, null);
    }

    private NapravaDto.Stanje stanje(String zeton) {
        return naprave.stanje(new NapravaVnosi.Zeton(zeton), zahteva).getBody();
    }

    private NapravaDto.Stanje potrdi(String zeton, Long s, List<ZapisnikTablice.Tekma> tekme) {
        return naprave.potrdiZapisnik(new NapravaVnosi.PotrdiZapisnik(zeton, s, 2, System.currentTimeMillis(), 0,
                new ZapisnikTablice.Stanje(tekme, true, true)), zahteva).getBody();
    }
}
