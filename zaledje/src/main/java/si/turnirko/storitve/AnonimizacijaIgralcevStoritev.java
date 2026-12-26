/* Anonimizacija igralca na njegovo zahtevo (GDPR cl. 17 in 21; V83, prva
   zahteva 7. 12. 2026). Pravila v docs/pravila/igralci.md.

   Igralec zahteva izbris ali, ce ta ni mogoc, anonimizacijo. Tekem ne
   brisemo: so tudi zapis nasprotnikov (njihovi izidi, mesta in rating bi se
   spremenili). Zato se izbrisejo OSEBNI PODATKI zapisa, tekme pa ostanejo pod
   imenom »Anonimni igralec N«:

   - ime in priimek -> »Anonimni igralec N« (»Anonimna igralka N«); N je
     zaporedna stevilka anonimizacije in ne pove nicesar o osebi,
   - datum rojstva -> 1. 1. letnika, oznacen kot ugiban: sidro ratinga in
     starostni pas bereta samo letnik (StarostniPas), zato preracun ratinga po
     anonimizaciji da iste stevilke kot prej,
   - e-posta, telefon, naslov, kraj, licenca, igralna roka, klub -> prazno,
     tudi klub ob prijavi na vseh njegovih prijavah,
   - spremljanja in druzinske povezave DRUGIH racunov na igralca se izbrisejo;
     racun osebe same ostane povezan (izbris racuna je posebno dejanje na
     strani Dostopi, izid anonimizacije nanj opozori),
   - profilna slika racuna osebe se izbrise in nove ni mogoce naloziti: obraz bi
     sicer se naprej stal ob anonimnem imenu,
   - ime v dnevniku racunov (tudi starsev in navijacev, ki so igralca dodali v
     druzino) zamenja anonimna oznaka.

   Ostane: spol (lestvice M/Z), tekme in rating, povezave na vire (Stupa) -
   prav te poskrbijo, da sinhronizacija osebe ne ustvari znova, ampak njene nove
   tekme zapise pod anonimiziranega. Za osebo, ki jo prinese vir pod novim
   identifikatorjem ali jo organizator vpise na roke, ostanejo ODTISI (V83,
   pomozno/OdtisOsebe): zgostitve imena z letnikom, licence z letnikom in
   samega imena. Izvirnih podatkov po anonimizaciji v bazi ni.

   Anonimizacija je NEPOVRATNA: podatkov, ki jih je izbrisala, ni vec (razen v
   varnostnih kopijah, ki se izmenjajo po svojem urniku). */
package si.turnirko.storitve;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Query;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import si.turnirko.dto.AnonimizacijaIgralcaDto;
import si.turnirko.dto.IgralecDto;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.izjeme.NiNajdenoIzjema;
import si.turnirko.modeli.Igralec;
import si.turnirko.modeli.OdtisIgralca;
import si.turnirko.modeli.RatingStanje;
import si.turnirko.modeli.Spol;
import si.turnirko.pomozno.OdtisOsebe;
import si.turnirko.repozitoriji.IgralecRepozitorij;
import si.turnirko.repozitoriji.OdtisIgralcaRepozitorij;
import si.turnirko.repozitoriji.RatingStanjeRepozitorij;

@Service
public class AnonimizacijaIgralcevStoritev {

    private final IgralecRepozitorij igralecRepozitorij;
    private final OdtisIgralcaRepozitorij odtisRepozitorij;
    private final RatingStanjeRepozitorij ratingStanjeRepozitorij;

    @PersistenceContext
    private EntityManager em;

    public AnonimizacijaIgralcevStoritev(IgralecRepozitorij igralecRepozitorij,
                                         OdtisIgralcaRepozitorij odtisRepozitorij,
                                         RatingStanjeRepozitorij ratingStanjeRepozitorij) {
        this.igralecRepozitorij = igralecRepozitorij;
        this.odtisRepozitorij = odtisRepozitorij;
        this.ratingStanjeRepozitorij = ratingStanjeRepozitorij;
    }

