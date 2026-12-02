/* 한국 통계 지도 엔진(SM): 시험지 양식의 단계구분도를 만든다.
   바탕 지도는 KM(kengine.js)으로 그리고, 글자·범례는 LG 항목 꼴(속성 객체)로 돌려준다.
   - 지도 여러 장(최대 3) 나란히 + (가)(나)(다) + 범례 1개(같은 꼴이면) + 아랫줄(각주·연도·출처)
   - 칠하기 4방식: 상위·하위 N, 조건, 서열 단계(높음↕낮음), 구간 단계(이상~미만)
   자료(GMDATA.kstat)는 setStat으로 받는다. 값의 열쇠는 kmdata 2026년 4월 기준(ver a) 행안부 코드(시군구 5자리, 시도 2자리). */
const SM=(function(){
'use strict';
let S=null;
function setStat(d){ S=d||null; if(S&&S.ind) for(const [k,e] of Object.entries(S.ind)) if(e&&!e.id) e.id=k; }
function stat(){ return S; }
const f2=v=>Math.round(v*100)/100;
const PT=0.3528;                       /* 1pt = 0.3528 mm */
const PANEL_KO=['(가)','(나)','(다)'];

/* ───────── 회색 ───────── */
const GRAY={
  top:'#939393', bottom:'#dfdfdf', cond:'#b2b2b2',
  ord:{2:['#dfdfdf','#939393'],3:['#eaeaea','#b1b1b1','#5f5f5f'],4:['#ffffff','#d6d6d6','#a3a3a3','#6e6e6e'],5:['#ffffff','#e5e5e5','#bfbfbf','#929292','#666666']},
  int:{2:['#dfdfdf','#939393'],3:['#eaeaea','#b1b1b1','#5f5f5f'],4:['#ececec','#c4c4c4','#959595','#666666'],5:['#ffffff','#e5e5e5','#bfbfbf','#929292','#666666']}
};

/* ───────── 자료 꺼내기 ───────── */
function entry(key){ return S&&S.ind&&S.ind[key]||null; }
/* 지도 경계 기준이 b(2026년 7월)면 통합 코드 → a 코드로 거꾸로 찾는다 */
function b2a(){ const m={}; const a2b=(S&&S.a2b)||{}; for(const [a,b] of Object.entries(a2b)) m[b]=a; return m; }
/* 2026년 7월 기준 시·도 '12'(전남광주통합특별시): 자료는 광주 29·전남 46으로 따로 있다. 더할 수 있는 지표(인원·금액·면적·용량·조각)만 합친다 */
const SUMMABLE=new Set(['population','grdp','mfg_shipment','mfg_workers','paddy_area','power_capacity']);
const canSum=ind=>!!ind&&(SUMMABLE.has(ind.id)||Array.isArray(ind.parts));
const MERGED={'12':['29','46']};
function mergedRaw(ind,code,V){ const src=MERGED[code]; if(!src||!canSum(ind)) return null; const xs=src.map(c=>V[c]); if(xs.some(x=>x==null)) return null;
  if(xs.every(Array.isArray)) return xs[0].map((_,i)=>xs.reduce((a,x)=>a+(+x[i]>0?+x[i]:0),0)); if(xs.some(Array.isArray)) return null; return xs.reduce((a,x)=>a+(+x),0); }
/* 고친 값(panel.vals)은 원자료 위에 덧씌운다: 고친 지역만 바뀌고 나머지는 원자료 그대로 */
function layer(ind,vals){ const O=(ind&&ind.vals)||{}; return vals&&typeof vals==='object'?Object.assign({},O,vals):O; }
function valueOf(ind,code,vals){ const V=layer(ind,vals); if(V[code]!=null) return +V[code]; const r=b2a()[code]; if(r!=null&&V[r]!=null) return +V[r]; const m=mergedRaw(ind,code,V); return m!=null&&!Array.isArray(m)?m:null; }
/* 합칠 수 없는 비율 지표를 전남광주 통합 시·도 지도에 쓰면 알린다 */
function mergedWarn(ind,units,vals){ const V=layer(ind,vals); return units.some(u=>MERGED[u.code]&&V[u.code]==null&&!canSum(ind))?['전남광주통합특별시는 비율 지표를 광주·전남에서 합칠 수 없어 비워 두었어요. 따로 보려면 바탕 지도의 경계 기준을 2026년 4월로 바꾸세요.']:[]; }

/* 지도 범위 안의 단위(칠하기 대상) */
function unitsOf(map,L){
  const out=[]; const seen=new Set();
  if(map.level==='sido'){ for(const f of L.feats){ const s=f.p.s; if(!s||s==='NK'||seen.has(s)) continue; seen.add(s); out.push({code:s,shade:'s:'+s,name:KM.sidoName(s)}); } }
  else for(const f of L.feats){ const p=f.p; if(!p||p.s==='NK') continue;
    const group=KM.unitKey(map,p); const key=group||p.c; if(seen.has(key)) continue; seen.add(key);
    if(group){ const code=group==='g:12'?'29':p.s; out.push({code,shade:group,name:KM.sidoName(code),s:p.s}); }
    else out.push({code:p.c,shade:p.c,name:p.n,s:p.s}); }
  return out;
}

/* ───────── 어림수 ───────── */
function niceRound(v){ if(!isFinite(v)||v===0) return 0; const s=Math.sign(v), a=Math.abs(v); const e=Math.pow(10,Math.floor(Math.log10(a)));
  const c=[1,1.5,2,2.5,3,4,5,6,7,8,10].map(m=>m*e); let best=c[0]; for(const x of c) if(Math.abs(x-a)<Math.abs(best-a)) best=x; return s*+best.toPrecision(6); }
function quant(sorted,q){ const i=(sorted.length-1)*q, lo=Math.floor(i), hi=Math.ceil(i); return sorted[lo]+(sorted[hi]-sorted[lo])*(i-lo); }
/* 구간 경계: 같은 개수로 나눈 뒤 어림수로. 겹치면 등간격으로 */
function niceBreaks(vals,n){
  const s=vals.slice().sort((a,b)=>a-b); const lo=s[0], hi=s[s.length-1]; if(!(hi>lo)) return [];
  let b=[]; for(let i=1;i<n;i++) b.push(niceRound(quant(s,i/n)));
  const ok=b.every((x,i)=>x>lo&&x<=hi&&(i===0||x>b[i-1]));
  if(!ok){
    b=[]; for(let i=1;i<n;i++) b.push(niceRound(lo+(hi-lo)*i/n));
    // Narrow ranges can round both cuts to the same value. Keep the requested
    // number of classes instead of silently dropping a duplicate boundary.
    if(!b.every((x,i)=>x>lo&&x<hi&&(i===0||x>b[i-1])))
      b=Array.from({length:n-1},(_,i)=>lo+(hi-lo)*(i+1)/n);
  }
  return b.filter((x,i)=>x>lo&&x<=hi&&(i===0||x>b[i-1]));
}
function fmt(v){ const a=Math.abs(v); const d=a>=100?0:a>=10?1:2; return (+v.toFixed(d)).toLocaleString('en-US'); }

/* ───────── 칠하기 ───────── */
/* panel: {key, mode:'topbottom'|'cond'|'ordinal'|'interval', n, op, v, rank, classes, breaks, vals} → {fill:{shadeKey:'#hex'}, legend, warn} */
function classify(panel,units){
  const ind=entry(panel.key); const warn=[];
  if(!ind) return {fill:{},legend:null,warn:[`지표를 찾지 못했어요: ${panel.key||'(없음)'}`]};
  const rows=[]; const miss=[];
  for(const u of units){ const v=valueOf(ind,u.code,panel.vals); if(v==null||!isFinite(v)) miss.push(u.name); else rows.push({u,v}); }
  if(miss.length) warn.push(`값이 없는 지역 ${miss.length}곳(흰색으로 둠): ${miss.slice(0,5).join(', ')}${miss.length>5?' 외':''}`);
  const fill={}; let legend=null; const mode=panel.mode||'topbottom';
  rows.sort((a,b)=>b.v-a.v);
  if(mode==='topbottom'){
    const n=Math.max(1,Math.min(+panel.n||5,Math.floor(rows.length/2)));
    if(rows.length<2*n) warn.push('지역 수가 적어 상위·하위를 나눌 수 없어요.');
    if(rows[n-1]&&rows[n]&&rows[n-1].v===rows[n].v) warn.push(`상위 ${n}위와 ${n+1}위 값이 같아요(${fmt(rows[n].v)}). 출제 전에 확인하세요.`);
    const m=rows.length; if(rows[m-n]&&rows[m-n-1]&&rows[m-n].v===rows[m-n-1].v) warn.push(`하위 ${n}위와 ${n+1}위 값이 같아요(${fmt(rows[m-n].v)}). 출제 전에 확인하세요.`);
    rows.slice(0,n).forEach(r=>fill[r.u.shade]=GRAY.top); rows.slice(m-n).forEach(r=>fill[r.u.shade]=GRAY.bottom);
    legend={kind:'box',rows:[{fill:GRAY.top,label:`상위 ${n}개 지역`},{fill:GRAY.bottom,label:`하위 ${n}개 지역`}]};
  } else if(mode==='cond'){
    let pick;
    if(panel.rank) pick=rows.slice(0,+panel.rank);
    else { const v=+panel.v; const op=panel.op||'>='; pick=rows.filter(r=>op==='>='?r.v>=v:op==='>'?r.v>v:op==='<='?r.v<=v:r.v<v); }
    pick.forEach(r=>fill[r.u.shade]=GRAY.cond);
    legend=panel.label?{kind:'box',rows:[{fill:GRAY.cond,label:panel.label}]}:null;
  } else if(mode==='ordinal'||mode==='interval'){
    const c=Math.max(2,Math.min(+panel.classes||(mode==='ordinal'?5:3),5));
    let br=Array.isArray(panel.breaks)&&panel.breaks.length===c-1?panel.breaks.map(Number):null;
    if(!br){ if(mode==='ordinal'){ const s=rows.map(r=>r.v).sort((a,b)=>a-b); br=[]; for(let i=1;i<c;i++) br.push(quant(s,i/c)); }
      else br=niceBreaks(rows.map(r=>r.v),c); }
    const k=br.length+1; const tones=(mode==='ordinal'?GRAY.ord:GRAY.int)[k]||GRAY.int[3];
    const cls=v=>{ let i=0; while(i<br.length&&v>=br[i]) i++; return i; };
    for(const r of rows) fill[r.u.shade]=tones[cls(r.v)];
    if(k<c) warn.push(`값이 고르지 않아 ${c}단계 대신 ${k}단계로 나눴어요.`);
    if(mode==='ordinal') legend={kind:'ordinal',tones:tones.slice().reverse()};
    else { const u=ind.unit?`(${ind.unit})`:''; const rws=[];
      for(let i=k-1;i>=0;i--){ const lab=k===1?(rows.length?`${fmt(rows[0].v)}`:'값 없음'):i===k-1?`${fmt(br[i-1])} 이상`:i===0?`${fmt(br[0])} 미만`:`${fmt(br[i-1])} 이상~${fmt(br[i])} 미만`; rws.push({fill:tones[i],label:lab}); }
      legend={kind:'box',title:`${ind.ko}${u}`,rows:rws}; }
    legend.breaks=br;
  }
  if(legend) legend.sig=JSON.stringify([legend.kind,legend.title||'',(legend.rows||[]).map(r=>r.fill+r.label),legend.tones||[]]);
  return {fill,legend,warn,count:rows.length};
}

/* ───────── 기호 지도(도형표현도): 원그래프·비례 원·작은 막대 ───────── */
const SYM_MODES=['pie','bubble','bars'];
const isSym=m=>SYM_MODES.includes(m);
/* 조각 색: 흰색부터 진한 쪽으로(흑백 인쇄에서 이웃 조각이 구분되게) */
const PART_FILL=['#ffffff','dots','#c6c6c6','#666666','hatch','#bdbdbd'];
const symbolFill=f=>f==='dots'?'url(#ksDots)':f==='hatch'?'url(#ksHatch)':f;
const dark=f=>typeof f==='string'&&/^#[0-9a-fA-F]{6}$/.test(f)&&parseInt(f.slice(1,3),16)<0x80;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function spotOfUnit(spots,u,level){ return spots.find(s=>s.p&&(u.shade==='g:12'?s.p.k==='grp':level==='sido'||u.shade.startsWith('s:')?s.p.k==='sido'&&s.p.c===u.code:s.p.k==='sgg'&&s.p.c===u.code)); }
function partsOf(ind,code,vals){ const V=layer(ind,vals); let a=V[code]; if(a==null){ const r=b2a()[code]; if(r!=null) a=V[r]; } if(a==null) a=mergedRaw(ind,code,V);
  /* 조각 수는 지표의 parts 길이에 맞춘다(작업 파일의 긴 배열은 자르고, 짧으면 0으로 채움) */
  const n=Array.isArray(ind.parts)?ind.parts.length:null;
  if(Array.isArray(a)){ let b=a.map(x=>+x>0?+x:0); if(n!=null){ b=b.slice(0,n); while(b.length<n) b.push(0); } return b; } if(a!=null&&isFinite(+a)) return [+a]; return null; }
/* 합계가 크면 시험지처럼 '천 톤'·'백만 명' 단위로 줄인다 */
function scaleUnit(v,u){ const steps=/^천\s?/.test(u)?['천 ','백만 ','십억 ']:['','천 ','백만 ']; const base=u.replace(/^천\s?/,''); let k=0; while(v>=100000&&k<2){ v/=1000; k++; }
  return {v:fmt(v),u:(k||/^천/.test(u))?steps[k]+base:u}; }
function wedge(cx,cy,r,a0,a1){ if(a1-a0>=Math.PI*2-1e-6) return `M${f2(cx-r)} ${f2(cy)}a${f2(r)} ${f2(r)} 0 1 0 ${f2(2*r)} 0a${f2(r)} ${f2(r)} 0 1 0 ${f2(-2*r)} 0Z`;
  const p=a=>[cx+r*Math.cos(a),cy+r*Math.sin(a)]; const [x0,y0]=p(a0),[x1,y1]=p(a1); return `M${f2(cx)} ${f2(cy)}L${f2(x0)} ${f2(y0)}A${f2(r)} ${f2(r)} 0 ${a1-a0>Math.PI?1:0} 1 ${f2(x1)} ${f2(y1)}Z`; }
/* 고정 시드 점묘도: 지역 경계와 구멍을 KM의 실제 육지 판정으로 확인한다. */
const dotsCache=new Map();
function dotsLayout(P,map,L,units){
  const ind=entry(P.key),warn=[];
  if(!canSum(ind))return {fill:{},legend:null,warn:['점묘도는 합산 가능한 지표에만 쓸 수 있어요.']};
  const cacheKey=JSON.stringify([P,map,ind.vals]);
  if(dotsCache.has(cacheKey))return JSON.parse(dotsCache.get(cacheKey));
  const diameter=1.19,radius=diameter/2,minGap=diameter*1.12,cellArea=Math.sqrt(3)*minGap*minGap/2;
  const rows=units.map(u=>({u,v:Array.isArray(ind.parts)?partsOf(ind,u.code,P.vals)?.reduce((a,b)=>a+b,0):valueOf(ind,u.code,P.vals)})).filter(r=>Number.isFinite(r.v)&&r.v>=0);
  const matches=(f,u)=>u.shade.startsWith('s:')?f.p.s===u.code:u.shade==='g:12'?f.p.s==='12'&&/구$/.test(f.p.n):f.p.c===u.code;
  const ringArea=ring=>{let a=0;for(let i=1;i<ring.length;i++)a+=ring[i-1][0]*ring[i][1]-ring[i][0]*ring[i-1][1];return Math.abs(a)/2;};
  const geomArea=g=>(g.type==='Polygon'?[g.coordinates]:g.coordinates).reduce((sum,p)=>sum+Math.max(0,ringArea(p[0])-p.slice(1).reduce((a,r)=>a+ringArea(r),0)),0)*L.k*L.k;
  // A fixed candidate packing defines capacity before the data value chooses N.
  // Spatial bins enforce the same minimum distance across region boundaries.
  const grid=new Map(),bins=(x,y)=>[Math.floor(x/minGap),Math.floor(y/minGap)];
  const near=(x,y)=>{const [a,b]=bins(x,y);for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++)for(const p of grid.get(i+':'+j)||[])if(Math.hypot(p.x-x,p.y-y)<minGap)return true;return false;};
  const reserve=p=>{const k=bins(p.x,p.y).join(':');if(!grid.has(k))grid.set(k,[]);grid.get(k).push(p);};
  const pools=rows.map(({u,v})=>{
    const feats=L.feats.filter(f=>matches(f,u)),landArea=feats.reduce((a,f)=>a+geomArea(f.geometry),0),areaCapacity=Math.max(0,Math.floor(landArea/cellArea));
    const boxes=feats.map(f=>{const a=KM.toPage(L,f.fb[0],f.fb[1]),b=KM.toPage(L,f.fb[2],f.fb[3]);return {x:Math.min(a[0],b[0]),y:Math.min(a[1],b[1]),w:Math.abs(a[0]-b[0]),h:Math.abs(a[1]-b[1])};});
    const weights=boxes.map(b=>b.w*b.h),boxArea=weights.reduce((a,b)=>a+b,0),points=[];
    let seed=2166136261;for(const c of P.key+':'+u.code)seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;
    const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    const land=(x,y)=>KM.featuresAt(L,x,y).some(f=>matches(f,u));
    const safe=(x,y)=>land(x,y)&&Array.from({length:16},(_,i)=>i*Math.PI/8).every(a=>land(x+radius*Math.cos(a),y+radius*Math.sin(a)));
    for(let tries=0;points.length<areaCapacity&&tries<Math.min(40000,Math.max(4000,areaCapacity*300));tries++){
      let target=random()*boxArea,k=0;while(k<weights.length-1&&target>weights[k])target-=weights[k++];
      const b=boxes[k];if(!b)break;const x=b.x+random()*b.w,y=b.y+random()*b.h;
      if(near(x,y)||!safe(x,y))continue;
      const p={x,y,r:radius,code:u.code,land:true};points.push(p);reserve(p);
    }
    return {u,v,landArea,cellArea,areaCapacity,capacity:Math.min(areaCapacity,points.length),points};
  });
  const minimum=Math.max(0,...pools.filter(r=>r.capacity>0).map(r=>r.v/r.capacity));
  const niceCeil=v=>{if(!(v>0))return 1;const p=Math.pow(10,Math.floor(Math.log10(v)));return [1,2,5,10].map(n=>n*p).find(n=>n>=v);};
  const manual=Number.isFinite(P.dotValue)&&P.dotValue>0,per=manual?P.dotValue:niceCeil(minimum),dots=[],counts=[];let svg='';
  for(const r of pools){
    const want=Math.round(r.v/per),placed=r.points.slice(0,want),made=placed.length;
    const intentionalOmission=r.capacity===0&&r.v>0;
    dots.push(...placed);counts.push({code:r.u.code,value:r.v,want,made,capacity:r.capacity,areaCapacity:r.areaCapacity,landArea:r.landArea,cellArea:r.cellArea,minGap,zeroCapacity:r.capacity===0,intentionalOmission,omissionReason:intentionalOmission?'land-capacity-zero':null});
    for(const d of placed)svg+=`<circle class="ksdot" cx="${f2(d.x)}" cy="${f2(d.y)}" r="${f2(radius)}" fill="#000"/>`;
    if(made<want&&!intentionalOmission)warn.push(`${r.u.name}: 점이 들어갈 자리가 모자람, N을 키우세요(점 ${want}개 중 ${made}개 배치).`);
  }
  const omitted=pools.filter(r=>r.capacity===0&&r.v>0).map(r=>r.u.name);if(omitted.length)warn.push(`면적이 작아 점을 못 놓은 지역: ${omitted.join('·')}.`);
  if(!manual&&per>Math.max(0,...rows.map(r=>r.v))/40)warn.unshift(`좁은 지역의 수용량에 맞춰 점 하나를 ${per.toLocaleString('en-US',{maximumSignificantDigits:6})}(${ind.unit})로 정했어요. 점 하나의 값을 직접 고칠 수 있어요.`);
  const result={fill:{},warn,legend:{kind:'dot',title:null,per,minimum,manual,unit:ind.unit,rows:[{fill:'#000',label:`= ${per.toLocaleString('en-US',{maximumSignificantDigits:6})}(${ind.unit})`}],sig:'dot'+per+ind.unit},sym:{svg,labels:[],boxes:[],ext:{l:0,r:0,b:0},dotPoints:dots,dotCounts:counts}};
  if(dotsCache.size>=24)dotsCache.delete(dotsCache.keys().next().value);dotsCache.set(cacheKey,JSON.stringify(result));return result;
}

/* Exact coastline/rectangle contact, including small islands and inset geometry. */
const landRings=new WeakMap();
function landRectHit(L,b){
  const q={x:b.x+0.05,y:b.y+0.05,w:Math.max(0,b.w-0.1),h:Math.max(0,b.h-0.1)};
  if([[q.x,q.y],[q.x+q.w,q.y],[q.x,q.y+q.h],[q.x+q.w,q.y+q.h]].some(p=>KM.featuresAt(L,...p).length))return [q.x,q.y];
  let grid=landRings.get(L);
  if(!grid){grid=new Map();for(const f of L.feats){const polys=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;for(const poly of polys)for(const ring of poly){const points=ring.map(p=>KM.toPage(L,...p));for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i];for(let x=Math.floor(Math.min(a[0],b[0])/4);x<=Math.floor(Math.max(a[0],b[0])/4);x++)for(let y=Math.floor(Math.min(a[1],b[1])/4);y<=Math.floor(Math.max(a[1],b[1])/4);y++){const key=x+':'+y;if(!grid.has(key))grid.set(key,[]);grid.get(key).push([a,b]);}}}}landRings.set(L,grid);}
  for(let x=Math.floor(q.x/4);x<=Math.floor((q.x+q.w)/4);x++)for(let y=Math.floor(q.y/4);y<=Math.floor((q.y+q.h)/4);y++)for(const [a,b] of grid.get(x+':'+y)||[]){const hit=isoSegmentRange(a,b,q);if(hit&&hit[1]>hit[0])return [a[0]+(b[0]-a[0])*hit[0],a[1]+(b[1]-a[1])*hit[0]];}
  return null;
}
function scaleLandHits(L,sb,doc={style:MST}){
  return sb.map(s=>{const b=s.t==='line'?{x:Math.min(s.x1,s.x2)-0.06,y:Math.min(s.y1,s.y2)-0.06,w:Math.abs(s.x2-s.x1)+0.12,h:Math.abs(s.y2-s.y1)+0.12}:LG.bboxOf(doc,LG.makeItem(s.t,s));return landRectHit(L,b);}).filter(Boolean);
}
function flowBreaks(P,max){
  if(Array.isArray(P.flowBreaks)&&P.flowBreaks.length===2&&P.flowBreaks.every(Number.isFinite)&&P.flowBreaks[0]>0&&P.flowBreaks[1]>P.flowBreaks[0])return P.flowBreaks.slice();
  const nice=v=>{const e=10**Math.floor(Math.log10(Math.max(1,v)));return [1,2,2.5,5,10].map(n=>n*e).sort((a,b)=>Math.abs(a-v)-Math.abs(b-v))[0];};
  const a=nice(max/3);return [a,Math.max(nice(max*2/3),a*2)];
}
/* 시도 간 이동: 동일 출발지는 선 종류로, 선택 시 이동량은 세 굵기로 표현한다. */
function flowLayout(P,map,L,units){
  const data=entry(P.key),warn=[];
  if(!data?.flow)return {fill:{},legend:null,warn:['인구 이동 자료를 골라 주세요.']};
  const remap=c=>map.ver==='b'&&['29','46'].includes(c)?'12':c;
  const available=new Set(units.map(u=>u.code));
  const pairs=new Map();for(const r of data.pairs||[]){const from=remap(r.from),to=remap(r.to),id=from+':'+to;if(from===to||!available.has(from)||!available.has(to))continue;const old=pairs.get(id);pairs.set(id,{from,to,v:r.v+(old?.v||0)});}
  const origins=[...new Set((P.flowFrom?.length?P.flowFrom:['11']).map(remap))].filter(c=>available.has(c)).slice(0,4);
  const n=clamp(Math.round(P.flowN||3),1,10),selected=origins.flatMap((c,kind)=>[...pairs.values()].filter(r=>r.from===c).sort((a,b)=>b.v-a.v||a.to.localeCompare(b.to)).slice(0,n).map(r=>({...r,kind})));
  const spots=KM.nameSpots(L,map),centers=new Map();
  for(const u of units){const fallback=spotOfUnit(spots,u,'sido'),point=largestUnitCenter(L,u)||fallback&&[fallback.x,fallback.y];if(point){if(!KM.featuresAt(L,...point).some(f=>f.p.s===u.code)&&fallback)centers.set(u.code,[fallback.x,fallback.y]);else centers.set(u.code,point);}}
  const max=Math.max(1,...selected.map(r=>r.v)),cuts=flowBreaks(P,max),widths=[0.66,0.82,1.24].map(v=>v*L.w/65);
  const dashes=['','1.4 0.8','0.1 0.8','1.8 0.6 0.1 0.6'],routes=[];let svg='';
  const rects=[L.ubox&&KM.boxOf(L,L.ubox),L.dbox&&KM.boxOf(L,L.dbox),L.jbox?.rect].filter(Boolean);
  if(map.scale!==false){const sb=KM.scaleBarItems(L,map.scalePos).map(it=>it.t==='line'?{x:Math.min(it.x1,it.x2),y:Math.min(it.y1,it.y2),w:Math.abs(it.x2-it.x1),h:Math.abs(it.y2-it.y1)}:LG.bboxOf({style:MST},LG.makeItem(it.t,it)));rects.push(...sb);}
  const segments=ps=>ps.slice(1).map((b,i)=>({x1:ps[i][0],y1:ps[i][1],x2:b[0],y2:b[1]}));
  for(const r of selected){
    const a=centers.get(r.from),target=centers.get(r.to);if(!a||!target){warn.push('범위 안의 지역 중심점을 찾지 못했어요.');continue;}
    const dx=target[0]-a[0],dy=target[1]-a[1],length=Math.hypot(dx,dy);if(length<1)continue;
    const ux=dx/length,uy=dy/length,normal=[-uy,ux];
    const width=P.flowWidth?widths[r.v<cuts[0]?0:r.v<cuts[1]?1:2]:0.3*L.w/65;
    let best=null;
    for(const bend of [0.16,0.3,0.45,0.65,0.9,-0.16,-0.3,-0.45,-0.65,-0.9,1.2,-1.2]){
      const control=[(a[0]+target[0])/2+normal[0]*length*bend,(a[1]+target[1])/2+normal[1]*length*bend];
      const ps=Array.from({length:51},(_,i)=>{const t=i/50;return [(1-t)**2*a[0]+2*(1-t)*t*control[0]+t*t*target[0],(1-t)**2*a[1]+2*(1-t)*t*control[1]+t*t*target[1]];});
      const segs=segments(ps);let cost=0;
      for(const p of ps)if(p[0]<0.5||p[0]>L.w-0.5||p[1]<0.5||p[1]>L.h-0.5)cost+=1000;
      for(const s of segs){for(const box of rects)if(isoSegmentRange([s.x1,s.y1],[s.x2,s.y2],box))cost+=500;
        for(const old of routes)for(const b of segments(old.points))if(symbolCross(s,b)||symbolCross(b,s)){
          // Shared origin/destination junctions inside the same region are intentional.
          const common=[r.from,r.to].filter(c=>c===old.from||c===old.to).map(c=>centers.get(c));
          if(!common.some(c=>Math.min(Math.hypot(s.x1-c[0],s.y1-c[1]),Math.hypot(s.x2-c[0],s.y2-c[1]))<2.5*L.w/65))cost+=100;
        }
      }
      if(!best||cost<best.cost)best={cost,points:ps,control};if(!cost)break;
    }
    const ps=best.points,end=ps.at(-1),prev=ps.at(-2),angle=Math.atan2(end[1]-prev[1],end[0]-prev[0]);let head=Math.max(1.2*L.w/65,width*2.2),h1,h2;
    const inDestination=q=>KM.featuresAt(L,...q).some(f=>f.p.s===r.to);
    for(let tries=0;tries<12;tries++){const wing=0.5*head,back=[end[0]-head*Math.cos(angle),end[1]-head*Math.sin(angle)];h1=[back[0]+wing*Math.sin(angle),back[1]-wing*Math.cos(angle)];h2=[back[0]-wing*Math.sin(angle),back[1]+wing*Math.cos(angle)];if([end,h1,h2].every(inDestination))break;head*=0.75;}
    const dash=P.flowWidth?'':dashes[r.kind],color=P.flowWidth?'#4c4c4c':'#000';
    svg+=`<path class="ksflow" d="M${f2(a[0])} ${f2(a[1])}Q${f2(best.control[0])} ${f2(best.control[1])} ${f2(end[0])} ${f2(end[1])}" fill="none" stroke="${color}" stroke-width="${f2(width)}" stroke-linecap="round"${dash?` stroke-dasharray="${dash}"`:''}/><path d="M${f2(end[0])} ${f2(end[1])}L${f2(h1[0])} ${f2(h1[1])}L${f2(h2[0])} ${f2(h2[1])}Z" fill="${color}"/>`;
    routes.push({...r,points:ps,width,scale:L.w/65,junctions:[a,target],headInside:[end,h1,h2].every(inDestination),cost:best.cost});
  }
  const flowDiv=P.flowWidth&&cuts[0]>=1000?1000:1;
  const flowValue=v=>(v/flowDiv).toLocaleString('en-US',{maximumFractionDigits:10});
  const rows=P.flowWidth?widths.map((w,i)=>({width:w,label:i===0?`${flowValue(cuts[0])} 미만`:i===1?`${flowValue(cuts[0])}~${flowValue(cuts[1])} 미만`:`${flowValue(cuts[1])} 이상`})):origins.map((c,i)=>({dash:dashes[i],label:KM.sidoName(c)}));
  const fill={};if(!P.flowWidth){for(const r of routes)fill['s:'+r.to]='#e5e5e5';for(const c of origins)fill['s:'+c]='#999999';rows.push({fill:'#999999',label:'출발 지역'},{fill:'#e5e5e5',label:'도착 지역'});if(routes.some(r=>origins.includes(r.to)))warn.push('출발·도착을 겸하는 지역은 출발 음영으로 표시했어요. 도착지는 화살촉으로 확인하세요.');}
  return {fill,warn,legend:{kind:'flow',cuts,title:P.flowWidth?`이동자 수(${flowDiv===1000?'천 ':''}${data.unit})`:null,rows,sig:'flow'+JSON.stringify(rows)},sym:{svg,labels:[],boxes:[],ext:{l:0,r:0,b:0},flowRoutes:routes}};
}

