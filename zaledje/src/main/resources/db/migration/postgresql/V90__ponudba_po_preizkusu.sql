-- Ponudba po izteku preizkusa Premium (30. 12. 2026, pravila v docs/pravila/premium-igralca.md).
--
-- Ko mesec Premium brez placila potece, dobi igralec eno e-posto: kaj je zdaj zaklenjeno
-- in kodo za popust na prvo placilo, ki velja 24 ur. Ponudba je vezana na vrstico
-- preizkusa in zato na racun; v seznam kod za registracijo (koda_popusta) ne sodi.
--
--   iztek_obvescen_ob   kdaj je bil iztek obdelan; zapisano tudi pri racunu, ki e-poste ne dobi
--   ponudba_koda        koda iz e-poste (NULL = ponudbe ni bilo)
--   ponudba_velja_do    do kdaj koda zniza prvo placilo
ALTER TABLE narocnina ADD COLUMN iztek_obvescen_ob timestamp(3);
ALTER TABLE narocnina ADD COLUMN ponudba_koda text;
ALTER TABLE narocnina ADD COLUMN ponudba_velja_do timestamp(3);
ALTER TABLE narocnina ADD CONSTRAINT narocnina_ponudba_check
    CHECK ((ponudba_koda IS NULL) = (ponudba_velja_do IS NULL));
