# https://admin-stg.arincare.com/arinshare?tab=listings
เก็บเมื่อ 17/12/2569 14:59:47 · 12 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:search | ASLxx, ข้อมูลสินค้า, รหัส LOT | `[placeholder="ASLxx, ข้อมูลสินค้า, รหัส LOT"]` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| input:checkbox | ถูกสร้างขึ้น | `input[name="status"][value="CREATED"]` |
| input:checkbox | รอการอนุมัติ | `input[name="status"][value="AWAITING_APPROVAL"]` |
| input:checkbox | ได้รับการอนุมัติ | `input[name="status"][value="APPROVED"]` |
| input:checkbox | หมดอายุ | `input[name="status"][value="EXPIRED"]` |
| input:checkbox | ถูกปฏิเสธ | `input[name="status"][value="REJECTED"]` |
| input:checkbox | ยกเลิก | `input[name="status"][value="CANCELED"]` |
| input:date | จากวันที่ | `getByLabel('จากวันที่')` |
| input:date | ถึงวันที่ | `getByLabel('ถึงวันที่')` |
| input:number | รายการต่อหน้า | `#limit` |
| input:number | จำนวนวันอนุมัติ กรณีไม่ได้กรอกเวลาเริ่มหรือจบ จะนำ | `#autoAddDay` |