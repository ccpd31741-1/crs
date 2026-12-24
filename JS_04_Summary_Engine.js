/**
 * ============================================================================
 * ระบบรวบรวมไฟล์และติดตามการรายงาน ชมส. ปีงบประมาณ พ.ศ. 2570
 * ไฟล์ฝั่งหน้าเว็บที่ 5: JS_04_Summary_Engine.js (ฉบับอัปเกรด v3 — Layout แบบที่ 1)
 * หน้าที่:
 *   1. แกนหลักหน้า 5 (สรุปตัวเลข & กราฟ) ครบทั้ง 27 แบบฟอร์ม จัดกลุ่ม 4 หมวด + ปักหมุด + ค้นหาด่วน
 *   2. วาดตารางสรุปหัว 2 ชั้น (Sticky 2 คอลัมน์ซ้าย) พร้อมคำนวณช่อง computed (sumOf / diffOf),
 *      เติมผลรวมแนะนำ (manual_total), ปุ่ม 0️⃣ ไม่มีเหตุ, ปุ่ม ⚪ N/A, ดึงลิงก์จาก LINE และวาง Ctrl+V
 *   3. เชื่อมระบบ Unsaved Guard ครบทุกชั้นข้อมูล:
 *      - ดักจับการแก้ไขค้างทั้งตารางหลัก 10 บช., ตารางราย บก. (JS_10_Bureau_Drilldown),
 *        ฟอร์มเฉพาะทาง (1.2 / 1-1 / 1-2) และเอกสารโครงการฯ (JS_Project_Forms)
 *      - รองรับการกด "💾 บันทึกก่อนแล้วเปลี่ยนหน้า" หรือ "ไม่บันทึกและเปลี่ยนหน้า" อย่างสมบูรณ์
 *   4. ปรับปุ่มบันทึกด้านบน (#summarySaveBtn) และปุ่มส่งออก CSV (exportSummaryCSV) ให้ฉลาดตามแบบที่ 1:
 *      - เมื่อเปิดแท็บเฉพาะ บช. (เช่น บช.น.) -> บันทึกราย บก. ของ บช.น. และส่งออก CSV เฉพาะ บก.น.1–9 ทันที
 *      - เมื่อเปิดแท็บ [📊 ภาพรวม 10 บช.] -> บันทึกภาพรวม 10 บช. และส่งออก CSV ภาพรวมทุกหน่วย
 *   5. รองรับ jumpToSummaryForm() เพื่อกระโดดจากหน้าอื่นเข้าฟอร์ม+หน่วยที่ต้องการได้ในคลิกเดียว
 *      และหน้าต่างดูประวัติค่าเดิมย้อนหลัง (Revision History Modal)
 * ============================================================================
 */

// สถานะภายในของเครื่องยนต์หน้าสรุปตัวเลข
const SUMMARY_ENGINE_STATE = {
  dashboardDebounceTimer: null,
  pendingGuardAction: null,
  quickJumpMatches: [],
  quickJumpActiveIdx: 0,
  moreMenuBound: false
};

// ==========================================================================
// 1. ตัวช่วยดึง Schema, คีย์จัดเก็บ และการคำนวณคอลัมน์มาตรฐาน
// ==========================================================================
function getActiveSummaryFormDef() {
  const fk = (STATE && STATE.summaryFormKey) ? STATE.summaryFormKey : 'FORM_1_1';
  if (typeof getFormSchemaByKey === 'function') {
    return getFormSchemaByKey(fk) || getFormSchemaByKey('FORM_1_1');
  }
  return (STATE && STATE.formSchemas && STATE.formSchemas[fk]) ? STATE.formSchemas[fk] : { key: fk, short: fk, title: fk, columns: [] };
}

function getActiveSummaryStorageKey(formDefOpt) {
  const formDef = formDefOpt || getActiveSummaryFormDef();
  if (!formDef) return 'FORM_1_1';
  if (formDef.periodMode === 'SEMI_ANNUAL') {
    const pk = (STATE && STATE.summarySemiPeriod === '12M') ? '12M' : '6M';
    return `${formDef.key}__${pk}`;
  }
  return formDef.key;
}

function isNumericSummaryCol(colType) {
  return colType === 'number' || colType === 'decimal' || colType === 'manual_total' || colType === 'computed';
}

function parseSummaryInputNumber(rawVal, colType) {
  const normalized = (typeof normalizeThaiDigitsJS === 'function')
    ? normalizeThaiDigitsJS(String(rawVal != null ? rawVal : ''))
    : String(rawVal != null ? rawVal : '');
  const cleaned = normalized.replace(/,/g, '').trim();
  const num = Number(cleaned);
  if (isNaN(num)) return 0;
  return (colType === 'decimal') ? (Math.round(num * 100) / 100) : Math.round(num);
}

