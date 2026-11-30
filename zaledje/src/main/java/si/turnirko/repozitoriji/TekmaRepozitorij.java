/* Dostop do tekem, vkljucno z atomarnimi posodobitvami za napredovanje.

   Zakaj atomarne posodobitve: ko se koncata dve sosednji tekmi hkrati,
   oba niti vpisujeta zmagovalca v ISTO tekmo naslednjega kola (vsaka v svoj
   slot). Navadno "preberi-spremeni-shrani" bi lahko en vpis tiho izgubilo;
   pogojni UPDATE na ravni baze tega ne dopusca.

   DVOJICE: vsaka poizvedba, ki hrani statistiko ali medsebojne izide
   POSAMEZNIKA, mora omejiti disciplino na POSAMICNO. Izida para ni mogoce
   pripisati posamezniku (isto pravilo kot pri ratingu in ligaskih dvojicah), pri
   dvojicah pa bi tako poizvedba upostevala se samo prvega clana para - drugi
   je v prijavi v drugem stolpcu. Poizvedbe, ki opisujejo POTEK tekmovanja
   (zadnji izid turnirja, zadnje kolo), pa dvojice nasprotno vkljucujejo in
   zato nalozijo tudi drugega clana.

   EKIPE (V28): ekipni dogodek ima disciplino EKIPNO, zato ga statistika
   posameznika izpusti ze po disciplini; njegove posamicne tekme so v
   tekma_srecanja. Poizvedbe o poteku tekmovanja nalozijo ekipo s klubom.

   PRENESENE TEKME (tekma.id_prenesena) nosijo izid dvoboja iz predtekmovanja
   in se niso igrale - vsaka poizvedba, ki steje tekme posameznika ali gre v
   rating, jih mora izpustiti, sicer isti dvoboj steje dvakrat. */
package si.turnirko.repozitoriji;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import si.turnirko.modeli.Disciplina;
import si.turnirko.modeli.IzidTekme;
import si.turnirko.modeli.Prijava;
import si.turnirko.modeli.StatusTekme;
import si.turnirko.modeli.Tekma;

public interface TekmaRepozitorij extends JpaRepository<Tekma, Long> {

    boolean existsByDogodekId(Long idDogodek);

    long countByDogodekIdAndStatusNot(Long idDogodek, StatusTekme status);

    /* Napredek po turnirjih: [idTurnir, vseh tekem, odigranih]. Ena skupinska
       poizvedba za cel seznam turnirjev (brez nje bi pas "Danes v dvorani"
       delal N+1). Odigrana je tu vsaka koncana tekma - palica meri potek
       tekmovanja, ne statistike igralca, zato prosti prehod steje. */
    @Query("""
            SELECT t.dogodek.turnir.id, COUNT(t),
                   SUM(CASE WHEN t.status = si.turnirko.modeli.StatusTekme.KONCANA THEN 1 ELSE 0 END)
            FROM Tekma t
            GROUP BY t.dogodek.turnir.id
            """)
    List<Object[]> stejPoTurnirjih();

    /* Kje se turnirji trenutno igrajo: za vsak (turnir, dogodek, sistem, faza)
       najnizje se neodigrano kolo in koliko takih tekem je. Iz tega
       PovzetkiStoritev sestavi besedno fazo turnirja ("skupine",
       "cetrtfinale", "3. kolo") brez poizvedbe na vsak turnir posebej.
       Vrne [idTurnir, idDogodek, sistem, faza, najnizje kolo, stevilo]. */
    @Query("""
            SELECT t.dogodek.turnir.id, t.dogodek.id, t.dogodek.sistemTekmovanja, t.faza,
                   MIN(t.kolo), COUNT(t)
            FROM Tekma t
            WHERE t.status <> si.turnirko.modeli.StatusTekme.KONCANA
            GROUP BY t.dogodek.turnir.id, t.dogodek.id, t.dogodek.sistemTekmovanja, t.faza
            """)
    List<Object[]> neodigranaKolaPoDogodkih();

    /* Zadnje kolo glavnega (izlocilnega) dela vsakega dogodka: [idDogodek,
       najvisje kolo]. Sele razlika do njega pove, ali je kolo cetrtfinale ali
       osmina finala. */
    @Query("""
            SELECT t.dogodek.id, MAX(t.kolo) FROM Tekma t
            WHERE t.faza = si.turnirko.modeli.FazaTekme.GLAVNI
            GROUP BY t.dogodek.id
            """)
    List<Object[]> zadnjaKolaPoDogodkih();

