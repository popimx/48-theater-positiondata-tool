const SEARCH_RIGHT_SIDE_LABEL_FORBIDDEN = true;
const SEARCH_SUGGEST_LEFT_EMOJI_FORBIDDEN = true;
const ONLY_VALID_POSITION_STAGES_IN_SEARCH = true;

function isStageEligibleForSearch(stage) {
  if (!stage) return false;
  if (!ONLY_VALID_POSITION_STAGES_IN_SEARCH) return true;
  return Array.isArray(stage.schedules) && stage.schedules.some(s => Boolean(s && s.hasValidPositions));
}

function assertNoRightSideLabelAllowed(context = "") {
  if (SEARCH_RIGHT_SIDE_LABEL_FORBIDDEN) {
    return false;
  }
  return false;
}

function enforceLayoutInvariants() {
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.classList.remove('focus:ring-2', 'focus:ring-emerald-300', 'pl-9', 'pr-4');
    searchInput.classList.add('header-search-input');
    searchInput.setAttribute('oninput', 'onSearchInput(this.value)');
    const box = searchInput.closest('.header-search-box') || searchInput.parentElement;
    if (box) {
      box.classList.add('header-search-box');
      const icon = box.querySelector('.fa-magnifying-glass');
      if (icon) {
        icon.classList.remove('absolute', 'left-3', 'top-3');
        icon.classList.add('header-search-icon');
      }
    }
  }

  const filterGrid = document.getElementById('schedFilterGrid');
  const stageFilter = document.getElementById('schedStageFilter');
  const memberWrapper = document.getElementById('schedMemberFilterWrapper');
  if (filterGrid && stageFilter && memberWrapper) {
    const stageContainer = stageFilter.parentElement || stageFilter;
    if (filterGrid.firstElementChild !== stageContainer) {
      filterGrid.insertBefore(stageContainer, filterGrid.firstElementChild);
    }
    if (filterGrid.lastElementChild !== memberWrapper) {
      filterGrid.appendChild(memberWrapper);
    }
    stageContainer.style.order = '1';
    memberWrapper.style.order = '2';
  }
}

