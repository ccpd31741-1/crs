/**
 * ============================================================================
 * ระบบรวบรวมไฟล์และติดตามการรายงาน ชมส. ปีงบประมาณ พ.ศ. 2570
 * ไฟล์โมดูลเสริมที่ 15: JS_10_Bureau_Drilldown.js (ฉบับอัปเกรด v2 — ครบชุด + เชื่อมกราฟเจาะราย บก.)
 * หน้าที่:
 *   1. เปลี่ยนตารางสรุประดับ 10 บช. ในหน้า 5 (#summaryMainTableCard) ให้กดคลิกแถว บช.
 *      เพื่อคลี่แสดงรายละเอียดระดับ บก./ภ.จว. ใต้แถวนั้นได้ทันที (Expandable Drill-Down)
 *   2. กลุ่มที่ 1 — โหมดกรอกย่อยตรงคอลัมน์ + Hybrid Roll-Up (งานประจำ 6 ฟอร์ม: 1.1, 2, 3, 4, 5, 7
 *      และเอกสาร 4-1, 9-1, OTHER):
 *      - รองรับคอลัมน์ number, decimal, manual_total และคำนวณคอลัมน์ computed (sumOf / diffOf) สดทุกแถว บก.
 *      - เลือกหน่วยที่มียอดโพสต์สูงสุด (topDivision) ของ FORM_5 ขึ้นแถว บช. ให้อัตโนมัติ
 *      - พิมพ์ตัวเลขใน บก. -> คำนวณรวมยอดขึ้นแถว บช., แถวรวม ตร., การ์ด KPI และกราฟราย บก. สดทันที
 *      - หาก บช. ไหนยังไม่ได้กรอกย่อยราย บก. -> ยังพิมพ์เลขตรงแถว บช. ได้อิสระเหมือนเดิม (Hybrid)
 *      - บันทึกเฉพาะ บช. (00_Division_Summary -> ซิงก์ 00_Bureau_Summary), Smart Paste (อัปเดต/บวกสะสม),
 *        คีย์ลัด Enter/↑↓, ติ๊ก "0️⃣ ไม่มีเหตุ", เพิ่ม บก./หน่วยย่อยเอง และทวงงานราย บก. ส่ง LINE
 *   3. เชื่อมข้อมูลและสถานะการเจาะราย บช. (Chart Drill-Down Bridge) ให้หน้า 5 (JS_05) และหน้า 6 (JS_06):
 *      - คลิกกาง ▶ บช.น. ในตาราง -> สั่งกราฟหน้า 5 เจาะแสดง บก.น.1 – บก.น.9 ทันที
 *      - แคชข้อมูลราย บก. แบบรายฟอร์มและแบบรวมทั้งหมด ('ALL') เพื่อส่งให้หน้าผู้บริหาร (JS_06) วาดกราฟ บก.น.1–9 ได้เร็ว
 *   4. รองรับปุ่ม "▼ กางทุก บช. / ▲ พับทุก บช.", War-Room Dark Mode และการสั่งพิมพ์ A4
 * ============================================================================
 */

