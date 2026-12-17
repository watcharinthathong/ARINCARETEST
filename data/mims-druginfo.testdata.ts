import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * ชุดข้อมูลทดสอบ MIMS Drug Information (MIMS API → DB → MedEx / POS)
 * อ้างอิง: docs/test-cases/Arincare_MIMS_DrugInfo_TestPlan.md (TP-MIMS-DRUGINFO-2026-01)
 *
 * ที่มา: dump จาก DB staging ที่ได้รับ 2026-11-26 (สร้าง 2026-11-09)
 *  - ตาราง mapping สินค้า ↔ MIMS: ครบ 17 แถว
 *  - ตาราง section เนื้อหา: ครบ 746 แถว (mapping 1–17) จาก data/mims/section01.csv
 *    คอลัมน์จริง: id, product_mims_mapping_id, tab, lang, heading, body, sort, created_at, updated_at
 * ชื่อคอลัมน์ของตาราง mapping อนุมานจากข้อมูล (ไม่มี schema) — ยืนยันกับ Dev
 *
 * snippet = 80 ตัวอักษรแรกของเนื้อหาหลัง render ใช้ assert ด้วย toContainText; เทียบ HTML เต็มใช้ body
 */

export type MimsType = 'GGPI' | 'Product' | 'GenericItem';
export type MimsSectionType = 'generic' | 'pils' | 'brief' | 'full';

