/* 자체 작성 격자 문항. type별 생성기와 풀이기. 외부 자료·요청 없음. */
const IDEA=(function(){
'use strict';
const key=(a,b)=>a<b?a+':'+b:b+':'+a;
function settings(o={}){
 const s={type:'flood',rows:5,cols:5,stagger:false,rise:2,tide:2,levee:4,count:5,...o};
 for(const k of ['rows','cols','rise','tide','levee','count'])s[k]=Number(s[k]);
 if(!Number.isInteger(s.rows)||!Number.isInteger(s.cols)||s.rows<3||s.rows>8||s.cols<3||s.cols>8||!Number.isInteger(s.count)||s.count<3||s.count>5||!Number.isFinite(s.rise)||s.rise<=0||s.rise>20||!Number.isFinite(s.tide)||s.tide<0||s.tide>20||!Number.isFinite(s.levee)||s.levee<0||s.levee>40)throw new Error('행·열 3~8, 지역 수 3~5, 상승 폭 0 초과~20, 조차 0~20, 제방 0~40을 확인해 주세요.');
 return s;
}
function rect(s,i){const r=Math.floor(i/s.cols),c=i%s.cols;return {x:c+(s.stagger&&r%2?.5:0),y:r,w:1,h:1};}
function neighbors(s,i){
 const a=rect(s,i),out=[];for(let j=0;j<s.rows*s.cols;j++){if(i===j)continue;const b=rect(s,j);if(a.y===b.y&&Math.abs(a.x-b.x)===1||Math.abs(a.y-b.y)===1&&Math.min(a.x+1,b.x+1)-Math.max(a.x,b.x)>0)out.push(j);}return out;
}
function solve(doc,level){
 const s=settings(doc.settings),n=s.rows*s.cols;if(!Array.isArray(doc.heights)||doc.heights.length!==n||doc.heights.some(x=>!Number.isFinite(x)))throw new Error('칸 높이를 확인해 주세요.');
 const wet=new Set(),queue=[];const wall=(a,b)=>doc.walls?.[key(a,b)];
 for(let r=0;r<s.rows;r++){const i=r*s.cols,h=wall(-1,i);if(doc.heights[i]<level&&(h==null||level>h)){wet.add(i);queue.push(i);}}
 for(let p=0;p<queue.length;p++)for(const j of neighbors(s,queue[p])){const h=wall(queue[p],j);if(!wet.has(j)&&doc.heights[j]<level&&(h==null||level>h)){wet.add(j);queue.push(j);}}
 return [...wet].sort((a,b)=>a-b);
}
function evaluate(doc){
 const s=settings(doc.settings),before=solve(doc,s.tide/2),after=solve(doc,s.tide/2+s.rise),newWet=after.filter(i=>!before.includes(i));
 const right=(doc.labels||[]).filter(l=>newWet.includes(l.cell)).map(l=>l.name).sort().join('');
 const valid=(doc.choices||[]).map((c,i)=>c.slice().sort().join('')===right?i+1:0).filter(Boolean);
 const traps=(doc.labels||[]).filter(l=>doc.heights[l.cell]<s.tide/2+s.rise&&!after.includes(l.cell));
 const labelsOK=doc.labels?.length===s.count&&new Set(doc.labels.map(l=>l.cell)).size===s.count;
 return {before,after,newWet,right,answers:valid,unique:valid.length===1,answer:valid.length===1?valid[0]:null,traps,valid:!!labelsOK&&valid.length===1&&traps.length>0};
}
function shuffle(a,rng){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function flood(opts={},rng=Math.random){
 let s;try{s=settings(opts);}catch(e){return {ok:false,attempts:0,message:e.message};}
 for(let attempt=1;attempt<=20;attempt++){
  const hi=s.tide/2+s.rise,base=s.tide/2,n=s.rows*s.cols;
  const doc={app:'idea',v:1,type:'flood',settings:s,heights:Array.from({length:n},()=>Math.round((rng()*(hi+5)-1)*10)/10),walls:{},labels:[],choices:[]};
  for(let i=0;i<n;i++)for(const j of neighbors(s,i))if(j>i&&rng()<.12)doc.walls[key(i,j)]=s.levee;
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
 return {ok:false,attempts:20,message:'확인 필요: 20회 안에 조건을 맞추지 못했어요. 설정을 조정해 주세요.'};
}
const plugins={flood:{generate:flood,solve,evaluate}};
function generate(s,rng){const p=plugins[s?.type||'flood'];return p?p.generate(s,rng):{ok:false,attempts:0,message:'지원하지 않는 문항 꼴이에요.'};}
function text(doc){const s=doc.settings;return `1. 조건에 따라 해수면 상승 뒤 새로 침수되는 지역만을 있는 대로 고른 것은? [3점]\n[자료]\n${doc.labels.map(l=>l.name).join(', ')} 지역은 격자에 표시되어 있다.\n${conditions(doc).join('\n')}\n${doc.choices.map((c,i)=>'①②③④⑤'[i]+' '+c.join(', ')).join('\n')}`;}
function conditions(doc){const s=doc.settings;return [`현재 평균 해수면은 0 m, 조차는 ${s.tide} m이며 만조는 평균보다 조차의 절반만큼 높다.`,`평균 해수면이 ${s.rise} m 상승하며 조차는 유지된다.`,`바닷물은 왼쪽 해안에서 시작해 변을 공유하는 칸으로만 퍼진다.`,`칸 높이보다 수위가 높을 때 침수되며, 제방은 수위가 높이 ${s.levee} m를 넘을 때만 통과한다.`,`침수 여부는 상승 전후의 만조 수위로 비교한다. 모든 수치는 가상이다.`];}
function svg(doc,teacher=false){
 const s=doc.settings,check=evaluate(doc),size=55,width=Math.max(640,90+(s.cols+.5)*size),ox=(width-(s.cols+(s.stagger?.5:0))*size+32)/2,oy=54,bottom=oy+s.rows*size,box=bottom+40;
 const esc=x=>String(x).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const line=(x1,y1,x2,y2,dash='')=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#111" stroke-width="${dash?1.5:.7}" ${dash?'stroke-dasharray="4 3"':''}/>`;
 let out=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${box+200}" viewBox="0 0 ${width} ${box+200}" role="img" aria-label="해수면 상승 침수 확산 격자"><rect width="100%" height="100%" fill="white"/><g font-family="Batang,바탕,Noto Serif KR,serif" font-size="14" fill="#111"><text x="${ox}" y="26">가상 지역의 해발 고도 (단위: m)</text>`;
 for(let r=0;r<s.rows;r++){const a=rect(s,r*s.cols);out+=`<rect x="${ox+a.x*size-32}" y="${oy+r*size}" width="32" height="${size}" fill="#ddd"/>`;}
 out+=`<text x="${ox-62}" y="${oy+25}">바다</text>`;
 doc.heights.forEach((height,i)=>{const a=rect(s,i),x=ox+a.x*size,y=oy+a.y*size;out+=`<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="${teacher&&check.newWet.includes(i)?'#bbb':'white'}" stroke="#111" stroke-width=".7"/><text x="${x+size/2}" y="${y+35}" text-anchor="middle">${esc(height)}</text>`;const l=doc.labels.find(l=>l.cell===i);if(l)out+=`<circle cx="${x+13}" cy="${y+13}" r="9" fill="white" stroke="#111" stroke-width=".7"/><text x="${x+13}" y="${y+17}" font-size="12" text-anchor="middle">${l.name}</text>`;});
 for(const [edge,h] of Object.entries(doc.walls)){const [i,j]=edge.split(':').map(Number);if(i<0){const a=rect(s,j);out+=line(ox+a.x*size,oy+a.y*size,ox+a.x*size,oy+(a.y+1)*size,'dash');continue;}const a=rect(s,i),b=rect(s,j);if(a.y===b.y){const x=ox+Math.max(a.x,b.x)*size;out+=line(x,oy+a.y*size,x,oy+(a.y+1)*size,'dash');}else{const y=oy+Math.max(a.y,b.y)*size;out+=line(ox+Math.max(a.x,b.x)*size,y,ox+Math.min(a.x+1,b.x+1)*size,y,'dash');}}
 out+=`<rect x="${ox}" y="${bottom+10}" width="240" height="24" fill="white" stroke="#111" stroke-width=".7"/>${line(ox+10,bottom+22,ox+42,bottom+22,'dash')}<text x="${ox+50}" y="${bottom+27}" font-size="12">제방 (${s.levee} m) · 원 안 A~${'ABCDE'[s.count-1]}: 지역</text>`;
 out+=`<rect x="25" y="${box}" width="${width-50}" height="156" fill="white" stroke="#111" stroke-width=".7"/><text x="38" y="${box+20}">조건</text>`;
 let y=box+41;for(const str of conditions(doc)){let row='',used=0;for(const word of str.split(' ')){const w=[...word].reduce((n,c)=>n+(/[가-힣]/.test(c)?12:6.6),0);if(row&&used+w+6.6>width-80){out+=`<text x="38" y="${y}" font-size="12">${esc(row)}</text>`;y+=17;row='';used=0;}row+=(row?' ':'')+word;used+=w+6.6;}if(row){out+=`<text x="38" y="${y}" font-size="12">${esc(row)}</text>`;y+=17;}}
 out+=`<text x="25" y="${box+178}" font-size="11">* 같은 높이에서는 침수·제방 통과가 일어나지 않음. 모서리 접촉은 연결이 아님.</text></g></svg>`;return out;
}
return {settings,neighbors,solve,evaluate,generate,plugins,text,conditions,svg};
})();
