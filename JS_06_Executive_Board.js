/**
 * ==========================================================================
 * ระบบรวบรวมไฟล์และติดตามการรายงาน ชมส. ปีงบประมาณ พ.ศ. 2570
 * ไฟล์ฝั่งหน้าเว็บที่ 11: JS_06_Executive_Board.js (ฉบับอัปเกรด v2 — กราฟเจาะราย บก./ภ.จว. + แก้คีย์ FORM_7)
 * หน้าที่:
 *   1. รวมตัวเลขและกราฟสรุปผลสัมฤทธิ์ของทั้ง 27 แบบฟอร์มไว้ในหน้าเดียวสำหรับนำเสนอผู้บริหาร
 *   2. ตัวกรอง 4 มิติแบบเรียลไทม์:
 *      - กลุ่มข้อมูล: ทั้งหมด (27) / เฉพาะงานประจำ (7) / เฉพาะโครงการ 2570 (19)
 *      - โหมดการแสดงผล: แสดงทั้งหมด / เฉพาะที่มีข้อมูลจริง (ซ่อนฟอร์มและกราฟที่เป็น 0 อัตโนมัติ)
 *      - เจาะจงหน่วยงาน: ภาพรวมทั้ง ตร. หรือเลือกเฉพาะ 10 บช., รพ.ตร., บช.ศ., รร.นรต., วพ.ตร., ศฝร.บช.น., ศฝร.ภ.1–9
 *      - สลับรอบโครงการฯ: รอบ 6 เดือน / รอบ 12 เดือน
 *   3. กราฟที่ 1 รองรับ Drill-Down ระดับ บก.น.1–9 / ภ.จว. อัตโนมัติ:
 *      - คลิกแท่งกราฟของ บช. ใดก็ได้บนกราฟที่ 1 หรือเลือก บช. จาก Dropdown -> เจาะแสดงราย บก./ภ.จว. ทันที
 *      - ดึงข้อมูลครบทั้งกลุ่มงานประจำ (00_Division_Summary), ฟอร์มรายสถานี (1.2, 1-1, 1-2) และโครงการฯ (4-2 ถึง 12.3)
 *      - มีปุ่มสลับมุมมอง "ราย บก./ภ.จว." ↔ "รายคอลัมน์" และปุ่ม "↩ ภาพรวม ตร." ให้กดสลับได้ตลอดเวลา
 *   4. รองรับโครงสร้างคอลัมน์ใหม่ของ FORM_7 (เอกสารแนบ 2: จิตเวช รักษา/ไม่รักษา | ยาเสพติด บำบัด/ไม่บำบัด)
 *   5. โหมดนำเสนอเต็มจอ (Presentation Mode + กด ESC ออก), คัดลอกบทสรุปส่ง LINE และส่งออก Excel (.xlsx) รวมทุกฟอร์ม
 * ==========================================================================
 */

// สถานะการทำงานของหน้าแดชบอร์ดผู้บริหาร (แยกอิสระจากหน้าสรุปรายฟอร์ม)
const EXEC_STATE = {
  scope: 'ALL',            // 'ALL' | 'WEEKLY' | 'PROJECT'
  dataMode: 'ALL',         // 'ALL' | 'HAS_DATA'
  unit: 'ALL',             // 'ALL' หรือชื่อหน่วย เช่น 'บช.น.', 'ภ.4', 'รพ.ตร.'
  period: '6M',            // '6M' | '12M'
  chart1FormKey: 'FORM_1_1',
  chart1UnitView: 'DIVISIONS', // 'DIVISIONS' (ราย บก.น.1–9 / ภ.จว.) | 'COLUMNS' (รายคอลัมน์ย่อย)
  chart4Mode: 'MEDIA',     // 'MEDIA' | 'MENTAL'
  isPresenting: false,
  charts: { c1: null, c2: null, c3: null, c4: null, c5: null, c6: null }
};

// ==========================================================================
// 1. ตัวควบคุมตัวกรองและการเปิด/ปิดโหมดนำเสนอเต็มจอ (Presentation Mode)
// ==========================================================================
function setExecScopeFilter(scope) {
  EXEC_STATE.scope = (scope === 'WEEKLY' || scope === 'PROJECT') ? scope : 'ALL';
  renderExecutiveBoardView();
}

function setExecDataMode(mode) {
  EXEC_STATE.dataMode = (mode === 'HAS_DATA') ? 'HAS_DATA' : 'ALL';
  renderExecutiveBoardView();
}

function onExecUnitChange(unitVal) {
  EXEC_STATE.unit = unitVal || 'ALL';
  if (EXEC_STATE.unit !== 'ALL') {
    EXEC_STATE.chart1UnitView = 'DIVISIONS';
  }
  const sel = document.getElementById('execUnitSelect');
  if (sel && sel.value !== EXEC_STATE.unit) sel.value = EXEC_STATE.unit;
  renderExecutiveBoardView();
}

function setExecPeriod(periodKey) {
  EXEC_STATE.period = (periodKey === '12M') ? '12M' : '6M';
  renderExecutiveBoardView();
}

function setExecChart1UnitView(mode) {
  EXEC_STATE.chart1UnitView = (mode === 'COLUMNS') ? 'COLUMNS' : 'DIVISIONS';
  renderExecChart1();
}

function setExecChart4Mode(mode) {
  EXEC_STATE.chart4Mode = (mode === 'MENTAL') ? 'MENTAL' : 'MEDIA';
  updateExecChart4ToggleUI();
  renderExecChart4();
}

function toggleExecutivePresentationMode(forceStateOpt) {
  const nextState = (typeof forceStateOpt === 'boolean') ? forceStateOpt : !EXEC_STATE.isPresenting;
  EXEC_STATE.isPresenting = nextState;
  if (document.body) {
    document.body.classList.toggle('exec-presentation-mode', nextState);
  }
  updateExecHeaderMeta();
  // ปรับขนาดกราฟทุกตัวให้พอดีหน้าจอใหม่หลังจากขยายเต็มจอ
  setTimeout(() => {
    Object.values(EXEC_STATE.charts).forEach(ch => {
      if (ch && typeof ch.resize === 'function') {
        try { ch.resize(); } catch (e) {}
      }
    });
  }, 120);
}

// กด ESC เพื่อออกจากโหมดนำเสนอเต็มจอทันที
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && EXEC_STATE.isPresenting) {
    toggleExecutivePresentationMode(false);
  }
});

// ==========================================================================
// 2. เครื่องมืออ่านและรวมข้อมูลจากทุกแบบฟอร์ม (ไม่กระทบ Draft หน้ากรอกข้อมูล)
// ==========================================================================

function getExecDivisionsList(bureauName) {
  if (!bureauName || bureauName === 'ALL') return [];
  if (STATE.bureauDivisions && Array.isArray(STATE.bureauDivisions[bureauName]) && STATE.bureauDivisions[bureauName].length) {
    return STATE.bureauDivisions[bureauName].slice();
  }
  if (typeof DEFAULT_BUREAU_DIVISIONS !== 'undefined' && Array.isArray(DEFAULT_BUREAU_DIVISIONS[bureauName])) {
    return DEFAULT_BUREAU_DIVISIONS[bureauName].slice();
  }
  return [];
}

function execNormDivKey(str) {
  const s = (typeof normalizeThaiDigitsJS === 'function') ? normalizeThaiDigitsJS(String(str || '')) : String(str || '');
  return s
    .replace(/กองบังคับการตำรวจนครบาล|ตำรวจภูธรจังหวัด|จังหวัด|จ\.|ภ\.จว\.|บก\.น\./g, m => (/บก\.น\.|นครบาล/.test(m) ? 'bkn' : ''))
    .replace(/\s+/g, '')
    .replace(/[.\-–—_()]/g, '')
    .toLowerCase();
}

function execMatchDivToStd(rawDivName, stdDivs) {
  const clean = String(rawDivName || '').trim();
  if (!clean) return '(ไม่ระบุ บก.)';
  const normIn = execNormDivKey(clean);
  for (let i = 0; i < stdDivs.length; i++) {
    const std = stdDivs[i];
    const normStd = execNormDivKey(std);
    if (normStd && (normStd === normIn || normStd.includes(normIn) || normIn.includes(normStd))) {
      return std;
    }
  }
  return clean;
}

/**
 * คืนรายการรหัสแบบฟอร์มที่อยู่ในกลุ่มที่เลือก (ALL / WEEKLY / PROJECT)
 */
function getExecScopedFormKeys() {
  const allKeys = (typeof ORDERED_ALL_FORM_KEYS !== 'undefined') ? ORDERED_ALL_FORM_KEYS : [];
  if (EXEC_STATE.scope === 'WEEKLY') {
    return allKeys.filter(k => {
      const sc = getFormSchemaByKey(k);
      return sc && sc.group === 'WEEKLY';
    });
  }
  if (EXEC_STATE.scope === 'PROJECT') {
    return allKeys.filter(k => {
      const sc = getFormSchemaByKey(k);
      return sc && (sc.group === 'PROJECT_SETUP' || sc.group === 'PROJECT_REPORT');
    });
  }
  return allKeys.slice();
}

/**
 * ดึงข้อมูลตัวเลขที่บันทึกไว้ของ 1 หน่วยงานใน 1 แบบฟอร์ม (พร้อมคำนวณช่อง computed อัตโนมัติ)
 */
function getExecUnitDataForForm(formKey, unitName, periodKeyOpt) {
  const schema = getFormSchemaByKey(formKey);
  if (!schema) return null;

  const pk = (schema.periodMode === 'SEMI_ANNUAL')
    ? ((periodKeyOpt || EXEC_STATE.period) === '12M' ? '12M' : '6M')
    : 'INIT';
  const storageKey = (schema.periodMode === 'SEMI_ANNUAL') ? `${formKey}__${pk}` : formKey;
  const savedMap = (STATE.bureauSummaries && STATE.bureauSummaries[storageKey]) ? STATE.bureauSummaries[storageKey] : {};
  const savedRec = savedMap[unitName];
  let data = (savedRec && savedRec.data) ? Object.assign({}, savedRec.data) : null;

  // เสริมข้อมูลสดจากฟอร์มเฉพาะทางเดิม (1.2, เอกสาร 1-1, เอกสาร 1-2) กรณียังไม่ซิงก์หรือมีข้อมูลใน List
  if (formKey === 'FORM_1_2') {
    const roster = (STATE.form12Roster && Array.isArray(STATE.form12Roster[unitName])) ? STATE.form12Roster[unitName] : [];
    if (roster.length > 0 && (!data || !(Number(data.totalPersons || 0) > 0))) {
      data = Object.assign({}, data || {}, { totalPersons: roster.length });
    }
  } else if (formKey === 'FORM_TAMBON') {
    const list = (STATE.formTambonList && Array.isArray(STATE.formTambonList[unitName])) ? STATE.formTambonList[unitName] : [];
    if (list.length > 0 && (!data || !(Number(data.stationCount || 0) > 0))) {
      let done = 0, pend = 0, pts = 0, offs = 0;
      list.forEach(r => {
        const st = String(r.orderStatus || '');
        if (st.includes('ดำเนินการแล้ว')) done++;
        else if (st.includes('อยู่ระหว่าง')) pend++;
        pts += Number(r.areaPoints || 0) || 0;
        offs += Number(r.assignedOfficers || 0) || 0;
      });
      data = Object.assign({}, data || {}, {
        stationCount: list.length,
        orderDoneCount: done,
        orderPendingCount: pend,
        totalPoints: pts,
        totalOfficers: offs
      });
    }
  } else if (formKey === 'FORM_WORKGROUP') {
    const list = (STATE.formWorkgroupList && Array.isArray(STATE.formWorkgroupList[unitName])) ? STATE.formWorkgroupList[unitName] : [];
    if (list.length > 0 && (!data || !(Number(data.stationCount || 0) > 0))) {
      let done = 0, pend = 0, reps = 0;
      list.forEach(r => {
        const st = String(r.orderStatus || '');
        if (st.includes('ดำเนินการแล้ว')) done++;
        else if (st.includes('อยู่ระหว่าง')) pend++;
        reps += Number(r.repCount || 0) || 0;
      });
      data = Object.assign({}, data || {}, {
        stationCount: list.length,
        orderDoneCount: done,
        orderPendingCount: pend,
        totalReps: reps
      });
    }
  }

  if (!data) return null;

  // คำนวณคอลัมน์ computed (sumOf / diffOf) ให้ครบถ้วนเสมอ
  (schema.columns || []).forEach(c => {
    if (c.type === 'computed') {
      if (Array.isArray(c.sumOf)) {
        data[c.key] = c.sumOf.reduce((s, k) => s + (Number(data[k] || 0) || 0), 0);
      } else if (Array.isArray(c.diffOf) && c.diffOf.length >= 2) {
        data[c.key] = (Number(data[c.diffOf[0]] || 0) || 0) - (Number(data[c.diffOf[1]] || 0) || 0);
      }
    }
  });

  return data;
}

