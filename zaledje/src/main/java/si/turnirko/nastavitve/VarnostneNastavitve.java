/* Varnost: gost (neprijavljen) sme samo brati (GET), vse spremembe
   (POST/PUT/PATCH/DELETE) zahtevajo prijavljenega administratorja.

   Prijava tece prek HTTP Basic (glava Authorization), stanje na strezniku
   ni potrebno (SessionCreationPolicy.STATELESS) - odjemalec ob vsakem
   spreminjanju poslje poverilnice. Ob manjkajoci/napacni prijavi vrnemo
   401 BREZ glave "WWW-Authenticate", da brskalnik ne odpre svojega
   vgrajenega okna za prijavo - to okno prikaze aplikacija sama.

   Pred Basic filtrom stoji OmejitevPrijavFilter: racun ali naslov IP s
   prevec neuspelimi prijavami dobi 429, se preden se geslo preveri. */
package si.turnirko.nastavitve;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.www.BasicAuthenticationFilter;

import si.turnirko.modeli.Uporabnik;
import si.turnirko.modeli.Vloga;
import si.turnirko.repozitoriji.UporabnikRepozitorij;
import si.turnirko.storitve.OmejevalnikPoskusov;

@Configuration
@EnableWebSecurity
public class VarnostneNastavitve {

    @Bean
    PasswordEncoder kodirnikGesel() {
        return new BCryptPasswordEncoder();
    }

    /* Uporabnike bere iz baze; vloga postane pravica ROLE_ADMIN, ROLE_ORGANIZATOR,
       ROLE_IGRALEC oz. ROLE_NAVIJAC.

       Racun, ki ga administrator se ni potrdil (ali ga je zavrnil) - naj bo
       igralec ali organizator -, se sme prijaviti, da izve, v kaksnem stanju
       je, vendar dobi le pravico ROLE_CAKAJOCI, ki ne odpira nicesar razen
       lastnega profila racuna (/auth/me). Isto velja za racun, ki naslova se
       ni potrdil: vmesnik mu tako lahko ponudi vpis kode. Izjema je igralec, ki
       je do adminove odlocitve povezan zacasno (Uporabnik.jeZacasnoPovezan):
       ta ima iste pravice kot potrjen, izgubi jih z zavrnitvijo. */
    @Bean
    UserDetailsService uporabnikiIzBaze(UporabnikRepozitorij repozitorij) {
        return prijavnoIme -> repozitorij.findByUporabniskoIme(prijavnoIme)
                .filter(Uporabnik::isAktiven)
                .map(u -> User.withUsername(u.getUporabniskoIme())
                        .password(u.getGesloHash())
                        .roles(pravica(u))
                        .build())
                .orElseThrow(() -> new UsernameNotFoundException(
                        "Uporabnik " + prijavnoIme + " ne obstaja."));
    }

    private static String pravica(Uporabnik u) {
        if (u.getVloga() == Vloga.ADMIN) {
            return Vloga.ADMIN.name();
        }
        if (u.getVloga() == Vloga.ORGANIZATOR) {
            return u.jePotrjenOrganizator() ? Vloga.ORGANIZATOR.name() : "CAKAJOCI";
        }
        if (u.getVloga() == Vloga.NAVIJAC) {
            return u.jePotrjenNavijac() ? Vloga.NAVIJAC.name() : "CAKAJOCI";
        }
        return u.jePovezanIgralec() ? Vloga.IGRALEC.name() : "CAKAJOCI";
    }

    /* Ob neuspeli prijavi vrne 401 v obliki problem-detail (kot ostale
       napake), brez glave WWW-Authenticate (brez brskalnikovega okna). */
    @Bean
    AuthenticationEntryPoint vstopnaTockaPrijave() {
        return (zahteva, odgovor, izjema) -> {
            odgovor.setStatus(401);
            odgovor.setContentType("application/json;charset=UTF-8");
            odgovor.getWriter().write(
                    "{\"title\":\"Potrebna je prijava\","
                    + "\"detail\":\"Za ta pogled oziroma dejanje je potrebna prijava.\"}");
        };
    }

