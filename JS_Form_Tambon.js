/**
   * ==========================================================================
   * ระบบรวบรวมไฟล์และติดตามการรายงาน ชมส. ปีงบประมาณ พ.ศ. 2570
   * ไฟล์ฝั่งหน้าเว็บ 4/4 (แตกจาก Scripts_Summary): JS_Form_Tambon.html
   * เรียกใช้ต่อจาก JS_Form_1_2_Roster.html ผ่าน <?!= include('JS_Form_Tambon'); ?>
   * หน้าที่:
   *   1. จัดการสถานะและ Draft รายงานรายสถานีของ เอกสาร 1-1 ตำรวจประจำตำบล แยกตาม 10 บช.
   *   2. คำนวณยอดสรุปราย บช. (จำนวนสถานี, ดำเนินการแล้ว/อยู่ระหว่างดำเนินการ, จุดรับผิดชอบ, ผู้รับผิดชอบ)
   *   3. วาดตารางกรอกรายละเอียดรายสถานีตรงตามแบบฟอร์ม เอกสาร ๑-๑ และโหมดดูรวมทั้ง 10 บช. พร้อมค้นหา
   *   4. รองรับการวางตาราง Ctrl+V จาก Excel (ตัดคอลัมน์ลำดับอัตโนมัติ) และกด Enter / ↑↓ เลื่อนแถว
   *   5. บันทึกทับราย บช. ผ่าน saveFormTambonBatch() และส่งออกไฟล์ CSV ภาษาไทย
   * ==========================================================================
   */

  // ลำดับคอลัมน์กรอกข้อมูลของแบบรายงาน เอกสาร ๑-๑ ตำรวจประจำตำบล (ตรงตามแบบฟอร์มราชการ)
  const TAMBON_FIELD_ORDER = [
    'division',
    'station',
    'orderStatus',
    'areaPoints',
    'assignedOfficers',
    'contactPhone',
    'note'
  ];

  // ==========================================================================
  // 1. ตัวช่วยจัดการโครงสร้างแถว, State, Draft และการคำนวณยอดของเอกสาร 1-1
  // ==========================================================================
  function isFormTambonRowFilled(r) {
    if (!r) return false;
    return Boolean(
      String(r.division || '').trim() ||
      String(r.station || '').trim() ||
      String(r.orderStatus || '').trim() ||
      (Number(r.areaPoints || 0) || 0) > 0 ||
      (Number(r.assignedOfficers || 0) || 0) > 0 ||
      String(r.contactPhone || '').trim() ||
      String(r.note || '').trim()
    );
  }

  function createEmptyTambonRow(defaultDivision) {
    return {
      division: defaultDivision || '',
      station: '',
      orderStatus: '',
      areaPoints: 0,
      assignedOfficers: 0,
      contactPhone: '',
      note: ''
    };
  }

  function ensureTambonInlineState() {
    if (!STATE.tambonInlineBureau) {
      STATE.tambonInlineBureau = (STATE.bureaus && STATE.bureaus[0]) ? STATE.bureaus[0] : 'บช.น.';
    }
    if (!STATE.tambonInlineDrafts) STATE.tambonInlineDrafts = {};
    if (!STATE.tambonInlineDirty) STATE.tambonInlineDirty = {};
    if (typeof STATE.tambonInlineSearch !== 'string') STATE.tambonInlineSearch = '';
  }

  function ensureTambonInlineDraftForBureau(bureauName) {
    ensureTambonInlineState();
    if (!bureauName || bureauName === 'ALL') return [];
    if (!Array.isArray(STATE.tambonInlineDrafts[bureauName])) {
      const existingList = (STATE.formTambonList && Array.isArray(STATE.formTambonList[bureauName]))
        ? STATE.formTambonList[bureauName]
        : [];
      if (existingList.length > 0) {
        STATE.tambonInlineDrafts[bureauName] = existingList.map(item => ({
          division: String(item.division || ''),
          station: String(item.station || ''),
          orderStatus: String(item.orderStatus || ''),
          areaPoints: Number(String(item.areaPoints != null ? item.areaPoints : '0').replace(/,/g, '')) || 0,
          assignedOfficers: Number(String(item.assignedOfficers != null ? item.assignedOfficers : '0').replace(/,/g, '')) || 0,
          contactPhone: String(item.contactPhone || ''),
          note: String(item.note || '')
        }));
      } else {
        STATE.tambonInlineDrafts[bureauName] = [
          createEmptyTambonRow(''),
          createEmptyTambonRow(''),
          createEmptyTambonRow('')
        ];
      }
    }
    return STATE.tambonInlineDrafts[bureauName];
  }

  /**
   * คืนรายการสถานีที่มีข้อมูลจริงของ บช. ที่ระบุ (ใช้ร่วมกับ KPI, กราฟ, LINE และ CSV)
   */
  function getLiveTambonActiveRows(bureauName) {
    ensureTambonInlineState();
    if (STATE.tambonInlineDrafts && Array.isArray(STATE.tambonInlineDrafts[bureauName])) {
      return STATE.tambonInlineDrafts[bureauName].filter(isFormTambonRowFilled);
    }
    const stored = (STATE.formTambonList && Array.isArray(STATE.formTambonList[bureauName]))
      ? STATE.formTambonList[bureauName]
      : [];
    return stored.filter(isFormTambonRowFilled);
  }

  /**
   * จัดมาตรฐานข้อความสถานะคำสั่งแต่งตั้งให้ตรงตามตัวเลือกมาตรฐาน
   */
  function normalizeTambonOrderStatus(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    if (s.includes('อยู่ระหว่าง')) return 'อยู่ระหว่างดำเนินการ';
    if (s.includes('ดำเนินการแล้ว') || s.includes('เรียบร้อย') || s.includes('เสร็จสิ้น')) return 'ดำเนินการแล้ว';
    return s;
  }

  /**
   * สรุปตัวเลขชี้วัดของเอกสาร 1-1 ประจำ บช. ที่ระบุ (ใช้กับ KPI, กราฟ, LINE และแถวรวมท้ายตาราง)
   */
  function getTambonBureauMetrics(bureauName) {
    const list = getLiveTambonActiveRows(bureauName);
    let doneCount = 0;
    let pendingCount = 0;
    let otherStatusCount = 0;
    let totalPoints = 0;
    let totalOfficers = 0;
    const divSet = new Set();

    list.forEach(item => {
      const dv = String(item.division || '').trim();
      if (dv) divSet.add(dv);
      const st = String(item.orderStatus || '').trim();
      if (st.includes('ดำเนินการแล้ว')) doneCount++;
      else if (st.includes('อยู่ระหว่าง')) pendingCount++;
      else otherStatusCount++;
      totalPoints += Math.max(0, Number(item.areaPoints || 0) || 0);
      totalOfficers += Math.max(0, Number(item.assignedOfficers || 0) || 0);
    });

    return {
      stationCount: list.length,
      doneCount: doneCount,
      pendingCount: pendingCount,
      otherStatusCount: otherStatusCount,
      totalPoints: totalPoints,
      totalOfficers: totalOfficers,
      divCount: divSet.size
    };
  }

  // ==========================================================================
  // 2. วาดพื้นที่ทำงานตารางรายงานตำรวจประจำตำบล (Inline Station Workspace)
  // ==========================================================================
  function renderFormTambonInlineWorkspace(panel) {
    if (!panel) return;
    ensureTambonInlineState();
    const curB = STATE.tambonInlineBureau || STATE.bureaus[0];
    const isAllMode = (curB === 'ALL');

    // แถบปุ่มสลับ 10 บช. พร้อมตัวเลขจำนวนสถานีและจุดแจ้งเตือนยังไม่บันทึก
    let grandStationsAll = 0;
    const bureauTabHtml = STATE.bureaus.map(bName => {
      const cnt = getLiveTambonActiveRows(bName).length;
      grandStationsAll += cnt;
      const isActive = (curB === bName);
      const isDirty = Boolean(STATE.tambonInlineDirty && STATE.tambonInlineDirty[bName]);
      const btnCls = isActive
        ? 'bg-navy-700 text-white border-navy-700 shadow-xs'
        : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300';
      const dirtyDot = isDirty
        ? '<span class="ml-1 inline-block w-2 h-2 rounded-full bg-amber-400" title="มีการแก้ไขยังไม่บันทึก"></span>'
        : '';
      return (
        '<button type="button" onclick="switchTambonInlineBureau(\'' + escapeJs(bName) + '\')" ' +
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
      '<button type="button" onclick="switchTambonInlineBureau(\'ALL\')" ' +
        'class="px-3 py-1.5 rounded-xl text-xs font-bold border transition inline-flex items-center gap-1 ' + allTabCls + '">' +
        '<span>📋 ดูรวมทั้งหมด (10 บช.)</span>' +
        '<span class="px-1.5 py-0.5 rounded-md text-[10px] ' + (isAllMode ? 'bg-white/20 text-white' : 'bg-white text-indigo-800') + '">' + grandStationsAll + '</span>' +
      '</button>';

    // โหมดดูรวมทั้ง 10 บช. พร้อมช่องค้นหาทันที
    if (isAllMode) {
      const q = String(STATE.tambonInlineSearch || '').toLowerCase().trim();
      const allRows = [];
      let sumPointsAll = 0;
      let sumOfficersAll = 0;
      let sumDoneAll = 0;
      let sumPendAll = 0;

      STATE.bureaus.forEach(bName => {
        getLiveTambonActiveRows(bName).forEach(rec => {
          const item = Object.assign({ bureauName: bName }, rec);
          if (q) {
            const hay = [bName, item.division, item.station, item.orderStatus, item.contactPhone, item.note].join(' ').toLowerCase();
            if (!hay.includes(q)) return;
          }
          sumPointsAll += Math.max(0, Number(item.areaPoints || 0) || 0);
          sumOfficersAll += Math.max(0, Number(item.assignedOfficers || 0) || 0);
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
                '<td class="px-2.5 py-2 text-right font-bold text-navy-900">' + (Number(r.areaPoints || 0) || 0).toLocaleString() + '</td>' +
                '<td class="px-2.5 py-2 text-right font-bold text-indigo-800">' + (Number(r.assignedOfficers || 0) || 0).toLocaleString() + '</td>' +
                '<td class="px-2.5 py-2 font-mono whitespace-nowrap">' + escapeHtml(r.contactPhone || '-') + '</td>' +
                '<td class="px-2.5 py-2 text-slate-600">' + escapeHtml(r.note || '-') + '</td>' +
                '<td class="px-2 py-2 text-center no-print">' +
                  '<button type="button" onclick="switchTambonInlineBureau(\'' + escapeJs(r.bureauName) + '\')" ' +
                    'class="px-2 py-1 rounded-lg text-[11px] font-bold bg-blue-50 hover:bg-blue-100 text-navy-800 border border-blue-200 transition">แก้ไข</button>' +
                '</td>' +
              '</tr>'
            );
          }).join('')
        : '<tr><td colspan="10" class="p-8 text-center text-slate-400">ยังไม่มีข้อมูลเอกสาร 1-1 ตำรวจประจำตำบล หรือไม่พบรายการตามคำค้นหา</td></tr>';

      panel.innerHTML =
        '<div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">' +
          '<div class="px-4 py-3 bg-navy-900 text-white flex flex-wrap items-center justify-between gap-2">' +
            '<div>' +
              '<h3 class="text-sm sm:text-base font-bold">เอกสาร ๑-๑ แบบรายงานการออกคำสั่งแต่งตั้งเจ้าหน้าที่ตำรวจประจำตำบล และการแบ่งพื้นที่รับผิดชอบ ประจำปีงบประมาณ พ.ศ. ๒๕๗๐ (รวมทั้ง 10 บช.)</h3>' +
              '<p class="text-[11px] text-blue-200">เลือกแท็บชื่อ บช./ภ. ด้านล่างเพื่อกรอกหรือแก้ไขข้อมูลรายสถานีโดยตรง</p>' +
            '</div>' +
            '<span class="px-2.5 py-1 rounded-lg bg-white/15 text-xs font-bold text-amber-200">รวม ' + allRows.length.toLocaleString() + ' สถานี</span>' +
          '</div>' +
          '<div class="px-4 py-3 bg-slate-50 border-b border-slate-200 space-y-2.5 no-print">' +
            '<div class="flex flex-wrap items-center gap-1.5">' + bureauTabHtml + allTabBtn + '</div>' +
            '<div class="flex flex-wrap items-center justify-between gap-2">' +
              '<input id="tambonAllSearchInput" type="text" value="' + escapeHtml(STATE.tambonInlineSearch || '') + '" oninput="onTambonSearchInput(this.value)" ' +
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
                  '<th class="px-2.5 py-2.5 text-left min-w-[135px]">บก./ภ.จว.</th>' +
                  '<th class="px-2.5 py-2.5 text-left min-w-[140px]">รายชื่อสถานี</th>' +
                  '<th class="px-2.5 py-2.5 text-center min-w-[195px]">คำสั่งแต่งตั้ง จนท. ระดับตำบล<div class="text-[10px] font-normal opacity-80">(ดำเนินการแล้ว/อยู่ระหว่างดำเนินการ)</div></th>' +
                  '<th class="px-2.5 py-2.5 text-right min-w-[130px]">การกำหนดพื้นที่รับผิดชอบ<div class="text-[10px] font-normal opacity-80">(จำนวนกี่จุด)</div></th>' +
                  '<th class="px-2.5 py-2.5 text-right min-w-[140px]">การมอบหมายผู้รับผิดชอบในภาพรวม<div class="text-[10px] font-normal opacity-80">(จำนวน......นาย)</div></th>' +
                  '<th class="px-2.5 py-2.5 text-left min-w-[155px]">เบอร์โทรติดต่อ<div class="text-[10px] font-normal opacity-80">(หัวหน้าชุดรับผิดชอบภาพรวม)</div></th>' +
                  '<th class="px-2.5 py-2.5 text-left min-w-[140px]">หมายเหตุ</th>' +
                  '<th class="px-2 py-2.5 text-center w-16 no-print">จัดการ</th>' +
                '</tr>' +
              '</thead>' +
              '<tbody class="divide-y divide-slate-200">' + allBodyHtml + '</tbody>' +
              '<tfoot>' +
                '<tr class="bg-navy-50 text-navy-900 font-extrabold border-t-2 border-navy-600/30">' +
                  '<td colspan="4" class="px-3 py-2.5 text-right">รวมทั้งหมด (' + allRows.length.toLocaleString() + ' สถานี)</td>' +
                  '<td class="px-2.5 py-2.5 text-center text-[11px] text-emerald-800">แล้ว ' + sumDoneAll.toLocaleString() + ' / ระหว่าง ' + sumPendAll.toLocaleString() + '</td>' +
                  '<td class="px-2.5 py-2.5 text-right">' + sumPointsAll.toLocaleString() + ' จุด</td>' +
                  '<td class="px-2.5 py-2.5 text-right text-indigo-800">' + sumOfficersAll.toLocaleString() + ' นาย</td>' +
                  '<td colspan="3"></td>' +
                '</tr>' +
              '</tfoot>' +
            '</table>' +
          '</div>' +
        '</div>';
      return;
    }

    // โหมดกรอกและแก้ไขรายละเอียดรายสถานีของ บช. ที่เลือกโดยตรง (ตรงตามแบบฟอร์ม เอกสาร ๑-๑)
    const draftRows = ensureTambonInlineDraftForBureau(curB);
    const metrics = getTambonBureauMetrics(curB);
    const isDirty = Boolean(STATE.tambonInlineDirty && STATE.tambonInlineDirty[curB]);
    const divsForBureau = (STATE.bureauDivisions && STATE.bureauDivisions[curB]) ? STATE.bureauDivisions[curB] : [];
    const datalistOpts = divsForBureau.map(d => '<option value="' + escapeHtml(d) + '"></option>').join('');

    const editableRowsHtml = draftRows.map((row, idx) => {
      const cellsHtml = TAMBON_FIELD_ORDER.map((fKey, cIdx) => {
        if (fKey === 'areaPoints' || fKey === 'assignedOfficers') {
          const numVal = Math.max(0, Number(row[fKey] || 0) || 0);
          return (
            '<td class="px-1.5 py-1.5">' +
              '<input type="number" min="0" step="1" value="' + numVal + '" placeholder="0" ' +
                'data-tbrow="' + idx + '" data-tbcol="' + cIdx + '" ' +
                'oninput="onTambonInlineCellInput(\'' + escapeJs(curB) + '\', ' + idx + ', \'' + fKey + '\', this.value)" ' +
                'onkeydown="onTambonInlineCellKeyDown(event, \'' + escapeJs(curB) + '\', ' + idx + ', ' + cIdx + ')" ' +
                'onpaste="onTambonInlineCellPaste(event, \'' + escapeJs(curB) + '\', ' + idx + ', ' + cIdx + ')" ' +
                'class="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-right text-navy-900 bg-white outline-none focus:ring-2 focus:ring-navy-600" />' +
            '</td>'
          );
        }

        const val = String(row[fKey] != null ? row[fKey] : '');
        let listAttr = '';
        let ph = '';
        let extraCls = 'border-slate-300 bg-white text-slate-800';

        if (fKey === 'division') {
          listAttr = 'list="tambonInlineDivDatalist"';
          ph = 'บก./ภ.จว.';
        } else if (fKey === 'station') {
          ph = 'เช่น สน./สภ....';
        } else if (fKey === 'orderStatus') {
          listAttr = 'list="tambonOrderStatusDatalist"';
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
              'data-tbrow="' + idx + '" data-tbcol="' + cIdx + '" ' +
              'oninput="onTambonInlineCellInput(\'' + escapeJs(curB) + '\', ' + idx + ', \'' + fKey + '\', this.value)" ' +
              'onkeydown="onTambonInlineCellKeyDown(event, \'' + escapeJs(curB) + '\', ' + idx + ', ' + cIdx + ')" ' +
              'onpaste="onTambonInlineCellPaste(event, \'' + escapeJs(curB) + '\', ' + idx + ', ' + cIdx + ')" ' +
              'class="w-full px-2 py-1.5 rounded-lg border text-xs font-medium outline-none focus:ring-2 focus:ring-navy-600 focus:border-navy-600 ' + extraCls + '" />' +
          '</td>'
        );
      }).join('');

      return (
        '<tr class="hover:bg-slate-50/80">' +
          '<td class="px-2 py-1.5 text-center font-bold text-slate-500">' + (idx + 1) + '</td>' +
          cellsHtml +
          '<td class="px-1.5 py-1.5 text-center no-print">' +
            '<button type="button" onclick="removeTambonInlineRow(\'' + escapeJs(curB) + '\', ' + idx + ')" title="ลบแถวนี้" ' +
              'class="px-2 py-1 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50 transition">&times;</button>' +
          '</td>' +
        '</tr>'
      );
    }).join('');

    panel.innerHTML =
      '<div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">' +
        '<div class="px-4 py-3 bg-navy-900 text-white flex flex-wrap items-center justify-between gap-2">' +
          '<div>' +
            '<h3 class="text-sm sm:text-base font-bold">เอกสาร ๑-๑ แบบรายงานการออกคำสั่งแต่งตั้งเจ้าหน้าที่ตำรวจประจำตำบล และการแบ่งพื้นที่รับผิดชอบ — สังกัด ' + escapeHtml(curB) + '</h3>' +
            '<p class="text-[11px] text-blue-200">กด <b>Enter / ↑↓</b> เลื่อนแถวเหมือน Excel &bull; รองรับการก๊อปวาง <b>Ctrl+V</b> จาก Excel ลงช่อง <b>บก./ภ.จว.</b> ได้ทันที</p>' +
          '</div>' +
          '<div class="flex flex-wrap items-center gap-2">' +
            '<span id="tambonInlineActiveBadge" class="px-2.5 py-1 rounded-lg bg-white/15 text-xs font-bold text-amber-200">' + escapeHtml(curB) + ': ' + metrics.stationCount.toLocaleString() + ' สถานี • ' + metrics.totalPoints.toLocaleString() + ' จุด • ' + metrics.totalOfficers.toLocaleString() + ' นาย</span>' +
            '<span id="tambonInlineDirtyBadge" class="' + (isDirty ? '' : 'hidden ') + 'px-2.5 py-1 rounded-lg bg-amber-400 text-navy-900 text-xs font-extrabold">มีการแก้ไข (ยังไม่บันทึก)</span>' +
          '</div>' +
        '</div>' +

        '<div class="px-4 py-3 bg-slate-50 border-b border-slate-200 space-y-2.5 no-print">' +
          '<div class="flex flex-wrap items-center gap-1.5">' + bureauTabHtml + allTabBtn + '</div>' +
          '<div class="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/70">' +
            '<span class="text-[11px] text-slate-600">💡 เคล็ดลับ: ช่องคำสั่งแต่งตั้งพิมพ์หรือคลิกเลือก <b>ดำเนินการแล้ว</b> / <b>อยู่ระหว่างดำเนินการ</b> ได้ &bull; กด <b>Enter</b> แถวสุดท้ายเพื่อเพิ่มแถวใหม่</span>' +
            '<div class="flex flex-wrap items-center gap-2">' +
              '<button type="button" onclick="addTambonInlineRows(\'' + escapeJs(curB) + '\', 1)" ' +
                'class="px-3 py-1.5 rounded-xl text-xs font-bold bg-white hover:bg-slate-100 text-navy-800 border border-slate-300 shadow-xs transition">+ เพิ่ม 1 แถว</button>' +
              '<button type="button" onclick="addTambonInlineRows(\'' + escapeJs(curB) + '\', 5)" ' +
                'class="px-3 py-1.5 rounded-xl text-xs font-bold bg-white hover:bg-slate-100 text-navy-800 border border-slate-300 shadow-xs transition">+ เพิ่ม 5 แถว</button>' +
              '<button id="tambonInlineSaveBtn" type="button" onclick="saveFormTambonInline()" ' +
                'class="px-4 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition disabled:opacity-60">💾 บันทึกเอกสาร 1-1 (' + escapeHtml(curB) + ')</button>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="overflow-x-auto custom-scroll">' +
          '<table class="summary-table text-xs">' +
            '<thead>' +
              '<tr class="header-tier-1">' +
                '<th class="px-2 py-2.5 text-center w-12">ลำดับ</th>' +
                '<th class="px-2.5 py-2.5 text-left min-w-[140px]">บก./ภ.จว.</th>' +
                '<th class="px-2.5 py-2.5 text-left min-w-[145px]">รายชื่อสถานี</th>' +
                '<th class="px-2.5 py-2.5 text-center min-w-[215px]">คำสั่งแต่งตั้ง จนท. ระดับตำบล<div class="text-[10px] font-normal opacity-80">(ดำเนินการแล้ว/อยู่ระหว่างดำเนินการ)</div></th>' +
                '<th class="px-2.5 py-2.5 text-center min-w-[140px]">การกำหนดพื้นที่รับผิดชอบ<div class="text-[10px] font-normal opacity-80">(จำนวนกี่จุด)</div></th>' +
                '<th class="px-2.5 py-2.5 text-center min-w-[155px]">การมอบหมายผู้รับผิดชอบในภาพรวม<div class="text-[10px] font-normal opacity-80">(จำนวน......นาย)</div></th>' +
                '<th class="px-2.5 py-2.5 text-left min-w-[165px]">เบอร์โทรติดต่อ<div class="text-[10px] font-normal opacity-80">(หัวหน้าชุดรับผิดชอบภาพรวม)</div></th>' +
                '<th class="px-2.5 py-2.5 text-left min-w-[150px]">หมายเหตุ</th>' +
                '<th class="px-2 py-2.5 text-center w-11 no-print">ลบ</th>' +
              '</tr>' +
            '</thead>' +
            '<tbody id="tambonInlineTableBody" class="divide-y divide-slate-200">' + editableRowsHtml + '</tbody>' +
            '<tfoot id="tambonInlineTableFoot">' +
              '<tr class="bg-navy-50 text-navy-900 font-extrabold border-t-2 border-navy-600/30">' +
                '<td colspan="3" class="px-3 py-2.5 text-right">รวมทั้ง ' + escapeHtml(curB) + ' (' + metrics.stationCount.toLocaleString() + ' สถานี)</td>' +
                '<td class="px-2.5 py-2.5 text-center text-[11px] text-emerald-800">แล้ว ' + metrics.doneCount.toLocaleString() + ' / ระหว่าง ' + metrics.pendingCount.toLocaleString() + '</td>' +
                '<td class="px-2.5 py-2.5 text-right">' + metrics.totalPoints.toLocaleString() + ' จุด</td>' +
                '<td class="px-2.5 py-2.5 text-right text-indigo-800">' + metrics.totalOfficers.toLocaleString() + ' นาย</td>' +
                '<td colspan="3"></td>' +
              '</tr>' +
            '</tfoot>' +
          '</table>' +
          '<datalist id="tambonInlineDivDatalist">' + datalistOpts + '</datalist>' +
          '<datalist id="tambonOrderStatusDatalist">' +
            '<option value="ดำเนินการแล้ว"></option>' +
            '<option value="อยู่ระหว่างดำเนินการ"></option>' +
          '</datalist>' +
        '</div>' +

        '<div class="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 no-print">' +
          '<span class="text-xs text-slate-600">บันทึกทับเฉพาะสังกัด <b>' + escapeHtml(curB) + '</b> พร้อมซิงก์ลง Google Sheets (ชีต 00_Form_Tambon_List และ สรุป_เอกสาร1-1_ตร.ประจำตำบล)</span>' +
          '<div class="flex items-center gap-2">' +
            '<button type="button" onclick="addTambonInlineRows(\'' + escapeJs(curB) + '\', 1)" ' +
              'class="px-3 py-1.5 rounded-xl text-xs font-bold bg-navy-700 hover:bg-navy-800 text-white shadow-xs transition">+ เพิ่มแถวสถานี</button>' +
            '<button type="button" onclick="saveFormTambonInline()" ' +
              'class="px-4 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition">💾 บันทึกเอกสาร 1-1 (' + escapeHtml(curB) + ')</button>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  // ==========================================================================
  // 3. การโต้ตอบในตาราง (สลับ บช., ค้นหา, เพิ่ม/ลบแถว, กด Enter/↑↓, วาง Ctrl+V)
  // ==========================================================================
  function updateTambonLiveFooterAndBadge(bureauName) {
    const m = getTambonBureauMetrics(bureauName);
    setElText(
      'tambonInlineActiveBadge',
      bureauName + ': ' + m.stationCount.toLocaleString() + ' สถานี • ' + m.totalPoints.toLocaleString() + ' จุด • ' + m.totalOfficers.toLocaleString() + ' นาย'
    );
    const dirtyBadge = document.getElementById('tambonInlineDirtyBadge');
    if (dirtyBadge) dirtyBadge.classList.remove('hidden');

    const tfoot = document.getElementById('tambonInlineTableFoot');
    if (tfoot) {
      tfoot.innerHTML =
        '<tr class="bg-navy-50 text-navy-900 font-extrabold border-t-2 border-navy-600/30">' +
          '<td colspan="3" class="px-3 py-2.5 text-right">รวมทั้ง ' + escapeHtml(bureauName) + ' (' + m.stationCount.toLocaleString() + ' สถานี)</td>' +
          '<td class="px-2.5 py-2.5 text-center text-[11px] text-emerald-800">แล้ว ' + m.doneCount.toLocaleString() + ' / ระหว่าง ' + m.pendingCount.toLocaleString() + '</td>' +
          '<td class="px-2.5 py-2.5 text-right">' + m.totalPoints.toLocaleString() + ' จุด</td>' +
          '<td class="px-2.5 py-2.5 text-right text-indigo-800">' + m.totalOfficers.toLocaleString() + ' นาย</td>' +
          '<td colspan="3"></td>' +
        '</tr>';
    }
  }

  function switchTambonInlineBureau(bureauOrAll) {
    ensureTambonInlineState();
    STATE.tambonInlineBureau = bureauOrAll || STATE.bureaus[0];
    if (STATE.tambonInlineBureau !== 'ALL') {
      ensureTambonInlineDraftForBureau(STATE.tambonInlineBureau);
    }
    if (typeof renderSummaryView === 'function') renderSummaryView();
  }

  function onTambonSearchInput(val) {
    ensureTambonInlineState();
    STATE.tambonInlineSearch = String(val || '');
    const panel = document.getElementById('summaryExtraPanel');
    if (panel) {
      renderFormTambonInlineWorkspace(panel);
      const inp = document.getElementById('tambonAllSearchInput');
      if (inp) {
        inp.focus();
        const len = inp.value.length;
        try { inp.setSelectionRange(len, len); } catch (e) {}
      }
    }
  }

  function addTambonInlineRows(bureauName, count) {
    const rows = ensureTambonInlineDraftForBureau(bureauName);
    const n = Math.max(1, Number(count) || 1);
    for (let i = 0; i < n; i++) {
      rows.push(createEmptyTambonRow(''));
    }
    const panel = document.getElementById('summaryExtraPanel');
    if (panel) renderFormTambonInlineWorkspace(panel);
  }

  function removeTambonInlineRow(bureauName, rowIdx) {
    const rows = ensureTambonInlineDraftForBureau(bureauName);
    rows.splice(rowIdx, 1);
    if (rows.length === 0) {
      rows.push(createEmptyTambonRow(''));
    }
    STATE.tambonInlineDirty[bureauName] = true;
    const panel = document.getElementById('summaryExtraPanel');
    if (panel) renderFormTambonInlineWorkspace(panel);
    if (typeof scheduleSummaryDashboardUpdate === 'function') scheduleSummaryDashboardUpdate();
  }

  function onTambonInlineCellInput(bureauName, rowIdx, fieldKey, val) {
    const rows = ensureTambonInlineDraftForBureau(bureauName);
    if (!rows[rowIdx]) return;

    if (fieldKey === 'areaPoints' || fieldKey === 'assignedOfficers') {
      const n = Number(String(val || '0').replace(/,/g, ''));
      rows[rowIdx][fieldKey] = isNaN(n) ? 0 : Math.max(0, n);
    } else {
      rows[rowIdx][fieldKey] = String(val != null ? val : '');
    }

    STATE.tambonInlineDirty[bureauName] = true;
    updateTambonLiveFooterAndBadge(bureauName);
    if (typeof scheduleSummaryDashboardUpdate === 'function') scheduleSummaryDashboardUpdate();
  }

  /**
   * กด Enter / ลูกศรขึ้น-ลง เลื่อนแถวในตารางเอกสาร 1-1 (กด Enter แถวสุดท้ายจะเพิ่มแถวใหม่อัตโนมัติ)
   */
  function onTambonInlineCellKeyDown(evt, bureauName, rowIdx, colIdx) {
    if (!evt) return;
    const key = evt.key;
    if (key !== 'Enter' && key !== 'ArrowDown' && key !== 'ArrowUp') return;

    evt.preventDefault();
    const rows = ensureTambonInlineDraftForBureau(bureauName);
    const delta = (key === 'ArrowUp') ? -1 : 1;
    const targetRow = rowIdx + delta;

    if (targetRow < 0) return;
    if (targetRow >= rows.length) {
      if (key === 'Enter') {
        rows.push(createEmptyTambonRow(''));
        const panel = document.getElementById('summaryExtraPanel');
        if (panel) renderFormTambonInlineWorkspace(panel);
      } else {
        return;
      }
    }

    const nextInput = document.querySelector(
      '#tambonInlineTableBody input[data-tbrow="' + targetRow + '"][data-tbcol="' + colIdx + '"]'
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
  function onTambonInlineCellPaste(evt, bureauName, startRowIdx, startFieldIdx) {
    const clip = (evt.clipboardData || window.clipboardData).getData('text');
    if (!clip || (!clip.includes('\t') && !clip.includes('\n'))) return;
    evt.preventDefault();

    const rows = ensureTambonInlineDraftForBureau(bureauName);
    const lines = clip.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter(l => l.trim() !== '');
    if (!lines.length) return;

    let shiftOffset = 0;
    const firstParts = lines[0].split('\t').map(s => s.trim());
    if (startFieldIdx === 0 && firstParts.length >= 4 && /^\d{1,4}$/.test(firstParts[0])) {
      shiftOffset = -1;
    }

    lines.forEach((line, rOff) => {
      const targetIdx = startRowIdx + rOff;
      while (rows.length <= targetIdx) {
        rows.push(createEmptyTambonRow(''));
      }
      const rowObj = rows[targetIdx];
      const parts = line.split('\t');
      parts.forEach((rawCell, cOff) => {
        const mappedColIdx = startFieldIdx + cOff + shiftOffset;
        if (mappedColIdx < 0 || mappedColIdx >= TAMBON_FIELD_ORDER.length) return;
        const fKey = TAMBON_FIELD_ORDER[mappedColIdx];
        const cellStr = String(rawCell != null ? rawCell : '').trim();
        if (fKey === 'areaPoints' || fKey === 'assignedOfficers') {
          const numMatch = cellStr.replace(/,/g, '').match(/\d+/);
          rowObj[fKey] = numMatch ? Number(numMatch[0]) : 0;
        } else if (fKey === 'orderStatus') {
          rowObj[fKey] = normalizeTambonOrderStatus(cellStr);
        } else {
          rowObj[fKey] = cellStr;
        }
      });
    });

    STATE.tambonInlineDirty[bureauName] = true;
    if (typeof renderSummaryView === 'function') renderSummaryView();
    showToast('วางข้อมูลเอกสาร 1-1 ลง ' + bureauName + ' สำเร็จ (' + lines.length + ' แถว) กดปุ่มบันทึกเพื่อยืนยัน', 'success');
  }

  // ==========================================================================
  // 4. บันทึกทับเอกสาร 1-1 ราย บช. (saveFormTambonInline) และส่งออก CSV
  // ==========================================================================
  function saveFormTambonInline(onCompleteCallback) {
    ensureTambonInlineState();
    let curB = STATE.tambonInlineBureau || STATE.bureaus[0];
    if (curB === 'ALL') {
      const dirtyBureaus = STATE.bureaus.filter(b => STATE.tambonInlineDirty && STATE.tambonInlineDirty[b]);
      if (dirtyBureaus.length === 0) {
        showToast('กรุณาเลือกแท็บ บช./ภ. ที่ต้องการบันทึกข้อมูลเอกสาร 1-1', 'info');
        if (typeof onCompleteCallback === 'function') onCompleteCallback(true);
        return;
      }
      curB = dirtyBureaus[0];
      STATE.tambonInlineBureau = curB;
    }

    const bureauName = curB;
    const rows = ensureTambonInlineDraftForBureau(bureauName);
    const reportPeriod = getElVal('summaryReportPeriod', '').trim();

    const cleanRows = rows
      .map(r => ({
        division: String(r.division || '').trim(),
        station: String(r.station || '').trim(),
        orderStatus: normalizeTambonOrderStatus(r.orderStatus),
        areaPoints: Math.max(0, Number(r.areaPoints || 0) || 0),
        assignedOfficers: Math.max(0, Number(r.assignedOfficers || 0) || 0),
        contactPhone: String(r.contactPhone || '').trim(),
        note: String(r.note || '').trim()
      }))
      .filter(isFormTambonRowFilled);

    const topBtn = document.getElementById('summarySaveBtn');
    const inlineBtn = document.getElementById('tambonInlineSaveBtn');
    if (topBtn) { topBtn.disabled = true; topBtn.textContent = 'กำลังบันทึก...'; }
    if (inlineBtn) { inlineBtn.disabled = true; inlineBtn.textContent = 'กำลังบันทึก...'; }

    const payload = {
      bureauName: bureauName,
      rows: cleanRows,
      reportPeriod: reportPeriod
    };

    const applySavedState = (msg, returnedList, returnedSummaryMap) => {
      if (topBtn) { topBtn.disabled = false; topBtn.textContent = '💾 บันทึกเอกสาร 1-1 (' + bureauName + ')'; }
      if (inlineBtn) { inlineBtn.disabled = false; inlineBtn.textContent = '💾 บันทึกเอกสาร 1-1 (' + bureauName + ')'; }

      if (returnedList) {
        STATE.formTambonList = returnedList;
      } else {
        if (!STATE.formTambonList) STATE.formTambonList = {};
        STATE.formTambonList[bureauName] = cleanRows;
      }

      delete STATE.tambonInlineDrafts[bureauName];
      STATE.tambonInlineDirty[bureauName] = false;

      if (!STATE.bureauSummaries.FORM_TAMBON) STATE.bureauSummaries.FORM_TAMBON = {};
      if (returnedSummaryMap && returnedSummaryMap[bureauName]) {
        STATE.bureauSummaries.FORM_TAMBON[bureauName] = returnedSummaryMap[bureauName];
      } else {
        const m = getTambonBureauMetrics(bureauName);
        STATE.bureauSummaries.FORM_TAMBON[bureauName] = {
          updatedAt: new Date().toLocaleDateString('th-TH') + ' ' + new Date().toTimeString().slice(0, 8),
          reportPeriod: reportPeriod,
          data: {
            stationCount: m.stationCount,
            orderDoneCount: m.doneCount,
            orderPendingCount: m.pendingCount,
            totalPoints: m.totalPoints,
            totalOfficers: m.totalOfficers,
            note: m.divCount > 0 ? ('ครอบคลุม ' + m.divCount + ' บก./ภ.จว.') : ''
          }
        };
      }

      if (typeof renderSummaryView === 'function') renderSummaryView();
      showToast(msg, 'success');

      // หากบันทึกผ่านระบบ Unsaved Guard และยังมี บช. อื่นที่แก้ไขค้างอยู่ ให้ทยอยบันทึกต่อจนครบ
      if (typeof onCompleteCallback === 'function') {
        const nextDirty = STATE.bureaus.find(b => STATE.tambonInlineDirty && STATE.tambonInlineDirty[b]);
        if (nextDirty) {
          STATE.tambonInlineBureau = nextDirty;
          saveFormTambonInline(onCompleteCallback);
        } else {
          onCompleteCallback(true);
        }
      }
    };

    if (IS_GAS) {
      google.script.run
        .withSuccessHandler(res => {
          if (res && res.success) {
            const updatedSummaryObj = res.bureauSummaryFormTambon ? { [bureauName]: res.bureauSummaryFormTambon[bureauName] } : null;
            applySavedState(res.message, res.formTambonList, updatedSummaryObj);
          } else {
            if (topBtn) { topBtn.disabled = false; topBtn.textContent = '💾 บันทึกเอกสาร 1-1 (' + bureauName + ')'; }
            if (inlineBtn) { inlineBtn.disabled = false; inlineBtn.textContent = '💾 บันทึกเอกสาร 1-1 (' + bureauName + ')'; }
            showToast('บันทึกไม่สำเร็จ: ' + (res && res.message ? res.message : ''), 'error');
            if (typeof onCompleteCallback === 'function') onCompleteCallback(false);
          }
        })
        .withFailureHandler(err => {
          if (topBtn) { topBtn.disabled = false; topBtn.textContent = '💾 บันทึกเอกสาร 1-1 (' + bureauName + ')'; }
          if (inlineBtn) { inlineBtn.disabled = false; inlineBtn.textContent = '💾 บันทึกเอกสาร 1-1 (' + bureauName + ')'; }
          showToast('เกิดข้อผิดพลาด: ' + err.message, 'error');
          if (typeof onCompleteCallback === 'function') onCompleteCallback(false);
        })
        .saveFormTambonBatch(payload);
    } else {
      setTimeout(() => {
        const m = getTambonBureauMetrics(bureauName);
        applySavedState(
          'บันทึกเอกสาร 1-1 ตำรวจประจำตำบลของ ' + bureauName + ' เรียบร้อยแล้ว (' + m.stationCount + ' สถานี, ' + m.totalPoints + ' จุด, ' + m.totalOfficers + ' นาย) (โหมดทดสอบ)',
          null,
          null
        );
      }, 150);
    }
  }

  /**
   * ส่งออกรายงานเอกสาร 1-1 ตำรวจประจำตำบลเป็นไฟล์ CSV (รองรับ BOM ภาษาไทยเปิดใน Excel ไม่เพี้ยน)
   * เรียกใช้โดย exportSummaryCSV() ใน JS_04_Summary_Engine.html
   */
  function exportFormTambonCSV() {
    try {
      ensureTambonInlineState();
      const csvCell = (v) => '"' + String(v != null ? v : '').replace(/"/g, '""') + '"';
      const targetBureaus = (STATE.tambonInlineBureau && STATE.tambonInlineBureau !== 'ALL')
        ? [STATE.tambonInlineBureau]
        : STATE.bureaus;
      const headers = [
        'ลำดับ',
        'บช./ภ.',
        'บก./ภ.จว.',
        'รายชื่อสถานี',
        'คำสั่งแต่งตั้ง จนท. ระดับตำบล (ดำเนินการแล้ว/อยู่ระหว่างดำเนินการ)',
        'การกำหนดพื้นที่รับผิดชอบ (จำนวนกี่จุด)',
        'การมอบหมายผู้รับผิดชอบในภาพรวม (จำนวน......นาย)',
        'เบอร์โทรติดต่อ (หัวหน้าชุดรับผิดชอบภาพรวม)',
        'หมายเหตุ'
      ];
      const csvRows = [headers.map(csvCell).join(',')];

      let seq = 0;
      let sumPts = 0;
      let sumOff = 0;
      targetBureaus.forEach(bName => {
        getLiveTambonActiveRows(bName).forEach(r => {
          seq++;
          const pts = Math.max(0, Number(r.areaPoints || 0) || 0);
          const off = Math.max(0, Number(r.assignedOfficers || 0) || 0);
          sumPts += pts;
          sumOff += off;
          csvRows.push([
            seq,
            csvCell(bName),
            csvCell(r.division || ''),
            csvCell(r.station || ''),
            csvCell(r.orderStatus || ''),
            pts,
            off,
            csvCell(r.contactPhone || ''),
            csvCell(r.note || '')
          ].join(','));
        });
      });

      csvRows.push(['', csvCell('รวมทั้งสิ้น'), '', csvCell(seq + ' สถานี'), '', sumPts, sumOff, '', ''].join(','));

      const blob = new Blob(['\uFEFF' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const suffix = (STATE.tambonInlineBureau && STATE.tambonInlineBureau !== 'ALL') ? ('_' + STATE.tambonInlineBureau) : '_ทั้งหมด10บช';
      a.download = 'เอกสาร1-1_ตำรวจประจำตำบล' + suffix + '_' + new Date().toISOString().slice(0, 10) + '.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('ส่งออกไฟล์เอกสาร 1-1 ตำรวจประจำตำบล (CSV) เรียบร้อยแล้ว (' + seq + ' สถานี)', 'success');
    } catch (err) {
      showToast('ส่งออกไฟล์ CSV ไม่สำเร็จ: ' + err.message, 'error');
    }
  }