/**
 * ตรวจว่าออบเจ็กต์ข้อมูลของ 1 หน่วยมีค่าจริง (ไม่ใช่ว่างเปล่าทั้งหมด) หรือเป็น Zero Report / N/A
 */
function isExecDataMeaningful(dataObj, schema) {
  if (!dataObj) return false;
  if (dataObj._isNA || dataObj._zeroReport) return true;
  return (schema.columns || []).some(c => {
    const v = dataObj[c.key];
    if (isNumericSummaryCol(c.type)) return (Number(v || 0) || 0) !== 0;
    return String(v != null ? v : '').trim() !== '';
  });
}

/**
 * สร้าง Snapshot สรุปผลรวมของ 1 แบบฟอร์มตามหน่วยและรอบที่เลือกในหน้าผู้บริหาร
 */
function getExecFormSnapshot(formKey, unitFilterOpt, periodKeyOpt) {
  const schema = getFormSchemaByKey(formKey);
  if (!schema) return null;

  const unitFilter = unitFilterOpt || EXEC_STATE.unit || 'ALL';
  const pk = (schema.periodMode === 'SEMI_ANNUAL')
    ? ((periodKeyOpt || EXEC_STATE.period) === '12M' ? '12M' : '6M')
    : 'INIT';
  const targetUnits = getTargetUnitsForFormJS(formKey);
  const isApplicableToUnit = (unitFilter === 'ALL') || targetUnits.includes(unitFilter);
  const scopedUnits = (unitFilter === 'ALL')
    ? targetUnits
    : (isApplicableToUnit ? [unitFilter] : []);

  const colTotals = {};
  (schema.columns || []).forEach(c => {
    if (isNumericSummaryCol(c.type)) colTotals[c.key] = 0;
  });

  let reportedCount = 0;
  let naCount = 0;
  let zeroCount = 0;
  let topUnit = null;
  const unitValues = {};
  const primaryKey = schema.primaryMetricKey || 'total';

  scopedUnits.forEach(uName => {
    const d = getExecUnitDataForForm(formKey, uName, pk);
    unitValues[uName] = 0;
    if (!d || !isExecDataMeaningful(d, schema)) return;

    if (d._isNA) {
      naCount++;
      return;
    }
    if (d._zeroReport) zeroCount++;
    reportedCount++;

    (schema.columns || []).forEach(c => {
      if (isNumericSummaryCol(c.type)) {
        colTotals[c.key] += (Number(d[c.key] || 0) || 0);
      }
    });

    const pVal = Number(d[primaryKey] || 0) || 0;
    unitValues[uName] = pVal;
    if (pVal > 0 && (!topUnit || pVal > topUnit.val)) {
      topUnit = { unit: uName, val: pVal };
    }
  });

  const totalPrimary = Number(colTotals[primaryKey] || 0) || 0;
  const hasNumericData = Object.values(colTotals).some(v => v !== 0);
  const hasData = (reportedCount > 0) || hasNumericData;

  return {
    formKey,
    schema,
    periodKey: pk,
    targetUnits,
    scopedUnits,
    isApplicableToUnit,
    totalTargets: scopedUnits.length,
    reportedCount,
    naCount,
    zeroCount,
    doneCount: reportedCount + naCount,
    colTotals,
    totalPrimary,
    hasData,
    topUnit,
    unitValues,
    detailLine: buildExecFormDetailSummary(formKey, colTotals, reportedCount, naCount, schema)
  };
}

/**
 * สร้างคำอธิบายตัวชี้วัดสำคัญสั้นๆ 1 บรรทัดสำหรับแสดงในตาราง Master Scorecard (อัปเดต FORM_7 เอกสารแนบ 2)
 */
function buildExecFormDetailSummary(formKey, t, reportedCount, naCount, schema) {
  if (reportedCount === 0 && naCount > 0) return `ไม่มีพื้นที่ / ไม่เกี่ยวข้อง (N/A ${naCount} หน่วย)`;
  if (reportedCount === 0) return 'ยังไม่มีข้อมูลบันทึกในระบบ';

  if (formKey === 'FORM_1_1') {
    const inc = Number(t.increased || 0);
    return `เดิม ${(t.prevCount || 0).toLocaleString()} • ใหม่ ${(t.newCount || 0).toLocaleString()} (${inc >= 0 ? '+' : ''}${inc.toLocaleString()}) • รวม 6 หน้าที่ ${(t.dutyTotal || 0).toLocaleString()}`;
  }
  if (formKey === 'FORM_1_2') {
    return `บัญชีรายชื่อตำรวจเกษียณจิตอาสารายบุคคล ${(t.totalPersons || 0).toLocaleString()} คน`;
  }
  if (formKey === 'FORM_2' || formKey === 'FORM_3') {
    const tot = Number(t.total || 0), res = Number(t.resolved || 0);
    const pct = tot > 0 ? ((res / tot) * 100).toFixed(1) : '0.0';
    return `รับแจ้ง ${tot.toLocaleString()} • แก้ไขแล้ว ${res.toLocaleString()} เรื่อง (${pct}%)`;
  }
  if (formKey === 'FORM_4') {
    return `สารเสพติด ${(t.drugs || 0).toLocaleString()} • ยา ${(t.medicine || 0).toLocaleString()} • สุรา ${(t.alcohol || 0).toLocaleString()} • จิตเวช ${(t.psychiatric || 0).toLocaleString()}`;
  }
  if (formKey === 'FORM_7') {
    const pT = Number(t.psychTreated || 0), pU = Number(t.psychUntreated || 0);
    const dT = Number(t.drugTreated || 0), dU = Number(t.drugUntreated || 0);
    return `จิตเวช ${(pT + pU).toLocaleString()} (รักษา ${pT.toLocaleString()} / ไม่รักษา ${pU.toLocaleString()}) • ยาเสพติด ${(dT + dU).toLocaleString()} (บำบัด ${dT.toLocaleString()} / ไม่บำบัด ${dU.toLocaleString()})`;
  }
  if (formKey === 'FORM_5') {
    return `FB ${(t.fb || 0).toLocaleString()} • LINE ${(t.lineOfficial || 0).toLocaleString()} • TikTok ${(t.tiktok || 0).toLocaleString()} • IG ${(t.ig || 0).toLocaleString()}`;
  }
  if (formKey === 'FORM_TAMBON') {
    return `ออกคำสั่งแล้ว ${(t.orderDoneCount || 0).toLocaleString()} / ${(t.stationCount || 0).toLocaleString()} สถานี • ${(t.totalPoints || 0).toLocaleString()} จุด • ${(t.totalOfficers || 0).toLocaleString()} นาย`;
  }
  if (formKey === 'FORM_WORKGROUP') {
    return `จัดตั้งแล้ว ${(t.orderDoneCount || 0).toLocaleString()} / ${(t.stationCount || 0).toLocaleString()} สถานี • ผู้แทน ${(t.totalReps || 0).toLocaleString()} นาย`;
  }
  if (formKey === 'DOC_2') {
    return `กำหนดวิชา ชมส. ${(t.subjectCount || 0).toLocaleString()} วิชา ใน ${(t.courseCount || 0).toLocaleString()} หลักสูตร`;
  }
  if (formKey === 'DOC_4_1' || formKey === 'DOC_9_1') {
    return `ใบสมัคร ${(t.applicantCount || 0).toLocaleString()} คน • ตรวจเอกสารครบ ${(t.verifiedCount || 0).toLocaleString()} คน`;
  }
  if (formKey === 'DOC_4_2') {
    return `คัดเลือก ${(t.selectedCount || 0).toLocaleString()} คน (${(t.stationCount || 0).toLocaleString()} สถานี) • ออกคำสั่งแล้ว ${(t.orderDoneCount || 0).toLocaleString()}`;
  }
  if (formKey === 'DOC_5') {
    return `รายงาน ${(t.divisionCount || 0).toLocaleString()} บก./ภ.จว. • ประชุมรับทราบปัญหาแล้ว ${(t.hasMeetingCount || 0).toLocaleString()} หน่วย`;
  }
  if (formKey === 'DOC_7') {
    const tot = Number(t.totalStations || 0), rep = Number(t.reportedStations || 0);
    const pct = tot > 0 ? ((rep / tot) * 100).toFixed(1) : '0.0';
    return `รายงาน ${rep.toLocaleString()} / ${tot.toLocaleString()} สถานี (${pct}%) • ไม่รายงาน ${(t.unreportedStations || 0).toLocaleString()}`;
  }
  if (formKey === 'DOC_8') {
    return `รพ.ตร. ออกหน่วยแพทย์เคลื่อนที่ ${(t.activityCount || 0).toLocaleString()} ครั้ง • ผู้ร่วมกิจกรรม ${(t.participantCount || 0).toLocaleString()} คน`;
  }
  if (formKey === 'DOC_9_2') {
    return `ภาคีผ่านอบรม ${(t.trainedNetworkCount || 0).toLocaleString()} คน • บันทึก CRIMES แล้ว ${(t.crimesDoneCount || 0).toLocaleString()} / ${(t.stationCount || 0).toLocaleString()} สถานี`;
  }
  if (formKey === 'DOC_9_3') {
    return `สมัคร ${(t.applicants || 0).toLocaleString()} • เข้ารับฝึก ${(t.attended || 0).toLocaleString()} • ผ่านการฝึก ${(t.passed || 0).toLocaleString()} คน`;
  }
  if (formKey === 'DOC_10') {
    const reach = (t.copCitizens || 0) + (t.dareStudents || 0) + (t.cptedCitizens || 0) + (t.guardPersons || 0);
    return `งบ ${fmtBaht(t.budgetAmount || 0)} บ. • อบรม COP ${(t.trainedOfficers || 0).toLocaleString()} นาย • ผู้ร่วมกิจกรรมรวม ${reach.toLocaleString()} คน`;
  }
  if (formKey === 'DOC_11_1') {
    return `ตร.เกษียณฯ ${(t.retiredTotal || 0).toLocaleString()} คน (${(t.retiredDutyTotal || 0).toLocaleString()} หน้าที่) • ภาคีฯ ${(t.networkTotal || 0).toLocaleString()} คน`;
  }
  if (formKey === 'DOC_11_2') {
    return `บริการ ${(t.serviceTimes || 0).toLocaleString()} • เบาะแส ${(t.tipOffTimes || 0).toLocaleString()} • ประสานชุมชน ${(t.coordTimes || 0).toLocaleString()} • อื่นๆ ${(t.otherTimes || 0).toLocaleString()} ครั้ง`;
  }
  if (formKey === 'DOC_12_1') {
    return `MOU ${(t.mouDone || 0).toLocaleString()}/${(t.mouTarget || 0).toLocaleString()} แห่ง • ${(t.projectCount || 0).toLocaleString()} โครงการ • ขอรับ ${fmtBaht(t.budgetRequested || 0)} / ได้รับ ${fmtBaht(t.budgetReceived || 0)} บ.`;
  }
  if (formKey === 'DOC_12_2' || formKey === 'DOC_12_3') {
    return `${(t.projectCount || 0).toLocaleString()} โครงการ • ขอรับ ${fmtBaht(t.budgetRequested || 0)} / ได้รับ ${fmtBaht(t.budgetReceived || 0)} บาท`;
  }
  if (formKey === 'DOC_13') {
    return `ตรวจติดตามแล้ว ${(t.inspectedCount || 0).toLocaleString()} โครงการ (จาก ${(reportedCount * 4).toLocaleString()} เป้าหมายของหน่วยที่รายงาน)`;
  }
  if (formKey === 'DOC_18_5') {
    return `ปฏิบัติ 5 กิจกรรมชายแดน ${(t.totalTimes || 0).toLocaleString()} ครั้ง • ประชาชนเข้าร่วม ${(t.totalPersons || 0).toLocaleString()} คน` + (naCount > 0 ? ` (N/A ${naCount})` : '');
  }
  if (formKey === 'OTHER') {
    return `เอกสารคำสั่ง / MOU / อื่นๆ รวม ${(t.docCount || 0).toLocaleString()} ฉบับ`;
  }
  return `รายงานแล้ว ${reportedCount} หน่วย`;
}

