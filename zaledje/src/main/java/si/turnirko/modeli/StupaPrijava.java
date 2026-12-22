/* Prijava vodenega turnirja in njen udelezenec pri Stupi (V85). */
package si.turnirko.modeli;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "stupa_prijava")
public class StupaPrijava {

    @Id
    @Column(name = "id_prijava")
    private Long idPrijava;

    @Column(name = "id_udelezenca", nullable = false)
    private Long idUdelezenca;

    protected StupaPrijava() {}

    public StupaPrijava(Long idPrijava, Long idUdelezenca) {
        this.idPrijava = idPrijava;
        this.idUdelezenca = idUdelezenca;
    }

    public Long getIdPrijava() { return idPrijava; }
    public Long getIdUdelezenca() { return idUdelezenca; }
    public void setIdUdelezenca(Long idUdelezenca) { this.idUdelezenca = idUdelezenca; }
}
