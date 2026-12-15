/* Turnir - izpis. */
package si.turnirko.dto;

import java.time.LocalDate;

import si.turnirko.modeli.RavenTekmovanja;
import si.turnirko.modeli.StatusTekmovanja;
import si.turnirko.modeli.Turnir;
import si.turnirko.modeli.VirTekmovanja;

public record TurnirDto(
        Long id,
        String ime,
        KrajDto kraj,
        String dvorana,
        LocalDate datumZacetka,
        LocalDate datumKonca,
        StatusTekmovanja status,
        // Dejanski status (entiteta) po katerem vmesnik odloca o urejanju; prikazni je
        // lahko drugacen (zreb pred datumom je "V pripravi", a dejansko ze V_TEKU).
        StatusTekmovanja dejanskiStatus,
        // Datum je mimo, odigranega pa v aplikaciji ni nic: namesto "V pripravi"
        // vmesnik pokaze "Caka na rezultate" (StatusTekmovanja.cakaNaRezultate).
        boolean cakaNaRezultate,
        String opombe,
        // raven tekmovanja doloci tezo tekem v Turnirko ratingu
        RavenTekmovanja raven,
        // Lastnistvo: racun, ki je turnir ustvaril, in klub lastnik. Po njiju
        // vmesnik pokaze urejevalna dejanja le lastniku; streznik je zadnja
        // obramba (LastnistvoStoritev). idLastnik ni obcutljiv podatek.
        Long idLastnik,
        Long idKlubLastnik,
        String klubLastnik,
        // Stevci za pas "Danes v dvorani" in kolofon turnirja. Sodnik med
        // turnirjem isce dvoje: koliko je odigranega in kaj tece prav zdaj -
        // oboje je vsota cez dogodke, zato ju sesteje streznik in ne vmesnik.
        int steviloDogodkov,
        int dogodkovVTeku,
        int dogodkovVPripravi,
        int prijavljenihSkupaj,
        int odigranihTekem,
        int vsehTekem,
        // Kje turnir je in kaj se je nazadnje zgodilo. Vrstica turnirja na
        // domaci strani se bere kot zapisnik ("Ljubljana · 32 igralcev ·
        // cetrtfinale"), zato mora stanje priti s streznika - vmesnik nima
        // tekem pri roki in bi ga sicer moral ugibati.
        String faza,
        String zmagovalec,
        String zadnjiIzid,
        // Vir (V27): uvozen turnir je samo za branje - vmesnik urejanja ne
        // ponudi in pod naslovom pove, od kod so podatki.
        VirTekmovanja vir,
        // Logotip turnirja (V54); prazno, ce ga ni. Javno: glava strani, zreb za tisk.
        SlikaDto logotip
) {

    /* Stevci enega turnirja; PRAZNI so odgovor mutacije, kjer jih se ni. */
    public record Stevci(
            int steviloDogodkov,
            int dogodkovVTeku,
            int dogodkovVPripravi,
            int prijavljenihSkupaj,
            int odigranihTekem,
            int vsehTekem
    ) {
        public static final Stevci PRAZNI = new Stevci(0, 0, 0, 0, 0, 0);
    }

    /* Besedno stanje turnirja. faza je zapolnjena samo pri turnirju V_TEKU
       ("skupine", "cetrtfinale", "3. kolo"), zmagovalec samo pri
       ZAKLJUCEN; zadnjiIzid je zadnja odigrana tekma, kadar koli obstaja. */
    public record Potek(String faza, String zmagovalec, String zadnjiIzid) {
        public static final Potek PRAZEN = new Potek(null, null, null);
    }

    public static TurnirDto iz(Turnir turnir) {
        return iz(turnir, Stevci.PRAZNI, Potek.PRAZEN);
    }

    public static TurnirDto iz(Turnir turnir, Stevci stevci) {
        return iz(turnir, stevci, Potek.PRAZEN);
    }

    public static TurnirDto iz(Turnir turnir, Stevci stevci, Potek potek) {
        return new TurnirDto(
                turnir.getId(),
                turnir.getIme(),
                turnir.getKraj() != null ? KrajDto.iz(turnir.getKraj()) : null,
                turnir.getDvorana(),
                turnir.getDatumZacetka(),
                turnir.getDatumKonca(),
                StatusTekmovanja.zaPrikaz(turnir.getStatus(), turnir.getDatumZacetka()),
                turnir.getStatus(),
                StatusTekmovanja.cakaNaRezultate(turnir.getStatus(), turnir.getDatumZacetka(),
                        turnir.getDatumKonca()),
                turnir.getOpombe(),
                turnir.getRaven(),
                turnir.getUstvaril() != null ? turnir.getUstvaril().getId() : null,
                turnir.getKlubLastnik() != null ? turnir.getKlubLastnik().getId() : null,
                turnir.getKlubLastnik() != null ? turnir.getKlubLastnik().getIme() : null,
                stevci.steviloDogodkov(),
                stevci.dogodkovVTeku(),
                stevci.dogodkovVPripravi(),
                stevci.prijavljenihSkupaj(),
                stevci.odigranihTekem(),
                stevci.vsehTekem(),
                potek.faza(),
                potek.zmagovalec(),
                potek.zadnjiIzid(),
                turnir.getVir(),
                SlikaDto.iz(turnir.getLogotip())
        );
    }
}
