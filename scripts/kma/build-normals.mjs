/* 기상청 평년값 CSV(5종, CP949) → 앱 자료 파일 data/knormals.js 변환 (F1)
   사용법: node scripts/kma/build-normals.mjs <원자료 폴더> <출력 js>
   - 파일 구분: 4번째 줄 '검색구분'(연별/월별/계절별) + 6번째 줄 '기간' 뒤 토큰(01월·08월·여름·겨울)
   - 헤더는 '지점명,'으로 시작하는 줄. 평균기온/강수량 열만 쓴다. 값은 trim, 빈칸 null.
   - 지점 id는 CSV의 지점번호 = stations.json의 id. stations.json에 없는 지점은 좌표 없음 목록으로 보고.
   - t_range=t_aug−t_jan, p_conc=p_summer÷p_year×100 (둘 다 소수 1자리). skip:[115,782](울릉도·성판악, 원자료는 유지). */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const [,, dirArg, outArg] = process.argv;
if (!dirArg || !outArg) { console.error('usage: node scripts/kma/build-normals.mjs <src dir> <out js>'); process.exit(2); }
const DIR = path.resolve(dirArg);
const OUT = path.resolve(outArg);
const dec = new TextDecoder('euc-kr');

/* ── 지점 좌표(이 스크립트 옆의 stations.json) ── */
const HERE = path.dirname(fileURLToPath(import.meta.url));
const stJson = JSON.parse(fs.readFileSync(path.join(HERE, 'stations.json'), 'utf8'));
const stById = new Map(stJson.stations.map(s => [Number(s.id), s]));

