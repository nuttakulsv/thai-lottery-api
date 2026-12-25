// Turns a raw answer from the Government Lottery Office into a draw, or says why it must not be published.
import { PRIZES } from '../site/lottery.js'

const NEW_RULES = '2015-09-01' // two front-3 and two back-3 numbers instead of four back-3
const FIELDS = { first: 'first', near1: 'near1', second: 'second', third: 'third', fourth: 'fourth', fifth: 'fifth', front3: 'last3f', back3: 'last3b', back2: 'last2' }
const DIGITS = { front3: 3, back3: 3, back2: 2 }

const months = 'มกราคม กุมภาพันธ์ มีนาคม เมษายน พฤษภาคม มิถุนายน กรกฎาคม สิงหาคม กันยายน ตุลาคม พฤศจิกายน ธันวาคม'.split(' ')
export function thaiDate(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${months[m - 1]} ${y + 543}`
}

const counts = date => ({
  first: 1, near1: 2, second: 5, third: 10, fourth: 50, fifth: 100, back2: 1,
  ...(date >= NEW_RULES ? { front3: 2, back3: 2 } : { front3: 0, back3: 4 }),
})

// The link ends up in our page, so only the office's own https addresses pass.
function sheetUrl(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && /(^|\.)glo\.or\.th$/.test(url.hostname) ? url.href : null
  } catch { return null }
}

// Every draw since 2010 fell on one of these days.
const USUAL_DAYS = [1, 2, 15, 16, 17, 30, 31]

export function parseDraw(raw, date) {
  const numbers = {}
  for (const [name, field] of Object.entries(FIELDS)) {
    numbers[name] = (raw.data?.[field]?.number ?? []).map(n => String(n.value ?? '').trim()).filter(Boolean).sort()
  }
  return {
    date,
    dateThai: thaiDate(date),
    prizes: date >= NEW_RULES ? { ...PRIZES } : null,
    numbers,
    source: sheetUrl(raw.pdf_url),
  }
}

/** Results are announced from about 14:30 Bangkok time. Anything earlier is not a result. */
export function tooEarly(date, now = Date.now()) {
  return now < Date.parse(`${date}T14:30:00+07:00`)
}

/** Returns a list of problems. Empty means the draw is complete and believable. */
export function problems(draw, rawDate = draw.date) {
  const out = []
  const { numbers } = draw
  if (rawDate !== draw.date) out.push(`asked for ${draw.date}, got ${rawDate}`)
  for (const [name, want] of Object.entries(counts(draw.date))) {
    const got = numbers[name]
    if (got.length !== want) out.push(`${name}: ${got.length} of ${want} numbers`)
    const bad = got.filter(n => !new RegExp(`^\\d{${DIGITS[name] ?? 6}}$`).test(n))
    if (bad.length) out.push(`${name}: malformed ${bad.slice(0, 3).join(', ')}`)
  }
  if (out.length) return out

  const near = [999_999, 1].map(step => String((Number(numbers.first[0]) + step) % 1_000_000).padStart(6, '0')).sort()
  if (near.join() !== numbers.near1.join()) out.push(`near1 ${numbers.near1} does not surround ${numbers.first[0]}`)

  // The office uploads rehearsal data such as 700001, 700002, 700003 to the same API.
  for (const name of ['third', 'fourth', 'fifth']) {
    const list = numbers[name].map(Number)
    const runs = list.filter((n, i) => i && n - list[i - 1] <= 1).length
    if (runs > list.length / 4) out.push(`${name}: consecutive numbers, looks like test data`)
  }
  if (!draw.source && !USUAL_DAYS.includes(Number(draw.date.slice(8)))) out.push('unusual day and no official result sheet')
  return out
}
