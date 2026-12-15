/* "Zadnji izidi" na domaci strani: kaj se je nazadnje odigralo, najnovejse prvo.

   Razvrstitev je po dnevu IGRANJA in ne po vrstnem redu vnosa: uvozena zgodovina
   dobi najvisje id-je in po njih bi bil "zadnji izid" turnir izpred leta dni.

   Odlocitve, ki jih ne razbij:
   - Liga je en sklop in nosi samo srecanja zadnjega kola (DNI_ENEGA_KOLA od
     najnovejsega): sicer bi ena liga z dvema koloma zasedla ves sklop. Meri se po
     dnevih in ne po stevilki kola, ker se ekipe neuradno dogovorijo za menjavo
     termina in odigrajo srecanje drugega kola isti teden.
   - Dan srecanja je Srecanje.casOdigranja (isto pravilo kot rating in profil).
     Datum v prihodnosti ni izid, ki ga je kdo ze videl - izpade.
   - Med izbranimi sta liga IN turnir, ce sta se oba igrala nedavno (DNI_OBEH_VRST).
     Lig je v sezoni deset in vsaka ima kolo vsak teden: po golem datumu bi sobotni
     turnir v ponedeljek izrinile nedeljske lige.
   - Prenesena srecanja (V39) so bila odigrana v drugi ligi in tam ze stejejo.
   - Turnir pride na seznam, ko ima zmagovalca vsaj ene ZAKLJUCENE kategorije;
     vecdnevni turnir se razvrsti po zadnjem dnevu.
   - Zgodovina starejsa od DNI_NAZAJ se ne pokaze: "zadnji izidi" izpred treh
     mesecev gledalcu povejo, da stran ne zivi. Vmesnik sklopa takrat nima. */
package si.turnirko.storitve;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import si.turnirko.dto.ZadnjiIzidiDto;
import si.turnirko.dto.ZadnjiIzidiDto.IzidSrecanja;
import si.turnirko.dto.ZadnjiIzidiDto.Vrsta;
import si.turnirko.dto.ZadnjiIzidiDto.Zmagovalec;
import si.turnirko.modeli.Srecanje;
import si.turnirko.pomozno.SlovenskaAbeceda;
import si.turnirko.repozitoriji.PrijavaRepozitorij;
import si.turnirko.repozitoriji.SrecanjeRepozitorij;

@Service
public class ZadnjiIzidiStoritev {

    /* Dve vrsti po dve tekmovanji na namizju. */
    static final int TEKMOVANJ = 4;
    /* Pokrije novoletni premor, ne pa poletnega. */
    static final int DNI_NAZAJ = 45;
    /* Kolo se razvlece od cetrtka do nedelje; dan vec bi pri SNTL v isti sklop
       dal nedeljo prejsnjega in soboto tega kola. */
    static final int DNI_ENEGA_KOLA = 4;
    static final int DNI_OBEH_VRST = 14;

    private final SrecanjeRepozitorij srecanjeRepozitorij;
    private final PrijavaRepozitorij prijavaRepozitorij;
    private final PredpomnilnikBranja predpomnilnik;

    public ZadnjiIzidiStoritev(SrecanjeRepozitorij srecanjeRepozitorij,
                               PrijavaRepozitorij prijavaRepozitorij,
                               PredpomnilnikBranja predpomnilnik) {
        this.srecanjeRepozitorij = srecanjeRepozitorij;
        this.prijavaRepozitorij = prijavaRepozitorij;
        this.predpomnilnik = predpomnilnik;
    }

    /* Za vse gledalce isto, zato iz predpomnilnika (razveljavi ga vsak zapis). */
    @Transactional(readOnly = true)
    public List<ZadnjiIzidiDto> zadnji() {
        LocalDate danes = PotekLige.danes();
        return predpomnilnik.vrni("zadnji-izidi", danes, () -> doDne(danes));
    }

    private List<ZadnjiIzidiDto> doDne(LocalDate danes) {
        LocalDate od = danes.minusDays(DNI_NAZAJ);
        List<ZadnjiIzidiDto> vsi = new ArrayList<>(lige(od, danes));
        vsi.addAll(turnirji(od, danes));
        vsi.sort(Comparator.comparing(ZadnjiIzidiDto::datumDo).reversed()
                .thenComparing(ZadnjiIzidiDto::ime, SlovenskaAbeceda.RED)
                .thenComparing(ZadnjiIzidiDto::idTekmovanja));
        return izberi(vsi, danes.minusDays(DNI_OBEH_VRST));
    }

