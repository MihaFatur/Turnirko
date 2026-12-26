/* Prototip »Zdaj na mizah«. Prikaže videz in obnašanje; v React gre prepisan po README.md.
   index.html                      zaprt zavihek, izidi se spreminjajo sami
   index.html?stanje=<ključ>       mirujoče stanje iz STANJA (za posnetke) */

/* ---------- podatki v obliki TekmaVZivoDto (z dodatki iz README, razdelek 3) ---------- */
const niz = (a, b) => ({ tocke1: a, tocke2: b })
let zaporedje = 0
const tekma = (miza, ime1, ime2, kategorija, del, nizi, tocke, servis, dodatno) => ({
  idTekme: ++zaporedje, idDogodka: 1, kategorija, del, miza, miza2: null, ime1, ime2,
  priimek1: priimek(ime1), priimek2: priimek(ime2),
  nizi: nizi.map(([a, b]) => niz(a, b)), tocke: tocke && niz(...tocke), servis, igraSe: true,
  minutOdKlica: 15, dobljene1: null, dobljene2: null, igre: null, ...dodatno,
})
function priimek(ime) {
  return ime.split(' / ').map((i) => i.split(' ').slice(1).join(' ') || i).join('/')
}
const igra = (miza, oznaka, ime1, ime2, nizi, tocke, servis) => ({
  miza, oznaka, ime1, ime2, nizi: nizi.map(([a, b]) => niz(a, b)), tocke: niz(...tocke), servis,
})

let tekme = [
  tekma(1, 'Luka Vrhovnik', 'Jan Zupan', 'Člani', 'Skupina 3', [[11, 8], [9, 11], [11, 6]], [6, 4], 1),
  tekma(2, 'Matic Potočnik', 'Žan Kos', 'Člani', 'Skupina 1', [[11, 5], [11, 9]], [3, 7], 2),
  tekma(4, 'Sara Bajc', 'Eva Pirc', 'Članice', 'Skupina A', [[8, 11]], [5, 5], 1),
  tekma(5, 'Rok Kavčič', 'Tim Petek', 'Kadeti', 'Skupina 2', [[11, 9], [7, 11], [12, 10], [9, 11]], [8, 9], 2),
  tekma(6, 'Blaž Hribar', 'Nejc Žagar', 'Člani', 'Skupina 2', [[11, 7]], [9, 6], 1),
  tekma(8, 'Filip Bizjak', 'Lovro Medved', 'Mladinci', 'Osmina finala', [], null, null, { igraSe: false, minutOdKlica: 3 }),
  tekma(9, 'Aljaž Sever', 'Miha Jereb', 'Člani', 'Skupina 3', [[11, 13], [11, 8]], null, null),
  tekma(11, 'NTK Savinja', 'ŠD Ptuj', 'Ekipe', 'Skupina B', [], null, null, {
    miza2: 12, priimek1: 'NTK Savinja', priimek2: 'ŠD Ptuj', dobljene1: 2, dobljene2: 1,
    igre: [igra(11, 'A-X', 'Krajnc', 'Golob', [[11, 9], [6, 11]], [7, 5], 1), igra(12, 'B-Y', 'Turk', 'Bezjak', [[8, 11], [9, 11]], [3, 6], 2)],
  }),
  tekma(13, 'Nika Furlan', 'Lana Hočevar', 'Članice', 'Skupina B', [], [4, 2], 2),
  tekma(14, 'Luka Kokalj / Jan Logar', 'Tine Rebec / Vid Fras', 'Dvojice', 'Četrtfinale', [[11, 6], [9, 11]], [10, 10], 1),
  tekma(16, 'Leon Majcen', 'Oskar Rems', 'Kadeti', 'Skupina 3', [], null, null, { igraSe: false, minutOdKlica: 1 }),
  tekma(17, 'Gal Vrečko', 'Urban Zorko', 'Člani', 'Skupina 4', [[6, 11], [11, 4]], [2, 5], 1),
  tekma(19, 'Matej Hren', 'Rok Ferk', 'Mladinci', 'Osmina finala', [[11, 9], [11, 13]], [7, 3], 2),
  tekma(20, 'David Ribič', 'Jaka Lah', 'Kadeti', 'Skupina 2', [[5, 11]], [10, 8], 1),
]
/* Odgovor novega klica GET /turnirji/{id}/dvorana */
let dvorana = { steviloMiz: 20, izklopljeneMize: [10], zasedeneDrugje: [] }

