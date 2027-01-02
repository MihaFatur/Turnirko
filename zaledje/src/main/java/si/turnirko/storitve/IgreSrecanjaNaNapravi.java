/* Tekme ekipnega srecanja, ki jih vodijo naprave miz (V82 na turnirju, V91 v ligi):
   skupna pravila in zapis, neodvisna od tega, kje srecanje tece.

   Srecanje na dveh mizah: tekmo vodi miza, katere naprava jo je zacela. Druga miza dobi
   prvo naslednjo po vrsti, katere igralci so prosti - kdor se igra, ne more zaceti druge
   tekme (v DŠI in Savinji po dvojicah na prvi mizi na drugi ni vec nobenega prostega). */
package si.turnirko.storitve;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.springframework.stereotype.Component;

import si.turnirko.dto.NapravaDto;
import si.turnirko.dto.PotekDto;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.modeli.Ekipa;
import si.turnirko.modeli.FormatSrecanja;
import si.turnirko.modeli.Igralec;
import si.turnirko.modeli.NapravaMize;
import si.turnirko.modeli.PotekTekmeSrecanja;
import si.turnirko.modeli.Srecanje;
import si.turnirko.modeli.StatusTekmeSrecanja;
import si.turnirko.modeli.TekmaSrecanja;
import si.turnirko.modeli.TipTekmeSrecanja;
import si.turnirko.repozitoriji.KaderEkipeRepozitorij;
import si.turnirko.repozitoriji.PostavaSrecanjaRepozitorij;
import si.turnirko.repozitoriji.PotekTekmeSrecanjaRepozitorij;
import si.turnirko.repozitoriji.TekmaSrecanjaRepozitorij;

@Component
class IgreSrecanjaNaNapravi {

    private final TekmaSrecanjaRepozitorij igraRepozitorij;
    private final PotekTekmeSrecanjaRepozitorij potekRepozitorij;
    private final PostavaSrecanjaRepozitorij postavaRepozitorij;
    private final KaderEkipeRepozitorij kaderRepozitorij;

    IgreSrecanjaNaNapravi(TekmaSrecanjaRepozitorij igraRepozitorij, PotekTekmeSrecanjaRepozitorij potekRepozitorij,
                          PostavaSrecanjaRepozitorij postavaRepozitorij, KaderEkipeRepozitorij kaderRepozitorij) {
        this.igraRepozitorij = igraRepozitorij;
        this.potekRepozitorij = potekRepozitorij;
        this.postavaRepozitorij = postavaRepozitorij;
        this.kaderRepozitorij = kaderRepozitorij;
    }

    record IgraVTeku(TekmaSrecanja igra, PotekTekmeSrecanja potek) {}

    /* Kje je srecanje za glavo naprave: pri turnirju ekipna tekma, v ligi brez nje. */
    record Kraj(Long idTekme, String tekmovanje, String del, Integer miza, Integer miza2) {}

    /* Tekme srecanja, ki jih vodi naprava in se niso koncane (po mizi). */
    List<IgraVTeku> vTeku(Long idSrecanja) {
        List<TekmaSrecanja> igre = igraRepozitorij.najdiZaSrecanje(idSrecanja);
        Map<Long, PotekTekmeSrecanja> poteki = poteki(igre);
        List<IgraVTeku> vTeku = new ArrayList<>();
        for (TekmaSrecanja ig : igre) {
            PotekTekmeSrecanja z = poteki.get(ig.getId());
            if (z != null && z.getKoncanoOb() == null && ig.getStatus() == StatusTekmeSrecanja.CAKA) {
                vTeku.add(new IgraVTeku(ig, z));
            }
        }
        vTeku.sort(Comparator.comparingInt((IgraVTeku v) -> v.potek().getMiza()));
        return vTeku;
    }

    Map<Long, PotekTekmeSrecanja> poteki(List<TekmaSrecanja> igre) {
        return igre.isEmpty() ? Map.of()
                : potekRepozitorij.findAllById(igre.stream().map(TekmaSrecanja::getId).toList()).stream()
                        .collect(Collectors.toMap(PotekTekmeSrecanja::getIdTekmaSrecanja, p -> p));
    }

