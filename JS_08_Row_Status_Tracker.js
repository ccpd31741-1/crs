/**
 * ============================================================================
 * ระบบรวบรวมไฟล์และติดตามการรายงาน ชมส. ปีงบประมาณ พ.ศ. 2570
 * ไฟล์โมดูลเสริมที่ 13: JS_08_Row_Status_Tracker.js (อัปเกรดระยะที่ 1 — Quick Wins หน้า 5)
 * หน้าที่:
 *   1. แสดงแถบสรุปและปุ่มกรองด่วนตามสถานะบรรทัดเหนือตารางแบบฟอร์ม:
 *      - ทั้งหมด / 🆕 เพิ่มใหม่ / ✏️ แก้ไขแล้ว / ⚪ เดิม / ⭕ ยังไม่กรอก
 *   2. ติดป้ายสถานะ + ขอบสีด้านซ้ายให้ทุกบรรทัด (โดยไม่เพิ่มคอลัมน์ จึงไม่ทำให้หัวตาราง 2 ชั้นเพี้ยน):
 *      - ตารางสรุประดับ 10 บช. / หน่วย (#summaryMainTableCard -> #summaryTableBody)
 *      - ตารางรายสถานีและเอกสารโครงการฯ (#summaryExtraPanel: 1-1, 1-2, ฟอร์ม 1.2, เอกสาร 2–18-5)
 *   3. ตรวจจับการแก้ไขสด (Live Dirty) เมื่อเจ้าหน้าที่พิมพ์แก้ด้วยมือ และบันทึกร่องรอยอัตโนมัติเมื่อกดบันทึก
 *   4. เชื่อมต่อข้อมูลร่องรอยทั้งจาก Smart Import (localStorage), ข้อมูลเดิมใน STATE และค่า changeType/updatedAt จาก Google Sheets
 *   5. ซ่อนแถบสรุปและป้ายทั้งหมดอัตโนมัติเวลาสั่งพิมพ์ A4 (no-print)
 *   6. [ระยะที่ 1] สลับปุ่ม "💾 บันทึกทับยอด" ด้านบนเป็น "⬇ ไปตารางกรอกข้อมูลด้านล่าง" อัตโนมัติเมื่อเปิดฟอร์มรายสถานี/โครงการฯ
 *      (ยังคงแสดงกราฟและ KPI ไว้เหมือนเดิม) และควบคุมเมนูพับ "⋯ เครื่องมืออื่น ▾"
 *   7. รองรับตารางพับ–กางราย บก./ภ.จว. (JS_10_Bureau_Drilldown.js) โดยข้ามแถวลูกไม่ให้ป้ายชนกัน
 * ============================================================================
 */

