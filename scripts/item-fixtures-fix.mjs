/* 검수15차 재현용 자체 작성 가상 자료. forbid는 금지 판정을 명시한다. */
export const OLD_WARN_IDS='stem-end negative far symbol-family numeric-symbol gana-groups combo-types combo-bias blank josa above clue double-negative symbol-only place unit-space'.split(' ');
export const NEW_IDS='stem-question neg-word pos-word pos-barun next-figure next-among pts-space subjective long-stem indirect-missing stem-echo repeat-phrase reason-match infer-end color-word year-missing quote-straight bullet range-dash subjective-data bogi-order bogi-count bogi-length combo-all combo-order combo-any-equal num-order concept-order concept-only ending-mix near-dup answer-long q-space spacing'.split(' ');
export const CLEAN_FORBID=[...NEW_IDS,...OLD_WARN_IDS];
const opts=a=>a.map((text,i)=>({n:i+1,text}));
const base={stem:'1. 표는 가상 지역의 산업 특징을 정리한 것이다. 이 지역에 대한 설명으로 옳은 것은? [3점]',data:'가상 지역의 2020년 산업을 조사하였다.',bogi:'',options:opts(['제조업의 비중이 높다.','농업 종사자의 비중이 낮다.','서비스업 고용이 증가하였다.','생산 시설이 해안에 분포한다.','새로운 교통 시설이 건설되었다.']),split:true};
const clean=(id,patch,answer='')=>({id:'clean-fix-'+id,model:{...structuredClone(base),...patch},expect:[],forbid:[...CLEAN_FORBID],answer});
const symbolData='(가) 북쪽 도시\n(나) 중부 도시\n(다) 남쪽 도시';
const condition='(단, (가)는 제주도이며 (나)는 무인도임.)';
export const fixFixtures=[
 clean('comparison',{stem:'1. 지도는 (가)~(다) 지역의 분포를 나타낸 것이다. 이 지역에 대한 설명으로 옳은 것은? [3점]',data:symbolData,options:opts(['(가)는 (나)보다 겨울이 춥다.','(나)는 (다)보다 여름이 길다.','(다)는 (가)보다 강수량이 많다.','(나)는 (가)보다 해발 고도가 낮다.','(가)는 (다)보다 밤이 길다.'])}),
 clean('three-symbol-answer',{stem:'1. 옳은 것만을 <보기>에서 있는 대로 고른 것은? [3점]',data:'',bogi:'ㄱ. 유역이 넓다.\nㄴ. 유량이 많다.\nㄷ. 하상이 낮다.',options:opts(['ㄱ','ㄷ','ㄱ, ㄴ','ㄴ, ㄷ','ㄱ, ㄴ, ㄷ'])},'5'),
 clean('minus-increasing',{stem:'1. 이 도시의 기온으로 옳은 것은? [3점]',data:'',options:opts(['-20℃','-5℃','0℃','5℃','10℃'])}),
 {id:'fix-minus-decreasing',model:{...structuredClone(base),stem:'1. 이 도시의 기온으로 옳은 것은? [3점]',data:'',options:opts(['10℃','5℃','0℃','-5℃','-20℃'])},expect:['num-order'],forbid:['concept-order','concept-only'],answer:''},
 clean('decimal-depth',{stem:'1. 표는 두께가 2.5 m인 퇴적층의 분포를 나타낸 것이다. 옳은 것은? [3점]'}),
 clean('guide-shows',{stem:'1. 지도는 해안 사구의 분포를 보여 준다. 이 지형의 특징으로 옳은 것은? [3점]'}),
 clean('guide-presents',{stem:'1. 표는 세 도시의 인구를 나타낸다. 이 지역에 대한 설명으로 옳은 것은? [3점]'}),
 clean('next-mushroom',{stem:'1. 다음 표고버섯 재배 지역에 대한 설명으로 옳은 것은? [3점]'}),
 clean('next-central',{stem:'1. 다음 중부 지방에 대한 설명으로 옳은 것은? [3점]'}),
 clean('green-fund',{data:'녹색기후기금 본부의 위치'}),
 clean('georgia-state',{data:'조지아주 애틀랜타와 그루지야의 트빌리시'}),
 clean('coordinate-date',{data:"북위 37°30' 동경 127°00' 관측일 2024-05-12일"}),
 {id:'fix-quantity-not-year',model:{...structuredClone(base),data:'갑 2000명, 을 3500명'},expect:['year-missing'],forbid:[],answer:''},
 clean('positive-premise',{stem:'1. 내륙이 아닌 지역에서 가장 발달한 지형으로 옳은 것은? [3점]',data:''}),
 clean('conditional-no-marker',{stem:'1. 지형에 대한 설명으로 옳은 것은? '+condition+' [3점]',data:''}),
 clean('conditional-marker',{stem:'1. 지도는 세 섬의 위치를 나타낸 것이다. 옳은 것은? '+condition+' [3점]',data:'(가) 제주도\n(나) 남쪽 섬'}),
 clean('negative-decimals',{stem:'1. 이 도시의 기온으로 옳은 것은? [3점]',data:'',options:opts(['-20.5℃','-5.2℃','0.0℃','5.1℃','10.5℃'])}),
];
const item=(n,model)=>[model.stem.replace(/^\d+\./,n+'.'),model.data?'[자료]\n'+model.data:'',model.bogi?'<보기>\n'+model.bogi:'',...model.options.map(o=>'①②③④⑤'[o.n-1]+' '+o.text)].filter(Boolean).join('\n');
const join=models=>models.map((m,i)=>item(i+1,m)).join('\n\n');
const other={...structuredClone(base),stem:'1. 그래프는 화산 분출 시기를 나타낸 것이다. 옳은 것은? [2점]',data:'분화 기록',options:opts(['용암이 굳는다.','분화구가 생긴다.','화산재가 쌓인다.','화산탄이 튄다.','마그마가 솟는다.'])};
const combo=fixFixtures[1].model;
export const fixSets=[
 {id:'fix-list-in-data',text:join([{...base,data:'1. 하천 조사\n2. 토양 조사'},other]),answers:'1 2',expect:[],forbid:[],values:{distribution:[1,1,0,0,0],points:5,missingPoints:0,negative:0,combos:0},optionCounts:[5,5],dataIncludes:'1. 하천 조사'},
 {id:'fix-conditions-points',text:join([fixFixtures.find(f=>f.id==='clean-fix-conditional-no-marker').model,fixFixtures.find(f=>f.id==='clean-fix-conditional-marker').model]),answers:'1 3',expect:[],forbid:[],values:{distribution:[1,0,1,0,0],points:6,missingPoints:0,negative:0,combos:0}},
 {id:'fix-positive-set',text:join([fixFixtures.find(f=>f.id==='clean-fix-positive-premise').model,other]),answers:'1 2',expect:[],forbid:['set-neg-ratio'],values:{distribution:[1,1,0,0,0],points:5,missingPoints:0,negative:0,combos:0}},
 {id:'fix-overlap-template',text:join([{...base,stem:'1. 모식도는 어느 지역의 하천 유역을 나타낸 것이다. 이 지역에 대한 설명으로 옳은 것은? [3점]',options:opts(['하천이 굽이친다.','퇴적물이 쌓인다.','강물이 흐른다.','유역 면적이 넓다.','강수량이 많다.'])},{...other,stem:'1. 모식도는 어느 국가의 철도 노선을 나타낸 것이다. 이 국가에 대한 설명으로 옳은 것은? [2점]',options:opts(['화물 운송이 활발하다.','승객이 증가하였다.','고속열차가 도입되었다.','역사가 신설되었다.','터널이 개통되었다.'])}]),answers:'1 2',expect:[],forbid:['set-overlap'],values:{distribution:[1,1,0,0,0],points:5,missingPoints:0,negative:0,combos:0}},
 {id:'fix-points-missing',text:join([{...base,stem:base.stem.replace(' [3점]','')},base]),answers:'1 2',expect:[],forbid:[],values:{distribution:[1,1,0,0,0],points:3,missingPoints:1,negative:0,combos:0},message:'표시된 배점 합계 3점 · 미표기 1문항'},
 {id:'fix-points-all-missing',text:join([{...base,stem:base.stem.replace(' [3점]','')},{...other,stem:other.stem.replace(' [2점]','')}]),answers:'1 2',expect:[],forbid:[],values:{distribution:[1,1,0,0,0],points:0,missingPoints:2,negative:0,combos:0},message:'배점 표시 없음 2문항'},
 {id:'fix-combo-count',text:join([combo,other]),answers:'5 2',expect:[],forbid:[],values:{distribution:[0,1,0,0,1],points:5,missingPoints:0,negative:0,combos:1}},
];
export const answerFixtures=[
 {input:'1,,3',count:3,values:['1','','3'],distribution:[1,0,1,0,0],invalid:[],mismatch:false},
 {input:'1 02 3',count:3,values:['1','','3'],distribution:[1,0,1,0,0],invalid:[2],mismatch:false},
 {input:'1,02,3',count:3,values:['1','','3'],distribution:[1,0,1,0,0],invalid:[2],mismatch:false},
 {input:'1 3',count:3,values:['','',''],distribution:[0,0,0,0,0],invalid:[],mismatch:true},
 {input:'1,3',count:3,values:['1','3',''],distribution:[1,0,1,0,0],invalid:[],mismatch:true},
 {input:'1, 2, 3',count:3,values:['1','2','3'],distribution:[1,1,1,0,0],invalid:[],mismatch:false},
 {input:'1,2.0,3',count:3,values:['1','','3'],distribution:[1,0,1,0,0],invalid:[2],mismatch:false},
 {input:'1,-2,3',count:3,values:['1','','3'],distribution:[1,0,1,0,0],invalid:[2],mismatch:false},
];