// ==========================================================================
// 3. ฟังก์ชันหลักวาดหน้าแดชบอร์ดนำเสนอผู้บริหาร (renderExecutiveBoardView)
// ==========================================================================
function populateExecUnitSelect() {
  const sel = document.getElementById('execUnitSelect');
  if (!sel) return;
  const prev = EXEC_STATE.unit || 'ALL';

  const mainBureaus = STATE.bureaus || DEFAULT_BUREAUS;
  const mainSpecials = ['รพ.ตร.', 'บช.ศ.', 'รร.นรต.', 'วพ.ตร.'];
  const trainingCenters = (STATE.trainingUnits13 || DEFAULT_TRAINING_UNITS_13).filter(u => String(u).startsWith('ศฝร.'));

  const buildOpts = (arr) => arr
    .map(u => `<option value="${escapeHtml(u)}" class="text-slate-900">${escapeHtml(u)}</option>`)
    .join('');

  sel.innerHTML =
    `<option value="ALL" class="text-slate-900">ภาพรวมทั้ง ตร. (ทุกหน่วย)</option>` +
    `<optgroup label="10 กองบัญชาการหลัก" class="text-slate-900">${buildOpts(mainBureaus)}</optgroup>` +
    `<optgroup label="หน่วยพิเศษ / หน่วยฝึกอบรมหลัก" class="text-slate-900">${buildOpts(mainSpecials)}</optgroup>` +
    (trainingCenters.length
      ? `<optgroup label="ศูนย์ฝึกอบรม (ศฝร. — เอกสาร 2)" class="text-slate-900">${buildOpts(trainingCenters)}</optgroup>`
      : '');

  sel.value = Array.from(sel.options).some(o => o.value === prev) ? prev : 'ALL';
  EXEC_STATE.unit = sel.value;
}

function updateExecHeaderMeta() {
  const scopeNames = {
    ALL: 'ทั้งหมด (27 แบบฟอร์ม)',
    WEEKLY: 'เฉพาะงานประจำ (7 ฟอร์ม)',
    PROJECT: 'เฉพาะโครงการ ชมส. 2570 (19 ฟอร์ม)'
  };
  const dataModeSuffix = EXEC_STATE.dataMode === 'HAS_DATA' ? ' • เฉพาะที่มีข้อมูล' : '';
  setElText('execScopeSummaryBadge', `กำลังแสดง: ${scopeNames[EXEC_STATE.scope] || scopeNames.ALL}${dataModeSuffix}`);

  const unitText = EXEC_STATE.unit === 'ALL' ? `ภาพรวมทั้ง ${STATE.orgName}` : `เจาะลึกเฉพาะหน่วย: ${EXEC_STATE.unit}`;
  const periodText = (EXEC_STATE.scope === 'WEEKLY')
    ? 'รอบรายงานประจำสัปดาห์'
    : getPeriodLabelThaiJS(EXEC_STATE.period);
  setElText('execHeaderSubtitle', `${unitText} • ${periodText}`);
  setElText('execPresentBannerText', `โหมดนำเสนอผู้บริหาร — ${unitText} (${scopeNames[EXEC_STATE.scope]})`);

  document.querySelectorAll('.exec-scope-btn').forEach(btn => {
    const act = (btn.dataset.execscope === EXEC_STATE.scope);
    btn.className = act
      ? 'exec-scope-btn px-2.5 py-1.5 rounded-lg text-xs font-bold transition bg-amber-400 text-navy-900 shadow-2xs'
      : 'exec-scope-btn px-2.5 py-1.5 rounded-lg text-xs font-bold transition text-blue-100 hover:bg-white/10';
  });

  document.querySelectorAll('.exec-datamode-btn').forEach(btn => {
    const act = (btn.dataset.execdatamode === EXEC_STATE.dataMode);
    btn.className = act
      ? 'exec-datamode-btn px-2.5 py-1.5 rounded-lg text-xs font-bold transition bg-white text-navy-900 shadow-2xs'
      : 'exec-datamode-btn px-2.5 py-1.5 rounded-lg text-xs font-bold transition text-blue-100 hover:bg-white/10';
  });

  const periodWrap = document.getElementById('execPeriodToggleWrap');
  if (periodWrap) periodWrap.classList.toggle('hidden', EXEC_STATE.scope === 'WEEKLY');

  document.querySelectorAll('.exec-period-btn').forEach(btn => {
    const act = (btn.dataset.execperiod === EXEC_STATE.period);
    btn.className = act
      ? 'exec-period-btn px-2.5 py-1 rounded-lg text-xs font-bold transition bg-emerald-500 text-white shadow-2xs'
      : 'exec-period-btn px-2.5 py-1 rounded-lg text-xs font-bold transition text-blue-100 hover:bg-white/10';
  });
}

function updateExecChart4ToggleUI() {
  document.querySelectorAll('.exec-c4-btn').forEach(btn => {
    const act = (btn.dataset.exec4mode === EXEC_STATE.chart4Mode);
    btn.className = act
      ? 'exec-c4-btn px-2 py-0.5 rounded-md text-[11px] font-bold bg-navy-700 text-white transition'
      : 'exec-c4-btn px-2 py-0.5 rounded-md text-[11px] font-bold text-slate-600 hover:bg-white transition';
  });
}

function renderExecutiveBoardView() {
  if (!document.getElementById('view-EXECUTIVE')) return;

  populateExecUnitSelect();
  updateExecHeaderMeta();
  updateExecChart4ToggleUI();

  // หากเจาะดู บช. เดี่ยว ให้เตรียมโหลดข้อมูลราย บก. จาก 00_Division_Summary ไว้ล่วงหน้า
  if (EXEC_STATE.unit !== 'ALL' && window.CRSBureauDrilldown && typeof window.CRSBureauDrilldown.ensureAllDivisionsLoaded === 'function') {
    window.CRSBureauDrilldown.ensureAllDivisionsLoaded(() => {
      if (STATE.activeTab === 'EXECUTIVE' && EXEC_STATE.unit !== 'ALL') {
        renderExecChart1();
      }
    });
  }

  const scopedKeys = getExecScopedFormKeys();
  const allSnapsMap = {};
  (typeof ORDERED_ALL_FORM_KEYS !== 'undefined' ? ORDERED_ALL_FORM_KEYS : []).forEach(fk => {
    allSnapsMap[fk] = getExecFormSnapshot(fk, EXEC_STATE.unit, EXEC_STATE.period);
  });

  const scopedSnaps = scopedKeys
    .map(fk => allSnapsMap[fk])
    .filter(s => s && s.isApplicableToUnit);
  const withDataCount = scopedSnaps.filter(s => s.hasData).length;
  setElText('execHasDataCountBadge', `${withDataCount}/${scopedSnaps.length}`);

  renderExecHeroKpis(allSnapsMap);
  renderExecAllCharts(allSnapsMap, scopedSnaps);
  renderExecScorecard(scopedSnaps);
}

// ==========================================================================
// 4. โซน 2: การ์ดตัวเลขไฮไลต์ผู้บริหาร 6 มิติ (Hero Executive KPIs)
// ==========================================================================
function renderExecHeroKpis(snaps) {
  const grid = document.getElementById('execHeroKpiGrid');
  if (!grid) return;

  const getVal = (fk, col) => (snaps[fk] && snaps[fk].colTotals) ? (Number(snaps[fk].colTotals[col] || 0) || 0) : 0;
  const scope = EXEC_STATE.scope;
  const onlyData = (EXEC_STATE.dataMode === 'HAS_DATA');

  // 1) กำลังพลจิตอาสา & เครือข่ายประชาชน
  const retired11 = getVal('FORM_1_1', 'newCount');
  const retired42 = getVal('DOC_4_2', 'selectedCount');
  const retired111 = getVal('DOC_11_1', 'retiredTotal');
  const bestRetired = Math.max(retired11, retired42, retired111);
  const network92 = getVal('DOC_9_2', 'trainedNetworkCount');
  const network93 = getVal('DOC_9_3', 'passed');
  const network111 = getVal('DOC_11_1', 'networkTotal');
  const bestNetwork = Math.max(network92, network93, network111);
  const guards10 = getVal('DOC_10', 'guardPersons');
  const totalForce = (scope === 'WEEKLY') ? retired11 : ((scope === 'PROJECT') ? (Math.max(retired42, retired111) + bestNetwork + guards10) : (bestRetired + bestNetwork + guards10));

  // 2) ปัญหาความต้องการของประชาชน (ฟอร์ม 2 + ฟอร์ม 3)
  const probTotal = getVal('FORM_2', 'total') + getVal('FORM_3', 'total');
  const probResolved = getVal('FORM_2', 'resolved') + getVal('FORM_3', 'resolved');
  const probPct = probTotal > 0 ? ((probResolved / probTotal) * 100).toFixed(1) : '0.0';

  // 3) บุคคลคลุ้มคลั่ง (ฟอร์ม 4 & ฟอร์ม 7 เอกสารแนบ 2)
  const mental4 = getVal('FORM_4', 'total');
  const mental7 = getVal('FORM_7', 'total');
  const mentalLead = Math.max(mental4, mental7);
  const f7Untreated = getVal('FORM_7', 'psychUntreated') + getVal('FORM_7', 'drugUntreated');

  // 4) การครอบครองพื้นที่สื่อ (ฟอร์ม 5)
  const mediaTotal = getVal('FORM_5', 'total');
  const mediaChs = [
    { n: 'Facebook', v: getVal('FORM_5', 'fb') },
    { n: 'LINE official', v: getVal('FORM_5', 'lineOfficial') },
    { n: 'TikTok', v: getVal('FORM_5', 'tiktok') },
    { n: 'Instagram', v: getVal('FORM_5', 'ig') },
    { n: 'อื่น ๆ', v: getVal('FORM_5', 'other') }
  ].sort((a, b) => b.v - a.v);
  const topMedia = (mediaChs[0] && mediaChs[0].v > 0) ? `${mediaChs[0].n} (${mediaChs[0].v.toLocaleString()})` : 'ยังไม่มีข้อมูลช่องทาง';

  // 5) งบประมาณสนับสนุนตามระเบียบ ก.ต.ช. (12.1 + 12.2 + 12.3) และงบ ชมส. (10)
  const ktcReq = getVal('DOC_12_1', 'budgetRequested') + getVal('DOC_12_2', 'budgetRequested') + getVal('DOC_12_3', 'budgetRequested');
  const ktcRec = getVal('DOC_12_1', 'budgetReceived') + getVal('DOC_12_2', 'budgetReceived') + getVal('DOC_12_3', 'budgetReceived');
  const chmsBudget = getVal('DOC_10', 'budgetAmount');
  const totalBudgetVal = ktcRec + chmsBudget;
  const ktcPct = ktcReq > 0 ? ((ktcRec / ktcReq) * 100).toFixed(1) : '0.0';

  // 6) การเข้าถึงชุมชนและโครงการพิเศษ (เอกสาร 10, 11-2, 18-5, 8 รพ.ตร.)
  const reachPeople = getVal('DOC_10', 'copCitizens') + getVal('DOC_10', 'dareStudents') + getVal('DOC_10', 'cptedCitizens') +
    getVal('DOC_18_5', 'totalPersons') + getVal('DOC_8', 'participantCount');
  const reachTimes = getVal('DOC_10', 'totalActivities') + getVal('DOC_11_2', 'totalTimes') +
    getVal('DOC_18_5', 'totalTimes') + getVal('DOC_8', 'activityCount');

  const allCards = [
    {
      scopes: ['ALL', 'WEEKLY', 'PROJECT'],
      hasVal: totalForce > 0,
      icon: '👮',
      title: scope === 'WEEKLY' ? 'ตำรวจเกษียณจิตอาสา (ฟอร์ม 1.1)' : 'กำลังพลจิตอาสา & เครือข่ายประชาชน',
      value: `${totalForce.toLocaleString()} คน`,
      sub: scope === 'WEEKLY'
        ? `เพิ่มขึ้น ${(getVal('FORM_1_1', 'increased') >= 0 ? '+' : '')}${getVal('FORM_1_1', 'increased').toLocaleString()} คน • รวม 6 หน้าที่ ${getVal('FORM_1_1', 'dutyTotal').toLocaleString()}`
        : `ตร.เกษียณฯ ${bestRetired.toLocaleString()} • ภาคีฯ ${bestNetwork.toLocaleString()} • รปภ. ${guards10.toLocaleString()} คน`,
      accent: 'border-l-navy-700 bg-white',
      valCls: 'text-navy-900'
    },
    {
      scopes: ['ALL', 'WEEKLY'],
      hasVal: probTotal > 0 || probResolved > 0,
      icon: '📣',
      title: 'แก้ไขปัญหาความต้องการ ปชช. (ฟอร์ม 2+3)',
      value: `${probTotal.toLocaleString()} เรื่อง`,
      sub: `แก้ไขแล้ว ${probResolved.toLocaleString()} เรื่อง (ร้อยละ ${probPct}%)`,
      accent: 'border-l-emerald-500 bg-white',
      valCls: 'text-emerald-700'
    },
    {
      scopes: ['ALL', 'WEEKLY'],
      hasVal: mentalLead > 0,
      icon: '🚨',
      title: 'สำรวจ/ขึ้นทะเบียนบุคคลคลุ้มคลั่ง (4 & 7)',
      value: `${mentalLead.toLocaleString()} คน`,
      sub: `ฟอร์ม 4: ${mental4.toLocaleString()} คน • ฟอร์ม 7: ${mental7.toLocaleString()} คน` + (f7Untreated > 0 ? ` (ยังไม่รักษา/บำบัด ${f7Untreated.toLocaleString()})` : ''),
      accent: 'border-l-rose-500 bg-white',
      valCls: 'text-rose-700'
    },
    {
      scopes: ['ALL', 'WEEKLY'],
      hasVal: mediaTotal > 0,
      icon: '📱',
      title: 'ครอบครองพื้นที่สื่อประชาสัมพันธ์ (ฟอร์ม 5)',
      value: `${mediaTotal.toLocaleString()} โพสต์`,
      sub: `ช่องทางสูงสุด: ${topMedia}`,
      accent: 'border-l-sky-500 bg-white',
      valCls: 'text-sky-700'
    },
    {
      scopes: ['ALL', 'PROJECT'],
      hasVal: totalBudgetVal > 0 || ktcReq > 0,
      icon: '💰',
      title: 'งบสนับสนุน ก.ต.ช. (12.1–12.3) & งบ ชมส.',
      value: `${fmtBaht(totalBudgetVal)} บ.`,
      sub: `ก.ต.ช. ได้รับ ${fmtBaht(ktcRec)} บ. (${ktcPct}% ของคำขอ) • งบ ชมส. ${fmtBaht(chmsBudget)} บ.`,
      accent: 'border-l-amber-500 bg-white',
      valCls: 'text-amber-700'
    },
    {
      scopes: ['ALL', 'PROJECT'],
      hasVal: reachPeople > 0 || reachTimes > 0,
      icon: '🤝',
      title: 'การเข้าถึงชุมชน & โครงการพิเศษ (8,10,11-2,18-5)',
      value: `${reachPeople.toLocaleString()} คน`,
      sub: `ปฏิบัติกิจกรรมรวม ${reachTimes.toLocaleString()} ครั้ง (COP/DARE/CPTED/อสตบ./ชายแดน/รพ.ตร.)`,
      accent: 'border-l-indigo-500 bg-white',
      valCls: 'text-indigo-700'
    }
  ];

  const visibleCards = allCards.filter(c => c.scopes.includes(scope) && (!onlyData || c.hasVal));

  if (!visibleCards.length) {
    grid.innerHTML = `
      <div class="col-span-full bg-white rounded-2xl border border-slate-200 p-6 text-center text-xs text-slate-500">
        ยังไม่มีตัวเลขสรุปในหมวดและหน่วยงานที่เลือก (กด <b>📋 แสดงทั้งหมด</b> เพื่อดูการ์ดตัวชี้วัดทั้งหมด)
      </div>`;
    return;
  }

  grid.innerHTML = visibleCards.map(c => `
    <div class="rounded-2xl border border-slate-200 border-l-4 ${c.accent} p-4 shadow-xs hover:shadow-sm transition flex items-start justify-between gap-3">
      <div class="min-w-0 flex-1">
        <p class="text-xs font-bold text-slate-500">${escapeHtml(c.title)}</p>
        <p class="text-2xl sm:text-[26px] font-extrabold mt-1 leading-tight ${c.valCls}">${escapeHtml(c.value)}</p>
        <p class="text-[11px] text-slate-500 mt-1.5 leading-snug">${escapeHtml(c.sub)}</p>
      </div>
      <div class="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-xl shrink-0">${c.icon}</div>
    </div>`).join('');
}

