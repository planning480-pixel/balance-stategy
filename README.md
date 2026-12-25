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

## รีวิวผู้ใช้ (คะแนน 1–5 + ความเห็นสั้น)
- ทุกหน้ามีปุ่มลอย "★ ให้คะแนนเว็บ" มุมขวาล่าง และหน้าแรกมีส่วน "Review ผู้ใช้จริง" (ไฟล์ `feedback.js`)
- เก็บใน Firebase โปรเจกต์ `excise-strategy-watch` คอลเลกชัน `site_reviews` (1 คน 1 รีวิว แก้ได้ ไม่เก็บชื่อ)
- ติดตั้งครั้งแรก: Firebase Console > Firestore > Rules วางเนื้อหา `firebase/firestore.rules` ทั้งไฟล์ แล้วกด Publish
  (ไฟล์นี้รวมกฎเดิมของ Strategy Watch ไว้แล้ว)
- เลือกรีวิวขึ้นหน้าแรก: Firestore > `site_reviews` > เลือกเอกสาร > ตั้ง `featured` = `true`
- ซ่อนรีวิว: ตั้ง `hidden` = `true`

## ตัวนับผู้เข้าชม (แสดงท้ายทุกหน้า)
- อยู่ใน `feedback.js` เก็บใน Firebase: `site_stats/visits` (ยอดรวม) และ `site_stats_daily/<วันที่>` (ยอดรายวัน)
- นับ 1 ครั้งต่อเครื่องต่อวัน (เวลาไทย) เริ่มนับ 16 ธ.ค. 2569
- ต้องวางกฎใน `firebase/firestore.rules` ลง Firebase Console ก่อน ตัวนับจึงจะทำงาน (ถ้ายังไม่วาง ป้ายจะซ่อนตัวเอง)

## รีวิวบนหน้าแรก (อัปเดต 17 ธ.ค. 2569)
- แสดงอัตโนมัติ: ทุกความเห็น ไม่ว่าจะกี่ดาว ล่าสุดขึ้นก่อน สูงสุด 30 รายการ
- ซ่อนรายการที่ไม่เหมาะสม: Firebase Console > site_reviews > เลือกเอกสาร > ตั้ง `hidden` = true
- ปักหมุดไว้หน้าสุด: ตั้ง `featured` = true

## การเคลื่อนไหวบนเว็บ (22 ธ.ค. 2569, เฉพาะเว็บ Vercel)
- `balance-scene.js` + `balance-3d.js`: ฉาก 3D "สมดุล 4 ด้าน ไปพร้อมกัน" บนหน้าแรก (three.js) แตะเพื่อเอาออกหรือวางกลับ ลากเพื่อหมุนดู โหลดเมื่อเลื่อนใกล้ถึงเท่านั้น
- ต้นฉบับ 3D อยู่ใน `tools/scene3d/` สร้างใหม่ด้วย `npm install` แล้ว `npx esbuild scene.js --bundle --format=esm --minify --target=es2020 --outfile=../../balance-3d.js`
- เครื่องที่เปิด 3D ไม่ได้ จะเห็นภาพนิ่ง `assets/balance-3d.webp` แทน
- `motion.js`: การ์ดค่อย ๆ เลื่อนขึ้นตอนเลื่อนหน้า ตัวเลขใหญ่นับขึ้น ปุ่มขยับเมื่อชี้ (ทุกหน้า)
- เครื่องที่ตั้ง "ลดการเคลื่อนไหว" จะเห็นภาพสุดท้ายทันที ไม่มีการขยับ
- ถ้าจะปิด: ลบบรรทัด `motion.js` หรือ `balance-scene.js` ใน `tools/build_site.py` แล้ว build ใหม่

### ฉาก 3D รุ่น 2 "ทำไมต้องสมดุลทั้ง 4 ด้าน?" (23 ธ.ค. 2569)
- ข้อความทั้งหมดอยู่ใน `SIDES` และ `say()` ของ `balance-scene.js`
- ฉากหลังและวัสดุอยู่ใน `assets/scene/` (ภาพกรุงเทพฯ ของกรม, แสงจาก Poly Haven ผ่าน @pmndrs/assets, ต้นไม้จาก ez-tree สัญญาอนุญาต MIT)
- ย้อนกลับรุ่นเดิม: คัดลอก `tools/scene3d/v1/balance-3d.js` และ `balance-scene.js` ทับไฟล์ที่ราก แล้ว push (หรือ `git checkout 81863ab -- balance-3d.js balance-scene.js`)

