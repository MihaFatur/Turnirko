/* Kateremu igralcu v sifrantu racun pripada: natancno ujemanje (samodejna
   povezava), zacasna povezava racuna, ki caka na admina, in razlog cakanja.

   ZACASNA POVEZAVA (odlocitev lastnika, 29. 12. 2026): racun, ki ga ni bilo
   mogoce povezati samodejno, se do adminove odlocitve obnasa kot povezan, ce
   je v sifrantu natanko EN igralec, ki bi po imenu, priimku in datumu rojstva
   lahko bil ta oseba. Stanje je status CAKA z izbranim igralcem
   (Uporabnik.jeZacasnoPovezan) - admin ga zato vidi med cakajocimi kot prej.
   Pravice odvzame zavrnitev (RacuniStoritev.zavrni).

   Kdor je ob registraciji pri najdenem zapisu izbral »Ni moj zapis«
   (Uporabnik.isNiMojZapis), zacasne povezave ne dobi: igralca je sam zavrnil.

   Zacasna povezava ni dokaz, zato ne sme nikomur zapreti poti: racun, ki se z
   igralcem poveze natancno ali ga z njim poveze admin, jo izrine (sprosti). */
package si.turnirko.storitve;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;

import si.turnirko.modeli.Igralec;
import si.turnirko.modeli.StatusRacuna;
import si.turnirko.modeli.Uporabnik;
import si.turnirko.modeli.Vloga;
import si.turnirko.repozitoriji.IgralecRepozitorij;
import si.turnirko.repozitoriji.UporabnikRepozitorij;

@Service
public class PovezavaRacunaStoritev {

    /* Ugiban letnik je dolocen po kategoriji, v kateri igralec igra, zato sme
       odstopati; toliko let kot pri samodejnem uvozu (VarneOdlocitve). */
    static final int LET_UGIBANJA = 5;

    private final IgralecRepozitorij igralecRepozitorij;
    private final UporabnikRepozitorij uporabnikRepozitorij;
    private final RacunDnevnikStoritev racunDnevnik;

    public PovezavaRacunaStoritev(IgralecRepozitorij igralecRepozitorij,
                                  UporabnikRepozitorij uporabnikRepozitorij,
                                  RacunDnevnikStoritev racunDnevnik) {
        this.igralecRepozitorij = igralecRepozitorij;
        this.uporabnikRepozitorij = uporabnikRepozitorij;
        this.racunDnevnik = racunDnevnik;
    }

    /* Aktivni igralci, ki se jim ime, priimek (brez sumnikov in velikih crk) in
       TOCEN datum rojstva ujemajo. Igralec, ki mu poznamo le letnik ali je
       datum ugiban, se ne ujame: 1. januar letnika vpise vsak, ki ga pozna ali
       ugane, zato bi bil »dokaz« za prevzem profila prelahek. */
    List<Igralec> natancni(String ime, String priimek, LocalDate rojstvo) {
        if (rojstvo == null) {
            return List.of();
        }
        return igralecRepozitorij.najdiPoDatumihRojstva(List.of(rojstvo)).stream()
                .filter(i -> !i.isArhiviran() && i.imaTocenDatumRojstva())
                .filter(i -> istoIme(i, ime, priimek))
                .toList();
    }

    /* Racun, ki caka na admina, zacasno poveze z edinim moznim igralcem. Vrne
       true, ce je povezava nastala. Poklice se samo ob potrditvi naslova oz.
       soglasju skrbnika, zato je razvezava racunu ne vrne. */
    boolean poveziZacasno(Uporabnik u) {
        if (u.getVloga() != Vloga.IGRALEC || u.getStatus() != StatusRacuna.CAKA || u.getIgralec() != null
                || u.isNiMojZapis() || !u.jeEmailPotrjen() || u.cakaSkrbnika()) {
            return false;
        }
        Optional<Igralec> mozni = edini(mozni(u, igralecRepozitorij.najdiAktivneNeurejene()));
        // tudi zacasna povezava drugega racuna igralca drzi: kdo je pravi, odloci admin
        if (mozni.isEmpty() || uporabnikRepozitorij.existsByIgralecId(mozni.get().getId())) {
            return false;
        }
        u.setIgralec(mozni.get());
        racunDnevnik.zabelezi(u.getId(), "Do potrditve začasno povezan z igralcem " + mozni.get().polnoIme());
        return true;
    }

    /* Igralca pripravi za povezavo z racunom `u`: zacasno povezavo drugega
       racuna konca, potrjene se ne dotakne. Vrne false, ce ima igralec
       potrjen drug racun. */
    boolean sprosti(Long idIgralec, Uporabnik u) {
        Uporabnik drugi = drugiRacun(idIgralec, u);
        if (drugi == null) {
            return true;
        }
        if (!drugi.jeZacasnoPovezan()) {
            return false;
        }
        String ime = drugi.getIgralec().polnoIme();
        drugi.setIgralec(null);
        // UNIQUE id_igralec: igralec mora biti prost, preden ga dobi drug racun
        uporabnikRepozitorij.saveAndFlush(drugi);
        racunDnevnik.zabelezi(drugi.getId(), "Začasna povezava z igralcem " + ime + " končana: povezan je drug račun");
        return true;
    }

    /* Ali ima igralec potrjen racun; zacasna povezava ne steje, ker jo natancna izrine. */
    boolean imaPotrjenRacun(Long idIgralec) {
        return uporabnikRepozitorij.findByIgralecId(idIgralec).map(r -> !r.jeZacasnoPovezan()).orElse(false);
    }