// ==========================================================================
// 5. โซน 3: แผงกราฟเชิงยุทธศาสตร์ 6 มิติ (Chart.js + เจาะราย บก.น.1–9 / ภ.จว.)
// ==========================================================================
function destroyExecChart(slotKey) {
  if (EXEC_STATE.charts[slotKey]) {
    try { EXEC_STATE.charts[slotKey].destroy(); } catch (e) {}
    EXEC_STATE.charts[slotKey] = null;
  }
}

function setExecChartCardVisible(num, isVisible) {
  const card = document.getElementById('execChartCard-' + num);
  if (card) card.classList.toggle('hidden', !isVisible);
  return isVisible;
}

function syncExecChartsDarkTheme() {
  if (window.EnterpriseUI && typeof window.EnterpriseUI.syncCharts === 'function') {
    setTimeout(window.EnterpriseUI.syncCharts, 40);
  }
}

function renderExecAllCharts(allSnaps, scopedSnaps) {
  if (typeof Chart === 'undefined') return;

  const scope = EXEC_STATE.scope;
  const onlyData = (EXEC_STATE.dataMode === 'HAS_DATA');
  let visibleCount = 0;

  const c1Options = scopedSnaps.filter(s => !onlyData || s.hasData);
  const c1Sel = document.getElementById('execChart1FormSelect');
  if (c1Sel) {
    if (c1Options.length > 0) {
      c1Sel.innerHTML = c1Options.map(s => `<option value="${escapeHtml(s.formKey)}">${escapeHtml(s.schema.short)}</option>`).join('');
      if (!c1Options.some(s => s.formKey === EXEC_STATE.chart1FormKey)) {
        const firstWithData = c1Options.find(s => s.hasData) || c1Options[0];
        EXEC_STATE.chart1FormKey = firstWithData.formKey;
      }
      c1Sel.value = EXEC_STATE.chart1FormKey;
    } else {
      c1Sel.innerHTML = '<option value="">-- ไม่มีฟอร์มที่มีข้อมูล --</option>';
    }
  }

  // กราฟที่ 1: เปรียบเทียบรายหน่วย / เจาะราย บก.น.1–9 / ภ.จว.
  if (c1Options.length > 0 && setExecChartCardVisible(1, true)) {
    visibleCount++;
    renderExecChart1();
  } else {
    destroyExecChart('c1');
    setExecChartCardVisible(1, false);
  }

  // กราฟที่ 2: โครงสร้างกำลังพลจิตอาสาและเครือข่ายประชาชน
  if (renderExecChart2(allSnaps, scope, onlyData)) visibleCount++;

  // กราฟที่ 3: ปัญหาความต้องการประชาชน (เฉพาะ ALL / WEEKLY)
  if ((scope === 'ALL' || scope === 'WEEKLY') && renderExecChart3(allSnaps, onlyData)) visibleCount++;
  else { destroyExecChart('c3'); setExecChartCardVisible(3, false); }

  // กราฟที่ 4: พื้นที่สื่อ / บุคคลคลุ้มคลั่ง (เฉพาะ ALL / WEEKLY)
  if ((scope === 'ALL' || scope === 'WEEKLY') && renderExecChart4(allSnaps, onlyData)) visibleCount++;
  else { destroyExecChart('c4'); setExecChartCardVisible(4, false); }

  // กราฟที่ 5: งบประมาณตามระเบียบ ก.ต.ช. (เฉพาะ ALL / PROJECT)
  if ((scope === 'ALL' || scope === 'PROJECT') && renderExecChart5(allSnaps, onlyData)) visibleCount++;
  else { destroyExecChart('c5'); setExecChartCardVisible(5, false); }

  // กราฟที่ 6: ร้อยละความคืบหน้าโครงการ 2570 (เฉพาะ ALL / PROJECT)
  if ((scope === 'ALL' || scope === 'PROJECT') && renderExecChart6(allSnaps, onlyData)) visibleCount++;
  else { destroyExecChart('c6'); setExecChartCardVisible(6, false); }

  const emptyNotice = document.getElementById('execChartsEmptyNotice');
  if (emptyNotice) emptyNotice.classList.toggle('hidden', visibleCount > 0);
  syncExecChartsDarkTheme();
}

/**
 * สร้าง/อัปเดตปุ่มควบคุมเสริมบนหัวการ์ดกราฟที่ 1 (ปุ่มสลับ ราย บก. ↔ รายคอลัมน์ + ปุ่มกลับภาพรวม ตร.)
 */
function renderExecChart1UnitToolbar(supportsDivisions) {
  const sel = document.getElementById('execChart1FormSelect');
  if (!sel || !sel.parentElement) return;

  let bar = document.getElementById('execChart1DrillBar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'execChart1DrillBar';
    bar.className = 'no-print flex flex-wrap items-center gap-1.5 mb-2';
    sel.parentElement.insertAdjacentElement('afterend', bar);
  }

  if (EXEC_STATE.unit === 'ALL') {
    bar.classList.add('hidden');
    bar.innerHTML = '';
    return;
  }

  bar.classList.remove('hidden');
  const isDivView = (EXEC_STATE.chart1UnitView !== 'COLUMNS');

  bar.innerHTML = `
    <button type="button" onclick="onExecUnitChange('ALL')"
      class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 transition">
      ↩ กลับภาพรวมทั้ง ตร.
    </button>
    ${supportsDivisions ? `
      <div class="inline-flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
        <button type="button" onclick="setExecChart1UnitView('DIVISIONS')"
          class="px-2 py-0.5 rounded-md text-[11px] font-bold transition ${isDivView ? 'bg-navy-700 text-white' : 'text-slate-600 hover:bg-white'}">
          🏛️ ราย บก./ภ.จว.
        </button>
        <button type="button" onclick="setExecChart1UnitView('COLUMNS')"
          class="px-2 py-0.5 rounded-md text-[11px] font-bold transition ${!isDivView ? 'bg-navy-700 text-white' : 'text-slate-600 hover:bg-white'}">
          📊 รายคอลัมน์
        </button>
      </div>` : ''}
  `;
}

/**
 * ดึงข้อมูลแยกตาม บก./ภ.จว. ของ 1 แบบฟอร์ม ใน 1 กองบัญชาการ สำหรับกราฟที่ 1 หน้าผู้บริหาร
 */