(function () {
  'use strict';

  // รายชื่อ บก./ภ.จว. มาตรฐานสำรองครบทั้ง 10 กองบัญชาการ (ใช้กรณี STATE.bureauDivisions ยังไม่พร้อม)
  const FALLBACK_BUREAU_DIVISIONS = {
    'บช.น.': ['บก.น.1', 'บก.น.2', 'บก.น.3', 'บก.น.4', 'บก.น.5', 'บก.น.6', 'บก.น.7', 'บก.น.8', 'บก.น.9'],
    'ภ.1':   ['ภ.จว.ชัยนาท', 'ภ.จว.นนทบุรี', 'ภ.จว.ปทุมธานี', 'ภ.จว.พระนครศรีอยุธยา', 'ภ.จว.ลพบุรี', 'ภ.จว.สมุทรปราการ', 'ภ.จว.สระบุรี', 'ภ.จว.สิงห์บุรี', 'ภ.จว.อ่างทอง'],
    'ภ.2':   ['ภ.จว.จันทบุรี', 'ภ.จว.ฉะเชิงเทรา', 'ภ.จว.ชลบุรี', 'ภ.จว.ตราด', 'ภ.จว.นครนายก', 'ภ.จว.ปราจีนบุรี', 'ภ.จว.ระยอง', 'ภ.จว.สระแก้ว'],
    'ภ.3':   ['ภ.จว.ชัยภูมิ', 'ภ.จว.นครราชสีมา', 'ภ.จว.บุรีรัมย์', 'ภ.จว.ยโสธร', 'ภ.จว.ศรีสะเกษ', 'ภ.จว.สุรินทร์', 'ภ.จว.อำนาจเจริญ', 'ภ.จว.อุบลราชธานี'],
    'ภ.4':   ['ภ.จว.กาฬสินธุ์', 'ภ.จว.ขอนแก่น', 'ภ.จว.นครพนม', 'ภ.จว.บึงกาฬ', 'ภ.จว.มหาสารคาม', 'ภ.จว.มุกดาหาร', 'ภ.จว.ร้อยเอ็ด', 'ภ.จว.เลย', 'ภ.จว.สกลนคร', 'ภ.จว.หนองคาย', 'ภ.จว.หนองบัวลำภู', 'ภ.จว.อุดรธานี'],
    'ภ.5':   ['ภ.จว.เชียงราย', 'ภ.จว.เชียงใหม่', 'ภ.จว.น่าน', 'ภ.จว.พะเยา', 'ภ.จว.แพร่', 'ภ.จว.แม่ฮ่องสอน', 'ภ.จว.ลำปาง', 'ภ.จว.ลำพูน'],
    'ภ.6':   ['ภ.จว.กำแพงเพชร', 'ภ.จว.ตาก', 'ภ.จว.นครสวรรค์', 'ภ.จว.พิจิตร', 'ภ.จว.พิษณุโลก', 'ภ.จว.เพชรบูรณ์', 'ภ.จว.สุโขทัย', 'ภ.จว.อุตรดิตถ์', 'ภ.จว.อุทัยธานี'],
    'ภ.7':   ['ภ.จว.กาญจนบุรี', 'ภ.จว.นครปฐม', 'ภ.จว.ประจวบคีรีขันธ์', 'ภ.จว.เพชรบุรี', 'ภ.จว.ราชบุรี', 'ภ.จว.สมุทรสงคราม', 'ภ.จว.สมุทรสาคร', 'ภ.จว.สุพรรณบุรี'],
    'ภ.8':   ['ภ.จว.กระบี่', 'ภ.จว.ชุมพร', 'ภ.จว.นครศรีธรรมราช', 'ภ.จว.พังงา', 'ภ.จว.ภูเก็ต', 'ภ.จว.ระนอง', 'ภ.จว.สุราษฎร์ธานี'],
    'ภ.9':   ['ภ.จว.ตรัง', 'ภ.จว.นราธิวาส', 'ภ.จว.ปัตตานี', 'ภ.จว.พัทลุง', 'ภ.จว.ยะลา', 'ภ.จว.สงขลา', 'ภ.จว.สตูล']
  };

  // แบบฟอร์มกลุ่มที่ 1: คอลัมน์ระดับ บช. และ บก./ภ.จว. ตรงกัน (กรอกและรวมยอดสดได้ทันที)
  const EDITABLE_DIV_FORMS = {
    FORM_1_1: true,
    FORM_2: true,
    FORM_3: true,
    FORM_4: true,
    FORM_5: true,
    FORM_7: true,
    DOC_4_1: true,
    DOC_9_1: true,
    OTHER: true
  };

  // สถานะภายในของโมดูล Drill-Down
  const DD = {
    initialized: false,
    styleInjected: false,
    isRendering: false,
    debounceTimer: null,
    currentStorageKey: '',
    // บช. ที่กำลังโฟกัสให้กราฟหน้า 5 เจาะดูราย บก./ภ.จว. (ค่าว่าง = ดูภาพรวม 10 บช.)
    chartDrillBureauByForm: {},
    // เก็บรายการ บช. ที่กำลังกางอยู่: { "storageFormKey": { "บช.น.": true } }
    expandedMap: {},
    // แคชข้อมูลราย บก. จากเซิร์ฟเวอร์ (00_Division_Summary): { "storageFormKey": { loaded: bool, loading: bool, bureaus: { "บช.น.": [rec...] } } }
    divCache: {},
    // สถานะโหลดข้อมูลทุกฟอร์มพร้อมกันสำหรับหน้าผู้บริหาร (JS_06)
    allDivsLoaded: false,
    allDivsLoading: false,
    allDivsWaiters: [],
    formWaiters: {},
    // ร่างข้อมูลที่กำลังแก้ไขอยู่ในหน้าจอ (ยังไม่กดบันทึก): { "storageFormKey||bureauName": [ { divisionName, data, isZeroReport, isCustom, dirty, ... } ] }
    drafts: {},
    // สถานะการบันทึกเฉพาะ บช.: { "storageFormKey||bureauName": true }
    savingMap: {},
    // สถานะยืนยันล้างข้อมูลย่อยแบบ 2 คลิก (ไม่ใช้ confirm()): { "storageFormKey||bureauName": timerId }
    clearConfirmTimers: {},
    // สถานะกำลังโหลดข้อมูลโครงการ (getProjectFormDetails): { "formKey__periodKey": true }
    projLoadingMap: {},
    // สถานะ Modal วาง Smart Paste เฉพาะ บช.
    pasteModalMounted: false,
    pasteTargetBureau: '',
    pasteMode: 'UPDATE' // 'UPDATE' | 'SUM'
  };

  // ==========================================================================
  // 1. สไตล์เฉพาะสำหรับตารางพับ–กาง (รองรับทั้งโหมดสว่าง, War-Room Dark และพิมพ์ A4)
  // ==========================================================================
  function injectDrilldownStyles() {
    if (DD.styleInjected || document.getElementById('crsDrilldownStyles')) return;
    const style = document.createElement('style');
    style.id = 'crsDrilldownStyles';
    style.textContent = `
      /* ปุ่มลูกศรพับ-กางหน้าชื่อกองบัญชาการ */
      .crs-dd-toggle-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 22px;
        height: 22px;
        border-radius: 6px;
        border: 1px solid #cbd5e1;
        background: #f8fafc;
        color: #1b316b;
        font-size: 10px;
        font-weight: 800;
        cursor: pointer;
        flex-shrink: 0;
        transition: all 0.16s ease;
        margin-right: 6px;
      }
      .crs-dd-toggle-btn:hover {
        background: #dbe6fe;
        border-color: #25428a;
        color: #0f1f4b;
      }
      .crs-dd-toggle-btn[data-expanded="true"] {
        background: #1b316b;
        border-color: #1b316b;
        color: #fbbf24;
      }

      /* ป้ายจำนวน บก. ที่ส่งแล้วใต้/ข้างชื่อ บช. */
      .crs-dd-count-pill {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        padding: 1px 6px;
        border-radius: 999px;
        font-size: 10px;
        font-weight: 700;
        line-height: 1.35;
        white-space: nowrap;
        cursor: pointer;
        margin-left: 5px;
      }
      .crs-dd-pill-done {
        background: #d1fae5;
        color: #065f46;
        border: 1px solid #6ee7b7;
      }
      .crs-dd-pill-partial {
        background: #dbeafe;
        color: #1e40af;
        border: 1px solid #93c5fd;
      }
      .crs-dd-pill-direct {
        background: #f1f5f9;
        color: #475569;
        border: 1px solid #cbd5e1;
      }
      .crs-dd-pill-empty {
        background: #f8fafc;
        color: #94a3b8;
        border: 1px dashed #cbd5e1;
      }

      /* ช่อง Input บนแถว บช. เมื่ออยู่ในโหมดรวมยอดอัตโนมัติจาก บก. (Hybrid Roll-Up) */
      .crs-dd-rollup-locked {
        background-color: #eef3ff !important;
        border-color: #93b4f5 !important;
        color: #0f1f4b !important;
        font-weight: 800 !important;
        cursor: not-allowed;
      }

      /* แถวลูก บก./ภ.จว. ที่กางออกมาใต้แถว บช. */
      tr.crs-dd-child-row td {
        background-color: #f8fbff !important;
        border-bottom: 1px solid #e2e8f0 !important;
        padding-top: 0.34rem !important;
        padding-bottom: 0.34rem !important;
      }
      tr.crs-dd-child-row:hover td {
        background-color: #eef5ff !important;
      }
      tr.crs-dd-child-row.crs-dd-child-dirty td {
        background-color: #fffbeb !important;
      }
      tr.crs-dd-child-row > td:first-child {
        box-shadow: inset 4px 0 0 #3b82f6 !important;
      }
      tr.crs-dd-child-row.crs-dd-child-dirty > td:first-child {
        box-shadow: inset 4px 0 0 #f59e0b !important;
      }
      tr.crs-dd-child-row.crs-dd-child-empty > td:first-child {
        box-shadow: inset 4px 0 0 #cbd5e1 !important;
      }

      /* แถบเครื่องมือท้ายกลุ่ม บก. ของแต่ละ บช. */
      tr.crs-dd-action-row td {
        background: linear-gradient(90deg, #eef3ff 0%, #f8fafc 100%) !important;
        border-bottom: 2px solid #93b4f5 !important;
        padding: 0.5rem 0.75rem !important;
      }

      /* แถวสรุปเจาะลึกสำหรับกลุ่มเอกสารโครงการฯ */
      tr.crs-dd-proj-panel-row td {
        background: #f8fafc !important;
        border-bottom: 2px solid #93b4f5 !important;
        padding: 0.75rem 0.9rem !important;
      }

      /* Input ภายในแถว บก. */
      .crs-dd-input {
        width: 100%;
        padding: 0.25rem 0.38rem;
        border-radius: 0.4rem;
        border: 1px solid #cbd5e1;
        background: #ffffff;
        font-size: 0.72rem;
        font-weight: 600;
        color: #0f172a;
        font-variant-numeric: tabular-nums;
      }
      .crs-dd-input:focus {
        border-color: #25428a;
        box-shadow: 0 0 0 2px rgba(37, 66, 138, 0.16);
        outline: none;
      }
      .crs-dd-input.crs-dd-input-num {
        text-align: right;
        min-width: 62px;
      }
      .crs-dd-input.crs-dd-input-total {
        background: #eff6ff;
        border-color: #93c5fd;
        color: #0f1f4b;
        font-weight: 800;
      }
      .crs-dd-input.crs-dd-input-dirty {
        background: #fef9c3 !important;
        border-color: #eab308 !important;
        color: #713f12 !important;
      }
      .crs-dd-comp-cell {
        background-color: #eff6ff !important;
        color: #0f1f4b;
        font-weight: 800;
        text-align: right;
        font-variant-numeric: tabular-nums;
        padding-right: 0.55rem !important;
      }

      /* War-Room Dark Mode Compatibility */
      body.war-room-dark .crs-dd-toggle-btn {
        background: #16223d;
        border-color: rgba(148, 163, 184, 0.35);
        color: #cbd5e1;
      }
      body.war-room-dark .crs-dd-toggle-btn[data-expanded="true"] {
        background: #fbbf24;
        border-color: #fbbf24;
        color: #0f1f4b;
      }
      body.war-room-dark tr.crs-dd-child-row td {
        background-color: #0c1730 !important;
        border-color: rgba(148, 163, 184, 0.16) !important;
        color: #e2e8f0 !important;
      }
      body.war-room-dark tr.crs-dd-child-row:hover td {
        background-color: #132245 !important;
      }
      body.war-room-dark tr.crs-dd-child-row.crs-dd-child-dirty td {
        background-color: rgba(217, 119, 6, 0.16) !important;
      }
      body.war-room-dark tr.crs-dd-action-row td,
      body.war-room-dark tr.crs-dd-proj-panel-row td {
        background: #111f3d !important;
        border-bottom-color: rgba(251, 191, 36, 0.45) !important;
      }
      body.war-room-dark .crs-dd-rollup-locked {
        background-color: rgba(37, 66, 138, 0.35) !important;
        border-color: rgba(147, 197, 253, 0.45) !important;
        color: #fde68a !important;
      }
      body.war-room-dark .crs-dd-input {
        background: #16223d !important;
        border-color: rgba(148, 163, 184, 0.3) !important;
        color: #f8fafc !important;
      }
      body.war-room-dark .crs-dd-comp-cell {
        background-color: rgba(37, 99, 235, 0.22) !important;
        color: #fde68a !important;
      }

      @media print {
        .crs-dd-toggle-btn,
        .crs-dd-action-row,
        .crs-dd-header-ctrls {
          display: none !important;
        }
        tr.crs-dd-child-row td {
          background-color: #ffffff !important;
        }
      }
    `;
    document.head.appendChild(style);
    DD.styleInjected = true;
  }

  // ==========================================================================
  // 2. ตัวช่วยกลาง (เข้าถึง STATE, Schema, ชนิดคอลัมน์, หน่วยงาน, แปลงตัวเลขไทย, GAS Bridge)
  // ==========================================================================
  function safeState() {
    try {
      return (typeof STATE !== 'undefined' && STATE) ? STATE : {};
    } catch (e) {
      return {};
    }
  }

  function safeIsGas() {
    try {
      if (typeof IS_GAS !== 'undefined') return Boolean(IS_GAS);
    } catch (e) {}
    return Boolean(window.google && window.google.script && window.google.script.run);
  }

  function safeToast(msg, type) {
    try {
      if (typeof showToast === 'function') {
        showToast(msg, type || 'info');
        return;
      }
    } catch (e) {}
    console.log('[BureauDrilldown]', msg);
  }

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escJs(str) {
    return String(str == null ? '' : str)
      .replace(/\\/g, '\\\\')
      .replace(/'/g, "\\'")
      .replace(/\r?\n/g, ' ');
  }

  function toArabicDigits(str) {
    const thai = '๐๑๒๓๔๕๖๗๘๙';
    return String(str == null ? '' : str).replace(/[๐-๙]/g, function (ch) {
      const idx = thai.indexOf(ch);
      return idx !== -1 ? String(idx) : ch;
    });
  }

  function isEditableNumCol(colType) {
    return colType === 'number' || colType === 'decimal' || colType === 'manual_total';
  }

  function isAnyNumCol(colType) {
    return colType === 'number' || colType === 'decimal' || colType === 'manual_total' || colType === 'computed';
  }

  function parseCleanNum(val, colType) {
    const cleaned = toArabicDigits(String(val == null ? '' : val)).replace(/,/g, '').trim();
    const num = Number(cleaned);
    if (isNaN(num)) return 0;
    return (colType === 'decimal') ? (Math.round(num * 100) / 100) : Math.round(num);
  }

  function computeColValForRow(dataObj, colDef) {
    const d = dataObj || {};
    if (!colDef) return 0;
    if (colDef.type === 'computed') {
      if (Array.isArray(colDef.diffOf) && colDef.diffOf.length >= 2) {
        return Math.round(((Number(d[colDef.diffOf[0]] || 0) || 0) - (Number(d[colDef.diffOf[1]] || 0) || 0)) * 100) / 100;
      }
      if (Array.isArray(colDef.sumOf)) {
        return Math.round(colDef.sumOf.reduce(function (acc, k) { return acc + (Number(d[k] || 0) || 0); }, 0) * 100) / 100;
      }
    }
    return Number(d[colDef.key] || 0) || 0;
  }

  function applyComputedToDataObj(schema, dataObj) {
    if (!schema || !Array.isArray(schema.columns) || !dataObj) return dataObj;
    schema.columns.forEach(function (c) {
      if (c.type === 'computed') {
        dataObj[c.key] = computeColValForRow(dataObj, c);
      }
    });
    return dataObj;
  }

  function formatComputedBadgeHtml(val, colDef) {
    const num = Number(val || 0) || 0;
    if (colDef && Array.isArray(colDef.diffOf)) {
      const sign = num > 0 ? '+' : '';
      const cls = num > 0 ? 'text-emerald-700' : (num < 0 ? 'text-rose-700' : 'text-slate-400');
      return '<span class="' + cls + '">' + sign + num.toLocaleString() + '</span>';
    }
    return '<span>' + num.toLocaleString() + '</span>';
  }

  function normDivKey(str) {
    return toArabicDigits(String(str == null ? '' : str))
      .replace(/กองบังคับการตำรวจนครบาล|ตำรวจภูธรจังหวัด|จังหวัด|จ\.|ภ\.จว\.|บก\.น\./g, function (m) {
        if (/บก\.น\.|กองบังคับการตำรวจนครบาล/.test(m)) return 'bkn';
        return '';
      })
      .replace(/\s+/g, '')
      .replace(/[.\-–—_()]/g, '')
      .toLowerCase();
  }

  function safeGetSchema(formKey) {
    try {
      if (typeof getFormSchemaByKey === 'function') return getFormSchemaByKey(formKey);
    } catch (e) {}
    const st = safeState();
    return (st.formSchemas && st.formSchemas[formKey]) ? st.formSchemas[formKey] : null;
  }

  function getDivisionsForBureau(bureauName) {
    const st = safeState();
    if (st.bureauDivisions && Array.isArray(st.bureauDivisions[bureauName]) && st.bureauDivisions[bureauName].length) {
      return st.bureauDivisions[bureauName].slice();
    }
    try {
      if (typeof DEFAULT_BUREAU_DIVISIONS !== 'undefined' && Array.isArray(DEFAULT_BUREAU_DIVISIONS[bureauName])) {
        return DEFAULT_BUREAU_DIVISIONS[bureauName].slice();
      }
    } catch (e) {}
    if (FALLBACK_BUREAU_DIVISIONS[bureauName]) {
      return FALLBACK_BUREAU_DIVISIONS[bureauName].slice();
    }
    return [];
  }

  function callGasPromise(fnName, arg1, arg2) {
    return new Promise(function (resolve, reject) {
      if (!safeIsGas()) {
        reject(new Error('DEMO_MODE'));
        return;
      }
      const runner = window.google.script.run
        .withSuccessHandler(function (res) { resolve(res); })
        .withFailureHandler(function (err) { reject(err || new Error('Server error')); });
      if (typeof runner[fnName] !== 'function') {
        reject(new Error('ไม่พบฟังก์ชัน ' + fnName));
        return;
      }
      if (arguments.length === 3) runner[fnName](arg1, arg2);
      else if (arguments.length === 2) runner[fnName](arg1);
      else runner[fnName]();
    });
  }

  function formatShortTime(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}:\d{2}))?/);
    if (!m) return s.slice(0, 16);
    const months = ['', 'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    const y = Number(m[3]);
    const be = String(y > 2400 ? y : (y + 543)).slice(-2);
    return Number(m[1]) + ' ' + (months[Number(m[2])] || m[2]) + ' ' + be + (m[4] ? (' ' + m[4]) : '');
  }

  function notifyDashboardRefresh() {
    try {
      if (typeof scheduleSummaryDashboardUpdate === 'function') {
        scheduleSummaryDashboardUpdate();
      } else if (typeof renderSummaryDashboardSection === 'function') {
        renderSummaryDashboardSection();
      }
    } catch (e) {}
  }

  // ==========================================================================
  // 3. ตรวจจับบริบทปัจจุบันของหน้า 5 (formKey / periodKey / storageFormKey)
  // ==========================================================================
  function detectSummaryContext() {
    const st = safeState();
    let formKey = '';

    const candidates = [
      st.summaryFormKey,
      st.activeSummaryForm,
      st.activeFormKey,
      st.currentSummaryForm,
      st.selectedSummaryForm,
      st.currentFormKey
    ];
    for (let i = 0; i < candidates.length; i++) {
      if (candidates[i] && safeGetSchema(candidates[i])) {
        formKey = candidates[i];
        break;
      }
    }

    if (!formKey) {
      const btns = document.querySelectorAll('#summaryFormTabs button');
      for (let i = 0; i < btns.length; i++) {
        const cls = btns[i].className || '';
        if (cls.indexOf('bg-navy-700') !== -1 || cls.indexOf('bg-navy-900') !== -1 || cls.indexOf('bg-amber-400') !== -1) {
          const oc = btns[i].getAttribute('onclick') || '';
          const m = oc.match(/['"]([A-Z0-9_]+)['"]/);
          if (m && safeGetSchema(m[1])) {
            formKey = m[1];
            break;
          }
        }
      }
    }
    if (!formKey) formKey = 'FORM_1_1';

    const schema = safeGetSchema(formKey);
    let periodKey = 'INIT';
    if (schema && schema.periodMode === 'SEMI_ANNUAL') {
      const btn12 = document.getElementById('semiPeriodBtn-12M');
      if (
        st.summarySemiPeriod === '12M' ||
        (btn12 && (btn12.className || '').indexOf('bg-indigo-700') !== -1) ||
        (btn12 && (btn12.className || '').indexOf('bg-navy-700') !== -1)
      ) {
        periodKey = '12M';
      } else {
        periodKey = '6M';
      }
    }

    const storageFormKey = (schema && schema.periodMode === 'SEMI_ANNUAL')
      ? (formKey + '__' + periodKey)
      : formKey;

    return {
      formKey: formKey,
      schema: schema,
      periodKey: periodKey,
      storageFormKey: storageFormKey,
      isEditableDivMode: Boolean(EDITABLE_DIV_FORMS[formKey]),
      isProjectDetailMode: !EDITABLE_DIV_FORMS[formKey]
    };
  }

  /**
   * ดึงชื่อ บช./หน่วย จากแถว <tr> ใน #summaryTableBody อย่างแม่นยำ (ตัดข้อความป้ายทั้งหมดออก)
   */
  function extractBureauNameFromRow(tr) {
    if (!tr || tr.getAttribute('data-crs-drilldown') === '1') return '';
    const cachedAttr = tr.getAttribute('data-crs-dd-bureau');
    if (cachedAttr) return cachedAttr;

    const unitAttr = tr.getAttribute('data-crs-unit');
    if (unitAttr) return unitAttr;

    const tds = tr.children;
    if (!tds || tds.length < 2) return '';
    const cell = tds[1];
    const clone = cell.cloneNode(true);
    clone.querySelectorAll('.crs-row-badge-wrap, .crs-dd-ui, button, span').forEach(function (n) {
      if (n.classList && (n.classList.contains('crs-row-badge-wrap') || n.classList.contains('crs-dd-ui') || n.textContent.indexOf('รายงาน 0') !== -1)) {
        n.remove();
      } else if (n.tagName === 'BUTTON') {
        n.remove();
      }
    });
    const text = String(clone.textContent || '')
      .replace(/ไม่มีเหตุ|N\/A|บันทึกแล้ว|กรอกยอดรวม|รายงาน 0/g, '')
      .trim()
      .split('\n')[0]
      .trim();
    if (!text || text.indexOf('รวมทั้ง') === 0) return '';
    return text;
  }

  /**
   * วิเคราะห์โครงสร้างคอลัมน์จริงของแถว บช. ใน #summaryTableBody
   * รองรับครบทั้งคอลัมน์กรอกข้อมูล (input/select) และคอลัมน์คำนวณอัตโนมัติ (computed td#sum-comp-...)
   */
  function inspectRowColumns(tr, schema) {
    const tds = Array.from(tr.children);
    const totalCols = tds.length;
    const cols = (schema && Array.isArray(schema.columns)) ? schema.columns : [];
    const mapped = new Array(totalCols).fill(null);
    const keyToTdIdx = {};
    const usedKeys = {};

    // ขั้นที่ 1: จับคู่แม่นยำจาก data-ckey / id="sum-comp-..." / oninput
    for (let c = 2; c < totalCols; c++) {
      const td = tds[c];
      // 1A) คอลัมน์คำนวณอัตโนมัติ (computed) จาก JS_04_Summary_Engine.js: id="sum-comp-{bIdx}-{key}"
      if (td.id && td.id.indexOf('sum-comp-') === 0) {
        const parts = td.id.split('-');
        const compKey = parts.slice(3).join('-');
        const matchedComp = cols.find(function (cd) { return cd.key === compKey && !usedKeys[cd.key]; });
        if (matchedComp) {
          mapped[c] = matchedComp;
          keyToTdIdx[matchedComp.key] = c;
          usedKeys[matchedComp.key] = true;
          continue;
        }
      }

      // 1B) คอลัมน์ที่มี input / select / textarea
      const inp = td.querySelector('input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]), select, textarea');
      if (!inp) continue;

      let matchedCol = null;
      const directKey = inp.dataset.ckey || inp.dataset.col || inp.dataset.key || inp.dataset.field || '';
      if (directKey) {
        matchedCol = cols.find(function (cd) { return cd.key === directKey && !usedKeys[cd.key]; });
      }
      if (!matchedCol) {
        const sig = [
          inp.getAttribute('oninput') || '',
          inp.getAttribute('onchange') || '',
          inp.id || '',
          inp.name || ''
        ].join(' ');
        for (let k = 0; k < cols.length; k++) {
          const cd = cols[k];
          if (usedKeys[cd.key]) continue;
          const rx = new RegExp("['\"_\\-]" + cd.key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + "(['\"_\\-]|$)");
          if (rx.test(sig)) {
            matchedCol = cd;
            break;
          }
        }
      }

      if (matchedCol) {
        mapped[c] = matchedCol;
        keyToTdIdx[matchedCol.key] = c;
        usedKeys[matchedCol.key] = true;
      }
    }

    // ขั้นที่ 2: จับคู่ตรงตำแหน่งสำหรับคอลัมน์ที่ยังตกหล่น (td[2 .. 2+cols.length-1] ตรงกับ schema.columns)
    for (let i = 0; i < cols.length; i++) {
      const tdIdx = 2 + i;
      if (tdIdx < totalCols && !mapped[tdIdx] && !usedKeys[cols[i].key]) {
        mapped[tdIdx] = cols[i];
        keyToTdIdx[cols[i].key] = tdIdx;
        usedKeys[cols[i].key] = true;
      }
    }

    const hasTrailingStatusCol = (totalCols > 2 + cols.length);

    return {
      totalCols: totalCols,
      colByTdIdx: mapped,
      keyToTdIdx: keyToTdIdx,
      hasTrailingStatusCol: hasTrailingStatusCol
    };
  }

  // ==========================================================================
  // 4. จัดการแคช & โหลดข้อมูลราย บก./ภ.จว. จาก Google Sheets (00_Division_Summary)
  // ==========================================================================
  function ensureDivCacheSlot(storageFormKey) {
    if (!DD.divCache[storageFormKey]) {
      DD.divCache[storageFormKey] = {
        loaded: false,
        loading: false,
        bureaus: {}
      };
    }
    return DD.divCache[storageFormKey];
  }

  function flushFormWaiters(storageFormKey) {
    const list = DD.formWaiters[storageFormKey];
    if (!Array.isArray(list) || !list.length) return;
    DD.formWaiters[storageFormKey] = [];
    list.forEach(function (fn) {
      try { if (typeof fn === 'function') fn(); } catch (e) {}
    });
  }

  /**
   * โหลดข้อมูลราย บก./ภ.จว. ของแบบฟอร์มที่ระบุ (ใช้ได้ทั้งจากหน้า 5 และหน้า 6)
   */
  function ensureDivisionsLoaded(storageFormKey, onLoadedCb) {
    if (!storageFormKey) {
      if (typeof onLoadedCb === 'function') onLoadedCb();
      return;
    }
    const baseFk = String(storageFormKey).split('__')[0];
    if (!EDITABLE_DIV_FORMS[baseFk]) {
      if (typeof onLoadedCb === 'function') onLoadedCb();
      return;
    }

    const slot = ensureDivCacheSlot(storageFormKey);
    if (slot.loaded) {
      if (typeof onLoadedCb === 'function') onLoadedCb();
      return;
    }

    if (typeof onLoadedCb === 'function') {
      if (!DD.formWaiters[storageFormKey]) DD.formWaiters[storageFormKey] = [];
      DD.formWaiters[storageFormKey].push(onLoadedCb);
    }

    if (slot.loading) return;
    slot.loading = true;

    if (!safeIsGas()) {
      slot.loading = false;
      slot.loaded = true;
      flushFormWaiters(storageFormKey);
      return;
    }

    callGasPromise('getDivisionSummariesForForm', storageFormKey)
      .then(function (res) {
        slot.loading = false;
        slot.loaded = true;
        if (res && res.success && res.bureaus) {
          slot.bureaus = res.bureaus;
        }
        flushFormWaiters(storageFormKey);
        scheduleRefresh(40);
        notifyDashboardRefresh();
      })
      .catch(function (err) {
        slot.loading = false;
        console.warn('[BureauDrilldown] getDivisionSummariesForForm error:', err);
        flushFormWaiters(storageFormKey);
      });
  }

  /**
   * โหลดข้อมูลราย บก./ภ.จว. ของทุกแบบฟอร์มพร้อมกันครั้งเดียว (สำหรับหน้า 6: Executive Dashboard)
   */
  function ensureAllDivisionsLoaded(onLoadedCb) {
    if (DD.allDivsLoaded) {
      if (typeof onLoadedCb === 'function') onLoadedCb();
      return;
    }
    if (typeof onLoadedCb === 'function') {
      DD.allDivsWaiters.push(onLoadedCb);
    }
    if (DD.allDivsLoading) return;
    DD.allDivsLoading = true;

    const flushAll = function () {
      const cbs = DD.allDivsWaiters.slice();
      DD.allDivsWaiters = [];
      cbs.forEach(function (fn) {
        try { if (typeof fn === 'function') fn(); } catch (e) {}
      });
    };

    if (!safeIsGas()) {
      DD.allDivsLoading = false;
      DD.allDivsLoaded = true;
      Object.keys(EDITABLE_DIV_FORMS).forEach(function (fk) {
        const sl = ensureDivCacheSlot(fk);
        sl.loaded = true;
      });
      flushAll();
      return;
    }

    callGasPromise('getDivisionSummariesForForm', 'ALL')
      .then(function (res) {
        DD.allDivsLoading = false;
        DD.allDivsLoaded = true;
        const byForm = (res && res.success && res.byForm) ? res.byForm : {};
        Object.keys(EDITABLE_DIV_FORMS).forEach(function (fk) {
          const sl = ensureDivCacheSlot(fk);
          sl.loaded = true;
          sl.loading = false;
          sl.bureaus = byForm[fk] || sl.bureaus || {};
        });
        Object.keys(byForm).forEach(function (fk) {
          const sl = ensureDivCacheSlot(fk);
          sl.loaded = true;
          sl.loading = false;
          sl.bureaus = byForm[fk] || {};
        });
        flushAll();
      })
      .catch(function (err) {
        DD.allDivsLoading = false;
        console.warn('[BureauDrilldown] getDivisionSummariesForForm(ALL) error:', err);
        flushAll();
      });
  }

  function fetchDivisionSummariesIfNeeded(ctx) {
    if (!ctx || !ctx.isEditableDivMode) return;
    ensureDivisionsLoaded(ctx.storageFormKey);
  }

  function draftKey(storageFormKey, bureauName) {
    return storageFormKey + '||' + bureauName;
  }

  function rowHasDivContent(dataObj, isZeroReport) {
    if (isZeroReport) return true;
    if (!dataObj || typeof dataObj !== 'object') return false;
    if (dataObj._zeroReport) return true;
    const keys = Object.keys(dataObj);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (k.charAt(0) === '_') continue;
      const v = dataObj[k];
      if (typeof v === 'number') {
        if (!isNaN(v) && v !== 0) return true;
      } else {
        const s = String(v == null ? '' : v).trim();
        if (s !== '' && s !== '0') return true;
      }
    }
    return false;
  }

  /**
   * สร้างหรือดึงร่างข้อมูลราย บก./ภ.จว. สำหรับ บช. ที่เลือก (รวม บก. มาตรฐาน + บก. ที่บันทึกเพิ่มเอง)
   */
  function getOrBuildBureauDraft(ctx, bureauName) {
    const dk = draftKey(ctx.storageFormKey, bureauName);
    if (DD.drafts[dk]) return DD.drafts[dk];

    const slot = ensureDivCacheSlot(ctx.storageFormKey);
    const savedList = Array.isArray(slot.bureaus[bureauName]) ? slot.bureaus[bureauName] : [];
    const savedByName = {};
    savedList.forEach(function (rec) {
      savedByName[String(rec.divisionName || '').trim()] = rec;
    });

    const stdDivs = getDivisionsForBureau(bureauName);
    const cols = (ctx.schema && Array.isArray(ctx.schema.columns)) ? ctx.schema.columns : [];

    const makeEmptyData = function () {
      const obj = {};
      cols.forEach(function (c) {
        obj[c.key] = isAnyNumCol(c.type) ? 0 : '';
      });
      return obj;
    };

    const hydrateData = function (rec) {
      const dataObj = makeEmptyData();
      if (rec && rec.data) {
        cols.forEach(function (c) {
          if (c.type === 'computed') return;
          const val = rec.data[c.key];
          if (isEditableNumCol(c.type)) {
            dataObj[c.key] = parseCleanNum(val, c.type);
          } else {
            dataObj[c.key] = String(val != null ? val : '');
          }
        });
      }
      applyComputedToDataObj(ctx.schema, dataObj);
      return dataObj;
    };

    const rows = [];
    const seen = {};

    stdDivs.forEach(function (divName) {
      seen[divName] = true;
      const rec = savedByName[divName] || null;
      const isZero = Boolean(rec && (rec.isZeroReport || (rec.data && rec.data._zeroReport)));
      rows.push({
        divisionName: divName,
        data: hydrateData(rec),
        isZeroReport: isZero,
        isCustom: false,
        savedInDb: Boolean(rec),
        updatedAt: rec ? (rec.updatedAt || '') : '',
        changeType: rec ? (rec.changeType || '') : '',
        dirty: false
      });
    });

    // ต่อท้าย บก./หน่วยย่อย ที่เจ้าหน้าที่เคยเพิ่มเอง (ไม่อยู่ในรายชื่อมาตรฐาน)
    savedList.forEach(function (rec) {
      const dn = String(rec.divisionName || '').trim();
      if (!dn || seen[dn]) return;
      seen[dn] = true;
      rows.push({
        divisionName: dn,
        data: hydrateData(rec),
        isZeroReport: Boolean(rec.isZeroReport || (rec.data && rec.data._zeroReport)),
        isCustom: true,
        savedInDb: true,
        updatedAt: rec.updatedAt || '',
        changeType: rec.changeType || '',
        dirty: false
      });
    });

    DD.drafts[dk] = rows;
    return rows;
  }

  /**
   * ตรวจสอบว่า บช. นี้มีข้อมูลราย บก. (ทั้งที่บันทึกแล้วหรือกำลังพิมพ์ร่าง) หรือไม่
   */
  function getBureauDivisionStats(ctx, bureauName) {
    const dk = draftKey(ctx.storageFormKey, bureauName);
    const stdCount = getDivisionsForBureau(bureauName).length;
    if (DD.drafts[dk]) {
      const list = DD.drafts[dk];
      const filled = list.filter(function (r) { return rowHasDivContent(r.data, r.isZeroReport); }).length;
      const dirty = list.some(function (r) { return r.dirty; });
      return { filled: filled, total: Math.max(stdCount, list.length), hasDivData: filled > 0, hasDirty: dirty };
    }
    const slot = ensureDivCacheSlot(ctx.storageFormKey);
    const saved = Array.isArray(slot.bureaus[bureauName]) ? slot.bureaus[bureauName] : [];
    const filled = saved.filter(function (r) { return rowHasDivContent(r.data, r.isZeroReport); }).length;
    return { filled: filled, total: Math.max(stdCount, saved.length), hasDivData: filled > 0, hasDirty: false };
  }

  /**
   * API กลางสำหรับกราฟหน้า 5 (JS_05) และหน้า 6 (JS_06):
   * คืนรายการข้อมูลสดระดับ บก./ภ.จว. ของแบบฟอร์มและกองบัญชาการที่ร้องขอ
   */
  function getLiveDivisionRows(formKey, bureauName, periodKeyOpt) {
    const schema = safeGetSchema(formKey);
    const stdDivs = getDivisionsForBureau(bureauName);
    if (!schema || !bureauName) {
      return { loaded: true, loading: false, hasDivData: false, rows: [], stdDivisions: stdDivs };
    }
    const pk = (schema.periodMode === 'SEMI_ANNUAL')
      ? ((periodKeyOpt === '12M') ? '12M' : '6M')
      : 'INIT';
    const storageKey = (schema.periodMode === 'SEMI_ANNUAL') ? (formKey + '__' + pk) : formKey;

    if (!EDITABLE_DIV_FORMS[formKey]) {
      return { loaded: true, loading: false, hasDivData: false, rows: [], stdDivisions: stdDivs };
    }

    const slot = ensureDivCacheSlot(storageKey);
    const dk = draftKey(storageKey, bureauName);
    const hasDraft = Boolean(DD.drafts[dk]);

    if (!hasDraft && !slot.loaded) {
      return { loaded: false, loading: Boolean(slot.loading), hasDivData: false, rows: [], stdDivisions: stdDivs };
    }

    const ctx = { formKey: formKey, schema: schema, periodKey: pk, storageFormKey: storageKey, isEditableDivMode: true };
    const rows = getOrBuildBureauDraft(ctx, bureauName).map(function (r) {
      const clonedData = Object.assign({}, r.data);
      applyComputedToDataObj(schema, clonedData);
      return {
        divisionName: r.divisionName,
        data: clonedData,
        isZeroReport: Boolean(r.isZeroReport),
        isCustom: Boolean(r.isCustom),
        hasData: rowHasDivContent(clonedData, r.isZeroReport)
      };
    });

    const hasDivData = rows.some(function (r) { return r.hasData; });
    return {
      loaded: true,
      loading: false,
      hasDivData: hasDivData,
      rows: rows,
      stdDivisions: stdDivs
    };
  }

  // ==========================================================================
  // 5. โหมด Hybrid Roll-Up: รวมยอดจากแถว บก. ขึ้นแถว บช. -> อัปเดตกราฟ & KPI สด!
  // ==========================================================================
  function syncBureauRollupToParentRow(ctx, bureauName, triggerEvents) {
    const tbody = document.getElementById('summaryTableBody');
    if (!tbody || !ctx.schema) return;

    const parentTr = findParentBureauRow(tbody, bureauName);
    if (!parentTr) return;

    const colMap = inspectRowColumns(parentTr, ctx.schema);
    const stats = getBureauDivisionStats(ctx, bureauName);
    const cols = Array.isArray(ctx.schema.columns) ? ctx.schema.columns : [];

    // ถ้ายังไม่มีข้อมูลราย บก. เลย -> ปลดล็อกให้กรอกยอดรวมตรงแถว บช. ได้อิสระ (Hybrid)
    if (!stats.hasDivData) {
      cols.forEach(function (col) {
        if (col.type === 'computed') return;
        const tdIdx = colMap.keyToTdIdx[col.key];
        if (tdIdx == null) return;
        const inp = parentTr.children[tdIdx] && parentTr.children[tdIdx].querySelector('input, select, textarea');
        if (inp) {
          inp.readOnly = false;
          inp.classList.remove('crs-dd-rollup-locked');
          if (inp.dataset.crsRollupTitleSaved !== undefined) {
            inp.title = inp.dataset.crsRollupTitleSaved;
          }
        }
      });
      return;
    }

    // ถ้ามีข้อมูลราย บก. -> คำนวณรวมยอด (รวม manual_total และ computed) และล็อกช่องตัวเลขบนแถว บช.
    const draftRows = getOrBuildBureauDraft(ctx, bureauName);
    const filledRows = draftRows.filter(function (r) { return rowHasDivContent(r.data, r.isZeroReport); });
    const primaryKey = ctx.schema.primaryMetricKey || 'total';

    // หา บก. ยอดสูงสุดสำหรับคอลัมน์ชนิด division (เช่น FORM_5: หน่วยที่มียอดการโพสต์มากที่สุด)
    let bestTopDivName = '';
    let bestTopDivVal = -1;
    filledRows.forEach(function (r) {
      applyComputedToDataObj(ctx.schema, r.data);
      const pv = Number(r.data[primaryKey] || 0) || 0;
      const dn = String(r.divisionName || '').trim();
      if (dn && pv > bestTopDivVal) {
        bestTopDivVal = pv;
        bestTopDivName = dn;
      }
    });

    const rolledTotals = {};
    cols.forEach(function (col) {
      if (col.type === 'computed') return;
      const tdIdx = colMap.keyToTdIdx[col.key];
      if (tdIdx == null) return;
      const td = parentTr.children[tdIdx];
      const inp = td && td.querySelector('input, select, textarea');
      if (!inp) return;

      if (isEditableNumCol(col.type)) {
        let sum = 0;
        filledRows.forEach(function (r) {
          sum += Number(r.data[col.key] || 0) || 0;
        });
        const rounded = (col.type === 'decimal')
          ? Math.round(sum * 100) / 100
          : Math.round(sum);
        rolledTotals[col.key] = rounded;

        if (inp.dataset.crsRollupTitleSaved === undefined) {
          inp.dataset.crsRollupTitleSaved = inp.title || '';
        }
        inp.readOnly = true;
        inp.classList.add('crs-dd-rollup-locked');
        inp.title = 'รวมยอดอัตโนมัติจาก ' + filledRows.length + ' บก./ภ.จว. ด้านล่าง (คลิกแถวเพื่อแก้ไขราย บก.)';

        if (String(inp.value) !== String(rounded)) {
          inp.value = String(rounded);
          if (triggerEvents) {
            inp.dispatchEvent(new Event('input', { bubbles: true }));
          }
        }
      } else if (col.type === 'division') {
        if (bestTopDivVal > 0 && bestTopDivName) {
          if (inp.dataset.crsRollupTitleSaved === undefined) {
            inp.dataset.crsRollupTitleSaved = inp.title || '';
          }
          inp.readOnly = true;
          inp.classList.add('crs-dd-rollup-locked');
          inp.title = 'เลือกอัตโนมัติจาก บก. ที่มียอดสูงสุด (' + bestTopDivName + ')';
          if (String(inp.value) !== bestTopDivName) {
            inp.value = bestTopDivName;
            if (triggerEvents) {
              inp.dispatchEvent(new Event('input', { bubbles: true }));
            }
          }
        }
      } else if (col.key === 'note') {
        const summaryNote = 'รวมจาก ' + filledRows.length + ' บก./ภ.จว.';
        if (triggerEvents && !String(inp.value || '').trim()) {
          inp.value = summaryNote;
          inp.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }
    });

    // อัปเดตคอลัมน์ computed บนแถวแม่ด้วย (กรณีไม่ได้ triggerEvents เพื่อไม่ให้ค้างค่าเก่า)
    if (!triggerEvents) {
      applyComputedToDataObj(ctx.schema, rolledTotals);
      cols.forEach(function (col) {
        if (col.type !== 'computed') return;
        const tdIdx = colMap.keyToTdIdx[col.key];
        if (tdIdx == null) return;
        const td = parentTr.children[tdIdx];
        if (td) td.innerHTML = formatComputedBadgeHtml(rolledTotals[col.key], col);
      });
    }
  }

  function findParentBureauRow(tbody, bureauName) {
    if (!tbody) return null;
    const rows = Array.from(tbody.children);
    for (let i = 0; i < rows.length; i++) {
      const tr = rows[i];
      if (tr.getAttribute('data-crs-drilldown') === '1') continue;
      if (extractBureauNameFromRow(tr) === bureauName) return tr;
    }
    return null;
  }

  // ==========================================================================
  // 6. เรนเดอร์แถวลูก บก./ภ.จว. สำหรับ "กลุ่มที่ 1: โหมดกรอกย่อยตรงคอลัมน์"
  // ==========================================================================
  function renderEditableDivisionRowsAfter(parentTr, ctx, bureauName) {
    const colMap = inspectRowColumns(parentTr, ctx.schema);
    const totalCols = colMap.totalCols;
    const dk = draftKey(ctx.storageFormKey, bureauName);
    const slot = ensureDivCacheSlot(ctx.storageFormKey);
    const isSaving = Boolean(DD.savingMap[dk]);

    // หากกำลังโหลดข้อมูลจากชีตครั้งแรก ให้แสดงแถวโหลดสั้นๆ
    if (slot.loading && !slot.loaded && !DD.drafts[dk]) {
      const loadTr = document.createElement('tr');
      loadTr.className = 'crs-dd-action-row';
      loadTr.setAttribute('data-crs-drilldown', '1');
      loadTr.setAttribute('data-crs-tracker-ui', '1');
      loadTr.setAttribute('data-crs-dd-parent', bureauName);
      loadTr.innerHTML = `<td colspan="${totalCols}" class="text-center text-xs text-navy-800 font-bold py-3">⏳ กำลังโหลดข้อมูลราย บก./ภ.จว. ของ ${escHtml(bureauName)}...</td>`;
      parentTr.insertAdjacentElement('afterend', loadTr);
      return;
    }

    const draftRows = getOrBuildBureauDraft(ctx, bureauName);
    const frag = document.createDocumentFragment();
    let dirtyCount = 0;
    let filledCount = 0;

    draftRows.forEach(function (rowObj, rIdx) {
      applyComputedToDataObj(ctx.schema, rowObj.data);
      const hasVal = rowHasDivContent(rowObj.data, rowObj.isZeroReport);
      if (hasVal) filledCount++;
      if (rowObj.dirty) dirtyCount++;

      const isLast = (rIdx === draftRows.length - 1);
      const branch = isLast ? '└─' : '├─';
      const tr = document.createElement('tr');
      tr.className = 'crs-dd-child-row' +
        (rowObj.dirty ? ' crs-dd-child-dirty' : (!hasVal ? ' crs-dd-child-empty' : ''));
      tr.setAttribute('data-crs-drilldown', '1');
      tr.setAttribute('data-crs-tracker-ui', '1');
      tr.setAttribute('data-crs-dd-parent', bureauName);
      tr.setAttribute('data-crs-dd-idx', String(rIdx));

      // สถานะป้ายสั้นของแต่ละ บก.
      let statusPill = '<span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">⭕ ยังไม่ส่ง</span>';
      if (rowObj.dirty) {
        statusPill = '<span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">⚡ รอบันทึก</span>';
      } else if (rowObj.isZeroReport && hasVal) {
        statusPill = '<span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 border border-sky-200">0️⃣ ไม่มีเหตุ</span>';
      } else if (hasVal) {
        if (rowObj.changeType === 'NEW') {
          statusPill = '<span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300">🆕 ใหม่</span>';
        } else if (rowObj.changeType === 'UPDATED') {
          statusPill = '<span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">✏️ แก้ไข</span>';
        } else {
          statusPill = '<span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">✓ ส่งแล้ว</span>';
        }
      }

      const timeSub = rowObj.updatedAt
        ? `<div class="text-[9px] text-slate-400 mt-0.5">${escHtml(formatShortTime(rowObj.updatedAt))}</div>`
        : '';

      const zeroBtnCls = rowObj.isZeroReport
        ? 'bg-sky-600 text-white border-sky-600'
        : 'bg-white hover:bg-sky-50 text-slate-500 border-slate-300';

      const tdsHtml = [];

      // td[0]: ลำดับย่อย (1, 2, ...)
      tdsHtml.push(`<td class="sticky-col-1 text-center text-[10px] font-mono text-slate-400 select-none">${rIdx + 1}</td>`);

      // td[1]: ชื่อ บก./ภ.จว. + ปุ่มลบ (เฉพาะหน่วยเพิ่มเอง)
      const nameWidget = rowObj.isCustom
        ? `<input type="text" value="${escHtml(rowObj.divisionName)}"
            placeholder="ระบุชื่อ บก./หน่วยย่อย..."
            onchange="CRSBureauDrilldown.onDivNameChange('${escJs(bureauName)}',${rIdx},this.value)"
            class="crs-dd-input !w-36 !py-0.5 font-bold text-navy-900" />`
        : `<span class="font-bold text-slate-800 text-xs">${escHtml(rowObj.divisionName)}</span>`;

      const inlineControlsInName = !colMap.hasTrailingStatusCol
        ? `<div class="flex items-center gap-1 shrink-0 no-print">
             ${statusPill}
             <button type="button" onclick="CRSBureauDrilldown.toggleZeroReport('${escJs(bureauName)}',${rIdx})"
               title="ติ๊ก/ยกเลิก 'ไม่มีเหตุ / รายงาน 0'"
               class="px-1.5 py-0.5 rounded text-[9px] font-bold border transition ${zeroBtnCls}">0️⃣</button>
             ${rowObj.isCustom
               ? `<button type="button" onclick="CRSBureauDrilldown.removeCustomDivRow('${escJs(bureauName)}',${rIdx})"
                   title="ลบหน่วยย่อยนี้"
                   class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 transition">&times;</button>`
               : ''}
           </div>`
        : (rowObj.isCustom
          ? `<button type="button" onclick="CRSBureauDrilldown.removeCustomDivRow('${escJs(bureauName)}',${rIdx})"
               title="ลบหน่วยย่อยนี้"
               class="no-print px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 transition">&times;</button>`
          : '');

      tdsHtml.push(`
        <td class="sticky-col-2 whitespace-nowrap">
          <div class="flex items-center justify-between gap-1.5 pl-2.5">
            <div class="flex items-center gap-1 min-w-0">
              <span class="text-slate-400 font-mono text-xs select-none">${branch}</span>
              ${nameWidget}
            </div>
            ${inlineControlsInName}
          </div>
        </td>
      `);

      // td[2..totalCols-1]: ช่องกรอก / ช่องคำนวณอัตโนมัติ / ช่องสถานะท้ายแถว ตรงคอลัมน์แม่ทุกช่อง
      for (let c = 2; c < totalCols; c++) {
        // คอลัมน์สุดท้ายของตาราง (สถานะ / อัปเดต)
        if (colMap.hasTrailingStatusCol && c === totalCols - 1 && !colMap.colByTdIdx[c]) {
          tdsHtml.push(`
            <td class="text-center whitespace-nowrap">
              <div class="inline-flex items-center gap-1">
                ${statusPill}
                <button type="button"
                  onclick="CRSBureauDrilldown.toggleZeroReport('${escJs(bureauName)}',${rIdx})"
                  title="ติ๊ก/ยกเลิก 'ไม่มีเหตุ / รายงาน 0' (นับว่า บก. นี้ส่งรายงานแล้วแม้ตัวเลขเป็น 0)"
                  class="no-print px-1.5 py-0.5 rounded text-[9px] font-bold border transition ${zeroBtnCls}">0️⃣</button>
              </div>
              ${timeSub}
            </td>
          `);
          continue;
        }

        const colDef = colMap.colByTdIdx[c];
        if (!colDef) {
          tdsHtml.push('<td class="text-center text-[10px] text-slate-300">—</td>');
          continue;
        }

        const k = colDef.key;

        // 1) คอลัมน์คำนวณอัตโนมัติ (computed เช่น total, resolved, increased, dutyTotal)
        if (colDef.type === 'computed') {
          const compVal = computeColValForRow(rowObj.data, colDef);
          tdsHtml.push(`
            <td class="crs-dd-comp-cell" data-dd-comp="${escHtml(bureauName)}|${rIdx}|${escHtml(k)}">
              ${formatComputedBadgeHtml(compVal, colDef)}
            </td>
          `);
          continue;
        }

        // 2) คอลัมน์ชนิด division (เช่น FORM_5: หน่วยที่มียอดการโพสต์มากที่สุด -> คำนวณอัตโนมัติขึ้นแถวแม่)
        if (colDef.type === 'division') {
          tdsHtml.push('<td class="text-center text-[10px] text-slate-400 select-none" title="ระบบจัดอันดับหน่วยโพสต์สูงสุดขึ้นแถว บช. อัตโนมัติ">อัตโนมัติ</td>');
          continue;
        }

        // 3) คอลัมน์ตัวเลข (number, decimal, manual_total)
        const dirtyCls = rowObj.dirty ? ' crs-dd-input-dirty' : '';
        if (isEditableNumCol(colDef.type)) {
          const val = rowObj.data[k] != null ? rowObj.data[k] : 0;
          const totalCls = (colDef.type === 'manual_total') ? ' crs-dd-input-total' : '';
          tdsHtml.push(`
            <td>
              <input type="number" ${colDef.type === 'decimal' ? 'step="0.01"' : 'step="1"'} min="0"
                value="${escHtml(val)}"
                data-dd-bureau="${escHtml(bureauName)}"
                data-dd-row="${rIdx}"
                data-dd-col="${escHtml(k)}"
                oninput="CRSBureauDrilldown.onDivCellInput('${escJs(bureauName)}',${rIdx},'${escJs(k)}',this.value,this)"
                onkeydown="CRSBureauDrilldown.onDivCellKeyDown(event,'${escJs(bureauName)}',${rIdx},'${escJs(k)}')"
                onpaste="CRSBureauDrilldown.onDivCellPaste(event,'${escJs(bureauName)}',${rIdx},'${escJs(k)}')"
                class="crs-dd-input crs-dd-input-num${totalCls}${dirtyCls}" />
            </td>
          `);
          continue;
        }

        // 4) คอลัมน์ข้อความ / ลิงก์
        const strVal = rowObj.data[k] != null ? rowObj.data[k] : '';
        tdsHtml.push(`
          <td>
            <input type="text"
              value="${escHtml(strVal)}"
              placeholder="${colDef.type === 'link' || colDef.key === 'fileLink' ? 'https://...' : ''}"
              data-dd-bureau="${escHtml(bureauName)}"
              data-dd-row="${rIdx}"
              data-dd-col="${escHtml(k)}"
              oninput="CRSBureauDrilldown.onDivCellInput('${escJs(bureauName)}',${rIdx},'${escJs(k)}',this.value,this)"
              onkeydown="CRSBureauDrilldown.onDivCellKeyDown(event,'${escJs(bureauName)}',${rIdx},'${escJs(k)}')"
              onpaste="CRSBureauDrilldown.onDivCellPaste(event,'${escJs(bureauName)}',${rIdx},'${escJs(k)}')"
              class="crs-dd-input min-w-[95px]${dirtyCls}" />
          </td>
        `);
      }

      tr.innerHTML = tdsHtml.join('');
      frag.appendChild(tr);
    });

    // แถบปุ่มควบคุมท้ายกลุ่ม บก. ของ บช. นี้
    const actionTr = document.createElement('tr');
    actionTr.className = 'crs-dd-action-row no-print';
    actionTr.setAttribute('data-crs-drilldown', '1');
    actionTr.setAttribute('data-crs-tracker-ui', '1');
    actionTr.setAttribute('data-crs-dd-parent', bureauName);

    const isConfirmingClear = Boolean(DD.clearConfirmTimers[dk]);
    const clearBtnHtml = (filledCount > 0 || (slot.bureaus[bureauName] && slot.bureaus[bureauName].length > 0))
      ? `<button type="button" ${isSaving ? 'disabled' : ''}
          onclick="CRSBureauDrilldown.clearBureauDivisions('${escJs(bureauName)}')"
          class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${
            isConfirmingClear
              ? 'bg-rose-600 text-white border-rose-600 animate-pulse'
              : 'bg-white hover:bg-rose-50 text-rose-700 border-rose-200'
          }">
          ${isConfirmingClear ? '⚠️ กดอีกครั้งเพื่อยืนยันล้างราย บก.' : '🗑️ ล้างข้อมูลย่อย (กรอกรวม บช.)'}
        </button>`
      : '';

    const activeDrillB = getActiveChartDrillBureau(ctx.formKey);
    const isChartFocused = (activeDrillB === bureauName);

    actionTr.innerHTML = `
      <td colspan="${totalCols}">
        <div class="flex flex-wrap items-center justify-between gap-2 pl-2">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="text-[11px] font-extrabold text-navy-900">🏛️ ${escHtml(bureauName)}:</span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold ${filledCount >= draftRows.length && draftRows.length > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-navy-800'}">
              ส่งแล้ว ${filledCount} / ${draftRows.length} บก.
            </span>
            ${isChartFocused
              ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200">📊 กราฟด้านบนกำลังแสดงราย บก. ของ ' + escHtml(bureauName) + '</span>'
              : `<button type="button" onclick="CRSBureauDrilldown.focusChartOnBureau('${escJs(bureauName)}')"
                   class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 transition">
                   📊 ดูกราฟราย บก. ของ ${escHtml(bureauName)}
                 </button>`}
            ${dirtyCount > 0
              ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-200 text-amber-950">แก้ไขค้าง ${dirtyCount} บก. (กดบันทึกด้านขวา)</span>`
              : ''}
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <button type="button" onclick="CRSBureauDrilldown.openPasteModal('${escJs(bureauName)}')"
              class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 transition">
              ⚡ วาง Excel ราย บก.
            </button>
            <button type="button" onclick="CRSBureauDrilldown.addCustomDivRow('${escJs(bureauName)}')"
              class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-white hover:bg-slate-100 text-navy-900 border border-slate-300 transition">
              + เพิ่ม บก./หน่วยย่อย
            </button>
            <button type="button" onclick="CRSBureauDrilldown.copyDivisionReminder('${escJs(bureauName)}')"
              class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 transition">
              📋 ทวงงาน บก. (LINE)
            </button>
            ${clearBtnHtml}
            <button type="button" ${isSaving ? 'disabled' : ''}
              onclick="CRSBureauDrilldown.saveBureauDivisions('${escJs(bureauName)}')"
              class="px-3.5 py-1.5 rounded-lg text-[11px] font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition disabled:opacity-50">
              ${isSaving ? '⏳ กำลังบันทึก...' : ('💾 บันทึก ' + escHtml(bureauName) + ' (ราย บก.)')}
            </button>
          </div>
        </div>
      </td>
    `;
    frag.appendChild(actionTr);

    parentTr.insertAdjacentElement('afterend', actionTr);
    const tempNodes = Array.from(frag.childNodes);
    tempNodes.forEach(function (node) {
      if (node !== actionTr) {
        parentTr.parentNode.insertBefore(node, actionTr);
      }
    });
  }

  // ==========================================================================
  // 7. การควบคุมโฟกัสกราฟเจาะราย บก./ภ.จว. สำหรับหน้า 5 (Chart Drill-Down State)
  // ==========================================================================
  function getActiveChartDrillBureau(formKeyOpt) {
    const ctx = detectSummaryContext();
    const fk = formKeyOpt || ctx.formKey;
    return String(DD.chartDrillBureauByForm[fk] || '').trim();
  }

  function setActiveChartDrillBureau(bureauName, formKeyOpt, silentOpt) {
    const ctx = detectSummaryContext();
    const fk = formKeyOpt || ctx.formKey;
    const cleanB = String(bureauName || '').trim();

    if (!cleanB) {
      delete DD.chartDrillBureauByForm[fk];
    } else {
      DD.chartDrillBureauByForm[fk] = cleanB;
      // หากเป็นกลุ่มที่ 1 และยังไม่โหลดข้อมูลราย บก. ของฟอร์มนี้ ให้โหลดทันที
      if (EDITABLE_DIV_FORMS[fk]) {
        const schema = safeGetSchema(fk);
        const pk = (schema && schema.periodMode === 'SEMI_ANNUAL') ? ctx.periodKey : 'INIT';
        const storageKey = (schema && schema.periodMode === 'SEMI_ANNUAL') ? (fk + '__' + pk) : fk;
        ensureDivisionsLoaded(storageKey, function () {
          notifyDashboardRefresh();
        });
      }
    }

    if (!silentOpt) {
      notifyDashboardRefresh();
      scheduleRefresh(30);
    }
  }

  function focusChartOnBureau(bureauName) {
    const ctx = detectSummaryContext();
    setActiveChartDrillBureau(bureauName, ctx.formKey, false);
    const dash = document.getElementById('summaryDashboardSection');
    if (dash && !dash.classList.contains('hidden') && dash.scrollIntoView) {
      dash.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  // ==========================================================================
  // 8. วงจรหลักตกแต่งตาราง 10 บช. (#summaryTableBody) + ปุ่มกาง/พับทั้งหมด
  // ==========================================================================
  function ensureTableHeaderExpandButtons(ctx) {
    const card = document.getElementById('summaryMainTableCard');
    if (!card) return;
    const badge = document.getElementById('summaryChangedBadge');
    const holder = badge ? badge.parentElement : null;
    if (!holder) return;

    let wrap = document.getElementById('crsDrilldownHeaderCtrls');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'crsDrilldownHeaderCtrls';
      wrap.className = 'crs-dd-header-ctrls inline-flex items-center gap-1';
      wrap.setAttribute('data-crs-tracker-ui', '1');
      holder.insertBefore(wrap, holder.firstChild);
    }

    const expObj = DD.expandedMap[ctx.storageFormKey] || {};
    const anyExpanded = Object.keys(expObj).some(function (k) { return expObj[k]; });

    wrap.innerHTML = `
      <button type="button" onclick="CRSBureauDrilldown.toggleExpandAll(${!anyExpanded})"
        title="${anyExpanded ? 'พับรายละเอียด บก./ภ.จว. ของทุก บช. กลับเป็นภาพรวม' : 'กางรายละเอียด บก./ภ.จว. ของทุก บช. พร้อมกัน'}"
        class="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-amber-200 border border-white/15 text-[11px] font-bold transition">
        ${anyExpanded ? '▲ พับทุก บช.' : '▼ กางดูราย บก. ทุก บช.'}
      </button>
    `;
  }

  function decorateBureauTable() {
    if (DD.isRendering) return;
    const viewSummary = document.getElementById('view-SUMMARY');
    const mainCard = document.getElementById('summaryMainTableCard');
    const tbody = document.getElementById('summaryTableBody');
    if (!viewSummary || viewSummary.classList.contains('hidden') || !tbody || (mainCard && mainCard.classList.contains('hidden'))) {
      return;
    }

    DD.isRendering = true;
    try {
      injectDrilldownStyles();
      const ctx = detectSummaryContext();
      DD.currentStorageKey = ctx.storageFormKey;

      if (ctx.isEditableDivMode) {
        fetchDivisionSummariesIfNeeded(ctx);
      }

      ensureTableHeaderExpandButtons(ctx);

      // ล้างแถวลูกเก่าออกก่อนเรนเดอร์ใหม่ให้ตรงสถานะล่าสุด
      Array.from(tbody.querySelectorAll('tr[data-crs-drilldown="1"]')).forEach(function (n) { n.remove(); });

      const parentRows = Array.from(tbody.children).filter(function (tr) {
        return tr.getAttribute('data-crs-drilldown') !== '1';
      });
      if (!parentRows.length) return;

      const expObj = DD.expandedMap[ctx.storageFormKey] || {};

      parentRows.forEach(function (tr) {
        const bureauName = extractBureauNameFromRow(tr);
        if (!bureauName) return;

        const hasDivisions = getDivisionsForBureau(bureauName).length > 0;
        if (!hasDivisions) return;

        tr.setAttribute('data-crs-dd-bureau', bureauName);
        const isExp = Boolean(expObj[bureauName]);

        const nameTd = tr.children[1];
        if (!nameTd) return;
        nameTd.querySelectorAll('.crs-dd-ui').forEach(function (n) { n.remove(); });

        // ปุ่มลูกศร ▶ / ▼
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'crs-dd-toggle-btn crs-dd-ui no-print';
        btn.setAttribute('data-expanded', isExp ? 'true' : 'false');
        btn.setAttribute('data-crs-tracker-ui', '1');
        btn.title = isExp
          ? ('คลิกเพื่อพับรายละเอียด บก./ภ.จว. ของ ' + bureauName)
          : ('คลิกเพื่อกางดูรายละเอียด บก./ภ.จว. และดูกราฟราย บก. ของ ' + bureauName);
        btn.textContent = isExp ? '▼' : '▶';
        btn.onclick = function (evt) {
          evt.stopPropagation();
          toggleBureauExpand(bureauName);
        };
        nameTd.insertBefore(btn, nameTd.firstChild);

        // ป้ายแสดงจำนวน บก. ที่ส่งแล้ว
        const pill = document.createElement('span');
        pill.className = 'crs-dd-count-pill crs-dd-ui no-print';
        pill.setAttribute('data-crs-tracker-ui', '1');
        pill.onclick = function (evt) {
          evt.stopPropagation();
          toggleBureauExpand(bureauName);
        };

        const stats = getBureauDivisionStats(ctx, bureauName);
        if (stats.hasDivData) {
          pill.classList.add(stats.filled >= stats.total ? 'crs-dd-pill-done' : 'crs-dd-pill-partial');
          pill.textContent = (stats.hasDirty ? '⚡ ' : '') + stats.filled + '/' + stats.total + ' บก.';
          pill.title = 'รวมยอดอัตโนมัติจาก ' + stats.filled + ' บก./ภ.จว. — คลิกเพื่อกางดู/แก้ไขและดูกราฟราย บก.';
        } else {
          pill.classList.add('crs-dd-pill-direct');
          pill.textContent = 'คลี่ดู ' + stats.total + ' บก.';
          pill.title = 'คลิกเพื่อคลี่กรอกราย บก./ภ.จว. ของ ' + bureauName;
        }
        syncBureauRollupToParentRow(ctx, bureauName, false);

        const js08Badge = nameTd.querySelector('.crs-row-badge-wrap');
        if (js08Badge) nameTd.insertBefore(pill, js08Badge);
        else nameTd.appendChild(pill);

        if (!nameTd.dataset.crsDdClickBound) {
          nameTd.dataset.crsDdClickBound = '1';
          nameTd.style.cursor = 'pointer';
          nameTd.addEventListener('click', function (evt) {
            if (evt.target && evt.target.closest('input, select, textarea, a, button, .crs-dd-count-pill')) return;
            const b = extractBureauNameFromRow(tr);
            if (b) toggleBureauExpand(b);
          });
        }

        if (isExp) {
          renderEditableDivisionRowsAfter(tr, ctx, bureauName);
        }
      });
    } catch (err) {
      console.warn('[BureauDrilldown] decorateBureauTable warning:', err);
    } finally {
      DD.isRendering = false;
    }
  }

  function scheduleRefresh(delayMs) {
    clearTimeout(DD.debounceTimer);
    DD.debounceTimer = setTimeout(decorateBureauTable, delayMs || 90);
  }

  // ==========================================================================
  // 9. การโต้ตอบของผู้ใช้: กาง/พับ (+ สั่งกราฟเจาะราย บก.), พิมพ์แก้, Ctrl+V, บันทึก, ทวง LINE
  // ==========================================================================
  function toggleBureauExpand(bureauName) {
    const ctx = detectSummaryContext();
    if (!DD.expandedMap[ctx.storageFormKey]) DD.expandedMap[ctx.storageFormKey] = {};
    const next = !Boolean(DD.expandedMap[ctx.storageFormKey][bureauName]);
    DD.expandedMap[ctx.storageFormKey][bureauName] = next;

    if (next) {
      // เมื่อกดกาง บช. -> โฟกัสกราฟด้านบนเจาะลงเป็นราย บก. ของ บช. นั้นทันที!
      setActiveChartDrillBureau(bureauName, ctx.formKey, true);
      if (ctx.isEditableDivMode) {
        ensureDivisionsLoaded(ctx.storageFormKey, function () {
          decorateBureauTable();
          notifyDashboardRefresh();
        });
      }
    } else if (getActiveChartDrillBureau(ctx.formKey) === bureauName) {
      // เมื่อพับ บช. ที่กราฟกำลังเจาะอยู่ -> หา บช. อื่นที่ยังกางอยู่ หรือกลับภาพรวม 10 บช.
      const stillOpen = Object.keys(DD.expandedMap[ctx.storageFormKey]).find(function (k) {
        return DD.expandedMap[ctx.storageFormKey][k];
      });
      setActiveChartDrillBureau(stillOpen || '', ctx.formKey, true);
    }

    decorateBureauTable();
    notifyDashboardRefresh();
  }

  function toggleExpandAll(shouldExpand) {
    const ctx = detectSummaryContext();
    const tbody = document.getElementById('summaryTableBody');
    if (!tbody) return;

    DD.expandedMap[ctx.storageFormKey] = {};
    if (shouldExpand) {
      Array.from(tbody.children).forEach(function (tr) {
        if (tr.getAttribute('data-crs-drilldown') === '1') return;
        const b = extractBureauNameFromRow(tr);
        if (b && getDivisionsForBureau(b).length > 0) {
          DD.expandedMap[ctx.storageFormKey][b] = true;
        }
      });
    } else {
      setActiveChartDrillBureau('', ctx.formKey, true);
      notifyDashboardRefresh();
    }
    decorateBureauTable();
  }

  function onDivCellInput(bureauName, rowIdx, colKey, rawVal, inputEl) {
    const ctx = detectSummaryContext();
    const rows = getOrBuildBureauDraft(ctx, bureauName);
    const rowObj = rows[rowIdx];
    if (!rowObj || !ctx.schema) return;

    const colDef = (ctx.schema.columns || []).find(function (c) { return c.key === colKey; });
    if (colDef && isEditableNumCol(colDef.type)) {
      rowObj.data[colKey] = parseCleanNum(rawVal, colDef.type);
      if (rowObj.data[colKey] > 0) rowObj.isZeroReport = false;
    } else {
      rowObj.data[colKey] = String(rawVal == null ? '' : rawVal);
    }

    // อัปเดตคอลัมน์ computed (เช่น total, resolved, increased, dutyTotal) ภายในแถว บก. สดทันที
    applyComputedToDataObj(ctx.schema, rowObj.data);
    (ctx.schema.columns || []).forEach(function (c) {
      if (c.type !== 'computed') return;
      const compSelector = 'td[data-dd-comp="' + CSS.escape(bureauName + '|' + rowIdx + '|' + c.key) + '"]';
      const compTd = document.querySelector(compSelector);
      if (compTd) compTd.innerHTML = formatComputedBadgeHtml(rowObj.data[c.key], c);
    });

    rowObj.dirty = true;
    if (inputEl) {
      inputEl.classList.add('crs-dd-input-dirty');
      const tr = inputEl.closest('tr');
      if (tr) tr.classList.add('crs-dd-child-dirty');
    }

    // รวมยอดขึ้นแถว บช. + กราฟราย บก. + KPI สดทันทีโดยไม่เสียโฟกัสเคอร์เซอร์
    syncBureauRollupToParentRow(ctx, bureauName, true);
    notifyDashboardRefresh();
  }

  function onDivNameChange(bureauName, rowIdx, newName) {
    const ctx = detectSummaryContext();
    const rows = getOrBuildBureauDraft(ctx, bureauName);
    if (!rows[rowIdx]) return;
    rows[rowIdx].divisionName = String(newName || '').trim();
    rows[rowIdx].dirty = true;
    notifyDashboardRefresh();
  }

  function onDivCellKeyDown(evt, bureauName, rowIdx, colKey) {
    if (!evt) return;
    if (evt.key === 'Enter' || evt.key === 'ArrowDown' || evt.key === 'ArrowUp') {
      evt.preventDefault();
      const delta = (evt.key === 'ArrowUp') ? -1 : 1;
      const nextIdx = rowIdx + delta;
      const sel = `input[data-dd-bureau="${CSS.escape(bureauName)}"][data-dd-row="${nextIdx}"][data-dd-col="${CSS.escape(colKey)}"]`;
      const target = document.querySelector(sel);
      if (target) {
        target.focus();
        if (typeof target.select === 'function') target.select();
      }
    }
  }

  /**
   * รองรับการวาง Ctrl+V จาก Excel ลงช่องตาราง บก. โดยตรง (ข้ามคอลัมน์ computed อัตโนมัติ)
   */
  function onDivCellPaste(evt, bureauName, startRowIdx, startColKey) {
    try {
      const text = (evt.clipboardData || window.clipboardData).getData('text');
      if (!text || (text.indexOf('\t') === -1 && text.indexOf('\n') === -1)) return;

      evt.preventDefault();
      const ctx = detectSummaryContext();
      if (!ctx.schema) return;

      const editableCols = (ctx.schema.columns || []).filter(function (c) {
        return c.type !== 'computed' && c.type !== 'division';
      });
      const startColIdx = editableCols.findIndex(function (c) { return c.key === startColKey; });
      if (startColIdx === -1) return;

      const rows = getOrBuildBureauDraft(ctx, bureauName);
      const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter(function (l) { return l.trim() !== ''; });

      let pastedCells = 0;
      lines.forEach(function (line, rOff) {
        const targetRowIdx = startRowIdx + rOff;
        if (targetRowIdx >= rows.length) return;
        const cells = line.split('\t');
        cells.forEach(function (rawCell, cOff) {
          const targetCol = editableCols[startColIdx + cOff];
          if (!targetCol) return;
          const cleanStr = toArabicDigits(String(rawCell || '').trim());
          if (isEditableNumCol(targetCol.type)) {
            const m = cleanStr.replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
            const num = m ? Number(m[0]) : 0;
            rows[targetRowIdx].data[targetCol.key] = (targetCol.type === 'decimal') ? Math.round(num * 100) / 100 : Math.round(num);
          } else {
            rows[targetRowIdx].data[targetCol.key] = cleanStr;
          }
          rows[targetRowIdx].dirty = true;
          pastedCells++;
        });
        applyComputedToDataObj(ctx.schema, rows[targetRowIdx].data);
      });

      if (pastedCells > 0) {
        syncBureauRollupToParentRow(ctx, bureauName, true);
        decorateBureauTable();
        notifyDashboardRefresh();
        safeToast('วางข้อมูลจาก Excel ลงตารางราย บก. ของ ' + bureauName + ' เรียบร้อย (' + lines.length + ' แถว)', 'success');
      }
    } catch (err) {
      console.warn('[BureauDrilldown] paste error:', err);
    }
  }

  function toggleZeroReport(bureauName, rowIdx) {
    const ctx = detectSummaryContext();
    const rows = getOrBuildBureauDraft(ctx, bureauName);
    const rowObj = rows[rowIdx];
    if (!rowObj) return;

    rowObj.isZeroReport = !rowObj.isZeroReport;
    rowObj.dirty = true;
    syncBureauRollupToParentRow(ctx, bureauName, true);
    decorateBureauTable();
    notifyDashboardRefresh();
  }

  function addCustomDivRow(bureauName) {
    const ctx = detectSummaryContext();
    const rows = getOrBuildBureauDraft(ctx, bureauName);
    const cols = (ctx.schema && Array.isArray(ctx.schema.columns)) ? ctx.schema.columns : [];
    const emptyData = {};
    cols.forEach(function (c) {
      emptyData[c.key] = isAnyNumCol(c.type) ? 0 : '';
    });

    rows.push({
      divisionName: '',
      data: emptyData,
      isZeroReport: false,
      isCustom: true,
      savedInDb: false,
      updatedAt: '',
      changeType: 'NEW',
      dirty: true
    });
    decorateBureauTable();

    setTimeout(function () {
      const newTr = document.querySelector(`tr[data-crs-dd-parent="${CSS.escape(bureauName)}"][data-crs-dd-idx="${rows.length - 1}"]`);
      const nameInp = newTr && newTr.querySelector('td:nth-child(2) input');
      if (nameInp) nameInp.focus();
    }, 40);
  }

  function removeCustomDivRow(bureauName, rowIdx) {
    const ctx = detectSummaryContext();
    const rows = getOrBuildBureauDraft(ctx, bureauName);
    if (!rows[rowIdx]) return;
    rows.splice(rowIdx, 1);
    syncBureauRollupToParentRow(ctx, bureauName, true);
    decorateBureauTable();
    notifyDashboardRefresh();
  }

  /**
   * บันทึกข้อมูลราย บก./ภ.จว. ของ บช. ที่เลือก ลงชีต 00_Division_Summary + ซิงก์ขึ้น 00_Bureau_Summary
   */
  function saveBureauDivisions(bureauName, clearIfEmptyOpt) {
    const ctx = detectSummaryContext();
    const dk = draftKey(ctx.storageFormKey, bureauName);
    if (DD.savingMap[dk]) return;

    const rows = getOrBuildBureauDraft(ctx, bureauName);
    const reportPeriodEl = document.getElementById('summaryReportPeriod');
    const reportPeriod = reportPeriodEl ? String(reportPeriodEl.value || '').trim() : '';

    const payloadRows = rows
      .filter(function (r) {
        return String(r.divisionName || '').trim() !== '' && rowHasDivContent(r.data, r.isZeroReport);
      })
      .map(function (r) {
        const cleanData = Object.assign({}, r.data);
        applyComputedToDataObj(ctx.schema, cleanData);
        return {
          divisionName: String(r.divisionName).trim(),
          isZeroReport: Boolean(r.isZeroReport),
          data: cleanData
        };
      });

    DD.savingMap[dk] = true;
    decorateBureauTable();

    const finishLocal = function (res) {
      delete DD.savingMap[dk];
      const slot = ensureDivCacheSlot(ctx.storageFormKey);
      slot.loaded = true;
      slot.bureaus[bureauName] = Array.isArray(res.divisionRows) ? res.divisionRows : payloadRows;
      delete DD.drafts[dk];

      // อัปเดต STATE.bureauSummaries ให้ตรงกับที่ซิงก์บน Google Sheets
      const st = safeState();
      if (res.bureauSummariesForForm) {
        if (!st.bureauSummaries) st.bureauSummaries = {};
        st.bureauSummaries[ctx.storageFormKey] = res.bureauSummariesForForm;
      } else if (res.bureauSummaryData) {
        if (!st.bureauSummaries) st.bureauSummaries = {};
        if (!st.bureauSummaries[ctx.storageFormKey]) st.bureauSummaries[ctx.storageFormKey] = {};
        st.bureauSummaries[ctx.storageFormKey][bureauName] = {
          data: res.bureauSummaryData,
          updatedAt: res.timestamp || 'เมื่อสักครู่',
          reportPeriod: reportPeriod
        };
      }

      // รีซิงก์ STATE.summaryDraft ของแถวแม่ให้เป็นค่าที่บันทึกแล้ว (ไม่ให้ Unsaved Guard เตือนหลอก)
      if (typeof initSummaryDraft === 'function') {
        try { initSummaryDraft(); } catch (e) {}
      }
      if (typeof renderSummaryView === 'function') {
        try { renderSummaryView(); } catch (e) {}
      }

      decorateBureauTable();
      notifyDashboardRefresh();

      if (window.CRSRowStatusTracker && typeof window.CRSRowStatusTracker.refresh === 'function') {
        setTimeout(function () { window.CRSRowStatusTracker.refresh(); }, 100);
      }
      safeToast(res.message || ('บันทึกราย บก./ภ.จว. ของ ' + bureauName + ' เรียบร้อยแล้ว'), 'success');
    };

    if (!safeIsGas()) {
      setTimeout(function () {
        // คำนวณยอดสรุปในโหมดทดสอบ
        const cols = (ctx.schema && Array.isArray(ctx.schema.columns)) ? ctx.schema.columns : [];
        const rolled = {};
        cols.forEach(function (c) { rolled[c.key] = isAnyNumCol(c.type) ? 0 : ''; });
        let bestDiv = '', bestVal = -1;
        const pKey = (ctx.schema && ctx.schema.primaryMetricKey) || 'total';

        payloadRows.forEach(function (r) {
          cols.forEach(function (c) {
            if (isEditableNumCol(c.type)) rolled[c.key] += (Number(r.data[c.key] || 0) || 0);
          });
          const pv = Number(r.data[pKey] || 0) || 0;
          if (pv > bestVal) { bestVal = pv; bestDiv = r.divisionName; }
        });
        cols.forEach(function (c) {
          if (c.type === 'division') rolled[c.key] = bestVal > 0 ? bestDiv : '';
        });
        applyComputedToDataObj(ctx.schema, rolled);

        finishLocal({
          success: true,
          bureauSummaryData: rolled,
          divisionRows: payloadRows.map(function (r) {
            return Object.assign({}, r, { updatedAt: 'โหมดทดสอบ', changeType: 'UPDATED' });
          }),
          message: 'บันทึกราย บก./ภ.จว. ของ ' + bureauName + ' (' + payloadRows.length + ' หน่วย) เรียบร้อยแล้ว (โหมดทดสอบ)'
        });
      }, 200);
      return;
    }

    callGasPromise('saveDivisionSummariesBatch', {
      formKey: ctx.storageFormKey,
      bureauName: bureauName,
      reportPeriod: reportPeriod,
      syncToBureauSummary: true,
      clearBureauIfEmpty: Boolean(clearIfEmptyOpt),
      rows: payloadRows
    })
      .then(function (res) {
        if (res && res.success) {
          finishLocal(res);
        } else {
          delete DD.savingMap[dk];
          decorateBureauTable();
          safeToast('บันทึกไม่สำเร็จ: ' + (res && res.message ? res.message : ''), 'error');
        }
      })
      .catch(function (err) {
        delete DD.savingMap[dk];
        decorateBureauTable();
        safeToast('เกิดข้อผิดพลาดในการบันทึก: ' + (err && err.message ? err.message : String(err)), 'error');
      });
  }

  /**
   * ล้างข้อมูลย่อยราย บก. ของ บช. นี้แบบยืนยัน 2 คลิก (ไม่ใช้ confirm()) เพื่อกลับไปกรอกยอดรวม บช. อิสระ
   */
  function clearBureauDivisions(bureauName) {
    const ctx = detectSummaryContext();
    const dk = draftKey(ctx.storageFormKey, bureauName);

    if (!DD.clearConfirmTimers[dk]) {
      DD.clearConfirmTimers[dk] = setTimeout(function () {
        delete DD.clearConfirmTimers[dk];
        decorateBureauTable();
      }, 4500);
      decorateBureauTable();
      return;
    }

    clearTimeout(DD.clearConfirmTimers[dk]);
    delete DD.clearConfirmTimers[dk];

    const rows = getOrBuildBureauDraft(ctx, bureauName);
    const cols = (ctx.schema && Array.isArray(ctx.schema.columns)) ? ctx.schema.columns : [];
    rows.forEach(function (r) {
      r.isZeroReport = false;
      cols.forEach(function (c) {
        r.data[c.key] = isAnyNumCol(c.type) ? 0 : '';
      });
    });
    saveBureauDivisions(bureauName, false);
  }

  /**
   * คัดลอกข้อความทวงงานราย บก./ภ.จว. เฉพาะ บช. นั้นส่งกลุ่ม LINE
   */
  function copyDivisionReminder(bureauName) {
    const ctx = detectSummaryContext();
    const rows = getOrBuildBureauDraft(ctx, bureauName);
    const sent = [];
    const pending = [];

    rows.forEach(function (r) {
      const nm = String(r.divisionName || '').trim();
      if (!nm) return;
      if (rowHasDivContent(r.data, r.isZeroReport)) sent.push(nm);
      else pending.push(nm);
    });

    const periodEl = document.getElementById('summaryReportPeriod');
    const periodTxt = periodEl && periodEl.value.trim() ? periodEl.value.trim() : 'รอบปัจจุบัน';
    const formTitle = (ctx.schema && ctx.schema.short) ? ctx.schema.short : ctx.formKey;

    const lines = [
      '📢 ติดตามการรายงานระดับ บก./ภ.จว. — ' + bureauName,
      'เรื่อง: ' + formTitle,
      '📅 ' + periodTxt,
      '━━━━━━━━━━━━━━━━━━',
      '✅ ส่งแล้ว (' + sent.length + '/' + (sent.length + pending.length) + '): ' + (sent.length ? sent.join(', ') : '-')
    ];
    if (pending.length > 0) {
      lines.push('⏳ ยังไม่ส่ง (' + pending.length + '): ' + pending.join(', '));
      lines.push('รบกวน บก./ภ.จว. ที่ยังไม่จัดส่ง กรุณาส่งข้อมูลเข้ากลุ่มด้วยครับ 🙏');
    } else {
      lines.push('🎉 ส่งครบทุก บก./ภ.จว. ในสังกัด ' + bureauName + ' เรียบร้อยแล้ว ขอบคุณครับ');
    }

    copyTextSafe(lines.join('\n'), 'คัดลอกข้อความทวงงานราย บก. ของ ' + bureauName + ' ส่ง LINE แล้ว!');
  }

  function copyTextSafe(text, toastMsg) {
    try {
      if (typeof copyTextToClipboard === 'function') {
        copyTextToClipboard(text, toastMsg);
        return;
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          safeToast(toastMsg, 'success');
        });
        return;
      }
    } catch (e) {}
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); safeToast(toastMsg, 'success'); } catch (e) {}
    ta.remove();
  }

  // ==========================================================================
  // 10. Modal วาง Smart Paste ราย บก./ภ.จว. (จับคู่ชื่อ บก. อัตโนมัติ + โหมดอัปเดต/บวกสะสม)
  // ==========================================================================
  function ensurePasteModalMounted() {
    if (DD.pasteModalMounted && document.getElementById('crsDivPasteModal')) return;
    const old = document.getElementById('crsDivPasteModal');
    if (old) old.remove();

    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div id="crsDivPasteModal" onclick="if(event.target===this) CRSBureauDrilldown.closePasteModal()"
        class="fixed inset-0 z-50 hidden items-center justify-center p-3 sm:p-4 bg-slate-900/65 no-print">
        <div class="bg-white rounded-2xl max-w-3xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[88vh] animate-fade-in">
          <div class="bg-navy-900 text-white px-5 py-3.5 flex items-center justify-between gap-2 shrink-0">
            <div>
              <h3 id="crsDivPasteTitle" class="text-sm sm:text-base font-extrabold">⚡ วางตารางจาก Excel ลงราย บก./ภ.จว.</h3>
              <p id="crsDivPasteSub" class="text-[11px] text-blue-200 mt-0.5">รองรับเลขไทย (๐–๙), ตัดคอลัมน์ลำดับ/แถวรวม และจับคู่ชื่อ บก./ภ.จว. ให้อัตโนมัติ</p>
            </div>
            <button type="button" onclick="CRSBureauDrilldown.closePasteModal()" class="p-1 rounded-lg hover:bg-white/15 text-xl leading-none">&times;</button>
          </div>
          <div class="p-4 sm:p-5 space-y-3 overflow-y-auto custom-scroll bg-slate-50 flex-1 text-xs">
            <div id="crsDivPasteColsHint" class="px-3 py-2 rounded-xl bg-blue-50 border border-blue-200 text-navy-900 font-semibold"></div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="font-bold text-slate-700">รูปแบบการนำเข้า:</span>
              <button type="button" id="crsDivPasteMode-UPDATE" onclick="CRSBureauDrilldown.setPasteMode('UPDATE')"
                class="px-3 py-1.5 rounded-xl text-xs font-bold border transition bg-navy-700 text-white border-navy-700">
                🔄 อัปเดตทับ บก. ที่ตรงกัน
              </button>
              <button type="button" id="crsDivPasteMode-SUM" onclick="CRSBureauDrilldown.setPasteMode('SUM')"
                class="px-3 py-1.5 rounded-xl text-xs font-bold border transition bg-white text-amber-900 border-amber-300 hover:bg-amber-50">
                ➕ บวกเลขสะสมเพิ่มจากค่าเดิม
              </button>
            </div>
            <textarea id="crsDivPasteTextarea" rows="8" oninput="CRSBureauDrilldown.previewPasteText()"
              placeholder="คลิกที่นี่แล้วกด Ctrl+V เพื่อวางตารางราย บก./ภ.จว. จาก Excel (คอลัมน์แรกคือชื่อ บก./ภ.จว. ตามด้วยตัวเลขแต่ละคอลัมน์)..."
              class="w-full p-3 rounded-xl border-2 border-dashed border-navy-600/40 bg-white font-mono text-xs outline-none focus:border-navy-700"></textarea>
            <div id="crsDivPastePreview" class="px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-600 font-semibold">
              วางข้อมูลด้านบนเพื่อดูตัวอย่างการจับคู่ บก./ภ.จว.
            </div>
          </div>
          <div class="px-5 py-3 bg-white border-t border-slate-200 flex items-center justify-end gap-2 shrink-0">
            <button type="button" onclick="CRSBureauDrilldown.closePasteModal()"
              class="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition">ยกเลิก</button>
            <button id="crsDivPasteApplyBtn" type="button" onclick="CRSBureauDrilldown.applyPasteData()" disabled
              class="px-4 py-2 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition disabled:opacity-40">
              ✅ นำเข้าลงแถว บก./ภ.จว.
            </button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(wrap.firstElementChild);
    DD.pasteModalMounted = true;
  }

  function openPasteModal(bureauName) {
    ensurePasteModalMounted();
    const ctx = detectSummaryContext();
    DD.pasteTargetBureau = bureauName;
    DD.pasteMode = 'UPDATE';

    const titleEl = document.getElementById('crsDivPasteTitle');
    if (titleEl) titleEl.textContent = '⚡ วางตาราง Excel ลงราย บก./ภ.จว. — ' + bureauName;

    const editableCols = (ctx.schema && Array.isArray(ctx.schema.columns))
      ? ctx.schema.columns.filter(function (c) { return c.type !== 'computed' && c.type !== 'division'; })
      : [];
    const hintEl = document.getElementById('crsDivPasteColsHint');
    if (hintEl) {
      hintEl.innerHTML = 'ลำดับคอลัมน์ที่รองรับ (ช่องคำนวณอัตโนมัติระบบบวกให้เอง): <b>บก./ภ.จว.</b> &rarr; ' +
        editableCols.map(function (c) { return '<span class="px-1.5 py-0.5 rounded bg-white border border-blue-200">' + escHtml(c.label) + '</span>'; }).join(' ');
    }

    const ta = document.getElementById('crsDivPasteTextarea');
    if (ta) ta.value = '';
    setPasteMode('UPDATE');
    previewPasteText();

    const modal = document.getElementById('crsDivPasteModal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
      setTimeout(function () { if (ta) ta.focus(); }, 40);
    }
  }

  function closePasteModal() {
    const modal = document.getElementById('crsDivPasteModal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  }

  function setPasteMode(mode) {
    DD.pasteMode = (mode === 'SUM') ? 'SUM' : 'UPDATE';
    const bUpd = document.getElementById('crsDivPasteMode-UPDATE');
    const bSum = document.getElementById('crsDivPasteMode-SUM');
    if (bUpd) {
      bUpd.className = DD.pasteMode === 'UPDATE'
        ? 'px-3 py-1.5 rounded-xl text-xs font-bold border transition bg-navy-700 text-white border-navy-700'
        : 'px-3 py-1.5 rounded-xl text-xs font-bold border transition bg-white text-slate-700 border-slate-300 hover:bg-slate-50';
    }
    if (bSum) {
      bSum.className = DD.pasteMode === 'SUM'
        ? 'px-3 py-1.5 rounded-xl text-xs font-bold border transition bg-amber-500 text-white border-amber-500'
        : 'px-3 py-1.5 rounded-xl text-xs font-bold border transition bg-white text-amber-900 border-amber-300 hover:bg-amber-50';
    }
  }

  function parseDivPasteLines(rawText, ctx, bureauName) {
    const text = String(rawText || '').trim();
    if (!text) return [];
    const editableCols = (ctx.schema && Array.isArray(ctx.schema.columns))
      ? ctx.schema.columns.filter(function (c) { return c.type !== 'computed' && c.type !== 'division'; })
      : [];
    const draftRows = getOrBuildBureauDraft(ctx, bureauName);
    const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter(function (l) { return l.trim() !== ''; });

    const parsed = [];
    lines.forEach(function (line) {
      const parts = line.indexOf('\t') !== -1 ? line.split('\t') : line.split(/\s{2,}/);
      const cells = parts.map(function (c) { return toArabicDigits(String(c || '').trim()); });
      if (!cells.length) return;

      const firstLow = cells[0].toLowerCase();
      if (/^(ลำดับ|ที่|บก\.|ภ\.จว\.|หน่วยงาน|รวม|รวมทั้งสิ้น|total)/.test(firstLow) && cells.length >= 2) {
        const secondIsNum = /^-?\d/.test(cells[1].replace(/,/g, ''));
        if (!secondIsNum || /^(รวม|รวมทั้งสิ้น|total)/.test(firstLow)) return;
      }

      let nameColIdx = 0;
      if (/^\d{1,2}\.?$/.test(cells[0]) && cells.length >= 2) {
        nameColIdx = 1;
      }

      const rawDivName = cells[nameColIdx] || '';
      if (!rawDivName || /^(รวม|รวมทั้งสิ้น|ยอดรวม)/.test(rawDivName)) return;

      const normIn = normDivKey(rawDivName);
      let matchedIdx = -1;
      for (let i = 0; i < draftRows.length; i++) {
        const nk = normDivKey(draftRows[i].divisionName);
        if (nk && (nk === normIn || nk.indexOf(normIn) !== -1 || normIn.indexOf(nk) !== -1)) {
          matchedIdx = i;
          break;
        }
      }

      const values = {};
      editableCols.forEach(function (col, cIdx) {
        const rawCell = cells[nameColIdx + 1 + cIdx];
        if (rawCell === undefined) return;
        if (isEditableNumCol(col.type)) {
          const m = rawCell.replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
          const n = m ? Number(m[0]) : 0;
          values[col.key] = (col.type === 'decimal') ? Math.round(n * 100) / 100 : Math.round(n);
        } else {
          values[col.key] = rawCell;
        }
      });

      parsed.push({
        rawDivName: rawDivName,
        matchedIdx: matchedIdx,
        matchedName: matchedIdx >= 0 ? draftRows[matchedIdx].divisionName : rawDivName,
        values: values
      });
    });

    return parsed;
  }

  function previewPasteText() {
    const ta = document.getElementById('crsDivPasteTextarea');
    const prevEl = document.getElementById('crsDivPastePreview');
    const btn = document.getElementById('crsDivPasteApplyBtn');
    const ctx = detectSummaryContext();
    const parsed = parseDivPasteLines(ta ? ta.value : '', ctx, DD.pasteTargetBureau);

    if (btn) btn.disabled = parsed.length === 0;
    if (!prevEl) return;

    if (!parsed.length) {
      prevEl.textContent = 'วางข้อมูลด้านบนเพื่อดูตัวอย่างการจับคู่ บก./ภ.จว.';
      return;
    }

    const matchedCnt = parsed.filter(function (p) { return p.matchedIdx >= 0; }).length;
    const newCnt = parsed.length - matchedCnt;
    prevEl.innerHTML = `✅ อ่านพบ <b>${parsed.length} แถว</b> (จับคู่ตรงกับ บก./ภ.จว. เดิม <b>${matchedCnt}</b> หน่วย${newCnt > 0 ? `, เพิ่มเป็นหน่วยย่อยใหม่ <b>${newCnt}</b> หน่วย` : ''}): ` +
      parsed.slice(0, 6).map(function (p) {
        return `<span class="inline-block px-1.5 py-0.5 rounded m-0.5 text-[10px] ${p.matchedIdx >= 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}">${escHtml(p.matchedName)}</span>`;
      }).join('') + (parsed.length > 6 ? ' ...' : '');
  }

  function applyPasteData() {
    const ta = document.getElementById('crsDivPasteTextarea');
    const ctx = detectSummaryContext();
    const bureauName = DD.pasteTargetBureau;
    const parsed = parseDivPasteLines(ta ? ta.value : '', ctx, bureauName);
    if (!parsed.length) return;

    const cols = (ctx.schema && Array.isArray(ctx.schema.columns)) ? ctx.schema.columns : [];
    const rows = getOrBuildBureauDraft(ctx, bureauName);

    parsed.forEach(function (item) {
      let targetRow = item.matchedIdx >= 0 ? rows[item.matchedIdx] : null;
      if (!targetRow) {
        const emptyData = {};
        cols.forEach(function (c) { emptyData[c.key] = isAnyNumCol(c.type) ? 0 : ''; });
        targetRow = {
          divisionName: item.rawDivName,
          data: emptyData,
          isZeroReport: false,
          isCustom: true,
          savedInDb: false,
          updatedAt: '',
          changeType: 'NEW',
          dirty: true
        };
        rows.push(targetRow);
      }

      cols.forEach(function (c) {
        if (!Object.prototype.hasOwnProperty.call(item.values, c.key)) return;
        const val = item.values[c.key];
        if (isEditableNumCol(c.type) && DD.pasteMode === 'SUM') {
          const sum = (Number(targetRow.data[c.key] || 0) || 0) + (Number(val || 0) || 0);
          targetRow.data[c.key] = (c.type === 'decimal') ? Math.round(sum * 100) / 100 : Math.round(sum);
        } else {
          targetRow.data[c.key] = val;
        }
      });
      applyComputedToDataObj(ctx.schema, targetRow.data);
      targetRow.dirty = true;
    });

    closePasteModal();
    if (!DD.expandedMap[ctx.storageFormKey]) DD.expandedMap[ctx.storageFormKey] = {};
    DD.expandedMap[ctx.storageFormKey][bureauName] = true;
    setActiveChartDrillBureau(bureauName, ctx.formKey, true);

    syncBureauRollupToParentRow(ctx, bureauName, true);
    decorateBureauTable();
    notifyDashboardRefresh();
    safeToast('นำเข้าข้อมูล ' + parsed.length + ' บก./ภ.จว. เข้า ' + bureauName + ' แล้ว กด "💾 บันทึก ' + bureauName + '" เพื่อบันทึกลงชีต', 'success');
  }

  // ==========================================================================
  // 11. ติดตั้ง MutationObserver และเริ่มต้นระบบอัตโนมัติ
  // ==========================================================================
  function initBureauDrilldown() {
    if (DD.initialized) return;
    DD.initialized = true;
    injectDrilldownStyles();

    const tbody = document.getElementById('summaryTableBody');
    const viewSummary = document.getElementById('view-SUMMARY');

    const observer = new MutationObserver(function (mutations) {
      if (DD.isRendering) return;
      let shouldRun = false;
      for (let i = 0; i < mutations.length; i++) {
        const m = mutations[i];
        const target = (m.target && m.target.nodeType === 1) ? m.target : (m.target ? m.target.parentElement : null);
        if (target && target.closest && target.closest('[data-crs-drilldown="1"], [data-crs-tracker-ui="1"]')) {
          continue;
        }
        shouldRun = true;
        break;
      }
      if (shouldRun) scheduleRefresh(90);
    });

    if (tbody) {
      observer.observe(tbody, { childList: true });
    }
    if (viewSummary) {
      observer.observe(viewSummary, { attributes: true, attributeFilter: ['class'] });
    }

    scheduleRefresh(250);
  }

  // เปิด Public API ให้ปุ่ม onclick และโมดูลกราฟ (JS_05, JS_06) เรียกใช้ได้ครบถ้วน
  window.CRSBureauDrilldown = {
    isEditableDivForm: function (formKey) { return Boolean(EDITABLE_DIV_FORMS[formKey]); },
    refresh: function () { scheduleRefresh(40); },
    toggleBureau: toggleBureauExpand,
    toggleExpandAll: toggleExpandAll,
    getActiveChartDrillBureau: getActiveChartDrillBureau,
    setActiveChartDrillBureau: setActiveChartDrillBureau,
    focusChartOnBureau: focusChartOnBureau,
    getLiveDivisionRows: getLiveDivisionRows,
    ensureDivisionsLoaded: ensureDivisionsLoaded,
    ensureAllDivisionsLoaded: ensureAllDivisionsLoaded,
    onDivCellInput: onDivCellInput,
    onDivNameChange: onDivNameChange,
    onDivCellKeyDown: onDivCellKeyDown,
    onDivCellPaste: onDivCellPaste,
    toggleZeroReport: toggleZeroReport,
    addCustomDivRow: addCustomDivRow,
    removeCustomDivRow: removeCustomDivRow,
    saveBureauDivisions: saveBureauDivisions,
    clearBureauDivisions: clearBureauDivisions,
    copyDivisionReminder: copyDivisionReminder,
    openPasteModal: openPasteModal,
    closePasteModal: closePasteModal,
    setPasteMode: setPasteMode,
    previewPasteText: previewPasteText,
    applyPasteData: applyPasteData
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initBureauDrilldown);
  } else {
    initBureauDrilldown();
  }
})();
