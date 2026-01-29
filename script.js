const $ = (sel) => document.querySelector(sel);

const els = {
  sets: $("#sets"),
  btnGenerate: $("#btnGenerate"),
  btnCopy: $("#btnCopy"),
  btnReroll: $("#btnReroll"),
  toast: $("#toast"),
  history: $("#history"),
  btnClearHistory: $("#btnClearHistory"),
  excludeInput: $("#excludeInput"),
  btnApplyExclude: $("#btnApplyExclude"),
  excludePills: $("#excludePills"),
  btnQuickGenerate: $("#btnQuickGenerate"),
  btnCopyAll: $("#btnCopyAll"),
  btnPickTip: $("#btnPickTip"),
  tipText: $("#tipText"),
  newsList: $("#newsList"),
  contentList: $("#contentList"),
  btnRefreshNews: $("#btnRefreshNews"),
  btnRefreshContent: $("#btnRefreshContent"),
  statBundles: $("#statBundles"),
  statNumbers: $("#statNumbers"),
  hotNums: $("#hotNums"),
  coldNums: $("#coldNums"),
  searchInput: $("#searchInput"),
  searchBtn: $("#searchBtn"),
};

const STORAGE_KEY = "lotto_reco_v2";
const HISTORY_LIMIT = 10;
const SET_COUNT = 5;

const TIP_POOL = [
  "번호는 '전략'보다 '일관된 예산 관리'가 더 중요해요. 즐길 만큼만!",
  "연속수(예: 12,13,14)가 나와도 이상한 게 아니에요. 자연스러운 확률입니다.",
  "너무 인기 있는 조합(생일, 1~31 위주)은 당첨 시 상금이 쪼개질 가능성이 커요.",
  "세트 간 겹침을 줄이면 '커버 범위'가 넓어져요. (예: 5세트 모두 다른 숫자 비중 ↑)",
  "제외 번호는 과하게 넣지 마세요. 선택 폭이 좁아질수록 조합 다양성이 줄어요.",
  "번호를 기록해두면 '내가 자주 뽑는 패턴'을 확인할 수 있어요. 패턴을 깨는 것도 한 방법!",
  "보너스 번호도 1~45에서 동일 확률로 나옵니다. 특정 구간이 유리하지 않아요.",
];

const NEWS_POOL = [
  { title: "로또 구매 전, 예산부터 정하는 습관", desc: "과몰입 방지 체크리스트로 즐겁게!", meta: "생활" },
  { title: "자주 나오는 숫자? 통계 해석 주의", desc: "표본이 작으면 착시가 생길 수 있어요.", meta: "데이터" },
  { title: "자동 vs 반자동 vs 수동, 무엇이 좋을까", desc: "장단점 비교: 시간/재미/패턴 편향.", meta: "가이드" },
  { title: "보너스 번호의 의미와 2등 조건", desc: "6개 일치 + 보너스 일치 = 2등", meta: "규칙" },
  { title: "연속수 조합은 피해야 할까?", desc: "희귀해 보여도 실제로는 충분히 가능해요.", meta: "확률" },
  { title: "당첨 후 해야 할 일 5가지", desc: "분실 방지, 세금, 보관 등 현실 체크.", meta: "체크" },
];

const CONTENT_POOL = [
  { title: "초보자를 위한 로또 용어 정리", desc: "1등~5등, 보너스, 당첨금, 이월 등 핵심만." },
  { title: "숫자 선택 편향(생일/기념일) 피하기", desc: "1~31만 고르면 특정 구간이 비게 돼요." },
  { title: "내 기록 기반 '핫/콜드' 숫자 보기", desc: "이 페이지 우측 '내 기록 통계'에서 확인!" },
  { title: "제외 번호 기능 활용법", desc: "싫은 숫자나 자주 겹치는 숫자를 가볍게 빼보세요." },
  { title: "세트 간 중복 줄이는 팁", desc: "여러 장 산다면 '서로 다른 숫자' 비중을 늘려보세요." },
];

function showToast(message) {
  els.toast.textContent = message;
  window.clearTimeout(showToast._t);
  showToast._t = window.setTimeout(() => {
    if (els.toast.textContent === message) els.toast.textContent = "";
  }, 1800);
}

function parseExclude(raw) {
  const nums = String(raw || "")
    .split(/[, ]+/)
    .map((v) => v.trim())
    .filter(Boolean)
    .map((v) => Number(v))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 45);
  return Array.from(new Set(nums)).sort((a, b) => a - b);
}

