export type Prize = 'first' | 'near1' | 'second' | 'third' | 'fourth' | 'fifth' | 'front3' | 'back3' | 'back2'
export interface Draw {
  /** Real draw date, YYYY-MM-DD, CE year */
  date: string
  dateThai: string
  /** Baht per ticket. null before 1 September 2015 */
  prizes: Record<Prize, number> | null
  /** Always strings. front3 is empty before 1 September 2015 */
  numbers: Record<Prize, string[]>
  source: string | null
}
export interface DrawSummary { date: string; first: string; front3: string[]; back3: string[]; back2: string }
export interface Win { prize: Prize; name: string; number: string; amount: number | null }
export interface CheckResult { ticket: string; date: string; won: boolean; wins: Win[]; total: number | null }
export const BASE: string
export const PRIZES: Record<Prize, number>
export const PRIZE_NAMES: Record<Prize, string>
export function getLatest(base?: string): Promise<Draw>
export function getDraw(date: string, base?: string): Promise<Draw>
export function listDraws(base?: string): Promise<DrawSummary[]>
export function checkTicket(ticket: string, draw: Draw): CheckResult