    /* Zadnja dejansko odigrana tekma VSAKEGA turnirja (najvisji id v turnirju),
       z obema stranema - vrstica turnirja pokaze "Vrhovnik 3:1 Kramar".
       Dvojice stejejo (gre za potek turnirja, ne za statistiko igralca),
       zato je nalozen tudi drugi clan para.

       DVA koraka in ne ena poizvedba s podpoizvedbo: s 14 stiki PostgreSQL
       vrstnega reda stikov ne preureja vec (join_collapse_limit), zato je
       najprej zdruzil VSE tekme z vsemi stranmi in sele nato obdrzal iskane
       (izmerjeno na kopiji produkcije, nov. 2026: ~120 ms, tudi za en sam
       turnir). Id-ji so znani v nekaj milisekundah, tekme po id-ju pa gredo
       po primarnem kljucu. */
    default List<Tekma> najdiZadnjeVsakegaTurnirja() {
        List<Long> idji = idjiZadnjihOdigranihPoTurnirjih();
        return idji.isEmpty() ? List.of() : najdiSStranema(idji);
    }

    @Query("""
            SELECT MAX(z.id) FROM Tekma z
            WHERE z.status = si.turnirko.modeli.StatusTekme.KONCANA
              AND (z.izidTip IS NULL OR z.izidTip IN (si.turnirko.modeli.IzidTekme.IGRANO,
                                                      si.turnirko.modeli.IzidTekme.PREDAJA))
              AND z.prijava1 IS NOT NULL AND z.prijava2 IS NOT NULL
            GROUP BY z.dogodek.turnir.id
            """)
    List<Long> idjiZadnjihOdigranihPoTurnirjih();

    /* Tekme po id-jih z obema stranema (igralca, soigralca, ekipi), dogodkom
       in turnirjem. */
    @Query("""
            SELECT t FROM Tekma t
            JOIN FETCH t.dogodek d JOIN FETCH d.turnir
            JOIN FETCH t.prijava1 p1 LEFT JOIN FETCH p1.igralec LEFT JOIN FETCH p1.igralec2
            LEFT JOIN FETCH p1.ekipa e1 LEFT JOIN FETCH e1.klub
            JOIN FETCH t.prijava2 p2 LEFT JOIN FETCH p2.igralec LEFT JOIN FETCH p2.igralec2
            LEFT JOIN FETCH p2.ekipa e2 LEFT JOIN FETCH e2.klub
            LEFT JOIN FETCH t.zmagovalec
            WHERE t.id IN :idji
            """)
    List<Tekma> najdiSStranema(java.util.Collection<Long> idji);

    /* Naslednje poizvedbe so iste kot zgoraj, le za EN turnir (njegova
       stran). Stran turnirja je prej sestela vse turnirje (~60 tisoc tekem) in
       obdrzala eno vrstico. Merila morajo ostati enaka kot v poizvedbah za
       vse turnirje - stran turnirja in vrstica v seznamu morata reci isto
       (varuje PovzetkiEnegaTurnirjaTest). */
    @Query("""
            SELECT t.dogodek.turnir.id, COUNT(t),
                   SUM(CASE WHEN t.status = si.turnirko.modeli.StatusTekme.KONCANA THEN 1 ELSE 0 END)
            FROM Tekma t
            WHERE t.dogodek.turnir.id = :idTurnir
            GROUP BY t.dogodek.turnir.id
            """)
    List<Object[]> stejZaTurnir(Long idTurnir);

    @Query("""
            SELECT t.dogodek.turnir.id, t.dogodek.id, t.dogodek.sistemTekmovanja, t.faza,
                   MIN(t.kolo), COUNT(t)
            FROM Tekma t
            WHERE t.status <> si.turnirko.modeli.StatusTekme.KONCANA
              AND t.dogodek.turnir.id = :idTurnir
            GROUP BY t.dogodek.turnir.id, t.dogodek.id, t.dogodek.sistemTekmovanja, t.faza
            """)
    List<Object[]> neodigranaKolaTurnirja(Long idTurnir);

    // zadnja kola dogodkov enega turnirja: zadnjaKolaTurnirja spodaj (deli jo statistika)

    default List<Tekma> najdiZadnjoTurnirja(Long idTurnir) {
        Long id = idZadnjeOdigraneTurnirja(idTurnir);
        return id == null ? List.of() : najdiSStranema(List.of(id));
    }

    @Query("""
            SELECT MAX(z.id) FROM Tekma z
            WHERE z.status = si.turnirko.modeli.StatusTekme.KONCANA
              AND (z.izidTip IS NULL OR z.izidTip IN (si.turnirko.modeli.IzidTekme.IGRANO,
                                                      si.turnirko.modeli.IzidTekme.PREDAJA))
              AND z.prijava1 IS NOT NULL AND z.prijava2 IS NOT NULL
              AND z.dogodek.turnir.id = :idTurnir
            """)
    Long idZadnjeOdigraneTurnirja(Long idTurnir);

    /* Isto po dogodkih enega turnirja: [idDogodek, vseh tekem, odigranih]. */
    @Query("""
            SELECT t.dogodek.id, COUNT(t),
                   SUM(CASE WHEN t.status = si.turnirko.modeli.StatusTekme.KONCANA THEN 1 ELSE 0 END)
            FROM Tekma t
            WHERE t.dogodek.turnir.id = :idTurnir
            GROUP BY t.dogodek.id
            """)
    List<Object[]> stejPoDogodkihTurnirja(Long idTurnir);

