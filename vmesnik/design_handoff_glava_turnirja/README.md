# Predaja: glava strani turnirja (različica A)

Prenova zgornjega dela strani `/turnirji/:id`. Zdaj ima organizator v desnem stolpcu do dvanajst enakovrednih gumbov in kolofon s štirimi vrsticami. Nova glava ima pod imenom **eno vrstico**: glavno dejanje, ki se menja po fazi turnirja, »+ Nov dogodek«, tiho povezavo »Uredi turnir« in napredek. Vse drugo je v predalu »Uredi turnir«.

Stanje kode, na katero se predaja opira: 22. 12. 2026 (`TurnirStran.tsx` z gumboma za Stupo, V85). Če se je koda od takrat spremenila, velja koda; pravila spodaj prilagodi in to povej.

## Kaj je v mapi

| Pot | Kaj je |
|---|---|
| `posnetki/*.png` | Ciljni videz. Namizje 1280 × 900, tablica 768 × 900 (pripona `-768`), telefon 390 × 844. |
| `predloga/*.html` | Ista stanja kot HTML s pravimi razredi iz `src/slog.css`. Odpreš jih neposredno v brskalniku iz te mape. |
| `glava-turnirja.css` | Vsi novi slogi. Dodaj jih na konec `src/slog.css`; posnetki so narejeni s tem vrstnim redom. |

Predloga je merilo za videz in strukturo, ne koda za kopiranje: v React gre z obstoječimi komponentami.

## Obseg

**Spremeni**
- `src/strani/TurnirStran.tsx`: glava na namizju in telefonu
- `src/komponente/ModalnoOkno.tsx`: nova lastnost `predal`
- `src/strani/TurnirjiStran.tsx`: naslov okna za urejanje
- `src/slog.css`, `src/pomoc/vsebina/*.ts`, `turnirko-profil-redesign/project/DESIGN.md`

**Dodaj**
- `src/komponente/PredalTurnirja.tsx`
- `src/pomozno/glavaTurnirja.ts` in `glavaTurnirja.test.ts`

**Ne spreminjaj**
- zaledja, API-ja, poizvedb in pogojev, kdo sme kaj
- strani lige (`LigaStran.tsx`), čeprav ima podoben problem; `.stran-glava*` zato v CSS ostane
- vsega pod glavo: zavihka Kategorije in Zanimivosti, `ZdajNaMizah`, seznam dogodkov, `PokroviteljiTrak`
- besed »Dogodki« (namizje) in »Kategorije« (telefon) v naslovu seznama

## 1. Glavno dejanje po fazi

Čista funkcija v `src/pomozno/glavaTurnirja.ts`, da se da preizkusiti brez izrisa. Prvo pravilo, ki velja, odloči.

| # | Pogoj | Faza | Glavni gumb (modri) | Drugi gumbi | Posnetek |
|---|---|---|---|---|---|
| 1 | `!seUreja` (gost, uvožen, zaključen) | `BREZ` | brez | brez | 06, 07 |
| 2 | dogodki se še nalagajo ali so v napaki | `BREZ` | brez | brez | |
| 3 | dogodkov ni | `PRAZEN` | + Nov dogodek | brez | 01 |
| 4 | `vsiDogodkiZakljuceni` | `KONEC` | Zaključi turnir | Odpri mize, + Nov dogodek | 05 |
| 5 | vsaj en dogodek ima `dejanskiStatus === 'V_TEKU'` | `IGRA` | Odpri mize | + Nov dogodek | 03, 04 |
| 6 | sicer | `PRIPRAVA` | + Nov dogodek | Odpri mize | 02 |

Pasti:
- V pravilu 5 beri **`dejanskiStatus`**, ne `status`. Žreb pred datumom turnirja kaže status »Priprava«, dogodek pa je že izžreban (posnetek 03).
- V pravilu 2 ne pokaži začasnega gumba: glavni gumb bi po nalaganju zamenjal pomen pod miško. Vrstica ima `min-height: 44px`, zato se postavitev ne premakne, če je v njej že »Uredi turnir«.
- `vsiDogodkiZakljuceni` in `seUreja` v `TurnirStran` že obstajata. Uporabi ju.

Kaj gumbi naredijo (nič novega):
- **+ Nov dogodek**: `nastaviOdprtObrazec(true)`
- **Odpri mize**: `<Link to={`/turnirji/${idTurnirja}/mize`}>`; prej »Mize«
- **Zaključi turnir**: `nastaviPotrjujemZakljucek(true)`, onemogočen med `zakljucevanje.isPending`; potrditveno okno ostane

**Prepis v Stupo** je dodaten navaden gumb za drugimi gumbi, a **samo**, ko je `prepisStupa.data?.povezan` in `preostalih > 0`: »Prepis v Stupo (12)«. Pokaže se v vsaki fazi, tudi po zaključku turnirja, ker se prepis konča pozneje. Ko ne čaka nič, je dosegljiv samo v predalu.

