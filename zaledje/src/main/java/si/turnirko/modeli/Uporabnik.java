/* Uporabnik sistema: administrator (sodnik/organizator) ali igralec.
   Gostje niso uporabniki - nimajo zapisa in dostopajo brez prijave
   (samo branje). Geslo je shranjeno kot BCrypt zgostitev, nikoli v cistopisu.

   Prijavno ime (uporabnisko_ime) je pri administratorju obicajno ime, pri
   igralcu pa njegova e-posta - en sam enolicen stolpec, da prijava nima
   dveh vzporednih identifikatorjev, ki bi lahko razpadla narazen.

   Racun igralca ob registraciji dobi status CAKA in ni povezan z zapisom v
   sifrantu. Naslov steje sele, ko lastnik vpise kodo s poste
   (email_potrjen_ob); mlajsi od 15 let potrebujejo se soglasje skrbnika
   (email_skrbnika + skrbnik_potrjen_ob). Povezavo z igralcem (in s tem
   dostop do lastne statistike) naredi administrator ali pa nastane
   samodejno, ce se ime, priimek in datum rojstva ujemajo z natanko enim
   igralcem brez racuna (vir_povezave). */
package si.turnirko.modeli;

import java.time.LocalDate;
import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

@Entity
@Table(name = "uporabnik")
public class Uporabnik {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id")
    private Long id;

    @Column(name = "uporabnisko_ime", nullable = false, unique = true)
    private String uporabniskoIme;

    /* BCrypt zgostitev gesla (nikoli cistopis). */
    @Column(name = "geslo_hash", nullable = false)
    private String gesloHash;

    @Enumerated(EnumType.STRING)
    @Column(name = "vloga", nullable = false)
    private Vloga vloga = Vloga.ADMIN;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    private StatusRacuna status = StatusRacuna.POTRJEN;

    /* Igralec, ki mu racun pripada. Prazen, dokler racun ni povezan: samodejno,
       zacasno (racun se caka na admina, glej jeZacasnoPovezan) ali po adminu.
       Brez igralca racun ne vidi nobene zasebne statistike. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id_igralec")
    private Igralec igralec;

    /* Klub, ki mu uporabnik pripada. Uporablja se pri organizatorju: turnirje
       in lige, ki jih ustvari, sme soupravljati vsak organizator istega kluba.
       Neobvezen - organizator je lahko brez kluba (takrat upravlja samo svoje).
       Doloci ga administrator ob potrditvi racuna. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id_klub")
    private Klub klub;

    /* Kar je oseba navedla ob registraciji - podlaga administratorju, da
       racun poveze s pravim igralcem, in samodejni povezavi. Po potrditvi
       ostane kot sled. Datum rojstva je osebni podatek: javno nikoli. */
    @Column(name = "prijavljeno_ime")
    private String prijavljenoIme;

    @Column(name = "prijavljeni_priimek")
    private String prijavljeniPriimek;

    @Column(name = "prijavljeni_datum_rojstva")
    private LocalDate prijavljeniDatumRojstva;

    /* Oseba je ob registraciji pri najdenem zapisu izbrala »Ni moj zapis« (V88):
       racun se ne poveze ne samodejno ne zacasno, dokler ne odloci admin. */
    @Column(name = "ni_moj_zapis", nullable = false)
    private boolean niMojZapis;

    /* Administrator je organizatorju odprl branje listkov in zapisnikov s
       fotografije, dokler je v preizkusu (V89). Ali dostop res ima, pove
       DostopDoBranja, ne to polje. */
    @Column(name = "branje_listkov", nullable = false)
    private boolean branjeListkov;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id_klub_zelja")
    private Klub klubZelja;

    /* Kdaj je lastnik naslova vpisal kodo s poste; NULL = naslov se ni potrjen.
       Ura steje: nocno ciscenje steje ure (48 h), ne dni. */
    @Column(name = "email_potrjen_ob")
    private LocalDateTime emailPotrjenOb;

