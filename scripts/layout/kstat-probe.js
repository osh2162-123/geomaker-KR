/* Browser/Node-compatible geometry rules. All coordinates are page millimetres. */
(function(root){
'use strict';
const EPS=0.05;
const box=s=>s.r!=null?{x:(s.cx??s.x)-s.r,y:(s.cy??s.y)-s.r,w:2*s.r,h:2*s.r}:s;
const overlap=(a,b)=>Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>EPS&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>EPS;
const inside=(a,b)=>a.x>=b.x-EPS&&a.y>=b.y-EPS&&a.x+a.w<=b.x+b.w+EPS&&a.y+a.h<=b.y+b.h+EPS;
const cross=(a,b)=>{ const dx=a.x2-a.x1,dy=a.y2-a.y1,ex=b.x2-b.x1,ey=b.y2-b.y1,d=dx*ey-dy*ex; if(Math.abs(d)<1e-10)return false;
  const t=((b.x1-a.x1)*ey-(b.y1-a.y1)*ex)/d,u=((b.x1-a.x1)*dy-(b.y1-a.y1)*dx)/d;return t>EPS/Math.max(1,Math.hypot(dx,dy))&&t<1-EPS/Math.max(1,Math.hypot(dx,dy))&&u>0&&u<1; };
const edges=b=>[{x1:b.x,y1:b.y,x2:b.x+b.w,y2:b.y},{x1:b.x+b.w,y1:b.y,x2:b.x+b.w,y2:b.y+b.h},{x1:b.x+b.w,y1:b.y+b.h,x2:b.x,y2:b.y+b.h},{x1:b.x,y1:b.y+b.h,x2:b.x,y2:b.y}];
function segmentRange(a,b,rect){
  let lo=0,hi=1;
  for(const [start,delta,min,max] of [[a[0],b[0]-a[0],rect.x,rect.x+rect.w],[a[1],b[1]-a[1],rect.y,rect.y+rect.h]]){
    if(Math.abs(delta)<1e-12){if(start<min||start>max)return null;continue;}
    const t0=(min-start)/delta,t1=(max-start)/delta;
    lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));
    if(lo>hi)return null;
  }
  return [lo,hi];
}
function lint(texts,g){
  const issues=[];const add=(rule,a,b)=>issues.push({rule,a:a.name||a.kind||'item',b:b&&(b.name||b.kind)||'',boxA:box(a),boxB:b?box(b):null});
  for(let i=0;i<texts.length;i++)for(let j=i+1;j<texts.length;j++){const a=texts[i],b=texts[j];if(overlap(a,b))add('T',a,b);
    else if(Math.abs(a.y+a.h/2-b.y-b.h/2)<Math.min(a.h,b.h)/2){const gap=Math.max(a.x-b.x-b.w,b.x-a.x-a.w);if(gap>=0&&gap<0.3)add('G',a,b);}}
  const legends=g.legends||[],symbols=g.symbols||[];
  for(const b of g.scale||[])if(b.landHits?.length)add('L',{...b,kind:'scale overlaps land (including islands)'});
  for(let i=0;i<legends.length;i++){const l=legends[i];const panels=(g.panels||[]).filter(p=>!(l.inside===true&&l.land<=0.005&&inside(l,p)));for(const a of [...texts.filter(t=>!inside(t,l)),...symbols.map(box),...panels,...(g.scale||[]),...(g.boxes||[]),...legends.slice(i+1)])if(overlap(l,a))add('L',l,a);}
  for(let i=0;i<symbols.length;i++)for(let j=i+1;j<symbols.length;j++){const a=symbols[i],b=symbols[j];if(a.kind==='bubble'||b.kind==='bubble')continue;
    if(a.r!=null&&b.r!=null?Math.hypot(a.cx-b.cx,a.cy-b.cy)<a.r+b.r-EPS:overlap(box(a),box(b)))add('S',a,b);}
  const lines=g.leaders||[];
  for(let i=0;i<lines.length;i++){for(const b of lines.slice(i+1))if(cross(lines[i],b))add('X',lines[i],b);
    const l=lines[i],dx=l.x2-l.x1,dy=l.y2-l.y1,dd=dx*dx+dy*dy;
    for(const s of symbols.filter(s=>s.kind==='pie')){const t=dd?((s.cx-l.x1)*dx+(s.cy-l.y1)*dy)/dd:0;
      if(t<=0||t>=1)continue;if(Math.hypot(l.x1+t*dx-s.cx,l.y1+t*dy-s.cy)<s.r-EPS)add('X',l,s);}
    for(const s of symbols.filter(s=>s.kind==="bars")){ const own=[[l.x1,l.y1],[l.x2,l.y2]].some(([px,py])=>px>=s.x&&px<=s.x+s.w&&py>=s.y&&py<=s.y+s.h); if(own)continue; const rg=segmentRange([l.x1,l.y1],[l.x2,l.y2],{x:s.x-0.4,y:s.y-0.4,w:s.w+0.8,h:s.h+0.8}); if(rg&&(rg[1]-rg[0])*Math.hypot(dx,dy)>EPS)add("X",l,s); }}
  const page={x:0,y:0,...g.page};
  const flows=g.flows||[],segs=r=>r.points.slice(1).map((b,i)=>({x1:r.points[i][0],y1:r.points[i][1],x2:b[0],y2:b[1]}));
  for(let i=0;i<flows.length;i++){
    const a=flows[i];if(a.headInside===false)add('F',{kind:'arrowhead outside destination',...box({x:a.points.at(-1)[0],y:a.points.at(-1)[1],w:0,h:0})});
    for(const s of segs(a)){
      if(!inside({x:Math.min(s.x1,s.x2),y:Math.min(s.y1,s.y2),w:Math.abs(s.x2-s.x1),h:Math.abs(s.y2-s.y1)},page))add('F',{kind:'flow outside page',...s});
      for(const b of [...texts,...legends,...(g.scale||[]),...(g.boxes||[])]){const hit=segmentRange([s.x1,s.y1],[s.x2,s.y2],b);if(hit&&(hit[1]-hit[0])*Math.hypot(s.x2-s.x1,s.y2-s.y1)>EPS)add('F',{kind:'flow',...s},b);}
      for(const b of flows.slice(i+1))for(const t of segs(b))if(cross(s,t)){
        const common=[a.from,a.to].filter(c=>c===b.from||c===b.to);
        const shared=common.some(c=>{const p=a.junctions?.[c===a.from?0:1];return p&&Math.min(Math.hypot(s.x1-p[0],s.y1-p[1]),Math.hypot(s.x2-p[0],s.y2-p[1]))<2.5*(a.scale||1);});
        if(!shared)add('F',{kind:'flow crossing',...s},{kind:'flow',...t});
      }
    }
  }
  for(let i=0;i<(g.dots||[]).length;i++){const d=g.dots[i];if(d.land===false)add('D',{kind:'dot outside land',x:d.x,y:d.y,w:0,h:0});for(const b of (g.dots||[]).slice(i+1))if(d.r&&b.r&&Math.hypot(d.x-b.x,d.y-b.y)<d.r+b.r-EPS)add('D',{kind:'dot',x:d.x,y:d.y,w:0,h:0},{kind:'dot',x:b.x,y:b.y,w:0,h:0});}
  for(const c of g.dotCounts||[]){const intentional=c.intentionalOmission===true&&c.omissionReason==='land-capacity-zero'&&c.capacity===0&&c.made===0;if(c.want!==c.made&&!intentional)add('D',{kind:'dot count mismatch '+c.code,x:0,y:0,w:0,h:0});}
  for(const d of g.dots||[])if(d.r)for(const b of [...texts,...legends,...(g.scale||[])])if(Math.hypot(Math.max(b.x-d.x,0,d.x-b.x-b.w),Math.max(b.y-d.y,0,d.y-b.y-b.h))<d.r-EPS)add('D',{kind:'dot under annotation',x:d.x,y:d.y,w:0,h:0},b);
  const lineBoxes=lines.map(l=>({x:Math.min(l.x1,l.x2),y:Math.min(l.y1,l.y2),w:Math.abs(l.x2-l.x1),h:Math.abs(l.y2-l.y1)}));
  for(const a of [...texts,...legends,...symbols.map(box),...(g.scale||[]),...(g.boxes||[]),...lineBoxes,...(g.dots||[]).map(d=>({...d,w:0,h:0}))])if(!inside(box(a),page))add('O',a);
  for(const t of texts)for(const b of [...(g.scale||[]),...(g.boxes||[])])if(overlap(t,b)&&!inside(t,b))add('B',t,b);
  const iso=g.iso||{};
  for(const label of iso.labels||[])for(const [index,points] of (iso.lines||[]).entries()){
    for(let j=1;j<points.length;j++){
      const a=points[j-1],b=points[j],range=segmentRange(a,b,label);if(!range)continue;
      const owner=iso.owners?iso.owners[index]:index;
      if(owner===label.line&&label.mode==='end'){
        const ownerLines=iso.lines.filter((_,i)=>(iso.owners?iso.owners[i]:i)===owner);
        const endpoints=[ownerLines[0][0],ownerLines.at(-1).at(-1)];
        const near=end=>range.every(t=>Math.hypot(a[0]+(b[0]-a[0])*t-end[0],a[1]+(b[1]-a[1])*t-end[1])<=0.6+EPS);
        if(endpoints.some(near))continue;
      }
      add('I',label,{x:Math.min(a[0],b[0]),y:Math.min(a[1],b[1]),w:Math.abs(a[0]-b[0]),h:Math.abs(a[1]-b[1])});break;
    }
  }
  return issues;
}
root.__KSTAT={lint};
if(typeof document==='undefined')return;
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
const set=(d,k,v)=>{const p=k.split('.');let o=d;for(const n of p.slice(0,-1))o=o[n]||(o[n]={});o[p.at(-1)]=v;};
async function run(sc){
  const api=await HUB.show('kstat');for(let j=0;j<80&&(!window.GMDATA?.kstat||typeof SM==='undefined');j++)await new Promise(r=>setTimeout(r,100));
  let d=sc.doc?JSON.parse(JSON.stringify(sc.doc)):null;
  if(!d){const parsed=api.parse(sc.q||'');if(parsed.err)return {ok:false,parseFail:true,msg:parsed.err};d={app:'kstat',map:parsed.map,panels:parsed.panels};}
  for(const [k,v] of Object.entries(sc.set||{}))set(d,k,v);
  const isIso=d.panels?.some(p=>p.mode==='iso');
  if(isIso){d=LG.normalizeDoc(GG.clean(d));}else{api.load(d);d=api.getDoc();}
  await document.fonts.ready;const r=SM.compose(d);if(!r)return {ok:false,err:'empty compose'};
  const texts=r.items.filter(i=>['text','sym'].includes(i.t)).map(i=>({...LG.bboxOf(d,LG.makeItem(i.t,i)),name:i.text}));
  texts.push(...(r.geom.isoTexts||[]));
  if(isIso){d.base={kind:'svg',svg:r.base.svg,x:0,y:0,w:r.base.w,h:r.base.h};d.items=r.items.map(i=>LG.makeItem(i.t,i));}
  const issues=lint(texts,r.geom);const svg=LG.svgString(d,{inline:true}).replace(/data-id="[^"]*"/g,'');
  root.__kstatLast={d,r,issues};return {ok:true,issues,svgHash:await hash(svg),W:r.w,H:r.h,geom:r.geom,warnings:r.warn,panels:d.panels.map(p=>({key:p.key,mode:p.mode})),map:d.map};
}
async function snapshot(){const d=root.__kstatLast?.d;if(!d)return null;const b=await LG.renderPng(d,200);return await new Promise(ok=>{const r=new FileReader();r.onload=()=>ok(r.result);r.readAsDataURL(b);});}
Object.assign(root.__KSTAT,{run,snapshot});
})(typeof window==='undefined'?globalThis:window);
