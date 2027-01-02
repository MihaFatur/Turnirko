/* Tablica ali telefon sodnika, povezan z eno mizo turnirja ali ligaskega vecera (V91)
   (digitalno vodenje, V81;
   docs/NACRT-DIGITALNO-VODENJE.md, pravila v docs/pravila/mize.md).

   Zapis nastane, ko organizator za mizo zahteva kodo povezave; naprava kodo zamenja
   za zeton (koda se tedaj pobrise). V bazi sta samo zgostitvi SHA-256 - kdor bere
   bazo, se z njima ne more predstaviti kot naprava. Na mizo je povezana ena naprava
   naenkrat: nova povezava prejsnjo odklopi (NapraveStoritev). */
package si.turnirko.modeli;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "naprava_mize")
public class NapravaMize {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /* Turnir, s strani katerega je bila naprava povezana; skupino skupnih miz (V78)
       storitev izracuna ob vsaki zahtevi. */
    @Column(name = "id_turnir")
    private Long idTurnir;

    /* Ligaski vecer (V91); natanko eden od idTurnir in idVecer je vpisan. */
    @Column(name = "id_vecer")
    private Long idVecer;

    @Column(name = "miza", nullable = false)
    private int miza;

    @Column(name = "koda")
    private byte[] koda;

    @Column(name = "koda_velja_do")
    private LocalDateTime kodaVeljaDo;

    @Column(name = "zeton")
    private byte[] zeton;

    @Column(name = "ustvarjena_ob", nullable = false)
    private LocalDateTime ustvarjenaOb;

    @Column(name = "povezana_ob")
    private LocalDateTime povezanaOb;

    @Column(name = "velja_do")
    private LocalDateTime veljaDo;

    @Column(name = "zadnji_stik_ob")
    private LocalDateTime zadnjiStikOb;

    @Column(name = "odklopljena_ob")
    private LocalDateTime odklopljenaOb;

    @Column(name = "opis")
    private String opis;

    /* V82: kako je Turnirko odprt na napravi (CEL_ZASLON, APLIKACIJA, BRSKALNIK) in od
       kdaj ni na zaslonu (NULL = na zaslonu). */
    @Column(name = "prikaz")
    private String prikaz;

    @Column(name = "skrita_ob")
    private LocalDateTime skritaOb;

    /* V87: zadnji javljeni odstotek baterije in ali se naprava polni (NULL = naprava tega
       ne pozna). Ko naprava utihne, vrednost ostane: pove, ali se je izpraznila. */
    @Column(name = "baterija")
    private Integer baterija;

    @Column(name = "polni_se")
    private Boolean polniSe;

    protected NapravaMize() {}

    public NapravaMize(Long idTurnir, int miza, byte[] koda, LocalDateTime kodaVeljaDo, LocalDateTime zdaj) {
        this.idTurnir = idTurnir;
        this.miza = miza;
        this.koda = koda;
        this.kodaVeljaDo = kodaVeljaDo;
        this.ustvarjenaOb = zdaj;
    }

    public static NapravaMize zaVecer(Long idVecer, int miza, byte[] koda, LocalDateTime kodaVeljaDo,
                                      LocalDateTime zdaj) {
        NapravaMize n = new NapravaMize(null, miza, koda, kodaVeljaDo, zdaj);
        n.idVecer = idVecer;
        return n;
    }

    /* Povezana in ne odklopljena naprava z veljavnim zetonom. */
    public boolean jeAktivna(LocalDateTime zdaj) {
        return zeton != null && odklopljenaOb == null && veljaDo != null && veljaDo.isAfter(zdaj);
    }

    /* Koda, ki jo naprava se sme porabiti. */
    public boolean cakaNaNapravo(LocalDateTime zdaj) {
        return koda != null && zeton == null && odklopljenaOb == null
                && kodaVeljaDo != null && kodaVeljaDo.isAfter(zdaj);
    }

    public Long getId() { return id; }
    public Long getIdTurnir() { return idTurnir; }
    public Long getIdVecer() { return idVecer; }
    public int getMiza() { return miza; }
    public byte[] getKoda() { return koda; }
    public void setKoda(byte[] koda) { this.koda = koda; }
    public LocalDateTime getKodaVeljaDo() { return kodaVeljaDo; }
    public void setKodaVeljaDo(LocalDateTime kodaVeljaDo) { this.kodaVeljaDo = kodaVeljaDo; }
    public byte[] getZeton() { return zeton; }
    public void setZeton(byte[] zeton) { this.zeton = zeton; }
    public LocalDateTime getUstvarjenaOb() { return ustvarjenaOb; }
    public LocalDateTime getPovezanaOb() { return povezanaOb; }
    public void setPovezanaOb(LocalDateTime povezanaOb) { this.povezanaOb = povezanaOb; }
    public LocalDateTime getVeljaDo() { return veljaDo; }
    public void setVeljaDo(LocalDateTime veljaDo) { this.veljaDo = veljaDo; }
    public LocalDateTime getZadnjiStikOb() { return zadnjiStikOb; }
    public void setZadnjiStikOb(LocalDateTime zadnjiStikOb) { this.zadnjiStikOb = zadnjiStikOb; }
    public LocalDateTime getOdklopljenaOb() { return odklopljenaOb; }
    public void setOdklopljenaOb(LocalDateTime odklopljenaOb) { this.odklopljenaOb = odklopljenaOb; }
    public String getOpis() { return opis; }
    public void setOpis(String opis) { this.opis = opis; }
    public String getPrikaz() { return prikaz; }
    public void setPrikaz(String prikaz) { this.prikaz = prikaz; }
    public LocalDateTime getSkritaOb() { return skritaOb; }
    public void setSkritaOb(LocalDateTime skritaOb) { this.skritaOb = skritaOb; }
    public Integer getBaterija() { return baterija; }
    public void setBaterija(Integer baterija) { this.baterija = baterija; }
    public Boolean getPolniSe() { return polniSe; }
    public void setPolniSe(Boolean polniSe) { this.polniSe = polniSe; }
}
