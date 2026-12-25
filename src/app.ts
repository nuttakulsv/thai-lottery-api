import { PRIZE_NAMES, checkTicket, getDraw, listDraws, type Draw, type DrawSummary } from './lottery.ts'

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const picker = $<HTMLSelectElement>('draw')
const tickets = $<HTMLTextAreaElement>('tickets')
const past = $<HTMLInputElement>('past')
const go = $<HTMLButtonElement>('go')
const older = $<HTMLButtonElement>('older')
const newer = $<HTMLButtonElement>('newer')
const base = 'api'
const baht = (n: number) => new Intl.NumberFormat('th-TH').format(n)
const thai = (iso: string) => new Intl.DateTimeFormat('th-TH-u-ca-buddhist', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  .format(new Date(iso)).replace(/\s*(พ\.ศ\.|พุทธศักราช)\s*/, ' ')
function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props)
  node.append(...children)
  return node
}

let list: DrawSummary[] = []
let draw: Draw | undefined
let wanted = ''

async function show(date: string, push = true) {
  wanted = date
  draw = undefined // never check a ticket against the draw that was open before
  $('result').replaceChildren()
  go.disabled = older.disabled = newer.disabled = true
  picker.value = date
  try {
    const next = await getDraw(date, base)
    if (wanted !== date) return // a newer choice won
    draw = next
  } catch {
    if (wanted !== date) return
    const at = list.findIndex(d => d.date === date)
    newer.disabled = at <= 0
    older.disabled = at === list.length - 1
    $('first').textContent = 'โหลดไม่ได้'
    $('short').replaceChildren()
    $('all').replaceChildren()
    $('source').replaceChildren()
    $('result').replaceChildren(el('p', { className: 'bad', textContent: 'โหลดผลงวดนี้ไม่ได้ ตรวจอินเทอร์เน็ตแล้วเลือกงวดอีกครั้ง' }))
    return
  }
  const i = list.findIndex(d => d.date === date)
  go.disabled = false
  newer.disabled = i <= 0
  older.disabled = i === list.length - 1
  if (push) history.replaceState(null, '', i === 0 ? location.pathname + location.hash : `?draw=${date}${location.hash}`)

  const { numbers: n, prizes, source } = draw
  $('first').textContent = n.first[0]
  $('short').replaceChildren(...(['front3', 'back3', 'back2'] as const).filter(k => n[k].length)
    .map(k => el('div', {}, el('dt', { textContent: PRIZE_NAMES[k] }), el('dd', { textContent: n[k].join(' ') }))))
  $('all').replaceChildren(...(['near1', 'second', 'third', 'fourth', 'fifth'] as const).map(k => el('div', { className: 'tier' },
    el('h3', {}, PRIZE_NAMES[k], el('small', { textContent: prizes ? `${baht(prizes[k])} บาท` : '' })),
    el('ul', {}, ...n[k].map(v => el('li', { textContent: v }))))))
  $('source').replaceChildren(...(source ? ['เทียบกับ ', el('a', { href: source, textContent: 'ใบตรวจผลรางวัลทางการ (PDF)' })] : []))
  $('api-draw').textContent = `/api/draws/${date}.json`
  $<HTMLAnchorElement>('api-draw').href = `api/draws/${date}.json`
  if (tickets.value.trim()) check()
}

function check() {
  if (!draw) return
  const open = draw
  const lines = tickets.value.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean)
  if (!lines.length) {
    $('result').replaceChildren(el('p', { className: 'bad', textContent: 'ใส่เลขสลาก 6 หลักก่อน' }))
    tickets.focus()
    return
  }
  let total = 0
  let known = true
  const hits = new Set<string>()
  const rows = lines.map(line => {
    let r
    try { r = checkTicket(line, open) } catch {
      return el('li', { className: 'bad' }, el('b', { textContent: line.slice(0, 20) }), 'ต้องเป็นเลข 6 หลัก')
    }
    if (!r.won) return el('li', {}, el('b', { textContent: r.ticket }), 'ไม่ถูกรางวัล')
    total += r.total ?? 0
    known &&= r.total !== null
    hits.add(r.ticket)
    return el('li', { className: 'win' }, el('b', { textContent: r.ticket }),
      r.total === null ? 'ถูกรางวัล' : `${baht(r.total)} บาท`,
      el('small', { textContent: r.wins.map(w => w.name).join(', ') }))
  })
  const out: HTMLElement[] = [el('ul', {}, ...rows)]
  if (total) out.unshift(el('p', { className: 'sum', textContent: `รวม ${baht(total)} บาท` }))
  if (total) out.push(el('p', { className: 'note', textContent: 'ยังไม่หักค่าอากรแสตมป์ 0.5%' }))
  if (!known) out.push(el('p', { className: 'note', textContent: 'งวดก่อน 1 กันยายน 2558 ใช้เงินรางวัลคนละชุด จึงบอกได้แค่ว่าถูกรางวัลอะไร' }))
  $('result').replaceChildren(...out)
  for (const li of $('all').querySelectorAll('li')) li.className = hits.has(li.textContent ?? '') ? 'hit' : ''
}

function searchPast() {
  const q = past.value.replace(/[๐-๙]/g, d => String('๐๑๒๓๔๕๖๗๘๙'.indexOf(d))).replace(/\D/g, '')
  const out = $('past-result')
  if (![2, 3, 6].includes(q.length)) return out.replaceChildren(q ? 'ใส่ให้ครบ 2, 3 หรือ 6 หลัก' : '')
  const found = list.flatMap(d => {
    const as = q.length === 2 ? [d.back2 === q && 'เลขท้าย 2 ตัว']
      : q.length === 3 ? [...d.front3.map(n => n === q && 'เลขหน้า 3 ตัว'), ...d.back3.map(n => n === q && 'เลขท้าย 3 ตัว')]
      : [d.first === q && 'รางวัลที่ 1']
    return as.filter(name => name !== false).map(name => ({ date: d.date, name }))
  })
  if (!found.length) return out.replaceChildren(`${q} ยังไม่เคยออกใน ${list.length} งวดที่มี`)
  out.replaceChildren(`${q} เคยออก ${found.length} ครั้ง ใน ${list.length} งวด`, el('ul', {}, ...found.map(f => {
    const b = el('button', { type: 'button', textContent: thai(f.date) })
    b.onclick = () => { show(f.date); $('title').scrollIntoView({ block: 'center' }) }
    return el('li', {}, b, q.length === 3 ? ` ${f.name}` : '')
  })))
}

$('check').addEventListener('submit', e => { e.preventDefault(); check() })
picker.addEventListener('change', () => show(picker.value))
function step(by: number) {
  const next = list[list.findIndex(d => d.date === wanted) + by]
  if (next) show(next.date)
}
older.addEventListener('click', () => step(1))
newer.addEventListener('click', () => step(-1))
past.addEventListener('input', searchPast)

try {
  list = await listDraws(base)
  picker.replaceChildren(...list.map(d => el('option', { value: d.date, textContent: `งวด ${thai(d.date)}` })))
  const asked = new URLSearchParams(location.search).get('draw')
  await show(list.find(d => d.date === asked)?.date ?? list[0].date, false)
} catch {
  $('first').textContent = 'โหลดไม่ได้'
}
