/* Urnik samodejnega uvoza iz Stupe (SamodejniUvozStoritev). Klic se vrne takoj, uvoz tece
   na svoji niti. */
package si.turnirko.uvoz.stupa;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
class OpravilaUvoza {

    private final SamodejniUvozStoritev uvoz;

    OpravilaUvoza(SamodejniUvozStoritev uvoz) {
        this.uvoz = uvoz;
    }

    /* Ponedeljek ob polnoci: vikend je odigran, zjutraj pa so izidi ze na strani. */
    @Scheduled(cron = "${turnirko.stupa.samodejno.urnik:0 0 0 * * MON}", zone = "Europe/Ljubljana")
    void poUrniku() {
        uvoz.poUrniku();
    }

    /* Zamaknjeno od polne ure, da se ne sreca s terminom samim. */
    @Scheduled(cron = "0 10/30 * * * *", zone = "Europe/Ljubljana")
    void dohiti() {
        uvoz.dohiti();
    }
}