    /* Prvih TEKMOVANJ; vrsta, ki je med njimi ni, dobi zadnje mesto, ce je dovolj
       sveza. Izrinjeno je vedno starejse od vseh ostalih, zato vrstni red ostane. */
    private static List<ZadnjiIzidiDto> izberi(List<ZadnjiIzidiDto> vsi, LocalDate svezeOd) {
        List<ZadnjiIzidiDto> izbrani = new ArrayList<>(vsi.subList(0, Math.min(TEKMOVANJ, vsi.size())));
        for (Vrsta vrsta : Vrsta.values()) {
            if (izbrani.stream().anyMatch(i -> i.vrsta() == vrsta)) {
                continue;
            }
            vsi.stream()
                    .filter(i -> i.vrsta() == vrsta && !i.datumDo().isBefore(svezeOd))
                    .findFirst()
                    .ifPresent(i -> izbrani.set(izbrani.size() - 1, i));
        }
        return List.copyOf(izbrani);
    }

    // ---------- Lige ----------

    private List<ZadnjiIzidiDto> lige(LocalDate od, LocalDate danes) {
        Map<Long, List<Srecanje>> poLigah = new LinkedHashMap<>();
        for (Srecanje s : srecanjeRepozitorij.najdiKoncanaOd(od.atStartOfDay())) {
            LocalDateTime cas = s.casOdigranja();
            if (cas == null || cas.toLocalDate().isBefore(od) || cas.toLocalDate().isAfter(danes)) {
                continue;
            }
            poLigah.computeIfAbsent(s.getLiga().getId(), id -> new ArrayList<>()).add(s);
        }
        return poLigah.values().stream().map(ZadnjiIzidiStoritev::zadnjeKolo).toList();
    }

    private static ZadnjiIzidiDto zadnjeKolo(List<Srecanje> srecanjaLige) {
        LocalDate zadnji = srecanjaLige.stream().map(ZadnjiIzidiStoritev::dan)
                .max(Comparator.naturalOrder()).orElseThrow();
        List<Srecanje> kolo = srecanjaLige.stream()
                .filter(s -> !dan(s).isBefore(zadnji.minusDays(DNI_ENEGA_KOLA)))
                .toList();
        LocalDate prvi = kolo.stream().map(ZadnjiIzidiStoritev::dan)
                .min(Comparator.naturalOrder()).orElseThrow();

        boolean koncnica = kolo.stream().allMatch(Srecanje::jeKoncnica);
        int stevilkaKola = kolo.get(0).getKolo();
        boolean istoKolo = kolo.stream()
                .allMatch(s -> !s.jeKoncnica() && s.getKolo() == stevilkaKola);

        return new ZadnjiIzidiDto(Vrsta.LIGA, kolo.get(0).getLiga().getId(),
                kolo.get(0).getLiga().getIme(), prvi, zadnji,
                istoKolo ? stevilkaKola : null, koncnica,
                kolo.stream().map(s -> new IzidSrecanja(s.getId(),
                        s.getEkipaDomaci().prikazanoIme(), s.getEkipaGost().prikazanoIme(),
                        s.getDobljeneDomaci(), s.getDobljeneGost(), s.isBrezBoja())).toList(),
                List.of());
    }

    private static LocalDate dan(Srecanje s) {
        return s.casOdigranja().toLocalDate();
    }

    // ---------- Turnirji ----------

    private List<ZadnjiIzidiDto> turnirji(LocalDate od, LocalDate danes) {
        Map<Long, Turnir> turnirji = new LinkedHashMap<>();
        for (Object[] v : prijavaRepozitorij.zmagovalciTurnirjevVObdobju(od, danes)) {
            LocalDate zacetek = (LocalDate) v[2];
            LocalDate konec = Objects.requireNonNullElse((LocalDate) v[3], zacetek);
            Turnir turnir = turnirji.computeIfAbsent((Long) v[0], id -> new Turnir(id, (String) v[1],
                    // zadnji dan v prihodnosti: del kategorij je ze koncanih, danes se se igra
                    zacetek, konec.isAfter(danes) ? danes : konec, new LinkedHashMap<>()));
            /* Dogodek z dvema prvima mestoma se bere kot v vrstici turnirja: prvo
               (PovzetkiStoritev). */
            turnir.zmagovalci().putIfAbsent((Long) v[4],
                    new Zmagovalec((Long) v[4], (String) v[5], ImeZmagovalca.izVrstice(v, 6)));
        }
        return turnirji.values().stream()
                .map(t -> new ZadnjiIzidiDto(Vrsta.TURNIR, t.id(), t.ime(), t.zacetek(), t.konec(),
                        null, false, List.of(), List.copyOf(t.zmagovalci().values())))
                .toList();
    }

    private record Turnir(Long id, String ime, LocalDate zacetek, LocalDate konec,
                          Map<Long, Zmagovalec> zmagovalci) {}
}