function pickMany(arr, n) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(n, copy.length));
}

function loadState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return {
      exclude: Array.isArray(parsed.exclude) ? parsed.exclude : [],
      history: Array.isArray(parsed.history) ? parsed.history : [],
      current: Array.isArray(parsed.current) ? parsed.current : null,
    };
  } catch {
    return { exclude: [], history: [], current: null };
  }
}

function saveState(next) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

let state = loadState();

function numberColorGroup(n) {
  if (n <= 10) return 0;
  if (n <= 20) return 1;
  if (n <= 30) return 2;
  if (n <= 40) return 3;
  return 4;
}

function renderSets(sets) {
  els.sets.innerHTML = "";
  if (!Array.isArray(sets) || sets.length === 0) return;

  sets.forEach((set, setIdx) => {
    const row = document.createElement("div");
    row.className = "setRow";

    const label = document.createElement("div");
    label.className = "setLabel";
    label.textContent = `${setIdx + 1}세트`;

    const balls = document.createElement("div");
    balls.className = "setBalls";

    const nums = Array.isArray(set?.nums) ? set.nums : [];
    const bonus = set?.bonus;

    nums.forEach((n, idx) => {
      const d = document.createElement("div");
      d.className = "ball";
      d.dataset.r = String(numberColorGroup(n));
      d.style.animationDelay = `${(setIdx * 7 + idx) * 28}ms`;
      d.textContent = String(n);
      balls.appendChild(d);
    });

    const sep = document.createElement("span");
    sep.className = "bonusSep";
    sep.textContent = "+";
    balls.appendChild(sep);

    const b = document.createElement("div");
    b.className = "ball bonus";
    b.dataset.r = String(numberColorGroup(bonus));
    b.style.animationDelay = `${(setIdx * 7 + 6) * 28}ms`;
    b.textContent = String(bonus);
    balls.appendChild(b);

    row.append(label, balls);
    els.sets.appendChild(row);
  });
}

function toLine(nums) {
  return nums.slice().sort((a, b) => a - b).join(", ");
}

function setToLine(set) {
  return `${toLine(set.nums)} + 보너스 ${set.bonus}`;
}

function bundleToText(sets) {
  return sets
    .map((s, i) => `${i + 1}) ${setToLine(s)}`)
    .join("\n");
}

function flattenNumbersFromBundle(bundle) {
  const out = [];
  if (!Array.isArray(bundle)) return out;
  bundle.forEach((set) => {
    if (Array.isArray(set?.nums)) out.push(...set.nums);
    if (Number.isInteger(set?.bonus)) out.push(set.bonus);
  });
  return out;
}

function canGenerateWithExclude(exclude) {
  // 6개 + 보너스 1개 = 7개 필요
  return 45 - exclude.length >= 7;
}

function generateSet(exclude) {
  if (!canGenerateWithExclude(exclude)) {
    throw new Error("제외 번호가 너무 많아요. (최소 7개는 남아야 합니다)");
  }

  const available = [];
  const blocked = new Set(exclude);
  for (let i = 1; i <= 45; i++) {
    if (!blocked.has(i)) available.push(i);
  }

  // Fisher-Yates shuffle
  for (let i = available.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [available[i], available[j]] = [available[j], available[i]];
  }

  const nums = available.slice(0, 6).sort((a, b) => a - b);
  const bonus = available[6];
  return { nums, bonus };
}

function generateBundle(exclude) {
  const sets = [];
  for (let i = 0; i < SET_COUNT; i++) sets.push(generateSet(exclude));
  return sets;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // fallback
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  }
}

function renderHistory() {
  els.history.innerHTML = "";
  const items = state.history || [];

  items.forEach((entry, idx) => {
    const li = document.createElement("li");
    const left = document.createElement("div");
    const right = document.createElement("div");
    right.className = "mini";

    const code = document.createElement("code");
    code.textContent = bundleToText(entry).replace(/\n/g, " / ");
    left.appendChild(code);

    const btnUse = document.createElement("button");
    btnUse.type = "button";
    btnUse.className = "btn";
    btnUse.textContent = "사용";
    btnUse.addEventListener("click", () => {
      state.current = entry;
      saveState(state);
      syncUI();
      showToast("이 번호로 설정했어요.");
    });

    const btnCopy = document.createElement("button");
    btnCopy.type = "button";
    btnCopy.className = "btn";
    btnCopy.textContent = "복사";
    btnCopy.addEventListener("click", async () => {
      const ok = await copyText(bundleToText(entry));
      showToast(ok ? "복사했어요." : "복사에 실패했어요.");
    });

    const btnDel = document.createElement("button");
    btnDel.type = "button";
    btnDel.className = "btn danger";
    btnDel.textContent = "삭제";
    btnDel.addEventListener("click", () => {
      state.history.splice(idx, 1);
      saveState(state);
      syncUI();
    });

    right.append(btnUse, btnCopy, btnDel);
    li.append(left, right);
    els.history.appendChild(li);
  });

  els.btnClearHistory.disabled = items.length === 0;
}

