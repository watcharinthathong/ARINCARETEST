# Selectors — app · sales-bills-detail

เก็บเมื่อ 27/12/2569 11:56:32 ด้วย `npx tsx scripts/discovery/snapshot.ts app docs/selectors/app/sales-bills-detail /companies/list-bills click:bill_detail_paid=tbody tr:nth-child(1) .sale_info wait:1500 click:bill_tab_stock_cut=a:has-text("รายการตัดสต็อค"):visible do:bill_tab_qr=a:has-text("Thai QR Payment"):visible click:bill_tab_coupon=a:has-text("รายการการใช้คูปองส่วนลด"):visible close`
ภาพหน้าจอ (.png) อยู่ในโฟลเดอร์เดียวกันแต่ไม่เข้า git

| path | title | # element | ไฟล์ |
|---|---|---|---|
| `/companies/list-bills` | ARINCARE: Watcharin TestTest - รายการบิล | 16 | [fields](companies_list-bills.fields.md) · [aria](companies_list-bills.aria.yml) |
| `/companies/list-bills › bill_detail_paid` | ARINCARE: Watcharin TestTest - รายการบิล | 22 | [fields](bill_detail_paid.fields.md) · [aria](bill_detail_paid.aria.yml) |
| `/companies/list-bills › bill_tab_stock_cut` | ARINCARE: Watcharin TestTest - รายการบิล | 22 | [fields](bill_tab_stock_cut.fields.md) · [aria](bill_tab_stock_cut.aria.yml) |
| `/companies/list-bills › bill_tab_qr` | ARINCARE: Watcharin TestTest - รายการบิล | 22 | [fields](bill_tab_qr.fields.md) · [aria](bill_tab_qr.aria.yml) |
| `/companies/list-bills › bill_tab_coupon` | ARINCARE: Watcharin TestTest - รายการบิล | 22 | [fields](bill_tab_coupon.fields.md) · [aria](bill_tab_coupon.aria.yml) |เก็บเมื่อ 27/12/2569 11:56:02 ด้วย `npx tsx scripts/discovery/snapshot.ts app docs/selectors/app/sales-bills-detail /companies/list-bills click:bill_detail_paid=tbody tr:nth-child(1) .sale_info wait:1500 click:bill_tab_stock_cut=.modal a:text-is("รายการตัดสต็อค") click:bill_tab_qr=.modal a:has-text("Thai QR Payment") click:bill_tab_coupon=.modal a:text-is("รายการการใช้คูปองส่วนลด") close wait:1000 click:bill_detail_in_progress=tbody tr:has-text("กำลังดำเนินการ") >> nth=0 >> .sale_info wait:1500 @bill_detail_in_progress_loaded close`
| `/companies/list-bills › bill_detail_in_progress` | ARINCARE: Watcharin TestTest - รายการบิล | 22 | [fields](bill_detail_in_progress.fields.md) · [aria](bill_detail_in_progress.aria.yml) |
| `/companies/list-bills › bill_detail_in_progress_loaded` | ARINCARE: Watcharin TestTest - รายการบิล | 22 | [fields](bill_detail_in_progress_loaded.fields.md) · [aria](bill_detail_in_progress_loaded.aria.yml) |

## วิธีเปิด
- รายการบิล `/companies/list-bills` แต่ละแถวมี 3 ปุ่ม: `.sale_info` (รายละเอียด → modal), `.print_info` (พิมพ์), `.del_info` (ยกเลิกบิล — **ไม่ได้กด**)
- modal รายละเอียด: แท็บ รายการสินค้า / รายการตัดสต็อค / รายการรับชำระเงินด้วย Thai QR Payment / รายการการใช้คูปองส่วนลด → ใช้ `a:has-text("…"):visible` (มี modal ซ่อนซ้ำในหน้า `.modal a` จึง timeout) ปิดด้วยปุ่ม "ปิดหน้าต่าง"
- `.print_info` ไม่เปิด modal/แท็บใหม่ในหน้า (น่าจะสั่งพิมพ์ตรง/ส่งไปเครื่องพิมพ์) — ไม่มี selector ให้เก็บ
- ตรวจ DB ร้าน 1469 (sales_receipts 681, sales_returns 103, customers 26) ก่อน/หลังไม่เปลี่ยน
