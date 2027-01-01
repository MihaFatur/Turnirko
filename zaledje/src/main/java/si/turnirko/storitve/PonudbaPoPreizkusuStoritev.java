/* Iztek preizkusa Premium (V90, odlocitev lastnika 30. 12. 2026): ko mesec brez placila
   mine, dobi igralec ENO e-posto - kaj je od zdaj zaklenjeno, kaj ostane, in kodo za
   10 % popusta na prvo placilo, ki velja 24 ur.

   Pravila, ki jih ne razbij:
   - Rok je pravi: po 24 urah koda ne velja vec in druge ponudbe ni. Zavajajoca casovna
     omejitev je prepovedana (ZVPot-1), zato se ponudba ne podaljsa in ne ponovi.
   - Ponudba je vezana na vrstico preizkusa, torej na racun; velja, dokler je vrstica
     PREIZKUS (nakup jo prepise v AKTIVNA in ponudbe ni vec). Kode zato ni treba vpisati:
     stran Narocnina jo pokaze, popust pa dobi vsak nakup Premium tega racuna.
   - Popust je Stripov kupon `once`: samo prvo placilo, obnova je po polni ceni. To pise v
     e-posti in na strani.
   - Racun mlajsega od 15 let (naslov skrbnika) e-poste ne dobi: k nakupu otroka ne
     nagovarjamo (isto pravilo kot obvestilo pred koncem, PreizkusPremiumStoritev). Ne
     dobi je niti, kdor Premium ima po drugi poti (druzina) ali igralca nima vec.
   - Preizkus, ki je potekel pred vec kot DNI_ZA_NAZAJ dnevi, ostane brez e-poste. Rok
     prenese izpad streznika, ob uvedbi pa ne razposlje ponudb za davno potekle. */
package si.turnirko.storitve;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import si.turnirko.izjeme.NeveljavenVnosIzjema;
import si.turnirko.modeli.CiklusPlacila;
import si.turnirko.modeli.Narocnina;
import si.turnirko.modeli.Paket;
import si.turnirko.modeli.Uporabnik;
import si.turnirko.posta.PostaStoritev;
import si.turnirko.posta.SporociloIztekaPreizkusa;
import si.turnirko.repozitoriji.NarocninaRepozitorij;

@Service
public class PonudbaPoPreizkusuStoritev {

    private static final Logger dnevnik = LoggerFactory.getLogger(PonudbaPoPreizkusuStoritev.class);

    static final int ODSTOTEK = 10;
    static final Duration VELJAVNOST = Duration.ofHours(24);
    static final int DNI_ZA_NAZAJ = 3;

    static final String POTEKLA =
            "Koda za " + ODSTOTEK + " % popusta ne velja več. Premium lahko kupiš po redni ceni.";

    /* Stripe sejo Checkouta zakljuci najprej po 30 minutah in najpozneje po 24 urah; po
       minuti rezerve na obeh koncih, ker ura streznika in Stripa nista ista. */
    private static final Duration NAJKRAJSA_SEJA = Duration.ofMinutes(31);
    private static final Duration NAJDALJSA_SEJA = Duration.ofHours(24).minusMinutes(1);

    // brez znakov, ki se pri branju zamenjajo (0/O, 1/I)
    private static final String ABECEDA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final int ZNAKOV = 4;
    private static final SecureRandom NAKLJUCJE = new SecureRandom();
    private static final ZoneId SLOVENIJA = ZoneId.of("Europe/Ljubljana");

    /* Popust, ki ga dobi nakup: Stripov kupon in cas, ko se mora seja placila zakljuciti. */
    public record Popust(String kupon, LocalDateTime sejaDo) {}

    private final NarocninaRepozitorij narocnine;
    private final NarocninaStoritev dostop;
    private final CenikStoritev cenik;
    private final PostaStoritev posta;
    private final RacunDnevnikStoritev racunDnevnik;
    private final StripeNarocnine stripe;
    private final Zaklepi zaklepi;
    private final String koren;

