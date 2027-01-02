/* Ligaski zapisnik na tablici (V91, nacin ZAPISNIK): ekipi sami vpiseta postavi in
   izide, izid velja, ko zapisnik potrdita obe.

   Skrita postava: dokler je ne vpiseta obe ekipi, je samo v zapisnik_srecanja in v
   nobenem odgovoru. Ob razkritju gre po poti organizatorja (SrecanjeStoritev) v uradno
   postavo, skrita zapisa se pobriseta.

   Osnutek: tablica poslje celotno stanje z narascajoco razlicico (kot potek tekme);
   odlocitve organizatorja (predaja, brez boja) so loceno in imajo prednost. Lestvica in
   rating se do potrditve ne spremenita.

   Potrditev: menjave in izidi se zapisejo v eni transakciji; ce streznik karkoli zavrne,
   ne velja nic in tablica pove razlog. Ponovljena potrditev je uspeh. Organizator
   zapisnik lahko potrdi namesto ekip ali ga prevzame (vpisane tekme postanejo uradne,
   ostale vpise na strani srecanja).

   Pravico (zeton in mesto na paru miz oziroma organizatorja) preveri klicatelj. Zaklep:
   najprej liga, nato vrstica osnutka. Navaden vpis drzi samo vrstico. */
package si.turnirko.storitve;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import jakarta.persistence.EntityManager;

import org.springframework.stereotype.Component;

import si.turnirko.dto.NapravaVnosi;
import si.turnirko.dto.PostavaVnos;
import si.turnirko.dto.VecerVnosi;
import si.turnirko.dto.ZapisnikTablice;
import si.turnirko.izjeme.DomenskaIzjema;
import si.turnirko.izjeme.NeveljavenVnosIzjema;
import si.turnirko.modeli.IzidTekme;
import si.turnirko.modeli.Srecanje;
import si.turnirko.modeli.SrecanjeVecera;
import si.turnirko.modeli.StatusSrecanja;
import si.turnirko.modeli.StranEkipe;
import si.turnirko.modeli.ZapisnikSrecanja;
import si.turnirko.repozitoriji.PostavaSrecanjaRepozitorij;
import si.turnirko.repozitoriji.SrecanjeRepozitorij;
import si.turnirko.repozitoriji.ZapisnikSrecanjaRepozitorij;

@Component
class ZapisnikTabliceStoritev {

    private final ZapisnikSrecanjaRepozitorij osnutki;
    private final SrecanjeRepozitorij srecanjeRepozitorij;
    private final PostavaSrecanjaRepozitorij postavaRepozitorij;
    private final SrecanjeStoritev srecanjeStoritev;
    private final PregledSrecanjaNaTablici pregled;
    private final ZacetekNaTablici zacetek;
    private final EntityManager em;

    ZapisnikTabliceStoritev(ZapisnikSrecanjaRepozitorij osnutki, SrecanjeRepozitorij srecanjeRepozitorij,
                            PostavaSrecanjaRepozitorij postavaRepozitorij, SrecanjeStoritev srecanjeStoritev,
                            PregledSrecanjaNaTablici pregled, ZacetekNaTablici zacetek,
                            EntityManager em) {
        this.osnutki = osnutki;
        this.srecanjeRepozitorij = srecanjeRepozitorij;
        this.postavaRepozitorij = postavaRepozitorij;
        this.srecanjeStoritev = srecanjeStoritev;
        this.pregled = pregled;
        this.zacetek = zacetek;
        this.em = em;
    }

    // ---------- tablica ----------

    /* Postava ene ekipe. Dokler postavi nista razkriti, jo ekipa lahko vpise znova. */
    void shraniPostavo(Long idSrecanja, NapravaVnosi.PostavaEkipe vnos) {
        ZapisnikSrecanja z = zaZapis(idSrecanja);
        if (z.getRazkritaOb() != null || postavaRepozitorij.countBySrecanjeId(idSrecanja) > 0) {
            throw new DomenskaIzjema("Postavi sta že vpisani.");
        }
        srecanjeStoritev.preveriPostavoEkipe(idSrecanja, vnos.stran(), vnos.mesta(), vnos.par());
        z.setPostava(vnos.stran(), JsonBranja.zapisi(new ZapisnikTablice.SkritaPostava(vnos.mesta(), vnos.par())));
        z.setSpremenjenoOb(NapravaPristop.zdaj());
    }

