/* Usmerjanje med stranmi. Vse strani so ogrnjene v skupno postavitev
   (glava z navigacijo + vsebina). Strani za urejanje (igralci, šifranti)
   so dostopne samo prijavljenemu administratorju; gost je preusmerjen. */
import { lazy, Suspense, type ReactElement } from 'react'
import { Link, Navigate, Route, Routes } from 'react-router-dom'

import { Postavitev } from './komponente/Postavitev'
import { useAvtentikacija } from './avtentikacija/AvtentikacijaKontekst'
import { DomacaStran } from './strani/DomacaStran'
import { TurnirjiStran } from './strani/TurnirjiStran'
import { TurnirStran } from './strani/TurnirStran'
import { DogodekStran } from './strani/DogodekStran'
import { ListkiStran } from './strani/ListkiStran'
import { SkupniListkiStran } from './strani/SkupniListkiStran'
import { IzpisStran } from './strani/IzpisStran'
import { SezonskiZapisnikStran } from './strani/SezonskiZapisnikStran'
import { IgralciStran } from './strani/IgralciStran'
import { SifrantiStran } from './strani/SifrantiStran'
import { LestvicaStran } from './strani/LestvicaStran'
import { DvobojStran } from './strani/DvobojStran'
import { KoledarStran } from './strani/KoledarStran'
import { LigeStran } from './strani/LigeStran'
import { LigaStran } from './strani/LigaStran'
import { SrecanjeStran } from './strani/SrecanjeStran'
import { ListkiSrecanjaStran } from './strani/ListkiSrecanjaStran'
import { ZapisnikiKolaStran } from './strani/ZapisnikiKolaStran'
import { BranjeZapisnikovStran } from './strani/BranjeZapisnikovStran'
import { ZrebMrezeDogodkaStran, ZrebMrezeTurnirjaStran } from './strani/ZrebMrezeStran'
import { ZrebSkupinDogodkaStran, ZrebSkupinTurnirjaStran } from './strani/ZrebSkupinStran'
import { ProfilStran } from './strani/ProfilStran'
import { RacuniStran } from './strani/RacuniStran'
import { RatingStran } from './strani/RatingStran'
import { RazlagaRatingaStran } from './strani/RazlagaRatingaStran'
import { PogojiStran } from './strani/PogojiStran'
import { OdjavaObvestilStran } from './strani/OdjavaObvestilStran'
import { UvozStran } from './strani/UvozStran'
import { NarocninaStran } from './strani/NarocninaStran'
import { OrganizatorskiPregledStran } from './strani/OrganizatorskiPregledStran'
import { RegistracijaZakljucenaStran } from './strani/RegistracijaZakljucenaStran'
import { PomocStran } from './strani/PomocStran'
import { BranjeListkovStran } from './strani/BranjeListkovStran'
import { MizeStran } from './strani/MizeStran'
import { MizeZaslonStran } from './strani/MizeZaslonStran'
import { SodnikStran } from './strani/SodnikStran'
import { NapravaStran, PoveziNapravoStran } from './strani/NapravaStran'
import { MeritevBranjaStran } from './strani/MeritevBranjaStran'
import { VadnicaStran } from './strani/VadnicaStran'
import { VadnicaPregledStran } from './strani/VadnicaPregledStran'
import { VadnicaTiskStran } from './strani/VadnicaTiskStran'
import { PomocPonudnik } from './pomoc/PomocKontekst'

/* Ovoj, ki stran razkrije samo administratorju; med preverjanjem prijave
   pokaže obvestilo, gosta pa preusmeri na lestvico. */
function SamoAdmin({ children }: { children: ReactElement }) {
  const { jeAdmin, nalaganje } = useAvtentikacija()
  if (nalaganje) return <p className="obvestilo">Preverjanje prijave …</p>
  if (!jeAdmin) return <Navigate to="/lestvica" replace />
  return children
}

/* Ovoj za urejevalce (administrator ali organizator). Stran igralcev je tu -
   organizator sme dodati novega igralca (urejevalna dejanja zanj skrije sama
   stran); gosta in navadnega igralca preusmeri na lestvico. */
