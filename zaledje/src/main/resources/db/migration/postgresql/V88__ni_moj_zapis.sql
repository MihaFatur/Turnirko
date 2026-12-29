-- »Ni moj zapis« ob registraciji (29. 12. 2026, pravila v docs/pravila/racuni-in-registracija.md).
--
-- Igralec, ki mu registracija ponudi zapis z enakim imenom, priimkom in datumom
-- rojstva, ga lahko zavrne. Izbira mora preziveti do vpisa kode iz e-poste (takrat
-- nastane povezava), pri placljivem paketu pa se do webhooka, zato je na obeh tabelah.
--
--   ni_moj_zapis   true = racuna ne povezi samodejno in ne zacasno, odloci admin
ALTER TABLE uporabnik ADD COLUMN ni_moj_zapis boolean NOT NULL DEFAULT false;
ALTER TABLE cakajoca_registracija ADD COLUMN ni_moj_zapis boolean NOT NULL DEFAULT false;
