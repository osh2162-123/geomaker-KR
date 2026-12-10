import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import {fileURLToPath} from 'node:url';import path from 'node:path';import {fixtures,sets15} from './item-fixtures.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),c={window:{}};vm.createContext(c);
vm.runInContext(fs.readFileSync(path.join(root,'data/idata.js'),'utf8'),c);vm.runInContext(fs.readFileSync(path.join(root,'js/engines/iengine.js'),'utf8')+';globalThis.IT=IT;',c);c.IT.setData(c.window.GMDATA.idata);
const newIds=Object.keys(c.IT.NEW_RULES),counts=Object.fromEntries(newIds.map(id=>[id,0]));
const rows=[];for(const f of fixtures){const p=c.IT.parseText(c.IT.joinText(f.model)),hits=c.IT.checks(p,f.answer);const ids=hits.map(r=>r.id);for(const id of f.expect)assert.ok(ids.includes(id),f.id+': missing '+id);assert.ok(hits.every(r=>typeof r.src==='string'&&r.src.length>0),f.id+': source');
if(f.id.startsWith('clean')||f.id.startsWith('legacy-clean'))assert.equal(hits.filter(r=>r.lvl==='err').length,0,f.id);
if(f.id.startsWith('clean')){assert.equal(hits.filter(r=>newIds.includes(r.id)&&r.lvl==='warn').length,0,f.id+': new warning');assert.ok(hits.filter(r=>r.lvl==='info').length<=3,f.id+': more than 3 info');}
for(const id of f.expect)if(id in counts)counts[id]++;rows.push({id:f.id,expected:f.expect,hits:hits.map(({id,lvl,src})=>({id,lvl,src}))});}
for(const id of newIds)assert.ok(counts[id]>0,'no planted fixture: '+id);
const sets=sets15.map(f=>{const items=c.IT.parseSet(f.text);assert.ok(items.length>=2,f.id+': parse');const r=c.IT.checkSet(items,f.answers.split(/[\s,]+/));for(const id of f.expect)assert.ok(r.results.some(x=>x.id===id),f.id+': '+id);assert.equal(r.distribution.reduce((a,b)=>a+b,0),items.length);return {id:f.id,...r};});
for(const id of ['set-answer-bias','set-neg-ratio','set-combo-ratio','set-overlap','set-points'])assert.ok(sets.some(s=>s.results.some(r=>r.id===id)),id);
// 소수·괄호 배점, 사전 낱말 경계, 문항 머리, 시험지 판정 경계.
for(const pts of ['[3.2점]','〔3.1점〕']){const p=c.IT.parseText(c.IT.joinText({...fixtures[0].model,stem:'1. 옳은 것은? '+pts}));assert.ok(p.stem.includes(pts));assert.ok(!c.IT.checks(p,'').some(r=>r.id==='points'));}
const testSpacing=text=>c.IT.checks({...fixtures[0].model,data:text},'').filter(r=>r.id==='spacing');
assert.equal(testSpacing('인구밀도가 낮다.').length,1);assert.equal(testSpacing('총인구밀도 인구밀도계 노령화지수표').length,0);
assert.equal(c.IT.SPACING.length,44);for(const {wrong,right} of c.IT.SPACING){assert.equal(testSpacing(wrong).length,1,wrong);assert.equal(testSpacing(right).length,0,right);assert.equal(testSpacing('가'+wrong).length,0,'prefix '+wrong);assert.equal(testSpacing(wrong+'표').length,0,'suffix '+wrong);}
assert.equal(c.IT.MANUAL.length,19);for(const id of 'scope one answer need data print fair same words'.split(' '))assert.ok(c.IT.MANUAL.some(m=>m[0]===id&&m.length===4));
assert.ok(!c.IT.checks({...fixtures[0].model,stem:'1. 모두 고르면? [3점]'},'').some(r=>r.id==='clue'));
for(const term of ['거리가 먼','가깝지 않은','깊지 않은','관계가 적은'])assert.ok(c.IT.checks({...fixtures[0].model,stem:'1. '+term+' 것은? [3점]'},'').some(r=>r.id==='far'));
assert.equal(c.IT.parseSet('1. 단순 목록\n2. 목록\n3. 문항인가?').length,0);
const five=sets15[0],parts=c.IT.parseSet(five.text);assert.ok(!c.IT.checkSet(parts,[1,1,2,3,4]).results.some(r=>r.id==='set-answer-bias'));
assert.ok(!c.IT.checkSet(parts.slice(0,4),[1,1,1,1]).results.some(r=>r.id==='set-answer-bias'));
const fallback=c.IT.parseText('나누지 못하는 가상 문장');assert.equal(fallback.stem,'나누지 못하는 가상 문장');assert.equal(fallback.split,false);
const combo=c.IT.parseText(c.IT.joinText(fixtures[3].model));assert.ok(combo.stem.includes('<보기>에서 고른 것은?'));assert.ok(combo.bogi.startsWith('ㄱ.'));assert.equal(combo.split,true);
const p=c.IT.parseText('1. 옳은 것은? [3점]\n[자료]\nA~C 지역\n① A\n② B\n③ C\n④ A, B\n⑤ B, C');assert.equal(c.IT.checks(p,'').filter(r=>r.id==='symbol-missing').length,0);
const opts=c.IT.climateStmts([{l:'(가)',t:Array(12).fill(20),p:Array(12).fill(100),lat:10},{l:'(나)',t:Array(12).fill(0),p:Array(12).fill(10),lat:40}]);const truth=opts.find(x=>x.truth),falsehood=opts.find(x=>!x.truth);assert.ok(truth&&falsehood);const source={climate:[{l:'(가)',t:Array(12).fill(20),p:Array(12).fill(100),lat:10},{l:'(나)',t:Array(12).fill(0),p:Array(12).fill(10),lat:40}],labels:['(가)','(나)']};const v={...fixtures[0].model,options:[{n:1,text:truth.text},...[2,3,4,5].map(n=>({n,text:falsehood.text}))]};assert.ok(c.IT.checks(v,2,source).some(r=>r.id==='answer-value'));
console.log(JSON.stringify({samples:rows.length,planted:rows.reduce((n,r)=>n+r.expected.length,0),clean:rows.filter(r=>r.id.startsWith('clean')).length,cleanNeedsCheck:0,newRuleHits:counts,sets,rows},null,2));
