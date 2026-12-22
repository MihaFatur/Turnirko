-- Dodana kola lige (prenova okna »Termini kol«, 22. 12. 2026,
-- pravila v docs/pravila/lige.md).
--
-- Kolo je sicer samo stevilka pri srecanjih. Organizator pa kolo na koncu sezone
-- doda PREDEN vanj prestavi prvo srecanje: tako prazno kolo nima srecanja, ki bi
-- si ga zapomnilo, zato potrebuje svoj zapis. Kola iz zreba sem ne sodijo.
--
--   kolo      nadaljuje stevilke zreba brez vrzeli (preveri LigaStoritev)
--   zacetek   dan (in ura) kola; obvezen, ker je kolo brez dneva samo stevilka.
--             Ura 00.00 pomeni kot pri srecanju, da ura ni dolocena.
CREATE TABLE liga_dodatno_kolo (
    id_liga  bigint       NOT NULL REFERENCES liga (id) ON DELETE CASCADE,
    kolo     integer      NOT NULL CHECK (kolo >= 1),
    zacetek  timestamp(3) NOT NULL,
    PRIMARY KEY (id_liga, kolo)
);
