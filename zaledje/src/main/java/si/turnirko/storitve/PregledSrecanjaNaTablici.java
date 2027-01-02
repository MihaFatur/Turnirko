/* Ligasko srecanje, kot je videti zdaj (V91): uradni izidi, dopolnjeni z osnutkom
   zapisnika (nacin ZAPISNIK) ali potekom tekem (nacin SODNIK). Isti pogled dobijo stran
   vecera, predal organizatorja in gledalci.

   Skriti postavi sta v zapisnik_srecanja do razkritja; sem ne pride nobena - pogled bere
   samo tekme srecanja, te pa nastanejo sele ob razkritju. */
package si.turnirko.storitve;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.springframework.stereotype.Component;

import si.turnirko.dto.NizVnos;
import si.turnirko.dto.PotekDto;
import si.turnirko.dto.VecerDto;
import si.turnirko.dto.ZapisnikTablice;
import si.turnirko.modeli.Ekipa;
import si.turnirko.modeli.Igralec;
import si.turnirko.modeli.PotekTekmeSrecanja;
import si.turnirko.modeli.Srecanje;
import si.turnirko.modeli.StatusTekmeSrecanja;
import si.turnirko.modeli.StranEkipe;
import si.turnirko.modeli.TekmaSrecanja;
import si.turnirko.modeli.TipTekmeSrecanja;
import si.turnirko.modeli.ZapisnikSrecanja;
import si.turnirko.repozitoriji.KaderEkipeRepozitorij;
import si.turnirko.repozitoriji.NizSrecanjaRepozitorij;
import si.turnirko.repozitoriji.TekmaSrecanjaRepozitorij;

@Component
class PregledSrecanjaNaTablici {

    private final TekmaSrecanjaRepozitorij tekmaRepozitorij;
    private final NizSrecanjaRepozitorij nizRepozitorij;
    private final KaderEkipeRepozitorij kaderRepozitorij;
    private final IgreSrecanjaNaNapravi igre;

    PregledSrecanjaNaTablici(TekmaSrecanjaRepozitorij tekmaRepozitorij, NizSrecanjaRepozitorij nizRepozitorij,
                             KaderEkipeRepozitorij kaderRepozitorij, IgreSrecanjaNaNapravi igre) {
        this.tekmaRepozitorij = tekmaRepozitorij;
        this.nizRepozitorij = nizRepozitorij;
        this.kaderRepozitorij = kaderRepozitorij;
        this.igre = igre;
    }

    /* Srecanje z vsem, kar potrebujejo pravila osnutka. */
    record Osnutek(List<TekmaSrecanja> tekme, List<OsnutekZapisnika.TekmaPravila> pravilaTekem,
                   OsnutekZapisnika.Pravila pravila, ZapisnikTablice.Stanje stanje,
                   List<ZapisnikTablice.Odlocitev> odlocitve) {

        int[] dobljene() {
            return OsnutekZapisnika.dobljene(stanje, pravilaTekem, pravila, odlocitve);
        }

        int odlocenih() {
            return (int) pravilaTekem.stream().filter(OsnutekZapisnika.TekmaPravila::uradna).count()
                    + OsnutekZapisnika.stete(stanje, pravilaTekem, pravila, odlocitve).size();
        }

        boolean popoln() {
            return !tekme.isEmpty() && OsnutekZapisnika.jePopoln(stanje, pravilaTekem, pravila, odlocitve);
        }
    }

    Osnutek osnutek(Srecanje s, ZapisnikSrecanja z) {
        List<TekmaSrecanja> tekme = tekmaRepozitorij.najdiZaSrecanje(s.getId());
        int nizov = s.pravila().steviloNizov();
        return new Osnutek(tekme, tekme.stream().map(PregledSrecanjaNaTablici::pravila).toList(),
                new OsnutekZapisnika.Pravila(nizov / 2 + 1, s.pravila().zmagZaSrecanje(),
                        idjiKadra(s.getEkipaDomaci()), idjiKadra(s.getEkipaGost())),
                stanje(z), odlocitve(z));
    }