/* panel → {sym:{svg(지도 기준 좌표), labels(LG 속성, 지도 기준), boxes, ext:{l,r,b}}, legend, warn} */
function largestUnitCenter(L,u){
  let largest=null;
  for(const f of L.feats){
    if(u.code.length===2?f.p.s!==u.code:f.p.c!==u.code)continue;
    const polygons=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
    for(const polygon of polygons){
      const ring=polygon[0];let twiceArea=0,x=0,y=0;
      for(let i=1;i<ring.length;i++){const a=ring[i-1],b=ring[i],cross=a[0]*b[1]-b[0]*a[1];twiceArea+=cross;x+=(a[0]+b[0])*cross;y+=(a[1]+b[1])*cross;}
      if(Math.abs(twiceArea)<1e-8||largest&&Math.abs(twiceArea)<=largest.area)continue;
      largest={area:Math.abs(twiceArea),point:KM.toPage(L,x/(3*twiceArea),y/(3*twiceArea))};
    }
  }
  return largest?.point||null;
}
function circleOverlapRatio(circles){
  let total=0,covered=0;
  circles.forEach((circle,i)=>{
    let hits=0;
    for(let ring=0;ring<10;ring++)for(let angle=0;angle<20;angle++){
      const radius=circle.r*Math.sqrt((ring+0.5)/10),theta=(angle+ring*0.381966)*Math.PI/10;
      const x=circle.x+radius*Math.cos(theta),y=circle.y+radius*Math.sin(theta);
      if(circles.some((other,j)=>j!==i&&Math.hypot(x-other.x,y-other.y)<other.r))hits++;
    }
    const area=Math.PI*circle.r*circle.r;total+=area;covered+=area*hits/200;
  });
  return total?covered/total:0;
}
function drawSymbolLayout(P,map,L,units){
  const ind=entry(P.key); const warn=[]; const mode=P.mode;
  if(!ind) return {fill:{},legend:null,warn:[`지표를 찾지 못했어요: ${P.key||'(없음)'}`],sym:null};
  const parts=Array.isArray(ind.parts)?ind.parts:null;
  if((mode==='pie'||mode==='bars')&&!parts) return {fill:{},legend:null,warn:[`${ind.ko}은 구성(조각) 자료가 없어 ${mode==='pie'?'원그래프':'막대'}로 그릴 수 없어요. 비례 원이나 칠하기를 고르세요.`],sym:null};
  const spots=KM.nameSpots(L,map); const pick=Array.isArray(P.pick)&&P.pick.length?new Set(P.pick):null;
  const rows=[]; const miss=[];
  for(const u of units){ if(pick&&!pick.has(u.code)) continue; const v=partsOf(ind,u.code,P.vals); const s=spotOfUnit(spots,u,map.level); if(!s) continue;
    if(!v||!v.some(x=>x>0)){ miss.push(u.name); continue; } rows.push({u,v,tot:v.reduce((a,b)=>a+b,0),x:s.x,y:s.y}); }
  if(miss.length) warn.push(`값이 없는 지역 ${miss.length}곳(기호 없음): ${miss.slice(0,5).join(', ')}${miss.length>5?' 외':''}`);
  if(!rows.length) return {fill:{},legend:null,warn:warn.concat(['그릴 값이 없어요.']),sym:null};
  const W=L.w, H=L.h; let svg='<defs><pattern id="ksDots" patternUnits="userSpaceOnUse" width="0.9" height="0.9"><rect width="0.9" height="0.9" fill="#fff"/><circle cx="0.45" cy="0.45" r="0.1" fill="#000"/></pattern><pattern id="ksHatch" patternUnits="userSpaceOnUse" width="0.8" height="0.8" patternTransform="rotate(45)"><rect width="0.8" height="0.8" fill="#fff"/><line x1="0" y1="0" x2="0" y2="0.8" stroke="#000" stroke-width="0.12"/></pattern></defs>'; const labels=[]; const boxes=[]; const ext={l:0,r:0,b:0};
  const fills=(parts||[ind.ko]).map((_,i)=>mode==='bars'&&parts.length===2?['hatch','#323232'][i]:PART_FILL[i%PART_FILL.length]);
  const lw=0.12;
  if(mode==='bubble'){
    const selected=parts&&Array.isArray(P.bubbleParts)?[...new Set(P.bubbleParts.filter(i=>Number.isInteger(i)&&i>=0&&i<parts.length))].slice(0,3):[];
    const kinds=selected.length?selected.map((i,k)=>({label:parts[i],fill:['#cbcbcb','#ffffff','#585858'][k]})):[{label:'합계',fill:'#cbcbcb'}];
    const bubbleRows=selected.length?rows.flatMap(r=>selected.map((i,k)=>({...r,tot:r.v[i],kind:k})).filter(r=>r.tot>0)):rows.map(r=>({...r,kind:0}));
    if(!bubbleRows.length)return {fill:{},legend:null,warn:warn.concat(['고른 종류에 그릴 값이 없어요.']),sym:null};
    const vmax=Math.max(...bubbleRows.map(r=>r.tot)); const R=W*0.096;
    const rad=v=>R*Math.sqrt(v/vmax);
    const moved=[],circles=[];
    for(const r of bubbleRows.slice().sort((a,b)=>b.tot-a.tot)){
      const rr=Math.max(0.35,rad(r.tot));let x=r.x,y=r.y;
      if(x<0||x>W||y<0||y>H){
        const point=largestUnitCenter(L,r.u);if(point)[x,y]=point;
        const cx=clamp(x,rr+0.2,W-rr-0.2),cy=clamp(y,rr+0.2,H-rr-0.2);
        if(cx!==x||cy!==y){const dx=x-cx,dy=y-cy,d=Math.hypot(dx,dy)||1;svg+=`<line x1="${f2(cx)}" y1="${f2(cy)}" x2="${f2(cx+dx/d*Math.min(2,d))}" y2="${f2(cy+dy/d*Math.min(2,d))}" stroke="#000" stroke-width="${lw}"/>`;}
        x=cx;y=cy;moved.push({name:r.u.name,from:[r.x,r.y],to:[x,y]});
      }
      svg+=`<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(rr)}" fill="${kinds[r.kind].fill}" stroke="#000" stroke-width="${lw}"/>`;
      boxes.push({x:x-rr,y:y-rr,w:2*rr,h:2*rr});circles.push({x,y,r:rr});
    }
    const overlapRatio=circleOverlapRatio(circles);
    if(overlapRatio>0.4)warn.push('원이 많이 겹쳐요. 구 합치기나 시·도 단위로 그리면 더 잘 보여요.');
    const vs=[niceRound(vmax),niceRound(vmax/3),niceRound(vmax/25)].filter((v,i,a)=>v>0&&a.indexOf(v)===i);
    const u=ind.unit?`(${ind.unit})`:'';
    return {fill:{},warn,sym:{svg,labels,boxes,ext,moved,overlapRatio},legend:{kind:'bubble',divisor:vs[0]>=10000?10000:1,title:`${ind.ko}${vs[0]>=10000?u.replace(/\(([^)]+)\)/,'(만 $1)'):u}`,kinds,vals:vs,rads:vs.map(rad),note:selected.length?`* ${kinds.map(k=>k.label).join('·')}만 나타냄.`:null,sig:'bubble'+ind.ko+selected.join(',')+vs.join()}};
  }
  const legend={kind:'box',rows:(parts||[]).map((n,i)=>({fill:fills[i],label:n}))};
  legend.sig=JSON.stringify(['box','',legend.rows.map(r=>r.fill+r.label)]);
  if(mode==='bars'){
    const shares=rows.map(r=>r.v.map(x=>x/r.tot*100)); const smax=Math.max(...shares.flat()),axisMax=Math.max(10,Math.min(100,Math.ceil(smax/10)*10));
    const n=parts.length;
    const groups=rows.map((r,k)=>{
      const scale=P._barScales?.[k]||1,ratio=(W*0.22835)/clamp(W*0.09,4,7);
      const bw=1.1*ratio*scale,gap=0.2*ratio*scale,hb=W*0.22835*scale;
      const center=P._barSlots?.[k]||{x:r.x,y:r.y};
      return {center,bw,gap,hb,font:11.5*W/65*scale,tw:n*bw+(n-1)*gap,moved:Math.hypot(center.x-r.x,center.y-r.y)>0.05};
    });
    rows.forEach((r,k)=>{
      const g=groups[k],x0=g.center.x-g.tw/2,base=g.center.y+g.hb/2;
      if(g.moved){
        const route=P._barRoutes?.[k]||[[g.center.x,g.center.y],[r.x,r.y]];
        for(let j=1;j<route.length;j++)svg+=`<line class="ksleader" x1="${f2(route[j-1][0])}" y1="${f2(route[j-1][1])}" x2="${f2(route[j][0])}" y2="${f2(route[j][1])}" stroke="#000" stroke-width="${lw}"/>`;
        svg+=`<circle cx="${f2(r.x)}" cy="${f2(r.y)}" r="0.5" fill="#000"/>`;
      }
      shares[k].forEach((sv,i)=>{const h=Math.max(0.15,g.hb*sv/axisMax);svg+=`<rect x="${f2(x0+i*(g.bw+g.gap))}" y="${f2(base-h)}" width="${f2(g.bw)}" height="${f2(h)}" fill="${symbolFill(fills[i])}" stroke="#000" stroke-width="${lw}"/>`;});
      svg+=`<line x1="${f2(x0-0.4)}" y1="${f2(base)}" x2="${f2(x0+g.tw+0.4)}" y2="${f2(base)}" stroke="#000" stroke-width="0.18"/>`;
      const ax=x0-0.8,aw=tw(fmt(axisMax),g.font,'serif')+1.4;
      svg+=`<line x1="${f2(ax)}" y1="${f2(base)}" x2="${f2(ax)}" y2="${f2(base-g.hb)}" stroke="#000" stroke-width="0.12"/>`;
      const own=[];
      for(const f of [0,0.5,1]){const y=base-g.hb*f;svg+=`<line x1="${f2(ax-0.5)}" y1="${f2(y)}" x2="${f2(ax)}" y2="${f2(y)}" stroke="#000" stroke-width="0.12"/>`;own.push({t:'sym',x:ax-aw/2,y,text:fmt(axisMax*f),size:g.font,fam:'serif',box:'none',km:'kstat'});}
      own.push({t:'sym',x:ax-aw/2,y:base-g.hb-g.font*PT*1.4,text:'(%)',size:g.font,fam:'serif',box:'none',km:'kstat'});
      labels.push(...own);const bb=own.map(l=>LG.bboxOf({style:MST},LG.makeItem(l.t,l)));const left=Math.min(x0-0.4,...bb.map(b=>b.x)),top=Math.min(base-g.hb,...bb.map(b=>b.y)),bottom=Math.max(base,...bb.map(b=>b.y+b.h));
      boxes.push({x:left,y:top,w:x0+g.tw+0.4-left,h:bottom-top});
    });
    legend.note=`* 막대는 지역별 ${ind.ko}에서 각 항목이 차지하는 비율임.`;
    return {fill:{},warn,sym:{svg,labels,boxes,ext,targets:rows.map(r=>({x:r.x,y:r.y})),barHeights:shares.map((values,k)=>Math.max(...values.map(v=>Math.max(0.15,groups[k].hb*v/axisMax)))),barScales:groups.map((_,k)=>P._barScales?.[k]||1)},legend};
  }
  /* 원그래프: 8곳 이하면 지도 밖 좌우 여백에 크게 + 지시선, 많으면 지역 위에 작게 */
  const outside=P.place==='inside'?false:P.place==='outside'?true:rows.length<=8;
  const R=outside?W*0.354:clamp(W*0.045,2.2,4);
  const slot=[];
  if(outside){
    const gap=3.2, lab=4.2, minDy=2*R+gap;
    const side=rows.map(r=>r.x<W/2?'l':'r');
    for(const sd of ['l','r']){ const g=rows.map((r,i)=>({r,i})).filter(o=>side[o.i]===sd).sort((a,b)=>a.r.y-b.r.y); let y=-1e9;
      for(const o of g){ y=Math.max(o.r.y,y+minDy,R+lab*0.6); slot[o.i]={x:sd==='l'?-(R+lab):W+R+lab,y}; }
      if(g.length){ ext[sd]=2*R+lab+1.2; const last=slot[g[g.length-1].i].y; ext.b=Math.max(ext.b,last+R+lab-H); } }
    /* 쪽 기준 x로 바꾸면 왼쪽 원은 음수 → base()가 ext.l만큼 지도를 오른쪽으로 민다 */
  } else rows.forEach((r,i)=>slot[i]={x:r.x,y:r.y});
  if(P._slots) slot.forEach((p,i)=>Object.assign(p,P._slots[i]));
  const blockedLeaders=[];
  const mainRoutes=rows.map((r,i)=>{
    const c=slot[i],dx=r.x-c.x,dy=r.y-c.y,d=Math.hypot(dx,dy)||1,end=[r.x,r.y];let route=[[c.x+dx/d*R,c.y+dy/d*R],end];
    if(P._routeLeaders){const obstacles=slot.filter((_,j)=>j!==i).map(q=>({x:q.x-R,y:q.y-R,w:2*R,h:2*R}));
      for(const angle of [Math.atan2(dy,dx),0,Math.PI,-Math.PI/2,Math.PI/2]){
        const start=[c.x+Math.cos(angle)*R,c.y+Math.sin(angle)*R],candidate=barLeaderRoute(start,end,obstacles,blockedLeaders);
        if(candidate&&!candidate.slice(1).some((b,j)=>slot.some(q=>symbolLineHitsCircle({x1:candidate[j][0],y1:candidate[j][1],x2:b[0],y2:b[1]},q.x,q.y,R)))){route=candidate;break;}
      }
    }
    if(P._avoidLeaders)for(let j=1;j<route.length;j++)blockedLeaders.push({x1:route[j-1][0],y1:route[j-1][1],x2:route[j][0],y2:route[j][1]});
    return route;
  });
  const pctSize=16*W/65;
  let small=0;
  let unitNote=false;
  /* 바깥 글자 자리 찾기: 이미 놓은 글자 상자, 모든 원(자기 원 포함)과 겹치지 않게 반지름·각도를 바꿔 본다 */
  const taken=[]; const circ=rows.map((r,i)=>slot[i]);
  const boxOf=(x,y,t,fs)=>{ const ln=String(t).split('\n'); const w=Math.max(...ln.map(q=>tw(q,fs,'serif'))), h=ln.length*fs*PT*1.25; return {x:x-w/2-0.45,y:y-h/2-0.4,w:w+0.9,h:h+0.8}; };   /* LG 기호 상자(여백 0.3)보다 조금 넉넉히 */
  const hitC=(b,R0)=>circ.some(o=>{ const qx=Math.max(Math.abs(o.x-(b.x+b.w/2))-b.w/2,0), qy=Math.max(Math.abs(o.y-(b.y+b.h/2))-b.h/2,0); return Math.hypot(qx,qy)<R0+0.15; });
  const free=b=>!taken.some(o=>ovl(o,b))&&!(P._avoidLeaders&&blockedLeaders.some(l=>isoSegmentRange([l.x1,l.y1],[l.x2,l.y2],b)));
  if(outside) circ.forEach(o=>taken.push({x:o.x-R*0.5,y:o.y-R*0.5,w:R,h:R}));   /* 도넛 가운데(합계 자리)는 미리 비워 둔다 */
  rows.forEach((r,i)=>{ const c=slot[i]; let a=-Math.PI/2; const outs=[]; const big=r.v.indexOf(Math.max(...r.v));   /* '(%)'는 가장 큰 조각 값 아래에 한 번 */
    if(outside||Math.hypot(r.x-c.x,r.y-c.y)>0.05){const route=mainRoutes[i];for(let j=1;j<route.length;j++)svg+=`<line x1="${f2(route[j-1][0])}" y1="${f2(route[j-1][1])}" x2="${f2(route[j][0])}" y2="${f2(route[j][1])}" stroke="#000" stroke-width="${lw}"/>`;svg+=`<circle cx="${f2(r.x)}" cy="${f2(r.y)}" r="${f2(W*0.0235)}" fill="#000" class="ksanchor"/>`; }
    r.v.forEach((v,k)=>{ if(!(v>0)) return; const a1=a+v/r.tot*Math.PI*2; svg+=`<path d="${wedge(c.x,c.y,R,a,a1)}" fill="${symbolFill(fills[k])}" stroke="#000" stroke-width="${lw}"/>`;
      if(outside){ const pct=v/r.tot*100, m=(a+a1)/2; const txt=pct.toFixed(1)+(k===big?'\n(%)':'');
        if(pct>=7){ const hr=R*0.45; let t=txt, best=null;
          /* 도넛 구멍과 겹치지 않는 반지름을 찾고, 두 줄이 안 들어가면 '(%)'를 빼서 한 줄로 */
          for(const tt of k===big?[txt,pct.toFixed(1)]:[txt]){ const ln=tt.split('\n'); const lw0=Math.max(...ln.map(q=>tw(q,pctSize,'serif'))), lh0=ln.length*pctSize*PT*1.2;
            for(let f=0.68;f<=0.9&&!best;f+=0.02){ const x=c.x+R*f*Math.cos(m), y=c.y+R*f*Math.sin(m); const qx=Math.max(Math.abs(x-c.x)-lw0/2,0), qy=Math.max(Math.abs(y-c.y)-lh0/2,0);
              if(Math.hypot(qx,qy)>hr+0.15&&Math.hypot(Math.abs(x-c.x)+lw0/2,Math.abs(y-c.y)+lh0/2)<R+1.2){ best={x,y}; t=tt; } }
            if(best) break; }
          if(!best){ const rr=R*0.76; best={x:c.x+rr*Math.cos(m),y:c.y+rr*Math.sin(m)}; }
          if(t!==txt) unitNote=true;
          taken.push(boxOf(best.x,best.y,t,pctSize)); labels.push({t:'sym',x:best.x,y:best.y,text:t,size:pctSize,fam:'serif',box:dark(fills[k])?'halo':'none',km:'kstat'}); }
        else if(pct>=0.5){ let pos=null;
          for(const da of [0,0.22,-0.22,0.45,-0.45]) { for(const ro of [R+2.2,R+3.8,R+5.4]){ const mm=m+da; const x=c.x+ro*Math.cos(mm), y=c.y+ro*Math.sin(mm); const b=boxOf(x,y,pct.toFixed(1),pctSize); const line={x1:c.x+R*Math.cos(m),y1:c.y+R*Math.sin(m),x2:x-(b.w/2+0.2)*Math.cos(mm),y2:y-(b.h/2+0.2)*Math.sin(mm)}; if(free(b)&&!hitC(b,R)&&!slot.some(q=>symbolLineHitsCircle(line,q.x,q.y,R))&&!blockedLeaders.some(l=>symbolCross(line,l))){ pos={x,y,mm,ro,b}; if(P._avoidLeaders)blockedLeaders.push(line); break; } } if(pos) break; }
          if(!pos){ small++; a=a1; return; }
          taken.push(pos.b); svg+=`<line x1="${f2(c.x+R*Math.cos(m))}" y1="${f2(c.y+R*Math.sin(m))}" x2="${f2(pos.x-(pos.b.w/2+0.2)*Math.cos(pos.mm))}" y2="${f2(pos.y-(pos.b.h/2+0.2)*Math.sin(pos.mm))}" stroke="#000" stroke-width="${lw}"/>`;
          labels.push({t:'sym',x:pos.x,y:pos.y,text:pct.toFixed(1),size:pctSize,fam:'serif',box:'none',km:'kstat'}); }
        else small++; }
      a=a1; });
    if(outside){ const hr=R*0.5; svg+=`<circle cx="${f2(c.x)}" cy="${f2(c.y)}" r="${f2(hr)}" fill="#fff" stroke="#000" stroke-width="${lw}"/>`;
      const sc=scaleUnit(r.tot,ind.unit||''); let fs=13.4*W/65; const tw1=Math.max(tw(sc.v,fs,'serif'),tw(sc.u,fs,'serif')); if(tw1>2*hr-0.4) fs=Math.max(3.8,fs*(2*hr-0.4)/tw1);
      taken.push(boxOf(c.x,c.y,sc.v+(sc.u?'\n'+sc.u:''),fs)); labels.push({t:'sym',x:c.x,y:c.y,text:sc.v+(sc.u?'\n'+sc.u:''),size:+fs.toFixed(2),fam:'serif',box:'none',km:'kstat'}); }
    const pad=outside?3.4:0; boxes.push({x:c.x-R-pad,y:c.y-R-pad,w:2*R+2*pad,h:2*R+2*pad}); });
  if(small) warn.push(`작은 조각 ${small}개는 0.5% 미만이거나 글자 자리가 없어 값을 쓰지 않았어요.`);
  if(unitNote){ for(const l of labels) if(typeof l.text==='string') l.text=l.text.replace(/\n\(%\)$/,'');   /* 단위는 범례 제목 한 곳에만 */
    legend.title='(단위: %)'; legend.sig=JSON.stringify(['box',legend.title,legend.rows.map(r=>r.fill+r.label)]); }   /* 원이 작아 '(%)'를 못 넣으면 범례 제목에 단위를 단다 */
  return {fill:{},warn,sym:{svg,labels,boxes,ext,outside},legend};
}

