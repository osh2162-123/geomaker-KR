/* 한국 통계 지도: 한국지리 백지도와 같은 바탕 엔진(KM) 위에, 통계값(GMDATA.kstat)으로 칠한 지도를 1~3장 나란히 만든다.
   그리기는 통계 지도 엔진 SM(sengine.js)이 하고, 이 파일은 설정 칸·문장 해석·저장을 맡는다.
   한국지리 백지도(kmap)의 코드·저장 형식은 건드리지 않는다. 작업 파일은 app:"kstat", 자동 저장은 localStorage wgkstat-editor-v1 */
HUB.def('kstat',function(ROOT){
'use strict';
const KEY='wgkstat-editor-v1';
const $=s=>ROOT.querySelector(s);
const stage=$('#ksStage');
function h(tag,attrs,...kids){
  const e=document.createElement(tag);
  if(attrs) for(const [k,v] of Object.entries(attrs)){
    if(v==null||v===false) continue;
    if(k==='class') e.className=v; else if(k.startsWith('on')) e.addEventListener(k.slice(2),v); else if(v===true) e.setAttribute(k,''); else e.setAttribute(k,String(v));
  }
  for(const c of kids.flat()) if(c!=null&&c!==false) e.append(c.nodeType?c:document.createTextNode(String(c)));
  return e;
}
const STAT=(window.GMDATA&&window.GMDATA.kstat)||null;
SM.setStat(STAT);
const HAS=!!KM.data()&&!!STAT&&!!STAT.ind;
const IND=(STAT&&STAT.ind)||{};
const FLOW=(window.GMDATA&&window.GMDATA.kflow)||null;
if(FLOW)IND.migration={id:'migration',ko:'시도 간 인구 이동',level:'sido',flow:true,unit:FLOW.unit,year:FLOW.year,src:FLOW.src,tbl:FLOW.tbl,pairs:FLOW.pairs,alias:['인구 이동','전출','전입','흐름','유선']};
const hasOwn=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const NORMALS=(window.GMDATA&&window.GMDATA.knormals)||{stations:[],skip:[],vars:{}};
const CLIMATE=NORMALS.vars||{};
const isClimate=id=>hasOwn(CLIMATE,id);
function climatePoints(id){ const skip=new Set((NORMALS.skip||[]).map(String)), vals=CLIMATE[id].vals||{};
  return (NORMALS.stations||[]).filter(s=>!skip.has(String(s.id))&&Number.isFinite(vals[s.id])&&Number.isFinite(s.lat)&&Number.isFinite(s.lon))
    .map(s=>({n:s.n,lat:s.lat,lon:s.lon,v:vals[s.id]})); }
const CLIMATE_LIST=Object.entries(CLIMATE).map(([id,i])=>({id,ko:i.ko,unit:i.unit,alias:[],parts:false}));
/* 지도에 쓸 수 있는 지표: 값이 하나인 것, 그리고 구성(조각) 자료가 있는 것(parts). 유선도용 flow는 다음 묶음 */
const LIST=Object.entries(IND).filter(([id,i])=>i).map(([id,i])=>({id,ko:i.ko,level:i.level,unit:i.unit,alias:i.alias||[],parts:Array.isArray(i.parts)}));
const isParts=id=>hasOwn(IND,id)&&Array.isArray(IND[id].parts);
const MODES=[['topbottom','상위·하위'],['cond','조건'],['ordinal','단계'],['interval','구간']];
const SYMS=[['pie','원그래프'],['bars','막대'],['bubble','비례 원']];   /* 기호 방식: pie·bars는 조각 자료가 있는 지표만 */
const ALL_MODES=[...MODES,...SYMS,['flow','흐름 화살표'],['dots','점묘도']];
const B2A=(()=>{ const m={}; for(const [a,b] of Object.entries((STAT&&STAT.a2b)||{})) m[b]=a; return m; })();
const MODE_HELP={topbottom:'상위 N개는 진한 회색, 하위 N개는 연한 회색으로 칠해요. 값과 지표 이름은 그림에 안 나와요.',cond:'조건에 맞는 지역만 한 가지 회색으로 칠해요.',ordinal:'값의 높고 낮음을 단계 회색으로 나타내요. 범례에는 숫자 없이 높음↕낮음만 써요.',interval:'값의 구간별로 칠하고 범례에 이상~미만을 적어요.',
  pie:'지역마다 구성 비율을 원그래프로 그려요. 지역이 8곳 이하면 지도 밖에 놓고 지시선으로 이어요.',bars:'지역 안에 조각별 작은 막대를 그려요.',bubble:'값이 클수록 큰 원을 그려요. 원끼리 겹쳐도 자리는 그대로예요.',flow:'출발지별 상위 목적지로 향하는 이동을 화살표로 그려요.',dots:'점 하나가 같은 수량을 나타내요. 같은 자료와 설정은 항상 같은 점 위치로 그려요.'};

/* ───────── 상태 ───────── */
const hasInd=id=>hasOwn(IND,id)&&!!IND[id];
const okKey=k=>typeof k==='string'&&/^[A-Za-z0-9_]{1,40}$/.test(k)&&!['__proto__','constructor','prototype'].includes(k);
function firstKey(){ return hasInd('aged_ratio')?'aged_ratio':(LIST[0]?LIST[0].id:''); }
function freshDoc(){
  const d=LG.freshDoc('kstat');
  d.map=Object.assign(KM.freshMap(),{ver:'a',verPick:true,level:'sgg',metro:'split',width:65});
  delete d.map.scale;
  d.panels=[SM.freshPanel(firstKey())];
  d.foot={show:true,notes:[],verNote:true,year:null,src:null};
  return d;
}
function cleanPanel(p){
  p=p&&typeof p==='object'?p:{}; const q=SM.freshPanel(okKey(p.key)?p.key:'');
  if(isClimate(q.key)){
    q.mode='iso'; q.pts=climatePoints(q.key);
    q.step=typeof p.step==='number'&&Number.isFinite(p.step)&&p.step>0?p.step:null;
    q.label=p.label==='inline'?'inline':'end'; q.isoBounds=typeof p.isoBounds==='boolean'?p.isoBounds:undefined; q.isoFill=p.isoFill===true; q.isoEdges=p.isoEdges===true;
    q.title=typeof p.title==='string'?p.title.slice(0,20):null;
    return q;
  }
  if(ALL_MODES.some(m=>m[0]===p.mode)) q.mode=p.mode;
  if(IND[q.key]?.flow){q.mode='flow';q.flowFrom=Array.isArray(p.flowFrom)?[...new Set(p.flowFrom.map(String).filter(c=>/^\d{2}$/.test(c)))].slice(0,4):['11'];q.flowN=Number.isFinite(p.flowN)?Math.max(1,Math.min(10,Math.round(p.flowN))):3;q.flowWidth=p.flowWidth===true;if(Array.isArray(p.flowBreaks)&&p.flowBreaks.length===2&&p.flowBreaks.every(Number.isFinite)&&p.flowBreaks[0]>0&&p.flowBreaks[1]>p.flowBreaks[0])q.flowBreaks=p.flowBreaks.slice();}
  else if(q.mode==='flow')q.mode='topbottom';
  if(q.mode==='dots'){if(!SM.canSum(IND[q.key]))q.mode='topbottom';else q.dotValue=Number.isFinite(p.dotValue)&&p.dotValue>0?p.dotValue:null;}
  if(q.mode==='bubble'&&isParts(q.key)&&Array.isArray(p.bubbleParts)){const n=IND[q.key].parts.length;q.bubbleParts=[...new Set(p.bubbleParts.filter(i=>typeof i==='number'&&Number.isInteger(i)&&i>=0&&i<n))].slice(0,3);if(!q.bubbleParts.length)q.bubbleParts=null;}
  if(['outside','inside'].includes(p.place)) q.place=p.place;   /* 자동은 값 없음 */
  if(Array.isArray(p.pick)){ const pk=p.pick.map(String).filter(c=>/^\d{2,5}$/.test(c)).slice(0,300); q.pick=pk.length?pk:null; }
  const n=Math.round(+p.n); if(n>=1&&n<=10) q.n=n;
  const c=Math.round(+p.classes); q.classes=c>=2&&c<=5?c:null;
  q.breaks=Array.isArray(p.breaks)&&p.breaks.length<=4&&p.breaks.every(x=>isFinite(+x))?p.breaks.map(Number):null;
  if(['>=','>','<=','<'].includes(p.op)) q.op=p.op;
  if(p.v!=null&&p.v!==''&&isFinite(+p.v)) q.v=+p.v;
  const r=Math.round(+p.rank); if(r>=1&&r<=300) q.rank=r;
  q.label=typeof p.label==='string'&&p.label?p.label.slice(0,60):null;
  q.title=typeof p.title==='string'?p.title.slice(0,20):null;
  /* 고친 값: 지표를 알아야 검증할 수 있다(모르면 버림). 조각 지표는 그 지표의 조각 수와 같은 숫자 배열만, 그 밖의 지표는 숫자 하나만 */
  if(p.vals&&typeof p.vals==='object'){ const v={}; const ind=hasInd(q.key)?IND[q.key]:null; const np=ind&&Array.isArray(ind.parts)?ind.parts.length:0;
    const num=y=>(typeof y==='number'&&isFinite(y))||(typeof y==='string'&&y.trim()!==''&&isFinite(+y));
    for(const [k,x] of Object.entries(p.vals)){ if(!ind||!/^\d{2,5}$/.test(k)) continue;
      if(np){ if(Array.isArray(x)&&x.length===np&&x.every(num)) v[k]=x.map(Number); }
      else if(!Array.isArray(x)&&num(x)) v[k]=+x; }
    q.vals=Object.keys(v).length?v:null; }
  /* 지표와 방식이 맞지 않으면 맞춘다(원그래프·막대는 조각 자료가 있는 지표만) */
  if(isParts(q.key)&&q.mode!=='dots'&&!SYMS.some(m=>m[0]===q.mode)) q.mode='pie';
  else if(!isParts(q.key)&&(q.mode==='pie'||q.mode==='bars')) q.mode='topbottom';
  return q;
}
function norm(d0){
  if(!d0||d0.app!=='kstat') return freshDoc();
  const d=GG.clean(d0); const x=LG.normalizeDoc(d); if(x.app!=='kstat') return freshDoc();
  x.legendPos=d.legendPos==='right'?'right':'kice';
  x.map=KM.normalizeMap(d.map);
  if(typeof d.map?.scale!=='boolean')delete x.map.scale;
  x.map.metro=d.map&&d.map.metro==='merge'?'merge':'split';
  if(x.map.area!=='sido'&&!KM.REGIONS.some(R=>R.id===x.map.area)) x.map.area='sk';
  x.map.sido=Array.isArray(x.map.sido)?x.map.sido.filter(c=>/^\d{2}$/.test(String(c))).slice(0,17).map(String):[];
  if(x.map.area==='sido'&&!x.map.sido.length) x.map.area='sk';
  x.map.level=x.map.level==='sido'?'sido':'sgg';
  /* 광역시·특별시 구 나누기: split(나누기·기본) / merge(한 덩어리)만 허용(옛 문서의 auto·누락은 split으로) */
  { const u=Array.isArray(d.map&&d.map.units)?d.map.units.map(String).filter(c=>/^\d{5}$/.test(c)).slice(0,60):[]; x.map.units=u.length?u:null; }
  x.panels=(Array.isArray(d.panels)?d.panels:[]).slice(0,3).map(cleanPanel); if(!x.panels.length) x.panels=[SM.freshPanel(firstKey())];
  /* GG.clean이 < > 글자를 지우므로 비교 기호는 정리 전 원본에서 읽어 허용 목록으로 검증한다 */
  x.panels.forEach((q,i)=>{ const raw=Array.isArray(d0.panels)&&d0.panels[i]; const o=raw&&raw.op; if(['>=','>','<=','<'].includes(o)) q.op=o; });
  const f=d.foot&&typeof d.foot==='object'?d.foot:{};
  x.foot={show:f.show!==false,verNote:f.verNote!==false,notes:(Array.isArray(f.notes)?f.notes:[]).map(String).filter(Boolean).slice(0,5).map(s=>s.slice(0,100)),
    year:typeof f.year==='string'&&f.year?f.year.slice(0,12):null,src:typeof f.src==='string'&&f.src?f.src.slice(0,60):null};
  x.items=(x.items||[]).filter(it=>it&&it.km!=='kstat');
  return x;
}
function loadLocal(){ try{ const s=localStorage.getItem(KEY); return s?norm(JSON.parse(s)):null; }catch(e){ return null; } }
let doc=loadLocal()||freshDoc(), saveT=0, warns=[];
const saveable=()=>Object.assign({},doc,{base:null,items:doc.items.filter(it=>it.km!=='kstat')});
function saveLocal(){ clearTimeout(saveT); saveT=setTimeout(()=>{ try{ localStorage.setItem(KEY,JSON.stringify(saveable())); }catch(e){} },300); }
function toast(msg){ const t=$('#ksToast'); t.textContent=msg; t.classList.add('on'); clearTimeout(toast.t); toast.t=setTimeout(()=>t.classList.remove('on'),2800); }

/* ───────── 그리기 ───────── */
function rebuild(){
  SM.setStat(STAT); warns=[]; let r=null;
  try{ r=HAS?SM.compose(doc):null; }catch(e){ console.error(e); warns.push('지도를 그리는 중에 문제가 생겼어요. 설정을 바꿔 보세요.'); }
  doc.items=doc.items.filter(it=>it.km!=='kstat');
  if(!r){ doc.base=null; if(!HAS) warns.push('통계 자료를 불러오지 못했어요.'); return; }
  doc.base={kind:'svg',svg:r.base.svg,x:0,y:0,w:r.base.w,h:r.base.h,natW:r.base.w,natH:r.base.h,name:'한국 통계 지도'};
  for(const p of r.items) doc.items.push(LG.makeItem(p.t,p));
  warns=r.warn.slice();
  doc.panels.forEach((P,i)=>{ const e=IND[P.key]; if(e&&e.level==='sido'&&doc.map.level==='sgg') warns.push(`${doc.panels.length>1?SM.PANEL_KO[i]+' ':''}${e.ko}은(는) 시·도 단위 값이라 시·군·구 지도에서는 칠해지지 않아요. 단위를 시·도로 바꿔 주세요.`); });
}
function drawWarn(){ const ul=$('#ksWarn'); ul.textContent=''; for(const w of warns) ul.append(h('li',null,w)); ul.hidden=!warns.length; }
function draw(){
  stage.querySelectorAll('svg').forEach(e=>e.remove());
  const B=doc.base; $('#ksEmpty').hidden=!!B; ['svgBtn','pngBtn'].forEach(id=>{ const b=$('#'+id); if(b) b.disabled=!B; });
  if(!B){ $('#ksSize').textContent=''; drawWarn(); return; }
  stage.insertAdjacentHTML('afterbegin',LG.svgString(doc,{inline:true}));
  const pb=LG.pageBox(doc); $('#ksSize').textContent=`${pb.w.toFixed(1)} × ${pb.h.toFixed(1)} mm · 600 dpi에서 ${Math.round(pb.w/25.4*600)} × ${Math.round(pb.h/25.4*600)} px`;
  drawWarn();
}
function changed(){ saveLocal(); rebuild(); draw(); }
async function loadFonts(){
  if(!document.fonts||!document.fonts.load) return; const jobs=[]; const txt=doc.items.map(it=>it.text||'').join('')+'(가)(나)(다)높음낮음상위하위이상미만0123456789';
  for(const fam of ['serif','gothic']) if(GG.needsWeb({style:doc.style},fam)) jobs.push(document.fonts.load(`16px "${fam==='serif'?'Noto Serif KR':'Noto Sans KR'}"`,txt).catch(()=>{}));
  await Promise.all(jobs); LG.clearMetrics(); rebuild(); draw();
}

/* ───────── 패널 설정 칸 ───────── */
const toNum=s=>{ const v=parseFloat(String(s).replace(/,/g,'')); return isFinite(v)?v:null; };
function indSelect(P,onPick){
  const sel=h('select',{'aria-label':'지표'});
  if(!hasInd(P.key)&&!isClimate(P.key)) sel.append(h('option',{value:P.key||''},P.key?`(없는 지표: ${P.key})`:'지표를 고르세요'));
  for(const [lv,name] of [['sgg','시·군·구 단위 지표'],['sido','시·도 단위 지표']]){
    const g=h('optgroup',{label:name}); for(const i of LIST.filter(x=>x.level===lv&&!x.parts)) g.append(h('option',{value:i.id},i.ko+(i.unit?` (${i.unit})`:''))); if(g.children.length) sel.append(g); }
  { const g=h('optgroup',{label:'구성(조각) 지표 · 원그래프·막대'}); for(const i of LIST.filter(x=>x.parts)) g.append(h('option',{value:i.id},i.ko+(i.unit?` (${i.unit})`:''))); if(g.children.length) sel.append(g); }
  { const g=h('optgroup',{label:'기후 평년값'}); for(const [id,i] of Object.entries(CLIMATE)) g.append(h('option',{value:id},i.ko+' ('+i.unit+')')); if(g.children.length) sel.append(g); }
  sel.value=P.key; sel.addEventListener('change',()=>onPick(sel.value)); return sel;
}
function setMode(P,m){
  P.mode=m; P.breaks=null;
  if(m==='topbottom'){ P.n=P.n||5; }
  else if(m==='cond'){ if(P.rank==null&&P.v==null) P.rank=5; P.op=P.op||'>='; }
  else if(m==='ordinal'){ P.classes=5; }
  else if(m==='interval'){ P.classes=3; }
}
function arrOf(ind,code,vals){ const V=vals||ind.vals||{}; let a=V[code]; if(a==null&&B2A[code]!=null) a=V[B2A[code]]; return Array.isArray(a)?a:null; }
/* 조각 지표: 지역 × 조각 표. 고친 값은 panel.vals[코드]=[조각 값…] 배열로 저장(원자료는 그대로) */
function partsTable(P,ind){
  const box=h('div',{class:'ksvals'});
  const map=Object.assign(KM.normalizeMap(doc.map),{shade:{}}); const L=KM.layout(map); if(!L) return box;
  const units=SM.unitsOf(map,L); const names=ind.parts;
  const t=h('table',null,h('thead',null,h('tr',null,h('th',null,'지역'),...names.map(n=>h('th',null,n)))));
  const tb=h('tbody');
  for(const u of units){ const orig=arrOf(ind,u.code,null); const cur=arrOf(ind,u.code,P.vals)||orig; const edited=!!(P.vals&&hasOwn(P.vals,u.code));
    const tr=h('tr',null,h('td',null,u.name));
    names.forEach((n,k)=>{ const inp=h('input',{type:'number',step:'any',min:0,value:cur&&cur[k]!=null?cur[k]:'','aria-label':`${u.name} ${n}`,class:edited?'edited':''});
      inp.addEventListener('change',()=>{ const row=[...tr.querySelectorAll('input')].map(x=>{ const v=toNum(x.value); return v==null||v<0?0:v; });
        const vals=Object.assign({},P.vals||{}); if(orig&&row.length===orig.length&&row.every((v,j)=>v===orig[j])) delete vals[u.code]; else vals[u.code]=row;
        P.vals=Object.keys(vals).length?vals:null; changed(); renderPanels(true); });
      tr.append(h('td',null,inp)); });
    tb.append(tr); }
  t.append(tb); box.append(h('div',{class:'ksvwrap'},t));
  box.append(h('button',{class:'btn small',type:'button',disabled:!P.vals,onclick:()=>{ P.vals=null; changed(); renderPanels(true); }},'고친 값을 모두 원래대로'));
  return box;
}
/* 기호 방식에서 그릴 지역 고르기(pick) */
function pickBox(P){
  const box=h('div',{class:'kspick'});
  const map=Object.assign(KM.normalizeMap(doc.map),{shade:{}}); const L=KM.layout(map); if(!L) return box;
  const units=SM.unitsOf(map,L); const on=new Set(P.pick||units.map(u=>u.code));
  const list=h('div',{class:'kspicklist'}); const boxes=[];
  const apply=()=>{ const sel=boxes.filter(b=>b.checked).map(b=>b.value); P.pick=(sel.length===0||sel.length===units.length)?null:sel; changed(); };
  for(const u of units){ const cb=h('input',{type:'checkbox',value:u.code}); cb.checked=on.has(u.code); cb.addEventListener('change',apply); boxes.push(cb); list.append(h('label',null,cb,h('span',null,u.name))); }
  box.append(h('div',{class:'ksbtnrow'},h('button',{class:'btn small',type:'button',onclick:()=>{ boxes.forEach(b=>b.checked=true); apply(); }},'모두'),h('button',{class:'btn small',type:'button',onclick:()=>{ boxes.forEach(b=>b.checked=false); apply(); toast('하나도 고르지 않으면 모든 지역에 그려요.'); }},'해제')),list);
  return box;
}
function valuesTable(P){
  const ind=IND[P.key]; const box=h('div',{class:'ksvals'});
  if(!ind){ box.append(h('p',{class:'note'},'지표를 먼저 고르세요.')); return box; }
  if(Array.isArray(ind.parts)) return partsTable(P,ind);
  const map=Object.assign(KM.normalizeMap(doc.map),{shade:{}}); const L=KM.layout(map); if(!L) return box;
  const rows=SM.unitsOf(map,L).map(u=>({u,v:SM.valueOf(ind,u.code,P.vals),o:SM.valueOf(ind,u.code,null)}));
  rows.sort((a,b)=>(b.v==null?-Infinity:b.v)-(a.v==null?-Infinity:a.v));
  const t=h('table',null,h('thead',null,h('tr',null,h('th',null,'순위'),h('th',null,'지역'),h('th',null,`값${ind.unit?' ('+ind.unit+')':''}`))));
  const tb=h('tbody'); let rk=0;
  for(const r of rows){ const edited=P.vals&&Object.prototype.hasOwnProperty.call(P.vals,r.u.code);
    const inp=h('input',{type:'number',step:'any',value:r.v==null?'':r.v,'aria-label':`${r.u.name} 값`,class:edited?'edited':''});
    inp.addEventListener('change',()=>{ const v=toNum(inp.value); const vals=Object.assign({},P.vals||{});
      if(v==null||v===r.o) delete vals[r.u.code]; else vals[r.u.code]=v; P.vals=Object.keys(vals).length?vals:null; changed(); renderPanels(true); });
    tb.append(h('tr',null,h('td',null,r.v==null?'-':String(++rk)),h('td',null,r.u.name),h('td',null,inp))); }
  t.append(tb); box.append(h('div',{class:'ksvwrap'},t));
  box.append(h('button',{class:'btn small',type:'button',disabled:!P.vals,onclick:()=>{ P.vals=null; changed(); renderPanels(true); }},'고친 값을 모두 원래대로'));
  return box;
}
function panelBox(P,i){
  const climate=isClimate(P.key), e=climate?CLIMATE[P.key]:IND[P.key]; const many=doc.panels.length>1;
  const head=h('div',{class:'kshead'},h('b',null,many?`지도 ${SM.PANEL_KO[i]}`:'지도'),
    e?h('span',{class:'kstag'},climate?'기후 평년값':Array.isArray(e.parts)?'구성 지표':(e.level==='sido'?'시·도 단위':'시·군·구 단위')):null,
    many?h('button',{class:'btn small',type:'button',onclick:()=>{ doc.panels.splice(i,1); climateFoot(); changed(); renderPanels(); syncForm(); }},'삭제'):null);
  const pick=h('label',{class:'ksrow'},h('span',null,'지표'),indSelect(P,id=>{ P.key=id; P.vals=null; P.breaks=null; P.pick=null; delete P.bubbleParts; const ie=IND[id];
    if(ie?.flow){Object.assign(P,cleanPanel({key:id}));doc.map.level='sido';}
    else if(isClimate(id)) Object.assign(P,cleanPanel({key:id}));
    else if(isParts(id)){ delete P.pts; delete P.step; delete P.isoBounds; if(!SYMS.some(m=>m[0]===P.mode)) P.mode='pie'; doc.map.level='sido'; }   /* 조각 지표는 시·도 단위 기호 지도가 기본 */
    else{ if(P.mode==='iso'){ delete P.pts; delete P.step; delete P.isoBounds; P.label=null; } if(['iso','pie','bars','flow'].includes(P.mode)||P.mode==='dots'&&!SM.canSum(ie)) setMode(P,'topbottom'); if(i===0&&ie&&ie.level==='sido'&&doc.map.level==='sgg') doc.map.level='sido'; }
    climateFoot(); changed(); renderPanels(); syncForm(); }));
  const modeList=climate?[['iso','등치선']]:e?.flow?[['flow','흐름 화살표']]:[...(isParts(P.key)?SYMS:[...MODES,['bubble','비례 원']]),...(SM.canSum(e)?[['dots','점묘도']]:[])];
  const seg=h('div',{class:'ksseg',role:'group','aria-label':'칠하는 방식',style:`grid-template-columns:repeat(${modeList.length},1fr)`});
  for(const [m,lb] of modeList) seg.append(h('button',{type:'button','aria-pressed':String(P.mode===m),onclick:()=>{ setMode(P,m); changed(); renderPanels(); }},lb));
  const box=h('div',{class:'kspanel'},head,pick,seg,h('p',{class:'note kshelp'},MODE_HELP[P.mode]||''));
  if(climate){
    const interval=h('select',{'aria-label':'선 간격'},h('option',{value:'auto'},'자동'),h('option',{value:'custom'},'직접'));
    interval.value=P.step?'custom':'auto';
    const step=h('input',{type:'number',min:'0.01',step:'any',value:P.step||'',hidden:!P.step,'aria-label':'직접 정한 선 간격'});
    interval.addEventListener('change',()=>{ step.hidden=interval.value==='auto'; P.step=step.hidden?null:(toNum(step.value)>0?toNum(step.value):1); step.value=P.step||''; changed(); });
    step.addEventListener('change',()=>{ const v=toNum(step.value); if(v>0){P.step=v;changed();}else{step.value=P.step||'';toast('선 간격은 0보다 큰 수로 적어 주세요.');} });
    box.append(h('label',{class:'ksrow'},h('span',null,'선 간격'),interval,step,h('em',null,e.unit)));
    const position=h('select',{'aria-label':'값 글자 위치'},h('option',{value:'end'},'선 끝'),h('option',{value:'inline'},'선 위')); position.value=P.label;
    position.addEventListener('change',()=>{P.label=position.value;changed();});
    const bounds=h('input',{type:'checkbox','aria-label':'시·도 경계 표시'}); bounds.checked=P.isoBounds===true||P.isoFill&&P.isoBounds!==false; bounds.addEventListener('change',()=>{P.isoBounds=bounds.checked;changed();});
    const fill=h('input',{type:'checkbox','aria-label':'등치선 사이 회색 채우기'}); fill.checked=P.isoFill===true; fill.addEventListener('change',()=>{P.isoFill=fill.checked;changed();renderPanels();});
    const edges=h('input',{type:'checkbox','aria-label':'띠 경계선 함께 그리기'});edges.checked=P.isoEdges===true;edges.disabled=!P.isoFill;edges.addEventListener('change',()=>{P.isoEdges=edges.checked;changed();});
    box.append(h('div',{'data-adv':true},h('label',{class:'ksrow'},h('span',null,'값 글자 위치'),position),h('label',{class:'ksrow'},fill,'등치선 사이 회색 채우기'),h('label',{class:'ksrow'},edges,'띠 경계선 함께 그리기'),h('label',{class:'ksrow'},bounds,'시·도 경계 표시')));
    box.append(h('p',{class:'note kssrc'},'출처: 기상청 · '+NORMALS.period+'년 평년값'));
    return box;
  }
  const num=(val,min,max,fn,label)=>{ const inp=h('input',{type:'number',min,max,step:1,value:val==null?'':val,'aria-label':label}); inp.addEventListener('input',()=>{ const v=Math.round(toNum(inp.value)); if(v>=min&&v<=max){ fn(v); changed(); } }); return inp; };
  if(P.mode==='flow'){
    const from=h('div',{class:'ksadv','data-adv':true},h('p',{class:'note'},'출발지는 1~4곳, 각 출발지에서 이동자가 많은 곳으로 그려요.'));
    for(const u of SM.unitsOf({...doc.map,level:'sido'},KM.layout({...doc.map,level:'sido'}))){const ck=h('input',{type:'checkbox','aria-label':'출발지 '+u.name});ck.checked=(P.flowFrom||['11']).includes(u.code);ck.addEventListener('change',()=>{const a=new Set(P.flowFrom||['11']);if(ck.checked)a.add(u.code);else a.delete(u.code);if(a.size<1||a.size>4){ck.checked=!ck.checked;toast('출발지는 1~4곳을 골라 주세요.');return;}P.flowFrom=[...a];changed();});from.append(h('label',{class:'ksrow ksck'},ck,u.name));}
    const width=h('input',{type:'checkbox','aria-label':'이동량에 따라 세 굵기'});width.checked=P.flowWidth===true;width.addEventListener('change',()=>{P.flowWidth=width.checked;changed();renderPanels(true);});
    from.append(h('label',{class:'ksrow'},'목적지 상위',num(P.flowN||3,1,10,v=>P.flowN=v,'상위 목적지 수'),'곳'),h('label',{class:'ksrow ksck'},width,'이동량에 따라 세 굵기'));if(P.flowWidth){const cuts=SM.compose(doc).base.parts.find(p=>p.i===i)?.C.legend?.cuts||SM.flowBreaks(P,1);from.append(h('label',{class:'ksrow'},'굵기 경계',...cuts.map((v,i)=>num(v,1,1e9,n=>{const next=(P.flowBreaks||cuts).slice();next[i]=n;if(next[0]<next[1])P.flowBreaks=next;},'굵기 경계 '+(i+1)))));}
    box.append(from,h('p',{class:'note kssrc'},`출처: ${e.src} · ${e.year}년`));return box;
  }
  if(P.mode==='dots'){
    const per=h('input',{type:'number',min:'0.000001',step:'any',value:P.dotValue||'',placeholder:'자동(가장 큰 지역 약 50개)','aria-label':'점 하나의 값'});per.addEventListener('change',()=>{P.dotValue=toNum(per.value)>0?toNum(per.value):null;changed();});box.append(h('label',{class:'ksrow ksadv','data-adv':true},'점 하나',per,e.unit));
  }
  if(P.mode==='topbottom') box.append(h('label',{class:'ksrow'},h('span',null,'개수'),num(P.n,1,10,v=>{ P.n=v; },'상위·하위 개수'),h('em',null,'개씩')));
  if(P.mode==='cond'){
    box.append(h('label',{class:'ksrow'},h('span',null,'순위'),h('span',{class:'ksrk'},'상위'),num(P.rank,1,300,v=>{ P.rank=v; P.v=null; },'상위 몇 위까지'),h('em',null,'위까지')));
    const op=h('select',{'aria-label':'비교'},...[['>=','이상'],['>','초과'],['<=','이하'],['<','미만']].map(([v,t])=>h('option',{value:v},t))); op.value=P.op||'>=';
    op.addEventListener('change',()=>{ P.op=op.value; if(P.v!=null) changed(); });
    const vi=h('input',{type:'number',step:'any',value:P.v==null?'':P.v,'aria-label':'기준값'}); vi.addEventListener('change',()=>{ const v=toNum(vi.value); P.v=v; if(v!=null) P.rank=null; changed(); renderPanels(); });
    box.append(h('div',{class:'ksadv','data-adv':true},h('label',{class:'ksrow'},h('span',null,'값'),vi,op),
      h('label',{class:'ksrow'},h('span',null,'범례'),(()=>{ const li=h('input',{type:'text',value:P.label||'',placeholder:'예: 15% 이상(비우면 범례 없음)','aria-label':'범례 글'}); li.addEventListener('change',()=>{ P.label=li.value.trim()||null; changed(); }); return li; })())));
  }
  if(P.mode==='ordinal'||P.mode==='interval'){
    const c=P.classes||(P.mode==='ordinal'?5:3);
    const cs=h('select',{'aria-label':'단계 수'},...[2,3,4,5].map(n=>h('option',{value:n},`${n}단계`))); cs.value=String(c);
    cs.addEventListener('change',()=>{ P.classes=+cs.value; P.breaks=null; changed(); renderPanels(); });
    box.append(h('label',{class:'ksrow'},h('span',null,'단계'),cs));
    const bi=h('input',{type:'text',value:P.breaks?P.breaks.join(', '):'',placeholder:`경계값 ${c-1}개(작은 값부터, 쉼표로). 비우면 자동`,'aria-label':'경계값'});
    bi.addEventListener('change',()=>{ const s=bi.value.trim(); if(!s){ P.breaks=null; changed(); return; }
      const v=s.split(/[\s,]+/).filter(Boolean).map(Number); const ok=v.length===c-1&&v.every(isFinite)&&v.every((x,k)=>k===0||x>v[k-1]);
      if(!ok){ toast(`경계값은 ${c-1}개를 작은 값부터 적어 주세요. 자동 경계로 그려요.`); P.breaks=null; } else P.breaks=v; changed(); });
    box.append(h('label',{class:'ksrow ksadv','data-adv':true},h('span',null,'경계'),bi));
  }
  if(SYMS.some(m=>m[0]===P.mode)){
    if(P.mode==='bubble'&&Array.isArray(e.parts)){
      const summary=h('summary',null,P.bubbleParts?.length?`비례 원 종류 (${P.bubbleParts.length}종)`:'비례 원 종류(합계)');
      const types=h('details',{'data-adv':true,class:'ksadv'},summary,h('p',{class:'note'},'고르지 않으면 합계, 최대 3종을 따로 그려요.'));
      e.parts.forEach((name,j)=>{const ck=h('input',{type:'checkbox','aria-label':'비례 원 종류 '+name});ck.checked=!!P.bubbleParts?.includes(j);ck.addEventListener('change',()=>{const a=new Set(P.bubbleParts||[]);if(ck.checked&&a.size>=3){ck.checked=false;toast('종류는 최대 3개까지 고를 수 있어요.');return;}if(ck.checked)a.add(j);else a.delete(j);P.bubbleParts=a.size?[...a].sort((a,b)=>a-b):null;summary.textContent=P.bubbleParts?`비례 원 종류 (${P.bubbleParts.length}종)`:'비례 원 종류(합계)';changed();});types.append(h('label',{class:'ksrow ksck'},ck,name));});
      box.append(types);
    }
    if(P.mode==='pie'){ const ps=h('select',{'aria-label':'원그래프 위치'},h('option',{value:''},'자동(8곳 이하면 지도 밖)'),h('option',{value:'outside'},'지도 밖 여백'),h('option',{value:'inside'},'지역 위')); ps.value=P.place||'';
      ps.addEventListener('change',()=>{ P.place=ps.value||null; changed(); }); box.append(h('label',{class:'ksrow ksadv','data-adv':true},h('span',null,'위치'),ps)); }
    const pd=h('details',{class:'ksadv kspickd','data-adv':true},h('summary',null,P.pick?`그릴 지역 고르기 (${P.pick.length}곳)`:'그릴 지역 고르기(전체)'));
    pd.addEventListener('toggle',()=>{ if(pd.open&&!pd.querySelector('.kspick')) pd.append(pickBox(P)); }); box.append(pd);
  }
  { const ti=h('input',{type:'text',value:P.title==null?'':P.title,placeholder:many?`비우면 ${SM.PANEL_KO[i]}`:'제목 없음','aria-label':'지도 제목'});
    ti.addEventListener('change',()=>{ P.title=ti.value.trim()===''?null:ti.value.trim(); changed(); });
    box.append(h('label',{class:'ksrow ksadv','data-adv':true},h('span',null,'제목'),ti)); }
  const det=h('details',{class:'ksdata'},h('summary',null,'자료 보기·고치기'));
  det.addEventListener('toggle',()=>{ if(det.open&&!det.querySelector('.ksvals')) det.append(valuesTable(P)); });
  if(P.__open) det.open=true;
  box.append(det);
  if(e) box.append(h('p',{class:'note kssrc'},`출처: ${e.src||''}${e.year?` · ${e.year}년`:''}${e.tbl?` · 표 ${e.tbl}`:''}`));
  return box;
}
function renderPanels(keepOpen){
  const host=$('#ksPanels'); const open=keepOpen?[...host.querySelectorAll('.ksdata')].map(d=>d.open):[];
  host.textContent=''; doc.panels.forEach((P,i)=>{ const b=panelBox(P,i); host.append(b); if(open[i]){ const d=b.querySelector('.ksdata'); d.open=true; if(!d.querySelector('.ksvals')) d.append(valuesTable(P)); } });
  $('#ksAdd').hidden=doc.panels.length>=3;
}
const NORMAL_NOTE='* 1991~2020년의 평년값임.';
function climateFoot(){
  const f=doc.foot, on=doc.panels.some(P=>isClimate(P.key));
  if(on){ if(!f.notes.includes(NORMAL_NOTE)) f.notes.push(NORMAL_NOTE); if(f.src==null) f.src='기상청'; f.verNote=false; }
  else{ if(f.notes.includes(NORMAL_NOTE)) f.verNote=true; f.notes=f.notes.filter(n=>n!==NORMAL_NOTE); if(f.src==='기상청') f.src=null; }
}
$('#ksAdd').addEventListener('click',()=>{ if(doc.panels.length>=3) return; const last=doc.panels[doc.panels.length-1]; const P=cleanPanel(Object.assign({},last,{vals:null,title:null,label:last.label})); doc.panels.push(P); changed(); renderPanels(); });

/* ───────── 바탕 지도·아랫줄 ───────── */
function fillArea(){
  const sel=$('#ksArea'); sel.textContent=''; const g1=h('optgroup',{label:'권역'});
  for(const R of KM.REGIONS) g1.append(h('option',{value:R.id},R.ko)); sel.append(g1);
  const g2=h('optgroup',{label:'시·도 하나'}); for(const c of KM.sidoList(Object.assign(KM.normalizeMap(doc.map),{ver:'a'}))) g2.append(h('option',{value:'sido:'+c},KM.sidoName(c))); sel.append(g2);
}
function syncForm(){
  const m=doc.map, one=m.area==='sido'&&(m.sido||[]).length===1;
  $('#ksArea').value=one?'sido:'+m.sido[0]:(KM.REGIONS.some(R=>R.id===m.area)?m.area:'sk');
  $('#ksLevel').value=m.level==='sgg'?'sgg':'sido'; $('#ksScale').checked=typeof m.scale==='boolean'?m.scale:!['ordinal','bars','pie','bubble'].includes(doc.panels[0]?.mode);
  $('#ksLegendPos').value=doc.legendPos==='right'?'right':'kice';
  $('#ksMetroRow').hidden=m.level!=='sgg'; $('#ksMetro').checked=m.metro!=='merge';
  /* 구 나누기는 시·군·구 단위에서만 의미 있다(시·도일 때는 줄 숨김). 체크=split(기본), 해제=merge */
  const f=doc.foot; $('#ksFootShow').checked=!!f.show; $('#ksVerNote').checked=!!f.verNote; $('#ksNotes').value=(f.notes||[]).join('\n');
  $('#ksYear').value=f.year==null?'':f.year; $('#ksSrc').value=f.src==null?'':f.src;
  /* 일부 지역만 그리는 중이면(7월 기준 광주 구 등) 알리고 해제 단추를 둔다 */
  let un=$('#ksUnitsNote'); if(!un){ un=h('p',{class:'note ksunits',id:'ksUnitsNote',hidden:true}); $('#ksLevel').closest('label').after(un); }
  const U=m.units&&m.units.length?m.units:null; un.hidden=!U; un.textContent='';
  if(U){ un.append(`범위 안의 일부 지역(${U.length}곳)만 그리고 있어요. `,h('button',{class:'btn small',type:'button',onclick:()=>{ doc.map.units=null; changed(); syncForm(); renderPanels(); }},'범위 전체 보기')); }
}
$('#ksArea').addEventListener('change',e=>{ doc.map.units=null; const v=e.target.value; if(v.startsWith('sido:')){ doc.map.area='sido'; doc.map.sido=[v.slice(5)]; } else { doc.map.area=v; doc.map.sido=[]; } changed(); });
$('#ksLevel').addEventListener('change',e=>{ doc.map.level=e.target.value; doc.map.units=null; changed(); syncForm(); });
$('#ksScale').addEventListener('change',e=>{ doc.map.scale=e.target.checked; changed(); });
$('#ksLegendPos').addEventListener('change',e=>{ doc.legendPos=e.target.value==='right'?'right':'kice'; changed(); });
$('#ksMetro').addEventListener('change',e=>{ doc.map.metro=e.target.checked?'split':'merge'; doc.panels.forEach(P=>{ P.pick=null; }); changed(); renderPanels(); });
$('#ksFootShow').addEventListener('change',e=>{ doc.foot.show=e.target.checked; changed(); });
$('#ksVerNote').addEventListener('change',e=>{ doc.foot.verNote=e.target.checked; changed(); });
$('#ksNotes').addEventListener('change',e=>{ doc.foot.notes=e.target.value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean).slice(0,5); changed(); });
$('#ksYear').addEventListener('change',e=>{ doc.foot.year=e.target.value.trim()||null; changed(); });
$('#ksSrc').addEventListener('change',e=>{ doc.foot.src=e.target.value.trim()||null; changed(); });

/* ───────── 문장으로 만들기(KMAP-STATS §5) ───────── */
/* 지표 별칭: 자료의 ko·alias에 시험지에서 흔히 쓰는 말을 더한다 */
const SYN={aged_ratio:['고령화율','고령화','고령 인구','고령인구','65세 이상 인구','65세 이상','노인 인구 비율'],aging_index:['노령화지수','노령화'],old_dep:['노년부양비','노년 부양비'],young_dep:['유소년부양비','유소년 부양비'],
  median_age:['중위연령','중위 연령'],youth_ratio:['청년층','청년 인구','청년 비율'],one_person_hh:['1인 가구','1인가구','1인 가구 비율','혼자 사는'],elderly_alone:['독거노인','독거 노인','독거노인 가구'],
  foreigner_per1000:['외국인 주민','외국인 비율','외국인 주민 비율','외국인'],population:['인구 수','인구수','주민등록인구','인구'],tfr:['합계출산율','합계 출산율','출산율'],net_migration_rate:['순이동률','순 이동률','순이동'],
  farm_pop_ratio:['농가 인구 비율','농가 인구','농가인구','농가'],paddy_area:['논 면적','논면적','논'],fiscal_indep:['재정자립도','재정 자립도','재정자립'],grdp:['지역내총생산','지역 내 총생산','GRDP','지역총생산'],
  mfg_shipment:['제조업 출하액','출하액'],mfg_workers:['제조업 종사자','제조업 종사자 수'],density_sido:['인구 밀도','인구밀도'],
  industry3:['산업별 취업자','산업 구조','1차 2차 3차','산업별 구성','취업자 구성','산업별 종사자 구성'],food_crops:['식량 작물','식량작물','곡물 생산','작물별 생산량','쌀 생산'],
  renewables:['신재생','신재생 에너지','신재생에너지','재생 에너지','태양광','풍력'],t_year:['연평균기온','평균 기온'],t_jan:['1월 기온','일월 평균 기온'],t_aug:['8월 기온','팔월 평균 기온'],t_winter:['겨울 기온'],t_range:['연교차','기온 연교차'],p_year:['연강수량','연간 강수량'],p_summer:['여름철 강수량'],p_winter:['겨울철 강수량'],p_conc:['집중률','여름철 강수 집중률'],power_capacity:['발전 설비','발전설비','발전 설비 용량']};
const nz=s=>String(s).replace(/\s+/g,'');
function nameTable(){ const out=[]; for(const i of [...LIST,...CLIMATE_LIST]){ const names=[i.ko,...(i.alias||[]),...(SYN[i.id]||[])]; for(const n of names) if(n&&n.length>=2) out.push({id:i.id,n,k:nz(n)}); } return out.sort((a,b)=>b.k.length-a.k.length); }
/* 문장 조각에서 지표를 긴 이름부터 찾는다. 반환: 찾은 지표와 그 자리를 지운 문장 */
function findInds(seg){
  const t=nz(seg); const hits=[]; let rest=t;
  for(const nm of nameTable()){ let from=0; for(;;){ const i=rest.indexOf(nm.k,from); if(i<0) break; hits.push({id:nm.id,i,len:nm.k.length}); rest=rest.slice(0,i)+'\u0000'.repeat(nm.k.length)+rest.slice(i+nm.k.length); from=i+nm.k.length; } }
  hits.sort((a,b)=>a.i-b.i); const ids=[]; for(const x of hits) if(!ids.includes(x.id)) ids.push(x.id);
  if(!ids.length){ if(/등강수량선/.test(seg)&&isClimate('p_year')) ids.push('p_year'); else if(/등온선|등치선/.test(seg)&&isClimate('t_year')) ids.push('t_year'); }
  return {ids,rest:rest.replace(/\u0000+/g,' ')};
}
/* 시도 이름: 정식·약칭을 모두 받는다(충남·충청남도·충청남, 경북·경상북도·경상북 …). 긴 이름부터 찾고, 앞이 한글이면(다른 낱말의 일부) 건너뛴다 */
const SIDO_EXTRA={'43':['충청북','충북도'],'44':['충청남','충남도'],'47':['경상북','경북도'],'48':['경상남','경남도'],'52':['전라북','전북도','전북특별자치도'],'29':['광주'],'46':['전라남','전남도'],'51':['강원도','강원특별자치도'],'50':['제주도','제주특별자치도'],'41':['경기도'],'36':['세종특별자치시'],'12':['전남광주통합특별시','전남광주']};
function sidoTable(){ const rows=[]; const W=KM.SIDO_WORDS||{}; const codes=new Set([...Object.keys(W),...Object.keys(SIDO_EXTRA)]);
  for(const c of codes) for(const w of new Set([...(W[c]||[]),...(SIDO_EXTRA[c]||[])])) rows.push([c,w]);
  return rows.sort((x,y)=>y[1].length-x[1].length); }
function findSidos(text){
  const used=new Array(text.length).fill(false); const hits=[];
  for(const [c,w] of sidoTable()){ let from=0; for(;;){ const i=text.indexOf(w,from); if(i<0) break; from=i+1;
    if(used.slice(i,i+w.length).some(Boolean)) continue; if(i>0&&/[가-힣]/.test(text[i-1])) continue;
    if(c==='29'&&w==='광주'&&text[i+2]==='시') continue;   /* '광주시'는 경기도 광주시(41610)이므로 광주광역시로 보지 않는다 */
    for(let k=i;k<i+w.length;k++) used[k]=true; hits.push([i,c]); } }
  hits.sort((x,y)=>x[0]-y[0]); return [...new Set(hits.map(x=>x[1]))];
}
/* 방식 낱말: 지표 이름을 지운 문장에서 본다('65세 이상' 같은 이름과 헷갈리지 않게). 'N% 이상인 곳'은 값 조건, 'N위까지·상위 N곳'만 순위 */
const OPS={'이상':'>=','초과':'>','이하':'<=','미만':'<'};
const OPS_KO={'>=':'이상','>':'초과','<=':'이하','<':'미만'};
const josa=(w,a,b)=>{ const c=String(w).charCodeAt(String(w).length-1)-0xAC00; return c>=0&&c%28?a:b; };
function modeOf(txt){
  if(/이동|전출|전입|흐름|유선/.test(txt))return {mode:'flow'};
  if(/점묘|점\s*하나/.test(txt))return {mode:'dots'};
  /* 기호 방식 낱말: 비례 원·원 크기 → bubble, 막대 → bars, 원그래프·구성(비) → pie */
  if(/비례\s*원|원의?\s*크기|도형/.test(txt)) return {mode:'bubble'};
  if(/막대/.test(txt)) return {mode:'bars'};
  if(/원\s*그래프|구성비|구성/.test(txt)) return {mode:'pie'};
  const P={mode:'topbottom'}; const num=re=>{ const m=txt.match(re); return m?+m[1]:null; };
  const cls=num(/(\d)\s*단계/); const hasLo=/미만|이하/.test(txt), hasHi=/이상|초과/.test(txt);
  const cond=txt.match(/(-?\d+(?:\.\d+)?)\s*(?:%|퍼센트|명|세|배|원|ha|kW)?\s*(이상|초과|이하|미만)/);
  const rank=txt.match(/(\d+)\s*위\s*까지/)||txt.match(/상위\s*(\d+)\s*(?:곳|지역|시군)/);
  if(/구간/.test(txt)||(hasHi&&hasLo&&!cond)||(hasHi&&hasLo&&/~|부터/.test(txt))){ P.mode='interval'; P.classes=cls&&cls>=2&&cls<=5?cls:3; }
  else if(cls||/서열|높고\s*낮|높음/.test(txt)){ P.mode='ordinal'; P.classes=cls&&cls>=2&&cls<=5?cls:5; }
  else if(cond&&!/상위\s*\d|하위\s*\d/.test(txt)){ P.mode='cond'; P.v=+cond[1]; P.op=OPS[cond[2]]; P.rank=null; }
  else if(rank&&!/하위/.test(txt)){ P.mode='cond'; P.rank=Math.min(+rank[1],300); }
  else { const t=num(/상위\s*(\d+)/), b=num(/하위\s*(\d+)/); const v=t||b||num(/(\d+)\s*개/); P.n=v?Math.min(Math.max(v,1),10):5; }
  return P;
}
/* 지도 범위·단위는 문장마다 새로 정한다(이전 문장의 값을 이어받지 않는다). 시도 이름 > 권역 낱말 > 전국 */
function parseSentence(q){
  const text=String(q||'').trim(); if(!text) return {err:'문장을 입력해 주세요.'};
  const base=Object.assign(KM.freshMap(),{ver:'a',verPick:true,level:'sgg',metro:'split',width:65});
  const sp=KM.parse(text,base); const map=sp.map; if(!/축척/.test(text))delete map.scale; map.units=null; if(!map.verPick){ map.ver='a'; map.verPick=true; }
  const sidos=findSidos(text);
  let note=null;
  if(sidos.length){ map.area='sido'; map.sido=sidos.slice(0,17);
    /* 7월 기준(통합) 지도에는 광주만 따로 고르는 범위가 없어 전남광주 전체를 보여 준다 */
    if(map.ver==='b'&&map.sido.includes('29')){ const only=map.sido.length===1; map.sido=[...new Set(map.sido.map(c=>c==='29'?'12':c))];
      if(only){ const u=Object.entries((STAT&&STAT.a2b)||{}).filter(([a])=>a.startsWith('29')).map(([a,b])=>b); if(u.length) map.units=u; else note='7월 기준 지도에서는 광주만 따로 고를 수 없어 전남광주 전체를 보여 줘요.'; }
      else note='7월 기준 지도에서 광주와 다른 시도를 함께 고르면 전남광주 전체를 보여 줘요. 광주 구만 보려면 광주만 적어 주세요.'; } }
  else if(sp.areaSet&&map.area!=='sido'){ map.sido=[]; }
  else { map.area='sk'; map.sido=[]; }
  map.metro=map.metro==='merge'?'merge':'split';
  const wantSgg=/구별|구\s*단위|시\s*·?\s*군|시군|군\s*·?\s*구|자치구/.test(text); const wantSido=/시\s*·?\s*도|시도/.test(text);
  /* 패널 나누기: 지역은 전체 문장에서 이미 정했다. (가)(나)(다) 표시가 있으면 그 자리에서, 없으면 찾은 지표마다 한 장 */
  const marks=[...text.matchAll(/\(\s*(가|나|다)\s*\)/g)];
  const segs=[]; if(marks.length>=2) marks.forEach((m,k)=>segs.push(text.slice(m.index+m[0].length,k+1<marks.length?marks[k+1].index:undefined)));
  const common=findInds(text); const panels=[]; const unknown=[];
  if(/이동|전출|전입|흐름|유선/.test(text)&&FLOW&&!common.ids.length)common.ids=['migration'];
  /* 원그래프·막대 말이 있으면 조각(구성) 지표를 먼저 고른다 */
  if(/원\s*그래프|구성비|구성|막대/.test(text)){ const pp=common.ids.filter(isParts); if(pp.length) common.ids=pp; }
  if(segs.length){ segs.slice(0,3).forEach((sg,k)=>{ const f=findInds(sg); const id=f.ids[0]||common.ids[k]||null; if(!id){ unknown.push(sg.trim()); return; }
      const own=/상위|하위|단계|구간|미만|이상|이하|초과|위\s*까지/.test(f.rest); panels.push(Object.assign(SM.freshPanel(id),modeOf(own?f.rest:common.rest))); }); }
  else if(common.ids.length){ const mp=modeOf(common.rest); for(const id of common.ids.slice(0,3)) panels.push(Object.assign(SM.freshPanel(id),mp));
    const cnt=text.match(/([2-3])\s*장|(두|세)\s*장/); if(panels.length===1&&cnt){ const k=cnt[1]?+cnt[1]:(cnt[2]==='두'?2:3); for(let j=1;j<k;j++) panels.push(Object.assign({},panels[0])); } }
  if(!panels.length||unknown.length){ map.level=wantSgg?'sgg':wantSido?'sido':'sgg'; return {err:'어떤 통계인지 알아듣지 못했어요.',suggest:suggest(text),map}; }
  /* 조각 지표는 기호 방식이 기본, 조각 자료가 없는 지표에 원그래프·막대를 요구하면 알려 준다 */
  for(const P of panels){ if(isClimate(P.key)) P.mode='iso';else if(IND[P.key]?.flow)P.mode='flow'; else if(isParts(P.key)&&P.mode!=='dots'&&!SYMS.some(m=>m[0]===P.mode)) P.mode='pie'; }
  const noParts=panels.find(P=>(P.mode==='pie'||P.mode==='bars')&&!isParts(P.key));
  if(panels.some(P=>P.mode==='dots'&&!SM.canSum(IND[P.key])))return {err:'점묘도는 인구·면적·생산량처럼 합산 가능한 지표에만 쓸 수 있어요.',suggest:LIST.filter(i=>SM.canSum(IND[i.id])),map};
  if(noParts){ map.level=wantSgg?'sgg':'sido'; return {err:`${IND[noParts.key].ko}${josa(IND[noParts.key].ko,'은','는')} 구성(조각) 자료가 없어 ${noParts.mode==='pie'?'원그래프':'막대'}로 그릴 수 없어요. 구성 자료가 있는 지표나 비례 원을 골라 보세요.`,suggest:LIST.filter(i=>i.parts),map}; }
  const sidoOnly=panels.map(P=>IND[P.key]).filter(e=>e&&e.level==='sido');
  const level=wantSgg?'sgg':wantSido?'sido':(sidoOnly.length?'sido':(sidos.length?'sgg':'sgg'));
  /* 시·도 단위 자료뿐인 지표로 시·군·구 지도를 요구하면 조용히 바꾸지 않고 알려 준다 */
  map.level=level;
  if(wantSgg&&sidoOnly.length){ const alt=Object.assign({},{map:Object.assign({},map,{area:'sk',sido:[],level:'sido'}),panels:panels.map(cleanPanel)});
    return {err:`${sidoOnly[0].ko}${josa(sidoOnly[0].ko,'은','는')} 시·도 단위 자료만 있어서 시·군·구(구) 단위 지도는 만들 수 없어요.`,suggest:suggest(text).filter(i=>i.level==='sgg'),alt,map}; }
  for(const P of panels)if(P.mode==='bubble'&&isParts(P.key)){
    const picked=[];IND[P.key].parts.forEach((n,j)=>{const compact=n.replace(/\s/g,'');if(text.replace(/\s/g,'').includes(compact)||/^신재생/.test(compact)&&/신재생/.test(text)||compact==='일반수력'&&/(?:^|[·ㆍ,\s])수력(?=$|[·ㆍ,\s])/.test(text))picked.push(j);});
    if(picked.length)P.bubbleParts=picked.slice(0,3);
  }
  return {map,panels:panels.map(cleanPanel),note};
}
/* 비슷한 지표 3개(글자가 겹치는 정도) */
function suggest(text){
  const t=nz(text); const score=i=>{ let s=0; for(const n of [i.ko,...(i.alias||[]),...(SYN[i.id]||[])]){ for(const ch of new Set(nz(n))) if(t.includes(ch)) s+=1/Math.sqrt(nz(n).length); } return s; };
  return LIST.map(i=>({i,s:score(i)})).sort((a,b)=>b.s-a.s).slice(0,3).map(x=>x.i);
}
function say(msg,btns){ const p=$('#ksAskMsg'); p.hidden=!msg; p.textContent=msg||''; if(btns&&btns.length){ const row=h('span',{class:'ksbtnrow'}); btns.forEach(b=>row.append(b)); p.append(h('br'),row); } }
const fmtV=v=>(+v).toLocaleString('en-US');
function describe(P){ const e=CLIMATE[P.key]||IND[P.key]; const m={flow:'흐름 화살표',dots:'점묘도',iso:'등치선',pie:'원그래프',bars:'막대그래프',bubble:'비례 원',topbottom:`상위·하위 ${P.n}개`,cond:P.rank?`상위 ${P.rank}위까지`:(P.v!=null?`${fmtV(P.v)} ${OPS_KO[P.op||'>=']}인 곳`:'조건 칠하기'),ordinal:`${P.classes}단계(높음↕낮음)`,interval:`${P.classes}단계 구간`}[P.mode]; return `${e?e.ko:P.key} ${m}`; }
function runAsk(){
  const q=$('#ksQ').value; const r=parseSentence(q);
  if(r.err){
    const btns=(r.suggest||[]).map(i=>h('button',{class:'btn small',type:'button',onclick:()=>{ doc.map=Object.assign(KM.normalizeMap(r.map||doc.map),{verPick:true,level:i.level==='sido'?'sido':((r.map&&r.map.level)||'sgg')}); { const P=SM.freshPanel(i.id); if(i.parts){ P.mode='pie'; doc.map.level='sido'; } doc.panels=[P]; } changed(); renderPanels(); syncForm(); say(`${i.ko}(으)로 만들었어요. 방식은 오른쪽에서 바꿀 수 있어요.`); }},i.ko));
    if(r.alt) btns.push(h('button',{class:'btn small',type:'button',onclick:()=>{ doc.map=Object.assign(KM.normalizeMap(r.alt.map),{verPick:true}); doc.panels=r.alt.panels; changed(); renderPanels(); syncForm(); say('전국 시·도 단위 지도로 만들었어요.'); }},'전국 시·도 단위로 만들기'));
    say(r.err+(btns.length?(r.alt?' 이렇게 해 볼까요?':' 이 중에 있나요?'):''),btns); return; }
  doc.map=Object.assign(KM.normalizeMap(r.map),{verPick:true}); if(typeof r.map.scale!=='boolean')delete doc.map.scale; doc.panels=r.panels; climateFoot(); changed(); renderPanels(); syncForm();
  say(`${r.panels.length}장으로 만들었어요: ${r.panels.map((P,i)=>(r.panels.length>1?SM.PANEL_KO[i]+' ':'')+describe(P)).join(' / ')}. 방식과 값은 오른쪽에서 바꿀 수 있어요.`+(r.note?' '+r.note:''));
}
const EX=['전국 시도 간 인구 이동 흐름','전국 시도 인구 점묘도','전국 연평균 기온 등온선','(가) 1월 평균 기온 (나) 8월 평균 기온 등온선','경상남도 시군별 노령화 지수 상위 5개·하위 5개 지역','강원도 시군 고령 인구 비율 상위 3개 하위 3개','전국 시도별 합계 출산율 5단계 높음 낮음','경기도 시군 1인 가구 비율 3단계 구간',
  '(가) 노령화 지수, (나) 외국인 주민 비율, 경상남도 시군 상위 5개 하위 5개','충청남도 시군 인구 상위 5위까지 칠하기','영남권 시도 산업별 취업자 원그래프','전국 시도 인구 비례 원','호남권 식량 작물 원그래프'];
(function(){ const box=$('#ksEx'); EX.forEach(q=>box.append(h('button',{class:'ex',type:'button',onclick:()=>{ $('#ksQ').value=q; runAsk(); }},q))); })();
$('#ksGo').addEventListener('click',runAsk);
$('#ksQ').addEventListener('keydown',e=>{ if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){ e.preventDefault(); runAsk(); } });