    @Bean
    SecurityFilterChain varnostnaVeriga(HttpSecurity http,
                                        AuthenticationEntryPoint vstopnaTocka,
                                        OmejevalnikPoskusov omejevalnik) throws Exception {
        http
                // uporabi bean CorsConfigurationSource po imenu (corsConfigurationSource)
                .cors(Customizer.withDefaults())
                // odjemalec je SPA/REST z Basic prijavo v glavi - piskotkov ni,
                // zato CSRF zascita ni potrebna
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(seje -> seje.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                // HSTS postavi Caddy, ne aplikacija - ta HTTPS sploh ne prekine
                // in ne ve, katere poddomene obstajajo. Privzetek Spring
                // Security doda "includeSubDomains", kar brskalniku za CELO LETO
                // vsili HTTPS tudi na webmail. in mail., ki nista na tem
                // strezniku in imata certifikat gostitelja domene. Brskalnik bi
                // ju zavrnil, opozorila pod HSTS ni mogoce obiti, posta pa bi
                // postala nedosegljiva. Izmerjeno 22. 9. 2026 na turnirko-nt.si.
                .headers(glave -> glave.httpStrictTransportSecurity(hsts -> hsts.disable()))
                // blokada po prevec neuspelih prijavah - pred preverbo gesla
                .addFilterBefore(new OmejitevPrijavFilter(omejevalnik), BasicAuthenticationFilter.class)
                .authorizeHttpRequests(dovoljenja -> dovoljenja
                        // predpregled (CORS) mora skozi brez prijave
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        // poti brez prijave: registracija, vpis kode s poste (naslov,
                        // skrbnik), ponovno posiljanje kode in pozabljeno geslo. Racun
                        // nastane v stanju CAKA in sam po sebi ne da nobene pravice;
                        // edini dokaz na teh poteh je koda, ki jo je dobil lastnik naslova
                        .requestMatchers(HttpMethod.POST,
                                "/api/v1/auth/registracija",
                                "/api/v1/auth/potrdi-eposto",
                                "/api/v1/auth/potrdi-skrbnika",
                                "/api/v1/auth/ponovno-poslji",
                                "/api/v1/auth/pozabljeno-geslo",
                                "/api/v1/auth/novo-geslo",
                                "/api/v1/auth/predogled-zapisa",
                                // predogled kode popusta (pred registracijo; omejitev po IP v storitvi)
                                "/api/v1/auth/koda-popusta").permitAll()
                        // odjava od obvestil po kolu iz e-poste (tudi odjava z enim klikom,
                        // ki jo poslje odjemalec poste): dokaz je zeton iz sporocila, ki ne
                        // odpre nicesar razen izklopa obvestil
                        .requestMatchers(HttpMethod.POST, "/api/v1/obvestila/odjava").permitAll()
                        // sodnik slika listek s svojim telefonom (S2): dokaz je skrivnost v
                        // QR kodi listka, nato enkraten zeton branja; omejitev hitrosti po
                        // IP v storitvi. Druge metode na /sodnik/** ne obstajajo.
                        .requestMatchers(HttpMethod.POST,
                                "/api/v1/sodnik/listki",
                                "/api/v1/sodnik/branja/*/stanje",
                                "/api/v1/sodnik/branja/*/potrdi").permitAll()
                        .requestMatchers("/api/v1/sodnik/**").denyAll()
                        // naprave na mizah (digitalno vodenje, V81): dokaz je koda povezave, ki jo
                        // organizator pokaze kot QR, nato zeton naprave; tekmo sme naprava pisati
                        // samo, ko je v igri na njeni mizi (NapraveStoritev). Omejitev hitrosti po
                        // IP v storitvi. Druge metode na /naprava/** ne obstajajo.
                        .requestMatchers(HttpMethod.POST,
                                "/api/v1/naprava/povezi",
                                "/api/v1/naprava/stanje",
                                "/api/v1/naprava/potek",
                                "/api/v1/naprava/konec",
                                "/api/v1/naprava/postava",
                                // ligaski zapisnik na tablici (V91)
                                "/api/v1/naprava/postava-ekipe",
                                "/api/v1/naprava/zapisnik",
                                "/api/v1/naprava/zapisnik/zacni",
                                "/api/v1/naprava/zapisnik/potrdi",
                                "/api/v1/naprava/klic").permitAll()
                        .requestMatchers("/api/v1/naprava/**").denyAll()
                        // /auth/me sluzi za preverbo poverilnic - zahteva veljavno prijavo
                        .requestMatchers("/api/v1/auth/**").authenticated()
                        // placana registracija: racun se ustvari sele v webhooku, zato
                        // zacetek placila ne sme zahtevati prijave. Webhook klice Stripov
                        // streznik (podpis, ne prijava, je njegov dokaz - PlacilaStoritev).
                        .requestMatchers(HttpMethod.POST,
                                "/api/v1/placila/registracija",
                                "/api/v1/placila/webhook").permitAll()
                        // nadgradnja obstojecega racuna in Stripe portal zahtevata prijavo,
                        // ne pa nobene posebne vloge (velja za igralca IN organizatorja)
                        .requestMatchers(HttpMethod.POST,
                                "/api/v1/placila/nadgradnja",
                                "/api/v1/placila/portal").authenticated()
                        // pregled in upravljanje lastne narocnine (obdobje, preklic,
                        // preklop cikla): osebno kot izbor lig - prijava, ne vloga.
                        // Pravilo mora stati pred splosnim "GET je javen".
                        .requestMatchers("/api/v1/narocnina", "/api/v1/narocnina/**").authenticated()
                        // organizatorski pregled: porabo paketa in lastna tekmovanja vidi
                        // samo organizator. Pravilo mora stati pred splosnim "GET je javen"
                        .requestMatchers("/api/v1/organizator/**").hasRole("ORGANIZATOR")
                        // zasebni del profila (analize in napoved tekme) vidi samo
                        // igralec sam ali administrator; lastnistvo preveri
                        // DostopDoProfila - veriga pozna samo vlogo, ne lastnistva
                        .requestMatchers(HttpMethod.GET,
                                "/api/v1/igralci/*/profil/zasebno",
                                "/api/v1/igralci/*/profil/napoved").authenticated()
                        // seznam racunov vsebuje e-poste, zato ni javen kljub temu, da je GET
                        .requestMatchers(HttpMethod.GET, "/api/v1/racuni/**").hasRole("ADMIN")
                        // uvoz iz Stupe (tudi branje): predogled nosi datume rojstva
                        // novih igralcev in kandidatov za istovetnost, zato je vsa pot
                        // samo administratorjeva - pravilo mora stati pred "GET je javen"
                        .requestMatchers("/api/v1/uvoz/**").hasRole("ADMIN")
                        // dostop organizatorjev do turnirja ali lige (V62): odgovor nosi
                        // e-poste organizatorjev, zato samo admin, tudi branje. Pred
                        // splosnim "GET je javen" in pred "organizator sme turnirje/lige".
                        .requestMatchers("/api/v1/turnirji/*/organizatorji",
                                "/api/v1/turnirji/*/organizatorji/*",
                                "/api/v1/lige/*/organizatorji",
                                "/api/v1/lige/*/organizatorji/*").hasRole("ADMIN")
                        // dodana kola lige (V86): prazno kolo je organizatorjev nacrt, ne del
                        // javnega razporeda - tudi GET (lastnistvo preveri LigaStoritev)
                        .requestMatchers("/api/v1/lige/*/dodatna-kola").hasAnyRole("ADMIN", "ORGANIZATOR")
                        // ligaski vecer (V91): klici ekip, tablice in razpored miz, tudi branje
                        .requestMatchers("/api/v1/veceri", "/api/v1/veceri/**")
                                .hasAnyRole("ADMIN", "ORGANIZATOR")
                        // kode popusta (seznam kaze, koliko je kdo uporabil): samo admin,
                        // tudi branje - pred splosnim "GET je javen"
                        .requestMatchers("/api/v1/kode-popusta", "/api/v1/kode-popusta/**").hasRole("ADMIN")
                        // sifrant igralcev z osebnimi podatki (datum rojstva, e-posta,
                        // telefon, naslov, licenca). Organizator jih namenoma NE vidi:
                        // za vodenje tekmovanja zadosca javni izpis, skupni sifrant pa
                        // nosi podatke igralcev vseh klubov. Zato ADMIN, ne urejevalec.
                        .requestMatchers(HttpMethod.GET,
                                "/api/v1/igralci/podrobno", "/api/v1/igralci/*/podrobno",
                                "/api/v1/igralci/duplikati")
                                .hasRole("ADMIN")
                        // izbor spremljanih lig je osebna nastavitev racuna:
                        // gost ga nima (svojega si zapomni brskalnik), vsak
                        // prijavljen pa sme brati IN spreminjati samo svojega -
                        // zato tu ni vloge, ampak zgolj prijava. Pravilo mora
                        // stati pred splosnim "GET je javen".
                        .requestMatchers("/api/v1/domov/moje-lige",
                                "/api/v1/domov/moje-lige/**").authenticated()
                        // isto velja za spremljane igralce (V57): osebna nastavitev racuna
                        .requestMatchers("/api/v1/domov/moji-igralci",
                                "/api/v1/domov/moji-igralci/**",
                                "/api/v1/domov/moji-igralci-povzetki").authenticated()
                        // nastavitev obvestil po kolu je osebna kot izbor lig (pred
                        // splosnim "GET je javen")
                        .requestMatchers("/api/v1/obvestila").authenticated()
                        // meritev branja, zlati nabor (V69) in ucenje mreze (V72) samo za admina -
                        // pred splosnim pravilom branja listkov spodaj
                        .requestMatchers("/api/v1/branje-listkov/meritev", "/api/v1/branje-listkov/nabor",
                                "/api/v1/branje-listkov/nabor/**", "/api/v1/branje-listkov/mreze",
                                "/api/v1/branje-listkov/mreze/**").hasRole("ADMIN")
                        // vadnica stevk (V70): liste fotografira in odobri admin, tudi GET
                        .requestMatchers("/api/v1/vadnice", "/api/v1/vadnice/**").hasRole("ADMIN")
                        // branje listkov (V68): fotografije in predlogi izidov samo za prijavljene
                        // (lastnika turnirja in admina preveri storitev), tudi GET
                        // fotografija listka tekme (F4.4) ni javna, ceprav je GET pod /tekme
                        .requestMatchers("/api/v1/branje-listkov/**", "/api/v1/branja-listkov/**",
                                "/api/v1/turnirji/*/branja-listkov", "/api/v1/tekme/*/listek").authenticated()
                        // ligaski zapisniki za bralnik (V79): tisk s kodami QR, fotografije in
                        // predlogi so organizatorjevo delo - tudi GET (lastnistvo preveri storitev)
                        .requestMatchers("/api/v1/zapisniki/**", "/api/v1/branja-zapisnikov",
                                "/api/v1/branja-zapisnikov/**").hasAnyRole("ADMIN", "ORGANIZATOR")
                        // kode QR za tisk listkov (S1) nosijo skrivnost, ki sodniku da pravico
                        // poslati izid: samo prijavljeni (lastnistvo preveri ListkiStoritev)
                        .requestMatchers("/api/v1/dogodki/*/listki/kode").authenticated()
                        // mize turnirja (M1, V76): stanje dvorane, sodniki in predlog tekem so
                        // organizatorjevo delo, ne javni podatek - tudi GET (lastnistvo preveri
                        // MizeStoritev); klic in preklic (/tekme/*/klic) ujame splosno pravilo spodaj
                        .requestMatchers("/api/v1/turnirji/*/mize", "/api/v1/turnirji/*/mize/**")
                                .hasAnyRole("ADMIN", "ORGANIZATOR")
                        // prepis izidov v Stupo (V85): delovni seznam organizatorja, tudi GET
                        // (lastnistvo preveri PrepisStupaStoritev)
                        .requestMatchers("/api/v1/turnirji/*/prepis-stupa", "/api/v1/turnirji/*/prepis-stupa/**")
                                .hasAnyRole("ADMIN", "ORGANIZATOR")
                        // podpora klubu (V61): izbira kluba in popust organizatorja sta osebna
                        .requestMatchers("/api/v1/podpora-kluba", "/api/v1/podpora-kluba/**").authenticated()
                        // potisna obvestila (V60): vpis naprave, izpis in preizkus so osebni (paket
                        // preveri storitev); javni kljuc VAPID (GET /push/kljuc) je javen GET spodaj
                        .requestMatchers("/api/v1/push/naprava", "/api/v1/push/izpis",
                                "/api/v1/push/preizkus").authenticated()
                        // druzina (V59): odlocitve in seznam zahtev samo admin, zahteva in pregled
                        // vsak prijavljen (paket navijaca preveri storitev). Admin pred splosnim.
                        .requestMatchers("/api/v1/druzina/admin", "/api/v1/druzina/*/potrdi",
                                "/api/v1/druzina/*/zavrni", "/api/v1/druzina/*/razveze").hasRole("ADMIN")
                        .requestMatchers("/api/v1/druzina", "/api/v1/druzina/*").authenticated()
                        // povezava osebnega koledarja .ics (V58) je osebna; sam koledar
                        // (/koledar-ics/{zeton}) je javen GET, varuje ga zeton
                        .requestMatchers("/api/v1/moj-koledar", "/api/v1/moj-koledar/**").authenticated()
                        // knjiznica logotipov (V54) je urejevalceva: nalozene slike, ki
                        // se niso na nobenem tekmovanju, niso javne. Samo koren - slika
                        // sama (/api/v1/slike/{zgostitev}) ostane javen GET spodaj.
                        .requestMatchers(HttpMethod.GET, "/api/v1/slike").hasAnyRole("ADMIN", "ORGANIZATOR")
                        // profilna slika (V56): svojo bere in nalaga vsak prijavljen (kdo
                        // sme, pove storitev - igralec s Premium); branje nosi tudi sliko,
                        // ki caka na admina, zato ni javno. Pregled cakajocih je adminov.
                        .requestMatchers("/api/v1/moj-profil/**").authenticated()
                        .requestMatchers("/api/v1/profilne-slike", "/api/v1/profilne-slike/**").hasRole("ADMIN")
                        // gost sme brati vse ostalo
                        .requestMatchers(HttpMethod.GET, "/api/**").permitAll()
                        // --- od tu naprej samo mutacije (ne-GET) ---
                        // izbor lig za domaco stran je urednistvo in ne
                        // upravljanje tekmovanja: organizator sme svojo ligo,
                        // vhodna stran zveze pa ni njegova. Pravilo mora stati
                        // pred splosnim "/api/v1/lige/** sme tudi organizator".
                        .requestMatchers("/api/v1/lige/*/na-domaci").hasRole("ADMIN")
                        // organizator sme ustvarjati in upravljati turnirje in lige
                        // (na ravni zapisa lastnistvo preveri LastnistvoStoritev)
                        .requestMatchers("/api/v1/turnirji/**", "/api/v1/dogodki/**",
                                "/api/v1/tekme/**", "/api/v1/lige/**", "/api/v1/srecanja/**")
                                .hasAnyRole("ADMIN", "ORGANIZATOR")
                        // nalaganje in brisanje slik (logotip tekmovanja, V54); kdo sme
                        // katero sliko izbrisati, preveri SlikeStoritev
                        .requestMatchers("/api/v1/slike", "/api/v1/slike/**")
                                .hasAnyRole("ADMIN", "ORGANIZATOR")
                        // organizator sme dodati NOVEGA igralca v skupni sifrant
                        // (samo POST na koren); urejanje/brisanje/rating ostane adminu.
                        // Isti vpis vprasa, ali podoben igralec ze obstaja (/podobni):
                        // javni izpis brez datumov rojstva. Razlicica z datumi
                        // (/podobni/podrobno) tu ni omenjena in pade v splosno pravilo
                        // "/api/**" za ADMIN - kot GET /igralci/podrobno.
                        .requestMatchers(HttpMethod.POST, "/api/v1/igralci", "/api/v1/igralci/podobni")
                                .hasAnyRole("ADMIN", "ORGANIZATOR")
                        // vse ostale mutacije (igralci PUT/DELETE, klubi, kraji, racuni)
                        // sme samo administrator
                        .requestMatchers("/api/**").hasRole("ADMIN")
                        .anyRequest().permitAll())
                .httpBasic(basic -> basic.authenticationEntryPoint(vstopnaTocka))
                .exceptionHandling(obravnava -> obravnava.authenticationEntryPoint(vstopnaTocka));
        return http.build();
    }
}
