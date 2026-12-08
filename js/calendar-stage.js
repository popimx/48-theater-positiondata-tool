async function onDateChange(skipHash = false) {
  const yearSelect = document.getElementById("yearSelect");
  if (!yearSelect) return;
  const year = String(yearSelect.value);

  if (ALL_SCHEDULE_DATA.length > 0) {
    SCHEDULE_DATA = ALL_SCHEDULE_DATA.filter(item => item.date && item.date.startsWith(`${year}/`));
  } else {
    const groups = ["akb48", "ske48", "nmb48", "hkt48", "ngt48", "stu48"];
    try {
      const results = await Promise.all(groups.map(async group => {
        const rawData = await fetchScheduleJson(group, Number(year));
        return normalizeScheduleData(rawData).map((item, idx) => ({
          ...item,
          sourceGroup: group.toUpperCase(),
          id: item.id || `evt_${group}_${item.date.replace(/\//g, '')}_${item.time.replace(/:/g, '')}_${idx}`
        }));
      }));
      SCHEDULE_DATA = results.flat();
    } catch (error) {
      console.error("スケジュール更新エラー:", error);
    }
  }
  generateStageDatabase();
  populateScheduleStageDropdown();
  renderCalendar();
  if (!skipHash) updateUrlHash();
}

function populateScheduleStageDropdown() {
  const select = document.getElementById('schedStageFilter');
  if (!select) return;
  const prevVal = select.value;
  const year = document.getElementById("yearSelect").value;
  const month = document.getElementById("monthSelect").value;
  const datePrefix = `${year}/${month}`;

  const stagesInMonth = new Set();
  SCHEDULE_DATA.forEach(item => {
    if (item.date && item.date.startsWith(datePrefix)) {
      if (currentScheduleFilter === 'ALL' || (item.theater && item.theater.includes(currentScheduleFilter))) {
        const stageObj = GLOBAL_STAGE_DATABASE[item.baseStageName];
        const stageHasPositions = item.hasValidPositions || (stageObj && stageObj.schedules && stageObj.schedules.some(s => s.hasValidPositions));
        if (item.baseStageName && stageHasPositions) {
          stagesInMonth.add(item.baseStageName);
        }
      }
    }
  });

  select.innerHTML = '<option value="">すべての演目</option>';
  Array.from(stagesInMonth).forEach(st => {
    select.appendChild(new Option(formatStageTitle(st), st));
  });
  if (stagesInMonth.has(prevVal)) select.value = prevVal;
}

function updateScheduleFilterUI() {
  enforceLayoutInvariants();
  const perfBtn = document.getElementById('viewPerfBtn');
  const memberFilterWrapper = document.getElementById('schedMemberFilterWrapper');
  const filterGrid = document.getElementById('schedFilterGrid');
  const memberInput = document.getElementById('schedMemberFilter');
  const hasMemberQuery = Boolean(memberInput && memberInput.value.trim().length > 0);

  if (perfBtn) {
    perfBtn.classList.toggle('hidden', hasMemberQuery);
  }

  if (memberFilterWrapper && filterGrid) {
    if (calendarViewMode === 'perf') {
      memberFilterWrapper.classList.add('hidden');
      filterGrid.classList.remove('sm:grid-cols-2');
      filterGrid.classList.add('sm:grid-cols-1');
    } else {
      memberFilterWrapper.classList.remove('hidden');
      filterGrid.classList.remove('sm:grid-cols-1');
      filterGrid.classList.add('sm:grid-cols-2');
    }
  }
}

function onScheduleMemberFilterInput() {
  const memberInput = document.getElementById('schedMemberFilter');
  const hasMemberQuery = Boolean(memberInput && memberInput.value.trim().length > 0);
  if (hasMemberQuery && calendarViewMode === 'perf') {
    toggleCalendarView('list');
    return;
  }
  updateScheduleFilterUI();
  renderCalendar();
}

function onScheduleStageFilterChange() {
  renderCalendar();
  if (calendarViewMode === 'perf') {
    renderScheduleMonthlyRanking();
  }
}

function clearScheduleFilters() {
  const stSel = document.getElementById('schedStageFilter');
  const memInp = document.getElementById('schedMemberFilter');
  if (stSel) stSel.value = '';
  if (memInp) memInp.value = '';
  updateScheduleFilterUI();
  renderCalendar();
}

function toggleCalendarView(mode) {
  const memInp = document.getElementById('schedMemberFilter');
  if (mode === 'perf' && memInp && memInp.value.trim() !== '') {
    memInp.value = '';
  }

  calendarViewMode = mode;
  const listBtn = document.getElementById('viewListBtn');
  const gridBtn = document.getElementById('viewGridBtn');
  const perfBtn = document.getElementById('viewPerfBtn');

  const listContainer = document.getElementById('calendarList');
  const gridContainer = document.getElementById('calendarGrid');
  const perfContainer = document.getElementById('calendarPerfTable');

  const activeClass = "px-2.5 py-1 rounded-md font-bold transition bg-white text-pink-600 shadow-sm";
  const inactiveClass = "px-2.5 py-1 rounded-md font-bold transition text-slate-600 hover:text-pink-600";

  listBtn.className = mode === 'list' ? activeClass : inactiveClass;
  gridBtn.className = mode === 'grid' ? activeClass : inactiveClass;
  perfBtn.className = mode === 'perf' ? activeClass : inactiveClass;

  listContainer.classList.toggle('hidden', mode !== 'list');
  gridContainer.classList.toggle('hidden', mode !== 'grid');
  perfContainer.classList.toggle('hidden', mode !== 'perf');

  updateScheduleFilterUI();
  renderCalendar();
}

function setMonthlyPerfMode(mode) {
  monthlyPerfMode = mode;
  document.getElementById('monthlyModeCircleBtn').className = `px-3 py-1 rounded transition ${mode === 'circle' ? 'bg-white text-pink-600 shadow-sm' : 'text-slate-600'}`;
  document.getElementById('monthlyModeCountBtn').className = `px-3 py-1 rounded transition ${mode === 'count' ? 'bg-white text-pink-600 shadow-sm' : 'text-slate-600'}`;
  renderMonthlyPerfTable();
}

function goHome(skipHash = false) {
  selectedMemberName = null;
  currentStageKey = null;
  document.getElementById('mainTabsContainer').classList.remove('hidden');
  document.getElementById('memberDetailContainer').classList.add('hidden');
  document.getElementById('navNormal').classList.remove('hidden');
  document.getElementById('navStageDetail').classList.add('hidden');
  document.getElementById('navMemberSearching').classList.add('hidden');
  switchTab('calendar', skipHash);
}

async function selectStage(stageKey, skipHash = false) {
  currentStageKey = stageKey;
  selectedMemberName = null;
  const stage = GLOBAL_STAGE_DATABASE[stageKey] || STAGE_DATABASE[stageKey];
  if (!stage) return;
  setMasterMemberOrder(stage.group);

  forecastLockedPositions = {};
  forecastExcludedMembers.clear();

  document.getElementById('mainTabsContainer').classList.remove('hidden');
  document.getElementById('memberDetailContainer').classList.add('hidden');
  document.getElementById('navNormal').classList.add('hidden');
  document.getElementById('navMemberSearching').classList.add('hidden');
  document.getElementById('navStageDetail').classList.remove('hidden');
  document.getElementById('navStageDetail').classList.add('flex');

  renderPositions();
  renderDailyTable();
  renderPerfTable();
  initForecastUI();
  await renderSongStageDropdown();
  switchTab('positions', skipHash);
}

function switchTab(tabName, skipHash = false) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
  const targetTab = document.getElementById(`tab-${tabName}`);
  if (targetTab) targetTab.classList.remove('hidden');
  document.querySelectorAll('.nav-btn, .nav-btn-stage').forEach(btn => {
    btn.classList.remove('text-pink-600');
    btn.classList.add('text-slate-400');
  });
  const activeBtn = document.getElementById(`nav-${tabName}`);
  if (activeBtn) {
    activeBtn.classList.remove('text-slate-400');
    activeBtn.classList.add('text-pink-600');
  }
  if (tabName === 'forecast') autoResizeForecastTextarea();
  if (tabName === 'songparts') autoResizeSongTextarea();
  if (tabName === 'coapp') renderCoappMemberChips();
  if (tabName === 'stats') renderStatsTab();
  if (tabName === 'milestones') renderMilestoneTabList();
  if (tabName === 'birthdays') renderBirthdayTabList();
  if (!skipHash) updateUrlHash();
}

function updateFilterButtonStyles(filter) {
  document.querySelectorAll('.filter-btn').forEach(btn => {
    if (btn.dataset.filter === filter) {
      btn.className = 'filter-btn active bg-black text-white border border-black text-xs font-semibold px-3 py-1.5 rounded-full whitespace-nowrap';
    } else {
      btn.className = 'filter-btn bg-slate-100 text-slate-600 border border-slate-200 text-xs font-semibold px-3 py-1.5 rounded-full whitespace-nowrap hover:bg-slate-200';
    }
  });
}

function filterSchedule(filter, button) {
  currentScheduleFilter = filter;
  updateFilterButtonStyles(filter);
  populateScheduleStageDropdown();
  renderCalendar();
  updateUrlHash();
}

function getFilteredSchedules() {
  const year = document.getElementById("yearSelect").value;
  const month = document.getElementById("monthSelect").value;
  const datePrefix = `${year}/${month}`;
  const stageFilterVal = document.getElementById("schedStageFilter")?.value || "";
  const memberFilterVal = (document.getElementById("schedMemberFilter")?.value || "").trim().toLowerCase();

  return SCHEDULE_DATA.filter(item => {
    const matchesDate = item.date ? item.date.startsWith(datePrefix) : true;
    if (!matchesDate) return false;
    if (currentScheduleFilter !== 'ALL' && (!item.theater || !item.theater.includes(currentScheduleFilter))) return false;
    if (stageFilterVal && item.baseStageName !== stageFilterVal) return false;

    const allShowMembers = [...(item.membersArray || []), ...(item.positionsArray || [])];
    if (memberFilterVal && calendarViewMode !== 'perf') {
      const hit = allShowMembers.some(m => m.toLowerCase().includes(memberFilterVal));
      if (!hit) return false;
    }
    return true;
  });
}

function renderCalendar() {
  if (calendarViewMode === 'grid') renderCalendarGrid();
  else if (calendarViewMode === 'perf') renderMonthlyPerfTable();
  else renderCalendarList();
}

function createScheduleListCardElement(item, idPrefix = 'sched-') {
  const isToday = item.date === todayString;
  const card = document.createElement('div');
  card.id = `${idPrefix}${item.id}`;
  card.className = `sched-card p-3 rounded-lg border shadow-sm transition cursor-pointer ${isToday ? 'bg-pink-50 border-pink-300' : 'bg-white border-slate-200 hover:border-pink-300'}`;
  card.onclick = () => openScheduleModal(item);
  const dateParts = item.date.split('/');
  const monthDay = dateParts.length >= 3 ? `${dateParts[1]}/${dateParts[2]}` : item.date;

  const performersHtml = (item.membersArray || []).map(m => escapeHtml(m)).join('・');

  card.innerHTML = `
    <div class="flex flex-col gap-2">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-3">
          <div class="text-center bg-white border border-slate-200 px-2.5 py-1 rounded w-16">
            <span class="block text-xs text-slate-500 font-bold">${monthDay}</span>
            <span class="block text-xs font-bold text-pink-600">${item.time}</span>
          </div>
          <div>
            <div class="flex flex-wrap items-center gap-1">
              ${isToday ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded bg-pink-500 text-white inline-block">本日</span>' : ''}
              <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-pink-100 text-pink-700">${item.theater}</span>
            </div>
            <h4 class="font-bold text-slate-800 text-xs mt-1">${escapeHtml(item.displayTitle)}</h4>
            ${item.subTitle ? `<div class="text-xs text-pink-600 font-bold mt-0.5">${escapeHtml(item.subTitle)}</div>` : ''}
          </div>
        </div>
      </div>
      ${performersHtml ? `
        <div class="bg-slate-50 border border-slate-100 rounded p-2 text-xs text-slate-600">
          <span class="font-bold text-slate-700 block mb-0.5">【出演メンバー】</span>
          <span class="break-words leading-relaxed">${performersHtml}</span>
        </div>
      ` : ''}
    </div>
  `;
  return card;
}

function renderCalendarList() {
  const listContainer = document.getElementById('calendarList');
  listContainer.innerHTML = '';
  const filtered = getFilteredSchedules();
  const todayShows = [], otherShows = [];
  filtered.forEach(item => {
    if (item.date === todayString) todayShows.push(item);
    else otherShows.push(item);
  });
  const finalSchedules = [...todayShows, ...otherShows];
  if (finalSchedules.length === 0) {
    listContainer.innerHTML = `<p class="text-xs text-slate-400 text-center py-6 bg-slate-50 rounded-lg border border-slate-200">該当するスケジュールはありません。</p>`;
    return;
  }
  finalSchedules.forEach(item => {
    listContainer.appendChild(createScheduleListCardElement(item, 'sched-'));
  });
}