function symbolCross(a,b){
  const dx=a.x2-a.x1,dy=a.y2-a.y1,ex=b.x2-b.x1,ey=b.y2-b.y1,d=dx*ey-dy*ex;
  if(Math.abs(d)<1e-10)return false;
  const t=((b.x1-a.x1)*ey-(b.y1-a.y1)*ex)/d,u=((b.x1-a.x1)*dy-(b.y1-a.y1)*dx)/d;
  const epsilon=0.05/Math.max(1,Math.hypot(dx,dy));
  return t>epsilon&&t<1-epsilon&&u>0&&u<1;
}
function symbolLineHitsCircle(l,cx,cy,r){const dx=l.x2-l.x1,dy=l.y2-l.y1,d=dx*dx+dy*dy;if(!d)return false;const t=((cx-l.x1)*dx+(cy-l.y1)*dy)/d;return t>0&&t<1&&Math.hypot(l.x1+t*dx-cx,l.y1+t*dy-cy)<r-0.05;}
function symbolLines(sym){
  return Array.from(sym.svg.replace(/<defs>[\s\S]*?<\/defs>/g,'').matchAll(/<line\s+([^>]+)>/g),m=>{
    const values={};for(const a of m[1].matchAll(/(\w+)="([^"]*)"/g))values[a[1]]=a[2];
    return {x1:+values.x1,y1:+values.y1,x2:+values.x2,y2:+values.y2,class:values.class};
  });
}
const routeVisibilityCaches=new WeakMap();
function barLeaderRoute(start,end,obstacles,leaders){
  let nodes=[start,end];
  /* 다른 막대 묶음과 0.8 mm 이상 떨어져 지나가게(0.15 mm로는 인쇄하면 닿아 보임) */
  const GAP=0.8, grow=r=>({x:r.x-GAP,y:r.y-GAP,w:r.w+2*GAP,h:r.h+2*GAP});
  const pointDistance=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],dd=dx*dx+dy*dy,t=dd?clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/dd,0,1):0;return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);};
  const blocked=p=>obstacles.some(r=>p[0]>r.x-GAP&&p[0]<r.x+r.w+GAP&&p[1]>r.y-GAP&&p[1]<r.y+r.h+GAP)||leaders.some(l=>pointDistance(p,[l.x1,l.y1],[l.x2,l.y2])<0.2);
  if(blocked(start)||blocked(end))return null;
  for(const b of obstacles)for(const x of [b.x-GAP-0.1,b.x+b.w+GAP+0.1])for(const y of [b.y-GAP-0.1,b.y+b.h+GAP+0.1])nodes.push([x,y]);
  for(const l of leaders)for(const p of [[l.x1,l.y1],[l.x2,l.y2]])for(const dx of [-0.6,0.6])for(const dy of [-0.6,0.6])nodes.push([p[0]+dx,p[1]+dy]);
  // A leader leaves its own box through an edge. Those junctions are vertices
  // of the combined obstacle, even though neither is an original box corner.
  for(const l of leaders){const a=[l.x1,l.y1],b=[l.x2,l.y2],d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!d)continue;const ux=(b[0]-a[0])/d,uy=(b[1]-a[1])/d;
    for(const rect of obstacles){const range=isoSegmentRange(a,b,grow(rect));if(!range)continue;
      for(const t of range){const x=a[0]+t*(b[0]-a[0]),y=a[1]+t*(b[1]-a[1]);for(const along of [-0.6,0.6])for(const side of [-0.6,0.6])nodes.push([x+along*ux-side*uy,y+along*uy+side*ux]);}
    }
  }
  const keys=new Set();nodes=nodes.filter((p,i)=>{const key=p.map(v=>v.toFixed(4)).join(',');if(keys.has(key)||i>1&&blocked(p))return false;keys.add(key);return true;});
  let cache=routeVisibilityCaches.get(obstacles);if(!cache||cache.count!==leaders.length){cache={count:leaders.length,edges:new Map()};routeVisibilityCaches.set(obstacles,cache);}
  const visible=(a,b)=>{const key=[a,b].map(p=>p.map(v=>v.toFixed(4)).join(',')).sort().join('|');if(cache.edges.has(key))return cache.edges.get(key);const ok=!obstacles.some(rect=>isoSegmentRange(a,b,grow(rect)))&&!leaders.some(l=>{const c=[l.x1,l.y1],d=[l.x2,l.y2];return symbolCross({x1:a[0],y1:a[1],x2:b[0],y2:b[1]},l)||Math.min(pointDistance(a,c,d),pointDistance(b,c,d),pointDistance(c,a,b),pointDistance(d,a,b))<0.2;});cache.edges.set(key,ok);return ok;};
  const distances=nodes.map(()=>Infinity),previous=nodes.map(()=>-1),done=new Set();distances[0]=0;
  for(let step=0;step<nodes.length;step++){
    let current=-1;
    for(let i=0;i<nodes.length;i++)if(!done.has(i)&&(current<0||distances[i]+Math.hypot(nodes[i][0]-end[0],nodes[i][1]-end[1])<distances[current]+Math.hypot(nodes[current][0]-end[0],nodes[current][1]-end[1])))current=i;
    if(current<0||!Number.isFinite(distances[current]))return null;
    if(current===1){const path=[];for(let i=1;i>=0;i=previous[i])path.unshift(nodes[i]);return path;}
    done.add(current);
    for(let next=0;next<nodes.length;next++){
      if(done.has(next))continue;
      const distance=distances[current]+Math.hypot(nodes[current][0]-nodes[next][0],nodes[current][1]-nodes[next][1]);
      if(distance>=distances[next]||!visible(nodes[current],nodes[next]))continue;
      if(distance<distances[next]){distances[next]=distance;previous[next]=current;}
    }
  }
  return null;
}
function symbolLayout(P,map,L,units){
  let config=P,result=drawSymbolLayout(config,map,L,units);
  if(!result.sym)return result;
  const circles=sym=>sym.boxes.map(b=>({x:b.x+b.w/2,y:b.y+b.h/2,r:b.w/2-(sym.outside?3.4:0)}));
  const collides=sym=>sym.boxes.some((a,i)=>sym.boxes.slice(i+1).some(b=>{
    if(P.mode==='pie'){const pad=sym.outside?3.4:0;return Math.hypot(a.x+a.w/2-b.x-b.w/2,a.y+a.h/2-b.y-b.h/2)<(a.w+b.w)/2-2*pad-0.05;}
    return Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>0.05&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>0.05;
  }));
  if(P.mode==='pie'&&collides(result.sym)){
    const placed=[],slots=[];let fits=true;
    for(const c of circles(result.sym)){
      let choice=null;
      for(const delta of [0,...Array.from({length:40},(_,i)=>[1,-1].map(sign=>sign*(i+1)*c.r)).flat()]){
        const point={x:c.x,y:c.y+delta};
        if(point.y<c.r||point.y>L.h-c.r||placed.some(p=>Math.hypot(p.x-point.x,p.y-point.y)<p.r+c.r+0.1))continue;
        choice=point;break;
      }
      if(!choice){fits=false;break;}
      slots.push(choice);placed.push({...choice,r:c.r});
    }
    config=fits?{...P,_slots:slots}:{...P,place:'outside'};
    result=drawSymbolLayout(config,map,L,units);
  }
  if(P.mode==='bars'){
    const overlap=(a,b)=>Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>0.05&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>0.05;
    const reserved=['ubox','dbox','jbox'].filter(k=>L[k]).map(k=>KM.boxOf(L,L[k]));
    if(map.scale!==false){const bs=KM.scaleBarItems(L,map.scalePos).map(s=>s.t==='line'?{x:Math.min(s.x1,s.x2),y:Math.min(s.y1,s.y2),w:Math.abs(s.x2-s.x1),h:Math.abs(s.y2-s.y1)}:LG.bboxOf({style:MST},LG.makeItem(s.t,s)));const x=Math.min(...bs.map(b=>b.x)),y=Math.min(...bs.map(b=>b.y));reserved.push({x,y,w:Math.max(...bs.map(b=>b.x+b.w))-x,h:Math.max(...bs.map(b=>b.y+b.h))-y});}
    const conflicts=boxes=>{
      const set=new Set();
      boxes.forEach((a,i)=>boxes.slice(i+1).forEach((b,j)=>{if(overlap(a,b)){set.add(i);set.add(i+j+1);}}));
      boxes.forEach((b,i)=>{if(reserved.some(r=>overlap(b,r)))set.add(i);});
      return set;
    };
    const original=result.sym.boxes.map(b=>({...b}));
    const targets=result.sym.targets;
    const scales=original.map((_,i)=>conflicts(original).has(i)?0.6:1);
    config={...P,_barScales:scales};
    result=drawSymbolLayout(config,map,L,units);
    const pending=conflicts(result.sym.boxes);
    if(pending.size){
      const fixed=result.sym.boxes.filter((_,i)=>!pending.has(i)).concat(reserved);
      const offsets=result.sym.boxes.map((b,i)=>({x:b.x+b.w/2-(targets[i]?.x||0),y:b.y+b.h/2-(targets[i]?.y||0)}));
      const slots=Array(original.length).fill(null),routes=Array(original.length).fill(null),leaders=[];
      const routeOrder=[...pending].sort((a,b)=>Math.min(targets[b].x,L.w-targets[b].x)-Math.min(targets[a].x,L.w-targets[a].x));
      for(const index of pending.size>6?[]:routeOrder){
        const b=result.sym.boxes[index],target=targets[index];
        let choice=null;
        const candidates=[];
        const ys=new Set([Math.max(b.h/2+0.5,target.y),b.h/2+0.5]);
        for(const f of fixed){if(f.y-b.h/2-2>b.h/2)ys.add(f.y-b.h/2-2);ys.add(f.y+f.h+b.h/2+2);}
        for(let y=b.h/2+0.5;y<L.h+Math.ceil(pending.size/2)*(b.h+2);y+=b.h+2)ys.add(y);
        for(const side of [-1,1])for(const y of ys){const x=side<0?-b.w/2-2:L.w+b.w/2+2;candidates.push({x,y});}
        candidates.sort((a,b)=>Math.hypot(a.x-target.x,a.y-target.y)-Math.hypot(b.x-target.x,b.y-target.y));
        const obstacles=fixed.filter(f=>!reserved.includes(f)||target.x<f.x||target.x>f.x+f.w||target.y<f.y||target.y>f.y+f.h).concat(targets.filter((_,j)=>j!==index).map(t=>({x:t.x-0.1,y:t.y-0.1,w:0.2,h:0.2})));
        for(const point of candidates){
          const candidate={x:point.x-b.w/2,y:point.y-b.h/2,w:b.w,h:b.h};
          const clearance={x:candidate.x-0.85,y:candidate.y-0.85,w:candidate.w+1.7,h:candidate.h+1.7};
          if(fixed.some(f=>overlap({x:f.x-0.85,y:f.y-0.85,w:f.w+1.7,h:f.h+1.7},clearance))||leaders.some(l=>isoSegmentRange([l.x1,l.y1],[l.x2,l.y2],clearance)))continue;
          const route=barLeaderRoute([point.x,point.y],[target.x,target.y],obstacles,leaders);if(!route)continue;
          choice=point;routes[index]=route;fixed.push(candidate);
          for(let j=1;j<route.length;j++)leaders.push({x1:route[j-1][0],y1:route[j-1][1],x2:route[j][0],y2:route[j][1]});
          break;
        }
        if(choice)slots[index]={x:choice.x-offsets[index].x,y:choice.y-offsets[index].y};
      }
      config={...config,_barSlots:slots,_barRoutes:routes};
      result=drawSymbolLayout(config,map,L,units);
      const drawn=symbolLines(result.sym).filter(l=>l.class==='ksleader');
      const crossing=drawn.some((l,i)=>drawn.slice(i+1).some(o=>symbolCross(l,o)||symbolCross(o,l)));
      if(pending.size>6||conflicts(result.sym.boxes).size||crossing){
        // Dense maps need ordered boundary labels rather than a sequence of
        // shortest paths which can close off the remaining interior targets.
        const columnSlots=Array(original.length),columnRoutes=Array(original.length);
        for(const side of [-1,1]){
          const ids=targets.map((_,i)=>i).filter(i=>(targets[i].x<L.w/2?-1:1)===side).sort((a,b)=>targets[a].y-targets[b].y);
          const lanes=ids.length*0.35;let bottom=0;
          ids.forEach((i,j)=>{const b=result.sym.boxes[i],t=targets[i],offset=offsets[i],cx=side<0?-lanes-2-b.w/2:L.w+lanes+2+b.w/2,cy=Math.max(t.y+offset.y,bottom+b.h/2+2);
            bottom=cy+b.h/2;const center={x:cx-offset.x,y:cy-offset.y},lane=side<0?-1-(ids.length-j)*0.35:L.w+1+(ids.length-j)*0.35;
            const edge=side<0?cx+b.w/2-0.2:cx-b.w/2+0.2;
            columnSlots[i]=center;columnRoutes[i]=[[edge,center.y],[lane,center.y],[lane,t.y],[t.x,t.y]].filter((p,k,a)=>!k||Math.hypot(p[0]-a[k-1][0],p[1]-a[k-1][1])>1e-8);
          });
        }
        result=drawSymbolLayout({...P,_barScales:scales,_barSlots:columnSlots,_barRoutes:columnRoutes},map,L,units);
        result.warn.push('겹침을 피하려고 막대 묶음을 지도 양옆에 놓았어요. 그릴 지역을 줄이면 그림을 더 짧게 만들 수 있어요.');
      }
    }
  }
  if(P.mode==='pie'){
    const lines=symbolLines(result.sym);
    const cs=circles(result.sym);
    if(lines.some((line,i)=>lines.slice(i+1).some(other=>symbolCross(line,other))||cs.some(c=>symbolLineHitsCircle(line,c.x,c.y,c.r))))result=drawSymbolLayout({...config,_avoidLeaders:true,_routeLeaders:true},map,L,units);
  }
  const bounds=result.sym.boxes.map(b=>result.sym.outside?{x:b.x+3.4,y:b.y+3.4,w:b.w-6.8,h:b.h-6.8}:b);
  for(const l of symbolLines(result.sym))bounds.push({x:Math.min(l.x1,l.x2),y:Math.min(l.y1,l.y2),w:Math.abs(l.x2-l.x1),h:Math.abs(l.y2-l.y1)});
  for(const item of result.sym.labels)bounds.push(LG.bboxOf({style:MST},LG.makeItem(item.t,item)));
  const left=Math.min(0,...bounds.map(b=>b.x)),right=Math.max(L.w,...bounds.map(b=>b.x+b.w));
  const top=Math.min(0,...bounds.map(b=>b.y)),bottom=Math.max(L.h,...bounds.map(b=>b.y+b.h));
  const ext=result.sym.ext;
  if(left<-(ext.l||0)-0.05)ext.l=-left+0.1;
  if(right>L.w+(ext.r||0)+0.05)ext.r=right-L.w+0.1;
  if(top< -0.05)ext.t=-top+0.1;
  if(bottom>L.h+(ext.b||0)+0.05)ext.b=bottom-L.h+0.1;
  return result;
}

