/* Odlocitve o istovetnosti, ki jih samodejni uvoz sme sprejeti brez admina.

   IdentitetaStupe pri strogem nacinu vprasa ob vsakem dvomu. Vecina vprasanj ima
   en sam mozen odgovor: v registru je igralec z ISTIM imenom in ISTO licenco,
   le njegov datum rojstva manjka (1. 1. 1900) ali je ugiban (V64). Tak odgovor
   tu nastane sam, vse ostalo ostane adminu.

   Pravilo je namenoma ozko - dva razlicna podatka morata kazati na istega igralca
   in noben ne sme kazati drugam:
     1. ime in licenca (datum rojstva se ujema, ni znan ali je ugiban),
     2. ime in datum rojstva, kadar je soimenjak en sam in licenci nista razlicni,
     3. ime in KLUB, kadar je soimenjak en sam, register pa njegovega datuma rojstva
        ne pozna ali ga je ugibal. To so igralci, ki so v register prisli z regijskih
        turnirjev (vir tam pove samo ime in klub); ugiban letnik sme odstopati najvec
        LET_UGIBANJA, da oce in sin z istim imenom ostaneta vprasanje.
   Samo ime ni nikoli dovolj: soimenjaki obstajajo (oce in sin, dvojniki uvoza),
   zlepljeni osebi pa se locita tezje kot podvojeni.

   Oseba, ki bi lahko bila anonimizirana (V83), je vedno odlocitev admina. */
package si.turnirko.uvoz.stupa;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Component;

import si.turnirko.modeli.Igralec;
import si.turnirko.modeli.ZunanjaPovezava;
import si.turnirko.pomozno.OdtisOsebe;
import si.turnirko.repozitoriji.IgralecRepozitorij;
import si.turnirko.repozitoriji.ZunanjaPovezavaRepozitorij;
import si.turnirko.storitve.AnonimizacijaIgralcevStoritev;

@Component
class VarneOdlocitve {

    /* Datum, s katerim je v registru zapisan igralec brez znanega rojstva. */
    static final LocalDate NEZNANO_ROJSTVO = LocalDate.of(1900, 1, 1);
    private static final int LET_UGIBANJA = 5;

    private final IgralecRepozitorij igralci;
    private final AnonimizacijaIgralcevStoritev anonimizacije;
    private final ZunanjaPovezavaRepozitorij povezave;

    VarneOdlocitve(IgralecRepozitorij igralci, AnonimizacijaIgralcevStoritev anonimizacije,
                   ZunanjaPovezavaRepozitorij povezave) {
        this.igralci = igralci;
        this.anonimizacije = anonimizacije;
        this.povezave = povezave;
    }

    /* Igralec registra, ki mu oseba zanesljivo pripada; prazno pomeni, da odloci admin. */
    Optional<Igralec> igralec(IdentitetaStupe.Oseba o) {
        if (mozneAnonimizacije(o)) {
            return Optional.empty();
        }
        Long idKluba = o.klub() == null || o.klub().id() == 0 ? null
                : PovezaveStupe.lokalni(povezave, ZunanjaPovezava.Vrsta.KLUB, o.klub().id()).orElse(null);
        return izberi(o, idKluba, igralci.najdiVseSKlubom());
    }

    /* Ali se oseba ujema s kom, ki je zahteval anonimizacijo (tudi samo po imenu). */
    boolean mozneAnonimizacije(IdentitetaStupe.Oseba o) {
        return o.polnoIme() != null
                && (anonimizacije.zanesljivZadetek(o.polnoIme(), o.rojstvo(), o.licenca()).isPresent()
                || anonimizacije.zadetekPoImenu(o.polnoIme()).isPresent());
    }

    /* idKluba: klub osebe v Turnirku po povezavi z virom; null, ce povezave ni. */
    static Optional<Igralec> izberi(IdentitetaStupe.Oseba o, Long idKluba, List<Igralec> register) {
        if (IdentitetaStupe.besed(o.polnoIme()) < 2) {
            return Optional.empty();
        }
        String kljuc = OdtisOsebe.kljucImena(o.polnoIme());
        List<Igralec> soimenjaki = register.stream()
                .filter(i -> !i.isAnonimiziran() && OdtisOsebe.kljucImena(i.polnoIme()).equals(kljuc))
                .filter(i -> o.spol() == null || o.spol() == i.getSpol())
                .toList();

        if (o.licenca() != null) {
            Optional<Igralec> poLicenci = register.stream()
                    .filter(i -> o.licenca().equals(i.getNtzsLicenca())).findFirst();
            if (poLicenci.isPresent()) {
                Igralec i = poLicenci.get();
                return soimenjaki.contains(i) && (o.rojstvo() == null || rojstvoNeNasprotuje(i, o.rojstvo()))
                        ? poLicenci : Optional.empty();
            }
        }
        if (soimenjaki.size() != 1 || o.rojstvo() == null || !licenciNistaRazlicni(soimenjaki.get(0), o)) {
            return Optional.empty();
        }
        Igralec edini = soimenjaki.get(0);
        boolean istaOseba = jeRojstvoNegotovo(edini)
                ? istiKlub(edini, o, idKluba) && letnikJeMozen(edini, o.rojstvo())
                : IdentitetaStupe.datumSeUjema(edini.getDatumRojstva(), o.rojstvo());
        return istaOseba ? Optional.of(edini) : Optional.empty();
    }

    private static boolean istiKlub(Igralec i, IdentitetaStupe.Oseba o, Long idKluba) {
        if (i.getKlub() == null || o.klub() == null) {
            return false;
        }
        return idKluba != null ? idKluba.equals(i.getKlub().getId())
                : IdentitetaStupe.poenostavljenoImeKluba(o.klub().ime())
                        .equals(IdentitetaStupe.poenostavljenoImeKluba(i.getKlub().getIme()));
    }

    private static boolean letnikJeMozen(Igralec i, LocalDate rojstvo) {
        return i.getDatumRojstva() == null || NEZNANO_ROJSTVO.equals(i.getDatumRojstva())
                || Math.abs(i.getDatumRojstva().getYear() - rojstvo.getYear()) <= LET_UGIBANJA;
    }

    static boolean licenciNistaRazlicni(Igralec i, IdentitetaStupe.Oseba o) {
        return i.getNtzsLicenca() == null || o.licenca() == null || i.getNtzsLicenca().equals(o.licenca());
    }

    static boolean rojstvoNeNasprotuje(Igralec i, LocalDate rojstvo) {
        return jeRojstvoNegotovo(i) || IdentitetaStupe.datumSeUjema(i.getDatumRojstva(), rojstvo);
    }

    /* Datum rojstva v registru ni podatek o osebi: neznan ali ugiban. */
    static boolean jeRojstvoNegotovo(Igralec i) {
        return i.getDatumRojstva() == null || NEZNANO_ROJSTVO.equals(i.getDatumRojstva())
                || i.isDatumRojstvaUgiban();
    }
}
