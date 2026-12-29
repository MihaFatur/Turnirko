/* Obvestilo administratorju, da racun caka na njegovo potrditev.

   Racun caka na admina, ko je lastnik naslova vpisal kodo (in skrbnik
   soglasje, ce je potrebno) in - pri igralcu - samodejna povezava z igralcem
   ni uspela (RegistracijaStoritev); organizatorja potrdi vedno admin. Takrat
   racun steje tudi nabiralnik v Dostopih (steviloCakajocihNaAdmina). Do
   takrat je racun samo rezervacija naslova in admina ne zadeva, zato obvestila
   ni ze ob registraciji.

   Naslov prejemnika je nastavitev streznika (turnirko.posta.admin); prazna
   pomeni, da obvestil ni. Pot ne sme nikoli ovirati registracije: posiljanje
   gre po potrditvi transakcije (PostaStoritev) in neuspeh posiljatelja se
   le zapise v dnevnik. */
package si.turnirko.storitve;

import java.time.LocalDate;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import si.turnirko.modeli.CiklusPlacila;
import si.turnirko.modeli.Narocnina;
import si.turnirko.modeli.Paket;
import si.turnirko.modeli.StatusNarocnine;
import si.turnirko.modeli.Uporabnik;
import si.turnirko.modeli.Vloga;
import si.turnirko.posta.PostaStoritev;
import si.turnirko.posta.SporociloAdminu;
import si.turnirko.posta.SporociloOPlacilu;
import si.turnirko.repozitoriji.NarocninaRepozitorij;

@Service
public class ObvestiloAdminuStoritev {

    /* Zakaj organizator caka; pri igralcu razlog pove PovezavaRacunaStoritev
       (isto besedilo kot v kartonu zahteve v Dostopih). */
    static final String RAZLOG_ORGANIZATOR = "Organizatorja vedno potrdi admin: s potrditvijo račun dobi pravico"
            + " ustvarjati tekmovanja, po želji tudi pripadnost klubu.";

    private final PostaStoritev posta;
    private final NarocninaRepozitorij narocninaRepozitorij;
    private final String prejemnik;
    private final String koren;

    public ObvestiloAdminuStoritev(PostaStoritev posta,
                                   NarocninaRepozitorij narocninaRepozitorij,
                                   @Value("${turnirko.posta.admin:}") String prejemnik,
                                   @Value("${turnirko.stripe.vrni-na}") String koren) {
        this.posta = posta;
        this.narocninaRepozitorij = narocninaRepozitorij;
        this.prejemnik = prejemnik == null ? "" : prejemnik.trim();
        this.koren = koren;
    }

    /* Paket se bere iz narocnine racuna: placljiv paket (Premium igralca,
       Basic/Plus/Pro organizatorja) racun ustvari sele webhook po placilu,
       torej je vrstica ob potrditvi naslova ze tam; brez nje racun nima
       placanega paketa. */
    public void zahtevaCaka(Uporabnik u, String razlog) {
        if (prejemnik.isEmpty()) {
            return;
        }
        Optional<Narocnina> narocnina = narocninaRepozitorij.findByUporabnikId(u.getId())
                .filter(n -> n.getPaket() != Paket.BREZPLACNO && n.getStatus() == StatusNarocnine.AKTIVNA);
        posta.poslji(prejemnik, SporociloAdminu.sestavi(new SporociloAdminu.Zahteva(
                u.getVloga() == Vloga.ORGANIZATOR,
                u.getPrijavljenoIme() + " " + u.getPrijavljeniPriimek(),
                u.getUporabniskoIme(),
                u.getKlubZelja() == null ? null : u.getKlubZelja().getIme(),
                narocnina.map(n -> n.getPaket().kratekNaziv()).orElse(null),
                narocnina.map(n -> n.getCiklus() == CiklusPlacila.LETNO ? "letno" : "mesečno").orElse(null),
                narocnina.map(Narocnina::getCenaObSklenitvi).orElse(null),
                u.getEmailSkrbnika() != null,
                razlog,
                u.jeZacasnoPovezan() ? u.getIgralec().polnoIme() : null,
                u.getUstvarjenOb() == null ? LocalDate.now() : u.getUstvarjenOb().toLocalDate(),
                koren + "/racuni")));
    }

    /* Stripe je placilo potrdil, v aplikaciji pa iz njega ni nastalo nic
       (PlacilaStoritev). Vrne false, ce naslov admina ni nastavljen: klicalec
       takrat ve, da je edina sled njegov zapis v dnevniku. */
    public boolean placiloBrezRacuna(SporociloOPlacilu.Placilo placilo) {
        if (prejemnik.isEmpty()) {
            return false;
        }
        posta.poslji(prejemnik, SporociloOPlacilu.sestavi(placilo));
        return true;
    }
}
