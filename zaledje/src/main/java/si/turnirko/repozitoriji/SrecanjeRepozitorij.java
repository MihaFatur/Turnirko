/* Dostop do srecanj. Obe ekipi in njuna kluba se nalozijo vnaprej, ker jih
   bere DTO (prikazana imena) izven transakcije. Vez na klub je LEVA: prosta
   ekipa kluba nima in notranji stik bi celotno srecanje izpustil iz
   razporeda - glej ProstaEkipaTest.prostaInKlubskaEkipaVIstiLigi.

   Srecanje pripada ligi ALI ekipni tekmi turnirja (V28). Poizvedbe po ligi
   ekipne tekme turnirjev izpustijo same; kjer srecanje ni izbrano po ligi, se
   liga in tekma nalozita LEVO. Srecanja koncnice (serija) so srecanja lige,
   a ne rednega dela - kola, termini po kolih in lestvica jih izpustijo. */
package si.turnirko.repozitoriji;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import si.turnirko.modeli.Srecanje;

public interface SrecanjeRepozitorij extends JpaRepository<Srecanje, Long> {

    /* Vsa srecanja lige - redni del in koncnica - s serijo koncnice.

       V kolu po zacetku in sele nato po id: pri ligi z urami srecanj (V31) je
       kolo vecer z vec urami in organizator jih sme srecanjem zamenjati -
       razpored in "naslednje srecanje" morata slediti uri, ne vrstnemu redu
       zapisa. Srecanje brez termina je v kolu prvo (NULLS FIRST): tako ga je
       uredil SQLite, PostgreSQL pa bi ga brez tega postavil na konec. */
    @Query("""
            SELECT s FROM Srecanje s
            JOIN FETCH s.ekipaDomaci ed LEFT JOIN FETCH ed.klub
            JOIN FETCH s.ekipaGost eg LEFT JOIN FETCH eg.klub
            LEFT JOIN FETCH s.serija
            WHERE s.liga.id = :idLiga
            ORDER BY s.kolo, s.predvidenZacetek NULLS FIRST, s.id
            """)
    List<Srecanje> najdiZaLigo(Long idLiga);

    /* Srecanja rednega dela lige (brez koncnice), urejena kot najdiZaLigo. */
    @Query("""
            SELECT s FROM Srecanje s
            JOIN FETCH s.ekipaDomaci ed LEFT JOIN FETCH ed.klub
            JOIN FETCH s.ekipaGost eg LEFT JOIN FETCH eg.klub
            WHERE s.liga.id = :idLiga AND s.serija IS NULL
            ORDER BY s.kolo, s.predvidenZacetek NULLS FIRST, s.id
            """)
    List<Srecanje> najdiRednaZaLigo(Long idLiga);

    /* Srecanja koncnice lige, urejena po krogu, paru in tekmi v seriji. */
    @Query("""
            SELECT s FROM Srecanje s
            JOIN FETCH s.serija sk
            JOIN FETCH s.ekipaDomaci ed LEFT JOIN FETCH ed.klub
            JOIN FETCH s.ekipaGost eg LEFT JOIN FETCH eg.klub
            WHERE s.liga.id = :idLiga
            ORDER BY sk.krog, sk.par, s.tekmaVSeriji
            """)
    List<Srecanje> najdiKoncnicoLige(Long idLiga);

    /* Srecanja ene serije koncnice po vrsti. */
    @Query("""
            SELECT s FROM Srecanje s
            JOIN FETCH s.ekipaDomaci ed LEFT JOIN FETCH ed.klub
            JOIN FETCH s.ekipaGost eg LEFT JOIN FETCH eg.klub
            WHERE s.serija.id = :idSerija
            ORDER BY s.tekmaVSeriji
            """)
    List<Srecanje> najdiZaSerijo(Long idSerija);

    /* Srecanje z vsem, kar bere zapisnik: ekipi s klubom, ligo ALI ekipno
       tekmo turnirja z dogodkom in turnirjem ter serijo koncnice. */
    @Query("""
            SELECT s FROM Srecanje s
            JOIN FETCH s.ekipaDomaci ed LEFT JOIN FETCH ed.klub
            JOIN FETCH s.ekipaGost eg LEFT JOIN FETCH eg.klub
            LEFT JOIN FETCH s.liga
            LEFT JOIN FETCH s.tekma tk LEFT JOIN FETCH tk.dogodek dg LEFT JOIN FETCH dg.turnir
            LEFT JOIN FETCH s.serija
            WHERE s.id = :id
            """)
    Optional<Srecanje> najdiPodrobno(Long id);

