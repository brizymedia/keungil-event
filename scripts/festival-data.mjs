/**
 * 축제 · 행사 소식 — 자료 읽기 (festival-plan.mjs · blog-check.mjs · build-blog.mjs 가 같이 쓴다)
 * ─────────────────────────────────────────────────────────────
 * 자료: 행사판(brizymedia/haengsa-board) 의 site/data/events.json 중 kind:'festival'.
 *       한국관광공사 TourAPI(행사 · 공연 · 축제, contentTypeId=15)를 형님 PC 가 매일 05시에 모아 올린다.
 *       공공데이터포털이 해외 IP 를 막아 클라우드에서는 TourAPI 를 직접 부를 수 없다 — 그래서 이 파일을 읽는다.
 * 축제 이름 · 기간 · 장소는 이 자료에 있는 그대로만 쓴다(검사기가 글자 그대로 대조한다).
 */
import { readFileSync } from 'node:fs';

export const 자료주소 = 'https://raw.githubusercontent.com/brizymedia/haengsa-board/main/site/data/events.json';

/** 블로그에 쓰는 시 · 도 (TourAPI 주소에서 행사판이 판정한 region 값). 통합 뒤 광주 주소도 '전남' 으로 들어온다 */
export const 대상시도 = ['전남', '광주', '경남', '전북'];

/** 우리 서비스 지역(_blog/regions.json) — 주소에 이 말이 있으면 그 지역 글로 이어 준다 */
const 우리지역표 = [
  ['gwangju', /전남광주통합특별시\s*(동구|서구|남구|북구|광산구)|광주광역시/],
  ['gwangyang', /광양시/], ['suncheon', /순천시/], ['yeosu', /여수시/], ['goheung', /고흥군/],
  ['hadong', /하동군/], ['namwon', /남원시/], ['jinju', /진주시/], ['tongyeong', /통영시/],
];
export function 우리지역(주소) {
  const hit = 우리지역표.find(([, 식]) => 식.test(String(주소 || '')));
  return hit ? hit[0] : null;
}

export const 한국오늘 = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
export const 날수 = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);   // a → b 며칠
export const 날짜더하기 = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);

/** 'YYYY-MM-DD' → { 월, 일 } */
export const 월일 = (d) => { const m = String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? { 년: +m[1], 월: +m[2], 일: +m[3] } : null; };

/** 글에 넣는 축제 정보 칸 — 자료의 이 다섯 값만 옮긴다 */
export const 글칸 = (x) => ({ uid: x.uid, title: x.title, start: x.start_date, end: x.end_date, place: x.place, url: x.url });

/** 자료 읽기 — 파일 경로 또는 https 주소. 실패하면 throw */
export async function 축제자료읽기(곳 = process.env.FESTIVAL_DATA || 자료주소) {
  let 원본;
  if (/^https?:\/\//.test(곳)) {
    const r = await fetch(곳 + (곳.includes('?') ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error(`축제 자료 HTTP ${r.status} — ${곳}`);
    원본 = await r.json();
  } else {
    원본 = JSON.parse(readFileSync(곳, 'utf8'));
  }
  const 목록 = (원본.items || []).filter((x) => x.kind === 'festival' && x.uid && x.title && x.start_date && x.end_date);
  return { 시각: 원본.generated_at || '', 곳, 표: new Map(목록.map((x) => [x.uid, x])), 목록 };
}
