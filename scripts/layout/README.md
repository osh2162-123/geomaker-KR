# scripts/layout — 그래프 겹침 검사(묶음 E)

## 한국 통계 지도 K6와 합성 등치선 시험

`node scripts/layout/kstat.mjs`는 `scenarios/60-kstat.json`을 실행한다. `--snap ../kstat-layout-base.json`, `--cmp ../kstat-layout-base.json`, `--out`, `--png all|fail|none`을 지원한다. 결과와 그림은 기본 `../layout-out-kstat/`에 저장된다. T(글자), L(범례), S(기호, 비례 원 제외), X(지시선), O(쪽 밖), B(축척·섬 상자 경계), G(간격 경고)를 0.05mm 기준으로 판정한다. `selftest.mjs`에는 기존 그래프 9건과 지도 양성·음성 8건이 있다.

엔진 `SM.compose(doc).geom`은 쪽 mm 좌표의 패널·범례·축척·섬 상자·기호·지점·지시선을 제공한다. 범례 안에 정상적으로 들어간 범례 글자와 비례 원끼리의 겹침은 허용한다. 글자 상자는 LG 측정값을 사용한다. 회전 등치선 글자는 보수적인 상자로 검사하며, 해안선 자체와의 글자 충돌은 화면 검사도 병행한다.

규칙 I는 `geom.iso.lines`의 실제 그린 선분과 `geom.iso.labels`의 글자 상자 충돌이다. `owners`는 선분마다 원래 등치선 번호를 제공하며 label.line과 대응한다. inline의 끊긴 구간은 선분에 포함하지 않고, end의 자기 선 끝 0.6mm 이내만 예외로 둔다. selftest는 그래프9·지도8·I 규칙4건이다. iso의 기본 바탕은 시도 경계 없이 그리며 `panel.isoBounds:true`로 기존 경계를 보일 수 있다.

시도 경계는 KM.render의 정식 옵션 `map.sidoLines`로 제어한다. 정확히 false일 때만 숨기며 값이 없으면 기존대로 그린다. iso는 기본 false를 전달하고 isoBounds:true이면 이 옵션을 전달하지 않는다. KM SVG의 stroke 패턴을 바꾸거나 제거하는 정규식은 사용하지 않는다.

비례 원 겹침 안내는 원마다 등면적 극좌표 200표본으로 다른 원이 덮는 면적 비율을 추정해 40%를 넘을 때 표시한다. 위치가 보이는 지도 밖이면 가장 큰 땅 조각의 중심을 사용하며 이동 목록을 geom.movedCircles에 남긴다. geom.barHeights는 실제 최장 막대 높이, symbols의 막대 h는 배치 상자 높이이므로 두 값을 구별해서 검토한다.

막대 기본 전체 눈금 높이는7mm이며 너비·간격도 같은 비율로 키운다. 겹친 묶음만0.6배까지 줄이므로 눈금 높이는 최소4.2mm다. 이 기본값 변경의 기준판은 저장소 밖 kstat-layout-base3.json이다. 원곡선 누락 검사는 iso.audit.sources의 점별 land/disposition과 실제 SVG 선분을 대조한다. seaGaps·inlineGaps·discarded에 사유와 위치를 기록하며, 3% 미만 짧은 조각도 본토라면 유지한다. 길이가0인 접촉점은 degenerate로 따로 센다.

등치선은 UI에 연결하지 않은 엔진 방식 `iso`다. `panel.pts=[{lat,lon,v}]`, `step`, `date`, `label:'end'|'inline'`, `lambda`를 받는다. `fixtures/iso-*.json`은 식으로 만든 시험 지점이며 실제 관측 자료가 아니다. 중심을 뺀 UTM-K km 좌표에서 얇은 판 스플라인(TPS)을 풀고 남한 0.05도 격자를 마칭 스퀘어로 연결한다. lambda는 0 이상의 수이며, 기본값은 지점 수 × 0.01km²이다. 동일 좌표의 중복 지점은 평균값으로 합친다. 선은 남한 육지에서 잘라 SVG clipPath로 한 번 더 제한한다. 글자는 지도 너비 10% 이상인 조각에 붙이고, 같은 값에 최대 2개·전체 20개 이하로 제한한다. 날짜는 평년의 1월 1일부터 센 일수로 보간한다. 실제 관측 자료 연결은 D3 결정 후 별도 작업이다.

