/* === [PROTECTED: メンバー詳細] === */
function openMemberDetail(memberName, skipHash = false) {
  selectedMemberName = memberName;
  currentStageKey = null;
  document.getElementById('mainTabsContainer').classList.add('hidden');
  document.getElementById('memberDetailContainer').classList.remove('hidden');
  document.getElementById('navNormal').classList.add('hidden');
  document.getElementById('navStageDetail').classList.add('hidden');
  document.getElementById('navMemberSearching').classList.remove('hidden');
  document.getElementById('navMemberSearching').classList.add('flex');

  document.getElementById('detailMemberName').innerText = memberName;
  currentSelectedMemberYear = 'ALL';
  showAllAppearanceRanking = false;
  showAllCoappearanceRanking = false;

  renderMemberDetail();
  switchMemberSubTab(currentMemberSubTab || 'stats');
  if (!skipHash) updateUrlHash();
}

function switchMemberSubTab(subTab) {
  currentMemberSubTab = subTab === 'search' ? 'search' : 'stats';
  const statsBtn = document.getElementById('memberNavTab-stats');
  const searchBtn = document.getElementById('memberNavTab-search');
  const statsView = document.getElementById('memberSubView-stats');
  const searchView = document.getElementById('memberSubView-search');

  const activeCls = "flex-1 py-3 text-center text-xs font-semibold text-pink-600 transition";
  const inactiveCls = "flex-1 py-3 text-center text-xs font-semibold text-slate-400 transition";

  if (statsBtn) statsBtn.className = currentMemberSubTab === 'stats' ? activeCls : inactiveCls;
  if (searchBtn) searchBtn.className = currentMemberSubTab === 'search' ? activeCls : inactiveCls;
  if (statsView) statsView.classList.toggle('hidden', currentMemberSubTab !== 'stats');
  if (searchView) searchView.classList.toggle('hidden', currentMemberSubTab !== 'search');

  if (currentMemberSubTab === 'search') {
    renderMemberSearchTab();
  }
}

function parseDateToDayNumber(dateStr) {
  if (!dateStr) return NaN;
  const parts = String(dateStr).replace(/-/g, '/').split('/');
  if (parts.length < 3) return NaN;
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10) - 1;
  const d = parseInt(parts[2], 10);
  return Math.floor(Date.UTC(y, m, d) / 86400000);
}

function formatShortYYMMDD(dateStr) {
  if (!dateStr) return "";
  const parts = String(dateStr).replace(/-/g, '/').split('/');
  if (parts.length < 3) return dateStr;
  return `${String(parts[0]).slice(-2)}/${parts[1].padStart(2, '0')}/${parts[2].padStart(2, '0')}`;
}

