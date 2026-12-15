# BALANCE · แผนยุทธศาสตร์กรมสรรพสามิต 2570–2574

เว็บไซต์แนะนำแผนยุทธศาสตร์ BALANCE (Balance Today for Sustainable Tomorrow)
เป็นเว็บแบบ static (HTML + CSS + JavaScript เล็กน้อย) ไม่ต้อง build ก่อน deploy
ส่วนที่กดเล่นได้ (สไลด์หน้าแรก, 5 ยุทธศาสตร์, ภารกิจ Learning) ทำงานด้วย `dc-lite.js`

## หน้าในเว็บ
| ไฟล์ | หน้า |
|---|---|
| `index.html` | หน้าแรก |
| `dg.html` | สารอธิบดี |
| `why.html` | ทำไมต้องเปลี่ยน |
| `strategy.html` | 5 ยุทธศาสตร์ |
| `reform.html` | 5 เรื่องสำคัญ |
| `roadmap.html` | Roadmap 5 ปี |
| `risk.html` | ความเสี่ยง |
| `action.html` | Balance in action |
| `learning.html` | Learning BALANCE (วิดีโอ + ภารกิจ 5 ด่าน) |

รูปและไฟล์ PDF อยู่ใน `assets/`

## Deploy บน Vercel
Import repo นี้ใน Vercel → Framework Preset เลือก **Other** → ไม่ต้องตั้ง Build Command → Deploy
ทุกครั้งที่ push ขึ้น `main` Vercel จะ deploy ใหม่ให้เอง

## แก้ไขเนื้อหา
ต้นฉบับมาจากแคนวาสออกแบบ (`source/*.dc.html`) แปลงเป็นหน้าเว็บด้วย
`python3 -I tools/build_site.py source .` (ต้องมีรูปครบใน `assets/` ก่อน)
หรือแก้ไฟล์ `.html` ตรง ๆ ก็ได้

## ข่าว Balance in action (อัปเดตอัตโนมัติ)
หน้า `action.html` ดึงข่าวล่าสุดจาก Excise Weekly Insight ผ่าน `/feed/` (ตั้งใน `vercel.json` ให้ชี้ไปที่ excisebalanceplanner.vercel.app)
งานตั้งเวลา "Excise Weekly Insight Update" อัปเดตข่าวทุกวันจันทร์ หน้านี้จึงเห็นข่าวใหม่เองโดยไม่ต้องแก้ไฟล์
ถ้าดึงข่าวไม่ได้ หน้าจะแสดงข่าวชุดเดิมที่อยู่ใน HTML แทน (ไฟล์ `news-feed.js`)
