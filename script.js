// ===== Supabase client (anon/publishable key — protected by RLS) =====
// UMD build loaded via <script> exposes window.supabase.createClient
const { createClient } = window.supabase || {};
const SUPABASE_URL = "https://kpqlemjlmncgyskrjkar.supabase.co";
const SUPABASE_KEY = "sb_publishable_Ko35ma_t4sKEDN0RYXgycA_sehC05Jo";
const db = createClient ? createClient(SUPABASE_URL, SUPABASE_KEY) : null;

// ===== Express API (optional, configurable) =====
// Set window.HANGANG_API_BASE (e.g. "http://127.0.0.1:3000") BEFORE this
// script loads to route all data/click/registration through the Express
// API instead of Supabase. When set, API errors are surfaced (never hidden
// as success) and FALLBACK data is NOT used as a silent substitute.
const API_BASE = (window.HANGANG_API_BASE || "").replace(/\/+$/, "");
async function fetchJSON(url, opts) {
  const r = await fetch(url, opts);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    const err = new Error((body && body.error) || "HTTP " + r.status);
    err.status = r.status;
    err.body = body;
    throw err;
  }
  return body;
}
function showLoadError(scope) {
  const el = document.getElementById("cards");
  if (el) el.innerHTML = `<p class="card-desc" role="alert">${scope} 데이터를 불러올 수 없습니다. 잠시 후 다시 시도해 주세요.</p>`;
}

// ===== Presentation: SVG illustrations keyed by programs.illustration_key =====
const illustrations = {
  music: `<svg viewBox="0 0 300 160" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false"><g fill="#1c69d4"><rect x="92" y="80" width="14" height="42" rx="3"/><rect x="116" y="60" width="14" height="62" rx="3"/><rect x="140" y="40" width="14" height="82" rx="3"/><rect x="164" y="64" width="14" height="58" rx="3"/><rect x="188" y="52" width="14" height="70" rx="3"/><rect x="212" y="84" width="14" height="38" rx="3"/></g><line x1="82" y1="128" x2="236" y2="128" stroke="rgba(28,105,212,0.3)" stroke-width="1.5"/></svg>`,
  art: `<svg viewBox="0 0 300 160" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false"><g stroke="#1c69d4" stroke-width="2.5" stroke-linecap="round" fill="none"><line x1="150" y1="46" x2="150" y2="24"/><line x1="150" y1="114" x2="150" y2="136"/><line x1="110" y1="80" x2="88" y2="80"/><line x1="190" y1="80" x2="212" y2="80"/><line x1="122" y1="52" x2="106" y2="36"/><line x1="178" y1="52" x2="194" y2="36"/><line x1="122" y1="108" x2="106" y2="124"/><line x1="178" y1="108" x2="194" y2="124"/></g><circle cx="150" cy="80" r="12" fill="#1c69d4"/><circle cx="212" cy="80" r="4" fill="rgba(28,105,212,0.55)"/><circle cx="88" cy="80" r="3" fill="rgba(28,105,212,0.4)"/></svg>`,
  food: `<svg viewBox="0 0 300 160" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false"><g stroke="#1c69d4" stroke-width="2.5" fill="none" stroke-linecap="round"><path d="M126 58 q-6 -12 2 -22 q8 -10 0 -20"/><path d="M150 58 q-6 -12 2 -22 q8 -10 0 -20"/><path d="M174 58 q-6 -12 2 -22 q8 -10 0 -20"/></g><path d="M96 86 q54 50 108 0" fill="rgba(28,105,212,0.15)" stroke="#1c69d4" stroke-width="3" stroke-linecap="round"/><line x1="88" y1="86" x2="212" y2="86" stroke="#1c69d4" stroke-width="3" stroke-linecap="round"/><line x1="132" y1="118" x2="168" y2="118" stroke="#1c69d4" stroke-width="3" stroke-linecap="round"/></svg>`,
};

