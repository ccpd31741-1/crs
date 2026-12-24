/**
 * ==========================================================================
 * ระบบรวบรวมไฟล์และติดตามการรายงาน ชมส. ปีงบประมาณ พ.ศ. 2570
 * ไฟล์ฝั่งหน้าเว็บที่ 6: JS_05_Summary_Dashboard.js (v5 ฉบับเต็ม 100% — Layout แบบที่ 1)
 * หน้าที่:
 *   1. สร้างการ์ดสรุปข้อมูล (KPI 4 ใบ) รองรับครบทั้ง 27 แบบฟอร์ม — เปลี่ยนเป็นยอดเฉพาะ บช. และ บก./ภ.จว. ทันทีเมื่อเลือก บช.
 *   2. สร้างกราฟ Chart.js 2 ชุด ซิงก์กับแถบเลือกหน่วยแบบที่ 1 ([📊 ภาพรวม 10 บช.] [บช.น.] ... [ภ.9]):
 *      - คลิกแท่งกราฟของ บช. หรือเลือกจากแถบหน่วยด้านบน -> สลับทั้ง KPI, กราฟ 2 ใบ และตารางเป็น บก.น.1–9 / ภ.จว. ทันที
 *      - กราฟขวาปรับสัดส่วนองค์ประกอบย่อยเจาะจงเฉพาะ บช. ที่กำลังดูให้อัตโนมัติ
 *   3. สร้างข้อความสรุปรายงานผู้บังคับบัญชาพร้อมคัดลอกส่ง LINE ครบทั้ง 27 ฟอร์ม:
 *      - โหมดภาพรวม: สรุปภาพรวมทั้ง ตร. พร้อม บช. สูงสุดและ บช. ที่รอส่ง
 *      - โหมดเจาะ บช.: สรุปเฉพาะ บช. ที่เลือก พร้อมความคืบหน้า บก. (x/y บก.), บก. สูงสุด และรายชื่อ บก. ที่ยังไม่ส่ง
 *   4. วาดตารางสรุปเสริมเฉพาะแบบฟอร์ม (ฟอร์ม 2, 3, 4, 5, 7) และเรียกแผงกรอกรายละเอียด (1.2, 1-1, 1-2, โครงการฯ)
 * ==========================================================================
 */

// ชุดสีมาตรฐานสำหรับกราฟ Chart.js ทุกแบบฟอร์ม (ใช้ร่วมกับ JS_06_Executive_Board.js)
const SUMMARY_CHART_COLORS = {
  navy: '#1B316B',
  navySoft: 'rgba(27, 49, 107, 0.86)',
  blue: '#2563EB',
  sky: '#0EA5E9',
  emerald: '#10B981',
  amber: '#F59E0B',
  rose: '#E11D48',
  indigo: '#4F46E5',
  purple: '#8B5CF6',
  slate: '#94A3B8',
  multi: [
    '#1B316B', '#2563EB', '#0EA5E9', '#10B981',
    '#F59E0B', '#F97316', '#EF4444', '#8B5CF6',
    '#EC4899', '#14B8A6', '#6366F1', '#64748B'
  ]
};

// เก็บสถานะการเลือกเจาะกราฟราย บช. ของแต่ละแบบฟอร์มในหน้า 5 ('' = ภาพรวม 10 บช.)
const SUMMARY_CHART_DRILL_STATE = {
  byForm: {},
  hooksInstalled: false
};

// ==========================================================================
// 1. ตัวช่วยดึงข้อมูลจากโมดูลฟอร์มชุดเดิมและตัวช่วยจัดรูปแบบอย่างปลอดภัย
// ==========================================================================
function safeGetForm12ActiveRows(bureauName) {
  if (typeof getLiveForm12ActiveRows === 'function') return getLiveForm12ActiveRows(bureauName);
  return (STATE.form12Roster && Array.isArray(STATE.form12Roster[bureauName])) ? STATE.form12Roster[bureauName] : [];
}

function safeGetTambonActiveRows(bureauName) {
  if (typeof getLiveTambonActiveRows === 'function') return getLiveTambonActiveRows(bureauName);
  return (STATE.formTambonList && Array.isArray(STATE.formTambonList[bureauName])) ? STATE.formTambonList[bureauName] : [];
}

function safeGetTambonMetrics(bureauName) {
  if (typeof getTambonBureauMetrics === 'function') return getTambonBureauMetrics(bureauName);
  const list = safeGetTambonActiveRows(bureauName);
  let doneCount = 0, pendingCount = 0, otherStatusCount = 0, totalPoints = 0, totalOfficers = 0;
  const divSet = new Set();
  list.forEach(item => {
    if (String(item.division || '').trim()) divSet.add(String(item.division).trim());
    const st = String(item.orderStatus || '').trim();
    if (st.includes('ดำเนินการแล้ว')) doneCount++;
    else if (st.includes('อยู่ระหว่าง')) pendingCount++;
    else otherStatusCount++;
    totalPoints += Math.max(0, Number(item.areaPoints || 0) || 0);
    totalOfficers += Math.max(0, Number(item.assignedOfficers || 0) || 0);
  });
  return { stationCount: list.length, doneCount, pendingCount, otherStatusCount, totalPoints, totalOfficers, divCount: divSet.size };
}

function safeGetWorkgroupActiveRows(bureauName) {
  if (typeof getLiveWorkgroupActiveRows === 'function') return getLiveWorkgroupActiveRows(bureauName);
  return (STATE.formWorkgroupList && Array.isArray(STATE.formWorkgroupList[bureauName])) ? STATE.formWorkgroupList[bureauName] : [];
}

function safeGetWorkgroupMetrics(bureauName) {
  if (typeof getWorkgroupBureauMetrics === 'function') return getWorkgroupBureauMetrics(bureauName);
  const list = safeGetWorkgroupActiveRows(bureauName);
  let doneCount = 0, pendingCount = 0, otherStatusCount = 0, totalReps = 0;
  const divSet = new Set();
  list.forEach(item => {
    if (String(item.division || '').trim()) divSet.add(String(item.division).trim());
    const st = String(item.orderStatus || '').trim();
    if (st.includes('ดำเนินการแล้ว')) doneCount++;
    else if (st.includes('อยู่ระหว่าง')) pendingCount++;
    else otherStatusCount++;
    totalReps += Math.max(0, Number(item.repCount || 0) || 0);
  });
  return { stationCount: list.length, doneCount, pendingCount, otherStatusCount, totalReps, divCount: divSet.size };
}