/* ───────── 내보내기 · 작업 파일 ───────── */
function stamp(){ const d=new Date(), p=n=>String(n).padStart(2,'0'); return `${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`; }
const nameOf=()=>`한국통계지도_${KM.areaLabel(doc.map)}_${stamp()}`.replace(/[\\/:*?"<>|()\s·]+/g,'_').replace(/_+/g,'_');
$('#pngBtn').addEventListener('click',async()=>{ try{ await loadFonts(); const b=await LG.renderPng(doc,600); const r=await GG.saveFile(nameOf()+'.png',b,'image/png'); toast(r==='saved'?'PNG로 저장했어요.':'저장하지 못했어요.'); }catch(e){ console.error(e); toast('PNG를 만들지 못했어요.'); } });
$('#svgBtn').addEventListener('click',async()=>{ await loadFonts(); const r=await GG.saveFile(nameOf()+'.svg',LG.svgString(doc,{inline:true}),'image/svg+xml'); toast(r==='saved'?'SVG로 저장했어요.':'저장하지 못했어요.'); });
$('#saveJson').addEventListener('click',async()=>{ const r=await GG.saveFile(`한국통계지도_작업_${stamp()}.json`,JSON.stringify(saveable()),'application/json'); toast(r==='saved'?'작업을 저장했어요.':'저장하지 못했어요.'); });
function loadDoc(d,msg){ doc=norm(d); fillArea(); syncForm(); changed(); renderPanels(); loadFonts(); if(msg) toast(msg); }
$('#loadJson').addEventListener('change',async e=>{ const f=e.target.files&&e.target.files[0]; e.target.value=''; if(!f) return;
  try{ const d=JSON.parse(await f.text()); if(!d||d.app!=='kstat') throw 0; loadDoc(d,'작업을 불러왔어요.'); }catch(err){ toast('한국 통계 지도 작업 파일이 아니에요.'); } });
$('#resetBtn').addEventListener('click',()=>{ doc=freshDoc(); syncForm(); changed(); renderPanels(); say(''); toast('새 지도를 시작했어요.'); });

/* ───────── 시작 ───────── */
fillArea(); syncForm(); rebuild(); draw(); renderPanels(); loadFonts();
if(document.fonts) document.fonts.addEventListener('loadingdone',()=>{ LG.clearMetrics(); rebuild(); draw(); });
return {load:d=>{ if(!d||d.app!=='kstat') return false; loadDoc(d,'작업을 불러왔어요.'); return true; },getDoc:()=>doc,parse:parseSentence};
});
