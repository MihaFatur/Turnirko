/* Koncne tocke za lige: konfiguracija, ekipe, kader, razpored, lestvica.
   Tanek adapter - vsa logika je v LigaStoritev / SrecanjeStoritev.
   Gost sme samo GET; mutacije zahtevajo administratorja (VarnostneNastavitve). */
package si.turnirko.kontrolerji;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;

import si.turnirko.dto.DodatnoKoloDto;
import si.turnirko.dto.EkipaDto;
import si.turnirko.dto.EkipaImeVnos;
import si.turnirko.dto.EkipaVnos;
import si.turnirko.dto.KaderIgralecDto;
import si.turnirko.dto.KaderVnos;
import si.turnirko.dto.KoncnicaDto;
import si.turnirko.dto.KvalifikacijePredlogDto;
import si.turnirko.dto.KvalifikacijeVnos;
import si.turnirko.dto.LestvicaDvojiceDto;
import si.turnirko.dto.LestvicaEkipeDto;
import si.turnirko.dto.LestvicaIgralcaLigeDto;
import si.turnirko.dto.LigaDto;
import si.turnirko.dto.LigaVnos;
import si.turnirko.dto.ParRazporedaDto;
import si.turnirko.dto.PrehodiVnos;
import si.turnirko.dto.RocniRazporedVnos;
import si.turnirko.dto.SrecanjeDto;
import si.turnirko.dto.StatistikaTekmovanjaDto;
import si.turnirko.dto.TekmaIgralcaLigeDto;
import si.turnirko.dto.TerminiVnos;
import si.turnirko.dto.VrstniRedEkipVnos;
import si.turnirko.dto.ZanimivostiNastavitveDto;
import si.turnirko.dto.ZanimivostiNastavitveVnos;
import si.turnirko.dto.VecerVnosi;
import si.turnirko.storitve.KoncnicaStoritev;
import si.turnirko.storitve.KvalifikacijeStoritev;
import si.turnirko.storitve.LigaStoritev;
import si.turnirko.storitve.SrecanjeStoritev;
import si.turnirko.storitve.StatistikaTekmovanjaStoritev;
import si.turnirko.storitve.ZanimivostiNastavitveStoritev;

@RestController
@RequestMapping("/api/v1/lige")
public class LigeKontroler {

    private final LigaStoritev ligaStoritev;
    private final SrecanjeStoritev srecanjeStoritev;
    private final StatistikaTekmovanjaStoritev statistikaTekmovanjaStoritev;
    private final KoncnicaStoritev koncnicaStoritev;
    private final KvalifikacijeStoritev kvalifikacijeStoritev;
    private final ZanimivostiNastavitveStoritev zanimivostiNastavitveStoritev;

    public LigeKontroler(LigaStoritev ligaStoritev, SrecanjeStoritev srecanjeStoritev,
                         StatistikaTekmovanjaStoritev statistikaTekmovanjaStoritev,
                         KoncnicaStoritev koncnicaStoritev,
                         KvalifikacijeStoritev kvalifikacijeStoritev,
                         ZanimivostiNastavitveStoritev zanimivostiNastavitveStoritev) {
        this.ligaStoritev = ligaStoritev;
        this.srecanjeStoritev = srecanjeStoritev;
        this.statistikaTekmovanjaStoritev = statistikaTekmovanjaStoritev;
        this.koncnicaStoritev = koncnicaStoritev;
        this.kvalifikacijeStoritev = kvalifikacijeStoritev;
        this.zanimivostiNastavitveStoritev = zanimivostiNastavitveStoritev;
    }

    // ---------- Liga ----------

    @GetMapping
    public List<LigaDto> seznam() {
        return ligaStoritev.vse();
    }

