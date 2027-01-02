/* Srecanje na razporedu ligaskega vecera (V91): na katerem paru miz in katero po vrsti.
   Ali je koncano, pove srecanje samo (status), ne ta zapis - organizator ga lahko
   dokonca tudi mimo tablice. */
package si.turnirko.modeli;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "srecanje_vecera")
public class SrecanjeVecera {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "id_vecer", nullable = false, updatable = false)
    private Long idVecer;

    @Column(name = "id_srecanje", nullable = false, updatable = false)
    private Long idSrecanje;

    /* NULL = srecanje je v veceru, mize pa se nima. */
    @Column(name = "par")
    private Integer par;

    @Column(name = "vrstni_red", nullable = false)
    private int vrstniRed;

    @Enumerated(EnumType.STRING)
    @Column(name = "nacin", nullable = false)
    private NacinTablic nacin;

    @Column(name = "zacetek_ob")
    private LocalDateTime zacetekOb;

    protected SrecanjeVecera() {}

    public SrecanjeVecera(Long idVecer, Long idSrecanje, NacinTablic nacin) {
        this.idVecer = idVecer;
        this.idSrecanje = idSrecanje;
        this.nacin = nacin;
    }

    public Long getId() { return id; }
    public Long getIdVecer() { return idVecer; }
    public Long getIdSrecanje() { return idSrecanje; }
    public Integer getPar() { return par; }
    public void setPar(Integer par) { this.par = par; }
    public int getVrstniRed() { return vrstniRed; }
    public void setVrstniRed(int vrstniRed) { this.vrstniRed = vrstniRed; }
    public NacinTablic getNacin() { return nacin; }
    public void setNacin(NacinTablic nacin) { this.nacin = nacin; }
    public LocalDateTime getZacetekOb() { return zacetekOb; }
    public void setZacetekOb(LocalDateTime zacetekOb) { this.zacetekOb = zacetekOb; }
}
