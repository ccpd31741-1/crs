/**
 * ============================================================================
 * ระบบรวบรวมไฟล์และติดตามการรายงาน ชมส. ปีงบประมาณ พ.ศ. 2570
 * ไฟล์โมดูลเสริมที่ 14: JS_09_Enterprise_UI.js (แพ็กเกจ A+ + ระบบตรวจสุขภาพบอท & กู้คืนไฟล์)
 * หน้าที่:
 *   1. ควบคุม App Shell: Sidebar ฝั่งซ้ายพับได้ (จำค่าใน localStorage) และ Mobile Slide-over Drawer (< 1024px)
 *   2. อัปเดต Breadcrumb ด้านบน Topbar และแถบเรืองแสงเมนู Active (data-active="true") อัตโนมัติทุกครั้งที่สลับหน้า
 *   3. ควบคุมโหมด "สว่างคลีน (Daylight)" ↔ "ห้องประชุมมืด (War-Room Dark Mode)" ใน 1 คลิก
 *      พร้อมปรับสีฟอนต์ แกน เส้นกริด และคำอธิบายของกราฟ Chart.js ทุกใบให้อัตโนมัติ
 *   4. เอฟเฟกต์ตัวเลขวิ่งนุ่มนวล (KPI Count-Up Animation) สำหรับตัวเลขสำคัญบนหน้าแรก หน้างานประจำ และหน้าผู้บริหาร
 *      (ไม่ทำให้ข้อความต่อท้าย เช่น %, / 10 บช., ไฟล์, MB เพี้ยน และเคารพการตั้งค่าลดแอนิเมชันของระบบ)
 *   5. เรนเดอร์ไอคอน Vector (Lucide Icons) และเชื่อมการทำงานร่วมกับโค้ดเดิม JS_01–JS_08 แบบ 100% Zero-Breakage
 *   6. ระบบตรวจสอบสุขภาพ LINE Bot มุมล่าง Sidebar (Bot Health Monitor) + หน้าต่างกู้คืนไฟล์ที่พลาดซ้ำจาก LINE
 *      + ปุ่มทดสอบส่งอีเมลแจ้งเตือนไปยัง ccpd3174.1@gmail.com (สร้าง Modal อัตโนมัติ ไม่ต้องแก้ HTML)
 * ============================================================================
 */

