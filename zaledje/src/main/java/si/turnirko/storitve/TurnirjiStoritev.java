/* Zivljenjski cikel turnirjev in dogodkov ter prijave igralcev.
   Kljucno nacelo: statuse vedno doloca streznik; odjemalec le sprozi
   prehode (zacni, zakljuci), pravila pa se preverijo tukaj. */
package si.turnirko.storitve;

import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import si.turnirko.dto.DogodekVnos;
import si.turnirko.dto.TurnirVnos;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.izjeme.NeveljavenVnosIzjema;
import si.turnirko.izjeme.NiNajdenoIzjema;
import si.turnirko.modeli.Disciplina;
import si.turnirko.modeli.Dogodek;
import si.turnirko.modeli.Ekipa;
import si.turnirko.modeli.Igralec;
import si.turnirko.modeli.Prijava;
import si.turnirko.modeli.SistemTekmovanja;
import si.turnirko.modeli.Spol;
import si.turnirko.modeli.SpolKategorija;
import si.turnirko.modeli.RavenTekmovanja;
import si.turnirko.modeli.StatusTekmovanja;
import si.turnirko.modeli.Turnir;
import si.turnirko.modeli.Uporabnik;
import si.turnirko.modeli.Vloga;
import si.turnirko.repozitoriji.DogodekRepozitorij;
import si.turnirko.repozitoriji.EkipaRepozitorij;
import si.turnirko.repozitoriji.IgralecRepozitorij;
import si.turnirko.repozitoriji.KaderEkipeRepozitorij;
import si.turnirko.repozitoriji.KrajRepozitorij;
import si.turnirko.repozitoriji.PrijavaRepozitorij;
import si.turnirko.repozitoriji.TurnirRepozitorij;

@Service
public class TurnirjiStoritev {

    private final TurnirRepozitorij turnirRepozitorij;
    private final DogodekRepozitorij dogodekRepozitorij;
    private final KrajRepozitorij krajRepozitorij;
    private final IgralecRepozitorij igralecRepozitorij;
    private final PrijavaRepozitorij prijavaRepozitorij;
    private final EkipaRepozitorij ekipaRepozitorij;
    private final KaderEkipeRepozitorij kaderRepozitorij;
    private final LastnistvoStoritev lastnistvo;
    private final NarocninaStoritev narocnina;

    public TurnirjiStoritev(TurnirRepozitorij turnirRepozitorij,
                            DogodekRepozitorij dogodekRepozitorij,
                            KrajRepozitorij krajRepozitorij,
                            IgralecRepozitorij igralecRepozitorij,
                            PrijavaRepozitorij prijavaRepozitorij,
                            EkipaRepozitorij ekipaRepozitorij,
                            KaderEkipeRepozitorij kaderRepozitorij,
                            LastnistvoStoritev lastnistvo,
                            NarocninaStoritev narocnina) {
        this.turnirRepozitorij = turnirRepozitorij;
        this.dogodekRepozitorij = dogodekRepozitorij;
        this.krajRepozitorij = krajRepozitorij;
        this.igralecRepozitorij = igralecRepozitorij;
        this.prijavaRepozitorij = prijavaRepozitorij;
        this.ekipaRepozitorij = ekipaRepozitorij;
        this.kaderRepozitorij = kaderRepozitorij;
        this.lastnistvo = lastnistvo;
        this.narocnina = narocnina;
    }

    @Transactional
    public Turnir ustvari(TurnirVnos vnos) {
        Turnir turnir = new Turnir();
        nastaviPodatke(turnir, vnos);
        // organizator sme ustvariti samo toliko turnirjev na sezono, kolikor
        // dovoljuje njegov paket; admin ni organizator in sem ne pride
        Uporabnik jaz = lastnistvo.trenutni();
        if (jaz != null && jaz.getVloga() == Vloga.ORGANIZATOR) {
            narocnina.preveriOmejitevTurnirja(jaz);
        }
        // zabelezi lastnika (organizator oz. admin, ki ga ustvarja)
        lastnistvo.oznaciLastnika(turnir);
        // status vedno doloci streznik (PRIPRAVA je privzeti)
        return turnirRepozitorij.save(turnir);
    }