    /* Anonimizira igralca (samo ADMIN - veriga, splosno pravilo za /api/**). */
    @Transactional
    public AnonimizacijaIgralcaDto anonimiziraj(Long id) {
        Igralec igralec = igralecRepozitorij.najdiZVsem(id)
                .orElseThrow(() -> new NiNajdenoIzjema("Igralec z id " + id + " ne obstaja."));
        if (igralec.isAnonimiziran()) {
            throw new DomenskaIzjema("Igralec je že anonimiziran.");
        }
        String ime = igralec.getIme();
        String priimek = igralec.getPriimek();
        shraniOdtise(igralec, igralec);

        /* Racun osebe ostane povezan: potrjen racun igralca mora imeti igralca
           (omejitev uporabnik_check). Izbris racuna je posebno dejanje na strani
           Dostopi - izid admina na to opozori. */
        boolean imaRacun = stej("SELECT count(*) FROM uporabnik WHERE id_igralec = ?1", id) > 0;
        String oznaka = oznaka(igralec.getSpol(), stevilka());
        // pred izbrisom druzinskih povezav: povedo, v katerih dnevnikih je ime
        pocistiRacune(igralec, id, oznaka);
        posodobi("DELETE FROM spremljan_igralec WHERE id_igralec = ?1", id);
        posodobi("DELETE FROM druzina_povezava WHERE id_igralec = ?1", id);
        posodobi("DELETE FROM igralec_ni_duplikat WHERE id_igralec_a = ?1 OR id_igralec_b = ?1", id);
        // klub ob prijavi bi ob anonimnem imenu se vedno ozil krog oseb
        posodobi("UPDATE prijava SET id_klub_ob_prijavi = NULL WHERE id_igralec = ?1", id);
        posodobi("UPDATE prijava SET id_klub_ob_prijavi_2 = NULL WHERE id_igralec_2 = ?1", id);
        /* Dnevnik uvozov (samo admin) nosi imena novih igralcev in odlocitev v
           besedilu povzetka. Ime se nadomesti po najboljsih moceh (obe obliki,
           ki ju porocilo uporablja); posnetki vira na disku so kopija javnega
           vira in ostanejo. */
        for (String oblika : List.of(ime + " " + priimek, priimek + " " + ime)) {
            posodobi("UPDATE uvoz_zagon SET povzetek = replace(povzetek, ?1, ?2) WHERE povzetek LIKE ?3",
                    oblika, oznaka, "%" + oblika + "%");
        }

        izbrisiOsebnePodatke(igralec, oznaka);
        igralecRepozitorij.saveAndFlush(igralec);
        return new AnonimizacijaIgralcaDto(dto(igralec), imaRacun);
    }

    /* Zdruzitev dvojnika V anonimiziranega (IgralciZdruzitevStoritev): odvecni je
       ista oseba pod imenom, zato njegovi kljuci postanejo odtisi
       anonimiziranega, njegov zapis pa izgubi osebne podatke kot anonimiziran. */
    void prevzemiDvojnika(Igralec odvecen, Igralec anonimiziran) {
        shraniOdtise(odvecen, anonimiziran);
        // racun dvojnika je ob zdruzitvi ze presel na anonimiziranega
        pocistiRacune(odvecen, anonimiziran.getId(), anonimiziran.polnoIme());
        izbrisiOsebnePodatke(odvecen, anonimiziran.polnoIme());
    }

    /* Anonimiziran igralec, ki mu oseba zanesljivo pripada (ime z letnikom ali
       licenca z letnikom), za uvoz in vpis. */
    @Transactional(readOnly = true)
    public Optional<Igralec> zanesljivZadetek(String polnoIme, LocalDate rojstvo, String licenca) {
        return prvi(OdtisOsebe.zanesljivi(polnoIme, rojstvo, licenca));
    }

    /* Anonimiziran igralec z enakim imenom (brez letnika) - samo predlog. */
    @Transactional(readOnly = true)
    public Optional<Igralec> zadetekPoImenu(String polnoIme) {
        String zgostitev = OdtisOsebe.poImenu(polnoIme);
        return zgostitev == null ? Optional.empty() : prvi(List.of(zgostitev));
    }

    /* Rocni vpis (nov igralec ali popravek drugega) ne sme ustvariti znova
       osebe, ki je zahtevala anonimizacijo: organizator jo prijavi kot
       anonimiziranega. Sporocilo pove, pod katerim imenom - vpisovalec osebo
       tako ali tako pozna, saj je vpisal njeno ime. */
    @Transactional(readOnly = true)
    public void preveriVpis(String ime, String priimek, LocalDate rojstvo, String licenca, Long izvzemi) {
        zanesljivZadetek(ime + " " + priimek, rojstvo, licenca)
                .filter(i -> !i.getId().equals(izvzemi))
                .ifPresent(i -> {
                    throw new DomenskaIzjema("Ta oseba je zahtevala, da je Turnirko ne objavlja z imenom."
                            + " Na tekmovanje jo prijavi kot »" + i.polnoIme() + "«.");
                });
    }

    private Optional<Igralec> prvi(List<String> zgostitve) {
        if (zgostitve.isEmpty()) {
            return Optional.empty();
        }
        return odtisRepozitorij.najdiPoZgostitvah(zgostitve).stream()
                .map(OdtisIgralca::getIgralec)
                .filter(Igralec::isAnonimiziran)
                .findFirst();
    }