function fmtBaht(val) {
  return (Number(val || 0) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function getUnitColVal(unitName, colKey) {
  const d = (STATE.summaryDraft && STATE.summaryDraft[unitName]) ? STATE.summaryDraft[unitName] : {};
  if (d._isNA) return 0;
  return Number(d[colKey] || 0) || 0;
}

function getDivisionsListForChart(bureauName) {
  if (!bureauName) return [];
  if (STATE.bureauDivisions && Array.isArray(STATE.bureauDivisions[bureauName]) && STATE.bureauDivisions[bureauName].length) {
    return STATE.bureauDivisions[bureauName].slice();
  }
  if (typeof DEFAULT_BUREAU_DIVISIONS !== 'undefined' && Array.isArray(DEFAULT_BUREAU_DIVISIONS[bureauName])) {
    return DEFAULT_BUREAU_DIVISIONS[bureauName].slice();
  }
  return [];
}

function normChartDivKey(str) {
  const s = (typeof normalizeThaiDigitsJS === 'function') ? normalizeThaiDigitsJS(String(str || '')) : String(str || '');
  return s
    .replace(/กองบังคับการตำรวจนครบาล|ตำรวจภูธรจังหวัด|จังหวัด|จ\.|ภ\.จว\.|บก\.น\./g, m => (/บก\.น\.|นครบาล/.test(m) ? 'bkn' : ''))
    .replace(/\s+/g, '')
    .replace(/[.\-–—_()]/g, '')
    .toLowerCase();
}

function matchDivisionLabelToStd(rawDivName, stdDivs) {
  const clean = String(rawDivName || '').trim();
  if (!clean) return '(ไม่ระบุ บก.)';
  const normIn = normChartDivKey(clean);
  for (let i = 0; i < stdDivs.length; i++) {
    const std = stdDivs[i];
    const normStd = normChartDivKey(std);
    if (normStd && (normStd === normIn || normStd.includes(normIn) || normIn.includes(normStd))) {
      return std;
    }
  }
  return clean;
}

// ==========================================================================
// 1B. ระบบควบคุมการเจาะกราฟราย บก./ภ.จว. ในหน้า 5 (Summary Chart Drill-Down)
// ==========================================================================

/**
 * ตรวจสอบว่าแบบฟอร์มนี้รองรับการเลือกเจาะกราฟราย บช. หรือไม่
 */
function canSummaryChartDrillDown(formDef) {
  if (!formDef) return false;
  const targets = getTargetUnitsForFormJS(formDef.key);
  if (targets.length <= 1) return false;
  return targets.some(u => getDivisionsListForChart(u).length > 1);
}

/**
 * คืนชื่อ บช. ที่กราฟหน้า 5 กำลังเจาะดูอยู่ในปัจจุบัน ('' = แสดงภาพรวม 10 บช.)
 */
function getSummaryChartDrillBureau(formDef) {
  if (!formDef || !canSummaryChartDrillDown(formDef)) return '';
  const fk = formDef.key;
  const targets = getTargetUnitsForFormJS(fk);

  // 1) เช็กสถานะจากแถบเลือกหน่วยแบบที่ 1 (JS_10_Bureau_Drilldown) สำหรับฟอร์มกลุ่มที่ 1
  if (window.CRSBureauDrilldown && typeof window.CRSBureauDrilldown.isEditableDivForm === 'function' && window.CRSBureauDrilldown.isEditableDivForm(fk)) {
    const ddBureau = window.CRSBureauDrilldown.getActiveFocusBureau
      ? window.CRSBureauDrilldown.getActiveFocusBureau(fk)
      : window.CRSBureauDrilldown.getActiveChartDrillBureau(fk);
    SUMMARY_CHART_DRILL_STATE.byForm[fk] = (ddBureau && targets.includes(ddBureau)) ? ddBureau : '';
    return SUMMARY_CHART_DRILL_STATE.byForm[fk];
  }

  // 2) เช็กสถานะที่บันทึกไว้ใน SUMMARY_CHART_DRILL_STATE (สำหรับ 1.2, 1-1, 1-2 และฟอร์มโครงการฯ)
  if (Object.prototype.hasOwnProperty.call(SUMMARY_CHART_DRILL_STATE.byForm, fk)) {
    const picked = SUMMARY_CHART_DRILL_STATE.byForm[fk];
    return (picked && targets.includes(picked)) ? picked : '';
  }

  return '';
}

/**
 * ตั้งค่า บช. ที่ให้หน้า 5 เจาะดูราย บก./ภ.จว. (ส่ง '' เพื่อกลับไปภาพรวม 10 บช.)
 * ซิงก์ครบทั้งแถบเลือกหน่วย, การ์ด KPI 4 ใบ, กราฟ 2 ใบ และตารางกรอกด้านล่าง
 */
function setSummaryChartDrillBureau(bureauName, formKeyOpt) {
  const formDef = formKeyOpt ? getFormSchemaByKey(formKeyOpt) : getActiveSummaryFormDef();
  if (!formDef) return;
  const fk = formDef.key;
  const cleanB = (bureauName && bureauName !== 'ALL') ? String(bureauName).trim() : '';

  SUMMARY_CHART_DRILL_STATE.byForm[fk] = cleanB;

  // 1) ฟอร์มกลุ่มที่ 1: สลับแถบเลือกหน่วย + ตารางราย บก. ผ่าน JS_10_Bureau_Drilldown (ซึ่งจะรีเฟรช KPI + กราฟให้ครบ)
  if (window.CRSBureauDrilldown && typeof window.CRSBureauDrilldown.isEditableDivForm === 'function' && window.CRSBureauDrilldown.isEditableDivForm(fk)) {
    window.CRSBureauDrilldown.setFocusBureau(cleanB, fk, false);
    return;
  }

  // 2) ฟอร์มรายสถานี / บัญชีรายชื่อเดิม: สลับแท็บ บช. ของตารางด้านล่างให้ตรงกับกราฟทันที
  if (fk === 'FORM_1_2' && typeof switchForm12InlineBureau === 'function') {
    switchForm12InlineBureau(cleanB || 'ALL');
    return;
  }
  if (fk === 'FORM_TAMBON' && typeof switchTambonInlineBureau === 'function') {
    switchTambonInlineBureau(cleanB || 'ALL');
    return;
  }
  if (fk === 'FORM_WORKGROUP' && typeof switchWorkgroupInlineBureau === 'function') {
    switchWorkgroupInlineBureau(cleanB || 'ALL');
    return;
  }

  // 3) ฟอร์มโครงการฯ: โหลดแคชรายละเอียดและสลับหน่วยที่เลือกใน JS_Project_Forms
  if (typeof isProjectDetailFormDef === 'function' && isProjectDetailFormDef(formDef)) {
    if (cleanB && typeof selectProjectUnit === 'function') {
      selectProjectUnit(fk, cleanB);
      return;
    }
    if (cleanB && typeof fetchProjectDetailsSlot === 'function') {
      const pk = (formDef.periodMode === 'SEMI_ANNUAL') ? (STATE.summarySemiPeriod === '12M' ? '12M' : '6M') : 'INIT';
      const slotKey = `${fk}__${pk}`;
      if (!STATE.projectDetailsCache || !STATE.projectDetailsCache[slotKey]) {
        fetchProjectDetailsSlot(fk, pk, () => {
          if (STATE.activeTab === 'SUMMARY' && STATE.summaryFormKey === fk) {
            renderSummaryKpiCards();
            renderSummaryCharts();
          }
        });
      }
    }
  }

  renderSummaryKpiCards();
  renderSummaryCharts();
}

/**
 * ผูกเหตุการณ์เข้ากับปุ่มสลับ บช. ในฟอร์มรายสถานีและเอกสารโครงการฯ
 * เพื่อให้ทุกครั้งที่ผู้ใช้กดเลือก บช. เช่น "บช.น." ทั้งการ์ด KPI และกราฟจะเจาะลง บก.น.1–9 ทันที
 */
function installSummaryChartBureauTabHooks() {
  if (SUMMARY_CHART_DRILL_STATE.hooksInstalled) return;
  SUMMARY_CHART_DRILL_STATE.hooksInstalled = true;

  const wrapFn = (fnName, getFkAndBureau) => {
    if (typeof window[fnName] !== 'function' || window[fnName]._crsChartDrillWrapped) return;
    const orig = window[fnName];
    const wrapped = function () {
      try {
        const resPair = getFkAndBureau.apply(null, arguments);
        if (resPair && resPair.fk) {
          SUMMARY_CHART_DRILL_STATE.byForm[resPair.fk] = (resPair.bureau && resPair.bureau !== 'ALL') ? resPair.bureau : '';
        }
      } catch (e) {}
      const out = orig.apply(this, arguments);
      setTimeout(() => {
        if (STATE.activeTab === 'SUMMARY') {
          renderSummaryKpiCards();
          renderSummaryCharts();
        }
      }, 20);
      return out;
    };
    wrapped._crsChartDrillWrapped = true;
    window[fnName] = wrapped;
  };

  wrapFn('switchForm12InlineBureau', (b) => ({ fk: 'FORM_1_2', bureau: b }));
  wrapFn('switchTambonInlineBureau', (b) => ({ fk: 'FORM_TAMBON', bureau: b }));
  wrapFn('switchWorkgroupInlineBureau', (b) => ({ fk: 'FORM_WORKGROUP', bureau: b }));
  wrapFn('selectProjectUnit', (fk, u) => ({ fk: fk, bureau: u }));
}

/**
 * แสดง/อัปเดตตัวเลือก "ภาพรวม 10 บช. / เจาะราย บช." และปุ่ม "↩ กลับภาพรวม 10 บช." บนหัวการ์ดกราฟซ้าย
 */
function renderSummaryChartDrillHeaderUI(formDef, drillBureau) {
  const badgeEl = document.getElementById('chartPrimaryBadge');
  if (!badgeEl || !badgeEl.parentElement) return;

  let ctrlWrap = document.getElementById('summaryChartDrillControls');
  if (!ctrlWrap) {
    ctrlWrap = document.createElement('div');
    ctrlWrap.id = 'summaryChartDrillControls';
    ctrlWrap.className = 'no-print flex flex-wrap items-center gap-1.5 shrink-0';
    badgeEl.parentElement.insertBefore(ctrlWrap, badgeEl);
  }

  if (!canSummaryChartDrillDown(formDef)) {
    ctrlWrap.classList.add('hidden');
    ctrlWrap.innerHTML = '';
    badgeEl.classList.remove('hidden');
    return;
  }

  const targets = getTargetUnitsForFormJS(formDef.key).filter(u => getDivisionsListForChart(u).length > 1 || formDef.detailMode === 'FIXED_DOC10' || formDef.detailMode === 'FIXED_ROWS');
  ctrlWrap.classList.remove('hidden');
  badgeEl.classList.add('hidden');

  const optsHtml =
    `<option value="">ภาพรวมทุกหน่วย (${targets.length})</option>` +
    targets.map(u => `<option value="${escapeHtml(u)}" ${drillBureau === u ? 'selected' : ''}>เจาะลึก ${escapeHtml(u)}</option>`).join('');

  const backBtnHtml = drillBureau
    ? `<button type="button" onclick="setSummaryChartDrillBureau('')"
         title="กลับไปดูกราฟเปรียบเทียบทั้ง ${targets.length} หน่วย"
         class="px-2 py-1 rounded-lg text-[11px] font-bold bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 transition whitespace-nowrap">
         ↩ กลับภาพรวม
       </button>`
    : '';

  ctrlWrap.innerHTML = `
    ${backBtnHtml}
    <select onchange="setSummaryChartDrillBureau(this.value)"
      title="เลือกกองบัญชาการเพื่อเจาะดูกราฟระดับ บก./ภ.จว. ในสังกัด"
      class="px-2 py-1 rounded-lg text-[11px] font-bold border border-navy-200 bg-navy-50 text-navy-900 outline-none cursor-pointer focus:ring-2 focus:ring-navy-600">
      ${optsHtml}
    </select>
  `;
}

// ==========================================================================
// 2. การ์ดสรุปข้อมูล (KPI Cards 4 ใบ) ครบทั้ง 27 แบบฟอร์ม (ซิงก์ตาม บช. ที่เลือก 100%)
// ==========================================================================

/**
 * รวบรวมสถิติระดับ บก./ภ.จว. และยอดรวมเฉพาะ บช. ที่กำลังเลือกอยู่
 * ใช้ร่วมกันทั้งการ์ด KPI 4 ใบ, ตารางสรุปเสริม (ฟอร์ม 2/3/4/5/7) และปุ่มคัดลอกส่ง LINE
 */
function buildFocusedBureauStatsContext(formDef, bureauName) {
  const fk = formDef.key;
  const pk = (formDef.periodMode === 'SEMI_ANNUAL') ? (STATE.summarySemiPeriod === '12M' ? '12M' : '6M') : 'INIT';
  const primaryKey = formDef.primaryMetricKey || 'total';
  const stdDivs = getDivisionsListForChart(bureauName);
  const bDraft = (STATE.summaryDraft && STATE.summaryDraft[bureauName]) ? STATE.summaryDraft[bureauName] : {};
  const isNA = Boolean(bDraft._isNA);
  const isZero = Boolean(bDraft._zeroReport);

  // ค่าตัวเลขของคอลัมน์ใน บช. นี้ (รองรับทั้ง computed และค่าปกติ)
  const getBureauCol = (colKey) => {
    if (isNA) return 0;
    const colDef = (formDef.columns || []).find(c => c.key === colKey);
    if (colDef && colDef.type === 'computed' && typeof computeSummaryColumnValue === 'function') {
      return Number(computeSummaryColumnValue(bDraft, colDef) || 0) || 0;
    }
    return Number(bDraft[colKey] || 0) || 0;
  };

  let divRows = [];
  let hasDivData = false;
  let filledDivs = 0;
  let totalDivs = stdDivs.length;
  let sentDivNames = [];
  let pendingDivNames = [];
  let rankedDivs = [];

  // กลุ่ม A: ฟอร์มงานประจำ 6 ฟอร์ม + 4-1, 9-1, OTHER (จาก 00_Division_Summary / JS_10)
  if (window.CRSBureauDrilldown && window.CRSBureauDrilldown.isEditableDivForm(fk)) {
    const info = window.CRSBureauDrilldown.getLiveDivisionRows(fk, bureauName, pk);
    const rows = (info.rows && info.rows.length)
      ? info.rows
      : stdDivs.map(dn => ({ divisionName: dn, data: {}, hasData: false, isZeroReport: false }));
    divRows = rows;
    hasDivData = Boolean(info.hasDivData);
    totalDivs = rows.length;
    rows.forEach(r => {
      const nm = String(r.divisionName || '').trim();
      if (!nm) return;
      const pv = Number((r.data && r.data[primaryKey]) || 0) || 0;
      if (r.hasData) {
        filledDivs++;
        sentDivNames.push(nm);
      } else {
        pendingDivNames.push(nm);
      }
      rankedDivs.push({ div: nm, val: pv });
    });
  } else if (fk === 'FORM_1_2') {
    const list = safeGetForm12ActiveRows(bureauName);
    const cntMap = {};
    stdDivs.forEach(d => { cntMap[d] = 0; });
    list.forEach(r => {
      const lbl = matchDivisionLabelToStd(r.division, stdDivs);
      cntMap[lbl] = (cntMap[lbl] || 0) + 1;
    });
    hasDivData = list.length > 0;
    Object.keys(cntMap).forEach(d => {
      if (cntMap[d] > 0) { filledDivs++; sentDivNames.push(d); }
      else pendingDivNames.push(d);
      rankedDivs.push({ div: d, val: cntMap[d] });
    });
    totalDivs = Object.keys(cntMap).length;
  } else if (fk === 'FORM_TAMBON' || fk === 'FORM_WORKGROUP') {
    const list = (fk === 'FORM_TAMBON') ? safeGetTambonActiveRows(bureauName) : safeGetWorkgroupActiveRows(bureauName);
    const cntMap = {};
    stdDivs.forEach(d => { cntMap[d] = 0; });
    list.forEach(r => {
      const lbl = matchDivisionLabelToStd(r.division, stdDivs);
      cntMap[lbl] = (cntMap[lbl] || 0) + 1;
    });
    hasDivData = list.length > 0;
    Object.keys(cntMap).forEach(d => {
      if (cntMap[d] > 0) { filledDivs++; sentDivNames.push(d); }
      else pendingDivNames.push(d);
      rankedDivs.push({ div: d, val: cntMap[d] });
    });
    totalDivs = Object.keys(cntMap).length;
  } else if (typeof isProjectDetailFormDef === 'function' && isProjectDetailFormDef(formDef)) {
    const pInfo = getLiveProjectPayloadForBureau(formDef, bureauName);
    const p = pInfo.payload || {};
    const rows = Array.isArray(p.rows) ? p.rows : (Array.isArray(p.primaryRows) ? p.primaryRows : []);
    if (rows.length > 0 && formDef.detailMode !== 'FIXED_DOC10' && formDef.detailMode !== 'FIXED_ROWS') {
      const cntMap = {};
      stdDivs.forEach(d => { cntMap[d] = 0; });
      const seenDiv = {};
      rows.forEach(r => {
        const rawDiv = r.division || r.unitName || r.agency || '';
        if (!rawDiv) return;
        const lbl = matchDivisionLabelToStd(rawDiv, stdDivs);
        seenDiv[lbl] = true;
        let val = 1;
        if (fk === 'DOC_4_2') val = Number(r.volunteerCount || 0);
        else if (fk === 'DOC_5') val = ['adminInfo', 'localLeaderInfo', 'landmarkInfo', 'otherInfo', 'meetingStatus'].filter(k => String(r[k] || '').trim() === 'มี').length;
        else if (fk === 'DOC_7') val = Number(r.reportedStations || 0);
        else if (fk === 'DOC_9_2') val = Number(r.trainedCount || 0);
        else if (fk === 'DOC_9_3') val = Number(r.passed || 0);
        else if (fk === 'DOC_11_1') val = Number(r.retiredCount || 0);
        else if (fk === 'DOC_11_2') val = Number(r.serviceTimes || 0) + Number(r.tipOffTimes || 0) + Number(r.coordTimes || 0) + Number(r.otherTimes || 0);
        else if (fk === 'DOC_12_1' || fk === 'DOC_12_2' || fk === 'DOC_12_3') val = Number(r.budgetReceived || 0);
        cntMap[lbl] = (cntMap[lbl] || 0) + (Number(val) || 0);
      });
      hasDivData = Object.keys(seenDiv).length > 0;
      Object.keys(cntMap).forEach(d => {
        if (seenDiv[d]) { filledDivs++; sentDivNames.push(d); }
        else pendingDivNames.push(d);
        rankedDivs.push({ div: d, val: cntMap[d] });
      });
      totalDivs = Object.keys(cntMap).length;
    }
  }

  rankedDivs.sort((a, b) => b.val - a.val);
  const topDiv = (rankedDivs[0] && rankedDivs[0].val > 0) ? rankedDivs[0] : null;

  // คำนวณยอดคอลัมน์เฉพาะ บช. (ถ้ามีข้อมูลราย บก. จาก JS_10 ให้รวมสดจาก divRows เพื่อให้ขยับเรียลไทม์)
  const getVal = (colKey) => {
    if (divRows.length > 0 && hasDivData) {
      return divRows.reduce((s, r) => s + (Number((r.data && r.data[colKey]) || 0) || 0), 0);
    }
    return getBureauCol(colKey);
  };

  const primaryVal = (fk === 'FORM_1_2')
    ? safeGetForm12ActiveRows(bureauName).length
    : ((fk === 'FORM_TAMBON')
      ? safeGetTambonMetrics(bureauName).stationCount
      : ((fk === 'FORM_WORKGROUP')
        ? safeGetWorkgroupMetrics(bureauName).stationCount
        : getVal(primaryKey)));

  return {
    bureauName,
    pk,
    isNA,
    isZero,
    bDraft,
    divRows,
    hasDivData,
    filledDivs,
    totalDivs,
    sentDivNames,
    pendingDivNames,
    rankedDivs,
    topDiv,
    primaryVal,
    getVal
  };
}

/**
 * สร้างการ์ด KPI 4 ใบสำหรับโหมดเจาะเฉพาะ 1 กองบัญชาการ (เช่น บช.น. -> บก.น.1–9)
 */
function buildFocusedBureauKpiCards(formDef, bureauName) {
  const fk = formDef.key;
  const unitStr = formDef.unit || 'รายการ';
  const isMoney = (unitStr === 'บาท');
  const st = buildFocusedBureauStatsContext(formDef, bureauName);
  const g = st.getVal;
  const divProgSub = st.totalDivs > 0
    ? (st.hasDivData ? `ส่งแล้ว ${st.filledDivs}/${st.totalDivs} บก./ภ.จว.` : (st.isNA ? 'สถานะหน่วย: N/A' : `โหมดยอดรวม บช. (ยังไม่แยก ${st.totalDivs} บก.)`))
    : `เฉพาะหน่วย ${bureauName}`;
  const topDivCard = {
    label: `บก./ภ.จว. สูงสุดใน ${bureauName}`,
    value: st.topDiv ? st.topDiv.div : '-',
    sub: st.topDiv
      ? `${isMoney ? fmtBaht(st.topDiv.val) : st.topDiv.val.toLocaleString()} ${unitStr}`
      : (st.hasDivData ? 'ทุก บก. เป็น 0' : 'กรอกราย บก. เพื่อจัดอันดับ'),
    accent: 'bg-amber-400',
    valCls: 'text-amber-700'
  };

  if (fk === 'FORM_1_1') {
    const prevT = g('prevCount'), incT = g('increased'), dutyT = g('dutyTotal');
    const growthPct = prevT > 0 ? ((incT / prevT) * 100).toFixed(1) : '0.0';
    const duties = [
      { label: 'สายตรวจ', val: g('dutyPatrol') },
      { label: 'จราจร', val: g('dutyTraffic') },
      { label: 'ชมส.', val: g('dutyCommunity') },
      { label: 'ผู้ช่วย พงส.', val: g('dutyInvestigator') },
      { label: 'ธุรการ', val: g('dutyAdmin') },
      { label: 'อื่น ๆ', val: g('dutyOther') }
    ].sort((a, b) => b.val - a.val);
    const topDuty = (duties[0] && duties[0].val > 0) ? duties[0] : null;
    return [
      { label: `[${bureauName}] ตร.เกษียณจิตอาสา (ใหม่)`, value: `${st.primaryVal.toLocaleString()} คน`, sub: `ยอดเดิม ${prevT.toLocaleString()} คน • ${divProgSub}`, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: `[${bureauName}] จำนวนที่เพิ่มขึ้น`, value: `${incT > 0 ? '+' : ''}${incT.toLocaleString()} คน`, sub: `เทียบยอดเดิม ${growthPct}%`, accent: incT >= 0 ? 'bg-emerald-500' : 'bg-rose-500', valCls: incT >= 0 ? 'text-emerald-700' : 'text-rose-700' },
      { label: `[${bureauName}] รวม 6 หน้าที่`, value: `${dutyT.toLocaleString()} หน้าที่`, sub: topDuty ? `มากสุด: ${topDuty.label} (${topDuty.val.toLocaleString()})` : 'ยังไม่ระบุรายหน้าที่', accent: 'bg-indigo-500', valCls: 'text-indigo-700' },
      topDivCard
    ];
  }

  if (fk === 'FORM_1_2') {
    const list = safeGetForm12ActiveRows(bureauName);
    const stSet = new Set();
    let withPhone = 0;
    list.forEach(x => {
      if (String(x.station || '').trim()) stSet.add(String(x.station).trim());
      if (String(x.phone || '').trim()) withPhone++;
    });
    const phonePct = list.length > 0 ? ((withPhone / list.length) * 100).toFixed(1) : '0.0';
    return [
      { label: `[${bureauName}] รวมรายชื่อ ตร.เกษียณฯ`, value: `${list.length.toLocaleString()} คน`, sub: divProgSub, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: `[${bureauName}] ครอบคลุม บก. / สน.-สภ.`, value: `${st.filledDivs} / ${st.totalDivs} บก.`, sub: `ระบุ สน./สภ. แล้ว ${stSet.size.toLocaleString()} แห่ง`, accent: 'bg-emerald-500', valCls: 'text-emerald-700' },
      { label: `[${bureauName}] มีเบอร์โทรติดต่อได้`, value: `${withPhone.toLocaleString()} ราย`, sub: `คิดเป็นร้อยละ ${phonePct}%`, accent: 'bg-indigo-500', valCls: 'text-indigo-700' },
      topDivCard
    ];
  }

  if (fk === 'FORM_2' || fk === 'FORM_3') {
    const resT = g('resolved');
    const pct = st.primaryVal > 0 ? ((resT / st.primaryVal) * 100).toFixed(1) : '0.0';
    const pend = Math.max(0, st.primaryVal - resT);
    return [
      { label: `[${bureauName}] ${fk === 'FORM_3' ? 'รับแจ้ง 4 ด้านรวม' : 'ความต้องการ ปชช. 12 ข้อ'}`, value: `${st.primaryVal.toLocaleString()} เรื่อง`, sub: divProgSub, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: `[${bureauName}] ดำเนินการแก้ไขแล้ว`, value: `${resT.toLocaleString()} เรื่อง`, sub: `คิดเป็นร้อยละ ${pct}% ของรับแจ้ง`, accent: 'bg-emerald-500', valCls: 'text-emerald-700' },
      { label: `[${bureauName}] อยู่ระหว่างดำเนินการ`, value: `${pend.toLocaleString()} เรื่อง`, sub: st.pendingDivNames.length ? `รอส่ง ${st.pendingDivNames.length} บก.` : 'ส่งครบทุก บก. แล้ว', accent: 'bg-rose-500', valCls: 'text-rose-700' },
      topDivCard
    ];
  }

  if (fk === 'FORM_4') {
    const med = g('medicine'), drg = g('drugs'), alc = g('alcohol'), psy = g('psychiatric');
    return [
      { label: `[${bureauName}] คนคลุ้มคลั่งรวม`, value: `${st.primaryVal.toLocaleString()} คน`, sub: divProgSub, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: `[${bureauName}] สารเสพติด / การใช้ยา`, value: `${drg.toLocaleString()} / ${med.toLocaleString()}`, sub: `สารเสพติด ${drg.toLocaleString()} • ใช้ยา ${med.toLocaleString()} คน`, accent: 'bg-rose-500', valCls: 'text-rose-700' },
      { label: `[${bureauName}] ดื่มสุรา / จิตเวช`, value: `${alc.toLocaleString()} / ${psy.toLocaleString()}`, sub: `ดื่มสุรา ${alc.toLocaleString()} • จิตเวช ${psy.toLocaleString()} คน`, accent: 'bg-indigo-500', valCls: 'text-indigo-700' },
      topDivCard
    ];
  }

  if (fk === 'FORM_7') {
    const pT = g('psychTreated'), pU = g('psychUntreated'), dT = g('drugTreated'), dU = g('drugUntreated');
    const pSum = pT + pU, dSum = dT + dU, untSum = pU + dU;
    const untPct = st.primaryVal > 0 ? ((untSum / st.primaryVal) * 100).toFixed(1) : '0.0';
    return [
      { label: `[${bureauName}] ขึ้นทะเบียนคลุ้มคลั่งรวม`, value: `${st.primaryVal.toLocaleString()} คน`, sub: divProgSub, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: `[${bureauName}] จิตเวช (รักษา / ไม่รักษา)`, value: `${pSum.toLocaleString()} คน`, sub: `รักษา ${pT.toLocaleString()} • ไม่รักษา ${pU.toLocaleString()}`, accent: 'bg-indigo-500', valCls: 'text-indigo-700' },
      { label: `[${bureauName}] ยาเสพติด (บำบัด / ไม่บำบัด)`, value: `${dSum.toLocaleString()} คน`, sub: `บำบัด ${dT.toLocaleString()} • ไม่บำบัด ${dU.toLocaleString()}`, accent: 'bg-sky-500', valCls: 'text-sky-700' },
      { label: `[${bureauName}] กลุ่มยังไม่รักษา/บำบัด`, value: `${untSum.toLocaleString()} คน (${untPct}%)`, sub: st.topDiv ? `บก. สูงสุด: ${st.topDiv.div} (${st.topDiv.val.toLocaleString()} คน)` : divProgSub, accent: 'bg-rose-500', valCls: 'text-rose-700' }
    ];
  }

  if (fk === 'FORM_5') {
    const chs = [
      { label: 'Facebook', val: g('fb') },
      { label: 'Instagram', val: g('ig') },
      { label: 'TikTok', val: g('tiktok') },
      { label: 'LINE official', val: g('lineOfficial') },
      { label: 'อื่น ๆ', val: g('other') }
    ].sort((a, b) => b.val - a.val);
    const topCh = (chs[0] && chs[0].val > 0) ? chs[0] : null;
    const topDivName = (st.topDiv && st.topDiv.div) || String(st.bDraft.topDivision || '').trim() || '-';
    return [
      { label: `[${bureauName}] รวม Content ทั้งสิ้น`, value: `${st.primaryVal.toLocaleString()} โพสต์`, sub: divProgSub, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: `[${bureauName}] ช่องทาง Social สูงสุด`, value: topCh ? topCh.label : '-', sub: topCh ? `${topCh.val.toLocaleString()} โพสต์` : 'ยังไม่มีข้อมูล', accent: 'bg-indigo-500', valCls: 'text-indigo-700' },
      { label: `[${bureauName}] บก. ที่ส่งรายงานแล้ว`, value: `${st.filledDivs} / ${st.totalDivs} บก.`, sub: st.pendingDivNames.length ? `รอส่ง ${st.pendingDivNames.length} บก.` : 'ครบทุก บก. แล้ว ✓', accent: 'bg-emerald-500', valCls: 'text-emerald-700' },
      { label: `[${bureauName}] หน่วยโพสต์สูงสุด`, value: topDivName, sub: st.topDiv ? `${st.topDiv.val.toLocaleString()} โพสต์` : 'คำนวณอัตโนมัติจากราย บก.', accent: 'bg-amber-400', valCls: 'text-amber-700' }
    ];
  }

  if (fk === 'FORM_TAMBON' || fk === 'FORM_WORKGROUP') {
    const isT = (fk === 'FORM_TAMBON');
    const m = isT ? safeGetTambonMetrics(bureauName) : safeGetWorkgroupMetrics(bureauName);
    const pct = m.stationCount > 0 ? ((m.doneCount / m.stationCount) * 100).toFixed(1) : '0.0';
    return [
      { label: `[${bureauName}] สถานีที่รายงาน`, value: `${m.stationCount.toLocaleString()} สถานี`, sub: divProgSub, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: `[${bureauName}] ออกคำสั่งแล้ว`, value: `${m.doneCount.toLocaleString()} สถานี (${pct}%)`, sub: `อยู่ระหว่างดำเนินการ ${m.pendingCount.toLocaleString()} สถานี`, accent: 'bg-emerald-500', valCls: 'text-emerald-700' },
      isT
        ? { label: `[${bureauName}] พื้นที่ / ผู้รับผิดชอบ`, value: `${m.totalPoints.toLocaleString()} จุด / ${m.totalOfficers.toLocaleString()} นาย`, sub: 'รวมทุกสถานีในสังกัด', accent: 'bg-indigo-500', valCls: 'text-indigo-700' }
        : { label: `[${bureauName}] ผู้แทนสายงานต่าง ๆ`, value: `${m.totalReps.toLocaleString()} นาย`, sub: m.stationCount > 0 ? `เฉลี่ย ${(m.totalReps / m.stationCount).toFixed(1)} นาย/สถานี` : '-', accent: 'bg-indigo-500', valCls: 'text-indigo-700' },
      topDivCard
    ];
  }

  // ฟอร์มโครงการฯ และฟอร์มทั่วไป (DOC_4_1, DOC_4_2, DOC_5, DOC_7, DOC_9_1–9_3, DOC_10, DOC_11_1–11_2, DOC_12_1–12_3, DOC_13, DOC_18_5, OTHER)
  const subCols = (formDef.columns || []).filter(c => isNumericSummaryCol(c.type) && c.key !== formDef.primaryMetricKey);
  const sub1 = subCols[0];
  const sub2 = subCols[1];
  const fmtCol = (c) => {
    const v = g(c.key);
    return (c.type === 'decimal' || c.key.includes('budget')) ? `${fmtBaht(v)} บ.` : v.toLocaleString();
  };

  return [
    { label: `[${bureauName}] ${formDef.short}`, value: `${isMoney ? fmtBaht(st.primaryVal) : st.primaryVal.toLocaleString()} ${unitStr}`, sub: divProgSub, accent: 'bg-navy-700', valCls: 'text-navy-900' },
    sub1
      ? { label: `[${bureauName}] ${sub1.label}`, value: fmtCol(sub1), sub: sub2 ? `${sub2.label}: ${fmtCol(sub2)}` : `เฉพาะสังกัด ${bureauName}`, accent: 'bg-emerald-500', valCls: 'text-emerald-700' }
      : { label: `[${bureauName}] สถานะรายงาน`, value: st.isNA ? 'N/A' : (st.primaryVal > 0 || st.hasDivData ? 'รายงานแล้ว' : 'ยังไม่บันทึก'), sub: divProgSub, accent: 'bg-emerald-500', valCls: 'text-emerald-700' },
    { label: `[${bureauName}] ความคืบหน้าราย บก.`, value: st.totalDivs > 0 ? `${st.filledDivs} / ${st.totalDivs} บก.` : (st.isNA ? 'N/A' : 'หน่วยเดียว'), sub: st.pendingDivNames.length > 0 ? `รอส่ง ${st.pendingDivNames.length} บก.` : 'ครบถ้วน/พร้อมใช้งาน', accent: 'bg-indigo-500', valCls: 'text-indigo-700' },
    topDivCard
  ];
}

function renderSummaryKpiCards() {
  const container = document.getElementById('summaryKpiCards');
  if (!container) return;

  const formDef = getActiveSummaryFormDef();
  if (!formDef) return;
  const fk = formDef.key;

  // โหมดเจาะเฉพาะ 1 บช. (แบบที่ 1): การ์ด KPI 4 ใบเปลี่ยนเป็นยอดเฉพาะ บช. นั้นครบ 100%
  const drillBureau = getSummaryChartDrillBureau(formDef);
  if (drillBureau) {
    const focusedCards = buildFocusedBureauKpiCards(formDef, drillBureau);
    container.innerHTML = focusedCards.map(c => `
      <div class="kpi-summary-card ring-1 ring-indigo-200/80">
        <div class="kpi-accent-bar ${c.accent}"></div>
        <p class="text-xs font-bold text-indigo-800 pl-1.5 truncate">${escapeHtml(c.label)}</p>
        <p class="text-xl sm:text-2xl font-extrabold mt-1 pl-1.5 ${c.valCls}">${escapeHtml(c.value)}</p>
        <p class="text-[11px] text-slate-500 mt-1 pl-1.5 truncate">${escapeHtml(c.sub)}</p>
      </div>
    `).join('');
    return;
  }

  const targetUnits = getTargetUnitsForFormJS(fk);
  const totalTargets = targetUnits.length;

  const filledUnits = targetUnits.filter(u => hasBureauMeaningfulData(u, formDef)).length;
  const isLegacyDetail = (fk === 'FORM_1_2' || fk === 'FORM_TAMBON' || fk === 'FORM_WORKGROUP');
  const zeroCount = isLegacyDetail ? 0 : countZeroReportBureaus();
  const naCount = isLegacyDetail ? 0 : countNABureaus();
  const statusParts = [];
  if (zeroCount > 0) statusParts.push(`ไม่มีเหตุ ${zeroCount}`);
  if (naCount > 0) statusParts.push(`N/A ${naCount}`);
  const extraNote = statusParts.length ? ` (${statusParts.join(', ')})` : '';

  const ranked = targetUnits
    .map(u => ({ unit: u, val: getSummaryPrimaryValueForBureau(u, formDef) }))
    .sort((a, b) => b.val - a.val);
  const topUnit = (ranked[0] && ranked[0].val > 0) ? ranked[0] : null;
  const grandPrimary = ranked.reduce((s, item) => s + item.val, 0);

  let cards = [];

  // ---------------- กลุ่ม 1: รายงานประจำ 7 ฟอร์ม ----------------
  if (fk === 'FORM_1_1') {
    const prevTotal = getSummaryColumnTotal('prevCount');
    const incTotal = getSummaryColumnTotal('increased');
    const dutyGrandTotal = getSummaryColumnTotal('dutyTotal');
    const growthPct = prevTotal > 0 ? ((incTotal / prevTotal) * 100).toFixed(1) : '0.0';
    const duties = [
      { label: 'ผู้ช่วยสายตรวจ', val: getSummaryColumnTotal('dutyPatrol') },
      { label: 'ผู้ช่วยงานจราจร', val: getSummaryColumnTotal('dutyTraffic') },
      { label: 'ตำรวจชุมชนสัมพันธ์', val: getSummaryColumnTotal('dutyCommunity') },
      { label: 'ผู้ช่วยพนักงานสอบสวน', val: getSummaryColumnTotal('dutyInvestigator') },
      { label: 'งานธุรการ', val: getSummaryColumnTotal('dutyAdmin') },
      { label: 'อื่น ๆ', val: getSummaryColumnTotal('dutyOther') }
    ].sort((a, b) => b.val - a.val);
    const topDuty = (duties[0] && duties[0].val > 0) ? duties[0] : null;

    cards = [
      { label: 'ตำรวจเกษียณจิตอาสา (ใหม่) รวม', value: `${grandPrimary.toLocaleString()} คน`, sub: `ยอดเดิม ${prevTotal.toLocaleString()} คน • รายงาน ${filledUnits}/${totalTargets} บช.${extraNote}`, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: 'จำนวนที่เพิ่มขึ้นรวม (อัตโนมัติ)', value: `${incTotal > 0 ? '+' : ''}${incTotal.toLocaleString()} คน`, sub: `เทียบยอดเดิม ${growthPct}%`, accent: incTotal >= 0 ? 'bg-emerald-500' : 'bg-rose-500', valCls: incTotal >= 0 ? 'text-emerald-700' : 'text-rose-700' },
      { label: 'รวมทุกหน้าที่ (6 ด้านอัตโนมัติ)', value: `${dutyGrandTotal.toLocaleString()} หน้าที่`, sub: topDuty ? `มากสุด: ${topDuty.label} (${topDuty.val.toLocaleString()})` : 'ยังไม่ระบุข้อมูลรายหน้าที่', accent: 'bg-indigo-500', valCls: 'text-indigo-700' },
      { label: 'บช. ที่มีจำนวน (ใหม่) สูงสุด', value: topUnit ? topUnit.unit : '-', sub: topUnit ? `${topUnit.val.toLocaleString()} คน` : 'ยังไม่มีข้อมูล', accent: 'bg-amber-400', valCls: 'text-amber-700' }
    ];
  } else if (fk === 'FORM_1_2') {
    let totalRosterRows = 0, totalWithPhone = 0;
    const allDivSet = new Set(), allStationSet = new Set();
    const bCounts = targetUnits.map(b => {
      const list = safeGetForm12ActiveRows(b);
      totalRosterRows += list.length;
      list.forEach(x => {
        if (String(x.division || '').trim()) allDivSet.add(b + '||' + String(x.division).trim());
        if (String(x.station || '').trim()) allStationSet.add(b + '||' + String(x.station).trim());
        if (String(x.phone || '').trim()) totalWithPhone++;
      });
      return { unit: b, val: list.length };
    });
    const filledF12 = bCounts.filter(x => x.val > 0).length;
    const topF12 = bCounts.slice().sort((a, b) => b.val - a.val)[0];
    const phonePct = totalRosterRows > 0 ? ((totalWithPhone / totalRosterRows) * 100).toFixed(1) : '0.0';

    cards = [
      { label: 'รวมรายชื่อตำรวจเกษียณฯ (ทั้ง ตร.)', value: `${totalRosterRows.toLocaleString()} คน`, sub: `บันทึกรายชื่อแล้ว ${filledF12}/${totalTargets} บช.`, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: 'ครอบคลุม บก./ภ.จว. และ สน./สภ.', value: `${allDivSet.size.toLocaleString()} บก./ภ.จว.`, sub: `ระบุ สน./สภ. แล้ว ${allStationSet.size.toLocaleString()} แห่ง`, accent: 'bg-emerald-500', valCls: 'text-emerald-700' },
      { label: 'ระบุหมายเลขโทรศัพท์ติดต่อได้', value: `${totalWithPhone.toLocaleString()} ราย`, sub: `คิดเป็นร้อยละ ${phonePct}%`, accent: 'bg-indigo-500', valCls: 'text-indigo-700' },
      { label: 'บช. ที่มีรายชื่อมากที่สุด', value: (topF12 && topF12.val > 0) ? topF12.unit : '-', sub: (topF12 && topF12.val > 0) ? `${topF12.val.toLocaleString()} คน` : 'ยังไม่มีข้อมูล', accent: 'bg-amber-400', valCls: 'text-amber-700' }
    ];
  } else if (fk === 'FORM_2' || fk === 'FORM_3') {
    const resolvedTotal = getSummaryColumnTotal('resolved');
    const pct = grandPrimary > 0 ? ((resolvedTotal / grandPrimary) * 100).toFixed(1) : '0.0';
    const pendingResolve = Math.max(0, grandPrimary - resolvedTotal);
    cards = [
      { label: fk === 'FORM_3' ? 'รับแจ้งรวม 4 ด้าน (อัตโนมัติ)' : 'รวมความต้องการ ปชช. 12 ข้อ', value: `${grandPrimary.toLocaleString()} เรื่อง`, sub: `รายงานแล้ว ${filledUnits}/${totalTargets} บช.${extraNote}`, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: 'ดำเนินการแก้ไขแล้ว', value: `${resolvedTotal.toLocaleString()} เรื่อง`, sub: `คิดเป็นร้อยละ ${pct}% ของเรื่องรับแจ้ง`, accent: 'bg-emerald-500', valCls: 'text-emerald-700' },
      { label: 'อยู่ระหว่างดำเนินการ / คงค้าง', value: `${pendingResolve.toLocaleString()} เรื่อง`, sub: 'ติดตามความคืบหน้าราย บช.', accent: 'bg-rose-500', valCls: 'text-rose-700' },
      { label: 'บช. ที่มีเรื่องรับแจ้งมากที่สุด', value: topUnit ? topUnit.unit : '-', sub: topUnit ? `${topUnit.val.toLocaleString()} เรื่อง` : 'ยังไม่มีข้อมูล', accent: 'bg-amber-400', valCls: 'text-amber-700' }
    ];
  } else if (fk === 'FORM_4') {
    const med = getSummaryColumnTotal('medicine'), drg = getSummaryColumnTotal('drugs');
    const alc = getSummaryColumnTotal('alcohol'), psy = getSummaryColumnTotal('psychiatric');
    cards = [
      { label: 'รวมคนคลุ้มคลั่งทั้งสิ้น', value: `${grandPrimary.toLocaleString()} คน`, sub: `รายงานแล้ว ${filledUnits}/${totalTargets} บช.${extraNote}`, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: 'สารเสพติด / การใช้ยา', value: `${drg.toLocaleString()} / ${med.toLocaleString()} คน`, sub: `สารเสพติด ${drg.toLocaleString()} • การใช้ยา ${med.toLocaleString()}`, accent: 'bg-rose-500', valCls: 'text-rose-700' },
      { label: 'ดื่มสุรา / จิตเวช', value: `${alc.toLocaleString()} / ${psy.toLocaleString()} คน`, sub: `ดื่มสุรา ${alc.toLocaleString()} • จิตเวช ${psy.toLocaleString()}`, accent: 'bg-indigo-500', valCls: 'text-indigo-700' },
      { label: 'บช. ที่พบมากที่สุด', value: topUnit ? topUnit.unit : '-', sub: topUnit ? `${topUnit.val.toLocaleString()} คน` : 'ยังไม่มีข้อมูล', accent: 'bg-amber-400', valCls: 'text-amber-700' }
    ];
  } else if (fk === 'FORM_7') {
    const pTreated = getSummaryColumnTotal('psychTreated');
    const pUntreated = getSummaryColumnTotal('psychUntreated');
    const dTreated = getSummaryColumnTotal('drugTreated');
    const dUntreated = getSummaryColumnTotal('drugUntreated');
    const psychTotal = pTreated + pUntreated;
    const drugTotal = dTreated + dUntreated;
    const untreatedTotal = pUntreated + dUntreated;
    const psychTreatedPct = psychTotal > 0 ? ((pTreated / psychTotal) * 100).toFixed(1) : '0.0';
    const drugTreatedPct = drugTotal > 0 ? ((dTreated / drugTotal) * 100).toFixed(1) : '0.0';
    const untreatedPct = grandPrimary > 0 ? ((untreatedTotal / grandPrimary) * 100).toFixed(1) : '0.0';

    cards = [
      { label: 'จำนวนบุคคลคลุ้มคลั่งในพื้นที่รวม', value: `${grandPrimary.toLocaleString()} คน`, sub: `รายงานแล้ว ${filledUnits}/${totalTargets} บช.${extraNote}`, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: 'กลุ่มจิตเวช (รักษา / ไม่รักษา)', value: `${psychTotal.toLocaleString()} คน`, sub: `รักษา/กินยา ${pTreated.toLocaleString()} (${psychTreatedPct}%) • ไม่รักษา ${pUntreated.toLocaleString()}`, accent: 'bg-indigo-500', valCls: 'text-indigo-700' },
      { label: 'กลุ่มยาเสพติด (บำบัด / ไม่บำบัด)', value: `${drugTotal.toLocaleString()} คน`, sub: `บำบัด/กินยา ${dTreated.toLocaleString()} (${drugTreatedPct}%) • ไม่บำบัด ${dUntreated.toLocaleString()}`, accent: 'bg-sky-500', valCls: 'text-sky-700' },
      { label: 'ไม่ได้รับการรักษา/บำบัด (กลุ่มเฝ้าระวัง)', value: `${untreatedTotal.toLocaleString()} คน (${untreatedPct}%)`, sub: topUnit ? `บช. สูงสุด: ${topUnit.unit} (${topUnit.val.toLocaleString()} คน)` : 'ยังไม่มีข้อมูล', accent: 'bg-rose-500', valCls: 'text-rose-700' }
    ];
  } else if (fk === 'FORM_5') {
    const channels = [
      { label: 'Facebook', val: getSummaryColumnTotal('fb') },
      { label: 'Instagram', val: getSummaryColumnTotal('ig') },
      { label: 'TikTok', val: getSummaryColumnTotal('tiktok') },
      { label: 'LINE official', val: getSummaryColumnTotal('lineOfficial') },
      { label: 'อื่น ๆ', val: getSummaryColumnTotal('other') }
    ].sort((a, b) => b.val - a.val);
    const topCh = (channels[0] && channels[0].val > 0) ? channels[0] : null;
    const topDivSpecified = targetUnits.filter(b => String((STATE.summaryDraft && STATE.summaryDraft[b] && STATE.summaryDraft[b].topDivision) || '').trim() !== '');
    cards = [
      { label: 'รวมจำนวน Content ทั้งสิ้น', value: `${grandPrimary.toLocaleString()} โพสต์`, sub: `รายงานแล้ว ${filledUnits}/${totalTargets} บช.${extraNote}`, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: 'ช่องทาง Social Media สูงสุด', value: topCh ? topCh.label : '-', sub: topCh ? `${topCh.val.toLocaleString()} โพสต์` : 'ยังไม่มีข้อมูล', accent: 'bg-indigo-500', valCls: 'text-indigo-700' },
      { label: 'ระบุหน่วยโพสต์สูงสุดแล้ว', value: `${topDivSpecified.length} / ${totalTargets} บช.`, sub: topDivSpecified.length ? `เช่น ${(STATE.summaryDraft[topDivSpecified[0]] || {}).topDivision}` : 'กรอกที่คอลัมน์ท้ายสุด', accent: 'bg-amber-400', valCls: 'text-amber-800' },
      { label: 'บช. ที่มียอดโพสต์รวมสูงสุด', value: topUnit ? topUnit.unit : '-', sub: topUnit ? `${topUnit.val.toLocaleString()} โพสต์` : 'ยังไม่มีข้อมูล', accent: 'bg-emerald-500', valCls: 'text-emerald-700' }
    ];

  // ---------------- กลุ่ม 2: เอกสารโครงการฯ จัดตั้ง / อบรม / ใบสมัคร ----------------
  } else if (fk === 'FORM_TAMBON') {
    let totSt = 0, totDone = 0, totPend = 0, totPts = 0, totOff = 0;
    const divSet = new Set();
    const bStats = targetUnits.map(b => {
      const m = safeGetTambonMetrics(b);
      totSt += m.stationCount; totDone += m.doneCount; totPend += m.pendingCount; totPts += m.totalPoints; totOff += m.totalOfficers;
      safeGetTambonActiveRows(b).forEach(r => { if (String(r.division || '').trim()) divSet.add(b + '||' + String(r.division).trim()); });
      return Object.assign({ unit: b }, m);
    });
    const filledT = bStats.filter(x => x.stationCount > 0).length;
    const topT = bStats.slice().sort((a, b) => b.stationCount - a.stationCount)[0];
    const donePct = totSt > 0 ? ((totDone / totSt) * 100).toFixed(1) : '0.0';
    cards = [
      { label: 'จำนวนสถานีที่รายงาน (เอกสาร 1-1)', value: `${totSt.toLocaleString()} สถานี`, sub: `รายงาน ${filledT}/${totalTargets} บช. • ${divSet.size} บก./ภ.จว.`, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: 'ออกคำสั่งแต่งตั้งแล้ว', value: `${totDone.toLocaleString()} สถานี (${donePct}%)`, sub: `อยู่ระหว่างดำเนินการ ${totPend.toLocaleString()} สถานี`, accent: 'bg-emerald-500', valCls: 'text-emerald-700' },
      { label: 'พื้นที่รับผิดชอบ / ผู้รับผิดชอบ', value: `${totPts.toLocaleString()} จุด / ${totOff.toLocaleString()} นาย`, sub: 'รวมทุกสถานีที่รายงาน', accent: 'bg-indigo-500', valCls: 'text-indigo-700' },
      { label: 'บช. ที่รายงานสถานีสูงสุด', value: (topT && topT.stationCount > 0) ? topT.unit : '-', sub: (topT && topT.stationCount > 0) ? `${topT.stationCount.toLocaleString()} สถานี` : 'ยังไม่มีข้อมูล', accent: 'bg-amber-400', valCls: 'text-amber-700' }
    ];
  } else if (fk === 'FORM_WORKGROUP') {
    let totSt = 0, totDone = 0, totPend = 0, totReps = 0;
    const divSet = new Set();
    const bStats = targetUnits.map(b => {
      const m = safeGetWorkgroupMetrics(b);
      totSt += m.stationCount; totDone += m.doneCount; totPend += m.pendingCount; totReps += m.totalReps;
      safeGetWorkgroupActiveRows(b).forEach(r => { if (String(r.division || '').trim()) divSet.add(b + '||' + String(r.division).trim()); });
      return Object.assign({ unit: b }, m);
    });
    const filledW = bStats.filter(x => x.stationCount > 0).length;
    const topW = bStats.slice().sort((a, b) => b.stationCount - a.stationCount)[0];
    const donePct = totSt > 0 ? ((totDone / totSt) * 100).toFixed(1) : '0.0';
    cards = [
      { label: 'จำนวนสถานีที่รายงาน (เอกสาร 1-2)', value: `${totSt.toLocaleString()} สถานี`, sub: `รายงาน ${filledW}/${totalTargets} บช. • ${divSet.size} บก./ภ.จว.`, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: 'ออกคำสั่งจัดตั้งคณะทำงานฯ แล้ว', value: `${totDone.toLocaleString()} สถานี (${donePct}%)`, sub: `อยู่ระหว่างดำเนินการ ${totPend.toLocaleString()} สถานี`, accent: 'bg-emerald-500', valCls: 'text-emerald-700' },
      { label: 'ผู้แทนจากสายงานต่าง ๆ รวม', value: `${totReps.toLocaleString()} นาย`, sub: totSt > 0 ? `เฉลี่ย ${(totReps / totSt).toFixed(1)} นาย/สถานี` : 'ยังไม่มีข้อมูล', accent: 'bg-indigo-500', valCls: 'text-indigo-700' },
      { label: 'บช. ที่รายงานสถานีสูงสุด', value: (topW && topW.stationCount > 0) ? topW.unit : '-', sub: (topW && topW.stationCount > 0) ? `${topW.stationCount.toLocaleString()} สถานี` : 'ยังไม่มีข้อมูล', accent: 'bg-amber-400', valCls: 'text-amber-700' }
    ];
  } else if (fk === 'DOC_2') {
    const courses = getSummaryColumnTotal('courseCount');
    cards = [
      { label: 'จำนวนวิชา ชมส. ที่กำหนดรวม', value: `${grandPrimary.toLocaleString()} วิชา`, sub: `รายงานแล้ว ${filledUnits}/${totalTargets} หน่วย${extraNote}`, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: 'จำนวนหลักสูตรที่บรรจุวิชา', value: `${courses.toLocaleString()} หลักสูตร`, sub: 'รวม บช.ศ., รร.นรต., วพ.ตร. และ ศฝร. 10 ศูนย์', accent: 'bg-emerald-500', valCls: 'text-emerald-700' },
      { label: 'หน่วยที่ยังไม่รายงาน', value: `${Math.max(0, totalTargets - filledUnits)} หน่วย`, sub: `จากเป้าหมายทั้งหมด ${totalTargets} หน่วย`, accent: 'bg-indigo-500', valCls: 'text-indigo-700' },
      { label: 'หน่วยที่กำหนดวิชามากที่สุด', value: topUnit ? topUnit.unit : '-', sub: topUnit ? `${topUnit.val.toLocaleString()} วิชา` : 'ยังไม่มีข้อมูล', accent: 'bg-amber-400', valCls: 'text-amber-700' }
    ];
  } else if (fk === 'DOC_4_1' || fk === 'DOC_9_1') {
    const verified = getSummaryColumnTotal('verifiedCount');
    const linkCnt = targetUnits.filter(u => String((STATE.summaryDraft && STATE.summaryDraft[u] && STATE.summaryDraft[u].fileLink) || '').trim() !== '').length;
    const pct = grandPrimary > 0 ? ((verified / grandPrimary) * 100).toFixed(1) : '0.0';
    cards = [
      { label: fk === 'DOC_4_1' ? 'ใบสมัครตำรวจเกษียณฯ รวม' : 'ใบสมัครภาคีเครือข่ายฯ รวม', value: `${grandPrimary.toLocaleString()} คน`, sub: `รายงานแล้ว ${filledUnits}/${totalTargets} บช.${extraNote}`, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: 'ตรวจสอบเอกสารครบถ้วน', value: `${verified.toLocaleString()} คน`, sub: `คิดเป็นร้อยละ ${pct}%`, accent: 'bg-emerald-500', valCls: 'text-emerald-700' },
      { label: 'แนบลิงก์โฟลเดอร์ใบสมัครแล้ว', value: `${linkCnt} / ${totalTargets} บช.`, sub: 'ดึงไฟล์จาก LINE ได้ใน 1 คลิก', accent: 'bg-indigo-500', valCls: 'text-indigo-700' },
      { label: 'บช. ที่มีผู้สมัครมากที่สุด', value: topUnit ? topUnit.unit : '-', sub: topUnit ? `${topUnit.val.toLocaleString()} คน` : 'ยังไม่มีข้อมูล', accent: 'bg-amber-400', valCls: 'text-amber-700' }
    ];
  } else if (fk === 'DOC_4_2' || fk === 'DOC_9_2') {
    const isDoc42 = (fk === 'DOC_4_2');
    const stCnt = getSummaryColumnTotal('stationCount');
    const doneCnt = getSummaryColumnTotal(isDoc42 ? 'orderDoneCount' : 'crimesDoneCount');
    const notDoneCnt = getSummaryColumnTotal(isDoc42 ? 'orderNotDoneCount' : 'crimesNotDoneCount');
    const donePct = (doneCnt + notDoneCnt) > 0 ? ((doneCnt / (doneCnt + notDoneCnt)) * 100).toFixed(1) : '0.0';
    cards = [
      { label: isDoc42 ? 'ผู้ได้รับการคัดเลือก ตร.เกษียณฯ รวม' : 'ภาคีเครือข่ายฯ ที่ผ่านการอบรมรวม', value: `${grandPrimary.toLocaleString()} คน`, sub: `รายงานแล้ว ${filledUnits}/${totalTargets} บช. (${stCnt.toLocaleString()} สน./สภ.)`, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: isDoc42 ? 'ออกคำสั่งมอบหมายหน้าที่แล้ว' : 'บันทึกข้อมูลระบบ CRIMES แล้ว', value: `${doneCnt.toLocaleString()} สถานี`, sub: `คิดเป็นร้อยละ ${donePct}%`, accent: 'bg-emerald-500', valCls: 'text-emerald-700' },
      { label: 'ยังไม่ดำเนินการ', value: `${notDoneCnt.toLocaleString()} สถานี`, sub: 'ติดตามเร่งรัดราย สน./สภ.', accent: 'bg-rose-500', valCls: 'text-rose-700' },
      { label: 'บช. ที่มีจำนวนมากที่สุด', value: topUnit ? topUnit.unit : '-', sub: topUnit ? `${topUnit.val.toLocaleString()} คน` : 'ยังไม่มีข้อมูล', accent: 'bg-amber-400', valCls: 'text-amber-700' }
    ];
  } else if (fk === 'DOC_5') {
    const cAdmin = getSummaryColumnTotal('hasAdminCount');
    const cLocal = getSummaryColumnTotal('hasLocalLeaderCount');
    const cMeet = getSummaryColumnTotal('hasMeetingCount');
    const meetPct = grandPrimary > 0 ? ((cMeet / grandPrimary) * 100).toFixed(1) : '0.0';
    cards = [
      { label: 'บก./ภ.จว. ที่รายงานบูรณาการฯ', value: `${grandPrimary.toLocaleString()} หน่วย`, sub: `รายงานแล้ว ${filledUnits}/${totalTargets} บช.`, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: 'มีการประชุมรับทราบปัญหาแล้ว', value: `${cMeet.toLocaleString()} หน่วย`, sub: `คิดเป็นร้อยละ ${meetPct}% ของหน่วยที่รายงาน`, accent: 'bg-emerald-500', valCls: 'text-emerald-700' },
      { label: 'มีข้อมูลฝ่ายปกครอง / ผู้นำท้องถิ่น', value: `${cAdmin.toLocaleString()} / ${cLocal.toLocaleString()}`, sub: `ฝ่ายปกครอง ${cAdmin} • ผู้นำท้องถิ่น ${cLocal} หน่วย`, accent: 'bg-indigo-500', valCls: 'text-indigo-700' },
      { label: 'บช. ที่รายงานจำนวน บก. สูงสุด', value: topUnit ? topUnit.unit : '-', sub: topUnit ? `${topUnit.val.toLocaleString()} บก./ภ.จว.` : 'ยังไม่มีข้อมูล', accent: 'bg-amber-400', valCls: 'text-amber-700' }
    ];
  } else if (fk === 'DOC_7') {
    const totSt = getSummaryColumnTotal('totalStations');
    const unrepSt = getSummaryColumnTotal('unreportedStations');
    const pct = totSt > 0 ? ((grandPrimary / totSt) * 100).toFixed(1) : '0.0';
    cards = [
      { label: 'จำนวนสถานีทั้งหมดตามแผนฯ', value: `${totSt.toLocaleString()} สถานี`, sub: `รายงานแล้ว ${filledUnits}/${totalTargets} บช.`, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: 'บันทึกผลตรวจเยี่ยมแล้ว (รายงาน)', value: `${grandPrimary.toLocaleString()} สถานี`, sub: `คิดเป็นร้อยละ ${pct}%`, accent: 'bg-emerald-500', valCls: 'text-emerald-700' },
      { label: 'ยังไม่รายงาน (อัตโนมัติ)', value: `${unrepSt.toLocaleString()} สถานี`, sub: 'คำนวณจาก จำนวนสถานี - รายงาน', accent: 'bg-rose-500', valCls: 'text-rose-700' },
      { label: 'บช. ที่รายงานสถานีสูงสุด', value: topUnit ? topUnit.unit : '-', sub: topUnit ? `${topUnit.val.toLocaleString()} สถานี` : 'ยังไม่มีข้อมูล', accent: 'bg-amber-400', valCls: 'text-amber-700' }
    ];
  } else if (fk === 'DOC_9_3') {
    const app = getSummaryColumnTotal('applicants'), att = getSummaryColumnTotal('attended'), abs = getSummaryColumnTotal('absent');
    const passPct = att > 0 ? ((grandPrimary / att) * 100).toFixed(1) : '0.0';
    cards = [
      { label: 'ผู้ผ่านการฝึกอบรมรวม (ทั้ง ตร.)', value: `${grandPrimary.toLocaleString()} คน`, sub: `รายงานแล้ว ${filledUnits}/${totalTargets} บช.`, accent: 'bg-emerald-500', valCls: 'text-emerald-700' },
      { label: 'ผู้สมัคร / เข้ารับการฝึกอบรม', value: `${app.toLocaleString()} / ${att.toLocaleString()}`, sub: `สมัคร ${app.toLocaleString()} • เข้ารับการฝึก ${att.toLocaleString()} คน`, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: 'ไม่เข้ารับการฝึก / อัตราผ่าน', value: `${abs.toLocaleString()} คน (${passPct}%)`, sub: `ผ่านการฝึกเทียบผู้เข้าอบรม ${passPct}%`, accent: 'bg-indigo-500', valCls: 'text-indigo-700' },
      { label: 'บช. ที่มีผู้ผ่านการฝึกสูงสุด', value: topUnit ? topUnit.unit : '-', sub: topUnit ? `${topUnit.val.toLocaleString()} คน` : 'ยังไม่มีข้อมูล', accent: 'bg-amber-400', valCls: 'text-amber-700' }
    ];

  // ---------------- กลุ่ม 3: เอกสารโครงการฯ ผลการปฏิบัติ รอบ 6 / 12 เดือน ----------------
  } else if (fk === 'DOC_8') {
    const acts = getSummaryColumnTotal('activityCount');
    const avg = acts > 0 ? (grandPrimary / acts).toFixed(1) : '0.0';
    const pLbl = STATE.summarySemiPeriod === '12M' ? 'รอบ 12 เดือน' : 'รอบ 6 เดือน';
    cards = [
      { label: `จำนวนครั้งออกหน่วยแพทย์ (${pLbl})`, value: `${acts.toLocaleString()} ครั้ง`, sub: 'หน่วยงานผู้รายงาน: โรงพยาบาลตำรวจ (รพ.ตร.)', accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: 'ผู้ร่วมกิจกรรมรวมทั้งสิ้น', value: `${grandPrimary.toLocaleString()} คน`, sub: 'ประชาชนและผู้เข้ารับบริการทางการแพทย์', accent: 'bg-emerald-500', valCls: 'text-emerald-700' },
      { label: 'เฉลี่ยผู้รับบริการต่อครั้ง', value: `${avg} คน/ครั้ง`, sub: 'คำนวณจากรายการที่บันทึกในรอบนี้', accent: 'bg-indigo-500', valCls: 'text-indigo-700' },
      { label: 'สถานะการรายงาน (รพ.ตร.)', value: filledUnits > 0 ? 'รายงานแล้ว' : 'ยังไม่บันทึก', sub: getPeriodLabelThaiJS(STATE.summarySemiPeriod), accent: filledUnits > 0 ? 'bg-emerald-500' : 'bg-amber-400', valCls: filledUnits > 0 ? 'text-emerald-700' : 'text-amber-700' }
    ];
  } else if (fk === 'DOC_10') {
    const budget = getSummaryColumnTotal('budgetAmount');
    const trainedOff = getSummaryColumnTotal('trainedOfficers');
    const totalReach = getSummaryColumnTotal('copCitizens') + getSummaryColumnTotal('dareStudents') + getSummaryColumnTotal('cptedCitizens') + getSummaryColumnTotal('guardPersons');
    const planComplete = targetUnits.filter(u => String((STATE.summaryDraft && STATE.summaryDraft[u] && STATE.summaryDraft[u].planStatus) || '').trim() === 'ครบ').length;
    cards = [
      { label: 'รวมกิจกรรม 4+6+7 (COP/DARE/CPTED)', value: `${grandPrimary.toLocaleString()} ครั้ง`, sub: `รายงาน ${filledUnits}/${totalTargets} บช. • แผนฯ ครบ ${planComplete} บช.`, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: 'งบประมาณที่ได้รับจัดสรรรวม', value: `${fmtBaht(budget)} บ.`, sub: getPeriodLabelThaiJS(STATE.summarySemiPeriod), accent: 'bg-emerald-500', valCls: 'text-emerald-700' },
      { label: 'ประชาชน/นร./รปภ. ร่วมกิจกรรมรวม', value: `${totalReach.toLocaleString()} คน`, sub: `อบรม จนท. ปรับกระบวนทัศน์ COP ${trainedOff.toLocaleString()} นาย`, accent: 'bg-indigo-500', valCls: 'text-indigo-700' },
      { label: 'บช. ที่ดำเนินกิจกรรมสูงสุด', value: topUnit ? topUnit.unit : '-', sub: topUnit ? `${topUnit.val.toLocaleString()} ครั้ง` : 'ยังไม่มีข้อมูล', accent: 'bg-amber-400', valCls: 'text-amber-700' }
    ];
  } else if (fk === 'DOC_11_1') {
    const retDuty = getSummaryColumnTotal('retiredDutyTotal');
    const netTot = getSummaryColumnTotal('networkTotal');
    const netDuty = getSummaryColumnTotal('networkDutyTotal');
    cards = [
      { label: 'ตำรวจเกษียณจิตอาสารวม (ตาราง 1)', value: `${grandPrimary.toLocaleString()} คน`, sub: `ปฏิบัติหน้าที่รวม ${retDuty.toLocaleString()} หน้าที่ (6 ด้าน)`, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: 'ภาคีเครือข่ายภาคประชาชนรวม (ตาราง 2)', value: `${netTot.toLocaleString()} คน`, sub: `ปฏิบัติหน้าที่รวม ${netDuty.toLocaleString()} หน้าที่ (4 ด้าน)`, accent: 'bg-emerald-500', valCls: 'text-emerald-700' },
      { label: 'ความคืบหน้าการรายงาน', value: `${filledUnits} / ${totalTargets} บช.`, sub: getPeriodLabelThaiJS(STATE.summarySemiPeriod), accent: 'bg-indigo-500', valCls: 'text-indigo-700' },
      { label: 'บช. ที่มี ตร.เกษียณฯ สูงสุด', value: topUnit ? topUnit.unit : '-', sub: topUnit ? `${topUnit.val.toLocaleString()} คน` : 'ยังไม่มีข้อมูล', accent: 'bg-amber-400', valCls: 'text-amber-700' }
    ];
  } else if (fk === 'DOC_11_2') {
    const s1 = getSummaryColumnTotal('serviceTimes'), s2 = getSummaryColumnTotal('tipOffTimes');
    const s3 = getSummaryColumnTotal('coordTimes'), s4 = getSummaryColumnTotal('otherTimes');
    cards = [
      { label: 'ผลการปฏิบัติ อสตบ. รวมทั้งสิ้น', value: `${grandPrimary.toLocaleString()} ครั้ง`, sub: `รายงานแล้ว ${filledUnits}/${totalTargets} บช.`, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: 'บริการฯ / แจ้งเบาะแสอาชญากรรม', value: `${s1.toLocaleString()} / ${s2.toLocaleString()}`, sub: `บริการ ${s1.toLocaleString()} • เบาะแส ${s2.toLocaleString()} ครั้ง`, accent: 'bg-emerald-500', valCls: 'text-emerald-700' },
      { label: 'ประสานแก้ไขปัญหาชุมชน / อื่น ๆ', value: `${s3.toLocaleString()} / ${s4.toLocaleString()}`, sub: `ประสานชุมชน ${s3.toLocaleString()} • อื่น ๆ ${s4.toLocaleString()} ครั้ง`, accent: 'bg-indigo-500', valCls: 'text-indigo-700' },
      { label: 'บช. ที่ อสตบ. ปฏิบัติสูงสุด', value: topUnit ? topUnit.unit : '-', sub: topUnit ? `${topUnit.val.toLocaleString()} ครั้ง` : 'ยังไม่มีข้อมูล', accent: 'bg-amber-400', valCls: 'text-amber-700' }
    ];
  } else if (fk === 'DOC_12_1' || fk === 'DOC_12_2' || fk === 'DOC_12_3') {
    const req = getSummaryColumnTotal('budgetRequested');
    const proj = getSummaryColumnTotal('projectCount');
    const pct = req > 0 ? ((grandPrimary / req) * 100).toFixed(1) : '0.0';
    const srcName = fk === 'DOC_12_1' ? 'อปท.' : (fk === 'DOC_12_2' ? 'ภาคเอกชน' : 'ชุมชน');
    const card3 = (fk === 'DOC_12_1')
      ? { label: 'จัดทำ MOU กับ อปท. แล้ว', value: `${getSummaryColumnTotal('mouDone').toLocaleString()} / ${getSummaryColumnTotal('mouTarget').toLocaleString()}`, sub: 'แห่ง (จัดทำแล้ว / เป้าหมาย)', accent: 'bg-indigo-500', valCls: 'text-indigo-700' }
      : { label: `จำนวนโครงการขอรับจาก${srcName}`, value: `${proj.toLocaleString()} โครงการ`, sub: `รายงานแล้ว ${filledUnits}/${totalTargets} บช.`, accent: 'bg-indigo-500', valCls: 'text-indigo-700' };
    cards = [
      { label: `งบประมาณที่ได้รับจาก${srcName}รวม`, value: `${fmtBaht(grandPrimary)} บ.`, sub: `ได้รับ ${pct}% ของยอดขอรับ (${proj.toLocaleString()} โครงการ)`, accent: 'bg-emerald-500', valCls: 'text-emerald-700' },
      { label: `งบประมาณที่ขอรับจาก${srcName}รวม`, value: `${fmtBaht(req)} บ.`, sub: `รายงานแล้ว ${filledUnits}/${totalTargets} บช.`, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      card3,
      { label: 'บช. ที่ได้รับงบสนับสนุนสูงสุด', value: topUnit ? topUnit.unit : '-', sub: topUnit ? `${fmtBaht(topUnit.val)} บาท` : 'ยังไม่มีข้อมูล', accent: 'bg-amber-400', valCls: 'text-amber-700' }
    ];
  } else if (fk === 'DOC_13') {
    const full4 = targetUnits.filter(u => getUnitColVal(u, 'inspectedCount') >= 4).length;
    cards = [
      { label: 'ตรวจติดตามโครงการรวม (ทั้ง ตร.)', value: `${grandPrimary.toLocaleString()} โครงการ`, sub: `จากทั้งหมด ${totalTargets * 4} โครงการเป้าหมาย (4 โครงการ/บช.)`, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: 'บช. ที่ตรวจครบทั้ง 4 โครงการ', value: `${full4} / ${totalTargets} บช.`, sub: getPeriodLabelThaiJS(STATE.summarySemiPeriod), accent: 'bg-emerald-500', valCls: 'text-emerald-700' },
      { label: 'บช. ที่ส่งผลตรวจแล้ว', value: `${filledUnits} / ${totalTargets} บช.`, sub: `คงเหลือยังไม่รายงาน ${Math.max(0, totalTargets - filledUnits)} บช.`, accent: 'bg-indigo-500', valCls: 'text-indigo-700' },
      { label: 'บช. ที่ตรวจติดตามมากที่สุด', value: topUnit ? topUnit.unit : '-', sub: topUnit ? `${topUnit.val} / 4 โครงการ` : 'ยังไม่มีข้อมูล', accent: 'bg-amber-400', valCls: 'text-amber-700' }
    ];
  } else if (fk === 'DOC_18_5') {
    const totPersons = getSummaryColumnTotal('totalPersons');
    const activeReported = Math.max(0, filledUnits - naCount);
    cards = [
      { label: 'รวมการปฏิบัติชายแดน (5 กิจกรรม)', value: `${grandPrimary.toLocaleString()} ครั้ง`, sub: `รายงานข้อมูล ${activeReported} บช.${extraNote}`, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: 'ประชาชน/ผู้ร่วมกิจกรรมรวม', value: `${totPersons.toLocaleString()} คน`, sub: getPeriodLabelThaiJS(STATE.summarySemiPeriod), accent: 'bg-emerald-500', valCls: 'text-emerald-700' },
      { label: 'สถานะพื้นที่ (รายงาน / N/A)', value: `${filledUnits} / ${totalTargets} บช.`, sub: naCount > 0 ? `ไม่มีพื้นที่ชายแดน (N/A) ${naCount} บช.` : 'กด N/A ได้หาก บช. ไม่มีชายแดน', accent: 'bg-indigo-500', valCls: 'text-indigo-700' },
      { label: 'บช. ที่ปฏิบัติกิจกรรมสูงสุด', value: topUnit ? topUnit.unit : '-', sub: topUnit ? `${topUnit.val.toLocaleString()} ครั้ง` : 'ยังไม่มีข้อมูล', accent: 'bg-amber-400', valCls: 'text-amber-700' }
    ];
  } else if (fk === 'OTHER') {
    const linkCount = targetUnits.filter(b => String((STATE.summaryDraft && STATE.summaryDraft[b] && STATE.summaryDraft[b].fileLink) || '').trim() !== '').length;
    const titleCount = targetUnits.filter(b => String((STATE.summaryDraft && STATE.summaryDraft[b] && STATE.summaryDraft[b].docTitle) || '').trim() !== '').length;
    cards = [
      { label: 'รวมจำนวนคำสั่ง / MOU / เอกสาร', value: `${grandPrimary.toLocaleString()} ฉบับ`, sub: `รายงานแล้ว ${filledUnits}/${totalTargets} บช.${extraNote}`, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: 'แนบลิงก์ไฟล์เอกสารแล้ว', value: `${linkCount} / ${totalTargets} บช.`, sub: 'เปิดดูไฟล์ Drive ได้ทันที', accent: 'bg-emerald-500', valCls: 'text-emerald-700' },
      { label: 'ระบุชื่อเรื่อง / คำสั่งแล้ว', value: `${titleCount} / ${totalTargets} บช.`, sub: 'บันทึกเลขที่หนังสือและหมายเหตุได้', accent: 'bg-indigo-500', valCls: 'text-indigo-700' },
      { label: 'บช. ที่บันทึกจำนวนสูงสุด', value: topUnit ? topUnit.unit : '-', sub: topUnit ? `${topUnit.val.toLocaleString()} ฉบับ` : 'ยังไม่มีข้อมูล', accent: 'bg-amber-400', valCls: 'text-amber-700' }
    ];
  } else {
    const unitStr = formDef.unit || 'รายการ';
    const avgVal = filledUnits > 0 ? (grandPrimary / filledUnits).toFixed(1) : '0.0';
    cards = [
      { label: `ยอดรวมทั้งสิ้น (${formDef.short})`, value: `${grandPrimary.toLocaleString()} ${unitStr}`, sub: `ภาพรวมทั้ง ${STATE.orgName}`, accent: 'bg-navy-700', valCls: 'text-navy-900' },
      { label: 'ความคืบหน้าการรายงาน', value: `${filledUnits} / ${totalTargets} หน่วย`, sub: `ยังไม่รายงาน ${Math.max(0, totalTargets - filledUnits)} หน่วย${extraNote}`, accent: 'bg-emerald-500', valCls: 'text-emerald-700' },
      { label: 'ค่าเฉลี่ยต่อหน่วยที่รายงาน', value: `${avgVal} ${unitStr}`, sub: `คำนวณจาก ${filledUnits} หน่วย`, accent: 'bg-indigo-500', valCls: 'text-indigo-700' },
      { label: 'หน่วยที่มียอดสูงสุด', value: topUnit ? topUnit.unit : '-', sub: topUnit ? `${topUnit.val.toLocaleString()} ${unitStr}` : 'ยังไม่มีข้อมูล', accent: 'bg-amber-400', valCls: 'text-amber-700' }
    ];
  }

  container.innerHTML = cards.map(c => `
    <div class="kpi-summary-card">
      <div class="kpi-accent-bar ${c.accent}"></div>
      <p class="text-xs font-semibold text-slate-500 pl-1.5">${escapeHtml(c.label)}</p>
      <p class="text-xl sm:text-2xl font-extrabold mt-1 pl-1.5 ${c.valCls}">${escapeHtml(c.value)}</p>
      <p class="text-[11px] text-slate-400 mt-1 pl-1.5 truncate">${escapeHtml(c.sub)}</p>
    </div>
  `).join('');
}

// ==========================================================================
// 3. เครื่องมือเตรียมชุดข้อมูลกราฟระดับ บก./ภ.จว. เมื่อเลือกเจาะ บช.
// ==========================================================================
function getLiveProjectPayloadForBureau(formDef, bureauName) {
  const fk = formDef.key;
  const pk = (formDef.periodMode === 'SEMI_ANNUAL') ? (STATE.summarySemiPeriod === '12M' ? '12M' : '6M') : 'INIT';
  const dKey = `${fk}__${pk}__${bureauName}`;
  if (STATE.projectDrafts && STATE.projectDrafts[dKey] && STATE.projectDrafts[dKey].payload) {
    return { loaded: true, isNA: Boolean(STATE.projectDrafts[dKey].isNA), payload: STATE.projectDrafts[dKey].payload };
  }
  const slotKey = `${fk}__${pk}`;
  const slotCache = (STATE.projectDetailsCache && STATE.projectDetailsCache[slotKey]) ? STATE.projectDetailsCache[slotKey] : null;
  if (!slotCache) return { loaded: !IS_GAS, isNA: false, payload: {} };
  const rec = slotCache[bureauName];
  if (!rec) return { loaded: true, isNA: false, payload: {} };
  return { loaded: true, isNA: Boolean(rec.isNA), payload: rec.payload || {} };
}

/**
 * สร้าง Configuration กราฟซ้าย + กราฟขวา สำหรับโหมดเจาะจง 1 กองบัญชาการ (เช่น บช.น. -> บก.น.1 – บก.น.9)
 */
function buildBureauDrillChartConfigs(formDef, bureauName) {
  const fk = formDef.key;
  const unit = formDef.unit || 'รายการ';
  const pk = (formDef.periodMode === 'SEMI_ANNUAL') ? (STATE.summarySemiPeriod === '12M' ? '12M' : '6M') : 'INIT';
  const storageKey = (formDef.periodMode === 'SEMI_ANNUAL') ? `${fk}__${pk}` : fk;
  const stdDivs = getDivisionsListForChart(bureauName);

  // ช่วยดึงค่ารวมของคอลัมน์เฉพาะ บช. ที่เจาะอยู่ (ใช้สำหรับกราฟสัดส่วนด้านขวา)
  const bDraft = (STATE.summaryDraft && STATE.summaryDraft[bureauName]) ? STATE.summaryDraft[bureauName] : {};
  const bVal = (colKey) => Number(bDraft[colKey] || 0) || 0;

  // ------------------------------------------------------------------------
  // กลุ่ม A: ฟอร์มงานประจำ 6 ฟอร์ม + 4-1, 9-1, OTHER (ดึงข้อมูลสดจาก JS_10_Bureau_Drilldown)
  // ------------------------------------------------------------------------
  if (window.CRSBureauDrilldown && window.CRSBureauDrilldown.isEditableDivForm(fk)) {
    const divInfo = window.CRSBureauDrilldown.getLiveDivisionRows(fk, bureauName, pk);
    if (!divInfo.loaded) {
      window.CRSBureauDrilldown.ensureDivisionsLoaded(storageKey, () => {
        if (STATE.activeTab === 'SUMMARY' && STATE.summaryFormKey === fk) renderSummaryCharts();
      });
    }

    const rows = (divInfo.rows && divInfo.rows.length)
      ? divInfo.rows
      : stdDivs.map(dn => ({ divisionName: dn, data: {}, hasData: false }));
    const divLabels = rows.map(r => r.divisionName);
    const getD = (r, key) => Number((r && r.data && r.data[key]) || 0) || 0;
    const sumField = (key) => {
      if (divInfo.hasDivData) return rows.reduce((s, r) => s + getD(r, key), 0);
      return bVal(key);
    };

    const hintSub = !divInfo.loaded
      ? `⏳ กำลังโหลดข้อมูลราย บก./ภ.จว. ของ ${bureauName}...`
      : (divInfo.hasDivData
        ? `ข้อมูลรายหน่วยในสังกัด ${bureauName} (${divLabels.length} หน่วย) • อัปเดตสดเมื่อพิมพ์`
        : `ยังไม่ได้กรอกย่อยราย บก. ของ ${bureauName} (พิมพ์ตัวเลขหรือกดวาง Excel ในตารางด้านล่างได้ทันที)`);

    let pTitle = `${formDef.short} — แยกราย บก./ภ.จว. ในสังกัด ${bureauName}`;
    let pConfig = null;
    let sTitle = `สัดส่วนองค์ประกอบย่อย — เฉพาะ ${bureauName}`;
    let sSub = `ข้อมูลเฉพาะกองบัญชาการ ${bureauName}`;
    let sBadge = bureauName;
    let sConfig = null;

    if (fk === 'FORM_1_1') {
      pTitle = `ตำรวจเกษียณจิตอาสา (เดิม vs ใหม่) — ${bureauName} (${divLabels.length} บก.)`;
      pConfig = {
        type: 'bar',
        data: {
          labels: divLabels,
          datasets: [
            { label: 'จำนวน (เดิม)', data: rows.map(r => getD(r, 'prevCount')), backgroundColor: SUMMARY_CHART_COLORS.slate, borderRadius: 6 },
            { label: 'จำนวน (ใหม่)', data: rows.map(r => getD(r, 'newCount')), backgroundColor: SUMMARY_CHART_COLORS.navySoft, borderRadius: 6 }
          ]
        },
        options: buildStandardBarOptions('คน', false)
      };
      sTitle = `ตำรวจเกษียณฯ จำแนกตาม 6 หน้าที่ — ${bureauName}`;
      sConfig = {
        type: 'bar',
        data: {
          labels: ['สายตรวจ', 'จราจร', 'ชมส.', 'ผู้ช่วย พงส.', 'ธุรการ', 'อื่น ๆ'],
          datasets: [{ label: 'จำนวน (คน)', data: ['dutyPatrol', 'dutyTraffic', 'dutyCommunity', 'dutyInvestigator', 'dutyAdmin', 'dutyOther'].map(sumField), backgroundColor: SUMMARY_CHART_COLORS.multi.slice(0, 6), borderRadius: 6 }]
        },
        options: buildStandardBarOptions('คน', true)
      };
    } else if (fk === 'FORM_2' || fk === 'FORM_3') {
      pTitle = `${formDef.short} (รับแจ้ง vs แก้ไขแล้ว) — ${bureauName}`;
      pConfig = {
        type: 'bar',
        data: {
          labels: divLabels,
          datasets: [
            { label: 'รับแจ้งรวม (เรื่อง)', data: rows.map(r => getD(r, 'total')), backgroundColor: SUMMARY_CHART_COLORS.navySoft, borderRadius: 6 },
            { label: 'แก้ไขแล้ว (เรื่อง)', data: rows.map(r => getD(r, 'resolved')), backgroundColor: SUMMARY_CHART_COLORS.emerald, borderRadius: 6 }
          ]
        },
        options: buildStandardBarOptions('เรื่อง', false)
      };
      if (fk === 'FORM_2') {
        const items12 = (STATE.form2FullItems && STATE.form2FullItems.length) ? STATE.form2FullItems : DEFAULT_FORM_2_ITEMS;
        sTitle = `ความต้องการของประชาชน 12 ข้อ — เฉพาะ ${bureauName}`;
        sConfig = {
          type: 'bar',
          data: { labels: items12.map(it => it.short || ('ข้อ ' + it.no)), datasets: [{ label: 'จำนวน (เรื่อง)', data: items12.map(it => sumField(it.key)), backgroundColor: SUMMARY_CHART_COLORS.multi, borderRadius: 5 }] },
          options: buildStandardBarOptions('เรื่อง', true)
        };
      } else {
        sTitle = `รับแจ้ง vs แก้ไขแล้ว 4 ด้านเร่งด่วน — เฉพาะ ${bureauName}`;
        sConfig = {
          type: 'bar',
          data: {
            labels: ['เด็กแว้น', 'ยาเสพติด', 'คนคลุ้มคลั่ง', 'ความรุนแรงครอบครัว'],
            datasets: [
              { label: 'รับแจ้ง', data: ['streetRacingReported', 'drugReported', 'mentalReported', 'domesticReported'].map(sumField), backgroundColor: SUMMARY_CHART_COLORS.navySoft, borderRadius: 6 },
              { label: 'แก้ไขแล้ว', data: ['streetRacingResolved', 'drugResolved', 'mentalResolved', 'domesticResolved'].map(sumField), backgroundColor: SUMMARY_CHART_COLORS.emerald, borderRadius: 6 }
            ]
          },
          options: buildStandardBarOptions('เรื่อง', true)
        };
      }
    } else if (fk === 'FORM_4') {
      pTitle = `จำนวนคนคลุ้มคลั่งแยกประเภท — ${bureauName}`;
      pConfig = {
        type: 'bar',
        data: {
          labels: divLabels,
          datasets: [
            { label: 'การใช้ยา', data: rows.map(r => getD(r, 'medicine')), backgroundColor: '#0EA5E9', borderRadius: 3 },
            { label: 'สารเสพติด', data: rows.map(r => getD(r, 'drugs')), backgroundColor: '#E11D48', borderRadius: 3 },
            { label: 'ดื่มสุรา', data: rows.map(r => getD(r, 'alcohol')), backgroundColor: '#F59E0B', borderRadius: 3 },
            { label: 'จิตเวช', data: rows.map(r => getD(r, 'psychiatric')), backgroundColor: '#4F46E5', borderRadius: 3 }
          ]
        },
        options: buildStandardBarOptions('คน', false, true)
      };
      sTitle = `สัดส่วนประเภทคนคลุ้มคลั่ง (4 ประเภท) — ${bureauName}`;
      sConfig = {
        type: 'doughnut',
        data: { labels: ['การใช้ยา', 'สารเสพติด', 'ดื่มสุรา', 'จิตเวช'], datasets: [{ data: ['medicine', 'drugs', 'alcohol', 'psychiatric'].map(sumField), backgroundColor: ['#0EA5E9', '#E11D48', '#F59E0B', '#4F46E5'] }] },
        options: buildDoughnutOptions('คน')
      };
    } else if (fk === 'FORM_7') {
      pTitle = `ขึ้นทะเบียนบุคคลคลุ้มคลั่ง (เอกสารแนบ 2) — ${bureauName}`;
      pConfig = {
        type: 'bar',
        data: {
          labels: divLabels,
          datasets: [
            { label: 'จิตเวช: รักษาต่อเนื่อง', data: rows.map(r => getD(r, 'psychTreated')), backgroundColor: '#10B981', borderRadius: 3 },
            { label: 'จิตเวช: ไม่รักษา', data: rows.map(r => getD(r, 'psychUntreated')), backgroundColor: '#4F46E5', borderRadius: 3 },
            { label: 'ยาเสพติด: บำบัดต่อเนื่อง', data: rows.map(r => getD(r, 'drugTreated')), backgroundColor: '#0EA5E9', borderRadius: 3 },
            { label: 'ยาเสพติด: ไม่บำบัด', data: rows.map(r => getD(r, 'drugUntreated')), backgroundColor: '#E11D48', borderRadius: 3 }
          ]
        },
        options: buildStandardBarOptions('คน', false, true)
      };
      sTitle = `สัดส่วนบุคคลคลุ้มคลั่งแยกประเภท — ${bureauName}`;
      sConfig = {
        type: 'doughnut',
        data: {
          labels: ['จิตเวช (รักษา/กินยา)', 'จิตเวช (ไม่รักษา)', 'ยาเสพติด (บำบัด/กินยา)', 'ยาเสพติด (ไม่บำบัด)'],
          datasets: [{ data: ['psychTreated', 'psychUntreated', 'drugTreated', 'drugUntreated'].map(sumField), backgroundColor: ['#10B981', '#4F46E5', '#0EA5E9', '#E11D48'] }]
        },
        options: buildDoughnutOptions('คน')
      };
    } else if (fk === 'FORM_5') {
      pTitle = `ยอดพื้นที่สื่อ Social Media 5 ช่องทาง — ${bureauName}`;
      pConfig = {
        type: 'bar',
        data: {
          labels: divLabels,
          datasets: [
            { label: 'Facebook', data: rows.map(r => getD(r, 'fb')), backgroundColor: '#2563EB', borderRadius: 3 },
            { label: 'Instagram', data: rows.map(r => getD(r, 'ig')), backgroundColor: '#EC4899', borderRadius: 3 },
            { label: 'TikTok', data: rows.map(r => getD(r, 'tiktok')), backgroundColor: '#0F1F4B', borderRadius: 3 },
            { label: 'LINE official', data: rows.map(r => getD(r, 'lineOfficial')), backgroundColor: '#10B981', borderRadius: 3 },
            { label: 'อื่น ๆ', data: rows.map(r => getD(r, 'other')), backgroundColor: '#F59E0B', borderRadius: 3 }
          ]
        },
        options: buildStandardBarOptions('โพสต์', false, true)
      };
      sTitle = `สัดส่วน 5 ช่องทาง Social Media — ${bureauName}`;
      sConfig = {
        type: 'doughnut',
        data: { labels: ['Facebook', 'Instagram', 'TikTok', 'LINE official', 'อื่น ๆ'], datasets: [{ data: ['fb', 'ig', 'tiktok', 'lineOfficial', 'other'].map(sumField), backgroundColor: ['#2563EB', '#EC4899', '#0F1F4B', '#10B981', '#F59E0B'] }] },
        options: buildDoughnutOptions('โพสต์')
      };
    } else {
      const pKey = formDef.primaryMetricKey || 'total';
      const vals = rows.map(r => getD(r, pKey));
      pConfig = {
        type: 'bar',
        data: { labels: divLabels, datasets: [{ label: `${formDef.short} (${unit})`, data: vals, backgroundColor: SUMMARY_CHART_COLORS.navySoft, borderRadius: 6 }] },
        options: buildStandardBarOptions(unit, false)
      };
      sTitle = `สัดส่วนราย บก./ภ.จว. — ${bureauName}`;
      sConfig = {
        type: 'doughnut',
        data: { labels: divLabels, datasets: [{ data: vals, backgroundColor: SUMMARY_CHART_COLORS.multi.slice(0, divLabels.length) }] },
        options: buildDoughnutOptions(unit)
      };
    }

    return { pTitle, pSub: hintSub, pConfig, sTitle, sSub, sBadge, sConfig };
  }

  // ------------------------------------------------------------------------
  // กลุ่ม B: ฟอร์มรายสถานี / บัญชีรายชื่อเดิม (1.2, เอกสาร 1-1, เอกสาร 1-2)
  // ------------------------------------------------------------------------
  if (fk === 'FORM_1_2' || fk === 'FORM_TAMBON' || fk === 'FORM_WORKGROUP') {
    const bucket = {};
    const orderedLabels = stdDivs.slice();
    stdDivs.forEach(d => { bucket[d] = { count: 0, done: 0, pending: 0, extra: 0 }; });
    const getB = (rawDiv) => {
      const lbl = matchDivisionLabelToStd(rawDiv, stdDivs);
      if (!bucket[lbl]) {
        bucket[lbl] = { count: 0, done: 0, pending: 0, extra: 0 };
        orderedLabels.push(lbl);
      }
      return bucket[lbl];
    };

    if (fk === 'FORM_1_2') {
      const stationCounts = {};
      safeGetForm12ActiveRows(bureauName).forEach(r => {
        getB(r.division).count++;
        const stName = String(r.station || '').trim() || '(ไม่ระบุ สน./สภ.)';
        stationCounts[stName] = (stationCounts[stName] || 0) + 1;
      });
      const vals = orderedLabels.map(d => bucket[d].count);
      const topStations = Object.entries(stationCounts).sort((a, b) => b[1] - a[1]).slice(0, 8);
      return {
        pTitle: `บัญชีรายชื่อตำรวจเกษียณฯ แยกราย บก./ภ.จว. — ${bureauName}`,
        pSub: `รวม ${vals.reduce((a, b) => a + b, 0).toLocaleString()} คน ในสังกัด ${bureauName}`,
        pConfig: {
          type: 'bar',
          data: { labels: orderedLabels, datasets: [{ label: 'จำนวนรายชื่อ (คน)', data: vals, backgroundColor: SUMMARY_CHART_COLORS.navySoft, borderRadius: 6 }] },
          options: buildStandardBarOptions('คน', false)
        },
        sTitle: topStations.length ? `อันดับ สน./สภ. ที่มีรายชื่อสูงสุดใน ${bureauName}` : `สัดส่วนราย บก./ภ.จว. — ${bureauName}`,
        sSub: `เจาะลึกเฉพาะ ${bureauName}`,
        sBadge: bureauName,
        sConfig: topStations.length
          ? { type: 'bar', data: { labels: topStations.map(x => x[0]), datasets: [{ label: 'จำนวน (คน)', data: topStations.map(x => x[1]), backgroundColor: SUMMARY_CHART_COLORS.multi.slice(0, topStations.length), borderRadius: 6 }] }, options: buildStandardBarOptions('คน', true) }
          : { type: 'doughnut', data: { labels: orderedLabels, datasets: [{ data: vals, backgroundColor: SUMMARY_CHART_COLORS.multi.slice(0, orderedLabels.length) }] }, options: buildDoughnutOptions('คน') }
      };
    }

    const isTambon = (fk === 'FORM_TAMBON');
    const rawList = isTambon ? safeGetTambonActiveRows(bureauName) : safeGetWorkgroupActiveRows(bureauName);
    let totDone = 0, totPend = 0;
    rawList.forEach(r => {
      const b = getB(r.division);
      b.count++;
      const st = String(r.orderStatus || '').trim();
      if (st.includes('ดำเนินการแล้ว')) { b.done++; totDone++; }
      else if (st.includes('อยู่ระหว่าง')) { b.pending++; totPend++; }
    });

    return {
      pTitle: `${isTambon ? 'เอกสาร 1-1 ตำรวจประจำตำบล' : 'เอกสาร 1-2 คณะทำงานฯ'} — แยกราย บก./ภ.จว. (${bureauName})`,
      pSub: `ดำเนินการแล้ว ${totDone} สถานี • อยู่ระหว่างดำเนินการ ${totPend} สถานี`,
      pConfig: {
        type: 'bar',
        data: {
          labels: orderedLabels,
          datasets: [
            { label: 'ดำเนินการแล้ว (สถานี)', data: orderedLabels.map(d => bucket[d].done), backgroundColor: SUMMARY_CHART_COLORS.emerald, borderRadius: 4 },
            { label: 'อยู่ระหว่างดำเนินการ (สถานี)', data: orderedLabels.map(d => bucket[d].pending), backgroundColor: SUMMARY_CHART_COLORS.amber, borderRadius: 4 }
          ]
        },
        options: buildStandardBarOptions('สถานี', false, true)
      },
      sTitle: `ความคืบหน้าการออกคำสั่ง — เฉพาะ ${bureauName}`,
      sSub: `รวมทั้งหมด ${rawList.length.toLocaleString()} สถานี`,
      sBadge: bureauName,
      sConfig: {
        type: 'doughnut',
        data: { labels: ['ดำเนินการแล้ว', 'อยู่ระหว่างดำเนินการ'], datasets: [{ data: [totDone, totPend], backgroundColor: ['#10B981', '#F59E0B'] }] },
        options: buildDoughnutOptions('สถานี')
      }
    };
  }

  // ------------------------------------------------------------------------
  // กลุ่ม C: เอกสารโครงการฯ รายละเอียด (4-2, 5, 7, 9-2, 9-3, 11-1, 11-2, 12.1–12.3, 10, 13, 18-5)
  // ------------------------------------------------------------------------
  const pInfo = getLiveProjectPayloadForBureau(formDef, bureauName);
  const p = pInfo.payload || {};

  // กรณีเอกสารแถวคงที่ระดับ บช. (DOC_10, DOC_18_5, DOC_13) -> แสดงรายละเอียดกิจกรรมเฉพาะ บช. นั้น
  if (fk === 'DOC_10') {
    const f = p.fields || {};
    const participants = [
      Number(f.copCitizens || 0), Number(f.trainedOfficers || 0), Number(f.dareStudents || 0),
      Number(f.cptedCitizens || 0), Number(f.guardPersons || 0)
    ];
    const times = [Number(f.copTimes || 0), Number(f.dareTimes || 0), Number(f.cptedTimes || 0)];
    return {
      pTitle: `เอกสาร 10: ผู้เข้าร่วมกิจกรรม 5 กลุ่มเป้าหมาย — เฉพาะ ${bureauName}`,
      pSub: `งบประมาณ ${fmtBaht(f.budgetAmount || 0)} บาท • แผนฯ: ${f.planStatus || '-'}`,
      pConfig: {
        type: 'bar',
        data: { labels: ['ปชช. X-Ray/COP', 'อบรม จนท. COP', 'นักเรียน D.A.R.E', 'ปชช. CPTED', 'เครือข่าย รปภ.'], datasets: [{ label: 'จำนวน (คน/นาย)', data: participants, backgroundColor: SUMMARY_CHART_COLORS.multi.slice(0, 5), borderRadius: 6 }] },
        options: buildStandardBarOptions('คน', false)
      },
      sTitle: `จำนวนครั้งการดำเนินกิจกรรม 3 ด้าน — ${bureauName}`,
      sSub: getPeriodLabelThaiJS(pk),
      sBadge: bureauName,
      sConfig: {
        type: 'doughnut',
        data: { labels: ['X-Ray / COP', 'ครู D.A.R.E', 'พัฒนาภูมิทัศน์ CPTED'], datasets: [{ data: times, backgroundColor: ['#1B316B', '#2563EB', '#10B981'] }] },
        options: buildDoughnutOptions('ครั้ง')
      }
    };
  }

  if (fk === 'DOC_18_5') {
    const fixed = Array.isArray(p.rows) ? p.rows : [];
    const labels5 = ['กิจกรรม 1', 'กิจกรรม 2', 'กิจกรรม 3', 'กิจกรรม 4', 'กิจกรรม 5'];
    const timesArr = labels5.map((_, i) => Number((fixed[i] && fixed[i].times) || 0));
    const personsArr = labels5.map((_, i) => Number((fixed[i] && fixed[i].persons) || 0));
    return {
      pTitle: `เอกสาร 18-5: ผลการปฏิบัติ 5 กิจกรรมตำบลชายแดน — เฉพาะ ${bureauName}`,
      pSub: pInfo.isNA ? 'สถานะหน่วย: ไม่มีพื้นที่ชายแดน (N/A)' : `รวม ${timesArr.reduce((a, b) => a + b, 0).toLocaleString()} ครั้ง • ${personsArr.reduce((a, b) => a + b, 0).toLocaleString()} คน`,
      pConfig: {
        type: 'bar',
        data: { labels: labels5, datasets: [{ label: 'จำนวนครั้ง', data: timesArr, backgroundColor: SUMMARY_CHART_COLORS.navySoft, borderRadius: 6 }] },
        options: buildStandardBarOptions('ครั้ง', false)
      },
      sTitle: `จำนวนประชาชนร่วม 5 กิจกรรม — ${bureauName}`,
      sSub: getPeriodLabelThaiJS(pk),
      sBadge: bureauName,
      sConfig: {
        type: 'bar',
        data: { labels: labels5, datasets: [{ label: 'จำนวนคน', data: personsArr, backgroundColor: SUMMARY_CHART_COLORS.emerald, borderRadius: 6 }] },
        options: buildStandardBarOptions('คน', true)
      }
    };
  }

  // เอกสารโครงการฯ ที่มีรายชื่อ บก./ภ.จว. ในตารางรายละเอียด
  const orderedLabels = stdDivs.slice();
  const divMap = {};
  stdDivs.forEach(d => { divMap[d] = {}; });
  const touchDiv = (rawName) => {
    const lbl = matchDivisionLabelToStd(rawName, stdDivs);
    if (!divMap[lbl]) {
      divMap[lbl] = {};
      orderedLabels.push(lbl);
    }
    return divMap[lbl];
  };
  const addNum = (obj, k, v) => { obj[k] = (obj[k] || 0) + (Number(v || 0) || 0); };

  const rows = Array.isArray(p.rows) ? p.rows : [];
  const pRows = Array.isArray(p.primaryRows) ? p.primaryRows : [];
  const sRows = Array.isArray(p.secondaryRows) ? p.secondaryRows : [];

  if (fk === 'DOC_4_2' || fk === 'DOC_9_2') {
    const is42 = (fk === 'DOC_4_2');
    let done = 0, notDone = 0;
    rows.forEach(r => {
      const m = touchDiv(r.division);
      addNum(m, 'cnt', is42 ? r.volunteerCount : r.trainedCount);
      const st = String(is42 ? r.orderStatus : r.crimesStatus || '').trim();
      if (st === 'ดำเนินการแล้ว') done++;
      else if (st === 'ยังไม่ดำเนินการ') notDone++;
    });
    const vals = orderedLabels.map(d => divMap[d].cnt || 0);
    return {
      pTitle: `${formDef.short} — แยกราย บก./ภ.จว. (${bureauName})`,
      pSub: `รวม ${vals.reduce((a, b) => a + b, 0).toLocaleString()} คน ในสังกัด ${bureauName}`,
      pConfig: {
        type: 'bar',
        data: { labels: orderedLabels, datasets: [{ label: 'จำนวน (คน)', data: vals, backgroundColor: SUMMARY_CHART_COLORS.navySoft, borderRadius: 6 }] },
        options: buildStandardBarOptions('คน', false)
      },
      sTitle: `${is42 ? 'สถานะคำสั่งมอบหมายหน้าที่' : 'สถานะบันทึก CRIMES'} — ${bureauName}`,
      sSub: `จำนวนสถานีที่บันทึกใน ${bureauName}`,
      sBadge: bureauName,
      sConfig: {
        type: 'doughnut',
        data: { labels: ['ดำเนินการแล้ว', 'ยังไม่ดำเนินการ'], datasets: [{ data: [done, notDone], backgroundColor: ['#10B981', '#E11D48'] }] },
        options: buildDoughnutOptions('สถานี')
      }
    };
  }

  if (fk === 'DOC_5') {
    const totals5 = [0, 0, 0, 0, 0];
    const keys5 = ['adminInfo', 'localLeaderInfo', 'landmarkInfo', 'otherInfo', 'meetingStatus'];
    rows.forEach(r => {
      const m = touchDiv(r.division);
      let score = 0;
      keys5.forEach((k, idx) => {
        if (String(r[k] || '').trim() === 'มี') { score++; totals5[idx]++; }
      });
      m.score = score;
    });
    return {
      pTitle: `เอกสาร 5 บูรณาการภาคี (ครบกี่ด้านจาก 5) — ${bureauName}`,
      pSub: `แสดงจำนวนด้านที่มีข้อมูลครบในแต่ละ บก./ภ.จว. ของ ${bureauName}`,
      pConfig: {
        type: 'bar',
        data: { labels: orderedLabels, datasets: [{ label: 'จำนวนด้านที่มีข้อมูล (เต็ม 5)', data: orderedLabels.map(d => divMap[d].score || 0), backgroundColor: SUMMARY_CHART_COLORS.emerald, borderRadius: 6 }] },
        options: buildStandardBarOptions('ด้าน', false)
      },
      sTitle: `ความครบถ้วน 5 ด้าน — เฉพาะ ${bureauName}`,
      sSub: `จำนวน บก./ภ.จว. ที่มีข้อมูล`,
      sBadge: bureauName,
      sConfig: {
        type: 'bar',
        data: { labels: ['ฝ่ายปกครอง', 'ผู้นำท้องถิ่น', 'สถานที่สำคัญ', 'ข้อมูลสำคัญอื่นๆ', 'ประชุมรับทราบปัญหา'], datasets: [{ label: 'จำนวน บก.', data: totals5, backgroundColor: SUMMARY_CHART_COLORS.multi.slice(0, 5), borderRadius: 6 }] },
        options: buildStandardBarOptions('หน่วย', true)
      }
    };
  }

  if (fk === 'DOC_7') {
    let totRep = 0, totUnrep = 0;
    rows.forEach(r => {
      const m = touchDiv(r.division);
      const t = Number(r.totalStations || 0) || 0;
      const rep = Number(r.reportedStations || 0) || 0;
      const unrep = Math.max(0, t - rep);
      addNum(m, 'rep', rep);
      addNum(m, 'unrep', unrep);
      totRep += rep; totUnrep += unrep;
    });
    return {
      pTitle: `เอกสาร 7 ตรวจเยี่ยมชุมชน (รายงาน vs ไม่รายงาน) — ${bureauName}`,
      pSub: `รายงานแล้ว ${totRep} สถานี • ไม่รายงาน ${totUnrep} สถานี`,
      pConfig: {
        type: 'bar',
        data: {
          labels: orderedLabels,
          datasets: [
            { label: 'รายงานแล้ว (สถานี)', data: orderedLabels.map(d => divMap[d].rep || 0), backgroundColor: SUMMARY_CHART_COLORS.emerald, borderRadius: 4 },
            { label: 'ไม่รายงาน (สถานี)', data: orderedLabels.map(d => divMap[d].unrep || 0), backgroundColor: SUMMARY_CHART_COLORS.rose, borderRadius: 4 }
          ]
        },
        options: buildStandardBarOptions('สถานี', false, true)
      },
      sTitle: `สัดส่วนสถานีที่รายงาน — เฉพาะ ${bureauName}`,
      sSub: `ภาพรวมในสังกัด ${bureauName}`,
      sBadge: bureauName,
      sConfig: {
        type: 'doughnut',
        data: { labels: ['รายงานแล้ว', 'ไม่รายงาน'], datasets: [{ data: [totRep, totUnrep], backgroundColor: ['#10B981', '#E11D48'] }] },
        options: buildDoughnutOptions('สถานี')
      }
    };
  }

  if (fk === 'DOC_9_3') {
    let tApp = 0, tAtt = 0, tAbs = 0, tPas = 0;
    rows.forEach(r => {
      const m = touchDiv(r.division);
      addNum(m, 'app', r.applicants); addNum(m, 'pas', r.passed);
      tApp += Number(r.applicants || 0) || 0; tAtt += Number(r.attended || 0) || 0;
      tAbs += Number(r.absent || 0) || 0; tPas += Number(r.passed || 0) || 0;
    });
    return {
      pTitle: `เอกสาร 9-3 ฝึกอบรมภาคีฯ (สมัคร vs ผ่านอบรม) — ${bureauName}`,
      pSub: `ผ่านการฝึกอบรมรวม ${tPas.toLocaleString()} คน จากผู้สมัคร ${tApp.toLocaleString()} คน`,
      pConfig: {
        type: 'bar',
        data: {
          labels: orderedLabels,
          datasets: [
            { label: 'ผู้สมัคร (คน)', data: orderedLabels.map(d => divMap[d].app || 0), backgroundColor: SUMMARY_CHART_COLORS.slate, borderRadius: 5 },
            { label: 'ผ่านการฝึกอบรม (คน)', data: orderedLabels.map(d => divMap[d].pas || 0), backgroundColor: SUMMARY_CHART_COLORS.emerald, borderRadius: 5 }
          ]
        },
        options: buildStandardBarOptions('คน', false)
      },
      sTitle: `ภาพรวมการฝึกอบรม 4 ตัวชี้วัด — ${bureauName}`,
      sSub: `เฉพาะสังกัด ${bureauName}`,
      sBadge: bureauName,
      sConfig: {
        type: 'bar',
        data: { labels: ['ผู้สมัคร', 'เข้ารับการฝึก', 'ไม่เข้ารับการฝึก', 'ผ่านการฝึกอบรม'], datasets: [{ label: 'จำนวน (คน)', data: [tApp, tAtt, tAbs, tPas], backgroundColor: ['#1B316B', '#2563EB', '#E11D48', '#10B981'], borderRadius: 6 }] },
        options: buildStandardBarOptions('คน', true)
      }
    };
  }

  if (fk === 'DOC_11_1') {
    const duty6 = [0, 0, 0, 0, 0, 0];
    const d6Keys = ['dutyPatrol', 'dutyTraffic', 'dutyCommunity', 'dutyInvestigator', 'dutyAdmin', 'dutyOther'];
    pRows.forEach(r => {
      const m = touchDiv(r.division);
      addNum(m, 'ret', r.retiredCount);
      d6Keys.forEach((k, idx) => { duty6[idx] += Number(r[k] || 0) || 0; });
    });
    sRows.forEach(r => {
      const m = touchDiv(r.division);
      addNum(m, 'net', r.networkCount);
    });
    return {
      pTitle: `เอกสาร 11-1 ตร.เกษียณฯ vs ภาคีเครือข่ายฯ — ${bureauName}`,
      pSub: `เปรียบเทียบราย บก./ภ.จว. ในสังกัด ${bureauName}`,
      pConfig: {
        type: 'bar',
        data: {
          labels: orderedLabels,
          datasets: [
            { label: 'ตร.เกษียณจิตอาสา (คน)', data: orderedLabels.map(d => divMap[d].ret || 0), backgroundColor: SUMMARY_CHART_COLORS.navySoft, borderRadius: 5 },
            { label: 'ภาคีเครือข่ายฯ (คน)', data: orderedLabels.map(d => divMap[d].net || 0), backgroundColor: SUMMARY_CHART_COLORS.emerald, borderRadius: 5 }
          ]
        },
        options: buildStandardBarOptions('คน', false)
      },
      sTitle: `หน้าที่ตำรวจเกษียณจิตอาสา (6 ด้าน) — ${bureauName}`,
      sSub: getPeriodLabelThaiJS(pk),
      sBadge: bureauName,
      sConfig: {
        type: 'bar',
        data: { labels: ['สายตรวจ', 'จราจร', 'ชมส.', 'ผู้ช่วย พงส.', 'ธุรการ', 'อื่น ๆ'], datasets: [{ label: 'จำนวน', data: duty6, backgroundColor: SUMMARY_CHART_COLORS.multi.slice(0, 6), borderRadius: 6 }] },
        options: buildStandardBarOptions('คน', true)
      }
    };
  }

  if (fk === 'DOC_11_2') {
    const tot4 = [0, 0, 0, 0];
    rows.forEach(r => {
      const m = touchDiv(r.division);
      addNum(m, 's1', r.serviceTimes); addNum(m, 's2', r.tipOffTimes);
      addNum(m, 's3', r.coordTimes); addNum(m, 's4', r.otherTimes);
      tot4[0] += Number(r.serviceTimes || 0) || 0; tot4[1] += Number(r.tipOffTimes || 0) || 0;
      tot4[2] += Number(r.coordTimes || 0) || 0; tot4[3] += Number(r.otherTimes || 0) || 0;
    });
    return {
      pTitle: `เอกสาร 11-2 ผลปฏิบัติ อสตบ. 4 ด้าน — ${bureauName}`,
      pSub: `รวมทั้งหมด ${tot4.reduce((a, b) => a + b, 0).toLocaleString()} ครั้ง`,
      pConfig: {
        type: 'bar',
        data: {
          labels: orderedLabels,
          datasets: [
            { label: 'บริการฯ', data: orderedLabels.map(d => divMap[d].s1 || 0), backgroundColor: '#2563EB', borderRadius: 3 },
            { label: 'แจ้งเบาะแส', data: orderedLabels.map(d => divMap[d].s2 || 0), backgroundColor: '#E11D48', borderRadius: 3 },
            { label: 'ประสานชุมชน', data: orderedLabels.map(d => divMap[d].s3 || 0), backgroundColor: '#10B981', borderRadius: 3 },
            { label: 'อื่น ๆ', data: orderedLabels.map(d => divMap[d].s4 || 0), backgroundColor: '#F59E0B', borderRadius: 3 }
          ]
        },
        options: buildStandardBarOptions('ครั้ง', false, true)
      },
      sTitle: `สัดส่วนผลการปฏิบัติ อสตบ. 4 ด้าน — ${bureauName}`,
      sSub: getPeriodLabelThaiJS(pk),
      sBadge: bureauName,
      sConfig: {
        type: 'doughnut',
        data: { labels: ['บริการ/อำนวยความสะดวก', 'แจ้งเบาะแส', 'ประสานแก้ไขชุมชน', 'อื่น ๆ'], datasets: [{ data: tot4, backgroundColor: ['#2563EB', '#E11D48', '#10B981', '#F59E0B'] }] },
        options: buildDoughnutOptions('ครั้ง')
      }
    };
  }

  if (fk === 'DOC_12_1' || fk === 'DOC_12_2' || fk === 'DOC_12_3') {
    const srcName = fk === 'DOC_12_1' ? 'อปท.' : (fk === 'DOC_12_2' ? 'ภาคเอกชน' : 'ชุมชน');
    let mTarget = 0, mDone = 0;
    rows.forEach(r => {
      const m = touchDiv(r.unitName);
      addNum(m, 'req', r.budgetRequested);
      addNum(m, 'rec', r.budgetReceived);
      mTarget += Number(r.mouTarget || 0) || 0;
      mDone += Number(r.mouDone || 0) || 0;
    });
    const recArr = orderedLabels.map(d => divMap[d].rec || 0);
    return {
      pTitle: `งบสนับสนุนจาก${srcName} (ขอรับ vs ได้รับ) — ${bureauName}`,
      pSub: `หน่วย: บาท • แยกราย บก./ภ.จว. ในสังกัด ${bureauName}`,
      pConfig: {
        type: 'bar',
        data: {
          labels: orderedLabels,
          datasets: [
            { label: 'ขอรับการสนับสนุน (บาท)', data: orderedLabels.map(d => divMap[d].req || 0), backgroundColor: SUMMARY_CHART_COLORS.slate, borderRadius: 5 },
            { label: 'ได้รับการสนับสนุน (บาท)', data: recArr, backgroundColor: SUMMARY_CHART_COLORS.emerald, borderRadius: 5 }
          ]
        },
        options: buildStandardBarOptions('บาท', false)
      },
      sTitle: fk === 'DOC_12_1' ? `ความคืบหน้าจัดทำ MOU กับ อปท. — ${bureauName}` : `สัดส่วนงบที่ได้รับจาก${srcName} — ${bureauName}`,
      sSub: getPeriodLabelThaiJS(pk),
      sBadge: bureauName,
      sConfig: fk === 'DOC_12_1'
        ? { type: 'doughnut', data: { labels: ['จัดทำ MOU แล้ว', 'คงเหลือเป้าหมาย'], datasets: [{ data: [mDone, Math.max(0, mTarget - mDone)], backgroundColor: ['#10B981', '#CBD5E1'] }] }, options: buildDoughnutOptions('แห่ง') }
        : { type: 'doughnut', data: { labels: orderedLabels, datasets: [{ data: recArr, backgroundColor: SUMMARY_CHART_COLORS.multi.slice(0, orderedLabels.length) }] }, options: buildDoughnutOptions('บาท') }
    };
  }

  return null;
}

// ==========================================================================
// 4. กราฟสรุปข้อมูล (Chart.js 2 ชุด) ครบทั้ง 27 แบบฟอร์ม + คลิกแท่งเจาะราย บก.
// ==========================================================================
function destroySummaryCharts() {
  if (!STATE.charts) STATE.charts = { primary: null, secondary: null };
  if (STATE.charts.primary) { try { STATE.charts.primary.destroy(); } catch (e) {} STATE.charts.primary = null; }
  if (STATE.charts.secondary) { try { STATE.charts.secondary.destroy(); } catch (e) {} STATE.charts.secondary = null; }
}

function renderSummaryCharts() {
  if (typeof Chart === 'undefined') return;
  const c1El = document.getElementById('summaryChartPrimary');
  const c2El = document.getElementById('summaryChartSecondary');
  if (!c1El || !c2El) return;

  installSummaryChartBureauTabHooks();
  destroySummaryCharts();

  const formDef = getActiveSummaryFormDef();
  if (!formDef) return;
  const fk = formDef.key;
  const unit = formDef.unit || 'รายการ';
  const labelsUnits = getTargetUnitsForFormJS(fk);
  const drillBureau = getSummaryChartDrillBureau(formDef);

  renderSummaryChartDrillHeaderUI(formDef, drillBureau);

  // ------------------------------------------------------------------------
  // โหมดที่ 1: เจาะลึกราย บก./ภ.จว. เมื่อมีการเลือก บช. (เช่น บช.น. -> บก.น.1–9)
  // ------------------------------------------------------------------------
  if (drillBureau) {
    const drillCfg = buildBureauDrillChartConfigs(formDef, drillBureau);
    if (drillCfg && drillCfg.pConfig) {
      c1El.classList.remove('chart-canvas-clickable');
      setElText('chartPrimaryTitle', drillCfg.pTitle);
      setElText('chartPrimarySub', drillCfg.pSub);
      setElText('chartPrimaryBadge', drillBureau);
      setElText('chartSecondaryTitle', drillCfg.sTitle);
      setElText('chartSecondarySub', drillCfg.sSub);
      setElText('chartSecondaryBadge', drillCfg.sBadge || drillBureau);

      try { STATE.charts.primary = new Chart(c1El.getContext('2d'), drillCfg.pConfig); } catch (e) {}
      if (drillCfg.sConfig) {
        try { STATE.charts.secondary = new Chart(c2El.getContext('2d'), drillCfg.sConfig); } catch (e) {}
      }
      if (window.EnterpriseUI && typeof window.EnterpriseUI.syncCharts === 'function') {
        setTimeout(window.EnterpriseUI.syncCharts, 40);
      }
      if (['FORM_2', 'FORM_3', 'FORM_4', 'FORM_5', 'FORM_7'].includes(fk)) {
        renderSummaryExtraPanel(formDef);
      }
      return;
    }
  }

  // ------------------------------------------------------------------------
  // โหมดที่ 2: ภาพรวมทุกกองบัญชาการ (10 บช.) — คลิกแท่งกราฟเพื่อเจาะราย บก. ได้ทันที!
  // ------------------------------------------------------------------------
  const valsUnits = labelsUnits.map(u => getSummaryPrimaryValueForBureau(u, formDef));
  const canClickDrill = canSummaryChartDrillDown(formDef);

  let pTitle = `เปรียบเทียบ${formDef.short} รายหน่วย (${labelsUnits.length} หน่วย)`;
  let pSub = canClickDrill
    ? `หน่วย: ${unit} • คลิกแท่งกราฟของ บช. เพื่อเจาะดูระดับ บก./ภ.จว. ได้ทันที`
    : `หน่วย: ${unit} • อัปเดตสดตามข้อมูลในระบบ`;
  let pBadge = `${labelsUnits.length} หน่วย`;

  let primaryConfig = {
    type: 'bar',
    data: {
      labels: labelsUnits,
      datasets: [{ label: `ยอดรวม (${unit})`, data: valsUnits, backgroundColor: SUMMARY_CHART_COLORS.navySoft, borderRadius: 6 }]
    },
    options: buildStandardBarOptions(unit, false)
  };

  if (fk === 'FORM_1_1') {
    pTitle = 'เปรียบเทียบจำนวนตำรวจเกษียณจิตอาสา (เดิม) vs (ใหม่) แยกราย บช.';
    pSub = 'สีเทา = เดิม • สีน้ำเงิน = ใหม่ (คลิกแท่ง บช. เพื่อเจาะดูราย บก./ภ.จว.)';
    pBadge = 'เดิม vs ใหม่';
    primaryConfig = {
      type: 'bar',
      data: {
        labels: labelsUnits,
        datasets: [
          { label: 'จำนวน (เดิม)', data: labelsUnits.map(u => getUnitColVal(u, 'prevCount')), backgroundColor: SUMMARY_CHART_COLORS.slate, borderRadius: 6 },
          { label: 'จำนวน (ใหม่)', data: valsUnits, backgroundColor: SUMMARY_CHART_COLORS.navySoft, borderRadius: 6 }
        ]
      },
      options: buildStandardBarOptions('คน', false)
    };
  } else if (fk === 'FORM_2' || fk === 'FORM_3') {
    const doneCol = (formDef.columns || []).find(c => c.key === 'resolved');
    const doneArr = labelsUnits.map(u => {
      const d = (STATE.summaryDraft && STATE.summaryDraft[u]) ? STATE.summaryDraft[u] : {};
      return (doneCol && doneCol.type === 'computed') ? computeSummaryColumnValue(d, doneCol) : (Number(d.resolved || 0) || 0);
    });
    pTitle = fk === 'FORM_3' ? 'เปรียบเทียบรับแจ้งรวม vs แก้ไขแล้วรวม (4 ด้าน) ราย 10 บช.' : 'เปรียบเทียบยอดรวม vs แก้ไขแล้ว ราย 10 บช.';
    pBadge = 'รับแจ้ง vs แก้ไขแล้ว';
    primaryConfig = {
      type: 'bar',
      data: {
        labels: labelsUnits,
        datasets: [
          { label: 'รับแจ้งรวม (เรื่อง)', data: valsUnits, backgroundColor: SUMMARY_CHART_COLORS.navySoft, borderRadius: 6 },
          { label: 'แก้ไขแล้ว (เรื่อง)', data: doneArr, backgroundColor: SUMMARY_CHART_COLORS.emerald, borderRadius: 6 }
        ]
      },
      options: buildStandardBarOptions('เรื่อง', false)
    };
  } else if (fk === 'FORM_7') {
    pTitle = 'จำนวนบุคคลคลุ้มคลั่งแยกประเภท (จิตเวช / ยาเสพติด) ราย 10 บช.';
    pSub = 'คลิกแท่ง บช. เพื่อเจาะดูระดับ บก./ภ.จว. ในสังกัด (หน่วย: คน)';
    pBadge = 'เอกสารแนบ 2';
    primaryConfig = {
      type: 'bar',
      data: {
        labels: labelsUnits,
        datasets: [
          { label: 'จิตเวช: รักษา/กินยาต่อเนื่อง', data: labelsUnits.map(u => getUnitColVal(u, 'psychTreated')), backgroundColor: '#10B981', borderRadius: 3 },
          { label: 'จิตเวช: ไม่รักษา/ไม่กินยา', data: labelsUnits.map(u => getUnitColVal(u, 'psychUntreated')), backgroundColor: '#4F46E5', borderRadius: 3 },
          { label: 'ยาเสพติด: บำบัด/กินยาต่อเนื่อง', data: labelsUnits.map(u => getUnitColVal(u, 'drugTreated')), backgroundColor: '#0EA5E9', borderRadius: 3 },
          { label: 'ยาเสพติด: ไม่ได้รับการบำบัด', data: labelsUnits.map(u => getUnitColVal(u, 'drugUntreated')), backgroundColor: '#E11D48', borderRadius: 3 }
        ]
      },
      options: buildStandardBarOptions('คน', false, true)
    };
  } else if (fk === 'FORM_5') {
    pTitle = 'จำนวน Content แยกตาม 5 ช่องทาง Social Media ราย 10 บช.';
    pBadge = '5 ช่องทาง';
    primaryConfig = {
      type: 'bar',
      data: {
        labels: labelsUnits,
        datasets: [
          { label: 'Facebook', data: labelsUnits.map(u => getUnitColVal(u, 'fb')), backgroundColor: '#2563EB', borderRadius: 3 },
          { label: 'Instagram', data: labelsUnits.map(u => getUnitColVal(u, 'ig')), backgroundColor: '#EC4899', borderRadius: 3 },
          { label: 'TikTok', data: labelsUnits.map(u => getUnitColVal(u, 'tiktok')), backgroundColor: '#0F1F4B', borderRadius: 3 },
          { label: 'LINE official', data: labelsUnits.map(u => getUnitColVal(u, 'lineOfficial')), backgroundColor: '#10B981', borderRadius: 3 },
          { label: 'อื่น ๆ', data: labelsUnits.map(u => getUnitColVal(u, 'other')), backgroundColor: '#F59E0B', borderRadius: 3 }
        ]
      },
      options: buildStandardBarOptions('โพสต์', false, true)
    };
  } else if (fk === 'FORM_TAMBON' || fk === 'FORM_WORKGROUP') {
    const fn = (fk === 'FORM_TAMBON') ? safeGetTambonMetrics : safeGetWorkgroupMetrics;
    pTitle = fk === 'FORM_TAMBON' ? 'สถานะคำสั่งแต่งตั้งตำรวจประจำตำบล ราย 10 บช.' : 'สถานะคำสั่งจัดตั้งคณะทำงานขับเคลื่อนฯ ราย 10 บช.';
    pBadge = 'สถานะคำสั่ง';
    primaryConfig = {
      type: 'bar',
      data: {
        labels: labelsUnits,
        datasets: [
          { label: 'ดำเนินการแล้ว (สถานี)', data: labelsUnits.map(u => fn(u).doneCount), backgroundColor: SUMMARY_CHART_COLORS.emerald, borderRadius: 4 },
          { label: 'อยู่ระหว่างดำเนินการ (สถานี)', data: labelsUnits.map(u => fn(u).pendingCount), backgroundColor: SUMMARY_CHART_COLORS.amber, borderRadius: 4 }
        ]
      },
      options: buildStandardBarOptions('สถานี', false, true)
    };
  } else if (fk === 'DOC_7') {
    pTitle = 'สรุปสถานีที่รายงาน vs ไม่รายงานการตรวจเยี่ยมชุมชน ราย 10 บช.';
    pBadge = 'รายงาน vs ไม่รายงาน';
    primaryConfig = {
      type: 'bar',
      data: {
        labels: labelsUnits,
        datasets: [
          { label: 'รายงานแล้ว (สถานี)', data: labelsUnits.map(u => getUnitColVal(u, 'reportedStations')), backgroundColor: SUMMARY_CHART_COLORS.emerald, borderRadius: 4 },
          { label: 'ไม่รายงาน (สถานี)', data: labelsUnits.map(u => getUnitColVal(u, 'unreportedStations')), backgroundColor: SUMMARY_CHART_COLORS.rose, borderRadius: 4 }
        ]
      },
      options: buildStandardBarOptions('สถานี', false, true)
    };
  } else if (fk === 'DOC_8') {
    const sum6 = (STATE.bureauSummaries && STATE.bureauSummaries.DOC_8__6M && STATE.bureauSummaries.DOC_8__6M['รพ.ตร.'])
      ? STATE.bureauSummaries.DOC_8__6M['รพ.ตร.'].data : {};
    const sum12 = (STATE.bureauSummaries && STATE.bureauSummaries.DOC_8__12M && STATE.bureauSummaries.DOC_8__12M['รพ.ตร.'])
      ? STATE.bureauSummaries.DOC_8__12M['รพ.ตร.'].data : {};
    pTitle = 'เปรียบเทียบผู้ร่วมกิจกรรมหน่วยแพทย์เคลื่อนที่ (รพ.ตร.) รอบ 6 เดือน vs 12 เดือน';
    pSub = 'แสดงยอดผู้ร่วมกิจกรรมสะสมของโรงพยาบาลตำรวจ';
    pBadge = 'รพ.ตร.';
    primaryConfig = {
      type: 'bar',
      data: {
        labels: ['รอบ 6 เดือน (ต.ค.69–มี.ค.70)', 'รอบ 12 เดือน (ต.ค.69–ก.ย.70)'],
        datasets: [{
          label: 'ผู้ร่วมกิจกรรม (คน)',
          data: [Number(sum6.participantCount || 0), Number(sum12.participantCount || 0)],
          backgroundColor: [SUMMARY_CHART_COLORS.navySoft, SUMMARY_CHART_COLORS.emerald],
          borderRadius: 8
        }]
      },
      options: buildStandardBarOptions('คน', false)
    };
  } else if (fk === 'DOC_9_3') {
    pTitle = 'เปรียบเทียบผู้สมัคร vs ผู้ผ่านการฝึกอบรมภาคีเครือข่ายฯ ราย 10 บช.';
    pBadge = 'สมัคร vs ผ่านอบรม';
    primaryConfig = {
      type: 'bar',
      data: {
        labels: labelsUnits,
        datasets: [
          { label: 'ผู้สมัคร (คน)', data: labelsUnits.map(u => getUnitColVal(u, 'applicants')), backgroundColor: SUMMARY_CHART_COLORS.slate, borderRadius: 5 },
          { label: 'ผ่านการฝึกอบรม (คน)', data: valsUnits, backgroundColor: SUMMARY_CHART_COLORS.emerald, borderRadius: 5 }
        ]
      },
      options: buildStandardBarOptions('คน', false)
    };
  } else if (fk === 'DOC_11_1') {
    pTitle = 'เปรียบเทียบจำนวนตำรวจเกษียณจิตอาสา vs ภาคีเครือข่ายฯ ราย 10 บช.';
    pBadge = 'ตร.เกษียณ vs ภาคี';
    primaryConfig = {
      type: 'bar',
      data: {
        labels: labelsUnits,
        datasets: [
          { label: 'ตร.เกษียณจิตอาสา (คน)', data: labelsUnits.map(u => getUnitColVal(u, 'retiredTotal')), backgroundColor: SUMMARY_CHART_COLORS.navySoft, borderRadius: 5 },
          { label: 'ภาคีเครือข่ายฯ (คน)', data: labelsUnits.map(u => getUnitColVal(u, 'networkTotal')), backgroundColor: SUMMARY_CHART_COLORS.emerald, borderRadius: 5 }
        ]
      },
      options: buildStandardBarOptions('คน', false)
    };
  } else if (fk === 'DOC_11_2') {
    pTitle = 'ผลการปฏิบัติอาสาสมัครตำรวจบ้าน 4 ด้าน ราย 10 บช.';
    pBadge = '4 ด้าน (ครั้ง)';
    primaryConfig = {
      type: 'bar',
      data: {
        labels: labelsUnits,
        datasets: [
          { label: 'บริการฯ', data: labelsUnits.map(u => getUnitColVal(u, 'serviceTimes')), backgroundColor: '#2563EB', borderRadius: 3 },
          { label: 'แจ้งเบาะแส', data: labelsUnits.map(u => getUnitColVal(u, 'tipOffTimes')), backgroundColor: '#E11D48', borderRadius: 3 },
          { label: 'ประสานชุมชน', data: labelsUnits.map(u => getUnitColVal(u, 'coordTimes')), backgroundColor: '#10B981', borderRadius: 3 },
          { label: 'อื่น ๆ', data: labelsUnits.map(u => getUnitColVal(u, 'otherTimes')), backgroundColor: '#F59E0B', borderRadius: 3 }
        ]
      },
      options: buildStandardBarOptions('ครั้ง', false, true)
    };
  } else if (fk === 'DOC_12_1' || fk === 'DOC_12_2' || fk === 'DOC_12_3') {
    const srcName = fk === 'DOC_12_1' ? 'อปท.' : (fk === 'DOC_12_2' ? 'ภาคเอกชน' : 'ชุมชน');
    pTitle = `งบประมาณขอรับ vs ได้รับการสนับสนุนจาก${srcName} ราย 10 บช.`;
    pSub = 'หน่วย: บาท • คลิกแท่ง บช. เพื่อเจาะดูราย บก./ภ.จว.';
    pBadge = 'งบสนับสนุน (บาท)';
    primaryConfig = {
      type: 'bar',
      data: {
        labels: labelsUnits,
        datasets: [
          { label: 'ขอรับการสนับสนุน (บาท)', data: labelsUnits.map(u => getUnitColVal(u, 'budgetRequested')), backgroundColor: SUMMARY_CHART_COLORS.slate, borderRadius: 5 },
          { label: 'ได้รับการสนับสนุน (บาท)', data: valsUnits, backgroundColor: SUMMARY_CHART_COLORS.emerald, borderRadius: 5 }
        ]
      },
      options: buildStandardBarOptions('บาท', false)
    };
  }

  // ผูกการคลิกที่แท่งกราฟ (Bar Click -> Drill-Down ราย บก./ภ.จว. ทันที)
  if (canClickDrill && primaryConfig && primaryConfig.options) {
    c1El.classList.add('chart-canvas-clickable');
    primaryConfig.options.onClick = (_evt, elements) => {
      if (!elements || !elements.length) return;
      const idx = elements[0].index;
      const clickedUnit = labelsUnits[idx];
      if (clickedUnit && (getDivisionsListForChart(clickedUnit).length > 1 || formDef.detailMode === 'FIXED_DOC10' || formDef.detailMode === 'FIXED_ROWS')) {
        setSummaryChartDrillBureau(clickedUnit, fk);
      }
    };
  } else {
    c1El.classList.remove('chart-canvas-clickable');
  }

  // ---------------- กราฟขวา (Secondary Chart): สัดส่วนองค์ประกอบย่อยภาพรวม ตร. ----------------
  let sTitle = 'สัดส่วนจำแนกตามหมวดหมู่ย่อย';
  let sSub = `ภาพรวมทั้ง ${STATE.orgName}`;
  let sBadge = 'ภาพรวม ตร.';
  let secondaryConfig = null;

  if (fk === 'FORM_1_1') {
    sTitle = 'จำนวนตำรวจเกษียณจิตอาสา จำแนกตาม 6 หน้าที่';
    sBadge = '6 หน้าที่';
    secondaryConfig = {
      type: 'bar',
      data: {
        labels: ['สายตรวจ', 'จราจร', 'ชมส.', 'ผู้ช่วย พงส.', 'ธุรการ', 'อื่น ๆ'],
        datasets: [{ label: 'จำนวน (คน)', data: ['dutyPatrol', 'dutyTraffic', 'dutyCommunity', 'dutyInvestigator', 'dutyAdmin', 'dutyOther'].map(getSummaryColumnTotal), backgroundColor: SUMMARY_CHART_COLORS.multi.slice(0, 6), borderRadius: 6 }]
      },
      options: buildStandardBarOptions('คน', true)
    };
  } else if (fk === 'FORM_1_2') {
    const divCounts = {};
    labelsUnits.forEach(b => safeGetForm12ActiveRows(b).forEach(r => {
      const dName = String(r.division || '').trim() || b;
      divCounts[dName] = (divCounts[dName] || 0) + 1;
    }));
    const topDivs = Object.entries(divCounts).sort((a, b) => b[1] - a[1]).slice(0, 8);
    if (topDivs.length > 0) {
      sTitle = 'อันดับ บก./ภ.จว. ที่มีรายชื่อตำรวจเกษียณฯ สูงสุด';
      sBadge = 'ราย บก./ภ.จว.';
      secondaryConfig = {
        type: 'bar',
        data: { labels: topDivs.map(x => x[0]), datasets: [{ label: 'จำนวน (คน)', data: topDivs.map(x => x[1]), backgroundColor: SUMMARY_CHART_COLORS.multi.slice(0, topDivs.length), borderRadius: 6 }] },
        options: buildStandardBarOptions('คน', true)
      };
    }
  } else if (fk === 'FORM_2') {
    const items12 = (STATE.form2FullItems && STATE.form2FullItems.length) ? STATE.form2FullItems : DEFAULT_FORM_2_ITEMS;
    sTitle = 'สัดส่วนความต้องการของประชาชนทั้ง 12 ข้อ';
    sBadge = '12 ข้อ';
    secondaryConfig = {
      type: 'bar',
      data: { labels: items12.map(it => it.short || ('ข้อ ' + it.no)), datasets: [{ label: 'จำนวน (เรื่อง)', data: items12.map(it => getSummaryColumnTotal(it.key)), backgroundColor: SUMMARY_CHART_COLORS.multi, borderRadius: 5 }] },
      options: buildStandardBarOptions('เรื่อง', true)
    };
  } else if (fk === 'FORM_3') {
    sTitle = 'รับแจ้ง vs แก้ไขแล้ว แยก 4 ด้านเร่งด่วน (ทั้ง ตร.)';
    sBadge = '4 ด้าน';
    secondaryConfig = {
      type: 'bar',
      data: {
        labels: ['เด็กแว้น', 'ยาเสพติด', 'คนคลุ้มคลั่ง', 'ความรุนแรงครอบครัว'],
        datasets: [
          { label: 'รับแจ้ง', data: ['streetRacingReported', 'drugReported', 'mentalReported', 'domesticReported'].map(getSummaryColumnTotal), backgroundColor: SUMMARY_CHART_COLORS.navySoft, borderRadius: 6 },
          { label: 'แก้ไขแล้ว', data: ['streetRacingResolved', 'drugResolved', 'mentalResolved', 'domesticResolved'].map(getSummaryColumnTotal), backgroundColor: SUMMARY_CHART_COLORS.emerald, borderRadius: 6 }
        ]
      },
      options: buildStandardBarOptions('เรื่อง', true)
    };
  } else if (fk === 'FORM_4') {
    sTitle = 'สัดส่วนประเภทคนคลุ้มคลั่ง (4 ประเภท)';
    sBadge = '4 ประเภท';
    secondaryConfig = {
      type: 'doughnut',
      data: { labels: ['การใช้ยา', 'สารเสพติด', 'ดื่มสุรา', 'จิตเวช'], datasets: [{ data: ['medicine', 'drugs', 'alcohol', 'psychiatric'].map(getSummaryColumnTotal), backgroundColor: ['#0EA5E9', '#E11D48', '#F59E0B', '#4F46E5'] }] },
      options: buildDoughnutOptions('คน')
    };
  } else if (fk === 'FORM_7') {
    sTitle = 'สัดส่วนบุคคลคลุ้มคลั่งแยกประเภท (เอกสารแนบ 2)';
    sBadge = 'จิตเวช / ยาเสพติด';
    secondaryConfig = {
      type: 'doughnut',
      data: {
        labels: [
          'จิตเวช (รักษา/กินยาต่อเนื่อง)',
          'จิตเวช (ไม่รักษา/ไม่กินยา)',
          'ยาเสพติด (บำบัด/กินยาต่อเนื่อง)',
          'ยาเสพติด (ไม่ได้รับการบำบัด)'
        ],
        datasets: [{
          data: ['psychTreated', 'psychUntreated', 'drugTreated', 'drugUntreated'].map(getSummaryColumnTotal),
          backgroundColor: ['#10B981', '#4F46E5', '#0EA5E9', '#E11D48']
        }]
      },
      options: buildDoughnutOptions('คน')
    };
  } else if (fk === 'FORM_5') {
    sTitle = 'สัดส่วน Content แยก 5 ช่องทาง Social Media';
    sBadge = '5 ช่องทาง';
    secondaryConfig = {
      type: 'doughnut',
      data: { labels: ['Facebook', 'Instagram', 'TikTok', 'LINE official', 'อื่น ๆ'], datasets: [{ data: ['fb', 'ig', 'tiktok', 'lineOfficial', 'other'].map(getSummaryColumnTotal), backgroundColor: ['#2563EB', '#EC4899', '#0F1F4B', '#10B981', '#F59E0B'] }] },
      options: buildDoughnutOptions('โพสต์')
    };
  } else if (fk === 'FORM_TAMBON' || fk === 'FORM_WORKGROUP') {
    const fn = (fk === 'FORM_TAMBON') ? safeGetTambonMetrics : safeGetWorkgroupMetrics;
    let d = 0, p = 0;
    labelsUnits.forEach(u => { const m = fn(u); d += m.doneCount; p += m.pendingCount; });
    sTitle = 'สัดส่วนความคืบหน้าการออกคำสั่ง (ทั้ง ตร.)';
    sBadge = 'ความคืบหน้า';
    secondaryConfig = {
      type: 'doughnut',
      data: { labels: ['ดำเนินการแล้ว', 'อยู่ระหว่างดำเนินการ'], datasets: [{ data: [d, p], backgroundColor: ['#10B981', '#F59E0B'] }] },
      options: buildDoughnutOptions('สถานี')
    };
  } else if (fk === 'DOC_4_2' || fk === 'DOC_9_2') {
    const is42 = (fk === 'DOC_4_2');
    sTitle = is42 ? 'สถานะการออกคำสั่งมอบหมายหน้าที่' : 'สถานะการบันทึกข้อมูลระบบ CRIMES';
    sBadge = 'สถานะ สน./สภ.';
    secondaryConfig = {
      type: 'doughnut',
      data: {
        labels: ['ดำเนินการแล้ว', 'ยังไม่ดำเนินการ'],
        datasets: [{ data: [getSummaryColumnTotal(is42 ? 'orderDoneCount' : 'crimesDoneCount'), getSummaryColumnTotal(is42 ? 'orderNotDoneCount' : 'crimesNotDoneCount')], backgroundColor: ['#10B981', '#E11D48'] }]
      },
      options: buildDoughnutOptions('สถานี')
    };
  } else if (fk === 'DOC_5') {
    sTitle = 'ความครบถ้วนข้อมูลภาคีเครือข่าย 5 ด้าน (จำนวน บก./ภ.จว.)';
    sBadge = '5 ด้าน';
    secondaryConfig = {
      type: 'bar',
      data: {
        labels: ['ฝ่ายปกครอง', 'ผู้นำท้องถิ่น', 'สถานที่สำคัญ', 'ข้อมูลสำคัญอื่นๆ', 'ประชุมรับทราบปัญหา'],
        datasets: [{ label: 'จำนวน บก./ภ.จว. ที่มี', data: ['hasAdminCount', 'hasLocalLeaderCount', 'hasLandmarkCount', 'hasOtherInfoCount', 'hasMeetingCount'].map(getSummaryColumnTotal), backgroundColor: SUMMARY_CHART_COLORS.multi.slice(0, 5), borderRadius: 6 }]
      },
      options: buildStandardBarOptions('หน่วย', true)
    };
  } else if (fk === 'DOC_7') {
    sTitle = 'สัดส่วนสถานีที่รายงานการตรวจเยี่ยมชุมชน';
    sBadge = 'ความครบถ้วน';
    secondaryConfig = {
      type: 'doughnut',
      data: { labels: ['รายงานแล้ว', 'ไม่รายงาน'], datasets: [{ data: [getSummaryColumnTotal('reportedStations'), getSummaryColumnTotal('unreportedStations')], backgroundColor: ['#10B981', '#E11D48'] }] },
      options: buildDoughnutOptions('สถานี')
    };
  } else if (fk === 'DOC_8') {
    const sum6 = (STATE.bureauSummaries && STATE.bureauSummaries.DOC_8__6M && STATE.bureauSummaries.DOC_8__6M['รพ.ตร.'])
      ? STATE.bureauSummaries.DOC_8__6M['รพ.ตร.'].data : {};
    const sum12 = (STATE.bureauSummaries && STATE.bureauSummaries.DOC_8__12M && STATE.bureauSummaries.DOC_8__12M['รพ.ตร.'])
      ? STATE.bureauSummaries.DOC_8__12M['รพ.ตร.'].data : {};
    sTitle = 'จำนวนครั้งการออกหน่วยแพทย์เคลื่อนที่ (รอบ 6 ด. vs 12 ด.)';
    sBadge = 'จำนวนครั้ง';
    secondaryConfig = {
      type: 'doughnut',
      data: { labels: ['รอบ 6 เดือน (ครั้ง)', 'รอบ 12 เดือน (ครั้ง)'], datasets: [{ data: [Number(sum6.activityCount || 0), Number(sum12.activityCount || 0)], backgroundColor: ['#1B316B', '#10B981'] }] },
      options: buildDoughnutOptions('ครั้ง')
    };
  } else if (fk === 'DOC_9_3') {
    sTitle = 'ภาพรวมการฝึกอบรมภาคีเครือข่ายฯ (ทั้ง ตร.)';
    sBadge = '4 ตัวชี้วัด';
    secondaryConfig = {
      type: 'bar',
      data: {
        labels: ['ผู้สมัคร', 'เข้ารับการฝึก', 'ไม่เข้ารับการฝึก', 'ผ่านการฝึกอบรม'],
        datasets: [{ label: 'จำนวน (คน)', data: ['applicants', 'attended', 'absent', 'passed'].map(getSummaryColumnTotal), backgroundColor: ['#1B316B', '#2563EB', '#E11D48', '#10B981'], borderRadius: 6 }]
      },
      options: buildStandardBarOptions('คน', true)
    };
  } else if (fk === 'DOC_10') {
    sTitle = 'จำนวนผู้เข้าร่วมกิจกรรมจำแนกตามโครงการย่อย (ทั้ง ตร.)';
    sBadge = 'กลุ่มเป้าหมาย';
    secondaryConfig = {
      type: 'bar',
      data: {
        labels: ['ปชช. X-Ray/COP', 'อบรม จนท. COP', 'นักเรียน D.A.R.E', 'ปชช. CPTED', 'เครือข่าย รปภ.'],
        datasets: [{ label: 'จำนวน (คน/นาย)', data: ['copCitizens', 'trainedOfficers', 'dareStudents', 'cptedCitizens', 'guardPersons'].map(getSummaryColumnTotal), backgroundColor: SUMMARY_CHART_COLORS.multi.slice(0, 5), borderRadius: 6 }]
      },
      options: buildStandardBarOptions('คน', true)
    };
  } else if (fk === 'DOC_11_2') {
    sTitle = 'สัดส่วนผลการปฏิบัติ อสตบ. ทั้ง 4 ด้าน';
    sBadge = '4 ด้าน';
    secondaryConfig = {
      type: 'doughnut',
      data: { labels: ['บริการ/อำนวยความสะดวก', 'แจ้งเบาะแส', 'ประสานแก้ไขชุมชน', 'อื่น ๆ'], datasets: [{ data: ['serviceTimes', 'tipOffTimes', 'coordTimes', 'otherTimes'].map(getSummaryColumnTotal), backgroundColor: ['#2563EB', '#E11D48', '#10B981', '#F59E0B'] }] },
      options: buildDoughnutOptions('ครั้ง')
    };
  } else if (fk === 'DOC_12_1') {
    const mDone = getSummaryColumnTotal('mouDone');
    const mPend = Math.max(0, getSummaryColumnTotal('mouTarget') - mDone);
    sTitle = 'ความคืบหน้าการจัดทำ MOU กับ อปท. (ทั้ง ตร.)';
    sBadge = 'MOU อปท.';
    secondaryConfig = {
      type: 'doughnut',
      data: { labels: ['จัดทำ MOU แล้ว (แห่ง)', 'คงเหลือเป้าหมาย (แห่ง)'], datasets: [{ data: [mDone, mPend], backgroundColor: ['#10B981', '#CBD5E1'] }] },
      options: buildDoughnutOptions('แห่ง')
    };
  }

  // ค่าเริ่มต้นกราฟขวาสำหรับแบบฟอร์มอื่นๆ (สัดส่วนรายหน่วย)
  if (!secondaryConfig) {
    sTitle = `สัดส่วนภาพรวมรายหน่วย (${labelsUnits.length} หน่วย)`;
    sBadge = 'สัดส่วน';
    secondaryConfig = {
      type: 'doughnut',
      data: { labels: labelsUnits, datasets: [{ data: valsUnits, backgroundColor: SUMMARY_CHART_COLORS.multi.slice(0, labelsUnits.length) }] },
      options: buildDoughnutOptions(unit)
    };
  }

  setElText('chartPrimaryTitle', pTitle);
  setElText('chartPrimarySub', pSub);
  setElText('chartPrimaryBadge', pBadge);
  setElText('chartSecondaryTitle', sTitle);
  setElText('chartSecondarySub', sSub);
  setElText('chartSecondaryBadge', sBadge);

  try { STATE.charts.primary = new Chart(c1El.getContext('2d'), primaryConfig); } catch (e) {}
  if (secondaryConfig) {
    try { STATE.charts.secondary = new Chart(c2El.getContext('2d'), secondaryConfig); } catch (e) {}
  }

  if (window.EnterpriseUI && typeof window.EnterpriseUI.syncCharts === 'function') {
    setTimeout(window.EnterpriseUI.syncCharts, 40);
  }
  if (['FORM_2', 'FORM_3', 'FORM_4', 'FORM_5', 'FORM_7'].includes(fk)) {
    renderSummaryExtraPanel(formDef);
  }
}

function buildStandardBarOptions(unitLabel, horizontal, stacked) {
  const xTicks = { font: { family: 'IBM Plex Sans Thai, Sarabun, sans-serif', size: 11 } };
  const yTicks = { font: { family: 'IBM Plex Sans Thai, Sarabun, sans-serif', size: 11 } };
  if (horizontal) xTicks.callback = (v) => Number(v).toLocaleString();
  else yTicks.callback = (v) => Number(v).toLocaleString();

  return {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: horizontal ? 'y' : 'x',
    plugins: {
      legend: { position: 'top', labels: { boxWidth: 12, font: { family: 'IBM Plex Sans Thai, Sarabun, sans-serif', size: 11, weight: '600' } } },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const v = horizontal ? ctx.parsed.x : ctx.parsed.y;
            return ` ${ctx.dataset.label || ''}: ${Number(v || 0).toLocaleString()} ${unitLabel}`;
          }
        }
      }
    },
    scales: {
      x: { stacked: Boolean(stacked), beginAtZero: true, ticks: xTicks, grid: { display: horizontal } },
      y: { stacked: Boolean(stacked), beginAtZero: true, ticks: yTicks, grid: { display: !horizontal } }
    }
  };
}