    static ZapisnikTablice.Stanje stanje(ZapisnikSrecanja z) {
        return z == null || z.getStanje() == null ? ZapisnikTablice.Stanje.PRAZNO
                : JsonBranja.preberi(z.getStanje(), ZapisnikTablice.Stanje.class);
    }

    static List<ZapisnikTablice.Odlocitev> odlocitve(ZapisnikSrecanja z) {
        return z == null || z.getOdlocitve() == null ? List.of()
                : JsonBranja.preberi(z.getOdlocitve(), ZapisnikTablice.Odlocitve.class).tekme();
    }

    private static OsnutekZapisnika.TekmaPravila pravila(TekmaSrecanja t) {
        return new OsnutekZapisnika.TekmaPravila(t.getId(), t.getZaporedje(), t.getOznaka(),
                t.getTip() == TipTekmeSrecanja.DVOJICE, t.getStatus() != StatusTekmeSrecanja.CAKA,
                t.getStatus() == StatusTekmeSrecanja.KONCANA ? t.getZmagovalecStran() : null,
                idji(t.getIgralecDomaci(), t.getIgralecDomaci2()), idji(t.getIgralecGost(), t.getIgralecGost2()));
    }

    static List<Long> idji(Igralec a, Igralec b) {
        return Stream.of(a, b).filter(java.util.Objects::nonNull).map(Igralec::getId).toList();
    }

    private Set<Long> idjiKadra(Ekipa e) {
        return kaderRepozitorij.najdiZaEkipo(e.getId()).stream().map(k -> k.getIgralec().getId())
                .collect(Collectors.toCollection(HashSet::new));
    }

    Map<Long, List<NizVnos>> niziTekem(List<TekmaSrecanja> tekme) {
        List<Long> idji = tekme.stream().filter(t -> t.getStatus() == StatusTekmeSrecanja.KONCANA)
                .map(TekmaSrecanja::getId).toList();
        Map<Long, List<NizVnos>> nizi = new HashMap<>();
        if (!idji.isEmpty()) {
            nizRepozitorij.zaporedneTockeZaTekme(idji).stream()
                    .sorted(java.util.Comparator.comparingInt(v -> ((Number) v[1]).intValue()))
                    .forEach(v -> nizi.computeIfAbsent(((Number) v[0]).longValue(), k -> new ArrayList<>())
                            .add(new NizVnos(((Number) v[2]).intValue(), ((Number) v[3]).intValue())));
        }
        return nizi;
    }