const MASTER_MEMBER_ORDER_BY_GROUP = {
  AKB48: [
    "秋山由奈", "新井彩永", "伊藤百花", "岩立沙穂", "太田有紀", "奥本カイリ", "小栗有以", "川村結衣", "行天優莉奈", "工藤華純", "久保姫菜乃", "倉野尾成美", "黒須遥香", "坂川陽香", "迫由芽実", "佐藤綺星", "下尾みう", "髙橋彩音", "千葉恵里", "徳永羚海", "長友彩海", "永野芹佳", "成田香姫奈", "橋本恵理子", "橋本陽菜", "畠山希美", "平田侑希", "福岡聖菜", "布袋百椛", "正鋳真優", "水島美結", "武藤小麟", "八木愛月", "山内瑞葵", "山口結愛", "山﨑空", "山根涼羽", "大賀彩姫", "近藤沙樹", "丸山ひなた", "髙橋舞桜", "田中沙友利", "牧戸愛茉", "森川優", "渡邉葵心", "大西ゆな", "長谷川百々花", "前田衣澄", "山内利乃明"
  ],
  SKE48: [
    "相川暖花", "石黒友月", "伊藤虹々美", "入内嶋涼", "熊崎晴香", "倉島杏実", "桒原椿", "坂本真凛", "杉本りいな", "鈴木恋奈", "野村実代", "原優寧", "松川みゆ", "南澤恋々", "山村さくら", "荒野姫楓", "伊藤実希", "井上瑠夏", "奥野心羽", "鎌田菜月", "北川愛乃", "雲井紗菜", "倉本羽菜", "近藤海琴", "佐藤佳穂", "篠原京香", "松本慈子", "青木莉樺", "赤堀君江", "浅井裕華", "井田玲音名", "太田彩夏", "太田愛恵", "大村杏", "河村優愛", "鈴木愛菜", "中坂美祐", "西井美桜", "長谷川雅", "森本くるみ", "高村紗弥", "川村昇子", "久保田怜", "佐々木希美", "立花菖", "田村真悠", "聖遥花", "宮本倫花", "横井志穂", "飯田ゆら", "池田有沙", "竹下茉莉花", "中尾楓華", "矢島凪"
  ],
  NMB48: [
    "青原優花", "池田典愛", "石山千尋", "泉綾乃", "板垣心和", "内田愛彩", "岡腰星来", "衣笠彩実", "木根彩呂花", "黒島咲花", "坂下真心", "坂田心咲", "桜田彩叶", "塩月希依音", "澁谷愛紗南", "新澤菜央", "竹田京加", "龍本弥生", "田中美空", "田中ミリア", "中川朋香", "西島梨央", "西田帆花", "平山真衣", "福野杏実", "松岡さくら", "松本海日菜", "三鴨くるみ", "宮崎紗衣", "宮原心音", "宮本杏海", "村井悠莉", "山口美桜", "赤松昊", "桜井ひまり", "善家侑莉花", "高橋樹奈", "田中れい", "谷口詩乃", "西住美咲妃", "福原琴美", "藪内陽花", "和田承子"
  ],
  HKT48: [
    "生野莉奈", "石川歩実優", "石松結菜", "市村愛里", "北川陽彩", "栗原紗英", "渋井美奈", "豊永阿紀", "中野南実", "藤野心葉", "渕上舞", "松永悠良", "梁瀬鈴雅", "山内祐奈", "吉田めい", "龍頭綺音", "秋吉優花", "井澤美優", "石井彩音", "猪島莉玲亜", "猪原絆愛", "今村麻莉愛", "江浦優香", "江口心々華", "大庭凜咲", "栗山梨奈", "竹本くるみ", "立花心良", "田中伊桜莉", "長野らら", "福井可憐", "松本苺花", "森﨑冴彩", "安井妃奈", "青木日菜子", "呉優菜", "靏川那智", "山川万里愛"
  ],
  NGT48: [
    "清司麗菜", "西潟茉莉奈", "佐藤海里", "大塚七海", "三村妃乃", "磯部瑠紅", "喜多花恵", "北村優羽", "水津菜月", "杉本萌", "磯崎菜々", "木本杏菜", "佐藤広花", "新沢葵唯", "高島柚愛", "西川晴菜", "安座間結", "阿達夢", "甲斐瑞季", "北澤百音", "佐藤柚花", "須藤凜華", "中田麻実", "皆川日和", "相木茉采", "猪股咲那", "大橋彩乃", "片山珠吏", "久我水羚", "佐藤歩夏", "平井柚葉", "細矢夏帆"
  ],
  STU48: [
    "甲斐心愛", "谷口茉妃菜", "兵頭葵", "福田朱里", "信濃宙花", "中村舞", "池田裕楽", "内海里音", "尾崎世里花", "川又優菜", "工藤理子", "迫姫華", "高雄さやか", "原田清花", "宗雪里香", "吉田彩良", "渡辺菜月", "岡田あずみ", "岡村梨央", "久留島優果", "諸葛望愛", "新井梨杏", "石原侑奈", "奥田唯菜", "北澤苺", "濵田響", "森末妃奈", "石松陽菜", "井上久伶杏", "蕪竹真奈", "木原姫花世", "小松奈侑", "坂木叶愛", "坂崎愛", "島田紗香", "曽我部あこ", "髙村栞里", "田中奈菜子", "道保琉南", "野中莉央", "濵田美惟", "藤田愛結", "三好真綺", "屋木優菜", "横井結菜"
  ]
};

const ALL_MASTER_MEMBERS_LIST = Object.values(MASTER_MEMBER_ORDER_BY_GROUP).flat();
const ALL_MASTER_MEMBERS_SET = new Set(ALL_MASTER_MEMBERS_LIST);

let MASTER_MEMBER_ORDER = [...MASTER_MEMBER_ORDER_BY_GROUP.AKB48];
let currentMemberOrderGroup = "AKB48";

function normalizeGroupName(groupName) {
  const value = String(groupName || "").replace(/劇場/g, "").trim().toUpperCase();
  const match = value.match(/(AKB48|SKE48|NMB48|HKT48|NGT48|STU48)/);
  return match ? match[1] : null;
}

function setMasterMemberOrder(groupName) {
  const group = normalizeGroupName(groupName) || "AKB48";
  currentMemberOrderGroup = group;
  MASTER_MEMBER_ORDER = [...(MASTER_MEMBER_ORDER_BY_GROUP[group] || [])];
  return group;
}

function getMemberGroup(memberName) {
  for (const [group, members] of Object.entries(MASTER_MEMBER_ORDER_BY_GROUP)) {
    if (members.includes(memberName)) return group;
  }
  const theaterCounts = {};
  ALL_SCHEDULE_DATA.forEach(item => {
    const inShow = (item.membersArray && item.membersArray.includes(memberName)) || (item.positionsArray && item.positionsArray.includes(memberName));
    if (inShow && item.theater) {
      const g = normalizeGroupName(item.theater) || "AKB48";
      theaterCounts[g] = (theaterCounts[g] || 0) + 1;
    }
  });
  let topGroup = "AKB48", max = 0;
  Object.keys(theaterCounts).forEach(g => {
    if (theaterCounts[g] > max) { max = theaterCounts[g]; topGroup = g; }
  });
  return topGroup;
}

