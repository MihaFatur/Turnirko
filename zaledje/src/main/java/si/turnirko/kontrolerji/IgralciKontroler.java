/* Koncne tocke za igralce. */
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

import si.turnirko.dto.AnonimizacijaIgralcaDto;
import si.turnirko.dto.DvojnikIgralcaDto;
import si.turnirko.dto.IgralecDto;
import si.turnirko.dto.IgralecJavniDto;
import si.turnirko.dto.IgralecVnos;
import si.turnirko.dto.NiDuplikatVnos;
import si.turnirko.dto.PodobenIgralecDto;
import si.turnirko.dto.PodobenIgralecJavniDto;
import si.turnirko.dto.PodobniIgralciVnos;
import si.turnirko.dto.ZacetniRatingVnos;
import si.turnirko.dto.ZdruzitevIgralcevDto;
import si.turnirko.dto.ZdruzitevIgralcevVnos;
import si.turnirko.dto.ZunanjaUvrstitevVnos;
import si.turnirko.storitve.AnonimizacijaIgralcevStoritev;
import si.turnirko.storitve.DvojnikiIgralcevStoritev;
import si.turnirko.storitve.IgralciStoritev;
import si.turnirko.storitve.IgralciZdruzitevStoritev;

@RestController
@RequestMapping("/api/v1/igralci")
public class IgralciKontroler {

    private final IgralciStoritev igralciStoritev;
    private final DvojnikiIgralcevStoritev dvojnikiStoritev;
    private final IgralciZdruzitevStoritev zdruzitevStoritev;
    private final AnonimizacijaIgralcevStoritev anonimizacijaStoritev;

    public IgralciKontroler(IgralciStoritev igralciStoritev,
                            DvojnikiIgralcevStoritev dvojnikiStoritev,
                            IgralciZdruzitevStoritev zdruzitevStoritev,
                            AnonimizacijaIgralcevStoritev anonimizacijaStoritev) {
        this.igralciStoritev = igralciStoritev;
        this.dvojnikiStoritev = dvojnikiStoritev;
        this.zdruzitevStoritev = zdruzitevStoritev;
        this.anonimizacijaStoritev = anonimizacijaStoritev;
    }

    /* Javni seznam brez osebnih podatkov - bere ga tudi gost (izbirniki
       igralcev, "1 na 1", prijave na turnir). */
    @GetMapping
    public List<IgralecJavniDto> seznam() {
        return igralciStoritev.seznam();
    }

    /* Sifrant z osebnimi podatki. Varnostna veriga to pot omeji na ADMIN;
       poti ne zdruzuj z javno, ker bi bila razlika odvisna od ene same
       pogojne veje namesto od pravila v verigi. */
    @GetMapping("/podrobno")
    public List<IgralecDto> seznamPodrobno() {
        return igralciStoritev.seznamPodrobno();
    }

    /* Cistka duplikatov: pari igralcev s podobnim imenom, z datumi rojstva -
       samo ADMIN (veriga), kot /podrobno. */
    @GetMapping("/duplikati")
    public List<DvojnikIgralcaDto> duplikati() {
        return dvojnikiStoritev.pari();
    }

    /* »Ni duplikat«: par se ne pokaze vec. */
    @PostMapping("/duplikati/ni-duplikat")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void niDuplikat(@Valid @RequestBody NiDuplikatVnos vnos) {
        dvojnikiStoritev.niDuplikat(vnos.idA(), vnos.idB());
    }

    /* Obdrzi igralca v naslovu, odvecnega iz telesa preusmeri nanj in arhiviraj. */
    @PostMapping("/{id}/zdruzi")
    public ZdruzitevIgralcevDto zdruzi(@PathVariable Long id,
                                       @Valid @RequestBody ZdruzitevIgralcevVnos vnos) {
        return zdruzitevStoritev.zdruzi(id, vnos.idOdvec());
    }

    @GetMapping("/{id}")
    public IgralecJavniDto najdi(@PathVariable Long id) {
        return igralciStoritev.najdi(id);
    }

    @GetMapping("/{id}/podrobno")
    public IgralecDto najdiPodrobno(@PathVariable Long id) {
        return igralciStoritev.najdiPodrobno(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public IgralecJavniDto ustvari(@Valid @RequestBody IgralecVnos vnos) {
        return igralciStoritev.ustvari(vnos);
    }

    /* Ali v bazi ze obstaja igralec, podoben vpisu (obrazec »Nov igralec« vpraša
       ob shranjevanju). Poizvedba, a POST: datum rojstva ne sme v naslov.
       Javni izpis, brez datumov rojstva - smeta ga organizator in admin. */
    @PostMapping("/podobni")
    public List<PodobenIgralecJavniDto> podobni(@Valid @RequestBody PodobniIgralciVnos vnos) {
        return igralciStoritev.najdiPodobne(vnos);
    }

    /* Isto s polnim zapisom in primerjavo datuma rojstva; samo ADMIN (veriga). */
    @PostMapping("/podobni/podrobno")
    public List<PodobenIgralecDto> podobniPodrobno(@Valid @RequestBody PodobniIgralciVnos vnos) {
        return igralciStoritev.najdiPodobnePodrobno(vnos);
    }

    @PutMapping("/{id}")
    public IgralecJavniDto posodobi(@PathVariable Long id, @Valid @RequestBody IgralecVnos vnos) {
        return igralciStoritev.posodobi(id, vnos);
    }

    /* Postavitveni (zacetni) Turnirko rating za novinca - dovoljen le, dokler
       igralec ni odigral nobene ratinske tekme. */
    @PostMapping("/{id}/zacetni-rating")
    public IgralecJavniDto nastaviZacetniRating(@PathVariable Long id,
                                                @Valid @RequestBody ZacetniRatingVnos vnos) {
        return igralciStoritev.nastaviZacetniRating(id, vnos.vrednost());
    }

    /* Zunanja uvrstitev: rating z zunanje lestvice za redkega gosta. Za
       razliko od zacetnega ratinga je dovoljena tudi igralcu s tekmami,
       zahteva pa vir in pojasnilo - oboje je javno vidno na profilu. */
    @PostMapping("/{id}/zunanja-uvrstitev")
    public IgralecJavniDto zunanjaUvrstitev(@PathVariable Long id,
                                            @Valid @RequestBody ZunanjaUvrstitevVnos vnos) {
        return igralciStoritev.zunanjaUvrstitev(id, vnos);
    }

    /* Anonimizacija na zahtevo igralca (GDPR, V83): osebni podatki se izbrisejo,
       tekme ostanejo pod »Anonimni igralec N«. Nepovratno. Samo ADMIN (veriga:
       splosno pravilo /api/**). */
    @PostMapping("/{id}/anonimiziraj")
    public AnonimizacijaIgralcaDto anonimiziraj(@PathVariable Long id) {
        return anonimizacijaStoritev.anonimiziraj(id);
    }

    /* Brisanje je v resnici arhiviranje - zgodovina tekem ostane. */
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void arhiviraj(@PathVariable Long id) {
        igralciStoritev.arhiviraj(id);
    }
}
