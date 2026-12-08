/* === [PROTECTED: 統計] === */
function renderStatsTab() {
  renderCountdownList();
  renderStatsStageDropdown();
}

function renderCountdownList() {
  const container = document.getElementById('countdownList');
  container.innerHTML = '';
  let countItems = [];

  ALL_MASTER_MEMBERS_LIST.forEach(m => {
    const perfs = ALL_SCHEDULE_DATA.filter(item => (item.membersArray && item.membersArray.includes(m)) || (item.positionsArray && item.positionsArray.includes(m)));
    const total = perfs.length;
    const nextMilestone = Math.ceil((total + 1) / 100) * 100;
    const diff = nextMilestone - total;
    if (diff <= 10 && diff > 0) {
      countItems.push({ name: m, total, nextMilestone, diff });
    }
  });

  countItems.sort((a, b) => a.diff - b.diff);

  if (countItems.length === 0) {
    container.innerHTML = `<p class="text-xs text-slate-400 col-span-2 text-center py-2">現在、100回の大台まであと10回以内のメンバーはいません。</p>`;
    return;
  }

  countItems.forEach(item => {
    const div = document.createElement('div');
    div.className = "bg-white p-2 rounded border border-slate-200 flex justify-between items-center";
    div.innerHTML = `
      <span class="font-bold text-slate-700 cursor-pointer hover:text-pink-600" onclick="openMemberDetail('${escapeHtml(item.name)}')">${escapeHtml(item.name)}</span>
      <span class="bg-pink-100 text-pink-700 font-bold px-2 py-0.5 rounded text-[10px]">${item.nextMilestone}回まであと${item.diff}回</span>
    `;
    container.appendChild(div);
  });
}

function renderStatsStageDropdown() {
  const sel = document.getElementById('statsStageRankingSelect');
  sel.innerHTML = '';
  const validStages = Object.keys(GLOBAL_STAGE_DATABASE).filter(k => GLOBAL_STAGE_DATABASE[k].schedules.some(s => s.hasValidPositions));
  validStages.forEach(k => {
    sel.appendChild(new Option(GLOBAL_STAGE_DATABASE[k].name, k));
  });
  renderStatsStageRanking();
}

function renderStatsStageRanking() {
  const stageKey = document.getElementById('statsStageRankingSelect').value;
  const list = document.getElementById('statsStageRankingList');
  list.innerHTML = '';
  if (!stageKey || !GLOBAL_STAGE_DATABASE[stageKey]) return;

  const stage = GLOBAL_STAGE_DATABASE[stageKey];
  const counts = {};
  stage.schedules.forEach(item => {
    const unique = new Set([...(item.membersArray || []), ...(item.positionsArray || [])]);
    unique.forEach(m => { if (m && m !== "-" && m !== "－") counts[m] = (counts[m] || 0) + 1; });
  });

  const arr = Object.keys(counts).map(m => ({ name: m, count: counts[m] }));
  sortMemberRankings(arr);

  let rank = 1;
  arr.forEach((item, i) => {
    if (i > 0 && item.count < arr[i - 1].count) rank = i + 1;
    item.rank = rank;
  });

  list.innerHTML = arr.map((item) => buildRankingRowHtml(item)).join('');
}