function renderMemberSearchTab() {
  if (!selectedMemberName) return;
  const memberName = selectedMemberName;
  const memberPerfs = ALL_SCHEDULE_DATA.filter(item => {
    return (item.membersArray && item.membersArray.includes(memberName)) || (item.positionsArray && item.positionsArray.includes(memberName));
  });
  memberPerfs.sort((a, b) => `${a.date || ''} ${a.time || ''}`.localeCompare(`${b.date || ''} ${b.time || ''}`));

  const streakBox = document.getElementById('memberStreakRecordBox');
  if (streakBox) {
    if (memberPerfs.length === 0) {
      streakBox.innerHTML = `<span class="text-slate-400">-</span>`;
    } else {
      const memberGroup = getMemberGroup(memberName);
      const groupTheaterDays = new Set();
      ALL_SCHEDULE_DATA.forEach(item => {
        const g = normalizeGroupName(item.theater) || item.sourceGroup;
        if (g === memberGroup && item.date) {
          const dayNum = parseDateToDayNumber(item.date);
          if (!Number.isNaN(dayNum)) groupTheaterDays.add(dayNum);
        }
      });

      const lastPerf = memberPerfs[memberPerfs.length - 1];
      const lastDayNum = parseDateToDayNumber(lastPerf.date);
      const todayDayNum = parseDateToDayNumber(todayString);

      let hasLaterTheaterShow = false;
      for (const d of groupTheaterDays) {
        if (d > lastDayNum && d <= todayDayNum) {
          hasLaterTheaterShow = true;
          break;
        }
      }

      if (hasLaterTheaterShow) {
        streakBox.innerHTML = `<span class="text-slate-400">-</span>`;
      } else {
        let streakShowsCount = 1;
        let startPerf = lastPerf;
        let currentDayNum = lastDayNum;

        for (let i = memberPerfs.length - 2; i >= 0; i--) {
          const prevPerf = memberPerfs[i];
          const prevDayNum = parseDateToDayNumber(prevPerf.date);
          if (Number.isNaN(prevDayNum) || Number.isNaN(currentDayNum)) break;

          if (prevDayNum === currentDayNum) {
            streakShowsCount += 1;
            startPerf = prevPerf;
            continue;
          }

          if (prevDayNum === currentDayNum - 1) {
            streakShowsCount += 1;
            startPerf = prevPerf;
            currentDayNum = prevDayNum;
          } else {
            break;
          }
        }

        const startDayNum = parseDateToDayNumber(startPerf.date);
        const consecutiveDays = (!Number.isNaN(startDayNum) && !Number.isNaN(lastDayNum))
          ? (lastDayNum - startDayNum + 1)
          : 1;
        const startShort = formatShortYYMMDD(startPerf.date);
        streakBox.innerHTML = `${consecutiveDays}日連続 ${streakShowsCount}公演 <span class="text-pink-600 ml-1">( ${escapeHtml(startShort)} - )</span>`;
      }
    }
  }

  const trendYearSel = document.getElementById('memberMonthlyTrendYearSelect');
  if (trendYearSel) {
    const prevYear = trendYearSel.value || 'ALL';
    const years = Array.from(new Set(memberPerfs.map(p => (p.date || '').split('/')[0]).filter(Boolean))).sort((a, b) => b.localeCompare(a));
    trendYearSel.innerHTML = '<option value="ALL">全期間</option>';
    years.forEach(y => trendYearSel.appendChild(new Option(`${y}年`, y)));
    trendYearSel.value = (prevYear === 'ALL' || years.includes(prevYear)) ? prevYear : 'ALL';
  }
  renderMemberMonthlyTrend();
}

