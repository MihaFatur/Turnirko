/* Tekmovanje vodenega turnirja in njegova kategorija pri Stupi (V85). */
package si.turnirko.modeli;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "stupa_dogodek")
public class StupaDogodek {

    @Id
    @Column(name = "id_dogodek")
    private Long idDogodek;

    @Column(name = "id_kategorije_stupe", nullable = false)
    private Long idKategorijeStupe;

    protected StupaDogodek() {}

    public StupaDogodek(Long idDogodek, Long idKategorijeStupe) {
        this.idDogodek = idDogodek;
        this.idKategorijeStupe = idKategorijeStupe;
    }

    public Long getIdDogodek() { return idDogodek; }
    public Long getIdKategorijeStupe() { return idKategorijeStupe; }
}
