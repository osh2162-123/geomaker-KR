/* 자체 작성 격자 문항. type별 생성기와 풀이기. 외부 자료·요청 없음. */
const IDEA=(function(){
'use strict';
const key=(a,b)=>a<b?a+':'+b:b+':'+a;
function settings(o={}){
 const s={type:'flood',rows:5,cols:5,stagger:true,rise:2,tide:2,levee:3,count:5,maxHeight:5,...o};
 for(const k of ['rows','cols','rise','tide','levee','count','maxHeight'])s[k]=Number(s[k]);
 if(!Number.isInteger(s.maxHeight)||s.maxHeight<1||s.maxHeight>40)throw new Error('최고 높이는 1~40의 정수로 적어 주세요.');
 if(!Number.isInteger(s.rows)||!Number.isInteger(s.cols)||s.rows<3||s.rows>8||s.cols<3||s.cols>8||!Number.isInteger(s.count)||s.count<3||s.count>5||!Number.isFinite(s.rise)||s.rise<=0||s.rise>20||!Number.isFinite(s.tide)||s.tide<0||s.tide>20||!Number.isFinite(s.levee)||s.levee<0||s.levee>40)throw new Error('행·열 3~8, 지역 수 3~5, 상승 폭 0 초과~20, 조차 0~20, 제방 0~40을 확인해 주세요.');
 return s;
}
function rowLength(s,r){return s.cols-(s.stagger&&r%2?1:0);}
function cellCount(s){return s.rows*s.cols-(s.stagger?Math.floor(s.rows/2):0);}
function rect(s,i){let r=0;while(i>=rowLength(s,r)){i-=rowLength(s,r);r++;}return {x:i+(s.stagger&&r%2?.5:0),y:r,w:1,h:1};}
function rowStart(s,r){return r*s.cols-(s.stagger?Math.floor(r/2):0);}
function neighbors(s,i){
 const a=rect(s,i),out=[];for(let j=0;j<cellCount(s);j++){if(i===j)continue;const b=rect(s,j);if(a.y===b.y&&Math.abs(a.x-b.x)===1||Math.abs(a.y-b.y)===1&&Math.min(a.x+1,b.x+1)-Math.max(a.x,b.x)>0)out.push(j);}return out;
}
function solve(doc,level){
 const s=settings(doc.settings),n=cellCount(s);if(!Array.isArray(doc.heights)||doc.heights.length!==n||doc.heights.some(x=>!Number.isInteger(x)||x<0))throw new Error('칸 높이를 확인해 주세요.');
 const wet=new Set(),queue=[];const wall=(a,b)=>doc.walls?.[key(a,b)];
 for(let r=0;r<s.rows;r++){const i=rowStart(s,r),h=wall(-1,i);if(doc.heights[i]<level&&(h==null||level>h)){wet.add(i);queue.push(i);}}
 for(let p=0;p<queue.length;p++)for(const j of neighbors(s,queue[p])){const h=wall(queue[p],j);if(!wet.has(j)&&doc.heights[j]<level&&(h==null||level>h)){wet.add(j);queue.push(j);}}
 return [...wet].sort((a,b)=>a-b);
}
function evaluate(doc){
 const s=settings(doc.settings),before=solve(doc,s.tide),after=solve(doc,s.tide+s.rise),newWet=after.filter(i=>!before.includes(i));
 const right=(doc.labels||[]).filter(l=>newWet.includes(l.cell)).map(l=>l.name).sort().join('');
 const valid=(doc.choices||[]).map((c,i)=>c.slice().sort().join('')===right?i+1:0).filter(Boolean);
 const traps=(doc.labels||[]).filter(l=>doc.heights[l.cell]<s.tide+s.rise&&!after.includes(l.cell));
 const labelsOK=doc.labels?.length===s.count&&new Set(doc.labels.map(l=>l.cell)).size===s.count;
 return {before,after,newWet,right,answers:valid,unique:valid.length===1,answer:valid.length===1?valid[0]:null,traps,valid:!!labelsOK&&valid.length===1&&traps.length>0};
}
function shuffle(a,rng){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function flood(opts={},rng=Math.random){
 let s;try{s=settings(opts);}catch(e){return {ok:false,attempts:0,message:e.message};}
 for(let attempt=1;attempt<=20;attempt++){
  const hi=s.tide+s.rise,base=s.tide,n=cellCount(s);
  const doc={app:'idea',v:2,type:'flood',settings:s,heights:Array.from({length:n},()=>1+Math.floor(rng()*s.maxHeight)),walls:{},labels:[],choices:[]};
  for(let i=0;i<n;i++)for(const j of neighbors(s,i))if(j>i&&rect(s,i).y===rect(s,j).y&&rng()<.18)doc.walls[key(i,j)]=s.levee;
  if(!Object.keys(doc.walls).length)doc.walls[key(0,1)]=s.levee;
  const before=solve(doc,base),after=solve(doc,hi),nw=after.filter(i=>!before.includes(i));
  const traps=Array.from({length:n},(_,i)=>i).filter(i=>doc.heights[i]<hi&&!after.includes(i));
  if(!nw.length||!traps.length)continue;
  const chosen=[nw[Math.floor(rng()*nw.length)],traps[Math.floor(rng()*traps.length)]];
  const dry=shuffle(Array.from({length:n},(_,i)=>i).filter(i=>!nw.includes(i)&&!chosen.includes(i)),rng);
  if(dry.length<s.count-2)continue;chosen.push(...dry.slice(0,s.count-2));
  const cells=shuffle(chosen,rng);doc.labels=cells.map((cell,i)=>({name:'ABCDE'[i],cell}));
  const correct=doc.labels.filter(l=>nw.includes(l.cell)).map(l=>l.name);
  const pool=[];for(let mask=1;mask<(1<<s.count);mask++){const c=doc.labels.filter((l,i)=>mask&(1<<i)).map(l=>l.name);if(c.join('')!==correct.join(''))pool.push(c);}
  doc.choices=shuffle([correct,...shuffle(pool,rng).slice(0,4)],rng);
  const check=evaluate(doc);if(check.valid)return {ok:true,doc,check,attempts:attempt};
 }
 if(s.maxHeight<6){const retry=flood({...s,maxHeight:6},rng);return {...retry,attempts:20+retry.attempts,expanded:true};}
 return {ok:false,attempts:20,message:'확인 필요: 20회 안에 조건을 맞추지 못했어요. 설정을 조정해 주세요.'};
}
const plugins={flood:{generate:flood,solve,evaluate}};
function generate(s,rng){const p=plugins[s?.type||'flood'];return p?p.generate(s,rng):{ok:false,attempts:0,message:'지원하지 않는 문항 꼴이에요.'};}
function text(doc){const s=doc.settings;return `1. 조건에 따라 해수면 상승 뒤 새로 침수되는 지역만을 있는 대로 고른 것은? [3점]\n[자료]\n${doc.labels.map(l=>l.name).join(', ')} 지역은 격자에 표시되어 있다.\n${conditions(doc).join('\n')}\n${doc.choices.map((c,i)=>'①②③④⑤'[i]+' '+c.join(', ')).join('\n')}`;}
function conditions(doc){const s=doc.settings;return [`현재 간조 해수면은 해발 0 m이고, 만조 해수면은 간조보다 ${s.tide} m 높다.`,`현재보다 해수면이 ${s.rise} m 상승하며 조차는 유지된다.`,`바닷물은 왼쪽 해안에서 시작해 변을 공유하는 칸으로만 퍼진다.`,`칸 높이보다 수위가 높을 때 침수되고, 제방 높이보다 높을 때만 제방을 넘는다.`,`침수 여부는 상승 전후의 만조 수위로 비교한다.`];}
function legacySolve(doc,level){const s=doc.settings,wet=new Set(),n=doc.heights.length,rect=i=>({x:i%s.cols+(s.stagger&&Math.floor(i/s.cols)%2?.5:0),y:Math.floor(i/s.cols)});for(let i=0;i<n;i++)if(i%s.cols===0&&doc.heights[i]<level&&(doc.walls[key(-1,i)]==null||doc.walls[key(-1,i)]<level))wet.add(i);let changed=true;while(changed){changed=false;for(const i of [...wet])for(let j=0;j<n;j++){const a=rect(i),b=rect(j),shared=a.y===b.y&&Math.abs(a.x-b.x)===1||Math.abs(a.y-b.y)===1&&Math.abs(a.x-b.x)<1;if(shared&&!wet.has(j)&&doc.heights[j]<level&&(doc.walls[key(i,j)]==null||doc.walls[key(i,j)]<level)){wet.add(j);changed=true;}}}return [...wet];}
function migrate(doc){const copy=JSON.parse(JSON.stringify(doc)),old=doc.v!==2,previous=doc.choices?.findIndex(c=>c.slice().sort().join('')===(doc.labels||[]).filter(l=>legacySolve(doc,Number(doc.settings.tide)/2+Number(doc.settings.rise)).includes(l.cell)&&!legacySolve(doc,Number(doc.settings.tide)/2).includes(l.cell)).map(l=>l.name).sort().join(''))+1;
 copy.v=2;copy.settings=settings(copy.settings);if(copy.settings.stagger&&copy.heights.length===copy.settings.rows*copy.settings.cols){const keep=copy.heights.map((_,i)=>i).filter(i=>!(Math.floor(i/copy.settings.cols)%2&&i%copy.settings.cols===copy.settings.cols-1)),map=new Map(keep.map((old,i)=>[old,i]));copy.heights=keep.map(i=>copy.heights[i]);copy.labels=copy.labels.filter(l=>map.has(l.cell)).map(l=>({...l,cell:map.get(l.cell)}));copy.walls=Object.fromEntries(Object.entries(copy.walls).flatMap(([k,v])=>{const [a,b]=k.split(':').map(Number);return (a===-1||map.has(a))&&map.has(b)?[[key(a===-1?-1:map.get(a),map.get(b)),v]]:[];}));}copy.heights=copy.heights.map(h=>Math.max(0,Math.round(h)));const check=evaluate(copy);return {doc:copy,changed:old&&previous!==check.answer,legacy:old};}
function svg(doc,teacher=false){
 const s=settings(doc.settings),check=evaluate(doc),size=Math.min(56,420/(s.cols+(s.stagger?.5:0))),ox=68,lx=ox+s.cols*size+.3*size,width=Math.max(640,Math.ceil(lx+204+26));
 const esc=x=>String(x).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const txt=(x,y,t,extra='')=>`<text x="${x}" y="${y}" ${extra}>${esc(t)}</text>`;
 const line=(x1,y1,x2,y2,dash=false)=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#111" stroke-width="${dash?3:.8}" ${dash?'stroke-dasharray="2 3"':''}/>`;
 const wrap=(str,max)=>{const rows=[];let row='',n=0;for(const ch of str){const w=/[가-힣Ⓐ-Ⓔ○]/.test(ch)?13:7;if(n+w>max){rows.push(row);row='';n=0;}row+=ch;n+=w;}if(row)rows.push(row);return rows;};
 const rows=conditions(doc).flatMap(str=>wrap('○ '+str,width-88)),boxTop=74,boxBottom=boxTop+rows.length*20+16,oy=boxBottom+60,bottom=oy+Math.max(s.rows*size,172),height=bottom+126;
 let out=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="해수면 상승 침수 확산 격자"><rect width="100%" height="100%" fill="white"/><g font-family="Batang,바탕,Noto Serif KR,serif" font-size="13" fill="#111">`;
 out+=txt(26,28,'1. 조건에 따라 해수면 상승 뒤 새로 침수되는 지역만을 있는 대로')+txt(42,49,'고른 것은? [3점]');
 out+=`<path d="M ${width/2-51} ${boxTop} H 26 V ${boxBottom} H ${width-26} V ${boxTop} H ${width/2+51}" fill="none" stroke="#111" stroke-width=".8"/>`+txt(width/2,boxTop+4,'<조 건>','text-anchor="middle" font-size="15"');
 rows.forEach((r,i)=>out+=txt(40,boxTop+24+i*20,r));
 out+=txt(width/2,oy-20,'〈현재 간조 시 지역별 해발 고도〉','text-anchor="middle" font-size="15"');
 for(let r=0;r<s.rows;r++){const a=rect(s,rowStart(s,r));out+=`<rect x="${ox-34}" y="${oy+r*size}" width="${34+a.x*size}" height="${size}" fill="#ddd"/>`;}
 out+=txt(ox-18,oy+s.rows*size/2-10,'해','text-anchor="middle"')+txt(ox-18,oy+s.rows*size/2+14,'안','text-anchor="middle"');
 doc.heights.forEach((h,i)=>{const a=rect(s,i),x=ox+a.x*size,y=oy+a.y*size;out+=`<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="${teacher&&check.newWet.includes(i)?'#bbb':'white'}" stroke="#111" stroke-width=".8"/>`+txt(x+5,y+15,h,'font-size="12"');const l=doc.labels.find(l=>l.cell===i);if(l)out+=txt(x+size-7,y+size-7,'ⒶⒷⒸⒹⒺ'['ABCDE'.indexOf(l.name)],'text-anchor="end" font-size="17"');});
 for(const edge of Object.keys(doc.walls)){const [i,j]=edge.split(':').map(Number),b=rect(s,j);if(i<0){out+=line(ox+b.x*size,oy+b.y*size,ox+b.x*size,oy+(b.y+1)*size,true);continue;}const a=rect(s,i);if(a.y===b.y){const x=ox+Math.max(a.x,b.x)*size;out+=line(x,oy+a.y*size,x,oy+(a.y+1)*size,true);}else{const y=oy+Math.max(a.y,b.y)*size;out+=line(ox+Math.max(a.x,b.x)*size,y,ox+Math.min(a.x+1,b.x+1)*size,y,true);}}
 const ly=oy;
 out+=`<rect x="${lx}" y="${ly}" width="204" height="172" fill="white" stroke="#111" stroke-width=".8"/><rect x="${lx+18}" y="${ly+16}" width="168" height="64" fill="white" stroke="#111" stroke-width=".8"/>`+txt(lx+25,ly+36,'해발 고도', 'font-size="12"')+txt(lx+175,ly+67,'Ⓐ 지역','text-anchor="end" font-size="14"')+line(lx+73,ly+100,lx+131,ly+100,true)+txt(lx+102,ly+127,'제방','text-anchor="middle"')+txt(lx+102,ly+154,`(해발 고도 ${s.levee} m)`,'text-anchor="middle"');
 out+=txt(26,bottom+25,'*간조 시 해수면을 해발 0 m로 하며, 같은 높이는 침수되지 않는다. 모서리 접촉은 연결이 아니다.','font-size="11"');
 const choices=doc.choices.map((c,i)=>'①②③④⑤'[i]+' '+c.map(n=>'ⒶⒷⒸⒹⒺ'['ABCDE'.indexOf(n)]).join(', '));
 const measure=typeof document!=='undefined'?document.createElement('canvas').getContext('2d'):null;if(measure)measure.font='13px Batang,바탕,"Noto Serif KR",serif';
 const textWidth=str=>measure?measure.measureText(str).width:Array.from(str).reduce((n,ch)=>n+(/[가-힣Ⓐ-Ⓔ①-⑤]/.test(ch)?13:7),0),bodyWidth=width-60,oneRow=choices.length===5&&choices.every(c=>textWidth(c)<=bodyWidth/5);
 choices.forEach((c,i)=>out+=txt(30+(i%(oneRow?5:3))*bodyWidth/(oneRow?5:3),bottom+57+Math.floor(i/(oneRow?5:3))*27,c));
 return out+'</g></svg>';
}
return {settings,rect,cellCount,neighbors,solve,evaluate,generate,plugins,text,conditions,svg,migrate};
})();