(function () {
  'use strict';

  // คีย์เก็บค่าตั้งค่าเฉพาะเครื่องใน localStorage
  const STORAGE_KEYS = {
    SIDEBAR_COLLAPSED: 'crs2570_ui_sidebar_collapsed',
    WAR_ROOM_DARK: 'crs2570_ui_war_room_dark'
  };

  // ข้อมูลเส้นทาง Breadcrumb ของทั้ง 6 หน้าหลัก
  const TAB_META = {
    HOME: {
      group: 'ภาพรวมระบบ',
      title: 'ภาพรวม & กำหนดส่ง',
      sub: 'Command & Control Center'
    },
    TRACKER: {
      group: 'ติดตามการส่ง',
      title: 'งานประจำ (7 แบบฟอร์ม)',
      sub: 'วงรอบวันพฤหัสบดี ±3 วัน'
    },
    PROJECTS: {
      group: 'ติดตามการส่ง',
      title: 'โครงการ ชมส. 2570 (19 แบบฟอร์ม)',
      sub: 'จัดตั้ง / อบรม / รอบ 6–12 เดือน'
    },
    FILES: {
      group: 'ปฏิบัติการข้อมูล',
      title: 'คัดแยกไฟล์ & พรีวิว Excel สด',
      sub: 'LINE Bot Inbox & Drive Vault'
    },
    SUMMARY: {
      group: 'ปฏิบัติการข้อมูล',
      title: 'สรุปตัวเลข & แดชบอร์ดกราฟ',
      sub: 'ครบ 27 แบบฟอร์มมาตรฐาน'
    },
    EXECUTIVE: {
      group: 'ผู้บังคับบัญชา',
      title: 'แดชบอร์ดนำเสนอผู้บริหาร',
      sub: 'Executive War-Room Briefing'
    }
  };

  // รายการ ID ของตัวเลข KPI ที่รองรับเอฟเฟกต์ตัวเลขวิ่ง (KPI Count-Up)
  const KPI_IDS_BY_TAB = {
    HOME: [
      'homeWeeklyPctText',
      'homeProjectPctText',
      'homeKpiUrgent',
      'homeKpiSoon',
      'homeKpiDone',
      'homeKpiPendingFiles',
      'homeVaultTotalFiles',
      'homeVaultTotalSize',
      'homeVaultLineCount',
      'homeVaultManualCount'
    ],
    TRACKER: [
      'kpiTotalFiles',
      'kpiUnsorted',
      'kpiTopicSubmitted',
      'kpiTopicPending'
    ]
  };

  // สถานะภายในของโมดูล Enterprise UI
  const UI_STATE = {
    initialized: false,
    currentTab: 'HOME',
    isDark: false,
    isCollapsed: false,
    isDrawerOpen: false,
    iconRefreshTimer: null,
    chartSyncTimer: null,
    activeFrames: new WeakMap(),
    lastKnownValues: new WeakMap(),
    lastWrittenFrame: new WeakMap(),
    // สถานะระบบตรวจสอบสุขภาพ LINE Bot & กู้คืนไฟล์
    botHealth: null,
    botHealthLoading: false,
    botHealthPollTimer: null,
    botHealthModalMounted: false,
    botHealthBusyMsgId: ''
  };

  // ==========================================================================
  // 1. ตัวช่วยอ่าน/เขียน localStorage และตรวจระบบอย่างปลอดภัย
  // ==========================================================================
  function safeStorageGet(key, fallback) {
    try {
      const val = localStorage.getItem(key);
      return val !== null ? val : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function safeStorageSet(key, val) {
    try {
      localStorage.setItem(key, String(val));
    } catch (e) {}
  }

  function prefersReducedMotion() {
    try {
      return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) {
      return false;
    }
  }

  function isMobileViewport() {
    return window.innerWidth < 1024;
  }

  // ==========================================================================
  // 2. ตัวเรนเดอร์ไอคอน Vector (Lucide Icons) แบบ Debounce เพื่อความลื่น
  // ==========================================================================
  function renderLucideIconsNow() {
    try {
      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons({
          attrs: {
            'stroke-width': 2
          }
        });
      }
    } catch (err) {
      console.warn('[EnterpriseUI] lucide.createIcons warning:', err);
    }
  }

  function scheduleLucideRefresh(delayMs) {
    clearTimeout(UI_STATE.iconRefreshTimer);
    UI_STATE.iconRefreshTimer = setTimeout(renderLucideIconsNow, delayMs || 40);
  }

  // ==========================================================================
  // 3. ควบคุม Sidebar พับได้ (Desktop) และ Slide-over Drawer (Mobile / Tablet)
  // ==========================================================================
  function applySidebarCollapsedState(collapsed, persist) {
    UI_STATE.isCollapsed = Boolean(collapsed);
    document.body.classList.toggle('sidebar-collapsed', UI_STATE.isCollapsed);

    const btn = document.getElementById('sidebarCollapseBtn');
    if (btn) {
      btn.setAttribute('aria-expanded', UI_STATE.isCollapsed ? 'false' : 'true');
      btn.title = UI_STATE.isCollapsed ? 'กางแถบเมนูด้านซ้าย' : 'พับแถบเมนูด้านซ้ายเพื่อให้ตารางกว้างเต็มจอ';
    }

    if (persist) {
      safeStorageSet(STORAGE_KEYS.SIDEBAR_COLLAPSED, UI_STATE.isCollapsed ? '1' : '0');
    }

    // แจ้ง Chart.js ปรับขนาดกราฟใหม่หลัง Sidebar ขยับความกว้างเสร็จ
    setTimeout(resizeActiveChartsSafely, 280);
  }

  function toggleAppSidebarCollapse() {
    if (isMobileViewport()) {
      toggleMobileSidebarDrawer();
      return;
    }
    applySidebarCollapsedState(!UI_STATE.isCollapsed, true);
  }

  function openMobileSidebarDrawer() {
    UI_STATE.isDrawerOpen = true;
    document.body.classList.add('mobile-drawer-open');
    const btn = document.getElementById('mobileMenuBtn');
    if (btn) btn.setAttribute('aria-expanded', 'true');
  }

  function closeMobileSidebarDrawer() {
    UI_STATE.isDrawerOpen = false;
    document.body.classList.remove('mobile-drawer-open');
    const btn = document.getElementById('mobileMenuBtn');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  function toggleMobileSidebarDrawer() {
    if (UI_STATE.isDrawerOpen) closeMobileSidebarDrawer();
    else openMobileSidebarDrawer();
  }

  // ==========================================================================
  // 4. โหมดสว่างคลีน ↔ โหมดห้องประชุมมืด (War-Room Dark Mode + Chart.js Sync)
  // ==========================================================================
  function updateThemeToggleButtonUI() {
    const btn = document.getElementById('themeToggleBtn');
    const iconSlot = document.getElementById('themeToggleIcon');
    const labelEl = document.getElementById('themeToggleLabel');

    if (btn) {
      btn.setAttribute('aria-pressed', UI_STATE.isDark ? 'true' : 'false');
      btn.title = UI_STATE.isDark
        ? 'สลับกลับเป็นโหมดสว่างคลีน (Daylight Clean)'
        : 'สลับเป็นโหมดห้องประชุมมืด (Executive War-Room Dark)';

      if (UI_STATE.isDark) {
        btn.className = 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 border border-amber-300/40 transition';
      } else {
        btn.className = 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-navy-50 text-slate-700 hover:text-navy-900 border border-slate-200 transition';
      }
    }

    if (iconSlot) {
      iconSlot.innerHTML = UI_STATE.isDark
        ? '<i data-lucide="sun" class="w-4 h-4 text-amber-300"></i>'
        : '<i data-lucide="moon-star" class="w-4 h-4 text-navy-700"></i>';
    }

    if (labelEl) {
      labelEl.textContent = UI_STATE.isDark ? 'โหมดสว่าง' : 'โหมดมืด';
    }

    scheduleLucideRefresh(10);
  }

  /**
   * ปรับค่าสีฟอนต์ เส้นกริด และคำอธิบายของกราฟ Chart.js ทุกใบให้คมชัดตามธีมสว่าง/มืด
   */
  function syncChartsWithTheme() {
    try {
      if (typeof Chart === 'undefined') return;

      const textColor = UI_STATE.isDark ? '#cbd5e1' : '#334155';
      const mutedTextColor = UI_STATE.isDark ? '#94a3b8' : '#64748b';
      const gridColor = UI_STATE.isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(148, 163, 184, 0.22)';
      const borderColor = UI_STATE.isDark ? 'rgba(148, 163, 184, 0.22)' : 'rgba(203, 213, 225, 0.8)';

      // อัปเดตค่า Default เพื่อให้กราฟที่ถูกสร้างใหม่ในอนาคตได้สีตรงธีมทันที
      if (Chart.defaults) {
        Chart.defaults.color = textColor;
        Chart.defaults.borderColor = gridColor;
        if (Chart.defaults.font) {
          Chart.defaults.font.family = "'IBM Plex Sans Thai', 'Inter', 'Sarabun', sans-serif";
        }
      }

      // อัปเดตกราฟทุกใบที่กำลังแสดงผลอยู่บนหน้าจอ
      const instances = Chart.instances ? Object.values(Chart.instances) : [];
      instances.forEach(function (chart) {
        if (!chart || !chart.options) return;
        chart.options.color = textColor;

        if (chart.options.plugins) {
          if (chart.options.plugins.legend && chart.options.plugins.legend.labels) {
            chart.options.plugins.legend.labels.color = textColor;
          }
          if (chart.options.plugins.title) {
            chart.options.plugins.title.color = textColor;
          }
        }

        if (chart.options.scales) {
          Object.keys(chart.options.scales).forEach(function (axisKey) {
            const scale = chart.options.scales[axisKey];
            if (!scale) return;
            if (!scale.ticks) scale.ticks = {};
            scale.ticks.color = mutedTextColor;
            if (!scale.grid) scale.grid = {};
            scale.grid.color = gridColor;
            if (scale.border) scale.border.color = borderColor;
            if (scale.title) scale.title.color = textColor;
          });
        }

        try {
          chart.update('none');
        } catch (e) {}
      });
    } catch (err) {
      console.warn('[EnterpriseUI] syncChartsWithTheme warning:', err);
    }
  }

  function scheduleChartThemeSync(delayMs) {
    clearTimeout(UI_STATE.chartSyncTimer);
    UI_STATE.chartSyncTimer = setTimeout(syncChartsWithTheme, delayMs || 120);
  }

  function resizeActiveChartsSafely() {
    try {
      if (typeof Chart === 'undefined' || !Chart.instances) return;
      Object.values(Chart.instances).forEach(function (chart) {
        if (chart && typeof chart.resize === 'function') {
          chart.resize();
        }
      });
    } catch (e) {}
  }

  function applyWarRoomDarkMode(isDark, persist) {
    UI_STATE.isDark = Boolean(isDark);
    document.body.classList.toggle('war-room-dark', UI_STATE.isDark);
    updateThemeToggleButtonUI();
    scheduleChartThemeSync(60);

    if (persist) {
      safeStorageSet(STORAGE_KEYS.WAR_ROOM_DARK, UI_STATE.isDark ? '1' : '0');
    }
  }

  function toggleWarRoomDarkMode(forceDarkOpt) {
    const nextDark = (typeof forceDarkOpt === 'boolean') ? forceDarkOpt : !UI_STATE.isDark;
    applyWarRoomDarkMode(nextDark, true);
    try {
      if (typeof showToast === 'function') {
        showToast(
          nextDark ? 'เปิดโหมดห้องประชุมมืด (War-Room Dark) แล้ว' : 'สลับกลับเป็นโหมดสว่างคลีน (Daylight) แล้ว',
          'info'
        );
      }
    } catch (e) {}
  }

  // ==========================================================================
  // 5. ซิงก์แท็บปัจจุบัน, แถบ Active ใน Sidebar และ Breadcrumb อัตโนมัติ
  // ==========================================================================
  function detectVisibleTabFromDom() {
    const tabKeys = ['HOME', 'TRACKER', 'PROJECTS', 'FILES', 'SUMMARY', 'EXECUTIVE'];
    for (let i = 0; i < tabKeys.length; i++) {
      const sec = document.getElementById('view-' + tabKeys[i]);
      if (sec && !sec.classList.contains('hidden')) {
        return tabKeys[i];
      }
    }
    try {
      if (typeof STATE !== 'undefined' && STATE && STATE.activeTab) {
        return STATE.activeTab;
      }
    } catch (e) {}
    return 'HOME';
  }

  function syncActiveTabUI(explicitTabKey, shouldReplayKpis) {
    const tabKey = explicitTabKey || detectVisibleTabFromDom();
    const tabChanged = (tabKey !== UI_STATE.currentTab);
    UI_STATE.currentTab = tabKey;

    // 1) อัปเดตสถานะ data-active="true" ของปุ่มเมนูใน Sidebar
    document.querySelectorAll('#appSidebar .nav-tab-btn').forEach(function (btn) {
      const isAct = (btn.id === 'tabBtn-' + tabKey);
      btn.setAttribute('data-active', isAct ? 'true' : 'false');
    });

    // 2) อัปเดต Breadcrumb บน Frosted Topbar
    const meta = TAB_META[tabKey] || TAB_META.HOME;
    const grpEl = document.getElementById('topbarBreadcrumbGroup');
    const pageEl = document.getElementById('topbarBreadcrumbPage');
    if (grpEl) grpEl.textContent = meta.group;
    if (pageEl) pageEl.textContent = meta.title;

    // 3) ปิด Mobile Drawer อัตโนมัติเมื่อเลือกเปลี่ยนหน้า
    if (tabChanged && UI_STATE.isDrawerOpen) {
      closeMobileSidebarDrawer();
    }

    // 4) ซิงก์สีกราฟเมื่อสลับเข้าหน้า SUMMARY หรือ EXECUTIVE (โดยเฉพาะตอนเปิดโหมดมืด)
    if (tabKey === 'SUMMARY' || tabKey === 'EXECUTIVE') {
      scheduleChartThemeSync(160);
      setTimeout(syncChartsWithTheme, 480);
    }

    // 5) เล่นเอฟเฟกต์ตัวเลขวิ่ง (KPI Count-Up) เมื่อเปิดเข้าหน้านั้น
    if (shouldReplayKpis || tabChanged) {
      setTimeout(function () {
        replayKpisForTab(tabKey);
      }, 60);
    }
  }

  /**
   * ครอบฟังก์ชัน switchTab เดิมอย่างปลอดภัย (ไม่ทำลายลอจิกเดิมหรือ Unsaved Guard)
   */
  function hookExistingTabAndDataFunctions() {
    if (typeof window.switchTab === 'function' && !window.switchTab._crsEnterpriseWrapped) {
      const origSwitchTab = window.switchTab;
      const wrapped = function (tabName) {
        const res = origSwitchTab.apply(this, arguments);
        setTimeout(function () {
          syncActiveTabUI(null, true);
        }, 30);
        return res;
      };
      wrapped._crsEnterpriseWrapped = true;
      window.switchTab = wrapped;
    }

    // สังเกตการเปลี่ยนคลาส hidden ของ <section id="view-*"> เพื่อรองรับการสลับหน้าจากโค้ดทุกจุด
    const tabKeys = ['HOME', 'TRACKER', 'PROJECTS', 'FILES', 'SUMMARY', 'EXECUTIVE'];
    const viewObserver = new MutationObserver(function () {
      const visibleTab = detectVisibleTabFromDom();
      if (visibleTab !== UI_STATE.currentTab) {
        syncActiveTabUI(visibleTab, true);
      }
    });

    tabKeys.forEach(function (tk) {
      const el = document.getElementById('view-' + tk);
      if (el) {
        viewObserver.observe(el, { attributes: true, attributeFilter: ['class'] });
      }
    });
  }

  // ==========================================================================
  // 6. เอฟเฟกต์ตัวเลขวิ่งนุ่มนวล (KPI Count-Up Engine)
  // ==========================================================================

  /**
   * แยกข้อความ KPI เป็น 3 ส่วน: คำนำหน้า + ตัวเลขหลักตัวแรก + ข้อความต่อท้าย
   * ตัวอย่าง: "84%" -> { prefix: "", num: 84, decimals: 0, useComma: false, suffix: "%" }
   *          "1,250 ไฟล์" -> { prefix: "", num: 1250, decimals: 0, useComma: true, suffix: " ไฟล์" }
   *          "4 / 10 บช." -> { prefix: "", num: 4, decimals: 0, useComma: false, suffix: " / 10 บช." }
   */
  function parseKpiText(rawText) {
    const str = String(rawText == null ? '' : rawText).trim();
    if (!str) return null;
    const m = str.match(/^([^\d-]*)(-?\d{1,3}(?:,\d{3})+|-?\d+)(?:\.(\d+))?(.*)$/);
    if (!m) return null;

    const intPart = m[2];
    const decPart = m[3] || '';
    const numStr = intPart.replace(/,/g, '') + (decPart ? '.' + decPart : '');
    const numVal = Number(numStr);
    if (!isFinite(numVal)) return null;

    return {
      raw: str,
      prefix: m[1] || '',
      num: numVal,
      decimals: decPart.length,
      useComma: intPart.indexOf(',') !== -1 || Math.abs(numVal) >= 1000,
      suffix: m[4] || ''
    };
  }

  function formatAnimatedNumber(val, parsed) {
    let formatted;
    if (parsed.decimals > 0) {
      formatted = val.toLocaleString('en-US', {
        minimumFractionDigits: parsed.decimals,
        maximumFractionDigits: parsed.decimals,
        useGrouping: parsed.useComma
      });
    } else {
      const rounded = Math.round(val);
      formatted = parsed.useComma
        ? rounded.toLocaleString('en-US')
        : String(rounded);
    }
    return parsed.prefix + formatted + parsed.suffix;
  }

  /**
   * สั่งรันตัวเลขวิ่งจาก startVal -> endVal แบบ easeOutCubic (ลื่น 60fps และคืนค่าข้อความต้นฉบับเป๊ะเมื่อจบ)
   */
  function animateKpiElement(el, startValOpt) {
    if (!el) return;
    const finalText = String(el.textContent || '').trim();
    const parsed = parseKpiText(finalText);
    if (!parsed) return;

    const prevNum = UI_STATE.lastKnownValues.has(el) ? UI_STATE.lastKnownValues.get(el) : 0;
    const startVal = (typeof startValOpt === 'number') ? startValOpt : prevNum;
    const endVal = parsed.num;

    UI_STATE.lastKnownValues.set(el, endVal);

    // หากค่าเป็น 0 เหมือนเดิม หรือผู้ใช้เปิดโหมดลดแอนิเมชัน ไม่ต้องวิ่ง
    if (prefersReducedMotion() || Math.abs(endVal - startVal) < 0.0001) {
      return;
    }

    // ยกเลิกเฟรมเก่าของ element นี้หากกำลังวิ่งค้างอยู่
    const oldRaf = UI_STATE.activeFrames.get(el);
    if (oldRaf) cancelAnimationFrame(oldRaf);

    const duration = Math.min(760, Math.max(360, 420 + Math.log10(Math.abs(endVal - startVal) + 1) * 110));
    const startTime = performance.now();

    function step(now) {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // easeOutCubic: ออกตัวไวแล้วชะลอจอดนุ่มนวล
      const eased = 1 - Math.pow(1 - progress, 3);
      const currentVal = startVal + (endVal - startVal) * eased;

      if (progress < 1) {
        const frameText = formatAnimatedNumber(currentVal, parsed);
        UI_STATE.lastWrittenFrame.set(el, frameText);
        el.textContent = frameText;
        const rafId = requestAnimationFrame(step);
        UI_STATE.activeFrames.set(el, rafId);
      } else {
        UI_STATE.activeFrames.delete(el);
        UI_STATE.lastWrittenFrame.set(el, parsed.raw);
        el.textContent = parsed.raw;
      }
    }

    const firstRaf = requestAnimationFrame(step);
    UI_STATE.activeFrames.set(el, firstRaf);
  }

  /**
   * สั่งให้ตัวเลข KPI ในหน้าที่กำลังเปิดอยู่วิ่งนับจาก 0 ขึ้นไปยังค่าจริง
   */
  function replayKpisForTab(tabKey) {
    const ids = KPI_IDS_BY_TAB[tabKey];
    if (Array.isArray(ids)) {
      ids.forEach(function (id) {
        const el = document.getElementById(id);
        if (!el) return;
        const parsed = parseKpiText(el.textContent);
        if (parsed && parsed.num !== 0) {
          animateKpiElement(el, 0);
        }
      });
    }

    // สำหรับหน้าผู้บริหาร (#execHeroKpiGrid) วิ่งตัวเลขในการ์ด Hero KPI ทุกใบ
    if (tabKey === 'EXECUTIVE') {
      animateExecHeroKpis();
    }
  }

  function animateExecHeroKpis() {
    const grid = document.getElementById('execHeroKpiGrid');
    if (!grid) return;
    const candidates = grid.querySelectorAll('.text-2xl, .text-3xl');
    candidates.forEach(function (el) {
      if (el.children.length > 0) return;
      const parsed = parseKpiText(el.textContent);
      if (parsed && parsed.num !== 0) {
        animateKpiElement(el, 0);
      }
    });
  }

  /**
   * ติดตั้ง MutationObserver เฝ้าดูการอัปเดตตัวเลข KPI จากเซิร์ฟเวอร์ (เช่น เมื่อ loadAppData เสร็จ)
   */
  function setupKpiObservers() {
    const allTrackedIds = [].concat(KPI_IDS_BY_TAB.HOME, KPI_IDS_BY_TAB.TRACKER);

    allTrackedIds.forEach(function (id) {
      const el = document.getElementById(id);
      if (!el) return;

      const obs = new MutationObserver(function () {
        const currentText = String(el.textContent || '').trim();
        // ข้ามหากเป็นการเขียนเฟรมจากตัวแอนิเมชันของเราเอง
        if (UI_STATE.lastWrittenFrame.get(el) === currentText) {
          return;
        }
        animateKpiElement(el);
      });

      obs.observe(el, { characterData: true, childList: true, subtree: true });
    });

    // เฝ้าดูหน้าผู้บริหาร (#execHeroKpiGrid) เมื่อมีการเปลี่ยนตัวกรอง/หน่วย/รอบ 6–12 เดือน
    const execGrid = document.getElementById('execHeroKpiGrid');
    if (execGrid) {
      let execTimer = null;
      const execObs = new MutationObserver(function (mutations) {
        let addedNodes = false;
        for (let i = 0; i < mutations.length; i++) {
          if (mutations[i].addedNodes && mutations[i].addedNodes.length > 0) {
            addedNodes = true;
            break;
          }
        }
        if (addedNodes) {
          clearTimeout(execTimer);
          execTimer = setTimeout(function () {
            animateExecHeroKpis();
            scheduleChartThemeSync(120);
          }, 50);
        }
      });
      execObs.observe(execGrid, { childList: true });
    }

    // เฝ้าดูกราฟหน้า 5 (#summaryDashboardSection) เพื่อให้สีกราฟตรงธีมมืดเสมอเวลาเปลี่ยนแบบฟอร์ม
    const sumChartSec = document.getElementById('summaryDashboardSection');
    if (sumChartSec) {
      const sumObs = new MutationObserver(function () {
        if (UI_STATE.isDark) scheduleChartThemeSync(160);
      });
      sumObs.observe(sumChartSec, { childList: true, subtree: true });
    }
  }

  // ==========================================================================
  // 7. คีย์ลัดและเหตุการณ์ระดับหน้าต่าง (ESC ปิด Drawer, ปรับขนาดจอ)
  // ==========================================================================
  function bindGlobalEnterpriseEvents() {
    // ปิด Mobile Drawer เมื่อกดปุ่ม ESC
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && UI_STATE.isDrawerOpen) {
        closeMobileSidebarDrawer();
      }
      // คีย์ลัด Alt + B สำหรับพับ/กาง Sidebar บนเดสก์ท็อปอย่างรวดเร็ว
      if (e.altKey && String(e.key || '').toLowerCase() === 'b') {
        const tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
        if (tag !== 'input' && tag !== 'textarea' && tag !== 'select') {
          e.preventDefault();
          toggleAppSidebarCollapse();
        }
      }
    });

    // ปิด Mobile Drawer อัตโนมัติหากขยายหน้าจอกลับเป็นขนาดเดสก์ท็อป
    window.addEventListener('resize', function () {
      if (!isMobileViewport() && UI_STATE.isDrawerOpen) {
        closeMobileSidebarDrawer();
      }
    });

    // อัปเดตเวลาซิงก์ล่าสุดที่ด้านล่าง Sidebar เมื่อกดรีเฟรช
    const topRefreshBtn = document.getElementById('topbarRefreshBtn');
    if (topRefreshBtn) {
      topRefreshBtn.addEventListener('click', updateSidebarSyncTimestamp);
    }
  }

  function updateSidebarSyncTimestamp() {
    const el = document.getElementById('sidebarSyncStatusText');
    if (!el) return;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    el.textContent = 'เชื่อมต่อปกติ • ' + hh + ':' + mm;
  }

  // ==========================================================================
  // 8. เริ่มต้นการทำงานทั้งหมด (Bootstrap)
  // ==========================================================================
  // 7. คีย์ลัดและเหตุการณ์ระดับหน้าต่าง (ESC ปิด Drawer/Modal, ปรับขนาดจอ)
  // ==========================================================================
  function bindGlobalEnterpriseEvents() {
    // ปิด Mobile Drawer หรือ Bot Health Modal เมื่อกดปุ่ม ESC
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        const botModal = document.getElementById('botHealthModal');
        if (botModal && !botModal.classList.contains('hidden')) {
          closeBotHealthModal();
          return;
        }
        if (UI_STATE.isDrawerOpen) {
          closeMobileSidebarDrawer();
        }
      }
      // คีย์ลัด Alt + B สำหรับพับ/กาง Sidebar บนเดสก์ท็อปอย่างรวดเร็ว
      if (e.altKey && String(e.key || '').toLowerCase() === 'b') {
        const tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
        if (tag !== 'input' && tag !== 'textarea' && tag !== 'select') {
          e.preventDefault();
          toggleAppSidebarCollapse();
        }
      }
    });

    // ปิด Mobile Drawer อัตโนมัติหากขยายหน้าจอกลับเป็นขนาดเดสก์ท็อป
    window.addEventListener('resize', function () {
      if (!isMobileViewport() && UI_STATE.isDrawerOpen) {
        closeMobileSidebarDrawer();
      }
    });

    // อัปเดตเวลาซิงก์ล่าสุดและเช็กสุขภาพ LINE Bot ใหม่เมื่อกดปุ่มรีเฟรชด้านบน
    const topRefreshBtn = document.getElementById('topbarRefreshBtn');
    if (topRefreshBtn) {
      topRefreshBtn.addEventListener('click', function () {
        updateSidebarSyncTimestamp();
        fetchBotHealthStatus(true);
      });
    }
  }

  function updateSidebarSyncTimestamp() {
    const el = document.getElementById('sidebarSyncStatusText');
    if (!el) return;
    // หากตรวจพบไฟล์พลาดอยู่ ให้คงข้อความแจ้งเตือนสีแดงไว้ ไม่ให้เวลาซิงก์มาทับ
    if (UI_STATE.botHealth && UI_STATE.botHealth.failedCount > 0) {
      return;
    }
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    el.textContent = 'เชื่อมต่อปกติ • ' + hh + ':' + mm;
  }

  // ==========================================================================
  // 7B. ระบบตรวจสอบสุขภาพ LINE Bot + หน้าต่างกู้คืนไฟล์ตกหล่น + ทดสอบส่งอีเมล
  // ==========================================================================
  function escHtmlSafe(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function canCallGasServer() {
    try {
      if (typeof IS_GAS !== 'undefined') return Boolean(IS_GAS);
    } catch (e) {}
    return Boolean(window.google && window.google.script && window.google.script.run);
  }

  function showBotToast(msg, type) {
    try {
      if (typeof showToast === 'function') {
        showToast(msg, type || 'info');
        return;
      }
    } catch (e) {}
    console.log('[BotHealth]', msg);
  }

  /**
   * แปลงแถบสถานะมุมล่างซ้ายของ Sidebar ให้คลิกเปิดแผงสุขภาพ LINE Bot ได้ทันที
   */
  function enhanceSidebarBotHealthCard() {
    const statusTextEl = document.getElementById('sidebarSyncStatusText');
    if (!statusTextEl) return;

    const cardEl = statusTextEl.closest('.rounded-xl');
    if (!cardEl || cardEl.dataset.botHealthBound === '1') return;

    cardEl.dataset.botHealthBound = '1';
    cardEl.id = 'sidebarBotHealthCard';
    cardEl.setAttribute('role', 'button');
    cardEl.setAttribute('tabindex', '0');
    cardEl.title = 'คลิกเพื่อตรวจสอบสถานะ LINE Bot, ดูประวัติรับไฟล์, กู้คืนไฟล์ที่พลาด และทดสอบแจ้งเตือนอีเมล';
    cardEl.classList.add('cursor-pointer', 'hover:bg-white/10', 'transition');

    // ผูก id ให้จุดไฟและข้อความบรรทัดรองเพื่ออัปเดตได้แม่นยำ
    const dotEl = cardEl.querySelector('.status-dot-live');
    if (dotEl && !dotEl.id) dotEl.id = 'sidebarBotHealthDot';

    const subEl = statusTextEl.nextElementSibling;
    if (subEl && !subEl.id) subEl.id = 'sidebarBotHealthSub';

    cardEl.addEventListener('click', function () {
      openBotHealthModal();
    });
    cardEl.addEventListener('keydown', function (evt) {
      if (evt.key === 'Enter' || evt.key === ' ') {
        evt.preventDefault();
        openBotHealthModal();
      }
    });
  }

  /**
   * อัปเดตสีไฟและข้อความบนการ์ดสถานะมุมล่างซ้ายของ Sidebar ตามผลตรวจสอบล่าสุด
   */
  function updateSidebarBotHealthCard() {
    enhanceSidebarBotHealthCard();

    const cardEl = document.getElementById('sidebarBotHealthCard');
    const dotEl = document.getElementById('sidebarBotHealthDot');
    const titleEl = document.getElementById('sidebarSyncStatusText');
    const subEl = document.getElementById('sidebarBotHealthSub');
    if (!cardEl || !titleEl) return;

    const health = UI_STATE.botHealth;
    if (!health || health.success === false) {
      return;
    }

    const failedCnt = Number(health.failedCount || 0) || 0;
    const totalCnt = Number(health.totalReceived || 0) || 0;
    const todayCnt = Number(health.todayCount || 0) || 0;

    if (failedCnt > 0) {
      cardEl.classList.remove('bg-white/5', 'border-white/10');
      cardEl.classList.add('bg-rose-500/20', 'border-rose-400/60');
      cardEl.title = '⚠️ พบไฟล์ที่ LINE Bot รับไม่สำเร็จ ' + failedCnt + ' รายการ — คลิกเพื่อดูสาเหตุและกดดึงไฟล์ซ้ำ';

      if (dotEl) {
        dotEl.style.background = '#f43f5e';
        dotEl.style.boxShadow = '0 0 0 3px rgba(244, 63, 94, 0.35)';
        dotEl.classList.add('animate-pulse');
      }
      titleEl.className = 'text-[11px] font-extrabold text-rose-200 truncate';
      titleEl.textContent = '⚠️ บอทพลาด ' + failedCnt + ' ไฟล์';
      if (subEl) {
        subEl.className = 'text-[10px] text-rose-200/90 truncate';
        subEl.textContent = 'แจ้งอีเมลแล้ว • คลิกกู้ไฟล์';
      }
    } else {
      cardEl.classList.remove('bg-rose-500/20', 'border-rose-400/60');
      cardEl.classList.add('bg-white/5', 'border-white/10');
      cardEl.title = 'LINE Bot ทำงานปกติ (รับแล้วทั้งหมด ' + totalCnt + ' รายการ, วันนี้ ' + todayCnt + ') — คลิกเพื่อตรวจสอบรายละเอียด';

      if (dotEl) {
        dotEl.style.background = '#10b981';
        dotEl.style.boxShadow = '0 0 0 2px rgba(16, 185, 129, 0.25)';
        dotEl.classList.remove('animate-pulse');
      }
      titleEl.className = 'text-[11px] font-semibold text-emerald-200 truncate';
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      titleEl.textContent = 'บอทปกติ • ' + hh + ':' + mm;
      if (subEl) {
        subEl.className = 'text-[10px] text-blue-200/75 truncate';
        subEl.textContent = totalCnt > 0
          ? ('ครบ 100% • วันนี้ ' + todayCnt + ' ไฟล์')
          : 'ครบ 27 ฟอร์ม • คลิกเช็กบอท';
      }
    }
  }

  /**
   * ดึงข้อมูลสุขภาพ LINE Bot จากหลังบ้าน (getBotHealthStatus)
   */
  function fetchBotHealthStatus(silentOpt) {
    if (UI_STATE.botHealthLoading) return;
    UI_STATE.botHealthLoading = true;

    const modal = document.getElementById('botHealthModal');
    const isModalOpen = Boolean(modal && !modal.classList.contains('hidden'));
    if (isModalOpen) {
      setBotHealthModalBanner('info', '⏳ กำลังตรวจสอบสมุดลงรับ 00_Webhook_Receipt และ 00_Error_Log...');
    }

    const onDone = function (res) {
      UI_STATE.botHealthLoading = false;
      if (res && res.success) {
        UI_STATE.botHealth = res;
        updateSidebarBotHealthCard();
        if (isModalOpen) {
          setBotHealthModalBanner('', '');
          renderBotHealthModalBody();
        }
      } else {
        const errMsg = (res && res.message) ? res.message : 'ไม่สามารถตรวจสอบสถานะบอทได้ (กรุณาเช็กการ Deploy เวอร์ชันใหม่ของ GS_02)';
        if (isModalOpen) {
          setBotHealthModalBanner('error', '⚠️ ' + errMsg);
          renderBotHealthModalBody();
        } else if (!silentOpt) {
          showBotToast(errMsg, 'error');
        }
      }
    };

    if (canCallGasServer()) {
      try {
        window.google.script.run
          .withSuccessHandler(onDone)
          .withFailureHandler(function (err) {
            onDone({ success: false, message: err && err.message ? err.message : String(err) });
          })
          .getBotHealthStatus();
      } catch (callErr) {
        onDone({ success: false, message: callErr.message });
      }
    } else {
      // โหมดทดสอบ Preview นอกเซิร์ฟเวอร์จริง
      setTimeout(function () {
        onDone({
          success: true,
          alertEmail: 'ccpd3174.1@gmail.com',
          remainingMailQuota: 98,
          totalReceived: 12,
          successCount: 12,
          failedCount: 0,
          linkCount: 1,
          todayCount: 3,
          recentFailed: [],
          recentSuccess: [],
          recentErrors: [],
          checkedAt: 'โหมดทดสอบ Preview'
        });
      }, 220);
    }
  }

  /**
   * สร้างหน้าต่าง Modal ตรวจสอบสุขภาพ LINE Bot & กู้คืนไฟล์ตกหล่น (แทรกลง DOM อัตโนมัติ)
   */
  function ensureBotHealthModalMounted() {
    if (UI_STATE.botHealthModalMounted && document.getElementById('botHealthModal')) return;
    const oldEl = document.getElementById('botHealthModal');
    if (oldEl) oldEl.remove();

    const wrapper = document.createElement('div');
    wrapper.innerHTML = `
      <div id="botHealthModal" onclick="if(event.target===this) closeBotHealthModal()"
        class="fixed inset-0 z-50 hidden items-center justify-center p-3 sm:p-4 bg-slate-900/65 no-print">
        <div class="bg-white rounded-2xl max-w-4xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-fade-in">
          <!-- หัวหน้าต่าง -->
          <div class="bg-navy-900 text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <span class="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-amber-400 text-navy-900 shrink-0">
                  <i data-lucide="activity" class="w-4 h-4"></i>
                </span>
                <h3 class="text-sm sm:text-base font-extrabold truncate">ตรวจสอบสุขภาพ LINE Bot &amp; กู้คืนไฟล์ตกหล่น</h3>
              </div>
              <p id="botHealthModalSub" class="text-[11px] text-blue-200 mt-1">
                สมุดลงรับ 00_Webhook_Receipt &bull; แจ้งเตือนเฉพาะทางอีเมล: <b class="text-amber-300">ccpd3174.1@gmail.com</b>
              </p>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button id="botHealthTestEmailBtn" type="button" onclick="EnterpriseUI.testAlertEmail()"
                title="ทดสอบส่งอีเมลแจ้งเตือนไปยัง ccpd3174.1@gmail.com"
                class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-white/15 hover:bg-white/25 text-amber-200 border border-white/20 transition disabled:opacity-50">
                <i data-lucide="mail" class="w-3.5 h-3.5"></i>
                <span>ทดสอบส่งอีเมล</span>
              </button>
              <button type="button" onclick="EnterpriseUI.refreshBotHealth()"
                title="ดึงสถานะล่าสุดจาก Google Sheets"
                class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-white transition">
                <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i>
                <span>ตรวจใหม่</span>
              </button>
              <button type="button" onclick="closeBotHealthModal()" aria-label="ปิดหน้าต่าง"
                class="p-1.5 rounded-lg hover:bg-white/15 text-xl leading-none">&times;</button>
            </div>
          </div>

          <!-- แถบแจ้งเตือนสถานะแบบ Inline (ไม่ใช้ alert/confirm) -->
          <div id="botHealthInlineBanner" class="hidden mx-5 mt-4 px-3.5 py-2.5 rounded-xl border text-xs font-bold shrink-0"></div>

          <!-- เนื้อหาหลัก -->
          <div id="botHealthModalBody" class="p-4 sm:p-5 overflow-y-auto custom-scroll space-y-4 bg-slate-50 flex-1 text-xs">
            <div class="p-8 text-center text-slate-400">กำลังโหลดข้อมูลสุขภาพ LINE Bot...</div>
          </div>

          <!-- ส่วนท้าย -->
          <div class="px-5 py-3 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 shrink-0">
            <span id="botHealthFooterCheckedAt">ตรวจสอบล่าสุด: -</span>
            <button type="button" onclick="closeBotHealthModal()"
              class="px-4 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition">
              ปิดหน้าต่าง
            </button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(wrapper.firstElementChild);
    UI_STATE.botHealthModalMounted = true;
    scheduleLucideRefresh(10);
  }

  function setBotHealthModalBanner(type, msg) {
    const el = document.getElementById('botHealthInlineBanner');
    if (!el) return;
    if (!msg) {
      el.classList.add('hidden');
      el.textContent = '';
      return;
    }
    const clsMap = {
      success: 'bg-emerald-50 border-emerald-300 text-emerald-900',
      error:   'bg-rose-50 border-rose-300 text-rose-900',
      warning: 'bg-amber-50 border-amber-300 text-amber-950',
      info:    'bg-blue-50 border-blue-200 text-navy-900'
    };
    el.className = 'mx-5 mt-4 px-3.5 py-2.5 rounded-xl border text-xs font-bold shrink-0 ' + (clsMap[type] || clsMap.info);
    el.textContent = msg;
    el.classList.remove('hidden');
  }

  function openBotHealthModal() {
    ensureBotHealthModalMounted();
    if (UI_STATE.isDrawerOpen) closeMobileSidebarDrawer();

    const modal = document.getElementById('botHealthModal');
    if (!modal) return;
    modal.classList.remove('hidden');
    modal.classList.add('flex');

    renderBotHealthModalBody();
    fetchBotHealthStatus(false);
    scheduleLucideRefresh(20);
  }

  function closeBotHealthModal() {
    const modal = document.getElementById('botHealthModal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  function renderBotHealthModalBody() {
    const body = document.getElementById('botHealthModalBody');
    if (!body) return;

    const h = UI_STATE.botHealth;
    if (!h) {
      body.innerHTML = '<div class="p-8 text-center text-slate-500 font-semibold">⏳ กำลังเชื่อมต่อเพื่อตรวจสอบสถานะบอท...</div>';
      return;
    }

    const alertEmail = escHtmlSafe(h.alertEmail || 'ccpd3174.1@gmail.com');
    const quotaText = (typeof h.remainingMailQuota === 'number' && h.remainingMailQuota >= 0)
      ? ('โควตาอีเมลคงเหลือวันนี้ ' + h.remainingMailQuota + ' ฉบับ')
      : '';
    const subEl = document.getElementById('botHealthModalSub');
    if (subEl) {
      subEl.innerHTML = 'สมุดลงรับ 00_Webhook_Receipt &bull; แจ้งเตือนทางอีเมล: <b class="text-amber-300">' + alertEmail + '</b>' +
        (quotaText ? (' &bull; ' + escHtmlSafe(quotaText)) : '');
    }
    const footEl = document.getElementById('botHealthFooterCheckedAt');
    if (footEl) {
      footEl.textContent = 'ตรวจสอบล่าสุด: ' + (h.checkedAt || '-') + ' (ดักเก็บไฟล์ + รูป + ลิงก์ Google Drive/OneDrive อัตโนมัติ)';
    }

    const totalRec = Number(h.totalReceived || 0) || 0;
    const okCnt = Number(h.successCount || 0) || 0;
    const failCnt = Number(h.failedCount || 0) || 0;
    const linkCnt = Number(h.linkCount || 0) || 0;
    const todayCnt = Number(h.todayCount || 0) || 0;
    const okRate = totalRec > 0 ? Math.round((okCnt / totalRec) * 100) : 100;

    // 1) การ์ดสรุป 4 ใบ
    const kpiHtml = `
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div class="bg-white rounded-xl border border-slate-200 p-3 shadow-2xs">
          <p class="text-[11px] font-bold text-slate-500">สัญญาณรับเข้าทั้งหมด</p>
          <p class="text-2xl font-extrabold text-navy-900 mt-0.5 tabular-nums">${totalRec.toLocaleString()}</p>
          <p class="text-[10px] text-slate-400">วันนี้ ${todayCnt.toLocaleString()} รายการ</p>
        </div>
        <div class="bg-white rounded-xl border border-emerald-200 p-3 shadow-2xs">
          <p class="text-[11px] font-bold text-emerald-700">เก็บลง Drive สำเร็จ</p>
          <p class="text-2xl font-extrabold text-emerald-600 mt-0.5 tabular-nums">${okCnt.toLocaleString()}</p>
          <p class="text-[10px] text-emerald-700/80">อัตราสำเร็จ ${okRate}%</p>
        </div>
        <div class="bg-white rounded-xl border ${failCnt > 0 ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200'} p-3 shadow-2xs">
          <p class="text-[11px] font-bold ${failCnt > 0 ? 'text-rose-700' : 'text-slate-500'}">รับไม่สำเร็จ / ค้าง</p>
          <p class="text-2xl font-extrabold ${failCnt > 0 ? 'text-rose-600' : 'text-slate-400'} mt-0.5 tabular-nums">${failCnt.toLocaleString()}</p>
          <p class="text-[10px] ${failCnt > 0 ? 'text-rose-700 font-bold' : 'text-slate-400'}">${failCnt > 0 ? 'กดกู้คืนด้านล่างทันที' : 'ไม่มีรายการตกหล่น'}</p>
        </div>
        <div class="bg-white rounded-xl border border-blue-200 p-3 shadow-2xs">
          <p class="text-[11px] font-bold text-navy-800">ลิงก์เอกสารจากแชต</p>
          <p class="text-2xl font-extrabold text-blue-700 mt-0.5 tabular-nums">${linkCnt.toLocaleString()}</p>
          <p class="text-[10px] text-slate-400">Drive / Docs / OneDrive</p>
        </div>
      </div>
    `;

    // 2) รายการไฟล์ที่รับไม่สำเร็จ / ค้าง (กดดึงไฟล์ซ้ำจาก LINE ได้ทันที)
    const failedList = Array.isArray(h.recentFailed) ? h.recentFailed : [];
    let failedSectionHtml = '';
    if (!failedList.length) {
      failedSectionHtml = `
        <div class="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <i data-lucide="check-circle-2" class="w-5 h-5"></i>
          </div>
          <div>
            <p class="text-sm font-extrabold text-emerald-900">LINE Bot ทำงานปกติสมบูรณ์ 100%</p>
            <p class="text-xs text-emerald-800/90 mt-0.5">
              ไม่พบไฟล์ตกหล่นหรือดาวน์โหลดไม่สำเร็จ (หากในอนาคตมีข้อผิดพลาด ระบบจะส่งอีเมลแจ้งที่ <b>${alertEmail}</b> ทันที)
            </p>
          </div>
        </div>
      `;
    } else {
      const itemsHtml = failedList.map(function (item) {
        const msgId = String(item.messageId || '');
        const isBusy = (UI_STATE.botHealthBusyMsgId === msgId);
        const canRetry = (item.itemType !== 'LINK');
        return `
          <div class="bg-white rounded-xl border border-rose-200 p-3.5 space-y-2 shadow-2xs">
            <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
              <div class="min-w-0 flex-1 space-y-1">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-800 border border-rose-200">
                    ${item.status === 'STUCK' ? '⏳ ค้างเกิน 3 นาที' : '❌ รับไม่สำเร็จ'}
                  </span>
                  <span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">${escHtmlSafe(item.itemType || 'FILE')}</span>
                  <span class="text-[11px] text-slate-500">${escHtmlSafe(item.receivedAt || '')}</span>
                  ${item.emailSent ? '<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">📧 แจ้งเมลแล้ว</span>' : ''}
                </div>
                <p class="text-xs sm:text-sm font-extrabold text-navy-900 break-all">${escHtmlSafe(item.fileName || '(ไม่ระบุชื่อไฟล์)')}</p>
                <p class="text-[11px] text-slate-600">
                  ผู้ส่ง: <b>${escHtmlSafe(item.senderName || '-')}</b> &bull; กลุ่ม: <b>${escHtmlSafe(item.groupName || '-')}</b> &bull;
                  รหัส: <span class="font-mono">${escHtmlSafe(msgId)}</span> (ลองแล้ว ${Number(item.retryCount || 1)} ครั้ง)
                </p>
                <p class="text-[11px] text-rose-700 font-semibold bg-rose-50 px-2.5 py-1 rounded-lg border border-rose-200">
                  สาเหตุ: ${escHtmlSafe(item.errorMessage || 'ไม่ทราบสาเหตุ')}
                </p>
              </div>
              <div class="flex flex-wrap sm:flex-col items-center sm:items-end gap-1.5 shrink-0">
                ${canRetry ? `
                  <button type="button" ${isBusy ? 'disabled' : ''}
                    onclick="EnterpriseUI.retryFailedFile('${escHtmlSafe(msgId)}')"
                    class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-navy-700 hover:bg-navy-800 text-white shadow-xs transition disabled:opacity-50">
                    <i data-lucide="rotate-cw" class="w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}"></i>
                    <span>${isBusy ? 'กำลังดึงซ้ำ...' : 'ดึงไฟล์ซ้ำจาก LINE'}</span>
                  </button>` : ''}
                <button type="button" ${isBusy ? 'disabled' : ''}
                  onclick="EnterpriseUI.dismissFailedFile('${escHtmlSafe(msgId)}')"
                  title="ปิดรายการนี้ (กรณีไปดาวน์โหลดจาก LINE มาอัปโหลดเองแล้ว)"
                  class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition disabled:opacity-50">
                  <i data-lucide="check" class="w-3.5 h-3.5"></i>
                  <span>จัดการเองแล้ว (ปิด)</span>
                </button>
              </div>
            </div>
          </div>
        `;
      }).join('');

      failedSectionHtml = `
        <div class="space-y-2">
          <div class="flex items-center justify-between">
            <h4 class="text-xs sm:text-sm font-extrabold text-rose-800">⚠️ รายการที่ต้องตรวจสอบ / กู้คืน (${failedList.length} รายการ)</h4>
            <span class="text-[11px] text-slate-500">ไฟล์บนเซิร์ฟเวอร์ LINE ดึงซ้ำได้ภายในระยะเวลาที่ LINE เก็บไว้</span>
          </div>
          <div class="space-y-2">${itemsHtml}</div>
        </div>
      `;
    }

    // 3) ประวัติไฟล์/ลิงก์ล่าสุดที่บอทรับสำเร็จ (สูงสุด 15 รายการ)
    const successList = Array.isArray(h.recentSuccess) ? h.recentSuccess : [];
    const successRowsHtml = successList.length
      ? successList.map(function (it) {
          const recId = String(it.recordId || '');
          const jumpBtn = recId
            ? `<button type="button" onclick="EnterpriseUI.openRecoveredFile('${escHtmlSafe(recId)}')"
                 class="px-2 py-0.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-navy-800 border border-blue-200 text-[10px] font-bold transition shrink-0">ดูไฟล์ &rarr;</button>`
            : '';
          return `
            <div class="px-3 py-2 flex items-center justify-between gap-2 hover:bg-slate-50">
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5">
                  <span class="px-1.5 py-0.5 rounded text-[9px] font-extrabold ${it.itemType === 'LINK' ? 'bg-indigo-100 text-indigo-800' : 'bg-emerald-100 text-emerald-800'}">
                    ${escHtmlSafe(it.itemType || 'FILE')}
                  </span>
                  <span class="font-bold text-slate-900 truncate">${escHtmlSafe(it.fileName || '-')}</span>
                </div>
                <p class="text-[10px] text-slate-500 truncate mt-0.5">
                  ${escHtmlSafe(it.receivedAt || '')} &bull; ${escHtmlSafe(it.senderName || '-')} (${escHtmlSafe(it.groupName || '-')})
                </p>
              </div>
              ${jumpBtn}
            </div>
          `;
        }).join('')
      : '<div class="p-4 text-center text-slate-400">ยังไม่มีรายการรับเข้าใหม่ในสมุดลงรับ (จะเริ่มบันทึกตั้งแต่ไฟล์ถัดไปที่เข้ากลุ่ม LINE)</div>';

    // 4) บันทึก Error ล่าสุดจากชีต 00_Error_Log (พับเก็บได้)
    const errList = Array.isArray(h.recentErrors) ? h.recentErrors : [];
    const errSectionHtml = `
      <details class="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <summary class="px-3.5 py-2.5 bg-slate-100/80 cursor-pointer font-bold text-slate-700 flex items-center justify-between select-none">
          <span>📋 บันทึกข้อผิดพลาดระบบล่าสุด (00_Error_Log)</span>
          <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold ${errList.length > 0 ? 'bg-amber-100 text-amber-900' : 'bg-slate-200 text-slate-600'}">${errList.length} รายการ</span>
        </summary>
        <div class="divide-y divide-slate-100 max-h-48 overflow-y-auto custom-scroll">
          ${errList.length
            ? errList.map(function (er) {
                return `
                  <div class="px-3.5 py-2 text-[11px] space-y-0.5">
                    <div class="flex items-center justify-between gap-2">
                      <span class="font-bold text-rose-700 font-mono">${escHtmlSafe(er.fnName || '-')}</span>
                      <span class="text-[10px] text-slate-400">${escHtmlSafe(er.timestamp || '')}</span>
                    </div>
                    <p class="text-slate-800 font-semibold">${escHtmlSafe(er.message || '')}</p>
                    ${er.detail ? '<p class="text-[10px] text-slate-400 font-mono truncate">' + escHtmlSafe(er.detail) + '</p>' : ''}
                  </div>
                `;
              }).join('')
            : '<div class="p-4 text-center text-slate-400">ไม่มีบันทึก Error ในระบบ</div>'}
        </div>
      </details>
    `;

    body.innerHTML = kpiHtml + failedSectionHtml + `
      <div class="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div class="px-3.5 py-2.5 bg-slate-100/80 border-b border-slate-200 flex items-center justify-between">
          <h4 class="font-bold text-navy-900">📥 รับเข้าสำเร็จล่าสุดผ่านสมุดลงรับ (${successList.length} รายการ)</h4>
          <span class="text-[10px] text-slate-500">กันรับซ้ำด้วย LINE MessageId อัตโนมัติ</span>
        </div>
        <div class="divide-y divide-slate-100 max-h-56 overflow-y-auto custom-scroll">${successRowsHtml}</div>
      </div>
    ` + errSectionHtml;

    scheduleLucideRefresh(15);
  }

  /**
   * สั่งกู้คืน/ดึงไฟล์ที่พลาดซ้ำจากเซิร์ฟเวอร์ LINE
   */
  function retryFailedLineFileUI(messageId) {
    if (!messageId || UI_STATE.botHealthBusyMsgId) return;
    UI_STATE.botHealthBusyMsgId = messageId;
    renderBotHealthModalBody();
    setBotHealthModalBanner('info', '⏳ กำลังติดต่อเซิร์ฟเวอร์ LINE เพื่อดาวน์โหลดไฟล์ซ้ำลง Google Drive...');

    if (!canCallGasServer()) {
      setTimeout(function () {
        UI_STATE.botHealthBusyMsgId = '';
        setBotHealthModalBanner('info', 'โหมดทดสอบ Preview ไม่สามารถดึงไฟล์จาก LINE จริงได้');
        renderBotHealthModalBody();
      }, 300);
      return;
    }

    window.google.script.run
      .withSuccessHandler(function (res) {
        UI_STATE.botHealthBusyMsgId = '';
        if (res && res.health) UI_STATE.botHealth = res.health;
        updateSidebarBotHealthCard();

        if (res && res.success) {
          // แทรกไฟล์ที่กู้คืนได้ลงในรายการไฟล์หน้าเว็บทันที
          if (res.file && typeof STATE !== 'undefined' && STATE && Array.isArray(STATE.files)) {
            const exists = STATE.files.some(function (f) { return f.recordId === res.file.recordId; });
            if (!exists) STATE.files.unshift(res.file);
          }
          if (typeof refreshAllViews === 'function') {
            try { refreshAllViews(); } catch (e) {}
          }
          setBotHealthModalBanner('success', '✅ ' + (res.message || 'กู้คืนไฟล์จาก LINE สำเร็จแล้ว!'));
          showBotToast(res.message || 'กู้คืนไฟล์จาก LINE สำเร็จแล้ว!', 'success');
        } else {
          setBotHealthModalBanner('error', '⚠️ ' + (res && res.message ? res.message : 'ดึงไฟล์ซ้ำไม่สำเร็จ'));
        }
        renderBotHealthModalBody();
      })
      .withFailureHandler(function (err) {
        UI_STATE.botHealthBusyMsgId = '';
        setBotHealthModalBanner('error', '⚠️ เกิดข้อผิดพลาด: ' + (err && err.message ? err.message : String(err)));
        renderBotHealthModalBody();
      })
      .retryFailedLineFile({ messageId: messageId });
  }

  /**
   * ปิดรายการไฟล์พลาด (กรณีเจ้าหน้าที่ไปโหลดจาก LINE มาอัปโหลดเองเรียบร้อยแล้ว)
   */
  function dismissFailedLineReceiptUI(messageId) {
    if (!messageId || UI_STATE.botHealthBusyMsgId) return;
    UI_STATE.botHealthBusyMsgId = messageId;
    renderBotHealthModalBody();

    if (!canCallGasServer()) {
      UI_STATE.botHealthBusyMsgId = '';
      renderBotHealthModalBody();
      return;
    }

    window.google.script.run
      .withSuccessHandler(function (res) {
        UI_STATE.botHealthBusyMsgId = '';
        if (res && res.health) UI_STATE.botHealth = res.health;
        updateSidebarBotHealthCard();
        if (res && res.success) {
          setBotHealthModalBanner('success', '✅ ปิดรายการแจ้งเตือนเรียบร้อยแล้ว');
          showBotToast('ปิดรายการแจ้งเตือนเรียบร้อยแล้ว', 'info');
        } else {
          setBotHealthModalBanner('error', '⚠️ ' + (res && res.message ? res.message : 'ไม่สามารถปิดรายการได้'));
        }
        renderBotHealthModalBody();
      })
      .withFailureHandler(function (err) {
        UI_STATE.botHealthBusyMsgId = '';
        setBotHealthModalBanner('error', '⚠️ เกิดข้อผิดพลาด: ' + (err && err.message ? err.message : String(err)));
        renderBotHealthModalBody();
      })
      .dismissFailedLineReceipt({ messageId: messageId });
  }

  /**
   * ทดสอบส่งอีเมลแจ้งเตือนไปยัง ccpd3174.1@gmail.com จากหน้าเว็บ
   */
  function testBotAlertEmailUI() {
    const btn = document.getElementById('botHealthTestEmailBtn');
    if (btn) btn.disabled = true;
    setBotHealthModalBanner('info', '⏳ กำลังส่งอีเมลทดสอบไปยัง ccpd3174.1@gmail.com...');

    if (!canCallGasServer()) {
      setTimeout(function () {
        if (btn) btn.disabled = false;
        setBotHealthModalBanner('warning', 'โหมดทดสอบ Preview ไม่สามารถส่งอีเมลจริงได้ กรุณาใช้งานผ่านเว็บจริงที่เชื่อม Apps Script');
      }, 250);
      return;
    }

    window.google.script.run
      .withSuccessHandler(function (res) {
        if (btn) btn.disabled = false;
        if (res && res.success) {
          setBotHealthModalBanner('success', '✅ ' + (res.message || 'ส่งอีเมลทดสอบเรียบร้อยแล้ว'));
          showBotToast(res.message || 'ส่งอีเมลทดสอบเรียบร้อยแล้ว', 'success');
          if (UI_STATE.botHealth && typeof res.remainingQuota === 'number') {
            UI_STATE.botHealth.remainingMailQuota = res.remainingQuota;
            renderBotHealthModalBody();
          }
        } else {
          setBotHealthModalBanner('error', '⚠️ ' + (res && res.message ? res.message : 'ส่งอีเมลทดสอบไม่สำเร็จ (กรุณากด Run testBotAlertEmail ใน Apps Script 1 ครั้งเพื่ออนุญาตสิทธิ์ส่งอีเมล)'));
        }
      })
      .withFailureHandler(function (err) {
        if (btn) btn.disabled = false;
        setBotHealthModalBanner('error', '⚠️ ส่งอีเมลไม่สำเร็จ: ' + (err && err.message ? err.message : String(err)));
      })
      .testBotAlertEmail();
  }

  function openRecoveredFileUI(recordId) {
    closeBotHealthModal();
    if (recordId && typeof window.openSingleFilePreview === 'function') {
      window.openSingleFilePreview(recordId);
    }
  }

  // ==========================================================================
  // 8. เริ่มต้นการทำงานทั้งหมด (Bootstrap)
  // ==========================================================================
  function initEnterpriseUI() {
    if (UI_STATE.initialized) return;
    UI_STATE.initialized = true;

    try {
      // 1) โหลดสถานะ Sidebar และธีม (ค่าเริ่มต้น: โหมดสว่างคลีน)
      const savedCollapsed = safeStorageGet(STORAGE_KEYS.SIDEBAR_COLLAPSED, '0') === '1';
      const savedDark = safeStorageGet(STORAGE_KEYS.WAR_ROOM_DARK, '0') === '1';

      if (!isMobileViewport()) {
        applySidebarCollapsedState(savedCollapsed, false);
      }
      applyWarRoomDarkMode(savedDark, false);

      // 2) เชื่อมแท็บ เมนู Breadcrumb และตัวสังเกต KPI Count-Up
      hookExistingTabAndDataFunctions();
      setupKpiObservers();
      bindGlobalEnterpriseEvents();

      // 3) เรนเดอร์ไอคอน Lucide และซิงก์สถานะหน้าแรก
      renderLucideIconsNow();
      syncActiveTabUI(null, false);
      updateSidebarSyncTimestamp();
      enhanceSidebarBotHealthCard();

      // 4) ตรวจสอบสุขภาพ LINE Bot อัตโนมัติหลังโหลดหน้าเว็บ และเช็กซ้ำทุก 3 นาทีเมื่อเปิดแท็บไว้
      setTimeout(function () { fetchBotHealthStatus(true); }, 1800);
      if (!UI_STATE.botHealthPollTimer) {
        UI_STATE.botHealthPollTimer = setInterval(function () {
          if (!document.hidden) fetchBotHealthStatus(true);
        }, 180000);
      }

      // ซิงก์สีกราฟอีกรอบหลังข้อมูลจากเซิร์ฟเวอร์โหลดเสร็จ
      setTimeout(syncChartsWithTheme, 800);
      setTimeout(syncChartsWithTheme, 2200);
    } catch (err) {
      console.error('[EnterpriseUI] init error:', err);
    }
  }

  // เปิดฟังก์ชันสาธารณะให้เรียกใช้ได้จาก onclick ใน index.html และโมดูลอื่น
  window.toggleAppSidebarCollapse = toggleAppSidebarCollapse;
  window.openMobileSidebarDrawer = openMobileSidebarDrawer;
  window.closeMobileSidebarDrawer = closeMobileSidebarDrawer;
  window.toggleMobileSidebarDrawer = toggleMobileSidebarDrawer;
  window.toggleWarRoomDarkMode = toggleWarRoomDarkMode;
  window.openBotHealthModal = openBotHealthModal;
  window.closeBotHealthModal = closeBotHealthModal;

  window.EnterpriseUI = {
    refreshIcons: renderLucideIconsNow,
    syncActiveTab: syncActiveTabUI,
    syncCharts: syncChartsWithTheme,
    applyTheme: applyWarRoomDarkMode,
    replayKpisForTab: replayKpisForTab,
    openBotHealth: openBotHealthModal,
    closeBotHealth: closeBotHealthModal,
    refreshBotHealth: function () { fetchBotHealthStatus(false); },
    retryFailedFile: retryFailedLineFileUI,
    dismissFailedFile: dismissFailedLineReceiptUI,
    testAlertEmail: testBotAlertEmailUI,
    openRecoveredFile: openRecoveredFileUI
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initEnterpriseUI);
  } else {
    initEnterpriseUI();
  }
})();