## 2. Glava na namizju

```
← Vsi turnirji
[logotip]  Ime turnirja (80 px)
           [ZNAČKA] kraj · datum
           opomba (če je)
[Glavno] [Drugo] [Prepis v Stupo (n)]  Uredi turnir        ODIGRANE TEKME  37 / 84
                                                           ▬▬▬▬▬▬────────
```

- `.stran-glava` na tej strani zamenja `.turnir-glava`. Desnega stolpca ni več.
- Naslov, logotip, opomba in »← Vsi turnirji« ostanejo na istih komponentah in razredih.
- `ZnackaStatusa` (z `caka`) se preseli v `.turnir-glava__meta` pred kraj in datum.
- »Uredi turnir« je `<button className="povezava-gumb turnir-glava__uredi" aria-haspopup="dialog">`. Viden je, ko velja `smemLogotip`, torej tudi pri zaključenem in uvoženem turnirju.
- **Napredek** uporabi obstoječa vzorca `.liga__napredek` in `.palica`. Izpiši ga samo, ko je `vsehTekem > 0`. Pri statusu `ZAKLJUCEN` dobi palica `palica__polnilo--koncan` (zelena).
- Kadar v vrstici ni ne dejanj ne napredka, vrstice ne izriši.
- Gost: napredek stoji levo (06 in 07 pokažeta razliko).

**Kolofona ni več.** Število dogodkov in prijave so že v seznamu pod glavo. Raven tekmovanja se preseli v predal (razdelek 4).

## 3. Glava na telefonu (≤ 640 px)

- V lepljivi glavi (`GlavaDejanja`) je samo »Uredi turnir«: `glava-telefon__gumb glava-telefon__gumb--preklop`. »+ Dogodek« in meni `⋯` (`MeniDejanj`) s te strani odpadeta.
- Vrstni red v vsebini: značka, ime, kraj in datum, opomba, **napredek**, nato gumbi čez celo širino (48 px).
- Preklopnik »Podrobnosti« in njegov kolofon odpadeta, z njima stanje `podrobnosti`.
- `MeniDejanj` ostane v kodi, ker ga uporablja liga.

## 4. Predal »Uredi turnir«

`PredalTurnirja` je vsebina okna `<ModalnoOkno naslov="Uredi turnir" predal spodaj>`. Nova lastnost `predal` doda `modal--predal` in `modal__zastor--predal`. Tako dobi zastor, fokus, Escape in `inert` brez nove kode. Na namizju stoji ob desnem robu (460 px), na telefonu je spodnji list.

| Skupina | Postavka | Kdaj jo pokažeš (obstoječi pogoj) | Dejanje |
|---|---|---|---|
| Podatki in videz | Osnovni podatki | `seUreja` | `TurnirObrazecOkno` |
| | Logotip | `smemLogotip` | `LogotipOkno` |
| | Pokrovitelji | `smemLogotip` | `PokroviteljiOkno` |
| | Organizatorji | `jeAdmin` | `OrganizatorjiOkno` |
| Tisk in listki | Žreb skupin za tiskanje | `zaTiskSkupin` | povezava |
| | Izločilni žreb za tiskanje | `zaTiskMreze` | povezava |
| | Branje listkov | `zaBranjeListkov` | povezava |
| Stupa | Prepis v Stupo | `prepisStupa.data?.povezan` | povezava; desno »12 čaka«, če je `preostalih > 0` |
| | Prenesi žreb iz Stupe | `zaPrenosZreba` | obstoječe okno |
| Konec turnirja | Zaključi turnir | `seUreja` | potrditveno okno |

- Skupina brez postavk se ne izriše.
- **Osnovni podatki** so omogočeni samo pri `dejanskiStatus === 'PRIPRAVA'`. Sicer je postavka `disabled` s pojasnilom »Zaklenjeno, ker je žreb narejen.« Danes gumb preprosto izgine in organizator ne ve, zakaj.
- Pod omogočenimi osnovnimi podatki je pojasnilo z ravnjo: `OZNAKE_RAVEN[podatki.raven]`. V posnetkih ga ni, ker kažejo zaklenjeno stanje; pri zaklenjenem ga dodaj za pojasnilom: »Zaklenjeno, ker je žreb narejen. Uradno tekmovanje (NTZS).«
- **Zaključi turnir**, dokler `!vsiDogodkiZakljuceni`: `disabled`, pojasnilo »Mogoče šele, ko so zaključeni vsi dogodki.« in `<Namig clanek="zakljucek-turnirja" />`. Namig stoji **zunaj** gumba, v odstavku pod njim.
- Pojasnilo poveži z gumbom prek `aria-describedby`.
- Povezave so `<Link>` z istim razredom kot gumbi in ob kliku zaprejo predal.

