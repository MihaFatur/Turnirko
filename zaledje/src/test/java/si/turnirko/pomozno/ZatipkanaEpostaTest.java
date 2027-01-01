/* Primeri so isti kot v vmesnik/src/pomozno/eposta.test.ts: preverbi se morata
   ujemati, sicer vmesnik spusti naslov, ki ga streznik zavrne (ali obratno). */
package si.turnirko.pomozno;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

class ZatipkanaEpostaTest {

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
            "gmail.con|gmail.com", "gmail.co|gmail.com", "gmail.cm|gmail.com", "gmail.om|gmail.com",
            "gmail.c|gmail.com", "gmail.cmo|gmail.com", "gmail.comm|gmail.com", "gmail.si|gmail.com",
            "gmail.net|gmail.com", "gmail|gmail.com", "gmail.|gmail.com", "gmail,com|gmail.com",
            "gmail..com|gmail.com", "gmailcom|gmail.com", "gmial.com|gmail.com", "gamil.com|gmail.com",
            "gmai.com|gmail.com", "gmaill.com|gmail.com", "gnail.com|gmail.com", "gmial.con|gmail.com",
            "gmaill.co|gmail.com", "hotmail.con|hotmail.com", "hotmail.co|hotmail.com",
            "hotmai.com|hotmail.com", "outlok.com|outlook.com", "yahoo.co|yahoo.com",
            "iclud.com|icloud.com", "siol.ner|siol.net", "siol.ne|siol.net", "siol|siol.net",
            "telemah.net|telemach.net", "ntk-zalec.sii|ntk-zalec.si", "podjetje.con|podjetje.com" })
    void zatipkanaDomenaDobiPredlog(String vpisana, String prava) {
        assertEquals(prava, ZatipkanaEposta.predlog(vpisana));
        assertTrue(ZatipkanaEposta.napaka("Ime.Priimek@" + vpisana, "e-pošti").orElseThrow()
                .contains("»" + prava + "«"));
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "gmail.com", "GMAIL.com", "googlemail.com", "hotmail.com", "hotmail.co.uk", "outlook.com",
            "outlook.si", "yahoo.com", "yahoo.si", "yahoo.co.uk", "icloud.com", "me.com", "live.com",
            "mail.com", "email.com", "ymail.com", "gmx.net", "proton.me", "protonmail.ch",
            "siol.net", "siol.com", "siol.si", "t-2.net", "t-2.si", "telemach.net", "telemach.si",
            "amis.net", "volja.net", "triera.net", "arnes.si", "guest.arnes.si", "student.um.si",
            "ntk-zalec.si", "podjetje.co", "test.si" })
    void pravaDomenaGreSkozi(String domena) {
        assertTrue(ZatipkanaEposta.napaka("ime@" + domena, "e-pošti").isEmpty());
    }

    @ParameterizedTest
    @ValueSource(strings = { "ime@podjetje", "ime@podjetje.", "ime@podjetje.s", "ime@", "" })
    void naslovBrezKoncnicePopolnegaPredlogaNima(String email) {
        assertTrue(ZatipkanaEposta.napaka(email, "e-pošti").orElseThrow().contains("ni popoln"));
    }

    @Test
    void presledekInVelikeCrkeNeMotijo() {
        assertTrue(ZatipkanaEposta.napaka("  Ime@Gmail.Com ", "e-pošti").isEmpty());
        assertTrue(ZatipkanaEposta.napaka(" Ime@Gmail.Con ", "e-pošti skrbnika").orElseThrow()
                .startsWith("V e-pošti skrbnika je tipkarska napaka"));
    }
}