// ===== Fallback (DB-shaped) when Supabase is unreachable =====
const FALLBACK = {
  programs: [
    { tag: "음악", title: "메인 콘서트", description: "국내외 아티스트가 함께하는 화려한 개막 공연. 한강 밤하늘을 수놓는 라이브 라인업을 만나보세요.", illustration_key: "music", featured: false, sort_order: 1 },
    { tag: "예술", title: "미디어 아트 전시", description: "빛과 소리가 어우러진 몰입형 미디어 아트 설치작품들을 한강 위에서 감상하는 특별한 경험.", illustration_key: "art", featured: true, sort_order: 2 },
    { tag: "미식", title: "푸드 마켓", description: "전국 각지의 맛집이 한자리에 모인 푸드 마켓에서 다양한 미식과 수제 음료를 즐겨보세요.", illustration_key: "food", featured: false, sort_order: 3 },
  ],
  artists: [
    { name: "이클립스", genre: "ROCK", sort_order: 1 },
    { name: "루나", genre: "POP", sort_order: 2 },
    { name: "미드나잇", genre: "JAZZ", sort_order: 3 },
    { name: "오로라", genre: "EDM", sort_order: 4 },
    { name: "솔라", genre: "ACOUSTIC", sort_order: 5 },
    { name: "코스모스", genre: "HIPHOP", sort_order: 6 },
    { name: "스텔라", genre: "R&B", sort_order: 7 },
    { name: "네온", genre: "INDIE", sort_order: 8 },
  ],
  schedule: [
    { day_label: "DAY 1", date_label: "6월 15일 (월)", items: [
      { start_time: "14:00", name: "축제 개막식", place: "메인 스테이지", stage: "MAIN" },
      { start_time: "15:00", name: "미디어 아트 전시 오픈", place: "아트존", stage: "ART" },
      { start_time: "18:00", name: "인디 밴드 공연", place: "서브 스테이지", stage: "SUB" },
      { start_time: "20:00", name: "개막 메인 콘서트", place: "메인 스테이지", stage: "MAIN" },
    ]},
    { day_label: "DAY 2", date_label: "6월 16일 (화)", items: [
      { start_time: "14:00", name: "푸드 마켓 오픈", place: "푸드존", stage: "FOOD" },
      { start_time: "16:00", name: "가족 체험 프로그램", place: "체험존", stage: "FAMILY" },
      { start_time: "19:00", name: "재즈 나이트", place: "서브 스테이지", stage: "SUB" },
      { start_time: "20:30", name: "히트곡 라이브", place: "메인 스테이지", stage: "MAIN" },
    ]},
    { day_label: "DAY 3", date_label: "6월 17일 (수)", items: [
      { start_time: "14:00", name: "아티스트 토크 콘서트", place: "아트존", stage: "ART" },
      { start_time: "17:00", name: "DJ 파티", place: "서브 스테이지", stage: "SUB" },
      { start_time: "19:30", name: "K-POP 스페셜 무대", place: "메인 스테이지", stage: "MAIN" },
      { start_time: "21:00", name: "야간 드론쇼", place: "한강 상공", stage: "SPECIAL" },
    ]},
    { day_label: "DAY 4", date_label: "6월 18일 (목)", items: [
      { start_time: "15:00", name: "버스킹 공연", place: "잔디광장", stage: "SUB" },
      { start_time: "18:00", name: "푸드 마켓 마지막 날", place: "푸드존", stage: "FOOD" },
      { start_time: "20:00", name: "폐막 메인 콘서트", place: "메인 스테이지", stage: "MAIN" },
      { start_time: "22:00", name: "대형 불꽃놀이 피날레", place: "한강 상공", stage: "FINALE" },
    ]},
  ],
};

// ===== DOM refs =====
const cardsContainer = document.getElementById("cards");
const scheduleTabs = document.getElementById("scheduleTabs");
const scheduleContent = document.getElementById("scheduleContent");
const lineupContainer = document.getElementById("lineup");

