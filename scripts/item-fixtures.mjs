/* 모두 자체 작성한 가상 자료. 기출 원문 없음. */
const base={stem:'1. 이 자료에 대한 설명으로 옳은 것은? [3점]',data:'가상 지역의 산업을 조사하였다.',bogi:'',options:[{n:1,text:'제조업의 비중이 높다.'},{n:2,text:'농업 종사자의 비중이 낮다.'},{n:3,text:'서비스업 고용이 증가하였다.'},{n:4,text:'생산 시설이 해안에 분포한다.'},{n:5,text:'새로운 교통 시설이 건설되었다.'}],split:true};
const make=(id,patch,expect=[],answer='')=>({id,model:{...structuredClone(base),...patch},expect,answer});
export const fixtures=[
 make('clean-one',{}),
 make('clean-negative',{stem:'2. 이 자료에 대한 설명으로 옳지 않은 것은? [2점]'}),
 make('clean-symbols',{stem:'3. (가), (나)에 대한 설명으로 옳은 것은? [3점]',data:'(가) 제조업 지역\n(나) 농업 지역',options:[{n:1,text:'(가)는 제조업 비중이 높다.'},{n:2,text:'(나)는 농업 비중이 높다.'},{n:3,text:'(가)는 해안에 있다.'},{n:4,text:'(나)는 내륙에 있다.'},{n:5,text:'두 지역의 인구가 같다.'}]}),
 make('clean-combo',{stem:'4. 옳은 것만을 <보기>에서 고른 것은? [3점]',bogi:'ㄱ. 가상 지역은 내륙이다.\nㄴ. 제조업 비중이 높다.\nㄷ. 인구가 증가하였다.\nㄹ. 철도가 건설되었다.',options:['ㄱ, ㄴ','ㄱ, ㄷ','ㄴ, ㄷ','ㄴ, ㄹ','ㄷ, ㄹ'].map((text,i)=>({n:i+1,text}))}),
 make('broken-format',{stem:'5. 가장 옳지 않은 설명을 모두 고르면?',options:[{n:1,text:'내륙에 있다.'},{n:1,text:'해안에 있다.'},{n:3,text:'산업이 발달하였다.'}]},['option-number','all-pick','negative-best','points','stem-end']),
 make('symbol-overlap',{data:'ㄱ 지역의 인구와 ㄴ 지역의 인구를 비교하였다.',bogi:'ㄱ. 인구가 늘었다.\nㄴ. 인구가 줄었다.'},['symbol-overlap']),
 make('symbol-missing',{data:'(가) 지역의 기온',options:[{n:1,text:'(나)는 기온이 높다.'},...base.options.slice(1)]},['symbol-missing']),
 make('combo-count',{stem:'8. 옳은 것만을 <보기>에서 고른 것은? [3점]',bogi:'ㄱ. 내륙이다.\nㄴ. 해안이다.\nㄷ. 고원이다.\nㄹ. 분지이다.',options:['ㄱ','ㄱ, ㄴ','ㄱ, ㄷ','ㄱ, ㄴ, ㄹ','ㄱ, ㄴ, ㄷ, ㄹ'].map((text,i)=>({n:i+1,text}))},['combo-count','combo-bias','combo-types']),
 make('clues',{options:[{n:1,text:'항상 기온이 높다.'},{n:2,text:'고도가 낮지 않은 것은 아니다.'},{n:3,text:'○○은 을/를 생산한다.'},...base.options.slice(3)]},['clue','double-negative','blank']),
 make('notation',{stem:'10. 위 자료에 대한 설명으로 옳은 것은? [3점]',data:'(가)은 호주의 기온 2m와 오스트레일리아의 기온 2 m를 비교한 것이다.'},['above','josa','place','unit-space']),
 make('symbols-and-length',{data:'(가) 지역\nA 지점\n㉠ 경계\n㉮ 지형\n1. 구역\n(가) 분류\n(나) 유형\n(나) 분류',options:[{n:1,text:'(가)는 기온이 높다.'},{n:2,text:'(나)는 기온이 높다.'},{n:3,text:'해안이다.'},{n:4,text:'가상 지역은 큰 하천 주변의 넓은 평야를 따라 생활 공간을 형성하고 새로운 제조업 시설을 건설하였다.'},{n:5,text:'고원이다.'}]},['symbol-family','numeric-symbol','gana-groups','symbol-only','length']),
 make('answer-outside',{},['answer-range'],'6')
];