### เกม "รายได้ยังโต แล้วทำไมต้องเปลี่ยน?" หน้าทำไมต้องเปลี่ยน (23 ธ.ค. 2569)
- `why-game.js` (ข้อความ คำถาม และปุ่ม) + `why-3d.js` (ฉาก 3D) แทรกต่อจากหัวข้อ "รายได้ยังโต แต่ฐานภาษีหลักกำลังหดตัว"
- ตัวเลขมาจากไฟล์ Excel ชีต "ฐานข้อมูล(รายปี)" เฉพาะแถวกรมสรรพสามิต ดึงด้วย `tools/why3d/extract.py` ได้ผลเป็น `tools/why3d/data.json`
- ด่าน 3 เทียบรายได้จริงรายสินค้า ปี 2566 กับ 2569 (ไฟล์เดียวกัน)
- ด่าน 4 เป็นการจำลองจากค่าเฉลี่ยปี 2562-2569 ไม่ใช่ประมาณการของกรม
- โมเดลสินค้า 3 มิติอยู่ใน `tools/why3d/products.js` ไม่มียี่ห้อจริง
- รถยนต์ (`assets/scene/car.bin`) ดัดแปลงจาก "Car Concept" © 2024 Darmstadt Graphics Group GmbH โดย Eric Chadwick (CC BY 4.0) ตัดโลโก้และป้ายทะเบียนออก ย่อด้วย `tools/why3d/car.mjs` ต้องคงเครดิตไว้ท้ายเกม
- สร้างฉากใหม่: ใช้ esbuild ชุดเดียวกับ `tools/scene3d` แปลง `tools/why3d/scene.js` เป็น `why-3d.js`
- เอาเกมออก: ลบบรรทัด `<script ... /why-game.js>` ใน `why.html`

### ฉาก "ทำไมต้องสมดุลทั้ง 4 ด้าน?" รุ่น 3 (23 ธ.ค. 2569)
- ภาพเรนเดอร์ล่วงหน้าด้วย Blender (Cycles) แยกเป็นชั้นใน `assets/bv3/` (`l` = จอใหญ่, `s` = มือถือ) แล้ว `balance-view.js` นำมาขยับด้วย WebGL จึงคมทุกเครื่อง
- ข้อความ ป้าย และปุ่มเพลงอยู่ใน `balance-scene.js` เพลงอยู่ที่ `assets/audio/cozy-latte.mp3` เปิดเองเมื่อถึงฉาก (เบราว์เซอร์ยอมให้มีเสียงหลังผู้ชมแตะหน้าจอครั้งแรก) ถ้าผู้ชมกดปิด ครั้งต่อไปจะปิดไว้ให้
- เรนเดอร์ใหม่: `pip install bpy` แล้วรัน `tools/balance-v3/passes.py` ตามด้วย `pack.py`
- ย้อนกลับรุ่น 2: คัดลอก `tools/scene3d/v2/balance-3d.js` และ `balance-scene.js` มาไว้ที่ราก แล้ว push

### การ์ตูนอธิบดีขยับได้ (หน้าสารอธิบดี)
- `dg-cartoon.js` + `assets/dg/` ตัดชั้นจากภาพเดิมด้วย `tools/dg-cartoon/cut.py` หายใจ กะพริบตา มองตามเมาส์ แตะแล้วก้มไหว้

### เกม NAVA BALANCE (24 ธ.ค. 2569)
- อยู่ที่ `/game` (โฟลเดอร์ `game/`) นำมาจากอาร์ติแฟกต์ "NAVA BALANCE: Beyond the Storm" ของเจ้าของเว็บ
- ลิงก์เข้าเกม: ปุ่มที่ 3 ในสไลด์สารอธิบดีของหน้าแรก และแบนเนอร์ในหน้าสารอธิบดี ใส่โดย `tools/build_site.py` (มีเฉพาะบน Vercel)
- ต่างจากต้นฉบับจุดเดียว: ที่อยู่ไฟล์และคำอธิบายหน้าใน `game/index.html` (บรรทัด `const ideal` ใน `game/js/main.js` แก้ที่ต้นฉบับแล้ว ไฟล์อื่นคัดลอกตรงได้ทั้งหมด)
- รุ่นที่ใช้อยู่: 1798212225-da0c (25 ธ.ค. 2569: ทีเซอร์ใหม่เป็นไฟล์วิดีโอ 60 เฟรมต่อวินาที คนและพายุสมจริงขึ้น) เพลงและเสียงใน `game/audio/` ราว 17 MB เครดิตเสียงอยู่ใน `game/audio/CREDITS.txt` ต้องคงไว้
- ทีเซอร์: เล่นไฟล์ `game/film/teaser-hd.mp4` (จอใหญ่) หรือ `teaser-sd.mp4` (มือถือ) ควบคุมโดย `game/js/teaser.js` คำบรรยายและปุ่มเป็น HTML วางทับ ถ้าเล่นไฟล์ไม่ได้จะเล่นฉากสดจาก `game/js/cine.js` แทน เปิดเกมครั้งแรกจะเห็นปุ่มทีเซอร์ก่อน ครั้งต่อไปอยู่ที่ปุ่มชมทีเซอร์ ตัวคนในวิดีโอสร้างจากข้อมูล MakeHuman (CC0)
- ข้อความการ์ดความรู้และแหล่งอ้างอิงอยู่ใน `game/js/know.js` การ์ด c2 เป็นอัตราภาษีรถยนต์ปี 2569 ต้องทบทวนเมื่ออัตราเปลี่ยน
