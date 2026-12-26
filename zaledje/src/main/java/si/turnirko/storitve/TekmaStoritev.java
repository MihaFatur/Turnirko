/* Vnos rezultata tekme - avtomat stanj z jasnimi pravili:
   - rezultat je mogoce vnesti samo na tekmi v stanju PRIPRAVLJENA ali V_IGRI
     in samo, dokler je dogodek V_TEKU,
   - vnos na ze KONCANO tekmo je zavrnjen; zanjo je popraviRezultat, ki sme
     zamenjati tudi zmagovalca (PoslediceIzidaStoritev) in sam preracuna rating,
   - ob koncu tekme se (enkrat!) obracuna rating, izvede napredovanje po mrezi
     in po zadnji tekmi zakljuci dogodek ter dodeli koncna mesta.

   EKIPNA TEKMA (dogodek EKIPNO, V28) izida ne dobi z vnosom, ampak iz svojega
   SRECANJA: postava in posamicne tekme tecejo v SrecanjeStoritev, ta pa ob
   koncu srecanja poklice zakljuciEkipnoTekmo. Neposredno sta dovoljena samo
   BREZ_BOJA in DISKVALIFIKACIJA - ekipa ni prisla oz. je bila izkljucena, in
   srecanja takrat ni bilo. Posledice (napredovanje, skupine, zakljucek) so
   iste kot pri tekmi posameznikov in zivijo na enem mestu (posledice). */
package si.turnirko.storitve;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import si.turnirko.dto.NizVnos;
import si.turnirko.dto.PopravekPredogledDto;
import si.turnirko.dto.VnosRezultata;
import si.turnirko.dto.VrsticaLestviceDto;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.izjeme.NeveljavenVnosIzjema;
import si.turnirko.izjeme.NiNajdenoIzjema;
import si.turnirko.modeli.Dogodek;
import si.turnirko.modeli.FazaTekme;
import si.turnirko.modeli.IzidTekme;
import si.turnirko.modeli.NacinPopravka;
import si.turnirko.modeli.Niz;
import si.turnirko.modeli.Prijava;
import si.turnirko.modeli.SistemTekmovanja;
import si.turnirko.modeli.StatusTekme;
import si.turnirko.modeli.StatusTekmovanja;
import si.turnirko.modeli.Tekma;
import si.turnirko.repozitoriji.DogodekRepozitorij;
import si.turnirko.repozitoriji.NizRepozitorij;
import si.turnirko.repozitoriji.PrijavaRepozitorij;
import si.turnirko.repozitoriji.TekmaRepozitorij;

@Service
public class TekmaStoritev {

    private final TekmaRepozitorij tekmaRepozitorij;
    private final NizRepozitorij nizRepozitorij;
    private final DogodekRepozitorij dogodekRepozitorij;
    private final PrijavaRepozitorij prijavaRepozitorij;
    private final RatingStoritev ratingStoritev;
    private final NapredovanjeStoritev napredovanjeStoritev;
    private final SkupineStoritev skupineStoritev;
    private final RazvrstitevStoritev razvrstitevStoritev;
    private final EkipneTekmeStoritev ekipneTekme;
    private final LastnistvoStoritev lastnistvo;
    private final PreracunRatingaStoritev preracunRatinga;
    private final SvRegijaStoritev svRegija;
    private final PoslediceIzidaStoritev poslediceIzida;
    private final Zaklepi zaklepi;
    private final ApplicationEventPublisher dogodki;

    public TekmaStoritev(TekmaRepozitorij tekmaRepozitorij,
                         NizRepozitorij nizRepozitorij,
                         DogodekRepozitorij dogodekRepozitorij,
                         PrijavaRepozitorij prijavaRepozitorij,
                         RatingStoritev ratingStoritev,
                         NapredovanjeStoritev napredovanjeStoritev,
                         SkupineStoritev skupineStoritev,
                         RazvrstitevStoritev razvrstitevStoritev,
                         EkipneTekmeStoritev ekipneTekme,
                         LastnistvoStoritev lastnistvo,
                         PreracunRatingaStoritev preracunRatinga,
                         SvRegijaStoritev svRegija,
                         PoslediceIzidaStoritev poslediceIzida,
                         Zaklepi zaklepi,
                         ApplicationEventPublisher dogodki) {
        this.tekmaRepozitorij = tekmaRepozitorij;
        this.nizRepozitorij = nizRepozitorij;
        this.dogodekRepozitorij = dogodekRepozitorij;
        this.prijavaRepozitorij = prijavaRepozitorij;
        this.ratingStoritev = ratingStoritev;
        this.napredovanjeStoritev = napredovanjeStoritev;
        this.skupineStoritev = skupineStoritev;
        this.razvrstitevStoritev = razvrstitevStoritev;
        this.ekipneTekme = ekipneTekme;
        this.lastnistvo = lastnistvo;
        this.preracunRatinga = preracunRatinga;
        this.svRegija = svRegija;
        this.poslediceIzida = poslediceIzida;
        this.zaklepi = zaklepi;
        this.dogodki = dogodki;
    }

