-- Naprave na mizah, drugi krog (lastnik 7. 12. 2026, docs/NACRT-DIGITALNO-VODENJE.md):
-- zaklep tablice in ekipna srecanja na napravi.
--
--   naprava_mize.prikaz     kako je Turnirko odprt na napravi: CEL_ZASLON (namescena
--                           aplikacija sodnika, brez vrstic sistema), APLIKACIJA
--                           (namescena, z vrstico stanja) ali BRSKALNIK (zavihek, ki ga
--                           sodnik lahko zapre). Organizator na strani Mize vidi, katera
--                           tablica se ni pripravljena.
--   naprava_mize.skrita_ob  od kdaj Turnirko ni na zaslonu naprave (sodnik je sel v drugo
--                           aplikacijo ali na zacetni zaslon); NULL = na zaslonu. Naprava
--                           to sporoci ob odhodu, stran Mize opozori takoj (ne sele, ko
--                           naprava 30 s molci).

ALTER TABLE naprava_mize ADD COLUMN prikaz varchar(12)
    CHECK (prikaz IN ('CEL_ZASLON', 'APLIKACIJA', 'BRSKALNIK'));
ALTER TABLE naprava_mize ADD COLUMN skrita_ob timestamp(3);

--   potek_tekme_srecanja  kot potek_tekme (V81), za posamicno tekmo ali dvojice
--                         ekipnega srecanja na turnirju. Srecanje na dveh mizah igra
--                         dve tekmi hkrati: tekmo vodi miza, katere naprava jo je
--                         zacela (miza), druga miza je ne more prevzeti.
--     miza   miza, katere naprava vodi tekmo
--   Ob novi postavi ali razveljavitvi zapisnika se tekme srecanja izbrisejo; poteki
--   gredo z njimi (ON DELETE CASCADE).
CREATE TABLE potek_tekme_srecanja (
    id_tekma_srecanja  bigint       PRIMARY KEY REFERENCES tekma_srecanja (id) ON DELETE CASCADE,
    miza               integer      NOT NULL CHECK (miza BETWEEN 1 AND 99),
    stanje             text         NOT NULL,
    razlicica          integer      NOT NULL,
    id_naprava         bigint       REFERENCES naprava_mize (id) ON DELETE SET NULL,
    zacetek_ob         timestamp(3),
    spremenjeno_ob     timestamp(3) NOT NULL,
    koncano_ob         timestamp(3)
);

CREATE INDEX potek_tekme_srecanja_naprava ON potek_tekme_srecanja (id_naprava, koncano_ob);
