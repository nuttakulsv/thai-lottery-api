# Thai Lottery API ผลสลากกินแบ่งรัฐบาล

[English](README.en.md) · **[เปิดเว็บตรวจหวย](https://nuttakulsv.github.io/thai-lottery-api/)** · [ลองเรียก API](https://nuttakulsv.github.io/thai-lottery-api/api/latest.json)

API ผลหวยรัฐบาลแบบฟรี ไม่ต้องมีคีย์ ไม่ต้องตั้งเซิร์ฟเวอร์ มีผลย้อนหลังตั้งแต่ มี.ค. 2553 ครบทุกรางวัล พร้อมเว็บตรวจทีละหลายใบที่ไม่มีโฆษณา

[![เว็บตรวจผลสลาก](docs/screenshot.webp)](https://nuttakulsv.github.io/thai-lottery-api/)

```bash
curl https://nuttakulsv.github.io/thai-lottery-api/api/latest.json
```

```json
{
  "date": "2026-12-17",
  "dateThai": "17 ธันวาคม 2569",
  "prizes": { "first": 6000000, "back2": 2000, "...": "..." },
  "numbers": {
    "first": ["605203"],
    "front3": ["062", "766"],
    "back3": ["703", "747"],
    "back2": ["01"],
    "...": "near1, second, third, fourth, fifth"
  },
  "source": "https://api.glo.or.th/utility/file/download/..."
}
```

## ทำไมต้องมีอีกตัว

ผลหวยหาไม่ยาก แต่ให้ถูกทุกงวดยากกว่าที่คิด

- **API ทางการมีข้อมูลซ้อมปนอยู่** วันที่ 25 ธ.ค. 2569 `getLatestLottery` ของสำนักงานสลากฯ ตอบว่ารางวัลที่ 1 คือ `123456` และเลขท้าย 2 ตัวคือ `199` ทั้งที่วันนั้นไม่มีหวยออก ใครดึงไปแสดงตรง ๆ ก็ขึ้นผลผิด ที่นี่ตรวจทุกงวดก่อนเผยแพร่ ถ้าไม่ผ่าน งวดเดิมจะยังอยู่
- **ตรวจกับใบตรวจผลรางวัลทางการแล้ว** รางวัลที่ 1 ถึง 5 และรางวัลข้างเคียงของทั้ง 401 งวด ตรงกับ PDF ของสำนักงานสลากฯ ทุกเลข รันซ้ำเองได้ด้วย `scripts/verify-pdf.ts` เลขหน้าและเลขท้ายมาจาก API ทางการ
- **ไม่เดาวันออก** หวยเลื่อนเป็นวันที่ 2, 17, 30 หรือ 31 ได้ ระบบจึงถามทีละวัน
- **ไม่มีเซิร์ฟเวอร์ให้ล่ม** ผลเป็นไฟล์ JSON บน GitHub Pages มี GitHub Actions คอยอัปเดต

## Endpoint

ฐานคือ `https://nuttakulsv.github.io/thai-lottery-api/api` เรียกจากหน้าเว็บได้เลย เปิด CORS ไว้แล้ว

| | |
|---|---|
| [`/latest.json`](https://nuttakulsv.github.io/thai-lottery-api/api/latest.json) | งวดล่าสุด ครบทุกรางวัล |
| [`/draws.json`](https://nuttakulsv.github.io/thai-lottery-api/api/draws.json) | ทุกงวด เฉพาะรางวัลที่ 1 เลข 3 ตัว และ 2 ตัว |
| [`/draws/2026-12-17.json`](https://nuttakulsv.github.io/thai-lottery-api/api/draws/2026-12-17.json) | งวดที่ระบุ ใช้ปี ค.ศ. |

## ตรวจสลากในโค้ด

```ts
import { getLatest, checkTicket } from 'https://nuttakulsv.github.io/thai-lottery-api/lottery.js'

const draw = await getLatest()
const result = checkTicket('482747', draw)

result.total   // 4000
result.wins    // [{ prize: 'back3', name: 'เลขท้าย 3 ตัว', number: '747', amount: 4000 }]
```

import จากลิงก์แบบนี้ใช้ได้ในเบราว์เซอร์และ Deno ถ้าใช้ Node หรือ TypeScript ให้ติดตั้งก่อน มี type ครบ (ยังไม่ได้ขึ้น npm)

```bash
npm i github:nuttakulsv/thai-lottery-api
```

สลากใบเดียวถูกหลายรางวัลได้ ฟังก์ชันรวมให้ครบ ส่งเลขเป็น string เสมอ เพราะ `012345` ที่เป็นตัวเลขจะเสีย 0 ข้างหน้าไปแล้ว

## ควรรู้ก่อนใช้

- **ผลมาช้ากว่าถ่ายทอดสด** วันหวยออก ระบบถามทุก 10 นาทีตั้งแต่ราว 14:30 ถึง 18:00 น. และเผยแพร่เมื่อครบทุกรางวัลเท่านั้น GitHub อาจรันช้ากว่าเวลาที่ตั้งไว้ ถ้าต้องการผลสดทีละรางวัล ตัวนี้ไม่เหมาะ
- **ก่อน 1 ก.ย. 2558 กติกาต่างกัน** มีเลขท้าย 3 ตัว 4 รางวัลและไม่มีเลขหน้า API ทางการใส่เงินรางวัลปัจจุบันให้งวดเก่าด้วย เราจึงให้ `prizes` เป็น `null` แทนที่จะบอกตัวเลขผิด
- **งวด 1 เม.ย. 2563** ออกจริงวันที่ 16 พ.ค. 2563 เพราะโควิด ใช้วันที่ตามสลากเหมือนต้นทาง
- เงินรางวัลยังไม่หักค่าอากรแสตมป์ 0.5% และเป็นของสลากหกหลัก (L6) ไม่รวม N3
- โปรเจกต์นี้ไม่เกี่ยวกับสำนักงานสลากฯ ก่อนขึ้นเงินหรือทิ้งสลาก ตรวจกับ [glo.or.th](https://www.glo.or.th/) อีกครั้ง

มีเฉพาะสลากกินแบ่งรัฐบาล ไม่มีหวยใต้ดิน หวยต่างประเทศ หรือเลขเด็ด

## ทำของตัวเอง

Fork แล้วเปิด Pages กับ Actions (Settings → Pages → GitHub Actions) ก็ได้ API ของตัวเอง อัปเดตเองทุกงวด ไม่มีค่าใช้จ่ายสำหรับ repo สาธารณะ

```bash
npm i
npm run dev      # เปิดเว็บที่ localhost:4173
npm test
npm run update   # ถามผลใหม่
```

ทำบอต LINE, widget หรือส่วนเสริมจาก API นี้ เปิด issue มาบอกได้ จะรวมไว้ในหน้านี้

## สัญญาอนุญาต

โค้ดเป็น MIT ผลรางวัลเป็นข้อมูลของสำนักงานสลากกินแบ่งรัฐบาล ฟอนต์ Bai Jamjuree เป็น OFL

โปรเจกต์ไทยอื่น ๆ: [promptpay-slip-parser](https://github.com/nuttakulsv/promptpay-slip-parser) อ่านและตรวจสลิปโอนเงิน · [thai-address-api](https://github.com/nuttakulsv/thai-address-api) แยกที่อยู่ไทย · [thailand-map](https://github.com/nuttakulsv/thailand-map) แผนที่ 77 จังหวัด
