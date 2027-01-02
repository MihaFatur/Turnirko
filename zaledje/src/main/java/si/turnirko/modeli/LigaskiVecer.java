/* Ligaski vecer (V91): vecer v dvorani, na katerem srecanja ene ali vec lig tecejo s
   tablicami. Par miz p obsega mizi 2p-1 in 2p; na njem tece eno srecanje naenkrat.
   Pravila v docs/pravila/lige.md, razdelek »Vodenje s tablicami«. */
package si.turnirko.modeli;

import java.time.LocalDate;
import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "ligaski_vecer")
public class LigaskiVecer {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "datum", nullable = false)
    private LocalDate datum;

    @Column(name = "ime")
    private String ime;

    @Column(name = "stevilo_parov", nullable = false)
    private int steviloParov;

    /* Racun in klub sta samo id-ja: vecer ju bere za preverbo pravice, ne za izpis. */
    @Column(name = "id_lastnik")
    private Long idLastnik;

    @Column(name = "id_klub_lastnik")
    private Long idKlubLastnik;

    @Column(name = "ustvarjen_ob", nullable = false)
    private LocalDateTime ustvarjenOb;

    @Column(name = "zakljucen_ob")
    private LocalDateTime zakljucenOb;

    protected LigaskiVecer() {}

    public LigaskiVecer(LocalDate datum, int steviloParov, Long idLastnik, Long idKlubLastnik, LocalDateTime zdaj) {
        this.datum = datum;
        this.steviloParov = steviloParov;
        this.idLastnik = idLastnik;
        this.idKlubLastnik = idKlubLastnik;
        this.ustvarjenOb = zdaj;
    }

    public boolean jeOdprt() { return zakljucenOb == null; }

    /* Par miz, ki mu miza pripada (mizi 1 in 2 = par 1). */
    public static int parMize(int miza) { return (miza + 1) / 2; }

    public static int prvaMiza(int par) { return 2 * par - 1; }

    public Long getId() { return id; }
    public LocalDate getDatum() { return datum; }
    public void setDatum(LocalDate datum) { this.datum = datum; }
    public String getIme() { return ime; }
    public void setIme(String ime) { this.ime = ime; }
    public int getSteviloParov() { return steviloParov; }
    public void setSteviloParov(int steviloParov) { this.steviloParov = steviloParov; }
    public Long getIdLastnik() { return idLastnik; }
    public Long getIdKlubLastnik() { return idKlubLastnik; }
    public LocalDateTime getUstvarjenOb() { return ustvarjenOb; }
    public LocalDateTime getZakljucenOb() { return zakljucenOb; }
    public void setZakljucenOb(LocalDateTime zakljucenOb) { this.zakljucenOb = zakljucenOb; }
}
