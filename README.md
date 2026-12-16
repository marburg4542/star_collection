# ⭐ สะสมดาว

เว็บแอป (PWA) สะสมดาวสำหรับเด็กๆ ในบ้าน — ทำดีได้ดาว ทำผิดโดนหักดาว เอาดาวไปแลกของรางวัล

- **เด็ก**: แตะชื่อตัวเอง → ดูดาว, ประวัติ, กดขอแลกของรางวัล, เปิดแจ้งเตือนของตัวเอง
- **ผู้ปกครอง** (PIN 4–8 หลัก): ให้/หักดาว (เลือกหลายคนพร้อมกันได้, กดผิดยกเลิกได้), อนุมัติคำขอแลก, แลกให้เลย, แก้รายการทำดี/ความผิด/ของรางวัล, เปลี่ยน PIN/รหัสครอบครัว
- **แท่นจัดอันดับ**: สลับดูได้ระหว่าง "สะสมทั้งหมด" (ได้ − โดนหัก ไม่นับที่แลก) กับ "ดาวคงเหลือ"
- **รหัสครอบครัว**: ทุกเครื่องใส่ครั้งแรกครั้งเดียว คนนอกที่ไม่รู้รหัสเห็นแค่หน้าใส่รหัส
- ดาวติดลบได้ · คำขอที่รออนุมัติ "จอง" ดาวไว้ · หน้าจอเด็กอัปเดตสดเมื่อผู้ปกครองกด (SSE) · แจ้งเตือนเด้ง (Web Push)
- **มือถือของลูก** (แท็บ "มือถือ" ในโหมดผู้ปกครอง): คุมมือถือ Android ที่ติดตั้งแอป [ล็อคจอ](../kid_lock) (แบบปกติ: ดาวน์โหลดจากหน้า "เพิ่มมือถือ" · แบบเข้ม: Device Owner ผ่าน QR/ADB) — ดูเวลาที่ใช้วันนี้, ล็อค/ปลดล็อคทันที, ตั้งเวลาเล่นต่อวันและเวลานอน, ให้เวลาเพิ่ม, อนุมัติคำขอเวลาจากเครื่อง, รายงานการใช้แอป 7 วัน, ตำแหน่งล่าสุด (เปิดใน Google Maps), แจ้งเตือนเมื่อสิทธิ์ของแอปถูกปิดหรือเครื่องเงียบเกิน 1 ชม. · รางวัลหมวด "เล่นโทรศัพท์" มีจำนวนนาที อนุมัติแล้วเครื่องได้เวลาเพิ่มเอง
  - **PIN มือถือ** (แอป 2.9+): PIN 6–8 หลักแยกจาก PIN เว็บ ใช้ใส่บนเครื่องลูก — ยังไม่ตั้ง/เครื่องที่แอปเก่ากว่า 2.9 ยังใช้ PIN เว็บ (หน้าเว็บขึ้นป้ายแดง) · ห้ามซ้ำกัน
  - ทำอะไรจากบนเครื่องด้วย PIN → แจ้งเตือนผู้ปกครองทุกครั้ง + ประวัติ 30 วัน (`phone_actions`) · ให้เวลาจากบนเครื่องได้ไม่เกินเพดานต่อวัน (ค่าเริ่มต้น 180 นาที ตั้งได้)
  - วันที่ตามนาฬิกาเซิร์ฟเวอร์เสมอ (ไม่เชื่อ `?day=` ของเครื่อง) · ส่ง `serverTime` + `timeZone` + `usedHereSec` ให้แอปใช้เป็นนาฬิกาที่เชื่อได้

## โครงสร้าง

