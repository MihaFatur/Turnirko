/* Registracija osebe (igralca, navijaca ali organizatorja). Ime, priimek in klub
   sluzijo administratorju pri potrjevanju (igralca poveze z zapisom v
   sifrantu, organizatorju potrdi klub); e-posta je hkrati prijavno ime in jo
   je treba potrditi s kodo. Datum rojstva (samo igralec) je podlaga za
   samodejno povezavo z zapisom v sifrantu in za pravilo o skrbniku; javno
   nikoli ne gre ven. */
package si.turnirko.dto;

import java.time.LocalDate;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RegistracijaVnos(
        @NotBlank(message = "ime je obvezno")
        @Size(max = 60, message = "ime je predolgo") String ime,

        @NotBlank(message = "priimek je obvezen")
        @Size(max = 60, message = "priimek je predolg") String priimek,

        /* Neobvezen - igralec morda ni v klubu, organizator navede zeleni klub. */
        Long idKlub,

        @NotBlank(message = "e-posta je obvezna")
        @Email(message = "e-posta ni veljavna")
        @Size(max = 120, message = "e-posta je predolga") String email,

        @NotBlank(message = "geslo je obvezno")
        @Size(min = 8, max = 100, message = "geslo mora imeti vsaj 8 znakov") String geslo,

        /* true = registracija organizatorja (klub/oseba, ki bo vodila
           tekmovanja); privzeto (null/false) je registracija igralca. */
        Boolean organizator,

        /* Obvezen pri igralcu (preveri storitev, ker organizator ga ne navaja). */
        LocalDate datumRojstva,

        /* Obvezna pri mlajsih od 15 let: naslov starsa oz. skrbnika, ki dobi
           svojo kodo. */
        @Size(max = 120, message = "e-posta skrbnika je predolga") String emailSkrbnika,

        /* Neobvezna koda popusta (V53, KodePopustaStoritev): ugodnost, ki jo je
           nastavil admin. Kaj prinese in na kateri poti velja, doloca koda sama. */
        @Size(max = 40, message = "koda popusta je predolga") String kodaPopusta,

        /* true = registracija navijaca (oseba, ki ne igra; V55). Datum rojstva je
           obvezen kot pri igralcu - po njem velja pravilo o skrbniku -, z zapisom
           med igralci pa se ne primerja. Izkljucuje se z `organizator`. */
        Boolean navijac,

        /* true = oseba je v registraciji pri najdenem zapisu izbrala »Ni moj zapis«
           (V88): racuna ne povezemo sami, odloci admin. Velja samo za igralca. */
        Boolean niMojZapis,

        /* Neobvezno: registracija z napacnim naslovom, ki jo ta zamenja. */
        @Valid PrejsnjaRegistracija prejsnja
) {

    /* Registracija, ki ne popravlja prejsnje. */
    public RegistracijaVnos(String ime, String priimek, Long idKlub, String email, String geslo,
                            Boolean organizator, LocalDate datumRojstva, String emailSkrbnika,
                            String kodaPopusta, Boolean navijac, Boolean niMojZapis) {
        this(ime, priimek, idKlub, email, geslo, organizator, datumRojstva, emailSkrbnika, kodaPopusta, navijac,
                niMojZapis, null);
    }

    /* Registracija brez odlocitve o najdenem zapisu. */
    public RegistracijaVnos(String ime, String priimek, Long idKlub, String email, String geslo,
                            Boolean organizator, LocalDate datumRojstva, String emailSkrbnika,
                            String kodaPopusta, Boolean navijac) {
        this(ime, priimek, idKlub, email, geslo, organizator, datumRojstva, emailSkrbnika, kodaPopusta, navijac,
                null);
    }

    /* Registracija brez kode popusta. */
    public RegistracijaVnos(String ime, String priimek, Long idKlub, String email, String geslo,
                            Boolean organizator, LocalDate datumRojstva, String emailSkrbnika) {
        this(ime, priimek, idKlub, email, geslo, organizator, datumRojstva, emailSkrbnika, null, null);
    }

    /* Registracija igralca ali organizatorja s kodo popusta. */
    public RegistracijaVnos(String ime, String priimek, Long idKlub, String email, String geslo,
                            Boolean organizator, LocalDate datumRojstva, String emailSkrbnika,
                            String kodaPopusta) {
        this(ime, priimek, idKlub, email, geslo, organizator, datumRojstva, emailSkrbnika, kodaPopusta, null);
    }

    public boolean jeOrganizator() {
        return Boolean.TRUE.equals(organizator);
    }

    public boolean jeNavijac() {
        return Boolean.TRUE.equals(navijac);
    }

    public boolean jeZapisZavrnjen() {
        return Boolean.TRUE.equals(niMojZapis);
    }
}