    /* Popravek imena, kraja, datumov, opomb in ravni turnirja. Dokler je turnir v
       pripravi, je to brez posledic: zreb tekme sele ustvari, raven pa tehta samo tekme.

       Status je dejanski (entiteta), ne prikazni - zreb pred datumom turnir na zaslonu
       se vedno kaze kot "V pripravi", a je ze V_TEKU in prijave so zaprte. */
    @Transactional
    public Turnir urediTurnir(Long idTurnirja, TurnirVnos vnos) {
        lastnistvo.preveriTurnirPoId(idTurnirja);
        Turnir turnir = najdiTurnir(idTurnirja);
        if (turnir.getStatus() != StatusTekmovanja.PRIPRAVA) {
            throw new DomenskaIzjema("Turnir je mogoce urejati samo, dokler je v pripravi.");
        }
        nastaviPodatke(turnir, vnos);
        return turnir;
    }

    /* Podatki turnirja, ki jih prinesejo ustvarjanje in popravek. Prazen kraj se pri
       popravku mora res izprazniti, zato ga nastavimo tudi na null. */
    private void nastaviPodatke(Turnir turnir, TurnirVnos vnos) {
        if (vnos.datumZacetka() != null && vnos.datumKonca() != null
                && vnos.datumKonca().isBefore(vnos.datumZacetka())) {
            throw new NeveljavenVnosIzjema("Datum konca ne sme biti pred datumom zacetka.");
        }
        turnir.setIme(vnos.ime().trim());
        if (vnos.postnaSt() != null) {
            turnir.setKraj(krajRepozitorij.findById(vnos.postnaSt())
                    .orElseThrow(() -> new NeveljavenVnosIzjema(
                            "Kraj s postno stevilko " + vnos.postnaSt() + " ne obstaja.")));
        } else {
            turnir.setKraj(null);
        }
        turnir.setDvorana(vnos.dvorana());
        turnir.setDatumZacetka(vnos.datumZacetka());
        turnir.setDatumKonca(vnos.datumKonca());
        turnir.setOpombe(vnos.opombe());
        // null = privzeto (tekme stejejo v rating)
        turnir.setRaven(vnos.raven() == null ? RavenTekmovanja.KLUBSKO : vnos.raven());
    }

    @Transactional
    public Dogodek dodajDogodek(Long idTurnirja, DogodekVnos vnos) {
        lastnistvo.preveriTurnirPoId(idTurnirja);
        Turnir turnir = najdiTurnir(idTurnirja);
        if (turnir.getStatus() == StatusTekmovanja.ZAKLJUCEN) {
            throw new DomenskaIzjema("Na zakljucen turnir ni mogoce dodajati dogodkov.");
        }
        Dogodek dogodek = new Dogodek();
        dogodek.setTurnir(turnir);
        dogodek.setIme(vnos.ime().trim());
        // disciplino dolocita organizator; null pomeni privzeto (POSAMICNO)
        if (vnos.disciplina() != null) {
            dogodek.setDisciplina(vnos.disciplina());
        }
        nastaviPravila(dogodek, vnos);
        return dogodekRepozitorij.save(dogodek);
    }

    /* Popravek imena in pravil dogodka. Dokler zreb ni narejen, je dogodek v pripravi
       in pravila se lahko popravijo - najpogostejsi razlog je napacna nastavitev ob
       vnosu (stevilo nizov, sistem, kategorija). Po zrebu se zaklenejo: iz pravil so
       nastale tekme, popravek pa bi jih tiho spremenil.

       Vnos je celotno novo stanje pravil in ga preverja enako kot ustvarjanje. Vrste
       dogodka (posamicno, dvojice, ekipno) ni mogoce spremeniti, ce so na dogodku
       ze prijave: prijava je igralec, par ali ekipa, in tega se ne da tiho pretvoriti. */
    @Transactional
    public Dogodek urediDogodek(Long idDogodka, DogodekVnos vnos) {
        lastnistvo.preveriTurnirPoDogodku(idDogodka);
        Dogodek dogodek = dogodekRepozitorij.najdiSTurnirjem(idDogodka)
                .orElseThrow(() -> new NiNajdenoIzjema("Dogodek z id " + idDogodka + " ne obstaja."));
        if (dogodek.getStatus() != StatusTekmovanja.PRIPRAVA) {
            throw new DomenskaIzjema("Dogodek je mogoce popravljati samo, dokler zreb ni narejen.");
        }
        List<Prijava> prijave = prijavaRepozitorij.najdiZaDogodek(idDogodka);

        Disciplina nova = vnos.disciplina() != null ? vnos.disciplina() : Disciplina.POSAMICNO;
        if (nova != dogodek.getDisciplina()) {
            if (dogodek.jeEkipno() || nova == Disciplina.EKIPNO) {
                throw new DomenskaIzjema("Ekipnega dogodka ni mogoce spremeniti v drugo vrsto"
                        + " ali obratno. Ustvari nov dogodek.");
            }
            if (!prijave.isEmpty()) {
                throw new DomenskaIzjema("Vrste dogodka ni mogoce spremeniti, ker so na dogodku"
                        + " ze prijave.");
            }
            dogodek.setDisciplina(nova);
        }
        dogodek.setIme(vnos.ime().trim());

        SpolKategorija staraKategorija = dogodek.getSpolKategorija();
        nastaviPravila(dogodek, vnos);
        // ekipe se po spolu preverjajo ob vpisu igralca v kader, popravka kategorije
        // pa ne preverjamo prek kadra - zato pri ekipnem dogodku ne dovolimo
        if (dogodek.jeEkipno() && dogodek.getSpolKategorija() != staraKategorija) {
            throw new DomenskaIzjema("Kategorije ekipnega dogodka ni mogoce spremeniti.");
        }
        preveriPrijaveNaPravila(dogodek, prijave);
        return dogodek;
    }