    /* Srecanje za napravo: izbira postave (samo turnir, ce je postave se ni) ali tekme po
       vrsti s poteki (tudi tiste, ki jih vodi druga miza: naprava jih pokaze, ne vodi). */
    NapravaDto.Srecanje dto(Srecanje s, Kraj kraj) {
        Srecanje.Pravila pravila = s.pravila();
        FormatSrecanja format = pravila.format();
        String ekipa1 = s.getEkipaDomaci().prikazanoIme();
        String ekipa2 = s.getEkipaGost().prikazanoIme();
        boolean brezPostave = postavaRepozitorij.countBySrecanjeId(s.getId()) == 0;
        NapravaDto.PostavaIzbira izbira = brezPostave && kraj.idTekme() != null
                ? new NapravaDto.PostavaIzbira(format.pozicijeDomaci(), format.pozicijeGost(), format.imaDvojice(),
                        format.izbiraDvojice(), clani(s.getEkipaDomaci()), clani(s.getEkipaGost()))
                : null;
        List<TekmaSrecanja> igre = brezPostave ? List.of() : igraRepozitorij.najdiZaSrecanje(s.getId());
        Map<Long, PotekTekmeSrecanja> poteki = poteki(igre);
        List<NapravaDto.Igra> igreDto = new ArrayList<>();
        for (TekmaSrecanja ig : igre) {
            PotekTekmeSrecanja z = poteki.get(ig.getId());
            igreDto.add(new NapravaDto.Igra(ig.getId(), ig.getZaporedje(), ig.getOznaka(),
                    ig.getTip() == TipTekmeSrecanja.DVOJICE,
                    igralec(ig.getIgralecDomaci(), ig.getIgralecDomaci2(), ekipa1),
                    igralec(ig.getIgralecGost(), ig.getIgralecGost2(), ekipa2),
                    ig.getStatus().name(), ig.getDobljeniNiziDomaci(), ig.getDobljeniNiziGost(),
                    z == null ? null : z.getMiza(), z == null ? null : NapraveStoritev.izJson(z.getStanje()),
                    z == null ? 0 : z.getRazlicica()));
        }
        int nizov = pravila.steviloNizov();
        return new NapravaDto.Srecanje(kraj.idTekme(), s.getId(), kraj.tekmovanje(), kraj.del(), ekipa1, ekipa2,
                pravila.zmagZaSrecanje(), s.getDobljeneDomaci(), s.getDobljeneGost(), nizov, nizov / 2 + 1,
                kraj.miza(), kraj.miza2(), izbira, igreDto);
    }

    List<NapravaDto.Clan> clani(Ekipa e) {
        return kaderRepozitorij.najdiZaEkipo(e.getId()).stream().map(k -> clan(k.getIgralec())).toList();
    }

    static NapravaDto.Clan clan(Igralec i) {
        return new NapravaDto.Clan(i.getId(), i.getIme(), i.getPriimek());
    }

    /* Ali naprava tekmo sme voditi: caka na izid in je ne vodi druga miza srecanja. */
    void preveriIgro(TekmaSrecanja igra, NapravaMize n) {
        if (igra.getStatus() == StatusTekmeSrecanja.NEODIGRANA) {
            throw new DomenskaIzjema("Srečanje je že odločeno, ta tekma se ne igra.");
        }
        if (igra.getStatus() != StatusTekmeSrecanja.CAKA) {
            throw new DomenskaIzjema("Izid te tekme je že vpisan na pultu. Pokliči organizatorja, če se ne ujema.");
        }
        PotekTekmeSrecanja z = potekRepozitorij.findById(igra.getId()).orElse(null);
        if (z != null && z.getMiza() != n.getMiza()) {
            throw new DomenskaIzjema("To tekmo vodi miza " + z.getMiza() + ".");
        }
    }

