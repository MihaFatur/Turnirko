/* Kdaj sme samodejni uvoz osebo povezati z igralcem brez admina (VarneOdlocitve.izberi). */
package si.turnirko.uvoz.stupa;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;

import si.turnirko.modeli.Igralec;
import si.turnirko.modeli.Klub;
import si.turnirko.modeli.Spol;

class VarneOdlocitveTest {

    private static final LocalDate DAN = LocalDate.of(2010, 5, 17);
    private static final Klub KLUB = new Klub("NTK Izmisljeni", null);

    @Test
    void imeInLicencaZadoscataTudiObNeznanemRojstvu() {
        for (LocalDate vRegistru : List.of(DAN, VarneOdlocitve.NEZNANO_ROJSTVO)) {
            Igralec i = igralec("Ana", "Izmišljena", vRegistru, "001/26/27", null);
            assertEquals(Optional.of(i), izberi(oseba("Izmisljena Ana", DAN, "001/26/27", null), i));
        }
    }

    /* Licenca pri viru ni kljuc osebe: 2 licenci imata po dve osebi. */
    @Test
    void licencaDrugegaImenaAliDrugegaRojstvaJeVprasanje() {
        assertTrue(izberi(oseba("Izmišljena Ana", DAN, "001/26/27", null),
                igralec("Eva", "Druga", DAN, "001/26/27", null)).isEmpty());
        assertTrue(izberi(oseba("Izmišljena Ana", DAN, "001/26/27", null),
                igralec("Ana", "Izmišljena", DAN.minusYears(30), "001/26/27", null)).isEmpty());
    }

    @Test
    void imeInRojstvoZadoscataSamoPriEnemSoimenjaku() {
        Igralec i = igralec("Ana", "Izmišljena", DAN, null, null);
        IdentitetaStupe.Oseba o = oseba("Izmišljena Ana", DAN, "001/26/27", null);
        assertEquals(Optional.of(i), izberi(o, i));

        Igralec drugi = igralec("Ana", "Izmišljena", DAN.minusYears(20), null, null);
        assertTrue(izberi(o, i, drugi).isEmpty());
        assertTrue(izberi(o, igralec("Ana", "Izmišljena", DAN, "777/20/21", null)).isEmpty(), "druga licenca");
        assertTrue(izberi(o, drugi).isEmpty(), "drug letnik");
    }

    /* Igralec z regijskega turnirja: register pozna samo ime in klub. */
    @Test
    void imeInKlubZadoscataKadarRojstvoVRegistruNiPodatek() {
        IdentitetaStupe.KlubStupe klub = new IdentitetaStupe.KlubStupe(7, "NAMIZNOTENIŠKI KLUB IZMIŠLJENI", null);
        Igralec neznano = igralec("Ana", "Izmišljena", VarneOdlocitve.NEZNANO_ROJSTVO, null, KLUB);
        assertEquals(Optional.of(neznano), izberi(oseba("Izmišljena Ana", DAN, null, klub), neznano));
        assertTrue(izberi(oseba("Izmišljena Ana", DAN, null, null), neznano).isEmpty(), "brez kluba samo ime");
        assertTrue(izberi(oseba("Izmišljena Ana", DAN, null,
                new IdentitetaStupe.KlubStupe(8, "NTK Drugi", null)), neznano).isEmpty(), "drug klub");

        Igralec ugiban = igralec("Ana", "Izmišljena", LocalDate.of(2012, 1, 1), null, KLUB);
        ugiban.setDatumRojstvaUgiban(true);
        assertEquals(Optional.of(ugiban), izberi(oseba("Izmišljena Ana", DAN, null, klub), ugiban));
        Igralec oce = igralec("Ana", "Izmišljena", LocalDate.of(1980, 1, 1), null, KLUB);
        oce.setDatumRojstvaUgiban(true);
        assertTrue(izberi(oseba("Izmišljena Ana", DAN, null, klub), oce).isEmpty(), "letnik predalec");
    }

    @Test
    void anonimiziranDrugegaSpolaAliSamoPriimekNeZadosca() {
        Igralec anonimen = igralec("Ana", "Izmišljena", DAN, null, null);
        anonimen.setAnonimiziranOb(LocalDateTime.of(2026, 12, 1, 12, 0));
        assertTrue(izberi(oseba("Izmišljena Ana", DAN, null, null), anonimen).isEmpty());

        Igralec fant = igralec("Ana", "Izmišljena", DAN, null, null);
        fant.setSpol(Spol.MOSKI);
        assertTrue(izberi(oseba("Izmišljena Ana", DAN, null, null), fant).isEmpty());
        assertTrue(izberi(oseba("Izmišljena", DAN, null, null),
                igralec("", "Izmišljena", DAN, null, null)).isEmpty());
    }

    private static Optional<Igralec> izberi(IdentitetaStupe.Oseba o, Igralec... register) {
        return VarneOdlocitve.izberi(o, null, List.of(register));
    }

    private static IdentitetaStupe.Oseba oseba(String ime, LocalDate rojstvo, String licenca,
                                               IdentitetaStupe.KlubStupe klub) {
        return new IdentitetaStupe.Oseba(1, ime, rojstvo, Spol.ZENSKI, licenca, null, klub);
    }

    private static Igralec igralec(String ime, String priimek, LocalDate rojstvo, String licenca, Klub klub) {
        Igralec i = new Igralec();
        i.setIme(ime);
        i.setPriimek(priimek);
        i.setSpol(Spol.ZENSKI);
        i.setDatumRojstva(rojstvo);
        i.setNtzsLicenca(licenca);
        i.setKlub(klub);
        return i;
    }
}
