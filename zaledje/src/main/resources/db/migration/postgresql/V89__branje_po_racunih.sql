-- Branje listkov za posameznega organizatorja (29. 12. 2026, pravila v
-- docs/pravila/branje-listkov.md, razdelek »Dostop, hramba, merilo«).
--
-- Branje sodniskih listkov in ligaskih zapisnikov s fotografije je v preizkusu:
-- dokler velja turnirko.branje-listkov.samo-admin, ga ima samo administrator.
-- Stolpec ga odpre enemu organizatorju; vklopi ga administrator v kartoteki
-- racuna (stran Dostopi). Z migracijo ga ne dobi nihce.
--
--   branje_listkov   true = organizator bere listke in zapisnike tekmovanj, ki jih ureja
ALTER TABLE uporabnik ADD COLUMN branje_listkov boolean NOT NULL DEFAULT false;