    /* Izbris pomotoma ustvarjene ali prazne kategorije. Turnir se zakljuci sele, ko so
       zakljucene vse, odvecna pa se brez tekem ne zakljuci nikoli - brez izbrisa bi
       turnir ostal odprt za vedno.

       Samo pred zrebom: z njim nastanejo tekme, iz njih izidi in rating. Dotlej se na
       kategorijo sklicujejo le prijave (tudi odjavljene - odjava je mehak izbris) in
       ekipe s kadrom, ki zunaj nje ne obstajajo. Vezi s Stupo (V85) pobrise baza sama. */
    @Transactional
    public void izbrisiDogodek(Long idDogodka) {
        lastnistvo.preveriTurnirPoDogodku(idDogodka);
        Dogodek dogodek = dogodekRepozitorij.najdiSTurnirjem(idDogodka)
                .orElseThrow(() -> new NiNajdenoIzjema("Dogodek z id " + idDogodka + " ne obstaja."));
        if (dogodek.getStatus() != StatusTekmovanja.PRIPRAVA) {
            throw new DomenskaIzjema("Kategorije »" + dogodek.getIme()
                    + "« ni mogoče izbrisati, ker je žreb že narejen.");
        }
        // prijava kaze na ekipo, zato gre prva
        prijavaRepozitorij.deleteAll(prijavaRepozitorij.najdiZaDogodek(idDogodka));
        List<Ekipa> ekipe = ekipaRepozitorij.najdiZaDogodek(idDogodka);
        for (Ekipa ekipa : ekipe) {
            kaderRepozitorij.deleteAll(kaderRepozitorij.najdiZaEkipo(ekipa.getId()));
        }
        ekipaRepozitorij.deleteAll(ekipe);
        dogodekRepozitorij.delete(dogodek);
    }

    /* Pravila dogodka, ki se po zrebu zaklenejo. Dodajanje in popravek jih preverjata
       enako. Polja, ki jih vnos ne pozna (skupine, format, tekma za 3. mesto), se
       najprej pocistijo: sicer bi popravek sistema pustil nastavitve prejsnjega. */
    private void nastaviPravila(Dogodek dogodek, DogodekVnos vnos) {
        NiziPravila.preveriSteviloNizov(vnos.privzetoSteviloNizov());
        dogodek.setSpolKategorija(vnos.spolKategorija());
        dogodek.setStarostnaKategorija(vnos.starostnaKategorija());
        dogodek.setPrivzetoSteviloNizov(vnos.privzetoSteviloNizov());
        dogodek.setPrijavnina(vnos.prijavnina());
        dogodek.setRokPrijave(vnos.rokPrijave());
        // sistem: null pomeni privzeto (IZLOCILNI)
        dogodek.setSistemTekmovanja(vnos.sistemTekmovanja() != null
                ? vnos.sistemTekmovanja() : SistemTekmovanja.IZLOCILNI);
        dogodek.setSteviloSkupin(null);
        dogodek.setVelikostSkupine(null);
        dogodek.setSteviloNivojev(null);
        dogodek.setFormatSrecanja(null);
        dogodek.setZmagZaSrecanje(null);
        dogodek.setTekmaZaTretjeMesto(false);
        preveriDisciplino(dogodek);
        nastaviEkipneNastavitve(dogodek, vnos);
        nastaviSkupinskeNastavitve(dogodek, vnos);
        if (Boolean.TRUE.equals(vnos.tekmaZaTretjeMesto())) {
            if (dogodek.getSistemTekmovanja() != SistemTekmovanja.IZLOCILNI
                    && dogodek.getSistemTekmovanja() != SistemTekmovanja.SKUPINE_IZLOCILNI) {
                throw new NeveljavenVnosIzjema("Tekma za 3. mesto je del izlocilne mreze.");
            }
            dogodek.setTekmaZaTretjeMesto(true);
        }
    }

