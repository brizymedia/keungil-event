/**
 * 축제 · 행사 소식 — 오늘 소개할 축제 고르기
 * ────────────────────────────────────────
 *   node scripts/festival-plan.mjs --data /tmp/haengsa-board/site/data/events.json   사람이 읽는 목록
 *   node scripts/festival-plan.mjs --data … --json                                    루틴이 읽는 JSON
 *   --n 2   몇 개 고를지 (기본 2)
 *   --data 를 빼면 행사판 주소(festival-data.mjs 의 자료주소)에서 받는다.
 *
 * 고르는 법 (_blog/FESTIVAL.md 1장)
 *   - 행사판 자료의 kind:'festival' 중 광주 · 전남 · 경남 · 전북(대상시도)
 *   - 아직 안 끝났고(끝나는 날 ≥ 오늘), 60일 안에 시작한다. 이미 시작했으면 3일 이상 남은 것만
 *   - 기간이 92일을 넘는 연중 사업(「○○ 방문의 해」 같은 것)은 뺀다
 *   - 이미 소개한 축제(같은 uid · 같은 시작일)는 뺀다
 *   - 우리 서비스 지역(광양 · 순천 · 여수 · 광주 …) 주소가 먼저, 그다음 전남 · 광주 → 경남 → 전북, 같으면 빨리 시작하는 순
 */
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { 글읽기 } from './build-blog.mjs';
import { 축제자료읽기, 대상시도, 우리지역, 한국오늘, 날수, 날짜더하기, 글칸 } from './festival-data.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const 인자 = process.argv.slice(2);
const 값 = (k) => { const i = 인자.indexOf(k); return i >= 0 ? 인자[i + 1] : undefined; };
const JSON출력 = 인자.includes('--json');
const 개수 = Number(값('--n')) || 2;

const 자료 = await 축제자료읽기(값('--data'));
const 오늘 = 한국오늘();
const 쓴것 = new Set(글읽기(ROOT).filter((p) => p.type === 'festival' && p.festival).map((p) => `${p.festival.uid}|${p.festival.start}`));

const 뺀것 = { 지역밖: 0, 끝남: 0, 먼미래: 0, 연중사업: 0, 거의끝: 0, 이미씀: 0 };
const 후보 = [];
for (const x of 자료.목록) {
  if (!대상시도.includes(x.region)) { 뺀것.지역밖++; continue; }
  if (x.end_date < 오늘) { 뺀것.끝남++; continue; }
  if (x.start_date > 날짜더하기(오늘, 60)) { 뺀것.먼미래++; continue; }
  if (날수(x.start_date, x.end_date) > 92) { 뺀것.연중사업++; continue; }
  if (x.start_date < 오늘 && 날수(오늘, x.end_date) < 3) { 뺀것.거의끝++; continue; }
  if (쓴것.has(`${x.uid}|${x.start_date}`)) { 뺀것.이미씀++; continue; }
  후보.push({ ...x, 우리: 우리지역(x.place) });
}
/* 우리 서비스 지역 → 본사(광양 · 순천)에 가까운 시도(전남 · 광주 → 경남 → 전북) → 빨리 시작하는 순 */
const 가까움 = { 전남: 1, 광주: 1, 경남: 2, 전북: 3 };
const 순위 = (x) => (x.우리 ? 0 : 가까움[x.region] || 9);
후보.sort((a, b) => 순위(a) - 순위(b) || (a.start_date < b.start_date ? -1 : a.start_date > b.start_date ? 1 : 0) || a.title.localeCompare(b.title));
const 고른것 = 후보.slice(0, 개수);

const 요약 = {
  오늘, 자료시각: 자료.시각, 자료: 자료.곳, 축제수: 자료.목록.length, 후보수: 후보.length, 뺀것,
  고른것: 고른것.map((x, i) => ({
    순서: i + 1, 시도: x.region, 우리지역: x.우리, 진행중: x.start_date <= 오늘,
    시작까지: 날수(오늘, x.start_date), 기간일수: 날수(x.start_date, x.end_date) + 1,
    topic: `축제:${x.uid}:${x.start_date}`,
    festival: 글칸(x),
  })),
  다음후보: 후보.slice(개수, 개수 + 5).map((x) => `${x.region} ${x.title} (${x.start_date}~${x.end_date})`),
};

if (JSON출력) { console.log(JSON.stringify(요약, null, 2)); process.exit(0); }
console.log(`${오늘} 축제 · 행사 소식 후보 ${후보.length}개 중 ${고른것.length}개 (자료 ${자료.시각}, 축제 ${자료.목록.length}건)`);
요약.고른것.forEach((c) => console.log(`${c.순서}. [${c.시도}${c.우리지역 ? ' · ' + c.우리지역 : ''}] ${c.festival.title} — ${c.festival.start} ~ ${c.festival.end}${c.진행중 ? ' (진행 중)' : ` (${c.시작까지}일 뒤 시작)`}\n   장소: ${c.festival.place}\n   topic: ${c.topic}`));
if (!고른것.length) console.log('오늘 소개할 축제가 없다 — 글을 쓰지 않고 끝낸다.');
console.log('뺀 것: ' + Object.entries(뺀것).map(([k, v]) => `${k} ${v}`).join(' · '));
if (요약.다음후보.length) console.log('다음 후보: ' + 요약.다음후보.join(' / '));