export interface MimsMapping {
  id: number;
  productCode: string;
  mimsGuid: string;
  mimsType: MimsType;
  mimsName: string;            // ชื่อใน MIMS
  genericName: string | null;  // ชื่อสามัญ (หลายตัวยาคั่นด้วย ", ")
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface MimsSection {
  id: number;
  mappingId: number;
  type: MimsSectionType;
  lang: string;                // '' = ไม่ระบุ, 'en' = pils
  title: string;
  sortOrder: number;
  body: string;                // HTML ดิบตามที่เก็บใน DB
  text: string;                // body หลังตัด tag/แปลง entity
  snippet: string;             // 80 ตัวอักษรแรกของ text — ใช้ toContainText
  createdAt: string;
  updatedAt: string;
}

const T1 = '2026-11-09 13:53:14';
const T2 = '2026-11-09 13:53:15';

export const mimsMappings: MimsMapping[] = [
  { id: 1, productCode: 'PCO00248', mimsGuid: '{08BE72F8-30B2-40B3-B06C-D3A589F116AD}', mimsType: 'GGPI', mimsName: 'ampicillin 500mg Powder for Injection', genericName: 'AMPICILLIN', createdAt: T1, updatedAt: T1, deletedAt: null },
  { id: 2, productCode: 'PCO01174', mimsGuid: '{618B5411-6505-479F-92C7-1974CC2EDF3C}', mimsType: 'Product', mimsName: 'Cozaar FC tab 100 mg', genericName: 'LOSARTAN', createdAt: T1, updatedAt: T1, deletedAt: null },
  { id: 3, productCode: 'PCO15474', mimsGuid: '{397538C8-FC86-40A1-A956-BB6EECF4FA62}', mimsType: 'Product', mimsName: 'Cyclogest pessary 400 mg', genericName: null, createdAt: T1, updatedAt: T1, deletedAt: null },
  { id: 4, productCode: 'PCO00158-A', mimsGuid: '{DEEFE9E8-83F3-4A94-A736-A21BFCA80B31}', mimsType: 'Product', mimsName: 'Inderal tab 10 mg', genericName: null, createdAt: T1, updatedAt: T1, deletedAt: null },
  { id: 5, productCode: 'PCO02713', mimsGuid: '{A229DE8D-8337-4809-B072-7149BC2FBC78}', mimsType: 'Product', mimsName: 'Lanoxin PG elixir 50 mcg/mL', genericName: 'DIGOXIN', createdAt: T1, updatedAt: T1, deletedAt: null },
  { id: 6, productCode: 'PCO03073', mimsGuid: '{4F076FE6-EE7A-4C67-A0AD-9793C19871AC}', mimsType: 'GenericItem', mimsName: 'metroNIDAZOLE injectable solution', genericName: 'METRONIDAZOLE', createdAt: T1, updatedAt: T1, deletedAt: null },
  { id: 7, productCode: 'PCO14311', mimsGuid: '{71C437F8-74FE-4854-AC97-E73C77077159}', mimsType: 'GenericItem', mimsName: 'ondansetron hydrochloride Oral Tablet', genericName: 'ONDANSETRON', createdAt: T1, updatedAt: T1, deletedAt: null },
  { id: 8, productCode: 'PCO03742', mimsGuid: '{676A39F3-4D93-4A57-A920-CB551B0EA79A}', mimsType: 'Product', mimsName: 'Orfarin tab 3 mg', genericName: null, createdAt: T1, updatedAt: T1, deletedAt: null },
  { id: 9, productCode: 'PCO12009', mimsGuid: '{302AF360-8004-4CC3-95C0-A4CBB8825367}', mimsType: 'Product', mimsName: 'Smecta powd for oral susp 3 g', genericName: 'DIOSMECTITE', createdAt: T1, updatedAt: T1, deletedAt: null },
  { id: 10, productCode: 'PCO11991', mimsGuid: '{B3E7530C-BE0B-590B-E034-080020E1DD8C}', mimsType: 'GGPI', mimsName: 'allopurinol 100mg Oral Tablet', genericName: 'ALLOPURINOL', createdAt: T1, updatedAt: T1, deletedAt: null },
  { id: 11, productCode: 'PCO10475', mimsGuid: '{D17AD0CE-5C3C-4C50-91D0-F34EC279CB13}', mimsType: 'Product', mimsName: 'Xylocaine 10% Pump Spray [Discontinued]', genericName: null, createdAt: T1, updatedAt: T1, deletedAt: null },
  { id: 12, productCode: 'PCO00259', mimsGuid: '{FB5FF774-533B-4BFE-9F0D-CDB7D84BB6E2}', mimsType: 'Product', mimsName: 'Anafranil Coated tab 25 mg', genericName: 'CLOMIPRAMINE, AMPICILLIN', createdAt: T1, updatedAt: T1, deletedAt: null },
  { id: 13, productCode: 'PCO17999', mimsGuid: '{9C83B346-F698-44AB-B0E7-D11D5A92C52F}', mimsType: 'Product', mimsName: 'CeleBREX cap 200 mg', genericName: 'CELECOXIB', createdAt: T1, updatedAt: T1, deletedAt: null },
  { id: 14, productCode: 'PCO01059', mimsGuid: '{EB9EFFD7-413C-4E88-ABF9-6A9A92C6267F}', mimsType: 'Product', mimsName: 'Co Aprovel 300/12.5 tab', genericName: 'HYDROCHLOROTHIAZIDE, IRBESARTAN, AMPICILLIN', createdAt: T2, updatedAt: T2, deletedAt: null },
  { id: 15, productCode: 'PCO17249', mimsGuid: '{1AD11399-2AF0-4EDF-8009-52968495E10D}', mimsType: 'Product', mimsName: 'Femoston 1/10 FC tab', genericName: null, createdAt: T2, updatedAt: T2, deletedAt: null },
  { id: 16, productCode: 'PCO09292', mimsGuid: '{CFE66993-A07C-4857-95C7-68A6092D9272}', mimsType: 'Product', mimsName: 'Nebilet tab 5 mg', genericName: null, createdAt: T2, updatedAt: T2, deletedAt: null },
  { id: 17, productCode: 'PCO04162', mimsGuid: '{2007058E-7360-48C1-9D9D-990D4C0689A0}', mimsType: 'Product', mimsName: 'Pulmicort turbuhaler 100 mcg/dose', genericName: 'BUDESONIDE', createdAt: T2, updatedAt: T2, deletedAt: null },
];

// ตาราง section อ่านจาก data/mims/section01.csv (export จาก DB, 746 แถว, mapping 1–17)
// ponytail: CSV นี้ไม่ escape " ใน HTML (เช่น <div style="'padding-left:">) จึงใช้ csv parser ปกติไม่ได้ —
// แยกแถวด้วยรูปแบบท้ายแถว ,sort,"ts","ts" แทน; ถ้า export ใหม่แบบ escape ถูกต้องแล้วค่อยเปลี่ยนไปใช้ csv parser
const SECTION_CSV = resolve(process.cwd(), 'data/mims/section01.csv');
const ROW = /^(\d+),(\d+),(generic|pils|brief|full),(\w*),("[^"\n]*"|[^,\n]*),(.*?),(\d+),"([^"]+)","([^"]+)"\r?$/gms;
const unquote = (s: string) => (s.startsWith('"') && s.endsWith('"') ? s.slice(1, -1) : s);
const ENTITIES: Record<string, string> = { '&lt;': '<', '&gt;': '>', '&amp;': '&', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' };

/** HTML → ข้อความที่ผู้ใช้ควรเห็นบนจอ (ใช้ทำ snippet/text สำหรับ assert) */
export const htmlToText = (html: string) =>
  html
    .replace(/<br\s*\/?>|<\/(p|div|li|tr)>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&(lt|gt|amp|quot|#39|nbsp);/g, (m) => ENTITIES[m])
    .replace(/\s+/g, ' ')
    .trim();

export const mimsSections: MimsSection[] = [...readFileSync(SECTION_CSV, 'utf-8').split('\n').slice(1).join('\n').matchAll(ROW)].map(
  ([, id, mappingId, type, lang, title, body, sortOrder, createdAt, updatedAt]) => {
    const raw = unquote(body);
    const text = htmlToText(raw);
    return {
      id: +id, mappingId: +mappingId, type: type as MimsSectionType, lang, title: unquote(title),
      sortOrder: +sortOrder, body: raw, text, snippet: text.slice(0, 80), createdAt, updatedAt,
    };
  },
);

// ── Lookup helpers ──
export const mappingByCode = (code: string) => mimsMappings.find((m) => m.productCode === code)!;
export const sectionsOf = (mappingId: number, type?: MimsSectionType) =>
  mimsSections
    .filter((s) => s.mappingId === mappingId && (!type || s.type === type))
    .sort((a, b) => a.sortOrder - b.sortOrder);
export const section = (mappingId: number, type: MimsSectionType, title: string) =>
  mimsSections.find((s) => s.mappingId === mappingId && s.type === type && s.title === title)!;

// ══════════════════════════════════════════════════════════════════════════════
// ชุดข้อมูลตาม Test Case (อ้างอิง TC-ID ใน Excel)
// ══════════════════════════════════════════════════════════════════════════════

/** MX-03 / MX-04 / POS-03 — ค่าที่คาดหวังของ header + panel ข้อมูลยา */
export const expectedPanel = {
  ampicillin: {
    productCode: 'PCO00248',
    title: 'AMPICILLIN',
    genericName: 'AMPICILLIN',
    mimsName: 'ampicillin 500mg Powder for Injectable Solution',
    mimsClass: 'Penicillins',
    // หลัง re-sync 2026-12-15: MIMS ไม่ส่งหมวดหญิงตั้งครรภ์ → ซ่อนแถว, ATC มีค่าแล้ว
    pregnancyCategory: null as string | null,
    atc: 'J01CA01',
  },
  cozaar: {
    productCode: 'PCO01174',
    title: 'LOSARTAN',
    genericName: 'LOSARTAN',
    mimsName: 'Cozaar tab 100 mg',
    mimsClass: 'Angiotensin II Antagonists',
    pregnancyCategory: 'PO: Z (Angiotensin II receptor blockers are generally contraindicated' as string | null, // ขึ้นต้น (ค่าเต็มยาว)
    atc: 'C09CA01',
  },
};

/** DB-11 — ชื่อสามัญ NULL ทั้งที่ MIMS มีตัวยา (expectedGeneric ตรงกับ section Contents ใน CSV ทุกตัว) */
export const nullGenericCases = [
  { productCode: 'PCO15474', mimsName: 'Cyclogest pessary 400 mg', expectedGeneric: 'PROGESTERONE' },
  { productCode: 'PCO00158-A', mimsName: 'Inderal tab 10 mg', expectedGeneric: 'PROPRANOLOL' },
  { productCode: 'PCO03742', mimsName: 'Orfarin tab 3 mg', expectedGeneric: 'WARFARIN' },
  { productCode: 'PCO10475', mimsName: 'Xylocaine 10% Pump Spray [Discontinued]', expectedGeneric: 'LIDOCAINE' },
  { productCode: 'PCO17249', mimsName: 'Femoston 1/10 FC tab', expectedGeneric: 'ESTRADIOL, DYDROGESTERONE' },
  { productCode: 'PCO09292', mimsName: 'Nebilet tab 5 mg', expectedGeneric: 'NEBIVOLOL' },
];

/** DB-12 — ชื่อสามัญมีตัวยาเกิน (AMPICILLIN) */
export const wrongIngredientCases = [
  { productCode: 'PCO00259', actual: 'CLOMIPRAMINE, AMPICILLIN', expected: 'CLOMIPRAMINE' },
  { productCode: 'PCO01059', actual: 'HYDROCHLOROTHIAZIDE, IRBESARTAN, AMPICILLIN', expected: 'HYDROCHLOROTHIAZIDE, IRBESARTAN' },
];

/** DB-04 — map กับ MIMS product ที่เลิกผลิต */
export const discontinuedProduct = 'PCO10475';

/** DB-13 — product code มี suffix */
export const suffixProduct = { productCode: 'PCO00158-A', baseCode: 'PCO00158', mimsName: 'Inderal tab 10 mg' };

/** DB-14 — 1 สินค้าต่อ MIMS type, ชื่อตัวพิมพ์ปนต้องแสดงตรงตัว */
export const mimsTypeSamples: Record<MimsType, string> = {
  GGPI: 'PCO00248',
  Product: 'PCO01174',
  GenericItem: 'PCO03073',
};
export const mixedCaseNames = ['metroNIDAZOLE injectable solution', 'CeleBREX cap 200 mg'];

/** DB-15 — หัวข้อสะกดต่างกัน ต้องไปลง tab ปฏิกิริยาระหว่างยา ทั้งคู่ */
export const interactionSections = [
  { mappingId: 1, sectionId: 9, title: 'Drug Interacions', snippet: 'May reduce the efficacy of OC.' },
  { mappingId: 2, sectionId: 47, title: 'Drug Interactions', snippet: 'no drug interactions of clinical significance' },
  { mappingId: 2, sectionId: 60, title: 'Drug Interacions', snippet: 'May potentiate hypotensive effect' },
];

/** DB-16 — Contraindications ของ Cozaar 3 ชุดข้อความต่างกัน (MedEx กับ POS ต้องเลือกชุดเดียวกัน) */
export const cozaarContraindications = {
  brief: section(2, 'brief', 'Contraindications').snippet,
  full: section(2, 'full', 'Contraindications').snippet,
  generic: section(2, 'generic', 'Contraindications').snippet,
};

/** MX-08 — formatting: raw ใน DB → สิ่งที่ต้องเห็นบนจอ / สิ่งที่ห้ามเห็น */
export const formattingCases = [
  { sectionId: 2, raw: '<em>&lt;10 yr</em>', mustSee: '<10 yr', mustNotSee: '&lt;' },
  { sectionId: 2, raw: '<table>…<th>CrCl</th>…', mustSee: 'CrCl', mustNotSee: '<table>' },
  { sectionId: 2, raw: '<div style="\'padding-left:">', mustSee: 'Adult:', mustNotSee: 'padding-left' },
  { sectionId: 5, raw: 'β-lactam', mustSee: 'β-lactam', mustNotSee: 'Î²' },
  { sectionId: 40, raw: 'AT<sub>1</sub>', mustSee: 'AT1', mustNotSee: '<sub>' },
  { sectionId: 30, raw: 'HTN &amp; left ventricular', mustSee: 'HTN & left ventricular', mustNotSee: '&amp;' },
  { sectionId: 38, raw: "30 \\' s", mustSee: "30's", mustNotSee: "30 ' s" }, // OBS-17 — คาดว่า fail จนกว่าจะแก้
  { sectionId: 46, raw: '<font color=\'"\'>', mustSee: 'Please refer to MIMS website', mustNotSee: '<font' },
  { sectionId: 22, raw: '<ul><li>kidney disease</li>', mustSee: 'kidney disease', mustNotSee: '<li>' },
];

/** MX-18 — จับคู่สินค้าที่มีตัวยาเดียวกัน (ต้องอยู่ร้านเดียวกัน) */
export const sameIngredientCase = {
  source: 'PCO00248', // AMPICILLIN
  // ถ้า DB-12 ยืนยันว่า AMPICILLIN ใน 2 ตัวนี้ผิด → ต้องไม่ถูกแนะนำ
  mustNotSuggestIfFixed: ['PCO00259', 'PCO01059'],
  substringTraps: ['AMPICILLIN SODIUM', 'SULBACTAM, AMPICILLIN'], // ต้องเตรียมสินค้าเพิ่มบน staging
};

/** MX-19 — section ที่ไม่ตรงกับ 7 tabs (รอ Open Q13 ว่าซ่อนหรือแสดงที่ไหน) */
export const unmappedSectionTitles = [
  'Administration', 'Monitoring Parameters', 'Food Interaction', 'Lab Interference', 'Patient Counselling',
  'Storage', 'Packing/Presentation', 'Poison Schedule', 'ATC Classification and Code', 'Actions',
];

/** MX-20 — Ampicillin ไม่มี 'Indications' แยก, Cozaar มีทั้งสองแบบ */
export const indicationsCase = {
  ampicillin: { hasIndications: false, indicationsAndDosage: section(1, 'generic', 'Indications and Dosage').snippet },
  cozaar: {
    indications: section(2, 'generic', 'Indications').snippet,
    indicationsAndDosage: section(2, 'generic', 'Indications and Dosage').snippet,
  },
};

/** DB-17 — ลำดับหัวข้อที่ต้องเห็นใน Ampicillin (generic) */
export const ampicillinGenericOrder = sectionsOf(1, 'generic').map((s) => s.title);

/** MX-13 — disclaimer ต้องมี */
export const disclaimerSnippet = 'This information is independently developed by MIMS';
export const disclaimerThai = 'ข้อมูลจาก MIMS เป็นภาษาอังกฤษ ใช้ประกอบการพิจารณาของผู้ประกอบวิชาชีพเท่านั้น';

/** NF-03 — payload สำหรับ mock MIMS response (ห้ามใส่ใน DB ที่ใช้ร่วมกันโดยไม่แจ้ง Dev) */
export const xssPayloads = [
  '<script>window.__mimsXss=1</script>',
  '<img src=x onerror="window.__mimsXss=1">',
  '<div style="background:url(javascript:window.__mimsXss=1)">x</div>',
  '<a href="javascript:window.__mimsXss=1">click</a>',
];

// ══════════════════════════════════════════════════════════════════════════════
// เพิ่มจาก section01.csv ครบ 746 แถว
// ══════════════════════════════════════════════════════════════════════════════

/** DB-15 — ทุก mapping ที่มีชุด generic สะกด 'Drug Interacions' (16/16); ยาที่มีแค่ generic จะไม่มีหัวข้อสะกดถูกให้ fallback */
export const interactionOnlyTypoMappings = [1, 6, 7, 10] as const; // Ampicillin, metroNIDAZOLE, ondansetron, allopurinol

/** MX-21 — mapping ที่ไม่มีชุด generic → ไม่มี MIMS Class / Pregnancy Category ให้ panel */
export const noGenericSectionMapping = { mappingId: 15, productCode: 'PCO17249', mimsName: 'Femoston 1/10 FC tab' };
/** MX-21 — มี generic แต่ไม่มี Pregnancy Category */
export const noPregnancyCategoryMapping = { mappingId: 9, productCode: 'PCO12009' };
/** MX-04 — ค่า Pregnancy Category ที่ยาวผิดปกติ (ทดสอบ layout panel) */
export const longPregnancyCategory = { mappingId: 11, productCode: 'PCO10475', sectionId: 435 };

/** DB-18 — ATC หลายรหัสถูกต่อกันไม่มีตัวคั่น */
export const atcConcatenated = [
  { mappingId: 6, sectionId: 278, raw: 'metronidazolemetronidazolemetronidazolemetronidazolemetronidazole - (A01AB17J01XD01P01AB01G01AF01D06BX01)' },
  { mappingId: 17, sectionId: 723, raw: 'budesonidebudesonidebudesonidebudesonide - (R03BA02D07AC09R01AD05A07EA06)' },
];

/** MX-22 — เนื้อหาภาษามาเลย์ (pils/bm) ต้องไม่ขึ้นบนจอ */
export const malaySections = mimsSections.filter((s) => s.lang === 'bm');

/** MX-08 — section ที่มี artifact จากการ parse (' s, " 400 ", [W], <table style="'width:" height:>) */
export const artifactSectionIds = mimsSections
  .filter((s) => /\[W\]| ' s|" \d+ "|height:>/.test(s.body))
  .map((s) => s.id);