    /* Prijave morajo ustrezati pravilom, ki veljajo po popravku: igralec po spolu sodi
       v kategorijo, par pa je mesan, ce je kategorija MESANO. Odjavljeni ne igrajo, zato
       jih ne preverjamo - ob ponovni prijavi se preverijo znova. Ekipe preskocimo, ker
       kategorije ekipnega dogodka sploh ne spreminjamo. */
    private void preveriPrijaveNaPravila(Dogodek dogodek, List<Prijava> prijave) {
        for (Prijava prijava : prijave) {
            if (prijava.jeEkipa() || prijava.getStatus() == Prijava.StatusPrijave.ODJAVLJEN) {
                continue;
            }
            preveriSpolZaKategorijo(prijava.getIgralec(), dogodek.getSpolKategorija());
            if (prijava.jePar()) {
                preveriSpolZaKategorijo(prijava.getIgralec2(), dogodek.getSpolKategorija());
                preveriMesanPar(dogodek, prijava.getIgralec(), prijava.getIgralec2());
            }
        }
    }

    /* Ekipni dogodek potrebuje format srecanja; prag zmag je privzeto
       polovica tekem formata + 1. Brez praga bi se srecanje s sodim stevilom
       tekem lahko koncalo neodloceno - ekipna tekma v mrezi ali skupini pa
       mora imeti zmagovalca. Drugi dogodki srecanj nimajo. */
    private void nastaviEkipneNastavitve(Dogodek dogodek, DogodekVnos vnos) {
        if (!dogodek.jeEkipno()) {
            if (vnos.formatSrecanja() != null || vnos.zmagZaSrecanje() != null) {
                throw new NeveljavenVnosIzjema("Format srecanja ima samo ekipni dogodek.");
            }
            return;
        }
        if (vnos.formatSrecanja() == null) {
            throw new NeveljavenVnosIzjema("Ekipni dogodek potrebuje format srecanja.");
        }
        int tekem = vnos.formatSrecanja().stTekem();
        int prag = vnos.zmagZaSrecanje() != null ? vnos.zmagZaSrecanje() : tekem / 2 + 1;
        if (prag < tekem / 2 + 1 || prag > tekem) {
            throw new NeveljavenVnosIzjema("Prag zmag za srecanje mora biti med " + (tekem / 2 + 1)
                    + " in " + tekem + " - sicer lahko zmagata obe ekipi ali nobena.");
        }
        Integer fiksni = vnos.formatSrecanja().fiksniPragZmag();
        if (fiksni != null && prag != fiksni) {
            throw new NeveljavenVnosIzjema("Format " + vnos.formatSrecanja() + " se igra do " + fiksni
                    + " zmag - prag zmag mora biti " + fiksni + ".");
        }
        dogodek.setFormatSrecanja(vnos.formatSrecanja());
        dogodek.setZmagZaSrecanje(prag);
    }

    /* Dvojice igrajo izkljucno izlocilno mrezo, "strogo mesano" pa je lastnost
       para in pri posamicnem dogodku ne pomeni nicesar - tam je odprta
       kategorija KDORKOLI. Isti dve pravili varuje CHECK v migraciji V14;
       tu sta zato, da organizator dobi razumljivo sporocilo namesto napake
       podatkovne baze. */
    private void preveriDisciplino(Dogodek dogodek) {
        if (dogodek.jeDvojice()
                && dogodek.getSistemTekmovanja() != SistemTekmovanja.IZLOCILNI) {
            throw new NeveljavenVnosIzjema(
                    "Dvojice se igrajo samo po izlocilnem sistemu (takojsnje izpadanje).");
        }
        if (dogodek.getSpolKategorija() == SpolKategorija.MESANO && !dogodek.jeDvojice()) {
            throw new NeveljavenVnosIzjema("Kategorija MESANO pomeni strogo mesan par in je"
                    + " mogoca samo pri dvojicah. Za odprt dogodek izberi KDORKOLI.");
        }
        if (dogodek.getSistemTekmovanja() == SistemTekmovanja.SV_REGIJA
                && (dogodek.jeDvojice() || dogodek.jeEkipno())) {
            throw new NeveljavenVnosIzjema(
                    "SV regija se igra posamično: v Skupine razvrsti jakost igralca.");
        }
    }

