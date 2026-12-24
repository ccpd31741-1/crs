/**
 * ============================================================================
 * ระบบรวบรวมไฟล์และติดตามการรายงาน ชมส. ปีงบประมาณ พ.ศ. 2570
 * ไฟล์โมดูลเสริมที่ 17 (ไฟล์แยกอิสระ): JS_12_DetailForms_UX.js (v1 — Layout แบบที่ 1 สำหรับ 18 ฟอร์มรายสถานี/โครงการฯ)
 * หน้าที่:
 *   1. แสดงแถบเลือกหน่วยมาตรฐานแบบที่ 1 ไว้ตำแหน่งเดียวกับ JS_10 เหนือกราฟและตาราง ครบทั้ง 18 แบบฟอร์ม:
 *      [ 📊 ภาพรวม 10 บช. ] [ บช.น. (...) ] [ ภ.1 (...) ] ... [ ภ.9 (...) ]
 *      - ครอบคลุม ฟอร์ม 1.2, เอกสาร 1-1, เอกสาร 1-2 และเอกสารโครงการฯ 15 ฟอร์ม
 *        (เอกสาร 2, 4-2, 5, 7, 8, 9-2, 9-3, 10, 11-1, 11-2, 12.1, 12.2, 12.3, 13, 18-5)
 *   2. โหมด [ 📊 ภาพรวม 10 บช. ] (ปุ่มซ้ายสุด):
 *      - แสดงการ์ด KPI 4 ใบ + กราฟ 2 ใบ + ตารางสรุปภาพรวม 10 บช. สะอาดตา (ซ่อนตารางรายละเอียดซ้ำซ้อนด้านล่าง)
 *      - เพิ่มปุ่มลัด [ ดู/กรอก → ] ข้างชื่อหน่วยทุกแถว คลิกแล้วสลับเข้ากรอกรายละเอียดของหน่วยนั้นทันที
 *      - มีปุ่มเสริม [ 🔍 ค้นหารวมทุกสถานี ] สำหรับฟอร์ม 1.2 / 1-1 / 1-2 กรณีต้องการค้นหาข้ามทุก บช.
 *   3. โหมดเจาะเฉพาะ บช. (เช่น [ บช.น. ]):
 *      - ซ่อนตารางภาพรวม 10 บช. แล้วแสดงตารางรายละเอียดของ บช. นั้นทันที ซิงก์ตรงกับ KPI 4 ใบ + กราฟ 2 ใบ
 *      - แทรกแถบตัวกรองย่อยระดับ บก./ภ.จว. ([ ทั้งหมด ] [ บก.น.1 ] ... [ บก.น.9 ]) + ช่องค้นหาชื่อ สน./สภ./รายชื่อ
 *        ทำงานแบบ Non-Destructive (ซ่อนด้วย CSS ไม่กระทบ Index ข้อมูลและไม่ทำลายระบบบันทึกของฟอร์มเดิม)
 *      - แถวที่เพิ่งกด "+ เพิ่มแถว" ใหม่จะยังคงแสดงให้กรอกได้เสมอ ไม่ถูกตัวกรองซ่อนหาย
 *   4. เชื่อมการคลิกแท่งกราฟ / Dropdown บนหัวกราฟ / ปุ่ม ↩ กลับภาพรวม จาก JS_05 ให้ซิงก์กัน 100%
 *      รองรับ War-Room Dark Mode และโหมดพิมพ์ A4
 * ============================================================================
 */