    /* Vse tekme dogodka z igralci in klubi v eni poizvedbi, urejene za
       prikaz mreze. Klub mora biti nalozen, ker gre rezultat v DTO
       izven transakcije (glej komentar v TurnirRepozitorij). */
    @Query("""
            SELECT t FROM Tekma t
            LEFT JOIN FETCH t.prijava1 p1 LEFT JOIN FETCH p1.igralec LEFT JOIN FETCH p1.klubObPrijavi
            LEFT JOIN FETCH p1.igralec2 LEFT JOIN FETCH p1.klubObPrijavi2
            LEFT JOIN FETCH p1.ekipa e1 LEFT JOIN FETCH e1.klub
            LEFT JOIN FETCH t.prijava2 p2 LEFT JOIN FETCH p2.igralec LEFT JOIN FETCH p2.klubObPrijavi
            LEFT JOIN FETCH p2.igralec2 LEFT JOIN FETCH p2.klubObPrijavi2
            LEFT JOIN FETCH p2.ekipa e2 LEFT JOIN FETCH e2.klub
            LEFT JOIN FETCH t.zmagovalec
            WHERE t.dogodek.id = :idDogodek
            ORDER BY t.faza, t.kolo, t.pozicija
            """)
    List<Tekma> najdiZaDogodek(Long idDogodek);

    /* Id-ji vseh tekem dogodka (kode QR za tisk listkov, ListkiStoritev.kode). */
    @Query("SELECT t.id FROM Tekma t WHERE t.dogodek.id = :idDogodek ORDER BY t.id")
    List<Long> idjiZaDogodek(Long idDogodek);

    /* Tekma z vsem, kar potrebujeta vnos rezultata in izpis v DTO. */
    @Query("""
            SELECT t FROM Tekma t
            JOIN FETCH t.dogodek d JOIN FETCH d.turnir
            LEFT JOIN FETCH t.prijava1 p1 LEFT JOIN FETCH p1.igralec LEFT JOIN FETCH p1.klubObPrijavi
            LEFT JOIN FETCH p1.igralec2 LEFT JOIN FETCH p1.klubObPrijavi2
            LEFT JOIN FETCH p1.ekipa e1 LEFT JOIN FETCH e1.klub
            LEFT JOIN FETCH t.prijava2 p2 LEFT JOIN FETCH p2.igralec LEFT JOIN FETCH p2.klubObPrijavi
            LEFT JOIN FETCH p2.igralec2 LEFT JOIN FETCH p2.klubObPrijavi2
            LEFT JOIN FETCH p2.ekipa e2 LEFT JOIN FETCH e2.klub
            WHERE t.id = :id
            """)
    Optional<Tekma> najdiZVsem(Long id);

    /* Vec tekem z vsem, kar potrebuje DTO (seznam branj listkov). */
    @Query("""
            SELECT DISTINCT t FROM Tekma t
            JOIN FETCH t.dogodek d JOIN FETCH d.turnir
            LEFT JOIN FETCH t.prijava1 p1 LEFT JOIN FETCH p1.igralec LEFT JOIN FETCH p1.klubObPrijavi
            LEFT JOIN FETCH p1.igralec2 LEFT JOIN FETCH p1.klubObPrijavi2
            LEFT JOIN FETCH p1.ekipa e1 LEFT JOIN FETCH e1.klub
            LEFT JOIN FETCH t.prijava2 p2 LEFT JOIN FETCH p2.igralec LEFT JOIN FETCH p2.klubObPrijavi
            LEFT JOIN FETCH p2.igralec2 LEFT JOIN FETCH p2.klubObPrijavi2
            LEFT JOIN FETCH p2.ekipa e2 LEFT JOIN FETCH e2.klub
            LEFT JOIN FETCH t.zmagovalec
            WHERE t.id IN :idji
            """)
    List<Tekma> najdiZVsemPoIdjih(@Param("idji") Collection<Long> idji);

    /* Posnetek turnirjev s skupnimi mizami (stran Mize, M1, M2, V78): vse tekme dogodkov v teku (tudi CAKA:
       iz njih se ve, koliko kol ima veja), vse tekme v igri in tekme, koncane po
       :od (porazenec zadnje tekme na mizi, pocitek - tudi ko je dogodek ze
       zakljucen). Z vsem, kar potrebujeta TekmaDto in predlog. */
    @Query("""
            SELECT DISTINCT t FROM Tekma t
            JOIN FETCH t.dogodek d JOIN FETCH d.turnir
            LEFT JOIN FETCH t.prijava1 p1 LEFT JOIN FETCH p1.igralec LEFT JOIN FETCH p1.klubObPrijavi
            LEFT JOIN FETCH p1.igralec2 LEFT JOIN FETCH p1.klubObPrijavi2
            LEFT JOIN FETCH p1.ekipa e1 LEFT JOIN FETCH e1.klub
            LEFT JOIN FETCH t.prijava2 p2 LEFT JOIN FETCH p2.igralec LEFT JOIN FETCH p2.klubObPrijavi
            LEFT JOIN FETCH p2.igralec2 LEFT JOIN FETCH p2.klubObPrijavi2
            LEFT JOIN FETCH p2.ekipa e2 LEFT JOIN FETCH e2.klub
            LEFT JOIN FETCH t.zmagovalec
            LEFT JOIN FETCH t.sodnik
            WHERE d.turnir.id IN :idjiTurnirjev
              AND (d.status = si.turnirko.modeli.StatusTekmovanja.V_TEKU
                   OR t.status = si.turnirko.modeli.StatusTekme.V_IGRI
                   OR t.koncanaOb >= :od)
            """)
    List<Tekma> zaMizeTurnirjev(@Param("idjiTurnirjev") Collection<Long> idjiTurnirjev, @Param("od") LocalDateTime od);

