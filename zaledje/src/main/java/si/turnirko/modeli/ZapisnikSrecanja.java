/* Osnutek zapisnika srecanja na tablici (V91, nacin ZAPISNIK).

   Do razkritja nosi SKRITI postavi: nobena ne gre v noben odgovor streznika (tudi
   organizatorju ne), ven gre samo »domaci so vpisali«. Po razkritju nosi stanje, ki ga
   posilja tablica (izidi, menjave, potrditvi), in posebej odlocitve organizatorja.
   Uradno postane sele s potrditvijo (ZapisnikTabliceStoritev). */
package si.turnirko.modeli;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "zapisnik_srecanja")
public class ZapisnikSrecanja {

    /* Zakaj ekipa klice organizatorja: igralca ni na seznamu, predaja ali igralca ni, drugo. */
    public enum VrstaKlica { IGRALEC, PREDAJA, DRUGO }

    @Id
    @Column(name = "id_srecanje")
    private Long idSrecanje;

    @Column(name = "postava_domaci")
    private String postavaDomaci;

    @Column(name = "postava_gost")
    private String postavaGost;

    @Column(name = "razkrita_ob")
    private LocalDateTime razkritaOb;

    @Column(name = "stanje")
    private String stanje;

    @Column(name = "razlicica", nullable = false)
    private int razlicica;

    @Column(name = "odlocitve")
    private String odlocitve;

    @Column(name = "razlicica_odlocitev", nullable = false)
    private int razlicicaOdlocitev;

    @Column(name = "potrjen_ob")
    private LocalDateTime potrjenOb;

    @Column(name = "prevzet_ob")
    private LocalDateTime prevzetOb;

    @Enumerated(EnumType.STRING)
    @Column(name = "klic_vrsta")
    private VrstaKlica klicVrsta;

    @Enumerated(EnumType.STRING)
    @Column(name = "klic_stran")
    private StranEkipe klicStran;

    @Column(name = "klic_ob")
    private LocalDateTime klicOb;

    @Column(name = "id_naprava")
    private Long idNaprava;

    @Column(name = "spremenjeno_ob", nullable = false)
    private LocalDateTime spremenjenoOb;

    protected ZapisnikSrecanja() {}

    public ZapisnikSrecanja(Long idSrecanje, LocalDateTime zdaj) {
        this.idSrecanje = idSrecanje;
        this.spremenjenoOb = zdaj;
    }

    public String postava(StranEkipe stran) {
        return stran == StranEkipe.DOMACI ? postavaDomaci : postavaGost;
    }

    public void setPostava(StranEkipe stran, String postava) {
        if (stran == StranEkipe.DOMACI) {
            postavaDomaci = postava;
        } else {
            postavaGost = postava;
        }
    }

    /* Zapisnik tece na tablici: razkrit, se ne potrjen in ne prevzet. */
    public boolean tece() {
        return razkritaOb != null && potrjenOb == null && prevzetOb == null;
    }

    public void klici(VrstaKlica vrsta, StranEkipe stran, LocalDateTime zdaj) {
        klicVrsta = vrsta;
        klicStran = vrsta == null ? null : stran;
        klicOb = vrsta == null ? null : zdaj;
    }

    public Long getIdSrecanje() { return idSrecanje; }
    public LocalDateTime getRazkritaOb() { return razkritaOb; }
    public void setRazkritaOb(LocalDateTime razkritaOb) { this.razkritaOb = razkritaOb; }
    public String getStanje() { return stanje; }
    public void setStanje(String stanje) { this.stanje = stanje; }
    public int getRazlicica() { return razlicica; }
    public void setRazlicica(int razlicica) { this.razlicica = razlicica; }
    public String getOdlocitve() { return odlocitve; }
    public int getRazlicicaOdlocitev() { return razlicicaOdlocitev; }
    /* Vsaka sprememba odlocitev dvigne njihovo razlicico: potrditev ekip, ki je
       spremembe ni videla, ne velja. */
    public void setOdlocitve(String odlocitve) {
        this.odlocitve = odlocitve;
        this.razlicicaOdlocitev++;
    }
    public LocalDateTime getPotrjenOb() { return potrjenOb; }
    public void setPotrjenOb(LocalDateTime potrjenOb) { this.potrjenOb = potrjenOb; }
    public LocalDateTime getPrevzetOb() { return prevzetOb; }
    public void setPrevzetOb(LocalDateTime prevzetOb) { this.prevzetOb = prevzetOb; }
    public VrstaKlica getKlicVrsta() { return klicVrsta; }
    public StranEkipe getKlicStran() { return klicStran; }
    public LocalDateTime getKlicOb() { return klicOb; }
    public Long getIdNaprava() { return idNaprava; }
    public void setIdNaprava(Long idNaprava) { this.idNaprava = idNaprava; }
    public LocalDateTime getSpremenjenoOb() { return spremenjenoOb; }
    public void setSpremenjenoOb(LocalDateTime spremenjenoOb) { this.spremenjenoOb = spremenjenoOb; }
}