배포 파일이 아니다(도장 대상 아님). Node 내장 모듈과 이 PC의 크롬만 쓴다.

## 실행
```
node scripts/layout/selftest.mjs                   # 판정기 양성·음성 9건
node scripts/layout/run.mjs                         # scenarios/*.json 전부
node scripts/layout/run.mjs scripts/layout/scenarios/10-energy.json --only energy
node scripts/layout/run.mjs --snap ../layout-base.json   # 기준판 해시 저장
node scripts/layout/run.mjs --cmp  ../layout-base.json   # 기준판과 비교(회귀 검사)
```
- 결과: 저장소 밖 `../layout-out/` — `index.html`(걸린 사례 그림 모음), `results.json`(전체), `png/`
- 그림에서 빨강 상자 = 앞 항목(A), 파랑 상자 = 뒤 항목(B)
- 종료 코드: 0 정상(검출이 있어도 0), 1 회귀(`--cmp`에서 걸리지 않았던 그림이 바뀜), 2 실행 오류
- `--out <폴더>`로 실행별 결과를 분리하고, `--png all`로 비검출 사례 그림도 남길 수 있다. 결과의 `nRows`·`nCols`는 실제 생성 문서에서 읽은 값이다.
- 기준판은 수정 전 엔진과 같은 판정기·글꼴에서 먼저 만든다. E0만 들어간 `1161d62`가 엔진 비교 기준이며, 범례 표식에는 현재 `tagGrp`의 `grpId` 식별자도 적용한다(그림에는 영향 없음). 현재 작업 폴더는 수정 엔진으로 바뀌었으므로 여기서 `--snap`한 것을 수정 전 기준판으로 취급하지 않는다. 자료·시나리오·엔진·판정기 해시와 실행 환경을 결과 보고에 함께 남긴다.

## 판정 규칙
| 규칙 | 뜻 |
|---|---|
| T | 글자–글자 겹침 |
| L | 범례 영역이 데이터(막대·점·선·면)나 다른 글자와 겹침 |
| M | 글자가 데이터 점이나 선(1.5 mm보다 긴 직선, 점선 격자 제외) 위에 걸침 |
| E | 글자가 채운 막대·면의 경계에 걸침(완전히 안쪽·바깥쪽은 정상) |
| O | 글자가 틀·패널·표 칸(채움 없는 테두리 상자)의 선을 가로지름(완전히 안쪽·바깥쪽은 정상) |
| G | 같은 줄 글자 사이가 0.3 mm 미만(경고). `100(%)`처럼 단위를 붙이는 것은 제외 |

회전된 글자의 선 교차(M)는 선을 글자의 회전 전 좌표로 바꾸어 판정한다. 수평 외접 상자만 선과 닿는 경우는 검출하지 않는다. 점과의 교차 및 다른 규칙의 회전 상자 한계는 별도다.
범례 영역(L)은 `grpId`별로 나눠 판정한다. 다른 패널의 범례 사이를 덮는 큰 상자를 하나로 만들지 않는다. 같은 문장이 같은 문서를 다시 만들어도 화면의 성공 상태가 확인되면 해석 실패로 보지 않는다.

최종 그래프 검증(2026-11-24): 5앱·37종류·1,249사례. 실제 교차372→0, 기존 비검출877사례 SVG 바이트 동일. G는 실제 교차와 구분한 간격 경고다. 이 조합과 현재 PC 글꼴에서 확인한 결과이며 모든 가능한 입력·다른 글꼴·지도까지 보장하는 결과는 아니다.

