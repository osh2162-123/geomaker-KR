import {fixFixtures,CLEAN_FORBID} from './item-fixtures-fix.mjs';
/* 모두 자체 작성한 가상 자료. 기출 원문 없음. */
const base={stem:'1. 이 자료에 대한 설명으로 옳은 것은? [3점]',data:'가상 지역의 산업을 조사하였다.',bogi:'',options:[{n:1,text:'제조업의 비중이 높다.'},{n:2,text:'농업 종사자의 비중이 낮다.'},{n:3,text:'서비스업 고용이 증가하였다.'},{n:4,text:'생산 시설이 해안에 분포한다.'},{n:5,text:'새로운 교통 시설이 건설되었다.'}],split:true};
const make=(id,patch,expect=[],answer='')=>({id,model:{...structuredClone(base),...patch},expect,answer});
const fixtures12=[
 make('legacy-one',{}),
 make('legacy-negative',{stem:'2. 이 자료에 대한 설명으로 옳지 않은 것은? [2점]'}),
 make('legacy-symbols',{stem:'3. (가), (나)에 대한 설명으로 옳은 것은? [3점]',data:'(가) 제조업 지역\n(나) 농업 지역',options:[{n:1,text:'(가)는 제조업 비중이 높다.'},{n:2,text:'(나)는 농업 비중이 높다.'},{n:3,text:'(가)는 해안에 있다.'},{n:4,text:'(나)는 내륙에 있다.'},{n:5,text:'두 지역의 인구가 같다.'}]}),
 make('legacy-combo',{stem:'4. 옳은 것만을 <보기>에서 고른 것은? [3점]',bogi:'ㄱ. 가상 지역은 내륙이다.\nㄴ. 제조업 비중이 높다.\nㄷ. 인구가 증가하였다.\nㄹ. 철도가 건설되었다.',options:['ㄱ, ㄴ','ㄱ, ㄷ','ㄴ, ㄷ','ㄴ, ㄹ','ㄷ, ㄹ'].map((text,i)=>({n:i+1,text}))}),
 make('broken-format',{stem:'5. 가장 옳지 않은 설명을 모두 고르면?',options:[{n:1,text:'내륙에 있다.'},{n:1,text:'해안에 있다.'},{n:3,text:'산업이 발달하였다.'}]},['option-number','all-pick','negative-best','points','stem-end']),
 make('symbol-overlap',{data:'ㄱ 지역의 인구와 ㄴ 지역의 인구를 비교하였다.',bogi:'ㄱ. 인구가 늘었다.\nㄴ. 인구가 줄었다.'},['symbol-overlap']),
 make('symbol-missing',{data:'(가) 지역의 기온',options:[{n:1,text:'(나)는 기온이 높다.'},...base.options.slice(1)]},['symbol-missing']),
 make('combo-count',{stem:'8. 옳은 것만을 <보기>에서 고른 것은? [3점]',bogi:'ㄱ. 내륙이다.\nㄴ. 해안이다.\nㄷ. 고원이다.\nㄹ. 분지이다.',options:['ㄱ','ㄱ, ㄴ','ㄱ, ㄷ','ㄱ, ㄴ, ㄹ','ㄱ, ㄴ, ㄷ, ㄹ'].map((text,i)=>({n:i+1,text}))},['combo-count','combo-bias','combo-types']),
 make('clues',{options:[{n:1,text:'항상 기온이 높다.'},{n:2,text:'고도가 낮지 않은 것은 아니다.'},{n:3,text:'○○은 을/를 생산한다.'},...base.options.slice(3)]},['clue','double-negative','blank']),
 make('notation',{stem:'10. 위 자료에 대한 설명으로 옳은 것은? [3점]',data:'(가)은 호주의 기온 2m와 오스트레일리아의 기온 2 m를 비교한 것이다.'},['above','josa','place','unit-space']),
 make('symbols-and-length',{data:'(가) 지역\nA 지점\n㉠ 경계\n㉮ 지형\n1. 구역\n(가) 분류\n(나) 유형\n(나) 분류',options:[{n:1,text:'(가)는 기온이 높다.'},{n:2,text:'(나)는 기온이 높다.'},{n:3,text:'해안이다.'},{n:4,text:'가상 지역은 큰 하천 주변의 넓은 평야를 따라 생활 공간을 형성하고 새로운 제조업 시설을 건설하였다.'},{n:5,text:'고원이다.'}]},['symbol-family','numeric-symbol','gana-groups','symbol-only','length']),
 make('answer-outside',{},['answer-range'],'6')
];