function renderCalendarGrid() {
  const gridContainer = document.getElementById('calendarGrid');
  gridContainer.innerHTML = '';
  const year = parseInt(document.getElementById("yearSelect").value, 10);
  const month = parseInt(document.getElementById("monthSelect").value, 10);
  const firstDay = new Date(year, month - 1, 1);
  const lastDay = new Date(year, month, 0);
  const startDayOfWeek = firstDay.getDay();
  const totalDays = lastDay.getDate();
  const filtered = getFilteredSchedules();
  const schedMap = {};
  filtered.forEach(item => {
    if (!schedMap[item.date]) schedMap[item.date] = [];
    schedMap[item.date].push(item);
  });
  let html = `<div class="cal-grid">`;
  const dayLabels = ['日', '月', '火', '水', '木', '金', '土'];
  dayLabels.forEach((label, i) => {
    const color = i === 0 ? 'text-red-500' : (i === 6 ? 'text-blue-500' : 'text-slate-600');
    html += `<div class="bg-slate-100 p-1 text-center font-bold text-xs ${color}">${label}</div>`;
  });
  for (let i = 0; i < startDayOfWeek; i++) html += `<div class="cal-cell other-month"></div>`;
  for (let day = 1; day <= totalDays; day++) {
    const mStr = month.toString().padStart(2, '0');
    const dStr = day.toString().padStart(2, '0');
    const fullDateStr = `${year}/${mStr}/${dStr}`;
    const isToday = fullDateStr === todayString;
    const dayShows = schedMap[fullDateStr] || [];
    html += `<div class="cal-cell ${isToday ? 'today border border-pink-400' : ''}">`;
    html += `<span class="text-[10px] font-bold ${isToday ? 'text-pink-600' : 'text-slate-600'}">${day}</span>`;
    html += `<div class="space-y-1 mt-1 overflow-y-auto max-h-16 flex-1">`;
    dayShows.forEach(s => {
      const cleanName = formatMonthlyShortStageName(s.baseStageName);
      html += `<div onclick="openScheduleModalById('${s.id}')" class="bg-pink-100 hover:bg-pink-200 text-pink-800 text-[9px] p-0.5 rounded leading-tight cursor-pointer truncate" title="${escapeHtml(cleanName)}">${escapeHtml(cleanName)}</div>`;
    });
    html += `</div></div>`;
  }
  const totalCells = startDayOfWeek + totalDays;
  const remainingCells = (7 - (totalCells % 7)) % 7;
  for (let i = 0; i < remainingCells; i++) html += `<div class="cal-cell other-month"></div>`;
  html += `</div>`;
  gridContainer.innerHTML = html;
}