    /* Vnese koncni rezultat tekme in sprozi vse posledice.

       Spremembe istega turnirja tecejo ena za drugo (Zaklepi): dve sosednji
       tekmi mreze, koncani hkrati, sicer vpisujeta zmagovalca v isto naslednjo
       tekmo, dva vnosa iste tekme pa bi oba prestala preverbo stanja. Zaklep
       se vzame PRED prvim branjem tekme. */
    @Transactional
    public Tekma vnesiRezultat(Long idTekme, VnosRezultata vnos) {
        return vnesi(idTekme, vnos, true);
    }

    /* Izid, ki ga je potrdil sodnik s svojim telefonom (S2): iste preverbe in
       posledice kot vnesiRezultat, BREZ preverbe lastnistva - sodnik ni
       prijavljen. Pravico mu da skrivnost v QR kodi listka (SkrivnostListka), ki
       jo preveri SodniskaBranjaStoritev, preden branje sploh nastane. Metoda je
       namenoma vidna samo paketu storitve: kontroler je ne more poklicati. */
    @Transactional
    Tekma vnesiRezultatSodnika(Long idTekme, VnosRezultata vnos) {
        return vnesi(idTekme, vnos, false);
    }

    private Tekma vnesi(Long idTekme, VnosRezultata vnos, boolean preveriLastnistvo) {
        zaklepi.zakleniTurnirPoTekmi(idTekme);
        if (preveriLastnistvo) {
            lastnistvo.preveriTurnirPoTekmi(idTekme);
        }
        Tekma tekma = tekmaRepozitorij.najdiZVsem(idTekme)
                .orElseThrow(() -> new NiNajdenoIzjema("Tekma z id " + idTekme + " ne obstaja."));
        if (!preveriLastnistvo && tekma.getDogodek().getTurnir().jeUvozen()) {
            // uvozeno tekmovanje je samo za branje - tudi za sodnika
            throw new DomenskaIzjema("Tekmovanje je uvoženo in samo za branje.");
        }

        preveriStanje(tekma);

        IzidTekme izid = vnos.izidTip() == null ? IzidTekme.IGRANO : vnos.izidTip();
        // stevilo nizov gre PRED preverbo izida: zmagovalec in tocke se preverjajo
        // proti tekmi; ce preverba odpove, se prepis razveljavi z vso transakcijo
        if (vnos.steviloNizov() != null) {
            nastaviSteviloNizov(tekma, vnos.steviloNizov());
        }
        if (tekma.getDogodek().jeEkipno()) {
            if (izid != IzidTekme.BREZ_BOJA && izid != IzidTekme.DISKVALIFIKACIJA) {
                throw new NeveljavenVnosIzjema("Izid ekipne tekme nastane iz srecanja: vpisi postavo"
                        + " in rezultate posamicnih tekem. Neposredno je mogoc samo izid brez boja.");
            }
            // srecanja ni bilo - ce je ze nastalo, se ni smelo zaceti
            ekipneTekme.odstraniNezacetoSrecanje(tekma.getId());
        }
        switch (izid) {
            case IGRANO -> vnesiIgrano(tekma, vnos);
            case BREZ_BOJA, DISKVALIFIKACIJA -> vnesiPosebenIzid(tekma, vnos, izid);
            case PREDAJA -> vnesiPredajo(tekma, vnos);
            case PROSTO -> throw new NeveljavenVnosIzjema(
                    "Prostega prehoda ni mogoce vnesti rocno - doloci ga zreb.");
        }

        tekma.setStatus(StatusTekme.KONCANA);
        tekmaRepozitorij.save(tekma);

        // Rating se obracuna samo za dejansko igrane tekme in le, ce turnir
        // steje v rating (organizator to izbere ob ustvarjanju; enako kot pri
        // ligi). Dvojice ne stejejo NIKOLI - izida para ni mogoce pripisati
        // posamezniku; isto pravilo velja za ligaske dvojice. Ekipna tekma sama
        // v rating ne gre - gredo njene posamicne tekme (SrecanjeStoritev).
        if ((izid == IzidTekme.IGRANO || izid == IzidTekme.PREDAJA)
                && !tekma.getDogodek().jeDvojice()
                && !tekma.getDogodek().jeEkipno()
                && tekma.getDogodek().getTurnir().getRaven().steje()) {
            ratingStoritev.obracunajZaTurnirsko(tekma);
        }

        posledice(tekma);
        return tekma;
    }