    /* Format TOP potrebuje stevilo skupin in velikost skupine - njun zmnozek
       pove, koliko najboljsih prijavljenih sploh igra. Pri drugih sistemih
       nastavitvi namenoma ostaneta prazni, da ne zavajata. */
    private void nastaviSkupinskeNastavitve(Dogodek dogodek, DogodekVnos vnos) {
        if (dogodek.getSistemTekmovanja() == SistemTekmovanja.SV_REGIJA) {
            // vse je neobvezno: brez nastavitev je nivo 4 skupine po 4 igralci, nivojev
            // pa toliko, kolikor dovoli stevilo prijav (SvRegijaStoritev.razrez)
            Integer skupin = vnos.steviloSkupin();
            Integer velikost = vnos.velikostSkupine();
            Integer nivojev = vnos.steviloNivojev();
            if (skupin != null && (skupin < 1 || skupin > SvRegijaStoritev.NAJVEC_SKUPIN)) {
                throw new NeveljavenVnosIzjema("Skupin v polni Skupini mora biti med 1 in "
                        + SvRegijaStoritev.NAJVEC_SKUPIN + ".");
            }
            if (velikost != null && (velikost < 2 || velikost > 24)) {
                throw new NeveljavenVnosIzjema("Velikost skupine mora biti med 2 in 24.");
            }
            if (nivojev != null && (nivojev < 1 || nivojev > SvRegijaStoritev.NAJVEC_NIVOJEV)) {
                throw new NeveljavenVnosIzjema("Število Skupin mora biti med 1 in "
                        + SvRegijaStoritev.NAJVEC_NIVOJEV + ".");
            }
            dogodek.setSteviloSkupin(skupin);
            dogodek.setVelikostSkupine(velikost);
            dogodek.setSteviloNivojev(nivojev);
            return;
        }
        if (vnos.steviloNivojev() != null) {
            throw new NeveljavenVnosIzjema("Skupine 1, 2 … ima samo sistem SV regija.");
        }
        if (dogodek.getSistemTekmovanja() == SistemTekmovanja.SKUPINE_ZA_MESTA) {
            // stevilo predtekmovalnih skupin je neobvezno - brez njega ga doloci zreb
            if (vnos.steviloSkupin() != null) {
                if (vnos.steviloSkupin() < 1 || vnos.steviloSkupin() > 26) {
                    throw new NeveljavenVnosIzjema("Stevilo skupin mora biti med 1 in 26.");
                }
                dogodek.setSteviloSkupin(vnos.steviloSkupin());
            }
            return;
        }
        if (dogodek.getSistemTekmovanja() != SistemTekmovanja.SKUPINE) {
            return;
        }
        Integer steviloSkupin = vnos.steviloSkupin();
        Integer velikostSkupine = vnos.velikostSkupine();
        if (steviloSkupin == null || velikostSkupine == null) {
            throw new NeveljavenVnosIzjema(
                    "Pri skupinskem sistemu sta stevilo skupin in velikost skupine obvezna.");
        }
        // zgornja meja skupin je nekdanja meja oznak A..Z; po 22. skupini oznake
        // nadaljujejo ZA, ZB ... (OznakaSkupine)
        if (steviloSkupin < 1 || steviloSkupin > 26) {
            throw new NeveljavenVnosIzjema("Stevilo skupin mora biti med 1 in 26.");
        }
        if (velikostSkupine < 2 || velikostSkupine > 24) {
            throw new NeveljavenVnosIzjema("Velikost skupine mora biti med 2 in 24.");
        }
        dogodek.setSteviloSkupin(steviloSkupin);
        dogodek.setVelikostSkupine(velikostSkupine);
    }

    @Transactional
    public Turnir zakljuci(Long idTurnirja) {
        lastnistvo.preveriTurnirPoId(idTurnirja);
        Turnir turnir = najdiTurnir(idTurnirja);
        List<Dogodek> nezakljuceni = dogodekRepozitorij.findByTurnirIdOrderByIdAsc(idTurnirja).stream()
                .filter(dogodek -> dogodek.getStatus() != StatusTekmovanja.ZAKLJUCEN)
                .toList();
        // pred statusom turnirja: »ni v teku« ne pove, katera kategorija ga drzi
        if (!nezakljuceni.isEmpty()) {
            throw new DomenskaIzjema(zaporaZakljucka(nezakljuceni));
        }
        if (turnir.getStatus() != StatusTekmovanja.V_TEKU) {
            throw new DomenskaIzjema("Zakljuciti je mogoce samo turnir, ki je v teku.");
        }
        turnir.setStatus(StatusTekmovanja.ZAKLJUCEN);
        return turnir;
    }