function buildExecDivisionSeriesForChart1(snap, bureauName) {
  const fk = snap.formKey;
  const schema = snap.schema;
  const pk = snap.periodKey;
  const unitLabel = schema.unit || 'รายการ';
  const stdDivs = getExecDivisionsList(bureauName);

  if (stdDivs.length <= 1) return null;
  if (schema.detailMode === 'FIXED_DOC10' || schema.detailMode === 'FIXED_ROWS' || fk === 'DOC_8' || fk === 'DOC_2') {
    return null;
  }

  // 1) กลุ่มงานประจำ 6 ฟอร์ม + 4-1, 9-1, OTHER (จาก 00_Division_Summary / JS_10)
  if (window.CRSBureauDrilldown && window.CRSBureauDrilldown.isEditableDivForm(fk)) {
    const storageKey = (schema.periodMode === 'SEMI_ANNUAL') ? `${fk}__${pk}` : fk;
    const divInfo = window.CRSBureauDrilldown.getLiveDivisionRows(fk, bureauName, pk);

    if (!divInfo.loaded) {
      window.CRSBureauDrilldown.ensureDivisionsLoaded(storageKey, () => {
        if (STATE.activeTab === 'EXECUTIVE' && EXEC_STATE.unit === bureauName) renderExecChart1();
      });
    }

    const rows = (divInfo.rows && divInfo.rows.length)
      ? divInfo.rows
      : stdDivs.map(dn => ({ divisionName: dn, data: {}, hasData: false }));
    const labels = rows.map(r => r.divisionName);
    const pKey = schema.primaryMetricKey || 'total';
    const values = rows.map(r => Number((r.data && r.data[pKey]) || 0) || 0);
    const subMsg = !divInfo.loaded
      ? `⏳ กำลังโหลดข้อมูลราย บก./ภ.จว. ของ ${bureauName}...`
      : (divInfo.hasDivData
        ? `เปรียบเทียบ ${labels.length} หน่วยในสังกัด ${bureauName} (${unitLabel})`
        : `ยังไม่ได้กรอกย่อยราย บก. ของ ${bureauName} (กดสลับดู "📊 รายคอลัมน์" หรือกรอกราย บก. ในหน้า 5)`);

    return {
      labels,
      subMsg,
      hasData: divInfo.hasDivData,
      datasets: [{
        label: `${schema.short} — ${bureauName} (${unitLabel})`,
        data: values,
        backgroundColor: labels.map((_, idx) => idx === 0 ? '#1B316B' : 'rgba(37, 99, 235, 0.84)'),
        borderRadius: 6
      }]
    };
  }

  // 2) ฟอร์มรายสถานี / รายชื่อชุดเดิม (1.2, เอกสาร 1-1, เอกสาร 1-2)
  const orderedLabels = stdDivs.slice();
  const bucket = {};
  stdDivs.forEach(d => { bucket[d] = 0; });
  const addToDiv = (rawDiv, val) => {
    const lbl = execMatchDivToStd(rawDiv, stdDivs);
    if (bucket[lbl] === undefined) {
      bucket[lbl] = 0;
      orderedLabels.push(lbl);
    }
    bucket[lbl] += (Number(val || 0) || 0);
  };

  if (fk === 'FORM_1_2') {
    const list = (STATE.form12Roster && Array.isArray(STATE.form12Roster[bureauName])) ? STATE.form12Roster[bureauName] : [];
    list.forEach(r => addToDiv(r.division, 1));
    const vals = orderedLabels.map(d => bucket[d] || 0);
    return {
      labels: orderedLabels,
      subMsg: `บัญชีรายชื่อแยกราย บก./ภ.จว. ในสังกัด ${bureauName} (รวม ${vals.reduce((a, b) => a + b, 0).toLocaleString()} คน)`,
      hasData: list.length > 0,
      datasets: [{ label: `รายชื่อ (คน)`, data: vals, backgroundColor: SUMMARY_CHART_COLORS.navySoft, borderRadius: 6 }]
    };
  }

  if (fk === 'FORM_TAMBON' || fk === 'FORM_WORKGROUP') {
    const isT = (fk === 'FORM_TAMBON');
    const list = isT
      ? ((STATE.formTambonList && Array.isArray(STATE.formTambonList[bureauName])) ? STATE.formTambonList[bureauName] : [])
      : ((STATE.formWorkgroupList && Array.isArray(STATE.formWorkgroupList[bureauName])) ? STATE.formWorkgroupList[bureauName] : []);
    const doneMap = {}, pendMap = {};
    orderedLabels.forEach(d => { doneMap[d] = 0; pendMap[d] = 0; });
    list.forEach(r => {
      const lbl = execMatchDivToStd(r.division, stdDivs);
      if (doneMap[lbl] === undefined) { doneMap[lbl] = 0; pendMap[lbl] = 0; orderedLabels.push(lbl); }
      const st = String(r.orderStatus || '');
      if (st.includes('ดำเนินการแล้ว')) doneMap[lbl]++;
      else pendMap[lbl]++;
    });
    return {
      labels: orderedLabels,
      subMsg: `สถานะออกคำสั่งแยกราย บก./ภ.จว. ในสังกัด ${bureauName} (รวม ${list.length.toLocaleString()} สถานี)`,
      hasData: list.length > 0,
      stacked: true,
      datasets: [
        { label: 'ดำเนินการแล้ว (สถานี)', data: orderedLabels.map(d => doneMap[d] || 0), backgroundColor: SUMMARY_CHART_COLORS.emerald, borderRadius: 4 },
        { label: 'อยู่ระหว่างดำเนินการ (สถานี)', data: orderedLabels.map(d => pendMap[d] || 0), backgroundColor: SUMMARY_CHART_COLORS.amber, borderRadius: 4 }
      ]
    };
  }

  // 3) เอกสารโครงการฯ ราย บก./สถานี (DOC_4_2, DOC_5, DOC_7, DOC_9_2, DOC_9_3, DOC_11_1, DOC_11_2, DOC_12_1–12_3)
  const slotKey = `${fk}__${pk}`;
  const slotCache = (STATE.projectDetailsCache && STATE.projectDetailsCache[slotKey]) ? STATE.projectDetailsCache[slotKey] : null;
  if (!slotCache && IS_GAS && typeof fetchProjectDetailsSlot === 'function') {
    fetchProjectDetailsSlot(fk, pk, () => {
      if (STATE.activeTab === 'EXECUTIVE' && EXEC_STATE.unit === bureauName) renderExecChart1();
    });
    return {
      labels: orderedLabels,
      subMsg: `⏳ กำลังโหลดรายละเอียดราย บก./ภ.จว. ของ ${bureauName}...`,
      hasData: false,
      datasets: [{ label: `${schema.short} (${unitLabel})`, data: orderedLabels.map(() => 0), backgroundColor: SUMMARY_CHART_COLORS.navySoft, borderRadius: 6 }]
    };
  }

  const rec = (slotCache && slotCache[bureauName]) ? slotCache[bureauName] : null;
  const p = (rec && rec.payload) ? rec.payload : {};
  const rows = Array.isArray(p.rows) ? p.rows : (Array.isArray(p.primaryRows) ? p.primaryRows : []);

  rows.forEach(r => {
    const rawDiv = r.division || r.unitName || r.agency || '';
    let val = 1;
    if (fk === 'DOC_4_2') val = Number(r.volunteerCount || 0);
    else if (fk === 'DOC_5') val = ['adminInfo', 'localLeaderInfo', 'landmarkInfo', 'otherInfo', 'meetingStatus'].filter(k => String(r[k] || '').trim() === 'มี').length;
    else if (fk === 'DOC_7') val = Number(r.reportedStations || 0);
    else if (fk === 'DOC_9_2') val = Number(r.trainedCount || 0);
    else if (fk === 'DOC_9_3') val = Number(r.passed || 0);
    else if (fk === 'DOC_11_1') val = Number(r.retiredCount || 0);
    else if (fk === 'DOC_11_2') val = Number(r.serviceTimes || 0) + Number(r.tipOffTimes || 0) + Number(r.coordTimes || 0) + Number(r.otherTimes || 0);
    else if (fk === 'DOC_12_1' || fk === 'DOC_12_2' || fk === 'DOC_12_3') val = Number(r.budgetReceived || 0);
    addToDiv(rawDiv, val);
  });

  const vals = orderedLabels.map(d => bucket[d] || 0);
  return {
    labels: orderedLabels,
    subMsg: rows.length > 0
      ? `เปรียบเทียบราย บก./ภ.จว. ในสังกัด ${bureauName} (${unitLabel})`
      : `ยังไม่มีข้อมูลรายละเอียดราย บก. ของ ${bureauName} ในรอบนี้`,
    hasData: rows.length > 0,
    datasets: [{ label: `${schema.short} (${unitLabel})`, data: vals, backgroundColor: SUMMARY_CHART_COLORS.navySoft, borderRadius: 6 }]
  };
}

/**
 * กราฟที่ 1:
 *   - โหมดทั้ง ตร. (ALL): เปรียบเทียบ 10 บช. พร้อมคลิกแท่งเพื่อเจาะเข้า บช. นั้นทันที
 *   - โหมดเลือก บช. (เช่น บช.น.): แสดงแท่งเปรียบเทียบ บก.น.1 – บก.น.9 (สลับดูรายคอลัมน์ได้)
 */
function renderExecChart1() {
  destroyExecChart('c1');
  const canvas = document.getElementById('execChart1');
  const sel = document.getElementById('execChart1FormSelect');
  if (!canvas || !sel || !sel.value) return;

  EXEC_STATE.chart1FormKey = sel.value;
  const snap = getExecFormSnapshot(EXEC_STATE.chart1FormKey, EXEC_STATE.unit, EXEC_STATE.period);
  if (!snap) return;

  const unitLabel = snap.schema.unit || 'รายการ';

  if (EXEC_STATE.unit === 'ALL') {
    renderExecChart1UnitToolbar(false);
    const labels = snap.scopedUnits;
    const values = labels.map(u => Number(snap.unitValues[u] || 0) || 0);
    setElText('execChart1Title', `1. เปรียบเทียบรายหน่วย: ${snap.schema.short}`);
    setElText('execChart1Sub', `ตัวชี้วัดหลัก (${unitLabel}) • คลิกแท่ง บช. เพื่อเจาะดูระดับ บก./ภ.จว. ได้ทันที`);

    const opts = buildStandardBarOptions(unitLabel, false);
    const canDrill = labels.some(u => getExecDivisionsList(u).length > 1);
    if (canDrill) {
      canvas.classList.add('chart-canvas-clickable');
      opts.onClick = (_evt, elements) => {
        if (!elements || !elements.length) return;
        const clickedUnit = labels[elements[0].index];
        if (clickedUnit) onExecUnitChange(clickedUnit);
      };
    } else {
      canvas.classList.remove('chart-canvas-clickable');
    }

    EXEC_STATE.charts.c1 = new Chart(canvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: `${snap.schema.short} (${unitLabel})`,
          data: values,
          backgroundColor: labels.map((_, idx) => idx === 0 ? '#1B316B' : 'rgba(37, 99, 235, 0.82)'),
          borderRadius: 6
        }]
      },
      options: opts
    });
    syncExecChartsDarkTheme();
    return;
  }

  // โหมดเจาะจง 1 กองบัญชาการ (เช่น บช.น. -> บก.น.1 – บก.น.9)
  canvas.classList.remove('chart-canvas-clickable');
  const divSeries = buildExecDivisionSeriesForChart1(snap, EXEC_STATE.unit);
  const supportsDiv = Boolean(divSeries);
  renderExecChart1UnitToolbar(supportsDiv);

  if (supportsDiv && EXEC_STATE.chart1UnitView !== 'COLUMNS') {
    setElText('execChart1Title', `1. เจาะลึกราย บก./ภ.จว. (${EXEC_STATE.unit}): ${snap.schema.short}`);
    setElText('execChart1Sub', divSeries.subMsg);

    EXEC_STATE.charts.c1 = new Chart(canvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels: divSeries.labels,
        datasets: divSeries.datasets
      },
      options: buildStandardBarOptions(unitLabel, false, Boolean(divSeries.stacked))
    });
    syncExecChartsDarkTheme();
    return;
  }

  // โหมดรายคอลัมน์ย่อย (สำหรับฟอร์มที่ไม่มีระดับ บก. เช่น DOC_10, DOC_18_5, รพ.ตร. หรือผู้ใช้กดสลับ)
  const numCols = (snap.schema.columns || []).filter(c => isNumericSummaryCol(c.type));
  const labels = numCols.map(c => c.label);
  const values = numCols.map(c => Number(snap.colTotals[c.key] || 0) || 0);
  setElText('execChart1Title', `1. เจาะลึกรายคอลัมน์ (${EXEC_STATE.unit}): ${snap.schema.short}`);
  setElText('execChart1Sub', `แสดงรายละเอียดตัวเลขทุกคอลัมน์ของ ${EXEC_STATE.unit}`);

  EXEC_STATE.charts.c1 = new Chart(canvas.getContext('2d'), {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: EXEC_STATE.unit,
        data: values,
        backgroundColor: SUMMARY_CHART_COLORS.multi.slice(0, labels.length),
        borderRadius: 6
      }]
    },
    options: buildStandardBarOptions(unitLabel, true)
  });
  syncExecChartsDarkTheme();
}

/**
 * กราฟที่ 2: โครงสร้างกำลังพลจิตอาสาและเครือข่ายประชาชน
 */
