# Selectors — pos · pos

เก็บเมื่อ 17/12/2569 15:24:02 ด้วย `npx tsx scripts/discovery/snapshot.ts pos docs/selectors/pos @main click:bills=button:visible:has-text("รายการบิล") wait:4000 @bills-loaded close click:register-member=button:visible:has-text("สมัครสมาชิกใหม่") click:register-individual=.modal :visible:text-is("ลูกค้าบุคคลธรรมดา") close click:register-member-2=button:visible:has-text("สมัครสมาชิกใหม่") click:register-juristic=.modal :visible:text-is("ลูกค้านิติบุคคล") close click:coupon=button:visible:has-text("Coupon") close click:services-menu=button:visible:has-text("บริการอื่นๆ") click:delivery=:visible:text-is("บริการจัดส่ง") click:history=:visible:text-is("ประวัติการทำรายการ") close`
ภาพหน้าจอ (.png) อยู่ในโฟลเดอร์เดียวกันแต่ไม่เข้า git

| path | title | # element | ไฟล์ |
|---|---|---|---|
| `/ › main` | ARINCARE - Point of Sales System | 8 | [fields](main.fields.md) · [aria](main.aria.yml) |
| `/ › bills` | ARINCARE - Point of Sales System | 20 | [fields](bills.fields.md) · [aria](bills.aria.yml) |
| `/ › bills-loaded` | ARINCARE - Point of Sales System | 20 | [fields](bills-loaded.fields.md) · [aria](bills-loaded.aria.yml) |
| `/ › register-member` | ARINCARE - Point of Sales System | 11 | [fields](register-member.fields.md) · [aria](register-member.aria.yml) |
| `/ › register-individual` | ARINCARE - Point of Sales System | 22 | [fields](register-individual.fields.md) · [aria](register-individual.aria.yml) |
| `/ › register-member-2` | ARINCARE - Point of Sales System | 11 | [fields](register-member-2.fields.md) · [aria](register-member-2.aria.yml) |
| `/ › register-juristic` | ARINCARE - Point of Sales System | 24 | [fields](register-juristic.fields.md) · [aria](register-juristic.aria.yml) |
| `/ › coupon` | ARINCARE - Point of Sales System | 14 | [fields](coupon.fields.md) · [aria](coupon.aria.yml) |
| `/ › services-menu` | ARINCARE - Point of Sales System | 11 | [fields](services-menu.fields.md) · [aria](services-menu.aria.yml) |
| `/ › delivery` | ARINCARE - Point of Sales System | 12 | [fields](delivery.fields.md) · [aria](delivery.aria.yml) |
| `/ › history` | ARINCARE - Point of Sales System | 21 | [fields](history.fields.md) · [aria](history.aria.yml) |

## หมายเหตุ
- POS เป็นหน้าเดียว (SPA) ห้าม reload หลัง login เพราะจะถามรหัสพนักงานซ้ำ จึงเก็บแบบกดตามลำดับ (`click:` / `close`) จากหน้าหลัก
- **ตั้งใจไม่กด**: ปุ่มชำระเงิน, ไอคอนพิมพ์/คืน-เปลี่ยน (⇄)/ลบ (🗑) ในแถวรายการบิล, เมนู "บันทึกอุณหภูมิ" (สคริปต์บล็อกคำว่า บันทึก), "ออกจากระบบ"
- เมนูบนหัว (`nav`) เป็น `listitem` + รูป ไม่ใช่ปุ่ม กดผ่าน Playwright แล้ว timeout ทุกตัว จึงยังไม่ได้เก็บ dropdown ข้างใน โครงจาก `main.aria.yml` มีดังนี้
  - ปฏิทิน (ตัวเลขแจ้งเตือน เช่น "2") → `nav li:has-text("2")`
  - จอแสดงผลลูกค้า → `nav li` ตัวที่ 2 ใน list ขวา
  - เสียง/dropdown → `nav button`
  - ชื่อพนักงาน → `nav li:has-text("WatcharinQ")`
  - ออกจากระบบ → `nav li:has-text("ออกจากระบบ")`
- `bills` กับ `bills-loaded` คือ modal รายการบิล ก่อนและหลังรอโหลด 4 วินาที
