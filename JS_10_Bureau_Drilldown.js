/**
 * ============================================================================
 * ระบบรวบรวมไฟล์และติดตามการรายงาน ชมส. ปีงบประมาณ พ.ศ. 2570
 * ไฟล์โมดูลเสริมที่ 15: JS_10_Bureau_Drilldown.js (v3 — Layout แบบที่ 1: แถบเลือกหน่วยมาตรฐานเดียว)
 * หน้าที่:
 *   1. แสดงแถบเลือกมุมมองหน่วยแบบที่ 1 เหนือกราฟและตารางในหน้า 5:
 *      [ 📊 ภาพรวม 10 บช. ] [ บช.น. (9/9) ] [ ภ.1 (4/9) ] ... [ ภ.9 (0/7) ]
 *      - เลือก [ 📊 ภาพรวม 10 บช. ] -> แสดงกราฟ 10 บช. + ตารางสรุป 10 บช. สะอาดตา (พร้อมปุ่มคลิกเข้า บก.)
 *      - เลือก [ บช.น. ] -> สลับทั้งกราฟ KPI และตารางเป็น บก.น.1–9 ของ บช.น. ทันที
 *   2. รองรับโหมด Hybrid Roll-Up ครบทั้งงานประจำ 6 ฟอร์ม (1.1, 2, 3, 4, 5, 7) และ 4-1, 9-1, OTHER:
 *      - คำนวณคอลัมน์ computed (sumOf / diffOf), manual_total, decimal และจัดอันดับหน่วยเด่น FORM_5 สด
 *      - บช. ที่มีข้อมูลราย บก. จะรวมยอดขึ้นภาพรวมอัตโนมัติ (บช. ที่ยังไม่มีราย บก. กรอกยอดรวม บช. ได้อิสระ)
 *   3. เพิ่มแถบลอย Sticky Save Bar มุมล่างขวาเมื่อมีการแก้ไขค้างอยู่ + คีย์ลัด Ctrl+S เพื่อบันทึกทันที
 *   4. เปิด API เชื่อมกับ Unsaved Guard (JS_04), กราฟ+KPI ราย บช. (JS_05) และหน้าผู้บริหาร (JS_06)
 *   5. รองรับ Smart Paste (Ctrl+V อัปเดต/บวกสะสม), คีย์ลัด Enter/↑↓, ติ๊ก 0️⃣ ไม่มีเหตุ,
 *      ส่งออก CSV ราย บก. เฉพาะ บช., ทวงงาน บก. ส่ง LINE และ War-Room Dark Mode
 * ============================================================================
 */