function renderMemberMonthlyTrend() {
  if (!selectedMemberName) return;
  const memberName = selectedMemberName;
  const selectedYear = document.getElementById('memberMonthlyTrendYearSelect')?.value || 'ALL';
  const headingEl = document.getElementById('memberTrendHeading');
  const chartBox = document.getElementById('memberMonthlyTrendChart');
  const listBox = document.getElementById('memberMonthlyTrendList');
  if (!chartBox || !listBox) return;

  const perfs = ALL_SCHEDULE_DATA.filter(item => {
    const hit = (item.membersArray && item.membersArray.includes(memberName)) || (item.positionsArray && item.positionsArray.includes(memberName));
    return hit && item.date;
  });

  if (selectedYear === 'ALL') {
    if (headingEl) {
      headingEl.innerHTML = `<i class="fa-solid fa-chart-column text-pink-500"></i> 年別出演推移`;
    }

    const yearMap = new Map();
    perfs.forEach(item => {
      const y = item.date.split('/')[0];
      if (y) yearMap.set(y, (yearMap.get(y) || 0) + 1);
    });
    const sortedYears = Array.from(yearMap.entries()).sort((a, b) => a[0].localeCompare(b[0]));

    if (sortedYears.length === 0) {
      chartBox.innerHTML = `<p class="text-xs text-slate-400 text-center py-6">該当する年別出演データがありません。</p>`;
      listBox.innerHTML = '';
      return;
    }

    const maxCount = Math.max(...sortedYears.map(([, c]) => c), 1);
    const barWidth = 24;
    const gap = 8;
    const leftPad = 26;
    const rightPad = 10;
    const topPad = 18;
    const bottomPad = 32;
    const plotHeight = 110;
    const svgWidth = Math.max(280, leftPad + rightPad + sortedYears.length * (barWidth + gap));
    const svgHeight = topPad + plotHeight + bottomPad;

    let barsSvg = '';
    sortedYears.forEach(([yStr, cnt], idx) => {
      const x = leftPad + idx * (barWidth + gap);
      const h = Math.round((cnt / maxCount) * plotHeight);
      const y = topPad + (plotHeight - h);
      barsSvg += `
        <g>
          <text x="${x + barWidth / 2}" y="${Math.max(10, y - 4)}" text-anchor="middle" font-size="8.5" font-weight="bold" fill="#db2777">${cnt}</text>
          <rect x="${x}" y="${y}" width="${barWidth}" height="${Math.max(2, h)}" rx="4" fill="#ec4899"></rect>
          <text x="${x + barWidth / 2}" y="${topPad + plotHeight + 13}" text-anchor="middle" font-size="8" fill="#475569">${escapeHtml(yStr.slice(-2))}年</text>
        </g>
      `;
    });

    chartBox.innerHTML = `
      <div class="w-full overflow-x-auto">
        <svg width="${svgWidth}" height="${svgHeight}" viewBox="0 0 ${svgWidth} ${svgHeight}" class="block mx-auto">
          <line x1="${leftPad - 4}" y1="${topPad + plotHeight}" x2="${svgWidth - rightPad}" y2="${topPad + plotHeight}" stroke="#cbd5e1" stroke-width="1"></line>
          <text x="${leftPad - 8}" y="${topPad + 6}" text-anchor="end" font-size="9" fill="#94a3b8">${maxCount}</text>
          <text x="${leftPad - 8}" y="${topPad + plotHeight}" text-anchor="end" font-size="9" fill="#94a3b8">0</text>
          ${barsSvg}
        </svg>
      </div>
    `;

    const descYears = [...sortedYears].reverse();
    listBox.innerHTML = descYears.map(([yStr, cnt]) => `
      <div class="bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 flex justify-between items-center">
        <span class="font-bold text-slate-700">${escapeHtml(yStr)}年</span>
        <span class="font-bold text-pink-600">${cnt}回</span>
      </div>
    `).join('');
  } else {
    if (headingEl) {
      headingEl.innerHTML = `<i class="fa-solid fa-chart-column text-pink-500"></i> ${escapeHtml(selectedYear)}年 月別出演推移`;
    }

    const monthCounts = Array(12).fill(0);
    perfs.forEach(item => {
      if (item.date.startsWith(`${selectedYear}/`)) {
        const parts = item.date.split('/');
        const mIdx = parseInt(parts[1], 10) - 1;
        if (mIdx >= 0 && mIdx < 12) {
          monthCounts[mIdx] += 1;
        }
      }
    });

    const maxCount = Math.max(...monthCounts, 1);
    const svgWidth = 340;
    const leftPad = 24;
    const rightPad = 8;
    const topPad = 18;
    const bottomPad = 26;
    const plotHeight = 105;
    const svgHeight = topPad + plotHeight + bottomPad;
    const slotWidth = (svgWidth - leftPad - rightPad) / 12;
    const barWidth = Math.max(12, Math.floor(slotWidth * 0.62));

    let barsSvg = '';
    for (let m = 0; m < 12; m++) {
      const cnt = monthCounts[m];
      const cx = leftPad + m * slotWidth + slotWidth / 2;
      const x = cx - barWidth / 2;
      const h = Math.round((cnt / maxCount) * plotHeight);
      const y = topPad + (plotHeight - h);
      barsSvg += `
        <g>
          <text x="${cx}" y="${Math.max(10, y - 4)}" text-anchor="middle" font-size="8" font-weight="bold" fill="#db2777">${cnt}</text>
          <rect x="${x}" y="${y}" width="${barWidth}" height="${Math.max(2, h)}" rx="3" fill="#ec4899"></rect>
          <text x="${cx}" y="${topPad + plotHeight + 13}" text-anchor="middle" font-size="8" fill="#475569">${m + 1}月</text>
        </g>
      `;
    }

    chartBox.innerHTML = `
      <svg viewBox="0 0 ${svgWidth} ${svgHeight}" class="w-full h-auto block">
        <line x1="${leftPad - 3}" y1="${topPad + plotHeight}" x2="${svgWidth - rightPad}" y2="${topPad + plotHeight}" stroke="#cbd5e1" stroke-width="1"></line>
        <text x="${leftPad - 6}" y="${topPad + 6}" text-anchor="end" font-size="8.5" fill="#94a3b8">${maxCount}</text>
        <text x="${leftPad - 6}" y="${topPad + plotHeight}" text-anchor="end" font-size="8.5" fill="#94a3b8">0</text>
        ${barsSvg}
      </svg>
    `;

    listBox.innerHTML = Array.from({ length: 12 }, (_, idx) => {
      const mNum = idx + 1;
      const cnt = monthCounts[idx];
      return `
        <div class="bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 flex justify-between items-center">
          <span class="font-bold text-slate-700">${escapeHtml(selectedYear)}年${mNum}月</span>
          <span class="font-bold text-pink-600">${cnt}回</span>
        </div>
      `;
    }).join('');
  }
}

