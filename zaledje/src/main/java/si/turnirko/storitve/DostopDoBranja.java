/* Kdo sme brati sodniske listke in ligaske zapisnike s fotografije.

   Branje je v preizkusu: dokler je turnirko.branje-listkov.samo-admin vklopljen,
   ga ima administrator in organizator, ki mu ga je administrator vklopil v
   kartoteki racuna (uporabnik.branje_listkov, V89). Ko se samo-admin izklopi, ga
   imajo vsi potrjeni organizatorji in stikalo na racunu ne spremeni nicesar vec.

   Pravilo zivi tu in ne v posamezni storitvi, ker ga potrebujeta branje listkov
   (BranjeListkovStoritev) in branje zapisnikov (BranjeZapisnikovStoritev): dve
   kopiji bi se scasoma razsli. Tu je samo odgovor, ali racun sme brati; cigav je
   turnir ali srecanje, preverita storitvi posebej (LastnistvoStoritev).

   Dve poti stojita zunaj pravila. Vadnica stevk, meritve in mreze ostanejo samo
   administratorjeve, tudi ko racun branje ima (VarnostneNastavitve). Sodnik, ki
   slika listek s svojim telefonom, prijave nima: pot mu odpre stikalo turnirja
   »Sodniki slikajo listke«, ki ga sme vklopiti samo, kdor sme brati. Zato izklop
   na racunu ugasne tudi to stikalo (ugasniSodnike). */
package si.turnirko.storitve;

import java.util.ArrayList;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import si.turnirko.dto.StanjeBranjaListkovDto;
import si.turnirko.modeli.Turnir;
import si.turnirko.modeli.Uporabnik;
import si.turnirko.modeli.Vloga;
import si.turnirko.repozitoriji.TurnirRepozitorij;
import si.turnirko.repozitoriji.UporabnikRepozitorij;

@Service
public class DostopDoBranja {

    private final LastnistvoStoritev lastnistvo;
    private final UporabnikRepozitorij uporabnikRepozitorij;
    private final TurnirRepozitorij turnirRepozitorij;
    private boolean samoAdmin;

    public DostopDoBranja(LastnistvoStoritev lastnistvo, UporabnikRepozitorij uporabnikRepozitorij,
                          TurnirRepozitorij turnirRepozitorij,
                          @Value("${turnirko.branje-listkov.samo-admin:true}") boolean samoAdmin) {
        this.lastnistvo = lastnistvo;
        this.uporabnikRepozitorij = uporabnikRepozitorij;
        this.turnirRepozitorij = turnirRepozitorij;
        this.samoAdmin = samoAdmin;
    }

    /* Samo za teste: branje, odprto vsem organizatorjem, brez lastnega konteksta Springa. */
    void nastaviSamoAdmin(boolean samoAdmin) {
        this.samoAdmin = samoAdmin;
    }

    /* Ali sme prijavljeni brati in, kadar ne, zakaj. kaj: predmet branja v
       rodilniku (»listkov«, »zapisnikov«), ker razlog vidi organizator. */
    StanjeBranjaListkovDto stanje(String kaj, boolean bralnikNastavljen) {
        Uporabnik jaz = lastnistvo.trenutni();
        if (jaz == null) {
            return new StanjeBranjaListkovDto(false, "Za branje " + kaj + " se prijavi.");
        }
        if (jaz.getVloga() != Vloga.ADMIN && !jaz.jePotrjenOrganizator()) {
            return new StanjeBranjaListkovDto(false, "Branje " + kaj + " je namenjeno organizatorjem.");
        }
        if (!bralnikNastavljen) {
            return new StanjeBranjaListkovDto(false, "Branje " + kaj + " na tem strežniku ni nastavljeno.");
        }
        if (!ima(jaz)) {
            // drzi tudi po izklopu sredi turnirja, zato »ni« in ne »še ni«
            return new StanjeBranjaListkovDto(false, "Branje " + kaj + " je v preizkusu in za tvoj račun ni"
                    + " vklopljeno. Če ga želiš uporabljati, piši na info@turnirko-nt.si.");
        }
        return new StanjeBranjaListkovDto(true, null);
    }

    private boolean ima(Uporabnik u) {
        return u.getVloga() == Vloga.ADMIN || (u.jePotrjenOrganizator() && (!samoAdmin || u.isBranjeListkov()));
    }

    /* Klic po izklopu branja na racunu: »Sodniki slikajo listke« ugasne na
       nezakljucenih turnirjih racuna, ki jih zdaj ne bere noben organizator vec.
       Sodniki bi sicer brez prijave posiljali naprej (pri stopnji »velja takoj«
       kar izide), organizator pa tega ne bi videl in ne mogel ustaviti. Tako
       sodnik ob posiljanju in ob potrditvi izve, naj listek odda na pultu.

       Slikanja, ki ga je administrator vklopil pri organizatorju brez branja, klic
       ne doseze: tak racun branja nima, zato ga tudi ne more izgubiti.

       Vrne imena teh turnirjev (za dnevnik racuna). Tece v klicateljevi transakciji. */
    List<String> ugasniSodnike(Uporabnik racun) {
        if (ima(racun)) {
            return List.of(); // samo-admin je izklopljen: racun bere naprej
        }
        List<Uporabnik> bralci = uporabnikRepozitorij.najdiAktivneOrganizatorje().stream().filter(this::ima).toList();
        List<String> ugasnjeni = new ArrayList<>();
        for (Turnir turnir : turnirRepozitorij.najdiKjerSodnikiSlikajo()) {
            if (lastnistvo.smeOrganizator(racun, turnir)
                    && bralci.stream().noneMatch(b -> lastnistvo.smeOrganizator(b, turnir))) {
                turnir.setSodnikiListki(null);
                ugasnjeni.add(turnir.getIme());
            }
        }
        return ugasnjeni;
    }
}