    /* Katere kategorije drzijo turnir odprt in kaj organizator naredi z njimi. Ista
       navodila pred klikom pokaze predal »Uredi turnir« (vmesnik, zakljucekTurnirja.ts). */
    private static String zaporaZakljucka(List<Dogodek> nezakljuceni) {
        List<Dogodek> brezZreba = nezakljuceni.stream()
                .filter(dogodek -> dogodek.getStatus() == StatusTekmovanja.PRIPRAVA).toList();
        List<Dogodek> neodigrani = nezakljuceni.stream()
                .filter(dogodek -> dogodek.getStatus() == StatusTekmovanja.V_TEKU).toList();
        StringBuilder sporocilo = new StringBuilder("Turnirja še ni mogoče zaključiti.");
        if (!brezZreba.isEmpty()) {
            sporocilo.append(" Brez žreba: ").append(imena(brezZreba)).append(brezZreba.size() == 1
                    ? ". Če je kategorija odveč, jo odpri in pod »Uredi dogodek« izbriši, sicer izvedi"
                            + " žreb in jo odigraj."
                    : ". Odvečne odpri in pod »Uredi dogodek« izbriši, za druge izvedi žreb in jih"
                            + " odigraj.");
        }
        if (!neodigrani.isEmpty()) {
            // po odigranih skupinah izidi ne manjkajo: izlocilni del izbere organizator
            boolean poSkupinah = neodigrani.stream()
                    .anyMatch(dogodek -> dogodek.getSistemTekmovanja() == SistemTekmovanja.SKUPINE_IZLOCILNI);
            sporocilo.append(" Ni še odigrano: ").append(imena(neodigrani))
                    .append(". Vpiši manjkajoče izide")
                    .append(poSkupinah ? ", po skupinah pa izberi izločilni del." : ".");
        }
        return sporocilo.toString();
    }

    private static String imena(List<Dogodek> dogodki) {
        return dogodki.stream().map(Dogodek::getIme).collect(Collectors.joining(", "));
    }

    /* Prijavi igralce na dogodek - vse ali nic (transakcija). */
    @Transactional
    public List<Prijava> prijaviIgralce(Long idDogodka, List<Long> idjiIgralcev) {
        lastnistvo.preveriTurnirPoDogodku(idDogodka);
        Dogodek dogodek = dogodekRepozitorij.najdiSTurnirjem(idDogodka)
                .orElseThrow(() -> new NiNajdenoIzjema("Dogodek z id " + idDogodka + " ne obstaja."));
        if (dogodek.getStatus() != StatusTekmovanja.PRIPRAVA) {
            throw new DomenskaIzjema("Prijave so mozne samo, dokler je dogodek v pripravi.");
        }
        if (dogodek.jeEkipno()) {
            throw new DomenskaIzjema("Na ekipni dogodek se prijavijo ekipe s kadrom, ne posamezni igralci.");
        }

        List<Prijava> nove = new ArrayList<>();
        for (Long idIgralca : idjiIgralcev) {
            Igralec igralec = igralecRepozitorij.najdiZVsem(idIgralca)
                    .orElseThrow(() -> new NiNajdenoIzjema("Igralec z id " + idIgralca + " ne obstaja."));
            if (igralec.isArhiviran()) {
                throw new DomenskaIzjema("Igralec " + igralec.polnoIme() + " je arhiviran.");
            }
            preveriSpolZaKategorijo(igralec, dogodek.getSpolKategorija());
            // Pri dvojicah je igralec lahko ze soigralec tujega para. Takrat
            // ga UNIQUE (dogodek, igralec) ne ustavi - njegova lastna vrstica
            // je ob povezavi para izginila -, zato ga poiscemo se v drugem
            // slotu; sicer bi na dogodku nastopal dvakrat.
            prijavaRepozitorij.najdiPoSoigralcu(idDogodka, idIgralca).ifPresent(par -> {
                throw new DomenskaIzjema("Igralec " + igralec.polnoIme()
                        + " je ze prijavljen v paru " + par.prikazanoIme() + ".");
            });
            Prijava obstojeca = prijavaRepozitorij.najdiZaDogodekInIgralca(idDogodka, idIgralca)
                    .orElse(null);
            if (obstojeca != null) {
                // Odjava je le mehak izbris (status ODJAVLJEN); ponovna prijava
                // zato obstojeci zapis vrne v igro, ne ustvari novega (UNIQUE
                // dogodek+igralec). Klub posnamemo znova - med odjavo in vrnitvijo
                // je igralec lahko prestopil. Drugi statusi so dejanske prijave.
                if (obstojeca.getStatus() != Prijava.StatusPrijave.ODJAVLJEN) {
                    throw new DomenskaIzjema("Igralec " + igralec.polnoIme() + " je ze prijavljen.");
                }
                obstojeca.setStatus(Prijava.StatusPrijave.PRIJAVLJEN);
                obstojeca.setKlubObPrijavi(igralec.getKlub());
                nove.add(obstojeca);
            } else {
                nove.add(prijavaRepozitorij.save(new Prijava(dogodek, igralec)));
            }
        }
        return nove;
    }

