# Selectors — app · customers-detail

เก็บเมื่อ 27/12/2569 11:54:10 ด้วย `npx tsx scripts/discovery/snapshot.ts app docs/selectors/app/customers-detail /companies/customers click:search_all=#button-customer_search wait:2000 dbl:customer_C00001=#customer_search_results option[value="65096"] wait:2000 click:tab_price=a:text-is("ราคาขาย") click:tab_drug=a:text-is("ข้อมูลทางยา") click:tab_history=a:text-is("ประวัติการซื้อ") click:tab_note=a:text-is("หมายเหตุ")`
ภาพหน้าจอ (.png) อยู่ในโฟลเดอร์เดียวกันแต่ไม่เข้า git

| path | title | # element | ไฟล์ |
|---|---|---|---|
| `/companies/customers › search_all` | ARINCARE: Watcharin TestTest - รายชื่อลูกค้า | 27 | [fields](search_all.fields.md) · [aria](search_all.aria.yml) |
| `/companies/customers › customer_C00001` | ARINCARE: Watcharin TestTest - รายชื่อลูกค้า | 29 | [fields](customer_C00001.fields.md) · [aria](customer_C00001.aria.yml) |
| `/companies/customers › tab_price` | ARINCARE: Watcharin TestTest - รายชื่อลูกค้า | 29 | [fields](tab_price.fields.md) · [aria](tab_price.aria.yml) |
| `/companies/customers › tab_drug` | ARINCARE: Watcharin TestTest - รายชื่อลูกค้า | 34 | [fields](tab_drug.fields.md) · [aria](tab_drug.aria.yml) |
| `/companies/customers › tab_history` | ARINCARE: Watcharin TestTest - รายชื่อลูกค้า | 30 | [fields](tab_history.fields.md) · [aria](tab_history.aria.yml) |
| `/companies/customers › tab_note` | ARINCARE: Watcharin TestTest - รายชื่อลูกค้า | 27 | [fields](tab_note.fields.md) · [aria](tab_note.aria.yml) |
## วิธีเปิดลูกค้าที่มีอยู่
หน้าเดียวกับฟอร์มเพิ่ม `/companies/customers` (URL ไม่เปลี่ยน): กด `#button-customer_search` (ช่องว่าง = แสดงทั้งหมด) → **ดับเบิลคลิก** `#customer_search_results option[value="<customer_id>"]` (`<select multiple>`, ข้อความ `C00001 - ชื่อ`) → หัวเปลี่ยนเป็น "แก้ไขข้อมูลลูกค้า C00001 - …" แล้วกดแท็บ ที่อยู่/ราคาขาย/ข้อมูลทางยา/ประวัติการซื้อ/หมายเหตุ
ไฟล์ของลูกค้าจริงคือ `customer_C00001` + `tab_*`
ใช้ step `dbl:` ใน snapshot.ts (เพิ่ม 27/12) · ตรวจ DB customers ร้าน 1469 ก่อน/หลังไม่เปลี่ยน