    /* Prvi zapis tekme pod zaklepom tekmovanja, da je dve mizi ne zacneta hkrati in da
       nihce ne igra dveh tekem naenkrat; nato samo novejsa razlicica. Vrne razlicico
       streznika. */
    int zapisiPotek(TekmaSrecanja igra, NapravaMize n, int razlicica, long casNaprave, PotekDto potek,
                    Runnable zakleniTekmovanje) {
        PotekDto p = NapraveStoritev.vCasStreznika(potek, System.currentTimeMillis() - casNaprave);
        PotekTekmeSrecanja z = potekRepozitorij.zaZapis(igra.getId()).orElse(null);
        if (z == null) {
            zakleniTekmovanje.run();
            z = potekRepozitorij.zaZapis(igra.getId()).orElse(null);
            if (z != null && z.getMiza() != n.getMiza()) {
                throw new DomenskaIzjema("To tekmo vodi miza " + z.getMiza() + ".");
            }
            if (z == null) {
                preveriProste(igra, n);
                z = new PotekTekmeSrecanja(igra.getId(), n.getMiza());
            }
        }
        if (z.getRazlicica() > 0 && razlicica <= z.getRazlicica()) {
            return z.getRazlicica();
        }
        z.setStanje(JsonBranja.zapisi(p));
        z.setRazlicica(razlicica);
        z.setIdNaprava(n.getId());
        z.setSpremenjenoOb(NapravaPristop.zdaj());
        if (z.getZacetekOb() == null && p.zacetekOb() != null) {
            z.setZacetekOb(LocalDateTime.ofInstant(Instant.ofEpochMilli(p.zacetekOb()), ZoneId.systemDefault())
                    .truncatedTo(ChronoUnit.MILLIS));
        }
        potekRepozitorij.save(z);
        return razlicica;
    }

    private void preveriProste(TekmaSrecanja igra, NapravaMize n) {
        for (IgraVTeku v : vTeku(igra.getSrecanje().getId())) {
            if (v.potek().getMiza() == n.getMiza()) {
                continue;
            }
            igralci(igra).filter(i -> igralci(v.igra()).anyMatch(d -> d.getId().equals(i.getId()))).findFirst()
                    .ifPresent(i -> {
                        throw new DomenskaIzjema(i.getPriimek() + " še igra na mizi " + v.potek().getMiza() + ".");
                    });
        }
    }

    static Stream<Igralec> igralci(TekmaSrecanja t) {
        return Stream.of(t.getIgralecDomaci(), t.getIgralecDomaci2(), t.getIgralecGost(), t.getIgralecGost2())
                .filter(Objects::nonNull);
    }

    /* Tekma je koncana na tej napravi (»nazadnje« na zaslonu cakanja). */
    void oznaciKonec(Long idIgre, Long idNaprava) {
        PotekTekmeSrecanja z = potekRepozitorij.findById(idIgre).orElseThrow();
        z.setKoncanoOb(NapravaPristop.zdaj());
        z.setIdNaprava(idNaprava);
    }

    /* Ponovljen konec (izgubljen odgovor) iste naprave je uspeh. */
    boolean jeKoncalaNaprava(Long idIgre, Long idNaprava) {
        PotekTekmeSrecanja z = potekRepozitorij.findById(idIgre).orElse(null);
        return z != null && z.getKoncanoOb() != null && idNaprava.equals(z.getIdNaprava());
    }

    static NapravaDto.Igralec igralec(Igralec a, Igralec b, String ekipa) {
        if (a == null) {
            return new NapravaDto.Igralec(null, "?", ekipa);
        }
        if (b == null) {
            return new NapravaDto.Igralec(a.getIme(), a.getPriimek(), ekipa);
        }
        return new NapravaDto.Igralec(null, a.getPriimek() + " / " + b.getPriimek(), ekipa);
    }

    static String priimki(Igralec a, Igralec b) {
        if (a == null) {
            return "?";
        }
        return b == null ? a.getPriimek() : a.getPriimek() + " / " + b.getPriimek();
    }
}