    /* Razkritje: obe skriti postavi postaneta postava srecanja, zapisnik je odprt. Ce je
       postavo ze vpisal organizator, se zapisnik samo odpre. */
    void zacni(SrecanjeVecera mesto, LocalDate dan) {
        Long id = mesto.getIdSrecanje();
        ZapisnikSrecanja z = zaZapis(id);
        if (z.getRazkritaOb() != null) {
            return; // ponovljen zahtevek
        }
        if (postavaRepozitorij.countBySrecanjeId(id) == 0) {
            if (z.postava(StranEkipe.DOMACI) == null || z.postava(StranEkipe.GOST) == null) {
                throw new DomenskaIzjema("Postavo morata vpisati obe ekipi.");
            }
            ZapisnikTablice.SkritaPostava d = skrita(z, StranEkipe.DOMACI);
            ZapisnikTablice.SkritaPostava g = skrita(z, StranEkipe.GOST);
            List<PostavaVnos.MestoVnos> mesta = new ArrayList<>(d.mesta());
            mesta.addAll(g.mesta());
            srecanjeStoritev.nastaviPostavoNaprave(id, new PostavaVnos(mesta, d.par(), g.par()));
        }
        zacetek.zabelezi(mesto, najdi(id), dan);
        z = osnutki.findById(id).orElseThrow();
        z.setPostava(StranEkipe.DOMACI, null);
        z.setPostava(StranEkipe.GOST, null);
        z.setRazkritaOb(NapravaPristop.zdaj());
        z.setSpremenjenoOb(NapravaPristop.zdaj());
        osnutki.save(z);
    }

    /* Novo stanje s tablice; vrne razlicico, ki jo ima streznik. */
    int shrani(Long idSrecanja, NapravaVnosi.Zapisnik vnos, Long idNaprava) {
        ZapisnikSrecanja z = vTeku(idSrecanja);
        if (vnos.razlicica() <= z.getRazlicica()) {
            return z.getRazlicica();
        }
        zapisiStanje(z, preveri(idSrecanja, z, vnos.stanje(), vnos.casNaprave()), vnos.razlicica(), idNaprava);
        return vnos.razlicica();
    }

    /* Obe ekipi sta potrdili. Ponovitev (izgubljen odgovor) je uspeh. */
    void potrdi(Long idSrecanja, NapravaVnosi.PotrdiZapisnik vnos, Long idNaprava) {
        ZapisnikSrecanja z = zaklenjen(idSrecanja).orElseThrow(() -> new DomenskaIzjema(NI_ZACET));
        if (z.getPotrjenOb() != null) {
            return;
        }
        z = preveriVTeku(z);
        if (vnos.razlicicaOdlocitev() != z.getRazlicicaOdlocitev()) {
            throw new DomenskaIzjema("Organizator je medtem spremenil zapisnik. Preglejta ga in potrdita znova.");
        }
        if (!vnos.stanje().potrditev1() || !vnos.stanje().potrditev2()) {
            throw new NeveljavenVnosIzjema("Zapisnik morata potrditi obe ekipi.");
        }
        ZapisnikTablice.Stanje stanje = preveri(idSrecanja, z, vnos.stanje(), vnos.casNaprave());
        if (!stanje.potrditev1()) {
            throw new DomenskaIzjema(NEPOPOLN);
        }
        zapisiStanje(z, stanje, Math.max(vnos.razlicica(), z.getRazlicica() + 1), idNaprava);
        uveljavi(idSrecanja, z);
    }

    void klic(Long idSrecanja, ZapisnikSrecanja.VrstaKlica vrsta, StranEkipe stran) {
        zaZapis(idSrecanja).klici(vrsta, stran, NapravaPristop.zdaj());
    }

