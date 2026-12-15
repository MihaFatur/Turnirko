/* Dogodek - izpis. */
package si.turnirko.dto;

import java.time.LocalDate;
import java.util.List;

import si.turnirko.modeli.Disciplina;
import si.turnirko.modeli.Dogodek;
import si.turnirko.modeli.FormatSrecanja;
import si.turnirko.modeli.SistemTekmovanja;
import si.turnirko.modeli.SpolKategorija;
import si.turnirko.modeli.StatusTekmovanja;
import si.turnirko.modeli.VirTekmovanja;

public record DogodekDto(
        Long id,
        Long idTurnir,
        String ime,
        Disciplina disciplina,
        SpolKategorija spolKategorija,
        String starostnaKategorija,
        SistemTekmovanja sistemTekmovanja,
        int privzetoSteviloNizov,
        /* Nastavitvi skupinskega dela; prazni pri drugih sistemih. */
        Integer steviloSkupin,
        Integer velikostSkupine,
        Double prijavnina,
        LocalDate rokPrijave,
        StatusTekmovanja status,
        /* Stanje, po katerem streznik odloca (zreb, prijave, tekme). Od statusa se razlikuje
           samo pred datumom turnirja, ko je zreb ze narejen: gledalec vidi "V pripravi",
           vmesnik pa mora vedeti, da so prijave zaprte in da je zreb se popravljiv. */
        StatusTekmovanja dejanskiStatus,
        /* Stevci za vrstico dogodka: koliko ljudi igra in koliko je odigranega.
           Palica napredka je edino, kar loci dogodek z 12 igralci od dogodka
           s 100, zato stojita oba podatka ze v seznamu dogodkov. */
        int steviloPrijav,
        int odigranihTekem,
        int vsehTekem,
        /* Ekipni dogodek: format srecanja in prag zmag; prazna pri drugih. */
        FormatSrecanja formatSrecanja,
        Integer zmagZaSrecanje,
        boolean tekmaZaTretjeMesto,
        /* Vir turnirja (V27): uvozen dogodek je samo za branje. */
        VirTekmovanja vir,
        /* Sistem SV_REGIJA: stevilo nivojev in rocna razdelitev po nivojih, kot ju je
           vpisal organizator (prazno = samodejno); drugod prazno. */
        Integer steviloNivojev,
        List<Integer> velikostiNivojev,
        /* Sistem SV_REGIJA: izlocilni zrebi po nivojih (Skupinah), kot jih je vpisal
           organizator - stevilo zrebov in velikost mreze ravni; null = samodejno. */
        List<Integer> steviloZrebov,
        List<Integer> velikostZrebov,
        /* Vrstni red kol skupin, ki ga je organizator nastavil na strani Mize (V80); prazno =
           1, 2, 3 ... Listki za tisk po kolih gredo po njem kot predlog tekem. */
        List<Integer> vrstniRedKol,
        /* Zmagovalec zakljucenega dogodka (igralec, par ali ekipa) za vrstico
           kategorije na strani turnirja; prazno drugod in dokler se igra. */
        String zmagovalec
) {

    /* Brez stevcev - za odgovor ob nastanku dogodka, ko jih se ni. */
    public static DogodekDto iz(Dogodek dogodek) {
        return iz(dogodek, 0, 0, 0);
    }

    public static DogodekDto iz(Dogodek dogodek, int steviloPrijav, int odigranihTekem, int vsehTekem) {
        return iz(dogodek, steviloPrijav, odigranihTekem, vsehTekem, null);
    }

    public static DogodekDto iz(Dogodek dogodek, int steviloPrijav, int odigranihTekem, int vsehTekem,
                                String zmagovalec) {
        return new DogodekDto(
                dogodek.getId(),
                dogodek.getTurnir().getId(),
                dogodek.getIme(),
                dogodek.getDisciplina(),
                dogodek.getSpolKategorija(),
                dogodek.getStarostnaKategorija(),
                dogodek.getSistemTekmovanja(),
                dogodek.getPrivzetoSteviloNizov(),
                dogodek.getSteviloSkupin(),
                dogodek.getVelikostSkupine(),
                dogodek.getPrijavnina(),
                dogodek.getRokPrijave(),
                StatusTekmovanja.zaPrikaz(dogodek.getStatus(), dogodek.getTurnir().getDatumZacetka()),
                dogodek.getStatus(),
                steviloPrijav,
                odigranihTekem,
                vsehTekem,
                dogodek.getFormatSrecanja(),
                dogodek.getZmagZaSrecanje(),
                dogodek.isTekmaZaTretjeMesto(),
                dogodek.getTurnir().getVir(),
                dogodek.getSteviloNivojev(),
                dogodek.velikostiNivojevSeznam(),
                dogodek.steviloZrebovSeznam(),
                dogodek.velikostZrebovSeznam(),
                dogodek.getVrstniRedKol(),
                zmagovalec
        );
    }
}