    /* POPRAVEK ze shranjenega rezultata.

       Zakaj sploh: rezultat se prepisuje s papirja, papir pa se bere z napako -
       vpisano 3:1 je bilo 3:2, tocke drugega niza sta zamenjani, napacna tekma
       je dobila izid. Del teh napak se pokaze sele cez nekaj dni, ko je turnir
       ze zakljucen. Doslej je bil edini izhod pustiti napako v bazi: vsak vnos
       na koncano tekmo je bil zavrnjen, rating pa se ni znal popraviti.

       Kaj popravek SME: izid v nizih, tocke po nizih, nacin zakljucka
       (odigrano / predaja / brez boja / diskvalifikacija) in ZMAGOVALCA. Prav
       zmagovalec se pri prepisu najlazje zamenja, zaklep je organizatorja pustil
       brez izhoda (SV regija, nov. 2026: napacen zmagovalec zadnje tekme veje).

       Zmagovalec ni le podatek o tekmi, ampak vozlisce tekmovanja. Kaj se zgodi s
       tistim, kar je po njem ze teklo, je zato izbira organizatorja, ki jo ta metoda
       dobi v `nacin` (PoslediceIzidaStoritev; vmesnik jo ponudi po predogledu).

       Posledice, ki jih popravek SPROZI:
       - posledice(tekma): mesta v koncani skupini in koncna mesta se dodelijo
         znova. Napredovanje v zaseden slot ne spremeni nicesar: zamenjan
         zmagovalec je tja ze vpisan (preusmeriNaslednje).
       - preracun ratinga od dneva te tekme naprej. Sam obracun te tekme ne
         zadosca: njen izid je vstopal v vse poznejse tekme obeh igralcev. */
    @Transactional
    public Tekma popraviRezultat(Long idTekme, VnosRezultata vnos) {
        return popraviRezultat(idTekme, vnos, null);
    }

    @Transactional
    public Tekma popraviRezultat(Long idTekme, VnosRezultata vnos, NacinPopravka zahtevanNacin) {
        zaklepi.zakleniTurnirPoTekmi(idTekme);
        lastnistvo.preveriTurnirPoTekmi(idTekme);
        Tekma tekma = najdiTekmo(idTekme);

        /* Vse se preveri, PREDEN se karkoli spremeni. Preklic po zapisu bi se
           zanasal na povrnitev transakcije, ta pa ob zunanji transakciji (npr. v
           testu) ni takojsnja - v seji bi ostala popravljena tekma. */
        IzidTekme izid = preveriVnosPopravka(tekma, vnos);
        PredvidenIzid nov = predvidenIzid(tekma, vnos, izid);
        PoslediceIzidaStoritev.Ocena ocena = poslediceIzida.oceni(tekma, nov.zaLestvico(tekma, vnos));
        NacinPopravka nacin = ocena.veljavenNacin(zahtevanNacin);
        boolean steje = stejeVRating(tekma);
        boolean drugacenIzid = nov.drugacenOd(tekma);

        // izprazni sejo, zato gre prvi, tekma pa se prebere znova
        int pobrisanihObracunov = poslediceIzida.pobrisiObracune(tekma, ocena, nacin);
        tekma = najdiTekmo(idTekme);
        poslediceIzida.pripravi(tekma, ocena, nacin);

        /* Stare tocke gredo, nove se pisejo od prvega niza naprej. Izbris se
           izpere TAKOJ: Hibernate sicer vstavke izvede pred izbrisi in nov prvi
           niz bi trcil ob starega (UNIQUE (id_tekma, zaporedna_st)). */
        nizRepozitorij.deleteAll(nizRepozitorij.findByTekmaIdOrderByZaporednaStAsc(idTekme));
        nizRepozitorij.flush();

        switch (izid) {
            case IGRANO -> vnesiIgrano(tekma, vnos);
            case BREZ_BOJA, DISKVALIFIKACIJA -> vnesiPosebenIzid(tekma, vnos, izid);
            case PREDAJA -> vnesiPredajo(tekma, vnos);
            case PROSTO -> throw new NeveljavenVnosIzjema(
                    "Prostega prehoda ni mogoce vnesti rocno - doloci ga zreb.");
        }
        tekmaRepozitorij.save(tekma);

        if (ocena.zamenjanZmagovalec()) {
            poslediceIzida.preusmeriNaslednje(tekma, nacin);
        }
        poslediceIzida.uskladiPrenesene(tekma);
        if (drugacenIzid) {
            poslediceIzida.razveljaviUradniRed(tekma);
        }

        posledice(tekma);
        if (steje || pobrisanihObracunov > 0) {
            preracunRatinga.preracunajPoPopravku(RatingStoritev.casTurnirskeTekme(tekma));
        }
        // branje listkov popravi oznake stevk listkov te tekme (F6.1), sele po potrditvi
        dogodki.publishEvent(new IzidTekmePopravljen(idTekme));
        // preracun izprazni sejo, odgovor pa bere igralce tekme
        return najdiTekmo(idTekme);
    }

    /* Kaj bi popravek naredil - nic se ne zapise. Preverbe so iste kot pri popravku,
       zato se napacen vnos pokaze ze tu in ne sele po potrditvi. */
    @Transactional(readOnly = true)
    public PopravekPredogledDto predogledPopravka(Long idTekme, VnosRezultata vnos) {
        lastnistvo.preveriTurnirPoTekmi(idTekme);
        Tekma tekma = najdiTekmo(idTekme);
        IzidTekme izid = preveriVnosPopravka(tekma, vnos);
        PredvidenIzid nov = predvidenIzid(tekma, vnos, izid);
        PoslediceIzidaStoritev.Ocena ocena = poslediceIzida.oceni(tekma, nov.zaLestvico(tekma, vnos));
        return poslediceIzida.predogled(tekma, ocena, nov.zmagovalec(), stejeVRating(tekma));
    }

