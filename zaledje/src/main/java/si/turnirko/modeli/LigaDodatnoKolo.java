/* Kolo, ki ga je organizator dodal na konec razporeda (V86).

   Kola iz zreba nimajo svojega zapisa: kolo je stevilka pri srecanjih. Dodano
   kolo pa je sprva prazno in bi brez zapisa ob naslednjem odprtju okna
   »Termini kol« izginilo.

   Kot ObvestiloKola brez povezave na entiteto Liga: tabela odgovarja samo na
   vprasanje "katera kola ima liga X zunaj zreba in kdaj". */
package si.turnirko.modeli;

import java.io.Serializable;
import java.time.LocalDateTime;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

@Entity
@Table(name = "liga_dodatno_kolo")
@IdClass(LigaDodatnoKolo.Kljuc.class)
public class LigaDodatnoKolo {

    @Id
    @Column(name = "id_liga", nullable = false)
    private Long idLiga;

    @Id
    @Column(name = "kolo", nullable = false)
    private int kolo;

    @Column(name = "zacetek", nullable = false)
    private LocalDateTime zacetek;

    protected LigaDodatnoKolo() {}

    public LigaDodatnoKolo(Long idLiga, int kolo, LocalDateTime zacetek) {
        this.idLiga = idLiga;
        this.kolo = kolo;
        this.zacetek = zacetek;
    }

    public Long getIdLiga() { return idLiga; }
    public int getKolo() { return kolo; }
    public LocalDateTime getZacetek() { return zacetek; }
    public void setZacetek(LocalDateTime zacetek) { this.zacetek = zacetek; }

    /* Sestavljeni kljuc (liga + kolo); JPA zanj zahteva razred z
       brezargumentnim konstruktorjem, zato zapis (record) ne pride v postev. */
    public static class Kljuc implements Serializable {
        private Long idLiga;
        private int kolo;

        public Kljuc() {}

        public Kljuc(Long idLiga, int kolo) {
            this.idLiga = idLiga;
            this.kolo = kolo;
        }

        @Override
        public boolean equals(Object drugi) {
            if (this == drugi) return true;
            if (!(drugi instanceof Kljuc kljuc)) return false;
            return Objects.equals(idLiga, kljuc.idLiga) && kolo == kljuc.kolo;
        }

        @Override
        public int hashCode() {
            return Objects.hash(idLiga, kolo);
        }
    }
}