function detectGroupFromMembers(memberNames) {
  const inputSet = new Set(memberNames);
  let bestGroup = null, bestScore = 0, tied = false;
  for (const [group, members] of Object.entries(MASTER_MEMBER_ORDER_BY_GROUP)) {
    const score = members.filter(name => inputSet.has(name)).length;
    if (score > bestScore) { bestGroup = group; bestScore = score; tied = false; }
    else if (score > 0 && score === bestScore) { tied = true; }
  }
  return (!bestGroup || bestScore === 0 || tied) ? null : bestGroup;
}

let SCHEDULE_DATA = [];
let ALL_SCHEDULE_DATA = [];
let GLOBAL_STAGE_DATABASE = {};
let STAGE_DATABASE = {};
let currentStageKey = null;
let currentScheduleFilter = "ALL";
let selectedMemberName = null;
let currentMemberSubTab = 'stats';
let currentSelectedMemberYear = 'ALL';
let showAllAppearanceRanking = false;
let showAllCoappearanceRanking = false;
let todayString = "";
let calendarViewMode = 'list';
let monthlyPerfMode = 'circle';
let perfTableMode = 'circle';
let selectedCoappMembers = new Set();
let isRestoringHash = false;

let forecastLockedPositions = {};
let forecastExcludedMembers = new Set();

let SONG_PARTS_INDEX = {};
const SONG_DETAIL_CACHE = {};
let currentActiveSongData = null;
let currentSongPosAssignment = [];
let songHighlightOrderList = [];
let highlightedSongPosSet = new Set();
let songForecastPatternsState = [];
let songForecastSelectedIndex = 0;
let songForecastHasExplicitSelection = false;
let songForecastFixedPosSet = new Set();
let songForecastMetaState = null;
let songPartsShouldDisplay = false;
let isSongDatePresetSelected = false;

const HIGHLIGHT_YELLOW_BG = '#FFFBEB';

const FALLBACK_SCHEDULE_2026 = [
  {
    id: "akb_260807",
    date: "2026-08-07 18:30",
    theater: "AKB48劇場",
    title: "「夢のポップスター」公演 初日",
    members: ["新井彩永", "久保姫菜乃", "倉野尾成美", "坂川陽香", "髙橋彩音", "山内瑞葵", "山口結愛", "山﨑空"],
    positions: ["新井彩永", "久保姫菜乃", "倉野尾成美", "坂川陽香", "髙橋彩音", "山内瑞葵", "山口結愛", "山﨑空"]
  },
  {
    id: "akb_260826",
    date: "2026-08-26 18:30",
    time: "18:30",
    theater: "AKB48劇場",
    title: "「夢のポップスター」公演",
    members: ["秋山由奈", "奥本カイリ", "下尾みう", "成田香姫奈", "福岡聖菜", "正鋳真優", "近藤沙樹", "田中沙友利"],
    positions: ["福岡聖菜", "秋山由奈", "成田香姫奈", "奥本カイリ", "田中沙友利", "正鋳真優", "下尾みう", "近藤沙樹"]
  },
  {
    id: "akb_260831",
    date: "2026-08-31 18:30",
    time: "18:30",
    theater: "AKB48劇場",
    title: "「夢のポップスター」公演",
    members: ["太田有紀", "工藤華純", "黒須遥香", "迫由芽実", "佐藤綺星", "成田香姫奈", "福岡聖菜", "山内瑞葵"],
    positions: ["福岡聖菜", "佐藤綺星", "成田香姫奈", "迫由芽実", "太田有紀", "山内瑞葵", "黒須遥香", "工藤華純"]
  }
];