    /* Kupon nastane ob prvem placilu s popustom. Pomnilnik zadosca: po ponovnem zagonu
       nastane nov z istim imenom (isto kot PodporaKlubaStoritev). */
    private volatile String kupon;

    public PonudbaPoPreizkusuStoritev(NarocninaRepozitorij narocnine,
                                      NarocninaStoritev dostop,
                                      CenikStoritev cenik,
                                      PostaStoritev posta,
                                      RacunDnevnikStoritev racunDnevnik,
                                      StripeNarocnine stripe,
                                      Zaklepi zaklepi,
                                      @Value("${turnirko.stripe.vrni-na}") String koren) {
        this.narocnine = narocnine;
        this.dostop = dostop;
        this.cenik = cenik;
        this.posta = posta;
        this.racunDnevnik = racunDnevnik;
        this.stripe = stripe;
        this.zaklepi = zaklepi;
        this.koren = koren;
    }

    // ---------- E-posta ob izteku ----------

    /* Vsako uro cez dan: e-posta pride kmalu po izteku, a ne ponoci - 24 ur ponudbe bi
       sicer teklo med spanjem. Transakcija je tu zaradi klica znotraj razreda (glej
       PreizkusPremiumStoritev.dnevniOpomniki). */
    @Transactional
    @Scheduled(cron = "${turnirko.preizkus.iztek-urnik:0 5 8-20 * * *}", zone = "Europe/Ljubljana")
    public void urnoOpravilo() {
        obvestiOIzteku(LocalDateTime.now());
    }

    /* E-posta vsem, ki jim je preizkus ravnokar potekel; vrne stevilo poslanih. */
    @Transactional
    public int obvestiOIzteku(LocalDateTime zdaj) {
        /* Hibernate zapise celo vrstico: ce bi webhook med branjem in zapisom nakup oznacil
           kot AKTIVNA, bi ga ta zapis vrnil na PREIZKUS in placnik bi ostal brez Premium.
           Zato isti zaklep kot PlacilaStoritev.obdelaj, vzet PRED branjem. */
        zaklepi.zakleni(Zaklepi.Vrsta.STRIPE, 0);
        int poslanih = 0;
        for (Narocnina n : narocnine.najdiPotekleBrezObvestila(zdaj.minusDays(DNI_ZA_NAZAJ), zdaj)) {
            n.setIztekObvescenOb(zdaj);
            Uporabnik u = n.getUporabnik();
            if (!prejmePonudbo(u)) {
                continue; // zabelezeno kot obdelano, a brez poste (glej glavo razreda)
            }
            // na minuto, da je rok v e-posti natanko tisti, ki velja
            n.nastaviPonudbo(novaKoda(), zdaj.plus(VELJAVNOST).truncatedTo(ChronoUnit.MINUTES));
            posta.poslji(u.getUporabniskoIme(), SporociloIztekaPreizkusa.sestavi(podatki(u, n)));
            racunDnevnik.zabelezi(u.getId(), "Preizkus Premium potekel: poslana koda " + n.getPonudbaKoda()
                    + " (−" + ODSTOTEK + " % na prvo plačilo, 24 ur)");
            poslanih++;
        }
        if (poslanih > 0) {
            dnevnik.info("Ponudbe po izteku preizkusa Premium: {}.", poslanih);
        }
        return poslanih;
    }

    private boolean prejmePonudbo(Uporabnik u) {
        return u.isAktiven() && u.jePovezanIgralec() && u.jeEmailPotrjen()
                && u.getEmailSkrbnika() == null && !dostop.imaPremium(u);
    }

