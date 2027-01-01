/* Podatki o videih (videi.json). Oznako vpiše človek, napačna pa videa tiho ne bi
   pokazala — zato vpis preveri ta test in pove, kaj je narobe. */
import { describe, expect, it } from 'vitest'

import { naslovPredvajalnika, obsegVideov, OZNAKA_YOUTUBE, VIDEI, type Video } from './videi'

describe('videi.json', () => {
  it('ima uvod in dvanajst kratkih, po vrsti od 0 do 12', () => {
    expect(VIDEI.map((v) => v.stevilka)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    expect(new Set(VIDEI.map((v) => v.naslov)).size).toBe(13)
  })

  it('vsak video ima naslov, enovrstični opis in dolžino', () => {
    for (const v of VIDEI) {
      expect(v.naslov.trim(), `video ${v.stevilka}`).not.toBe('')
      expect(v.opis, `video ${v.stevilka}`).toMatch(/^[^\n]{20,95}\.$/)
      expect(v.dolzina, `video ${v.stevilka}`).toMatch(/^\d{1,2}:[0-5]\d$/)
    }
  })

  it('oznaka je prazna ali v obliki YouTuba, vsaka enkrat', () => {
    const vpisane = VIDEI.filter((v) => v.youtubeId !== '')
    for (const v of vpisane) {
      expect(
        OZNAKA_YOUTUBE.test(v.youtubeId),
        `Video ${v.stevilka} (${v.naslov}): »${v.youtubeId}« ni oznaka videa. Vpiši samo 11 znakov za »watch?v=« ali »youtu.be/«, brez naslova in presledkov.`,
      ).toBe(true)
      const enaki = vpisane.filter((x) => x.youtubeId === v.youtubeId).map((x) => x.stevilka)
      expect(enaki, `Videi ${enaki.join(' in ')} imajo isto oznako.`).toHaveLength(1)
    }
  })
})

const video = (dolzina: string): Video => ({ ...VIDEI[0], dolzina, youtubeId: 'AbCdEfGhI_0' })

describe('obseg razdelka', () => {
  it('sešteje dolžine in sklanja', () => {
    expect(obsegVideov(VIDEI)).toBe('13 videov · 39 minut')
    expect(obsegVideov([video('5:07')])).toBe('1 video · 5 minut')
    expect(obsegVideov([video('1:00'), video('0:50')])).toBe('2 videa · 2 minuti')
    expect(obsegVideov([video('0:20')])).toBe('1 video · 1 minuta')
  })
})

it('predvajalnik teče na domeni brez piškotkov', () => {
  expect(naslovPredvajalnika(video('5:07'))).toMatch(
    /^https:\/\/www\.youtube-nocookie\.com\/embed\/AbCdEfGhI_0\?/,
  )
})