    /* Srecanje ekipne tekme turnirja (kvecjemu eno). */
    @Query("""
            SELECT s FROM Srecanje s
            JOIN FETCH s.ekipaDomaci ed LEFT JOIN FETCH ed.klub
            JOIN FETCH s.ekipaGost eg LEFT JOIN FETCH eg.klub
            JOIN FETCH s.tekma tk JOIN FETCH tk.dogodek dg JOIN FETCH dg.turnir
            WHERE tk.id = :idTekma
            """)
    Optional<Srecanje> najdiZaTekmo(Long idTekma);

    /* Srecanja izbranih ekipnih tekem turnirja: [idTekma, idSrecanje] (stran Mize
       ob ekipni tekmi pokaze povezavo na zapisnik). */
    @Query("SELECT s.tekma.id, s.id FROM Srecanje s WHERE s.tekma.id IN :idjiTekem")
    List<Object[]> srecanjaTekem(java.util.Collection<Long> idjiTekem);

    /* Srecanja ekipnih tekem enega dogodka: [idTekma, idSrecanje, status,
       dobljeneDomaci, dobljeneGost] - mreza in skupine ob vsaki ekipni tekmi
       pokazejo povezavo na zapisnik brez poizvedbe na tekmo. */
    @Query("""
            SELECT s.tekma.id, s.id, s.status, s.dobljeneDomaci, s.dobljeneGost
            FROM Srecanje s
            WHERE s.tekma.dogodek.id = :idDogodek
            """)
    List<Object[]> srecanjaDogodka(Long idDogodek);

    boolean existsByLigaId(Long idLiga);

    /* Srecanja s terminom v obdobju - vir koledarja. Poleg ekip nalozi tudi
       ligo z njenim klubom lastnikom, ker vnos koledarja izpise ime lige,
       sezono in klub. Ekipne tekme turnirjev izpadejo (stik na ligo je
       notranji) - v koledarju ze stoji njihov turnir.

       Meji sta casovni in ne datumski, ker stolpec nosi tudi uro. Klicatelj ju
       razsiri za dan na vsako stran in nato natancno omeji po datumu (iz casa
       SQLite, ko je bil stolpec besedilo in so zapisi brez ure pri primerjavi
       nizov odpadli; poenostavitev sodi v fazo 6 prenove baze). */
    @Query("""
            SELECT s FROM Srecanje s
            JOIN FETCH s.liga l LEFT JOIN FETCH l.klubLastnik
            JOIN FETCH s.ekipaDomaci ed LEFT JOIN FETCH ed.klub
            JOIN FETCH s.ekipaGost eg LEFT JOIN FETCH eg.klub
            LEFT JOIN FETCH s.serija
            WHERE s.predvidenZacetek IS NOT NULL
              AND s.predvidenZacetek >= :od
              AND s.predvidenZacetek < :doKdaj
            ORDER BY s.predvidenZacetek, s.liga.id, s.kolo, s.id
            """)
    List<Srecanje> najdiVObdobju(LocalDateTime od, LocalDateTime doKdaj);

    /* Koncana srecanja lig, ki so se lahko odigrala od danega trenutka dalje - vir
       "Zadnjih izidov" domace strani (ZadnjiIzidiStoritev). Pogoj je namenoma
       sirsi od pravila: dan igranja doloci Srecanje.casOdigranja iz termina IN
       trenutka prvega izida, klicatelj pa po njem natancno omeji. Prenesena
       srecanja (V39) so odigrana v drugi ligi, ekipne tekme turnirjev izpadejo po
       notranjem stiku na ligo. */
    @Query("""
            SELECT s FROM Srecanje s
            JOIN FETCH s.liga
            JOIN FETCH s.ekipaDomaci ed LEFT JOIN FETCH ed.klub
            JOIN FETCH s.ekipaGost eg LEFT JOIN FETCH eg.klub
            LEFT JOIN FETCH s.serija
            WHERE s.status = si.turnirko.modeli.StatusSrecanja.KONCANO
              AND s.prenesen = false
              AND (s.predvidenZacetek >= :od OR s.odigranOb >= :od)
            ORDER BY s.liga.id, s.predvidenZacetek, s.id
            """)
    List<Srecanje> najdiKoncanaOd(LocalDateTime od);

