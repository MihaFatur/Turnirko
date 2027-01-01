/* Tipkarske napake v domeni e-naslova (gmail.con, gmail.co, gmial.com).

   Naslov registracije se potrdi s kodo, ki pride nanj. Pri zatipkani domeni ta
   ne pride nikoli, racun cez 48 ur izgine in oseba ne izve, zakaj (dec 2026: ista
   oseba je naredila dva racuna, z gmail.co in gmail.con). Nekatere zatipkane
   domene (gamil.com, hotmai.com) pa so registrirane in posto sprejemajo: koda bi
   prisla tujcu. Zato odloca seznam in ne poizvedba DNS.

   Zavrnemo samo, kar je skoraj gotovo napaka:
   - koncnico, ki je v registru IANA ni (KONCNICE);
   - domeno, ki se od velikega ponudnika razlikuje za eno crko, in vsak
     "gmail." z drugo koncnico;
   - domeno brez koncnice.
   Podobne domene, ki so prave (PRAVE; siol.si, yahoo.si, outlook.si so od
   ponudnika oddaljene vec kot eno crko), gredo skozi.

   Isto preverbo ima vmesnik (pomozno/eposta.ts), da napako pove takoj ob polju;
   seznama in primeri v testih morajo ostati enaki. */
package si.turnirko.pomozno;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

public final class ZatipkanaEposta {

    /* Neobstojeca koncnica -> prava. Preverjeno po seznamu IANA 30. 12. 2026;
       .co, .cm in .om obstajajo, zato so med SUMLJIVE. */
    private static final Map<String, String> KONCNICE = Map.ofEntries(
            Map.entry("con", "com"), Map.entry("cmo", "com"), Map.entry("ocm", "com"),
            Map.entry("vom", "com"), Map.entry("xom", "com"), Map.entry("cim", "com"),
            Map.entry("coom", "com"), Map.entry("comm", "com"), Map.entry("cpm", "com"),
            Map.entry("clm", "com"), Map.entry("ckm", "com"), Map.entry("copm", "com"),
            Map.entry("ner", "net"), Map.entry("nte", "net"), Map.entry("nett", "net"),
            Map.entry("met", "net"), Map.entry("nrt", "net"), Map.entry("ney", "net"),
            Map.entry("sii", "si"), Map.entry("ssi", "si"));

    private static final List<String> PONUDNIKI = List.of(
            "gmail.com", "hotmail.com", "outlook.com", "yahoo.com", "icloud.com",
            "googlemail.com", "protonmail.com", "siol.net", "telemach.net");

    /* Prave domene, ki so od ponudnika oddaljene eno crko. */
    private static final Set<String> PRAVE = Set.of("mail.com", "email.com", "ymail.com", "cloud.com");

    /* Koncnice, ki so pri ponudniku s .com nedokoncan ali preskocen .com. */
    private static final Set<String> SUMLJIVE = Set.of("co", "cm", "om", "c");

    private ZatipkanaEposta() {}

    /* Kaj je z naslovom narobe, v obliki za uporabnika; prazno, ce je v redu.
       `cigava` je sklonjena oznaka polja ("e-pošti", "e-pošti skrbnika"). */
    public static Optional<String> napaka(String email, String cigava) {
        String domena = domena(email);
        String prava = predlog(domena);
        if (prava != null) {
            return Optional.of("V " + cigava + " je tipkarska napaka: »" + domena + "« namesto »" + prava
                    + "«. Koda na tak naslov ne pride.");
        }
        return domena.matches("[^@\\s.,]+(\\.[^@\\s.,]+)*\\.[^@\\s.,]{2,}")
                ? Optional.empty()
                : Optional.of("Naslov v " + cigava + " ni popoln. Primer: ime@gmail.com.");
    }

    /* Prava domena namesto vpisane ali null, ce tipkarske napake ne prepoznamo. */
    static String predlog(String vpisana) {
        String d = vpisana.replace(',', '.').replaceAll("\\.{2,}", ".").replaceAll("\\.$", "");
        d = popraviPonudnika(popraviKoncnico(d));
        return d.equals(vpisana) || d.indexOf('.') < 0 ? null : d;
    }

    private static String domena(String email) {
        String e = email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
        return e.substring(e.lastIndexOf('@') + 1);
    }

    private static String popraviKoncnico(String d) {
        int pika = d.lastIndexOf('.');
        String prava = pika < 0 ? null : KONCNICE.get(d.substring(pika + 1));
        return prava == null ? d : d.substring(0, pika + 1) + prava;
    }

    private static String popraviPonudnika(String d) {
        if (PRAVE.contains(d)) {
            return d;
        }
        if (d.startsWith("gmail.")) {
            return "gmail.com"; // Gmail drugih koncnic nima
        }
        String ponudnik = najblizji(d);
        if (ponudnik != null) {
            return ponudnik;
        }
        /* "gmail" brez koncnice in "gmaill.co": ime ponudnika, koncnica pa manjka ali je odrezana. */
        int pika = d.lastIndexOf('.');
        if (pika < 0 || SUMLJIVE.contains(d.substring(pika + 1))) {
            String ime = pika < 0 ? d : d.substring(0, pika);
            for (String koncnica : pika < 0 ? List.of(".com", ".net") : List.of(".com")) {
                ponudnik = PRAVE.contains(ime + koncnica) ? null : najblizji(ime + koncnica);
                if (ponudnik != null) {
                    return ponudnik;
                }
            }
        }
        return d;
    }

    private static String najblizji(String d) {
        for (String p : PONUDNIKI) {
            if (najvecEnaNapaka(d, p)) {
                return p;
            }
        }
        return null;
    }

    /* Enaka niza ali ena napaka: izpuscena, odvecna ali druga crka, zamenjani sosednji. */
    static boolean najvecEnaNapaka(String a, String b) {
        int spredaj = 0;
        int najvec = Math.min(a.length(), b.length());
        while (spredaj < najvec && a.charAt(spredaj) == b.charAt(spredaj)) {
            spredaj++;
        }
        int zadaj = 0;
        while (zadaj < najvec - spredaj
                && a.charAt(a.length() - 1 - zadaj) == b.charAt(b.length() - 1 - zadaj)) {
            zadaj++;
        }
        String razlikaA = a.substring(spredaj, a.length() - zadaj);
        String razlikaB = b.substring(spredaj, b.length() - zadaj);
        if (razlikaA.length() <= 1 && razlikaB.length() <= 1) {
            return true;
        }
        return razlikaA.length() == 2 && razlikaB.length() == 2
                && razlikaA.charAt(0) == razlikaB.charAt(1) && razlikaA.charAt(1) == razlikaB.charAt(0);
    }
}