/* ---------- čiste funkcije (v aplikaciji: pomozno/zdajNaMizah.ts) ---------- */
const MEJA_POKLICANE_MIN = 5
function vrsta(t) {
  if (t.dobljene1 !== null) return t.igraSe ? 'EKIPNO' : poklicanaAliBrez(t)
  if (!t.igraSe) return poklicanaAliBrez(t)
  return t.tocke ? 'TOCKE' : 'NIZI'
}
function poklicanaAliBrez(t) {
  return t.minutOdKlica !== null && t.minutOdKlica < MEJA_POKLICANE_MIN ? 'POKLICANA' : 'BREZ_IZIDA'
}
const dobljeni = (nizi) => nizi.reduce((d, n) => (n.tocke1 > n.tocke2 ? [d[0] + 1, d[1]] : [d[0], d[1] + 1]), [0, 0])
const sklon = (n, ena, dve, tri, vec) => ({ 1: ena, 2: dve, 3: tri, 4: tri })[n % 100] ?? vec
const naMizi = (t, st) => t.miza === st || t.miza2 === st
const prvaMiza = (t) => t.miza ?? t.miza2
const poMizah = () => [...tekme].sort((a, b) => prvaMiza(a) - prvaMiza(b))
function povzetek() {
  const p = tekme.filter((t) => vrsta(t) === 'POKLICANA').length
  const n = tekme.length - p
  const deli = []
  if (n) deli.push(`${n} ${sklon(n, 'tekma', 'tekmi', 'tekme', 'tekem')} v igri`)
  if (p) deli.push(`${p} ${sklon(p, 'poklicana', 'poklicani', 'poklicane', 'poklicanih')}`)
  return deli.join(', ')
}
const zaIskanje = (v) => v.toLocaleLowerCase('sl').normalize('NFD').replace(/\p{Diacritic}/gu, '')
const besedilo = (t) => [t.ime1, t.ime2, ...(t.igre ?? []).flatMap((i) => [i.ime1, i.ime2])].join(' ')
const ustreza = (t, iskano) => {
  const b = zaIskanje(besedilo(t))
  return zaIskanje(iskano).split(/\s+/).filter(Boolean).every((x) => b.includes(x))
}
const mizaBesedilo = (t) => (t.miza2 ? `Mizi ${t.miza} in ${t.miza2}` : `Miza ${prvaMiza(t)}`)
function odgovor(iskano) {
  if (!iskano.trim()) return ''
  const z = poMizah().filter((t) => ustreza(t, iskano))
  if (z.length === 0) return 'Tega igralca zdaj ni na nobeni mizi.'
  if (z.length > 3) return `${z.length} ${sklon(z.length, 'zadetek', 'zadetka', 'zadetki', 'zadetkov')}`
  return z.map((t) => `${t.ime1} – ${t.ime2}: ${mizaBesedilo(t).toLowerCase()}`).join(', ')
}
function opis(t) {
  const v = vrsta(t)
  const [a, b] = t.dobljene1 !== null ? [t.dobljene1, t.dobljene2] : dobljeni(t.nizi)
  const izid = v === 'POKLICANA' ? 'poklicana' : v === 'BREZ_IZIDA' ? 'brez izida v živo'
    : v === 'EKIPNO' ? `dobljene tekme ${a} proti ${b}`
      : `nizi ${a} proti ${b}` + (t.tocke ? `, točke ${t.tocke.tocke1} proti ${t.tocke.tocke2}` : '')
  return `${mizaBesedilo(t)}, ${t.ime1} proti ${t.ime2}, ${izid}`
}