    /* Naslov starsa oz. skrbnika (samo pri mlajsih od 15 let ob registraciji)
       in kdaj je skrbnikova koda bila vpisana. */
    @Column(name = "email_skrbnika")
    private String emailSkrbnika;

    @Column(name = "skrbnik_potrjen_ob")
    private LocalDateTime skrbnikPotrjenOb;

    /* Kdo je racun povezal z igralcem in kdaj; prazno, dokler povezave ni. */
    @Enumerated(EnumType.STRING)
    @Column(name = "vir_povezave")
    private VirPovezave virPovezave;

    @Column(name = "povezan_ob")
    private LocalDateTime povezanOb;

    @Column(name = "aktiven", nullable = false)
    private boolean aktiven = true;

    /* Ali racun zeli e-posto po vsakem kolu lig, ki jih spremlja oz. v katerih
       igra (V50, ObvestilaPoKoluStoritev). Privzeto da. */
    @Column(name = "obvestila_po_kolu", nullable = false)
    private boolean obvestilaPoKolu = true;

    /* Nakljucen zeton za odjavo od obvestil brez prijave (povezava v e-posti);
       nastane ob prvem obvestilu. */
    @Column(name = "zeton_odjave")
    private String zetonOdjave;

    /* Nakljucen zeton osebnega koledarja .ics (V58): naslov koledarja nima prijave
       (koledar v telefonu ne zna poslati gesla), zato povezavo varuje zeton, ki ga
       racun lahko zamenja. Nastane na zahtevo, ne ob registraciji. */
    @Column(name = "zeton_koledarja")
    private String zetonKoledarja;

    /* Stari zapisi so brez ure (polnoc dneva nastanka). */
    @Column(name = "ustvarjen_ob", nullable = false, updatable = false)
    private LocalDateTime ustvarjenOb;

    @PrePersist
    void obShranjevanju() {
        ustvarjenOb = LocalDateTime.now();
    }

    protected Uporabnik() {}

    public Uporabnik(String uporabniskoIme, String gesloHash, Vloga vloga) {
        this.uporabniskoIme = uporabniskoIme;
        this.gesloHash = gesloHash;
        this.vloga = vloga;
    }

    /* Ali racun velja za racun svojega igralca (zasebna statistika, Premium,
       koledar, obvestila). Velja tudi za ZACASNO povezan racun, ki na admina se
       caka (odlocitev lastnika, 29. 12. 2026): pravice izgubi sele z zavrnitvijo
       ali razvezavo, ki igralca odvzameta. */
    public boolean jePovezanIgralec() {
        return vloga == Vloga.IGRALEC && status != StatusRacuna.ZAVRNJEN && igralec != null;
    }

    /* Ali racun igralca se caka na admina, vmes pa ze deluje kot povezan
       (PovezavaRacunaStoritev). Drugih racunov v stanju CAKA z igralcem ni:
       razvezava in zavrnitev ga odvzameta. */
    public boolean jeZacasnoPovezan() {
        return vloga == Vloga.IGRALEC && status == StatusRacuna.CAKA && igralec != null;
    }

    /* Ali je racun potrjen organizator (sme ustvarjati in upravljati svoja
       tekmovanja). Za razliko od igralca ne potrebuje povezave na sifrant. */
    public boolean jePotrjenOrganizator() {
        return vloga == Vloga.ORGANIZATOR && status == StatusRacuna.POTRJEN;
    }

    /* Ali je racun potrjen navijac. Potrdi ga potrjen naslov (in skrbnik),
       ne admin - glej RegistracijaStoritev.potrdiNavijaca. */
    public boolean jePotrjenNavijac() {
        return vloga == Vloga.NAVIJAC && status == StatusRacuna.POTRJEN;
    }

    /* Ali je lastnik naslova vpisal kodo s poste. */
    public boolean jeEmailPotrjen() {
        return emailPotrjenOb != null;
    }

