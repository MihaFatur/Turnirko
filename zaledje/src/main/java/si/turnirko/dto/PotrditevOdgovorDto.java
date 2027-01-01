/* Kaj se je zgodilo po vpisu pravilne kode - vmesnik po tem izbere naslednji
   korak: prijava (racun je povezan ali je potrjen navijac), skrbnikova koda
   ali cakanje na admina. */
package si.turnirko.dto;

import java.time.LocalDate;

import si.turnirko.modeli.CiklusPlacila;
import si.turnirko.modeli.Paket;

public record PotrditevOdgovorDto(
        /* Racun je bil samodejno povezan z igralcem in je pripravljen. */
        boolean povezan,
        /* Se caka na kodo, ki jo je dobil skrbnik. */
        boolean potrebnaKodaSkrbnika,
        /* Organizatorja vedno potrdi administrator (vloga in klub). */
        boolean organizator,
        /* Zadnji dan preizkusa Premium, ki se je zacel s povezavo (koledarski
           dan po slovenskem casu); null, ce preizkusa ni (racun ni povezan niti
           zacasno, je organizator ali je narocnino ze imel). */
        LocalDate preizkusDo,
        /* Racun navijaca je potrjen in pripravljen (admina ne caka). */
        boolean navijac,
        /* Racun caka na admina, a do odlocitve ze deluje kot povezan z igralcem
           (natanko en mozen zapis - PovezavaRacunaStoritev). Racun brez moznega
           zapisa caka kot gost. */
        boolean zacasno,
        /* Paket, ki ga racun ze placuje; null brez Stripove narocnine. Nova
           registracija z naslovom placanega racuna tega ne zamenja, zato vmesnik po
           kodi pokaze dejanski racun in ne tistega, ki ga je oseba ravnokar izpolnila. */
        Paket placanPaket,
        CiklusPlacila placanCiklus
) {}