/* Synthetic/station contours. Coordinates use GRS80 / Korea 2000 unified CS. */
function stationXY(lat,lon){
  const a=6378137,f=1/298.257222101,e=f*(2-f),ep=e/(1-e),rad=Math.PI/180;
  const p=lat*rad,l=(lon-127.5)*rad,s=Math.sin(p),c=Math.cos(p),t=Math.tan(p),N=a/Math.sqrt(1-e*s*s),T=t*t,C=ep*c*c,A=l*c;
  const mer=q=>a*((1-e/4-3*e*e/64-5*e**3/256)*q-(3*e/8+3*e*e/32+45*e**3/1024)*Math.sin(2*q)+(15*e*e/256+45*e**3/1024)*Math.sin(4*q)-35*e**3/3072*Math.sin(6*q));
  return [1000000+0.9996*N*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*ep)*A**5/120),2000000+0.9996*(mer(p)-mer(38*rad)+N*t*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*ep)*A**6/720))];
}
function dateValue(v){ const m=String(v).match(/^(\d{1,2})\.(\d{1,2})$/); if(!m)return null;
  const month=+m[1],day=+m[2],d=new Date(Date.UTC(2001,month-1,day));
  return d.getUTCMonth()===month-1&&d.getUTCDate()===day?(d-Date.UTC(2001,0,1))/86400000+1:null; }