| ส่วน | ที่อยู่ |
| --- | --- |
| หน้าเว็บ React + Vite + Tailwind | `src/` |
| service worker, manifest, ไอคอน | `public/` (สร้างไอคอนใหม่: `npm run icons`) |
| API Express + SQLite | `server/` (`app.js` = เส้นทาง API, `db.js` = ตาราง, `seed.js` = ตัวอย่างเริ่มต้น) |
| มือถือของลูก (จับคู่, กติกาเวลา, `/api/phone/*` ที่แอปล็อคจอใช้) | `server/screen.js` (เส้นทาง API) + `server/screenInput.js` (วัน/ค่าคงที่/ตรวจข้อมูลจากเครื่อง) · หน้าเว็บ `src/pages/parent/Phones.jsx` + `src/pages/parent/phones/` (แผ่นรายงาน กติกา บล็อคเว็บ เพิ่มมือถือ PIN มือถือ) |
| ไฟล์แอปล็อคจอ (ลิงก์ดาวน์โหลดในหน้า "เพิ่มมือถือ" และ QR ตั้งเครื่อง) | `public/kidlock/` (อัปเดตด้วย `bash ../kid_lock/publish-apk.sh` แล้ว push) |
| เทสต์ API | `server/test/` (`npm test`) · CI: `.github/workflows/ci.yml` (เทสต์ + build ทุก push) |

## รันบนเครื่องพัฒนา

```bash
npm install
npm --prefix server install
cp server/.env.example server/.env   # แล้วแก้ DB_PATH เป็น data/stars.dev.sqlite
npm run dev:all                      # API :5100 + หน้าเว็บ :5180
```

เปิดครั้งแรกจะเจอหน้าตั้งค่า (รหัสครอบครัว + PIN) — ตั้งได้ครั้งเดียวต่อฐานข้อมูล

## บนเซิร์ฟเวอร์ (Raspberry Pi — `marburg@server.local`)

**อัปเดต = push ขึ้น `main`** แล้ว cron บน Pi (ทุก 2 นาที) จะสำรอง → ดึงโค้ด → build → สลับ → รีสตาร์ทเอง ถ้าพังจะถอยกลับรุ่นเดิม
ดูผล: `ssh marburg@server.local "tail -n 30 star_collection/server/logs/deploy.log"`

| อะไร | อยู่ที่ |
| --- | --- |
| โค้ด | `~/star_collection` (clone ผ่าน deploy key อ่านอย่างเดียว `~/.ssh/github_star_collection`, host alias `github-stars`) |
| แอป | pm2 `star-collection` พอร์ต 5100 (รับเฉพาะ 127.0.0.1) · log ที่ `server/logs/` |
| ฐานข้อมูล | `server/data/stars.sqlite` · สำรองรายวัน `server/data/backups/stars-*.sqlite` (30 วัน) + ก่อน deploy `pre-deploy-*.sqlite` (10 ชุด) |
| เว็บ | Cloudflare tunnel `server` → `stars.personal-proj.site` → `http://127.0.0.1:5100` |

ติดตั้งครั้งแรก (ทำไปแล้ว 2026-11-02 — เก็บไว้เผื่อย้ายเครื่อง):

1. สร้าง deploy key บน Pi แล้วเพิ่มใน GitHub (อ่านอย่างเดียว) + เพิ่มใน `~/.ssh/config`:
   `Host github-stars` / `HostName github.com` / `IdentityFile ~/.ssh/github_star_collection` / `IdentitiesOnly yes`
2. `git clone git@github-stars:marburg4542/star_collection.git ~/star_collection`
3. `npm ci && npm --prefix server ci --omit=dev && npx vite build && cp server/.env.example server/.env`
4. `pm2 start ecosystem.config.cjs && pm2 save`
5. ใส่ cron ตามหัวไฟล์ `deploy/pi/auto-deploy.sh`
6. Cloudflare dashboard → tunnel `server` → Public hostname `stars.personal-proj.site` → `http://127.0.0.1:5100`
7. เปิดเว็บ **ทันที** แล้วตั้งรหัสครอบครัว + PIN (ก่อนตั้ง ใครเปิดเจอก่อนก็ตั้งได้)
