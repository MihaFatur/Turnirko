/* Odtis anonimiziranega igralca (V83): zgostitev SHA-256 enega kljuca, po
   katerem se ista oseba prepozna ob uvozu ali novem vpisu (glej
   pomozno/OdtisOsebe). Izvirnih podatkov ni - samo zgostitev in igralec, na
   katerega se nov zapis iste osebe usmeri. */
package si.turnirko.modeli;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

@Entity
@Table(name = "igralec_odtis")
public class OdtisIgralca {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "id_igralec")
    private Igralec igralec;

    @Column(name = "zgostitev", nullable = false, length = 64)
    private String zgostitev;

    @Column(name = "ustvarjen_ob", nullable = false, updatable = false)
    private LocalDateTime ustvarjenOb;

    protected OdtisIgralca() {}

    public OdtisIgralca(Igralec igralec, String zgostitev) {
        this.igralec = igralec;
        this.zgostitev = zgostitev;
    }

    @PrePersist
    void obShranjevanju() {
        ustvarjenOb = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public Igralec getIgralec() { return igralec; }
    public String getZgostitev() { return zgostitev; }
    public LocalDateTime getUstvarjenOb() { return ustvarjenOb; }
}