    // ---------- organizator ----------

    void izvedi(Long idSrecanja, VecerVnosi.Dejanje d) {
        switch (d.vrsta()) {
            case KLIC_OPRAVLJEN -> zaklenjen(idSrecanja)
                    .ifPresent(z -> z.klici(null, null, NapravaPristop.zdaj()));
            case PREDAJA -> odloci(idSrecanja, d, IzidTekme.PREDAJA);
            case BREZ_BOJA -> odloci(idSrecanja, d, IzidTekme.BREZ_BOJA);
            case PREKLIC -> odloci(idSrecanja, d, null);
            case POTRDI -> {
                ZapisnikSrecanja z = vTeku(idSrecanja);
                if (!pregled.osnutek(najdi(idSrecanja), z).popoln()) {
                    throw new DomenskaIzjema(NEPOPOLN);
                }
                uveljavi(idSrecanja, z);
            }
            case PREVZEMI -> prevzemi(idSrecanja);
        }
    }

    /* Odlocitev o tekmi (null = preklici). Dvigne razlicico odlocitev in s tem razveljavi
       potrditvi, ki sta morda ze dani. */
    private void odloci(Long idSrecanja, VecerVnosi.Dejanje d, IzidTekme vrsta) {
        ZapisnikSrecanja z = vTeku(idSrecanja);
        PregledSrecanjaNaTablici.Osnutek o = pregled.osnutek(najdi(idSrecanja), z);
        OsnutekZapisnika.TekmaPravila tekma = o.pravilaTekem().stream().filter(t -> t.id().equals(d.idTekme()))
                .findFirst().orElseThrow(() -> new NeveljavenVnosIzjema("Tekma ni del tega srečanja."));
        if (tekma.uradna()) {
            throw new DomenskaIzjema("Izid te tekme je že vpisan.");
        }
        if (vrsta != null && d.zmagovalec() == null) {
            throw new NeveljavenVnosIzjema("Povej, katera ekipa tekmo dobi.");
        }
        List<ZapisnikTablice.Odlocitev> nove = new ArrayList<>(o.odlocitve().stream()
                .filter(x -> !x.idTekme().equals(d.idTekme())).toList());
        if (vrsta != null) {
            nove.add(new ZapisnikTablice.Odlocitev(d.idTekme(), vrsta, d.zmagovalec(), System.currentTimeMillis()));
        }
        z.setOdlocitve(JsonBranja.zapisi(new ZapisnikTablice.Odlocitve(nove)));
        z.setStanje(JsonBranja.zapisi(new ZapisnikTablice.Stanje(o.stanje().tekme(), false, false)));
        z.klici(null, null, NapravaPristop.zdaj());
        z.setSpremenjenoOb(NapravaPristop.zdaj());
    }

    /* Organizator prevzame zapisnik: koncane tekme in menjave postanejo uradne, delno
       vpisane tekme izpadejo, ostalo vpise na strani srecanja. Tablica gre na naslednje
       srecanje. Pred razkritjem skriti postavi izgineta - vpisal ju bo organizator. */
    private void prevzemi(Long idSrecanja) {
        ZapisnikSrecanja z = zaZapis(idSrecanja);
        if (z.getPotrjenOb() != null || z.getPrevzetOb() != null) {
            return;
        }
        if (z.getRazkritaOb() != null) {
            PregledSrecanjaNaTablici.Osnutek o = pregled.osnutek(najdi(idSrecanja), z);
            srecanjeStoritev.zapisiZapisnikTablice(idSrecanja,
                    OsnutekZapisnika.vnosi(o.stanje(), o.pravilaTekem(), o.pravila(), o.odlocitve(), true));
        }
        z = osnutki.findById(idSrecanja).orElseThrow();
        z.setPostava(StranEkipe.DOMACI, null);
        z.setPostava(StranEkipe.GOST, null);
        z.setPrevzetOb(NapravaPristop.zdaj());
        z.klici(null, null, NapravaPristop.zdaj());
        osnutki.save(z);
    }