function renderExecChart2(snaps, scope, onlyData) {
  destroyExecChart('c2');
  const canvas = document.getElementById('execChart2');
  if (!canvas) return setExecChartCardVisible(2, false);

  const g = (fk, col) => (snaps[fk] && snaps[fk].colTotals) ? (Number(snaps[fk].colTotals[col] || 0) || 0) : 0;

  let items = [];
  if (scope === 'WEEKLY') {
    items = [
      { label: 'สายตรวจ (1.1)', val: g('FORM_1_1', 'dutyPatrol') },
      { label: 'งานจราจร (1.1)', val: g('FORM_1_1', 'dutyTraffic') },
      { label: 'ชุมชนสัมพันธ์ (1.1)', val: g('FORM_1_1', 'dutyCommunity') },
      { label: 'ผู้ช่วย พงส. (1.1)', val: g('FORM_1_1', 'dutyInvestigator') },
      { label: 'งานธุรการ (1.1)', val: g('FORM_1_1', 'dutyAdmin') },
      { label: 'อื่น ๆ (1.1)', val: g('FORM_1_1', 'dutyOther') }
    ];
    setElText('execChart2Title', '2. การกระจายหน้าที่ตำรวจเกษียณจิตอาสา (ฟอร์ม 1.1)');
    setElText('execChart2Sub', 'จำแนกตาม 6 ด้านหน้าที่ปฏิบัติงาน (หน่วย: คน/หน้าที่)');
  } else {
    items = [
      ...(scope === 'ALL' ? [{ label: 'ตร.เกษียณฯ (ฟอร์ม 1.1)', val: g('FORM_1_1', 'newCount') }] : []),
      { label: 'ตร.เกษียณฯ คัดเลือก (4-2)', val: g('DOC_4_2', 'selectedCount') },
      { label: 'ตร.เกษียณฯ ปฏิบัติ (11-1)', val: g('DOC_11_1', 'retiredTotal') },
      { label: 'ภาคีฯ ผ่านอบรม (9-2)', val: g('DOC_9_2', 'trainedNetworkCount') },
      { label: 'ภาคีฯ อบรมสำเร็จ (9-3)', val: g('DOC_9_3', 'passed') },
      { label: 'เครือข่าย รปภ. (เอกสาร 10)', val: g('DOC_10', 'guardPersons') }
    ];
    setElText('execChart2Title', '2. โครงสร้างกำลังพลจิตอาสาและเครือข่ายประชาชน');
    setElText('execChart2Sub', 'เปรียบเทียบกำลังพลเครือข่ายแต่ละประเภท (หน่วย: คน)');
  }

  const total = items.reduce((s, x) => s + x.val, 0);
  if (onlyData && total === 0) return setExecChartCardVisible(2, false);
  setExecChartCardVisible(2, true);

  EXEC_STATE.charts.c2 = new Chart(canvas.getContext('2d'), {
    type: 'bar',
    data: {
      labels: items.map(x => x.label),
      datasets: [{
        label: 'จำนวน (คน)',
        data: items.map(x => x.val),
        backgroundColor: SUMMARY_CHART_COLORS.multi.slice(0, items.length),
        borderRadius: 6
      }]
    },
    options: buildStandardBarOptions('คน', true)
  });
  return true;
}

/**
 * กราฟที่ 3: การแก้ไขปัญหาความต้องการของประชาชน (ฟอร์ม 2 รวม + ฟอร์ม 3 4 ด้าน)
 */
function renderExecChart3(snaps, onlyData) {
  destroyExecChart('c3');
  const canvas = document.getElementById('execChart3');
  if (!canvas) return setExecChartCardVisible(3, false);

  const g = (fk, col) => (snaps[fk] && snaps[fk].colTotals) ? (Number(snaps[fk].colTotals[col] || 0) || 0) : 0;
  const labels = ['ปัญหา ปชช. 12 ข้อ (ฟอร์ม 2)', 'เด็กแว้น (ฟอร์ม 3)', 'ยาเสพติด (ฟอร์ม 3)', 'คนคลุ้มคลั่ง (ฟอร์ม 3)', 'ความรุนแรงครอบครัว (ฟอร์ม 3)'];
  const repData = [
    g('FORM_2', 'total'),
    g('FORM_3', 'streetRacingReported'),
    g('FORM_3', 'drugReported'),
    g('FORM_3', 'mentalReported'),
    g('FORM_3', 'domesticReported')
  ];
  const resData = [
    g('FORM_2', 'resolved'),
    g('FORM_3', 'streetRacingResolved'),
    g('FORM_3', 'drugResolved'),
    g('FORM_3', 'mentalResolved'),
    g('FORM_3', 'domesticResolved')
  ];

  const sumAll = repData.reduce((a, b) => a + b, 0) + resData.reduce((a, b) => a + b, 0);
  if (onlyData && sumAll === 0) return setExecChartCardVisible(3, false);
  setExecChartCardVisible(3, true);

  EXEC_STATE.charts.c3 = new Chart(canvas.getContext('2d'), {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'รับแจ้ง (เรื่อง)', data: repData, backgroundColor: SUMMARY_CHART_COLORS.navySoft, borderRadius: 5 },
        { label: 'แก้ไขแล้ว (เรื่อง)', data: resData, backgroundColor: SUMMARY_CHART_COLORS.emerald, borderRadius: 5 }
      ]
    },
    options: buildStandardBarOptions('เรื่อง', true)
  });
  return true;
}

/**
 * กราฟที่ 4: สลับดูสัดส่วนพื้นที่สื่อ 5 ช่องทาง (ฟอร์ม 5) หรือ บุคคลคลุ้มคลั่ง (รองรับทั้งฟอร์ม 4 และฟอร์ม 7 เอกสารแนบ 2)
 */
function renderExecChart4(snapsOpt, onlyDataOpt) {
  destroyExecChart('c4');
  const canvas = document.getElementById('execChart4');
  if (!canvas) return setExecChartCardVisible(4, false);

  const onlyData = (typeof onlyDataOpt === 'boolean') ? onlyDataOpt : (EXEC_STATE.dataMode === 'HAS_DATA');
  const f4Snap = (snapsOpt && snapsOpt.FORM_4) || getExecFormSnapshot('FORM_4', EXEC_STATE.unit, EXEC_STATE.period);
  const f5Snap = (snapsOpt && snapsOpt.FORM_5) || getExecFormSnapshot('FORM_5', EXEC_STATE.unit, EXEC_STATE.period);
  const f7Snap = (snapsOpt && snapsOpt.FORM_7) || getExecFormSnapshot('FORM_7', EXEC_STATE.unit, EXEC_STATE.period);

  const mediaArr = ['fb', 'ig', 'tiktok', 'lineOfficial', 'other'].map(k => (f5Snap && f5Snap.colTotals ? Number(f5Snap.colTotals[k] || 0) : 0));
  const mediaSum = mediaArr.reduce((a, b) => a + b, 0);

  const f4Arr = ['medicine', 'drugs', 'alcohol', 'psychiatric'].map(k => (f4Snap && f4Snap.colTotals ? Number(f4Snap.colTotals[k] || 0) : 0));
  const f4Sum = f4Arr.reduce((a, b) => a + b, 0);

  const f7Arr = ['psychTreated', 'psychUntreated', 'drugTreated', 'drugUntreated'].map(k => (f7Snap && f7Snap.colTotals ? Number(f7Snap.colTotals[k] || 0) : 0));
  const f7Sum = f7Arr.reduce((a, b) => a + b, 0);

  const useForm7 = (f7Sum > f4Sum);
  const mentalSum = useForm7 ? f7Sum : f4Sum;

  if (onlyData && EXEC_STATE.chart4Mode === 'MEDIA' && mediaSum === 0 && mentalSum > 0) {
    EXEC_STATE.chart4Mode = 'MENTAL';
    updateExecChart4ToggleUI();
  } else if (onlyData && EXEC_STATE.chart4Mode === 'MENTAL' && mentalSum === 0 && mediaSum > 0) {
    EXEC_STATE.chart4Mode = 'MEDIA';
    updateExecChart4ToggleUI();
  }

  if (onlyData && mediaSum === 0 && mentalSum === 0) return setExecChartCardVisible(4, false);
  setExecChartCardVisible(4, true);

  if (EXEC_STATE.chart4Mode === 'MENTAL') {
    if (useForm7) {
      setElText('execChart4Title', '4. สัดส่วนขึ้นทะเบียนบุคคลคลุ้มคลั่ง (ฟอร์ม 7 • เอกสารแนบ 2)');
      setElText('execChart4Sub', `รวมทั้งสิ้น ${f7Sum.toLocaleString()} คน จำแนกตามสถานะการรักษา/บำบัด`);
      EXEC_STATE.charts.c4 = new Chart(canvas.getContext('2d'), {
        type: 'doughnut',
        data: {
          labels: ['จิตเวช (รักษา/กินยาต่อเนื่อง)', 'จิตเวช (ไม่รักษา)', 'ยาเสพติด (บำบัดต่อเนื่อง)', 'ยาเสพติด (ไม่บำบัด)'],
          datasets: [{ data: f7Arr, backgroundColor: ['#10B981', '#4F46E5', '#0EA5E9', '#E11D48'] }]
        },
        options: buildDoughnutOptions('คน')
      });
    } else {
      setElText('execChart4Title', '4. สัดส่วนประเภทบุคคลคลุ้มคลั่ง (ฟอร์ม 4)');
      setElText('execChart4Sub', `รวมทั้งสิ้น ${f4Sum.toLocaleString()} คน จำแนกตาม 4 สาเหตุ`);
      EXEC_STATE.charts.c4 = new Chart(canvas.getContext('2d'), {
        type: 'doughnut',
        data: {
          labels: ['การใช้ยา', 'สารเสพติด', 'ดื่มสุรา', 'จิตเวช'],
          datasets: [{ data: f4Arr, backgroundColor: ['#0EA5E9', '#E11D48', '#F59E0B', '#4F46E5'] }]
        },
        options: buildDoughnutOptions('คน')
      });
    }
  } else {
    setElText('execChart4Title', '4. สัดส่วนพื้นที่สื่อประชาสัมพันธ์ 5 ช่องทาง (ฟอร์ม 5)');
    setElText('execChart4Sub', `รวมจำนวน Content ทั้งสิ้น ${mediaSum.toLocaleString()} โพสต์`);
    EXEC_STATE.charts.c4 = new Chart(canvas.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: ['Facebook', 'Instagram', 'TikTok', 'LINE official', 'อื่น ๆ'],
        datasets: [{ data: mediaArr, backgroundColor: ['#2563EB', '#EC4899', '#0F1F4B', '#10B981', '#F59E0B'] }]
      },
      options: buildDoughnutOptions('โพสต์')
    });
  }
  syncExecChartsDarkTheme();
  return true;
}

/**
 * กราฟที่ 5: งบประมาณสนับสนุนตามระเบียบ ก.ต.ช. (เอกสาร 12.1 อปท. / 12.2 เอกชน / 12.3 ชุมชน)
 */
function renderExecChart5(snaps, onlyData) {
  destroyExecChart('c5');
  const canvas = document.getElementById('execChart5');
  if (!canvas) return setExecChartCardVisible(5, false);

  const g = (fk, col) => (snaps[fk] && snaps[fk].colTotals) ? (Number(snaps[fk].colTotals[col] || 0) || 0) : 0;
  const reqArr = [g('DOC_12_1', 'budgetRequested'), g('DOC_12_2', 'budgetRequested'), g('DOC_12_3', 'budgetRequested')];
  const recArr = [g('DOC_12_1', 'budgetReceived'), g('DOC_12_2', 'budgetReceived'), g('DOC_12_3', 'budgetReceived')];
  const sumAll = reqArr.reduce((a, b) => a + b, 0) + recArr.reduce((a, b) => a + b, 0);

  if (onlyData && sumAll === 0) return setExecChartCardVisible(5, false);
  setExecChartCardVisible(5, true);

  EXEC_STATE.charts.c5 = new Chart(canvas.getContext('2d'), {
    type: 'bar',
    data: {
      labels: ['อปท. (เอกสาร 12.1)', 'ภาคเอกชน (เอกสาร 12.2)', 'ชุมชน (เอกสาร 12.3)'],
      datasets: [
        { label: 'ขอรับการสนับสนุน (บาท)', data: reqArr, backgroundColor: SUMMARY_CHART_COLORS.slate, borderRadius: 6 },
        { label: 'ได้รับการสนับสนุน (บาท)', data: recArr, backgroundColor: SUMMARY_CHART_COLORS.emerald, borderRadius: 6 }
      ]
    },
    options: buildStandardBarOptions('บาท', false)
  });
  return true;
}

/**
 * กราฟที่ 6: ร้อยละความคืบหน้าตัวชี้วัดโครงการ ชมส. 2570 (6 ตัวชี้วัดหลัก)
 */
