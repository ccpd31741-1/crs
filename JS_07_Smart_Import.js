/**
 * ============================================================================
 * ระบบรวบรวมไฟล์และติดตามการรายงาน ชมส. ปีงบประมาณ พ.ศ. 2570
 * ไฟล์โมดูลเสริมที่ 12: JS_07_Smart_Import.js
 * หน้าที่ (วิธีที่ 1 + วิธีที่ 2 ครบในไฟล์เดียว):
 *   1. วิธีที่ 1 (Excel Preview Importer):
 *      - เพิ่มปุ่ม "⚡ ดูดตารางนี้ลงฟอร์ม" ในหน้า 4 (คัดแยกไฟล์) และรองรับการเลือกไฟล์ Excel จากเครื่อง
 *      - อ่านไฟล์ผ่าน SheetJS (XLSX) พร้อมแตกเซลล์ผสาน (Unmerge / Fill-down)
 *      - ตรวจจับแถวหัวกลุ่ม บก./ภ.จว. ที่หน่วยมักผสานเซลล์คั่นระหว่างตารางให้อัตโนมัติ
 *   2. วิธีที่ 2 (Smart Paste Box):
 *      - เพิ่มปุ่ม "⚡ นำเข้าอัจฉริยะ (Excel / Smart Paste)" ในหน้า 5 (สรุปตัวเลข & กราฟ)
 *      - ใช้ตัวอ่าน TSV มาตรฐาน RFC 4180 รองรับการกด Alt+Enter ขึ้นบรรทัดใหม่ในเซลล์ Excel ไม่ให้แถวแตก
 *   3. ตัวล้างและทำความสะอาดข้อมูลราชการอัตโนมัติ:
 *      - แปลงเลขไทย (๐-๙) -> เลขอารบิก (0-9)
 *      - ตัดคำว่า "จุด / นาย / คน / บาท / แห่ง / โครงการ" ออกจากช่องตัวเลข
 *      - จับคู่สถานะ (เช่น ดำเนินการแล้ว / อยู่ระหว่างดำเนินการ / มี / ไม่มี) อัตโนมัติ
 *      - รักษาและกู้เลข 0 นำหน้าเบอร์โทรศัพท์ที่ Excel มักตัดหาย
 *      - ตัดแถวหัวกระดาษ แถวว่าง แถวรวม/รวมทั้งสิ้น และคอลัมน์ "ลำดับ" ออกให้อัตโนมัติ
 *   4. หน้าต่างพรีวิวตรวจสอบ + ปรับคอลัมน์ + เติม บก./ภ.จว. ยกชุด + โหมดต่อท้าย/แทนที่ ก่อนบันทึกจริง
 * ============================================================================
 */

