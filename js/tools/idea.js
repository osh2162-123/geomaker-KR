HUB.def('idea',function(ROOT){
'use strict';
const $=s=>ROOT.querySelector(s),D=IT.data;
let current=null,show=false;
function el(t,c,text){const e=document.createElement(t);if(c)e.className=c;if(text!=null)e.textContent=text;return e;}
const field=(id)=>$('#'+id);
function message(s){$('#ideaMsg').textContent=s;}
function getSettings(){return {type:'flood',rows:field('ideaRows').value,cols:field('ideaCols').value,stagger:field('ideaStagger').checked,rise:field('ideaRise').value,tide:field('ideaTide').value,levee:field('ideaLevee').value,count:field('ideaCount').value,maxHeight:field('ideaMaxHeight').value};}
function cards(){
 const board=$('#ideaCards');board.textContent='';
 const korean=field('ideaSubject').value==='korea',unit=field('ideaUnit').value;
 const list=window.GMDATA.ideas.cards.filter(c=>c.subject===(korean?'korea':'world')&&(unit==='all'||c.unit===unit));
 for(const c of list){
  const article=el('article','idea-card');article.append(el('h3',null,c.shape+' × '+c.thinking+' × '+c.scene),el('p',null,c.desc));
  const standards=korean?[]:D.curr.w15.std.filter(s=>s.u===c.unit);
  const std=standards.find(s=>c.tool==='climate'?/기후/.test(s.text):c.tool==='population'?/인구|도시/.test(s.text):c.tool==='energy'?/자원|에너지/.test(s.text):c.tool==='religion'?/종교/.test(s.text):c.tool==='agriculture'?/식량|농업/.test(s.text):false)||standards[0];
  if(std)article.append(el('p','sub',`성취기준 후보 [${std.code}] ${std.text}`));
  const hits=D.gichul.filter(g=>String(+g.unit)===String(+c.unit)&&(g.tool===c.tool||(g.data||[]).includes(c.gdata)));
  if(!korean)article.append(el('p','sub',`기출에 ${hits.length>=5?'자주 나옴':'드묾'} · ${hits.length}/220 (같은 단원·자료 유형, 5문항 기준)`));
  else article.append(el('p','sub','단원 태그: '+window.GMDATA.ideas.koreaUnits.find(u=>u.u===c.unit).name+' (자체 분류)'));
  const b=el('button','btn',c.tool==='flood'?'격자 문항 만들기':'자료 도구 열기');b.type='button';b.addEventListener('click',()=>{if(c.tool==='flood'){openGenerator();}else HUB.show(c.tool).catch(()=>message('도구를 열지 못했어요.'));});article.append(b);board.append(article);
 }
 $('#ideaTotal').textContent=`문항 꼴 ${list.length}개`;
}
function render(){
 const preview=$('#ideaPreview'),cells=$('#ideaCells');preview.textContent='';cells.textContent='';
 if(!current){$('#ideaText').value='';for(const id of ['ideaSVG','ideaPNG','ideaSend','ideaCopy'])field(id).disabled=true;return;}
 const check=IDEA.evaluate(current);preview.innerHTML=IDEA.svg(current,show);$('#ideaText').value=IDEA.text(current);
 for(const id of ['ideaSVG','ideaPNG','ideaSend','ideaCopy'])field(id).disabled=!check.valid;
 message(check.valid?`정답 ${'①②③④⑤'[check.answer-1]} · 함정 지역 ${check.traps.map(l=>l.name).join(', ')} · 정답 하나 확인`:'확인 필요: 정답이 하나이고 함정 지역이 남도록 칸 높이를 조정하거나 다시 만들어 주세요.');
 cells.style.gridTemplateColumns=`repeat(${current.settings.cols},minmax(0,1fr))`;
 current.heights.forEach((h,i)=>{const pos=IDEA.rect(current.settings,i),row=pos.y+1,col=Math.floor(pos.x)+1;const label=el('label'),l=current.labels.find(l=>l.cell===i);label.append(el('span',null,`${row}-${col}`));if(l)label.append(el('small',null,'ⒶⒷⒸⒹⒺ'['ABCDE'.indexOf(l.name)]));const input=el('input');input.type='number';input.step='1';input.min='0';input.value=h;input.setAttribute('aria-label',`행 ${row} 열 ${col} 높이`);input.addEventListener('change',()=>{if(!Number.isInteger(input.valueAsNumber)||input.valueAsNumber<0){message('칸 높이는 0 이상 정수로 적어 주세요.');input.value=current.heights[i];return;}current.heights[i]=input.valueAsNumber;render();});label.style.gridColumn=col;label.style.gridRow=row;label.append(input);cells.append(label);});
}
function generate(){const r=IDEA.generate(getSettings());current=r.ok?r.doc:null;if(r.ok)field('ideaMaxHeight').value=current.settings.maxHeight;render();if(!r.ok)message(r.message);else if(r.expanded)message('최고 높이를 6 m로 늘렸어요. '+field('ideaMsg').textContent);}
function openGenerator(){ROOT.classList.add('idea-generating');field('ideaGenerator').hidden=false;field('ideaGenerator').open=true;if(!current)generate();$('.idea-main').scrollTop=0;}
field('ideaBack').addEventListener('click',()=>{ROOT.classList.remove('idea-generating');field('ideaGenerator').hidden=true;$('.idea-main').scrollTop=0;});
function download(blob,name){const a=el('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
field('ideaGenerate').addEventListener('click',generate);
field('ideaSubject').addEventListener('change',()=>{units();cards();});field('ideaUnit').addEventListener('change',cards);
field('ideaSolution').addEventListener('change',()=>{show=field('ideaSolution').checked;render();});
field('ideaSVG').addEventListener('click',()=>{if(current&&IDEA.evaluate(current).valid)download(new Blob([IDEA.svg(current,false)],{type:'image/svg+xml'}),'침수격자.svg');});
field('ideaPNG').addEventListener('click',async()=>{
 if(!current||!IDEA.evaluate(current).valid)return;
 try{const url=URL.createObjectURL(new Blob([IDEA.svg(current,false)],{type:'image/svg+xml'}));const im=new Image();try{await new Promise((ok,no)=>{im.onload=ok;im.onerror=no;im.src=url;});const cv=document.createElement('canvas');cv.width=im.width*3;cv.height=im.height*3;cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);const blob=await new Promise(ok=>cv.toBlob(ok,'image/png'));if(blob)download(blob,'침수격자.png');}finally{URL.revokeObjectURL(url);}}catch(e){message('PNG를 저장하지 못했어요. SVG 저장을 확인해 주세요.');}
});
field('ideaCopy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(IDEA.text(current));message('문항을 복사했어요.');}catch(e){message('아래 문항 글을 선택해 복사해 주세요.');}});
field('ideaSend').addEventListener('click',async()=>{if(!current||!IDEA.evaluate(current).valid)return;const prev=HUB.apis.item?.getDoc?.();let stored=false;try{stored=!!JSON.parse(localStorage.getItem('wg-item-draft-v1')||'null')?.text;}catch(e){}if((prev?.text||stored)&&!confirm('점검기의 문항을 이 문항으로 바꿀까요?'))return;try{const api=await HUB.show('item');api.load({app:'item',v:2,text:IDEA.text(current),answer:IDEA.evaluate(current).answer,manual:{},source:{labels:current.labels.map(l=>l.name)}});}catch(e){message('점검기를 열지 못했어요.');}});
function units(){field('ideaUnit').textContent='';const all=el('option',null,'전체 단원');all.value='all';field('ideaUnit').append(all);for(const u of field('ideaSubject').value==='korea'?window.GMDATA.ideas.koreaUnits:D.curr.w15.units){const opt=el('option',null,u.name);opt.value=u.u;field('ideaUnit').append(opt);}}
for(const f of ROOT.querySelectorAll('.idea-settings input,.idea-settings select'))f.addEventListener('change',()=>{if(!current)return;try{const next=IDEA.settings(getSettings());if(next.rows!==current.settings.rows||next.cols!==current.settings.cols||next.stagger!==current.settings.stagger||current.labels.length!==next.count){current=null;render();message('격자 모양·지역 수를 바꿨어요. 새 격자를 만들어 주세요.');return;}current.settings=next;for(const edge of Object.keys(current.walls))current.walls[edge]=current.settings.levee;render();}catch(e){current=null;render();message(e.message);}});
units();cards();
return {getDoc:()=>current?structuredClone(current):null,generate,load(d){try{if(d?.app!=='idea'||d.type!=='flood')return false;const migrated=IDEA.migrate(d);current=migrated.doc;for(const [k,id]of Object.entries({rows:'Rows',cols:'Cols',rise:'Rise',tide:'Tide',levee:'Levee',count:'Count',maxHeight:'MaxHeight'}))field('idea'+id).value=current.settings[k];field('ideaStagger').checked=current.settings.stagger;openGenerator();render();if(migrated.changed)message('간조 기준으로 다시 풀어 정답이 바뀌었어요. '+field('ideaMsg').textContent);return true;}catch(e){message('격자 작업을 읽지 못했어요.');return false;}}};
});
