# https://app-stg.arincare.com/companies/inventories/list
เก็บเมื่อ 17/12/2569 14:24:18 · 9 element

| element | label/text | selector แนะนำ |
|---|---|---|
| button | เฉพาะที่สต๊อคยังเหลือ | `getByRole('button', { name: 'เฉพาะที่สต๊อคยังเหลือ' })` |
| button | บันทึกเป็น Excel | `getByRole('button', { name: 'บันทึกเป็น Excel' })` |
| button | รายงานสรุปสินค้าคงคลัง | `getByRole('button', { name: 'รายงานสรุปสินค้าคงคลัง' })` |
| input:text | พิมพ์ชื่อสินค้าเพื่อค้นหา แล้วกด Enter | `[placeholder="พิมพ์ชื่อสินค้าเพื่อค้นหา แล้วกด Enter"]` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| button | ลบคำค้นหา | `getByRole('button', { name: 'ลบคำค้นหา' })` |
| a | PCO00001 | `getByRole('link', { name: 'PCO00001' })` |
| button | [ไอคอน fa-line-chart] | `button:has(i.fa-line-chart)` |
| button | ดูรายละเอียดและต้นทุน | `getByRole('button', { name: 'ดูรายละเอียดและต้นทุน' })` |