    /* Zadnje kolo skupin dogodka (null = dogodek nima skupin ali se ne zreba): vrstni red
       kol na strani Mize (V80) sme nasteti samo kola od 1 do tega. */
    @Query("""
            SELECT MAX(t.kolo) FROM Tekma t
            WHERE t.dogodek.id = :idDogodka AND t.faza = si.turnirko.modeli.FazaTekme.SKUPINA
            """)
    Integer zadnjeKoloSkupin(@Param("idDogodka") Long idDogodka);

    /* Zadnje kolo veje (dogodek, faza, zreb; zreb -1 = brez zreba): ime kroga izlocilnega
       dela na napravi mize (»polfinale«), kot na strani Mize. */
    @Query("""
            SELECT MAX(t.kolo) FROM Tekma t
            WHERE t.dogodek.id = :idDogodka AND t.faza = :faza AND COALESCE(t.idZreb, -1) = :idZreb
            """)
    Integer zadnjeKoloVeje(@Param("idDogodka") Long idDogodka,
                           @Param("faza") si.turnirko.modeli.FazaTekme faza, @Param("idZreb") Long idZreb);

    /* Tekme v igri na mizah turnirjev (skupne mize, V78; preverba proste mize ob klicu in ob
       zmanjsanju stevila miz). */
    @Query("""
            SELECT t FROM Tekma t
            WHERE t.dogodek.turnir.id IN :idjiTurnirjev
              AND t.status = si.turnirko.modeli.StatusTekme.V_IGRI
              AND (t.miza IS NOT NULL OR t.miza2 IS NOT NULL)
            """)
    List<Tekma> naMizahTurnirjev(@Param("idjiTurnirjev") Collection<Long> idjiTurnirjev);

    /* Posamicne tekme turnirjev (skupne mize, V78), ki so na vrsti in cakajo na izid (oba znana),
       v dogodkih v teku: kandidati za listek, ki nima berljive kode. Ekipne tekme
       odpadejo - njihov izid nastane iz zapisnika srecanja, ne iz listka. */
    @Query("""
            SELECT t FROM Tekma t
            JOIN FETCH t.dogodek d JOIN FETCH d.turnir
            JOIN FETCH t.prijava1 p1 LEFT JOIN FETCH p1.igralec LEFT JOIN FETCH p1.klubObPrijavi
            LEFT JOIN FETCH p1.igralec2 LEFT JOIN FETCH p1.klubObPrijavi2
            JOIN FETCH t.prijava2 p2 LEFT JOIN FETCH p2.igralec LEFT JOIN FETCH p2.klubObPrijavi
            LEFT JOIN FETCH p2.igralec2 LEFT JOIN FETCH p2.klubObPrijavi2
            WHERE d.turnir.id IN :idjiTurnirjev
              AND d.status = si.turnirko.modeli.StatusTekmovanja.V_TEKU
              AND d.disciplina <> si.turnirko.modeli.Disciplina.EKIPNO
              AND t.status IN (si.turnirko.modeli.StatusTekme.PRIPRAVLJENA,
                               si.turnirko.modeli.StatusTekme.V_IGRI)
            """)
    List<Tekma> cakajoceNaListekZaTurnirje(@Param("idjiTurnirjev") Collection<Long> idjiTurnirjev);

    /* Tekme enega zreba sistema SV_REGIJA (brez nalaganja udelezencev). */
    List<Tekma> findByIdZreb(Long idZreb);

    /* Tekme finalnih skupin, ki nosijo izid te tekme (id_prenesena). */
    List<Tekma> findByIdPrenesena(Long idPrenesena);

    /* Najvisja pozicija v kolu in fazi dogodka; pozicija je enolicna cez ves
       dogodek (UNIQUE dogodek+faza+kolo+pozicija), zato jo tekme vecih zrebov
       in nivojev stejejo naprej. */
    @Query("""
            SELECT COALESCE(MAX(t.pozicija), 0) FROM Tekma t
            WHERE t.dogodek.id = :idDogodek AND t.faza = :faza AND t.kolo = :kolo
            """)
    int najvisjaPozicija(Long idDogodek, si.turnirko.modeli.FazaTekme faza, int kolo);

