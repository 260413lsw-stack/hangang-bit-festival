// ISOLATED TEST-ONLY mock store mirroring the Supabase schema
// (see festival/database.types.ts). No real DB, no network.
// Selected only when STORAGE_BACKEND=mock (see store/index.js). Production
// uses store/supabase.js; this module must never be used as a fallback.

const programs = [
  { id: "p1", tag: "음악", title: "메인 콘서트", description: "국내외 아티스트가 함께하는 화려한 개막 공연. 한강 밤하늘을 수놓는 라이브 라인업을 만나보세요.", illustration_key: "music", featured: false, sort_order: 1 },
  { id: "p2", tag: "예술", title: "미디어 아트 전시", description: "빛과 소리가 어우러진 몰입형 미디어 아트 설치작품들을 한강 위에서 감상하는 특별한 경험.", illustration_key: "art", featured: true, sort_order: 2 },
  { id: "p3", tag: "미식", title: "푸드 마켓", description: "전국 각지의 맛집이 한자리에 모인 푸드 마켓에서 다양한 미식과 수제 음료를 즐겨보세요.", illustration_key: "food", featured: false, sort_order: 3 },
];

const artists = [
  { id: "a1", name: "이클립스", genre: "ROCK", sort_order: 1 },
  { id: "a2", name: "루나", genre: "POP", sort_order: 2 },
  { id: "a3", name: "미드나잇", genre: "JAZZ", sort_order: 3 },
  { id: "a4", name: "오로라", genre: "EDM", sort_order: 4 },
  { id: "a5", name: "솔라", genre: "ACOUSTIC", sort_order: 5 },
  { id: "a6", name: "코스모스", genre: "HIPHOP", sort_order: 6 },
  { id: "a7", name: "스텔라", genre: "R&B", sort_order: 7 },
  { id: "a8", name: "네온", genre: "INDIE", sort_order: 8 },
];

const schedule = [
  { id: "d1", day_label: "DAY 1", date_label: "6월 15일 (월)", sort_order: 1, items: [
    { id: "i1", start_time: "14:00", name: "축제 개막식", place: "메인 스테이지", stage: "MAIN", sort_order: 1 },
    { id: "i2", start_time: "15:00", name: "미디어 아트 전시 오픈", place: "아트존", stage: "ART", sort_order: 2 },
    { id: "i3", start_time: "18:00", name: "인디 밴드 공연", place: "서브 스테이지", stage: "SUB", sort_order: 3 },
    { id: "i4", start_time: "20:00", name: "개막 메인 콘서트", place: "메인 스테이지", stage: "MAIN", sort_order: 4 },
  ]},
  { id: "d2", day_label: "DAY 2", date_label: "6월 16일 (화)", sort_order: 2, items: [
    { id: "i5", start_time: "14:00", name: "푸드 마켓 오픈", place: "푸드존", stage: "FOOD", sort_order: 1 },
    { id: "i6", start_time: "16:00", name: "가족 체험 프로그램", place: "체험존", stage: "FAMILY", sort_order: 2 },
    { id: "i7", start_time: "19:00", name: "재즈 나이트", place: "서브 스테이지", stage: "SUB", sort_order: 3 },
    { id: "i8", start_time: "20:30", name: "히트곡 라이브", place: "메인 스테이지", stage: "MAIN", sort_order: 4 },
  ]},
  { id: "d3", day_label: "DAY 3", date_label: "6월 17일 (수)", sort_order: 3, items: [
    { id: "i9", start_time: "14:00", name: "아티스트 토크 콘서트", place: "아트존", stage: "ART", sort_order: 1 },
    { id: "i10", start_time: "17:00", name: "DJ 파티", place: "서브 스테이지", stage: "SUB", sort_order: 2 },
    { id: "i11", start_time: "19:30", name: "K-POP 스페셜 무대", place: "메인 스테이지", stage: "MAIN", sort_order: 3 },
    { id: "i12", start_time: "21:00", name: "야간 드론쇼", place: "한강 상공", stage: "SPECIAL", sort_order: 4 },
  ]},
  { id: "d4", day_label: "DAY 4", date_label: "6월 18일 (목)", sort_order: 4, items: [
    { id: "i13", start_time: "15:00", name: "버스킹 공연", place: "잔디광장", stage: "SUB", sort_order: 1 },
    { id: "i14", start_time: "18:00", name: "푸드 마켓 마지막 날", place: "푸드존", stage: "FOOD", sort_order: 2 },
    { id: "i15", start_time: "20:00", name: "폐막 메인 콘서트", place: "메인 스테이지", stage: "MAIN", sort_order: 3 },
    { id: "i16", start_time: "22:00", name: "대형 불꽃놀이 피날레", place: "한강 상공", stage: "FINALE", sort_order: 4 },
  ]},
];

const registrations = []; // { id, name, email, phone, party_size, preferred_day_id, status, registered_at }
const clickCounts = { p1: 0, p2: 0, p3: 0 };

const byOrder = (a, b) => a.sort_order - b.sort_order;

function getPrograms() {
  return [...programs].sort(byOrder);
}
function getArtists() {
  return [...artists].sort(byOrder);
}
function getSchedule() {
  return schedule
    .map((d) => ({ ...d, items: [...d.items].sort(byOrder) }))
    .sort(byOrder);
}
function getRegistrationCount() {
  return registrations.filter((r) => r.status === "registered").length;
}
function getClickCounts() {
  return programs.map((p) => ({ program_id: p.id, clicks: clickCounts[p.id] || 0 }));
}
function addClick(program_id) {
  if (!programs.find((p) => p.id === program_id)) return null;
  clickCounts[program_id] = (clickCounts[program_id] || 0) + 1;
  return clickCounts[program_id];
}
function addRegistration({ name, email, phone, party_size, preferred_day_id }) {
  const exists = registrations.find(
    (r) => r.email.toLowerCase() === email.toLowerCase() && r.status === "registered"
  );
  if (exists) return { duplicate: true };
  const id = "r" + (registrations.length + 1);
  registrations.push({
    id,
    name,
    email,
    phone: phone || null,
    party_size,
    preferred_day_id: preferred_day_id || null,
    status: "registered",
    registered_at: new Date().toISOString(),
  });
  return { id };
}

module.exports = {
  getPrograms,
  getArtists,
  getSchedule,
  getRegistrationCount,
  getClickCounts,
  addClick,
  addRegistration,
};
