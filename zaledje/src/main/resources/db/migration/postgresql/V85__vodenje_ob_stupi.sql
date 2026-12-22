-- Prenos zreba iz Stupe na turnir, ki se VODI v Turnirku (lastnik 22. 12. 2026,
-- pravila v docs/pravila/prenos-zreba-stupa.md).
--
-- Uradni zreb tekmovanj NTZS nastane v Stupi, turnir tece v Turnirku, izidi se
-- prepisejo nazaj v Stupo. Povezave so NAMENOMA locene od zunanja_povezava: tam
-- pomeni TURNIR/DOGODEK "uvozeno tekmovanje, samo za branje", in ponovni uvoz bi
-- vsebino vodenega turnirja izbrisal in zapisal znova. Dogodek Stupe, ki je tu,
-- uvoz (/uvoz) zavrne.

--   stupa_turnir  turnir, ki se vodi ob dogodku Stupe. En dogodek - en turnir.
--     posnetek      oznaka posnetka zadnjega prenosa (mapa turnirko.uvoz.posnetki)
CREATE TABLE stupa_turnir (
    id_turnir         bigint       PRIMARY KEY REFERENCES turnir (id) ON DELETE CASCADE,
    id_dogodka_stupe  bigint       NOT NULL UNIQUE,
    ime               varchar(200),
    posnetek          varchar(40),
    preneseno_ob      timestamp(3) NOT NULL
);

--   stupa_dogodek  tekmovanje turnirja <-> kategorija dogodka Stupe
CREATE TABLE stupa_dogodek (
    id_dogodek           bigint PRIMARY KEY REFERENCES dogodek (id) ON DELETE CASCADE,
    id_kategorije_stupe  bigint NOT NULL UNIQUE
);

--   stupa_prijava  prijava <-> udelezenec kategorije pri Stupi
CREATE TABLE stupa_prijava (
    id_prijava        bigint PRIMARY KEY REFERENCES prijava (id) ON DELETE CASCADE,
    id_udelezenca     bigint NOT NULL
);

CREATE INDEX stupa_prijava_udelezenec ON stupa_prijava (id_udelezenca);

--   stupa_tekma  tekma <-> tekma pri Stupi in kljukica »vpisano v Stupo«
--     id_tekme_stupe  prazno pri tekmi, ki ni nastala s prenosom (rocni zreb v sili)
--     vpisan_izid     prstni odtis izida, ki je bil vpisan (izid, nizi, tocke).
--                     Kljukica velja samo, dokler je enak trenutnemu izidu: ob vsakem
--                     popravku se tekma sama vrne med nevpisane.
CREATE TABLE stupa_tekma (
    id_tekma          bigint       PRIMARY KEY REFERENCES tekma (id) ON DELETE CASCADE,
    id_tekme_stupe    bigint,
    vpisan_izid       varchar(200),
    vpisano_ob        timestamp(3),
    CHECK ((vpisan_izid IS NULL) = (vpisano_ob IS NULL))
);

-- Uradno mesto v predtekmovalni skupini, kot ga je dolocila zveza (Stupa). Turnirko
-- izenacene loci po razliki, Stupa po kolicniku; uradni zreb izlocilnega dela stoji
-- na uradnem vrstnem redu, zato ta prevlada nad izracunanim (RazvrstitevStoritev).
ALTER TABLE prijava ADD COLUMN uradno_mesto integer
    CHECK (uradno_mesto IS NULL OR uradno_mesto >= 1);