function formatSummaryNum(val, colType) {
  const num = Number(val || 0) || 0;
  if (colType === 'decimal') {
    return num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  return num.toLocaleString();
}

function computeSummaryColumnValue(dataObj, colDef) {
  const d = dataObj || {};
  if (d._isNA) return 0;
  if (!colDef) return 0;
  if (colDef.type === 'computed') {
    if (Array.isArray(colDef.diffOf) && colDef.diffOf.length >= 2) {
      const a = Number(d[colDef.diffOf[0]] || 0) || 0;
      const b = Number(d[colDef.diffOf[1]] || 0) || 0;
      return Math.round((a - b) * 100) / 100;
    }
    if (Array.isArray(colDef.sumOf)) {
      const s = colDef.sumOf.reduce((acc, k) => acc + (Number(d[k] || 0) || 0), 0);
      return Math.round(s * 100) / 100;
    }
  }
  return Number(d[colDef.key] || 0) || 0;
}

function applyComputedColumnsToObj(formDef, dataObj) {
  if (!formDef || !Array.isArray(formDef.columns) || !dataObj) return dataObj;
  formDef.columns.forEach(c => {
    if (c.type === 'computed') {
      dataObj[c.key] = computeSummaryColumnValue(dataObj, c);
    }
  });
  return dataObj;
}

function getSummaryColumnTotal(colKey) {
  const formDef = getActiveSummaryFormDef();
  if (!formDef) return 0;
  const colDef = (formDef.columns || []).find(c => c.key === colKey);
  const targets = getTargetUnitsForFormJS(formDef.key);

  let sum = 0;
  targets.forEach(u => {
    const d = (STATE.summaryDraft && STATE.summaryDraft[u]) ? STATE.summaryDraft[u] : {};
    if (d._isNA) return;
    sum += colDef ? computeSummaryColumnValue(d, colDef) : (Number(d[colKey] || 0) || 0);
  });
  return Math.round(sum * 100) / 100;
}

function getSummaryPrimaryValueForBureau(unitName, formDefOpt) {
  const formDef = formDefOpt || getActiveSummaryFormDef();
  if (!formDef) return 0;
  const fk = formDef.key;

  // สำหรับฟอร์มรายบุคคล/รายสถานีชุดเดิม ใช้ยอดสดจากลิสต์หากมีข้อมูลอยู่
  if (fk === 'FORM_1_2' && typeof getLiveForm12ActiveRows === 'function') {
    const liveCnt = getLiveForm12ActiveRows(unitName).length;
    if (liveCnt > 0) return liveCnt;
  }
  if (fk === 'FORM_TAMBON' && typeof getTambonBureauMetrics === 'function') {
    const liveCnt = getTambonBureauMetrics(unitName).stationCount;
    if (liveCnt > 0) return liveCnt;
  }
  if (fk === 'FORM_WORKGROUP' && typeof getWorkgroupBureauMetrics === 'function') {
    const liveCnt = getWorkgroupBureauMetrics(unitName).stationCount;
    if (liveCnt > 0) return liveCnt;
  }

  const d = (STATE.summaryDraft && STATE.summaryDraft[unitName]) ? STATE.summaryDraft[unitName] : {};
  if (d._isNA) return 0;
  const pKey = formDef.primaryMetricKey || 'total';
  const colDef = (formDef.columns || []).find(c => c.key === pKey);
  return colDef ? computeSummaryColumnValue(d, colDef) : (Number(d[pKey] || 0) || 0);
}

function hasBureauMeaningfulData(unitName, formDefOpt) {
  const formDef = formDefOpt || getActiveSummaryFormDef();
  if (!formDef) return false;
  const fk = formDef.key;

  if (fk === 'FORM_1_2' && typeof getLiveForm12ActiveRows === 'function' && getLiveForm12ActiveRows(unitName).length > 0) return true;
  if (fk === 'FORM_TAMBON' && typeof getLiveTambonActiveRows === 'function' && getLiveTambonActiveRows(unitName).length > 0) return true;
  if (fk === 'FORM_WORKGROUP' && typeof getLiveWorkgroupActiveRows === 'function' && getLiveWorkgroupActiveRows(unitName).length > 0) return true;

  const d = (STATE.summaryDraft && STATE.summaryDraft[unitName]) ? STATE.summaryDraft[unitName] : {};
  if (d._isNA || d._zeroReport) return true;
  return (formDef.columns || []).some(c => {
    if (isNumericSummaryCol(c.type)) {
      return (computeSummaryColumnValue(d, c) || 0) !== 0;
    }
    return String(d[c.key] != null ? d[c.key] : '').trim() !== '';
  });
}

function countZeroReportBureaus() {
  const formDef = getActiveSummaryFormDef();
  if (!formDef) return 0;
  return getTargetUnitsForFormJS(formDef.key).filter(u => Boolean((STATE.summaryDraft && STATE.summaryDraft[u] || {})._zeroReport)).length;
}

function countNABureaus() {
  const formDef = getActiveSummaryFormDef();
  if (!formDef) return 0;
  return getTargetUnitsForFormJS(formDef.key).filter(u => Boolean((STATE.summaryDraft && STATE.summaryDraft[u] || {})._isNA)).length;
}

function isDetailOnlyFormDef(formDef) {
  if (!formDef) return false;
  if (formDef.key === 'FORM_1_2' || formDef.key === 'FORM_TAMBON' || formDef.key === 'FORM_WORKGROUP') return true;
  if (typeof isProjectDetailFormDef === 'function' && isProjectDetailFormDef(formDef)) return true;
  return false;
}

// ==========================================================================
// 2. จัดการ Draft, Baseline และ Unsaved Guard ครบทุกชั้นข้อมูล (10 บช. + ราย บก. + โครงการฯ)
// ==========================================================================
function buildCleanUnitRecord(formDef, rawData) {
  const src = (rawData && typeof rawData === 'object') ? rawData : {};
  const out = {};
  (formDef.columns || []).forEach(c => {
    if (c.type === 'computed') {
      out[c.key] = 0;
    } else if (isNumericSummaryCol(c.type)) {
      out[c.key] = parseSummaryInputNumber(src[c.key], c.type);
    } else {
      out[c.key] = String(src[c.key] != null ? src[c.key] : '');
    }
  });
  if (src._zeroReport) out._zeroReport = true;
  if (src._isNA) out._isNA = true;
  applyComputedColumnsToObj(formDef, out);
  return out;
}

function initSummaryDraft() {
  const formDef = getActiveSummaryFormDef();
  if (!formDef) return;

  const storageKey = getActiveSummaryStorageKey(formDef);
  const savedMap = (STATE.bureauSummaries && STATE.bureauSummaries[storageKey]) ? STATE.bureauSummaries[storageKey] : {};
  const targets = getTargetUnitsForFormJS(formDef.key);

  STATE.summaryDraft = {};
  STATE.summaryBaseline = {};

  let latestPeriod = '';
  targets.forEach(uName => {
    const rec = savedMap[uName];
    if (rec && rec.reportPeriod && !latestPeriod) latestPeriod = String(rec.reportPeriod).trim();
    const clean = buildCleanUnitRecord(formDef, rec ? rec.data : {});
    STATE.summaryDraft[uName] = Object.assign({}, clean);
    STATE.summaryBaseline[uName] = Object.assign({}, clean);
  });

  // กำหนดข้อความรอบการรายงานเริ่มต้นในช่อง #summaryReportPeriod
  const periodInp = document.getElementById('summaryReportPeriod');
  if (periodInp) {
    if (formDef.periodMode === 'SEMI_ANNUAL') {
      periodInp.value = getPeriodLabelThaiJS(STATE.summarySemiPeriod);
    } else if (latestPeriod) {
      periodInp.value = latestPeriod;
    } else if (STATE.rounds && STATE.selectedRoundId) {
      const rObj = STATE.rounds.find(r => r.roundId === STATE.selectedRoundId);
      if (rObj && rObj.roundName) periodInp.value = rObj.roundName;
    }
  }
}

function isSummaryUnitChanged(unitName, formDefOpt) {
  const formDef = formDefOpt || getActiveSummaryFormDef();
  if (!formDef) return false;
  const cur = (STATE.summaryDraft && STATE.summaryDraft[unitName]) ? STATE.summaryDraft[unitName] : {};
  const base = (STATE.summaryBaseline && STATE.summaryBaseline[unitName]) ? STATE.summaryBaseline[unitName] : {};

  if (Boolean(cur._zeroReport) !== Boolean(base._zeroReport)) return true;
  if (Boolean(cur._isNA) !== Boolean(base._isNA)) return true;

  return (formDef.columns || []).some(c => {
    if (c.type === 'computed') return false;
    if (isNumericSummaryCol(c.type)) {
      return (Number(cur[c.key] || 0) || 0) !== (Number(base[c.key] || 0) || 0);
    }
    return String(cur[c.key] || '').trim() !== String(base[c.key] || '').trim();
  });
}

function countChangedSummaryBureaus() {
  const formDef = getActiveSummaryFormDef();
  if (!formDef || isDetailOnlyFormDef(formDef)) return 0;
  const targets = getTargetUnitsForFormJS(formDef.key);
  return targets.filter(u => isSummaryUnitChanged(u, formDef)).length;
}

/**
 * ตรวจสอบว่ามีการแก้ไขค้างอยู่ที่ยังไม่บันทึกในหน้า 5 หรือไม่
 * ครอบคลุมทั้งตาราง 10 บช., ตารางราย บก. (JS_10), ฟอร์มเฉพาะทาง (1.2/1-1/1-2) และโครงการฯ
 */
function hasUnsavedSummaryChanges() {
  const formDef = getActiveSummaryFormDef();
  const fk = formDef ? formDef.key : '';

  // 1) ตารางราย บก./ภ.จว. ใน Layout แบบที่ 1 (JS_10_Bureau_Drilldown)
  if (window.CRSBureauDrilldown && typeof window.CRSBureauDrilldown.hasUnsavedDivisionChanges === 'function') {
    if (window.CRSBureauDrilldown.hasUnsavedDivisionChanges(fk)) return true;
  }

  // 2) ฟอร์มเฉพาะทางเดิม (1.2, เอกสาร 1-1, เอกสาร 1-2)
  if (fk === 'FORM_1_2' && typeof hasUnsavedForm12Changes === 'function' && hasUnsavedForm12Changes()) return true;
  if (fk === 'FORM_TAMBON' && typeof hasUnsavedTambonChanges === 'function' && hasUnsavedTambonChanges()) return true;
  if (fk === 'FORM_WORKGROUP' && typeof hasUnsavedWorkgroupChanges === 'function' && hasUnsavedWorkgroupChanges()) return true;

  // 3) ฟอร์มโครงการฯ รายละเอียด (JS_Project_Forms)
  if (typeof isProjectDetailFormDef === 'function' && formDef && isProjectDetailFormDef(formDef)) {
    if (typeof hasUnsavedProjectDraftChanges === 'function' && hasUnsavedProjectDraftChanges(fk)) return true;
  }

  // 4) ตารางหลัก 10 บช.
  return countChangedSummaryBureaus() > 0;
}

function discardUnsavedSummaryChanges() {
  const formDef = getActiveSummaryFormDef();
  if (!formDef) return;
  const fk = formDef.key;

  // ล้าง Draft ราย บก. ใน JS_10
  if (window.CRSBureauDrilldown && typeof window.CRSBureauDrilldown.discardAllDirtyDivisions === 'function') {
    window.CRSBureauDrilldown.discardAllDirtyDivisions(fk);
  }

  // ล้าง Draft ฟอร์มเฉพาะทางเดิมและโครงการฯ (ถ้ามี)
  if (fk === 'FORM_1_2' && typeof discardUnsavedForm12Changes === 'function') discardUnsavedForm12Changes();
  if (fk === 'FORM_TAMBON' && typeof discardUnsavedTambonChanges === 'function') discardUnsavedTambonChanges();
  if (fk === 'FORM_WORKGROUP' && typeof discardUnsavedWorkgroupChanges === 'function') discardUnsavedWorkgroupChanges();
  if (typeof discardUnsavedProjectDraftChanges === 'function') discardUnsavedProjectDraftChanges(fk);

  // คืนค่าตารางหลักจาก Baseline
  const targets = getTargetUnitsForFormJS(fk);
  STATE.summaryDraft = {};
  targets.forEach(u => {
    STATE.summaryDraft[u] = Object.assign({}, (STATE.summaryBaseline && STATE.summaryBaseline[u]) ? STATE.summaryBaseline[u] : {});
  });
  updateSummaryChangedBadge();
}

/**
 * ตัวป้องกันข้อมูลหายก่อนเปลี่ยนหน้า/เปลี่ยนแบบฟอร์ม/เปลี่ยนรอบ 6-12 เดือน
 */
function guardUnsavedChanges(proceedFn, customMessage) {
  if (!hasUnsavedSummaryChanges()) {
    if (typeof proceedFn === 'function') proceedFn();
    return;
  }

  const formDef = getActiveSummaryFormDef();
  const fk = formDef ? formDef.key : '';
  let detailMsg = customMessage || 'คุณมีการแก้ไขข้อมูลที่ยังไม่ได้กดบันทึก ต้องการดำเนินการอย่างไร?';

  if (window.CRSBureauDrilldown && typeof window.CRSBureauDrilldown.getDirtyDivisionBureaus === 'function') {
    const dirtyBureaus = window.CRSBureauDrilldown.getDirtyDivisionBureaus(fk);
    if (dirtyBureaus.length > 0 && !customMessage) {
      detailMsg = `คุณแก้ไขข้อมูลราย บก./ภ.จว. ของ ${dirtyBureaus.join(', ')} ค้างไว้ (ยังไม่บันทึก) ต้องการบันทึกก่อนเปลี่ยนหน้าหรือไม่?`;
    }
  }

  SUMMARY_ENGINE_STATE.pendingGuardAction = proceedFn;
  setElText('unsavedConfirmMessage', detailMsg);

  const modal = document.getElementById('unsavedConfirmModal');
  if (modal) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  } else if (typeof proceedFn === 'function') {
    proceedFn();
  }
}

