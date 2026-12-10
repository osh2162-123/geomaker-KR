/* 문항 점검: 입력·그림·판정은 이 기기 안에만 둔다. */
HUB.def('item',function(ROOT){
'use strict';
const $=s=>ROOT.querySelector(s), KEY='wg-item-draft-v1';
const tools=[['climate','기후'],['energy','에너지'],['religion','종교'],['population','인구'],['agriculture','농업'],['mapquick','백지도 자동 생성'],['mapedit','백지도 편집기'],['kmap','한국지리'],['kstat','통계 지도'],['landform','지형']];
let state={app:'item',v:2,text:'',answer:'',manual:{},source:null},figs=[],results=[];
function el(t,c,text){const e=document.createElement(t); if(c)e.className=c; if(text!=null)e.textContent=text; return e;}
function notice(s){$('#iNotice').textContent=s;}
function answerNotice(s){$('#iAnswerNotice').textContent=s;}
function migrate(d){
 if(!d||d.app!=='item')return null;
 if(d.v===2&&typeof d.text==='string')return {app:'item',v:2,text:'',answer:'',source:null,...d,manual:d.manual||{}};
 if(!Array.isArray(d.stmts)||d.stmts.some(s=>typeof s.text!=='string'))throw new Error('legacy');
 const q=IT.itemText(d,d.no||1);
 return {app:'item',v:2,text:q.text,answer:q.ans||'',manual:d.manual||{},source:{climate:d.climate,table:d.table,labels:(d.groups||[]).flatMap(g=>g.labels||[]),truthLabels:['bogi','bogiAny'].includes(d.form)?d.stmts.flatMap((s,i)=>s.truth===true?[IT.JAMO[i]]:[]):undefined}};
}
/* 그림은 작업 파일에 보존한다. 자동 저장에서는 큰 그림 데이터만 뺀다. */
function save(){try{const draft={...state};delete draft.figs;delete draft.setFigs;localStorage.setItem(KEY,JSON.stringify(draft));}catch(e){notice('이 기기에 저장하지 못했어요.');}}
function setItems(){return IT.parseSet(state.text);}
function answerState(){return IT.parseAnswers(state.answer,setItems().length||1);}
function answers(){return answerState().values;}
function activeIndex(items){return Math.min(Math.max(0,Number(state.selected)||0),Math.max(0,items.length-1));}
function manualOf(){const items=setItems();if(!items.length)return state.manual||(state.manual={});state.setManual||={};return state.setManual[activeIndex(items)]||(state.setManual[activeIndex(items)]={});}
function sourceOf(){const items=setItems();return items.length?state.setSource?.[activeIndex(items)]||null:state.source;}
function figures(){const items=setItems();return items.length?state.setFigs?.[activeIndex(items)]||[]:figs;}
function clearManual(){const items=setItems();if(items.length){state.setManual||={};state.setManual[activeIndex(items)]={};}else state.manual={};}
function model(){const items=setItems();return items.length?(state.setParts?.[activeIndex(items)]||items[activeIndex(items)].parts):state.parts||IT.parseText(state.text);}
function documentText(){const items=setItems();if(!items.length)return state.text;let text=state.text;for(let i=items.length-1;i>=0;i--)if(state.setParts?.[i])text=text.slice(0,items[i].start)+IT.joinText(state.setParts[i])+'\n\n'+text.slice(items[i].end);return text;}
function renderSet(items){
 const box=$('#iSet');box.textContent='';box.hidden=!items.length;
 const input=$('#iAnswer');input.placeholder=items.length?'3 1 4 2 5':'1~5';input.setAttribute('aria-label',items.length?'문항 순서대로 정답 번호 목록':'정답 번호');
 const parsed=answerState(),messages=[];
 if(parsed.countMismatch)messages.push(`정답 ${parsed.count}개 · 문항 ${items.length||1}개. 개수를 맞춰 주세요.${!String(state.answer).includes(',')?' 공백 목록은 개수가 맞을 때 적용해요.':''}`);
 if(parsed.invalid.length)messages.push(`${parsed.invalid.join(', ')}번 정답은 1~5 한 자리 정수로 적어요.`);
 if(parsed.entered&&parsed.missing.length&&!parsed.countMismatch&&!parsed.invalid.length)messages.push(`${parsed.missing.join(', ')}번 정답 미입력.`);
 answerNotice(messages.join(' '));
 if(!items.length)return;
 const ans=answers(),models=items.map((it,i)=>({...it,parts:state.setParts?.[i]||it.parts}));
 const checked=IT.checkSet(models,ans);box.append(el('h3',null,`시험지 ${items.length}문항`));
 box.append(el('p','sub',IT.CIRC.map((c,i)=>`${c} ${checked.distribution[i]}`).join(' · ')));
 box.append(el('p','sub',`부정 발문 ${checked.negative}/${items.length}`));
 for(const r of checked.results){const row=el('p',r.lvl,r.msg);row.append(el('small','result-source',' · '+r.src));box.append(row);}
 const nav=el('div','ichips');models.forEach((it,i)=>{const hits=IT.checks(it.parts,ans[i]||'',state.setSource?.[i]||null),b=el('button','btn small',`${it.no}번 · 확인 필요 ${hits.filter(r=>r.lvl==='err').length} · 권장 ${hits.filter(r=>r.lvl==='warn').length}`);b.type='button';b.setAttribute('aria-pressed',String(i===activeIndex(items)));b.addEventListener('click',()=>{state.selected=i;save();sync();});nav.append(b);});box.append(nav);
}
function marked(parent,text,block){
 const hits=results.filter(r=>r.block===block&&r.needle&&text.includes(r.needle));
 const marks=[];
 for(const hit of hits){const start=text.indexOf(hit.needle);if(!marks.some(m=>start<m.end&&start+hit.needle.length>m.start))marks.push({start,end:start+hit.needle.length,hit});}
 marks.sort((a,b)=>a.start-b.start);let pos=0;
 for(const m of marks){parent.append(document.createTextNode(text.slice(pos,m.start)));const u=el('mark',m.hit.lvl,text.slice(m.start,m.end));u.id='i-hit-'+results.indexOf(m.hit);u.append(el('sup','hit-number',String(results.indexOf(m.hit)+1)));parent.append(u);pos=m.end;}
 parent.append(document.createTextNode(text.slice(pos)));
}
function render(){
 const items=setItems(),p=model();results=IT.checks(p,answers()[items.length?activeIndex(items):0]||'',sourceOf());renderSet(items);
 const paper=$('#iPaper');paper.textContent='';
 for(const [key,name] of [['stem','발문'],['data','자료'],['bogi','보기'],['options','선지']]){
   const section=el('section','paper-block');section.id='i-block-'+key;
   const title=el('span','block-name',name);section.append(title);
   if(key==='options')for(const o of p.options){const row=el('p');row.append(IT.CIRC[o.n-1]+' ');marked(row,o.text,key);section.append(row);}
   else {const row=el('p');marked(row,p[key]||'',key);section.append(row);}
   if(key==='data')figures().forEach(f=>{const im=el('img');im.src=f.url;im.alt=f.name;section.append(im);});
   paper.append(section);
 }
 const edits=$('#iEdits');edits.textContent='';
 for(const [key,name] of [['stem','발문'],['data','자료'],['bogi','보기'],['options','선지']]){
   const lab=el('label',null,name),ta=el('textarea');ta.rows=key==='options'?6:3;ta.setAttribute('aria-label',name+' 수정');
   ta.value=key==='options'?p.options.map(o=>IT.CIRC[o.n-1]+' '+o.text).join('\n'):p[key];
   ta.addEventListener('change',()=>{const next=structuredClone(p);if(key==='options')next.options=IT.parseText('선지로 옳은 것은? [3점]\n'+ta.value).options;else next[key]=ta.value;
     if(items.length){const i=activeIndex(items),item=items[i];state.text=state.text.slice(0,item.start)+IT.joinText(next)+'\n\n'+state.text.slice(item.end);delete state.setParts;}else{state.parts=next;state.text=IT.joinText(next);}
     const source=sourceOf();if(source)delete source.truthLabels;clearManual();$('#iText').value=state.text;save();sync();});
   lab.append(ta);edits.append(lab);
 }
 const box=$('#iResults');box.textContent='';
 for(const [lvl,title] of [['err','확인 필요'],['warn','권장'],['info','참고']]){
   const list=results.filter(r=>r.lvl===lvl);const sec=el('section','result-group '+lvl);sec.append(el('h3',null,title+' '+list.length));
   for(const r of list){const b=el('button','result-link',String(results.indexOf(r)+1)+'. '+r.msg);b.type='button';b.append(el('small','result-source',' · '+r.src));b.addEventListener('click',()=>{const e=$('#i-hit-'+results.indexOf(r))||$('#i-block-'+r.block);e?.scrollIntoView({block:'center',behavior:'smooth'});e?.setAttribute('tabindex','-1');e?.focus({preventScroll:true});});sec.append(b);}
   box.append(sec);
 }
 box.append(el('p','source-key','근거: 경기 = 경기도교육청 「2024 평가문항 제작 방법(지리)」 쪽, 정 = 정대현 「평가 문항의 제작 원리와 실제」 장-번호'));
 $('#iSummary').textContent=state.text.trim()?`${items.length?items[activeIndex(items)].no+'번 · ':''}확인 필요 ${results.filter(r=>r.lvl==='err').length} · 권장 ${results.filter(r=>r.lvl==='warn').length}`:'문항 전체를 왼쪽에 붙여 넣어요.';
}
function sync(){ $('#iText').value=state.text;$('#iAnswer').value=state.answer;const manual=manualOf();for(const c of ROOT.querySelectorAll('[data-manual]'))c.checked=!!manual[c.dataset.manual];render();}
function load(d){try{const next=migrate(d);if(!next)return false;state=next;state.text=documentText();delete state.setParts;figs=state.figs||[];sync();save();notice(d.v===2?'문항을 열었어요.':'이전 설계를 점검 문항으로 열었어요.');return true;}catch(e){state={app:'item',v:2,text:'',answer:'',manual:{},source:null};figs=[];sync();notice('이전 설계를 나누지 못했어요. 문항 글을 붙여 넣어 주세요.');return false;}}
function tableOf(d,tab){const t=d?.data;if(!t?.rows||!t?.cols||!t?.v)return null;return {tab,rows:t.rows.map(r=>({name:r.name,l:r.lbl||''})),cols:t.cols.map(c=>({...c,l:c.lbl||'',unit:c.unit||t.unit||''})),v:t.v};}
async function pull(id){
 const api=HUB.apis[id],d=api?.getDoc?.();if(!d){notice('해당 탭에서 그림을 만든 뒤 가져와 주세요.');return;}
 const items=setItems(),target=items.length?activeIndex(items):null;
 try{
  let blob,source;
  if(id==='climate'){
   const ss=GG.plotted(d).filter(s=>s.lbl);source={climate:ss.map(s=>({l:s.lbl,name:s.name,t:s.t,p:s.p,lat:s.lat,elev:s.elev})),labels:ss.map(s=>s.lbl)};blob=await GG.renderPng(d,{dpi:200});
  }else if(['energy','religion','population','agriculture'].includes(id)){const table=tableOf(d,id);source={table,labels:table?[...table.rows,...table.cols].map(r=>r.l).filter(Boolean):[]};blob=await GG.renderPng(d,{dpi:200});}
  else {
   const land=['kmap','kstat','landform'].includes(id);
   blob=land?await LG.renderPng(d,200):await WG.renderPng(d,{dpi:200});
   const labels=land?(d.items||[]).map(r=>r.lbl||r.label).filter(Boolean):(d.items||[]).map(r=>r.lbl).filter(Boolean);
   source={labels};
  }
  const url=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(blob);});
  const figure={id,name:tools.find(t=>t[0]===id)[1],url};
  if(target===null){state.source=source;figs=[...figs.filter(f=>f.id!==id),figure];state.figs=figs;}
  else{state.setSource||={};state.setFigs||={};state.setSource[target]=source;state.setFigs[target]=[...(state.setFigs[target]||[]).filter(f=>f.id!==id),figure];}
  save();render();notice('자료 그림을 가져왔어요. 기호·범례 글자는 자료 덩이에도 적어 주세요. 그림은 작업 파일에 저장돼요.');
 }catch(e){notice('그림을 가져오지 못했어요. 해당 탭의 그림을 확인해 주세요.');}
}
const imports=$('#iImports');for(const [id,name]of tools){const b=el('button','btn small',name);b.type='button';b.addEventListener('click',()=>pull(id));imports.append(b);}
const manual=$('#iManual');let manualGroup='';for(const [id,text,group,src]of IT.MANUAL){if(group!==manualGroup){manual.append(el('h3',null,group));manualGroup=group;}const l=el('label'),c=el('input');c.type='checkbox';c.dataset.manual=id;c.addEventListener('change',()=>{manualOf()[id]=c.checked;save();});const span=el('span',null,text);span.append(el('small','result-source',' · '+src));l.append(c,span);manual.append(l);}
$('#iText').addEventListener('input',()=>{state.text=$('#iText').value;delete state.parts;delete state.setParts;const source=sourceOf();if(source)delete source.truthLabels;notice('');save();sync();});
$('#iAnswer').addEventListener('input',()=>{state.answer=$('#iAnswer').value;save();render();});
$('#iCopy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(documentText());notice('문항을 복사했어요.');}catch(e){notice('복사하지 못했어요. 왼쪽 글을 선택해 복사해 주세요.');}});
$('#iSave').addEventListener('click',()=>{const a=el('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));a.download='문항점검.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);});
$('#iLoad').addEventListener('change',async e=>{try{const f=e.target.files[0];if(f&&!load(JSON.parse(await f.text())))notice('문항 작업 파일을 확인해 주세요.');}catch(err){notice('작업 파일을 읽지 못했어요.');}e.target.value='';});
$('#iNew').addEventListener('click',()=>{if(!state.text||confirm('지금 문항을 지울까요?'))load({app:'item',v:2,text:'',answer:'',manual:{},source:null});});
try{const d=localStorage.getItem(KEY);if(d)load(JSON.parse(d));else sync();}catch(e){sync();notice('이전 작업을 읽지 못했어요. 문항 글을 붙여 넣어 주세요.');}
return {load,pull,status:()=>({}),getDoc:()=>structuredClone(state),results:()=>results};
});