    /* Tekme, v katere se napreduje iz dane tekme (eksplicitne povezave). */
    @Query("SELECT t FROM Tekma t WHERE t.idIzvorTekma1 = :idTekme OR t.idIzvorTekma2 = :idTekme")
    List<Tekma> najdiOdvisne(Long idTekme);

    /* Izidi vseh DEJANSKO ODIGRANIH koncanih tekem - za zmage in poraze na
       globalni lestvici igralcev: [idIgralca1, idIgralca2, idZmagovalnePrijave,
       idPrijave1].

       Merilo je IzidTekme.jeOdigrana(): prosti prehod, neprihod (w.o.) in
       diskvalifikacija niso odigrane tekme in ne smejo v statistiko igralca.
       Isto merilo velja za vse poizvedbe v tej datoteki, ki hranijo
       statistiko ali prikazujejo rezultate kot odigrane.

       Dvojice so izpuscene - njihovega izida ni mogoce pripisati posamezniku.

       Stevilke in ne entitete: lestvica sesteje vso zgodovino (~50 tisoc tekem,
       skupaj z ligaskimi ~94 tisoc) ob vsakem ogledu in iz tekme potrebuje
       samo tri id-je. Nalaganje entitet z obema prijavama in igralcema je
       lestvico podaljsalo za ~1,7 s; ista vsebina kot stevilke je ~0,2 s.
       Prijavi sta stik (notranji) - tekma brez obeh udelezencev ni odigrana. */
    @Query("""
            SELECT p1.igralec.id, p2.igralec.id, t.zmagovalec.id, p1.id
            FROM Tekma t
            JOIN t.dogodek d
            JOIN t.prijava1 p1 JOIN t.prijava2 p2
            WHERE t.status = si.turnirko.modeli.StatusTekme.KONCANA
              AND (t.izidTip IS NULL OR t.izidTip IN (si.turnirko.modeli.IzidTekme.IGRANO,
                                                     si.turnirko.modeli.IzidTekme.PREDAJA))
              AND d.disciplina = si.turnirko.modeli.Disciplina.POSAMICNO
              AND t.idPrenesena IS NULL
              AND t.zmagovalec IS NOT NULL
            """)
    List<Object[]> izidiVsehOdigranih();

    /* Vse dejansko odigrane tekme enega turnirja, cez vse njegove dogodke -
       za zavihek statistike turnirja. Dvojice so tu VKLJUCENE: zavihek jih
       loci sam (posamicne vrstice berejo samo POSAMICNO), steje pa jih v
       "V stevilkah" in v vrstico najuspesnejse dvojice.

       Nalozeno je vse, kar bere DTO izven transakcije: dogodek (ime, sistem,
       disciplina), oba udelezenca z morebitnim soigralcem in kluboma OB
       PRIJAVI. Klub je posnetek in ne trenutni klub igralca - vrstica pove,
       za kateri klub je igralec takrat nastopal. */
    @Query("""
            SELECT t FROM Tekma t
            JOIN FETCH t.dogodek d
            JOIN FETCH t.prijava1 p1 JOIN FETCH p1.igralec LEFT JOIN FETCH p1.igralec2
            LEFT JOIN FETCH p1.klubObPrijavi LEFT JOIN FETCH p1.klubObPrijavi2
            JOIN FETCH t.prijava2 p2 JOIN FETCH p2.igralec LEFT JOIN FETCH p2.igralec2
            LEFT JOIN FETCH p2.klubObPrijavi LEFT JOIN FETCH p2.klubObPrijavi2
            LEFT JOIN FETCH t.zmagovalec
            WHERE d.turnir.id = :idTurnir
              AND t.status = si.turnirko.modeli.StatusTekme.KONCANA
              AND (t.izidTip IS NULL OR t.izidTip IN (si.turnirko.modeli.IzidTekme.IGRANO,
                                                     si.turnirko.modeli.IzidTekme.PREDAJA))
              AND t.zmagovalec IS NOT NULL
              AND t.idPrenesena IS NULL
            ORDER BY t.id
            """)
    List<Tekma> najdiOdigraneZaTurnir(Long idTurnir);

    /* Najvisje kolo glavnega (izlocilnega) dela po dogodkih ENEGA turnirja:
       [idDogodek, najvisje kolo]. Sele razlika do njega pove, ali je kolo
       cetrtfinale ali osmina finala - statistika iz tega sestavi kontekst
       vrstice ("Clani - polfinale"). */
    @Query("""
            SELECT t.dogodek.id, MAX(t.kolo) FROM Tekma t
            WHERE t.dogodek.turnir.id = :idTurnir
              AND t.faza = si.turnirko.modeli.FazaTekme.GLAVNI
            GROUP BY t.dogodek.id
            """)
    List<Object[]> zadnjaKolaTurnirja(Long idTurnir);

