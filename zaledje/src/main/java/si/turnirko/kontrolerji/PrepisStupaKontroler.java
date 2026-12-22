/* Prepis izidov v Stupo (V85): seznam koncanih tekem, kljukica in preverba.
   Tanek adapter nad PrepisStupaStoritev. */
package si.turnirko.kontrolerji;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import si.turnirko.dto.PrepisStupaDto;
import si.turnirko.uvoz.stupa.PrepisStupaStoritev;

@RestController
@RequestMapping("/api/v1/turnirji/{idTurnir}/prepis-stupa")
public class PrepisStupaKontroler {

    private final PrepisStupaStoritev prepis;

    public PrepisStupaKontroler(PrepisStupaStoritev prepis) {
        this.prepis = prepis;
    }

    @GetMapping
    public PrepisStupaDto seznam(@PathVariable Long idTurnir) {
        return prepis.seznam(idTurnir);
    }

    @GetMapping("/povzetek")
    public PrepisStupaDto.Povzetek povzetek(@PathVariable Long idTurnir) {
        return prepis.povzetek(idTurnir);
    }

    @PutMapping("/{idTekme}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void oznaci(@PathVariable Long idTurnir, @PathVariable Long idTekme,
                       @RequestBody PrepisStupaDto.Kljukica kljukica) {
        prepis.oznaci(idTurnir, idTekme, kljukica);
    }

    @PostMapping("/preveri")
    public PrepisStupaDto.Preverba preveri(@PathVariable Long idTurnir) {
        return prepis.preveri(idTurnir);
    }
}
