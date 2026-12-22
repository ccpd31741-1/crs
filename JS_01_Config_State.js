/**
   * ==========================================================================
   * ระบบรวบรวมไฟล์และติดตามการรายงาน ชมส. ปีงบประมาณ พ.ศ. 2570
   * ไฟล์ฝั่งหน้าเว็บที่ 1 (ศูนย์กลางข้อมูลและสถานะ): JS_01_Config_State.js
   * (อัปเดตหัวตาราง FORM_7 เอกสารแนบ 2: จิตเวช/ยาเสพติด ตรงต้นแบบ)
   * หน้าที่:
   *   1. ค่าตั้งต้นมาตรฐานครบทั้ง 27 แบบฟอร์ม ตรงตามหนังสือ ผอ. ด่วนที่สุด ที่ 0007.24/2097
   *      (10 บช., ภ.2-9 ชายแดน, 13 หน่วยฝึกอบรม ศฝร./บช.ศ./รร.นรต./วพ.ตร., รพ.ตร. และ 85 บก./ภ.จว.)
   *   2. หมุดหมายแผนประเมินผลและตรวจติดตาม (ข้อ 14–17 และข้อ 19) และกำหนดส่งรายเดือน (วันที่ 10 / 15)
   *   3. คำใบ้สำหรับสแกนเดาแบบฟอร์มใน Excel (FORM_REFERENCE_CLUES)
   *   4. สถานะกลางของแอปพลิเคชัน (STATE) และตัวแปรชั่วคราวที่ใช้ร่วมกันทุกโมดูล
   *   5. ระบบติดดาว/ปักหมุดแบบฟอร์มที่ใช้บ่อย (localStorage แยกตามเครื่องผู้ใช้งาน)
   *   6. เครื่องยนต์คำนวณความเร่งด่วนและสถานะการส่งงาน (🔴 ด่วน / 🟠 ใกล้ถึงกำหนด / 🔵 ล่วงหน้า / 🟢 ครบ)
   *   7. ตัวช่วยวันที่ไทย-สากล (รองรับเลขไทย ๐-๙) และเครื่องมือ DOM / Clipboard / Toast
   * ==========================================================================
   */

  const IS_GAS = (typeof google !== 'undefined' && google.script && google.script.run);
  const PINNED_STORAGE_KEY = 'chms2570_pinned_forms_v1';

  // ==========================================================================
  // 1. ค่าตั้งต้นมาตรฐาน (ตรงกับ GS_01_Config_Schemas.gs และหนังสือ ผอ. ที่ 0007.24/2097)
  // ==========================================================================
  const DEFAULT_BUREAUS = ['บช.น.', 'ภ.1', 'ภ.2', 'ภ.3', 'ภ.4', 'ภ.5', 'ภ.6', 'ภ.7', 'ภ.8', 'ภ.9'];
  const DEFAULT_BORDER_BUREAUS = ['ภ.2', 'ภ.3', 'ภ.4', 'ภ.5', 'ภ.6', 'ภ.7', 'ภ.8', 'ภ.9'];
  const DEFAULT_TRAINING_UNITS_13 = [
    'บช.ศ.', 'รร.นรต.', 'วพ.ตร.',
    'ศฝร.บช.น.', 'ศฝร.ภ.1', 'ศฝร.ภ.2', 'ศฝร.ภ.3', 'ศฝร.ภ.4',
    'ศฝร.ภ.5', 'ศฝร.ภ.6', 'ศฝร.ภ.7', 'ศฝร.ภ.8', 'ศฝร.ภ.9'
  ];
  const DEFAULT_SPECIAL_UNITS = [
    'รพ.ตร.', 'บช.ศ.', 'รร.นรต.', 'วพ.ตร.', 'บช.ตชด.',
    'ศฝร.บช.น.', 'ศฝร.ภ.1', 'ศฝร.ภ.2', 'ศฝร.ภ.3', 'ศฝร.ภ.4',
    'ศฝร.ภ.5', 'ศฝร.ภ.6', 'ศฝร.ภ.7', 'ศฝร.ภ.8', 'ศฝร.ภ.9'
  ];

  const DEFAULT_FORM_GROUPS = [
    { key: 'WEEKLY',         label: 'รายงานประจำ (7 ฟอร์ม)',               short: 'งานประจำ (7)' },
    { key: 'PROJECT_SETUP',  label: 'โครงการฯ จัดตั้ง/อบรม/ใบสมัคร (10)', short: 'ตั้งต้น/อบรม (10)' },
    { key: 'PROJECT_REPORT', label: 'โครงการฯ ผลปฏิบัติ รอบ 6/12 ด. (9)',  short: 'รอบ 6/12 เดือน (9)' },
    { key: 'OTHER',          label: 'อื่นๆ / คำสั่ง / MOU',                 short: 'อื่นๆ / MOU' }
  ];

  // ลำดับมาตรฐานครบทั้ง 27 แบบฟอร์ม
  const ORDERED_ALL_FORM_KEYS = [
    'FORM_1_1', 'FORM_1_2', 'FORM_2', 'FORM_3', 'FORM_4', 'FORM_5', 'FORM_7',
    'FORM_TAMBON', 'FORM_WORKGROUP', 'DOC_2', 'DOC_4_1', 'DOC_4_2', 'DOC_5', 'DOC_7', 'DOC_9_1', 'DOC_9_2', 'DOC_9_3',
    'DOC_8', 'DOC_10', 'DOC_11_1', 'DOC_11_2', 'DOC_12_1', 'DOC_12_2', 'DOC_12_3', 'DOC_13', 'DOC_18_5',
    'OTHER'
  ];

  const DEFAULT_TOPICS = [
    // --- กลุ่ม 1: รายงานประจำ (7 ฟอร์ม) ---
    { key: 'FORM_1_1',       group: 'WEEKLY',         short: '1.1 เกษียณฯ (สรุป)',       label: '1.1 ตำรวจเกษียณฯ (สรุป)',                    folderName: '01_ตำรวจเกษียณจิตอาสา',                        keywords: ['1.1', 'เกษียณ', 'จิตอาสา'], isCustom: false, status: 'ACTIVE', showInMatrix: true },
    { key: 'FORM_1_2',       group: 'WEEKLY',         short: '1.2 บัญชีรายชื่อฯ',         label: '1.2 บัญชีรายชื่อเกษียณฯ',                    folderName: '01_ตำรวจเกษียณจิตอาสา',                        keywords: ['1.2', 'บัญชีรายชื่อ'], isCustom: false, status: 'ACTIVE', showInMatrix: true },
    { key: 'FORM_2',         group: 'WEEKLY',         short: '2. ปชช. (12 ข้อ)',          label: '2. ความต้องการ ปชช. (12 ข้อ / เอกสาร 6)',    folderName: '02_ความต้องการปชช_12ข้อ',                      keywords: ['12ข้อ', '12 ข้อ', '11 ด้าน', 'เอกสาร 6', 'ความต้องการของ ปชช. (1)'], isCustom: false, status: 'ACTIVE', showInMatrix: true },
    { key: 'FORM_3',         group: 'WEEKLY',         short: '3. ปชช. (4 ข้อ)',           label: '3. ความต้องการ ปชช. (4 ด้าน / เอกสาร 6)',    folderName: '03_ความต้องการปชช_4ข้อ',                       keywords: ['4ข้อ', '4 ข้อ', '4 ด้าน', 'เอกสาร 6', 'เร่งด่วน'], isCustom: false, status: 'ACTIVE', showInMatrix: true },
    { key: 'FORM_4',         group: 'WEEKLY',         short: '4. คนคลุ้มคลั่ง',           label: '4. จำนวนคนคลุ้มคลั่ง',                        folderName: '04_บุคคลคลุ้มคลั่ง',                           keywords: ['คลุ้มคลั่ง', 'ประเภทคน', 'จิตเวช', '4.'], isCustom: false, status: 'ACTIVE', showInMatrix: true },
    { key: 'FORM_5',         group: 'WEEKLY',         short: '5. พื้นที่สื่อ (เอก3)',      label: '5. ครอบครองพื้นที่สื่อ (เอกสาร 3 • รายเดือน)', folderName: '05_การครอบครองพื้นที่สื่อ',                   keywords: ['เอกสาร 3', 'สื่อ', 'ครอบครอง', 'ประชาสัมพันธ์', 'tiktok', 'facebook', '5.'], isCustom: false, status: 'ACTIVE', showInMatrix: true },
    { key: 'FORM_7',         group: 'WEEKLY',         short: '7. ขึ้นทะเบียนคลุ้มคลั่ง',  label: '7. ขึ้นทะเบียนบุคคลคลุ้มคลั่ง (เอกสารแนบ 2)', folderName: '04_บุคคลคลุ้มคลั่ง',                           keywords: ['ฟอร์ม7', 'ฟอร์ม 7', '7.', 'สำรวจบุคคล', 'ขึ้นทะเบียน', 'ขึ้นทะเบียนบุคคลคลุ้มคลั่ง', 'แยกประเภท', 'เอกสารแนบ 2', 'ได้รับการรักษา', 'ได้รับการบำบัด'], isCustom: false, status: 'ACTIVE', showInMatrix: true },

    // --- กลุ่ม 2: เอกสารโครงการฯ จัดตั้ง / อบรม / ใบสมัคร (10 ฟอร์ม) ---
    { key: 'FORM_TAMBON',    group: 'PROJECT_SETUP',  short: 'เอกสาร 1-1 ตร.ตำบล',        label: 'เอกสาร 1-1 ตำรวจประจำตำบล',                 folderName: '07_คำสั่งแต่งตั้งตำรวจประจำตำบล',              keywords: ['เอกสาร 1-1', 'ตำรวจประจำตำบล', 'แบ่งพื้นที่รับผิดชอบ'], isCustom: false, status: 'ACTIVE', showInMatrix: true },
    { key: 'FORM_WORKGROUP', group: 'PROJECT_SETUP',  short: 'เอกสาร 1-2 คณะทำงานฯ',      label: 'เอกสาร 1-2 คณะทำงานขับเคลื่อนฯ',            folderName: '08_คำสั่งจัดตั้งคณะทำงานขับเคลื่อนงานตร.ชุมชน', keywords: ['เอกสาร 1-2', 'คณะทำงานขับเคลื่อน', 'ตำรวจชุมชนประจำสถานี'], isCustom: false, status: 'ACTIVE', showInMatrix: true },
    { key: 'DOC_2',          group: 'PROJECT_SETUP',  short: 'เอกสาร 2 กำหนดวิชา',         label: 'เอกสาร 2 การกำหนดวิชา ชมส.',                folderName: '09_เอกสาร2_กำหนดวิชา_ชมส',                     keywords: ['เอกสาร 2', 'การกำหนดวิชา', 'ห้วงระยะเวลาการฝึกอบรม'], isCustom: false, status: 'ACTIVE', showInMatrix: true },
    { key: 'DOC_4_1',        group: 'PROJECT_SETUP',  short: 'เอกสาร 4-1 ใบสมัคร ตร.ฯ',   label: 'เอกสาร 4-1 ใบสมัครตำรวจเกษียณจิตอาสา',       folderName: '10_เอกสาร4_ใบสมัครและคัดเลือกตร.เกษียณ',       keywords: ['เอกสาร 4-1', 'ใบสมัครตำรวจเกษียณ'], isCustom: false, status: 'ACTIVE', showInMatrix: true },
    { key: 'DOC_4_2',        group: 'PROJECT_SETUP',  short: 'เอกสาร 4-2 คัดเลือก ตร.ฯ',  label: 'เอกสาร 4-2 คัดเลือกตำรวจเกษียณจิตอาสา',      folderName: '10_เอกสาร4_ใบสมัครและคัดเลือกตร.เกษียณ',       keywords: ['เอกสาร 4-2', 'ผู้ได้รับการคัดเลือกเป็นตำรวจเกษียณ', 'คำสั่งมอบหมายหน้าที่'], isCustom: false, status: 'ACTIVE', showInMatrix: true },
    { key: 'DOC_5',          group: 'PROJECT_SETUP',  short: 'เอกสาร 5 บูรณาการภาคี',      label: 'เอกสาร 5 บูรณาการร่วมกับภาคีเครือข่ายฯ',     folderName: '11_เอกสาร5_บูรณาการภาคีเครือข่าย',             keywords: ['เอกสาร 5', 'บูรณาการร่วมกับภาคี', 'ข้อมูลฝ่ายปกครอง'], isCustom: false, status: 'ACTIVE', showInMatrix: true },
    { key: 'DOC_7',          group: 'PROJECT_SETUP',  short: 'เอกสาร 7 ตรวจเยี่ยมชุมชน',   label: 'เอกสาร 7 แผนการตรวจเยี่ยมชุมชน/หมู่บ้าน',    folderName: '12_เอกสาร7_แผนตรวจเยี่ยมชุมชน',                keywords: ['เอกสาร 7', 'แผนการตรวจเยี่ยม', 'ตรวจเยี่ยมชุมชน'], isCustom: false, status: 'ACTIVE', showInMatrix: true },
    { key: 'DOC_9_1',        group: 'PROJECT_SETUP',  short: 'เอกสาร 9-1 ใบสมัครภาคี',    label: 'เอกสาร 9-1 ใบสมัครภาคีเครือข่ายประชาชน',      folderName: '14_เอกสาร9_ภาคีเครือข่ายและฝึกอบรม',           keywords: ['เอกสาร 9-1', 'ใบสมัครภาคี'], isCustom: false, status: 'ACTIVE', showInMatrix: true },
    { key: 'DOC_9_2',        group: 'PROJECT_SETUP',  short: 'เอกสาร 9-2 ภาคีฯ/CRIMES',   label: 'เอกสาร 9-2 จำนวนภาคีเครือข่ายฯ (CRIMES)',    folderName: '14_เอกสาร9_ภาคีเครือข่ายและฝึกอบรม',           keywords: ['เอกสาร 9-2', 'จำนวนภาคีเครือข่ายภาคประชาชน', 'crimes'], isCustom: false, status: 'ACTIVE', showInMatrix: true },
    { key: 'DOC_9_3',        group: 'PROJECT_SETUP',  short: 'เอกสาร 9-3 ฝึกอบรมภาคี',    label: 'เอกสาร 9-3 โครงการฝึกอบรมภาคีเครือข่ายฯ',    folderName: '14_เอกสาร9_ภาคีเครือข่ายและฝึกอบรม',           keywords: ['เอกสาร 9-3', 'โครงการฝึกอบรมภาคี', 'ผู้ผ่านการฝึกอบรม'], isCustom: false, status: 'ACTIVE', showInMatrix: true },

    // --- กลุ่ม 3: เอกสารโครงการฯ ผลการปฏิบัติ รอบ 6 / 12 เดือน (9 ฟอร์ม) ---
    { key: 'DOC_8',          group: 'PROJECT_REPORT', short: 'เอกสาร 8 แพทย์เคลื่อนที่',   label: 'เอกสาร 8 หน่วยแพทย์เคลื่อนที่ (รพ.ตร.)',     folderName: '13_เอกสาร8_หน่วยแพทย์เคลื่อนที่_รพ.ตร',        keywords: ['เอกสาร 8', 'หน่วยแพทย์เคลื่อนที่', 'รพ.ตร.'], isCustom: false, status: 'ACTIVE', showInMatrix: true },
    { key: 'DOC_10',         group: 'PROJECT_REPORT', short: 'เอกสาร 10 ผล ชมส. 8 ข้อ',   label: 'เอกสาร 10 ผลการปฏิบัติงาน ชมส. (8 กิจกรรม)', folderName: '15_เอกสาร10_ผลปฏิบัติงานชมส_8กิจกรรม',         keywords: ['เอกสาร 10', 'community x-ray', 'd.a.r.e', 'cpted'], isCustom: false, status: 'ACTIVE', showInMatrix: true },
    { key: 'DOC_11_1',       group: 'PROJECT_REPORT', short: 'เอกสาร 11-1 ตร.เกษียณ/ภาคี', label: 'เอกสาร 11-1 ผลปฏิบัติ ตร.เกษียณฯ และภาคีฯ',  folderName: '16_เอกสาร11_ผลปฏิบัติตร.เกษียณ_ภาคี_อสตบ',     keywords: ['เอกสาร 11-1', 'ผลการปฏิบัติตำรวจเกษียณจิตอาสาและภาคี'], isCustom: false, status: 'ACTIVE', showInMatrix: true },
    { key: 'DOC_11_2',       group: 'PROJECT_REPORT', short: 'เอกสาร 11-2 ผล อสตบ.',      label: 'เอกสาร 11-2 ผลการปฏิบัติอาสาสมัครตำรวจบ้าน', folderName: '16_เอกสาร11_ผลปฏิบัติตร.เกษียณ_ภาคี_อสตบ',     keywords: ['เอกสาร 11-2', 'อาสาสมัครตำรวจบ้าน', 'อสตบ'], isCustom: false, status: 'ACTIVE', showInMatrix: true },
    { key: 'DOC_12_1',       group: 'PROJECT_REPORT', short: 'เอกสาร 12.1 ก.ต.ช. อปท.',   label: 'เอกสาร 12.1 ระเบียบ ก.ต.ช. (อปท.)',          folderName: '17_เอกสาร12_ระเบียบกตช_อปท_เอกชน_ชุมชน',       keywords: ['เอกสาร 12.1', 'อุดหนุนจาก อปท', 'งบประมาณจาก อปท'], isCustom: false, status: 'ACTIVE', showInMatrix: true },
    { key: 'DOC_12_2',       group: 'PROJECT_REPORT', short: 'เอกสาร 12.2 ก.ต.ช. เอกชน',  label: 'เอกสาร 12.2 ระเบียบ ก.ต.ช. (ภาคเอกชน)',      folderName: '17_เอกสาร12_ระเบียบกตช_อปท_เอกชน_ชุมชน',       keywords: ['เอกสาร 12.2', 'องค์กรภาคเอกชน'], isCustom: false, status: 'ACTIVE', showInMatrix: true },
    { key: 'DOC_12_3',       group: 'PROJECT_REPORT', short: 'เอกสาร 12.3 ก.ต.ช. ชุมชน',  label: 'เอกสาร 12.3 ระเบียบ ก.ต.ช. (ชุมชน)',         folderName: '17_เอกสาร12_ระเบียบกตช_อปท_เอกชน_ชุมชน',       keywords: ['เอกสาร 12.3', 'อุดหนุนจากชุมชน', 'งบประมาณจากชุมชน'], isCustom: false, status: 'ACTIVE', showInMatrix: true },
    { key: 'DOC_13',         group: 'PROJECT_REPORT', short: 'เอกสาร 13 ตรวจติดตามหน่วย',  label: 'เอกสาร 13 ผลการตรวจสอบติดตามหน่วยในสังกัด',  folderName: '18_เอกสาร13_ตรวจติดตามหน่วยในสังกัด',          keywords: ['เอกสาร 13', 'ผลการตรวจสอบติดตามการปฏิบัติงาน'], isCustom: false, status: 'ACTIVE', showInMatrix: true },
    { key: 'DOC_18_5',       group: 'PROJECT_REPORT', short: 'เอกสาร 18-5 ตำบลชายแดน',    label: 'เอกสาร 18-5 โครงการตำบลตามแนวชายแดนฯ',       folderName: '19_เอกสาร18-5_ตำบลตามแนวชายแดน',               keywords: ['เอกสาร 18-5', 'ตำบลตามแนวชายแดน', 'ธรรมนูญชุมชน'], isCustom: false, status: 'ACTIVE', showInMatrix: true },

    // --- กลุ่ม 4: อื่นๆ ---
    { key: 'OTHER',          group: 'OTHER',          short: 'อื่นๆ / MOU',               label: 'อื่นๆ / คำสั่ง / MOU',                       folderName: '06_รายงานอื่นๆ_และคำสั่ง',                      keywords: ['คำสั่ง', 'mou', 'บันทึกข้อตกลง'], isCustom: false, status: 'ACTIVE', showInMatrix: true }
  ];

  const DEFAULT_BUREAU_DIVISIONS = {
    'บช.น.': ['บก.น.1', 'บก.น.2', 'บก.น.3', 'บก.น.4', 'บก.น.5', 'บก.น.6', 'บก.น.7', 'บก.น.8', 'บก.น.9'],
    'ภ.1': ['ภ.จว.ชัยนาท', 'ภ.จว.นนทบุรี', 'ภ.จว.ปทุมธานี', 'ภ.จว.พระนครศรีอยุธยา', 'ภ.จว.ลพบุรี', 'ภ.จว.สมุทรปราการ', 'ภ.จว.สระบุรี', 'ภ.จว.สิงห์บุรี', 'ภ.จว.อ่างทอง'],
    'ภ.2': ['ภ.จว.จันทบุรี', 'ภ.จว.ฉะเชิงเทรา', 'ภ.จว.ชลบุรี', 'ภ.จว.ตราด', 'ภ.จว.นครนายก', 'ภ.จว.ปราจีนบุรี', 'ภ.จว.ระยอง', 'ภ.จว.สระแก้ว'],
    'ภ.3': ['ภ.จว.ชัยภูมิ', 'ภ.จว.นครราชสีมา', 'ภ.จว.บุรีรัมย์', 'ภ.จว.ยโสธร', 'ภ.จว.ศรีสะเกษ', 'ภ.จว.สุรินทร์', 'ภ.จว.อำนาจเจริญ', 'ภ.จว.อุบลราชธานี'],
    'ภ.4': ['ภ.จว.กาฬสินธุ์', 'ภ.จว.ขอนแก่น', 'ภ.จว.นครพนม', 'ภ.จว.บึงกาฬ', 'ภ.จว.มหาสารคาม', 'ภ.จว.มุกดาหาร', 'ภ.จว.ร้อยเอ็ด', 'ภ.จว.เลย', 'ภ.จว.สกลนคร', 'ภ.จว.หนองคาย', 'ภ.จว.หนองบัวลำภู', 'ภ.จว.อุดรธานี'],
    'ภ.5': ['ภ.จว.เชียงราย', 'ภ.จว.เชียงใหม่', 'ภ.จว.น่าน', 'ภ.จว.พะเยา', 'ภ.จว.แพร่', 'ภ.จว.แม่ฮ่องสอน', 'ภ.จว.ลำปาง', 'ภ.จว.ลำพูน'],
    'ภ.6': ['ภ.จว.กำแพงเพชร', 'ภ.จว.ตาก', 'ภ.จว.นครสวรรค์', 'ภ.จว.พิจิตร', 'ภ.จว.พิษณุโลก', 'ภ.จว.เพชรบูรณ์', 'ภ.จว.สุโขทัย', 'ภ.จว.อุตรดิตถ์', 'ภ.จว.อุทัยธานี'],
    'ภ.7': ['ภ.จว.กาญจนบุรี', 'ภ.จว.นครปฐม', 'ภ.จว.ประจวบคีรีขันธ์', 'ภ.จว.เพชรบุรี', 'ภ.จว.ราชบุรี', 'ภ.จว.สมุทรสงคราม', 'ภ.จว.สมุทรสาคร', 'ภ.จว.สุพรรณบุรี'],
    'ภ.8': ['ภ.จว.กระบี่', 'ภ.จว.ชุมพร', 'ภ.จว.นครศรีธรรมราช', 'ภ.จว.พังงา', 'ภ.จว.ภูเก็ต', 'ภ.จว.ระนอง', 'ภ.จว.สุราษฎร์ธานี'],
    'ภ.9': ['ภ.จว.ตรัง', 'ภ.จว.นราธิวาส', 'ภ.จว.ปัตตานี', 'ภ.จว.พัทลุง', 'ภ.จว.ยะลา', 'ภ.จว.สงขลา', 'ภ.จว.สตูล'],
    'รพ.ตร.': ['รพ.ตร.', 'กลุ่มงานเวชศาสตร์ครอบครัว รพ.ตร.', 'หน่วยแพทย์เคลื่อนที่ รพ.ตร.'],
    'บช.ศ.': ['บช.ศ.'],
    'รร.นรต.': ['รร.นรต.'],
    'วพ.ตร.': ['วพ.ตร.', 'วิทยาลัยการตำรวจ'],
    'บช.ตชด.': ['บช.ตชด.', 'บก.ตชด.ภาค 1', 'บก.ตชด.ภาค 2', 'บก.ตชด.ภาค 3', 'บก.ตชด.ภาค 4'],
    'ศฝร.บช.น.': ['ศฝร.บช.น.'],
    'ศฝร.ภ.1': ['ศฝร.ภ.1'],
    'ศฝร.ภ.2': ['ศฝร.ภ.2'],
    'ศฝร.ภ.3': ['ศฝร.ภ.3'],
    'ศฝร.ภ.4': ['ศฝร.ภ.4'],
    'ศฝร.ภ.5': ['ศฝร.ภ.5'],
    'ศฝร.ภ.6': ['ศฝร.ภ.6'],
    'ศฝร.ภ.7': ['ศฝร.ภ.7'],
    'ศฝร.ภ.8': ['ศฝร.ภ.8'],
    'ศฝร.ภ.9': ['ศฝร.ภ.9']
  };

  const DEFAULT_BUREAU_PROVINCE_HINTS = {
    'บช.น.': ['นครบาล', 'บก.น.', 'บกน', 'กทม', 'กรุงเทพ'],
    'ภ.1': ['ชัยนาท', 'นนทบุรี', 'ปทุมธานี', 'อยุธยา', 'ลพบุรี', 'สมุทรปราการ', 'สระบุรี', 'สิงห์บุรี', 'อ่างทอง'],
    'ภ.2': ['จันทบุรี', 'ฉะเชิงเทรา', 'ชลบุรี', 'ตราด', 'นครนายก', 'ปราจีนบุรี', 'ระยอง', 'สระแก้ว'],
    'ภ.3': ['ชัยภูมิ', 'นครราชสีมา', 'โคราช', 'บุรีรัมย์', 'ยโสธร', 'ศรีสะเกษ', 'สุรินทร์', 'อำนาจเจริญ', 'อุบลราชธานี'],
    'ภ.4': ['กาฬสินธุ์', 'ขอนแก่น', 'นครพนม', 'บึงกาฬ', 'มหาสารคาม', 'มุกดาหาร', 'ร้อยเอ็ด', 'เลย', 'สกลนคร', 'หนองคาย', 'หนองบัวลำภู', 'อุดรธานี'],
    'ภ.5': ['เชียงราย', 'เชียงใหม่', 'น่าน', 'พะเยา', 'แพร่', 'แม่ฮ่องสอน', 'ลำปาง', 'ลำพูน'],
    'ภ.6': ['กำแพงเพชร', 'ตาก', 'นครสวรรค์', 'พิจิตร', 'พิษณุโลก', 'เพชรบูรณ์', 'สุโขทัย', 'อุตรดิตถ์', 'อุทัยธานี'],
    'ภ.7': ['กาญจนบุรี', 'นครปฐม', 'ประจวบคีรีขันธ์', 'เพชรบุรี', 'ราชบุรี', 'สมุทรสงคราม', 'สมุทรสาคร', 'สุพรรณบุรี'],
    'ภ.8': ['กระบี่', 'ชุมพร', 'นครศรีธรรมราช', 'พังงา', 'ภูเก็ต', 'ระนอง', 'สุราษฎร์ธานี'],
    'ภ.9': ['ตรัง', 'นราธิวาส', 'ปัตตานี', 'พัทลุง', 'ยะลา', 'สงขลา', 'สตูล'],
    'รพ.ตร.': ['รพ.ตร.', 'โรงพยาบาลตำรวจ', 'แพทย์เคลื่อนที่'],
    'บช.ศ.': ['บช.ศ.', 'กองบัญชาการศึกษา'],
    'รร.นรต.': ['รร.นรต.', 'โรงเรียนนายร้อยตำรวจ'],
    'วพ.ตร.': ['วพ.ตร.', 'วิทยาลัยการตำรวจ'],
    'บช.ตชด.': ['บช.ตชด.', 'ตชด.', 'ตำรวจตระเวนชายแดน'],
    'ศฝร.บช.น.': ['ศฝร.บช.น.', 'ศฝร.นครบาล'],
    'ศฝร.ภ.1': ['ศฝร.ภ.1', 'ศฝร.ภาค 1'],
    'ศฝร.ภ.2': ['ศฝร.ภ.2', 'ศฝร.ภาค 2'],
    'ศฝร.ภ.3': ['ศฝร.ภ.3', 'ศฝร.ภาค 3'],
    'ศฝร.ภ.4': ['ศฝร.ภ.4', 'ศฝร.ภาค 4'],
    'ศฝร.ภ.5': ['ศฝร.ภ.5', 'ศฝร.ภาค 5'],
    'ศฝร.ภ.6': ['ศฝร.ภ.6', 'ศฝร.ภาค 6'],
    'ศฝร.ภ.7': ['ศฝร.ภ.7', 'ศฝร.ภาค 7'],
    'ศฝร.ภ.8': ['ศฝร.ภ.8', 'ศฝร.ภาค 8'],
    'ศฝร.ภ.9': ['ศฝร.ภ.9', 'ศฝร.ภาค 9']
  };

  // หมุดหมายแผนการประเมินผลและตรวจติดตาม (ข้อ 14–17 และข้อ 19 ตามหนังสือ ผอ. ที่ 0007.24/2097)
  const DEFAULT_PROJECT_MILESTONES_2570 = [
    { id: 'MS_14', docNo: 'เอกสาร 14', title: 'ตร. ออกให้คำแนะนำแนวทางการประเมินผลการปฏิบัติงานของสถานีตำรวจ', startDate: '2027-03-01', endDate: '2027-03-31', periodText: 'ห้วงเดือน มี.ค. 70', unitText: 'ตร. (สยศ.ตร./ผอ.)' },
    { id: 'MS_15', docNo: 'เอกสาร 15', title: 'บก.น.1-9 / ภ.จว. ประเมินผลการปฏิบัติงานของสถานีตำรวจในสังกัด', startDate: '2027-05-01', endDate: '2027-05-31', periodText: 'ห้วงเดือน พ.ค. 70', unitText: 'ทุก บก./ภ.จว.' },
    { id: 'MS_16', docNo: 'เอกสาร 16', title: 'บช.น. และ ภ.1-9 ประเมินผลการปฏิบัติงานของสถานีตำรวจในสังกัด', startDate: '2027-06-01', endDate: '2027-06-30', periodText: 'ห้วงเดือน มิ.ย. 70', unitText: 'บช.น. และ ภ.1-9' },
    { id: 'MS_17', docNo: 'เอกสาร 17', title: 'ตร. ออกประเมินผลการปฏิบัติงานของสถานีตำรวจ ในสังกัด บช.น. และ ภ.1-9', startDate: '2027-07-01', endDate: '2027-08-31', periodText: 'ห้วงเดือน ก.ค. – ส.ค. 70', unitText: 'ตร. (ตรวจ 10 บช.)' },
    { id: 'MS_19', docNo: 'เอกสาร 19', title: 'ตร. ออกตรวจติดตามผลการปฏิบัติงานของสถานีตำรวจที่มีพื้นที่รับผิดชอบตามแนวชายแดน', startDate: '2027-08-01', endDate: '2027-09-30', periodText: 'ห้วงเดือน ส.ค. – ก.ย. 70', unitText: 'ตร. (ตรวจ ภ.2-9)' }
  ];

  const DEFAULT_FORM_2_ITEMS = [
    { key: 'c1',  no: 1,  short: '1.คดีกลุ่ม 1 (ชีวิตร่างกายฯ)', title: 'ปัญหาที่เกี่ยวกับคดีกลุ่ม 1 ความผิดเกี่ยวกับชีวิต ร่างกาย และเพศ' },
    { key: 'c2',  no: 2,  short: '2.คดีกลุ่ม 2 (ทรัพย์)',        title: 'ปัญหาที่เกี่ยวกับคดีกลุ่ม 2 ความผิดเกี่ยวกับทรัพย์' },
    { key: 'c3',  no: 3,  short: '3.คดีกลุ่ม 3 (พิเศษ)',         title: 'ปัญหาที่เกี่ยวกับคดีกลุ่ม 3 ความผิดพิเศษ (ค้ามนุษย์, ลิขสิทธิ์, ป่าไม้ ฯลฯ)' },
    { key: 'c4',  no: 4,  short: '4.คดีกลุ่ม 4 (รัฐเสียหาย)',    title: 'ปัญหาที่เกี่ยวกับคดีกลุ่ม 4 ความผิดที่รัฐเป็นผู้เสียหาย (ยกเว้นคดียาเสพติด)' },
    { key: 'c5',  no: 5,  short: '5.ยาเสพติด',                   title: 'ปัญหาด้านยาเสพติด' },
    { key: 'c6',  no: 6,  short: '6.ความปลอดภัยชุมชน',           title: 'ปัญหาความปลอดภัยในชีวิตและทรัพย์สินในชุมชน เช่น คนคลุ้มคลั่งอาละวาด, คนวิกลจริต, ปัญหาช้างป่าบุกรุก, ทำลายทรัพย์สินของประชาชน' },
    { key: 'c7',  no: 7,  short: '7.ความขัดแย้งชุมชน',           title: 'ปัญหาความขัดแย้งในชุมชน เช่น จอดรถกีดขวางหน้าบ้าน การรุกล้ำพื้นที่บุคคลในหมู่บ้าน/ชุมชน' },
    { key: 'c8',  no: 8,  short: '8.ความไม่เป็นระเบียบฯ',        title: 'ปัญหาความไม่เป็นระเบียบเรียบร้อยของชุมชน เช่น การรวมตัวของกลุ่มวัยรุ่น, การเปิดเพลงเสียงดัง, ดื่มสุราส่งเสียงดัง, คนเร่ร่อนในหมู่บ้าน/ชุมชน' },
    { key: 'c9',  no: 9,  short: '9.เศรษฐกิจ/ปากท้อง',           title: 'ปัญหาด้านเศรษฐกิจ ปากท้องของประชาชน เช่น ราคาผลผลิตทางการเกษตรตกต่ำ, การตกงาน' },
    { key: 'c10', no: 10, short: '10.สิ่งแวดล้อม/คุณภาพชีวิต',   title: 'ปัญหาด้านสิ่งแวดล้อมและคุณภาพชีวิต เช่น บุคคลไร้สัญชาติ, บุคคลที่ไม่มีชื่อในฐานข้อมูลทะเบียนราษฎร์, อาคารที่ปล่อยรกร้าง, การทิ้งขยะ, การสร้างมลพิษในหมู่บ้าน/ชุมชน' },
    { key: 'c11', no: 11, short: '11.ความรุนแรงครอบครัว',        title: 'ปัญหาความรุนแรงในครอบครัว' },
    { key: 'c12', no: 12, short: '12.ปัญหาอื่นๆ',                title: 'ปัญหาอื่น ๆ' }
  ];

  // ตารางกำหนดส่งเริ่มต้น ครบ 27 แบบฟอร์ม ตรงตามหนังสือ ผอ. ที่ 0007.24/2097
  const DEFAULT_FORM_SCHEDULES_JS = {
    FORM_1_1:       { scheduleType: 'WEEKLY',      dueDate: '',           dueDate6M: '',           dueDate12M: '',           dayOfMonth: 0,  warnDays: 2,  note: 'รายงานประจำทุกวันพฤหัสบดี' },
    FORM_1_2:       { scheduleType: 'WEEKLY',      dueDate: '',           dueDate6M: '',           dueDate12M: '',           dayOfMonth: 0,  warnDays: 2,  note: 'รายงานประจำทุกวันพฤหัสบดี' },
    FORM_2:         { scheduleType: 'WEEKLY',      dueDate: '',           dueDate6M: '',           dueDate12M: '',           dayOfMonth: 0,  warnDays: 2,  note: 'ทุกวันพฤหัสบดีของสัปดาห์ (เอกสาร 6 แนวทางฯ ข้อ 3.1.5)' },
    FORM_3:         { scheduleType: 'WEEKLY',      dueDate: '',           dueDate6M: '',           dueDate12M: '',           dayOfMonth: 0,  warnDays: 2,  note: 'ทุกวันพฤหัสบดีของสัปดาห์ (เอกสาร 6 แนวทางฯ ข้อ 3.1.5)' },
    FORM_4:         { scheduleType: 'WEEKLY',      dueDate: '',           dueDate6M: '',           dueDate12M: '',           dayOfMonth: 0,  warnDays: 2,  note: 'รายงานประจำทุกวันพฤหัสบดี' },
    FORM_5:         { scheduleType: 'MONTHLY',     dueDate: '',           dueDate6M: '',           dueDate12M: '',           dayOfMonth: 15, warnDays: 5,  note: 'ทุกวันที่ 15 ของเดือน (เอกสาร 3 แนวทางฯ ข้อ 2.3)' },
    FORM_7:         { scheduleType: 'WEEKLY',      dueDate: '',           dueDate6M: '',           dueDate12M: '',           dayOfMonth: 0,  warnDays: 2,  note: 'รายงานประจำทุกวันพฤหัสบดี (เอกสารแนบ 2 ขึ้นทะเบียนบุคคลคลุ้มคลั่งแยกประเภท)' },
    FORM_TAMBON:    { scheduleType: 'FIXED_DATE',  dueDate: '2026-12-15', dueDate6M: '',           dueDate12M: '',           dayOfMonth: 0,  warnDays: 7,  note: '15 ธ.ค. 69 (เอกสาร 1 แนวทางฯ ข้อ 1.1)' },
    FORM_WORKGROUP: { scheduleType: 'FIXED_DATE',  dueDate: '2026-12-15', dueDate6M: '',           dueDate12M: '',           dayOfMonth: 0,  warnDays: 7,  note: '15 ธ.ค. 69 (เอกสาร 1 แนวทางฯ ข้อ 1.1)' },
    DOC_2:          { scheduleType: 'FIXED_DATE',  dueDate: '2026-12-20', dueDate6M: '',           dueDate12M: '',           dayOfMonth: 0,  warnDays: 7,  note: '20 ธ.ค. 69 • บช.ศ., รร.นรต., วพ.ตร., ศฝร.บช.น., ศฝร.ภ.1-9 (แนวทางฯ ข้อ 2.1)' },
    DOC_4_1:        { scheduleType: 'FIXED_DATE',  dueDate: '2027-02-05', dueDate6M: '',           dueDate12M: '',           dayOfMonth: 0,  warnDays: 14, note: '5 ก.พ. 70 (แนวทางฯ ข้อ 3.1.3 • มีผู้สมัครเพิ่มรายงานเพิ่มเติมได้)' },
    DOC_4_2:        { scheduleType: 'FIXED_DATE',  dueDate: '2027-02-05', dueDate6M: '',           dueDate12M: '',           dayOfMonth: 0,  warnDays: 14, note: '5 ก.พ. 70 (แนวทางฯ ข้อ 3.1.3 • มีผู้สมัครเพิ่มรายงานเพิ่มเติมได้)' },
    DOC_5:          { scheduleType: 'FIXED_DATE',  dueDate: '2027-02-20', dueDate6M: '',           dueDate12M: '',           dayOfMonth: 0,  warnDays: 14, note: '20 ก.พ. 70 (แนวทางฯ ข้อ 3.1.4)' },
    DOC_7:          { scheduleType: 'MONTHLY',     dueDate: '',           dueDate6M: '',           dueDate12M: '',           dayOfMonth: 10, warnDays: 5,  note: 'ทุกวันที่ 10 ของเดือน (เอกสาร 7 แนวทางฯ ข้อ 3.1.6)' },
    DOC_9_1:        { scheduleType: 'FIXED_DATE',  dueDate: '2027-02-20', dueDate6M: '',           dueDate12M: '',           dayOfMonth: 0,  warnDays: 14, note: '20 ก.พ. 70 บช.ส่ง ตร. (9.1-9.2 เสร็จภายใน 10 ก.พ., 9.3 ภายใน 15 ก.พ. • ข้อ 3.3.1)' },
    DOC_9_2:        { scheduleType: 'FIXED_DATE',  dueDate: '2027-02-20', dueDate6M: '',           dueDate12M: '',           dayOfMonth: 0,  warnDays: 14, note: '20 ก.พ. 70 บช.ส่ง ตร. + บันทึก CRIMES (แนวทางฯ ข้อ 3.3.1)' },
    DOC_9_3:        { scheduleType: 'FIXED_DATE',  dueDate: '2027-02-20', dueDate6M: '',           dueDate12M: '',           dayOfMonth: 0,  warnDays: 14, note: '20 ก.พ. 70 บช.ส่ง ตร. (บก.ส่ง บช. 15 ก.พ. 70 • แนวทางฯ ข้อ 3.3.1)' },
    DOC_8:          { scheduleType: 'SEMI_ANNUAL', dueDate: '',           dueDate6M: '2027-04-03', dueDate12M: '2027-10-05', dayOfMonth: 0,  warnDays: 15, note: 'รพ.ตร. รอบ 6 ด. ภายใน 3 เม.ย. 70 / รอบ 12 ด. ภายใน 5 ต.ค. 70 (ข้อ 3.2.3)' },
    DOC_10:         { scheduleType: 'SEMI_ANNUAL', dueDate: '',           dueDate6M: '2027-04-03', dueDate12M: '2027-10-02', dayOfMonth: 0,  warnDays: 15, note: 'รอบ 6 ด. ภายใน 3 เม.ย. 70 / รอบ 12 ด. ภายใน 2 ต.ค. 70 (ภาพกิจกรรมละ 4 ภาพ)' },
    DOC_11_1:       { scheduleType: 'SEMI_ANNUAL', dueDate: '',           dueDate6M: '2027-04-03', dueDate12M: '2027-10-02', dayOfMonth: 0,  warnDays: 15, note: 'รอบ 6 ด. ภายใน 3 เม.ย. 70 / รอบ 12 ด. ภายใน 2 ต.ค. 70' },
    DOC_11_2:       { scheduleType: 'SEMI_ANNUAL', dueDate: '',           dueDate6M: '2027-04-03', dueDate12M: '2027-10-02', dayOfMonth: 0,  warnDays: 15, note: 'รอบ 6 ด. ภายใน 3 เม.ย. 70 / รอบ 12 ด. ภายใน 2 ต.ค. 70 (ภาพอย่างน้อย 4 ภาพ)' },
    DOC_12_1:       { scheduleType: 'SEMI_ANNUAL', dueDate: '',           dueDate6M: '2027-04-08', dueDate12M: '2027-10-07', dayOfMonth: 0,  warnDays: 15, note: 'รอบ 6 ด. ภายใน 8 เม.ย. 70 / รอบ 12 ด. ภายใน 7 ต.ค. 70 (แนวทางฯ ข้อ 3.3.3)' },
    DOC_12_2:       { scheduleType: 'SEMI_ANNUAL', dueDate: '',           dueDate6M: '2027-04-08', dueDate12M: '2027-10-07', dayOfMonth: 0,  warnDays: 15, note: 'รอบ 6 ด. ภายใน 8 เม.ย. 70 / รอบ 12 ด. ภายใน 7 ต.ค. 70 (แนวทางฯ ข้อ 3.3.3)' },
    DOC_12_3:       { scheduleType: 'SEMI_ANNUAL', dueDate: '',           dueDate6M: '2027-04-08', dueDate12M: '2027-10-07', dayOfMonth: 0,  warnDays: 15, note: 'รอบ 6 ด. ภายใน 8 เม.ย. 70 / รอบ 12 ด. ภายใน 7 ต.ค. 70 (แนวทางฯ ข้อ 3.3.3)' },
    DOC_13:         { scheduleType: 'SEMI_ANNUAL', dueDate: '',           dueDate6M: '2027-04-08', dueDate12M: '2027-10-07', dayOfMonth: 0,  warnDays: 15, note: 'รอบ 6 ด. ภายใน 8 เม.ย. 70 / รอบ 12 ด. ภายใน 7 ต.ค. 70 (พร้อมภาพถ่าย)' },
    DOC_18_5:       { scheduleType: 'SEMI_ANNUAL', dueDate: '',           dueDate6M: '2027-04-13', dueDate12M: '2027-10-12', dayOfMonth: 0,  warnDays: 15, note: 'เฉพาะ ภ.2-9 รอบ 6 ด. ภายใน 13 เม.ย. 70 / รอบ 12 ด. ภายใน 12 ต.ค. 70 (ข้อ 3.3.4)' },
    OTHER:          { scheduleType: 'ADHOC',       dueDate: '',           dueDate6M: '',           dueDate12M: '',           dayOfMonth: 0,  warnDays: 7,  note: 'เอกสารอื่นๆ / คำสั่ง / MOU ตามห้วงเวลา' }
  };

  // ==========================================================================
  // 2. โครงสร้างมาตรฐานครบทั้ง 27 แบบฟอร์ม (Fallback กรณีโหมดทดสอบ Preview)
  // ==========================================================================
  const DEFAULT_FORM_SCHEMAS = {
    FORM_1_1: {
      key: 'FORM_1_1', docNo: 'แบบฟอร์ม 1.1', group: 'WEEKLY', periodMode: 'WEEKLY', targetScope: 'BUREAUS_10', detailMode: 'BUREAU_SUMMARY',
      short: '1.1 ตำรวจเกษียณฯ', title: 'แบบฟอร์ม 1.1 รายงานจำนวนตำรวจเกษียณจิตอาสา (ระดับ 10 บช.)', unit: 'คน', primaryMetricKey: 'newCount',
      columns: [
        { key: 'prevCount',        group: '',       label: 'จำนวนตำรวจเกษียณจิตอาสา (เดิม)', type: 'number' },
        { key: 'newCount',         group: '',       label: 'จำนวนตำรวจเกษียณจิตอาสา (ใหม่)', type: 'manual_total', suggestSumOf: ['dutyPatrol', 'dutyTraffic', 'dutyCommunity', 'dutyInvestigator', 'dutyAdmin', 'dutyOther'] },
        { key: 'increased',        group: '',       label: 'จำนวนที่เพิ่มขึ้น',                type: 'computed', diffOf: ['newCount', 'prevCount'] },
        { key: 'dutyPatrol',       group: 'หน้าที่', label: 'ผู้ช่วยสายตรวจ',                  type: 'number' },
        { key: 'dutyTraffic',      group: 'หน้าที่', label: 'ผู้ช่วยงานจราจร',                 type: 'number' },
        { key: 'dutyCommunity',    group: 'หน้าที่', label: 'ตำรวจชุมชนสัมพันธ์',               type: 'number' },
        { key: 'dutyInvestigator', group: 'หน้าที่', label: 'ผู้ช่วยพนักงานสอบสวน',             type: 'number' },
        { key: 'dutyAdmin',        group: 'หน้าที่', label: 'งานธุรการ',                       type: 'number' },
        { key: 'dutyOther',        group: 'หน้าที่', label: 'อื่น ๆ',                          type: 'number' },
        { key: 'dutyTotal',        group: 'หน้าที่', label: 'รวมหน้าที่',                      type: 'computed', sumOf: ['dutyPatrol', 'dutyTraffic', 'dutyCommunity', 'dutyInvestigator', 'dutyAdmin', 'dutyOther'] },
        { key: 'note',             group: '',       label: 'หมายเหตุ',                         type: 'text', placeholder: 'ระบุข้อมูลเพิ่มเติม' }
      ]
    },
    FORM_1_2: {
      key: 'FORM_1_2', docNo: 'แบบฟอร์ม 1.2', group: 'WEEKLY', periodMode: 'WEEKLY', targetScope: 'BUREAUS_10', detailMode: 'LEGACY_ROSTER',
      short: '1.2 บัญชีรายชื่อฯ', title: 'แบบฟอร์ม 1.2 บัญชีรายชื่อตำรวจเกษียณจิตอาสา ประจำปีงบประมาณ พ.ศ. ๒๕๗๐', unit: 'คน', primaryMetricKey: 'totalPersons', supportsDivisions: true, supportsRoster: true,
      columns: [
        { key: 'totalPersons', group: '', label: 'รวมทั้งสิ้น (คน)', type: 'manual_total' },
        { key: 'fileLink',     group: '', label: 'ลิงก์ไฟล์บัญชีรายชื่อ (จาก LINE)', type: 'link' },
        { key: 'note',         group: '', label: 'หมายเหตุ', type: 'text' }
      ],
      detailColumns: [
        { key: 'division', group: '', label: 'บก./ภ.จว.', type: 'division' },
        { key: 'station', group: '', label: 'สน./สภ.', type: 'text' },
        { key: 'rank', group: '', label: 'ยศ', type: 'text' },
        { key: 'fullName', group: '', label: 'ชื่อ-สกุล', type: 'text' },
        { key: 'phone', group: '', label: 'หมายเลขโทรศัพท์', type: 'text' },
        { key: 'subdistrict', group: 'ที่อยู่', label: 'ตำบล', type: 'text' },
        { key: 'district', group: 'ที่อยู่', label: 'อำเภอ', type: 'text' },
        { key: 'province', group: 'ที่อยู่', label: 'จังหวัด', type: 'text' },
        { key: 'note', group: '', label: 'หมายเหตุ', type: 'text' }
      ]
    },
    FORM_2: {
      key: 'FORM_2', docNo: 'แบบฟอร์ม 2', group: 'WEEKLY', periodMode: 'WEEKLY', targetScope: 'BUREAUS_10', detailMode: 'BUREAU_SUMMARY',
      short: '2. ปชช. (12 ข้อ)', title: 'แบบฟอร์ม 2 รายงานความต้องการในการแก้ไขปัญหาของประชาชน (1) 12 ข้อ (ระดับ 10 บช.)', unit: 'เรื่อง', primaryMetricKey: 'total',
      columns: [
        { key: 'c1',  group: 'หัวข้อปัญหาความต้องการของประชาชน 12 ข้อ (เรื่อง)', label: '1. คดีกลุ่ม 1', type: 'number' },
        { key: 'c2',  group: 'หัวข้อปัญหาความต้องการของประชาชน 12 ข้อ (เรื่อง)', label: '2. คดีกลุ่ม 2', type: 'number' },
        { key: 'c3',  group: 'หัวข้อปัญหาความต้องการของประชาชน 12 ข้อ (เรื่อง)', label: '3. คดีกลุ่ม 3', type: 'number' },
        { key: 'c4',  group: 'หัวข้อปัญหาความต้องการของประชาชน 12 ข้อ (เรื่อง)', label: '4. คดีกลุ่ม 4', type: 'number' },
        { key: 'c5',  group: 'หัวข้อปัญหาความต้องการของประชาชน 12 ข้อ (เรื่อง)', label: '5. ยาเสพติด', type: 'number' },
        { key: 'c6',  group: 'หัวข้อปัญหาความต้องการของประชาชน 12 ข้อ (เรื่อง)', label: '6. ความปลอดภัยชุมชน', type: 'number' },
        { key: 'c7',  group: 'หัวข้อปัญหาความต้องการของประชาชน 12 ข้อ (เรื่อง)', label: '7. ความขัดแย้งชุมชน', type: 'number' },
        { key: 'c8',  group: 'หัวข้อปัญหาความต้องการของประชาชน 12 ข้อ (เรื่อง)', label: '8. ความไม่เป็นระเบียบฯ', type: 'number' },
        { key: 'c9',  group: 'หัวข้อปัญหาความต้องการของประชาชน 12 ข้อ (เรื่อง)', label: '9. เศรษฐกิจ/ปากท้อง', type: 'number' },
        { key: 'c10', group: 'หัวข้อปัญหาความต้องการของประชาชน 12 ข้อ (เรื่อง)', label: '10. สิ่งแวดล้อมฯ', type: 'number' },
        { key: 'c11', group: 'หัวข้อปัญหาความต้องการของประชาชน 12 ข้อ (เรื่อง)', label: '11. ความรุนแรงครอบครัว', type: 'number' },
        { key: 'c12', group: 'หัวข้อปัญหาความต้องการของประชาชน 12 ข้อ (เรื่อง)', label: '12. ปัญหาอื่นๆ', type: 'number' },
        { key: 'total',    group: '', label: 'รวมทั้งสิ้น (เรื่อง)', type: 'computed', sumOf: ['c1','c2','c3','c4','c5','c6','c7','c8','c9','c10','c11','c12'] },
        { key: 'resolved', group: '', label: 'ดำเนินการแก้ไขแล้ว (เรื่อง)', type: 'number' },
        { key: 'note',     group: '', label: 'หมายเหตุ', type: 'text' }
      ]
    },
    FORM_3: {
      key: 'FORM_3', docNo: 'แบบฟอร์ม 3', group: 'WEEKLY', periodMode: 'WEEKLY', targetScope: 'BUREAUS_10', detailMode: 'BUREAU_SUMMARY',
      short: '3. ปชช. (4 ข้อ)', title: 'แบบฟอร์ม 3 รายงานความต้องการในการแก้ไขปัญหาของประชาชน (2) 4 ข้อเร่งด่วน (ระดับ 10 บช.)', unit: 'เรื่อง', primaryMetricKey: 'total',
      columns: [
        { key: 'streetRacingReported', group: 'เด็กแว้น (เรื่อง)', label: 'รับแจ้ง', type: 'number' },
        { key: 'streetRacingResolved', group: 'เด็กแว้น (เรื่อง)', label: 'แก้ไขแล้ว', type: 'number' },
        { key: 'drugReported',         group: 'ยาเสพติด (เรื่อง)', label: 'รับแจ้ง', type: 'number' },
        { key: 'drugResolved',         group: 'ยาเสพติด (เรื่อง)', label: 'แก้ไขแล้ว', type: 'number' },
        { key: 'mentalReported',       group: 'คนคลุ้มคลั่ง (เรื่อง)', label: 'รับแจ้ง', type: 'number' },
        { key: 'mentalResolved',       group: 'คนคลุ้มคลั่ง (เรื่อง)', label: 'แก้ไขแล้ว', type: 'number' },
        { key: 'domesticReported',     group: 'ความรุนแรงในครอบครัว (เรื่อง)', label: 'รับแจ้ง', type: 'number' },
        { key: 'domesticResolved',     group: 'ความรุนแรงในครอบครัว (เรื่อง)', label: 'แก้ไขแล้ว', type: 'number' },
        { key: 'total',                group: 'รวมทั้ง 4 ด้าน', label: 'รับแจ้งรวม', type: 'computed', sumOf: ['streetRacingReported', 'drugReported', 'mentalReported', 'domesticReported'] },
        { key: 'resolved',             group: 'รวมทั้ง 4 ด้าน', label: 'แก้ไขแล้วรวม', type: 'computed', sumOf: ['streetRacingResolved', 'drugResolved', 'mentalResolved', 'domesticResolved'] },
        { key: 'note',                 group: '', label: 'หมายเหตุ', type: 'text' }
      ]
    },
    FORM_4: {
      key: 'FORM_4', docNo: 'แบบฟอร์ม 4', group: 'WEEKLY', periodMode: 'WEEKLY', targetScope: 'BUREAUS_10', detailMode: 'BUREAU_SUMMARY',
      short: '4. คนคลุ้มคลั่ง', title: 'แบบฟอร์ม 4 รายงานจำนวนประเภทคนคลุ้มคลั่ง (ระดับ 10 บช.)', unit: 'คน', primaryMetricKey: 'total',
      columns: [
        { key: 'medicine', group: 'ประเภทคนคลุ้มคลั่ง', label: 'การใช้ยา (คน)', type: 'number' },
        { key: 'drugs', group: 'ประเภทคนคลุ้มคลั่ง', label: 'สารเสพติด (คน)', type: 'number' },
        { key: 'alcohol', group: 'ประเภทคนคลุ้มคลั่ง', label: 'ดื่มสุรา (คน)', type: 'number' },
        { key: 'psychiatric', group: 'ประเภทคนคลุ้มคลั่ง', label: 'จิตเวช (คน)', type: 'number' },
        { key: 'total', group: '', label: 'รวม', type: 'computed', sumOf: ['medicine', 'drugs', 'alcohol', 'psychiatric'] }
      ]
    },
    FORM_5: {
      key: 'FORM_5', docNo: 'แบบฟอร์ม 5 / เอกสาร ๓', group: 'WEEKLY', periodMode: 'MONTHLY', targetScope: 'BUREAUS_10', detailMode: 'BUREAU_SUMMARY',
      short: '5. พื้นที่สื่อ (เอก3)', title: 'แบบฟอร์ม 5 (เอกสาร ๓) การครอบครองพื้นที่สื่อประชาสัมพันธ์ รายเดือนทุกวันที่ 15 (ระดับ 10 บช.)', unit: 'โพสต์', primaryMetricKey: 'total',
      columns: [
        { key: 'fb', group: 'ช่องทาง Social Media (จำนวน content)', label: 'Facebook (โพสต์)', type: 'number' },
        { key: 'ig', group: 'ช่องทาง Social Media (จำนวน content)', label: 'Instagram (โพสต์)', type: 'number' },
        { key: 'tiktok', group: 'ช่องทาง Social Media (จำนวน content)', label: 'TikTok (โพสต์)', type: 'number' },
        { key: 'lineOfficial', group: 'ช่องทาง Social Media (จำนวน content)', label: 'LINE official (โพสต์)', type: 'number' },
        { key: 'other', group: 'ช่องทาง Social Media (จำนวน content)', label: 'อื่น ๆ (โพสต์)', type: 'number' },
        { key: 'total', group: '', label: 'รวม', type: 'computed', sumOf: ['fb', 'ig', 'tiktok', 'lineOfficial', 'other'] },
        { key: 'topDivision', group: '', label: 'หน่วยที่มียอดการโพสต์มากที่สุด', type: 'division' }
      ]
    },
    // แก้ไขหัวตาราง 2 ชั้นให้ตรงแบบรายงานการขึ้นทะเบียนบุคคลคลุ้มคลั่งแยกประเภท (เอกสารแนบ 2)
    FORM_7: {
      key: 'FORM_7', docNo: 'เอกสารแนบ 2', group: 'WEEKLY', periodMode: 'WEEKLY', targetScope: 'BUREAUS_10', detailMode: 'BUREAU_SUMMARY',
      short: '7. ขึ้นทะเบียนคลุ้มคลั่ง', title: 'แบบรายงานการขึ้นทะเบียนบุคคลคลุ้มคลั่งแยกประเภท ตำรวจภูธร ภาค..../ บช.น. (เอกสารแนบ 2)', unit: 'คน', primaryMetricKey: 'total',
      columns: [
        { key: 'total',          group: '',        label: 'จำนวนบุคคลคลุ้มคลั่งในพื้นที่ (คน)',      type: 'computed', sumOf: ['psychTreated', 'psychUntreated', 'drugTreated', 'drugUntreated'] },
        { key: 'psychTreated',   group: 'จิตเวช',   label: 'ได้รับการรักษา/กินยาต่อเนื่อง',          type: 'number' },
        { key: 'psychUntreated', group: 'จิตเวช',   label: 'ไม่ได้รับการรักษา/ไม่ได้กินยาต่อเนื่อง',  type: 'number' },
        { key: 'drugTreated',    group: 'ยาเสพติด', label: 'ได้รับการบำบัด/ได้กินยาต่อเนื่อง',        type: 'number' },
        { key: 'drugUntreated',  group: 'ยาเสพติด', label: 'ไม่ได้รับการบำบัด',                     type: 'number' },
        { key: 'note',           group: '',        label: 'หมายเหตุ',                              type: 'text', placeholder: 'ระบุหมายเหตุ (ถ้ามี)' }
      ]
    },
    FORM_TAMBON: {
      key: 'FORM_TAMBON', docNo: 'เอกสาร ๑-๑', group: 'PROJECT_SETUP', periodMode: 'PROJECT_INIT', targetScope: 'BUREAUS_10', detailMode: 'LEGACY_TAMBON',
      short: 'เอกสาร 1-1 ตร.ประจำตำบล', title: 'เอกสาร 1-1 แบบรายงานการออกคำสั่งแต่งตั้งเจ้าหน้าที่ตำรวจประจำตำบล และการแบ่งพื้นที่รับผิดชอบ ประจำปีงบประมาณ พ.ศ. ๒๕๗๐', unit: 'สถานี', primaryMetricKey: 'stationCount', supportsTambonList: true,
      columns: [
        { key: 'stationCount', group: '', label: 'จำนวนสถานีที่รายงาน (สถานี)', type: 'manual_total' },
        { key: 'orderDoneCount', group: 'สถานะคำสั่งแต่งตั้ง จนท.', label: 'ดำเนินการแล้ว (สถานี)', type: 'number' },
        { key: 'orderPendingCount', group: 'สถานะคำสั่งแต่งตั้ง จนท.', label: 'อยู่ระหว่างดำเนินการ (สถานี)', type: 'number' },
        { key: 'totalPoints', group: '', label: 'พื้นที่รับผิดชอบรวม (จุด)', type: 'number' },
        { key: 'totalOfficers', group: '', label: 'ผู้รับผิดชอบรวม (นาย)', type: 'number' },
        { key: 'note', group: '', label: 'หมายเหตุ', type: 'text' }
      ],
      detailColumns: [
        { key: 'division', group: '', label: 'บก./ภ.จว.', type: 'division' },
        { key: 'station', group: '', label: 'รายชื่อสถานี', type: 'text' },
        { key: 'orderStatus', group: '', label: 'คำสั่งแต่งตั้ง จนท. ระดับตำบล', type: 'select' },
        { key: 'areaPoints', group: '', label: 'พื้นที่รับผิดชอบ (จุด)', type: 'number' },
        { key: 'assignedOfficers', group: '', label: 'ผู้รับผิดชอบ (นาย)', type: 'number' },
        { key: 'contactPhone', group: '', label: 'เบอร์โทรติดต่อ', type: 'text' },
        { key: 'note', group: '', label: 'หมายเหตุ', type: 'text' }
      ]
    },
    FORM_WORKGROUP: {
      key: 'FORM_WORKGROUP', docNo: 'เอกสาร ๑-๒', group: 'PROJECT_SETUP', periodMode: 'PROJECT_INIT', targetScope: 'BUREAUS_10', detailMode: 'LEGACY_WORKGROUP',
      short: 'เอกสาร 1-2 คณะทำงานฯ', title: 'เอกสาร 1-2 แบบรายงานการออกคำสั่งจัดตั้งคณะทำงานขับเคลื่อนงานตำรวจชุมชนประจำสถานี ประจำปีงบประมาณ พ.ศ. ๒๕๗๐', unit: 'สถานี', primaryMetricKey: 'stationCount', supportsWorkgroupList: true,
      columns: [
        { key: 'stationCount', group: '', label: 'จำนวนสถานีที่รายงาน (สถานี)', type: 'manual_total' },
        { key: 'orderDoneCount', group: 'สถานะคำสั่งจัดตั้งคณะทำงานฯ', label: 'ดำเนินการแล้ว (สถานี)', type: 'number' },
        { key: 'orderPendingCount', group: 'สถานะคำสั่งจัดตั้งคณะทำงานฯ', label: 'อยู่ระหว่างดำเนินการ (สถานี)', type: 'number' },
        { key: 'totalReps', group: '', label: 'ผู้แทนจากสายงานต่าง ๆ รวม (นาย)', type: 'number' },
        { key: 'note', group: '', label: 'หมายเหตุ', type: 'text' }
      ],
      detailColumns: [
        { key: 'division', group: '', label: 'บก./ภ.จว.', type: 'division' },
        { key: 'station', group: '', label: 'รายชื่อสถานี', type: 'text' },
        { key: 'orderStatus', group: '', label: 'คำสั่งจัดตั้งคณะทำงานฯ', type: 'select' },
        { key: 'repCount', group: '', label: 'ผู้แทนจากสายงานต่าง ๆ (นาย)', type: 'number' },
        { key: 'contactPhone', group: '', label: 'เบอร์โทรติดต่อ (เลขาคณะทำงานฯ)', type: 'text' },
        { key: 'note', group: '', label: 'หมายเหตุ', type: 'text' }
      ]
    },
    DOC_2: {
      key: 'DOC_2', docNo: 'เอกสาร ๒', group: 'PROJECT_SETUP', periodMode: 'PROJECT_INIT', targetScope: 'TRAINING_13', detailMode: 'TABLE_LIST', allowNA: true,
      short: 'เอกสาร 2 กำหนดวิชา', title: 'เอกสาร ๒ แบบรายงาน การกำหนดวิชาที่เกี่ยวข้องกับงานชุมชนสัมพันธ์และการมีส่วนร่วมของประชาชน (บช.ศ., รร.นรต., วพ.ตร., ศฝร.บช.น., ศฝร.ภ.1-9)', unit: 'วิชา', primaryMetricKey: 'subjectCount',
      columns: [
        { key: 'subjectCount', group: '', label: 'จำนวนวิชาที่กำหนด (วิชา)', type: 'manual_total' },
        { key: 'courseCount', group: '', label: 'จำนวนหลักสูตร (หลักสูตร)', type: 'number' },
        { key: 'note', group: '', label: 'หมายเหตุ', type: 'text' }
      ],
      detailColumns: [
        { key: 'agency', group: '', label: 'หน่วยงาน (ศฝร./บก./หน่วยฝึก)', type: 'division', placeholder: 'ระบุชื่อหน่วยงาน' },
        { key: 'curriculum', group: '', label: 'หลักสูตร', type: 'text', placeholder: 'เช่น นสต. / ผกก. / สว.' },
        { key: 'subjectName', group: '', label: 'ชื่อวิชา', type: 'text', placeholder: 'ระบุชื่อวิชา' },
        { key: 'trainingPeriod', group: '', label: 'ห้วงระยะเวลาการฝึกอบรม', type: 'text', placeholder: 'เช่น ม.ค. – มี.ค. 70' },
        { key: 'note', group: '', label: 'หมายเหตุ', type: 'text' }
      ]
    },
    DOC_4_1: {
      key: 'DOC_4_1', docNo: 'เอกสาร ๔-๑', group: 'PROJECT_SETUP', periodMode: 'PROJECT_INIT', targetScope: 'BUREAUS_10', detailMode: 'BUREAU_SUMMARY',
      short: 'เอกสาร 4-1 ใบสมัคร ตร.ฯ', title: 'เอกสาร ๔-๑ สรุปการรวบรวมใบสมัคร ตำรวจเกษียณจิตอาสา (ระดับ 10 บช.)', unit: 'คน', primaryMetricKey: 'applicantCount',
      columns: [
        { key: 'applicantCount', group: '', label: 'จำนวนใบสมัครทั้งหมด (คน)', type: 'manual_total' },
        { key: 'verifiedCount', group: '', label: 'ตรวจสอบเอกสารครบถ้วน (คน)', type: 'number' },
        { key: 'fileLink', group: '', label: 'ลิงก์โฟลเดอร์/ไฟล์ใบสมัคร (Drive)', type: 'link' },
        { key: 'note', group: '', label: 'หมายเหตุ', type: 'text' }
      ]
    },
    DOC_4_2: {
      key: 'DOC_4_2', docNo: 'เอกสาร ๔-๒', group: 'PROJECT_SETUP', periodMode: 'PROJECT_INIT', targetScope: 'BUREAUS_10', detailMode: 'TABLE_LIST',
      short: 'เอกสาร 4-2 คัดเลือก ตร.ฯ', title: 'เอกสาร ๔-๒ จำนวนผู้ได้รับการคัดเลือกเป็นตำรวจเกษียณจิตอาสา ประจำปีงบประมาณ พ.ศ. ๒๕๗๐', unit: 'คน', primaryMetricKey: 'selectedCount',
      columns: [
        { key: 'selectedCount', group: '', label: 'จำนวนตำรวจเกษียณจิตอาสา (คน)', type: 'manual_total' },
        { key: 'stationCount', group: '', label: 'จำนวน สน./สภ. (สถานี)', type: 'number' },
        { key: 'orderDoneCount', group: 'การออกคำสั่งมอบหมายหน้าที่', label: 'ดำเนินการแล้ว (สถานี)', type: 'number' },
        { key: 'orderNotDoneCount', group: 'การออกคำสั่งมอบหมายหน้าที่', label: 'ยังไม่ดำเนินการ (สถานี)', type: 'number' },
        { key: 'note', group: '', label: 'หมายเหตุ', type: 'text' }
      ],
      detailColumns: [
        { key: 'division', group: '', label: 'บก./ภ.จว.', type: 'division' },
        { key: 'station', group: '', label: 'สน./สภ.', type: 'text', placeholder: 'ระบุชื่อ สน./สภ.' },
        { key: 'volunteerCount', group: '', label: 'จำนวนตำรวจเกษียณจิตอาสา', type: 'number' },
        { key: 'orderStatus', group: '', label: 'การออกคำสั่งมอบหมายหน้าที่ (ดำเนินการแล้ว/ยังไม่ดำเนินการ)', type: 'select', options: ['ดำเนินการแล้ว', 'ยังไม่ดำเนินการ'] },
        { key: 'note', group: '', label: 'หมายเหตุ', type: 'text' }
      ]
    },
    DOC_5: {
      key: 'DOC_5', docNo: 'เอกสาร ๕', group: 'PROJECT_SETUP', periodMode: 'PROJECT_INIT', targetScope: 'BUREAUS_10', detailMode: 'TABLE_LIST', supportsAutoFillDivisions: true,
      short: 'เอกสาร 5 บูรณาการภาคี', title: 'เอกสาร ๕ แบบรายงานการบูรณาการร่วมกับภาคีเครือข่ายทุกภาคส่วน ประจำปีงบประมาณ พ.ศ. ๒๕๗๐', unit: 'บก./ภ.จว.', primaryMetricKey: 'divisionCount',
      columns: [
        { key: 'divisionCount', group: '', label: 'บก./ภ.จว. ที่รายงาน', type: 'manual_total' },
        { key: 'hasAdminCount', group: 'จำนวน บก./ภ.จว. ที่มีข้อมูล (หน่วย)', label: 'ฝ่ายปกครอง', type: 'number' },
        { key: 'hasLocalLeaderCount', group: 'จำนวน บก./ภ.จว. ที่มีข้อมูล (หน่วย)', label: 'ผู้นำท้องถิ่น', type: 'number' },
        { key: 'hasLandmarkCount', group: 'จำนวน บก./ภ.จว. ที่มีข้อมูล (หน่วย)', label: 'สถานที่สำคัญ', type: 'number' },
        { key: 'hasOtherInfoCount', group: 'จำนวน บก./ภ.จว. ที่มีข้อมูล (หน่วย)', label: 'ข้อมูลสำคัญอื่นๆ', type: 'number' },
        { key: 'hasMeetingCount', group: 'จำนวน บก./ภ.จว. ที่มีข้อมูล (หน่วย)', label: 'มีการประชุมรับทราบปัญหา', type: 'number' }
      ],
      detailColumns: [
        { key: 'division', group: '', label: 'บก./ภ.จว.', type: 'division' },
        { key: 'adminInfo', group: '', label: 'ข้อมูลฝ่ายปกครอง (มี/ไม่มี)', type: 'select', options: ['มี', 'ไม่มี'] },
        { key: 'localLeaderInfo', group: '', label: 'ข้อมูลผู้นำท้องถิ่น (มี/ไม่มี)', type: 'select', options: ['มี', 'ไม่มี'] },
        { key: 'landmarkInfo', group: '', label: 'ข้อมูลสถานที่สำคัญ (มี/ไม่มี)', type: 'select', options: ['มี', 'ไม่มี'] },
        { key: 'otherInfo', group: '', label: 'ข้อมูลสำคัญอื่น ๆ (มี/ไม่มี)', type: 'select', options: ['มี', 'ไม่มี'] },
        { key: 'meetingStatus', group: '', label: 'มีการประชุมเพื่อรับทราบปัญหาและหาแนวทางแก้ไข (มี/ไม่มี)', type: 'select', options: ['มี', 'ไม่มี'] }
      ]
    },
    DOC_7: {
      key: 'DOC_7', docNo: 'เอกสาร 7', group: 'PROJECT_SETUP', periodMode: 'MONTHLY', targetScope: 'BUREAUS_10', detailMode: 'TABLE_LIST', supportsAutoFillDivisions: true,
      short: 'เอกสาร 7 ตรวจเยี่ยมชุมชน', title: 'เอกสาร 7 แผนการตรวจเยี่ยมชุมชน/หมู่บ้าน รายเดือนทุกวันที่ 10 ประจำปีงบประมาณ พ.ศ.2570', unit: 'สถานี', primaryMetricKey: 'reportedStations',
      columns: [
        { key: 'totalStations', group: 'สรุปจำนวนหน่วยที่บันทึกผลการตรวจเยี่ยมชุมชน/หมู่บ้าน', label: 'จำนวนสถานี', type: 'number' },
        { key: 'reportedStations', group: 'สรุปจำนวนหน่วยที่บันทึกผลการตรวจเยี่ยมชุมชน/หมู่บ้าน', label: 'รายงาน', type: 'manual_total' },
        { key: 'unreportedStations', group: 'สรุปจำนวนหน่วยที่บันทึกผลการตรวจเยี่ยมชุมชน/หมู่บ้าน', label: 'ไม่รายงาน', type: 'computed', diffOf: ['totalStations', 'reportedStations'] },
        { key: 'note', group: '', label: 'หมายเหตุ', type: 'text' }
      ],
      detailColumns: [
        { key: 'division', group: '', label: 'ภ.จว./บก.น.', type: 'division' },
        { key: 'totalStations', group: 'สรุปจำนวนหน่วยที่บันทึกผลการตรวจเยี่ยมชุมชน/หมู่บ้าน', label: 'จำนวนสถานี', type: 'number' },
        { key: 'reportedStations', group: 'สรุปจำนวนหน่วยที่บันทึกผลการตรวจเยี่ยมชุมชน/หมู่บ้าน', label: 'รายงาน', type: 'number' },
        { key: 'unreportedStations', group: 'สรุปจำนวนหน่วยที่บันทึกผลการตรวจเยี่ยมชุมชน/หมู่บ้าน', label: 'ไม่รายงาน', type: 'computed', diffOf: ['totalStations', 'reportedStations'] }
      ]
    },
    DOC_9_1: {
      key: 'DOC_9_1', docNo: 'เอกสาร ๙-๑', group: 'PROJECT_SETUP', periodMode: 'PROJECT_INIT', targetScope: 'BUREAUS_10', detailMode: 'BUREAU_SUMMARY',
      short: 'เอกสาร 9-1 ใบสมัครภาคี', title: 'เอกสาร ๙-๑ สรุปการรวบรวมใบสมัคร ภาคีเครือข่ายประชาชน (ระดับ 10 บช.)', unit: 'คน', primaryMetricKey: 'applicantCount',
      columns: [
        { key: 'applicantCount', group: '', label: 'จำนวนใบสมัครภาคีเครือข่ายฯ (คน)', type: 'manual_total' },
        { key: 'verifiedCount', group: '', label: 'ตรวจสอบเอกสารครบถ้วน (คน)', type: 'number' },
        { key: 'fileLink', group: '', label: 'ลิงก์โฟลเดอร์/ไฟล์ใบสมัคร (Drive)', type: 'link' },
        { key: 'note', group: '', label: 'หมายเหตุ', type: 'text' }
      ]
    },
    DOC_9_2: {
      key: 'DOC_9_2', docNo: 'เอกสาร ๙-๒', group: 'PROJECT_SETUP', periodMode: 'PROJECT_INIT', targetScope: 'BUREAUS_10', detailMode: 'TABLE_LIST',
      short: 'เอกสาร 9-2 ภาคีฯ/CRIMES', title: 'เอกสาร ๙-๒ จำนวนภาคีเครือข่ายภาคประชาชน ประจำปีงบประมาณ พ.ศ.๒๕๗๐', unit: 'คน', primaryMetricKey: 'trainedNetworkCount',
      columns: [
        { key: 'trainedNetworkCount', group: '', label: 'จำนวนภาคีฯ ที่ผ่านการฝึกอบรม (คน)', type: 'manual_total' },
        { key: 'stationCount', group: '', label: 'จำนวน สน./สภ. (สถานี)', type: 'number' },
        { key: 'crimesDoneCount', group: 'การบันทึกข้อมูลลงในระบบ CRIMES', label: 'ดำเนินการแล้ว (สถานี)', type: 'number' },
        { key: 'crimesNotDoneCount', group: 'การบันทึกข้อมูลลงในระบบ CRIMES', label: 'ยังไม่ดำเนินการ (สถานี)', type: 'number' },
        { key: 'note', group: '', label: 'หมายเหตุ', type: 'text' }
      ],
      detailColumns: [
        { key: 'division', group: '', label: 'บก./ภ.จว.', type: 'division' },
        { key: 'station', group: '', label: 'สน./สภ.', type: 'text', placeholder: 'ระบุชื่อ สน./สภ.' },
        { key: 'trainedCount', group: '', label: 'จำนวนภาคีเครือข่ายภาคประชาชน (ที่ผ่านการฝึกอบรม)', type: 'number' },
        { key: 'crimesStatus', group: '', label: 'การบันทึกข้อมูลลงในระบบ CRIMES (ดำเนินการแล้ว/ยังไม่ดำเนินการ)', type: 'select', options: ['ดำเนินการแล้ว', 'ยังไม่ดำเนินการ'] },
        { key: 'note', group: '', label: 'หมายเหตุ', type: 'text' }
      ]
    },
    DOC_9_3: {
      key: 'DOC_9_3', docNo: 'เอกสาร ๙-๓', group: 'PROJECT_SETUP', periodMode: 'PROJECT_INIT', targetScope: 'BUREAUS_10', detailMode: 'TABLE_LIST', supportsAutoFillDivisions: true,
      short: 'เอกสาร 9-3 ฝึกอบรมภาคี', title: 'เอกสาร ๙-๓ โครงการฝึกอบรมภาคีเครือข่ายภาคประชาชน ประจำปีงบประมาณ พ.ศ. ๒๕๗๐', unit: 'คน', primaryMetricKey: 'passed',
      columns: [
        { key: 'applicants', group: '', label: 'ผู้สมัคร (คน)', type: 'number' },
        { key: 'attended', group: '', label: 'เข้ารับการฝึกอบรม (คน)', type: 'number' },
        { key: 'absent', group: '', label: 'ไม่เข้ารับการฝึกอบรม (คน)', type: 'number' },
        { key: 'passed', group: '', label: 'ผู้ผ่านการฝึกอบรม (คน)', type: 'manual_total' },
        { key: 'divisionCount', group: '', label: 'บก./ภ.จว. ที่รายงาน', type: 'number' }
      ],
      detailColumns: [
        { key: 'division', group: '', label: 'บก./ภ.จว.', type: 'division' },
        { key: 'applicants', group: '', label: 'จำนวนผู้สมัคร', type: 'number' },
        { key: 'attended', group: '', label: 'จำนวนผู้เข้ารับการฝึกอบรม', type: 'number' },
        { key: 'absent', group: '', label: 'ไม่เข้ารับการฝึกอบรม', type: 'number', suggestDiffOf: ['applicants', 'attended'] },
        { key: 'passed', group: '', label: 'จำนวนผู้ผ่านการฝึกอบรม', type: 'number' },
        { key: 'venue', group: '', label: 'สถานที่ฝึกอบรม', type: 'text' },
        { key: 'trainingPeriod', group: '', label: 'ห้วงระยะเวลา', type: 'text' },
        { key: 'projectOwner', group: '', label: 'ผู้รับผิดชอบโครงการ', type: 'text' },
        { key: 'phone', group: '', label: 'หมายเลขโทรศัพท์', type: 'phone' },
        { key: 'note', group: '', label: 'หมายเหตุ', type: 'text' }
      ]
    },
    DOC_8: {
      key: 'DOC_8', docNo: 'เอกสาร ๘', group: 'PROJECT_REPORT', periodMode: 'SEMI_ANNUAL', targetScope: 'PGH_ONLY', detailMode: 'TABLE_LIST',
      short: 'เอกสาร 8 แพทย์เคลื่อนที่', title: 'เอกสาร ๘ แบบรายงานการปฏิบัติงานในการออกดำเนินการหน่วยแพทย์เคลื่อนที่ ประจำปีงบประมาณ พ.ศ. ๒๕๗๐ (รพ.ตร.)', unit: 'คน', primaryMetricKey: 'participantCount',
      columns: [
        { key: 'activityCount', group: '', label: 'จำนวนครั้งที่ออกหน่วยฯ (ครั้ง)', type: 'number' },
        { key: 'participantCount', group: '', label: 'จำนวนผู้ร่วมกิจกรรมรวม (คน)', type: 'manual_total' },
        { key: 'note', group: '', label: 'หมายเหตุ', type: 'text' }
      ],
      detailColumns: [
        { key: 'activityDate', group: '', label: 'วัน/เดือน/ปี ที่ดำเนินกิจกรรม', type: 'text', placeholder: 'เช่น 15 ม.ค. 70' },
        { key: 'activityDetail', group: '', label: 'กิจกรรม/การปฏิบัติ (อธิบาย)', type: 'text', placeholder: 'ระบุสถานที่และรายละเอียดการออกหน่วย' },
        { key: 'participants', group: '', label: 'จำนวนคนที่ร่วมกิจกรรม (คน)', type: 'number' }
      ]
    },
    DOC_10: {
      key: 'DOC_10', docNo: 'เอกสาร ๑๐', group: 'PROJECT_REPORT', periodMode: 'SEMI_ANNUAL', targetScope: 'BUREAUS_10', detailMode: 'FIXED_DOC10',
      evidenceHint: 'หมายเหตุ : รายงานพร้อมภาพถ่ายอย่างน้อยกิจกรรมละ 4 ภาพ',
      short: 'เอกสาร 10 ผล ชมส. 8 ข้อ', title: 'เอกสาร ๑๐ แบบรายงานผลการปฏิบัติงานชุมชนสัมพันธ์และการมีส่วนร่วมของประชาชนในการป้องกันอาชญากรรม ประจำปีงบประมาณ พ.ศ. ๒๕๗๐', unit: 'ครั้ง', primaryMetricKey: 'totalActivities',
      columns: [
        { key: 'planStatus', group: '', label: '1. แผนฯ ทุกสถานี', type: 'text' },
        { key: 'budgetAmount', group: '', label: '3. งบประมาณ (บาท)', type: 'decimal' },
        { key: 'copVillages', group: '', label: '4. ชุมชนเป้าหมาย', type: 'number' },
        { key: 'copCitizens', group: '', label: '4. ปชช. X-Ray/COP (คน)', type: 'number' },
        { key: 'trainedOfficers', group: '', label: '5. อบรม COP (นาย)', type: 'number' },
        { key: 'dareStudents', group: '', label: '6. D.A.R.E (คน)', type: 'number' },
        { key: 'cptedCitizens', group: '', label: '7. CPTED (คน)', type: 'number' },
        { key: 'guardPersons', group: '', label: '8. รปภ.เครือข่าย (คน)', type: 'number' },
        { key: 'totalActivities', group: '', label: 'รวมกิจกรรม 4+6+7 (ครั้ง)', type: 'manual_total' }
      ],
      fixedRows: [
        { id: 'act1', no: '๑', activity: 'การจัดทำแผนปฏิบัติงานชุมชนสัมพันธ์และการมีส่วนร่วมของประชาชน', fields: [{ key: 'planStatus', label: 'สถานีตำรวจทุกแห่งมีการจัดทำแผนการปฏิบัติงาน', type: 'select', options: ['ครบ', 'ไม่ครบ'] }] },
        { id: 'act2', no: '๒', activity: 'วัน/เดือน/ปี ที่ได้รับโอนจัดสรรงบประมาณในการปฏิบัติงานชุมชนสัมพันธ์', fields: [{ key: 'budgetDate', label: 'ระบุ วัน/เดือน/ปี ที่ได้รับ', type: 'text', placeholder: 'เช่น 15 พ.ย. 69' }] },
        { id: 'act3', no: '๓', activity: 'งบประมาณในการปฏิบัติงานชุมชนสัมพันธ์', fields: [{ key: 'budgetAmount', label: 'ระบุ จำนวนเงินที่ได้รับ (บาท)', type: 'decimal', unit: 'บาท' }] },
        { id: 'act4', no: '๔', activity: 'คัดเลือกหมู่บ้าน/ชุมชนเป้าหมาย พื้นที่เสี่ยงและกลุ่มเปราะบาง ใช้ Community X-Ray และ COP ๗ ขั้นตอน', fields: [
          { key: 'stationsInBureau', label: '๑. จำนวนสถานีตำรวจ ในสังกัด', type: 'number', unit: 'สถานี' },
          { key: 'copVillages', label: '๒. จำนวนหมู่บ้าน/ชุมชน ที่เข้าปฏิบัติงาน', type: 'number', unit: 'หมู่บ้าน/ชุมชน' },
          { key: 'copTimes', label: '๓. จำนวนครั้งที่เข้าปฏิบัติงานในพื้นที่เป้าหมาย', type: 'number', unit: 'ครั้ง' },
          { key: 'copCitizens', label: '๔. จำนวนประชาชนเข้าร่วมกิจกรรม', type: 'number', unit: 'คน' }
        ]},
        { id: 'act5', no: '๕', activity: 'อบรมเจ้าหน้าที่ตำรวจทุกนายในสังกัด เพื่อปรับเปลี่ยนกระบวนทัศน์ตำรวจชุมชน (COP)', fields: [{ key: 'trainedOfficers', label: 'เจ้าหน้าที่ตำรวจที่ได้รับการอบรมฯ', type: 'number', unit: 'นาย' }] },
        { id: 'act6', no: '๖', activity: 'โครงการครู D.A.R.E/ครูตำรวจ เสริมสร้างภูมิคุ้มกันยาเสพติด อาชญากรรม และภัยออนไลน์ อย่างน้อยเดือนละ ๑ ครั้ง', fields: [
          { key: 'dareTimes', label: 'สถานีตำรวจดำเนินกิจกรรม', type: 'number', unit: 'ครั้ง' },
          { key: 'dareStudents', label: 'มีนักเรียน นักศึกษาร่วมกิจกรรม', type: 'number', unit: 'คน' }
        ]},
        { id: 'act7', no: '๗', activity: 'นำพาจิตอาสาทำกิจกรรมพัฒนาภูมิทัศน์ เพื่อลดจุดเสี่ยงอาชญากรรม (CPTED) อย่างน้อยเดือนละ ๑ ครั้ง', fields: [
          { key: 'cptedTimes', label: 'สถานีตำรวจดำเนินกิจกรรม', type: 'number', unit: 'ครั้ง' },
          { key: 'cptedCitizens', label: 'มีประชาชนร่วมกิจกรรม', type: 'number', unit: 'คน' }
        ]},
        { id: 'act8', no: '๘', activity: 'ประสานความร่วมมือบริษัทรักษาความปลอดภัย ฝึกอบรมและสร้างช่องทาง Hotline เครือข่าย รปภ. “หูตา”', fields: [
          { key: 'guardCompanies', label: 'จำนวน บริษัทรักษาความปลอดภัย ที่ร่วมโครงการ', type: 'number', unit: 'แห่ง' },
          { key: 'guardPersons', label: 'จำนวน รปภ.รับอนุญาต เข้าร่วมเป็นเครือข่ายฯ', type: 'number', unit: 'คน' }
        ]}
      ]
    },
    DOC_11_1: {
      key: 'DOC_11_1', docNo: 'เอกสาร ๑๑-๑', group: 'PROJECT_REPORT', periodMode: 'SEMI_ANNUAL', targetScope: 'BUREAUS_10', detailMode: 'DUAL_TABLE', supportsAutoFillDivisions: true,
      short: 'เอกสาร 11-1 ตร.เกษียณ/ภาคี', title: 'เอกสาร ๑๑-๑ แบบรายงานผลการปฏิบัติตำรวจเกษียณจิตอาสาและภาคีเครือข่ายภาคประชาชน ประจำปีงบประมาณ พ.ศ. ๒๕๗๐', unit: 'คน', primaryMetricKey: 'retiredTotal',
      columns: [
        { key: 'retiredTotal', group: 'ตารางที่ 1: ตำรวจเกษียณจิตอาสา', label: 'จำนวน ตร.เกษียณฯ (คน)', type: 'manual_total' },
        { key: 'retiredDutyTotal', group: 'ตารางที่ 1: ตำรวจเกษียณจิตอาสา', label: 'รวม 6 หน้าที่', type: 'number' },
        { key: 'networkTotal', group: 'ตารางที่ 2: ภาคีเครือข่ายภาคประชาชน', label: 'จำนวนภาคีฯ (คน)', type: 'number' },
        { key: 'networkDutyTotal', group: 'ตารางที่ 2: ภาคีเครือข่ายภาคประชาชน', label: 'รวม 4 หน้าที่', type: 'number' }
      ],
      primaryTableTitle: 'ตารางที่ 1: ผลการปฏิบัติตำรวจเกษียณจิตอาสา (6 หน้าที่)',
      detailColumns: [
        { key: 'division', group: '', label: 'บก./ภ.จว.', type: 'division' },
        { key: 'retiredCount', group: '', label: 'จำนวนตำรวจเกษียณจิตอาสา', type: 'number' },
        { key: 'dutyPatrol', group: 'หน้าที่', label: 'ผู้ช่วยสายตรวจ', type: 'number' },
        { key: 'dutyTraffic', group: 'หน้าที่', label: 'ผู้ช่วยงานจราจร', type: 'number' },
        { key: 'dutyCommunity', group: 'หน้าที่', label: 'ตำรวจชุมชนสัมพันธ์', type: 'number' },
        { key: 'dutyInvestigator', group: 'หน้าที่', label: 'ผู้ช่วยพนักงานสอบสวน', type: 'number' },
        { key: 'dutyAdmin', group: 'หน้าที่', label: 'งานธุรการ', type: 'number' },
        { key: 'dutyOther', group: 'หน้าที่', label: 'อื่น ๆ', type: 'number' },
        { key: 'note', group: '', label: 'หมายเหตุ', type: 'text' }
      ],
      secondaryTableTitle: 'ตารางที่ 2: ผลการปฏิบัติภาคีเครือข่ายภาคประชาชน (4 หน้าที่)',
      secondaryDetailColumns: [
        { key: 'division', group: '', label: 'บก./ภ.จว.', type: 'division' },
        { key: 'networkCount', group: '', label: 'จำนวนภาคีเครือข่ายภาคประชาชน', type: 'number' },
        { key: 'dutyTipOff', group: 'หน้าที่', label: 'แจ้งเบาะแสข้อมูลอาชญากรรม', type: 'number' },
        { key: 'dutyEvent', group: 'หน้าที่', label: 'เข้าร่วมกิจกรรมสำคัญต่าง ๆ', type: 'number' },
        { key: 'dutyCrimePrev', group: 'หน้าที่', label: 'ช่วยเหลืองานป้องกันปราบปรามอาชญากรรม', type: 'number' },
        { key: 'dutyOther', group: 'หน้าที่', label: 'อื่น ๆ', type: 'number' },
        { key: 'note', group: '', label: 'หมายเหตุ', type: 'text' }
      ]
    },
    DOC_11_2: {
      key: 'DOC_11_2', docNo: 'เอกสาร ๑๑-๒', group: 'PROJECT_REPORT', periodMode: 'SEMI_ANNUAL', targetScope: 'BUREAUS_10', detailMode: 'TABLE_LIST', supportsAutoFillDivisions: true,
      evidenceHint: 'หมายเหตุ : รายงานพร้อมภาพถ่ายอย่างน้อย 4 ภาพ',
      short: 'เอกสาร 11-2 ผล อสตบ.', title: 'เอกสาร ๑๑-๒ แบบรายงานผลการปฏิบัติอาสาสมัครตำรวจบ้าน ประจำปีงบประมาณ พ.ศ. ๒๕๗๐', unit: 'ครั้ง', primaryMetricKey: 'totalTimes',
      columns: [
        { key: 'serviceTimes', group: 'ผลการปฏิบัติ อสตบ. (ครั้ง)', label: 'บริการ/อำนวยความสะดวก', type: 'number' },
        { key: 'tipOffTimes', group: 'ผลการปฏิบัติ อสตบ. (ครั้ง)', label: 'แจ้งเบาะแสอาชญากรรม', type: 'number' },
        { key: 'coordTimes', group: 'ผลการปฏิบัติ อสตบ. (ครั้ง)', label: 'ประสานแก้ไขปัญหาชุมชน', type: 'number' },
        { key: 'otherTimes', group: 'ผลการปฏิบัติ อสตบ. (ครั้ง)', label: 'อื่น ๆ ตามบทบาทหน้าที่', type: 'number' },
        { key: 'totalTimes', group: '', label: 'รวมทั้งสิ้น (ครั้ง)', type: 'computed', sumOf: ['serviceTimes', 'tipOffTimes', 'coordTimes', 'otherTimes'] }
      ],
      detailColumns: [
        { key: 'division', group: 'หน่วย', label: 'บก./ภ.จว.', type: 'division' },
        { key: 'serviceTimes', group: '', label: 'บริการและอำนวยความสะดวก (ครั้ง)', type: 'number' },
        { key: 'tipOffTimes', group: '', label: 'แจ้งเบาะแสอาชญากรรม (ครั้ง)', type: 'number' },
        { key: 'coordTimes', group: '', label: 'ประสานแก้ไขปัญหาความเดือดร้อนในชุมชน (ครั้ง)', type: 'number' },
        { key: 'otherTimes', group: '', label: 'อื่น ๆ ตามบทบาทหน้าที่ (ครั้ง)', type: 'number' }
      ]
    },
    DOC_12_1: {
      key: 'DOC_12_1', docNo: 'เอกสาร ๑๒.๑', group: 'PROJECT_REPORT', periodMode: 'SEMI_ANNUAL', targetScope: 'BUREAUS_10', detailMode: 'TABLE_LIST',
      evidenceHint: 'หมายเหตุ : ให้รายงานผลการดำเนินการจัดทำ MOU พร้อมตัวอย่าง MOU และโครงการที่ขอรับการสนับสนุนจาก อปท. หน่วยละ 5 ตัวอย่าง',
      short: 'เอกสาร 12.1 ก.ต.ช. อปท.', title: 'เอกสาร ๑๒.๑ แบบฟอร์มการรายงานผลการดำเนินการตามระเบียบ ก.ต.ช. (อปท.) ประจำปีงบประมาณ พ.ศ. ๒๕๗๐', unit: 'บาท', primaryMetricKey: 'budgetReceived',
      columns: [
        { key: 'mouTarget', group: 'การจัดทำ MOU กับ อปท.', label: 'เป้าหมาย (แห่ง)', type: 'number' },
        { key: 'mouDone', group: 'การจัดทำ MOU กับ อปท.', label: 'จัดทำแล้ว (แห่ง)', type: 'number' },
        { key: 'projectCount', group: '', label: 'จำนวนโครงการ', type: 'number' },
        { key: 'budgetRequested', group: 'งบประมาณจาก อปท. (บาท)', label: 'ขอรับการสนับสนุน', type: 'decimal' },
        { key: 'budgetReceived', group: 'งบประมาณจาก อปท. (บาท)', label: 'ได้รับการสนับสนุน', type: 'manual_total' },
        { key: 'unitCount', group: '', label: 'จำนวนหน่วยที่รายงาน', type: 'number' }
      ],
      detailColumns: [
        { key: 'unitName', group: '', label: 'หน่วย (บช./ภ.จว./สภ.)', type: 'division' },
        { key: 'mouTarget', group: '', label: 'อปท. เป้าหมาย MOU (แห่ง)', type: 'number' },
        { key: 'mouDone', group: '', label: 'อปท. จัดทำ MOU แล้ว (แห่ง)', type: 'number' },
        { key: 'projectCount', group: '', label: 'จำนวนโครงการ อปท.', type: 'number' },
        { key: 'budgetRequested', group: '', label: 'จำนวนเงินขอรับ (บาท)', type: 'decimal' },
        { key: 'budgetReceived', group: '', label: 'จำนวนเงินได้รับ (บาท)', type: 'decimal' },
        { key: 'materialRequested', group: '', label: 'อาสาสมัคร วัสดุ ครุภัณฑ์ ขอรับ', type: 'text', placeholder: 'ตัวอย่าง กล้อง CCTV 10 ตัว' },
        { key: 'materialReceived', group: '', label: 'อาสาสมัคร วัสดุ ครุภัณฑ์ ได้รับ', type: 'text', placeholder: 'ตัวอย่าง กล้อง CCTV 8 ตัว' },
        { key: 'obstacles', group: '', label: 'ปัญหาอุปสรรค', type: 'text' }
      ]
    },
    DOC_12_2: {
      key: 'DOC_12_2', docNo: 'เอกสาร ๑๒.๒', group: 'PROJECT_REPORT', periodMode: 'SEMI_ANNUAL', targetScope: 'BUREAUS_10', detailMode: 'TABLE_LIST',
      evidenceHint: 'หมายเหตุ : ให้รายงานผลการดำเนินการจัดทำ MOU พร้อมตัวอย่าง MOU และโครงการที่ขอรับการสนับสนุนจากองค์กรภาคเอกชน หน่วยละ 5 ตัวอย่าง',
      short: 'เอกสาร 12.2 ก.ต.ช. เอกชน', title: 'เอกสาร ๑๒.๒ แบบฟอร์มการรายงานผลการดำเนินการตามระเบียบ ก.ต.ช. (องค์กรภาคเอกชน) ประจำปีงบประมาณ พ.ศ. ๒๕๗๐', unit: 'บาท', primaryMetricKey: 'budgetReceived',
      columns: [
        { key: 'projectCount', group: '', label: 'จำนวนโครงการ', type: 'number' },
        { key: 'budgetRequested', group: 'งบประมาณจากภาคเอกชน (บาท)', label: 'ขอรับการสนับสนุน', type: 'decimal' },
        { key: 'budgetReceived', group: 'งบประมาณจากภาคเอกชน (บาท)', label: 'ได้รับการสนับสนุน', type: 'manual_total' },
        { key: 'unitCount', group: '', label: 'จำนวนหน่วยที่รายงาน', type: 'number' }
      ],
      detailColumns: [
        { key: 'unitName', group: '', label: 'หน่วย (บช./ภ.จว./สภ.)', type: 'division' },
        { key: 'projectCount', group: '', label: 'จำนวนโครงการ (เอกชน)', type: 'number' },
        { key: 'budgetRequested', group: '', label: 'จำนวนเงินขอรับ (บาท)', type: 'decimal' },
        { key: 'budgetReceived', group: '', label: 'จำนวนเงินได้รับ (บาท)', type: 'decimal' },
        { key: 'materialRequested', group: '', label: 'อาสาสมัคร วัสดุ ครุภัณฑ์ ขอรับ', type: 'text', placeholder: 'ตัวอย่าง กล้อง CCTV 10 ตัว' },
        { key: 'materialReceived', group: '', label: 'อาสาสมัคร วัสดุ ครุภัณฑ์ ได้รับ', type: 'text', placeholder: 'ตัวอย่าง กล้อง CCTV 8 ตัว' },
        { key: 'obstacles', group: '', label: 'ปัญหาอุปสรรค', type: 'text' }
      ]
    },
    DOC_12_3: {
      key: 'DOC_12_3', docNo: 'เอกสาร ๑๒.๓', group: 'PROJECT_REPORT', periodMode: 'SEMI_ANNUAL', targetScope: 'BUREAUS_10', detailMode: 'TABLE_LIST',
      evidenceHint: 'หมายเหตุ : ให้รายงานผลการดำเนินการจัดทำ MOU พร้อมตัวอย่าง MOU และโครงการที่ขอรับการสนับสนุนจากชุมชน หน่วยละ 5 ตัวอย่าง',
      short: 'เอกสาร 12.3 ก.ต.ช. ชุมชน', title: 'เอกสาร ๑๒.๓ แบบฟอร์มการรายงานผลการดำเนินการตามระเบียบ ก.ต.ช. (ชุมชน) ประจำปีงบประมาณ พ.ศ. ๒๕๗๐', unit: 'บาท', primaryMetricKey: 'budgetReceived',
      columns: [
        { key: 'projectCount', group: '', label: 'จำนวนโครงการ', type: 'number' },
        { key: 'budgetRequested', group: 'งบประมาณจากชุมชน (บาท)', label: 'ขอรับการสนับสนุน', type: 'decimal' },
        { key: 'budgetReceived', group: 'งบประมาณจากชุมชน (บาท)', label: 'ได้รับการสนับสนุน', type: 'manual_total' },
        { key: 'unitCount', group: '', label: 'จำนวนหน่วยที่รายงาน', type: 'number' }
      ],
      detailColumns: [
        { key: 'unitName', group: '', label: 'หน่วย (บช./ภ.จว./สภ.)', type: 'division' },
        { key: 'projectCount', group: '', label: 'จำนวนโครงการ (ชุมชน)', type: 'number' },
        { key: 'budgetRequested', group: '', label: 'จำนวนเงินขอรับ (บาท)', type: 'decimal' },
        { key: 'budgetReceived', group: '', label: 'จำนวนเงินได้รับ (บาท)', type: 'decimal' },
        { key: 'materialRequested', group: '', label: 'วัสดุ ครุภัณฑ์ ขอรับ', type: 'text', placeholder: 'ตัวอย่าง กล้อง CCTV 10 ตัว' },
        { key: 'materialReceived', group: '', label: 'วัสดุ ครุภัณฑ์ ได้รับ', type: 'text', placeholder: 'ตัวอย่าง กล้อง CCTV 8 ตัว' },
        { key: 'obstacles', group: '', label: 'ปัญหาอุปสรรค', type: 'text' }
      ]
    },
    DOC_13: {
      key: 'DOC_13', docNo: 'เอกสาร ๑๓', group: 'PROJECT_REPORT', periodMode: 'SEMI_ANNUAL', targetScope: 'BUREAUS_10', detailMode: 'FIXED_ROWS',
      evidenceHint: 'หมายเหตุ : รายงานพร้อมภาพถ่าย',
      short: 'เอกสาร 13 ตรวจติดตามหน่วย', title: 'เอกสาร ๑๓ แบบรายงานผลการตรวจสอบติดตามการปฏิบัติงานของหน่วยในสังกัด ประจำปีงบประมาณ พ.ศ. ๒๕๗๐', unit: 'โครงการ', primaryMetricKey: 'inspectedCount',
      columns: [
        { key: 'inspectedCount', group: '', label: 'โครงการที่ตรวจติดตามแล้ว (จาก 4)', type: 'manual_total' },
        { key: 'latestDate', group: '', label: 'วัน/เดือน/ปี ออกตรวจล่าสุด', type: 'text' },
        { key: 'note', group: '', label: 'สรุปข้อเสนอแนะ/หมายเหตุ', type: 'text' }
      ],
      fixedRows: [
        { id: 'p1', no: '๑', label: '๑. งานชุมชนสัมพันธ์' },
        { id: 'p2', no: '๒', label: '๒. งานการมีส่วนร่วมของประชาชน' },
        { id: 'p3', no: '๓', label: '๓. โครงการสร้างเครือข่ายการมีส่วนร่วมของประชาชนฯ' },
        { id: 'p4', no: '๔', label: '๔. โครงการตำบลตามแนวชายแดนมีความมั่นคงปลอดภัยในชีวิตและทรัพย์สิน' }
      ],
      detailColumns: [
        { key: 'inspectDate', group: '', label: 'วัน/เดือน/ปี ที่ออกตรวจติดตาม', type: 'text' },
        { key: 'result', group: '', label: 'ผลการตรวจติดตาม', type: 'text' },
        { key: 'obstacles', group: '', label: 'ปัญหา/อุปสรรค', type: 'text' },
        { key: 'suggestions', group: '', label: 'ข้อเสนอแนะ', type: 'text' },
        { key: 'note', group: '', label: 'หมายเหตุ', type: 'text' }
      ]
    },
    DOC_18_5: {
      key: 'DOC_18_5', docNo: 'เอกสาร ๑๘-๕', group: 'PROJECT_REPORT', periodMode: 'SEMI_ANNUAL', targetScope: 'BORDER_8', detailMode: 'FIXED_ROWS', allowNA: true,
      evidenceHint: 'หมายเหตุ : เฉพาะหน่วยรับผิดชอบตามแนวชายแดน ภ.2–9 (56 ตำบลเป้าหมาย) รายงานพร้อมภาพถ่ายอย่างน้อย 4 ภาพ',
      short: 'เอกสาร 18-5 ตำบลชายแดน', title: 'เอกสาร ๑๘-๕ แบบรายงานการปฏิบัติโครงการตำบลตามแนวชายแดนมีความมั่นคงปลอดภัยในชีวิตและทรัพย์สิน ประจำปีงบประมาณ พ.ศ. ๒๕๗๐ (ภ.2–9)', unit: 'ครั้ง', primaryMetricKey: 'totalTimes',
      columns: [
        { key: 'totalTimes', group: '', label: 'รวมจำนวนครั้ง (ทั้ง 5 กิจกรรม)', type: 'manual_total' },
        { key: 'totalPersons', group: '', label: 'รวมจำนวนคน (ทั้ง 5 กิจกรรม)', type: 'number' },
        { key: 'note', group: '', label: 'หมายเหตุ / สถานะพื้นที่', type: 'text' }
      ],
      fixedRows: [
        { id: 'a1', no: '๑', label: 'ชุดปฏิบัติการฯ บูรณาการร่วมกับส่วนราชการที่เกี่ยวข้องลงพื้นที่แก้ปัญหาในตำบลเป้าหมาย' },
        { id: 'a2', no: '๒', label: 'การค้นหาผู้นำเพื่อร่วมรับทราบปัญหาและร่วมแก้ไขปัญหาในรูปแบบจิตอาสา' },
        { id: 'a3', no: '๓', label: 'ดำเนินกิจกรรมประชาคม ชุมชน/หมู่บ้าน กำหนดกติกา/ธรรมนูญชุมชนฯ เดือนละ ๑ ครั้ง' },
        { id: 'a4', no: '๔', label: 'การดำเนินงานด้านการข่าว เพื่อความมั่นคงในภัยคุกคามทุกรูปแบบ' },
        { id: 'a5', no: '๕', label: 'การดำเนินการแก้ไขปัญหาหรือติดตามตรวจเยี่ยมหลังการดำเนินกิจกรรมอย่างต่อเนื่อง' }
      ],
      detailColumns: [
        { key: 'times', group: '', label: 'จำนวน (ครั้ง)', type: 'number' },
        { key: 'persons', group: '', label: 'จำนวน (คน)', type: 'number' }
      ]
    },
    OTHER: {
      key: 'OTHER', docNo: 'อื่นๆ', group: 'OTHER', periodMode: 'ADHOC', targetScope: 'BUREAUS_10', detailMode: 'BUREAU_SUMMARY',
      short: 'อื่นๆ / คำสั่ง / MOU', title: 'เอกสารอื่นๆ / คำสั่งแต่งตั้ง / บันทึกข้อตกลง MOU (ระดับ 10 บช.)', unit: 'เรื่อง', primaryMetricKey: 'docCount',
      columns: [
        { key: 'docTitle', group: '', label: 'ชื่อเรื่อง / คำสั่ง / MOU', type: 'text' },
        { key: 'docType', group: '', label: 'ประเภทเอกสาร', type: 'text' },
        { key: 'docCount', group: '', label: 'จำนวน (ฉบับ/เรื่อง)', type: 'manual_total' },
        { key: 'fileLink', group: '', label: 'ลิงก์ไฟล์เอกสาร (จาก LINE / Drive)', type: 'link' },
        { key: 'note', group: '', label: 'เลขที่หนังสือ / วันที่ / หมายเหตุ', type: 'text' }
      ]
    }
  };

  // คำสำคัญสำหรับสแกนเดาแบบฟอร์มจากเนื้อหาตาราง Excel ในหน้า 4 (ครบทั้ง 27 แบบฟอร์ม + เอกสาร 3, เอกสาร 6, เอกสารแนบ 2)
  const FORM_REFERENCE_CLUES = {
    FORM_1_1:       { hint: 'ยอดตำรวจเกษียณฯ (เดิม/ใหม่/เพิ่มขึ้น) + 6 หน้าที่', keywords: ['ตำรวจเกษียณ', 'ผู้ช่วยสายตรวจ', 'ผู้ช่วยงานจราจร', 'จำนวนที่เพิ่มขึ้น', '1.1'] },
    FORM_1_2:       { hint: 'บัญชีรายชื่อรายบุคคล: บก./ภ.จว. | สน./สภ. | ยศ | ชื่อ-สกุล | โทร | ที่อยู่', keywords: ['บัญชีรายชื่อ', 'ชื่อ-สกุล', 'หมายเลขโทรศัพท์', 'ตำบล', 'อำเภอ', '1.2'] },
    FORM_2:         { hint: 'เอกสาร 6: ปัญหาความต้องการ ปชช. 11–12 ด้าน (คดีกลุ่ม 1–4, ยาเสพติด, ความปลอดภัย ฯลฯ)', keywords: ['เอกสาร 6', '11 ด้าน', 'คดีกลุ่ม 1', 'คดีกลุ่ม 2', 'ความผิดเกี่ยวกับชีวิต', '12 ข้อ', 'ความต้องการของ ปชช. (1)'] },
    FORM_3:         { hint: 'เอกสาร 6: ปัญหาเร่งด่วน 4 ด้าน (เด็กแว้น/ยาเสพติด/คลุ้มคลั่ง/ครอบครัว) แยก รับแจ้ง/แก้ไขแล้ว', keywords: ['เอกสาร 6', '4 ด้าน', 'เด็กแว้น', 'ความรุนแรงในครอบครัว', 'รับแจ้ง', 'แก้ไขแล้ว', '4 ข้อ'] },
    FORM_4:         { hint: 'จำนวนประเภทคนคลุ้มคลั่ง 4 ช่อง (การใช้ยา / สารเสพติด / ดื่มสุรา / จิตเวช)', keywords: ['ประเภทคนคลุ้มคลั่ง', 'การใช้ยา', 'สารเสพติด', 'ดื่มสุรา', 'จิตเวช'] },
    FORM_5:         { hint: 'เอกสาร 3 (ทุกวันที่ 15): ครอบครองพื้นที่สื่อ Social Media 5 ช่องทาง + หน่วยโพสต์สูงสุด', keywords: ['เอกสาร 3', 'ครอบครองพื้นที่สื่อ', 'facebook', 'instagram', 'tiktok', 'line official', 'โพสต์มากที่สุด'] },
    FORM_7:         { hint: 'เอกสารแนบ 2: แบบรายงานการขึ้นทะเบียนบุคคลคลุ้มคลั่งแยกประเภท (จิตเวช: รักษา/ไม่รักษา | ยาเสพติด: บำบัด/ไม่บำบัด)', keywords: ['ขึ้นทะเบียน', 'ขึ้นทะเบียนบุคคลคลุ้มคลั่ง', 'แยกประเภท', 'สำรวจบุคคล', 'ฟอร์ม 7', 'ฟอร์ม7', 'เอกสารแนบ 2', 'จำนวนบุคคลคลุ้มคลั่งในพื้นที่', 'ได้รับการรักษา/กินยาต่อเนื่อง', 'ไม่ได้รับการรักษา/ไม่ได้กินยาต่อเนื่อง', 'ได้รับการบำบัด/ได้กินยาต่อเนื่อง', 'ไม่ได้รับการบำบัด'] },
    FORM_TAMBON:    { hint: 'เอกสาร ๑-๑: คำสั่งแต่งตั้งตำรวจประจำตำบล + พื้นที่ (จุด) + ผู้รับผิดชอบ (นาย)', keywords: ['เอกสาร 1-1', 'ตำรวจประจำตำบล', 'แบ่งพื้นที่รับผิดชอบ', 'ระดับตำบล', 'หัวหน้าชุดรับผิดชอบภาพรวม'] },
    FORM_WORKGROUP: { hint: 'เอกสาร ๑-๒: คำสั่งจัดตั้งคณะทำงานขับเคลื่อนฯ + ผู้แทนสายงาน (นาย)', keywords: ['เอกสาร 1-2', 'คณะทำงานขับเคลื่อน', 'จัดตั้งคณะทำงาน', 'ตำรวจชุมชนประจำสถานี', 'เลขาคณะทำงาน'] },
    DOC_2:          { hint: 'เอกสาร ๒: หลักสูตร | ชื่อวิชา | ห้วงระยะเวลาการฝึกอบรม | หมายเหตุ (13 หน่วยฝึกอบรม)', keywords: ['เอกสาร 2', 'การกำหนดวิชา', 'ชื่อวิชา', 'ห้วงระยะเวลาการฝึกอบรม'] },
    DOC_4_1:        { hint: 'เอกสาร ๔-๑: ใบสมัคร ตำรวจเกษียณจิตอาสา (ข้อมูลส่วนตัว + ประวัติทำงาน)', keywords: ['เอกสาร 4-1', 'ใบสมัคร ตำรวจเกษียณจิตอาสา', 'ตำแหน่งสุดท้ายก่อนเกษียณ', 'ปีที่เกษียณอายุราชการ'] },
    DOC_4_2:        { hint: 'เอกสาร ๔-๒: จำนวนผู้ได้รับการคัดเลือก ตร.เกษียณฯ + การออกคำสั่งมอบหมายหน้าที่', keywords: ['เอกสาร 4-2', 'ผู้ได้รับการคัดเลือกเป็นตำรวจเกษียณ', 'การออกคำสั่งมอบหมายหน้าที่'] },
    DOC_5:          { hint: 'เอกสาร ๕: บูรณาการภาคี (มี/ไม่มี 5 ช่อง: ฝ่ายปกครอง/ผู้นำท้องถิ่น/สถานที่สำคัญ/อื่นๆ/ประชุม)', keywords: ['เอกสาร 5', 'บูรณาการร่วมกับภาคี', 'ข้อมูลฝ่ายปกครอง', 'ข้อมูลผู้นำท้องถิ่น', 'ข้อมูลสถานที่สำคัญ'] },
    DOC_7:          { hint: 'เอกสาร 7 (ทุกวันที่ 10): แผนการตรวจเยี่ยมชุมชน/หมู่บ้าน (จำนวนสถานี | รายงาน | ไม่รายงาน)', keywords: ['เอกสาร 7', 'แผนการตรวจเยี่ยมชุมชน', 'บันทึกผลการตรวจเยี่ยม', 'ไม่รายงาน'] },
    DOC_8:          { hint: 'เอกสาร ๘ (รพ.ตร.): หน่วยแพทย์เคลื่อนที่ (วัน/เดือน/ปี | กิจกรรม | จำนวนคน)', keywords: ['เอกสาร 8', 'หน่วยแพทย์เคลื่อนที่', 'รพ.ตร.', 'จำนวนคนที่ร่วมกิจกรรม'] },
    DOC_9_1:        { hint: 'เอกสาร ๙-๑: ใบสมัคร ภาคีเครือข่ายประชาชน (ข้อมูลส่วนตัว + อาชีพ/ที่ทำงาน)', keywords: ['เอกสาร 9-1', 'ใบสมัคร ภาคีเครือข่ายประชาชน', 'ชื่อบริษัท/สถานประกอบการ'] },
    DOC_9_2:        { hint: 'เอกสาร ๙-๒: จำนวนภาคีเครือข่ายฯ (ผ่านอบรม) + บันทึกข้อมูลลงระบบ CRIMES', keywords: ['เอกสาร 9-2', 'จำนวนภาคีเครือข่ายภาคประชาชน', 'ระบบ crimes', 'ที่ผ่านการฝึกอบรม'] },
    DOC_9_3:        { hint: 'เอกสาร ๙-๓: โครงการฝึกอบรมภาคีฯ (ผู้สมัคร/เข้ารับ/ไม่เข้ารับ/ผ่านการฝึก/สถานที่/ผู้รับผิดชอบ)', keywords: ['เอกสาร 9-3', 'โครงการฝึกอบรมภาคี', 'ผู้ผ่านการฝึกอบรม', 'สถานที่ฝึกอบรม', 'ผู้รับผิดชอบโครงการ'] },
    DOC_10:         { hint: 'เอกสาร ๑๐: ผลปฏิบัติงาน ชมส. 8 กิจกรรม (แผน/งบ/Community X-Ray/COP/D.A.R.E/CPTED/รปภ.)', keywords: ['เอกสาร 10', 'community x-ray', 'd.a.r.e', 'cpted', 'บริษัทรักษาความปลอดภัย', 'ปรับเปลี่ยนกระบวนทัศน์'] },
    DOC_11_1:       { hint: 'เอกสาร ๑๑-๑: 2 ตาราง (ผลปฏิบัติ ตร.เกษียณฯ 6 หน้าที่ + ภาคีเครือข่ายฯ 4 หน้าที่)', keywords: ['เอกสาร 11-1', 'ผลการปฏิบัติตำรวจเกษียณจิตอาสาและภาคี', 'แจ้งเบาะแสข้อมูลอาชญากรรม', 'ช่วยเหลืองานป้องกันปราบปราม'] },
    DOC_11_2:       { hint: 'เอกสาร ๑๑-๒: ผลปฏิบัติอาสาสมัครตำรวจบ้าน 4 ด้าน (บริการ/แจ้งเบาะแส/ประสานแก้ปัญหา/อื่นๆ)', keywords: ['เอกสาร 11-2', 'อาสาสมัครตำรวจบ้าน', 'อำนวยความสะดวกในด้านต่าง', 'ประสานเพื่อแก้ไขปัญหาความเดือดร้อน'] },
    DOC_12_1:       { hint: 'เอกสาร ๑๒.๑: ระเบียบ ก.ต.ช. (อปท.) — เป้า/ทำ MOU, โครงการ, เงินและครุภัณฑ์จาก อปท.', keywords: ['เอกสาร 12.1', 'จัดทำ mou', 'อุดหนุนจาก อปท', 'งบประมาณจาก อปท', 'สนับสนุนจาก อปท'] },
    DOC_12_2:       { hint: 'เอกสาร ๑๒.๒: ระเบียบ ก.ต.ช. (องค์กรภาคเอกชน) — โครงการ, เงินและครุภัณฑ์จากภาคเอกชน', keywords: ['เอกสาร 12.2', 'องค์กรภาคเอกชน', 'งบประมาณจากองค์กรภาคเอกชน'] },
    DOC_12_3:       { hint: 'เอกสาร ๑๒.๓: ระเบียบ ก.ต.ช. (ชุมชน) — โครงการ, เงินและครุภัณฑ์จากชุมชน', keywords: ['เอกสาร 12.3', 'อุดหนุนจากชุมชน', 'งบประมาณจากชุมชน', 'สนับสนุนจากชุมชน'] },
    DOC_13:         { hint: 'เอกสาร ๑๓: ผลตรวจสอบติดตาม 4 โครงการ (วันออกตรวจ/ผลการตรวจ/ปัญหา/ข้อเสนอแนะ)', keywords: ['เอกสาร 13', 'ผลการตรวจสอบติดตามการปฏิบัติงาน', 'วันที่ออกตรวจติดตาม', 'ข้อเสนอแนะ'] },
    DOC_18_5:       { hint: 'เอกสาร ๑๘-๕ (ภ.2–9): โครงการตำบลตามแนวชายแดนฯ 5 กิจกรรม (จำนวนครั้ง / จำนวนคน)', keywords: ['เอกสาร 18-5', 'ตำบลตามแนวชายแดน', 'ธรรมนูญชุมชน', 'ชุดปฏิบัติการ'] },
    OTHER:          { hint: 'คำสั่งแต่งตั้ง, บันทึกข้อตกลง MOU, แผนการปฏิบัติ หรือเอกสารอื่นๆ', keywords: ['คำสั่ง', 'บันทึกข้อตกลง', 'mou', 'แต่งตั้ง'] }
  };

  // ==========================================================================
  // 3. สถานะกลางของแอปพลิเคชัน (STATE) และตัวแปรชั่วคราวที่ใช้ข้ามโมดูล
  // ==========================================================================
  const STATE = {
    todayISO: new Date().toISOString().slice(0, 10),
    orgName: 'สำนักงานตำรวจแห่งชาติ (ตร.)',
    bureaus: [...DEFAULT_BUREAUS],
    borderBureaus: [...DEFAULT_BORDER_BUREAUS],
    trainingUnits13: [...DEFAULT_TRAINING_UNITS_13],
    specialUnits: [...DEFAULT_SPECIAL_UNITS],
    milestones: JSON.parse(JSON.stringify(DEFAULT_PROJECT_MILESTONES_2570)),
    formGroups: JSON.parse(JSON.stringify(DEFAULT_FORM_GROUPS)),
    bureauDivisions: JSON.parse(JSON.stringify(DEFAULT_BUREAU_DIVISIONS)),
    bureauProvinceHints: JSON.parse(JSON.stringify(DEFAULT_BUREAU_PROVINCE_HINTS)),
    topics: JSON.parse(JSON.stringify(DEFAULT_TOPICS)),
    formSchemas: JSON.parse(JSON.stringify(DEFAULT_FORM_SCHEMAS)),
    form2FullItems: JSON.parse(JSON.stringify(DEFAULT_FORM_2_ITEMS)),
    formSchedules: JSON.parse(JSON.stringify(DEFAULT_FORM_SCHEDULES_JS)),
    projectStatusIndex: {},
    projectDetailsCache: {},
    projectDrafts: {},
    projectDirty: {},
    projectActiveUnit: {},
    rounds: [],
    selectedRoundId: 'ALL',
    defaultToleranceDays: 3,
    files: [],
    bureauSummaries: {},
    form12Divisions: {},
    form12Roster: {},
    formTambonList: {},
    formWorkgroupList: {},
    spreadsheetUrl: '',

    // สถานะการนำทางและการกรองของทั้ง 6 หน้า
    activeTab: 'HOME',
    homeCalendarFilter: 'ALL',
    trackerPinnedOnly: false,
    projectTrackerFilter: 'SETUP',
    projectPinnedOnly: false,
    fileQuickFilter: 'ALL',
    fileVaultFilter: null,
    selectedFileId: '',
    selectedBureauForSort: '',
    sorterControlsCollapsed: false,

    // สถานะหน้า 5 (สรุปตัวเลข & กราฟ)
    summaryGroupKey: 'WEEKLY',
    summaryFormKey: 'FORM_1_1',
    summarySemiPeriod: '6M',
    summaryDraft: {},
    showSummaryDashboard: true,
    charts: { primary: null, secondary: null },
    demoRevisions: [],

    // รายการแบบฟอร์มที่ผู้ใช้ปักหมุด ⭐ (แยกตามเครื่องผ่าน localStorage)
    pinnedForms: [],

    // สถานะเฉพาะฟอร์มชุดเดิม (1.2, เอกสาร 1-1, เอกสาร 1-2)
    f12InlineBureau: 'บช.น.',
    f12InlineDrafts: {},
    f12InlineDirty: {},
    f12InlineSearch: '',
    tambonInlineBureau: 'บช.น.',
    tambonInlineDrafts: {},
    tambonInlineDirty: {},
    tambonInlineSearch: '',
    workgroupInlineBureau: 'บช.น.',
    workgroupInlineDrafts: {},
    workgroupInlineDirty: {},
    workgroupInlineSearch: ''
  };

  // ตัวแปรทำงานชั่วคราวที่ใช้ร่วมกันข้ามโมดูล
  let currentPreviewWorkbook = null;
  let currentPreviewTopRows = [];
  let detectedExcelDateISO = '';
  let detectedExcelTopicKey = '';
  let detectedExcelBureauName = '';
  let trackerAutoRefreshTimer = null;
  let trackerAutoRefreshSec = 60;
  let isAppLoading = false;
  let pendingUnsavedCallback = null;
  let uploadQueue = [];
  let isUploadingManualFiles = false;

  // ==========================================================================
  // 4. ตัวช่วยหน่วยงาน, แบบฟอร์ม และหัวข้อ (Unit, Schema & Topic Helpers)
  // ==========================================================================
  function getAllRecognizedUnitsJS() {
    return (STATE.bureaus || DEFAULT_BUREAUS).concat(STATE.specialUnits || DEFAULT_SPECIAL_UNITS);
  }

  function getFormSchemaByKey(formKey) {
    return (STATE.formSchemas && STATE.formSchemas[formKey]) || DEFAULT_FORM_SCHEMAS[formKey] || null;
  }

  /**
   * คืนรายชื่อหน่วยงานเป้าหมายของแต่ละแบบฟอร์มตรงตามหนังสือ 2097:
   *   - PGH_ONLY    : รพ.ตร. (เอกสาร 8)
   *   - BORDER_8    : ภ.2–ภ.9 (เอกสาร 18-5)
   *   - TRAINING_13 : บช.ศ., รร.นรต., วพ.ตร., ศฝร.บช.น., ศฝร.ภ.1–9 (เอกสาร 2)
   *   - BUREAUS_10  : บช.น. และ ภ.1–ภ.9 (แบบฟอร์มทั่วไป)
   */
  function getTargetUnitsForFormJS(formKey) {
    const schema = getFormSchemaByKey(formKey);
    const scope = schema ? (schema.targetScope || 'BUREAUS_10') : 'BUREAUS_10';
    if (scope === 'PGH_ONLY') return ['รพ.ตร.'];
    if (scope === 'BORDER_8') return (STATE.borderBureaus || DEFAULT_BORDER_BUREAUS).slice();
    if (scope === 'TRAINING_13' || scope === 'BUREAUS_AND_TRAINING') {
      return (STATE.trainingUnits13 || DEFAULT_TRAINING_UNITS_13).slice();
    }
    return (STATE.bureaus || DEFAULT_BUREAUS).slice();
  }

  function getStorageFormKey(formKey, periodKeyOpt) {
    const schema = getFormSchemaByKey(formKey);
    if (schema && schema.periodMode === 'SEMI_ANNUAL') {
      const pk = (periodKeyOpt || STATE.summarySemiPeriod || '6M').toUpperCase() === '12M' ? '12M' : '6M';
      return formKey + '__' + pk;
    }
    return formKey;
  }

  function getPeriodLabelThaiJS(periodKey) {
    if (periodKey === '6M') return 'รอบ 6 เดือน (1 ต.ค.69 – 31 มี.ค.70)';
    if (periodKey === '12M') return 'รอบ 12 เดือน (1 ต.ค.69 – 30 ก.ย.70)';
    return 'ประจำปีงบประมาณ พ.ศ. 2570';
  }

  function getMatchingLineFilesForBureau(bureauName, topicKey) {
    return (STATE.files || []).filter(f =>
      f.bureauName === bureauName &&
      f.topicKey === topicKey &&
      f.status !== 'ไม่เกี่ยวข้อง' &&
      f.fileUrl
    );
  }

  function getTopicObjByKey(topicKey) {
    if (!topicKey) return null;
    return (STATE.topics || []).find(t => t.key === topicKey) || null;
  }

  /**
   * คืนรายการหัวข้อสำหรับหน้า 2 (งานประจำ 7 ฟอร์ม + หัวข้อพิเศษที่เปิดใช้งานและติ๊กแสดงในตาราง)
   */
  function getWeeklyMatrixTopics() {
    const list = (STATE.topics || []).filter(t => {
      if (t.isCustom) return t.status !== 'ARCHIVED' && t.showInMatrix !== false;
      return t.group === 'WEEKLY';
    });
    if (STATE.trackerPinnedOnly) {
      const pinned = list.filter(t => isFormPinned(t.key) || t.isCustom);
      return pinned.length ? pinned : list;
    }
    return list;
  }

  // คงชื่อฟังก์ชันเดิมไว้เพื่อความเข้ากันได้ย้อนหลัง
  function getVisibleMatrixTopics() {
    return getWeeklyMatrixTopics();
  }

  /**
   * คืนรายการหัวข้อเอกสารโครงการ 2570 สำหรับหน้า 3 แยกตามโหมดกรอง (SETUP | REPORT_6M | REPORT_12M | ALL)
   */
  function getProjectMatrixTopics(filterMode) {
    const mode = filterMode || STATE.projectTrackerFilter || 'SETUP';
    let list = (STATE.topics || []).filter(t => {
      if (t.isCustom) return false;
      if (mode === 'SETUP') return t.group === 'PROJECT_SETUP';
      if (mode === 'REPORT_6M' || mode === 'REPORT_12M') return t.group === 'PROJECT_REPORT';
      return t.group === 'PROJECT_SETUP' || t.group === 'PROJECT_REPORT';
    });
    if (STATE.projectPinnedOnly) {
      const pinned = list.filter(t => isFormPinned(t.key));
      if (pinned.length) list = pinned;
    }
    return list;
  }

  function getActiveSelectableTopics() {
    return (STATE.topics || []).filter(t => !t.isCustom || t.status !== 'ARCHIVED');
  }

  function formatTopicOptionLabel(t) {
    if (!t) return '';
    if (t.isCustom) {
      return (t.status === 'ARCHIVED' ? '📦 [ปิดงาน] ' : '⭐ [พิเศษ] ') + t.label;
    }
    const prefix = t.group === 'WEEKLY' ? '[ประจำ] ' : (t.group === 'PROJECT_REPORT' ? '[6/12ด.] ' : (t.group === 'PROJECT_SETUP' ? '[โครงการ] ' : ''));
    return prefix + t.label;
  }

  // ==========================================================================
  // 5. ระบบปักหมุด / ติดดาวแบบฟอร์มที่ใช้บ่อย (localStorage แยกตามเครื่องผู้ใช้)
  // ==========================================================================
  function loadPinnedFormsFromStorage() {
    try {
      const raw = localStorage.getItem(PINNED_STORAGE_KEY);
      if (raw === null) {
        STATE.pinnedForms = ['FORM_2', 'FORM_3', 'DOC_10', 'DOC_12_1'];
        return;
      }
      const parsed = JSON.parse(raw);
      STATE.pinnedForms = Array.isArray(parsed) ? parsed.filter(Boolean) : [];
    } catch (e) {
      STATE.pinnedForms = [];
    }
  }

  function savePinnedFormsToStorage() {
    try {
      localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(STATE.pinnedForms || []));
    } catch (e) {}
  }

  function isFormPinned(formKey) {
    return Array.isArray(STATE.pinnedForms) && STATE.pinnedForms.includes(formKey);
  }

  function togglePinForm(formKey, silentOpt) {
    if (!formKey) return;
    if (!Array.isArray(STATE.pinnedForms)) STATE.pinnedForms = [];
    const idx = STATE.pinnedForms.indexOf(formKey);
    const schema = getFormSchemaByKey(formKey);
    const name = schema ? schema.short : formKey;

    if (idx !== -1) {
      STATE.pinnedForms.splice(idx, 1);
      if (!silentOpt) showToast(`ถอดหมุด "${name}" ออกแล้ว`, 'info');
    } else {
      STATE.pinnedForms.push(formKey);
      if (!silentOpt) showToast(`⭐ ปักหมุด "${name}" ไว้ในรายการใช้บ่อยแล้ว`, 'success');
    }

    savePinnedFormsToStorage();
    if (typeof refreshAllViews === 'function') refreshAllViews();
  }

  loadPinnedFormsFromStorage();

  // ==========================================================================
  // 6. เครื่องยนต์คำนวณความคืบหน้าและสถานะกำหนดส่งทั้ง 27 แบบฟอร์ม (รองรับ MONTHLY)
  // ==========================================================================
  function getTodayISOJS() {
    if (STATE.todayISO && /^\d{4}-\d{2}-\d{2}$/.test(STATE.todayISO)) return STATE.todayISO;
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function getFormScheduleObj(formKey) {
    const saved = (STATE.formSchedules && STATE.formSchedules[formKey]) ? STATE.formSchedules[formKey] : {};
    const def = DEFAULT_FORM_SCHEDULES_JS[formKey] || { scheduleType: 'FIXED_DATE', dueDate: '', dueDate6M: '', dueDate12M: '', dayOfMonth: 0, warnDays: 14, note: '' };
    const merged = Object.assign({ formKey: formKey, dayOfMonth: 0 }, def, saved);
    if (merged.scheduleType === 'MONTHLY') {
      const dom = Number(merged.dayOfMonth || def.dayOfMonth || 15);
      merged.dayOfMonth = (dom >= 1 && dom <= 31) ? Math.round(dom) : 15;
    }
    return merged;
  }

  /**
   * คืนวันที่ครบกำหนดรูปแบบ YYYY-MM-DD ของเดือนที่ระบุ สำหรับแบบฟอร์มรายเดือน (ป้องกันวันที่เกินวันสิ้นเดือน เช่น ก.พ.)
   */
  function getMonthlyDueDateForYearMonthJS(year, month1Based, dayOfMonth) {
    const dom = Math.max(1, Math.min(31, Number(dayOfMonth) || 15));
    const lastDay = new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
    const safeDay = Math.min(dom, lastDay);
    return `${year}-${String(month1Based).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
  }

  /**
   * คำนวณวันครบกำหนดรอบเดือนปัจจุบัน/ถัดไปสำหรับแบบฟอร์มรายเดือน (MONTHLY เช่น ทุกวันที่ 10 หรือ 15 ของเดือน)
   */
  function getMonthlyDueDateISOJS(dayOfMonth, refTodayISO, isComplete) {
    const ref = refTodayISO || getTodayISOJS();
    const p = ref.split('-').map(Number);
    if (p.length !== 3) return '';
    const thisMonthDue = getMonthlyDueDateForYearMonthJS(p[0], p[1], dayOfMonth);

    // หากยังไม่ถึงวันส่งของเดือนนี้ หรือส่งครบเดือนนี้แล้ว ให้คงวันกำหนดส่งเดือนนี้ไว้
    if (ref <= thisMonthDue || isComplete) return thisMonthDue;

    // หากเลยกำหนดส่งของเดือนนี้ไปไม่เกิน 10 วันและยังส่งไม่ครบ ให้แสดงสถานะเลยกำหนดของเดือนนี้ก่อน
    if (diffDaysISOJS(ref, thisMonthDue) <= 10) return thisMonthDue;

    // พ้นห้วง 10 วันไปแล้ว ให้เลื่อนเป็นรอบเดือนถัดไป
    const nextMonth = p[1] === 12 ? 1 : (p[1] + 1);
    const nextYear = p[1] === 12 ? (p[0] + 1) : p[0];
    return getMonthlyDueDateForYearMonthJS(nextYear, nextMonth, dayOfMonth);
  }

  /**
   * ตรวจสอบความคืบหน้าการรายงานของแต่ละแบบฟอร์ม (รวมทั้งไฟล์ที่ส่งใน LINE + ข้อมูลที่บันทึกแล้ว + N/A)
   */
  function getFormCompletionStats(formKey, periodKeyOpt) {
    const schema = getFormSchemaByKey(formKey);
    const targetUnits = getTargetUnitsForFormJS(formKey);
    const periodMode = schema ? schema.periodMode : 'WEEKLY';
    const pk = (periodMode === 'SEMI_ANNUAL')
      ? ((String(periodKeyOpt || '6M').toUpperCase() === '12M') ? '12M' : '6M')
      : 'INIT';

    const storageKey = (periodMode === 'SEMI_ANNUAL') ? (formKey + '__' + pk) : formKey;
    const sumMap = (STATE.bureauSummaries && STATE.bureauSummaries[storageKey]) ? STATE.bureauSummaries[storageKey] : {};
    const idxMap = (STATE.projectStatusIndex && STATE.projectStatusIndex[formKey + '__' + pk]) ? STATE.projectStatusIndex[formKey + '__' + pk] : {};

    const fileUnits = new Set();
    const curRoundId = STATE.selectedRoundId;
    (STATE.files || []).forEach(f => {
      if (f.status === 'ไม่เกี่ยวข้อง' || f.topicKey !== formKey || !f.bureauName) return;
      if (periodMode === 'WEEKLY' && curRoundId && curRoundId !== 'ALL' && curRoundId !== 'PENDING') {
        if (f.roundId !== curRoundId) return;
      }
      fileUnits.add(f.bureauName);
    });

    const reportedUnits = [];
    const naUnits = [];
    const pendingUnits = [];

    targetUnits.forEach(uName => {
      const idxRec = idxMap[uName];
      const sumRec = sumMap[uName];
      const sumData = (sumRec && sumRec.data) ? sumRec.data : null;

      const isNA = Boolean((idxRec && idxRec.isNA) || (sumData && sumData._isNA));
      if (isNA) {
        naUnits.push(uName);
        return;
      }

      let hasSavedData = Boolean(idxRec && idxRec.hasData);
      if (!hasSavedData && sumData) {
        hasSavedData = Boolean(sumData._zeroReport) || Object.keys(sumData).some(k => {
          if (k.charAt(0) === '_') return false;
          const v = sumData[k];
          if (typeof v === 'number') return v !== 0;
          const s = String(v || '').trim();
          return s !== '' && s !== '0';
        });
      }

      if (!hasSavedData && formKey === 'FORM_1_2' && Array.isArray(STATE.form12Roster && STATE.form12Roster[uName]) && STATE.form12Roster[uName].length > 0) {
        hasSavedData = true;
      }
      if (!hasSavedData && formKey === 'FORM_TAMBON' && Array.isArray(STATE.formTambonList && STATE.formTambonList[uName]) && STATE.formTambonList[uName].length > 0) {
        hasSavedData = true;
      }
      if (!hasSavedData && formKey === 'FORM_WORKGROUP' && Array.isArray(STATE.formWorkgroupList && STATE.formWorkgroupList[uName]) && STATE.formWorkgroupList[uName].length > 0) {
        hasSavedData = true;
      }

      if (hasSavedData || fileUnits.has(uName)) {
        reportedUnits.push(uName);
      } else {
        pendingUnits.push(uName);
      }
    });

    const doneCount = reportedUnits.length + naUnits.length;
    return {
      formKey: formKey,
      periodKey: pk,
      targetUnits: targetUnits,
      reportedUnits: reportedUnits,
      naUnits: naUnits,
      pendingUnits: pendingUnits,
      totalTarget: targetUnits.length,
      doneCount: doneCount,
      isComplete: targetUnits.length > 0 && doneCount >= targetUnits.length
    };
  }

  /**
   * ประเมินสถานะความเร่งด่วนและกำหนดส่งของแบบฟอร์ม (รองรับ WEEKLY / MONTHLY / FIXED_DATE / SEMI_ANNUAL / ADHOC)
   */
  function evaluateFormScheduleStatus(formKey) {
    const schema = getFormSchemaByKey(formKey);
    const sched = getFormScheduleObj(formKey);
    const todayISO = getTodayISOJS();
    const warnDays = Math.max(0, Number(sched.warnDays != null ? sched.warnDays : 14));

    let activePeriodKey = 'INIT';
    let periodBadge = 'ปีงบฯ 2570';
    let dueDateISO = '';

    if (sched.scheduleType === 'WEEKLY') {
      const curR = (STATE.rounds || []).find(r => r.roundId === STATE.selectedRoundId);
      dueDateISO = (curR && curR.targetDate) ? curR.targetDate : getNearestThursdayISOJS(new Date());
      periodBadge = 'ประจำสัปดาห์ (พฤหัสฯ)';
    } else if (sched.scheduleType === 'MONTHLY') {
      const dom = Number(sched.dayOfMonth || 15);
      const curStats = getFormCompletionStats(formKey, 'INIT');
      dueDateISO = getMonthlyDueDateISOJS(dom, todayISO, curStats.isComplete);
      periodBadge = `ทุกวันที่ ${dom} ของเดือน`;
    } else if (sched.scheduleType === 'SEMI_ANNUAL') {
      const d6 = sched.dueDate6M || '2027-04-03';
      const d12 = sched.dueDate12M || '2027-10-02';
      const stats6 = getFormCompletionStats(formKey, '6M');
      if (todayISO <= d6 || (!stats6.isComplete && todayISO <= addDaysISO(d6, 45))) {
        activePeriodKey = '6M';
        dueDateISO = d6;
        periodBadge = 'รอบ 6 เดือน';
      } else {
        activePeriodKey = '12M';
        dueDateISO = d12;
        periodBadge = 'รอบ 12 เดือน';
      }
    } else if (sched.scheduleType === 'FIXED_DATE') {
      dueDateISO = sched.dueDate || '';
      periodBadge = 'ตั้งต้น/อบรม';
    } else {
      dueDateISO = sched.dueDate || '';
      periodBadge = 'ตามสั่งการ';
    }

    const stats = getFormCompletionStats(formKey, activePeriodKey);
    const daysLeft = dueDateISO ? diffDaysISOJS(dueDateISO, todayISO) : null;

    let level = 'UPCOMING';
    let statusLabel = 'ยังไม่ถึงกำหนด';
    let badgeCls = 'bg-slate-100 text-slate-600 border-slate-200';
    let priority = 5;

    if (stats.isComplete) {
      level = 'DONE';
      statusLabel = '🟢 ส่งครบแล้ว';
      badgeCls = 'bg-emerald-100 text-emerald-800 border-emerald-300';
      priority = 7;
    } else if (!dueDateISO) {
      level = 'ADHOC';
      statusLabel = '⚪ ตามสั่งการ';
      badgeCls = 'bg-slate-100 text-slate-600 border-slate-200';
      priority = 6;
    } else if (daysLeft < 0) {
      level = 'OVERDUE';
      statusLabel = `🔴 เลยกำหนด ${Math.abs(daysLeft)} วัน`;
      badgeCls = 'bg-rose-100 text-rose-800 border-rose-300';
      priority = 1;
    } else if (daysLeft === 0) {
      level = 'URGENT';
      statusLabel = '🔴 ครบกำหนดวันนี้!';
      badgeCls = 'bg-rose-100 text-rose-800 border-rose-300';
      priority = 1;
    } else if (daysLeft <= 2) {
      level = 'URGENT';
      statusLabel = `🔴 ด่วน! เหลือ ${daysLeft} วัน`;
      badgeCls = 'bg-rose-100 text-rose-700 border-rose-300';
      priority = 2;
    } else if (daysLeft <= warnDays) {
      level = 'SOON';
      statusLabel = `🟠 อีก ${daysLeft} วันครบกำหนด`;
      badgeCls = 'bg-amber-100 text-amber-900 border-amber-300';
      priority = 3;
    } else if (stats.doneCount > 0) {
      level = 'ACTIVE';
      statusLabel = `🔵 เปิดรับ (อีก ${daysLeft} วัน)`;
      badgeCls = 'bg-blue-100 text-navy-800 border-blue-200';
      priority = 4;
    } else {
      level = 'UPCOMING';
      statusLabel = `⚪ อีก ${daysLeft} วัน`;
      badgeCls = 'bg-slate-100 text-slate-500 border-slate-200';
      priority = 5;
    }

    return {
      formKey: formKey,
      schema: schema,
      schedule: sched,
      group: schema ? schema.group : 'OTHER',
      activePeriodKey: activePeriodKey,
      periodBadge: periodBadge,
      dueDateISO: dueDateISO,
      dueDateThai: dueDateISO ? formatThaiShortDateJS(dueDateISO) : '-',
      daysLeft: daysLeft,
      stats: stats,
      level: level,
      statusLabel: statusLabel,
      badgeCls: badgeCls,
      priority: priority,
      isPinned: isFormPinned(formKey)
    };
  }

  // ==========================================================================
  // 7. ฟังก์ชันอ่านและคำนวณวันที่ภาษาไทย / สากล (รองรับเลขไทย ๐-๙)
  // ==========================================================================
  function normalizeThaiDigitsJS(str) {
    const thaiDigits = '๐๑๒๓๔๕๖๗๘๙';
    return String(str || '').replace(/[๐-๙]/g, ch => {
      const idx = thaiDigits.indexOf(ch);
      return idx !== -1 ? String(idx) : ch;
    });
  }

  function extractDateFromTextJS(text) {
    const s = normalizeThaiDigitsJS(String(text || '').trim());
    if (!s) return null;

    const thaiMonths = {
      'มกราคม': 1, 'ม.ค.': 1, 'ม.ค': 1, 'มค.': 1, 'มค': 1,
      'กุมภาพันธ์': 2, 'ก.พ.': 2, 'ก.พ': 2, 'กพ.': 2, 'กพ': 2,
      'มีนาคม': 3, 'มี.ค.': 3, 'มี.ค': 3, 'มีค.': 3, 'มีค': 3,
      'เมษายน': 4, 'เม.ย.': 4, 'เม.ย': 4, 'เมย.': 4, 'เมย': 4,
      'พฤษภาคม': 5, 'พ.ค.': 5, 'พ.ค': 5, 'พค.': 5, 'พค': 5,
      'มิถุนายน': 6, 'มิ.ย.': 6, 'มิ.ย': 6, 'มิย.': 6, 'มิย': 6,
      'กรกฎาคม': 7, 'ก.ค.': 7, 'ก.ค': 7, 'กค.': 7, 'กค': 7,
      'สิงหาคม': 8, 'ส.ค.': 8, 'ส.ค': 8, 'สค.': 8, 'สค': 8,
      'กันยายน': 9, 'ก.ย.': 9, 'ก.ย': 9, 'กย.': 9, 'กย': 9,
      'ตุลาคม': 10, 'ต.ค.': 10, 'ต.ค': 10, 'ตค.': 10, 'ตค': 10,
      'พฤศจิกายน': 11, 'พ.ย.': 11, 'พ.ย': 11, 'พย.': 11, 'พย': 11,
      'ธันวาคม': 12, 'ธ.ค.': 12, 'ธ.ค': 12, 'ธค.': 12, 'ธค': 12
    };

    const mThai = s.match(/(?:^|[^\d])(\d{1,2})\s*[-_/.]?\s*(มกราคม|กุมภาพันธ์|มีนาคม|เมษายน|พฤษภาคม|มิถุนายน|กรกฎาคม|สิงหาคม|กันยายน|ตุลาคม|พฤศจิกายน|ธันวาคม|ม\.?ค\.?|ก\.?พ\.?|มี\.?ค\.?|เม\.?ย\.?|พ\.?ค\.?|มิ\.?ย\.?|ก\.?ค\.?|ส\.?ค\.?|ก\.?ย\.?|ต\.?ค\.?|พ\.?ย\.?|ธ\.?ค\.?)\s*[-_/.]?\s*(?:พ\.?ศ\.?\s*)?(\d{2,4})(?!\d)/);
    if (mThai) {
      const iso = buildValidISOJS(normalizeYearCEJS(Number(mThai[3])), thaiMonths[mThai[2].replace(/\s+/g, '')], Number(mThai[1]));
      if (iso) return { iso, raw: mThai[0].trim() };
    }

    const mYMD = s.match(/(?:^|[^\d])((?:20\d{2}|25\d{2}))[-_/.](\d{1,2})[-_/.](\d{1,2})(?!\d)/);
    if (mYMD) {
      const iso = buildValidISOJS(normalizeYearCEJS(Number(mYMD[1])), Number(mYMD[2]), Number(mYMD[3]));
      if (iso) return { iso, raw: mYMD[0].trim() };
    }

    const mDMY = s.match(/(?:^|[^\d])(\d{1,2})[-_/.](\d{1,2})[-_/.](\d{2,4})(?!\d)/);
    if (mDMY) {
      const iso = buildValidISOJS(normalizeYearCEJS(Number(mDMY[3])), Number(mDMY[2]), Number(mDMY[1]));
      if (iso) return { iso, raw: mDMY[0].trim() };
    }

    const m8A = s.match(/(?:^|[^\d])((?:20\d{2}|25\d{2}))(\d{2})(\d{2})(?!\d)/);
    if (m8A) {
      const iso = buildValidISOJS(normalizeYearCEJS(Number(m8A[1])), Number(m8A[2]), Number(m8A[3]));
      if (iso) return { iso, raw: m8A[0].trim() };
    }

    const m8B = s.match(/(?:^|[^\d])(\d{2})(\d{2})((?:20\d{2}|25\d{2}))(?!\d)/);
    if (m8B) {
      const iso = buildValidISOJS(normalizeYearCEJS(Number(m8B[3])), Number(m8B[2]), Number(m8B[1]));
      if (iso) return { iso, raw: m8B[0].trim() };
    }

    const m6 = s.match(/(?:^|[^\d])(\d{2})(\d{2})(6[5-9]|7[0-5])(?!\d)/);
    if (m6) {
      const iso = buildValidISOJS(normalizeYearCEJS(Number(m6[3])), Number(m6[2]), Number(m6[1]));
      if (iso) return { iso, raw: m6[0].trim() };
    }

    return null;
  }

  function normalizeYearCEJS(rawYear) {
    if (!rawYear || isNaN(rawYear)) return 0;
    if (rawYear >= 2400 && rawYear <= 2650) return rawYear - 543;
    if (rawYear >= 2015 && rawYear <= 2040) return rawYear;
    if (rawYear >= 60 && rawYear <= 99) return (2500 + rawYear) - 543;
    if (rawYear >= 20 && rawYear <= 40) return 2000 + rawYear;
    return 0;
  }

  function buildValidISOJS(y, m, d) {
    if (y < 2020 || y > 2035 || m < 1 || m > 12 || d < 1 || d > 31) return '';
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== (m - 1) || dt.getUTCDate() !== d) return '';
    return y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  }

  function diffDaysISOJS(isoA, isoB) {
    if (!isoA || !isoB) return 99999;
    const a = isoA.split('-').map(Number);
    const b = isoB.split('-').map(Number);
    return Math.round((Date.UTC(a[0], a[1] - 1, a[2]) - Date.UTC(b[0], b[1] - 1, b[2])) / 86400000);
  }

  function addDaysISO(iso, days) {
    if (!iso) return '';
    const p = iso.split('-').map(Number);
    const dt = new Date(Date.UTC(p[0], p[1] - 1, p[2] + (Number(days) || 0)));
    return dt.toISOString().slice(0, 10);
  }

  function formatThaiShortDateJS(iso) {
    if (!iso) return '-';
    const months = ['', 'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    const p = iso.split('-').map(Number);
    if (p.length !== 3) return iso;
    return `${p[2]} ${months[p[1]] || ''} ${String(p[0] + 543).slice(-2)}`;
  }

  /**
   * แปลงปี ค.ศ. และเดือน (1–12) เป็นชื่อเดือนภาษาไทยเต็มหรือย่อ (สำหรับหัวปฏิทินและไทม์ไลน์)
   */
  function formatThaiMonthYearJS(year, month1Based, shortOpt) {
    const fullMonths = ['', 'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
    const shortMonths = ['', 'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    const yBE = Number(year) + 543;
    if (shortOpt) {
      return `${shortMonths[month1Based] || ''} ${String(yBE).slice(-2)}`;
    }
    return `${fullMonths[month1Based] || ''} ${yBE}`;
  }

  /**
   * แปลงวันที่ ISO (YYYY-MM-DD) เป็นวันภาษาไทยเต็ม เช่น "วันอังคารที่ 15 ธันวาคม 2569"
   */
  function formatThaiFullDateJS(iso) {
    if (!iso) return '-';
    const p = iso.split('-').map(Number);
    if (p.length !== 3) return iso;
    const days = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
    const dt = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    const dayName = days[dt.getUTCDay()] || '';
    return `วัน${dayName}ที่ ${p[2]} ${formatThaiMonthYearJS(p[0], p[1], false)}`;
  }

  function getNearestThursdayISOJS(dateObj) {
    const dt = dateObj || new Date();
    const utc = new Date(Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate()));
    const day = utc.getUTCDay();
    const diffToThu = 4 - day;
    const offset = diffToThu < -3 ? diffToThu + 7 : (diffToThu > 3 ? diffToThu - 7 : diffToThu);
    utc.setUTCDate(utc.getUTCDate() + offset);
    return utc.toISOString().slice(0, 10);
  }

  function matchRoundByDateJS(fileDateISO) {
    if (!fileDateISO || !STATE.rounds.length) return null;
    let best = null;
    let bestDiff = 99999;
    STATE.rounds.forEach(r => {
      if (!r.targetDate) return;
      const diff = Math.abs(diffDaysISOJS(fileDateISO, r.targetDate));
      if (diff <= (Number(r.toleranceDays) || 3) && diff < bestDiff) {
        bestDiff = diff;
        best = r;
      }
    });
    return best;
  }

  // ==========================================================================
  // 8. เครื่องมือช่วยเหลือพื้นฐาน (Math, DOM, Escape, Clipboard, Toast)
  // ==========================================================================
  function sumKeys(obj, keys) {
    if (!obj || !Array.isArray(keys)) return 0;
    return keys.reduce((acc, k) => acc + (Number(obj[k] || 0) || 0), 0);
  }

  function getElVal(id, fallback) {
    const el = document.getElementById(id);
    return el ? el.value : (fallback !== undefined ? fallback : '');
  }

  function setElVal(id, val) {
    const el = document.getElementById(id);
    if (el) el.value = (val != null ? val : '');
  }

  function setElText(id, txt) {
    const el = document.getElementById(id);
    if (el) el.textContent = (txt != null ? String(txt) : '');
  }

  function setElHtml(id, html) {
    const el = document.getElementById(id);
    if (el) el.innerHTML = (html != null ? String(html) : '');
  }

  function escapeHtml(str) {
    return String(str != null ? str : '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeJs(str) {
    return String(str != null ? str : '')
      .replace(/\\/g, '\\\\')
      .replace(/'/g, "\\'")
      .replace(/"/g, '\\"')
      .replace(/\r/g, '\\r')
      .replace(/\n/g, '\\n');
  }

  function copyTextToClipboard(text, successMsg) {
    const str = String(text || '');
    const onDone = () => showToast(successMsg || 'คัดลอกข้อความเรียบร้อยแล้ว', 'success');

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(str).then(onDone).catch(() => {
        fallbackCopyText_(str, onDone);
      });
    } else {
      fallbackCopyText_(str, onDone);
    }
  }

  function fallbackCopyText_(str, onDone) {
    try {
      const ta = document.createElement('textarea');
      ta.value = str;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      if (typeof onDone === 'function') onDone();
    } catch (err) {
      showToast('ไม่สามารถคัดลอกอัตโนมัติได้ กรุณาลองใหม่อีกครั้ง', 'error');
    }
  }

  function showToast(message, type) {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const toneMap = {
      success: 'bg-emerald-600 text-white border-emerald-700',
      error: 'bg-rose-600 text-white border-rose-700',
      warning: 'bg-amber-500 text-navy-900 border-amber-600',
      info: 'bg-navy-800 text-white border-navy-900'
    };
    const iconMap = { success: '✅', error: '⚠️', warning: '🔔', info: 'ℹ️' };
    const t = toneMap[type] ? type : 'info';

    const toast = document.createElement('div');
    toast.className = `pointer-events-auto px-4 py-2.5 rounded-xl border shadow-lg text-xs sm:text-sm font-bold flex items-start gap-2 transition-all duration-300 animate-fade-in ${toneMap[t]}`;
    toast.innerHTML = `<span class="shrink-0">${iconMap[t]}</span><span class="leading-snug">${escapeHtml(message)}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(6px)';
      setTimeout(() => {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 300);
    }, 3400);
  }