function renderMemberDetail() {
  if (!selectedMemberName) return;
  const memberName = selectedMemberName;
  const memberPerfs = ALL_SCHEDULE_DATA.filter(item => {
    return (item.membersArray && item.membersArray.includes(memberName)) || (item.positionsArray && item.positionsArray.includes(memberName));
  });
  memberPerfs.sort((a, b) => (a.date + " " + a.time).localeCompare(b.date + " " + b.time));

  document.getElementById('totalPerfBadge').innerText = `総出演回数: ${memberPerfs.length}回`;

  const yearCounts = {};
  memberPerfs.forEach(item => {
    const y = item.date.split('/')[0];
    yearCounts[y] = (yearCounts[y] || 0) + 1;
  });
  const yearsSorted = Object.keys(yearCounts).sort((a, b) => b.localeCompare(a));

  const yearlyList = document.getElementById('yearlyBreakdownList');
  yearlyList.innerHTML = '';
  const allBtn = document.createElement('button');
  allBtn.className = `px-3 py-1.5 rounded-lg border text-xs font-bold transition ${currentSelectedMemberYear === 'ALL' ? 'bg-pink-600 text-white border-pink-600' : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-pink-50'}`;
  allBtn.innerText = `通算 : ${memberPerfs.length}回`;
  allBtn.onclick = () => { currentSelectedMemberYear = 'ALL'; renderMemberDetail(); };
  yearlyList.appendChild(allBtn);

  yearsSorted.forEach(y => {
    const btn = document.createElement('button');
    btn.className = `px-3 py-1.5 rounded-lg border text-xs font-bold transition ${currentSelectedMemberYear === y ? 'bg-pink-600 text-white border-pink-600' : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-pink-50'}`;
    btn.innerText = `${y}年 : ${yearCounts[y]}回`;
    btn.onclick = () => { currentSelectedMemberYear = y; renderMemberDetail(); };
    yearlyList.appendChild(btn);
  });

  const filteredPerfs = currentSelectedMemberYear === 'ALL'
    ? memberPerfs
    : memberPerfs.filter(item => item.date && item.date.startsWith(`${currentSelectedMemberYear}/`));

  const stageGroup = {};
  filteredPerfs.forEach(item => {
    const stage = item.baseStageName;
    if (!stageGroup[stage]) stageGroup[stage] = { total: 0, positions: {}, hasPosData: false };
    stageGroup[stage].total++;
    const stageObj = GLOBAL_STAGE_DATABASE[stage] || STAGE_DATABASE[stage];
    if (item.positionsArray && item.positionsArray.length > 0) {
      const pIdx = item.positionsArray.indexOf(memberName);
      if (pIdx !== -1) {
        const posName = (stageObj && stageObj.fixed && stageObj.fixed[pIdx]) ? stageObj.fixed[pIdx] : memberName;
        stageGroup[stage].positions[posName] = (stageGroup[stage].positions[posName] || 0) + 1;
        stageGroup[stage].hasPosData = true;
      }
    }
  });

  const showsList = document.getElementById('showsBreakdownList');
  showsList.innerHTML = '';
  const stagesSorted = Object.keys(stageGroup).sort((a, b) => stageGroup[b].total - stageGroup[a].total);

  if (stagesSorted.length === 0) {
    showsList.innerHTML = `<li class="text-slate-400 text-xs text-center py-2">該当する公演はありません。</li>`;
  } else {
    stagesSorted.forEach(st => {
      const info = stageGroup[st];
      const posBreakdownArr = [];
      Object.keys(info.positions).forEach(pName => posBreakdownArr.push(`${pName} ${info.positions[pName]}回`));
      const li = document.createElement('li');
      li.className = "bg-slate-50 border border-slate-200 rounded-lg p-2.5 space-y-1 cursor-pointer hover:border-pink-300 transition";
      li.onclick = () => selectStage(st);

      const stDisplayName = formatStageTitle(st);

      li.innerHTML = `
        <div class="flex justify-between items-center text-xs font-bold text-slate-800">
          <span>${escapeHtml(stDisplayName)}</span>
          <span class="text-pink-600 font-bold ml-auto">${info.total}回</span>
        </div>
        ${info.hasPosData && posBreakdownArr.length > 0 ? `<div class="text-[10px] text-slate-500 font-medium">${escapeHtml(posBreakdownArr.join('　'))}</div>` : ''}
      `;
      showsList.appendChild(li);
    });
  }

  renderMemberRankings();

  const historyList = document.getElementById('memberShowsHistoryList');
  historyList.innerHTML = '';
  const chronoPerfs = [...filteredPerfs].sort((a, b) => (a.date + " " + a.time).localeCompare(b.date + " " + b.time));
  const historyPerfs = chronoPerfs
    .map((item, idx) => ({ item, displayNum: idx + 1 }))
    .reverse();

  if (historyPerfs.length === 0) {
    historyList.innerHTML = `<p class="text-xs text-slate-400 text-center py-4">該当する出演履歴がありません。</p>`;
  } else {
    historyPerfs.forEach(({ item, displayNum }) => {
      let posName = "";
      const stageObj = GLOBAL_STAGE_DATABASE[item.baseStageName] || STAGE_DATABASE[item.baseStageName];
      if (item.positionsArray && item.positionsArray.length > 0) {
        const pIdx = item.positionsArray.indexOf(memberName);
        if (pIdx !== -1) posName = (stageObj && stageObj.fixed && stageObj.fixed[pIdx]) ? stageObj.fixed[pIdx] : "";
      }

      let stageTitleWithSub = formatStageTitle(item.baseStageName);
      if (item.subTitle && item.subTitle.trim()) {
        stageTitleWithSub += `  ${item.subTitle.trim()}`;
      }

      const div = document.createElement('div');
      div.className = "bg-slate-50 border border-slate-200 rounded-lg p-2.5 space-y-1 cursor-pointer hover:border-pink-300 transition";
      div.onclick = () => jumpToSchedule(item.date, item.id);
      div.innerHTML = `
        <div class="flex items-center gap-2 text-xs">
          <span class="font-bold text-pink-600">${displayNum}回</span>
          <span class="text-slate-500 font-medium">${item.date}</span>
          <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-pink-100 text-pink-700">${escapeHtml(item.theater)}</span>
        </div>
        <div class="flex justify-between items-center text-xs">
          <span class="font-bold text-slate-800 whitespace-pre-wrap">${escapeHtml(stageTitleWithSub)}</span>
          ${posName ? `<span class="text-[10px] text-slate-500 font-medium ml-auto whitespace-nowrap">${escapeHtml(posName)}ポジ</span>` : ''}
        </div>
      `;
      historyList.appendChild(div);
    });
  }
}

