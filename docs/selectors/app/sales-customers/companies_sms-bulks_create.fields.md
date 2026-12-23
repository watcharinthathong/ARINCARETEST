# https://app-stg.arincare.com/companies/sms-bulks/create
เก็บเมื่อ 17/12/2569 14:25:54 · 16 element

| element | label/text | selector แนะนำ |
|---|---|---|
| a | ซื้อเพิ่ม | `getByRole('link', { name: 'ซื้อเพิ่ม' })` |
| button | ซื้อเพิ่ม | `getByRole('button', { name: 'ซื้อเพิ่ม' })` |
| input:radio | ส่งทันที | `input[name="is_schedule"][value="0"]` |
| input:radio | ตั้งเวลาการส่ง | `input[name="is_schedule"][value="1"]` |
| textarea | ใส่ข้อความ | `#message` |
| input:radio | ลูกค้าทั้งหมด (23) | `input[name="sentToAll"][value="true"]` |
| input:radio | เลือกลูกค้า | `input[name="sentToAll"][value="false"]` |
| input:text | ค้นหา: | `#search-customers` |
| button | [ไอคอน icon-search] | `button:has(i.icon-search)` |
| input:checkbox | 65096 | `tbody tr:nth-child(1) input[type="checkbox"] (แถวตาราง — เปลี่ยนเลขแถว/ใช้ tr:has-text())` |
| input:checkbox | เลือกทั้งหมด | `input[name="isSelectAll"]` |
| input:checkbox | แสดงเฉพาะรายการที่เลือก | `input[name="showOnlySelected"]` |
| button | ส่งข้อความ | `getByRole('button', { name: 'ส่งข้อความ' })` |
| a | ย้อนกลับ | `getByRole('link', { name: 'ย้อนกลับ' })` |
| button | ย้อนกลับ | `getByRole('button', { name: 'ย้อนกลับ' })` |
| button | บันทึกฉบับร่าง | `getByRole('button', { name: 'บันทึกฉบับร่าง' })` |