function renderMonthlyPerfTable() {
  const numHeaderTr = document.getElementById('monthlyPerfNumHeader');
  const headerTr = document.getElementById('monthlyPerfHeader');
  const tbody = document.getElementById('monthlyPerfBody');
  const summaryEl = document.getElementById('monthlyPerfSummary');
  numHeaderTr.innerHTML = ''; headerTr.innerHTML = ''; tbody.innerHTML = '';

  const filtered = getFilteredSchedules();
  const validShows = filtered.filter(s => (s.positionsArray && s.positionsArray.length > 0) || (s.membersArray && s.membersArray.length > 0));
  const sortedShows = [...validShows].sort((a, b) => `${a.date || ''} ${a.time || ''}`.localeCompare(`${b.date || ''} ${b.time || ''}`));

  const year = document.getElementById("yearSelect").value;
  const month = parseInt(document.getElementById("monthSelect").value, 10);
  if (summaryEl) {
    summaryEl.innerText = `${year}年${month}月 出演表(全${sortedShows.length}公演)`;
  }

  if (sortedShows.length === 0) {
    tbody.innerHTML = `<tr><td class="p-6 text-center text-xs text-slate-400">該当する公演データがありません。</td></tr>`;
    renderScheduleMonthlyRanking();
    return;
  }

  const memberSet = new Set();
  const appearanceOrder = [];
  sortedShows.forEach(show => {
    const arr = [...(show.membersArray || []), ...(show.positionsArray || [])];
    arr.forEach(m => {
      if (m && m !== '-' && m !== '－') {
        if (!memberSet.has(m)) {
          memberSet.add(m);
          appearanceOrder.push(m);
        }
      }
    });
  });

  const candidateMembers = Array.from(memberSet);

  const priorityOrder = currentScheduleFilter !== 'ALL' && MASTER_MEMBER_ORDER_BY_GROUP[currentScheduleFilter]
    ? MASTER_MEMBER_ORDER_BY_GROUP[currentScheduleFilter]
    : ALL_MASTER_MEMBERS_LIST;

  const sortedMembers = [];
  priorityOrder.forEach(m => {
    if (candidateMembers.includes(m) && !sortedMembers.includes(m)) {
      sortedMembers.push(m);
    }
  });
  appearanceOrder.forEach(m => {
    if (candidateMembers.includes(m) && !sortedMembers.includes(m)) {
      sortedMembers.push(m);
    }
  });

  const numThFirst = document.createElement('th');
  numThFirst.className = "p-2 w-[136px] min-w-[136px] max-w-[136px] text-center border-r border-slate-200 sticky-col-1 font-bold text-xs text-slate-500 bg-slate-100 whitespace-nowrap";
  numThFirst.innerText = "月間合計";
  numHeaderTr.appendChild(numThFirst);

  const thFirst = document.createElement('th');
  thFirst.className = "p-2 w-[136px] min-w-[136px] max-w-[136px] text-center border-r border-slate-200 sticky-col-1 font-bold text-xs text-slate-700 bg-slate-50 whitespace-nowrap";
  thFirst.innerText = "メンバー / 日付";
  headerTr.appendChild(thFirst);

  sortedShows.forEach((show, idx) => {
    const numTh = document.createElement('th');
    numTh.className = "p-2 w-[76px] min-w-[76px] max-w-[76px] text-center border-r border-slate-200 text-xs font-bold text-pink-600 whitespace-nowrap";
    numTh.innerText = idx + 1;
    numHeaderTr.appendChild(numTh);

    const dateParts = (show.date || '').split('/');
    const mdStr = dateParts.length >= 3 ? `${parseInt(dateParts[1], 10)}/${parseInt(dateParts[2], 10)}` : show.date;
    const shortStage = formatMonthlyShortStageName(show.baseStageName);

    const th = document.createElement('th');
    th.className = "p-2 w-[76px] min-w-[76px] max-w-[76px] text-center border-r border-slate-200 cursor-pointer hover:bg-pink-50 transition group whitespace-nowrap";
    th.title = `${show.date} ${show.time || ''} ${shortStage}`;
    th.onclick = () => openScheduleModal(show);
    th.innerHTML = `<span class="text-xs font-bold text-slate-700 group-hover:text-pink-600">${escapeHtml(mdStr)}</span>`;
    headerTr.appendChild(th);
  });

  sortedMembers.forEach(member => {
    const tr = document.createElement('tr');
    tr.className = "border-b border-slate-100 hover:bg-slate-50";

    let totalCount = 0;
    sortedShows.forEach(show => {
      const inPos = show.positionsArray && show.positionsArray.includes(member);
      const inMem = show.membersArray && show.membersArray.includes(member);
      if (inPos || inMem) totalCount++;
    });

    const tdMember = document.createElement('td');
    tdMember.className = "p-2 w-[136px] min-w-[136px] max-w-[136px] text-left pl-3 border-r border-slate-100 sticky-col-1 text-xs font-bold text-slate-800 flex justify-between items-center bg-white whitespace-nowrap";
    tdMember.innerHTML = `
      <span class="member-link truncate" onclick="openMemberDetail('${escapeHtml(member)}')">${escapeHtml(member)}</span>
      <span class="text-pink-600 font-bold text-[11px] ml-2 whitespace-nowrap">${totalCount}回</span>
    `;
    tr.appendChild(tdMember);

    let runningCount = 0;
    sortedShows.forEach(show => {
      const inPos = show.positionsArray && show.positionsArray.includes(member);
      const inMem = show.membersArray && show.membersArray.includes(member);
      const participated = inPos || inMem;
      if (participated) runningCount++;

      const td = document.createElement('td');
      td.className = "p-2 w-[76px] min-w-[76px] max-w-[76px] text-center border-r border-slate-100 text-xs whitespace-nowrap";
      if (participated) {
        td.innerHTML = `<span class="font-bold text-slate-900">${monthlyPerfMode === 'circle' ? '〇' : runningCount}</span>`;
      } else {
        td.innerHTML = `<span class="text-slate-300">－</span>`;
      }
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });

  renderScheduleMonthlyRanking();
}

function renderScheduleMonthlyRanking() {
  const containerEl = document.getElementById('schedMonthlyRankingContainer');
  const listEl = document.getElementById('schedMonthlyRankingList');
  const labelEl = document.getElementById('schedMonthlyRankingLabel');
  const stageLabelEl = document.getElementById('schedMonthlyRankingStageLabel');
  if (!containerEl || !listEl) return;

  containerEl.classList.remove('hidden');
  listEl.innerHTML = '';

  const year = document.getElementById("yearSelect")?.value || String(new Date().getFullYear());
  const month = document.getElementById("monthSelect")?.value || String(new Date().getMonth() + 1).padStart(2, '0');
  const monthInt = parseInt(month, 10);
  const stageFilterVal = document.getElementById("schedStageFilter")?.value || "";

  const targetShows = getFilteredSchedules().filter(
    s => (s.positionsArray && s.positionsArray.length > 0) || (s.membersArray && s.membersArray.length > 0)
  );

  if (stageLabelEl) {
    stageLabelEl.innerText = stageFilterVal ? formatStageTitle(stageFilterVal) : "すべての演目";
  }
  if (labelEl) {
    labelEl.innerText = `${year}年${monthInt}月(全${targetShows.length}公演)`;
  }

  if (targetShows.length === 0) {
    listEl.innerHTML = `<li class="text-xs text-slate-400 text-center py-3 list-none">該当する公演データがありません。</li>`;
    return;
  }

  const priorityOrderList = currentScheduleFilter !== 'ALL' && MASTER_MEMBER_ORDER_BY_GROUP[currentScheduleFilter]
    ? [...MASTER_MEMBER_ORDER_BY_GROUP[currentScheduleFilter], ...ALL_MASTER_MEMBERS_LIST]
    : ALL_MASTER_MEMBERS_LIST;

  const counts = {};
  const firstDateMap = {};

  targetShows.forEach(item => {
    const unique = new Set([...(item.membersArray || []), ...(item.positionsArray || [])]);
    const dateKey = `${item.date || '9999/99/99'} ${item.time || ''}`;
    unique.forEach(m => {
      if (m && m !== '-' && m !== '－') {
        counts[m] = (counts[m] || 0) + 1;
        if (!firstDateMap[m] || dateKey < firstDateMap[m]) {
          firstDateMap[m] = dateKey;
        }
      }
    });
  });

  const arr = Object.keys(counts).map(m => ({
    name: m,
    count: counts[m],
    firstDate: firstDateMap[m]
  }));

  sortMemberRankingsWithFirstDate(arr, priorityOrderList);

  if (arr.length === 0) {
    listEl.innerHTML = `<li class="text-xs text-slate-400 text-center py-3 list-none">出演メンバーデータがありません。</li>`;
    return;
  }

  listEl.innerHTML = arr.map(item => buildRankingRowHtml(item)).join('');
}

function openScheduleModalById(id) {
  const item = SCHEDULE_DATA.find(s => s.id === id) || ALL_SCHEDULE_DATA.find(s => s.id === id);
  if (item) openScheduleModal(item);
}

function openScheduleModal(item) {
  document.getElementById('modalTheater').innerText = item.theater || 'AKB48劇場';
  let titleText = item.displayTitle;
  if (item.subTitle) {
    const isFirstOrFinal = item.subTitle.includes("初日") || item.subTitle.includes("千秋楽");
    titleText += `${isFirstOrFinal ? " " : "  "}${item.subTitle}`;
  }
  document.getElementById('modalTitle').innerText = titleText;
  document.getElementById('modalDate').innerText = `${item.date} ${item.time || ''}`;

  const listEl = document.getElementById('modalMemberList');
  const posCountEl = document.getElementById('modalPosCount');
  listEl.innerHTML = '';
  const stageObj = GLOBAL_STAGE_DATABASE[item.baseStageName] || STAGE_DATABASE[item.baseStageName];
  if (item.positionsArray && item.positionsArray.length > 0) {
    posCountEl.innerText = `${item.positionsArray.length}人公演`;
    item.positionsArray.forEach((m, idx) => {
      const posName = (stageObj && stageObj.fixed && stageObj.fixed[idx]) ? stageObj.fixed[idx] : "";
      const div = document.createElement('div');
      div.className = "p-1.5 rounded border flex items-center justify-between bg-white border-slate-200";
      div.innerHTML = `
        <span class="text-[10px] text-slate-400 truncate">${posName ? `${escapeHtml(posName)}ポジ` : ''}</span>
        <span class="member-link text-xs" onclick="openMemberDetail('${escapeHtml(m)}'); closeScheduleModal();">${escapeHtml(m)}</span>
      `;
      listEl.appendChild(div);
    });
  } else if (item.membersArray && item.membersArray.length > 0) {
    posCountEl.innerText = `${item.membersArray.length}名出演`;
    item.membersArray.forEach(m => {
      const div = document.createElement('div');
      div.className = "p-1.5 rounded border flex items-center justify-between bg-white border-slate-200";
      div.innerHTML = `<span class="member-link text-xs" onclick="openMemberDetail('${escapeHtml(m)}'); closeScheduleModal();">${escapeHtml(m)}</span>`;
      listEl.appendChild(div);
    });
  } else {
    posCountEl.innerText = '情報なし';
    listEl.innerHTML = '<p class="text-slate-400 text-center col-span-2 py-2">メンバー情報がありません。</p>';
  }
  document.getElementById('modalBtnGoStage').onclick = () => {
    closeScheduleModal();
    selectStage(item.baseStageName);
  };
  document.getElementById('scheduleModal').classList.remove('hidden');
}

function closeScheduleModal() {
  document.getElementById('scheduleModal').classList.add('hidden');
}

function clearScheduleHighlights() {
  document.querySelectorAll('.sched-card').forEach(el => {
    el.style.border = '';
    el.classList.remove('border-2', 'border-pink-500');
  });
}

async function jumpToSchedule(dateStr, elementId) {
  const normalizedDate = String(dateStr || '').replace(/-/g, '/');
  const parts = normalizedDate.split('/');

  selectedMemberName = null;
  currentStageKey = null;
  document.getElementById('mainTabsContainer').classList.remove('hidden');
  document.getElementById('memberDetailContainer').classList.add('hidden');
  document.getElementById('navNormal').classList.remove('hidden');
  document.getElementById('navStageDetail').classList.add('hidden');
  document.getElementById('navMemberSearching').classList.add('hidden');

  currentScheduleFilter = 'ALL';
  updateFilterButtonStyles('ALL');
  const stSel = document.getElementById('schedStageFilter');
  const memInp = document.getElementById('schedMemberFilter');
  if (stSel) stSel.value = '';
  if (memInp) memInp.value = '';
  updateScheduleFilterUI();

  if (parts.length >= 2) {
    document.getElementById('yearSelect').value = String(parseInt(parts[0], 10));
    document.getElementById('monthSelect').value = parts[1].padStart(2, '0');
  }

  switchTab('calendar', true);
  await onDateChange(true);
  updateUrlHash();

  requestAnimationFrame(() => {
    setTimeout(() => {
      const targetItem = SCHEDULE_DATA.find(s => s.id === elementId) || ALL_SCHEDULE_DATA.find(s => s.id === elementId);
      if (calendarViewMode === 'grid' || calendarViewMode === 'perf') {
        if (targetItem) openScheduleModal(targetItem);
      } else {
        clearScheduleHighlights();
        let targetEl = document.getElementById(`sched-${elementId}`);
        if (!targetEl && targetItem) {
          const fallbackMatch = SCHEDULE_DATA.find(s => s.date === targetItem.date && s.baseStageName === targetItem.baseStageName);
          if (fallbackMatch) targetEl = document.getElementById(`sched-${fallbackMatch.id}`);
        }
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          targetEl.classList.add('border-2', 'border-pink-500');
          targetEl.style.border = '2px solid #ec4899';
        }
      }
    }, 80);
  });
}

function getSortedStageMembers(stage) {
  const stageMembersSet = new Set();
  const validShows = stage.schedules.filter(s => (s.positionsArray && s.positionsArray.length > 0) || (s.membersArray && s.membersArray.length > 0));

  const scheduleAppearanceOrder = [];
  validShows.forEach(show => {
    const arr = show.membersArray && show.membersArray.length > 0 ? show.membersArray : show.positionsArray;
    if (arr) {
      arr.forEach(m => {
        if (m && m !== '-' && m !== '－') {
          if (!stageMembersSet.has(m)) {
            stageMembersSet.add(m);
            scheduleAppearanceOrder.push(m);
          }
        }
      });
    }
  });

  const sortedResult = [];
  MASTER_MEMBER_ORDER.forEach(m => {
    if (stageMembersSet.has(m)) {
      sortedResult.push(m);
    }
  });
  scheduleAppearanceOrder.forEach(m => {
    if (!sortedResult.includes(m)) {
      sortedResult.push(m);
    }
  });
  return sortedResult;
}

function getPositionRowDataList(stage) {
  if (!stage || !stage.fixed || stage.fixed.length === 0) return [];
  const validShows = stage.schedules.filter(s => s.positionsArray && s.positionsArray.length > 0);
  let rowDataList = [];

  stage.fixed.forEach((fixedMember, colIdx) => {
    const experiencedSet = new Set();
    validShows.forEach(show => {
      if (show.positionsArray && show.positionsArray[colIdx]) {
        const m = show.positionsArray[colIdx].trim();
        if (m && m !== '-' && m !== '－') experiencedSet.add(m);
      }
    });

    const undersOrdered = MASTER_MEMBER_ORDER.filter(m => m !== fixedMember && experiencedSet.has(m));
    validShows.forEach(show => {
      const m = show.positionsArray?.[colIdx];
      if (m && m !== '-' && m !== '－' && m !== fixedMember && !undersOrdered.includes(m)) {
        undersOrdered.push(m);
      }
    });

    const initialMembers = fixedMember ? [fixedMember, ...undersOrdered] : undersOrdered;
    const orderedMembers = initialMembers.filter(m => m && m !== '-' && m !== '－');
    if (orderedMembers.length > 0) {
      rowDataList.push({ fixedMember, orderedMembers });
    }
  });
  return rowDataList;
}

function renderPositions() {
  const stage = GLOBAL_STAGE_DATABASE[currentStageKey] || STAGE_DATABASE[currentStageKey];
  if (!stage) return;
  document.getElementById('posStageTitle').innerText = stage.name;
  const headerTr = document.getElementById('positionTableHeader');
  const tbody = document.getElementById('positionTableBody');
  headerTr.innerHTML = ''; tbody.innerHTML = '';

  const rowDataList = getPositionRowDataList(stage);
  if (rowDataList.length === 0) return;

  let maxCols = 0;
  rowDataList.forEach(item => {
    if (item.orderedMembers.length > maxCols) maxCols = item.orderedMembers.length;
  });

  for (let i = 0; i < maxCols; i++) {
    const th = document.createElement('th');
    th.className = 'p-2.5 min-w-[100px] text-center border-r border-slate-200 whitespace-nowrap';
    th.innerHTML = `<span class="text-xs font-bold text-slate-600">${i === 0 ? '初日' : `${i + 1}人目`}</span>`;
    headerTr.appendChild(th);
  }

  rowDataList.forEach(({ orderedMembers }) => {
    const tr = document.createElement('tr');
    tr.className = 'border-b border-slate-100 hover:bg-slate-50';
    for (let i = 0; i < maxCols; i++) {
      const td = document.createElement('td');
      td.className = 'p-2.5 min-w-[100px] text-center border-r border-slate-100 whitespace-nowrap';
      const member = orderedMembers[i];
      if (member && member !== '-' && member !== '－') {
        td.innerHTML = `<span class="member-link text-xs" onclick="openMemberDetail('${escapeHtml(member)}')">${escapeHtml(member)}</span>`;
      }
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  });
}

function formatShortDate(dateStr) {
  if (!dateStr) return "";
  const parts = dateStr.replace(/-/g, '/').split('/');
  if (parts.length === 3) return `${parts[0].slice(-2)}/${parseInt(parts[1], 10)}/${parseInt(parts[2], 10)}`;
  return dateStr;
}

function formatJapaneseDateLabel(dateStr) {
  if (!dateStr) return "";
  const parts = String(dateStr).replace(/-/g, '/').split('/');
  if (parts.length >= 3) {
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    const d = parseInt(parts[2], 10);
    if (!Number.isNaN(y) && !Number.isNaN(m) && !Number.isNaN(d)) {
      return `${y}年${m}月${d}日`;
    }
  }
  return String(dateStr);
}

function renderDailyTable() {
  const stage = GLOBAL_STAGE_DATABASE[currentStageKey] || STAGE_DATABASE[currentStageKey];
  const numHeaderTr = document.getElementById('dailyTableNumHeader');
  const headerTr = document.getElementById('dailyTableHeader');
  const tbody = document.getElementById('dailyTableBody');
  numHeaderTr.innerHTML = ''; headerTr.innerHTML = ''; tbody.innerHTML = '';
  if (!stage || !stage.fixed || stage.fixed.length === 0) {
    return;
  }

  const validShows = stage.schedules.filter(s => s.positionsArray && s.positionsArray.length > 0);
  const sortedShows = [...validShows].sort((a, b) => `${a.date || ''} ${a.time || ''}`.localeCompare(`${b.date || ''} ${b.time || ''}`));

  const firstAppearanceByPosition = stage.fixed.map((_, idx) => {
    const firstAppearance = new Map();
    sortedShows.forEach((show, showIndex) => {
      const member = String(show.positionsArray[idx] || '').trim();
      if (!member || member === '-' || member === '－') return;
      if (!firstAppearance.has(member)) firstAppearance.set(member, showIndex);
    });
    return firstAppearance;
  });

  const numThFirst = document.createElement('th');
  numThFirst.className = "p-2.5 min-w-[100px] text-center border-r border-slate-200 sticky-col-1 font-bold text-xs text-slate-500 bg-slate-100";
  numThFirst.innerText = "合計回数";
  numHeaderTr.appendChild(numThFirst);

  const thFirst = document.createElement('th');
  thFirst.className = "p-2.5 min-w-[100px] text-center border-r border-slate-200 sticky-col-1 font-bold text-xs text-slate-700 bg-slate-50";
  thFirst.innerText = "日付";
  headerTr.appendChild(thFirst);

  sortedShows.forEach((show, idx) => {
    const numTh = document.createElement('th');
    numTh.className = "p-2.5 min-w-[100px] text-center border-r border-slate-200 text-xs font-bold text-pink-600";
    numTh.innerText = idx + 1;
    numHeaderTr.appendChild(numTh);

    const shortDateStr = formatShortDate(show.date);
    const th = document.createElement('th');
    th.className = "p-2.5 min-w-[100px] text-center border-r border-slate-200 whitespace-nowrap cursor-pointer hover:bg-pink-50 transition group";
    th.title = "クリックしてスケジュールを表示";
    th.onclick = () => jumpToSchedule(show.date, show.id);
    th.innerHTML = `<span class="text-xs font-bold text-slate-600 group-hover:text-pink-600">${escapeHtml(shortDateStr)}</span>`;
    headerTr.appendChild(th);
  });

  stage.fixed.forEach((fixedMember, pIdx) => {
    const tr = document.createElement('tr');
    tr.className = "border-b border-slate-100 hover:bg-slate-50";

    const tdPos = document.createElement('td');
    tdPos.className = "p-2.5 min-w-[100px] text-center border-r border-slate-100 sticky-col-1 text-xs font-bold text-slate-700 bg-white";
    tdPos.innerText = fixedMember;
    tr.appendChild(tdPos);

    sortedShows.forEach((show, showIndex) => {
      const member = String(show.positionsArray[pIdx] || '').trim();
      const td = document.createElement('td');
      td.className = "p-2.5 min-w-[100px] text-center border-r border-slate-100 text-xs";
      if (member && member !== '-' && member !== '－') {
        const isFirstAppearance = firstAppearanceByPosition[pIdx].get(member) === showIndex;
        const isInitialMember = member === stage.fixed[pIdx];
        if (isFirstAppearance && !isInitialMember) {
          td.style.backgroundColor = HIGHLIGHT_YELLOW_BG;
        }

        const span = document.createElement('span');
        span.className = "member-link text-xs";
        span.textContent = member;
        span.onclick = () => openMemberDetail(member);
        td.appendChild(span);
      }
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
}

function setPerfTableMode(mode) {
  perfTableMode = mode;
  document.getElementById('modeCircleBtn').className = `px-3 py-1 rounded transition ${mode === 'circle' ? 'bg-white text-pink-600 shadow-sm' : 'text-slate-600'}`;
  document.getElementById('modeCountBtn').className = `px-3 py-1 rounded transition ${mode === 'count' ? 'bg-white text-pink-600 shadow-sm' : 'text-slate-600'}`;
  renderPerfTable();
}

function renderPerfTable() {
  const stage = GLOBAL_STAGE_DATABASE[currentStageKey] || STAGE_DATABASE[currentStageKey];
  const numHeaderTr = document.getElementById('perfTableNumHeader');
  const headerTr = document.getElementById('perfTableHeader');
  const tbody = document.getElementById('perfTableBody');
  numHeaderTr.innerHTML = ''; headerTr.innerHTML = ''; tbody.innerHTML = '';
  if (!stage) return;

  const validShows = stage.schedules.filter(s => (s.positionsArray && s.positionsArray.length > 0) || (s.membersArray && s.membersArray.length > 0));
  const sortedShows = [...validShows].sort((a, b) => `${a.date || ''} ${a.time || ''}`.localeCompare(`${b.date || ''} ${b.time || ''}`));

  const memberList = getSortedStageMembers(stage);

  const numThFirst = document.createElement('th');
  numThFirst.className = "p-2.5 min-w-[120px] text-center border-r border-slate-200 sticky-col-1 font-bold text-xs text-slate-500 bg-slate-100";
  numThFirst.innerText = "合計回数";
  numHeaderTr.appendChild(numThFirst);

  const thFirst = document.createElement('th');
  thFirst.className = "p-2.5 min-w-[120px] text-center border-r border-slate-200 sticky-col-1 font-bold text-xs text-slate-700 bg-slate-50";
  thFirst.innerText = "日付";
  headerTr.appendChild(thFirst);

  sortedShows.forEach((show, idx) => {
    const numTh = document.createElement('th');
    numTh.className = "p-2.5 min-w-[80px] text-center border-r border-slate-200 text-xs font-bold text-pink-600";
    numTh.innerText = idx + 1;
    numHeaderTr.appendChild(numTh);

    const shortDateStr = formatShortDate(show.date);
    const th = document.createElement('th');
    th.className = "p-2.5 min-w-[80px] text-center border-r border-slate-200 whitespace-nowrap cursor-pointer hover:bg-pink-50 transition group";
    th.onclick = () => jumpToSchedule(show.date, show.id);
    th.innerHTML = `<span class="text-xs font-bold text-slate-600 group-hover:text-pink-600">${escapeHtml(shortDateStr)}</span>`;
    headerTr.appendChild(th);
  });

  memberList.forEach(member => {
    const tr = document.createElement('tr');
    tr.className = "border-b border-slate-100 hover:bg-slate-50";

    let totalCount = 0;
    sortedShows.forEach(show => {
      const inPos = show.positionsArray && show.positionsArray.includes(member);
      const inMem = show.membersArray && show.membersArray.includes(member);
      if (inPos || inMem) totalCount++;
    });

    const tdMember = document.createElement('td');
    tdMember.className = "p-2.5 text-left pl-3 border-r border-slate-100 sticky-col-1 text-xs font-bold text-slate-800 flex justify-between items-center bg-white";
    tdMember.innerHTML = `<span class="member-link" onclick="openMemberDetail('${escapeHtml(member)}')">${escapeHtml(member)}</span><span class="text-pink-600 text-[10px] ml-2">${totalCount}回</span>`;
    tr.appendChild(tdMember);

    let runningCount = 0;
    sortedShows.forEach(show => {
      const inPos = show.positionsArray && show.positionsArray.includes(member);
      const inMem = show.membersArray && show.membersArray.includes(member);
      const participated = inPos || inMem;
      if (participated) runningCount++;

      const td = document.createElement('td');
      td.className = "p-2.5 text-center border-r border-slate-100 text-xs";
      if (participated) {
        td.innerHTML = `<span class="font-bold text-slate-900">${perfTableMode === 'circle' ? '〇' : runningCount}</span>`;
      } else {
        td.innerHTML = `<span class="text-slate-300">－</span>`;
      }
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
}

function parseMemberNamesFromText(rawText) {
  return Array.from(new Set(
    String(rawText || "").split(/[\s・、,\n/]+/).map(s => s.trim()).filter(s => s.length > 0 && s !== "-" && s !== "－")
  ));
}

function autoResizeForecastTextarea() {
  const textarea = document.getElementById('forecastInputText');
  if (!textarea) return;
  textarea.style.height = 'auto';
  textarea.style.height = `${textarea.scrollHeight}px`;
}

function initForecastUI() {
  const stage = GLOBAL_STAGE_DATABASE[currentStageKey] || STAGE_DATABASE[currentStageKey];
  if (!stage) return;
  const group = normalizeGroupName(stage.group) || currentMemberOrderGroup || "AKB48";
  setMasterMemberOrder(group);

  const lockPosSel = document.getElementById('forecastLockPosSelect');
  const lockMemSel = document.getElementById('forecastLockMemberSelect');
  const exclMemSel = document.getElementById('forecastExcludeMemberSelect');
  if (!lockPosSel || !lockMemSel || !exclMemSel) return;

  lockPosSel.innerHTML = '<option value="">ポジション選択</option>';
  stage.fixed.forEach((fixedM, idx) => {
    lockPosSel.appendChild(new Option(fixedM || `${idx + 1}番目`, String(idx)));
  });

  const candidateMembers = Array.from(new Set([...MASTER_MEMBER_ORDER, ...getSortedStageMembers(stage)]));
  lockMemSel.innerHTML = '<option value="">メンバー選択</option>';
  exclMemSel.innerHTML = '<option value="">メンバー選択</option>';
  candidateMembers.forEach(m => {
    lockMemSel.appendChild(new Option(m, m));
    exclMemSel.appendChild(new Option(m, m));
  });

  autoResizeForecastTextarea();
  renderForecastConstraints();
}

function getForecastInputNames() {
  const rawInput = document.getElementById('forecastInputText')?.value || "";
  return parseMemberNamesFromText(rawInput);
}

function setForecastInputNames(names) {
  const textarea = document.getElementById('forecastInputText');
  if (textarea) {
    textarea.value = names.join('・');
    autoResizeForecastTextarea();
  }
}

function addForecastLock() {
  const posVal = document.getElementById('forecastLockPosSelect').value;
  const memVal = document.getElementById('forecastLockMemberSelect').value;
  if (posVal === '' || !memVal) return;
  const pIdx = parseInt(posVal, 10);

  Object.keys(forecastLockedPositions).forEach(k => {
    if (forecastLockedPositions[k] === memVal) delete forecastLockedPositions[k];
  });
  forecastLockedPositions[pIdx] = memVal;
  forecastExcludedMembers.delete(memVal);

  const current = new Set(getForecastInputNames());
  if (!current.has(memVal)) {
    current.add(memVal);
    setForecastInputNames(Array.from(current));
  }
  renderForecastConstraints();
}

function removeForecastLock(pIdx) {
  delete forecastLockedPositions[pIdx];
  renderForecastConstraints();
}

function addForecastExclude() {
  const memVal = document.getElementById('forecastExcludeMemberSelect').value;
  if (!memVal) return;
  forecastExcludedMembers.add(memVal);
  Object.keys(forecastLockedPositions).forEach(k => {
    if (forecastLockedPositions[k] === memVal) delete forecastLockedPositions[k];
  });
  const current = getForecastInputNames().filter(m => m !== memVal);
  setForecastInputNames(current);
  renderForecastConstraints();
}

function removeForecastExclude(memVal) {
  forecastExcludedMembers.delete(memVal);
  renderForecastConstraints();
}

function renderForecastConstraints() {
  const stage = GLOBAL_STAGE_DATABASE[currentStageKey] || STAGE_DATABASE[currentStageKey];
  const lockList = document.getElementById('forecastLockedList');
  const exclList = document.getElementById('forecastExcludedList');
  if (!lockList || !exclList) return;
  lockList.innerHTML = '';
  exclList.innerHTML = '';

  Object.entries(forecastLockedPositions).forEach(([pIdxStr, m]) => {
    const pIdx = parseInt(pIdxStr, 10);
    const posLabel = stage?.fixed?.[pIdx] || `${pIdx + 1}番目`;
    const tag = document.createElement('span');
    tag.className = 'inline-flex items-center gap-1 bg-pink-100 text-pink-800 border border-pink-300 text-[10px] font-bold px-2 py-0.5 rounded-full';
    tag.innerHTML = `<span>${escapeHtml(posLabel)}ポジ=${escapeHtml(m)}</span><button type="button" onclick="removeForecastLock(${pIdx})" class="hover:text-pink-950"><i class="fa-solid fa-xmark"></i></button>`;
    lockList.appendChild(tag);
  });

  Array.from(forecastExcludedMembers).forEach(m => {
    const tag = document.createElement('span');
    tag.className = 'inline-flex items-center gap-1 bg-slate-200 text-slate-700 border border-slate-300 text-[10px] font-bold px-2 py-0.5 rounded-full';
    tag.innerHTML = `<span>除外: ${escapeHtml(m)}</span><button type="button" onclick="removeForecastExclude('${escapeHtml(m)}')" class="hover:text-slate-950"><i class="fa-solid fa-xmark"></i></button>`;
    exclList.appendChild(tag);
  });
}

function clearForecastInputs() {
  const textarea = document.getElementById('forecastInputText');
  if (textarea) {
    textarea.value = '';
    autoResizeForecastTextarea();
  }
  forecastLockedPositions = {};
  forecastExcludedMembers.clear();
  renderForecastConstraints();
  document.getElementById('forecastResultArea').classList.add('hidden');
}

function parseShowTimestampMs(show) {
  if (!show || !show.date) return 0;
  const dateStr = String(show.date).replace(/\//g, '-').trim();
  const timeStr = String(show.time || '00:00').trim();
  const t = new Date(`${dateStr}T${timeStr.length === 5 ? timeStr : '00:00'}:00`).getTime();
  if (Number.isFinite(t)) return t;
  const fallback = new Date(dateStr).getTime();
  return Number.isFinite(fallback) ? fallback : 0;
}

function buildMatchSummaryText(matches, activeIdx = 0) {
  if (!Array.isArray(matches) || matches.length === 0) return "";
  const safeIdx = Math.max(0, Math.min(activeIdx || 0, matches.length - 1));
  const target = matches[safeIdx];
  const dateLabel = formatJapaneseDateLabel(target.matchedDate);
  const count = target.matchCount || 1;
  if (count === 1) {
    return `このポジションの組み合わせは、${dateLabel}の1公演と一致しています。`;
  }
  return `このポジションの組み合わせは、${dateLabel}などの${count}公演と一致しています。`;
}

function allocateExactHundredPercent(weights) {
  const n = weights.length;
  if (n === 0) return [];
  if (n === 1) return [100];

  const safeWeights = weights.map(w => (Number.isFinite(w) && w > 0 ? w : 0));
  const totalWeight = safeWeights.reduce((acc, w) => acc + w, 0);

  if (totalWeight <= 0) {
    const base = Math.floor(100 / n);
    const rem = 100 - base * n;
    return safeWeights.map((_, idx) => base + (idx < rem ? 1 : 0));
  }

  const exactShares = safeWeights.map((w, idx) => {
    const exact = (w / totalWeight) * 100;
    const floored = Math.floor(exact);
    return {
      idx,
      floored,
      remainder: exact - floored,
      weight: w
    };
  });

  let currentSum = exactShares.reduce((acc, item) => acc + item.floored, 0);
  const remaining = 100 - currentSum;

  const sortedByRem = [...exactShares].sort((a, b) => {
    if (b.remainder !== a.remainder) return b.remainder - a.remainder;
    if (b.weight !== a.weight) return b.weight - a.weight;
    return a.idx - b.idx;
  });

  for (let i = 0; i < remaining; i++) {
    sortedByRem[i % n].floored += 1;
  }

  while (exactShares.reduce((acc, item) => acc + item.floored, 0) > 100) {
    const candidate = [...exactShares].sort((a, b) => {
      if (a.remainder !== b.remainder) return a.remainder - b.remainder;
      return a.weight - b.weight;
    }).find(item => item.floored > 0);
    if (!candidate) break;
    candidate.floored -= 1;
  }

  return exactShares.map(item => item.floored);
}

function computeExperiencePositionForecast(stage, memberNames, options = {}) {
  const lockedPositions = options.lockedPositions || {};
  const excludedMembers = options.excludedMembers || new Set();

  const filteredSet = new Set((memberNames || []).filter(m => !excludedMembers.has(m)));
  Object.values(lockedPositions).forEach(m => {
    if (m && !excludedMembers.has(m)) filteredSet.add(m);
  });
  const inputNames = Array.from(filteredSet);

  const detectedGroup = detectGroupFromMembers(inputNames);
  const forecastGroup = normalizeGroupName(stage.group) || detectedGroup || currentMemberOrderGroup || "AKB48";
  setMasterMemberOrder(forecastGroup);

  const inputSet = new Set(inputNames);
  const inputOrderIndexMap = new Map(inputNames.map((name, idx) => [name, idx]));
  const inputMemberList = [...inputNames];

  const validShows = (stage.schedules || []).filter(s => s.positionsArray && s.positionsArray.length > 0);
  const historyNow = Date.now();
  const historyShows = validShows.filter(show => {
    const time = parseShowTimestampMs(show);
    return Number.isFinite(time) && time > 0 && time <= historyNow;
  });
  const recent50Shows = historyShows.slice(-50);

  const stageTotalShowsCount = historyShows.length;
  const stageVolumeBoost = 1 + Math.log1p(Math.max(0, stageTotalShowsCount)) * 0.25;
  const latestHistoryShow = historyShows.length > 0 ? historyShows[historyShows.length - 1] : null;
  const latestShowPosSet = new Set(
    (latestHistoryShow?.positionsArray || [])
      .map(m => String(m || '').trim())
      .filter(m => m && m !== '-' && m !== '－')
  );
  const isLatestShowExactMemberMatch =
    inputSet.size > 0 &&
    latestShowPosSet.size === inputSet.size &&
    Array.from(inputSet).every(m => latestShowPosSet.has(m));

  const recent50PosMemberSet = new Set();
  recent50Shows.forEach(show => {
    (show.positionsArray || []).forEach((m, pIdx) => {
      const cleanM = String(m || '').trim();
      if (cleanM && cleanM !== '-' && cleanM !== '－') {
        recent50PosMemberSet.add(`${pIdx}:${cleanM}`);
      }
    });
  });

  const PairCountMap = new Map();
  const ExactComboCountMap = new Map();
  historyShows.forEach(show => {
    const posArr = show.positionsArray || [];
    const showTime = parseShowTimestampMs(show);
    const comboSignature = stage.fixed.map((_, pIdx) => {
      const m = String(posArr[pIdx] || '').trim();
      return (m && m !== '-' && m !== '－') ? `${pIdx}:${m}` : `${pIdx}:-`;
    }).join("|");
    ExactComboCountMap.set(comboSignature, (ExactComboCountMap.get(comboSignature) || 0) + 1);

    for (let pIdx = 0; pIdx < posArr.length; pIdx++) {
      const mA = String(posArr[pIdx] || '').trim();
      if (!mA || mA === '-' || mA === '－') continue;
      for (let otherPIdx = pIdx + 1; otherPIdx < posArr.length; otherPIdx++) {
        const mB = String(posArr[otherPIdx] || '').trim();
        if (!mB || mB === '-' || mB === '－') continue;
        const pairKey = `${pIdx}:${mA}|${otherPIdx}:${mB}`;
        const prev = PairCountMap.get(pairKey) || { count: 0, lastTime: 0 };
        prev.count += 1;
        if (showTime > prev.lastTime) prev.lastTime = showTime;
        PairCountMap.set(pairKey, prev);
      }
    }
  });

  const initialAttendingExpMap = {};
  const appearanceCountMap = {};
  const lastAppearedDateMap = {};
  const rowDataList = getPositionRowDataList(stage);
  const preparedExpRows = [];

  stage.fixed.forEach((_, pIdx) => {
    initialAttendingExpMap[pIdx] = [];
    appearanceCountMap[pIdx] = {};
    lastAppearedDateMap[pIdx] = {};
  });

  rowDataList.forEach(({ fixedMember, orderedMembers }, pIdx) => {
    const cleanFixed = (fixedMember && fixedMember !== '-' && fixedMember !== '－') ? fixedMember.trim() : '';
    const attendingExperienced = orderedMembers.filter(member => member && member !== '-' && member !== '－' && inputSet.has(member));

    const allExpForCalc = [];
    if (cleanFixed) allExpForCalc.push(cleanFixed);
    attendingExperienced.forEach(m => {
      if (!allExpForCalc.includes(m)) allExpForCalc.push(m);
    });

    allExpForCalc.forEach(member => {
      if (!initialAttendingExpMap[pIdx].includes(member)) {
        initialAttendingExpMap[pIdx].push(member);
      }
      const showsWithMember = historyShows.filter(show => show.positionsArray && show.positionsArray[pIdx] === member);
      appearanceCountMap[pIdx][member] = showsWithMember.length;
      if (showsWithMember.length > 0) {
        const sortedDates = showsWithMember.map(show => parseShowTimestampMs(show)).filter(t => Number.isFinite(t)).sort((a, b) => b - a);
        lastAppearedDateMap[pIdx][member] = sortedDates[0] || 0;
      } else {
        lastAppearedDateMap[pIdx][member] = 0;
      }
    });

    const subsequentMembers = [...attendingExperienced].sort((a, b) => {
      const idxA = inputOrderIndexMap.has(a) ? inputOrderIndexMap.get(a) : Number.MAX_SAFE_INTEGER;
      const idxB = inputOrderIndexMap.has(b) ? inputOrderIndexMap.get(b) : Number.MAX_SAFE_INTEGER;
      return idxA - idxB;
    });

    if (cleanFixed || subsequentMembers.length > 0) {
      preparedExpRows.push({
        firstColMember: cleanFixed || '',
        subsequentMembers
      });
    }
  });

  const positionCount = stage.fixed.length;
  let minNewPosCount = Infinity;
  const bestPatterns = new Map();
  const currentAssignment = {};
  const usedMembers = new Set();

  const unlockedPositions = [];
  for (let pIdx = 0; pIdx < positionCount; pIdx++) {
    const lockedMember = lockedPositions[pIdx];
    if (lockedMember && inputSet.has(lockedMember) && !usedMembers.has(lockedMember)) {
      currentAssignment[pIdx] = lockedMember;
      usedMembers.add(lockedMember);
    } else {
      unlockedPositions.push(pIdx);
    }
  }

  function makePatternKey(pattern) {
    return stage.fixed.map((_, pIdx) => `${pIdx}:${pattern[pIdx] || "-"}`).join("|");
  }

  function getAvailableExperiencedMembers(pIdx) {
    return (initialAttendingExpMap[pIdx] || []).filter(member => inputSet.has(member) && !usedMembers.has(member));
  }

  function selectNextPosition(remainingPositions) {
    let selectedPosition = remainingPositions[0];
    let selectedCandidateCount = Infinity;
    for (const pIdx of remainingPositions) {
      const candidates = getAvailableExperiencedMembers(pIdx);
      if (candidates.length < selectedCandidateCount) {
        selectedCandidateCount = candidates.length;
        selectedPosition = pIdx;
      }
    }
    return selectedPosition;
  }

  function getMinimumAdditionalNewPositions(remainingPositions) {
    let lowerBound = 0;
    for (const pIdx of remainingPositions) {
      const availableMembers = inputMemberList.filter(member => !usedMembers.has(member));
      if (availableMembers.length === 0) continue;
      const availableExps = getAvailableExperiencedMembers(pIdx);
      if (availableExps.length === 0) lowerBound++;
    }
    return lowerBound;
  }

  function saveCompletedPattern(newPosCount) {
    const pattern = { ...currentAssignment };
    const key = makePatternKey(pattern);
    if (newPosCount < minNewPosCount) {
      minNewPosCount = newPosCount;
      bestPatterns.clear();
      bestPatterns.set(key, pattern);
      return;
    }
    if (newPosCount === minNewPosCount) bestPatterns.set(key, pattern);
  }

  function searchAllPatterns(remainingPositions, currentNewPosCount) {
    if (currentNewPosCount > minNewPosCount) return;
    if (currentNewPosCount + getMinimumAdditionalNewPositions(remainingPositions) > minNewPosCount) return;
    if (remainingPositions.length === 0) { saveCompletedPattern(currentNewPosCount); return; }

    const pIdx = selectNextPosition(remainingPositions);
    const nextRemainingPositions = remainingPositions.filter(idx => idx !== pIdx);
    const candidates = inputMemberList.filter(member => !usedMembers.has(member)).sort((a, b) => {
      const aIsExp = (initialAttendingExpMap[pIdx] || []).includes(a);
      const bIsExp = (initialAttendingExpMap[pIdx] || []).includes(b);
      if (aIsExp !== bIsExp) return aIsExp ? -1 : 1;
      return inputMemberList.indexOf(a) - inputMemberList.indexOf(b);
    });

    if (candidates.length === 0) {
      currentAssignment[pIdx] = "-";
      searchAllPatterns(nextRemainingPositions, currentNewPosCount);
      delete currentAssignment[pIdx];
      return;
    }

    for (const member of candidates) {
      const isExperienced = (initialAttendingExpMap[pIdx] || []).includes(member);
      const nextNewPosCount = currentNewPosCount + (isExperienced ? 0 : 1);
      if (nextNewPosCount > minNewPosCount) continue;
      currentAssignment[pIdx] = member;
      usedMembers.add(member);
      searchAllPatterns(nextRemainingPositions, nextNewPosCount);
      usedMembers.delete(member);
      delete currentAssignment[pIdx];
    }
  }

  if (positionCount > 0) {
    searchAllPatterns(unlockedPositions, 0);
  } else {
    minNewPosCount = 0;
    bestPatterns.set("empty", {});
  }

  let rawPatterns = Array.from(bestPatterns.values());
  if (rawPatterns.length === 0) {
    const fallback = { ...currentAssignment };
    let fallbackIdx = 0;
    stage.fixed.forEach((_, pIdx) => {
      if (!fallback[pIdx]) {
        while (fallbackIdx < inputMemberList.length && Object.values(fallback).includes(inputMemberList[fallbackIdx])) {
          fallbackIdx++;
        }
        fallback[pIdx] = inputMemberList[fallbackIdx] || "-";
      }
    });
    rawPatterns = [fallback];
  }

  const matchedPastPatterns = [];
  const matchedPatternMap = new Map();

  [...historyShows].reverse().forEach((show, revIdx) => {
    const posArr = Array.isArray(show.positionsArray) ? show.positionsArray : [];
    const posMembers = posArr
      .map(m => String(m || '').trim())
      .filter(m => m && m !== '-' && m !== '－');

    const posMemberSet = new Set(posMembers);
    if (inputSet.size === 0 || posMemberSet.size !== inputSet.size) return;
    for (const m of inputSet) {
      if (!posMemberSet.has(m)) return;
    }

    const patternObj = {};
    let conflictWithLock = false;
    stage.fixed.forEach((_, pIdx) => {
      const m = String(posArr[pIdx] || '').trim();
      const assigned = (m && m !== '-' && m !== '－') ? m : "-";
      if (lockedPositions[pIdx] && lockedPositions[pIdx] !== assigned) {
        conflictWithLock = true;
      }
      patternObj[pIdx] = assigned;
    });
    if (conflictWithLock) return;

    const pKey = makePatternKey(patternObj);
    if (!matchedPatternMap.has(pKey)) {
      const entry = {
        pattern: patternObj,
        matchedDate: show.date,
        isLatestShow: revIdx === 0,
        matchCount: 1,
        comboFreq: ExactComboCountMap.get(pKey) || 1,
        patternKey: pKey
      };
      matchedPatternMap.set(pKey, entry);
      matchedPastPatterns.push(entry);
    } else {
      const existing = matchedPatternMap.get(pKey);
      existing.matchCount += 1;
      if (revIdx === 0) existing.isLatestShow = true;
    }
  });

  const matchedKeyToInfo = new Map(matchedPastPatterns.map(item => [item.patternKey, item]));
  const combinedPatternMap = new Map();
  rawPatterns.forEach(p => combinedPatternMap.set(makePatternKey(p), p));
  matchedPastPatterns.forEach(m => combinedPatternMap.set(m.patternKey, m.pattern));

  const hasAnyMatchedPattern = matchedPastPatterns.length > 0;
  const hasAnyUnmatchedPattern = Array.from(combinedPatternMap.keys()).some(k => !matchedKeyToInfo.has(k));

  const scoredPatterns = Array.from(combinedPatternMap.entries()).map(([pKey, pattern]) => {
    let scoreSum = 1.0;
    Object.entries(pattern).forEach(([pIdxStr, member]) => {
      const pIdx = parseInt(pIdxStr, 10);
      if (!member || member === "-") return;
      const isExp = (initialAttendingExpMap[pIdx] || []).includes(member);
      const count = appearanceCountMap[pIdx]?.[member] || 0;
      const notInRecent50 = recent50Shows.length > 0 && !recent50PosMemberSet.has(`${pIdx}:${member}`);

      let posScore = isExp ? (2.0 + count * 0.65) * stageVolumeBoost : 0.2;
      if (notInRecent50) {
        posScore = Math.min(posScore * 0.25, 0.35);
      }

      const lastDate = lastAppearedDateMap[pIdx]?.[member] || 0;
      let dateScore = 0;
      if (lastDate > 0) {
        const daysSince = Math.max(0, (historyNow - lastDate) / (1000 * 60 * 60 * 24));
        const recencyFactor = Math.exp(-daysSince / 180) * (daysSince > 365 ? 0.35 : 1.0);
        dateScore = 1.5 * recencyFactor * (notInRecent50 ? 0.25 : 1.0);
      }
      scoreSum += posScore + dateScore;
    });

    let patternHistoryScore = 0;
    for (let pIdx = 0; pIdx < stage.fixed.length; pIdx++) {
      const member = pattern[pIdx];
      if (!member || member === "-") continue;
      const memberNotInRecent50 = recent50Shows.length > 0 && !recent50PosMemberSet.has(`${pIdx}:${member}`);
      for (let otherPIdx = pIdx + 1; otherPIdx < stage.fixed.length; otherPIdx++) {
        const otherMember = pattern[otherPIdx];
        if (!otherMember || otherMember === "-") continue;
        const pairInfo = PairCountMap.get(`${pIdx}:${member}|${otherPIdx}:${otherMember}`);
        if (pairInfo && pairInfo.count > 0) {
          const otherNotInRecent50 = recent50Shows.length > 0 && !recent50PosMemberSet.has(`${otherPIdx}:${otherMember}`);
          const daysSincePair = pairInfo.lastTime > 0
            ? Math.max(0, (historyNow - pairInfo.lastTime) / (1000 * 60 * 60 * 24))
            : 9999;
          const pairRecencyMultiplier = Math.exp(-daysSincePair / 240) * (daysSincePair >= 365 ? 0.2 : 1.0);
          const recent50Penalty = (memberNotInRecent50 || otherNotInRecent50) ? 0.25 : 1.0;
          patternHistoryScore += pairInfo.count * 1.1 * stageVolumeBoost * pairRecencyMultiplier * recent50Penalty;
        }
      }
    }
    scoreSum += patternHistoryScore;

    const comboCount = ExactComboCountMap.get(pKey) || 0;
    if (comboCount > 0) {
      scoreSum += comboCount * 4.5 * stageVolumeBoost;
    }

    const matchedInfo = matchedKeyToInfo.get(pKey);
    if (matchedInfo) {
      const volumeFactor = Math.min(1.6, 1 + Math.log1p(Math.max(0, stageTotalShowsCount)) * 0.12);
      const comboFactor = Math.min(1.8, 1 + Math.log1p(Math.max(0, matchedInfo.matchCount || 1)) * 0.22);
      const mixBoost = (hasAnyMatchedPattern && hasAnyUnmatchedPattern) ? 8.0 : 1.0;
      if (matchedInfo.isLatestShow && isLatestShowExactMemberMatch) {
        scoreSum = Math.max(scoreSum * 24 * volumeFactor * comboFactor * mixBoost, 200);
      } else {
        scoreSum = Math.max(scoreSum * 6.0 * volumeFactor * comboFactor * mixBoost, 40);
      }
    }

    return {
      pattern,
      rawScore: scoreSum,
      matchedInfo: matchedInfo || null,
      patternKey: pKey
    };
  });

  scoredPatterns.sort((a, b) => b.rawScore - a.rawScore);
  const totalAllPatternsCount = scoredPatterns.length;
  const topPatterns = scoredPatterns.slice(0, 100);

  const allocatedPercentages = allocateExactHundredPercent(topPatterns.map(p => p.rawScore));

  if (hasAnyMatchedPattern && hasAnyUnmatchedPattern && allocatedPercentages.length > 1) {
    const matchedIndices = [];
    const unmatchedIndices = [];
    topPatterns.forEach((p, idx) => {
      if (p.matchedInfo) matchedIndices.push(idx);
      else unmatchedIndices.push(idx);
    });

    if (matchedIndices.length > 0 && unmatchedIndices.length > 0) {
      const minMatchedPct = Math.min(...matchedIndices.map(i => allocatedPercentages[i]));
      const maxUnmatchedPct = Math.max(...unmatchedIndices.map(i => allocatedPercentages[i]));

      if (minMatchedPct <= maxUnmatchedPct) {
        const neededShift = maxUnmatchedPct - minMatchedPct + 1;
        const totalUnmatchedPct = unmatchedIndices.reduce((s, i) => s + allocatedPercentages[i], 0);
        if (totalUnmatchedPct > neededShift) {
          let deficit = neededShift;
          for (const uIdx of [...unmatchedIndices].sort((a, b) => allocatedPercentages[b] - allocatedPercentages[a])) {
            const reducible = Math.max(0, allocatedPercentages[uIdx] - 1);
            const take = Math.min(reducible, deficit);
            allocatedPercentages[uIdx] -= take;
            deficit -= take;
            if (deficit === 0) break;
          }
          const actualTaken = neededShift - deficit;
          if (actualTaken > 0) {
            const targetMIdx = matchedIndices[0];
            allocatedPercentages[targetMIdx] += actualTaken;
          }
        }
      }
    }
  }

  const rankedPatterns = topPatterns.map((p, idx) => ({
    pattern: p.pattern,
    probability: allocatedPercentages[idx] ?? 0,
    matchedInfo: p.matchedInfo || null,
    patternKey: p.patternKey
  }));

  const fixedPositionIndices = new Set();
  stage.fixed.forEach((_, pIdx) => {
    if (rankedPatterns.length === 0) {
      fixedPositionIndices.add(pIdx);
      return;
    }
    const firstVal = rankedPatterns[0].pattern[pIdx] || "-";
    const allSame = rankedPatterns.every(item => (item.pattern[pIdx] || "-") === firstVal);
    if (allSame && firstVal !== "-") {
      fixedPositionIndices.add(pIdx);
    }
  });

  return {
    inputNames,
    minNewPosCount,
    totalAllPatternsCount,
    rankedPatterns,
    matchedPastPatterns,
    initialAttendingExpMap,
    preparedExpRows,
    fixedPositionIndices
  };
}

function buildForecastPredictionTableHtml(stage, forecastResult, options = {}) {
  const {
    minNewPosCount,
    totalAllPatternsCount,
    rankedPatterns,
    matchedPastPatterns,
    initialAttendingExpMap
  } = forecastResult;

  const selectedIndex = Number.isInteger(options.selectedIndex) ? options.selectedIndex : 0;
  const clickable = Boolean(options.clickable);
  const onSelectFnName = options.onSelectFnName || '';
  const hideProbabilities = Boolean(options.hideProbabilities);
  const hasExplicitSelection = Boolean(options.hasExplicitSelection);

  const countSummaryText = totalAllPatternsCount > 100
    ? `最小新ポジ数:${minNewPosCount} ／ 該当パターン数:${totalAllPatternsCount}通り(上位100通り表示)`
    : `最小新ポジ数:${minNewPosCount} ／ 該当パターン数:${totalAllPatternsCount}通り`;

  let html = `<div class="text-xs text-slate-500">${countSummaryText}</div>`;
  html += `<div class="overflow-x-auto rounded-lg border border-slate-200 shadow-inner"><table class="w-full text-left text-xs border-collapse min-w-max"><thead><tr class="bg-slate-50 border-b border-slate-200"><th class="p-2.5 min-w-[100px] text-center border-r border-slate-200 whitespace-nowrap sticky-col-1 bg-slate-50 font-bold text-slate-600 text-xs">ポジション</th>`;

  rankedPatterns.forEach((item, colIdx) => {
    const clickAttrs = clickable && onSelectFnName
      ? ` onclick="${onSelectFnName}(${colIdx})" style="cursor:pointer;"`
      : '';
    if (hideProbabilities) {
      const isSelected = hasExplicitSelection && selectedIndex === colIdx;
      const cellText = isSelected ? '選択済' : '';
      const cellColor = isSelected ? 'text-pink-600 bg-pink-50/70' : 'text-slate-600';
      html += `<th class="p-2.5 min-w-[100px] text-center border-r border-slate-200 whitespace-nowrap ${cellColor}"${clickAttrs}><span class="font-bold text-xs">${cellText}</span></th>`;
    } else {
      const pctColor = item.matchedInfo ? 'text-emerald-600' : 'text-pink-600';
      html += `<th class="p-2.5 min-w-[100px] text-center border-r border-slate-200 whitespace-nowrap"${clickAttrs}><span class="font-bold ${pctColor} text-xs">${item.probability}%</span></th>`;
    }
  });

  html += `</tr></thead><tbody class="divide-y divide-slate-100">`;
  stage.fixed.forEach((fixedMember, pIdx) => {
    const isLockedPos = Boolean(forecastLockedPositions[pIdx]);
    html += `<tr class="border-b border-slate-100 hover:bg-slate-50 transition"><td class="p-2.5 min-w-[100px] text-center border-r border-slate-100 whitespace-nowrap font-bold text-slate-700 sticky-col-1 bg-white text-xs">${escapeHtml(fixedMember)}${isLockedPos ? ' <i class="fa-solid fa-thumbtack text-pink-500 text-[10px]"></i>' : ''}</td>`;
    rankedPatterns.forEach(({ pattern }, colIdx) => {
      const assignedMember = pattern[pIdx] || "-";
      const isExp = (initialAttendingExpMap[pIdx] || []).includes(assignedMember);
      const cellClass = assignedMember === "-" ? "text-slate-400 text-xs" : (isExp ? "text-slate-800 font-medium text-xs" : "text-amber-600 font-bold bg-amber-50/50 text-xs");
      const clickAttrs = clickable && onSelectFnName
        ? ` onclick="${onSelectFnName}(${colIdx})" style="cursor:pointer;"`
        : '';
      html += `<td class="p-2.5 min-w-[100px] text-center border-r border-slate-100 whitespace-nowrap ${cellClass}"${clickAttrs}><span class="text-xs">${escapeHtml(assignedMember)}</span></td>`;
    });
    html += `</tr>`;
  });
  html += `</tbody></table></div>`;

  if (!hideProbabilities && matchedPastPatterns.length > 0) {
    const summaryText = buildMatchSummaryText(matchedPastPatterns, selectedIndex);
    html += `<div class="bg-emerald-50/70 border border-emerald-200 rounded-lg px-3 py-2 text-xs font-bold text-emerald-800"><span>${escapeHtml(summaryText)}</span></div>`;
  }

  return html;
}

function runForecast() {
  const stage = GLOBAL_STAGE_DATABASE[currentStageKey] || STAGE_DATABASE[currentStageKey];
  if (!stage) { alert("先に公演を選択してください。"); return; }

  const rawNames = getForecastInputNames();
  const forecastResult = computeExperiencePositionForecast(stage, rawNames, {
    lockedPositions: forecastLockedPositions,
    excludedMembers: forecastExcludedMembers
  });

  const { preparedExpRows } = forecastResult;

  const resultArea = document.getElementById('forecastResultArea');
  const expListArea = document.getElementById('forecastExpListArea');
  const positionsList = document.getElementById('forecastPositionsList');

  resultArea.classList.remove('hidden');
  positionsList.innerHTML = '';
  if (expListArea) expListArea.innerHTML = '';

  if (expListArea) {
    let maxSubsequentCols = 0;
    preparedExpRows.forEach(r => {
      if (r.subsequentMembers.length > maxSubsequentCols) {
        maxSubsequentCols = r.subsequentMembers.length;
      }
    });
    const effectiveCols = Math.max(1, maxSubsequentCols);

    const expListContainer = document.createElement('div');
    expListContainer.className = "bg-white p-4 rounded-lg border border-slate-200 shadow-sm space-y-3 mb-4";

    if (preparedExpRows.length === 0) {
      expListContainer.innerHTML = `
        <div class="font-bold text-slate-800 text-xs mb-1">【ポジション経験者一覧】</div>
        <p class="text-xs text-slate-400 py-2">該当する経験者行はありません。</p>
      `;
    } else {
      let expTableHtml = `
        <div class="font-bold text-slate-800 text-xs mb-1">【ポジション経験者一覧】</div>
        <div class="overflow-x-auto rounded-lg border border-slate-200 shadow-inner">
          <table class="w-full text-left text-sm border-collapse min-w-max">
            <thead>
              <tr class="bg-slate-50 border-b border-slate-200">
                <th class="p-2.5 min-w-[100px] text-center border-r border-slate-200 whitespace-nowrap text-xs font-bold text-slate-600">初日</th>
      `;

      for (let i = 1; i <= effectiveCols; i++) {
        expTableHtml += `<th class="p-2.5 min-w-[100px] text-center border-r border-slate-200 whitespace-nowrap text-xs font-bold text-slate-600">${i}人目</th>`;
      }

      expTableHtml += `
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
      `;

      preparedExpRows.forEach(({ firstColMember, subsequentMembers }) => {
        const hasExp = subsequentMembers.length > 0;
        expTableHtml += `<tr class="border-b border-slate-100 hover:bg-slate-50 transition">`;

        if (firstColMember) {
          expTableHtml += `<td class="p-2.5 min-w-[100px] text-center border-r border-slate-100 whitespace-nowrap"><span class="member-link text-xs font-bold" onclick="openMemberDetail('${escapeHtml(firstColMember)}')">${escapeHtml(firstColMember)}</span></td>`;
        } else {
          expTableHtml += `<td class="p-2.5 min-w-[100px] text-center border-r border-slate-100 whitespace-nowrap"></td>`;
        }

        if (!hasExp) {
          for (let c = 0; c < effectiveCols; c++) {
            if (c === 0 && firstColMember) {
              expTableHtml += `<td class="p-2.5 min-w-[100px] text-center border-r border-slate-100 whitespace-nowrap bg-slate-50/80"><span class="member-link text-xs font-bold text-slate-600" onclick="openMemberDetail('${escapeHtml(firstColMember)}')">${escapeHtml(firstColMember)}</span></td>`;
            } else {
              expTableHtml += `<td class="p-2.5 min-w-[100px] text-center border-r border-slate-100 whitespace-nowrap"></td>`;
            }
          }
        } else {
          for (let c = 0; c < effectiveCols; c++) {
            const member = subsequentMembers[c];
            if (member) {
              expTableHtml += `<td class="p-2.5 min-w-[100px] text-center border-r border-slate-100 whitespace-nowrap bg-pink-50/50"><span class="member-link text-xs font-bold" onclick="openMemberDetail('${escapeHtml(member)}')">${escapeHtml(member)}</span></td>`;
            } else {
              expTableHtml += `<td class="p-2.5 min-w-[100px] text-center border-r border-slate-100 whitespace-nowrap"></td>`;
            }
          }
        }

        expTableHtml += `</tr>`;
      });

      expTableHtml += `</tbody></table></div>`;
      expListContainer.innerHTML = expTableHtml;
    }
    expListArea.appendChild(expListContainer);
  }

  const container = document.createElement('div');
  container.className = "bg-white p-4 rounded-lg border border-slate-200 shadow-sm space-y-3";
  container.innerHTML = buildForecastPredictionTableHtml(stage, forecastResult, {
    selectedIndex: 0,
    clickable: false
  });
  positionsList.appendChild(container);
}

function clearCoappSelection() {
  selectedCoappMembers.clear();
  renderCoappMemberChips();
  document.getElementById('coappAnalysisArea').classList.add('hidden');
  document.getElementById('coappResultList').innerHTML = `<p class="text-xs text-slate-400 text-center py-4">メンバーを選択して検索してください。</p>`;
}

function renderCoappMemberChips() {
  const group = document.getElementById('coappGroupSelect').value;
  const chipContainer = document.getElementById('coappMemberChips');
  chipContainer.innerHTML = '';
  const members = MASTER_MEMBER_ORDER_BY_GROUP[group] || [];
  members.forEach(m => {
    const isSelected = selectedCoappMembers.has(m);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `px-2.5 py-1 rounded-full text-xs font-bold transition border ${isSelected ? 'bg-pink-600 text-white border-pink-600 shadow-sm' : 'bg-white text-slate-700 border-slate-300 hover:bg-pink-50'}`;
    btn.innerText = m;
    btn.onclick = () => {
      if (selectedCoappMembers.has(m)) selectedCoappMembers.delete(m);
      else selectedCoappMembers.add(m);
      renderCoappMemberChips();
    };
    chipContainer.appendChild(btn);
  });
}

function searchCoappearances() {
  const resultList = document.getElementById('coappResultList');
  const analysisArea = document.getElementById('coappAnalysisArea');
  resultList.innerHTML = '';
  analysisArea.innerHTML = '';
  analysisArea.classList.add('hidden');

  const members = Array.from(selectedCoappMembers);
  if (members.length === 0) {
    resultList.innerHTML = `<p class="text-xs text-slate-400 text-center py-4">メンバーが選択されていません。</p>`;
    return;
  }

  const selectedYear = document.getElementById('coappYearSelect')?.value || 'ALL';
  const targetData = selectedYear === 'ALL'
    ? ALL_SCHEDULE_DATA
    : ALL_SCHEDULE_DATA.filter(item => item.date && item.date.startsWith(`${selectedYear}/`));

  const matchingShows = targetData.filter(item => {
    const itemMembers = new Set([...(item.membersArray || []), ...(item.positionsArray || [])]);
    return members.every(m => itemMembers.has(m));
  });

  matchingShows.sort((a, b) => (b.date + " " + b.time).localeCompare(a.date + " " + a.time));

  if (members.length >= 2) {
    analysisArea.classList.remove('hidden');

    const memberStats = members.map(m => {
      const total = targetData.filter(item => {
        const set = new Set([...(item.membersArray || []), ...(item.positionsArray || [])]);
        return set.has(m);
      }).length;
      const rate = total > 0 ? ((matchingShows.length / total) * 100).toFixed(1) : '0.0';
      return { name: m, total, rate };
    });

    const stageCoappCounts = {};
    matchingShows.forEach(item => {
      const st = item.baseStageName || '不明';
      stageCoappCounts[st] = (stageCoappCounts[st] || 0) + 1;
    });
    const sortedStages = Object.entries(stageCoappCounts).sort((a, b) => b[1] - a[1]);

    let analysisHtml = `
      <div class="bg-pink-50/60 border border-pink-200 rounded-lg p-3 space-y-3 text-xs">
        <div class="flex justify-between items-center border-b border-pink-200 pb-2">
          <span class="font-bold text-slate-800">共演分析</span>
          <span class="bg-pink-600 text-white font-bold px-2.5 py-0.5 rounded-full">共演 : ${matchingShows.length}回</span>
        </div>
        <div class="space-y-2">
    `;

    memberStats.forEach(st => {
      analysisHtml += `
        <div class="bg-white p-2.5 rounded border border-pink-100">
          <div class="font-bold text-slate-800 mb-0.5">${escapeHtml(st.name)}</div>
          <div class="flex justify-between items-center text-slate-600">
            <span>出演 ${st.total}回中 ${matchingShows.length}回共演</span>
            <span class="text-sm font-bold text-pink-600">${st.rate}%</span>
          </div>
        </div>
      `;
    });

    analysisHtml += `</div>`;

    if (sortedStages.length > 0) {
      analysisHtml += `
        <div class="space-y-1.5 pt-1">
          <div class="font-bold text-slate-700">【演目別共演回数】</div>
          <div class="space-y-1.5">
      `;
      sortedStages.forEach(([stKey, cnt]) => {
        analysisHtml += `
          <div class="bg-white px-2.5 py-2 rounded border border-slate-200 flex justify-between items-center">
            <span class="font-medium text-slate-700 pr-2">${escapeHtml(formatStageTitle(stKey))}</span>
            <span class="font-bold text-pink-600 whitespace-nowrap">${cnt}回</span>
          </div>
        `;
      });
      analysisHtml += `</div></div>`;
    }

    analysisHtml += `</div>`;
    analysisArea.innerHTML = analysisHtml;
  }

  if (matchingShows.length === 0) {
    resultList.innerHTML = `<p class="text-xs text-slate-400 text-center py-4">選択されたメンバー全員が共演している公演はありません。</p>`;
    return;
  }

  const totalCount = matchingShows.length;
  matchingShows.forEach((item, index) => {
    const baseTitle = formatStageTitle(item.baseStageName);
    const subTitleStr = (item.subTitle && item.subTitle.trim()) ? `  ${item.subTitle.trim()}` : "";
    const perfNumber = totalCount - index;

    const div = document.createElement('div');
    div.className = "bg-slate-50 border border-slate-200 rounded-lg p-2.5 space-y-1 cursor-pointer hover:border-pink-300 transition";
    div.onclick = () => jumpToSchedule(item.date, item.id);
    div.innerHTML = `
      <div class="flex items-center gap-2 text-xs">
        <span class="font-bold text-pink-600">${perfNumber}回</span>
        <span class="text-slate-500 font-medium">${item.date}</span>
        <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-pink-100 text-pink-700">${escapeHtml(item.theater)}</span>
      </div>
      <div class="text-xs font-bold text-slate-800 whitespace-pre-wrap">${escapeHtml(baseTitle)}${escapeHtml(subTitleStr)}</div>
    `;
    resultList.appendChild(div);
  });
}

function clearForecastMembersOnShowChange() {
  const forecastTextarea = document.getElementById('forecastInputText');
  if (forecastTextarea) {
    forecastTextarea.value = '';
    autoResizeForecastTextarea();
  }
  forecastLockedPositions = {};
  forecastExcludedMembers.clear();
  renderForecastConstraints();
  const forecastResultArea = document.getElementById('forecastResultArea');
  if (forecastResultArea) {
    forecastResultArea.classList.add('hidden');
  }
}

function autoResizeSongTextarea() {
  const textarea = document.getElementById('songInputText');
  if (!textarea) return;
  textarea.style.height = 'auto';
  textarea.style.height = `${textarea.scrollHeight}px`;
}

function getActiveSongPosCount() {
  const stageKey = document.getElementById('songStageSelect')?.value;
  const stageObj = GLOBAL_STAGE_DATABASE[stageKey] || STAGE_DATABASE[stageKey];
  const track = currentActiveSongData;
  return Math.min(16, Math.max(
    track?.posCount || 0,
    stageObj?.fixed?.length || 8
  ));
}

function getInitialPosMemberName(posNum) {
  const stageKey = document.getElementById('songStageSelect')?.value;
  const stageObj = GLOBAL_STAGE_DATABASE[stageKey] || STAGE_DATABASE[stageKey];
  const fixedMember = stageObj?.fixed?.[posNum - 1];
  if (fixedMember && fixedMember !== '-' && fixedMember !== '－') {
    return String(fixedMember).trim();
  }
  const firstDayList = getFirstDayMembersForStage(stageKey);
  if (firstDayList[posNum - 1]) {
    return String(firstDayList[posNum - 1]).trim();
  }
  return "";
}

function applySongPatternToAssignment(patIdx) {
  if (!Array.isArray(songForecastPatternsState) || songForecastPatternsState.length === 0) return;
  const safeIdx = Math.max(0, Math.min(patIdx, songForecastPatternsState.length - 1));
  songForecastSelectedIndex = safeIdx;
  const chosen = songForecastPatternsState[safeIdx];
  const activeCount = getActiveSongPosCount();

  for (let i = 0; i < 16; i++) {
    const fallbackName = getInitialPosMemberName(i + 1);
    const m = chosen?.pattern?.[i];
    if (m && m !== '-') {
      currentSongPosAssignment[i] = m;
    } else if (i < activeCount) {
      currentSongPosAssignment[i] = fallbackName;
    }
  }
}

function applySongForecastPatternIndex(patIdx) {
  if (!Array.isArray(songForecastPatternsState) || songForecastPatternsState.length === 0) return;
  songForecastHasExplicitSelection = true;
  applySongPatternToAssignment(patIdx);
  const activeCount = getActiveSongPosCount();
  renderSongForecastCandidateTable();
  renderSongHighlightChips(activeCount);
  if (songPartsShouldDisplay) {
    renderSongParts();
  }
}

function showSongPartsAndFormation() {
  const activeCount = getActiveSongPosCount();
  if (!isSongDatePresetSelected && Array.isArray(songForecastPatternsState) && songForecastPatternsState.length > 0) {
    const targetIdx = songForecastHasExplicitSelection ? songForecastSelectedIndex : 0;
    songForecastHasExplicitSelection = true;
    applySongPatternToAssignment(targetIdx);
    renderSongForecastCandidateTable();
  }
  songPartsShouldDisplay = true;
  renderSongHighlightChips(activeCount);
  renderSongParts();
}

function renderSongForecastCandidateTable() {
  const area = document.getElementById('songForecastCandidateTableArea');
  if (!area) return;

  const presetId = document.getElementById('songSchedulePresetSelect')?.value || 'DEFAULT';
  if (isSongDatePresetSelected || presetId === 'DEFAULT') {
    area.classList.add('hidden');
    area.innerHTML = '';
    return;
  }

  const stageKey = document.getElementById('songStageSelect')?.value;
  const stageObj = GLOBAL_STAGE_DATABASE[stageKey] || STAGE_DATABASE[stageKey];
  const rawText = document.getElementById('songInputText')?.value || "";
  const parsedNames = parseMemberNamesFromText(rawText);

  if (
    !stageObj ||
    !stageObj.fixed ||
    stageObj.fixed.length === 0 ||
    parsedNames.length === 0 ||
    !songForecastMetaState ||
    songForecastPatternsState.length <= 1 ||
    songForecastFixedPosSet.size >= stageObj.fixed.length
  ) {
    area.classList.add('hidden');
    area.innerHTML = '';
    return;
  }

  area.classList.remove('hidden');

  const tableHtml = buildForecastPredictionTableHtml(
    stageObj,
    {
      ...songForecastMetaState,
      rankedPatterns: songForecastPatternsState
    },
    {
      selectedIndex: songForecastSelectedIndex,
      hasExplicitSelection: songForecastHasExplicitSelection,
      hideProbabilities: true,
      clickable: true,
      onSelectFnName: 'applySongForecastPatternIndex'
    }
  );

  area.innerHTML = `
    <div class="bg-white p-3 rounded-lg border border-slate-200 shadow-sm space-y-2">
      <div class="font-bold text-slate-800 text-xs">【ポジション候補表】</div>
      ${tableHtml}
    </div>
  `;
}

function assignSongMembersWithForecast(memberNames, options = {}) {
  const displayOrder = Array.isArray(options.displayOrder) ? options.displayOrder : null;
  const directPositions = Array.isArray(options.directPositions) ? options.directPositions : null;
  const parsedNames = Array.from(new Set(
    (memberNames || []).map(s => String(s || '').trim()).filter(s => s.length > 0 && s !== "-" && s !== "－")
  ));
  const activeCount = getActiveSongPosCount();
  const stageKey = document.getElementById('songStageSelect')?.value;
  const stageObj = GLOBAL_STAGE_DATABASE[stageKey] || STAGE_DATABASE[stageKey];

  songHighlightOrderList = displayOrder && displayOrder.length > 0
    ? Array.from(new Set(displayOrder.map(s => String(s || '').trim()).filter(s => s.length > 0 && s !== "-" && s !== "－")))
    : [...parsedNames];

  songForecastPatternsState = [];
  songForecastSelectedIndex = 0;
  songForecastHasExplicitSelection = false;
  songForecastFixedPosSet = new Set();
  songForecastMetaState = null;

  if (isSongDatePresetSelected && directPositions && directPositions.length > 0) {
    for (let i = 0; i < 16; i++) {
      const fallbackName = getInitialPosMemberName(i + 1);
      const rawPosMember = directPositions[i];
      const cleanPosMember = (rawPosMember && rawPosMember !== '-' && rawPosMember !== '－')
        ? String(rawPosMember).trim()
        : "";
      currentSongPosAssignment[i] = cleanPosMember || fallbackName;
    }
  } else {
    let assignedByExp = null;
    if (stageObj && stageObj.fixed && stageObj.fixed.length > 0 && parsedNames.length > 0) {
      const forecast = computeExperiencePositionForecast(stageObj, parsedNames);
      songForecastPatternsState = forecast?.rankedPatterns || [];
      songForecastFixedPosSet = forecast?.fixedPositionIndices || new Set();
      songForecastMetaState = {
        minNewPosCount: forecast?.minNewPosCount ?? 0,
        totalAllPatternsCount: forecast?.totalAllPatternsCount ?? 0,
        matchedPastPatterns: forecast?.matchedPastPatterns || [],
        initialAttendingExpMap: forecast?.initialAttendingExpMap || {}
      };
      const topPattern = songForecastPatternsState[0]?.pattern;
      if (topPattern) {
        assignedByExp = Array.from({ length: 16 }, (_, i) => {
          const m = topPattern[i];
          if (m && m !== '-') return m;
          return getInitialPosMemberName(i + 1);
        });
      }
    }

    for (let i = 0; i < 16; i++) {
      const fallbackName = getInitialPosMemberName(i + 1);
      if (assignedByExp && stageObj && i < stageObj.fixed.length) {
        currentSongPosAssignment[i] = assignedByExp[i];
      } else if (i < parsedNames.length) {
        currentSongPosAssignment[i] = parsedNames[i];
      } else if (i < activeCount) {
        currentSongPosAssignment[i] = fallbackName;
      } else {
        currentSongPosAssignment[i] = fallbackName;
      }
    }
  }

  renderSongForecastCandidateTable();
  renderSongHighlightChips(activeCount);
  if (songPartsShouldDisplay) {
    renderSongParts();
  } else {
    document.getElementById('songPartsResult')?.classList.add('hidden');
  }
}

function onSongInputTextChange() {
  isSongDatePresetSelected = false;
  autoResizeSongTextarea();
  const rawText = document.getElementById('songInputText')?.value || "";
  const parsedNames = parseMemberNamesFromText(rawText);
  assignSongMembersWithForecast(parsedNames, { displayOrder: parsedNames });
}

function clearSongInput() {
  isSongDatePresetSelected = false;
  const textarea = document.getElementById('songInputText');
  if (textarea) {
    textarea.value = '';
    autoResizeSongTextarea();
  }
  songHighlightOrderList = [];
  highlightedSongPosSet.clear();
  songForecastPatternsState = [];
  songForecastSelectedIndex = 0;
  songForecastHasExplicitSelection = false;
  songForecastFixedPosSet = new Set();
  songForecastMetaState = null;
  songPartsShouldDisplay = false;
  const activeCount = getActiveSongPosCount();
  for (let i = 0; i < 16; i++) {
    currentSongPosAssignment[i] = getInitialPosMemberName(i + 1);
  }
  renderSongForecastCandidateTable();
  renderSongHighlightChips(activeCount);
  document.getElementById('songPartsResult')?.classList.add('hidden');
}

async function loadSongPartsIndex() {
  if (Object.keys(SONG_PARTS_INDEX).length > 0) return SONG_PARTS_INDEX;
  try {
    const res = await fetch("songparts_index.json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    SONG_PARTS_INDEX = await res.json();
  } catch (err) {
    console.warn("songparts_index.json の読み込みに失敗しました:", err);
    SONG_PARTS_INDEX = {};
  }
  return SONG_PARTS_INDEX;
}

function hasAnyPositionDataForStage(stageKey) {
  const stageObj = GLOBAL_STAGE_DATABASE[stageKey] || STAGE_DATABASE[stageKey];
  if (!stageObj || !Array.isArray(stageObj.schedules)) return false;
  return stageObj.schedules.some(s => s && s.hasValidPositions);
}

async function renderSongStageDropdown() {
  await loadSongPartsIndex();
  const stageSelect = document.getElementById('songStageSelect');
  if (!stageSelect) return;
  stageSelect.innerHTML = '';

  const allStageKeys = new Set([
    ...Object.keys(GLOBAL_STAGE_DATABASE),
    ...Object.keys(SONG_PARTS_INDEX)
  ]);

  const validStageKeys = Array.from(allStageKeys).filter(stageKey => hasAnyPositionDataForStage(stageKey));

  validStageKeys.forEach(stageKey => {
    const stageObj = GLOBAL_STAGE_DATABASE[stageKey];
    const displayName = stageObj ? stageObj.name : formatStageTitle(stageKey);
    stageSelect.appendChild(new Option(displayName, stageKey));
  });

  if (currentStageKey && validStageKeys.includes(currentStageKey)) {
    stageSelect.value = currentStageKey;
  }
  await onSongStageChange();
}

async function onSongStageChange() {
  clearForecastMembersOnShowChange();
  const stageKey = document.getElementById('songStageSelect').value;
  const trackSelect = document.getElementById('songTrackSelect');
  const presetSelect = document.getElementById('songSchedulePresetSelect');
  trackSelect.innerHTML = '';

  const trackList = SONG_PARTS_INDEX[stageKey] || SONG_PARTS_INDEX[canonicalizeSpecialStageName(stageKey)] || [];
  if (trackList.length > 0) {
    trackList.forEach(item => {
      trackSelect.appendChild(new Option(item.title, item.file));
    });
  } else {
    trackSelect.appendChild(new Option("(歌割りデータ未登録)", ""));
  }

  presetSelect.innerHTML = '<option value="DEFAULT">初日メンバー</option>';
  const stageObj = GLOBAL_STAGE_DATABASE[stageKey] || STAGE_DATABASE[stageKey];
  if (stageObj && Array.isArray(stageObj.schedules)) {
    stageObj.schedules
      .filter(s => s.hasValidPositions && s.positionsArray && s.positionsArray.length > 0)
      .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`))
      .forEach(show => {
        const subTrim = (show.subTitle || "").trim();
        const basePart = `${show.date} ${show.time || ""}`.trim();
        const label = subTrim ? `${basePart}\u00A0\u00A0${subTrim}` : basePart;
        presetSelect.appendChild(new Option(label, show.id));
      });
  }

  highlightedSongPosSet.clear();
  await onSongTrackChange();
}

async function onSongTrackChange() {
  const fileName = document.getElementById('songTrackSelect').value;
  if (!fileName) {
    currentActiveSongData = null;
    applySongSchedulePreset(false);
    return;
  }

  if (SONG_DETAIL_CACHE[fileName]) {
    currentActiveSongData = SONG_DETAIL_CACHE[fileName];
  } else {
    try {
      const res = await fetch(fileName);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      SONG_DETAIL_CACHE[fileName] = json;
      currentActiveSongData = json;
    } catch (err) {
      console.error(`歌割りJSON(${fileName})の読み込みエラー:`, err);
      currentActiveSongData = null;
    }
  }

  applySongSchedulePreset(false);
}

function applySongSchedulePreset(shouldClearForecast = true) {
  if (shouldClearForecast) {
    clearForecastMembersOnShowChange();
  }
  const stageKey = document.getElementById('songStageSelect').value;
  const presetId = document.getElementById('songSchedulePresetSelect').value;
  const stageObj = GLOBAL_STAGE_DATABASE[stageKey] || STAGE_DATABASE[stageKey];

  isSongDatePresetSelected = presetId !== 'DEFAULT';
  songPartsShouldDisplay = false;

  let rawMembersList = [];
  let forecastInputList = [];

  if (isSongDatePresetSelected && stageObj && stageObj.schedules) {
    const found = stageObj.schedules.find(s => s.id === presetId);
    if (found) {
      if (Array.isArray(found.membersArray) && found.membersArray.length > 0) {
        rawMembersList = [...found.membersArray];
      }
      if (Array.isArray(found.positionsArray) && found.positionsArray.length > 0) {
        forecastInputList = [...found.positionsArray];
      }
    }
  }

  if (rawMembersList.length === 0) {
    rawMembersList = getFirstDayMembersForStage(stageKey);
  }
  if (forecastInputList.length === 0) {
    forecastInputList = [...rawMembersList];
  }

  const cleanedMembers = rawMembersList
    .map(m => String(m || '').trim())
    .filter(m => m && m !== '-' && m !== '－');

  const cleanedForecastNames = forecastInputList
    .map(m => String(m || '').trim())
    .filter(m => m && m !== '-' && m !== '－');

  const textarea = document.getElementById('songInputText');
  if (textarea) {
    textarea.value = cleanedMembers.join('・');
    autoResizeSongTextarea();
  }

  assignSongMembersWithForecast(cleanedForecastNames, {
    displayOrder: cleanedMembers,
    directPositions: isSongDatePresetSelected ? forecastInputList : null
  });

  if (!isSongDatePresetSelected) {
    const candidateArea = document.getElementById('songForecastCandidateTableArea');
    if (candidateArea) {
      candidateArea.classList.add('hidden');
      candidateArea.innerHTML = '';
    }
  }
}

function getPosNumbersForMemberName(memberName, activeCount) {
  const posNums = [];
  for (let i = 0; i < activeCount; i++) {
    const posNum = i + 1;
    const assignedName = currentSongPosAssignment[i] || getInitialPosMemberName(posNum);
    if (assignedName === memberName) {
      posNums.push(posNum);
    }
  }
  return posNums;
}

function renderSongHighlightChips(forcedCount) {
  const activeCount = forcedCount || getActiveSongPosCount();
  const hasHighlight = highlightedSongPosSet.size > 0;

  const chipContainer = document.getElementById('songHighlightChips');
  chipContainer.innerHTML = '';

  let orderedNames = [];
  if (songHighlightOrderList.length > 0) {
    orderedNames = [...songHighlightOrderList];
  } else {
    for (let i = 0; i < activeCount; i++) {
      const name = currentSongPosAssignment[i] || getInitialPosMemberName(i + 1);
      if (name && !orderedNames.includes(name)) {
        orderedNames.push(name);
      }
    }
  }

  orderedNames.forEach(name => {
    const matchedPosNums = getPosNumbersForMemberName(name, activeCount);
    const isHighlighted = matchedPosNums.length > 0 && matchedPosNums.every(p => highlightedSongPosSet.has(p));

    const dimClass = (hasHighlight && !isHighlighted) ? 'opacity-35' : '';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `px-2.5 py-1 rounded-full text-xs font-bold transition border ${dimClass} ${
      isHighlighted
        ? 'text-slate-900 border-amber-400 shadow-sm ring-2 ring-amber-200'
        : 'bg-white text-slate-700 border-slate-300 hover:bg-pink-50'
    }`;
    if (isHighlighted) {
      btn.style.backgroundColor = HIGHLIGHT_YELLOW_BG;
    }
    btn.innerHTML = `${escapeHtml(name)}`;
    btn.onclick = () => {
      if (matchedPosNums.length === 0) return;
      if (isHighlighted) {
        matchedPosNums.forEach(p => highlightedSongPosSet.delete(p));
      } else {
        matchedPosNums.forEach(p => highlightedSongPosSet.add(p));
      }
      renderSongHighlightChips(activeCount);
      if (songPartsShouldDisplay) {
        renderSongParts();
      }
    };
    chipContainer.appendChild(btn);
  });
}

function clearSongHighlight() {
  highlightedSongPosSet.clear();
  renderSongHighlightChips();
  if (songPartsShouldDisplay) {
    renderSongParts();
  }
}

function buildFormationDiagramHtml(formation) {
  if (!Array.isArray(formation) || formation.length === 0) return '';
  const hasHighlight = highlightedSongPosSet.size > 0;

  const xs = formation.map(p => Number(p.x) || 0);
  const ys = formation.map(p => Number(p.y) || 0);
  const minX = Math.min(-7.5, ...xs) - 0.5;
  const maxX = Math.max(7.5, ...xs) + 0.5;
  const spanX = Math.max(1, maxX - minX);
  const minY = Math.min(1, ...ys);
  const maxY = Math.max(1, ...ys);
  const rowCount = maxY - minY + 1;
  const boxHeight = Math.max(82, rowCount * 44 + 28);
  const minDiagramWidth = Math.max(320, Math.round(((maxX - minX) / 0.5 + 1) * 20));

  let dotsHtml = '';
  formation.forEach(pt => {
    const isHighlighted = highlightedSongPosSet.has(pt.pos);
    const xVal = Number(pt.x) || 0;
    const yVal = Number(pt.y) || 1;

    const leftPct = 4 + ((xVal - minX) / spanX) * 92;
    const bottomPct = rowCount === 1
      ? 52
      : 24 + ((yVal - minY) / (maxY - minY)) * 52;

    const circleStyle = isHighlighted
      ? `background-color: ${HIGHLIGHT_YELLOW_BG}; border-color: #d97706;`
      : `background-color: #db2777; border-color: #ffffff;`;

    const ringClass = isHighlighted
      ? 'ring-2 ring-amber-300 shadow-sm z-20'
      : (hasHighlight ? 'opacity-35 z-10' : 'shadow-sm z-10');

    const numColorClass = isHighlighted
      ? 'text-amber-900 font-extrabold'
      : 'text-slate-700 font-bold';

    dotsHtml += `
      <div style="left: ${leftPct.toFixed(2)}%; bottom: ${bottomPct.toFixed(2)}%; transform: translate(-50%, 50%);"
           class="absolute flex flex-col items-center pointer-events-none transition-all ${ringClass}">
        <div style="${circleStyle}" class="w-3.5 h-3.5 rounded-full border"></div>
        <span class="text-[9px] leading-none mt-1 ${numColorClass}">${pt.pos}</span>
      </div>
    `;
  });

  return `
    <div class="mt-2.5 pt-2 border-t border-slate-200/80">
      <div class="flex justify-between items-center text-[10px] text-slate-400 font-bold mb-1">
        <span><i class="fa-solid fa-people-arrows text-pink-400 mr-1"></i>フォーメーション</span>
        <span>▲ ステージ奥</span>
      </div>
      <div class="w-full overflow-x-auto bg-slate-100/80 rounded-lg border border-slate-200">
        <div style="height: ${boxHeight}px; min-width: ${minDiagramWidth}px;" class="relative w-full overflow-hidden">
          <div class="absolute inset-y-0 left-1/2 border-l border-dashed border-slate-300 pointer-events-none"></div>
          ${dotsHtml}
        </div>
      </div>
      <div class="text-center text-[10px] font-bold text-pink-600 tracking-widest mt-1">
        ▼ 客席側(FRONT)
      </div>
    </div>
  `;
}

function renderSongParts() {
  const resultArea = document.getElementById('songPartsResult');
  const track = currentActiveSongData;

  resultArea.classList.remove('hidden');

  if (!track || !Array.isArray(track.sections)) {
    resultArea.innerHTML = `<p class="text-xs text-slate-400 text-center py-6">歌割りデータが見つからないか、未登録です。</p>`;
    return;
  }

  let html = '';

  if (Array.isArray(track.memo) && track.memo.length > 0) {
    html += `
      <div class="bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-[11px] text-slate-600 space-y-0.5">
        <div class="font-bold text-slate-700 mb-1"><i class="fa-regular fa-note-sticky text-pink-500 mr-1"></i>メモ</div>
        ${track.memo.map(line => `<div>・${escapeHtml(line)}</div>`).join('')}
      </div>
    `;
  }

  track.sections.forEach(sec => {
    const singers = Array.isArray(sec.singers) ? sec.singers : [];
    const hasHighlight = highlightedSongPosSet.size > 0;
    const isSectionHighlighted = singers.some(posNum => highlightedSongPosSet.has(posNum));

    let singersHtml = '';
    if (singers.length === 0) {
      singersHtml = `<span class="text-[11px] font-bold text-slate-400">(間奏・ダンスパート)</span>`;
    } else {
      singersHtml = singers.map(posNum => {
        const initialMemberName = getInitialPosMemberName(posNum);
        const name = currentSongPosAssignment[posNum - 1] || initialMemberName;
        const isHit = highlightedSongPosSet.has(posNum);
        const itemDimClass = (hasHighlight && !isHit) ? 'opacity-35' : '';
        const chipClass = isHit
          ? 'text-slate-900 border-amber-400 shadow-sm'
          : 'bg-pink-50 text-pink-700 border-pink-200';
        const chipStyle = isHit ? `style="background-color: ${HIGHLIGHT_YELLOW_BG};"` : '';
        return `
          <div class="inline-flex flex-col items-center leading-tight transition ${itemDimClass}">
            <span ${chipStyle} class="px-2 py-1 rounded border text-xs font-bold text-center ${chipClass}">
              ${escapeHtml(name)}
            </span>
            ${initialMemberName ? `
              <span class="text-[9px] text-slate-500 font-medium mt-0.5 text-center">
                ${escapeHtml(initialMemberName)}
              </span>
            ` : ''}
          </div>
        `;
      }).join('');
    }

    const cardClass = hasHighlight
      ? (isSectionHighlighted
          ? 'border-amber-400 ring-1 ring-amber-300 shadow-sm'
          : 'bg-white border-slate-200 opacity-45')
      : 'bg-white border-slate-200 shadow-sm';

    const cardStyle = (hasHighlight && isSectionHighlighted)
      ? `style="background-color: ${HIGHLIGHT_YELLOW_BG};"`
      : '';

    const lyricsBorderClass = (hasHighlight && !isSectionHighlighted)
      ? 'border-slate-200 opacity-50'
      : (isSectionHighlighted ? 'border-amber-400' : 'border-pink-300');

    html += `
      <div ${cardStyle} class="rounded-xl border p-3.5 transition ${cardClass}">
        <div class="flex items-center justify-between gap-2 mb-2">
          <span class="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-800 text-white">${escapeHtml(sec.partTitle || '')}</span>
          ${isSectionHighlighted ? `<span style="background-color: ${HIGHLIGHT_YELLOW_BG};" class="text-[10px] font-bold text-amber-800 border border-amber-300 px-2 py-0.5 rounded-full">歌唱パート</span>` : ''}
        </div>

        <div class="flex flex-wrap gap-2 mb-2 items-start">
          ${singersHtml}
        </div>

        ${sec.lyrics ? `
          <div class="text-xs leading-relaxed text-slate-800 whitespace-pre-line font-medium pl-2 border-l-2 transition ${lyricsBorderClass}">
            ${escapeHtml(sec.lyrics)}
          </div>
        ` : ''}

        ${buildFormationDiagramHtml(sec.formation)}
      </div>
    `;
  });

  resultArea.innerHTML = html;
}