function isoPoints(P){return (Array.isArray(P.pts)?P.pts:[]).slice(0,500).filter(p=>p&&Number.isFinite(+p.lat)&&Number.isFinite(+p.lon)&&+p.lat>=32&&+p.lat<=40&&+p.lon>=123&&+p.lon<=133).map(p=>({lat:+p.lat,lon:+p.lon,v:P.date?dateValue(p.v):typeof p.v==='number'||typeof p.v==='string'?+p.v:NaN})).filter(p=>p.v!=null&&Number.isFinite(p.v));}
/* Thin-plate spline in centred UTM-K kilometres, with affine side constraints. */
const isoSurfaces=new WeakMap();
function solveSystem(matrix){
  const a=matrix.map(row=>row.slice()),n=a.length;
  for(let col=0;col<n;col++){
    let pivot=col;
    for(let row=col+1;row<n;row++) if(Math.abs(a[row][col])>Math.abs(a[pivot][col])) pivot=row;
    if(Math.abs(a[pivot][col])<1e-12) return null;
    [a[col],a[pivot]]=[a[pivot],a[col]];
    const divisor=a[col][col];
    for(let j=col;j<=n;j++) a[col][j]/=divisor;
    for(let row=0;row<n;row++){
      if(row===col) continue;
      const multiplier=a[row][col];
      for(let j=col;j<=n;j++) a[row][j]-=multiplier*a[col][j];
    }
  }
  return a.map(row=>row[n]);
}
function tpsSurface(pts,lambda){
  const smoothing=Number.isFinite(lambda)&&lambda>=0?lambda:pts.length*0.01;
  let cached=isoSurfaces.get(pts);
  if(cached&&cached.lambda===smoothing) return cached;
  const groups=new Map();
  for(const p of pts){
    const key=p.lat+','+p.lon;
    const group=groups.get(key)||{...p,sum:0,count:0};
    group.sum+=p.v;group.count++;groups.set(key,group);
  }
  const nodes=Array.from(groups.values(),p=>({xy:stationXY(p.lat,p.lon).map(v=>v/1000),v:p.sum/p.count}));
  if(nodes.length<3) return null;
  const n=nodes.length,origin=[0,1].map(k=>nodes.reduce((s,p)=>s+p.xy[k],0)/n);
  for(const p of nodes) p.xy=p.xy.map((v,k)=>v-origin[k]);
  const kernel=(x,y)=>{const r2=x*x+y*y;return r2>0?r2*Math.log(r2)/2:0;};
  const matrix=Array.from({length:n+3},()=>Array(n+4).fill(0));
  nodes.forEach((p,i)=>{
    nodes.forEach((q,j)=>{matrix[i][j]=kernel(p.xy[0]-q.xy[0],p.xy[1]-q.xy[1])+(i===j?smoothing:0);});
    const affine=[1,...p.xy];
    affine.forEach((v,k)=>{matrix[i][n+k]=v;matrix[n+k][i]=v;});
    matrix[i][n+3]=p.v;
  });
  const coefficients=solveSystem(matrix);
  if(!coefficients) return null;
  const evaluate=(lat,lon)=>{
    const xy=stationXY(lat,lon).map((v,k)=>v/1000-origin[k]);
    let value=coefficients[n]+coefficients[n+1]*xy[0]+coefficients[n+2]*xy[1];
    nodes.forEach((p,i)=>{value+=coefficients[i]*kernel(xy[0]-p.xy[0],xy[1]-p.xy[1]);});
    return value;
  };
  cached={lambda:smoothing,evaluate};isoSurfaces.set(pts,cached);
  return cached;
}
function interpolate(pts,lat,lon,lambda){return tpsSurface(pts,lambda)?.evaluate(lat,lon)??null;}
function isoFillStep(lo,hi){
  const bands=s=>Math.max(1,Math.ceil(hi/s)-Math.ceil(lo/s)+1);
  let s=Math.max(1,niceRound((hi-lo)/6));
  const nice=[1,1.5,2,2.5,3,4,5,6,7,8,10];
  for(let n=0;n<30&&bands(s)>5;n++){
    const e=10**Math.floor(Math.log10(s));
    s=nice.map(v=>v*e).find(v=>v>s*(1+1e-9))||e*15;
  }
  return s;
}
function isoContours(P){
  const pts=isoPoints(P);
  if(pts.length<3)return {pts,lines:[],step:1,warn:['등치선에는 유효한 지점이 3개 이상 필요해요.']};
  const lo=Math.min(...pts.map(p=>p.v)),hi=Math.max(...pts.map(p=>p.v));
  const step=Number.isFinite(+P.step)&&+P.step>0?+P.step:P.isoFill===true?isoFillStep(lo,hi):Math.max(1,niceRound((hi-lo)/6));
  if((hi-lo)/step>200)return {pts,lines:[],step,warn:['등치선 간격을 더 크게 정해 주세요.']};
  const nx=141,ny=131,x0=124,y0=32.5,h=0.05;
  const surface=tpsSurface(pts,P.lambda);
  if(!surface) return {pts,lines:[],step,warn:['지점이 한 직선에 놓여 등치선을 계산할 수 없어요.']};
  const grid=Array.from({length:ny},(_,j)=>Array.from({length:nx},(_,i)=>surface.evaluate(y0+j*h,x0+i*h)));
  const lines=[];
  for(let value=Math.ceil(lo/step)*step;value<hi;value+=step){
    const segs=[];
    for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
      const vs=[grid[j][i],grid[j][i+1],grid[j+1][i+1],grid[j+1][i]],cs=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]],es=[];
      for(let k=0;k<4;k++){
  const n=(k+1)%4;
  if((vs[k]>=value)===(vs[n]>=value))continue;
  const f=(value-vs[k])/(vs[n]-vs[k]);es.push([x0+(cs[k][0]+f*(cs[n][0]-cs[k][0]))*h,y0+(cs[k][1]+f*(cs[n][1]-cs[k][1]))*h]);}
      if(es.length===2)segs.push(es);else if(es.length===4){
  const high=vs.reduce((a,b)=>a+b,0)/4>=value;segs.push(high?[es[0],es[3]]:[es[0],es[1]],high?[es[1],es[2]]:[es[2],es[3]]);}
    }
    const key=p=>p.map(v=>v.toFixed(7)).join(',');
  const nodes=new Map();segs.forEach((s,i)=>s.forEach((p,end)=>{
  const k=key(p);
  if(!nodes.has(k))nodes.set(k,[]);nodes.get(k).push({i,end});}));
    const used=new Set();
    const walk=(i,start)=>{
  const chain=[segs[i][start]];
  let idx=i,end=start;while(!used.has(idx)){used.add(idx);
  const p=segs[idx][1-end];chain.push(p);
  const next=(nodes.get(key(p))||[]).find(n=>!used.has(n.i));
  if(!next)break;idx=next.i;end=next.end;}return chain;};
    for(const entries of nodes.values())if(entries.length===1&&!used.has(entries[0].i))lines.push({value,coords:walk(entries[0].i,entries[0].end)});
    segs.forEach((s,i)=>{
  if(!used.has(i))lines.push({value,coords:walk(i,0)});});
  }
  return {pts,lines,step,warn:[],grid:{values:grid,lon:x0,lat:y0,step:h},lambda:surface.lambda};
}
function isoSegmentRange(a,b,rect){
  let lo=0,hi=1;
  for(const [start,delta,min,max] of [[a[0],b[0]-a[0],rect.x,rect.x+rect.w],[a[1],b[1]-a[1],rect.y,rect.y+rect.h]]){
    if(Math.abs(delta)<1e-12){if(start<min||start>max)return null;continue;}
    const t0=(min-start)/delta,t1=(max-start)/delta;
    lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));
    if(lo>hi)return null;
  }
  return [lo,hi];
}
function isoLabelCrosses(rect,owner,mode,lines){
  for(const [id,line] of lines.entries()){
    if(id===owner&&mode==='inline')continue; // The owned stroke is cut at this box.
    const points=line.points;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],range=isoSegmentRange(a,b,rect);if(!range)continue;
      if(id===owner&&mode==='end'&&[points[0],points.at(-1)].some(end=>range.every(t=>Math.hypot(a[0]+(b[0]-a[0])*t-end[0],a[1]+(b[1]-a[1])*t-end[1])<=0.6)))continue;
      return true;
    }
  }
  return false;
}
const isoMainlands=new WeakMap();
function isoMainlandContains(L,point){
  let ring=isoMainlands.get(L.g);
  if(!ring){
    const merged=topojson.merge(L.g.t,L.g.obj.geometries.filter(g=>g.p.s!=='NK'));
    const rings=merged.type==='Polygon'?[merged.coordinates[0]]:merged.coordinates.map(p=>p[0]);
    const area=r=>Math.abs(r.reduce((sum,p,i)=>{const q=r[(i+1)%r.length];return sum+p[0]*q[1]-q[0]*p[1];},0));
    ring=rings.reduce((best,r)=>!best||area(r)>area(best)?r:best,null);
    isoMainlands.set(L.g,ring);
  }
  const p=KM.inv(L,...point);let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j];
    if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }
  return inside;
}
/* Reuse the sampled TPS surface; only clip and colour its value bands. */
function isoBands(model,L){
  if(!model.grid||!model.pts.length)return null;
  const lo=Math.min(...model.pts.map(p=>p.v)),hi=Math.max(...model.pts.map(p=>p.v));
  const levels=[];for(let v=Math.ceil(lo/model.step)*model.step;v<hi;v+=model.step)levels.push(+v.toPrecision(10));
  const colors=Array.from({length:levels.length+1},(_,i)=>{
    const t=levels.length?i/levels.length:0,pos=t*4,k=Math.min(3,Math.floor(pos)),f=pos-k;
    const a=parseInt(GRAY.ord[5][k].slice(1,3),16),b=parseInt(GRAY.ord[5][k+1].slice(1,3),16);
    return '#'+Math.round(a+(b-a)*f).toString(16).padStart(2,'0').repeat(3);
  });
  const paths=colors.map(()=>[]),g=model.grid,ny=g.values.length,nx=g.values[0].length;
  const band=v=>levels.findIndex(b=>v<b)<0?levels.length:levels.findIndex(b=>v<b);
  const point=(x,y)=>KM.toPage(L,...stationXY(g.lat+y*g.step,g.lon+x*g.step));
  const add=(b,poly)=>{if(poly.length<3)return;paths[b].push('M'+poly.map(p=>{const q=point(p[0],p[1]);return f2(q[0])+' '+f2(q[1]);}).join('L')+'Z');};
  const clip=(poly,v,above)=>{const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],ia=above?a[2]>=v:a[2]<=v,ib=above?b[2]>=v:b[2]<=v;if(ia)out.push(a);if(ia!==ib){const f=(v-a[2])/(b[2]-a[2]);out.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,v]);}}return out;};
  for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;){
    const cell=z=>[[z,y,g.values[y][z]],[z+1,y,g.values[y][z+1]],[z+1,y+1,g.values[y+1][z+1]],[z,y+1,g.values[y+1][z]]];
    const ps=cell(x),bs=ps.map(p=>band(p[2]));
    if(bs.every(b=>b===bs[0])){
      let end=x+1;while(end<nx-1&&cell(end).every(p=>band(p[2])===bs[0]))end++;
      const edge=[];for(let z=x;z<=end;z++)edge.push([z,y]);for(let z=end;z>=x;z--)edge.push([z,y+1]);
      add(bs[0],edge);x=end;continue;
    }
    for(const tri of [[ps[0],ps[1],ps[2]],[ps[0],ps[2],ps[3]]])for(let b=Math.min(...bs);b<=Math.max(...bs);b++){
      let poly=tri;if(b>0)poly=clip(poly,levels[b-1],true);if(b<levels.length&&poly.length)poly=clip(poly,levels[b],false);add(b,poly);
    }
    x++;
  }
  return {levels,colors,svg:paths.map((ds,i)=>`<path d="${ds.join('')}" fill="${colors[i]}" stroke="${colors[i]}" stroke-width="0.08" stroke-linejoin="round"/>`).join('')};
}
function isoLayout(P,map,L){
  const model=isoContours(P),lines=[],labels=[],taken=[];
  const labelPt=11*L.w/65;
  const bands=P.isoFill===true?isoBands(model,L):null;
  let bandLegend=null;
  if(bands){
    const pt=10*L.w/65,unit=typeof window!=='undefined'?window.GMDATA?.knormals?.vars?.[P.key]?.unit:null,u=['℃','mm','%'].includes(unit)?'('+unit+')':'';
    const cell=Math.max(5*L.w/65,...bands.levels.map(v=>tw(fmt(v),pt,'serif')+1.5)),uw=tw(u,pt,'serif'),width=cell*bands.colors.length+uw+1;
    const box={x:Math.max(0.5,L.w-width-0.5),y:0.6,w:width,h:9.5*L.w/65};
    const clear=width<L.w-1&&Array.from({length:80},(_,j)=>{const x=box.x+box.w*((j%10)+0.5)/10,y=box.y+box.h*(Math.floor(j/10)+0.5)/8;return KM.featuresAt(L,x,y).length;}).every(n=>n===0);
    bandLegend={...box,inside:clear,land:0,pt,cell,unit:u};
  }
  const reserved=['ubox','dbox'].filter(k=>L[k]).map(k=>KM.boxOf(L,L[k]));
  if(bandLegend?.inside)reserved.push(bandLegend);
  if(map.scale!==false){
    const boxes=KM.scaleBarItems(L).map(s=>s.t==='line'?{x:Math.min(s.x1,s.x2),y:Math.min(s.y1,s.y2),w:Math.abs(s.x2-s.x1),h:Math.abs(s.y2-s.y1)}:LG.bboxOf({style:MST},s));
    if(boxes.length){ const x=Math.min(...boxes.map(b=>b.x)),y=Math.min(...boxes.map(b=>b.y)); reserved.push({x,y,w:Math.max(...boxes.map(b=>b.x+b.w))-x,h:Math.max(...boxes.map(b=>b.y+b.h))-y}); }
  }
  const hitsReserved=b=>reserved.some(r=>Math.min(b.x+b.w,r.x+r.w)-Math.max(b.x,r.x)>0.05&&Math.min(b.y+b.h,r.y+r.h)-Math.max(b.y,r.y)>0.05);
  const audit={sources:[],seaGaps:[],discarded:[],inlineGaps:[],unexpectedLandGaps:[],retainedShortMainland:[],degenerate:[]};
  let svg='';
  const land=(p,jeju=null)=>KM.featuresAt(L,p[0],p[1]).some(f=>jeju==null||(f.p.s==='50')===jeju);
  const boxOffsets=Array.from({length:11},(_,i)=>i/10-0.5);
  const label=v=>{
  if(!P.date)return fmt(v);
  const d=new Date(Date.UTC(2001,0,Math.round(v)));
  return (d.getUTCMonth()+1)+'.'+d.getUTCDate();};
  for(const [contour,line] of model.lines.entries()){
    const page=line.coords.map(([lon,lat])=>KM.toPage(L,...stationXY(lat,lon)));
    const inJeju=L.jbox?line.coords.map(([lon,lat])=>{const [x,y]=stationXY(lat,lon),j=L.jbox;return x>=j.ox&&x<=j.ox+j.w&&y>=j.oy&&y<=j.oy+j.h;}):null;
    const source={contour,value:line.value,points:[],land:[],disposition:[]},runs=[];
    for(let i=1;i<page.length;i++){
      if(inJeju&&inJeju[i]!==inJeju[i-1]){if(runs.length)runs.at(-1).break=true;continue;}
      const a=page[i-1],b=page[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/0.15));
      for(let k=0;k<=n;k++){
        const p=[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n],previous=source.points.at(-1);
        if(previous&&Math.hypot(previous[0]-p[0],previous[1]-p[1])<1e-9)continue;
        // A mainland contour can pass through the inset's page coordinates.
        // Only a contour from Jeju's original extent belongs to that inset.
        const index=source.points.length,inside=land(p,inJeju?inJeju[i]:null);
        source.points.push(p);source.land.push(inside);source.disposition.push('unknown');
        let run=runs.at(-1);
        if(!run||run.break||run.inside!==inside){run={inside,indices:[]};runs.push(run);}
        run.indices.push(index);
      }
    }
    const closed=Math.hypot(line.coords[0][0]-line.coords.at(-1)[0],line.coords[0][1]-line.coords.at(-1)[1])<1e-5;
    if(closed&&runs.length>1&&runs[0].inside===runs.at(-1).inside){
      runs[0].indices=runs.at(-1).indices.concat(runs[0].indices);runs.pop();
    }
    for(const run of runs){
      const points=run.indices.map(i=>source.points[i]);
      const length=points.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p[0]-points[i][0],p[1]-points[i][1]),0);
      const record={contour,value:line.value,points,length};
      let disposition;
      if(!run.inside){
        const before=run.indices[0]-1,after=run.indices.at(-1)+1;
        const seaPoints=points.slice();
        if(before>=0&&source.land[before])seaPoints.unshift(source.points[before]);
        if(after<source.points.length&&source.land[after])seaPoints.push(source.points[after]);
        const gapLength=seaPoints.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p[0]-seaPoints[i][0],p[1]-seaPoints[i][1]),0);
        audit.seaGaps.push({...record,points:seaPoints,length:gapLength});disposition='sea';
      }
      else if(length<1e-8){audit.degenerate.push(record);disposition='zero-length';}
      else{
        const mainland=points.some(p=>isoMainlandContains(L,p)),short=length<L.w*0.03;
        if(short&&!mainland){audit.discarded.push({...record,mainland:false});disposition='short-island';}
        else{
          const j=L.jbox?.rect,jeju=!!j&&points.every(p=>p[0]>=j.x&&p[0]<=j.x+j.w&&p[1]>=j.y&&p[1]<=j.y+j.h);
          lines.push({value:line.value,points,contour,jeju,closed:closed&&runs.length===1});
          disposition='drawn';
          if(short)audit.retainedShortMainland.push({...record,mainland:true});
        }
      }
      for(const index of run.indices)source.disposition[index]=disposition;
    }
    audit.sources.push(source);
  }
  /* ───── 글자 배치(8차 M2): 기출처럼 모든 값 단계에 글자 1개 이상 ─────
     규칙: ① 그리는 모든 값 단계에 글자를 하나 이상 둔다 ② 한 선 조각에 최대 2개, 글자 중심끼리 6mm 이상 ③ 전체 상한은 값 단계 수×2
           ④ 닫힌 고리는 고리 위에 선을 끊고 선 방향으로 돌려 쓰고, 둘레가 글자 폭의 3배보다 짧으면 고리 안 가운데에 가로로 쓴다
     보간·선 계산(TPS·마칭 스퀘어)은 건드리지 않는다. 선 끊김은 글자 폭만큼 호 길이로 잘라, 기울어진 글자 상자와 선이 닿지 않게 한다. */
  const cums=lines.map(l=>{const c=[0];for(let i=1;i<l.points.length;i++)c.push(c[i-1]+Math.hypot(l.points[i][0]-l.points[i-1][0],l.points[i][1]-l.points[i-1][1]));return c;});
  const arcAt=(id,s)=>{
    const ps=lines[id].points,c=cums[id];s=Math.max(0,Math.min(c.at(-1),s));
    let lo=1,hi=ps.length-1;while(lo<hi){const m=(lo+hi)>>1;if(c[m]>=s)hi=m;else lo=m+1;}
    const d=c[lo]-c[lo-1],t=d?(s-c[lo-1])/d:0;
    return [ps[lo-1][0]+(ps[lo][0]-ps[lo-1][0])*t,ps[lo-1][1]+(ps[lo][1]-ps[lo-1][1])*t];
  };
  const rotCross=(cx,cy,w,h,ang,owner,mode)=>{
    const r=ang*Math.PI/180,co=Math.cos(-r),si=Math.sin(-r),box={x:-w/2,y:-h/2,w,h};
    for(const [id,line] of lines.entries()){
      if(id===owner&&mode==='inline')continue;
      const ps=line.points;
      for(let i=1;i<ps.length;i++){
        const a=[(ps[i-1][0]-cx)*co-(ps[i-1][1]-cy)*si,(ps[i-1][0]-cx)*si+(ps[i-1][1]-cy)*co];
        const b=[(ps[i][0]-cx)*co-(ps[i][1]-cy)*si,(ps[i][0]-cx)*si+(ps[i][1]-cy)*co];
        if(isoSegmentRange(a,b,box))return true;
      }
    }
    return false;
  };
  const pip=(ps,x,y)=>{let ins=false;for(let i=0,j=ps.length-1;i<ps.length;j=i++){const a=ps[i],b=ps[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])ins=!ins;}return ins;};
  const inlineCand=(id,s,w,h)=>{
    const hw=w/2+0.6,len=cums[id].at(-1);
    if(s-hw<0.3||s+hw>len-0.3)return null;
    const p=arcAt(id,s),a=arcAt(id,s-hw),b=arcAt(id,s+hw);
    let ang=Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI;if(ang>90)ang-=180;if(ang<-90)ang+=180;
    const dx=b[0]-a[0],dy=b[1]-a[1],cl=Math.hypot(dx,dy)||1;let dev=0;
    for(let k=0;k<=6;k++){const q=arcAt(id,s-hw+2*hw*k/6);dev=Math.max(dev,Math.abs((q[0]-a[0])*dy-(q[1]-a[1])*dx)/cl);}
    if(dev>h*0.5)return null;   // 글자 폭 안에서 선이 너무 휘면 글자가 선에서 벗어난다
    return {x:p[0],y:p[1],angle:ang,mode:'inline',arc:[s-hw,s+hw]};
  };
  const seaCand=(id,idx,w,h)=>{
    const ps=lines[id].points,p=ps[idx],q=ps[idx===0?Math.min(5,ps.length-1):Math.max(0,ps.length-6)],dx=p[0]-q[0],dy=p[1]-q[1],len=Math.hypot(dx,dy)||1;
    const dirs=[[dx/len,dy/len],[1,0],[-1,0],[0,1],[0,-1]];
    for(const dist of [1.5,2.5,4,6])for(const [ux,uy] of dirs){
      const z=[p[0]+ux*dist,p[1]+uy*dist];
      const clear=boxOffsets.every(ox=>boxOffsets.every(oy=>!land([z[0]+ox*w,z[1]+oy*h])));
      if(clear&&z[0]>w/2+0.5&&z[0]<L.w-w/2-0.5&&z[1]>h/2+0.5&&z[1]<L.h-h/2-0.5)return {x:z[0],y:z[1],angle:0,mode:'end'};
    }
    return null;
  };
  const centerCands=(id,w,h)=>{
    const ps=lines[id].points;let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
    for(const p of ps){x0=Math.min(x0,p[0]);y0=Math.min(y0,p[1]);x1=Math.max(x1,p[0]);y1=Math.max(y1,p[1]);}
    const out=[];
    for(let x=x0;x<=x1;x+=0.4)for(let y=y0;y<=y1;y+=0.4){
      const cs=[[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]];
      if(!cs.every(c=>pip(ps,c[0],c[1])))continue;
      let md=1e9;for(const p of ps){const ddx=Math.max(x-w/2-p[0],0,p[0]-(x+w/2)),ddy=Math.max(y-h/2-p[1],0,p[1]-(y+h/2));md=Math.min(md,Math.hypot(ddx,ddy));}
      if(md>=0.2)out.push({x,y,angle:0,mode:'center',score:md});
    }
    return out.sort((a,b)=>b.score-a.score).slice(0,6);
  };
  const candsFor=(id,w,h)=>{
    const line=lines[id],len=cums[id].at(-1),out=[];
    if(line.closed&&len<w*3)out.push(...centerCands(id,w,h));
    if(P.label!=='inline'&&!line.closed)for(const idx of [0,line.points.length-1]){const c=seaCand(id,idx,w,h);if(c)out.push(c);}
    for(const f of [0.5,0.25,0.75,0.37,0.63,0.15,0.85,0.45,0.55,0.3,0.7,...Array.from({length:39},(_,i)=>(i+1)/40)]){const c=inlineCand(id,len*f,w,h);if(c)out.push(c);}
    if(P.label==='inline'&&!line.closed)for(const idx of [0,line.points.length-1]){const c=seaCand(id,idx,w,h);if(c)out.push(c);}
    if(line.closed)out.push(...centerCands(id,w,h));
    return out;
  };
  const nearbyCands=(id,w,h)=>{
    const ps=lines[id].points,out=[];
    const anchors=[ps[0],ps.at(-1),...Array.from({length:9},(_,i)=>arcAt(id,cums[id].at(-1)*(i+1)/10))];
    for(const p of anchors)for(const gap of [0.35,0.8,1.5,2.5])for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
      const x=p[0]+dx*(w/2+gap),y=p[1]+dy*(h/2+gap);
      out.push({x,y,angle:0,mode:'adjacent',anchor:p});
    }
    return out;
  };
  const arcsOf=new Map();
  const valid=(id,c,w,h)=>{
    const b={x:c.x-w/2,y:c.y-h/2,w,h},r=c.angle*Math.PI/180;
    const ex=Math.abs(Math.cos(r))*w/2+Math.abs(Math.sin(r))*h/2,ey=Math.abs(Math.sin(r))*w/2+Math.abs(Math.cos(r))*h/2,bb={x:c.x-ex,y:c.y-ey,w:2*ex,h:2*ey};
    for(const q of [b,bb])if(q.x<0.5||q.y<0.5||q.x+q.w>L.w-0.5||q.y+q.h>L.h-0.5||hitsReserved(q))return false;
    if(L.jbox){const j=L.jbox.rect;for(const q of [b,bb])if((lines[id].jeju||ovl(q,j))&&!(q.x>j.x+0.2&&q.y>j.y+0.2&&q.x+q.w<j.x+j.w-0.2&&q.y+q.h<j.y+j.h-0.2))return false;}
    if(taken.some(t=>Math.hypot(t.x-c.x,t.y-c.y)<6))return false;
    if(labels.some(l=>Math.min(bb.x+bb.w,l.x+l.w)-Math.max(bb.x,l.x)>-0.3&&Math.min(bb.y+bb.h,l.y+l.h)-Math.max(bb.y,l.y)>-0.3))return false;
    const mode=c.mode==='inline'?'inline':c.mode==='end'?'end':'strict';
    if(isoLabelCrosses({x:b.x-0.03,y:b.y-0.03,w:b.w+0.06,h:b.h+0.06},id,mode,lines))return false;
    if(c.mode==='inline'){
      if(c.angle!==0&&rotCross(c.x,c.y,w,h,c.angle,id,'inline'))return false;
      if((arcsOf.get(id)||[]).some(a=>c.arc[0]<a[1]+0.3&&a[0]<c.arc[1]+0.3))return false;
    }
    return true;
  };
  const levels=[...new Set(lines.map(l=>l.value))].sort((a,b)=>a-b),cap=Math.max(1,levels.length*2);
  const order=lines.map((_,i)=>i).filter(i=>lines[i].points.length>=2).sort((a,b)=>cums[b].at(-1)-cums[a].at(-1));
  const placeOn=(id,second,fallback=false)=>{
    const text=label(lines[id].value),w=tw(text,labelPt,'serif')+1,h=labelPt*PT*1.25;
    const cs=(fallback?nearbyCands(id,w,h):candsFor(id,w,h)).filter(c=>valid(id,c,w,h));
    if(!cs.length)return false;
    let c=cs[0];
    if(second){const same=labels.filter(l=>lines[l.line].value===lines[id].value);
      if(same.length)c=cs.map(x=>({x,d:Math.min(...same.map(l=>Math.hypot(l.x+l.w/2-x.x,l.y+l.h/2-x.y)))})).sort((a,b)=>b.d-a.d)[0].x;}
    taken.push({x:c.x,y:c.y});
    if(c.arc)arcsOf.set(id,[...(arcsOf.get(id)||[]),c.arc]);
    labels.push({x:c.x-w/2,y:c.y-h/2,w,h,text,angle:c.angle,line:id,mode:c.mode});
    return true;
  };
  const countOf=v=>labels.filter(l=>lines[l.line].value===v).length,perLine=id=>labels.filter(l=>l.line===id).length;
  // Reserve space for the least flexible levels first; a short coastal stage
  // must not lose its only position to the second label of a long contour.
  const priority=levels.slice().sort((a,b)=>Math.max(...order.filter(i=>lines[i].value===a).map(i=>cums[i].at(-1)))-Math.max(...order.filter(i=>lines[i].value===b).map(i=>cums[i].at(-1))));
  // Give the separate Jeju inset a value before mainland repetitions use the
  // two-label budget. The original contour values and interpolation are kept.
  for(const v of priority){const ids=order.filter(i=>lines[i].jeju&&lines[i].value===v);if(!ids.some(id=>placeOn(id,false)))ids.some(id=>placeOn(id,false,true));}
  for(const v of priority){
    if(countOf(v))continue;
    const ids=order.filter(i=>lines[i].value===v);
    if(!ids.some(id=>placeOn(id,false)))ids.some(id=>placeOn(id,false,true));
  }
  for(const id of order){                                                                                  // 2차: 남는 예산으로 값마다 두 번째
    if(labels.length>=cap)break;
    if(countOf(lines[id].value)>=2||perLine(id)>=2)continue;
    placeOn(id,true);
  }
  audit.unlabeledLevels=levels.filter(v=>countOf(v)===0);
  for(const [lineId,line] of lines.entries()){
    const ps=line.points,cum=cums[lineId],len=cum.at(-1);
    const gaps=(arcsOf.get(lineId)||[]).map(g=>[Math.max(0,g[0]),Math.min(len,g[1])]);
    // Cut the full label footprint as well as its tangential arc, including
    // steep labels whose horizontal bounds extend beyond that arc.
    for(const l of labels.filter(l=>l.line===lineId&&l.mode==='inline')){
      const r=l.angle*Math.PI/180,ex=Math.abs(Math.cos(r))*l.w/2+Math.abs(Math.sin(r))*l.h/2,ey=Math.abs(Math.sin(r))*l.w/2+Math.abs(Math.cos(r))*l.h/2;
      const cx=l.x+l.w/2,cy=l.y+l.h/2;
      const rects=[{x:l.x-0.2,y:l.y-0.2,w:l.w+0.4,h:l.h+0.4},{x:cx-ex-0.2,y:cy-ey-0.2,w:ex*2+0.4,h:ey*2+0.4}];
      for(let j=1;j<ps.length;j++)for(const box of rects){const rg=isoSegmentRange(ps[j-1],ps[j],box);if(rg)gaps.push([cum[j-1]+(cum[j]-cum[j-1])*rg[0],cum[j-1]+(cum[j]-cum[j-1])*rg[1]]);}
    }
    gaps.sort((a,b)=>a[0]-b[0]);
    for(let j=1;j<gaps.length;){if(gaps[j][0]<=gaps[j-1][1]+1e-8){gaps[j-1][1]=Math.max(gaps[j-1][1],gaps[j][1]);gaps.splice(j,1);}else j++;}
    let d='';
    const emit=(s0,s1)=>{
      if(s1-s0<1e-6)return;
      const pts=[arcAt(lineId,s0)];
      for(let i=0;i<ps.length;i++)if(cum[i]>s0+1e-9&&cum[i]<s1-1e-9)pts.push(ps[i]);
      pts.push(arcAt(lineId,s1));
      d+='M'+pts.map(p=>f2(p[0])+' '+f2(p[1])).join('L');
    };
    if(!gaps.length){d='M'+ps.map(p=>f2(p[0])+' '+f2(p[1])).join('L');}
    else{
      let s=0;
      for(const g of gaps){emit(s,Math.max(s,g[0]));s=Math.max(s,g[1]);const points=[arcAt(lineId,g[0]),...ps.filter((_,j)=>cum[j]>g[0]&&cum[j]<g[1]),arcAt(lineId,g[1])];audit.inlineGaps.push({contour:line.contour,value:line.value,line:lineId,points,mode:'inline'});}
      emit(s,len);
    }
    svg+=`<path d="${d}" fill="none" stroke="#000" stroke-width="0.15"/>`;
  }
  for(const l of labels)svg+=`<text x="${f2(l.x+l.w/2)}" y="${f2(l.y+l.h/2)}" text-anchor="middle" dominant-baseline="central" font-family="serif" font-size="${labelPt*PT}" transform="rotate(${f2(l.angle)} ${f2(l.x+l.w/2)} ${f2(l.y+l.h/2)})">${l.text}</text>`;
  const warn=model.warn.slice();
  if(bands&&bands.colors.length>=6)warn.push('띠가 많아 회색 구별이 어려워요. 간격을 넓혀 보세요.');
  const visible=!bands||P.isoEdges===true;
  return {fill:{},legend:null,warn,iso:{svg:visible?svg:'',lines,labels:visible?labels:[],model,audit,bands,bandLegend}};
}

