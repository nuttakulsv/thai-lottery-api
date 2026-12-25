// Compares every saved draw with the official PDF result sheet it links to. Needs pdftotext (poppler).
// node scripts/verify-pdf.ts [cache folder] [YYYY-MM-DD ...]
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import type { Draw } from '../src/lottery.ts'

const dir = new URL('../site/api/draws/', import.meta.url)
const [cache = '.pdf-cache', ...only] = process.argv.slice(2)
mkdirSync(cache, { recursive: true })
const queue = readdirSync(dir).map(f => f.slice(0, 10)).filter(d => !only.length || only.includes(d)).sort()
const total = queue.length
let match = 0
const tally: Record<'differ' | 'noPdf' | 'noText' | 'failed', string[]> = { differ: [], noPdf: [], noText: [], failed: [] }

await Promise.all(Array.from({ length: 4 }, async () => {
  for (let date: string | undefined; (date = queue.shift());) {
    const draw: Draw = JSON.parse(readFileSync(new URL(`${date}.json`, dir), 'utf8'))
    if (!draw.source) { tally.noPdf.push(date); continue }
    const file = `${cache}/${date}.pdf`
    try {
      if (!existsSync(file)) {
        const res = await fetch(draw.source, { signal: AbortSignal.timeout(40_000) })
        const bytes = Buffer.from(await res.arrayBuffer())
        if (!res.ok || bytes.subarray(0, 4).toString() !== '%PDF') throw new Error(`HTTP ${res.status}`)
        writeFileSync(file, bytes)
      }
      const text = execFileSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
      const inPdf = new Set(text.match(/(?<![\d,])\d{6}(?![\d,])/g))
      if (inPdf.size < 100) { tally.noText.push(date); continue }
      const { first, near1, second, third, fourth, fifth } = draw.numbers
      const missing = [first, near1, second, third, fourth, fifth].flat().filter(n => !inPdf.has(n))
      missing.length ? tally.differ.push(`${date}: ${missing.join(' ')}`) : match++
    } catch (err) { tally.failed.push(`${date}: ${err instanceof Error ? err.message : err}`) }
  }
}))
console.log(`${match} of ${total} draws match their PDF`)
for (const k of ['differ', 'noPdf', 'noText', 'failed'] as const) if (tally[k].length) console.log(`${k} (${tally[k].length}):\n  ${tally[k].join('\n  ')}`)
if (tally.differ.length) process.exitCode = 1