function SamoUrejevalec({ children }: { children: ReactElement }) {
  const { jeAdmin, jeOrganizator, nalaganje } = useAvtentikacija()
  if (nalaganje) return <p className="obvestilo">Preverjanje prijave …</p>
  if (!jeAdmin && !jeOrganizator) return <Navigate to="/lestvica" replace />
  return children
}

/* Bližnjica "Moj profil": prijavljenega igralca preusmeri na njegov profil,
   organizatorju pokaže organizatorski pregled. Račun, ki čaka na potrditev,
   še nima povezanega igralca (oz. potrjene vloge), zato mu razložimo, zakaj
   strani (še) ni. */
function MojProfil() {
  const { nalaganje, mojIdIgralec, uporabnik, jeOrganizator } = useAvtentikacija()
  if (nalaganje) return <p className="obvestilo">Preverjanje prijave …</p>
  if (mojIdIgralec !== null) return <Navigate to={`/igralci/${mojIdIgralec}/profil`} replace />
  if (uporabnik?.vloga === 'ORGANIZATOR') {
    if (jeOrganizator) return <OrganizatorskiPregledStran />
    if (!uporabnik.emailPotrjen) {
      return (
        <p className="obvestilo">
          Tvoja e-pošta še ni potrjena. Vpiši kodo, ki si jo dobil po pošti (v meniju v desnem
          kotu: »Vpiši kodo«).
        </p>
      )
    }
    return (
      <p className="obvestilo">
        {uporabnik.status === 'ZAVRNJEN'
          ? 'Tvoj račun je bil zavrnjen.'
          : 'Tvoj račun čaka na potrditev administratorja. Ko ga potrdi, se tu odpre pregled tvojih tekmovanj.'}
      </p>
    )
  }
  if (uporabnik?.vloga === 'IGRALEC') {
    if (uporabnik.status === 'ZAVRNJEN') {
      return <p className="obvestilo">Tvoj račun je bil zavrnjen.</p>
    }
    /* Dokler naslov (ali skrbnik) ni potrjen, admin računa sploh ne vidi -
       kar manjka, je koda, ne potrditev. */
    if (!uporabnik.emailPotrjen || uporabnik.potrebnaKodaSkrbnika) {
      return (
        <p className="obvestilo">
          {uporabnik.emailPotrjen
            ? 'Tvoj račun čaka na kodo, ki jo je po e-pošti dobil starš oz. skrbnik.'
            : 'Tvoja e-pošta še ni potrjena. Vpiši kodo, ki si jo dobil po pošti.'}{' '}
          Vpis kode najdeš v meniju v desnem kotu (»Vpiši kodo«).
        </p>
      )
    }
    return (
      <p className="obvestilo">
        Tvoj račun čaka na potrditev administratorja. Med igralci ni bilo natanko enega
        zapisa s tvojim imenom in datumom rojstva, zato ga administrator poveže ročno; ko ga
        poveže, se tu odpre tvoj profil s statistiko.
      </p>
    )
  }
  return <Navigate to="/lestvica" replace />
}

/* Neznana pot. Gost pogosto pride po povezavi, ki jo je nekdo delil - zato
   stran ne sme biti slepa ulica, ampak mora ponuditi poti, ki jih res ima. */
function StranNeObstaja() {
  return (
    <section>
      <div className="stran-glava stran-glava--ozka">
        <div>
          <h1 className="naslov-strani">
            <span className="naslov-strani__nad">404</span>
            <span className="naslov-strani__glavni">Te strani ni</span>
          </h1>
          <p className="uvod">
            Povezava je napačna ali pa je bil zapis izbrisan. Iz teh strani prideš do vsega
            javnega:
          </p>
        </div>
      </div>
      <div className="stran-glava__dejanja">
        <Link to="/" className="gumb gumb--glavni">
          Na pregled
        </Link>
        <Link to="/turnirji" className="gumb">
          Turnirji
        </Link>
        <Link to="/lige" className="gumb">
          Lige
        </Link>
        <Link to="/lestvica" className="gumb">
          Lestvica
        </Link>
      </div>
    </section>
  )
}

