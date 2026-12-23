-- Baterija naprave mize (lastnik 23. 12. 2026, pravila v docs/pravila/mize.md).
--
-- Ob mizah ni elektrike in tablica zdrzi priblizno en dan, zato organizator v oknu
-- »Naprave« vidi, katera se bo izpraznila, preden zaslon ugasne.
--
--   baterija   zadnji javljeni odstotek (0-100); NULL = naprava ga ne pozna (Firefox,
--              iPhone) ali se se ni oglasila. Ko naprava utihne, zadnja vrednost ostane.
--   polni_se   naprava je na polnilniku ali zunanji bateriji; NULL = ni znano
ALTER TABLE naprava_mize ADD COLUMN baterija integer CHECK (baterija BETWEEN 0 AND 100);
ALTER TABLE naprava_mize ADD COLUMN polni_se boolean;
