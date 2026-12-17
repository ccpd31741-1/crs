/**
   * ==========================================================================
   * ระบบรวบรวมไฟล์และติดตามการรายงาน ชมส. ปีงบประมาณ พ.ศ. 2570
   * ไฟล์ฝั่งหน้าเว็บที่ 5: JS_04_Summary_Engine.html
   * เรียกใช้ต่อจาก JS_03_Files_Upload.html ผ่าน <?!= include('JS_04_Summary_Engine'); ?>
   * หน้าที่:
   *   1. จัดการลำดับและหมวดหมู่ครบทั้ง 27 แบบฟอร์ม (4 หมวด + ปักหมุด ⭐ + ค้นหาฟอร์มด่วน Quick Jump)
   *   2. สลับรอบ 6 เดือน / 12 เดือน สำหรับเอกสารโครงการฯ โดยไม่เขียนทับกัน และรองรับหน่วยเป้าหมายเฉพาะฟอร์ม
   *   3. คำนวณช่องอัตโนมัติ (sumOf / diffOf), รองรับทศนิยม (decimal), สถานะไม่มีเหตุ (0) และ N/A
   *   4. ระบบตรวจจับข้อมูลที่ยังไม่บันทึก (Unsaved Guard) แจ้งเตือนเฉพาะเมื่อผู้ใช้ลงมือแก้ไขจริงเท่านั้น
   *   5. วาดตารางสรุประดับหน่วย (หัวตาราง 2 ชั้น), กด Enter/↑↓ เลื่อนแถวเหมือน Excel, วาง Ctrl+V, ดึงลิงก์ LINE
   *   6. บันทึกทับยอด (saveSummaryBatch) และส่งออกไฟล์ CSV (exportSummaryCSV) เชื่อมกับ JS_Project_Forms.html
   * ==========================================================================
   */

  // ตัวหน่วงเวลาสำหรับอัปเดตกราฟตอนผู้ใช้กำลังพิมพ์ตัวเลขเร็วๆ
  let summaryChartDebounceTimer = null;

  // ==========================================================================
  // 1. ตัวช่วยดึง Schema, ลำดับแบบฟอร์ม, ตรวจประเภทฟอร์ม และการคำนวณยอด
  // ==========================================================================

  /**
   * คืนรายการรหัสแบบฟอร์มทั้งหมดตามลำดับมาตรฐาน 27 เรื่อง (+ ฟอร์มใหม่ในอนาคตถ้ามี)
   */
  function getOrderedSummaryFormKeys() {
    const fallbackSchemas = (typeof DEFAULT_FORM_SCHEMAS !== 'undefined') ? DEFAULT_FORM_SCHEMAS : {};
    const schemas = (typeof STATE !== 'undefined' && STATE.formSchemas) ? STATE.formSchemas : fallbackSchemas;
    const baseKeys = (typeof ORDERED_ALL_FORM_KEYS !== 'undefined') ? ORDERED_ALL_FORM_KEYS : Object.keys(fallbackSchemas);
    const ordered = baseKeys.filter(k => k !== 'OTHER' && schemas[k]);
    const dynamicNew = Object.keys(schemas).filter(k => !baseKeys.includes(k));
    const result = ordered.concat(dynamicNew);
    if (schemas.OTHER) result.push('OTHER');
    return result.length ? result : baseKeys.slice();
  }

  /**
   * ดึงโครงสร้าง Schema ของแบบฟอร์มที่กำลังเปิดดูอยู่ในหน้า 5
   */
  function getActiveSummaryFormDef() {
    const key = (typeof STATE !== 'undefined' && STATE.summaryFormKey) ? STATE.summaryFormKey : 'FORM_1_1';
    return getFormSchemaByKey(key) || {
      key: 'FORM_1_1',
      docNo: 'แบบฟอร์ม 1.1',
      group: 'WEEKLY',
      periodMode: 'WEEKLY',
      targetScope: 'BUREAUS_10',
      detailMode: 'BUREAU_SUMMARY',
      short: '1.1',
      title: '',
      unit: '',
      columns: []
    };
  }

  /**
   * ตรวจว่าแบบฟอร์มนี้ใช้เครื่องยนต์กรอกรายละเอียดโครงการกลาง (JS_Project_Forms.html) หรือไม่
   */
  function isProjectDetailFormDef(formDef) {
    if (!formDef) return false;
    return ['TABLE_LIST', 'DUAL_TABLE', 'FIXED_ROWS', 'FIXED_DOC10'].includes(formDef.detailMode);
  }

  /**
   * ตรวจว่าแบบฟอร์มนี้เป็นแบบฟอร์มรายละเอียดชุดเดิม (1.2, เอกสาร 1-1, เอกสาร 1-2) หรือไม่
   */
  function isLegacyInlineFormDef(formDef) {
    if (!formDef) return false;
    return formDef.key === 'FORM_1_2' || formDef.key === 'FORM_TAMBON' || formDef.key === 'FORM_WORKGROUP';
  }

  /**
   * คืนคีย์จัดเก็บใน STATE.bureauSummaries (หากเป็นแบบฟอร์มรอบ 6/12 เดือน จะต่อท้าย __6M หรือ __12M)
   */
  function getActiveSummaryStorageKey(formDefOpt) {
    const formDef = formDefOpt || getActiveSummaryFormDef();
    return getStorageFormKey(formDef.key, STATE.summarySemiPeriod);
  }

  /**
   * ตรวจสอบว่าคอลัมน์เป็นชนิดตัวเลขหรือไม่ (รวม decimal, manual_total และ computed)
   */
  function isNumericSummaryCol(colType) {
    return colType === 'number' || colType === 'decimal' || colType === 'computed' || colType === 'manual_total';
  }

  /**
   * แปลงค่าตัวเลขอย่างปลอดภัย (ตัดเครื่องหมายลูกน้ำออกก่อนแปลง เพื่อเทียบค่าเดิมได้แม่นยำ)
   */
  function parseCleanSummaryNum(val) {
    const n = Number(String(val != null ? val : '0').replace(/,/g, '').trim());
    return isNaN(n) ? 0 : n;
  }

  function formatSummaryNum(val, colType) {
    const num = Number(val || 0) || 0;
    if (colType === 'decimal') {
      return num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    return num.toLocaleString();
  }

  /**
   * คำนวณค่าคอลัมน์อัตโนมัติ (รองรับทั้งผลต่าง diffOf เช่น ใหม่ - เดิม และผลรวม sumOf)
   */
  function computeSummaryColumnValue(dataObj, colDef) {
    const d = dataObj || {};
    if (!colDef) return 0;
    if (colDef.type === 'computed') {
      if (Array.isArray(colDef.diffOf) && colDef.diffOf.length >= 2) {
        const valA = parseCleanSummaryNum(d[colDef.diffOf[0]]);
        const valB = parseCleanSummaryNum(d[colDef.diffOf[1]]);
        return valA - valB;
      }
      if (Array.isArray(colDef.sumOf)) {
        return sumKeys(d, colDef.sumOf);
      }
    }
    return parseCleanSummaryNum(d[colDef.key]);
  }

  function formatComputedCellHtml(val, colDef) {
    const num = Number(val || 0) || 0;
    if (colDef && Array.isArray(colDef.diffOf)) {
      const sign = num > 0 ? '+' : '';
      const colorCls = num > 0 ? 'text-emerald-700' : (num < 0 ? 'text-rose-700' : 'text-slate-500');
      return '<span class="' + colorCls + '">' + sign + num.toLocaleString() + '</span>';
    }
    return '<span class="text-navy-900">' + num.toLocaleString() + '</span>';
  }

  /**
   * รวมค่าตัวเลขทุกหน่วยงานเป้าหมายของแบบฟอร์มที่กำลังเปิดอยู่
   */
  function getSummaryColumnTotal(colKey) {
    const formDef = getActiveSummaryFormDef();
    const targetUnits = getTargetUnitsForFormJS(formDef.key);
    const colDef = (formDef.columns || []).find(c => c.key === colKey);
    return targetUnits.reduce((sum, uName) => {
      const d = (STATE.summaryDraft && STATE.summaryDraft[uName]) ? STATE.summaryDraft[uName] : {};
      if (d._isNA) return sum;
      if (colDef && colDef.type === 'computed') {
        return sum + computeSummaryColumnValue(d, colDef);
      }
      return sum + parseCleanSummaryNum(d[colKey]);
    }, 0);
  }

  /**
   * ดึงตัวเลขตัวชี้วัดหลัก (Primary Metric) ของแต่ละหน่วยงาน เพื่อใช้สร้าง KPI และกราฟ
   */
  function getSummaryPrimaryValueForBureau(unitName, formDef) {
    if (formDef && formDef.key === 'FORM_1_2' && typeof getLiveForm12ActiveRows === 'function') {
      return getLiveForm12ActiveRows(unitName).length;
    }
    if (formDef && formDef.key === 'FORM_TAMBON' && typeof getLiveTambonActiveRows === 'function') {
      return getLiveTambonActiveRows(unitName).length;
    }
    if (formDef && formDef.key === 'FORM_WORKGROUP' && typeof getLiveWorkgroupActiveRows === 'function') {
      return getLiveWorkgroupActiveRows(unitName).length;
    }

    const d = (typeof STATE !== 'undefined' && STATE.summaryDraft && STATE.summaryDraft[unitName])
      ? STATE.summaryDraft[unitName]
      : {};
    if (d._isNA) return 0;

    const metricKey = formDef.primaryMetricKey || 'total';
    const metricCol = (formDef.columns || []).find(c => c.key === metricKey);
    if (metricCol && metricCol.type === 'computed') {
      return computeSummaryColumnValue(d, metricCol);
    }
    if (d[metricKey] !== undefined && d[metricKey] !== '') {
      return parseCleanSummaryNum(d[metricKey]);
    }
    const firstNumCol = (formDef.columns || []).find(c => isNumericSummaryCol(c.type));
    if (firstNumCol && firstNumCol.type === 'computed') {
      return computeSummaryColumnValue(d, firstNumCol);
    }
    return firstNumCol ? parseCleanSummaryNum(d[firstNumCol.key]) : 0;
  }

  /**
   * ตรวจว่าหน่วยงานนี้มีการรายงานข้อมูลแล้วหรือไม่ (นับรวม Zero Report และ N/A)
   */
  function hasBureauMeaningfulData(unitName, formDef) {
    if (formDef && formDef.key === 'FORM_1_2' && typeof getLiveForm12ActiveRows === 'function') {
      return getLiveForm12ActiveRows(unitName).length > 0;
    }
    if (formDef && formDef.key === 'FORM_TAMBON' && typeof getLiveTambonActiveRows === 'function') {
      return getLiveTambonActiveRows(unitName).length > 0;
    }
    if (formDef && formDef.key === 'FORM_WORKGROUP' && typeof getLiveWorkgroupActiveRows === 'function') {
      return getLiveWorkgroupActiveRows(unitName).length > 0;
    }
    const d = (typeof STATE !== 'undefined' && STATE.summaryDraft && STATE.summaryDraft[unitName])
      ? STATE.summaryDraft[unitName]
      : {};
    if (Boolean(d._zeroReport) || Boolean(d._isNA)) return true;
    return (formDef.columns || []).some(c => {
      const val = (c.type === 'computed') ? computeSummaryColumnValue(d, c) : d[c.key];
      if (isNumericSummaryCol(c.type)) return parseCleanSummaryNum(val) !== 0;
      return String(val != null ? val : '').trim() !== '';
    });
  }

  function countZeroReportBureaus() {
    const formDef = getActiveSummaryFormDef();
    const targetUnits = getTargetUnitsForFormJS(formDef.key);
    return targetUnits.filter(u => Boolean((STATE.summaryDraft && STATE.summaryDraft[u]) ? STATE.summaryDraft[u]._zeroReport : false)).length;
  }

  function countNABureaus() {
    const formDef = getActiveSummaryFormDef();
    const targetUnits = getTargetUnitsForFormJS(formDef.key);
    return targetUnits.filter(u => Boolean((STATE.summaryDraft && STATE.summaryDraft[u]) ? STATE.summaryDraft[u]._isNA : false)).length;
  }

  // ==========================================================================
  // 2. ระบบหมวดหมู่ 4 กลุ่ม + ปักหมุด ⭐ + ค้นหาฟอร์มด่วน (Quick Jump) + รอบ 6/12 ด.
  // ==========================================================================

  function getFormsInSummaryGroup(groupKey) {
    const allKeys = getOrderedSummaryFormKeys();
    if (groupKey === 'PINNED') {
      return allKeys.filter(k => isFormPinned(k));
    }
    return allKeys.filter(k => {
      const def = getFormSchemaByKey(k);
      return def && (def.group || 'OTHER') === groupKey;
    });
  }

  function renderSummaryGroupTabs() {
    const box = document.getElementById('summaryGroupTabs');
    if (!box) return;

    const pinnedCount = getFormsInSummaryGroup('PINNED').length;
    const groups = [
      { key: 'PINNED', label: `⭐ ปักหมุด (${pinnedCount})` },
      { key: 'WEEKLY', label: `✅ งานประจำ (${getFormsInSummaryGroup('WEEKLY').length})` },
      { key: 'PROJECT_SETUP', label: `🗂️ ตั้งต้น/อบรม (${getFormsInSummaryGroup('PROJECT_SETUP').length})` },
      { key: 'PROJECT_REPORT', label: `📅 รอบ 6/12 เดือน (${getFormsInSummaryGroup('PROJECT_REPORT').length})` },
      { key: 'OTHER', label: '📎 อื่นๆ / MOU' }
    ];

    const curGroup = STATE.summaryGroupKey || 'WEEKLY';

    box.innerHTML = groups.map(g => {
      const active = (g.key === curGroup);
      const isPinTab = (g.key === 'PINNED');
      const cls = active
        ? (isPinTab ? 'bg-amber-400 text-navy-900 border-amber-500 shadow-xs' : 'bg-navy-900 text-white border-navy-900 shadow-xs')
        : (isPinTab ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300' : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200');
      return `<button type="button" onclick="switchSummaryGroup('${escapeJs(g.key)}')" class="px-3 py-1.5 rounded-xl text-xs font-bold border transition ${cls}">${escapeHtml(g.label)}</button>`;
    }).join('');
  }

  function switchSummaryGroup(groupKey) {
    const targetForms = getFormsInSummaryGroup(groupKey);
    if (groupKey === 'PINNED' && targetForms.length === 0) {
      STATE.summaryGroupKey = 'PINNED';
      renderSummaryGroupTabs();
      setElHtml(
        'summaryFormTabs',
        '<span class="text-xs text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl">ยังไม่ได้ปักหมุดแบบฟอร์ม คลิกปุ่ม <b>☆ ปักหมุดฟอร์มนี้</b> ด้านบนเพื่อเพิ่มแบบฟอร์มที่ใช้บ่อยได้เลย</span>'
      );
      return;
    }

    const doSwitchGroup = () => {
      STATE.summaryGroupKey = groupKey;
      if (targetForms.length > 0 && !targetForms.includes(STATE.summaryFormKey)) {
        STATE.summaryFormKey = targetForms[0];
        initSummaryDraft();
      }
      renderSummaryView();
    };

    if (targetForms.length > 0 && !targetForms.includes(STATE.summaryFormKey) && typeof guardUnsavedChanges === 'function') {
      const curDef = getActiveSummaryFormDef();
      guardUnsavedChanges(
        doSwitchGroup,
        `คุณมีการแก้ไขข้อมูลใน "${curDef.short}" ที่ยังไม่ได้กดบันทึก ต้องการบันทึกก่อนเปลี่ยนหมวดหรือไม่?`
      );
    } else {
      doSwitchGroup();
    }
  }

  function togglePinCurrentSummaryForm() {
    if (!STATE.summaryFormKey) return;
    togglePinForm(STATE.summaryFormKey);
  }

  function updateSummaryPinButtonUI() {
    const btn = document.getElementById('summaryPinCurrentBtn');
    if (!btn) return;
    const pinned = isFormPinned(STATE.summaryFormKey);
    btn.textContent = pinned ? '★ ปักหมุดแล้ว (คลิกเพื่อถอด)' : '☆ ปักหมุดฟอร์มนี้';
    btn.className = pinned
      ? 'no-print px-2.5 py-1 rounded-xl text-xs font-bold bg-amber-400 hover:bg-amber-300 text-navy-900 border border-amber-500 shadow-xs transition'
      : 'no-print px-2.5 py-1 rounded-xl text-xs font-bold bg-white hover:bg-amber-50 text-amber-700 border border-amber-300 shadow-xs transition';
  }

  /**
   * ค้นหาแบบฟอร์มด่วน (Quick Jump) ในหน้า 5
   */
  function getQuickJumpMatches(queryStr) {
    const q = normalizeThaiDigitsJS(String(queryStr || '').trim()).toLowerCase();
    const keys = getOrderedSummaryFormKeys();
    if (!q) return keys.slice(0, 12);

    return keys.filter(k => {
      const def = getFormSchemaByKey(k);
      const tObj = getTopicObjByKey(k);
      const clue = (typeof FORM_REFERENCE_CLUES !== 'undefined' && FORM_REFERENCE_CLUES[k]) ? FORM_REFERENCE_CLUES[k] : {};
      const hay = normalizeThaiDigitsJS([
        k,
        def ? def.docNo : '',
        def ? def.short : '',
        def ? def.title : '',
        tObj ? tObj.label : '',
        clue.hint || '',
        Array.isArray(clue.keywords) ? clue.keywords.join(' ') : ''
      ].join(' ')).toLowerCase();
      return hay.includes(q);
    });
  }

  function onSummaryQuickJumpInput(val) {
    const dd = document.getElementById('summaryQuickJumpDropdown');
    if (!dd) return;
    const q = String(val || '').trim();
    if (!q) {
      dd.classList.add('hidden');
      dd.innerHTML = '';
      return;
    }

    const matches = getQuickJumpMatches(q);
    if (!matches.length) {
      dd.innerHTML = '<div class="p-3 text-center text-xs text-slate-400">ไม่พบแบบฟอร์มที่ตรงกับคำค้นหา</div>';
      dd.classList.remove('hidden');
      return;
    }

    const gLabel = { WEEKLY: 'งานประจำ', PROJECT_SETUP: 'ตั้งต้น/อบรม', PROJECT_REPORT: 'รอบ 6/12 ด.', OTHER: 'อื่นๆ' };
    dd.innerHTML = matches.slice(0, 14).map(k => {
      const def = getFormSchemaByKey(k);
      if (!def) return '';
      const star = isFormPinned(k) ? '<span class="text-amber-500 mr-1">★</span>' : '';
      return `
        <button type="button" onclick="selectSummaryFromQuickJump('${escapeJs(k)}')"
          class="w-full text-left px-3 py-2 hover:bg-blue-50 transition flex items-start justify-between gap-2 text-xs">
          <div class="min-w-0">
            <div class="font-bold text-navy-900 truncate">${star}${escapeHtml(def.short)}</div>
            <div class="text-[10px] text-slate-500 truncate">${escapeHtml(def.title)}</div>
          </div>
          <span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold shrink-0">
            ${escapeHtml(gLabel[def.group] || '')}
          </span>
        </button>
      `;
    }).join('');
    dd.classList.remove('hidden');
  }

  function onSummaryQuickJumpKeyDown(evt) {
    if (!evt) return;
    const dd = document.getElementById('summaryQuickJumpDropdown');
    if (evt.key === 'Escape') {
      if (dd) dd.classList.add('hidden');
      return;
    }
    if (evt.key === 'Enter') {
      evt.preventDefault();
      const q = getElVal('summaryQuickJumpInput', '').trim();
      if (!q) return;
      const matches = getQuickJumpMatches(q);
      if (matches.length > 0) {
        selectSummaryFromQuickJump(matches[0]);
      }
    }
  }

  function selectSummaryFromQuickJump(formKey) {
    const dd = document.getElementById('summaryQuickJumpDropdown');
    if (dd) dd.classList.add('hidden');
    setElVal('summaryQuickJumpInput', '');

    const def = getFormSchemaByKey(formKey);
    if (!def) return;
    STATE.summaryGroupKey = def.group || 'WEEKLY';
    switchSummaryForm(formKey);
  }

  // ปิด Quick Jump Dropdown เมื่อคลิกพื้นที่อื่นบนหน้าจอ
  document.addEventListener('click', (e) => {
    const inp = document.getElementById('summaryQuickJumpInput');
    const dd = document.getElementById('summaryQuickJumpDropdown');
    if (!dd || dd.classList.contains('hidden')) return;
    if (inp && (inp.contains(e.target) || dd.contains(e.target))) return;
    dd.classList.add('hidden');
  });

  /**
   * สลับรอบ 6 เดือน / รอบ 12 เดือน สำหรับเอกสารโครงการฯ (9 แบบฟอร์ม)
   */
  function switchSummarySemiAnnualPeriod(periodKey) {
    const pk = (String(periodKey || '').toUpperCase() === '12M') ? '12M' : '6M';
    if (STATE.summarySemiPeriod === pk) return;

    const doSwitchPeriod = () => {
      STATE.summarySemiPeriod = pk;
      setElVal('summaryReportPeriod', getPeriodLabelThaiJS(pk));
      initSummaryDraft();
      renderSummaryView();
    };

    if (typeof guardUnsavedChanges === 'function') {
      guardUnsavedChanges(
        doSwitchPeriod,
        `คุณมีการแก้ไขข้อมูลในรอบ ${STATE.summarySemiPeriod === '12M' ? '12 เดือน' : '6 เดือน'} ที่ยังไม่ได้บันทึก ต้องการบันทึกก่อนสลับรอบหรือไม่?`
      );
    } else {
      doSwitchPeriod();
    }
  }

  // ==========================================================================
  // 3. ระบบตรวจจับข้อมูลที่ยังไม่บันทึก (Unsaved Guard), สลับแบบฟอร์ม และ Draft
  // ==========================================================================

  /**
   * ทำเครื่องหมายว่าผู้ใช้ได้ลงมือแก้ไขข้อมูลในตารางสรุปหลักแล้ว
   */
  function markSummaryDraftDirty() {
    STATE.summaryDraftDirty = true;
  }

  function isBureauRowDirty(unitName, formDef) {
    const storageKey = getActiveSummaryStorageKey(formDef);
    // หากผู้ใช้ยังไม่เคยพิมพ์แก้ไขในตาราง หรือยังไม่ได้โหลดข้อมูลเดิมของฟอร์มนี้ ให้ถือว่าไม่มีการแก้ไขค้างอยู่
    if (!STATE.summaryDraftDirty || STATE.summaryDraftLoadedKey !== storageKey) {
      return false;
    }

    const savedForForm = (STATE.bureauSummaries && STATE.bureauSummaries[storageKey]) ? STATE.bureauSummaries[storageKey] : {};
    const savedObj = savedForForm[unitName];
    const savedData = (savedObj && savedObj.data) ? savedObj.data : {};
    const draftRow = (STATE.summaryDraft && STATE.summaryDraft[unitName]) ? STATE.summaryDraft[unitName] : {};

    if (Boolean(draftRow._zeroReport) !== Boolean(savedData._zeroReport)) return true;
    if (Boolean(draftRow._isNA) !== Boolean(savedData._isNA)) return true;

    const cols = formDef.columns || [];
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      if (c.type === 'computed') continue;
      if (isNumericSummaryCol(c.type)) {
        const curVal = parseCleanSummaryNum(draftRow[c.key]);
        const oldVal = parseCleanSummaryNum(savedData[c.key]);
        if (savedObj && curVal !== oldVal) return true;
        if (!savedObj && curVal !== 0) return true;
      } else {
        const curStr = String(draftRow[c.key] || '').trim();
        const oldStr = String(savedData[c.key] || '').trim();
        if (curStr !== oldStr) return true;
      }
    }
    return false;
  }

  function hasUnsavedSummaryChanges() {
    if (typeof STATE === 'undefined' || !Array.isArray(STATE.bureaus)) return false;
    const formDef = getActiveSummaryFormDef();

    if (formDef.key === 'FORM_1_2') {
      if (typeof ensureForm12InlineState === 'function') ensureForm12InlineState();
      return STATE.bureaus.some(b => Boolean(STATE.f12InlineDirty && STATE.f12InlineDirty[b]));
    }
    if (formDef.key === 'FORM_TAMBON') {
      if (typeof ensureTambonInlineState === 'function') ensureTambonInlineState();
      return STATE.bureaus.some(b => Boolean(STATE.tambonInlineDirty && STATE.tambonInlineDirty[b]));
    }
    if (formDef.key === 'FORM_WORKGROUP') {
      if (typeof ensureWorkgroupInlineState === 'function') ensureWorkgroupInlineState();
      return STATE.bureaus.some(b => Boolean(STATE.workgroupInlineDirty && STATE.workgroupInlineDirty[b]));
    }
    if (isProjectDetailFormDef(formDef)) {
      if (typeof hasUnsavedProjectFormChanges === 'function') {
        return hasUnsavedProjectFormChanges(formDef.key);
      }
      return false;
    }

    const storageKey = getActiveSummaryStorageKey(formDef);
    if (!STATE.summaryDraftDirty || STATE.summaryDraftLoadedKey !== storageKey) {
      return false;
    }

    const targetUnits = getTargetUnitsForFormJS(formDef.key);
    return targetUnits.some(u => isBureauRowDirty(u, formDef));
  }

  function discardUnsavedSummaryChanges() {
    const formDef = getActiveSummaryFormDef();
    if (formDef.key === 'FORM_1_2') {
      STATE.f12InlineDrafts = {};
      STATE.f12InlineDirty = {};
    } else if (formDef.key === 'FORM_TAMBON') {
      STATE.tambonInlineDrafts = {};
      STATE.tambonInlineDirty = {};
    } else if (formDef.key === 'FORM_WORKGROUP') {
      STATE.workgroupInlineDrafts = {};
      STATE.workgroupInlineDirty = {};
    } else if (isProjectDetailFormDef(formDef)) {
      if (typeof discardUnsavedProjectFormChanges === 'function') {
        discardUnsavedProjectFormChanges(formDef.key);
      }
    } else {
      initSummaryDraft();
    }
  }

  function updateSummaryChangedBadge() {
    const formDef = getActiveSummaryFormDef();
    const badge = document.getElementById('summaryChangedBadge');
    if (!badge) return;
    if (isLegacyInlineFormDef(formDef) || isProjectDetailFormDef(formDef)) {
      badge.classList.add('hidden');
      return;
    }
    const targetUnits = getTargetUnitsForFormJS(formDef.key);
    const dirtyCount = targetUnits.filter(u => isBureauRowDirty(u, formDef)).length;
    if (dirtyCount > 0) {
      badge.textContent = `มีการแก้ไข ${dirtyCount} หน่วย (ยังไม่บันทึก)`;
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }

  function switchSummaryForm(formKey) {
    const validKeys = getOrderedSummaryFormKeys();
    if (!validKeys.includes(formKey)) return;
    if (STATE.summaryFormKey === formKey) {
      renderSummaryView();
      return;
    }

    const doSwitch = () => {
      const nextDef = getFormSchemaByKey(formKey);
      STATE.summaryFormKey = formKey;
      if (STATE.summaryGroupKey !== 'PINNED' && nextDef && nextDef.group) {
        STATE.summaryGroupKey = nextDef.group;
      }
      initSummaryDraft();
      renderSummaryView();
    };

    if (typeof guardUnsavedChanges === 'function') {
      const curDef = getActiveSummaryFormDef();
      guardUnsavedChanges(
        doSwitch,
        `คุณมีการแก้ไขข้อมูลใน "${curDef.short}" ที่ยังไม่ได้กดบันทึก ต้องการบันทึกก่อนสลับแบบฟอร์มหรือไม่?`
      );
    } else {
      doSwitch();
    }
  }

  /**
   * เตรียม Draft ข้อมูลระดับหน่วยจาก STATE.bureauSummaries ของแบบฟอร์มและรอบที่เปิดอยู่
   * พร้อมรีเซ็ตสถานะ summaryDraftDirty = false เพื่อให้แสดงข้อมูลเดิมก่อนเสมอ
   */
  function initSummaryDraft() {
    if (typeof STATE === 'undefined') return;
    const formDef = getActiveSummaryFormDef();
    const storageKey = getActiveSummaryStorageKey(formDef);
    const targetUnits = getTargetUnitsForFormJS(formDef.key);
    const savedForForm = (STATE.bureauSummaries && STATE.bureauSummaries[storageKey])
      ? STATE.bureauSummaries[storageKey]
      : {};
    const draft = {};
    let latestPeriod = '';

    targetUnits.forEach(uName => {
      const savedObj = savedForForm[uName];
      if (savedObj && savedObj.reportPeriod && !latestPeriod) {
        latestPeriod = savedObj.reportPeriod;
      }
      draft[uName] = {
        _zeroReport: Boolean(savedObj && savedObj.data && savedObj.data._zeroReport),
        _isNA: Boolean(savedObj && savedObj.data && savedObj.data._isNA)
      };

      (formDef.columns || []).forEach(c => {
        if (c.type === 'computed') return;
        const rawSaved = (savedObj && savedObj.data && savedObj.data[c.key] !== undefined)
          ? savedObj.data[c.key]
          : null;

        if (isNumericSummaryCol(c.type)) {
          if (rawSaved !== null && rawSaved !== '') {
            draft[uName][c.key] = parseCleanSummaryNum(rawSaved);
          } else if (c.type === 'manual_total' && Array.isArray(c.suggestSumOf) && savedObj && savedObj.data) {
            draft[uName][c.key] = sumKeys(savedObj.data, c.suggestSumOf);
          } else {
            draft[uName][c.key] = 0;
          }
        } else {
          draft[uName][c.key] = rawSaved !== null ? String(rawSaved) : '';
        }
      });
    });

    STATE.summaryDraft = draft;
    STATE.summaryDraftLoadedKey = storageKey;
    STATE.summaryDraftDirty = false;

    // อัปเดตช่องรอบรายงานให้สอดคล้องกับโหมดของแบบฟอร์ม (รอบ 6/12 เดือน หรือ วงรอบพฤหัสบดี)
    const periodInput = document.getElementById('summaryReportPeriod');
    if (periodInput) {
      if (formDef.periodMode === 'SEMI_ANNUAL') {
        periodInput.value = getPeriodLabelThaiJS(STATE.summarySemiPeriod);
      } else if (formDef.periodMode === 'PROJECT_INIT') {
        periodInput.value = latestPeriod || 'ประจำปีงบประมาณ พ.ศ. 2570';
      } else if (!String(periodInput.value || '').trim() || periodInput.value.includes('รอบ 6 เดือน') || periodInput.value.includes('รอบ 12 เดือน')) {
        const curR = (STATE.rounds || []).find(r => r.roundId === STATE.selectedRoundId);
        periodInput.value = latestPeriod || (curR ? curR.roundName : '');
      }
    }
  }

  // ==========================================================================
  // 4. การสลับเปิด/ปิดโซนการ์ด KPI และกราฟ (เชื่อมกับ JS_05_Summary_Dashboard.html)
  // ==========================================================================
  function toggleSummaryDashboard() {
    STATE.showSummaryDashboard = !STATE.showSummaryDashboard;
    renderSummaryDashboardSection();
  }

  function renderSummaryDashboardSection() {
    const dashSec = document.getElementById('summaryDashboardSection');
    const toggleBtn = document.getElementById('toggleDashboardBtn');
    if (dashSec) dashSec.classList.toggle('hidden', !STATE.showSummaryDashboard);
    if (toggleBtn) {
      toggleBtn.textContent = STATE.showSummaryDashboard
        ? '📊 ซ่อนกราฟ/การ์ดสรุป'
        : '📊 แสดงกราฟ/การ์ดสรุป';
    }
    if (STATE.showSummaryDashboard) {
      if (typeof renderSummaryKpiCards === 'function') renderSummaryKpiCards();
      if (typeof renderSummaryCharts === 'function') renderSummaryCharts();
    }
  }

  function scheduleSummaryDashboardUpdate() {
    if (!STATE.showSummaryDashboard) return;
    if (typeof renderSummaryKpiCards === 'function') renderSummaryKpiCards();
    if (summaryChartDebounceTimer) clearTimeout(summaryChartDebounceTimer);
    summaryChartDebounceTimer = setTimeout(() => {
      if (typeof renderSummaryCharts === 'function') renderSummaryCharts();
    }, 180);
  }

  // ==========================================================================
  // 5. การวาดหน้าสรุป (แถบหมวดหมู่ 2 ชั้น + แถบสลับรอบ 6/12 เดือน + ตาราง 2 ชั้น)
  // ==========================================================================
  function renderSummaryView() {
    if (!document.getElementById('view-SUMMARY')) return;

    const formDef = getActiveSummaryFormDef();
    const fk = formDef.key;
    const storageKey = getActiveSummaryStorageKey(formDef);

    // ตรวจสอบว่าข้อมูล Draft โหลดตรงกับแบบฟอร์ม/รอบปัจจุบันแล้วหรือยัง (หากยัง ให้โหลดข้อมูลเดิมทันที)
    if (STATE.summaryDraftLoadedKey !== storageKey) {
      initSummaryDraft();
    }

    const savedForForm = (STATE.bureauSummaries && STATE.bureauSummaries[storageKey]) ? STATE.bureauSummaries[storageKey] : {};
    const targetUnits = getTargetUnitsForFormJS(fk);

    const hasLinkCol = (formDef.columns || []).some(c => c.type === 'link');
    const hasManualTotal = (formDef.columns || []).some(c => c.type === 'manual_total' && Array.isArray(c.suggestSumOf));
    const isForm12 = (fk === 'FORM_1_2');
    const isTambon = (fk === 'FORM_TAMBON');
    const isWorkgroup = (fk === 'FORM_WORKGROUP');
    const isProjectDetail = isProjectDetailFormDef(formDef);
    const isInlineWorkspace = isForm12 || isTambon || isWorkgroup || isProjectDetail;

    // 1) ปุ่มปักหมุดฟอร์มปัจจุบัน + แถบหมวดหมู่ 4 กลุ่ม + แถบเลือกแบบฟอร์มในหมวด
    updateSummaryPinButtonUI();
    renderSummaryGroupTabs();

    const groupForms = getFormsInSummaryGroup(STATE.summaryGroupKey || formDef.group || 'WEEKLY');
    if (groupForms.length === 0 && STATE.summaryGroupKey === 'PINNED') {
      setElHtml(
        'summaryFormTabs',
        '<span class="text-xs text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl">ยังไม่ได้ปักหมุดแบบฟอร์ม คลิกปุ่ม <b>☆ ปักหมุดฟอร์มนี้</b> ด้านบนเพื่อเพิ่มได้เลย</span>'
      );
    } else {
      const displayKeys = groupForms.includes(fk) ? groupForms : (groupForms.length ? groupForms : [fk]);
      setElHtml('summaryFormTabs', displayKeys.map(key => {
        const fItem = getFormSchemaByKey(key);
        if (!fItem) return '';
        const active = (key === fk);
        const starHtml = isFormPinned(key) ? '<span class="text-amber-400 mr-1">★</span>' : '';
        const cls = active
          ? 'bg-navy-700 text-white border-navy-700 shadow-xs'
          : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300';
        return `<button type="button" onclick="switchSummaryForm('${escapeJs(key)}')" class="px-3 py-1.5 rounded-xl text-xs font-bold border transition ${cls}">${starHtml}${escapeHtml(fItem.short)}</button>`;
      }).join(''));
    }

    // 2) แถบสลับรอบ 6 เดือน / รอบ 12 เดือน (แสดงเฉพาะเอกสารรอบ 6/12 เดือนทั้ง 9 ฟอร์ม)
    const semiBar = document.getElementById('summarySemiAnnualBar');
    if (semiBar) {
      const showSemi = (formDef.periodMode === 'SEMI_ANNUAL');
      semiBar.classList.toggle('hidden', !showSemi);
      if (showSemi) {
        const is6M = (STATE.summarySemiPeriod !== '12M');
        const b6 = document.getElementById('semiPeriodBtn-6M');
        const b12 = document.getElementById('semiPeriodBtn-12M');
        if (b6) {
          b6.textContent = (is6M ? '☑ ' : '☐ ') + 'รอบ 6 เดือน (1 ต.ค.69 – 31 มี.ค.70)';
          b6.className = is6M
            ? 'px-3 py-1.5 rounded-xl font-bold border transition bg-navy-700 text-white border-navy-700 shadow-xs'
            : 'px-3 py-1.5 rounded-xl font-bold border transition bg-white text-slate-700 border-slate-300 hover:bg-slate-50';
        }
        if (b12) {
          b12.textContent = (!is6M ? '☑ ' : '☐ ') + 'รอบ 12 เดือน (1 ต.ค.69 – 30 ก.ย.70)';
          b12.className = !is6M
            ? 'px-3 py-1.5 rounded-xl font-bold border transition bg-indigo-700 text-white border-indigo-700 shadow-xs'
            : 'px-3 py-1.5 rounded-xl font-bold border transition bg-white text-slate-700 border-slate-300 hover:bg-slate-50';
        }
      }
    }

    // 3) ควบคุมการแสดง/ซ่อนตารางสรุปหลัก และปุ่มบันทึกด้านบน
    const mainTableCard = document.getElementById('summaryMainTableCard');
    if (mainTableCard) mainTableCard.classList.toggle('hidden', isInlineWorkspace);

    const f12Bar = document.getElementById('summaryForm12ToolBar');
    if (f12Bar) f12Bar.classList.add('hidden');

    const linkBar = document.getElementById('summaryLinkToolBar');
    if (linkBar) linkBar.classList.toggle('hidden', isInlineWorkspace || !hasLinkCol);

    const autoSumBtn = document.getElementById('summaryAutoSumAllBtn');
    if (autoSumBtn) autoSumBtn.classList.toggle('hidden', isInlineWorkspace || !hasManualTotal);

    const saveBtn = document.getElementById('summarySaveBtn');
    if (saveBtn) {
      if (isForm12) {
        if (typeof ensureForm12InlineState === 'function') ensureForm12InlineState();
        const curB = STATE.f12InlineBureau || STATE.bureaus[0];
        saveBtn.textContent = (curB === 'ALL') ? '💾 บันทึกบัญชีรายชื่อ (ทั้งหมด)' : `💾 บันทึกบัญชีรายชื่อ (${curB})`;
      } else if (isTambon) {
        if (typeof ensureTambonInlineState === 'function') ensureTambonInlineState();
        const curTB = STATE.tambonInlineBureau || STATE.bureaus[0];
        saveBtn.textContent = (curTB === 'ALL') ? '💾 บันทึกเอกสาร 1-1 (ทั้งหมด)' : `💾 บันทึกเอกสาร 1-1 (${curTB})`;
      } else if (isWorkgroup) {
        if (typeof ensureWorkgroupInlineState === 'function') ensureWorkgroupInlineState();
        const curWG = STATE.workgroupInlineBureau || STATE.bureaus[0];
        saveBtn.textContent = (curWG === 'ALL') ? '💾 บันทึกเอกสาร 1-2 (ทั้งหมด)' : `💾 บันทึกเอกสาร 1-2 (${curWG})`;
      } else if (isProjectDetail) {
        const curUnit = (STATE.projectActiveUnit && STATE.projectActiveUnit[fk]) || targetUnits[0] || 'บช.น.';
        saveBtn.textContent = `💾 บันทึก${formDef.docNo || formDef.short} (${curUnit})`;
      } else {
        saveBtn.textContent = `💾 บันทึกทับยอด (${targetUnits.length} หน่วย)`;
      }
    }

    // 4) หากเป็นฟอร์มกรอกรายละเอียด (ชุดเดิม หรือ โครงการใหม่ 15 ฟอร์ม) ส่งต่อให้โมดูลเฉพาะทางวาด
    if (isForm12) {
      if (typeof ensureForm12InlineState === 'function') ensureForm12InlineState();
      if (STATE.f12InlineBureau !== 'ALL' && typeof ensureForm12InlineDraftForBureau === 'function') {
        ensureForm12InlineDraftForBureau(STATE.f12InlineBureau);
      }
      renderSummaryDashboardSection();
      if (typeof renderSummaryExtraPanel === 'function') renderSummaryExtraPanel(formDef);
      return;
    }

    if (isTambon) {
      if (typeof ensureTambonInlineState === 'function') ensureTambonInlineState();
      if (STATE.tambonInlineBureau !== 'ALL' && typeof ensureTambonInlineDraftForBureau === 'function') {
        ensureTambonInlineDraftForBureau(STATE.tambonInlineBureau);
      }
      renderSummaryDashboardSection();
      if (typeof renderSummaryExtraPanel === 'function') renderSummaryExtraPanel(formDef);
      return;
    }

    if (isWorkgroup) {
      if (typeof ensureWorkgroupInlineState === 'function') ensureWorkgroupInlineState();
      if (STATE.workgroupInlineBureau !== 'ALL' && typeof ensureWorkgroupInlineDraftForBureau === 'function') {
        ensureWorkgroupInlineDraftForBureau(STATE.workgroupInlineBureau);
      }
      renderSummaryDashboardSection();
      if (typeof renderSummaryExtraPanel === 'function') renderSummaryExtraPanel(formDef);
      return;
    }

    if (isProjectDetail) {
      renderSummaryDashboardSection();
      if (typeof renderSummaryExtraPanel === 'function') renderSummaryExtraPanel(formDef);
      return;
    }

    // 5) ตารางสรุปหลัก (BUREAU_SUMMARY: งานประจำ 6 ฟอร์ม + ใบสมัคร 4-1, 9-1 + OTHER)
    setElText('summaryTableTitle', formDef.title);
    renderSummaryTwoTierHeader(formDef);

    const editableCols = (formDef.columns || []).filter(c => c.type !== 'computed');
    const isDraftDirty = Boolean(STATE.summaryDraftDirty);

    setElHtml('summaryTableBody', targetUnits.map((bName, bIdx) => {
      const d = STATE.summaryDraft[bName] || {};
      const savedObj = savedForForm[bName];
      const savedData = (savedObj && savedObj.data) ? savedObj.data : {};
      const isZeroReport = Boolean(d._zeroReport);
      const isNA = Boolean(d._isNA);
      const divOptions = (STATE.bureauDivisions && STATE.bureauDivisions[bName]) ? STATE.bureauDivisions[bName] : [];

      const cells = (formDef.columns || []).map(c => {
        if (c.type === 'computed') {
          const val = computeSummaryColumnValue(d, c);
          const bgCls = Array.isArray(c.diffOf) ? 'bg-emerald-50/50' : 'bg-sky-50/75';
          return `<td class="px-2.5 py-2 text-right font-extrabold align-middle ${bgCls}" id="sum-comp-${bIdx}-${c.key}">${formatComputedCellHtml(val, c)}</td>`;
        }

        const eColIdx = editableCols.findIndex(ec => ec.key === c.key);

        if (isNumericSummaryCol(c.type)) {
          const curVal = parseCleanSummaryNum(d[c.key]);
          const oldVal = parseCleanSummaryNum(savedData[c.key]);
          const diff = curVal - oldVal;
          const isDiff = isDraftDirty && ((savedObj && diff !== 0) || (!savedObj && curVal !== 0));

          const inputCls = (c.type === 'manual_total') ? 'summary-input-total' : 'summary-input';
          const diffSign = diff > 0 ? '+' + formatSummaryNum(diff, c.type) : formatSummaryNum(diff, c.type);
          const diffColor = diff > 0 ? 'text-emerald-600' : 'text-rose-600';
          const diffHtml = isDiff
            ? `<div class="text-[10px] text-right mt-0.5 font-bold ${diffColor}">เดิม ${formatSummaryNum(oldVal, c.type)} (${diffSign})</div>`
            : '';

          let suggestBtnHtml = '';
          if (c.type === 'manual_total' && Array.isArray(c.suggestSumOf) && c.suggestSumOf.length > 0) {
            const subSum = sumKeys(d, c.suggestSumOf);
            if (subSum > 0 && subSum !== curVal) {
              suggestBtnHtml =
                `<button type="button" onclick="applySuggestedTotalForBureau(${bIdx}, '${escapeJs(bName)}', '${c.key}', ${subSum})" ` +
                `class="suggest-sum-btn" title="เติมผลรวมจากช่องย่อย (${subSum.toLocaleString()})">∑ รวมย่อย ${subSum.toLocaleString()}</button>`;
            }
          }

          return `
            <td class="px-1.5 py-1.5 align-top ${c.type === 'manual_total' ? 'bg-blue-50/35' : ''}">
              <input type="number" step="${c.type === 'decimal' ? '0.01' : 'any'}" value="${curVal}"
                data-bidx="${bIdx}" data-cidx="${eColIdx}" data-bname="${escapeHtml(bName)}" data-ckey="${c.key}"
                oninput="onSummaryCellInput(${bIdx}, '${escapeJs(bName)}', '${c.key}', this.value, '${c.type}')"
                onkeydown="onSummaryCellKeyDown(event, ${bIdx}, ${eColIdx})"
                onpaste="onSummaryCellPaste(event, ${bIdx}, ${eColIdx})"
                class="${inputCls}${isDiff ? ' changed' : ''}" />
              ${diffHtml}
              ${suggestBtnHtml}
            </td>`;
        }

        if (c.type === 'division') {
          const curVal = String(d[c.key] || '');
          const oldVal = String(savedData[c.key] || '');
          const isDiff = isDraftDirty && (curVal.trim() !== oldVal.trim());
          const listId = 'dl-topdiv-' + bIdx;
          const optsHtml = divOptions.map(dv => `<option value="${escapeHtml(dv)}"></option>`).join('');

          return `
            <td class="px-1.5 py-1.5 align-top bg-amber-50/30">
              <input type="text" list="${listId}" value="${escapeHtml(curVal)}"
                data-bidx="${bIdx}" data-cidx="${eColIdx}"
                placeholder="${escapeHtml(c.placeholder || 'เลือกหรือพิมพ์ บก./ภ.จว.')}"
                oninput="onSummaryCellInput(${bIdx}, '${escapeJs(bName)}', '${c.key}', this.value, 'division')"
                onkeydown="onSummaryCellKeyDown(event, ${bIdx}, ${eColIdx})"
                onpaste="onSummaryCellPaste(event, ${bIdx}, ${eColIdx})"
                class="summary-division-input${isDiff ? ' changed' : ''}" />
              <datalist id="${listId}">${optsHtml}</datalist>
            </td>`;
        }

        if (c.type === 'link') {
          const curVal = String(d[c.key] || '').trim();
          const oldVal = String(savedData[c.key] || '').trim();
          const isDiff = isDraftDirty && (curVal !== oldVal);

          const lineFiles = getMatchingLineFilesForBureau(bName, fk);
          const hasValidUrl = /^https?:\/\//i.test(curVal);
          const openLinkBtn = hasValidUrl
            ? `<a href="${escapeHtml(curVal)}" target="_blank" rel="noopener noreferrer" title="เปิดไฟล์เอกสาร" class="px-2 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shrink-0 no-print">🔗 เปิด</a>`
            : '';
          const lineBtnHtml = lineFiles.length > 0
            ? `<div class="flex flex-wrap items-center gap-1 no-print"><button type="button" onclick="pullLineLinkForBureau('${escapeJs(bName)}','${c.key}')" class="px-2 py-0.5 rounded bg-blue-50 hover:bg-blue-100 text-navy-800 border border-blue-200 text-[10px] font-bold transition">⚡ ดึงไฟล์ LINE (${lineFiles.length})</button></div>`
            : '<div class="text-[10px] text-slate-400">ยังไม่มีไฟล์ใน LINE (วางลิงก์เองได้)</div>';

          return `
            <td class="px-1.5 py-1.5 align-top space-y-1">
              <div class="flex items-center gap-1">
                <input type="url" value="${escapeHtml(curVal)}" placeholder="วางลิงก์ไฟล์ Drive / URL..."
                  data-bidx="${bIdx}" data-cidx="${eColIdx}"
                  oninput="onSummaryCellInput(${bIdx}, '${escapeJs(bName)}', '${c.key}', this.value, 'link')"
                  onkeydown="onSummaryCellKeyDown(event, ${bIdx}, ${eColIdx})"
                  onpaste="onSummaryCellPaste(event, ${bIdx}, ${eColIdx})"
                  class="summary-text-input${isDiff ? ' changed' : ''}" />
                ${openLinkBtn}
              </div>
              ${lineBtnHtml}
            </td>`;
        }

        const curStr = String(d[c.key] || '');
        const oldStr = String(savedData[c.key] || '');
        const isDiff = isDraftDirty && (curStr.trim() !== oldStr.trim());

        return `
          <td class="px-1.5 py-1.5 align-top">
            <input type="text" value="${escapeHtml(curStr)}" placeholder="${escapeHtml(c.placeholder || 'ระบุข้อความ...')}"
              data-bidx="${bIdx}" data-cidx="${eColIdx}"
              oninput="onSummaryCellInput(${bIdx}, '${escapeJs(bName)}', '${c.key}', this.value, 'text')"
              onkeydown="onSummaryCellKeyDown(event, ${bIdx}, ${eColIdx})"
              onpaste="onSummaryCellPaste(event, ${bIdx}, ${eColIdx})"
              class="summary-text-input${isDiff ? ' changed' : ''}" />
          </td>`;
      }).join('');

      const updatedDateStr = savedObj ? String(savedObj.updatedAt || '-').split(' ')[0] : '';
      const zeroBtnHtml = isZeroReport
        ? `<button type="button" onclick="toggleZeroReportForBureau('${escapeJs(bName)}')"
            class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 hover:bg-emerald-200 text-emerald-800 border border-emerald-300 transition whitespace-nowrap no-print">
            ✓ ไม่มีเหตุ (0)
          </button><span class="hidden print:inline text-[10px] font-bold text-emerald-800">ไม่มีเหตุ (0)</span>`
        : `<button type="button" onclick="toggleZeroReportForBureau('${escapeJs(bName)}')"
            class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 hover:bg-emerald-50 text-slate-500 hover:text-emerald-700 border border-slate-200 hover:border-emerald-300 transition whitespace-nowrap no-print">
            ○ ไม่มีเหตุ (0)
          </button>`;

      const statusSubHtml = savedObj
        ? `<div class="text-[10px] text-slate-400 mt-0.5">${escapeHtml(updatedDateStr)}</div>`
        : (isZeroReport || isNA ? '<div class="text-[10px] text-amber-600 font-bold mt-0.5">รอคลิกบันทึก</div>' : '<div class="text-[10px] text-slate-400 mt-0.5">ยังไม่บันทึก</div>');

      const rowBgCls = isZeroReport ? 'bg-emerald-50/40 hover:bg-emerald-50/70' : 'hover:bg-slate-50/80';

      return `
        <tr class="${rowBgCls} transition">
          <td class="sticky-col-1 px-2.5 py-2 text-center font-semibold text-slate-500">${bIdx + 1}</td>
          <td class="sticky-col-2 px-3 py-2 font-bold text-navy-900">
            <div>${escapeHtml(bName)}</div>
            ${isZeroReport ? '<span class="inline-block mt-0.5 px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-emerald-100 text-emerald-800">รายงาน 0</span>' : ''}
          </td>
          ${cells}
          <td class="px-2 py-1.5 text-center align-middle whitespace-nowrap">
            ${zeroBtnHtml}
            ${statusSubHtml}
          </td>
        </tr>`;
    }).join(''));

    updateSummaryChangedBadge();
    renderSummaryTotalsFooter(formDef);
    renderSummaryDashboardSection();
    if (typeof renderSummaryExtraPanel === 'function') renderSummaryExtraPanel(formDef);
  }

  function toggleZeroReportForBureau(bureauName) {
    const formDef = getActiveSummaryFormDef();
    if (!STATE.summaryDraft[bureauName]) STATE.summaryDraft[bureauName] = {};
    const row = STATE.summaryDraft[bureauName];
    const nextState = !Boolean(row._zeroReport);
    row._zeroReport = nextState;

    if (nextState) {
      (formDef.columns || []).forEach(c => {
        if (c.type !== 'computed' && isNumericSummaryCol(c.type)) row[c.key] = 0;
      });
      showToast(`ทำเครื่องหมาย "${bureauName}" เป็น ไม่มีเหตุ / รายงานเป็น 0 แล้ว (กดบันทึกทับเพื่อยืนยัน)`, 'info');
    } else {
      showToast(`ยกเลิกสถานะไม่มีเหตุ (0) ของ "${bureauName}" แล้ว`, 'info');
    }

    markSummaryDraftDirty();
    renderSummaryView();
  }

  function renderSummaryTwoTierHeader(formDef) {
    const thead = document.getElementById('summaryTableHead');
    if (!thead) return;

    const cols = formDef.columns || [];
    const hasGroups = cols.some(c => c.group && String(c.group).trim() !== '');

    const getColWidthClass = (c) => {
      if (c.type === 'link') return 'min-w-[235px]';
      if (c.type === 'division') return 'min-w-[185px]';
      if (c.type === 'text') return 'min-w-[170px]';
      if (c.type === 'manual_total' || c.type === 'computed') return 'min-w-[92px]';
      return 'min-w-[78px]';
    };

    const getHeaderHighlightClass = (c) => {
      if (c.type === 'manual_total') return 'th-manual-total';
      if (c.type === 'computed') return 'bg-sky-800 text-sky-100';
      if (c.type === 'division') return 'th-division-highlight';
      return '';
    };

    if (!hasGroups) {
      const colHeaders = cols.map(c => {
        const extraCls = getHeaderHighlightClass(c);
        const autoTag = c.type === 'computed' ? '<div class="text-[10px] font-normal opacity-80">(อัตโนมัติ)</div>' : '';
        return `<th class="px-2.5 py-3 text-center ${getColWidthClass(c)} ${extraCls}">${escapeHtml(c.label)}${autoTag}</th>`;
      }).join('');

      thead.innerHTML =
        `<tr class="header-tier-1">
          <th class="sticky-col-1 px-2.5 py-3 text-center">ลำดับ</th>
          <th class="sticky-col-2 px-3 py-3 text-left">บช./ภ./หน่วย</th>
          ${colHeaders}
          <th class="px-2.5 py-3 text-center min-w-[115px]">สถานะ / อัปเดต</th>
        </tr>`;
      return;
    }

    let tier1 =
      '<th rowspan="2" class="sticky-col-1 px-2.5 py-2 text-center">ลำดับ</th>' +
      '<th rowspan="2" class="sticky-col-2 px-3 py-2 text-left">บช./ภ./หน่วย</th>';
    let tier2 = '';

    let i = 0;
    while (i < cols.length) {
      const grp = cols[i].group ? String(cols[i].group).trim() : '';
      if (grp) {
        let span = 1;
        while (i + span < cols.length && String(cols[i + span].group || '').trim() === grp) span++;
        const groupHasDiv = cols.slice(i, i + span).some(x => x.type === 'division');
        tier1 += `<th colspan="${span}" class="px-2 py-2 text-center ${groupHasDiv ? 'th-division-highlight' : ''}">${escapeHtml(grp)}</th>`;
        for (let k = 0; k < span; k++) {
          const sc = cols[i + k];
          const autoTag = sc.type === 'computed' ? '<div class="text-[10px] font-normal opacity-80">(อัตโนมัติ)</div>' : '';
          tier2 += `<th class="px-2 py-2 text-center ${getColWidthClass(sc)} ${getHeaderHighlightClass(sc)}">${escapeHtml(sc.label)}${autoTag}</th>`;
        }
        i += span;
      } else {
        const sc = cols[i];
        const autoTag = sc.type === 'computed' ? '<div class="text-[10px] font-normal opacity-80">(อัตโนมัติ)</div>' : '';
        tier1 += `<th rowspan="2" class="px-2 py-2 text-center ${getColWidthClass(sc)} ${getHeaderHighlightClass(sc)}">${escapeHtml(sc.label)}${autoTag}</th>`;
        i++;
      }
    }

    tier1 += '<th rowspan="2" class="px-2.5 py-2 text-center min-w-[115px]">สถานะ / อัปเดต</th>';
    thead.innerHTML = `<tr class="header-tier-1">${tier1}</tr><tr class="header-tier-2">${tier2}</tr>`;
  }

  function renderSummaryTotalsFooter(formDef) {
    const tfoot = document.getElementById('summaryTableFoot');
    if (!tfoot) return;
    const cols = formDef.columns || [];
    const targetUnits = getTargetUnitsForFormJS(formDef.key);

    const cellsHtml = cols.map(c => {
      if (isNumericSummaryCol(c.type)) {
        const total = getSummaryColumnTotal(c.key);
        if (c.type === 'computed' && Array.isArray(c.diffOf)) {
          return `<td class="px-2.5 py-3 text-right text-sm bg-emerald-100/60">${formatComputedCellHtml(total, c)}</td>`;
        }
        const totalCls = (c.type === 'manual_total' || c.type === 'computed') ? 'bg-blue-100/70 text-navy-900' : '';
        return `<td class="px-2.5 py-3 text-right text-sm ${totalCls}">${formatSummaryNum(total, c.type)}</td>`;
      }
      const filledCount = targetUnits.filter(u => String((STATE.summaryDraft[u] || {})[c.key] || '').trim() !== '').length;
      if (c.type === 'link') {
        return `<td class="px-2 py-3 text-center text-xs text-emerald-700">มีลิงก์ ${filledCount}/${targetUnits.length} หน่วย</td>`;
      }
      if (c.type === 'division') {
        return `<td class="px-2 py-3 text-center text-xs text-amber-800">ระบุแล้ว ${filledCount}/${targetUnits.length} หน่วย</td>`;
      }
      return `<td class="px-2 py-3 text-center text-xs text-slate-600">${filledCount > 0 ? 'บันทึกแล้ว ' + filledCount + ' หน่วย' : '-'}</td>`;
    }).join('');

    const reportedTotal = targetUnits.filter(u => hasBureauMeaningfulData(u, formDef)).length;

    tfoot.innerHTML =
      `<tr class="bg-navy-50 text-navy-900 font-extrabold border-t-2 border-navy-600/40">
        <td colspan="2" class="sticky-col-1 px-3 py-3 text-right">รวมทั้ง ${escapeHtml(STATE.orgName)}</td>
        ${cellsHtml}
        <td class="px-2 py-3 text-center text-xs text-emerald-700">รายงาน ${reportedTotal}/${targetUnits.length} หน่วย</td>
      </tr>`;
  }

  // ==========================================================================
  // 6. การแก้ไขค่าในตาราง, Enter/↑↓ เลื่อนแถว, Ctrl+V และดึงลิงก์จาก LINE
  // ==========================================================================
  function onSummaryCellKeyDown(evt, bIdx, eColIdx) {
    if (!evt) return;
    const key = evt.key;
    if (key !== 'Enter' && key !== 'ArrowDown' && key !== 'ArrowUp') return;

    evt.preventDefault();
    const formDef = getActiveSummaryFormDef();
    const targetUnits = getTargetUnitsForFormJS(formDef.key);
    const targetBIdx = bIdx + (key === 'ArrowUp' ? -1 : 1);
    if (targetBIdx < 0 || targetBIdx >= targetUnits.length) return;

    const nextInput = document.querySelector(`#summaryTableBody input[data-bidx="${targetBIdx}"][data-cidx="${eColIdx}"]`);
    if (nextInput) {
      nextInput.focus();
      if (typeof nextInput.select === 'function') {
        try { nextInput.select(); } catch (e) {}
      }
    }
  }

  function onSummaryCellInput(bIdx, bureauName, colKey, rawVal, colType) {
    if (!STATE.summaryDraft[bureauName]) STATE.summaryDraft[bureauName] = {};
    markSummaryDraftDirty();
    let turnedOffZero = false;

    if (isNumericSummaryCol(colType)) {
      const finalNum = parseCleanSummaryNum(rawVal);
      STATE.summaryDraft[bureauName][colKey] = finalNum;
      if (finalNum !== 0 && STATE.summaryDraft[bureauName]._zeroReport) {
        STATE.summaryDraft[bureauName]._zeroReport = false;
        turnedOffZero = true;
      }
    } else {
      STATE.summaryDraft[bureauName][colKey] = String(rawVal != null ? rawVal : '');
    }

    const formDef = getActiveSummaryFormDef();
    const rowData = STATE.summaryDraft[bureauName];

    (formDef.columns || []).filter(c => c.type === 'computed').forEach(c => {
      const compEl = document.getElementById(`sum-comp-${bIdx}-${c.key}`);
      if (compEl) compEl.innerHTML = formatComputedCellHtml(computeSummaryColumnValue(rowData, c), c);
    });

    if (turnedOffZero) {
      renderSummaryView();
      const refocus = document.querySelector(`#summaryTableBody input[data-bidx="${bIdx}"][data-ckey="${colKey}"]`);
      if (refocus) refocus.focus();
      return;
    }

    updateSummaryChangedBadge();
    renderSummaryTotalsFooter(formDef);
    scheduleSummaryDashboardUpdate();
    if (typeof renderSummaryExtraPanel === 'function') renderSummaryExtraPanel(formDef);
  }

  function applySuggestedTotalForBureau(bIdx, bureauName, colKey, suggestedVal) {
    if (!STATE.summaryDraft[bureauName]) STATE.summaryDraft[bureauName] = {};
    STATE.summaryDraft[bureauName][colKey] = Number(suggestedVal) || 0;
    if (Number(suggestedVal) > 0) STATE.summaryDraft[bureauName]._zeroReport = false;
    markSummaryDraftDirty();
    renderSummaryView();
    showToast(`เติมยอดรวม ${Number(suggestedVal).toLocaleString()} ของ ${bureauName} แล้ว`, 'info');
  }

  function applyAllSuggestedTotals() {
    const formDef = getActiveSummaryFormDef();
    const totalCol = (formDef.columns || []).find(c => c.type === 'manual_total' && Array.isArray(c.suggestSumOf));
    if (!totalCol) return;

    const targetUnits = getTargetUnitsForFormJS(formDef.key);
    let count = 0;
    targetUnits.forEach(bName => {
      if (!STATE.summaryDraft[bName]) STATE.summaryDraft[bName] = {};
      const d = STATE.summaryDraft[bName];
      const curVal = parseCleanSummaryNum(d[totalCol.key]);
      const subSum = sumKeys(d, totalCol.suggestSumOf);
      if (curVal === 0 && subSum > 0) {
        d[totalCol.key] = subSum;
        d._zeroReport = false;
        count++;
      }
    });

    if (count > 0) {
      markSummaryDraftDirty();
      renderSummaryView();
      showToast(`เติมผลรวมย่อยในช่องรวมที่ยังว่างสำเร็จ ${count} หน่วย`, 'success');
    } else {
      showToast('ไม่มีช่องรวมที่ว่างอยู่ หรือยอดตรงกับผลรวมย่อยแล้ว', 'info');
    }
  }

  function onSummaryCellPaste(evt, startBIdx, startColIdx) {
    const clip = (evt.clipboardData || window.clipboardData).getData('text');
    if (!clip || (!clip.includes('\t') && !clip.includes('\n'))) return;
    evt.preventDefault();

    const formDef = getActiveSummaryFormDef();
    const targetUnits = getTargetUnitsForFormJS(formDef.key);
    const editableCols = (formDef.columns || []).filter(c => c.type !== 'computed');
    const lines = clip.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter(l => l.trim() !== '');

    let filledCells = 0;
    lines.forEach((line, rOffset) => {
      const bIdx = startBIdx + rOffset;
      if (bIdx >= targetUnits.length) return;
      const bName = targetUnits[bIdx];
      if (!STATE.summaryDraft[bName]) STATE.summaryDraft[bName] = {};

      line.split('\t').forEach((cellVal, cOffset) => {
        const cIdx = startColIdx + cOffset;
        if (cIdx >= editableCols.length) return;
        const col = editableCols[cIdx];
        if (isNumericSummaryCol(col.type)) {
          const cleaned = Number(String(cellVal).replace(/,/g, '').trim());
          if (!isNaN(cleaned)) {
            STATE.summaryDraft[bName][col.key] = cleaned;
            if (cleaned !== 0) STATE.summaryDraft[bName]._zeroReport = false;
            filledCells++;
          }
        } else {
          STATE.summaryDraft[bName][col.key] = String(cellVal).trim();
          filledCells++;
        }
      });
    });

    if (filledCells > 0) markSummaryDraftDirty();
    renderSummaryView();
    showToast(`วางข้อมูลจาก Excel สำเร็จ (${filledCells} ช่อง) กรุณาตรวจสอบแล้วกดบันทึกทับ`, 'success');
  }

  function pullLineLinkForBureau(bureauName, colKey) {
    const formDef = getActiveSummaryFormDef();
    const files = getMatchingLineFilesForBureau(bureauName, formDef.key);
    if (!files.length) {
      showToast(`ยังไม่พบไฟล์จาก LINE ของ ${bureauName} ในหัวข้อนี้`, 'info');
      return;
    }
    const latest = files[0];
    if (!STATE.summaryDraft[bureauName]) STATE.summaryDraft[bureauName] = {};
    STATE.summaryDraft[bureauName][colKey] = latest.fileUrl;
    if (formDef.key === 'OTHER' && !String(STATE.summaryDraft[bureauName].docTitle || '').trim()) {
      STATE.summaryDraft[bureauName].docTitle = latest.fileName.replace(/\.[^.]+$/, '');
    }
    markSummaryDraftDirty();
    renderSummaryView();
    showToast(`ดึงลิงก์ไฟล์ "${latest.fileName}" ของ ${bureauName} แล้ว`, 'success');
  }

  function pullAllLineLinksForCurrentForm() {
    const formDef = getActiveSummaryFormDef();
    const linkCol = (formDef.columns || []).find(c => c.type === 'link');
    if (!linkCol) return;

    const targetUnits = getTargetUnitsForFormJS(formDef.key);
    let count = 0;
    targetUnits.forEach(bName => {
      const files = getMatchingLineFilesForBureau(bName, formDef.key);
      if (files.length > 0) {
        const latest = files[0];
        if (!STATE.summaryDraft[bName]) STATE.summaryDraft[bName] = {};
        if (STATE.summaryDraft[bName][linkCol.key] !== latest.fileUrl) {
          STATE.summaryDraft[bName][linkCol.key] = latest.fileUrl;
          count++;
        }
        if (formDef.key === 'OTHER' && !String(STATE.summaryDraft[bName].docTitle || '').trim()) {
          STATE.summaryDraft[bName].docTitle = latest.fileName.replace(/\.[^.]+$/, '');
        }
      }
    });

    if (count > 0) markSummaryDraftDirty();
    renderSummaryView();
    showToast(
      count > 0
        ? `ดึงลิงก์ไฟล์ล่าสุดจาก LINE สำเร็จ ${count} หน่วย กรุณาตรวจทานแล้วกดบันทึกทับ`
        : 'ลิงก์ไฟล์ทั้งหมดเป็นเวอร์ชันล่าสุดแล้ว หรือยังไม่มีไฟล์ใหม่ใน LINE',
      count > 0 ? 'success' : 'info'
    );
  }

  // ==========================================================================
  // 7. บันทึกทับยอด (saveSummaryBatch) และส่งออก CSV (exportSummaryCSV)
  // ==========================================================================
  function saveSummaryBatch(onCompleteCallback) {
    const formDef = getActiveSummaryFormDef();

    // ส่งต่อไปยังโมดูลเฉพาะทางเดิม (1.2, เอกสาร 1-1, เอกสาร 1-2)
    if (formDef.key === 'FORM_1_2' && typeof saveForm12InlineRoster === 'function') {
      saveForm12InlineRoster(onCompleteCallback);
      return;
    }
    if (formDef.key === 'FORM_TAMBON' && typeof saveFormTambonInline === 'function') {
      saveFormTambonInline(onCompleteCallback);
      return;
    }
    if (formDef.key === 'FORM_WORKGROUP' && typeof saveFormWorkgroupInline === 'function') {
      saveFormWorkgroupInline(onCompleteCallback);
      return;
    }
    // ส่งต่อไปยังเครื่องยนต์กลางเอกสารโครงการฯ (JS_Project_Forms.html)
    if (isProjectDetailFormDef(formDef) && typeof saveProjectFormInline === 'function') {
      saveProjectFormInline(onCompleteCallback);
      return;
    }

    const reportPeriod = getElVal('summaryReportPeriod', '').trim();
    const targetUnits = getTargetUnitsForFormJS(formDef.key);
    const periodKey = (formDef.periodMode === 'SEMI_ANNUAL') ? STATE.summarySemiPeriod : '';

    const rows = targetUnits.map(bName => {
      const rawDraft = STATE.summaryDraft[bName] || {};
      const d = Object.assign({}, rawDraft);
      const isZero = Boolean(rawDraft._zeroReport);
      if (isZero) d._zeroReport = true;
      else delete d._zeroReport;

      (formDef.columns || []).forEach(c => {
        if (c.type === 'computed') d[c.key] = computeSummaryColumnValue(d, c);
        else if (isNumericSummaryCol(c.type)) d[c.key] = parseCleanSummaryNum(d[c.key]);
        else d[c.key] = String(d[c.key] || '').trim();
      });

      let summaryText = '';
      if (isZero) {
        summaryText = 'ไม่มีเหตุ (รายงานเป็น 0)';
      } else if (formDef.key === 'OTHER') {
        const title = d.docTitle || '(ไม่ระบุชื่อเรื่อง)';
        summaryText = title + (d.docCount ? ` (${d.docCount} ฉบับ)` : '') + (d.fileLink ? ' [มีลิงก์]' : '');
      } else if (formDef.key === 'FORM_5') {
        summaryText = `รวม ${Number(d.total || 0).toLocaleString()} โพสต์` + (d.topDivision ? ` • หน่วยโพสต์สูงสุด: ${d.topDivision}` : '');
      } else if (formDef.key === 'FORM_3') {
        summaryText = `รับแจ้งรวม ${Number(d.total || 0).toLocaleString()} เรื่อง • แก้ไขแล้ว ${Number(d.resolved || 0).toLocaleString()} เรื่อง`;
      } else {
        const pKey = formDef.primaryMetricKey || 'total';
        summaryText = `รวมทั้งสิ้น ${Number(d[pKey] || 0).toLocaleString()} ${formDef.unit || ''}`.trim();
      }

      return { bureauName: bName, data: d, summaryText, refDocId: '-' };
    });

    const columnsMeta = (formDef.columns || []).map(c => ({
      key: c.key,
      group: c.group || '',
      label: c.label,
      type: c.type
    }));

    const payload = {
      formKey: formDef.key,
      periodKey: periodKey,
      formTitle: formDef.title,
      reportPeriod: reportPeriod,
      rows: rows,
      columnsMeta: columnsMeta
    };

    const btn = document.getElementById('summarySaveBtn');
    const origBtnText = btn ? btn.textContent : '💾 บันทึกทับยอด';
    if (btn) { btn.disabled = true; btn.textContent = 'กำลังบันทึก...'; }

    const storageKey = getActiveSummaryStorageKey(formDef);

    if (IS_GAS) {
      google.script.run
        .withSuccessHandler(res => {
          if (btn) { btn.disabled = false; btn.textContent = origBtnText; }
          if (res && res.success) {
            const targetStorageKey = res.storageFormKey || storageKey;
            if (res.bureauSummariesForForm) {
              STATE.bureauSummaries[targetStorageKey] = res.bureauSummariesForForm;
            } else {
              if (!STATE.bureauSummaries[targetStorageKey]) STATE.bureauSummaries[targetStorageKey] = {};
              rows.forEach(r => {
                STATE.bureauSummaries[targetStorageKey][r.bureauName] = {
                  updatedAt: res.timestamp || '',
                  reportPeriod: reportPeriod,
                  data: r.data
                };
              });
            }
            initSummaryDraft();
            renderSummaryView();
            showToast(res.message, 'success');
            if (typeof onCompleteCallback === 'function') {
              onCompleteCallback(true);
            } else {
              loadAppData(false, true);
            }
          } else {
            showToast('บันทึกไม่สำเร็จ: ' + (res && res.message ? res.message : ''), 'error');
            if (typeof onCompleteCallback === 'function') onCompleteCallback(false);
          }
        })
        .withFailureHandler(err => {
          if (btn) { btn.disabled = false; btn.textContent = origBtnText; }
          showToast('เกิดข้อผิดพลาด: ' + err.message, 'error');
          if (typeof onCompleteCallback === 'function') onCompleteCallback(false);
        })
        .saveBureauSummariesBatch(payload);
    } else {
      setTimeout(() => {
        if (btn) { btn.disabled = false; btn.textContent = origBtnText; }
        if (!STATE.bureauSummaries[storageKey]) STATE.bureauSummaries[storageKey] = {};
        const nowStr = new Date().toLocaleDateString('th-TH') + ' ' + new Date().toTimeString().slice(0, 8);
        rows.forEach(r => {
          const oldObj = STATE.bureauSummaries[storageKey][r.bureauName];
          const hasVal = Boolean(r.data._zeroReport) || Object.values(r.data).some(v => {
            if (typeof v === 'boolean') return v === true;
            if (typeof v === 'number') return v !== 0;
            return String(v || '').trim() !== '';
          });
          if (!oldObj && !hasVal) return;
          if (oldObj && JSON.stringify(oldObj.data) === JSON.stringify(r.data)) return;
          STATE.demoRevisions.unshift({
            updatedAt: nowStr,
            formKey: storageKey,
            bureauName: r.bureauName,
            refDocId: '-',
            actionType: oldObj ? 'อัปเดตทับยอดเดิม' : 'บันทึกยอดใหม่',
            oldSummary: oldObj ? 'ยอดเดิมก่อนบันทึกทับ' : '(ไม่มีข้อมูลเดิม)',
            newSummary: r.summaryText
          });
          STATE.bureauSummaries[storageKey][r.bureauName] = {
            updatedAt: nowStr,
            reportPeriod: reportPeriod,
            data: r.data
          };
        });
        initSummaryDraft();
        renderSummaryView();
        showToast('บันทึกทับข้อมูลสรุปเรียบร้อยแล้ว (โหมดทดสอบ)', 'success');
        if (typeof onCompleteCallback === 'function') onCompleteCallback(true);
      }, 160);
    }
  }

  /**
   * ส่งออกข้อมูลหน้าสรุปเป็นไฟล์ CSV (รองรับภาษาไทย BOM เปิดใน Excel ไม่เพี้ยน)
   */
  function exportSummaryCSV() {
    const formDef = getActiveSummaryFormDef();

    if (formDef.key === 'FORM_1_2' && typeof exportForm12RosterCSV === 'function') {
      exportForm12RosterCSV();
      return;
    }
    if (formDef.key === 'FORM_TAMBON' && typeof exportFormTambonCSV === 'function') {
      exportFormTambonCSV();
      return;
    }
    if (formDef.key === 'FORM_WORKGROUP' && typeof exportFormWorkgroupCSV === 'function') {
      exportFormWorkgroupCSV();
      return;
    }
    if (isProjectDetailFormDef(formDef) && typeof exportProjectFormCSV === 'function') {
      exportProjectFormCSV();
      return;
    }

    const reportPeriod = getElVal('summaryReportPeriod', '').trim() || '-';
    const csvCell = (v) => '"' + String(v != null ? v : '').replace(/"/g, '""') + '"';
    const targetUnits = getTargetUnitsForFormJS(formDef.key);

    const cols = formDef.columns || [];
    const headers = ['ลำดับ', 'บช./ภ./หน่วย', 'รอบรายงาน', ...cols.map(c => c.label), 'สถานะรายงาน'];
    const csvRows = [headers.map(csvCell).join(',')];

    const totals = cols.map(() => 0);
    const nonEmpty = cols.map(() => 0);

    targetUnits.forEach((bName, idx) => {
      const d = STATE.summaryDraft[bName] || {};
      const vals = cols.map((c, cIdx) => {
        if (isNumericSummaryCol(c.type)) {
          const v = (c.type === 'computed') ? computeSummaryColumnValue(d, c) : parseCleanSummaryNum(d[c.key]);
          totals[cIdx] += v;
          return v;
        }
        const s = String(d[c.key] || '').trim();
        if (s) nonEmpty[cIdx]++;
        return csvCell(s);
      });
      const statusTxt = d._isNA ? 'N/A' : (d._zeroReport ? 'ไม่มีเหตุ (0)' : (hasBureauMeaningfulData(bName, formDef) ? 'รายงานแล้ว' : 'ยังไม่บันทึก'));
      csvRows.push([idx + 1, csvCell(bName), csvCell(reportPeriod), ...vals, csvCell(statusTxt)].join(','));
    });

    const totalCells = cols.map((c, i) => {
      if (isNumericSummaryCol(c.type)) return totals[i];
      if (c.type === 'link') return csvCell(`มีลิงก์ ${nonEmpty[i]}/${targetUnits.length} หน่วย`);
      if (c.type === 'division') return csvCell(`ระบุหน่วยเด่น ${nonEmpty[i]}/${targetUnits.length} หน่วย`);
      return csvCell(nonEmpty[i] > 0 ? `บันทึกแล้ว ${nonEmpty[i]} หน่วย` : '-');
    });

    csvRows.push(['', csvCell('รวมทั้ง ' + STATE.orgName), '', ...totalCells, ''].join(','));

    const blob = new Blob(['\uFEFF' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `สรุป_${formDef.key}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('ส่งออกไฟล์ Excel (CSV) เรียบร้อยแล้ว', 'success');
  }