/* Prikazni harness za posnetke prenove (samo razvoj). Konstanta DEV je v produkciji
   false, zato se ta uvoz v paket sploh ne vključi. */
const PosnetkiOkna = import.meta.env.DEV ? lazy(() => import('./dev/PosnetkiOkna')) : null
const ProfilGlavaPosnetki = import.meta.env.DEV ? lazy(() => import('./dev/ProfilGlavaPosnetki')) : null
const KoncnaRazvrstitevPosnetki = import.meta.env.DEV
  ? lazy(() => import('./dev/KoncnaRazvrstitevPosnetki'))
  : null
const IzpisSvrPosnetki = import.meta.env.DEV ? lazy(() => import('./dev/IzpisSvrPosnetki')) : null
const PomocShemePosnetki = import.meta.env.DEV ? lazy(() => import('./dev/PomocShemePosnetki')) : null
const IzpisSvrStranPosnetki = import.meta.env.DEV
  ? lazy(() => import('./dev/IzpisSvrPosnetki').then((m) => ({ default: m.IzpisSvrStran })))
  : null
const ListekPosnetek = import.meta.env.DEV ? lazy(() => import('./dev/ListekPosnetek')) : null
const VadnicaPosnetek = import.meta.env.DEV ? lazy(() => import('./dev/VadnicaPosnetek')) : null
const PrenovaZrebaPosnetki = import.meta.env.DEV ? lazy(() => import('./dev/PrenovaZrebaPosnetki')) : null
const MizePosnetki = import.meta.env.DEV ? lazy(() => import('./dev/MizePosnetki')) : null
const MizeZaslonPosnetki = import.meta.env.DEV
  ? lazy(() => import('./dev/MizePosnetki').then((m) => ({ default: m.MizeZaslonPosnetki })))
  : null
const DiagnozaBranjaPosnetek = import.meta.env.DEV ? lazy(() => import('./dev/DiagnozaBranjaPosnetek')) : null
const NapravaListekPosnetki = import.meta.env.DEV ? lazy(() => import('./dev/NapravaListekPosnetki')) : null
const SkupinePosnetki = import.meta.env.DEV ? lazy(() => import('./dev/SkupinePosnetki')) : null

