/* Zadnje stanje tekme, ki ga je poslala naprava mize (V81; NapraveStoritev).

   Naprava drzi celotno stanje (nizi, tocke trenutnega niza, servis, time-outi,
   kartoni, casovnik, »ni prisel«, klic organizatorja) in ga ob vsaki spremembi poslje v celoti z
   narascajoco razlicico. Streznik shrani samo novejso razlicico, zato sta ponovljeno
   in zamujeno posiljanje varna, brez povezave pa se po vrnitvi poslje le zadnje stanje.
   Stanje je JSON, ki ga je streznik preveril in zapisal znova (StanjePoteka). */
package si.turnirko.modeli;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "potek_tekme")
public class PotekTekme {

    @Id
    @Column(name = "id_tekma")
    private Long idTekma;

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

    /* »Poklici se enkrat« organizatorja med igralcevim »ni prisel« (V84); last pulta,
       zato ni v stanju, ki ga naprava poslje v celoti. */
    @Column(name = "ponovni_klici", nullable = false)
    private int ponovniKlici;

    protected PotekTekme() {}

    public PotekTekme(Long idTekma) {
        this.idTekma = idTekma;
    }

    public Long getIdTekma() { return idTekma; }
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
    public int getPonovniKlici() { return ponovniKlici; }
    public void setPonovniKlici(int ponovniKlici) { this.ponovniKlici = ponovniKlici; }
}
