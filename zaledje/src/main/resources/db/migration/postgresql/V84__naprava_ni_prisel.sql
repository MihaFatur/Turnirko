-- Igralec ni prisel k mizi (lastnik 13. 12. 2026, docs/pravila/mize.md, »Ni prisel«):
-- sodnik na napravi javi, da igralec ni prisel, organizator ga poklice znova. Ce ga tudi
-- po klicu ni, sodnik to javi se enkrat in odloci organizator: poklice ga se enkrat ali
-- tekmo vpise brez boja.
--
--   potek_tekme.ponovni_klici  kolikokrat je organizator med tem »ni prisel« izbral
--                              »Poklici se enkrat«. Stanje poteka je last naprave (poslje
--                              ga v celoti z narascajoco razlicico), odlocitev pa last
--                              pulta: zato je v svojem stolpcu, ne v stanju, in si
--                              naprava in pult ne prepisujeta drug drugega. Ko sodnik
--                              javi, da je igralec prisel, streznik stevec ponastavi.

ALTER TABLE potek_tekme ADD COLUMN ponovni_klici integer NOT NULL DEFAULT 0
    CHECK (ponovni_klici BETWEEN 0 AND 99);