export function App() {
  return (
    /* Ponudnik pomoči je nad vsemi potmi: gumb »?« deluje tudi na straneh za
       tisk (zunaj Postavitve), predal pa ostane odprt ob menjavi strani. */
    <PomocPonudnik>
    <Routes>
      {PosnetkiOkna && (
        <Route path="/dev/posnetki"
          element={<Suspense fallback={null}><PosnetkiOkna /></Suspense>} />
      )}
      {ProfilGlavaPosnetki && (
        <Route path="/dev/profil-glava"
          element={<Suspense fallback={null}><ProfilGlavaPosnetki /></Suspense>} />
      )}
      {KoncnaRazvrstitevPosnetki && (
        <Route path="/dev/koncna-razvrstitev"
          element={<Suspense fallback={null}><KoncnaRazvrstitevPosnetki /></Suspense>} />
      )}
      {PomocShemePosnetki && (
        <Route path="/dev/pomoc-sheme"
          element={<Suspense fallback={null}><PomocShemePosnetki /></Suspense>} />
      )}
      {IzpisSvrPosnetki && (
        <Route path="/dev/izpis-svr"
          element={<Suspense fallback={null}><IzpisSvrPosnetki /></Suspense>} />
      )}
      {IzpisSvrStranPosnetki && (
        <Route path="/dev/izpis-svr-stran/:id"
          element={<Suspense fallback={null}><IzpisSvrStranPosnetki /></Suspense>} />
      )}
      {ListekPosnetek && (
        <Route path="/dev/listek"
          element={<Suspense fallback={null}><ListekPosnetek /></Suspense>} />
      )}
      {VadnicaPosnetek && (
        <Route path="/dev/vadnica"
          element={<Suspense fallback={null}><VadnicaPosnetek /></Suspense>} />
      )}
      {PrenovaZrebaPosnetki && (
        <Route path="/dev/prenova-zreba"
          element={<Suspense fallback={null}><PrenovaZrebaPosnetki /></Suspense>} />
      )}
      {MizeZaslonPosnetki && (
        <Route path="/dev/mize-zaslon/:id"
          element={<Suspense fallback={null}><MizeZaslonPosnetki /></Suspense>} />
      )}
      {DiagnozaBranjaPosnetek && (
        <Route path="/dev/diagnoza-branja"
          element={<Suspense fallback={null}><DiagnozaBranjaPosnetek /></Suspense>} />
      )}
      {NapravaListekPosnetki && (
        <Route path="/dev/naprava-listek"
          element={<Suspense fallback={null}><NapravaListekPosnetki /></Suspense>} />
      )}
      {/* Zaslon za igralce (TV v dvorani): celozaslonska stran brez glave in spodnje vrstice,
          odpre se iz strani Mize v novem oknu. Podatke dobi isti klic kot stran Mize. */}
      <Route
        path="/turnirji/:id/mize/zaslon"
        element={
          <SamoUrejevalec>
            <MizeZaslonStran />
          </SamoUrejevalec>
        }
      />
      {/* Natis listkov je zunaj skupne postavitve - stran brez navigacije,
          da je tiskanje čisto (turnirski dogodki in ekipna srečanja). */}
      <Route path="/dogodki/:id/listki" element={<ListkiStran />} />
      {/* En tisk listkov vseh kategorij turnirjev na istih mizah (skupne mize, V78). */}
      <Route
        path="/turnirji/:id/listki"
        element={
          <SamoUrejevalec>
            <SkupniListkiStran />
          </SamoUrejevalec>
        }
      />
      {/* Stran za sodnika (S2): brez prijave in brez navigacije - telefon sodnika ob mizi.
          Odpre jo koda na hrbtni strani natisnjenega listka. */}
      <Route path="/s" element={<SodnikStran />} />
      {/* Naprava mize (digitalno vodenje, V81): tablica ali telefon sodnika ob mizi,
          brez glave aplikacije. /n/:koda je naslov v QR kodi povezave. */}
      <Route path="/naprava" element={<NapravaStran />} />
      <Route path="/n/:koda" element={<PoveziNapravoStran />} />
      <Route path="/srecanja/:id/listki" element={<ListkiSrecanjaStran />} />
      {/* Zapisniki celega kola za bralnik (V79): tisk brez navigacije, samo urejevalec. */}
      <Route
        path="/lige/:id/zapisniki-kola"
        element={
          <SamoUrejevalec>
            <ZapisnikiKolaStran />
          </SamoUrejevalec>
        }
      />
      {/* Žreb skupin za vrata dvorane: ena kategorija ali ves turnir. */}
      <Route path="/dogodki/:id/zreb-skupin" element={<ZrebSkupinDogodkaStran />} />
      <Route path="/turnirji/:id/zreb-skupin" element={<ZrebSkupinTurnirjaStran />} />
      {/* Žreb izločilnega dela (mreža) za vrata dvorane, ležeči list. */}
      <Route path="/dogodki/:id/zreb-mreze" element={<ZrebMrezeDogodkaStran />} />
      <Route path="/turnirji/:id/zreb-mreze" element={<ZrebMrezeTurnirjaStran />} />
      {/* Izpis rezultatov kategorije za tisk: razvrstitev, skupine, mreža; po izbiri. */}
      <Route path="/dogodki/:id/izpis" element={<IzpisStran />} />
      <Route path="/dogodki/:id/razvrstitev-tisk" element={<IzpisStran samoRazvrstitev />} />
      {/* Sezonski zapisnik igralca za tisk (paket Navijač): ena sezona na listu A4. */}
      <Route path="/igralci/:id/sezona" element={<SezonskiZapisnikStran />} />
      {/* Listi vadnice števk za tisk (V70, samo admin), brez navigacije. */}
      <Route
        path="/vadnica/tisk"
        element={
          <SamoAdmin>
            <VadnicaTiskStran />
          </SamoAdmin>
        }
      />
      <Route element={<Postavitev />}>
        {MizePosnetki && <Route path="/dev/mize/:id" element={<Suspense fallback={null}><MizePosnetki /></Suspense>} />}
        {SkupinePosnetki && <Route path="/dev/skupine" element={<Suspense fallback={null}><SkupinePosnetki /></Suspense>} />}
        <Route index element={<DomacaStran />} />
        <Route path="/turnirji" element={<TurnirjiStran />} />
        <Route path="/turnirji/:id" element={<TurnirStran />} />
        <Route path="/dogodki/:id" element={<DogodekStran />} />
        <Route path="/lige" element={<LigeStran />} />
        <Route path="/lige/:id" element={<LigaStran />} />
        <Route path="/srecanja/:id" element={<SrecanjeStran />} />
        <Route
          path="/zapisniki/branje"
          element={
            <SamoUrejevalec>
              <BranjeZapisnikovStran />
            </SamoUrejevalec>
          }
        />
        <Route path="/lestvica" element={<LestvicaStran />} />
        <Route path="/dvoboj" element={<DvobojStran />} />
        <Route path="/koledar" element={<KoledarStran />} />
        <Route path="/o-ratingu" element={<RazlagaRatingaStran />} />
        <Route path="/pogoji" element={<PogojiStran />} />
        <Route path="/odjava-obvestil" element={<OdjavaObvestilStran />} />
        <Route path="/igralci/:id/profil" element={<ProfilStran />} />
        <Route path="/moj-profil" element={<MojProfil />} />
        <Route path="/narocnina" element={<NarocninaStran />} />
        <Route path="/registracija/zakljucena" element={<RegistracijaZakljucenaStran />} />
        <Route
          path="/racuni"
          element={
            <SamoAdmin>
              <RacuniStran />
            </SamoAdmin>
          }
        />
        <Route
          path="/igralci"
          element={
            <SamoUrejevalec>
              <IgralciStran />
            </SamoUrejevalec>
          }
        />
        <Route
          path="/sifranti"
          element={
            <SamoAdmin>
              <SifrantiStran />
            </SamoAdmin>
          }
        />
        <Route
          path="/uvoz"
          element={
            <SamoAdmin>
              <UvozStran />
            </SamoAdmin>
          }
        />
        <Route
          path="/rating"
          element={
            <SamoAdmin>
              <RatingStran />
            </SamoAdmin>
          }
        />
        {/* Navodila za organizatorje (odločitev lastnika: gledalec jih ne vidi). */}
        <Route
          path="/pomoc"
          element={
            <SamoUrejevalec>
              <PomocStran />
            </SamoUrejevalec>
          }
        />
        <Route
          path="/pomoc/:clanek"
          element={
            <SamoUrejevalec>
              <PomocStran />
            </SamoUrejevalec>
          }
        />
        {/* Branje listkov s fotografije (V68); kdo sme, odloči strežnik. */}
        <Route
          path="/turnirji/:id/branje-listkov"
          element={
            <SamoUrejevalec>
              <BranjeListkovStran />
            </SamoUrejevalec>
          }
        />
        {/* Mize in klicanje tekem (M1, M2); kdo sme, odloči strežnik. */}
        <Route
          path="/turnirji/:id/mize"
          element={
            <SamoUrejevalec>
              <MizeStran />
            </SamoUrejevalec>
          }
        />
        {/* Vadnica števk: fotografiranje in pregled listov (V70, samo admin). */}
        <Route
          path="/vadnica"
          element={
            <SamoAdmin>
              <VadnicaStran />
            </SamoAdmin>
          }
        />
        <Route
          path="/vadnica/:id"
          element={
            <SamoAdmin>
              <VadnicaPregledStran />
            </SamoAdmin>
          }
        />
        {/* Meritev branja listkov in zlati nabor (V69, samo admin). */}
        <Route
          path="/branje-listkov/meritev"
          element={
            <SamoAdmin>
              <MeritevBranjaStran />
            </SamoAdmin>
          }
        />
        <Route path="*" element={<StranNeObstaja />} />
      </Route>
    </Routes>
    </PomocPonudnik>
  )
}
