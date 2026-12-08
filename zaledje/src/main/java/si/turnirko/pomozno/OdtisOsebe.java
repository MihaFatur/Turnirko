/* Odtisi osebe: kljuci, po katerih se anonimiziran igralec prepozna, ko ga
   uvoz ali vpis prinese znova (V83, AnonimizacijaIgralcevStoritev).

   V bazi so samo zgostitve SHA-256 kljucev - izvirnega imena, letnika in
   licence anonimiziranega igralca ni nikjer vec. Dve vrsti kljucev:

   - ZANESLJIVA: ime z letnikom in licenca NTZS z letnikom. Ujemanje usmeri
     nov zapis na anonimiziranega brez vprasanj. Licenca sama ni kljuc osebe
     (v Stupi si dve licenci delita po dve osebi), z letnikom pa skoraj.
   - IME BREZ LETNIKA: samo predlog. Sinhronizacija s Stupo iz njega naredi
     odlocitev admina (soimenjaka ne zlepi sama), za vpis organizatorja pa se
     ne uporablja.

   Ime se primerja kot pri istovetnosti uvoza: brez sumnikov, velikih crk,
   locil in vrstnega reda besed (»Gregoric Erazem« = »Erazem Gregorič«).
   Letnik 1900 je »datum ni znan« (DvojnikiIgralcevStoritev.NEZNAN_DATUM) in
   zanesljivega kljuca ne da. */
package si.turnirko.pomozno;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.text.Normalizer;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;

public final class OdtisOsebe {

    /* Letnik, ki pomeni »datum rojstva ni znan«. */
    private static final int NEZNAN_LETNIK = 1900;

    private OdtisOsebe() {}

    /* Zgostitve zanesljivih kljucev osebe (lahko prazno). */
    public static List<String> zanesljivi(String polnoIme, LocalDate rojstvo, String licenca) {
        List<String> kljuci = new ArrayList<>();
        if (rojstvo == null || rojstvo.getYear() == NEZNAN_LETNIK) {
            return kljuci;
        }
        String ime = polnoIme == null ? "" : kljucImena(polnoIme);
        if (!ime.isEmpty()) {
            kljuci.add(zgosti("ime|" + ime + "|" + rojstvo.getYear()));
        }
        String l = licenca == null ? "" : licenca.trim().toUpperCase(Locale.ROOT);
        if (!l.isEmpty()) {
            kljuci.add(zgosti("licenca|" + l + "|" + rojstvo.getYear()));
        }
        return kljuci;
    }

    /* Zgostitev imena brez letnika; null, ce imena ni. */
    public static String poImenu(String polnoIme) {
        String ime = polnoIme == null ? "" : kljucImena(polnoIme);
        return ime.isEmpty() ? null : zgosti("ime|" + ime);
    }

    /* Ime kot neurejen nabor besed brez sumnikov: "Brezovnik Aljaz" in
       "Aljaz Brezovnik" sta isto ime (isto pravilo uporablja IdentitetaStupe). */
    public static String kljucImena(String polno) {
        String[] besede = Normalizer.normalize(polno.toLowerCase(Locale.ROOT), Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .replace("đ", "d")
                .split("[^a-z]+");
        return String.join(" ", Arrays.stream(besede).filter(b -> !b.isEmpty()).sorted().toList());
    }

    private static String zgosti(String kljuc) {
        try {
            MessageDigest sha = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(sha.digest(kljuc.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 ni na voljo", e);
        }
    }
}
