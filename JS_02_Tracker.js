/**
   * ==========================================================================
   * ระบบรวบรวมไฟล์และติดตามการรายงาน ชมส. ปีงบประมาณ พ.ศ. 2570
   * ไฟล์ฝั่งหน้าเว็บที่ 2: JS_02_Tracker.html
   * เรียกใช้ต่อจาก JS_01_Config_State.html ผ่าน <?!= include('JS_02_Tracker'); ?>
   * หน้าที่:
   *   1. โหลดข้อมูลหลักจาก Google Apps Script (getAppData) และข้อมูลจำลองโหมดทดสอบ Preview
   *   2. รีเฟรชอัตโนมัติในหน้าติดตาม (HOME / TRACKER / PROJECTS) โดยไม่รบกวนตอนกรอกข้อมูล
   *   3. ระบบสลับแท็บหลัก 6 หน้า, ป้ายแจ้งเตือนเรื่องด่วน/ไฟล์รอคัดแยก และ Unsaved Guard
   *   4. หน้า 2 (TRACKER): ตาราง Matrix เช็กงานประจำ 7 ฟอร์ม + หัวข้อพิเศษ + กรองเฉพาะที่ปักหมุด ⭐
   *   5. สะพานทางลัดข้ามหน้า (jumpToSummaryForm, openFilteredFiles, openPendingRoundFiles)
   *   6. Modal ประวัติค่าเดิมย้อนหลัง, Modal ตั้งค่าวันที่วงรอบ (±วัน) และ Modal หัวข้อพิเศษ (งานจร)
   *   7. จุดเริ่มต้นการทำงานเมื่อโหลดหน้าเว็บเสร็จสมบูรณ์ (DOMContentLoaded)
   * ==========================================================================
   */

  // ==========================================================================
  // 1. ข้อมูลจำลองสำหรับโหมดทดสอบ Preview (ทำงานเฉพาะเมื่อเปิดนอก Google Apps Script)
  // ==========================================================================
  function loadDemoData() {
    const badge = document.getElementById('demoModeBadge');
    if (badge) badge.classList.remove('hidden');

    const thursISO = getNearestThursdayISOJS(new Date());
    const prevThursISO = addDaysISO(thursISO, -7);
    STATE.todayISO = new Date().toISOString().slice(0, 10);

    STATE.rounds = [
      {
        roundId: 'ROUND-' + thursISO.replace(/-/g, ''),
        roundName: 'รอบวันที่ ' + formatThaiShortDateJS(thursISO),
        targetDate: thursISO,
        toleranceDays: 3,
        status: 'AUTO',
        note: 'รอบทุกวันพฤหัสบดี (±3 วัน)'
      },
      {
        roundId: 'ROUND-' + prevThursISO.replace(/-/g, ''),
        roundName: 'รอบวันที่ ' + formatThaiShortDateJS(prevThursISO),
        targetDate: prevThursISO,
        toleranceDays: 3,
        status: 'AUTO',
        note: 'รอบสัปดาห์ก่อนหน้า (±3 วัน)'
      }
    ];
    STATE.selectedRoundId = STATE.rounds[0].roundId;

    STATE.files = [
      {
        recordId: 'DOC-261215-01',
        timestamp: '15/12/2026 09:12:04',
        groupName: 'กลุ่มประสานงาน ชมส. 10 บช.',
        senderName: 'พ.ต.ท.สมชาย (บช.น.)',
        fileName: 'รายงาน_1.1_ตำรวจเกษียณ_บช.น._17ธค69.xlsx',
        category: '01_ตำรวจเกษียณจิตอาสา',
        fileType: 'XLSX',
        fileSizeKB: '42.8',
        fileUrl: 'https://drive.google.com',
        fileId: 'DEMO_1',
        embedUrl: '',
        status: 'ตรวจรับแล้ว',
        bureauName: 'บช.น.',
        topicKey: 'FORM_1_1',
        roundId: STATE.rounds[0].roundId,
        fileDate: thursISO,
        note: ''
      },
      {
        recordId: 'DOC-261215-02',
        timestamp: '15/12/2026 09:45:11',
        groupName: 'กลุ่มประสานงาน ชมส. 10 บช.',
        senderName: 'ร.ต.อ.วิชัย (ภ.1)',
        fileName: 'เอกสาร1-1_ตำรวจประจำตำบล_ภ.1_16ธค69.xlsx',
        category: '07_คำสั่งแต่งตั้งตำรวจประจำตำบล',
        fileType: 'XLSX',
        fileSizeKB: '58.4',
        fileUrl: 'https://drive.google.com',
        fileId: 'DEMO_2',
        embedUrl: '',
        status: 'รอตรวจสอบ',
        bureauName: 'ภ.1',
        topicKey: 'FORM_TAMBON',
        roundId: STATE.rounds[0].roundId,
        fileDate: addDaysISO(thursISO, -1),
        note: ''
      },
      {
        recordId: 'DOC-261215-03',
        timestamp: '15/12/2026 10:20:33',
        groupName: 'กลุ่มประสานงาน ชมส. 10 บช.',
        senderName: 'ด.ต.ปรีชา (ภ.2)',
        fileName: 'รายงานประจำสัปดาห์.xlsx',
        category: '99_รอคัดแยก',
        fileType: 'XLSX',
        fileSizeKB: '34.2',
        fileUrl: 'https://drive.google.com',
        fileId: 'DEMO_3',
        embedUrl: '',
        status: 'รอตรวจสอบ',
        bureauName: '',
        topicKey: '',
        roundId: '',
        fileDate: '',
        note: ''
      },
      {
        recordId: 'DOC-261215-04',
        timestamp: '15/12/2026 11:05:19',
        groupName: 'อัปโหลดผ่านหน้าเว็บ',
        senderName: 'อัปโหลดโดยเจ้าหน้าที่',
        fileName: 'ฟอร์ม5_พื้นที่สื่อ_ภ.3_17ธค69.xlsx',
        category: '05_การครอบครองพื้นที่สื่อ',
        fileType: 'XLSX',
        fileSizeKB: '49.1',
        fileUrl: 'https://drive.google.com',
        fileId: 'DEMO_4',
        embedUrl: '',
        status: 'ตรวจรับแล้ว',
        bureauName: 'ภ.3',
        topicKey: 'FORM_5',
        roundId: STATE.rounds[0].roundId,
        fileDate: thursISO,
        note: ''
      },
      {
        recordId: 'DOC-261215-05',
        timestamp: '15/12/2026 11:30:42',
        groupName: 'กลุ่มประสานงาน ชมส. 10 บช.',
        senderName: 'พ.ต.ท.สุรชัย (รพ.ตร.)',
        fileName: 'เอกสาร8_หน่วยแพทย์เคลื่อนที่_รพ.ตร._รอบ6เดือน.xlsx',
        category: '13_เอกสาร8_หน่วยแพทย์เคลื่อนที่_รพ.ตร',
        fileType: 'XLSX',
        fileSizeKB: '38.6',
        fileUrl: 'https://drive.google.com',
        fileId: 'DEMO_5',
        embedUrl: '',
        status: 'ตรวจรับแล้ว',
        bureauName: 'รพ.ตร.',
        topicKey: 'DOC_8',
        roundId: '',
        fileDate: thursISO,
        note: ''
      },
      {
        recordId: 'DOC-261215-06',
        timestamp: '15/12/2026 13:10:05',
        groupName: 'กลุ่มประสานงาน ชมส. 10 บช.',
        senderName: 'ร.ต.อ.กิตติ (ภ.4)',
        fileName: 'เอกสาร12.1_ระเบียบกตช_อปท_ภ.4_รอบ6เดือน.xlsx',
        category: '17_เอกสาร12_ระเบียบกตช_อปท_เอกชน_ชุมชน',
        fileType: 'XLSX',
        fileSizeKB: '64.0',
        fileUrl: 'https://drive.google.com',
        fileId: 'DEMO_6',
        embedUrl: '',
        status: 'ตรวจรับแล้ว',
        bureauName: 'ภ.4',
        topicKey: 'DOC_12_1',
        roundId: '',
        fileDate: thursISO,
        note: ''
      }
    ];

    STATE.bureauSummaries = {
      FORM_1_1: {
        'บช.น.': {
          updatedAt: '15/12/2026 09:30:00',
          reportPeriod: STATE.rounds[0].roundName,
          data: { prevCount: 120, newCount: 138, dutyPatrol: 42, dutyTraffic: 38, dutyCommunity: 35, dutyInvestigator: 12, dutyAdmin: 18, dutyOther: 6, note: 'ปฏิบัติหลายหน้าที่ได้' }
        },
        'ภ.1': {
          updatedAt: '15/12/2026 09:35:00',
          reportPeriod: STATE.rounds[0].roundName,
          data: { prevCount: 95, newCount: 104, dutyPatrol: 30, dutyTraffic: 26, dutyCommunity: 28, dutyInvestigator: 10, dutyAdmin: 12, dutyOther: 4, note: '' }
        }
      },
      FORM_3: {
        'บช.น.': {
          updatedAt: '15/12/2026 10:00:00',
          reportPeriod: STATE.rounds[0].roundName,
          data: { streetRacingReported: 24, streetRacingResolved: 21, drugReported: 38, drugResolved: 33, mentalReported: 18, mentalResolved: 17, domesticReported: 16, domesticResolved: 14, note: '' }
        },
        'ภ.2': {
          updatedAt: '15/12/2026 10:15:00',
          reportPeriod: STATE.rounds[0].roundName,
          data: { _zeroReport: true, streetRacingReported: 0, streetRacingResolved: 0, drugReported: 0, drugResolved: 0, mentalReported: 0, mentalResolved: 0, domesticReported: 0, domesticResolved: 0, note: 'ไม่มีเหตุ' }
        }
      },
      FORM_5: {
        'บช.น.': {
          updatedAt: '15/12/2026 11:00:00',
          reportPeriod: STATE.rounds[0].roundName,
          data: { fb: 210, ig: 65, tiktok: 98, lineOfficial: 120, other: 25, topDivision: 'บก.น.5' }
        },
        'ภ.3': {
          updatedAt: '15/12/2026 11:10:00',
          reportPeriod: STATE.rounds[0].roundName,
          data: { fb: 185, ig: 42, tiktok: 74, lineOfficial: 96, other: 18, topDivision: 'ภ.จว.นครราชสีมา' }
        }
      },
      DOC_10__6M: {
        'บช.น.': {
          updatedAt: '15/12/2026 11:40:00',
          reportPeriod: 'รอบ 6 เดือน (1 ต.ค.69 – 31 มี.ค.70)',
          data: { planStatus: 'ครบ', budgetAmount: 850000, copVillages: 48, copCitizens: 3420, trainedOfficers: 1250, dareStudents: 5600, cptedCitizens: 1890, guardPersons: 420, totalActivities: 164 }
        }
      },
      DOC_12_1__6M: {
        'ภ.4': {
          updatedAt: '15/12/2026 13:15:00',
          reportPeriod: 'รอบ 6 เดือน (1 ต.ค.69 – 31 มี.ค.70)',
          data: { mouTarget: 120, mouDone: 98, projectCount: 34, budgetRequested: 4250000, budgetReceived: 3180000, unitCount: 12 }
        }
      },
      DOC_18_5__6M: {
        'บช.น.': {
          updatedAt: '15/12/2026 13:20:00',
          reportPeriod: 'รอบ 6 เดือน (1 ต.ค.69 – 31 มี.ค.70)',
          data: { _isNA: true, totalTimes: 0, totalPersons: 0, note: 'ไม่มีพื้นที่ชายแดน (N/A)' }
        }
      }
    };

    STATE.projectStatusIndex = {
      'DOC_10__6M': { 'บช.น.': { hasData: true, isNA: false, rowCount: 14, evidenceChecked: true, evidenceLink: 'https://drive.google.com', updatedAt: '15/12/2026 11:40:00' } },
      'DOC_12_1__6M': { 'ภ.4': { hasData: true, isNA: false, rowCount: 12, evidenceChecked: true, evidenceLink: 'https://drive.google.com', updatedAt: '15/12/2026 13:15:00' } },
      'DOC_18_5__6M': { 'บช.น.': { hasData: true, isNA: true, rowCount: 0, evidenceChecked: false, evidenceLink: '', updatedAt: '15/12/2026 13:20:00' } }
    };

    STATE.form12Roster = {
      'บช.น.': [
        { division: 'บก.น.1', station: 'สน.ชนะสงคราม', rank: 'ร.ต.อ.', fullName: 'สมศักดิ์ ใจดี', phone: '081-234-5678', subdistrict: 'ชนะสงคราม', district: 'พระนคร', province: 'กรุงเทพมหานคร', note: 'ผู้ช่วยสายตรวจ' },
        { division: 'บก.น.5', station: 'สน.ทองหล่อ', rank: 'ด.ต.', fullName: 'ประเสริฐ มั่นคง', phone: '089-876-5432', subdistrict: 'คลองตันเหนือ', district: 'วัฒนา', province: 'กรุงเทพมหานคร', note: 'งานจราจร' }
      ]
    };

    STATE.formTambonList = {
      'บช.น.': [
        { division: 'บก.น.1', station: 'สน.ชนะสงคราม', orderStatus: 'ดำเนินการแล้ว', areaPoints: 4, assignedOfficers: 12, contactPhone: '081-555-0101', note: 'ออกคำสั่งครบทุกพื้นที่' }
      ]
    };

    STATE.formWorkgroupList = {
      'บช.น.': [
        { division: 'บก.น.1', station: 'สน.ชนะสงคราม', orderStatus: 'ดำเนินการแล้ว', repCount: 10, contactPhone: '081-666-0101', note: 'แต่งตั้งคณะทำงานครบทุกสายงาน' }
      ]
    };

    STATE.demoRevisions = [
      { updatedAt: '15/12/2026 09:30:00', formKey: 'FORM_1_1', bureauName: 'บช.น.', refDocId: '-', actionType: 'อัปเดตทับยอดเดิม', oldSummary: 'รวมทั้งสิ้น 120 คน', newSummary: 'รวมทั้งสิ้น 138 คน' }
    ];

    updateLastSyncDisplay();
    populateFilterSelects();
    if (typeof initSummaryDraft === 'function') initSummaryDraft();
    refreshAllViews();
  }

  // ==========================================================================
  // 2. โหลดข้อมูลหลักจากหลังบ้าน (getAppData) + รีเฟรชอัตโนมัติในหน้าติดตาม
  // ==========================================================================
  function loadAppData(showSpinner, silentMode) {
    if (isAppLoading) return;
    isAppLoading = true;

    const refreshIcon = document.getElementById('refreshIcon');
    if (showSpinner && refreshIcon) refreshIcon.classList.add('animate-spin');

    if (!IS_GAS) {
      setTimeout(() => {
        isAppLoading = false;
        if (refreshIcon) refreshIcon.classList.remove('animate-spin');
        if (!STATE.rounds.length) {
          loadDemoData();
        } else {
          updateLastSyncDisplay();
          refreshAllViews();
        }
        if (showSpinner && !silentMode) showToast('รีเฟรชข้อมูลเรียบร้อยแล้ว (โหมดทดสอบ)', 'info');
      }, 200);
      return;
    }

    google.script.run
      .withSuccessHandler(res => {
        isAppLoading = false;
        if (refreshIcon) refreshIcon.classList.remove('animate-spin');

        if (!res || !res.success) {
          if (!silentMode) showToast('โหลดข้อมูลไม่สำเร็จ: ' + (res && res.message ? res.message : ''), 'error');
          return;
        }

        if (res.todayISO) STATE.todayISO = res.todayISO;
        if (res.orgName) STATE.orgName = res.orgName;
        if (Array.isArray(res.bureaus) && res.bureaus.length) STATE.bureaus = res.bureaus;
        if (Array.isArray(res.borderBureaus) && res.borderBureaus.length) STATE.borderBureaus = res.borderBureaus;
        if (Array.isArray(res.trainingUnits13) && res.trainingUnits13.length) STATE.trainingUnits13 = res.trainingUnits13;
        if (Array.isArray(res.specialUnits) && res.specialUnits.length) STATE.specialUnits = res.specialUnits;
        if (Array.isArray(res.milestones) && res.milestones.length) STATE.milestones = res.milestones;
        if (Array.isArray(res.formGroups) && res.formGroups.length) STATE.formGroups = res.formGroups;
        if (res.bureauDivisions) STATE.bureauDivisions = res.bureauDivisions;
        if (res.bureauProvinceHints) STATE.bureauProvinceHints = res.bureauProvinceHints;
        if (Array.isArray(res.topics) && res.topics.length) {
          STATE.topics = res.topics.map(t => {
            const def = DEFAULT_TOPICS.find(d => d.key === t.key);
            return Object.assign({}, t, {
              group: t.group || (def ? def.group : (t.isCustom ? 'CUSTOM' : 'OTHER')),
              short: t.short || (def ? def.short : t.label),
              isCustom: Boolean(t.isCustom),
              status: t.status || 'ACTIVE',
              showInMatrix: t.showInMatrix !== false,
              keywords: Array.isArray(t.keywords) ? t.keywords : [],
              keywordsText: t.keywordsText || (Array.isArray(t.keywords) ? t.keywords.join(', ') : '')
            });
          });
        }
        if (res.formSchemas) STATE.formSchemas = res.formSchemas;
        if (Array.isArray(res.form2FullItems) && res.form2FullItems.length) STATE.form2FullItems = res.form2FullItems;
        if (res.formSchedules) STATE.formSchedules = res.formSchedules;
        if (res.projectStatusIndex) STATE.projectStatusIndex = res.projectStatusIndex;

        STATE.rounds = Array.isArray(res.rounds) ? res.rounds : [];
        STATE.defaultToleranceDays = Number(res.defaultToleranceDays) || 3;

        if (
          !STATE.selectedRoundId ||
          (STATE.selectedRoundId !== 'ALL' && STATE.selectedRoundId !== 'PENDING' && !STATE.rounds.some(r => r.roundId === STATE.selectedRoundId))
        ) {
          STATE.selectedRoundId = res.defaultRoundId || (STATE.rounds[0] ? STATE.rounds[0].roundId : 'ALL');
        }

        STATE.files = Array.isArray(res.files) ? res.files : [];

        // ตรวจสอบว่าผู้ใช้กำลังแก้ไขค้างอยู่ในหน้าสรุปหรือไม่ "ก่อน" นำข้อมูลใหม่จากเซิร์ฟเวอร์มาทับ
        // (ป้องกันกรณีเปิดเว็บครั้งแรกที่ STATE.summaryDraft ยังว่าง แล้วระบบเข้าใจผิดว่าผู้ใช้แก้ไขเป็น 0 จนข้ามการโหลดข้อมูลเดิม)
        const hasDirtyBeforeUpdate =
          (STATE.activeTab === 'SUMMARY') &&
          (typeof hasUnsavedSummaryChanges === 'function') &&
          hasUnsavedSummaryChanges();

        STATE.bureauSummaries = res.bureauSummaries || {};
        STATE.form12Divisions = res.form12Divisions || {};
        STATE.form12Roster = res.form12Roster || {};
        STATE.formTambonList = res.formTambonList || {};
        STATE.formWorkgroupList = res.formWorkgroupList || {};
        STATE.spreadsheetUrl = res.spreadsheetUrl || '';

        const sheetBtn = document.getElementById('openSheetBtn');
        if (sheetBtn && STATE.spreadsheetUrl) {
          sheetBtn.href = STATE.spreadsheetUrl;
          sheetBtn.classList.remove('hidden');
          sheetBtn.classList.add('inline-flex');
        }

        updateLastSyncDisplay();
        populateFilterSelects();

        // โหลดข้อมูลเดิมจากฐานข้อมูลเข้าสู่ตารางสรุปเสมอ เว้นแต่ผู้ใช้กำลังพิมพ์แก้ไขค้างอยู่ในหน้าสรุปจริง ๆ
        if (!hasDirtyBeforeUpdate && typeof initSummaryDraft === 'function') {
          initSummaryDraft();
        }

        refreshAllViews();
        if (showSpinner && !silentMode) showToast('อัปเดตข้อมูลล่าสุดจาก Google Sheets เรียบร้อยแล้ว', 'success');
      })
      .withFailureHandler(err => {
        isAppLoading = false;
        if (refreshIcon) refreshIcon.classList.remove('animate-spin');
        if (!silentMode) showToast('ไม่สามารถเชื่อมต่อฐานข้อมูล: ' + err.message, 'error');
      })
      .getAppData();
  }

  function updateLastSyncDisplay() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    setElText('trackerLastSyncBadge', `อัปเดต ${hh}:${mm}`);
  }

  function isAnyModalOpen() {
    const ids = [
      'roundModal', 'revisionModal', 'form12DivisionModal', 'formReferenceModal',
      'unsavedConfirmModal', 'uploadFileModal', 'customTopicModal', 'scheduleEditModal',
      'bureauInspectorModal', 'batchScheduleModal', 'commandPaletteModal', 'deleteFileConfirmModal'
    ];
    return ids.some(id => {
      const el = document.getElementById(id);
      return el && !el.classList.contains('hidden');
    });
  }

  function setupTrackerAutoRefresh() {
    if (trackerAutoRefreshTimer) {
      clearInterval(trackerAutoRefreshTimer);
      trackerAutoRefreshTimer = null;
    }
    const dot = document.getElementById('trackerAutoRefreshDot');
    const sel = document.getElementById('trackerAutoRefreshSelect');
    if (sel) trackerAutoRefreshSec = Number(sel.value) || 0;

    if (dot) {
      if (trackerAutoRefreshSec > 0) {
        dot.classList.remove('bg-slate-300');
        dot.classList.add('bg-emerald-500', 'animate-pulse');
      } else {
        dot.classList.remove('bg-emerald-500', 'animate-pulse');
        dot.classList.add('bg-slate-300');
      }
    }

    if (trackerAutoRefreshSec > 0) {
      trackerAutoRefreshTimer = setInterval(() => {
        const isMonitorTab = (STATE.activeTab === 'HOME' || STATE.activeTab === 'TRACKER' || STATE.activeTab === 'PROJECTS');
        if (isMonitorTab && !document.hidden && !isAnyModalOpen()) {
          loadAppData(false, true);
        }
      }, trackerAutoRefreshSec * 1000);
    }
  }

  function onTrackerAutoRefreshChange() {
    setupTrackerAutoRefresh();
    showToast(
      trackerAutoRefreshSec > 0
        ? `ตั้งค่ารีเฟรชอัตโนมัติทุก ${trackerAutoRefreshSec} วินาที`
        : 'ปิดการรีเฟรชอัตโนมัติแล้ว',
      'info'
    );
  }

  // ==========================================================================
  // 3. การสลับแท็บหลักทั้ง 6 หน้า + Unsaved Guard + ตัวนับแจ้งเตือนบนแถบเมนู
  // ==========================================================================
  function guardUnsavedChanges(proceedFn, customMessage) {
    const isDirty = (typeof hasUnsavedSummaryChanges === 'function') && hasUnsavedSummaryChanges();
    if (!isDirty) {
      if (typeof proceedFn === 'function') proceedFn();
      return;
    }
    pendingUnsavedCallback = proceedFn;
    setElText(
      'unsavedConfirmMessage',
      customMessage || 'คุณมีการแก้ไขข้อมูลในหน้าสรุปตัวเลขที่ยังไม่ได้กดบันทึก ต้องการดำเนินการอย่างไร?'
    );
    const modal = document.getElementById('unsavedConfirmModal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    } else if (typeof proceedFn === 'function') {
      proceedFn();
    }
  }

  function closeUnsavedConfirmModal() {
    pendingUnsavedCallback = null;
    const modal = document.getElementById('unsavedConfirmModal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  }

  function confirmUnsavedAction(action) {
    const cb = pendingUnsavedCallback;
    const saveBtn = document.getElementById('unsavedSaveProceedBtn');

    if (action === 'DISCARD') {
      if (typeof discardUnsavedSummaryChanges === 'function') {
        discardUnsavedSummaryChanges();
      }
      closeUnsavedConfirmModal();
      if (typeof cb === 'function') cb();
      return;
    }

    if (action === 'SAVE') {
      if (typeof saveSummaryBatch === 'function') {
        if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = 'กำลังบันทึก...'; }
        saveSummaryBatch((ok) => {
          if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = '💾 บันทึกก่อนแล้วเปลี่ยนหน้า'; }
          closeUnsavedConfirmModal();
          if (ok && typeof cb === 'function') cb();
        });
      } else {
        closeUnsavedConfirmModal();
        if (typeof cb === 'function') cb();
      }
    }
  }

  function switchTab(tabKey) {
    if (STATE.activeTab === tabKey) return;

    const doSwitch = () => {
      // หากกำลังเปิดโหมดนำเสนอเต็มจออยู่ ให้ปิดอัตโนมัติเมื่อสลับไปหน้าอื่น
      if (tabKey !== 'EXECUTIVE' && typeof toggleExecutivePresentationMode === 'function') {
        toggleExecutivePresentationMode(false);
      }
      STATE.activeTab = tabKey;
      // เมื่อเปิดเข้าหน้าสรุปตัวเลข ให้โหลดข้อมูลเดิมล่าสุดมาแสดงก่อนเสมอ (หากยังไม่มีการแก้ไขค้างไว้)
      if (tabKey === 'SUMMARY' && typeof initSummaryDraft === 'function') {
        const hasDirty = (typeof hasUnsavedSummaryChanges === 'function') && hasUnsavedSummaryChanges();
        if (!hasDirty) initSummaryDraft();
      }
      refreshAllViews();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    if (STATE.activeTab === 'SUMMARY') {
      guardUnsavedChanges(
        doSwitch,
        'คุณมีการแก้ไขข้อมูลในหน้าสรุปตัวเลขที่ยังไม่ได้กดบันทึก ต้องการบันทึกก่อนสลับหน้าหรือไม่?'
      );
    } else {
      doSwitch();
    }
  }

  /**
   * ตรวจว่าไฟล์ในกล่องรับเข้ายังต้องการการคัดแยกหรือไม่
   * (เอกสารโครงการไม่จำเป็นต้องมีวงรอบวันพฤหัสบดี แต่ต้องระบุหน่วยและเรื่องครบ)
   */
  function isInboxFilePendingSort(f) {
    if (!f || f.status === 'ไม่เกี่ยวข้อง') return false;
    if (!f.bureauName || !f.topicKey) return true;
    const tObj = getTopicObjByKey(f.topicKey);
    const isProject = tObj && (tObj.group === 'PROJECT_SETUP' || tObj.group === 'PROJECT_REPORT');
    if (!isProject && !f.roundId) return true;
    return false;
  }

  function refreshAllViews() {
    const allTabs = ['HOME', 'TRACKER', 'PROJECTS', 'FILES', 'SUMMARY', 'EXECUTIVE'];
    allTabs.forEach(key => {
      const viewEl = document.getElementById('view-' + key);
      const btnEl = document.getElementById('tabBtn-' + key);
      const active = (STATE.activeTab === key);
      if (viewEl) viewEl.classList.toggle('hidden', !active);
      if (btnEl) {
        btnEl.className = active
          ? 'nav-tab-btn px-3 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-1.5 bg-amber-400 text-navy-900 shadow-xs'
          : 'nav-tab-btn px-3 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-1.5 text-blue-100 hover:bg-white/10';
      }
    });

    // 1) ป้ายแจ้งเตือนจำนวนเรื่อง 🔴 ด่วน/เลยกำหนด บนเมนูหน้า 1 (ภาพรวม & กำหนดส่ง)
    let urgentCnt = 0;
    if (typeof evaluateFormScheduleStatus === 'function') {
      ORDERED_ALL_FORM_KEYS.forEach(fk => {
        const ev = evaluateFormScheduleStatus(fk);
        if (ev.level === 'OVERDUE' || ev.level === 'URGENT') urgentCnt++;
      });
    }
    const urgentBadge = document.getElementById('navUrgentBadge');
    if (urgentBadge) {
      if (urgentCnt > 0) {
        urgentBadge.textContent = urgentCnt;
        urgentBadge.classList.remove('hidden');
      } else {
        urgentBadge.classList.add('hidden');
      }
    }

    // 2) ป้ายแจ้งเตือนจำนวนไฟล์รอคัดแยก บนเมนูหน้า 4 (คัดแยกไฟล์)
    const unsortedCnt = (STATE.files || []).filter(isInboxFilePendingSort).length;
    const navBadge = document.getElementById('navUnsortedBadge');
    if (navBadge) {
      if (unsortedCnt > 0) {
        navBadge.textContent = unsortedCnt;
        navBadge.classList.remove('hidden');
      } else {
        navBadge.classList.add('hidden');
      }
    }

    // 3) วาดเนื้อหาเฉพาะแท็บที่กำลังเปิดอยู่
    if (STATE.activeTab === 'HOME' && typeof renderHomeView === 'function') {
      renderHomeView();
    } else if (STATE.activeTab === 'TRACKER') {
      renderTrackerView();
    } else if (STATE.activeTab === 'PROJECTS' && typeof renderProjectsView === 'function') {
      renderProjectsView();
    } else if (STATE.activeTab === 'FILES' && typeof renderFilesView === 'function') {
      renderFilesView();
    } else if (STATE.activeTab === 'SUMMARY' && typeof renderSummaryView === 'function') {
      renderSummaryView();
    } else if (STATE.activeTab === 'EXECUTIVE' && typeof renderExecutiveBoardView === 'function') {
      renderExecutiveBoardView();
    }
  }

  /**
   * สะพานทางลัดข้ามหน้าไปยังหน้า 5 (สรุปตัวเลข & กราฟ) พร้อมเปิดแบบฟอร์ม + หน่วย + รอบ (6M/12M) ทันที
   */
  function jumpToSummaryForm(formKey, unitNameOpt, periodKeyOpt) {
    const schema = getFormSchemaByKey(formKey);
    if (!schema) {
      showToast('ไม่พบโครงสร้างแบบฟอร์ม: ' + formKey, 'error');
      return;
    }

    const doJump = () => {
      // ปิดโหมดนำเสนอเต็มจออัตโนมัติกรณีคลิก "เจาะลึก" มาจากหน้า Executive Dashboard
      if (typeof toggleExecutivePresentationMode === 'function') {
        toggleExecutivePresentationMode(false);
      }
      STATE.summaryGroupKey = schema.group || 'WEEKLY';
      STATE.summaryFormKey = formKey;

      if (schema.periodMode === 'SEMI_ANNUAL' && (periodKeyOpt === '6M' || periodKeyOpt === '12M')) {
        STATE.summarySemiPeriod = periodKeyOpt;
      }

      if (unitNameOpt) {
        if (formKey === 'FORM_1_2') STATE.f12InlineBureau = unitNameOpt;
        else if (formKey === 'FORM_TAMBON') STATE.tambonInlineBureau = unitNameOpt;
        else if (formKey === 'FORM_WORKGROUP') STATE.workgroupInlineBureau = unitNameOpt;
        else STATE.projectActiveUnit[formKey] = unitNameOpt;
      }

      STATE.activeTab = 'SUMMARY';
      if (typeof initSummaryDraft === 'function') initSummaryDraft();
      refreshAllViews();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    if (STATE.activeTab === 'SUMMARY') {
      guardUnsavedChanges(doJump, 'คุณมีการแก้ไขค้างอยู่ ต้องการบันทึกก่อนเปิดแบบฟอร์มที่เลือกหรือไม่?');
    } else {
      doJump();
    }
  }

  // ==========================================================================
  // 4. ตัวช่วยสร้างรายการ Dropdown วงรอบ / หน่วย / เรื่อง และหน้า 2 (งานประจำ 7 ฟอร์ม)
  // ==========================================================================
  function populateRoundSelects() {
    const rounds = STATE.rounds || [];
    const roundOpts = rounds.map(r => {
      const rangeStr = r.targetDate ? ` (±${r.toleranceDays} วัน)` : '';
      return `<option value="${escapeHtml(r.roundId)}">${escapeHtml(r.roundName + rangeStr)}</option>`;
    }).join('');

    const tSel = document.getElementById('trackerRoundSelect');
    if (tSel) {
      tSel.innerHTML =
        roundOpts +
        `<option value="ALL">📚 รวมทุกวงรอบทั้งหมด</option>` +
        `<option value="PENDING">⏳ เฉพาะไฟล์รอระบุวงรอบ</option>`;
      tSel.value = Array.from(tSel.options).some(o => o.value === STATE.selectedRoundId)
        ? STATE.selectedRoundId
        : (rounds[0] ? rounds[0].roundId : 'ALL');
      STATE.selectedRoundId = tSel.value;
    }

    const fSel = document.getElementById('fileFilterRound');
    if (fSel) {
      const prevF = fSel.value || 'ALL';
      fSel.innerHTML =
        `<option value="ALL">ทุกวงรอบวันที่</option>` +
        `<option value="__NONE__">⏳ รอระบุวันที่/วงรอบ</option>` +
        roundOpts;
      fSel.value = Array.from(fSel.options).some(o => o.value === prevF) ? prevF : 'ALL';
    }

    const sSel = document.getElementById('sorterRoundSelect');
    if (sSel) {
      const prevS = sSel.value || '';
      sSel.innerHTML =
        `<option value="">-- ⏳ รอระบุวงรอบ (หรือเอกสารโครงการ) --</option>` +
        roundOpts;
      if (prevS && Array.from(sSel.options).some(o => o.value === prevS)) sSel.value = prevS;
    }
  }

  function populateFilterSelects() {
    const activeTopics = getActiveSelectableTopics();
    const allTopics = STATE.topics || [];
    const weeklyAndCustom = activeTopics.filter(t => t.group === 'WEEKLY' || t.isCustom);

    // Dropdown เช็กด่วนหน้า 2 (งานประจำ 7 ฟอร์ม + งานจร)
    const missingSel = document.getElementById('missingTopicSelect');
    if (missingSel) {
      const prevMissing = missingSel.value || 'FORM_2';
      missingSel.innerHTML = weeklyAndCustom
        .map(t => `<option value="${escapeHtml(t.key)}">${escapeHtml(formatTopicOptionLabel(t))}</option>`).join('');
      missingSel.value = weeklyAndCustom.some(t => t.key === prevMissing)
        ? prevMissing
        : (weeklyAndCustom[0] ? weeklyAndCustom[0].key : 'FORM_2');
    }

    // Dropdown เช็กด่วนหน้า 3 (เอกสารโครงการ 2570)
    if (typeof populateProjectMissingSelect === 'function') {
      populateProjectMissingSelect();
    }

    populateRoundSelects();

    // Dropdown กรองหน่วย (10 บช. + หน่วยพิเศษ/ศฝร.)
    const allUnits = getAllRecognizedUnitsJS();
    const bSel = document.getElementById('fileFilterBureau');
    if (bSel) {
      const prevB = bSel.value || 'ALL';
      bSel.innerHTML =
        `<option value="ALL">ทุก บช. และหน่วยพิเศษ</option>` +
        `<option value="__NONE__">⚠️ ยังไม่ระบุ บช./หน่วย</option>` +
        allUnits.map(b => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`).join('');
      bSel.value = Array.from(bSel.options).some(o => o.value === prevB) ? prevB : 'ALL';
    }

    const tSel = document.getElementById('fileFilterTopic');
    if (tSel) {
      const prevT = tSel.value || 'ALL';
      tSel.innerHTML =
        `<option value="ALL">ทุกเรื่องรายงาน (27 ฟอร์ม)</option>` +
        `<option value="__NONE__">⚠️ ยังไม่ระบุเรื่อง</option>` +
        allTopics.map(t => `<option value="${escapeHtml(t.key)}">${escapeHtml(formatTopicOptionLabel(t))}</option>`).join('');
      tSel.value = Array.from(tSel.options).some(o => o.value === prevT) ? prevT : 'ALL';
    }

    const sTopicSel = document.getElementById('sorterTopicSelect');
    if (sTopicSel) {
      const prevST = sTopicSel.value || '';
      sTopicSel.innerHTML =
        `<option value="">-- ยังไม่ระบุเรื่อง --</option>` +
        allTopics.map(t => `<option value="${escapeHtml(t.key)}">${escapeHtml(formatTopicOptionLabel(t))}</option>`).join('');
      if (prevST && Array.from(sTopicSel.options).some(o => o.value === prevST)) {
        sTopicSel.value = prevST;
      }
    }
  }

  function onTrackerRoundChange() {
    STATE.selectedRoundId = getElVal('trackerRoundSelect', 'ALL');
    renderTrackerView();
  }

  function toggleTrackerPinnedOnly() {
    STATE.trackerPinnedOnly = !STATE.trackerPinnedOnly;
    const btn = document.getElementById('trackerPinnedOnlyBtn');
    if (btn) {
      btn.textContent = STATE.trackerPinnedOnly ? '⭐ แสดงเฉพาะที่ปักหมุด' : '☆ เฉพาะที่ปักหมุด';
      btn.className = STATE.trackerPinnedOnly
        ? 'inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold bg-amber-400 text-navy-900 border border-amber-500 shadow-xs transition'
        : 'inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold text-amber-900 bg-white hover:bg-amber-50 border border-amber-300 shadow-xs transition';
    }
    renderTrackerView();
  }

  function getTrackerFilteredFiles() {
    return (STATE.files || []).filter(f => {
      if (f.status === 'ไม่เกี่ยวข้อง') return false;
      // หน้า 2 แสดงเฉพาะไฟล์งานประจำ (7 ฟอร์ม), หัวข้อพิเศษ (งานจร) หรือไฟล์ที่ยังไม่ระบุเรื่อง
      if (f.topicKey) {
        const tObj = getTopicObjByKey(f.topicKey);
        if (tObj && !tObj.isCustom && tObj.group !== 'WEEKLY') return false;
      }
      if (STATE.selectedRoundId === 'ALL') return true;
      if (STATE.selectedRoundId === 'PENDING') return !f.roundId;
      return f.roundId === STATE.selectedRoundId;
    });
  }

  function renderTrackerView() {
    const files = getTrackerFilteredFiles();
    const curRound = STATE.rounds.find(r => r.roundId === STATE.selectedRoundId);
    const pendingRoundCount = STATE.files.filter(f => {
      if (f.status === 'ไม่เกี่ยวข้อง' || f.roundId) return false;
      const tObj = getTopicObjByKey(f.topicKey);
      return !(tObj && (tObj.group === 'PROJECT_SETUP' || tObj.group === 'PROJECT_REPORT'));
    }).length;
    const unsortedMetaCount = STATE.files.filter(f => f.status !== 'ไม่เกี่ยวข้อง' && (!f.bureauName || !f.topicKey)).length;
    const totalPendingAll = STATE.files.filter(isInboxFilePendingSort).length;

    const infoBar = document.getElementById('trackerRoundInfoBar');
    const pendingBtn = document.getElementById('trackerPendingDateLink');
    if (infoBar) {
      if (curRound && curRound.targetDate) {
        const startISO = addDaysISO(curRound.targetDate, -curRound.toleranceDays);
        const endISO = addDaysISO(curRound.targetDate, curRound.toleranceDays);
        infoBar.classList.remove('hidden');
        setElHtml(
          'trackerRoundInfoText',
          `📅 <b>${escapeHtml(curRound.roundName)}</b> &bull; รับไฟล์งานประจำอัตโนมัติช่วงวันที่ <b>${escapeHtml(formatThaiShortDateJS(startISO))} – ${escapeHtml(formatThaiShortDateJS(endISO))}</b> (±${curRound.toleranceDays} วัน)`
        );
      } else if (STATE.selectedRoundId === 'PENDING') {
        infoBar.classList.remove('hidden');
        setElHtml('trackerRoundInfoText', '⏳ กำลังแสดงเฉพาะไฟล์งานประจำที่ยังระบุวันที่/วงรอบไม่ได้');
      } else if (pendingRoundCount > 0) {
        infoBar.classList.remove('hidden');
        setElHtml('trackerRoundInfoText', `📚 กำลังแสดงรวมทุกวงรอบ &bull; มีไฟล์รอระบุวันที่/วงรอบ <b>${pendingRoundCount} ไฟล์</b>`);
      } else {
        infoBar.classList.add('hidden');
      }
      if (pendingBtn) {
        pendingBtn.classList.toggle('hidden', pendingRoundCount === 0);
        if (pendingRoundCount > 0) pendingBtn.textContent = `ดูไฟล์รอระบุวันที่/วงรอบ (${pendingRoundCount}) →`;
      }
    }

    setElText('kpiFilesLabel', curRound ? `ไฟล์งานประจำใน ${curRound.roundName}` : (STATE.selectedRoundId === 'PENDING' ? 'ไฟล์รอระบุวงรอบ' : 'ไฟล์งานประจำทั้งหมดทุกวงรอบ'));
    setElText('kpiTotalFiles', files.length.toLocaleString());
    setElText('kpiUnsorted', totalPendingAll.toLocaleString());
    setElText('kpiPendingSubText', `รอระบุวงรอบ ${pendingRoundCount} • รอระบุ บช./เรื่อง ${unsortedMetaCount}`);
    setElText('matrixRoundBadge', curRound ? `📅 ${curRound.roundName}` : (STATE.selectedRoundId === 'PENDING' ? '⏳ รอระบุวงรอบ' : '📚 ทุกวงรอบ'));

    renderMissingPanel();
    renderTrackerMatrix(files);
  }

  function renderMissingPanel() {
    const topicKey = getElVal('missingTopicSelect', 'FORM_2');
    const topicObj = getTopicObjByKey(topicKey);
    const files = getTrackerFilteredFiles();

    const sentSet = new Set();
    files.forEach(f => {
      if (f.topicKey === topicKey && f.bureauName) sentSet.add(f.bureauName);
    });

    const sentList = STATE.bureaus.filter(b => sentSet.has(b));
    const pendList = STATE.bureaus.filter(b => !sentSet.has(b));

    const topicShort = topicObj ? (topicObj.short || topicObj.label) : topicKey;
    setElText('kpiTopicSubLabel', `ส่งแล้ว (${topicShort})`);
    setElText('kpiTopicSubmitted', `${sentList.length} / ${STATE.bureaus.length} บช.`);
    setElText('kpiTopicPendLabel', `ยังไม่ส่ง (${topicShort})`);
    setElText('kpiTopicPending', `${pendList.length} บช.`);

    setElText('missingSentCount', sentList.length);
    setElText('missingPendCount', pendList.length);

    setElHtml(
      'missingSentChips',
      sentList.length
        ? sentList.map(b => `<button type="button" onclick="openFilteredFiles('${escapeJs(b)}','${escapeJs(topicKey)}')" class="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-300 transition">✓ ${escapeHtml(b)}</button>`).join('')
        : '<span class="text-xs text-slate-400">ยังไม่มีหน่วยงานส่งไฟล์ในเรื่องนี้</span>'
    );

    setElHtml(
      'missingPendChips',
      pendList.length
        ? pendList.map(b => `<span class="px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-100 text-rose-800 border border-rose-200">${escapeHtml(b)}</span>`).join('')
        : '<span class="text-xs font-bold text-emerald-700">🎉 ส่งครบทั้ง 10 บช. แล้ว!</span>'
    );
  }

  function renderTrackerMatrix(files) {
    const matrixTopics = getWeeklyMatrixTopics();
    const baseMatrixCount = matrixTopics.filter(t => !t.isCustom).length;
    const customMatrixCount = matrixTopics.filter(t => t.isCustom).length;

    setElText(
      'trackerMatrixTitle',
      customMatrixCount > 0
        ? `ตารางตรวจสอบการส่งรายงานประจำ 10 กองบัญชาการ (${baseMatrixCount} ฟอร์มหลัก + ${customMatrixCount} หัวข้อพิเศษ)`
        : `ตารางตรวจสอบการส่งรายงานประจำ 10 กองบัญชาการ (${baseMatrixCount} ฟอร์มหลัก${STATE.trackerPinnedOnly ? ' • เฉพาะที่ปักหมุด' : ''})`
    );

    const cellMap = {};
    files.forEach(f => {
      if (!f.bureauName || !f.topicKey) return;
      const k = f.bureauName + '||' + f.topicKey;
      if (!cellMap[k]) cellMap[k] = [];
      cellMap[k].push(f);
    });

    setElHtml('trackerMatrixHead', `
      <tr class="bg-slate-100 text-slate-700 border-b border-slate-300">
        <th class="px-3 py-2.5 text-center font-bold w-12">ลำดับ</th>
        <th class="px-3 py-2.5 text-left font-bold min-w-[110px]">กองบัญชาการ</th>
        <th class="px-3 py-2.5 text-center font-bold min-w-[90px]">ส่งแล้ว (เรื่อง)</th>
        ${matrixTopics.map(t => {
          const pinStar = !t.isCustom
            ? `<button type="button" onclick="togglePinForm('${escapeJs(t.key)}')" title="ปักหมุด/ถอดหมุด" class="mr-0.5 text-xs ${isFormPinned(t.key) ? 'text-amber-500' : 'text-slate-300 hover:text-amber-400'}">${isFormPinned(t.key) ? '★' : '☆'}</button>`
            : '';
          if (t.isCustom) {
            return `<th class="px-2 py-2.5 text-center font-bold min-w-[104px] bg-indigo-100/90 text-indigo-900 border-l border-indigo-200" title="${escapeHtml(t.label)}">⭐ ${escapeHtml(t.short || t.label)}</th>`;
          }
          return `<th class="px-2 py-2.5 text-center font-bold min-w-[105px]">${pinStar}<button type="button" onclick="jumpToSummaryForm('${escapeJs(t.key)}')" class="hover:underline" title="คลิกเพื่อเปิดหน้าสรุปของแบบฟอร์มนี้">${escapeHtml(t.short || t.label)}</button></th>`;
        }).join('')}
      </tr>
    `);

    const topicCounts = matrixTopics.map(() => 0);

    setElHtml('trackerMatrixBody', STATE.bureaus.map((bName, idx) => {
      let bureauSentTopics = 0;
      const cells = matrixTopics.map((t, tIdx) => {
        const list = cellMap[bName + '||' + t.key] || [];
        const customTdBg = t.isCustom ? 'bg-indigo-50/35' : '';
        if (list.length > 0) {
          bureauSentTopics++;
          topicCounts[tIdx]++;
          const allApproved = list.every(x => x.status === 'ตรวจรับแล้ว' || x.status === 'บันทึกแล้ว');
          const hasFix = list.some(x => x.status === 'ส่งแก้ไข' || x.status === 'ข้อมูลไม่ครบ/ส่งแก้ไข');
          const btnStyle = hasFix
            ? 'bg-rose-100 hover:bg-rose-200 text-rose-800 border-rose-300'
            : (allApproved ? 'bg-emerald-100 hover:bg-emerald-200 text-emerald-800 border-emerald-300' : 'bg-blue-100 hover:bg-blue-200 text-navy-800 border-blue-300');
          const icon = hasFix ? '⚠️' : (allApproved ? '✓' : '📄');
          return `
            <td class="px-1.5 py-2 text-center border-l border-slate-100 ${customTdBg}">
              <button type="button" onclick="openFilteredFiles('${escapeJs(bName)}','${escapeJs(t.key)}')"
                class="w-full px-2 py-1 rounded-lg text-[11px] font-bold border transition ${btnStyle}">
                ${icon} ${list.length} ไฟล์
              </button>
            </td>
          `;
        }
        return `<td class="px-1.5 py-2 text-center text-slate-300 border-l border-slate-100 ${customTdBg}">—</td>`;
      }).join('');

      return `
        <tr class="hover:bg-slate-50/80 transition">
          <td class="px-3 py-2.5 text-center font-semibold text-slate-500">${idx + 1}</td>
          <td class="px-3 py-2.5 font-bold text-navy-900">
            <button type="button" onclick="openFilteredFiles('${escapeJs(bName)}','ALL')" class="hover:underline text-left">
              ${escapeHtml(bName)}
            </button>
          </td>
          <td class="px-3 py-2.5 text-center">
            <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${bureauSentTopics > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-400'}">
              ${bureauSentTopics} / ${matrixTopics.length}
            </span>
          </td>
          ${cells}
        </tr>
      `;
    }).join(''));

    setElHtml('trackerMatrixFoot', `
      <tr class="bg-navy-50 text-navy-900 font-bold border-t-2 border-navy-600/30">
        <td colspan="3" class="px-3 py-2.5 text-right">รวมจำนวน บช. ที่ส่งไฟล์แล้ว (จาก ${STATE.bureaus.length} บช.)</td>
        ${topicCounts.map((cnt, tIdx) => {
          const isCust = matrixTopics[tIdx] && matrixTopics[tIdx].isCustom;
          return `
            <td class="px-2 py-2.5 text-center border-l border-navy-200/50 ${isCust ? 'bg-indigo-100/70' : ''}">
              <span class="${cnt === STATE.bureaus.length ? 'text-emerald-700' : (cnt > 0 ? 'text-navy-900' : 'text-slate-400')}">
                ${cnt}/${STATE.bureaus.length}
              </span>
            </td>`;
        }).join('')}
      </tr>
    `);
  }

  function copyMissingListForLine(topicKeyOverride) {
    const topicKey = topicKeyOverride || getElVal('missingTopicSelect', 'FORM_2');
    const topicObj = getTopicObjByKey(topicKey);
    const topicName = topicObj ? topicObj.label : topicKey;
    const curRound = STATE.rounds.find(r => r.roundId === STATE.selectedRoundId);
    const todayStr = new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
    const roundHeader = curRound ? curRound.roundName : (STATE.selectedRoundId === 'PENDING' ? 'ไฟล์รอระบุวงรอบ' : `ณ วันที่ ${todayStr}`);

    const files = getTrackerFilteredFiles();
    const sentSet = new Set();
    files.forEach(f => {
      if (f.topicKey === topicKey && f.bureauName) sentSet.add(f.bureauName);
    });
    const sentList = STATE.bureaus.filter(b => sentSet.has(b));
    const pendList = STATE.bureaus.filter(b => !sentSet.has(b));

    const lines = [
      `📢 แจ้งเตือนสถานะการส่งรายงาน ชมส. เรื่อง: ${topicName}`,
      `📅 ${roundHeader}`,
      `━━━━━━━━━━━━━━━━━━`,
      `✅ ส่งแล้ว (${sentList.length}/${STATE.bureaus.length} บช.): ${sentList.length ? sentList.join(', ') : '-'}`,
      pendList.length
        ? `⏳ ยังไม่ส่ง (${pendList.length} บช.): ${pendList.join(', ')}\nรบกวนหน่วยที่ยังไม่ได้จัดส่ง กรุณาส่งไฟล์รายงานเข้ากลุ่มนี้ด้วยครับ 🙏`
        : `🎉 ส่งครบทั้ง ${STATE.bureaus.length} กองบัญชาการเรียบร้อยแล้ว ขอบคุณครับ`
    ];

    copyTextToClipboard(lines.join('\n'), 'คัดลอกข้อความทวงงานเรื่องนี้ส่ง LINE เรียบร้อยแล้ว!');
  }

  function copyAllMissingSummaryForLine() {
    const curRound = STATE.rounds.find(r => r.roundId === STATE.selectedRoundId);
    const todayStr = new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
    const roundHeader = curRound ? curRound.roundName : (STATE.selectedRoundId === 'PENDING' ? 'ไฟล์รอระบุวงรอบ' : `รวมทุกวงรอบ (ณ ${todayStr})`);

    // นับเฉพาะงานประจำ 7 แบบฟอร์มหลัก (ไม่ปนกับเอกสารโครงการรอบ 6/12 เดือน)
    const coreTopics = STATE.topics.filter(t => !t.isCustom && t.group === 'WEEKLY');
    const files = getTrackerFilteredFiles();

    const sentMap = {};
    files.forEach(f => {
      if (!f.bureauName || !f.topicKey) return;
      sentMap[f.bureauName + '||' + f.topicKey] = true;
    });

    const completeBureaus = [];
    const missingLines = [];

    STATE.bureaus.forEach(bName => {
      const missingForB = coreTopics
        .filter(t => !sentMap[bName + '||' + t.key])
        .map(t => t.short || t.label);
      if (missingForB.length === 0) {
        completeBureaus.push(bName);
      } else {
        missingLines.push(`• ${bName} (ค้าง ${missingForB.length}): ${missingForB.join(', ')}`);
      }
    });

    const lines = [
      `📢 สรุปสถานะการส่งรายงานประจำ ชมส. (${coreTopics.length} แบบฟอร์มหลัก)`,
      `📅 ${roundHeader}`,
      `━━━━━━━━━━━━━━━━━━`,
      `✅ ส่งครบแล้ว (${completeBureaus.length}/${STATE.bureaus.length} บช.): ${completeBureaus.length ? completeBureaus.join(', ') : '-'}`
    ];

    if (missingLines.length > 0) {
      lines.push(`⏳ หน่วยที่ยังส่งไม่ครบ (${missingLines.length} บช.):`);
      lines.push(...missingLines);
      lines.push('รบกวนหน่วยที่ยังค้างส่ง กรุณาจัดส่งไฟล์รายงานที่ขาดเข้ากลุ่มนี้ด้วยครับ 🙏');
    } else {
      lines.push(`🎉 ยอดเยี่ยม! ทุก บช. ส่งครบทั้ง ${coreTopics.length} แบบฟอร์มประจำเรียบร้อยแล้วครับ`);
    }

    copyTextToClipboard(lines.join('\n'), 'คัดลอกข้อความทวงงานประจำ 7 ฟอร์มส่ง LINE เรียบร้อยแล้ว!');
  }

  function openFilteredFiles(bureauName, topicKey, ignoreRoundOpt) {
    // ล้างตัวกรองถังโฟลเดอร์ Drive / ประเภทไฟล์จากหน้า 1 ป้องกันการกรองซ้อนจนไม่พบไฟล์
    STATE.fileVaultFilter = null;
    if (typeof clearFileFolderFilter === 'function') clearFileFolderFilter(true);

    STATE.fileQuickFilter = 'ALL';
    if (ignoreRoundOpt) {
      setElVal('fileFilterRound', 'ALL');
    } else if (STATE.selectedRoundId === 'PENDING') {
      setElVal('fileFilterRound', '__NONE__');
    } else if (STATE.selectedRoundId && STATE.selectedRoundId !== 'ALL') {
      setElVal('fileFilterRound', STATE.selectedRoundId);
    } else {
      setElVal('fileFilterRound', 'ALL');
    }
    setElVal('fileFilterBureau', bureauName || 'ALL');
    setElVal('fileFilterTopic', topicKey || 'ALL');
    setElVal('fileSearchInput', '');

    STATE.activeTab = 'FILES';
    refreshAllViews();

    if (typeof getFilteredFilesList === 'function' && typeof selectFileForSort === 'function') {
      const matched = getFilteredFilesList();
      if (matched.length > 0) {
        selectFileForSort(matched[0].recordId);
      }
    }
  }

  function openPendingRoundFiles() {
    // ล้างตัวกรองถังโฟลเดอร์ Drive / ประเภทไฟล์จากหน้า 1 ทุกครั้งก่อนกรองไฟล์รอระบุวงรอบ
    STATE.fileVaultFilter = null;
    if (typeof clearFileFolderFilter === 'function') clearFileFolderFilter(true);

    STATE.fileQuickFilter = 'PENDING_ROUND';
    setElVal('fileFilterRound', 'ALL');
    setElVal('fileFilterBureau', 'ALL');
    setElVal('fileFilterTopic', 'ALL');
    setElVal('fileSearchInput', '');
    STATE.activeTab = 'FILES';
    refreshAllViews();

    if (typeof getFilteredFilesList === 'function' && typeof selectFileForSort === 'function') {
      const matched = getFilteredFilesList();
      if (matched.length > 0) {
        selectFileForSort(matched[0].recordId);
      }
    }
  }

  // ==========================================================================
  // 5. Modal ประวัติค่าเดิมย้อนหลัง (Revision History)
  // ==========================================================================
  function openRevisionModal() {
    const modal = document.getElementById('revisionModal');
    const body = document.getElementById('revisionModalBody');
    if (!modal || !body) return;

    const fk = STATE.summaryFormKey || 'FORM_1_1';
    const def = getFormSchemaByKey(fk);
    setElText('revisionModalSub', `ประวัติการบันทึกทับของ: ${def ? def.short : fk}`);

    body.innerHTML = '<div class="p-6 text-center text-xs text-slate-400">กำลังโหลดประวัติการอัปเดต...</div>';
    modal.classList.remove('hidden');
    modal.classList.add('flex');

    const renderList = (list) => {
      if (!list || !list.length) {
        body.innerHTML = '<div class="p-8 text-center text-xs text-slate-400 bg-white rounded-xl border border-slate-200">ยังไม่มีประวัติการบันทึกทับในแบบฟอร์มนี้</div>';
        return;
      }
      body.innerHTML = list.map(r => `
        <div class="bg-white rounded-xl border border-slate-200 p-3.5 text-xs space-y-1.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-1.5">
              <span class="px-2 py-0.5 rounded bg-navy-700 text-white font-bold">${escapeHtml(r.bureauName)}</span>
              <span class="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">${escapeHtml(r.actionType || 'อัปเดต')}</span>
              ${String(r.formKey || '').includes('__6M') ? '<span class="px-2 py-0.5 rounded bg-blue-100 text-navy-800 font-bold">รอบ 6 เดือน</span>' : ''}
              ${String(r.formKey || '').includes('__12M') ? '<span class="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-bold">รอบ 12 เดือน</span>' : ''}
            </div>
            <span class="text-[11px] text-slate-400">${escapeHtml(r.updatedAt || '')}</span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            <div class="bg-slate-50 rounded-lg p-2 border border-slate-200">
              <div class="text-[10px] font-bold text-slate-400">ค่าเดิมก่อนทับ</div>
              <div class="font-semibold text-slate-600 mt-0.5">${escapeHtml(r.oldSummary || '-')}</div>
            </div>
            <div class="bg-emerald-50 rounded-lg p-2 border border-emerald-200">
              <div class="text-[10px] font-bold text-emerald-700">ค่าใหม่หลังบันทึก</div>
              <div class="font-bold text-emerald-900 mt-0.5">${escapeHtml(r.newSummary || '-')}</div>
            </div>
          </div>
        </div>
      `).join('');
    };

    if (IS_GAS) {
      google.script.run
        .withSuccessHandler(res => renderList(res && res.success ? res.revisions : []))
        .withFailureHandler(err => { body.innerHTML = `<div class="p-4 text-center text-xs text-rose-600">โหลดประวัติไม่สำเร็จ: ${escapeHtml(err.message)}</div>`; })
        .getRevisionHistory(fk);
    } else {
      setTimeout(() => {
        renderList((STATE.demoRevisions || []).filter(r => r.formKey === fk || String(r.formKey || '').startsWith(fk + '__')));
      }, 150);
    }
  }

  function closeRevisionModal() {
    const modal = document.getElementById('revisionModal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  // ==========================================================================
  // 6. Modal จัดการวงรอบตามวันที่อัตโนมัติ (±2–3 วัน)
  // ==========================================================================
  function openRoundModal() {
    const modal = document.getElementById('roundModal');
    if (!modal) return;
    const dInp = document.getElementById('newRoundDate');
    if (dInp && !dInp.value) {
      dInp.value = getNearestThursdayISOJS(new Date());
      autoFillNewRoundName();
    }
    renderRoundsModalList();
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  function closeRoundModal() {
    const modal = document.getElementById('roundModal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  function autoFillNewRoundName() {
    const iso = getElVal('newRoundDate', '');
    if (!iso) return;
    setElVal('newRoundName', 'รอบวันที่ ' + formatThaiShortDateJS(iso));
  }

  function renderRoundsModalList() {
    const box = document.getElementById('roundsModalList');
    if (!box) return;
    if (!STATE.rounds.length) {
      box.innerHTML = '<div class="p-4 text-center text-xs text-slate-400 bg-white rounded-xl border border-slate-200">ยังไม่มีวงรอบในระบบ</div>';
      return;
    }

    box.innerHTML = STATE.rounds.map(r => {
      const startISO = r.targetDate ? addDaysISO(r.targetDate, -r.toleranceDays) : '';
      const endISO = r.targetDate ? addDaysISO(r.targetDate, r.toleranceDays) : '';
      const fCount = STATE.files.filter(f => f.roundId === r.roundId && f.status !== 'ไม่เกี่ยวข้อง').length;
      return `
        <div class="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <div class="font-bold text-navy-900">${escapeHtml(r.roundName)} <span class="ml-1 px-2 py-0.5 rounded-full bg-blue-100 text-navy-800 text-[10px]">${fCount} ไฟล์</span></div>
            <div class="text-[11px] text-slate-500 mt-0.5">
              วันที่เป้าหมาย: <b>${escapeHtml(r.targetDate || '-')}</b> &bull; ช่วงอัตโนมัติ: ${escapeHtml(formatThaiShortDateJS(startISO))} – ${escapeHtml(formatThaiShortDateJS(endISO))} (±${r.toleranceDays} วัน)
            </div>
          </div>
          <span class="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">AUTO</span>
        </div>
      `;
    }).join('');
  }

  function generateThursdayRoundsUI() {
    const btn = document.getElementById('genThursdayBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'กำลังสร้าง...'; }

    if (IS_GAS) {
      google.script.run
        .withSuccessHandler(res => {
          if (btn) { btn.disabled = false; btn.textContent = 'สร้าง 4 สัปดาห์ทันที'; }
          if (res && res.success) {
            STATE.rounds = res.rounds || STATE.rounds;
            populateRoundSelects();
            renderRoundsModalList();
            showToast(res.message, 'success');
            loadAppData(false, true);
          } else {
            showToast('สร้างวงรอบไม่สำเร็จ: ' + (res && res.message ? res.message : ''), 'error');
          }
        })
        .withFailureHandler(err => {
          if (btn) { btn.disabled = false; btn.textContent = 'สร้าง 4 สัปดาห์ทันที'; }
          showToast('เกิดข้อผิดพลาด: ' + err.message, 'error');
        })
        .generateThursdayRounds({ weeks: 4, toleranceDays: 3 });
    } else {
      setTimeout(() => {
        if (btn) { btn.disabled = false; btn.textContent = 'สร้าง 4 สัปดาห์ทันที'; }
        const base = getNearestThursdayISOJS(new Date());
        for (let w = 0; w < 4; w++) {
          const iso = addDaysISO(base, w * 7);
          const rid = 'ROUND-' + iso.replace(/-/g, '');
          if (!STATE.rounds.some(r => r.roundId === rid)) {
            STATE.rounds.push({ roundId: rid, roundName: 'รอบวันที่ ' + formatThaiShortDateJS(iso), targetDate: iso, toleranceDays: 3, status: 'AUTO', note: '' });
          }
        }
        STATE.rounds.sort((a, b) => String(b.targetDate || '').localeCompare(String(a.targetDate || '')));
        populateRoundSelects();
        renderRoundsModalList();
        showToast('สร้างวงรอบทุกวันพฤหัสบดีล่วงหน้า 4 สัปดาห์แล้ว (โหมดทดสอบ)', 'success');
      }, 160);
    }
  }

  function createNewRoundUI() {
    const targetDate = getElVal('newRoundDate', '');
    const toleranceDays = Number(getElVal('newRoundTolerance', '3')) || 3;
    const roundName = getElVal('newRoundName', '').trim() || ('รอบวันที่ ' + formatThaiShortDateJS(targetDate));
    if (!targetDate) {
      showToast('กรุณาเลือกวันที่ของวงรอบ', 'error');
      return;
    }

    const btn = document.getElementById('createRoundBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'กำลังเพิ่ม...'; }

    if (IS_GAS) {
      google.script.run
        .withSuccessHandler(res => {
          if (btn) { btn.disabled = false; btn.textContent = '+ เพิ่มวงรอบนี้'; }
          if (res && res.success) {
            STATE.rounds = res.rounds || STATE.rounds;
            STATE.selectedRoundId = res.roundId || STATE.selectedRoundId;
            populateRoundSelects();
            renderRoundsModalList();
            showToast(res.message, 'success');
            loadAppData(false, true);
          } else {
            showToast('เพิ่มวงรอบไม่สำเร็จ: ' + (res && res.message ? res.message : ''), 'error');
          }
        })
        .withFailureHandler(err => {
          if (btn) { btn.disabled = false; btn.textContent = '+ เพิ่มวงรอบนี้'; }
          showToast('เกิดข้อผิดพลาด: ' + err.message, 'error');
        })
        .createReportingRound({ targetDate, toleranceDays, roundName });
    } else {
      setTimeout(() => {
        if (btn) { btn.disabled = false; btn.textContent = '+ เพิ่มวงรอบนี้'; }
        const rid = 'ROUND-' + targetDate.replace(/-/g, '');
        const existing = STATE.rounds.find(r => r.roundId === rid);
        if (existing) {
          existing.roundName = roundName;
          existing.toleranceDays = toleranceDays;
        } else {
          STATE.rounds.unshift({ roundId: rid, roundName, targetDate, toleranceDays, status: 'AUTO', note: '' });
        }
        STATE.rounds.sort((a, b) => String(b.targetDate || '').localeCompare(String(a.targetDate || '')));
        STATE.selectedRoundId = rid;
        populateRoundSelects();
        renderRoundsModalList();
        refreshAllViews();
        showToast(`เพิ่ม "${roundName}" แล้ว (โหมดทดสอบ)`, 'success');
      }, 150);
    }
  }

  function runAutoMatchPending() {
    const btn = document.getElementById('autoMatchBtn');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ กำลังจับคู่...'; }

    if (IS_GAS) {
      google.script.run
        .withSuccessHandler(res => {
          if (btn) { btn.disabled = false; btn.textContent = '⚡ จับคู่วันที่'; }
          if (res && res.success) {
            showToast(res.message, res.matchedCount > 0 ? 'success' : 'info');
            if (res.matchedCount > 0) loadAppData(false, true);
          } else {
            showToast('จับคู่วันที่ไม่สำเร็จ: ' + (res && res.message ? res.message : ''), 'error');
          }
        })
        .withFailureHandler(err => {
          if (btn) { btn.disabled = false; btn.textContent = '⚡ จับคู่วันที่'; }
          showToast('เกิดข้อผิดพลาด: ' + err.message, 'error');
        })
        .runAutoMatchPendingFiles();
    } else {
      setTimeout(() => {
        if (btn) { btn.disabled = false; btn.textContent = '⚡ จับคู่วันที่'; }
        let matched = 0;
        STATE.files.forEach(f => {
          if (f.roundId) return;
          const iso = f.fileDate || (extractDateFromTextJS(f.fileName) || {}).iso || '';
          if (iso) {
            const mr = matchRoundByDateJS(iso);
            if (mr) { f.fileDate = iso; f.roundId = mr.roundId; matched++; }
          }
        });
        refreshAllViews();
        showToast(matched > 0 ? `จับคู่ไฟล์เข้าวงรอบสำเร็จ ${matched} ไฟล์` : 'ไม่พบไฟล์รอที่จับคู่ได้เพิ่มเติม', matched > 0 ? 'success' : 'info');
      }, 160);
    }
  }

  // ==========================================================================
  // 7. Modal จัดการหัวข้อพิเศษ / งานจรนอกแบบฟอร์ม (CUSTOM TOPICS)
  // ==========================================================================
  function openCustomTopicModal() {
    const modal = document.getElementById('customTopicModal');
    if (!modal) return;
    renderCustomTopicsModalList();
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  function closeCustomTopicModal() {
    const modal = document.getElementById('customTopicModal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  function autoFillCustomTopicShort() {
    const labelVal = getElVal('customTopicLabel', '').trim();
    const shortInput = document.getElementById('customTopicShort');
    if (!shortInput) return;
    if (!shortInput.dataset.manualEdited) {
      shortInput.value = labelVal.slice(0, 18);
    }
  }

  function renderCustomTopicsModalList() {
    const box = document.getElementById('customTopicsModalList');
    const customTopics = (STATE.topics || []).filter(t => t.isCustom);
    const activeCnt = customTopics.filter(t => t.status !== 'ARCHIVED').length;
    setElText('customTopicCountBadge', `${customTopics.length} หัวข้อ (เปิดใช้งาน ${activeCnt})`);

    if (!box) return;
    if (!customTopics.length) {
      box.innerHTML = '<div class="p-6 text-center text-xs text-slate-400 bg-white rounded-xl border border-slate-200">ยังไม่มีหัวข้อพิเศษในระบบ (เพิ่มใหม่ได้จากฟอร์มด้านบน)</div>';
      return;
    }

    const sorted = customTopics.slice().sort((a, b) => (a.status === 'ARCHIVED' ? 1 : 0) - (b.status === 'ARCHIVED' ? 1 : 0));

    box.innerHTML = sorted.map(ct => {
      const isArchived = ct.status === 'ARCHIVED';
      const showMatrix = ct.showInMatrix !== false;
      const fileCnt = STATE.files.filter(f => f.topicKey === ct.key && f.status !== 'ไม่เกี่ยวข้อง').length;
      const kwValue = ct.keywordsText || (Array.isArray(ct.keywords) ? ct.keywords.join(', ') : '');
      const cardCls = isArchived ? 'bg-slate-100/80 border-slate-200 opacity-85' : 'bg-white border-indigo-200 shadow-xs';

      return `
        <div class="rounded-xl border p-3.5 space-y-2.5 text-xs ${cardCls}">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div class="space-y-0.5 min-w-0">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold ${isArchived ? 'bg-slate-200 text-slate-600' : 'bg-emerald-100 text-emerald-800'}">
                  ${isArchived ? '📦 ปิดงานแล้ว' : '🟢 เปิดใช้งาน'}
                </span>
                <span class="font-bold text-sm text-navy-900">${escapeHtml(ct.label)}</span>
                <span class="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-800 text-[10px] font-bold">ชื่อย่อ: ${escapeHtml(ct.short || ct.label)}</span>
                <span class="px-2 py-0.5 rounded-full bg-blue-100 text-navy-800 text-[10px] font-bold">${fileCnt} ไฟล์</span>
              </div>
              <p class="text-[11px] text-slate-500">
                📂 โฟลเดอร์ Drive: <b class="text-slate-700">${escapeHtml(ct.folderName || '-')}</b>
                ${ct.createdAt ? ' &bull; สร้างเมื่อ ' + escapeHtml(ct.createdAt) : ''}
                ${ct.note ? ' &bull; ' + escapeHtml(ct.note) : ''}
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-1.5 shrink-0">
              ${fileCnt > 0
                ? `<button type="button" onclick="openCustomTopicFiles('${escapeJs(ct.key)}')"
                    class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-blue-50 hover:bg-blue-100 text-navy-800 border border-blue-200 transition">
                    📂 ดูไฟล์ (${fileCnt})
                  </button>` : ''}
              ${!isArchived
                ? `<button type="button" onclick="toggleCustomTopicMatrixUI('${escapeJs(ct.key)}')"
                    class="px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                      showMatrix ? 'bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border-indigo-300' : 'bg-white hover:bg-slate-100 text-slate-500 border-slate-300'
                    }">
                    ${showMatrix ? '✓ แสดงในตาราง' : '○ ซ่อนจากตาราง'}
                  </button>` : ''}
              <button type="button" onclick="toggleCustomTopicStatusUI('${escapeJs(ct.key)}')"
                class="px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                  isArchived ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
                }">
                ${isArchived ? '♻️ เปิดใช้งานอีกครั้ง' : '📦 ปิดงาน'}
              </button>
            </div>
          </div>

          <div class="flex flex-col sm:flex-row sm:items-center gap-1.5 pt-2 border-t border-slate-200/70">
            <span class="text-[11px] font-bold text-slate-500 shrink-0">คำสำคัญให้บอทเดา:</span>
            <input id="ctKwInput-${escapeHtml(ct.key)}" type="text" value="${escapeHtml(kwValue)}"
              placeholder="คั่นด้วยจุลภาค เช่น สงกรานต์, เทศกาล"
              class="flex-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500" />
            <button type="button" onclick="saveCustomTopicKeywordsUI('${escapeJs(ct.key)}')"
              class="px-3 py-1 rounded-lg text-[11px] font-bold bg-navy-700 hover:bg-navy-800 text-white transition shrink-0">
              💾 บันทึกคำสำคัญ
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  function applyUpdatedTopicsFromServer(topicsList) {
    if (!Array.isArray(topicsList)) return;
    STATE.topics = topicsList.map(t => {
      const def = DEFAULT_TOPICS.find(d => d.key === t.key);
      return Object.assign({}, t, {
        group: t.group || (def ? def.group : (t.isCustom ? 'CUSTOM' : 'OTHER')),
        short: t.short || (def ? def.short : t.label),
        isCustom: Boolean(t.isCustom),
        status: t.status || 'ACTIVE',
        showInMatrix: t.showInMatrix !== false,
        keywords: Array.isArray(t.keywords) ? t.keywords : [],
        keywordsText: t.keywordsText || (Array.isArray(t.keywords) ? t.keywords.join(', ') : '')
      });
    });
    populateFilterSelects();
    if (typeof populateUploadDefaultSelects === 'function') populateUploadDefaultSelects();
    renderCustomTopicsModalList();
    refreshAllViews();
  }

  function createCustomTopicUI() {
    const label = getElVal('customTopicLabel', '').trim();
    const shortName = getElVal('customTopicShort', '').trim() || label.slice(0, 18);
    const keywordsText = getElVal('customTopicKeywords', '').trim();
    const note = getElVal('customTopicNote', '').trim();
    const showEl = document.getElementById('customTopicShowInMatrix');
    const showInMatrix = showEl ? Boolean(showEl.checked) : true;

    if (!label) {
      showToast('กรุณาระบุชื่อหัวข้อพิเศษ / ชื่อโครงการ', 'error');
      return;
    }

    const btn = document.getElementById('createCustomTopicBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'กำลังสร้าง...'; }

    const clearForm = () => {
      setElVal('customTopicLabel', '');
      setElVal('customTopicShort', '');
      setElVal('customTopicKeywords', '');
      setElVal('customTopicNote', '');
      const sInp = document.getElementById('customTopicShort');
      if (sInp) delete sInp.dataset.manualEdited;
      if (showEl) showEl.checked = true;
    };

    const payload = { label, short: shortName, keywordsText, showInMatrix, note };

    if (IS_GAS) {
      google.script.run
        .withSuccessHandler(res => {
          if (btn) { btn.disabled = false; btn.textContent = '➕ สร้างหัวข้อพิเศษนี้'; }
          if (res && res.success) {
            clearForm();
            applyUpdatedTopicsFromServer(res.topics);
            showToast(res.message || 'สร้างหัวข้อพิเศษเรียบร้อยแล้ว', 'success');
          } else {
            showToast('สร้างหัวข้อพิเศษไม่สำเร็จ: ' + (res && res.message ? res.message : ''), 'error');
          }
        })
        .withFailureHandler(err => {
          if (btn) { btn.disabled = false; btn.textContent = '➕ สร้างหัวข้อพิเศษนี้'; }
          showToast('เกิดข้อผิดพลาด: ' + err.message, 'error');
        })
        .createCustomTopic(payload);
    } else {
      setTimeout(() => {
        if (btn) { btn.disabled = false; btn.textContent = '➕ สร้างหัวข้อพิเศษนี้'; }
        const dup = STATE.topics.find(t => t.label.toLowerCase() === label.toLowerCase());
        if (dup) {
          showToast(`มีหัวข้อชื่อ "${label}" อยู่ในระบบแล้ว`, 'error');
          return;
        }
        const kws = keywordsText ? keywordsText.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean) : [label];
        const key = 'CUSTOM_' + Date.now();
        const folderName = '07_พิเศษ_' + label.replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 40);
        const nowStr = new Date().toLocaleDateString('th-TH') + ' ' + new Date().toTimeString().slice(0, 8);
        STATE.topics.push({
          key, group: 'CUSTOM', label, short: shortName, folderName,
          keywords: kws, keywordsText: kws.join(', '),
          status: 'ACTIVE', showInMatrix, isCustom: true, createdAt: nowStr, note
        });
        clearForm();
        applyUpdatedTopicsFromServer(STATE.topics);
        showToast(`เพิ่มหัวข้อพิเศษ "${label}" เรียบร้อยแล้ว (โหมดทดสอบ)`, 'success');
      }, 150);
    }
  }

  function updateCustomTopicOnServer(payload) {
    if (IS_GAS) {
      google.script.run
        .withSuccessHandler(res => {
          if (res && res.success) {
            applyUpdatedTopicsFromServer(res.topics);
            showToast(res.message || 'อัปเดตหัวข้อพิเศษแล้ว', 'success');
          } else {
            showToast('อัปเดตไม่สำเร็จ: ' + (res && res.message ? res.message : ''), 'error');
          }
        })
        .withFailureHandler(err => {
          showToast('เกิดข้อผิดพลาด: ' + err.message, 'error');
        })
        .updateCustomTopic(payload);
    } else {
      const target = STATE.topics.find(t => t.key === payload.key);
      if (!target) return;
      if (Object.prototype.hasOwnProperty.call(payload, 'status')) target.status = payload.status;
      if (Object.prototype.hasOwnProperty.call(payload, 'showInMatrix')) target.showInMatrix = payload.showInMatrix;
      if (Object.prototype.hasOwnProperty.call(payload, 'keywordsText')) {
        const kws = String(payload.keywordsText || '').split(/[,;\n]+/).map(s => s.trim()).filter(Boolean);
        target.keywords = kws;
        target.keywordsText = kws.join(', ');
      }
      applyUpdatedTopicsFromServer(STATE.topics);
      showToast(
        payload.status === 'ARCHIVED' ? `ปิดงานหัวข้อ "${target.label}" แล้ว` : `อัปเดตหัวข้อ "${target.label}" เรียบร้อยแล้ว (โหมดทดสอบ)`,
        'success'
      );
    }
  }

  function toggleCustomTopicMatrixUI(topicKey) {
    const ct = getTopicObjByKey(topicKey);
    if (!ct) return;
    updateCustomTopicOnServer({ key: ct.key, showInMatrix: !(ct.showInMatrix !== false) });
  }

  function toggleCustomTopicStatusUI(topicKey) {
    const ct = getTopicObjByKey(topicKey);
    if (!ct) return;
    updateCustomTopicOnServer({ key: ct.key, status: (ct.status === 'ARCHIVED') ? 'ACTIVE' : 'ARCHIVED' });
  }

  function saveCustomTopicKeywordsUI(topicKey) {
    const inp = document.getElementById('ctKwInput-' + topicKey);
    if (!inp) return;
    updateCustomTopicOnServer({ key: topicKey, keywordsText: inp.value.trim() });
  }

  function openCustomTopicFiles(topicKey) {
    closeCustomTopicModal();
    openFilteredFiles('ALL', topicKey, true);
  }

  // ==========================================================================
  // 8. จุดเริ่มต้นการทำงานเมื่อโหลดหน้าเว็บเสร็จสมบูรณ์ (Bootstrap)
  // ==========================================================================
  document.addEventListener('DOMContentLoaded', () => {
    const shortInput = document.getElementById('customTopicShort');
    if (shortInput) {
      shortInput.addEventListener('input', () => {
        if (shortInput.value.trim()) shortInput.dataset.manualEdited = '1';
        else delete shortInput.dataset.manualEdited;
      });
    }

    // แจ้งเตือนเบราว์เซอร์ก่อนปิด/รีเฟรชแท็บหากมีข้อมูลหน้าสรุปที่ยังไม่บันทึก
    window.addEventListener('beforeunload', (e) => {
      if (typeof hasUnsavedSummaryChanges === 'function' && hasUnsavedSummaryChanges()) {
        e.preventDefault();
        e.returnValue = '';
      }
    });

    // หากเปิดไฟล์ย่อยนี้เดี่ยวๆ นอก Index.html ให้แสดงคำแนะนำการใช้งาน
    if (!document.getElementById('view-HOME') && !document.getElementById('view-TRACKER') && document.body) {
      document.body.style.fontFamily = "'Sarabun', sans-serif";
      document.body.style.background = '#f1f5f9';
      document.body.style.padding = '32px 16px';
      const box = document.createElement('div');
      box.style.cssText = 'max-width:600px;margin:0 auto;background:#fff;border:1px solid #cbd5e1;border-radius:16px;padding:24px;color:#0f172a;';
      box.innerHTML = '<h2 style="margin:0 0 8px;font-size:18px;color:#0f1f4b;">ℹ️ ไฟล์ JS_02_Tracker.html</h2><p style="margin:0;font-size:14px;line-height:1.65;color:#475569;">ไฟล์นี้ทำงานร่วมกับ <b>Index.html</b> ผ่านคำสั่ง <code>&lt;?!= include(\'JS_02_Tracker\'); ?&gt;</code> ใน Google Apps Script ครับ</p>';
      document.body.appendChild(box);
      return;
    }

    setupTrackerAutoRefresh();
    loadAppData(false, true);
  });