    private Tekma najdiTekmo(Long idTekme) {
        return tekmaRepozitorij.najdiZVsem(idTekme)
                .orElseThrow(() -> new NiNajdenoIzjema("Tekma z id " + idTekme + " ne obstaja."));
    }

    /* Enako pravilo kot ob vnosu: posamicna tekma tekmovanja, ki steje. */
    private static boolean stejeVRating(Tekma tekma) {
        return !tekma.getDogodek().jeDvojice()
                && !tekma.getDogodek().jeEkipno()
                && tekma.getDogodek().getTurnir().getRaven().steje();
    }

    private static IzidTekme preveriVnosPopravka(Tekma tekma, VnosRezultata vnos) {
        preveriPopravek(tekma);
        // stevilo nizov je del izida, ki je tekma ze odigrala - popravek ga ne prepisuje
        if (vnos.steviloNizov() != null) {
            throw new DomenskaIzjema("Stevilo nizov se ob popravku ne spreminja - popravi izid.");
        }
        return vnos.izidTip() == null ? IzidTekme.IGRANO : vnos.izidTip();
    }

    /* Izid, ki bi ga vnos zapisal: zmagovalec in dobljeni nizi na vsaki strani. */
    private record PredvidenIzid(Prijava zmagovalec, int nizi1, int nizi2) {

        /* Drug zmagovalec ali drugi nizi; popravek samo tock po nizih izida ne spremeni. */
        boolean drugacenOd(Tekma tekma) {
            return nizi1 != tekma.getDobljeniNizi1() || nizi2 != tekma.getDobljeniNizi2()
                    || !zmagovalec.getId().equals(tekma.getZmagovalec().getId());
        }

        RazvrstitevStoritev.NadomestniIzid zaLestvico(Tekma tekma, VnosRezultata vnos) {
            return new RazvrstitevStoritev.NadomestniIzid(
                    tekma.getId(), nizi1, nizi2, zmagovalec.getId(), vnos.nizi());
        }
    }

    /* Kaj bi vnos zapisal - brez spreminjanja tekme, z vsemi preverbami vnosa. */
    private static PredvidenIzid predvidenIzid(Tekma tekma, VnosRezultata vnos, IzidTekme izid) {
        return switch (izid) {
            case IGRANO -> {
                preveriIgrano(tekma, vnos);
                yield new PredvidenIzid(
                        vnos.dobljeniNizi1() > vnos.dobljeniNizi2() ? tekma.getPrijava1() : tekma.getPrijava2(),
                        vnos.dobljeniNizi1(), vnos.dobljeniNizi2());
            }
            case BREZ_BOJA, DISKVALIFIKACIJA -> {
                Prijava zmagovalec = zahtevajZmagovalca(tekma, vnos);
                boolean prviZmagal = zmagovalec.getId().equals(tekma.getPrijava1().getId());
                int zaZmago = zmagZaIzid(tekma);
                yield new PredvidenIzid(zmagovalec, prviZmagal ? zaZmago : 0, prviZmagal ? 0 : zaZmago);
            }
            case PREDAJA -> {
                Prijava zmagovalec = zahtevajZmagovalca(tekma, vnos);
                preveriPredajo(tekma, vnos);
                yield new PredvidenIzid(zmagovalec,
                        vnos.dobljeniNizi1() == null ? 0 : vnos.dobljeniNizi1(),
                        vnos.dobljeniNizi2() == null ? 0 : vnos.dobljeniNizi2());
            }
            case PROSTO -> throw new NeveljavenVnosIzjema(
                    "Prostega prehoda ni mogoce vnesti rocno - doloci ga zreb.");
        };
    }

    /* Kaj mora drzati, da je popravek sploh popravek vpisa. */
    private static void preveriPopravek(Tekma tekma) {
        if (tekma.getStatus() != StatusTekme.KONCANA) {
            throw new DomenskaIzjema("Popraviti je mogoce samo koncano tekmo -"
                    + " tej rezultat se ni bil vnesen.");
        }
        if (tekma.getDogodek().jeEkipno()) {
            throw new DomenskaIzjema("Izid ekipne tekme nastane iz zapisnika srecanja -"
                    + " popravi posamicno tekmo v njem.");
        }
        if (tekma.jePrenesena()) {
            throw new DomenskaIzjema("Ta tekma nosi izid iz predtekmovanja in se ni bila"
                    + " odigrana - popravi izvorno tekmo.");
        }
        if (tekma.getIzidTip() == IzidTekme.PROSTO) {
            throw new DomenskaIzjema("Prosti prehod ni vpisan rezultat - doloci ga zreb.");
        }
        if (tekma.getZmagovalec() == null || tekma.getPrijava1() == null || tekma.getPrijava2() == null) {
            throw new DomenskaIzjema("Tekma nima obeh udelezencev oz. zmagovalca.");
        }
    }