    /* Termini rednega dela vseh lig, ena vrstica na srecanje:
       [idLiga, kolo, status, predvidenZacetek, izvirnoKolo, cakaNaTermin].

       Skupinsko, ker vrstica lige v seznamu nosi "odigrano 7 od 18 kol" in
       palico napredka za VSAKO ligo - poizvedba na ligo bi bila N+1. Koliko
       kol je odigranih in katero je naslednje, izracuna PotekLige (eno pravilo
       za domaco stran, seznam in stran lige); zato tu ni sestevka po kolih -
       pravilo potrebuje datum in stanje vsakega srecanja. Koncnica ni kolo
       rednega dela in ne steje. */
    @Query("""
            SELECT s.liga.id, s.kolo, s.status, s.predvidenZacetek, s.izvirnoKolo, s.cakaNaTermin
            FROM Srecanje s
            WHERE s.liga IS NOT NULL AND s.serija IS NULL
            """)
    List<Object[]> terminiRednegaDelaPoLigah();

    /* Isto za eno ligo: [kolo, status, predvidenZacetek, izvirnoKolo,
       cakaNaTermin]. */
    @Query("""
            SELECT s.kolo, s.status, s.predvidenZacetek, s.izvirnoKolo, s.cakaNaTermin
            FROM Srecanje s
            WHERE s.liga.id = :idLiga AND s.serija IS NULL
            """)
    List<Object[]> terminiRednegaDela(Long idLiga);

    /* Datumi aktivnosti vseh lig, ena vrstica na srecanje: [idLiga,
       predvidenZacetek, odigranOb] (PotekLige.zadnjaAktivnost). Skupinsko zato,
       ker seznam lig pokaze za vsako ligo, ali je bila v zadnjih mesecih zivahna.
       Zajame tudi koncnico (serija) - ta je del lige. */
    @Query("""
            SELECT s.liga.id, s.predvidenZacetek, s.odigranOb
            FROM Srecanje s
            WHERE s.liga IS NOT NULL
            """)
    List<Object[]> datumiAktivnostiPoLigah();

    /* Isto za eno ligo: [predvidenZacetek, odigranOb]. */
    @Query("""
            SELECT s.predvidenZacetek, s.odigranOb
            FROM Srecanje s
            WHERE s.liga.id = :idLiga
            """)
    List<Object[]> datumiAktivnostiLige(Long idLiga);

    /* Srecanja izbranih lig, ki se niso koncana in imajo termin PRED danim
       trenutkom - zapisnik jih caka. Zajame tudi koncnico (serija). Klicatelj
       meji po DNEVU (glej najdiVObdobju: zapisi brez ure so krajsi od
       "2026-10-04T00:00" in bi bil dan meje po nepotrebnem zajet). */
    @Query("""
            SELECT s FROM Srecanje s
            JOIN FETCH s.ekipaDomaci ed LEFT JOIN FETCH ed.klub
            JOIN FETCH s.ekipaGost eg LEFT JOIN FETCH eg.klub
            WHERE s.liga.id IN :idjiLig
              AND s.status <> si.turnirko.modeli.StatusSrecanja.KONCANO
              AND s.predvidenZacetek IS NOT NULL
              AND s.predvidenZacetek < :pred
            ORDER BY s.liga.id, s.kolo, s.predvidenZacetek NULLS FIRST, s.id
            """)
    List<Srecanje> cakajoNaZapisnik(List<Long> idjiLig, LocalDateTime pred);

    /* Lige, v katerih je kako srecanje dobilo prvi izid od danega trenutka
       naprej - kandidatke za obvestilo po kolu. Stara zgodovina (uvoz, brez
       odigran_ob) sem ne pride. Izrecen stik na ligo: pot s.liga.id bi
       ekipnim tekmam turnirja vrnila null. */
    @Query("""
            SELECT DISTINCT l.id FROM Srecanje s JOIN s.liga l
            WHERE s.odigranOb IS NOT NULL AND s.odigranOb >= :od
            ORDER BY l.id
            """)
    List<Long> ligeZVnosomOd(LocalDateTime od);

    /* Prihodnja srecanja rednega dela izbranih lig, ki se niso koncana:
       [idLiga, kolo, predvidenZacetek]. Skalarna projekcija, ker pregled
       kolo sestavi sam (kolo = en dan srecanj). Meja `od` je za dan siroka,
       klicatelj jo natancno omeji (glej zgoraj). */
    @Query("""
            SELECT s.liga.id, s.kolo, s.predvidenZacetek FROM Srecanje s
            WHERE s.liga.id IN :idjiLig AND s.serija IS NULL
              AND s.status <> si.turnirko.modeli.StatusSrecanja.KONCANO
              AND s.predvidenZacetek IS NOT NULL
              AND s.predvidenZacetek >= :od
            ORDER BY s.predvidenZacetek, s.id
            """)
    List<Object[]> prihajajocaKola(List<Long> idjiLig, LocalDateTime od);
}
