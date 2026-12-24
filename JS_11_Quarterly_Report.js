/**
 * ============================================================================
 * ระบบรวบรวมไฟล์และติดตามการรายงาน ชมส. ปีงบประมาณ พ.ศ. 2570
 * ไฟล์โมดูลเสริมที่ 16 (ไฟล์แยกอิสระ): JS_11_Quarterly_Report.js (v4 — ฉบับเต็มสมบูรณ์ 100%)
 * หน้าที่:
 *   1. แทรกปุ่ม "รายงานไตรมาส (Word/A4)" ลงในหน้า 6 (นำเสนอผู้บริหาร) อัตโนมัติ
 *      โดยไม่ต้องแก้ไฟล์ JS_06_Executive_Board.js
 *   2. เปิดหน้าต่างสร้าง "แบบรายงานผลการขับเคลื่อนการปฏิบัติงานตามนโยบาย ตร. รายไตรมาส"
 *      ครบทั้ง 5 ส่วนตรงตามแบบฟอร์มต้นฉบับ (รอบ 3 เดือน / 6 เดือน / 9 เดือน / 12 เดือน)
 *   3. ระบบ Auto-Save ร่างรายงานลง localStorage แยกตาม (ไตรมาส + หน่วย) ทันทีที่พิมพ์แก้ไข
 *      ไม่เขียนทับข้อความเชิงคุณภาพที่เกลาไว้เมื่อปิดหน้าต่างหรือรีเฟรชหน้าเว็บ
 *   4. ดึงตัวเลขสถิติเชิงปริมาณ ร้อยละผลลัพธ์ สภาพปัญหา (ฟอร์ม 2, 3, 7), ดึงปัญหาอุปสรรคจริง
 *      จากเอกสาร 12.1–12.3 และ 13 อัตโนมัติ และแผน Next Steps (ปฏิทิน 2097 + ข้อ 14-17, 19)
 *   5. จัดการภาพถ่ายรายงานรายไตรมาสผ่าน GS_06_Quarterly_Photos.gs:
 *      - ผูก 1 QR Code ต่อ 1 ไตรมาส สร้างเป็น Base64 PNG ออฟไลน์ 100% ฝังลง Word (.doc) และ One Page A4
 *      - อัปโหลดภาพจากเครื่องเข้าแต่ละหมวดได้เอง + หยิบจากคลัง LINE + กดดาว ⭐ เลือกภาพเด่น 4 หมวดแสดงบน One Page A4
 *   6. จำข้อมูลผู้ประสานงาน (ส่วนที่ 4) ไว้ใน localStorage ใช้ซ้ำได้ทุกไตรมาส
 *   7. ส่งออกได้ 3 รูปแบบ: ไฟล์ Word (.doc), One Page Infographic (A4 แนวตั้ง พร้อมแถบภาพเด่น) และคัดลอกส่ง LINE
 * ============================================================================
 */