    /* Ali bi igralec po datumu rojstva lahko bil oseba s podanim datumom. Drug
       TOCEN datum to izkljuci, neznan ga ne izkljuci nikoli. */
    static boolean datumDopusca(Igralec i, LocalDate rojstvo) {
        if (i.jeRojstvoNeznano()) {
            return true;
        }
        if (i.isDatumRojstvaUgiban()) {
            return Math.abs(i.getDatumRojstva().getYear() - rojstvo.getYear()) <= LET_UGIBANJA;
        }
        return i.jeZnanSamoLetnik()
                ? i.getDatumRojstva().getYear() == rojstvo.getYear()
                : i.getDatumRojstva().equals(rojstvo);
    }

    /* Zakaj racun igralca caka na admina, z besedami za admina (karton v Dostopih in
       e-posta). Datuma rojstva ne navaja, najvec letnik iz sifranta: besedilo
       gre tudi v posto. aktivni so nearhivirani igralci - seznam cakajocih jih
       nalozi enkrat za vse racune. */
    String razlogCakanja(Uporabnik u, List<Igralec> aktivni) {
        if (u.isNiMojZapis()) {
            return "Ob registraciji je bilo pri najdenem zapisu izbrano »Ni moj zapis«, zato se račun ni povezal sam."
                    + " Morda gre za soimenjaka ali pa igralca v šifrantu še ni.";
        }
        List<Igralec> soimenjaki = soimenjaki(u, aktivni);
        if (soimenjaki.isEmpty()) {
            return "V šifrantu ni igralca z istim imenom in priimkom. Morda je vpisan drugače (tipkarska napaka,"
                    + " drugo ime) ali pa ga v šifrantu še ni.";
        }
        if (u.getPrijavljeniDatumRojstva() == null) {
            return "Ime in priimek sta v šifrantu, račun pa nima datuma rojstva, zato ga ni bilo s čim primerjati.";
        }
        List<Igralec> mozni = mozni(u, aktivni);
        if (mozni.isEmpty()) {
            return "Ime in priimek se ujemata, datum rojstva v šifrantu pa je drug kot ob registraciji. Morda gre za"
                    + " soimenjaka ali za tipkarsko napako.";
        }
        if (mozni.size() > 1) {
            return "V šifrantu je več igralcev z istim imenom in priimkom, ki bi po datumu rojstva lahko bili ta"
                    + " oseba. Izberi pravega.";
        }
        Igralec i = mozni.get(0);
        Uporabnik drugi = drugiRacun(i.getId(), u);
        if (drugi != null) {
            return drugi.jeZacasnoPovezan()
                    ? "Na igralca z istim imenom in priimkom čaka še en račun. Pravega izbereš ti."
                    : "Igralec z istim imenom in priimkom že ima drug račun.";
        }
        if (i.jeRojstvoNeznano()) {
            return "Ime in priimek se ujemata z enim igralcem, njegovega datuma rojstva pa šifrant ne pozna, zato ga ni"
                    + " bilo s čim primerjati.";
        }
        int letnik = i.getDatumRojstva().getYear();
        if (i.isDatumRojstvaUgiban()) {
            return "Ime in priimek se ujemata z enim igralcem, datum rojstva v šifrantu pa je ugiban (letnik "
                    + letnik + "), zato ne dokazuje, da gre za isto osebo.";
        }
        if (i.jeZnanSamoLetnik()) {
            return "Ime, priimek in letnik se ujemajo z enim igralcem. V šifrantu je samo letnik " + letnik
                    + " in ne cel datum rojstva, zato se račun ni povezal sam.";
        }
        // natancno ujemanje brez povezave: racun je admin razvezal
        return "Ime, priimek in datum rojstva se ujemajo z enim igralcem, povezava pa je bila razvezana.";
    }

    String razlogCakanja(Uporabnik u) {
        return razlogCakanja(u, igralecRepozitorij.najdiAktivneNeurejene());
    }

    /* Racun, ki igralca ze ima (potrjeno ali zacasno) in ni `u`; sicer null. */
    private Uporabnik drugiRacun(Long idIgralec, Uporabnik u) {
        return uporabnikRepozitorij.findByIgralecId(idIgralec)
                .filter(r -> !r.getId().equals(u.getId()))
                .orElse(null);
    }

    private static List<Igralec> mozni(Uporabnik u, List<Igralec> aktivni) {
        LocalDate rojstvo = u.getPrijavljeniDatumRojstva();
        if (rojstvo == null) {
            return List.of();
        }
        return soimenjaki(u, aktivni).stream().filter(i -> datumDopusca(i, rojstvo)).toList();
    }

    private static List<Igralec> soimenjaki(Uporabnik u, List<Igralec> aktivni) {
        return aktivni.stream()
                .filter(i -> !i.isAnonimiziran())
                .filter(i -> istoIme(i, u.getPrijavljenoIme(), u.getPrijavljeniPriimek()))
                .toList();
    }

    private static Optional<Igralec> edini(List<Igralec> igralci) {
        return igralci.size() == 1 ? Optional.of(igralci.get(0)) : Optional.empty();
    }

    private static boolean istoIme(Igralec i, String ime, String priimek) {
        return RacuniStoritev.normaliziraj(i.getIme()).equals(RacuniStoritev.normaliziraj(ime))
                && RacuniStoritev.normaliziraj(i.getPriimek()).equals(RacuniStoritev.normaliziraj(priimek));
    }
}