/* ───────── 바탕 지도(패널 나란히) ───────── */
const GAP=4, TITLE_H=8.5;
let DISPLAY_SCALE=1;
function base(doc,bubbleBottom=14){
  DISPLAY_SCALE=Math.max(20,+doc.map?.width||65)/65; LEG_PT=12*DISPLAY_SCALE;
  MST=Object.assign({serif:'hysm',gothic:'hyjg',latin:'times',size:10,lw:0.15},doc.style||{});
  const panels=(doc.panels&&doc.panels.length?doc.panels:[{}]).slice(0,3);
  const out=[]; const warn=[]; let x=0, H=0; const parts=[];
  for(let i=0;i<panels.length;i++){
    const P=panels[i]; const map=Object.assign(KM.normalizeMap(doc.map),{shade:{},statStyle:true});
    if(!Object.prototype.hasOwnProperty.call(doc.map||{},'scale'))map.scale=!['ordinal','bars','pie','bubble'].includes(P.mode);
    if(P.mode==='flow'){map.level='sido';map.statBottom=14*DISPLAY_SCALE;map.scalePos='bl';if(!P.flowWidth)map.frame=true;}
    if(P.mode==='dots')map.scalePos='bl';
    const kice=doc.legendPos!=='right';
    if(kice){
      if(['ordinal','bars'].includes(P.mode))Object.assign(map,{frame:true,jejuInset:'bl',statMinAspect:1.5,scalePos:'tl'});
      if(P.mode==='interval')Object.assign(map,{frame:true,statBottom:30*DISPLAY_SCALE,scalePos:'tl',statCombineIslands:true});
      if(P.mode==='pie')map.statBottom=26*DISPLAY_SCALE;
      if(P.mode==='bubble')map.statBottom=bubbleBottom*DISPLAY_SCALE;
      if(P.mode==='bubble'){map.scalePos='tl';map.frame=true;}
      if(P.mode==='cond')map.scalePos='tl';
    }
    if(P.mode==='iso'){
      map.frame=true;
      if(P.isoFill)map.statTop=12*DISPLAY_SCALE;
      if(kice&&!P.isoFill)Object.assign(map,{jejuInset:'br',statMinAspect:1.38,statJejuLabels:true});
      if(P.isoBounds!==true&&!(P.isoFill&&P.isoBounds!==false))Object.assign(map,{level:'sido',sidoLines:false,nkdo:false,han:false,rivers:[],roads:[]});
      else delete map.sidoLines;
    }
    let L=KM.layout(map); if(!L){ warn.push('지도 범위를 고르세요.'); return null; }
    const scaleBefore=map.scale!==false?scaleLandHits(L,KM.scaleBarItems(L,map.scalePos)):[];
    if(scaleBefore.length)map.scalePos='below';
    const units=unitsOf(map,L); let C=P.mode==='flow'?flowLayout(P,map,L,units):P.mode==='dots'?dotsLayout(P,map,L,units):P.mode==='iso'?isoLayout(P,map,L):isSym(P.mode)?symbolLayout(P,map,L,units):classify(P,units);
    if(P.mode==='dots'){
      if(map.scale!==false){
        const boxes=KM.scaleBarItems(L,'bl').map(it=>it.t==='line'?{x:Math.min(it.x1,it.x2),y:Math.min(it.y1,it.y2),w:Math.abs(it.x2-it.x1),h:Math.abs(it.y2-it.y1)}:LG.bboxOf({style:MST},LG.makeItem(it.t,it)));
        const hits=C.sym?.dotPoints.some(d=>boxes.some(b=>Math.hypot(Math.max(b.x-d.x,0,d.x-b.x-b.w),Math.max(b.y-d.y,0,d.y-b.y-b.h))<d.r+0.2));
        if(hits){map.scalePos='below';C.warn.push('축척이 점을 가리지 않도록 지도 아래로 옮겼어요.');}
      }
    }
    C.warn=mergedWarn(entry(P.key),units,P.vals).concat(C.warn); warn.push(...C.warn.map(w=>panels.length>1?`${PANEL_KO[i]} ${w}`:w));
    map.shade=Object.assign({},C.fill,P.extraShade||{});
    const r=KM.render(map); if(!r) return null;
    const E=(C.sym&&C.sym.ext)||{l:0,r:0,b:0}; const y=(panels.length>1||P.title?TITLE_H*DISPLAY_SCALE:0)+(E.t||0)+(C.iso?.bands&&!C.iso.bandLegend?.inside?11:0);
    const mx=x+E.l;    /* 지도 왼쪽 위: 기호 여백(왼쪽 원그래프)만큼 오른쪽으로 */
    parts.push({i,scaleBefore,x:mx,y,w:r.w,h:r.h,L:r.L,map,C,svg:r.svg,ox:x,ow:E.l+r.w+E.r});
    x+=E.l+r.w+E.r+GAP; H=Math.max(H,y+r.h+Math.max(0,E.b));
  }
  const W=x-GAP;
  let svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${f2(W)}mm" height="${f2(H)}mm" viewBox="0 0 ${f2(W)} ${f2(H)}">`;
  /* 패널마다 무늬 id가 겹치지 않게 바꾼다 */
  for(const p of parts){
    let mapSVG=p.svg;
    if(p.C.iso?.bands){const land=mapSVG.match(/<path d="([^"]*)" fill="#fff" stroke="none"[^>]*\/?\s*>/);if(land)mapSVG=mapSVG.replace(land[0],land[0]+`<defs><clipPath id="isoFill${p.i}"><path d="${land[1]}"/></clipPath></defs><g clip-path="url(#isoFill${p.i})">${p.C.iso.bands.svg}</g>`);}
    svg+=mapSVG.replace(/kmHatch/g,'kmHatch'+p.i).replace(/kmDots/g,'kmDots'+p.i).replace(/kmSkClip/g,'kmSkClip'+p.i).replace(/kmLandR?/g,m=>m+p.i)
    .replace(/^<svg /,`<svg x="${f2(p.x)}" y="${f2(p.y)}" `).replace(/ width="[\d.]+mm" height="[\d.]+mm"/,` width="${f2(p.w)}" height="${f2(p.h)}"`);
  }
  /* 기호(원그래프·비례 원·막대)는 지도 위에 따로 그린다(지도 기준 좌표 → 쪽 좌표) */
  for(const p of parts) if(p.C.sym&&p.C.sym.svg){ svg+=`<g transform="translate(${f2(p.x)} ${f2(p.y)})">${p.C.sym.svg.replace(/ksDots/g,'ksDots'+p.i).replace(/ksHatch/g,'ksHatch'+p.i)}</g>`;
    p.C.sym.labels=p.C.sym.labels.map(l=>Object.assign({},l,{x:l.x+p.x,y:l.y+p.y})); p.C.sym.boxes=p.C.sym.boxes.map(b=>({x:b.x+p.x,y:b.y+p.y,w:b.w,h:b.h})); }
  for(const p of parts) if(p.C.iso){ const land=p.svg.match(/<path d="([^"]*)" fill="#fff" stroke="none"/);if(land)svg+=`<defs><clipPath id="isoLand${p.i}"><path d="${land[1]}"/></clipPath></defs><g transform="translate(${f2(p.x)} ${f2(p.y)})"><g clip-path="url(#isoLand${p.i})">${p.C.iso.svg.replace(/<text[\s\S]*?<\/text>/g,'')}</g>${(p.C.iso.svg.match(/<text[\s\S]*?<\/text>/g)||[]).join('')}</g>`; }
  svg+='</svg>';
  return {svg,w:W,h:H,parts,warn};
}