function renderExcludePills() {
  els.excludePills.innerHTML = "";
  const ex = state.exclude || [];
  if (ex.length === 0) return;

  ex.forEach((n) => {
    const pill = document.createElement("span");
    pill.className = "pill";
    pill.textContent = String(n);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.setAttribute("aria-label", `${n} 제외 해제`);
    btn.textContent = "×";
    btn.addEventListener("click", () => {
      state.exclude = state.exclude.filter((x) => x !== n);
      saveState(state);
      syncUI();
    });

    pill.appendChild(btn);
    els.excludePills.appendChild(pill);
  });
}

function pushHistory(nums) {
  const text = bundleToText(nums);
  state.history = (state.history || []).filter((h) => bundleToText(h) !== text);
  state.history.unshift(nums);
  state.history = state.history.slice(0, HISTORY_LIMIT);
}

function computeStats() {
  const bundles = state.history || [];
  const freq = new Map();
  let totalNums = 0;

  bundles.forEach((bundle) => {
    const flat = flattenNumbersFromBundle(bundle);
    flat.forEach((n) => {
      totalNums += 1;
      freq.set(n, (freq.get(n) || 0) + 1);
    });
  });

  // include numbers that never appeared so cold list can show meaningful values
  for (let n = 1; n <= 45; n++) if (!freq.has(n)) freq.set(n, 0);

  const sorted = Array.from(freq.entries()).sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  const hot = sorted.slice(0, 8);
  const cold = sorted.slice(-8).sort((a, b) => a[1] - b[1] || a[0] - b[0]);

  return { bundleCount: bundles.length, totalNums, hot, cold };
}

function renderNumPills(targetEl, entries) {
  if (!targetEl) return;
  targetEl.innerHTML = "";
  entries.forEach(([n, c]) => {
    const pill = document.createElement("span");
    pill.className = "numPill";
    pill.textContent = String(n);
    const small = document.createElement("small");
    small.textContent = `${c}회`;
    pill.appendChild(small);
    targetEl.appendChild(pill);
  });
}

function syncPortalWidgets() {
  // Tip
  if (els.tipText && !els.tipText.textContent) {
    els.tipText.textContent = TIP_POOL[Math.floor(Math.random() * TIP_POOL.length)];
  }

  // News & content (sample)
  if (els.newsList && els.newsList.children.length === 0) {
    renderNews();
  }
  if (els.contentList && els.contentList.children.length === 0) {
    renderContent();
  }

  // Stats
  const st = computeStats();
  if (els.statBundles) els.statBundles.textContent = String(st.bundleCount);
  if (els.statNumbers) els.statNumbers.textContent = String(st.totalNums);
  renderNumPills(els.hotNums, st.hot);
  renderNumPills(els.coldNums, st.cold);

  // Sidebar buttons
  const hasCurrent = Array.isArray(state.current) && state.current.length === SET_COUNT;
  if (els.btnCopyAll) els.btnCopyAll.disabled = !hasCurrent;
}

function renderNews() {
  if (!els.newsList) return;
  els.newsList.innerHTML = "";
  const picked = pickMany(NEWS_POOL, 5);
  picked.forEach((n) => {
    const li = document.createElement("li");
    li.className = "listItem";
    const left = document.createElement("div");
    left.className = "itemLeft";
    const thumb = document.createElement("div");
    thumb.className = "thumb";
    thumb.dataset.theme = "news";
    const right = document.createElement("div");
    right.className = "itemMeta";
    right.textContent = n.meta;
    const t = document.createElement("div");
    t.className = "itemTitle";
    t.textContent = n.title;
    left.append(thumb, t);
    li.append(left, right);
    els.newsList.appendChild(li);
  });
}

