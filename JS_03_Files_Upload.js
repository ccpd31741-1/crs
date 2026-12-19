/**
 * ============================================================================
 * ระบบรวบรวมไฟล์และติดตามการรายงาน ชมส. ปีงบประมาณ พ.ศ. 2570
 * ไฟล์ฝั่งหน้าเว็บที่ 4: JS_03_Files_Upload.js (Clean Compact Light UI — ฉบับเต็ม)
 * หน้าที่:
 *   1. หน้า 4: ตัวกรองด่วน 5 ปุ่มหลักตามลำดับงานจริง
 *      (ทั้งหมด / ยังไม่บันทึกลงฟอร์ม / รอคัดแยก / บันทึกลงฟอร์มแล้ว / ส่งแก้ไข)
 *      พร้อมตัวกรองเสริมในช่อง Dropdown (แยกงานประจำ/โครงการฯ และสถานะย่อยครบทุกค่า)
 *   2. แผงคัดแยกแบบ Clean Compact สีขาวสะอาด:
 *      - พับเป็นแถบป้ายสรุป 1 บรรทัดอัตโนมัติเมื่อไฟล์จัดหมวดครบแล้ว (เหลือพื้นที่ดู Excel เต็มตา)
 *      - กางแผงแก้ไขอัตโนมัติเฉพาะไฟล์ที่ยังขาดข้อมูล (⚠️ รอคัดแยก) หรือเมื่อกดปุ่ม "✏️ แก้ไข"
 *      - เรียงปุ่ม 10 บช. หลักพอดี 1 แถว พร้อมพับหน่วยพิเศษและ ศฝร. ไว้ในปุ่ม "+ หน่วยพิเศษ / ศฝร. ▾"
 *      - ซ่อนแถบหัวตารางมาตรฐานไว้เป็นค่าเริ่มต้น กดเปิดเทียบเฉพาะตอนกดปุ่ม "📋 เทียบหัวตาราง"
 *   3. ปุ่มติ๊กบันทึกแล้วแบบ 1 คลิกบนแถบทำงานหลัก (ปรับโทนสีรอง ไม่แย่งความเด่นปุ่มดูดลงฟอร์ม)
 *   4. พรีวิวไฟล์ Excel สดด้วย SheetJS และสแกนเดา วันที่ / แบบฟอร์ม (ครบ 27 ฟอร์ม) / บช.-หน่วยพิเศษ อัตโนมัติ
 *   5. Modal คู่มือเทียบหัวตารางครบ 27 ฟอร์ม และ Modal อัปโหลดไฟล์เองผ่านหน้าเว็บ
 * ============================================================================
 */

// สถานะการพับ/กางภายในแผงคัดแยกแบบ Clean Compact
let sorterSpecialUnitsExpanded = false;
let sorterHeaderPreviewOpen = false;

// ============================================================================
// 1. ตัวช่วยจัดการปุ่มสถานะ "บันทึกแล้ว" และปุ่มติ๊ก 1 คลิก
// ============================================================================

/**
 * สร้างข้อความวัน-เวลาสั้นแบบไทยสำหรับแนบท้ายหมายเหตุเมื่อติ๊ก "บันทึกลงฟอร์มแล้ว"
 * @returns {string} เช่น "18 ธ.ค. 69 17:30"
 */
function formatRecordedStampShortJS() {
  const d = new Date();
  const months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const be = String(d.getFullYear() + 543).slice(-2);
  return `${d.getDate()} ${months[d.getMonth()]} ${be} ${hh}:${mm}`;
}

/**
 * ตรวจสอบว่าตัวเลือกสถานะ "บันทึกแล้ว" และปุ่มติ๊ก 1 คลิกพร้อมใช้งาน
 */
function ensureFileRecordedUIControls() {
  try {
    // 1) ตรวจสอบตัวเลือก "บันทึกแล้ว" ใน Dropdown สถานะตรวจรับ (#sorterStatusSelect)
    const statusSel = document.getElementById('sorterStatusSelect');
    if (statusSel) {
      const optVerified = Array.from(statusSel.options).find(o => o.value === 'ตรวจรับแล้ว');
      if (optVerified) {
        optVerified.textContent = '☑️ ตรวจรับแล้ว (รอบันทึก)';
      }
      if (!Array.from(statusSel.options).some(o => o.value === 'บันทึกแล้ว')) {
        const optRec = document.createElement('option');
        optRec.value = 'บันทึกแล้ว';
        optRec.textContent = '✅ บันทึกลงฟอร์มแล้ว';
        statusSel.insertBefore(optRec, statusSel.firstChild);
      }
    }

    // 2) ตรวจสอบปุ่มติ๊ก 1 คลิก "#sorterMarkRecordedBtn" บนแถบทำงานหลัก (#sorterTopActions)
    const topActions = document.getElementById('sorterTopActions');
    if (topActions && !document.getElementById('sorterMarkRecordedBtn')) {
      const btn = document.createElement('button');
      btn.id = 'sorterMarkRecordedBtn';
      btn.type = 'button';
      btn.setAttribute('onclick', 'quickToggleFileRecorded()');
      btn.title = 'ติ๊ก 1 คลิกเพื่อทำเครื่องหมายว่าได้นำข้อมูลจากไฟล์นี้บันทึกลงแบบฟอร์มเรียบร้อยแล้ว';
      btn.className = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-300 shadow-2xs transition';
      btn.textContent = '☑️ ติ๊กบันทึกแล้ว';
      const jumpBtn = document.getElementById('sorterJumpToFormBtn');
      if (jumpBtn && jumpBtn.nextSibling) {
        topActions.insertBefore(btn, jumpBtn.nextSibling);
      } else {
        topActions.appendChild(btn);
      }
    }
  } catch (err) {
    console.warn('ensureFileRecordedUIControls warning:', err);
  }
}

/**
 * อัปเดตหน้าตาปุ่มติ๊ก 1 คลิกในธีมสีขาวคลีน (ไม่แย่งสีเขียวเข้มจากปุ่มหลัก "⚡ ดูดลงฟอร์ม")
 */
function updateSorterMarkRecordedButtonUI(file) {
  const btn = document.getElementById('sorterMarkRecordedBtn');
  if (!btn) return;
  if (!file) {
    btn.classList.add('hidden');
    return;
  }
  btn.classList.remove('hidden');
  btn.disabled = false;
  const isRec = (file.status === 'บันทึกแล้ว');
  if (isRec) {
    btn.className = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 transition';
    btn.textContent = '✅ บันทึกแล้ว';
    btn.title = 'ไฟล์นี้บันทึกลงฟอร์มเรียบร้อยแล้ว (คลิกอีกครั้งหากต้องการเปลี่ยนกลับเป็นตรวจรับแล้ว)';
  } else {
    btn.className = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-300 shadow-2xs transition';
    btn.textContent = '☑️ ติ๊กบันทึกแล้ว';
    btn.title = 'ติ๊ก 1 คลิก: ทำเครื่องหมายว่านำข้อมูลจากไฟล์นี้บันทึกลงแบบฟอร์มแล้ว';
  }
}

/**
 * ปุ่มติ๊ก 1 คลิก: สลับสถานะไฟล์ระหว่าง "บันทึกแล้ว" (บันทึกลงฟอร์มแล้ว) กับ "ตรวจรับแล้ว"
 */
function quickToggleFileRecorded(recordIdOpt) {
  const targetId = String(recordIdOpt || STATE.selectedFileId || '').trim();
  const file = (STATE.files || []).find(f => f.recordId === targetId);
  if (!file) {
    showToast('ไม่พบไฟล์ที่ต้องการอัปเดตสถานะ', 'warning');
    return;
  }

  const isSelected = (STATE.selectedFileId === file.recordId);
  const currentlyRecorded = (file.status === 'บันทึกแล้ว');
  const nextStatus = currentlyRecorded ? 'ตรวจรับแล้ว' : 'บันทึกแล้ว';

  const rawBaseNote = isSelected ? getElVal('sorterNoteInput', file.note || '').trim() : String(file.note || '').trim();
  const cleanNote = rawBaseNote.replace(/\[บันทึกลง[^\]]*\]/g, '').trim();
  const nextNote = (nextStatus === 'บันทึกแล้ว')
    ? (cleanNote ? `${cleanNote} [บันทึกลงฟอร์มแล้ว • ${formatRecordedStampShortJS()}]` : `[บันทึกลงฟอร์มแล้ว • ${formatRecordedStampShortJS()}]`)
    : cleanNote;

  const payload = {
    recordId: file.recordId,
    bureauName: isSelected ? (STATE.selectedBureauForSort || file.bureauName || '') : (file.bureauName || ''),
    topicKey: isSelected ? (getElVal('sorterTopicSelect', '') || file.topicKey || '') : (file.topicKey || ''),
    roundId: isSelected ? (getElVal('sorterRoundSelect', '') || file.roundId || '') : (file.roundId || ''),
    fileDate: isSelected ? (getElVal('sorterFileDateInput', '') || file.fileDate || '') : (file.fileDate || ''),
    status: nextStatus,
    note: nextNote
  };

  const topBtn = isSelected ? document.getElementById('sorterMarkRecordedBtn') : null;
  if (topBtn) {
    topBtn.disabled = true;
    topBtn.textContent = '⏳ กำลังอัปเดต...';
  }

  const applyLocal = (resCategory, resRoundId, resFileDate, resRounds) => {
    file.bureauName = payload.bureauName;
    file.topicKey = payload.topicKey;
    file.roundId = (resRoundId !== undefined) ? resRoundId : payload.roundId;
    file.fileDate = (resFileDate !== undefined) ? resFileDate : payload.fileDate;
    file.status = nextStatus;
    file.note = nextNote;
    if (resCategory) file.category = resCategory;
    if (Array.isArray(resRounds)) STATE.rounds = resRounds;

    if (isSelected) {
      setElVal('sorterStatusSelect', nextStatus);
      setElVal('sorterNoteInput', nextNote);
      updateSorterMarkRecordedButtonUI(file);
      renderSorterCompactSummaryBar(file);
    }

    if (typeof refreshAllViews === 'function') {
      refreshAllViews();
    } else {
      renderFilesView();
    }

    showToast(
      nextStatus === 'บันทึกแล้ว'
        ? `✅ ทำเครื่องหมาย "${file.fileName}" เป็น "บันทึกลงฟอร์มแล้ว" เรียบร้อย`
        : `↩️ เปลี่ยนสถานะ "${file.fileName}" กลับเป็น "ตรวจรับแล้ว (รอบันทึก)"`,
      nextStatus === 'บันทึกแล้ว' ? 'success' : 'info'
    );
  };

  if (IS_GAS) {
    google.script.run
      .withSuccessHandler(res => {
        if (res && res.success) {
          applyLocal(res.category, res.roundId, res.fileDate, res.rounds);
        } else {
          if (isSelected) updateSorterMarkRecordedButtonUI(file);
          showToast('อัปเดตสถานะไม่สำเร็จ: ' + (res && res.message ? res.message : ''), 'error');
        }
      })
      .withFailureHandler(err => {
        if (isSelected) updateSorterMarkRecordedButtonUI(file);
        showToast('เกิดข้อผิดพลาด: ' + (err && err.message ? err.message : String(err)), 'error');
      })
      .updateInboxFileClassification(payload);
  } else {
    setTimeout(() => {
      const topicObj = getTopicObjByKey(payload.topicKey);
      const cat = topicObj ? topicObj.folderName : file.category;
      applyLocal(cat, payload.roundId, payload.fileDate, null);
    }, 120);
  }
}

// ============================================================================
// 2. หน้า 4: การกรอง (5 ปุ่มหลัก + Dropdown เสริม), ค้นหา และแสดงรายการไฟล์
// ============================================================================
function setFileQuickFilter(qf) {
  STATE.fileQuickFilter = qf || 'ALL';
  renderFilesView();
}

/**
 * ยกเลิกการกรองเฉพาะถังโฟลเดอร์ Drive หรือประเภทไฟล์ที่คลิกมาจากหน้า 1
 */
function clearFileFolderFilter(silentOpt) {
  STATE.fileVaultFilter = null;
  const banner = document.getElementById('fileActiveFolderBanner');
  if (banner) banner.classList.add('hidden');
  if (!silentOpt) renderFilesView();
}

function resetFileFilters() {
  STATE.fileQuickFilter = 'ALL';
  STATE.fileVaultFilter = null;
  setElVal('fileSearchInput', '');
  setElVal('fileFilterRound', 'ALL');
  setElVal('fileFilterBureau', 'ALL');
  setElVal('fileFilterTopic', 'ALL');
  setElVal('fileFilterStatus', 'ALL');
  renderFilesView();
}

/**
 * ตรวจสอบว่าไฟล์นี้จัดอยู่ในกลุ่ม "⚠️ รอคัดแยก" (ขาด บช. / ขาดเรื่อง / หรือขาดวันที่วงรอบสำหรับงานประจำ) หรือไม่
 */
