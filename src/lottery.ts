// Works in browsers, Node 20+, Deno, Bun and Workers.
export type Prize = 'first' | 'near1' | 'second' | 'third' | 'fourth' | 'fifth' | 'front3' | 'back3' | 'back2'

export interface Draw {
  /** Real draw date, YYYY-MM-DD, CE year */
  date: string
  dateThai: string
  /** Baht per ticket. null before 1 September 2015 */
  prizes: Record<Prize, number> | null
  /** Always strings. front3 is empty before 1 September 2015 */
  numbers: Record<Prize, string[]>
  /** The official result sheet (PDF) */
  source: string | null
}
export interface DrawSummary { date: string; first: string; front3: string[]; back3: string[]; back2: string }
export interface Win { prize: Prize; name: string; number: string; amount: number | null }
export interface CheckResult { ticket: string; date: string; won: boolean; wins: Win[]; total: number | null }

export const BASE = 'https://nuttakulsv.github.io/thai-lottery-api/api'

// Baht per ticket since the draw of 1 September 2015.
export const PRIZES: Record<Prize, number> = {
  first: 6_000_000, near1: 100_000, second: 200_000, third: 80_000,
  fourth: 40_000, fifth: 20_000, front3: 4_000, back3: 4_000, back2: 2_000,
}

export const PRIZE_NAMES: Record<Prize, string> = {
  first: 'รางวัลที่ 1', near1: 'รางวัลข้างเคียงรางวัลที่ 1', second: 'รางวัลที่ 2',
  third: 'รางวัลที่ 3', fourth: 'รางวัลที่ 4', fifth: 'รางวัลที่ 5',
  front3: 'เลขหน้า 3 ตัว', back3: 'เลขท้าย 3 ตัว', back2: 'เลขท้าย 2 ตัว',
}

async function get<T>(path: string, base: string): Promise<T> {
  const res = await fetch(`${base}/${path}`)
  if (res.status === 404) throw new Error(`No such draw: ${path}`)
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${path}`)
  return await res.json() as T
}

export const getLatest = (base = BASE): Promise<Draw> => get('latest.json', base)
export const listDraws = (base = BASE): Promise<DrawSummary[]> => get('draws.json', base)
export async function getDraw(date: string, base = BASE): Promise<Draw> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new TypeError('date must be YYYY-MM-DD (CE year)')
  return get(`draws/${date}.json`, base)
}

const thaiDigits = '๐๑๒๓๔๕๖๗๘๙'

/**
 * Check one six-digit ticket against a draw. A ticket can win several prizes at once.
 * Pass the ticket as a string: 012345 as a number has already lost its zero.
 */
export function checkTicket(ticket: string, draw: Pick<Draw, 'date' | 'prizes' | 'numbers'>): CheckResult {
  if (typeof ticket !== 'string') throw new TypeError('ticket must be a string, so leading zeros survive')
  const n = ticket.replace(/[๐-๙]/g, d => String(thaiDigits.indexOf(d))).replace(/[\s-]/g, '')
  if (!/^\d{6}$/.test(n)) throw new TypeError('ticket must have exactly 6 digits')

  const part: Partial<Record<Prize, string>> = { front3: n.slice(0, 3), back3: n.slice(3), back2: n.slice(4) }
  const wins: Win[] = []
  for (const prize of Object.keys(PRIZES) as Prize[]) {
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
    total: draw.prizes ? wins.reduce((sum, w) => sum + (w.amount ?? 0), 0) : null,
  }
}