/* 글자 너비(mm): 브라우저에서는 LG의 실제 글꼴 재기를 쓰고, 없으면 어림 */
let MST=null;
function tw(s,pt,fam){ if(typeof LG!=='undefined'&&LG.labelBox&&MST){ try{ return LG.labelBox({style:MST},{t:'text',text:String(s),size:pt,fam:fam||'gothic'}).w+0.3; }catch(e){} } return textW(s,pt)*1.08+0.3; }
function textW(s,pt){ let em=0; for(const ch of String(s)){ if(/[가-힣ㄱ-ㅎ]/.test(ch)) em+=1; else if(/[()（）]/.test(ch)) em+=0.36; else if(ch===' ') em+=0.3; else if(/[~·,.]/.test(ch)) em+=0.42; else if(/[A-Z%]/.test(ch)) em+=0.7; else em+=0.52; } return em*pt*PT; }

/* 쪽 위 상자들이 땅을 덮는 정도(패널 기준) */
function landIn(part,r){ const L=part.L; const q={x:r.x-part.x,y:r.y-part.y,w:r.w,h:r.h}; if(q.x<0||q.y<0||q.x+q.w>part.w||q.y+q.h>part.h) return 1;
  let n=0,c=0; for(let i=0;i<10;i++) for(let j=0;j<8;j++){ const px=q.x+q.w*(i+0.5)/10, py=q.y+q.h*(j+0.5)/8; n++; if(KM.featuresAt(L,px,py).length) c++; } return c/n; }
const ovl=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;

/* ───────── 범례 항목 ───────── */
let LEG_PT=12;
function swatchItems(fill,x,y,w,h){
  const pattern=['dots','hatch'].includes(fill),out=[{t:'rect',x,y,w,h,fill:pattern?'#ffffff':fill,stroke:'solid',lw:0.12,km:'kstat'}];
  if(fill==='dots')for(let xx=0.45;xx<w;xx+=0.9)for(let yy=0.45;yy<h;yy+=0.9)out.push({t:'dot',x:x+xx,y:y+yy,r:0.1,km:'kstat'});
  if(fill==='hatch')for(let c=0.5;c<w+h;c+=0.8){const x0=Math.max(0,c-h),y0=Math.min(h,c),x1=Math.min(w,c),y1=Math.max(0,c-w);out.push({t:'line',x1:x+x0,y1:y+y0,x2:x+x1,y2:y+y1,lw:0.12,dash:'solid',km:'kstat'});}
  return out;
}
function legendSize(lg){
  const pt=lg.kind==='flow'?65*DISPLAY_SCALE*0.042/PT:LEG_PT;
  const fs=pt*PT, row=fs*1.55, sw=fs*1.9, sh=fs*1.05, pad=1.2;
  if(lg.kind==='flow'){const sample=lg.rows.some(r=>typeof r.dash==='string')?8.8*DISPLAY_SCALE:sw;return {w:pad*2+sample+1.5+Math.max(...lg.rows.map(r=>tw(r.label,pt)),lg.title?tw(lg.title,pt)-sample:0),h:pad*2+row*(lg.rows.length+(lg.title?1:0)),fs,row,sw:sample,pad,pt};}
  if(lg.kind==='bubbleTypes'){const pt=9.5*DISPLAY_SCALE,fs=pt*PT,row=fs*1.55,d=fs*0.9,lines=lg.rows.map(r=>{const t=String(r.label);return t.length>4?[t.slice(0,Math.ceil(t.length/2)),t.slice(Math.ceil(t.length/2))]:[t];});return {w:pad*2+d+1.2+Math.max(...lines.flat().map(t=>tw(t,pt))),h:pad*2+lines.reduce((n,r)=>n+r.length,0)*row,fs,row,pad,d,pt,lines};}
  if(lg.kind==='ordinal'){ const n=lg.tones.length; const lab=tw('높음',LEG_PT); return {w:pad*2+sw+1.2+lab, h:pad*2+n*sh, fs,sw,sh,row,pad}; }
  if(lg.kind==='bubble'){ const R0=lg.rads[0]; const vw=Math.max(...lg.vals.map(v=>tw(fmt(v/(lg.divisor||1)),LEG_PT))); const t=tw(lg.title,LEG_PT);
    const titlePt=Math.min(LEG_PT,LEG_PT*(pad*2+2*R0+1.6+vw)/(pad*2+t));
    return {w:pad*2+2*R0+1.6+vw, h:pad*2+row+Math.max(2*R0,lg.vals.length*fs*1.12)+0.6, fs,sw,sh,row,pad,R0,vw,titlePt}; }
  const tw0=Math.max(...lg.rows.map(r=>tw(r.label,LEG_PT)), lg.title?tw(lg.title,LEG_PT)-sw-1.2:0);
  return {w:pad*2+sw+1.2+tw0, h:pad*2+(lg.title?row:0)+lg.rows.length*row-(row-sh)*0.4, fs,sw,sh,row,pad};
}
function legendItems(lg,x,y){
  const z=legendSize(lg); const it=[];
  it.push({t:'rect',x,y,w:z.w,h:z.h,fill:'white',stroke:'solid',lw:0.15,km:'kstat'});
  if(lg.kind==='flow'){
    let yy=y+z.pad;if(lg.title){it.push({t:'text',x:x+z.pad,y:yy,text:lg.title,size:z.pt,fam:'gothic',align:'left',box:'none',km:'kstat'});yy+=z.row;}
    for(const r of lg.rows){
      const mid=yy+z.fs/2,sx=x+z.pad,ex=sx+z.sw;
      if(r.fill){it.push(...swatchItems(r.fill,sx,yy,z.sw,z.fs),{t:'text',x:ex+1.5,y:yy,text:r.label,size:z.pt,fam:'gothic',align:'left',box:'none',km:'kstat'});yy+=z.row;continue;}
      let tail=sx;
      if(r.dash){
        // The general arrow renderer enlarges dashes with stroke width. A short
        // legend needs the route's physical dash lengths and two full cycles.
        tail=ex-1.5*DISPLAY_SCALE;
        const pattern=r.dash.split(' ').map(v=>+v*DISPLAY_SCALE);
        for(let xx=sx,j=0;xx<tail;j++){const end=Math.min(tail,xx+pattern[j%pattern.length]);if(j%2===0)it.push({t:'line',x1:xx,y1:mid,x2:end,y2:mid,lw:0.3*DISPLAY_SCALE,dash:'solid',km:'kstat'});xx=end;}
      }
      it.push({t:'arrow',x1:tail,y1:mid,x2:ex,y2:mid,lw:r.width||0.3*DISPLAY_SCALE,ksColor:r.width?'#4c4c4c':null,ksHead:1.6*DISPLAY_SCALE,dash:'solid',head:'end',bend:0,km:'kstat'},{t:'text',x:ex+1.5,y:yy,text:r.label,size:z.pt,fam:'gothic',align:'left',box:'none',km:'kstat'});yy+=z.row;
    }return it;
  }
  if(lg.kind==='dot'){it.push({t:'dot',x:x+z.pad+z.sw/2,y:y+z.pad+z.sh/2,r:0.595,km:'kstat'},{t:'text',x:x+z.pad+z.sw+1.2,y:y+z.pad+z.sh/2-z.fs/2,text:lg.rows[0].label,size:LEG_PT,fam:'gothic',align:'left',box:'none',km:'kstat'});return it;}
  if(lg.kind==='bubbleTypes'){let yy=y+z.pad;lg.rows.forEach((r,i)=>{it.push({t:'ell',cx:x+z.pad+z.d/2,cy:yy+z.fs/2,rx:z.d/2,ry:z.d/2,fill:r.fill,dash:'solid',lw:0.15,km:'kstat'});for(const text of z.lines[i]){it.push({t:'text',x:x+z.pad+z.d+1.2,y:yy,text,size:z.pt,fam:'serif',align:'left',box:'none',km:'kstat'});yy+=z.row;}});return it;}
  if(lg.kind==='ordinal'){
    const x0=x+z.pad, y0=y+z.pad;
    lg.tones.forEach((f,i)=>it.push({t:'rect',x:x0,y:y0+i*z.sh,w:z.sw,h:z.sh,fill:f,stroke:'solid',lw:0.12,km:'kstat'}));
    const tx=x0+z.sw+0.9, bot=y0+lg.tones.length*z.sh;
    it.push({t:'text',x:tx,y:y0-0.1,text:'높음',size:LEG_PT,fam:'gothic',align:'left',box:'none',km:'kstat'});
    it.push({t:'text',x:tx,y:bot-z.fs*1.05,text:'낮음',size:LEG_PT,fam:'gothic',align:'left',box:'none',km:'kstat'});
    const ax=tx+tw('높음',LEG_PT)/2-0.15; it.push({t:'arrow',x1:ax,y1:y0+z.fs*1.35,x2:ax,y2:bot-z.fs*1.25,lw:0.3,head:'both',dash:'solid',bend:0,km:'kstat'});
    return it;
  }
  if(lg.kind==='bubble'){
    it.push({t:'text',x:x+z.pad,y:y+z.pad,text:lg.title,size:z.titlePt||LEG_PT,fam:'gothic',align:'left',box:'none',km:'kstat'});
    const cx=x+z.pad+z.R0, base=y+z.pad+z.row+2*z.R0+0.2, xe=cx+z.R0+1.2;
    let ty=-1e9;   /* 값 글자는 위에서부터, 서로 겹치지 않게 아래로 민다 */
    lg.rads.forEach((r,i)=>{ const cy=base-r; it.push({t:'ell',cx,cy,rx:r,ry:r,dash:'solid',lw:0.15,fill:i===0?'white':'none',km:'kstat'});
      ty=base-2*r-z.fs/2; const ly=base-2*r;
      it.push({t:'line',x1:cx,y1:base-2*r,x2:xe,y2:ly,lw:0.1,dash:'dash',km:'kstat'});
      it.push({t:'text',x:xe+0.4,y:ty,text:fmt(lg.vals[i]/(lg.divisor||1)),size:LEG_PT,fam:'serif',align:'left',box:'none',km:'kstat'}); });
    return it;
  }
  let yy=y+z.pad;
  if(lg.title){ it.push({t:'text',x:x+z.pad,y:yy,text:lg.title,size:LEG_PT,fam:'gothic',align:'left',box:'none',km:'kstat'}); yy+=z.row; }
  for(const r of lg.rows){ it.push(...swatchItems(r.fill,x+z.pad,yy,z.sw,z.sh));
    it.push({t:'text',x:x+z.pad+z.sw+1.2,y:yy+z.sh/2-z.fs/2,text:r.label,size:LEG_PT,fam:'gothic',align:'left',box:'none',km:'kstat'}); yy+=z.row; }
  return it;
}