/* 15차 점검기 표본. 모두 자체 작성한 가상 문항. 기출 원문 없음.
   expect = 그 표본에서 걸려야 할 id 전부. 새 규칙만 심었고, 기존 규칙과 겹쳐 같이 걸리는 id는 expect에 함께 적었다.
   판정 줄(표본 id → 노리는 규칙):
   points            → points(배점 없음, info)
   points-decimal-ok → points 안 걸림([3.2점] 소수 배점은 정상)
   far               → far("관계가 적은")
   far-not-close     → far("가깝지 않은") + 기존 negative
   clue              → clue("오직")
   place             → place(에스파냐/스페인)
   numeric-symbol    → numeric-symbol(자료의 (1), (2))
   stem-question     → stem-question(+기존 stem-end)
   neg-word          → neg-word("틀린")
   pos-word          → pos-word("적합한")
   pos-barun         → pos-barun("바르게")
   next-figure       → next-figure("다음 그래프는")
   next-among        → next-among("다음 중")
   pts-space         → pts-space("?[3점]")
   subjective        → subjective("관련이 깊은 것")
   long-stem         → long-stem(문장 3개)
   indirect-missing  → indirect-missing(안내 문장 없음)
   stem-echo         → stem-echo(정답 2번에만 "종사자")
   repeat-phrase     → repeat-phrase(선지 머리말 "이 지역은 ")
   reason-match      → reason-match(이유 ↔ "위해")
   infer-end         → infer-end("추론" ↔ 선지 끝 "것이다" 아님)
   color-word        → color-word("파란색")
   year-missing      → year-missing(41%, 연도 없음)
   quote-straight    → quote-straight(곧은 따옴표)
   bullet            → bullet("- " 줄머리)
   range-dash        → range-dash("2010-2020년")
   subjective-data   → subjective-data("아름다운")
   bogi-order        → bogi-order(ㄱ ㄷ ㄴ ㄹ)
   bogi-count        → bogi-count(항목 5개)
   bogi-length       → bogi-length(뒤 항목이 5자 넘게 짧음)
   combo-all         → combo-all(ㄱ이 다섯 선지 모두에 있음)
   combo-order       → combo-order(ㄴ, ㄷ이 ㄱ, ㄷ보다 앞)
   combo-any-equal   → combo-any-equal("있는 대로" + 개수 모두 2)
   num-order         → num-order(12 35 28 41 50)
   concept-order     → concept-order(길이순도 가나다순도 아님)
   concept-only      → concept-only(자료·<보기> 없는 개념형)
   ending-mix        → ending-mix("다."로 끝나는 선지 3개)
   near-dup          → near-dup(①②가 낱말 하나만 다름)
   answer-long       → answer-long(정답 5번이 유독 김)
   q-space           → q-space("것은 ?")
   spacing           → spacing("온실 가스")
   clean-*(12개)     → 새 규칙 어느 것도 안 걸림. 정답 번호 든 표본은 stem-echo·answer-long 비걸림 확인용.
   set-answer-bias   → set-answer-bias(정답 3 3 3 1 2)
   set-neg-ratio     → set-neg-ratio(부정 발문 2/5)
   set-overlap       → set-overlap(1번과 3번 소재 겹침)
   기존 규칙이 함께 걸리는 표본: combo-all(combo-count·combo-bias·combo-standard). 정답 번호가 든 표본은 기존 info `answer-position`이 항상 같이 나오므로 expect에서 뺐다.
   points-decimal-ok는 지금 엔진에서는 points가 걸리지만(옛 정규식), 새 규칙에서는 걸리지 않아야 한다.
   (시험지 표본의 expect에는 set-combo-ratio·set-points 같은 표시용 info는 적지 않았다.)
*/
const S0='그래프는 가상 지역의 산업별 종사자 비중을 나타낸 것이다.';
const st=q=>`1. ${S0} ${q}`;
const Q='이 지역에 대한 설명으로 옳은 것은? [3점]';
const DATA='가상 지역의 2020년 산업별 종사자 비중을 조사하였다.';
const opts=a=>a.map((text,i)=>({n:i+1,text}));
const base15={stem:st(Q),data:DATA,bogi:'',options:opts(['제조업의 비중이 높다.','농업 종사자의 비중이 낮다.','서비스업 고용이 증가하였다.','생산 시설이 해안에 분포한다.','새로운 교통 시설이 건설되었다.']),split:true};
const make15=(id,patch,expect=[],answer='')=>({id,model:{...structuredClone(base15),...patch},expect,answer});
const SQ=st('이 지역에 대한 설명으로 옳은 것만을 <보기>에서 고른 것은? [3점]');
const B4='ㄱ. 내륙에 위치한다.\nㄴ. 제조업 비중이 높다.\nㄷ. 인구가 증가하였다.\nㄹ. 새로운 철도가 건설되었다.';
const STD=['ㄱ, ㄴ','ㄱ, ㄷ','ㄴ, ㄷ','ㄴ, ㄹ','ㄷ, ㄹ'];
const fixtures15=[
 /* ── §3 고칠 점 ── */
 make15('points',{stem:`1. ${S0} 이 지역에 대한 설명으로 옳은 것은?`},['points']),
 make15('points-decimal-ok',{stem:st('이 지역에 대한 설명으로 옳은 것은? [3.2점]')},[]),
 make15('far',{stem:st('이 지역과 관계가 적은 것은? [3점]')},['far']),
 make15('far-not-close',{stem:st('이 지역과 가깝지 않은 것은? [3점]')},['far','negative']),
 make15('clue',{options:opts(['제조업의 비중이 높다.','농업 종사자의 비중이 낮다.','서비스업 고용이 증가하였다.','생산 시설이 해안에 분포한다.','오직 새로운 교통 시설만 건설되었다.'])},['clue']),
 make15('place',{data:DATA+' 에스파냐 지역과 스페인 지역도 비교하였다.'},['place']),
 make15('numeric-symbol',{data:'(1) 제조업 지역\n(2) 농업 지역'},['numeric-symbol']),
 /* ── §4-1 발문 ── */
 make15('stem-question',{stem:st('이 지역의 특징은 무엇인가? [3점]')},['stem-question','stem-end']),
 make15('neg-word',{stem:st('이 지역에 대한 설명으로 틀린 것은? [3점]')},['neg-word']),
 make15('pos-word',{stem:st('이 지역에 대한 설명으로 적합한 것은? [3점]')},['pos-word']),
 make15('pos-barun',{stem:st('이 지역을 바르게 설명한 것은? [3점]')},['pos-barun']),
 make15('next-figure',{stem:`1. 다음 ${S0} ${Q}`},['next-figure']),
 make15('next-among',{stem:'1. 다음 중 이 지역에 대한 설명으로 옳은 것은? [3점]'},['next-among']),
 make15('pts-space',{stem:st('이 지역에 대한 설명으로 옳은 것은?[3점]')},['pts-space']),
 make15('subjective',{stem:st('이 지역과 관련이 깊은 것은? [3점]')},['subjective']),
 make15('long-stem',{stem:`1. ${S0} 이 지역은 가상의 해안 도시이다. ${Q}`},['long-stem']),
 make15('indirect-missing',{stem:'1. 이 지역에 대한 설명으로 옳은 것은? [3점]'},['indirect-missing']),
 make15('stem-echo',{},['stem-echo'],'2'),
 make15('repeat-phrase',{options:opts(['이 지역은 제조업 비중이 높다.','이 지역은 농업 비중이 낮다.','이 지역은 서비스업 고용이 증가하였다.','이 지역은 해안에 시설이 분포한다.','이 지역은 새로운 교통 시설이 건설되었다.'])},['repeat-phrase']),
 make15('reason-match',{stem:st('이 지역에서 제조업이 발달한 이유로 옳은 것은? [3점]'),options:opts(['값싼 노동력을 확보하기 위해','수출 항만을 이용하기 위해','운송비를 줄이기 위해','시장과 가까워지기 위해','원료를 쉽게 들여오기 위해'])},['reason-match']),
 make15('infer-end',{stem:st('이 지역의 변화를 추론한 내용으로 옳은 것은? [3점]')},['infer-end']),
 /* ── §4-2 자료 ── */
 make15('color-word',{data:'가상 지역의 2020년 산업별 종사자 비중을 조사하여 파란색으로 나타내었다.'},['color-word']),
 make15('year-missing',{data:'가상 지역의 산업별 종사자 비중은 제조업이 41%이다.'},['year-missing']),
 make15('quote-straight',{data:DATA+' 이 지역은 "공업 도시"로 불린다.'},['quote-straight']),
 make15('bullet',{data:'- '+DATA},['bullet']),
 make15('range-dash',{data:'가상 지역의 2010-2020년 산업별 종사자 비중을 조사하였다.'},['range-dash']),
 make15('subjective-data',{data:DATA+' 이 지역은 아름다운 해안 도시이다.'},['subjective-data']),
 /* ── §4-3 <보기> ── */
 make15('bogi-order',{stem:SQ,bogi:'ㄱ. 내륙에 위치한다.\nㄷ. 제조업 비중이 높다.\nㄴ. 인구가 증가하였다.\nㄹ. 새로운 철도가 건설되었다.',options:opts(STD)},['bogi-order']),
 make15('bogi-count',{stem:SQ,bogi:'ㄱ. 내륙이다.\nㄴ. 해안이다.\nㄷ. 인구가 늘었다.\nㄹ. 철도가 건설되었다.\nㅁ. 제조업 비중이 높다.',options:opts(['ㄱ, ㄴ','ㄱ, ㄷ','ㄴ, ㄷ','ㄴ, ㄹ','ㄷ, ㅁ'])},['bogi-count']),
 make15('bogi-length',{stem:SQ,bogi:'ㄱ. 내륙에 위치하며 제조업 비중이 높다.\nㄴ. 인구가 증가하였다.\nㄷ. 철도가 건설되었다.\nㄹ. 해안에 있다.',options:opts(STD)},['bogi-length']),
 make15('combo-all',{stem:SQ,bogi:B4,options:opts(['ㄱ, ㄴ','ㄱ, ㄷ','ㄱ, ㄹ','ㄱ, ㄴ, ㄷ','ㄱ, ㄴ, ㄹ'])},['combo-all','combo-count','combo-bias','combo-standard']),
 make15('combo-order',{stem:SQ,bogi:B4,options:opts(['ㄱ, ㄴ','ㄴ, ㄷ','ㄱ, ㄷ','ㄴ, ㄹ','ㄷ, ㄹ'])},['combo-order']),
 make15('combo-any-equal',{stem:st('이 지역에 대한 설명으로 옳은 것을 <보기>에서 있는 대로 고른 것은? [3점]'),bogi:B4,options:opts(STD)},['combo-any-equal']),
 /* ── §4-4 선지 ── */
 make15('num-order',{stem:st('이 지역의 제조업 종사자 비중으로 옳은 것은? [3점]'),options:opts(['12%','35%','28%','41%','50%'])},['num-order']),
 make15('concept-order',{stem:st('이 지역이 속한 지형 단위로 옳은 것은? [3점]'),options:opts(['충적 평야','산지','하천 삼각주','분지','고원'])},['concept-order']),
 make15('concept-only',{stem:'1. 하천 하구에서 볼 수 있는 지형으로 옳은 것은? [3점]',data:'',options:opts(['분지','고원','평야','삼각주','해안 평야'])},['concept-only']),
 make15('ending-mix',{options:opts(['제조업의 비중이 높다.','농업 종사자의 비중이 낮다.','서비스업 고용이 증가하였다.','해안 생산 시설 분포','교통 시설 확충'])},['ending-mix']),
 make15('near-dup',{options:opts(['제조업의 비중이 높다.','제조업의 비중이 낮다.','서비스업 고용이 증가하였다.','생산 시설이 해안에 분포한다.','새로운 교통 시설이 건설되었다.'])},['near-dup']),
 make15('answer-long',{options:opts(['제조업의 비중이 높다.','농업 종사자의 비중이 낮다.','서비스업 고용이 증가하였다.','생산 시설이 해안에 분포한다.','새로운 교통 시설이 건설되어 인구가 늘었다.'])},['answer-long'],'5'),
 /* ── §4-5 윤문 ── */
 make15('q-space',{stem:st('이 지역에 대한 설명으로 옳은 것은 ? [3점]')},['q-space']),
 make15('spacing',{data:'가상 지역의 2020년 산업별 종사자 비중과 온실 가스 배출을 조사하였다.'},['spacing']),
 /* ── 깨끗한 표본 12개: 새 규칙이 하나도 걸리지 않아야 함 ── */
 make15('clean-one',{}),
 make15('scenario-negative',{stem:`2. ${S0} 이 지역에 대한 설명으로 옳지 않은 것은? [3점]`}),
 make15('scenario-symbols',{stem:'3. 그림은 (가), (나) 지역의 산업 특징을 나타낸 것이다. (가), (나)에 대한 설명으로 옳은 것은? [3점]',data:'(가) 제조업 지역\n(나) 농업 지역',options:opts(['(가)는 제조업 비중이 높다.','(나)는 농업 비중이 높다.','(가)는 해안에 있다.','(나)는 내륙에 위치한다.','두 지역의 인구가 같다.'])}),
 make15('clean-combo',{stem:SQ,bogi:B4,options:opts(STD)},[],'3'),
 make15('clean-compare',{stem:'1. 그래프는 (가)~(다) 국가의 1인당 국내 총생산과 도시 인구 비율을 나타낸 것이다. (가)~(다) 국가에 대한 설명으로 옳은 것은? [3점]',data:'2020년 (가)~(다) 국가의 자료이다.',options:opts(['(가)는 (나)보다 도시 인구 비율이 높다.','(나)는 (다)보다 1인당 국내 총생산이 많다.','(다)는 (가)보다 도시 인구 비율이 낮다.','(가)와 (다)는 1인당 국내 총생산이 같다.','(나)는 세 국가 중 도시 인구 비율이 가장 높다.'])},[],'1'),
 make15('clean-combo-gana',{stem:'5. 그림은 (가), (나) 지역의 특징을 나타낸 것이다. (가), (나)에 대한 설명으로 옳은 것만을 <보기>에서 고른 것은? [3점]',data:'(가) 제조업 중심 지역\n(나) 농업 중심 지역',bogi:'ㄱ. (가)는 해안에 있다.\nㄴ. (나)는 농업 비중이 높다.\nㄷ. (가)는 (나)보다 인구가 많다.\nㄹ. (나)는 (가)보다 1인당 소득이 적다.',options:opts(STD)},[],'4'),
 make15('clean-numeric',{stem:st('이 지역의 제조업 종사자 비중으로 옳은 것은? [3점]'),options:opts(['12%','28%','35%','41%','50%'])},[],'3'),
 make15('clean-concept',{stem:'1. 그림은 가상 지역의 지형을 나타낸 것이다. 이 지역에서 볼 수 있는 지형으로 옳은 것은? [3점]',data:'가상 지역의 등고선과 하천 흐름을 표시하였다.',options:opts(['고원','분지','평야','삼각주','해안 평야'])},[],'4'),
 make15('clean-table',{stem:'2. 표는 세 지역의 2020년 총인구와 노년층 비율을 나타낸 것이다. (가)~(다) 지역에 대한 설명으로 옳은 것은? [3점]',data:'구분 (가) (나) (다)\n총인구(만 명) 120 45 8',options:opts(['(가)는 (나)보다 총인구가 많다.','(나)는 (다)보다 노년층 비율이 낮다.','(다)는 (가)보다 총인구가 적다.','(가)와 (나)는 노년층 비율이 같다.','(다)는 세 지역 중 노년층 비율이 가장 높다.'])},[],'5'),
 make15('clean-cause',{stem:st('이 지역에서 제조업이 발달한 배경으로 옳은 것은? [3점]'),options:opts(['해안에 항만이 위치한다.','노동력이 풍부하다.','원료 수입이 쉽다.','시장과의 거리가 가깝다.','정부가 단지를 조성하였다.'])},[],'2'),
 make15('clean-climate',{stem:'1. 그래프는 가상 도시 (가), (나)의 월평균 기온을 나타낸 것이다. (가), (나) 도시에 대한 설명으로 옳은 것은? [3점]',data:'(가) 2020년 연평균 기온이 낮은 도시\n(나) 2020년 연평균 기온이 높은 도시',options:opts(['(가)는 (나)보다 겨울철 기온이 낮다.','(나)는 (가)보다 기온의 연교차가 크다.','(가)는 여름철 강수량이 많다.','(나)는 가을철 태풍이 잦다.','두 도시는 같은 위도에 있다.'])},[],'4'),
 make15('clean-answer-last',{stem:`4. ${S0} 이 지역에 대한 설명으로 옳은 것은? [3점]`,options:opts(['제조업의 비중이 높다.','농업 종사자의 비중이 낮다.','서비스업 고용이 증가하였다.','생산 시설이 해안에 분포한다.','새로운 교통 시설이 건설되었다.'])},[],'5')
];
/* ── 시험지 표본 ── */
const it=(n,stem,data,o)=>`${n}. ${stem}\n${data?data+'\n':''}${o.map((t,i)=>'①②③④⑤'[i]+' '+t).join('\n')}`;
const I_CLIMATE=(n,neg)=>it(n,`그래프는 가상 도시의 월별 기온과 강수량을 나타낸 것이다. 이 도시에 대한 설명으로 ${neg?'옳지 않은':'옳은'} 것은? [3점]`,'2020년 월별 관측값이다.',['여름철 강수량이 많다.','겨울철 기온이 온화하다.','기온의 연교차가 작다.','봄철 가뭄이 잦다.','가을철 태풍이 드물다.']);
const I_POP=(n,neg)=>it(n,`그림은 어느 국가의 연령대별 인구 구성을 나타낸 것이다. 이 국가에 대한 설명으로 ${neg?'옳지 않은':'옳은'} 것은? [2점]`,'2020년 인구 통계이다.',['노년층 비율이 높다.','유소년층 비중이 줄었다.','청장년층 인구가 많다.','출생률이 상승하였다.','인구 이동이 활발하다.']);
const I_ENERGY=(n,neg)=>it(n,`표는 세 에너지 자원의 발전 비율을 나타낸 것이다. 이 자원에 대한 설명으로 ${neg?'옳지 않은':'옳은'} 것은? [3점]`,'2020년 발전소 현황이다.',['석탄은 매장지가 넓다.','천연가스는 수송관이 필요하다.','수력은 낙차가 필요하다.','풍력은 바람이 강한 곳에 설치한다.','태양광은 일조량이 많은 곳에 설치한다.']);
const I_LAND=(n,neg)=>it(n,`지도는 하천 중류의 지형을 나타낸 것이다. 이 지형에 대한 설명으로 ${neg?'옳지 않은':'옳은'} 것은? [3점]`,'',['곡류하며 흐른다.','범람원이 발달한다.','자연 제방이 나타난다.','선상지가 넓다.','유로 변경이 잦다.']);
const I_AGRI=(n,neg)=>it(n,`그래프는 곡물 생산량을 나타낸 것이다. 이 작물에 대한 설명으로 ${neg?'옳지 않은':'옳은'} 것은? [3점]`,'2020년 수확량 자료이다.',['벼는 고온 다습한 기후에서 잘 자란다.','밀은 건조한 곳에서 재배된다.','옥수수는 사료로도 쓰인다.','보리는 겨울에 파종한다.','감자는 냉량한 기후에 알맞다.']);
const J=a=>a.join('\n\n');
export const sets15=[
 {id:'set-answer-bias',text:J([I_CLIMATE(1),I_POP(2),I_ENERGY(3),I_LAND(4),I_AGRI(5)]),answers:'3 3 3 1 2',expect:['set-answer-bias']},
 {id:'set-neg-ratio',text:J([I_CLIMATE(1),I_POP(2,true),I_ENERGY(3),I_LAND(4,true),I_AGRI(5)]),answers:'1 3 5 2 4',expect:['set-neg-ratio']},
 {id:'set-overlap',text:J([
  it(1,'그림은 하천 하구에 형성된 삼각주를 나타낸 것이다. 이 지형에 대한 설명으로 옳은 것은? [3점]','',['퇴적물이 쌓여 형성된다.','경사가 매우 급하다.','구릉이 연속된다.','화산 활동으로 만들어진다.','바닷물에 의해 침식된다.']),
  I_CLIMATE(2),
  it(3,'지도는 하천이 바다로 나가는 하구에서 퇴적물이 쌓인 삼각주를 나타낸 것이다. 이 삼각주에 대한 설명으로 옳은 것은? [3점]','',['해안 평야가 넓게 나타난다.','토양이 대체로 비옥하다.','하천 유량이 적다.','해발 고도가 높다.','주민은 어업에 종사한다.']),
  I_ENERGY(4)]),answers:'2 4 1 3',expect:['set-overlap']}
];

export const fixtures=[...fixtures12,...fixtures15,...fixFixtures].map(f=>f.id.startsWith('clean')?{...f,forbid:[...CLEAN_FORBID]}:f);
