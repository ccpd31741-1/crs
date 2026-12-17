/**
   * ==========================================================================
   * ระบบรวบรวมไฟล์และติดตามการรายงาน ชมส. ปีงบประมาณ พ.ศ. 2570
   * ไฟล์ฝั่งหน้าเว็บที่ 10 (เครื่องยนต์กลางเอกสารโครงการฯ): JS_Project_Forms.html
   * เรียกใช้ต่อจาก JS_Form_Workgroup.html ผ่าน <?!= include('JS_Project_Forms'); ?>
   * หน้าที่:
   *   1. โหลดรายละเอียดเอกสารโครงการฯ แบบ Lazy Loading แยกรอบ (INIT / 6M / 12M)
   *   2. สร้างหน้าจอกรอกข้อมูลครบทั้ง 4 โครงสร้าง (ครอบคลุม 15 แบบฟอร์มโครงการฯ ใหม่):
   *      - TABLE_LIST: เอกสาร 2, 4-2, 5, 7, 8 (รพ.ตร.), 9-2, 9-3, 11-2, 12.1, 12.2, 12.3
   *      - DUAL_TABLE: เอกสาร 11-1 (2 ตารางย่อย: ตร.เกษียณฯ 6 หน้าที่ + ภาคีเครือข่ายฯ 4 หน้าที่)
   *      - FIXED_ROWS: เอกสาร 13 (4 โครงการตรวจติดตาม) และ เอกสาร 18-5 (5 กิจกรรมชายแดน)
   *      - FIXED_DOC10: เอกสาร 10 (ผลการปฏิบัติงาน ชมส. 8 กิจกรรมครบทุกช่องย่อย)
   *   3. รองรับปุ่มเติมรายชื่อ บก./ภ.จว. ทั้งหมดใน 1 คลิก, ดึงยอดรอบ 6 เดือนมาตั้งต้นรอบ 12 เดือน,
   *      ปุ่ม N/A (ไม่มีพื้นที่), วาง Ctrl+V จาก Excel, กด Enter/↑↓ เลื่อนแถว และเช็กหลักฐานแนบ
   *   4. จัดหัวกระดาษมาตรฐานสำหรับพิมพ์ A4 (มุมขวาบนเลขเอกสาร, ช่องติ๊กรอบ 6/12 เดือน, หมายเหตุท้ายฟอร์ม)
   *   5. บันทึกข้อมูลส่ง GS_05_Project_Forms.gs, ซิงก์ KPI/กราฟสด และส่งออก CSV ภาษาไทย (UTF-8 BOM)
   * ==========================================================================
   */

  // ติดตามสถานะการโหลดแบบ Lazy Loading เพื่อไม่ให้ยิงคำขอซ้ำซ้อน
  const projectLoadingSlots = {};

  // ==========================================================================
  // 1. ตัวช่วยจัดการคีย์รอบ, หน่วยที่กำลังเปิด และโครงสร้าง Draft
  // ==========================================================================
  function getProjectPeriodKeyForForm(formDef) {
    if (formDef && formDef.periodMode === 'SEMI_ANNUAL') {
      return (STATE.summarySemiPeriod === '12M') ? '12M' : '6M';
    }
    return 'INIT';
  }

  function getProjectSlotKey(formKey, periodKey) {
    return `${formKey}__${periodKey || 'INIT'}`;
  }

  function getProjectDraftKey(formKey, periodKey, unitName) {
    return `${formKey}__${periodKey || 'INIT'}__${unitName}`;
  }

  function getActiveProjectUnit(formDef) {
    const targetUnits = getTargetUnitsForFormJS(formDef.key);
    const cur = STATE.projectActiveUnit && STATE.projectActiveUnit[formDef.key];
    if (cur && targetUnits.includes(cur)) return cur;
    const first = targetUnits[0] || 'บช.น.';
    if (!STATE.projectActiveUnit) STATE.projectActiveUnit = {};
    STATE.projectActiveUnit[formDef.key] = first;
    return first;
  }

  function createBlankRowForCols(detailCols) {
    const row = {};
    (detailCols || []).forEach(c => {
      if (c.type === 'number' || c.type === 'decimal' || c.type === 'computed') row[c.key] = 0;
      else row[c.key] = '';
    });
    return row;
  }

  function buildInitialPayloadForForm(formDef, savedPayload) {
    const p = savedPayload || {};
    const mode = formDef.detailMode;

    if (mode === 'DUAL_TABLE') {
      const pRows = Array.isArray(p.primaryRows) && p.primaryRows.length
        ? p.primaryRows.map(r => Object.assign(createBlankRowForCols(formDef.detailColumns), r))
        : [createBlankRowForCols(formDef.detailColumns), createBlankRowForCols(formDef.detailColumns)];
      const sRows = Array.isArray(p.secondaryRows) && p.secondaryRows.length
        ? p.secondaryRows.map(r => Object.assign(createBlankRowForCols(formDef.secondaryDetailColumns), r))
        : [createBlankRowForCols(formDef.secondaryDetailColumns), createBlankRowForCols(formDef.secondaryDetailColumns)];
      return { primaryRows: pRows, secondaryRows: sRows };
    }

    if (mode === 'FIXED_DOC10') {
      const rawF = p.fields || {};
      const fields = {};
      (formDef.fixedRows || []).forEach(fr => {
        (fr.fields || []).forEach(fd => {
          if (fd.type === 'number' || fd.type === 'decimal') {
            fields[fd.key] = Number(rawF[fd.key] || 0) || 0;
          } else {
            fields[fd.key] = rawF[fd.key] != null ? String(rawF[fd.key]) : '';
          }
        });
      });
      return { fields };
    }

    if (mode === 'FIXED_ROWS') {
      const byId = {};
      (Array.isArray(p.rows) ? p.rows : []).forEach(r => { if (r && r.id) byId[r.id] = r; });
      const rows = (formDef.fixedRows || []).map(fr => {
        const src = byId[fr.id] || {};
        const out = { id: fr.id, no: fr.no, label: fr.label };
        (formDef.detailColumns || []).forEach(c => {
          if (c.type === 'number' || c.type === 'decimal') out[c.key] = Number(src[c.key] || 0) || 0;
          else out[c.key] = src[c.key] != null ? String(src[c.key]) : '';
        });
        return out;
      });
      return { rows };
    }

    // TABLE_LIST
    const existingRows = Array.isArray(p.rows) ? p.rows : [];
    const rows = existingRows.length
      ? existingRows.map(r => Object.assign(createBlankRowForCols(formDef.detailColumns), r))
      : [createBlankRowForCols(formDef.detailColumns), createBlankRowForCols(formDef.detailColumns)];
    return { rows };
  }

  function ensureProjectDraft(formDef, periodKey, unitName) {
    const slotKey = getProjectSlotKey(formDef.key, periodKey);
    const dKey = getProjectDraftKey(formDef.key, periodKey, unitName);
    if (!STATE.projectDrafts) STATE.projectDrafts = {};
    if (STATE.projectDrafts[dKey]) return STATE.projectDrafts[dKey];

    const slotCache = (STATE.projectDetailsCache && STATE.projectDetailsCache[slotKey]) ? STATE.projectDetailsCache[slotKey] : {};
    const savedRec = slotCache[unitName] || null;
    const savedEv = (savedRec && savedRec.evidence) ? savedRec.evidence : {};

    STATE.projectDrafts[dKey] = {
      isNA: Boolean(savedRec && savedRec.isNA),
      evidence: {
        checked: Boolean(savedEv.checked),
        link: String(savedEv.link || ''),
        note: String(savedEv.note || '')
      },
      payload: buildInitialPayloadForForm(formDef, savedRec ? savedRec.payload : null)
    };
    return STATE.projectDrafts[dKey];
  }

  function markProjectDraftDirty(formKey, periodKey, unitName) {
    const dKey = getProjectDraftKey(formKey, periodKey, unitName);
    if (!STATE.projectDirty) STATE.projectDirty = {};
    STATE.projectDirty[dKey] = true;
    const formDef = getFormSchemaByKey(formKey);
    const activeUnit = formDef ? getActiveProjectUnit(formDef) : unitName;
    updateProjectDirtyIndicatorsUI(formDef, periodKey, activeUnit);
  }

  /**
   * คืนรายชื่อหน่วยงานทั้งหมดที่มีการแก้ไขค้างอยู่ (ติดจุดสีเหลือง) ในแบบฟอร์มและรอบที่เปิดอยู่
   */
  function getDirtyProjectUnitsForForm(formKey, periodKeyOpt) {
    if (!STATE.projectDirty) return [];
    const formDef = getFormSchemaByKey(formKey);
    const pk = periodKeyOpt || getProjectPeriodKeyForForm(formDef);
    const targetUnits = getTargetUnitsForFormJS(formKey);
    return targetUnits.filter(uName =>
      Boolean(STATE.projectDirty[getProjectDraftKey(formKey, pk, uName)])
    );
  }

  /**
   * อัปเดตป้ายแจ้งเตือนจำนวนหน่วยที่ค้างบันทึก และข้อความบนปุ่มบันทึก (ทั้งปุ่มบนและปุ่มในฟอร์ม)
   */
  function updateProjectDirtyIndicatorsUI(formDef, periodKey, activeUnit) {
    if (!formDef) return;
    const dirtyUnits = getDirtyProjectUnitsForForm(formDef.key, periodKey);
    const dirtyCount = dirtyUnits.length;

    const badge = document.getElementById('projDirtyBadge');
    if (badge) {
      if (dirtyCount > 1) {
        badge.textContent = `ค้างบันทึก ${dirtyCount} หน่วย (${dirtyUnits.join(', ')})`;
        badge.classList.remove('hidden');
      } else if (dirtyCount === 1) {
        badge.textContent = (dirtyUnits[0] === activeUnit)
          ? 'มีการแก้ไข (ยังไม่บันทึก)'
          : `ค้างบันทึก 1 หน่วย (${dirtyUnits[0]})`;
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
    }

    const inBtn = document.getElementById('projInlineSaveBtn');
    if (inBtn && !inBtn.disabled) {
      inBtn.textContent = dirtyCount > 1
        ? `💾 บันทึกทั้งหมด (${dirtyCount} หน่วย)`
        : (dirtyCount === 1
          ? `💾 บันทึกข้อมูล (${dirtyUnits[0]})`
          : `💾 บันทึกข้อมูล (${activeUnit})`);
    }

    const topBtn = document.getElementById('summarySaveBtn');
    if (topBtn && !topBtn.disabled) {
      const labelBase = formDef.docNo || formDef.short;
      topBtn.textContent = dirtyCount > 1
        ? `💾 บันทึก${labelBase} (${dirtyCount} หน่วย)`
        : (dirtyCount === 1
          ? `💾 บันทึก${labelBase} (${dirtyUnits[0]})`
          : `💾 บันทึก${labelBase} (${activeUnit})`);
    }
  }

  // ==========================================================================
  // 2. Unsaved Guard Integration (เรียกใช้โดย JS_04_Summary_Engine.html)
  // ==========================================================================
  function hasUnsavedProjectFormChanges(formKey) {
    if (!STATE.projectDirty) return false;
    const def = getFormSchemaByKey(formKey);
    const pk = getProjectPeriodKeyForForm(def);
    const prefix = `${formKey}__${pk}__`;
    return Object.keys(STATE.projectDirty).some(k => k.startsWith(prefix) && STATE.projectDirty[k]);
  }

  function discardUnsavedProjectFormChanges(formKey) {
    const def = getFormSchemaByKey(formKey);
    const pk = getProjectPeriodKeyForForm(def);
    const prefix = `${formKey}__${pk}__`;
    if (STATE.projectDrafts) {
      Object.keys(STATE.projectDrafts).forEach(k => { if (k.startsWith(prefix)) delete STATE.projectDrafts[k]; });
    }
    if (STATE.projectDirty) {
      Object.keys(STATE.projectDirty).forEach(k => { if (k.startsWith(prefix)) delete STATE.projectDirty[k]; });
    }
  }

  // ==========================================================================
  // 3. Lazy Loading ข้อมูลรายละเอียดจากเซิร์ฟเวอร์ (getProjectFormDetails)
  // ==========================================================================
  function fetchProjectDetailsSlot(formKey, periodKey, onDone) {
    const slotKey = getProjectSlotKey(formKey, periodKey);
    if (STATE.projectDetailsCache && STATE.projectDetailsCache[slotKey]) {
      if (typeof onDone === 'function') onDone(STATE.projectDetailsCache[slotKey]);
      return;
    }

    if (projectLoadingSlots[slotKey]) return;
    projectLoadingSlots[slotKey] = true;

    if (!IS_GAS) {
      setTimeout(() => {
        delete projectLoadingSlots[slotKey];
        if (!STATE.projectDetailsCache) STATE.projectDetailsCache = {};
        STATE.projectDetailsCache[slotKey] = buildDemoSlotDetails(formKey, periodKey);
        if (typeof onDone === 'function') onDone(STATE.projectDetailsCache[slotKey]);
        else if (STATE.activeTab === 'SUMMARY' && STATE.summaryFormKey === formKey) renderSummaryView();
      }, 150);
      return;
    }

    google.script.run
      .withSuccessHandler(res => {
        delete projectLoadingSlots[slotKey];
        if (!STATE.projectDetailsCache) STATE.projectDetailsCache = {};
        if (res && res.success) {
          STATE.projectDetailsCache[slotKey] = res.units || {};
          if (typeof onDone === 'function') onDone(STATE.projectDetailsCache[slotKey]);
          else if (STATE.activeTab === 'SUMMARY' && STATE.summaryFormKey === formKey) renderSummaryView();
        } else {
          STATE.projectDetailsCache[slotKey] = {};
          showToast('โหลดรายละเอียดแบบฟอร์มไม่สำเร็จ: ' + (res && res.message ? res.message : ''), 'error');
          if (typeof onDone === 'function') onDone({});
          else if (STATE.activeTab === 'SUMMARY' && STATE.summaryFormKey === formKey) renderSummaryView();
        }
      })
      .withFailureHandler(err => {
        delete projectLoadingSlots[slotKey];
        showToast('เชื่อมต่อฐานข้อมูลรายละเอียดไม่สำเร็จ: ' + err.message, 'error');
        if (typeof onDone === 'function') onDone(null);
      })
      .getProjectFormDetails(formKey, periodKey);
  }

  /**
   * ข้อมูลตัวอย่างสำหรับโหมดทดสอบ Preview นอก Google Apps Script
   */
  function buildDemoSlotDetails(formKey, periodKey) {
    if (formKey === 'DOC_10' && periodKey === '6M') {
      return {
        'บช.น.': {
          isNA: false,
          evidence: { checked: true, link: 'https://drive.google.com', note: 'แนบครบกิจกรรมละ 4 ภาพ' },
          payload: {
            fields: {
              planStatus: 'ครบ', budgetDate: '15 พ.ย. 69', budgetAmount: 850000,
              stationsInBureau: 88, copVillages: 48, copTimes: 96, copCitizens: 3420,
              trainedOfficers: 1250, dareTimes: 42, dareStudents: 5600,
              cptedTimes: 26, cptedCitizens: 1890, guardCompanies: 18, guardPersons: 420
            }
          },
          updatedAt: '15/12/2026 11:40:00'
        }
      };
    }
    if (formKey === 'DOC_12_1' && periodKey === '6M') {
      return {
        'ภ.4': {
          isNA: false,
          evidence: { checked: true, link: 'https://drive.google.com', note: 'แนบตัวอย่าง MOU 5 ตัวอย่าง' },
          payload: {
            rows: [
              { unitName: 'ภ.จว.ขอนแก่น', mouTarget: 60, mouDone: 52, projectCount: 18, budgetRequested: 2250000, budgetReceived: 1780000, materialRequested: 'กล้อง CCTV 20 ตัว', materialReceived: 'กล้อง CCTV 15 ตัว', obstacles: '-' },
              { unitName: 'ภ.จว.อุดรธานี', mouTarget: 60, mouDone: 46, projectCount: 16, budgetRequested: 2000000, budgetReceived: 1400000, materialRequested: 'เสื้อสะท้อนแสง 100 ตัว', materialReceived: 'เสื้อสะท้อนแสง 100 ตัว', obstacles: 'รอเบิกจ่ายไตรมาส 2' }
            ]
          },
          updatedAt: '15/12/2026 13:15:00'
        }
      };
    }
    if (formKey === 'DOC_18_5' && periodKey === '6M') {
      return {
        'บช.น.': { isNA: true, evidence: { checked: false, link: '', note: '' }, payload: { rows: [] }, updatedAt: '15/12/2026 13:20:00' }
      };
    }
    return {};
  }

  // ==========================================================================
  // 4. วาดพื้นที่กรอกรายละเอียดหลัก (renderProjectFormInlineWorkspace)
  // ==========================================================================
  function renderProjectFormInlineWorkspace(panel, formDef) {
    if (!panel || !formDef) return;

    const fk = formDef.key;
    const pk = getProjectPeriodKeyForForm(formDef);
    const slotKey = getProjectSlotKey(fk, pk);

    // โหลดข้อมูลรายละเอียดจากเซิร์ฟเวอร์ครั้งแรก (Lazy Loading)
    if (!STATE.projectDetailsCache || !STATE.projectDetailsCache[slotKey]) {
      panel.innerHTML = `
        <div class="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2 shadow-xs">
          <div class="text-3xl animate-pulse">⏳</div>
          <p class="text-sm font-bold text-navy-900">กำลังโหลดข้อมูลรายละเอียด ${escapeHtml(formDef.short)}...</p>
          <p class="text-xs text-slate-400">โหลดเฉพาะแบบฟอร์มที่เปิดใช้งานเพื่อความรวดเร็ว (Lazy Loading)</p>
        </div>`;
      fetchProjectDetailsSlot(fk, pk);
      return;
    }

    const targetUnits = getTargetUnitsForFormJS(fk);
    const activeUnit = getActiveProjectUnit(formDef);
    const draft = ensureProjectDraft(formDef, pk, activeUnit);
    const dirtyUnits = getDirtyProjectUnitsForForm(fk, pk);
    const hasAnyDirty = dirtyUnits.length > 0;
    const dirtyBadgeText = dirtyUnits.length > 1
      ? `ค้างบันทึก ${dirtyUnits.length} หน่วย (${dirtyUnits.join(', ')})`
      : (dirtyUnits.length === 1
        ? (dirtyUnits[0] === activeUnit ? 'มีการแก้ไข (ยังไม่บันทึก)' : `ค้างบันทึก 1 หน่วย (${dirtyUnits[0]})`)
        : 'มีการแก้ไข (ยังไม่บันทึก)');
    const saveBtnLabel = dirtyUnits.length > 1
      ? `💾 บันทึกทั้งหมด (${dirtyUnits.length} หน่วย)`
      : (dirtyUnits.length === 1
        ? `💾 บันทึกข้อมูล (${dirtyUnits[0]})`
        : `💾 บันทึกข้อมูล (${activeUnit})`);
    const slotCache = STATE.projectDetailsCache[slotKey] || {};
    const savedRec = slotCache[activeUnit] || null;
    const divOptions = (STATE.bureauDivisions && STATE.bureauDivisions[activeUnit]) ? STATE.bureauDivisions[activeUnit] : [];

    // 1) แถบเลือกหน่วยงานเป้าหมาย (10 บช., ภ.2-9, 13 หน่วยฝึกฯ หรือ รพ.ตร.)
    const unitTabsHtml = targetUnits.map(uName => {
      const isAct = (uName === activeUnit);
      const uDirty = Boolean(STATE.projectDirty && STATE.projectDirty[getProjectDraftKey(fk, pk, uName)]);
      const uRec = slotCache[uName];
      const uIdx = (STATE.projectStatusIndex && STATE.projectStatusIndex[slotKey]) ? STATE.projectStatusIndex[slotKey][uName] : null;
      const uIsNA = Boolean((uRec && uRec.isNA) || (uIdx && uIdx.isNA));
      const uHasData = Boolean((uRec && !uRec.isNA && (uIdx ? uIdx.hasData : true)) || (uIdx && uIdx.hasData && !uIsNA));

      const dot = uDirty
        ? '<span class="ml-1 inline-block w-2 h-2 rounded-full bg-amber-400" title="ยังไม่บันทึก"></span>'
        : (uIsNA
          ? '<span class="ml-1 text-[10px] opacity-75">N/A</span>'
          : (uHasData ? '<span class="ml-1 text-[10px] text-emerald-500 font-extrabold">✓</span>' : ''));

      const cls = isAct
        ? 'bg-navy-700 text-white border-navy-700 shadow-xs'
        : (uHasData ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-300' : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300');

      return `<button type="button" onclick="selectProjectUnit('${escapeJs(fk)}','${escapeJs(uName)}')" class="px-3 py-1.5 rounded-xl text-xs font-bold border transition flex items-center ${cls}">${escapeHtml(uName)}${dot}</button>`;
    }).join('');

    // 2) ปุ่มเครื่องมือช่วยกรอกด่วนเฉพาะฟอร์ม
    const autoFillBtnHtml = (formDef.supportsAutoFillDivisions && divOptions.length > 0 && !draft.isNA)
      ? `<button type="button" onclick="autoFillProjectDivisions('${escapeJs(fk)}')"
          class="px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition"
          title="สร้างแถวรายชื่อ บก./ภ.จว. ทั้งหมดในสังกัด ${escapeHtml(activeUnit)} ให้อัตโนมัติ">
          ⚡ เติมรายชื่อ ${divOptions.length} บก./ภ.จว. ของ ${escapeHtml(activeUnit)}
        </button>`
      : '';

    const copy6MBtnHtml = (formDef.periodMode === 'SEMI_ANNUAL' && pk === '12M' && !draft.isNA)
      ? `<button type="button" onclick="copyProject6MTo12M('${escapeJs(fk)}')"
          class="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 transition"
          title="ดึงข้อมูลรอบ 6 เดือนของหน่วยนี้มาตั้งต้นในรอบ 12 เดือนเพื่อแก้ไข/บวกเพิ่มต่อได้เลย">
          📋 ดึงข้อมูลรอบ 6 เดือนมาตั้งต้น
        </button>`
      : '';

    const naBtnHtml = formDef.allowNA
      ? `<button type="button" onclick="toggleProjectUnitNA('${escapeJs(fk)}')"
          class="px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
            draft.isNA
              ? 'bg-slate-700 text-white border-slate-700'
              : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
          }">
          ${draft.isNA ? '✓ ไม่มีพื้นที่ / ไม่เกี่ยวข้อง (N/A) — คลิกเพื่อยกเลิก' : '⚪ กด N/A (ไม่มีพื้นที่/ไม่เกี่ยวข้อง)'}
        </button>`
      : '';

    // 3) หัวกระดาษราชการสำหรับพิมพ์ A4 (ซ่อนบนหน้าจอ แสดงเฉพาะตอนสั่งพิมพ์)
    const printPeriodHtml = (formDef.periodMode === 'SEMI_ANNUAL')
      ? `<div class="mt-1 text-xs">
           ${pk === '6M' ? '☑' : '☐'} รอบ ๖ เดือน (ระหว่างวันที่ ๑ ต.ค.๖๙–๓๑ มี.ค.๗๐) &nbsp;&nbsp;&nbsp;
           ${pk === '12M' ? '☑' : '☐'} รอบ ๑๒ เดือน (ระหว่างวันที่ ๑ ต.ค.๖๙–๓๐ ก.ย.๗๐)
         </div>`
      : '';

    const printHeaderHtml = `
      <div class="hidden print:block text-center mb-3 pb-2 border-b border-slate-300">
        <div class="text-right text-xs font-bold">${escapeHtml(formDef.docNo || '')}</div>
        <div class="text-sm font-bold text-slate-900 mt-1">${escapeHtml(formDef.title)}</div>
        <div class="text-xs font-semibold mt-0.5">หน่วยงาน ${escapeHtml(activeUnit)}</div>
        ${printPeriodHtml}
      </div>`;

    // 4) เนื้อหาตารางกรอกข้อมูลตาม detailMode (หรือกล่องแจ้ง N/A)
    let editorBodyHtml = '';
    if (draft.isNA) {
      editorBodyHtml = `
        <div class="p-8 text-center bg-slate-50 space-y-2">
          <div class="text-3xl">⚪</div>
          <p class="text-sm font-bold text-slate-700">หน่วย "${escapeHtml(activeUnit)}" ถูกกำหนดเป็น ไม่มีพื้นที่ / ไม่เกี่ยวข้อง (N/A)</p>
          <p class="text-xs text-slate-500">ระบบจะนับสถานะเป็นรายงานเรียบร้อยแล้วโดยไม่ขึ้นแจ้งเตือนค้างส่ง กรุณากดปุ่ม <b>💾 บันทึก</b> เพื่อยืนยัน</p>
        </div>`;
    } else if (formDef.detailMode === 'TABLE_LIST') {
      editorBodyHtml = buildProjectTableListHtml(formDef, pk, activeUnit, draft.payload.rows || [], formDef.detailColumns || [], 'rows', divOptions);
    } else if (formDef.detailMode === 'DUAL_TABLE') {
      editorBodyHtml = `
        <div class="space-y-5 p-3 sm:p-4 bg-slate-50/50">
          <div class="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
            <div class="px-3.5 py-2 bg-navy-800 text-white flex items-center justify-between gap-2">
              <span class="text-xs font-bold">${escapeHtml(formDef.primaryTableTitle || 'ตารางที่ 1')}</span>
              <button type="button" onclick="addProjectTableRow('${escapeJs(fk)}','primaryRows')" class="no-print px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-bold transition">+ เพิ่มแถว</button>
            </div>
            ${buildProjectTableListHtml(formDef, pk, activeUnit, draft.payload.primaryRows || [], formDef.detailColumns || [], 'primaryRows', divOptions, true)}
          </div>
          <div class="bg-white rounded-xl border border-indigo-200 overflow-hidden shadow-2xs">
            <div class="px-3.5 py-2 bg-indigo-800 text-white flex items-center justify-between gap-2">
              <span class="text-xs font-bold">${escapeHtml(formDef.secondaryTableTitle || 'ตารางที่ 2')}</span>
              <button type="button" onclick="addProjectTableRow('${escapeJs(fk)}','secondaryRows')" class="no-print px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-bold transition">+ เพิ่มแถว</button>
            </div>
            ${buildProjectTableListHtml(formDef, pk, activeUnit, draft.payload.secondaryRows || [], formDef.secondaryDetailColumns || [], 'secondaryRows', divOptions, true)}
          </div>
        </div>`;
    } else if (formDef.detailMode === 'FIXED_ROWS') {
      editorBodyHtml = buildProjectFixedRowsHtml(formDef, pk, activeUnit, draft.payload.rows || []);
    } else if (formDef.detailMode === 'FIXED_DOC10') {
      editorBodyHtml = buildProjectDoc10Html(formDef, pk, activeUnit, draft.payload.fields || {});
    }

    // 5) แถบเช็กหลักฐานแนบ (ภาพถ่าย 4 ภาพ / ตัวอย่าง MOU 5 ตัวอย่าง) สำหรับแบบฟอร์มที่มี evidenceHint
    const evidenceBarHtml = (formDef.evidenceHint && !draft.isNA)
      ? buildProjectEvidenceBarHtml(formDef, activeUnit, draft.evidence)
      : '';

    // 6) ตารางสรุปภาพรวมทุกหน่วยเป้าหมาย (อยู่ด้านล่างเพื่อให้ดูเทียบกันครบทุก บช. ในหน้าเดียว)
    const overviewTableHtml = buildProjectOverviewSummaryHtml(formDef, pk, activeUnit);

    panel.innerHTML = `
      <div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        ${printHeaderHtml}

        <!-- ส่วนหัวการ์ดกรอกรายละเอียด -->
        <div class="px-4 py-3 bg-navy-900 text-white flex flex-wrap items-center justify-between gap-2 no-print">
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="px-2 py-0.5 rounded-md bg-amber-400 text-navy-900 text-[11px] font-extrabold">${escapeHtml(formDef.docNo || formDef.key)}</span>
              <h3 class="text-sm sm:text-base font-bold">${escapeHtml(formDef.title)}</h3>
            </div>
            <p class="text-[11px] text-blue-200 mt-0.5">
              กำลังบันทึกหน่วย: <b class="text-amber-200">${escapeHtml(activeUnit)}</b>
              ${formDef.periodMode === 'SEMI_ANNUAL' ? ' &bull; ' + escapeHtml(getPeriodLabelThaiJS(pk)) : ''}
              ${savedRec && savedRec.updatedAt ? ' &bull; อัปเดตล่าสุด ' + escapeHtml(savedRec.updatedAt) : ' &bull; ยังไม่เคยบันทึกในรอบนี้'}
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <span id="projDirtyBadge" class="${hasAnyDirty ? '' : 'hidden'} px-2.5 py-1 rounded-lg bg-amber-400 text-navy-900 text-xs font-extrabold">
              ${escapeHtml(dirtyBadgeText)}
            </span>
            <button id="projInlineSaveBtn" type="button" onclick="saveProjectFormInline()"
              class="px-4 py-1.5 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-white shadow-xs transition disabled:opacity-60">
              ${escapeHtml(saveBtnLabel)}
            </button>
          </div>
        </div>

        <!-- แถบเลือกหน่วยงานเป้าหมาย + ปุ่มช่วยกรอกด่วน -->
        <div class="px-4 py-3 bg-slate-50 border-b border-slate-200 space-y-2.5 no-print">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="text-xs font-bold text-slate-600 mr-1">เลือกหน่วย:</span>
            ${unitTabsHtml}
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70">
            <div class="flex flex-wrap items-center gap-1.5">
              ${autoFillBtnHtml}
              ${copy6MBtnHtml}
              ${naBtnHtml}
              ${(formDef.detailMode === 'TABLE_LIST' && !draft.isNA)
                ? `<button type="button" onclick="addProjectTableRow('${escapeJs(fk)}','rows')"
                    class="px-3 py-1.5 rounded-xl text-xs font-bold bg-navy-700 hover:bg-navy-800 text-white shadow-xs transition">
                    + เพิ่มแถวใหม่
                  </button>`
                : ''}
            </div>
            <span class="text-[11px] text-slate-500">
              💡 รองรับคัดลอกจาก Excel แล้วกด <b>Ctrl+V</b> วางลงช่องแรก &bull; กด <b>Enter / ↑↓</b> เลื่อนแถวได้ทันที
            </span>
          </div>
        </div>

        <!-- ตารางกรอกข้อมูลตามโครงสร้างแบบฟอร์ม -->
        ${editorBodyHtml}

        <!-- แถบเช็กหลักฐานแนบ (ภาพถ่าย / ตัวอย่าง MOU) -->
        ${evidenceBarHtml}

        ${formDef.evidenceHint
          ? `<div class="hidden print:block px-4 py-2 text-[11px] text-slate-700 border-t border-slate-200">${escapeHtml(formDef.evidenceHint)}</div>`
          : ''}
      </div>

      <!-- ตารางสรุปภาพรวมทุกหน่วยเป้าหมายด้านล่าง -->
      ${overviewTableHtml}
    `;

    // ซิงก์ข้อความปุ่มบันทึกด้านบนให้แสดงจำนวนหน่วยที่ค้างบันทึกตรงกัน
    updateProjectDirtyIndicatorsUI(formDef, pk, activeUnit);
  }

  // ==========================================================================
  // 5. ตัวสร้าง HTML ของตารางทั้ง 4 รูปแบบ (TABLE_LIST / DUAL_TABLE / FIXED_ROWS / FIXED_DOC10)
  // ==========================================================================

  /**
   * วาดตารางยืดหยุ่นแบบเพิ่ม/ลบแถว (รองรับหัวตาราง 2 ชั้น, computed, suggestDiffOf, Ctrl+V)
   */
  function buildProjectTableListHtml(formDef, periodKey, unitName, rows, detailCols, rowsProp, divOptions, embeddedOpt) {
    const fk = formDef.key;
    const listId = `dl-proj-${fk}-${rowsProp}`;
    const datalistHtml = `<datalist id="${listId}">${(divOptions || []).map(d => `<option value="${escapeHtml(d)}"></option>`).join('')}</datalist>`;

    const hasGroups = detailCols.some(c => c.group && String(c.group).trim() !== '');
    let theadHtml = '';

    if (hasGroups) {
      let r1 = '<th rowspan="2" class="px-2 py-2.5 text-center border border-white/15 w-11">ลำดับ</th>';
      let r2 = '';
      let i = 0;
      while (i < detailCols.length) {
        const grp = detailCols[i].group ? String(detailCols[i].group).trim() : '';
        if (grp) {
          let span = 1;
          while (i + span < detailCols.length && String(detailCols[i + span].group || '').trim() === grp) span++;
          r1 += `<th colspan="${span}" class="px-2 py-2 text-center border border-white/15 bg-navy-700">${escapeHtml(grp)}</th>`;
          for (let k = 0; k < span; k++) {
            r2 += `<th class="px-2 py-1.5 text-center border border-white/15 bg-navy-600 min-w-[95px]">${escapeHtml(detailCols[i + k].label)}</th>`;
          }
          i += span;
        } else {
          r1 += `<th rowspan="2" class="px-2 py-2 text-center border border-white/15 min-w-[110px]">${escapeHtml(detailCols[i].label)}</th>`;
          i++;
        }
      }
      r1 += '<th rowspan="2" class="px-2 py-2 text-center border border-white/15 w-10 no-print">ลบ</th>';
      theadHtml = `<tr class="bg-navy-800 text-white">${r1}</tr><tr class="text-blue-50 text-[11px]">${r2}</tr>`;
    } else {
      theadHtml = `
        <tr class="bg-navy-800 text-white">
          <th class="px-2 py-2.5 text-center border border-white/15 w-11">ลำดับ</th>
          ${detailCols.map(c => {
            const minW = (c.type === 'number' || c.type === 'decimal' || c.type === 'computed') ? 'min-w-[100px]' : (c.type === 'select' ? 'min-w-[130px]' : 'min-w-[145px]');
            return `<th class="px-2 py-2.5 text-center border border-white/15 ${minW}">${escapeHtml(c.label)}</th>`;
          }).join('')}
          <th class="px-2 py-2.5 text-center border border-white/15 w-10 no-print">ลบ</th>
        </tr>`;
    }

    const editableCols = detailCols.filter(c => c.type !== 'computed');
    const colTotals = detailCols.map(() => 0);

    const tbodyRowsHtml = rows.map((row, rIdx) => {
      const tds = detailCols.map((c, cAbsIdx) => {
        if (c.type === 'computed' && Array.isArray(c.diffOf) && c.diffOf.length >= 2) {
          const val = Math.max(0, (Number(row[c.diffOf[0]] || 0) || 0) - (Number(row[c.diffOf[1]] || 0) || 0));
          colTotals[cAbsIdx] += val;
          return `<td id="proj-comp-${rowsProp}-${rIdx}-${c.key}" class="px-2.5 py-2 text-right font-extrabold text-rose-700 bg-rose-50/40">${val.toLocaleString()}</td>`;
        }

        const eIdx = editableCols.findIndex(ec => ec.key === c.key);
        const commonNav = `data-pprop="${rowsProp}" data-ridx="${rIdx}" data-cidx="${eIdx}" onkeydown="onProjectCellKeyDown(event,'${escapeJs(rowsProp)}',${rIdx},${eIdx})" onpaste="onProjectCellPaste(event,'${escapeJs(fk)}','${escapeJs(rowsProp)}',${rIdx},${eIdx})"`;

        if (c.type === 'number' || c.type === 'decimal') {
          const v = Number(row[c.key] || 0) || 0;
          colTotals[cAbsIdx] += v;
          let hintBtn = '';
          if (Array.isArray(c.suggestDiffOf) && c.suggestDiffOf.length >= 2) {
            const sug = Math.max(0, (Number(row[c.suggestDiffOf[0]] || 0) || 0) - (Number(row[c.suggestDiffOf[1]] || 0) || 0));
            if (sug !== v && (Number(row[c.suggestDiffOf[0]] || 0) > 0)) {
              hintBtn = `<button type="button" onclick="applyProjectSuggestedCell('${escapeJs(fk)}','${escapeJs(rowsProp)}',${rIdx},'${escapeJs(c.key)}',${sug})" class="suggest-sum-btn no-print">≈ ${sug.toLocaleString()}</button>`;
            }
          }
          return `
            <td class="px-1.5 py-1.5 align-top">
              <input type="number" min="0" step="${c.type === 'decimal' ? '0.01' : '1'}" value="${v}" ${commonNav}
                oninput="onProjectTableCellInput('${escapeJs(fk)}','${escapeJs(rowsProp)}',${rIdx},'${escapeJs(c.key)}',this.value,'${c.type}')"
                class="summary-input w-full" />
              ${hintBtn}
            </td>`;
        }

        if (c.type === 'select') {
          const opts = Array.isArray(c.options) ? c.options : ['มี', 'ไม่มี'];
          const curVal = String(row[c.key] || '');
          return `
            <td class="px-1.5 py-1.5 align-top">
              <select ${commonNav}
                onchange="onProjectTableCellInput('${escapeJs(fk)}','${escapeJs(rowsProp)}',${rIdx},'${escapeJs(c.key)}',this.value,'select')"
                class="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs font-bold bg-white outline-none focus:ring-2 focus:ring-navy-600 ${curVal === 'มี' || curVal === 'ดำเนินการแล้ว' ? 'text-emerald-800 bg-emerald-50/40' : (curVal === 'ไม่มี' || curVal === 'ยังไม่ดำเนินการ' ? 'text-rose-700 bg-rose-50/40' : 'text-slate-700')}">
                <option value="">-- เลือก --</option>
                ${opts.map(op => `<option value="${escapeHtml(op)}" ${curVal === op ? 'selected' : ''}>${escapeHtml(op)}</option>`).join('')}
              </select>
            </td>`;
        }

        if (c.type === 'division') {
          return `
            <td class="px-1.5 py-1.5 align-top">
              <input type="text" list="${listId}" value="${escapeHtml(row[c.key] || '')}" placeholder="${escapeHtml(c.placeholder || 'เลือกหรือพิมพ์ บก./ภ.จว.')}" ${commonNav}
                oninput="onProjectTableCellInput('${escapeJs(fk)}','${escapeJs(rowsProp)}',${rIdx},'${escapeJs(c.key)}',this.value,'text')"
                class="summary-text-input font-semibold" />
            </td>`;
        }

        return `
          <td class="px-1.5 py-1.5 align-top">
            <input type="text" value="${escapeHtml(row[c.key] || '')}" placeholder="${escapeHtml(c.placeholder || '')}" ${commonNav}
              oninput="onProjectTableCellInput('${escapeJs(fk)}','${escapeJs(rowsProp)}',${rIdx},'${escapeJs(c.key)}',this.value,'text')"
              class="summary-text-input" />
          </td>`;
      }).join('');

      return `
        <tr class="hover:bg-slate-50/80 transition">
          <td class="px-2 py-2 text-center font-semibold text-slate-500">${rIdx + 1}</td>
          ${tds}
          <td class="px-1.5 py-1.5 text-center no-print">
            <button type="button" onclick="removeProjectTableRow('${escapeJs(fk)}','${escapeJs(rowsProp)}',${rIdx})"
              title="ลบแถวนี้" class="text-rose-400 hover:text-rose-600 font-bold text-base leading-none px-1">&times;</button>
          </td>
        </tr>`;
    }).join('');

    // แถวรวมด้านล่างตาราง (แสดงเฉพาะเมื่อมีคอลัมน์ตัวเลข)
    const hasNumeric = detailCols.some(c => c.type === 'number' || c.type === 'decimal' || c.type === 'computed');
    const tfootHtml = hasNumeric
      ? `<tr id="proj-tfoot-${rowsProp}" class="bg-navy-50 text-navy-900 font-extrabold border-t-2 border-navy-600/30">
           <td class="px-2 py-2.5 text-center">รวม</td>
           ${detailCols.map((c, idx) => {
             if (c.type === 'number' || c.type === 'decimal' || c.type === 'computed') {
               return `<td id="proj-tot-${rowsProp}-${c.key}" class="px-2.5 py-2.5 text-right text-xs">${formatSummaryNum(colTotals[idx], c.type)}</td>`;
             }
             return idx === 0 ? `<td class="px-2.5 py-2.5 text-xs text-slate-600">${rows.length} แถว</td>` : '<td></td>';
           }).join('')}
           <td class="no-print"></td>
         </tr>`
      : '';

    return `
      <div class="overflow-x-auto custom-scroll ${embeddedOpt ? '' : 'bg-white'}">
        <table class="w-full text-xs border-collapse">
          <thead>${theadHtml}</thead>
          <tbody class="divide-y divide-slate-200">${tbodyRowsHtml}</tbody>
          ${tfootHtml ? `<tfoot>${tfootHtml}</tfoot>` : ''}
        </table>
        ${datalistHtml}
      </div>`;
  }

  /**
   * วาดตารางกิจกรรมมาตรฐานคงที่ (เอกสาร 13: 4 โครงการ และ เอกสาร 18-5: 5 กิจกรรมชายแดน)
   */
  function buildProjectFixedRowsHtml(formDef, periodKey, unitName, rows) {
    const fk = formDef.key;
    const cols = formDef.detailColumns || [];
    const totals = cols.map(() => 0);
    const hasNumeric = cols.some(c => c.type === 'number' || c.type === 'decimal');

    const bodyHtml = rows.map((row, rIdx) => {
      const tds = cols.map((c, cIdx) => {
        const commonNav = `data-pprop="rows" data-ridx="${rIdx}" data-cidx="${cIdx}" onkeydown="onProjectCellKeyDown(event,'rows',${rIdx},${cIdx})" onpaste="onProjectCellPaste(event,'${escapeJs(fk)}','rows',${rIdx},${cIdx})"`;
        if (c.type === 'number' || c.type === 'decimal') {
          const v = Number(row[c.key] || 0) || 0;
          totals[cIdx] += v;
          return `
            <td class="px-2 py-2 align-middle">
              <input type="number" min="0" step="${c.type === 'decimal' ? '0.01' : '1'}" value="${v}" ${commonNav}
                oninput="onProjectTableCellInput('${escapeJs(fk)}','rows',${rIdx},'${escapeJs(c.key)}',this.value,'${c.type}')"
                class="summary-input w-full" />
            </td>`;
        }
        return `
          <td class="px-2 py-2 align-top">
            <textarea rows="2" placeholder="${escapeHtml(c.placeholder || '')}" ${commonNav}
              oninput="onProjectTableCellInput('${escapeJs(fk)}','rows',${rIdx},'${escapeJs(c.key)}',this.value,'text')"
              class="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs bg-white outline-none focus:ring-2 focus:ring-navy-600">${escapeHtml(row[c.key] || '')}</textarea>
          </td>`;
      }).join('');

      return `
        <tr class="hover:bg-slate-50/70 transition">
          <td class="px-2.5 py-2.5 text-center font-bold text-navy-900 align-top">${escapeHtml(row.no || (rIdx + 1))}</td>
          <td class="px-3 py-2.5 font-medium text-slate-800 align-top leading-relaxed min-w-[260px]">${escapeHtml(row.label || '')}</td>
          ${tds}
        </tr>`;
    }).join('');

    const footHtml = hasNumeric
      ? `<tfoot>
           <tr class="bg-navy-50 text-navy-900 font-extrabold border-t-2 border-navy-600/30">
             <td colspan="2" class="px-3 py-2.5 text-right">รวมทั้งหมด (${rows.length} กิจกรรม)</td>
             ${cols.map((c, idx) => (c.type === 'number' || c.type === 'decimal')
               ? `<td id="proj-tot-rows-${c.key}" class="px-3 py-2.5 text-right text-sm">${formatSummaryNum(totals[idx], c.type)}</td>`
               : '<td></td>'
             ).join('')}
           </tr>
         </tfoot>`
      : '';

    return `
      <div class="overflow-x-auto custom-scroll bg-white">
        <table class="w-full text-xs border-collapse">
          <thead>
            <tr class="bg-navy-800 text-white">
              <th class="px-2.5 py-2.5 text-center border border-white/15 w-12">ลำดับ</th>
              <th class="px-3 py-2.5 text-left border border-white/15 min-w-[280px]">โครงการ / กิจกรรม</th>
              ${cols.map(c => `<th class="px-2.5 py-2.5 text-center border border-white/15 ${c.type === 'number' ? 'w-32' : 'min-w-[165px]'}">${escapeHtml(c.label)}</th>`).join('')}
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200">${bodyHtml}</tbody>
          ${footHtml}
        </table>
      </div>`;
  }

  /**
   * วาดตารางผลการปฏิบัติงาน ชมส. 8 กิจกรรม (เอกสาร 10 — FIXED_DOC10)
   */
  function buildProjectDoc10Html(formDef, periodKey, unitName, fields) {
    const fk = formDef.key;
    const rowsHtml = (formDef.fixedRows || []).map(fr => {
      const inputsHtml = (fr.fields || []).map(fd => {
        const val = fields[fd.key];
        if (fd.type === 'select') {
          const opts = fd.options || ['ครบ', 'ไม่ครบ'];
          return `
            <div class="flex flex-wrap items-center justify-between gap-2 py-1">
              <span class="text-xs font-medium text-slate-700">${escapeHtml(fd.label)}</span>
              <div class="flex items-center gap-1.5">
                ${opts.map(op => {
                  const act = (String(val || '') === op);
                  const cls = act
                    ? (op === 'ครบ' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-rose-600 text-white border-rose-600')
                    : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300';
                  return `<button type="button" onclick="onProjectDoc10FieldInput('${escapeJs(fk)}','${escapeJs(fd.key)}','${escapeJs(op)}','select',true)" class="px-3 py-1 rounded-lg text-xs font-bold border transition ${cls}">${act ? '☑ ' : '☐ '}${escapeHtml(op)}</button>`;
                }).join('')}
              </div>
            </div>`;
        }
        if (fd.type === 'number' || fd.type === 'decimal') {
          const numVal = Number(val || 0) || 0;
          return `
            <div class="flex flex-wrap items-center justify-between gap-2 py-1">
              <span class="text-xs font-medium text-slate-700">${escapeHtml(fd.label)}</span>
              <div class="flex items-center gap-1.5">
                <input type="number" min="0" step="${fd.type === 'decimal' ? '0.01' : '1'}" value="${numVal}"
                  oninput="onProjectDoc10FieldInput('${escapeJs(fk)}','${escapeJs(fd.key)}',this.value,'${fd.type}',false)"
                  class="summary-input w-36" />
                ${fd.unit ? `<span class="text-xs font-semibold text-slate-500 w-24">${escapeHtml(fd.unit)}</span>` : ''}
              </div>
            </div>`;
        }
        return `
          <div class="flex flex-wrap items-center justify-between gap-2 py-1">
            <span class="text-xs font-medium text-slate-700">${escapeHtml(fd.label)}</span>
            <input type="text" value="${escapeHtml(val || '')}" placeholder="${escapeHtml(fd.placeholder || '')}"
              oninput="onProjectDoc10FieldInput('${escapeJs(fk)}','${escapeJs(fd.key)}',this.value,'text',false)"
              class="summary-text-input max-w-[260px]" />
          </div>`;
      }).join('');

      return `
        <tr class="hover:bg-slate-50/70 transition">
          <td class="px-3 py-3 text-center font-extrabold text-navy-900 align-top w-12">${escapeHtml(fr.no)}</td>
          <td class="px-3 py-3 font-medium text-slate-800 align-top leading-relaxed w-[46%]">${escapeHtml(fr.activity)}</td>
          <td class="px-3.5 py-2.5 align-top divide-y divide-slate-100 bg-blue-50/20">${inputsHtml}</td>
        </tr>`;
    }).join('');

    return `
      <div class="overflow-x-auto custom-scroll bg-white">
        <table class="w-full text-xs border-collapse">
          <thead>
            <tr class="bg-navy-800 text-white">
              <th class="px-3 py-2.5 text-center border border-white/15 w-12">ข้อ</th>
              <th class="px-3 py-2.5 text-left border border-white/15">กิจกรรม (ตามแบบฟอร์มเอกสาร ๑๐)</th>
              <th class="px-3 py-2.5 text-left border border-white/15">ผลการปฏิบัติ</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200">${rowsHtml}</tbody>
        </table>
      </div>`;
  }

  /**
   * แถบตรวจหลักฐานแนบตามหมายเหตุท้ายแบบฟอร์ม (ภาพถ่าย 4 ภาพ / ตัวอย่าง MOU 5 ตัวอย่าง)
   */
  function buildProjectEvidenceBarHtml(formDef, activeUnit, evidence) {
    const fk = formDef.key;
    const ev = evidence || { checked: false, link: '', note: '' };
    const lineFiles = getMatchingLineFilesForBureau(activeUnit, fk);
    const hasLink = /^https?:\/\//i.test(String(ev.link || '').trim());

    return `
      <div class="px-4 py-3 bg-amber-50/70 border-t border-amber-200 space-y-2 no-print">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <label class="inline-flex items-center gap-2 text-xs font-bold text-amber-950 cursor-pointer select-none">
            <input type="checkbox" ${ev.checked ? 'checked' : ''}
              onchange="onProjectEvidenceChange('${escapeJs(fk)}','checked',this.checked)"
              class="w-4 h-4 rounded border-amber-400 text-emerald-600 focus:ring-emerald-500" />
            <span>📎 ตรวจรับหลักฐานแนบครบตามเกณฑ์แล้ว</span>
          </label>
          <span class="text-[11px] font-semibold text-amber-800">${escapeHtml(formDef.evidenceHint)}</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
          <div class="sm:col-span-7 flex items-center gap-1.5">
            <input type="url" value="${escapeHtml(ev.link || '')}" placeholder="วางลิงก์โฟลเดอร์ภาพถ่าย / ตัวอย่าง MOU (Google Drive)..."
              oninput="onProjectEvidenceChange('${escapeJs(fk)}','link',this.value)"
              class="flex-1 px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs outline-none focus:ring-2 focus:ring-amber-500" />
            ${lineFiles.length > 0
              ? `<button type="button" onclick="pullLineLinkForProjectEvidence('${escapeJs(fk)}')" class="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold shrink-0 transition">⚡ ดึงจาก LINE (${lineFiles.length})</button>`
              : ''}
            ${hasLink
              ? `<a href="${escapeHtml(ev.link)}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shrink-0">🔗 เปิด</a>`
              : ''}
          </div>
          <div class="sm:col-span-5">
            <input type="text" value="${escapeHtml(ev.note || '')}" placeholder="หมายเหตุหลักฐานแนบ (เช่น ขาดภาพกิจกรรมที่ 7)..."
              oninput="onProjectEvidenceChange('${escapeJs(fk)}','note',this.value)"
              class="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs outline-none focus:ring-2 focus:ring-amber-500" />
          </div>
        </div>
      </div>`;
  }

  /**
   * ตารางสรุปภาพรวมทุกหน่วยเป้าหมายด้านล่าง (คลิกแถวใดก็ได้เพื่อสลับไปแก้ไขหน่วยนั้นทันที)
   */
  function buildProjectOverviewSummaryHtml(formDef, periodKey, activeUnit) {
    const fk = formDef.key;
    const targetUnits = getTargetUnitsForFormJS(fk);
    if (targetUnits.length <= 1) return '';

    const cols = formDef.columns || [];
    const slotKey = getProjectSlotKey(fk, periodKey);
    const idxMap = (STATE.projectStatusIndex && STATE.projectStatusIndex[slotKey]) ? STATE.projectStatusIndex[slotKey] : {};

    const bodyRows = targetUnits.map((uName, idx) => {
      const d = (STATE.summaryDraft && STATE.summaryDraft[uName]) ? STATE.summaryDraft[uName] : {};
      const isNA = Boolean(d._isNA || (idxMap[uName] && idxMap[uName].isNA));
      const evOk = Boolean(idxMap[uName] && idxMap[uName].evidenceChecked);
      const isAct = (uName === activeUnit);

      const cells = cols.map(c => {
        if (isNA) return '<td class="px-2.5 py-2 text-center text-slate-400">N/A</td>';
        if (isNumericSummaryCol(c.type)) {
          const val = (c.type === 'computed') ? computeSummaryColumnValue(d, c) : (Number(d[c.key] || 0) || 0);
          return `<td class="px-2.5 py-2 text-right font-bold ${c.type === 'manual_total' ? 'text-navy-900 bg-blue-50/40' : 'text-slate-700'}">${formatSummaryNum(val, c.type)}</td>`;
        }
        return `<td class="px-2.5 py-2 text-slate-600">${escapeHtml(d[c.key] || '-')}</td>`;
      }).join('');

      return `
        <tr onclick="selectProjectUnit('${escapeJs(fk)}','${escapeJs(uName)}')"
          class="cursor-pointer transition ${isAct ? 'bg-blue-50/90 font-bold' : 'hover:bg-slate-50'}">
          <td class="px-2.5 py-2 text-center text-slate-500">${idx + 1}</td>
          <td class="px-3 py-2 font-bold text-navy-900 whitespace-nowrap">
            ${escapeHtml(uName)}
            ${evOk ? '<span class="ml-1 text-[10px]" title="แนบหลักฐานครบตามเกณฑ์">📎</span>' : ''}
          </td>
          ${cells}
        </tr>`;
    }).join('');

    const footCells = cols.map(c => {
      if (isNumericSummaryCol(c.type)) {
        return `<td class="px-2.5 py-2.5 text-right text-xs">${formatSummaryNum(getSummaryColumnTotal(c.key), c.type)}</td>`;
      }
      return '<td></td>';
    }).join('');

    return `
      <div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden no-print">
        <div class="px-4 py-2.5 bg-slate-800 text-white flex items-center justify-between gap-2">
          <h4 class="text-xs sm:text-sm font-bold">📊 ภาพรวมสรุปทุกหน่วย (${escapeHtml(formDef.short)}${formDef.periodMode === 'SEMI_ANNUAL' ? ' • ' + escapeHtml(getPeriodLabelThaiJS(periodKey)) : ''})</h4>
          <span class="text-[11px] text-slate-300">คลิกที่แถวของหน่วยเพื่อเปิดแก้ไขรายละเอียด</span>
        </div>
        <div class="overflow-x-auto custom-scroll">
          <table class="w-full text-xs border-collapse">
            <thead>
              <tr class="bg-slate-100 text-slate-700 border-b border-slate-300">
                <th class="px-2.5 py-2 text-center w-10">#</th>
                <th class="px-3 py-2 text-left min-w-[110px]">บช./ภ./หน่วย</th>
                ${cols.map(c => `<th class="px-2.5 py-2 text-center">${escapeHtml(c.label)}</th>`).join('')}
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-200">${bodyRows}</tbody>
            <tfoot>
              <tr class="bg-navy-50 text-navy-900 font-extrabold border-t-2 border-navy-600/30">
                <td colspan="2" class="px-3 py-2.5 text-right">รวมทั้ง ${escapeHtml(STATE.orgName)}</td>
                ${footCells}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>`;
  }

  // ==========================================================================
  // 6. การโต้ตอบทั้งหมดในฟอร์มโครงการฯ (สลับหน่วย, เติม บก., ดึงรอบ 6 ด., N/A, Ctrl+V, พิมพ์สด)
  // ==========================================================================
  function syncProjectDraftToSummaryDraft(formDef, periodKey, unitName) {
    if (!formDef || !unitName) return;
    const draft = ensureProjectDraft(formDef, periodKey, unitName);
    const comp = computeDemoProjectSummaryJS(formDef, draft.payload, draft.isNA);
    if (!STATE.summaryDraft) STATE.summaryDraft = {};
    STATE.summaryDraft[unitName] = Object.assign({}, comp.data);
  }

  function selectProjectUnit(formKey, unitName) {
    if (!STATE.projectActiveUnit) STATE.projectActiveUnit = {};
    STATE.projectActiveUnit[formKey] = unitName;
    if (typeof renderSummaryView === 'function') renderSummaryView();
  }

  function autoFillProjectDivisions(formKey) {
    const formDef = getFormSchemaByKey(formKey);
    if (!formDef) return;
    const pk = getProjectPeriodKeyForForm(formDef);
    const activeUnit = getActiveProjectUnit(formDef);
    const divs = (STATE.bureauDivisions && STATE.bureauDivisions[activeUnit]) ? STATE.bureauDivisions[activeUnit] : [];
    if (!divs.length) {
      showToast(`ไม่พบรายชื่อ บก./ภ.จว. ของ ${activeUnit}`, 'info');
      return;
    }

    const draft = ensureProjectDraft(formDef, pk, activeUnit);
    const fillRowsByCols = (existingRows, cols) => {
      const divCol = (cols || []).find(c => c.type === 'division') || (cols && cols[0]);
      if (!divCol) return existingRows;
      const nonEmpty = (existingRows || []).filter(r =>
        Object.keys(r).some(k => r[k] !== '' && r[k] !== 0 && r[k] != null)
      );
      const existingNames = new Set(nonEmpty.map(r => String(r[divCol.key] || '').trim()));
      divs.forEach(dv => {
        if (!existingNames.has(dv)) {
          const blank = createBlankRowForCols(cols);
          blank[divCol.key] = dv;
          nonEmpty.push(blank);
        }
      });
      return nonEmpty;
    };

    if (formDef.detailMode === 'DUAL_TABLE') {
      draft.payload.primaryRows = fillRowsByCols(draft.payload.primaryRows, formDef.detailColumns);
      draft.payload.secondaryRows = fillRowsByCols(draft.payload.secondaryRows, formDef.secondaryDetailColumns);
    } else {
      draft.payload.rows = fillRowsByCols(draft.payload.rows, formDef.detailColumns);
    }

    markProjectDraftDirty(formKey, pk, activeUnit);
    syncProjectDraftToSummaryDraft(formDef, pk, activeUnit);
    if (typeof renderSummaryView === 'function') renderSummaryView();
    showToast(`เติมรายชื่อ ${divs.length} บก./ภ.จว. ของ ${activeUnit} เรียบร้อยแล้ว`, 'success');
  }

  function copyProject6MTo12M(formKey) {
    const formDef = getFormSchemaByKey(formKey);
    if (!formDef) return;
    const activeUnit = getActiveProjectUnit(formDef);

    fetchProjectDetailsSlot(formKey, '6M', (units6M) => {
      const rec6 = units6M && units6M[activeUnit];
      if (!rec6) {
        showToast(`ยังไม่มีข้อมูลรอบ 6 เดือนของ ${activeUnit} ในแบบฟอร์มนี้`, 'warning');
        return;
      }
      const draft12 = ensureProjectDraft(formDef, '12M', activeUnit);
      draft12.isNA = Boolean(rec6.isNA);
      draft12.payload = buildInitialPayloadForForm(formDef, JSON.parse(JSON.stringify(rec6.payload || {})));
      if (rec6.evidence) {
        draft12.evidence = Object.assign({ checked: false, link: '', note: '' }, JSON.parse(JSON.stringify(rec6.evidence)));
      }
      markProjectDraftDirty(formKey, '12M', activeUnit);
      syncProjectDraftToSummaryDraft(formDef, '12M', activeUnit);
      if (typeof renderSummaryView === 'function') renderSummaryView();
      showToast(`ดึงข้อมูลรอบ 6 เดือนของ ${activeUnit} มาตั้งต้นในรอบ 12 เดือนแล้ว`, 'success');
    });
  }

  function toggleProjectUnitNA(formKey) {
    const formDef = getFormSchemaByKey(formKey);
    if (!formDef) return;
    const pk = getProjectPeriodKeyForForm(formDef);
    const activeUnit = getActiveProjectUnit(formDef);
    const draft = ensureProjectDraft(formDef, pk, activeUnit);
    draft.isNA = !Boolean(draft.isNA);
    markProjectDraftDirty(formKey, pk, activeUnit);
    syncProjectDraftToSummaryDraft(formDef, pk, activeUnit);
    if (typeof renderSummaryView === 'function') renderSummaryView();
  }

  function addProjectTableRow(formKey, rowsProp) {
    const formDef = getFormSchemaByKey(formKey);
    if (!formDef) return;
    const pk = getProjectPeriodKeyForForm(formDef);
    const activeUnit = getActiveProjectUnit(formDef);
    const draft = ensureProjectDraft(formDef, pk, activeUnit);
    const prop = rowsProp || 'rows';
    const cols = (prop === 'secondaryRows') ? formDef.secondaryDetailColumns : formDef.detailColumns;
    if (!Array.isArray(draft.payload[prop])) draft.payload[prop] = [];
    draft.payload[prop].push(createBlankRowForCols(cols));
    markProjectDraftDirty(formKey, pk, activeUnit);
    if (typeof renderSummaryView === 'function') renderSummaryView();
  }

  function removeProjectTableRow(formKey, rowsProp, rowIdx) {
    const formDef = getFormSchemaByKey(formKey);
    if (!formDef) return;
    const pk = getProjectPeriodKeyForForm(formDef);
    const activeUnit = getActiveProjectUnit(formDef);
    const draft = ensureProjectDraft(formDef, pk, activeUnit);
    const prop = rowsProp || 'rows';
    const cols = (prop === 'secondaryRows') ? formDef.secondaryDetailColumns : formDef.detailColumns;
    if (!Array.isArray(draft.payload[prop])) return;
    draft.payload[prop].splice(rowIdx, 1);
    if (draft.payload[prop].length === 0) {
      draft.payload[prop].push(createBlankRowForCols(cols));
    }
    markProjectDraftDirty(formKey, pk, activeUnit);
    syncProjectDraftToSummaryDraft(formDef, pk, activeUnit);
    if (typeof renderSummaryView === 'function') renderSummaryView();
  }

  function onProjectTableCellInput(formKey, rowsProp, rIdx, colKey, val, colType) {
    const formDef = getFormSchemaByKey(formKey);
    if (!formDef) return;
    const pk = getProjectPeriodKeyForForm(formDef);
    const activeUnit = getActiveProjectUnit(formDef);
    const draft = ensureProjectDraft(formDef, pk, activeUnit);
    const prop = rowsProp || 'rows';
    const rows = draft.payload[prop];
    if (!Array.isArray(rows) || !rows[rIdx]) return;

    if (colType === 'number' || colType === 'decimal') {
      const n = Number(String(val || '0').replace(/,/g, ''));
      rows[rIdx][colKey] = isNaN(n) ? 0 : Math.max(0, n);
    } else {
      rows[rIdx][colKey] = String(val != null ? val : '');
    }

    const cols = (prop === 'secondaryRows') ? (formDef.secondaryDetailColumns || []) : (formDef.detailColumns || []);
    // อัปเดตคอลัมน์ computed ในแถว (เช่น DOC_7: ไม่รายงาน = จำนวนสถานี - รายงาน)
    cols.forEach(c => {
      if (c.type === 'computed' && Array.isArray(c.diffOf) && c.diffOf.length >= 2) {
        const compVal = Math.max(0, (Number(rows[rIdx][c.diffOf[0]] || 0) || 0) - (Number(rows[rIdx][c.diffOf[1]] || 0) || 0));
        rows[rIdx][c.key] = compVal;
        const compEl = document.getElementById(`proj-comp-${prop}-${rIdx}-${c.key}`);
        if (compEl) compEl.textContent = compVal.toLocaleString();
      }
    });

    // อัปเดตผลรวมท้ายตารางสด
    cols.forEach(c => {
      if (c.type === 'number' || c.type === 'decimal' || c.type === 'computed') {
        const totEl = document.getElementById(`proj-tot-${prop}-${c.key}`);
        if (totEl) {
          const sum = rows.reduce((acc, r) => {
            if (c.type === 'computed' && Array.isArray(c.diffOf)) {
              return acc + Math.max(0, (Number(r[c.diffOf[0]] || 0) || 0) - (Number(r[c.diffOf[1]] || 0) || 0));
            }
            return acc + (Number(r[c.key] || 0) || 0);
          }, 0);
          totEl.textContent = formatSummaryNum(sum, c.type);
        }
      }
    });

    markProjectDraftDirty(formKey, pk, activeUnit);
    syncProjectDraftToSummaryDraft(formDef, pk, activeUnit);
    if (typeof scheduleSummaryDashboardUpdate === 'function') scheduleSummaryDashboardUpdate();
    if (colType === 'select' && typeof renderSummaryView === 'function') renderSummaryView();
  }

  function applyProjectSuggestedCell(formKey, rowsProp, rIdx, colKey, val) {
    onProjectTableCellInput(formKey, rowsProp, rIdx, colKey, val, 'number');
    if (typeof renderSummaryView === 'function') renderSummaryView();
  }

  function onProjectCellKeyDown(evt, rowsProp, rIdx, cIdx) {
    if (!evt) return;
    const key = evt.key;
    if (key !== 'Enter' && key !== 'ArrowDown' && key !== 'ArrowUp') return;
    if (evt.target && evt.target.tagName === 'TEXTAREA' && key === 'Enter') return;

    evt.preventDefault();
    const formDef = getActiveSummaryFormDef();
    const pk = getProjectPeriodKeyForForm(formDef);
    const activeUnit = getActiveProjectUnit(formDef);
    const draft = ensureProjectDraft(formDef, pk, activeUnit);
    const prop = rowsProp || 'rows';
    const rows = draft.payload[prop] || [];
    const targetRow = rIdx + (key === 'ArrowUp' ? -1 : 1);

    if (targetRow < 0) return;
    if (targetRow >= rows.length) {
      if (key === 'Enter' && (formDef.detailMode === 'TABLE_LIST' || formDef.detailMode === 'DUAL_TABLE')) {
        addProjectTableRow(formDef.key, prop);
      } else {
        return;
      }
    }

    const sel = `[data-pprop="${prop}"][data-ridx="${targetRow}"][data-cidx="${cIdx}"]`;
    const nextEl = document.querySelector(sel);
    if (nextEl) {
      nextEl.focus();
      if (typeof nextEl.select === 'function') {
        try { nextEl.select(); } catch (e) {}
      }
    }
  }

  function onProjectCellPaste(evt, formKey, rowsProp, startRowIdx, startColIdx) {
    const clip = (evt.clipboardData || window.clipboardData).getData('text');
    if (!clip || (!clip.includes('\t') && !clip.includes('\n'))) return;
    evt.preventDefault();

    const formDef = getFormSchemaByKey(formKey);
    if (!formDef) return;
    const pk = getProjectPeriodKeyForForm(formDef);
    const activeUnit = getActiveProjectUnit(formDef);
    const draft = ensureProjectDraft(formDef, pk, activeUnit);
    const prop = rowsProp || 'rows';
    const allCols = (prop === 'secondaryRows') ? (formDef.secondaryDetailColumns || []) : (formDef.detailColumns || []);
    const editableCols = allCols.filter(c => c.type !== 'computed');
    const canAddRows = (formDef.detailMode === 'TABLE_LIST' || formDef.detailMode === 'DUAL_TABLE');

    if (!Array.isArray(draft.payload[prop])) draft.payload[prop] = [];
    const rows = draft.payload[prop];
    const lines = clip.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter(l => l.trim() !== '');
    if (!lines.length) return;

    // ตัดคอลัมน์ "ลำดับ" อัตโนมัติกรณีผู้ใช้ก๊อปติดตัวเลขลำดับมาจาก Excel
    let shiftOffset = 0;
    const firstParts = lines[0].split('\t').map(s => s.trim());
    if (canAddRows && startColIdx === 0 && firstParts.length >= 3 && /^\d{1,4}$/.test(firstParts[0])) {
      shiftOffset = -1;
    }

    lines.forEach((line, rOff) => {
      const targetIdx = startRowIdx + rOff;
      if (targetIdx >= rows.length) {
        if (!canAddRows) return;
        while (rows.length <= targetIdx) rows.push(createBlankRowForCols(allCols));
      }
      const rowObj = rows[targetIdx];
      line.split('\t').forEach((rawCell, cOff) => {
        const mappedIdx = startColIdx + cOff + shiftOffset;
        if (mappedIdx < 0 || mappedIdx >= editableCols.length) return;
        const col = editableCols[mappedIdx];
        const txt = String(rawCell != null ? rawCell : '').trim();
        if (col.type === 'number' || col.type === 'decimal') {
          const n = Number(txt.replace(/,/g, ''));
          rowObj[col.key] = isNaN(n) ? 0 : Math.max(0, n);
        } else {
          rowObj[col.key] = txt;
        }
      });
    });

    markProjectDraftDirty(formKey, pk, activeUnit);
    syncProjectDraftToSummaryDraft(formDef, pk, activeUnit);
    if (typeof renderSummaryView === 'function') renderSummaryView();
    showToast(`วางข้อมูลจาก Excel สำเร็จ (${lines.length} แถว) กดบันทึกเพื่อยืนยัน`, 'success');
  }

  function onProjectDoc10FieldInput(formKey, fieldKey, val, fieldType, shouldRerender) {
    const formDef = getFormSchemaByKey(formKey);
    if (!formDef) return;
    const pk = getProjectPeriodKeyForForm(formDef);
    const activeUnit = getActiveProjectUnit(formDef);
    const draft = ensureProjectDraft(formDef, pk, activeUnit);
    if (!draft.payload.fields) draft.payload.fields = {};

    if (fieldType === 'number' || fieldType === 'decimal') {
      const n = Number(String(val || '0').replace(/,/g, ''));
      draft.payload.fields[fieldKey] = isNaN(n) ? 0 : Math.max(0, n);
    } else {
      draft.payload.fields[fieldKey] = String(val != null ? val : '');
    }

    markProjectDraftDirty(formKey, pk, activeUnit);
    syncProjectDraftToSummaryDraft(formDef, pk, activeUnit);
    if (shouldRerender && typeof renderSummaryView === 'function') {
      renderSummaryView();
    } else if (typeof scheduleSummaryDashboardUpdate === 'function') {
      scheduleSummaryDashboardUpdate();
    }
  }

  function onProjectEvidenceChange(formKey, field, val) {
    const formDef = getFormSchemaByKey(formKey);
    if (!formDef) return;
    const pk = getProjectPeriodKeyForForm(formDef);
    const activeUnit = getActiveProjectUnit(formDef);
    const draft = ensureProjectDraft(formDef, pk, activeUnit);
    if (!draft.evidence) draft.evidence = { checked: false, link: '', note: '' };
    draft.evidence[field] = (field === 'checked') ? Boolean(val) : String(val != null ? val : '');
    markProjectDraftDirty(formKey, pk, activeUnit);
  }

  function pullLineLinkForProjectEvidence(formKey) {
    const formDef = getFormSchemaByKey(formKey);
    if (!formDef) return;
    const pk = getProjectPeriodKeyForForm(formDef);
    const activeUnit = getActiveProjectUnit(formDef);
    const files = getMatchingLineFilesForBureau(activeUnit, formKey);
    if (!files.length) {
      showToast(`ยังไม่พบไฟล์จาก LINE ของ ${activeUnit} ในเรื่องนี้`, 'info');
      return;
    }
    const draft = ensureProjectDraft(formDef, pk, activeUnit);
    if (!draft.evidence) draft.evidence = { checked: false, link: '', note: '' };
    draft.evidence.link = files[0].fileUrl;
    draft.evidence.checked = true;
    markProjectDraftDirty(formKey, pk, activeUnit);
    if (typeof renderSummaryView === 'function') renderSummaryView();
    showToast(`ดึงลิงก์ไฟล์ "${files[0].fileName}" มาใส่เป็นหลักฐานแนบแล้ว`, 'success');
  }

  // ==========================================================================
  // 7. บันทึกข้อมูลส่งเซิร์ฟเวอร์ (saveProjectFormInline — รองรับบันทึกครบทุกหน่วยที่แก้ไขค้างอยู่)
  // ==========================================================================

  /**
   * ส่งคำขอบันทึกข้อมูล 1 หน่วยงานไปยัง GS_05_Project_Forms.gs แบบ Promise (ใช้บันทึกทีละหน่วยอย่างปลอดภัย)
   */
  function saveSingleProjectUnitPromise(payload, formDef, reportPeriod) {
    return new Promise((resolve) => {
      if (IS_GAS) {
        google.script.run
          .withSuccessHandler(res => resolve(res || { success: false, message: 'ไม่ได้รับคำตอบจากเซิร์ฟเวอร์' }))
          .withFailureHandler(err => resolve({ success: false, message: err && err.message ? err.message : 'เกิดข้อผิดพลาดในการเชื่อมต่อ' }))
          .saveProjectFormDetail(payload);
      } else {
        setTimeout(() => {
          const nowStr = new Date().toLocaleDateString('th-TH') + ' ' + new Date().toTimeString().slice(0, 8);
          const demoComp = computeDemoProjectSummaryJS(formDef, payload.dataPayload, payload.isNA);
          const storageKey = getActiveSummaryStorageKey(formDef);
          const mergedFormSummaries = Object.assign({}, (STATE.bureauSummaries && STATE.bureauSummaries[storageKey]) || {});
          mergedFormSummaries[payload.unitName] = {
            updatedAt: nowStr,
            reportPeriod: reportPeriod,
            data: demoComp.data
          };

          resolve({
            success: true,
            timestamp: nowStr,
            storageFormKey: storageKey,
            unitRecord: {
              isNA: payload.isNA,
              evidence: JSON.parse(JSON.stringify(payload.evidence)),
              payload: JSON.parse(JSON.stringify(payload.dataPayload)),
              updatedAt: nowStr
            },
            statusEntry: {
              hasData: payload.isNA || demoComp.hasData,
              isNA: payload.isNA,
              rowCount: demoComp.rowCount,
              evidenceChecked: Boolean(payload.evidence.checked),
              evidenceLink: String(payload.evidence.link || ''),
              updatedAt: nowStr
            },
            bureauSummariesForForm: mergedFormSummaries,
            message: `บันทึก ${formDef.short} (${payload.unitName}) เรียบร้อยแล้ว (โหมดทดสอบ)`
          });
        }, 140);
      }
    });
  }

  /**
   * บันทึกข้อมูลโครงการฯ ครบทุกหน่วยที่ติดจุดเหลือง (ค้างบันทึก) ในครั้งเดียว
   * หากไม่มีหน่วยใดติดจุดเหลือง จะบันทึกหน่วยที่กำลังเปิดหน้าจออยู่ตามปกติ
   */
  async function saveProjectFormInline(onCompleteCallback) {
    const formDef = getActiveSummaryFormDef();
    if (!isProjectDetailFormDef(formDef)) {
      if (typeof onCompleteCallback === 'function') onCompleteCallback(false);
      return;
    }

    const fk = formDef.key;
    const pk = getProjectPeriodKeyForForm(formDef);
    const activeUnit = getActiveProjectUnit(formDef);
    const reportPeriod = getElVal('summaryReportPeriod', '').trim() || getPeriodLabelThaiJS(pk);

    const dirtyUnits = getDirtyProjectUnitsForForm(fk, pk);
    const unitsToSave = dirtyUnits.length > 0 ? dirtyUnits : [activeUnit];

    const topBtn = document.getElementById('summarySaveBtn');
    const inBtn = document.getElementById('projInlineSaveBtn');
    const origTop = topBtn ? topBtn.textContent : '';
    const origIn = inBtn ? inBtn.textContent : '';
    if (topBtn) topBtn.disabled = true;
    if (inBtn) inBtn.disabled = true;

    const slotKey = getProjectSlotKey(fk, pk);
    const storageKey = getActiveSummaryStorageKey(formDef);

    const savedUnits = [];
    const failedUnits = [];
    let lastSuccessMsg = '';

    try {
      for (let i = 0; i < unitsToSave.length; i++) {
        const uName = unitsToSave[i];
        const progressLabel = unitsToSave.length > 1
          ? `กำลังบันทึก (${i + 1}/${unitsToSave.length}: ${uName})...`
          : 'กำลังบันทึก...';
        if (topBtn) topBtn.textContent = progressLabel;
        if (inBtn) inBtn.textContent = progressLabel;

        const draft = ensureProjectDraft(formDef, pk, uName);
        const payload = {
          formKey: fk,
          periodKey: pk,
          unitName: uName,
          isNA: Boolean(draft.isNA),
          reportPeriod: reportPeriod,
          evidence: draft.evidence || { checked: false, link: '', note: '' },
          dataPayload: draft.payload || {}
        };

        const res = await saveSingleProjectUnitPromise(payload, formDef, reportPeriod);

        if (res && res.success) {
          if (!STATE.projectDetailsCache) STATE.projectDetailsCache = {};
          if (!STATE.projectDetailsCache[slotKey]) STATE.projectDetailsCache[slotKey] = {};
          STATE.projectDetailsCache[slotKey][uName] = res.unitRecord;

          if (!STATE.projectStatusIndex) STATE.projectStatusIndex = {};
          if (!STATE.projectStatusIndex[slotKey]) STATE.projectStatusIndex[slotKey] = {};
          STATE.projectStatusIndex[slotKey][uName] = res.statusEntry;

          if (res.bureauSummariesForForm) {
            STATE.bureauSummaries[res.storageFormKey || storageKey] = res.bureauSummariesForForm;
          }

          const dKey = getProjectDraftKey(fk, pk, uName);
          if (STATE.projectDrafts) delete STATE.projectDrafts[dKey];
          if (STATE.projectDirty) delete STATE.projectDirty[dKey];

          savedUnits.push(uName);
          lastSuccessMsg = res.message || '';
        } else {
          failedUnits.push({
            unit: uName,
            message: (res && res.message) ? res.message : 'บันทึกไม่สำเร็จ'
          });
        }
      }
    } catch (err) {
      failedUnits.push({ unit: activeUnit, message: err && err.message ? err.message : 'เกิดข้อผิดพลาด' });
    }

    if (topBtn) { topBtn.disabled = false; topBtn.textContent = origTop; }
    if (inBtn) { inBtn.disabled = false; inBtn.textContent = origIn; }

    initSummaryDraft();
    renderSummaryView();

    if (savedUnits.length > 0 && failedUnits.length === 0) {
      const msg = savedUnits.length > 1
        ? `บันทึก ${formDef.short} ครบทั้ง ${savedUnits.length} หน่วย (${savedUnits.join(', ')}) เรียบร้อยแล้ว`
        : (lastSuccessMsg || `บันทึก ${formDef.short} (${savedUnits[0]}) เรียบร้อยแล้ว`);
      showToast(msg, 'success');
      if (typeof onCompleteCallback === 'function') onCompleteCallback(true);
    } else if (savedUnits.length > 0 && failedUnits.length > 0) {
      const failText = failedUnits.map(x => `${x.unit}: ${x.message}`).join(' | ');
      showToast(`บันทึกสำเร็จ ${savedUnits.length} หน่วย (${savedUnits.join(', ')}) แต่ไม่สำเร็จ ${failedUnits.length} หน่วย (${failText})`, 'warning');
      if (typeof onCompleteCallback === 'function') onCompleteCallback(false);
    } else {
      const firstErr = failedUnits[0] ? `${failedUnits[0].unit}: ${failedUnits[0].message}` : 'บันทึกข้อมูลไม่สำเร็จ';
      showToast('บันทึกข้อมูลไม่สำเร็จ: ' + firstErr, 'error');
      if (typeof onCompleteCallback === 'function') onCompleteCallback(false);
    }
  }

  /**
   * คำนวณยอดสรุประดับหน่วยแบบเบาสำหรับอัปเดต KPI/กราฟสด และโหมดทดสอบ Preview
   */
  function computeDemoProjectSummaryJS(formDef, p, isNA) {
    if (isNA) return { hasData: true, rowCount: 0, data: { _isNA: true, note: 'N/A' } };
    const fk = formDef.key;
    const filterFilled = (arr) => (Array.isArray(arr) ? arr : []).filter(r =>
      r && Object.keys(r).some(k => k !== 'id' && k !== 'no' && k !== 'label' && r[k] !== '' && r[k] !== 0 && r[k] != null)
    );
    const rows = filterFilled(p && p.rows);
    const sumCol = (arr, k) => arr.reduce((s, r) => s + (Number(r[k] || 0) || 0), 0);

    if (fk === 'DOC_2') return { hasData: rows.length > 0, rowCount: rows.length, data: { subjectCount: rows.length, courseCount: new Set(rows.map(r => r.curriculum).filter(Boolean)).size } };
    if (fk === 'DOC_4_2') return { hasData: rows.length > 0, rowCount: rows.length, data: { selectedCount: sumCol(rows, 'volunteerCount'), stationCount: rows.length, orderDoneCount: rows.filter(r => r.orderStatus === 'ดำเนินการแล้ว').length, orderNotDoneCount: rows.filter(r => r.orderStatus === 'ยังไม่ดำเนินการ').length } };
    if (fk === 'DOC_5') return { hasData: rows.length > 0, rowCount: rows.length, data: { divisionCount: rows.length, hasAdminCount: rows.filter(r => r.adminInfo === 'มี').length, hasLocalLeaderCount: rows.filter(r => r.localLeaderInfo === 'มี').length, hasLandmarkCount: rows.filter(r => r.landmarkInfo === 'มี').length, hasOtherInfoCount: rows.filter(r => r.otherInfo === 'มี').length, hasMeetingCount: rows.filter(r => r.meetingStatus === 'มี').length } };
    if (fk === 'DOC_7') { const t = sumCol(rows, 'totalStations'), r = sumCol(rows, 'reportedStations'); return { hasData: rows.length > 0, rowCount: rows.length, data: { totalStations: t, reportedStations: r, unreportedStations: Math.max(0, t - r) } }; }
    if (fk === 'DOC_8') return { hasData: rows.length > 0, rowCount: rows.length, data: { activityCount: rows.length, participantCount: sumCol(rows, 'participants') } };
    if (fk === 'DOC_9_2') return { hasData: rows.length > 0, rowCount: rows.length, data: { trainedNetworkCount: sumCol(rows, 'trainedCount'), stationCount: rows.length, crimesDoneCount: rows.filter(r => r.crimesStatus === 'ดำเนินการแล้ว').length, crimesNotDoneCount: rows.filter(r => r.crimesStatus === 'ยังไม่ดำเนินการ').length } };
    if (fk === 'DOC_9_3') return { hasData: rows.length > 0, rowCount: rows.length, data: { applicants: sumCol(rows, 'applicants'), attended: sumCol(rows, 'attended'), absent: sumCol(rows, 'absent'), passed: sumCol(rows, 'passed'), divisionCount: rows.length } };
    if (fk === 'DOC_10') { const f = (p && p.fields) || {}; const tot = (Number(f.copTimes || 0) + Number(f.dareTimes || 0) + Number(f.cptedTimes || 0)); return { hasData: tot > 0 || Boolean(f.planStatus), rowCount: 8, data: { planStatus: f.planStatus || '', budgetAmount: Number(f.budgetAmount || 0), copVillages: Number(f.copVillages || 0), copCitizens: Number(f.copCitizens || 0), trainedOfficers: Number(f.trainedOfficers || 0), dareStudents: Number(f.dareStudents || 0), cptedCitizens: Number(f.cptedCitizens || 0), guardPersons: Number(f.guardPersons || 0), totalActivities: tot } }; }
    if (fk === 'DOC_11_1') { const pR = filterFilled(p && p.primaryRows), sR = filterFilled(p && p.secondaryRows); return { hasData: (pR.length + sR.length) > 0, rowCount: pR.length + sR.length, data: { retiredTotal: sumCol(pR, 'retiredCount'), retiredDutyTotal: ['dutyPatrol','dutyTraffic','dutyCommunity','dutyInvestigator','dutyAdmin','dutyOther'].reduce((s, k) => s + sumCol(pR, k), 0), networkTotal: sumCol(sR, 'networkCount'), networkDutyTotal: ['dutyTipOff','dutyEvent','dutyCrimePrev','dutyOther'].reduce((s, k) => s + sumCol(sR, k), 0) } }; }
    if (fk === 'DOC_11_2') { const s1 = sumCol(rows, 'serviceTimes'), s2 = sumCol(rows, 'tipOffTimes'), s3 = sumCol(rows, 'coordTimes'), s4 = sumCol(rows, 'otherTimes'); return { hasData: rows.length > 0, rowCount: rows.length, data: { serviceTimes: s1, tipOffTimes: s2, coordTimes: s3, otherTimes: s4, totalTimes: s1 + s2 + s3 + s4 } }; }
    if (fk === 'DOC_12_1') return { hasData: rows.length > 0, rowCount: rows.length, data: { mouTarget: sumCol(rows, 'mouTarget'), mouDone: sumCol(rows, 'mouDone'), projectCount: sumCol(rows, 'projectCount'), budgetRequested: sumCol(rows, 'budgetRequested'), budgetReceived: sumCol(rows, 'budgetReceived'), unitCount: rows.length } };
    if (fk === 'DOC_12_2' || fk === 'DOC_12_3') return { hasData: rows.length > 0, rowCount: rows.length, data: { projectCount: sumCol(rows, 'projectCount'), budgetRequested: sumCol(rows, 'budgetRequested'), budgetReceived: sumCol(rows, 'budgetReceived'), unitCount: rows.length } };
    if (fk === 'DOC_13') return { hasData: rows.length > 0, rowCount: rows.length, data: { inspectedCount: rows.filter(r => r.inspectDate || r.result).length, latestDate: (rows[rows.length - 1] && rows[rows.length - 1].inspectDate) || '' } };
    if (fk === 'DOC_18_5') return { hasData: rows.length > 0, rowCount: rows.length, data: { totalTimes: sumCol(rows, 'times'), totalPersons: sumCol(rows, 'persons') } };
    return { hasData: rows.length > 0, rowCount: rows.length, data: {} };
  }

  // ==========================================================================
  // 8. ส่งออกไฟล์ CSV (รองรับทั้ง 4 โครงสร้าง พร้อม BOM ภาษาไทยเปิดใน Excel ไม่เพี้ยน)
  // ==========================================================================
  function exportProjectFormCSV() {
    const formDef = getActiveSummaryFormDef();
    const fk = formDef.key;
    const pk = getProjectPeriodKeyForForm(formDef);
    const activeUnit = getActiveProjectUnit(formDef);
    const draft = ensureProjectDraft(formDef, pk, activeUnit);
    const csvCell = (v) => '"' + String(v != null ? v : '').replace(/"/g, '""') + '"';

    const lines = [
      [csvCell(formDef.title), csvCell(activeUnit), csvCell(getPeriodLabelThaiJS(pk))].join(',')
    ];

    if (formDef.detailMode === 'FIXED_DOC10') {
      lines.push(['ข้อ', 'กิจกรรม', 'รายการย่อย', 'ผลการปฏิบัติ', 'หน่วย'].map(csvCell).join(','));
      const f = draft.payload.fields || {};
      (formDef.fixedRows || []).forEach(fr => {
        (fr.fields || []).forEach(fd => {
          lines.push([fr.no, fr.activity, fd.label, f[fd.key] != null ? f[fd.key] : '', fd.unit || ''].map(csvCell).join(','));
        });
      });
    } else if (formDef.detailMode === 'FIXED_ROWS') {
      const cols = formDef.detailColumns || [];
      lines.push(['ลำดับ', 'โครงการ/กิจกรรม', ...cols.map(c => c.label)].map(csvCell).join(','));
      (draft.payload.rows || []).forEach(r => {
        lines.push([r.no, r.label, ...cols.map(c => r[c.key] != null ? r[c.key] : '')].map(csvCell).join(','));
      });
    } else if (formDef.detailMode === 'DUAL_TABLE') {
      const c1 = formDef.detailColumns || [];
      lines.push([csvCell(formDef.primaryTableTitle || 'ตารางที่ 1')].join(','));
      lines.push(['ลำดับ', ...c1.map(c => c.label)].map(csvCell).join(','));
      (draft.payload.primaryRows || []).forEach((r, idx) => {
        lines.push([idx + 1, ...c1.map(c => r[c.key] != null ? r[c.key] : '')].map(csvCell).join(','));
      });
      lines.push('');
      const c2 = formDef.secondaryDetailColumns || [];
      lines.push([csvCell(formDef.secondaryTableTitle || 'ตารางที่ 2')].join(','));
      lines.push(['ลำดับ', ...c2.map(c => c.label)].map(csvCell).join(','));
      (draft.payload.secondaryRows || []).forEach((r, idx) => {
        lines.push([idx + 1, ...c2.map(c => r[c.key] != null ? r[c.key] : '')].map(csvCell).join(','));
      });
    } else {
      const cols = formDef.detailColumns || [];
      lines.push(['ลำดับ', ...cols.map(c => c.label)].map(csvCell).join(','));
      (draft.payload.rows || []).forEach((r, idx) => {
        const vals = cols.map(c => {
          if (c.type === 'computed' && Array.isArray(c.diffOf)) {
            return Math.max(0, (Number(r[c.diffOf[0]] || 0) || 0) - (Number(r[c.diffOf[1]] || 0) || 0));
          }
          return r[c.key] != null ? r[c.key] : '';
        });
        lines.push([idx + 1, ...vals].map(csvCell).join(','));
      });
    }

    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fk}_${pk}_${activeUnit}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`ส่งออกไฟล์ CSV ของ ${formDef.short} (${activeUnit}) เรียบร้อยแล้ว`, 'success');
  }