    // ---------- pomozno ----------

    static final String NI_ZACET = "Zapisnik se ni začel.";
    static final String NEPOPOLN = "Vse tekme še niso vpisane.";

    private void uveljavi(Long idSrecanja, ZapisnikSrecanja z) {
        PregledSrecanjaNaTablici.Osnutek o = pregled.osnutek(najdi(idSrecanja), z);
        srecanjeStoritev.zapisiZapisnikTablice(idSrecanja,
                OsnutekZapisnika.vnosi(o.stanje(), o.pravilaTekem(), o.pravila(), o.odlocitve(), false));
        if (najdi(idSrecanja).getStatus() != StatusSrecanja.KONCANO) {
            throw new DomenskaIzjema(NEPOPOLN); // nic od zapisanega ne obvelja
        }
        // zapis koncnice ali obracun lahko izprazni sejo
        ZapisnikSrecanja po = osnutki.findById(idSrecanja).orElseThrow();
        po.setPotrjenOb(NapravaPristop.zdaj());
        po.klici(null, null, NapravaPristop.zdaj());
        osnutki.save(po);
    }

    private ZapisnikTablice.Stanje preveri(Long idSrecanja, ZapisnikSrecanja z, ZapisnikTablice.Stanje stanje,
                                           long casNaprave) {
        PregledSrecanjaNaTablici.Osnutek o = pregled.osnutek(najdi(idSrecanja), z);
        long zdaj = System.currentTimeMillis();
        return OsnutekZapisnika.preveri(stanje, o.pravilaTekem(), o.pravila(), o.odlocitve(), zdaj - casNaprave, zdaj);
    }

    private static void zapisiStanje(ZapisnikSrecanja z, ZapisnikTablice.Stanje stanje, int razlicica,
                                     Long idNaprava) {
        z.setStanje(JsonBranja.zapisi(stanje));
        z.setRazlicica(razlicica);
        z.setIdNaprava(idNaprava);
        z.setSpremenjenoOb(NapravaPristop.zdaj());
    }

    private static ZapisnikTablice.SkritaPostava skrita(ZapisnikSrecanja z, StranEkipe stran) {
        return JsonBranja.preberi(z.postava(stran), ZapisnikTablice.SkritaPostava.class);
    }

    private ZapisnikSrecanja vTeku(Long idSrecanja) {
        return preveriVTeku(zaklenjen(idSrecanja).orElseThrow(() -> new DomenskaIzjema(NI_ZACET)));
    }

    private static ZapisnikSrecanja preveriVTeku(ZapisnikSrecanja z) {
        if (z.getPotrjenOb() != null) {
            throw new DomenskaIzjema("Zapisnik je že potrjen. Popravi ga lahko samo organizator.");
        }
        if (z.getPrevzetOb() != null) {
            throw new DomenskaIzjema("Zapisnik je prevzel organizator.");
        }
        if (z.getRazkritaOb() == null) {
            throw new DomenskaIzjema(NI_ZACET);
        }
        return z;
    }

    /* Vrstica osnutka z zaklepom. Preverba, kaj je na vrsti, jo je v tej seji ze prebrala
       BREZ zaklepa, zato se po njem prebere znova: sicer bi drugi od dveh socasnih vpisov
       videl stanje pred prvim. */
    private Optional<ZapisnikSrecanja> zaklenjen(Long idSrecanja) {
        Optional<ZapisnikSrecanja> z = osnutki.zaZapis(idSrecanja);
        z.ifPresent(em::refresh);
        return z;
    }

    /* Prvic vrstica nastane. */
    private ZapisnikSrecanja zaZapis(Long idSrecanja) {
        return zaklenjen(idSrecanja)
                .orElseGet(() -> osnutki.saveAndFlush(new ZapisnikSrecanja(idSrecanja, NapravaPristop.zdaj())));
    }

    private Srecanje najdi(Long id) {
        return srecanjeRepozitorij.najdiPodrobno(id).orElseThrow();
    }
}
