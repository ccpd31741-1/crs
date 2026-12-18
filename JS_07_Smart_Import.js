/**
 * ============================================================================
 * ระบบรวบรวมไฟล์และติดตามการรายงาน ชมส. ปีงบประมาณ พ.ศ. 2570
 * ไฟล์โมดูลเสริมที่ 12: JS_07_Smart_Import.js (V3 — รูปแบบ A: Wizard ทีละขั้น 1 → 2 → 3)
 * หน้าที่:
 *   1. หน้าต่างนำเข้าข้อมูลแบบทีละขั้นตอน 3 ขั้น (1 หน้าทำ 1 เรื่อง ไม่รก ไม่งง):
 *      - ขั้นที่ 1: เลือกต้นทาง (ดูดจากพรีวิว Excel / วาง Ctrl+V / เปิดไฟล์จากเครื่อง) & ฟอร์มปลายทาง
 *      - ขั้นที่ 2: เลือกรูปแบบการบันทึก 3 การ์ดใหญ่ (อัปเดต / บวกเลขสะสม / แทนที่ทั้งหมด)
 *                  + ถามชื่อ บก./ภ.จว. เฉพาะเมื่อไฟล์ไม่มีคอลัมน์ บก. เท่านั้น
 *      - ขั้นที่ 3: ตรวจสีเทียบกับข้อมูลเดิม (🔴 ต้องเช็ก / 🟡 อัปเดต-บวกเพิ่ม / 🟢 ใหม่ / 〰️ ข้อสังเกตเสริม) แล้วกดบันทึก
 *   2. เมื่อบันทึกสำเร็จ ระบบจะเปลี่ยนสถานะไฟล์ต้นทางเป็น "บันทึกแล้ว" อัตโนมัติ (ทั้งในหน้าเว็บและ Google Sheets)
 *   3. บันทึกร่องรอยแถวที่ "เพิ่มใหม่" และ "แก้ไขแล้ว" ส่งต่อให้ JS_08_Row_Status_Tracker.js แสดงป้ายรายบรรทัดทันที
 * ============================================================================
 */

