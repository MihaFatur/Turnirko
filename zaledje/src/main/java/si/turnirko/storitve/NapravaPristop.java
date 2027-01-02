/* Pravica in stik naprave mize: zeton, omejitev neuspelih poskusov, zadnji stik, prikaz
   in baterija. Skupno napravam turnirja (NapraveStoritev) in ligaskega vecera
   (NapraveLigeStoritev) - kaj sme naprava pisati, preveri vsaka storitev sama. */
package si.turnirko.storitve;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.List;

import org.springframework.stereotype.Component;

import si.turnirko.dto.NapravaVnosi;
import si.turnirko.izjeme.NiNajdenoIzjema;
import si.turnirko.izjeme.PrevecZahtevIzjema;
import si.turnirko.modeli.NapravaMize;
import si.turnirko.repozitoriji.NapravaMizeRepozitorij;

@Component
class NapravaPristop {

    private final NapravaMizeRepozitorij napravaRepozitorij;
    private final OmejevalnikPoskusov omejevalnik;
    private final SecureRandom nakljucje = new SecureRandom();

    NapravaPristop(NapravaMizeRepozitorij napravaRepozitorij, OmejevalnikPoskusov omejevalnik) {
        this.napravaRepozitorij = napravaRepozitorij;
        this.omejevalnik = omejevalnik;
    }

    /* Naprava z veljavnim zetonom; sicer vedno isti odgovor. */
    NapravaMize naprava(String zeton, String naslovIp) {
        String kljucNapak = "naprava-zeton:" + SodniskaBranjaStoritev.kljucNaslova(naslovIp);
        if (omejevalnik.jeCezMejo(kljucNapak, NapraveStoritev.NAJVEC_NAPAK_ZETONA, NapraveStoritev.OKNO)) {
            throw new PrevecZahtevIzjema("Preveč neuspelih poskusov. Počakaj nekaj minut.");
        }
        NapravaMize n = zeton == null || zeton.isBlank() ? null
                : napravaRepozitorij.findByZeton(SodniskaBranjaStoritev.zgostitev(zeton)).orElse(null);
        if (n == null || !n.jeAktivna(zdaj())) {
            omejevalnik.zabelezi(kljucNapak);
            throw new NiNajdenoIzjema(NapraveStoritev.NI_NAPRAVE);
        }
        return n;
    }

    /* Naprava, ki caka na povezavo s to kodo. */
    NapravaMize poKodi(String vpisana, String naslovIp, LocalDateTime zdaj) {
        String naslov = SodniskaBranjaStoritev.kljucNaslova(naslovIp);
        if (!omejevalnik.dovoliInZabelezi("naprava-koda:" + naslov, NapraveStoritev.NAJVEC_KOD_Z_NASLOVA,
                NapraveStoritev.OKNO)) {
            throw new PrevecZahtevIzjema("Preveč poskusov. Počakaj nekaj minut.");
        }
        String koda = NapraveStoritev.normalizirajKodo(vpisana);
        NapravaMize n = koda == null ? null
                : napravaRepozitorij.findByKoda(SodniskaBranjaStoritev.zgostitev(koda)).orElse(null);
        if (n == null || !n.cakaNaNapravo(zdaj)) {
            throw new NiNajdenoIzjema(NapraveStoritev.NI_KODE);
        }
        return n;
    }

    /* Naprava dobi zeton, druge naprave iste mize se odklopijo (dve napravi bi si
       prepisovali stanje iste tekme). Vrne zeton, v bazi je samo njegova zgostitev. */
    String povezi(NapravaMize n, List<NapravaMize> istegaKraja, String opis, LocalDateTime veljaDo,
                  LocalDateTime zdaj) {
        for (NapravaMize druga : istegaKraja) {
            if (druga.getMiza() == n.getMiza() && !druga.getId().equals(n.getId())) {
                odklopi(druga, zdaj);
            }
        }
        String zeton = novZeton();
        n.setKoda(null);
        n.setZeton(SodniskaBranjaStoritev.zgostitev(zeton));
        n.setPovezanaOb(zdaj);
        n.setVeljaDo(veljaDo);
        n.setZadnjiStikOb(zdaj);
        n.setOpis(NapraveStoritev.opis(opis));
        return zeton;
    }

    static void odklopi(NapravaMize n, LocalDateTime zdaj) {
        n.setOdklopljenaOb(zdaj);
        n.setKoda(null);
    }

    void zabeleziStik(NapravaMize n) {
        LocalDateTime zdaj = zdaj();
        if (n.getZadnjiStikOb() == null || n.getZadnjiStikOb().plus(NapraveStoritev.STIK_NA).isBefore(zdaj)) {
            n.setZadnjiStikOb(zdaj);
        }
    }

    void zabeleziStanje(NapravaMize n, NapravaVnosi.Zeton vnos) {
        zabeleziStik(n);
        NapraveStoritev.zabeleziPrikaz(n, vnos.prikaz(), vnos.vidna(), zdaj());
        zabeleziBaterijo(n, vnos.baterija(), vnos.polniSe());
    }

    /* Baterija naprave (V87). Sporocilo brez podatka (brskalnik ga ne pozna, odhod z
       zaslona) zadnjega znanega ne pobrise. */
    private static void zabeleziBaterijo(NapravaMize n, Integer baterija, Boolean polniSe) {
        if (baterija != null) {
            n.setBaterija(baterija);
            n.setPolniSe(polniSe);
        }
    }

    String novaKoda() {
        StringBuilder sb = new StringBuilder(NapraveStoritev.DOLZINA_KODE);
        for (int i = 0; i < NapraveStoritev.DOLZINA_KODE; i++) {
            sb.append(NapraveStoritev.ABECEDA_KODE.charAt(nakljucje.nextInt(NapraveStoritev.ABECEDA_KODE.length())));
        }
        return sb.toString();
    }

    private String novZeton() {
        byte[] b = new byte[32];
        nakljucje.nextBytes(b);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
    }

    static LocalDateTime zdaj() {
        return LocalDateTime.now().truncatedTo(ChronoUnit.MILLIS);
    }
}