**Fokus med predalom in oknom.** `ModalnoOkno` si sprožilec zapomni ob prvem izrisu. Če se predal zapre in okno odpre v istem izrisu, si zapomni gumb v predalu, ki ga ni več, in fokus po zaprtju okna pade na začetek strani. Zato najprej zapri predal, nato odpri okno:

```tsx
import { flushSync } from 'react-dom'

function izPredala(odpri: () => void) {
  flushSync(() => nastaviPredal(false)) // fokus se vrne na »Uredi turnir«
  odpri()
}
```

Preveri ročno: tipkovnica → Uredi turnir → Logotip → Escape → fokus je spet na »Uredi turnir«.

**Dve okni z istim imenom.** Obstoječe okno obrazca v `TurnirjiStran.tsx` se pri urejanju imenuje »Uredi turnir«. Preimenuj ga v »Osnovni podatki turnirja«.

## 5. Pomoč za organizatorje

Besedila zdaj opisujejo gumbe, ki jih na tem mestu ne bo več. Popravi vsa, ki govorijo o **turnirju**; pri člankih, skupnih z ligo, ligaška pot ostane, kakršna je.

- `turnir.ts`: `turnir-nov`, razdelek `urejanje` (»pod tremi pikami« ne velja več); `kategorija-nova` (»+ Dogodek« je zdaj »+ Nov dogodek« tudi na telefonu); `zakljucek-turnirja`
- `tekmovanje.ts`: članka o logotipu in pokroviteljih
- `tisk.ts`: poti do žreba skupin in izločilnega žreba
- `rezultati.ts`: branje listkov, mize, prepis v Stupo
- `admin.ts`: organizatorji, prenos žreba iz Stupe
- `vodici.ts`, `zacetek.ts`: »v dejanjih turnirja«, »+ Dogodek«, gumb Organizatorji

Preglej tudi sheme v `src/pomoc/sheme/`. Poti piši kot `['Turnir', 'Uredi turnir', 'Logotip']`.

## 6. Dopolnitev DESIGN.md

V razdelek 4 za 4e dodaj:

> ### 4f. Glava turnirja (december 2026)
>
> Odločitev lastnika: glava turnirja **nima desnega stolpca in kolofona**. Pod imenom je ena vrstica: levo dejanja, desno napredek (palica 6 px, vzorec 7).
>
> - **En glavni gumb, ki se menja po fazi** (`pomozno/glavaTurnirja.ts`): prazen ali neizžreban turnir → »+ Nov dogodek«, izžreban → »Odpri mize«, vse odigrano → »Zaključi turnir«.
> - Ob njem so največ trije navadni gumbi. **Novo orodje gre v predal »Uredi turnir«**, ne v vrstico. Izjema je prepis v Stupo, dokler kaj čaka.
> - Predal (`PredalTurnirja`, `ModalnoOkno predal`) je na namizju 460 px ob desnem robu, na telefonu spodnji list. Za razliko od predala pomoči je modalen.
> - Kar je zaklenjeno, ostane vidno in pove razlog.

Pri vzorcih 2 in 3 (naslov strani, kolofon) dodaj sklic, da turnir odstopa po 4f.

## 7. Preverjanje

1. Testi za `glavaTurnirja.ts`: vseh šest pravil ter primera »izžreban pred datumom« (`status` PRIPRAVA, `dejanskiStatus` V_TEKU) in »en dogodek zaključen, drugi v pripravi« (→ `PRIPRAVA`).
2. Razvojna pot `/dev/glava-turnirja?stanje=…&naprava=…` po zgledu `dev/SkupinePosnetki`, s stanji iz `posnetki/`. Primerjaj s posnetki pri istih merah.
3. Ročno: gost, organizator, admin; uvožen turnir (samo »Uredi turnir« z logotipom in pokrovitelji, adminu še Organizatorji); zaključen turnir; turnir s prepisom v Stupo.
4. `npm run lint`, `npm test`, `npm run build`.

**Posnetki niso merilo za:**
- masko, kontekst uporabnika v glavi in navigacijo. Predloga ima namesto menija uporabnika samo besedo »Organizator«; pri 768 px se v njej navigacija prekriva z logotipom. Preveri, ali se to zgodi tudi v aplikaciji, a tu tega ne popravljaj.
- vsebino. Imena dogodkov, 37 odigranih tekem, dolgo ime, opomba in logotip so primeri.

## Merila za sprejem

- V glavi je naenkrat natanko en modri gumb ali noben.
- Vseh dvanajst dosedanjih dejanj je še dosegljivih pod istimi pogoji kot prej.
- Gost ne vidi nobenega gumba za urejanje.
- Na 390 px ni vodoravnega drsenja, vsi gumbi so visoki vsaj 44 px (v lepljivi glavi velja obstoječa razširjena površina).
- Neuporabljeni uvozi, stanja in CSS (`podrobnosti`, `.stran-glava__pogoj`, če ga ne rabi nihče drug) so odstranjeni.