document.addEventListener("DOMContentLoaded", async () => {
  enforceLayoutInvariants();
  initYearMonthDropdowns();
  await Promise.all([
    loadAllYearsScheduleData(),
    loadSongPartsIndex()
  ]);
  populateCoappYearDropdown();
  autoResizeForecastTextarea();
  autoResizeSongTextarea();
  updateScheduleFilterUI();

  if (window.location.hash && window.location.hash.length > 1) {
    await applyHashState();
  } else {
    await onDateChange();
    updateUrlHash();
  }

  window.addEventListener('hashchange', async () => {
    if (!isRestoringHash) {
      await applyHashState();
    }
  });

  document.addEventListener('click', (e) => {
    const suggestBox = document.getElementById('searchSuggest');
    const searchInput = document.getElementById('searchInput');
    if (suggestBox && !suggestBox.contains(e.target) && e.target !== searchInput) {
      suggestBox.classList.add('hidden');
    }
    const menuDropdown = document.getElementById('headerMenuDropdown');
    const menuBtn = document.getElementById('headerMenuBtn');
    if (menuDropdown && menuBtn && !menuDropdown.contains(e.target) && !menuBtn.contains(e.target)) {
      menuDropdown.classList.add('hidden');
    }
  });
});

function toggleHeaderMenu(event) {
  if (event) event.stopPropagation();
  const dropdown = document.getElementById('headerMenuDropdown');
  if (dropdown) {
    dropdown.classList.toggle('hidden');
  }
}

function closeHeaderMenu() {
  const dropdown = document.getElementById('headerMenuDropdown');
  if (dropdown) {
    dropdown.classList.add('hidden');
  }
}

function getDefaultStageKeyForNavigation() {
  if (currentStageKey && (GLOBAL_STAGE_DATABASE[currentStageKey] || STAGE_DATABASE[currentStageKey])) {
    return currentStageKey;
  }
  const allKeys = Object.keys(GLOBAL_STAGE_DATABASE);
  if (allKeys.length === 0) return null;

  const targetGroup = currentScheduleFilter !== 'ALL' ? currentScheduleFilter : null;
  const validKeys = allKeys.filter(k => {
    const st = GLOBAL_STAGE_DATABASE[k];
    return st && st.schedules && st.schedules.some(s => s.hasValidPositions);
  });

  const pool = validKeys.length > 0 ? validKeys : allKeys;
  if (targetGroup) {
    const groupMatch = pool.find(k => normalizeGroupName(GLOBAL_STAGE_DATABASE[k]?.group) === targetGroup);
    if (groupMatch) return groupMatch;
  }
  return pool[0];
}

async function navigateFromMenu(targetTab) {
  closeHeaderMenu();

  if (targetTab === 'calendar') {
    goHome();
    return;
  }

  if (targetTab === 'stats' || targetTab === 'milestones' || targetTab === 'birthdays') {
    selectedMemberName = null;
    currentStageKey = null;
    document.getElementById('mainTabsContainer').classList.remove('hidden');
    document.getElementById('memberDetailContainer').classList.add('hidden');
    document.getElementById('navNormal').classList.remove('hidden');
    document.getElementById('navStageDetail').classList.add('hidden');
    document.getElementById('navMemberSearching').classList.add('hidden');
    switchTab(targetTab);
    return;
  }

  if (targetTab === 'coapp' || targetTab === 'songparts') {
    const fallbackStageKey = getDefaultStageKeyForNavigation();
    if (fallbackStageKey) {
      if (!currentStageKey || selectedMemberName) {
        await selectStage(fallbackStageKey, true);
      } else {
        selectedMemberName = null;
        document.getElementById('mainTabsContainer').classList.remove('hidden');
        document.getElementById('memberDetailContainer').classList.add('hidden');
        document.getElementById('navNormal').classList.add('hidden');
        document.getElementById('navMemberSearching').classList.add('hidden');
        document.getElementById('navStageDetail').classList.remove('hidden');
        document.getElementById('navStageDetail').classList.add('flex');
      }
      if (targetTab === 'songparts') {
        await renderSongStageDropdown();
      }
      switchTab(targetTab);
    } else {
      selectedMemberName = null;
      document.getElementById('mainTabsContainer').classList.remove('hidden');
      document.getElementById('memberDetailContainer').classList.add('hidden');
      document.getElementById('navNormal').classList.remove('hidden');
      document.getElementById('navStageDetail').classList.add('hidden');
      document.getElementById('navMemberSearching').classList.add('hidden');
      if (targetTab === 'songparts') {
        await renderSongStageDropdown();
      }
      switchTab(targetTab);
    }
  }
}

function populateCoappYearDropdown() {
  const sel = document.getElementById('coappYearSelect');
  if (!sel) return;
  const years = new Set();
  ALL_SCHEDULE_DATA.forEach(item => {
    if (item.date) {
      const y = item.date.split('/')[0];
      if (y) years.add(y);
    }
  });
  const sortedYears = Array.from(years).sort((a, b) => b.localeCompare(a));
  sel.innerHTML = '<option value="ALL">全期間</option>';
  sortedYears.forEach(y => {
    sel.appendChild(new Option(`${y}年`, y));
  });
}