/* ---------- izris ---------- */
const e = (v) => String(v ?? '').replace(/[&<>"]/g, (z) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[z])
const ikona = (d, m = 20, s = 2.5) => `<svg width="${m}" height="${m}" viewBox="0 0 ${m} ${m}" fill="none" stroke="currentColor" stroke-width="${s}" aria-hidden="true"><path d="${d}"></path></svg>`
const stanje = { odprt: false, iskanje: '', idTekme: null }
const koren = document.getElementById('zdaj-na-mizah')
const $ = (izbirnik) => koren.querySelector(izbirnik)

/* »Kokalj/Logar«: na mizi se sme prelomiti samo za poševnico. */
const prelom = (v) => e(v.replace(/\s*\/\s*/g, '/')).replace('/', '/<wbr>')

function mizaHtml(st) {
  const t = tekme.find((x) => naMizi(x, st))
  const zatemnjeno = stanje.iskanje.trim() && !(t && ustreza(t, stanje.iskanje)) ? ' dvorana__mesto--zatemnjeno' : ''
  if (!t) {
    const [razred, napis] = dvorana.izklopljeneMize.includes(st) ? [' dvorana__prazno--izklopljena', 'ni v uporabi']
      : dvorana.zasedeneDrugje.includes(st) ? [' dvorana__prazno--drugje', 'drug turnir'] : ['', 'prosta']
    return `<li class="dvorana__mesto${zatemnjeno}"><div class="dvorana__prazno${razred}"><span class="dvorana__glava"><span class="dvorana__stevilka">${st}</span><span class="dvorana__opomba">${napis}</span></span><span class="dvorana__obris"></span></div></li>`
  }
  const v = vrsta(t)
  const i = t.igre?.find((x) => x.miza === st)
  const [a, b] = v === 'EKIPNO' ? [t.dobljene1, t.dobljene2] : dobljeni(t.nizi)
  const tocke = i ? i.tocke : t.tocke
  const napis = { POKLICANA: 'na mizo!', BREZ_IZIDA: 'brez izida', EKIPNO: `ekipno ${a} : ${b}` }[v] ?? `nizi ${a} : ${b}`
  const razredi = (v === 'POKLICANA' ? ' dvorana__gumb--poklicana' : '') + (tocke ? '' : ' dvorana__gumb--brez-tock')
  return `<li class="dvorana__mesto${zatemnjeno}"><button type="button" class="dvorana__gumb${razredi}" data-tekma="${t.idTekme}" data-miza="${st}" aria-label="${e(opis(t))}"><span class="dvorana__glava"><span class="dvorana__stevilka">${st}</span><span class="dvorana__opomba">${napis}</span></span><span class="dvorana__miza"><span class="dvorana__igralec">${prelom(i ? i.ime1 : t.priimek1)}</span><span class="dvorana__igralec">${prelom(i ? i.ime2 : t.priimek2)}</span>${tocke ? `<span class="dvorana__tocke">${tocke.tocke1}</span><span class="dvorana__tocke">${tocke.tocke2}</span>` : ''}</span></button></li>`
}

function stranHtml(t, s, v) {
  const [ime, pri] = s === 1 ? [t.ime1, t.priimek1] : [t.ime2, t.priimek2]
  const par = ime.includes(' / ')
  const osebno = !par && t.dobljene1 === null && ime.endsWith(' ' + pri) ? ime.slice(0, -pri.length - 1) : ''
  const d = v === 'EKIPNO' ? [t.dobljene1, t.dobljene2] : dobljeni(t.nizi)
  const [oznaka, stevilo] = v === 'TOCKE' ? ['točke', s === 1 ? t.tocke.tocke1 : t.tocke.tocke2]
    : [v === 'EKIPNO' ? 'dobljene tekme' : 'dobljeni nizi', d[s - 1]]
  const izid = v === 'POKLICANA' || v === 'BREZ_IZIDA' ? '' : `<div class="velika-miza__izid"><span>${oznaka}</span><span class="velika-miza__stevilo">${stevilo}</span><span class="velika-miza__servis${t.servis === s ? ' velika-miza__servis--ja' : ''}">${t.servis === s ? 'servira' : ''}</span></div>`
  return `<div class="velika-miza__stran"><div class="velika-miza__igralec">${osebno ? `<span class="velika-miza__ime">${e(osebno)}</span>` : ''}<span class="velika-miza__priimek${par || pri.length > 11 ? ' velika-miza__priimek--dolg' : ''}">${e(pri.replace(/\s*\/\s*/g, ' / '))}</span></div>${izid}</div>`
}

function listekHtml(t, v) {
  const del = (oznaka, vrednost) => `<div class="velika-miza__povzetek"><span class="velika-miza__oznaka">${oznaka}</span><span class="velika-miza__nizi">${vrednost}</span></div>`
  if (v === 'EKIPNO') {
    const igre = t.igre ?? []
    if (igre.length === 0) return `<div class="velika-miza__listek"><span class="velika-miza__opomba">Zdaj se ne igra nobena tekma srečanja.</span></div>`
    return `<div class="velika-miza__listek velika-miza__listek--igre"><ul class="velika-miza__igre">${igre.map((i) => { const [a, b] = dobljeni(i.nizi); return `<li><span class="velika-miza__oznaka">Miza ${i.miza}</span><strong>${e(i.ime1)} – ${e(i.ime2)}</strong><span>nizi ${a} : ${b}${i.tocke ? `, točke ${i.tocke.tocke1} : ${i.tocke.tocke2}` : ''}</span></li>` }).join('')}</ul></div>`
  }
  if (v === 'POKLICANA' || v === 'BREZ_IZIDA') {
    const min = t.minutOdKlica
    const klic = min === null ? '' : min === 0 ? del('Poklicana', 'pravkar') : del('Poklicana pred', `${min} min`)
    return `<div class="velika-miza__listek">${klic}<span class="velika-miza__opomba">${v === 'POKLICANA' ? 'Izida v živo še ni.' : 'Ni izida v živo.'}</span></div>`
  }
  const [a, b] = dobljeni(t.nizi)
  const krepko = (x, y) => (x > y ? `<b>${x}</b>` : `<span>${x}</span>`)
  return `<div class="velika-miza__listek">${v === 'TOCKE' ? del('Nizi', `${a} : ${b}`) : ''}${t.nizi.length ? `<ol class="velika-miza__potek">${t.nizi.map((n, i) => `<li><span class="velika-miza__oznaka">${i + 1}. niz</span><span class="velika-miza__niz">${krepko(n.tocke1, n.tocke2)}<span>:</span>${krepko(n.tocke2, n.tocke1)}</span></li>`).join('')}</ol>` : '<span class="velika-miza__opomba">Igra se prvi niz.</span>'}</div>`
}

const teloHtml = (t) => stranHtml(t, 1, vrsta(t)) + listekHtml(t, vrsta(t)) + stranHtml(t, 2, vrsta(t))
const razredVelike = (t) => 'velika-miza' + (vrsta(t) === 'POKLICANA' ? ' velika-miza--poklicana' : '') + (['POKLICANA', 'BREZ_IZIDA'].includes(vrsta(t)) ? ' velika-miza--brez-izida' : '')
const naslovHtml = (t) => `<span class="velika-miza__stevilka">${mizaBesedilo(t)}</span><a class="velika-miza__del" href="#dogodek">${e(t.kategorija)}, ${e(t.del)}</a>`

function izrisi() {
  koren.className = 'zdaj-na-mizah' + (stanje.odprt ? ' zdaj-na-mizah--odprt' : '')
  koren.innerHTML = `<h2 class="zdaj-na-mizah__naslov"><button type="button" class="zdaj-na-mizah__preklop" aria-expanded="${stanje.odprt}" aria-controls="zdaj-na-mizah-vsebina"><span class="zdaj-na-mizah__napis"><span class="zdaj-na-mizah__ime">Zdaj na mizah</span><span class="zdaj-na-mizah__povzetek">${povzetek()}</span></span><svg class="zdaj-na-mizah__puscica" width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="m6 10 8 8 8-8"></path></svg></button></h2>
${stanje.odprt ? `<div id="zdaj-na-mizah-vsebina"><div class="zdaj-na-mizah__iskanje"><label class="zdaj-na-mizah__polje"><svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="9.5" cy="9.5" r="6"></circle><path d="m14 14 5 5"></path></svg><input type="search" aria-label="Poišči igralca" placeholder="Kje igra …?" value="${e(stanje.iskanje)}"></label><p class="zdaj-na-mizah__zadetek" role="status">${e(odgovor(stanje.iskanje))}</p></div><div class="dvorana"><ul class="dvorana__mize"></ul></div></div>` : ''}`
  if (stanje.odprt) osveziMize()
}

function osveziMize() {
  const seznam = $('.dvorana__mize')
  const vFokusu = document.activeElement?.dataset?.miza
  const najvec = dvorana.steviloMiz ?? 0
  const st = najvec ? Array.from({ length: najvec }, (_, i) => i + 1) : [...new Set(tekme.flatMap((t) => [t.miza, t.miza2]).filter(Boolean))].sort((a, b) => a - b)
  seznam.innerHTML = st.map(mizaHtml).join('')
  if (vFokusu) $(`[data-miza="${vFokusu}"]`)?.focus({ preventScroll: true })
}

/* ---------- povečana miza ---------- */
const visinaGlave = () => parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
const mirno = () => matchMedia('(prefers-reduced-motion: reduce)').matches
/* Lega mize v okvirju dvorane; na telefonu je miza cel gumb. */
function izrez(gumb) {
  const miza = matchMedia('(max-width: 640px)').matches ? gumb : gumb.querySelector('.dvorana__miza')
  const o = $('.velika-miza').getBoundingClientRect()
  const m = miza.getBoundingClientRect()
  return `inset(${m.top - o.top}px ${o.right - m.right}px ${o.bottom - m.bottom}px ${m.left - o.left}px round 4px)`
}
const CEL = 'inset(0px 0px 0px 0px round 0px)'
/* Ekipno srečanje ima dve mizi: vrni se na tisto, ki jo je gledalec odprl. */
const gumbTekme = () => $(`[data-tekma="${stanje.idTekme}"][data-miza="${stanje.izMize}"]`) ?? $(`[data-tekma="${stanje.idTekme}"]`)

function odpri(id, brezGibanja) {
  const t = tekme.find((x) => x.idTekme === id)
  stanje.idTekme = id
  const okvir = $('.dvorana')
  const nova = !$('.velika-miza')
  if (nova) {
    okvir.classList.add('dvorana--odprta')
    okvir.insertAdjacentHTML('beforeend', `<div role="group"><div class="velika-miza__glava"><div class="velika-miza__naslov"></div><div class="velika-miza__gumbi"><button type="button" class="velika-miza__gumb" data-premik="-1" aria-label="Prejšnja miza">${ikona('M12.5 4 6.5 10l6 6')}</button><button type="button" class="velika-miza__gumb" data-premik="1" aria-label="Naslednja miza">${ikona('m7.5 4 6 6-6 6')}</button><button type="button" class="velika-miza__gumb velika-miza__gumb--zapri" aria-label="Nazaj na vse mize">${ikona('M4 4l12 12M16 4 4 16')}<span class="velika-miza__gumb-napis">Vse mize</span></button></div></div><div class="velika-miza__telo"></div></div>`)
  }
  osveziVeliko()
  if (nova && !brezGibanja) {
    if (!mirno()) $('.velika-miza').animate([{ clipPath: izrez(gumbTekme()) }, { clipPath: CEL }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' })
    $('.velika-miza__gumb--zapri').focus({ preventScroll: true })
    /* Kdor je tapnil spodnjo mizo, bi sicer ostal pod gumbi povečane mize. */
    if (okvir.getBoundingClientRect().top < visinaGlave()) okvir.scrollIntoView({ block: 'start', behavior: mirno() ? 'auto' : 'smooth' })
  }
  return t
}
/* Izid se samo zamenja: brez utripanja in poskakovanja. */
function osveziVeliko(naslov = true) {
  const t = tekme.find((x) => x.idTekme === stanje.idTekme)
  const v = okvirVelike()
  if (!t) return zapri('Tekma je končana.')
  v.className = razredVelike(t)
  v.setAttribute('aria-label', opis(t))
  if (naslov) v.querySelector('.velika-miza__naslov').innerHTML = naslovHtml(t)
  v.querySelector('.velika-miza__telo').innerHTML = teloHtml(t)
}
const okvirVelike = () => $('.dvorana > div')

function zapri(sporocilo) {
  const okvir = $('.dvorana')
  const velika = okvirVelike()
  const gumb = gumbTekme()
  const konec = () => {
    velika.remove()
    okvir.classList.remove('dvorana--odprta', 'dvorana--zapira')
    stanje.idTekme = null
    ;(gumb ?? $('.zdaj-na-mizah__polje input')).focus({ preventScroll: true })
    if (sporocilo) $('.zdaj-na-mizah__zadetek').textContent = sporocilo
  }
  if (!gumb || mirno()) return konec()
  okvir.classList.add('dvorana--zapira')
  velika.animate([{ clipPath: CEL }, { clipPath: izrez(gumb) }], { duration: 240, easing: 'ease-in', fill: 'forwards' }).onfinish = konec
}
function premakni(za) {
  const vse = poMizah()
  const i = vse.findIndex((t) => t.idTekme === stanje.idTekme)
  odpri(vse[(i + za + vse.length) % vse.length].idTekme)
}

/* ---------- dogodki ---------- */
koren.addEventListener('click', (d) => {
  const g = d.target.closest('button, a')
  if (!g) return
  if (g.matches('.zdaj-na-mizah__preklop')) {
    Object.assign(stanje, { odprt: !stanje.odprt, iskanje: '', idTekme: null })
    izrisi()
    $('.zdaj-na-mizah__preklop').focus({ preventScroll: true })
    if (stanje.odprt) koren.scrollIntoView({ block: 'start', behavior: mirno() ? 'auto' : 'smooth' })
  } else if (g.matches('.dvorana__gumb')) {
    stanje.izMize = g.dataset.miza
    odpri(Number(g.dataset.tekma))
  }
  else if (g.matches('[data-premik]')) premakni(Number(g.dataset.premik))
  else if (g.matches('.velika-miza__gumb--zapri')) zapri()
  else d.preventDefault()
})
koren.addEventListener('keydown', (d) => {
  if (!d.target.closest('.velika-miza')) return
  if (d.key === 'Escape') zapri()
  if (d.key === 'ArrowLeft') premakni(-1)
  if (d.key === 'ArrowRight') premakni(1)
})
koren.addEventListener('input', (d) => {
  stanje.iskanje = d.target.value
  if (stanje.idTekme !== null) {
    okvirVelike().remove()
    $('.dvorana').classList.remove('dvorana--odprta')
    stanje.idTekme = null
  }
  $('.zdaj-na-mizah__zadetek').textContent = odgovor(stanje.iskanje)
  osveziMize()
})

/* V aplikaciji --visina-glave nastavi Postavitev. */
document.documentElement.style.setProperty('--visina-glave', `${document.querySelector('header').offsetHeight + 8}px`)

/* ---------- mirujoča stanja in hlinjen prenos ---------- */
const mizaSt = (st) => () => { stanje.odprt = true; izrisi(); odpri(tekme.find((t) => naMizi(t, st)).idTekme, true) }
const STANJA = {
  zaprto: () => izrisi(),
  odprto: () => { stanje.odprt = true; izrisi() },
  iskanje: () => { stanje.odprt = true; stanje.iskanje = 'krajnc'; izrisi() },
  'stanja-miz': () => {
    dvorana = { ...dvorana, zasedeneDrugje: [15, 18] }
    Object.assign(tekme.find((t) => t.miza === 6), { igraSe: false, tocke: null, nizi: [], servis: null, minutOdKlica: 18 })
    stanje.odprt = true; izrisi()
  },
  tocke: mizaSt(1),
  nizi: mizaSt(9),
  dvojice: mizaSt(14),
  ekipno: mizaSt(11),
  poklicana: mizaSt(16),
  'brez-izida': () => { Object.assign(tekme.find((t) => t.miza === 6), { igraSe: false, tocke: null, nizi: [], servis: null, minutOdKlica: 18 }); mizaSt(6)() },
  skrajnosti: () => {
    Object.assign(tekme.find((t) => t.miza === 5), { ime1: 'Anastazija Kastelic-Novak', priimek1: 'Kastelic-Novak', ime2: 'Aleksander Podgoršek', priimek2: 'Podgoršek', tocke: niz(12, 13) })
    mizaSt(5)()
  },
}
const kljuc = new URLSearchParams(location.search).get('stanje')
if (kljuc) STANJA[kljuc]()
else {
  izrisi()
  let korak = 0
  setInterval(() => {
    const zive = tekme.filter((t) => t.tocke && t.tocke.tocke1 < 10 && t.tocke.tocke2 < 10)
    if (!zive.length) return
    const t = zive[(korak * 5 + 3) % zive.length]
    t.tocke[korak++ % 3 ? 'tocke1' : 'tocke2']++
    const vsota = t.tocke.tocke1 + t.tocke.tocke2
    if (vsota % 2 === 0) t.servis = t.servis === 1 ? 2 : 1
    if (!stanje.odprt) return
    if (stanje.idTekme !== null) osveziVeliko(false)
    osveziMize()
  }, 2500)
}