function closeUnsavedConfirmModal() {
  SUMMARY_ENGINE_STATE.pendingGuardAction = null;
  const modal = document.getElementById('unsavedConfirmModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

function confirmUnsavedAction(action) {
  const proceed = SUMMARY_ENGINE_STATE.pendingGuardAction;
  closeUnsavedConfirmModal();

  if (action === 'DISCARD') {
    discardUnsavedSummaryChanges();
    if (typeof proceed === 'function') proceed();
    return;
  }

  if (action === 'SAVE') {
    const formDef = getActiveSummaryFormDef();
    const fk = formDef ? formDef.key : '';

    // กรณีมีการแก้ไขราย บก. ค้างอยู่ใน JS_10 -> สั่งบันทึกทุก บช. ที่ค้างให้ครบก่อนเปลี่ยนหน้า
    if (window.CRSBureauDrilldown && typeof window.CRSBureauDrilldown.hasUnsavedDivisionChanges === 'function' && window.CRSBureauDrilldown.hasUnsavedDivisionChanges(fk)) {
      window.CRSBureauDrilldown.saveAllDirtyDivisions(fk, (ok) => {
        if (ok && typeof proceed === 'function') proceed();
      });
      return;
    }

    // กรณีฟอร์มเฉพาะทางเดิมหรือโครงการฯ -> เรียกปุ่มบันทึกของฟอร์มนั้น (หรือบันทึกหลัก)
    if (fk === 'FORM_1_2' && typeof saveForm12InlineBatch === 'function') {
      saveForm12InlineBatch((ok) => { if (ok !== false && typeof proceed === 'function') proceed(); });
      return;
    }
    if (fk === 'FORM_TAMBON' && typeof saveTambonInlineBatch === 'function') {
      saveTambonInlineBatch((ok) => { if (ok !== false && typeof proceed === 'function') proceed(); });
      return;
    }
    if (fk === 'FORM_WORKGROUP' && typeof saveWorkgroupInlineBatch === 'function') {
      saveWorkgroupInlineBatch((ok) => { if (ok !== false && typeof proceed === 'function') proceed(); });
      return;
    }
    if (typeof isProjectDetailFormDef === 'function' && formDef && isProjectDetailFormDef(formDef) && typeof saveCurrentProjectUnitDetail === 'function') {
      saveCurrentProjectUnitDetail((ok) => { if (ok !== false && typeof proceed === 'function') proceed(); });
      return;
    }

    // ตารางหลัก 10 บช.
    saveSummaryBatch((ok) => {
      if (ok && typeof proceed === 'function') proceed();
    });
  }
}

// เตือนก่อนปิดแท็บเบราว์เซอร์หากมีการแก้ไขค้างอยู่
window.addEventListener('beforeunload', (e) => {
  if (STATE && STATE.activeTab === 'SUMMARY' && hasUnsavedSummaryChanges()) {
    e.preventDefault();
    e.returnValue = '';
  }
});

// ==========================================================================
// 3. การสลับหมวดหมู่, แบบฟอร์ม, รอบ 6–12 เดือน และการกระโดดมาจากหน้าอื่น
// ==========================================================================
function switchSummaryGroup(groupKey) {
  const doSwitch = () => {
    STATE.summaryGroupKey = groupKey || 'WEEKLY';
    const keysInGroup = getSummaryFormKeysForGroup(STATE.summaryGroupKey);
    if (keysInGroup.length > 0 && !keysInGroup.includes(STATE.summaryFormKey)) {
      STATE.summaryFormKey = keysInGroup[0];
    }
    initSummaryDraft();
    renderSummaryView();
  };
  guardUnsavedChanges(doSwitch);
}

function switchSummaryForm(formKey) {
  if (!formKey) return;
  const doSwitch = () => {
    const schema = getFormSchemaByKey(formKey);
    STATE.summaryFormKey = formKey;
    if (schema && schema.group && STATE.summaryGroupKey !== 'PINNED') {
      STATE.summaryGroupKey = schema.group;
    }
    initSummaryDraft();
    renderSummaryView();
  };
  if (STATE.summaryFormKey === formKey) {
    renderSummaryView();
    return;
  }
  guardUnsavedChanges(doSwitch);
}

function switchSummarySemiAnnualPeriod(periodKey) {
  const nextPk = (periodKey === '12M') ? '12M' : '6M';
  if (STATE.summarySemiPeriod === nextPk) return;
  guardUnsavedChanges(() => {
    STATE.summarySemiPeriod = nextPk;
    initSummaryDraft();
    renderSummaryView();
  });
}

/**
 * กระโดดจากหน้าอื่น (HOME, TRACKER, PROJECTS, FILES, EXECUTIVE) มาเปิดฟอร์มและหน่วยที่ต้องการในหน้า 5 ทันที
 */
function jumpToSummaryForm(formKey, unitNameOpt, periodKeyOpt) {
  const doJump = () => {
    if (typeof toggleExecutivePresentationMode === 'function') {
      toggleExecutivePresentationMode(false);
    }
    const schema = getFormSchemaByKey(formKey) || getFormSchemaByKey('FORM_1_1');
    if (!schema) return;

    STATE.summaryFormKey = schema.key;
    STATE.summaryGroupKey = schema.group || 'WEEKLY';
    if (schema.periodMode === 'SEMI_ANNUAL' && (periodKeyOpt === '6M' || periodKeyOpt === '12M')) {
      STATE.summarySemiPeriod = periodKeyOpt;
    }

    // ซิงก์แท็บหน่วยแบบที่ 1 ล่วงหน้าตาม unitNameOpt (ถ้าส่งชื่อ บช. มาจะเจาะเข้า บช. นั้นทันที)
    const cleanUnit = (unitNameOpt && unitNameOpt !== 'ALL') ? String(unitNameOpt).trim() : '';
    if (window.CRSBureauDrilldown && window.CRSBureauDrilldown.isEditableDivForm(schema.key)) {
      window.CRSBureauDrilldown.setFocusBureau(cleanUnit, schema.key, true);
    }

    STATE.activeTab = 'SUMMARY';
    initSummaryDraft();
    if (typeof refreshAllViews === 'function') refreshAllViews();
    else renderSummaryView();

    // กรณีเป็นฟอร์มเฉพาะทางหรือโครงการฯ ให้สลับไปหน่วยที่ระบุด้วย
    if (cleanUnit) {
      setTimeout(() => {
        if (schema.key === 'FORM_1_2' && typeof switchForm12InlineBureau === 'function') {
          switchForm12InlineBureau(cleanUnit);
        } else if (schema.key === 'FORM_TAMBON' && typeof switchTambonInlineBureau === 'function') {
          switchTambonInlineBureau(cleanUnit);
        } else if (schema.key === 'FORM_WORKGROUP' && typeof switchWorkgroupInlineBureau === 'function') {
          switchWorkgroupInlineBureau(cleanUnit);
        } else if (typeof isProjectDetailFormDef === 'function' && isProjectDetailFormDef(schema) && typeof selectProjectUnit === 'function') {
          selectProjectUnit(schema.key, cleanUnit);
        }
      }, 40);
    }

    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
  };

  if (STATE.activeTab === 'SUMMARY') {
    guardUnsavedChanges(doJump);
  } else {
    doJump();
  }
}

function getSummaryFormKeysForGroup(groupKey) {
  const allKeys = (typeof ORDERED_ALL_FORM_KEYS !== 'undefined' && Array.isArray(ORDERED_ALL_FORM_KEYS))
    ? ORDERED_ALL_FORM_KEYS
    : Object.keys(STATE.formSchemas || {});

  if (groupKey === 'PINNED') {
    return allKeys.filter(fk => typeof isFormPinned === 'function' && isFormPinned(fk));
  }
  if (groupKey === 'ALL') return allKeys.slice();
  return allKeys.filter(fk => {
    const sc = getFormSchemaByKey(fk);
    return sc && sc.group === groupKey;
  });
}

// ==========================================================================
// 4. วาดหน้า 5 ทั้งหมด (แถบหมวด, แถบฟอร์ม, การ์ด+กราฟ, ตารางหลัก 2 ชั้น, แผงเสริม)
// ==========================================================================
function renderSummaryView() {
  if (!document.getElementById('view-SUMMARY')) return;

  const formDef = getActiveSummaryFormDef();
  if (!formDef) return;

  // เตรียม Draft หากยังไม่เคยสร้างหรือเพิ่งสลับแบบฟอร์ม
  if (!STATE.summaryDraft || Object.keys(STATE.summaryDraft).length === 0) {
    initSummaryDraft();
  }

  bindSummaryMoreMenuOutsideClick();
  renderSummaryGroupTabs(formDef);
  renderSummaryFormTabs(formDef);
  updateSummaryPinButtonUI(formDef);
  renderSummaryContextualBars(formDef);

  // วาดตารางหลัก (10 บช. หรือกลุ่มหน่วยเป้าหมาย)
  renderSummaryTable(formDef);

  // สั่งโมดูลแบบที่ 1 (JS_10) วาดแถบเลือกหน่วย + สลับตารางราย บก. หากกำลังเจาะ บช. อยู่
  if (window.CRSBureauDrilldown && typeof window.CRSBureauDrilldown.refresh === 'function') {
    window.CRSBureauDrilldown.refresh();
  }

  // วาดแดชบอร์ด KPI + กราฟ + แผงเสริมเฉพาะฟอร์ม
  renderSummaryDashboardSection();
  if (typeof renderSummaryExtraPanel === 'function') {
    renderSummaryExtraPanel(formDef);
  }

  updateSummaryChangedBadge();
}

function renderSummaryGroupTabs(activeFormDef) {
  const wrap = document.getElementById('summaryGroupTabs');
  if (!wrap) return;

  const curGrp = STATE.summaryGroupKey || (activeFormDef ? activeFormDef.group : 'WEEKLY') || 'WEEKLY';
  const pinnedCnt = getSummaryFormKeysForGroup('PINNED').length;

  const groups = [
    { key: 'WEEKLY',         label: '✅ งานประจำ (7)' },
    { key: 'PROJECT_SETUP',  label: '🗂️ โครงการฯ ตั้งต้น/อบรม (10)' },
    { key: 'PROJECT_REPORT', label: '📅 โครงการฯ รอบ 6/12 ด. (9)' },
    { key: 'OTHER',          label: '📎 อื่นๆ / MOU' },
    { key: 'PINNED',         label: `⭐ ปักหมุด (${pinnedCnt})` }
  ];

  wrap.innerHTML = groups.map(g => {
    const act = (curGrp === g.key);
    const cls = act
      ? 'px-3 py-1.5 rounded-xl text-xs font-extrabold bg-navy-900 text-amber-300 shadow-xs transition'
      : 'px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-navy-50 text-slate-700 hover:text-navy-900 transition';
    return `<button type="button" onclick="switchSummaryGroup('${escapeJs(g.key)}')" class="${cls}">${escapeHtml(g.label)}</button>`;
  }).join('');
}

function renderSummaryFormTabs(activeFormDef) {
  const wrap = document.getElementById('summaryFormTabs');
  if (!wrap) return;

  const curGrp = STATE.summaryGroupKey || (activeFormDef ? activeFormDef.group : 'WEEKLY') || 'WEEKLY';
  const keys = getSummaryFormKeysForGroup(curGrp);

  if (!keys.length) {
    wrap.innerHTML = '<span class="text-xs text-slate-400 py-1">ยังไม่มีแบบฟอร์มที่ปักหมุดไว้ (กดปุ่ม ☆ ปักหมุดฟอร์มนี้ ด้านบนเพื่อเพิ่มทางลัด)</span>';
    return;
  }

  wrap.innerHTML = keys.map(fk => {
    const sc = getFormSchemaByKey(fk);
    if (!sc) return '';
    const act = (activeFormDef && activeFormDef.key === fk);
    const pinMark = (typeof isFormPinned === 'function' && isFormPinned(fk)) ? '★ ' : '';
    const cls = act
      ? 'px-3 py-1.5 rounded-xl text-xs font-extrabold bg-navy-700 text-white border border-navy-700 shadow-xs transition'
      : 'px-2.5 py-1.5 rounded-xl text-xs font-bold bg-white hover:bg-blue-50 text-slate-700 border border-slate-300 transition';
    return `<button type="button" onclick="switchSummaryForm('${escapeJs(fk)}')" title="${escapeHtml(sc.title || sc.short)}" class="${cls}">${pinMark}${escapeHtml(sc.short)}</button>`;
  }).join('');
}

function updateSummaryPinButtonUI(formDef) {
  const btn = document.getElementById('summaryPinCurrentBtn');
  if (!btn || !formDef) return;
  const pinned = (typeof isFormPinned === 'function') && isFormPinned(formDef.key);
  btn.textContent = pinned ? '★ ปักหมุดแล้ว' : '☆ ปักหมุดฟอร์มนี้';
  btn.className = pinned
    ? 'no-print px-2.5 py-1 rounded-xl text-xs font-bold bg-amber-400 text-navy-900 border border-amber-500 shadow-xs transition'
    : 'no-print px-2.5 py-1 rounded-xl text-xs font-bold bg-white hover:bg-amber-50 text-amber-700 border border-amber-300 shadow-xs transition';
}

function togglePinCurrentSummaryForm() {
  const formDef = getActiveSummaryFormDef();
  if (!formDef || typeof togglePinForm !== 'function') return;
  togglePinForm(formDef.key);
  updateSummaryPinButtonUI(formDef);
  renderSummaryGroupTabs(formDef);
  renderSummaryFormTabs(formDef);
}

function renderSummaryContextualBars(formDef) {
  const semiBar = document.getElementById('summarySemiAnnualBar');
  if (semiBar) {
    const isSemi = (formDef.periodMode === 'SEMI_ANNUAL');
    semiBar.classList.toggle('hidden', !isSemi);
    if (isSemi) {
      const is12 = (STATE.summarySemiPeriod === '12M');
      const b6 = document.getElementById('semiPeriodBtn-6M');
      const b12 = document.getElementById('semiPeriodBtn-12M');
      if (b6) {
        b6.textContent = (!is12 ? '☑ ' : '☐ ') + 'รอบ 6 เดือน (1 ต.ค.69 – 31 มี.ค.70)';
        b6.className = !is12
          ? 'px-3 py-1.5 rounded-xl font-bold border transition bg-navy-700 text-white border-navy-700'
          : 'px-3 py-1.5 rounded-xl font-bold border transition bg-white text-slate-700 border-slate-300 hover:bg-slate-50';
      }
      if (b12) {
        b12.textContent = (is12 ? '☑ ' : '☐ ') + 'รอบ 12 เดือน (1 ต.ค.69 – 30 ก.ย.70)';
        b12.className = is12
          ? 'px-3 py-1.5 rounded-xl font-bold border transition bg-navy-700 text-white border-navy-700'
          : 'px-3 py-1.5 rounded-xl font-bold border transition bg-white text-slate-700 border-slate-300 hover:bg-slate-50';
      }
    }
  }

  const f12Bar = document.getElementById('summaryForm12ToolBar');
  if (f12Bar) f12Bar.classList.toggle('hidden', formDef.key !== 'FORM_1_2');

  const hasLinkCol = (formDef.columns || []).some(c => c.type === 'link');
  const linkBar = document.getElementById('summaryLinkToolBar');
  if (linkBar) linkBar.classList.toggle('hidden', !hasLinkCol);

  const hasSuggestCol = (formDef.columns || []).some(c => c.type === 'manual_total' && Array.isArray(c.suggestSumOf));
  const autoSumBtn = document.getElementById('summaryAutoSumAllBtn');
  if (autoSumBtn) autoSumBtn.classList.toggle('hidden', !hasSuggestCol);
}

// ==========================================================================
// 5. วาดตารางสรุป 10 บช. (หัวตาราง 2 ชั้น, แถวข้อมูล, แถวรวมท้ายตาราง)
// ==========================================================================
function renderSummaryTable(formDef) {
  const mainCard = document.getElementById('summaryMainTableCard');
  const thead = document.getElementById('summaryTableHead');
  const tbody = document.getElementById('summaryTableBody');
  if (!thead || !tbody || !formDef) return;

  const isDetailReadonly = isDetailOnlyFormDef(formDef);
  const targets = getTargetUnitsForFormJS(formDef.key);
  const cols = formDef.columns || [];

  // อัปเดตชื่อหัวการ์ดตารางหลัก
  const periodTag = (formDef.periodMode === 'SEMI_ANNUAL')
    ? ` (${STATE.summarySemiPeriod === '12M' ? 'รอบ 12 เดือน' : 'รอบ 6 เดือน'})`
    : '';
  setElText('summaryTableTitle', `${formDef.title || formDef.short}${periodTag}`);

  const subEl = document.getElementById('summaryTableSub');
  if (subEl && isDetailReadonly) {
    subEl.innerHTML = 'ตารางนี้รวมยอดสรุปอัตโนมัติจากตารางกรอกรายละเอียดด้านล่าง &bull; คลิกชื่อ <b>บช./หน่วย</b> เพื่อเลื่อนลงไปกรอกรายละเอียดรายหน่วย';
  }

  if (mainCard) mainCard.classList.remove('hidden');

  // 1) สร้างหัวตาราง 2 ชั้น (Two-Tier Header)
  const hasGroups = cols.some(c => c.group && String(c.group).trim() !== '');
  const getColWidthCls = (c) => {
    if (c.type === 'link') return 'min-w-[230px]';
    if (c.type === 'division') return 'min-w-[165px]';
    if (c.type === 'text') return 'min-w-[160px]';
    if (c.type === 'manual_total' || c.type === 'computed') return 'min-w-[96px]';
    return 'min-w-[82px]';
  };
  const getColHeaderTone = (c) => {
    if (c.type === 'manual_total') return 'th-manual-total';
    if (c.type === 'computed') return 'bg-sky-800 text-sky-100';
    return '';
  };

  if (!hasGroups) {
    thead.innerHTML = `
      <tr class="header-tier-1">
        <th class="sticky-col-1 px-2.5 py-3 text-center">ลำดับ</th>
        <th class="sticky-col-2 px-3 py-3 text-left">บช./ภ./หน่วย</th>
        ${cols.map(c => {
          const autoTag = c.type === 'computed' ? '<div class="text-[10px] font-normal opacity-80">(อัตโนมัติ)</div>' : '';
          return `<th class="px-2.5 py-3 text-center ${getColWidthCls(c)} ${getColHeaderTone(c)}">${escapeHtml(c.label)}${autoTag}</th>`;
        }).join('')}
        <th class="px-2.5 py-3 text-center min-w-[115px] no-print">สถานะ / 0️⃣</th>
      </tr>`;
  } else {
    let r1 =
      '<th rowspan="2" class="sticky-col-1 px-2.5 py-2 text-center">ลำดับ</th>' +
      '<th rowspan="2" class="sticky-col-2 px-3 py-2 text-left">บช./ภ./หน่วย</th>';
    let r2 = '';
    let i = 0;
    while (i < cols.length) {
      const grp = cols[i].group ? String(cols[i].group).trim() : '';
      if (grp) {
        let span = 1;
        while (i + span < cols.length && String(cols[i + span].group || '').trim() === grp) span++;
        r1 += `<th colspan="${span}" class="px-2 py-2 text-center">${escapeHtml(grp)}</th>`;
        for (let k = 0; k < span; k++) {
          const sc = cols[i + k];
          const autoTag = sc.type === 'computed' ? '<div class="text-[10px] font-normal opacity-80">(อัตโนมัติ)</div>' : '';
          r2 += `<th class="px-2 py-2 text-center ${getColWidthCls(sc)} ${getColHeaderTone(sc)}">${escapeHtml(sc.label)}${autoTag}</th>`;
        }
        i += span;
      } else {
        const sc = cols[i];
        const autoTag = sc.type === 'computed' ? '<div class="text-[10px] font-normal opacity-80">(อัตโนมัติ)</div>' : '';
        r1 += `<th rowspan="2" class="px-2 py-2 text-center ${getColWidthCls(sc)} ${getColHeaderTone(sc)}">${escapeHtml(sc.label)}${autoTag}</th>`;
        i++;
      }
    }
    r1 += '<th rowspan="2" class="px-2.5 py-2 text-center min-w-[115px] no-print">สถานะ / 0️⃣</th>';
    thead.innerHTML = `<tr class="header-tier-1">${r1}</tr><tr class="header-tier-2">${r2}</tr>`;
  }

  // 2) สร้างแถวข้อมูลแต่ละ บช./หน่วย
  const storageKey = getActiveSummaryStorageKey(formDef);
  const savedMap = (STATE.bureauSummaries && STATE.bureauSummaries[storageKey]) ? STATE.bureauSummaries[storageKey] : {};

  tbody.innerHTML = targets.map((uName, uIdx) => {
    const d = (STATE.summaryDraft && STATE.summaryDraft[uName]) ? STATE.summaryDraft[uName] : {};
    const base = (STATE.summaryBaseline && STATE.summaryBaseline[uName]) ? STATE.summaryBaseline[uName] : {};
    const savedRec = savedMap[uName];
    const isNA = Boolean(d._isNA);
    const isZero = Boolean(d._zeroReport);
    const isChanged = !isDetailReadonly && isSummaryUnitChanged(uName, formDef);
    const hasData = hasBureauMeaningfulData(uName, formDef);

    const divListForUnit = (STATE.bureauDivisions && Array.isArray(STATE.bureauDivisions[uName]))
      ? STATE.bureauDivisions[uName]
      : [];
    const datalistId = `sumDivList_${uIdx}`;

    const cellsHtml = cols.map(c => {
      const k = c.key;
      const val = d[k];
      const cellChanged = !isDetailReadonly && !isNA && c.type !== 'computed' && (
        isNumericSummaryCol(c.type)
          ? (Number(val || 0) || 0) !== (Number(base[k] || 0) || 0)
          : String(val || '').trim() !== String(base[k] || '').trim()
      );

      if (c.type === 'computed') {
        const compVal = computeSummaryColumnValue(d, c);
        const sign = (Array.isArray(c.diffOf) && compVal > 0) ? '+' : '';
        const diffCls = Array.isArray(c.diffOf)
          ? (compVal > 0 ? 'text-emerald-700' : (compVal < 0 ? 'text-rose-700' : 'text-slate-400'))
          : 'text-navy-900';
        return `<td id="sumComp-${uIdx}-${escapeHtml(k)}" class="px-2.5 py-2 text-right font-extrabold bg-sky-50/70 tabular-nums ${diffCls}">${isNA ? '-' : `${sign}${formatSummaryNum(compVal, c.type)}`}</td>`;
      }

      if (isDetailReadonly) {
        if (isNA) return '<td class="px-2.5 py-2 text-center text-slate-400 bg-slate-50/60">N/A</td>';
        if (isNumericSummaryCol(c.type)) {
          const dispNum = (k === formDef.primaryMetricKey)
            ? getSummaryPrimaryValueForBureau(uName, formDef)
            : (Number(val || 0) || 0);
          const boldCls = (c.type === 'manual_total') ? 'font-extrabold text-navy-900 bg-blue-50/40' : 'font-bold text-slate-800';
          return `<td class="px-2.5 py-2 text-right tabular-nums ${boldCls}">${formatSummaryNum(dispNum, c.type)}</td>`;
        }
        if (c.type === 'link') {
          const linkStr = String(val || '').trim();
          return `<td class="px-2.5 py-2 text-xs truncate max-w-[220px]">${linkStr ? `<a href="${escapeHtml(linkStr)}" target="_blank" rel="noopener noreferrer" class="text-blue-600 hover:underline font-semibold">🔗 เปิดไฟล์</a>` : '<span class="text-slate-300">-</span>'}</td>`;
        }
        return `<td class="px-2.5 py-2 text-xs text-slate-600">${escapeHtml(String(val || '').trim() || '-')}</td>`;
      }

      const dirtyCls = cellChanged ? ' bg-amber-100/90 border-amber-400 text-amber-950' : '';

      if (isNumericSummaryCol(c.type)) {
        const totCls = (c.type === 'manual_total') ? ' bg-blue-50/80 border-blue-300 font-extrabold text-navy-900' : ' bg-white border-slate-300 font-semibold text-slate-900';
        const suggestBtn = (c.type === 'manual_total' && Array.isArray(c.suggestSumOf) && !isNA)
          ? `<button type="button" onclick="applySuggestedTotalForUnit('${escapeJs(uName)}','${escapeJs(k)}')" title="ดึงผลรวมจากคอลัมน์ย่อยมาใส่ช่องนี้" class="no-print ml-1 px-1 py-0.5 rounded bg-navy-100 hover:bg-navy-200 text-navy-800 text-[10px] font-bold">∑</button>`
          : '';
        return `
          <td class="px-1.5 py-1.5">
            <div class="flex items-center">
              <input type="number" ${c.type === 'decimal' ? 'step="0.01"' : 'step="1"'} min="0"
                value="${isNA ? 0 : (val != null ? val : 0)}" ${isNA ? 'disabled' : ''}
                data-sum-unit="${escapeHtml(uName)}" data-sum-row="${uIdx}" data-sum-col="${escapeHtml(k)}"
                oninput="onSummaryCellInput('${escapeJs(uName)}',${uIdx},'${escapeJs(k)}',this.value,this)"
                onkeydown="onSummaryCellKeyDown(event,${uIdx},'${escapeJs(k)}')"
                onpaste="onSummaryCellPaste(event,${uIdx},'${escapeJs(k)}')"
                class="w-full min-w-[68px] px-2 py-1 text-right text-xs rounded-lg border outline-none focus:ring-2 focus:ring-navy-600 tabular-nums${totCls}${dirtyCls}" />
              ${suggestBtn}
            </div>
          </td>`;
      }

      if (c.type === 'link') {
        const linkVal = String(val || '').trim();
        return `
          <td class="px-1.5 py-1.5">
            <div class="flex items-center gap-1">
              <input type="url" value="${escapeHtml(linkVal)}" ${isNA ? 'disabled' : ''}
                placeholder="https://drive.google.com/..."
                data-sum-unit="${escapeHtml(uName)}" data-sum-row="${uIdx}" data-sum-col="${escapeHtml(k)}"
                oninput="onSummaryCellInput('${escapeJs(uName)}',${uIdx},'${escapeJs(k)}',this.value,this)"
                class="flex-1 min-w-[140px] px-2 py-1 text-xs rounded-lg border border-slate-300 bg-white outline-none focus:ring-2 focus:ring-navy-600${dirtyCls}" />
              ${linkVal ? `<a href="${escapeHtml(linkVal)}" target="_blank" rel="noopener noreferrer" title="เปิดลิงก์" class="no-print px-1.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[11px] font-bold">🔗</a>` : ''}
              <button type="button" onclick="pullLineLinkForUnit('${escapeJs(uName)}','${escapeJs(k)}')" title="ดึงลิงก์ไฟล์ล่าสุดของหน่วยนี้จาก LINE"
                class="no-print px-1.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-bold">⚡</button>
            </div>
          </td>`;
      }

      if (c.type === 'division') {
        const dlHtml = divListForUnit.length
          ? `<datalist id="${datalistId}">${divListForUnit.map(dn => `<option value="${escapeHtml(dn)}"></option>`).join('')}</datalist>`
          : '';
        return `
          <td class="px-1.5 py-1.5">
            <input type="text" list="${datalistId}" value="${escapeHtml(String(val || ''))}" ${isNA ? 'disabled' : ''}
              placeholder="${escapeHtml(c.placeholder || 'ระบุ บก./ภ.จว.')}"
              data-sum-unit="${escapeHtml(uName)}" data-sum-row="${uIdx}" data-sum-col="${escapeHtml(k)}"
              oninput="onSummaryCellInput('${escapeJs(uName)}',${uIdx},'${escapeJs(k)}',this.value,this)"
              class="w-full min-w-[140px] px-2 py-1 text-xs font-semibold rounded-lg border border-slate-300 bg-white outline-none focus:ring-2 focus:ring-navy-600${dirtyCls}" />
            ${dlHtml}
          </td>`;
      }

      return `
        <td class="px-1.5 py-1.5">
          <input type="text" value="${escapeHtml(String(val || ''))}" ${isNA ? 'disabled' : ''}
            placeholder="${escapeHtml(c.placeholder || '')}"
            data-sum-unit="${escapeHtml(uName)}" data-sum-row="${uIdx}" data-sum-col="${escapeHtml(k)}"
            oninput="onSummaryCellInput('${escapeJs(uName)}',${uIdx},'${escapeJs(k)}',this.value,this)"
            onkeydown="onSummaryCellKeyDown(event,${uIdx},'${escapeJs(k)}')"
            onpaste="onSummaryCellPaste(event,${uIdx},'${escapeJs(k)}')"
            class="w-full min-w-[130px] px-2 py-1 text-xs rounded-lg border border-slate-300 bg-white outline-none focus:ring-2 focus:ring-navy-600${dirtyCls}" />
        </td>`;
    }).join('');

    // ปุ่มสถานะด้านขวา (0️⃣ ไม่มีเหตุ / ⚪ N/A)
    let statusCellHtml = '';
    if (isDetailReadonly) {
      statusCellHtml = isNA
        ? '<span class="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold">⚪ N/A</span>'
        : (hasData
          ? '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">✓ รายงานแล้ว</span>'
          : '<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-400 text-[10px] font-bold">รอบันทึก</span>');
    } else {
      const zeroCls = isZero ? 'bg-sky-600 text-white border-sky-600' : 'bg-white hover:bg-sky-50 text-slate-500 border-slate-300';
      const naBtn = formDef.allowNA
        ? `<button type="button" onclick="toggleBureauNA('${escapeJs(uName)}')" title="ไม่มีพื้นที่/ไม่เกี่ยวข้อง (N/A)"
             class="px-1.5 py-0.5 rounded text-[10px] font-bold border transition ${isNA ? 'bg-slate-700 text-white border-slate-700' : 'bg-white hover:bg-slate-100 text-slate-500 border-slate-300'}">N/A</button>`
        : '';
      const badge = isChanged
        ? '<span class="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold">⚡ แก้ไข</span>'
        : (isNA
          ? '<span class="px-1.5 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold">⚪ N/A</span>'
          : (isZero
            ? '<span class="px-1.5 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10px] font-bold">0️⃣ ไม่มีเหตุ</span>'
            : (hasData
              ? '<span class="px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">✓ บันทึกแล้ว</span>'
              : '<span class="px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-400 text-[10px] font-bold">รอข้อมูล</span>')));
      statusCellHtml = `
        <div class="inline-flex items-center gap-1">
          ${badge}
          <button type="button" onclick="toggleBureauZeroReport('${escapeJs(uName)}')" title="ติ๊กว่าไม่มีเหตุ / รายงาน 0"
            class="px-1.5 py-0.5 rounded text-[10px] font-bold border transition ${zeroCls}">0️⃣</button>
          ${naBtn}
        </div>
        ${savedRec && savedRec.updatedAt ? `<div class="text-[9px] text-slate-400 mt-0.5">${escapeHtml(String(savedRec.updatedAt).slice(0, 16))}</div>` : ''}`;
    }

    const rowBg = isChanged ? 'bg-amber-50/40' : (isNA ? 'bg-slate-50/80 opacity-75' : (isZero ? 'bg-sky-50/30' : 'bg-white hover:bg-slate-50/70'));
    const unitNameDisplay = isDetailReadonly
      ? `<button type="button" onclick="setSummaryChartDrillBureau('${escapeJs(uName)}','${escapeJs(formDef.key)}')" class="font-extrabold text-navy-900 hover:underline text-left">${escapeHtml(uName)}</button>`
      : `<span class="font-extrabold text-navy-900">${escapeHtml(uName)}</span>`;

    return `
      <tr class="${rowBg}" data-crs-unit="${escapeHtml(uName)}">
        <td class="sticky-col-1 px-2.5 py-2 text-center font-semibold text-slate-500">${uIdx + 1}</td>
        <td class="sticky-col-2 px-3 py-2 whitespace-nowrap">${unitNameDisplay}</td>
        ${cellsHtml}
        <td class="px-2 py-1.5 text-center whitespace-nowrap no-print">${statusCellHtml}</td>
      </tr>`;
  }).join('');

  renderSummaryTotalsFooter(formDef);
}

function renderSummaryTotalsFooter(formDefOpt) {
  const tfoot = document.getElementById('summaryTableFoot');
  const formDef = formDefOpt || getActiveSummaryFormDef();
  if (!tfoot || !formDef) return;

  const targets = getTargetUnitsForFormJS(formDef.key);
  const cols = formDef.columns || [];
  const filledCnt = targets.filter(u => hasBureauMeaningfulData(u, formDef)).length;

  const footCells = cols.map(c => {
    if (isNumericSummaryCol(c.type)) {
      let tot = getSummaryColumnTotal(c.key);
      if (isDetailOnlyFormDef(formDef) && c.key === formDef.primaryMetricKey) {
        tot = targets.reduce((s, u) => s + getSummaryPrimaryValueForBureau(u, formDef), 0);
      }
      const sign = (c.type === 'computed' && Array.isArray(c.diffOf) && tot > 0) ? '+' : '';
      return `<td class="px-2.5 py-3 text-right text-sm font-extrabold tabular-nums">${sign}${formatSummaryNum(tot, c.type)}</td>`;
    }
    return '<td></td>';
  }).join('');

  tfoot.innerHTML = `
    <tr class="bg-navy-50 text-navy-900 font-extrabold border-t-2 border-navy-600/40">
      <td colspan="2" class="sticky-col-1 px-3 py-3 text-right">รวมทั้งสิ้น (${targets.length} หน่วย)</td>
      ${footCells}
      <td class="px-2 py-3 text-center text-xs text-emerald-700 no-print">รายงาน ${filledCnt}/${targets.length}</td>
    </tr>`;
}

// ==========================================================================
// 6. การโต้ตอบในตารางหลัก (พิมพ์สด, คีย์ลัด, วาง Ctrl+V, ปุ่ม 0️⃣ / N/A / ∑ / ดึงลิงก์)
// ==========================================================================
function onSummaryCellInput(unitName, rowIdx, colKey, rawVal, inputEl) {
  const formDef = getActiveSummaryFormDef();
  if (!formDef || !STATE.summaryDraft || !STATE.summaryDraft[unitName]) return;

  const colDef = (formDef.columns || []).find(c => c.key === colKey);
  const d = STATE.summaryDraft[unitName];

  if (colDef && isNumericSummaryCol(colDef.type)) {
    d[colKey] = parseSummaryInputNumber(rawVal, colDef.type);
    if (d[colKey] > 0) d._zeroReport = false;
  } else {
    d[colKey] = String(rawVal != null ? rawVal : '');
  }

  applyComputedColumnsToObj(formDef, d);

  // อัปเดตคอลัมน์ computed ของแถวนี้ทันทีโดยไม่ re-render input
  (formDef.columns || []).forEach(c => {
    if (c.type !== 'computed') return;
    const td = document.getElementById(`sumComp-${rowIdx}-${c.key}`);
    if (td) {
      const cv = computeSummaryColumnValue(d, c);
      const sign = (Array.isArray(c.diffOf) && cv > 0) ? '+' : '';
      td.textContent = `${sign}${formatSummaryNum(cv, c.type)}`;
    }
  });

  // ไฮไลต์ช่องสีเหลืองหากค่าต่างจาก Baseline
  const base = (STATE.summaryBaseline && STATE.summaryBaseline[unitName]) ? STATE.summaryBaseline[unitName] : {};
  if (inputEl && colDef) {
    const changed = isNumericSummaryCol(colDef.type)
      ? (Number(d[colKey] || 0) || 0) !== (Number(base[colKey] || 0) || 0)
      : String(d[colKey] || '').trim() !== String(base[colKey] || '').trim();
    inputEl.classList.toggle('bg-amber-100/90', changed);
    inputEl.classList.toggle('border-amber-400', changed);
    inputEl.classList.toggle('text-amber-950', changed);
  }

  renderSummaryTotalsFooter(formDef);
  updateSummaryChangedBadge();
  scheduleSummaryDashboardUpdate();
}

function onSummaryCellKeyDown(evt, rowIdx, colKey) {
  if (!evt) return;
  if (evt.key === 'Enter' || evt.key === 'ArrowDown' || evt.key === 'ArrowUp') {
    evt.preventDefault();
    const nextIdx = rowIdx + (evt.key === 'ArrowUp' ? -1 : 1);
    const target = document.querySelector(`input[data-sum-row="${nextIdx}"][data-sum-col="${CSS.escape(colKey)}"]`);
    if (target) {
      target.focus();
      if (typeof target.select === 'function') target.select();
    }
  }
}

function onSummaryCellPaste(evt, startRowIdx, startColKey) {
  try {
    const text = (evt.clipboardData || window.clipboardData).getData('text');
    if (!text || (text.indexOf('\t') === -1 && text.indexOf('\n') === -1)) return;
    evt.preventDefault();

    const formDef = getActiveSummaryFormDef();
    if (!formDef) return;
    const targets = getTargetUnitsForFormJS(formDef.key);
    const editableCols = (formDef.columns || []).filter(c => c.type !== 'computed');
    const startColIdx = editableCols.findIndex(c => c.key === startColKey);
    if (startColIdx === -1) return;

    const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter(l => l.trim() !== '');
    let pasted = 0;

    lines.forEach((line, rOff) => {
      const targetIdx = startRowIdx + rOff;
      if (targetIdx >= targets.length) return;
      const uName = targets[targetIdx];
      const d = STATE.summaryDraft[uName];
      if (!d || d._isNA) return;

      line.split('\t').forEach((rawCell, cOff) => {
        const col = editableCols[startColIdx + cOff];
        if (!col) return;
        const cleanStr = (typeof normalizeThaiDigitsJS === 'function') ? normalizeThaiDigitsJS(String(rawCell || '').trim()) : String(rawCell || '').trim();
        if (isNumericSummaryCol(col.type)) {
          const m = cleanStr.replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
          d[col.key] = parseSummaryInputNumber(m ? m[0] : 0, col.type);
        } else {
          d[col.key] = cleanStr;
        }
        pasted++;
      });
      applyComputedColumnsToObj(formDef, d);
    });

    if (pasted > 0) {
      renderSummaryTable(formDef);
      updateSummaryChangedBadge();
      scheduleSummaryDashboardUpdate();
      if (window.CRSBureauDrilldown && typeof window.CRSBureauDrilldown.refresh === 'function') {
        window.CRSBureauDrilldown.refresh();
      }
      showToast(`วางข้อมูลจาก Excel สำเร็จ (${lines.length} แถว)`, 'success');
    }
  } catch (err) {
    console.warn('onSummaryCellPaste error:', err);
  }
}

function toggleBureauZeroReport(unitName) {
  const formDef = getActiveSummaryFormDef();
  if (!formDef || !STATE.summaryDraft || !STATE.summaryDraft[unitName]) return;
  const d = STATE.summaryDraft[unitName];
  d._zeroReport = !d._zeroReport;
  if (d._zeroReport) d._isNA = false;
  renderSummaryTable(formDef);
  updateSummaryChangedBadge();
  scheduleSummaryDashboardUpdate();
  if (window.CRSBureauDrilldown && typeof window.CRSBureauDrilldown.refresh === 'function') {
    window.CRSBureauDrilldown.refresh();
  }
}

function toggleBureauNA(unitName) {
  const formDef = getActiveSummaryFormDef();
  if (!formDef || !STATE.summaryDraft || !STATE.summaryDraft[unitName]) return;
  const d = STATE.summaryDraft[unitName];
  d._isNA = !d._isNA;
  if (d._isNA) {
    d._zeroReport = false;
    (formDef.columns || []).forEach(c => {
      if (isNumericSummaryCol(c.type)) d[c.key] = 0;
    });
  }
  renderSummaryTable(formDef);
  updateSummaryChangedBadge();
  scheduleSummaryDashboardUpdate();
}

function applySuggestedTotalForUnit(unitName, colKey) {
  const formDef = getActiveSummaryFormDef();
  if (!formDef || !STATE.summaryDraft || !STATE.summaryDraft[unitName]) return;
  const colDef = (formDef.columns || []).find(c => c.key === colKey);
  if (!colDef || !Array.isArray(colDef.suggestSumOf)) return;
  const d = STATE.summaryDraft[unitName];
  d[colKey] = colDef.suggestSumOf.reduce((acc, k) => acc + (Number(d[k] || 0) || 0), 0);
  applyComputedColumnsToObj(formDef, d);
  renderSummaryTable(formDef);
  updateSummaryChangedBadge();
  scheduleSummaryDashboardUpdate();
}

function applyAllSuggestedTotals() {
  const formDef = getActiveSummaryFormDef();
  if (!formDef) return;
  const suggestCols = (formDef.columns || []).filter(c => c.type === 'manual_total' && Array.isArray(c.suggestSumOf));
  if (!suggestCols.length) return;

  let filled = 0;
  getTargetUnitsForFormJS(formDef.key).forEach(u => {
    const d = STATE.summaryDraft[u];
    if (!d || d._isNA) return;
    suggestCols.forEach(colDef => {
      if (Number(d[colDef.key] || 0) === 0) {
        const s = colDef.suggestSumOf.reduce((acc, k) => acc + (Number(d[k] || 0) || 0), 0);
        if (s > 0) {
          d[colDef.key] = s;
          filled++;
        }
      }
    });
    applyComputedColumnsToObj(formDef, d);
  });

  if (filled > 0) {
    renderSummaryTable(formDef);
    updateSummaryChangedBadge();
    scheduleSummaryDashboardUpdate();
    showToast(`เติมผลรวมย่อยอัตโนมัติแล้ว ${filled} ช่อง`, 'success');
  } else {
    showToast('ไม่มีช่องว่างที่มีผลรวมย่อยให้เติมเพิ่ม', 'info');
  }
}

function pullLineLinkForUnit(unitName, colKey) {
  const formDef = getActiveSummaryFormDef();
  if (!formDef || !STATE.summaryDraft || !STATE.summaryDraft[unitName]) return;
  const matched = (STATE.files || []).find(f =>
    f.status !== 'ไม่เกี่ยวข้อง' &&
    f.bureauName === unitName &&
    f.topicKey === formDef.key &&
    f.fileUrl
  );
  if (!matched) {
    showToast(`ยังไม่พบไฟล์ของ ${unitName} ในหัวข้อ ${formDef.short}`, 'warning');
    return;
  }
  STATE.summaryDraft[unitName][colKey || 'fileLink'] = matched.fileUrl;
  renderSummaryTable(formDef);
  updateSummaryChangedBadge();
  showToast(`ดึงลิงก์ไฟล์ "${matched.fileName}" ของ ${unitName} แล้ว`, 'success');
}

function pullAllLineLinksForCurrentForm() {
  const formDef = getActiveSummaryFormDef();
  if (!formDef) return;
  const linkCol = (formDef.columns || []).find(c => c.type === 'link');
  if (!linkCol) return;

  let cnt = 0;
  getTargetUnitsForFormJS(formDef.key).forEach(u => {
    const matched = (STATE.files || []).find(f =>
      f.status !== 'ไม่เกี่ยวข้อง' &&
      f.bureauName === u &&
      f.topicKey === formDef.key &&
      f.fileUrl
    );
    if (matched && STATE.summaryDraft[u]) {
      STATE.summaryDraft[u][linkCol.key] = matched.fileUrl;
      cnt++;
    }
  });

  if (cnt > 0) {
    renderSummaryTable(formDef);
    updateSummaryChangedBadge();
    showToast(`ดึงลิงก์ไฟล์ล่าสุดจาก LINE สำเร็จ ${cnt} หน่วย`, 'success');
  } else {
    showToast(`ยังไม่พบไฟล์ในคลัง LINE ที่ตรงกับ ${formDef.short}`, 'warning');
  }
}

function updateSummaryChangedBadge() {
  const badge = document.getElementById('summaryChangedBadge');
  const cnt = countChangedSummaryBureaus();
  if (badge) {
    if (cnt > 0) {
      badge.textContent = `⚡ แก้ไขยังไม่บันทึก ${cnt} หน่วย`;
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }
  if (window.CRSBureauDrilldown && typeof window.CRSBureauDrilldown.refresh === 'function') {
    // อัปเดต Sticky Save Bar ให้ซิงก์กับการแก้ไขตารางหลักด้วย
    clearTimeout(window._crsStickySyncT);
    window._crsStickySyncT = setTimeout(() => {
      if (STATE.activeTab === 'SUMMARY' && !window.CRSBureauDrilldown.getActiveFocusBureau(STATE.summaryFormKey)) {
        window.CRSBureauDrilldown.refresh();
      }
    }, 80);
  }
}

// ==========================================================================
// 7. การบันทึกข้อมูล (ปุ่มบันทึกด้านบนฉลาดตาม Layout แบบที่ 1) & ส่งออก CSV
// ==========================================================================
function saveSummaryBatch(onCompleteCb) {
  const formDef = getActiveSummaryFormDef();
  if (!formDef) {
    if (typeof onCompleteCb === 'function') onCompleteCb(false);
    return;
  }

  // โหมด Layout แบบที่ 1: หากกำลังเปิดแท็บเฉพาะ บช. หรือมีราย บก. แก้ไขค้างไว้ -> สั่งบันทึกราย บก. ทันที (ไม่บันทึกทับมั่ว)
  if (window.CRSBureauDrilldown && window.CRSBureauDrilldown.isEditableDivForm(formDef.key)) {
    const activeFocus = window.CRSBureauDrilldown.getActiveFocusBureau(formDef.key);
    const hasDivDirty = window.CRSBureauDrilldown.hasUnsavedDivisionChanges(formDef.key);
    if (activeFocus || hasDivDirty) {
      window.CRSBureauDrilldown.saveAllDirtyDivisions(formDef.key, (ok) => {
        if (typeof onCompleteCb === 'function') onCompleteCb(Boolean(ok));
      });
      return;
    }
  }

  // หากเป็นฟอร์มเฉพาะทาง/โครงการฯ ให้แจ้งเตือนหรือไปที่ตารางกรอกรายละเอียด
  if (isDetailOnlyFormDef(formDef)) {
    const extraPanel = document.getElementById('summaryExtraPanel');
    if (extraPanel && extraPanel.scrollIntoView) {
      extraPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    showToast('กรุณากดปุ่มบันทึกในตารางกรอกรายละเอียดด้านล่าง', 'info');
    if (typeof onCompleteCb === 'function') onCompleteCb(false);
    return;
  }

  const storageKey = getActiveSummaryStorageKey(formDef);
  const targets = getTargetUnitsForFormJS(formDef.key);
  const reportPeriod = getElVal('summaryReportPeriod', '').trim();

  const rowsPayload = targets.map(uName => {
    const clean = buildCleanUnitRecord(formDef, (STATE.summaryDraft && STATE.summaryDraft[uName]) ? STATE.summaryDraft[uName] : {});
    return {
      bureauName: uName,
      data: clean
    };
  });

  const btn = document.getElementById('summarySaveBtn');
  const origBtnTxt = btn ? btn.textContent : '💾 บันทึกทับยอด';
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ กำลังบันทึก...';
  }

  const finishSave = (res) => {
    if (btn) {
      btn.disabled = false;
      btn.textContent = origBtnTxt;
    }
    if (!STATE.bureauSummaries) STATE.bureauSummaries = {};
    if (res && res.bureauSummariesForForm) {
      STATE.bureauSummaries[storageKey] = res.bureauSummariesForForm;
    } else {
      const nextMap = {};
      const ts = (res && res.timestamp) ? res.timestamp : new Date().toLocaleString('th-TH');
      rowsPayload.forEach(item => {
        nextMap[item.bureauName] = {
          data: item.data,
          updatedAt: ts,
          reportPeriod: reportPeriod
        };
      });
      STATE.bureauSummaries[storageKey] = nextMap;
    }

    initSummaryDraft();
    renderSummaryView();
    if (typeof renderHomeView === 'function' && STATE.activeTab === 'HOME') renderHomeView();
    showToast((res && res.message) ? res.message : `บันทึกยอด ${formDef.short} เรียบร้อยแล้ว`, 'success');
    if (typeof onCompleteCb === 'function') onCompleteCb(true);
  };

  if (IS_GAS) {
    google.script.run
      .withSuccessHandler(res => {
        if (res && res.success) {
          finishSave(res);
        } else {
          if (btn) { btn.disabled = false; btn.textContent = origBtnTxt; }
          showToast('บันทึกไม่สำเร็จ: ' + (res && res.message ? res.message : ''), 'error');
          if (typeof onCompleteCb === 'function') onCompleteCb(false);
        }
      })
      .withFailureHandler(err => {
        if (btn) { btn.disabled = false; btn.textContent = origBtnTxt; }
        showToast('เกิดข้อผิดพลาดในการบันทึก: ' + (err && err.message ? err.message : String(err)), 'error');
        if (typeof onCompleteCb === 'function') onCompleteCb(false);
      })
      .saveBureauSummariesBatch({
        formKey: storageKey,
        baseFormKey: formDef.key,
        periodKey: (formDef.periodMode === 'SEMI_ANNUAL') ? (STATE.summarySemiPeriod === '12M' ? '12M' : '6M') : '',
        formTitle: formDef.title || formDef.short,
        reportPeriod: reportPeriod,
        rows: rowsPayload,
        columns: formDef.columns || []
      });
  } else {
    setTimeout(() => {
      finishSave({
        success: true,
        timestamp: 'โหมดทดสอบ',
        message: `บันทึกยอด ${formDef.short} (${targets.length} หน่วย) เรียบร้อยแล้ว (โหมดทดสอบ)`
      });
    }, 180);
  }
}

/**
 * ส่งออกไฟล์ CSV (UTF-8 BOM) — ฉลาดตาม Layout แบบที่ 1:
 *   - หากกำลังเจาะดูเฉพาะ บช. (เช่น บช.น.) -> ส่งออกเฉพาะ บก.น.1–9 ของ บช.น. ทันที
 *   - หากกำลังดูภาพรวม -> ส่งออกตารางภาพรวมทุกหน่วย
 */
function exportSummaryCSV() {
  closeSummaryMoreMenu();
  const formDef = getActiveSummaryFormDef();
  if (!formDef) return;

  // โหมดเจาะเฉพาะ บช. ในแบบที่ 1 -> ส่งออกเฉพาะ บก.น.1–9 / ภ.จว. ของ บช. นั้น
  if (window.CRSBureauDrilldown && typeof window.CRSBureauDrilldown.exportFocusedBureauCSV === 'function') {
    if (window.CRSBureauDrilldown.exportFocusedBureauCSV()) {
      return;
    }
  }

  const targets = getTargetUnitsForFormJS(formDef.key);
  const cols = formDef.columns || [];
  const reportPeriod = getElVal('summaryReportPeriod', '').trim() || '-';
  const csvCell = (v) => '"' + String(v != null ? v : '').replace(/"/g, '""') + '"';

  const headers = ['ลำดับ', 'บช./ภ./หน่วย', 'รอบรายงาน', ...cols.map(c => c.group ? `${c.group} - ${c.label}` : c.label), 'สถานะ'];
  const lines = [headers.map(csvCell).join(',')];

  targets.forEach((uName, idx) => {
    const d = (STATE.summaryDraft && STATE.summaryDraft[uName]) ? STATE.summaryDraft[uName] : {};
    const isNA = Boolean(d._isNA);
    const isZero = Boolean(d._zeroReport);
    const hasData = hasBureauMeaningfulData(uName, formDef);
    const statusTxt = isNA ? 'N/A' : (isZero ? 'ไม่มีเหตุ (0)' : (hasData ? 'รายงานแล้ว' : 'ยังไม่ส่ง'));

    const vals = cols.map(c => {
      if (isNA) return isNumericSummaryCol(c.type) ? 0 : csvCell('N/A');
      if (isNumericSummaryCol(c.type)) {
        if (isDetailOnlyFormDef(formDef) && c.key === formDef.primaryMetricKey) {
          return getSummaryPrimaryValueForBureau(uName, formDef);
        }
        return computeSummaryColumnValue(d, c);
      }
      return csvCell(d[c.key] || '');
    });

    lines.push([idx + 1, csvCell(uName), csvCell(reportPeriod), ...vals, csvCell(statusTxt)].join(','));
  });

  // แถวรวมท้ายตาราง
  const totVals = cols.map(c => {
    if (!isNumericSummaryCol(c.type)) return '';
    if (isDetailOnlyFormDef(formDef) && c.key === formDef.primaryMetricKey) {
      return targets.reduce((s, u) => s + getSummaryPrimaryValueForBureau(u, formDef), 0);
    }
    return getSummaryColumnTotal(c.key);
  });
  lines.push(['', csvCell(`รวมทั้งสิ้น (${targets.length} หน่วย)`), '', ...totVals, ''].join(','));

  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `สรุป_${formDef.key}_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast(`ส่งออกไฟล์ CSV ของ ${formDef.short} เรียบร้อยแล้ว`, 'success');
}

// ==========================================================================
// 8. แดชบอร์ดกราฟ, เมนูเครื่องมือเพิ่มเติม, ค้นหาฟอร์มด่วน และประวัติค่าเดิม
// ==========================================================================
function renderSummaryDashboardSection() {
  const sec = document.getElementById('summaryDashboardSection');
  const toggleBtn = document.getElementById('toggleDashboardBtn');
  const visible = (STATE.summaryDashboardVisible !== false);

  if (sec) sec.classList.toggle('hidden', !visible);
  if (toggleBtn) toggleBtn.textContent = visible ? '📊 ซ่อนกราฟ/การ์ดสรุป' : '📊 แสดงกราฟ/การ์ดสรุป';

  if (!visible) return;
  if (typeof renderSummaryKpiCards === 'function') renderSummaryKpiCards();
  if (typeof renderSummaryCharts === 'function') renderSummaryCharts();
}

function scheduleSummaryDashboardUpdate() {
  clearTimeout(SUMMARY_ENGINE_STATE.dashboardDebounceTimer);
  SUMMARY_ENGINE_STATE.dashboardDebounceTimer = setTimeout(() => {
    if (STATE && STATE.activeTab === 'SUMMARY') {
      renderSummaryDashboardSection();
    }
  }, 110);
}

function toggleSummaryDashboard() {
  STATE.summaryDashboardVisible = (STATE.summaryDashboardVisible === false);
  closeSummaryMoreMenu();
  renderSummaryDashboardSection();
}

function toggleSummaryMoreMenu() {
  const dd = document.getElementById('summaryMoreMenuDropdown');
  const btn = document.getElementById('summaryMoreMenuBtn');
  if (!dd) return;
  const willOpen = dd.classList.contains('hidden');
  dd.classList.toggle('hidden', !willOpen);
  if (btn) btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
}

function closeSummaryMoreMenu() {
  const dd = document.getElementById('summaryMoreMenuDropdown');
  const btn = document.getElementById('summaryMoreMenuBtn');
  if (dd) dd.classList.add('hidden');
  if (btn) btn.setAttribute('aria-expanded', 'false');
}

function bindSummaryMoreMenuOutsideClick() {
  if (SUMMARY_ENGINE_STATE.moreMenuBound) return;
  SUMMARY_ENGINE_STATE.moreMenuBound = true;
  document.addEventListener('click', (e) => {
    const wrap = document.getElementById('summaryMoreMenuWrap');
    if (wrap && !wrap.contains(e.target)) closeSummaryMoreMenu();
    const qjInp = document.getElementById('summaryQuickJumpInput');
    const qjDd = document.getElementById('summaryQuickJumpDropdown');
    if (qjDd && qjInp && !qjInp.contains(e.target) && !qjDd.contains(e.target)) {
      qjDd.classList.add('hidden');
    }
  });
}

function onSummaryQuickJumpInput(rawQuery) {
  const dd = document.getElementById('summaryQuickJumpDropdown');
  if (!dd) return;
  const q = (typeof normalizeThaiDigitsJS === 'function' ? normalizeThaiDigitsJS(String(rawQuery || '').trim()) : String(rawQuery || '').trim()).toLowerCase();
  const allKeys = (typeof ORDERED_ALL_FORM_KEYS !== 'undefined' && Array.isArray(ORDERED_ALL_FORM_KEYS))
    ? ORDERED_ALL_FORM_KEYS
    : Object.keys(STATE.formSchemas || {});

  const matches = allKeys.map(fk => getFormSchemaByKey(fk)).filter(sc => {
    if (!sc) return false;
    if (!q) return true;
    const hay = [sc.key, sc.docNo, sc.short, sc.title].join(' ').toLowerCase();
    return hay.includes(q);
  }).slice(0, 12);

  SUMMARY_ENGINE_STATE.quickJumpMatches = matches;
  SUMMARY_ENGINE_STATE.quickJumpActiveIdx = 0;

  if (!matches.length) {
    dd.innerHTML = '<div class="p-3 text-center text-xs text-slate-400">ไม่พบแบบฟอร์มที่ตรงกัน</div>';
    dd.classList.remove('hidden');
    return;
  }

  dd.innerHTML = matches.map((sc, idx) => `
    <button type="button" onclick="selectSummaryQuickJump('${escapeJs(sc.key)}')"
      class="w-full text-left px-3 py-2 hover:bg-blue-50 transition flex items-center justify-between gap-2 text-xs ${idx === 0 ? 'bg-blue-50/40' : ''}">
      <div class="min-w-0">
        <div class="font-bold text-navy-900 truncate">${escapeHtml(sc.short)}</div>
        <div class="text-[10px] text-slate-500 truncate">${escapeHtml(sc.docNo || sc.key)}</div>
      </div>
      <span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold shrink-0">${sc.group === 'WEEKLY' ? 'งานประจำ' : 'โครงการฯ'}</span>
    </button>`).join('');
  dd.classList.remove('hidden');
}

function onSummaryQuickJumpKeyDown(evt) {
  if (!evt) return;
  const dd = document.getElementById('summaryQuickJumpDropdown');
  if (evt.key === 'Escape') {
    if (dd) dd.classList.add('hidden');
    return;
  }
  if (evt.key === 'Enter' && SUMMARY_ENGINE_STATE.quickJumpMatches.length > 0) {
    evt.preventDefault();
    const picked = SUMMARY_ENGINE_STATE.quickJumpMatches[0];
    if (picked) selectSummaryQuickJump(picked.key);
  }
}

function selectSummaryQuickJump(formKey) {
  const inp = document.getElementById('summaryQuickJumpInput');
  const dd = document.getElementById('summaryQuickJumpDropdown');
  if (inp) inp.value = '';
  if (dd) dd.classList.add('hidden');
  switchSummaryForm(formKey);
}

// ==========================================================================
// 9. หน้าต่างดูประวัติการอัปเดตตัวเลขย้อนหลัง (Revision History Modal)
// ==========================================================================
function openRevisionModal() {
  closeSummaryMoreMenu();
  const modal = document.getElementById('revisionModal');
  const body = document.getElementById('revisionModalBody');
  const formDef = getActiveSummaryFormDef();
  if (!modal || !body || !formDef) return;

  const storageKey = getActiveSummaryStorageKey(formDef);
  setElText('revisionModalSub', `แบบฟอร์ม: ${formDef.short} (${storageKey})`);
  body.innerHTML = '<div class="p-6 text-center text-xs text-slate-500 font-semibold">⏳ กำลังโหลดประวัติค่าเดิมจาก Google Sheets...</div>';

  modal.classList.remove('hidden');
  modal.classList.add('flex');

  const renderRows = (list) => {
    if (!Array.isArray(list) || !list.length) {
      body.innerHTML = '<div class="p-8 text-center text-xs text-slate-400 bg-white rounded-xl border border-slate-200">ยังไม่มีประวัติการบันทึกทับในแบบฟอร์มนี้</div>';
      return;
    }
    body.innerHTML = list.map(it => `
      <div class="bg-white rounded-xl border border-slate-200 p-3 space-y-1.5 text-xs shadow-2xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-1.5">
            <span class="px-2 py-0.5 rounded-md bg-navy-900 text-amber-300 font-bold text-[11px]">${escapeHtml(it.bureauName || '-')}</span>
            <span class="font-bold text-slate-700">${escapeHtml(it.actionType || 'อัปเดตข้อมูล')}</span>
          </div>
          <span class="text-[11px] text-slate-400">${escapeHtml(it.timestamp || '-')}</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          <div class="p-2 rounded-lg bg-slate-50 border border-slate-200">
            <p class="text-[10px] font-bold text-slate-500">ค่าเดิม (ก่อนทับ):</p>
            <p class="text-[11px] text-slate-700 mt-0.5 break-words">${escapeHtml(it.oldSummary || '-')}</p>
          </div>
          <div class="p-2 rounded-lg bg-emerald-50/70 border border-emerald-200">
            <p class="text-[10px] font-bold text-emerald-700">ค่าใหม่ (หลังบันทึก):</p>
            <p class="text-[11px] text-emerald-900 font-semibold mt-0.5 break-words">${escapeHtml(it.newSummary || '-')}</p>
          </div>
        </div>
      </div>`).join('');
  };

  if (IS_GAS) {
    google.script.run
      .withSuccessHandler(res => {
        if (res && res.success) renderRows(res.history || res.revisions || []);
        else body.innerHTML = `<div class="p-6 text-center text-xs text-rose-600">โหลดประวัติไม่สำเร็จ: ${escapeHtml((res && res.message) || '')}</div>`;
      })
      .withFailureHandler(err => {
        body.innerHTML = `<div class="p-6 text-center text-xs text-rose-600">เกิดข้อผิดพลาด: ${escapeHtml(err && err.message ? err.message : String(err))}</div>`;
      })
      .getRevisionHistory(storageKey);
  } else {
    setTimeout(() => {
      renderRows([{
        timestamp: 'โหมดทดสอบ Preview',
        bureauName: 'บช.น.',
        actionType: 'รวมยอดจากราย บก./ภ.จว.',
        oldSummary: '(ไม่มีข้อมูลเดิม)',
        newSummary: 'บันทึกทดสอบผ่าน Layout แบบที่ 1'
      }]);
    }, 150);
  }
}

function closeRevisionModal() {
  const modal = document.getElementById('revisionModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}