    private SporociloIztekaPreizkusa.Podatki podatki(Uporabnik u, Narocnina n) {
        // isti pas kot pri nakupu (PlacilaStoritev.pripraviNadgradnjo): cena v posti = cena na Stripu
        boolean starejsi = cenik.stariEnaindvajset(u.getPrijavljeniDatumRojstva());
        return new SporociloIztekaPreizkusa.Podatki(
                UpravljanjeNarocnineStoritev.dan(n.getTrenutnoObdobjeDo()),
                n.getPonudbaKoda(), ODSTOTEK, slovenskiCas(n.getPonudbaVeljaDo()),
                cena(CiklusPlacila.LETNO, starejsi), cena(CiklusPlacila.MESECNO, starejsi),
                koren + "/narocnina");
    }

    private SporociloIztekaPreizkusa.Cena cena(CiklusPlacila ciklus, boolean starejsi) {
        double redna = cenik.cena(Paket.PREMIUM, ciklus, starejsi);
        return new SporociloIztekaPreizkusa.Cena(redna, KodePopustaStoritev.prvoPlacilo(redna, ODSTOTEK) / 100.0);
    }

    // ---------- Nakup s ponudbo ----------

    /* Popust za nakup paketa; prazno, ce ponudbe ni. `prikazanaKoda` je koda, s katero je
       stran pokazala znizano ceno: ce medtem potece, se nakup zavrne z razlago, da nihce
       ne pristane na Stripu s ceno, ki je ni videl. Nakup brez nje (oglas Premium) popust
       vseeno dobi - ponudba je racuna, ne strani. */
    public Optional<Popust> zaNakup(Narocnina n, Paket paket, String prikazanaKoda, LocalDateTime zdaj) {
        boolean velja = paket == Paket.PREMIUM && n != null && n.imaPonudbo(zdaj);
        boolean prikazana = prikazanaKoda != null && !prikazanaKoda.isBlank();
        if (prikazana && !(velja && KodePopustaStoritev.normaliziraj(prikazanaKoda).equals(n.getPonudbaKoda()))) {
            throw new NeveljavenVnosIzjema(POTEKLA);
        }
        return velja
                ? Optional.of(new Popust(stripeKupon(), konecSeje(n.getPonudbaVeljaDo(), zdaj)))
                : Optional.empty();
    }

    /* Odprta seja Checkouta bi popust drzala se 24 ur po odprtju, torej skoraj dvakrat
       dlje od obljubljenega: zapre se z rokom ponudbe, v Stripovih mejah. */
    static LocalDateTime konecSeje(LocalDateTime veljaDo, LocalDateTime zdaj) {
        LocalDateTime najprej = zdaj.plus(NAJKRAJSA_SEJA);
        LocalDateTime najpozneje = zdaj.plus(NAJDALJSA_SEJA);
        return veljaDo.isBefore(najprej) ? najprej : veljaDo.isAfter(najpozneje) ? najpozneje : veljaDo;
    }

    /* Brez @Transactional: klic Stripa ne sme drzati transakcije. */
    private synchronized String stripeKupon() {
        if (kupon == null) {
            kupon = stripe.ustvariKupon("Po preizkusu Premium " + ODSTOTEK + " %", ODSTOTEK);
        }
        return kupon;
    }

    /* Za teste: pozabi shranjeni kupon. */
    void pozabiKupon() {
        kupon = null;
    }

    // ---------- Pomozno ----------

    /* Cas iz baze je v pasu streznika; navzven gre slovenski (kot UpravljanjeNarocnineStoritev.dan). */
    static LocalDateTime slovenskiCas(LocalDateTime cas) {
        return cas.atZone(ZoneId.systemDefault()).withZoneSameInstant(SLOVENIJA).toLocalDateTime();
    }

    private static String novaKoda() {
        StringBuilder koda = new StringBuilder("PREMIUM-");
        for (int i = 0; i < ZNAKOV; i++) {
            koda.append(ABECEDA.charAt(NAKLJUCJE.nextInt(ABECEDA.length())));
        }
        return koda.toString();
    }
}
