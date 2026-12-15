/* Strezenje zgrajenega vmesnika iz istega procesa kot API.

   Vmesnik je enostranska aplikacija: pot /turnirji/1 obstaja samo v
   brskalniku, na strezniku pa ne. Ce gledalec tako stran osvezi ali dobi
   povezavo od nekoga, streznik zanjo nima datoteke in bi vrnil 404. Zato
   vsako pot, ki ni prava datoteka, postrezemo z index.html - usmerjanje
   nato prevzame React.

   Zakaj resource resolver in ne "forward: /index.html" na neki vzorec poti:
   vzorec je treba rocno drzati stran od /api in od datotek s pripono, kar
   se ob prvi novi koncni tocki pozabi. Tu je pravilo obrnjeno in zato
   varno - najprej pogledamo, ali datoteka res obstaja.

   Ce vmesnik ni vgrajen (obicajen razvojni prevod brez profila "splet",
   kjer vmesnik tece na Vite na vratih 5173), se ne zgodi nic: mape static
   ni, index.html ne obstaja in odgovor ostane 404.

   Shranjevanje v brskalniku (dec. 2026): brez izrecne glave doda Spring Security
   vsakemu odgovoru "no-store" in gledalec je ob VSAKEM odprtju strani znova
   prenesel ves vmesnik (izmerjeno v produkciji: okoli 620 KB). Zato dva razreda:
   - /assets/** nosi v imenu zgostitev vsebine (Vite): nova vsebina je nova
     datoteka, stara se nikoli ne spremeni - brskalnik jo obdrzi leto dni;
   - vse ostalo (index.html, ikone, sw.js, manifest) ima stalno ime, zato se sme
     shraniti, a mora brskalnik pred uporabo vprasati, ali je se sveze (304). */
package si.turnirko.nastavitve;

import java.io.IOException;
import java.time.Duration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.Resource;
import org.springframework.core.io.ResourceLoader;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.resource.PathResourceResolver;

@Configuration
public class SpletniVmesnik implements WebMvcConfigurer {

    private final String mesto;
    private final Resource zacetna;

    /* Mesto je nastavljivo samo zaradi testa (SpletniVmesnikTest): v testnem
       prevodu zgrajenega vmesnika ni. */
    public SpletniVmesnik(@Value("${turnirko.vmesnik.mesto:classpath:/static/}") String mesto,
                          ResourceLoader nalagalnik) {
        this.mesto = mesto;
        this.zacetna = nalagalnik.getResource(mesto + "index.html");
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry register) {
        /* Manjkajoca datoteka je tu 404 in NE index.html: po objavi odprta stran
           zahteva del vmesnika s starim imenom, HTML namesto skripta (shranjen za
           leto dni) pa bi jo pustil pokvarjeno. Vmesnik ob 404 ve, da je na
           strezniku nova razlicica (vmesnik: pomozno/lenaStran.ts). */
        register.addResourceHandler("/assets/**")
                .addResourceLocations(mesto + "assets/")
                .setCacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable());

        register.addResourceHandler("/**")
                .addResourceLocations(mesto)
                .setCacheControl(CacheControl.noCache())
                .resourceChain(true)
                .addResolver(new PathResourceResolver() {
                    @Override
                    protected Resource getResource(String pot, Resource lokacija) throws IOException {
                        Resource datoteka = lokacija.createRelative(pot);
                        if (datoteka.exists() && datoteka.isReadable()) {
                            return datoteka;
                        }
                        /* Neznana pot pod /api je napaka API-ja in mora ostati
                           404 v JSON, ne pa tiho vrniti HTML - sicer odjemalec
                           napacno pot razume kot uspesen odgovor. */
                        if (pot.startsWith("api/")) {
                            return null;
                        }
                        return zacetna.exists() ? zacetna : null;
                    }
                });
    }
}