function buildDoughnutOptions(unitLabel) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '56%',
    plugins: {
      legend: { position: 'right', labels: { boxWidth: 11, padding: 10, font: { family: 'IBM Plex Sans Thai, Sarabun, sans-serif', size: 11, weight: '600' } } },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const total = (ctx.dataset.data || []).reduce((a, b) => a + (Number(b) || 0), 0);
            const val = Number(ctx.raw || 0);
            const pct = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';
            return ` ${ctx.label}: ${val.toLocaleString()} ${unitLabel} (${pct}%)`;
          }
        }
      }
    }
  };
}

// ==========================================================================
// 5. คัดลอกข้อความสรุปรายงานส่ง LINE ผู้บังคับบัญชา (ครบทั้ง 27 ฟอร์ม + รองรับเฉพาะ บช. ที่เลือก)
// ==========================================================================
function copyExecutiveSummaryForLine() {
  const formDef = getActiveSummaryFormDef();
  if (!formDef) return;
  const fk = formDef.key;
  const period = (formDef.periodMode === 'SEMI_ANNUAL')
    ? getPeriodLabelThaiJS(STATE.summarySemiPeriod)
    : (getElVal('summaryReportPeriod', '').trim() || new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }));

  // โหมดเจาะเฉพาะ 1 บช. (แบบที่ 1): สร้างข้อความสรุปเจาะจงเฉพาะ บช. นั้นพร้อมอันดับ บก. และรายชื่อ บก. ค้างส่ง
  const drillBureau = getSummaryChartDrillBureau(formDef);
  if (drillBureau) {
    const st = buildFocusedBureauStatsContext(formDef, drillBureau);
    const g = st.getVal;
    const unitStr = formDef.unit || 'รายการ';
    const isMoney = (unitStr === 'บาท');

    const lines = [
      `📊 สรุปรายงาน ${formDef.short} — เฉพาะ ${drillBureau} (${period})`,
      st.totalDivs > 0
        ? `🏛️ สังกัด ${drillBureau} • รายงานแล้ว ${st.filledDivs}/${st.totalDivs} บก./ภ.จว.`
        : `🏛️ หน่วย: ${drillBureau}`,
      '━━━━━━━━━━━━━━━━━━'
    ];

    if (st.isNA) {
      lines.push('⚪ สถานะหน่วย: ไม่มีพื้นที่ / ไม่เกี่ยวข้อง (N/A)');
    } else if (fk === 'FORM_1_1') {
      lines.push(`• ตำรวจเกษียณจิตอาสา (ใหม่): ${st.primaryVal.toLocaleString()} คน (เดิม ${g('prevCount').toLocaleString()} | เพิ่มขึ้น ${g('increased').toLocaleString()})`);
      lines.push(`• รวมทุกหน้าที่ (6 ด้าน): ${g('dutyTotal').toLocaleString()} หน้าที่`);
    } else if (fk === 'FORM_2' || fk === 'FORM_3') {
      const resTot = g('resolved');
      const pct = st.primaryVal > 0 ? ((resTot / st.primaryVal) * 100).toFixed(1) : '0.0';
      lines.push(`• รับแจ้งรวม: ${st.primaryVal.toLocaleString()} เรื่อง | แก้ไขแล้ว: ${resTot.toLocaleString()} เรื่อง (${pct}%)`);
    } else if (fk === 'FORM_4') {
      lines.push(`• คนคลุ้มคลั่งรวม: ${st.primaryVal.toLocaleString()} คน (สารเสพติด ${g('drugs').toLocaleString()} | ยา ${g('medicine').toLocaleString()} | สุรา ${g('alcohol').toLocaleString()} | จิตเวช ${g('psychiatric').toLocaleString()})`);
    } else if (fk === 'FORM_7') {
      const pT = g('psychTreated'), pU = g('psychUntreated'), dT = g('drugTreated'), dU = g('drugUntreated');
      lines.push(`• บุคคลคลุ้มคลั่งในพื้นที่รวม (เอกสารแนบ 2): ${st.primaryVal.toLocaleString()} คน`);
      lines.push(`  - จิตเวช รวม ${(pT + pU).toLocaleString()} คน (รักษาต่อเนื่อง ${pT.toLocaleString()} | ไม่รักษา ${pU.toLocaleString()})`);
      lines.push(`  - ยาเสพติด รวม ${(dT + dU).toLocaleString()} คน (บำบัดต่อเนื่อง ${dT.toLocaleString()} | ไม่บำบัด ${dU.toLocaleString()})`);
    } else if (fk === 'FORM_5') {
      lines.push(`• รวม Content Social Media: ${st.primaryVal.toLocaleString()} โพสต์ (FB ${g('fb').toLocaleString()} | LINE ${g('lineOfficial').toLocaleString()} | TikTok ${g('tiktok').toLocaleString()} | IG ${g('ig').toLocaleString()})`);
    } else if (fk === 'DOC_12_1' || fk === 'DOC_12_2' || fk === 'DOC_12_3') {
      lines.push(`• จำนวนโครงการ: ${g('projectCount').toLocaleString()} โครงการ`);
      if (fk === 'DOC_12_1') lines.push(`• จัดทำ MOU อปท.: ${g('mouDone').toLocaleString()}/${g('mouTarget').toLocaleString()} แห่ง`);
      lines.push(`• งบขอรับ: ${fmtBaht(g('budgetRequested'))} บาท | งบได้รับ: ${fmtBaht(st.primaryVal)} บาท`);
    } else {
      lines.push(`• ยอดรวมของ ${drillBureau}: ${isMoney ? fmtBaht(st.primaryVal) : st.primaryVal.toLocaleString()} ${unitStr}`);
      const subCols = (formDef.columns || []).filter(c => isNumericSummaryCol(c.type) && c.key !== formDef.primaryMetricKey).slice(0, 5);
      if (subCols.length > 0) {
        lines.push('• รายละเอียด: ' + subCols.map(c => `${c.label} ${formatSummaryNum(g(c.key), c.type)}`).join(' | '));
      }
    }

    const top3Divs = st.rankedDivs.filter(x => x.val > 0).slice(0, 3);
    if (top3Divs.length > 0) {
      lines.push('🏆 บก./ภ.จว. สูงสุด: ' + top3Divs.map(x => `${x.div} (${isMoney ? fmtBaht(x.val) : x.val.toLocaleString()} ${unitStr})`).join(', '));
    }
    if (st.totalDivs > 0 && st.hasDivData) {
      if (st.pendingDivNames.length > 0) {
        lines.push(`⏳ บก./ภ.จว. ที่ยังไม่ส่ง (${st.pendingDivNames.length}): ${st.pendingDivNames.join(', ')}`);
      } else {
        lines.push(`✅ รายงานครบทุก บก./ภ.จว. ในสังกัด ${drillBureau} เรียบร้อยแล้ว`);
      }
    }

    copyTextToClipboard(lines.join('\n'), `คัดลอกสรุปรายงานเฉพาะ ${drillBureau} ส่ง LINE เรียบร้อยแล้ว!`);
    return;
  }

  const targetUnits = getTargetUnitsForFormJS(fk);
  const filledUnits = targetUnits.filter(u => hasBureauMeaningfulData(u, formDef));
  const naList = targetUnits.filter(u => Boolean((STATE.summaryDraft && STATE.summaryDraft[u] || {})._isNA));
  const zeroList = targetUnits.filter(u => Boolean((STATE.summaryDraft && STATE.summaryDraft[u] || {})._zeroReport));
  const missingUnits = targetUnits.filter(u => !hasBureauMeaningfulData(u, formDef));

  const ranked = targetUnits
    .map(u => ({ unit: u, val: getSummaryPrimaryValueForBureau(u, formDef) }))
    .sort((a, b) => b.val - a.val);
  const grandPrimary = ranked.reduce((s, x) => s + x.val, 0);
  const top3 = ranked.filter(x => x.val > 0).slice(0, 3);

  const lines = [
    `📊 สรุปรายงาน ${formDef.short} (${period})`,
    `หน่วย: ${STATE.orgName} • รายงานแล้ว ${filledUnits.length}/${targetUnits.length} หน่วย`,
    '━━━━━━━━━━━━━━━━━━'
  ];

  if (fk === 'FORM_1_1') {
    lines.push(`• ตำรวจเกษียณจิตอาสา (ใหม่): ${grandPrimary.toLocaleString()} คน (เดิม ${getSummaryColumnTotal('prevCount').toLocaleString()} | เพิ่มขึ้น ${getSummaryColumnTotal('increased').toLocaleString()})`);
    lines.push(`• รวมทุกหน้าที่ (6 ด้าน): ${getSummaryColumnTotal('dutyTotal').toLocaleString()} หน้าที่`);
  } else if (fk === 'FORM_2' || fk === 'FORM_3') {
    const resTot = getSummaryColumnTotal('resolved');
    const pct = grandPrimary > 0 ? ((resTot / grandPrimary) * 100).toFixed(1) : '0.0';
    lines.push(`• รับแจ้งรวม: ${grandPrimary.toLocaleString()} เรื่อง | แก้ไขแล้ว: ${resTot.toLocaleString()} เรื่อง (${pct}%)`);
  } else if (fk === 'FORM_4') {
    lines.push(`• ยอดรวมคนคลุ้มคลั่ง: ${grandPrimary.toLocaleString()} คน (สารเสพติด ${getSummaryColumnTotal('drugs').toLocaleString()} | ยา ${getSummaryColumnTotal('medicine').toLocaleString()} | สุรา ${getSummaryColumnTotal('alcohol').toLocaleString()} | จิตเวช ${getSummaryColumnTotal('psychiatric').toLocaleString()})`);
  } else if (fk === 'FORM_7') {
    const pT = getSummaryColumnTotal('psychTreated');
    const pU = getSummaryColumnTotal('psychUntreated');
    const dT = getSummaryColumnTotal('drugTreated');
    const dU = getSummaryColumnTotal('drugUntreated');
    lines.push(`• จำนวนบุคคลคลุ้มคลั่งในพื้นที่รวม (เอกสารแนบ 2): ${grandPrimary.toLocaleString()} คน`);
    lines.push(`  - จิตเวช รวม ${(pT + pU).toLocaleString()} คน (รักษา/กินยาต่อเนื่อง ${pT.toLocaleString()} | ไม่ได้รับการรักษา ${pU.toLocaleString()})`);
    lines.push(`  - ยาเสพติด รวม ${(dT + dU).toLocaleString()} คน (บำบัด/กินยาต่อเนื่อง ${dT.toLocaleString()} | ไม่ได้รับการบำบัด ${dU.toLocaleString()})`);
  } else if (fk === 'FORM_5') {
    lines.push(`• รวม Content Social Media: ${grandPrimary.toLocaleString()} โพสต์ (FB ${getSummaryColumnTotal('fb').toLocaleString()} | LINE ${getSummaryColumnTotal('lineOfficial').toLocaleString()} | TikTok ${getSummaryColumnTotal('tiktok').toLocaleString()} | IG ${getSummaryColumnTotal('ig').toLocaleString()})`);
  } else if (fk === 'DOC_10') {
    lines.push(`• กิจกรรมรวม (COP/DARE/CPTED): ${grandPrimary.toLocaleString()} ครั้ง | งบประมาณ: ${fmtBaht(getSummaryColumnTotal('budgetAmount'))} บาท`);
    lines.push(`• อบรม จนท. COP: ${getSummaryColumnTotal('trainedOfficers').toLocaleString()} นาย | นักเรียน D.A.R.E: ${getSummaryColumnTotal('dareStudents').toLocaleString()} คน | ปชช. CPTED: ${getSummaryColumnTotal('cptedCitizens').toLocaleString()} คน | รปภ.: ${getSummaryColumnTotal('guardPersons').toLocaleString()} คน`);
  } else if (fk === 'DOC_12_1' || fk === 'DOC_12_2' || fk === 'DOC_12_3') {
    const req = getSummaryColumnTotal('budgetRequested');
    const proj = getSummaryColumnTotal('projectCount');
    lines.push(`• จำนวนโครงการ: ${proj.toLocaleString()} โครงการ`);
    if (fk === 'DOC_12_1') lines.push(`• จัดทำ MOU กับ อปท.: ${getSummaryColumnTotal('mouDone').toLocaleString()}/${getSummaryColumnTotal('mouTarget').toLocaleString()} แห่ง`);
    lines.push(`• งบขอรับ: ${fmtBaht(req)} บาท | งบได้รับ: ${fmtBaht(grandPrimary)} บาท`);
  } else if (fk === 'DOC_8') {
    lines.push(`• หน่วยแพทย์เคลื่อนที่ (รพ.ตร.): ออกหน่วย ${getSummaryColumnTotal('activityCount').toLocaleString()} ครั้ง | ผู้ร่วมกิจกรรม ${grandPrimary.toLocaleString()} คน`);
  } else {
    const unitStr = formDef.unit || 'รายการ';
    lines.push(`• ยอดรวมทั้งสิ้น: ${grandPrimary.toLocaleString()} ${unitStr}`);
    const subCols = (formDef.columns || []).filter(c => isNumericSummaryCol(c.type) && c.key !== formDef.primaryMetricKey).slice(0, 5);
    if (subCols.length > 0) {
      lines.push('• รายละเอียด: ' + subCols.map(c => `${c.label} ${formatSummaryNum(getSummaryColumnTotal(c.key), c.type)}`).join(' | '));
    }
  }

  if (top3.length > 0 && targetUnits.length > 1) {
    const unitStr = formDef.unit || 'รายการ';
    const isMoney = (unitStr === 'บาท');
    lines.push('🏆 สูงสุด: ' + top3.map(x => `${x.unit} (${isMoney ? fmtBaht(x.val) : x.val.toLocaleString()} ${unitStr})`).join(', '));
  }
  if (naList.length > 0) lines.push(`⚪ ไม่มีพื้นที่/ไม่เกี่ยวข้อง N/A (${naList.length}): ${naList.join(', ')}`);
  if (zeroList.length > 0) lines.push(`⚪ ไม่มีเหตุ 0 (${zeroList.length}): ${zeroList.join(', ')}`);
  if (missingUnits.length > 0) lines.push(`⏳ รอข้อมูล (${missingUnits.length}): ${missingUnits.join(', ')}`);
  else lines.push(`✅ รายงานครบทั้ง ${targetUnits.length} หน่วยเรียบร้อยแล้ว`);

  copyTextToClipboard(lines.join('\n'), 'คัดลอกสรุปรายงานส่ง LINE เรียบร้อยแล้ว! กดวาง (Ctrl+V) ได้เลย');
}

