/**
 * ============================================================================
 * ระบบรวบรวมไฟล์และติดตามการรายงาน ชมส. ปีงบประมาณ พ.ศ. 2570
 * ไฟล์โมดูลเสริมที่ 14: JS_09_Enterprise_UI.js (แพ็กเกจ A+ — Flagship Command Center UI)
 * หน้าที่:
 *   1. ควบคุม App Shell: Sidebar ฝั่งซ้ายพับได้ (จำค่าใน localStorage) และ Mobile Slide-over Drawer (< 1024px)
 *   2. อัปเดต Breadcrumb ด้านบน Topbar และแถบเรืองแสงเมนู Active (data-active="true") อัตโนมัติทุกครั้งที่สลับหน้า
 *   3. ควบคุมโหมด "สว่างคลีน (Daylight)" ↔ "ห้องประชุมมืด (War-Room Dark Mode)" ใน 1 คลิก
 *      พร้อมปรับสีฟอนต์ แกน เส้นกริด และคำอธิบายของกราฟ Chart.js ทุกใบให้อัตโนมัติ
 *   4. เอฟเฟกต์ตัวเลขวิ่งนุ่มนวล (KPI Count-Up Animation) สำหรับตัวเลขสำคัญบนหน้าแรก หน้างานประจำ และหน้าผู้บริหาร
 *      (ไม่ทำให้ข้อความต่อท้าย เช่น %, / 10 บช., ไฟล์, MB เพี้ยน และเคารพการตั้งค่าลดแอนิเมชันของระบบ)
 *   5. เรนเดอร์ไอคอน Vector (Lucide Icons) และเชื่อมการทำงานร่วมกับโค้ดเดิม JS_01–JS_08 แบบ 100% Zero-Breakage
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
    lastWrittenFrame: new WeakMap()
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

  window.EnterpriseUI = {
    refreshIcons: renderLucideIconsNow,
    syncActiveTab: syncActiveTabUI,
    syncCharts: syncChartsWithTheme,
    applyTheme: applyWarRoomDarkMode,
    replayKpisForTab: replayKpisForTab
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initEnterpriseUI);
  } else {
    initEnterpriseUI();
  }
})();