// ===== Render =====
function renderPrograms(programs) {
  programs.forEach((program) => {
    const card = document.createElement("article");
    card.className = "card" + (program.featured ? " card-featured" : "");
    card.setAttribute("tabindex", "0");
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `${program.title} 상세 보기`);
    card.innerHTML = `
      <div class="card-illustration">${illustrations[program.illustration_key] || ""}</div>
      <div class="card-body">
        <span class="card-tag">${program.tag}</span>
        <h3 class="card-title">${program.title}</h3>
        <p class="card-desc">${program.description || ""}</p>
        <div class="card-foot">
          <span class="card-link">자세히 보기</span>
          <span class="card-views" data-program-id="${program.id || ""}" aria-label="클릭수">조회 —</span>
        </div>
      </div>
    `;
    const open = () => {
      openModal(program.title, `${program.title}의 상세 정보와 타임테이블은 5월 중 공개됩니다. 기대해 주세요!`);
      recordClick(program);
    };
    card.addEventListener("click", open);
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
    });
    cardsContainer.appendChild(card);
  });
}

// 카드 클릭을 DB에 기록(익명 INSERT) + 화면 카운트 즉시 반영
async function recordClick(program) {
  if (!program.id) return; // 폴백 데이터(DB id 없음)는 기록하지 않음
  if (API_BASE) {
    try {
      const j = await fetchJSON(`${API_BASE}/api/clicks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ program_id: program.id }),
      });
      const el = document.querySelector(`.card-views[data-program-id="${program.id}"]`);
      if (el) {
        const n = Number(j.clicks) || 0;
        el.dataset.count = n;
        el.textContent = `조회 ${n.toLocaleString()}`;
      }
    } catch (e) {
      // Surface the error; do not pretend success.
      console.warn("클릭 로그 실패:", e.message);
    }
    return;
  }
  db.from("program_clicks")
    .insert({ program_id: program.id })
    .then(({ error }) => {
      if (error) {
        console.warn("클릭 로그 실패:", error.message);
        return;
      }
      const el = document.querySelector(`.card-views[data-program-id="${program.id}"]`);
      if (el) {
        const n = (parseInt(el.dataset.count || "0", 10) || 0) + 1;
        el.dataset.count = n;
        el.textContent = `조회 ${n.toLocaleString()}`;
      }
    })
    .catch((e) => console.warn("클릭 로그 오류:", e));
}

// 사전 등록자 수 조회(뷰) → CTA 표시
async function loadRegistrationCount() {
  const el = document.getElementById("regCount");
  if (!el) return;
  if (API_BASE) {
    try {
      const s = await fetchJSON(`${API_BASE}/api/stats`);
      el.textContent = Number(s.registered || 0).toLocaleString();
    } catch (e) {
      console.warn("등록자 수 조회 실패:", e.message);
      el.textContent = "—"; // not success
    }
    return;
  }
  try {
    const { data, error } = await db.from("registration_count").select("registered");
    if (error) throw error;
    el.textContent = Number(data?.[0]?.registered || 0).toLocaleString();
  } catch (e) {
    console.warn("등록자 수 조회 실패:", e);
    el.textContent = "—";
  }
}

// 프로그램별 클릭수 조회(뷰) → 카드에 표시
async function loadClickCounts() {
  if (API_BASE) {
    try {
      const s = await fetchJSON(`${API_BASE}/api/stats`);
      const map = {};
      (s.clicks || []).forEach((r) => { map[r.program_id] = Number(r.clicks) || 0; });
      document.querySelectorAll(".card-views").forEach((el) => {
        const n = map[el.dataset.programId] || 0;
        el.dataset.count = n;
        el.textContent = `조회 ${n.toLocaleString()}`;
      });
    } catch (e) {
      console.warn("클릭수 조회 실패:", e.message);
      document.querySelectorAll(".card-views").forEach((el) => { el.textContent = "조회 —"; });
    }
    return;
  }
  try {
    const { data, error } = await db
      .from("program_click_counts")
      .select("program_id, clicks")
      .order("sort_order");
    if (error) throw error;
    const map = {};
    (data || []).forEach((r) => { map[r.program_id] = Number(r.clicks) || 0; });
    document.querySelectorAll(".card-views").forEach((el) => {
      const n = map[el.dataset.programId] || 0;
      el.dataset.count = n;
      el.textContent = `조회 ${n.toLocaleString()}`;
    });
  } catch (e) {
    console.warn("클릭수 조회 실패:", e);
    document.querySelectorAll(".card-views").forEach((el) => { el.textContent = "조회 —"; });
  }
}

function renderArtists(artists) {
  artists.forEach((artist) => {
    const card = document.createElement("div");
    card.className = "lineup-card";
    card.setAttribute("tabindex", "0");
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `${artist.name} (${artist.genre}) 아티스트 정보`);
    card.innerHTML = `
      <div class="lineup-avatar"><span aria-hidden="true">${artist.name.charAt(0)}</span></div>
      <div class="lineup-name">${artist.name}</div>
      <div class="lineup-genre">${artist.genre}</div>
    `;
    const open = () =>
      openModal(artist.name, `${artist.name} (${artist.genre})의 공연은 메인 스테이지에서 진행됩니다. 정확한 시간은 일정 탭을 확인하세요.`);
    card.addEventListener("click", open);
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
    });
    lineupContainer.appendChild(card);
  });
}

function renderSchedule(scheduleDays) {
  scheduleDays.forEach((day, idx) => {
    const tab = document.createElement("button");
    tab.className = "schedule-tab" + (idx === 0 ? " active" : "");
    tab.dataset.idx = idx;
    tab.textContent = day.day_label;
    tab.addEventListener("click", () => switchSchedule(idx));
    scheduleTabs.appendChild(tab);

    const dayDiv = document.createElement("div");
    dayDiv.className = "schedule-day" + (idx === 0 ? " active" : "");
    dayDiv.dataset.idx = idx;
    const items = day.items || [];
    dayDiv.innerHTML = `
      <h3 class="schedule-day-title">${day.date_label}</h3>
      ${items
        .map(
          (item) => `
        <div class="schedule-item">
          <span class="schedule-time">${item.start_time}</span>
          <div>
            <div class="schedule-name">${item.name}</div>
            <div class="schedule-place">${item.place || ""}</div>
          </div>
          <span class="schedule-stage">${item.stage}</span>
        </div>
      `
        )
        .join("")}
    `;
    scheduleContent.appendChild(dayDiv);
  });
}

function populateDaySelect(scheduleDays) {
  const sel = document.getElementById("preferredDay");
  if (!sel) return;
  scheduleDays.forEach((day) => {
    const opt = document.createElement("option");
    opt.value = day.id || "";
    opt.textContent = `${day.day_label} · ${day.date_label}`;
    sel.appendChild(opt);
  });
}

// ===== Load from Supabase (with fallback) =====
async function loadData() {
  let programs, artists, scheduleDays;
  if (API_BASE) {
    // Express API path. Errors are surfaced (no FALLBACK-as-success).
    try {
      [programs, artists, scheduleDays] = await Promise.all([
        fetchJSON(`${API_BASE}/api/programs`),
        fetchJSON(`${API_BASE}/api/artists`),
        fetchJSON(`${API_BASE}/api/schedule`),
      ]);
    } catch (err) {
      console.error("API 로드 실패:", err.message);
      showLoadError("프로그램");
      return;
    }
    renderPrograms(programs);
    loadClickCounts();
    loadRegistrationCount();
    renderArtists(artists);
    renderSchedule(scheduleDays);
    populateDaySelect(scheduleDays);
    initReveal();
    return;
  }
  try {
    const [p, a, d, i] = await Promise.all([
      db.from("programs").select("*").order("sort_order"),
      db.from("artists").select("*").order("sort_order"),
      db.from("schedule_days").select("*").order("sort_order"),
      db.from("schedule_items").select("*").order("sort_order"),
    ]);
    if (p.error || a.error || d.error || i.error) throw p.error || a.error || d.error || i.error;
    const itemsByDay = {};
    i.data.forEach((it) => {
      itemsByDay[it.day_id] = itemsByDay[it.day_id] || [];
      itemsByDay[it.day_id].push(it);
    });
    scheduleDays = d.data.map((day) => ({ ...day, items: itemsByDay[day.id] || [] }));
    programs = p.data;
    artists = a.data;
  } catch (err) {
    console.error("Supabase 로드 실패, 폴백 데이터 사용:", err);
    programs = FALLBACK.programs;
    artists = FALLBACK.artists;
    scheduleDays = FALLBACK.schedule;
  }
  renderPrograms(programs);
  loadClickCounts();
  loadRegistrationCount();
  renderArtists(artists);
  renderSchedule(scheduleDays);
  populateDaySelect(scheduleDays);
  initReveal();
}

function switchSchedule(idx) {
  document.querySelectorAll(".schedule-tab").forEach((t) => t.classList.remove("active"));
  document.querySelectorAll(".schedule-day").forEach((d) => d.classList.remove("active"));
  document.querySelector(`.schedule-tab[data-idx="${idx}"]`).classList.add("active");
  document.querySelector(`.schedule-day[data-idx="${idx}"]`).classList.add("active");
}

// ===== Mobile Menu =====
const menuToggle = document.getElementById("menuToggle");
const menu = document.getElementById("menu");
menuToggle.addEventListener("click", () => menu.classList.toggle("open"));
document.querySelectorAll(".menu a").forEach((link) => {
  link.addEventListener("click", () => menu.classList.remove("open"));
});

// ===== Header Scroll =====
const header = document.getElementById("header");
window.addEventListener("scroll", () => {
  if (window.scrollY > 60) header.classList.add("scrolled");
  else header.classList.remove("scrolled");
});

// ===== Stats Counter =====
const statNums = document.querySelectorAll(".stat-num");
let statsAnimated = false;
function animateStats() {
  if (statsAnimated) return;
  const statsTop = document.querySelector(".stats").offsetTop;
  if (window.scrollY + window.innerHeight < statsTop + 100) return;
  statsAnimated = true;
  statNums.forEach((el) => {
    const target = parseInt(el.dataset.target, 10);
    const duration = 1500;
    const start = performance.now();
    function update(now) {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.round(target * eased);
      if (progress < 1) requestAnimationFrame(update);
    }
    requestAnimationFrame(update);
  });
}
window.addEventListener("scroll", animateStats);
animateStats();

// ===== Countdown Badge =====
const countdownDay = document.getElementById("countdownDay");
const countdownBadge = document.getElementById("countdownBadge");
function getNextFestivalDate() {
  const now = new Date();
  const year = now.getFullYear();
  let target = new Date(year, 5, 15, 0, 0, 0);
  if (target < now) target = new Date(year + 1, 5, 15, 0, 0, 0);
  return target;
}
function updateCountdown() {
  const target = getNextFestivalDate();
  const days = Math.floor((target - new Date()) / (1000 * 60 * 60 * 24));
  if (days > 0) countdownDay.textContent = `D-${days}`;
  else if (days === 0) countdownDay.textContent = "D-DAY";
  else countdownDay.textContent = "D+" + Math.abs(days);
}
updateCountdown();
setInterval(updateCountdown, 1000 * 60 * 60);
countdownBadge.addEventListener("click", () => {
  openModal("축제 카운트다운", `한강빛축제가 곧 시작됩니다! 6월 15일, 여의도 한강공원에서 만나요.`);
});

// ===== Modal (info + registration) =====
const modalOverlay = document.getElementById("modalOverlay");
const modalTitle = document.getElementById("modalTitle");
const modalDesc = document.getElementById("modalDesc");
const modalClose = document.getElementById("modalClose");
const modalConfirm = document.getElementById("modalConfirm");
const registerForm = document.getElementById("registerForm");
const registerMsg = document.getElementById("registerMsg");
const registerSubmit = document.getElementById("registerSubmit");

function openModal(title, desc) {
  modalTitle.textContent = title;
  modalDesc.textContent = desc;
  modalDesc.hidden = false;
  modalConfirm.hidden = false;
  registerForm.hidden = true;
  registerMsg.textContent = "";
  registerMsg.className = "register-msg";
  modalOverlay.classList.add("open");
}

function openRegister() {
  modalTitle.textContent = "사전 등록";
  modalDesc.textContent = "입장은 무료, 사전 등록 시 우선 안내. 인원 제한이 있으니 미리 등록해 주세요.";
  modalDesc.hidden = false;
  modalConfirm.hidden = true;
  registerForm.hidden = false;
  registerMsg.textContent = "";
  registerMsg.className = "register-msg";
  modalOverlay.classList.add("open");
  setTimeout(() => registerForm.querySelector('input[name="name"]').focus(), 60);
}

function closeModal() {
  modalOverlay.classList.remove("open");
}

modalClose.addEventListener("click", closeModal);
modalConfirm.addEventListener("click", closeModal);
modalOverlay.addEventListener("click", (e) => {
  if (e.target === modalOverlay) closeModal();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeModal();
});

// Registration insert → Supabase
registerForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const fd = new FormData(registerForm);
  const payload = {
    name: (fd.get("name") || "").trim(),
    email: (fd.get("email") || "").trim(),
    phone: (fd.get("phone") || "").trim() || null,
    party_size: parseInt(fd.get("party_size"), 10) || 1,
    preferred_day_id: fd.get("preferred_day_id") || null,
  };
  registerMsg.textContent = "등록 중...";
  registerMsg.className = "register-msg loading";
  registerSubmit.disabled = true;
  if (API_BASE) {
    // Express API path. Errors are surfaced by status; no silent success.
    try {
      const r = await fetch(`${API_BASE}/api/registrations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const j = await r.json().catch(() => ({}));
      if (r.status === 409) {
        registerMsg.textContent = "이미 등록된 이메일입니다. 다른 이메일을 사용해 주세요.";
        registerMsg.className = "register-msg error";
      } else if (!r.ok) {
        registerMsg.textContent = j.error || "등록 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.";
        registerMsg.className = "register-msg error";
      } else {
        registerMsg.textContent = "사전 등록이 완료되었습니다. 입장 시 우선 안내를 제공합니다.";
        registerMsg.className = "register-msg success";
        registerForm.reset();
        loadRegistrationCount();
      }
    } catch (err) {
      registerMsg.textContent = "등록 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.";
      registerMsg.className = "register-msg error";
    } finally {
      registerSubmit.disabled = false;
    }
    return;
  }
  try {
    const { error } = await db.from("registrations").insert(payload);
    if (error) throw error;
    registerMsg.textContent = "사전 등록이 완료되었습니다. 입장 시 우선 안내를 제공합니다.";
    registerMsg.className = "register-msg success";
    registerForm.reset();
    loadRegistrationCount();
  } catch (err) {
    if (err && err.code === "23505") {
      registerMsg.textContent = "이미 등록된 이메일입니다. 다른 이메일을 사용해 주세요.";
    } else {
      registerMsg.textContent = "등록 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.";
    }
    registerMsg.className = "register-msg error";
  } finally {
    registerSubmit.disabled = false;
  }
});

// ===== CTA → registration =====
document.getElementById("heroBtn").addEventListener("click", openRegister);
document.getElementById("ctaBtn").addEventListener("click", openRegister);

// ===== Scroll Reveal (run after dynamic content is rendered) =====
function initReveal() {
  const revealTargets = [
    ".stats-inner", ".about-text", ".about-visual", ".programs .section-head", "#cards",
    ".schedule .section-head", ".schedule-tabs", ".schedule-content", ".lineup .section-head",
    "#lineup", ".location .section-head", ".location-grid", ".cta-box", ".footer-top",
  ];
  const revealEls = [];
  revealTargets.forEach((sel) => {
    document.querySelectorAll(sel).forEach((el) => {
      el.classList.add("reveal");
      revealEls.push(el);
    });
  });
  document.querySelectorAll(".about-text").forEach((el) => el.classList.add("reveal-left"));
  document.querySelectorAll(".about-visual").forEach((el) => el.classList.add("reveal-right"));
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("revealed");
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
  );
  revealEls.forEach((el) => revealObserver.observe(el));
}

// ===== Init =====
loadData();
