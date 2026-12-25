import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { parseDraw, problems, thaiDate, tooEarly, type RawDraw } from '../scripts/draw.ts'
import { checkTicket, type Draw, type DrawSummary, type Prize } from '../src/lottery.ts'

const api = new URL('../site/api/', import.meta.url)
const read = <T = Draw>(path: string): T => JSON.parse(readFileSync(new URL(path, api), 'utf8'))
const dates = readdirSync(new URL('draws/', api)).map(f => f.slice(0, 10)).sort()
const none: Record<Prize, string[]> = { first: [], near1: [], second: [], third: [], fourth: [], fifth: [], front3: [], back3: [], back2: [] }
const prizes = { first: 0, near1: 0, second: 0, third: 0, fourth: 0, fifth: 0, front3: 4000, back3: 4000, back2: 2000 }

test('every published draw is complete and believable', () => {
  assert.ok(dates.length >= 400)
  for (const date of dates) {
    const draw = read(`draws/${date}.json`)
    assert.equal(draw.date, date)
    assert.deepEqual(problems(draw), [], date)
  }
})

test('latest.json and draws.json agree with the draw files', () => {
  const list = read<DrawSummary[]>('draws.json')
  assert.deepEqual(list.map(d => d.date).reverse(), dates)
  assert.deepEqual(read('latest.json'), read(`draws/${dates.at(-1)!}.json`))
  for (const d of list) {
    const n = read(`draws/${d.date}.json`).numbers
    assert.deepEqual([d.first, d.front3, d.back3, d.back2], [n.first[0], n.front3, n.back3, n.back2[0]])
  }
})

test('no month goes missing, apart from the 2020 lockdown (the 1 April draw was held on 16 May)', () => {
  const have = new Set(dates.map(d => d.slice(0, 7)))
  const [y0, m0] = dates[0].split('-').map(Number)
  const [y1, m1] = dates.at(-1)!.split('-').map(Number)
  for (let i = y0 * 12 + m0 - 1; i <= y1 * 12 + m1 - 1; i++) {
    const month = `${Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}`
    if (month !== '2020-05') assert.ok(have.has(month), month)
  }
})

test('one ticket can win front 3, back 3 and back 2 together', () => {
  const draw = { date: '2026-01-02', prizes, numbers: { ...none, front3: ['012'], back3: ['345'], back2: ['45'] } }
  const r = checkTicket('012345', draw)
  assert.equal(r.total, 10_000)
  assert.deepEqual(r.wins.map(w => w.prize), ['front3', 'back3', 'back2'])
})

test('the same three digits drawn twice pay twice', () => {
  const draw = { date: '2026-01-02', prizes, numbers: { ...none, back3: ['345', '345'] } }
  assert.equal(checkTicket('999345', draw).total, 8_000)
})

test('ticket input: Thai digits and spaces are fine, numbers and short input are not', () => {
  const draw = { date: '2026-01-02', prizes, numbers: { ...none, back2: ['45'] } }
  assert.equal(checkTicket('๐๑๒ ๓๔๕', draw).ticket, '012345')
  // @ts-expect-error: a number is a mistake TypeScript catches too
  assert.throws(() => checkTicket(12345, draw), /string/)
  assert.throws(() => checkTicket('12345', draw), /6 digits/)
})

test('before September 2015: four back-3 numbers, and no invented prize money', () => {
  const draw = read('draws/2015-08-16.json')
  assert.equal(draw.numbers.back3.length, 4)
  assert.equal(draw.numbers.front3.length, 0)
  const r = checkTicket(draw.numbers.first[0], draw)
  assert.equal(r.won, true)
  assert.equal(r.total, null)
})

// Builds a raw answer in the shape of the upstream API.
function raw(change: Record<string, string[]> = {}): RawDraw {
  const pad = (n: number) => String(n).padStart(6, '0')
  const spread = (count: number, seed: number) => Array.from({ length: count }, (_, i) => pad((seed + i * 7919) % 1_000_000))
  const numbers = {
    first: ['000000'], near1: ['999999', '000001'], second: spread(5, 11), third: spread(10, 101),
    fourth: spread(50, 1009), fifth: spread(100, 10007), last3f: ['012', '900'], last3b: ['345', '001'], last2: ['07'], ...change,
  }
  return { date: '2026-01-02', pdf_url: null, data: Object.fromEntries(Object.entries(numbers).map(([k, v]) => [k, { price: '1', number: v.map(value => ({ value })) }])) }
}
const check = (r: RawDraw) => problems(parseDraw(r, '2026-01-02'), r.date)

test('accepts a good answer, including first prize 000000 whose neighbours wrap around', () => {
  assert.deepEqual(check(raw()), [])
})

test('refuses partial results, wrong dates and wrong neighbours', () => {
  assert.match(check(raw({ fifth: [] })).join(), /fifth: 0 of 100/)
  assert.match(check({ ...raw(), date: '2025-12-30' }).join(), /asked for/)
  assert.match(check(raw({ near1: ['000001', '000002'] })).join(), /surround/)
})

test('refuses the rehearsal data the office publishes on its real API', () => {
  // Seen on 25 December 2026: back 2 was "199", and fourth prize ran 700001, 700002, 700003 …
  assert.match(check(raw({ last2: ['199'] })).join(), /malformed 199/)
  const run = Array.from({ length: 50 }, (_, i) => String(700001 + i))
  assert.match(check(raw({ fourth: run })).join(), /test data/)
})

test('refuses an unusual day unless the official sheet exists, and foreign links', () => {
  const on = (date: string, pdf_url: string | null) => problems(parseDraw({ ...raw(), date, pdf_url }, date), date)
  assert.match(on('2026-12-25', null).join(), /unusual day/)
  assert.match(on('2026-12-25', 'javascript:alert(1)').join(), /unusual day/)
  assert.match(on('2026-12-25', 'https://glo.or.th.example.com/a.pdf').join(), /unusual day/)
  assert.deepEqual(on('2026-12-25', 'https://api.glo.or.th/a.pdf'), [])
  assert.deepEqual(on('2026-12-30', null), [])
})

test('nothing counts as a result before 14:30 in Bangkok', () => {
  assert.equal(tooEarly('2026-12-30', Date.parse('2026-12-30T07:29:00Z')), true)
  assert.equal(tooEarly('2026-12-30', Date.parse('2026-12-30T07:30:00Z')), false)
})

test('Thai dates use the Buddhist year', () => assert.equal(thaiDate('2026-12-17'), '17 ธันวาคม 2569'))