    /* Odjava je mozna samo pred zrebom; po zrebu bi pomenila predajo tekem. */
    @Transactional
    public Prijava odjavi(Long idPrijave) {
        lastnistvo.preveriTurnirPoPrijavi(idPrijave);
        // najdiZIgralcem: kontroler po koncu transakcije bere igralca in klub
        Prijava prijava = prijavaRepozitorij.najdiZIgralcem(idPrijave)
                .orElseThrow(() -> new NiNajdenoIzjema("Prijava z id " + idPrijave + " ne obstaja."));
        if (prijava.getDogodek().getStatus() != StatusTekmovanja.PRIPRAVA) {
            throw new DomenskaIzjema(
                    "Po zrebu odjava ni vec mozna - uporabi izid BREZ_BOJA na tekmah.");
        }
        // Odjava sestavljenega para bi tiho odjavila DVA igralca, od katerih
        // eden morda le isce novega soigralca. Razdruzitev je zato loceno
        // dejanje, ki ga mora organizator opraviti zavestno.
        if (prijava.jePar()) {
            throw new DomenskaIzjema("Prijava je par (" + prijava.prikazanoIme()
                    + "). Najprej ga razdruzi, nato odjavi posameznika.");
        }
        prijava.setStatus(Prijava.StatusPrijave.ODJAVLJEN);
        return prijava;
    }

    // ---------------------------------------------------------------------
    // Dvojice: sestavljanje in razdruzevanje parov
    // ---------------------------------------------------------------------

    /* Poveze dve prijavi istega dogodka v par: prva vrstica dobi soigralca,
       druga izgine. Vrstici sta pred zrebom brez sledi (nanju se ne sklicuje
       nobena tekma), zato je izbris pravi izbris in ne mehak - ostanek bi
       pomenil "prijavljen igralec", kar drugi igralec para ni.

       Vrstni red igralcev v paru je vrstni red prijave: kdor je prijavo
       oddal prej, je v paru prvi. */
    @Transactional
    public Prijava poveziVPar(Long idDogodka, Long idPrijave1, Long idPrijave2) {
        lastnistvo.preveriTurnirPoDogodku(idDogodka);
        Dogodek dogodek = dogodekRepozitorij.najdiSTurnirjem(idDogodka)
                .orElseThrow(() -> new NiNajdenoIzjema("Dogodek z id " + idDogodka + " ne obstaja."));
        if (!dogodek.jeDvojice()) {
            throw new DomenskaIzjema("Pare je mogoce sestavljati samo na dogodku dvojic.");
        }
        if (dogodek.getStatus() != StatusTekmovanja.PRIPRAVA) {
            throw new DomenskaIzjema("Pare je mogoce sestavljati samo, dokler je dogodek v pripravi.");
        }
        if (idPrijave1.equals(idPrijave2)) {
            throw new NeveljavenVnosIzjema("Par sestavljata dva razlicna igralca.");
        }

        Prijava prva = najdiZaPar(idDogodka, idPrijave1);
        Prijava druga = najdiZaPar(idDogodka, idPrijave2);
        preveriMesanPar(dogodek, prva.getIgralec(), druga.getIgralec());

        // prijavo z nizjim id-jem obdrzimo kot nosilca para (prej oddana
        // prijava), da je vrstni red imen ponovljiv
        Prijava nosilec = prva.getId() < druga.getId() ? prva : druga;
        Prijava vkljucena = nosilec == prva ? druga : prva;

        nosilec.nastaviSoigralca(vkljucena.getIgralec());
        // par je placan, ko sta placala oba - prijavnina je vezana na igralca
        nosilec.setPlacano(nosilec.isPlacano() && vkljucena.isPlacano());
        prijavaRepozitorij.delete(vkljucena);
        // izbris mora v bazo pred naslednjim branjem, sicer delni edinstveni
        // indeks (dogodek, igralec_2) trci ob se obstojeco vrstico
        prijavaRepozitorij.flush();
        return nosilec;
    }