function renderExecChart6(snaps, onlyData) {
  destroyExecChart('c6');
  const canvas = document.getElementById('execChart6');
  if (!canvas) return setExecChartCardVisible(6, false);

  const g = (fk, col) => (snaps[fk] && snaps[fk].colTotals) ? (Number(snaps[fk].colTotals[col] || 0) || 0) : 0;
  const calcPct = (done, total) => (total > 0 ? Math.min(100, Math.round((done / total) * 1000) / 10) : 0);

  const kpis = [
    { label: 'คำสั่ง ตร.ประจำตำบล (1-1)', done: g('FORM_TAMBON', 'orderDoneCount'), tot: g('FORM_TAMBON', 'stationCount') },
    { label: 'คำสั่งคณะทำงานฯ (1-2)', done: g('FORM_WORKGROUP', 'orderDoneCount'), tot: g('FORM_WORKGROUP', 'stationCount') },
    { label: 'คำสั่งมอบหมาย ตร.เกษียณฯ (4-2)', done: g('DOC_4_2', 'orderDoneCount'), tot: g('DOC_4_2', 'orderDoneCount') + g('DOC_4_2', 'orderNotDoneCount') },
    { label: 'บันทึก CRIMES ภาคีฯ (9-2)', done: g('DOC_9_2', 'crimesDoneCount'), tot: g('DOC_9_2', 'crimesDoneCount') + g('DOC_9_2', 'crimesNotDoneCount') },
    { label: 'บันทึกผลตรวจเยี่ยมชุมชน (7)', done: g('DOC_7', 'reportedStations'), tot: g('DOC_7', 'totalStations') },
    { label: 'จัดทำ MOU กับ อปท. (12.1)', done: g('DOC_12_1', 'mouDone'), tot: g('DOC_12_1', 'mouTarget') }
  ];

  const hasAnyTarget = kpis.some(x => x.tot > 0 || x.done > 0);
  if (onlyData && !hasAnyTarget) return setExecChartCardVisible(6, false);
  setExecChartCardVisible(6, true);

  const pcts = kpis.map(x => calcPct(x.done, x.tot));

  EXEC_STATE.charts.c6 = new Chart(canvas.getContext('2d'), {
    type: 'bar',
    data: {
      labels: kpis.map(x => x.label),
      datasets: [{
        label: 'ความคืบหน้า (%)',
        data: pcts,
        backgroundColor: pcts.map(v => v >= 80 ? '#10B981' : (v >= 50 ? '#F59E0B' : '#2563EB')),
        borderRadius: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      indexAxis: 'y',
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const it = kpis[ctx.dataIndex];
              return ` ${ctx.parsed.x}% (${it.done.toLocaleString()} / ${it.tot.toLocaleString()})`;
            }
          }
        }
      },
      scales: {
        x: { beginAtZero: true, max: 100, ticks: { callback: v => v + '%', font: { family: 'IBM Plex Sans Thai, Sarabun, sans-serif', size: 11 } } },
        y: { ticks: { font: { family: 'IBM Plex Sans Thai, Sarabun, sans-serif', size: 11, weight: '600' } }, grid: { display: false } }
      }
    }
  });
  return true;
}

