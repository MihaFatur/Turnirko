/* Turnir, ki se VODI v Turnirku ob uradnem dogodku Stupe (V85). Ni isto kot uvozen
   turnir (Turnir.vir, ZunanjaPovezava): ta se ureja, uvoz iste Stupe ga ne sme povoziti. */
package si.turnirko.modeli;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "stupa_turnir")
public class StupaTurnir {

    @Id
    @Column(name = "id_turnir")
    private Long idTurnir;

    @Column(name = "id_dogodka_stupe", nullable = false)
    private Long idDogodkaStupe;

    @Column(name = "ime")
    private String ime;

    @Column(name = "posnetek")
    private String posnetek;

    @Column(name = "preneseno_ob", nullable = false)
    private LocalDateTime prenesenoOb;

    protected StupaTurnir() {}

    public StupaTurnir(Long idTurnir, Long idDogodkaStupe) {
        this.idTurnir = idTurnir;
        this.idDogodkaStupe = idDogodkaStupe;
    }

    /* Zadnji prenos: ime dogodka pri viru in posnetek, iz katerega je nastal. */
    public void zabeleziPrenos(String ime, String posnetek, LocalDateTime ob) {
        this.ime = ime;
        this.posnetek = posnetek;
        this.prenesenoOb = ob;
    }

    public Long getIdTurnir() { return idTurnir; }
    public Long getIdDogodkaStupe() { return idDogodkaStupe; }
    public String getIme() { return ime; }
    public String getPosnetek() { return posnetek; }
    public LocalDateTime getPrenesenoOb() { return prenesenoOb; }
}
