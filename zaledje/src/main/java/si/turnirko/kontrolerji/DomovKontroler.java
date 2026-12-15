/* Koncne tocke domace strani: povzetki lig in osebni izbor spremljanih lig.

   Povzetki so javni (gost vidi vse), izbor pa je last racuna in zahteva
   prijavo - to je edina pot v vmesniku, kjer sme tudi navaden igralec kaj
   zapisati, zato jo varnostna veriga nasteje posebej. */
package si.turnirko.kontrolerji;

import java.util.List;

import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import si.turnirko.dto.DomovIgralecDto;
import si.turnirko.dto.DomovLigaDto;
import si.turnirko.dto.DomovTurnirDto;
import si.turnirko.dto.ZadnjiIzidiDto;
import si.turnirko.storitve.DomaciTurnirjiStoritev;
import si.turnirko.storitve.DomovStoritev;
import si.turnirko.storitve.SpremljaniIgralciStoritev;
import si.turnirko.storitve.ZadnjiIzidiStoritev;

@RestController
@RequestMapping("/api/v1/domov")
public class DomovKontroler {

    private final DomovStoritev domovStoritev;
    private final DomaciTurnirjiStoritev domaciTurnirji;
    private final SpremljaniIgralciStoritev spremljaniIgralci;
    private final ZadnjiIzidiStoritev zadnjiIzidi;

    public DomovKontroler(DomovStoritev domovStoritev, DomaciTurnirjiStoritev domaciTurnirji,
                          SpremljaniIgralciStoritev spremljaniIgralci, ZadnjiIzidiStoritev zadnjiIzidi) {
        this.domovStoritev = domovStoritev;
        this.domaciTurnirji = domaciTurnirji;
        this.spremljaniIgralci = spremljaniIgralci;
        this.zadnjiIzidi = zadnjiIzidi;
    }

    /* Zadnja odigrana tekmovanja: kola lig in turnirji z zmagovalci. Javno in za
       vse isto; prazen seznam, kadar se dalj casa ni igralo. */
    @GetMapping("/zadnji-izidi")
    public List<ZadnjiIzidiDto> zadnjiIzidi() {
        return zadnjiIzidi.zadnji();
    }

    /* Turnirji za sklop domace strani igralca s Premium (prihajajoci, zadnji,
       zanimivi - z razlogom). Drugim prazen seznam; vmesnik takrat pokaze
       najnovejse. Javen GET, racun iz glave Authorization (kot /lige). */
    @GetMapping("/turnirji")
    public List<DomovTurnirDto> turnirji() {
        return domaciTurnirji.zaPrijavljenega();
    }

    /* Povzetki lig za domaco stran. Parametra sta LOCENA, ker nista enako
       tehtna: "idji" je izbor racuna in prevlada, "ogledane" pa spomin
       gostovega brskalnika, ki obvelja sele, ce admin domace strani ni uredil
       (glej DomovStoritev.povzetkiLig). Brez obojega vrne adminov izbor oz.
       lige v teku. */
    @GetMapping("/lige")
    public List<DomovLigaDto> lige(@RequestParam(required = false) List<Long> idji,
                                   @RequestParam(required = false) List<Long> ogledane) {
        return domovStoritev.povzetkiLig(idji, ogledane);
    }

    @GetMapping("/moje-lige")
    public List<Long> mojeLige() {
        return domovStoritev.mojeLige();
    }

    @PutMapping("/moje-lige/{idLiga}")
    public List<Long> spremljaj(@PathVariable Long idLiga) {
        return domovStoritev.spremljaj(idLiga);
    }

    @DeleteMapping("/moje-lige/{idLiga}")
    public List<Long> nehajSpremljati(@PathVariable Long idLiga) {
        return domovStoritev.nehajSpremljati(idLiga);
    }

    /* Igralci, ki jih spremlja prijavljeni racun (osebna nastavitev kot
       moje-lige). Meja stevila je pravilo paketa in ne sheme: ob dosezeni meji
       PUT vrne 409 s sporocilom, koga racun ze spremlja. */
    @GetMapping("/moji-igralci")
    public List<Long> mojiIgralci() {
        return spremljaniIgralci.idji();
    }

    @PutMapping("/moji-igralci/{idIgralec}")
    public List<Long> spremljajIgralca(@PathVariable Long idIgralec) {
        return spremljaniIgralci.spremljaj(idIgralec);
    }

    @DeleteMapping("/moji-igralci/{idIgralec}")
    public List<Long> nehajSpremljatiIgralca(@PathVariable Long idIgralec) {
        return spremljaniIgralci.nehajSpremljati(idIgralec);
    }

    /* Povzetki spremljanih igralcev za sklop "Moj igralec". Ni pod
       /moji-igralci/{id}, ker bi se pot stikala z naslovom PUT/DELETE. */
    @GetMapping("/moji-igralci-povzetki")
    public List<DomovIgralecDto> povzetkiIgralcev() {
        return spremljaniIgralci.povzetki();
    }
}
