/* Zadnje stanje tekme ekipnega srecanja (posamicna ali dvojice), ki ga je poslala
   naprava mize (V82; NapraveStoritev). Enako kot PotekTekme: celotno stanje z
   narascajoco razlicico, streznik shrani samo novejso.

   miza: srecanje na dveh mizah igra dve tekmi hkrati. Tekmo vodi miza, katere naprava
   jo je zacela; druga miza je ne more prevzeti (nadomestna naprava ISTE mize pa lahko,
   ce prvi zmanjka baterije). */
package si.turnirko.modeli;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "potek_tekme_srecanja")
public class PotekTekmeSrecanja {

    @Id
    @Column(name = "id_tekma_srecanja")
    private Long idTekmaSrecanja;

    @Column(name = "miza", nullable = false)
    private int miza;

    @Column(name = "stanje", nullable = false)
    private String stanje;

    @Column(name = "razlicica", nullable = false)
    private int razlicica;

    @Column(name = "id_naprava")
    private Long idNaprava;

    @Column(name = "zacetek_ob")
    private LocalDateTime zacetekOb;

    @Column(name = "spremenjeno_ob", nullable = false)
    private LocalDateTime spremenjenoOb;

    @Column(name = "koncano_ob")
    private LocalDateTime koncanoOb;

    protected PotekTekmeSrecanja() {}

    public PotekTekmeSrecanja(Long idTekmaSrecanja, int miza) {
        this.idTekmaSrecanja = idTekmaSrecanja;
        this.miza = miza;
    }

    public Long getIdTekmaSrecanja() { return idTekmaSrecanja; }
    public int getMiza() { return miza; }
    public String getStanje() { return stanje; }
    public void setStanje(String stanje) { this.stanje = stanje; }
    public int getRazlicica() { return razlicica; }
    public void setRazlicica(int razlicica) { this.razlicica = razlicica; }
    public Long getIdNaprava() { return idNaprava; }
    public void setIdNaprava(Long idNaprava) { this.idNaprava = idNaprava; }
    public LocalDateTime getZacetekOb() { return zacetekOb; }
    public void setZacetekOb(LocalDateTime zacetekOb) { this.zacetekOb = zacetekOb; }
    public LocalDateTime getSpremenjenoOb() { return spremenjenoOb; }
    public void setSpremenjenoOb(LocalDateTime spremenjenoOb) { this.spremenjenoOb = spremenjenoOb; }
    public LocalDateTime getKoncanoOb() { return koncanoOb; }
    public void setKoncanoOb(LocalDateTime koncanoOb) { this.koncanoOb = koncanoOb; }
}