    /* Kar o osebi hranijo racuni: javna profilna slika in ime v dnevniku racunov.
       idRacunov je zapis igralca, na katerega je povezan racun osebe. */
    private void pocistiRacune(Igralec igralec, Long idRacunov, String oznaka) {
        posodobi("DELETE FROM profilna_slika WHERE id_uporabnik IN"
                + " (SELECT id FROM uporabnik WHERE id_igralec = ?1)", idRacunov);
        String ime = igralec.polnoIme();
        /* Soimenjak: njegovo ime v dnevnikih ostane, zato gredo na vrsto samo racuni,
           povezani s to osebo. Sicer vsi - tudi dnevnik racuna, ki povezave nima vec. */
        boolean soimenjak = stej("SELECT count(*) FROM igralec WHERE ime = ?1 AND priimek = ?2 AND id <> ?3",
                igralec.getIme(), igralec.getPriimek(), igralec.getId()) > 0;
        String povezani = " AND id_racun IN (SELECT id FROM uporabnik WHERE id_igralec IN (?2, ?3)"
                + " UNION SELECT id_racun FROM druzina_povezava WHERE id_igralec IN (?2, ?3))";
        Query vrstice = soimenjak
                ? poizvedba("SELECT id, tekst FROM racun_dogodek WHERE position(?1 in tekst) > 0" + povezani,
                        ime, igralec.getId(), idRacunov)
                : poizvedba("SELECT id, tekst FROM racun_dogodek WHERE position(?1 in tekst) > 0", ime);
        /* Celo ime: »Marija Kos« ne sme zadeti »Marija Kosec«, »Ana Marija Kos« ali »Marija
           Kos Novak«. V dnevniku stoji ime med malimi besedami, velika zacetnica ob njem je
           torej del daljsega imena. */
        Pattern celoIme = Pattern.compile("(?<![\\p{L}\\p{N}-])(?<!\\p{Lu}[\\p{L}.'’-]{0,60} )" + Pattern.quote(ime)
                + "(?![\\p{L}\\p{N}-])(?! \\p{Lu})");
        for (Object vrstica : vrstice.getResultList()) {
            Object[] v = (Object[]) vrstica;
            posodobi("UPDATE racun_dogodek SET tekst = ?1 WHERE id = ?2",
                    celoIme.matcher((String) v[1]).replaceAll(Matcher.quoteReplacement(oznaka)), v[0]);
        }
    }

    private void shraniOdtise(Igralec vir, Igralec anonimiziran) {
        String polno = vir.getIme() + " " + vir.getPriimek();
        Set<String> zgostitve = new LinkedHashSet<>(
                OdtisOsebe.zanesljivi(polno, vir.getDatumRojstva(), vir.getNtzsLicenca()));
        String poImenu = OdtisOsebe.poImenu(polno);
        if (poImenu != null) {
            zgostitve.add(poImenu);
        }
        for (String zgostitev : zgostitve) {
            if (!odtisRepozitorij.existsByIgralecIdAndZgostitev(anonimiziran.getId(), zgostitev)) {
                odtisRepozitorij.save(new OdtisIgralca(anonimiziran, zgostitev));
            }
        }
    }

    private static void izbrisiOsebnePodatke(Igralec igralec, String oznaka) {
        int presledek = oznaka.indexOf(' ');
        igralec.setIme(oznaka.substring(0, presledek));
        igralec.setPriimek(oznaka.substring(presledek + 1));
        LocalDate rojstvo = igralec.getDatumRojstva();
        if (rojstvo != null) {
            igralec.setDatumRojstva(LocalDate.of(rojstvo.getYear(), 1, 1));
            // 1. 1. 1900 ostane »datum ni znan« in ni ugiban
            igralec.setDatumRojstvaUgiban(rojstvo.getYear() != 1900);
        }
        igralec.setEmail(null);
        igralec.setTelefonskaSt(null);
        igralec.setNaslov(null);
        igralec.setKraj(null);
        igralec.setNtzsLicenca(null);
        igralec.setIgralnaRoka(null);
        igralec.setKlub(null);
        // tuje drzavljanstvo v majhni ligi samo po sebi ozi krog oseb
        igralec.setDrzavljanstvo("SLO");
        if (igralec.getAnonimiziranOb() == null) {
            igralec.setAnonimiziranOb(LocalDateTime.now());
        }
    }

    /* Zaporedna stevilka nove anonimizacije: ena vec od najvecje doslej.
       Ne stetje zapisov - dvojnik, zdruzen v anonimiziranega, nosi isto
       oznako kot on in ne sme porabiti stevilke. */
    private long stevilka() {
        Object najvec = poizvedba("SELECT max(CAST(substring(priimek from '[0-9]+$') AS integer))"
                + " FROM igralec WHERE anonimiziran_ob IS NOT NULL").getSingleResult();
        return (najvec == null ? 0 : ((Number) najvec).longValue()) + 1;
    }

    static String oznaka(Spol spol, long stevilka) {
        return spol == Spol.ZENSKI ? "Anonimna igralka " + stevilka : "Anonimni igralec " + stevilka;
    }

    private IgralecDto dto(Igralec igralec) {
        Optional<RatingStanje> stanje = ratingStanjeRepozitorij
                .findByIgralecIdAndSistem(igralec.getId(), RatingStanje.SISTEM_TURNIRKO);
        return IgralecDto.iz(igralec, stanje.map(RatingStanje::getVrednost).orElse(null),
                stanje.map(RatingStanje::getStTekem).orElse(0));
    }

    private int posodobi(String sql, Object... parametri) {
        return poizvedba(sql, parametri).executeUpdate();
    }

    private long stej(String sql, Object... parametri) {
        return ((Number) poizvedba(sql, parametri).getSingleResult()).longValue();
    }

    private Query poizvedba(String sql, Object... parametri) {
        Query q = em.createNativeQuery(sql);
        for (int i = 0; i < parametri.length; i++) {
            q.setParameter(i + 1, parametri[i]);
        }
        return q;
    }
}