function renderContent() {
  if (!els.contentList) return;
  els.contentList.innerHTML = "";
  const picked = pickMany(CONTENT_POOL, 5);
  picked.forEach((c) => {
    const li = document.createElement("li");
    li.className = "listItem";
    const left = document.createElement("div");
    left.className = "itemLeft";
    const thumb = document.createElement("div");
    thumb.className = "thumb";
    thumb.dataset.theme = "content";
    const t = document.createElement("div");
    t.className = "itemTitle";
    t.textContent = c.title;
    left.append(thumb, t);
    li.append(left);
    els.contentList.appendChild(li);
  });
}

function syncButtons() {
  const hasCurrent = Array.isArray(state.current) && state.current.length === SET_COUNT;
  els.btnCopy.disabled = !hasCurrent;
  els.btnReroll.disabled = !hasCurrent;

  // 제외 번호가 너무 많으면 생성 비활성화
  const ok = canGenerateWithExclude(state.exclude || []);
  els.btnGenerate.disabled = !ok;
  if (!ok) {
    els.btnGenerate.title = "제외 번호가 너무 많아 생성할 수 없어요.";
  } else {
    els.btnGenerate.title = "";
  }
}

function syncUI() {
  renderSets(state.current);
  renderHistory();
  renderExcludePills();
  els.excludeInput.value = (state.exclude || []).join(", ");
  syncButtons();
  syncPortalWidgets();
}

function doGenerate() {
  const bundle = generateBundle(state.exclude || []);
  state.current = bundle;
  pushHistory(bundle);
  saveState(state);
  syncUI();
}

els.btnGenerate.addEventListener("click", () => {
  try {
    doGenerate();
    showToast("새 번호를 추천했어요.");
  } catch (e) {
    showToast(e?.message || "생성에 실패했어요.");
  }
});

els.btnReroll.addEventListener("click", () => {
  try {
    doGenerate();
    showToast("다시 뽑았어요.");
  } catch (e) {
    showToast(e?.message || "생성에 실패했어요.");
  }
});

els.btnCopy.addEventListener("click", async () => {
  if (!state.current) return;
  const ok = await copyText(bundleToText(state.current));
  showToast(ok ? "복사했어요." : "복사에 실패했어요.");
});

els.btnQuickGenerate?.addEventListener("click", () => {
  try {
    doGenerate();
    showToast("빠르게 추천했어요.");
  } catch (e) {
    showToast(e?.message || "생성에 실패했어요.");
  }
});

els.btnCopyAll?.addEventListener("click", async () => {
  if (!state.current) return;
  const ok = await copyText(bundleToText(state.current));
  showToast(ok ? "전체를 복사했어요." : "복사에 실패했어요.");
});

els.btnPickTip?.addEventListener("click", () => {
  if (!els.tipText) return;
  els.tipText.textContent = TIP_POOL[Math.floor(Math.random() * TIP_POOL.length)];
});

els.btnRefreshNews?.addEventListener("click", () => {
  renderNews();
  showToast("뉴스를 새로 골랐어요.");
});

els.btnRefreshContent?.addEventListener("click", () => {
  renderContent();
  showToast("콘텐츠를 새로 골랐어요.");
});

els.btnClearHistory.addEventListener("click", () => {
  state.history = [];
  saveState(state);
  syncUI();
  showToast("기록을 삭제했어요.");
});

els.btnApplyExclude.addEventListener("click", () => {
  const next = parseExclude(els.excludeInput.value);
  if (!canGenerateWithExclude(next)) {
    showToast("제외 번호가 너무 많아요. 최소 7개는 남아야 해요.");
    return;
  }
  state.exclude = next;
  saveState(state);
  syncUI();
  showToast("제외 번호를 적용했어요.");
});

els.excludeInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    els.btnApplyExclude.click();
  }
});

// Search (local)
document.querySelector(".search")?.addEventListener("submit", () => {
  const q = String(els.searchInput?.value || "").trim();
  if (!q) return;
  showToast(`"${q}" (샘플 검색) · 아래 콘텐츠에서 확인해보세요`);
  // Light highlight: scroll to news
  document.querySelector("#news")?.scrollIntoView({ behavior: "smooth", block: "start" });
});

window.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey) {
    // input에 포커스가 있으면 제외 적용 우선
    const active = document.activeElement;
    if (active === els.excludeInput) return;
    if (active === els.searchInput) return;
    if (!els.btnGenerate.disabled) els.btnGenerate.click();
  }
});

// 초기: 저장된 current가 없으면 한번 생성해두기
if (!Array.isArray(state.current) || state.current.length !== SET_COUNT) {
  try {
    state.current = generateBundle(state.exclude || []);
    pushHistory(state.current);
    saveState(state);
  } catch {
    // ignore
  }
}

syncUI();
