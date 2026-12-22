/* Tekma vodenega turnirja, njena tekma pri Stupi in kljukica »vpisano v Stupo« (V85).

   Kljukica hrani prstni odtis vpisanega izida in ne le dejstva: ko se izid pozneje
   popravi (po katerikoli poti), se odtis ne ujema vec in tekma se sama vrne med
   nevpisane - brez kljuke v vsaki storitvi, ki izid spreminja. */
package si.turnirko.modeli;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "stupa_tekma")
public class StupaTekma {

    @Id
    @Column(name = "id_tekma")
    private Long idTekma;

    /* Prazno pri tekmi, ki ni nastala s prenosom (rocni zreb v sili). */
    @Column(name = "id_tekme_stupe")
    private Long idTekmeStupe;

    @Column(name = "vpisan_izid")
    private String vpisanIzid;

    @Column(name = "vpisano_ob")
    private LocalDateTime vpisanoOb;

    protected StupaTekma() {}

    public StupaTekma(Long idTekma, Long idTekmeStupe) {
        this.idTekma = idTekma;
        this.idTekmeStupe = idTekmeStupe;
    }

    public void oznaciVpisano(String izid, LocalDateTime ob) {
        this.vpisanIzid = izid;
        this.vpisanoOb = ob;
    }

    public void odznaci() {
        this.vpisanIzid = null;
        this.vpisanoOb = null;
    }

    public Long getIdTekma() { return idTekma; }
    public Long getIdTekmeStupe() { return idTekmeStupe; }
    public void setIdTekmeStupe(Long idTekmeStupe) { this.idTekmeStupe = idTekmeStupe; }
    public String getVpisanIzid() { return vpisanIzid; }
    public LocalDateTime getVpisanoOb() { return vpisanoOb; }
}
