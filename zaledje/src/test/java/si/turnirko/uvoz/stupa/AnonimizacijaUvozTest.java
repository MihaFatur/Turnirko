/* Sinhronizacija s Stupo in anonimiziran igralec (V83).

   Oseba, ki je zahtevala anonimizacijo, igra naprej - Stupa jo prinese ob
   vsakem novem dogodku. Njene tekme se morajo zapisati pod anonimiziranega
   (zaradi nasprotnikov), ime pa se ne sme vrniti: ne po povezavi, ne pod novim
   identifikatorjem vira in ne s »svezimi« podatki iz vira (datum, licenca). */
package si.turnirko.uvoz.stupa;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDate;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import si.turnirko.dto.PorociloUvozaDto;
import si.turnirko.modeli.Igralec;
import si.turnirko.modeli.Spol;
import si.turnirko.modeli.VirTekmovanja;
import si.turnirko.modeli.ZunanjaPovezava;
import si.turnirko.repozitoriji.KaderEkipeRepozitorij;
import si.turnirko.repozitoriji.ZunanjaPovezavaRepozitorij;
import si.turnirko.storitve.AnonimizacijaIgralcevStoritev;
import si.turnirko.storitve.IntegracijskiTest;

class AnonimizacijaUvozTest extends IntegracijskiTest {

    @Autowired private AnonimizacijaIgralcevStoritev anonimizacija;
    @Autowired private ZunanjaPovezavaRepozitorij povezave;
    @Autowired private KaderEkipeRepozitorij kaderRepozitorij;

    @Test
    void povezanaOsebaOstaneAnonimnaInVirJeNeOsvezi() {
        Igralec oseba = oseba("Erazem", "Uvozni", LocalDate.of(2004, 1, 1), null);
        povezave.save(new ZunanjaPovezava(VirTekmovanja.STUPA, ZunanjaPovezava.Vrsta.IGRALEC, "50001", oseba.getId()));
        anonimizacija.anonimiziraj(oseba.getId());

        // vir ima pravi datum in licenco - sinhronizacija bi ju sicer dopolnila
        Igralec izid = identiteta(IdentitetaStupe.Nacin.STROGO, new PorociloUvoza())
                .igralec(new IdentitetaStupe.Oseba(50001, "Uvozni Erazem", LocalDate.of(2004, 8, 9),
                        Spol.MOSKI, "321/24/25", "SLO", null), LocalDate.now());

        assertEquals(oseba.getId(), izid.getId());
        Igralec po = igralecRepozitorij.findById(oseba.getId()).orElseThrow();
        assertTrue(po.isAnonimiziran());
        assertEquals(LocalDate.of(2004, 1, 1), po.getDatumRojstva(), "datuma vir ne dopolni");
        assertNull(po.getNtzsLicenca(), "licence vir ne dopolni");
    }

    @Test
    void novIdentifikatorIsteOsebeGreKAnonimiziranemu() {
        Igralec oseba = oseba("Erazem", "Novidvir", LocalDate.of(2004, 5, 5), "777/24/25");
        anonimizacija.anonimiziraj(oseba.getId());

        // po imenu z letnikom (Stupa pise »Priimek Ime«)
        PorociloUvoza porocilo = new PorociloUvoza();
        Igralec poImenu = identiteta(IdentitetaStupe.Nacin.STROGO, porocilo)
                .igralec(new IdentitetaStupe.Oseba(50002, "Novidvir Erazem", LocalDate.of(2004, 5, 5),
                        Spol.MOSKI, null, "SLO", null), LocalDate.now());
        assertEquals(oseba.getId(), poImenu.getId());
        assertTrue(porocilo.vDto().odlocitve().isEmpty(), "zanesljiv odtis ni vprasanje za admina");
        assertEquals(oseba.getId(), povezave.findByVirAndVrstaAndZunanjiId(VirTekmovanja.STUPA,
                ZunanjaPovezava.Vrsta.IGRALEC, "50002").orElseThrow().getIdLokalni(),
                "naslednji uvoz ga najde ze po povezavi");

        // po licenci z letnikom, ceprav je ime pri viru napacno zapisano
        Igralec poLicenci = identiteta(IdentitetaStupe.Nacin.STROGO, new PorociloUvoza())
                .igralec(new IdentitetaStupe.Oseba(50003, "Novidvir E.", LocalDate.of(2004, 5, 5),
                        Spol.MOSKI, "777/24/25", "SLO", null), LocalDate.now());
        assertEquals(oseba.getId(), poLicenci.getId());
    }

    @Test
    void samoIstoImeJeOdlocitevAdmina() {
        Igralec oseba = oseba("Erazem", "Soimenjak", LocalDate.of(2004, 5, 5), null);
        anonimizacija.anonimiziraj(oseba.getId());

        PorociloUvoza porocilo = new PorociloUvoza();
        identiteta(IdentitetaStupe.Nacin.STROGO, porocilo)
                .igralec(new IdentitetaStupe.Oseba(50004, "Soimenjak Erazem", LocalDate.of(1971, 2, 2),
                        Spol.MOSKI, null, "SLO", null), LocalDate.now());

        PorociloUvozaDto.Odlocitev odlocitev = porocilo.vDto().odlocitve().stream()
                .filter(o -> o.idOsebe() == 50004).findFirst().orElseThrow();
        assertEquals(oseba.getId(), odlocitev.kandidati().get(0).idIgralec());
        assertTrue(odlocitev.razlog().contains("anonimizacijo"), odlocitev.razlog());
    }

    private IdentitetaStupe identiteta(IdentitetaStupe.Nacin nacin, PorociloUvoza porocilo) {
        IdentitetaStupe identiteta = new IdentitetaStupe(nacin, Map.of(), igralecRepozitorij, klubRepozitorij,
                prijavaRepozitorij, kaderRepozitorij, povezave, porocilo);
        identiteta.upostevajAnonimizacije(anonimizacija);
        return identiteta;
    }

    private Igralec oseba(String ime, String priimek, LocalDate rojstvo, String licenca) {
        Igralec i = noviIgralec(ime, priimek);
        i.setDatumRojstva(rojstvo);
        i.setNtzsLicenca(licenca);
        return igralecRepozitorij.save(i);
    }
}
