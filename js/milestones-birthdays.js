/* === [PROTECTED: 節目・生誕祭] === */
function getMilestoneAchievements({ filterByOneYear = true, groupFilter = 'ALL', memberQuery = '' } = {}) {
  const allUnique = getAllUniqueMembers();
  const todayObj = new Date(todayString);
  const oneYearAgoObj = new Date(todayObj);
  oneYearAgoObj.setFullYear(todayObj.getFullYear() - 1);
  const q = String(memberQuery || '').trim().toLowerCase();

  const achievements = [];

  allUnique.forEach(m => {
    if (q && !m.toLowerCase().includes(q)) return;
    const memberGroup = getMemberGroup(m);
    if (groupFilter !== 'ALL' && memberGroup !== groupFilter) return;

    const perfs = ALL_SCHEDULE_DATA.filter(item => (item.membersArray && item.membersArray.includes(m)) || (item.positionsArray && item.positionsArray.includes(m)));
    perfs.sort((a, b) => (a.date + " " + a.time).localeCompare(b.date + " " + b.time));

    perfs.forEach((item, index) => {
      const perfNum = index + 1;
      if (perfNum % 100 === 0) {
        const perfDate = new Date(item.date.replace(/\//g, '-'));
        if (!filterByOneYear || (perfDate >= oneYearAgoObj && perfDate <= todayObj)) {
          achievements.push({
            name: m,
            group: memberGroup,
            milestone: perfNum,
            date: item.date,
            stageName: item.baseStageName,
            id: item.id,
            dateObj: perfDate
          });
        }
      }
    });
  });

  achievements.sort((a, b) => b.dateObj - a.dateObj);
  return achievements;
}

function buildMilestoneRowElement(ach) {
  const stageDisplayTitle = formatStageTitle(ach.stageName);
  const div = document.createElement('div');
  div.className = "bg-white p-2 rounded border border-slate-200 cursor-pointer hover:border-pink-300 transition space-y-0.5";
  div.onclick = () => jumpToSchedule(ach.date, ach.id);
  div.innerHTML = `
    <div class="flex justify-between items-center text-xs">
      <div class="flex items-center gap-2">
        <span class="bg-pink-100 text-pink-700 font-bold px-2 py-0.5 rounded">${ach.milestone}回</span>
        <span class="font-bold text-slate-800 hover:text-pink-600" onclick="event.stopPropagation(); openMemberDetail('${escapeHtml(ach.name)}')">${escapeHtml(ach.name)}</span>
      </div>
      <span class="text-slate-500 font-medium">${ach.date}</span>
    </div>
    <div class="text-[11px] text-slate-600 font-medium">${escapeHtml(stageDisplayTitle)}</div>
  `;
  return div;
}

function clearMilestoneFilters() {
  const gSel = document.getElementById('milestoneGroupFilter');
  const mInp = document.getElementById('milestoneMemberFilter');
  if (gSel) gSel.value = 'ALL';
  if (mInp) mInp.value = '';
  renderMilestoneTabList();
}

function renderMilestoneTabList() {
  const list = document.getElementById('milestoneTabList');
  if (!list) return;
  list.innerHTML = '';

  const groupFilter = document.getElementById('milestoneGroupFilter')?.value || 'ALL';
  const memberQuery = document.getElementById('milestoneMemberFilter')?.value || '';

  const achievements = getMilestoneAchievements({
    filterByOneYear: false,
    groupFilter,
    memberQuery
  });

  if (achievements.length === 0) {
    list.innerHTML = `<p class="text-xs text-slate-400 text-center py-6">該当する節目達成記録はありません。</p>`;
    return;
  }

  achievements.forEach(ach => {
    list.appendChild(buildMilestoneRowElement(ach));
  });
}

function clearBirthdayFilters() {
  const gSel = document.getElementById('birthdayGroupFilter');
  const mInp = document.getElementById('birthdayMemberFilter');
  if (gSel) gSel.value = 'ALL';
  if (mInp) mInp.value = '';
  renderBirthdayTabList();
}

function renderBirthdayTabList() {
  const list = document.getElementById('birthdayTabList');
  if (!list) return;
  list.innerHTML = '';

  const groupFilter = document.getElementById('birthdayGroupFilter')?.value || 'ALL';
  const memberQuery = (document.getElementById('birthdayMemberFilter')?.value || '').trim().toLowerCase();

  const birthdayShows = ALL_SCHEDULE_DATA.filter(item => {
    const sub = (item.subTitle || '').trim();
    const disp = (item.displayTitle || '').trim();
    if (!sub.includes('生誕祭') && !disp.includes('生誕祭')) return false;

    if (groupFilter !== 'ALL') {
      const g = normalizeGroupName(item.theater) || item.sourceGroup;
      if (g !== groupFilter) return false;
    }

    if (memberQuery) {
      const targetText = [
        sub,
        disp,
        ...(item.membersArray || []),
        ...(item.positionsArray || [])
      ].join(' ').toLowerCase();
      if (!targetText.includes(memberQuery)) return false;
    }

    return true;
  });

  birthdayShows.sort((a, b) => `${b.date || ''} ${b.time || ''}`.localeCompare(`${a.date || ''} ${a.time || ''}`));

  if (birthdayShows.length === 0) {
    list.innerHTML = `<p class="text-xs text-slate-400 text-center py-6">該当する生誕祭データはありません。</p>`;
    return;
  }

  birthdayShows.forEach(item => {
    const sub = (item.subTitle || '').trim();
    const stageDisplayTitle = formatStageTitle(item.baseStageName || item.displayTitle);
    const combinedStageTitle = sub ? `${stageDisplayTitle}  ${sub}` : stageDisplayTitle;

    const membersList = (item.membersArray && item.membersArray.length > 0)
      ? item.membersArray
      : (item.positionsArray || []).filter(m => m && m !== '-' && m !== '－');
    const performersHtml = membersList.map(m => escapeHtml(m)).join('・');

    const card = document.createElement('div');
    card.className = "bg-white border border-slate-200 hover:border-pink-300 rounded-lg p-3 space-y-2 cursor-pointer transition shadow-sm";
    card.onclick = () => openScheduleModal(item);

    card.innerHTML = `
      <div class="space-y-1">
        <div class="flex flex-wrap items-center gap-2 text-xs">
          <span class="font-bold text-slate-600">${escapeHtml(item.date)} ${escapeHtml(item.time || '')}</span>
          <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-pink-100 text-pink-700">${escapeHtml(item.theater)}</span>
        </div>
        <div class="font-bold text-slate-800 text-xs whitespace-pre-wrap">${escapeHtml(combinedStageTitle)}</div>
      </div>
      ${performersHtml ? `
        <div class="bg-slate-50 border border-slate-100 rounded p-2 text-xs text-slate-600">
          <span class="font-bold text-slate-700 block mb-0.5">【出演メンバー】</span>
          <span class="break-words leading-relaxed">${performersHtml}</span>
        </div>
      ` : ''}
    `;
    list.appendChild(card);
  });
}