    @GetMapping("/{id}")
    public LigaDto najdi(@PathVariable Long id) {
        return ligaStoritev.najdi(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public LigaDto ustvari(@Valid @RequestBody LigaVnos vnos) {
        return ligaStoritev.ustvari(vnos);
    }

    @PutMapping("/{id}")
    public LigaDto uredi(@PathVariable Long id, @Valid @RequestBody LigaVnos vnos) {
        return ligaStoritev.uredi(id, vnos);
    }

    /* Prehodi (mesto v piramidi) so loceni od pravil: pravila se po generiranju
       razporeda zaklenejo, povezave med ligami pa ostanejo popravljive. */
    @PutMapping("/{id}/prehodi")
    public LigaDto nastaviPrehode(@PathVariable Long id, @Valid @RequestBody PrehodiVnos vnos) {
        return ligaStoritev.nastaviPrehode(id, vnos);
    }

    /* Privzeti nacin vodenja s tablicami (V91); ni pravilo tekmovanja, velja v vsakem
       stanju lige. */
    @PutMapping("/{id}/nacin-tablic")
    public LigaDto nastaviNacinTablic(@PathVariable Long id, @Valid @RequestBody VecerVnosi.Nacin vnos) {
        return ligaStoritev.nastaviNacinTablic(id, vnos.nacin());
    }

    /* Termini kol - iz istega razloga loceni od pravil: kolo se prestavi tudi
       sredi sezone. Odgovor so vsa srecanja lige, ker se je spremenil razpored. */
    @PutMapping("/{id}/termini")
    public List<SrecanjeDto> nastaviTermine(@PathVariable Long id, @Valid @RequestBody TerminiVnos vnos) {
        return ligaStoritev.nastaviTermine(id, vnos);
    }

    /* Kola, dodana na konec razporeda (V86). Samo za urejanje terminov, zato ni
       javno kot ostala branja lige (varnostna veriga + lastnistvo v storitvi). */
    @GetMapping("/{id}/dodatna-kola")
    public List<DodatnoKoloDto> dodatnaKola(@PathVariable Long id) {
        return ligaStoritev.dodatnaKola(id);
    }

    /* Izbor lig za domaco stran. Preklop in ne polje obrazca (PUT postavi,
       DELETE odstrani - isti par kot pri /domov/moje-lige), ker se liga na
       domaci strani zamenja tudi sredi sezone, ko so pravila ze zaklenjena.
       Samo ADMIN: domaca stran je izlozba zveze in ne posameznega kluba
       (omeji jo varnostna veriga). */
    @PutMapping("/{id}/na-domaci")
    public LigaDto postaviNaDomaco(@PathVariable Long id) {
        return ligaStoritev.nastaviNaDomaci(id, true);
    }

    @DeleteMapping("/{id}/na-domaci")
    public LigaDto umakniZDomace(@PathVariable Long id) {
        return ligaStoritev.nastaviNaDomaci(id, false);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void zbrisi(@PathVariable Long id) {
        ligaStoritev.zbrisi(id);
    }

    // ---------- Ekipe ----------

    @GetMapping("/{id}/ekipe")
    public List<EkipaDto> ekipe(@PathVariable Long id) {
        return ligaStoritev.ekipe(id);
    }

    @PostMapping("/{id}/ekipe")
    @ResponseStatus(HttpStatus.CREATED)
    public EkipaDto dodajEkipo(@PathVariable Long id, @Valid @RequestBody EkipaVnos vnos) {
        return ligaStoritev.dodajEkipo(id, vnos);
    }

    @DeleteMapping("/ekipe/{idEkipa}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void odstraniEkipo(@PathVariable Long idEkipa) {
        ligaStoritev.odstraniEkipo(idEkipa);
    }

    /* Samo ime in v vsakem stanju lige (za razliko od odstranitve, ki je
       vezana na pripravo) - glej LigaStoritev.preimenujEkipo. */
    @PutMapping("/ekipe/{idEkipa}/ime")
    public EkipaDto preimenujEkipo(@PathVariable Long idEkipa, @RequestBody EkipaImeVnos vnos) {
        return ligaStoritev.preimenujEkipo(idEkipa, vnos);
    }

    /* Jakostni vrstni red ekip (enakomerna razvrstitev). Svoja koncna tocka kot
       pri dogodkih: vrstni red se ne ureja po eni ekipi, ampak kot celota.
       Odgovor so vse ekipe lige, ker so se mesta prestevilcila vsem. */
    @PutMapping("/{id}/vrstni-red")
    public List<EkipaDto> shraniVrstniRedEkip(@PathVariable Long id,
                                              @Valid @RequestBody VrstniRedEkipVnos vnos) {
        return ligaStoritev.shraniVrstniRedEkip(id, vnos.idjiEkip());
    }

    // ---------- Kader ----------

    @GetMapping("/ekipe/{idEkipa}/kader")
    public List<KaderIgralecDto> kader(@PathVariable Long idEkipa) {
        return ligaStoritev.kader(idEkipa);
    }

    @PostMapping("/ekipe/{idEkipa}/kader")
    @ResponseStatus(HttpStatus.CREATED)
    public KaderIgralecDto dodajVKader(@PathVariable Long idEkipa, @Valid @RequestBody KaderVnos vnos) {
        return ligaStoritev.dodajVKader(idEkipa, vnos);
    }

    @DeleteMapping("/kader/{idKader}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void odstraniIzKadra(@PathVariable Long idKader) {
        ligaStoritev.odstraniIzKadra(idKader);
    }

    /* Vse tekme igralca v tej ligi (posamicne in dvojice), razteg v kadru ekipe. */
    @GetMapping("/{id}/igralci/{idIgralec}/tekme")
    public List<TekmaIgralcaLigeDto> tekmeIgralca(@PathVariable Long id, @PathVariable Long idIgralec) {
        return ligaStoritev.tekmeIgralca(id, idIgralec);
    }

    // ---------- Razpored, lestvica, srecanja ----------

    @PostMapping("/{id}/razpored")
    public List<SrecanjeDto> generirajRazpored(@PathVariable Long id) {
        ligaStoritev.generirajRazpored(id);
        return srecanjeStoritev.zaLigo(id);
    }

    /* Rocno vpisan razpored - druga pot do istega razporeda: pare je dolocil
       organizator (liga, ki se je doslej vodila na roke, ima zreb ze na
       papirju). Svoja pot in ne zastavica na zgornji, ker prinasa cel razpored. */
    @PostMapping("/{id}/razpored/rocni")
    public List<SrecanjeDto> rocniRazpored(@PathVariable Long id,
                                           @Valid @RequestBody RocniRazporedVnos vnos) {
        return ligaStoritev.rocniRazpored(id, vnos);
    }

    /* Predlog razporeda, kakrsnega bi sestavil zreb - brez zapisa. Iz njega
       vmesnik sestavi prazno mrezo za rocni vpis in jo na zahtevo napolni. */
    @GetMapping("/{id}/razpored/predlog")
    public List<ParRazporedaDto> predlogRazporeda(@PathVariable Long id) {
        return ligaStoritev.predlogRazporeda(id);
    }

    /* Razveljavitev razporeda: liga se vrne v pripravo. Mogoca je, dokler se
       nobeno srecanje se ni zacelo - prepis papirnatega zreba mora biti
       popravljiv, ne da bi organizator brisal ligo z ekipami in kadrom vred. */
    @DeleteMapping("/{id}/razpored")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void razveljaviRazpored(@PathVariable Long id) {
        ligaStoritev.razveljaviRazpored(id);
    }

    @GetMapping("/{id}/srecanja")
    public List<SrecanjeDto> srecanja(@PathVariable Long id) {
        return srecanjeStoritev.zaLigo(id);
    }

    @GetMapping("/{id}/lestvica")
    public List<LestvicaEkipeDto> lestvica(@PathVariable Long id) {
        return ligaStoritev.lestvica(id);
    }

    /* Lestvici posameznikov in dvojic te lige. Loceni koncni tocki in ne del
       /lestvica: stran ju nalozi sele, ko gledalec sklop odpre. */
    @GetMapping("/{id}/lestvica-igralcev")
    public List<LestvicaIgralcaLigeDto> lestvicaIgralcev(@PathVariable Long id) {
        return ligaStoritev.lestvicaIgralcev(id);
    }

    @GetMapping("/{id}/lestvica-dvojic")
    public List<LestvicaDvojiceDto> lestvicaDvojic(@PathVariable Long id) {
        return ligaStoritev.lestvicaDvojic(id);
    }

    /* Zavihek "Zanimivosti" lige. Javno kot ostali GET-i in dosegljivo ze med
       sezono: stevilke se premikajo z vsakim kolom in prav to je razlog, da
       gledalec zavihek odpre. */
    @GetMapping("/{id}/statistika")
    public StatistikaTekmovanjaDto statistika(@PathVariable Long id) {
        return statistikaTekmovanjaStoritev.zaLigo(id);
    }

    /* Razdelki zavihka, ki jih organizator skrije gledalcu. Branje javno, pisanje
       samo lastniku in administratorju (ZanimivostiNastavitveStoritev). */
    @GetMapping("/{id}/zanimivosti/nastavitve")
    public ZanimivostiNastavitveDto zanimivostiNastavitve(@PathVariable Long id) {
        return zanimivostiNastavitveStoritev.zaLigo(id);
    }

    @PutMapping("/{id}/zanimivosti/nastavitve")
    public ZanimivostiNastavitveDto shraniZanimivostiNastavitve(@PathVariable Long id,
                                                                @RequestBody ZanimivostiNastavitveVnos vnos) {
        return zanimivostiNastavitveStoritev.shraniZaLigo(id, vnos.skrite());
    }

    // ---------- Koncnica ----------

    /* Koncnica lige: krogi, serije in tekme. Javno kot ostali GET-i. */
    @GetMapping("/{id}/koncnica")
    public KoncnicaDto koncnica(@PathVariable Long id) {
        return koncnicaStoritev.koncnica(id);
    }

    /* Ustvari koncnico iz koncne lestvice rednega dela. */
    @PostMapping("/{id}/koncnica")
    @ResponseStatus(HttpStatus.CREATED)
    public KoncnicaDto ustvariKoncnico(@PathVariable Long id) {
        return koncnicaStoritev.ustvari(id);
    }

    /* Razveljavi koncnico, dokler se nobena njena tekma ni zacela. */
    @DeleteMapping("/{id}/koncnica")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void razveljaviKoncnico(@PathVariable Long id) {
        koncnicaStoritev.razveljavi(id);
    }

    // ---------- Kvalifikacije med ligami ----------

    /* Kdo bi igral kvalifikacije med visjo ligo {id} in nizjo {idNizja}, krizni
       pari in kaj nastanku se stoji na poti. Javno - izpeljano iz lestvic. */
    @GetMapping("/{id}/kvalifikacije/{idNizja}")
    public KvalifikacijePredlogDto predlogKvalifikacij(@PathVariable Long id, @PathVariable Long idNizja) {
        return kvalifikacijeStoritev.predlog(id, idNizja);
    }

    /* Ustvari ligo kvalifikacij med visjo ligo {id} in nizjo iz vnosa. */
    @PostMapping("/{id}/kvalifikacije")
    @ResponseStatus(HttpStatus.CREATED)
    public LigaDto ustvariKvalifikacije(@PathVariable Long id, @Valid @RequestBody KvalifikacijeVnos vnos) {
        return kvalifikacijeStoritev.ustvari(id, vnos);
    }

    /* Razveljavi kvalifikacije (liga {id} je liga kvalifikacij) v celoti,
       dokler se nobeno srecanje ni zacelo. */
    @DeleteMapping("/kvalifikacije/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void razveljaviKvalifikacije(@PathVariable Long id) {
        kvalifikacijeStoritev.razveljavi(id);
    }
}