    /* Vse odigrane tekme med dvema igralcema (v obeh smereh), najnovejse
       prve, s turnirjem in dogodkom - za pregled "1 na 1". */
    @Query("""
            SELECT t FROM Tekma t
            JOIN FETCH t.dogodek d JOIN FETCH d.turnir
            JOIN FETCH t.prijava1 p1 JOIN FETCH p1.igralec
            JOIN FETCH t.prijava2 p2 JOIN FETCH p2.igralec
            LEFT JOIN FETCH t.zmagovalec
            WHERE t.status = si.turnirko.modeli.StatusTekme.KONCANA
              AND (t.izidTip IS NULL OR t.izidTip IN (si.turnirko.modeli.IzidTekme.IGRANO,
                                                     si.turnirko.modeli.IzidTekme.PREDAJA))
              AND d.disciplina = si.turnirko.modeli.Disciplina.POSAMICNO
              AND t.idPrenesena IS NULL
              AND ((p1.igralec.id = :prvi AND p2.igralec.id = :drugi)
                OR (p1.igralec.id = :drugi AND p2.igralec.id = :prvi))
            ORDER BY t.id DESC
            """)
    List<Tekma> najdiDvoboje(Long prvi, Long drugi);

    /* Idji aktivnih igralcev z vsaj eno odigrano turnirsko tekmo - prva
       polovica zreba nakljucnega para na domaci strani. Entitetni stik
       (JOIN Prijava p ON ...) zajame obe strani tekme v ENI poizvedbi;
       loceni poizvedbi za prijava1 in prijava2 bi bili ista poizvedba dvakrat.

       Merilo odigranosti mora biti isto kot v najdiDvoboje - sicer bi zreb
       ponudil par, ki mu pregled "1 na 1" pokaze 0 : 0. */
    @Query("""
            SELECT DISTINCT i.id FROM Tekma t
            JOIN t.dogodek d
            JOIN Prijava p ON p = t.prijava1 OR p = t.prijava2
            JOIN p.igralec i
            WHERE t.status = si.turnirko.modeli.StatusTekme.KONCANA
              AND (t.izidTip IS NULL OR t.izidTip IN (si.turnirko.modeli.IzidTekme.IGRANO,
                                                     si.turnirko.modeli.IzidTekme.PREDAJA))
              AND d.disciplina = si.turnirko.modeli.Disciplina.POSAMICNO
              AND t.idPrenesena IS NULL
              AND i.arhiviran = false
            """)
    List<Long> idjiZOdigranoTekmo();

    /* Idji aktivnih igralcev, s katerimi je dani igralec ze odigral turnirsko
       tekmo - druga polovica zreba. Obe strani morata biti aktivni: para z
       arhiviranim igralcem semafor ne zna izpisati. */
    @Query("""
            SELECT DISTINCT CASE WHEN i1.id = :id THEN i2.id ELSE i1.id END
            FROM Tekma t
            JOIN t.dogodek d
            JOIN t.prijava1 p1 JOIN p1.igralec i1
            JOIN t.prijava2 p2 JOIN p2.igralec i2
            WHERE t.status = si.turnirko.modeli.StatusTekme.KONCANA
              AND (t.izidTip IS NULL OR t.izidTip IN (si.turnirko.modeli.IzidTekme.IGRANO,
                                                     si.turnirko.modeli.IzidTekme.PREDAJA))
              AND d.disciplina = si.turnirko.modeli.Disciplina.POSAMICNO
              AND t.idPrenesena IS NULL
              AND (i1.id = :id OR i2.id = :id)
              AND i1.arhiviran = false AND i2.arhiviran = false
            """)
    List<Long> nasprotniki(Long id);

    /* Zadnje dejansko odigrane tekme cez vse dogodke (najnovejse prve),
       z igralci, klubi, dogodkom in turnirjem - za "Zadnji rezultati".
       Stevilo omeji Pageable (npr. prvih 8).

       Vrstica pokaze tudi spremembo ratinga, ki je dvojice nimajo, zato so
       dvojice tu izpuscene; potek turnirja z dvojicami pove vrstica turnirja
       (najdiZadnjeVsakegaTurnirja). */
    @Query("""
            SELECT t FROM Tekma t
            JOIN FETCH t.dogodek d JOIN FETCH d.turnir
            JOIN FETCH t.prijava1 p1 JOIN FETCH p1.igralec LEFT JOIN FETCH p1.klubObPrijavi
            JOIN FETCH t.prijava2 p2 JOIN FETCH p2.igralec LEFT JOIN FETCH p2.klubObPrijavi
            LEFT JOIN FETCH t.zmagovalec
            WHERE t.status = si.turnirko.modeli.StatusTekme.KONCANA
              AND (t.izidTip IS NULL OR t.izidTip IN (si.turnirko.modeli.IzidTekme.IGRANO,
                                                     si.turnirko.modeli.IzidTekme.PREDAJA))
              AND d.disciplina = si.turnirko.modeli.Disciplina.POSAMICNO
              AND t.idPrenesena IS NULL
            ORDER BY t.id DESC
            """)
    List<Tekma> najdiZadnje(Pageable strani);