(function () {
  'use strict';

  const ROW_LOG_STORAGE_KEY = 'chms2570_row_change_log_v1';

  // ==========================================================================
  // 1. ตัวช่วยเข้าถึง State และฟังก์ชันกลางของระบบอย่างปลอดภัย
  // ==========================================================================
  function safeState() {
    try {
      return (typeof STATE !== 'undefined' && STATE) ? STATE : {};
    } catch (e) {
      return {};
    }
  }

  function safeIsGas() {
    try {
      return Boolean(typeof IS_GAS !== 'undefined' && IS_GAS);
    } catch (e) {
      return Boolean(window.google && window.google.script && window.google.script.run);
    }
  }

  function getPreviewWorkbook() {
    try {
      if (typeof currentPreviewWorkbook !== 'undefined' && currentPreviewWorkbook) {
        return currentPreviewWorkbook;
      }
    } catch (e) {}
    return null;
  }

  function safeToast(msg, type) {
    try {
      if (typeof showToast === 'function') {
        showToast(msg, type || 'info');
        return;
      }
    } catch (e) {}
    console.log('[SmartImport][' + (type || 'info') + ']', msg);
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

  function stripStationPrefix(str) {
    return toArabicDigits(String(str == null ? '' : str))
      .replace(/สถานีตำรวจนครบาล|สถานีตำรวจภูธร|สถานีตำรวจ|สน\.|สภ\.|สน|สภ/g, '')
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

  function safeGetSchema(formKey) {
    try {
      if (typeof getFormSchemaByKey === 'function') return getFormSchemaByKey(formKey);
    } catch (e) {}
    const st = safeState();
    return (st.formSchemas && st.formSchemas[formKey]) ? st.formSchemas[formKey] : null;
  }

  function safeGetTargetUnits(formKey) {
    try {
      if (typeof getTargetUnitsForFormJS === 'function') return getTargetUnitsForFormJS(formKey);
    } catch (e) {}
    const st = safeState();
    return Array.isArray(st.bureaus) && st.bureaus.length
      ? st.bureaus.slice()
      : ['บช.น.', 'ภ.1', 'ภ.2', 'ภ.3', 'ภ.4', 'ภ.5', 'ภ.6', 'ภ.7', 'ภ.8', 'ภ.9'];
  }

  function safeGetDivisionsForUnit(unitName) {
    const st = safeState();
    if (st.bureauDivisions && Array.isArray(st.bureauDivisions[unitName])) {
      return st.bureauDivisions[unitName];
    }
    try {
      if (typeof DEFAULT_BUREAU_DIVISIONS !== 'undefined' && DEFAULT_BUREAU_DIVISIONS[unitName]) {
        return DEFAULT_BUREAU_DIVISIONS[unitName];
      }
    } catch (e) {}
    return [];
  }

  function safeOrderedFormKeys() {
    try {
      if (typeof ORDERED_ALL_FORM_KEYS !== 'undefined' && Array.isArray(ORDERED_ALL_FORM_KEYS)) {
        return ORDERED_ALL_FORM_KEYS.slice();
      }
    } catch (e) {}
    const st = safeState();
    return st.formSchemas ? Object.keys(st.formSchemas) : [];
  }

  // ==========================================================================
  // 2. นิยามคอลัมน์ปลายทาง คำสำคัญเดาคอลัมน์ และกุญแจจับคู่แถวเดิม
  // ==========================================================================
  const COLUMN_MATCH_KEYWORDS = {
    division:          ['บก.', 'ภ.จว.', 'กองบังคับการ', 'บก./ภ.จว.', 'ภ.จว./บก.น.', 'หน่วยงาน', 'หน่วย', 'ศฝร'],
    unitName:          ['หน่วย', 'บก.', 'ภ.จว.', 'สภ.', 'สน.', 'บช.'],
    agency:            ['หน่วยงาน', 'ศฝร', 'บก.', 'หน่วยฝึก'],
    station:           ['สถานี', 'สน./สภ.', 'สน.', 'สภ.', 'รายชื่อสถานี', 'ชื่อสถานี'],
    rank:              ['ยศ'],
    fullName:          ['ชื่อ-สกุล', 'ชื่อสกุล', 'ชื่อ - สกุล', 'ชื่อ นามสกุล', 'ชื่อ-นามสกุล', 'ชื่อ'],
    phone:             ['โทร', 'เบอร์', 'หมายเลขโทรศัพท์', 'ติดต่อ'],
    contactPhone:      ['โทร', 'เบอร์', 'หมายเลขโทรศัพท์', 'ติดต่อ'],
    subdistrict:       ['ตำบล', 'แขวง', 'ต.'],
    district:          ['อำเภอ', 'เขต', 'อ.'],
    province:          ['จังหวัด', 'จ.'],
    orderStatus:       ['คำสั่ง', 'แต่งตั้ง', 'จัดตั้ง', 'สถานะ', 'มอบหมายหน้าที่', 'ดำเนินการแล้ว'],
    crimesStatus:      ['crimes', 'ระบบ', 'บันทึกข้อมูล'],
    areaPoints:        ['พื้นที่รับผิดชอบ', 'กี่จุด', 'จุด', 'พื้นที่'],
    assignedOfficers:  ['มอบหมายผู้รับผิดชอบ', 'ผู้รับผิดชอบ', 'กี่นาย', 'จำนวนนาย', 'นาย'],
    repCount:          ['ผู้แทน', 'สายงาน', 'คณะทำงาน', 'นาย'],
    volunteerCount:    ['ตำรวจเกษียณ', 'เกษียณ', 'จิตอาสา', 'จำนวนคน', 'คน'],
    retiredCount:      ['ตำรวจเกษียณ', 'เกษียณ', 'จำนวน'],
    networkCount:      ['ภาคีเครือข่าย', 'ภาคี', 'จำนวน'],
    trainedCount:      ['ผ่านการฝึกอบรม', 'ภาคีเครือข่าย', 'อบรม', 'จำนวน'],
    totalStations:     ['จำนวนสถานี', 'สถานีทั้งหมด', 'สถานี'],
    reportedStations:  ['รายงาน', 'ส่งรายงาน'],
    curriculum:        ['หลักสูตร'],
    subjectName:       ['ชื่อวิชา', 'วิชา'],
    trainingPeriod:    ['ห้วงระยะเวลา', 'ระยะเวลา', 'ห้วง'],
    applicants:        ['ผู้สมัคร', 'สมัคร'],
    attended:          ['เข้ารับการฝึก', 'เข้าฝึก', 'เข้าอบรม'],
    absent:            ['ไม่เข้ารับ', 'ไม่เข้าฝึก', 'ขาด'],
    passed:            ['ผ่านการฝึก', 'ผ่านอบรม'],
    venue:             ['สถานที่ฝึก', 'สถานที่'],
    projectOwner:      ['ผู้รับผิดชอบโครงการ', 'ผู้รับผิดชอบ'],
    activityDate:      ['วัน/เดือน/ปี', 'วันที่', 'วันเดือนปี'],
    activityDetail:    ['กิจกรรม', 'การปฏิบัติ', 'รายละเอียด'],
    participants:      ['ผู้ร่วมกิจกรรม', 'ร่วมกิจกรรม', 'จำนวนคน'],
    adminInfo:         ['ฝ่ายปกครอง', 'ปกครอง'],
    localLeaderInfo:   ['ผู้นำท้องถิ่น', 'ผู้นำ'],
    landmarkInfo:      ['สถานที่สำคัญ'],
    otherInfo:         ['ข้อมูลสำคัญอื่น', 'อื่น'],
    meetingStatus:     ['ประชุม', 'รับทราบปัญหา'],
    dutyPatrol:        ['สายตรวจ'],
    dutyTraffic:       ['จราจร'],
    dutyCommunity:     ['ชุมชนสัมพันธ์', 'ชมส'],
    dutyInvestigator:  ['สอบสวน', 'พงส'],
    dutyAdmin:         ['ธุรการ'],
    dutyTipOff:        ['เบาะแส'],
    dutyEvent:         ['กิจกรรมสำคัญ'],
    dutyCrimePrev:     ['ป้องกันปราบปราม', 'ปราบปราม'],
    dutyOther:         ['อื่น'],
    serviceTimes:      ['บริการ', 'อำนวยความสะดวก'],
    tipOffTimes:       ['เบาะแส'],
    coordTimes:        ['ประสาน', 'แก้ไขปัญหา'],
    otherTimes:        ['บทบาทหน้าที่', 'อื่น'],
    mouTarget:         ['ต้องดำเนินการจัดทำ mou', 'เป้าหมาย', 'ต้องทำ mou'],
    mouDone:           ['จัดทำ mou แล้ว', 'ทำ mou แล้ว', 'จัดทำแล้ว'],
    projectCount:      ['จำนวนโครงการ', 'โครงการ'],
    budgetRequested:   ['ขอรับการสนับสนุน', 'ขอรับงบ', 'ขอรับ'],
    budgetReceived:    ['ได้รับการสนับสนุน', 'ได้รับงบ', 'ได้รับ'],
    materialRequested: ['วัสดุ', 'ครุภัณฑ์', 'ขอรับ'],
    materialReceived:  ['วัสดุ', 'ครุภัณฑ์', 'ได้รับ'],
    obstacles:         ['ปัญหาอุปสรรค', 'อุปสรรค', 'ปัญหา'],
    note:              ['หมายเหตุ', 'บันทึกเพิ่มเติม']
  };

  function getImportTargetConfig(formKey, subTable) {
    const schema = safeGetSchema(formKey);
    if (!schema) return null;

    if (formKey === 'FORM_TAMBON') {
      return {
        mode: 'LEGACY_TAMBON',
        label: schema.short || 'เอกสาร 1-1 ตำรวจประจำตำบล',
        hasDivisionCol: true,
        divisionKey: 'division',
        matchKeys: ['division', 'station'],
        primaryDisplayKey: 'station',
        requiredKeys: ['division', 'station'],
        hintZeroWhenDoneKeys: ['areaPoints', 'assignedOfficers'],
        statusDoneKey: 'orderStatus',
        columns: [
          { key: 'division',         label: 'บก./ภ.จว.',                 type: 'division' },
          { key: 'station',          label: 'รายชื่อสถานี',              type: 'text' },
          { key: 'orderStatus',      label: 'คำสั่งแต่งตั้งฯ',           type: 'select', options: ['ดำเนินการแล้ว', 'อยู่ระหว่างดำเนินการ'] },
          { key: 'areaPoints',       label: 'พื้นที่รับผิดชอบ (จุด)',    type: 'number' },
          { key: 'assignedOfficers', label: 'ผู้รับผิดชอบ (นาย)',        type: 'number' },
          { key: 'contactPhone',     label: 'เบอร์โทรติดต่อ',            type: 'phone' },
          { key: 'note',             label: 'หมายเหตุ',                  type: 'text' }
        ]
      };
    }

    if (formKey === 'FORM_WORKGROUP') {
      return {
        mode: 'LEGACY_WORKGROUP',
        label: schema.short || 'เอกสาร 1-2 คณะทำงานฯ',
        hasDivisionCol: true,
        divisionKey: 'division',
        matchKeys: ['division', 'station'],
        primaryDisplayKey: 'station',
        requiredKeys: ['division', 'station'],
        hintZeroWhenDoneKeys: ['repCount'],
        statusDoneKey: 'orderStatus',
        columns: [
          { key: 'division',     label: 'บก./ภ.จว.',            type: 'division' },
          { key: 'station',      label: 'รายชื่อสถานี',         type: 'text' },
          { key: 'orderStatus',  label: 'คำสั่งจัดตั้งคณะทำงาน', type: 'select', options: ['ดำเนินการแล้ว', 'อยู่ระหว่างดำเนินการ'] },
          { key: 'repCount',     label: 'ผู้แทนสายงาน (นาย)',   type: 'number' },
          { key: 'contactPhone', label: 'เบอร์โทรติดต่อ',       type: 'phone' },
          { key: 'note',         label: 'หมายเหตุ',             type: 'text' }
        ]
      };
    }

    if (formKey === 'FORM_1_2') {
      return {
        mode: 'LEGACY_ROSTER',
        label: schema.short || '1.2 บัญชีรายชื่อเกษียณฯ',
        hasDivisionCol: true,
        divisionKey: 'division',
        matchKeys: ['fullName'],
        primaryDisplayKey: 'fullName',
        requiredKeys: ['fullName'],
        hintZeroWhenDoneKeys: [],
        statusDoneKey: '',
        columns: [
          { key: 'division',    label: 'บก./ภ.จว.',       type: 'division' },
          { key: 'station',     label: 'สน./สภ.',         type: 'text' },
          { key: 'rank',        label: 'ยศ',              type: 'text' },
          { key: 'fullName',    label: 'ชื่อ-สกุล',        type: 'text' },
          { key: 'phone',       label: 'หมายเลขโทรศัพท์', type: 'phone' },
          { key: 'subdistrict', label: 'ตำบล',            type: 'text' },
          { key: 'district',    label: 'อำเภอ',           type: 'text' },
          { key: 'province',    label: 'จังหวัด',         type: 'text' },
          { key: 'note',        label: 'หมายเหตุ',        type: 'text' }
        ]
      };
    }

    if (schema.detailMode === 'TABLE_LIST' && Array.isArray(schema.detailColumns)) {
      const cols = schema.detailColumns
        .filter(function (c) { return c.type !== 'computed'; })
        .map(function (c) { return Object.assign({}, c); });
      const divCol = cols.find(function (c) { return c.type === 'division' || c.key === 'division' || c.key === 'unitName' || c.key === 'agency'; });
      const hasStation = cols.some(function (c) { return c.key === 'station'; });
      let matchKeys = [];
      let requiredKeys = [];
      let primaryDisplayKey = cols[0] ? cols[0].key : '';
      let hintZeroWhenDoneKeys = [];
      let statusDoneKey = '';

      if (formKey === 'DOC_2') {
        matchKeys = ['agency', 'curriculum', 'subjectName'];
        requiredKeys = ['agency', 'subjectName'];
        primaryDisplayKey = 'subjectName';
      } else if (formKey === 'DOC_8') {
        matchKeys = ['activityDate', 'activityDetail'];
        requiredKeys = ['activityDetail'];
        primaryDisplayKey = 'activityDetail';
      } else if (hasStation) {
        matchKeys = divCol ? [divCol.key, 'station'] : ['station'];
        requiredKeys = divCol ? [divCol.key, 'station'] : ['station'];
        primaryDisplayKey = 'station';
        if (formKey === 'DOC_4_2') { statusDoneKey = 'orderStatus'; hintZeroWhenDoneKeys = ['volunteerCount']; }
        if (formKey === 'DOC_9_2') { statusDoneKey = 'crimesStatus'; hintZeroWhenDoneKeys = ['trainedCount']; }
      } else if (divCol) {
        matchKeys = [divCol.key];
        requiredKeys = [divCol.key];
        primaryDisplayKey = divCol.key;
      }

      return {
        mode: 'PROJECT_TABLE',
        label: schema.short || formKey,
        hasDivisionCol: Boolean(divCol),
        divisionKey: divCol ? divCol.key : '',
        matchKeys: matchKeys,
        primaryDisplayKey: primaryDisplayKey,
        requiredKeys: requiredKeys,
        hintZeroWhenDoneKeys: hintZeroWhenDoneKeys,
        statusDoneKey: statusDoneKey,
        columns: cols
      };
    }

    if (schema.detailMode === 'DUAL_TABLE') {
      const isSecondary = (subTable === 'secondary');
      const rawCols = isSecondary ? (schema.secondaryDetailColumns || []) : (schema.detailColumns || []);
      const cols = rawCols.filter(function (c) { return c.type !== 'computed'; }).map(function (c) { return Object.assign({}, c); });
      const divCol = cols.find(function (c) { return c.type === 'division' || c.key === 'division'; });
      return {
        mode: 'PROJECT_DUAL_TABLE',
        subTable: isSecondary ? 'secondary' : 'primary',
        label: schema.short || formKey,
        hasDivisionCol: Boolean(divCol),
        divisionKey: divCol ? divCol.key : '',
        matchKeys: divCol ? [divCol.key] : [],
        primaryDisplayKey: divCol ? divCol.key : '',
        requiredKeys: divCol ? [divCol.key] : [],
        hintZeroWhenDoneKeys: [],
        statusDoneKey: '',
        columns: cols
      };
    }

    return null;
  }

  function getSupportedImportFormKeys() {
    return safeOrderedFormKeys().filter(function (fk) {
      return Boolean(getImportTargetConfig(fk, 'primary'));
    });
  }

  // ==========================================================================
  // 3. สถานะภายในของ Modal Wizard V3 (รูปแบบ A: ทีละขั้น 1 → 2 → 3)
  // ==========================================================================
  const SI = {
    step: 1,                      // 1 | 2 | 3
    sourceMode: 'EXCEL',          // 'EXCEL' | 'PASTE' | 'LOCAL_XLSX'
    sourceRecordId: '',           // รหัสไฟล์ต้นทางในหน้าคัดแยกไฟล์ (สำหรับติ๊ก "บันทึกแล้ว" อัตโนมัติ)
    autoMarkFileRecorded: true,
    workbook: null,
    workbookName: '',
    sheetIndex: 0,
    rawGrid: [],
    headerRowIndex: 0,
    dataStartRow: 1,
    colMapping: [],
    parsedRows: [],
    existingRows: [],
    isLoadingExisting: false,
    formKey: 'FORM_TAMBON',
    unitName: 'บช.น.',
    periodKey: '6M',
    subTable: 'primary',
    importMode: 'UPDATE',         // 'UPDATE' | 'SUM' | 'REPLACE'
    previewFilter: 'ALL',
    mapperExpanded: false,
    bulkDivision: '',
    autoFillDownDiv: true,
    skipTotalRows: true,
    confirmRedPending: false,
    isSaving: false,
    modalMounted: false
  };

  // ==========================================================================
  // 4. ตัวอ่านข้อมูลอัจฉริยะ: Excel Unmerge & RFC 4180 Smart Paste
  // ==========================================================================
  function cleanCellWhitespace(val) {
    return String(val == null ? '' : val)
      .replace(/\r?\n+/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  function extractUnmergedGridFromSheet(ws) {
    if (!ws || typeof XLSX === 'undefined') return [];
    const ref = ws['!ref'];
    if (!ref) return [];

    const range = XLSX.utils.decode_range(ref);
    const maxR = Math.min(range.e.r, range.s.r + 1500);
    const maxC = Math.min(range.e.c, range.s.c + 40);

    const grid = [];
    for (let r = range.s.r; r <= maxR; r++) {
      const row = [];
      for (let c = range.s.c; c <= maxC; c++) {
        const addr = XLSX.utils.encode_cell({ r: r, c: c });
        const cell = ws[addr];
        let val = '';
        if (cell) {
          val = (cell.w !== undefined && cell.w !== null) ? String(cell.w) : (cell.v !== undefined && cell.v !== null ? String(cell.v) : '');
        }
        row.push(cleanCellWhitespace(val));
      }
      grid.push(row);
    }

    const merges = Array.isArray(ws['!merges']) ? ws['!merges'] : [];
    merges.forEach(function (m) {
      const sr = m.s.r - range.s.r;
      const sc = m.s.c - range.s.c;
      const er = Math.min(m.e.r - range.s.r, grid.length - 1);
      const ec = Math.min(m.e.c - range.s.c, (grid[0] ? grid[0].length - 1 : 0));
      if (sr < 0 || sc < 0 || sr >= grid.length) return;

      const topVal = grid[sr][sc];
      if (!topVal) return;

      const colSpan = ec - sc + 1;
      const rowSpan = er - sr + 1;

      if (rowSpan > 1 && colSpan <= 2) {
        for (let r = sr; r <= er; r++) {
          if (!grid[r][sc]) grid[r][sc] = topVal;
        }
      }
      if (sr <= 10 && colSpan > 1 && colSpan <= 4 && rowSpan <= 2) {
        for (let r = sr; r <= er; r++) {
          for (let c = sc; c <= ec; c++) {
            if (!grid[r][c]) grid[r][c] = topVal;
          }
        }
      }
    });

    let lastNonEmptyCol = 0;
    grid.forEach(function (row) {
      for (let c = row.length - 1; c >= 0; c--) {
        if (row[c] !== '') {
          if (c > lastNonEmptyCol) lastNonEmptyCol = c;
          break;
        }
      }
    });
    return grid.map(function (row) { return row.slice(0, lastNonEmptyCol + 1); });
  }

  function parseClipboardTSV(rawText) {
    const text = String(rawText || '').replace(/^\uFEFF/, '');
    if (!text.trim()) return [];

    const hasTabs = text.indexOf('\t') !== -1;
    if (!hasTabs) {
      const lines = text.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
      const hasPipes = lines.some(function (l) { return l.indexOf('|') !== -1; });
      return lines.map(function (line) {
        if (hasPipes) {
          return line.replace(/^\||\|$/g, '').split('|').map(cleanCellWhitespace);
        }
        return line.split(/\s{2,}/).map(cleanCellWhitespace);
      });
    }

    const rows = [];
    let currentRow = [];
    let currentCell = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const next = text[i + 1];

      if (inQuotes) {
        if (ch === '"' && next === '"') {
          currentCell += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          currentCell += ch;
        }
      } else {
        if (ch === '"' && currentCell === '') {
          inQuotes = true;
        } else if (ch === '\t') {
          currentRow.push(cleanCellWhitespace(currentCell));
          currentCell = '';
        } else if (ch === '\r' && next === '\n') {
          currentRow.push(cleanCellWhitespace(currentCell));
          rows.push(currentRow);
          currentRow = [];
          currentCell = '';
          i++;
        } else if (ch === '\n' || ch === '\r') {
          currentRow.push(cleanCellWhitespace(currentCell));
          rows.push(currentRow);
          currentRow = [];
          currentCell = '';
        } else {
          currentCell += ch;
        }
      }
    }

    if (currentCell !== '' || currentRow.length > 0) {
      currentRow.push(cleanCellWhitespace(currentCell));
      rows.push(currentRow);
    }

    let maxCols = 0;
    rows.forEach(function (r) { if (r.length > maxCols) maxCols = r.length; });
    return rows
      .filter(function (r) { return r.some(function (c) { return c !== ''; }); })
      .map(function (r) {
        while (r.length < maxCols) r.push('');
        return r;
      });
  }

  // ==========================================================================
  // 5. เดาหัวตาราง เดาคอลัมน์ ล้างข้อมูล และเทียบ Diff กับฐานข้อมูลเดิม
  // ==========================================================================
  function detectHeaderRowIndex(grid, targetCfg) {
    if (!grid.length || !targetCfg) return -1;
    const scanLimit = Math.min(grid.length, 20);
    let bestRow = -1;
    let bestScore = 0;

    const allKeywords = ['ลำดับ', 'ที่', 'หมายเหตุ'];
    targetCfg.columns.forEach(function (col) {
      (COLUMN_MATCH_KEYWORDS[col.key] || []).forEach(function (kw) {
        allKeywords.push(kw.toLowerCase());
      });
    });

    for (let r = 0; r < scanLimit; r++) {
      const row = grid[r];
      const nonEmpty = row.filter(function (c) { return c !== ''; });
      if (nonEmpty.length < 2) continue;

      let score = 0;
      row.forEach(function (cell) {
        const low = toArabicDigits(cell).toLowerCase();
        if (!low) return;
        for (let k = 0; k < allKeywords.length; k++) {
          if (low.indexOf(allKeywords[k]) !== -1) {
            score += 2;
            break;
          }
        }
      });

      if (score > bestScore) {
        bestScore = score;
        bestRow = r;
      }
    }
    return bestScore >= 4 ? bestRow : -1;
  }

  function detectDataStartRow(grid, headerRowIdx) {
    let start = headerRowIdx >= 0 ? headerRowIdx + 1 : 0;
    while (start < grid.length) {
      const row = grid[start];
      const nonEmpty = row.filter(Boolean);
      if (nonEmpty.length === 0) {
        start++;
        continue;
      }
      const joined = toArabicDigits(nonEmpty.join(' '));
      const isSubHeader = /^(\(?\d+\)?\s*){3,}$/.test(joined) ||
        (start <= headerRowIdx + 2 && /(ตำบล.*อำเภอ.*จังหวัด|ดำเนินการแล้ว.*อยู่ระหว่าง|จำนวนกี่จุด|ผู้ช่วยสายตรวจ|แจ้งเบาะแส)/.test(joined) && !/สน\.|สภ\.|บก\.น\.|ภ\.จว\./.test(joined));
      if (isSubHeader) {
        start++;
        continue;
      }
      break;
    }
    return start;
  }

  function autoDetectColumnMapping(grid, headerRowIdx, dataStartRow, targetCfg) {
    if (!grid.length || !targetCfg) return [];
    const numCols = grid[0].length;
    const mapping = new Array(numCols).fill('');
    const usedKeys = {};

    const headers = [];
    for (let c = 0; c < numCols; c++) {
      let h = '';
      if (headerRowIdx >= 0) {
        h = grid[headerRowIdx][c] || '';
        if (dataStartRow > headerRowIdx + 1 && grid[headerRowIdx + 1]) {
          const h2 = grid[headerRowIdx + 1][c] || '';
          if (h2 && h2 !== h) h = (h ? h + ' ' : '') + h2;
        }
      }
      headers.push(toArabicDigits(h).toLowerCase());
    }

    const sampleRows = grid.slice(dataStartRow, Math.min(grid.length, dataStartRow + 20))
      .filter(function (r) { return !isTotalOrJunkRow(r); });

    const serialCols = {};
    for (let c = 0; c < numCols; c++) {
      const h = headers[c];
      if (/^(ลำดับ|ที่|ลำดับที่|no\.?|#)$/.test(h.trim()) || (h.indexOf('ลำดับ') !== -1 && h.length <= 12)) {
        serialCols[c] = true;
        continue;
      }
      if (c === 0 && sampleRows.length >= 2) {
        let seqCount = 0;
        let nonEmptyCnt = 0;
        sampleRows.forEach(function (r) {
          const v = toArabicDigits(r[c] || '').replace(/\.$/, '').trim();
          if (!v) return;
          nonEmptyCnt++;
          if (/^\d{1,3}$/.test(v) && Number(v) >= 1 && Number(v) <= 500) seqCount++;
        });
        if (nonEmptyCnt >= 2 && (seqCount / nonEmptyCnt) >= 0.8) {
          const nums = sampleRows.map(function (r) { return Number(toArabicDigits(r[c] || '').replace(/\.$/, '').trim()); }).filter(function (n) { return !isNaN(n) && n > 0; });
          if (nums.length >= 2 && nums[0] === 1 && nums[1] === 2) {
            serialCols[c] = true;
          }
        }
      }
    }

    if (headerRowIdx >= 0) {
      const candidates = [];
      for (let c = 0; c < numCols; c++) {
        if (serialCols[c]) continue;
        const h = headers[c];
        if (!h) continue;
        targetCfg.columns.forEach(function (col) {
          const kws = COLUMN_MATCH_KEYWORDS[col.key] || [];
          let score = 0;
          kws.forEach(function (kw) {
            const lkw = kw.toLowerCase();
            if (h === lkw) score += 10;
            else if (h.indexOf(lkw) !== -1) score += Math.min(8, 2 + Math.floor(lkw.length / 2));
          });
          const cleanLbl = toArabicDigits(col.label || '').toLowerCase();
          if (cleanLbl && h.indexOf(cleanLbl.slice(0, 10)) !== -1) score += 6;
          if (score > 0) candidates.push({ c: c, key: col.key, score: score });
        });
      }
      candidates.sort(function (a, b) { return b.score - a.score; });
      candidates.forEach(function (item) {
        if (mapping[item.c] === '' && !usedKeys[item.key]) {
          mapping[item.c] = item.key;
          usedKeys[item.key] = true;
        }
      });
    }

    for (let c = 0; c < numCols; c++) {
      if (serialCols[c] || mapping[c] !== '') continue;
      const vals = sampleRows.map(function (r) { return toArabicDigits(r[c] || '').trim(); }).filter(Boolean);
      if (!vals.length) continue;

      const ratio = function (regex) {
        return vals.filter(function (v) { return regex.test(v); }).length / vals.length;
      };

      const phoneKey = targetCfg.columns.find(function (col) { return (col.type === 'phone' || col.key === 'phone' || col.key === 'contactPhone') && !usedKeys[col.key]; });
      if (phoneKey && ratio(/^(0[2-9]\d[\s\-]?\d{3}[\s\-]?\d{3,4}|[689]\d{8})$/) >= 0.4) {
        mapping[c] = phoneKey.key;
        usedKeys[phoneKey.key] = true;
        continue;
      }

      const stationCol = targetCfg.columns.find(function (col) { return col.key === 'station' && !usedKeys[col.key]; });
      if (stationCol && ratio(/(สน\.|สภ\.|สถานีตำรวจ)/) >= 0.4) {
        mapping[c] = stationCol.key;
        usedKeys[stationCol.key] = true;
        continue;
      }

      const divCol = targetCfg.columns.find(function (col) { return (col.type === 'division' || col.key === 'division') && !usedKeys[col.key]; });
      if (divCol && ratio(/(บก\.น\.|ภ\.จว\.|บก\.|ศฝร\.|กองบังคับการ)/) >= 0.4) {
        mapping[c] = divCol.key;
        usedKeys[divCol.key] = true;
        continue;
      }

      const selCol = targetCfg.columns.find(function (col) { return col.type === 'select' && !usedKeys[col.key]; });
      if (selCol && ratio(/(ดำเนินการแล้ว|อยู่ระหว่าง|ยังไม่ดำเนินการ|เสร็จสิ้น|^มี$|^ไม่มี$)/) >= 0.4) {
        mapping[c] = selCol.key;
        usedKeys[selCol.key] = true;
        continue;
      }
    }

    if (mapping.filter(Boolean).length === 0) {
      let targetIdx = 0;
      for (let c = 0; c < numCols && targetIdx < targetCfg.columns.length; c++) {
        if (serialCols[c]) continue;
        if (targetIdx === 0 && targetCfg.columns[0].key === 'division' && targetCfg.columns[1] && targetCfg.columns[1].key === 'station') {
          const vals = sampleRows.map(function (r) { return String(r[c] || ''); }).filter(Boolean);
          const looksLikeStation = vals.some(function (v) { return /(สน\.|สภ\.)/.test(v); }) && !vals.some(function (v) { return /(บก\.น\.|ภ\.จว\.)/.test(v); });
          if (looksLikeStation) targetIdx = 1;
        }
        mapping[c] = targetCfg.columns[targetIdx].key;
        usedKeys[targetCfg.columns[targetIdx].key] = true;
        targetIdx++;
      }
    }

    return mapping;
  }

  function isTotalOrJunkRow(row) {
    if (!Array.isArray(row)) return true;
    const nonEmpty = row.map(function (c) { return toArabicDigits(c).trim(); }).filter(Boolean);
    if (nonEmpty.length === 0) return true;

    const first = nonEmpty[0];
    const joined = nonEmpty.join(' ');
    if (/^(รวม|รวมทั้งสิ้น|รวมทั้งหมด|ยอดรวม|รวมยอด|total|grand\s*total)(\s|$|\(|:)/i.test(first)) return true;
    if (nonEmpty.length >= 2 && /^(รวม|รวมทั้งสิ้น|รวมทั้งหมด|ยอดรวม)(\s|$|\()/i.test(nonEmpty[1])) return true;
    if (/^(แบบรายงาน|เอกสาร\s*\d|ประจำปีงบประมาณ|หมายเหตุ\s*:|ลงชื่อ|ตรวจถูกต้อง|ผู้รายงาน|หน้า\s*\d)/i.test(first) && nonEmpty.length <= 2) return true;
    if (/^(\(?\d+\)?\s*){3,}$/.test(joined)) return true;
    return false;
  }

  function extractSectionDivisionFromRow(row, unitName) {
    const nonEmpty = row.map(function (c) { return toArabicDigits(c).trim(); }).filter(Boolean);
    if (nonEmpty.length === 0 || nonEmpty.length > 2) return '';

    const candidate = nonEmpty[0];
    if (/(สน\.|สภ\.)/.test(candidate)) return '';

    const knownDivs = safeGetDivisionsForUnit(unitName);
    for (let i = 0; i < knownDivs.length; i++) {
      if (candidate.indexOf(knownDivs[i]) !== -1) return knownDivs[i];
    }
    const mBkn = candidate.match(/บก\.?\s*น\.?\s*([1-9])/);
    if (mBkn) return 'บก.น.' + mBkn[1];
    const mPjv = candidate.match(/ภ\.?จว\.?\s*([ก-๙]+)/);
    if (mPjv) return 'ภ.จว.' + mPjv[1];
    return '';
  }

  function cleanValueForColumn(rawVal, colDef, unitName) {
    const str = toArabicDigits(cleanCellWhitespace(rawVal));
    if (!colDef) return { value: str, nonNumericGarbage: false };

    if (colDef.type === 'number' || colDef.type === 'decimal') {
      if (!str || /^[-–—]+$/.test(str) || /^(ไม่มี|ไม่ระบุ|n\/a)$/i.test(str)) {
        return { value: 0, nonNumericGarbage: false };
      }
      const m = str.replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
      if (!m) return { value: 0, nonNumericGarbage: true };
      const parsed = Number(m[0]);
      const val = (colDef.type === 'decimal')
        ? Math.max(0, Math.round(parsed * 100) / 100)
        : Math.max(0, Math.round(parsed));
      return { value: val, nonNumericGarbage: false };
    }

    if (colDef.type === 'phone' || colDef.key === 'phone' || colDef.key === 'contactPhone') {
      if (!str || /^[-–—]+$/.test(str)) return { value: '', nonNumericGarbage: false };
      const digitsOnly = str.replace(/[^\d]/g, '');
      if (/^[689]\d{8}$/.test(digitsOnly)) return { value: '0' + digitsOnly, nonNumericGarbage: false };
      if (/^2\d{7}$/.test(digitsOnly)) return { value: '0' + digitsOnly, nonNumericGarbage: false };
      return { value: str, nonNumericGarbage: false };
    }

    if (colDef.type === 'select' && Array.isArray(colDef.options) && colDef.options.length > 0) {
      if (!str) return { value: '', nonNumericGarbage: false };
      for (let i = 0; i < colDef.options.length; i++) {
        if (str === colDef.options[i]) return { value: colDef.options[i], nonNumericGarbage: false };
      }
      const low = str.toLowerCase();
      if (colDef.options.includes('มี') && colDef.options.includes('ไม่มี')) {
        if (/ไม่มี|ไม่|✗|×|^-$|^0$/.test(low)) return { value: 'ไม่มี', nonNumericGarbage: false };
        if (/มี|✓|✔|☑|^1$/.test(low)) return { value: 'มี', nonNumericGarbage: false };
      }
      if (/ยังไม่|ไม่ได้|ไม่ดำเนิน/.test(low)) {
        if (colDef.options.includes('ยังไม่ดำเนินการ')) return { value: 'ยังไม่ดำเนินการ', nonNumericGarbage: false };
        if (colDef.options.includes('อยู่ระหว่างดำเนินการ')) return { value: 'อยู่ระหว่างดำเนินการ', nonNumericGarbage: false };
      }
      if (/อยู่ระหว่าง|ระหว่าง|กำลัง|รอ/.test(low)) {
        if (colDef.options.includes('อยู่ระหว่างดำเนินการ')) return { value: 'อยู่ระหว่างดำเนินการ', nonNumericGarbage: false };
      }
      if (/ดำเนินการแล้ว|เสร็จสิ้น|เรียบร้อย|ออกคำสั่งแล้ว|แล้ว|✓|✔|☑/.test(low)) {
        if (colDef.options.includes('ดำเนินการแล้ว')) return { value: 'ดำเนินการแล้ว', nonNumericGarbage: false };
      }
      return { value: str, nonNumericGarbage: false };
    }

    if (colDef.type === 'division') {
      if (!str) return { value: '', nonNumericGarbage: false };
      const mBkn = str.match(/บก\.?\s*น\.?\s*([1-9])/);
      if (mBkn) return { value: 'บก.น.' + mBkn[1], nonNumericGarbage: false };
      const known = safeGetDivisionsForUnit(unitName);
      for (let i = 0; i < known.length; i++) {
        if (str === known[i] || str.replace(/\s+/g, '') === known[i].replace(/\s+/g, '')) {
          return { value: known[i], nonNumericGarbage: false };
        }
      }
      return { value: str, nonNumericGarbage: false };
    }

    return { value: str, nonNumericGarbage: false };
  }

  function getExistingRowsFromState(formKey, unitName, periodKey, subTable) {
    const st = safeState();
    const cfg = getImportTargetConfig(formKey, subTable);
    if (!cfg) return { rows: [], needsFetch: false };

    if (cfg.mode === 'LEGACY_TAMBON') {
      return { rows: (st.formTambonList && Array.isArray(st.formTambonList[unitName])) ? st.formTambonList[unitName].slice() : [], needsFetch: false };
    }
    if (cfg.mode === 'LEGACY_WORKGROUP') {
      return { rows: (st.formWorkgroupList && Array.isArray(st.formWorkgroupList[unitName])) ? st.formWorkgroupList[unitName].slice() : [], needsFetch: false };
    }
    if (cfg.mode === 'LEGACY_ROSTER') {
      return { rows: (st.form12Roster && Array.isArray(st.form12Roster[unitName])) ? st.form12Roster[unitName].slice() : [], needsFetch: false };
    }

    const schema = safeGetSchema(formKey);
    const pk = (schema && schema.periodMode === 'SEMI_ANNUAL') ? (periodKey || '6M') : 'INIT';
    const slotKey = formKey + '__' + pk;
    const cachedSlot = (st.projectDetailsCache && st.projectDetailsCache[slotKey]) ? st.projectDetailsCache[slotKey] : null;

    if (!cachedSlot) return { rows: [], needsFetch: safeIsGas() };
    const rec = cachedSlot[unitName];
    if (!rec || !rec.payload) return { rows: [], needsFetch: false };
    if (cfg.mode === 'PROJECT_DUAL_TABLE') {
      const prop = (cfg.subTable === 'secondary') ? 'secondaryRows' : 'primaryRows';
      return { rows: Array.isArray(rec.payload[prop]) ? rec.payload[prop].slice() : [], needsFetch: false };
    }
    return { rows: Array.isArray(rec.payload.rows) ? rec.payload.rows.slice() : [], needsFetch: false };
  }

  function refreshExistingRowsAsync() {
    const fk = SI.formKey;
    const u = SI.unitName;
    const pk = SI.periodKey;
    const stSub = SI.subTable;

    const info = getExistingRowsFromState(fk, u, pk, stSub);
    SI.existingRows = info.rows || [];

    if (!info.needsFetch) {
      SI.isLoadingExisting = false;
      analyzeAllParsedRows();
      renderWizardUI();
      return;
    }

    SI.isLoadingExisting = true;
    renderWizardUI();

    const schema = safeGetSchema(fk);
    const normPk = (schema && schema.periodMode === 'SEMI_ANNUAL') ? (pk || '6M') : 'INIT';
    const slotKey = fk + '__' + normPk;

    callGasPromise('getProjectFormDetails', fk, normPk)
      .then(function (loaded) {
        if (loaded && loaded.success && loaded.units) {
          const st = safeState();
          if (!st.projectDetailsCache) st.projectDetailsCache = {};
          st.projectDetailsCache[slotKey] = loaded.units;
        }
        if (SI.formKey === fk && SI.unitName === u && SI.periodKey === pk && SI.subTable === stSub) {
          SI.isLoadingExisting = false;
          const refreshed = getExistingRowsFromState(fk, u, pk, stSub);
          SI.existingRows = refreshed.rows || [];
          analyzeAllParsedRows();
          renderWizardUI();
        }
      })
      .catch(function () {
        SI.isLoadingExisting = false;
        analyzeAllParsedRows();
        renderWizardUI();
      });
  }

  function rebuildParsedRows() {
    const cfg = getImportTargetConfig(SI.formKey, SI.subTable);
    if (!cfg || !SI.rawGrid.length) {
      SI.parsedRows = [];
      return;
    }

    const colMapByKey = {};
    cfg.columns.forEach(function (c) { colMapByKey[c.key] = c; });

    const out = [];
    let currentSectionDiv = '';
    let lastValidDiv = '';

    for (let r = SI.dataStartRow; r < SI.rawGrid.length; r++) {
      const rawRow = SI.rawGrid[r];
      if (!Array.isArray(rawRow)) continue;

      if (cfg.hasDivisionCol) {
        const secDiv = extractSectionDivisionFromRow(rawRow, SI.unitName);
        if (secDiv) {
          currentSectionDiv = secDiv;
          lastValidDiv = secDiv;
          continue;
        }
      }

      if (SI.skipTotalRows && isTotalOrJunkRow(rawRow)) continue;

      const inputValues = {};
      const rawValues = {};
      const nonNumericFlags = {};

      cfg.columns.forEach(function (col) {
        inputValues[col.key] = (col.type === 'number' || col.type === 'decimal') ? 0 : '';
        rawValues[col.key] = '';
        nonNumericFlags[col.key] = false;
      });

      let hasAnyContent = false;
      SI.colMapping.forEach(function (targetKey, colIdx) {
        if (!targetKey || !colMapByKey[targetKey]) return;
        const rawCell = rawRow[colIdx] != null ? String(rawRow[colIdx]) : '';
        rawValues[targetKey] = rawCell;
        const res = cleanValueForColumn(rawCell, colMapByKey[targetKey], SI.unitName);
        inputValues[targetKey] = res.value;
        nonNumericFlags[targetKey] = res.nonNumericGarbage;
        if (res.value !== '' && res.value !== 0) hasAnyContent = true;
        if (res.nonNumericGarbage) hasAnyContent = true;
      });

      if (!hasAnyContent) continue;

      if (cfg.hasDivisionCol && cfg.divisionKey) {
        const dk = cfg.divisionKey;
        if (inputValues[dk]) {
          lastValidDiv = inputValues[dk];
        } else if (SI.bulkDivision) {
          inputValues[dk] = SI.bulkDivision;
        } else if (currentSectionDiv) {
          inputValues[dk] = currentSectionDiv;
        } else if (SI.autoFillDownDiv && lastValidDiv) {
          inputValues[dk] = lastValidDiv;
        }
      }

      const nonDivFilled = cfg.columns.some(function (col) {
        if (col.key === cfg.divisionKey) return false;
        const v = inputValues[col.key];
        return (v !== '' && v !== 0) || nonNumericFlags[col.key];
      });
      if (!nonDivFilled) continue;

      out.push({
        checked: true,
        rawRowNum: r + 1,
        rawValues: rawValues,
        nonNumericFlags: nonNumericFlags,
        inputValues: inputValues,
        effectiveValues: {},
        matchedIndex: -1,
        matchedRow: null,
        fuzzySuggestion: null,
        rowStatus: 'NEW',
        cellMeta: {},
        hasError: false,
        hasChanged: false,
        hasHint: false
      });
    }

    SI.parsedRows = out;
    SI.confirmRedPending = false;
    analyzeAllParsedRows();
  }

  function buildExactMatchKey(obj, matchKeys) {
    if (!matchKeys || !matchKeys.length) return '';
    const parts = matchKeys.map(function (k) { return normKeyStr(obj[k]); });
    if (parts.every(function (p) { return !p; })) return '';
    return parts.join('|');
  }

  function analyzeAllParsedRows() {
    const cfg = getImportTargetConfig(SI.formKey, SI.subTable);
    if (!cfg) return;

    const existing = Array.isArray(SI.existingRows) ? SI.existingRows : [];
    const mappedKeySet = {};
    SI.colMapping.forEach(function (k) { if (k) mappedKeySet[k] = true; });
    if (cfg.hasDivisionCol && cfg.divisionKey && (SI.bulkDivision || SI.autoFillDownDiv)) {
      mappedKeySet[cfg.divisionKey] = true;
    }

    const exactIndex = {};
    const stationOnlyIndex = {};
    const fuzzyPrimaryIndex = {};

    existing.forEach(function (exRow, idx) {
      const ek = buildExactMatchKey(exRow, cfg.matchKeys);
      if (ek && exactIndex[ek] === undefined) exactIndex[ek] = idx;

      if (cfg.matchKeys.includes('station')) {
        const stNorm = normKeyStr(exRow.station);
        if (stNorm && stationOnlyIndex[stNorm] === undefined) stationOnlyIndex[stNorm] = idx;
      }

      if (cfg.primaryDisplayKey) {
        const rawP = exRow[cfg.primaryDisplayKey];
        const fz = (cfg.primaryDisplayKey === 'station') ? stripStationPrefix(rawP) : normKeyStr(rawP);
        if (fz && fz.length >= 2 && fuzzyPrimaryIndex[fz] === undefined) {
          fuzzyPrimaryIndex[fz] = idx;
        }
      }
    });

    const seenInFile = {};

    SI.parsedRows.forEach(function (rowObj, rIdx) {
      const inp = rowObj.inputValues;
      const cellMeta = {};
      const effective = {};
      let matchedIndex = -1;
      let fuzzySuggestion = null;

      const ek = buildExactMatchKey(inp, cfg.matchKeys);
      if (ek && exactIndex[ek] !== undefined) {
        matchedIndex = exactIndex[ek];
      } else if (cfg.matchKeys.includes('station') && inp.station) {
        const stNorm = normKeyStr(inp.station);
        if (!inp.division && stNorm && stationOnlyIndex[stNorm] !== undefined) {
          matchedIndex = stationOnlyIndex[stNorm];
        }
      }

      if (matchedIndex === -1 && cfg.primaryDisplayKey && inp[cfg.primaryDisplayKey]) {
        const fz = (cfg.primaryDisplayKey === 'station')
          ? stripStationPrefix(inp[cfg.primaryDisplayKey])
          : normKeyStr(inp[cfg.primaryDisplayKey]);
        if (fz && fz.length >= 2 && fuzzyPrimaryIndex[fz] !== undefined) {
          const exIdx = fuzzyPrimaryIndex[fz];
          const exRow = existing[exIdx];
          fuzzySuggestion = {
            existingIndex: exIdx,
            existingRow: exRow,
            key: cfg.primaryDisplayKey,
            suggestedText: exRow[cfg.primaryDisplayKey] || '',
            suggestedDivision: cfg.divisionKey ? (exRow[cfg.divisionKey] || '') : ''
          };
        }
      }

      const matchedRow = (matchedIndex >= 0) ? existing[matchedIndex] : null;
      rowObj.matchedIndex = matchedIndex;
      rowObj.matchedRow = matchedRow;
      rowObj.fuzzySuggestion = fuzzySuggestion;

      let hasError = false;
      let hasChanged = false;
      let hasHint = false;

      cfg.columns.forEach(function (col) {
        const k = col.key;
        const isNum = (col.type === 'number' || col.type === 'decimal');
        const inVal = inp[k];
        const hasOld = Boolean(matchedRow);
        const oldVal = hasOld
          ? (isNum ? (Number(matchedRow[k]) || 0) : String(matchedRow[k] == null ? '' : matchedRow[k]).trim())
          : (isNum ? 0 : '');

        let effVal = inVal;
        let preservedUnmapped = false;

        if (hasOld && SI.importMode === 'SUM') {
          if (isNum) {
            const sumRaw = oldVal + (Number(inVal) || 0);
            effVal = (col.type === 'decimal') ? Math.round(sumRaw * 100) / 100 : Math.round(sumRaw);
          } else {
            effVal = (inVal !== '' && inVal != null) ? inVal : oldVal;
            if (!inVal && oldVal) preservedUnmapped = true;
          }
        } else if (hasOld && SI.importMode === 'UPDATE') {
          if (!mappedKeySet[k] && (oldVal !== '' && oldVal !== 0)) {
            effVal = oldVal;
            preservedUnmapped = true;
          } else if (k === cfg.divisionKey && !inVal && oldVal) {
            effVal = oldVal;
            preservedUnmapped = true;
          }
        }

        effective[k] = effVal;

        let level = 'NORMAL';
        let message = '';
        let actionType = '';

        // 🔴 ERROR
        if (cfg.requiredKeys.includes(k) && String(effVal == null ? '' : effVal).trim() === '') {
          level = 'ERROR';
          message = '⚠️ ต้องระบุ ' + col.label;
        } else if (col.type === 'select' && Array.isArray(col.options) && inVal && !col.options.includes(String(inVal))) {
          level = 'ERROR';
          message = '⚠️ ไม่ตรงตัวเลือก (' + String(inVal).slice(0, 22) + ')';
        } else if (isNum && rowObj.nonNumericFlags && rowObj.nonNumericFlags[k]) {
          level = 'ERROR';
          message = '⚠️ ต้นฉบับไม่ใช่ตัวเลข: "' + String(rowObj.rawValues[k] || '').slice(0, 18) + '"';
        } else if (fuzzySuggestion && k === cfg.primaryDisplayKey && SI.importMode !== 'REPLACE') {
          level = 'ERROR';
          message = '⚠️ คล้ายของเดิม: "' + fuzzySuggestion.suggestedText + '"';
          actionType = 'APPLY_FUZZY';
        }

        if (level !== 'ERROR' && k === cfg.primaryDisplayKey && ek) {
          if (seenInFile[ek] !== undefined) {
            level = 'ERROR';
            message = '⚠️ ซ้ำกับแถวที่ #' + (seenInFile[ek] + 1) + ' ในไฟล์นี้';
          }
        }

        // 🟡 CHANGED
        if (level === 'NORMAL' && hasOld && !preservedUnmapped) {
          const changed = isNum
            ? (Number(effVal) !== Number(oldVal))
            : (String(effVal || '').trim() !== String(oldVal || '').trim());

          if (changed) {
            level = 'CHANGED';
            if (SI.importMode === 'SUM' && isNum) {
              message = 'เดิม ' + Number(oldVal).toLocaleString() + ' + ' + Number(inVal).toLocaleString() + ' = ' + Number(effVal).toLocaleString();
            } else {
              const oldDisp = (oldVal === '' || oldVal == null) ? '(ว่าง)' : (isNum ? Number(oldVal).toLocaleString() : String(oldVal).slice(0, 24));
              message = 'เดิม: ' + oldDisp;
            }
          }
        } else if (level === 'NORMAL' && preservedUnmapped) {
          message = 'คงค่าเดิมจากระบบ';
        }

        // 〰️ HINT
        if (level === 'NORMAL') {
          if (col.type === 'phone' || k === 'phone' || k === 'contactPhone') {
            const pStr = String(effVal || '').trim();
            const digits = pStr.replace(/[^\d]/g, '');
            if (pStr && (digits.length < 9 || digits.length > 10)) {
              level = 'HINT';
              message = 'ℹ️ เบอร์โทรมี ' + digits.length + ' หลัก';
            } else if (!pStr && cfg.statusDoneKey && String(inp[cfg.statusDoneKey] || '').indexOf('ดำเนินการแล้ว') !== -1) {
              level = 'HINT';
              message = 'ℹ️ ยังไม่ระบุเบอร์โทร';
            }
          } else if (
            cfg.statusDoneKey &&
            cfg.hintZeroWhenDoneKeys.includes(k) &&
            String(inp[cfg.statusDoneKey] || '').indexOf('ดำเนินการแล้ว') !== -1 &&
            Number(effVal) === 0
          ) {
            level = 'HINT';
            message = 'ℹ️ ดำเนินการแล้วแต่ยอดเป็น 0';
          }
        }

        if (level === 'ERROR') hasError = true;
        if (level === 'CHANGED') hasChanged = true;
        if (level === 'HINT') hasHint = true;

        cellMeta[k] = { level: level, message: message, actionType: actionType, preservedUnmapped: preservedUnmapped };
      });

      if (ek && seenInFile[ek] === undefined) seenInFile[ek] = rIdx;

      rowObj.effectiveValues = effective;
      rowObj.cellMeta = cellMeta;
      rowObj.hasError = hasError;
      rowObj.hasChanged = hasChanged;
      rowObj.hasHint = hasHint;

      if (hasError) rowObj.rowStatus = 'ERROR';
      else if (!matchedRow) rowObj.rowStatus = 'NEW';
      else if (hasChanged) rowObj.rowStatus = 'UPDATED';
      else rowObj.rowStatus = 'SAME';
    });
  }

  // ==========================================================================
  // 6. สร้าง Modal รูปแบบ A: Wizard ทีละขั้น (1 → 2 → 3)
  // ==========================================================================
  function ensureModalMounted() {
    const existingEl = document.getElementById('smartImportModal');
    if (SI.modalMounted && existingEl) return;
    if (existingEl) existingEl.remove();

    const wrapper = document.createElement('div');
    wrapper.innerHTML = `
      <div id="smartImportModal" class="fixed inset-0 z-50 hidden items-center justify-center p-2 sm:p-4 bg-slate-900/70">
        <div class="bg-white rounded-2xl max-w-[1360px] w-full shadow-2xl overflow-hidden flex flex-col max-h-[94vh] animate-fade-in">

          <!-- หัว Modal + แถบ 3 ขั้นตอน (Stepper 1 → 2 → 3) -->
          <div class="bg-navy-900 text-white px-5 py-3.5 shrink-0 space-y-3">
            <div class="flex items-center justify-between gap-3">
              <div class="flex flex-wrap items-center gap-2">
                <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-400 text-navy-900">WIZARD 1→2→3</span>
                <h3 class="text-sm sm:text-base font-extrabold">⚡ นำเข้าข้อมูลจากไฟล์ / ตารางลงแบบฟอร์ม</h3>
              </div>
              <button type="button" onclick="closeSmartImportModal()"
                class="p-1.5 rounded-lg hover:bg-white/15 text-xl leading-none">&times;</button>
            </div>

            <!-- แถบขั้นบันได 3 ขั้น -->
            <div class="grid grid-cols-3 gap-2 text-xs">
              <button type="button" id="siStepTab-1" onclick="SmartImport.goToStep(1)"
                class="flex items-center gap-2 px-3 py-2 rounded-xl border text-left transition">
                <span id="siStepNum-1" class="w-6 h-6 rounded-full flex items-center justify-center font-extrabold text-xs shrink-0">1</span>
                <div class="min-w-0">
                  <p class="font-extrabold truncate">เลือกต้นทาง &amp; ฟอร์ม</p>
                  <p class="text-[10px] opacity-80 truncate">ไฟล์ Excel หรือวาง Ctrl+V</p>
                </div>
              </button>
              <button type="button" id="siStepTab-2" onclick="SmartImport.goToStep(2)"
                class="flex items-center gap-2 px-3 py-2 rounded-xl border text-left transition">
                <span id="siStepNum-2" class="w-6 h-6 rounded-full flex items-center justify-center font-extrabold text-xs shrink-0">2</span>
                <div class="min-w-0">
                  <p class="font-extrabold truncate">เลือกรูปแบบบันทึก</p>
                  <p class="text-[10px] opacity-80 truncate">อัปเดต / บวกเลข / แทนที่</p>
                </div>
              </button>
              <button type="button" id="siStepTab-3" onclick="SmartImport.goToStep(3)"
                class="flex items-center gap-2 px-3 py-2 rounded-xl border text-left transition">
                <span id="siStepNum-3" class="w-6 h-6 rounded-full flex items-center justify-center font-extrabold text-xs shrink-0">3</span>
                <div class="min-w-0">
                  <p class="font-extrabold truncate">ตรวจสี &amp; กดบันทึก</p>
                  <p class="text-[10px] opacity-80 truncate">เช็กแดง/เหลืองก่อนลงชีต</p>
                </div>
              </button>
            </div>
          </div>

          <!-- เนื้อหาของแต่ละขั้น (โชว์ทีละขั้น ไม่รก) -->
          <div class="p-4 sm:p-5 overflow-y-auto custom-scroll flex-1 bg-slate-50 space-y-4 text-xs">

            <div id="siInlineAlert" class="hidden px-3.5 py-2.5 rounded-xl border font-bold"></div>

            <!-- ==================== ขั้นที่ 1: เลือกต้นทาง & ปลายทาง ==================== -->
            <div id="siStepPane-1" class="space-y-4">
              <!-- การ์ด 1A: ปลายทางที่จะเอาข้อมูลไปลง -->
              <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <h4 class="text-sm font-extrabold text-navy-900">📌 ต้องการนำข้อมูลไปลงที่แบบฟอร์มและหน่วยใด?</h4>
                  <span class="text-[11px] text-slate-500">ระบบเดาให้อัตโนมัติ เปลี่ยนได้ถ้าไม่ตรง</span>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
                  <div class="lg:col-span-5">
                    <label class="block text-[11px] font-bold text-slate-600 mb-1">แบบฟอร์มปลายทาง</label>
                    <select id="siFormSelect" onchange="SmartImport.onTargetChanged()"
                      class="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-navy-900 bg-white outline-none focus:ring-2 focus:ring-navy-600"></select>
                  </div>
                  <div class="lg:col-span-3">
                    <label class="block text-[11px] font-bold text-slate-600 mb-1">กองบัญชาการ / หน่วย</label>
                    <select id="siUnitSelect" onchange="SmartImport.onUnitChanged()"
                      class="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-navy-900 bg-amber-50 outline-none focus:ring-2 focus:ring-navy-600"></select>
                  </div>
                  <div id="siPeriodWrap" class="hidden lg:col-span-2">
                    <label class="block text-[11px] font-bold text-slate-600 mb-1">รอบรายงาน</label>
                    <select id="siPeriodSelect" onchange="SmartImport.onPeriodChanged()"
                      class="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-indigo-900 bg-indigo-50 outline-none">
                      <option value="6M">รอบ 6 เดือน</option>
                      <option value="12M">รอบ 12 เดือน</option>
                    </select>
                  </div>
                  <div id="siSubTableWrap" class="hidden lg:col-span-2">
                    <label class="block text-[11px] font-bold text-slate-600 mb-1">ตารางย่อย</label>
                    <select id="siSubTableSelect" onchange="SmartImport.onSubTableChanged()"
                      class="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-navy-900 bg-white outline-none">
                      <option value="primary">ตาราง 1: ตร.เกษียณฯ</option>
                      <option value="secondary">ตาราง 2: ภาคีเครือข่ายฯ</option>
                    </select>
                  </div>
                  <div class="lg:col-span-4">
                    <label class="block text-[11px] font-bold text-slate-600 mb-1">ข้อความรอบการรายงาน (แสดงบนหัวชีต)</label>
                    <input id="siReportPeriodInput" type="text" placeholder="เช่น ประจำปีงบประมาณ 2570"
                      class="w-full px-3 py-2 rounded-xl border border-slate-300 font-medium text-slate-800 bg-white outline-none focus:ring-2 focus:ring-navy-600" />
                  </div>
                </div>
              </div>

              <!-- การ์ด 1B: เลือกต้นทางข้อมูล -->
              <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <h4 class="text-sm font-extrabold text-navy-900">📂 ดึงข้อมูลจากที่ไหน?</h4>
                  <div class="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                    <button type="button" id="siSrcBtn-EXCEL" onclick="SmartImport.switchSource('EXCEL')"
                      class="px-3 py-1.5 rounded-lg text-xs font-bold transition">📊 ไฟล์ Excel ที่เปิดอยู่</button>
                    <button type="button" id="siSrcBtn-PASTE" onclick="SmartImport.switchSource('PASTE')"
                      class="px-3 py-1.5 rounded-lg text-xs font-bold transition">📋 วางด้วย Ctrl+V</button>
                    <button type="button" id="siSrcBtn-LOCAL_XLSX" onclick="SmartImport.switchSource('LOCAL_XLSX')"
                      class="px-3 py-1.5 rounded-lg text-xs font-bold transition">📁 เปิดไฟล์จากเครื่อง</button>
                  </div>
                </div>

                <!-- โหมด EXCEL จากพรีวิว -->
                <div id="siPane-EXCEL" class="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div class="space-y-0.5 min-w-0">
                    <p id="siExcelFileLabel" class="text-xs sm:text-sm font-extrabold text-navy-900 truncate">-</p>
                    <p class="text-[11px] text-slate-600">เลือกชีตที่มีตารางข้อมูลของหน่วย หากใช่ชีตนี้แล้วกด <b>"ถัดไป →"</b> ด้านล่างได้เลย</p>
                  </div>
                  <div class="flex items-center gap-2 shrink-0">
                    <label class="font-bold text-navy-900">ชีต:</label>
                    <select id="siSheetSelect" onchange="SmartImport.onSheetChanged(this.value)"
                      class="px-3 py-2 rounded-xl border border-blue-300 font-bold text-navy-900 bg-white outline-none"></select>
                  </div>
                </div>

                <!-- โหมด PASTE (Ctrl+V) -->
                <div id="siPane-PASTE" class="hidden space-y-2">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <p class="text-[11px] text-slate-600">ลากคลุมตารางใน Excel / Word / PDF แล้วกด <b>Ctrl+V</b> วางในกล่องนี้ได้เลย (รองรับ <b>Alt+Enter</b>)</p>
                    <button type="button" onclick="SmartImport.clearPasteBox()"
                      class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold transition">ล้างกล่อง</button>
                  </div>
                  <textarea id="siPasteTextarea" rows="6"
                    oninput="SmartImport.onPasteInputDebounced()"
                    placeholder="คลิกที่นี่แล้วกด Ctrl+V เพื่อวางตารางข้อมูล..."
                    class="w-full p-3 rounded-xl border-2 border-dashed border-navy-600/40 bg-slate-50 focus:bg-white focus:border-navy-600 font-mono text-xs outline-none transition"></textarea>
                </div>

                <!-- โหมดเปิดไฟล์จากเครื่อง -->
                <div id="siPane-LOCAL_XLSX" class="hidden p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <p id="siLocalFileLabel" class="text-xs font-bold text-slate-700">เลือกไฟล์ Excel (.xlsx / .xls / .csv) จากเครื่องของท่าน</p>
                  <div class="flex flex-wrap items-center gap-2">
                    <input id="siLocalFileInput" type="file" accept=".xlsx,.xls,.xlsm,.csv"
                      onchange="SmartImport.onLocalFileSelected(event)"
                      class="text-xs file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-navy-700 file:text-white hover:file:bg-navy-800 cursor-pointer" />
                    <select id="siLocalSheetSelect" onchange="SmartImport.onSheetChanged(this.value)"
                      class="hidden px-3 py-1.5 rounded-xl border border-slate-300 font-bold text-navy-900 bg-white outline-none"></select>
                  </div>
                </div>

                <!-- แถบสถานะการอ่านเบื้องต้นในขั้นที่ 1 -->
                <div id="siStep1ReadSummary" class="px-3.5 py-2.5 rounded-xl bg-slate-100 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-700">
                  <span>รอรับข้อมูลตาราง...</span>
                </div>
              </div>
            </div>

            <!-- ==================== ขั้นที่ 2: เลือกรูปแบบการบันทึก ==================== -->
            <div id="siStepPane-2" class="hidden space-y-4">
              <!-- แถบสรุปบริบท 1 บรรทัด -->
              <div id="siStep2ContextBanner" class="px-4 py-3 rounded-2xl bg-blue-50 border border-blue-200 flex flex-wrap items-center justify-between gap-2 text-xs text-navy-900 font-bold">
                <span>-</span>
              </div>

              <!-- 3 การ์ดใหญ่เลือกรูปแบบการบันทึก -->
              <div class="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-3">
                <h4 class="text-sm sm:text-base font-extrabold text-navy-900">เลือกวิธีนำข้อมูลชุดนี้ไปรวมกับข้อมูลเดิมในระบบ:</h4>

                <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <button type="button" id="siModeCard-UPDATE" onclick="SmartImport.setImportMode('UPDATE')"
                    class="text-left p-4 rounded-2xl border-2 transition space-y-1.5">
                    <div class="flex items-center justify-between gap-2">
                      <span class="font-extrabold text-sm">🔄 อัปเดตข้อมูล</span>
                      <span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">ใช้บ่อยสุด</span>
                    </div>
                    <p class="text-xs text-slate-600 leading-relaxed">
                      <b>หน่วยไหนมีอยู่แล้ว</b> &rarr; แก้ทับให้เป็นค่าล่าสุด<br/>
                      <b>หน่วยไหนยังไม่มี</b> &rarr; เพิ่มแถวใหม่ต่อท้าย<br/>
                      <span class="text-emerald-700 font-semibold">(ข้อมูล บก. อื่นในระบบจะไม่หาย)</span>
                    </p>
                  </button>

                  <button type="button" id="siModeCard-SUM" onclick="SmartImport.setImportMode('SUM')"
                    class="text-left p-4 rounded-2xl border-2 transition space-y-1.5">
                    <div class="flex items-center justify-between gap-2">
                      <span class="font-extrabold text-sm">➕ บวกเลขสะสมเพิ่ม</span>
                      <span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-extrabold">บวกยอด</span>
                    </div>
                    <p class="text-xs text-slate-600 leading-relaxed">
                      <b>หน่วยไหนมีอยู่แล้ว</b> &rarr; เอาตัวเลขใหม่บวกเพิ่มจากของเดิม<br/>
                      <b>หน่วยไหนยังไม่มี</b> &rarr; เพิ่มแถวใหม่ต่อท้าย<br/>
                      <span class="text-amber-800 font-semibold">(แสดงสมการ เดิม + ใหม่ = รวม ในขั้นถัดไป)</span>
                    </p>
                  </button>

                  <button type="button" id="siModeCard-REPLACE" onclick="SmartImport.setImportMode('REPLACE')"
                    class="text-left p-4 rounded-2xl border-2 transition space-y-1.5">
                    <div class="flex items-center justify-between gap-2">
                      <span class="font-extrabold text-sm">🗑️ แทนที่ทั้งหมด</span>
                      <span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-extrabold">ล้างของเดิม</span>
                    </div>
                    <p class="text-xs text-slate-600 leading-relaxed">
                      <b>ลบข้อมูลเดิมทั้งหมดของ บช. นี้ทิ้ง</b> แล้วใช้ชุดใหม่นี้แทนทั้งหมด<br/>
                      <span class="text-rose-700 font-semibold">(ใช้เฉพาะเมื่อหน่วยส่งไฟล์ครบทุก บก. มาใหม่)</span>
                    </p>
                  </button>
                </div>

                <!-- คำเตือนเฉพาะเมื่อเลือกโหมด REPLACE -->
                <div id="siReplaceWarningBar" class="hidden px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 font-bold text-xs"></div>

                <!-- สรุปตัวอย่างผลลัพธ์ล่วงหน้าของโหมดที่เลือก -->
                <div id="siStep2ImpactPreview" class="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 font-semibold"></div>
              </div>

              <!-- การ์ดถาม บก./ภ.จว. แบบมีเงื่อนไข (โชว์เด่นเฉพาะเมื่อไฟล์ไม่มีคอลัมน์ บก./ภ.จว.) -->
              <div id="siStep2DivisionCard" class="hidden bg-amber-50 rounded-2xl border-2 border-amber-300 p-4 space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 class="text-sm font-extrabold text-amber-950">🏛️ พบแถวที่ยังไม่ได้ระบุ "บก./ภ.จว." (<span id="siMissingDivCount">0</span> แถว)</h4>
                    <p class="text-xs text-amber-900">ไฟล์นี้อาจไม่ได้ใส่คอลัมน์ บก. มาในตาราง — เลือกชื่อ บก./ภ.จว. ด้านล่าง 1 ครั้ง ระบบจะเติมให้ครบทุกแถวทันที</p>
                  </div>
                </div>
                <div class="flex flex-wrap items-center gap-2 pt-1">
                  <input id="siBulkDivisionInput" list="siBulkDivDatalist" type="text"
                    oninput="SmartImport.onBulkDivisionChanged(this.value)"
                    placeholder="พิมพ์หรือเลือก เช่น บก.น.1 / ภ.จว.ชลบุรี"
                    class="px-3 py-2 rounded-xl border border-amber-400 bg-white font-bold text-navy-900 w-64 outline-none focus:ring-2 focus:ring-amber-400" />
                  <datalist id="siBulkDivDatalist"></datalist>
                  <button type="button" onclick="SmartImport.applyBulkDivisionToAllRows()"
                    class="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold shadow-xs transition">
                    เติม บก. นี้ให้ครบทุกแถว
                  </button>
                </div>
              </div>
            </div>

            <!-- ==================== ขั้นที่ 3: ตรวจสี & กดบันทึก ==================== -->
            <div id="siStepPane-3" class="hidden space-y-3">
              <!-- แถบสรุปการตั้งค่าแบบกระชับ + ปุ่มกางแผงปรับคอลัมน์กรณีไฟล์เพี้ยน -->
              <div class="bg-white rounded-xl border border-slate-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div id="siStep3SummaryBar" class="text-xs font-bold text-navy-900">-</div>
                <button id="siToggleMapperBtn" type="button" onclick="SmartImport.toggleMapperExpanded()"
                  class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-navy-900 border border-slate-300 text-[11px] font-bold transition">
                  ⚙️ คอลัมน์ไม่ตรง? กดปรับตรงนี้
                </button>
              </div>

              <!-- แผงปรับคอลัมน์ (ซ่อนไว้เป็นค่าเริ่มต้น กางเฉพาะตอนกดปุ่มหรือจับคู่ไม่ได้) -->
              <div id="siAdvancedPanel" class="hidden bg-indigo-50/50 rounded-xl border border-indigo-200 p-3.5 space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div class="flex flex-wrap items-center gap-3">
                    <div class="flex items-center gap-1.5">
                      <span class="font-bold text-slate-700">เริ่มอ่านตั้งแต่แถวที่:</span>
                      <input id="siDataStartRowInput" type="number" min="1" value="2"
                        onchange="SmartImport.onDataStartRowChanged(this.value)"
                        class="w-16 px-2 py-1 rounded-lg border border-slate-300 font-bold text-center bg-white outline-none" />
                    </div>
                    <label class="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer select-none">
                      <input id="siAutoFillDownChk" type="checkbox" checked onchange="SmartImport.onOptionToggle()" class="rounded border-slate-300 text-navy-700" />
                      <span>เติมชื่อ บก. จากแถวบนลงแถวว่าง</span>
                    </label>
                    <label class="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer select-none">
                      <input id="siSkipTotalChk" type="checkbox" checked onchange="SmartImport.onOptionToggle()" class="rounded border-slate-300 text-navy-700" />
                      <span>ข้ามแถว "รวม / รวมทั้งสิ้น"</span>
                    </label>
                  </div>
                  <button type="button" onclick="SmartImport.autoRemapColumns()"
                    class="px-2.5 py-1 rounded-lg bg-white hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold transition">
                    ✨ เดาคอลัมน์ใหม่อัตโนมัติ
                  </button>
                </div>
                <div id="siMapperGrid" class="flex flex-wrap gap-2"></div>
              </div>

              <!-- ตารางพรีวิวเทียบสี -->
              <div class="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                <div class="px-4 py-2.5 bg-navy-800 text-white flex flex-wrap items-center justify-between gap-2">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="font-bold text-xs sm:text-sm">ตารางตรวจสอบข้อมูลก่อนบันทึก (คลิกแก้ในช่องได้ทันที)</span>
                    <span id="siRowCountBadge" class="px-2 py-0.5 rounded-full bg-amber-400 text-navy-900 text-[11px] font-extrabold">0 แถว</span>
                  </div>
                  <div id="siQuickSumBadge" class="text-[11px] text-emerald-200 font-bold"></div>
                </div>

                <div class="px-3.5 py-2 bg-slate-100/90 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div id="siFilterPillsBar" class="flex flex-wrap items-center gap-1.5"></div>
                  <div class="flex flex-wrap items-center gap-2 text-[10px] font-bold text-slate-600">
                    <span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded bg-rose-500 inline-block"></span> ผิดปกติ</span>
                    <span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded bg-amber-400 inline-block"></span> อัปเดต/บวกเพิ่ม</span>
                    <span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded bg-emerald-500 inline-block"></span> รายการใหม่</span>
                    <span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded border border-dashed border-orange-500 bg-orange-50 inline-block"></span> ข้อสังเกตเสริม</span>
                  </div>
                </div>

                <div id="siPreviewTableWrap" class="overflow-x-auto max-h-[380px] custom-scroll"></div>
              </div>

              <!-- ตัวเลือกเปลี่ยนสถานะไฟล์ต้นทางเป็น "บันทึกแล้ว" อัตโนมัติ -->
              <div id="siAutoMarkFileWrap" class="hidden px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2">
                <label class="inline-flex items-center gap-2 text-xs font-bold text-emerald-900 cursor-pointer select-none">
                  <input id="siAutoMarkFileChk" type="checkbox" checked onchange="SmartImport.onAutoMarkToggle(this.checked)"
                    class="w-4 h-4 rounded border-emerald-400 text-emerald-600 focus:ring-emerald-500" />
                  <span>✅ เมื่อบันทึกสำเร็จ ให้เปลี่ยนสถานะไฟล์ต้นทาง (<b id="siAutoMarkFileName">-</b>) เป็น <b>"บันทึกลงฟอร์มแล้ว"</b> อัตโนมัติ</span>
                </label>
              </div>
            </div>
          </div>

          <!-- แถบปุ่มนำทางด้านล่างของ Wizard -->
          <div class="px-5 py-3.5 bg-white border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
            <div id="siFooterSummary" class="text-[11px] text-slate-600 font-medium"></div>
            <div class="flex flex-wrap items-center justify-end gap-2">
              <button id="siPrevBtn" type="button" onclick="SmartImport.prevStep()"
                class="hidden px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-navy-900 border border-slate-300 transition">
                &larr; ย้อนกลับ
              </button>
              <button type="button" onclick="closeSmartImportModal()"
                class="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-600 transition">
                ยกเลิก
              </button>
              <button id="siNextBtn" type="button" onclick="SmartImport.nextStep()"
                class="px-5 py-2 rounded-xl text-xs font-extrabold bg-navy-700 hover:bg-navy-800 text-white shadow-sm transition disabled:opacity-40 disabled:cursor-not-allowed">
                ถัดไป &rarr;
              </button>
              <button id="siConfirmImportBtn" type="button" onclick="SmartImport.executeImport()" disabled
                class="hidden px-5 py-2 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition disabled:opacity-50 disabled:cursor-not-allowed">
                ✅ ยืนยันนำเข้าและบันทึกลงระบบ
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(wrapper.firstElementChild);
    SI.modalMounted = true;
  }

  function showInlineAlert(type, msg) {
    const el = document.getElementById('siInlineAlert');
    if (!el) return;
    if (!msg) {
      el.classList.add('hidden');
      return;
    }
    const styles = {
      success: 'bg-emerald-50 border-emerald-300 text-emerald-900',
      error:   'bg-rose-50 border-rose-300 text-rose-900',
      warning: 'bg-amber-50 border-amber-300 text-amber-900',
      info:    'bg-blue-50 border-blue-200 text-navy-900'
    };
    el.className = 'px-3.5 py-2.5 rounded-xl border font-bold ' + (styles[type] || styles.info);
    el.textContent = msg;
    el.classList.remove('hidden');
  }

  function populateFormAndUnitSelects() {
    const formSel = document.getElementById('siFormSelect');
    if (formSel) {
      const keys = getSupportedImportFormKeys();
      formSel.innerHTML = keys.map(function (fk) {
        const sc = safeGetSchema(fk);
        return '<option value="' + escHtml(fk) + '">' + escHtml(sc ? (sc.short || sc.title) : fk) + '</option>';
      }).join('');
      if (!keys.includes(SI.formKey) && keys.length > 0) SI.formKey = keys[0];
      formSel.value = SI.formKey;
    }

    const schema = safeGetSchema(SI.formKey);
    const periodWrap = document.getElementById('siPeriodWrap');
    if (periodWrap) periodWrap.classList.toggle('hidden', !(schema && schema.periodMode === 'SEMI_ANNUAL'));
    const periodSel = document.getElementById('siPeriodSelect');
    if (periodSel) periodSel.value = SI.periodKey || '6M';

    const subWrap = document.getElementById('siSubTableWrap');
    if (subWrap) subWrap.classList.toggle('hidden', !(schema && schema.detailMode === 'DUAL_TABLE'));
    const subSel = document.getElementById('siSubTableSelect');
    if (subSel) subSel.value = SI.subTable || 'primary';

    const unitSel = document.getElementById('siUnitSelect');
    const units = safeGetTargetUnits(SI.formKey);
    if (unitSel) {
      unitSel.innerHTML = units.map(function (u) {
        return '<option value="' + escHtml(u) + '">' + escHtml(u) + '</option>';
      }).join('');
      if (!units.includes(SI.unitName) && units.length > 0) SI.unitName = units[0];
      unitSel.value = SI.unitName;
    }

    populateBulkDivisionDatalist();
  }

  function populateBulkDivisionDatalist() {
    const dl = document.getElementById('siBulkDivDatalist');
    if (!dl) return;
    const divs = safeGetDivisionsForUnit(SI.unitName);
    dl.innerHTML = divs.map(function (d) {
      return '<option value="' + escHtml(d) + '"></option>';
    }).join('');
  }

  function updateSourceButtonsUI() {
    ['EXCEL', 'PASTE', 'LOCAL_XLSX'].forEach(function (mode) {
      const btn = document.getElementById('siSrcBtn-' + mode);
      const pane = document.getElementById('siPane-' + mode);
      const active = (SI.sourceMode === mode);
      if (btn) {
        btn.className = active
          ? 'px-3 py-1.5 rounded-lg text-xs font-extrabold bg-navy-700 text-white shadow-2xs transition'
          : 'px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:bg-white transition';
      }
      if (pane) pane.classList.toggle('hidden', !active);
    });
  }

  function populateSheetDropdowns() {
    const names = (SI.workbook && Array.isArray(SI.workbook.SheetNames)) ? SI.workbook.SheetNames : [];
    const optsHtml = names.map(function (nm, idx) {
      return '<option value="' + idx + '">' + escHtml((idx + 1) + '. ' + nm) + '</option>';
    }).join('');

    const s1 = document.getElementById('siSheetSelect');
    if (s1) {
      s1.innerHTML = optsHtml || '<option value="0">(ไม่มีชีต Excel)</option>';
      s1.value = String(Math.min(SI.sheetIndex, Math.max(0, names.length - 1)));
    }
    const s2 = document.getElementById('siLocalSheetSelect');
    if (s2) {
      s2.innerHTML = optsHtml;
      s2.classList.toggle('hidden', names.length === 0);
      if (names.length > 0) s2.value = String(Math.min(SI.sheetIndex, names.length - 1));
    }
  }

  function loadGridAndAutoMap() {
    showInlineAlert('', '');
    SI.confirmRedPending = false;
    const cfg = getImportTargetConfig(SI.formKey, SI.subTable);
    if (!cfg) {
      SI.rawGrid = [];
      SI.parsedRows = [];
      renderWizardUI();
      return;
    }

    if (SI.sourceMode === 'EXCEL' || SI.sourceMode === 'LOCAL_XLSX') {
      if (!SI.workbook || !SI.workbook.SheetNames || !SI.workbook.SheetNames.length) {
        SI.rawGrid = [];
        SI.parsedRows = [];
        renderWizardUI();
        return;
      }
      const safeIdx = Math.max(0, Math.min(SI.sheetIndex, SI.workbook.SheetNames.length - 1));
      const sheetName = SI.workbook.SheetNames[safeIdx];
      const ws = SI.workbook.Sheets[sheetName];
      SI.rawGrid = extractUnmergedGridFromSheet(ws);
    } else {
      const ta = document.getElementById('siPasteTextarea');
      SI.rawGrid = parseClipboardTSV(ta ? ta.value : '');
    }

    if (!SI.rawGrid.length) {
      SI.parsedRows = [];
      renderWizardUI();
      return;
    }

    SI.headerRowIndex = detectHeaderRowIndex(SI.rawGrid, cfg);
    SI.dataStartRow = detectDataStartRow(SI.rawGrid, SI.headerRowIndex);
    const startInp = document.getElementById('siDataStartRowInput');
    if (startInp) startInp.value = String(SI.dataStartRow + 1);

    SI.colMapping = autoDetectColumnMapping(SI.rawGrid, SI.headerRowIndex, SI.dataStartRow, cfg);
    const mappedCnt = SI.colMapping.filter(Boolean).length;
    SI.mapperExpanded = (mappedCnt < 2);
    SI.previewFilter = 'ALL';

    rebuildParsedRows();
    renderWizardUI();
  }

  // ==========================================================================
  // 7. แสดงผล Wizard ทั้ง 3 ขั้น (renderWizardUI)
  // ==========================================================================
  function renderWizardUI() {
    const cfg = getImportTargetConfig(SI.formKey, SI.subTable);

    // 1) อัปเดตหัว Stepper 1 → 2 → 3 และสลับหน้าจอแสดงเฉพาะขั้นปัจจุบัน
    [1, 2, 3].forEach(function (s) {
      const tab = document.getElementById('siStepTab-' + s);
      const num = document.getElementById('siStepNum-' + s);
      const pane = document.getElementById('siStepPane-' + s);
      const isCur = (SI.step === s);
      const isDone = (SI.step > s);

      if (pane) pane.classList.toggle('hidden', !isCur);
      if (tab && num) {
        if (isCur) {
          tab.className = 'flex items-center gap-2 px-3 py-2 rounded-xl border border-amber-300 bg-amber-400 text-navy-900 shadow-xs text-left transition';
          num.className = 'w-6 h-6 rounded-full flex items-center justify-center font-extrabold text-xs shrink-0 bg-navy-900 text-amber-300';
          num.textContent = String(s);
        } else if (isDone) {
          tab.className = 'flex items-center gap-2 px-3 py-2 rounded-xl border border-emerald-400/50 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30 text-left transition';
          num.className = 'w-6 h-6 rounded-full flex items-center justify-center font-extrabold text-xs shrink-0 bg-emerald-400 text-navy-900';
          num.textContent = '✓';
        } else {
          tab.className = 'flex items-center gap-2 px-3 py-2 rounded-xl border border-white/15 bg-white/5 text-blue-200 hover:bg-white/10 text-left transition';
          num.className = 'w-6 h-6 rounded-full flex items-center justify-center font-extrabold text-xs shrink-0 bg-white/15 text-blue-100';
          num.textContent = String(s);
        }
      }
    });

    // 2) เนื้อหาเฉพาะขั้นที่ 1
    const s1Sum = document.getElementById('siStep1ReadSummary');
    if (s1Sum) {
      if (!SI.rawGrid.length) {
        s1Sum.className = 'px-3.5 py-2.5 rounded-xl bg-slate-100 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-500';
        s1Sum.innerHTML = '<span>⏳ ยังไม่มีข้อมูลตาราง — เลือกไฟล์/ชีต Excel หรือกดวาง Ctrl+V ด้านบน</span>';
      } else {
        const mappedCnt = SI.colMapping.filter(Boolean).length;
        const totCols = cfg ? cfg.columns.length : 0;
        const ok = SI.parsedRows.length > 0;
        s1Sum.className = ok
          ? 'px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-300 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-emerald-900'
          : 'px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-300 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-amber-900';
        s1Sum.innerHTML = ok
          ? `<span>✅ อ่านข้อมูลสำเร็จ <b>${SI.parsedRows.length} แถว</b> (จับคู่คอลัมน์อัตโนมัติ ${mappedCnt}/${totCols} ช่อง)</span><span>กดปุ่ม <b>"ถัดไป →"</b> ด้านล่างได้เลย</span>`
          : `<span>⚠️ อ่านพบตาราง ${SI.rawGrid.length} แถว แต่จับคู่คอลัมน์ได้ 0 แถว — กด <b>"ถัดไป →"</b> เพื่อปรับคอลัมน์ในขั้นที่ 3 ได้</span>`;
      }
    }

    // 3) เนื้อหาเฉพาะขั้นที่ 2
    if (SI.step === 2) {
      renderStep2Content(cfg);
    }

    // 4) เนื้อหาเฉพาะขั้นที่ 3
    if (SI.step === 3) {
      renderStep3Content(cfg);
    }

    // 5) อัปเดตแถบปุ่มนำทางด้านล่าง
    const prevBtn = document.getElementById('siPrevBtn');
    const nextBtn = document.getElementById('siNextBtn');
    const confirmBtn = document.getElementById('siConfirmImportBtn');
    const footerSum = document.getElementById('siFooterSummary');

    if (prevBtn) prevBtn.classList.toggle('hidden', SI.step === 1 || SI.isSaving);

    if (SI.step < 3) {
      if (confirmBtn) confirmBtn.classList.add('hidden');
      if (nextBtn) {
        nextBtn.classList.remove('hidden');
        nextBtn.disabled = (SI.step === 1 && !SI.rawGrid.length);
        nextBtn.textContent = SI.step === 1 ? 'ถัดไป: เลือกรูปแบบบันทึก →' : 'ถัดไป: ตรวจสีและบันทึก →';
      }
      if (footerSum) {
        footerSum.innerHTML = SI.step === 1
          ? 'ขั้นที่ 1 จาก 3: ตรวจสอบแบบฟอร์ม หน่วย และตารางต้นทาง'
          : 'ขั้นที่ 2 จาก 3: เลือกรูปแบบการนำข้อมูลไปรวมกับของเดิมในระบบ';
      }
    } else {
      if (nextBtn) nextBtn.classList.add('hidden');
      if (confirmBtn) confirmBtn.classList.remove('hidden');
    }
  }

  function renderStep2Content(cfg) {
    const schema = safeGetSchema(SI.formKey);
    const periodTxt = (schema && schema.periodMode === 'SEMI_ANNUAL')
      ? (' • ' + (SI.periodKey === '12M' ? 'รอบ 12 เดือน' : 'รอบ 6 เดือน'))
      : '';
    const ctxBanner = document.getElementById('siStep2ContextBanner');
    if (ctxBanner) {
      const exText = SI.isLoadingExisting
        ? '⏳ กำลังโหลดข้อมูลเดิมมาเทียบ...'
        : ('ข้อมูลเดิมในระบบ: ' + SI.existingRows.length + ' แถว');
      ctxBanner.innerHTML = `
        <span>📌 ปลายทาง: <b>${escHtml(cfg ? cfg.label : SI.formKey)}</b> (${escHtml(SI.unitName)}${periodTxt})</span>
        <span class="px-2.5 py-0.5 rounded-full bg-white border border-blue-200 text-navy-800">นำเข้า ${SI.parsedRows.length} แถว &bull; ${exText}</span>`;
    }

    const modes = {
      UPDATE:  { active: 'border-emerald-500 bg-emerald-50/70 text-emerald-950 shadow-xs ring-2 ring-emerald-200', idle: 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700' },
      SUM:     { active: 'border-amber-500 bg-amber-50/70 text-amber-950 shadow-xs ring-2 ring-amber-200',         idle: 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700' },
      REPLACE: { active: 'border-rose-500 bg-rose-50/70 text-rose-950 shadow-xs ring-2 ring-rose-200',             idle: 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700' }
    };
    Object.keys(modes).forEach(function (m) {
      const btn = document.getElementById('siModeCard-' + m);
      if (!btn) return;
      btn.className = 'text-left p-4 rounded-2xl border-2 transition space-y-1.5 ' + (SI.importMode === m ? modes[m].active : modes[m].idle);
    });

    // นับผลกระทบเบื้องต้น
    let cntUpd = 0, cntNew = 0, cntSame = 0, cntErr = 0, missingDivCnt = 0;
    SI.parsedRows.forEach(function (r) {
      if (r.hasError) cntErr++;
      if (r.rowStatus === 'UPDATED') cntUpd++;
      else if (r.rowStatus === 'NEW') cntNew++;
      else if (r.rowStatus === 'SAME') cntSame++;
      if (cfg && cfg.hasDivisionCol && cfg.divisionKey && !String(r.effectiveValues[cfg.divisionKey] || '').trim()) {
        missingDivCnt++;
      }
    });

    const impactEl = document.getElementById('siStep2ImpactPreview');
    if (impactEl) {
      const modeName = SI.importMode === 'SUM' ? 'บวกเลขสะสม' : (SI.importMode === 'REPLACE' ? 'แทนที่ทั้งหมด' : 'อัปเดตเฉพาะที่ตรงกัน');
      impactEl.innerHTML = `📊 ผลลัพธ์โดยสรุปของโหมด <b>"${modeName}"</b>: ` +
        `<span class="text-amber-800">🟡 ${SI.importMode === 'SUM' ? 'บวกเพิ่ม' : 'อัปเดต'} ${cntUpd} แถว</span> &bull; ` +
        `<span class="text-emerald-700">🆕 เพิ่มใหม่ ${cntNew} แถว</span> &bull; ` +
        `<span class="text-slate-500">⚪ เหมือนเดิม ${cntSame} แถว</span>` +
        (cntErr > 0 ? ` &bull; <span class="text-rose-700">🔴 ต้องเช็ก ${cntErr} แถว (แก้ได้ในขั้นที่ 3)</span>` : '');
    }

    const repBar = document.getElementById('siReplaceWarningBar');
    if (repBar) {
      if (SI.importMode === 'REPLACE' && SI.existingRows.length > 0) {
        const matchedIdxSet = {};
        SI.parsedRows.forEach(function (r) { if (r.checked && r.matchedIndex >= 0) matchedIdxSet[r.matchedIndex] = true; });
        const willBeDeleted = Math.max(0, SI.existingRows.length - Object.keys(matchedIdxSet).length);
        repBar.textContent = '⚠️ คำเตือนโหมดแทนที่ทั้งหมด: ข้อมูลเดิมของ ' + SI.unitName + ' จำนวน ' + SI.existingRows.length + ' แถว จะถูกเขียนทับทั้งหมด' +
          (willBeDeleted > 0 ? ' (ข้อมูลเดิมอีก ' + willBeDeleted + ' แถวที่ไม่อยู่ในไฟล์นี้จะถูกลบออก)' : '');
        repBar.classList.remove('hidden');
      } else {
        repBar.classList.add('hidden');
      }
    }

    // แสดงการ์ดถามชื่อ บก./ภ.จว. เฉพาะเมื่อมีแถวที่ขาด บก. เท่านั้น (ไม่รกหน้าจอถ้าครบอยู่แล้ว)
    const divCard = document.getElementById('siStep2DivisionCard');
    if (divCard) {
      const needDiv = Boolean(cfg && cfg.hasDivisionCol && missingDivCnt > 0);
      divCard.classList.toggle('hidden', !needDiv);
      const cntEl = document.getElementById('siMissingDivCount');
      if (cntEl) cntEl.textContent = String(missingDivCnt);
    }
  }

  function renderStep3Content(cfg) {
    const modeLabel = SI.importMode === 'SUM' ? '➕ บวกเลขสะสม' : (SI.importMode === 'REPLACE' ? '🗑️ แทนที่ทั้งหมด' : '🔄 อัปเดตข้อมูล');
    const sumBar = document.getElementById('siStep3SummaryBar');
    if (sumBar) {
      sumBar.innerHTML = `📌 <b>${escHtml(cfg ? cfg.label : SI.formKey)}</b> (${escHtml(SI.unitName)}) &bull; โหมด: <span class="text-indigo-700">${modeLabel}</span>`;
    }

    // แสดง/ซ่อนตัวเลือกติ๊ก "บันทึกลงฟอร์มแล้ว" อัตโนมัติเมื่อเปิดมาจากไฟล์ในหน้า 4
    const autoWrap = document.getElementById('siAutoMarkFileWrap');
    if (autoWrap) {
      const hasSourceFile = Boolean(SI.sourceRecordId);
      autoWrap.classList.toggle('hidden', !hasSourceFile);
      if (hasSourceFile) {
        const nameEl = document.getElementById('siAutoMarkFileName');
        if (nameEl) nameEl.textContent = SI.workbookName || SI.sourceRecordId;
        const chk = document.getElementById('siAutoMarkFileChk');
        if (chk) chk.checked = Boolean(SI.autoMarkFileRecorded);
      }
    }

    renderMapperPanel(cfg);
    renderPreviewAndFooter(cfg);
  }

  function renderMapperPanel(cfg) {
    const advPanel = document.getElementById('siAdvancedPanel');
    const toggleBtn = document.getElementById('siToggleMapperBtn');
    const mapperGrid = document.getElementById('siMapperGrid');

    if (toggleBtn) {
      toggleBtn.textContent = SI.mapperExpanded ? '▲ ซ่อนแผงปรับคอลัมน์' : '⚙️ คอลัมน์ไม่ตรง? กดปรับตรงนี้';
    }
    if (advPanel) {
      advPanel.classList.toggle('hidden', !SI.mapperExpanded || !SI.rawGrid.length);
    }
    if (!cfg || !SI.rawGrid.length || !mapperGrid || !SI.mapperExpanded) return;

    const numCols = SI.rawGrid[0].length;
    const targetOpts = '<option value="">— ข้ามคอลัมน์นี้ —</option>' + cfg.columns.map(function (c) {
      return '<option value="' + escHtml(c.key) + '">' + escHtml(c.label) + '</option>';
    }).join('');

    const cardsHtml = [];
    for (let c = 0; c < numCols; c++) {
      const colLetter = String.fromCharCode(65 + (c % 26)) + (c >= 26 ? '2' : '');
      const headText = (SI.headerRowIndex >= 0 && SI.rawGrid[SI.headerRowIndex][c])
        ? SI.rawGrid[SI.headerRowIndex][c]
        : ('คอลัมน์ ' + colLetter);
      const sampleVal = (SI.rawGrid[SI.dataStartRow] && SI.rawGrid[SI.dataStartRow][c])
        ? SI.rawGrid[SI.dataStartRow][c]
        : '';
      const curKey = SI.colMapping[c] || '';
      const optsWithSelected = curKey
        ? targetOpts.replace('value="' + escHtml(curKey) + '"', 'value="' + escHtml(curKey) + '" selected')
        : targetOpts;

      cardsHtml.push(`
        <div class="rounded-xl border ${curKey ? 'border-emerald-300 bg-white' : 'border-slate-200 bg-slate-50'} p-2 min-w-[160px] max-w-[215px] flex-1 space-y-1">
          <div class="flex items-center justify-between gap-1 text-[10px]">
            <span class="font-mono font-bold text-slate-500">คอลัมน์ ${colLetter}</span>
            ${curKey ? '<span class="text-emerald-700 font-extrabold">✓ จับคู่แล้ว</span>' : '<span class="text-slate-400">ข้าม</span>'}
          </div>
          <p class="font-bold text-navy-900 truncate" title="${escHtml(headText)}">${escHtml(headText)}</p>
          ${sampleVal ? '<p class="text-[10px] text-slate-500 truncate" title="' + escHtml(sampleVal) + '">ตัวอย่าง: ' + escHtml(sampleVal) + '</p>' : ''}
          <select onchange="SmartImport.onColumnMapChanged(${c}, this.value)"
            class="w-full px-2 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-bold text-slate-800 outline-none focus:ring-2 focus:ring-navy-600">
            ${optsWithSelected}
          </select>
        </div>
      `);
    }
    mapperGrid.innerHTML = cardsHtml.join('');
  }

  function renderPreviewAndFooter(cfg) {
    const wrap = document.getElementById('siPreviewTableWrap');
    const pillsBar = document.getElementById('siFilterPillsBar');
    const badge = document.getElementById('siRowCountBadge');
    const sumBadge = document.getElementById('siQuickSumBadge');
    const footerSummary = document.getElementById('siFooterSummary');
    const confirmBtn = document.getElementById('siConfirmImportBtn');

    if (!cfg || !SI.rawGrid.length) {
      if (pillsBar) pillsBar.innerHTML = '';
      if (badge) badge.textContent = '0 แถว';
      if (sumBadge) sumBadge.textContent = '';
      if (confirmBtn) confirmBtn.disabled = true;
      if (wrap) wrap.innerHTML = '<div class="p-8 text-center text-slate-400">ไม่มีข้อมูลตาราง กรุณากด "← ย้อนกลับ" ไปขั้นที่ 1</div>';
      return;
    }

    const counts = { ALL: SI.parsedRows.length, ERROR: 0, UPDATED: 0, NEW: 0, HINT: 0, SAME: 0 };
    let checkedErrorCount = 0;
    let checkedUpdatedCount = 0;
    let checkedNewCount = 0;
    let checkedSameCount = 0;

    SI.parsedRows.forEach(function (r) {
      if (r.hasError) counts.ERROR++;
      if (r.rowStatus === 'UPDATED') counts.UPDATED++;
      if (r.rowStatus === 'NEW') counts.NEW++;
      if (r.hasHint) counts.HINT++;
      if (r.rowStatus === 'SAME') counts.SAME++;

      if (r.checked) {
        if (r.hasError) checkedErrorCount++;
        if (r.rowStatus === 'UPDATED') checkedUpdatedCount++;
        else if (r.rowStatus === 'NEW') checkedNewCount++;
        else if (r.rowStatus === 'SAME') checkedSameCount++;
      }
    });

    if (pillsBar) {
      const defs = [
        { k: 'ALL',     label: 'ทั้งหมด',           cnt: counts.ALL,     act: 'bg-navy-700 text-white border-navy-700',       idle: 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50' },
        { k: 'ERROR',   label: '🔴 ต้องเช็ก',       cnt: counts.ERROR,   act: 'bg-rose-600 text-white border-rose-600',       idle: 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50' },
        { k: 'UPDATED', label: SI.importMode === 'SUM' ? '🟡 บวกเพิ่ม' : '🟡 อัปเดต', cnt: counts.UPDATED, act: 'bg-amber-500 text-white border-amber-500', idle: 'bg-white text-amber-900 border-amber-300 hover:bg-amber-50' },
        { k: 'NEW',     label: '🆕 เพิ่มใหม่',      cnt: counts.NEW,     act: 'bg-emerald-600 text-white border-emerald-600', idle: 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-50' },
        { k: 'HINT',    label: '💡 ข้อสังเกตเสริม', cnt: counts.HINT,    act: 'bg-orange-500 text-white border-orange-500',   idle: 'bg-white text-orange-800 border-orange-200 hover:bg-orange-50' },
        { k: 'SAME',    label: '⚪ เหมือนเดิม',     cnt: counts.SAME,    act: 'bg-slate-600 text-white border-slate-600',     idle: 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50' }
      ];
      pillsBar.innerHTML = defs.map(function (d) {
        const isAct = (SI.previewFilter === d.k);
        return `<button type="button" onclick="SmartImport.setPreviewFilter('${d.k}')"
          class="px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${isAct ? d.act : d.idle}">
          ${d.label} <span class="ml-0.5 font-extrabold">(${d.cnt})</span>
        </button>`;
      }).join('');
    }

    const selectedRows = SI.parsedRows.filter(function (r) { return r.checked; });
    if (badge) badge.textContent = 'เลือก ' + selectedRows.length + ' / ' + SI.parsedRows.length + ' แถว';

    if (sumBadge) {
      const numCols = cfg.columns.filter(function (c) { return c.type === 'number' || c.type === 'decimal'; }).slice(0, 3);
      if (numCols.length > 0 && selectedRows.length > 0) {
        sumBadge.textContent = (SI.importMode === 'SUM' ? 'ยอดรวมหลังบวก: ' : 'ยอดรวมชุดนี้: ') + numCols.map(function (c) {
          const total = selectedRows.reduce(function (acc, r) { return acc + (Number(r.effectiveValues[c.key]) || 0); }, 0);
          return c.label + ' ' + total.toLocaleString();
        }).join(' • ');
      } else {
        sumBadge.textContent = '';
      }
    }

    if (footerSummary) {
      const parts = [];
      if (checkedUpdatedCount > 0) parts.push((SI.importMode === 'SUM' ? '🟡 บวกสะสม ' : '🟡 อัปเดต ') + checkedUpdatedCount + ' แถว');
      if (checkedNewCount > 0) parts.push('🆕 เพิ่มใหม่ ' + checkedNewCount + ' แถว');
      if (checkedSameCount > 0) parts.push('⚪ เหมือนเดิม ' + checkedSameCount + ' แถว');
      if (checkedErrorCount > 0) parts.push('🔴 มีจุดสีแดง ' + checkedErrorCount + ' แถว');
      footerSummary.innerHTML = parts.length
        ? 'สรุปสิ่งที่จะบันทึก: <b>' + parts.join(' &bull; ') + '</b>'
        : 'กรุณาติ๊กเลือกอย่างน้อย 1 แถวเพื่อบันทึก';
    }

    if (confirmBtn) {
      confirmBtn.disabled = SI.isSaving || selectedRows.length === 0;
      if (SI.isSaving) {
        confirmBtn.className = 'px-5 py-2 rounded-xl text-xs font-extrabold bg-emerald-600 text-white shadow-sm opacity-60 cursor-wait';
        confirmBtn.textContent = '⏳ กำลังบันทึกลง Google Sheets...';
      } else if (SI.confirmRedPending && checkedErrorCount > 0) {
        confirmBtn.className = 'px-5 py-2 rounded-xl text-xs font-extrabold bg-rose-600 hover:bg-rose-700 text-white shadow-sm transition animate-pulse';
        confirmBtn.textContent = '⚠️ พบสีแดง ' + checkedErrorCount + ' แถว — กดอีกครั้งเพื่อยืนยันบันทึก';
      } else if (checkedErrorCount > 0) {
        confirmBtn.className = 'px-5 py-2 rounded-xl text-xs font-extrabold bg-amber-500 hover:bg-amber-600 text-white shadow-sm transition';
        confirmBtn.textContent = '⚠️ บันทึกลงระบบ (' + selectedRows.length + ' แถว • สีแดง ' + checkedErrorCount + ')';
      } else {
        confirmBtn.className = 'px-5 py-2 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition disabled:opacity-50 disabled:cursor-not-allowed';
        confirmBtn.textContent = '✅ ยืนยันนำเข้าและบันทึกลงระบบ (' + selectedRows.length + ' แถว)';
      }
    }

    if (!wrap) return;
    if (!SI.parsedRows.length) {
      wrap.innerHTML = '<div class="p-8 text-center text-amber-800 bg-amber-50/40 font-semibold">ไม่พบแถวข้อมูล — กดปุ่ม <b>⚙️ คอลัมน์ไม่ตรง? กดปรับตรงนี้</b> ด้านบนเพื่อปรับแถวเริ่มอ่านหรือจับคู่คอลัมน์ครับ</div>';
      return;
    }

    const visiblePairs = [];
    SI.parsedRows.forEach(function (rowObj, idx) {
      const f = SI.previewFilter;
      if (f === 'ERROR' && !rowObj.hasError) return;
      if (f === 'UPDATED' && rowObj.rowStatus !== 'UPDATED') return;
      if (f === 'NEW' && rowObj.rowStatus !== 'NEW') return;
      if (f === 'HINT' && !rowObj.hasHint) return;
      if (f === 'SAME' && rowObj.rowStatus !== 'SAME') return;
      visiblePairs.push({ rowObj: rowObj, rIdx: idx });
    });

    if (!visiblePairs.length) {
      wrap.innerHTML = '<div class="p-8 text-center text-slate-500">🎉 ไม่มีรายการในหมวดตัวกรองนี้ (กด <b>ทั้งหมด</b> เพื่อดูทุกแถว)</div>';
      return;
    }

    const allChecked = SI.parsedRows.every(function (r) { return r.checked; });
    const headHtml = `
      <tr class="bg-slate-100 text-slate-700 border-b border-slate-300 sticky top-0 z-10">
        <th class="px-2 py-2 text-center w-9">
          <input type="checkbox" ${allChecked ? 'checked' : ''} onchange="SmartImport.toggleAllRows(this.checked)"
            class="w-3.5 h-3.5 rounded border-slate-300 text-emerald-600 cursor-pointer" />
        </th>
        <th class="px-2 py-2 text-center w-10">#</th>
        <th class="px-2 py-2 text-center whitespace-nowrap min-w-[92px]">สถานะเทียบเดิม</th>
        ${cfg.columns.map(function (c) {
          const sumTag = (SI.importMode === 'SUM' && (c.type === 'number' || c.type === 'decimal'))
            ? ' <span class="text-amber-700 font-extrabold">(+เพิ่ม)</span>'
            : '';
          return '<th class="px-2 py-2 text-left whitespace-nowrap">' + escHtml(c.label) + sumTag + '</th>';
        }).join('')}
      </tr>`;

    const bodyHtml = visiblePairs.map(function (pair) {
      const rowObj = pair.rowObj;
      const rIdx = pair.rIdx;

      const statusBadge = rowObj.hasError
        ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-800 border border-rose-300">🔴 ต้องเช็ก</span>'
        : (rowObj.rowStatus === 'NEW'
          ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300">🆕 ใหม่</span>'
          : (rowObj.rowStatus === 'UPDATED'
            ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300">' + (SI.importMode === 'SUM' ? '🟡 บวกเพิ่ม' : '🟡 อัปเดต') + '</span>'
            : '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-500 border border-slate-200">⚪ เหมือนเดิม</span>'));

      const rowBg = !rowObj.checked
        ? 'bg-slate-100/70 opacity-50'
        : (rowObj.hasError ? 'bg-rose-50/35' : (rowObj.rowStatus === 'UPDATED' ? 'bg-amber-50/25' : (rowObj.rowStatus === 'NEW' ? 'bg-emerald-50/20' : 'bg-white')));

      const tds = cfg.columns.map(function (c) {
        const meta = rowObj.cellMeta[c.key] || { level: 'NORMAL', message: '' };
        const isNum = (c.type === 'number' || c.type === 'decimal');
        const displayVal = (SI.importMode === 'SUM' && isNum)
          ? (rowObj.inputValues[c.key] != null ? rowObj.inputValues[c.key] : 0)
          : (rowObj.effectiveValues[c.key] != null ? rowObj.effectiveValues[c.key] : '');

        let boxCls = 'border-slate-200 bg-white text-slate-900 focus:border-navy-600 focus:bg-blue-50/40';
        let subCls = 'text-slate-400';

        if (meta.level === 'ERROR') {
          boxCls = 'border-2 border-rose-500 bg-rose-50 text-rose-950 font-bold focus:ring-2 focus:ring-rose-300';
          subCls = 'text-rose-700 font-bold';
        } else if (meta.level === 'CHANGED') {
          boxCls = 'border-2 border-amber-400 bg-amber-50 text-amber-950 font-bold focus:ring-2 focus:ring-amber-200';
          subCls = 'text-amber-800 font-bold';
        } else if (meta.level === 'HINT') {
          boxCls = 'border border-dashed border-orange-400 bg-orange-50/50 text-slate-800 focus:border-orange-500';
          subCls = 'text-orange-700 font-semibold';
        }

        let controlHtml = '';
        if (c.type === 'select' && Array.isArray(c.options)) {
          const hasInvalidCustom = displayVal && !c.options.includes(String(displayVal));
          const opts = '<option value="">— เลือก —</option>' +
            (hasInvalidCustom ? '<option value="' + escHtml(displayVal) + '" selected>⚠️ ' + escHtml(displayVal) + '</option>' : '') +
            c.options.map(function (op) {
              return '<option value="' + escHtml(op) + '"' + (String(displayVal) === op ? ' selected' : '') + '>' + escHtml(op) + '</option>';
            }).join('');
          controlHtml = `<select onchange="SmartImport.editParsedCell(${rIdx},'${escHtml(c.key)}',this.value)"
            class="w-full min-w-[130px] px-1.5 py-1 rounded text-[11px] outline-none ${boxCls}">${opts}</select>`;
        } else {
          const listAttr = (c.type === 'division') ? ' list="siBulkDivDatalist"' : '';
          controlHtml = `<input type="${isNum ? 'number' : 'text'}" ${c.type === 'decimal' ? 'step="0.01"' : ''}${listAttr}
            value="${escHtml(displayVal)}"
            onchange="SmartImport.editParsedCell(${rIdx},'${escHtml(c.key)}',this.value)"
            class="w-full ${isNum ? 'min-w-[78px] text-right font-bold' : 'min-w-[120px]'} px-1.5 py-1 rounded text-[11px] outline-none ${boxCls}" />`;
        }

        let actionBtnHtml = '';
        if (meta.actionType === 'APPLY_FUZZY' && rowObj.fuzzySuggestion) {
          actionBtnHtml = `<button type="button" onclick="SmartImport.applyFuzzyMatch(${rIdx})"
            class="mt-0.5 inline-block px-1.5 py-0.5 rounded bg-navy-700 hover:bg-navy-800 text-white text-[9px] font-bold transition">
            ใช้ชื่อเดิม "${escHtml(rowObj.fuzzySuggestion.suggestedText)}"
          </button>`;
        }

        const subHtml = meta.message
          ? `<div class="text-[10px] leading-tight mt-0.5 ${subCls}">${escHtml(meta.message)}</div>`
          : '';

        return `<td class="px-1.5 py-1.5 align-top">${controlHtml}${subHtml}${actionBtnHtml}</td>`;
      }).join('');

      return `<tr class="${rowBg} border-b border-slate-100">
        <td class="px-2 py-1.5 text-center align-top pt-2">
          <input type="checkbox" ${rowObj.checked ? 'checked' : ''} onchange="SmartImport.toggleRow(${rIdx}, this.checked)"
            class="w-3.5 h-3.5 rounded border-slate-300 text-emerald-600 cursor-pointer" />
        </td>
        <td class="px-2 py-1.5 text-center text-slate-400 font-mono align-top pt-2">${rIdx + 1}</td>
        <td class="px-2 py-1.5 text-center align-top pt-2 whitespace-nowrap">${statusBadge}</td>
        ${tds}
      </tr>`;
    }).join('');

    wrap.innerHTML = `<table class="w-full text-xs border-collapse"><thead>${headHtml}</thead><tbody>${bodyHtml}</tbody></table>`;
  }

  // ==========================================================================
  // 8. บันทึกข้อมูล + บันทึกประวัติแถว (สำหรับ JS_08) + ติ๊กไฟล์ต้นทางเป็น "บันทึกแล้ว"
  // ==========================================================================
  function getCurrentReportPeriodText() {
    const inp = document.getElementById('siReportPeriodInput');
    if (inp && inp.value.trim()) return inp.value.trim();
    const sumInp = document.getElementById('summaryReportPeriod');
    if (sumInp && sumInp.value.trim()) return sumInp.value.trim();
    return 'ประจำปีงบประมาณ พ.ศ. 2570';
  }

  function callGasPromise(fnName, arg1, arg2) {
    return new Promise(function (resolve, reject) {
      if (!safeIsGas()) {
        reject(new Error('DEMO_MODE'));
        return;
      }
      const runner = google.script.run
        .withSuccessHandler(function (res) { resolve(res); })
        .withFailureHandler(function (err) { reject(err || new Error('Server error')); });

      if (typeof runner[fnName] !== 'function') {
        reject(new Error('ไม่พบฟังก์ชัน ' + fnName));
        return;
      }
      if (arguments.length === 3) runner[fnName](arg1, arg2);
      else if (arguments.length === 2) runner[fnName](arg1);
      else runner[fnName]();
    });
  }

  function buildMergedFinalRows(existingRows, chosenRowObjs, importMode) {
    if (importMode === 'REPLACE') {
      return chosenRowObjs.map(function (r) { return Object.assign({}, r.effectiveValues); });
    }
    const merged = (Array.isArray(existingRows) ? existingRows : []).map(function (ex) {
      return Object.assign({}, ex);
    });
    chosenRowObjs.forEach(function (r) {
      const cleanObj = Object.assign({}, r.effectiveValues);
      if (r.matchedIndex >= 0 && r.matchedIndex < merged.length) {
        merged[r.matchedIndex] = Object.assign({}, merged[r.matchedIndex], cleanObj);
      } else {
        merged.push(cleanObj);
      }
    });
    return merged;
  }

  /**
   * บันทึกร่องรอยแถวที่ "เพิ่มใหม่" / "แก้ไขแล้ว" ลง localStorage เพื่อให้ JS_08_Row_Status_Tracker.js แสดงป้ายสีรายบรรทัด
   */
  function recordRowChangeLogAfterImport(formKey, unitName, periodKey, cfg, chosenObjs) {
    try {
      const raw = localStorage.getItem(ROW_LOG_STORAGE_KEY);
      const store = raw ? JSON.parse(raw) : {};
      const slotId = formKey + '__' + (periodKey || 'INIT') + '__' + unitName;
      const stamp = nowThaiStampShort();

      if (!store[slotId]) store[slotId] = {};
      if (!store.__BUREAU_SUMMARY__) store.__BUREAU_SUMMARY__ = {};

      let addedCnt = 0;
      let updatedCnt = 0;

      chosenObjs.forEach(function (r) {
        const keyStr = buildExactMatchKey(r.effectiveValues, cfg.matchKeys);
        if (!keyStr) return;

        if (r.rowStatus === 'NEW') {
          addedCnt++;
          store[slotId][keyStr] = {
            status: 'NEW',
            at: stamp,
            detail: 'เพิ่มใหม่จากการนำเข้า (' + (SI.importMode === 'SUM' ? 'บวกสะสม' : (SI.importMode === 'REPLACE' ? 'แทนที่' : 'อัปเดต')) + ')'
          };
        } else if (r.rowStatus === 'UPDATED') {
          updatedCnt++;
          const diffParts = [];
          Object.keys(r.cellMeta || {}).forEach(function (ck) {
            if (r.cellMeta[ck] && r.cellMeta[ck].level === 'CHANGED' && r.cellMeta[ck].message) {
              diffParts.push(r.cellMeta[ck].message);
            }
          });
          store[slotId][keyStr] = {
            status: 'UPDATED',
            at: stamp,
            detail: diffParts.slice(0, 3).join(' | ') || 'อัปเดตข้อมูลแล้ว'
          };
        }
      });

      // บันทึกสถานะระดับ บช. ในตารางสรุป 10 บช. ด้วย
      const sumSlot = formKey + '__' + (periodKey || 'INIT');
      if (!store.__BUREAU_SUMMARY__[sumSlot]) store.__BUREAU_SUMMARY__[sumSlot] = {};
      store.__BUREAU_SUMMARY__[sumSlot][unitName] = {
        status: SI.existingRows.length === 0 ? 'NEW' : 'UPDATED',
        at: stamp,
        detail: 'นำเข้าข้อมูล (+ใหม่ ' + addedCnt + ', แก้ไข ' + updatedCnt + ' แถว)'
      };

      localStorage.setItem(ROW_LOG_STORAGE_KEY, JSON.stringify(store));
      if (window.CRSRowStatusTracker && typeof window.CRSRowStatusTracker.refresh === 'function') {
        setTimeout(function () { window.CRSRowStatusTracker.refresh(); }, 250);
      }
    } catch (e) {}
  }

  /**
   * เปลี่ยนสถานะไฟล์ต้นทางในกล่องรับเข้าเป็น "บันทึกแล้ว" อัตโนมัติหลังนำเข้าสำเร็จ
   */
  async function autoMarkSourceFileAsRecorded(recordId, cfg, countSaved) {
    if (!recordId || !SI.autoMarkFileRecorded) return false;
    const st = safeState();
    const file = (st.files || []).find(function (f) { return f.recordId === recordId; });
    if (!file) return false;

    const stamp = nowThaiStampShort();
    const tagText = '[บันทึกลง ' + (cfg ? cfg.label : SI.formKey) + ' แล้ว ' + countSaved + ' แถว • ' + stamp + ']';
    const cleanOldNote = String(file.note || '').replace(/\[บันทึกลง[^\]]*\]/g, '').trim();
    const nextNote = cleanOldNote ? (cleanOldNote + ' ' + tagText) : tagText;

    const payload = {
      recordId: file.recordId,
      bureauName: file.bureauName || SI.unitName || '',
      topicKey: file.topicKey || SI.formKey || '',
      roundId: file.roundId || '',
      fileDate: file.fileDate || '',
      status: 'บันทึกแล้ว',
      note: nextNote
    };

    try {
      if (safeIsGas()) {
        const res = await callGasPromise('updateInboxFileClassification', payload);
        if (res && res.success) {
          file.status = 'บันทึกแล้ว';
          file.note = nextNote;
          if (res.category) file.category = res.category;
          return true;
        }
      } else {
        file.status = 'บันทึกแล้ว';
        file.note = nextNote;
        return true;
      }
    } catch (e) {
      console.warn('autoMarkSourceFileAsRecorded error:', e);
    }
    return false;
  }

  async function executeImport() {
    const cfg = getImportTargetConfig(SI.formKey, SI.subTable);
    const chosenObjs = SI.parsedRows.filter(function (r) { return r.checked; });
    if (!cfg || !chosenObjs.length || SI.isSaving) return;

    const redCount = chosenObjs.filter(function (r) { return r.hasError; }).length;
    if (redCount > 0 && !SI.confirmRedPending) {
      SI.confirmRedPending = true;
      showInlineAlert('warning', '⚠️ พบแถวที่มีช่องสีแดงแจ้งเตือนจำนวน ' + redCount + ' แถว — กดปุ่มกรอง "🔴 ต้องเช็ก" เพื่อตรวจแก้ก่อน หรือกดปุ่มสีแดงด้านล่างอีกครั้งหากยืนยันที่จะบันทึกต่อ');
      renderPreviewAndFooter(cfg);
      return;
    }

    SI.confirmRedPending = false;
    SI.isSaving = true;
    renderWizardUI();
    showInlineAlert('info', '⏳ กำลังบันทึกข้อมูลจำนวน ' + chosenObjs.length + ' แถว ลง Google Sheets...');

    const st = safeState();
    const unitName = SI.unitName;
    const formKey = SI.formKey;
    const reportPeriod = getCurrentReportPeriodText();
    const schema = safeGetSchema(formKey);
    const effectivePeriodKey = (schema && schema.periodMode === 'SEMI_ANNUAL') ? (SI.periodKey || '6M') : 'INIT';

    try {
      let res = null;

      if (cfg.mode === 'LEGACY_TAMBON') {
        const finalRows = buildMergedFinalRows(SI.existingRows, chosenObjs, SI.importMode);
        if (safeIsGas()) {
          res = await callGasPromise('saveFormTambonBatch', { bureauName: unitName, rows: finalRows, reportPeriod: reportPeriod });
        } else {
          if (!st.formTambonList) st.formTambonList = {};
          st.formTambonList[unitName] = finalRows;
          res = { success: true, message: 'บันทึกเอกสาร 1-1 สำเร็จ (รวมทั้งหมด ' + finalRows.length + ' สถานี — โหมดทดสอบ)' };
        }
        if (res && res.success) {
          if (res.formTambonList) st.formTambonList = res.formTambonList;
          if (res.bureauSummaryFormTambon) {
            if (!st.bureauSummaries) st.bureauSummaries = {};
            st.bureauSummaries.FORM_TAMBON = res.bureauSummaryFormTambon;
          }
        }
      } else if (cfg.mode === 'LEGACY_WORKGROUP') {
        const finalRows = buildMergedFinalRows(SI.existingRows, chosenObjs, SI.importMode);
        if (safeIsGas()) {
          res = await callGasPromise('saveFormWorkgroupBatch', { bureauName: unitName, rows: finalRows, reportPeriod: reportPeriod });
        } else {
          if (!st.formWorkgroupList) st.formWorkgroupList = {};
          st.formWorkgroupList[unitName] = finalRows;
          res = { success: true, message: 'บันทึกเอกสาร 1-2 สำเร็จ (รวมทั้งหมด ' + finalRows.length + ' สถานี — โหมดทดสอบ)' };
        }
        if (res && res.success) {
          if (res.formWorkgroupList) st.formWorkgroupList = res.formWorkgroupList;
          if (res.bureauSummaryFormWorkgroup) {
            if (!st.bureauSummaries) st.bureauSummaries = {};
            st.bureauSummaries.FORM_WORKGROUP = res.bureauSummaryFormWorkgroup;
          }
        }
      } else if (cfg.mode === 'LEGACY_ROSTER') {
        const finalRows = buildMergedFinalRows(SI.existingRows, chosenObjs, SI.importMode);
        if (safeIsGas()) {
          res = await callGasPromise('saveForm12RosterBatch', {
            bureauName: unitName,
            rows: finalRows,
            syncToBureauTotal: true,
            reportPeriod: reportPeriod
          });
        } else {
          if (!st.form12Roster) st.form12Roster = {};
          st.form12Roster[unitName] = finalRows;
          res = { success: true, message: 'บันทึกบัญชีรายชื่อ 1.2 สำเร็จ (รวม ' + finalRows.length + ' ราย — โหมดทดสอบ)' };
        }
        if (res && res.success) {
          if (res.form12Roster) st.form12Roster = res.form12Roster;
          if (res.bureauSummaryForm12) {
            if (!st.bureauSummaries) st.bureauSummaries = {};
            st.bureauSummaries.FORM_1_2 = res.bureauSummaryForm12;
          }
        }
      } else if (cfg.mode === 'PROJECT_TABLE' || cfg.mode === 'PROJECT_DUAL_TABLE') {
        const slotKey = formKey + '__' + effectivePeriodKey;
        let prevRecord = (st.projectDetailsCache && st.projectDetailsCache[slotKey] && st.projectDetailsCache[slotKey][unitName])
          ? st.projectDetailsCache[slotKey][unitName]
          : null;

        if (!prevRecord && safeIsGas()) {
          try {
            const loaded = await callGasPromise('getProjectFormDetails', formKey, effectivePeriodKey);
            if (loaded && loaded.success && loaded.units) {
              if (!st.projectDetailsCache) st.projectDetailsCache = {};
              st.projectDetailsCache[slotKey] = loaded.units;
              prevRecord = loaded.units[unitName] || null;
            }
          } catch (e) {}
        }

        const prevPayload = (prevRecord && prevRecord.payload) ? prevRecord.payload : {};
        const prevEvidence = (prevRecord && prevRecord.evidence) ? prevRecord.evidence : { checked: false, link: '', note: '' };
        const finalRows = buildMergedFinalRows(SI.existingRows, chosenObjs, SI.importMode);
        let dataPayload = {};

        if (cfg.mode === 'PROJECT_DUAL_TABLE') {
          const prevPrimary = Array.isArray(prevPayload.primaryRows) ? prevPayload.primaryRows : [];
          const prevSecondary = Array.isArray(prevPayload.secondaryRows) ? prevPayload.secondaryRows : [];
          dataPayload = (cfg.subTable === 'secondary')
            ? { primaryRows: prevPrimary, secondaryRows: finalRows }
            : { primaryRows: finalRows, secondaryRows: prevSecondary };
        } else {
          dataPayload = { rows: finalRows };
        }

        const reqPayload = {
          formKey: formKey,
          unitName: unitName,
          periodKey: effectivePeriodKey,
          isNA: false,
          reportPeriod: reportPeriod,
          evidence: prevEvidence,
          dataPayload: dataPayload
        };

        if (safeIsGas()) {
          res = await callGasPromise('saveProjectFormDetail', reqPayload);
        } else {
          res = {
            success: true,
            unitRecord: { isNA: false, evidence: prevEvidence, payload: dataPayload, updatedAt: 'เมื่อสักครู่' },
            statusEntry: { hasData: true, isNA: false, rowCount: finalRows.length },
            message: 'บันทึกข้อมูล ' + cfg.label + ' สำเร็จ (รวม ' + finalRows.length + ' แถว — โหมดทดสอบ)'
          };
        }

        if (res && res.success) {
          if (!st.projectDetailsCache) st.projectDetailsCache = {};
          if (!st.projectDetailsCache[slotKey]) st.projectDetailsCache[slotKey] = {};
          if (res.unitRecord) st.projectDetailsCache[slotKey][unitName] = res.unitRecord;

          if (!st.projectStatusIndex) st.projectStatusIndex = {};
          if (!st.projectStatusIndex[slotKey]) st.projectStatusIndex[slotKey] = {};
          if (res.statusEntry) st.projectStatusIndex[slotKey][unitName] = res.statusEntry;

          if (res.bureauSummariesForForm && res.storageFormKey) {
            if (!st.bureauSummaries) st.bureauSummaries = {};
            st.bureauSummaries[res.storageFormKey] = res.bureauSummariesForForm;
          }
        }
      }

      if (!res || !res.success) {
        throw new Error((res && res.message) ? res.message : 'บันทึกข้อมูลไม่สำเร็จ');
      }

      // บันทึกประวัติแถวที่เพิ่ม/แก้ไข และอัปเดตสถานะไฟล์ต้นทางเป็น "บันทึกแล้ว"
      recordRowChangeLogAfterImport(formKey, unitName, effectivePeriodKey, cfg, chosenObjs);
      const markedOk = await autoMarkSourceFileAsRecorded(SI.sourceRecordId, cfg, chosenObjs.length);

      SI.isSaving = false;
      closeSmartImportModal();
      safeToast(
        (res.message || ('นำเข้าข้อมูล ' + chosenObjs.length + ' แถวเรียบร้อยแล้ว!')) +
        (markedOk ? ' • ติดป้ายไฟล์เป็น "บันทึกแล้ว"' : ''),
        'success'
      );

      try {
        if (typeof jumpToSummaryForm === 'function') {
          jumpToSummaryForm(formKey, unitName, effectivePeriodKey);
        } else if (typeof refreshAllViews === 'function') {
          refreshAllViews();
        }
      } catch (e) {}

    } catch (err) {
      SI.isSaving = false;
      renderWizardUI();
      showInlineAlert('error', '⚠️ เกิดข้อผิดพลาดในการบันทึก: ' + (err && err.message ? err.message : String(err)));
      safeToast('นำเข้าไม่สำเร็จ: ' + (err && err.message ? err.message : String(err)), 'error');
    }
  }

  // ==========================================================================
  // 9. ฟังก์ชันเปิด Modal จากหน้า 4 (พรีวิว Excel) และหน้า 5 (สรุปตัวเลข)
  // ==========================================================================
  function detectActivePreviewSheetIndex() {
    const tabs = document.querySelectorAll('#previewSheetTabs button');
    for (let i = 0; i < tabs.length; i++) {
      if (tabs[i].className && tabs[i].className.indexOf('bg-navy-700') !== -1) return i;
    }
    return 0;
  }

  function detectActiveSummaryFormKey() {
    const st = safeState();
    const candidates = [st.activeFormKey, st.currentSummaryForm, st.selectedSummaryForm, st.summaryFormKey];
    for (let i = 0; i < candidates.length; i++) {
      if (candidates[i] && getImportTargetConfig(candidates[i], 'primary')) return candidates[i];
    }
    return 'FORM_TAMBON';
  }

  function openSmartImportFromPreview() {
    ensureModalMounted();
    const st = safeState();
    const wb = getPreviewWorkbook();
    const file = (st.files || []).find(function (f) { return f.recordId === st.selectedFileId; });

    const topicSel = document.getElementById('sorterTopicSelect');
    const topicKey = (topicSel && topicSel.value) || (file && file.topicKey) || 'FORM_TAMBON';
    const unitName = st.selectedBureauForSort || (file && file.bureauName) || 'บช.น.';

    SI.step = 1;
    SI.sourceRecordId = file ? file.recordId : '';
    SI.autoMarkFileRecorded = true;
    SI.formKey = getImportTargetConfig(topicKey, 'primary') ? topicKey : 'FORM_TAMBON';
    SI.unitName = unitName;

    const hay = toArabicDigits((file ? file.fileName : '') + ' ' + (file ? file.note : ''));
    SI.periodKey = /12\s*เดือน|รอบ\s*12|12m/i.test(hay) ? '12M' : '6M';
    SI.importMode = 'UPDATE';
    SI.previewFilter = 'ALL';
    SI.confirmRedPending = false;
    SI.bulkDivision = '';
    const bulkInp = document.getElementById('siBulkDivisionInput');
    if (bulkInp) bulkInp.value = '';

    if (wb && wb.SheetNames && wb.SheetNames.length > 0) {
      SI.sourceMode = 'EXCEL';
      SI.workbook = wb;
      SI.workbookName = file ? file.fileName : 'ไฟล์ Excel ที่พรีวิวอยู่';
      SI.sheetIndex = detectActivePreviewSheetIndex();
      const lbl = document.getElementById('siExcelFileLabel');
      if (lbl) lbl.textContent = '📄 ไฟล์ที่เปิดอยู่: ' + SI.workbookName;
    } else {
      SI.sourceMode = 'PASTE';
      SI.workbook = null;
      SI.workbookName = file ? file.fileName : '';
      const lbl = document.getElementById('siExcelFileLabel');
      if (lbl) lbl.textContent = '⚠️ ไฟล์นี้ไม่ใช่ตาราง Excel สด (สลับไปวางด้วย Ctrl+V ได้ทันที)';
    }

    populateFormAndUnitSelects();
    populateSheetDropdowns();
    updateSourceButtonsUI();
    loadGridAndAutoMap();
    refreshExistingRowsAsync();

    const modal = document.getElementById('smartImportModal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
  }

  function openSmartImportModal(defaultMode, formKeyOpt, unitNameOpt) {
    ensureModalMounted();
    SI.step = 1;
    SI.sourceRecordId = '';
    SI.autoMarkFileRecorded = false;
    SI.formKey = (formKeyOpt && getImportTargetConfig(formKeyOpt, 'primary'))
      ? formKeyOpt
      : detectActiveSummaryFormKey();
    if (unitNameOpt) SI.unitName = unitNameOpt;

    const btn12 = document.getElementById('semiPeriodBtn-12M');
    SI.periodKey = (btn12 && btn12.className.indexOf('bg-navy-700') !== -1) ? '12M' : '6M';

    SI.sourceMode = defaultMode || 'PASTE';
    SI.importMode = 'UPDATE';
    SI.previewFilter = 'ALL';
    SI.confirmRedPending = false;
    SI.bulkDivision = '';
    const bulkInp = document.getElementById('siBulkDivisionInput');
    if (bulkInp) bulkInp.value = '';

    const wb = getPreviewWorkbook();
    if (SI.sourceMode === 'EXCEL' && wb) {
      SI.workbook = wb;
      SI.sheetIndex = detectActivePreviewSheetIndex();
    }

    populateFormAndUnitSelects();
    populateSheetDropdowns();
    updateSourceButtonsUI();

    if (SI.sourceMode === 'EXCEL' && SI.workbook) {
      loadGridAndAutoMap();
    } else {
      SI.rawGrid = [];
      SI.parsedRows = [];
      renderWizardUI();
      if (SI.sourceMode === 'PASTE') {
        setTimeout(function () {
          const ta = document.getElementById('siPasteTextarea');
          if (ta) ta.focus();
        }, 60);
      }
    }

    refreshExistingRowsAsync();

    const modal = document.getElementById('smartImportModal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
  }

  function closeSmartImportModal() {
    if (SI.isSaving) return;
    SI.confirmRedPending = false;
    const modal = document.getElementById('smartImportModal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  }

  // ==========================================================================
  // 10. แทรกปุ่มลัดลงในหน้า 4 (คัดแยกไฟล์) และหน้า 5 (สรุปตัวเลข)
  // ==========================================================================
  function injectToolbarButtons() {
    const sheetBar = document.getElementById('previewSheetBar');
    if (sheetBar && !document.getElementById('siPreviewSheetImportBtn')) {
      const btn = document.createElement('button');
      btn.id = 'siPreviewSheetImportBtn';
      btn.type = 'button';
      btn.onclick = openSmartImportFromPreview;
      btn.className = 'inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition';
      btn.innerHTML = '⚡ ดูดตารางชีตนี้ลงฟอร์ม';
      sheetBar.appendChild(btn);
    }

    const topActions = document.getElementById('sorterTopActions');
    if (topActions && !document.getElementById('siSorterTopBtn')) {
      const btn = document.createElement('button');
      btn.id = 'siSorterTopBtn';
      btn.type = 'button';
      btn.onclick = openSmartImportFromPreview;
      btn.title = 'ดึงข้อมูลจากตาราง Excel นี้ หรือวาง Smart Paste ลงฟอร์มแบบทีละขั้น 1→2→3';
      btn.className = 'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-extrabold bg-emerald-500 hover:bg-emerald-400 text-white shadow-xs transition';
      btn.innerHTML = '⚡ ดูดลงฟอร์ม';
      topActions.insertBefore(btn, topActions.firstChild);
    }

    const saveBtn = document.getElementById('summarySaveBtn');
    if (saveBtn && saveBtn.parentElement && !document.getElementById('siSummaryOpenBtn')) {
      const btn = document.createElement('button');
      btn.id = 'siSummaryOpenBtn';
      btn.type = 'button';
      btn.onclick = function () { openSmartImportModal('PASTE'); };
      btn.title = 'นำเข้าข้อมูลแบบทีละขั้น 1→2→3 (Smart Paste หรือเปิดไฟล์ Excel)';
      btn.className = 'px-3 py-2 rounded-xl text-xs font-extrabold bg-amber-400 hover:bg-amber-300 text-navy-900 shadow-xs transition';
      btn.innerHTML = '⚡ Smart Paste / ดูด Excel';
      saveBtn.parentElement.insertBefore(btn, saveBtn);
    }
  }

  // ==========================================================================
  // 11. Public Handlers สำหรับปุ่มและการโต้ตอบภายใน Wizard 1 → 2 → 3
  // ==========================================================================
  let pasteDebounceTimer = null;

  window.SmartImport = {
    goToStep: function (stepNum) {
      if (SI.isSaving) return;
      const target = Math.max(1, Math.min(3, Number(stepNum) || 1));
      if (target > 1 && !SI.rawGrid.length) {
        showInlineAlert('warning', 'กรุณาเลือกไฟล์/ชีต Excel หรือวางข้อมูลด้วย Ctrl+V ในขั้นที่ 1 ก่อนครับ');
        return;
      }
      SI.step = target;
      SI.confirmRedPending = false;
      showInlineAlert('', '');
      if (target === 3 && SI.parsedRows.length === 0 && SI.rawGrid.length > 0) {
        SI.mapperExpanded = true;
      }
      analyzeAllParsedRows();
      renderWizardUI();
    },

    nextStep: function () {
      this.goToStep(SI.step + 1);
    },

    prevStep: function () {
      this.goToStep(SI.step - 1);
    },

    switchSource: function (mode) {
      SI.sourceMode = mode;
      SI.confirmRedPending = false;
      updateSourceButtonsUI();
      if (mode === 'EXCEL') {
        const wb = getPreviewWorkbook();
        if (wb) {
          SI.workbook = wb;
          populateSheetDropdowns();
          loadGridAndAutoMap();
        } else {
          showInlineAlert('warning', 'ยังไม่ได้เปิดพรีวิวไฟล์ Excel ในหน้า 4 — เลือกแท็บ "📋 วางด้วย Ctrl+V" หรือ "📁 เปิดไฟล์จากเครื่อง" ได้เลยครับ');
        }
      } else if (mode === 'PASTE') {
        showInlineAlert('', '');
        this.parseFromPasteBox();
        setTimeout(function () {
          const ta = document.getElementById('siPasteTextarea');
          if (ta) ta.focus();
        }, 50);
      } else {
        showInlineAlert('', '');
        populateSheetDropdowns();
        if (SI.workbook) loadGridAndAutoMap();
      }
    },

    setImportMode: function (mode) {
      SI.importMode = (mode === 'SUM' || mode === 'REPLACE') ? mode : 'UPDATE';
      SI.confirmRedPending = false;
      showInlineAlert('', '');
      analyzeAllParsedRows();
      renderWizardUI();
    },

    setPreviewFilter: function (filterKey) {
      SI.previewFilter = filterKey || 'ALL';
      renderWizardUI();
    },

    toggleMapperExpanded: function () {
      SI.mapperExpanded = !SI.mapperExpanded;
      renderWizardUI();
    },

    onAutoMarkToggle: function (checked) {
      SI.autoMarkFileRecorded = Boolean(checked);
    },

    onTargetChanged: function () {
      const sel = document.getElementById('siFormSelect');
      if (!sel) return;
      SI.formKey = sel.value;
      SI.subTable = 'primary';
      populateFormAndUnitSelects();
      loadGridAndAutoMap();
      refreshExistingRowsAsync();
    },

    onUnitChanged: function () {
      const sel = document.getElementById('siUnitSelect');
      if (!sel) return;
      SI.unitName = sel.value;
      populateBulkDivisionDatalist();
      rebuildParsedRows();
      refreshExistingRowsAsync();
    },

    onPeriodChanged: function () {
      const sel = document.getElementById('siPeriodSelect');
      if (!sel) return;
      SI.periodKey = sel.value || '6M';
      refreshExistingRowsAsync();
    },

    onSubTableChanged: function () {
      const sel = document.getElementById('siSubTableSelect');
      if (!sel) return;
      SI.subTable = sel.value || 'primary';
      loadGridAndAutoMap();
      refreshExistingRowsAsync();
    },

    onSheetChanged: function (idxVal) {
      SI.sheetIndex = Math.max(0, Number(idxVal) || 0);
      loadGridAndAutoMap();
    },

    onPasteInputDebounced: function () {
      clearTimeout(pasteDebounceTimer);
      pasteDebounceTimer = setTimeout(function () {
        window.SmartImport.parseFromPasteBox();
      }, 220);
    },

    parseFromPasteBox: function () {
      SI.sourceMode = 'PASTE';
      loadGridAndAutoMap();
    },

    clearPasteBox: function () {
      const ta = document.getElementById('siPasteTextarea');
      if (ta) ta.value = '';
      SI.rawGrid = [];
      SI.parsedRows = [];
      renderWizardUI();
    },

    onLocalFileSelected: function (evt) {
      const file = evt && evt.target && evt.target.files ? evt.target.files[0] : null;
      if (!file) return;
      if (typeof XLSX === 'undefined') {
        showInlineAlert('error', 'ไม่พบไลบรารี SheetJS (XLSX) ในหน้าเว็บ');
        return;
      }
      const reader = new FileReader();
      reader.onload = function (e) {
        try {
          const data = new Uint8Array(e.target.result);
          SI.workbook = XLSX.read(data, { type: 'array' });
          SI.workbookName = file.name;
          SI.sheetIndex = 0;
          const lbl = document.getElementById('siLocalFileLabel');
          if (lbl) lbl.textContent = '📄 โหลดไฟล์: ' + file.name + ' (' + SI.workbook.SheetNames.length + ' ชีต)';
          populateSheetDropdowns();
          loadGridAndAutoMap();
        } catch (err) {
          showInlineAlert('error', 'อ่านไฟล์ Excel ไม่สำเร็จ: ' + err.message);
        }
      };
      reader.readAsArrayBuffer(file);
    },

    onBulkDivisionChanged: function (val) {
      SI.bulkDivision = String(val || '').trim();
      rebuildParsedRows();
      renderWizardUI();
    },

    applyBulkDivisionToAllRows: function () {
      const val = String((document.getElementById('siBulkDivisionInput') || {}).value || '').trim();
      if (!val) {
        safeToast('กรุณาพิมพ์หรือเลือกชื่อ บก./ภ.จว. ก่อนครับ', 'warning');
        return;
      }
      const cfg = getImportTargetConfig(SI.formKey, SI.subTable);
      if (!cfg || !cfg.divisionKey) return;
      SI.parsedRows.forEach(function (r) {
        r.inputValues[cfg.divisionKey] = val;
      });
      analyzeAllParsedRows();
      renderWizardUI();
      safeToast('เติม "' + val + '" ให้ครบทั้ง ' + SI.parsedRows.length + ' แถวแล้ว', 'success');
    },

    onDataStartRowChanged: function (val) {
      const n = Math.max(1, Number(val) || 1);
      SI.dataStartRow = n - 1;
      rebuildParsedRows();
      renderWizardUI();
    },

    onOptionToggle: function () {
      const c1 = document.getElementById('siAutoFillDownChk');
      const c2 = document.getElementById('siSkipTotalChk');
      SI.autoFillDownDiv = c1 ? Boolean(c1.checked) : true;
      SI.skipTotalRows = c2 ? Boolean(c2.checked) : true;
      rebuildParsedRows();
      renderWizardUI();
    },

    onColumnMapChanged: function (colIdx, targetKey) {
      if (targetKey) {
        for (let i = 0; i < SI.colMapping.length; i++) {
          if (i !== colIdx && SI.colMapping[i] === targetKey) SI.colMapping[i] = '';
        }
      }
      SI.colMapping[colIdx] = targetKey;
      rebuildParsedRows();
      renderWizardUI();
    },

    autoRemapColumns: function () {
      const cfg = getImportTargetConfig(SI.formKey, SI.subTable);
      if (!cfg || !SI.rawGrid.length) return;
      SI.colMapping = autoDetectColumnMapping(SI.rawGrid, SI.headerRowIndex, SI.dataStartRow, cfg);
      rebuildParsedRows();
      renderWizardUI();
      safeToast('จับคู่คอลัมน์ให้อัตโนมัติใหม่แล้ว', 'info');
    },

    toggleAllRows: function (checked) {
      SI.parsedRows.forEach(function (r) { r.checked = Boolean(checked); });
      SI.confirmRedPending = false;
      renderWizardUI();
    },

    toggleRow: function (rIdx, checked) {
      if (SI.parsedRows[rIdx]) SI.parsedRows[rIdx].checked = Boolean(checked);
      SI.confirmRedPending = false;
      renderWizardUI();
    },

    editParsedCell: function (rIdx, key, val) {
      const rowObj = SI.parsedRows[rIdx];
      if (!rowObj) return;
      const cfg = getImportTargetConfig(SI.formKey, SI.subTable);
      const colDef = cfg ? cfg.columns.find(function (c) { return c.key === key; }) : null;
      const res = cleanValueForColumn(val, colDef, SI.unitName);
      rowObj.inputValues[key] = res.value;
      if (rowObj.nonNumericFlags) rowObj.nonNumericFlags[key] = res.nonNumericGarbage;
      SI.confirmRedPending = false;
      analyzeAllParsedRows();
      renderWizardUI();
    },

    applyFuzzyMatch: function (rIdx) {
      const rowObj = SI.parsedRows[rIdx];
      if (!rowObj || !rowObj.fuzzySuggestion) return;
      const fs = rowObj.fuzzySuggestion;
      const cfg = getImportTargetConfig(SI.formKey, SI.subTable);
      rowObj.inputValues[fs.key] = fs.suggestedText;
      if (cfg && cfg.divisionKey && fs.suggestedDivision && !rowObj.inputValues[cfg.divisionKey]) {
        rowObj.inputValues[cfg.divisionKey] = fs.suggestedDivision;
      }
      SI.confirmRedPending = false;
      analyzeAllParsedRows();
      renderWizardUI();
      safeToast('ปรับชื่อให้ตรงกับของเดิม "' + fs.suggestedText + '" แล้ว', 'success');
    },

    executeImport: executeImport
  };

  window.openSmartImportFromPreview = openSmartImportFromPreview;
  window.openSmartImportModal = openSmartImportModal;
  window.closeSmartImportModal = closeSmartImportModal;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectToolbarButtons);
  } else {
    injectToolbarButtons();
  }
})();