    /* Razdruzi par nazaj v dve samostojni prijavi. Soigralec dobi novo
       vrstico - njegova stara je ob povezavi izginila. */
    @Transactional
    public List<Prijava> razdruziPar(Long idPrijave) {
        lastnistvo.preveriTurnirPoPrijavi(idPrijave);
        Prijava par = prijavaRepozitorij.najdiZIgralcem(idPrijave)
                .orElseThrow(() -> new NiNajdenoIzjema("Prijava z id " + idPrijave + " ne obstaja."));
        if (par.getDogodek().getStatus() != StatusTekmovanja.PRIPRAVA) {
            throw new DomenskaIzjema("Par je mogoce razdruziti samo, dokler je dogodek v pripravi.");
        }
        if (!par.jePar()) {
            throw new DomenskaIzjema("Ta prijava ni par.");
        }

        Igralec soigralec = par.getIgralec2();
        par.nastaviSoigralca(null);
        par.setStNosilca(null);
        // novi vrstici damo isti status kot paru: razdruzitev ne sme
        // odjavljenega igralca vrniti med prijavljene
        Prijava samostojna = new Prijava(par.getDogodek(), soigralec);
        samostojna.setStatus(par.getStatus());
        samostojna.setPlacano(par.isPlacano());
        prijavaRepozitorij.save(samostojna);
        return List.of(par, samostojna);
    }

    /* Prijava, ki jo je mogoce povezati v par: pravi dogodek, prijavljena
       in ne ze v paru. */
    private Prijava najdiZaPar(Long idDogodka, Long idPrijave) {
        Prijava prijava = prijavaRepozitorij.najdiZIgralcem(idPrijave)
                .orElseThrow(() -> new NiNajdenoIzjema("Prijava z id " + idPrijave + " ne obstaja."));
        if (!prijava.getDogodek().getId().equals(idDogodka)) {
            throw new NeveljavenVnosIzjema("Prijava " + idPrijave + " ni s tega dogodka.");
        }
        if (prijava.getStatus() != Prijava.StatusPrijave.PRIJAVLJEN) {
            throw new DomenskaIzjema("Igralec " + prijava.prikazanoIme()
                    + " ni prijavljen (stanje: " + prijava.getStatus() + ").");
        }
        if (prijava.jePar()) {
            throw new DomenskaIzjema(prijava.prikazanoIme() + " je ze par.");
        }
        return prijava;
    }

    /* Pri kategoriji MESANO mora par sestavljati en moski in ena zenska;
       druge kategorije so na sestavo para brezbrizne (spol posameznika je
       preveril ze vpis prijave). */
    private void preveriMesanPar(Dogodek dogodek, Igralec prvi, Igralec drugi) {
        if (dogodek.getSpolKategorija() != SpolKategorija.MESANO) {
            return;
        }
        if (prvi.getSpol() == drugi.getSpol()) {
            throw new DomenskaIzjema("Kategorija je mesane dvojice:"
                    + " par mora sestavljati en moski in ena zenska.");
        }
    }

    /* Na dogodek za moske smejo samo moski, za zenske samo zenske.
       MESANO je pravilo o SESTAVI PARA, ne o posamezniku - preveri ga
       preveriMesanPar ob povezavi -, KDORKOLI pa ne omejuje nicesar. */
    private void preveriSpolZaKategorijo(Igralec igralec, SpolKategorija kategorija) {
        boolean ustreza = switch (kategorija) {
            case MOSKI -> igralec.getSpol() == Spol.MOSKI;
            case ZENSKE -> igralec.getSpol() == Spol.ZENSKI;
            case MESANO, KDORKOLI -> true;
        };
        if (!ustreza) {
            throw new DomenskaIzjema("Igralec " + igralec.polnoIme()
                    + " po spolu ne ustreza kategoriji " + kategorija + ".");
        }
    }

    private Turnir najdiTurnir(Long id) {
        // s krajem, ker gre entiteta po koncu transakcije naravnost v DTO
        return turnirRepozitorij.najdiSKrajem(id)
                .orElseThrow(() -> new NiNajdenoIzjema("Turnir z id " + id + " ne obstaja."));
    }
}