function isFileNeedsSortingJS(f) {
  if (!f || f.status === 'ไม่เกี่ยวข้อง') return false;
  if (typeof isInboxFilePendingSort === 'function') {
    return isInboxFilePendingSort(f);
  }
  const tObj = getTopicObjByKey(f.topicKey);
  const isProject = tObj && (tObj.group === 'PROJECT_SETUP' || tObj.group === 'PROJECT_REPORT');
  return !f.bureauName || !f.topicKey || (!isProject && !f.roundId);
}

function getFilteredFilesList() {
  const q = getElVal('fileSearchInput', '').trim().toLowerCase();
  const fRound = getElVal('fileFilterRound', 'ALL');
  const fBureau = getElVal('fileFilterBureau', 'ALL');
  const fTopic = getElVal('fileFilterTopic', 'ALL');
  const fStatus = getElVal('fileFilterStatus', 'ALL');
  const qf = STATE.fileQuickFilter || 'ALL';
  const vf = STATE.fileVaultFilter || null;

  return (STATE.files || []).filter(f => {
    const tObj = getTopicObjByKey(f.topicKey);
    const isProject = tObj && (tObj.group === 'PROJECT_SETUP' || tObj.group === 'PROJECT_REPORT');
    const isWeekly = tObj && (tObj.group === 'WEEKLY' || tObj.isCustom);

    // 1) กรองตามถังโฟลเดอร์ Drive หรือประเภทไฟล์ (เมื่อคลิกมาจากโซนคลังไฟล์หน้า 1)
    if (vf && vf.value) {
      if (vf.kind === 'FOLDER') {
        const folderName = String(f.category || '99_รอคัดแยก').trim() || '99_รอคัดแยก';
        if (folderName !== vf.value) return false;
      } else if (vf.kind === 'TYPE') {
        const ext = String(f.fileType || 'OTHER').trim().toUpperCase() || 'OTHER';
        if (ext !== String(vf.value).trim().toUpperCase()) return false;
      }
    }

    // 2) กรองตามปุ่ม Quick Filter หลัก (รองรับทั้ง 5 ปุ่มใหม่ และคีย์เดิมจากหน้า Tracker)
    if (qf === 'NOT_RECORDED' && (f.status === 'บันทึกแล้ว' || f.status === 'ไม่เกี่ยวข้อง')) return false;
    if (qf === 'NEEDS_SORT' && !isFileNeedsSortingJS(f)) return false;
    if (qf === 'GROUP_WEEKLY' && (!isWeekly || f.status === 'ไม่เกี่ยวข้อง')) return false;
    if (qf === 'GROUP_PROJECT' && (!isProject || f.status === 'ไม่เกี่ยวข้อง')) return false;
    if (qf === 'PENDING_ROUND' && (f.roundId || isProject || f.status === 'ไม่เกี่ยวข้อง')) return false;
    if (qf === 'UNSORTED' && ((f.bureauName && f.topicKey) || f.status === 'ไม่เกี่ยวข้อง')) return false;

    if (['รอตรวจสอบ', 'ตรวจรับแล้ว', 'บันทึกแล้ว', 'ส่งแก้ไข', 'ไม่เกี่ยวข้อง'].includes(qf)) {
      if (qf === 'บันทึกแล้ว' && f.status !== 'บันทึกแล้ว') return false;
      if (qf === 'ตรวจรับแล้ว' && f.status !== 'ตรวจรับแล้ว') return false;
      if (qf === 'ส่งแก้ไข' && f.status !== 'ส่งแก้ไข' && f.status !== 'ข้อมูลไม่ครบ/ส่งแก้ไข') return false;
      if ((qf === 'รอตรวจสอบ' || qf === 'ไม่เกี่ยวข้อง') && f.status !== qf) return false;
    }

    // 3) กรองตาม Dropdown เสริม (#fileFilterStatus — หมวดงาน / สถานะย่อย)
    if (fStatus && fStatus !== 'ALL') {
      if (fStatus === 'GROUP_WEEKLY' && (!isWeekly || f.status === 'ไม่เกี่ยวข้อง')) return false;
      else if (fStatus === 'GROUP_PROJECT' && (!isProject || f.status === 'ไม่เกี่ยวข้อง')) return false;
      else if (fStatus === 'PENDING_ROUND' && (f.roundId || isProject || f.status === 'ไม่เกี่ยวข้อง')) return false;
      else if (fStatus === 'UNSORTED' && ((f.bureauName && f.topicKey) || f.status === 'ไม่เกี่ยวข้อง')) return false;
      else if (fStatus === 'ตรวจรับแล้ว' && f.status !== 'ตรวจรับแล้ว') return false;
      else if (fStatus === 'บันทึกแล้ว' && f.status !== 'บันทึกแล้ว') return false;
      else if (fStatus === 'ส่งแก้ไข' && f.status !== 'ส่งแก้ไข' && f.status !== 'ข้อมูลไม่ครบ/ส่งแก้ไข') return false;
      else if ((fStatus === 'รอตรวจสอบ' || fStatus === 'ไม่เกี่ยวข้อง') && f.status !== fStatus) return false;
    }

    // 4) กรองตามวงรอบ / บช. / เรื่อง / คำค้นหา
    if (fRound === '__NONE__' && (f.roundId || isProject)) return false;
    if (fRound !== 'ALL' && fRound !== '__NONE__' && f.roundId !== fRound) return false;

    if (fBureau === '__NONE__' && f.bureauName) return false;
    if (fBureau !== 'ALL' && fBureau !== '__NONE__' && f.bureauName !== fBureau) return false;

    if (fTopic === '__NONE__' && f.topicKey) return false;
    if (fTopic !== 'ALL' && fTopic !== '__NONE__' && f.topicKey !== fTopic) return false;

    if (q) {
      const hay = [f.recordId, f.fileName, f.senderName, f.groupName, f.bureauName, f.category, f.note, f.timestamp].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function hideSorterPanelsWhenEmpty() {
  ['sorterUtilityActions', 'sorterTopActions', 'sorterCompactSummaryBar', 'sorterControlsPanel', 'sorterTopicHeaderPreview', 'previewSheetBar'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  });
}

function renderFilesView() {
  ensureFileRecordedUIControls();

  const allFiles = STATE.files || [];
  const notRecordedCnt = allFiles.filter(f => f.status !== 'บันทึกแล้ว' && f.status !== 'ไม่เกี่ยวข้อง').length;
  const needsSortCnt = allFiles.filter(isFileNeedsSortingJS).length;
  const recordedCnt = allFiles.filter(f => f.status === 'บันทึกแล้ว').length;
  const fixCnt = allFiles.filter(f => f.status === 'ส่งแก้ไข' || f.status === 'ข้อมูลไม่ครบ/ส่งแก้ไข').length;
  const pendingRoundCnt = allFiles.filter(f => {
    if (f.roundId || f.status === 'ไม่เกี่ยวข้อง') return false;
    const tObj = getTopicObjByKey(f.topicKey);
    return !(tObj && (tObj.group === 'PROJECT_SETUP' || tObj.group === 'PROJECT_REPORT'));
  }).length;

  setElText('qfNotRecordedCount', notRecordedCnt > 0 ? `(${notRecordedCnt})` : '');
  setElText('qfNeedsSortCount', needsSortCnt > 0 ? `(${needsSortCnt})` : '');
  setElText('qfRecordedCount', recordedCnt > 0 ? `(${recordedCnt})` : '');
  setElText('qfFixCount', fixCnt > 0 ? `(${fixCnt})` : '');
  setElText('qfPendingRoundCount', pendingRoundCnt > 0 ? `(${pendingRoundCnt})` : '');

  // แสดง/ซ่อนแถบแจ้งเตือนเมื่อกำลังกรองตามถังโฟลเดอร์ Drive หรือประเภทไฟล์จากหน้า 1
  const folderBanner = document.getElementById('fileActiveFolderBanner');
  const vf = STATE.fileVaultFilter || null;
  if (folderBanner) {
    if (vf && vf.value) {
      folderBanner.classList.remove('hidden');
      const label = vf.kind === 'FOLDER'
        ? `📁 กำลังกรองเฉพาะถังโฟลเดอร์ Drive: ${vf.value}`
        : (vf.kind === 'TYPE' ? `📄 กำลังกรองเฉพาะประเภทไฟล์: ${vf.value}` : `🔎 กำลังกรองคลังไฟล์: ${vf.value}`);
      setElText('fileActiveFolderName', label);
    } else {
      folderBanner.classList.add('hidden');
    }
  }

  // อัปเดตสีปุ่มกรองด่วน 5 ปุ่มหลัก
  const effectiveHighlight = (STATE.fileQuickFilter === 'PENDING_ROUND' || STATE.fileQuickFilter === 'UNSORTED')
    ? 'NEEDS_SORT'
    : STATE.fileQuickFilter;

  document.querySelectorAll('.qf-btn').forEach(btn => {
    const qfKey = btn.dataset.qf;
    const isAct = (qfKey === STATE.fileQuickFilter) || (qfKey === effectiveHighlight);
    if (isAct) {
      if (qfKey === 'บันทึกแล้ว') {
        btn.className = 'qf-btn px-3 py-1.5 rounded-xl text-xs font-bold border transition bg-emerald-600 text-white border-emerald-600 shadow-xs';
      } else if (qfKey === 'NOT_RECORDED') {
        btn.className = 'qf-btn px-3 py-1.5 rounded-xl text-xs font-bold border transition bg-amber-500 text-white border-amber-500 shadow-xs';
      } else if (qfKey === 'NEEDS_SORT') {
        btn.className = 'qf-btn px-3 py-1.5 rounded-xl text-xs font-bold border transition bg-orange-500 text-white border-orange-500 shadow-xs';
      } else if (qfKey === 'ส่งแก้ไข') {
        btn.className = 'qf-btn px-3 py-1.5 rounded-xl text-xs font-bold border transition bg-rose-600 text-white border-rose-600 shadow-xs';
      } else {
        btn.className = 'qf-btn px-3 py-1.5 rounded-xl text-xs font-bold border transition bg-navy-700 text-white border-navy-700 shadow-xs';
      }
    } else {
      if (qfKey === 'บันทึกแล้ว') {
        btn.className = 'qf-btn px-3 py-1.5 rounded-xl text-xs font-bold border transition bg-white hover:bg-emerald-50 text-emerald-800 border-emerald-300';
      } else if (qfKey === 'NOT_RECORDED') {
        btn.className = 'qf-btn px-3 py-1.5 rounded-xl text-xs font-bold border transition bg-white hover:bg-amber-50 text-amber-900 border-amber-300';
      } else if (qfKey === 'NEEDS_SORT') {
        btn.className = 'qf-btn px-3 py-1.5 rounded-xl text-xs font-bold border transition bg-white hover:bg-orange-50 text-orange-800 border-orange-300';
      } else if (qfKey === 'ส่งแก้ไข') {
        btn.className = 'qf-btn px-3 py-1.5 rounded-xl text-xs font-bold border transition bg-white hover:bg-rose-50 text-rose-700 border-rose-200';
      } else {
        btn.className = 'qf-btn px-3 py-1.5 rounded-xl text-xs font-bold border transition bg-white hover:bg-slate-50 text-slate-600 border-slate-300';
      }
    }
  });

  renderFilesList();
  if (STATE.selectedFileId) {
    const selectedFile = allFiles.find(f => f.recordId === STATE.selectedFileId);
    if (!selectedFile) {
      STATE.selectedFileId = '';
      hideSorterPanelsWhenEmpty();
    } else {
      updateSorterMarkRecordedButtonUI(selectedFile);
      renderSorterCompactSummaryBar(selectedFile);
    }
  } else {
    hideSorterPanelsWhenEmpty();
  }
}

function renderFilesList() {
  const list = getFilteredFilesList();
  const totalKB = list.reduce((sum, f) => sum + (parseFloat(String(f.fileSizeKB || '0').replace(/,/g, '')) || 0), 0);
  const totalSizeText = (typeof formatFileSizeKB === 'function')
    ? formatFileSizeKB(totalKB)
    : `${totalKB.toFixed(1)} KB`;
  const recInList = list.filter(f => f.status === 'บันทึกแล้ว').length;
  setElText(
    'filesListCount',
    `รายการไฟล์ (${list.length.toLocaleString()} ไฟล์ • บันทึกแล้ว ${recInList} • ${totalSizeText})`
  );

  const container = document.getElementById('filesListContainer');
  if (!container) return;

  if (!list.length) {
    container.innerHTML = '<div class="p-8 text-center text-xs text-slate-400">ไม่พบไฟล์ตามเงื่อนไขที่กรองอยู่</div>';
    return;
  }

  const topicBadgeHtml = (k) => {
    if (!k) return `<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">ยังไม่ระบุเรื่อง</span>`;
    const obj = getTopicObjByKey(k);
    if (obj && obj.isCustom) {
      const prefix = obj.status === 'ARCHIVED' ? '📦 ' : '⭐ ';
      return `<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-100 text-indigo-900 border border-indigo-200">${prefix}${escapeHtml(obj.short || obj.label)}</span>`;
    }
    if (obj && (obj.group === 'PROJECT_SETUP' || obj.group === 'PROJECT_REPORT')) {
      return `<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-teal-100 text-teal-900 border border-teal-200">🗂️ ${escapeHtml(obj.short || obj.label)}</span>`;
    }
    return `<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-navy-800">${escapeHtml(obj ? (obj.short || obj.label) : k)}</span>`;
  };

  const roundLabel = (rid) => {
    const obj = (STATE.rounds || []).find(r => r.roundId === rid);
    return obj ? obj.roundName : rid;
  };

  const specialUnits = STATE.specialUnits || DEFAULT_SPECIAL_UNITS;

  container.innerHTML = list.map(f => {
    const isSel = (f.recordId === STATE.selectedFileId);
    const tObj = getTopicObjByKey(f.topicKey);
    const isProject = tObj && (tObj.group === 'PROJECT_SETUP' || tObj.group === 'PROJECT_REPORT');
    const isRecorded = (f.status === 'บันทึกแล้ว');
    const needsSort = isFileNeedsSortingJS(f);
    const isDuplicateNote = /ซ้ำ|ฉบับแก้ไข/.test(String(f.note || ''));
    const isSpecialUnit = f.bureauName && specialUnits.includes(f.bureauName);
    const fileSizeText = (typeof formatFileSizeKB === 'function')
      ? formatFileSizeKB(Number(f.fileSizeKB || 0))
      : `${escapeHtml(f.fileSizeKB || '0')} KB`;

    let statusCls = 'bg-amber-100 text-amber-800';
    let statusDisplay = '⏳ ' + (f.status || 'รอตรวจสอบ');
    if (isRecorded) {
      statusCls = 'bg-emerald-600 text-white shadow-2xs';
      statusDisplay = '✅ บันทึกแล้ว';
    } else if (f.status === 'ตรวจรับแล้ว') {
      statusCls = 'bg-sky-100 text-sky-900 border border-sky-200';
      statusDisplay = '☑️ ตรวจรับ (รอบันทึก)';
    } else if (f.status === 'ส่งแก้ไข' || f.status === 'ข้อมูลไม่ครบ/ส่งแก้ไข') {
      statusCls = 'bg-rose-100 text-rose-700';
      statusDisplay = '⚠️ ส่งแก้ไข';
    } else if (f.status === 'ไม่เกี่ยวข้อง') {
      statusCls = 'bg-slate-100 text-slate-500';
      statusDisplay = '➖ ไม่เกี่ยวข้อง';
    }

    const roundBadgeHtml = f.roundId
      ? `<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-100 text-indigo-900">📅 ${escapeHtml(roundLabel(f.roundId))}</span>`
      : (isProject
        ? `<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-teal-50 text-teal-800 border border-teal-200">🗂️ โครงการ 2570</span>`
        : `<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-600 text-white">⏳ รอวันที่/วงรอบ</span>`);

    const cardToneCls = isSel
      ? 'bg-blue-50/90 border-l-navy-700'
      : (isRecorded
        ? 'bg-emerald-50/35 hover:bg-emerald-50/60 border-l-emerald-500'
        : (needsSort ? 'bg-amber-50/30 hover:bg-amber-50/60 border-l-amber-400' : 'bg-white hover:bg-slate-50 border-l-transparent'));

    return `
      <div onclick="selectFileForSort('${escapeJs(f.recordId)}')"
        class="p-3.5 cursor-pointer transition border-l-4 ${cardToneCls}">
        <div class="flex items-start justify-between gap-2">
          <div class="flex flex-wrap items-center gap-1">
            ${roundBadgeHtml}
            ${f.bureauName
              ? `<span class="px-2 py-0.5 rounded text-[10px] font-bold ${isSpecialUnit ? 'bg-indigo-700 text-white' : 'bg-navy-700 text-white'}">${escapeHtml(f.bureauName)}</span>`
              : `<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-700">ยังไม่ระบุหน่วย</span>`}
            ${topicBadgeHtml(f.topicKey)}
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${statusCls}">${escapeHtml(statusDisplay)}</span>
            ${isDuplicateNote ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-800 border border-orange-300">🔄 อัปเดตซ้ำ</span>` : ''}
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <span class="text-[10px] font-mono text-slate-400">${escapeHtml(f.fileType || 'FILE')}</span>
            <button type="button"
              onclick="event.stopPropagation(); openDeleteFileConfirmModal('${escapeJs(f.recordId)}')"
              title="ลบไฟล์นี้ออกจากระบบและย้ายลงถังขยะ Drive"
              class="no-print px-1.5 py-0.5 rounded-md text-[11px] bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 transition">
              🗑️
            </button>
          </div>
        </div>
        <p class="text-xs sm:text-sm font-bold text-slate-900 mt-1.5 break-all leading-snug">${escapeHtml(f.fileName)}</p>
        <div class="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500 mt-1">
          <span class="truncate">👤 ${escapeHtml(f.senderName || '-')} (${escapeHtml(f.groupName || '-')})</span>
          <span class="shrink-0">${escapeHtml(f.timestamp || '')} &bull; <b>${fileSizeText}</b></span>
        </div>
        ${f.note ? `<p class="text-[11px] ${isRecorded ? 'text-emerald-800 bg-emerald-50 border border-emerald-200/70' : 'text-amber-800 bg-amber-50'} rounded-md px-2 py-0.5 mt-1.5">💬 ${escapeHtml(f.note)}</p>` : ''}
      </div>
    `;
  }).join('');
}

// ============================================================================
// 2B. ระบบ Clean Compact: แถบสรุป 1 บรรทัด + พับ/กางแผงแก้ไข & หัวตารางมาตรฐาน
// ============================================================================
function updateToggleSorterControlsBtnUI() {
  const panel = document.getElementById('sorterControlsPanel');
  const btn = document.getElementById('toggleSorterControlsBtn');
  const collapsed = Boolean(STATE.sorterControlsCollapsed);

  if (panel) panel.classList.toggle('hidden', collapsed);
  if (btn) {
    if (collapsed) {
      btn.textContent = '✏️ แก้หมวดหมู่';
      btn.className = 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white hover:bg-blue-50 text-navy-800 border border-slate-300 shadow-2xs transition';
    } else {
      btn.textContent = '▲ พับเก็บ';
      btn.className = 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-navy-700 hover:bg-navy-800 text-white border border-navy-700 shadow-2xs transition';
    }
  }
}

function toggleSorterControlsPanel(forceExpandOpt) {
  if (typeof forceExpandOpt === 'boolean') {
    STATE.sorterControlsCollapsed = !forceExpandOpt;
  } else {
    STATE.sorterControlsCollapsed = !STATE.sorterControlsCollapsed;
  }
  updateToggleSorterControlsBtnUI();
}

function toggleSorterSpecialUnits() {
  sorterSpecialUnitsExpanded = !sorterSpecialUnitsExpanded;
  renderSorterBureauButtons();
}

// คงชื่อ alias เดิมไว้เพื่อความเข้ากันได้ย้อนหลัง
function toggleSorterTrainingUnits() {
  toggleSorterSpecialUnits();
}

function toggleSorterHeaderPreview() {
  sorterHeaderPreviewOpen = !sorterHeaderPreviewOpen;
  renderSorterTopicHeaderPreview();
}

/**
 * แสดงแถบป้ายสรุป 1 บรรทัด (วงรอบ • หน่วย • เรื่อง • สถานะ) ในโหมด Clean Compact
 */
function renderSorterCompactSummaryBar(fileOpt) {
  const bar = document.getElementById('sorterCompactSummaryBar');
  const chipsBox = document.getElementById('sorterCompactSummaryChips');
  if (!bar || !chipsBox) return;

  const file = fileOpt || (STATE.files || []).find(f => f.recordId === STATE.selectedFileId);
  if (!file) {
    bar.classList.add('hidden');
    return;
  }

  bar.classList.remove('hidden');

  const roundId = getElVal('sorterRoundSelect', '') || file.roundId || '';
  const bureauName = STATE.selectedBureauForSort || file.bureauName || '';
  const topicKey = getElVal('sorterTopicSelect', '') || file.topicKey || '';
  const statusVal = getElVal('sorterStatusSelect', '') || file.status || 'รอตรวจสอบ';

  const tObj = getTopicObjByKey(topicKey);
  const isProject = tObj && (tObj.group === 'PROJECT_SETUP' || tObj.group === 'PROJECT_REPORT');
  const roundObj = (STATE.rounds || []).find(r => r.roundId === roundId);

  // ป้าย 1: วงรอบ / โครงการ
  const roundChip = roundId
    ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200">📅 ${escapeHtml(roundObj ? roundObj.roundName : roundId)}</span>`
    : (isProject
      ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-teal-50 text-teal-800 border border-teal-200">🗂️ โครงการ 2570</span>`
      : `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">⏳ ยังไม่ระบุวงรอบ</span>`);

  // ป้าย 2: หน่วยงาน
  const bureauChip = bureauName
    ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-navy-50 text-navy-900 border border-navy-200">🏛️ ${escapeHtml(bureauName)}</span>`
    : `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">⚠️ ยังไม่ระบุหน่วย</span>`;

  // ป้าย 3: เรื่อง / แบบฟอร์ม
  const topicChip = tObj
    ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-blue-50 text-navy-800 border border-blue-200 max-w-[240px] truncate" title="${escapeHtml(tObj.label)}">📋 ${escapeHtml(tObj.short || tObj.label)}</span>`
    : `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">⚠️ ยังไม่ระบุเรื่อง</span>`;

  // ป้าย 4: สถานะตรวจรับ
  let stCls = 'bg-amber-50 text-amber-800 border-amber-200';
  let stLabel = '⏳ รอตรวจสอบ';
  if (statusVal === 'บันทึกแล้ว') {
    stCls = 'bg-emerald-50 text-emerald-800 border-emerald-300';
    stLabel = '✅ บันทึกแล้ว';
  } else if (statusVal === 'ตรวจรับแล้ว') {
    stCls = 'bg-sky-50 text-sky-800 border-sky-200';
    stLabel = '☑️ ตรวจรับแล้ว';
  } else if (statusVal === 'ส่งแก้ไข' || statusVal === 'ข้อมูลไม่ครบ/ส่งแก้ไข') {
    stCls = 'bg-rose-50 text-rose-700 border-rose-200';
    stLabel = '⚠️ ส่งแก้ไข';
  } else if (statusVal === 'ไม่เกี่ยวข้อง') {
    stCls = 'bg-slate-100 text-slate-500 border-slate-200';
    stLabel = '➖ ไม่เกี่ยวข้อง';
  }
  const statusChip = `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${stCls}">${stLabel}</span>`;

  chipsBox.innerHTML = roundChip + bureauChip + topicChip + statusChip;
}

function selectFileForSort(recordId) {
  const file = (STATE.files || []).find(f => f.recordId === recordId);
  if (!file) return;

  ensureFileRecordedUIControls();

  STATE.selectedFileId = recordId;
  STATE.selectedBureauForSort = file.bureauName || '';
  sorterSpecialUnitsExpanded = false;
  sorterHeaderPreviewOpen = false;
  currentPreviewWorkbook = null;
  currentPreviewTopRows = [];
  detectedExcelDateISO = '';
  detectedExcelTopicKey = '';
  detectedExcelBureauName = '';

  ['excelDateHintBanner', 'excelTopicHintBanner', 'excelBureauHintBanner'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  });

  // Smart Auto-Compact: พับแผงคัดแยกอัตโนมัติถ้าบอทจัดหมวดครบแล้ว และกางอัตโนมัติถ้ายังขาดข้อมูล
  const needsSort = isFileNeedsSortingJS(file);
  STATE.sorterControlsCollapsed = !needsSort;

  renderFilesList();

  const fileSizeText = (typeof formatFileSizeKB === 'function')
    ? formatFileSizeKB(Number(file.fileSizeKB || 0))
    : `${file.fileSizeKB || '0'} KB`;
  setElText('sorterMeta', `${file.recordId} • ส่งโดย ${file.senderName || '-'} (${file.groupName || '-'}) • ${file.timestamp || ''} • ${fileSizeText}`);
  setElText('sorterTitle', file.fileName);

  const utilActions = document.getElementById('sorterUtilityActions');
  if (utilActions) utilActions.classList.remove('hidden');

  const topActions = document.getElementById('sorterTopActions');
  if (topActions) topActions.classList.remove('hidden');

  const openDrive = document.getElementById('sorterOpenDriveBtn');
  if (openDrive) {
    openDrive.href = file.fileUrl || '#';
    openDrive.classList.toggle('hidden', !file.fileUrl);
  }

  setElVal('sorterRoundSelect', file.roundId || '');
  setElVal('sorterFileDateInput', file.fileDate || '');
  setElVal('sorterTopicSelect', file.topicKey || '');

  const normalizedStatus = (file.status === 'ข้อมูลไม่ครบ/ส่งแก้ไข')
    ? 'ส่งแก้ไข'
    : (file.status || 'รอตรวจสอบ');
  setElVal('sorterStatusSelect', normalizedStatus);
  setElVal('sorterNoteInput', file.note || '');

  updateToggleSorterControlsBtnUI();
  updateSorterMarkRecordedButtonUI(file);
  renderSorterBureauButtons();
  renderSorterCompactSummaryBar(file);
  renderSorterTopicHeaderPreview();
  loadFilePreview(file);
}

/**
 * แสดงปุ่มจิ้มเลือก 10 บช. หลักพอดี 1 แถว (Clean Light UI)
 * พับหน่วยพิเศษ (รพ.ตร./บช.ศ./รร.นรต./วพ.ตร./บช.ตชด.) และ ศฝร. 10 ศูนย์ ไว้ในปุ่ม "+ หน่วยพิเศษ / ศฝร. ▾"
 * และกางให้อัตโนมัติเมื่อเลือกหน่วยพิเศษ หรือเลือกเรื่องเป็น เอกสาร 2 / เอกสาร 8
 */
function renderSorterBureauButtons() {
  const box = document.getElementById('sorterBureauButtons');
  if (!box) return;
  const specials = STATE.specialUnits || DEFAULT_SPECIAL_UNITS;

  const mainSpecials = specials.filter(u => !String(u).startsWith('ศฝร.'));
  const trainingCenters = specials.filter(u => String(u).startsWith('ศฝร.'));
  const curTopicKey = getElVal('sorterTopicSelect', '');
  const isSpecialSelected = Boolean(STATE.selectedBureauForSort && specials.includes(STATE.selectedBureauForSort));
  const shouldShowSpecials = sorterSpecialUnitsExpanded || isSpecialSelected || curTopicKey === 'DOC_2' || curTopicKey === 'DOC_8';

  const bureauBtns = STATE.bureaus.map(b => {
    const active = (STATE.selectedBureauForSort === b);
    const cls = active
      ? 'bg-navy-700 text-white border-navy-700 shadow-xs'
      : 'bg-white hover:bg-blue-50 text-slate-700 border-slate-300';
    return `<button type="button" onclick="selectSorterBureau('${escapeJs(b)}')" class="px-2.5 py-1 rounded-lg text-xs font-bold border transition ${cls}">${escapeHtml(b)}</button>`;
  }).join('');

  const unspecBtn = `<button type="button" onclick="selectSorterBureau('')" class="px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
    !STATE.selectedBureauForSort
      ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
      : 'bg-white hover:bg-slate-100 text-slate-500 border-slate-300'
  }">ไม่ระบุ</button>`;

  const specialToggleBtn = specials.length
    ? `<button type="button" onclick="toggleSorterSpecialUnits()"
        title="แสดงหรือซ่อนปุ่มหน่วยพิเศษ (รพ.ตร./บช.ศ./รร.นรต./วพ.ตร./บช.ตชด.) และ ศฝร. 10 ศูนย์"
        class="px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
          shouldShowSpecials
            ? 'bg-indigo-50 text-indigo-800 border-indigo-300'
            : 'bg-slate-50 hover:bg-indigo-50 text-indigo-700 border-slate-300'
        }">
        ${shouldShowSpecials ? '▲ ซ่อนหน่วยพิเศษ' : '+ หน่วยพิเศษ / ศฝร. ▾'}
      </button>`
    : '';

  let specialBoxHtml = '';
  if (specials.length && shouldShowSpecials) {
    const mainSpecBtns = mainSpecials.map(u => {
      const active = (STATE.selectedBureauForSort === u);
      const cls = active
        ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
        : 'bg-white hover:bg-indigo-50 text-indigo-900 border-indigo-200';
      return `<button type="button" onclick="selectSorterBureau('${escapeJs(u)}')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${cls}">${escapeHtml(u)}</button>`;
    }).join('');

    const trainBtns = trainingCenters.map(u => {
      const active = (STATE.selectedBureauForSort === u);
      const cls = active
        ? 'bg-teal-600 text-white border-teal-600 shadow-xs'
        : 'bg-white hover:bg-teal-50 text-teal-900 border-teal-200';
      return `<button type="button" onclick="selectSorterBureau('${escapeJs(u)}')" class="px-2 py-0.5 rounded-lg text-[11px] font-bold border transition ${cls}">${escapeHtml(u)}</button>`;
    }).join('');

    specialBoxHtml = `
      <div class="w-full mt-1.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="text-[10px] font-extrabold text-indigo-800 mr-0.5">หน่วยพิเศษ:</span>
          ${mainSpecBtns}
        </div>
        ${trainingCenters.length ? `
          <div class="flex flex-wrap items-center gap-1 pt-1.5 border-t border-slate-200/80">
            <span class="text-[10px] font-extrabold text-teal-800 mr-0.5">ศฝร. (เอกสาร 2):</span>
            ${trainBtns}
          </div>` : ''}
      </div>`;
  }

  box.innerHTML = bureauBtns + specialToggleBtn + unspecBtn + specialBoxHtml;
}

/**
 * ทางลัดจากหน้า 4 (พรีวิวไฟล์) กระโดดไปหน้า 5 (กรอกตัวเลข) ของแบบฟอร์มและหน่วยงานนี้ทันที
 */
function jumpToSummaryFromCurrentFile() {
  const file = (STATE.files || []).find(f => f.recordId === STATE.selectedFileId);
  const topicKey = getElVal('sorterTopicSelect', '') || (file ? file.topicKey : '');
  const unitName = STATE.selectedBureauForSort || (file ? file.bureauName : '');

  if (!topicKey) {
    showToast('กรุณาเลือก "เรื่อง / ประเภทรายงาน" ก่อนเปิดหน้ากรอกตัวเลข', 'warning');
    toggleSorterControlsPanel(true);
    return;
  }

  const schema = getFormSchemaByKey(topicKey);
  if (!schema) {
    showToast('หัวข้อพิเศษ/งานจรนี้ใช้สำหรับเก็บไฟล์และติดตามในหน้างานประจำ ไม่มีตารางกรอกตัวเลขในหน้า 5', 'info');
    return;
  }

  let periodKey = '6M';
  if (schema.periodMode === 'SEMI_ANNUAL' && file) {
    const hay = normalizeThaiDigitsJS(String(file.fileName || '') + ' ' + String(file.note || ''));
    if (/12\s*เดือน|รอบ\s*12|12m/i.test(hay)) periodKey = '12M';
  }

  if (typeof jumpToSummaryForm === 'function') {
    jumpToSummaryForm(topicKey, unitName, periodKey);
  }
}

function selectSorterBureau(bureauName) {
  STATE.selectedBureauForSort = bureauName || '';
  renderSorterBureauButtons();
  renderSorterCompactSummaryBar();
}

function onSorterFileDateChange() {
  const iso = getElVal('sorterFileDateInput', '');
  if (!iso) return;
  const matched = matchRoundByDateJS(iso);
  if (matched) {
    setElVal('sorterRoundSelect', matched.roundId);
    renderSorterCompactSummaryBar();
    showToast(`จับคู่วันที่เข้า "${matched.roundName}" ให้อัตโนมัติ`, 'info');
  }
}

function saveFileClassification() {
  const file = (STATE.files || []).find(f => f.recordId === STATE.selectedFileId);
  if (!file) return;

  const payload = {
    recordId: file.recordId,
    bureauName: STATE.selectedBureauForSort || '',
    topicKey: getElVal('sorterTopicSelect', ''),
    roundId: getElVal('sorterRoundSelect', ''),
    fileDate: getElVal('sorterFileDateInput', ''),
    status: getElVal('sorterStatusSelect', 'ตรวจรับแล้ว'),
    note: getElVal('sorterNoteInput', '').trim()
  };

  const btn = document.getElementById('sorterSaveBtn');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ กำลังบันทึก...'; }

  const applyLocal = (resCategory, resRoundId, resFileDate, msg, resRounds) => {
    if (btn) { btn.disabled = false; btn.textContent = '💾 บันทึกหมวดหมู่ไฟล์'; }
    file.bureauName = payload.bureauName;
    file.topicKey = payload.topicKey;
    file.roundId = (resRoundId !== undefined) ? resRoundId : payload.roundId;
    file.fileDate = (resFileDate !== undefined) ? resFileDate : payload.fileDate;
    file.status = payload.status;
    file.note = payload.note;
    if (resCategory) file.category = resCategory;
    if (Array.isArray(resRounds)) STATE.rounds = resRounds;

    // หากจัดหมวดหมู่ครบแล้ว ให้พับแผงเก็บอัตโนมัติเพื่อให้เห็นตาราง Excel เต็มจอ
    if (!isFileNeedsSortingJS(file)) {
      STATE.sorterControlsCollapsed = true;
      updateToggleSorterControlsBtnUI();
    }

    updateSorterMarkRecordedButtonUI(file);
    renderSorterCompactSummaryBar(file);
    if (typeof refreshAllViews === 'function') {
      refreshAllViews();
    } else {
      renderFilesView();
    }
    showToast(msg || 'บันทึกหมวดหมู่ไฟล์เรียบร้อยแล้ว', 'success');
  };

  if (IS_GAS) {
    google.script.run
      .withSuccessHandler(res => {
        if (res && res.success) {
          applyLocal(res.category, res.roundId, res.fileDate, res.message, res.rounds);
        } else {
          if (btn) { btn.disabled = false; btn.textContent = '💾 บันทึกหมวดหมู่ไฟล์'; }
          showToast('บันทึกไม่สำเร็จ: ' + (res && res.message ? res.message : ''), 'error');
        }
      })
      .withFailureHandler(err => {
        if (btn) { btn.disabled = false; btn.textContent = '💾 บันทึกหมวดหมู่ไฟล์'; }
        showToast('เกิดข้อผิดพลาด: ' + err.message, 'error');
      })
      .updateInboxFileClassification(payload);
  } else {
    setTimeout(() => {
      const topicObj = getTopicObjByKey(payload.topicKey);
      const cat = topicObj ? topicObj.folderName : '99_รอคัดแยก';
      applyLocal(cat, payload.roundId, payload.fileDate, 'บันทึกหมวดหมู่ไฟล์เรียบร้อยแล้ว (โหมดทดสอบ)', null);
    }, 150);
  }
}

// ============================================================================
// 3. พรีวิวไฟล์ Excel สด (SheetJS) + สแกนเดา วันที่ / แบบฟอร์ม / บช. อัตโนมัติ
// ============================================================================
function loadFilePreview(file) {
  const body = document.getElementById('sorterPreviewBody');
  const sheetBar = document.getElementById('previewSheetBar');
  if (sheetBar) sheetBar.classList.add('hidden');
  if (!body) return;

  body.className = 'h-[540px] sm:h-[620px] min-h-[440px] overflow-auto custom-scroll bg-slate-50/70 p-6 flex items-center justify-center';
  body.innerHTML = '<div class="text-center text-slate-500 space-y-2"><div class="text-3xl animate-pulse">⏳</div><p class="text-xs font-bold">กำลังโหลดตัวอย่างไฟล์...</p></div>';

  if (!IS_GAS) {
    setTimeout(() => {
      const demoRows = (file.recordId === 'DOC-261215-03')
        ? [
            ['แบบรายงานการครอบครองพื้นที่สื่อประชาสัมพันธ์ ประจำวันที่ 17 ธ.ค. 69'],
            ['หน่วย', 'Facebook', 'Instagram', 'TikTok', 'LINE official', 'อื่น ๆ', 'รวม'],
            ['ภ.จว.ชลบุรี', 45, 12, 20, 18, 5, 100],
            ['ภ.จว.ระยอง', 38, 10, 15, 14, 3, 80],
            ['รวมทั้ง ภ.2', 83, 22, 35, 32, 8, 180]
          ]
        : [
            ['ตัวอย่างตารางจากไฟล์: ' + file.fileName],
            ['ลำดับ', 'หน่วยงาน', 'จำนวน (เดิม)', 'จำนวน (ใหม่)', 'หมายเหตุ'],
            [1, file.bureauName || 'บช.น.', 120, 138, 'ข้อมูลตัวอย่าง (โหมดทดสอบ)']
          ];
      renderDemoPreviewTable(demoRows, file);
    }, 180);
    return;
  }

  if (!file.fileId) {
    body.innerHTML = '<div class="text-center text-slate-400 text-xs">ไม่พบรหัสไฟล์ใน Google Drive</div>';
    return;
  }

  google.script.run
    .withSuccessHandler(res => {
      if (STATE.selectedFileId !== file.recordId) return;
      if (!res || !res.success) {
        body.innerHTML = `<div class="text-center text-rose-600 text-xs space-y-2"><p>⚠️ ${escapeHtml(res && res.message ? res.message : 'ไม่สามารถโหลดตัวอย่างไฟล์ได้')}</p>${file.fileUrl ? `<a href="${escapeHtml(file.fileUrl)}" target="_blank" class="inline-block px-3 py-1.5 rounded-lg bg-navy-700 text-white font-bold">เปิดดูใน Google Drive</a>` : ''}</div>`;
        return;
      }

      if (res.previewType === 'EXCEL' && res.base64Data && typeof XLSX !== 'undefined') {
        try {
          const wb = XLSX.read(res.base64Data, { type: 'base64' });
          currentPreviewWorkbook = wb;
          renderExcelWorkbookPreview(wb, 0, file);
          return;
        } catch (ex) {
          console.error('XLSX parse error:', ex);
        }
      }

      const embed = res.embedUrl || file.embedUrl;
      if (embed) {
        body.className = 'h-[540px] sm:h-[620px] min-h-[440px] bg-slate-100';
        body.innerHTML = `<iframe src="${escapeHtml(embed)}" class="w-full h-full border-0" allow="autoplay"></iframe>`;
      } else {
        body.innerHTML = '<div class="text-center text-slate-400 text-xs">ไม่สามารถแสดงตัวอย่างในหน้านี้ได้ กรุณากด "📂 Drive" ด้านบน</div>';
      }
    })
    .withFailureHandler(err => {
      if (STATE.selectedFileId !== file.recordId) return;
      body.innerHTML = `<div class="text-center text-rose-600 text-xs">⚠️ โหลดตัวอย่างไม่สำเร็จ: ${escapeHtml(err.message)}</div>`;
    })
    .getInboxFilePreview(file.fileId);
}

function renderDemoPreviewTable(rows, file) {
  currentPreviewTopRows = rows.slice(0, 12);
  renderRowsIntoPreviewBody(rows, 'Sheet1');
  scanExcelRowsForDateHint(rows, file);
  scanExcelRowsForTopicHint(rows, file);
  scanExcelRowsForBureauHint(rows, ['Sheet1'], file);
}

function renderExcelWorkbookPreview(wb, sheetIdx, file) {
  const names = wb.SheetNames || [];
  if (!names.length) return;
  const safeIdx = Math.max(0, Math.min(sheetIdx, names.length - 1));
  const sheetName = names[safeIdx];
  const ws = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' });

  const sheetBar = document.getElementById('previewSheetBar');
  if (sheetBar) {
    sheetBar.classList.remove('hidden');
    setElHtml('previewSheetTabs', names.map((nm, i) => `
      <button type="button" onclick="switchPreviewExcelSheet(${i})"
        class="px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${i === safeIdx ? 'bg-navy-700 text-white shadow-xs' : 'bg-white hover:bg-slate-200 text-slate-700 border border-slate-300'}">
        ${escapeHtml(nm)}
      </button>
    `).join(''));
    setElText('previewSheetMeta', `แสดงสูงสุด 120 แถว (ทั้งหมด ${rows.length} แถว)`);
  }

  currentPreviewTopRows = rows.slice(0, 12);
  renderRowsIntoPreviewBody(rows, sheetName);

  const curFile = file || (STATE.files || []).find(f => f.recordId === STATE.selectedFileId);
  scanExcelRowsForDateHint(rows, curFile);
  scanExcelRowsForTopicHint(rows, curFile);
  scanExcelRowsForBureauHint(rows, names, curFile);
}

function switchPreviewExcelSheet(sheetIdx) {
  if (!currentPreviewWorkbook) return;
  const curFile = (STATE.files || []).find(f => f.recordId === STATE.selectedFileId);
  renderExcelWorkbookPreview(currentPreviewWorkbook, sheetIdx, curFile);
}

function renderRowsIntoPreviewBody(rows, sheetName) {
  const body = document.getElementById('sorterPreviewBody');
  if (!body) return;
  const limitRows = (rows || []).slice(0, 120);
  let maxCols = 1;
  limitRows.forEach(r => { if (Array.isArray(r) && r.length > maxCols) maxCols = r.length; });
  maxCols = Math.min(maxCols, 30);

  if (!limitRows.length) {
    body.className = 'h-[540px] sm:h-[620px] min-h-[440px] overflow-auto custom-scroll bg-slate-50/70 p-6 flex items-center justify-center';
    body.innerHTML = `<div class="text-xs text-slate-400">ชีต "${escapeHtml(sheetName)}" ไม่มีข้อมูล</div>`;
    return;
  }

  const colLetters = [];
  for (let c = 0; c < maxCols; c++) {
    colLetters.push(String.fromCharCode(65 + (c % 26)) + (c >= 26 ? '2' : ''));
  }

  const rowsHtml = limitRows.map((r, rIdx) => {
    let tds = `<td class="bg-slate-100 text-slate-400 text-center font-mono select-none">${rIdx + 1}</td>`;
    for (let c = 0; c < maxCols; c++) {
      const val = (Array.isArray(r) && r[c] != null) ? String(r[c]) : '';
      tds += `<td class="${rIdx < 3 ? 'font-semibold bg-blue-50/40' : 'bg-white'}">${escapeHtml(val)}</td>`;
    }
    return `<tr>${tds}</tr>`;
  }).join('');

  body.className = 'h-[540px] sm:h-[620px] min-h-[440px] overflow-auto custom-scroll bg-white p-0 block';
  body.innerHTML = `
    <table class="excel-grid w-full border-collapse">
      <thead>
        <tr>
          <th class="w-9 text-center">#</th>
          ${colLetters.map(l => `<th class="text-center">${l}</th>`).join('')}
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  `;
}

function scanExcelRowsForDateHint(rows, file) {
  const banner = document.getElementById('excelDateHintBanner');
  if (!banner) return;
  const textChunk = (rows || []).slice(0, 15).map(r => (Array.isArray(r) ? r.join(' ') : '')).join(' ');
  const found = extractDateFromTextJS(textChunk);
  if (!found || !found.iso) {
    banner.classList.add('hidden');
    detectedExcelDateISO = '';
    return;
  }
  detectedExcelDateISO = found.iso;
  const matchedRound = matchRoundByDateJS(found.iso);
  const curDate = getElVal('sorterFileDateInput', '');
  const curRound = getElVal('sorterRoundSelect', '');

  if (curDate === found.iso && (!matchedRound || curRound === matchedRound.roundId)) {
    banner.classList.add('hidden');
    return;
  }

  const roundMsg = matchedRound ? ` → ตรงกับ [${matchedRound.roundName}]` : ' (ยังไม่ตรงกับวงรอบที่มี)';
  setElText('excelDateHintText', `📅 พบวันที่ "${formatThaiShortDateJS(found.iso)}" ในเนื้อหา Excel${roundMsg}`);
  banner.classList.remove('hidden');
}

function applyDetectedExcelDate() {
  if (!detectedExcelDateISO) return;
  setElVal('sorterFileDateInput', detectedExcelDateISO);
  const matched = matchRoundByDateJS(detectedExcelDateISO);
  if (matched) setElVal('sorterRoundSelect', matched.roundId);
  const banner = document.getElementById('excelDateHintBanner');
  if (banner) banner.classList.add('hidden');
  toggleSorterControlsPanel(true);
  renderSorterCompactSummaryBar();
  showToast(`นำวันที่ ${formatThaiShortDateJS(detectedExcelDateISO)} มาใส่แล้ว กด "💾 บันทึกหมวดหมู่ไฟล์" เพื่อยืนยัน`, 'success');
}

function scanExcelRowsForTopicHint(rows, file) {
  const banner = document.getElementById('excelTopicHintBanner');
  if (!banner) return;

  const sheetNamesText = (currentPreviewWorkbook && Array.isArray(currentPreviewWorkbook.SheetNames))
    ? currentPreviewWorkbook.SheetNames.join(' ')
    : '';
  const rowsText = (rows || []).slice(0, 25)
    .map(r => (Array.isArray(r) ? r.join(' ') : ''))
    .join(' ');
  const fullText = normalizeThaiDigitsJS(sheetNamesText + ' ' + rowsText).toLowerCase();

  let bestKey = '';
  let bestScore = 0;
  let bestHits = [];

  const activeCustomTopics = (STATE.topics || []).filter(t => t.isCustom && t.status !== 'ARCHIVED');
  activeCustomTopics.forEach(ct => {
    const kws = Array.isArray(ct.keywords) && ct.keywords.length ? ct.keywords : [ct.label];
    let score = 0;
    const hits = [];
    kws.forEach(rawKw => {
      const kw = normalizeThaiDigitsJS(String(rawKw || '').trim());
      if (kw && fullText.includes(kw.toLowerCase())) {
        score += (kw.length >= 6 ? 4 : 2);
        hits.push(kw);
      }
    });
    if (score > bestScore) {
      bestScore = score;
      bestKey = ct.key;
      bestHits = hits;
    }
  });

  Object.keys(FORM_REFERENCE_CLUES).forEach(fKey => {
    const kws = FORM_REFERENCE_CLUES[fKey].keywords || [];
    let score = 0;
    const hits = [];
    kws.forEach(rawKw => {
      const kw = normalizeThaiDigitsJS(String(rawKw || '').trim());
      if (kw && fullText.includes(kw.toLowerCase())) {
        const weight = kw.startsWith('เอกสาร') ? 4 : (kw.length >= 8 ? 3 : (kw.length >= 5 ? 2 : 1));
        score += weight;
        hits.push(kw);
      }
    });
    if (score > bestScore) {
      bestScore = score;
      bestKey = fKey;
      bestHits = hits;
    }
  });

  const curTopic = getElVal('sorterTopicSelect', '');
  if (!bestKey || bestScore < 2 || bestKey === curTopic) {
    banner.classList.add('hidden');
    detectedExcelTopicKey = '';
    return;
  }

  detectedExcelTopicKey = bestKey;
  const tObj = getTopicObjByKey(bestKey);
  const labelStr = tObj ? tObj.label : bestKey;
  setElText('excelTopicHintText', `🔎 พบคำสำคัญ "${bestHits.slice(0, 3).join(', ')}" → น่าจะเป็น [${labelStr}]`);
  banner.classList.remove('hidden');
}

function applyDetectedExcelTopic() {
  if (!detectedExcelTopicKey) return;
  setElVal('sorterTopicSelect', detectedExcelTopicKey);
  renderSorterTopicHeaderPreview();
  const banner = document.getElementById('excelTopicHintBanner');
  if (banner) banner.classList.add('hidden');
  toggleSorterControlsPanel(true);
  showToast('เลือกเรื่องตามที่ระบบแนะนำแล้ว กด "💾 บันทึกหมวดหมู่ไฟล์" เพื่อยืนยัน', 'success');
}

function scanExcelRowsForBureauHint(rows, sheetNames, file) {
  const banner = document.getElementById('excelBureauHintBanner');
  if (!banner) return;

  const sheetText = (Array.isArray(sheetNames) ? sheetNames.join(' ') : '');
  const rowText = (rows || []).slice(0, 25).map(r => (Array.isArray(r) ? r.join(' ') : '')).join(' ');
  const fullText = normalizeThaiDigitsJS(sheetText + ' ' + rowText);
  const compact = fullText.replace(/\s+/g, '');

  const allUnits = getAllRecognizedUnitsJS();
  const scores = {};
  const evidence = {};
  allUnits.forEach(u => { scores[u] = 0; evidence[u] = []; });

  const addScore = (unitKey, pts, hitText) => {
    if (!Object.prototype.hasOwnProperty.call(scores, unitKey)) {
      scores[unitKey] = 0;
      evidence[unitKey] = [];
    }
    scores[unitKey] += pts;
    if (hitText && !evidence[unitKey].includes(hitText)) {
      evidence[unitKey].push(hitText);
    }
  };

  let matchedSpecificTraining = false;
  if (/(?:ศฝร\.?|ศูนย์ฝึกอบรม(?:ตำรวจ)?)(?:บช\.?น\.?|ตำรวจนครบาล|นครบาล)/i.test(compact)) {
    addScore('ศฝร.บช.น.', 12, 'ศฝร.บช.น.');
    matchedSpecificTraining = true;
  }
  const mSfAll = compact.matchAll(/(?:ศฝร\.?|ศูนย์ฝึกอบรม(?:ตำรวจภูธร)?)(?:ภ\.?|ภาค)?([1-9])(?!\d)/g);
  for (const m of mSfAll) {
    const sfKey = 'ศฝร.ภ.' + m[1];
    addScore(sfKey, 12, sfKey);
    matchedSpecificTraining = true;
  }

  if (/วพ\.?ตร\.?|วิทยาลัยการตำรวจ/i.test(compact)) addScore('วพ.ตร.', 10, 'วพ.ตร.');
  if (/รพ\.?ตร\.?|โรงพยาบาลตำรวจ|หน่วยแพทย์เคลื่อนที่/i.test(compact)) addScore('รพ.ตร.', 10, 'รพ.ตร.');
  if (/รร\.?นรต\.?|โรงเรียนนายร้อยตำรวจ/i.test(compact)) addScore('รร.นรต.', 10, 'รร.นรต.');
  if (/บช\.?ตชด\.?|บก\.?ตชด\.?|ตชด\.?|ตำรวจตระเวนชายแดน/i.test(compact)) addScore('บช.ตชด.', 10, 'บช.ตชด.');
  if (/บช\.?ศ\.?|กองบัญชาการศึกษา/i.test(compact) || (!matchedSpecificTraining && /ศฝร\.?/i.test(compact))) {
    addScore('บช.ศ.', 8, 'บช.ศ.');
  }

  if (/บช\.?น\.?|กองบัญชาการตำรวจนครบาล/i.test(compact)) {
    addScore('บช.น.', 5, 'บช.น.');
  }
  for (let i = 1; i <= 9; i++) {
    const key = 'ภ.' + i;
    const rx = new RegExp('(?:ภ\\.?|ภาค\\s*)' + i + '(?!\\d)', 'g');
    if (rx.test(fullText)) {
      addScore(key, 5, key);
    }
  }

  const hintsMap = STATE.bureauProvinceHints || DEFAULT_BUREAU_PROVINCE_HINTS;
  Object.keys(hintsMap).forEach(bName => {
    const list = hintsMap[bName] || [];
    list.forEach(kw => {
      if (kw && fullText.includes(kw)) {
        addScore(bName, 3, kw);
      }
    });
  });

  let bestBureau = '';
  let bestScore = 0;
  Object.keys(scores).forEach(b => {
    if (scores[b] > bestScore) {
      bestScore = scores[b];
      bestBureau = b;
    }
  });

  if (!bestBureau || bestScore < 3 || bestBureau === STATE.selectedBureauForSort) {
    banner.classList.add('hidden');
    detectedExcelBureauName = '';
    return;
  }

  detectedExcelBureauName = bestBureau;
  const hitSample = (evidence[bestBureau] || []).slice(0, 3).join(', ');
  setElText('excelBureauHintText', `🏛️ พบชื่อ "${hitSample}" ในเนื้อหาไฟล์ → น่าจะเป็น [${bestBureau}]`);
  banner.classList.remove('hidden');
}

function applyDetectedExcelBureau() {
  if (!detectedExcelBureauName) return;
  selectSorterBureau(detectedExcelBureauName);
  const banner = document.getElementById('excelBureauHintBanner');
  if (banner) banner.classList.add('hidden');
  toggleSorterControlsPanel(true);
  showToast(`เลือกหน่วยงาน "${detectedExcelBureauName}" แล้ว กด "💾 บันทึกหมวดหมู่ไฟล์" เพื่อยืนยัน`, 'success');
}

// ============================================================================
// 4. แถบเทียบหัวตารางมาตรฐาน (ซ่อนเป็นค่าเริ่มต้น เปิดดูเมื่อกดปุ่ม) & Modal 27 ฟอร์ม
// ============================================================================
function buildFormStandardPreviewHtml(formDef) {
  if (!formDef) return '';
  if (formDef.detailMode === 'FIXED_DOC10') {
    const acts = (formDef.fixedRows || []).map(r => `<span class="px-2 py-0.5 rounded bg-navy-800 text-white text-[10px]">${escapeHtml(r.no)}. ${escapeHtml(r.activity.slice(0, 36))}…</span>`).join(' ');
    return `<div class="flex flex-wrap gap-1">${acts}</div>`;
  }
  if (formDef.detailMode === 'FIXED_ROWS') {
    const cols = [{ label: 'ลำดับ' }, { label: 'โครงการ/กิจกรรม' }].concat(formDef.detailColumns || []);
    return buildMiniStandardHeaderTableHtml(cols);
  }
  if (formDef.detailMode === 'DUAL_TABLE') {
    return `
      <div class="space-y-1.5">
        <div class="text-[10px] font-bold text-navy-800">${escapeHtml(formDef.primaryTableTitle || 'ตารางที่ 1')}</div>
        ${buildMiniStandardHeaderTableHtml(formDef.detailColumns || [])}
        <div class="text-[10px] font-bold text-indigo-800">${escapeHtml(formDef.secondaryTableTitle || 'ตารางที่ 2')}</div>
        ${buildMiniStandardHeaderTableHtml(formDef.secondaryDetailColumns || [])}
      </div>
    `;
  }
  const cols = (Array.isArray(formDef.detailColumns) && formDef.detailColumns.length > 0)
    ? formDef.detailColumns
    : (formDef.columns || []);
  return buildMiniStandardHeaderTableHtml(cols);
}

function renderSorterTopicHeaderPreview() {
  renderSorterBureauButtons();
  renderSorterCompactSummaryBar();

  const box = document.getElementById('sorterTopicHeaderPreview');
  const sel = document.getElementById('sorterTopicSelect');
  const toggleBtn = document.getElementById('sorterHeaderPreviewToggleBtn');
  if (!box || !sel) return;

  const topicKey = sel.value;
  const topicObj = getTopicObjByKey(topicKey);
  const formDef = getFormSchemaByKey(topicKey);
  const hasPreviewContent = Boolean((topicObj && topicObj.isCustom) || (topicKey && formDef));

  if (toggleBtn) {
    toggleBtn.classList.toggle('hidden', !hasPreviewContent);
    toggleBtn.className = (!hasPreviewContent ? 'hidden ' : 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ') +
      (sorterHeaderPreviewOpen
        ? 'bg-indigo-600 text-white border-indigo-600'
        : 'bg-white hover:bg-indigo-50 text-indigo-700 border-indigo-200');
    toggleBtn.textContent = sorterHeaderPreviewOpen ? '✕ ซ่อนหัวตาราง' : '📋 เทียบหัวตาราง';
  }

  // ซ่อนเป็นค่าเริ่มต้นเพื่อคืนพื้นที่ดูตาราง Excel (เปิดเฉพาะตอนผู้ใช้กดปุ่ม "📋 เทียบหัวตาราง")
  if (!hasPreviewContent || !sorterHeaderPreviewOpen) {
    box.classList.add('hidden');
    box.innerHTML = '';
    return;
  }

  if (topicObj && topicObj.isCustom) {
    const kwText = (topicObj.keywordsText || (topicObj.keywords || []).join(', ')) || '-';
    box.classList.remove('hidden');
    box.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div class="space-y-0.5">
          <div class="font-bold text-indigo-950">
            ⭐ หัวข้อพิเศษ (งานจร): <span class="text-indigo-700">${escapeHtml(topicObj.label)}</span>
            ${topicObj.status === 'ARCHIVED' ? '<span class="ml-1 px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 text-[10px]">ปิดงานแล้ว</span>' : ''}
          </div>
          <div class="text-[11px] text-slate-600">
            📂 โฟลเดอร์ Drive: <b>${escapeHtml(topicObj.folderName || '-')}</b> &bull; คำสำคัญ: <b>${escapeHtml(kwText)}</b>
            ${topicObj.note ? ' &bull; ' + escapeHtml(topicObj.note) : ''}
          </div>
        </div>
        <button type="button" onclick="openCustomTopicModal()"
          class="px-2.5 py-1 rounded-lg bg-white hover:bg-indigo-100 text-indigo-800 border border-indigo-300 font-bold text-[11px] transition shrink-0">
          ⚙️ จัดการหัวข้อพิเศษ
        </button>
      </div>
    `;
    return;
  }

  box.classList.remove('hidden');
  box.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <span class="text-[11px] font-bold text-indigo-900">📋 หัวตารางมาตรฐานของ: ${escapeHtml(formDef.short)}</span>
      <div class="flex items-center gap-2">
        ${formDef.evidenceHint ? `<span class="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded">📎 ${escapeHtml(formDef.evidenceHint)}</span>` : ''}
        <button type="button" onclick="openFormReferenceModal()" class="text-[11px] font-bold text-indigo-700 hover:underline">เทียบครบ 27 แบบฟอร์ม →</button>
      </div>
    </div>
    <div class="overflow-x-auto custom-scroll">${buildFormStandardPreviewHtml(formDef)}</div>
  `;
}

function buildMiniStandardHeaderTableHtml(cols) {
  if (!Array.isArray(cols) || !cols.length) return '';
  const hasGroups = cols.some(c => c.group && String(c.group).trim() !== '');
  if (!hasGroups) {
    return `
      <table class="text-[10px] border-collapse bg-white">
        <tr class="bg-navy-800 text-white">
          ${cols.map(c => `<th class="px-2 py-1 border border-white/20 whitespace-nowrap">${escapeHtml(c.label)}</th>`).join('')}
        </tr>
      </table>
    `;
  }

  let r1 = '';
  let r2 = '';
  let i = 0;
  while (i < cols.length) {
    const grp = cols[i].group ? String(cols[i].group).trim() : '';
    if (grp) {
      let span = 1;
      while (i + span < cols.length && String(cols[i + span].group || '').trim() === grp) {
        span++;
      }
      r1 += `<th colspan="${span}" class="px-2 py-1 border border-white/20 text-center whitespace-nowrap bg-navy-800">${escapeHtml(grp)}</th>`;
      for (let k = 0; k < span; k++) {
        r2 += `<th class="px-2 py-1 border border-white/20 text-center whitespace-nowrap bg-navy-600">${escapeHtml(cols[i + k].label)}</th>`;
      }
      i += span;
    } else {
      r1 += `<th rowspan="2" class="px-2 py-1 border border-white/20 text-center whitespace-nowrap bg-navy-800">${escapeHtml(cols[i].label)}</th>`;
      i++;
    }
  }

  return `
    <table class="text-[10px] border-collapse bg-white text-white">
      <tr>${r1}</tr>
      <tr>${r2}</tr>
    </table>
  `;
}

function openFormReferenceModal() {
  const modal = document.getElementById('formReferenceModal');
  if (!modal) return;

  const curFile = (STATE.files || []).find(f => f.recordId === STATE.selectedFileId);
  const strip = document.getElementById('formRefCurrentFileStrip');
  if (strip) {
    if (curFile) {
      const sampleText = currentPreviewTopRows.slice(0, 4)
        .map(r => (Array.isArray(r) ? r.filter(x => String(x || '').trim() !== '').slice(0, 8).join(' | ') : ''))
        .filter(Boolean).join('<br/>');
      strip.innerHTML = `
        <div class="text-xs font-bold text-amber-900">📄 ไฟล์ที่กำลังเปิดอยู่: <span class="text-navy-900">${escapeHtml(curFile.fileName)}</span></div>
        <div class="text-[11px] text-slate-700 bg-white rounded-lg border border-amber-200 p-2 font-mono overflow-x-auto">
          ${sampleText || 'ไม่มีตัวอย่างหัวตาราง Excel (เปิดไฟล์ Excel ฝั่งซ้ายเพื่อแสดงหัวตารางเทียบ)'}
        </div>
      `;
    } else {
      strip.innerHTML = '<div class="text-xs text-amber-900">💡 เลือกไฟล์ในหน้าคัดแยกเพื่อเทียบหัวตารางจากไฟล์จริงกับแบบฟอร์มมาตรฐานครบทั้ง 27 เรื่องด้านล่าง</div>';
    }
  }

  const schemas = STATE.formSchemas || DEFAULT_FORM_SCHEMAS;
  const extraKeys = Object.keys(schemas).filter(k => !ORDERED_ALL_FORM_KEYS.includes(k));
  const keys = ORDERED_ALL_FORM_KEYS.concat(extraKeys);
  const curSelTopic = getElVal('sorterTopicSelect', '');

  const groupBadgeMap = {
    WEEKLY: '<span class="px-1.5 py-0.5 rounded bg-blue-100 text-navy-800 text-[10px] font-bold">งานประจำ</span>',
    PROJECT_SETUP: '<span class="px-1.5 py-0.5 rounded bg-teal-100 text-teal-900 text-[10px] font-bold">โครงการฯ ตั้งต้น</span>',
    PROJECT_REPORT: '<span class="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-900 text-[10px] font-bold">โครงการฯ รอบ 6/12 ด.</span>',
    OTHER: '<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">อื่นๆ</span>'
  };

  setElHtml('formReferenceList', keys.map(k => {
    const def = getFormSchemaByKey(k);
    if (!def) return '';
    const clue = FORM_REFERENCE_CLUES[k] || {};
    const isCur = (curSelTopic === k);
    return `
      <div class="bg-white rounded-xl border ${isCur ? 'border-emerald-500 ring-2 ring-emerald-200' : 'border-slate-200'} p-3.5 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div class="flex flex-wrap items-center gap-1.5">
              ${groupBadgeMap[def.group] || ''}
              <span class="text-xs sm:text-sm font-bold text-navy-900">${escapeHtml(def.title)}</span>
            </div>
            <p class="text-[11px] text-slate-500 mt-0.5">${escapeHtml(clue.hint || '')}</p>
          </div>
          ${curFile ? `
            <button type="button" onclick="selectTopicFromReferenceModal('${escapeJs(k)}')"
              class="px-3 py-1.5 rounded-lg text-xs font-bold transition shrink-0 ${isCur ? 'bg-emerald-600 text-white' : 'bg-navy-700 hover:bg-navy-800 text-white'}">
              ${isCur ? '✓ เลือกอยู่แล้ว' : 'เลือกเรื่องนี้ทันที'}
            </button>` : ''}
        </div>
        <div class="overflow-x-auto custom-scroll">${buildFormStandardPreviewHtml(def)}</div>
      </div>
    `;
  }).join(''));

  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeFormReferenceModal() {
  const modal = document.getElementById('formReferenceModal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

function selectTopicFromReferenceModal(topicKey) {
  setElVal('sorterTopicSelect', topicKey);
  renderSorterTopicHeaderPreview();
  toggleSorterControlsPanel(true);
  closeFormReferenceModal();
  showToast('เปลี่ยนเรื่องเป็นแบบฟอร์มที่เลือกแล้ว กด "💾 บันทึกหมวดหมู่ไฟล์" เพื่อยืนยัน', 'success');
}

// ============================================================================
// 5. Modal อัปโหลดไฟล์เองผ่านหน้าเว็บ (Drag & Drop + หลายไฟล์พร้อมกัน)
// ============================================================================
function populateUploadDefaultSelects() {
  const roundSel = document.getElementById('uploadDefaultRound');
  if (roundSel) {
    const prevR = roundSel.value;
    roundSel.innerHTML =
      `<option value="">-- จับคู่อัตโนมัติจากวันที่ในชื่อไฟล์ --</option>` +
      (STATE.rounds || []).map(r => `<option value="${escapeHtml(r.roundId)}">${escapeHtml(r.roundName)}</option>`).join('');
    if (prevR && Array.from(roundSel.options).some(o => o.value === prevR)) {
      roundSel.value = prevR;
    } else if (STATE.selectedRoundId && STATE.selectedRoundId !== 'ALL' && STATE.selectedRoundId !== 'PENDING') {
      roundSel.value = STATE.selectedRoundId;
    }
  }

  const bureauSel = document.getElementById('uploadDefaultBureau');
  if (bureauSel) {
    const prevB = bureauSel.value;
    const allUnits = getAllRecognizedUnitsJS();
    bureauSel.innerHTML =
      `<option value="">-- อัตโนมัติจากชื่อไฟล์ / ไม่ระบุ --</option>` +
      allUnits.map(b => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`).join('');
    if (prevB && Array.from(bureauSel.options).some(o => o.value === prevB)) bureauSel.value = prevB;
  }

  const topicSel = document.getElementById('uploadDefaultTopic');
  if (topicSel) {
    const prevT = topicSel.value;
    const activeTopics = getActiveSelectableTopics();
    topicSel.innerHTML =
      `<option value="">-- อัตโนมัติจากชื่อไฟล์ / รอคัดแยก --</option>` +
      activeTopics.map(t => `<option value="${escapeHtml(t.key)}">${escapeHtml(formatTopicOptionLabel(t))}</option>`).join('');
    if (prevT && Array.from(topicSel.options).some(o => o.value === prevT)) topicSel.value = prevT;
  }
}

function openUploadFileModal() {
  const modal = document.getElementById('uploadFileModal');
  if (!modal) return;
  populateUploadDefaultSelects();
  renderUploadQueue();
  const prog = document.getElementById('uploadProgressWrap');
  if (prog && !isUploadingManualFiles) prog.classList.add('hidden');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeUploadFileModal() {
  if (isUploadingManualFiles) {
    showToast('กำลังอัปโหลดไฟล์อยู่ กรุณารอสักครู่...', 'info');
    return;
  }
  const modal = document.getElementById('uploadFileModal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

function onUploadDragOver(evt) {
  evt.preventDefault();
  const dz = document.getElementById('uploadDropZone');
  if (dz) dz.classList.add('border-navy-700', 'bg-blue-50');
}

function onUploadDragLeave(evt) {
  evt.preventDefault();
  const dz = document.getElementById('uploadDropZone');
  if (dz) dz.classList.remove('border-navy-700', 'bg-blue-50');
}

function onUploadDrop(evt) {
  evt.preventDefault();
  const dz = document.getElementById('uploadDropZone');
  if (dz) dz.classList.remove('border-navy-700', 'bg-blue-50');
  if (evt.dataTransfer && evt.dataTransfer.files && evt.dataTransfer.files.length) {
    addFilesToUploadQueue(evt.dataTransfer.files);
  }
}

function onUploadFileInputChange(evt) {
  if (evt.target && evt.target.files && evt.target.files.length) {
    addFilesToUploadQueue(evt.target.files);
    evt.target.value = '';
  }
}

function detectBureauFromFileNameJS(fileName) {
  const s = normalizeThaiDigitsJS(String(fileName || '').trim());
  if (!s) return '';
  const compact = s.replace(/\s+/g, '');

  if (/(?:ศฝร\.?|ศูนย์ฝึกอบรม(?:ตำรวจ)?)(?:บช\.?น\.?|ตำรวจนครบาล|นครบาล)/i.test(compact)) {
    return 'ศฝร.บช.น.';
  }
  const mSf = compact.match(/(?:ศฝร\.?|ศูนย์ฝึกอบรม(?:ตำรวจภูธร)?)(?:ภ\.?|ภาค)?([1-9])(?!\d)/);
  if (mSf) {
    return 'ศฝร.ภ.' + mSf[1];
  }

  if (/วพ\.?ตร\.?|วิทยาลัยการตำรวจ/i.test(compact)) return 'วพ.ตร.';
  if (/รพ\.?ตร\.?|โรงพยาบาลตำรวจ|แพทย์เคลื่อนที่/i.test(compact)) return 'รพ.ตร.';
  if (/รร\.?นรต\.?|โรงเรียนนายร้อยตำรวจ/i.test(compact)) return 'รร.นรต.';
  if (/บช\.?ตชด\.?|บก\.?ตชด\.?|ตชด\.?|ตำรวจตระเวนชายแดน/i.test(compact)) return 'บช.ตชด.';
  if (/บช\.?ศ\.?|กองบัญชาการศึกษา|ศฝร\.?/i.test(compact)) return 'บช.ศ.';

  if (/บช\.?น\.?|กองบัญชาการตำรวจนครบาล|นครบาล|บก\.?น\.?\d/i.test(compact)) return 'บช.น.';
  for (let i = 1; i <= 9; i++) {
    const rx = new RegExp('(?:ภ\\.?|ภาค\\s*)' + i + '(?!\\d)');
    if (rx.test(s)) return 'ภ.' + i;
  }

  const hints = STATE.bureauProvinceHints || DEFAULT_BUREAU_PROVINCE_HINTS;
  for (const bName of Object.keys(hints)) {
    for (const kw of (hints[bName] || [])) {
      if (kw && s.includes(kw)) return bName;
    }
  }
  return '';
}

function detectTopicKeyFromFileNameJS(fileName) {
  const fname = normalizeThaiDigitsJS(String(fileName || '')).toLowerCase();
  if (!fname) return '';

  const activeCustomTopics = (STATE.topics || []).filter(t => t.isCustom && t.status !== 'ARCHIVED');
  for (let i = 0; i < activeCustomTopics.length; i++) {
    const ct = activeCustomTopics[i];
    const kws = Array.isArray(ct.keywords) && ct.keywords.length ? ct.keywords : [ct.label];
    for (let j = 0; j < kws.length; j++) {
      const kw = normalizeThaiDigitsJS(String(kws[j] || '').trim()).toLowerCase();
      if (kw && fname.includes(kw)) return ct.key;
    }
  }

  if (/เอกสาร\s*18[-_.\s]?5|(?<!\d)18[-_.]5(?!\d)|ตำบลตามแนวชายแดน|ธรรมนูญชุมชน|แนวชายแดน/.test(fname)) return 'DOC_18_5';
  if (/เอกสาร\s*13(?![\d.-])|ผลการตรวจสอบติดตาม|ออกตรวจติดตาม/.test(fname)) return 'DOC_13';

  if (/เอกสาร\s*12[._-]?3|(?<!\d)12\.3(?!\d)|อุดหนุนจากชุมชน|งบประมาณจากชุมชน|สนับสนุนจากชุมชน/.test(fname)) return 'DOC_12_3';
  if (/เอกสาร\s*12[._-]?2|(?<!\d)12\.2(?!\d)|องค์กรภาคเอกชน|ภาคเอกชน/.test(fname)) return 'DOC_12_2';
  if (/เอกสาร\s*12[._-]?1|(?<!\d)12\.1(?!\d)|อุดหนุนจาก\s*อปท|งบประมาณจาก\s*อปท|สนับสนุนจาก\s*อปท|ระเบียบ\s*ก\.?ต\.?ช/.test(fname)) return 'DOC_12_1';

  if (/เอกสาร\s*11[-_.\s]?2|(?<!\d)11[-_.]2(?!\d)|อาสาสมัครตำรวจบ้าน|ตำรวจบ้าน|อสตบ/.test(fname)) return 'DOC_11_2';
  if (/เอกสาร\s*11[-_.\s]?1|(?<!\d)11[-_.]1(?!\d)|ผลการปฏิบัติตำรวจเกษียณจิตอาสาและภาคี/.test(fname)) return 'DOC_11_1';
  if (/เอกสาร\s*10(?![\d.-])|community\s*x-?ray|d\.?a\.?r\.?e|cpted|บริษัทรักษาความปลอดภัย|ปรับเปลี่ยนกระบวนทัศน์/.test(fname)) return 'DOC_10';

  if (/เอกสาร\s*9[-_.\s]?3|(?<!\d)9[-_.]3(?!\d)|โครงการฝึกอบรมภาคี|ฝึกอบรมภาคี|ผู้ผ่านการฝึกอบรม/.test(fname)) return 'DOC_9_3';
  if (/เอกสาร\s*9[-_.\s]?2|(?<!\d)9[-_.]2(?!\d)|จำนวนภาคีเครือข่ายภาคประชาชน|crimes/.test(fname)) return 'DOC_9_2';
  if (/เอกสาร\s*9[-_.\s]?1|(?<!\d)9[-_.]1(?!\d)|ใบสมัคร\s*ภาคี/.test(fname)) return 'DOC_9_1';

  if (/เอกสาร\s*8(?![\d.-])|หน่วยแพทย์เคลื่อนที่|แพทย์เคลื่อนที่/.test(fname)) return 'DOC_8';
  if (/เอกสาร\s*7(?![\d.-])|แผนการตรวจเยี่ยม|ตรวจเยี่ยมชุมชน/.test(fname)) return 'DOC_7';

  if (/เอกสาร\s*6(?![\d.-])/.test(fname)) {
    return /4\s*ข้อ|4\s*ด้าน|\(2\)|เร่งด่วน|เด็กแว้น/.test(fname) ? 'FORM_3' : 'FORM_2';
  }

  if (/เอกสาร\s*5(?![\d.-])|บูรณาการร่วมกับภาคี|บูรณาการภาคี|ข้อมูลฝ่ายปกครอง|ข้อมูลผู้นำท้องถิ่น/.test(fname)) return 'DOC_5';

  if (/เอกสาร\s*4[-_.\s]?2|(?<!\d)4[-_.]2(?!\d)|ผู้ได้รับการคัดเลือกเป็นตำรวจเกษียณ|คำสั่งมอบหมายหน้าที่/.test(fname)) return 'DOC_4_2';
  if (/เอกสาร\s*4[-_.\s]?1|(?<!\d)4[-_.]1(?!\d)|ใบสมัคร\s*ตำรวจเกษียณ|ใบสมัคร.*เกษียณ/.test(fname)) return 'DOC_4_1';

  if (/เอกสาร\s*3(?![\d.-])/.test(fname)) return 'FORM_5';

  if (/เอกสาร\s*2(?![\d.-])|การกำหนดวิชา|กำหนดวิชา|ห้วงระยะเวลาการฝึกอบรม/.test(fname)) return 'DOC_2';

  if (/เอกสาร\s*1[-_.\s]?2(?![\d.-])|คณะทำงานขับเคลื่อน|จัดตั้งคณะทำงาน|ตำรวจชุมชนประจำสถานี|เลขาคณะทำงาน/.test(fname)) return 'FORM_WORKGROUP';
  if (/เอกสาร\s*1[-_.\s]?1(?![\d.-])|ตำรวจประจำตำบล|ประจำตำบล|แบ่งพื้นที่รับผิดชอบ|ระดับตำบล/.test(fname)) return 'FORM_TAMBON';

  if (/(?<!\d)1\.2(?!\d)|บัญชีรายชื่อ/.test(fname)) return 'FORM_1_2';
  if (/(?<!\d)1\.1(?!\d)|เกษียณ|จิตอาสา/.test(fname)) return 'FORM_1_1';
  if (/12\s*ข้อ|11\s*ด้าน|ฟอร์ม\s*2(?![\d.-])|(?:ความต้องการ|ปชช\.?|ประชาชน|ปัญหา).*\(1\)|\(1\).*(?:ความต้องการ|ปชช\.?|ประชาชน|ปัญหา)/.test(fname) || (fname.includes('ความต้องการ') && !/4\s*ข้อ|4\s*ด้าน|\(2\)|เร่งด่วน/.test(fname))) return 'FORM_2';
  if (/4\s*ข้อ|4\s*ด้าน|ฟอร์ม\s*3(?![\d.-])|เร่งด่วน|เด็กแว้น|(?:ความต้องการ|ปชช\.?|ประชาชน|ปัญหา).*\(2\)|\(2\).*(?:ความต้องการ|ปชช\.?|ประชาชน|ปัญหา)/.test(fname)) return 'FORM_3';
  if (/ฟอร์ม\s*7|เอกสารแนบ\s*2|สำรวจบุคคล|ขึ้นทะเบียน|(?<![\d.])7\.(?!\d)/.test(fname)) return 'FORM_7';
  if (/คลุ้มคลั่ง|จิตเวช|(?<![\d.])4\.(?!\d)/.test(fname)) return 'FORM_4';
  if (/ครอบครอง|พื้นที่สื่อ|สื่อประชาสัมพันธ์|tiktok|facebook|(?<![\d.])5\.(?!\d)/.test(fname)) return 'FORM_5';

  if (/คำสั่ง|mou|บันทึกข้อตกลง|แผนการปฏิบัติ/.test(fname)) return 'OTHER';
  return '';
}

function addFilesToUploadQueue(fileList) {
  const maxBytes = 15 * 1024 * 1024;
  const defRound = getElVal('uploadDefaultRound', '');
  const defBureau = getElVal('uploadDefaultBureau', '');
  const defTopic = getElVal('uploadDefaultTopic', '');

  let skippedBig = 0;
  Array.from(fileList).forEach(file => {
    if (file.size > maxBytes) {
      skippedBig++;
      return;
    }
    const detTopic = detectTopicKeyFromFileNameJS(file.name) || defTopic;
    const detBureau = detectBureauFromFileNameJS(file.name) || defBureau || (detTopic === 'DOC_8' ? 'รพ.ตร.' : '');
    const detDateObj = extractDateFromTextJS(file.name);
    const detDate = detDateObj ? detDateObj.iso : '';
    const matchedR = detDate ? matchRoundByDateJS(detDate) : null;
    const detRound = matchedR ? matchedR.roundId : defRound;

    uploadQueue.push({
      id: 'UQ-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      file: file,
      fileName: file.name,
      sizeKB: (file.size / 1024).toFixed(1),
      bureauName: detBureau,
      topicKey: detTopic,
      fileDate: detDate,
      roundId: detRound,
      state: 'PENDING',
      message: ''
    });
  });

  if (skippedBig > 0) {
    showToast(`ข้าม ${skippedBig} ไฟล์ เนื่องจากมีขนาดเกิน 15 MB`, 'error');
  }
  renderUploadQueue();
}

function applyUploadDefaultsToAll() {
  const defRound = getElVal('uploadDefaultRound', '');
  const defBureau = getElVal('uploadDefaultBureau', '');
  const defTopic = getElVal('uploadDefaultTopic', '');
  uploadQueue.forEach(item => {
    if (item.state === 'DONE') return;
    if (defRound) item.roundId = defRound;
    if (defBureau) item.bureauName = defBureau;
    if (defTopic) item.topicKey = defTopic;
  });
  renderUploadQueue();
  showToast('นำค่าเริ่มต้นหมวดหมู่ไปใช้กับทุกไฟล์ในคิวแล้ว', 'info');
}

function updateUploadQueueItem(idx, field, val) {
  if (!uploadQueue[idx]) return;
  uploadQueue[idx][field] = val;
  if (field === 'fileDate' && val) {
    const mr = matchRoundByDateJS(val);
    if (mr) {
      uploadQueue[idx].roundId = mr.roundId;
      renderUploadQueue();
    }
  }
}

function removeUploadQueueItem(idx) {
  if (isUploadingManualFiles) return;
  uploadQueue.splice(idx, 1);
  renderUploadQueue();
}

function clearUploadQueue() {
  if (isUploadingManualFiles) return;
  uploadQueue = [];
  renderUploadQueue();
}

function renderUploadQueue() {
  const listEl = document.getElementById('uploadQueueList');
  const pendingCount = uploadQueue.filter(x => x.state !== 'DONE').length;
  setElText('uploadQueueCount', `รายการไฟล์รออัปโหลด (${uploadQueue.length} ไฟล์)`);

  const startBtn = document.getElementById('uploadStartBtn');
  if (startBtn) {
    startBtn.disabled = isUploadingManualFiles || pendingCount === 0;
    startBtn.textContent = isUploadingManualFiles
      ? '⏳ กำลังอัปโหลด...'
      : `📤 เริ่มอัปโหลดไฟล์ (${pendingCount})`;
  }

  if (!listEl) return;
  if (!uploadQueue.length) {
    listEl.innerHTML = '<div class="p-6 text-center text-xs text-slate-400">ยังไม่ได้เลือกไฟล์ กรุณาคลิกเลือกไฟล์หรือลากมาวางด้านบน</div>';
    return;
  }

  const roundOptsBase = `<option value="">-- รอระบุรอบ --</option>` +
    (STATE.rounds || []).map(r => `<option value="${escapeHtml(r.roundId)}">${escapeHtml(r.roundName)}</option>`).join('');
  const allUnits = getAllRecognizedUnitsJS();
  const bureauOptsBase = `<option value="">-- บช./หน่วย --</option>` +
    allUnits.map(b => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`).join('');
  const activeTopics = getActiveSelectableTopics();
  const topicOptsBase = `<option value="">-- เลือกเรื่อง --</option>` +
    activeTopics.map(t => `<option value="${escapeHtml(t.key)}">${escapeHtml((t.isCustom ? '⭐ ' : '') + (t.short || t.label))}</option>`).join('');

  const selectWithVal = (optsHtml, curVal) => {
    if (!curVal) return optsHtml;
    return optsHtml.replace(`value="${escapeHtml(curVal)}"`, `value="${escapeHtml(curVal)}" selected`);
  };

  listEl.innerHTML = uploadQueue.map((item, idx) => {
    const badge = item.state === 'DONE'
      ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">✅ สำเร็จ</span>'
      : (item.state === 'UPLOADING'
        ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-navy-800 animate-pulse">⏳ กำลังส่ง...</span>'
        : (item.state === 'ERROR'
          ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">⚠️ ผิดพลาด</span>'
          : '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">รอส่ง</span>'));
    const disAttr = (item.state === 'DONE' || isUploadingManualFiles) ? 'disabled' : '';

    return `
      <div class="p-3 space-y-2 text-xs ${item.state === 'DONE' ? 'bg-emerald-50/40' : (item.state === 'ERROR' ? 'bg-rose-50/40' : 'bg-white')}">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <div class="flex items-center gap-1.5 flex-wrap">
              ${badge}
              <span class="font-bold text-slate-900 break-all">${escapeHtml(item.fileName)}</span>
              <span class="text-[10px] text-slate-400">(${item.sizeKB} KB)</span>
            </div>
            ${item.message ? `<p class="text-[11px] mt-1 ${item.state === 'ERROR' ? 'text-rose-600 font-semibold' : 'text-emerald-700'}">${escapeHtml(item.message)}</p>` : ''}
          </div>
          ${!isUploadingManualFiles
            ? `<button type="button" onclick="removeUploadQueueItem(${idx})" class="text-rose-500 hover:text-rose-700 font-bold text-base leading-none px-1">&times;</button>`
            : ''}
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          <select ${disAttr} onchange="updateUploadQueueItem(${idx},'roundId',this.value)"
            class="px-2 py-1 rounded-lg border border-slate-300 text-[11px] font-bold bg-white outline-none">
            ${selectWithVal(roundOptsBase, item.roundId)}
          </select>
          <select ${disAttr} onchange="updateUploadQueueItem(${idx},'bureauName',this.value)"
            class="px-2 py-1 rounded-lg border border-slate-300 text-[11px] font-bold bg-white outline-none">
            ${selectWithVal(bureauOptsBase, item.bureauName)}
          </select>
          <select ${disAttr} onchange="updateUploadQueueItem(${idx},'topicKey',this.value)"
            class="px-2 py-1 rounded-lg border border-slate-300 text-[11px] font-bold bg-white outline-none">
            ${selectWithVal(topicOptsBase, item.topicKey)}
          </select>
          <input type="date" ${disAttr} value="${escapeHtml(item.fileDate || '')}"
            onchange="updateUploadQueueItem(${idx},'fileDate',this.value)"
            class="px-2 py-1 rounded-lg border border-slate-300 text-[11px] font-bold bg-white outline-none" />
        </div>
      </div>
    `;
  }).join('');
}

function readFileAsBase64Promise(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์จากเครื่องได้'));
    reader.readAsDataURL(file);
  });
}

function uploadSingleItemToServer(payload) {
  return new Promise((resolve) => {
    if (IS_GAS) {
      google.script.run
        .withSuccessHandler(res => resolve(res || { success: false, message: 'ไม่ได้รับคำตอบจากเซิร์ฟเวอร์' }))
        .withFailureHandler(err => resolve({ success: false, message: err && err.message ? err.message : 'เกิดข้อผิดพลาด' }))
        .uploadManualFile(payload);
    } else {
      setTimeout(() => {
        const topicObj = getTopicObjByKey(payload.topicKey);
        const folderName = topicObj ? topicObj.folderName : '99_รอคัดแยก';
        const nowStr = new Date().toLocaleDateString('th-TH') + ' ' + new Date().toTimeString().slice(0, 8);
        const extM = payload.fileName.match(/\.([a-zA-Z0-9]+)$/);
        resolve({
          success: true,
          file: {
            recordId: 'DOC-' + String(Date.now()).slice(-8) + '-M',
            timestamp: nowStr,
            groupName: 'อัปโหลดผ่านหน้าเว็บ',
            senderName: payload.senderName || 'อัปโหลดโดยเจ้าหน้าที่',
            fileName: payload.fileName,
            category: folderName,
            fileType: extM ? extM[1].toUpperCase() : 'FILE',
            fileSizeKB: payload.sizeKB || '10.0',
            fileUrl: 'https://drive.google.com',
            fileId: 'DEMO-UP-' + Date.now(),
            embedUrl: '',
            status: payload.status || 'ตรวจรับแล้ว',
            bureauName: payload.bureauName || '',
            topicKey: payload.topicKey || '',
            roundId: payload.roundId || '',
            fileDate: payload.fileDate || '',
            note: payload.note || ''
          },
          message: `อัปโหลด "${payload.fileName}" สำเร็จ (โหมดทดสอบ)`
        });
      }, 250);
    }
  });
}

async function startManualFilesUpload() {
  const targets = uploadQueue.filter(x => x.state !== 'DONE');
  if (!targets.length || isUploadingManualFiles) return;

  isUploadingManualFiles = true;
  const statusVal = getElVal('uploadDefaultStatus', 'ตรวจรับแล้ว');
  const senderVal = getElVal('uploadDefaultSender', '').trim() || 'อัปโหลดโดยเจ้าหน้าที่';
  const noteVal = getElVal('uploadDefaultNote', '').trim();

  const progWrap = document.getElementById('uploadProgressWrap');
  const progBar = document.getElementById('uploadProgressBar');
  if (progWrap) progWrap.classList.remove('hidden');

  let okCount = 0;
  let failCount = 0;

  for (let i = 0; i < targets.length; i++) {
    const item = targets[i];
    item.state = 'UPLOADING';
    item.message = 'กำลังอ่านและส่งไฟล์เข้า Google Drive...';
    renderUploadQueue();

    const pctStart = Math.round((i / targets.length) * 100);
    setElText('uploadProgressText', `กำลังอัปโหลดไฟล์ ${i + 1}/${targets.length}: ${item.fileName}`);
    setElText('uploadProgressPct', `${pctStart}%`);
    if (progBar) progBar.style.width = `${pctStart}%`;

    try {
      const base64Data = await readFileAsBase64Promise(item.file);
      const res = await uploadSingleItemToServer({
        fileName: item.fileName,
        mimeType: item.file.type || '',
        base64Data: base64Data,
        sizeKB: item.sizeKB,
        bureauName: item.bureauName,
        topicKey: item.topicKey,
        roundId: item.roundId,
        fileDate: item.fileDate,
        status: statusVal,
        senderName: senderVal,
        note: noteVal
      });

      if (res && res.success) {
        item.state = 'DONE';
        item.message = res.message || 'อัปโหลดสำเร็จ';
        okCount++;
        if (res.file) {
          STATE.files.unshift(res.file);
        }
        if (Array.isArray(res.rounds)) {
          STATE.rounds = res.rounds;
        }
      } else {
        item.state = 'ERROR';
        item.message = (res && res.message) ? res.message : 'อัปโหลดไม่สำเร็จ';
        failCount++;
      }
    } catch (err) {
      item.state = 'ERROR';
      item.message = err && err.message ? err.message : 'เกิดข้อผิดพลาดในการอ่านไฟล์';
      failCount++;
    }

    const pctDone = Math.round(((i + 1) / targets.length) * 100);
    setElText('uploadProgressPct', `${pctDone}%`);
    if (progBar) progBar.style.width = `${pctDone}%`;
    renderUploadQueue();
  }

  isUploadingManualFiles = false;
  setElText('uploadProgressText', `เสร็จสิ้น: สำเร็จ ${okCount} ไฟล์${failCount > 0 ? `, ไม่สำเร็จ ${failCount} ไฟล์` : ''}`);
  renderUploadQueue();
  if (typeof refreshAllViews === 'function') refreshAllViews();

  if (okCount > 0 && failCount === 0) {
    showToast(`อัปโหลดไฟล์สำเร็จครบทั้ง ${okCount} ไฟล์แล้ว!`, 'success');
  } else if (okCount > 0 && failCount > 0) {
    showToast(`อัปโหลดสำเร็จ ${okCount} ไฟล์ และไม่สำเร็จ ${failCount} ไฟล์`, 'info');
  } else if (failCount > 0) {
    showToast(`อัปโหลดไม่สำเร็จ ${failCount} ไฟล์ กรุณาตรวจสอบข้อความแจ้งเตือนในคิว`, 'error');
  }
}