function sortMemberRankingsWithFirstDate(arr, priorityOrderList) {
  arr.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    const idxA = priorityOrderList.indexOf(a.name);
    const idxB = priorityOrderList.indexOf(b.name);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    const firstA = a.firstDate || '9999/99/99 99:99';
    const firstB = b.firstDate || '9999/99/99 99:99';
    if (firstA !== firstB) return firstA.localeCompare(firstB);
    return a.name.localeCompare(b.name, 'ja');
  });

  let currentRank = 1;
  arr.forEach((item, index, self) => {
    if (index > 0 && item.count < self[index - 1].count) {
      currentRank = index + 1;
    }
    item.rank = currentRank;
  });
}

function renderMemberRankings() {
  const targetYear = currentSelectedMemberYear;
  const memberGroup = getMemberGroup(selectedMemberName);

  const groupMembers = MASTER_MEMBER_ORDER_BY_GROUP[memberGroup] || [];
  const yearPerfs = targetYear === 'ALL'
    ? ALL_SCHEDULE_DATA
    : ALL_SCHEDULE_DATA.filter(item => item.date && item.date.startsWith(`${targetYear}/`));

  const groupYearPerfs = yearPerfs.filter(item => {
    const showGroup = normalizeGroupName(item.theater) || item.sourceGroup;
    return showGroup === memberGroup;
  });

  const appearanceCounts = {};
  const firstDateMap = {};

  groupYearPerfs.forEach(item => {
    const uniqueInShow = new Set([...(item.membersArray || []), ...(item.positionsArray || [])]);
    const dateKey = `${item.date || '9999/99/99'} ${item.time || ''}`;
    uniqueInShow.forEach(m => {
      const name = String(m || '').trim();
      if (name && name !== "-" && name !== "－") {
        appearanceCounts[name] = (appearanceCounts[name] || 0) + 1;
        if (!firstDateMap[name] || dateKey < firstDateMap[name]) {
          firstDateMap[name] = dateKey;
        }
      }
    });
  });

  const rankingArr = Object.keys(appearanceCounts)
    .filter(m => appearanceCounts[m] > 0)
    .map(m => ({
      name: m,
      count: appearanceCounts[m],
      firstDate: firstDateMap[m]
    }));

  const priorityOrderList = [...groupMembers, ...ALL_MASTER_MEMBERS_LIST];
  sortMemberRankingsWithFirstDate(rankingArr, priorityOrderList);

  const rankingList = document.getElementById('memberRankingList');
  rankingList.innerHTML = '';
  const displayRanking = showAllAppearanceRanking ? rankingArr : rankingArr.slice(0, 10);
  rankingList.innerHTML = displayRanking.map((item) =>
    buildRankingRowHtml(item, item.name === selectedMemberName ? 'bg-pink-50/80' : '')
  ).join('');

  if (rankingArr.length > 10) {
    const btn = document.createElement('button');
    btn.className = "w-full mt-2 py-1.5 text-xs text-pink-600 font-bold bg-pink-50 hover:bg-pink-100 rounded-lg border border-pink-200 transition";
    btn.innerText = showAllAppearanceRanking ? "閉じる" : "もっと見る";
    btn.onclick = () => { showAllAppearanceRanking = !showAllAppearanceRanking; renderMemberRankings(); };
    rankingList.appendChild(btn);
  }

  const coappCounts = {};
  const memberShows = yearPerfs.filter(item => {
    return (item.membersArray && item.membersArray.includes(selectedMemberName)) || (item.positionsArray && item.positionsArray.includes(selectedMemberName));
  });
  memberShows.forEach(item => {
    const uniqueInShow = new Set([...(item.membersArray || []), ...(item.positionsArray || [])]);
    uniqueInShow.forEach(m => {
      if (m && m !== "-" && m !== "－" && m !== selectedMemberName) coappCounts[m] = (coappCounts[m] || 0) + 1;
    });
  });

  const coappArr = Object.keys(coappCounts).map(m => ({ name: m, count: coappCounts[m] }));
  sortMemberRankings(coappArr);

  let currentCoappRank = 1;
  coappArr.forEach((item, index, arr) => {
    if (index > 0 && item.count < arr[index - 1].count) currentCoappRank = index + 1;
    item.rank = currentCoappRank;
  });

  const coappList = document.getElementById('coappearanceTopList');
  coappList.innerHTML = '';
  const displayCoapp = showAllCoappearanceRanking ? coappArr : coappArr.slice(0, 10);
  coappList.innerHTML = displayCoapp.map((item) => buildRankingRowHtml(item)).join('');

  if (coappArr.length > 10) {
    const btn = document.createElement('button');
    btn.className = "w-full mt-2 py-1.5 text-xs text-pink-600 font-bold bg-pink-50 hover:bg-pink-100 rounded-lg border border-pink-200 transition";
    btn.innerText = showAllCoappearanceRanking ? "閉じる" : "もっと見る";
    btn.onclick = () => { showAllCoappearanceRanking = !showAllCoappearanceRanking; renderMemberRankings(); };
    coappList.appendChild(btn);
  }
}

function sortMemberRankings(arr) {
  arr.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    const idxA = MASTER_MEMBER_ORDER.indexOf(a.name), idxB = MASTER_MEMBER_ORDER.indexOf(b.name);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return a.name.localeCompare(b.name, 'ja');
  });
}
