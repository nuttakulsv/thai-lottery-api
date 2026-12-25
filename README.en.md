# Thai Lottery API

[ภาษาไทย](README.md) · **[Ticket checker](https://nuttakulsv.github.io/thai-lottery-api/)** · [Latest result as JSON](https://nuttakulsv.github.io/thai-lottery-api/api/latest.json)

Thai government lottery results as plain JSON files. No key, no server, CORS open. Every prize of every draw since March 2010, and a ticket checker without ads.

[![The ticket checker](docs/screenshot.webp)](https://nuttakulsv.github.io/thai-lottery-api/)

```bash
curl https://nuttakulsv.github.io/thai-lottery-api/api/latest.json
```

| Under `https://nuttakulsv.github.io/thai-lottery-api/api` | |
|---|---|
| `/latest.json` | Latest draw, all prizes |
| `/draws.json` | Every draw: first prize, 3-digit and 2-digit numbers |
| `/draws/2026-12-17.json` | One draw, all prizes |

```ts
import { getLatest, checkTicket } from 'https://nuttakulsv.github.io/thai-lottery-api/lottery.js'

checkTicket('482747', await getLatest()).total
```

That import works in browsers and Deno. For Node and TypeScript, with types included: `npm i github:nuttakulsv/thai-lottery-api` (not on npm yet).

## Why another one

- **The official API serves rehearsal data.** On 25 December 2026, a day with no draw, it answered that first prize was `123456` and the two-digit prize was `199`. Every draw here is checked before it is published. If it fails, the previous one stays.
- **Checked against the official sheets.** First to fifth prize and the first-prize neighbours of all 401 draws match the lottery office's PDFs, number for number. Run `scripts/verify-pdf.ts` to repeat it. The 2- and 3-digit numbers come from the official API.
- **No guessed dates.** Draws move for holidays, so the updater asks about every day.
- **Nothing to keep running.** Static files on GitHub Pages, refreshed by GitHub Actions.

## Good to know

- Results appear once all prizes are in, not live. The updater runs about every 10 minutes from 14:30 to 18:00 Bangkok time on usual draw days, and GitHub can be late.
- Before 1 September 2015 there were four back-3 numbers and no front-3. The official API reports today's prize money for those draws, which is wrong, so `prizes` is `null`.
- The draw dated 1 April 2020 was held on 16 May because of Covid.
- Amounts are before the 0.5% stamp duty, for six-digit (L6) tickets only.
- Not affiliated with the Government Lottery Office. Confirm at [glo.or.th](https://www.glo.or.th/) before you claim a prize or throw a ticket away.

Government lottery only: no underground or foreign lotteries, no tips.

## Licence

Code is MIT. Results belong to the Government Lottery Office. The Bai Jamjuree font is OFL.
