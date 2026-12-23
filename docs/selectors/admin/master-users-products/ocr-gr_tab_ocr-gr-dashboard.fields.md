# https://admin-stg.arincare.com/ocr-gr?tab=ocr-gr-dashboard
เก็บเมื่อ 17/12/2569 14:52:30 · 43 element

| element | label/text | selector แนะนำ |
|---|---|---|
| div | โมเดลหลัก เปลี่ยนโมเดล GEMINI gemini-4-hydrogen Th | `[data-testid="admin-ocr-gr-dashboard-page"]` |
| div | โมเดลหลัก เปลี่ยนโมเดล GEMINI gemini-4-hydrogen Th | `[data-testid="admin-ocr-system-info-panel"]` |
| button | เปลี่ยนโมเดล | `[data-testid="btn-admin-ocr-open-ai-settings"]` |
| strong | gemini-4-hydrogen | `[data-testid="admin-ocr-active-model-name"]` |
| a | ตรวจสอบสถานะจาก API ล่าสุด | `[data-testid="btn-admin-ocr-refresh-ai-status"]` |
| span | Gemini (gemini-4-hydrogen): พร้อมใช้งาน | `[data-testid="admin-ocr-provider-status-gemini"]` |
| span | Claude (claude-haiku-5-5): ไม่ได้ตั้งค่า Key | `[data-testid="admin-ocr-provider-status-claude"]` |
| div | ระบบซื้อเครดิต OCR ฝั่งหน้าร้าน ปิดชั่วคราว (Beta) | `[data-testid="admin-ocr-feature-flags-bar"]` |
| span | ปิดชั่วคราว (Beta) | `[data-testid="admin-ocr-credit-purchase-status-badge"]` |
| button | เปิดให้ร้านซื้อเครดิต | `[data-testid="btn-admin-ocr-toggle-credit-purchase"]` |
| div | เลือกบริษัท: Select... จากวันที่: ถึงวันที่: กรองข | `[data-testid="admin-ocr-dashboard-filter-panel"]` |
| form | เลือกบริษัท: Select... จากวันที่: ถึงวันที่: กรองข | `[data-testid="admin-ocr-dashboard-filter-form"]` |
| div | Select... | `[data-testid="select-admin-ocr-dashboard-company"]` |
| input:text | YYYY-MM-DD | `[data-testid="input-admin-ocr-dashboard-from-date"]` |
| button | [ไอคอน icon-calendar] | `button:has(i.icon-calendar)` |
| input:text | YYYY-MM-DD | `[data-testid="input-admin-ocr-dashboard-to-date"]` |
| button | [ไอคอน icon-calendar] | `button:has(i.icon-calendar)` |
| button | กรองข้อมูล | `[data-testid="btn-admin-ocr-dashboard-search"]` |
| button | รีเซ็ต | `[data-testid="btn-admin-ocr-dashboard-reset"]` |
| div | ค่าเฉลี่ยต่อเอกสาร 12,095 Tokens / ใบ โควตาฟรีเริ่ | `[data-testid="admin-ocr-ai-ref-below-filter"]` |
| span | 12,095 Tokens / ใบ | `[data-testid="admin-ocr-avg-ai-cost-per-credit"]` |
| div | รายได้แพ็กเกจ OCR รวม (รวม VAT) ฿3,724.67 ก่อนภาษี | `[data-testid="admin-ocr-gr-kpi-row"]` |
| div | รายได้แพ็กเกจ OCR รวม (รวม VAT) ฿3,724.67 ก่อนภาษี | `[data-testid="admin-ocr-kpi-revenue"]` |
| div | ฿3,724.67 | `[data-testid="admin-ocr-kpi-revenue-value"]` |
| div | การใช้งานเครดิต OCR ทั้งระบบ 263 เครดิตที่ใช้ เดือ | `[data-testid="admin-ocr-kpi-credits-overview"]` |
| div | เอกสาร OCR ทั้งหมดในระบบ 178 ใบ (301 หน้า) สำเร็จ  | `[data-testid="admin-ocr-kpi-docs"]` |
| div | 178 ใบ (301 หน้า) | `[data-testid="admin-ocr-kpi-docs-value"]` |
| div | ความแม่นยำ OCR & ช่องทางอัปโหลด 87.5% Accuracy ช่อ | `[data-testid="admin-ocr-kpi-accuracy"]` |
| div | 87.5% Accuracy | `[data-testid="admin-ocr-kpi-accuracy-value"]` |
| div | การใช้งาน AI สะสมรวม (Tokens) 2,152,899 tok Prompt | `[data-testid="admin-ocr-gr-kpi-row-2"]` |
| div | การใช้งาน AI สะสมรวม (Tokens) 2,152,899 tok Prompt | `[data-testid="admin-ocr-kpi-ai-cost"]` |
| div | 2,152,899 tok | `[data-testid="admin-ocr-kpi-ai-cost-value"]` |
| div | ประสิทธิภาพการประมวลผล AI Runs 273 Runs (~8.93s/ru | `[data-testid="admin-ocr-kpi-ai-runs"]` |
| div | อัตราจับคู่สินค้าอัตโนมัติ (Matching) 80.8% (929/1 | `[data-testid="admin-ocr-kpi-matching"]` |
| div | คลังความจำจับคู่สินค้า & ต้นทุน AI 257 คู่คำศัพท์  | `[data-testid="admin-ocr-kpi-mappings-memory"]` |
| div | การใช้งานแยกตามโมเดล Provider / Model Runs (สำเร็จ | `[data-testid="admin-ocr-provider-breakdown-panel"]` |
| table | Provider / Model Runs (สำเร็จ) Tokens รวม เฉลี่ย t | `[data-testid="admin-ocr-provider-breakdown-table"]` |
| div | การใช้งานแยกตามขั้นตอน ขั้นตอน (Purpose) Runs Prom | `[data-testid="admin-ocr-purpose-breakdown-panel"]` |
| table | ขั้นตอน (Purpose) Runs Prompt / Output Tokens รวม  | `[data-testid="admin-ocr-purpose-breakdown-table"]` |
| div | ยอดขายแพ็กเกจ เฉลี่ยต่อ 1 เครดิต: 12,095 Tokens แพ | `[data-testid="admin-ocr-pkg-ai-cost-ref-panel"]` |
| table | แพ็คเกจ เครดิต ยอดรวม VAT Tokens ประมาณการ ขายแล้ว | `[data-testid="admin-ocr-dashboard-packages-table"]` |
| div | คำศัพท์จับคู่สินค้าที่ใช้บ่อย คำศัพท์จากใบส่งของ ( | `[data-testid="admin-ocr-top-mappings-panel"]` |
| table | คำศัพท์จากใบส่งของ (OCR) สินค้าในคลังที่จับคู่ หน่ | `[data-testid="admin-ocr-top-mappings-table"]` |