(function () {
  'use strict';

  // รายชื่อ บก./ภ.จว. มาตรฐานสำรองครบทั้ง 10 กองบัญชาการ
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

  // แบบฟอร์มกลุ่มที่ 1: คอลัมน์ระดับ บช. และ บก./ภ.จว. ตรงกัน (กรอกแยก บก. และรวมยอดสดได้ทันที)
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

  // สถานะภายในของโมดูล
  const DD = {
    initialized: false,
    styleInjected: false,
    isRendering: false,
    debounceTimer: null,
    currentStorageKey: '',
    // บช. ที่กำลังเลือกดูในแบบที่ 1 ของแต่ละฟอร์ม ('' = ภาพรวม 10 บช., 'บช.น.' = เจาะเฉพาะ บช.น.)
    focusBureauByForm: {},
    // แคชข้อมูลราย บก. จากเซิร์ฟเวอร์ (00_Division_Summary)
    divCache: {},
    allDivsLoaded: false,
    allDivsLoading: false,
    allDivsWaiters: [],
    formWaiters: {},
    // ร่างข้อมูลที่กำลังแก้ไขอยู่ในหน้าจอ: { "storageFormKey||bureauName": [ ... ] }
    drafts: {},
    // สถานะการบันทึกเฉพาะ บช.
    savingMap: {},
    // ตัวจับเวลายืนยันล้างข้อมูลย่อยแบบ 2 คลิก (ไม่ใช้ confirm())
    clearConfirmTimers: {},
    // Modal วาง Smart Paste เฉพาะ บช.
    pasteModalMounted: false,
    pasteTargetBureau: '',
    pasteMode: 'UPDATE'
  };

  // ==========================================================================
  // 1. สไตล์เฉพาะสำหรับ Layout แบบที่ 1 และ Sticky Save Bar (รองรับ Dark Mode + Print)
  // ==========================================================================
  function injectDrilldownStyles() {
    if (DD.styleInjected || document.getElementById('crsDrilldownStyles')) return;
    const style = document.createElement('style');
    style.id = 'crsDrilldownStyles';
    style.textContent = `
      /* ซ่อนตารางภาพรวม 10 บช. เมื่อกำลังเปิดแท็บเจาะเฉพาะ 1 บช. (ไม่ชนกับ .hidden ของ JS_04) */
      .crs-dd-focus-hidden {
        display: none !important;
      }

      /* แถบเลือกหน่วยมาตรฐานแบบที่ 1 */
      .crs-unit-tab-btn {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        padding: 0.38rem 0.68rem;
        border-radius: 0.7rem;
        font-size: 0.75rem;
        font-weight: 700;
        border: 1px solid #cbd5e1;
        background: #ffffff;
        color: #334155;
        cursor: pointer;
        transition: all 0.15s ease;
        white-space: nowrap;
      }
      .crs-unit-tab-btn:hover {
        background: #eef3ff;
        border-color: #93b4f5;
        color: #0f1f4b;
      }
      .crs-unit-tab-btn[data-active="true"] {
        background: #1b316b;
        border-color: #1b316b;
        color: #ffffff;
        box-shadow: 0 2px 8px rgba(15, 31, 75, 0.22);
      }
      .crs-unit-tab-btn[data-overview="true"][data-active="true"] {
        background: linear-gradient(135deg, #0f1f4b 0%, #1e3a8a 100%);
        border-color: #0f1f4b;
        color: #fde68a;
      }

      .crs-unit-pill-cnt {
        font-size: 10px;
        font-weight: 800;
        padding: 1px 6px;
        border-radius: 999px;
      }

      /* ปุ่มลัดข้างชื่อ บช. ในตารางภาพรวม 10 บช. */
      .crs-dd-jump-pill {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        padding: 2px 7px;
        border-radius: 999px;
        font-size: 10px;
        font-weight: 700;
        line-height: 1.35;
        white-space: nowrap;
        cursor: pointer;
        margin-left: 6px;
        transition: all 0.15s ease;
      }
      .crs-dd-pill-done {
        background: #d1fae5;
        color: #065f46;
        border: 1px solid #6ee7b7;
      }
      .crs-dd-pill-done:hover { background: #a7f3d0; }
      .crs-dd-pill-partial {
        background: #dbeafe;
        color: #1e40af;
        border: 1px solid #93c5fd;
      }
      .crs-dd-pill-partial:hover { background: #bfdbfe; }
      .crs-dd-pill-direct {
        background: #f1f5f9;
        color: #475569;
        border: 1px solid #cbd5e1;
      }
      .crs-dd-pill-direct:hover {
        background: #dbe6fe;
        color: #0f1f4b;
        border-color: #93b4f5;
      }

      /* ช่อง Input บนแถว บช. เมื่อรวมยอดอัตโนมัติจาก บก. */
      .crs-dd-rollup-locked {
        background-color: #eef3ff !important;
        border-color: #93b4f5 !important;
        color: #0f1f4b !important;
        font-weight: 800 !important;
        cursor: not-allowed;
      }

      /* Input ภายในตารางกรอกราย บก. */
      .crs-dd-input {
        width: 100%;
        padding: 0.3rem 0.42rem;
        border-radius: 0.45rem;
        border: 1px solid #cbd5e1;
        background: #ffffff;
        font-size: 0.75rem;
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
        min-width: 68px;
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
      }

      /* แถบลอย Sticky Save Bar มุมล่างขวาเมื่อมีการแก้ไขค้างอยู่ */
      #crsStickySaveBar {
        position: fixed;
        bottom: 16px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 45;
        max-width: calc(100vw - 24px);
      }

      /* War-Room Dark Mode */
      body.war-room-dark .crs-unit-tab-btn {
        background: #16223d;
        border-color: rgba(148, 163, 184, 0.28);
        color: #cbd5e1;
      }
      body.war-room-dark .crs-unit-tab-btn:hover {
        background: #1e3159;
        color: #ffffff;
      }
      body.war-room-dark .crs-unit-tab-btn[data-active="true"] {
        background: #fbbf24;
        border-color: #fbbf24;
        color: #0f1f4b;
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
      body.war-room-dark .crs-dd-input.crs-dd-input-dirty {
        background: rgba(234, 179, 8, 0.25) !important;
        border-color: #facc15 !important;
        color: #fef08a !important;
      }
      body.war-room-dark .crs-dd-comp-cell {
        background-color: rgba(37, 99, 235, 0.22) !important;
        color: #fde68a !important;
      }

      @media print {
        #crsUnitNavBar,
        #crsStickySaveBar,
        .crs-dd-jump-pill {
          display: none !important;
        }
      }
    `;
    document.head.appendChild(style);
    DD.styleInjected = true;
  }

  // ==========================================================================
  // 2. ตัวช่วยกลาง (STATE, Schema, ชนิดคอลัมน์, หน่วยงาน, GAS Bridge)
  // ==========================================================================
  function safeState() {
    try { return (typeof STATE !== 'undefined' && STATE) ? STATE : {}; } catch (e) { return {}; }
  }

  function safeIsGas() {
    try { if (typeof IS_GAS !== 'undefined') return Boolean(IS_GAS); } catch (e) {}
    return Boolean(window.google && window.google.script && window.google.script.run);
  }

  function safeToast(msg, type) {
    try {
      if (typeof showToast === 'function') { showToast(msg, type || 'info'); return; }
    } catch (e) {}
    console.log('[BureauDrilldown]', msg);
  }

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function escJs(str) {
    return String(str == null ? '' : str).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, ' ');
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

  function fmtNumVal(val, colType) {
    const num = Number(val || 0) || 0;
    if (colType === 'decimal') {
      return num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    return num.toLocaleString();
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
      if (c.type === 'computed') dataObj[c.key] = computeColValForRow(dataObj, c);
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
    try { if (typeof getFormSchemaByKey === 'function') return getFormSchemaByKey(formKey); } catch (e) {}
    const st = safeState();
    return (st.formSchemas && st.formSchemas[formKey]) ? st.formSchemas[formKey] : null;
  }

  function getTargetBureaus(formKey) {
    try {
      if (typeof getTargetUnitsForFormJS === 'function') return getTargetUnitsForFormJS(formKey);
    } catch (e) {}
    const st = safeState();
    return (Array.isArray(st.bureaus) && st.bureaus.length) ? st.bureaus.slice() : Object.keys(FALLBACK_BUREAU_DIVISIONS);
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
    return FALLBACK_BUREAU_DIVISIONS[bureauName] ? FALLBACK_BUREAU_DIVISIONS[bureauName].slice() : [];
  }

  function callGasPromise(fnName, arg1, arg2) {
    return new Promise(function (resolve, reject) {
      if (!safeIsGas()) { reject(new Error('DEMO_MODE')); return; }
      const runner = window.google.script.run
        .withSuccessHandler(function (res) { resolve(res); })
        .withFailureHandler(function (err) { reject(err || new Error('Server error')); });
      if (typeof runner[fnName] !== 'function') { reject(new Error('ไม่พบฟังก์ชัน ' + fnName)); return; }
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
      if (typeof scheduleSummaryDashboardUpdate === 'function') scheduleSummaryDashboardUpdate();
      else if (typeof renderSummaryDashboardSection === 'function') renderSummaryDashboardSection();
    } catch (e) {}
  }

  // ==========================================================================
  // 3. ตรวจจับบริบทปัจจุบันของหน้า 5
  // ==========================================================================
  function detectSummaryContext() {
    const st = safeState();
    let formKey = st.summaryFormKey || '';
    if (!formKey || !safeGetSchema(formKey)) formKey = 'FORM_1_1';

    const schema = safeGetSchema(formKey);
    let periodKey = 'INIT';
    if (schema && schema.periodMode === 'SEMI_ANNUAL') {
      periodKey = (st.summarySemiPeriod === '12M') ? '12M' : '6M';
    }
    const storageFormKey = (schema && schema.periodMode === 'SEMI_ANNUAL')
      ? (formKey + '__' + periodKey)
      : formKey;

    return {
      formKey: formKey,
      schema: schema,
      periodKey: periodKey,
      storageFormKey: storageFormKey,
      isEditableDivMode: Boolean(EDITABLE_DIV_FORMS[formKey])
    };
  }

  function extractBureauNameFromRow(tr) {
    if (!tr || tr.getAttribute('data-crs-drilldown') === '1') return '';
    const cachedAttr = tr.getAttribute('data-crs-dd-bureau') || tr.getAttribute('data-crs-unit');
    if (cachedAttr) return cachedAttr;
    const tds = tr.children;
    if (!tds || tds.length < 2) return '';
    const clone = tds[1].cloneNode(true);
    clone.querySelectorAll('.crs-row-badge-wrap, .crs-dd-ui, button').forEach(function (n) { n.remove(); });
    const text = String(clone.textContent || '')
      .replace(/ไม่มีเหตุ|N\/A|บันทึกแล้ว|กรอกยอดรวม|รายงาน 0/g, '')
      .trim().split('\n')[0].trim();
    if (!text || text.indexOf('รวมทั้ง') === 0) return '';
    return text;
  }

  // ==========================================================================
  // 4. จัดการแคช & โหลดข้อมูลราย บก./ภ.จว. (00_Division_Summary)
  // ==========================================================================
  function ensureDivCacheSlot(storageFormKey) {
    if (!DD.divCache[storageFormKey]) {
      DD.divCache[storageFormKey] = { loaded: false, loading: false, bureaus: {} };
    }
    return DD.divCache[storageFormKey];
  }

  function flushFormWaiters(storageFormKey) {
    const list = DD.formWaiters[storageFormKey];
    if (!Array.isArray(list) || !list.length) return;
    DD.formWaiters[storageFormKey] = [];
    list.forEach(function (fn) { try { if (typeof fn === 'function') fn(); } catch (e) {} });
  }

  function ensureDivisionsLoaded(storageFormKey, onLoadedCb) {
    if (!storageFormKey) { if (typeof onLoadedCb === 'function') onLoadedCb(); return; }
    const baseFk = String(storageFormKey).split('__')[0];
    if (!EDITABLE_DIV_FORMS[baseFk]) { if (typeof onLoadedCb === 'function') onLoadedCb(); return; }

    const slot = ensureDivCacheSlot(storageFormKey);
    if (slot.loaded) { if (typeof onLoadedCb === 'function') onLoadedCb(); return; }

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
        if (res && res.success && res.bureaus) slot.bureaus = res.bureaus;
        flushFormWaiters(storageFormKey);
        scheduleRefresh(30);
        notifyDashboardRefresh();
      })
      .catch(function (err) {
        slot.loading = false;
        console.warn('[BureauDrilldown] getDivisionSummariesForForm error:', err);
        flushFormWaiters(storageFormKey);
      });
  }

  function ensureAllDivisionsLoaded(onLoadedCb) {
    if (DD.allDivsLoaded) { if (typeof onLoadedCb === 'function') onLoadedCb(); return; }
    if (typeof onLoadedCb === 'function') DD.allDivsWaiters.push(onLoadedCb);
    if (DD.allDivsLoading) return;
    DD.allDivsLoading = true;

    const flushAll = function () {
      const cbs = DD.allDivsWaiters.slice();
      DD.allDivsWaiters = [];
      cbs.forEach(function (fn) { try { if (typeof fn === 'function') fn(); } catch (e) {} });
    };

    if (!safeIsGas()) {
      DD.allDivsLoading = false;
      DD.allDivsLoaded = true;
      Object.keys(EDITABLE_DIV_FORMS).forEach(function (fk) { ensureDivCacheSlot(fk).loaded = true; });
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
          sl.loaded = true; sl.loading = false;
          sl.bureaus = byForm[fk] || sl.bureaus || {};
        });
        Object.keys(byForm).forEach(function (fk) {
          const sl = ensureDivCacheSlot(fk);
          sl.loaded = true; sl.loading = false;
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
      if (typeof v === 'number') { if (!isNaN(v) && v !== 0) return true; }
      else {
        const s = String(v == null ? '' : v).trim();
        if (s !== '' && s !== '0') return true;
      }
    }
    return false;
  }

  function getOrBuildBureauDraft(ctx, bureauName) {
    const dk = draftKey(ctx.storageFormKey, bureauName);
    if (DD.drafts[dk]) return DD.drafts[dk];

    const slot = ensureDivCacheSlot(ctx.storageFormKey);
    const savedList = Array.isArray(slot.bureaus[bureauName]) ? slot.bureaus[bureauName] : [];
    const savedByName = {};
    savedList.forEach(function (rec) { savedByName[String(rec.divisionName || '').trim()] = rec; });

    const stdDivs = getDivisionsForBureau(bureauName);
    const cols = (ctx.schema && Array.isArray(ctx.schema.columns)) ? ctx.schema.columns : [];

    const hydrateData = function (rec) {
      const dataObj = {};
      cols.forEach(function (c) {
        if (c.type === 'computed') { dataObj[c.key] = 0; return; }
        const val = (rec && rec.data) ? rec.data[c.key] : undefined;
        dataObj[c.key] = isEditableNumCol(c.type) ? parseCleanNum(val, c.type) : String(val != null ? val : '');
      });
      applyComputedToDataObj(ctx.schema, dataObj);
      return dataObj;
    };

    const rows = [];
    const seen = {};

    stdDivs.forEach(function (divName) {
      seen[divName] = true;
      const rec = savedByName[divName] || null;
      rows.push({
        divisionName: divName,
        data: hydrateData(rec),
        isZeroReport: Boolean(rec && (rec.isZeroReport || (rec.data && rec.data._zeroReport))),
        isCustom: false,
        savedInDb: Boolean(rec),
        updatedAt: rec ? (rec.updatedAt || '') : '',
        changeType: rec ? (rec.changeType || '') : '',
        dirty: false
      });
    });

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
   * API กลางสำหรับกราฟหน้า 5 (JS_05) และหน้า 6 (JS_06)
   */
  function getLiveDivisionRows(formKey, bureauName, periodKeyOpt) {
    const schema = safeGetSchema(formKey);
    const stdDivs = getDivisionsForBureau(bureauName);
    if (!schema || !bureauName || !EDITABLE_DIV_FORMS[formKey]) {
      return { loaded: true, loading: false, hasDivData: false, rows: [], stdDivisions: stdDivs };
    }
    const pk = (schema.periodMode === 'SEMI_ANNUAL') ? ((periodKeyOpt === '12M') ? '12M' : '6M') : 'INIT';
    const storageKey = (schema.periodMode === 'SEMI_ANNUAL') ? (formKey + '__' + pk) : formKey;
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

    return {
      loaded: true,
      loading: false,
      hasDivData: rows.some(function (r) { return r.hasData; }),
      rows: rows,
      stdDivisions: stdDivs
    };
  }

  // ==========================================================================
  // 5. Hybrid Roll-Up: รวมยอดจากราย บก. ซิงก์เข้า STATE.summaryDraft และแถวแม่ 10 บช.
  // ==========================================================================
  function computeRolledUpBureauObj(ctx, bureauName) {
    const draftRows = getOrBuildBureauDraft(ctx, bureauName);
    const filledRows = draftRows.filter(function (r) { return rowHasDivContent(r.data, r.isZeroReport); });
    const cols = (ctx.schema && Array.isArray(ctx.schema.columns)) ? ctx.schema.columns : [];
    const primaryKey = (ctx.schema && ctx.schema.primaryMetricKey) || 'total';

    const out = {};
    cols.forEach(function (c) { out[c.key] = isAnyNumCol(c.type) ? 0 : ''; });

    let bestDivName = '';
    let bestDivVal = -1;
    let firstLink = '';
    let allZero = filledRows.length > 0;

    filledRows.forEach(function (r) {
      applyComputedToDataObj(ctx.schema, r.data);
      const pv = Number(r.data[primaryKey] || 0) || 0;
      const dn = String(r.divisionName || '').trim();
      if (dn && pv > bestDivVal) { bestDivVal = pv; bestDivName = dn; }

      cols.forEach(function (c) {
        if (isEditableNumCol(c.type)) {
          const v = Number(r.data[c.key] || 0) || 0;
          out[c.key] += v;
          if (v !== 0) allZero = false;
        } else if ((c.type === 'link' || c.key === 'fileLink') && !firstLink && String(r.data[c.key] || '').trim()) {
          firstLink = String(r.data[c.key]).trim();
        }
      });
    });

    cols.forEach(function (c) {
      if (c.type === 'decimal') out[c.key] = Math.round((out[c.key] || 0) * 100) / 100;
      else if (c.type === 'number' || c.type === 'manual_total') out[c.key] = Math.round(out[c.key] || 0);
      else if (c.type === 'division') out[c.key] = bestDivVal > 0 ? bestDivName : '';
      else if (c.type === 'link' || c.key === 'fileLink') out[c.key] = firstLink;
      else if (c.key === 'note' && filledRows.length > 0) out[c.key] = 'รวมจาก ' + filledRows.length + ' บก./ภ.จว.';
    });

    applyComputedToDataObj(ctx.schema, out);
    if (filledRows.length > 0 && allZero) out._zeroReport = true;
    return { data: out, filledCount: filledRows.length, bestDivName: bestDivName, bestDivVal: bestDivVal };
  }

  function syncBureauRollupToStateAndTable(ctx, bureauName) {
    const stats = getBureauDivisionStats(ctx, bureauName);
    const st = safeState();
    if (!st.summaryDraft) st.summaryDraft = {};

    const tbody = document.getElementById('summaryTableBody');
    const parentTr = findParentBureauRow(tbody, bureauName);
    const cols = (ctx.schema && Array.isArray(ctx.schema.columns)) ? ctx.schema.columns : [];

    if (!stats.hasDivData) {
      if (parentTr) {
        parentTr.querySelectorAll('.crs-dd-rollup-locked').forEach(function (inp) {
          inp.readOnly = false;
          inp.classList.remove('crs-dd-rollup-locked');
        });
      }
      return;
    }

    const rolled = computeRolledUpBureauObj(ctx, bureauName);
    st.summaryDraft[bureauName] = Object.assign({}, st.summaryDraft[bureauName] || {}, rolled.data);

    // อัปเดตแถวในตารางภาพรวม 10 บช. ให้ตรงและล็อกช่องที่รวมจาก บก.
    if (parentTr) {
      const tds = Array.from(parentTr.children);
      cols.forEach(function (col, idx) {
        const td = tds[2 + idx];
        if (!td) return;
        if (col.type === 'computed') {
          td.innerHTML = formatComputedBadgeHtml(rolled.data[col.key], col);
          return;
        }
        const inp = td.querySelector('input, select, textarea');
        if (!inp) return;
        if (isEditableNumCol(col.type) || col.type === 'division') {
          inp.value = String(rolled.data[col.key] != null ? rolled.data[col.key] : '');
          inp.readOnly = true;
          inp.classList.add('crs-dd-rollup-locked');
          inp.title = 'รวมยอดอัตโนมัติจาก ' + rolled.filledCount + ' บก./ภ.จว. (คลิกแท็บ ' + bureauName + ' เพื่อแก้ไข)';
        }
      });
    }

    if (typeof renderSummaryTotalsFooter === 'function' && ctx.schema) {
      try { renderSummaryTotalsFooter(ctx.schema); } catch (e) {}
    }
  }

  function findParentBureauRow(tbody, bureauName) {
    if (!tbody) return null;
    const rows = Array.from(tbody.children);
    for (let i = 0; i < rows.length; i++) {
      if (extractBureauNameFromRow(rows[i]) === bureauName) return rows[i];
    }
    return null;
  }

  // ==========================================================================
  // 6. การจัดการแถบเลือกหน่วยแบบที่ 1 (#crsUnitNavBar) และหน้าจอกรอกราย บก. (#crsDivisionFocusCard)
  // ==========================================================================
  function getActiveFocusBureau(formKeyOpt) {
    const ctx = detectSummaryContext();
    const fk = formKeyOpt || ctx.formKey;
    return String(DD.focusBureauByForm[fk] || '').trim();
  }

  function setFocusBureau(bureauName, formKeyOpt, silentOpt) {
    const ctx = detectSummaryContext();
    const fk = formKeyOpt || ctx.formKey;
    const cleanB = (bureauName && bureauName !== 'ALL') ? String(bureauName).trim() : '';

    if (!cleanB) delete DD.focusBureauByForm[fk];
    else DD.focusBureauByForm[fk] = cleanB;

    if (cleanB && EDITABLE_DIV_FORMS[fk]) {
      const schema = safeGetSchema(fk);
      const pk = (schema && schema.periodMode === 'SEMI_ANNUAL') ? ctx.periodKey : 'INIT';
      const storageKey = (schema && schema.periodMode === 'SEMI_ANNUAL') ? (fk + '__' + pk) : fk;
      ensureDivisionsLoaded(storageKey, function () {
        renderUnitModeUI();
        notifyDashboardRefresh();
      });
    }

    if (!silentOpt) {
      renderUnitModeUI();
      notifyDashboardRefresh();
    }
  }

  /**
   * วาดแถบเลือกหน่วยแบบที่ 1: [ 📊 ภาพรวม 10 บช. ] [ บช.น. (9/9) ] [ ภ.1 (4/9) ] ... [ ภ.9 ]
   */
  function renderUnifiedUnitNavBar(ctx) {
    const dashSec = document.getElementById('summaryDashboardSection');
    const mainCard = document.getElementById('summaryMainTableCard');
    const anchorEl = dashSec || mainCard;
    if (!anchorEl || !anchorEl.parentElement) return;

    let bar = document.getElementById('crsUnitNavBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'crsUnitNavBar';
      bar.className = 'no-print bg-white rounded-2xl border border-slate-200 px-3.5 py-2.5 shadow-xs space-y-2';
      bar.setAttribute('data-crs-drilldown', '1');
      bar.setAttribute('data-crs-tracker-ui', '1');
      anchorEl.parentElement.insertBefore(bar, anchorEl);
    }

    if (!ctx.isEditableDivMode) {
      bar.classList.add('hidden');
      return;
    }
    bar.classList.remove('hidden');

    const activeB = getActiveFocusBureau(ctx.formKey);
    const bureaus = getTargetBureaus(ctx.formKey);
    let reportedBureausCount = 0;

    const bureauBtnsHtml = bureaus.map(function (bName) {
      const stats = getBureauDivisionStats(ctx, bName);
      const isAct = (activeB === bName);
      const hasDirect = (typeof hasBureauMeaningfulData === 'function' && ctx.schema)
        ? hasBureauMeaningfulData(bName, ctx.schema)
        : false;
      if (stats.hasDivData || hasDirect) reportedBureausCount++;

      let pillHtml = '';
      if (stats.hasDivData) {
        const isComplete = stats.filled >= stats.total && stats.total > 0;
        const pCls = isAct
          ? 'bg-white/20 text-white'
          : (isComplete ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-navy-800');
        pillHtml = `<span class="crs-unit-pill-cnt ${pCls}">${stats.filled}/${stats.total}${isComplete ? ' ✓' : ''}</span>`;
      } else if (hasDirect) {
        const pCls = isAct ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700 border border-emerald-200';
        pillHtml = `<span class="crs-unit-pill-cnt ${pCls}">ยอดรวม ✓</span>`;
      } else {
        const pCls = isAct ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-400';
        pillHtml = `<span class="crs-unit-pill-cnt ${pCls}">0/${stats.total}</span>`;
      }

      const dirtyDot = stats.hasDirty
        ? '<span class="w-2 h-2 rounded-full bg-amber-400 inline-block" title="มีการแก้ไขราย บก. ยังไม่บันทึก"></span>'
        : '';

      return `
        <button type="button" data-active="${isAct ? 'true' : 'false'}"
          onclick="CRSBureauDrilldown.setFocusBureau('${escJs(bName)}')"
          title="ดูกราฟ การ์ด KPI และกรอกข้อมูลราย บก./ภ.จว. ของ ${escHtml(bName)}"
          class="crs-unit-tab-btn">
          <span>${escHtml(bName)}</span>
          ${pillHtml}
          ${dirtyDot}
        </button>`;
    }).join('');

    const overviewActive = !activeB;
    const overviewBtnHtml = `
      <button type="button" data-overview="true" data-active="${overviewActive ? 'true' : 'false'}"
        onclick="CRSBureauDrilldown.setFocusBureau('')"
        title="แสดงภาพรวมทั้ง ${bureaus.length} กองบัญชาการ"
        class="crs-unit-tab-btn">
        <span>📊 ภาพรวม ${bureaus.length} บช.</span>
        <span class="crs-unit-pill-cnt ${overviewActive ? 'bg-white/20 text-amber-200' : 'bg-navy-50 text-navy-800'}">${reportedBureausCount}/${bureaus.length}</span>
      </button>`;

    const modeHint = activeB
      ? `<span class="text-[11px] font-bold text-indigo-700">🔎 กำลังแสดงเฉพาะ <b>${escHtml(activeB)}</b> (กราฟ + KPI + ตารางราย บก. ซิงก์ตรงกัน)</span>`
      : `<span class="text-[11px] text-slate-500">💡 กดชื่อ <b>บช.</b> ด้านซ้าย หรือคลิกแท่งกราฟ เพื่อเจาะดูและกรอกรายละเอียดระดับ <b>บก./ภ.จว.</b></span>`;

    bar.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-1.5">
          ${overviewBtnHtml}
          ${bureauBtnsHtml}
        </div>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
        ${modeHint}
        ${activeB
          ? `<button type="button" onclick="CRSBureauDrilldown.setFocusBureau('')"
               class="text-[11px] font-bold text-navy-700 hover:underline">↩ กลับภาพรวม ${bureaus.length} บช.</button>`
          : ''}
      </div>
    `;
  }

  /**
   * สร้างหัวตาราง 2 ชั้นมาตรฐานเดียวกับ JS_04 สำหรับหน้าจอกรอกราย บก./ภ.จว.
   */
  function buildFocusDivisionTwoTierHeader(schema, bureauName) {
    const cols = (schema && Array.isArray(schema.columns)) ? schema.columns : [];
    const displayCols = cols.filter(function (c) { return c.type !== 'division'; });
    const hasGroups = displayCols.some(function (c) { return c.group && String(c.group).trim() !== ''; });

    const getW = function (c) {
      if (c.type === 'link') return 'min-w-[210px]';
      if (c.type === 'text') return 'min-w-[155px]';
      if (c.type === 'manual_total' || c.type === 'computed') return 'min-w-[92px]';
      return 'min-w-[78px]';
    };
    const getHi = function (c) {
      if (c.type === 'manual_total') return 'th-manual-total';
      if (c.type === 'computed') return 'bg-sky-800 text-sky-100';
      return '';
    };

    if (!hasGroups) {
      const ths = displayCols.map(function (c) {
        const autoTag = c.type === 'computed' ? '<div class="text-[10px] font-normal opacity-80">(อัตโนมัติ)</div>' : '';
        return `<th class="px-2.5 py-3 text-center ${getW(c)} ${getHi(c)}">${escHtml(c.label)}${autoTag}</th>`;
      }).join('');
      return {
        displayCols: displayCols,
        theadHtml: `<tr class="header-tier-1">
          <th class="sticky-col-1 px-2.5 py-3 text-center">ลำดับ</th>
          <th class="sticky-col-2 px-3 py-3 text-left">บก./ภ.จว. (${escHtml(bureauName)})</th>
          ${ths}
          <th class="px-2.5 py-3 text-center min-w-[125px]">สถานะ / 0️⃣</th>
        </tr>`
      };
    }

    let r1 =
      `<th rowspan="2" class="sticky-col-1 px-2.5 py-2 text-center">ลำดับ</th>` +
      `<th rowspan="2" class="sticky-col-2 px-3 py-2 text-left">บก./ภ.จว. (${escHtml(bureauName)})</th>`;
    let r2 = '';

    let i = 0;
    while (i < displayCols.length) {
      const grp = displayCols[i].group ? String(displayCols[i].group).trim() : '';
      if (grp) {
        let span = 1;
        while (i + span < displayCols.length && String(displayCols[i + span].group || '').trim() === grp) span++;
        r1 += `<th colspan="${span}" class="px-2 py-2 text-center">${escHtml(grp)}</th>`;
        for (let k = 0; k < span; k++) {
          const sc = displayCols[i + k];
          const autoTag = sc.type === 'computed' ? '<div class="text-[10px] font-normal opacity-80">(อัตโนมัติ)</div>' : '';
          r2 += `<th class="px-2 py-2 text-center ${getW(sc)} ${getHi(sc)}">${escHtml(sc.label)}${autoTag}</th>`;
        }
        i += span;
      } else {
        const sc = displayCols[i];
        const autoTag = sc.type === 'computed' ? '<div class="text-[10px] font-normal opacity-80">(อัตโนมัติ)</div>' : '';
        r1 += `<th rowspan="2" class="px-2 py-2 text-center ${getW(sc)} ${getHi(sc)}">${escHtml(sc.label)}${autoTag}</th>`;
        i++;
      }
    }

    r1 += '<th rowspan="2" class="px-2.5 py-2 text-center min-w-[125px]">สถานะ / 0️⃣</th>';
    return {
      displayCols: displayCols,
      theadHtml: `<tr class="header-tier-1">${r1}</tr><tr class="header-tier-2">${r2}</tr>`
    };
  }

  /**
   * วาดการ์ดตารางกรอกรายละเอียดเฉพาะ บช. ที่เลือก (#crsDivisionFocusCard)
   */
  function renderFocusedBureauEditorCard(ctx, bureauName) {
    const mainCard = document.getElementById('summaryMainTableCard');
    if (!mainCard || !mainCard.parentElement) return;

    let card = document.getElementById('crsDivisionFocusCard');
    if (!card) {
      card = document.createElement('div');
      card.id = 'crsDivisionFocusCard';
      card.className = 'bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden';
      card.setAttribute('data-crs-drilldown', '1');
      card.setAttribute('data-crs-tracker-ui', '1');
      mainCard.insertAdjacentElement('afterend', card);
    }

    if (!ctx.isEditableDivMode || !bureauName) {
      card.classList.add('hidden');
      mainCard.classList.remove('crs-dd-focus-hidden');
      return;
    }

    // โหมดเจาะ บช. เดี่ยว -> ซ่อนตารางภาพรวม 10 บช. แล้วโชว์ตารางราย บก. ของ บช. นี้แทนที่อย่างสะอาดตา
    mainCard.classList.add('crs-dd-focus-hidden');
    card.classList.remove('hidden');

    const dk = draftKey(ctx.storageFormKey, bureauName);
    const slot = ensureDivCacheSlot(ctx.storageFormKey);
    const isSaving = Boolean(DD.savingMap[dk]);

    if (slot.loading && !slot.loaded && !DD.drafts[dk]) {
      card.innerHTML = `
        <div class="px-4 py-3 bg-navy-900 text-white flex items-center justify-between">
          <h3 class="text-sm sm:text-base font-bold">🏛️ ${escHtml(ctx.schema.short)} — รายละเอียดระดับ บก./ภ.จว. (${escHtml(bureauName)})</h3>
        </div>
        <div class="p-10 text-center text-xs font-bold text-navy-800">⏳ กำลังโหลดข้อมูลราย บก./ภ.จว. ของ ${escHtml(bureauName)} จาก Google Sheets...</div>`;
      return;
    }

    const draftRows = getOrBuildBureauDraft(ctx, bureauName);
    const rolled = computeRolledUpBureauObj(ctx, bureauName);
    const headerInfo = buildFocusDivisionTwoTierHeader(ctx.schema, bureauName);
    const displayCols = headerInfo.displayCols;
    const isForm5 = (ctx.formKey === 'FORM_5');

    let filledCount = 0;
    let dirtyCount = 0;

    const bodyRowsHtml = draftRows.map(function (rowObj, rIdx) {
      applyComputedToDataObj(ctx.schema, rowObj.data);
      const hasVal = rowHasDivContent(rowObj.data, rowObj.isZeroReport);
      if (hasVal) filledCount++;
      if (rowObj.dirty) dirtyCount++;

      const isTopPostDiv = isForm5 && rolled.bestDivVal > 0 && rolled.bestDivName === rowObj.divisionName;

      let statusPill = '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">⭕ ยังไม่ส่ง</span>';
      if (rowObj.dirty) {
        statusPill = '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">⚡ รอบันทึก</span>';
      } else if (rowObj.isZeroReport && hasVal) {
        statusPill = '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 border border-sky-200">0️⃣ ไม่มีเหตุ</span>';
      } else if (hasVal) {
        if (rowObj.changeType === 'NEW') statusPill = '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">🆕 เพิ่มใหม่</span>';
        else if (rowObj.changeType === 'UPDATED') statusPill = '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">✏️ แก้ไขแล้ว</span>';
        else statusPill = '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">✓ ส่งแล้ว</span>';
      }

      const timeSub = rowObj.updatedAt
        ? `<div class="text-[9px] text-slate-400 mt-0.5">${escHtml(formatShortTime(rowObj.updatedAt))}</div>`
        : '';

      const zeroBtnCls = rowObj.isZeroReport
        ? 'bg-sky-600 text-white border-sky-600'
        : 'bg-white hover:bg-sky-50 text-slate-500 border-slate-300';

      const nameWidget = rowObj.isCustom
        ? `<div class="flex items-center gap-1">
             <input type="text" value="${escHtml(rowObj.divisionName)}" placeholder="ระบุชื่อ บก./หน่วยย่อย..."
               onchange="CRSBureauDrilldown.onDivNameChange('${escJs(bureauName)}',${rIdx},this.value)"
               class="crs-dd-input !w-36 !py-1 font-bold text-navy-900" />
             <button type="button" onclick="CRSBureauDrilldown.removeCustomDivRow('${escJs(bureauName)}',${rIdx})"
               title="ลบหน่วยย่อยนี้"
               class="no-print px-1.5 py-0.5 rounded bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold">&times;</button>
           </div>`
        : `<div class="flex items-center gap-1.5">
             <span class="font-bold text-navy-900">${escHtml(rowObj.divisionName)}</span>
             ${isTopPostDiv ? '<span class="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[9px] font-extrabold">🏆 โพสต์สูงสุด</span>' : ''}
           </div>`;

      const cellsHtml = displayCols.map(function (c) {
        const k = c.key;
        if (c.type === 'computed') {
          const val = computeColValForRow(rowObj.data, c);
          return `<td class="crs-dd-comp-cell px-2.5 py-2" data-dd-comp="${escHtml(bureauName)}|${rIdx}|${escHtml(k)}">${formatComputedBadgeHtml(val, c)}</td>`;
        }
        const dirtyCls = rowObj.dirty ? ' crs-dd-input-dirty' : '';
        if (isEditableNumCol(c.type)) {
          const v = rowObj.data[k] != null ? rowObj.data[k] : 0;
          const totCls = (c.type === 'manual_total') ? ' crs-dd-input-total' : '';
          return `
            <td class="px-1.5 py-1.5">
              <input type="number" ${c.type === 'decimal' ? 'step="0.01"' : 'step="1"'} min="0"
                value="${escHtml(v)}"
                data-dd-bureau="${escHtml(bureauName)}" data-dd-row="${rIdx}" data-dd-col="${escHtml(k)}"
                oninput="CRSBureauDrilldown.onDivCellInput('${escJs(bureauName)}',${rIdx},'${escJs(k)}',this.value,this)"
                onkeydown="CRSBureauDrilldown.onDivCellKeyDown(event,'${escJs(bureauName)}',${rIdx},'${escJs(k)}')"
                onpaste="CRSBureauDrilldown.onDivCellPaste(event,'${escJs(bureauName)}',${rIdx},'${escJs(k)}')"
                class="crs-dd-input crs-dd-input-num${totCls}${dirtyCls}" />
            </td>`;
        }
        const sv = rowObj.data[k] != null ? rowObj.data[k] : '';
        return `
          <td class="px-1.5 py-1.5">
            <input type="text" value="${escHtml(sv)}"
              placeholder="${c.type === 'link' || c.key === 'fileLink' ? 'https://...' : (c.placeholder || '')}"
              data-dd-bureau="${escHtml(bureauName)}" data-dd-row="${rIdx}" data-dd-col="${escHtml(k)}"
              oninput="CRSBureauDrilldown.onDivCellInput('${escJs(bureauName)}',${rIdx},'${escJs(k)}',this.value,this)"
              onkeydown="CRSBureauDrilldown.onDivCellKeyDown(event,'${escJs(bureauName)}',${rIdx},'${escJs(k)}')"
              onpaste="CRSBureauDrilldown.onDivCellPaste(event,'${escJs(bureauName)}',${rIdx},'${escJs(k)}')"
              class="crs-dd-input min-w-[110px]${dirtyCls}" />
          </td>`;
      }).join('');

      const rowBg = rowObj.dirty ? 'bg-amber-50/40' : (rowObj.isZeroReport ? 'bg-sky-50/30' : '');
      return `
        <tr class="${rowBg}" data-crs-dd-parent="${escHtml(bureauName)}" data-crs-dd-idx="${rIdx}">
          <td class="sticky-col-1 px-2.5 py-2 text-center font-semibold text-slate-500">${rIdx + 1}</td>
          <td class="sticky-col-2 px-3 py-2 whitespace-nowrap">${nameWidget}</td>
          ${cellsHtml}
          <td class="px-2 py-1.5 text-center whitespace-nowrap">
            <div class="inline-flex items-center gap-1">
              ${statusPill}
              <button type="button" onclick="CRSBureauDrilldown.toggleZeroReport('${escJs(bureauName)}',${rIdx})"
                title="ติ๊ก/ยกเลิก 'ไม่มีเหตุ / รายงาน 0' (นับว่า บก. นี้ส่งรายงานแล้วแม้ตัวเลขเป็น 0)"
                class="no-print px-1.5 py-0.5 rounded text-[10px] font-bold border transition ${zeroBtnCls}">0️⃣</button>
            </div>
            ${timeSub}
          </td>
        </tr>`;
    }).join('');

    const footCellsHtml = displayCols.map(function (c) {
      if (isAnyNumCol(c.type)) {
        const val = rolled.data[c.key] || 0;
        const inner = (c.type === 'computed' && Array.isArray(c.diffOf))
          ? formatComputedBadgeHtml(val, c)
          : fmtNumVal(val, c.type);
        return `<td id="crs-dd-foot-${escHtml(c.key)}" class="px-2.5 py-3 text-right text-sm">${inner}</td>`;
      }
      return '<td></td>';
    }).join('');

    const isConfirmClear = Boolean(DD.clearConfirmTimers[dk]);
    const clearBtnHtml = (filledCount > 0 || (slot.bureaus[bureauName] && slot.bureaus[bureauName].length > 0))
      ? `<button type="button" ${isSaving ? 'disabled' : ''}
           onclick="CRSBureauDrilldown.clearBureauDivisions('${escJs(bureauName)}')"
           class="px-2.5 py-1.5 rounded-xl text-xs font-bold border transition ${
             isConfirmClear ? 'bg-rose-600 text-white border-rose-600 animate-pulse' : 'bg-white/10 hover:bg-rose-500/80 text-rose-100 border-white/20'
           }">
           ${isConfirmClear ? '⚠️ กดซ้ำเพื่อยืนยันล้างราย บก.' : '🗑️ ล้างข้อมูลย่อย'}
         </button>`
      : '';

    card.innerHTML = `
      <div class="px-4 py-3 bg-navy-900 text-white flex flex-wrap items-center justify-between gap-2">
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="px-2 py-0.5 rounded-md bg-amber-400 text-navy-900 text-[11px] font-extrabold">${escHtml(bureauName)}</span>
            <h3 class="text-sm sm:text-base font-bold">${escHtml(ctx.schema.short)} — รายละเอียดระดับ บก./ภ.จว. (${draftRows.length} หน่วย)</h3>
          </div>
          <p class="text-[11px] text-blue-200 mt-0.5">
            ส่งแล้ว <b class="text-emerald-300">${filledCount}/${draftRows.length} บก.</b>
            ${dirtyCount > 0 ? ` &bull; <b class="text-amber-300">แก้ไขค้าง ${dirtyCount} บก. (กด Ctrl+S เพื่อบันทึกทันที)</b>` : ' &bull; พิมพ์แก้ตัวเลขหรือกด Ctrl+V วางจาก Excel ได้ทันที (ยอดรวม บช., KPI และกราฟขยับสด)'}
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 no-print">
          <button type="button" onclick="CRSBureauDrilldown.openPasteModal('${escJs(bureauName)}')"
            class="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-amber-400 hover:bg-amber-300 text-navy-900 shadow-2xs transition">
            ⚡ วาง Excel ราย บก.
          </button>
          <button type="button" onclick="CRSBureauDrilldown.addCustomDivRow('${escJs(bureauName)}')"
            class="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-white border border-white/20 transition">
            + เพิ่มหน่วยย่อย
          </button>
          <button type="button" onclick="CRSBureauDrilldown.copyDivisionReminder('${escJs(bureauName)}')"
            class="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-100 border border-emerald-400/40 transition">
            📋 ทวง บก. (LINE)
          </button>
          ${clearBtnHtml}
          <button type="button" ${isSaving ? 'disabled' : ''}
            onclick="CRSBureauDrilldown.saveBureauDivisions('${escJs(bureauName)}')"
            class="px-3.5 py-1.5 rounded-xl text-xs font-extrabold bg-emerald-500 hover:bg-emerald-400 text-white shadow-xs transition disabled:opacity-50">
            ${isSaving ? '⏳ กำลังบันทึก...' : ('💾 บันทึก ' + escHtml(bureauName))}
          </button>
        </div>
      </div>

      <div class="overflow-x-auto custom-scroll">
        <table class="summary-table text-xs">
          <thead>${headerInfo.theadHtml}</thead>
          <tbody id="crsDivisionFocusBody">${bodyRowsHtml}</tbody>
          <tfoot>
            <tr class="bg-navy-50 text-navy-900 font-extrabold border-t-2 border-navy-600/40">
              <td colspan="2" class="sticky-col-1 px-3 py-3 text-right">รวมทั้ง ${escHtml(bureauName)}</td>
              ${footCellsHtml}
              <td class="px-2 py-3 text-center text-xs text-emerald-700">ส่งแล้ว ${filledCount}/${draftRows.length} บก.</td>
            </tr>
          </tfoot>
        </table>
      </div>
    `;
  }

  /**
   * อัปเดตตารางภาพรวม 10 บช. ในโหมด [📊 ภาพรวม 10 บช.]:
   * ใส่ปุ่มลัด [ดู/แก้ 9 บก. →] ข้างชื่อ บช. และล็อกช่องของ บช. ที่รวมยอดมาจากราย บก. (Hybrid)
   */
  function decorateOverviewBureauRows(ctx) {
    const tbody = document.getElementById('summaryTableBody');
    if (!tbody || !ctx.isEditableDivMode) return;

    const parentRows = Array.from(tbody.children).filter(function (tr) {
      return tr.getAttribute('data-crs-drilldown') !== '1';
    });

    parentRows.forEach(function (tr) {
      const bureauName = extractBureauNameFromRow(tr);
      if (!bureauName) return;
      const stdLen = getDivisionsForBureau(bureauName).length;
      if (stdLen === 0) return;

      tr.setAttribute('data-crs-dd-bureau', bureauName);
      const nameTd = tr.children[1];
      if (!nameTd) return;
      nameTd.querySelectorAll('.crs-dd-ui').forEach(function (n) { n.remove(); });

      const stats = getBureauDivisionStats(ctx, bureauName);
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'crs-dd-jump-pill crs-dd-ui no-print ' +
        (stats.hasDivData
          ? (stats.filled >= stats.total ? 'crs-dd-pill-done' : 'crs-dd-pill-partial')
          : 'crs-dd-pill-direct');
      pill.setAttribute('data-crs-tracker-ui', '1');
      pill.textContent = stats.hasDivData
        ? ((stats.hasDirty ? '⚡ ' : '') + stats.filled + '/' + stats.total + ' บก. →')
        : ('แยก ' + stats.total + ' บก. →');
      pill.title = 'คลิกเพื่อเปิดกรอกและดูกราฟราย บก./ภ.จว. ของ ' + bureauName;
      pill.onclick = function (evt) {
        evt.stopPropagation();
        setFocusBureau(bureauName, ctx.formKey, false);
      };

      const js08Badge = nameTd.querySelector('.crs-row-badge-wrap');
      if (js08Badge) nameTd.insertBefore(pill, js08Badge);
      else nameTd.appendChild(pill);

      syncBureauRollupToStateAndTable(ctx, bureauName);
    });
  }

  /**
   * อัปเดตแถบลอย Sticky Save Bar ด้านล่าง + ปุ่มบันทึกด้านบน (#summarySaveBtn)
   */
  function syncSaveButtonAndStickyBar(ctx) {
    const viewSummary = document.getElementById('view-SUMMARY');
    const isSummaryVisible = Boolean(viewSummary && !viewSummary.classList.contains('hidden'));
    const activeB = ctx.isEditableDivMode ? getActiveFocusBureau(ctx.formKey) : '';

    // อัปเดตข้อความปุ่ม #summarySaveBtn ด้านบนให้ตรงกับหน่วยที่กำลังเปิดอยู่
    const topSaveBtn = document.getElementById('summarySaveBtn');
    if (topSaveBtn && ctx.isEditableDivMode && !topSaveBtn.disabled) {
      if (activeB) {
        topSaveBtn.textContent = '💾 บันทึก ' + activeB + ' (ราย บก.)';
      } else {
        const targets = getTargetBureaus(ctx.formKey);
        topSaveBtn.textContent = '💾 บันทึกทับยอด (' + targets.length + ' หน่วย)';
      }
    }

    // สร้าง/อัปเดต Sticky Save Bar มุมล่างกลางจอเมื่อมีข้อมูลที่แก้ไขค้างอยู่
    let bar = document.getElementById('crsStickySaveBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'crsStickySaveBar';
      bar.className = 'hidden no-print';
      bar.setAttribute('data-crs-drilldown', '1');
      bar.setAttribute('data-crs-tracker-ui', '1');
      document.body.appendChild(bar);
    }

    if (!isSummaryVisible || !ctx.isEditableDivMode) {
      bar.classList.add('hidden');
      return;
    }

    const dirtyBureaus = getDirtyDivisionBureaus(ctx.formKey);
    const hasMainDirty = Boolean(!activeB && typeof hasUnsavedSummaryChanges === 'function' && hasUnsavedSummaryChanges() && dirtyBureaus.length === 0);

    if (dirtyBureaus.length === 0 && !hasMainDirty) {
      bar.classList.add('hidden');
      return;
    }

    bar.classList.remove('hidden');
    const labelText = dirtyBureaus.length > 0
      ? ('⚡ แก้ไขราย บก. ค้างไว้: ' + dirtyBureaus.join(', '))
      : '⚡ มีการแก้ไขยอดรวมในตาราง 10 บช. (ยังไม่บันทึก)';

    bar.innerHTML = `
      <div class="bg-navy-900/95 text-white px-4 py-2.5 rounded-2xl shadow-2xl border border-amber-400/50 flex flex-wrap items-center gap-3 text-xs backdrop-blur-md">
        <span class="font-bold text-amber-300">${escHtml(labelText)}</span>
        <div class="flex items-center gap-1.5">
          <button type="button" onclick="CRSBureauDrilldown.discardCurrentPending()"
            class="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 font-bold transition">
            ↩ ยกเลิก
          </button>
          <button type="button" onclick="CRSBureauDrilldown.saveActiveOrAll()"
            class="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-extrabold shadow-xs transition">
            💾 บันทึกทันที (Ctrl+S)
          </button>
        </div>
      </div>
    `;
  }

  /**
   * วงจรหลักอัปเดต UI ทั้งหมดของ Layout แบบที่ 1
   */
  function renderUnitModeUI() {
    if (DD.isRendering) return;
    const viewSummary = document.getElementById('view-SUMMARY');
    if (!viewSummary || viewSummary.classList.contains('hidden')) {
      const sticky = document.getElementById('crsStickySaveBar');
      if (sticky) sticky.classList.add('hidden');
      return;
    }

    DD.isRendering = true;
    try {
      injectDrilldownStyles();
      const ctx = detectSummaryContext();
      DD.currentStorageKey = ctx.storageFormKey;

      if (ctx.isEditableDivMode) {
        ensureDivisionsLoaded(ctx.storageFormKey);
      }

      const activeB = ctx.isEditableDivMode ? getActiveFocusBureau(ctx.formKey) : '';
      renderUnifiedUnitNavBar(ctx);

      if (ctx.isEditableDivMode && activeB) {
        renderFocusedBureauEditorCard(ctx, activeB);
      } else {
        renderFocusedBureauEditorCard(ctx, '');
        if (ctx.isEditableDivMode) {
          decorateOverviewBureauRows(ctx);
        }
      }

      // อัปเดตข้อความคำอธิบายหัวตารางหลักให้ตรงกับแบบที่ 1
      const subEl = document.getElementById('summaryTableSub');
      if (subEl && ctx.isEditableDivMode) {
        subEl.innerHTML = 'เลือกชื่อ <b>บช.</b> บนแถบด้านบน หรือกดปุ่ม <b>แยก บก. →</b> ข้างชื่อหน่วยเพื่อกรอกรายละเอียดราย บก./ภ.จว. &bull; ช่องสีฟ้า = รวมยอดอัตโนมัติ &bull; ช่องสีเหลือง = มีการแก้ไขยังไม่บันทึก';
      }

      syncSaveButtonAndStickyBar(ctx);
    } catch (err) {
      console.warn('[BureauDrilldown] renderUnitModeUI warning:', err);
    } finally {
      DD.isRendering = false;
    }
  }

  function scheduleRefresh(delayMs) {
    clearTimeout(DD.debounceTimer);
    DD.debounceTimer = setTimeout(renderUnitModeUI, delayMs || 70);
  }

  // ==========================================================================
  // 7. Unsaved Guard API & การบันทึก / ยกเลิก / ส่งออก CSV ราย บก.
  // ==========================================================================
  function getDirtyDivisionBureaus(formKeyOpt) {
    const ctx = detectSummaryContext();
    const fk = formKeyOpt || ctx.formKey;
    if (!EDITABLE_DIV_FORMS[fk]) return [];
    const schema = safeGetSchema(fk);
    const pk = (schema && schema.periodMode === 'SEMI_ANNUAL') ? ctx.periodKey : 'INIT';
    const storageKey = (schema && schema.periodMode === 'SEMI_ANNUAL') ? (fk + '__' + pk) : fk;
    const bureaus = getTargetBureaus(fk);

    return bureaus.filter(function (b) {
      const rows = DD.drafts[draftKey(storageKey, b)];
      return Array.isArray(rows) && rows.some(function (r) { return r.dirty; });
    });
  }

  function hasUnsavedDivisionChanges(formKeyOpt) {
    return getDirtyDivisionBureaus(formKeyOpt).length > 0;
  }

  function discardAllDirtyDivisions(formKeyOpt) {
    const ctx = detectSummaryContext();
    const fk = formKeyOpt || ctx.formKey;
    const schema = safeGetSchema(fk);
    const pk = (schema && schema.periodMode === 'SEMI_ANNUAL') ? ctx.periodKey : 'INIT';
    const storageKey = (schema && schema.periodMode === 'SEMI_ANNUAL') ? (fk + '__' + pk) : fk;

    Object.keys(DD.drafts).forEach(function (k) {
      if (k.indexOf(storageKey + '||') === 0) delete DD.drafts[k];
    });
    if (typeof initSummaryDraft === 'function') initSummaryDraft();
    renderUnitModeUI();
    notifyDashboardRefresh();
  }

  function discardCurrentPending() {
    const ctx = detectSummaryContext();
    if (hasUnsavedDivisionChanges(ctx.formKey)) {
      discardAllDirtyDivisions(ctx.formKey);
      safeToast('ยกเลิกการแก้ไขราย บก. ที่ยังไม่บันทึกแล้ว', 'info');
    } else if (typeof discardUnsavedSummaryChanges === 'function') {
      discardUnsavedSummaryChanges();
      if (typeof renderSummaryView === 'function') renderSummaryView();
      safeToast('ยกเลิกการแก้ไขที่ยังไม่บันทึกแล้ว', 'info');
    }
  }

  function saveBureauDivisions(bureauName, clearIfEmptyOpt, onDoneCb) {
    const ctx = detectSummaryContext();
    const dk = draftKey(ctx.storageFormKey, bureauName);
    if (DD.savingMap[dk]) {
      if (typeof onDoneCb === 'function') onDoneCb(false);
      return;
    }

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
    renderUnitModeUI();

    const finishLocal = function (res) {
      delete DD.savingMap[dk];
      const slot = ensureDivCacheSlot(ctx.storageFormKey);
      slot.loaded = true;
      slot.bureaus[bureauName] = Array.isArray(res.divisionRows) ? res.divisionRows : payloadRows;
      delete DD.drafts[dk];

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

      if (typeof initSummaryDraft === 'function') { try { initSummaryDraft(); } catch (e) {} }
      if (typeof renderSummaryView === 'function') { try { renderSummaryView(); } catch (e) {} }

      renderUnitModeUI();
      notifyDashboardRefresh();
      if (window.CRSRowStatusTracker && typeof window.CRSRowStatusTracker.refresh === 'function') {
        setTimeout(function () { window.CRSRowStatusTracker.refresh(); }, 100);
      }
      safeToast(res.message || ('บันทึกราย บก./ภ.จว. ของ ' + bureauName + ' เรียบร้อยแล้ว'), 'success');
      if (typeof onDoneCb === 'function') onDoneCb(true);
    };

    if (!safeIsGas()) {
      setTimeout(function () {
        const rolled = computeRolledUpBureauObj(ctx, bureauName);
        finishLocal({
          success: true,
          bureauSummaryData: rolled.data,
          divisionRows: payloadRows.map(function (r) {
            return Object.assign({}, r, { updatedAt: 'โหมดทดสอบ', changeType: 'UPDATED' });
          }),
          message: 'บันทึกราย บก./ภ.จว. ของ ' + bureauName + ' (' + payloadRows.length + ' หน่วย) เรียบร้อยแล้ว (โหมดทดสอบ)'
        });
      }, 180);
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
          renderUnitModeUI();
          safeToast('บันทึกไม่สำเร็จ: ' + (res && res.message ? res.message : ''), 'error');
          if (typeof onDoneCb === 'function') onDoneCb(false);
        }
      })
      .catch(function (err) {
        delete DD.savingMap[dk];
        renderUnitModeUI();
        safeToast('เกิดข้อผิดพลาดในการบันทึก: ' + (err && err.message ? err.message : String(err)), 'error');
        if (typeof onDoneCb === 'function') onDoneCb(false);
      });
  }

  /**
   * บันทึก บช. ทั้งหมดที่มีการแก้ไขราย บก. ค้างอยู่ทีละ บช. จนครบ (ใช้กับ Unsaved Guard & Ctrl+S)
   */
  function saveAllDirtyDivisions(formKeyOpt, onCompleteCb) {
    const ctx = detectSummaryContext();
    const fk = formKeyOpt || ctx.formKey;
    const dirtyList = getDirtyDivisionBureaus(fk);
    const activeB = getActiveFocusBureau(fk);

    if (dirtyList.length === 0) {
      if (activeB) {
        saveBureauDivisions(activeB, false, onCompleteCb);
      } else if (typeof onCompleteCb === 'function') {
        onCompleteCb(true);
      }
      return;
    }

    let idx = 0;
    const step = function () {
      if (idx >= dirtyList.length) {
        if (typeof onCompleteCb === 'function') onCompleteCb(true);
        return;
      }
      const bName = dirtyList[idx++];
      saveBureauDivisions(bName, false, function (ok) {
        if (!ok) {
          if (typeof onCompleteCb === 'function') onCompleteCb(false);
          return;
        }
        step();
      });
    };
    step();
  }

  function saveActiveOrAll() {
    const ctx = detectSummaryContext();
    if (!ctx.isEditableDivMode) {
      if (typeof saveSummaryBatch === 'function') saveSummaryBatch();
      return;
    }
    const dirtyList = getDirtyDivisionBureaus(ctx.formKey);
    const activeB = getActiveFocusBureau(ctx.formKey);
    if (dirtyList.length > 0 || activeB) {
      saveAllDirtyDivisions(ctx.formKey);
    } else if (typeof saveSummaryBatch === 'function') {
      saveSummaryBatch();
    }
  }

  /**
   * ส่งออกไฟล์ CSV เฉพาะราย บก./ภ.จว. ของกองบัญชาการที่กำลังเปิดอยู่ (UTF-8 BOM)
   */
  function exportFocusedBureauCSV() {
    const ctx = detectSummaryContext();
    const activeB = getActiveFocusBureau(ctx.formKey);
    if (!ctx.isEditableDivMode || !activeB || !ctx.schema) return false;

    const cols = (ctx.schema.columns || []).filter(function (c) { return c.type !== 'division'; });
    const rows = getOrBuildBureauDraft(ctx, activeB);
    const rolled = computeRolledUpBureauObj(ctx, activeB);
    const reportPeriod = (document.getElementById('summaryReportPeriod') || {}).value || '-';
    const csvCell = function (v) { return '"' + String(v != null ? v : '').replace(/"/g, '""') + '"'; };

    const headers = ['ลำดับ', 'บช./ภ.', 'บก./ภ.จว.', 'รอบรายงาน'].concat(cols.map(function (c) { return c.label; })).concat(['สถานะ']);
    const lines = [headers.map(csvCell).join(',')];

    rows.forEach(function (r, idx) {
      applyComputedToDataObj(ctx.schema, r.data);
      const hasVal = rowHasDivContent(r.data, r.isZeroReport);
      const stTxt = r.isZeroReport ? 'ไม่มีเหตุ (0)' : (hasVal ? 'ส่งแล้ว' : 'ยังไม่ส่ง');
      const vals = cols.map(function (c) {
        if (isAnyNumCol(c.type)) return Number(r.data[c.key] || 0) || 0;
        return csvCell(r.data[c.key] || '');
      });
      lines.push([idx + 1, csvCell(activeB), csvCell(r.divisionName), csvCell(reportPeriod)].concat(vals).concat([csvCell(stTxt)]).join(','));
    });

    const totVals = cols.map(function (c) {
      return isAnyNumCol(c.type) ? (Number(rolled.data[c.key] || 0) || 0) : '';
    });
    lines.push(['', csvCell('รวมทั้ง ' + activeB), csvCell(rolled.filledCount + '/' + rows.length + ' บก.'), ''].concat(totVals).concat(['']).join(','));

    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'สรุปรายบก_' + ctx.formKey + '_' + activeB + '_' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    safeToast('ส่งออกไฟล์ CSV ราย บก./ภ.จว. ของ ' + activeB + ' เรียบร้อยแล้ว', 'success');
    return true;
  }

  // ==========================================================================
  // 8. การโต้ตอบในตารางกรอกราย บก. (พิมพ์สด, คีย์ลัด Excel, วาง Ctrl+V, ล้าง, ทวง LINE)
  // ==========================================================================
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

    applyComputedToDataObj(ctx.schema, rowObj.data);
    (ctx.schema.columns || []).forEach(function (c) {
      if (c.type !== 'computed') return;
      const compTd = document.querySelector('td[data-dd-comp="' + CSS.escape(bureauName + '|' + rowIdx + '|' + c.key) + '"]');
      if (compTd) compTd.innerHTML = formatComputedBadgeHtml(rowObj.data[c.key], c);
    });

    rowObj.dirty = true;
    if (inputEl) inputEl.classList.add('crs-dd-input-dirty');

    // อัปเดตแถวรวมท้ายตารางของ บช. นี้แบบสด (ไม่ re-render input เพื่อไม่เสียโฟกัส)
    const rolled = computeRolledUpBureauObj(ctx, bureauName);
    (ctx.schema.columns || []).forEach(function (c) {
      if (!isAnyNumCol(c.type)) return;
      const footTd = document.getElementById('crs-dd-foot-' + c.key);
      if (footTd) {
        const v = rolled.data[c.key] || 0;
        footTd.innerHTML = (c.type === 'computed' && Array.isArray(c.diffOf))
          ? formatComputedBadgeHtml(v, c)
          : fmtNumVal(v, c.type);
      }
    });

    syncBureauRollupToStateAndTable(ctx, bureauName);
    syncSaveButtonAndStickyBar(ctx);
    notifyDashboardRefresh();
  }

  function onDivNameChange(bureauName, rowIdx, newName) {
    const ctx = detectSummaryContext();
    const rows = getOrBuildBureauDraft(ctx, bureauName);
    if (!rows[rowIdx]) return;
    rows[rowIdx].divisionName = String(newName || '').trim();
    rows[rowIdx].dirty = true;
    syncSaveButtonAndStickyBar(ctx);
    notifyDashboardRefresh();
  }

  function onDivCellKeyDown(evt, bureauName, rowIdx, colKey) {
    if (!evt) return;
    if (evt.key === 'Enter' || evt.key === 'ArrowDown' || evt.key === 'ArrowUp') {
      evt.preventDefault();
      const nextIdx = rowIdx + ((evt.key === 'ArrowUp') ? -1 : 1);
      const target = document.querySelector(`input[data-dd-bureau="${CSS.escape(bureauName)}"][data-dd-row="${nextIdx}"][data-dd-col="${CSS.escape(colKey)}"]`);
      if (target) {
        target.focus();
        if (typeof target.select === 'function') target.select();
      }
    }
  }

  function onDivCellPaste(evt, bureauName, startRowIdx, startColKey) {
    try {
      const text = (evt.clipboardData || window.clipboardData).getData('text');
      if (!text || (text.indexOf('\t') === -1 && text.indexOf('\n') === -1)) return;
      evt.preventDefault();
      const ctx = detectSummaryContext();
      if (!ctx.schema) return;

      const editableCols = (ctx.schema.columns || []).filter(function (c) { return c.type !== 'computed' && c.type !== 'division'; });
      const startColIdx = editableCols.findIndex(function (c) { return c.key === startColKey; });
      if (startColIdx === -1) return;

      const rows = getOrBuildBureauDraft(ctx, bureauName);
      const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter(function (l) { return l.trim() !== ''; });

      let pasted = 0;
      lines.forEach(function (line, rOff) {
        const targetRowIdx = startRowIdx + rOff;
        if (targetRowIdx >= rows.length) return;
        line.split('\t').forEach(function (rawCell, cOff) {
          const col = editableCols[startColIdx + cOff];
          if (!col) return;
          const cleanStr = toArabicDigits(String(rawCell || '').trim());
          if (isEditableNumCol(col.type)) {
            const m = cleanStr.replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
            const num = m ? Number(m[0]) : 0;
            rows[targetRowIdx].data[col.key] = (col.type === 'decimal') ? Math.round(num * 100) / 100 : Math.round(num);
          } else {
            rows[targetRowIdx].data[col.key] = cleanStr;
          }
          rows[targetRowIdx].dirty = true;
          pasted++;
        });
        applyComputedToDataObj(ctx.schema, rows[targetRowIdx].data);
      });

      if (pasted > 0) {
        syncBureauRollupToStateAndTable(ctx, bureauName);
        renderUnitModeUI();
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
    if (!rows[rowIdx]) return;
    rows[rowIdx].isZeroReport = !rows[rowIdx].isZeroReport;
    rows[rowIdx].dirty = true;
    syncBureauRollupToStateAndTable(ctx, bureauName);
    renderUnitModeUI();
    notifyDashboardRefresh();
  }

  function addCustomDivRow(bureauName) {
    const ctx = detectSummaryContext();
    const rows = getOrBuildBureauDraft(ctx, bureauName);
    const emptyData = {};
    (ctx.schema.columns || []).forEach(function (c) { emptyData[c.key] = isAnyNumCol(c.type) ? 0 : ''; });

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
    renderUnitModeUI();

    setTimeout(function () {
      const newTr = document.querySelector(`#crsDivisionFocusBody tr[data-crs-dd-idx="${rows.length - 1}"]`);
      const nameInp = newTr && newTr.querySelector('td:nth-child(2) input');
      if (nameInp) nameInp.focus();
    }, 40);
  }

  function removeCustomDivRow(bureauName, rowIdx) {
    const ctx = detectSummaryContext();
    const rows = getOrBuildBureauDraft(ctx, bureauName);
    if (!rows[rowIdx]) return;
    rows.splice(rowIdx, 1);
    syncBureauRollupToStateAndTable(ctx, bureauName);
    renderUnitModeUI();
    notifyDashboardRefresh();
  }

  function clearBureauDivisions(bureauName) {
    const ctx = detectSummaryContext();
    const dk = draftKey(ctx.storageFormKey, bureauName);

    if (!DD.clearConfirmTimers[dk]) {
      DD.clearConfirmTimers[dk] = setTimeout(function () {
        delete DD.clearConfirmTimers[dk];
        renderUnitModeUI();
      }, 4500);
      renderUnitModeUI();
      return;
    }

    clearTimeout(DD.clearConfirmTimers[dk]);
    delete DD.clearConfirmTimers[dk];

    const rows = getOrBuildBureauDraft(ctx, bureauName);
    (ctx.schema.columns || []).forEach(function (c) {
      rows.forEach(function (r) {
        r.isZeroReport = false;
        r.data[c.key] = isAnyNumCol(c.type) ? 0 : '';
      });
    });
    saveBureauDivisions(bureauName, false);
  }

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

    if (typeof copyTextToClipboard === 'function') {
      copyTextToClipboard(lines.join('\n'), 'คัดลอกข้อความทวงงานราย บก. ของ ' + bureauName + ' ส่ง LINE แล้ว!');
    }
  }

  // ==========================================================================
  // 9. Modal วาง Smart Paste ราย บก./ภ.จว. (อัปเดต / บวกสะสม)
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
              <p class="text-[11px] text-blue-200 mt-0.5">รองรับเลขไทย (๐–๙), ตัดคอลัมน์ลำดับ/แถวรวม และจับคู่ชื่อ บก./ภ.จว. ให้อัตโนมัติ</p>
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
              placeholder="คลิกที่นี่แล้วกด Ctrl+V เพื่อวางตารางราย บก./ภ.จว. จาก Excel..."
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
      hintEl.innerHTML = 'ลำดับคอลัมน์ (ช่องคำนวณอัตโนมัติระบบบวกให้เอง): <b>บก./ภ.จว.</b> &rarr; ' +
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
    if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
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
        if (!/^-?\d/.test(cells[1].replace(/,/g, '')) || /^(รวม|รวมทั้งสิ้น|total)/.test(firstLow)) return;
      }

      let nameColIdx = (/^\d{1,2}\.?$/.test(cells[0]) && cells.length >= 2) ? 1 : 0;
      const rawDivName = cells[nameColIdx] || '';
      if (!rawDivName || /^(รวม|รวมทั้งสิ้น|ยอดรวม)/.test(rawDivName)) return;

      const normIn = normDivKey(rawDivName);
      let matchedIdx = -1;
      for (let i = 0; i < draftRows.length; i++) {
        const nk = normDivKey(draftRows[i].divisionName);
        if (nk && (nk === normIn || nk.indexOf(normIn) !== -1 || normIn.indexOf(nk) !== -1)) {
          matchedIdx = i; break;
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

    if (!parsed.length) { prevEl.textContent = 'วางข้อมูลด้านบนเพื่อดูตัวอย่างการจับคู่ บก./ภ.จว.'; return; }

    const matchedCnt = parsed.filter(function (p) { return p.matchedIdx >= 0; }).length;
    const newCnt = parsed.length - matchedCnt;
    prevEl.innerHTML = `✅ อ่านพบ <b>${parsed.length} แถว</b> (จับคู่ตรงกับ บก. เดิม <b>${matchedCnt}</b>${newCnt > 0 ? `, เพิ่มใหม่ <b>${newCnt}</b>` : ''}): ` +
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
        targetRow = { divisionName: item.rawDivName, data: emptyData, isZeroReport: false, isCustom: true, savedInDb: false, updatedAt: '', changeType: 'NEW', dirty: true };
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
    DD.focusBureauByForm[ctx.formKey] = bureauName;
    syncBureauRollupToStateAndTable(ctx, bureauName);
    renderUnitModeUI();
    notifyDashboardRefresh();
    safeToast('นำเข้าข้อมูล ' + parsed.length + ' บก./ภ.จว. เข้า ' + bureauName + ' แล้ว กด Ctrl+S หรือปุ่มบันทึกเพื่อยืนยัน', 'success');
  }

  // ==========================================================================
  // 10. ติดตั้ง MutationObserver, คีย์ลัด Ctrl+S และ Public API
  // ==========================================================================
  function initBureauDrilldown() {
    if (DD.initialized) return;
    DD.initialized = true;
    injectDrilldownStyles();

    const tbody = document.getElementById('summaryTableBody');
    const viewSummary = document.getElementById('view-SUMMARY');
    const formTabs = document.getElementById('summaryFormTabs');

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
      if (shouldRun) scheduleRefresh(70);
    });

    if (tbody) observer.observe(tbody, { childList: true });
    if (formTabs) observer.observe(formTabs, { childList: true });
    if (viewSummary) observer.observe(viewSummary, { attributes: true, attributeFilter: ['class'] });

    // คีย์ลัด Ctrl+S / Cmd+S สำหรับบันทึกหน้า 5 ทันที
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && String(e.key || '').toLowerCase() === 's') {
        const vs = document.getElementById('view-SUMMARY');
        if (vs && !vs.classList.contains('hidden')) {
          e.preventDefault();
          saveActiveOrAll();
        }
      }
    });

    scheduleRefresh(220);
  }

  window.CRSBureauDrilldown = {
    isEditableDivForm: function (formKey) { return Boolean(EDITABLE_DIV_FORMS[formKey]); },
    refresh: function () { scheduleRefresh(30); },
    // แถบเลือกหน่วยแบบที่ 1 (ใช้ร่วมกับ JS_04 และ JS_05)
    getActiveFocusBureau: getActiveFocusBureau,
    setFocusBureau: setFocusBureau,
    getActiveChartDrillBureau: getActiveFocusBureau,
    setActiveChartDrillBureau: function (b, fk, silent) {
      setFocusBureau(b, fk, true);
      if (!silent) { renderUnitModeUI(); notifyDashboardRefresh(); }
      else { scheduleRefresh(20); }
    },
    toggleBureau: function (b) { setFocusBureau(b); },
    focusChartOnBureau: function (b) { setFocusBureau(b); },
    // ข้อมูลสดและการโหลดแคช
    getLiveDivisionRows: getLiveDivisionRows,
    ensureDivisionsLoaded: ensureDivisionsLoaded,
    ensureAllDivisionsLoaded: ensureAllDivisionsLoaded,
    // Unsaved Guard & Save/Export
    hasUnsavedDivisionChanges: hasUnsavedDivisionChanges,
    getDirtyDivisionBureaus: getDirtyDivisionBureaus,
    saveAllDirtyDivisions: saveAllDirtyDivisions,
    discardAllDirtyDivisions: discardAllDirtyDivisions,
    discardCurrentPending: discardCurrentPending,
    saveActiveOrAll: saveActiveOrAll,
    saveBureauDivisions: saveBureauDivisions,
    exportFocusedBureauCSV: exportFocusedBureauCSV,
    // การโต้ตอบในตารางราย บก.
    onDivCellInput: onDivCellInput,
    onDivNameChange: onDivNameChange,
    onDivCellKeyDown: onDivCellKeyDown,
    onDivCellPaste: onDivCellPaste,
    toggleZeroReport: toggleZeroReport,
    addCustomDivRow: addCustomDivRow,
    removeCustomDivRow: removeCustomDivRow,
    clearBureauDivisions: clearBureauDivisions,
    copyDivisionReminder: copyDivisionReminder,
    // Smart Paste Modal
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