    /* Ali racun se caka na skrbnikovo kodo (samo mlajsi od 15 let). */
    public boolean cakaSkrbnika() {
        return emailSkrbnika != null && skrbnikPotrjenOb == null;
    }

    public Long getId() { return id; }

    public String getUporabniskoIme() { return uporabniskoIme; }
    public void setUporabniskoIme(String uporabniskoIme) { this.uporabniskoIme = uporabniskoIme; }

    public String getGesloHash() { return gesloHash; }
    public void setGesloHash(String gesloHash) { this.gesloHash = gesloHash; }

    public Vloga getVloga() { return vloga; }
    public void setVloga(Vloga vloga) { this.vloga = vloga; }

    public StatusRacuna getStatus() { return status; }
    public void setStatus(StatusRacuna status) { this.status = status; }

    public Igralec getIgralec() { return igralec; }
    public void setIgralec(Igralec igralec) { this.igralec = igralec; }

    public Klub getKlub() { return klub; }
    public void setKlub(Klub klub) { this.klub = klub; }

    public String getPrijavljenoIme() { return prijavljenoIme; }
    public void setPrijavljenoIme(String prijavljenoIme) { this.prijavljenoIme = prijavljenoIme; }

    public String getPrijavljeniPriimek() { return prijavljeniPriimek; }
    public void setPrijavljeniPriimek(String prijavljeniPriimek) { this.prijavljeniPriimek = prijavljeniPriimek; }

    public LocalDate getPrijavljeniDatumRojstva() { return prijavljeniDatumRojstva; }
    public void setPrijavljeniDatumRojstva(LocalDate datum) { this.prijavljeniDatumRojstva = datum; }
    public boolean isNiMojZapis() { return niMojZapis; }
    public void setNiMojZapis(boolean niMojZapis) { this.niMojZapis = niMojZapis; }

    public boolean isBranjeListkov() { return branjeListkov; }
    public void setBranjeListkov(boolean branjeListkov) { this.branjeListkov = branjeListkov; }

    public Klub getKlubZelja() { return klubZelja; }
    public void setKlubZelja(Klub klubZelja) { this.klubZelja = klubZelja; }

    public LocalDateTime getEmailPotrjenOb() { return emailPotrjenOb; }
    public void setEmailPotrjenOb(LocalDateTime emailPotrjenOb) { this.emailPotrjenOb = emailPotrjenOb; }

    public String getEmailSkrbnika() { return emailSkrbnika; }
    public void setEmailSkrbnika(String emailSkrbnika) { this.emailSkrbnika = emailSkrbnika; }

    public LocalDateTime getSkrbnikPotrjenOb() { return skrbnikPotrjenOb; }
    public void setSkrbnikPotrjenOb(LocalDateTime skrbnikPotrjenOb) { this.skrbnikPotrjenOb = skrbnikPotrjenOb; }

    public VirPovezave getVirPovezave() { return virPovezave; }
    public void setVirPovezave(VirPovezave virPovezave) { this.virPovezave = virPovezave; }

    public LocalDateTime getPovezanOb() { return povezanOb; }
    public void setPovezanOb(LocalDateTime povezanOb) { this.povezanOb = povezanOb; }

    public boolean isAktiven() { return aktiven; }
    public void setAktiven(boolean aktiven) { this.aktiven = aktiven; }

    public boolean isObvestilaPoKolu() { return obvestilaPoKolu; }
    public void setObvestilaPoKolu(boolean obvestilaPoKolu) { this.obvestilaPoKolu = obvestilaPoKolu; }

    public String getZetonOdjave() { return zetonOdjave; }
    public void setZetonOdjave(String zetonOdjave) { this.zetonOdjave = zetonOdjave; }

    public String getZetonKoledarja() { return zetonKoledarja; }
    public void setZetonKoledarja(String zetonKoledarja) { this.zetonKoledarja = zetonKoledarja; }

    public LocalDateTime getUstvarjenOb() { return ustvarjenOb; }
}