/* ───────── 저절로 놓는 항목(제목·축척·범례·아랫줄) ───────── */
const VER_NOTE={a:'* 지도는 2026년 행정 구역 개편 이전을 나타냄.',b:'* 지도는 2026년 행정 구역 개편 이후를 나타냄.'};
function autoItems(doc,B){
  if(!B) return {items:[],w:0,h:0};
  MST=Object.assign({serif:'hysm',gothic:'hyjg',latin:'times',size:10,lw:0.15},doc.style||{});
  const items=[]; const occ=[],scaleBoxes=[],legendBoxes=[]; const many=B.parts.length>1;
  const scale=Math.max(20,+doc.map?.width||65)/65, T_PT=14.25*scale;
  LEG_PT=12*scale;
  /* 제목 (가)(나)(다) */
  for(const p of B.parts){ const P=doc.panels&&doc.panels[p.i]||{}; const t=P.title!=null?P.title:(many?PANEL_KO[p.i]:'');
    if(t){ items.push({t:'text',x:p.x+p.w/2,y:0.3,text:t,size:T_PT,fam:'serif',align:'center',box:'none',km:'kstat'}); } }
  let sbBot=0;
  /* 축척(패널마다) */
  const sharedScale=doc.legendPos!=='right'&&B.parts.length>1&&B.parts.every(p=>doc.panels[p.i].mode==='topbottom');
  for(const p of B.parts){ if(p.map.scale===false||sharedScale&&p.i>0) continue; const sb=KM.scaleBarItems(p.L,sharedScale?'below':p.map.scalePos);
    if(doc.panels[p.i].mode==='dots'){const left=Math.min(...sb.map(s=>s.t==='line'?Math.min(s.x1,s.x2):LG.bboxOf(doc,LG.makeItem(s.t,s)).x));if(left<0.3)for(const s of sb){if(s.t==='line'){s.x1+=0.3-left;s.x2+=0.3-left;}else s.x+=0.3-left;}}
    const dx=sharedScale?(B.w/2-(Math.min(...sb.map(s=>s.t==='line'?Math.min(s.x1,s.x2):s.x))+Math.max(...sb.map(s=>s.t==='line'?Math.max(s.x1,s.x2):s.x)))/2)-p.x:0;
    if(dx)for(const s of sb){if(s.t==='line'){s.x1+=dx;s.x2+=dx;}else s.x+=dx;}
    for(const s of sb){ const o=Object.assign({},s,{km:'kstat'}); if(o.t==='line'){ o.x1+=p.x; o.x2+=p.x; o.y1+=p.y; o.y2+=p.y; } else { o.x+=p.x; o.y+=p.y; } items.push(o); }
    const xs=sb.flatMap(s=>s.t==='line'?[s.x1,s.x2]:[s.x,s.x+2.5]), ys=sb.flatMap(s=>s.t==='line'?[s.y1,s.y2]:[s.y,s.y+3]);
    occ.push({x:p.x+Math.min(...xs)-0.5,y:p.y+Math.min(...ys)-0.5,w:Math.max(...xs)-Math.min(...xs)+1,h:Math.max(...ys)-Math.min(...ys)+1}); sbBot=Math.max(sbBot,p.y+Math.max(...ys)+0.6);
    const bs=sb.map(s=>s.t==='line'?{x:Math.min(s.x1,s.x2),y:Math.min(s.y1,s.y2),w:Math.abs(s.x2-s.x1),h:Math.abs(s.y2-s.y1)}:LG.bboxOf(doc,LG.makeItem(s.t,s)));
    const x=Math.min(...bs.map(b=>b.x)),y=Math.min(...bs.map(b=>b.y));scaleBoxes.push({x:x+p.x,y:y+p.y,w:Math.max(...bs.map(b=>b.x+b.w))-x,h:Math.max(...bs.map(b=>b.y+b.h))-y,landHits:scaleLandHits(p.L,sb,doc).map(q=>[q[0]+p.x,q[1]+p.y])});
    occ.push(scaleBoxes.at(-1));
    if(p.L.ubox) occ.push(Object.assign({},KM.boxOf(p.L,p.L.ubox),{x:KM.boxOf(p.L,p.L.ubox).x+p.x,y:KM.boxOf(p.L,p.L.ubox).y+p.y}));
    if(p.L.dbox){ const b=KM.boxOf(p.L,p.L.dbox); occ.push({x:b.x+p.x,y:b.y+p.y,w:b.w,h:b.h}); } }
  /* 기호 글자(조각 비율·합계)와 기호 자리 */
  for(const p of B.parts) if(p.C.sym){ items.push(...p.C.sym.labels); occ.push(...p.C.sym.boxes); }
  /* 범례: 모든 패널의 범례 꼴이 같으면 하나, 다르면 패널마다 */
  const lgs=B.parts.map(p=>p.C.legend);
  const same=lgs.every(l=>l&&lgs[0]&&l.sig===lgs[0].sig);
  let W=Math.max(B.w,...scaleBoxes.map(b=>b.x+b.w)), H=Math.max(B.h,sbBot);   /* 축척의 실제 글자 상자까지 포함 */
  for(const p of B.parts)if(p.C.iso?.bands){
    const b=p.C.iso.bands,m=p.C.iso.bandLegend,pt=m.pt,cell=m.cell,u=m.unit;
    const width=cell*b.colors.length,x=p.x+m.x,y=p.y+(m.inside?m.y:-10);
    b.colors.forEach((fill,i)=>items.push({t:'rect',x:x+i*cell,y,w:cell,h:2.5,fill,stroke:'solid',lw:0.12,km:'kstat'}));
    b.levels.forEach((v,i)=>items.push({t:'text',x:x+(i+1)*cell,y:y+3.2,text:fmt(v),size:pt,fam:'serif',align:'center',box:'none',km:'kstat'}));
    if(u)items.push({t:'text',x:x+width+0.6,y:y+3.2,text:u,size:pt,fam:'serif',align:'left',box:'none',km:'kstat'});
    legendBoxes.push({x,y,w:m.w,h:m.h,inside:m.inside,land:m.land});W=Math.max(W,x+m.w);
  }
  let legendY=0.8;
  const putSide=lg=>{
    const z=legendSize(lg), x=B.w+2;
    items.push(...legendItems(lg,x,legendY));
    W=Math.max(W,x+z.w);
    H=Math.max(H,legendY+z.h);
    legendY+=z.h+2;
  };
  const putInside=(lg,p,left=false)=>{
    const z=legendSize(lg);let x=left?p.x+1:p.x+p.w-z.w-1,y=p.y+p.h-z.h-1;
    if(lg.kind==='flow'){let found=null;for(let yy=y;yy>=p.y+p.h*0.45&&!found;yy-=scale)for(let xx=x;xx>=p.x+p.w*0.5;xx-=scale){const q={x:xx,y:yy,w:z.w,h:z.h};if(!landRectHit(p.L,{...q,x:xx-p.x,y:yy-p.y})&&!occ.some(o=>ovl(o,q))&&!(p.C.sym?.flowRoutes||[]).some(r=>r.points.slice(1).some((b,i)=>isoSegmentRange(r.points[i],b,{...q,x:xx-p.x,y:yy-p.y})))){found=q;break;}}if(!found){putSide(lg);return;}x=found.x;y=found.y;}
    const box={x,y,w:z.w,h:z.h};
    if(z.w>p.w-2||landIn(p,box)>0.005||occ.some(o=>ovl(o,box))){putSide(lg);return;}
    items.push(...legendItems(lg,x,y));legendBoxes.push({...box,inside:true,land:landIn(p,box)});occ.push(box);
  };
  const putBubblePair=(lg,p)=>{
    const types={kind:'bubbleTypes',rows:lg.kinds},a=legendSize(types),b=legendSize(lg);
    const symbolBoxes=B.parts.flatMap(p=>p.C.sym?.boxes||[]),other=occ.filter(o=>!symbolBoxes.includes(o));
    const clear=q=>q.x>=p.x+0.3&&q.x+q.w<=p.x+p.w-0.3&&q.y>=p.y+0.3&&q.y+q.h<=p.y+p.h-0.3&&!landRectHit(p.L,{x:q.x-p.x-0.15,y:q.y-p.y-0.15,w:q.w+0.3,h:q.h+0.3})&&!other.some(o=>ovl(o,q))&&!symbolBoxes.some(o=>Math.hypot(Math.max(q.x-(o.x+o.w/2),0,o.x+o.w/2-q.x-q.w),Math.max(q.y-(o.y+o.h/2),0,o.y+o.h/2-q.y-q.h))<o.w/2+0.15);
    const jj=largestUnitCenter(p.L,{code:'50'}),target=jj?p.y+jj[1]-3*scale:p.y+p.h-a.h-1;
    const candidates=[a,b].map((z,i)=>{
      const choices=[],targetX=i?p.x+p.w-z.w-1:p.x+1;
      for(let yy=p.y+p.h-z.h-0.5;yy>=p.y+0.5;yy-=scale)for(let xx=p.x+0.5;xx<=p.x+p.w-z.w-0.5;xx+=scale){const q={x:xx,y:yy,w:z.w,h:z.h};if(clear(q))choices.push(q);}
      return choices.sort((a,b)=>Math.abs(a.y-target)+0.35*Math.abs(a.x-targetX)-Math.abs(b.y-target)-0.35*Math.abs(b.x-targetX));
    });
    let boxes=null;
    for(const left of candidates[0]){const right=candidates[1].find(q=>!ovl(left,q));if(right){boxes=[left,right];break;}}
    const inside=!!boxes;
    if(!boxes)boxes=[{x:p.x+1,y:H+2,w:a.w,h:a.h},{x:Math.max(p.x+1+a.w+2,p.x+p.w-b.w-1),y:H+2,w:b.w,h:b.h}];
    items.push(...legendItems(types,boxes[0].x,boxes[0].y),...legendItems(lg,boxes[1].x,boxes[1].y));
    legendBoxes.push(...boxes.map(q=>({...q,inside,land:inside?landIn(p,q):0})));occ.push(...boxes);
    W=Math.max(W,...boxes.map(q=>q.x+q.w));H=Math.max(H,...boxes.map(q=>q.y+q.h));
  };
  if(doc.legendPos==='right'){
    if(same&&lgs[0])putSide(lgs[0]);else for(const lg of lgs)if(lg)putSide(lg);
  }else{
    const horizontal=B.parts.every(p=>['topbottom','bars'].includes(doc.panels[p.i].mode));
    if(horizontal&&same&&lgs[0]){
      const lg=lgs[0],fs=LEG_PT*PT,pad=1.2,sw=fs*1.9,sh=fs*1.05,gap=1.5;
      const widths=lg.rows.map(r=>sw+gap+tw(r.label,LEG_PT)+4*scale),width=widths.reduce((a,b)=>a+b,0)+pad*2,x=Math.max(0,(B.w-width)/2),y=H+2;
      items.push({t:'rect',x,y,w:width,h:sh+pad*2,fill:'white',stroke:'solid',lw:0.15,km:'kstat'});
      let xx=x+pad;for(const [j,r] of lg.rows.entries()){items.push(...swatchItems(r.fill,xx,y+pad,sw,sh),{t:'text',x:xx+sw+gap,y:y+pad+sh/2-fs/2,text:r.label,size:LEG_PT,fam:'gothic',align:'left',box:'none',km:'kstat'});xx+=widths[j];}
      W=Math.max(W,x+width);H=y+sh+pad*2;
    }else for(const p of B.parts){const lg=lgs[p.i];if(!lg)continue;if(lg.kind==='bubble'&&lg.kinds)putBubblePair(lg,p);else if(['ordinal','interval','pie','bubble','flow'].includes(doc.panels[p.i].mode))putInside(lg,p);else putSide(lg);}
  }
  const F=Object.assign({show:true,notes:[],verNote:true},doc.foot||{});
  if(F.show){ const fpt=12.2*scale, fs=fpt*PT, lh=fs*1.45; let y=H+1.0;
    const notes=(F.notes||[]).filter(Boolean).slice(); const ver=(doc.map&&doc.map.ver)||'b';
    /* 지표 각주(예: 2차 산업의 범위)와 막대 설명은 자동으로 */
    for(const p of B.parts){ const e=entry((doc.panels[p.i]||{}).key); if(e&&e.footnote&&isSym((doc.panels[p.i]||{}).mode)&&!notes.includes(e.footnote)) notes.push(e.footnote);
      const lg=p.C.legend; if(lg&&lg.note&&!notes.includes(lg.note)) notes.push(lg.note); }
    if(F.verNote) notes.push(VER_NOTE[ver]||'');
    const inds=B.parts.map(p=>entry((doc.panels[p.i]||{}).key)).filter(Boolean);
    const years=[...new Set(inds.map(e=>e.year).filter(Boolean))]; const srcs=[...new Set(inds.map(e=>e.src).filter(Boolean))];
    const year=F.year!=null?F.year:(years.length===1?years[0]:''); const src=F.src!=null?F.src:srcs.join('·');
    for(const n of notes.filter(Boolean)){
      let line='';for(const ch of n){if(line&&tw(line+ch,fpt,'gothic')>W){items.push({t:'text',x:0,y,text:line,size:fpt,fam:'gothic',align:'left',box:'none',km:'kstat'});y+=lh;line='';}line+=ch;}
      if(line){items.push({t:'text',x:0,y,text:line,size:fpt,fam:'gothic',align:'left',box:'none',km:'kstat'});y+=lh;}
    }
    const last=y;
    if(year) items.push({t:'text',x:0,y:last,text:`(${year})`,size:fpt,fam:'serif',align:'left',box:'none',km:'kstat'});
    /* 오른쪽 끝: 지도·범례·각주 중 가장 넓은 곳에 맞춘다 */
    W=Math.max(W,...items.filter(it=>it.t==='rect').map(it=>it.x+it.w));
    if(src){ const s=`(${src})`; items.push({t:'text',x:W-tw(s,fpt,'gothic')+0.3,y:last,text:s,size:fpt,fam:'gothic',align:'left',box:'none',km:'kstat'}); }
    if(year||src) y+=lh;
    H=y+0.4; }
  return {items,w:W,h:H,scaleBoxes,legendBoxes};
}

/* 한 번에: 바탕 + 항목 */
function geometry(doc,B,A){
  const geom={page:{w:A.w,h:A.h},panels:[],legends:[],scaleBefore:[],scale:[],boxes:[],symbols:[],dots:[],dotCounts:[],flows:[],leaders:[],isoTexts:[],iso:{lines:[],owners:[],labels:[]},movedCircles:[],symbolExpansion:[],barHeights:[],barScales:[],overlapRatios:[]};
  for(const p of B.parts){
    geom.panels.push({x:p.x,y:p.y,w:p.w,h:p.h});
    if(p.scaleBefore.length)geom.scaleBefore.push({panel:p.i,hits:p.scaleBefore});
    if(p.C.iso){
      const ownerOffset=geom.iso.owners.length?Math.max(...geom.iso.owners)+1:0;
      const labels=p.C.iso.labels.map(l=>({...l,x:l.x+p.x,y:l.y+p.y,name:l.text,line:l.line+ownerOffset}));
      geom.isoTexts.push(...labels);geom.iso.labels.push(...labels);
      Array.from(p.C.iso.svg.matchAll(/<path d="([^"]*)"/g)).forEach((match,line)=>{
        let previous=null;
        for(const token of match[1].matchAll(/([ML])\s*(-?[\d.]+)\s+(-?[\d.]+)/g)){
          const point=[+token[2]+p.x,+token[3]+p.y];
          if(token[1]==='L'&&previous){geom.iso.lines.push([previous,point]);geom.iso.owners.push(line+ownerOffset);}
          previous=point;
        }
      });
    }
    if(!A.scaleBoxes&&p.map.scale!==false){ const ss=KM.scaleBarItems(p.L,p.map.scalePos); const bb=ss.map(s=>s.t==='line'?{x:Math.min(s.x1,s.x2),y:Math.min(s.y1,s.y2),w:Math.abs(s.x2-s.x1),h:Math.abs(s.y2-s.y1)}:LG.bboxOf(doc,LG.makeItem(s.t,s)));
      if(bb.length){ const x=Math.min(...bb.map(b=>b.x)),y=Math.min(...bb.map(b=>b.y)); geom.scale.push({x:x+p.x,y:y+p.y,w:Math.max(...bb.map(b=>b.x+b.w))-x,h:Math.max(...bb.map(b=>b.y+b.h))-y}); } }
    for(const [key,kind] of [['ubox','ulleung'],['dbox','dokdo'],['jbox','jeju']]) if(p.L[key]){ const b=KM.boxOf(p.L,p.L[key]); geom.boxes.push({...b,x:b.x+p.x,y:b.y+p.y,kind}); }
    const sym=p.C.sym; if(!sym) continue; const mode=doc.panels[p.i].mode;
    for(const d of sym.dotPoints||[])geom.dots.push({...d,x:d.x+p.x,y:d.y+p.y});
    geom.dotCounts.push(...(sym.dotCounts||[]));
    for(const r of sym.flowRoutes||[])geom.flows.push({...r,points:r.points.map(q=>[q[0]+p.x,q[1]+p.y]),junctions:r.junctions.map(q=>[q[0]+p.x,q[1]+p.y])});
    geom.movedCircles.push(...(sym.moved||[]));geom.symbolExpansion.push((sym.ext.l||0)+(sym.ext.r||0));geom.barHeights.push(...(sym.barHeights||[]));
    geom.barScales.push(...(sym.barScales||[]));if(mode==='bubble')geom.overlapRatios.push(sym.overlapRatio||0);
    for(const b of sym.boxes){ const pad=mode==='pie'&&sym.outside?3.4:0;
      geom.symbols.push(mode==='bars'?{kind:mode,...b}:{kind:mode,cx:b.x+b.w/2,cy:b.y+b.h/2,r:b.w/2-pad}); }
    for(const m of sym.svg.replace(/<defs>[\s\S]*?<\/defs>/g,'').matchAll(/<(line|circle)\s+([^>]+)>/g)){ const v={}; for(const a of m[2].matchAll(/(\w+)="([^"]*)"/g)) v[a[1]]=a[2];
      if(m[1]==='line'&&(mode==='pie'||v.class==='ksleader')) geom.leaders.push({x1:+v.x1+p.x,y1:+v.y1+p.y,x2:+v.x2+p.x,y2:+v.y2+p.y});
      if(m[1]==='circle'&&(v.class==='ksanchor'||+v.r===0.5)) geom.dots.push({x:+v.cx+p.x,y:+v.cy+p.y}); }
  }
  if(A.scaleBoxes)geom.scale.push(...A.scaleBoxes);
  for(const it of A.items) if(it.t==='rect'&&it.fill==='white'&&it.km==='kstat'){const b={x:it.x,y:it.y,w:it.w,h:it.h};geom.legends.push({...b,...A.legendBoxes?.find(q=>q.x===b.x&&q.y===b.y)});}
  for(const b of A.legendBoxes||[])if(!geom.legends.some(q=>q.x===b.x&&q.y===b.y))geom.legends.push(b);
  return geom;
}
function compose(doc){ let B=base(doc); if(!B) return null; let A=autoItems(doc,B);
  // A regional close-up can have less sea than the national reference. Try the
  // smallest extra bottom margin that fits the measured size legend before a band.
  if(doc.legendPos!=='right'&&doc.panels?.some(p=>p.mode==='bubble')&&A.legendBoxes.some(b=>b.inside===false)){
    for(const bottom of [18,22,26]){const next=base(doc,bottom),auto=autoItems(doc,next);B=next;A=auto;if(!A.legendBoxes.some(b=>b.inside===false))break;}
  }
  return {base:B,items:A.items,w:A.w,h:A.h,warn:B.warn,geom:geometry(doc,B,A)}; }
function freshPanel(key){ return {key:key||'',mode:'topbottom',n:5,classes:null,breaks:null,title:null}; }

return {scaleLandHits,flowBreaks,canSum,setStat,stat,entry,valueOf,unitsOf,classify,symbolLayout,base,autoItems,compose,niceBreaks,niceRound,freshPanel,GRAY,PANEL_KO,PART_FILL,SYM_MODES,textW,legendSize,isoContours,isoLayout,isoPoints,interpolate,stationXY};
})();
