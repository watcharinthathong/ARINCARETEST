# https://admin-stg.arincare.com/formulas/create
เก็บเมื่อ 17/12/2569 14:58:33 · 11 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ขื่อสูตรยา | `#input-name` |
| input:text | ขื่อสูตรยา | `[placeholder="ค้นหาส่วนผสม..."]` |
| select | ขื่อสูตรยา | `#ingredient` |
| button | เลือกทั้งหมด | `#ingredient_rightAll` |
| button | เลือก | `#ingredient_rightSelected` |
| button | ลบ | `#ingredient_leftSelected` |
| button | ลบทั้งหมด | `#ingredient_leftAll` |
| input:text | ขื่อสูตรยา | `[placeholder="ค้นหาส่วนผสม..."]` |
| select | ขื่อสูตรยา | `#ingredient_to` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |
| a | ยกเลิก | `getByRole('link', { name: 'ยกเลิก' })` |