    /* Vse odigrane POSAMICNE turnirske tekme enega igralca (v obeh slotih),
       najnovejse prve - za profil igralca. Nalozeno je vse, kar bere DTO:
       turnir, dogodek, oba igralca in njuna kluba ob prijavi.

       DVA koraka (nov. 2026): poizvedba z vsemi stiki je za enega igralca
       zdruzila vse tekme z vsemi stranmi in sele nato obdrzala njegove (~67 ms
       na kopiji produkcije; PostgreSQL pri toliko stikih vrstnega reda ne
       preureja). Najprej zato id-ji tekem, v katerih igralec sploh nastopa
       (idjiTekemIgralca - namenoma sirsi izbor), nato ista poizvedba kot prej,
       omejena nanje. Merila ostanejo v drugi poizvedbi, zato je izid isti. */
    default List<Tekma> najdiZaIgralca(Long idIgralec) {
        List<Long> idji = idjiTekemIgralca(idIgralec);
        return idji.isEmpty() ? List.of() : najdiZaIgralcaMed(idIgralec, idji);
    }

    /* Id-ji VSEH tekem, v katerih je igralec na eni od strani - kot igralec
       ali soigralec para, ne glede na stanje, izid in disciplino. Izbor za
       drugi korak poizvedb profila, ne rezultat sam. */
    @Query("""
            SELECT t.id FROM Tekma t
            WHERE t.prijava1.id IN (SELECT p.id FROM Prijava p
                                    WHERE p.igralec.id = :idIgralec OR p.igralec2.id = :idIgralec)
               OR t.prijava2.id IN (SELECT p.id FROM Prijava p
                                    WHERE p.igralec.id = :idIgralec OR p.igralec2.id = :idIgralec)
            """)
    List<Long> idjiTekemIgralca(Long idIgralec);

    @Query("""
            SELECT t FROM Tekma t
            JOIN FETCH t.dogodek d JOIN FETCH d.turnir
            JOIN FETCH t.prijava1 p1 JOIN FETCH p1.igralec i1 LEFT JOIN FETCH i1.klub
            JOIN FETCH t.prijava2 p2 JOIN FETCH p2.igralec i2 LEFT JOIN FETCH i2.klub
            LEFT JOIN FETCH t.zmagovalec
            WHERE t.id IN :idji
              AND t.status = si.turnirko.modeli.StatusTekme.KONCANA
              AND (t.izidTip IS NULL OR t.izidTip IN (si.turnirko.modeli.IzidTekme.IGRANO,
                                                     si.turnirko.modeli.IzidTekme.PREDAJA))
              AND d.disciplina = si.turnirko.modeli.Disciplina.POSAMICNO
              AND t.idPrenesena IS NULL
              AND (p1.igralec.id = :idIgralec OR p2.igralec.id = :idIgralec)
            ORDER BY t.id DESC
            """)
    List<Tekma> najdiZaIgralcaMed(Long idIgralec, java.util.Collection<Long> idji);

    /* Vse odigrane tekme DVOJIC, v katerih je igralec nastopil - v katerem
       koli od stirih mest (nosilec ali soigralec na eni ali drugi strani).
       Za razdelek "Dvojice" na profilu; v posamicno bilanco in rating te tekme
       ne stejejo. V dveh korakih, kot najdiZaIgralca. */
    default List<Tekma> najdiDvojiceZaIgralca(Long idIgralec) {
        List<Long> idji = idjiTekemIgralca(idIgralec);
        return idji.isEmpty() ? List.of() : najdiDvojiceZaIgralcaMed(idIgralec, idji);
    }

    @Query("""
            SELECT t FROM Tekma t
            JOIN FETCH t.dogodek d JOIN FETCH d.turnir
            JOIN FETCH t.prijava1 p1 JOIN FETCH p1.igralec i1 LEFT JOIN FETCH p1.igralec2 s1
            JOIN FETCH t.prijava2 p2 JOIN FETCH p2.igralec i2 LEFT JOIN FETCH p2.igralec2 s2
            LEFT JOIN FETCH t.zmagovalec
            WHERE t.id IN :idji
              AND t.status = si.turnirko.modeli.StatusTekme.KONCANA
              AND (t.izidTip IS NULL OR t.izidTip IN (si.turnirko.modeli.IzidTekme.IGRANO,
                                                     si.turnirko.modeli.IzidTekme.PREDAJA))
              AND d.disciplina = si.turnirko.modeli.Disciplina.DVOJICE
              AND t.idPrenesena IS NULL
              AND (i1.id = :idIgralec OR s1.id = :idIgralec
                OR i2.id = :idIgralec OR s2.id = :idIgralec)
            ORDER BY t.id DESC
            """)
    List<Tekma> najdiDvojiceZaIgralcaMed(Long idIgralec, java.util.Collection<Long> idji);