(function () {
  'use strict';

  // รายชื่อ บก./ภ.จว. มาตรฐานสำรองครบทั้ง 10 กองบัญชาการ
  const FALLBACK_DIVISIONS_MAP = {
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

  // ฟอร์มที่มีตารางรายละเอียดแยก บก./ภ.จว. หรือ สน./สภ. (รองรับแถบกรองย่อยระดับ บก.)
  const SUB_DIV_FILTER_FORMS = {
    FORM_1_2: true,
    FORM_TAMBON: true,
    FORM_WORKGROUP: true,
    DOC_4_2: true,
    DOC_5: true,
    DOC_7: true,
    DOC_9_2: true,
    DOC_9_3: true,
    DOC_11_1: true,
    DOC_11_2: true,
    DOC_12_1: true,
    DOC_12_2: true,
    DOC_12_3: true
  };

  // ฟอร์มชุดเดิมที่รองรับโหมดค้นหารวมทุกสถานีข้าม 10 บช.
  const LEGACY_MULTI_BUREAU_FORMS = {
    FORM_1_2: true,
    FORM_TAMBON: true,
    FORM_WORKGROUP: true
  };

  // สถานะภายในของโมดูล
  const UX = {
    initialized: false,
    styleInjected: false,
    isRendering: false,
    suppressHook: false,
    debounceTimer: null,
    inputRecountTimer: null,
    // โหมดของแต่ละฟอร์ม: 'OVERVIEW' (ภาพรวม 10 บช.) | 'BUREAU' (เจาะ 1 บช.) | 'ALL_LIST' (ค้นหารวมทุกสถานี)
    modeByForm: {},
    // บช. ที่เลือกดูอยู่ของแต่ละฟอร์ม
    focusBureauByForm: {},
    // ตัวกรองย่อยระดับ บก./ภ.จว. แยกตาม "formKey||bureauName": { div: '', query: '' }
    subFilterByKey: {}
  };

  // ==========================================================================
  // 1. สไตล์เฉพาะของโมดูล (แยกคลาสซ่อนไม่ชนกับ JS_10 และรองรับ Dark Mode + Print)
  // ==========================================================================
  function injectDetailUxStyles() {
    if (UX.styleInjected || document.getElementById('crsDetailUxStyles')) return;
    const style = document.createElement('style');
    style.id = 'crsDetailUxStyles';
    style.textContent = `
      /* คลาสซ่อนเฉพาะของ JS_12 เพื่อไม่ชนกับ .crs-dd-focus-hidden ของ JS_10 และ .hidden ของ JS_04 */
      .crs-detail-focus-hidden {
        display: none !important;
      }
      .crs-detail-overview-hidden {
        display: none !important;
      }
      .crs-subdiv-hidden {
        display: none !important;
      }

      /* ปุ่มแถบเลือกหน่วยแบบที่ 1 (หน้าตาเดียวกับ JS_10 ทุกประการ) */
      .crs-dt-tab-btn {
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
      .crs-dt-tab-btn:hover {
        background: #eef3ff;
        border-color: #93b4f5;
        color: #0f1f4b;
      }
      .crs-dt-tab-btn[data-active="true"] {
        background: #1b316b;
        border-color: #1b316b;
        color: #ffffff;
        box-shadow: 0 2px 8px rgba(15, 31, 75, 0.22);
      }
      .crs-dt-tab-btn[data-overview="true"][data-active="true"] {
        background: linear-gradient(135deg, #0f1f4b 0%, #1e3a8a 100%);
        border-color: #0f1f4b;
        color: #fde68a;
      }
      .crs-dt-tab-btn[data-alllist="true"][data-active="true"] {
        background: #4338ca;
        border-color: #4338ca;
        color: #ffffff;
      }
      .crs-dt-pill-cnt {
        font-size: 10px;
        font-weight: 800;
        padding: 1px 6px;
        border-radius: 999px;
      }

      /* ปุ่มตัวกรองย่อยระดับ บก./ภ.จว. */
      .crs-subdiv-pill {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 0.26rem 0.6rem;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 700;
        border: 1px solid #cbd5e1;
        background: #ffffff;
        color: #334155;
        cursor: pointer;
        transition: all 0.14s ease;
        white-space: nowrap;
      }
      .crs-subdiv-pill:hover {
        background: #eef2ff;
        border-color: #818cf8;
        color: #1e1b4b;
      }
      .crs-subdiv-pill[data-active="true"] {
        background: #4f46e5;
        border-color: #4f46e5;
        color: #ffffff;
        box-shadow: 0 1px 4px rgba(79, 70, 229, 0.3);
      }

      /* ปุ่มลัดข้างชื่อหน่วยในตารางภาพรวม */
      .crs-detail-jump-pill {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        padding: 2px 8px;
        border-radius: 999px;
        font-size: 10px;
        font-weight: 700;
        margin-left: 6px;
        cursor: pointer;
        white-space: nowrap;
        transition: all 0.14s ease;
      }

      /* War-Room Dark Mode */
      body.war-room-dark .crs-dt-tab-btn {
        background: #16223d;
        border-color: rgba(148, 163, 184, 0.28);
        color: #cbd5e1;
      }
      body.war-room-dark .crs-dt-tab-btn:hover {
        background: #1e3159;
        color: #ffffff;
      }
      body.war-room-dark .crs-dt-tab-btn[data-active="true"] {
        background: #fbbf24;
        border-color: #fbbf24;
        color: #0f1f4b;
      }
      body.war-room-dark .crs-subdiv-pill {
        background: #16223d;
        border-color: rgba(148, 163, 184, 0.3);
        color: #cbd5e1;
      }
      body.war-room-dark .crs-subdiv-pill[data-active="true"] {
        background: #6366f1;
        border-color: #818cf8;
        color: #ffffff;
      }

      @media print {
        #crsDetailUnitNavBar,
        #crsDetailSubDivBar,
        .crs-detail-jump-pill {
          display: none !important;
        }
      }
    `;
    document.head.appendChild(style);
    UX.styleInjected = true;
  }

  // ==========================================================================
  // 2. ตัวช่วยกลาง (ปลอดภัย ไม่พึ่งพาตัวแปรแบบแข็งตัว)
  // ==========================================================================
  function safeState() {
    try { return (typeof STATE !== 'undefined' && STATE) ? STATE : {}; } catch (e) { return {}; }
  }

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function escJs(str) {
    return String(str == null ? '' : str).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, ' ');
  }

  function toArabic(str) {
    const thai = '๐๑๒๓๔๕๖๗๘๙';
    return String(str == null ? '' : str).replace(/[๐-๙]/g, function (ch) {
      const idx = thai.indexOf(ch);
      return idx !== -1 ? String(idx) : ch;
    });
  }

  function normDivKey(str) {
    return toArabic(str)
      .replace(/กองบังคับการตำรวจนครบาล|ตำรวจภูธรจังหวัด|จังหวัด|จ\.|ภ\.จว\.|บก\.น\./g, function (m) {
        return /บก\.น\.|นครบาล/.test(m) ? 'bkn' : '';
      })
      .replace(/\s+/g, '')
      .replace(/[.\-–—_()]/g, '')
      .toLowerCase();
  }

  function getDivisionsList(bureauName) {
    if (!bureauName) return [];
    const st = safeState();
    if (st.bureauDivisions && Array.isArray(st.bureauDivisions[bureauName]) && st.bureauDivisions[bureauName].length) {
      return st.bureauDivisions[bureauName].slice();
    }
    try {
      if (typeof DEFAULT_BUREAU_DIVISIONS !== 'undefined' && Array.isArray(DEFAULT_BUREAU_DIVISIONS[bureauName])) {
        return DEFAULT_BUREAU_DIVISIONS[bureauName].slice();
      }
    } catch (e) {}
    return FALLBACK_DIVISIONS_MAP[bureauName] ? FALLBACK_DIVISIONS_MAP[bureauName].slice() : [];
  }

  function getActiveFormDefSafe() {
    try {
      if (typeof getActiveSummaryFormDef === 'function') return getActiveSummaryFormDef();
    } catch (e) {}
    const st = safeState();
    const fk = st.summaryFormKey || 'FORM_1_1';
    return (st.formSchemas && st.formSchemas[fk]) ? st.formSchemas[fk] : null;
  }

  function getTargetsSafe(formKey) {
    try {
      if (typeof getTargetUnitsForFormJS === 'function') return getTargetUnitsForFormJS(formKey);
    } catch (e) {}
    const st = safeState();
    return Array.isArray(st.bureaus) ? st.bureaus.slice() : Object.keys(FALLBACK_DIVISIONS_MAP);
  }

  function isManagedDetailForm(formDef) {
    if (!formDef || !formDef.key) return false;
    // ฟอร์มที่ JS_10 ดูแลอยู่แล้ว (1.1, 2, 3, 4, 5, 7, 4-1, 9-1, OTHER) ให้ JS_10 จัดการ
    if (window.CRSBureauDrilldown && typeof window.CRSBureauDrilldown.isEditableDivForm === 'function' && window.CRSBureauDrilldown.isEditableDivForm(formDef.key)) {
      return false;
    }
    if (typeof isDetailOnlyFormDef === 'function') return isDetailOnlyFormDef(formDef);
    if (LEGACY_MULTI_BUREAU_FORMS[formDef.key]) return true;
    if (typeof isProjectDetailFormDef === 'function' && isProjectDetailFormDef(formDef)) return true;
    return false;
  }

  function getSubFilterState(formKey, bureauName) {
    const k = formKey + '||' + (bureauName || 'ALL');
    if (!UX.subFilterByKey[k]) {
      UX.subFilterByKey[k] = { div: '', query: '' };
    }
    return UX.subFilterByKey[k];
  }

  function getUnitBadgeSummary(formDef, unitName) {
    const fk = formDef.key;
    const st = safeState();
    const draftRec = (st.summaryDraft && st.summaryDraft[unitName]) ? st.summaryDraft[unitName] : {};

    if (draftRec._isNA) {
      return { reported: true, isNA: true, text: 'N/A' };
    }

    if (fk === 'FORM_1_2') {
      const cnt = (typeof safeGetForm12ActiveRows === 'function')
        ? safeGetForm12ActiveRows(unitName).length
        : ((st.form12Roster && Array.isArray(st.form12Roster[unitName])) ? st.form12Roster[unitName].length : 0);
      return { reported: cnt > 0, isNA: false, text: cnt > 0 ? (cnt + ' คน') : '0' };
    }

    if (fk === 'FORM_TAMBON') {
      const cnt = (typeof safeGetTambonActiveRows === 'function')
        ? safeGetTambonActiveRows(unitName).length
        : ((st.formTambonList && Array.isArray(st.formTambonList[unitName])) ? st.formTambonList[unitName].length : 0);
      return { reported: cnt > 0, isNA: false, text: cnt > 0 ? (cnt + ' สน.') : '0' };
    }

    if (fk === 'FORM_WORKGROUP') {
      const cnt = (typeof safeGetWorkgroupActiveRows === 'function')
        ? safeGetWorkgroupActiveRows(unitName).length
        : ((st.formWorkgroupList && Array.isArray(st.formWorkgroupList[unitName])) ? st.formWorkgroupList[unitName].length : 0);
      return { reported: cnt > 0, isNA: false, text: cnt > 0 ? (cnt + ' สน.') : '0' };
    }

    // ฟอร์มโครงการฯ 15 ฟอร์ม: ดูจาก projectStatusIndex + summaryDraft
    const pk = (formDef.periodMode === 'SEMI_ANNUAL') ? (st.summarySemiPeriod === '12M' ? '12M' : '6M') : 'INIT';
    const slotKey = fk + '__' + pk;
    const statusRec = (st.projectStatusIndex && st.projectStatusIndex[slotKey] && st.projectStatusIndex[slotKey][unitName])
      ? st.projectStatusIndex[slotKey][unitName]
      : null;

    if (statusRec && statusRec.isNA) {
      return { reported: true, isNA: true, text: 'N/A' };
    }

    const hasMeaningful = (typeof hasBureauMeaningfulData === 'function')
      ? hasBureauMeaningfulData(unitName, formDef)
      : false;
    const pVal = (typeof getSummaryPrimaryValueForBureau === 'function')
      ? getSummaryPrimaryValueForBureau(unitName, formDef)
      : 0;
    const rCnt = statusRec ? (Number(statusRec.rowCount || 0) || 0) : 0;

    if (hasMeaningful || (statusRec && statusRec.hasData)) {
      if (formDef.unit === 'บาท' && pVal > 0) return { reported: true, isNA: false, text: '✓ บันทึกแล้ว' };
      if (pVal > 0) return { reported: true, isNA: false, text: pVal.toLocaleString() + ' ✓' };
      if (rCnt > 0) return { reported: true, isNA: false, text: rCnt + ' รายการ' };
      return { reported: true, isNA: false, text: '✓' };
    }
    return { reported: false, isNA: false, text: 'รอ' };
  }

  // ==========================================================================
  // 3. การสลับโหมดหน่วย ([📊 ภาพรวม 10 บช.] ↔ [บช.น.] ↔ [🔍 ค้นหารวมทุกสถานี])
  // ==========================================================================
  function getEffectiveMode(formDef) {
    const fk = formDef.key;
    const targets = getTargetsSafe(fk);
    // หากเป็นฟอร์มที่มีหน่วยงานเดียว (เช่น เอกสาร 8 รพ.ตร.) ให้เปิดเข้าหน่วยนั้นเลยโดยไม่ต้องค้างหน้าภาพรวม
    if (targets.length <= 1) {
      return { mode: 'BUREAU', bureau: targets[0] || '' };
    }
    const mode = UX.modeByForm[fk] || 'OVERVIEW';
    const bureau = UX.focusBureauByForm[fk] || '';
    if (mode === 'BUREAU' && bureau && targets.includes(bureau)) {
      return { mode: 'BUREAU', bureau: bureau };
    }
    if (mode === 'ALL_LIST' && LEGACY_MULTI_BUREAU_FORMS[fk]) {
      return { mode: 'ALL_LIST', bureau: '' };
    }
    return { mode: 'OVERVIEW', bureau: '' };
  }

  function syncChartState(formKey, bureauName) {
    try {
      if (typeof SUMMARY_CHART_DRILL_STATE !== 'undefined' && SUMMARY_CHART_DRILL_STATE && SUMMARY_CHART_DRILL_STATE.byForm) {
        SUMMARY_CHART_DRILL_STATE.byForm[formKey] = bureauName || '';
      }
    } catch (e) {}
  }

  function refreshDashboardSafe() {
    try {
      if (typeof renderSummaryKpiCards === 'function') renderSummaryKpiCards();
      if (typeof renderSummaryCharts === 'function') renderSummaryCharts();
    } catch (e) {}
  }

  /**
   * สั่งสลับมุมมองหน่วยสำหรับ 18 ฟอร์มรายละเอียด/โครงการฯ (โหมดแบบที่ 1)
   * @param {string} target - '' หรือ 'OVERVIEW' (ภาพรวม) | ชื่อ บช. เช่น 'บช.น.' | 'ALL_LIST' (ค้นหารวมทุกสถานี)
   */
  function setModeAndBureau(target, formKeyOpt) {
    const formDef = formKeyOpt
      ? ((typeof getFormSchemaByKey === 'function') ? getFormSchemaByKey(formKeyOpt) : getActiveFormDefSafe())
      : getActiveFormDefSafe();
    if (!formDef || !isManagedDetailForm(formDef)) return;

    const fk = formDef.key;
    const targets = getTargetsSafe(fk);

    if (!target || target === 'OVERVIEW') {
      UX.modeByForm[fk] = 'OVERVIEW';
      UX.focusBureauByForm[fk] = '';
      syncChartState(fk, '');
      renderDetailUx();
      refreshDashboardSafe();
      return;
    }

    if (target === 'ALL_LIST' && LEGACY_MULTI_BUREAU_FORMS[fk]) {
      UX.modeByForm[fk] = 'ALL_LIST';
      UX.focusBureauByForm[fk] = '';
      syncChartState(fk, '');

      UX.suppressHook = true;
      try {
        if (fk === 'FORM_1_2' && typeof switchForm12InlineBureau === 'function') switchForm12InlineBureau('ALL');
        else if (fk === 'FORM_TAMBON' && typeof switchTambonInlineBureau === 'function') switchTambonInlineBureau('ALL');
        else if (fk === 'FORM_WORKGROUP' && typeof switchWorkgroupInlineBureau === 'function') switchWorkgroupInlineBureau('ALL');
      } catch (e) {} finally { UX.suppressHook = false; }

      renderDetailUx();
      refreshDashboardSafe();
      return;
    }

    const cleanB = String(target).trim();
    if (!targets.includes(cleanB)) return;

    UX.modeByForm[fk] = 'BUREAU';
    UX.focusBureauByForm[fk] = cleanB;
    syncChartState(fk, cleanB);

    // เรียกฟังก์ชันสลับ บช. ของโมดูลฟอร์มเดิม (โดยป้องกันการเรียกซ้ำซ้อน)
    UX.suppressHook = true;
    try {
      if (fk === 'FORM_1_2' && typeof switchForm12InlineBureau === 'function') {
        switchForm12InlineBureau(cleanB);
      } else if (fk === 'FORM_TAMBON' && typeof switchTambonInlineBureau === 'function') {
        switchTambonInlineBureau(cleanB);
      } else if (fk === 'FORM_WORKGROUP' && typeof switchWorkgroupInlineBureau === 'function') {
        switchWorkgroupInlineBureau(cleanB);
      } else if (typeof isProjectDetailFormDef === 'function' && isProjectDetailFormDef(formDef) && typeof selectProjectUnit === 'function') {
        selectProjectUnit(fk, cleanB);
      }
    } catch (e) {
      console.warn('[DetailFormsUX] switch unit warning:', e);
    } finally {
      UX.suppressHook = false;
    }

    renderDetailUx();
    refreshDashboardSafe();
  }

  // ==========================================================================
  // 4. วาดแถบเลือกหน่วยแบบที่ 1 (#crsDetailUnitNavBar) — ปุ่ม [📊 ภาพรวม 10 บช.] อยู่ซ้ายสุด!
  // ==========================================================================
  function renderDetailUnitNavBar(formDef, eff) {
    const dashSec = document.getElementById('summaryDashboardSection');
    const mainCard = document.getElementById('summaryMainTableCard');
    const anchorEl = dashSec || mainCard;
    if (!anchorEl || !anchorEl.parentElement) return;

    let bar = document.getElementById('crsDetailUnitNavBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'crsDetailUnitNavBar';
      bar.className = 'no-print bg-white rounded-2xl border border-slate-200 px-3.5 py-2.5 shadow-xs space-y-2';
      bar.setAttribute('data-crs-detail-ux', '1');
      bar.setAttribute('data-crs-drilldown', '1');
      bar.setAttribute('data-crs-tracker-ui', '1');
      anchorEl.parentElement.insertBefore(bar, anchorEl);
    }

    const targets = getTargetsSafe(formDef.key);
    if (targets.length <= 1) {
      bar.classList.add('hidden');
      return;
    }

    bar.classList.remove('hidden');

    let reportedUnitsCnt = 0;
    const unitBtnsHtml = targets.map(function (uName) {
      const bInfo = getUnitBadgeSummary(formDef, uName);
      if (bInfo.reported) reportedUnitsCnt++;
      const isAct = (eff.mode === 'BUREAU' && eff.bureau === uName);

      const pillCls = isAct
        ? 'bg-white/20 text-white'
        : (bInfo.isNA
          ? 'bg-slate-200 text-slate-600'
          : (bInfo.reported ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-400'));

      return `
        <button type="button" data-active="${isAct ? 'true' : 'false'}"
          onclick="CRSDetailFormsUX.setModeAndBureau('${escJs(uName)}')"
          title="ดูกราฟ การ์ด KPI และกรอกรายละเอียดของ ${escHtml(uName)}"
          class="crs-dt-tab-btn">
          <span>${escHtml(uName)}</span>
          <span class="crs-dt-pill-cnt ${pillCls}">${escHtml(bInfo.text)}</span>
        </button>`;
    }).join('');

    const isOverviewAct = (eff.mode === 'OVERVIEW');
    const unitWord = (targets.length === 10) ? '10 บช.' : (targets.length + ' หน่วย');
    const overviewBtnHtml = `
      <button type="button" data-overview="true" data-active="${isOverviewAct ? 'true' : 'false'}"
        onclick="CRSDetailFormsUX.setModeAndBureau('OVERVIEW')"
        title="แสดงภาพรวมทั้ง ${escHtml(unitWord)} (ตารางสรุปยอด + กราฟรวม)"
        class="crs-dt-tab-btn">
        <span>📊 ภาพรวม ${escHtml(unitWord)}</span>
        <span class="crs-dt-pill-cnt ${isOverviewAct ? 'bg-white/20 text-amber-200' : 'bg-navy-50 text-navy-800'}">${reportedUnitsCnt}/${targets.length}</span>
      </button>`;

    const allListBtnHtml = LEGACY_MULTI_BUREAU_FORMS[formDef.key]
      ? `<button type="button" data-alllist="true" data-active="${eff.mode === 'ALL_LIST' ? 'true' : 'false'}"
           onclick="CRSDetailFormsUX.setModeAndBureau('ALL_LIST')"
           title="เปิดตารางรวมทุก บช. เพื่อค้นหาชื่อสถานีหรือรายชื่อข้ามกองบัญชาการ"
           class="crs-dt-tab-btn">
           <span>🔍 ค้นหารวมทุกหน่วย</span>
         </button>`
      : '';

    let hintHtml = '';
    if (eff.mode === 'OVERVIEW') {
      hintHtml = `<span class="text-[11px] text-slate-500">💡 กดชื่อ <b>บช./หน่วย</b> ด้านบน หรือคลิกแท่งกราฟ เพื่อเปิดกรอกรายละเอียดและกรองราย <b>บก./ภ.จว.</b> ของหน่วยนั้น</span>`;
    } else if (eff.mode === 'BUREAU') {
      hintHtml = `<span class="text-[11px] font-bold text-indigo-700">🔎 กำลังแสดงเฉพาะ <b>${escHtml(eff.bureau)}</b> (การ์ด KPI + กราฟราย บก. + ตารางรายละเอียดซิงก์ตรงกัน)</span>`;
    } else {
      hintHtml = `<span class="text-[11px] font-bold text-indigo-700">🔍 โหมดค้นหารวมทุกกองบัญชาการ (กดปุ่มชื่อ บช. ด้านบนเพื่อสลับกลับมาแก้ไขรายหน่วย)</span>`;
    }

    bar.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-1.5">
          ${overviewBtnHtml}
          ${unitBtnsHtml}
          ${allListBtnHtml}
        </div>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
        ${hintHtml}
        ${eff.mode !== 'OVERVIEW'
          ? `<button type="button" onclick="CRSDetailFormsUX.setModeAndBureau('OVERVIEW')"
               class="text-[11px] font-bold text-navy-700 hover:underline">↩ กลับภาพรวม ${escHtml(unitWord)}</button>`
          : ''}
      </div>
    `;
  }

  /**
   * ในโหมดภาพรวม [📊 ภาพรวม 10 บช.] เพิ่มปุ่มลัด [ ดู/กรอก → ] ข้างชื่อแต่ละหน่วยใน #summaryTableBody
   */
  function decorateOverviewRowsForDetailForm(formDef) {
    const tbody = document.getElementById('summaryTableBody');
    if (!tbody) return;

    Array.from(tbody.children).forEach(function (tr) {
      const unitName = tr.getAttribute('data-crs-unit');
      if (!unitName) return;
      const nameTd = tr.children[1];
      if (!nameTd) return;
      nameTd.querySelectorAll('.crs-detail-jump-pill').forEach(function (n) { n.remove(); });

      const bInfo = getUnitBadgeSummary(formDef, unitName);
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'crs-detail-jump-pill no-print ' +
        (bInfo.isNA
          ? 'bg-slate-200 hover:bg-slate-300 text-slate-700 border border-slate-300'
          : (bInfo.reported
            ? 'bg-emerald-100 hover:bg-emerald-200 text-emerald-800 border border-emerald-300'
            : 'bg-blue-50 hover:bg-blue-100 text-navy-800 border border-blue-200'));
      pill.setAttribute('data-crs-detail-ux', '1');
      pill.setAttribute('data-crs-tracker-ui', '1');
      pill.textContent = bInfo.reported ? ('ดู/แก้ (' + bInfo.text + ') →') : 'เปิดกรอก →';
      pill.title = 'คลิกเพื่อเปิดกรอกรายละเอียดของ ' + unitName;
      pill.onclick = function (evt) {
        evt.stopPropagation();
        setModeAndBureau(unitName, formDef.key);
      };
      nameTd.appendChild(pill);
    });
  }

  // ==========================================================================
  // 5. แถบตัวกรองย่อยระดับ บก./ภ.จว. + ค้นหาชื่อ สน./สภ. ภายใน #summaryExtraPanel
  // ==========================================================================
  function extractRowFilterInfo(tr, stdDivs) {
    if (!tr || tr.tagName !== 'TR') return null;
    const tds = Array.from(tr.children);
    if (!tds.length) return null;

    // ข้ามแถวข้อความว่าง / แถวหัวกลุ่มที่มี colspan ใหญ่
    if (tds.length === 1 && (Number(tds[0].getAttribute('colspan') || 1) > 2)) return null;

    // อ่านข้อความทั้งหมดในแถว (รวมค่าใน input, select, textarea)
    const parts = [];
    const firstColsText = [];
    let hasAnyUserInput = false;

    tds.forEach(function (td, colIdx) {
      const controls = td.querySelectorAll('input, select, textarea');
      if (controls.length > 0) {
        controls.forEach(function (ctrl) {
          const type = String(ctrl.type || '').toLowerCase();
          if (type === 'checkbox' || type === 'radio' || type === 'hidden') return;
          const v = String(ctrl.value || '').trim();
          if (v !== '' && v !== '0') hasAnyUserInput = true;
          if (v) {
            parts.push(v);
            if (colIdx <= 2) firstColsText.push(v);
          }
        });
      } else {
        const txt = String(td.textContent || '').trim();
        if (txt) {
          parts.push(txt);
          if (colIdx <= 2) firstColsText.push(txt);
        }
      }
    });

    // จับคู่ชื่อ บก./ภ.จว. จาก 3 คอลัมน์แรกของแถว
    let matchedDiv = '';
    if (stdDivs && stdDivs.length > 0) {
      for (let t = 0; t < firstColsText.length; t++) {
        const normVal = normDivKey(firstColsText[t]);
        if (!normVal) continue;
        for (let s = 0; s < stdDivs.length; s++) {
          const normStd = normDivKey(stdDivs[s]);
          if (normStd && (normStd === normVal || normStd.indexOf(normVal) !== -1 || normVal.indexOf(normStd) !== -1)) {
            matchedDiv = stdDivs[s];
            break;
          }
        }
        if (matchedDiv) break;
      }
    }

    const fullText = toArabic(parts.join(' ')).toLowerCase();
    // แถวเปล่าที่เพิ่งเพิ่มใหม่ (ยังไม่ได้กรอกชื่อ บก. และยังไม่มีค่า) -> คงแสดงไว้เสมอเพื่อให้พิมพ์ต่อได้
    const isBlankRow = (!matchedDiv && !hasAnyUserInput);

    return {
      tr: tr,
      matchedDiv: matchedDiv,
      fullText: fullText,
      isBlankRow: isBlankRow
    };
  }

  function getFilterableRowsInExtraPanel(panel, stdDivs) {
    const out = [];
    if (!panel) return out;
    const tables = panel.querySelectorAll('table');
    tables.forEach(function (tbl) {
      if (tbl.closest('#crsDetailSubDivBar')) return;
      const tbodies = tbl.querySelectorAll('tbody');
      tbodies.forEach(function (tb) {
        Array.from(tb.children).forEach(function (tr) {
          const info = extractRowFilterInfo(tr, stdDivs);
          if (info) out.push(info);
        });
      });
    });
    return out;
  }

  function renderAndApplySubDivFilter(formDef, eff) {
    const panel = document.getElementById('summaryExtraPanel');
    if (!panel) return;

    const existingBar = document.getElementById('crsDetailSubDivBar');
    const shouldShowSubBar =
      (eff.mode === 'BUREAU' || eff.mode === 'ALL_LIST') &&
      Boolean(SUB_DIV_FILTER_FORMS[formDef.key]);

    if (!shouldShowSubBar) {
      if (existingBar) existingBar.remove();
      // เคลียร์คลาสซ่อนแถวเก่าที่อาจค้างอยู่
      panel.querySelectorAll('.crs-subdiv-hidden').forEach(function (tr) {
        tr.classList.remove('crs-subdiv-hidden');
      });
      return;
    }

    const stdDivs = (eff.mode === 'BUREAU' && eff.bureau) ? getDivisionsList(eff.bureau) : [];
    const rowInfos = getFilterableRowsInExtraPanel(panel, stdDivs);
    const fState = getSubFilterState(formDef.key, eff.mode === 'BUREAU' ? eff.bureau : 'ALL');

    // หาก บก. ที่เคยเลือกไว้ไม่อยู่ใน stdDivs ของ บช. ปัจจุบัน ให้รีเซ็ตเป็นทั้งหมด
    if (fState.div && !stdDivs.includes(fState.div)) {
      fState.div = '';
    }

    // นับจำนวนแถวแยกตามแต่ละ บก./ภ.จว.
    const countsByDiv = {};
    stdDivs.forEach(function (d) { countsByDiv[d] = 0; });
    let totalDataRows = 0;
    rowInfos.forEach(function (info) {
      if (!info.isBlankRow) totalDataRows++;
      if (info.matchedDiv && countsByDiv[info.matchedDiv] !== undefined) {
        countsByDiv[info.matchedDiv]++;
      }
    });

    // ประยุกต์ใช้ตัวกรอง (ซ่อนเฉพาะแถวที่ไม่ตรงเงื่อนไขด้วย CSS class)
    const normQuery = toArabic(String(fState.query || '').trim()).toLowerCase();
    let visibleDataRows = 0;

    rowInfos.forEach(function (info) {
      let show = true;
      if (info.isBlankRow) {
        show = true;
      } else {
        if (fState.div && info.matchedDiv !== fState.div) show = false;
        if (show && normQuery && info.fullText.indexOf(normQuery) === -1) show = false;
      }
      info.tr.classList.toggle('crs-subdiv-hidden', !show);
      if (show && !info.isBlankRow) visibleDataRows++;
    });

    // สร้างหรืออัปเดตแถบตัวกรองย่อยที่ด้านบนสุดของ #summaryExtraPanel
    let bar = document.getElementById('crsDetailSubDivBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'crsDetailSubDivBar';
      bar.className = 'no-print bg-indigo-50/80 rounded-2xl border border-indigo-200 px-3.5 py-2.5 shadow-2xs space-y-2';
      bar.setAttribute('data-crs-detail-ux', '1');
      bar.setAttribute('data-crs-drilldown', '1');
      bar.setAttribute('data-crs-tracker-ui', '1');
      panel.insertBefore(bar, panel.firstChild);
    } else if (bar.parentElement !== panel || panel.firstChild !== bar) {
      panel.insertBefore(bar, panel.firstChild);
    }

    const pillsHtml = stdDivs.length > 0
      ? (`<button type="button" data-active="${!fState.div ? 'true' : 'false'}"
            onclick="CRSDetailFormsUX.setSubDivFilter('')"
            class="crs-subdiv-pill">
            <span>ทั้งหมด</span>
            <span class="px-1.5 py-0.2 rounded-full text-[10px] ${!fState.div ? 'bg-white/25 text-white' : 'bg-slate-100 text-slate-600'}">${totalDataRows}</span>
          </button>` +
        stdDivs.map(function (dName) {
          const cnt = countsByDiv[dName] || 0;
          const act = (fState.div === dName);
          const cntCls = act
            ? 'bg-white/25 text-white'
            : (cnt > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-400');
          return `
            <button type="button" data-active="${act ? 'true' : 'false'}"
              onclick="CRSDetailFormsUX.setSubDivFilter('${escJs(dName)}')"
              class="crs-subdiv-pill">
              <span>${escHtml(dName)}</span>
              <span class="px-1.5 py-0.2 rounded-full text-[10px] ${cntCls}">${cnt}</span>
            </button>`;
        }).join(''))
      : '';

    const hasActiveFilter = Boolean(fState.div || normQuery);
    const scopeTitle = (eff.mode === 'BUREAU' && eff.bureau)
      ? ('🔎 กรองย่อยราย บก./ภ.จว. ในสังกัด ' + eff.bureau)
      : '🔎 ค้นหารายการข้ามทุกกองบัญชาการ';

    const countInfo = hasActiveFilter
      ? `แสดง <b class="text-indigo-800">${visibleDataRows}</b> จาก ${totalDataRows} แถว`
      : `ทั้งหมด <b>${totalDataRows}</b> แถว`;

    // ป้องกันการเขียนทับ input ขณะผู้ใช้กำลังพิมพ์ค้นหาอยู่ในช่อง #crsSubDivSearchInput
    const activeEl = document.activeElement;
    const isTypingInSearch = Boolean(activeEl && activeEl.id === 'crsSubDivSearchInput');

    if (isTypingInSearch) {
      const pillsWrap = document.getElementById('crsSubDivPillsWrap');
      if (pillsWrap && pillsHtml) pillsWrap.innerHTML = pillsHtml;
      const cntEl = document.getElementById('crsSubDivCountLabel');
      if (cntEl) cntEl.innerHTML = countInfo;
      const clrBtn = document.getElementById('crsSubDivClearBtn');
      if (clrBtn) clrBtn.classList.toggle('hidden', !hasActiveFilter);
      return;
    }

    bar.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs font-extrabold text-indigo-950">${escHtml(scopeTitle)}</span>
          <span id="crsSubDivCountLabel" class="px-2 py-0.5 rounded-full bg-white border border-indigo-200 text-[11px] text-slate-600">${countInfo}</span>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <input id="crsSubDivSearchInput" type="text"
            value="${escHtml(fState.query || '')}"
            oninput="CRSDetailFormsUX.setSubDivSearch(this.value)"
            placeholder="🔍 ค้นหาชื่อ สน./สภ., รายชื่อ, เบอร์โทร..."
            class="px-3 py-1.5 rounded-xl border border-indigo-300 bg-white text-xs font-medium text-slate-800 w-56 sm:w-64 outline-none focus:ring-2 focus:ring-indigo-500" />
          <button id="crsSubDivClearBtn" type="button" onclick="CRSDetailFormsUX.clearSubDivFilter()"
            class="${hasActiveFilter ? '' : 'hidden'} px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 transition">
            ✕ ล้างกรอง
          </button>
        </div>
      </div>
      ${pillsHtml ? `<div id="crsSubDivPillsWrap" class="flex flex-wrap items-center gap-1.5 pt-1 border-t border-indigo-200/70">${pillsHtml}</div>` : ''}
    `;
  }

  function setSubDivFilter(divName) {
    const formDef = getActiveFormDefSafe();
    if (!formDef || !isManagedDetailForm(formDef)) return;
    const eff = getEffectiveMode(formDef);
    const fState = getSubFilterState(formDef.key, eff.mode === 'BUREAU' ? eff.bureau : 'ALL');
    fState.div = divName || '';
    renderAndApplySubDivFilter(formDef, eff);
  }

  function setSubDivSearch(queryStr) {
    const formDef = getActiveFormDefSafe();
    if (!formDef || !isManagedDetailForm(formDef)) return;
    const eff = getEffectiveMode(formDef);
    const fState = getSubFilterState(formDef.key, eff.mode === 'BUREAU' ? eff.bureau : 'ALL');
    fState.query = String(queryStr || '');
    renderAndApplySubDivFilter(formDef, eff);
  }

  function clearSubDivFilter() {
    const formDef = getActiveFormDefSafe();
    if (!formDef || !isManagedDetailForm(formDef)) return;
    const eff = getEffectiveMode(formDef);
    const fState = getSubFilterState(formDef.key, eff.mode === 'BUREAU' ? eff.bureau : 'ALL');
    fState.div = '';
    fState.query = '';
    renderAndApplySubDivFilter(formDef, eff);
  }

  // ==========================================================================
  // 6. วงจรหลักอัปเดต UI ของ Layout แบบที่ 1 สำหรับทั้ง 18 ฟอร์ม
  // ==========================================================================
  function cleanupWhenInactive() {
    const navBar = document.getElementById('crsDetailUnitNavBar');
    if (navBar) navBar.classList.add('hidden');

    const mainCard = document.getElementById('summaryMainTableCard');
    if (mainCard) mainCard.classList.remove('crs-detail-focus-hidden');

    const extraPanel = document.getElementById('summaryExtraPanel');
    if (extraPanel) {
      extraPanel.classList.remove('crs-detail-overview-hidden');
      const subBar = document.getElementById('crsDetailSubDivBar');
      if (subBar) subBar.remove();
      extraPanel.querySelectorAll('.crs-subdiv-hidden').forEach(function (tr) {
        tr.classList.remove('crs-subdiv-hidden');
      });
    }
  }

  function renderDetailUx() {
    if (UX.isRendering) return;
    const viewSummary = document.getElementById('view-SUMMARY');
    if (!viewSummary || viewSummary.classList.contains('hidden')) return;

    UX.isRendering = true;
    try {
      injectDetailUxStyles();
      const formDef = getActiveFormDefSafe();
      if (!formDef || !isManagedDetailForm(formDef)) {
        cleanupWhenInactive();
        return;
      }

      const eff = getEffectiveMode(formDef);
      const mainCard = document.getElementById('summaryMainTableCard');
      const extraPanel = document.getElementById('summaryExtraPanel');

      // 1) วาดแถบเลือกหน่วยแบบที่ 1 ([📊 ภาพรวม 10 บช.] อยู่ซ้ายสุด)
      renderDetailUnitNavBar(formDef, eff);

      // 2) จัดการการแสดงผลตารางภาพรวม vs ตารางรายละเอียดตามโหมดแบบที่ 1
      if (eff.mode === 'OVERVIEW') {
        if (mainCard) mainCard.classList.remove('crs-detail-focus-hidden');
        if (extraPanel) extraPanel.classList.add('crs-detail-overview-hidden');
        decorateOverviewRowsForDetailForm(formDef);
        renderAndApplySubDivFilter(formDef, eff);
      } else {
        if (mainCard) mainCard.classList.add('crs-detail-focus-hidden');
        if (extraPanel) extraPanel.classList.remove('crs-detail-overview-hidden');
        renderAndApplySubDivFilter(formDef, eff);
      }
    } catch (err) {
      console.warn('[DetailFormsUX] renderDetailUx warning:', err);
    } finally {
      UX.isRendering = false;
    }
  }

  function scheduleRender(delayMs) {
    clearTimeout(UX.debounceTimer);
    UX.debounceTimer = setTimeout(renderDetailUx, delayMs || 65);
  }

  // ==========================================================================
  // 7. เชื่อม Hook เข้ากับปุ่มสลับ บช. ของฟอร์มเดิม + การคลิกแท่งกราฟใน JS_05
  // ==========================================================================
  function installHooks() {
    // 1) ครอบฟังก์ชัน setSummaryChartDrillBureau ของ JS_05 เพื่อให้คลิกแท่งกราฟ/Dropdown/ปุ่มกลับ ซิงก์กับ JS_12 ทันที
    if (typeof window.setSummaryChartDrillBureau === 'function' && !window.setSummaryChartDrillBureau._crsDetailUxWrapped) {
      const origDrill = window.setSummaryChartDrillBureau;
      const wrappedDrill = function (bureauName, formKeyOpt) {
        const formDef = formKeyOpt
          ? ((typeof getFormSchemaByKey === 'function') ? getFormSchemaByKey(formKeyOpt) : getActiveFormDefSafe())
          : getActiveFormDefSafe();
        if (formDef && isManagedDetailForm(formDef)) {
          const cleanB = (bureauName && bureauName !== 'ALL') ? String(bureauName).trim() : '';
          setModeAndBureau(cleanB || 'OVERVIEW', formDef.key);
          return;
        }
        return origDrill.apply(this, arguments);
      };
      wrappedDrill._crsDetailUxWrapped = true;
      window.setSummaryChartDrillBureau = wrappedDrill;
    }

    // 2) ครอบฟังก์ชันสลับ บช. ภายในของ 4 โมดูลเดิม กรณีผู้ใช้คลิกปุ่ม บช. ภายใน #summaryExtraPanel โดยตรง
    const wrapUnitSwitcher = function (fnName, resolvePair) {
      if (typeof window[fnName] !== 'function' || window[fnName]._crsDetailUxWrapped) return;
      const orig = window[fnName];
      const wrapped = function () {
        const res = orig.apply(this, arguments);
        if (!UX.suppressHook) {
          try {
            const pair = resolvePair.apply(null, arguments);
            if (pair && pair.fk) {
              if (pair.bureau && pair.bureau !== 'ALL') {
                UX.modeByForm[pair.fk] = 'BUREAU';
                UX.focusBureauByForm[pair.fk] = pair.bureau;
                syncChartState(pair.fk, pair.bureau);
              } else if (pair.bureau === 'ALL' && LEGACY_MULTI_BUREAU_FORMS[pair.fk]) {
                UX.modeByForm[pair.fk] = 'ALL_LIST';
                UX.focusBureauByForm[pair.fk] = '';
                syncChartState(pair.fk, '');
              }
              scheduleRender(40);
            }
          } catch (e) {}
        }
        return res;
      };
      wrapped._crsDetailUxWrapped = true;
      window[fnName] = wrapped;
    };

    wrapUnitSwitcher('switchForm12InlineBureau', function (b) { return { fk: 'FORM_1_2', bureau: b }; });
    wrapUnitSwitcher('switchTambonInlineBureau', function (b) { return { fk: 'FORM_TAMBON', bureau: b }; });
    wrapUnitSwitcher('switchWorkgroupInlineBureau', function (b) { return { fk: 'FORM_WORKGROUP', bureau: b }; });
    wrapUnitSwitcher('selectProjectUnit', function (fk, u) { return { fk: fk, bureau: u }; });
  }

  // ==========================================================================
  // 8. ติดตั้ง MutationObserver และเริ่มต้นระบบ (Bootstrap)
  // ==========================================================================
  function initDetailFormsUx() {
    if (UX.initialized) return;
    UX.initialized = true;
    injectDetailUxStyles();
    installHooks();

    const extraPanel = document.getElementById('summaryExtraPanel');
    const tbody = document.getElementById('summaryTableBody');
    const formTabs = document.getElementById('summaryFormTabs');
    const viewSummary = document.getElementById('view-SUMMARY');

    const observer = new MutationObserver(function (mutations) {
      if (UX.isRendering) return;
      let shouldRun = false;
      for (let i = 0; i < mutations.length; i++) {
        const m = mutations[i];
        const target = (m.target && m.target.nodeType === 1) ? m.target : (m.target ? m.target.parentElement : null);
        if (target && target.closest && target.closest('[data-crs-detail-ux="1"], [data-crs-drilldown="1"], [data-crs-tracker-ui="1"]')) {
          continue;
        }
        shouldRun = true;
        break;
      }
      if (shouldRun) scheduleRender(60);
    });

    if (extraPanel) observer.observe(extraPanel, { childList: true, subtree: true });
    if (tbody) observer.observe(tbody, { childList: true });
    if (formTabs) observer.observe(formTabs, { childList: true });
    if (viewSummary) observer.observe(viewSummary, { attributes: true, attributeFilter: ['class'] });

    // อัปเดตตัวนับแถวราย บก. แบบเบาเมื่อผู้ใช้แก้ค่า บก. ในตารางรายละเอียด
    if (extraPanel) {
      extraPanel.addEventListener('change', function (evt) {
        if (!evt.target || (evt.target.closest && evt.target.closest('#crsDetailSubDivBar'))) return;
        clearTimeout(UX.inputRecountTimer);
        UX.inputRecountTimer = setTimeout(function () {
          const formDef = getActiveFormDefSafe();
          if (formDef && isManagedDetailForm(formDef)) {
            renderAndApplySubDivFilter(formDef, getEffectiveMode(formDef));
          }
        }, 180);
      });
    }

    // ติดตั้ง Hook ซ้ำอีกรอบหลังโหลดโมดูลอื่นครบ เผื่อลำดับการโหลดสคริปต์ต่างกัน
    setTimeout(installHooks, 250);
    scheduleRender(260);
  }

  window.CRSDetailFormsUX = {
    refresh: function () { scheduleRender(30); },
    setModeAndBureau: setModeAndBureau,
    setSubDivFilter: setSubDivFilter,
    setSubDivSearch: setSubDivSearch,
    clearSubDivFilter: clearSubDivFilter,
    getCurrentMode: function () {
      const fd = getActiveFormDefSafe();
      return fd ? getEffectiveMode(fd) : { mode: 'OVERVIEW', bureau: '' };
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDetailFormsUx);
  } else {
    initDetailFormsUx();
  }
})();
