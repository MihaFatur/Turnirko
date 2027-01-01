/* Racun igralca za administratorjev pregled: kaj je oseba navedla ob
   registraciji, v katerem stanju je racun in s katerim igralcem je povezan.
   Predlogi so igralci iz sifranta, ki se ujemajo z navedenim imenom -
   potrditev je zato en klik. Pogled je samo administratorjev, zato sme
   nositi tudi navedeni datum rojstva (podlaga za pravo povezavo). Enako
   velja za naročnino: administrator mora videti, kdo ima kateri paket, tudi
   pred potrditvijo racuna. Isto za zadnjo prijavo, porabo paketa in dnevnik
   (stran Dostopi: karton racuna). */
package si.turnirko.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import si.turnirko.modeli.CiklusPlacila;
import si.turnirko.modeli.Igralec;
import si.turnirko.modeli.Paket;
import si.turnirko.modeli.StatusNarocnine;
import si.turnirko.modeli.StatusRacuna;
import si.turnirko.modeli.Uporabnik;
import si.turnirko.modeli.VirPovezave;
import si.turnirko.modeli.Vloga;

public record RacunIgralcaDto(
        Long id,
        String email,
        // vloga loci racun igralca od organizatorja (potrjevanje je razlicno)
        Vloga vloga,
        String prijavljenoIme,
        String prijavljeniPriimek,
        LocalDate prijavljeniDatumRojstva,
        String klubZelja,
        // potrjen klub organizatorja (pri igralcu prazen)
        Long idKlub,
        String klub,
        StatusRacuna status,
        boolean aktiven,
        // pri cakajocem racunu je to zacasna povezava: racun do odlocitve deluje kot povezan
        Long idIgralec,
        String imeIgralca,
        // ali je lastnik naslova vpisal kodo; nepotrjene registracije se same izbrisejo
        boolean emailPotrjen,
        // null = skrbnik ni potreben; false = se caka; true = soglasje dano
        Boolean skrbnikPotrjen,
        // kdo je racun povezal z igralcem (samodejne povezave admin lahko razveze)
        VirPovezave virPovezave,
        LocalDateTime povezanOb,
        LocalDateTime ustvarjenOb,
        // placilni paket racuna (vedno izpolnjen; vsebina je odvisna od vloge)
        NarocninaRacuna narocnina,
        List<PredlogIgralcaDto> predlogi,
        // zakaj racun igralca caka na admina (isto besedilo kot v e-posti); null, ce ne caka
        String razlogCakanja,
        // oseba je najdeni zapis ob registraciji zavrnila: karton igralca ne izbere vnaprej
        boolean niMojZapis,
        // samo organizator: administrator mu je odprl branje listkov s fotografije (V89)
        boolean branjeListkov,
        // zadnja prijava (prva overjena zahteva po 30 min mirovanja), prazno = nikoli
        LocalDateTime zadnjaPrijava,
        int prijavNaZadnjih30Dni,
        // samo organizator s paketom
        Poraba poraba,
        // najnovejsi prvi, najvec 8
        List<Dogodek> dnevnik
) {

    public static RacunIgralcaDto iz(Uporabnik u, List<PredlogIgralcaDto> predlogi, String razlogCakanja,
                                     NarocninaRacuna narocnina, Prijave prijave, Poraba poraba,
                                     List<Dogodek> dnevnik) {
        return new RacunIgralcaDto(
                u.getId(),
                u.getUporabniskoIme(),
                u.getVloga(),
                u.getPrijavljenoIme(),
                u.getPrijavljeniPriimek(),
                u.getPrijavljeniDatumRojstva(),
                u.getKlubZelja() != null ? u.getKlubZelja().getIme() : null,
                u.getKlub() != null ? u.getKlub().getId() : null,
                klub(u),
                u.getStatus(),
                u.isAktiven(),
                u.getIgralec() != null ? u.getIgralec().getId() : null,
                u.getIgralec() != null ? u.getIgralec().polnoIme() : null,
                u.jeEmailPotrjen(),
                u.getEmailSkrbnika() == null ? null : !u.cakaSkrbnika(),
                u.getVirPovezave(),
                u.getPovezanOb(),
                u.getUstvarjenOb(),
                narocnina,
                predlogi,
                razlogCakanja,
                u.isNiMojZapis(),
                u.isBranjeListkov(),
                prijave == null ? null : prijave.zadnja(),
                prijave == null ? 0 : prijave.vZadnjih30Dneh(),
                poraba,
                dnevnik);
    }

    /* Klub racuna: pri organizatorju potrjen klub, pri igralcu klub povezanega
       igralca (racun sam kluba nima; prej je bil pri igralcu prazen). */
    private static String klub(Uporabnik u) {
        if (u.getKlub() != null) {
            return u.getKlub().getIme();
        }
        return u.getIgralec() != null && u.getIgralec().getKlub() != null
                ? u.getIgralec().getKlub().getIme()
                : null;
    }

    /* Naročnina racuna. Igralec brez zapisa je BREZPLACNO (Free); organizator
       brez zapisa nima paketa (paket = null), ker ga zapis dobi sele s placilom.
       Stanje se pokaze ne glede na vlogo, tudi ce racun se caka na potrditev -
       placan paket pred potrditvijo je ravno tisto, kar admin mora videti. */
    public record NarocninaRacuna(
            Paket paket,
            // null = zapisa ni (igralec Free ali organizator brez paketa)
            StatusNarocnine status,
            CiklusPlacila ciklus,
            // konec placanega obdobja kot koledarski dan (ISO), null brez zapisa
            LocalDate obdobjeDo,
            // ali paket zdaj daje pravice (preklicana ostane true do konca obdobja)
            boolean veljavna
    ) {}

    /* Zadnja prijava in stevilo prijav v zadnjih 30 dneh (RacunDnevnikStoritev). */
    public record Prijave(LocalDateTime zadnja, int vZadnjih30Dneh) {}

    /* Poraba organizatorjevega paketa v tekoci sezoni - isti stevili, ki ju
       preverja ustvarjanje (NarocninaStoritev), ne stetje vrstic. */
    public record Poraba(Kvota lige, Kvota turnirji) {}

    public record Kvota(int uporabljeno, int najvec) {}

    /* Vrstica dnevnika racuna. */
    public record Dogodek(LocalDateTime ob, String tekst) {}

    /* Kako dobro sifrant pozna datum rojstva igralca. */
    public enum NatancnostDatuma { TOCEN, SAMO_LETNIK, UGIBAN, NEZNAN }

    /* Kandidat za povezavo. Igralci, ki racun ze imajo, so oznaceni, da jih
       administrator ne poveze dvakrat. Datum rojstva iz sifranta stoji ob
       navedenem, ker admin osebo prepozna ravno po njem. */
    public record PredlogIgralcaDto(
            Long idIgralec,
            String polnoIme,
            String klub,
            boolean zeImaRacun,
            // na igralca caka (zacasno povezan) se en racun; potrditev tega ga izrine
            boolean cakaDrugRacun,
            // null, ce ni znan; pri SAMO_LETNIK in UGIBAN je 1. januar letnika
            LocalDate datumRojstva,
            NatancnostDatuma natancnostDatuma,
            // ali datum z racuna sifrantu ne nasprotuje (enak, isti letnik, ugiban ali neznan)
            boolean datumSeUjema
    ) {
        public static PredlogIgralcaDto iz(Igralec i, boolean zeImaRacun, boolean cakaDrugRacun,
                                           boolean datumSeUjema) {
            return new PredlogIgralcaDto(i.getId(), i.polnoIme(),
                    i.getKlub() != null ? i.getKlub().getIme() : null, zeImaRacun, cakaDrugRacun,
                    i.jeRojstvoNeznano() ? null : i.getDatumRojstva(), natancnost(i), datumSeUjema);
        }

        private static NatancnostDatuma natancnost(Igralec i) {
            if (i.jeRojstvoNeznano()) {
                return NatancnostDatuma.NEZNAN;
            }
            return i.isDatumRojstvaUgiban() ? NatancnostDatuma.UGIBAN
                    : i.jeZnanSamoLetnik() ? NatancnostDatuma.SAMO_LETNIK : NatancnostDatuma.TOCEN;
        }
    }
}