    /* Ekipna tekma se je zacela: srecanje ima postavo. Enako stanje kot tekma
       posameznikov, ki je na mizi. */
    @Transactional
    public void oznaciVIgri(Long idTekme) {
        tekmaRepozitorij.findById(idTekme).ifPresent(t -> {
            if (t.getStatus() == StatusTekme.PRIPRAVLJENA) {
                t.setStatus(StatusTekme.V_IGRI);
                tekmaRepozitorij.save(t);
            }
        });
    }

    /* Izid ekipne tekme iz koncanega srecanja: dobljene posamicne tekme vsake
       ekipe. Domaca ekipa srecanja je ekipa prve prijave tekme (tako srecanje
       nastane v EkipneTekmeStoritev), zato stevila sledita strani tekme. */
    @Transactional
    public void zakljuciEkipnoTekmo(Long idTekme, int dobljene1, int dobljene2) {
        Tekma tekma = tekmaRepozitorij.najdiZVsem(idTekme)
                .orElseThrow(() -> new NiNajdenoIzjema("Tekma z id " + idTekme + " ne obstaja."));
        if (tekma.getStatus() == StatusTekme.KONCANA) {
            return;
        }
        if (dobljene1 == dobljene2) {
            throw new DomenskaIzjema("Ekipna tekma turnirja se ne more koncati neodloceno"
                    + " - dogodek potrebuje prag zmag za srecanje.");
        }
        tekma.setDobljeniNizi1(dobljene1);
        tekma.setDobljeniNizi2(dobljene2);
        tekma.setIzidTip(IzidTekme.IGRANO);
        tekma.setZmagovalec(dobljene1 > dobljene2 ? tekma.getPrijava1() : tekma.getPrijava2());
        tekma.setStatus(StatusTekme.KONCANA);
        tekmaRepozitorij.save(tekma);
        posledice(tekma);
    }

    /* Kar sledi vsaki koncani tekmi turnirja - v tem vrstnem redu:
       napredovanje po mrezi, skupinski del (mesta, izlocilni del, finalne
       skupine) in sele nato zakljucek dogodka, sicer bi se dogodek predcasno
       zakljucil. Nove ekipne tekme z obema ekipama dobijo srecanje. */
    private void posledice(Tekma tekma) {
        // izlocilni del: zmagovalec (ali porazenec) napreduje po povezavah
        napredovanjeStoritev.razsiriIzKoncane(tekma);

        // skupinski del: dodeli mesta v koncani skupini in - ko so vse
        // skupine odigrane - zgeneriraj izlocilno mrezo oz. finalne skupine
        Dogodek dogodek = tekma.getDogodek();
        if (dogodek.getSistemTekmovanja().imaSkupine() && tekma.getFaza() == FazaTekme.SKUPINA) {
            skupineStoritev.obKoncaniSkupinski(tekma);
        }
        if (dogodek.jeEkipno()) {
            ekipneTekme.zagotoviSrecanja(dogodek.getId());
        }

        zakljuciDogodekCeKoncan(dogodek.getId(), dogodek.getSistemTekmovanja());
    }

    /* Odstop igralca med tekmovanjem (poskodba, odhod pred koncem).
       Ze odigrane tekme obveljajo - njihovi rezultati in rating ostanejo
       nedotaknjeni -, preostale pa dobijo nasprotniki brez boja.

       Zavestno je izbran izid BREZ_BOJA in ne PREDAJA: te tekme niso bile
       nikoli odigrane, zato se rating NE sme obracunati. Nasprotnik bi sicer
       dobil tocke ratinga za tekmo, ki je ni igral, kar bi popacilo lestvico.
       Na lestvici skupine tekma normalno steje kot njegova zmaga. */
    @Transactional
    public Prijava odstopiIgralca(Long idPrijave) {
        zaklepi.zakleniTurnirPoPrijavi(idPrijave);
        lastnistvo.preveriTurnirPoPrijavi(idPrijave);
        Prijava prijava = prijavaRepozitorij.najdiZIgralcem(idPrijave)
                .orElseThrow(() -> new NiNajdenoIzjema("Prijava z id " + idPrijave + " ne obstaja."));
        Dogodek dogodek = prijava.getDogodek();

        if (dogodek.getStatus() != StatusTekmovanja.V_TEKU) {
            throw new DomenskaIzjema("Odstop je mogoc samo, dokler tekmovanje tece."
                    + " Pred zrebom igralca odjavi.");
        }
        if (prijava.getStatus() != Prijava.StatusPrijave.PRIJAVLJEN) {
            throw new DomenskaIzjema("Tekmovalec ne nastopa na tem dogodku (stanje: "
                    + prijava.getStatus() + ").");
        }
        prijava.setStatus(Prijava.StatusPrijave.ODSTOPIL);
        prijavaRepozitorij.save(prijava);

        List<Tekma> brezBoja = new ArrayList<>();
        for (Tekma tekma : tekmaRepozitorij.najdiZaDogodek(dogodek.getId())) {
            if (tekma.getStatus() == StatusTekme.KONCANA) {
                continue; // ze odigrana - obvelja taka, kot je
            }
            boolean prvi = jeIstaPrijava(tekma.getPrijava1(), idPrijave);
            boolean drugi = jeIstaPrijava(tekma.getPrijava2(), idPrijave);
            if (!prvi && !drugi) {
                continue;
            }
            Prijava nasprotnik = prvi ? tekma.getPrijava2() : tekma.getPrijava1();
            if (nasprotnik == null) {
                continue; // nasprotnik se ni znan (tekma visjega kola v mrezi)
            }
            if (dogodek.jeEkipno()) {
                ekipneTekme.odstraniNezacetoSrecanje(tekma.getId());
            }

            int zaZmago = zmagZaIzid(tekma);
            tekma.setDobljeniNizi1(prvi ? 0 : zaZmago);
            tekma.setDobljeniNizi2(prvi ? zaZmago : 0);
            tekma.setIzidTip(IzidTekme.BREZ_BOJA);
            tekma.setZmagovalec(nasprotnik);
            tekma.setStatus(StatusTekme.KONCANA);
            brezBoja.add(tekma);
        }
        tekmaRepozitorij.saveAll(brezBoja);

        // iste posledice kot pri rocnem vnosu - le rating izostane
        for (Tekma tekma : brezBoja) {
            napredovanjeStoritev.razsiriIzKoncane(tekma);
        }
        if (dogodek.getSistemTekmovanja().imaSkupine() && !brezBoja.isEmpty()) {
            skupineStoritev.obKoncaniSkupinski(brezBoja.get(brezBoja.size() - 1));
        }
        if (dogodek.jeEkipno()) {
            ekipneTekme.zagotoviSrecanja(dogodek.getId());
        }
        zakljuciDogodekCeKoncan(dogodek.getId(), dogodek.getSistemTekmovanja());

        return prijava;
    }

