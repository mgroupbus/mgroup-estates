# Double Bee Concierge — เว็บจองบริการ Fast Track สนามบิน

ลูกค้าจองบนเว็บ → จ่ายเงินผ่าน Stripe (บัตรเครดิต, Apple Pay, Google Pay, PromptPay) →
ระบบส่ง **อีเมลยืนยันให้ลูกค้าอัตโนมัติ** และส่ง **อีเมลแจ้งงานใหม่ให้ทีม** (ข้อมูลเรียงตามแบบฟอร์มของ Coral พร้อมส่งต่อได้เลย)

## โครงสร้าง
```
public/                 หน้าเว็บ (index, booking = ฟอร์มจอง 5 ขั้นตอน, success, track = ลูกค้าเช็คสถานะการจอง, terms)
public/assets/          ดีไซน์ (base.css สีหลักอยู่ที่ --brand), รูปสนามบิน, สคริปต์หน้าเว็บ
public/js/pricing.js    ★ บริการ / ราคา / สนามบิน / เบอร์ติดต่อ — แก้ที่ไฟล์นี้ไฟล์เดียว
netlify/functions/      checkout (เปิดหน้าจ่ายเงิน), stripe-webhook (ส่งอีเมล), booking (หน้า success), track (ค้นหาการจอง)
test/run.js             npm test — ทดสอบราคา การตรวจข้อมูล การจ่ายเงิน และอีเมล (ไม่ต้องต่อเน็ต)
```
เซิร์ฟเวอร์คำนวณราคาใหม่เองทุกครั้ง ลูกค้าแก้ราคาจากหน้าเว็บไม่ได้
ตัวอย่างใน PDF (2 ผู้ใหญ่ + 1 เด็ก + 1 ทารก, กระเป๋า 6 ใบ) ได้ THB 6,600 ตรงกัน

## ติดตั้ง (ครั้งเดียว ~20 นาที)
1. **Stripe** — สมัคร/เข้า dashboard.stripe.com (บัญชีไทย) เปิด Payment methods: Cards, PromptPay, Apple/Google Pay
2. **Resend** — สมัคร resend.com → Domains → เพิ่มโดเมนของคุณ แล้วใส่ DNS records ที่ให้มา → สร้าง API key
3. **Netlify** — Add new site → Import from GitHub → repo นี้
   - Base directory: `doublebee`
   - (Publish / Functions ตั้งไว้แล้วใน `netlify.toml`)
4. Netlify → Site configuration → Environment variables ใส่ค่าตาม `.env.example`
5. Stripe → Developers → Webhooks → Add endpoint
   - URL: `https://<โดเมนของคุณ>/api/stripe-webhook`
   - Events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`
   - คัดลอก Signing secret ไปใส่ `STRIPE_WEBHOOK_SECRET` แล้ว Redeploy
6. ทดสอบด้วยคีย์ `sk_test_...` ก่อน บัตรทดสอบ `4242 4242 4242 4242` วันหมดอายุอนาคตใดก็ได้ → ต้องได้อีเมล 2 ฉบับ
   จากนั้นเปลี่ยนเป็นคีย์ live

## ก่อนเปิดใช้จริง ต้องแก้
- `public/js/pricing.js` → `contact` (อีเมล, เบอร์, WhatsApp, LINE) — ตอนนี้เป็นค่าตัวอย่าง
- `company.taxId` เลขผู้เสียภาษี 13 หลัก (จะแสดงในอีเมลยืนยัน)
- ราคาในไฟล์เดียวกัน รวม VAT 7% แล้ว (ตั้งไว้: Arrival/Departure ผู้ใหญ่ 2,500 เด็ก 1,600, Round Trip 4,800/3,000, Departure Fast Track 1,500/1,000)

## ยกเลิก/คืนเงิน
คืนเงินใน Stripe Dashboard → Payments → Refund แล้วหน้า Track booking จะแสดง "Cancelled · Refunded" ให้ลูกค้าเห็นเอง

## หลังลูกค้าจ่ายเงิน
ทีมได้อีเมล `[NEW] DB-XXXXXX ...` → ส่งข้อมูลจองต่อให้ Coral (booking@coralthailand.com) ตามปกติ
คืนเงิน/ยกเลิก: ทำใน Stripe Dashboard → Payments
