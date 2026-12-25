// node scripts/update.ts                        check every day since the latest draw
// node scripts/update.ts 2015-09-01 2015-09-16  fetch specific dates
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import type { Draw } from '../src/lottery.ts'
import { parseDraw, problems, tooEarly, type RawDraw } from './draw.ts'

const API = new URL('../site/api/', import.meta.url)
const DRAWS = new URL('draws/', API)
const message = (err: unknown) => err instanceof Error ? err.message : String(err)
const DAY = 86_400_000
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10)
const json = (data: unknown) => JSON.stringify(data, null, 1) + '\n'

async function fetchRaw(date: string, tries = 3): Promise<RawDraw | null> {
  const [year, month, day] = date.split('-')
  try {
    const res = await fetch('https://www.glo.or.th/api/checking/getLotteryResult', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ date: day, month, year }),
      signal: AbortSignal.timeout(20_000),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const body = await res.json() as { statusCode?: number; response?: { result?: RawDraw } | null }
    if (body.statusCode !== 200) throw new Error(`API status ${body.statusCode}`)
    return body.response?.result ?? null
  } catch (err) {
    if (tries <= 1) throw new Error(`${date}: ${message(err)}`)
    await new Promise(r => setTimeout(r, 2000))
    return fetchRaw(date, tries - 1)
  }
}

await mkdir(DRAWS, { recursive: true })
const saved = async () => (await readdir(DRAWS)).filter(f => f.endsWith('.json')).map(f => f.slice(0, 10)).sort()
const load = async (date: string): Promise<Draw> => JSON.parse(await readFile(new URL(`${date}.json`, DRAWS), 'utf8'))

let dates = process.argv.slice(2)
if (!dates.length) {
  // Ask about each day instead of guessing the 1st and 16th: draws move for holidays.
  // The latest draw is asked again, so a correction by the office reaches us too.
  const latest = (await saved()).at(-1)
  if (!latest) throw new Error('No draws yet. Pass the dates to fetch.')
  const today = Date.now() + 7 * 3_600_000 // Bangkok
  for (let t = Date.parse(latest); t <= today; t += DAY) dates.push(iso(t))
}

const known = new Map<string, string>() // numbers already published, to catch an old result served under a new date
for (const d of await saved()) known.set(JSON.stringify((await load(d)).numbers), d)

const queue = dates.filter(d => !tooEarly(d))
const failed: string[] = []
let changed = 0
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let date: string | undefined; (date = queue.shift());) {
    try {
      const raw = await fetchRaw(date)
      if (!raw) continue
      const draw = parseDraw(raw, date)
      const why = problems(draw, raw.date ?? 'no date')
      const twin = known.get(JSON.stringify(draw.numbers))
      if (twin && twin !== date) why.push(`same numbers as ${twin}`)
      if (why.length) { console.log(`skip ${date}: ${why.join('; ')}`); continue }
      const file = new URL(`${date}.json`, DRAWS)
      const next = json(draw)
      if (next !== await readFile(file, 'utf8').catch(() => '')) {
        await writeFile(file, next)
        changed++
        console.log(`save ${date}: ${draw.numbers.first[0]}`)
      }
    } catch (err) { failed.push(message(err)) }
  }
}))

const all = await Promise.all((await saved()).reverse().map(load))
if (!all.length) throw new Error('No valid draws, nothing written.')
await writeFile(new URL('latest.json', API), json(all[0]))
await writeFile(new URL('draws.json', API), '[\n' + all.map(({ date, numbers: n }) =>
  JSON.stringify({ date, first: n.first[0], front3: n.front3, back3: n.back3, back2: n.back2[0] })).join(',\n') + '\n]\n')

console.log(`${dates.length} dates asked, ${changed} changed, ${all.length} draws, latest ${all[0].date}`)
if (failed.length) { console.error(failed.join('\n')); process.exitCode = 1 }