    private static boolean jeIstaPrijava(Prijava stran, Long idPrijave) {
        return stran != null && stran.getId().equals(idPrijave);
    }

    /* Koliko "nizov" dobi zmagovalec izida brez boja: pri tekmi posameznikov
       nizi za zmago, pri ekipni tekmi posamicne tekme za zmago srecanja. */
    private static int zmagZaIzid(Tekma tekma) {
        Dogodek dogodek = tekma.getDogodek();
        if (!dogodek.jeEkipno()) {
            return tekma.nizovZaZmago();
        }
        return dogodek.getZmagZaSrecanje() != null
                ? dogodek.getZmagZaSrecanje()
                : dogodek.getFormatSrecanja().stTekem() / 2 + 1;
    }

    /* Organizator lahko tekmo prepise na drugo stevilo nizov kot dogodek.
       Pri ekipnem dogodku nize doloca dogodek prek pravil srecanja, zato
       posamezni tekmi tam ni kaj prepisovati. */
    private static void nastaviSteviloNizov(Tekma tekma, int steviloNizov) {
        if (tekma.getDogodek().jeEkipno()) {
            throw new NeveljavenVnosIzjema("Pri ekipnem dogodku stevilo nizov doloca dogodek,"
                    + " ne posamezna tekma.");
        }
        NiziPravila.preveriSteviloNizov(steviloNizov);
        tekma.setSteviloNizov(steviloNizov);
    }

    /* Preveri, ali je tekmo v trenutnem stanju sploh dovoljeno vnasati. */
    private void preveriStanje(Tekma tekma) {
        if (tekma.getDogodek().getStatus() != StatusTekmovanja.V_TEKU) {
            throw new DomenskaIzjema("Dogodek ni v teku - vnos rezultatov ni mogoc.");
        }
        switch (tekma.getStatus()) {
            case KONCANA -> throw new DomenskaIzjema(
                    "Tekma je ze koncana - njen rezultat se popravi (PUT /tekme/{id}/rezultat).");
            case CAKA -> throw new DomenskaIzjema(
                    "Tekma se caka na igralce iz prejsnjih kol.");
            default -> { /* PRIPRAVLJENA ali V_IGRI - v redu */ }
        }
        if (tekma.getPrijava1() == null || tekma.getPrijava2() == null) {
            throw new DomenskaIzjema("Tekma se nima obeh udelezencev.");
        }
    }

    /* Normalno odigrana tekma: preveri nize in po zelji tocke po nizih. */
    private void vnesiIgrano(Tekma tekma, VnosRezultata vnos) {
        preveriIgrano(tekma, vnos);
        int nizi1 = vnos.dobljeniNizi1();
        int nizi2 = vnos.dobljeniNizi2();

        tekma.setDobljeniNizi1(nizi1);
        tekma.setDobljeniNizi2(nizi2);
        tekma.setIzidTip(IzidTekme.IGRANO);
        tekma.setZmagovalec(nizi1 > nizi2 ? tekma.getPrijava1() : tekma.getPrijava2());

        shraniTockeNizov(tekma, vnos);
    }

