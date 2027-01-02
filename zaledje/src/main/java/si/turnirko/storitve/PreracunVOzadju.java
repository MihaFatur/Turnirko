/* Preracun ratinga po srecanju, vpisanem s tablice (V91).

   Kadar ima igralec srecanja v dnevniku ze poznejso tekmo, je treba rating preracunati
   od dneva srecanja. Na produkciji to traja minute, tablica pa na potrditev zapisnika ali
   konec tekme caka z igralci ob mizi - zato preracun ne tece v njeni transakciji, ampak
   po njenem uspelem koncu v svoji niti. Ena nit in en zbran zacetek: vecer z desetimi
   srecanji da en preracun ali dva, ne deset.

   Ob ponovnem zagonu streznika se cakajoc preracun izgubi; izidi ostanejo obracunani po
   vrstnem redu vpisa, kot jih je zapisal vnos, do naslednjega preracuna. */
package si.turnirko.storitve;

import java.time.LocalDateTime;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicReference;

import jakarta.annotation.PreDestroy;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@Component
public class PreracunVOzadju {

    private static final Logger dnevnik = LoggerFactory.getLogger(PreracunVOzadju.class);

    private final PreracunRatingaStoritev preracun;
    private final AtomicReference<LocalDateTime> najzgodnejsi = new AtomicReference<>();
    private final ExecutorService nit = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "preracun-po-tablici");
        t.setDaemon(true);
        return t;
    });

    public PreracunVOzadju(PreracunRatingaStoritev preracun) {
        this.preracun = preracun;
    }

    /* Po uspesnem koncu tekoce transakcije preracunaj rating od danega casa. */
    public void poKoncuTransakcije(LocalDateTime od) {
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                najzgodnejsi.accumulateAndGet(od, (a, b) -> a == null || b.isBefore(a) ? b : a);
                nit.execute(PreracunVOzadju.this::izvedi);
            }
        });
    }

    private void izvedi() {
        LocalDateTime od = najzgodnejsi.getAndSet(null);
        if (od == null) {
            return; // zajel ga je ze prejsnji preracun
        }
        try {
            preracun.preracunajPoPopravku(od);
        } catch (RuntimeException e) {
            dnevnik.error("Preracun ratinga po srecanju s tablice (od {}) ni uspel.", od, e);
        }
    }

    @PreDestroy
    void ustavi() {
        nit.shutdown();
    }
}
