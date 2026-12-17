/**
   * ==========================================================================
   * ระบบรวบรวมไฟล์และติดตามการรายงาน ชมส. ปีงบประมาณ พ.ศ. 2570
   * ไฟล์ฝั่งหน้าเว็บ 3/4 (แตกจาก Scripts_Summary): JS_Form_1_2_Roster.html
   * เรียกใช้ต่อจาก JS_05_Summary_Dashboard.html ผ่าน <?!= include('JS_Form_1_2_Roster'); ?>
   * หน้าที่:
   *   1. จัดการสถานะและ Draft บัญชีรายชื่อรายบุคคลของแบบฟอร์ม 1.2 แยกตาม 10 บช.
   *   2. วาดตารางกรอกรายละเอียดรายบุคคลหัวตาราง 2 ชั้นตรงตามแบบฟอร์ม (บก./ภ.จว., สน./สภ.,
   *      ยศ, ชื่อ-สกุล, หมายเลขโทรศัพท์, ที่อยู่ ตำบล/อำเภอ/จังหวัด, หมายเหตุ)
   *   3. รองรับโหมดดูรวมทั้ง 10 บช. พร้อมช่องค้นหาทันที
   *   4. รองรับการวางตาราง Ctrl+V จาก Excel (ตัดคอลัมน์ลำดับอัตโนมัติ) และกด Enter / ↑↓ เลื่อนแถว
   *   5. บันทึกทับราย บช. ผ่าน saveForm12RosterBatch() และส่งออกไฟล์ CSV ภาษาไทย
   * ==========================================================================
   */

  // ลำดับคอลัมน์กรอกข้อมูลของแบบฟอร์ม 1.2 (ตรงตามแบบฟอร์มราชการ)
  const FORM12_FIELD_ORDER = [
    'division',
    'station',
    'rank',
    'fullName',
    'phone',
    'subdistrict',
    'district',
    'province',
    'note'
  ];

  // ==========================================================================
  // 1. ตัวช่วยจัดการโครงสร้างแถว, State และ Draft ของแบบฟอร์ม 1.2
  // ==========================================================================
  function isForm12RowFilled(r) {
    if (!r) return false;
    return Boolean(
      String(r.division || '').trim() ||
      String(r.station || '').trim() ||
      String(r.rank || '').trim() ||
      String(r.fullName || '').trim() ||
      String(r.phone || '').trim() ||
      String(r.subdistrict || '').trim() ||
      String(r.district || '').trim() ||
      String(r.province || '').trim() ||
      String(r.note || '').trim()
    );
  }

  function createEmptyForm12RosterRow(defaultDivision) {
    return {
      division: defaultDivision || '',
      station: '',
      rank: '',
      fullName: '',
      phone: '',
      subdistrict: '',
      district: '',
      province: '',
      note: ''
    };
  }

  function ensureForm12InlineState() {
    if (!STATE.f12InlineBureau) {
      STATE.f12InlineBureau = (STATE.bureaus && STATE.bureaus[0]) ? STATE.bureaus[0] : 'บช.น.';
    }
    if (!STATE.f12InlineDrafts) STATE.f12InlineDrafts = {};
    if (!STATE.f12InlineDirty) STATE.f12InlineDirty = {};
    if (typeof STATE.f12InlineSearch !== 'string') STATE.f12InlineSearch = '';
  }

  function ensureForm12InlineDraftForBureau(bureauName) {
    ensureForm12InlineState();
    if (!bureauName || bureauName === 'ALL') return [];
    if (!Array.isArray(STATE.f12InlineDrafts[bureauName])) {
      const existingList = (STATE.form12Roster && Array.isArray(STATE.form12Roster[bureauName]))
        ? STATE.form12Roster[bureauName]
        : [];
      if (existingList.length > 0) {
        STATE.f12InlineDrafts[bureauName] = existingList.map(item => ({
          division: String(item.division || ''),
          station: String(item.station || ''),
          rank: String(item.rank || ''),
          fullName: String(item.fullName || ''),
          phone: String(item.phone || ''),
          subdistrict: String(item.subdistrict || ''),
          district: String(item.district || ''),
          province: String(item.province || ''),
          note: String(item.note || '')
        }));
      } else {
        STATE.f12InlineDrafts[bureauName] = [
          createEmptyForm12RosterRow(''),
          createEmptyForm12RosterRow(''),
          createEmptyForm12RosterRow('')
        ];
      }
    }
    return STATE.f12InlineDrafts[bureauName];
  }

  /**
   * คืนรายการรายชื่อที่มีข้อมูลจริงของ บช. ที่ระบุ (ใช้ร่วมกับ KPI, กราฟ, LINE และ CSV)
   */
  function getLiveForm12ActiveRows(bureauName) {
    ensureForm12InlineState();
    if (STATE.f12InlineDrafts && Array.isArray(STATE.f12InlineDrafts[bureauName])) {
      return STATE.f12InlineDrafts[bureauName].filter(isForm12RowFilled);
    }
    const stored = (STATE.form12Roster && Array.isArray(STATE.form12Roster[bureauName]))
      ? STATE.form12Roster[bureauName]
      : [];
    return stored.filter(isForm12RowFilled);
  }

  // ==========================================================================
  // 2. วาดพื้นที่ทำงานตารางบัญชีรายชื่อรายบุคคลบนหน้าหลัก (Inline Roster Workspace)
  // ==========================================================================
  function renderForm12InlineWorkspace(panel) {
    if (!panel) return;
    ensureForm12InlineState();
    const curB = STATE.f12InlineBureau || STATE.bureaus[0];
    const isAllMode = (curB === 'ALL');

    // แถบปุ่มสลับ 10 บช. พร้อมตัวเลขจำนวนรายชื่อและจุดแจ้งเตือนยังไม่บันทึก
    let grandTotalAll = 0;
    const bureauTabHtml = STATE.bureaus.map(bName => {
      const cnt = getLiveForm12ActiveRows(bName).length;
      grandTotalAll += cnt;
      const isActive = (curB === bName);
      const isDirty = Boolean(STATE.f12InlineDirty && STATE.f12InlineDirty[bName]);
      const btnCls = isActive
        ? 'bg-navy-700 text-white border-navy-700 shadow-xs'
        : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300';
      const dirtyDot = isDirty
        ? '<span class="ml-1 inline-block w-2 h-2 rounded-full bg-amber-400" title="มีการแก้ไขยังไม่บันทึก"></span>'
        : '';
      return (
        '<button type="button" onclick="switchForm12InlineBureau(\'' + escapeJs(bName) + '\')" ' +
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
      '<button type="button" onclick="switchForm12InlineBureau(\'ALL\')" ' +
        'class="px-3 py-1.5 rounded-xl text-xs font-bold border transition inline-flex items-center gap-1 ' + allTabCls + '">' +
        '<span>📋 ดูรวมทั้งหมด (10 บช.)</span>' +
        '<span class="px-1.5 py-0.5 rounded-md text-[10px] ' + (isAllMode ? 'bg-white/20 text-white' : 'bg-white text-indigo-800') + '">' + grandTotalAll + '</span>' +
      '</button>';

    // โหมดดูรวมทั้ง 10 บช. พร้อมช่องค้นหาทันที
    if (isAllMode) {
      const q = String(STATE.f12InlineSearch || '').toLowerCase().trim();
      const allRows = [];
      STATE.bureaus.forEach(bName => {
        getLiveForm12ActiveRows(bName).forEach(rec => {
          const item = Object.assign({ bureauName: bName }, rec);
          if (q) {
            const hay = [
              bName, item.division, item.station, item.rank, item.fullName,
              item.phone, item.subdistrict, item.district, item.province, item.note
            ].join(' ').toLowerCase();
            if (!hay.includes(q)) return;
          }
          allRows.push(item);
        });
      });

      const allBodyHtml = allRows.length
        ? allRows.map((r, i) => (
            '<tr class="hover:bg-slate-50">' +
              '<td class="px-2 py-2 text-center text-slate-500 font-semibold">' + (i + 1) + '</td>' +
              '<td class="px-2.5 py-2 font-bold text-navy-900 whitespace-nowrap">' + escapeHtml(r.bureauName) + '</td>' +
              '<td class="px-2.5 py-2 whitespace-nowrap">' + escapeHtml(r.division || '-') + '</td>' +
              '<td class="px-2.5 py-2 whitespace-nowrap">' + escapeHtml(r.station || '-') + '</td>' +
              '<td class="px-2.5 py-2 whitespace-nowrap">' + escapeHtml(r.rank || '-') + '</td>' +
              '<td class="px-2.5 py-2 font-semibold text-slate-900 whitespace-nowrap">' + escapeHtml(r.fullName || '-') + '</td>' +
              '<td class="px-2.5 py-2 font-mono whitespace-nowrap">' + escapeHtml(r.phone || '-') + '</td>' +
              '<td class="px-2.5 py-2 whitespace-nowrap">' + escapeHtml(r.subdistrict || '-') + '</td>' +
              '<td class="px-2.5 py-2 whitespace-nowrap">' + escapeHtml(r.district || '-') + '</td>' +
              '<td class="px-2.5 py-2 whitespace-nowrap">' + escapeHtml(r.province || '-') + '</td>' +
              '<td class="px-2.5 py-2 text-slate-600">' + escapeHtml(r.note || '-') + '</td>' +
              '<td class="px-2 py-2 text-center no-print">' +
                '<button type="button" onclick="switchForm12InlineBureau(\'' + escapeJs(r.bureauName) + '\')" ' +
                  'class="px-2 py-1 rounded-lg text-[11px] font-bold bg-blue-50 hover:bg-blue-100 text-navy-800 border border-blue-200 transition">แก้ไข</button>' +
              '</td>' +
            '</tr>'
          )).join('')
        : '<tr><td colspan="12" class="p-8 text-center text-slate-400">ยังไม่มีข้อมูลบัญชีรายชื่อ หรือไม่พบรายการตามคำค้นหา</td></tr>';

      panel.innerHTML =
        '<div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">' +
          '<div class="px-4 py-3 bg-navy-900 text-white flex flex-wrap items-center justify-between gap-2">' +
            '<div>' +
              '<h3 class="text-sm sm:text-base font-bold">บัญชีรายชื่อตำรวจเกษียณจิตอาสา ประจำปีงบประมาณ พ.ศ. ๒๕๗๐ (รวมทั้ง 10 บช.)</h3>' +
              '<p class="text-[11px] text-blue-200">เลือกแท็บชื่อ บช./ภ. ด้านล่างเพื่อกรอกหรือแก้ไขรายชื่อโดยตรง</p>' +
            '</div>' +
            '<span class="px-2.5 py-1 rounded-lg bg-white/15 text-xs font-bold text-amber-200">รวม ' + allRows.length.toLocaleString() + ' ราย</span>' +
          '</div>' +
          '<div class="px-4 py-3 bg-slate-50 border-b border-slate-200 space-y-2.5 no-print">' +
            '<div class="flex flex-wrap items-center gap-1.5">' + bureauTabHtml + allTabBtn + '</div>' +
            '<div class="flex flex-wrap items-center justify-between gap-2">' +
              '<input id="f12AllSearchInput" type="text" value="' + escapeHtml(STATE.f12InlineSearch || '') + '" oninput="onForm12SearchInput(this.value)" ' +
                'placeholder="ค้นหาชื่อ-สกุล, ยศ, สน./สภ., บก./ภ.จว., เบอร์โทร, จังหวัด..." ' +
                'class="w-full sm:w-96 px-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white outline-none focus:ring-2 focus:ring-navy-600" />' +
              '<span class="text-[11px] text-slate-500">คลิกชื่อ บช./ภ. ด้านบนเพื่อเพิ่มหรือแก้ไขข้อมูลรายบุคคล</span>' +
            '</div>' +
          '</div>' +
          '<div class="overflow-x-auto custom-scroll">' +
            '<table class="summary-table text-xs">' +
              '<thead>' +
                '<tr class="header-tier-1">' +
                  '<th rowspan="2" class="px-2 py-2.5 text-center w-12">ลำดับ</th>' +
                  '<th rowspan="2" class="px-2.5 py-2.5 text-left min-w-[78px]">บช./ภ.</th>' +
                  '<th rowspan="2" class="px-2.5 py-2.5 text-left min-w-[130px]">บก./ภ.จว.</th>' +
                  '<th rowspan="2" class="px-2.5 py-2.5 text-left min-w-[125px]">สน./สภ.</th>' +
                  '<th rowspan="2" class="px-2.5 py-2.5 text-left min-w-[85px]">ยศ</th>' +
                  '<th rowspan="2" class="px-2.5 py-2.5 text-left min-w-[160px]">ชื่อ-สกุล</th>' +
                  '<th rowspan="2" class="px-2.5 py-2.5 text-left min-w-[120px]">หมายเลขโทรศัพท์</th>' +
                  '<th colspan="3" class="px-2 py-2 text-center">ที่อยู่</th>' +
                  '<th rowspan="2" class="px-2.5 py-2.5 text-left min-w-[135px]">หมายเหตุ</th>' +
                  '<th rowspan="2" class="px-2 py-2.5 text-center w-16 no-print">จัดการ</th>' +
                '</tr>' +
                '<tr class="header-tier-2">' +
                  '<th class="px-2 py-1.5 text-center min-w-[100px]">ตำบล</th>' +
                  '<th class="px-2 py-1.5 text-center min-w-[100px]">อำเภอ</th>' +
                  '<th class="px-2 py-1.5 text-center min-w-[105px]">จังหวัด</th>' +
                '</tr>' +
              '</thead>' +
              '<tbody class="divide-y divide-slate-200">' + allBodyHtml + '</tbody>' +
            '</table>' +
          '</div>' +
        '</div>';
      return;
    }

    // โหมดกรอกและแก้ไขรายละเอียดรายบุคคลของ บช. ที่เลือกโดยตรง
    const draftRows = ensureForm12InlineDraftForBureau(curB);
    const activeCount = draftRows.filter(isForm12RowFilled).length;
    const isDirty = Boolean(STATE.f12InlineDirty && STATE.f12InlineDirty[curB]);
    const divsForBureau = (STATE.bureauDivisions && STATE.bureauDivisions[curB]) ? STATE.bureauDivisions[curB] : [];
    const datalistOpts = divsForBureau.map(d => '<option value="' + escapeHtml(d) + '"></option>').join('');

    const placeholders = {
      division: 'บก./ภ.จว.',
      station: 'สน./สภ.',
      rank: 'ยศ',
      fullName: 'ชื่อ-สกุล',
      phone: '08x-xxx-xxxx',
      subdistrict: 'ตำบล',
      district: 'อำเภอ',
      province: 'จังหวัด',
      note: 'หมายเหตุ'
    };

    const editableRowsHtml = draftRows.map((row, idx) => {
      const colCells = FORM12_FIELD_ORDER.map((fKey, cIdx) => {
        const val = String(row[fKey] != null ? row[fKey] : '');
        const listAttr = (fKey === 'division') ? 'list="f12InlineDivDatalist"' : '';
        return (
          '<td class="px-1.5 py-1.5">' +
            '<input type="text" ' + listAttr + ' value="' + escapeHtml(val) + '" placeholder="' + placeholders[fKey] + '" ' +
              'data-f12row="' + idx + '" data-f12col="' + cIdx + '" ' +
              'oninput="onForm12InlineCellInput(\'' + escapeJs(curB) + '\', ' + idx + ', \'' + fKey + '\', this.value)" ' +
              'onkeydown="onForm12InlineCellKeyDown(event, \'' + escapeJs(curB) + '\', ' + idx + ', ' + cIdx + ')" ' +
              'onpaste="onForm12InlineCellPaste(event, \'' + escapeJs(curB) + '\', ' + idx + ', ' + cIdx + ')" ' +
              'class="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-800 bg-white outline-none focus:ring-2 focus:ring-navy-600 focus:border-navy-600" />' +
          '</td>'
        );
      }).join('');

      return (
        '<tr class="hover:bg-slate-50/80">' +
          '<td class="px-2 py-1.5 text-center font-bold text-slate-500">' + (idx + 1) + '</td>' +
          colCells +
          '<td class="px-1.5 py-1.5 text-center no-print">' +
            '<button type="button" onclick="removeForm12InlineRow(\'' + escapeJs(curB) + '\', ' + idx + ')" title="ลบแถวนี้" ' +
              'class="px-2 py-1 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50 transition">&times;</button>' +
          '</td>' +
        '</tr>'
      );
    }).join('');

    panel.innerHTML =
      '<div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">' +
        '<div class="px-4 py-3 bg-navy-900 text-white flex flex-wrap items-center justify-between gap-2">' +
          '<div>' +
            '<h3 class="text-sm sm:text-base font-bold">บัญชีรายชื่อตำรวจเกษียณจิตอาสา ประจำปีงบประมาณ พ.ศ. ๒๕๗๐ — สังกัด ' + escapeHtml(curB) + '</h3>' +
            '<p class="text-[11px] text-blue-200">กด <b>Enter / ↑↓</b> เลื่อนแถวเหมือน Excel &bull; รองรับการก๊อปวาง <b>Ctrl+V</b> จาก Excel ลงในช่อง <b>บก./ภ.จว.</b> ได้ทันที</p>' +
          '</div>' +
          '<div class="flex items-center gap-2">' +
            '<span id="f12InlineActiveCountBadge" class="px-2.5 py-1 rounded-lg bg-white/15 text-xs font-bold text-amber-200">' + escapeHtml(curB) + ': ' + activeCount.toLocaleString() + ' ราย</span>' +
            '<span id="f12InlineDirtyBadge" class="' + (isDirty ? '' : 'hidden ') + 'px-2.5 py-1 rounded-lg bg-amber-400 text-navy-900 text-xs font-extrabold">มีการแก้ไข (ยังไม่บันทึก)</span>' +
          '</div>' +
        '</div>' +

        '<div class="px-4 py-3 bg-slate-50 border-b border-slate-200 space-y-2.5 no-print">' +
          '<div class="flex flex-wrap items-center gap-1.5">' + bureauTabHtml + allTabBtn + '</div>' +
          '<div class="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/70">' +
            '<span class="text-[11px] text-slate-600">💡 เคล็ดลับ: ก๊อปแถวจากไฟล์ Excel แล้วกด <b>Ctrl+V</b> ลงช่อง <b>บก./ภ.จว.</b> หรือกด <b>Enter</b> แถวสุดท้ายเพื่อเพิ่มแถวใหม่อัตโนมัติ</span>' +
            '<div class="flex flex-wrap items-center gap-2">' +
              '<button type="button" onclick="addForm12InlineRows(\'' + escapeJs(curB) + '\', 1)" ' +
                'class="px-3 py-1.5 rounded-xl text-xs font-bold bg-white hover:bg-slate-100 text-navy-800 border border-slate-300 shadow-xs transition">+ เพิ่ม 1 แถว</button>' +
              '<button type="button" onclick="addForm12InlineRows(\'' + escapeJs(curB) + '\', 5)" ' +
                'class="px-3 py-1.5 rounded-xl text-xs font-bold bg-white hover:bg-slate-100 text-navy-800 border border-slate-300 shadow-xs transition">+ เพิ่ม 5 แถว</button>' +
              '<button id="f12InlineSaveBtn" type="button" onclick="saveForm12InlineRoster()" ' +
                'class="px-4 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition disabled:opacity-60">💾 บันทึกบัญชีรายชื่อ (' + escapeHtml(curB) + ')</button>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="overflow-x-auto custom-scroll">' +
          '<table class="summary-table text-xs">' +
            '<thead>' +
              '<tr class="header-tier-1">' +
                '<th rowspan="2" class="px-2 py-2.5 text-center w-12">ลำดับ</th>' +
                '<th rowspan="2" class="px-2.5 py-2.5 text-left min-w-[140px]">บก./ภ.จว.</th>' +
                '<th rowspan="2" class="px-2.5 py-2.5 text-left min-w-[130px]">สน./สภ.</th>' +
                '<th rowspan="2" class="px-2.5 py-2.5 text-left min-w-[95px]">ยศ</th>' +
                '<th rowspan="2" class="px-2.5 py-2.5 text-left min-w-[170px]">ชื่อ-สกุล</th>' +
                '<th rowspan="2" class="px-2.5 py-2.5 text-left min-w-[125px]">หมายเลขโทรศัพท์</th>' +
                '<th colspan="3" class="px-2.5 py-2 text-center">ที่อยู่</th>' +
                '<th rowspan="2" class="px-2.5 py-2.5 text-left min-w-[150px]">หมายเหตุ</th>' +
                '<th rowspan="2" class="px-2 py-2.5 text-center w-11 no-print">ลบ</th>' +
              '</tr>' +
              '<tr class="header-tier-2">' +
                '<th class="px-2 py-1.5 text-center min-w-[110px]">ตำบล</th>' +
                '<th class="px-2 py-1.5 text-center min-w-[110px]">อำเภอ</th>' +
                '<th class="px-2 py-1.5 text-center min-w-[115px]">จังหวัด</th>' +
              '</tr>' +
            '</thead>' +
            '<tbody id="f12InlineTableBody" class="divide-y divide-slate-200">' + editableRowsHtml + '</tbody>' +
          '</table>' +
          '<datalist id="f12InlineDivDatalist">' + datalistOpts + '</datalist>' +
        '</div>' +

        '<div class="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 no-print">' +
          '<span class="text-xs text-slate-600">บันทึกทับเฉพาะสังกัด <b>' + escapeHtml(curB) + '</b> พร้อมซิงก์ยอดลง Google Sheets (ชีต 00_Form1_2_Roster และ สรุป_1.2_บัญชีรายชื่อเกษียณ)</span>' +
          '<div class="flex items-center gap-2">' +
            '<button type="button" onclick="addForm12InlineRows(\'' + escapeJs(curB) + '\', 1)" ' +
              'class="px-3 py-1.5 rounded-xl text-xs font-bold bg-navy-700 hover:bg-navy-800 text-white shadow-xs transition">+ เพิ่มแถวรายชื่อ</button>' +
            '<button type="button" onclick="saveForm12InlineRoster()" ' +
              'class="px-4 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition">💾 บันทึกบัญชีรายชื่อ (' + escapeHtml(curB) + ')</button>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  // ==========================================================================
  // 3. การโต้ตอบในตาราง (สลับ บช., ค้นหา, เพิ่ม/ลบแถว, กด Enter/↑↓, วาง Ctrl+V)
  // ==========================================================================
  function switchForm12InlineBureau(bureauOrAll) {
    ensureForm12InlineState();
    STATE.f12InlineBureau = bureauOrAll || STATE.bureaus[0];
    if (STATE.f12InlineBureau !== 'ALL') {
      ensureForm12InlineDraftForBureau(STATE.f12InlineBureau);
    }
    if (typeof renderSummaryView === 'function') renderSummaryView();
  }

  function onForm12SearchInput(val) {
    ensureForm12InlineState();
    STATE.f12InlineSearch = String(val || '');
    const panel = document.getElementById('summaryExtraPanel');
    if (panel) {
      renderForm12InlineWorkspace(panel);
      const inp = document.getElementById('f12AllSearchInput');
      if (inp) {
        inp.focus();
        const len = inp.value.length;
        try { inp.setSelectionRange(len, len); } catch (e) {}
      }
    }
  }

  function addForm12InlineRows(bureauName, count) {
    const rows = ensureForm12InlineDraftForBureau(bureauName);
    const n = Math.max(1, Number(count) || 1);
    for (let i = 0; i < n; i++) {
      rows.push(createEmptyForm12RosterRow(''));
    }
    const panel = document.getElementById('summaryExtraPanel');
    if (panel) renderForm12InlineWorkspace(panel);
  }

  function removeForm12InlineRow(bureauName, rowIdx) {
    const rows = ensureForm12InlineDraftForBureau(bureauName);
    rows.splice(rowIdx, 1);
    if (rows.length === 0) {
      rows.push(createEmptyForm12RosterRow(''));
    }
    STATE.f12InlineDirty[bureauName] = true;
    const panel = document.getElementById('summaryExtraPanel');
    if (panel) renderForm12InlineWorkspace(panel);
    if (typeof scheduleSummaryDashboardUpdate === 'function') scheduleSummaryDashboardUpdate();
  }

  function onForm12InlineCellInput(bureauName, rowIdx, fieldKey, val) {
    const rows = ensureForm12InlineDraftForBureau(bureauName);
    if (!rows[rowIdx]) return;
    rows[rowIdx][fieldKey] = String(val != null ? val : '');
    STATE.f12InlineDirty[bureauName] = true;

    const activeCnt = rows.filter(isForm12RowFilled).length;
    setElText('f12InlineActiveCountBadge', bureauName + ': ' + activeCnt.toLocaleString() + ' ราย');
    const dirtyBadge = document.getElementById('f12InlineDirtyBadge');
    if (dirtyBadge) dirtyBadge.classList.remove('hidden');

    if (typeof scheduleSummaryDashboardUpdate === 'function') scheduleSummaryDashboardUpdate();
  }

  /**
   * กด Enter / ลูกศรขึ้น-ลง เลื่อนแถวในตารางรายบุคคลฟอร์ม 1.2 (กด Enter แถวสุดท้ายจะเพิ่มแถวใหม่อัตโนมัติ)
   */
  function onForm12InlineCellKeyDown(evt, bureauName, rowIdx, colIdx) {
    if (!evt) return;
    const key = evt.key;
    if (key !== 'Enter' && key !== 'ArrowDown' && key !== 'ArrowUp') return;

    evt.preventDefault();
    const rows = ensureForm12InlineDraftForBureau(bureauName);
    const delta = (key === 'ArrowUp') ? -1 : 1;
    const targetRow = rowIdx + delta;

    if (targetRow < 0) return;
    if (targetRow >= rows.length) {
      if (key === 'Enter') {
        rows.push(createEmptyForm12RosterRow(''));
        const panel = document.getElementById('summaryExtraPanel');
        if (panel) renderForm12InlineWorkspace(panel);
      } else {
        return;
      }
    }

    const nextInput = document.querySelector(
      '#f12InlineTableBody input[data-f12row="' + targetRow + '"][data-f12col="' + colIdx + '"]'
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
  function onForm12InlineCellPaste(evt, bureauName, startRowIdx, startFieldIdx) {
    const clip = (evt.clipboardData || window.clipboardData).getData('text');
    if (!clip || (!clip.includes('\t') && !clip.includes('\n'))) return;
    evt.preventDefault();

    const rows = ensureForm12InlineDraftForBureau(bureauName);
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
        rows.push(createEmptyForm12RosterRow(''));
      }
      const rowObj = rows[targetIdx];
      const parts = line.split('\t');
      parts.forEach((rawCell, cOff) => {
        const mappedColIdx = startFieldIdx + cOff + shiftOffset;
        if (mappedColIdx < 0 || mappedColIdx >= FORM12_FIELD_ORDER.length) return;
        const fKey = FORM12_FIELD_ORDER[mappedColIdx];
        rowObj[fKey] = String(rawCell != null ? rawCell : '').trim();
      });
    });

    STATE.f12InlineDirty[bureauName] = true;
    if (typeof renderSummaryView === 'function') renderSummaryView();
    showToast('วางข้อมูลรายชื่อลง ' + bureauName + ' สำเร็จ (' + lines.length + ' แถว) กดปุ่มบันทึกเพื่อยืนยัน', 'success');
  }

  // ==========================================================================
  // 4. บันทึกทับบัญชีรายชื่อราย บช. (saveForm12InlineRoster) และส่งออก CSV
  // ==========================================================================
  function saveForm12InlineRoster(onCompleteCallback) {
    ensureForm12InlineState();
    let curB = STATE.f12InlineBureau || STATE.bureaus[0];
    if (curB === 'ALL') {
      const dirtyBureaus = STATE.bureaus.filter(b => STATE.f12InlineDirty && STATE.f12InlineDirty[b]);
      if (dirtyBureaus.length === 0) {
        showToast('กรุณาเลือกแท็บ บช./ภ. ที่ต้องการบันทึกข้อมูลรายชื่อ', 'info');
        if (typeof onCompleteCallback === 'function') onCompleteCallback(true);
        return;
      }
      curB = dirtyBureaus[0];
      STATE.f12InlineBureau = curB;
    }

    const bureauName = curB;
    const rows = ensureForm12InlineDraftForBureau(bureauName);
    const reportPeriod = getElVal('summaryReportPeriod', '').trim();

    const cleanRows = rows
      .map(r => ({
        division: String(r.division || '').trim(),
        station: String(r.station || '').trim(),
        rank: String(r.rank || '').trim(),
        fullName: String(r.fullName || '').trim(),
        phone: String(r.phone || '').trim(),
        subdistrict: String(r.subdistrict || '').trim(),
        district: String(r.district || '').trim(),
        province: String(r.province || '').trim(),
        note: String(r.note || '').trim()
      }))
      .filter(isForm12RowFilled);

    const topBtn = document.getElementById('summarySaveBtn');
    const inlineBtn = document.getElementById('f12InlineSaveBtn');
    if (topBtn) { topBtn.disabled = true; topBtn.textContent = 'กำลังบันทึก...'; }
    if (inlineBtn) { inlineBtn.disabled = true; inlineBtn.textContent = 'กำลังบันทึก...'; }

    const payload = {
      bureauName: bureauName,
      rows: cleanRows,
      syncToBureauTotal: true,
      reportPeriod: reportPeriod
    };

    const applySavedState = (msg, returnedRoster, returnedSummaryMap) => {
      if (topBtn) { topBtn.disabled = false; topBtn.textContent = '💾 บันทึกบัญชีรายชื่อ (' + bureauName + ')'; }
      if (inlineBtn) { inlineBtn.disabled = false; inlineBtn.textContent = '💾 บันทึกบัญชีรายชื่อ (' + bureauName + ')'; }

      if (returnedRoster) {
        STATE.form12Roster = returnedRoster;
      } else {
        if (!STATE.form12Roster) STATE.form12Roster = {};
        STATE.form12Roster[bureauName] = cleanRows;
      }

      delete STATE.f12InlineDrafts[bureauName];
      STATE.f12InlineDirty[bureauName] = false;

      if (!STATE.bureauSummaries.FORM_1_2) STATE.bureauSummaries.FORM_1_2 = {};
      if (returnedSummaryMap && returnedSummaryMap[bureauName]) {
        STATE.bureauSummaries.FORM_1_2[bureauName] = returnedSummaryMap[bureauName];
      } else {
        const prevObj = STATE.bureauSummaries.FORM_1_2[bureauName] || {};
        const prevData = prevObj.data || {};
        STATE.bureauSummaries.FORM_1_2[bureauName] = {
          updatedAt: new Date().toLocaleDateString('th-TH') + ' ' + new Date().toTimeString().slice(0, 8),
          reportPeriod: reportPeriod || prevObj.reportPeriod || '',
          data: Object.assign({}, prevData, { totalPersons: cleanRows.length })
        };
      }

      if (typeof renderSummaryView === 'function') renderSummaryView();
      showToast(msg, 'success');

      // หากบันทึกผ่านระบบ Unsaved Guard และยังมี บช. อื่นที่แก้ไขค้างอยู่ ให้ทยอยบันทึกต่อจนครบ
      if (typeof onCompleteCallback === 'function') {
        const nextDirty = STATE.bureaus.find(b => STATE.f12InlineDirty && STATE.f12InlineDirty[b]);
        if (nextDirty) {
          STATE.f12InlineBureau = nextDirty;
          saveForm12InlineRoster(onCompleteCallback);
        } else {
          onCompleteCallback(true);
        }
      }
    };

    if (IS_GAS) {
      google.script.run
        .withSuccessHandler(res => {
          if (res && res.success) {
            const updatedSummaryObj = res.bureauSummaryForm12 ? { [bureauName]: res.bureauSummaryForm12[bureauName] } : null;
            applySavedState(res.message, res.form12Roster, updatedSummaryObj);
          } else {
            if (topBtn) { topBtn.disabled = false; topBtn.textContent = '💾 บันทึกบัญชีรายชื่อ (' + bureauName + ')'; }
            if (inlineBtn) { inlineBtn.disabled = false; inlineBtn.textContent = '💾 บันทึกบัญชีรายชื่อ (' + bureauName + ')'; }
            showToast('บันทึกไม่สำเร็จ: ' + (res && res.message ? res.message : ''), 'error');
            if (typeof onCompleteCallback === 'function') onCompleteCallback(false);
          }
        })
        .withFailureHandler(err => {
          if (topBtn) { topBtn.disabled = false; topBtn.textContent = '💾 บันทึกบัญชีรายชื่อ (' + bureauName + ')'; }
          if (inlineBtn) { inlineBtn.disabled = false; inlineBtn.textContent = '💾 บันทึกบัญชีรายชื่อ (' + bureauName + ')'; }
          showToast('เกิดข้อผิดพลาด: ' + err.message, 'error');
          if (typeof onCompleteCallback === 'function') onCompleteCallback(false);
        })
        .saveForm12RosterBatch(payload);
    } else {
      setTimeout(() => {
        applySavedState(
          'บันทึกบัญชีรายชื่อของ ' + bureauName + ' เรียบร้อยแล้ว (' + cleanRows.length + ' ราย) (โหมดทดสอบ)',
          null,
          null
        );
      }, 150);
    }
  }

  /**
   * ส่งออกบัญชีรายชื่อแบบฟอร์ม 1.2 เป็นไฟล์ CSV (รองรับ BOM ภาษาไทยเปิดใน Excel ไม่เพี้ยน)
   * เรียกใช้โดย exportSummaryCSV() ใน JS_04_Summary_Engine.html
   */
  function exportForm12RosterCSV() {
    try {
      ensureForm12InlineState();
      const csvCell = (v) => '"' + String(v != null ? v : '').replace(/"/g, '""') + '"';
      const targetBureaus = (STATE.f12InlineBureau && STATE.f12InlineBureau !== 'ALL')
        ? [STATE.f12InlineBureau]
        : STATE.bureaus;
      const headers = ['ลำดับ', 'บช./ภ.', 'บก./ภ.จว.', 'สน./สภ.', 'ยศ', 'ชื่อ-สกุล', 'หมายเลขโทรศัพท์', 'ตำบล', 'อำเภอ', 'จังหวัด', 'หมายเหตุ'];
      const csvRows = [headers.map(csvCell).join(',')];

      let seq = 0;
      targetBureaus.forEach(bName => {
        getLiveForm12ActiveRows(bName).forEach(r => {
          seq++;
          csvRows.push([
            seq,
            csvCell(bName),
            csvCell(r.division || ''),
            csvCell(r.station || ''),
            csvCell(r.rank || ''),
            csvCell(r.fullName || ''),
            csvCell(r.phone || ''),
            csvCell(r.subdistrict || ''),
            csvCell(r.district || ''),
            csvCell(r.province || ''),
            csvCell(r.note || '')
          ].join(','));
        });
      });

      const blob = new Blob(['\uFEFF' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const suffix = (STATE.f12InlineBureau && STATE.f12InlineBureau !== 'ALL') ? ('_' + STATE.f12InlineBureau) : '_ทั้งหมด10บช';
      a.download = 'บัญชีรายชื่อตำรวจเกษียณจิตอาสา_1.2' + suffix + '_' + new Date().toISOString().slice(0, 10) + '.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('ส่งออกไฟล์บัญชีรายชื่อ (CSV) เรียบร้อยแล้ว (' + seq + ' ราย)', 'success');
    } catch (err) {
      showToast('ส่งออกไฟล์ CSV ไม่สำเร็จ: ' + err.message, 'error');
    }
  }

  // ==========================================================================
  // 5. ฟังก์ชันคงความเข้ากันได้กับปุ่ม/Modal เดิมใน Index.html (Compatibility Wrappers)
  // ==========================================================================
  function openForm12DivisionModal(bureauName) {
    switchForm12InlineBureau(bureauName);
  }

  function closeForm12DivisionModal() {
    const modal = document.getElementById('form12DivisionModal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  function onForm12ModalBureauChange() {}

  function addCustomForm12DivisionRow() {
    ensureForm12InlineState();
    addForm12InlineRows(STATE.f12InlineBureau || STATE.bureaus[0], 1);
  }

  function saveForm12DivisionsUI() {
    saveForm12InlineRoster();
  }