    /* Veljavnost odigrane tekme - brez spreminjanja tekme, zato jo lahko predogled
       popravka poklice, preden je kaj zapisano. */
    /* Vidno paketu: sodnikov izid pri predpregledu (S2) se preveri enako, ceprav se
       se ne zapise (SodniskaBranjaStoritev). */
    static void preveriIgrano(Tekma tekma, VnosRezultata vnos) {
        Integer nizi1 = vnos.dobljeniNizi1();
        Integer nizi2 = vnos.dobljeniNizi2();
        if (nizi1 == null || nizi2 == null) {
            throw new NeveljavenVnosIzjema("Manjkata dobljena niza (dobljeniNizi1, dobljeniNizi2).");
        }
        if (nizi1 < 0 || nizi2 < 0) {
            throw new NeveljavenVnosIzjema("Stevilo dobljenih nizov ne sme biti negativno.");
        }
        if (nizi1.equals(nizi2)) {
            throw new NeveljavenVnosIzjema("Neodlocen izid ni mogoc.");
        }

        int zaZmago = tekma.nizovZaZmago();
        int zmagovalcevi = Math.max(nizi1, nizi2);
        int porazencevi = Math.min(nizi1, nizi2);
        if (zmagovalcevi != zaZmago) {
            throw new NeveljavenVnosIzjema("Zmagovalec mora dobiti natanko " + zaZmago
                    + " nizov (najboljsi od " + tekma.getSteviloNizov() + ").");
        }
        if (porazencevi >= zaZmago) {
            throw new NeveljavenVnosIzjema("Porazenec ima prevec dobljenih nizov.");
        }
        // tocke po nizih so za klubske turnirje neobvezne
        if (vnos.nizi() != null && !vnos.nizi().isEmpty()) {
            NiziPravila.preveri(vnos.nizi(), nizi1, nizi2, zaZmago);
        }
    }

    /* Vnesene tocke po nizih shrani; preveril jih je preveriIgrano. */
    private void shraniTockeNizov(Tekma tekma, VnosRezultata vnos) {
        List<NizVnos> nizi = vnos.nizi();
        if (nizi == null || nizi.isEmpty()) {
            return;
        }

        int zaporedna = 1;
        for (NizVnos niz : nizi) {
            nizRepozitorij.save(new Niz(tekma, zaporedna, niz.tocke1(), niz.tocke2()));
            zaporedna++;
        }
    }

    /* Brez boja (w.o.) ali diskvalifikacija: zmagovalec dobi vse nize (pri
       ekipni tekmi posamicne tekme za zmago srecanja), rating se NE obracuna. */
    private void vnesiPosebenIzid(Tekma tekma, VnosRezultata vnos, IzidTekme izid) {
        Prijava zmagovalec = zahtevajZmagovalca(tekma, vnos);
        int zaZmago = zmagZaIzid(tekma);
        boolean prviZmagal = zmagovalec.getId().equals(tekma.getPrijava1().getId());
        tekma.setDobljeniNizi1(prviZmagal ? zaZmago : 0);
        tekma.setDobljeniNizi2(prviZmagal ? 0 : zaZmago);
        tekma.setIzidTip(izid);
        tekma.setZmagovalec(zmagovalec);
    }

    /* Predaja med igro: delni rezultat ostane, rating SE obracuna. */
    private void vnesiPredajo(Tekma tekma, VnosRezultata vnos) {
        Prijava zmagovalec = zahtevajZmagovalca(tekma, vnos);
        preveriPredajo(tekma, vnos);
        tekma.setDobljeniNizi1(vnos.dobljeniNizi1() == null ? 0 : vnos.dobljeniNizi1());
        tekma.setDobljeniNizi2(vnos.dobljeniNizi2() == null ? 0 : vnos.dobljeniNizi2());
        tekma.setIzidTip(IzidTekme.PREDAJA);
        tekma.setZmagovalec(zmagovalec);
    }

    private static void preveriPredajo(Tekma tekma, VnosRezultata vnos) {
        int nizi1 = vnos.dobljeniNizi1() == null ? 0 : vnos.dobljeniNizi1();
        int nizi2 = vnos.dobljeniNizi2() == null ? 0 : vnos.dobljeniNizi2();
        int zaZmago = tekma.nizovZaZmago();
        if (nizi1 < 0 || nizi2 < 0 || nizi1 >= zaZmago || nizi2 >= zaZmago) {
            throw new NeveljavenVnosIzjema(
                    "Pri predaji mora biti delni rezultat pred koncem tekme (manj kot "
                            + zaZmago + " dobljenih nizov).");
        }
    }

    private static Prijava zahtevajZmagovalca(Tekma tekma, VnosRezultata vnos) {
        Integer stran = vnos.zmagovalecStran();
        if (stran == null || (stran != 1 && stran != 2)) {
            throw new NeveljavenVnosIzjema(
                    "Za ta izid je treba navesti zmagovalca (zmagovalecStran: 1 ali 2).");
        }
        return stran == 1 ? tekma.getPrijava1() : tekma.getPrijava2();
    }