(function () {
  'use strict';

  const ROW_LOG_STORAGE_KEY = 'chms2570_row_change_log_v1';

  // สถานะภายในของโมดูลติดตามรายบรรทัด
  const RT = {
    mainFilter: 'ALL',        // 'ALL' | 'NEW' | 'UPDATED' | 'EXISTING' | 'EMPTY'
    detailFilter: 'ALL',      // 'ALL' | 'NEW' | 'UPDATED' | 'EXISTING' | 'EMPTY'
    isApplying: false,        // ป้องกัน MutationObserver วนซ้ำขณะแทรกป้าย UI
    debounceTimer: null,
    styleInjected: false,
    initialized: false,
    // เก็บรายการแถวที่กำลังแก้ไขค้างอยู่ (ก่อนกดบันทึก)
    pendingMainEdits: {},     // { "formKey__periodKey": { unitName: { wasEmpty: bool } } }
    pendingDetailEdits: {}    // { "formKey__periodKey__unitName": { matchKey: { wasEmpty: bool } } }
  };

  // ==========================================================================
  // 1. สไตล์เฉพาะสำหรับแถบสีขอบซ้ายและป้ายสถานะรายบรรทัด
  // ==========================================================================
  function injectTrackerStyles() {
    if (RT.styleInjected || document.getElementById('crsRowTrackerStyle')) return;
    const style = document.createElement('style');
    style.id = 'crsRowTrackerStyle';
    style.textContent = `
      /* ขอบซ้ายและพื้นหลังอ่อนแยกตามสถานะบรรทัด (ชัดเจน ไม่ลายตา) */
      tr[data-crs-status="NEW"] > td:first-child {
        box-shadow: inset 4px 0 0 #10b981 !important;
      }
      tr[data-crs-status="NEW"] {
        background-color: rgba(16, 185, 129, 0.06);
      }

      tr[data-crs-status="UPDATED"] > td:first-child {
        box-shadow: inset 4px 0 0 #f59e0b !important;
      }
      tr[data-crs-status="UPDATED"] {
        background-color: rgba(245, 158, 11, 0.07);
      }

      tr[data-crs-status="DRAFT"] > td:first-child {
        box-shadow: inset 4px 0 0 #f97316 !important;
      }
      tr[data-crs-status="DRAFT"] {
        background-color: rgba(254, 243, 199, 0.55);
      }

      tr[data-crs-status="EXISTING"] > td:first-child {
        box-shadow: inset 4px 0 0 #cbd5e1 !important;
      }

      tr[data-crs-status="EMPTY"] > td:first-child {
        box-shadow: inset 4px 0 0 #e2e8f0 !important;
      }
      tr[data-crs-status="EMPTY"] {
        background-color: rgba(248, 250, 252, 0.65);
      }

      /* ป้ายสถานะขนาดกะทัดรัดใต้เลขลำดับ/ชื่อหน่วย */
      .crs-row-badge {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        margin-top: 3px;
        padding: 1px 6px;
        border-radius: 999px;
        font-size: 10px;
        font-weight: 700;
        line-height: 1.35;
        white-space: nowrap;
        max-width: 100%;
      }
      .crs-row-badge-new {
        background: #d1fae5;
        color: #065f46;
        border: 1px solid #6ee7b7;
      }
      .crs-row-badge-updated {
        background: #fef3c7;
        color: #92400e;
        border: 1px solid #fcd34d;
      }
      .crs-row-badge-draft {
        background: #ffedd5;
        color: #9a3412;
        border: 1px solid #fdba74;
      }
      .crs-row-badge-existing {
        background: #f1f5f9;
        color: #64748b;
        border: 1px solid #e2e8f0;
      }
      .crs-row-badge-empty {
        background: #fff1f2;
        color: #be123c;
        border: 1px dashed #fda4af;
      }
      .crs-row-stamp {
        display: block;
        font-size: 9px;
        font-weight: 500;
        color: #64748b;
        line-height: 1.2;
        margin-top: 1px;
        white-space: nowrap;
      }

      /* เอฟเฟกต์ไฮไลต์เบาๆ ตอนกดปุ่มเลื่อนลงตารางกรอกข้อมูลด้านล่าง */
      @keyframes crsDetailPulse {
        0%   { box-shadow: 0 0 0 0 rgba(37, 66, 138, 0.35); }
        50%  { box-shadow: 0 0 0 6px rgba(37, 66, 138, 0.22); }
        100% { box-shadow: 0 0 0 0 rgba(37, 66, 138, 0); }
      }
      .crs-detail-flash {
        animation: crsDetailPulse 1.1s ease-out 1;
        border-radius: 1rem;
      }

      @media print {
        .crs-tracker-bar,
        .crs-row-badge-wrap {
          display: none !important;
        }
        tr[data-crs-status] > td:first-child {
          box-shadow: none !important;
        }
        tr[data-crs-status] {
          background-color: transparent !important;
        }
      }
    `;
    document.head.appendChild(style);
    RT.styleInjected = true;
  }

  // ==========================================================================
  // 2. ตัวช่วยเข้าถึง STATE, localStorage และแปลงข้อความ/วันที่
  // ==========================================================================
  function safeState() {
    try {
      return (typeof STATE !== 'undefined' && STATE) ? STATE : {};
    } catch (e) {
      return {};
    }
  }

  function safeToast(msg, type) {
    try {
      if (typeof showToast === 'function') {
        showToast(msg, type || 'info');
        return;
      }
    } catch (e) {}
    console.log('[RowTracker]', msg);
  }

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function toArabicDigits(str) {
    const thai = '๐๑๒๓๔๕๖๗๘๙';
    return String(str == null ? '' : str).replace(/[๐-๙]/g, function (ch) {
      const idx = thai.indexOf(ch);
      return idx !== -1 ? String(idx) : ch;
    });
  }

  function normKeyStr(str) {
    return toArabicDigits(String(str == null ? '' : str))
      .replace(/\s+/g, '')
      .replace(/[.\-–—_()]/g, '')
      .toLowerCase();
  }

  function nowThaiStampShort() {
    const d = new Date();
    const months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const be = String(d.getFullYear() + 543).slice(-2);
    return d.getDate() + ' ' + months[d.getMonth()] + ' ' + be + ' ' + hh + ':' + mm;
  }

  /**
   * แปลงวันที่จากเซิร์ฟเวอร์ (เช่น "18/12/2026 17:30:12" หรือ "18 ธ.ค. 69 17:30") เป็นรูปแบบสั้นอ่านง่าย
   */
  function formatShortStamp(rawStamp) {
    const s = String(rawStamp || '').trim();
    if (!s) return '';
    const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}:\d{2}))?/);
    if (m) {
      const months = ['', 'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
      const d = Number(m[1]);
      const mo = Number(m[2]);
      const y = Number(m[3]);
      const beShort = String(y > 2400 ? y : (y + 543)).slice(-2);
      const timeStr = m[4] ? (' ' + m[4]) : '';
      return d + ' ' + (months[mo] || mo) + ' ' + beShort + timeStr;
    }
    return s.length > 18 ? s.slice(0, 18) : s;
  }

  function readChangeStore() {
    try {
      const raw = localStorage.getItem(ROW_LOG_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function writeChangeStore(store) {
    try {
      localStorage.setItem(ROW_LOG_STORAGE_KEY, JSON.stringify(store || {}));
    } catch (e) {}
  }

  function safeGetSchema(formKey) {
    try {
      if (typeof getFormSchemaByKey === 'function') return getFormSchemaByKey(formKey);
    } catch (e) {}
    const st = safeState();
    return (st.formSchemas && st.formSchemas[formKey]) ? st.formSchemas[formKey] : null;
  }

  function safeGetAllUnits() {
    try {
      if (typeof getAllRecognizedUnitsJS === 'function') return getAllRecognizedUnitsJS();
    } catch (e) {}
    const st = safeState();
    const base = Array.isArray(st.bureaus) && st.bureaus.length
      ? st.bureaus
      : ['บช.น.', 'ภ.1', 'ภ.2', 'ภ.3', 'ภ.4', 'ภ.5', 'ภ.6', 'ภ.7', 'ภ.8', 'ภ.9'];
    const spec = Array.isArray(st.specialUnits) ? st.specialUnits : [];
    return base.concat(spec);
  }

  // ==========================================================================
  // 3. ตรวจจับบริบทปัจจุบันของหน้า 5 (แบบฟอร์ม / รอบ 6-12 เดือน / หน่วยที่กำลังกรอก)
  // ==========================================================================
  function detectActiveSummaryContext() {
    const st = safeState();
    let formKey = '';

    // 1) ลองอ่านจาก STATE ก่อน
    const stateKeys = [
      st.activeSummaryForm,
      st.activeFormKey,
      st.currentSummaryForm,
      st.selectedSummaryForm,
      st.summaryFormKey,
      st.currentFormKey
    ];
    for (let i = 0; i < stateKeys.length; i++) {
      if (stateKeys[i] && safeGetSchema(stateKeys[i])) {
        formKey = stateKeys[i];
        break;
      }
    }

    // 2) หาก STATE ใช้ชื่อคีย์อื่น ให้ตรวจจากปุ่มแท็บแบบฟอร์มที่กำลัง Active ใน DOM
    if (!formKey) {
      const activeTabBtns = document.querySelectorAll('#summaryFormTabs button');
      for (let i = 0; i < activeTabBtns.length; i++) {
        const btn = activeTabBtns[i];
        const cls = btn.className || '';
        if (cls.indexOf('bg-navy-700') !== -1 || cls.indexOf('bg-navy-900') !== -1 || cls.indexOf('bg-amber-400') !== -1) {
          const oc = btn.getAttribute('onclick') || '';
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
        (btn12 && (btn12.className || '').indexOf('bg-navy-700') !== -1) ||
        st.summaryPeriodKey === '12M' ||
        st.activePeriodKey === '12M' ||
        st.semiAnnualPeriod === '12M'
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
      storageFormKey: storageFormKey
    };
  }

  /**
   * ตรวจจับชื่อ บช./หน่วย ที่กำลังเปิดกรอกอยู่ใน #summaryExtraPanel
   */
  function detectDetailPanelUnitName(panelEl, formKey) {
    const allUnits = safeGetAllUnits();
    if (formKey === 'DOC_8') return 'รพ.ตร.';

    // 1) เช็ก <select> ใน #summaryExtraPanel ที่ค่าตรงกับชื่อหน่วย
    if (panelEl) {
      const selects = panelEl.querySelectorAll('select');
      for (let i = 0; i < selects.length; i++) {
        const val = String(selects[i].value || '').trim();
        if (allUnits.includes(val)) return val;
      }

      // 2) เช็กปุ่มแท็บเลือกหน่วยที่กำลัง Active (bg-navy-700 / bg-amber-400 / bg-indigo-600)
      const btns = panelEl.querySelectorAll('button');
      for (let i = 0; i < btns.length; i++) {
        const cls = btns[i].className || '';
        const isAct = cls.indexOf('bg-navy-700') !== -1 ||
          cls.indexOf('bg-navy-900') !== -1 ||
          cls.indexOf('bg-amber-400') !== -1 ||
          cls.indexOf('bg-indigo-600') !== -1;
        if (!isAct) continue;
        const txt = String(btns[i].textContent || '').trim();
        for (let u = 0; u < allUnits.length; u++) {
          if (txt === allUnits[u] || txt.indexOf(allUnits[u] + ' ') === 0 || txt.indexOf(allUnits[u] + '(') === 0) {
            return allUnits[u];
          }
        }
      }
    }

    // 3) สำรองจาก STATE
    const st = safeState();
    const candidates = [
      st.activeProjectUnit,
      st.selectedProjectUnit,
      st.activeTambonBureau,
      st.activeWorkgroupBureau,
      st.activeRosterBureau,
      st.selectedDetailBureau
    ];
    for (let i = 0; i < candidates.length; i++) {
      if (candidates[i] && allUnits.includes(candidates[i])) return candidates[i];
    }
    return 'บช.น.';
  }

  /**
   * คืนคีย์สำหรับจับคู่แถวเดิมในแต่ละแบบฟอร์ม (ตรงกับ JS_07_Smart_Import.js 100%)
   */
  function getMatchKeysForForm(formKey, schema) {
    if (formKey === 'FORM_TAMBON' || formKey === 'FORM_WORKGROUP') return ['division', 'station'];
    if (formKey === 'FORM_1_2') return ['fullName'];
    if (formKey === 'DOC_2') return ['agency', 'curriculum', 'subjectName'];
    if (formKey === 'DOC_8') return ['activityDate', 'activityDetail'];
    if (!schema) return [];

    const cols = Array.isArray(schema.detailColumns) ? schema.detailColumns : [];
    const divCol = cols.find(function (c) {
      return c.type === 'division' || c.key === 'division' || c.key === 'unitName' || c.key === 'agency';
    });
    const hasStation = cols.some(function (c) { return c.key === 'station'; });

    if (hasStation) return divCol ? [divCol.key, 'station'] : ['station'];
    if (divCol) return [divCol.key];
    return cols[0] ? [cols[0].key] : [];
  }

  function buildMatchKeyFromObj(obj, matchKeys) {
    if (!obj || !matchKeys || !matchKeys.length) return '';
    const parts = matchKeys.map(function (k) { return normKeyStr(obj[k]); });
    if (parts.every(function (p) { return !p; })) return '';
    return parts.join('|');
  }

  /**
   * ดึงรายการข้อมูลแถวจาก STATE ที่ตรงกับแบบฟอร์มและหน่วยใน #summaryExtraPanel
   */
  function getBackingDetailArray(formKey, periodKey, unitName, tableIdxInPanel) {
    const st = safeState();
    if (formKey === 'FORM_TAMBON') {
      return (st.formTambonList && Array.isArray(st.formTambonList[unitName])) ? st.formTambonList[unitName] : [];
    }
    if (formKey === 'FORM_WORKGROUP') {
      return (st.formWorkgroupList && Array.isArray(st.formWorkgroupList[unitName])) ? st.formWorkgroupList[unitName] : [];
    }
    if (formKey === 'FORM_1_2') {
      return (st.form12Roster && Array.isArray(st.form12Roster[unitName])) ? st.form12Roster[unitName] : [];
    }
    const schema = safeGetSchema(formKey);
    const pk = (schema && schema.periodMode === 'SEMI_ANNUAL') ? (periodKey || '6M') : 'INIT';
    const slotKey = formKey + '__' + pk;
    const rec = (st.projectDetailsCache && st.projectDetailsCache[slotKey] && st.projectDetailsCache[slotKey][unitName])
      ? st.projectDetailsCache[slotKey][unitName]
      : null;
    if (!rec || !rec.payload) return [];

    if (schema && schema.detailMode === 'DUAL_TABLE') {
      if (tableIdxInPanel === 1) return Array.isArray(rec.payload.secondaryRows) ? rec.payload.secondaryRows : [];
      return Array.isArray(rec.payload.primaryRows) ? rec.payload.primaryRows : [];
    }
    if (schema && schema.detailMode === 'FIXED_DOC10') {
      return [];
    }
    return Array.isArray(rec.payload.rows) ? rec.payload.rows : [];
  }

  // ==========================================================================
  // 4. ตัวช่วยสร้าง HTML แถบสรุป & ป้ายสถานะรายบรรทัด
  // ==========================================================================
  function buildFilterBarHtml(scope, counts, activeFilter, titleText) {
    const defs = [
      { k: 'ALL',      label: 'ทั้งหมด',          cnt: counts.ALL,      act: 'bg-navy-700 text-white border-navy-700',       idle: 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50' },
      { k: 'NEW',      label: '🆕 เพิ่มใหม่',     cnt: counts.NEW,      act: 'bg-emerald-600 text-white border-emerald-600', idle: 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-50' },
      { k: 'UPDATED',  label: '✏️ แก้ไขแล้ว',     cnt: counts.UPDATED,  act: 'bg-amber-500 text-white border-amber-500',     idle: 'bg-white text-amber-900 border-amber-300 hover:bg-amber-50' },
      { k: 'EXISTING', label: '⚪ เดิม',          cnt: counts.EXISTING, act: 'bg-slate-600 text-white border-slate-600',     idle: 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50' },
      { k: 'EMPTY',    label: '⭕ ยังไม่กรอก',    cnt: counts.EMPTY,    act: 'bg-rose-600 text-white border-rose-600',       idle: 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50' }
    ];

    const fnName = (scope === 'MAIN') ? 'CRSRowStatusTracker.setMainFilter' : 'CRSRowStatusTracker.setDetailFilter';
    const clearBtn = (counts.NEW > 0 || counts.UPDATED > 0)
      ? `<button type="button" onclick="CRSRowStatusTracker.clearRecentHighlights('${scope}')"
          title="ล้างป้าย 🆕 เพิ่มใหม่ / ✏️ แก้ไขแล้ว ของรอบนี้ (ไม่ลบข้อมูลจริง)"
          class="px-2 py-1 rounded-lg text-[10px] font-bold bg-white hover:bg-slate-200 text-slate-600 border border-slate-300 transition shrink-0">
          🧹 ล้างป้ายรอบนี้
        </button>`
      : '';

    return `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="text-[11px] font-extrabold text-navy-900 mr-0.5">${escHtml(titleText)}:</span>
          ${defs.map(function (d) {
            const isAct = (activeFilter === d.k);
            return `<button type="button" onclick="${fnName}('${d.k}')"
              class="px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${isAct ? d.act : d.idle}">
              ${d.label} <span class="ml-0.5 font-extrabold">(${d.cnt})</span>
            </button>`;
          }).join('')}
        </div>
        <div class="flex items-center gap-1.5">
          ${clearBtn}
        </div>
      </div>
    `;
  }

  function createRowBadgeElement(status, stampText, tooltipText) {
    const wrap = document.createElement('div');
    wrap.className = 'crs-row-badge-wrap no-print';
    wrap.setAttribute('data-crs-tracker-ui', '1');

    let cls = 'crs-row-badge crs-row-badge-existing';
    let label = '⚪ เดิม';

    if (status === 'NEW') {
      cls = 'crs-row-badge crs-row-badge-new';
      label = '🆕 เพิ่มใหม่';
    } else if (status === 'UPDATED') {
      cls = 'crs-row-badge crs-row-badge-updated';
      label = '✏️ แก้ไขแล้ว';
    } else if (status === 'DRAFT') {
      cls = 'crs-row-badge crs-row-badge-draft';
      label = '⚡ กำลังแก้';
    } else if (status === 'EMPTY') {
      cls = 'crs-row-badge crs-row-badge-empty';
      label = '⭕ ยังไม่กรอก';
    }

    const badge = document.createElement('span');
    badge.className = cls;
    badge.textContent = label;
    if (tooltipText) badge.title = tooltipText;
    wrap.appendChild(badge);

    if (stampText && status !== 'EMPTY') {
      const stEl = document.createElement('span');
      stEl.className = 'crs-row-stamp';
      stEl.textContent = formatShortStamp(stampText);
      if (tooltipText) stEl.title = tooltipText;
      wrap.appendChild(stEl);
    }
    return wrap;
  }

  function matchesFilterCategory(status, filterKey) {
    if (filterKey === 'ALL') return true;
    if (filterKey === 'UPDATED') return (status === 'UPDATED' || status === 'DRAFT');
    return status === filterKey;
  }

  // ==========================================================================
  // 5. ตกแต่งตารางสรุป 10 บช. (#summaryMainTableCard -> #summaryTableBody)
  // ==========================================================================
  function decorateMainSummaryTable(ctx, store) {
    const card = document.getElementById('summaryMainTableCard');
    const tbody = document.getElementById('summaryTableBody');
    if (!card || !tbody) return;

    // เลือกเฉพาะแถวหลักระดับ บช./หน่วย (ข้ามแถวลูก บก./ภ.จว. ของ JS_10_Bureau_Drilldown)
    const rows = Array.from(tbody.children).filter(function (tr) {
      return tr.tagName === 'TR' && tr.getAttribute('data-crs-drilldown') !== '1';
    });
    if (!rows.length) {
      const oldBar = document.getElementById('crsMainStatusBar');
      if (oldBar) oldBar.classList.add('hidden');
      return;
    }

    const st = safeState();
    const formSumMap = (st.bureauSummaries && st.bureauSummaries[ctx.storageFormKey])
      ? st.bureauSummaries[ctx.storageFormKey]
      : {};
    const statusIdxMap = (st.projectStatusIndex && st.projectStatusIndex[ctx.formKey + '__' + ctx.periodKey])
      ? st.projectStatusIndex[ctx.formKey + '__' + ctx.periodKey]
      : {};
    const localSlotLog = (store.__BUREAU_SUMMARY__ && store.__BUREAU_SUMMARY__[ctx.formKey + '__' + ctx.periodKey])
      ? store.__BUREAU_SUMMARY__[ctx.formKey + '__' + ctx.periodKey]
      : {};

    const counts = { ALL: 0, NEW: 0, UPDATED: 0, EXISTING: 0, EMPTY: 0 };

    rows.forEach(function (tr) {
      const tds = tr.children;
      if (tds.length < 2) return;

      // ดึงชื่อหน่วยจากคอลัมน์ที่ 2 (ตัดป้ายสถานะและปุ่มลูกศร ▶/▼ ของ JS_10 ออกก่อนอ่าน)
      const nameCell = tds[1];
      const oldBadge = nameCell.querySelector('.crs-row-badge-wrap');
      if (oldBadge) oldBadge.remove();

      let unitName = tr.getAttribute('data-crs-dd-bureau') || tr.getAttribute('data-crs-unit') || '';
      if (!unitName) {
        const clone = nameCell.cloneNode(true);
        clone.querySelectorAll('.crs-row-badge-wrap, .crs-dd-ui, button').forEach(function (n) { n.remove(); });
        unitName = String(clone.textContent || '')
          .replace(/ไม่มีเหตุ|N\/A|บันทึกแล้ว|กรอกยอดรวม/g, '')
          .trim()
          .split('\n')[0]
          .trim();
      }

      if (!unitName || unitName.indexOf('รวมทั้ง') === 0) return;

      counts.ALL++;

      // 1) เช็กว่ากำลังมีช่องถูกแก้ไขค้างอยู่ในหน้าจอ (.changed) หรือไม่
      const hasDirtyInput = Boolean(tr.querySelector('.changed'));

      // 2) เช็กว่ามีข้อมูลอยู่ในฐานข้อมูลหรือในช่องกรอกหรือไม่
      const sumRec = formSumMap[unitName] || null;
      const idxRec = statusIdxMap[unitName] || null;
      const hasSavedData = Boolean(
        (sumRec && sumRec.data && (
          sumRec.data._zeroReport ||
          sumRec.data._isNA ||
          Object.keys(sumRec.data).some(function (k) {
            if (k.charAt(0) === '_') return false;
            const v = sumRec.data[k];
            if (typeof v === 'number') return v !== 0;
            const sv = String(v == null ? '' : v).trim();
            return sv !== '' && sv !== '0';
          })
        )) ||
        (idxRec && idxRec.hasData)
      );

      let hasDomValue = false;
      const inputs = tr.querySelectorAll('input, select, textarea');
      for (let i = 0; i < inputs.length; i++) {
        const el = inputs[i];
        if (el.type === 'checkbox' || el.type === 'radio') {
          if (el.checked) { hasDomValue = true; break; }
        } else {
          const val = String(el.value || '').trim();
          if (val !== '' && val !== '0') { hasDomValue = true; break; }
        }
      }

      const logEntry = localSlotLog[unitName] || null;
      const serverUpdatedAt = (sumRec && sumRec.updatedAt) || (idxRec && idxRec.updatedAt) || '';

      let status = 'EMPTY';
      let stampText = '';
      let tooltipText = 'หน่วยนี้ยังไม่มีการบันทึกข้อมูล';

      if (hasDirtyInput) {
        status = 'DRAFT';
        stampText = 'รอคุณกดบันทึก';
        tooltipText = 'มีการแก้ไขค่าในบรรทัดนี้ (ยังไม่ได้กดปุ่มบันทึก)';
      } else if (!hasSavedData && !hasDomValue) {
        status = 'EMPTY';
      } else if (logEntry && logEntry.status === 'NEW') {
        status = 'NEW';
        stampText = logEntry.at || serverUpdatedAt;
        tooltipText = logEntry.detail || 'เพิ่งเพิ่มข้อมูลใหม่';
      } else if (logEntry && logEntry.status === 'UPDATED') {
        status = 'UPDATED';
        stampText = logEntry.at || serverUpdatedAt;
        tooltipText = logEntry.detail || 'เพิ่งแก้ไขข้อมูลล่าสุด';
      } else {
        status = 'EXISTING';
        stampText = serverUpdatedAt;
        tooltipText = serverUpdatedAt ? ('ข้อมูลเดิม บันทึกล่าสุด: ' + serverUpdatedAt) : 'มีข้อมูลเดิมในระบบแล้ว';
      }

      if (status === 'NEW') counts.NEW++;
      else if (status === 'UPDATED' || status === 'DRAFT') counts.UPDATED++;
      else if (status === 'EXISTING') counts.EXISTING++;
      else counts.EMPTY++;

      tr.setAttribute('data-crs-status', status);
      tr.setAttribute('data-crs-unit', unitName);

      // แนบป้ายไว้ใต้ชื่อหน่วยในคอลัมน์ที่ 2 (ไม่เพิ่ม td ไม่กระทบความกว้างคอลัมน์)
      nameCell.appendChild(createRowBadgeElement(status, stampText, tooltipText));

      // กรองแสดง/ซ่อนตามปุ่มตัวกรองด่วน (พร้อมซิงก์การซ่อน/แสดงไปยังแถวลูก บก./ภ.จว. ของ บช. นี้ด้วย)
      const isVisible = matchesFilterCategory(status, RT.mainFilter);
      tr.style.display = isVisible ? '' : 'none';
      const childRows = tbody.querySelectorAll('tr[data-crs-drilldown="1"]');
      childRows.forEach(function (cTr) {
        if (cTr.getAttribute('data-crs-dd-parent') === unitName) {
          cTr.style.display = isVisible ? '' : 'none';
        }
      });
    });

    // แทรก/อัปเดตแถบสรุปเหนือตาราง 10 บช.
    let bar = document.getElementById('crsMainStatusBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'crsMainStatusBar';
      bar.className = 'crs-tracker-bar no-print px-4 py-2 bg-slate-100/90 border-b border-slate-200';
      bar.setAttribute('data-crs-tracker-ui', '1');
      const tableScroll = card.querySelector('.overflow-x-auto');
      if (tableScroll) card.insertBefore(bar, tableScroll);
      else card.appendChild(bar);
    }
    bar.classList.remove('hidden');
    bar.innerHTML = buildFilterBarHtml('MAIN', counts, RT.mainFilter, '📍 สถานะราย บช./หน่วย');
  }

  // ==========================================================================
  // 6. ตกแต่งตารางรายสถานี / เอกสารโครงการฯ ใน #summaryExtraPanel
  // ==========================================================================

  /**
   * ตรวจว่าตารางใน #summaryExtraPanel เป็นตารางกรอกข้อมูลจริงหรือไม่ (ข้ามตารางสรุปอ่านอย่างเดียว)
   */
  function isEditableDetailTable(tableEl) {
    if (!tableEl) return false;
    const tbody = tableEl.querySelector('tbody');
    if (!tbody) return false;
    return Boolean(tbody.querySelector('input, select, textarea'));
  }

  /**
   * อ่านค่าในแถว <tr> เพื่อใช้สร้าง matchKey และตรวจสอบว่าแถวว่างหรือไม่
   */
  function inspectDetailRowFromDom(tr, formKey, schema, backingRowObj) {
    const controls = Array.from(tr.querySelectorAll('input, select, textarea')).filter(function (el) {
      return el.type !== 'hidden' && el.type !== 'checkbox' && el.type !== 'radio';
    });

    let hasAnyValue = false;
    controls.forEach(function (el) {
      const v = String(el.value || '').trim();
      if (v !== '' && v !== '0') hasAnyValue = true;
    });

    // พยายามสร้างออบเจ็กต์ค่าของแถวจาก data-* attributes หรือจากลำดับคอลัมน์ใน schema
    const domObj = {};
    const detailCols = (schema && Array.isArray(schema.detailColumns))
      ? schema.detailColumns.filter(function (c) { return c.type !== 'computed'; })
      : [];

    controls.forEach(function (el, idx) {
      const keyAttr = el.dataset.key || el.dataset.field || el.dataset.col || el.getAttribute('name') || '';
      if (keyAttr) {
        domObj[keyAttr] = el.value;
      } else if (detailCols[idx]) {
        domObj[detailCols[idx].key] = el.value;
      }
    });

    // ผสานค่าจาก backingRowObj (กรณีบางคอลัมน์เป็น text ธรรมดา เช่น fixedRows)
    const mergedObj = Object.assign({}, backingRowObj || {}, domObj);
    const matchKeys = getMatchKeysForForm(formKey, schema);
    let matchKey = buildMatchKeyFromObj(mergedObj, matchKeys);

    // สำหรับฟอร์มแถวคงที่ (เช่น DOC_10, DOC_13, DOC_18_5) ใช้หมายเลขข้อหรือข้อความกิจกรรมเป็นคีย์
    if (!matchKey && schema && (schema.detailMode === 'FIXED_ROWS' || schema.detailMode === 'FIXED_DOC10')) {
      const tds = tr.querySelectorAll('td');
      const noText = tds[0] ? normKeyStr(tds[0].textContent) : '';
      if (noText) matchKey = 'fixed_' + noText;
    }

    return {
      hasAnyValue: hasAnyValue,
      matchKey: matchKey,
      mergedObj: mergedObj
    };
  }

  function decorateDetailPanelTables(ctx, store) {
    const panel = document.getElementById('summaryExtraPanel');
    if (!panel || panel.classList.contains('hidden')) return;

    const tables = Array.from(panel.querySelectorAll('table')).filter(isEditableDetailTable);
    if (!tables.length) {
      const oldBar = document.getElementById('crsDetailStatusBar');
      if (oldBar) oldBar.remove();
      return;
    }

    const unitName = detectDetailPanelUnitName(panel, ctx.formKey);
    const slotId = ctx.formKey + '__' + ctx.periodKey + '__' + unitName;
    const localSlotLog = store[slotId] || {};

    const counts = { ALL: 0, NEW: 0, UPDATED: 0, EXISTING: 0, EMPTY: 0 };

    tables.forEach(function (tableEl, tableIdx) {
      const tbody = tableEl.querySelector('tbody');
      if (!tbody) return;

      const backingArr = getBackingDetailArray(ctx.formKey, ctx.periodKey, unitName, tableIdx);
      const rows = Array.from(tbody.querySelectorAll('tr'));

      rows.forEach(function (tr, rIdx) {
        const tds = tr.querySelectorAll('td');
        if (tds.length < 2) return;

        // ข้ามแถวข้อความ "ยังไม่มีข้อมูล" (colspan เดียว) หรือแถวรวมท้ายตาราง
        if (tds.length === 1 || (tds[0].colSpan && tds[0].colSpan >= 4)) return;
        const firstText = String(tds[0].textContent || '').trim();
        if (firstText.indexOf('รวม') === 0) return;

        // ล้างป้ายเก่าออกก่อนเรนเดอร์ใหม่
        const targetCell = tds[0];
        const prevWrap = targetCell.querySelector('.crs-row-badge-wrap');
        if (prevWrap) prevWrap.remove();

        const backingRow = backingArr[rIdx] || null;
        const inspected = inspectDetailRowFromDom(tr, ctx.formKey, ctx.schema, backingRow);

        counts.ALL++;

        const isDirty = (tr.getAttribute('data-crs-dirty') === '1') || Boolean(tr.querySelector('.changed'));
        const logEntry = inspected.matchKey ? (localSlotLog[inspected.matchKey] || null) : null;

        // รองรับฟิลด์สถานะรายบรรทัดจากฝั่ง Google Apps Script (GS_04 / GS_05) ด้วย
        const serverChangeType = backingRow
          ? String(backingRow.changeType || backingRow._changeType || '').toUpperCase()
          : '';
        const serverUpdatedAt = backingRow
          ? String(backingRow.updatedAt || backingRow._updatedAt || '').trim()
          : '';

        let status = 'EMPTY';
        let stampText = '';
        let tooltipText = 'บรรทัดนี้ยังไม่ได้กรอกข้อมูล';

        if (isDirty) {
          status = 'DRAFT';
          stampText = 'รอคุณกดบันทึก';
          tooltipText = 'กำลังแก้ไขบรรทัดนี้ (ยังไม่ได้กดบันทึก)';
        } else if (!inspected.hasAnyValue) {
          status = 'EMPTY';
        } else if (logEntry && logEntry.status === 'NEW') {
          status = 'NEW';
          stampText = logEntry.at || serverUpdatedAt;
          tooltipText = logEntry.detail || 'เพิ่งเพิ่มบรรทัดใหม่';
        } else if (logEntry && logEntry.status === 'UPDATED') {
          status = 'UPDATED';
          stampText = logEntry.at || serverUpdatedAt;
          tooltipText = logEntry.detail || 'เพิ่งแก้ไขข้อมูลในบรรทัดนี้';
        } else if (serverChangeType === 'NEW') {
          status = 'NEW';
          stampText = serverUpdatedAt;
          tooltipText = 'เพิ่มใหม่ในฐานข้อมูล' + (serverUpdatedAt ? ' (' + serverUpdatedAt + ')' : '');
        } else if (serverChangeType === 'UPDATED') {
          status = 'UPDATED';
          stampText = serverUpdatedAt;
          tooltipText = 'แก้ไขล่าสุดในฐานข้อมูล' + (serverUpdatedAt ? ' (' + serverUpdatedAt + ')' : '');
        } else {
          status = 'EXISTING';
          stampText = serverUpdatedAt;
          tooltipText = serverUpdatedAt ? ('ข้อมูลเดิม อัปเดตเมื่อ: ' + serverUpdatedAt) : 'ข้อมูลเดิมในระบบ';
        }

        if (status === 'NEW') counts.NEW++;
        else if (status === 'UPDATED' || status === 'DRAFT') counts.UPDATED++;
        else if (status === 'EXISTING') counts.EXISTING++;
        else counts.EMPTY++;

        tr.setAttribute('data-crs-status', status);
        tr.setAttribute('data-crs-matchkey', inspected.matchKey || '');
        tr.setAttribute('data-crs-slotid', slotId);

        targetCell.appendChild(createRowBadgeElement(status, stampText, tooltipText));
        tr.style.display = matchesFilterCategory(status, RT.detailFilter) ? '' : 'none';
      });
    });

    // แทรก/อัปเดตแถบสรุปและตัวกรองด่วนไว้ด้านบนสุดของตารางรายละเอียดแรก
    let detailBar = document.getElementById('crsDetailStatusBar');
    if (!detailBar) {
      detailBar = document.createElement('div');
      detailBar.id = 'crsDetailStatusBar';
      detailBar.className = 'crs-tracker-bar no-print px-4 py-2.5 bg-white rounded-xl border border-slate-200 shadow-2xs';
      detailBar.setAttribute('data-crs-tracker-ui', '1');
      panel.insertBefore(detailBar, panel.firstChild);
    }
    detailBar.innerHTML = buildFilterBarHtml(
      'DETAIL',
      counts,
      RT.detailFilter,
      '📍 สถานะรายบรรทัด (' + unitName + ')'
    );
  }

  // ==========================================================================
  // 6B. ระยะที่ 1 (Quick Wins หน้า 5):
  //     - สลับปุ่ม "💾 บันทึกทับยอด" ด้านบนเป็น "⬇ ไปตารางกรอกข้อมูลด้านล่าง" เมื่อเปิดฟอร์มรายสถานี/โครงการฯ
  //     - ควบคุมการเปิด-ปิดเมนูพับ "⋯ เครื่องมืออื่น ▾" (ซ่อน/แสดงกราฟ, ประวัติ, CSV, พิมพ์ A4)
  // ==========================================================================

  /**
   * ตรวจว่าแบบฟอร์มที่กำลังเปิดอยู่ในหน้า 5 เป็นฟอร์มกลุ่มที่มีตารางรายละเอียดด้านล่าง (#summaryExtraPanel) หรือไม่
   */
  function isDetailFormPanelActive(ctx) {
    const panel = document.getElementById('summaryExtraPanel');
    if (!panel || panel.classList.contains('hidden')) return false;

    // 1) เช็กจากโครงสร้าง Schema ของแบบฟอร์ม
    const detailModes = ['TABLE_LIST', 'DUAL_TABLE', 'FIXED_ROWS', 'FIXED_DOC10'];
    const isKnownDetailForm =
      ctx.formKey === 'FORM_TAMBON' ||
      ctx.formKey === 'FORM_WORKGROUP' ||
      ctx.formKey === 'FORM_1_2' ||
      Boolean(ctx.schema && detailModes.includes(ctx.schema.detailMode));

    // 2) เช็กจาก DOM จริงว่ามีช่องกรอกหรือปุ่มบันทึกอยู่ใน #summaryExtraPanel
    const hasEditableInPanel = Boolean(
      panel.querySelector('table tbody input, table tbody select, table tbody textarea') ||
      panel.querySelector('button[onclick*="save" i], button[onclick*="Save"]')
    );

    return isKnownDetailForm || hasEditableInPanel;
  }

  /**
   * สลับปุ่มบันทึกด้านบนหน้า 5 ให้เหมาะสมกับประเภทแบบฟอร์ม (ป้องกันกดปุ่มบันทึกผิดจุด)
   * - ฟอร์มงานประจำตารางบน (1.1, 2, 3, 4, 5, 7): แสดงปุ่ม "💾 บันทึกทับยอด" ตามปกติ
   * - ฟอร์มรายสถานี/โครงการฯ ที่มีตารางกรอกด้านล่าง: เปลี่ยนเป็นปุ่ม "⬇ ไปตารางกรอกข้อมูลด้านล่าง"
   *   (หากผู้ใช้แก้เลขบนตารางบนค้างไว้ ระบบจะโชว์ปุ่มบันทึกทับยอดกลับมาให้ทันทีไม่ให้ค้าง)
   */
  function syncSummaryHeaderActionButton(ctx) {
    const saveBtn = document.getElementById('summarySaveBtn');
    if (!saveBtn || !saveBtn.parentElement) return;

    let jumpBtn = document.getElementById('crsJumpToDetailBtn');
    if (!jumpBtn) {
      jumpBtn = document.createElement('button');
      jumpBtn.id = 'crsJumpToDetailBtn';
      jumpBtn.type = 'button';
      jumpBtn.setAttribute('data-crs-tracker-ui', '1');
      jumpBtn.onclick = scrollToDetailFormSection;
      jumpBtn.title = 'เลื่อนข้ามกราฟลงไปยังตารางกรอกข้อมูลและปุ่มบันทึกด้านล่างทันที';
      jumpBtn.className = 'hidden px-3.5 py-2 rounded-xl text-xs font-extrabold bg-navy-700 hover:bg-navy-800 text-white shadow-sm transition items-center gap-1.5';
      jumpBtn.innerHTML = '<span>⬇ ไปตารางกรอกข้อมูลด้านล่าง</span>';
      saveBtn.parentElement.insertBefore(jumpBtn, saveBtn.nextSibling);
    }

    const detailActive = isDetailFormPanelActive(ctx);
    const tbody = document.getElementById('summaryTableBody');
    const hasTopDirtyEdits = Boolean(tbody && tbody.querySelector('tr:not([data-crs-drilldown="1"]) .changed'));

    if (detailActive && !hasTopDirtyEdits) {
      // ซ่อนปุ่มบันทึกทับยอดด้านบนชั่วคราว และแสดงปุ่มทางลัดลงตารางล่างแทน
      saveBtn.style.display = 'none';
      jumpBtn.classList.remove('hidden');
      jumpBtn.classList.add('inline-flex');
    } else {
      // คืนค่าปุ่มบันทึกทับยอดตามปกติ
      saveBtn.style.display = '';
      if (detailActive && hasTopDirtyEdits) {
        // กรณีแก้ตารางบนค้างไว้ในฟอร์มที่มีตารางล่าง (เช่น ฟอร์ม 1.2) ให้แสดงคู่กันชั่วคราว
        jumpBtn.classList.remove('hidden');
        jumpBtn.classList.add('inline-flex');
      } else {
        jumpBtn.classList.add('hidden');
        jumpBtn.classList.remove('inline-flex');
      }
    }
  }

  /**
   * เลื่อนหน้าจอข้ามส่วนกราฟลงไปยังตารางกรอกข้อมูลด้านล่าง (#summaryExtraPanel) อย่างนุ่มนวล
   */
  function scrollToDetailFormSection() {
    const panel = document.getElementById('summaryExtraPanel');
    if (!panel || panel.classList.contains('hidden')) {
      const mainCard = document.getElementById('summaryMainTableCard');
      if (mainCard && mainCard.scrollIntoView) {
        mainCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      return;
    }

    try {
      const rect = panel.getBoundingClientRect();
      const targetTop = Math.max(0, window.scrollY + rect.top - 84);
      window.scrollTo({ top: targetTop, behavior: 'smooth' });
    } catch (e) {
      if (panel.scrollIntoView) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    panel.classList.remove('crs-detail-flash');
    void panel.offsetWidth;
    panel.classList.add('crs-detail-flash');
    setTimeout(function () {
      panel.classList.remove('crs-detail-flash');
    }, 1200);
  }

  /**
   * เปิด-ปิดเมนูพับ "⋯ เครื่องมืออื่น ▾" ในหน้า 5 (#summaryMoreMenuDropdown)
   */
  function toggleSummaryMoreMenu(forceOpen) {
    const menu = document.getElementById('summaryMoreMenuDropdown');
    const btn = document.getElementById('summaryMoreMenuBtn');
    if (!menu) return;

    const shouldOpen = (typeof forceOpen === 'boolean')
      ? forceOpen
      : menu.classList.contains('hidden');

    menu.classList.toggle('hidden', !shouldOpen);
    if (btn) {
      btn.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
    }
  }

  function closeSummaryMoreMenu() {
    toggleSummaryMoreMenu(false);
  }

  function bindSummaryMoreMenuEvents() {
    if (document.body.dataset.crsMoreMenuBound) return;
    document.body.dataset.crsMoreMenuBound = '1';

    document.addEventListener('click', function (evt) {
      const menu = document.getElementById('summaryMoreMenuDropdown');
      if (!menu || menu.classList.contains('hidden')) return;
      const wrap = document.getElementById('summaryMoreMenuWrap');
      if (!wrap) return;

      // หากคลิกนอกกรอบเมนู หรือคลิกรายการปุ่มข้างในเมนู ให้ปิดเมนูอัตโนมัติ
      if (!wrap.contains(evt.target)) {
        closeSummaryMoreMenu();
      } else if (evt.target.closest && evt.target.closest('#summaryMoreMenuDropdown button')) {
        setTimeout(closeSummaryMoreMenu, 10);
      }
    });

    document.addEventListener('keydown', function (evt) {
      if (evt.key === 'Escape') {
        closeSummaryMoreMenu();
      }
    });
  }

  // ==========================================================================
  // 7. ดักจับการแก้ไขด้วยมือ (Live Input) และบันทึกประวัติเมื่อกดปุ่มบันทึก
  // ==========================================================================
  function attachLiveEditListeners() {
    const viewSummary = document.getElementById('view-SUMMARY');
    if (!viewSummary || viewSummary.dataset.crsTrackerBound) return;
    viewSummary.dataset.crsTrackerBound = '1';

    // 1) เมื่อมีการพิมพ์/เลือกค่าในตารางรายละเอียด (#summaryExtraPanel) ให้ติดธงกำลังแก้ทันที
    viewSummary.addEventListener('input', handleLiveCellChange, true);
    viewSummary.addEventListener('change', handleLiveCellChange, true);

    // 2) เมื่อคลิกปุ่มบันทึกใดๆ ในหน้าสรุปตัวเลข ให้บันทึกร่องรอยแถวที่แก้ด้วยมือลง localStorage
    viewSummary.addEventListener('click', function (evt) {
      const btn = evt.target && evt.target.closest ? evt.target.closest('button') : null;
      if (!btn) return;
      const txt = String(btn.textContent || '');
      const oc = String(btn.getAttribute('onclick') || '');
      const isSaveAction = btn.id === 'summarySaveBtn' ||
        txt.indexOf('บันทึก') !== -1 ||
        /saveForm|saveProject|saveSummary/i.test(oc);

      if (isSaveAction) {
        commitPendingManualEditsToStore();
        // รีเฟรชป้ายหลังบันทึกเสร็จ (เผื่อตอบกลับจาก GAS)
        setTimeout(function () { refreshAllRowTrackers(); }, 600);
        setTimeout(function () { refreshAllRowTrackers(); }, 1800);
      }
    }, true);
  }

  function handleLiveCellChange(evt) {
    const target = evt.target;
    if (!target || !target.closest) return;
    if (target.closest('[data-crs-tracker-ui="1"], [data-crs-drilldown="1"]')) return;

    const tr = target.closest('tr');
    if (!tr || tr.getAttribute('data-crs-drilldown') === '1') return;

    const ctx = detectActiveSummaryContext();

    // กรณีแก้ไขในตาราง 10 บช. (#summaryTableBody)
    if (target.closest('#summaryTableBody')) {
      const unitName = tr.getAttribute('data-crs-unit') || '';
      if (unitName) {
        const sumSlot = ctx.formKey + '__' + ctx.periodKey;
        if (!RT.pendingMainEdits[sumSlot]) RT.pendingMainEdits[sumSlot] = {};
        if (!RT.pendingMainEdits[sumSlot][unitName]) {
          RT.pendingMainEdits[sumSlot][unitName] = {
            wasEmpty: tr.getAttribute('data-crs-status') === 'EMPTY'
          };
        }
      }
      scheduleRefresh(180);
      return;
    }

    // กรณีแก้ไขในตารางรายละเอียด (#summaryExtraPanel)
    if (target.closest('#summaryExtraPanel')) {
      const wasEmpty = (tr.getAttribute('data-crs-status') === 'EMPTY');
      tr.setAttribute('data-crs-dirty', '1');
      if (!tr.getAttribute('data-crs-was-empty')) {
        tr.setAttribute('data-crs-was-empty', wasEmpty ? '1' : '0');
      }

      const panel = document.getElementById('summaryExtraPanel');
      const unitName = detectDetailPanelUnitName(panel, ctx.formKey);
      const slotId = ctx.formKey + '__' + ctx.periodKey + '__' + unitName;
      const inspected = inspectDetailRowFromDom(tr, ctx.formKey, ctx.schema, null);

      if (inspected.matchKey) {
        if (!RT.pendingDetailEdits[slotId]) RT.pendingDetailEdits[slotId] = {};
        if (!RT.pendingDetailEdits[slotId][inspected.matchKey]) {
          RT.pendingDetailEdits[slotId][inspected.matchKey] = {
            wasEmpty: tr.getAttribute('data-crs-was-empty') === '1'
          };
        }
      }
      scheduleRefresh(180);
    }
  }

  /**
   * ย้ายรายการแถวที่ผู้ใช้แก้ไขด้วยมือเข้าสู่ localStorage change log เมื่อกดปุ่มบันทึก
   */
  function commitPendingManualEditsToStore() {
    const store = readChangeStore();
    const stamp = nowThaiStampShort();
    let changedAny = false;

    // 1) ตารางหลัก 10 บช.
    if (!store.__BUREAU_SUMMARY__) store.__BUREAU_SUMMARY__ = {};
    Object.keys(RT.pendingMainEdits).forEach(function (sumSlot) {
      if (!store.__BUREAU_SUMMARY__[sumSlot]) store.__BUREAU_SUMMARY__[sumSlot] = {};
      const unitsObj = RT.pendingMainEdits[sumSlot];
      Object.keys(unitsObj).forEach(function (uName) {
        const info = unitsObj[uName];
        store.__BUREAU_SUMMARY__[sumSlot][uName] = {
          status: info.wasEmpty ? 'NEW' : 'UPDATED',
          at: stamp,
          detail: info.wasEmpty ? 'เพิ่มข้อมูลใหม่ด้วยตนเอง' : 'แก้ไขข้อมูลด้วยตนเอง'
        };
        changedAny = true;
      });
    });
    RT.pendingMainEdits = {};

    // 2) ตารางรายละเอียด (#summaryExtraPanel) — สแกนแถวที่มี data-crs-dirty="1"
    const panel = document.getElementById('summaryExtraPanel');
    if (panel) {
      const ctx = detectActiveSummaryContext();
      const unitName = detectDetailPanelUnitName(panel, ctx.formKey);
      const slotId = ctx.formKey + '__' + ctx.periodKey + '__' + unitName;

      const dirtyRows = panel.querySelectorAll('tr[data-crs-dirty="1"]');
      if (dirtyRows.length > 0) {
        if (!store[slotId]) store[slotId] = {};
        dirtyRows.forEach(function (tr) {
          const inspected = inspectDetailRowFromDom(tr, ctx.formKey, ctx.schema, null);
          const mk = inspected.matchKey || tr.getAttribute('data-crs-matchkey') || '';
          const wasEmpty = (tr.getAttribute('data-crs-was-empty') === '1');
          if (mk) {
            store[slotId][mk] = {
              status: wasEmpty ? 'NEW' : 'UPDATED',
              at: stamp,
              detail: wasEmpty ? 'เพิ่มแถวใหม่ด้วยตนเอง' : 'แก้ไขข้อมูลด้วยตนเอง'
            };
            changedAny = true;
          }
          tr.removeAttribute('data-crs-dirty');
          tr.removeAttribute('data-crs-was-empty');
        });
      }
    }

    // ผสานคีย์จาก pendingDetailEdits เผื่อกรณีเปลี่ยนค่าคีย์หลัก
    Object.keys(RT.pendingDetailEdits).forEach(function (slotId) {
      if (!store[slotId]) store[slotId] = {};
      const map = RT.pendingDetailEdits[slotId];
      Object.keys(map).forEach(function (mk) {
        if (!store[slotId][mk]) {
          store[slotId][mk] = {
            status: map[mk].wasEmpty ? 'NEW' : 'UPDATED',
            at: stamp,
            detail: map[mk].wasEmpty ? 'เพิ่มแถวใหม่ด้วยตนเอง' : 'แก้ไขข้อมูลด้วยตนเอง'
          };
          changedAny = true;
        }
      });
    });
    RT.pendingDetailEdits = {};

    if (changedAny) {
      writeChangeStore(store);
    }
  }

  // ==========================================================================
  // 8. รีเฟรชและสังเกตการณ์การเปลี่ยนหน้า / เปลี่ยนแบบฟอร์มอัตโนมัติ (MutationObserver)
  // ==========================================================================
  function refreshAllRowTrackers() {
    if (RT.isApplying) return;
    const viewSummary = document.getElementById('view-SUMMARY');
    if (!viewSummary || viewSummary.classList.contains('hidden')) return;

    RT.isApplying = true;
    try {
      injectTrackerStyles();
      const ctx = detectActiveSummaryContext();
      const store = readChangeStore();
      decorateMainSummaryTable(ctx, store);
      decorateDetailPanelTables(ctx, store);
      syncSummaryHeaderActionButton(ctx);
    } catch (err) {
      console.warn('CRSRowStatusTracker refresh warning:', err);
    } finally {
      RT.isApplying = false;
    }
  }

  function scheduleRefresh(delayMs) {
    clearTimeout(RT.debounceTimer);
    RT.debounceTimer = setTimeout(function () {
      refreshAllRowTrackers();
    }, delayMs || 120);
  }

  function setupObservers() {
    if (RT.initialized) return;
    RT.initialized = true;

    injectTrackerStyles();
    attachLiveEditListeners();
    bindSummaryMoreMenuEvents();

    const observerCallback = function (mutations) {
      if (RT.isApplying) return;
      // ข้ามการเปลี่ยนแปลงที่เกิดจากป้ายของโมดูลนี้ หรือจากการกาง/พับแถวลูกของ JS_10
      const isInternalNode = function (node) {
        if (!node || node.nodeType !== 1) return false;
        return Boolean(
          node.getAttribute('data-crs-tracker-ui') === '1' ||
          node.getAttribute('data-crs-drilldown') === '1' ||
          (node.closest && node.closest('[data-crs-tracker-ui="1"], [data-crs-drilldown="1"]'))
        );
      };

      let relevant = false;
      for (let i = 0; i < mutations.length; i++) {
        const m = mutations[i];
        const targetEl = (m.target && m.target.nodeType === 1) ? m.target : (m.target ? m.target.parentElement : null);
        if (isInternalNode(targetEl)) continue;

        if (m.type === 'childList') {
          const touched = Array.from(m.addedNodes || []).concat(Array.from(m.removedNodes || []));
          const hasNonInternal = touched.some(function (n) { return n.nodeType === 1 && !isInternalNode(n); });
          if (touched.length > 0 && !hasNonInternal) continue;
        }
        relevant = true;
        break;
      }
      if (relevant) scheduleRefresh(120);
    };

    const obs = new MutationObserver(observerCallback);

    const targets = [
      document.getElementById('summaryTableBody'),
      document.getElementById('summaryExtraPanel')
    ];
    targets.forEach(function (el) {
      if (el) obs.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    });

    // สังเกตการเปิด/ปิดหน้า view-SUMMARY ด้วย
    const viewSummary = document.getElementById('view-SUMMARY');
    if (viewSummary) {
      obs.observe(viewSummary, { attributes: true, attributeFilter: ['class'] });
    }

    scheduleRefresh(300);
  }

  // ==========================================================================
  // 9. Public API สำหรับปุ่มกรองด่วนและเรียกใช้งานจากโมดูลอื่น (เช่น JS_07)
  // ==========================================================================
  window.CRSRowStatusTracker = {
    refresh: function () {
      scheduleRefresh(60);
    },

    setMainFilter: function (filterKey) {
      RT.mainFilter = filterKey || 'ALL';
      refreshAllRowTrackers();
    },

    setDetailFilter: function (filterKey) {
      RT.detailFilter = filterKey || 'ALL';
      refreshAllRowTrackers();
    },

    clearRecentHighlights: function (scope) {
      const ctx = detectActiveSummaryContext();
      const store = readChangeStore();

      if (scope === 'MAIN') {
        const sumSlot = ctx.formKey + '__' + ctx.periodKey;
        if (store.__BUREAU_SUMMARY__ && store.__BUREAU_SUMMARY__[sumSlot]) {
          delete store.__BUREAU_SUMMARY__[sumSlot];
        }
        RT.mainFilter = 'ALL';
      } else {
        const panel = document.getElementById('summaryExtraPanel');
        const unitName = detectDetailPanelUnitName(panel, ctx.formKey);
        const slotId = ctx.formKey + '__' + ctx.periodKey + '__' + unitName;
        if (store[slotId]) {
          delete store[slotId];
        }
        RT.detailFilter = 'ALL';
      }

      writeChangeStore(store);
      refreshAllRowTrackers();
      safeToast('ล้างป้ายสถานะ "เพิ่มใหม่/แก้ไขแล้ว" ของรอบนี้แล้ว (ข้อมูลทั้งหมดยังอยู่ครบ)', 'info');
    },

    scrollToDetail: scrollToDetailFormSection,
    toggleMoreMenu: toggleSummaryMoreMenu,
    closeMoreMenu: closeSummaryMoreMenu
  };

  window.toggleSummaryMoreMenu = toggleSummaryMoreMenu;
  window.closeSummaryMoreMenu = closeSummaryMoreMenu;
  window.scrollToDetailFormSection = scrollToDetailFormSection;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupObservers);
  } else {
    setupObservers();
  }
})();
