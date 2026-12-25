// Works in browsers, Node 20+, Deno, Bun and Workers.
export const BASE = 'https://nuttakulsv.github.io/thai-lottery-api/api'

// Baht per ticket since the draw of 1 September 2015.
export const PRIZES = {
  first: 6_000_000, near1: 100_000, second: 200_000, third: 80_000,
  fourth: 40_000, fifth: 20_000, front3: 4_000, back3: 4_000, back2: 2_000,
}

export const PRIZE_NAMES = {
  first: 'รางวัลที่ 1', near1: 'รางวัลข้างเคียงรางวัลที่ 1', second: 'รางวัลที่ 2',
  third: 'รางวัลที่ 3', fourth: 'รางวัลที่ 4', fifth: 'รางวัลที่ 5',
  front3: 'เลขหน้า 3 ตัว', back3: 'เลขท้าย 3 ตัว', back2: 'เลขท้าย 2 ตัว',
}

async function get(path, base) {
  const res = await fetch(`${base}/${path}`)
  if (res.status === 404) throw new Error(`No such draw: ${path}`)
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${path}`)
  return res.json()
}

export const getLatest = (base = BASE) => get('latest.json', base)
export const listDraws = (base = BASE) => get('draws.json', base)
export async function getDraw(date, base = BASE) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new TypeError('date must be YYYY-MM-DD (CE year)')
  return get(`draws/${date}.json`, base)
}

const thaiDigits = '๐๑๒๓๔๕๖๗๘๙'

/**
 * Check one six-digit ticket against a draw. A ticket can win several prizes at once.
 * Pass the ticket as a string: 012345 as a number has already lost its zero.
 */
export function checkTicket(ticket, draw) {
  if (typeof ticket !== 'string') throw new TypeError('ticket must be a string, so leading zeros survive')
  const n = ticket.replace(/[๐-๙]/g, d => thaiDigits.indexOf(d)).replace(/[\s-]/g, '')
  if (!/^\d{6}$/.test(n)) throw new TypeError('ticket must have exactly 6 digits')

  const part = { front3: n.slice(0, 3), back3: n.slice(3), back2: n.slice(4) }
  const wins = []
  for (const prize of Object.keys(PRIZES)) {
    const number = part[prize] ?? n
    // The same three digits can be drawn twice, and then they pay twice.
    for (const drawn of draw.numbers[prize]) {
      if (drawn === number) wins.push({ prize, name: PRIZE_NAMES[prize], number, amount: draw.prizes?.[prize] ?? null })
    }
  }
  return {
    ticket: n,
    date: draw.date,
    won: wins.length > 0,
    wins,
    total: draw.prizes ? wins.reduce((sum, w) => sum + w.amount, 0) : null,
  }
}
