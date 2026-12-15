/* Izpis zmagovalca iz vrstice skupinske poizvedbe: [.., ime, priimek, ime2,
   priimek2, imeEkipe]. En zapis za vrstico turnirja, kategorijo in zadnje izide -
   sicer bi isti par na eni strani imel dve imeni, na drugi eno. */
package si.turnirko.storitve;

final class ImeZmagovalca {

    private ImeZmagovalca() {}

    /* Zmagovalec dogodka dvojic je PAR - izpisemo obe imeni ("Ana Novak / Eva
       Zajc"), sicer bi polovica zmagovalcev izginila. Pri ekipnem dogodku sta ime
       in priimek prazna in zmagovalec je ekipa. */
    static String izVrstice(Object[] v, int od) {
        if (v[od] == null) {
            return String.valueOf(v[od + 4]);
        }
        String ime = v[od] + " " + v[od + 1];
        return v[od + 2] == null ? ime : ime + " / " + v[od + 2] + " " + v[od + 3];
    }
}