    /* Tekme srecanja po vrsti, kot jih vidi gledalec. */
    List<VecerDto.TekmaVZivo> tekme(Srecanje s, ZapisnikSrecanja z) {
        boolean tece = z != null && z.tece();
        Osnutek o = osnutek(s, tece ? z : null);
        Map<Long, List<NizVnos>> nizi = niziTekem(o.tekme());
        Map<Long, PotekTekmeSrecanja> poteki = igre.poteki(o.tekme());
        Map<Long, ZapisnikTablice.Tekma> vpisi = o.stanje().tekme().stream()
                .collect(Collectors.toMap(ZapisnikTablice.Tekma::id, t -> t));
        Map<Long, ZapisnikTablice.Odlocitev> odlocitve = o.odlocitve().stream()
                .collect(Collectors.toMap(ZapisnikTablice.Odlocitev::idTekme, x -> x, (a, b) -> b));
        boolean menjave = vpisi.values().stream().anyMatch(t -> t.igralca1() != null || t.igralca2() != null);
        Map<Long, Igralec> kader = menjave ? kader(s) : Map.of();

        List<VecerDto.TekmaVZivo> rezultat = new ArrayList<>();
        for (TekmaSrecanja t : o.tekme()) {
            boolean dvojice = t.getTip() == TipTekmeSrecanja.DVOJICE;
            String ime1 = imena(t.getIgralecDomaci(), t.getIgralecDomaci2());
            String ime2 = imena(t.getIgralecGost(), t.getIgralecGost2());
            if (t.getStatus() != StatusTekmeSrecanja.CAKA) {
                boolean koncana = t.getStatus() == StatusTekmeSrecanja.KONCANA;
                rezultat.add(new VecerDto.TekmaVZivo(t.getId(), t.getZaporedje(), t.getOznaka(), dvojice, ime1, ime2,
                        t.getStatus().name(), t.getDobljeniNiziDomaci(), t.getDobljeniNiziGost(),
                        nizi.getOrDefault(t.getId(), List.of()), null, null, true,
                        koncana ? t.getIzidTip() : null, koncana ? t.getZmagovalecStran() : null, null));
                continue;
            }
            ZapisnikTablice.Tekma vpis = vpisi.get(t.getId());
            if (vpis != null && vpis.igralca1() != null) {
                ime1 = imena(vpis.igralca1(), kader, ime1);
            }
            if (vpis != null && vpis.igralca2() != null) {
                ime2 = imena(vpis.igralca2(), kader, ime2);
            }
            ZapisnikTablice.Odlocitev odlocitev = odlocitve.get(t.getId());
            if (odlocitev != null) {
                boolean prvi = odlocitev.zmagovalec() == StranEkipe.DOMACI;
                int zaZmago = o.pravila().nizovZaZmago();
                rezultat.add(new VecerDto.TekmaVZivo(t.getId(), t.getZaporedje(), t.getOznaka(), dvojice, ime1, ime2,
                        "KONCANA", prvi ? zaZmago : 0, prvi ? 0 : zaZmago, List.of(), null, null, false,
                        odlocitev.vrsta(), odlocitev.zmagovalec(), null));
                continue;
            }
            PotekTekmeSrecanja p = poteki.get(t.getId());
            if (p != null && p.getKoncanoOb() == null) {
                PotekDto potek = NapraveStoritev.izJson(p.getStanje());
                int[] n = OsnutekZapisnika.nizi(new ZapisnikTablice.Tekma(t.getId(), potek.nizi(), null, null, null,
                        null, null));
                rezultat.add(new VecerDto.TekmaVZivo(t.getId(), t.getZaporedje(), t.getOznaka(), dvojice, ime1, ime2,
                        "IGRA", n[0], n[1], potek.nizi(), potek.tocke(), NapraveStoritev.kdoServira(potek), false,
                        null, null, p.getMiza()));
                continue;
            }
            int[] n = OsnutekZapisnika.nizi(vpis);
            boolean odlocena = OsnutekZapisnika.jeOdlocena(vpis, o.pravila().nizovZaZmago());
            rezultat.add(new VecerDto.TekmaVZivo(t.getId(), t.getZaporedje(), t.getOznaka(), dvojice, ime1, ime2,
                    odlocena ? "KONCANA" : n[0] + n[1] > 0 ? "IGRA" : "CAKA", n[0], n[1],
                    vpis == null || vpis.nizi() == null ? List.of() : vpis.nizi(), null, null, false, null,
                    !odlocena ? null : n[0] > n[1] ? StranEkipe.DOMACI : StranEkipe.GOST, null));
        }
        return rezultat;
    }

    private Map<Long, Igralec> kader(Srecanje s) {
        Map<Long, Igralec> kader = new HashMap<>();
        for (Ekipa e : List.of(s.getEkipaDomaci(), s.getEkipaGost())) {
            kaderRepozitorij.najdiZaEkipo(e.getId()).forEach(k -> kader.put(k.getIgralec().getId(), k.getIgralec()));
        }
        return kader;
    }

    private static String imena(List<Long> idji, Map<Long, Igralec> kader, String prej) {
        Igralec a = kader.get(idji.get(0));
        Igralec b = idji.size() > 1 ? kader.get(idji.get(1)) : null;
        return a == null || (idji.size() > 1 && b == null) ? prej : imena(a, b);
    }

    private static String imena(Igralec a, Igralec b) {
        return b == null && a != null ? a.polnoIme() : IgreSrecanjaNaNapravi.priimki(a, b);
    }
}