// ==========================================================================
// 6. แผงเสริมเฉพาะแบบฟอร์ม (ตารางกรอกรายละเอียด 1.2 / 1-1 / 1-2 / โครงการฯ และตารางสรุปแนวตั้ง 2/3/4/5/7)
// ==========================================================================
function renderSummaryExtraPanel(formDef) {
  const panel = document.getElementById('summaryExtraPanel');
  if (!panel || !formDef) return;
  const fk = formDef.key;

  // 1) แบบฟอร์มรายละเอียดเฉพาะทางเดิม (1.2, เอกสาร 1-1, เอกสาร 1-2)
  if (fk === 'FORM_1_2' && typeof renderForm12InlinePanel === 'function') {
    panel.classList.remove('hidden');
    renderForm12InlinePanel(panel);
    return;
  }
  if (fk === 'FORM_TAMBON' && typeof renderTambonInlinePanel === 'function') {
    panel.classList.remove('hidden');
    renderTambonInlinePanel(panel);
    return;
  }
  if (fk === 'FORM_WORKGROUP' && typeof renderWorkgroupInlinePanel === 'function') {
    panel.classList.remove('hidden');
    renderWorkgroupInlinePanel(panel);
    return;
  }

  // 2) เอกสารโครงการ ชมส. 2570 แบบมีตารางรายละเอียด (15 แบบฟอร์ม)
  if (typeof isProjectDetailFormDef === 'function' && isProjectDetailFormDef(formDef) && typeof renderProjectDetailPanel === 'function') {
    panel.classList.remove('hidden');
    renderProjectDetailPanel(panel, formDef);
    return;
  }

  // 3) แบบฟอร์ม 2: ตารางสรุปแนวตั้ง 12 ข้อพร้อมร้อยละ (%) — ซิงก์เฉพาะ บช. ที่เลือกได้
  if (formDef.key === 'FORM_2') {
    panel.classList.remove('hidden');
    const drillB = getSummaryChartDrillBureau(formDef);
    const fCtx = drillB ? buildFocusedBureauStatsContext(formDef, drillB) : null;
    const getVal2 = (k) => fCtx ? fCtx.getVal(k) : getSummaryColumnTotal(k);
    const scopeLbl = drillB ? `เฉพาะ ${drillB}` : `รวมทั้ง ${STATE.orgName}`;

    const items12 = (STATE.form2FullItems && STATE.form2FullItems.length) ? STATE.form2FullItems : DEFAULT_FORM_2_ITEMS;
    const sum12 = items12.reduce((s, it) => s + getVal2(it.key), 0);
    const vRowsHtml = items12.map(it => {
      const cnt = getVal2(it.key);
      const pctNum = sum12 > 0 ? ((cnt / sum12) * 100) : 0;
      return `
        <tr class="hover:bg-slate-50">
          <td class="px-3 py-2 text-center font-semibold text-slate-500">${it.no}</td>
          <td class="px-3 py-2 text-slate-800 font-medium">${escapeHtml(it.title)}</td>
          <td class="px-3 py-2 text-right font-extrabold text-navy-900">${cnt.toLocaleString()}</td>
          <td class="px-3 py-2 text-right font-bold text-indigo-700">${pctNum.toFixed(2)}%</td>
          <td class="px-3 py-2"><div class="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden"><div class="h-full bg-navy-600 rounded-full" style="width:${Math.min(100, pctNum * 2.5)}%"></div></div></td>
        </tr>`;
    }).join('');

    panel.innerHTML = `
      <div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div class="px-4 py-3 bg-navy-800 text-white">
          <h4 class="text-sm font-bold">สรุปภาพรวมความต้องการในการแก้ไขปัญหาของประชาชน 12 ข้อ (${escapeHtml(scopeLbl)})</h4>
        </div>
        <div class="overflow-x-auto custom-scroll">
          <table class="w-full text-xs border-collapse">
            <thead><tr class="bg-slate-100 text-slate-700 border-b border-slate-300"><th class="px-3 py-2 text-center w-14">ลำดับ</th><th class="px-3 py-2 text-left">หัวข้อปัญหา</th><th class="px-3 py-2 text-right w-28">จำนวน (เรื่อง)</th><th class="px-3 py-2 text-right w-28">ร้อยละ</th><th class="px-3 py-2 text-left w-44">สัดส่วน</th></tr></thead>
            <tbody class="divide-y divide-slate-200">${vRowsHtml}</tbody>
            <tfoot><tr class="bg-navy-50 text-navy-900 font-extrabold border-t-2 border-navy-600/30"><td colspan="2" class="px-3 py-2.5 text-right">รวมผลบวกทั้ง 12 ข้อ</td><td class="px-3 py-2.5 text-right">${sum12.toLocaleString()}</td><td class="px-3 py-2.5 text-right">${sum12 > 0 ? '100.00%' : '0.00%'}</td><td></td></tr></tfoot>
          </table>
        </div>
      </div>`;
    return;
  }

  // 4) แบบฟอร์ม 3: ตารางสรุปผลการแก้ไข 4 ด้านเร่งด่วน — ซิงก์เฉพาะ บช. ที่เลือกได้
  if (formDef.key === 'FORM_3') {
    panel.classList.remove('hidden');
    const drillB = getSummaryChartDrillBureau(formDef);
    const fCtx = drillB ? buildFocusedBureauStatsContext(formDef, drillB) : null;
    const getVal3 = (k) => fCtx ? fCtx.getVal(k) : getSummaryColumnTotal(k);
    const scopeLbl = drillB ? `เฉพาะ ${drillB}` : `รวมทั้ง ${STATE.orgName}`;

    const f3Items = [
      { no: 1, title: 'เด็กแว้น', rep: getVal3('streetRacingReported'), res: getVal3('streetRacingResolved') },
      { no: 2, title: 'ยาเสพติด', rep: getVal3('drugReported'), res: getVal3('drugResolved') },
      { no: 3, title: 'คนคลุ้มคลั่ง', rep: getVal3('mentalReported'), res: getVal3('mentalResolved') },
      { no: 4, title: 'ความรุนแรงในครอบครัว', rep: getVal3('domesticReported'), res: getVal3('domesticResolved') }
    ];
    const totalRep = f3Items.reduce((s, r) => s + r.rep, 0);
    const totalRes = f3Items.reduce((s, r) => s + r.res, 0);
    const f3Rows = f3Items.map(r => {
      const pct = r.rep > 0 ? ((r.res / r.rep) * 100) : 0;
      return `
        <tr class="hover:bg-slate-50">
          <td class="px-3 py-2 text-center font-semibold text-slate-500">${r.no}</td>
          <td class="px-3 py-2 font-bold text-slate-800">${escapeHtml(r.title)}</td>
          <td class="px-3 py-2 text-right font-bold text-navy-900">${r.rep.toLocaleString()}</td>
          <td class="px-3 py-2 text-right font-bold text-emerald-700">${r.res.toLocaleString()}</td>
          <td class="px-3 py-2 text-right font-bold text-rose-600">${Math.max(0, r.rep - r.res).toLocaleString()}</td>
          <td class="px-3 py-2 text-right font-bold text-indigo-700">${pct.toFixed(2)}%</td>
          <td class="px-3 py-2"><div class="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden"><div class="h-full bg-emerald-500 rounded-full" style="width:${Math.min(100, pct)}%"></div></div></td>
        </tr>`;
    }).join('');

    panel.innerHTML = `
      <div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div class="px-4 py-3 bg-navy-800 text-white"><h4 class="text-sm font-bold">สรุปผลการแก้ไขปัญหาเร่งด่วน 4 ด้าน (${escapeHtml(scopeLbl)})</h4></div>
        <div class="overflow-x-auto custom-scroll">
          <table class="w-full text-xs border-collapse">
            <thead><tr class="bg-slate-100 text-slate-700 border-b border-slate-300"><th class="px-3 py-2 text-center w-14">ลำดับ</th><th class="px-3 py-2 text-left">ด้านปัญหา</th><th class="px-3 py-2 text-right w-28">รับแจ้ง</th><th class="px-3 py-2 text-right w-28">แก้ไขแล้ว</th><th class="px-3 py-2 text-right w-28">คงค้าง</th><th class="px-3 py-2 text-right w-28">ร้อยละ</th><th class="px-3 py-2 text-left w-44">ความคืบหน้า</th></tr></thead>
            <tbody class="divide-y divide-slate-200">${f3Rows}</tbody>
            <tfoot><tr class="bg-navy-50 text-navy-900 font-extrabold border-t-2 border-navy-600/30"><td colspan="2" class="px-3 py-2.5 text-right">รวมทั้งหมด (4 ด้าน)</td><td class="px-3 py-2.5 text-right">${totalRep.toLocaleString()}</td><td class="px-3 py-2.5 text-right text-emerald-700">${totalRes.toLocaleString()}</td><td class="px-3 py-2.5 text-right text-rose-600">${Math.max(0, totalRep - totalRes).toLocaleString()}</td><td class="px-3 py-2.5 text-right text-indigo-700">${totalRep > 0 ? ((totalRes / totalRep) * 100).toFixed(2) : '0.00'}%</td><td></td></tr></tfoot>
          </table>
        </div>
      </div>`;
    return;
  }

  // 5) แบบฟอร์ม 4: สรุปประเภทคนคลุ้มคลั่ง 4 ประเภท — ซิงก์เฉพาะ บช. ที่เลือกได้
  if (formDef.key === 'FORM_4') {
    panel.classList.remove('hidden');
    const drillB = getSummaryChartDrillBureau(formDef);
    const fCtx = drillB ? buildFocusedBureauStatsContext(formDef, drillB) : null;
    const getVal4 = (k) => fCtx ? fCtx.getVal(k) : getSummaryColumnTotal(k);
    const scopeLbl = drillB ? `เฉพาะ ${drillB}` : `รวมทั้ง ${STATE.orgName}`;

    const f4Items = [
      { no: 1, title: 'การใช้ยา (คน)', val: getVal4('medicine'), color: 'bg-sky-500' },
      { no: 2, title: 'สารเสพติด (คน)', val: getVal4('drugs'), color: 'bg-rose-500' },
      { no: 3, title: 'ดื่มสุรา (คน)', val: getVal4('alcohol'), color: 'bg-amber-500' },
      { no: 4, title: 'จิตเวช (คน)', val: getVal4('psychiatric'), color: 'bg-indigo-500' }
    ];
    const sum4 = f4Items.reduce((s, r) => s + r.val, 0);
    panel.innerHTML = `
      <div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div class="px-4 py-3 bg-navy-800 text-white"><h4 class="text-sm font-bold">สรุปภาพรวมประเภทคนคลุ้มคลั่ง 4 ประเภท (${escapeHtml(scopeLbl)})</h4></div>
        <div class="overflow-x-auto custom-scroll">
          <table class="w-full text-xs border-collapse">
            <thead><tr class="bg-slate-100 text-slate-700 border-b border-slate-300"><th class="px-3 py-2 text-center w-14">ลำดับ</th><th class="px-3 py-2 text-left">ประเภทคนคลุ้มคลั่ง</th><th class="px-3 py-2 text-right w-32">จำนวน (คน)</th><th class="px-3 py-2 text-right w-32">ร้อยละ</th><th class="px-3 py-2 text-left w-52">สัดส่วน</th></tr></thead>
            <tbody class="divide-y divide-slate-200">${f4Items.map(r => {
              const pct = sum4 > 0 ? ((r.val / sum4) * 100) : 0;
              return `<tr class="hover:bg-slate-50"><td class="px-3 py-2 text-center text-slate-500">${r.no}</td><td class="px-3 py-2 font-bold">${escapeHtml(r.title)}</td><td class="px-3 py-2 text-right font-extrabold text-navy-900">${r.val.toLocaleString()}</td><td class="px-3 py-2 text-right font-bold text-indigo-700">${pct.toFixed(2)}%</td><td class="px-3 py-2"><div class="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden"><div class="h-full ${r.color} rounded-full" style="width:${Math.min(100, pct)}%"></div></div></td></tr>`;
            }).join('')}</tbody>
            <tfoot><tr class="bg-navy-50 text-navy-900 font-extrabold border-t-2 border-navy-600/30"><td colspan="2" class="px-3 py-2.5 text-right">รวมทั้ง 4 ประเภท</td><td class="px-3 py-2.5 text-right">${sum4.toLocaleString()}</td><td class="px-3 py-2.5 text-right text-indigo-700">${sum4 > 0 ? '100.00%' : '0.00%'}</td><td></td></tr></tfoot>
          </table>
        </div>
      </div>`;
    return;
  }

  // 5B) แบบฟอร์ม 7 (เอกสารแนบ 2): สรุปภาพรวมการขึ้นทะเบียนบุคคลคลุ้มคลั่งแยกประเภท — ซิงก์เฉพาะ บช. ที่เลือกได้
  if (formDef.key === 'FORM_7') {
    panel.classList.remove('hidden');
    const drillB = getSummaryChartDrillBureau(formDef);
    const fCtx = drillB ? buildFocusedBureauStatsContext(formDef, drillB) : null;
    const getVal7 = (k) => fCtx ? fCtx.getVal(k) : getSummaryColumnTotal(k);
    const scopeLbl = drillB ? `เฉพาะ ${drillB}` : `รวมทั้ง ${STATE.orgName}`;

    const f7Items = [
      { no: 1, group: 'จิตเวช',   groupCls: 'bg-indigo-100 text-indigo-800', title: 'ได้รับการรักษา/กินยาต่อเนื่อง',         val: getVal7('psychTreated'),   color: 'bg-emerald-500' },
      { no: 2, group: 'จิตเวช',   groupCls: 'bg-indigo-100 text-indigo-800', title: 'ไม่ได้รับการรักษา/ไม่ได้กินยาต่อเนื่อง', val: getVal7('psychUntreated'), color: 'bg-indigo-500' },
      { no: 3, group: 'ยาเสพติด', groupCls: 'bg-sky-100 text-sky-800',       title: 'ได้รับการบำบัด/ได้กินยาต่อเนื่อง',       val: getVal7('drugTreated'),    color: 'bg-sky-500' },
      { no: 4, group: 'ยาเสพติด', groupCls: 'bg-sky-100 text-sky-800',       title: 'ไม่ได้รับการบำบัด',                    val: getVal7('drugUntreated'),  color: 'bg-rose-500' }
    ];
    const sum7 = f7Items.reduce((s, r) => s + r.val, 0);
    const treatedAll = f7Items[0].val + f7Items[2].val;
    const untreatedAll = f7Items[1].val + f7Items[3].val;

    panel.innerHTML = `
      <div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div class="px-4 py-3 bg-navy-800 text-white flex flex-wrap items-center justify-between gap-2">
          <h4 class="text-sm font-bold">สรุปภาพรวมการขึ้นทะเบียนบุคคลคลุ้มคลั่งแยกประเภท — เอกสารแนบ 2 (${escapeHtml(scopeLbl)})</h4>
          <div class="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
            <span class="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/30">รักษา/บำบัดต่อเนื่อง: ${treatedAll.toLocaleString()} คน</span>
            <span class="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-200 border border-rose-400/30">ยังไม่รักษา/ไม่บำบัด: ${untreatedAll.toLocaleString()} คน</span>
          </div>
        </div>
        <div class="overflow-x-auto custom-scroll">
          <table class="w-full text-xs border-collapse">
            <thead>
              <tr class="bg-slate-100 text-slate-700 border-b border-slate-300">
                <th class="px-3 py-2 text-center w-14">ลำดับ</th>
                <th class="px-3 py-2 text-center w-28">ประเภทหลัก</th>
                <th class="px-3 py-2 text-left">สถานะการรักษา / บำบัด</th>
                <th class="px-3 py-2 text-right w-32">จำนวน (คน)</th>
                <th class="px-3 py-2 text-right w-28">ร้อยละ</th>
                <th class="px-3 py-2 text-left w-52">สัดส่วน</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-200">${f7Items.map(r => {
              const pct = sum7 > 0 ? ((r.val / sum7) * 100) : 0;
              return `
                <tr class="hover:bg-slate-50">
                  <td class="px-3 py-2 text-center text-slate-500">${r.no}</td>
                  <td class="px-3 py-2 text-center"><span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${r.groupCls}">${escapeHtml(r.group)}</span></td>
                  <td class="px-3 py-2 font-bold text-slate-800">${escapeHtml(r.title)}</td>
                  <td class="px-3 py-2 text-right font-extrabold text-navy-900">${r.val.toLocaleString()}</td>
                  <td class="px-3 py-2 text-right font-bold text-indigo-700">${pct.toFixed(2)}%</td>
                  <td class="px-3 py-2"><div class="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden"><div class="h-full ${r.color} rounded-full" style="width:${Math.min(100, pct)}%"></div></div></td>
                </tr>`;
            }).join('')}</tbody>
            <tfoot>
              <tr class="bg-navy-50 text-navy-900 font-extrabold border-t-2 border-navy-600/30">
                <td colspan="3" class="px-3 py-2.5 text-right">รวมจำนวนบุคคลคลุ้มคลั่งในพื้นที่ทั้งสิ้น</td>
                <td class="px-3 py-2.5 text-right">${sum7.toLocaleString()}</td>
                <td class="px-3 py-2.5 text-right text-indigo-700">${sum7 > 0 ? '100.00%' : '0.00%'}</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>`;
    return;
  }

  // 6) แบบฟอร์ม 5: ทำเนียบหน่วยที่มียอดการโพสต์มากที่สุด (โหมดเจาะ บช. แสดงอันดับ บก./ภ.จว. ในสังกัด)
  if (formDef.key === 'FORM_5') {
    panel.classList.remove('hidden');
    const drillB = getSummaryChartDrillBureau(formDef);
    if (drillB) {
      const fCtx = buildFocusedBureauStatsContext(formDef, drillB);
      const totB = fCtx.primaryVal;
      const ranked = fCtx.rankedDivs.filter(x => x.val > 0);
      panel.innerHTML = `
        <div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div class="px-4 py-3 bg-navy-800 text-white"><h4 class="text-sm font-bold">อันดับ บก./ภ.จว. ที่มียอดโพสต์สูงสุดในสังกัด ${escapeHtml(drillB)} (แบบฟอร์ม 5)</h4></div>
          <div class="overflow-x-auto custom-scroll">
            <table class="w-full text-xs border-collapse">
              <thead><tr class="bg-slate-100 text-slate-700 border-b border-slate-300"><th class="px-3 py-2 text-center w-14">อันดับ</th><th class="px-3 py-2 text-left">บก./ภ.จว.</th><th class="px-3 py-2 text-right">ยอดโพสต์รวม (โพสต์)</th><th class="px-3 py-2 text-right">สัดส่วนของ ${escapeHtml(drillB)}</th></tr></thead>
              <tbody class="divide-y divide-slate-200">${ranked.length ? ranked.map((it, idx) => `<tr class="hover:bg-slate-50"><td class="px-3 py-2 text-center font-bold text-amber-700">${idx + 1}</td><td class="px-3 py-2 font-bold text-navy-900">${escapeHtml(it.div)} ${idx === 0 ? '<span class="ml-1 px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px]">🏆 สูงสุด</span>' : ''}</td><td class="px-3 py-2 text-right font-extrabold text-emerald-700">${it.val.toLocaleString()}</td><td class="px-3 py-2 text-right font-bold text-indigo-700">${totB > 0 ? ((it.val / totB) * 100).toFixed(1) + '%' : '-'}</td></tr>`).join('') : '<tr><td colspan="4" class="p-6 text-center text-slate-400">กรอกข้อมูลราย บก. ในตารางด้านบนเพื่อจัดอันดับอัตโนมัติ</td></tr>'}</tbody>
            </table>
          </div>
        </div>`;
      return;
    }

    const totalColDef = (formDef.columns || []).find(c => c.key === 'total');
    const grandTotalPosts = getSummaryColumnTotal('total');
    const bureausList = Array.isArray(STATE.bureaus) ? STATE.bureaus : [];
    const topList = bureausList.map(bName => {
      const d = (STATE.summaryDraft && STATE.summaryDraft[bName]) ? STATE.summaryDraft[bName] : {};
      const bTotal = computeSummaryColumnValue(d, totalColDef);
      return { bureauName: bName, topDiv: String(d.topDivision || '').trim(), bTotal, share: grandTotalPosts > 0 ? ((bTotal / grandTotalPosts) * 100).toFixed(1) + '%' : '-' };
    }).filter(x => x.topDiv || x.bTotal > 0).sort((a, b) => b.bTotal - a.bTotal);

    panel.innerHTML = `
      <div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div class="px-4 py-3 bg-navy-800 text-white"><h4 class="text-sm font-bold">ทำเนียบหน่วยที่มียอดการโพสต์มากที่สุดในสังกัด (แบบฟอร์ม 5)</h4></div>
        <div class="overflow-x-auto custom-scroll">
          <table class="w-full text-xs border-collapse">
            <thead><tr class="bg-slate-100 text-slate-700 border-b border-slate-300"><th class="px-3 py-2 text-center w-14">อันดับ</th><th class="px-3 py-2 text-left">สังกัด บช./ภ.</th><th class="px-3 py-2 text-left">หน่วยที่มียอดการโพสต์มากที่สุด</th><th class="px-3 py-2 text-right">ยอดโพสต์รวม (โพสต์)</th><th class="px-3 py-2 text-right">สัดส่วนของ ตร.</th></tr></thead>
            <tbody class="divide-y divide-slate-200">${topList.length ? topList.map((it, idx) => `<tr class="hover:bg-slate-50"><td class="px-3 py-2 text-center font-bold text-amber-700">${idx + 1}</td><td class="px-3 py-2 font-bold text-navy-900">${escapeHtml(it.bureauName)}</td><td class="px-3 py-2 font-bold text-amber-900">${escapeHtml(it.topDiv || '(ยังไม่ระบุชื่อหน่วย)')}</td><td class="px-3 py-2 text-right font-extrabold text-emerald-700">${it.bTotal.toLocaleString()}</td><td class="px-3 py-2 text-right font-bold text-indigo-700">${escapeHtml(it.share)}</td></tr>`).join('') : '<tr><td colspan="5" class="p-6 text-center text-slate-400">กรอกข้อมูลในตารางด้านบนเพื่อแสดงทำเนียบหน่วยเด่น</td></tr>'}</tbody>
          </table>
        </div>
      </div>`;
    return;
  }

  panel.classList.add('hidden');
  panel.innerHTML = '';
}
