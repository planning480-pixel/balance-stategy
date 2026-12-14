# BALANCE · แผนยุทธศาสตร์กรมสรรพสามิต 2570–2574

เว็บไซต์แนะนำแผนยุทธศาสตร์ BALANCE (Balance Today for Sustainable Tomorrow)
เป็นเว็บแบบ static (HTML + CSS + JavaScript เล็กน้อย) ไม่ต้อง build ก่อน deploy

## หน้าในเว็บ
| ไฟล์ | หน้า |
|---|---|
| `index.html` | หน้าแรก |
| `dg.html` | สารจากอธิบดี |
| `why.html` | ทำไมต้องเปลี่ยน |
| `strategy.html` | 5 ยุทธศาสตร์ |
| `reform.html` | 5 เรื่องสำคัญ |
| `roadmap.html` | Roadmap 5 ปี |
| `action.html` | Balance in action |

รูปและไฟล์ PDF อยู่ใน `assets/`

## Deploy บน Vercel
Import repo นี้ใน Vercel → Framework Preset เลือก **Other** → ไม่ต้องตั้ง Build Command → Deploy
ทุกครั้งที่ push ขึ้น `main` Vercel จะ deploy ใหม่ให้เอง

## แก้ไขเนื้อหา
ต้นฉบับมาจากแคนวาสออกแบบ (`source/*.dc.html`) แปลงเป็นหน้าเว็บด้วย
`python3 -I tools/build_site.py source .` (ต้องมีรูปครบใน `assets/` ก่อน)
หรือแก้ไฟล์ `.html` ตรง ๆ ก็ได้