## 시나리오 파일 형식 (`scenarios/*.json`, 배열)
```json
[
 {"id":"ene-g-001","app":"energy","q":"미국, 중국, 인도의 석탄 소비량 묶은 막대 (2024)"},
 {"id":"ene-g-002","app":"energy","q":"미국, 중국, 인도의 석탄 소비량 묶은 막대 (2024)",
  "kind":"group","set":{"group.legend":"right","group.values":true}},
 {"id":"ene-g-003","app":"energy","q":"브라질, 미국, 중국의 1차 에너지 소비 구조",
  "vary":{"kind":["stack","donut","tree"],"stack.legend":["bottom","right","none"]}}
]
```
- `id`(필수, 파일 전체에서 겹치지 않게): `앱 세 글자-주제-번호`. `vary`를 쓰면 자동으로 `[...]` 꼬리가 붙는다.
- `app`(필수): `climate` `energy` `religion` `population` `agriculture`
- `q`: 그 탭의 '문장으로 만들기'에 넣을 문장. 해석에 실패하면 결과에 `parseFail`로 남는다(그것도 쓸모 있는 정보).
- `kind`: 그래프 종류를 바꿈. 앱마다 값이 다름(아래 표).
- `set`: 문서의 설정을 `경로: 값`으로 바꿈. 예: `"stack.inLbl":"both"`, `"meta.title":"아주 긴 제목 …"`
- `patch`: 문서에 깊게 합칠 객체(자료를 직접 넣을 때). 보통은 `q`로 충분하다.
- `vary`: `{경로:[값…]}`의 모든 조합을 만든다. 경로에 `kind`를 쓰면 종류를 바꾼다. **조합 수는 시나리오 하나당 24개 이하**로.
- 같은 `q`는 한 번만 해석하고 결과 문서를 복사해 쓴다. 문장 해석의 무작위(‘섞어서’)는 씨앗을 고정해 늘 같은 결과가 나온다.

## 앱별 종류(kind)와 자주 바꿀 설정
설정 이름은 엔진의 `freshDoc`(js/engines/*.js)에 있다. 모르면 `kind`와 `q`만 써도 된다.

| app | kind | 자주 바꿀 설정(예) |
|---|---|---|
| energy | stack donut tree group small tb | `stack.dir` h/v, `stack.inLbl` none/name/value/both, `stack.legend` bottom/right/none, `group.legend` in/right/bottom/none, `group.values` true/false, `donut.inLbl`, `donut.legend` |
| religion | rank stack donut tri bars group tb | `tri.*`, `bars.*`, 그 밖은 energy와 같은 구조 |
| population | sc line dumb group tb tree stack pyr tri cube | `sc.*`, `line.*`, `dumb.legend`, `pyr.*` |
| agriculture | stack donut tree group small sc tb list | energy와 같은 구조 + `sc.*` |
| climate | climo line cat sc rd tb | 문장 해석이 다른 탭과 다르다(지점 이름 중심) |

## 시나리오를 만들 때 넣을 변형(E1)
- 행(나라·지역) 수: 2, 3, 5, 8, 10
- 긴 이름: 콩고 민주 공화국, 앵글로아메리카, 중·남부 아메리카, 아시아·태평양, 사우디아라비아
- 값: 음수, 0에 가까운 아주 작은 값, 한 항목만 아주 큰 값, 비슷한 값끼리 몰림
- 범례 위치 전부, 막대 안 글자 모드 전부, 가로/세로 방향
- 긴 제목·주석, 기호((가)~(라), A~D, ㉠~㉣)

## 알려진 한계
- O는 테두리를 **가로지르는** 경우만 잡는다. 글자가 의도한 패널에서 완전히 벗어났지만 테두리와 교차하지 않는 경우는 대개 다른 글자·막대와 겹쳐 T/L/M/E로 잡히므로 별도 규칙을 두지 않았다. 그림 전체 밖으로 나가는 일은 없다(그림 크기가 모든 글자 상자를 감싸도록 계산됨).
- 글자 크기는 이 PC에 설치된 글꼴로 잰다. HY신명조가 없으면 대체 글꼴로 재므로 실제 시험지 글꼴과 조금 다를 수 있다.
- 보기 좋음(지시선이 지나치게 길다, 이름표가 멀리 떨어졌다 등)은 판정하지 않는다. 걸린 사례를 고친 뒤에는 그림을 눈으로 확인한다.

11차: 축척의 실제 글자 상자와 선을 육지 외곽·섬·삽도에 대조한 접점은 `geom.scale[].landHits`에 담고 L 규칙으로 판정한다. 축척 전체 외접상자의 빈 부분은 육지 겹침으로 세지 않는다. 흐름 굵기 저장 경계 사례는 `scenarios/67-kstat-fit.json`에 있다.