(function () {
  'use strict';

  const STORAGE_KEY_COORD = 'crs2570_quarterly_coord_v1';
  const STORAGE_KEY_DRAFT = 'crs2570_quarterly_draft_v1';

  // นิยามรอบไตรมาสทั้ง 4 รอบของปีงบประมาณ พ.ศ. 2570
  const QUARTER_DEFS = {
    Q1: {
      key: 'Q1',
      label: 'รอบ 3 เดือน (1 ต.ค. – 31 ธ.ค. 69)',
      shortLabel: 'ไตรมาส 1 (รอบ 3 เดือน)',
      periodKey: '6M',
      startISO: '2026-10-01',
      endISO: '2026-12-31',
      nextStartISO: '2027-01-01',
      nextEndISO: '2027-03-31',
      nextLabel: 'ไตรมาส 2 (ม.ค. – มี.ค. 70)',
      focusForms: ['FORM_1_1', 'FORM_1_2', 'FORM_2', 'FORM_3', 'FORM_4', 'FORM_5', 'FORM_7', 'FORM_TAMBON', 'FORM_WORKGROUP', 'DOC_2', 'DOC_7']
    },
    Q2: {
      key: 'Q2',
      label: 'รอบ 6 เดือน (1 ต.ค. 69 – 31 มี.ค. 70)',
      shortLabel: 'ไตรมาส 2 (รอบ 6 เดือน)',
      periodKey: '6M',
      startISO: '2026-10-01',
      endISO: '2027-03-31',
      nextStartISO: '2027-04-01',
      nextEndISO: '2027-06-30',
      nextLabel: 'ไตรมาส 3 (เม.ย. – มิ.ย. 70)',
      focusForms: null
    },
    Q3: {
      key: 'Q3',
      label: 'รอบ 9 เดือน (1 ต.ค. 69 – 30 มิ.ย. 70)',
      shortLabel: 'ไตรมาส 3 (รอบ 9 เดือน)',
      periodKey: '6M',
      startISO: '2026-10-01',
      endISO: '2027-06-30',
      nextStartISO: '2027-07-01',
      nextEndISO: '2027-09-30',
      nextLabel: 'ไตรมาส 4 (ก.ค. – ก.ย. 70)',
      focusForms: null
    },
    Q4: {
      key: 'Q4',
      label: 'รอบ 12 เดือน (1 ต.ค. 69 – 30 ก.ย. 70)',
      shortLabel: 'ไตรมาส 4 (รอบ 12 เดือน)',
      periodKey: '12M',
      startISO: '2026-10-01',
      endISO: '2027-09-30',
      nextStartISO: '2027-10-01',
      nextEndISO: '2027-12-31',
      nextLabel: 'ปีงบประมาณ พ.ศ. 2571',
      focusForms: null
    }
  };

  // รายการ 9 นโยบาย ผบ.ตร. ตรงตามแบบฟอร์ม PDF
  const POLICIES_9 = [
    { id: 'p1', label: 'ข้อที่ 1 พิทักษ์ ปกป้อง และเทิดพระเกียรติ สถาบันพระมหากษัตริย์' },
    { id: 'p2', label: 'ข้อที่ 2 ปราบปรามอาชญากรรมที่ส่งผลกระทบต่อประชาชนอย่างเด็ดขาด' },
    { id: 'p3', label: 'ข้อที่ 3 เพิ่มศักยภาพการให้บริการยกระดับสถานีตำรวจ' },
    { id: 'p4', label: 'ข้อที่ 4 ขับเคลื่อนงานด้วยหลักตำรวจชุมชน (Community Policing)' },
    { id: 'p5', label: 'ข้อที่ 5 ลดอุบัติเหตุบนท้องถนน' },
    { id: 'p6', label: 'ข้อที่ 6 นำเทคโนโลยี AI มาขับเคลื่อนการปฏิบัติงาน' },
    { id: 'p7', label: 'ข้อที่ 7 เพิ่มประสิทธิภาพการสื่อสารภายในองค์กร' },
    { id: 'p8', label: 'ข้อที่ 8 แก้ไขปรับปรุงกฎหมายและระเบียบ' },
    { id: 'p9', label: 'ข้อที่ 9 ภาวะผู้นำที่เป็นแบบอย่าง FIT FAIR FUN' }
  ];

  // โครงสร้าง 4 โฟลเดอร์ย่อยภาพถ่าย (ตรงกับ GS_06_Quarterly_Photos.gs และข้อ 5.2 ของแบบรายงาน)
  const PHOTO_CATEGORIES = [
    { key: 'CAT_1', code: '5.2.1', chkId: 'qrImgChk1', label: 'ผบ.ตร.',                                folderName: '5.2.1_ผบ.ตร.',                                targetCount: 5 },
    { key: 'CAT_2', code: '5.2.2', chkId: 'qrImgChk2', label: 'ระดับ ตร. หรือที่ได้รับมอบหมาย',         folderName: '5.2.2_ระดับตร_หรือที่ได้รับมอบหมาย',          targetCount: 5 },
    { key: 'CAT_3', code: '5.2.3', chkId: 'qrImgChk3', label: 'ผู้ปฏิบัติงานหรือผู้เข้ารับการฝึกอบรม',  folderName: '5.2.3_ผู้ปฏิบัติงาน_หรือผู้เข้ารับการฝึกอบรม', targetCount: 5 },
    { key: 'CAT_4', code: '5.2.4', chkId: 'qrImgChk4', label: 'กิจกรรมผลงาน',                           folderName: '5.2.4_กิจกรรมผลงาน',                           targetCount: 5 }
  ];

  // สถานะภายในของโมดูล
  const QR_STATE = {
    initialized: false,
    modalMounted: false,
    quarterKey: 'Q1',
    unitFilter: 'ALL',
    activeSubTab: 'SEC12', // 'SEC12' | 'SEC3' | 'SEC45'
    lastSnapshotBundle: null,
    // สถานะ Auto-Save ร่างรายงาน
    autoSaveTimer: null,
    isApplyingFields: false,
    draftLoadedFromStorage: false,
    lastDraftSavedAt: '',
    // สถานะภาพเด่น 4 หมวดสำหรับ One Page A4 + แคช QR Base64 ออฟไลน์
    featuredPhotoByCat: {},        // { "Q1": { CAT_1: fileId, ... } }
    includeFeaturedPhotos: true,
    cachedQrUrl: '',
    cachedQrDataUrl: '',
    obstaclesPrefetchKey: '',
    // สถานะจัดการภาพถ่ายรายไตรมาส (เชื่อมต่อ GS_06_Quarterly_Photos.gs)
    photoFolderCache: {},          // { Q1: { folderUrl, quarterFolderName, totalPhotos, categories: {...} } }
    photoLoadingQuarter: '',
    photoUploadingCat: '',
    photoUploadStatusText: '',
    photoBusyFileId: '',
    photoDeleteConfirmId: '',
    photoDeleteConfirmTimer: null,
    inboxPickerOpen: false,
    inboxPickerTargetCat: 'CAT_4',
    inboxPickerSearch: '',
    inboxPickerBusyId: ''
  };

  // ==========================================================================
  // 1. ตัวช่วยพื้นฐาน (ปลอดภัย ไม่พึ่งพาตัวแปรภายนอกแบบแข็งตัว)
  // ==========================================================================
  function safeState() {
    try { return (typeof STATE !== 'undefined' && STATE) ? STATE : {}; } catch (e) { return {}; }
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

  function nl2brHtml(str) {
    return escHtml(str).replace(/\r?\n/g, '<br/>');
  }

  function fmtNum(val) {
    return (Number(val || 0) || 0).toLocaleString('th-TH');
  }

  function fmtBahtLocal(val) {
    return (Number(val || 0) || 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function safeToast(msg, type) {
    try {
      if (typeof showToast === 'function') { showToast(msg, type || 'info'); return; }
    } catch (e) {}
    console.log('[QuarterlyReport]', msg);
  }

  function safeReadStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }

  function safeWriteStorage(key, obj) {
    try { localStorage.setItem(key, JSON.stringify(obj)); } catch (e) {}
  }

  function detectDefaultQuarterKey() {
    const todayISO = (typeof getTodayISOJS === 'function') ? getTodayISOJS() : new Date().toISOString().slice(0, 10);
    if (todayISO <= '2027-01-20') return 'Q1';
    if (todayISO <= '2027-04-30') return 'Q2';
    if (todayISO <= '2027-07-31') return 'Q3';
    return 'Q4';
  }

  function getEl(id) {
    return document.getElementById(id);
  }

  function getVal(id, fb) {
    const el = getEl(id);
    return el ? el.value : (fb !== undefined ? fb : '');
  }

  function setVal(id, v) {
    const el = getEl(id);
    if (el) el.value = (v != null ? v : '');
  }

  function getChk(id) {
    const el = getEl(id);
    return el ? Boolean(el.checked) : false;
  }

  function setChk(id, b) {
    const el = getEl(id);
    if (el) el.checked = Boolean(b);
  }

  function canCallGas() {
    try {
      if (typeof IS_GAS !== 'undefined') return Boolean(IS_GAS);
    } catch (e) {}
    return Boolean(window.google && window.google.script && window.google.script.run);
  }

  /**
   * เรียกฟังก์ชัน Google Apps Script แบบ Promise (รองรับส่งพารามิเตอร์ได้หลายตัว)
   */
  function callGasAsync(fnName) {
    const extraArgs = Array.prototype.slice.call(arguments, 1);
    return new Promise(function (resolve, reject) {
      if (!canCallGas()) {
        reject(new Error('DEMO_MODE'));
        return;
      }
      try {
        const runner = window.google.script.run
          .withSuccessHandler(function (res) { resolve(res); })
          .withFailureHandler(function (err) { reject(err || new Error('Server error')); });
        if (typeof runner[fnName] !== 'function') {
          reject(new Error('ไม่พบฟังก์ชัน ' + fnName + ' (กรุณา Deploy Apps Script เวอร์ชันล่าสุด)'));
          return;
        }
        runner[fnName].apply(runner, extraArgs);
      } catch (err) {
        reject(err);
      }
    });
  }

  function readFileAsDataURL(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result || '')); };
      reader.onerror = function () { reject(new Error('ไม่สามารถอ่านไฟล์ภาพจากเครื่องได้')); };
      reader.readAsDataURL(file);
    });
  }

  function buildDemoQuarterPhotoState(qKey) {
    const folderNames = {
      Q1: 'Q1_รอบ3เดือน_ตค69-ธค69',
      Q2: 'Q2_รอบ6เดือน_ตค69-มีค70',
      Q3: 'Q3_รอบ9เดือน_ตค69-มิย70',
      Q4: 'Q4_รอบ12เดือน_ตค69-กย70'
    };
    const qMeta = QUARTER_DEFS[qKey] || QUARTER_DEFS.Q1;
    const cats = {};
    PHOTO_CATEGORIES.forEach(function (c) {
      cats[c.key] = {
        key: c.key,
        code: c.code,
        label: c.label,
        folderName: c.folderName,
        targetCount: c.targetCount,
        folderId: 'DEMO_' + qKey + '_' + c.key,
        folderUrl: 'https://drive.google.com/drive/folders/DEMO_' + qKey + '_' + c.key,
        count: 0,
        photos: []
      };
    });
    return {
      success: true,
      quarterKey: qKey,
      quarterLabel: qMeta.label,
      quarterFolderName: folderNames[qKey] || folderNames.Q1,
      folderId: 'DEMO_' + qKey,
      folderUrl: 'https://drive.google.com/drive/folders/DEMO_' + qKey,
      shareWarning: '',
      totalPhotos: 0,
      categories: cats
    };
  }

  // ==========================================================================
  // 2. ระบบ Auto-Save ร่างรายงานไตรมาส + ข้อมูลผู้ประสานงาน + QR Base64 ออฟไลน์
  // ==========================================================================
  function getDraftCompositeKey(qKey, unitFilter) {
    return String(qKey || 'Q1') + '__' + String(unitFilter || 'ALL');
  }

  function formatNowShortTime() {
    const now = new Date();
    return String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
  }

  function updateAutoSaveStatusUI(textStr, tone) {
    const el = getEl('qrAutoSaveStatusBadge');
    if (!el) return;
    if (!textStr) {
      el.classList.add('hidden');
      el.textContent = '';
      return;
    }
    const clsMap = {
      saved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      loaded: 'bg-indigo-50 text-indigo-800 border-indigo-200',
      saving: 'bg-amber-50 text-amber-800 border-amber-200'
    };
    el.className = 'px-2.5 py-1 rounded-full border font-bold text-[11px] ' + (clsMap[tone] || clsMap.saved);
    el.textContent = textStr;
    el.classList.remove('hidden');
  }

  function readAllSavedDraftsMap() {
    const map = safeReadStorage(STORAGE_KEY_DRAFT, {});
    return (map && typeof map === 'object') ? map : {};
  }

  function saveQuarterlyDraftToStorage(silentOpt) {
    if (QR_STATE.isApplyingFields) return;
    const qKey = getVal('qrQuarterSelect', QR_STATE.quarterKey || 'Q1');
    const uKey = getVal('qrUnitSelect', QR_STATE.unitFilter || 'ALL');
    const compKey = getDraftCompositeKey(qKey, uKey);

    const polObj = { govBorder: getChk('qrPol_govBorder') };
    POLICIES_9.forEach(function (p) { polObj[p.id] = getChk('qrPol_' + p.id); });

    const savedTime = formatNowShortTime();
    const record = {
      savedAt: savedTime,
      savedISO: new Date().toISOString(),
      unitTitle: getVal('qrUnitTitle', ''),
      otherResultTitle: getVal('qrOtherResultTitle', ''),
      policies: polObj,
      sec2_1: getVal('qrSec2_1', ''),
      sec2_2: getVal('qrSec2_2', ''),
      sec2_3: getVal('qrSec2_3', ''),
      sec2_4: getVal('qrSec2_4', ''),
      sec2_5: getVal('qrSec2_5', ''),
      sec2_6: getVal('qrSec2_6', ''),
      chkBudgetObs: getChk('qrChkBudgetObs'),
      sec3_1_budget: getVal('qrSec3_1_budget', ''),
      sec3_1_budget_fix: getVal('qrSec3_1_budget_fix', ''),
      chkMethodObs: getChk('qrChkMethodObs'),
      sec3_1_method: getVal('qrSec3_1_method', ''),
      sec3_1_method_fix: getVal('qrSec3_1_method_fix', ''),
      sec3_2_next: getVal('qrSec3_2_next', ''),
      includeFeaturedPhotos: getChk('qrIncludeFeaturedPhotosChk'),
      featuredPhotoByCat: QR_STATE.featuredPhotoByCat[qKey] || {}
    };

    const allMap = readAllSavedDraftsMap();
    allMap[compKey] = record;
    safeWriteStorage(STORAGE_KEY_DRAFT, allMap);

    QR_STATE.lastDraftSavedAt = savedTime;
    QR_STATE.draftLoadedFromStorage = true;
    updateAutoSaveStatusUI('💾 บันทึกร่างอัตโนมัติ ' + savedTime + ' น.', 'saved');
    if (!silentOpt) {
      safeToast('บันทึกร่างรายงานไตรมาสเก็บไว้ในเครื่องแล้ว', 'success');
    }
  }

  function scheduleAutoSaveDraft() {
    if (QR_STATE.isApplyingFields) return;
    updateAutoSaveStatusUI('⏳ กำลังบันทึกร่าง...', 'saving');
    clearTimeout(QR_STATE.autoSaveTimer);
    QR_STATE.autoSaveTimer = setTimeout(function () {
      saveQuarterlyDraftToStorage(true);
    }, 450);
  }

  function applySavedDraftToForm(savedRec, qKey) {
    if (!savedRec || typeof savedRec !== 'object') return false;
    QR_STATE.isApplyingFields = true;
    try {
      setVal('qrUnitTitle', savedRec.unitTitle || '');
      setVal('qrOtherResultTitle', savedRec.otherResultTitle || '');
      const pol = savedRec.policies || {};
      setChk('qrPol_govBorder', Boolean(pol.govBorder));
      POLICIES_9.forEach(function (p) { setChk('qrPol_' + p.id, Boolean(pol[p.id])); });

      setVal('qrSec2_1', savedRec.sec2_1 || '');
      setVal('qrSec2_2', savedRec.sec2_2 || '');
      setVal('qrSec2_3', savedRec.sec2_3 || '');
      setVal('qrSec2_4', savedRec.sec2_4 || '');
      setVal('qrSec2_5', savedRec.sec2_5 || '');
      setVal('qrSec2_6', savedRec.sec2_6 || '');

      setChk('qrChkBudgetObs', savedRec.chkBudgetObs !== false);
      setVal('qrSec3_1_budget', savedRec.sec3_1_budget || '');
      setVal('qrSec3_1_budget_fix', savedRec.sec3_1_budget_fix || '');
      setChk('qrChkMethodObs', savedRec.chkMethodObs !== false);
      setVal('qrSec3_1_method', savedRec.sec3_1_method || '');
      setVal('qrSec3_1_method_fix', savedRec.sec3_1_method_fix || '');
      setVal('qrSec3_2_next', savedRec.sec3_2_next || '');

      QR_STATE.includeFeaturedPhotos = (savedRec.includeFeaturedPhotos !== false);
      setChk('qrIncludeFeaturedPhotosChk', QR_STATE.includeFeaturedPhotos);
      if (savedRec.featuredPhotoByCat && typeof savedRec.featuredPhotoByCat === 'object') {
        QR_STATE.featuredPhotoByCat[qKey] = Object.assign({}, savedRec.featuredPhotoByCat);
      }
    } finally {
      QR_STATE.isApplyingFields = false;
    }

    QR_STATE.draftLoadedFromStorage = true;
    QR_STATE.lastDraftSavedAt = savedRec.savedAt || '';
    updateAutoSaveStatusUI('💾 โหลดร่างที่บันทึกไว้ (' + (savedRec.savedAt || 'ล่าสุด') + ' น.)', 'loaded');
    return true;
  }

  function loadSavedCoordinatorProfile() {
    const saved = safeReadStorage(STORAGE_KEY_COORD, {});
    if (!saved || typeof saved !== 'object') return;
    setVal('qrCoord1Name', saved.c1Name || '');
    setVal('qrCoord1Pos', saved.c1Pos || '');
    setVal('qrCoord1Phone', saved.c1Phone || '');
    setVal('qrCoord1Line', saved.c1Line || '');
    setVal('qrCoord2Name', saved.c2Name || '');
    setVal('qrCoord2Pos', saved.c2Pos || '');
    setVal('qrCoord2Phone', saved.c2Phone || '');
    setVal('qrCoord2Line', saved.c2Line || '');
  }

  function saveCoordinatorProfile(notifyToast) {
    const existing = safeReadStorage(STORAGE_KEY_COORD, {});
    const qKey = getVal('qrQuarterSelect', QR_STATE.quarterKey || 'Q1');
    const customUrls = (existing && existing.customUrls && typeof existing.customUrls === 'object')
      ? Object.assign({}, existing.customUrls)
      : {};
    const curUrl = getVal('qrPhotoFolderUrl', '').trim();
    if (curUrl) customUrls[qKey] = curUrl;

    safeWriteStorage(STORAGE_KEY_COORD, {
      c1Name: getVal('qrCoord1Name', '').trim(),
      c1Pos: getVal('qrCoord1Pos', '').trim(),
      c1Phone: getVal('qrCoord1Phone', '').trim(),
      c1Line: getVal('qrCoord1Line', '').trim(),
      c2Name: getVal('qrCoord2Name', '').trim(),
      c2Pos: getVal('qrCoord2Pos', '').trim(),
      c2Phone: getVal('qrCoord2Phone', '').trim(),
      c2Line: getVal('qrCoord2Line', '').trim(),
      customUrls: customUrls
    });

    if (notifyToast) {
      safeToast('บันทึกข้อมูลผู้ประสานงานไว้ในเครื่องเพื่อใช้ซ้ำทุกไตรมาสแล้ว', 'success');
    }
  }

  /**
   * สร้าง QR Code เป็น Base64 PNG ออฟไลน์ 100% บน Canvas ด้วย qrcode-generator
   * ไม่ต้องพึ่งอินเทอร์เน็ตตอนเปิดไฟล์ Word (.doc) หรือหน้า One Page A4
   */
  function generateLocalQrBase64Sync(urlStr) {
    const clean = String(urlStr || '').trim();
    if (!/^https?:\/\//i.test(clean)) return '';
    if (QR_STATE.cachedQrUrl === clean && QR_STATE.cachedQrDataUrl) {
      return QR_STATE.cachedQrDataUrl;
    }

    try {
      if (typeof window.qrcode === 'function') {
        const qr = window.qrcode(0, 'M');
        qr.addData(clean);
        qr.make();

        const moduleCount = qr.getModuleCount();
        const quietZone = 3;
        const totalModules = moduleCount + quietZone * 2;
        const targetPx = 240;
        const cellSize = Math.max(3, Math.floor(targetPx / totalModules));
        const canvasSize = cellSize * totalModules;

        const canvas = document.createElement('canvas');
        canvas.width = canvasSize;
        canvas.height = canvasSize;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvasSize, canvasSize);
        ctx.fillStyle = '#0F1F4B';

        for (let r = 0; r < moduleCount; r++) {
          for (let c = 0; c < moduleCount; c++) {
            if (qr.isDark(r, c)) {
              ctx.fillRect((c + quietZone) * cellSize, (r + quietZone) * cellSize, cellSize, cellSize);
            }
          }
        }

        const dataUrl = canvas.toDataURL('image/png');
        QR_STATE.cachedQrUrl = clean;
        QR_STATE.cachedQrDataUrl = dataUrl;
        return dataUrl;
      }
    } catch (err) {
      console.warn('[QuarterlyReport] Local QR canvas error:', err);
    }
    return '';
  }

  function getQrImageUrl(urlStr) {
    const clean = String(urlStr || '').trim();
    if (!/^https?:\/\//i.test(clean)) return '';
    const localB64 = generateLocalQrBase64Sync(clean);
    if (localB64) return localB64;
    return 'https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=6&data=' + encodeURIComponent(clean);
  }

  /**
   * คืนภาพ QR Code แบบ Base64 PNG ออฟไลน์ (สร้างบนเครื่องก่อน หากไม่มีไลบรารีจะดึงแปลงเป็น Base64 ให้)
   */
  async function ensureQrBase64Ready(urlStr) {
    const clean = String(urlStr || '').trim();
    if (!/^https?:\/\//i.test(clean)) return '';

    const localDataUrl = generateLocalQrBase64Sync(clean);
    if (localDataUrl) return localDataUrl;

    const remoteUrl = 'https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=6&data=' + encodeURIComponent(clean);
    try {
      const resp = await fetch(remoteUrl, { mode: 'cors' });
      if (resp.ok) {
        const blob = await resp.blob();
        const b64 = await new Promise(function (resolve, reject) {
          const fr = new FileReader();
          fr.onload = function () { resolve(String(fr.result || '')); };
          fr.onerror = reject;
          fr.readAsDataURL(blob);
        });
        if (b64 && b64.indexOf('data:image/') === 0) {
          QR_STATE.cachedQrUrl = clean;
          QR_STATE.cachedQrDataUrl = b64;
          return b64;
        }
      }
    } catch (e) {}
    return remoteUrl;
  }

  function updateQrPreview() {
    const url = getVal('qrPhotoFolderUrl', '').trim();
    const box = getEl('qrCodePreviewBox');
    const openBtn = getEl('qrOpenQuarterFolderBtn');
    const cap = getEl('qrCodeCaptionText');

    if (openBtn) {
      if (/^https?:\/\//i.test(url)) {
        openBtn.href = url;
        openBtn.classList.remove('hidden');
      } else {
        openBtn.classList.add('hidden');
      }
    }

    if (!box) return;
    if (!/^https?:\/\//i.test(url)) {
      box.innerHTML = '<span class="text-[10px] text-slate-400">วางลิงก์โฟลเดอร์ Drive เพื่อสร้าง QR</span>';
      if (cap) cap.textContent = 'ยังไม่มีลิงก์โฟลเดอร์ภาพ';
      return;
    }

    const src = getQrImageUrl(url);
    box.innerHTML = '<img src="' + escHtml(src) + '" alt="QR Code โฟลเดอร์ภาพ" class="w-full h-full object-contain" />';
    if (cap) {
      const isOffline = (src.indexOf('data:image/') === 0);
      cap.textContent = isOffline
        ? 'สร้างแบบออฟไลน์ (Base64) • สแกนเห็นครบ 4 โฟลเดอร์ย่อย'
        : 'สแกนทีเดียวเห็นครบทั้ง 4 โฟลเดอร์ย่อย';
    }
  }

  async function downloadQrCodePng() {
    const url = getVal('qrPhotoFolderUrl', '').trim();
    if (!/^https?:\/\//i.test(url)) {
      safeToast('ยังไม่มีลิงก์โฟลเดอร์ภาพสำหรับสร้าง QR Code', 'warning');
      return;
    }
    const b64 = await ensureQrBase64Ready(url);
    if (!b64 || b64.indexOf('data:image/') !== 0) {
      safeToast('ไม่สามารถสร้างไฟล์ PNG ออฟไลน์ได้ กรุณาลองรีเฟรชหน้าเว็บ', 'error');
      return;
    }
    const a = document.createElement('a');
    const qKey = getVal('qrQuarterSelect', QR_STATE.quarterKey || 'Q1');
    a.href = b64;
    a.download = 'QR_ภาพรายงาน_' + qKey + '.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    safeToast('ดาวน์โหลดภาพ QR Code (.png) สำหรับ ' + qKey + ' เรียบร้อยแล้ว', 'success');
  }

  /**
   * ดึงปัญหาอุปสรรคจริงจากเอกสาร 12.1, 12.2, 12.3 และ 13 เข้า STATE.projectDetailsCache ล่วงหน้า
   */
  function prefetchProjectObstaclesIfNeeded(quarterKey) {
    const qDef = QUARTER_DEFS[quarterKey] || QUARTER_DEFS.Q1;
    const pk = qDef.periodKey || '6M';
    const pfKey = quarterKey + '__' + pk;
    if (QR_STATE.obstaclesPrefetchKey === pfKey) return;

    const st = safeState();
    if (!st.projectDetailsCache) st.projectDetailsCache = {};
    const targetForms = ['DOC_12_1', 'DOC_12_2', 'DOC_12_3', 'DOC_13'];
    const missingForms = targetForms.filter(function (dk) {
      return !st.projectDetailsCache[dk + '__' + pk];
    });
    if (!missingForms.length || !canCallGas()) return;

    QR_STATE.obstaclesPrefetchKey = pfKey;
    let remaining = missingForms.length;
    let fetchedAny = false;

    const onOneDone = function () {
      remaining--;
      if (remaining > 0 || !fetchedAny) return;
      const freshBundle = collectSystemBundle(QR_STATE.quarterKey, QR_STATE.unitFilter);
      QR_STATE.lastSnapshotBundle = freshBundle;
      if (freshBundle.cachedObstacles && freshBundle.cachedObstacles.length > 0) {
        const obsBanner = getEl('qrObstaclesFoundBanner');
        if (obsBanner) {
          obsBanner.innerHTML =
            '<span>💡 ดึงปัญหา/อุปสรรคจริงจากเอกสาร 12.1–12.3 และ 13 เพิ่มได้อีก <b>' + freshBundle.cachedObstacles.length + ' ประเด็น</b></span>' +
            '<button type="button" onclick="QuarterlyReport.applyFetchedObstacles()" class="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] shrink-0 transition">⚡ เติมลงส่วนที่ 3.1</button>';
          obsBanner.classList.remove('hidden');
        }
      }
    };

    missingForms.forEach(function (dk) {
      if (typeof fetchProjectDetailsSlot === 'function') {
        fetchProjectDetailsSlot(dk, pk, function () {
          fetchedAny = true;
          onOneDone();
        });
      } else {
        callGasAsync('getProjectFormDetails', dk, pk)
          .then(function (res) {
            if (res && res.success && res.units) {
              st.projectDetailsCache[dk + '__' + pk] = res.units;
              fetchedAny = true;
            }
          })
          .catch(function () {})
          .finally(onOneDone);
      }
    });
  }

  function applyFetchedObstacles() {
    const bundle = collectSystemBundle(QR_STATE.quarterKey, QR_STATE.unitFilter);
    QR_STATE.lastSnapshotBundle = bundle;
    if (!bundle.cachedObstacles || !bundle.cachedObstacles.length) {
      safeToast('ยังไม่พบข้อขัดข้องเพิ่มเติมจากเอกสารโครงการฯ', 'info');
      return;
    }
    const curBudget = getVal('qrSec3_1_budget', '').trim();
    const extraLine = 'ข้อขัดข้องจริงที่หน่วยรายงาน (เอกสาร 12.1–12.3 / 13):\n• ' + bundle.cachedObstacles.join('\n• ');
    setVal('qrSec3_1_budget', curBudget ? (curBudget + '\n' + extraLine) : extraLine);
    const obsBanner = getEl('qrObstaclesFoundBanner');
    if (obsBanner) obsBanner.classList.add('hidden');
    saveQuarterlyDraftToStorage(true);
    safeToast('เติมปัญหา/อุปสรรคจริงจากเอกสารโครงการฯ ลงส่วนที่ 3.1 เรียบร้อยแล้ว', 'success');
  }

  /**
   * คืนรายการภาพเด่น 4 หมวด (หมวดละ 1 ภาพที่ผู้ใช้กดดาว ⭐ หรือภาพแรกสุดของหมวดนั้น) สำหรับ One Page A4
   */
  function getFeaturedPhotosForOnePage(qKey) {
    const folderState = QR_STATE.photoFolderCache[qKey] || null;
    if (!folderState || !folderState.categories) return [];
    const picks = QR_STATE.featuredPhotoByCat[qKey] || {};
    const out = [];

    PHOTO_CATEGORIES.forEach(function (cat) {
      const catData = folderState.categories[cat.key];
      const photos = (catData && Array.isArray(catData.photos)) ? catData.photos : [];
      if (!photos.length) return;
      const pickedId = picks[cat.key];
      const found = pickedId ? photos.find(function (p) { return p.fileId === pickedId; }) : null;
      const chosen = found || photos[0];
      out.push({
        catKey: cat.key,
        code: cat.code,
        label: cat.label,
        photo: chosen
      });
    });
    return out;
  }

  function setFeaturedPhotoForCategory(catKey, fileId) {
    const qKey = QR_STATE.quarterKey || 'Q1';
    if (!QR_STATE.featuredPhotoByCat[qKey]) QR_STATE.featuredPhotoByCat[qKey] = {};
    QR_STATE.featuredPhotoByCat[qKey][catKey] = fileId;
    renderQuarterlyPhotoManager();
    saveQuarterlyDraftToStorage(true);
    safeToast('ตั้งเป็นภาพเด่นสำหรับแสดงในหน้า One Page A4 แล้ว', 'success');
  }

  function toggleIncludeFeaturedPhotos(checked) {
    QR_STATE.includeFeaturedPhotos = Boolean(checked);
    saveQuarterlyDraftToStorage(true);
  }

  // ==========================================================================
  // 3. เครื่องมือรวบรวมข้อมูลจากระบบ 27 ฟอร์มมาสร้างร่างเนื้อหาอัตโนมัติ
  // ==========================================================================
  function populateQuarterlyUnitSelect() {
    const sel = getEl('qrUnitSelect');
    if (!sel) return;
    const st = safeState();
    const mainBureaus = (Array.isArray(st.bureaus) && st.bureaus.length)
      ? st.bureaus
      : ['บช.น.', 'ภ.1', 'ภ.2', 'ภ.3', 'ภ.4', 'ภ.5', 'ภ.6', 'ภ.7', 'ภ.8', 'ภ.9'];
    const specials = ['รพ.ตร.', 'บช.ศ.', 'รร.นรต.', 'วพ.ตร.'];

    const buildOpts = function (arr) {
      return arr.map(function (u) {
        return '<option value="' + escHtml(u) + '">' + escHtml(u) + '</option>';
      }).join('');
    };

    sel.innerHTML =
      '<option value="ALL">ภาพรวมทั้ง ตร. (ทุกหน่วย)</option>' +
      '<optgroup label="10 กองบัญชาการหลัก">' + buildOpts(mainBureaus) + '</optgroup>' +
      '<optgroup label="หน่วยพิเศษ / หน่วยฝึกอบรม">' + buildOpts(specials) + '</optgroup>';

    const prev = QR_STATE.unitFilter || 'ALL';
    sel.value = Array.from(sel.options).some(function (o) { return o.value === prev; }) ? prev : 'ALL';
    QR_STATE.unitFilter = sel.value;
  }

  function collectSystemBundle(quarterKey, unitFilter) {
    const qDef = QUARTER_DEFS[quarterKey] || QUARTER_DEFS.Q1;
    const periodKey = qDef.periodKey || '6M';
    const allKeys = (typeof ORDERED_ALL_FORM_KEYS !== 'undefined' && Array.isArray(ORDERED_ALL_FORM_KEYS))
      ? ORDERED_ALL_FORM_KEYS.slice()
      : [];

    const snapsByKey = {};
    const activeSnaps = [];

    allKeys.forEach(function (fk) {
      if (typeof getExecFormSnapshot !== 'function') return;
      const snap = getExecFormSnapshot(fk, unitFilter, periodKey);
      if (!snap || !snap.isApplicableToUnit) return;
      snapsByKey[fk] = snap;
      if (snap.hasData) {
        activeSnaps.push(snap);
      }
    });

    const getT = function (fk, colKey) {
      const s = snapsByKey[fk];
      return (s && s.colTotals) ? (Number(s.colTotals[colKey] || 0) || 0) : 0;
    };

    const f11New = getT('FORM_1_1', 'newCount');
    const f11Prev = getT('FORM_1_1', 'prevCount');
    const f11Inc = getT('FORM_1_1', 'increased');
    const f11Traffic = getT('FORM_1_1', 'dutyTraffic');
    const f12Count = getT('FORM_1_2', 'totalPersons');
    const f2Tot = getT('FORM_2', 'total');
    const f2Res = getT('FORM_2', 'resolved');
    const f3Tot = getT('FORM_3', 'total');
    const f3Res = getT('FORM_3', 'resolved');
    const f4Tot = getT('FORM_4', 'total');
    const f5Tot = getT('FORM_5', 'total');
    const f7Tot = getT('FORM_7', 'total');
    const f7PsychT = getT('FORM_7', 'psychTreated');
    const f7PsychU = getT('FORM_7', 'psychUntreated');
    const f7DrugT = getT('FORM_7', 'drugTreated');
    const f7DrugU = getT('FORM_7', 'drugUntreated');

    const tambonSt = getT('FORM_TAMBON', 'stationCount');
    const tambonDone = getT('FORM_TAMBON', 'orderDoneCount');
    const tambonPts = getT('FORM_TAMBON', 'totalPoints');
    const tambonOff = getT('FORM_TAMBON', 'totalOfficers');

    const wgSt = getT('FORM_WORKGROUP', 'stationCount');
    const wgDone = getT('FORM_WORKGROUP', 'orderDoneCount');
    const wgReps = getT('FORM_WORKGROUP', 'totalReps');

    const doc2Subj = getT('DOC_2', 'subjectCount');
    const doc2Course = getT('DOC_2', 'courseCount');
    const doc42Sel = getT('DOC_4_2', 'selectedCount');
    const doc5Div = getT('DOC_5', 'divisionCount');
    const doc5Meet = getT('DOC_5', 'hasMeetingCount');
    const doc7Tot = getT('DOC_7', 'totalStations');
    const doc7Rep = getT('DOC_7', 'reportedStations');
    const doc8Acts = getT('DOC_8', 'activityCount');
    const doc8People = getT('DOC_8', 'participantCount');
    const doc92Net = getT('DOC_9_2', 'trainedNetworkCount');
    const doc92Crimes = getT('DOC_9_2', 'crimesDoneCount');
    const doc92St = getT('DOC_9_2', 'stationCount');
    const doc93Pass = getT('DOC_9_3', 'passed');
    const doc10Act = getT('DOC_10', 'totalActivities');
    const doc10Budget = getT('DOC_10', 'budgetAmount');
    const doc10CopOff = getT('DOC_10', 'trainedOfficers');
    const doc10Reach = getT('DOC_10', 'copCitizens') + getT('DOC_10', 'dareStudents') + getT('DOC_10', 'cptedCitizens') + getT('DOC_10', 'guardPersons');
    const doc112Times = getT('DOC_11_2', 'totalTimes');
    const ktcReq = getT('DOC_12_1', 'budgetRequested') + getT('DOC_12_2', 'budgetRequested') + getT('DOC_12_3', 'budgetRequested');
    const ktcRec = getT('DOC_12_1', 'budgetReceived') + getT('DOC_12_2', 'budgetReceived') + getT('DOC_12_3', 'budgetReceived');
    const doc121MouTarget = getT('DOC_12_1', 'mouTarget');
    const doc121MouDone = getT('DOC_12_1', 'mouDone');
    const doc185Times = getT('DOC_18_5', 'totalTimes');
    const doc185People = getT('DOC_18_5', 'totalPersons');

    const st = safeState();
    const f2Items = (st.form2FullItems && st.form2FullItems.length)
      ? st.form2FullItems
      : (typeof DEFAULT_FORM_2_ITEMS !== 'undefined' ? DEFAULT_FORM_2_ITEMS : []);
    const topProblems = f2Items
      .map(function (it) { return { title: it.short || it.title, val: getT('FORM_2', it.key) }; })
      .filter(function (x) { return x.val > 0; })
      .sort(function (a, b) { return b.val - a.val; })
      .slice(0, 3);

    // ดึงปัญหา/อุปสรรคที่บันทึกไว้ใน projectDetailsCache
    const cachedObstacles = [];
    if (st.projectDetailsCache) {
      ['DOC_12_1', 'DOC_12_2', 'DOC_12_3', 'DOC_13'].forEach(function (dk) {
        const slot = st.projectDetailsCache[dk + '__' + periodKey];
        if (!slot) return;
        Object.keys(slot).forEach(function (uName) {
          if (unitFilter !== 'ALL' && uName !== unitFilter) return;
          const payload = slot[uName] && slot[uName].payload;
          const rows = (payload && Array.isArray(payload.rows)) ? payload.rows : [];
          rows.forEach(function (r) {
            const ob = String(r.obstacles || '').trim();
            if (ob && ob !== '-' && cachedObstacles.length < 5) {
              cachedObstacles.push('[' + uName + '] ' + ob);
            }
          });
        });
      });
    }

    // ดึงกำหนดส่งในไตรมาสถัดไปจาก STATE.formSchedules + STATE.milestones
    const nextSteps = [];
    const schedMap = st.formSchedules || {};
    allKeys.forEach(function (fk) {
      const sc = (typeof getFormSchemaByKey === 'function') ? getFormSchemaByKey(fk) : null;
      const sd = schedMap[fk] || (typeof getFormScheduleObj === 'function' ? getFormScheduleObj(fk) : null);
      if (!sc || !sd) return;
      const datesToCheck = [];
      if (sd.scheduleType === 'FIXED_DATE' && sd.dueDate) datesToCheck.push({ iso: sd.dueDate, tag: '' });
      if (sd.scheduleType === 'SEMI_ANNUAL' && sd.dueDate6M) datesToCheck.push({ iso: sd.dueDate6M, tag: ' (รอบ 6 เดือน)' });
      if (sd.scheduleType === 'SEMI_ANNUAL' && sd.dueDate12M) datesToCheck.push({ iso: sd.dueDate12M, tag: ' (รอบ 12 เดือน)' });
      datesToCheck.forEach(function (dt) {
        if (dt.iso >= qDef.nextStartISO && dt.iso <= qDef.nextEndISO) {
          const dThai = (typeof formatThaiShortDateJS === 'function') ? formatThaiShortDateJS(dt.iso) : dt.iso;
          nextSteps.push({ sort: dt.iso, text: 'ภายใน ' + dThai + ' : ' + sc.short + dt.tag });
        }
      });
    });

    const milestones = (Array.isArray(st.milestones) && st.milestones.length)
      ? st.milestones
      : (typeof DEFAULT_PROJECT_MILESTONES_2570 !== 'undefined' ? DEFAULT_PROJECT_MILESTONES_2570 : []);
    milestones.forEach(function (ms) {
      if (ms.startDate && ms.startDate >= qDef.nextStartISO && ms.startDate <= qDef.nextEndISO) {
        nextSteps.push({ sort: ms.startDate, text: ms.periodText + ' : ' + ms.docNo + ' ' + ms.title + ' (' + ms.unitText + ')' });
      }
    });
    nextSteps.sort(function (a, b) { return a.sort.localeCompare(b.sort); });

    const files = Array.isArray(st.files) ? st.files : [];
    const relevantFiles = files.filter(function (f) {
      if (f.status === 'ไม่เกี่ยวข้อง') return false;
      if (unitFilter !== 'ALL' && f.bureauName !== unitFilter) return false;
      return true;
    });
    const imageFilesCount = relevantFiles.filter(function (f) {
      return /^(JPG|JPEG|PNG|WEBP)$/i.test(String(f.fileType || ''));
    }).length;

    return {
      qDef: qDef,
      unitFilter: unitFilter,
      unitDisplayName: unitFilter === 'ALL' ? (st.orgName || 'สำนักงานตำรวจแห่งชาติ (ตร.)') : unitFilter,
      snapsByKey: snapsByKey,
      activeSnaps: activeSnaps,
      topProblems: topProblems,
      cachedObstacles: cachedObstacles,
      nextSteps: nextSteps,
      totalFilesCount: relevantFiles.length,
      imageFilesCount: imageFilesCount,
      spreadsheetUrl: st.spreadsheetUrl || '',
      metrics: {
        f11New: f11New, f11Prev: f11Prev, f11Inc: f11Inc, f11Traffic: f11Traffic, f12Count: f12Count,
        f2Tot: f2Tot, f2Res: f2Res, f3Tot: f3Tot, f3Res: f3Res,
        probTot: f2Tot + f3Tot, probRes: f2Res + f3Res,
        f4Tot: f4Tot, f5Tot: f5Tot,
        f7Tot: f7Tot, f7PsychT: f7PsychT, f7PsychU: f7PsychU, f7DrugT: f7DrugT, f7DrugU: f7DrugU,
        f7Untreated: f7PsychU + f7DrugU,
        tambonSt: tambonSt, tambonDone: tambonDone, tambonPts: tambonPts, tambonOff: tambonOff,
        wgSt: wgSt, wgDone: wgDone, wgReps: wgReps,
        doc2Subj: doc2Subj, doc2Course: doc2Course, doc42Sel: doc42Sel,
        doc5Div: doc5Div, doc5Meet: doc5Meet,
        doc7Tot: doc7Tot, doc7Rep: doc7Rep,
        doc8Acts: doc8Acts, doc8People: doc8People,
        doc92Net: doc92Net, doc92Crimes: doc92Crimes, doc92St: doc92St, doc93Pass: doc93Pass,
        doc10Act: doc10Act, doc10Budget: doc10Budget, doc10CopOff: doc10CopOff, doc10Reach: doc10Reach,
        doc112Times: doc112Times, ktcReq: ktcReq, ktcRec: ktcRec,
        doc121MouTarget: doc121MouTarget, doc121MouDone: doc121MouDone,
        doc185Times: doc185Times, doc185People: doc185People
      }
    };
  }

  function generateDraftTextFromBundle(b) {
    const m = b.metrics;
    const pct = function (a, total) { return total > 0 ? ((a / total) * 100).toFixed(1) : '0.0'; };

    const policies = {
      govBorder: (m.doc185Times > 0 || m.doc185People > 0 || b.qDef.key === 'Q2' || b.qDef.key === 'Q4'),
      p1: false,
      p2: (m.probTot > 0 || m.f4Tot > 0 || m.f7Tot > 0),
      p3: (m.tambonSt > 0 || m.wgSt > 0 || m.doc7Tot > 0 || m.doc8Acts > 0),
      p4: true,
      p5: (m.f11Traffic > 0),
      p6: false,
      p7: (m.f5Tot > 0),
      p8: (m.ktcReq > 0 || m.ktcRec > 0 || m.doc121MouDone > 0),
      p9: false
    };

    const highlights = [];
    highlights.push('การขับเคลื่อนโครงการสร้างเครือข่ายการมีส่วนร่วมของประชาชนในการแก้ไขปัญหาความเดือดร้อนของประชาชนในระดับสถานีตำรวจ เพื่อสนับสนุนการป้องกันอาชญากรรม ประจำปีงบประมาณ พ.ศ. 2570 (ตามหนังสือ ผอ. ที่ 0007.24/2097)');
    if (m.tambonSt > 0 || m.wgSt > 0) {
      highlights.push('จัดตั้งโครงสร้างงานตำรวจชุมชนระดับสถานี: ออกคำสั่งแต่งตั้งตำรวจประจำตำบลแล้ว ' + fmtNum(m.tambonDone) + '/' + fmtNum(m.tambonSt) + ' สถานี (กำหนดพื้นที่ ' + fmtNum(m.tambonPts) + ' จุด, ผู้รับผิดชอบ ' + fmtNum(m.tambonOff) + ' นาย) และจัดตั้งคณะทำงานขับเคลื่อนฯ แล้ว ' + fmtNum(m.wgDone) + '/' + fmtNum(m.wgSt) + ' สถานี');
    }
    if (m.probTot > 0) {
      highlights.push('รับฟังและแก้ไขปัญหาความต้องการของประชาชน (12 ด้าน และ 4 ด้านเร่งด่วน) รวม ' + fmtNum(m.probTot) + ' เรื่อง ดำเนินการแก้ไขแล้ว ' + fmtNum(m.probRes) + ' เรื่อง (ร้อยละ ' + pct(m.probRes, m.probTot) + ')');
    }
    if (m.f7Tot > 0 || m.f4Tot > 0) {
      highlights.push('สำรวจและขึ้นทะเบียนบุคคลคลุ้มคลั่ง/จิตเวชแยกประเภทเพื่อเฝ้าระวังป้องกันเหตุ รวม ' + fmtNum(Math.max(m.f7Tot, m.f4Tot)) + ' คน');
    }
    if (m.doc10Act > 0 || m.doc10Reach > 0) {
      highlights.push('ดำเนินกิจกรรม ชมส. 8 กิจกรรม (Community X-Ray / COP 7 ขั้นตอน / ครู D.A.R.E. / CPTED / เครือข่าย รปภ.) รวม ' + fmtNum(m.doc10Act) + ' ครั้ง ประชาชน/นักเรียนเข้าร่วม ' + fmtNum(m.doc10Reach) + ' คน');
    }
    if (m.ktcRec > 0) {
      highlights.push('ระดมทรัพยากรตามระเบียบ ก.ต.ช. จาก อปท./ภาคเอกชน/ชุมชน ได้รับงบสนับสนุนรวม ' + fmtBahtLocal(m.ktcRec) + ' บาท และจัดทำ MOU กับ อปท. แล้ว ' + fmtNum(m.doc121MouDone) + ' แห่ง');
    }
    if (m.doc185Times > 0) {
      highlights.push('ขับเคลื่อนโครงการตำบลตามแนวชายแดนมีความมั่นคงปลอดภัยฯ (ภ.2–9) ปฏิบัติกิจกรรม ' + fmtNum(m.doc185Times) + ' ครั้ง ประชาชนเข้าร่วม ' + fmtNum(m.doc185People) + ' คน');
    }

    const probLines = [];
    probLines.push('เพื่อให้การป้องกันอาชญากรรมและการดูแลความปลอดภัยในชีวิตและทรัพย์สินของประชาชนเป็นไปอย่างมีประสิทธิภาพ ตามนโยบาย ผบ.ตร. ข้อที่ 4 (Community Policing) จึงจำเป็นต้องสร้างเครือข่ายภาคประชาชนและรับฟังปัญหาความเดือดร้อนในระดับพื้นที่อย่างใกล้ชิด');
    if (b.topProblems.length > 0) {
      probLines.push('• ปัญหาความต้องการของประชาชนที่พบสูงสุด (แบบฟอร์ม 2): ' + b.topProblems.map(function (p, i) { return (i + 1) + ') ' + p.title + ' จำนวน ' + fmtNum(p.val) + ' เรื่อง'; }).join(', '));
    }
    if (m.f3Tot > 0) {
      probLines.push('• ปัญหาเร่งด่วน 4 ด้าน (เด็กแว้น ยาเสพติด คนคลุ้มคลั่ง ความรุนแรงในครอบครัว): รับแจ้งรวม ' + fmtNum(m.f3Tot) + ' เรื่อง แก้ไขแล้ว ' + fmtNum(m.f3Res) + ' เรื่อง (คงค้าง ' + fmtNum(Math.max(0, m.f3Tot - m.f3Res)) + ' เรื่อง)');
    }
    if (m.f7Tot > 0) {
      probLines.push('• สถานการณ์บุคคลคลุ้มคลั่ง (เอกสารแนบ 2): ขึ้นทะเบียนรวม ' + fmtNum(m.f7Tot) + ' คน แบ่งเป็นกลุ่มจิตเวช ' + fmtNum(m.f7PsychT + m.f7PsychU) + ' คน (ไม่ได้รับการรักษา ' + fmtNum(m.f7PsychU) + ' คน) และกลุ่มยาเสพติด ' + fmtNum(m.f7DrugT + m.f7DrugU) + ' คน (ไม่ได้รับการบำบัด ' + fmtNum(m.f7DrugU) + ' คน)');
    }

    const measures = [
      '1. มาตรการด้านโครงสร้างและกำลังพล: แต่งตั้งเจ้าหน้าที่ตำรวจประจำตำบล แบ่งพื้นที่รับผิดชอบ จัดตั้งคณะทำงานขับเคลื่อนงานตำรวจชุมชนประจำสถานี และกำหนดวิชา ชมส. ในหลักสูตรฝึกอบรมตำรวจ',
      '2. มาตรการขยายเครือข่ายภาคประชาชน: รับสมัคร คัดเลือก และฝึกอบรมตำรวจเกษียณจิตอาสา ภาคีเครือข่ายภาคประชาชน (บันทึกข้อมูลลงระบบ CRIMES) อาสาสมัครตำรวจบ้าน (อสตบ.) และเครือข่าย รปภ. "หูตา"',
      '3. มาตรการปฏิบัติการเชิงรุกในชุมชน: ใช้เครื่องมือ Community X-Ray และกระบวนการ COP 7 ขั้นตอน ออกตรวจเยี่ยมชุมชน รับฟังแก้ไขปัญหา 12 ด้าน/4 ด้านเร่งด่วน ขึ้นทะเบียนเฝ้าระวังบุคคลคลุ้มคลั่ง จัดกิจกรรม D.A.R.E., CPTED, หน่วยแพทย์เคลื่อนที่ รพ.ตร. และขยายพื้นที่สื่อประชาสัมพันธ์',
      '4. มาตรการบูรณาการทรัพยากรและความมั่นคงชายแดน: ประสานจัดทำ MOU ขอรับการสนับสนุนตามระเบียบ ก.ต.ช. จาก อปท./เอกชน/ชุมชน และดำเนินโครงการตำบลตามแนวชายแดน 56 ตำบลเป้าหมาย (ภ.2–9)'
    ].join('\n');

    const resultLines = [];
    if (b.activeSnaps.length === 0) {
      resultLines.push('(ยังไม่มีตัวเลขบันทึกในระบบสำหรับรอบ/หน่วยที่เลือก — สามารถกรอกตัวเลขในหน้า 5 แล้วกดปุ่ม "ดึงข้อมูลสดมาเติมใหม่" ด้านบนได้ทันที)');
    } else {
      resultLines.push('สรุปผลการปฏิบัติเชิงปริมาณจากฐานข้อมูลระบบ ชมส. 2570 (' + b.unitDisplayName + ' • มีข้อมูลรายงานแล้ว ' + b.activeSnaps.length + ' แบบฟอร์ม):');
      b.activeSnaps.forEach(function (s, idx) {
        const uStr = s.schema.unit || 'รายการ';
        const valDisp = (uStr === 'บาท') ? fmtBahtLocal(s.totalPrimary) : fmtNum(s.totalPrimary);
        resultLines.push((idx + 1) + '. ' + s.schema.short + ': ' + valDisp + ' ' + uStr + ' — ' + s.detailLine);
      });
    }
    if (m.f5Tot > 0) {
      resultLines.push('\nเชิงคุณภาพ: หน่วยในสังกัดสามารถสื่อสารประชาสัมพันธ์ผลการปฏิบัติงานและเตือนภัยผ่านช่องทางสื่อสังคมออนไลน์รวม ' + fmtNum(m.f5Tot) + ' โพสต์ สร้างความเชื่อมั่นและการมีส่วนร่วมของประชาชนในพื้นที่อย่างเป็นรูปธรรม');
    }

    const outcomes = [];
    if (m.probTot > 0) outcomes.push('• อัตราการแก้ไขปัญหาความต้องการของประชาชนสำเร็จ ร้อยละ ' + pct(m.probRes, m.probTot) + ' (' + fmtNum(m.probRes) + '/' + fmtNum(m.probTot) + ' เรื่อง)');
    if (m.tambonSt > 0) outcomes.push('• ความคืบหน้าการออกคำสั่งแต่งตั้งตำรวจประจำตำบล ร้อยละ ' + pct(m.tambonDone, m.tambonSt) + ' (' + fmtNum(m.tambonDone) + '/' + fmtNum(m.tambonSt) + ' สถานี)');
    if (m.wgSt > 0) outcomes.push('• ความคืบหน้าการจัดตั้งคณะทำงานขับเคลื่อนงานตำรวจชุมชนประจำสถานี ร้อยละ ' + pct(m.wgDone, m.wgSt) + ' (' + fmtNum(m.wgDone) + '/' + fmtNum(m.wgSt) + ' สถานี)');
    if (m.f11New > 0) outcomes.push('• กำลังพลตำรวจเกษียณจิตอาสาเพิ่มขึ้น ' + (m.f11Inc >= 0 ? '+' : '') + fmtNum(m.f11Inc) + ' คน (จากเดิม ' + fmtNum(m.f11Prev) + ' คน เป็น ' + fmtNum(m.f11New) + ' คน)');
    if (m.doc7Tot > 0) outcomes.push('• อัตราการบันทึกผลตรวจเยี่ยมชุมชน/หมู่บ้าน ร้อยละ ' + pct(m.doc7Rep, m.doc7Tot) + ' (' + fmtNum(m.doc7Rep) + '/' + fmtNum(m.doc7Tot) + ' สถานี)');
    if (m.doc92St > 0) outcomes.push('• การบันทึกข้อมูลภาคีเครือข่ายภาคประชาชนลงระบบ CRIMES ร้อยละ ' + pct(m.doc92Crimes, m.doc92St));
    if (m.ktcReq > 0) outcomes.push('• อัตราการได้รับการสนับสนุนงบประมาณตามระเบียบ ก.ต.ช. ร้อยละ ' + pct(m.ktcRec, m.ktcReq) + ' (' + fmtBahtLocal(m.ktcRec) + ' บาท)');
    if (outcomes.length === 0) outcomes.push('• อยู่ระหว่างรวบรวมผลการปฏิบัติในห้วงไตรมาส เพื่อใช้ประกอบการตรวจประเมินคัดเลือกสถานีตำรวจและชุมชนต้นแบบดีเด่นระดับ บช./ตร.');

    const refs = [
      '• หนังสือ ผอ. ด่วนที่สุด ที่ 0007.24/2097 เรื่อง แนวทางการขับเคลื่อนงานชุมชนสัมพันธ์และการมีส่วนร่วมของประชาชน ประจำปีงบประมาณ พ.ศ. 2570',
      '• ระบบฐานข้อมูลติดตามและรวบรวมไฟล์รายงาน ชมส. 2570 (มีไฟล์เอกสารต้นฉบับจัดเก็บใน Google Drive แล้วจำนวน ' + fmtNum(b.totalFilesCount) + ' ไฟล์, ภาพถ่าย ' + fmtNum(b.imageFilesCount) + ' ภาพ)'
    ];
    if (b.spreadsheetUrl) refs.push('• ลิงก์ฐานข้อมูล Google Sheets: ' + b.spreadsheetUrl);

    const obsBudget = [];
    if (m.ktcReq > m.ktcRec && m.ktcReq > 0) {
      obsBudget.push('ยอดงบประมาณที่ได้รับสนับสนุนตามระเบียบ ก.ต.ช. (' + fmtBahtLocal(m.ktcRec) + ' บาท) ยังต่ำกว่ายอดที่หน่วยขอรับการสนับสนุน (' + fmtBahtLocal(m.ktcReq) + ' บาท)');
    }
    if (m.doc10Budget === 0 && b.qDef.key !== 'Q1') {
      obsBudget.push('บางหน่วยยังอยู่ระหว่างรอรับโอนจัดสรรงบประมาณงานชุมชนสัมพันธ์');
    }
    if (b.cachedObstacles.length > 0) {
      obsBudget.push('ข้อขัดข้องที่หน่วยรายงานเข้ามา: ' + b.cachedObstacles.join('; '));
    }
    if (obsBudget.length === 0) {
      obsBudget.push('งบประมาณสนับสนุนกิจกรรมระดับสถานีตำรวจและวัสดุอุปกรณ์ประชาสัมพันธ์ยังมีจำกัด ต้องอาศัยการประสานขอรับการอุดหนุนจาก อปท. และภาคีเครือข่ายในพื้นที่');
    }

    const fixBudget = 'เร่งรัดจัดทำบันทึกข้อตกลง (MOU) และเสนอโครงการบรรจุในแผนพัฒนาท้องถิ่นตามระเบียบ ก.ต.ช. อย่างต่อเนื่อง พร้อมจัดสรรงบประมาณงาน ชมส. ให้ถึงระดับสถานีตำรวจโดยเร็ว';

    const obsMethod = [];
    if (m.f7Untreated > 0) {
      obsMethod.push('พบกลุ่มบุคคลคลุ้มคลั่งที่ยังไม่ได้รับการรักษา/บำบัดต่อเนื่องจำนวน ' + fmtNum(m.f7Untreated) + ' คน ซึ่งเป็นความเสี่ยงต่อความปลอดภัยในชุมชน');
    }
    if (m.doc5Div > m.doc5Meet && m.doc5Div > 0) {
      obsMethod.push('ยังมีหน่วยบางส่วน (' + fmtNum(m.doc5Div - m.doc5Meet) + ' บก./ภ.จว.) ที่ยังไม่ได้จัดการประชุมบูรณาการรับทราบปัญหาร่วมกับภาคีเครือข่าย');
    }
    if (obsMethod.length === 0) {
      obsMethod.push('การรายงานข้อมูลจากหน่วยระดับพื้นที่ในบางแบบฟอร์มยังมีความล่าช้าและรูปแบบตารางแตกต่างกัน รวมถึงการส่งต่อผู้ป่วยจิตเวช/ยาเสพติดต้องอาศัยการประสานหลายหน่วยงาน');
    }

    const fixMethod = 'ใช้ระบบรวบรวมไฟล์อัตโนมัติ (LINE Bot + Dashboard ชมส. 2570) ติดตามเร่งรัดแบบเรียลไทม์ทุกสัปดาห์ และบูรณาการร่วมกับฝ่ายปกครอง/สาธารณสุขในพื้นที่เพื่อส่งต่อผู้ป่วยจิตเวช-ยาเสพติดเข้ารับการรักษาต่อเนื่อง';

    const nextLines = ['แผนการขับเคลื่อนในระยะต่อไป (' + b.qDef.nextLabel + '):'];
    if (b.nextSteps.length > 0) {
      b.nextSteps.slice(0, 10).forEach(function (ns, i) {
        nextLines.push((i + 1) + '. ' + ns.text);
      });
    } else {
      nextLines.push('1. ติดตามการส่งรายงานประจำทุกวันพฤหัสบดี (ฟอร์ม 1.1, 1.2, 2, 3, 4, 7) และรายงานรายเดือน (เอกสาร 7 ทุกวันที่ 10 / เอกสาร 3 พื้นที่สื่อ ทุกวันที่ 15)');
      nextLines.push('2. ขับเคลื่อนโครงการ ชมส. 2570 และติดตามประเมินผลการปฏิบัติงานของสถานีตำรวจตามปฏิทินหนังสือ ผอ. ที่ 0007.24/2097');
    }

    return {
      unitTitle: b.unitFilter === 'ALL'
        ? 'ศูนย์บริหารงานชุมชนสัมพันธ์และการมีส่วนร่วมของประชาชน ตร. (ชมส. ตร.)'
        : ('ศูนย์บริหารงานชุมชนสัมพันธ์ฯ ' + b.unitFilter),
      policies: policies,
      otherResultTitle: '',
      sec2_1: highlights.map(function (h, i) { return (i + 1) + '. ' + h; }).join('\n'),
      sec2_2: probLines.join('\n'),
      sec2_3: measures,
      sec2_4: resultLines.join('\n'),
      sec2_5: outcomes.join('\n'),
      sec2_6: refs.join('\n'),
      sec3_1_budget: obsBudget.join('\n'),
      sec3_1_budget_fix: fixBudget,
      sec3_1_method: obsMethod.join('\n'),
      sec3_1_method_fix: fixMethod,
      sec3_2_next: nextLines.join('\n')
    };
  }

  // ==========================================================================
  // 4. สร้างและเปิดหน้าต่าง Modal สร้างรายงานไตรมาส (3 แท็บย่อย)
  // ==========================================================================
  function ensureQuarterlyModalMounted() {
    if (QR_STATE.modalMounted && getEl('quarterlyReportModal')) return;
    const old = getEl('quarterlyReportModal');
    if (old) old.remove();

    const policiesHtml = POLICIES_9.map(function (p) {
      return `
        <label class="flex items-start gap-2 p-2 rounded-xl bg-white border border-slate-200 hover:bg-blue-50/50 cursor-pointer text-xs">
          <input id="qrPol_${p.id}" type="checkbox" class="mt-0.5 w-3.5 h-3.5 rounded border-slate-300 text-navy-700" />
          <span class="font-medium text-slate-800 leading-snug">${escHtml(p.label)}</span>
        </label>`;
    }).join('');

    const wrapper = document.createElement('div');
    wrapper.innerHTML = `
      <div id="quarterlyReportModal" onclick="if(event.target===this) closeQuarterlyReportModal()"
        class="fixed inset-0 z-50 hidden items-center justify-center p-2 sm:p-4 bg-slate-900/70 no-print">
        <div class="bg-white rounded-2xl max-w-5xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[93vh] animate-fade-in">

          <!-- หัวหน้าต่าง -->
          <div class="bg-navy-900 text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div>
              <div class="flex items-center gap-2">
                <span class="px-2 py-0.5 rounded-full bg-amber-400 text-navy-900 text-[10px] font-extrabold">QUARTERLY REPORT</span>
                <h3 class="text-sm sm:text-base font-extrabold">สร้างร่างแบบรายงานผลการขับเคลื่อนตามนโยบาย ตร. (รายไตรมาส)</h3>
              </div>
              <p class="text-[11px] text-blue-200 mt-0.5">
                ดึงตัวเลข 27 ฟอร์มมาเติมครบทั้ง 5 ส่วนอัตโนมัติ &bull; ส่งออกเป็นไฟล์ <b>Word (.doc)</b> และ <b>One Page Infographic (A4 แนวตั้ง)</b>
              </p>
            </div>
            <button type="button" onclick="closeQuarterlyReportModal()" aria-label="ปิดหน้าต่าง"
              class="p-1.5 rounded-lg hover:bg-white/15 text-xl leading-none">&times;</button>
          </div>

          <!-- แถบเลือกรอบไตรมาส + หน่วย + ปุ่มดึงข้อมูลสด -->
          <div class="px-4 sm:px-5 py-3 bg-blue-50/80 border-b border-blue-200 flex flex-wrap items-center justify-between gap-2.5 shrink-0 text-xs">
            <div class="flex flex-wrap items-center gap-2">
              <div class="flex items-center gap-1.5">
                <span class="font-bold text-navy-900">รอบรายงาน:</span>
                <select id="qrQuarterSelect" onchange="QuarterlyReport.onQuarterOrUnitChange()"
                  class="px-2.5 py-1.5 rounded-xl border border-blue-300 bg-white font-bold text-navy-900 outline-none cursor-pointer">
                  <option value="Q1">รอบ 3 เดือน (1 ต.ค. – 31 ธ.ค. 69)</option>
                  <option value="Q2">รอบ 6 เดือน (1 ต.ค. 69 – 31 มี.ค. 70)</option>
                  <option value="Q3">รอบ 9 เดือน (1 ต.ค. 69 – 30 มิ.ย. 70)</option>
                  <option value="Q4">รอบ 12 เดือน (1 ต.ค. 69 – 30 ก.ย. 70)</option>
                </select>
              </div>
              <div class="flex items-center gap-1.5">
                <span class="font-bold text-navy-900">หน่วย:</span>
                <select id="qrUnitSelect" onchange="QuarterlyReport.onQuarterOrUnitChange()"
                  class="px-2.5 py-1.5 rounded-xl border border-blue-300 bg-white font-bold text-navy-900 outline-none cursor-pointer">
                </select>
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <span id="qrDataSummaryChip" class="px-2.5 py-1 rounded-full bg-white text-emerald-800 border border-emerald-200 font-bold text-[11px]">
                ดึงข้อมูลแล้ว 0 ฟอร์ม
              </span>
              <span id="qrAutoSaveStatusBadge" class="hidden px-2.5 py-1 rounded-full border font-bold text-[11px]"></span>
              <button type="button" onclick="QuarterlyReport.autoFillFromSystem(true)"
                title="ล้างร่างข้อความเดิมแล้วดึงข้อมูลสดจากทั้ง 27 ฟอร์มมาสร้างร่างใหม่"
                class="px-3 py-1.5 rounded-xl text-xs font-extrabold bg-amber-400 hover:bg-amber-300 text-navy-900 shadow-2xs transition">
                ⚡ ดึงข้อมูลสดมาเติมใหม่
              </button>
            </div>
          </div>

          <!-- แถบสลับ 3 หมวดย่อย (ส่วน 1-2 / ส่วน 3 / ส่วน 4-5) -->
          <div class="px-4 sm:px-5 pt-2.5 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center gap-1.5 shrink-0">
            <button type="button" id="qrTabBtn-SEC12" onclick="QuarterlyReport.switchSubTab('SEC12')"
              class="px-3.5 py-2 rounded-t-xl text-xs font-extrabold border-t border-x transition bg-white text-navy-900 border-slate-200">
              1. ส่วนที่ 1–2: นโยบาย &amp; ผลการปฏิบัติ
            </button>
            <button type="button" id="qrTabBtn-SEC3" onclick="QuarterlyReport.switchSubTab('SEC3')"
              class="px-3.5 py-2 rounded-t-xl text-xs font-bold border-t border-x transition bg-slate-200/70 text-slate-600 border-transparent hover:bg-white/60">
              2. ส่วนที่ 3: ปัญหาอุปสรรค &amp; Next Steps
            </button>
            <button type="button" id="qrTabBtn-SEC45" onclick="QuarterlyReport.switchSubTab('SEC45')"
              class="px-3.5 py-2 rounded-t-xl text-xs font-bold border-t border-x transition bg-slate-200/70 text-slate-600 border-transparent hover:bg-white/60">
              3. ส่วนที่ 4–5: ผู้ประสานงาน &amp; QR ภาพถ่าย
            </button>
          </div>

          <!-- เนื้อหา 3 แท็บย่อย -->
          <div class="p-4 sm:p-5 overflow-y-auto custom-scroll flex-1 bg-slate-50 space-y-4 text-xs">

            <!-- แท็บ 1: ส่วนที่ 1 และ ส่วนที่ 2 -->
            <div id="qrPane-SEC12" class="space-y-4">
              <div class="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                <h4 class="text-sm font-extrabold text-navy-900">ส่วนที่ 1 : ข้อมูลหน่วยและบทบาทหน้าที่ในการขับเคลื่อน</h4>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label for="qrUnitTitle" class="block text-[11px] font-bold text-slate-600 mb-1">ศูนย์ / หน่วยที่รายงาน</label>
                    <input id="qrUnitTitle" type="text"
                      class="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-navy-900 bg-white outline-none focus:ring-2 focus:ring-navy-600" />
                  </div>
                  <div>
                    <label for="qrOtherResultTitle" class="block text-[11px] font-bold text-slate-600 mb-1">ผลการปฏิบัติด้านอื่น ๆ (ถ้ามี) เรื่อง</label>
                    <input id="qrOtherResultTitle" type="text" placeholder="ระบุหากมีเรื่องเพิ่มเติมเฉพาะกิจ..."
                      class="w-full px-3 py-2 rounded-xl border border-slate-300 font-medium text-slate-800 bg-white outline-none focus:ring-2 focus:ring-navy-600" />
                  </div>
                </div>

                <label class="flex items-start gap-2 p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 cursor-pointer">
                  <input id="qrPol_govBorder" type="checkbox" class="mt-0.5 w-4 h-4 rounded border-amber-400 text-navy-700" />
                  <span class="font-bold text-amber-950">นโยบายรัฐบาลและนโยบายที่นายกรัฐมนตรีมอบในโครงการสัมมนาผู้นำหน่วย เมื่อวันที่ 25 พ.ย. 69 (ความมั่นคงชายแดนและปัญหาข้ามพรมแดน)</span>
                </label>

                <div class="space-y-1.5">
                  <p class="text-[11px] font-bold text-slate-600">9 นโยบาย ผบ.ตร. (ระบบติ๊กข้อที่เชื่อมโยงกับข้อมูลจริงให้อัตโนมัติ ปรับแก้ได้):</p>
                  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">${policiesHtml}</div>
                </div>
              </div>

              <div class="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                <h4 class="text-sm font-extrabold text-navy-900">ส่วนที่ 2 : สาระสำคัญและรายละเอียดของการปฏิบัติงาน</h4>
                <div>
                  <label for="qrSec2_1" class="block text-[11px] font-bold text-slate-700 mb-1">1. งานสำคัญ / ผลงานที่โดดเด่น ตามนโยบาย ตร.</label>
                  <textarea id="qrSec2_1" rows="3" class="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 outline-none focus:ring-2 focus:ring-navy-600"></textarea>
                </div>
                <div>
                  <label for="qrSec2_2" class="block text-[11px] font-bold text-slate-700 mb-1">2. สถานการณ์ / สภาพปัญหา / ความเป็นมา</label>
                  <textarea id="qrSec2_2" rows="3" class="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 outline-none focus:ring-2 focus:ring-navy-600"></textarea>
                </div>
                <div>
                  <label for="qrSec2_3" class="block text-[11px] font-bold text-slate-700 mb-1">3. สาระสำคัญ / มาตรการในการดำเนินการ (อธิบายพอสังเขป)</label>
                  <textarea id="qrSec2_3" rows="3" class="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 outline-none focus:ring-2 focus:ring-navy-600"></textarea>
                </div>
                <div>
                  <label for="qrSec2_4" class="block text-[11px] font-bold text-slate-700 mb-1">4. ผลการดำเนินการ (เชิงคุณภาพ เชิงสถิติ/ปริมาณ พร้อมคำบรรยายประกอบ — ตารางตัวเลขจะแนบให้อัตโนมัติในไฟล์ Word)</label>
                  <textarea id="qrSec2_4" rows="5" class="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 outline-none focus:ring-2 focus:ring-navy-600"></textarea>
                </div>
                <div>
                  <label for="qrSec2_5" class="block text-[11px] font-bold text-slate-700 mb-1">5. ผลลัพธ์ที่ได้ / รางวัลที่ ตร. ได้รับมอบ (ถ้ามี) และบทวิเคราะห์</label>
                  <textarea id="qrSec2_5" rows="3" class="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 outline-none focus:ring-2 focus:ring-navy-600"></textarea>
                </div>
                <div>
                  <label for="qrSec2_6" class="block text-[11px] font-bold text-slate-700 mb-1">6. ข้อมูลอื่น ๆ ที่ใช้อ้างอิงในรายละเอียดของผลการปฏิบัติงาน (ถ้ามี)</label>
                  <textarea id="qrSec2_6" rows="2" class="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 outline-none focus:ring-2 focus:ring-navy-600"></textarea>
                </div>
              </div>
            </div>

            <!-- แท็บ 2: ส่วนที่ 3 -->
            <div id="qrPane-SEC3" class="hidden space-y-4">
              <div id="qrObstaclesFoundBanner" class="hidden px-3.5 py-2.5 rounded-xl bg-indigo-50 border border-indigo-200 flex flex-wrap items-center justify-between gap-2 text-xs text-indigo-950 font-bold"></div>
              <div class="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                <h4 class="text-sm font-extrabold text-navy-900">ส่วนที่ 3 : ปัญหา อุปสรรค และแนวทางการขับเคลื่อนระยะต่อไป</h4>

                <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <label class="inline-flex items-center gap-2 font-bold text-navy-900 cursor-pointer">
                    <input id="qrChkBudgetObs" type="checkbox" checked class="w-4 h-4 rounded border-slate-300 text-navy-700" />
                    <span>3.1 ด้านงบประมาณ / กำลังพล / อุปกรณ์</span>
                  </label>
                  <div>
                    <label for="qrSec3_1_budget" class="block text-[11px] font-bold text-slate-600 mb-1">ปัญหา อุปสรรคที่พบ</label>
                    <textarea id="qrSec3_1_budget" rows="3" class="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 outline-none focus:ring-2 focus:ring-navy-600"></textarea>
                  </div>
                  <div>
                    <label for="qrSec3_1_budget_fix" class="block text-[11px] font-bold text-slate-600 mb-1">แนวทางแก้ไขและข้อเสนอแนะต่อ ตร.</label>
                    <textarea id="qrSec3_1_budget_fix" rows="2" class="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 outline-none focus:ring-2 focus:ring-navy-600"></textarea>
                  </div>
                </div>

                <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <label class="inline-flex items-center gap-2 font-bold text-navy-900 cursor-pointer">
                    <input id="qrChkMethodObs" type="checkbox" checked class="w-4 h-4 rounded border-slate-300 text-navy-700" />
                    <span>3.1 ด้านวิธีการ / มาตรการ / แนวทางปฏิบัติ / ข้อกฎหมาย / การประสานงาน</span>
                  </label>
                  <div>
                    <label for="qrSec3_1_method" class="block text-[11px] font-bold text-slate-600 mb-1">ปัญหา อุปสรรคที่พบ</label>
                    <textarea id="qrSec3_1_method" rows="3" class="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 outline-none focus:ring-2 focus:ring-navy-600"></textarea>
                  </div>
                  <div>
                    <label for="qrSec3_1_method_fix" class="block text-[11px] font-bold text-slate-600 mb-1">แนวทางแก้ไขและข้อเสนอแนะต่อ ตร.</label>
                    <textarea id="qrSec3_1_method_fix" rows="2" class="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 outline-none focus:ring-2 focus:ring-navy-600"></textarea>
                  </div>
                </div>

                <div>
                  <label for="qrSec3_2_next" class="block text-[11px] font-bold text-navy-900 mb-1">3.2 การดำเนินงานในระยะต่อไป (Next Steps — ดึงจากปฏิทินหนังสือ 2097 และข้อ 14–17, 19)</label>
                  <textarea id="qrSec3_2_next" rows="5" class="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 outline-none focus:ring-2 focus:ring-navy-600"></textarea>
                </div>
              </div>
            </div>

            <!-- แท็บ 3: ส่วนที่ 4 และ ส่วนที่ 5 -->
            <div id="qrPane-SEC45" class="hidden space-y-4">
              <div class="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 class="text-sm font-extrabold text-navy-900">ส่วนที่ 4 : ข้อมูลผู้ประสานงาน</h4>
                    <p class="text-[11px] text-slate-500">ระบบจดจำไว้ในเครื่องของท่าน เพื่อนำกลับมาใช้ซ้ำได้ทุกไตรมาส</p>
                  </div>
                  <button type="button" onclick="QuarterlyReport.saveCoord(true)"
                    class="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 transition">
                    💾 บันทึกผู้ประสานงานไว้ใช้ซ้ำ
                  </button>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <p class="font-bold text-navy-900">4.1 ผู้ประสานงาน (ระดับศูนย์ ตร./บช.)</p>
                    <input id="qrCoord1Name" type="text" placeholder="ยศ / ชื่อ / สกุล"
                      class="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white outline-none focus:ring-2 focus:ring-navy-600" />
                    <input id="qrCoord1Pos" type="text" placeholder="ตำแหน่ง"
                      class="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white outline-none focus:ring-2 focus:ring-navy-600" />
                    <div class="grid grid-cols-2 gap-2">
                      <input id="qrCoord1Phone" type="text" placeholder="โทร"
                        class="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white outline-none focus:ring-2 focus:ring-navy-600" />
                      <input id="qrCoord1Line" type="text" placeholder="LINE ID"
                        class="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white outline-none focus:ring-2 focus:ring-navy-600" />
                    </div>
                  </div>

                  <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <p class="font-bold text-navy-900">4.2 ผู้รับผิดชอบโครงการ กิจกรรม/งานสำคัญ (คนที่ 1)</p>
                    <input id="qrCoord2Name" type="text" placeholder="ยศ / ชื่อ / สกุล"
                      class="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white outline-none focus:ring-2 focus:ring-navy-600" />
                    <input id="qrCoord2Pos" type="text" placeholder="ตำแหน่ง"
                      class="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white outline-none focus:ring-2 focus:ring-navy-600" />
                    <div class="grid grid-cols-2 gap-2">
                      <input id="qrCoord2Phone" type="text" placeholder="โทร"
                        class="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white outline-none focus:ring-2 focus:ring-navy-600" />
                      <input id="qrCoord2Line" type="text" placeholder="LINE ID"
                        class="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white outline-none focus:ring-2 focus:ring-navy-600" />
                    </div>
                  </div>
                </div>
              </div>

              <div class="bg-white rounded-xl border border-slate-200 p-4 space-y-3.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 class="text-sm font-extrabold text-navy-900">ส่วนที่ 5 : จัดการภาพถ่าย 4 หมวด (.JPEG) &amp; 1 QR Code ของไตรมาส</h4>
                    <p class="text-[11px] text-slate-500 mt-0.5">
                      สแกน <b>1 QR Code เดียว</b> เข้าถึงโฟลเดอร์แม่ของไตรมาสนี้ พร้อม <b>4 โฟลเดอร์ย่อย (5.2.1 – 5.2.4)</b> อัตโนมัติ
                    </p>
                  </div>
                  <div class="flex flex-wrap items-center gap-1.5">
                    <a id="qrOpenQuarterFolderBtn" href="#" target="_blank" rel="noopener noreferrer"
                      class="hidden px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-[11px] transition">
                      📂 เปิดโฟลเดอร์ไตรมาสใน Drive
                    </a>
                    <button type="button" onclick="QuarterlyReport.reloadPhotoFolder()"
                      class="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-navy-900 border border-slate-300 font-bold text-[11px] transition">
                      🔄 รีเฟรชภาพ
                    </button>
                  </div>
                </div>

                <!-- แถบแจ้งเตือนสถานะการโหลด/แชร์โฟลเดอร์ -->
                <div id="qrPhotoStatusBanner" class="hidden px-3 py-2 rounded-xl border text-[11px] font-bold"></div>

                <!-- กล่องลิงก์โฟลเดอร์แม่ + QR Code เดียวของไตรมาส -->
                <div class="grid grid-cols-1 md:grid-cols-12 gap-4 items-center p-3.5 rounded-xl bg-blue-50/50 border border-blue-200">
                  <div class="md:col-span-8 space-y-2">
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span class="px-2 py-0.5 rounded-md bg-navy-900 text-amber-300 text-[10px] font-extrabold">1 QR CODE / ไตรมาส</span>
                      <span id="qrFolderNameBadge" class="px-2 py-0.5 rounded-md bg-white text-navy-900 border border-blue-200 text-[11px] font-bold">
                        📁 กำลังเตรียมโฟลเดอร์ไตรมาส...
                      </span>
                      <span id="qrTotalPhotoBadge" class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                        รวม 0 ภาพ
                      </span>
                    </div>
                    <div>
                      <label for="qrPhotoFolderUrl" class="block text-[11px] font-bold text-slate-700 mb-1">
                        5.4 ลิงก์โฟลเดอร์แม่ประจำไตรมาส (สร้าง QR Code แนบในไฟล์ Word และ One Page อัตโนมัติ)
                      </label>
                      <input id="qrPhotoFolderUrl" type="url" oninput="QuarterlyReport.updateQrPreview()"
                        placeholder="ระบบจะสร้างและดึงลิงก์โฟลเดอร์ Google Drive ของไตรมาสนี้ให้อัตโนมัติ..."
                        class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-medium text-navy-900 outline-none focus:ring-2 focus:ring-navy-600" />
                    </div>
                    <p class="text-[11px] text-slate-600">
                      โฟลเดอร์ย่อยภายใน QR Code เดียวนี้: <b>5.2.1_ผบ.ตร.</b> &bull; <b>5.2.2_ระดับตรฯ</b> &bull; <b>5.2.3_ผู้ปฏิบัติงานฯ</b> &bull; <b>5.2.4_กิจกรรมผลงาน</b>
                    </p>
                  </div>

                  <div class="md:col-span-4 bg-white rounded-xl border border-blue-200 p-3 text-center space-y-1.5 shadow-2xs">
                    <p class="text-[11px] font-bold text-navy-900">QR Code โฟลเดอร์ภาพไตรมาส (ออฟไลน์ 100%)</p>
                    <div id="qrCodePreviewBox" class="w-32 h-32 mx-auto rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center overflow-hidden p-1.5 text-[10px] text-slate-400">
                      กำลังสร้าง QR Code...
                    </div>
                    <p id="qrCodeCaptionText" class="text-[10px] text-slate-500">สแกนทีเดียวเห็นครบทั้ง 4 โฟลเดอร์ย่อย</p>
                    <button type="button" onclick="QuarterlyReport.downloadQrPng()"
                      class="w-full py-1 rounded-lg bg-slate-100 hover:bg-blue-50 text-navy-800 border border-slate-200 text-[10px] font-bold transition">
                      ⬇️ บันทึกภาพ QR (.png)
                    </button>
                  </div>
                </div>

                <!-- ตัวเลือกแนบแถบภาพกิจกรรมเด่น 4 หมวดลงหน้า One Page A4 -->
                <div class="px-3.5 py-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200 flex flex-wrap items-center justify-between gap-2">
                  <label class="inline-flex items-center gap-2 text-xs font-bold text-indigo-950 cursor-pointer select-none">
                    <input id="qrIncludeFeaturedPhotosChk" type="checkbox" checked
                      onchange="QuarterlyReport.toggleIncludeFeaturedPhotos(this.checked)"
                      class="w-4 h-4 rounded border-indigo-300 text-indigo-600 focus:ring-indigo-500" />
                    <span>🖼️ แนบแถบภาพกิจกรรมเด่น (4 หมวด 5.2.1–5.2.4) ลงในหน้า One Page Infographic (A4 แนวตั้ง)</span>
                  </label>
                  <span class="text-[10px] text-indigo-700 font-semibold">กดปุ่ม ⭐ บนภาพย่อเพื่อเลือกภาพเด่นของแต่ละหมวด</span>
                </div>

                <!-- แผงหยิบภาพจากคลัง LINE Bot (พับเก็บไว้ เปิดเมื่อกดปุ่ม "📥 หยิบจากคลัง LINE") -->
                <div id="qrInboxPickerPanel" class="hidden rounded-xl border-2 border-indigo-300 bg-indigo-50/40 p-3.5 space-y-2.5">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="text-xs font-extrabold text-indigo-950">📥 คัดเลือกภาพที่มีอยู่แล้วจากคลัง LINE Bot เข้าหมวด:</span>
                      <select id="qrInboxPickerCatSelect" onchange="QuarterlyReport.setInboxPickerTargetCat(this.value)"
                        class="px-2.5 py-1 rounded-lg border border-indigo-300 bg-white text-xs font-bold text-navy-900 outline-none">
                        <option value="CAT_1">5.2.1 ผบ.ตร.</option>
                        <option value="CAT_2">5.2.2 ระดับ ตร. หรือที่ได้รับมอบหมาย</option>
                        <option value="CAT_3">5.2.3 ผู้ปฏิบัติงานหรือผู้เข้ารับการฝึกอบรม</option>
                        <option value="CAT_4">5.2.4 กิจกรรมผลงาน</option>
                      </select>
                    </div>
                    <button type="button" onclick="QuarterlyReport.closeInboxPhotoPicker()"
                      class="px-2.5 py-1 rounded-lg bg-white hover:bg-indigo-100 text-slate-700 border border-slate-300 text-[11px] font-bold">
                      ✕ ปิดแผงคลัง LINE
                    </button>
                  </div>
                  <div class="flex items-center gap-2">
                    <input id="qrInboxPickerSearchInput" type="text" oninput="QuarterlyReport.onInboxPickerSearch(this.value)"
                      placeholder="🔍 ค้นหาชื่อไฟล์ภาพ, ชื่อ บช., หรือชื่อผู้ส่งในกลุ่ม LINE..."
                      class="flex-1 px-3 py-1.5 rounded-lg border border-indigo-200 bg-white text-xs outline-none focus:ring-2 focus:ring-indigo-500" />
                    <span id="qrInboxPickerCountBadge" class="text-[11px] font-bold text-indigo-800 shrink-0">0 ภาพ</span>
                  </div>
                  <div id="qrInboxPickerGrid" class="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-60 overflow-y-auto custom-scroll pr-1"></div>
                </div>

                <!-- การ์ดคัดเลือกและอัปโหลดภาพแยกครบทั้ง 4 หมวด (5.2.1 – 5.2.4) -->
                <div id="qrPhotoCategoriesGrid" class="grid grid-cols-1 md:grid-cols-2 gap-3"></div>

                <!-- Input File แบบซ่อน (เลือกภาพได้หลายไฟล์พร้อมกันสำหรับแต่ละหมวด) -->
                <input id="qrHiddenPhotoInput_CAT_1" type="file" multiple accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" class="hidden" onchange="QuarterlyReport.onCategoryFileInput('CAT_1', this)" />
                <input id="qrHiddenPhotoInput_CAT_2" type="file" multiple accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" class="hidden" onchange="QuarterlyReport.onCategoryFileInput('CAT_2', this)" />
                <input id="qrHiddenPhotoInput_CAT_3" type="file" multiple accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" class="hidden" onchange="QuarterlyReport.onCategoryFileInput('CAT_3', this)" />
                <input id="qrHiddenPhotoInput_CAT_4" type="file" multiple accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" class="hidden" onchange="QuarterlyReport.onCategoryFileInput('CAT_4', this)" />

                <!-- เช็กลิสต์ซ่อนไว้ใช้เก็บสถานะการติ๊กเพื่อความเข้ากันได้กับฟังก์ชันส่งออก -->
                <div class="hidden">
                  <input id="qrImgChk1" type="checkbox" />
                  <input id="qrImgChk2" type="checkbox" />
                  <input id="qrImgChk3" type="checkbox" />
                  <input id="qrImgChk4" type="checkbox" />
                </div>
              </div>
            </div>
          </div>

          <!-- แถบปุ่มส่งออก 3 รูปแบบด้านล่าง -->
          <div class="px-4 sm:px-5 py-3.5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <span class="text-[11px] text-slate-500">💡 ไฟล์ Word (.doc) เปิดแก้ต่อใน Microsoft Word / Google Docs ได้ทันที ฟอนต์ TH SarabunPSK 16pt</span>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" onclick="QuarterlyReport.copyLineDraft()"
                class="px-3 py-2 rounded-xl text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 transition">
                📋 คัดลอกร่างส่ง LINE
              </button>
              <button type="button" onclick="QuarterlyReport.openOnePageA4()"
                class="px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition">
                🖼️ พิมพ์ One Page (A4 แนวตั้ง)
              </button>
              <button type="button" onclick="QuarterlyReport.exportWordDoc()"
                class="px-4 py-2 rounded-xl text-xs font-extrabold bg-navy-900 hover:bg-navy-800 text-amber-300 shadow-xs transition">
                📝 ดาวน์โหลดไฟล์ Word (.doc)
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(wrapper.firstElementChild);
    QR_STATE.modalMounted = true;

    // ผูก Auto-Save ทันทีที่ผู้ใช้พิมพ์หรือติ๊กแก้ไขในส่วนที่ 1–3 และผู้ประสานงานส่วนที่ 4
    const modalEl = getEl('quarterlyReportModal');
    if (modalEl) {
      const handleAutoSaveEvt = function (evt) {
        const t = evt.target;
        if (!t || !t.id) return;
        if (t.id === 'qrQuarterSelect' || t.id === 'qrUnitSelect' || t.id === 'qrInboxPickerSearchInput' || t.id === 'qrInboxPickerCatSelect') return;
        if (t.id.indexOf('qrCoord') === 0 || t.id === 'qrPhotoFolderUrl') {
          saveCoordinatorProfile(false);
          return;
        }
        if (t.id.indexOf('qrSec') === 0 || t.id.indexOf('qrPol_') === 0 || t.id === 'qrUnitTitle' || t.id === 'qrOtherResultTitle' || t.id === 'qrChkBudgetObs' || t.id === 'qrChkMethodObs') {
          scheduleAutoSaveDraft();
        }
      };
      modalEl.addEventListener('input', handleAutoSaveEvt);
      modalEl.addEventListener('change', handleAutoSaveEvt);
    }
  }

  // ==========================================================================
  // 5. ระบบจัดการโฟลเดอร์ภาพถ่าย 4 หมวด (5.2.1 – 5.2.4) และ 1 QR Code ประจำไตรมาส
  // ==========================================================================
  function setPhotoStatusBanner(type, msg) {
    const el = getEl('qrPhotoStatusBanner');
    if (!el) return;
    if (!msg) {
      el.classList.add('hidden');
      el.textContent = '';
      return;
    }
    const clsMap = {
      info:    'bg-blue-50 border-blue-200 text-navy-900',
      warning: 'bg-amber-50 border-amber-300 text-amber-950',
      error:   'bg-rose-50 border-rose-300 text-rose-900',
      success: 'bg-emerald-50 border-emerald-300 text-emerald-900'
    };
    el.className = 'px-3 py-2 rounded-xl border text-[11px] font-bold ' + (clsMap[type] || clsMap.info);
    el.textContent = msg;
    el.classList.remove('hidden');
  }

  function applyQuarterPhotoStateToUI(folderState) {
    if (!folderState || !folderState.quarterKey) return;
    const qKey = folderState.quarterKey;
    QR_STATE.photoFolderCache[qKey] = folderState;

    // อัปเดต UI เฉพาะกรณีตรงกับไตรมาสที่ผู้ใช้กำลังเปิดดูอยู่
    if (qKey !== QR_STATE.quarterKey) return;

    const nameBadge = getEl('qrFolderNameBadge');
    if (nameBadge) nameBadge.textContent = '📁 ' + (folderState.quarterFolderName || qKey);

    const totalBadge = getEl('qrTotalPhotoBadge');
    if (totalBadge) totalBadge.textContent = 'รวม ' + fmtNum(folderState.totalPhotos || 0) + ' ภาพ';

    if (folderState.folderUrl) {
      setVal('qrPhotoFolderUrl', folderState.folderUrl);
    }

    if (folderState.shareWarning) {
      setPhotoStatusBanner('warning', '⚠️ ' + folderState.shareWarning);
    } else {
      setPhotoStatusBanner('', '');
    }

    // ติ๊กเช็กลิสต์ข้อ 5.2.1–5.2.4 ให้อัตโนมัติตามจำนวนภาพที่มีจริง
    PHOTO_CATEGORIES.forEach(function (cat) {
      const cState = folderState.categories && folderState.categories[cat.key];
      const hasImg = Boolean(cState && Number(cState.count || 0) > 0);
      setChk(cat.chkId, hasImg);
    });

    updateQrPreview();
    renderQuarterlyPhotoManager();
  }

  function loadQuarterPhotoFolder(qKey, forceReload) {
    const targetQ = QUARTER_DEFS[qKey] ? qKey : 'Q1';

    if (!forceReload && QR_STATE.photoFolderCache[targetQ]) {
      applyQuarterPhotoStateToUI(QR_STATE.photoFolderCache[targetQ]);
      return;
    }

    QR_STATE.photoLoadingQuarter = targetQ;
    setPhotoStatusBanner('info', '⏳ กำลังเตรียมโฟลเดอร์ภาพและสร้าง QR Code ของ ' + (QUARTER_DEFS[targetQ].shortLabel || targetQ) + '...');
    renderQuarterlyPhotoManager();

    if (!canCallGas()) {
      setTimeout(function () {
        QR_STATE.photoLoadingQuarter = '';
        const demoState = QR_STATE.photoFolderCache[targetQ] || buildDemoQuarterPhotoState(targetQ);
        applyQuarterPhotoStateToUI(demoState);
      }, 160);
      return;
    }

    callGasAsync('getQuarterlyPhotoFolder', { quarterKey: targetQ })
      .then(function (res) {
        QR_STATE.photoLoadingQuarter = '';
        if (res && res.success) {
          applyQuarterPhotoStateToUI(res);
        } else {
          setPhotoStatusBanner('error', '⚠️ โหลดโฟลเดอร์ภาพไม่สำเร็จ: ' + ((res && res.message) || 'กรุณาตรวจสอบการ Deploy ไฟล์ GS_06 และ GS_02 เวอร์ชันใหม่'));
          renderQuarterlyPhotoManager();
        }
      })
      .catch(function (err) {
        QR_STATE.photoLoadingQuarter = '';
        setPhotoStatusBanner('error', '⚠️ เชื่อมต่อโฟลเดอร์ภาพไม่สำเร็จ: ' + (err && err.message ? err.message : String(err)));
        renderQuarterlyPhotoManager();
      });
  }

  function renderQuarterlyPhotoManager() {
    const grid = getEl('qrPhotoCategoriesGrid');
    if (!grid) return;

    const qKey = QR_STATE.quarterKey || 'Q1';
    const isLoading = (QR_STATE.photoLoadingQuarter === qKey && !QR_STATE.photoFolderCache[qKey]);
    if (isLoading) {
      grid.innerHTML = '<div class="col-span-full p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">⏳ กำลังโหลดรายการภาพถ่ายทั้ง 4 โฟลเดอร์ย่อยจาก Google Drive...</div>';
      return;
    }

    const folderState = QR_STATE.photoFolderCache[qKey] || buildDemoQuarterPhotoState(qKey);
    const catsMap = folderState.categories || {};
    const pickedMap = QR_STATE.featuredPhotoByCat[qKey] || {};

    grid.innerHTML = PHOTO_CATEGORIES.map(function (cat) {
      const catState = catsMap[cat.key] || { count: 0, photos: [], folderUrl: '' };
      const photos = Array.isArray(catState.photos) ? catState.photos : [];
      const count = photos.length;
      const isUploadingThis = (QR_STATE.photoUploadingCat === cat.key);
      const isComplete = count >= cat.targetCount;

      const countCls = isComplete
        ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
        : (count > 0 ? 'bg-blue-100 text-navy-800 border-blue-200' : 'bg-slate-100 text-slate-500 border-slate-200');

      const uploadProgressHtml = isUploadingThis
        ? `<div class="px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-300 text-[11px] font-bold text-amber-950 animate-pulse">
             ⏳ ${escHtml(QR_STATE.photoUploadStatusText || 'กำลังอัปโหลดภาพลง Google Drive...')}
           </div>`
        : '';

      let thumbsHtml = '';
      if (!photos.length) {
        thumbsHtml = `
          <div class="p-4 rounded-lg border border-dashed border-slate-300 bg-slate-50/70 text-center text-[11px] text-slate-400">
            ยังไม่มีภาพในโฟลเดอร์ย่อย <b>${escHtml(cat.folderName)}</b><br/>
            กด <b>📤 อัปโหลดจากเครื่อง</b> หรือ <b>📥 หยิบจากคลัง LINE</b> ด้านบน
          </div>`;
      } else {
        const activeFeatId = pickedMap[cat.key] || (photos[0] ? photos[0].fileId : '');
        thumbsHtml = '<div class="grid grid-cols-3 sm:grid-cols-5 gap-2">' + photos.map(function (ph) {
          const isConfirmDel = (QR_STATE.photoDeleteConfirmId === ph.fileId);
          const isBusy = (QR_STATE.photoBusyFileId === ph.fileId);
          const isFeatured = (activeFeatId === ph.fileId);
          return `
            <div class="group relative rounded-lg border ${isConfirmDel ? 'border-rose-500 ring-2 ring-rose-200' : (isFeatured ? 'border-amber-400 ring-1 ring-amber-300' : 'border-slate-200')} bg-white overflow-hidden flex flex-col">
              <div class="relative aspect-square bg-slate-100 overflow-hidden">
                <a href="${escHtml(ph.url || '#')}" target="_blank" rel="noopener noreferrer"
                  title="${escHtml(ph.fileName)} (${escHtml(ph.sizeKB || '0')} KB) — คลิกเพื่อดูภาพเต็ม"
                  class="block w-full h-full">
                  <img src="${escHtml(ph.thumbnailUrl || ph.url || '')}" alt="${escHtml(ph.fileName)}"
                    loading="lazy"
                    onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';"
                    class="w-full h-full object-cover group-hover:scale-105 transition duration-200" />
                  <div style="display:none;" class="w-full h-full items-center justify-center text-slate-400 text-lg bg-slate-100">🖼️</div>
                </a>
                <button type="button" onclick="QuarterlyReport.setFeaturedPhoto('${cat.key}','${escJs(ph.fileId)}')"
                  title="${isFeatured ? 'ภาพเด่นที่เลือกแสดงบนหน้า One Page A4' : 'คลิกเพื่อเลือกภาพนี้แสดงบนหน้า One Page A4'}"
                  class="absolute top-1 left-1 px-1 py-0.5 rounded text-[9px] font-extrabold shadow-xs transition ${isFeatured ? 'bg-amber-400 text-navy-900' : 'bg-slate-900/60 hover:bg-amber-400 text-white hover:text-navy-900'}">
                  ${isFeatured ? '⭐ เด่น' : '☆'}
                </button>
              </div>
              <div class="px-1.5 py-1 bg-white border-t border-slate-100 flex items-center justify-between gap-1">
                <span class="text-[9px] text-slate-600 truncate" title="${escHtml(ph.fileName)}">${escHtml(ph.fileName)}</span>
                <button type="button" ${isBusy ? 'disabled' : ''}
                  onclick="QuarterlyReport.deletePhoto('${escJs(ph.fileId)}')"
                  title="${isConfirmDel ? 'คลิกอีกครั้งเพื่อยืนยันลบภาพนี้' : 'ลบภาพนี้ออกจากหมวด'}"
                  class="shrink-0 px-1 py-0.5 rounded text-[9px] font-bold transition ${
                    isConfirmDel
                      ? 'bg-rose-600 text-white animate-pulse'
                      : 'text-rose-500 hover:bg-rose-50 hover:text-rose-700'
                  }">
                  ${isBusy ? '⏳' : (isConfirmDel ? 'ยืนยันลบ' : '✕')}
                </button>
              </div>
            </div>`;
        }).join('') + '</div>';
      }

      return `
        <div class="rounded-xl border border-slate-200 bg-slate-50/40 p-3 space-y-2.5 flex flex-col">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="px-1.5 py-0.5 rounded bg-navy-900 text-white text-[10px] font-extrabold">${escHtml(cat.code)}</span>
                <span class="font-extrabold text-navy-900 text-xs">${escHtml(cat.label)}</span>
                <span class="px-2 py-0.5 rounded-full border text-[10px] font-extrabold ${countCls}">${count} / ${cat.targetCount} ภาพ</span>
              </div>
              <p class="text-[10px] text-slate-500 mt-0.5 truncate">📁 โฟลเดอร์ย่อย: ${escHtml(cat.folderName)}</p>
            </div>
            <div class="flex items-center gap-1 shrink-0">
              <button type="button" ${QR_STATE.photoUploadingCat ? 'disabled' : ''}
                onclick="QuarterlyReport.triggerPhotoUpload('${cat.key}')"
                title="เลือกไฟล์รูปภาพจากเครื่อง (เลือกได้หลายภาพพร้อมกัน)"
                class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs transition disabled:opacity-50">
                📤 อัปโหลดจากเครื่อง
              </button>
              <button type="button" onclick="QuarterlyReport.openInboxPhotoPicker('${cat.key}')"
                title="คัดลอกภาพที่มีอยู่แล้วในคลัง LINE Bot เข้าหมวดนี้"
                class="px-2 py-1 rounded-lg text-[11px] font-bold bg-white hover:bg-indigo-50 text-indigo-800 border border-indigo-200 transition">
                📥 LINE
              </button>
            </div>
          </div>
          ${uploadProgressHtml}
          ${thumbsHtml}
        </div>`;
    }).join('');
  }

  function triggerPhotoUpload(catKey) {
    if (QR_STATE.photoUploadingCat) {
      safeToast('กำลังอัปโหลดภาพอีกหมวดอยู่ กรุณารอสักครู่', 'warning');
      return;
    }
    const inp = getEl('qrHiddenPhotoInput_' + catKey);
    if (inp) inp.click();
  }

  async function onCategoryFileInput(catKey, inputEl) {
    const files = (inputEl && inputEl.files) ? Array.from(inputEl.files) : [];
    if (!files.length) return;

    const qKey = QR_STATE.quarterKey || 'Q1';
    const maxBytes = 15 * 1024 * 1024;
    const validFiles = [];
    let skipped = 0;

    files.forEach(function (file) {
      const isImg = /^image\/(jpeg|jpg|png|webp)$/i.test(file.type || '') ||
        /\.(jpe?g|png|webp)$/i.test(file.name || '');
      if (!isImg || file.size > maxBytes) {
        skipped++;
      } else {
        validFiles.push(file);
      }
    });

    if (skipped > 0) {
      safeToast('ข้าม ' + skipped + ' ไฟล์ (รองรับเฉพาะภาพ .JPG/.PNG/.WEBP ขนาดไม่เกิน 15 MB)', 'warning');
    }
    if (!validFiles.length) {
      if (inputEl) inputEl.value = '';
      return;
    }

    QR_STATE.photoUploadingCat = catKey;
    let okCnt = 0;
    let failCnt = 0;

    for (let i = 0; i < validFiles.length; i++) {
      const file = validFiles[i];
      QR_STATE.photoUploadStatusText = 'กำลังอัปโหลด (' + (i + 1) + '/' + validFiles.length + '): ' + file.name;
      renderQuarterlyPhotoManager();

      try {
        const dataUrl = await readFileAsDataURL(file);
        if (canCallGas()) {
          const res = await callGasAsync('uploadQuarterlyPhoto', {
            quarterKey: qKey,
            categoryKey: catKey,
            fileName: file.name,
            mimeType: file.type || 'image/jpeg',
            base64Data: dataUrl
          });
          if (res && res.success) {
            okCnt++;
            if (res.folderState) applyQuarterPhotoStateToUI(res.folderState);
          } else {
            failCnt++;
            safeToast('อัปโหลด ' + file.name + ' ไม่สำเร็จ: ' + ((res && res.message) || ''), 'error');
          }
        } else {
          // โหมดทดสอบ Preview
          const stObj = QR_STATE.photoFolderCache[qKey] || buildDemoQuarterPhotoState(qKey);
          const catObj = stObj.categories[catKey];
          if (catObj) {
            catObj.photos.unshift({
              fileId: 'DEMO_IMG_' + Date.now() + '_' + i,
              fileName: file.name,
              mimeType: file.type || 'image/jpeg',
              sizeKB: (file.size / 1024).toFixed(1),
              url: dataUrl,
              thumbnailUrl: dataUrl,
              updatedAt: 'โหมดทดสอบ'
            });
            catObj.count = catObj.photos.length;
            stObj.totalPhotos = Object.values(stObj.categories).reduce(function (s, c) { return s + c.count; }, 0);
            applyQuarterPhotoStateToUI(stObj);
            okCnt++;
          }
        }
      } catch (err) {
        failCnt++;
        safeToast('อัปโหลด ' + file.name + ' ไม่สำเร็จ: ' + (err && err.message ? err.message : String(err)), 'error');
      }
    }

    QR_STATE.photoUploadingCat = '';
    QR_STATE.photoUploadStatusText = '';
    if (inputEl) inputEl.value = '';
    renderQuarterlyPhotoManager();

    if (okCnt > 0) {
      safeToast('อัปโหลดภาพถ่ายสำเร็จ ' + okCnt + ' ภาพ' + (failCnt > 0 ? (' (ไม่สำเร็จ ' + failCnt + ' ภาพ)') : ''), 'success');
    }
  }

  function deletePhoto(fileId) {
    if (!fileId || QR_STATE.photoBusyFileId) return;

    // ยืนยัน 2 คลิกแบบ Inline (ไม่ใช้ confirm())
    if (QR_STATE.photoDeleteConfirmId !== fileId) {
      QR_STATE.photoDeleteConfirmId = fileId;
      clearTimeout(QR_STATE.photoDeleteConfirmTimer);
      QR_STATE.photoDeleteConfirmTimer = setTimeout(function () {
        QR_STATE.photoDeleteConfirmId = '';
        renderQuarterlyPhotoManager();
      }, 4000);
      renderQuarterlyPhotoManager();
      return;
    }

    clearTimeout(QR_STATE.photoDeleteConfirmTimer);
    QR_STATE.photoDeleteConfirmId = '';
    QR_STATE.photoBusyFileId = fileId;
    renderQuarterlyPhotoManager();

    const qKey = QR_STATE.quarterKey || 'Q1';

    if (!canCallGas()) {
      setTimeout(function () {
        QR_STATE.photoBusyFileId = '';
        const stObj = QR_STATE.photoFolderCache[qKey];
        if (stObj && stObj.categories) {
          Object.keys(stObj.categories).forEach(function (ck) {
            const c = stObj.categories[ck];
            c.photos = c.photos.filter(function (p) { return p.fileId !== fileId; });
            c.count = c.photos.length;
          });
          stObj.totalPhotos = Object.values(stObj.categories).reduce(function (s, c) { return s + c.count; }, 0);
          applyQuarterPhotoStateToUI(stObj);
        }
        safeToast('ลบภาพเรียบร้อยแล้ว (โหมดทดสอบ)', 'info');
      }, 150);
      return;
    }

    callGasAsync('deleteQuarterlyPhoto', { quarterKey: qKey, fileId: fileId })
      .then(function (res) {
        QR_STATE.photoBusyFileId = '';
        if (res && res.success) {
          if (res.folderState) applyQuarterPhotoStateToUI(res.folderState);
          safeToast(res.message || 'ลบภาพเรียบร้อยแล้ว', 'success');
        } else {
          safeToast((res && res.message) ? res.message : 'ลบภาพไม่สำเร็จ', 'error');
          renderQuarterlyPhotoManager();
        }
      })
      .catch(function (err) {
        QR_STATE.photoBusyFileId = '';
        safeToast('ลบภาพไม่สำเร็จ: ' + (err && err.message ? err.message : String(err)), 'error');
        renderQuarterlyPhotoManager();
      });
  }

  // --- แผงหยิบภาพที่มีอยู่แล้วในคลัง LINE Bot (00_Inbox_Log) ---
  function openInboxPhotoPicker(targetCatKey) {
    QR_STATE.inboxPickerOpen = true;
    QR_STATE.inboxPickerTargetCat = targetCatKey || 'CAT_4';
    const panel = getEl('qrInboxPickerPanel');
    if (panel) panel.classList.remove('hidden');
    setVal('qrInboxPickerCatSelect', QR_STATE.inboxPickerTargetCat);
    renderInboxPhotoPicker();
    if (panel && panel.scrollIntoView) {
      try { panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
    }
  }

  function closeInboxPhotoPicker() {
    QR_STATE.inboxPickerOpen = false;
    const panel = getEl('qrInboxPickerPanel');
    if (panel) panel.classList.add('hidden');
  }

  function setInboxPickerTargetCat(catKey) {
    QR_STATE.inboxPickerTargetCat = catKey || 'CAT_4';
  }

  function onInboxPickerSearch(q) {
    QR_STATE.inboxPickerSearch = String(q || '').trim().toLowerCase();
    renderInboxPhotoPicker();
  }

  function renderInboxPhotoPicker() {
    const grid = getEl('qrInboxPickerGrid');
    if (!grid) return;

    const st = safeState();
    const allFiles = Array.isArray(st.files) ? st.files : [];
    const q = QR_STATE.inboxPickerSearch || '';

    const imgFiles = allFiles.filter(function (f) {
      if (!f || !f.fileId || f.status === 'ไม่เกี่ยวข้อง') return false;
      const isImg = /^(JPG|JPEG|PNG|WEBP)$/i.test(String(f.fileType || '').trim()) ||
        /\.(jpe?g|png|webp)$/i.test(String(f.fileName || '').trim());
      if (!isImg) return false;
      if (q) {
        const hay = [f.fileName, f.bureauName, f.senderName, f.groupName, f.note].join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    const cntBadge = getEl('qrInboxPickerCountBadge');
    if (cntBadge) cntBadge.textContent = imgFiles.length + ' ภาพในคลัง LINE';

    if (!imgFiles.length) {
      grid.innerHTML = '<div class="col-span-full p-5 text-center text-xs text-slate-500 bg-white rounded-lg border border-indigo-200">ไม่พบไฟล์รูปภาพ (.JPG/.PNG) ในคลัง LINE Bot (สามารถกด <b>📤 อัปโหลดจากเครื่อง</b> ในแต่ละหมวดได้ทันที)</div>';
      return;
    }

    grid.innerHTML = imgFiles.slice(0, 40).map(function (f) {
      const thumb = 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(f.fileId) + '&sz=w300';
      const isBusy = (QR_STATE.inboxPickerBusyId === f.fileId);
      return `
        <div class="rounded-lg border border-indigo-200 bg-white overflow-hidden flex flex-col shadow-2xs">
          <a href="${escHtml(f.fileUrl || '#')}" target="_blank" rel="noopener noreferrer"
            class="block aspect-[4/3] bg-slate-100 overflow-hidden relative">
            <img src="${escHtml(thumb)}" alt="${escHtml(f.fileName)}" loading="lazy"
              onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';"
              class="w-full h-full object-cover" />
            <div style="display:none;" class="w-full h-full items-center justify-center text-slate-400 text-xl bg-slate-100">🖼️</div>
            ${f.bureauName ? `<span class="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-navy-900/85 text-white text-[9px] font-bold">${escHtml(f.bureauName)}</span>` : ''}
          </a>
          <div class="p-2 space-y-1 flex-1 flex flex-col justify-between">
            <div>
              <p class="text-[10px] font-bold text-slate-800 truncate" title="${escHtml(f.fileName)}">${escHtml(f.fileName)}</p>
              <p class="text-[9px] text-slate-400 truncate">${escHtml(f.senderName || '-')} • ${escHtml(f.timestamp || '')}</p>
            </div>
            <button type="button" ${isBusy ? 'disabled' : ''}
              onclick="QuarterlyReport.copyInboxPhoto('${escJs(f.fileId)}','${escJs(f.fileName || '')}')"
              class="w-full py-1 rounded-md text-[10px] font-bold bg-indigo-600 hover:bg-indigo-700 text-white transition disabled:opacity-50">
              ${isBusy ? '⏳ กำลังคัดลอก...' : '+ คัดลอกเข้าหมวดนี้'}
            </button>
          </div>
        </div>`;
    }).join('');
  }

  function copyInboxPhoto(sourceFileId, fileName) {
    if (!sourceFileId || QR_STATE.inboxPickerBusyId) return;
    const qKey = QR_STATE.quarterKey || 'Q1';
    const catKey = getVal('qrInboxPickerCatSelect', QR_STATE.inboxPickerTargetCat || 'CAT_4');

    QR_STATE.inboxPickerBusyId = sourceFileId;
    renderInboxPhotoPicker();

    if (!canCallGas()) {
      setTimeout(function () {
        QR_STATE.inboxPickerBusyId = '';
        const stObj = QR_STATE.photoFolderCache[qKey] || buildDemoQuarterPhotoState(qKey);
        const catObj = stObj.categories[catKey];
        if (catObj) {
          catObj.photos.unshift({
            fileId: 'DEMO_COPY_' + Date.now(),
            fileName: fileName || 'line_photo.jpg',
            sizeKB: '250.0',
            url: 'https://drive.google.com',
            thumbnailUrl: 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(sourceFileId) + '&sz=w400',
            updatedAt: 'โหมดทดสอบ'
          });
          catObj.count = catObj.photos.length;
          stObj.totalPhotos = Object.values(stObj.categories).reduce(function (s, c) { return s + c.count; }, 0);
          applyQuarterPhotoStateToUI(stObj);
        }
        renderInboxPhotoPicker();
        safeToast('คัดลอกภาพเข้าหมวดเรียบร้อยแล้ว (โหมดทดสอบ)', 'success');
      }, 200);
      return;
    }

    callGasAsync('copyInboxPhotoToQuarterly', {
      quarterKey: qKey,
      categoryKey: catKey,
      sourceFileId: sourceFileId,
      customFileName: fileName || ''
    })
      .then(function (res) {
        QR_STATE.inboxPickerBusyId = '';
        if (res && res.success) {
          if (res.folderState) applyQuarterPhotoStateToUI(res.folderState);
          safeToast(res.message || 'คัดลอกภาพจากคลัง LINE เรียบร้อยแล้ว', 'success');
        } else {
          safeToast((res && res.message) ? res.message : 'คัดลอกภาพไม่สำเร็จ', 'error');
        }
        renderInboxPhotoPicker();
      })
      .catch(function (err) {
        QR_STATE.inboxPickerBusyId = '';
        safeToast('คัดลอกภาพไม่สำเร็จ: ' + (err && err.message ? err.message : String(err)), 'error');
        renderInboxPhotoPicker();
      });
  }

  // ==========================================================================
  // 6. การสลับแท็บ, เติมข้อมูลอัตโนมัติ และเปิด/ปิด Modal
  // ==========================================================================
  function switchSubTab(tabKey) {
    QR_STATE.activeSubTab = tabKey || 'SEC12';
    ['SEC12', 'SEC3', 'SEC45'].forEach(function (k) {
      const pane = getEl('qrPane-' + k);
      const btn = getEl('qrTabBtn-' + k);
      const act = (k === QR_STATE.activeSubTab);
      if (pane) pane.classList.toggle('hidden', !act);
      if (btn) {
        btn.className = act
          ? 'px-3.5 py-2 rounded-t-xl text-xs font-extrabold border-t border-x transition bg-white text-navy-900 border-slate-200'
          : 'px-3.5 py-2 rounded-t-xl text-xs font-bold border-t border-x transition bg-slate-200/70 text-slate-600 border-transparent hover:bg-white/60';
      }
    });
    if (QR_STATE.activeSubTab === 'SEC45') {
      loadQuarterPhotoFolder(QR_STATE.quarterKey, false);
    }
  }

  function autoFillFromSystem(notifyToast) {
    QR_STATE.quarterKey = getVal('qrQuarterSelect', QR_STATE.quarterKey || 'Q1');
    QR_STATE.unitFilter = getVal('qrUnitSelect', QR_STATE.unitFilter || 'ALL');

    const bundle = collectSystemBundle(QR_STATE.quarterKey, QR_STATE.unitFilter);
    QR_STATE.lastSnapshotBundle = bundle;

    const draft = generateDraftTextFromBundle(bundle);
    QR_STATE.isApplyingFields = true;
    try {
      setVal('qrUnitTitle', draft.unitTitle);
      setVal('qrOtherResultTitle', draft.otherResultTitle);

      setChk('qrPol_govBorder', draft.policies.govBorder);
      POLICIES_9.forEach(function (p) {
        setChk('qrPol_' + p.id, Boolean(draft.policies[p.id]));
      });

      setVal('qrSec2_1', draft.sec2_1);
      setVal('qrSec2_2', draft.sec2_2);
      setVal('qrSec2_3', draft.sec2_3);
      setVal('qrSec2_4', draft.sec2_4);
      setVal('qrSec2_5', draft.sec2_5);
      setVal('qrSec2_6', draft.sec2_6);

      setChk('qrChkBudgetObs', true);
      setVal('qrSec3_1_budget', draft.sec3_1_budget);
      setVal('qrSec3_1_budget_fix', draft.sec3_1_budget_fix);
      setChk('qrChkMethodObs', true);
      setVal('qrSec3_1_method', draft.sec3_1_method);
      setVal('qrSec3_1_method_fix', draft.sec3_1_method_fix);
      setVal('qrSec3_2_next', draft.sec3_2_next);
      setChk('qrIncludeFeaturedPhotosChk', QR_STATE.includeFeaturedPhotos !== false);
    } finally {
      QR_STATE.isApplyingFields = false;
    }

    const obsBanner = getEl('qrObstaclesFoundBanner');
    if (obsBanner) obsBanner.classList.add('hidden');

    loadQuarterPhotoFolder(QR_STATE.quarterKey, false);
    prefetchProjectObstaclesIfNeeded(QR_STATE.quarterKey);

    const chip = getEl('qrDataSummaryChip');
    if (chip) {
      chip.textContent = 'ดึงข้อมูลสดแล้ว ' + bundle.activeSnaps.length + ' ฟอร์ม (' + bundle.unitDisplayName + ')';
    }

    if (notifyToast) {
      saveQuarterlyDraftToStorage(true);
      safeToast('ดึงข้อมูลสดจากฐานข้อมูล (' + bundle.activeSnaps.length + ' ฟอร์มที่มีข้อมูล) มาเติมร่างรายงานแล้ว', 'success');
    } else {
      updateAutoSaveStatusUI('✨ ร่างอัตโนมัติ (แก้แล้วบันทึกทันที)', 'saved');
    }
  }

  function loadOrAutoFillCurrentSlot() {
    QR_STATE.quarterKey = getVal('qrQuarterSelect', QR_STATE.quarterKey || 'Q1');
    QR_STATE.unitFilter = getVal('qrUnitSelect', QR_STATE.unitFilter || 'ALL');

    const bundle = collectSystemBundle(QR_STATE.quarterKey, QR_STATE.unitFilter);
    QR_STATE.lastSnapshotBundle = bundle;

    const chip = getEl('qrDataSummaryChip');
    if (chip) {
      chip.textContent = 'ข้อมูลสด ' + bundle.activeSnaps.length + ' ฟอร์ม (' + bundle.unitDisplayName + ')';
    }

    const obsBanner = getEl('qrObstaclesFoundBanner');
    if (obsBanner) obsBanner.classList.add('hidden');

    const compKey = getDraftCompositeKey(QR_STATE.quarterKey, QR_STATE.unitFilter);
    const allDrafts = readAllSavedDraftsMap();
    if (allDrafts[compKey]) {
      applySavedDraftToForm(allDrafts[compKey], QR_STATE.quarterKey);
      loadQuarterPhotoFolder(QR_STATE.quarterKey, false);
      prefetchProjectObstaclesIfNeeded(QR_STATE.quarterKey);
    } else {
      QR_STATE.draftLoadedFromStorage = false;
      autoFillFromSystem(false);
    }
  }

  function openQuarterlyReportModal() {
    ensureQuarterlyModalMounted();
    QR_STATE.quarterKey = detectDefaultQuarterKey();
    QR_STATE.unitFilter = (typeof EXEC_STATE !== 'undefined' && EXEC_STATE.unit) ? EXEC_STATE.unit : 'ALL';
    QR_STATE.inboxPickerOpen = false;
    closeInboxPhotoPicker();

    populateQuarterlyUnitSelect();
    setVal('qrQuarterSelect', QR_STATE.quarterKey);
    loadSavedCoordinatorProfile();
    loadOrAutoFillCurrentSlot();
    switchSubTab('SEC12');

    const modal = getEl('quarterlyReportModal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
  }

  function closeQuarterlyReportModal() {
    clearTimeout(QR_STATE.autoSaveTimer);
    saveQuarterlyDraftToStorage(true);
    saveCoordinatorProfile(false);
    closeInboxPhotoPicker();
    const modal = getEl('quarterlyReportModal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  }

  function collectFormInputValues() {
    const qDef = QUARTER_DEFS[getVal('qrQuarterSelect', 'Q1')] || QUARTER_DEFS.Q1;
    const bundle = QR_STATE.lastSnapshotBundle || collectSystemBundle(qDef.key, getVal('qrUnitSelect', 'ALL'));
    const policiesChecked = { govBorder: getChk('qrPol_govBorder') };
    POLICIES_9.forEach(function (p) { policiesChecked[p.id] = getChk('qrPol_' + p.id); });

    const photoState = QR_STATE.photoFolderCache[qDef.key] || null;
    const photoCounts = PHOTO_CATEGORIES.map(function (c) {
      const cs = photoState && photoState.categories && photoState.categories[c.key];
      return cs ? Number(cs.count || 0) : 0;
    });
    const resolvedPhotoUrl = getVal('qrPhotoFolderUrl', '').trim() || (photoState && photoState.folderUrl) || '';

    return {
      qDef: qDef,
      bundle: bundle,
      photoState: photoState,
      photoCounts: photoCounts,
      totalQuarterPhotos: photoCounts.reduce(function (s, n) { return s + n; }, 0),
      quarterFolderName: (photoState && photoState.quarterFolderName) || (qDef.key + '_ภาพรายงาน'),
      unitTitle: getVal('qrUnitTitle', '').trim() || bundle.unitDisplayName,
      otherResultTitle: getVal('qrOtherResultTitle', '').trim(),
      policies: policiesChecked,
      sec2_1: getVal('qrSec2_1', '').trim(),
      sec2_2: getVal('qrSec2_2', '').trim(),
      sec2_3: getVal('qrSec2_3', '').trim(),
      sec2_4: getVal('qrSec2_4', '').trim(),
      sec2_5: getVal('qrSec2_5', '').trim(),
      sec2_6: getVal('qrSec2_6', '').trim(),
      chkBudgetObs: getChk('qrChkBudgetObs'),
      sec3_1_budget: getVal('qrSec3_1_budget', '').trim(),
      sec3_1_budget_fix: getVal('qrSec3_1_budget_fix', '').trim(),
      chkMethodObs: getChk('qrChkMethodObs'),
      sec3_1_method: getVal('qrSec3_1_method', '').trim(),
      sec3_1_method_fix: getVal('qrSec3_1_method_fix', '').trim(),
      sec3_2_next: getVal('qrSec3_2_next', '').trim(),
      c1Name: getVal('qrCoord1Name', '').trim() || '........................................................',
      c1Pos: getVal('qrCoord1Pos', '').trim() || '........................................................',
      c1Phone: getVal('qrCoord1Phone', '').trim() || '........................................',
      c1Line: getVal('qrCoord1Line', '').trim() || '........................................',
      c2Name: getVal('qrCoord2Name', '').trim() || '........................................................',
      c2Pos: getVal('qrCoord2Pos', '').trim() || '........................................................',
      c2Phone: getVal('qrCoord2Phone', '').trim() || '........................................',
      c2Line: getVal('qrCoord2Line', '').trim() || '........................................',
      photoUrl: resolvedPhotoUrl,
      includeFeaturedPhotos: getChk('qrIncludeFeaturedPhotosChk'),
      featuredPhotos: getFeaturedPhotosForOnePage(qDef.key),
      imgChecks: [
        getChk('qrImgChk1') || photoCounts[0] > 0,
        getChk('qrImgChk2') || photoCounts[1] > 0,
        getChk('qrImgChk3') || photoCounts[2] > 0,
        getChk('qrImgChk4') || photoCounts[3] > 0
      ]
    };
  }

  // ==========================================================================
  // 7. ส่งออกไฟล์ Word (.doc) ตรงตามแบบฟอร์ม PDF ครบทั้ง 5 ส่วน + ตารางสถิติ + QR Base64 ออฟไลน์
  // ==========================================================================
  async function exportWordDoc() {
    saveQuarterlyDraftToStorage(true);
    saveCoordinatorProfile(false);
    const v = collectFormInputValues();
    const box = function (checked) { return checked ? '&#9745;' : '&#9744;'; };
    const qrSrc = await ensureQrBase64Ready(v.photoUrl);

    // รายการ 9 นโยบาย ผบ.ตร.
    const polRowsHtml = POLICIES_9.map(function (p) {
      return '<div style="margin:2pt 0 2pt 16pt;">' + box(Boolean(v.policies[p.id])) + ' ' + escHtml(p.label) + '</div>';
    }).join('');

    // ตารางสรุปสถิติเชิงปริมาณแนบในส่วนที่ 2 ข้อ 4
    let statsTableHtml = '';
    if (v.bundle.activeSnaps.length > 0) {
      const trs = v.bundle.activeSnaps.map(function (s, idx) {
        const uStr = s.schema.unit || 'รายการ';
        const valDisp = (uStr === 'บาท') ? fmtBahtLocal(s.totalPrimary) : fmtNum(s.totalPrimary);
        return (
          '<tr>' +
            '<td style="text-align:center;">' + (idx + 1) + '</td>' +
            '<td><b>' + escHtml(s.schema.short) + '</b></td>' +
            '<td style="text-align:right;font-weight:bold;">' + escHtml(valDisp + ' ' + uStr) + '</td>' +
            '<td>' + escHtml(s.detailLine) + '</td>' +
            '<td style="text-align:center;">' + s.doneCount + '/' + s.totalTargets + '</td>' +
          '</tr>'
        );
      }).join('');
      statsTableHtml =
        '<p style="margin:8pt 0 4pt 0;font-weight:bold;">ตารางสรุปสถิติผลการปฏิบัติงานเชิงปริมาณ (' + escHtml(v.bundle.unitDisplayName) + ')</p>' +
        '<table class="stat-tbl">' +
          '<thead><tr><th style="width:7%;">ลำดับ</th><th style="width:24%;">แบบฟอร์ม / เรื่อง</th><th style="width:18%;">ยอดรวมหลัก</th><th style="width:41%;">รายละเอียดตัวชี้วัดสำคัญ</th><th style="width:10%;">หน่วยส่ง</th></tr></thead>' +
          '<tbody>' + trs + '</tbody>' +
        '</table>';
    }

    // รายการ 4 โฟลเดอร์ย่อยภาพถ่ายพร้อมจำนวนภาพจริง
    const photoCatLinesHtml = PHOTO_CATEGORIES.map(function (cat, idx) {
      const cnt = v.photoCounts[idx] || 0;
      const cntTag = cnt > 0
        ? (' <b>[จัดเก็บแล้ว ' + cnt + ' ภาพ ในโฟลเดอร์ ' + escHtml(cat.folderName) + ']</b>')
        : (' (โฟลเดอร์ ' + escHtml(cat.folderName) + ')');
      return '<div style="margin:2pt 0 2pt 24pt;">' + box(v.imgChecks[idx]) + ' ' + escHtml(cat.code) + ' ' + escHtml(cat.label) + ' (จำนวน 5 ภาพ) (ถ้ามี)' + cntTag + '</div>';
    }).join('');

    const qrBlockHtml = qrSrc
      ? '<div style="margin:8pt 0 4pt 16pt;padding:8pt;border:1pt solid #94a3b8;display:inline-block;text-align:center;">' +
          '<img src="' + escHtml(qrSrc) + '" width="135" height="135" alt="QR Code โฟลเดอร์ภาพถ่าย" /><br/>' +
          '<span style="font-size:13pt;font-weight:bold;">QR Code โฟลเดอร์ภาพ ' + escHtml(v.quarterFolderName) + ' (รวม ' + fmtNum(v.totalQuarterPhotos) + ' ภาพ)</span><br/>' +
          '<span style="font-size:12pt;color:#1b316b;">สแกนเพื่อเปิดดูทั้ง 4 โฟลเดอร์ย่อย: 5.2.1 – 5.2.4</span><br/>' +
          '<span style="font-size:11pt;color:#475569;word-break:break-all;">' + escHtml(v.photoUrl) + '</span>' +
        '</div>'
      : '<div style="margin:4pt 0 4pt 16pt;color:#64748b;">(ระบุลิงก์โฟลเดอร์ Google Drive เพื่อสร้าง QR Code แนบภาพถ่าย)</div>';

    const docHtml =
      '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">' +
      '<head><meta charset="utf-8" />' +
      '<style>' +
        '@page { size: A4 portrait; margin: 2cm 2cm 2cm 2.5cm; }' +
        'body { font-family: "TH SarabunPSK", "Sarabun", sans-serif; font-size: 16pt; line-height: 1.35; color: #000000; }' +
        'h1 { font-size: 18pt; font-weight: bold; text-align: center; margin: 0 0 2pt 0; }' +
        'h2 { font-size: 16pt; font-weight: bold; text-align: center; margin: 0 0 10pt 0; }' +
        '.sec-head { font-size: 16pt; font-weight: bold; background: #EEF3FF; border-left: 4pt solid #0F1F4B; padding: 3pt 8pt; margin: 12pt 0 6pt 0; }' +
        '.sub-head { font-weight: bold; margin: 6pt 0 2pt 0; }' +
        '.body-txt { margin: 0 0 6pt 14pt; }' +
        'table.stat-tbl { width: 100%; border-collapse: collapse; margin: 4pt 0 10pt 0; font-size: 14pt; }' +
        'table.stat-tbl th, table.stat-tbl td { border: 1pt solid #64748B; padding: 3pt 5pt; vertical-align: top; }' +
        'table.stat-tbl th { background: #0F1F4B; color: #FFFFFF; text-align: center; font-weight: bold; }' +
      '</style></head><body>' +
        '<h1>แบบรายงานผลการขับเคลื่อนการปฏิบัติงานตามนโยบาย ตร. ประจำปีงบประมาณ พ.ศ. 2570</h1>' +
        '<h2>' + escHtml(v.qDef.label) + '</h2>' +
        '<p style="margin:0 0 8pt 0;"><b>ศูนย์/หน่วย :</b> ' + escHtml(v.unitTitle) + '</p>' +

        '<div class="sec-head">ส่วนที่ 1 : ข้อมูลหน่วยและบทบาทหน้าที่ในการขับเคลื่อน</div>' +
        '<div style="margin:3pt 0;">' + box(Boolean(v.policies.govBorder)) + ' นโยบายรัฐบาลและนโยบายที่นายกรัฐมนตรีมอบในโครงการสัมมนาผู้นำหน่วย เมื่อวันที่ 25 พ.ย. 69 (ความมั่นคงชายแดนและปัญหาข้ามพรมแดน)</div>' +
        '<div style="margin:3pt 0;font-weight:bold;">' + box(true) + ' 9 นโยบาย ผบ.ตร.</div>' +
        polRowsHtml +
        '<p style="margin:6pt 0 2pt 0;"><b>ผลการปฏิบัติของศูนย์/หน่วย :</b> ' + escHtml(v.unitTitle) + '</p>' +
        (v.otherResultTitle ? '<p style="margin:2pt 0;"><b>ผลการปฏิบัติด้านอื่น ๆ (ถ้ามี) เรื่อง :</b> ' + escHtml(v.otherResultTitle) + '</p>' : '') +

        '<div class="sec-head">ส่วนที่ 2 : สาระสำคัญและรายละเอียดของการปฏิบัติงาน</div>' +
        '<div class="sub-head">1. งานสำคัญ / ผลงานที่โดดเด่น ตามนโยบาย ตร. :</div><div class="body-txt">' + nl2brHtml(v.sec2_1 || '-') + '</div>' +
        '<div class="sub-head">2. สถานการณ์ / สภาพปัญหา / ความเป็นมา :</div><div class="body-txt">' + nl2brHtml(v.sec2_2 || '-') + '</div>' +
        '<div class="sub-head">3. สาระสำคัญ / มาตรการในการดำเนินการ (อธิบายพอสังเขป) :</div><div class="body-txt">' + nl2brHtml(v.sec2_3 || '-') + '</div>' +
        '<div class="sub-head">4. ผลการดำเนินการ (เชิงคุณภาพ เชิงสถิติ/ปริมาณ พร้อมคำบรรยายประกอบ) :</div><div class="body-txt">' + nl2brHtml(v.sec2_4 || '-') + '</div>' +
        statsTableHtml +
        '<div class="sub-head">5. ผลลัพธ์ที่ได้ / รางวัลที่ ตร. ได้รับมอบ (ถ้ามี) บทวิเคราะห์และการดำเนินการในระยะต่อไป :</div><div class="body-txt">' + nl2brHtml(v.sec2_5 || '-') + '</div>' +
        '<div class="sub-head">6. ข้อมูลอื่น ๆ ที่ใช้อ้างอิงในรายละเอียดของผลการปฏิบัติงาน (ถ้ามี) :</div><div class="body-txt">' + nl2brHtml(v.sec2_6 || '-') + '</div>' +

        '<div class="sec-head">ส่วนที่ 3 : ปัญหา อุปสรรค และแนวทางการขับเคลื่อนระยะต่อไป</div>' +
        '<div class="sub-head">3.1 ปัญหา อุปสรรคที่พบในการปฏิบัติงาน / แนวทางแก้ไขและข้อเสนอแนะต่อ ตร.</div>' +
        '<div style="margin:4pt 0 2pt 12pt;"><b>' + box(v.chkBudgetObs) + ' ด้านงบประมาณ / กำลังพล / อุปกรณ์ :</b></div>' +
        '<div class="body-txt">' + nl2brHtml(v.sec3_1_budget || '-') + '</div>' +
        '<div class="body-txt"><b>แนวทางแก้ไขและข้อเสนอแนะต่อ ตร. :</b> ' + nl2brHtml(v.sec3_1_budget_fix || '-') + '</div>' +
        '<div style="margin:6pt 0 2pt 12pt;"><b>' + box(v.chkMethodObs) + ' ด้านวิธีการ / มาตรการ / แนวทางปฏิบัติ / ข้อกฎหมาย / การประสานงาน :</b></div>' +
        '<div class="body-txt">' + nl2brHtml(v.sec3_1_method || '-') + '</div>' +
        '<div class="body-txt"><b>แนวทางแก้ไขและข้อเสนอแนะต่อ ตร. :</b> ' + nl2brHtml(v.sec3_1_method_fix || '-') + '</div>' +
        '<div class="sub-head">3.2 การดำเนินงานในระยะต่อไป (Next Steps) :</div>' +
        '<div class="body-txt">' + nl2brHtml(v.sec3_2_next || '-') + '</div>' +

        '<div class="sec-head">ส่วนที่ 4 : ข้อมูลผู้ประสานงาน</div>' +
        '<div style="margin:4pt 0 4pt 12pt;"><b>4.1 ผู้ประสานงาน (ระดับศูนย์ ตร./บช.) :</b><br/>' +
          'ยศ/ชื่อ/สกุล : ' + escHtml(v.c1Name) + ' &nbsp;&nbsp; ตำแหน่ง : ' + escHtml(v.c1Pos) + '<br/>' +
          'โทร : ' + escHtml(v.c1Phone) + ' &nbsp;&nbsp; LINE ID : ' + escHtml(v.c1Line) + '</div>' +
        '<div style="margin:6pt 0 4pt 12pt;"><b>4.2 ผู้รับผิดชอบโครงการ กิจกรรม/งานสำคัญ (คนที่ 1) :</b><br/>' +
          'ยศ/ชื่อ/สกุล : ' + escHtml(v.c2Name) + ' &nbsp;&nbsp; ตำแหน่ง : ' + escHtml(v.c2Pos) + '<br/>' +
          'โทร : ' + escHtml(v.c2Phone) + ' &nbsp;&nbsp; LINE ID : ' + escHtml(v.c2Line) + '</div>' +

        '<div class="sec-head">ส่วนที่ 5 : เอกสารประกอบการรายงาน</div>' +
        '<div style="margin:3pt 0 2pt 12pt;">&#9745; 5.1 เอกสารรูปแบบไฟล์ Word (ฉบับนี้)</div>' +
        '<div style="margin:3pt 0 2pt 12pt;"><b>5.2 รูปภาพการเข้าร่วมโครงการ (ไฟล์ต้นฉบับ .JPEG — รวม ' + fmtNum(v.totalQuarterPhotos) + ' ภาพ ในโฟลเดอร์ ' + escHtml(v.quarterFolderName) + ')</b></div>' +
        photoCatLinesHtml +
        '<div style="margin:4pt 0 2pt 12pt;">&#9745; 5.3 สรุปผลการปฏิบัติงานในรูปแบบ Infographic / One Page ขนาด A4 แนวตั้ง</div>' +
        '<div style="margin:4pt 0 2pt 12pt;"><b>5.4 QR Code สำหรับแนบภาพถ่าย (สแกนเดียวเข้าถึงครบทั้ง 4 โฟลเดอร์ย่อย) :</b></div>' +
        qrBlockHtml +
      '</body></html>';

    try {
      const blob = new Blob(['\uFEFF' + docHtml], { type: 'application/msword;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const unitSlug = String(v.bundle.unitFilter === 'ALL' ? 'ตร' : v.bundle.unitFilter).replace(/[\\/:*?"<>|.\s]+/g, '');
      const todayISO = (typeof getTodayISOJS === 'function') ? getTodayISOJS() : new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = 'รายงานนโยบายตร_' + v.qDef.key + '_' + unitSlug + '_' + todayISO + '.doc';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      safeToast('ดาวน์โหลดไฟล์ Word (.doc) พร้อมฝัง QR Code ออฟไลน์ (Base64) เรียบร้อยแล้ว!', 'success');
    } catch (err) {
      safeToast('สร้างไฟล์ Word ไม่สำเร็จ: ' + err.message, 'error');
    }
  }

  // ==========================================================================
  // 8. พิมพ์ One Page Infographic ขนาด A4 แนวตั้ง (ส่วนที่ 5.3 + แถบภาพเด่น 4 หมวด + QR Base64)
  // ==========================================================================
  async function openOnePageA4() {
    saveQuarterlyDraftToStorage(true);
    saveCoordinatorProfile(false);
    const v = collectFormInputValues();
    const m = v.bundle.metrics;
    const qrSrc = await ensureQrBase64Ready(v.photoUrl);
    const pct = function (a, b) { return b > 0 ? ((a / b) * 100).toFixed(1) + '%' : '0.0%'; };

    const kpiBoxes = [
      { label: 'ตำรวจเกษียณฯ & ภาคีเครือข่าย', val: fmtNum(Math.max(m.f11New, m.doc42Sel) + Math.max(m.doc92Net, m.doc93Pass)), sub: 'ตร.เกษียณ ' + fmtNum(Math.max(m.f11New, m.doc42Sel)) + ' • ภาคีฯ ' + fmtNum(Math.max(m.doc92Net, m.doc93Pass)), color: '#0F1F4B' },
      { label: 'แก้ไขปัญหา ปชช. (ฟอร์ม 2+3)', val: fmtNum(m.probRes) + ' / ' + fmtNum(m.probTot), sub: 'ดำเนินการแล้วร้อยละ ' + pct(m.probRes, m.probTot), color: '#059669' },
      { label: 'คำสั่ง ตร.ตำบล / คณะทำงานฯ', val: fmtNum(m.tambonDone) + ' / ' + fmtNum(m.wgDone), sub: 'สถานีที่ออกคำสั่งแล้ว (เอกสาร 1-1 / 1-2)', color: '#2563EB' },
      { label: 'ขึ้นทะเบียนบุคคลคลุ้มคลั่ง (4&7)', val: fmtNum(Math.max(m.f7Tot, m.f4Tot)) + ' คน', sub: 'กลุ่มยังไม่รักษา/บำบัด ' + fmtNum(m.f7Untreated) + ' คน', color: '#E11D48' },
      { label: 'พื้นที่สื่อประชาสัมพันธ์ (เอก 3)', val: fmtNum(m.f5Tot) + ' โพสต์', sub: 'ครอบครองสื่อ Social Media 5 ช่องทาง', color: '#0284C7' },
      { label: 'ระดมทุน ก.ต.ช. / งบ ชมส.', val: fmtBahtLocal(m.ktcRec + m.doc10Budget), sub: 'บาท (MOU อปท. ' + fmtNum(m.doc121MouDone) + ' แห่ง)', color: '#D97706' }
    ];

    const hasPhotoStrip = Boolean(v.includeFeaturedPhotos && Array.isArray(v.featuredPhotos) && v.featuredPhotos.length > 0);
    const maxSnapRows = hasPhotoStrip ? 6 : 8;

    const topSnapsHtml = v.bundle.activeSnaps.slice(0, maxSnapRows).map(function (s, idx) {
      const uStr = s.schema.unit || 'รายการ';
      const valDisp = (uStr === 'บาท') ? fmtBahtLocal(s.totalPrimary) : fmtNum(s.totalPrimary);
      return '<tr><td style="text-align:center;">' + (idx + 1) + '</td><td><b>' + escHtml(s.schema.short) + '</b></td><td style="text-align:right;font-weight:700;color:#0F1F4B;">' + escHtml(valDisp + ' ' + uStr) + '</td><td>' + escHtml(s.detailLine) + '</td></tr>';
    }).join('') || '<tr><td colspan="4" style="text-align:center;color:#94a3b8;">(ยังไม่มีตัวเลขบันทึกในระบบสำหรับรอบนี้)</td></tr>';

    const photoSummaryBadges = PHOTO_CATEGORIES.map(function (cat, idx) {
      return '<span style="display:inline-block;padding:1.5pt 5pt;margin:1pt;border-radius:4pt;background:#EEF3FF;border:0.5pt solid #BFDBFE;font-size:8.5pt;color:#0F1F4B;"><b>' + escHtml(cat.code) + '</b> ' + (v.photoCounts[idx] || 0) + ' ภาพ</span>';
    }).join('');

    let featuredPhotoStripHtml = '';
    if (hasPhotoStrip) {
      const colCount = Math.min(4, Math.max(2, v.featuredPhotos.length));
      featuredPhotoStripHtml =
        '<div class="card">' +
          '<div class="card-title">5. ภาพกิจกรรมผลงานเด่นประจำไตรมาส (คัดเลือกจาก 4 หมวด • สแกน QR ด้านล่างเพื่อดูครบทุกภาพ)</div>' +
          '<div style="display:grid;grid-template-columns:repeat(' + colCount + ', 1fr);gap:6px;">' +
            v.featuredPhotos.map(function (fp) {
              const imgSrc = fp.photo.thumbnailUrl || fp.photo.url || '';
              return (
                '<div style="border:1px solid #cbd5e1;border-radius:6px;overflow:hidden;background:#f8fafc;text-align:center;">' +
                  '<div style="width:100%;height:78px;background:#e2e8f0;overflow:hidden;">' +
                    '<img src="' + escHtml(imgSrc) + '" alt="' + escHtml(fp.label) + '" style="width:100%;height:100%;object-fit:cover;display:block;" />' +
                  '</div>' +
                  '<div style="padding:2.5px 4px;font-size:8pt;font-weight:700;color:#0F1F4B;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' +
                    escHtml(fp.code + ' ' + fp.label) +
                  '</div>' +
                '</div>'
              );
            }).join('') +
          '</div>' +
        '</div>';
    }

    const html =
      '<!DOCTYPE html><html lang="th"><head><meta charset="utf-8" />' +
      '<title>One Page Infographic — ' + escHtml(v.qDef.shortLabel) + '</title>' +
      '<link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;600;700;800&display=swap" rel="stylesheet" />' +
      '<style>' +
        '@page { size: A4 portrait; margin: 9mm; }' +
        'body { font-family: "Sarabun", sans-serif; margin: 0; padding: 12px; background: #e2e8f0; color: #0f172a; }' +
        '.page { width: 192mm; min-height: 276mm; margin: 0 auto; background: #fff; padding: 7mm; box-sizing: border-box; box-shadow: 0 8px 24px rgba(0,0,0,0.15); display: flex; flex-direction: column; gap: 6px; }' +
        '.banner { background: linear-gradient(135deg, #0F1F4B 0%, #1E3A8A 100%); color: #fff; padding: 9px 14px; border-radius: 10px; border-bottom: 3px solid #FBBF24; }' +
        '.kpi-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }' +
        '.kpi-card { border: 1px solid #cbd5e1; border-left: 4px solid #0F1F4B; border-radius: 8px; padding: 5px 8px; background: #f8fafc; }' +
        '.card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 6px 9px; }' +
        '.card-title { font-size: 11pt; font-weight: 800; color: #0F1F4B; border-bottom: 1.5px solid #dbeafe; padding-bottom: 2px; margin-bottom: 4px; }' +
        'table { width: 100%; border-collapse: collapse; font-size: 9pt; }' +
        'th, td { border: 1px solid #cbd5e1; padding: 2.5px 5px; }' +
        'th { background: #152759; color: #fff; font-weight: 700; }' +
        '.toolbar { max-width: 192mm; margin: 0 auto 10px; display: flex; justify-content: flex-end; gap: 8px; }' +
        '.btn { padding: 7px 14px; border-radius: 8px; border: none; font-family: inherit; font-weight: 700; cursor: pointer; font-size: 13px; }' +
        '@media print { body { background: #fff; padding: 0; } .toolbar { display: none !important; } .page { box-shadow: none; width: 100%; min-height: auto; padding: 0; } }' +
      '</style></head><body>' +
      '<div class="toolbar">' +
        '<button class="btn" style="background:#0F1F4B;color:#FDE68A;" onclick="window.print()">🖨️ พิมพ์ / บันทึกเป็น PDF (A4 แนวตั้ง)</button>' +
        '<button class="btn" style="background:#e2e8f0;color:#334155;" onclick="window.close()">ปิดหน้าต่าง</button>' +
      '</div>' +
      '<div class="page">' +
        '<div class="banner">' +
          '<div style="font-size:9.5pt;color:#FDE68A;font-weight:700;">ONE PAGE SUMMARY • นโยบาย ผบ.ตร. ข้อที่ 4 (Community Policing) &amp; ความมั่นคงชายแดน</div>' +
          '<div style="font-size:14.5pt;font-weight:800;margin-top:2px;">สรุปผลการขับเคลื่อนงานชุมชนสัมพันธ์ (ชมส. 2570) — ' + escHtml(v.qDef.label) + '</div>' +
          '<div style="font-size:9.5pt;color:#DBEAFE;">' + escHtml(v.unitTitle) + '</div>' +
        '</div>' +

        '<div class="kpi-grid">' +
          kpiBoxes.map(function (k) {
            return '<div class="kpi-card" style="border-left-color:' + k.color + ';">' +
              '<div style="font-size:8.5pt;font-weight:700;color:#475569;">' + escHtml(k.label) + '</div>' +
              '<div style="font-size:13pt;font-weight:800;color:' + k.color + ';margin:1px 0;">' + escHtml(k.val) + '</div>' +
              '<div style="font-size:7.8pt;color:#64748b;">' + escHtml(k.sub) + '</div>' +
            '</div>';
          }).join('') +
        '</div>' +

        '<div class="card">' +
          '<div class="card-title">1. งานสำคัญ / ผลงานโดดเด่น และผลลัพธ์เชิงคุณภาพ</div>' +
          '<div style="font-size:9pt;line-height:1.32;">' + nl2brHtml(v.sec2_1 || '-') + '</div>' +
        '</div>' +

        '<div class="card">' +
          '<div class="card-title">2. สถิติผลการปฏิบัติงานสำคัญตามแบบฟอร์ม ชมส. 2570</div>' +
          '<table><thead><tr><th style="width:7%;">#</th><th style="width:24%;">แบบฟอร์ม</th><th style="width:19%;">ยอดรวม</th><th style="width:50%;">รายละเอียดสำคัญ</th></tr></thead><tbody>' + topSnapsHtml + '</tbody></table>' +
        '</div>' +

        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">' +
          '<div class="card">' +
            '<div class="card-title">3. ปัญหาอุปสรรค และข้อเสนอแนะ</div>' +
            '<div style="font-size:8.8pt;line-height:1.3;"><b>งบ/กำลังพล:</b> ' + escHtml(v.sec3_1_budget.slice(0, 190)) + '<br/><b>วิธีปฏิบัติ:</b> ' + escHtml(v.sec3_1_method.slice(0, 190)) + '</div>' +
          '</div>' +
          '<div class="card">' +
            '<div class="card-title">4. แผนขับเคลื่อนระยะต่อไป (Next Steps)</div>' +
            '<div style="font-size:8.8pt;line-height:1.3;">' + nl2brHtml(v.sec3_2_next.split('\n').slice(0, 5).join('\n')) + '</div>' +
          '</div>' +
        '</div>' +

        featuredPhotoStripHtml +

        '<div class="card" style="margin-top:auto;display:flex;align-items:center;justify-content:space-between;gap:10px;background:#f8fafc;">' +
          '<div style="font-size:8.8pt;line-height:1.32;">' +
            '<b>ผู้ประสานงาน:</b> ' + escHtml(v.c1Name) + ' (' + escHtml(v.c1Pos) + ') • โทร ' + escHtml(v.c1Phone) + ' • LINE: ' + escHtml(v.c1Line) + '<br/>' +
            '<b>ภาพถ่ายประกอบ (.JPEG):</b> รวม ' + fmtNum(v.totalQuarterPhotos) + ' ภาพ ใน ' + escHtml(v.quarterFolderName) + '<br/>' +
            '<div style="margin-top:2px;">' + photoSummaryBadges + '</div>' +
          '</div>' +
          (qrSrc
            ? '<div style="text-align:center;flex-shrink:0;padding:3px;background:#fff;border:1px solid #cbd5e1;border-radius:6px;"><img src="' + escHtml(qrSrc) + '" width="76" height="76" /><div style="font-size:7.5pt;font-weight:700;color:#0F1F4B;">สแกนดูภาพ 4 หมวด</div></div>'
            : '') +
        '</div>' +
      '</div></body></html>';

    const win = window.open('', '_blank');
    if (!win) {
      safeToast('เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กรุณาอนุญาต Pop-up เพื่อพิมพ์ One Page A4', 'warning');
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
  }

  // ==========================================================================
  // 9. คัดลอกร่างสรุปรายงานไตรมาสส่ง LINE
  // ==========================================================================
  function copyLineDraft() {
    saveQuarterlyDraftToStorage(true);
    saveCoordinatorProfile(false);
    const v = collectFormInputValues();
    const lines = [
      '📋 รายงานผลการขับเคลื่อนตามนโยบาย ตร. (ชมส. 2570)',
      '📅 ' + v.qDef.label,
      '🏛️ ' + v.unitTitle,
      '━━━━━━━━━━━━━━━━━━',
      '⭐ งานสำคัญ/ผลงานโดดเด่น:',
      v.sec2_1 || '-',
      '',
      '📊 ผลการดำเนินการเชิงปริมาณ:',
      v.sec2_4 || '-',
      '',
      '🚀 แผนดำเนินงานระยะต่อไป (Next Steps):',
      v.sec3_2_next || '-'
    ];
    if (v.photoUrl) {
      lines.push('');
      lines.push('🖼️ โฟลเดอร์ภาพถ่าย 4 หมวด (' + v.quarterFolderName + ' • รวม ' + fmtNum(v.totalQuarterPhotos) + ' ภาพ):');
      lines.push(v.photoUrl);
    }

    const txt = lines.join('\n');
    try {
      if (typeof copyTextToClipboard === 'function') {
        copyTextToClipboard(txt, 'คัดลอกร่างรายงานไตรมาสส่ง LINE เรียบร้อยแล้ว!');
        return;
      }
    } catch (e) {}
    const ta = document.createElement('textarea');
    ta.value = txt;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      safeToast('คัดลอกร่างรายงานไตรมาสส่ง LINE เรียบร้อยแล้ว!', 'success');
    } catch (e) {
      safeToast('ไม่สามารถคัดลอกข้อความอัตโนมัติได้', 'error');
    }
    ta.remove();
  }

  // ==========================================================================
  // 10. แทรกปุ่ม "รายงานไตรมาส (Word/A4)" ลงหน้า 6 อัตโนมัติ & Public API
  // ==========================================================================
  function injectQuarterlyReportButton() {
    if (getEl('execQuarterlyReportBtn')) return;
    const xlsxBtn = getEl('execExportXlsxBtn');
    const targetParent = xlsxBtn ? xlsxBtn.parentElement : null;
    if (!targetParent) return;

    const btn = document.createElement('button');
    btn.id = 'execQuarterlyReportBtn';
    btn.type = 'button';
    btn.onclick = openQuarterlyReportModal;
    btn.title = 'สร้างร่างแบบรายงานนโยบาย ตร. รายไตรมาส (ส่งออก Word .doc + One Page A4 + จัดการภาพ 4 หมวด 1 QR Code)';
    btn.className = 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold bg-indigo-500 hover:bg-indigo-400 text-white shadow-xs transition';
    btn.innerHTML = '<i data-lucide="file-text" class="w-3.5 h-3.5"></i><span>รายงานไตรมาส (Word/A4)</span>';

    targetParent.insertBefore(btn, xlsxBtn);
    if (window.EnterpriseUI && typeof window.EnterpriseUI.refreshIcons === 'function') {
      window.EnterpriseUI.refreshIcons();
    }
  }

  function initQuarterlyReportModule() {
    if (QR_STATE.initialized) return;
    QR_STATE.initialized = true;
    injectQuarterlyReportButton();

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        const modal = getEl('quarterlyReportModal');
        if (modal && !modal.classList.contains('hidden')) {
          closeQuarterlyReportModal();
        }
      }
    });
  }

  window.openQuarterlyReportModal = openQuarterlyReportModal;
  window.closeQuarterlyReportModal = closeQuarterlyReportModal;

  window.QuarterlyReport = {
    open: openQuarterlyReportModal,
    close: closeQuarterlyReportModal,
    switchSubTab: switchSubTab,
    onQuarterOrUnitChange: function () {
      clearTimeout(QR_STATE.autoSaveTimer);
      loadOrAutoFillCurrentSlot();
    },
    autoFillFromSystem: autoFillFromSystem,
    applyFetchedObstacles: applyFetchedObstacles,
    saveCoord: saveCoordinatorProfile,
    updateQrPreview: updateQrPreview,
    downloadQrPng: downloadQrCodePng,
    reloadPhotoFolder: function () {
      loadQuarterPhotoFolder(QR_STATE.quarterKey, true);
    },
    toggleManualCatCheck: function (chkId, isChecked) {
      setChk(chkId, isChecked);
    },
    setFeaturedPhoto: setFeaturedPhotoForCategory,
    toggleIncludeFeaturedPhotos: toggleIncludeFeaturedPhotos,
    triggerPhotoUpload: triggerPhotoUpload,
    onCategoryFileInput: onCategoryFileInput,
    deletePhoto: deletePhoto,
    openInboxPhotoPicker: openInboxPhotoPicker,
    closeInboxPhotoPicker: closeInboxPhotoPicker,
    setInboxPickerTargetCat: setInboxPickerTargetCat,
    onInboxPickerSearch: onInboxPickerSearch,
    copyInboxPhoto: copyInboxPhoto,
    copyLineDraft: copyLineDraft,
    openOnePageA4: openOnePageA4,
    exportWordDoc: exportWordDoc
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initQuarterlyReportModule);
  } else {
    initQuarterlyReportModule();
  }
})();