/* ── CSV 분류 ── */
function classify(text) {
  const L = text.split(/\r?\n/);
  const kindLine = (L[3] || '');           // 4번째 줄 검색구분
  const periodLine = (L[5] || '');         // 6번째 줄 기간
  const kind = /연별평년값/.test(kindLine) ? 'year' : /월별평년값/.test(kindLine) ? 'month' : /계절별평년값/.test(kindLine) ? 'season' : null;
  if (!kind) return null;
  const tok = /1991~2020년\s*(\S+)?/.exec(periodLine.replace(/^.*기간\s*:\s*/, ''));
  const per = tok && tok[1] ? tok[1].trim() : '';
  if (kind === 'year') return 'year';
  if (kind === 'month' && per === '01월') return 'jan';
  if (kind === 'month' && per === '08월') return 'aug';
  if (kind === 'season' && per === '여름') return 'summer';
  if (kind === 'season' && per === '겨울') return 'winter';
  return null;
}
function parseTable(text) {
  const L = text.split(/\r?\n/);
  const h = L.findIndex(r => r.startsWith('지점명,'));
  if (h < 0) return null;
  const cols = L[h].split(',').map(s => s.trim());
  const iName = cols.indexOf('지점명');
  const iId = cols.findIndex(c => c.startsWith('지점번호'));
  const iT = cols.findIndex(c => c.startsWith('평균기온'));
  const iP = cols.findIndex(c => c.startsWith('강수량'));
  if (iId < 0 || iT < 0 || iP < 0) return null;
  const rows = [];
  for (let i = h + 1; i < L.length; i++) {
    const line = L[i]; if (!line || !line.trim()) continue;
    const c = line.split(',');
    const id = Number(String(c[iId] || '').trim());
    if (!Number.isFinite(id) || id <= 0) continue;
    const num = k => { const v = String(c[k] == null ? '' : c[k]).trim(); if (v === '' || v === '-') return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
    rows.push({ id, name: String(c[iName] || '').trim(), t: num(iT), p: num(iP) });
  }
  return rows;
}

const srcFiles = fs.readdirSync(DIR).filter(f => /^STCS_.*\.csv$/i.test(f)).sort();
const data = {};   // id → {name, t_year, ...}
let classified = 0;
for (const f of srcFiles) {
  const text = dec.decode(fs.readFileSync(path.join(DIR, f)));
  const cls = classify(text);
  if (!cls) { console.log('분류 실패(건너뜀):', f); continue; }
  classified++;
  const rows = parseTable(text);
  if (!rows) { console.log('테이블 없음:', f); continue; }
  for (const r of rows) {
    if (!data[r.id]) data[r.id] = { name: r.name };
    data[r.id].name = data[r.id].name || r.name;
    if (cls === 'year') { data[r.id].t_year = r.t; data[r.id].p_year = r.p; }
    if (cls === 'jan') data[r.id].t_jan = r.t;
    if (cls === 'aug') data[r.id].t_aug = r.t;
    if (cls === 'winter') { data[r.id].t_winter = r.t; data[r.id].p_winter = r.p; }
    if (cls === 'summer') data[r.id].p_summer = r.p;
  }
  console.log('읽음', f, '→', cls, rows.length, '행');
}
const r1 = x => x == null ? null : Math.round(x * 10) / 10;

/* 변수 구성 */
const VALS = {};
const put = (k, id, v) => { if (v != null) (VALS[k] = VALS[k] || {})[String(id)] = v; };
for (const [id, d] of Object.entries(data)) {
  put('t_year', id, d.t_year); put('t_jan', id, d.t_jan); put('t_aug', id, d.t_aug); put('t_winter', id, d.t_winter);
  if (d.t_aug != null && d.t_jan != null) put('t_range', id, r1(d.t_aug - d.t_jan));
  put('p_year', id, d.p_year); put('p_summer', id, d.p_summer); put('p_winter', id, d.p_winter);
  if (d.p_summer != null && d.p_year != null && d.p_year !== 0) put('p_conc', id, r1(d.p_summer / d.p_year * 100));
}
const VARDEF = [
  ['t_year', '연평균 기온', '℃'], ['t_jan', '1월 평균 기온', '℃'], ['t_aug', '8월 평균 기온', '℃'], ['t_winter', '겨울 평균 기온', '℃'],
  ['t_range', '기온의 연교차', '℃'], ['p_year', '연 강수량', 'mm'], ['p_summer', '여름 강수량', 'mm'], ['p_winter', '겨울 강수량', 'mm'], ['p_conc', '여름 강수 집중률', '%'],
];
const vars = {};
for (const [k, ko, unit] of VARDEF) vars[k] = { ko, unit, vals: VALS[k] || {} };

/* 지점: 평년값이 하나라도 있는 지점만(stations.json 기준) */
const hasAny = id => Object.values(vars).some(v => v.vals[String(id)] != null);
const stationIds = stJson.stations.map(s => Number(s.id)).filter(id => hasAny(id)).sort((a, b) => a - b);
const stations = stationIds.map(id => { const s = stById.get(id); return { id: s.id, n: s.n, lat: s.lat, lon: s.lon, h: s.h }; });

/* 좌표 없는 값 지점 */
const noCoord = Object.keys(data).filter(id => hasAny(Number(id)) && !stById.get(Number(id)))
  .map(id => `${id}(${data[id].name})`).sort((a, b) => Number(a.split('(')[0]) - Number(b.split('(')[0]));

const built = new Date().toLocaleDateString('sv-SE'); /* 로컬 날짜 YYYY-MM-DD */
const skipNote = {"115":"울릉도(지도 상자 안 따로 표시)","782":"성판악(해발 760m 산지 관측소, 제주 평지 분포를 왜곡)"};
const out = `(window.GMDATA=window.GMDATA||{})["knormals"]=${JSON.stringify({ src: "기상청", period: "1991~2020", built, stations, skip: [115,782], skipNote, vars })};\n(window.GMVER=window.GMVER||{})["knormals"]="0000000000";\n`;
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, out, 'utf8');

/* ── 자가 점검 출력 ── */
console.log('분류된 파일', classified + '/' + srcFiles.length);
console.log('--- 변수별 지점 수·최소·최대 ---');
for (const [k, ko] of VARDEF) {
  const vs = Object.values(vars[k].vals);
  console.log(`${k}(${ko}): n=${vs.length}, min=${vs.length ? Math.min(...vs) : '-'}, max=${vs.length ? Math.max(...vs) : '-'}`);
}
console.log('지점 수(stations):', stations.length);
console.log('좌표 없는 평년값 지점:', noCoord.length ? noCoord.join(', ') : '없음');
const s90 = Object.fromEntries(VARDEF.map(([k]) => [k, vars[k].vals['90']]));
const s95 = Object.fromEntries(VARDEF.map(([k]) => [k, vars[k].vals['95']]));
console.log('표본 속초(90):', JSON.stringify(s90));
console.log('표본 철원(95):', JSON.stringify(s95));
console.log('출력:', OUT);