    /* Oznaci (ali odznaci, ob = null) tekme DOGODKA kot "listek natisnjen".
       Skupinska posodobitev: ne poveca verzije tekme, zato ne zavrne vnosa
       rezultata, ki tece hkrati. Tuji id-ji (druga tekmovanja) ne zadanejo
       nicesar, ker je pogoj tudi dogodek. Vrne stevilo tekem. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            UPDATE Tekma t SET t.listekNatisnjenOb = :ob
            WHERE t.dogodek.id = :idDogodek AND t.id IN :idjiTekem
            """)
    int nastaviListekNatisnjen(Long idDogodek, Collection<Long> idjiTekem, LocalDateTime ob);

    /* Atomarno vpise udelezenca v slot 1, a samo ce je slot se prazen.
       Vrne 1, ce je vpis uspel. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE Tekma t SET t.prijava1 = :prijava WHERE t.id = :idTekme AND t.prijava1 IS NULL")
    int vpisiVSlot1(Long idTekme, Prijava prijava);

    /* Atomarno vpise udelezenca v slot 2, a samo ce je slot se prazen. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE Tekma t SET t.prijava2 = :prijava WHERE t.id = :idTekme AND t.prijava2 IS NULL")
    int vpisiVSlot2(Long idTekme, Prijava prijava);

    /* Atomarno oznaci tekmo kot PRIPRAVLJENA, ko sta znana oba udelezenca. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            UPDATE Tekma t SET t.status = si.turnirko.modeli.StatusTekme.PRIPRAVLJENA
            WHERE t.id = :idTekme
              AND t.prijava1 IS NOT NULL AND t.prijava2 IS NOT NULL
              AND t.status = si.turnirko.modeli.StatusTekme.CAKA
            """)
    int oznaciPripravljenoCeStaOba(Long idTekme);

    /* Vse turnirske tekme, ki stejejo v Turnirko rating, s podatki za razvrstitev
       v casovno vrsto: [id, datum zacetka turnirja, faza, kolo, pozicija].
       Merila so ista kot pri rednem vnosu rezultata (TekmaStoritev): samo
       dejansko odigrane tekme, samo tekmovanja, ki stejejo, nikoli dvojice.
       Sluzi ponovnemu preracunu ratinga. */
    @Query("""
            SELECT t.id, t.dogodek.turnir.datumZacetka, t.faza, t.kolo, t.pozicija
            FROM Tekma t
            WHERE t.dogodek.disciplina = :disciplina
              AND t.dogodek.turnir.raven <> si.turnirko.modeli.RavenTekmovanja.NE_STEJE
              AND t.izidTip IN :izidi
              AND t.prijava1 IS NOT NULL
              AND t.prijava2 IS NOT NULL
              AND t.zmagovalec IS NOT NULL
              AND t.idPrenesena IS NULL
            """)
    List<Object[]> ratinskeTekme(@Param("disciplina") Disciplina disciplina,
                                 @Param("izidi") Collection<IzidTekme> izidi);

    /* Isto kot ratinskeTekme, a samo tekme brez zapisa v dnevniku: rezultat,
       shranjen med preracunom, ki ga je ta ob koncu doobracunal
       (PreracunRatingaStoritev.obracunajManjkajoce). */
    @Query("""
            SELECT t.id, t.dogodek.turnir.datumZacetka, t.faza, t.kolo, t.pozicija
            FROM Tekma t
            WHERE t.dogodek.disciplina = :disciplina
              AND t.dogodek.turnir.raven <> si.turnirko.modeli.RavenTekmovanja.NE_STEJE
              AND t.izidTip IN :izidi
              AND t.prijava1 IS NOT NULL
              AND t.prijava2 IS NOT NULL
              AND t.zmagovalec IS NOT NULL
              AND t.idPrenesena IS NULL
              AND NOT EXISTS (SELECT 1 FROM RatingZgodovina z WHERE z.tekma = t)
            """)
    List<Object[]> neobracunaneRatinske(@Param("disciplina") Disciplina disciplina,
                                        @Param("izidi") Collection<IzidTekme> izidi);

    /* Tekme, ki so na vrsti in cakajo na vnos rezultata (oba znana, se ne
       koncane), po dogodkih izbranih turnirjev: [idTurnir, idDogodek,
       imeDogodka, stevilo]. Vir »Caka te« v organizatorskem pregledu. */
    @Query("""
            SELECT t.dogodek.turnir.id, t.dogodek.id, t.dogodek.ime, COUNT(t)
            FROM Tekma t
            WHERE t.dogodek.turnir.id IN :idjiTurnirjev
              AND t.status IN (si.turnirko.modeli.StatusTekme.PRIPRAVLJENA,
                               si.turnirko.modeli.StatusTekme.V_IGRI)
            GROUP BY t.dogodek.turnir.id, t.dogodek.id, t.dogodek.ime
            ORDER BY t.dogodek.id
            """)
    List<Object[]> cakajoceNaRezultat(@Param("idjiTurnirjev") List<Long> idjiTurnirjev);

}