    /* Ko so vse tekme dogodka koncane: dogodek zakljuci in dodeli koncna
       mesta. Pri izlocilnem in skupinskem sistemu iz finala izlocilne mreze
       (in tekme za 3. mesto), pri kroznem iz koncne lestvice, pri skupinah za
       mesta iz finalnih skupin.
       Dogodek se nalozi sveze iz baze, ker so atomarne posodobitve
       napredovanja lahko medtem ocistile sejo (stara referenca bi bila
       odklopljena in sprememba statusa bi se tiho izgubila). */
    private void zakljuciDogodekCeKoncan(Long idDogodka, SistemTekmovanja sistem) {
        long nedokoncanih = tekmaRepozitorij.countByDogodekIdAndStatusNot(
                idDogodka, StatusTekme.KONCANA);
        if (nedokoncanih > 0) {
            return;
        }
        // skupine za mesta: po predtekmovanju morajo nastati finalne skupine -
        // dokler jih ni, dogodek ni koncan, ceprav so vse obstojece tekme odigrane
        if (sistem == SistemTekmovanja.SKUPINE_ZA_MESTA && !skupineStoritev.imaFinalneSkupine(idDogodka)) {
            return;
        }
        // skupine + izlocilni: dokler organizator ni izbral izlocilnega dela (zreb ali
        // rocni vpis), ni koncano, ceprav so vse skupinske tekme odigrane
        if (sistem == SistemTekmovanja.SKUPINE_IZLOCILNI && !skupineStoritev.imaIzlocilniDel(idDogodka)) {
            return;
        }
        // SV regija: skupine vseh nivojev so odigrane, a zrebi nivojev morajo biti zgrajeni
        if (sistem == SistemTekmovanja.SV_REGIJA && !svRegija.vsiZrebiZgrajeni(idDogodka)) {
            return;
        }

        Dogodek dogodek = dogodekRepozitorij.findById(idDogodka).orElseThrow();
        dogodek.setStatus(StatusTekmovanja.ZAKLJUCEN);

        switch (sistem) {
            case KROZNI -> dodeliMestaIzLestvice(idDogodka);
            // Format TOP: skupine so rangi (A je mocnejsa od B), zato skupne
            // razvrstitve 1..N cez skupine ni - vsaka skupina obdrzi svojo
            // lestvico (mesto v skupini dodeli SkupineStoritev).
            case SKUPINE -> { }
            case IZLOCILNI, SKUPINE_IZLOCILNI -> dodeliMestaIzFinala(idDogodka);
            case SKUPINE_ZA_MESTA -> skupineStoritev.dodeliMestaIzFinalnihSkupin(idDogodka);
            // vsaka tekma zreba nosi mesti zmagovalca in porazenca
            case SV_REGIJA -> svRegija.dodeliKoncnaMesta(idDogodka);
        }
    }

    /* Izlocilni in skupinski sistem: 1. in 2. mesto iz finala glavne mreze,
       3. in 4. iz tekme za 3. mesto, ce jo dogodek ima. Stara mesta gredo najprej:
       po popravku zmagovalca v zgodnjem kolu bi igralec, ki finala ni vec igral,
       sicer obdrzal svoje mesto. */
    private void dodeliMestaIzFinala(Long idDogodka) {
        prijavaRepozitorij.najdiZaDogodek(idDogodka).forEach(p -> p.setKoncnoMesto(null));
        List<Tekma> tekme = tekmaRepozitorij.najdiZaDogodek(idDogodka);
        tekme.stream()
                .filter(t -> t.getFaza() == FazaTekme.GLAVNI && t.getPozicija() == 1)
                .max(Comparator.comparingInt(Tekma::getKolo))
                .ifPresent(finale -> dodeliPar(finale, 1));
        tekme.stream()
                .filter(t -> t.getFaza() == FazaTekme.TOLAZILNI
                        && t.getVlogaIzvora1() == si.turnirko.modeli.VlogaIzvora.PORAZENEC
                        && t.getVlogaIzvora2() == si.turnirko.modeli.VlogaIzvora.PORAZENEC)
                .findFirst()
                .ifPresent(zaTretje -> dodeliPar(zaTretje, 3));
    }

    private static void dodeliPar(Tekma tekma, int boljseMesto) {
        if (tekma.getZmagovalec() != null) {
            tekma.getZmagovalec().setKoncnoMesto(boljseMesto);
            Prijava porazenec = tekma.porazenec();
            if (porazenec != null) {
                porazenec.setKoncnoMesto(boljseMesto + 1);
            }
        }
    }

    /* Krozni sistem: koncna mesta so kar mesta na skupni lestvici. */
    private void dodeliMestaIzLestvice(Long idDogodka) {
        List<Prijava> igralci = prijavaRepozitorij.najdiZaDogodek(idDogodka).stream()
                .filter(p -> p.getStatus() == Prijava.StatusPrijave.PRIJAVLJEN)
                .toList();
        List<Tekma> tekme = tekmaRepozitorij.najdiZaDogodek(idDogodka);
        List<VrsticaLestviceDto> lestvica = razvrstitevStoritev.lestvica(igralci, tekme);

        Map<Long, Prijava> poId = new HashMap<>();
        for (Prijava p : igralci) {
            poId.put(p.getId(), p);
        }
        for (VrsticaLestviceDto vrstica : lestvica) {
            Prijava p = poId.get(vrstica.idPrijave());
            if (p != null) {
                p.setKoncnoMesto(vrstica.mesto());
            }
        }
    }
}