// ==========================================================================
// 6. โซน 4: ตารางสรุปตัวเลขรวมครบทุกแบบฟอร์ม (Master Scorecard)
// ==========================================================================
function renderExecScorecard(precomputedScopedSnaps) {
  const tbody = document.getElementById('execScorecardBody');
  if (!tbody) return;

  const scopedSnaps = Array.isArray(precomputedScopedSnaps)
    ? precomputedScopedSnaps
    : getExecScopedFormKeys()
        .map(fk => getExecFormSnapshot(fk, EXEC_STATE.unit, EXEC_STATE.period))
        .filter(s => s && s.isApplicableToUnit);

  const onlyData = (EXEC_STATE.dataMode === 'HAS_DATA');
  const q = normalizeThaiDigitsJS(getElVal('execScorecardSearch', '').trim()).toLowerCase();

  const filtered = scopedSnaps.filter(s => {
    if (onlyData && !s.hasData) return false;
    if (q) {
      const hay = normalizeThaiDigitsJS([s.formKey, s.schema.docNo, s.schema.short, s.schema.title, s.detailLine].join(' ')).toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  setElText('execScorecardCountBadge', `${filtered.length} ฟอร์ม`);

  if (!filtered.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="8" class="p-8 text-center text-xs text-slate-400">
          ${onlyData ? 'ยังไม่มีแบบฟอร์มที่มีข้อมูลบันทึกในกลุ่ม/หน่วยที่เลือก (ลองกดปุ่ม "📋 แสดงทั้งหมด" ด้านบน)' : 'ไม่พบแบบฟอร์มที่ตรงกับคำค้นหา'}
        </td>
      </tr>`;
    return;
  }

  const grpBadgeMap = {
    WEEKLY: '<span class="px-2 py-0.5 rounded-md bg-blue-100 text-navy-800 text-[10px] font-bold">งานประจำ</span>',
    PROJECT_SETUP: '<span class="px-2 py-0.5 rounded-md bg-teal-100 text-teal-900 text-[10px] font-bold">โครงการฯ ตั้งต้น</span>',
    PROJECT_REPORT: '<span class="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-900 text-[10px] font-bold">รอบ 6/12 ด.</span>',
    OTHER: '<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold">อื่นๆ</span>'
  };

  tbody.innerHTML = filtered.map((s, idx) => {
    const unitStr = s.schema.unit || 'รายการ';
    const isMoney = (unitStr === 'บาท');
    const primaryDisplay = s.hasData
      ? `${isMoney ? fmtBaht(s.totalPrimary) : s.totalPrimary.toLocaleString()} <span class="text-[10px] font-semibold text-slate-500">${escapeHtml(unitStr)}</span>`
      : '<span class="text-slate-300 font-normal">—</span>';

    const topUnitHtml = (EXEC_STATE.unit !== 'ALL')
      ? `<span class="text-[11px] font-bold ${s.hasData ? 'text-emerald-700' : 'text-slate-400'}">${s.naCount > 0 ? '⚪ N/A' : (s.hasData ? '✓ รายงานแล้ว' : 'ยังไม่บันทึก')}</span>`
      : (s.topUnit
        ? `<button type="button" onclick="onExecUnitChange('${escapeJs(s.topUnit.unit)}')" title="คลิกเพื่อเจาะดูราย บก. ของ ${escapeHtml(s.topUnit.unit)}" class="px-2 py-0.5 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-[11px] transition">🏆 ${escapeHtml(s.topUnit.unit)}</button>`
        : '<span class="text-slate-300">—</span>');

    const pct = s.totalTargets > 0 ? Math.round((s.doneCount / s.totalTargets) * 100) : 0;
    const compBadgeCls = (s.doneCount >= s.totalTargets && s.totalTargets > 0)
      ? 'bg-emerald-100 text-emerald-800'
      : (s.doneCount > 0 ? 'bg-blue-100 text-navy-800' : 'bg-slate-100 text-slate-400');

    const jumpUnit = (EXEC_STATE.unit !== 'ALL') ? EXEC_STATE.unit : '';

    return `
      <tr class="${s.hasData ? 'bg-white hover:bg-blue-50/40' : 'bg-slate-50/40 hover:bg-slate-50'} transition">
        <td class="px-3 py-2.5 text-center font-semibold text-slate-400">${idx + 1}</td>
        <td class="px-3 py-2.5">
          <div class="font-bold text-navy-900">${escapeHtml(s.schema.short)}</div>
          <div class="text-[10px] text-slate-400 line-clamp-1">${escapeHtml(s.schema.docNo || s.formKey)}</div>
        </td>
        <td class="px-2.5 py-2.5 text-center whitespace-nowrap">${grpBadgeMap[s.schema.group] || ''}</td>
        <td class="px-3 py-2.5 text-right font-extrabold text-sm text-navy-900 whitespace-nowrap">${primaryDisplay}</td>
        <td class="px-3 py-2.5 text-slate-600 leading-snug">${escapeHtml(s.detailLine)}</td>
        <td class="px-3 py-2.5 text-center whitespace-nowrap">${topUnitHtml}</td>
        <td class="px-2.5 py-2.5 text-center whitespace-nowrap">
          <span class="px-2 py-0.5 rounded-full text-[11px] font-extrabold ${compBadgeCls}">${s.doneCount}/${s.totalTargets} (${pct}%)</span>
        </td>
        <td class="px-3 py-2.5 text-right whitespace-nowrap no-print">
          <button type="button" onclick="jumpToSummaryForm('${escapeJs(s.formKey)}','${escapeJs(jumpUnit)}','${escapeJs(s.periodKey)}')"
            class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-navy-700 hover:bg-navy-800 text-white transition">
            เจาะลึก &rarr;
          </button>
        </td>
      </tr>`;
  }).join('');
}

// ==========================================================================
// 7. ปุ่มคัดลอกบทสรุปผู้บริหารส่ง LINE (ตรงตามกลุ่ม/หน่วย/รอบที่เลือกอยู่)
// ==========================================================================
function copyExecutiveBoardSummaryForLine() {
  const scopedKeys = getExecScopedFormKeys();
  const snaps = scopedKeys
    .map(fk => getExecFormSnapshot(fk, EXEC_STATE.unit, EXEC_STATE.period))
    .filter(s => s && s.isApplicableToUnit);
  const activeSnaps = (EXEC_STATE.dataMode === 'HAS_DATA') ? snaps.filter(s => s.hasData) : snaps.filter(s => s.hasData || s.naCount > 0);

  const todayThai = formatThaiShortDateJS(getTodayISOJS());
  const scopeName = EXEC_STATE.scope === 'WEEKLY'
    ? 'รายงานประจำ (7 ฟอร์ม)'
    : (EXEC_STATE.scope === 'PROJECT' ? 'โครงการ ชมส. 2570 (19 ฟอร์ม)' : 'ภาพรวมทั้งหมด (27 แบบฟอร์ม)');
  const unitTitle = EXEC_STATE.unit === 'ALL' ? STATE.orgName : `หน่วย ${EXEC_STATE.unit}`;
  const periodTxt = EXEC_STATE.scope === 'WEEKLY' ? '' : ` • ${getPeriodLabelThaiJS(EXEC_STATE.period)}`;

  const lines = [
    `📈 บทสรุปผู้บริหาร งานชุมชนสัมพันธ์ (ชมส. 2570)`,
    `🏛️ ${unitTitle} | ${scopeName}${periodTxt}`,
    `📅 ณ วันที่ ${todayThai} (มีข้อมูลแล้ว ${activeSnaps.length}/${snaps.length} แบบฟอร์ม)`,
    `━━━━━━━━━━━━━━━━━━`
  ];

  if (!activeSnaps.length) {
    lines.push('⏳ ยังไม่มีข้อมูลตัวเลขสรุปบันทึกในกลุ่มที่เลือก');
  } else {
    activeSnaps.forEach((s, idx) => {
      const uStr = s.schema.unit || 'รายการ';
      const valStr = (uStr === 'บาท') ? fmtBaht(s.totalPrimary) : s.totalPrimary.toLocaleString();
      const topStr = (EXEC_STATE.unit === 'ALL' && s.topUnit) ? ` [สูงสุด: ${s.topUnit.unit}]` : '';
      lines.push(`${idx + 1}. ${s.schema.short}: ${valStr} ${uStr} (${s.doneCount}/${s.totalTargets} หน่วย)${topStr}`);
      lines.push(`   ↳ ${s.detailLine}`);
    });
  }

  copyTextToClipboard(lines.join('\n'), 'คัดลอกบทสรุปผู้บริหารส่ง LINE เรียบร้อยแล้ว!');
}

// ==========================================================================
// 8. ส่งออกไฟล์ Excel (.xlsx) รวมทุกแบบฟอร์มในไฟล์เดียวด้วย SheetJS
// ==========================================================================
function sanitizeExcelSheetName_(rawName, usedNamesMap) {
  let base = String(rawName || 'Sheet')
    .replace(/[\\/?*\[\]:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!base) base = 'Sheet';
  base = base.slice(0, 31).trim();

  let candidate = base;
  let seq = 2;
  while (usedNamesMap[candidate.toLowerCase()]) {
    const suffix = ` (${seq})`;
    candidate = base.slice(0, Math.max(1, 31 - suffix.length)).trim() + suffix;
    seq++;
  }
  usedNamesMap[candidate.toLowerCase()] = true;
  return candidate;
}

function computeSheetColWidths_(aoaRows, headerRowIndex) {
  const widths = [];
  const startIdx = Math.max(0, Number(headerRowIndex || 0));
  for (let r = startIdx; r < aoaRows.length; r++) {
    const row = aoaRows[r];
    if (!Array.isArray(row)) continue;
    for (let c = 0; c < row.length; c++) {
      const str = String(row[c] != null ? row[c] : '');
      const visualLen = str.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, '').length;
      if (!widths[c] || visualLen > widths[c]) widths[c] = visualLen;
    }
  }
  return widths.map((len, idx) => ({
    wch: idx === 0 ? 8 : Math.min(44, Math.max(12, len + 4))
  }));
}

function applyNumericFormatsToWorksheet_(ws, startRow, endRow, colIndicesWithFormat) {
  if (!ws || !Array.isArray(colIndicesWithFormat) || !colIndicesWithFormat.length) return;
  for (let r = startRow; r <= endRow; r++) {
    for (let i = 0; i < colIndicesWithFormat.length; i++) {
      const item = colIndicesWithFormat[i];
      const cellRef = XLSX.utils.encode_cell({ r: r, c: item.colIdx });
      const cell = ws[cellRef];
      if (cell && cell.t === 'n') {
        cell.z = item.format;
      }
    }
  }
}

function exportExecutiveWorkbookXLSX() {
  if (typeof XLSX === 'undefined' || !XLSX.utils || !XLSX.writeFile) {
    showToast('ไม่พบไลบรารี SheetJS (XLSX) กรุณารีเฟรชหน้าเว็บแล้วลองใหม่อีกครั้ง', 'error');
    return;
  }

  const btn = document.getElementById('execExportXlsxBtn');
  const origBtnHtml = btn ? btn.innerHTML : '';

  try {
    const scopedKeys = getExecScopedFormKeys();
    const allScopedSnaps = scopedKeys
      .map(fk => getExecFormSnapshot(fk, EXEC_STATE.unit, EXEC_STATE.period))
      .filter(s => s && s.isApplicableToUnit);

    const onlyData = (EXEC_STATE.dataMode === 'HAS_DATA');
    const exportSnaps = onlyData ? allScopedSnaps.filter(s => s.hasData) : allScopedSnaps;

    if (!exportSnaps.length) {
      showToast(
        onlyData
          ? 'ไม่มีแบบฟอร์มที่มีข้อมูลในเงื่อนไขที่เลือก (ลองสลับเป็น "📋 แสดงทั้งหมด" แล้วส่งออกอีกครั้ง)'
          : 'ไม่พบแบบฟอร์มสำหรับส่งออกในกลุ่มที่เลือก',
        'warning'
      );
      return;
    }

    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳ กำลังสร้างไฟล์ Excel...';
    }

    const wb = XLSX.utils.book_new();
    const usedSheetNames = {};

    const scopeLabelMap = {
      ALL: 'ทั้งหมด (27 แบบฟอร์ม)',
      WEEKLY: 'เฉพาะงานประจำ (7 ฟอร์ม)',
      PROJECT: 'เฉพาะโครงการ ชมส. 2570 (19 ฟอร์ม)'
    };
    const groupThaiMap = {
      WEEKLY: 'รายงานประจำ',
      PROJECT_SETUP: 'โครงการฯ ตั้งต้น/อบรม',
      PROJECT_REPORT: 'โครงการฯ รอบ 6/12 เดือน',
      OTHER: 'อื่นๆ / คำสั่ง / MOU'
    };

    const todayISO = getTodayISOJS();
    const todayThai = formatThaiShortDateJS(todayISO);
    const nowTime = new Date().toTimeString().slice(0, 5);
    const unitTitle = EXEC_STATE.unit === 'ALL' ? `ภาพรวมทั้ง ${STATE.orgName}` : `หน่วย ${EXEC_STATE.unit}`;
    const periodHeaderTxt = EXEC_STATE.scope === 'WEEKLY' ? 'รอบรายงานประจำสัปดาห์' : getPeriodLabelThaiJS(EXEC_STATE.period);
    const modeHeaderTxt = onlyData ? 'เฉพาะแบบฟอร์มที่มีข้อมูล' : 'แสดงทุกแบบฟอร์ม';

    // ชีตที่ 1: 00_สรุปผู้บริหาร
    const masterHeaders = [
      'ลำดับ', 'รหัสเอกสาร', 'แบบฟอร์ม / เอกสาร', 'หมวดหมู่', 'รอบรายงาน',
      'ยอดตัวชี้วัดหลัก', 'หน่วยนับ', 'รายละเอียดตัวชี้วัดสำคัญ',
      'หน่วยยอดสูงสุด', 'รายงานแล้ว (หน่วย)', 'เป้าหมาย (หน่วย)', 'ความครบถ้วน (%)'
    ];
    const masterAoa = [
      ['รายงานสรุปผู้บริหาร งานชุมชนสัมพันธ์และการมีส่วนร่วมของประชาชน (ชมส. 2570)'],
      [`หน่วยงาน: ${unitTitle} | กลุ่มข้อมูล: ${scopeLabelMap[EXEC_STATE.scope] || scopeLabelMap.ALL} | โหมด: ${modeHeaderTxt}`],
      [`รอบรายงานโครงการฯ: ${periodHeaderTxt} | ส่งออกเมื่อ: ${todayThai} เวลา ${nowTime} น. (รวม ${exportSnaps.length} แบบฟอร์ม)`],
      [],
      masterHeaders
    ];

    const masterFormatSpecs = [];
    exportSnaps.forEach((s, idx) => {
      const unitStr = s.schema.unit || 'รายการ';
      const pctNum = s.totalTargets > 0 ? Math.round((s.doneCount / s.totalTargets) * 1000) / 10 : 0;
      const periodCell = s.schema.periodMode === 'SEMI_ANNUAL'
        ? (s.periodKey === '12M' ? 'รอบ 12 เดือน' : 'รอบ 6 เดือน')
        : (s.schema.periodMode === 'MONTHLY'
          ? 'รายเดือน'
          : (s.schema.group === 'WEEKLY' ? 'ประจำสัปดาห์' : 'ปีงบฯ 2570'));
      const topCell = (EXEC_STATE.unit !== 'ALL')
        ? (s.naCount > 0 ? 'N/A' : (s.hasData ? 'รายงานแล้ว' : 'ยังไม่บันทึก'))
        : (s.topUnit ? `${s.topUnit.unit} (${unitStr === 'บาท' ? fmtBaht(s.topUnit.val) : s.topUnit.val.toLocaleString()})` : '-');

      masterAoa.push([
        idx + 1,
        s.schema.docNo || s.formKey,
        s.schema.short,
        groupThaiMap[s.schema.group] || s.schema.group,
        periodCell,
        Number(s.totalPrimary || 0) || 0,
        unitStr,
        s.detailLine || '-',
        topCell,
        s.doneCount,
        s.totalTargets,
        pctNum
      ]);

      masterFormatSpecs.push({ rowIdx: 5 + idx, isMoney: (unitStr === 'บาท') });
    });

    const wsMaster = XLSX.utils.aoa_to_sheet(masterAoa);
    wsMaster['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: masterHeaders.length - 1 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: masterHeaders.length - 1 } },
      { s: { r: 2, c: 0 }, e: { r: 2, c: masterHeaders.length - 1 } }
    ];
    wsMaster['!cols'] = computeSheetColWidths_(masterAoa, 4);

    masterFormatSpecs.forEach(spec => {
      const cPrimary = wsMaster[XLSX.utils.encode_cell({ r: spec.rowIdx, c: 5 })];
      if (cPrimary && cPrimary.t === 'n') cPrimary.z = spec.isMoney ? '#,##0.00' : '#,##0';
      const cDone = wsMaster[XLSX.utils.encode_cell({ r: spec.rowIdx, c: 9 })];
      if (cDone && cDone.t === 'n') cDone.z = '#,##0';
      const cTgt = wsMaster[XLSX.utils.encode_cell({ r: spec.rowIdx, c: 10 })];
      if (cTgt && cTgt.t === 'n') cTgt.z = '#,##0';
      const cPct = wsMaster[XLSX.utils.encode_cell({ r: spec.rowIdx, c: 11 })];
      if (cPct && cPct.t === 'n') cPct.z = '0.0"%"';
    });

    XLSX.utils.book_append_sheet(wb, wsMaster, sanitizeExcelSheetName_('00_สรุปผู้บริหาร', usedSheetNames));

    // ชีตถัดไป: รายแบบฟอร์ม
    exportSnaps.forEach(s => {
      const cols = s.schema.columns || [];
      const headers = [
        'ลำดับ',
        'บช./ภ./หน่วย',
        ...cols.map(c => c.group ? `${c.group} - ${c.label}` : c.label),
        'สถานะรายงาน'
      ];

      const formPeriodTxt = s.schema.periodMode === 'SEMI_ANNUAL'
        ? getPeriodLabelThaiJS(s.periodKey)
        : (s.schema.periodMode === 'MONTHLY'
          ? 'รายงานประจำเดือน'
          : (s.schema.group === 'WEEKLY' ? 'รายงานประจำสัปดาห์' : 'ประจำปีงบประมาณ พ.ศ. 2570'));

      const aoa = [
        [s.schema.title || s.schema.short],
        [`${formPeriodTxt} | หน่วยที่แสดง: ${unitTitle} | รายงานแล้ว ${s.doneCount}/${s.totalTargets} หน่วย | ส่งออกเมื่อ ${todayThai}`],
        [],
        headers
      ];

      const colTotals = cols.map(() => 0);
      const numericColFormats = [];
      cols.forEach((c, cIdx) => {
        if (isNumericSummaryCol(c.type)) {
          numericColFormats.push({
            colIdx: 2 + cIdx,
            format: (c.type === 'decimal' || (c.key === 'budgetReceived' || c.key === 'budgetRequested' || c.key === 'budgetAmount'))
              ? '#,##0.00'
              : '#,##0'
          });
        }
      });

      s.scopedUnits.forEach((uName, uIdx) => {
        const d = getExecUnitDataForForm(s.formKey, uName, s.periodKey);
        const meaningful = isExecDataMeaningful(d, s.schema);
        const isNA = Boolean(d && d._isNA);
        const isZero = Boolean(d && d._zeroReport);
        const statusTxt = isNA
          ? 'ไม่มีพื้นที่ / N/A'
          : (isZero ? 'ไม่มีเหตุ (0)' : (meaningful ? 'รายงานแล้ว' : 'ยังไม่บันทึก'));

        const rowVals = cols.map((c, cIdx) => {
          if (isNA) return isNumericSummaryCol(c.type) ? 0 : (c.key === 'note' ? 'N/A' : '-');
          if (isNumericSummaryCol(c.type)) {
            const numVal = d ? (Number(d[c.key] || 0) || 0) : 0;
            colTotals[cIdx] += numVal;
            return numVal;
          }
          return d && d[c.key] != null ? String(d[c.key]).trim() : '';
        });

        aoa.push([uIdx + 1, uName, ...rowVals, statusTxt]);
      });

      if (s.scopedUnits.length > 1) {
        aoa.push([
          '',
          `รวมทั้งสิ้น (${s.scopedUnits.length} หน่วย)`,
          ...cols.map((c, cIdx) => isNumericSummaryCol(c.type) ? colTotals[cIdx] : ''),
          `รายงานแล้ว ${s.doneCount}/${s.totalTargets}`
        ]);
      }

      const wsForm = XLSX.utils.aoa_to_sheet(aoa);
      wsForm['!merges'] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: headers.length - 1 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: headers.length - 1 } }
      ];
      wsForm['!cols'] = computeSheetColWidths_(aoa, 3);
      applyNumericFormatsToWorksheet_(wsForm, 4, aoa.length - 1, numericColFormats);

      XLSX.utils.book_append_sheet(wb, wsForm, sanitizeExcelSheetName_(s.schema.short || s.formKey, usedSheetNames));
    });

    const scopeSlug = EXEC_STATE.scope === 'WEEKLY' ? 'งานประจำ' : (EXEC_STATE.scope === 'PROJECT' ? 'โครงการ2570' : 'รวมทุกฟอร์ม');
    const unitSlug = (EXEC_STATE.unit === 'ALL' ? 'ทั้งตร' : EXEC_STATE.unit).replace(/[\\/:*?"<>|.\s]+/g, '');
    const periodSlug = EXEC_STATE.scope === 'WEEKLY' ? '' : (EXEC_STATE.period === '12M' ? '_รอบ12เดือน' : '_รอบ6เดือน');
    const modeSlug = onlyData ? '_เฉพาะที่มีข้อมูล' : '';
    const fileName = `สรุปผู้บริหาร_ชมส2570_${scopeSlug}_${unitSlug}${periodSlug}${modeSlug}_${todayISO}.xlsx`;

    XLSX.writeFile(wb, fileName);
    showToast(
      `ส่งออกไฟล์ Excel (.xlsx) สำเร็จ! รวม 1 ชีตภาพรวม + ${exportSnaps.length} ชีตรายแบบฟอร์ม`,
      'success'
    );
  } catch (err) {
    console.error('exportExecutiveWorkbookXLSX error:', err);
    showToast('ส่งออกไฟล์ Excel ไม่สำเร็จ: ' + (err && err.message ? err.message : 'เกิดข้อผิดพลาด'), 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = origBtnHtml || '⬇️ ส่งออก Excel (.xlsx) รวมทุกฟอร์ม';
    }
  }
}
