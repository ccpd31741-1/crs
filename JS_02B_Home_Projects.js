/**
   * ==========================================================================
   * ระบบรวบรวมไฟล์และติดตามการรายงาน ชมส. ปีงบประมาณ พ.ศ. 2570
   * ไฟล์ฝั่งหน้าเว็บที่ 3: JS_02B_Home_Projects.js
   * เรียกใช้ต่อจาก JS_02_Tracker.js
   * หน้าที่:
   *   1. หน้า 1 (HOME - Command & Control Center 5 โซน):
   *      - โซน 1: แถบควบคุมหลัก, เกจ % งานประจำ/โครงการฯ, ปุ่มสรุปสถานการณ์วันนี้ส่ง LINE
   *      - โซน 2: ศูนย์ปฏิทิน & ไทม์ไลน์กำหนดส่ง 27 แบบฟอร์ม (4 มุมมอง: ไทม์ไลน์ / ปฏิทิน / การ์ด / ตาราง)
   *      - โซน 3: ศูนย์ปฏิบัติการวันนี้ 3 แท็บ (ด่วน / ใกล้ถึงกำหนด / ไฟล์เข้าใหม่ LINE) + ปักหมุด ⭐
   *      - โซน 4: เรดาร์ความพร้อม 10 บช. + หน่วยพิเศษ/ศฝร. (คลิกเปิดแผงเจาะรายหน่วยได้ทันที)
   *      - โซน 5: สถิติคลังไฟล์ LINE Bot (จำนวน/ขนาด/ประเภท/แต่ละถังโฟลเดอร์ Google Drive)
   *   2. หน้า 3 (PROJECTS): ตาราง Matrix ติดตามเอกสารโครงการ ชมส. 2570 (19 ฟอร์ม)
   *      - ช่องที่มีไฟล์แนบ -> คลิกเปิดหน้า 📂 คัดแยกไฟล์ พร้อมกรองเฉพาะหน่วย+เอกสาร และเปิดพรีวิวไฟล์แรกทันที
   *      - ช่องที่ยังไม่มีไฟล์ -> คลิกเปิดหน้า 📊 สรุปตัวเลข & กราฟ ของเอกสารและหน่วยนั้นทันที
   *   3. Modal 8: แก้ไขวันกำหนดส่งรายแบบฟอร์ม (saveFormSchedule)
   *   4. Modal 9: แผงเจาะลึกรายกองบัญชาการ/หน่วย (Bureau Inspector + ทวงงานเฉพาะหน่วย)
   *   5. Modal 10: ปรับกำหนดส่งยกชุด (Batch Schedule Control)
   *   6. Modal 11: ค้นหาด่วน Command Palette (Ctrl + K)
   *   7. Modal 12: ยืนยันลบไฟล์แบบปลอดภัย (ลบจาก Inbox + ย้ายลงถังขยะ Drive)
   * ==========================================================================
   */

  // สถานะ UI เฉพาะของหน้าศูนย์บัญชาการ (HOME)
  let homeOpsActiveTab = 'URGENT'; // 'URGENT' | 'SOON' | 'INBOX'
  let homeCalendarViewMode = 'CALENDAR'; // 'CALENDAR' | 'TIMELINE' | 'CARDS' | 'TABLE'
  let homeTimelineFilter = 'ALL'; // 'ALL' | 'URGENT' | 'SOON' | 'UPCOMING' | 'DONE'
  let homeTimelineDoneCollapsed = true;
  let homeCalViewYear = null;
  let homeCalViewMonth = null; // 1 - 12
  let homeCalSelectedDateISO = '';
  const homeCalendarCollapsed = { WEEKLY: false, PROJECT_SETUP: false, PROJECT_REPORT: false, OTHER: true };
  let activeInspectorUnitName = '';
  let cmdPaletteItemsCache = [];

  // ==========================================================================
  // 1. หน้า 1 (HOME): ศูนย์บัญชาการหลัก 5 โซน (Command & Control Center)
  // ==========================================================================
  function renderHomeView() {
    if (!document.getElementById('view-HOME')) return;

    const todayISO = getTodayISOJS();
    setElText('homeTodayBadge', `📅 วันนี้: ${formatThaiShortDateJS(todayISO)}`);

    // ประเมินสถานะกำหนดส่งครบทั้ง 27 แบบฟอร์ม
    const evalList = ORDERED_ALL_FORM_KEYS
      .map(fk => evaluateFormScheduleStatus(fk))
      .filter(ev => ev && ev.schema);

    const urgentItems = evalList.filter(ev => ev.level === 'OVERDUE' || ev.level === 'URGENT');
    const soonItems = evalList.filter(ev => ev.level === 'SOON');
    const doneItems = evalList.filter(ev => ev.level === 'DONE');
    const pendingFilesCount = (STATE.files || []).filter(f =>
      typeof isInboxFilePendingSort === 'function' ? isInboxFilePendingSort(f) : (!f.bureauName || !f.topicKey)
    ).length;

    // 1) เกจความคืบหน้าภาพรวม 2 แท่ง (งานประจำ 7 ฟอร์ม vs โครงการ 2570 19 ฟอร์ม)
    const weeklyEvals = evalList.filter(ev => ev.group === 'WEEKLY');
    const weeklyDoneSlots = weeklyEvals.reduce((s, e) => s + e.stats.doneCount, 0);
    const weeklyTotalSlots = weeklyEvals.reduce((s, e) => s + e.stats.totalTarget, 0);
    const weeklyPct = weeklyTotalSlots > 0 ? Math.round((weeklyDoneSlots / weeklyTotalSlots) * 100) : 0;
    const weeklyFullForms = weeklyEvals.filter(e => e.stats.isComplete).length;

    setElText('homeWeeklyPctText', `${weeklyPct}%`);
    const wBar = document.getElementById('homeWeeklyPctBar');
    if (wBar) wBar.style.width = `${weeklyPct}%`;
    setElText('homeWeeklySubText', `ครบ 10 บช. แล้ว ${weeklyFullForms}/${weeklyEvals.length} เรื่อง (${weeklyDoneSlots}/${weeklyTotalSlots} ช่อง)`);

    const projEvals = evalList.filter(ev => ev.group === 'PROJECT_SETUP' || ev.group === 'PROJECT_REPORT');
    const projDoneSlots = projEvals.reduce((s, e) => s + e.stats.doneCount, 0);
    const projTotalSlots = projEvals.reduce((s, e) => s + e.stats.totalTarget, 0);
    const projPct = projTotalSlots > 0 ? Math.round((projDoneSlots / projTotalSlots) * 100) : 0;
    const projFullForms = projEvals.filter(e => e.stats.isComplete).length;

    setElText('homeProjectPctText', `${projPct}%`);
    const pBar = document.getElementById('homeProjectPctBar');
    if (pBar) pBar.style.width = `${projPct}%`;
    setElText('homeProjectSubText', `ครบทุกหน่วยแล้ว ${projFullForms}/${projEvals.length} เรื่อง (${projDoneSlots}/${projTotalSlots} ช่อง)`);

    // 2) ตัวเลข KPI ด่วน 4 ช่อง
    setElText('homeKpiUrgent', urgentItems.length.toLocaleString());
    setElText('homeKpiSoon', soonItems.length.toLocaleString());
    setElText('homeKpiDone', `${doneItems.length} / ${evalList.length}`);
    setElText('homeKpiPendingFiles', pendingFilesCount.toLocaleString());

    // เลือกแท็บศูนย์ปฏิบัติการอัตโนมัติครั้งแรกหากแท็บด่วนว่างแต่มีรายการใกล้ครบหรือไฟล์เข้าใหม่
    if (homeOpsActiveTab === 'URGENT' && urgentItems.length === 0 && soonItems.length > 0 && !STATE._homeOpsUserPicked) {
      homeOpsActiveTab = 'SOON';
    } else if (homeOpsActiveTab === 'URGENT' && urgentItems.length === 0 && soonItems.length === 0 && (STATE.files || []).length > 0 && !STATE._homeOpsUserPicked) {
      homeOpsActiveTab = 'INBOX';
    }

    renderHomeOpsCenter(evalList);
    renderHomePinnedCards(evalList);
    renderHomeBureauRadar();
    renderHomeFileVault();
    renderHomeCalendarTable(evalList);
  }

  // --------------------------------------------------------------------------
  // ตัวช่วยแปลงขนาดไฟล์ KB -> KB / MB / GB (ใช้ร่วมกันทั้งหน้า 1, หน้า 4, Ctrl+K และ Modal ลบไฟล์)
  // --------------------------------------------------------------------------
  function formatFileSizeKB(kbVal) {
    const kb = Math.max(0, Number(kbVal || 0) || 0);
    if (kb >= 1024 * 1024) return (kb / (1024 * 1024)).toFixed(2) + ' GB';
    if (kb >= 1024) return (kb / 1024).toFixed(2) + ' MB';
    return kb.toFixed(1) + ' KB';
  }

  // --------------------------------------------------------------------------
  // โซน 3 ซ้าย: ศูนย์ปฏิบัติการวันนี้ (3 แท็บ: ด่วน / ใกล้ถึงกำหนด / ไฟล์เข้าใหม่ LINE)
  // --------------------------------------------------------------------------
  function setHomeOpsTab(tabName, scrollOpt) {
    homeOpsActiveTab = tabName || 'URGENT';
    STATE._homeOpsUserPicked = true;
    const evalList = ORDERED_ALL_FORM_KEYS.map(fk => evaluateFormScheduleStatus(fk)).filter(ev => ev && ev.schema);
    renderHomeOpsCenter(evalList);
    if (scrollOpt) {
      const sec = document.getElementById('homeOpsSection');
      if (sec && sec.scrollIntoView) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function renderHomeOpsCenter(evalList) {
    const box = document.getElementById('homeOpsListContainer');
    if (!box) return;

    const list = Array.isArray(evalList)
      ? evalList
      : ORDERED_ALL_FORM_KEYS.map(fk => evaluateFormScheduleStatus(fk)).filter(ev => ev && ev.schema);

    const urgentItems = list
      .filter(ev => ev.level === 'OVERDUE' || ev.level === 'URGENT')
      .sort((a, b) => (a.daysLeft != null ? a.daysLeft : 999) - (b.daysLeft != null ? b.daysLeft : 999));

    const soonItems = list
      .filter(ev => ev.level === 'SOON')
      .sort((a, b) => (a.daysLeft != null ? a.daysLeft : 999) - (b.daysLeft != null ? b.daysLeft : 999));

    const recentFiles = (STATE.files || [])
      .filter(f => f.status !== 'ไม่เกี่ยวข้อง')
      .slice()
      .sort((a, b) => {
        const aPend = (typeof isInboxFilePendingSort === 'function' && isInboxFilePendingSort(a)) ? 0 : 1;
        const bPend = (typeof isInboxFilePendingSort === 'function' && isInboxFilePendingSort(b)) ? 0 : 1;
        return aPend - bPend;
      });

    setElText('homeTabUrgentCount', urgentItems.length);
    setElText('homeTabSoonCount', soonItems.length);
    setElText('homeTabInboxCount', recentFiles.length);

    // อัปเดตสีปุ่ม 3 แท็บ
    document.querySelectorAll('.home-ops-tab').forEach(btn => {
      const t = btn.dataset.hoptab;
      const isAct = (t === homeOpsActiveTab);
      if (isAct) {
        const txtCls = t === 'URGENT' ? 'text-rose-700' : (t === 'SOON' ? 'text-amber-800' : 'text-navy-900');
        btn.className = `home-ops-tab px-2.5 py-1 rounded-lg text-xs font-bold transition bg-white ${txtCls} shadow-2xs`;
      } else {
        btn.className = 'home-ops-tab px-2.5 py-1 rounded-lg text-xs font-bold transition text-slate-600 hover:bg-white/60';
      }
    });

    const renderScheduleItems = (items, emptyIcon, emptyTitle, emptySub) => {
      if (!items.length) {
        return `
          <div class="p-6 text-center bg-white rounded-xl border border-slate-200 space-y-1">
            <div class="text-2xl">${emptyIcon}</div>
            <p class="text-xs font-bold text-slate-700">${escapeHtml(emptyTitle)}</p>
            <p class="text-[11px] text-slate-400">${escapeHtml(emptySub)}</p>
          </div>`;
      }
      return items.map(ev => {
        const pendingPreview = ev.stats.pendingUnits.slice(0, 5).join(', ') +
          (ev.stats.pendingUnits.length > 5 ? ` และอีก ${ev.stats.pendingUnits.length - 5} หน่วย` : '');
        const borderCls = (ev.level === 'OVERDUE' || ev.level === 'URGENT') ? 'border-rose-200' : 'border-amber-200';
        return `
          <div class="bg-white rounded-xl border ${borderCls} p-3 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div class="min-w-0 flex-1 space-y-1">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${ev.badgeCls}">${escapeHtml(ev.statusLabel)}</span>
                <span class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700">กำหนด ${escapeHtml(ev.dueDateThai)}</span>
                <span class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 text-navy-800">${ev.stats.doneCount}/${ev.stats.totalTarget} หน่วย</span>
              </div>
              <p class="text-xs sm:text-sm font-extrabold text-navy-900 truncate">${escapeHtml(ev.schema.short)}</p>
              ${ev.stats.pendingUnits.length > 0
                ? `<p class="text-[11px] text-rose-700 truncate">⏳ ค้างส่ง: ${escapeHtml(pendingPreview)}</p>`
                : ''}
            </div>
            <div class="flex items-center gap-1 shrink-0 no-print">
              <button type="button" onclick="openScheduleEditModal('${escapeJs(ev.formKey)}')"
                title="ปรับวันกำหนดส่ง" class="px-2 py-1.5 rounded-lg text-[11px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 transition">✏️</button>
              <button type="button" onclick="copyQuickLineReminder('${escapeJs(ev.formKey)}','${escapeJs(ev.activePeriodKey)}')"
                title="ทวงงานส่ง LINE" class="px-2 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition">📋 ทวง</button>
              <button type="button" onclick="jumpToSummaryForm('${escapeJs(ev.formKey)}','','${escapeJs(ev.activePeriodKey)}')"
                class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-navy-700 hover:bg-navy-800 text-white transition">กรอก &rarr;</button>
            </div>
          </div>`;
      }).join('');
    };

    if (homeOpsActiveTab === 'URGENT') {
      box.innerHTML = renderScheduleItems(urgentItems, '🎉', 'ไม่มีรายการเลยกำหนดหรือด่วนในขณะนี้', 'ทุกแบบฟอร์มที่ครบกำหนดส่งเรียบร้อยดี');
      return;
    }

    if (homeOpsActiveTab === 'SOON') {
      box.innerHTML = renderScheduleItems(soonItems, '📅', 'ยังไม่มีรายการใกล้ถึงกำหนดในช่วงนี้', 'สามารถดูแผนส่งล่วงหน้าได้จากไทม์ไลน์หรือปฏิทินด้านบน');
      return;
    }

    // แท็บ INBOX: ไฟล์เข้าใหม่จาก LINE / อัปโหลดล่าสุด (แสดงสูงสุด 15 รายการ)
    if (!recentFiles.length) {
      box.innerHTML = `
        <div class="p-6 text-center bg-white rounded-xl border border-slate-200 space-y-1">
          <div class="text-2xl">📥</div>
          <p class="text-xs font-bold text-slate-700">ยังไม่มีไฟล์รับเข้าในระบบ</p>
          <p class="text-[11px] text-slate-400">ส่งไฟล์เข้ากลุ่ม LINE หรือกดปุ่ม 📤 อัปโหลดไฟล์ ด้านบนได้เลย</p>
        </div>`;
      return;
    }

    box.innerHTML = recentFiles.slice(0, 15).map(f => {
      const pending = (typeof isInboxFilePendingSort === 'function') && isInboxFilePendingSort(f);
      const tObj = getTopicObjByKey(f.topicKey);
      return `
        <div onclick="openSingleFilePreview('${escapeJs(f.recordId)}')"
          class="cursor-pointer bg-white hover:bg-blue-50/50 rounded-xl border ${pending ? 'border-amber-300 bg-amber-50/20' : 'border-slate-200'} p-2.5 transition flex items-center justify-between gap-2.5">
          <div class="min-w-0 flex-1 space-y-1">
            <div class="flex flex-wrap items-center gap-1">
              ${pending
                ? '<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-extrabold">⏳ รอคัดแยก</span>'
                : '<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">✓ คัดแยกแล้ว</span>'}
              ${f.bureauName ? `<span class="px-1.5 py-0.5 rounded bg-navy-700 text-white text-[10px] font-bold">${escapeHtml(f.bureauName)}</span>` : ''}
              ${tObj ? `<span class="px-1.5 py-0.5 rounded bg-blue-100 text-navy-800 text-[10px] font-bold">${escapeHtml(tObj.short || tObj.label)}</span>` : ''}
            </div>
            <p class="text-xs font-bold text-slate-900 truncate">${escapeHtml(f.fileName)}</p>
            <p class="text-[10px] text-slate-500 truncate">👤 ${escapeHtml(f.senderName || '-')} • ${escapeHtml(f.timestamp || '')} • ${formatFileSizeKB(Number(f.fileSizeKB || 0))}</p>
          </div>
          <span class="px-2 py-1 rounded-lg bg-slate-100 text-navy-800 text-[10px] font-bold shrink-0">ดูไฟล์ &rarr;</span>
        </div>`;
    }).join('') + (recentFiles.length > 15
      ? `<button type="button" onclick="switchTab('FILES')" class="w-full py-2 rounded-xl text-xs font-bold bg-navy-50 hover:bg-navy-100 text-navy-800 border border-navy-200 transition">ดูไฟล์ทั้งหมด (${recentFiles.length} ไฟล์) &rarr;</button>`
      : '');
  }

  /**
   * กระโดดไปเปิดพรีวิวไฟล์เดี่ยวที่เลือกในหน้า 4 ทันที
   * (รองรับ Unsaved Guard ป้องกันข้อมูลหายกรณีเปิดผ่าน Ctrl+K ขณะแก้ไขค้างในหน้าสรุปตัวเลข)
   */
  function openSingleFilePreview(recordId) {
    const doOpen = () => {
      // ปิดโหมดนำเสนอเต็มจออัตโนมัติกรณีเปิดผ่าน Ctrl+K ขณะอยู่ในหน้าผู้บริหาร
      if (typeof toggleExecutivePresentationMode === 'function') {
        toggleExecutivePresentationMode(false);
      }
      if (typeof clearFileFolderFilter === 'function') clearFileFolderFilter(true);
      STATE.fileQuickFilter = 'ALL';
      setElVal('fileFilterRound', 'ALL');
      setElVal('fileFilterBureau', 'ALL');
      setElVal('fileFilterTopic', 'ALL');
      setElVal('fileSearchInput', '');

      STATE.activeTab = 'FILES';
      refreshAllViews();
      if (typeof selectFileForSort === 'function') {
        selectFileForSort(recordId);
      }
    };

    if (STATE.activeTab === 'SUMMARY' && typeof guardUnsavedChanges === 'function') {
      guardUnsavedChanges(
        doOpen,
        'คุณมีการแก้ไขข้อมูลในหน้าสรุปตัวเลขที่ยังไม่ได้กดบันทึก ต้องการบันทึกก่อนเปิดดูไฟล์ที่เลือกหรือไม่?'
      );
    } else {
      doOpen();
    }
  }

  // --------------------------------------------------------------------------
  // โซน 3 ขวา: โซน ⭐ แบบฟอร์มที่ฉันปักหมุดไว้ (การ์ด 2 คอลัมน์กดง่าย)
  // --------------------------------------------------------------------------
  function renderHomePinnedCards(evalList) {
    const box = document.getElementById('homePinnedCardsList');
    if (!box) return;

    const pinned = evalList.filter(ev => ev.isPinned);
    setElText('homePinnedCountBadge', `${pinned.length} ฟอร์ม`);

    if (!pinned.length) {
      box.innerHTML = `
        <div class="col-span-full p-6 text-center text-xs text-slate-500 bg-white rounded-xl border border-amber-200/80 space-y-1.5">
          <div class="text-2xl">⭐</div>
          <p class="font-bold text-slate-700">ยังไม่ได้ปักหมุดแบบฟอร์มที่ใช้บ่อย</p>
          <p class="text-[11px] text-slate-400">คลิกรูปดาว <b>☆</b> ในปฏิทิน/ไทม์ไลน์ด้านบนเพื่อสร้างทางลัดส่วนตัวของคุณ</p>
        </div>`;
      return;
    }

    box.innerHTML = pinned.map(ev => {
      const pct = ev.stats.totalTarget > 0 ? Math.round((ev.stats.doneCount / ev.stats.totalTarget) * 100) : 0;
      return `
        <div class="bg-white rounded-xl border border-amber-200 p-3 shadow-2xs hover:border-amber-400 hover:shadow-xs transition flex flex-col justify-between gap-2">
          <div>
            <div class="flex items-start justify-between gap-1.5">
              <div class="flex items-center gap-1 min-w-0">
                <button type="button" onclick="togglePinForm('${escapeJs(ev.formKey)}')"
                  title="คลิกเพื่อถอดหมุด" class="text-amber-500 hover:text-slate-400 text-sm leading-none shrink-0">★</button>
                <span class="text-xs font-extrabold text-navy-900 truncate" title="${escapeHtml(ev.schema.title)}">${escapeHtml(ev.schema.short)}</span>
              </div>
              <span class="text-[10px] font-extrabold ${ev.stats.isComplete ? 'text-emerald-700' : 'text-navy-800'} shrink-0">${ev.stats.doneCount}/${ev.stats.totalTarget}</span>
            </div>
            <div class="flex flex-wrap items-center gap-1 mt-1.5">
              <span class="px-1.5 py-0.5 rounded text-[9px] font-bold border ${ev.badgeCls}">${escapeHtml(ev.statusLabel)}</span>
            </div>
            <div class="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-2">
              <div class="h-full ${ev.stats.isComplete ? 'bg-emerald-500' : 'bg-amber-400'} rounded-full" style="width:${pct}%"></div>
            </div>
          </div>

          <div class="flex items-center justify-between gap-1 pt-1 border-t border-slate-100 no-print">
            <button type="button" onclick="openFilteredFiles('ALL', '${escapeJs(ev.formKey)}', ${ev.group !== 'WEEKLY'})"
              title="ดูไฟล์ในกล่องรับเข้า"
              class="px-2 py-1 rounded-lg text-[10px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition">
              📂 ไฟล์
            </button>
            <button type="button" onclick="jumpToSummaryForm('${escapeJs(ev.formKey)}', '', '${escapeJs(ev.activePeriodKey)}')"
              class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-amber-400 hover:bg-amber-300 text-navy-900 transition">
              เปิดฟอร์ม &rarr;
            </button>
          </div>
        </div>`;
    }).join('');
  }

  // --------------------------------------------------------------------------
  // โซน 4: 🏛️ เรดาร์ความพร้อมรายกองบัญชาการ (10 บช. + หน่วยพิเศษ/ศฝร.)
  // --------------------------------------------------------------------------
  function getUnitReadinessSnapshot(unitName, modeOpt) {
    const mode = modeOpt || getElVal('homeRadarModeSelect', 'ALL');
    const weeklyKeys = ORDERED_ALL_FORM_KEYS.filter(k => {
      const s = getFormSchemaByKey(k);
      return s && s.group === 'WEEKLY';
    });
    const setupKeys = ORDERED_ALL_FORM_KEYS.filter(k => {
      const s = getFormSchemaByKey(k);
      return s && s.group === 'PROJECT_SETUP';
    });
    const reportKeys = ORDERED_ALL_FORM_KEYS.filter(k => {
      const s = getFormSchemaByKey(k);
      return s && s.group === 'PROJECT_REPORT';
    });

    const items = [];
    const pushCheck = (fk, periodKey) => {
      const targetUnits = getTargetUnitsForFormJS(fk);
      if (!targetUnits.includes(unitName)) return;
      const schema = getFormSchemaByKey(fk);
      const stats = getFormCompletionStats(fk, periodKey);
      const isNA = stats.naUnits.includes(unitName);
      const isDone = isNA || stats.reportedUnits.includes(unitName);
      items.push({ formKey: fk, schema, periodKey, isDone, isNA });
    };

    if (mode === 'ALL' || mode === 'WEEKLY') {
      weeklyKeys.forEach(fk => pushCheck(fk, 'INIT'));
    }
    if (mode === 'ALL' || mode === 'PROJECT_6M' || mode === 'PROJECT_12M') {
      setupKeys.forEach(fk => pushCheck(fk, 'INIT'));
      const pKey = (mode === 'PROJECT_12M') ? '12M' : '6M';
      reportKeys.forEach(fk => pushCheck(fk, pKey));
    }

    const total = items.length;
    const done = items.filter(x => x.isDone).length;
    const missing = items.filter(x => !x.isDone);
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { unitName, mode, total, done, pct, items, missing };
  }

  function renderHomeBureauRadar() {
    const mainGrid = document.getElementById('homeBureauRadarGrid');
    const specialGrid = document.getElementById('homeSpecialUnitRadarGrid');
    if (!mainGrid) return;

    const mode = getElVal('homeRadarModeSelect', 'ALL');

    const buildCard = (uName, compactSpecial) => {
      const snap = getUnitReadinessSnapshot(uName, mode);
      const tone = snap.total === 0
        ? { border: 'border-slate-200 bg-slate-50', bar: 'bg-slate-300', badge: 'bg-slate-200 text-slate-600', dot: '⚪' }
        : (snap.pct >= 80
          ? { border: 'border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50', bar: 'bg-emerald-500', badge: 'bg-emerald-100 text-emerald-800', dot: '🟢' }
          : (snap.pct >= 45
            ? { border: 'border-amber-300 bg-amber-50/40 hover:bg-amber-50', bar: 'bg-amber-400', badge: 'bg-amber-100 text-amber-900', dot: '🟡' }
            : { border: 'border-rose-300 bg-rose-50/40 hover:bg-rose-50', bar: 'bg-rose-500', badge: 'bg-rose-100 text-rose-800', dot: '🔴' }));

      if (compactSpecial) {
        return `
          <button type="button" onclick="openBureauInspectorModal('${escapeJs(uName)}')"
            class="px-3 py-1.5 rounded-xl border ${tone.border} transition flex items-center gap-2 text-xs font-bold text-navy-900">
            <span>${tone.dot} ${escapeHtml(uName)}</span>
            <span class="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold ${tone.badge}">${snap.done}/${snap.total} (${snap.pct}%)</span>
          </button>`;
      }

      return `
        <button type="button" onclick="openBureauInspectorModal('${escapeJs(uName)}')"
          class="text-left rounded-xl border ${tone.border} p-3 transition shadow-2xs hover:shadow-xs space-y-1.5">
          <div class="flex items-center justify-between gap-1">
            <span class="text-sm font-extrabold text-navy-900">${escapeHtml(uName)}</span>
            <span class="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold ${tone.badge}">${tone.dot} ${snap.pct}%</span>
          </div>
          <div class="w-full h-1.5 bg-white/80 rounded-full overflow-hidden border border-slate-200/70">
            <div class="h-full ${tone.bar} rounded-full transition-all duration-300" style="width:${snap.pct}%"></div>
          </div>
          <div class="flex items-center justify-between text-[10px] text-slate-600">
            <span>ส่งแล้ว <b>${snap.done}/${snap.total}</b></span>
            <span class="${snap.missing.length > 0 ? 'text-rose-700 font-bold' : 'text-emerald-700 font-bold'}">
              ${snap.missing.length > 0 ? `ค้าง ${snap.missing.length}` : 'ครบแล้ว ✓'}
            </span>
          </div>
        </button>`;
    };

    mainGrid.innerHTML = (STATE.bureaus || DEFAULT_BUREAUS).map(b => buildCard(b, false)).join('');

    if (specialGrid) {
      const trainingCenters = (STATE.trainingUnits13 || DEFAULT_TRAINING_UNITS_13).filter(u => String(u).startsWith('ศฝร.'));
      const specials = ['รพ.ตร.', 'บช.ศ.', 'รร.นรต.', 'วพ.ตร.'].concat(trainingCenters);
      specialGrid.innerHTML = specials.map(u => buildCard(u, true)).join('');
    }
  }

  // --------------------------------------------------------------------------
  // โซน 5: 🗄️ สถิติคลังไฟล์ LINE Bot & ถังโฟลเดอร์ Google Drive
  // --------------------------------------------------------------------------
  function openFilesByVaultFilter(kind, value) {
    STATE.fileVaultFilter = { kind: kind, value: value };
    STATE.fileQuickFilter = 'ALL';
    setElVal('fileFilterRound', 'ALL');
    setElVal('fileFilterBureau', 'ALL');
    setElVal('fileFilterTopic', 'ALL');
    setElVal('fileSearchInput', '');
    STATE.activeTab = 'FILES';
    refreshAllViews();
  }

  function renderHomeFileVault() {
    const typeBox = document.getElementById('homeVaultTypeBreakdown');
    const folderGrid = document.getElementById('homeVaultFolderGrid');
    if (!typeBox || !folderGrid) return;

    const files = STATE.files || [];
    let totalKB = 0;
    let lineCount = 0;
    let manualCount = 0;
    const typeStats = {};
    const folderStats = {};

    // เตรียมรายชื่อถังโฟลเดอร์มาตรฐานจาก STATE.topics + 99_รอคัดแยก
    (STATE.topics || []).forEach(t => {
      if (t && t.folderName && !folderStats[t.folderName]) {
        folderStats[t.folderName] = { name: t.folderName, count: 0, kb: 0 };
      }
    });
    if (!folderStats['99_รอคัดแยก']) {
      folderStats['99_รอคัดแยก'] = { name: '99_รอคัดแยก', count: 0, kb: 0 };
    }

    files.forEach(f => {
      const kb = parseFloat(String(f.fileSizeKB || '0').replace(/,/g, '')) || 0;
      totalKB += kb;
      if (String(f.groupName || '').includes('อัปโหลดผ่านหน้าเว็บ')) manualCount++;
      else lineCount++;

      const ext = String(f.fileType || 'OTHER').trim().toUpperCase() || 'OTHER';
      if (!typeStats[ext]) typeStats[ext] = { type: ext, count: 0, kb: 0 };
      typeStats[ext].count++;
      typeStats[ext].kb += kb;

      const folder = String(f.category || '99_รอคัดแยก').trim() || '99_รอคัดแยก';
      if (!folderStats[folder]) folderStats[folder] = { name: folder, count: 0, kb: 0 };
      folderStats[folder].count++;
      folderStats[folder].kb += kb;
    });

    setElText('homeVaultTotalFiles', files.length.toLocaleString());
    setElText('homeVaultTotalSize', formatFileSizeKB(totalKB));
    setElText('homeVaultLineCount', `${lineCount.toLocaleString()} ไฟล์`);
    setElText('homeVaultManualCount', `${manualCount.toLocaleString()} ไฟล์`);

    // 1) แถบสัดส่วนประเภทไฟล์
    const sortedTypes = Object.values(typeStats).sort((a, b) => b.count - a.count);
    if (!sortedTypes.length) {
      typeBox.innerHTML = '<div class="text-xs text-slate-400 text-center py-4">ยังไม่มีไฟล์ในระบบ</div>';
    } else {
      const colorMap = {
        XLSX: 'bg-emerald-500', XLS: 'bg-emerald-500', XLSM: 'bg-emerald-500',
        PDF: 'bg-rose-500',
        DOCX: 'bg-blue-600', DOC: 'bg-blue-600',
        JPG: 'bg-amber-500', JPEG: 'bg-amber-500', PNG: 'bg-indigo-500'
      };
      typeBox.innerHTML = sortedTypes.slice(0, 6).map(t => {
        const pct = files.length > 0 ? Math.round((t.count / files.length) * 100) : 0;
        const barCls = colorMap[t.type] || 'bg-slate-500';
        return `
          <div onclick="openFilesByVaultFilter('TYPE','${escapeJs(t.type)}')" class="cursor-pointer group space-y-1">
            <div class="flex items-center justify-between text-xs">
              <span class="font-extrabold text-navy-900 group-hover:underline">${escapeHtml(t.type)}</span>
              <span class="text-slate-600"><b>${t.count.toLocaleString()}</b> ไฟล์ (${pct}%) • ${formatFileSizeKB(t.kb)}</span>
            </div>
            <div class="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div class="h-full ${barCls} rounded-full transition-all" style="width:${pct}%"></div>
            </div>
          </div>`;
      }).join('');
    }

    // 2) การ์ดถังโฟลเดอร์ Google Drive
    const showEmpty = Boolean((document.getElementById('homeVaultShowEmptyCheckbox') || {}).checked);
    const foldersList = Object.values(folderStats)
      .filter(fd => showEmpty || fd.count > 0)
      .sort((a, b) => a.name.localeCompare(b.name, 'th'));

    if (!foldersList.length) {
      folderGrid.innerHTML = '<div class="col-span-full p-5 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-slate-200">ยังไม่มีไฟล์ในถังโฟลเดอร์ (ติ๊ก "แสดงถังโฟลเดอร์ที่ยังว่าง" ด้านบนเพื่อดูรายการโฟลเดอร์ทั้งหมด)</div>';
      return;
    }

    folderGrid.innerHTML = foldersList.map(fd => {
      const isUnsorted = fd.name.startsWith('99_');
      const cardCls = isUnsorted && fd.count > 0
        ? 'border-amber-300 bg-amber-50/50 hover:bg-amber-50'
        : (fd.count > 0 ? 'border-slate-200 bg-white hover:border-navy-600 hover:bg-blue-50/30' : 'border-slate-200 bg-slate-50/60 opacity-70');
      return `
        <button type="button" onclick="openFilesByVaultFilter('FOLDER','${escapeJs(fd.name)}')"
          class="text-left rounded-xl border ${cardCls} p-3 transition flex flex-col justify-between gap-1.5">
          <div class="flex items-start justify-between gap-2">
            <span class="text-xs font-bold text-navy-900 break-words leading-snug">📁 ${escapeHtml(fd.name)}</span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${fd.count > 0 ? (isUnsorted ? 'bg-amber-200 text-amber-950' : 'bg-blue-100 text-navy-800') : 'bg-slate-200 text-slate-500'}">
              ${fd.count}
            </span>
          </div>
          <p class="text-[10px] text-slate-500">ขนาดรวม: <b>${formatFileSizeKB(fd.kb)}</b></p>
        </button>`;
    }).join('');
  }

  // --------------------------------------------------------------------------
  // โซน 2 (บนสุด): 📆 ศูนย์ปฏิทิน & ไทม์ไลน์เส้นเวลา 4 มุมมอง (ตรงตามหนังสือ 2097)
  //   - CALENDAR : ปฏิทินรายเดือน Interactive + แถบข้ามเดือนปีงบฯ 70 + แผงรายละเอียดรายวัน (ค่าเริ่มต้น)
  //   - TIMELINE : ไทม์ไลน์เส้นเวลา 4 ระดับ (ด่วน / ใกล้ถึงกำหนด / ยังไม่ถึงกำหนดแยกเดือน / ครบแล้ว)
  //   - CARDS    : การ์ดแยก 3 กลุ่ม (พับเปิด-ปิดได้)
  //   - TABLE    : ตารางครบทั้ง 27 แบบฟอร์ม
  // --------------------------------------------------------------------------
  function syncHomeCalendarViewButtons() {
    const valid = ['CALENDAR', 'TIMELINE', 'CARDS', 'TABLE'];
    valid.forEach(m => {
      const btn = document.getElementById('homeCalViewBtn-' + m);
      if (!btn) return;
      btn.className = (homeCalendarViewMode === m)
        ? 'px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-amber-400 text-navy-900 transition'
        : 'px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-blue-100 hover:bg-white/10 transition';
    });
  }

  function setHomeCalendarViewMode(mode) {
    const valid = ['CALENDAR', 'TIMELINE', 'CARDS', 'TABLE'];
    homeCalendarViewMode = valid.includes(mode) ? mode : 'CALENDAR';
    syncHomeCalendarViewButtons();

    const mapWrap = {
      CALENDAR: 'homeMonthlyCalendarWrap',
      TIMELINE: 'homeTimelineWrap',
      CARDS: 'homeCalendarCardsContainer',
      TABLE: 'homeCalendarTableWrap'
    };
    Object.keys(mapWrap).forEach(m => {
      const el = document.getElementById(mapWrap[m]);
      if (el) el.classList.toggle('hidden', homeCalendarViewMode !== m);
    });

    renderHomeCalendarTable();
  }

  function setHomeTimelineFilter(filterVal, scrollOpt) {
    homeTimelineFilter = filterVal || 'ALL';
    if (scrollOpt && homeCalendarViewMode !== 'TIMELINE') {
      homeCalendarViewMode = 'TIMELINE';
      setHomeCalendarViewMode('TIMELINE');
    } else {
      renderHomeCalendarTable();
    }
    if (scrollOpt) {
      const hub = document.getElementById('homeScheduleHubCard');
      if (hub && hub.scrollIntoView) hub.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function toggleHomeTimelineDoneCollapse() {
    homeTimelineDoneCollapsed = !homeTimelineDoneCollapsed;
    renderHomeCalendarTable();
  }

  function toggleHomeCalendarGroupCollapse(groupKey) {
    homeCalendarCollapsed[groupKey] = !Boolean(homeCalendarCollapsed[groupKey]);
    renderHomeCalendarTable();
  }

  function setHomeCalendarFilter(filterVal) {
    STATE.homeCalendarFilter = filterVal || 'ALL';
    const sel = document.getElementById('homeCalendarGroupFilter');
    if (sel && Array.from(sel.options).some(o => o.value === filterVal)) {
      sel.value = filterVal;
    }
    renderHomeCalendarTable();
    const hub = document.getElementById('homeScheduleHubCard');
    if (hub && hub.scrollIntoView) {
      hub.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  function getFilteredHomeEvalList(precomputedEvalList) {
    const evalList = Array.isArray(precomputedEvalList)
      ? precomputedEvalList
      : ORDERED_ALL_FORM_KEYS.map(fk => evaluateFormScheduleStatus(fk)).filter(ev => ev && ev.schema);

    const groupFilter = getElVal('homeCalendarGroupFilter', STATE.homeCalendarFilter || 'ALL');
    STATE.homeCalendarFilter = groupFilter;
    const q = normalizeThaiDigitsJS(getElVal('homeCalendarSearch', '').trim()).toLowerCase();

    return evalList.filter(ev => {
      if (groupFilter === 'PINNED' && !ev.isPinned) return false;
      if (groupFilter === 'URGENT' && ev.level !== 'OVERDUE' && ev.level !== 'URGENT') return false;
      if (groupFilter === 'SOON' && ev.level !== 'SOON') return false;
      if (groupFilter === 'UPCOMING' && ev.level !== 'UPCOMING' && ev.level !== 'ACTIVE' && ev.level !== 'ADHOC') return false;
      if (groupFilter === 'DONE' && ev.level !== 'DONE') return false;
      if (groupFilter === 'MONTHLY' && (!ev.schedule || ev.schedule.scheduleType !== 'MONTHLY')) return false;
      if (['WEEKLY', 'PROJECT_SETUP', 'PROJECT_REPORT', 'OTHER'].includes(groupFilter) && ev.group !== groupFilter) return false;

      if (q) {
        const hay = normalizeThaiDigitsJS([ev.formKey, ev.schema.docNo, ev.schema.short, ev.schema.title, ev.schedule.note, ev.periodBadge].join(' ')).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderHomeCalendarTable(precomputedEvalList) {
    const evalList = Array.isArray(precomputedEvalList)
      ? precomputedEvalList
      : ORDERED_ALL_FORM_KEYS.map(fk => evaluateFormScheduleStatus(fk)).filter(ev => ev && ev.schema);
    const filtered = getFilteredHomeEvalList(evalList);
    const groupFilter = getElVal('homeCalendarGroupFilter', STATE.homeCalendarFilter || 'ALL');
    const q = normalizeThaiDigitsJS(getElVal('homeCalendarSearch', '').trim()).toLowerCase();

    // ซิงก์ปุ่มและสถานะการแสดงผลทั้ง 4 มุมมอง
    syncHomeCalendarViewButtons();
    const wrapIds = {
      CALENDAR: 'homeMonthlyCalendarWrap',
      TIMELINE: 'homeTimelineWrap',
      CARDS: 'homeCalendarCardsContainer',
      TABLE: 'homeCalendarTableWrap'
    };
    Object.keys(wrapIds).forEach(m => {
      const el = document.getElementById(wrapIds[m]);
      if (el) el.classList.toggle('hidden', homeCalendarViewMode !== m);
    });

    if (homeCalendarViewMode === 'CALENDAR') {
      renderHomeMonthlyCalendar(filtered);
      return;
    }

    if (homeCalendarViewMode === 'TIMELINE') {
      renderHomeTimelineView(filtered, evalList);
      return;
    }

    const cardsBox = document.getElementById('homeCalendarCardsContainer');
    if (homeCalendarViewMode === 'CARDS' && cardsBox) {
      if (!filtered.length) {
        cardsBox.innerHTML = '<div class="p-8 text-center text-xs text-slate-400 bg-white rounded-xl border border-slate-200">ไม่พบแบบฟอร์มตามเงื่อนไขที่กรองอยู่</div>';
        return;
      }

      const groupDefs = [
        { key: 'WEEKLY', title: '✅ กลุ่มที่ 1: รายงานประจำ (7 ฟอร์ม • พฤหัสฯ / รายเดือนวันที่ 15)', accent: 'bg-blue-50 border-blue-200 text-navy-900' },
        { key: 'PROJECT_SETUP', title: '🗂️ กลุ่มที่ 2: เอกสารโครงการฯ จัดตั้ง / อบรม / ใบสมัคร / รายเดือนวันที่ 10 (10 ฟอร์ม)', accent: 'bg-teal-50 border-teal-200 text-teal-950' },
        { key: 'PROJECT_REPORT', title: '📅 กลุ่มที่ 3: เอกสารโครงการฯ ผลการปฏิบัติ รอบ 6 เดือน / 12 เดือน (9 ฟอร์ม)', accent: 'bg-indigo-50 border-indigo-200 text-indigo-950' },
        { key: 'OTHER', title: '📎 กลุ่มที่ 4: เอกสารอื่นๆ / คำสั่ง / MOU', accent: 'bg-slate-100 border-slate-200 text-slate-800' }
      ];

      const forceOpen = Boolean(q || groupFilter !== 'ALL');

      cardsBox.innerHTML = groupDefs.map(gd => {
        const list = filtered.filter(ev => ev.group === gd.key);
        if (!list.length) return '';
        const isCollapsed = !forceOpen && Boolean(homeCalendarCollapsed[gd.key]);
        const doneCnt = list.filter(ev => ev.stats.isComplete).length;
        const urgentCnt = list.filter(ev => ev.level === 'OVERDUE' || ev.level === 'URGENT').length;

        const cardsHtml = list.map(ev => {
          const pct = ev.stats.totalTarget > 0 ? Math.round((ev.stats.doneCount / ev.stats.totalTarget) * 100) : 0;
          const cardBorder = (ev.level === 'OVERDUE' || ev.level === 'URGENT')
            ? 'border-rose-300 bg-rose-50/20'
            : (ev.level === 'SOON' ? 'border-amber-300 bg-amber-50/20' : (ev.stats.isComplete ? 'border-emerald-300 bg-emerald-50/20' : 'border-slate-200 bg-white'));

          return `
            <div class="rounded-xl border ${cardBorder} p-3 shadow-2xs hover:shadow-xs transition flex flex-col justify-between gap-2 bg-white">
              <div class="space-y-1.5">
                <div class="flex items-start justify-between gap-1.5">
                  <div class="flex items-center gap-1 min-w-0">
                    <button type="button" onclick="togglePinForm('${escapeJs(ev.formKey)}')"
                      class="text-sm leading-none shrink-0 ${ev.isPinned ? 'text-amber-500' : 'text-slate-300 hover:text-amber-400'}">
                      ${ev.isPinned ? '★' : '☆'}
                    </button>
                    <button type="button" onclick="jumpToSummaryForm('${escapeJs(ev.formKey)}', '', '${escapeJs(ev.activePeriodKey)}')"
                      class="text-xs font-extrabold text-navy-900 hover:underline text-left truncate" title="${escapeHtml(ev.schema.title)}">
                      ${escapeHtml(ev.schema.short)}
                    </button>
                  </div>
                  <span class="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${ev.stats.isComplete ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-navy-800'}">
                    ${ev.stats.doneCount}/${ev.stats.totalTarget}
                  </span>
                </div>

                <div class="flex flex-wrap items-center justify-between gap-1 text-[10px]">
                  <span class="px-2 py-0.5 rounded-full font-bold border ${ev.badgeCls}">${escapeHtml(ev.statusLabel)}</span>
                  <span class="text-slate-500">กำหนด: <b>${escapeHtml(ev.dueDateThai)}</b></span>
                </div>

                <div class="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div class="h-full ${ev.stats.isComplete ? 'bg-emerald-500' : ((ev.level === 'OVERDUE' || ev.level === 'URGENT') ? 'bg-rose-500' : 'bg-navy-600')} rounded-full" style="width:${pct}%"></div>
                </div>
              </div>

              <div class="flex items-center justify-between gap-1 pt-1.5 border-t border-slate-100 no-print">
                <button type="button" onclick="openScheduleEditModal('${escapeJs(ev.formKey)}')"
                  class="px-2 py-1 rounded-lg text-[10px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 transition">
                  ✏️ กำหนดส่ง
                </button>
                <div class="flex items-center gap-1">
                  <button type="button" onclick="copyQuickLineReminder('${escapeJs(ev.formKey)}','${escapeJs(ev.activePeriodKey)}')"
                    title="ทวงงานเรื่องนี้ส่ง LINE"
                    class="px-2 py-1 rounded-lg text-[10px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition">
                    📋
                  </button>
                  <button type="button" onclick="jumpToSummaryForm('${escapeJs(ev.formKey)}', '', '${escapeJs(ev.activePeriodKey)}')"
                    class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-navy-700 hover:bg-navy-800 text-white transition">
                    กรอก &rarr;
                  </button>
                </div>
              </div>
            </div>`;
        }).join('');

        return `
          <div class="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <button type="button" onclick="toggleHomeCalendarGroupCollapse('${escapeJs(gd.key)}')"
              class="w-full px-4 py-2.5 border-b ${isCollapsed ? 'border-b-0' : 'border-slate-200'} ${gd.accent} flex flex-wrap items-center justify-between gap-2 text-left transition">
              <div class="flex items-center gap-2">
                <span class="text-xs font-extrabold">${isCollapsed ? '▶' : '▼'}</span>
                <span class="text-xs sm:text-sm font-extrabold">${escapeHtml(gd.title)}</span>
              </div>
              <div class="flex items-center gap-1.5 text-[11px] font-bold">
                ${urgentCnt > 0 ? `<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800">🔴 ด่วน ${urgentCnt}</span>` : ''}
                <span class="px-2 py-0.5 rounded-full bg-white/80 text-slate-700 border border-slate-200">ครบแล้ว ${doneCnt}/${list.length} เรื่อง</span>
              </div>
            </button>
            ${isCollapsed ? '' : `<div class="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 bg-slate-50/40">${cardsHtml}</div>`}
          </div>`;
      }).join('');
      return;
    }

    // มุมมองที่ 4: แบบตาราง (TABLE)
    const tbody = document.getElementById('homeCalendarBody');
    if (!tbody) return;
    filtered.sort((a, b) => (a.priority - b.priority) || String(a.dueDateISO || '9999').localeCompare(String(b.dueDateISO || '9999')));

    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="p-8 text-center text-xs text-slate-400">ไม่พบแบบฟอร์มตามเงื่อนไขที่กรองอยู่</td></tr>';
      return;
    }

    const groupLabelMap = { WEEKLY: 'งานประจำ', PROJECT_SETUP: 'โครงการฯ ตั้งต้น', PROJECT_REPORT: 'โครงการฯ 6/12 ด.', OTHER: 'อื่นๆ' };
    tbody.innerHTML = filtered.map(ev => {
      const rowHighlight = (ev.level === 'OVERDUE' || ev.level === 'URGENT')
        ? 'bg-rose-50/40 hover:bg-rose-50/70'
        : (ev.level === 'SOON' ? 'bg-amber-50/35 hover:bg-amber-50/70' : 'hover:bg-slate-50');
      const naNote = ev.stats.naUnits.length > 0 ? ` <span class="text-[10px] text-slate-400">(N/A ${ev.stats.naUnits.length})</span>` : '';

      return `
        <tr class="${rowHighlight} transition">
          <td class="px-2.5 py-2.5 text-center">
            <button type="button" onclick="togglePinForm('${escapeJs(ev.formKey)}')"
              class="text-base leading-none transition ${ev.isPinned ? 'text-amber-500 scale-110' : 'text-slate-300 hover:text-amber-400'}">
              ${ev.isPinned ? '★' : '☆'}
            </button>
          </td>
          <td class="px-3 py-2.5">
            <div class="font-bold text-navy-900">
              <button type="button" onclick="jumpToSummaryForm('${escapeJs(ev.formKey)}', '', '${escapeJs(ev.activePeriodKey)}')" class="hover:underline text-left">
                ${escapeHtml(ev.schema.short)}
              </button>
            </div>
            <div class="text-[11px] text-slate-500 line-clamp-1">${escapeHtml(ev.schedule.note || ev.schema.title)}</div>
          </td>
          <td class="px-2.5 py-2.5 text-center whitespace-nowrap">
            <span class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700">${escapeHtml(groupLabelMap[ev.group] || ev.group)}</span>
            <div class="text-[10px] text-indigo-700 font-semibold mt-0.5">${escapeHtml(ev.periodBadge)}</div>
          </td>
          <td class="px-2.5 py-2.5 text-center whitespace-nowrap font-bold text-slate-700">
            ${escapeHtml(ev.dueDateThai)}
          </td>
          <td class="px-2.5 py-2.5 text-center whitespace-nowrap">
            <span class="inline-block px-2 py-0.5 rounded-full text-[11px] font-bold border ${ev.badgeCls}">${escapeHtml(ev.statusLabel)}</span>
          </td>
          <td class="px-2.5 py-2.5 text-center whitespace-nowrap">
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${ev.stats.isComplete ? 'bg-emerald-100 text-emerald-800' : (ev.stats.doneCount > 0 ? 'bg-blue-100 text-navy-800' : 'bg-slate-100 text-slate-500')}">
              ${ev.stats.doneCount} / ${ev.stats.totalTarget}
            </span>${naNote}
          </td>
          <td class="px-3 py-2.5 text-right whitespace-nowrap no-print">
            <div class="inline-flex items-center gap-1">
              <button type="button" onclick="openScheduleEditModal('${escapeJs(ev.formKey)}')"
                class="px-2 py-1 rounded-lg text-[11px] font-bold bg-white hover:bg-amber-50 text-amber-800 border border-amber-300 transition">✏️ กำหนดส่ง</button>
              <button type="button" onclick="openFilteredFiles('ALL', '${escapeJs(ev.formKey)}', ${ev.group !== 'WEEKLY'})"
                class="px-2 py-1 rounded-lg text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition">📂</button>
              <button type="button" onclick="jumpToSummaryForm('${escapeJs(ev.formKey)}', '', '${escapeJs(ev.activePeriodKey)}')"
                class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-navy-700 hover:bg-navy-800 text-white transition">📝 กรอก</button>
            </div>
          </td>
        </tr>`;
    }).join('');
  }

  // --------------------------------------------------------------------------
  // มุมมองที่ 1 (ค่าเริ่มต้น): ⏳ ไทม์ไลน์เส้นเวลา 4 ระดับ + แยกเดือน + หมุดหมายข้อ 14–17, 19
  // --------------------------------------------------------------------------
  function renderHomeTimelineView(filteredList) {
    const container = document.getElementById('homeTimelineContainer');
    if (!container) return;

    const urgentItems = filteredList
      .filter(ev => ev.level === 'OVERDUE' || ev.level === 'URGENT')
      .sort((a, b) => (a.daysLeft != null ? a.daysLeft : 999) - (b.daysLeft != null ? b.daysLeft : 999));
    const soonItems = filteredList
      .filter(ev => ev.level === 'SOON')
      .sort((a, b) => (a.daysLeft != null ? a.daysLeft : 999) - (b.daysLeft != null ? b.daysLeft : 999));
    const upcomingItems = filteredList
      .filter(ev => ev.level === 'ACTIVE' || ev.level === 'UPCOMING' || ev.level === 'ADHOC')
      .sort((a, b) => String(a.dueDateISO || '9999-99-99').localeCompare(String(b.dueDateISO || '9999-99-99')));
    const doneItems = filteredList
      .filter(ev => ev.level === 'DONE')
      .sort((a, b) => String(a.dueDateISO || '9999-99-99').localeCompare(String(b.dueDateISO || '9999-99-99')));

    setElText('tlCountUrgent', urgentItems.length);
    setElText('tlCountSoon', soonItems.length);
    setElText('tlCountUpcoming', upcomingItems.length);
    setElText('tlCountDone', doneItems.length);

    // อัปเดตสีปุ่มกรองสถานะในไทม์ไลน์
    document.querySelectorAll('.tl-filter-btn').forEach(btn => {
      const f = btn.dataset.tlf;
      const act = (f === homeTimelineFilter);
      if (act) {
        const activeCls = f === 'URGENT' ? 'bg-rose-600 text-white border-rose-600'
          : (f === 'SOON' ? 'bg-amber-500 text-white border-amber-500'
          : (f === 'UPCOMING' ? 'bg-blue-700 text-white border-blue-700'
          : (f === 'DONE' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-navy-700 text-white border-navy-700')));
        btn.className = `tl-filter-btn px-3 py-1 rounded-xl text-xs font-bold border transition ${activeCls}`;
      } else {
        const idleCls = f === 'URGENT' ? 'bg-white hover:bg-rose-50 text-rose-700 border-rose-200'
          : (f === 'SOON' ? 'bg-white hover:bg-amber-50 text-amber-800 border-amber-200'
          : (f === 'UPCOMING' ? 'bg-white hover:bg-blue-50 text-navy-800 border-blue-200'
          : (f === 'DONE' ? 'bg-white hover:bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300')));
        btn.className = `tl-filter-btn px-3 py-1 rounded-xl text-xs font-bold border transition ${idleCls}`;
      }
    });

    const showMilestones = Boolean((document.getElementById('homeTimelineShowMilestones') || { checked: true }).checked);

    const buildTimelineCard = (ev, dotColorCls, borderCls) => {
      const pct = ev.stats.totalTarget > 0 ? Math.round((ev.stats.doneCount / ev.stats.totalTarget) * 100) : 0;
      const pendingPreview = ev.stats.pendingUnits.slice(0, 5).join(', ') +
        (ev.stats.pendingUnits.length > 5 ? ` และอีก ${ev.stats.pendingUnits.length - 5} หน่วย` : '');
      const barColor = ev.stats.isComplete
        ? 'bg-emerald-500'
        : ((ev.level === 'OVERDUE' || ev.level === 'URGENT') ? 'bg-rose-500' : (ev.level === 'SOON' ? 'bg-amber-500' : 'bg-blue-600'));

      return `
        <div class="relative">
          <span class="absolute -left-[1.35rem] top-3.5 w-3 h-3 rounded-full ${dotColorCls} ring-4 ring-slate-50"></span>
          <div class="bg-white rounded-xl border ${borderCls} p-3 shadow-2xs hover:shadow-xs transition flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div class="min-w-0 flex-1 space-y-1">
              <div class="flex flex-wrap items-center gap-1.5">
                <button type="button" onclick="togglePinForm('${escapeJs(ev.formKey)}')"
                  title="${ev.isPinned ? 'ถอดหมุด' : 'ปักหมุดไว้ใช้บ่อย'}"
                  class="text-sm leading-none ${ev.isPinned ? 'text-amber-500' : 'text-slate-300 hover:text-amber-400'}">
                  ${ev.isPinned ? '★' : '☆'}
                </button>
                <span class="px-2 py-0.5 rounded-lg text-[11px] font-extrabold bg-slate-100 text-navy-900">📅 ${escapeHtml(ev.dueDateThai)}</span>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${ev.badgeCls}">${escapeHtml(ev.statusLabel)}</span>
                <span class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-800">${escapeHtml(ev.periodBadge)}</span>
              </div>
              <div class="flex flex-wrap items-baseline gap-2">
                <button type="button" onclick="jumpToSummaryForm('${escapeJs(ev.formKey)}', '', '${escapeJs(ev.activePeriodKey)}')"
                  class="text-xs sm:text-sm font-extrabold text-navy-900 hover:underline text-left">
                  ${escapeHtml(ev.schema.short)}
                </button>
                <span class="text-[11px] text-slate-500 truncate">${escapeHtml(ev.schedule.note || '')}</span>
              </div>
              ${ev.stats.pendingUnits.length > 0 && !ev.stats.isComplete
                ? `<p class="text-[11px] text-rose-700">⏳ ค้างส่ง (${ev.stats.pendingUnits.length} หน่วย): ${escapeHtml(pendingPreview)}</p>`
                : (ev.stats.isComplete ? '<p class="text-[11px] text-emerald-700 font-semibold">✅ ส่งครบทุกหน่วยงานเป้าหมายแล้ว</p>' : '')}
            </div>

            <div class="flex flex-wrap lg:flex-nowrap items-center justify-between lg:justify-end gap-3 shrink-0">
              <div class="w-28 space-y-1">
                <div class="flex items-center justify-between text-[11px] font-extrabold">
                  <span class="text-slate-500">ส่งแล้ว</span>
                  <span class="${ev.stats.isComplete ? 'text-emerald-700' : 'text-navy-900'}">${ev.stats.doneCount}/${ev.stats.totalTarget} (${pct}%)</span>
                </div>
                <div class="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div class="h-full ${barColor} rounded-full" style="width:${pct}%"></div>
                </div>
              </div>
              <div class="flex items-center gap-1 no-print">
                <button type="button" onclick="openScheduleEditModal('${escapeJs(ev.formKey)}')"
                  title="แก้ไขวันกำหนดส่ง"
                  class="px-2 py-1.5 rounded-lg text-[11px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 transition">✏️</button>
                <button type="button" onclick="copyQuickLineReminder('${escapeJs(ev.formKey)}','${escapeJs(ev.activePeriodKey)}')"
                  title="คัดลอกข้อความทวงงานส่ง LINE"
                  class="px-2 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition">📋</button>
                <button type="button" onclick="jumpToSummaryForm('${escapeJs(ev.formKey)}', '', '${escapeJs(ev.activePeriodKey)}')"
                  class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-navy-700 hover:bg-navy-800 text-white transition">กรอก &rarr;</button>
              </div>
            </div>
          </div>
        </div>`;
    };

    const buildMilestoneCard = (ms) => `
      <div class="relative">
        <span class="absolute -left-[1.35rem] top-3 w-3 h-3 rounded-full bg-indigo-500 ring-4 ring-slate-50"></span>
        <div class="bg-indigo-50/70 rounded-xl border border-indigo-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div class="space-y-0.5 min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[10px] font-extrabold">📌 ${escapeHtml(ms.docNo)}</span>
              <span class="px-2 py-0.5 rounded-md bg-white text-indigo-900 border border-indigo-200 text-[10px] font-bold">${escapeHtml(ms.periodText)}</span>
              <span class="text-[10px] font-bold text-indigo-700">หน่วย: ${escapeHtml(ms.unitText)}</span>
            </div>
            <p class="font-bold text-indigo-950">${escapeHtml(ms.title)}</p>
          </div>
          <span class="px-2 py-0.5 rounded-full bg-white text-indigo-700 border border-indigo-200 text-[10px] font-bold shrink-0">แผนประเมินผล 2570</span>
        </div>
      </div>`;

    const sectionsHtml = [];

    // 1) โซน 🔴 ด่วน / เลยกำหนด / ครบกำหนดวันนี้
    if ((homeTimelineFilter === 'ALL' || homeTimelineFilter === 'URGENT') && urgentItems.length > 0) {
      sectionsHtml.push(`
        <div class="space-y-2">
          <div class="flex items-center justify-between px-3 py-1.5 rounded-xl bg-rose-100/90 border border-rose-200 text-rose-900">
            <span class="text-xs sm:text-sm font-extrabold">🔴 เลยกำหนด / ครบกำหนดด่วน (ต้องเร่งติดตามทันที)</span>
            <span class="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold">${urgentItems.length} เรื่อง</span>
          </div>
          <div class="timeline-rail space-y-2.5">
            ${urgentItems.map(ev => buildTimelineCard(ev, 'bg-rose-500', 'border-rose-300')).join('')}
          </div>
        </div>`);
    }

    // 2) โซน 🟠 ใกล้ถึงกำหนดส่ง
    if ((homeTimelineFilter === 'ALL' || homeTimelineFilter === 'SOON') && soonItems.length > 0) {
      sectionsHtml.push(`
        <div class="space-y-2">
          <div class="flex items-center justify-between px-3 py-1.5 rounded-xl bg-amber-100/90 border border-amber-300 text-amber-950">
            <span class="text-xs sm:text-sm font-extrabold">🟠 ใกล้ถึงกำหนดส่ง (อยู่ในระยะแจ้งเตือนล่วงหน้า)</span>
            <span class="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-extrabold">${soonItems.length} เรื่อง</span>
          </div>
          <div class="timeline-rail space-y-2.5">
            ${soonItems.map(ev => buildTimelineCard(ev, 'bg-amber-500', 'border-amber-300')).join('')}
          </div>
        </div>`);
    }

    // 3) โซน 🔵 ยังไม่ถึงกำหนดส่ง — จัดกลุ่มเรียงตามเดือน + แทรกหมุดหมายข้อ 14–17, 19
    if (homeTimelineFilter === 'ALL' || homeTimelineFilter === 'UPCOMING') {
      const monthBuckets = {};
      const addToBucket = (ymKey, entry) => {
        if (!monthBuckets[ymKey]) monthBuckets[ymKey] = [];
        monthBuckets[ymKey].push(entry);
      };

      upcomingItems.forEach(ev => {
        const ym = (ev.dueDateISO && ev.dueDateISO.length >= 7) ? ev.dueDateISO.slice(0, 7) : '9999-99';
        addToBucket(ym, { kind: 'FORM', sortDate: ev.dueDateISO || '9999-99-99', ev });
      });

      if (showMilestones) {
        const todayISO = getTodayISOJS();
        (STATE.milestones || DEFAULT_PROJECT_MILESTONES_2570).forEach(ms => {
          if (ms.endDate && ms.endDate < todayISO) return;
          const ym = (ms.startDate && ms.startDate.length >= 7) ? ms.startDate.slice(0, 7) : '9999-99';
          addToBucket(ym, { kind: 'MILESTONE', sortDate: ms.startDate || '9999-99-99', ms });
        });
      }

      const sortedYMs = Object.keys(monthBuckets).sort();
      if (sortedYMs.length > 0) {
        const monthsHtml = sortedYMs.map(ym => {
          const entries = monthBuckets[ym].sort((a, b) => a.sortDate.localeCompare(b.sortDate));
          let monthLabel = '📌 ตามสั่งการ / ไม่ระบุวัน';
          if (ym !== '9999-99') {
            const parts = ym.split('-').map(Number);
            monthLabel = '📅 ' + formatThaiMonthYearJS(parts[0], parts[1], false);
          }
          return `
            <div class="space-y-2">
              <div class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-blue-100/80 text-navy-900 text-xs font-extrabold border border-blue-200">
                ${escapeHtml(monthLabel)}
                <span class="text-[10px] font-bold text-blue-700">(${entries.length})</span>
              </div>
              <div class="timeline-rail space-y-2">
                ${entries.map(en => en.kind === 'MILESTONE'
                  ? buildMilestoneCard(en.ms)
                  : buildTimelineCard(en.ev, 'bg-blue-500', 'border-slate-200')
                ).join('')}
              </div>
            </div>`;
        }).join('');

        sectionsHtml.push(`
          <div class="space-y-3">
            <div class="flex items-center justify-between px-3 py-1.5 rounded-xl bg-blue-100/80 border border-blue-200 text-navy-900">
              <span class="text-xs sm:text-sm font-extrabold">🔵 ยังไม่ถึงกำหนดส่ง (วางแผนล่วงหน้าเรียงตามเดือน ตลอดปีงบฯ 2570)</span>
              <span class="px-2 py-0.5 rounded-full bg-navy-700 text-white text-[10px] font-extrabold">${upcomingItems.length} ฟอร์ม</span>
            </div>
            <div class="space-y-3.5 pl-1">${monthsHtml}</div>
          </div>`);
      }
    }

    // 4) โซน 🟢 ส่งครบแล้ว (พับเก็บไว้ได้เพื่อไม่ให้รกหน้าจอ)
    if ((homeTimelineFilter === 'ALL' || homeTimelineFilter === 'DONE') && doneItems.length > 0) {
      const isCollapsed = (homeTimelineFilter === 'ALL') && homeTimelineDoneCollapsed;
      sectionsHtml.push(`
        <div class="space-y-2">
          <button type="button" onclick="toggleHomeTimelineDoneCollapse()"
            class="w-full flex items-center justify-between px-3 py-1.5 rounded-xl bg-emerald-100/80 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 transition">
            <span class="text-xs sm:text-sm font-extrabold">${isCollapsed ? '▶' : '▼'} 🟢 ส่งครบทุกหน่วยงานเป้าหมายแล้ว</span>
            <span class="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold">${doneItems.length} เรื่อง</span>
          </button>
          ${isCollapsed ? '' : `<div class="timeline-rail space-y-2">${doneItems.map(ev => buildTimelineCard(ev, 'bg-emerald-500', 'border-emerald-200')).join('')}</div>`}
        </div>`);
    }

    if (!sectionsHtml.length) {
      container.innerHTML = '<div class="p-8 text-center text-xs text-slate-400 bg-white rounded-xl border border-slate-200">ไม่พบรายการกำหนดส่งในเงื่อนไขที่เลือก</div>';
      return;
    }
    container.innerHTML = sectionsHtml.join('');
  }

  // --------------------------------------------------------------------------
  // มุมมองที่ 2: 🗓️ ปฏิทินรายเดือน Interactive + แถบข้ามเดือนปีงบฯ 2570
  // --------------------------------------------------------------------------
  function ensureHomeCalInitState() {
    const todayISO = getTodayISOJS();
    if (!homeCalViewYear || !homeCalViewMonth) {
      const p = todayISO.split('-').map(Number);
      homeCalViewYear = p[0] || 2026;
      homeCalViewMonth = p[1] || 12;
    }
    if (!homeCalSelectedDateISO) {
      homeCalSelectedDateISO = todayISO;
    }
  }

  function jumpHomeCalendarToday() {
    const todayISO = getTodayISOJS();
    const p = todayISO.split('-').map(Number);
    homeCalViewYear = p[0];
    homeCalViewMonth = p[1];
    homeCalSelectedDateISO = todayISO;
    renderHomeMonthlyCalendar();
  }

  function jumpHomeCalendarToYM(year, month1Based) {
    homeCalViewYear = Number(year);
    homeCalViewMonth = Number(month1Based);
    const todayISO = getTodayISOJS();
    const ymPrefix = `${homeCalViewYear}-${String(homeCalViewMonth).padStart(2, '0')}`;
    homeCalSelectedDateISO = todayISO.startsWith(ymPrefix) ? todayISO : `${ymPrefix}-01`;
    renderHomeMonthlyCalendar();
  }

  function changeHomeCalendarMonth(delta) {
    ensureHomeCalInitState();
    let m = homeCalViewMonth + Number(delta || 0);
    let y = homeCalViewYear;
    while (m < 1) { m += 12; y -= 1; }
    while (m > 12) { m -= 12; y += 1; }
    jumpHomeCalendarToYM(y, m);
  }

  function selectHomeCalendarDate(isoDate) {
    if (!isoDate) return;
    homeCalSelectedDateISO = isoDate;
    renderHomeMonthlyCalendar();
  }

  /**
   * รวมรายการกำหนดส่งทั้งหมดที่เกิดขึ้นในเดือน (year, month1Based) ของปฏิทิน
   * ครอบคลุมทั้ง: งานประจำทุกวันพฤหัสฯ (รวมเป็น 1 ป้าย/วัน), รายเดือน (วันที่ 10/15), ระบุวัน, รอบ 6 ด. และรอบ 12 ด.
   */
  function getEventsForCalendarMonth(year, month1Based, evalList) {
    const ymPrefix = `${year}-${String(month1Based).padStart(2, '0')}`;
    const lastDay = new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
    const todayISO = getTodayISOJS();
    const byDate = {};

    const pushEv = (iso, item) => {
      if (!iso || !iso.startsWith(ymPrefix)) return;
      if (!byDate[iso]) byDate[iso] = [];
      byDate[iso].push(item);
    };

    // 1) เก็บแบบฟอร์มประจำสัปดาห์ (WEEKLY) แล้วปักไว้ทุกวันพฤหัสบดีของเดือนนั้น
    const weeklyEvals = evalList.filter(e => e.schedule && e.schedule.scheduleType === 'WEEKLY');
    if (weeklyEvals.length > 0) {
      for (let d = 1; d <= lastDay; d++) {
        const dt = new Date(Date.UTC(year, month1Based - 1, d));
        if (dt.getUTCDay() === 4) { // วันพฤหัสบดี
          const iso = `${ymPrefix}-${String(d).padStart(2, '0')}`;
          const allDone = weeklyEvals.every(e => e.stats.isComplete);
          const diff = diffDaysISOJS(iso, todayISO);
          const tone = allDone ? 'DONE' : (diff < 0 ? 'OVERDUE' : (diff <= 2 ? 'SOON' : 'UPCOMING'));
          pushEv(iso, {
            kind: 'WEEKLY_BUNDLE',
            shortLabel: `ประจำ (${weeklyEvals.length} ฟอร์ม)`,
            tone,
            weeklyEvals
          });
        }
      }
    }

    // 2) แบบฟอร์มรายเดือน (MONTHLY เช่น เอกสาร 7 ทุกวันที่ 10 / เอกสาร 3 ฟอร์ม 5 ทุกวันที่ 15)
    evalList.filter(e => e.schedule && e.schedule.scheduleType === 'MONTHLY').forEach(ev => {
      const dom = Number(ev.schedule.dayOfMonth || 15);
      const iso = getMonthlyDueDateForYearMonthJS(year, month1Based, dom);
      const diff = diffDaysISOJS(iso, todayISO);
      const tone = ev.stats.isComplete ? 'DONE'
        : (iso === ev.dueDateISO ? (ev.level === 'OVERDUE' || ev.level === 'URGENT' ? 'OVERDUE' : (ev.level === 'SOON' ? 'SOON' : 'UPCOMING'))
        : (diff < 0 ? 'PAST' : (diff <= (ev.schedule.warnDays || 5) ? 'SOON' : 'UPCOMING')));
      pushEv(iso, {
        kind: 'FORM',
        formKey: ev.formKey,
        shortLabel: ev.schema.docNo === 'เอกสาร 7' ? 'เอก7 ตรวจเยี่ยม' : (ev.formKey === 'FORM_5' ? 'เอก3 สื่อ' : ev.schema.short.slice(0, 14)),
        periodKey: 'INIT',
        periodText: `รายเดือน (ทุกวันที่ ${dom})`,
        tone,
        ev
      });
    });

    // 3) แบบฟอร์มระบุวันครั้งเดียว (FIXED_DATE)
    evalList.filter(e => e.schedule && e.schedule.scheduleType === 'FIXED_DATE' && e.schedule.dueDate).forEach(ev => {
      const iso = ev.schedule.dueDate;
      if (!iso.startsWith(ymPrefix)) return;
      const tone = ev.stats.isComplete ? 'DONE'
        : (ev.level === 'OVERDUE' || ev.level === 'URGENT' ? 'OVERDUE' : (ev.level === 'SOON' ? 'SOON' : 'UPCOMING'));
      pushEv(iso, {
        kind: 'FORM',
        formKey: ev.formKey,
        shortLabel: (ev.schema.docNo || ev.schema.short).replace(/^เอกสาร\s*/, 'เอก'),
        periodKey: 'INIT',
        periodText: 'โครงการฯ ตั้งต้น/อบรม',
        tone,
        ev
      });
    });

    // 4) แบบฟอร์มรอบ 6 เดือน และรอบ 12 เดือน (SEMI_ANNUAL) — ปักลงปฏิทินครบทั้ง 2 รอบ
    evalList.filter(e => e.schedule && e.schedule.scheduleType === 'SEMI_ANNUAL').forEach(ev => {
      const slots = [
        { pk: '6M', iso: ev.schedule.dueDate6M, label: 'รอบ 6 เดือน' },
        { pk: '12M', iso: ev.schedule.dueDate12M, label: 'รอบ 12 เดือน' }
      ];
      slots.forEach(sl => {
        if (!sl.iso || !sl.iso.startsWith(ymPrefix)) return;
        const st = getFormCompletionStats(ev.formKey, sl.pk);
        const diff = diffDaysISOJS(sl.iso, todayISO);
        const warn = Number(ev.schedule.warnDays || 15);
        const tone = st.isComplete ? 'DONE' : (diff < 0 ? 'OVERDUE' : (diff <= warn ? 'SOON' : 'UPCOMING'));
        pushEv(sl.iso, {
          kind: 'FORM',
          formKey: ev.formKey,
          shortLabel: (ev.schema.docNo || ev.schema.short).replace(/^เอกสาร\s*/, 'เอก') + (sl.pk === '12M' ? '(12ด)' : '(6ด)'),
          periodKey: sl.pk,
          periodText: sl.label,
          tone,
          ev,
          statsOverride: st
        });
      });
    });

    // 5) หมุดหมายแผนประเมินผล (ข้อ 14–17 และข้อ 19) ที่ครอบคลุมเดือนนี้
    const monthStart = `${ymPrefix}-01`;
    const monthEnd = `${ymPrefix}-${String(lastDay).padStart(2, '0')}`;
    const milestonesInMonth = (STATE.milestones || DEFAULT_PROJECT_MILESTONES_2570).filter(ms =>
      ms.startDate && ms.endDate && ms.startDate <= monthEnd && ms.endDate >= monthStart
    );

    return { byDate, milestonesInMonth, lastDay };
  }

  function renderHomeMonthlyCalendar(precomputedEvalList) {
    ensureHomeCalInitState();
    const evalList = Array.isArray(precomputedEvalList)
      ? precomputedEvalList
      : getFilteredHomeEvalList();

    const year = homeCalViewYear;
    const month = homeCalViewMonth;
    const todayISO = getTodayISOJS();
    setElText('homeCalMonthTitle', formatThaiMonthYearJS(year, month, false));

    // 1) วาดแถบข้ามเดือนทั้งปีงบประมาณ พ.ศ. 2570 (ธ.ค. 69 – ต.ค. 70)
    const fyMonths = [
      { y: 2026, m: 12 }, { y: 2027, m: 1 }, { y: 2027, m: 2 }, { y: 2027, m: 3 },
      { y: 2027, m: 4 }, { y: 2027, m: 5 }, { y: 2027, m: 6 }, { y: 2027, m: 7 },
      { y: 2027, m: 8 }, { y: 2027, m: 9 }, { y: 2027, m: 10 }
    ];
    const stripEl = document.getElementById('homeCalMonthStrip');
    if (stripEl) {
      stripEl.innerHTML = fyMonths.map(fm => {
        const info = getEventsForCalendarMonth(fm.y, fm.m, evalList);
        const allItems = Object.values(info.byDate).flat();
        const hasOverdue = allItems.some(x => x.tone === 'OVERDUE');
        const hasSoon = allItems.some(x => x.tone === 'SOON');
        const hasMilestone = info.milestonesInMonth.length > 0;
        const hasSpecialDue = allItems.some(x => x.kind === 'FORM');
        const dot = hasOverdue ? '🔴' : (hasSoon ? '🟠' : (hasMilestone ? '📌' : (hasSpecialDue ? '🔵' : '')));
        const isCur = (fm.y === year && fm.m === month);
        const cls = isCur
          ? 'bg-navy-700 text-white border-navy-700 shadow-xs'
          : 'bg-slate-50 hover:bg-blue-50 text-slate-700 border-slate-200';
        return `<button type="button" onclick="jumpHomeCalendarToYM(${fm.y},${fm.m})"
          class="px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${cls}">
          ${escapeHtml(formatThaiMonthYearJS(fm.y, fm.m, true))}${dot ? ' ' + dot : ''}
        </button>`;
      }).join('');
    }

    // 2) ดึงข้อมูลกิจกรรมทั้งหมดของเดือนที่กำลังเปิดดู
    const { byDate, milestonesInMonth, lastDay } = getEventsForCalendarMonth(year, month, evalList);

    // แถบหมุดหมายแผนประเมินผลของเดือนนี้ (ถ้ามี)
    const msBar = document.getElementById('homeCalMonthMilestonesBar');
    if (msBar) {
      if (milestonesInMonth.length > 0) {
        msBar.classList.remove('hidden');
        msBar.innerHTML = milestonesInMonth.map(ms => `
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="px-1.5 py-0.5 rounded bg-indigo-600 text-white text-[10px] font-extrabold">📌 ${escapeHtml(ms.docNo)}</span>
            <span class="font-bold">${escapeHtml(ms.title)}</span>
            <span class="text-[11px] text-indigo-700">(${escapeHtml(ms.periodText)} • ${escapeHtml(ms.unitText)})</span>
          </div>`).join('');
      } else {
        msBar.classList.add('hidden');
        msBar.innerHTML = '';
      }
    }

    // 3) วาดตารางช่องวันที่ 7 คอลัมน์
    const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay(); // 0=อา. .. 6=ส.
    const totalCells = Math.ceil((firstDow + lastDay) / 7) * 7;
    const ymPrefix = `${year}-${String(month).padStart(2, '0')}`;

    const pillClsMap = {
      OVERDUE: 'bg-rose-100 text-rose-800 border-rose-300',
      SOON: 'bg-amber-100 text-amber-900 border-amber-300',
      UPCOMING: 'bg-blue-100 text-navy-800 border-blue-200',
      DONE: 'bg-emerald-100 text-emerald-800 border-emerald-300',
      PAST: 'bg-slate-100 text-slate-500 border-slate-200'
    };

    const cellsHtml = [];
    for (let idx = 0; idx < totalCells; idx++) {
      const dayNum = idx - firstDow + 1;
      if (dayNum < 1 || dayNum > lastDay) {
        cellsHtml.push('<div class="cal-day-cell bg-slate-50/70 p-1.5"></div>');
        continue;
      }

      const iso = `${ymPrefix}-${String(dayNum).padStart(2, '0')}`;
      const isToday = (iso === todayISO);
      const isSelected = (iso === homeCalSelectedDateISO);
      const dayEvents = byDate[iso] || [];
      const shownEvents = dayEvents.slice(0, 3);
      const moreCount = Math.max(0, dayEvents.length - shownEvents.length);

      const cellBg = isSelected
        ? 'bg-blue-50/90 ring-2 ring-inset ring-navy-700'
        : (isToday ? 'bg-amber-50/60' : 'bg-white hover:bg-slate-50');

      const numBadge = isToday
        ? `<span class="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-400 text-navy-900 font-extrabold text-xs shadow-2xs">${dayNum}</span>`
        : `<span class="text-xs font-bold ${idx % 7 === 0 ? 'text-rose-600' : (idx % 7 === 6 ? 'text-blue-600' : 'text-slate-700')}">${dayNum}</span>`;

      const pillsHtml = shownEvents.map(it => {
        const cls = pillClsMap[it.tone] || pillClsMap.UPCOMING;
        return `<div class="px-1.5 py-0.5 rounded border text-[10px] font-bold truncate leading-tight ${cls}" title="${escapeHtml(it.shortLabel)}">${escapeHtml(it.shortLabel)}</div>`;
      }).join('') + (moreCount > 0 ? `<div class="text-[10px] font-extrabold text-navy-700 pl-1">+${moreCount} รายการ</div>` : '');

      cellsHtml.push(`
        <div onclick="selectHomeCalendarDate('${iso}')" class="cal-day-cell cursor-pointer p-1.5 transition flex flex-col gap-1 ${cellBg}">
          <div class="flex items-center justify-between">
            ${numBadge}
            ${isToday ? '<span class="text-[9px] font-extrabold text-amber-800 hidden sm:inline">วันนี้</span>' : ''}
          </div>
          <div class="space-y-0.5 overflow-hidden">${pillsHtml}</div>
        </div>`);
    }
    setElHtml('homeCalGridCells', cellsHtml.join(''));

    // 4) วาดแผงรายละเอียดประจำวันที่คลิกเลือกด้านขวา
    renderHomeCalSelectedDatePanel(homeCalSelectedDateISO, byDate[homeCalSelectedDateISO] || [], milestonesInMonth);
  }

  function renderHomeCalSelectedDatePanel(isoDate, dayEvents, milestonesInMonth) {
    setElText('homeCalSelectedDateTitle', formatThaiFullDateJS(isoDate));
    const listBox = document.getElementById('homeCalSelectedDateList');
    if (!listBox) return;

    // แตกกลุ่มงานประจำวันพฤหัสบดีออกเป็นรายการย่อยให้กดทำงานได้ทีละฟอร์ม
    const flatCards = [];
    (dayEvents || []).forEach(it => {
      if (it.kind === 'WEEKLY_BUNDLE' && Array.isArray(it.weeklyEvals)) {
        it.weeklyEvals.forEach(ev => {
          flatCards.push({ ev, periodKey: 'INIT', periodText: 'รายงานประจำทุกวันพฤหัสบดี', stats: ev.stats });
        });
      } else if (it.kind === 'FORM' && it.ev) {
        flatCards.push({ ev: it.ev, periodKey: it.periodKey || it.ev.activePeriodKey, periodText: it.periodText || it.ev.periodBadge, stats: it.statsOverride || it.ev.stats });
      }
    });

    setElText('homeCalSelectedDateSub', flatCards.length > 0
      ? `มีกำหนดส่งทั้งหมด ${flatCards.length} แบบฟอร์มในวันนี้`
      : 'ไม่มีกำหนดส่งแบบฟอร์มตรงวันนี้ (ดูแผนประเมินผลของเดือนด้านล่าง)');

    if (!flatCards.length) {
      const msHtml = (milestonesInMonth || []).length
        ? `<div class="space-y-1.5 text-left pt-2 border-t border-slate-200">
             <p class="text-[11px] font-bold text-indigo-800">📌 แผนประเมินผลในเดือนนี้:</p>
             ${milestonesInMonth.map(ms => `<div class="p-2 rounded-lg bg-indigo-50 border border-indigo-200 text-[11px] text-indigo-950"><b>${escapeHtml(ms.docNo)}:</b> ${escapeHtml(ms.title)}</div>`).join('')}
           </div>`
        : '';
      listBox.innerHTML = `
        <div class="p-5 text-center bg-white rounded-xl border border-slate-200 space-y-2">
          <div class="text-2xl">📆</div>
          <p class="text-xs font-bold text-slate-600">ไม่มีกำหนดส่งเอกสารตรงวันที่นี้</p>
          <p class="text-[11px] text-slate-400">คลิกช่องวันที่ที่มีป้ายสีบนปฏิทิน หรือเลือกเดือนอื่นจากแถบด้านบน</p>
          ${msHtml}
        </div>`;
      return;
    }

    listBox.innerHTML = flatCards.map(item => {
      const ev = item.ev;
      const st = item.stats;
      const pct = st.totalTarget > 0 ? Math.round((st.doneCount / st.totalTarget) * 100) : 0;
      return `
        <div class="bg-white rounded-xl border border-slate-200 p-3 shadow-2xs space-y-2">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <span class="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-800 text-[10px] font-bold">${escapeHtml(item.periodText)}</span>
              <p class="text-xs font-extrabold text-navy-900 mt-1">${escapeHtml(ev.schema.short)}</p>
              <p class="text-[10px] text-slate-500 mt-0.5">${escapeHtml(ev.schedule.note || '')}</p>
            </div>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${st.isComplete ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-navy-800'}">
              ${st.doneCount}/${st.totalTarget}
            </span>
          </div>
          <div class="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div class="h-full ${st.isComplete ? 'bg-emerald-500' : 'bg-navy-600'} rounded-full" style="width:${pct}%"></div>
          </div>
          <div class="flex items-center justify-between gap-1 pt-1 border-t border-slate-100 no-print">
            <button type="button" onclick="openScheduleEditModal('${escapeJs(ev.formKey)}')"
              class="px-2 py-1 rounded-lg text-[10px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 transition">✏️ เลื่อนวัน</button>
            <div class="flex items-center gap-1">
              <button type="button" onclick="copyQuickLineReminder('${escapeJs(ev.formKey)}','${escapeJs(item.periodKey)}')"
                class="px-2 py-1 rounded-lg text-[10px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition">📋 ทวง LINE</button>
              <button type="button" onclick="jumpToSummaryForm('${escapeJs(ev.formKey)}', '', '${escapeJs(item.periodKey)}')"
                class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-navy-700 hover:bg-navy-800 text-white transition">กรอก &rarr;</button>
            </div>
          </div>
        </div>`;
    }).join('');
  }

  /**
   * ปุ่ม "สรุปสถานการณ์วันนี้ส่ง LINE" (Daily Executive Briefing) ใน 1 คลิก
   */
  function copyDailyBriefingForLine() {
    const todayThai = formatThaiShortDateJS(getTodayISOJS());
    const evalList = ORDERED_ALL_FORM_KEYS.map(fk => evaluateFormScheduleStatus(fk)).filter(ev => ev && ev.schema);

    const weekly = evalList.filter(e => e.group === 'WEEKLY');
    const wDone = weekly.reduce((s, e) => s + e.stats.doneCount, 0);
    const wTot = weekly.reduce((s, e) => s + e.stats.totalTarget, 0);
    const wPct = wTot > 0 ? Math.round((wDone / wTot) * 100) : 0;
    const wMostMissing = weekly.slice().sort((a, b) => b.stats.pendingUnits.length - a.stats.pendingUnits.length)[0];

    const proj = evalList.filter(e => e.group === 'PROJECT_SETUP' || e.group === 'PROJECT_REPORT');
    const pDone = proj.reduce((s, e) => s + e.stats.doneCount, 0);
    const pTot = proj.reduce((s, e) => s + e.stats.totalTarget, 0);
    const pPct = pTot > 0 ? Math.round((pDone / pTot) * 100) : 0;

    const urgentProj = proj.filter(e => e.level === 'OVERDUE' || e.level === 'URGENT' || e.level === 'SOON').slice(0, 3);
    const pendingFiles = (STATE.files || []).filter(f => typeof isInboxFilePendingSort === 'function' ? isInboxFilePendingSort(f) : (!f.bureauName || !f.topicKey)).length;
    const totalFiles = (STATE.files || []).length;
    const curRound = (STATE.rounds || []).find(r => r.roundId === STATE.selectedRoundId);

    const lines = [
      `📊 สรุปสถานการณ์การรายงาน ชมส. 2570 (ณ วันที่ ${todayThai})`,
      `━━━━━━━━━━━━━━━━━━`,
      `✅ งานประจำ (${curRound ? curRound.roundName : 'รอบปัจจุบัน'}): ส่งแล้วภาพรวม ${wPct}% (ครบ 10 บช. แล้ว ${weekly.filter(e => e.stats.isComplete).length}/${weekly.length} เรื่อง)`
    ];
    if (wMostMissing && wMostMissing.stats.pendingUnits.length > 0) {
      lines.push(`   ⏳ งานประจำที่ค้างมากสุด: ${wMostMissing.schema.short} (ขาด ${wMostMissing.stats.pendingUnits.length} บช.: ${wMostMissing.stats.pendingUnits.join(', ')})`);
    }
    lines.push(`🗂️ เอกสารโครงการฯ 2570 (19 เรื่อง): คืบหน้าภาพรวม ${pPct}% (ครบแล้ว ${proj.filter(e => e.stats.isComplete).length}/${proj.length} เรื่อง)`);
    if (urgentProj.length > 0) {
      lines.push(`🔔 เอกสารโครงการฯ ที่ต้องเร่งติดตาม:`);
      urgentProj.forEach(ev => {
        lines.push(`   • ${ev.schema.short} (${ev.statusLabel}) — ส่งแล้ว ${ev.stats.doneCount}/${ev.stats.totalTarget}`);
      });
    }
    lines.push(`🗄️ คลังไฟล์ระบบ: รวม ${totalFiles.toLocaleString()} ไฟล์ (รอตรวจสอบ/คัดแยก ${pendingFiles} ไฟล์)`);

    copyTextToClipboard(lines.join('\n'), 'คัดลอกสรุปสถานการณ์วันนี้ส่ง LINE เรียบร้อยแล้ว!');
  }

  /**
   * คัดลอกข้อความทวงงานด่วนส่ง LINE ได้ทั้งงานประจำและเอกสารโครงการ 2570
   */
  function copyQuickLineReminder(formKey, periodKeyOpt) {
    const schema = getFormSchemaByKey(formKey);
    if (!schema) return;

    if (schema.group === 'WEEKLY' && typeof copyMissingListForLine === 'function') {
      copyMissingListForLine(formKey);
      return;
    }

    const ev = evaluateFormScheduleStatus(formKey);
    const pk = (schema.periodMode === 'SEMI_ANNUAL') ? (periodKeyOpt || ev.activePeriodKey || '6M') : 'INIT';
    const stats = getFormCompletionStats(formKey, pk);
    const periodLine = (schema.periodMode === 'SEMI_ANNUAL')
      ? getPeriodLabelThaiJS(pk)
      : 'ประจำปีงบประมาณ พ.ศ. 2570';

    const lines = [
      `📢 ติดตามการรายงานเอกสารโครงการ ชมส. 2570`,
      `เรื่อง: ${schema.short} (${schema.docNo || formKey})`,
      `📅 ${periodLine}` + (ev.dueDateISO ? ` (กำหนดส่ง: ${ev.dueDateThai})` : ''),
      `━━━━━━━━━━━━━━━━━━`,
      `✅ รายงานแล้ว (${stats.reportedUnits.length}/${stats.totalTarget}): ${stats.reportedUnits.length ? stats.reportedUnits.join(', ') : '-'}`
    ];

    if (stats.naUnits.length > 0) {
      lines.push(`⚪ ไม่มีพื้นที่/ไม่เกี่ยวข้อง N/A (${stats.naUnits.length}): ${stats.naUnits.join(', ')}`);
    }
    if (stats.pendingUnits.length > 0) {
      lines.push(`⏳ ยังไม่รายงาน (${stats.pendingUnits.length}): ${stats.pendingUnits.join(', ')}`);
      lines.push('รบกวนหน่วยที่ยังไม่ได้จัดส่ง กรุณาส่งไฟล์รายงานเข้ากลุ่มนี้ด้วยครับ 🙏');
    } else {
      lines.push('🎉 รายงานครบทุกหน่วยงานเป้าหมายเรียบร้อยแล้ว ขอบคุณครับ');
    }

    copyTextToClipboard(lines.join('\n'), `คัดลอกข้อความทวงงาน "${schema.short}" ส่ง LINE เรียบร้อยแล้ว!`);
  }

  // ==========================================================================
  // 2. หน้า 3 (PROJECTS): ติดตามเอกสารโครงการ ชมส. 2570 (19 แบบฟอร์ม)
  // ==========================================================================
  function getActiveProjectTrackerPeriodKey() {
    return (STATE.projectTrackerFilter === 'REPORT_12M') ? '12M' : '6M';
  }

  function setProjectTrackerFilter(mode) {
    STATE.projectTrackerFilter = ['SETUP', 'REPORT_6M', 'REPORT_12M', 'ALL'].includes(mode) ? mode : 'SETUP';
    renderProjectsView();
  }

  function toggleProjectPinnedOnly() {
    STATE.projectPinnedOnly = !STATE.projectPinnedOnly;
    const btn = document.getElementById('projectPinnedOnlyBtn');
    if (btn) {
      btn.textContent = STATE.projectPinnedOnly ? '⭐ แสดงเฉพาะที่ปักหมุด' : '☆ เฉพาะที่ปักหมุด';
      btn.className = STATE.projectPinnedOnly
        ? 'px-3 py-2 rounded-xl text-xs font-bold bg-amber-400 text-navy-900 border border-amber-500 shadow-xs transition'
        : 'px-3 py-2 rounded-xl text-xs font-bold text-amber-900 bg-white hover:bg-amber-50 border border-amber-300 shadow-xs transition';
    }
    renderProjectsView();
  }

  function populateProjectMissingSelect() {
    const sel = document.getElementById('projectMissingTopicSelect');
    if (!sel) return;
    const topics = getProjectMatrixTopics(STATE.projectTrackerFilter);
    const prev = sel.value;
    sel.innerHTML = topics.map(t => `<option value="${escapeHtml(t.key)}">${escapeHtml(t.label)}</option>`).join('');
    sel.value = topics.some(t => t.key === prev) ? prev : (topics[0] ? topics[0].key : '');
  }

  /**
   * ตั้งค่า dropdown โดยเติม <option> ให้อัตโนมัติหากยังไม่มีค่าที่ต้องการ
   */
  function setSelectValEnsureOption(id, val) {
    const el = document.getElementById(id);
    if (!el) return;
    if (val && !Array.from(el.options).some(o => o.value === val)) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = val;
      el.appendChild(opt);
    }
    el.value = val;
  }

  /**
   * เมื่อคลิกช่องที่มีไฟล์แนบในตารางโครงการ 2570:
   * เด้งไปหน้า 📂 คัดแยกไฟล์ โดยกรองเฉพาะ บช./หน่วย + เอกสารนั้น (รีเซ็ตวงรอบเป็นทั้งหมด)
   * และเปิดพรีวิวไฟล์แรกให้ดูทันที
   */
  function openProjectCellFiles(unitName, topicKey) {
    const doOpen = () => {
      if (typeof toggleExecutivePresentationMode === 'function') {
        toggleExecutivePresentationMode(false);
      }
      if (typeof clearFileFolderFilter === 'function') {
        clearFileFolderFilter(true);
      }

      STATE.fileQuickFilter = 'ALL';
      STATE.activeTab = 'FILES';

      setElVal('fileSearchInput', '');
      setElVal('fileFilterRound', 'ALL');
      setSelectValEnsureOption('fileFilterBureau', unitName || 'ALL');
      setSelectValEnsureOption('fileFilterTopic', topicKey || 'ALL');

      if (typeof refreshAllViews === 'function') {
        refreshAllViews();
      }

      // ย้ำค่าตัวกรองอีกรอบหลัง refreshAllViews() เพื่อให้แน่ใจว่าไม่ถูกเขียนทับ
      setElVal('fileSearchInput', '');
      setElVal('fileFilterRound', 'ALL');
      setSelectValEnsureOption('fileFilterBureau', unitName || 'ALL');
      setSelectValEnsureOption('fileFilterTopic', topicKey || 'ALL');

      if (typeof renderFilesView === 'function') {
        renderFilesView();
      }

      // เลือกไฟล์แรกที่ตรงเงื่อนไข (ข้ามสถานะ "ไม่เกี่ยวข้อง") แล้วเปิดพรีวิวทันที
      const matchedList = (typeof getFilteredFilesList === 'function')
        ? getFilteredFilesList()
        : (STATE.files || []).filter(f =>
            (!unitName || f.bureauName === unitName) &&
            (!topicKey || f.topicKey === topicKey)
          );
      const firstFile = matchedList.find(f => f.status !== 'ไม่เกี่ยวข้อง') || matchedList[0];

      if (firstFile && typeof selectFileForSort === 'function') {
        selectFileForSort(firstFile.recordId);
      }
      try {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (e) {}
    };

    if (STATE.activeTab === 'SUMMARY' && typeof guardUnsavedChanges === 'function') {
      guardUnsavedChanges(
        doOpen,
        'คุณมีการแก้ไขข้อมูลในหน้าสรุปตัวเลขที่ยังไม่ได้กดบันทึก ต้องการบันทึกก่อนเปิดดูไฟล์เอกสารหรือไม่?'
      );
    } else {
      doOpen();
    }
  }

  function renderProjectsView() {
    if (!document.getElementById('view-PROJECTS')) return;

    const mode = STATE.projectTrackerFilter || 'SETUP';
    const pk = getActiveProjectTrackerPeriodKey();

    document.querySelectorAll('#projectFilterBtns .pf-btn').forEach(btn => {
      const act = (btn.dataset.pf === mode);
      btn.className = act
        ? 'pf-btn px-3 py-1.5 rounded-lg text-xs font-bold transition bg-navy-700 text-white shadow-2xs'
        : 'pf-btn px-3 py-1.5 rounded-lg text-xs font-bold transition text-slate-600 hover:bg-slate-100';
    });

    populateProjectMissingSelect();
    renderProjectMissingPanel();

    const topics = getProjectMatrixTopics(mode);
    const titleMap = {
      SETUP: 'ตารางติดตามเอกสารโครงการฯ จัดตั้ง / อบรม / ใบสมัคร (10 แบบฟอร์ม)',
      REPORT_6M: 'ตารางติดตามเอกสารโครงการฯ ผลการปฏิบัติ รอบ 6 เดือน (9 แบบฟอร์ม)',
      REPORT_12M: 'ตารางติดตามเอกสารโครงการฯ ผลการปฏิบัติ รอบ 12 เดือน (9 แบบฟอร์ม)',
      ALL: 'ตารางติดตามเอกสารโครงการ ชมส. 2570 ทั้งหมด (19 แบบฟอร์ม)'
    };
    setElText('projectMatrixTitle', titleMap[mode] || 'ตารางติดตามเอกสารโครงการ ชมส. 2570');
    setElText('projectMatrixBadge', mode === 'REPORT_12M' ? '🗓️ รอบ 12 เดือน' : (mode === 'REPORT_6M' ? '📅 รอบ 6 เดือน' : '🗂️ โครงการ ชมส. 2570'));

    // รวบรวมรายชื่อหน่วยงานเป้าหมายทั้งหมดที่เกี่ยวข้องกับกลุ่มเอกสารที่กำลังดูอยู่
    const unitSet = [];
    const pushUniqueUnit = (u) => { if (u && !unitSet.includes(u)) unitSet.push(u); };
    topics.forEach(t => getTargetUnitsForFormJS(t.key).forEach(pushUniqueUnit));
    const displayUnits = unitSet.length ? unitSet : (STATE.bureaus || DEFAULT_BUREAUS).slice();

    // เตรียมดัชนีสถานะและจำนวนไฟล์แนบของแต่ละฟอร์ม
    const formStatsMap = {};
    const fileCountMap = {};
    (STATE.files || []).forEach(f => {
      const bKey = String(f.bureauName || '').trim();
      const tKey = String(f.topicKey || '').trim();
      if (f.status === 'ไม่เกี่ยวข้อง' || !bKey || !tKey) return;
      const k = bKey + '||' + tKey;
      fileCountMap[k] = (fileCountMap[k] || 0) + 1;
    });
    topics.forEach(t => {
      const sc = getFormSchemaByKey(t.key);
      const tPk = (sc && sc.periodMode === 'SEMI_ANNUAL') ? pk : 'INIT';
      formStatsMap[t.key] = {
        periodKey: tPk,
        stats: getFormCompletionStats(t.key, tPk)
      };
    });

    setElHtml('projectMatrixHead', `
      <tr class="bg-slate-100 text-slate-700 border-b border-slate-300">
        <th class="px-3 py-2.5 text-center font-bold w-12">ลำดับ</th>
        <th class="px-3 py-2.5 text-left font-bold min-w-[115px]">บช./ภ./หน่วย</th>
        <th class="px-3 py-2.5 text-center font-bold min-w-[90px]">รายงานแล้ว</th>
        ${topics.map(t => {
          const pinStar = `<button type="button" onclick="togglePinForm('${escapeJs(t.key)}')" title="ปักหมุด/ถอดหมุด" class="mr-0.5 text-xs ${isFormPinned(t.key) ? 'text-amber-500' : 'text-slate-300 hover:text-amber-400'}">${isFormPinned(t.key) ? '★' : '☆'}</button>`;
          const tPk = formStatsMap[t.key].periodKey;
          return `<th class="px-2 py-2.5 text-center font-bold min-w-[105px]">${pinStar}<button type="button" onclick="jumpToSummaryForm('${escapeJs(t.key)}','','${escapeJs(tPk)}')" class="hover:underline" title="${escapeHtml(t.label)}">${escapeHtml(t.short || t.label)}</button></th>`;
        }).join('')}
      </tr>`);

    setElHtml('projectMatrixBody', displayUnits.map((uName, idx) => {
      let applicableCnt = 0;
      let doneCnt = 0;
      const cells = topics.map(t => {
        const info = formStatsMap[t.key];
        const st = info.stats;
        if (!st.targetUnits.includes(uName)) {
          return '<td class="px-1.5 py-2 text-center text-slate-200 bg-slate-50/60 border-l border-slate-100" title="ไม่ใช่งานของหน่วยนี้">·</td>';
        }
        applicableCnt++;
        const isNA = st.naUnits.includes(uName);
        const isRep = st.reportedUnits.includes(uName);
        const fCnt = fileCountMap[uName + '||' + t.key] || 0;

        if (isNA) {
          doneCnt++;
          return `
            <td class="px-1.5 py-2 text-center border-l border-slate-100">
              <button type="button" onclick="jumpToSummaryForm('${escapeJs(t.key)}','${escapeJs(uName)}','${escapeJs(info.periodKey)}')"
                title="คลิกเพื่อเปิดหน้าสรุปตัวเลขและกรอกข้อมูล"
                class="w-full px-2 py-1 rounded-lg text-[10px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-300 transition">⚪ N/A</button>
            </td>`;
        }
        if (isRep) {
          doneCnt++;
          if (fCnt > 0) {
            return `
              <td class="px-1.5 py-2 text-center border-l border-slate-100">
                <button type="button" onclick="openProjectCellFiles('${escapeJs(uName)}','${escapeJs(t.key)}')"
                  title="คลิกเพื่อเปิดดูพรีวิวไฟล์ (${fCnt} ไฟล์) ในหน้าคัดแยกไฟล์"
                  class="w-full px-2 py-1 rounded-lg text-[10px] font-bold bg-emerald-100 hover:bg-emerald-200 text-emerald-800 border border-emerald-300 transition">✅ (${fCnt} ไฟล์)</button>
              </td>`;
          }
          return `
            <td class="px-1.5 py-2 text-center border-l border-slate-100">
              <button type="button" onclick="jumpToSummaryForm('${escapeJs(t.key)}','${escapeJs(uName)}','${escapeJs(info.periodKey)}')"
                title="ยังไม่มีไฟล์แนบ คลิกเพื่อเปิดหน้าสรุปตัวเลขและกรอกข้อมูล"
                class="w-full px-2 py-1 rounded-lg text-[10px] font-bold bg-emerald-100 hover:bg-emerald-200 text-emerald-800 border border-emerald-300 transition">✅ บันทึกแล้ว</button>
            </td>`;
        }
        if (fCnt > 0) {
          return `
            <td class="px-1.5 py-2 text-center border-l border-slate-100">
              <button type="button" onclick="openProjectCellFiles('${escapeJs(uName)}','${escapeJs(t.key)}')"
                title="คลิกเพื่อเปิดดูพรีวิวไฟล์ (${fCnt} ไฟล์) ในหน้าคัดแยกไฟล์"
                class="w-full px-2 py-1 rounded-lg text-[10px] font-bold bg-blue-100 hover:bg-blue-200 text-navy-800 border border-blue-300 transition">📄 (${fCnt} ไฟล์)</button>
            </td>`;
        }
        return `
          <td class="px-1.5 py-2 text-center border-l border-slate-100">
            <button type="button" onclick="jumpToSummaryForm('${escapeJs(t.key)}','${escapeJs(uName)}','${escapeJs(info.periodKey)}')"
              title="ยังไม่มีไฟล์ คลิกเพื่อเปิดหน้าสรุปตัวเลขและกรอกข้อมูล"
              class="w-full px-2 py-1 rounded-lg text-[10px] font-bold text-slate-400 hover:bg-blue-50 hover:text-navy-800 transition">—</button>
          </td>`;
      }).join('');

      return `
        <tr class="hover:bg-slate-50/80 transition">
          <td class="px-3 py-2.5 text-center font-semibold text-slate-500">${idx + 1}</td>
          <td class="px-3 py-2.5 font-bold text-navy-900 whitespace-nowrap">
            <button type="button" onclick="openBureauInspectorModal('${escapeJs(uName)}')" class="hover:underline text-left">${escapeHtml(uName)}</button>
          </td>
          <td class="px-3 py-2.5 text-center">
            <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${doneCnt >= applicableCnt && applicableCnt > 0 ? 'bg-emerald-100 text-emerald-800' : (doneCnt > 0 ? 'bg-blue-100 text-navy-800' : 'bg-slate-100 text-slate-400')}">
              ${doneCnt} / ${applicableCnt}
            </span>
          </td>
          ${cells}
        </tr>`;
    }).join(''));

    setElHtml('projectMatrixFoot', `
      <tr class="bg-navy-50 text-navy-900 font-bold border-t-2 border-navy-600/30">
        <td colspan="3" class="px-3 py-2.5 text-right">รวมหน่วยที่รายงานแล้ว / เป้าหมาย</td>
        ${topics.map(t => {
          const st = formStatsMap[t.key].stats;
          return `
            <td class="px-2 py-2.5 text-center border-l border-navy-200/50">
              <span class="${st.isComplete ? 'text-emerald-700' : (st.doneCount > 0 ? 'text-navy-900' : 'text-slate-400')}">
                ${st.doneCount}/${st.totalTarget}
              </span>
            </td>`;
        }).join('')}
      </tr>`);
  }

  function renderProjectMissingPanel() {
    const topicKey = getElVal('projectMissingTopicSelect', '');
    if (!topicKey) return;

    const schema = getFormSchemaByKey(topicKey);
    const pk = (schema && schema.periodMode === 'SEMI_ANNUAL') ? getActiveProjectTrackerPeriodKey() : 'INIT';
    const stats = getFormCompletionStats(topicKey, pk);
    const sched = getFormScheduleObj(topicKey);

    let dueText = '-';
    if (sched.scheduleType === 'MONTHLY') dueText = `ทุกวันที่ ${sched.dayOfMonth || 10} ของเดือน`;
    else if (sched.scheduleType === 'SEMI_ANNUAL') dueText = formatThaiShortDateJS(pk === '12M' ? sched.dueDate12M : sched.dueDate6M);
    else if (sched.dueDate) dueText = formatThaiShortDateJS(sched.dueDate);
    setElText('projectSelectedDueBadge', `กำหนดส่ง: ${dueText}`);

    // นับจำนวนไฟล์แนบของแต่ละหน่วยในเอกสารที่เลือก เพื่อแยกพฤติกรรมการคลิกชิปสีเขียว
    const unitFileCounts = {};
    (STATE.files || []).forEach(f => {
      const bKey = String(f.bureauName || '').trim();
      const tKey = String(f.topicKey || '').trim();
      if (f.status === 'ไม่เกี่ยวข้อง' || !bKey || tKey !== topicKey) return;
      unitFileCounts[bKey] = (unitFileCounts[bKey] || 0) + 1;
    });

    const doneChips = stats.reportedUnits.map(u => {
      const fCnt = unitFileCounts[u] || 0;
      if (fCnt > 0) {
        return `<button type="button" onclick="openProjectCellFiles('${escapeJs(u)}','${escapeJs(topicKey)}')" title="คลิกเพื่อเปิดดูพรีวิวไฟล์ (${fCnt} ไฟล์) ในหน้าคัดแยกไฟล์" class="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-300 transition">✓ ${escapeHtml(u)} (${fCnt} ไฟล์)</button>`;
      }
      return `<button type="button" onclick="jumpToSummaryForm('${escapeJs(topicKey)}','${escapeJs(u)}','${escapeJs(pk)}')" title="ยังไม่มีไฟล์แนบ คลิกเพื่อเปิดหน้าสรุปตัวเลขและกรอกข้อมูล" class="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-300 transition">✓ ${escapeHtml(u)}</button>`;
    }).concat(stats.naUnits.map(u =>
      `<button type="button" onclick="jumpToSummaryForm('${escapeJs(topicKey)}','${escapeJs(u)}','${escapeJs(pk)}')" class="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-300 transition">⚪ ${escapeHtml(u)} (N/A)</button>`
    ));

    setElText('projectMissingSentCount', stats.doneCount);
    setElText('projectMissingPendCount', stats.pendingUnits.length);
    setElHtml('projectMissingSentChips', doneChips.length ? doneChips.join('') : '<span class="text-xs text-slate-400">ยังไม่มีหน่วยรายงานในเอกสารนี้</span>');
    setElHtml(
      'projectMissingPendChips',
      stats.pendingUnits.length
        ? stats.pendingUnits.map(u => `<button type="button" onclick="jumpToSummaryForm('${escapeJs(topicKey)}','${escapeJs(u)}','${escapeJs(pk)}')" class="px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-100 hover:bg-rose-200 text-rose-800 border border-rose-200 transition">${escapeHtml(u)}</button>`).join('')
        : '<span class="text-xs font-bold text-emerald-700">🎉 รายงานครบทุกหน่วยงานเป้าหมายแล้ว!</span>'
    );
  }

  function jumpToSummaryFromProjectMissing() {
    const topicKey = getElVal('projectMissingTopicSelect', '');
    if (!topicKey) return;
    const schema = getFormSchemaByKey(topicKey);
    const pk = (schema && schema.periodMode === 'SEMI_ANNUAL') ? getActiveProjectTrackerPeriodKey() : 'INIT';
    jumpToSummaryForm(topicKey, '', pk);
  }

  function copyProjectMissingForLine() {
    const topicKey = getElVal('projectMissingTopicSelect', '');
    if (!topicKey) return;
    const schema = getFormSchemaByKey(topicKey);
    const pk = (schema && schema.periodMode === 'SEMI_ANNUAL') ? getActiveProjectTrackerPeriodKey() : 'INIT';
    copyQuickLineReminder(topicKey, pk);
  }

  // ==========================================================================
  // 3. Modal 8: แก้ไขวันกำหนดส่งและระยะเวลาแจ้งเตือนล่วงหน้า (รองรับ MONTHLY)
  // ==========================================================================
  function openScheduleEditModal(formKey) {
    const modal = document.getElementById('scheduleEditModal');
    const schema = getFormSchemaByKey(formKey);
    if (!modal || !schema) return;

    const sched = getFormScheduleObj(formKey);
    const sType = sched.scheduleType || (
      schema.periodMode === 'SEMI_ANNUAL'
        ? 'SEMI_ANNUAL'
        : (schema.periodMode === 'MONTHLY'
          ? 'MONTHLY'
          : (schema.periodMode === 'WEEKLY' ? 'WEEKLY' : 'FIXED_DATE'))
    );

    setElVal('scheduleEditFormKey', formKey);
    setElVal('scheduleEditType', sType);
    setElText('scheduleEditFormLabel', `${schema.short} (${schema.docNo || formKey})`);

    const weeklyNotice = document.getElementById('scheduleEditWeeklyNotice');
    const monthlyWrap = document.getElementById('scheduleEditMonthlyWrap');
    const singleWrap = document.getElementById('scheduleEditSingleDateWrap');
    const semiWrap = document.getElementById('scheduleEditSemiDateWrap');

    if (weeklyNotice) weeklyNotice.classList.toggle('hidden', sType !== 'WEEKLY');
    if (monthlyWrap) monthlyWrap.classList.toggle('hidden', sType !== 'MONTHLY');
    if (singleWrap) singleWrap.classList.toggle('hidden', sType === 'WEEKLY' || sType === 'SEMI_ANNUAL' || sType === 'MONTHLY');
    if (semiWrap) semiWrap.classList.toggle('hidden', sType !== 'SEMI_ANNUAL');

    setElVal('scheduleEditDayOfMonth', sched.dayOfMonth || 15);
    setElVal('scheduleEditDueDate', sched.dueDate || '');
    setElVal('scheduleEditDueDate6M', sched.dueDate6M || '2027-04-03');
    setElVal('scheduleEditDueDate12M', sched.dueDate12M || '2027-10-02');
    setElVal('scheduleEditWarnDays', sched.warnDays != null ? sched.warnDays : 14);
    setElVal('scheduleEditNote', sched.note || '');

    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  function closeScheduleEditModal() {
    const modal = document.getElementById('scheduleEditModal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  function saveScheduleEditUI() {
    const formKey = getElVal('scheduleEditFormKey', '').trim();
    const scheduleType = getElVal('scheduleEditType', 'FIXED_DATE').trim();
    if (!formKey) return;

    const rawDom = Number(getElVal('scheduleEditDayOfMonth', '15')) || 15;
    if (scheduleType === 'MONTHLY' && (rawDom < 1 || rawDom > 31)) {
      showToast('กรุณาระบุวันที่ของเดือนระหว่าง 1 ถึง 31', 'error');
      return;
    }

    const payload = {
      formKey: formKey,
      scheduleType: scheduleType,
      dayOfMonth: scheduleType === 'MONTHLY' ? Math.round(rawDom) : 0,
      dueDate: scheduleType === 'MONTHLY' ? '' : getElVal('scheduleEditDueDate', '').trim(),
      dueDate6M: getElVal('scheduleEditDueDate6M', '').trim(),
      dueDate12M: getElVal('scheduleEditDueDate12M', '').trim(),
      warnDays: Math.max(0, Math.min(90, Number(getElVal('scheduleEditWarnDays', '14')) || 0)),
      note: getElVal('scheduleEditNote', '').trim()
    };

    const btn = document.getElementById('scheduleEditSaveBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'กำลังบันทึก...'; }

    if (IS_GAS) {
      google.script.run
        .withSuccessHandler(res => {
          if (btn) { btn.disabled = false; btn.textContent = '💾 บันทึกกำหนดส่ง'; }
          if (res && res.success) {
            if (res.formSchedules) STATE.formSchedules = res.formSchedules;
            closeScheduleEditModal();
            refreshAllViews();
            showToast(res.message || 'บันทึกกำหนดส่งเรียบร้อยแล้ว', 'success');
          } else {
            showToast('บันทึกกำหนดส่งไม่สำเร็จ: ' + (res && res.message ? res.message : ''), 'error');
          }
        })
        .withFailureHandler(err => {
          if (btn) { btn.disabled = false; btn.textContent = '💾 บันทึกกำหนดส่ง'; }
          showToast('เกิดข้อผิดพลาด: ' + err.message, 'error');
        })
        .saveFormSchedule(payload);
    } else {
      setTimeout(() => {
        if (btn) { btn.disabled = false; btn.textContent = '💾 บันทึกกำหนดส่ง'; }
        if (!STATE.formSchedules) STATE.formSchedules = {};
        STATE.formSchedules[formKey] = payload;
        closeScheduleEditModal();
        refreshAllViews();
        showToast('บันทึกกำหนดส่งเรียบร้อยแล้ว (โหมดทดสอบ)', 'success');
      }, 150);
    }
  }

  // ==========================================================================
  // 4. Modal 9: แผงเจาะลึกราย บช./หน่วย (Bureau Inspector + ทวงงานเฉพาะหน่วย)
  // ==========================================================================
  function openBureauInspectorModal(unitName) {
    const modal = document.getElementById('bureauInspectorModal');
    const body = document.getElementById('inspectorUnitBody');
    if (!modal || !body || !unitName) return;

    activeInspectorUnitName = unitName;
    const mode = getElVal('homeRadarModeSelect', 'ALL');
    const snap = getUnitReadinessSnapshot(unitName, mode);
    const unitFiles = (STATE.files || []).filter(f => f.bureauName === unitName && f.status !== 'ไม่เกี่ยวข้อง');

    setElText('inspectorUnitTitle', `🏛️ แผงสรุปสถานะการรายงาน: ${unitName}`);
    setElText('inspectorUnitSub', `ความคืบหน้า ${snap.done}/${snap.total} เรื่อง (${snap.pct}%) • ค้างส่ง ${snap.missing.length} เรื่อง • ไฟล์ในคลัง ${unitFiles.length} ไฟล์`);

    const missingHtml = snap.missing.length
      ? snap.missing.map(it => `
          <div class="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-rose-200 text-xs">
            <div class="min-w-0">
              <span class="font-bold text-rose-900">${escapeHtml(it.schema.short)}</span>
              <span class="ml-1.5 text-[10px] text-slate-500">(${it.periodKey === '12M' ? 'รอบ 12 เดือน' : (it.periodKey === '6M' ? 'รอบ 6 เดือน' : (it.schema.group === 'WEEKLY' ? 'งานประจำ' : 'ตั้งต้น'))})</span>
            </div>
            <button type="button" onclick="closeBureauInspectorModal(); jumpToSummaryForm('${escapeJs(it.formKey)}','${escapeJs(unitName)}','${escapeJs(it.periodKey)}')"
              class="px-2.5 py-1 rounded-lg bg-navy-700 hover:bg-navy-800 text-white text-[11px] font-bold shrink-0 transition">
              กรอก/เปิด &rarr;
            </button>
          </div>`).join('')
      : '<div class="p-4 text-center text-xs font-bold text-emerald-700 bg-emerald-50 rounded-xl border border-emerald-200">🎉 หน่วยนี้ส่งรายงานครบทุกเรื่องในมุมมองนี้แล้ว!</div>';

    const doneList = snap.items.filter(x => x.isDone);
    const doneHtml = doneList.length
      ? `<div class="flex flex-wrap gap-1.5">${doneList.map(it => `
          <button type="button" onclick="closeBureauInspectorModal(); jumpToSummaryForm('${escapeJs(it.formKey)}','${escapeJs(unitName)}','${escapeJs(it.periodKey)}')"
            class="px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${it.isNA ? 'bg-slate-100 text-slate-600 border-slate-300' : 'bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border-emerald-300'}">
            ${it.isNA ? '⚪' : '✓'} ${escapeHtml(it.schema.short)}${it.isNA ? ' (N/A)' : ''}
          </button>`).join('')}</div>`
      : '<p class="text-xs text-slate-400">ยังไม่มีรายการที่รายงานแล้ว</p>';

    body.innerHTML = `
      <div class="grid grid-cols-3 gap-2.5 text-center">
        <div class="bg-white rounded-xl border border-emerald-200 p-3">
          <p class="text-[11px] font-bold text-emerald-700">รายงานแล้ว / N/A</p>
          <p class="text-2xl font-extrabold text-emerald-600">${snap.done}</p>
        </div>
        <div class="bg-white rounded-xl border border-rose-200 p-3">
          <p class="text-[11px] font-bold text-rose-700">ยังค้างส่ง</p>
          <p class="text-2xl font-extrabold text-rose-600">${snap.missing.length}</p>
        </div>
        <div class="bg-white rounded-xl border border-blue-200 p-3">
          <p class="text-[11px] font-bold text-navy-800">ไฟล์ในระบบ</p>
          <p class="text-2xl font-extrabold text-navy-900">${unitFiles.length}</p>
        </div>
      </div>

      <div class="space-y-2">
        <h4 class="text-xs font-extrabold text-rose-800">⏳ รายการที่ยังค้างส่ง (${snap.missing.length} เรื่อง)</h4>
        <div class="space-y-1.5">${missingHtml}</div>
      </div>

      <div class="space-y-2">
        <h4 class="text-xs font-extrabold text-emerald-800">✅ รายการที่รายงานแล้ว / N/A (${doneList.length} เรื่อง)</h4>
        ${doneHtml}
      </div>`;

    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  function closeBureauInspectorModal() {
    const modal = document.getElementById('bureauInspectorModal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  /**
   * เปิดดูไฟล์ทั้งหมดของหน่วยงานที่กำลังตรวจสอบ (ป้องกันข้อมูลหายหากเปิดผ่าน Ctrl+K จากหน้าสรุปตัวเลข)
   */
  function openInspectorUnitFiles() {
    const u = activeInspectorUnitName;
    closeBureauInspectorModal();
    if (!u) return;

    const doOpenUnitFiles = () => {
      if (typeof toggleExecutivePresentationMode === 'function') {
        toggleExecutivePresentationMode(false);
      }
      openFilteredFiles(u, 'ALL', true);
    };

    if (STATE.activeTab === 'SUMMARY' && typeof guardUnsavedChanges === 'function') {
      guardUnsavedChanges(
        doOpenUnitFiles,
        `คุณมีการแก้ไขข้อมูลในหน้าสรุปตัวเลขที่ยังไม่ได้กดบันทึก ต้องการบันทึกก่อนเปิดดูไฟล์ของ ${u} หรือไม่?`
      );
    } else {
      doOpenUnitFiles();
    }
  }

  function copyBureauSpecificReminderForLine() {
    const u = activeInspectorUnitName;
    if (!u) return;
    const mode = getElVal('homeRadarModeSelect', 'ALL');
    const snap = getUnitReadinessSnapshot(u, mode);
    const todayThai = formatThaiShortDateJS(getTodayISOJS());

    const lines = [
      `📢 แจ้งติดตามสถานะการส่งรายงาน ชมส. 2570 — หน่วย ${u}`,
      `📅 ณ วันที่ ${todayThai} (ส่งแล้ว ${snap.done}/${snap.total} เรื่อง • ${snap.pct}%)`,
      `━━━━━━━━━━━━━━━━━━`
    ];
    if (snap.missing.length > 0) {
      lines.push(`⏳ รายการที่ยังค้างส่ง (${snap.missing.length} เรื่อง):`);
      snap.missing.forEach((it, idx) => {
        const pTxt = it.periodKey === '12M' ? ' [รอบ 12 เดือน]' : (it.periodKey === '6M' ? ' [รอบ 6 เดือน]' : '');
        lines.push(`${idx + 1}. ${it.schema.short}${pTxt}`);
      });
      lines.push(`รบกวน ${u} ตรวจสอบและส่งไฟล์รายงานที่ค้างเข้ากลุ่มด้วยครับ 🙏`);
    } else {
      lines.push(`🎉 ขอบคุณ ${u} ที่ส่งรายงานครบถ้วนเรียบร้อยแล้วครับ!`);
    }

    copyTextToClipboard(lines.join('\n'), `คัดลอกข้อความทวงงานเฉพาะ ${u} ส่ง LINE เรียบร้อยแล้ว!`);
  }

  // ==========================================================================
  // 5. Modal 10: ปรับกำหนดส่งยกชุด (Batch Schedule Control)
  // ==========================================================================
  function openBatchScheduleModal() {
    const modal = document.getElementById('batchScheduleModal');
    if (!modal) return;
    setElVal('batchSchedWarnDays', '');
    setElVal('batchSchedNote', '');
    onBatchScheduleGroupChange();
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  function closeBatchScheduleModal() {
    const modal = document.getElementById('batchScheduleModal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  function onBatchScheduleGroupChange() {
    const grp = getElVal('batchSchedGroup', 'SEMI_6M');
    const dateWrap = document.getElementById('batchSchedDateWrap');
    if (dateWrap) dateWrap.classList.toggle('hidden', grp === 'WEEKLY_WARN');

    const defaultDates = { SEMI_6M: '2027-04-03', SEMI_12M: '2027-10-02', PROJECT_SETUP: '2027-02-20' };
    if (defaultDates[grp]) setElVal('batchSchedNewDate', defaultDates[grp]);

    const hints = {
      SEMI_6M: 'จะอัปเดตวันกำหนดส่ง "รอบ 6 เดือน" ของเอกสาร 8, 10, 11-1, 11-2, 12.1, 12.2, 12.3, 13, 18-5 พร้อมกัน',
      SEMI_12M: 'จะอัปเดตวันกำหนดส่ง "รอบ 12 เดือน" ของเอกสาร 8, 10, 11-1, 11-2, 12.1, 12.2, 12.3, 13, 18-5 พร้อมกัน',
      PROJECT_SETUP: 'จะอัปเดตวันกำหนดส่งของเอกสารโครงการตั้งต้น 9 ฟอร์มที่ระบุวันที่ (ไม่ทับเอกสาร 7 รายเดือนทุกวันที่ 10)',
      WEEKLY_WARN: 'งานประจำ 7 ฟอร์ม (พฤหัสฯ และรายเดือนวันที่ 15) ปรับจำนวนวันแจ้งเตือนล่วงหน้าและหมายเหตุพร้อมกันได้'
    };
    setElText('batchSchedPreviewText', hints[grp] || '');
  }

  /**
   * ปุ่มซิงก์ตารางกำหนดส่งใน Google Sheets ให้ตรงตามหนังสือ ผอ. ที่ 0007.24/2097 ครบทั้ง 27 ฟอร์ม
   */
  function resetFormSchedulesTo2097UI() {
    const btn = document.getElementById('resetSched2097Btn');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ กำลังซิงก์...'; }

    if (IS_GAS) {
      google.script.run
        .withSuccessHandler(res => {
          if (btn) { btn.disabled = false; btn.textContent = '🔄 ซิงก์ตามหนังสือ 2097'; }
          if (res && res.success) {
            if (res.formSchedules) STATE.formSchedules = res.formSchedules;
            closeBatchScheduleModal();
            refreshAllViews();
            showToast(res.message || 'ซิงก์วันกำหนดส่งตรงตามหนังสือ 2097 เรียบร้อยแล้ว', 'success');
          } else {
            showToast(res && res.message ? res.message : 'ซิงก์กำหนดส่งไม่สำเร็จ', 'error');
          }
        })
        .withFailureHandler(err => {
          if (btn) { btn.disabled = false; btn.textContent = '🔄 ซิงก์ตามหนังสือ 2097'; }
          showToast('เกิดข้อผิดพลาด: ' + err.message, 'error');
        })
        .resetFormSchedulesTo2097();
    } else {
      setTimeout(() => {
        if (btn) { btn.disabled = false; btn.textContent = '🔄 ซิงก์ตามหนังสือ 2097'; }
        STATE.formSchedules = JSON.parse(JSON.stringify(DEFAULT_FORM_SCHEDULES_JS));
        closeBatchScheduleModal();
        refreshAllViews();
        showToast('ซิงก์ตารางกำหนดส่งทั้ง 27 ฟอร์มตรงตามหนังสือ 2097 เรียบร้อยแล้ว (โหมดทดสอบ)', 'success');
      }, 150);
    }
  }

  function saveBatchScheduleUI() {
    const targetGroup = getElVal('batchSchedGroup', 'SEMI_6M');
    const newDate = getElVal('batchSchedNewDate', '').trim();
    const warnRaw = getElVal('batchSchedWarnDays', '').trim();
    const note = getElVal('batchSchedNote', '').trim();

    if (targetGroup !== 'WEEKLY_WARN' && !newDate) {
      showToast('กรุณาเลือกวันกำหนดส่งใหม่', 'error');
      return;
    }
    if (targetGroup === 'WEEKLY_WARN' && !warnRaw && !note) {
      showToast('กรุณาระบุจำนวนวันเตือนล่วงหน้าหรือหมายเหตุ', 'error');
      return;
    }

    const payload = {
      targetGroup,
      newDate,
      warnDays: warnRaw !== '' ? Number(warnRaw) : '',
      note
    };

    const btn = document.getElementById('batchSchedSaveBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'กำลังบันทึก...'; }

    if (IS_GAS) {
      google.script.run
        .withSuccessHandler(res => {
          if (btn) { btn.disabled = false; btn.textContent = '💾 บันทึกปรับกำหนดส่งยกชุด'; }
          if (res && res.success) {
            if (res.formSchedules) STATE.formSchedules = res.formSchedules;
            closeBatchScheduleModal();
            refreshAllViews();
            showToast(res.message || 'ปรับกำหนดส่งยกชุดเรียบร้อยแล้ว', 'success');
          } else {
            showToast(res && res.message ? res.message : 'บันทึกไม่สำเร็จ', 'error');
          }
        })
        .withFailureHandler(err => {
          if (btn) { btn.disabled = false; btn.textContent = '💾 บันทึกปรับกำหนดส่งยกชุด'; }
          showToast('เกิดข้อผิดพลาด: ' + err.message, 'error');
        })
        .saveBatchFormSchedules(payload);
    } else {
      setTimeout(() => {
        if (btn) { btn.disabled = false; btn.textContent = '💾 บันทึกปรับกำหนดส่งยกชุด'; }
        ORDERED_ALL_FORM_KEYS.forEach(fk => {
          const sc = getFormSchemaByKey(fk);
          if (!sc) return;
          const match = (targetGroup === 'PROJECT_SETUP' && sc.group === 'PROJECT_SETUP' && sc.periodMode !== 'MONTHLY') ||
            ((targetGroup === 'SEMI_6M' || targetGroup === 'SEMI_12M') && sc.periodMode === 'SEMI_ANNUAL') ||
            (targetGroup === 'WEEKLY_WARN' && sc.group === 'WEEKLY');
          if (!match) return;
          const cur = getFormScheduleObj(fk);
          if (targetGroup === 'PROJECT_SETUP') cur.dueDate = newDate;
          if (targetGroup === 'SEMI_6M') cur.dueDate6M = newDate;
          if (targetGroup === 'SEMI_12M') cur.dueDate12M = newDate;
          if (warnRaw !== '') cur.warnDays = Number(warnRaw);
          if (note) cur.note = note;
          STATE.formSchedules[fk] = cur;
        });
        closeBatchScheduleModal();
        refreshAllViews();
        showToast('ปรับกำหนดส่งยกชุดเรียบร้อยแล้ว (โหมดทดสอบ)', 'success');
      }, 150);
    }
  }

  // ==========================================================================
  // 6. Modal 11: ค้นหาด่วน Command Palette (Ctrl + K)
  // ==========================================================================
  function openCommandPalette() {
    const modal = document.getElementById('commandPaletteModal');
    const inp = document.getElementById('cmdPaletteInput');
    if (!modal || !inp) return;
    inp.value = '';
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    onCommandPaletteInput('');
    setTimeout(() => inp.focus(), 40);
  }

  function closeCommandPalette() {
    const modal = document.getElementById('commandPaletteModal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  function onCommandPaletteInput(rawQuery) {
    const box = document.getElementById('cmdPaletteResults');
    if (!box) return;

    const q = normalizeThaiDigitsJS(String(rawQuery || '').trim()).toLowerCase();
    const results = [];

    // 1) ค้นหาแบบฟอร์มทั้ง 27 เรื่อง
    ORDERED_ALL_FORM_KEYS.forEach(fk => {
      const def = getFormSchemaByKey(fk);
      if (!def) return;
      const clue = (typeof FORM_REFERENCE_CLUES !== 'undefined' && FORM_REFERENCE_CLUES[fk]) ? FORM_REFERENCE_CLUES[fk] : {};
      const hay = normalizeThaiDigitsJS([fk, def.docNo, def.short, def.title, clue.hint || '', (clue.keywords || []).join(' ')].join(' ')).toLowerCase();
      if (!q || hay.includes(q)) {
        results.push({
          kind: 'FORM',
          icon: isFormPinned(fk) ? '⭐' : '📊',
          title: def.short,
          sub: def.title,
          badge: def.group === 'WEEKLY' ? 'งานประจำ' : (def.group === 'PROJECT_REPORT' ? 'รอบ 6/12 ด.' : 'โครงการฯ'),
          action: () => { closeCommandPalette(); jumpToSummaryForm(fk); }
        });
      }
    });

    // 2) ค้นหาหน่วยงาน (10 บช. + หน่วยพิเศษ)
    getAllRecognizedUnitsJS().forEach(uName => {
      const divs = (STATE.bureauDivisions && STATE.bureauDivisions[uName]) ? STATE.bureauDivisions[uName].join(' ') : '';
      const hay = normalizeThaiDigitsJS(uName + ' ' + divs).toLowerCase();
      if (q && hay.includes(q)) {
        results.push({
          kind: 'UNIT',
          icon: '🏛️',
          title: `แผงสถานะหน่วย ${uName}`,
          sub: 'ดูรายการส่งแล้ว/ค้างส่งทั้งหมด และคัดลอกข้อความทวงงานเฉพาะหน่วย',
          badge: 'หน่วยงาน',
          action: () => { closeCommandPalette(); openBureauInspectorModal(uName); }
        });
      }
    });

    // 3) ค้นหาไฟล์ในกล่องรับเข้า
    if (q) {
      (STATE.files || []).slice(0, 120).forEach(f => {
        const hay = normalizeThaiDigitsJS([f.recordId, f.fileName, f.senderName, f.bureauName, f.category].join(' ')).toLowerCase();
        if (hay.includes(q)) {
          results.push({
            kind: 'FILE',
            icon: '📄',
            title: f.fileName,
            sub: `${f.bureauName || 'ยังไม่ระบุหน่วย'} • ${f.category} • ${formatFileSizeKB(Number(f.fileSizeKB || 0))}`,
            badge: f.fileType || 'FILE',
            action: () => { closeCommandPalette(); openSingleFilePreview(f.recordId); }
          });
        }
      });
    }

    cmdPaletteItemsCache = results.slice(0, 18);
    if (!cmdPaletteItemsCache.length) {
      box.innerHTML = '<div class="p-6 text-center text-xs text-slate-400">ไม่พบแบบฟอร์ม หน่วยงาน หรือไฟล์ที่ตรงกับคำค้นหา</div>';
      return;
    }

    box.innerHTML = cmdPaletteItemsCache.map((item, idx) => `
      <button type="button" onclick="executeCommandPaletteItem(${idx})"
        class="w-full text-left px-4 py-2.5 hover:bg-blue-50 transition flex items-center justify-between gap-3">
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="text-base shrink-0">${item.icon}</span>
          <div class="min-w-0">
            <p class="text-xs sm:text-sm font-bold text-navy-900 truncate">${escapeHtml(item.title)}</p>
            <p class="text-[11px] text-slate-500 truncate">${escapeHtml(item.sub)}</p>
          </div>
        </div>
        <span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold shrink-0">${escapeHtml(item.badge)}</span>
      </button>`).join('');
  }

  function executeCommandPaletteItem(idx) {
    const item = cmdPaletteItemsCache[idx];
    if (item && typeof item.action === 'function') item.action();
  }

  function onCommandPaletteKeyDown(evt) {
    if (!evt) return;
    if (evt.key === 'Escape') { closeCommandPalette(); return; }
    if (evt.key === 'Enter' && cmdPaletteItemsCache.length > 0) {
      evt.preventDefault();
      executeCommandPaletteItem(0);
    }
  }

  // คีย์ลัด Ctrl + K / Cmd + K สำหรับเปิดค้นหาด่วนได้จากทุกหน้า
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && String(e.key || '').toLowerCase() === 'k') {
      e.preventDefault();
      const modal = document.getElementById('commandPaletteModal');
      if (modal && !modal.classList.contains('hidden')) closeCommandPalette();
      else openCommandPalette();
    } else if (e.key === 'Escape') {
      const modal = document.getElementById('commandPaletteModal');
      if (modal && !modal.classList.contains('hidden')) closeCommandPalette();
    }
  });

  // ==========================================================================
  // 7. Modal 12: ยืนยันลบไฟล์แบบปลอดภัย (ลบจาก Inbox + ย้ายลงถังขยะ Drive)
  // ==========================================================================
  function openDeleteFileConfirmModal(recordIdOpt) {
    const recId = String(recordIdOpt || STATE.selectedFileId || '').trim();
    const file = (STATE.files || []).find(f => f.recordId === recId);
    const modal = document.getElementById('deleteFileConfirmModal');
    if (!modal || !file) {
      showToast('ไม่พบไฟล์ที่ต้องการลบ', 'warning');
      return;
    }

    setElVal('deleteFileRecordId', file.recordId);
    setElText('deleteFileNameText', file.fileName);
    setElText('deleteFileMetaText', `${file.recordId} • โฟลเดอร์: ${file.category || '-'} • ขนาด ${formatFileSizeKB(Number(file.fileSizeKB || 0))}`);
    const chk = document.getElementById('deleteFileTrashDriveCheck');
    if (chk) chk.checked = true;

    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  function closeDeleteFileConfirmModal() {
    const modal = document.getElementById('deleteFileConfirmModal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  function confirmDeleteInboxFileUI() {
    const recordId = getElVal('deleteFileRecordId', '').trim();
    if (!recordId) return;
    const chk = document.getElementById('deleteFileTrashDriveCheck');
    const trashDriveFile = chk ? Boolean(chk.checked) : true;

    const btn = document.getElementById('deleteFileConfirmBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'กำลังลบไฟล์...'; }

    const finishDeleteLocal = (msg) => {
      if (btn) { btn.disabled = false; btn.textContent = '🗑️ ยืนยันลบไฟล์นี้'; }
      STATE.files = (STATE.files || []).filter(f => f.recordId !== recordId);
      if (STATE.selectedFileId === recordId) {
        STATE.selectedFileId = '';
        setElText('sorterMeta', 'เลือกไฟล์จากรายการฝั่งซ้าย');
        setElText('sorterTitle', 'ยังไม่ได้เลือกไฟล์');
        const topAct = document.getElementById('sorterTopActions');
        if (topAct) topAct.classList.add('hidden');
        const ctrl = document.getElementById('sorterControlsPanel');
        if (ctrl) ctrl.classList.add('hidden');
        const prev = document.getElementById('sorterTopicHeaderPreview');
        if (prev) prev.classList.add('hidden');
        const sBar = document.getElementById('previewSheetBar');
        if (sBar) sBar.classList.add('hidden');
        const body = document.getElementById('sorterPreviewBody');
        if (body) {
          body.className = 'h-[480px] sm:h-[560px] min-h-[400px] overflow-auto custom-scroll bg-slate-50/70 p-6 flex items-center justify-center';
          body.innerHTML = '<div class="text-center text-slate-400 space-y-2"><div class="text-4xl">🗑️</div><p class="text-sm font-semibold text-slate-500">ลบไฟล์เรียบร้อยแล้ว คลิกเลือกไฟล์อื่นฝั่งซ้ายเพื่อดูตัวอย่าง</p></div>';
        }
      }
      closeDeleteFileConfirmModal();
      refreshAllViews();
      showToast(msg || 'ลบไฟล์ออกจากระบบเรียบร้อยแล้ว', 'success');
    };

    if (IS_GAS) {
      google.script.run
        .withSuccessHandler(res => {
          if (res && res.success) {
            finishDeleteLocal(res.message);
          } else {
            if (btn) { btn.disabled = false; btn.textContent = '🗑️ ยืนยันลบไฟล์นี้'; }
            showToast(res && res.message ? res.message : 'ลบไฟล์ไม่สำเร็จ', 'error');
          }
        })
        .withFailureHandler(err => {
          if (btn) { btn.disabled = false; btn.textContent = '🗑️ ยืนยันลบไฟล์นี้'; }
          showToast('เกิดข้อผิดพลาด: ' + err.message, 'error');
        })
        .deleteInboxFile({ recordId, trashDriveFile });
    } else {
      setTimeout(() => {
        finishDeleteLocal('ลบไฟล์ออกจากระบบเรียบร้อยแล้ว (โหมดทดสอบ)');
      }, 150);
    }
  }
