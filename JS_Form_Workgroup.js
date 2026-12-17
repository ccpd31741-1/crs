/**
   * ==========================================================================
   * ระบบรวบรวมไฟล์และติดตามการรายงาน ชมส. ปีงบประมาณ พ.ศ. 2570
   * ไฟล์ฝั่งหน้าเว็บเฉพาะฟอร์ม (โมดูลใหม่): JS_Form_Workgroup.html
   * เรียกใช้ต่อจาก JS_Form_Tambon.html ผ่าน <?!= include('JS_Form_Workgroup'); ?>
   * หน้าที่:
   *   1. จัดการสถานะและ Draft รายงานรายสถานีของ เอกสาร 1-2 คณะทำงานขับเคลื่อนฯ แยกตาม 10 บช.
   *   2. คำนวณยอดสรุปราย บช. (จำนวนสถานี, ดำเนินการแล้ว/อยู่ระหว่างดำเนินการ, ผู้แทนจากสายงานต่าง ๆ)
   *   3. วาดตารางกรอกรายละเอียดรายสถานีตรงตามแบบฟอร์ม เอกสาร ๑-๒ และโหมดดูรวมทั้ง 10 บช. พร้อมค้นหา
   *   4. รองรับการวางตาราง Ctrl+V จาก Excel (ตัดคอลัมน์ลำดับอัตโนมัติ) และกด Enter / ↑↓ เลื่อนแถว
   *   5. บันทึกทับราย บช. ผ่าน saveFormWorkgroupBatch() และส่งออกไฟล์ CSV ภาษาไทย
   * ==========================================================================
   */

  // ลำดับคอลัมน์กรอกข้อมูลของแบบรายงาน เอกสาร ๑-๒ คณะทำงานขับเคลื่อนงานตำรวจชุมชนประจำสถานี
  const WORKGROUP_FIELD_ORDER = [
    'division',
    'station',
    'orderStatus',
    'repCount',
    'contactPhone',
    'note'
  ];

  // ==========================================================================
  // 1. ตัวช่วยจัดการโครงสร้างแถว, State, Draft และการคำนวณยอดของเอกสาร 1-2
  // ==========================================================================
  function isFormWorkgroupRowFilled(r) {
    if (!r) return false;
    return Boolean(
      String(r.division || '').trim() ||
      String(r.station || '').trim() ||
      String(r.orderStatus || '').trim() ||
      (Number(r.repCount || 0) || 0) > 0 ||
      String(r.contactPhone || '').trim() ||
      String(r.note || '').trim()
    );
  }

  function createEmptyWorkgroupRow(defaultDivision) {
    return {
      division: defaultDivision || '',
      station: '',
      orderStatus: '',
      repCount: 0,
      contactPhone: '',
      note: ''
    };
  }

  function ensureWorkgroupInlineState() {
    if (!STATE.workgroupInlineBureau) {
      STATE.workgroupInlineBureau = (STATE.bureaus && STATE.bureaus[0]) ? STATE.bureaus[0] : 'บช.น.';
    }
    if (!STATE.workgroupInlineDrafts) STATE.workgroupInlineDrafts = {};
    if (!STATE.workgroupInlineDirty) STATE.workgroupInlineDirty = {};
    if (typeof STATE.workgroupInlineSearch !== 'string') STATE.workgroupInlineSearch = '';
  }

  function ensureWorkgroupInlineDraftForBureau(bureauName) {
    ensureWorkgroupInlineState();
    if (!bureauName || bureauName === 'ALL') return [];
    if (!Array.isArray(STATE.workgroupInlineDrafts[bureauName])) {
      const existingList = (STATE.formWorkgroupList && Array.isArray(STATE.formWorkgroupList[bureauName]))
        ? STATE.formWorkgroupList[bureauName]
        : [];
      if (existingList.length > 0) {
        STATE.workgroupInlineDrafts[bureauName] = existingList.map(item => ({
          division: String(item.division || ''),
          station: String(item.station || ''),
          orderStatus: String(item.orderStatus || ''),
          repCount: Number(String(item.repCount != null ? item.repCount : '0').replace(/,/g, '')) || 0,
          contactPhone: String(item.contactPhone || ''),
          note: String(item.note || '')
        }));
      } else {
        STATE.workgroupInlineDrafts[bureauName] = [
          createEmptyWorkgroupRow(''),
          createEmptyWorkgroupRow(''),
          createEmptyWorkgroupRow('')
        ];
      }
    }
    return STATE.workgroupInlineDrafts[bureauName];
  }

  /**
   * คืนรายการสถานีที่มีข้อมูลจริงของ บช. ที่ระบุ (ใช้ร่วมกับ KPI, กราฟ, LINE และ CSV)
   */
  function getLiveWorkgroupActiveRows(bureauName) {
    ensureWorkgroupInlineState();
    if (STATE.workgroupInlineDrafts && Array.isArray(STATE.workgroupInlineDrafts[bureauName])) {
      return STATE.workgroupInlineDrafts[bureauName].filter(isFormWorkgroupRowFilled);
    }
    const stored = (STATE.formWorkgroupList && Array.isArray(STATE.formWorkgroupList[bureauName]))
      ? STATE.formWorkgroupList[bureauName]
      : [];
    return stored.filter(isFormWorkgroupRowFilled);
  }

  /**
   * จัดมาตรฐานข้อความสถานะคำสั่งจัดตั้งคณะทำงานฯ ให้ตรงตามตัวเลือกมาตรฐาน
   */
  function normalizeWorkgroupOrderStatus(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    if (s.includes('อยู่ระหว่าง')) return 'อยู่ระหว่างดำเนินการ';
    if (s.includes('ดำเนินการแล้ว') || s.includes('เรียบร้อย') || s.includes('เสร็จสิ้น')) return 'ดำเนินการแล้ว';
    return s;
  }

  /**
   * สรุปตัวเลขชี้วัดของเอกสาร 1-2 ประจำ บช. ที่ระบุ (ใช้กับ KPI, กราฟ, LINE และแถวรวมท้ายตาราง)
   */
  function getWorkgroupBureauMetrics(bureauName) {
    const list = getLiveWorkgroupActiveRows(bureauName);
    let doneCount = 0;
    let pendingCount = 0;
    let otherStatusCount = 0;
    let totalReps = 0;
    const divSet = new Set();

    list.forEach(item => {
      const dv = String(item.division || '').trim();
      if (dv) divSet.add(dv);
      const st = String(item.orderStatus || '').trim();
      if (st.includes('ดำเนินการแล้ว')) doneCount++;
      else if (st.includes('อยู่ระหว่าง')) pendingCount++;
      else otherStatusCount++;
      totalReps += Math.max(0, Number(item.repCount || 0) || 0);
    });

    return {
      stationCount: list.length,
      doneCount: doneCount,
      pendingCount: pendingCount,
      otherStatusCount: otherStatusCount,
      totalReps: totalReps,
      divCount: divSet.size
    };
  }

  // ==========================================================================
  // 2. วาดพื้นที่ทำงานตารางรายงานคณะทำงานขับเคลื่อนงานตำรวจชุมชนฯ (Inline Workspace)
  // ==========================================================================
  function renderFormWorkgroupInlineWorkspace(panel) {
    if (!panel) return;
    ensureWorkgroupInlineState();
    const curB = STATE.workgroupInlineBureau || STATE.bureaus[0];
    const isAllMode = (curB === 'ALL');

    // แถบปุ่มสลับ 10 บช. พร้อมตัวเลขจำนวนสถานีและจุดแจ้งเตือนยังไม่บันทึก
    let grandStationsAll = 0;
    const bureauTabHtml = STATE.bureaus.map(bName => {
      const cnt = getLiveWorkgroupActiveRows(bName).length;
      grandStationsAll += cnt;
      const isActive = (curB === bName);
      const isDirty = Boolean(STATE.workgroupInlineDirty && STATE.workgroupInlineDirty[bName]);
      const btnCls = isActive
        ? 'bg-navy-700 text-white border-navy-700 shadow-xs'
        : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300';
      const dirtyDot = isDirty
        ? '<span class="ml-1 inline-block w-2 h-2 rounded-full bg-amber-400" title="มีการแก้ไขยังไม่บันทึก"></span>'
        : '';
      return (
        '<button type="button" onclick="switchWorkgroupInlineBureau(\'' + escapeJs(bName) + '\')" ' +
          'class="px-2.5 py-1.5 rounded-xl text-xs font-bold border transition inline-flex items-center gap-1 ' + btnCls + '">' +
          '<span>' + escapeHtml(bName) + '</span>' +
          '<span class="px-1.5 py-0.5 rounded-md text-[10px] ' + (isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600') + '">' + cnt + '</span>' +
          dirtyDot +
        '</button>'
      );
    }).join('');

    const allTabCls = isAllMode
      ? 'bg-indigo-700 text-white border-indigo-700 shadow-xs'
      : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border-indigo-200';
    const allTabBtn =
      '<button type="button" onclick="switchWorkgroupInlineBureau(\'ALL\')" ' +
        'class="px-3 py-1.5 rounded-xl text-xs font-bold border transition inline-flex items-center gap-1 ' + allTabCls + '">' +
        '<span>📋 ดูรวมทั้งหมด (10 บช.)</span>' +
        '<span class="px-1.5 py-0.5 rounded-md text-[10px] ' + (isAllMode ? 'bg-white/20 text-white' : 'bg-white text-indigo-800') + '">' + grandStationsAll + '</span>' +
      '</button>';

    // โหมดดูรวมทั้ง 10 บช. พร้อมช่องค้นหาทันที
    if (isAllMode) {
      const q = String(STATE.workgroupInlineSearch || '').toLowerCase().trim();
      const allRows = [];
      let sumRepsAll = 0;
      let sumDoneAll = 0;
      let sumPendAll = 0;

      STATE.bureaus.forEach(bName => {
        getLiveWorkgroupActiveRows(bName).forEach(rec => {
          const item = Object.assign({ bureauName: bName }, rec);
          if (q) {
            const hay = [bName, item.division, item.station, item.orderStatus, item.contactPhone, item.note].join(' ').toLowerCase();
            if (!hay.includes(q)) return;
          }
          sumRepsAll += Math.max(0, Number(item.repCount || 0) || 0);
          if (String(item.orderStatus || '').includes('ดำเนินการแล้ว')) sumDoneAll++;
          else if (String(item.orderStatus || '').includes('อยู่ระหว่าง')) sumPendAll++;
          allRows.push(item);
        });
      });

      const allBodyHtml = allRows.length
        ? allRows.map((r, i) => {
            const stText = String(r.orderStatus || '').trim();
            const stBadge = stText.includes('ดำเนินการแล้ว')
              ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">✅ ' + escapeHtml(stText) + '</span>'
              : (stText.includes('อยู่ระหว่าง')
                ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">⏳ ' + escapeHtml(stText) + '</span>'
                : '<span class="text-slate-400">' + escapeHtml(stText || '-') + '</span>');
            return (
              '<tr class="hover:bg-slate-50">' +
                '<td class="px-2 py-2 text-center text-slate-500 font-semibold">' + (i + 1) + '</td>' +
                '<td class="px-2.5 py-2 font-bold text-navy-900 whitespace-nowrap">' + escapeHtml(r.bureauName) + '</td>' +
                '<td class="px-2.5 py-2 whitespace-nowrap">' + escapeHtml(r.division || '-') + '</td>' +
                '<td class="px-2.5 py-2 font-semibold text-slate-900 whitespace-nowrap">' + escapeHtml(r.station || '-') + '</td>' +
                '<td class="px-2.5 py-2 text-center whitespace-nowrap">' + stBadge + '</td>' +
                '<td class="px-2.5 py-2 text-right font-bold text-indigo-800">' + (Number(r.repCount || 0) || 0).toLocaleString() + '</td>' +
                '<td class="px-2.5 py-2 font-mono whitespace-nowrap">' + escapeHtml(r.contactPhone || '-') + '</td>' +
                '<td class="px-2.5 py-2 text-slate-600">' + escapeHtml(r.note || '-') + '</td>' +
                '<td class="px-2 py-2 text-center no-print">' +
                  '<button type="button" onclick="switchWorkgroupInlineBureau(\'' + escapeJs(r.bureauName) + '\')" ' +
                    'class="px-2 py-1 rounded-lg text-[11px] font-bold bg-blue-50 hover:bg-blue-100 text-navy-800 border border-blue-200 transition">แก้ไข</button>' +
                '</td>' +
              '</tr>'
            );
          }).join('')
        : '<tr><td colspan="9" class="p-8 text-center text-slate-400">ยังไม่มีข้อมูลเอกสาร 1-2 คณะทำงานขับเคลื่อนฯ หรือไม่พบรายการตามคำค้นหา</td></tr>';

      panel.innerHTML =
        '<div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">' +
          '<div class="px-4 py-3 bg-navy-900 text-white flex flex-wrap items-center justify-between gap-2">' +
            '<div>' +
              '<h3 class="text-sm sm:text-base font-bold">เอกสาร ๑-๒ แบบรายงานการออกคำสั่งจัดตั้งคณะทำงานขับเคลื่อนงานตำรวจชุมชนประจำสถานี ประจำปีงบประมาณ พ.ศ. ๒๕๗๐ (รวมทั้ง 10 บช.)</h3>' +
              '<p class="text-[11px] text-blue-200">เลือกแท็บชื่อ บช./ภ. ด้านล่างเพื่อกรอกหรือแก้ไขข้อมูลรายสถานีโดยตรง</p>' +
            '</div>' +
            '<span class="px-2.5 py-1 rounded-lg bg-white/15 text-xs font-bold text-amber-200">รวม ' + allRows.length.toLocaleString() + ' สถานี</span>' +
          '</div>' +
          '<div class="px-4 py-3 bg-slate-50 border-b border-slate-200 space-y-2.5 no-print">' +
            '<div class="flex flex-wrap items-center gap-1.5">' + bureauTabHtml + allTabBtn + '</div>' +
            '<div class="flex flex-wrap items-center justify-between gap-2">' +
              '<input id="workgroupAllSearchInput" type="text" value="' + escapeHtml(STATE.workgroupInlineSearch || '') + '" oninput="onWorkgroupSearchInput(this.value)" ' +
                'placeholder="ค้นหา บก./ภ.จว., รายชื่อสถานี, สถานะคำสั่ง, เบอร์โทร, หมายเหตุ..." ' +
                'class="w-full sm:w-96 px-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white outline-none focus:ring-2 focus:ring-navy-600" />' +
              '<span class="text-[11px] text-slate-500">ดำเนินการแล้ว <b>' + sumDoneAll.toLocaleString() + '</b> &bull; อยู่ระหว่างดำเนินการ <b>' + sumPendAll.toLocaleString() + '</b></span>' +
            '</div>' +
          '</div>' +
          '<div class="overflow-x-auto custom-scroll">' +
            '<table class="summary-table text-xs">' +
              '<thead>' +
                '<tr class="header-tier-1">' +
                  '<th class="px-2 py-2.5 text-center w-12">ลำดับ</th>' +
                  '<th class="px-2.5 py-2.5 text-left min-w-[78px]">บช./ภ.</th>' +
                  '<th class="px-2.5 py-2.5 text-left min-w-[140px]">บก./ภ.จว.</th>' +
                  '<th class="px-2.5 py-2.5 text-left min-w-[145px]">รายชื่อสถานี</th>' +
                  '<th class="px-2.5 py-2.5 text-center min-w-[215px]">คำสั่งจัดตั้งคณะทำงานฯ<div class="text-[10px] font-normal opacity-80">(ดำเนินการแล้ว/อยู่ระหว่างดำเนินการ)</div></th>' +
                  '<th class="px-2.5 py-2.5 text-right min-w-[160px]">ผู้แทนจากสายงานต่าง ๆ ในพื้นที่<div class="text-[10px] font-normal opacity-80">(จำนวน......นาย)</div></th>' +
                  '<th class="px-2.5 py-2.5 text-left min-w-[175px]">เบอร์โทรติดต่อ<div class="text-[10px] font-normal opacity-80">(เลขาคณะทำงานฯ ที่รับผิดชอบภาพรวม)</div></th>' +
                  '<th class="px-2.5 py-2.5 text-left min-w-[145px]">หมายเหตุ</th>' +
                  '<th class="px-2 py-2.5 text-center w-16 no-print">จัดการ</th>' +
                '</tr>' +
              '</thead>' +
              '<tbody class="divide-y divide-slate-200">' + allBodyHtml + '</tbody>' +
              '<tfoot>' +
                '<tr class="bg-navy-50 text-navy-900 font-extrabold border-t-2 border-navy-600/30">' +
                  '<td colspan="4" class="px-3 py-2.5 text-right">รวมทั้งหมด (' + allRows.length.toLocaleString() + ' สถานี)</td>' +
                  '<td class="px-2.5 py-2.5 text-center text-[11px] text-emerald-800">แล้ว ' + sumDoneAll.toLocaleString() + ' / ระหว่าง ' + sumPendAll.toLocaleString() + '</td>' +
                  '<td class="px-2.5 py-2.5 text-right text-indigo-800">' + sumRepsAll.toLocaleString() + ' นาย</td>' +
                  '<td colspan="3"></td>' +
                '</tr>' +
              '</tfoot>' +
            '</table>' +
          '</div>' +
        '</div>';
      return;
    }

    // โหมดกรอกและแก้ไขรายละเอียดรายสถานีของ บช. ที่เลือกโดยตรง (ตรงตามแบบฟอร์ม เอกสาร ๑-๒)
    const draftRows = ensureWorkgroupInlineDraftForBureau(curB);
    const metrics = getWorkgroupBureauMetrics(curB);
    const isDirty = Boolean(STATE.workgroupInlineDirty && STATE.workgroupInlineDirty[curB]);
    const divsForBureau = (STATE.bureauDivisions && STATE.bureauDivisions[curB]) ? STATE.bureauDivisions[curB] : [];
    const datalistOpts = divsForBureau.map(d => '<option value="' + escapeHtml(d) + '"></option>').join('');

    const editableRowsHtml = draftRows.map((row, idx) => {
      const cellsHtml = WORKGROUP_FIELD_ORDER.map((fKey, cIdx) => {
        if (fKey === 'repCount') {
          const numVal = Math.max(0, Number(row[fKey] || 0) || 0);
          return (
            '<td class="px-1.5 py-1.5">' +
              '<input type="number" min="0" step="1" value="' + numVal + '" placeholder="0" ' +
                'data-wgrow="' + idx + '" data-wgcol="' + cIdx + '" ' +
                'oninput="onWorkgroupInlineCellInput(\'' + escapeJs(curB) + '\', ' + idx + ', \'' + fKey + '\', this.value)" ' +
                'onkeydown="onWorkgroupInlineCellKeyDown(event, \'' + escapeJs(curB) + '\', ' + idx + ', ' + cIdx + ')" ' +
                'onpaste="onWorkgroupInlineCellPaste(event, \'' + escapeJs(curB) + '\', ' + idx + ', ' + cIdx + ')" ' +
                'class="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-right text-navy-900 bg-white outline-none focus:ring-2 focus:ring-navy-600" />' +
            '</td>'
          );
        }

        const val = String(row[fKey] != null ? row[fKey] : '');
        let listAttr = '';
        let ph = '';
        let extraCls = 'border-slate-300 bg-white text-slate-800';

        if (fKey === 'division') {
          listAttr = 'list="workgroupInlineDivDatalist"';
          ph = 'บก./ภ.จว.';
        } else if (fKey === 'station') {
          ph = 'เช่น สน./สภ....';
        } else if (fKey === 'orderStatus') {
          listAttr = 'list="workgroupOrderStatusDatalist"';
          ph = 'ดำเนินการแล้ว / อยู่ระหว่างดำเนินการ';
          if (val.includes('ดำเนินการแล้ว')) {
            extraCls = 'border-emerald-300 bg-emerald-50/70 text-emerald-900 font-bold';
          } else if (val.includes('อยู่ระหว่าง')) {
            extraCls = 'border-amber-300 bg-amber-50/70 text-amber-900 font-bold';
          }
        } else if (fKey === 'contactPhone') {
          ph = '08x-xxx-xxxx';
        } else if (fKey === 'note') {
          ph = 'หมายเหตุ';
        }

        return (
          '<td class="px-1.5 py-1.5">' +
            '<input type="text" ' + listAttr + ' value="' + escapeHtml(val) + '" placeholder="' + ph + '" ' +
              'data-wgrow="' + idx + '" data-wgcol="' + cIdx + '" ' +
              'oninput="onWorkgroupInlineCellInput(\'' + escapeJs(curB) + '\', ' + idx + ', \'' + fKey + '\', this.value)" ' +
              'onkeydown="onWorkgroupInlineCellKeyDown(event, \'' + escapeJs(curB) + '\', ' + idx + ', ' + cIdx + ')" ' +
              'onpaste="onWorkgroupInlineCellPaste(event, \'' + escapeJs(curB) + '\', ' + idx + ', ' + cIdx + ')" ' +
              'class="w-full px-2 py-1.5 rounded-lg border text-xs font-medium outline-none focus:ring-2 focus:ring-navy-600 focus:border-navy-600 ' + extraCls + '" />' +
          '</td>'
        );
      }).join('');

      return (
        '<tr class="hover:bg-slate-50/80">' +
          '<td class="px-2 py-1.5 text-center font-bold text-slate-500">' + (idx + 1) + '</td>' +
          cellsHtml +
          '<td class="px-1.5 py-1.5 text-center no-print">' +
            '<button type="button" onclick="removeWorkgroupInlineRow(\'' + escapeJs(curB) + '\', ' + idx + ')" title="ลบแถวนี้" ' +
              'class="px-2 py-1 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50 transition">&times;</button>' +
          '</td>' +
        '</tr>'
      );
    }).join('');

    panel.innerHTML =
      '<div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">' +
        '<div class="px-4 py-3 bg-navy-900 text-white flex flex-wrap items-center justify-between gap-2">' +
          '<div>' +
            '<h3 class="text-sm sm:text-base font-bold">เอกสาร ๑-๒ แบบรายงานการออกคำสั่งจัดตั้งคณะทำงานขับเคลื่อนงานตำรวจชุมชนประจำสถานี — สังกัด ' + escapeHtml(curB) + '</h3>' +
            '<p class="text-[11px] text-blue-200">กด <b>Enter / ↑↓</b> เลื่อนแถวเหมือน Excel &bull; รองรับการก๊อปวาง <b>Ctrl+V</b> จาก Excel ลงช่อง <b>บก./ภ.จว.</b> ได้ทันที</p>' +
          '</div>' +
          '<div class="flex flex-wrap items-center gap-2">' +
            '<span id="workgroupInlineActiveBadge" class="px-2.5 py-1 rounded-lg bg-white/15 text-xs font-bold text-amber-200">' + escapeHtml(curB) + ': ' + metrics.stationCount.toLocaleString() + ' สถานี • ผู้แทน ' + metrics.totalReps.toLocaleString() + ' นาย</span>' +
            '<span id="workgroupInlineDirtyBadge" class="' + (isDirty ? '' : 'hidden ') + 'px-2.5 py-1 rounded-lg bg-amber-400 text-navy-900 text-xs font-extrabold">มีการแก้ไข (ยังไม่บันทึก)</span>' +
          '</div>' +
        '</div>' +

        '<div class="px-4 py-3 bg-slate-50 border-b border-slate-200 space-y-2.5 no-print">' +
          '<div class="flex flex-wrap items-center gap-1.5">' + bureauTabHtml + allTabBtn + '</div>' +
          '<div class="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/70">' +
            '<span class="text-[11px] text-slate-600">💡 เคล็ดลับ: ช่องคำสั่งจัดตั้งคณะทำงานฯ พิมพ์หรือคลิกเลือก <b>ดำเนินการแล้ว</b> / <b>อยู่ระหว่างดำเนินการ</b> ได้ &bull; กด <b>Enter</b> แถวสุดท้ายเพื่อเพิ่มแถวใหม่</span>' +
            '<div class="flex flex-wrap items-center gap-2">' +
              '<button type="button" onclick="addWorkgroupInlineRows(\'' + escapeJs(curB) + '\', 1)" ' +
                'class="px-3 py-1.5 rounded-xl text-xs font-bold bg-white hover:bg-slate-100 text-navy-800 border border-slate-300 shadow-xs transition">+ เพิ่ม 1 แถว</button>' +
              '<button type="button" onclick="addWorkgroupInlineRows(\'' + escapeJs(curB) + '\', 5)" ' +
                'class="px-3 py-1.5 rounded-xl text-xs font-bold bg-white hover:bg-slate-100 text-navy-800 border border-slate-300 shadow-xs transition">+ เพิ่ม 5 แถว</button>' +
              '<button id="workgroupInlineSaveBtn" type="button" onclick="saveFormWorkgroupInline()" ' +
                'class="px-4 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition disabled:opacity-60">💾 บันทึกเอกสาร 1-2 (' + escapeHtml(curB) + ')</button>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="overflow-x-auto custom-scroll">' +
          '<table class="summary-table text-xs">' +
            '<thead>' +
              '<tr class="header-tier-1">' +
                '<th class="px-2 py-2.5 text-center w-12">ลำดับ</th>' +
                '<th class="px-2.5 py-2.5 text-left min-w-[145px]">บก./ภ.จว.</th>' +
                '<th class="px-2.5 py-2.5 text-left min-w-[155px]">รายชื่อสถานี</th>' +
                '<th class="px-2.5 py-2.5 text-center min-w-[220px]">คำสั่งจัดตั้งคณะทำงานฯ<div class="text-[10px] font-normal opacity-80">(ดำเนินการแล้ว/อยู่ระหว่างดำเนินการ)</div></th>' +
                '<th class="px-2.5 py-2.5 text-center min-w-[165px]">ผู้แทนจากสายงานต่าง ๆ ในพื้นที่<div class="text-[10px] font-normal opacity-80">(จำนวน......นาย)</div></th>' +
                '<th class="px-2.5 py-2.5 text-left min-w-[185px]">เบอร์โทรติดต่อ<div class="text-[10px] font-normal opacity-80">(เลขาคณะทำงานฯ ที่รับผิดชอบภาพรวม)</div></th>' +
                '<th class="px-2.5 py-2.5 text-left min-w-[155px]">หมายเหตุ</th>' +
                '<th class="px-2 py-2.5 text-center w-11 no-print">ลบ</th>' +
              '</tr>' +
            '</thead>' +
            '<tbody id="workgroupInlineTableBody" class="divide-y divide-slate-200">' + editableRowsHtml + '</tbody>' +
            '<tfoot id="workgroupInlineTableFoot">' +
              '<tr class="bg-navy-50 text-navy-900 font-extrabold border-t-2 border-navy-600/30">' +
                '<td colspan="3" class="px-3 py-2.5 text-right">รวมทั้ง ' + escapeHtml(curB) + ' (' + metrics.stationCount.toLocaleString() + ' สถานี)</td>' +
                '<td class="px-2.5 py-2.5 text-center text-[11px] text-emerald-800">แล้ว ' + metrics.doneCount.toLocaleString() + ' / ระหว่าง ' + metrics.pendingCount.toLocaleString() + '</td>' +
                '<td class="px-2.5 py-2.5 text-right text-indigo-800">' + metrics.totalReps.toLocaleString() + ' นาย</td>' +
                '<td colspan="3"></td>' +
              '</tr>' +
            '</tfoot>' +
          '</table>' +
          '<datalist id="workgroupInlineDivDatalist">' + datalistOpts + '</datalist>' +
          '<datalist id="workgroupOrderStatusDatalist">' +
            '<option value="ดำเนินการแล้ว"></option>' +
            '<option value="อยู่ระหว่างดำเนินการ"></option>' +
          '</datalist>' +
        '</div>' +

        '<div class="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 no-print">' +
          '<span class="text-xs text-slate-600">บันทึกทับเฉพาะสังกัด <b>' + escapeHtml(curB) + '</b> พร้อมซิงก์ลง Google Sheets (ชีต 00_Form_Workgroup_List และ สรุป_เอกสาร1-2_คณะทำงานขับเคลื่อน)</span>' +
          '<div class="flex items-center gap-2">' +
            '<button type="button" onclick="addWorkgroupInlineRows(\'' + escapeJs(curB) + '\', 1)" ' +
              'class="px-3 py-1.5 rounded-xl text-xs font-bold bg-navy-700 hover:bg-navy-800 text-white shadow-xs transition">+ เพิ่มแถวสถานี</button>' +
            '<button type="button" onclick="saveFormWorkgroupInline()" ' +
              'class="px-4 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition">💾 บันทึกเอกสาร 1-2 (' + escapeHtml(curB) + ')</button>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  // ==========================================================================
  // 3. การโต้ตอบในตาราง (สลับ บช., ค้นหา, เพิ่ม/ลบแถว, กด Enter/↑↓, วาง Ctrl+V)
  // ==========================================================================
  function updateWorkgroupLiveFooterAndBadge(bureauName) {
    const m = getWorkgroupBureauMetrics(bureauName);
    setElText(
      'workgroupInlineActiveBadge',
      bureauName + ': ' + m.stationCount.toLocaleString() + ' สถานี • ผู้แทน ' + m.totalReps.toLocaleString() + ' นาย'
    );
    const dirtyBadge = document.getElementById('workgroupInlineDirtyBadge');
    if (dirtyBadge) dirtyBadge.classList.remove('hidden');

    const tfoot = document.getElementById('workgroupInlineTableFoot');
    if (tfoot) {
      tfoot.innerHTML =
        '<tr class="bg-navy-50 text-navy-900 font-extrabold border-t-2 border-navy-600/30">' +
          '<td colspan="3" class="px-3 py-2.5 text-right">รวมทั้ง ' + escapeHtml(bureauName) + ' (' + m.stationCount.toLocaleString() + ' สถานี)</td>' +
          '<td class="px-2.5 py-2.5 text-center text-[11px] text-emerald-800">แล้ว ' + m.doneCount.toLocaleString() + ' / ระหว่าง ' + m.pendingCount.toLocaleString() + '</td>' +
          '<td class="px-2.5 py-2.5 text-right text-indigo-800">' + m.totalReps.toLocaleString() + ' นาย</td>' +
          '<td colspan="3"></td>' +
        '</tr>';
    }
  }

  function switchWorkgroupInlineBureau(bureauOrAll) {
    ensureWorkgroupInlineState();
    STATE.workgroupInlineBureau = bureauOrAll || STATE.bureaus[0];
    if (STATE.workgroupInlineBureau !== 'ALL') {
      ensureWorkgroupInlineDraftForBureau(STATE.workgroupInlineBureau);
    }
    if (typeof renderSummaryView === 'function') renderSummaryView();
  }

  function onWorkgroupSearchInput(val) {
    ensureWorkgroupInlineState();
    STATE.workgroupInlineSearch = String(val || '');
    const panel = document.getElementById('summaryExtraPanel');
    if (panel) {
      renderFormWorkgroupInlineWorkspace(panel);
      const inp = document.getElementById('workgroupAllSearchInput');
      if (inp) {
        inp.focus();
        const len = inp.value.length;
        try { inp.setSelectionRange(len, len); } catch (e) {}
      }
    }
  }

  function addWorkgroupInlineRows(bureauName, count) {
    const rows = ensureWorkgroupInlineDraftForBureau(bureauName);
    const n = Math.max(1, Number(count) || 1);
    for (let i = 0; i < n; i++) {
      rows.push(createEmptyWorkgroupRow(''));
    }
    const panel = document.getElementById('summaryExtraPanel');
    if (panel) renderFormWorkgroupInlineWorkspace(panel);
  }

  function removeWorkgroupInlineRow(bureauName, rowIdx) {
    const rows = ensureWorkgroupInlineDraftForBureau(bureauName);
    rows.splice(rowIdx, 1);
    if (rows.length === 0) {
      rows.push(createEmptyWorkgroupRow(''));
    }
    STATE.workgroupInlineDirty[bureauName] = true;
    const panel = document.getElementById('summaryExtraPanel');
    if (panel) renderFormWorkgroupInlineWorkspace(panel);
    if (typeof scheduleSummaryDashboardUpdate === 'function') scheduleSummaryDashboardUpdate();
  }

  function onWorkgroupInlineCellInput(bureauName, rowIdx, fieldKey, val) {
    const rows = ensureWorkgroupInlineDraftForBureau(bureauName);
    if (!rows[rowIdx]) return;

    if (fieldKey === 'repCount') {
      const n = Number(String(val || '0').replace(/,/g, ''));
      rows[rowIdx][fieldKey] = isNaN(n) ? 0 : Math.max(0, n);
    } else {
      rows[rowIdx][fieldKey] = String(val != null ? val : '');
    }

    STATE.workgroupInlineDirty[bureauName] = true;
    updateWorkgroupLiveFooterAndBadge(bureauName);
    if (typeof scheduleSummaryDashboardUpdate === 'function') scheduleSummaryDashboardUpdate();
  }

  /**
   * กด Enter / ลูกศรขึ้น-ลง เลื่อนแถวในตารางเอกสาร 1-2 (กด Enter แถวสุดท้ายจะเพิ่มแถวใหม่อัตโนมัติ)
   */
  function onWorkgroupInlineCellKeyDown(evt, bureauName, rowIdx, colIdx) {
    if (!evt) return;
    const key = evt.key;
    if (key !== 'Enter' && key !== 'ArrowDown' && key !== 'ArrowUp') return;

    evt.preventDefault();
    const rows = ensureWorkgroupInlineDraftForBureau(bureauName);
    const delta = (key === 'ArrowUp') ? -1 : 1;
    const targetRow = rowIdx + delta;

    if (targetRow < 0) return;
    if (targetRow >= rows.length) {
      if (key === 'Enter') {
        rows.push(createEmptyWorkgroupRow(''));
        const panel = document.getElementById('summaryExtraPanel');
        if (panel) renderFormWorkgroupInlineWorkspace(panel);
      } else {
        return;
      }
    }

    const nextInput = document.querySelector(
      '#workgroupInlineTableBody input[data-wgrow="' + targetRow + '"][data-wgcol="' + colIdx + '"]'
    );
    if (nextInput) {
      nextInput.focus();
      if (typeof nextInput.select === 'function') {
        try { nextInput.select(); } catch (e) {}
      }
    }
  }

  /**
   * วางข้อมูลหลายแถว/หลายคอลัมน์จาก Excel ด้วย Ctrl+V (ตรวจจับและตัดคอลัมน์ "ลำดับ" ที่ก๊อปติดมาอัตโนมัติ)
   */
  function onWorkgroupInlineCellPaste(evt, bureauName, startRowIdx, startFieldIdx) {
    const clip = (evt.clipboardData || window.clipboardData).getData('text');
    if (!clip || (!clip.includes('\t') && !clip.includes('\n'))) return;
    evt.preventDefault();

    const rows = ensureWorkgroupInlineDraftForBureau(bureauName);
    const lines = clip.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter(l => l.trim() !== '');
    if (!lines.length) return;

    // รองรับกรณีผู้ใช้ก๊อปติดคอลัมน์ "ลำดับ" (1, 2, 3...) มาจาก Excel ด้วย
    let shiftOffset = 0;
    const firstParts = lines[0].split('\t').map(s => s.trim());
    if (startFieldIdx === 0 && firstParts.length >= 4 && /^\d{1,4}$/.test(firstParts[0])) {
      shiftOffset = -1;
    }

    lines.forEach((line, rOff) => {
      const targetIdx = startRowIdx + rOff;
      while (rows.length <= targetIdx) {
        rows.push(createEmptyWorkgroupRow(''));
      }
      const rowObj = rows[targetIdx];
      const parts = line.split('\t');
      parts.forEach((rawCell, cOff) => {
        const mappedColIdx = startFieldIdx + cOff + shiftOffset;
        if (mappedColIdx < 0 || mappedColIdx >= WORKGROUP_FIELD_ORDER.length) return;
        const fKey = WORKGROUP_FIELD_ORDER[mappedColIdx];
        const cellStr = String(rawCell != null ? rawCell : '').trim();
        if (fKey === 'repCount') {
          const numMatch = cellStr.replace(/,/g, '').match(/\d+/);
          rowObj[fKey] = numMatch ? Number(numMatch[0]) : 0;
        } else if (fKey === 'orderStatus') {
          rowObj[fKey] = normalizeWorkgroupOrderStatus(cellStr);
        } else {
          rowObj[fKey] = cellStr;
        }
      });
    });

    STATE.workgroupInlineDirty[bureauName] = true;
    if (typeof renderSummaryView === 'function') renderSummaryView();
    showToast('วางข้อมูลเอกสาร 1-2 ลง ' + bureauName + ' สำเร็จ (' + lines.length + ' แถว) กดปุ่มบันทึกเพื่อยืนยัน', 'success');
  }

  // ==========================================================================
  // 4. บันทึกทับเอกสาร 1-2 ราย บช. (saveFormWorkgroupInline) และส่งออก CSV
  // ==========================================================================
  function saveFormWorkgroupInline(onCompleteCallback) {
    ensureWorkgroupInlineState();
    let curB = STATE.workgroupInlineBureau || STATE.bureaus[0];
    if (curB === 'ALL') {
      const dirtyBureaus = STATE.bureaus.filter(b => STATE.workgroupInlineDirty && STATE.workgroupInlineDirty[b]);
      if (dirtyBureaus.length === 0) {
        showToast('กรุณาเลือกแท็บ บช./ภ. ที่ต้องการบันทึกข้อมูลเอกสาร 1-2', 'info');
        if (typeof onCompleteCallback === 'function') onCompleteCallback(true);
        return;
      }
      curB = dirtyBureaus[0];
      STATE.workgroupInlineBureau = curB;
    }

    const bureauName = curB;
    const rows = ensureWorkgroupInlineDraftForBureau(bureauName);
    const reportPeriod = getElVal('summaryReportPeriod', '').trim();

    const cleanRows = rows
      .map(r => ({
        division: String(r.division || '').trim(),
        station: String(r.station || '').trim(),
        orderStatus: normalizeWorkgroupOrderStatus(r.orderStatus),
        repCount: Math.max(0, Number(r.repCount || 0) || 0),
        contactPhone: String(r.contactPhone || '').trim(),
        note: String(r.note || '').trim()
      }))
      .filter(isFormWorkgroupRowFilled);

    const topBtn = document.getElementById('summarySaveBtn');
    const inlineBtn = document.getElementById('workgroupInlineSaveBtn');
    if (topBtn) { topBtn.disabled = true; topBtn.textContent = 'กำลังบันทึก...'; }
    if (inlineBtn) { inlineBtn.disabled = true; inlineBtn.textContent = 'กำลังบันทึก...'; }

    const payload = {
      bureauName: bureauName,
      rows: cleanRows,
      reportPeriod: reportPeriod
    };

    const applySavedState = (msg, returnedList, returnedSummaryMap) => {
      if (topBtn) { topBtn.disabled = false; topBtn.textContent = '💾 บันทึกเอกสาร 1-2 (' + bureauName + ')'; }
      if (inlineBtn) { inlineBtn.disabled = false; inlineBtn.textContent = '💾 บันทึกเอกสาร 1-2 (' + bureauName + ')'; }

      if (returnedList) {
        STATE.formWorkgroupList = returnedList;
      } else {
        if (!STATE.formWorkgroupList) STATE.formWorkgroupList = {};
        STATE.formWorkgroupList[bureauName] = cleanRows;
      }

      delete STATE.workgroupInlineDrafts[bureauName];
      STATE.workgroupInlineDirty[bureauName] = false;

      if (!STATE.bureauSummaries.FORM_WORKGROUP) STATE.bureauSummaries.FORM_WORKGROUP = {};
      if (returnedSummaryMap && returnedSummaryMap[bureauName]) {
        STATE.bureauSummaries.FORM_WORKGROUP[bureauName] = returnedSummaryMap[bureauName];
      } else {
        const m = getWorkgroupBureauMetrics(bureauName);
        STATE.bureauSummaries.FORM_WORKGROUP[bureauName] = {
          updatedAt: new Date().toLocaleDateString('th-TH') + ' ' + new Date().toTimeString().slice(0, 8),
          reportPeriod: reportPeriod,
          data: {
            stationCount: m.stationCount,
            orderDoneCount: m.doneCount,
            orderPendingCount: m.pendingCount,
            totalReps: m.totalReps,
            note: m.divCount > 0 ? ('ครอบคลุม ' + m.divCount + ' บก./ภ.จว.') : ''
          }
        };
      }

      if (typeof renderSummaryView === 'function') renderSummaryView();
      showToast(msg, 'success');

      // หากบันทึกผ่านระบบ Unsaved Guard และยังมี บช. อื่นที่แก้ไขค้างอยู่ ให้ทยอยบันทึกต่อจนครบ
      if (typeof onCompleteCallback === 'function') {
        const nextDirty = STATE.bureaus.find(b => STATE.workgroupInlineDirty && STATE.workgroupInlineDirty[b]);
        if (nextDirty) {
          STATE.workgroupInlineBureau = nextDirty;
          saveFormWorkgroupInline(onCompleteCallback);
        } else {
          onCompleteCallback(true);
        }
      }
    };

    if (IS_GAS) {
      google.script.run
        .withSuccessHandler(res => {
          if (res && res.success) {
            const updatedSummaryObj = res.bureauSummaryFormWorkgroup
              ? { [bureauName]: res.bureauSummaryFormWorkgroup[bureauName] }
              : null;
            applySavedState(res.message, res.formWorkgroupList, updatedSummaryObj);
          } else {
            if (topBtn) { topBtn.disabled = false; topBtn.textContent = '💾 บันทึกเอกสาร 1-2 (' + bureauName + ')'; }
            if (inlineBtn) { inlineBtn.disabled = false; inlineBtn.textContent = '💾 บันทึกเอกสาร 1-2 (' + bureauName + ')'; }
            showToast('บันทึกไม่สำเร็จ: ' + (res && res.message ? res.message : ''), 'error');
            if (typeof onCompleteCallback === 'function') onCompleteCallback(false);
          }
        })
        .withFailureHandler(err => {
          if (topBtn) { topBtn.disabled = false; topBtn.textContent = '💾 บันทึกเอกสาร 1-2 (' + bureauName + ')'; }
          if (inlineBtn) { inlineBtn.disabled = false; inlineBtn.textContent = '💾 บันทึกเอกสาร 1-2 (' + bureauName + ')'; }
          showToast('เกิดข้อผิดพลาด: ' + err.message, 'error');
          if (typeof onCompleteCallback === 'function') onCompleteCallback(false);
        })
        .saveFormWorkgroupBatch(payload);
    } else {
      setTimeout(() => {
        const m = getWorkgroupBureauMetrics(bureauName);
        applySavedState(
          'บันทึกเอกสาร 1-2 คณะทำงานขับเคลื่อนฯ ของ ' + bureauName + ' เรียบร้อยแล้ว (' + m.stationCount + ' สถานี, ผู้แทน ' + m.totalReps + ' นาย) (โหมดทดสอบ)',
          null,
          null
        );
      }, 150);
    }
  }

  /**
   * ส่งออกรายงานเอกสาร 1-2 คณะทำงานขับเคลื่อนงานตำรวจชุมชนประจำสถานี เป็นไฟล์ CSV (รองรับ BOM ภาษาไทยเปิดใน Excel ไม่เพี้ยน)
   * เรียกใช้โดย exportSummaryCSV() ใน JS_04_Summary_Engine.html
   */
  function exportFormWorkgroupCSV() {
    try {
      ensureWorkgroupInlineState();
      const csvCell = (v) => '"' + String(v != null ? v : '').replace(/"/g, '""') + '"';
      const targetBureaus = (STATE.workgroupInlineBureau && STATE.workgroupInlineBureau !== 'ALL')
        ? [STATE.workgroupInlineBureau]
        : STATE.bureaus;
      const headers = [
        'ลำดับ',
        'บช./ภ.',
        'บก./ภ.จว.',
        'รายชื่อสถานี',
        'คำสั่งจัดตั้งคณะทำงานฯ (ดำเนินการแล้ว/อยู่ระหว่างดำเนินการ)',
        'ผู้แทนจากสายงานต่าง ๆ ในพื้นที่ (จำนวน......นาย)',
        'เบอร์โทรติดต่อ (เลขาคณะทำงานฯ ที่รับผิดชอบภาพรวม)',
        'หมายเหตุ'
      ];
      const csvRows = [headers.map(csvCell).join(',')];

      let seq = 0;
      let sumReps = 0;
      targetBureaus.forEach(bName => {
        getLiveWorkgroupActiveRows(bName).forEach(r => {
          seq++;
          const reps = Math.max(0, Number(r.repCount || 0) || 0);
          sumReps += reps;
          csvRows.push([
            seq,
            csvCell(bName),
            csvCell(r.division || ''),
            csvCell(r.station || ''),
            csvCell(r.orderStatus || ''),
            reps,
            csvCell(r.contactPhone || ''),
            csvCell(r.note || '')
          ].join(','));
        });
      });

      csvRows.push(['', csvCell('รวมทั้งสิ้น'), '', csvCell(seq + ' สถานี'), '', sumReps, '', ''].join(','));

      const blob = new Blob(['\uFEFF' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const suffix = (STATE.workgroupInlineBureau && STATE.workgroupInlineBureau !== 'ALL')
        ? ('_' + STATE.workgroupInlineBureau)
        : '_ทั้งหมด10บช';
      a.download = 'เอกสาร1-2_คณะทำงานขับเคลื่อนงานตร.ชุมชน' + suffix + '_' + new Date().toISOString().slice(0, 10) + '.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('ส่งออกไฟล์เอกสาร 1-2 คณะทำงานขับเคลื่อนฯ (CSV) เรียบร้อยแล้ว (' + seq + ' สถานี)', 'success');
    } catch (err) {
      showToast('ส่งออกไฟล์ CSV ไม่สำเร็จ: ' + err.message, 'error');
    }
  }