(function () {
  'use strict';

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
  // 2. นิยามคอลัมน์ปลายทางและคำสำคัญสำหรับเดาคอลัมน์อัตโนมัติ (ครบทุกฟอร์มตาราง)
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

  /**
   * คืนโครงสร้างคอลัมน์ปลายทางของแบบฟอร์มที่เลือก (รองรับครบทุกฟอร์มที่มีตารางรายแถว)
   */
  function getImportTargetConfig(formKey, subTable) {
    const schema = safeGetSchema(formKey);
    if (!schema) return null;

    if (formKey === 'FORM_TAMBON') {
      return {
        mode: 'LEGACY_TAMBON',
        label: schema.short || 'เอกสาร 1-1 ตำรวจประจำตำบล',
        hasDivisionCol: true,
        divisionKey: 'division',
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
      return {
        mode: 'PROJECT_TABLE',
        label: schema.short || formKey,
        hasDivisionCol: Boolean(divCol),
        divisionKey: divCol ? divCol.key : '',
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
  // 3. สถานะภายในของ Modal นำเข้าอัจฉริยะ
  // ==========================================================================
  const SI = {
    sourceMode: 'EXCEL',          // 'EXCEL' | 'PASTE' | 'LOCAL_XLSX'
    workbook: null,               // SheetJS workbook (จากพรีวิวหน้า 4 หรืออัปโหลดจากเครื่อง)
    workbookName: '',
    sheetIndex: 0,
    rawGrid: [],                  // ข้อมูลดิบหลังแตกเซลล์ผสาน / แยก TSV
    headerRowIndex: 0,            // แถวที่คาดว่าเป็นหัวตาราง (-1 = ไม่มีหัวตาราง)
    dataStartRow: 1,              // แถวเริ่มต้นของข้อมูลจริง
    colMapping: [],               // [targetKey | ''] ตามลำดับคอลัมน์ต้นทาง
    parsedRows: [],               // [{ checked, rawIndex, values: {...}, warnings: [] }]
    formKey: 'FORM_TAMBON',
    unitName: 'บช.น.',
    periodKey: '6M',
    subTable: 'primary',          // สำหรับ DOC_11_1
    importMode: 'APPEND',         // 'APPEND' | 'REPLACE'
    bulkDivision: '',
    autoFillDownDiv: true,
    skipTotalRows: true,
    isSaving: false,
    modalMounted: false
  };

  // ==========================================================================
  // 4. ตัวอ่านข้อมูลอัจฉริยะ: วิธีที่ 1 (Excel Unmerge) & วิธีที่ 2 (RFC 4180 TSV)
  // ==========================================================================

  /**
   * วิธีที่ 1: อ่าน SheetJS Worksheet พร้อมแตกเซลล์ผสาน (Unmerge) อย่างชาญฉลาด
   * - เซลล์ผสานแนวตั้ง (เช่น บก.น.1 ครอบหลายแถว) -> เติมลงทุกแถวให้อัตโนมัติ
   * - เซลล์ผสานแนวนอนในแถวหัวตาราง -> คงข้อความไว้ให้ระบบเดาคอลัมน์ได้แม่นขึ้น
   * - เซลล์ผสานเต็มความกว้างในส่วนข้อมูล (เช่น แถวหัวกลุ่ม "บก.น.1") -> เก็บไว้ที่คอลัมน์ 0 เพื่อให้ตัวตรวจจับกลุ่มอ่านได้
   */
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

    // แตกเซลล์ผสาน (Merged Cells)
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

      // 1) ผสานแนวตั้ง (คอลัมน์เดียวหลายแถว หรือกว้างไม่เกิน 2 คอลัมน์): เติมลงทุกแถว
      if (rowSpan > 1 && colSpan <= 2) {
        for (let r = sr; r <= er; r++) {
          if (!grid[r][sc]) grid[r][sc] = topVal;
        }
      }
      // 2) ผสานแนวนอนช่วงหัวตาราง (10 แถวบนสุด และกว้างไม่เกิน 4 คอลัมน์): เติมด้านข้างเพื่อช่วยจับคู่หัวคอลัมน์
      if (sr <= 10 && colSpan > 1 && colSpan <= 4 && rowSpan <= 2) {
        for (let r = sr; r <= er; r++) {
          for (let c = sc; c <= ec; c++) {
            if (!grid[r][c]) grid[r][c] = topVal;
          }
        }
      }
    });

    // ตัดคอลัมน์ว่างสนิททางขวาสุดออก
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

  /**
   * วิธีที่ 2: ตัวอ่าน TSV จาก Clipboard มาตรฐาน RFC 4180
   * รองรับเซลล์ที่กด Alt+Enter ขึ้นบรรทัดใหม่ใน Excel/Google Sheets ("บรรทัด1\nบรรทัด2") โดยไม่แตกแถว!
   */
  function parseClipboardTSV(rawText) {
    const text = String(rawText || '').replace(/^\uFEFF/, '');
    if (!text.trim()) return [];

    // ตรวจสอบว่ามี Tab (\t) หรือไม่ ถ้าไม่มีเลยให้ลองแยกด้วยช่องว่าง 2 ตัวขึ้นไปหรือเครื่องหมาย | (กรณี Copy จาก PDF/LINE)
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

    // ปรับจำนวนคอลัมน์ให้เท่ากันทุกแถว
    let maxCols = 0;
    rows.forEach(function (r) { if (r.length > maxCols) maxCols = r.length; });
    return rows
      .filter(function (r) { return r.some(function (c) { return c !== ''; }); })
      .map(function (r) {
        while (r.length < maxCols) r.push('');
        return r;
      });
  }

  /**
   * รวมบรรทัดย่อยจาก Alt+Enter ให้เป็นข้อความสะอาดบรรทัดเดียว (เว้นวรรคพอดีไม่ติดกัน)
   */
  function cleanCellWhitespace(val) {
    return String(val == null ? '' : val)
      .replace(/\r?\n+/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  // ==========================================================================
  // 5. ระบบตรวจจับแถวหัวตาราง, จับคู่คอลัมน์อัตโนมัติ และล้างค่าข้อมูล
  // ==========================================================================

  /**
   * ค้นหาแถวหัวตารางอัตโนมัติจาก 20 แถวแรก
   */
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

      // ถ้ามีหลายคอลัมน์ในแถวเดียวกันที่ตรงคำสำคัญ ให้คะแนนโบนัส
      if (score > bestScore) {
        bestScore = score;
        bestRow = r;
      }
    }

    return bestScore >= 4 ? bestRow : -1;
  }

  /**
   * ตรวจสอบว่าแถวถัดจากหัวตารางเป็นแถวหัวตารางชั้นที่ 2 หรือแถวเลขคอลัมน์ (เช่น (1) (2) (3) หรือ ตำบล/อำเภอ/จังหวัด) หรือไม่
   */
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
      // ข้ามแถวหัวตารางชั้น 2 เช่น (1) (2) (3) หรือ (ดำเนินการแล้ว/อยู่ระหว่าง...) หรือ ตำบล อำเภอ จังหวัด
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

  /**
   * เดาการจับคู่คอลัมน์อัตโนมัติ (Source Column Index -> Target Column Key)
   * ใช้ทั้งข้อความหัวตาราง (รวม 2 ชั้นถ้ามี) และตัวอย่างข้อมูลจริง 15 แถวแรก
   */
  function autoDetectColumnMapping(grid, headerRowIdx, dataStartRow, targetCfg) {
    if (!grid.length || !targetCfg) return [];
    const numCols = grid[0].length;
    const mapping = new Array(numCols).fill('');
    const usedKeys = {};

    // สร้างข้อความหัวตารางรวม (กรณีหัวตาราง 2 ชั้น)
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

    // ดึงตัวอย่างข้อมูลจริงสูงสุด 15 แถวต่อคอลัมน์
    const sampleRows = grid.slice(dataStartRow, Math.min(grid.length, dataStartRow + 20))
      .filter(function (r) { return !isTotalOrJunkRow(r); });

    // เช็กว่าคอลัมน์ไหนเป็นคอลัมน์ "ลำดับ" (1, 2, 3...) เพื่อข้ามทิ้งอัตโนมัติ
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
          // ตรวจว่าเลขเรียงเพิ่มขึ้น (1, 2, 3...) เพื่อไม่ให้สับสนกับช่องจำนวนจุด
          const nums = sampleRows.map(function (r) { return Number(toArabicDigits(r[c] || '').replace(/\.$/, '').trim()); }).filter(function (n) { return !isNaN(n) && n > 0; });
          if (nums.length >= 2 && nums[0] === 1 && nums[1] === 2) {
            serialCols[c] = true;
          }
        }
      }
    }

    // รอบที่ 1: จับคู่จากข้อความหัวตาราง (Header Matching)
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
          // เทียบกับ label ของคอลัมน์ตรงๆ
          const cleanLbl = toArabicDigits(col.label || '').toLowerCase();
          if (cleanLbl && h.indexOf(cleanLbl.slice(0, 10)) !== -1) score += 6;
          if (score > 0) {
            candidates.push({ c: c, key: col.key, score: score });
          }
        });
      }

      // จัดอันดับคะแนนสูงสุดก่อน (Greedy Best Match)
      candidates.sort(function (a, b) { return b.score - a.score; });
      candidates.forEach(function (item) {
        if (mapping[item.c] === '' && !usedKeys[item.key]) {
          mapping[item.c] = item.key;
          usedKeys[item.key] = true;
        }
      });
    }

    // รอบที่ 2: จับคู่จากลักษณะข้อมูลจริง (Data Heuristics) สำหรับคอลัมน์ที่ยังว่าง (เช่น Copy มาไม่มีหัวตาราง)
    for (let c = 0; c < numCols; c++) {
      if (serialCols[c] || mapping[c] !== '') continue;
      const vals = sampleRows.map(function (r) { return toArabicDigits(r[c] || '').trim(); }).filter(Boolean);
      if (!vals.length) continue;

      const ratio = function (regex) {
        return vals.filter(function (v) { return regex.test(v); }).length / vals.length;
      };

      // ตรวจเบอร์โทร (เช่น 08x, 09x, 06x, 02-xxx, หรือ 9 หลักขึ้นต้น 8/9/6)
      const phoneKey = targetCfg.columns.find(function (col) { return (col.type === 'phone' || col.key === 'phone' || col.key === 'contactPhone') && !usedKeys[col.key]; });
      if (phoneKey && ratio(/^(0[2-9]\d[\s\-]?\d{3}[\s\-]?\d{3,4}|[689]\d{8})$/) >= 0.4) {
        mapping[c] = phoneKey.key;
        usedKeys[phoneKey.key] = true;
        continue;
      }

      // ตรวจชื่อสถานี (สน. / สภ.)
      const stationCol = targetCfg.columns.find(function (col) { return col.key === 'station' && !usedKeys[col.key]; });
      if (stationCol && ratio(/(สน\.|สภ\.|สถานีตำรวจ)/) >= 0.4) {
        mapping[c] = stationCol.key;
        usedKeys[stationCol.key] = true;
        continue;
      }

      // ตรวจ บก./ภ.จว.
      const divCol = targetCfg.columns.find(function (col) { return (col.type === 'division' || col.key === 'division') && !usedKeys[col.key]; });
      if (divCol && ratio(/(บก\.น\.|ภ\.จว\.|บก\.|ศฝร\.|กองบังคับการ)/) >= 0.4) {
        mapping[c] = divCol.key;
        usedKeys[divCol.key] = true;
        continue;
      }

      // ตรวจสถานะคำสั่ง (ดำเนินการแล้ว / อยู่ระหว่าง / มี / ไม่มี)
      const selCol = targetCfg.columns.find(function (col) { return col.type === 'select' && !usedKeys[col.key]; });
      if (selCol && ratio(/(ดำเนินการแล้ว|อยู่ระหว่าง|ยังไม่ดำเนินการ|เสร็จสิ้น|^มี$|^ไม่มี$)/) >= 0.4) {
        mapping[c] = selCol.key;
        usedKeys[selCol.key] = true;
        continue;
      }
    }

    // รอบที่ 3: หากยังไม่ถูกจับคู่เลย (เช่น วางข้อมูลดิบล้วนๆ ไม่มีหัวตาราง) ให้เรียงตามลำดับคอลัมน์ของฟอร์ม
    const mappedCount = mapping.filter(Boolean).length;
    if (mappedCount === 0) {
      let targetIdx = 0;
      for (let c = 0; c < numCols && targetIdx < targetCfg.columns.length; c++) {
        if (serialCols[c]) continue;
        // หากคอลัมน์แรกเป็นชื่อสถานี (สน./สภ.) และคอลัมน์เป้าหมายแรกคือ บก./ภ.จว. ให้ข้าม division ไปลง station เลย!
        if (targetIdx === 0 && targetCfg.columns[0].key === 'division' && targetCfg.columns[1] && targetCfg.columns[1].key === 'station') {
          const vals = sampleRows.map(function (r) { return String(r[c] || ''); }).filter(Boolean);
          const looksLikeStation = vals.some(function (v) { return /(สน\.|สภ\.)/.test(v); }) && !vals.some(function (v) { return /(บก\.น\.|ภ\.จว\.)/.test(v); });
          if (looksLikeStation) {
            targetIdx = 1;
          }
        }
        mapping[c] = targetCfg.columns[targetIdx].key;
        usedKeys[targetCfg.columns[targetIdx].key] = true;
        targetIdx++;
      }
    }

    return mapping;
  }

  /**
   * ตรวจว่าแถวนี้เป็นแถวรวม / แถวหมายเหตุ / แถวหัวเรื่องขยะหรือไม่
   */
  function isTotalOrJunkRow(row) {
    if (!Array.isArray(row)) return true;
    const nonEmpty = row.map(function (c) { return toArabicDigits(c).trim(); }).filter(Boolean);
    if (nonEmpty.length === 0) return true;

    const first = nonEmpty[0];
    const joined = nonEmpty.join(' ');

    // แถวรวมยอดท้ายตาราง
    if (/^(รวม|รวมทั้งสิ้น|รวมทั้งหมด|ยอดรวม|รวมยอด|total|grand\s*total)(\s|$|\(|:)/i.test(first)) return true;
    if (nonEmpty.length >= 2 && /^(รวม|รวมทั้งสิ้น|รวมทั้งหมด|ยอดรวม)(\s|$|\()/i.test(nonEmpty[1])) return true;

    // แถวหัวเอกสาร / ลายเซ็น / หมายเหตุท้ายหน้า
    if (/^(แบบรายงาน|เอกสาร\s*\d|ประจำปีงบประมาณ|หมายเหตุ\s*:|ลงชื่อ|ตรวจถูกต้อง|ผู้รายงาน|หน้า\s*\d)/i.test(first) && nonEmpty.length <= 2) return true;
    if (/^(\(?\d+\)?\s*){3,}$/.test(joined)) return true;

    return false;
  }

  /**
   * ตรวจว่าแถวนี้เป็นแถวคั่นหัวกลุ่ม บก./ภ.จว. หรือไม่ (เช่น "บก.น.1" ผสานอยู่บรรทัดเดียวเหนือรายชื่อ สน.)
   */
  function extractSectionDivisionFromRow(row, unitName) {
    const nonEmpty = row.map(function (c) { return toArabicDigits(c).trim(); }).filter(Boolean);
    if (nonEmpty.length === 0 || nonEmpty.length > 2) return '';

    const candidate = nonEmpty[0];
    // ต้องไม่มีคำว่า สน. หรือ สภ. ปนอยู่ (ไม่งั้นคือแถวข้อมูลสถานี)
    if (/(สน\.|สภ\.)/.test(candidate)) return '';

    // 1) ตรงกับรายชื่อ บก./ภ.จว. ของหน่วยที่เลือก
    const knownDivs = safeGetDivisionsForUnit(unitName);
    for (let i = 0; i < knownDivs.length; i++) {
      if (candidate.indexOf(knownDivs[i]) !== -1) return knownDivs[i];
    }

    // 2) รูปแบบทั่วไป บก.น.1-9 หรือ ภ.จว.xxx
    const mBkn = candidate.match(/บก\.?\s*น\.?\s*([1-9])/);
    if (mBkn) return 'บก.น.' + mBkn[1];
    const mPjv = candidate.match(/ภ\.?จว\.?\s*([ก-๙]+)/);
    if (mPjv) return 'ภ.จว.' + mPjv[1];

    return '';
  }

  /**
   * ทำความสะอาดค่าตามชนิดคอลัมน์ (ตัวเลข, ทศนิยม, เบอร์โทร, ตัวเลือก Select, บก./ภ.จว.)
   */
  function cleanValueForColumn(rawVal, colDef, unitName) {
    const str = toArabicDigits(cleanCellWhitespace(rawVal));
    if (!colDef) return str;

    if (colDef.type === 'number') {
      if (!str || /^[-–—]+$/.test(str) || /^(ไม่มี|ไม่ระบุ)$/.test(str)) return 0;
      const m = str.replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
      return m ? Math.max(0, Math.round(Number(m[0]))) : 0;
    }

    if (colDef.type === 'decimal') {
      if (!str || /^[-–—]+$/.test(str) || /^(ไม่มี|ไม่ระบุ)$/.test(str)) return 0;
      const m = str.replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
      return m ? Math.max(0, Math.round(Number(m[0]) * 100) / 100) : 0;
    }

    if (colDef.type === 'phone' || colDef.key === 'phone' || colDef.key === 'contactPhone') {
      if (!str || /^[-–—]+$/.test(str)) return '';
      // กู้เลข 0 นำหน้ากรณี Excel เก็บเบอร์มือถือเป็นตัวเลข 9 หลัก (เช่น 812345678 -> 0812345678)
      const digitsOnly = str.replace(/[^\d]/g, '');
      if (/^[689]\d{8}$/.test(digitsOnly)) {
        return '0' + digitsOnly;
      }
      if (/^2\d{7}$/.test(digitsOnly)) {
        return '0' + digitsOnly;
      }
      return str;
    }

    if (colDef.type === 'select' && Array.isArray(colDef.options) && colDef.options.length > 0) {
      if (!str) return '';
      // ตรงตัวเป๊ะ
      for (let i = 0; i < colDef.options.length; i++) {
        if (str === colDef.options[i]) return colDef.options[i];
      }
      const low = str.toLowerCase();
      // กลุ่ม มี / ไม่มี
      if (colDef.options.includes('มี') && colDef.options.includes('ไม่มี')) {
        if (/ไม่มี|ไม่|✗|×|^-$|^0$/.test(low)) return 'ไม่มี';
        if (/มี|✓|✔|☑|^1$/.test(low)) return 'มี';
      }
      // กลุ่ม ดำเนินการแล้ว / อยู่ระหว่างดำเนินการ / ยังไม่ดำเนินการ
      if (/ยังไม่|ไม่ได้|ไม่ดำเนิน/.test(low)) {
        if (colDef.options.includes('ยังไม่ดำเนินการ')) return 'ยังไม่ดำเนินการ';
        if (colDef.options.includes('อยู่ระหว่างดำเนินการ')) return 'อยู่ระหว่างดำเนินการ';
      }
      if (/อยู่ระหว่าง|ระหว่าง|กำลัง|รอ/.test(low)) {
        if (colDef.options.includes('อยู่ระหว่างดำเนินการ')) return 'อยู่ระหว่างดำเนินการ';
      }
      if (/ดำเนินการแล้ว|เสร็จสิ้น|เรียบร้อย|ออกคำสั่งแล้ว|แล้ว|✓|✔|☑/.test(low)) {
        if (colDef.options.includes('ดำเนินการแล้ว')) return 'ดำเนินการแล้ว';
      }
      return str;
    }

    if (colDef.type === 'division') {
      if (!str) return '';
      // ปรับรูปแบบ บก.น. 1 -> บก.น.1 ให้ตรงกับรายการมาตรฐาน
      const mBkn = str.match(/บก\.?\s*น\.?\s*([1-9])/);
      if (mBkn) return 'บก.น.' + mBkn[1];
      const known = safeGetDivisionsForUnit(unitName);
      for (let i = 0; i < known.length; i++) {
        if (str === known[i] || str.replace(/\s+/g, '') === known[i].replace(/\s+/g, '')) {
          return known[i];
        }
      }
      return str;
    }

    return str;
  }

  /**
   * แปลงตารางดิบ (SI.rawGrid) เป็นแถวข้อมูลที่สะอาดตาม SI.colMapping
   */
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

      // 1) เช็กว่าเป็นแถวหัวกลุ่ม บก./ภ.จว. ที่คั่นระหว่างตารางหรือไม่
      if (cfg.hasDivisionCol) {
        const secDiv = extractSectionDivisionFromRow(rawRow, SI.unitName);
        if (secDiv) {
          currentSectionDiv = secDiv;
          lastValidDiv = secDiv;
          continue;
        }
      }

      // 2) ข้ามแถวรวม / แถวขยะ (ถ้าติ๊กเปิดไว้)
      if (SI.skipTotalRows && isTotalOrJunkRow(rawRow)) continue;

      const values = {};
      cfg.columns.forEach(function (col) {
        values[col.key] = (col.type === 'number' || col.type === 'decimal') ? 0 : '';
      });

      let hasAnyContent = false;
      SI.colMapping.forEach(function (targetKey, colIdx) {
        if (!targetKey || !colMapByKey[targetKey]) return;
        const rawCell = rawRow[colIdx] != null ? rawRow[colIdx] : '';
        const cleaned = cleanValueForColumn(rawCell, colMapByKey[targetKey], SI.unitName);
        values[targetKey] = cleaned;
        if (cleaned !== '' && cleaned !== 0) hasAnyContent = true;
      });

      if (!hasAnyContent) continue;

      // 3) จัดการเติม บก./ภ.จว. อัตโนมัติ (จาก Bulk / แถวหัวกลุ่ม / Fill-down แถวบน)
      if (cfg.hasDivisionCol && cfg.divisionKey) {
        const dk = cfg.divisionKey;
        if (values[dk]) {
          lastValidDiv = values[dk];
        } else if (SI.bulkDivision) {
          values[dk] = SI.bulkDivision;
        } else if (currentSectionDiv) {
          values[dk] = currentSectionDiv;
        } else if (SI.autoFillDownDiv && lastValidDiv) {
          values[dk] = lastValidDiv;
        }
      }

      // 4) ตรวจว่าแถวนี้ไม่ควรมีแค่ชื่อ บก. อย่างเดียวโดยไม่มีข้อมูลอื่นเลย
      const nonDivFilled = cfg.columns.some(function (col) {
        if (col.key === cfg.divisionKey) return false;
        const v = values[col.key];
        return v !== '' && v !== 0;
      });
      if (!nonDivFilled) continue;

      out.push({
        checked: true,
        rawRowNum: r + 1,
        values: values
      });
    }

    SI.parsedRows = out;
  }

  // ==========================================================================
  // 6. สร้างและควบคุม Modal หน้าต่างนำเข้าอัจฉริยะ (Smart Import Modal)
  // ==========================================================================
  function ensureModalMounted() {
    if (SI.modalMounted && document.getElementById('smartImportModal')) return;

    const wrapper = document.createElement('div');
    wrapper.innerHTML = `
      <div id="smartImportModal" class="fixed inset-0 z-50 hidden items-center justify-center p-2 sm:p-4 bg-slate-900/70">
        <div class="bg-white rounded-2xl max-w-[1360px] w-full shadow-2xl overflow-hidden flex flex-col max-h-[94vh] animate-fade-in">

          <!-- หัว Modal -->
          <div class="bg-navy-900 text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-400 text-navy-900">SMART IMPORT</span>
                <h3 class="text-sm sm:text-base font-extrabold">⚡ นำเข้าข้อมูลอัจฉริยะ (ดูดจากพรีวิว Excel + Smart Paste รองรับ Alt+Enter)</h3>
              </div>
              <p class="text-[11px] text-blue-200 mt-0.5">
                แตกเซลล์ผสานอัตโนมัติ &bull; แปลงเลขไทย (๐-๙) และตัดหน่วย "จุด/นาย/คน" &bull; กู้เลข 0 หน้าเบอร์โทร &bull; ตัดแถวรวมให้พร้อมบันทึก
              </p>
            </div>
            <button type="button" onclick="closeSmartImportModal()"
              class="p-1.5 rounded-lg hover:bg-white/15 text-xl leading-none">&times;</button>
          </div>

          <!-- เนื้อหาหลักเลื่อนได้ -->
          <div class="p-4 overflow-y-auto custom-scroll flex-1 bg-slate-50 space-y-3.5 text-xs">

            <!-- กล่องแจ้งเตือนสถานะภายใน Modal -->
            <div id="siInlineAlert" class="hidden px-3.5 py-2.5 rounded-xl border font-bold"></div>

            <!-- แถวที่ 1: เป้าหมายปลายทาง (แบบฟอร์ม + บช./หน่วย + รอบ + โหมดนำเข้า) -->
            <div class="bg-white rounded-xl border border-slate-200 p-3.5 shadow-2xs space-y-2.5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="font-extrabold text-navy-900">1️⃣ เลือกปลายทางที่จะบันทึกข้อมูลลงระบบ</span>
                <div class="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                  <button type="button" id="siSrcBtn-EXCEL" onclick="SmartImport.switchSource('EXCEL')"
                    class="px-3 py-1 rounded-lg text-[11px] font-bold transition">📊 ดูดจากพรีวิว Excel (วิธีที่ 1)</button>
                  <button type="button" id="siSrcBtn-PASTE" onclick="SmartImport.switchSource('PASTE')"
                    class="px-3 py-1 rounded-lg text-[11px] font-bold transition">📋 วาง Smart Paste (วิธีที่ 2)</button>
                  <button type="button" id="siSrcBtn-LOCAL_XLSX" onclick="SmartImport.switchSource('LOCAL_XLSX')"
                    class="px-3 py-1 rounded-lg text-[11px] font-bold transition">📁 เปิดไฟล์ Excel จากเครื่อง</button>
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
                <div class="lg:col-span-4">
                  <label class="block text-[11px] font-bold text-slate-600 mb-1">แบบฟอร์มปลายทาง</label>
                  <select id="siFormSelect" onchange="SmartImport.onTargetChanged()"
                    class="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 font-bold text-navy-900 bg-white outline-none focus:ring-2 focus:ring-navy-600"></select>
                </div>
                <div class="lg:col-span-2">
                  <label class="block text-[11px] font-bold text-slate-600 mb-1">กองบัญชาการ / หน่วย</label>
                  <select id="siUnitSelect" onchange="SmartImport.onUnitChanged()"
                    class="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 font-bold text-navy-900 bg-amber-50 outline-none focus:ring-2 focus:ring-navy-600"></select>
                </div>
                <div id="siPeriodWrap" class="hidden lg:col-span-2">
                  <label class="block text-[11px] font-bold text-slate-600 mb-1">รอบรายงาน (6/12 ด.)</label>
                  <select id="siPeriodSelect" onchange="SmartImport.onPeriodChanged()"
                    class="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 font-bold text-indigo-900 bg-indigo-50 outline-none">
                    <option value="6M">รอบ 6 เดือน</option>
                    <option value="12M">รอบ 12 เดือน</option>
                  </select>
                </div>
                <div id="siSubTableWrap" class="hidden lg:col-span-2">
                  <label class="block text-[11px] font-bold text-slate-600 mb-1">ตารางย่อย (เอกสาร 11-1)</label>
                  <select id="siSubTableSelect" onchange="SmartImport.onSubTableChanged()"
                    class="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 font-bold text-navy-900 bg-white outline-none">
                    <option value="primary">ตาราง 1: ตร.เกษียณฯ</option>
                    <option value="secondary">ตาราง 2: ภาคีเครือข่ายฯ</option>
                  </select>
                </div>
                <div class="lg:col-span-3">
                  <label class="block text-[11px] font-bold text-slate-600 mb-1">รูปแบบการบันทึก</label>
                  <select id="siImportModeSelect" onchange="SI_MODE_CHANGE(this.value)"
                    class="w-full px-2.5 py-1.5 rounded-xl border border-emerald-300 font-bold text-emerald-900 bg-emerald-50/60 outline-none">
                    <option value="APPEND">➕ ต่อท้ายข้อมูลเดิมของหน่วยนี้ (ปลอดภัย)</option>
                    <option value="REPLACE">🔄 แทนที่ข้อมูลเดิมของหน่วยนี้ทั้งหมด</option>
                  </select>
                </div>
                <div class="lg:col-span-3">
                  <label class="block text-[11px] font-bold text-slate-600 mb-1">รอบการรายงาน (ข้อความแสดงหัวตาราง)</label>
                  <input id="siReportPeriodInput" type="text" placeholder="เช่น ประจำปีงบประมาณ 2570"
                    class="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 font-medium text-slate-800 bg-white outline-none focus:ring-2 focus:ring-navy-600" />
                </div>
              </div>
            </div>

            <!-- แถวที่ 2: พื้นที่แหล่งข้อมูล (สลับตามโหมด วิธีที่ 1 / วิธีที่ 2 / เปิดไฟล์เครื่อง) -->
            <div class="bg-white rounded-xl border border-slate-200 p-3.5 shadow-2xs space-y-2.5">
              <!-- โหมด 1: ดูดจากพรีวิว Excel ในหน้า 4 -->
              <div id="siPane-EXCEL" class="space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span class="font-extrabold text-navy-900">2️⃣ แหล่งข้อมูล Excel (วิธีที่ 1 — ดึงตรงจากไฟล์ที่พรีวิวอยู่)</span>
                    <p id="siExcelFileLabel" class="text-[11px] text-slate-500 mt-0.5">-</p>
                  </div>
                  <div class="flex flex-wrap items-center gap-2">
                    <label class="font-bold text-slate-600">เลือกชีต:</label>
                    <select id="siSheetSelect" onchange="SmartImport.onSheetChanged(this.value)"
                      class="px-2.5 py-1.5 rounded-xl border border-slate-300 font-bold text-navy-900 bg-slate-50 outline-none"></select>
                    <button type="button" onclick="SmartImport.reparseSource()"
                      class="px-3 py-1.5 rounded-xl bg-navy-700 hover:bg-navy-800 text-white font-bold transition">🔄 อ่านชีตนี้ใหม่</button>
                  </div>
                </div>
              </div>

              <!-- โหมด 2: กล่อง Smart Paste (Ctrl+V) -->
              <div id="siPane-PASTE" class="hidden space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span class="font-extrabold text-navy-900">2️⃣ วางข้อมูลจาก Excel / Word / PDF (วิธีที่ 2 — Smart Paste)</span>
                    <p class="text-[11px] text-slate-500 mt-0.5">
                      ลากคลุมตารางใน Excel (รวมหัวตารางหรือไม่รวมก็ได้) แล้วกด <b>Ctrl+V</b> วางลงกล่องด้านล่าง — รองรับเซลล์ที่กด <b>Alt+Enter</b> ขึ้นบรรทัดใหม่ไม่ให้แถวแตก
                    </p>
                  </div>
                  <div class="flex items-center gap-1.5">
                    <button type="button" onclick="SmartImport.clearPasteBox()"
                      class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold transition">ล้างกล่องวาง</button>
                    <button type="button" onclick="SmartImport.parseFromPasteBox()"
                      class="px-3 py-1 rounded-lg bg-navy-700 hover:bg-navy-800 text-white font-bold transition">⚡ ประมวลผลตาราง</button>
                  </div>
                </div>
                <textarea id="siPasteTextarea" rows="5"
                  oninput="SmartImport.onPasteInputDebounced()"
                  placeholder="คลิกที่นี่แล้วกด Ctrl+V เพื่อวางตารางจาก Excel / Google Sheets / Word ได้ทันที..."
                  class="w-full p-3 rounded-xl border-2 border-dashed border-navy-600/40 bg-slate-50 focus:bg-white focus:border-navy-600 font-mono text-[11px] outline-none transition"></textarea>
              </div>

              <!-- โหมด 3: เปิดไฟล์ Excel จากเครื่องโดยตรง -->
              <div id="siPane-LOCAL_XLSX" class="hidden space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span class="font-extrabold text-navy-900">2️⃣ เลือกไฟล์ Excel (.xlsx / .xls / .csv) จากเครื่องคอมพิวเตอร์</span>
                    <p id="siLocalFileLabel" class="text-[11px] text-slate-500 mt-0.5">อ่านในเครื่องทันที ไม่ต้องอัปโหลดไฟล์</p>
                  </div>
                  <div class="flex flex-wrap items-center gap-2">
                    <input id="siLocalFileInput" type="file" accept=".xlsx,.xls,.xlsm,.csv"
                      onchange="SmartImport.onLocalFileSelected(event)"
                      class="text-xs file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-navy-700 file:text-white hover:file:bg-navy-800 cursor-pointer" />
                    <select id="siLocalSheetSelect" onchange="SmartImport.onSheetChanged(this.value)"
                      class="hidden px-2.5 py-1.5 rounded-xl border border-slate-300 font-bold text-navy-900 bg-slate-50 outline-none"></select>
                  </div>
                </div>
              </div>

              <!-- ตัวช่วยปรับแต่งเพิ่มเติม: เติม บก./ภ.จว. ยกชุด + แถวเริ่มข้อมูล + ข้ามแถวรวม -->
              <div class="pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-3 text-[11px]">
                <div id="siBulkDivWrap" class="flex items-center gap-1.5">
                  <span class="font-bold text-indigo-900">🏛️ เติม บก./ภ.จว. ยกชุด (กรณีช่อง บก. ว่าง):</span>
                  <input id="siBulkDivisionInput" list="siBulkDivDatalist" type="text"
                    oninput="SmartImport.onBulkDivisionChanged(this.value)"
                    placeholder="เช่น บก.น.1 / ภ.จว.ชลบุรี"
                    class="px-2.5 py-1 rounded-lg border border-indigo-300 bg-indigo-50/50 font-bold text-indigo-950 w-44 outline-none focus:bg-white" />
                  <datalist id="siBulkDivDatalist"></datalist>
                  <button type="button" onclick="SmartImport.applyBulkDivisionToAllRows()"
                    class="px-2 py-1 rounded-lg bg-indigo-100 hover:bg-indigo-200 text-indigo-900 font-bold transition">
                    ทับทุกแถว
                  </button>
                </div>

                <div class="flex items-center gap-1.5">
                  <span class="font-bold text-slate-600">เริ่มอ่านตั้งแต่แถวที่:</span>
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
                  <span>ข้ามแถว "รวม / รวมทั้งสิ้น" อัตโนมัติ</span>
                </label>
              </div>
            </div>

            <!-- แถวที่ 3: แถบจับคู่คอลัมน์ (Column Mapper) -->
            <div id="siMapperCard" class="hidden bg-white rounded-xl border border-indigo-200 p-3.5 shadow-2xs space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="font-extrabold text-indigo-950">3️⃣ ตรวจสอบการจับคู่คอลัมน์ (ระบบเดาให้อัตโนมัติ — ปรับสลับช่องได้ทันที)</span>
                <button type="button" onclick="SmartImport.autoRemapColumns()"
                  class="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold text-[11px] transition">
                  ✨ เดาคอลัมน์ให้อัตโนมัติอีกครั้ง
                </button>
              </div>
              <div id="siMapperGrid" class="flex flex-wrap gap-2"></div>
            </div>

            <!-- แถวที่ 4: ตารางพรีวิวข้อมูลที่ทำความสะอาดแล้ว (แก้ไขรายช่อง & ติ๊กเลือกแถวได้) -->
            <div class="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
              <div class="px-4 py-2.5 bg-navy-800 text-white flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-bold">4️⃣ ตัวอย่างข้อมูลที่พร้อมนำเข้าลงฟอร์ม (แก้ไขตัวเลข/ข้อความในตารางนี้ก่อนบันทึกได้)</span>
                  <span id="siRowCountBadge" class="px-2 py-0.5 rounded-full bg-amber-400 text-navy-900 text-[11px] font-extrabold">0 แถว</span>
                </div>
                <div id="siQuickSumBadge" class="text-[11px] text-emerald-200 font-bold"></div>
              </div>
              <div id="siPreviewTableWrap" class="overflow-x-auto max-h-[340px] custom-scroll">
                <div class="p-8 text-center text-slate-400">
                  เลือกชีต Excel หรือวางข้อมูลด้วย <b>Ctrl+V</b> ด้านบน เพื่อดูตัวอย่างข้อมูลที่ทำความสะอาดแล้ว
                </div>
              </div>
            </div>
          </div>

          <!-- ท้าย Modal: ปุ่มยกเลิกและบันทึกจริง -->
          <div class="px-5 py-3.5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <span id="siFooterHint" class="text-[11px] text-slate-500">
              💡 ระบบจะบันทึกเข้า Google Sheets โดยตรงและซิงก์ยอดสรุป 10 บช. ให้อัตโนมัติ
            </span>
            <div class="flex items-center gap-2">
              <button type="button" onclick="closeSmartImportModal()"
                class="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition">
                ยกเลิก
              </button>
              <button id="siConfirmImportBtn" type="button" onclick="SmartImport.executeImport()" disabled
                class="px-5 py-2 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition disabled:opacity-50 disabled:cursor-not-allowed">
                ✅ ยืนยันนำเข้าและบันทึกลงระบบ (0 แถว)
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
      if (!keys.includes(SI.formKey) && keys.length > 0) {
        SI.formKey = keys[0];
      }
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
      if (!units.includes(SI.unitName) && units.length > 0) {
        SI.unitName = units[0];
      }
      unitSel.value = SI.unitName;
    }

    populateBulkDivisionDatalist();

    const cfg = getImportTargetConfig(SI.formKey, SI.subTable);
    const bulkWrap = document.getElementById('siBulkDivWrap');
    if (bulkWrap) bulkWrap.classList.toggle('hidden', !(cfg && cfg.hasDivisionCol));

    const modeSel = document.getElementById('siImportModeSelect');
    if (modeSel) modeSel.value = SI.importMode;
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
          ? 'px-3 py-1 rounded-lg text-[11px] font-extrabold bg-navy-700 text-white shadow-2xs transition'
          : 'px-3 py-1 rounded-lg text-[11px] font-bold text-slate-600 hover:bg-white transition';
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

  /**
   * อ่านตารางจากแหล่งข้อมูลปัจจุบัน -> เดาหัวตาราง & คอลัมน์ -> วาด Mapper & Preview
   */
  function loadGridAndAutoMap() {
    showInlineAlert('', '');
    const cfg = getImportTargetConfig(SI.formKey, SI.subTable);
    if (!cfg) {
      SI.rawGrid = [];
      SI.parsedRows = [];
      renderMapperAndPreview();
      return;
    }

    if (SI.sourceMode === 'EXCEL' || SI.sourceMode === 'LOCAL_XLSX') {
      if (!SI.workbook || !SI.workbook.SheetNames || !SI.workbook.SheetNames.length) {
        SI.rawGrid = [];
        SI.parsedRows = [];
        renderMapperAndPreview();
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
      renderMapperAndPreview();
      return;
    }

    SI.headerRowIndex = detectHeaderRowIndex(SI.rawGrid, cfg);
    SI.dataStartRow = detectDataStartRow(SI.rawGrid, SI.headerRowIndex);
    const startInp = document.getElementById('siDataStartRowInput');
    if (startInp) startInp.value = String(SI.dataStartRow + 1);

    SI.colMapping = autoDetectColumnMapping(SI.rawGrid, SI.headerRowIndex, SI.dataStartRow, cfg);
    rebuildParsedRows();
    renderMapperAndPreview();
  }

  function renderMapperAndPreview() {
    const cfg = getImportTargetConfig(SI.formKey, SI.subTable);
    const mapperCard = document.getElementById('siMapperCard');
    const mapperGrid = document.getElementById('siMapperGrid');
    const wrap = document.getElementById('siPreviewTableWrap');
    const badge = document.getElementById('siRowCountBadge');
    const sumBadge = document.getElementById('siQuickSumBadge');
    const confirmBtn = document.getElementById('siConfirmImportBtn');

    if (!cfg || !SI.rawGrid.length) {
      if (mapperCard) mapperCard.classList.add('hidden');
      if (badge) badge.textContent = '0 แถว';
      if (sumBadge) sumBadge.textContent = '';
      if (confirmBtn) {
        confirmBtn.disabled = true;
        confirmBtn.textContent = '✅ ยืนยันนำเข้าและบันทึกลงระบบ (0 แถว)';
      }
      if (wrap) {
        wrap.innerHTML = '<div class="p-8 text-center text-slate-400">ยังไม่มีข้อมูลตาราง — เลือกไฟล์/ชีต Excel หรือกด <b>Ctrl+V</b> วางตารางด้านบนได้เลยครับ</div>';
      }
      return;
    }

    // 1) วาดการ์ดปรับคอลัมน์ (Column Mapper)
    if (mapperCard && mapperGrid) {
      mapperCard.classList.remove('hidden');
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
          <div class="rounded-xl border ${curKey ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200 bg-slate-50'} p-2 min-w-[165px] max-w-[220px] flex-1 space-y-1">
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

    // 2) วาดตารางพรีวิวข้อมูลที่ทำความสะอาดแล้ว
    const selectedRows = SI.parsedRows.filter(function (r) { return r.checked; });
    if (badge) badge.textContent = selectedRows.length + ' / ' + SI.parsedRows.length + ' แถว';

    // คำนวณยอดรวมเบื้องต้นของคอลัมน์ตัวเลข
    if (sumBadge) {
      const numCols = cfg.columns.filter(function (c) { return c.type === 'number' || c.type === 'decimal'; }).slice(0, 3);
      if (numCols.length > 0 && selectedRows.length > 0) {
        sumBadge.textContent = numCols.map(function (c) {
          const total = selectedRows.reduce(function (acc, r) { return acc + (Number(r.values[c.key]) || 0); }, 0);
          return c.label + ': ' + total.toLocaleString();
        }).join(' • ');
      } else {
        sumBadge.textContent = '';
      }
    }

    if (confirmBtn) {
      confirmBtn.disabled = SI.isSaving || selectedRows.length === 0;
      confirmBtn.textContent = SI.isSaving
        ? '⏳ กำลังบันทึกลง Google Sheets...'
        : '✅ ยืนยันนำเข้าและบันทึกลงระบบ (' + selectedRows.length + ' แถว)';
    }

    if (!wrap) return;
    if (!SI.parsedRows.length) {
      wrap.innerHTML = '<div class="p-8 text-center text-amber-800 bg-amber-50/40 font-semibold">ไม่พบแถวข้อมูล — ลองปรับเลข <b>"เริ่มอ่านตั้งแต่แถวที่"</b> หรือจับคู่คอลัมน์ด้านบนดูครับ</div>';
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
        ${cfg.columns.map(function (c) {
          return '<th class="px-2 py-2 text-left whitespace-nowrap">' + escHtml(c.label) + '</th>';
        }).join('')}
      </tr>`;

    const bodyHtml = SI.parsedRows.map(function (rowObj, rIdx) {
      const tds = cfg.columns.map(function (c) {
        const val = rowObj.values[c.key] != null ? rowObj.values[c.key] : '';
        if (c.type === 'select' && Array.isArray(c.options)) {
          const opts = '<option value="">— เลือก —</option>' + c.options.map(function (op) {
            return '<option value="' + escHtml(op) + '"' + (String(val) === op ? ' selected' : '') + '>' + escHtml(op) + '</option>';
          }).join('');
          return `<td class="px-1.5 py-1">
            <select onchange="SmartImport.editParsedCell(${rIdx},'${escHtml(c.key)}',this.value)"
              class="w-full min-w-[125px] px-1.5 py-1 rounded border border-slate-300 bg-white text-[11px] font-semibold outline-none focus:border-navy-600">${opts}</select>
          </td>`;
        }
        const isNum = (c.type === 'number' || c.type === 'decimal');
        const listAttr = (c.type === 'division') ? ' list="siBulkDivDatalist"' : '';
        return `<td class="px-1.5 py-1">
          <input type="${isNum ? 'number' : 'text'}" ${c.type === 'decimal' ? 'step="0.01"' : ''}${listAttr}
            value="${escHtml(val)}"
            onchange="SmartImport.editParsedCell(${rIdx},'${escHtml(c.key)}',this.value)"
            class="w-full ${isNum ? 'min-w-[72px] text-right font-bold text-navy-900' : 'min-w-[115px]'} px-1.5 py-1 rounded border border-slate-200 bg-white text-[11px] outline-none focus:border-navy-600 focus:bg-blue-50/40" />
        </td>`;
      }).join('');

      return `<tr class="${rowObj.checked ? 'bg-white hover:bg-blue-50/30' : 'bg-slate-100/70 opacity-50'} border-b border-slate-100">
        <td class="px-2 py-1 text-center">
          <input type="checkbox" ${rowObj.checked ? 'checked' : ''} onchange="SmartImport.toggleRow(${rIdx}, this.checked)"
            class="w-3.5 h-3.5 rounded border-slate-300 text-emerald-600 cursor-pointer" />
        </td>
        <td class="px-2 py-1 text-center text-slate-400 font-mono">${rIdx + 1}</td>
        ${tds}
      </tr>`;
    }).join('');

    wrap.innerHTML = `<table class="w-full text-xs border-collapse"><thead>${headHtml}</thead><tbody>${bodyHtml}</tbody></table>`;
  }

  // ==========================================================================
  // 7. บันทึกข้อมูลที่นำเข้าลง Google Apps Script + ซิงก์หน้าเว็บทันที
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

  async function executeImport() {
    const cfg = getImportTargetConfig(SI.formKey, SI.subTable);
    const chosen = SI.parsedRows.filter(function (r) { return r.checked; }).map(function (r) { return Object.assign({}, r.values); });
    if (!cfg || !chosen.length || SI.isSaving) return;

    SI.isSaving = true;
    renderMapperAndPreview();
    showInlineAlert('info', '⏳ กำลังบันทึกข้อมูลจำนวน ' + chosen.length + ' แถวลง Google Sheets...');

    const st = safeState();
    const unitName = SI.unitName;
    const formKey = SI.formKey;
    const reportPeriod = getCurrentReportPeriodText();
    const isAppend = (SI.importMode === 'APPEND');

    try {
      let res = null;

      // 1) เอกสาร 1-1 ตำรวจประจำตำบล
      if (cfg.mode === 'LEGACY_TAMBON') {
        const existing = (st.formTambonList && Array.isArray(st.formTambonList[unitName])) ? st.formTambonList[unitName] : [];
        const finalRows = isAppend ? existing.concat(chosen) : chosen;

        if (safeIsGas()) {
          res = await callGasPromise('saveFormTambonBatch', { bureauName: unitName, rows: finalRows, reportPeriod: reportPeriod });
        } else {
          if (!st.formTambonList) st.formTambonList = {};
          st.formTambonList[unitName] = finalRows;
          res = { success: true, message: 'นำเข้าเอกสาร 1-1 สำเร็จ ' + chosen.length + ' แถว (โหมดทดสอบ)' };
        }
        if (res && res.success) {
          if (res.formTambonList) st.formTambonList = res.formTambonList;
          if (res.bureauSummaryFormTambon) {
            if (!st.bureauSummaries) st.bureauSummaries = {};
            st.bureauSummaries.FORM_TAMBON = res.bureauSummaryFormTambon;
          }
        }
      }

      // 2) เอกสาร 1-2 คณะทำงานขับเคลื่อนฯ
      else if (cfg.mode === 'LEGACY_WORKGROUP') {
        const existing = (st.formWorkgroupList && Array.isArray(st.formWorkgroupList[unitName])) ? st.formWorkgroupList[unitName] : [];
        const finalRows = isAppend ? existing.concat(chosen) : chosen;

        if (safeIsGas()) {
          res = await callGasPromise('saveFormWorkgroupBatch', { bureauName: unitName, rows: finalRows, reportPeriod: reportPeriod });
        } else {
          if (!st.formWorkgroupList) st.formWorkgroupList = {};
          st.formWorkgroupList[unitName] = finalRows;
          res = { success: true, message: 'นำเข้าเอกสาร 1-2 สำเร็จ ' + chosen.length + ' แถว (โหมดทดสอบ)' };
        }
        if (res && res.success) {
          if (res.formWorkgroupList) st.formWorkgroupList = res.formWorkgroupList;
          if (res.bureauSummaryFormWorkgroup) {
            if (!st.bureauSummaries) st.bureauSummaries = {};
            st.bureauSummaries.FORM_WORKGROUP = res.bureauSummaryFormWorkgroup;
          }
        }
      }

      // 3) แบบฟอร์ม 1.2 บัญชีรายชื่อตำรวจเกษียณจิตอาสา
      else if (cfg.mode === 'LEGACY_ROSTER') {
        const existing = (st.form12Roster && Array.isArray(st.form12Roster[unitName])) ? st.form12Roster[unitName] : [];
        const finalRows = isAppend ? existing.concat(chosen) : chosen;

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
          res = { success: true, message: 'นำเข้าบัญชีรายชื่อ 1.2 สำเร็จ ' + chosen.length + ' ราย (โหมดทดสอบ)' };
        }
        if (res && res.success) {
          if (res.form12Roster) st.form12Roster = res.form12Roster;
          if (res.bureauSummaryForm12) {
            if (!st.bureauSummaries) st.bureauSummaries = {};
            st.bureauSummaries.FORM_1_2 = res.bureauSummaryForm12;
          }
        }
      }

      // 4) เอกสารโครงการฯ 2570 (TABLE_LIST และ DUAL_TABLE)
      else if (cfg.mode === 'PROJECT_TABLE' || cfg.mode === 'PROJECT_DUAL_TABLE') {
        const schema = safeGetSchema(formKey);
        const pk = (schema && schema.periodMode === 'SEMI_ANNUAL') ? (SI.periodKey || '6M') : 'INIT';
        const slotKey = formKey + '__' + pk;

        // ดึงข้อมูลเดิมของหน่วยนี้ก่อน (กรณี APPEND หรือ DUAL_TABLE เพื่อไม่ให้ทับอีกตาราง)
        let prevRecord = (st.projectDetailsCache && st.projectDetailsCache[slotKey] && st.projectDetailsCache[slotKey][unitName])
          ? st.projectDetailsCache[slotKey][unitName]
          : null;

        if (!prevRecord && safeIsGas() && (isAppend || cfg.mode === 'PROJECT_DUAL_TABLE')) {
          try {
            const loaded = await callGasPromise('getProjectFormDetails', formKey, pk);
            if (loaded && loaded.success && loaded.units) {
              if (!st.projectDetailsCache) st.projectDetailsCache = {};
              st.projectDetailsCache[slotKey] = loaded.units;
              prevRecord = loaded.units[unitName] || null;
            }
          } catch (e) {}
        }

        const prevPayload = (prevRecord && prevRecord.payload) ? prevRecord.payload : {};
        const prevEvidence = (prevRecord && prevRecord.evidence) ? prevRecord.evidence : { checked: false, link: '', note: '' };
        let dataPayload = {};

        if (cfg.mode === 'PROJECT_DUAL_TABLE') {
          const prevPrimary = Array.isArray(prevPayload.primaryRows) ? prevPayload.primaryRows : [];
          const prevSecondary = Array.isArray(prevPayload.secondaryRows) ? prevPayload.secondaryRows : [];
          if (cfg.subTable === 'secondary') {
            dataPayload = {
              primaryRows: prevPrimary,
              secondaryRows: isAppend ? prevSecondary.concat(chosen) : chosen
            };
          } else {
            dataPayload = {
              primaryRows: isAppend ? prevPrimary.concat(chosen) : chosen,
              secondaryRows: prevSecondary
            };
          }
        } else {
          const prevRows = Array.isArray(prevPayload.rows) ? prevPayload.rows : [];
          dataPayload = { rows: isAppend ? prevRows.concat(chosen) : chosen };
        }

        const reqPayload = {
          formKey: formKey,
          unitName: unitName,
          periodKey: pk,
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
            statusEntry: { hasData: true, isNA: false, rowCount: chosen.length },
            message: 'นำเข้าข้อมูล ' + cfg.label + ' สำเร็จ ' + chosen.length + ' แถว (โหมดทดสอบ)'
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

      SI.isSaving = false;
      closeSmartImportModal();
      safeToast(res.message || ('นำเข้าข้อมูล ' + chosen.length + ' แถวเรียบร้อยแล้ว!'), 'success');

      // รีเฟรชหน้าจอและกระโดดไปเปิดฟอร์มที่เพิ่งนำเข้าให้เห็นผลลัพธ์ทันที
      try {
        const schema = safeGetSchema(formKey);
        const pk = (schema && schema.periodMode === 'SEMI_ANNUAL') ? (SI.periodKey || '6M') : 'INIT';
        if (typeof jumpToSummaryForm === 'function') {
          jumpToSummaryForm(formKey, unitName, pk);
        } else if (typeof refreshAllViews === 'function') {
          refreshAllViews();
        }
      } catch (e) {}

    } catch (err) {
      SI.isSaving = false;
      renderMapperAndPreview();
      showInlineAlert('error', '⚠️ เกิดข้อผิดพลาดในการบันทึก: ' + (err && err.message ? err.message : String(err)));
      safeToast('นำเข้าไม่สำเร็จ: ' + (err && err.message ? err.message : String(err)), 'error');
    }
  }

  // ==========================================================================
  // 8. ฟังก์ชันเปิด Modal จากหน้า 4 (พรีวิว Excel) และหน้า 5 (สรุปตัวเลข)
  // ==========================================================================
  function detectActivePreviewSheetIndex() {
    const tabs = document.querySelectorAll('#previewSheetTabs button');
    for (let i = 0; i < tabs.length; i++) {
      if (tabs[i].className && tabs[i].className.indexOf('bg-navy-700') !== -1) {
        return i;
      }
    }
    return 0;
  }

  function detectActiveSummaryFormKey() {
    const st = safeState();
    const candidates = [st.activeFormKey, st.currentSummaryForm, st.selectedSummaryForm, st.summaryFormKey];
    for (let i = 0; i < candidates.length; i++) {
      if (candidates[i] && getImportTargetConfig(candidates[i], 'primary')) {
        return candidates[i];
      }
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

    if (getImportTargetConfig(topicKey, 'primary')) {
      SI.formKey = topicKey;
    } else {
      SI.formKey = 'FORM_TAMBON';
    }
    SI.unitName = unitName;

    // เดาว่าเป็นรอบ 12 เดือนหรือไม่จากชื่อไฟล์
    const hay = toArabicDigits((file ? file.fileName : '') + ' ' + (file ? file.note : ''));
    SI.periodKey = /12\s*เดือน|รอบ\s*12|12m/i.test(hay) ? '12M' : '6M';
    SI.importMode = 'APPEND';
    SI.bulkDivision = '';
    const bulkInp = document.getElementById('siBulkDivisionInput');
    if (bulkInp) bulkInp.value = '';

    if (wb && wb.SheetNames && wb.SheetNames.length > 0) {
      SI.sourceMode = 'EXCEL';
      SI.workbook = wb;
      SI.workbookName = file ? file.fileName : 'ไฟล์ Excel ที่พรีวิวอยู่';
      SI.sheetIndex = detectActivePreviewSheetIndex();
      const lbl = document.getElementById('siExcelFileLabel');
      if (lbl) lbl.textContent = '📄 ไฟล์ที่กำลังเปิดอยู่: ' + SI.workbookName;
    } else {
      SI.sourceMode = 'PASTE';
      SI.workbook = null;
      const lbl = document.getElementById('siExcelFileLabel');
      if (lbl) lbl.textContent = '⚠️ ไฟล์นี้ไม่ใช่ตาราง Excel สด (สามารถใช้โหมดวาง Smart Paste แทนได้)';
    }

    populateFormAndUnitSelects();
    populateSheetDropdowns();
    updateSourceButtonsUI();
    loadGridAndAutoMap();

    const modal = document.getElementById('smartImportModal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
  }

  function openSmartImportModal(defaultMode, formKeyOpt, unitNameOpt) {
    ensureModalMounted();
    SI.formKey = (formKeyOpt && getImportTargetConfig(formKeyOpt, 'primary'))
      ? formKeyOpt
      : detectActiveSummaryFormKey();
    if (unitNameOpt) SI.unitName = unitNameOpt;

    const btn12 = document.getElementById('semiPeriodBtn-12M');
    SI.periodKey = (btn12 && btn12.className.indexOf('bg-navy-700') !== -1) ? '12M' : '6M';

    SI.sourceMode = defaultMode || 'PASTE';
    SI.importMode = 'APPEND';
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
      renderMapperAndPreview();
      if (SI.sourceMode === 'PASTE') {
        setTimeout(function () {
          const ta = document.getElementById('siPasteTextarea');
          if (ta) ta.focus();
        }, 60);
      }
    }

    const modal = document.getElementById('smartImportModal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
  }

  function closeSmartImportModal() {
    if (SI.isSaving) return;
    const modal = document.getElementById('smartImportModal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  }

  // ==========================================================================
  // 9. แทรกปุ่มลัดลงในหน้า 4 (คัดแยกไฟล์) และหน้า 5 (สรุปตัวเลข) อัตโนมัติ
  // ==========================================================================
  function injectToolbarButtons() {
    // 1) ปุ่มวิธีที่ 1 ในแถบหัวชีต Excel ของหน้า 4 (#previewSheetBar)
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

    // 2) ปุ่มลัดบนแถบเครื่องมือขวาบนของหน้า 4 (#sorterTopActions)
    const topActions = document.getElementById('sorterTopActions');
    if (topActions && !document.getElementById('siSorterTopBtn')) {
      const btn = document.createElement('button');
      btn.id = 'siSorterTopBtn';
      btn.type = 'button';
      btn.onclick = openSmartImportFromPreview;
      btn.title = 'ดึงข้อมูลจากตาราง Excel นี้ หรือวาง Smart Paste ลงฟอร์มทันที';
      btn.className = 'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-extrabold bg-emerald-500 hover:bg-emerald-400 text-white shadow-xs transition';
      btn.innerHTML = '⚡ ดูดลงฟอร์ม';
      topActions.insertBefore(btn, topActions.firstChild);
    }

    // 3) ปุ่มวิธีที่ 2 (Smart Paste / นำเข้า Excel) ในหน้า 5 (#view-SUMMARY ข้างปุ่มบันทึกทับยอด)
    const saveBtn = document.getElementById('summarySaveBtn');
    if (saveBtn && saveBtn.parentElement && !document.getElementById('siSummaryOpenBtn')) {
      const btn = document.createElement('button');
      btn.id = 'siSummaryOpenBtn';
      btn.type = 'button';
      btn.onclick = function () { openSmartImportModal('PASTE'); };
      btn.title = 'วางตารางจาก Excel/Word (รองรับ Alt+Enter) หรือเปิดไฟล์ Excel นำเข้าลงฟอร์มทันที';
      btn.className = 'px-3 py-2 rounded-xl text-xs font-extrabold bg-amber-400 hover:bg-amber-300 text-navy-900 shadow-xs transition';
      btn.innerHTML = '⚡ Smart Paste / ดูด Excel';
      saveBtn.parentElement.insertBefore(btn, saveBtn);
    }
  }

  // ==========================================================================
  // 10. Public Handlers สำหรับเชื่อมต่อปุ่มภายใน Modal
  // ==========================================================================
  let pasteDebounceTimer = null;

  window.SI_MODE_CHANGE = function (val) {
    SI.importMode = (val === 'REPLACE') ? 'REPLACE' : 'APPEND';
  };

  window.SmartImport = {
    switchSource: function (mode) {
      SI.sourceMode = mode;
      updateSourceButtonsUI();
      if (mode === 'EXCEL') {
        const wb = getPreviewWorkbook();
        if (wb) {
          SI.workbook = wb;
          populateSheetDropdowns();
          loadGridAndAutoMap();
        } else {
          showInlineAlert('warning', 'ยังไม่ได้เปิดพรีวิวไฟล์ Excel ในหน้า 4 — คุณสามารถใช้แท็บ "📋 วาง Smart Paste" หรือ "📁 เปิดไฟล์ Excel จากเครื่อง" แทนได้เลยครับ');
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

    onTargetChanged: function () {
      const sel = document.getElementById('siFormSelect');
      if (!sel) return;
      SI.formKey = sel.value;
      SI.subTable = 'primary';
      populateFormAndUnitSelects();
      loadGridAndAutoMap();
    },

    onUnitChanged: function () {
      const sel = document.getElementById('siUnitSelect');
      if (!sel) return;
      SI.unitName = sel.value;
      populateBulkDivisionDatalist();
      rebuildParsedRows();
      renderMapperAndPreview();
    },

    onPeriodChanged: function () {
      const sel = document.getElementById('siPeriodSelect');
      if (sel) SI.periodKey = sel.value || '6M';
    },

    onSubTableChanged: function () {
      const sel = document.getElementById('siSubTableSelect');
      if (!sel) return;
      SI.subTable = sel.value || 'primary';
      loadGridAndAutoMap();
    },

    onSheetChanged: function (idxVal) {
      SI.sheetIndex = Math.max(0, Number(idxVal) || 0);
      loadGridAndAutoMap();
    },

    reparseSource: function () {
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
      renderMapperAndPreview();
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
      renderMapperAndPreview();
    },

    applyBulkDivisionToAllRows: function () {
      const val = String((document.getElementById('siBulkDivisionInput') || {}).value || '').trim();
      if (!val) {
        safeToast('กรุณาพิมพ์หรือเลือกชื่อ บก./ภ.จว. ก่อนกดทับทุกแถว', 'warning');
        return;
      }
      const cfg = getImportTargetConfig(SI.formKey, SI.subTable);
      if (!cfg || !cfg.divisionKey) return;
      SI.parsedRows.forEach(function (r) {
        r.values[cfg.divisionKey] = val;
      });
      renderMapperAndPreview();
      safeToast('เติม "' + val + '" ให้ครบทั้ง ' + SI.parsedRows.length + ' แถวแล้ว', 'success');
    },

    onDataStartRowChanged: function (val) {
      const n = Math.max(1, Number(val) || 1);
      SI.dataStartRow = n - 1;
      rebuildParsedRows();
      renderMapperAndPreview();
    },

    onOptionToggle: function () {
      const c1 = document.getElementById('siAutoFillDownChk');
      const c2 = document.getElementById('siSkipTotalChk');
      SI.autoFillDownDiv = c1 ? Boolean(c1.checked) : true;
      SI.skipTotalRows = c2 ? Boolean(c2.checked) : true;
      rebuildParsedRows();
      renderMapperAndPreview();
    },

    onColumnMapChanged: function (colIdx, targetKey) {
      // ป้องกันการจับคู่คอลัมน์ปลายทางซ้ำกันโดยเคลียร์ช่องเดิมออกให้
      if (targetKey) {
        for (let i = 0; i < SI.colMapping.length; i++) {
          if (i !== colIdx && SI.colMapping[i] === targetKey) {
            SI.colMapping[i] = '';
          }
        }
      }
      SI.colMapping[colIdx] = targetKey;
      rebuildParsedRows();
      renderMapperAndPreview();
    },

    autoRemapColumns: function () {
      const cfg = getImportTargetConfig(SI.formKey, SI.subTable);
      if (!cfg || !SI.rawGrid.length) return;
      SI.colMapping = autoDetectColumnMapping(SI.rawGrid, SI.headerRowIndex, SI.dataStartRow, cfg);
      rebuildParsedRows();
      renderMapperAndPreview();
      safeToast('จับคู่คอลัมน์ให้อัตโนมัติใหม่แล้ว', 'info');
    },

    toggleAllRows: function (checked) {
      SI.parsedRows.forEach(function (r) { r.checked = Boolean(checked); });
      renderMapperAndPreview();
    },

    toggleRow: function (rIdx, checked) {
      if (SI.parsedRows[rIdx]) SI.parsedRows[rIdx].checked = Boolean(checked);
      renderMapperAndPreview();
    },

    editParsedCell: function (rIdx, key, val) {
      if (!SI.parsedRows[rIdx]) return;
      const cfg = getImportTargetConfig(SI.formKey, SI.subTable);
      const colDef = cfg ? cfg.columns.find(function (c) { return c.key === key; }) : null;
      SI.parsedRows[rIdx].values[key] = cleanValueForColumn(val, colDef, SI.unitName);
      // อัปเดตยอดรวมด้านบนโดยไม่ทำลาย focus ของช่องที่พิมพ์
      const selectedRows = SI.parsedRows.filter(function (r) { return r.checked; });
      const sumBadge = document.getElementById('siQuickSumBadge');
      if (sumBadge && cfg) {
        const numCols = cfg.columns.filter(function (c) { return c.type === 'number' || c.type === 'decimal'; }).slice(0, 3);
        sumBadge.textContent = numCols.map(function (c) {
          const total = selectedRows.reduce(function (acc, r) { return acc + (Number(r.values[c.key]) || 0); }, 0);
          return c.label + ': ' + total.toLocaleString();
        }).join(' • ');
      }
    },

    executeImport: executeImport
  };

  window.openSmartImportFromPreview = openSmartImportFromPreview;
  window.openSmartImportModal = openSmartImportModal;
  window.closeSmartImportModal = closeSmartImportModal;

  // ติดตั้งปุ่มลัดทันทีเมื่อหน้าเว็บโหลดเสร็จ
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectToolbarButtons);
  } else {
    injectToolbarButtons();
  }
})();