function updateUrlHash() {
  if (isRestoringHash) return;
  const params = new URLSearchParams();
  if (selectedMemberName) {
    params.set('member', selectedMemberName);
  } else if (currentStageKey) {
    params.set('stage', currentStageKey);
    const activeStageTab = document.querySelector('.tab-content:not(.hidden)');
    if (activeStageTab) {
      params.set('tab', activeStageTab.id.replace('tab-', ''));
    }
  } else {
    const y = document.getElementById('yearSelect')?.value;
    const m = document.getElementById('monthSelect')?.value;
    if (y) params.set('y', y);
    if (m) params.set('m', m);
    if (currentScheduleFilter && currentScheduleFilter !== 'ALL') {
      params.set('theater', currentScheduleFilter);
    }
    const activeTab = document.querySelector('.tab-content:not(.hidden)');
    if (activeTab) {
      const tName = activeTab.id.replace('tab-', '');
      if (tName !== 'calendar') params.set('tab', tName);
    }
  }
  const nextHash = params.toString() ? `#${params.toString()}` : '';
  if (window.location.hash !== nextHash) {
    history.pushState(null, '', nextHash || window.location.pathname + window.location.search);
  }
}

async function applyHashState() {
  isRestoringHash = true;
  try {
    const raw = window.location.hash.replace(/^#/, '');
    const params = new URLSearchParams(raw);
    if (params.has('member')) {
      const m = params.get('member');
      if (SCHEDULE_DATA.length === 0) await onDateChange(true);
      openMemberDetail(m, true);
    } else if (params.has('stage')) {
      const st = params.get('stage');
      const tab = params.get('tab') || 'positions';
      if (SCHEDULE_DATA.length === 0) await onDateChange(true);
      await selectStage(st, true);
      if (tab !== 'positions') switchTab(tab, true);
    } else {
      const y = params.get('y');
      const m = params.get('m');
      const theater = params.get('theater') || 'ALL';
      const tab = params.get('tab') || 'calendar';
      if (y) document.getElementById('yearSelect').value = y;
      if (m) document.getElementById('monthSelect').value = m;
      currentScheduleFilter = theater;
      updateFilterButtonStyles(theater);
      await onDateChange(true);
      goHome(true);
      if (tab !== 'calendar') switchTab(tab, true);
    }
  } finally {
    isRestoringHash = false;
  }
}

function initYearMonthDropdowns() {
  const yearSelect = document.getElementById("yearSelect");
  const monthSelect = document.getElementById("monthSelect");
  yearSelect.innerHTML = ''; monthSelect.innerHTML = '';
  const now = new Date();
  const maxYear = now.getFullYear();
  for (let y = maxYear; y >= 2005; y--) yearSelect.appendChild(new Option(`${y}年`, y));
  for (let m = 1; m <= 12; m++) monthSelect.appendChild(new Option(`${m}月`, m < 10 ? `0${m}` : `${m}`));

  yearSelect.value = maxYear;
  monthSelect.value = (now.getMonth() + 1).toString().padStart(2, '0');

  const yStr = maxYear;
  const mStr = (now.getMonth() + 1).toString().padStart(2, '0');
  const dStr = now.getDate().toString().padStart(2, '0');
  todayString = `${yStr}/${mStr}/${dStr}`;
}

function changeMonth(diff) {
  const yearSelect = document.getElementById("yearSelect");
  const monthSelect = document.getElementById("monthSelect");
  let y = parseInt(yearSelect.value, 10);
  let m = parseInt(monthSelect.value, 10);
  m += diff;
  if (m > 12) { m = 1; y++; }
  else if (m < 1) { m = 12; y--; }
  yearSelect.value = y.toString();
  monthSelect.value = (m < 10 ? "0" : "") + m;
  onDateChange();
}

async function fetchScheduleJson(groupName, year) {
  const group = String(groupName || "akb48").toLowerCase();
  const fileName = `schedule_${group}_${year}.json`;
  try {
    const response = await fetch(fileName);
    if (!response.ok) throw new Error();
    const data = await response.json();
    return Array.isArray(data) ? data : [];
  } catch (err) {
    if (group === "akb48" && Number(year) === 2026) return FALLBACK_SCHEDULE_2026;
    return [];
  }
}

async function loadAllYearsScheduleData() {
  let allList = [];
  const currentYear = new Date().getFullYear();
  const groups = ["akb48", "ske48", "nmb48", "hkt48", "ngt48", "stu48"];
  const promises = [];
  for (const group of groups) {
    for (let y = 2005; y <= currentYear; y++) {
      promises.push(fetchScheduleJson(group, y).then(rawData => ({ group, year: y, rawData })));
    }
  }
  const results = await Promise.all(promises);
  results.forEach(({ group, year, rawData }) => {
    if (Array.isArray(rawData)) {
      const normalizedData = normalizeScheduleData(rawData).map((item, idx) => ({
        ...item,
        sourceGroup: group.toUpperCase(),
        id: item.id || `evt_${group}_${item.date.replace(/\//g, '')}_${item.time.replace(/:/g, '')}_${idx}`
      }));
      allList = allList.concat(normalizedData);
    }
  });
  ALL_SCHEDULE_DATA = allList;
  generateGlobalStageDatabase();
}

function canonicalizeSpecialStageName(name) {
  const str = String(name || "").trim();
  const normalized = str.replace(/\s*公演$/, "").replace(/[~～]/g, "〜").replace(/\s+/g, " ");
  if (normalized === "NMB48 NAMBATTLE 〜舞〜") return "NMB48 NAMBATTLE 〜舞〜";
  if (normalized === "NMB48 NAMBATTLE2 〜舞〜") return "NMB48 NAMBATTLE2 〜舞〜";
  return str;
}

function normalizeScheduleData(rawData) {
  return rawData.map(item => {
    let rawDateStr = item.date || "";
    let datePart = "", timePart = item.time || "";
    if (rawDateStr.includes(" ")) {
      const parts = rawDateStr.split(" ");
      datePart = parts[0].replace(/-/g, "/");
      timePart = timePart || parts[1];
    } else {
      datePart = rawDateStr.replace(/-/g, "/");
    }
    let rawTitle = item.title || item.stage || "";
    let mainTitle = rawTitle, subTitle = item.event || item.subTitle || "";

    let baseStage = mainTitle.trim();
    const stageMatch = rawTitle.match(/^(.*?(?:「.*?」|『.*?』).*?(?:\s*公演)?(?:\s*\(\d+人\))?)(?:\s+(初日|千秋楽|生誕祭|卒業公演.*))?$/);
    if (stageMatch) {
      baseStage = stageMatch[1].trim();
      subTitle = subTitle || stageMatch[2] || "";
    } else {
      baseStage = mainTitle.replace(/\s+(初日|千秋楽|生誕祭|卒業公演.*)$/, '').trim();
    }

    baseStage = canonicalizeSpecialStageName(baseStage);
    if (isNoSuffixStage(baseStage)) {
      mainTitle = subTitle ? `${baseStage} ${subTitle}` : baseStage;
    }

    let membersArr = Array.isArray(item.members) ? item.members.filter(m => m && m !== "-" && m !== "－") : [];
    let posArr = Array.isArray(item.positions) ? item.positions : [];
    const hasValidPositions = posArr.some(p => p && String(p).trim() !== "" && p !== "-" && p !== "－");

    return {
      id: item.id || "",
      date: datePart, time: timePart,
      theater: item.theater || "AKB48劇場",
      displayTitle: mainTitle, subTitle: subTitle, baseStageName: baseStage,
      performersText: membersArr.join("・"), membersArray: membersArr, positionsArray: posArr,
      hasValidPositions: hasValidPositions
    };
  });
}

function isNoSuffixStage(name) {
  const normalized = String(name || "").trim().replace(/\s*公演$/, "").replace(/[~～]/g, "〜").replace(/\s+/g, " ");
  return normalized === "NMB48 NAMBATTLE 〜舞〜" || normalized === "NMB48 NAMBATTLE2 〜舞〜";
}

function formatStageTitle(baseName) {
  if (!baseName) return "";
  const trimmed = String(baseName).trim();
  if (isNoSuffixStage(trimmed)) {
    return canonicalizeSpecialStageName(trimmed);
  }
  if (trimmed.includes("公演")) {
    return trimmed;
  }
  return trimmed.includes("「") ? `${trimmed}公演` : `「${trimmed}」公演`;
}

function formatMonthlyShortStageName(rawStageName) {
  if (!rawStageName) return "";
  let s = String(rawStageName).trim();

  if (isNoSuffixStage(s)) {
    return canonicalizeSpecialStageName(s);
  }

  s = s.replace(/(?:AKB48|SKE48|NMB48|HKT48|NGT48|STU48)\s*/gi, "");

  const teamMatch = s.match(/^(チーム[^\s「『（(]+)\s*(.+)$/);
  if (teamMatch) {
    const teamName = teamMatch[1].trim();
    let showTitle = teamMatch[2].trim();
    showTitle = showTitle.replace(/[「」『』]/g, "").replace(/公演.*$/, "").trim();
    return showTitle ? `${teamName} ${showTitle}` : teamName;
  }

  s = s.replace(/[「」『』]/g, "").replace(/公演.*$/, "").trim();
  return s;
}

function generateGlobalStageDatabase() {
  GLOBAL_STAGE_DATABASE = {};
  ALL_SCHEDULE_DATA.forEach(item => {
    const base = item.baseStageName;
    if (!base) return;
    if (!GLOBAL_STAGE_DATABASE[base]) {
      const stageDisplayName = formatStageTitle(base);
      GLOBAL_STAGE_DATABASE[base] = {
        id: base,
        name: stageDisplayName,
        group: item.theater.replace("劇場", "").trim() || "AKB48",
        fixed: [],
        firstDayMembers: [],
        allMembers: new Set(),
        schedules: []
      };
    }
    GLOBAL_STAGE_DATABASE[base].schedules.push(item);
    item.membersArray.forEach(m => { if (m && m !== "-" && m !== "－") GLOBAL_STAGE_DATABASE[base].allMembers.add(m.trim()); });
  });
  Object.keys(GLOBAL_STAGE_DATABASE).forEach(key => {
    const stage = GLOBAL_STAGE_DATABASE[key];
    stage.schedules.sort((a, b) => (a.date + " " + a.time).localeCompare(b.date + " " + b.time));
    const firstDayShow = stage.schedules.find(s => (s.membersArray && s.membersArray.length > 0) || s.hasValidPositions);
    if (firstDayShow) {
      stage.firstDayMembers = (firstDayShow.membersArray && firstDayShow.membersArray.length > 0)
        ? firstDayShow.membersArray.map(m => String(m).trim()).filter(m => m && m !== "-" && m !== "－")
        : firstDayShow.positionsArray.map(m => (!m || m === "-" || m === "－") ? "" : String(m).trim()).filter(Boolean);
    }
    const firstShow = stage.schedules.find(s => s.hasValidPositions);
    if (firstShow) stage.fixed = firstShow.positionsArray.map(m => (m === "-" || m === "－") ? "" : m);
  });
}

function generateStageDatabase() {
  STAGE_DATABASE = {};
  SCHEDULE_DATA.forEach(item => {
    const base = item.baseStageName;
    if (!base) return;
    if (!STAGE_DATABASE[base]) {
      const stageDisplayName = formatStageTitle(base);
      STAGE_DATABASE[base] = {
        id: base,
        name: stageDisplayName,
        group: item.theater.replace("劇場", "").trim() || "AKB48",
        fixed: [],
        firstDayMembers: [],
        allMembers: new Set(),
        schedules: []
      };
    }
    STAGE_DATABASE[base].schedules.push(item);
    item.membersArray.forEach(m => { if (m && m !== "-" && m !== "－") STAGE_DATABASE[base].allMembers.add(m.trim()); });
  });
  Object.keys(STAGE_DATABASE).forEach(key => {
    const stage = STAGE_DATABASE[key];
    stage.schedules.sort((a, b) => (a.date + " " + a.time).localeCompare(b.date + " " + b.time));
    if (GLOBAL_STAGE_DATABASE[key] && GLOBAL_STAGE_DATABASE[key].firstDayMembers && GLOBAL_STAGE_DATABASE[key].firstDayMembers.length > 0) {
      stage.firstDayMembers = GLOBAL_STAGE_DATABASE[key].firstDayMembers;
    } else {
      const firstDayShow = stage.schedules.find(s => (s.membersArray && s.membersArray.length > 0) || s.hasValidPositions);
      if (firstDayShow) {
        stage.firstDayMembers = (firstDayShow.membersArray && firstDayShow.membersArray.length > 0)
          ? firstDayShow.membersArray.map(m => String(m).trim()).filter(m => m && m !== "-" && m !== "－")
          : firstDayShow.positionsArray.map(m => (!m || m === "-" || m === "－") ? "" : String(m).trim()).filter(Boolean);
      }
    }
    if (GLOBAL_STAGE_DATABASE[key] && GLOBAL_STAGE_DATABASE[key].fixed.length > 0) {
      stage.fixed = GLOBAL_STAGE_DATABASE[key].fixed;
    } else {
      const firstShow = stage.schedules.find(s => s.hasValidPositions);
      if (firstShow) stage.fixed = firstShow.positionsArray.map(m => (m === "-" || m === "－") ? "" : m);
    }
  });
}

function getFirstDayMembersForStage(stageKey) {
  const stageObj = GLOBAL_STAGE_DATABASE[stageKey] || STAGE_DATABASE[stageKey];
  if (!stageObj) return [];
  if (Array.isArray(stageObj.firstDayMembers) && stageObj.firstDayMembers.length > 0) {
    return [...stageObj.firstDayMembers];
  }
  const sorted = [...(stageObj.schedules || [])].sort((a, b) => `${a.date || ''} ${a.time || ''}`.localeCompare(`${b.date || ''} ${b.time || ''}`));
  const firstShow = sorted.find(s => (s.membersArray && s.membersArray.length > 0) || (s.positionsArray && s.positionsArray.length > 0));
  if (!firstShow) return [];
  if (firstShow.membersArray && firstShow.membersArray.length > 0) {
    return firstShow.membersArray.map(m => String(m).trim()).filter(m => m && m !== "-" && m !== "－");
  }
  return firstShow.positionsArray.map(m => String(m || '').trim()).filter(m => m && m !== "-" && m !== "－");
}

function getAllUniqueMembers() {
  const set = new Set(ALL_MASTER_MEMBERS_LIST);
  const dataSource = ALL_SCHEDULE_DATA.length > 0 ? ALL_SCHEDULE_DATA : SCHEDULE_DATA;
  dataSource.forEach(item => {
    if (item.membersArray) item.membersArray.forEach(m => { if (m && m !== "-" && m !== "－") set.add(m.trim()); });
    if (item.positionsArray) item.positionsArray.forEach(m => { if (m && m !== "-" && m !== "－") set.add(m.trim()); });
  });
  return Array.from(set);
}

function buildRankingRowHtml(item, bgClass = '') {
  return `
    <li class="rank-row text-xs ${bgClass}">
      <div class="flex items-center gap-2 min-w-0">
        <span class="rank-pos font-bold text-slate-500"><span class="rank-num">${item.rank}</span>位</span>
        <span class="font-bold text-slate-800 cursor-pointer hover:text-pink-600 truncate" onclick="openMemberDetail('${escapeHtml(item.name)}')">${escapeHtml(item.name)}</span>
      </div>
      <span class="font-bold text-pink-600 shrink-0 ml-2 whitespace-nowrap">${item.count}回</span>
    </li>
  `;
}

function onSearchInput(query) {
  enforceLayoutInvariants();
  assertNoRightSideLabelAllowed('onSearchInput');
  const suggestBox = document.getElementById('searchSuggest');
  const q = String(query || '').trim().toLowerCase();
  if (!q) { suggestBox.classList.add('hidden'); return; }

  const matchedMembers = getAllUniqueMembers().filter(m => m.toLowerCase().includes(q));
  const matchedStages = Object.keys(GLOBAL_STAGE_DATABASE).filter(k => {
    const stage = GLOBAL_STAGE_DATABASE[k];
    if (!isStageEligibleForSearch(stage)) return false;
    return stage.name.toLowerCase().includes(q) || k.toLowerCase().includes(q);
  });

  if (matchedMembers.length === 0 && matchedStages.length === 0) {
    suggestBox.innerHTML = `<div class="p-3 text-slate-400 text-center">該当なし</div>`;
  } else {
    let html = '';
    matchedStages.slice(0, 6).forEach(k => {
      const stName = GLOBAL_STAGE_DATABASE[k].name;
      const prefix = SEARCH_SUGGEST_LEFT_EMOJI_FORBIDDEN ? '' : '🎭 ';
      html += `<div onclick="selectStage('${escapeHtml(k)}'); hideSuggest();" class="p-2.5 hover:bg-pink-50 cursor-pointer flex items-center text-slate-800 font-bold"><span class="truncate">${prefix}${escapeHtml(stName)}</span></div>`;
    });
    matchedMembers.slice(0, 10).forEach(m => {
      const prefix = SEARCH_SUGGEST_LEFT_EMOJI_FORBIDDEN ? '' : '👤 ';
      html += `<div onclick="openMemberDetail('${escapeHtml(m)}'); hideSuggest();" class="p-2.5 hover:bg-pink-50 cursor-pointer flex items-center text-slate-800 font-bold"><span class="truncate">${prefix}${escapeHtml(m)}</span></div>`;
    });
    suggestBox.innerHTML = html;
  }
  suggestBox.classList.remove('hidden');
}

function hideSuggest() {
  document.getElementById('searchSuggest').classList.add('hidden');
  document.getElementById('searchInput').value = '';
}

function escapeHtml(str) {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
