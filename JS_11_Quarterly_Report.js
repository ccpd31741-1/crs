/**
 * ============================================================================
 * ระบบรวบรวมไฟล์และติดตามการรายงาน ชมส. ปีงบประมาณ พ.ศ. 2570
 * ไฟล์โมดูลเสริมที่ 16 (ไฟล์แยกอิสระ): JS_11_Quarterly_Report.js
 * หน้าที่:
 *   1. แทรกปุ่ม "สร้างรายงานไตรมาส (Word / A4)" ลงในหน้า 6 (นำเสนอผู้บริหาร) อัตโนมัติ
 *      โดยไม่ต้องแก้ไฟล์ JS_06_Executive_Board.js
 *   2. เปิดหน้าต่างสร้าง "แบบรายงานผลการขับเคลื่อนการปฏิบัติงานตามนโยบาย ตร. รายไตรมาส"
 *      ครบทั้ง 5 ส่วนตรงตามแบบฟอร์มต้นฉบับ (รอบ 3 เดือน / 6 เดือน / 9 เดือน / 12 เดือน)
 *   3. ดึงตัวเลขสถิติเชิงปริมาณ ร้อยละผลลัพธ์ สภาพปัญหา (ฟอร์ม 2, 3, 7), ปัญหาอุปสรรค
 *      (เอกสาร 5, 12.1-12.3, 13) และแผน Next Steps (ปฏิทิน 2097 + ข้อ 14-17, 19) มาประกอบร่างอัตโนมัติ
 *   4. จำข้อมูลผู้ประสานงาน (ส่วนที่ 4) และลิงก์โฟลเดอร์ภาพถ่ายไว้ใน localStorage ใช้ซ้ำได้ทุกไตรมาส
 *   5. รองรับการส่งออก 3 รูปแบบ:
 *      - ดาวน์โหลดไฟล์ Word (.doc) ฟอนต์ TH SarabunPSK / Sarabun ขนาด 16pt มาตรฐานราชการ + QR Code
 *      - พิมพ์ / บันทึก One Page Infographic (A4 แนวตั้ง) ตรงตามส่วนที่ 5.3 ของแบบฟอร์ม
 *      - คัดลอกสรุปส่ง LINE เพื่อส่งตรวจร่างได้ในคลิกเดียว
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
      focusForms: null // ทุกฟอร์มที่มีข้อมูล (รอบ 6 เดือน)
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

  // สถานะภายในของโมดูล
  const QR_STATE = {
    initialized: false,
    modalMounted: false,
    quarterKey: 'Q1',
    unitFilter: 'ALL',
    activeSubTab: 'SEC12', // 'SEC12' | 'SEC3' | 'SEC45'
    lastSnapshotBundle: null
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

  // ==========================================================================
  // 2. เครื่องมือรวบรวมข้อมูลจากระบบ 27 ฟอร์มมาสร้างร่างเนื้อหาอัตโนมัติ
  // ==========================================================================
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
      // สำหรับรอบ 3 เดือน (Q1) แสดงทุกฟอร์มที่มีข้อมูลจริงในระบบ (ไม่ตัดออกหากหน่วยส่งล่วงหน้าแล้ว)
      if (snap.hasData) {
        activeSnaps.push(snap);
      }
    });

    const getT = function (fk, colKey) {
      const s = snapsByKey[fk];
      return (s && s.colTotals) ? (Number(s.colTotals[colKey] || 0) || 0) : 0;
    };

    // รวมตัวชี้วัดหลักสำหรับสร้างข้อความร่างและหน้า One Page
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

    // อันดับปัญหาความต้องการ ปชช. สูงสุด 3 อันดับแรกจากฟอร์ม 2
    const f2Items = (safeState().form2FullItems && safeState().form2FullItems.length)
      ? safeState().form2FullItems
      : (typeof DEFAULT_FORM_2_ITEMS !== 'undefined' ? DEFAULT_FORM_2_ITEMS : []);
    const topProblems = f2Items
      .map(function (it) { return { title: it.short || it.title, val: getT('FORM_2', it.key) }; })
      .filter(function (x) { return x.val > 0; })
      .sort(function (a, b) { return b.val - a.val; })
      .slice(0, 3);

    // ดึงปัญหา/อุปสรรคที่บันทึกไว้ใน projectDetailsCache (ถ้ามี)
    const cachedObstacles = [];
    const st = safeState();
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

    // ดึงกำหนดส่งในไตรมาสถัดไปจาก STATE.formSchedules + STATE.milestones เพื่อสร้าง Next Steps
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

    const milestones = Array.isArray(st.milestones) && st.milestones.length
      ? st.milestones
      : (typeof DEFAULT_PROJECT_MILESTONES_2570 !== 'undefined' ? DEFAULT_PROJECT_MILESTONES_2570 : []);
    milestones.forEach(function (ms) {
      if (ms.startDate && ms.startDate >= qDef.nextStartISO && ms.startDate <= qDef.nextEndISO) {
        nextSteps.push({ sort: ms.startDate, text: ms.periodText + ' : ' + ms.docNo + ' ' + ms.title + ' (' + ms.unitText + ')' });
      }
    });
    nextSteps.sort(function (a, b) { return a.sort.localeCompare(b.sort); });

    // นับไฟล์และรูปภาพในคลัง
    const files = Array.isArray(st.files) ? st.files : [];
    const relevantFiles = files.filter(function (f) {
      if (f.status === 'ไม่เกี่ยวข้อง') return false;
      if (unitFilter !== 'ALL' && f.bureauName !== unitFilter) return false;
      return true;
    });
    const imageFilesCount = relevantFiles.filter(function (f) {
      return /^(JPG|JPEG|PNG)$/i.test(String(f.fileType || ''));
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

  /**
   * สร้างร่างข้อความอัตโนมัติครบทั้ง 5 ส่วนจากข้อมูลจริงในระบบ
   */
  function generateDraftTextFromBundle(b) {
    const m = b.metrics;
    const pct = function (a, total) { return total > 0 ? ((a / total) * 100).toFixed(1) : '0.0'; };

    // 1) เลือกนโยบายที่เกี่ยวข้องอัตโนมัติ
    const policies = {
      govBorder: (m.doc185Times > 0 || m.doc185People > 0 || b.qDef.key === 'Q2' || b.qDef.key === 'Q4'),
      p1: false,
      p2: (m.probTot > 0 || m.f4Tot > 0 || m.f7Tot > 0),
      p3: (m.tambonSt > 0 || m.wgSt > 0 || m.doc7Tot > 0 || m.doc8Acts > 0),
      p4: true, // นโยบายหลักของงาน ชมส. 100%
      p5: (m.f11Traffic > 0),
      p6: false,
      p7: (m.f5Tot > 0),
      p8: (m.ktcReq > 0 || m.ktcRec > 0 || m.doc121MouDone > 0),
      p9: false
    };

    // 2.1 งานสำคัญ/ผลงานที่โดดเด่น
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

    // 2.2 สถานการณ์ / สภาพปัญหา / ความเป็นมา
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

    // 2.3 สาระสำคัญ / มาตรการในการดำเนินการ
    const measures = [
      '1. มาตรการด้านโครงสร้างและกำลังพล: แต่งตั้งเจ้าหน้าที่ตำรวจประจำตำบล แบ่งพื้นที่รับผิดชอบ จัดตั้งคณะทำงานขับเคลื่อนงานตำรวจชุมชนประจำสถานี และกำหนดวิชา ชมส. ในหลักสูตรฝึกอบรมตำรวจ',
      '2. มาตรการขยายเครือข่ายภาคประชาชน: รับสมัคร คัดเลือก และฝึกอบรมตำรวจเกษียณจิตอาสา ภาคีเครือข่ายภาคประชาชน (บันทึกข้อมูลลงระบบ CRIMES) อาสาสมัครตำรวจบ้าน (อสตบ.) และเครือข่าย รปภ. "หูตา"',
      '3. มาตรการปฏิบัติการเชิงรุกในชุมชน: ใช้เครื่องมือ Community X-Ray และกระบวนการ COP 7 ขั้นตอน ออกตรวจเยี่ยมชุมชน รับฟังแก้ไขปัญหา 12 ด้าน/4 ด้านเร่งด่วน ขึ้นทะเบียนเฝ้าระวังบุคคลคลุ้มคลั่ง จัดกิจกรรม D.A.R.E., CPTED, หน่วยแพทย์เคลื่อนที่ รพ.ตร. และขยายพื้นที่สื่อประชาสัมพันธ์',
      '4. มาตรการบูรณาการทรัพยากรและความมั่นคงชายแดน: ประสานจัดทำ MOU ขอรับการสนับสนุนตามระเบียบ ก.ต.ช. จาก อปท./เอกชน/ชุมชน และดำเนินโครงการตำบลตามแนวชายแดน 56 ตำบลเป้าหมาย (ภ.2–9)'
    ].join('\n');

    // 2.4 ผลการดำเนินการ (เชิงปริมาณ + เชิงคุณภาพ)
    const resultLines = [];
    if (b.activeSnaps.length === 0) {
      resultLines.push('(ยังไม่มีตัวเลขบันทึกในระบบสำหรับรอบ/หน่วยที่เลือก — สามารถกรอกตัวเลขในหน้า 5 แล้วกดปุ่ม "ดึงข้อมูลสดจาก 27 ฟอร์ม" ด้านบนได้ทันที)');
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

    // 2.5 ผลลัพธ์ที่ได้ / รางวัล / บทวิเคราะห์
    const outcomes = [];
    if (m.probTot > 0) outcomes.push('• อัตราการแก้ไขปัญหาความต้องการของประชาชนสำเร็จ ร้อยละ ' + pct(m.probRes, m.probTot) + ' (' + fmtNum(m.probRes) + '/' + fmtNum(m.probTot) + ' เรื่อง)');
    if (m.tambonSt > 0) outcomes.push('• ความคืบหน้าการออกคำสั่งแต่งตั้งตำรวจประจำตำบล ร้อยละ ' + pct(m.tambonDone, m.tambonSt) + ' (' + fmtNum(m.tambonDone) + '/' + fmtNum(m.tambonSt) + ' สถานี)');
    if (m.wgSt > 0) outcomes.push('• ความคืบหน้าการจัดตั้งคณะทำงานขับเคลื่อนงานตำรวจชุมชนประจำสถานี ร้อยละ ' + pct(m.wgDone, m.wgSt) + ' (' + fmtNum(m.wgDone) + '/' + fmtNum(m.wgSt) + ' สถานี)');
    if (m.f11New > 0) outcomes.push('• กำลังพลตำรวจเกษียณจิตอาสาเพิ่มขึ้น ' + (m.f11Inc >= 0 ? '+' : '') + fmtNum(m.f11Inc) + ' คน (จากเดิม ' + fmtNum(m.f11Prev) + ' คน เป็น ' + fmtNum(m.f11New) + ' คน)');
    if (m.doc7Tot > 0) outcomes.push('• อัตราการบันทึกผลตรวจเยี่ยมชุมชน/หมู่บ้าน ร้อยละ ' + pct(m.doc7Rep, m.doc7Tot) + ' (' + fmtNum(m.doc7Rep) + '/' + fmtNum(m.doc7Tot) + ' สถานี)');
    if (m.doc92St > 0) outcomes.push('• การบันทึกข้อมูลภาคีเครือข่ายภาคประชาชนลงระบบ CRIMES ร้อยละ ' + pct(m.doc92Crimes, m.doc92St));
    if (m.ktcReq > 0) outcomes.push('• อัตราการได้รับการสนับสนุนงบประมาณตามระเบียบ ก.ต.ช. ร้อยละ ' + pct(m.ktcRec, m.ktcReq) + ' (' + fmtBahtLocal(m.ktcRec) + ' บาท)');
    if (outcomes.length === 0) outcomes.push('• อยู่ระหว่างรวบรวมผลการปฏิบัติในห้วงไตรมาส เพื่อใช้ประกอบการตรวจประเมินคัดเลือกสถานีตำรวจและชุมชนต้นแบบดีเด่นระดับ บช./ตร.');

    // 2.6 ข้อมูลอ้างอิง
    const refs = [
      '• หนังสือ ผอ. ด่วนที่สุด ที่ 0007.24/2097 เรื่อง แนวทางการขับเคลื่อนงานชุมชนสัมพันธ์และการมีส่วนร่วมของประชาชน ประจำปีงบประมาณ พ.ศ. 2570',
      '• ระบบฐานข้อมูลติดตามและรวบรวมไฟล์รายงาน ชมส. 2570 (มีไฟล์เอกสารต้นฉบับจัดเก็บใน Google Drive แล้วจำนวน ' + fmtNum(b.totalFilesCount) + ' ไฟล์, ภาพถ่าย ' + fmtNum(b.imageFilesCount) + ' ภาพ)'
    ];
    if (b.spreadsheetUrl) refs.push('• ลิงก์ฐานข้อมูล Google Sheets: ' + b.spreadsheetUrl);

    // 3.1 ปัญหาอุปสรรค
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

    // 3.2 Next Steps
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
  // 3. สร้างและเปิดหน้าต่าง Modal สร้างรายงานไตรมาส (แยก 3 แท็บย่อย อ่านง่าย ไม่ล้นจอ)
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
              <button type="button" onclick="QuarterlyReport.autoFillFromSystem(true)"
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
              <div class="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                <h4 class="text-sm font-extrabold text-navy-900">ส่วนที่ 3 : ปัญหา อุปสรรค และแนวทางการขับเคลื่อนระยะต่อไป</h4>

                <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <label class="inline-flex items-center gap-2 font-bold text-navy-900 cursor-pointer">
                    <input id="qrChkBudgetObs" type="checkbox" checked class="w-4 h-4 rounded border-slate-300 text-navy-700" />
                    <span>3.1 ด้านงบประมาณ / กำลังพล / อุปกรณ์</span>
                  </label>
                  <textarea id="qrSec3_1_budget" rows="3" placeholder="ระบุปัญหาอุปสรรคด้านงบประมาณ/กำลังพล/อุปกรณ์..."
                    class="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 outline-none focus:ring-2 focus:ring-navy-600"></textarea>
                  <label for="qrSec3_1_budget_fix" class="block text-[11px] font-bold text-emerald-800">แนวทางแก้ไขและข้อเสนอแนะต่อ ตร.:</label>
                  <textarea id="qrSec3_1_budget_fix" rows="2"
                    class="w-full p-2.5 rounded-xl border border-emerald-200 bg-white text-slate-800 outline-none focus:ring-2 focus:ring-emerald-500"></textarea>
                </div>

                <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <label class="inline-flex items-center gap-2 font-bold text-navy-900 cursor-pointer">
                    <input id="qrChkMethodObs" type="checkbox" checked class="w-4 h-4 rounded border-slate-300 text-navy-700" />
                    <span>3.1 ด้านวิธีการ / มาตรการ / แนวทางปฏิบัติ / ข้อกฎหมาย / การประสานงาน</span>
                  </label>
                  <textarea id="qrSec3_1_method" rows="3" placeholder="ระบุปัญหาอุปสรรคด้านวิธีการ/ข้อกฎหมาย/การประสานงาน..."
                    class="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 outline-none focus:ring-2 focus:ring-navy-600"></textarea>
                  <label for="qrSec3_1_method_fix" class="block text-[11px] font-bold text-emerald-800">แนวทางแก้ไขและข้อเสนอแนะต่อ ตร.:</label>
                  <textarea id="qrSec3_1_method_fix" rows="2"
                    class="w-full p-2.5 rounded-xl border border-emerald-200 bg-white text-slate-800 outline-none focus:ring-2 focus:ring-emerald-500"></textarea>
                </div>

                <div>
                  <label for="qrSec3_2_next" class="block text-[11px] font-bold text-navy-900 mb-1">3.2 การดำเนินงานในระยะต่อไป (Next Steps — ดึงอัตโนมัติจากปฏิทินหนังสือ ผอ. 2097)</label>
                  <textarea id="qrSec3_2_next" rows="5"
                    class="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 outline-none focus:ring-2 focus:ring-navy-600"></textarea>
                </div>
              </div>
            </div>

            <!-- แท็บ 3: ส่วนที่ 4 และ ส่วนที่ 5 -->
            <div id="qrPane-SEC45" class="hidden space-y-4">
              <div class="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <h4 class="text-sm font-extrabold text-navy-900">ส่วนที่ 4 : ข้อมูลผู้ประสานงาน (บันทึกจำไว้ในเครื่องใช้ซ้ำได้ทุกไตรมาส)</h4>
                  <button type="button" onclick="QuarterlyReport.saveCoordinatorProfile(true)"
                    class="px-3 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-[11px] transition">
                    💾 บันทึกชื่อผู้ประสานงานไว้ใช้ซ้ำ
                  </button>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <p class="font-extrabold text-navy-900">4.1 ผู้ประสานงาน (ระดับศูนย์ ตร./บช.)</p>
                    <input id="qrCoord1Name" type="text" placeholder="ยศ / ชื่อ / สกุล"
                      class="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white" />
                    <input id="qrCoord1Pos" type="text" placeholder="ตำแหน่ง"
                      class="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white" />
                    <div class="grid grid-cols-2 gap-2">
                      <input id="qrCoord1Phone" type="text" placeholder="หมายเลขโทรศัพท์"
                        class="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white" />
                      <input id="qrCoord1Line" type="text" placeholder="LINE ID"
                        class="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white" />
                    </div>
                  </div>

                  <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <p class="font-extrabold text-navy-900">4.2 ผู้รับผิดชอบโครงการ กิจกรรม/งานสำคัญ (คนที่ 1)</p>
                    <input id="qrCoord2Name" type="text" placeholder="ยศ / ชื่อ / สกุล"
                      class="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white" />
                    <input id="qrCoord2Pos" type="text" placeholder="ตำแหน่ง"
                      class="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white" />
                    <div class="grid grid-cols-2 gap-2">
                      <input id="qrCoord2Phone" type="text" placeholder="หมายเลขโทรศัพท์"
                        class="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white" />
                      <input id="qrCoord2Line" type="text" placeholder="LINE ID"
                        class="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white" />
                    </div>
                  </div>
                </div>
              </div>

              <div class="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                <h4 class="text-sm font-extrabold text-navy-900">ส่วนที่ 5 : เอกสารประกอบการรายงาน &amp; QR Code ภาพถ่าย (.JPEG)</h4>
                <div class="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                  <div class="md:col-span-8 space-y-2.5">
                    <div>
                      <label for="qrPhotoFolderUrl" class="block text-[11px] font-bold text-slate-700 mb-1">
                        5.4 ลิงก์โฟลเดอร์ภาพถ่าย Google Drive (ระบบสร้าง QR Code แนบลง Word และ One Page ให้อัตโนมัติ)
                      </label>
                      <input id="qrPhotoFolderUrl" type="url" oninput="QuarterlyReport.updateQrPreview()"
                        placeholder="https://drive.google.com/drive/folders/..."
                        class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-medium text-navy-900 outline-none focus:ring-2 focus:ring-navy-600" />
                    </div>

                    <div class="p-3 rounded-xl bg-amber-50/60 border border-amber-200 space-y-1.5">
                      <p class="font-bold text-amber-950">เช็กลิสต์เตรียมรูปภาพต้นฉบับ (.JPEG) ตามแบบฟอร์ม:</p>
                      <label class="flex items-center gap-2 cursor-pointer"><input id="qrImgChk1" type="checkbox" class="rounded border-amber-400 text-emerald-600" /><span>5.2.1 ผบ.ตร. (จำนวน 5 ภาพ — ถ้ามี)</span></label>
                      <label class="flex items-center gap-2 cursor-pointer"><input id="qrImgChk2" type="checkbox" class="rounded border-amber-400 text-emerald-600" /><span>5.2.2 ระดับ ตร. หรือที่ได้รับมอบหมาย (จำนวน 5 ภาพ — ถ้ามี)</span></label>
                      <label class="flex items-center gap-2 cursor-pointer"><input id="qrImgChk3" type="checkbox" class="rounded border-amber-400 text-emerald-600" /><span>5.2.3 ผู้ปฏิบัติงานหรือผู้เข้ารับการฝึกอบรม (จำนวน 5 ภาพ — ถ้ามี)</span></label>
                      <label class="flex items-center gap-2 cursor-pointer"><input id="qrImgChk4" type="checkbox" class="rounded border-amber-400 text-emerald-600" /><span>5.2.4 กิจกรรมผลงาน (จำนวน 5 ภาพ — ถ้ามี)</span></label>
                    </div>
                  </div>

                  <div class="md:col-span-4 bg-slate-50 rounded-xl border border-slate-200 p-3 text-center space-y-1.5">
                    <p class="text-[11px] font-bold text-navy-900">ตัวอย่าง QR Code แนบภาพถ่าย</p>
                    <div id="qrCodePreviewBox" class="w-32 h-32 mx-auto rounded-lg bg-white border border-slate-200 flex items-center justify-center overflow-hidden p-1.5 text-[10px] text-slate-400">
                      วางลิงก์ Drive ด้านซ้าย
                    </div>
                    <p class="text-[10px] text-slate-500">จะถูกฝังในส่วนที่ 5.4 ของไฟล์ Word และมุมขวาล่างของ One Page A4</p>
                  </div>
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
  }

  function populateQuarterlyUnitSelect() {
    const sel = getEl('qrUnitSelect');
    if (!sel) return;
    const st = safeState();
    const bureaus = (Array.isArray(st.bureaus) && st.bureaus.length)
      ? st.bureaus
      : ['บช.น.', 'ภ.1', 'ภ.2', 'ภ.3', 'ภ.4', 'ภ.5', 'ภ.6', 'ภ.7', 'ภ.8', 'ภ.9'];
    const specials = ['รพ.ตร.', 'บช.ศ.', 'รร.นรต.', 'วพ.ตร.'];

    sel.innerHTML =
      '<option value="ALL">ภาพรวมทั้ง ตร. (ทุกหน่วย)</option>' +
      '<optgroup label="10 กองบัญชาการหลัก">' +
        bureaus.map(function (b) { return '<option value="' + escHtml(b) + '">' + escHtml(b) + '</option>'; }).join('') +
      '</optgroup>' +
      '<optgroup label="หน่วยพิเศษ">' +
        specials.map(function (u) { return '<option value="' + escHtml(u) + '">' + escHtml(u) + '</option>'; }).join('') +
      '</optgroup>';

    sel.value = Array.from(sel.options).some(function (o) { return o.value === QR_STATE.unitFilter; })
      ? QR_STATE.unitFilter
      : 'ALL';
  }

  function loadSavedCoordinatorProfile() {
    const saved = safeReadStorage(STORAGE_KEY_COORD, {});
    setVal('qrCoord1Name', saved.c1Name || '');
    setVal('qrCoord1Pos', saved.c1Pos || '');
    setVal('qrCoord1Phone', saved.c1Phone || '');
    setVal('qrCoord1Line', saved.c1Line || '');
    setVal('qrCoord2Name', saved.c2Name || '');
    setVal('qrCoord2Pos', saved.c2Pos || '');
    setVal('qrCoord2Phone', saved.c2Phone || '');
    setVal('qrCoord2Line', saved.c2Line || '');
    if (saved.photoUrl) setVal('qrPhotoFolderUrl', saved.photoUrl);
    updateQrPreview();
  }

  function saveCoordinatorProfile(showMsg) {
    const obj = {
      c1Name: getVal('qrCoord1Name', '').trim(),
      c1Pos: getVal('qrCoord1Pos', '').trim(),
      c1Phone: getVal('qrCoord1Phone', '').trim(),
      c1Line: getVal('qrCoord1Line', '').trim(),
      c2Name: getVal('qrCoord2Name', '').trim(),
      c2Pos: getVal('qrCoord2Pos', '').trim(),
      c2Phone: getVal('qrCoord2Phone', '').trim(),
      c2Line: getVal('qrCoord2Line', '').trim(),
      photoUrl: getVal('qrPhotoFolderUrl', '').trim()
    };
    safeWriteStorage(STORAGE_KEY_COORD, obj);
    if (showMsg) safeToast('บันทึกข้อมูลผู้ประสานงานและลิงก์ภาพถ่ายไว้ใช้ซ้ำเรียบร้อยแล้ว', 'success');
  }

  function getQrImageUrl(urlStr) {
    const clean = String(urlStr || '').trim();
    if (!/^https?:\/\//i.test(clean)) return '';
    return 'https://api.qrserver.com/v1/create-qr-code/?size=160x160&margin=6&data=' + encodeURIComponent(clean);
  }

  function updateQrPreview() {
    const box = getEl('qrCodePreviewBox');
    if (!box) return;
    const url = getVal('qrPhotoFolderUrl', '').trim();
    const imgSrc = getQrImageUrl(url);
    if (!imgSrc) {
      box.innerHTML = '<span class="text-[10px] text-slate-400">วางลิงก์ Drive ด้านซ้ายเพื่อสร้าง QR Code</span>';
      return;
    }
    box.innerHTML = `<img src="${escHtml(imgSrc)}" alt="QR Code ภาพถ่าย" class="w-full h-full object-contain" onerror="this.parentElement.innerHTML='<span class=text-[10px]>ไม่สามารถโหลดภาพ QR</span>'" />`;
  }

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
  }

  function autoFillFromSystem(notifyToast) {
    QR_STATE.quarterKey = getVal('qrQuarterSelect', QR_STATE.quarterKey || 'Q1');
    QR_STATE.unitFilter = getVal('qrUnitSelect', QR_STATE.unitFilter || 'ALL');

    const bundle = collectSystemBundle(QR_STATE.quarterKey, QR_STATE.unitFilter);
    QR_STATE.lastSnapshotBundle = bundle;

    const draft = generateDraftTextFromBundle(bundle);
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

    setVal('qrSec3_1_budget', draft.sec3_1_budget);
    setVal('qrSec3_1_budget_fix', draft.sec3_1_budget_fix);
    setVal('qrSec3_1_method', draft.sec3_1_method);
    setVal('qrSec3_1_method_fix', draft.sec3_1_method_fix);
    setVal('qrSec3_2_next', draft.sec3_2_next);

    // ถ้ายังไม่ได้กรอกลิงก์ภาพถ่าย ให้ดึงลิงก์ Google Sheets มาตั้งต้นไว้ก่อน (แก้เป็นโฟลเดอร์ภาพได้)
    if (!getVal('qrPhotoFolderUrl', '').trim() && bundle.spreadsheetUrl) {
      setVal('qrPhotoFolderUrl', bundle.spreadsheetUrl);
      updateQrPreview();
    }

    const chip = getEl('qrDataSummaryChip');
    if (chip) {
      chip.textContent = 'ดึงข้อมูลสดแล้ว ' + bundle.activeSnaps.length + ' ฟอร์ม (' + bundle.unitDisplayName + ')';
    }

    if (notifyToast) {
      safeToast('ดึงข้อมูลสดจากฐานข้อมูล (' + bundle.activeSnaps.length + ' ฟอร์มที่มีข้อมูล) มาเติมร่างรายงานแล้ว', 'success');
    }
  }

  function openQuarterlyReportModal() {
    ensureQuarterlyModalMounted();
    QR_STATE.quarterKey = detectDefaultQuarterKey();
    QR_STATE.unitFilter = (typeof EXEC_STATE !== 'undefined' && EXEC_STATE.unit) ? EXEC_STATE.unit : 'ALL';

    populateQuarterlyUnitSelect();
    setVal('qrQuarterSelect', QR_STATE.quarterKey);
    loadSavedCoordinatorProfile();
    autoFillFromSystem(false);
    switchSubTab('SEC12');

    const modal = getEl('quarterlyReportModal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
  }

  function closeQuarterlyReportModal() {
    saveCoordinatorProfile(false);
    const modal = getEl('quarterlyReportModal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  }

  // อ่านข้อมูลทั้งหมดจากฟอร์มใน Modal เพื่อนำไปส่งออก
  function collectFormInputValues() {
    const qDef = QUARTER_DEFS[getVal('qrQuarterSelect', 'Q1')] || QUARTER_DEFS.Q1;
    const bundle = QR_STATE.lastSnapshotBundle || collectSystemBundle(qDef.key, getVal('qrUnitSelect', 'ALL'));
    const policiesChecked = { govBorder: getChk('qrPol_govBorder') };
    POLICIES_9.forEach(function (p) { policiesChecked[p.id] = getChk('qrPol_' + p.id); });

    return {
      qDef: qDef,
      bundle: bundle,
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
      photoUrl: getVal('qrPhotoFolderUrl', '').trim(),
      imgChecks: [getChk('qrImgChk1'), getChk('qrImgChk2'), getChk('qrImgChk3'), getChk('qrImgChk4')]
    };
  }

  // ==========================================================================
  // 4. ส่งออกไฟล์ Word (.doc) ตรงตามแบบฟอร์ม PDF ครบทั้ง 5 ส่วน + ตารางสถิติ + QR Code
  // ==========================================================================
  function exportWordDoc() {
    saveCoordinatorProfile(false);
    const f = collectFormInputValues();
    const box = function (checked) { return checked ? '&#9745;' : '&#9744;'; };
    const anyPolicy9 = POLICIES_9.some(function (p) { return f.policies[p.id]; });
    const qrImg = getQrImageUrl(f.photoUrl);

    // ตารางสรุปตัวเลขเชิงปริมาณจากฟอร์มที่มีข้อมูล
    const statsRowsHtml = f.bundle.activeSnaps.length > 0
      ? f.bundle.activeSnaps.map(function (s, idx) {
          const uStr = s.schema.unit || 'รายการ';
          const vDisp = (uStr === 'บาท') ? fmtBahtLocal(s.totalPrimary) : fmtNum(s.totalPrimary);
          return `
            <tr>
              <td style="text-align:center;">${idx + 1}</td>
              <td><b>${escHtml(s.schema.short)}</b></td>
              <td style="text-align:right;font-weight:bold;">${escHtml(vDisp)} ${escHtml(uStr)}</td>
              <td>${escHtml(s.detailLine)}</td>
              <td style="text-align:center;">${s.doneCount}/${s.totalTargets}</td>
            </tr>`;
        }).join('')
      : '<tr><td colspan="5" style="text-align:center;color:#64748b;">(ยังไม่มีตัวเลขบันทึกในรอบที่เลือก)</td></tr>';

    const policiesWordHtml = POLICIES_9.map(function (p) {
      return `<div style="margin-left:24pt;">${box(f.policies[p.id])} ${escHtml(p.label)}</div>`;
    }).join('');

    const docHtml = `
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>แบบรายงานผลการขับเคลื่อนการปฏิบัติงานตามนโยบาย ตร. ${escHtml(f.qDef.label)}</title>
  <style>
    @page { size: A4 portrait; margin: 2cm 2cm 2cm 2.5cm; }
    body { font-family: 'TH SarabunPSK', 'Sarabun', sans-serif; font-size: 16pt; line-height: 1.35; color: #000000; }
    h1 { font-size: 18pt; font-weight: bold; text-align: center; margin: 0 0 4pt 0; }
    .sub-center { font-size: 16pt; font-weight: bold; text-align: center; margin: 0 0 10pt 0; }
    .sec-head { font-size: 16pt; font-weight: bold; background: #EEF3FF; border-left: 4pt solid #0F1F4B; padding: 4pt 8pt; margin: 12pt 0 6pt 0; }
    .item-head { font-weight: bold; margin: 8pt 0 2pt 0; }
    .item-body { margin: 0 0 6pt 16pt; text-align: justify; }
    table.stat-tbl { width: 100%; border-collapse: collapse; margin: 8pt 0 10pt 0; font-size: 14pt; }
    table.stat-tbl th { background: #0F1F4B; color: #ffffff; border: 1pt solid #334155; padding: 4pt 6pt; text-align: center; }
    table.stat-tbl td { border: 1pt solid #94a3b8; padding: 4pt 6pt; vertical-align: top; }
    .qr-box { border: 1pt solid #94a3b8; padding: 8pt; width: 180pt; text-align: center; margin-top: 8pt; }
  </style>
</head>
<body>
  <h1>แบบรายงานผลการขับเคลื่อนการปฏิบัติงานตามนโยบาย ตร. ประจำปีงบประมาณ พ.ศ. 2570</h1>
  <div class="sub-center">${escHtml(f.qDef.label)}</div>
  <div style="margin-bottom:8pt;"><b>ศูนย์/หน่วย :</b> ${escHtml(f.unitTitle)}</div>

  <div class="sec-head">ส่วนที่ 1 : ข้อมูลหน่วยและบทบาทหน้าที่ในการขับเคลื่อน</div>
  <div>${box(f.policies.govBorder)} นโยบายรัฐบาลและนโยบายที่นายกรัฐมนตรีมอบในโครงการสัมมนาผู้นำหน่วย เมื่อวันที่ 25 พ.ย. 69 (ความมั่นคงชายแดนและปัญหาข้ามพรมแดน)</div>
  <div style="margin-top:4pt;">${box(anyPolicy9)} <b>9 นโยบาย ผบ.ตร.</b></div>
  ${policiesWordHtml}
  <div style="margin-top:6pt;"><b>ผลการปฏิบัติของศูนย์/หน่วย :</b> ${escHtml(f.unitTitle)}</div>
  ${f.otherResultTitle ? `<div><b>ผลการปฏิบัติด้านอื่น ๆ (ถ้ามี) เรื่อง :</b> ${escHtml(f.otherResultTitle)}</div>` : ''}

  <div class="sec-head">ส่วนที่ 2 : สาระสำคัญและรายละเอียดของการปฏิบัติงาน</div>
  <div class="item-head">1. งานสำคัญ/ผลงานที่โดดเด่น ตามนโยบาย ตร. :</div>
  <div class="item-body">${nl2brHtml(f.sec2_1 || '-')}</div>

  <div class="item-head">2. สถานการณ์/สภาพปัญหา/ความเป็นมา :</div>
  <div class="item-body">${nl2brHtml(f.sec2_2 || '-')}</div>

  <div class="item-head">3. สาระสำคัญ/มาตรการในการดำเนินการ (อธิบายพอสังเขป) :</div>
  <div class="item-body">${nl2brHtml(f.sec2_3 || '-')}</div>

  <div class="item-head">4. ผลการดำเนินการ : (เชิงคุณภาพ เชิงสถิติ/ปริมาณ พร้อมคำบรรยายประกอบ)</div>
  <div class="item-body">${nl2brHtml(f.sec2_4 || '-')}</div>

  <table class="stat-tbl">
    <thead>
      <tr>
        <th style="width:7%;">ลำดับ</th>
        <th style="width:26%;">แบบฟอร์ม / เอกสาร</th>
        <th style="width:18%;">ยอดตัวชี้วัดหลัก</th>
        <th style="width:39%;">รายละเอียดผลการปฏิบัติ</th>
        <th style="width:10%;">หน่วยส่ง</th>
      </tr>
    </thead>
    <tbody>${statsRowsHtml}</tbody>
  </table>

  <div class="item-head">5. ผลลัพธ์ที่ได้/รางวัลที่ ตร. ได้รับมอบ (ถ้ามี) บทวิเคราะห์และการดำเนินการในระยะต่อไป :</div>
  <div class="item-body">${nl2brHtml(f.sec2_5 || '-')}</div>

  <div class="item-head">6. ข้อมูลอื่น ๆ ที่ใช้อ้างอิงในรายละเอียดของผลการปฏิบัติงาน (ถ้ามี) :</div>
  <div class="item-body">${nl2brHtml(f.sec2_6 || '-')}</div>

  <div class="sec-head">ส่วนที่ 3 : ปัญหา อุปสรรค และแนวทางการขับเคลื่อนระยะต่อไป</div>
  <div class="item-head">3.1 ปัญหา อุปสรรคที่พบในการปฏิบัติงาน/แนวทางแก้ไขและข้อเสนอแนะต่อ ตร.</div>
  <div style="margin-left:12pt;"><b>${box(f.chkBudgetObs)} ด้านงบประมาณ/กำลังพล/อุปกรณ์ :</b></div>
  <div class="item-body">${nl2brHtml(f.sec3_1_budget || '-')}</div>
  <div class="item-body"><b>แนวทางแก้ไขและข้อเสนอแนะต่อ ตร. :</b> ${nl2brHtml(f.sec3_1_budget_fix || '-')}</div>

  <div style="margin-left:12pt;margin-top:6pt;"><b>${box(f.chkMethodObs)} ด้านวิธีการ/มาตรการ/แนวทางปฏิบัติ/ข้อกฎหมาย/การประสานงาน :</b></div>
  <div class="item-body">${nl2brHtml(f.sec3_1_method || '-')}</div>
  <div class="item-body"><b>แนวทางแก้ไขและข้อเสนอแนะต่อ ตร. :</b> ${nl2brHtml(f.sec3_1_method_fix || '-')}</div>

  <div class="item-head">3.2 การดำเนินงานในระยะต่อไป (Next Steps) :</div>
  <div class="item-body">${nl2brHtml(f.sec3_2_next || '-')}</div>

  <div class="sec-head">ส่วนที่ 4 : ข้อมูลผู้ประสานงาน</div>
  <div class="item-head">4.1 ผู้ประสานงาน (ระดับศูนย์ ตร./บช.) :</div>
  <div class="item-body">
    ยศ/ชื่อ/สกุล : ${escHtml(f.c1Name)} &nbsp;&nbsp; ตำแหน่ง : ${escHtml(f.c1Pos)}<br/>
    โทร : ${escHtml(f.c1Phone)} &nbsp;&nbsp; LINE ID : ${escHtml(f.c1Line)}
  </div>
  <div class="item-head">4.2 ผู้รับผิดชอบโครงการ กิจกรรม/งานสำคัญ (คนที่ 1) :</div>
  <div class="item-body">
    ยศ/ชื่อ/สกุล : ${escHtml(f.c2Name)} &nbsp;&nbsp; ตำแหน่ง : ${escHtml(f.c2Pos)}<br/>
    โทร : ${escHtml(f.c2Phone)} &nbsp;&nbsp; LINE ID : ${escHtml(f.c2Line)}
  </div>

  <div class="sec-head">ส่วนที่ 5 : เอกสารประกอบการรายงาน</div>
  <div class="item-body">
    5.1 เอกสารรายงานในรูปแบบไฟล์ Word (ฉบับนี้)<br/>
    5.2 รูปภาพการเข้าร่วมโครงการ (ไฟล์ต้นฉบับ .JPEG)<br/>
    &nbsp;&nbsp;&nbsp;${box(f.imgChecks[0])} 5.2.1 ผบ.ตร. (จำนวน 5 ภาพ) (ถ้ามี)<br/>
    &nbsp;&nbsp;&nbsp;${box(f.imgChecks[1])} 5.2.2 ระดับ ตร. หรือที่ได้รับมอบหมาย (จำนวน 5 ภาพ) (ถ้ามี)<br/>
    &nbsp;&nbsp;&nbsp;${box(f.imgChecks[2])} 5.2.3 ผู้ปฏิบัติงานหรือผู้เข้ารับการฝึกอบรม (จำนวน 5 ภาพ) (ถ้ามี)<br/>
    &nbsp;&nbsp;&nbsp;${box(f.imgChecks[3])} 5.2.4 กิจกรรมผลงาน (จำนวน 5 ภาพ) (ถ้ามี)<br/>
    5.3 สรุปผลการปฏิบัติงานในรูปแบบ Infographic / One Page ขนาด A4 แนวตั้ง<br/>
    5.4 QR Code สำหรับแนบภาพถ่าย
    ${qrImg ? `
      <div class="qr-box">
        <img src="${escHtml(qrImg)}" width="130" height="130" alt="QR Code ภาพถ่าย" /><br/>
        <div style="font-size:11pt;word-break:break-all;margin-top:4pt;">${escHtml(f.photoUrl)}</div>
      </div>` : (f.photoUrl ? `<div style="margin-top:4pt;">ลิงก์ภาพถ่าย: ${escHtml(f.photoUrl)}</div>` : '')}
  </div>
</body>
</html>`;

    try {
      const blob = new Blob(['\uFEFF' + docHtml], { type: 'application/msword;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const unitSlug = (f.bundle.unitFilter === 'ALL' ? 'ทั้งตร' : f.bundle.unitFilter).replace(/[\\/:*?"<>|.\s]+/g, '');
      const todayISO = (typeof getTodayISOJS === 'function') ? getTodayISOJS() : new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = 'แบบรายงานนโยบายตร_ชมส2570_' + f.qDef.key + '_' + unitSlug + '_' + todayISO + '.doc';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      safeToast('ดาวน์โหลดไฟล์ Word (.doc) ครบทั้ง 5 ส่วนเรียบร้อยแล้ว!', 'success');
    } catch (err) {
      safeToast('สร้างไฟล์ Word ไม่สำเร็จ: ' + err.message, 'error');
    }
  }

  // ==========================================================================
  // 5. พิมพ์ / บันทึก One Page Infographic (ขนาด A4 แนวตั้ง — ตรงส่วนที่ 5.3)
  // ==========================================================================
  function openOnePageA4() {
    saveCoordinatorProfile(false);
    const f = collectFormInputValues();
    const m = f.bundle.metrics;
    const pct = function (a, total) { return total > 0 ? Math.min(100, Math.round((a / total) * 1000) / 10) : 0; };
    const qrImg = getQrImageUrl(f.photoUrl);

    const kpiCards = [
      { title: 'กำลังพลจิตอาสา & ภาคีฯ', val: fmtNum(Math.max(m.f11New, m.doc42Sel) + m.doc92Net), unit: 'คน', color: '#0F1F4B' },
      { title: 'แก้ไขปัญหา ปชช. (2+3)', val: fmtNum(m.probRes) + ' / ' + fmtNum(m.probTot), unit: 'เรื่อง (' + pct(m.probRes, m.probTot) + '%)', color: '#059669' },
      { title: 'ขึ้นทะเบียนคลุ้มคลั่ง (4/7)', val: fmtNum(Math.max(m.f7Tot, m.f4Tot)), unit: 'คน (ไม่รักษา ' + fmtNum(m.f7Untreated) + ')', color: '#E11D48' },
      { title: 'พื้นที่สื่อประชาสัมพันธ์', val: fmtNum(m.f5Tot), unit: 'โพสต์ (5 ช่องทาง)', color: '#0284C7' },
      { title: 'คำสั่ง ตร.ตำบล / คณะทำงานฯ', val: fmtNum(m.tambonDone) + ' / ' + fmtNum(m.wgDone), unit: 'สถานีดำเนินการแล้ว', color: '#4F46E5' },
      { title: 'งบ ก.ต.ช. & งบ ชมส.', val: fmtBahtLocal(m.ktcRec + m.doc10Budget), unit: 'บาท', color: '#D97706' }
    ];

    const bars = [
      { label: 'แก้ไขปัญหาความต้องการ ปชช. (ฟอร์ม 2+3)', p: pct(m.probRes, m.probTot) },
      { label: 'ออกคำสั่งแต่งตั้งตำรวจประจำตำบล (เอกสาร 1-1)', p: pct(m.tambonDone, m.tambonSt) },
      { label: 'ออกคำสั่งจัดตั้งคณะทำงานขับเคลื่อนฯ (เอกสาร 1-2)', p: pct(m.wgDone, m.wgSt) },
      { label: 'บันทึกผลตรวจเยี่ยมชุมชน/หมู่บ้าน (เอกสาร 7)', p: pct(m.doc7Rep, m.doc7Tot) },
      { label: 'บันทึกข้อมูลภาคีเครือข่ายลง CRIMES (เอกสาร 9-2)', p: pct(m.doc92Crimes, m.doc92St) },
      { label: 'จัดทำ MOU กับ อปท. ตามระเบียบ ก.ต.ช. (เอกสาร 12.1)', p: pct(m.doc121MouDone, m.doc121MouTarget) }
    ];

    const html = `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <title>One Page Infographic — ${escHtml(f.qDef.shortLabel)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;600;700;800&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4 portrait; margin: 10mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: 'Sarabun', sans-serif; background: #e2e8f0; color: #0f172a; }
    .toolbar { position: sticky; top: 0; background: #0f1f4b; color: #fff; padding: 10px 18px; display: flex; justify-content: space-between; align-items: center; z-index: 10; }
    .btn { background: #fbbf24; color: #0f1f4b; border: none; padding: 8px 16px; border-radius: 8px; font-weight: 800; cursor: pointer; font-family: inherit; font-size: 13px; }
    .page { width: 210mm; min-height: 297mm; margin: 14px auto; background: #ffffff; padding: 12mm; box-shadow: 0 12px 32px rgba(15,31,75,0.18); display: flex; flex-direction: column; gap: 10px; }
    .banner { background: linear-gradient(135deg, #0f1f4b 0%, #1d3a8a 100%); color: #fff; border-radius: 12px; padding: 14px 18px; border-bottom: 4px solid #fbbf24; }
    .banner .tag { display: inline-block; background: #fbbf24; color: #0f1f4b; font-size: 11px; font-weight: 800; padding: 2px 10px; border-radius: 999px; }
    .banner h1 { margin: 6px 0 2px; font-size: 20px; line-height: 1.25; }
    .banner p { margin: 0; font-size: 13px; color: #dbeafe; }
    .kpi-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    .kpi { border: 1px solid #cbd5e1; border-radius: 10px; padding: 9px 11px; background: #f8fafc; border-left: 4px solid #0f1f4b; }
    .kpi .t { font-size: 11px; font-weight: 700; color: #475569; }
    .kpi .v { font-size: 20px; font-weight: 800; margin-top: 2px; line-height: 1.15; }
    .kpi .u { font-size: 11px; color: #64748b; }
    .box { border: 1px solid #cbd5e1; border-radius: 10px; padding: 10px 12px; background: #fff; }
    .box h2 { margin: 0 0 6px; font-size: 14px; color: #0f1f4b; border-bottom: 1.5px solid #e2e8f0; padding-bottom: 4px; }
    .two-col { display: grid; grid-template-columns: 1.15fr 0.85fr; gap: 10px; }
    .bar-row { margin-bottom: 6px; font-size: 11.5px; }
    .bar-top { display: flex; justify-content: space-between; font-weight: 700; margin-bottom: 2px; }
    .bar-bg { height: 8px; background: #e2e8f0; border-radius: 999px; overflow: hidden; }
    .bar-fill { height: 100%; background: linear-gradient(90deg, #1b316b, #10b981); border-radius: 999px; }
    .txt { font-size: 12px; line-height: 1.42; color: #1e293b; }
    .foot { margin-top: auto; display: flex; justify-content: space-between; align-items: center; gap: 12px; border-top: 2px solid #0f1f4b; padding-top: 8px; font-size: 11.5px; }
    @media print {
      body { background: #fff; }
      .toolbar { display: none !important; }
      .page { margin: 0; box-shadow: none; width: 100%; min-height: auto; padding: 0; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <span><b>One Page Infographic (A4 แนวตั้ง)</b> — ${escHtml(f.qDef.label)}</span>
    <button class="btn" onclick="window.print()">🖨️ พิมพ์ / บันทึกเป็น PDF (A4 แนวตั้ง)</button>
  </div>
  <div class="page">
    <div class="banner">
      <span class="tag">ONE PAGE SUMMARY • นโยบาย ผบ.ตร. ข้อ 4 (Community Policing)</span>
      <h1>สรุปผลการขับเคลื่อนงานชุมชนสัมพันธ์และการมีส่วนร่วมของประชาชน (ชมส. 2570)</h1>
      <p>${escHtml(f.qDef.label)} &bull; ${escHtml(f.unitTitle)}</p>
    </div>

    <div class="kpi-grid">
      ${kpiCards.map(function (c) {
        return `<div class="kpi" style="border-left-color:${c.color};">
          <div class="t">${escHtml(c.title)}</div>
          <div class="v" style="color:${c.color};">${escHtml(c.val)}</div>
          <div class="u">${escHtml(c.unit)}</div>
        </div>`;
      }).join('')}
    </div>

    <div class="two-col">
      <div class="box">
        <h2>🏆 ผลงานที่โดดเด่นและผลการปฏิบัติสำคัญ</h2>
        <div class="txt">${nl2brHtml(f.sec2_1 || '-')}</div>
      </div>
      <div class="box">
        <h2>📊 ร้อยละความคืบหน้าตัวชี้วัดหลัก</h2>
        ${bars.map(function (b) {
          return `<div class="bar-row">
            <div class="bar-top"><span>${escHtml(b.label)}</span><span>${b.p}%</span></div>
            <div class="bar-bg"><div class="bar-fill" style="width:${b.p}%;"></div></div>
          </div>`;
        }).join('')}
      </div>
    </div>

    <div class="two-col">
      <div class="box">
        <h2>⚠️ ปัญหาอุปสรรคและแนวทางแก้ไข</h2>
        <div class="txt">
          <b>งบประมาณ/กำลังพล:</b> ${escHtml(f.sec3_1_budget || '-')}<br/>
          <b>วิธีการ/ประสานงาน:</b> ${escHtml(f.sec3_1_method || '-')}<br/>
          <b>ข้อเสนอแนะ:</b> ${escHtml(f.sec3_1_method_fix || f.sec3_1_budget_fix || '-')}
        </div>
      </div>
      <div class="box">
        <h2>🚀 แผนการขับเคลื่อนระยะต่อไป (Next Steps)</h2>
        <div class="txt">${nl2brHtml(f.sec3_2_next || '-')}</div>
      </div>
    </div>

    <div class="foot">
      <div>
        <b>ผู้ประสานงาน:</b> ${escHtml(f.c1Name)} (${escHtml(f.c1Pos)}) &bull; โทร ${escHtml(f.c1Phone)} &bull; LINE: ${escHtml(f.c1Line)}<br/>
        <b>ข้อมูลอ้างอิง:</b> ระบบติดตามงาน ชมส. 2570 (มีข้อมูลรายงาน ${f.bundle.activeSnaps.length} แบบฟอร์ม • ไฟล์ต้นฉบับ ${fmtNum(f.bundle.totalFilesCount)} ไฟล์)
      </div>
      ${qrImg ? `<div style="text-align:center;flex-shrink:0;">
        <img src="${escHtml(qrImg)}" width="74" height="74" alt="QR" style="border:1px solid #cbd5e1;padding:3px;border-radius:6px;" />
        <div style="font-size:9px;font-weight:700;color:#0f1f4b;">QR ภาพถ่ายกิจกรรม</div>
      </div>` : ''}
    </div>
  </div>
</body>
</html>`;

    const win = window.open('', '_blank', 'width=940,height=900');
    if (!win) {
      safeToast('เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กรุณาอนุญาตป๊อปอัปเพื่อเปิดหน้า One Page A4', 'warning');
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
  }

  // ==========================================================================
  // 6. คัดลอกร่างข้อความสรุปส่ง LINE
  // ==========================================================================
  function copyLineDraft() {
    saveCoordinatorProfile(false);
    const f = collectFormInputValues();
    const text = [
      '📄 ร่างแบบรายงานผลการขับเคลื่อนตามนโยบาย ตร. 2570',
      '📅 ' + f.qDef.label,
      '🏛️ ' + f.unitTitle,
      '━━━━━━━━━━━━━━━━━━',
      '🏆 ผลงานเด่น:',
      f.sec2_1 || '-',
      '',
      '📊 ผลการดำเนินการ:',
      f.sec2_4 || '-',
      '',
      '📈 ผลลัพธ์สำคัญ:',
      f.sec2_5 || '-',
      '',
      '🚀 แผนระยะต่อไป (Next Steps):',
      f.sec3_2_next || '-'
    ].join('\n');

    if (typeof copyTextToClipboard === 'function') {
      copyTextToClipboard(text, 'คัดลอกร่างรายงานไตรมาสส่ง LINE เรียบร้อยแล้ว!');
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); safeToast('คัดลอกร่างรายงานไตรมาสส่ง LINE เรียบร้อยแล้ว!', 'success'); } catch (e) {}
      ta.remove();
    }
  }

  // ==========================================================================
  // 7. แทรกปุ่มทางลัดในหน้า 6 (นำเสนอผู้บริหาร) อัตโนมัติ (Zero Modification ต่อ JS_06)
  // ==========================================================================
  function injectExecutiveQuarterlyButtons() {
    // 1) ปุ่มหลักบน Hero Banner หน้า 6 ข้างปุ่ม ส่งออก Excel (.xlsx)
    const xlsxBtn = getEl('execExportXlsxBtn');
    if (xlsxBtn && xlsxBtn.parentElement && !getEl('execQuarterlyReportBtn')) {
      const btn = document.createElement('button');
      btn.id = 'execQuarterlyReportBtn';
      btn.type = 'button';
      btn.onclick = openQuarterlyReportModal;
      btn.title = 'สร้างร่างรายงานตามนโยบาย ตร. รายไตรมาส (ดาวน์โหลดไฟล์ Word .doc + One Page A4)';
      btn.className = 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-indigo-500 hover:bg-indigo-400 text-white shadow-xs transition';
      btn.innerHTML = '<i data-lucide="file-text" class="w-3.5 h-3.5"></i><span>รายงานไตรมาส (Word/A4)</span>';
      xlsxBtn.parentElement.insertBefore(btn, xlsxBtn.nextSibling);
    }

    // 2) ปุ่มในแถบโหมดนำเสนอเต็มจอ (#execExitPresentBar)
    const exitBar = getEl('execExitPresentBar');
    if (exitBar && !getEl('execPresentQuarterlyBtn')) {
      const btnGroup = exitBar.querySelector('div.flex.items-center.gap-2:last-child');
      if (btnGroup) {
        const btn2 = document.createElement('button');
        btn2.id = 'execPresentQuarterlyBtn';
        btn2.type = 'button';
        btn2.onclick = openQuarterlyReportModal;
        btn2.className = 'inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-500 hover:bg-indigo-400 text-white transition';
        btn2.innerHTML = '<i data-lucide="file-text" class="w-3.5 h-3.5"></i><span>รายงานไตรมาส</span>';
        btnGroup.insertBefore(btn2, btnGroup.firstChild);
      }
    }

    if (window.EnterpriseUI && typeof window.EnterpriseUI.refreshIcons === 'function') {
      setTimeout(window.EnterpriseUI.refreshIcons, 30);
    }
  }

  function initQuarterlyModule() {
    if (QR_STATE.initialized) return;
    QR_STATE.initialized = true;
    injectExecutiveQuarterlyButtons();
  }

  // เปิด Public API
  window.openQuarterlyReportModal = openQuarterlyReportModal;
  window.closeQuarterlyReportModal = closeQuarterlyReportModal;
  window.QuarterlyReport = {
    open: openQuarterlyReportModal,
    close: closeQuarterlyReportModal,
    switchSubTab: switchSubTab,
    onQuarterOrUnitChange: function () { autoFillFromSystem(false); },
    autoFillFromSystem: autoFillFromSystem,
    saveCoordinatorProfile: saveCoordinatorProfile,
    updateQrPreview: updateQrPreview,
    exportWordDoc: exportWordDoc,
    openOnePageA4: openOnePageA4,
    copyLineDraft: copyLineDraft
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initQuarterlyModule);
  } else {
    initQuarterlyModule();
  }
})();
