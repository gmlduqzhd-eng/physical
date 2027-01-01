/**
 * 학생 활동지(A4 세로 한 장). 이름 칸은 두지 않고 번호만 쓴다. 글과 그림은 모두 이 앱에서 새로 만들었다.
 * 재는 기록이나 몸무게·체형을 묻지 않고, 해 본 것과 생각을 적게 한다.
 */
export type SheetBlock=
 |{kind:'lines';label:string;count:number}
 /** 그림 칸. court: 세 문이 있는 길, yard: 빈 운동장, wide: 넓은 빈칸, pair: 나란한 두 칸, four: 네 칸 만화. */
 |{kind:'draw';label:string;art:'court'|'yard'|'wide'|'pair'|'four';captions?:readonly string[]}
 |{kind:'pick';label:string;options:readonly string[]}
 |{kind:'table';label:string;head:readonly string[];rows:readonly string[];tall?:boolean};
export interface Worksheet {id:string;icon:string;title:string;grade:string;use:string;how:string;blocks:readonly SheetBlock[];/** 함께 쓰는 활동. */ with:readonly string[]}
export const WORKSHEET_NOTE='이름 대신 번호만 써요. 맞고 틀림을 매기는 종이가 아니에요.';
export const WORKSHEETS:readonly Worksheet[]=[
 {id:'ws-low-today',icon:'🐣',title:'오늘의 놀이',grade:'1~2학년',use:'놀이를 마친 뒤 그림으로 남겨요. 글은 선생님이 도와줘도 돼요.',how:'그림을 먼저 그리고, 마음에 맞는 말에 ○표 해요.',with:['low-ring-cat','low-ring-fruit','low-sense-weight'],blocks:[
  {kind:'draw',label:'오늘 가장 재미있었던 모습을 그려요',art:'wide'},
  {kind:'pick',label:'내 몸은 어땠나요?',options:['따뜻해졌어요','숨이 찼어요','시원했어요','편안했어요']},
  {kind:'lines',label:'친구와 지킨 약속 하나',count:1},
  {kind:'pick',label:'다음에는',options:['또 하고 싶어요','조금 바꿔 하고 싶어요','다른 놀이를 하고 싶어요']}]},
 {id:'ws-ball-path',icon:'⚽',title:'공이 간 길 그리기',grade:'3~6학년',use:'굴리기·던지기·차기를 한 뒤 공이 지나간 길을 그려 봐요.',how:'세 번 해 보고, 공이 간 길을 줄로 그려요. 첫 번째는 점선, 마지막은 굵은 줄로 그려요.',with:['course-again-roll','pass-gate-rescue','exp-phone-32','course-long-target'],blocks:[
  {kind:'draw',label:'아래가 내가 선 자리예요',art:'court'},
  {kind:'pick',label:'공이 많이 간 쪽',options:['왼쪽','가운데','오른쪽','짧았어요','너무 멀리 갔어요']},
  {kind:'lines',label:'다음에는 무엇 하나를 바꿔 볼까요?',count:2}]},
 {id:'ws-two-paths',icon:'🗺️',title:'처음 길과 바꾼 길',grade:'3~6학년',use:'작전을 바꾸기 앞과 뒤를 나란히 그려 견줘요.',how:'○는 우리 모둠, △는 상대, 화살표는 움직인 길이에요.',with:['course-long-endzone','sig-secret-law','think-open-way','course-ns-tchouk'],blocks:[
  {kind:'draw',label:'우리 모둠이 움직인 길을 그려요',art:'pair',captions:['처음 길','바꾼 길']},
  {kind:'lines',label:'무엇을 보고 길을 바꿨나요?',count:2},
  {kind:'lines',label:'바꾼 뒤에 달라진 점',count:2}]},
 {id:'ws-one-change',icon:'🔁',title:'한 가지만 바꿔 다시',grade:'3~6학년',use:'거리나 힘 가운데 하나만 바꿔 보고 달라진 점을 적어요.',how:'바꾸는 것은 한 번에 하나만! 나머지는 그대로 둬요.',with:['course-again-roll','course-again-throw','course-again-balance','course-again-jump'],blocks:[
  {kind:'pick',label:'바꿀 것 하나에 ○표',options:['거리','힘','빠르기','발 자리','보는 곳']},
  {kind:'table',label:'해 본 것을 적어요',head:['','이렇게 했어요','이런 일이 일어났어요'],rows:['처음','바꿔서','한 번 더'],tall:true},
  {kind:'lines',label:'나는 이럴 때 더 잘 됐어요',count:2}]},
 {id:'ws-week-plan',icon:'📅',title:'일주일 움직임 계획 고치기',grade:'4~6학년',use:'가상의 학생 ‘물방울’의 계획을 읽고, 할 수 있는 계획으로 고쳐요.',how:'물방울의 계획: “날마다 한 시간씩 줄넘기!” 그런데 사흘째에 비가 왔고, 나흘째에는 피곤했어요.',with:['think-plan-b','course-again-break'],blocks:[
  {kind:'table',label:'물방울에게 알맞게 고쳐 줘요',head:['요일','할 움직임','못 하게 되면'],rows:['월','화','수','목','금','토·일']},
  {kind:'pick',label:'쉬는 날을 넣었나요?',options:['네, 넣었어요','아니요, 다시 볼래요']},
  {kind:'lines',label:'계획대로 못 한 날, 물방울에게 해 주고 싶은 말',count:2}]},
 {id:'ws-watch',icon:'👀',title:'친구 작품 보고 말하기',grade:'3~6학년',use:'다른 모둠의 표현을 보고 기억나는 장면을 적어요. 점수는 매기지 않아요.',how:'잘했다, 못했다 대신 ‘무엇을 보았는지’를 적어요.',with:['course-again-watch','art_gallery_critic','sig-stage-show'],blocks:[
  {kind:'draw',label:'가장 기억나는 장면을 그려요',art:'wide'},
  {kind:'lines',label:'내가 본 동작은',count:1},{kind:'lines',label:'그 동작이 이렇게 느껴졌어요. 왜냐하면',count:2},
  {kind:'lines',label:'우리 작품에도 넣어 보고 싶은 것',count:1}]},
 {id:'ws-dance',icon:'💃',title:'우리 모둠 춤 짜기',grade:'5~6학년',use:'여덟 박자씩 네 칸으로 나누어 모둠 춤을 정해요.',how:'막대 사람으로 그려도 좋아요. 칸 아래에는 앞으로·옆으로·돌기 같은 말을 적어요.',with:['course-dance-gym','course-dance-hiphop','course-dance-line','course-dance-mask'],blocks:[
  {kind:'lines',label:'우리 모둠이 나타낼 것',count:1},
  {kind:'draw',label:'여덟 박자씩 네 칸',art:'four',captions:['1~8','9~16','17~24','25~32']},
  {kind:'pick',label:'바꿔 볼 것',options:['높이','빠르기','자리','차례로','다 함께']},
  {kind:'lines',label:'마지막 자세',count:1}]},
 {id:'ws-rule',icon:'🛠️',title:'우리가 바꾼 규칙',grade:'3~6학년',use:'놀이를 해 본 뒤, 모두가 즐겁게 할 수 있도록 규칙을 고쳐요.',how:'한 번에 하나만 고치고, 다시 해 본 다음 그대로 둘지 정해요.',with:['course-ns-kickbase','course-ns-jokgu','course-folk-gonu'],blocks:[
  {kind:'lines',label:'놀이 이름과 처음 규칙',count:2},{kind:'lines',label:'어려웠거나 아쉬웠던 점',count:2},{kind:'lines',label:'이렇게 바꿨어요',count:2},
  {kind:'pick',label:'바꾼 뒤에는',options:['모두 더 자주 했어요','더 안전했어요','더 어려워졌어요','그대로가 나았어요']},
  {kind:'lines',label:'다음 모둠에게 알려 줄 말',count:1}]},
 {id:'ws-danger',icon:'🔍',title:'위험 찾고 바꾸기',grade:'3~6학년',use:'우리 학교 운동장이나 체육관을 걸으며 살펴봐요.',how:'○는 미리 바꿀 수 있는 것, △는 선생님께 바로 알릴 것이에요. 직접 고치려고 만지지 않아요.',with:['think-yard','think-gym'],blocks:[
  {kind:'draw',label:'우리 운동장이나 체육관을 위에서 본 모습으로 그리고 표시해요',art:'yard'},
  {kind:'table',label:'찾은 것',head:['','무엇이 위험한가요','어떻게 할까요'],rows:['1','2','3']}]},
 {id:'ws-sport-sort',icon:'🗂️',title:'스포츠 세 갈래 나누기',grade:'3~6학년',use:'내가 아는 스포츠를 무엇을 다투는지에 따라 나눠 봐요.',how:'한 스포츠가 두 갈래에 걸칠 수도 있어요. 까닭을 말할 수 있으면 돼요.',with:['think-sport-type','think-eco-type'],blocks:[
  {kind:'table',label:'스포츠 이름을 적어요',head:['갈래','내가 아는 스포츠','그렇게 나눈 까닭'],rows:['기술형\n내 몸의 기술과 기록','전략형\n상대와 작전','생태형\n자연이나 환경 속에서'],tall:true},
  {kind:'lines',label:'어디에 넣을지 고민한 스포츠',count:1},{kind:'lines',label:'올해 해 보고 싶은 스포츠와 까닭',count:2}]},
 {id:'ws-safe-word',icon:'🤝',title:'함께하자고 말하기',grade:'3~6학년',use:'놀이에 부르는 말과, 거절을 존중하는 말을 써 봐요.',how:'가상의 학생 이야기로 생각해요. 실제 친구 이름은 쓰지 않아요.',with:['think-invite'],blocks:[
  {kind:'lines',label:'혼자 앉아 있는 ‘구름이’에게 부담 없이 권하는 말',count:2},
  {kind:'lines',label:'구름이가 “오늘은 안 할래.”라고 했을 때 할 말',count:2},
  {kind:'lines',label:'내가 하고 싶지 않을 때 친구에게 할 말',count:2},
  {kind:'pick',label:'구름이가 할 수 있는 다른 참여',options:['점수 불러 주기','시간 재기','구경하기','쉬기','다음에 하기']}]},
 {id:'ws-term-look',icon:'🌱',title:'학기 돌아보기',grade:'3~6학년',use:'학기 말에 처음과 지금을 견줘요. 친구와 견주지 않아요.',how:'기록보다 ‘해 보게 된 것’을 떠올려요.',with:[],blocks:[
  {kind:'table',label:'이번 학기에 한 것',head:['','가장 기억나는 활동','까닭'],rows:['운동','스포츠','표현'],tall:true},
  {kind:'lines',label:'처음에는 어려웠는데 이제 할 수 있는 것',count:2},{kind:'lines',label:'친구에게 고마웠던 일',count:1},
  {kind:'lines',label:'다음 학기에 해 보고 싶은 것',count:2}]},
];
export const worksheet=(id:string|null|undefined):Worksheet|undefined=>WORKSHEETS.find(w=>w.id===id);
/** 이 활동과 함께 쓰는 활동지. */
export const worksheetsFor=(activity:string):Worksheet[]=>WORKSHEETS.filter(w=>w.with.includes(activity));
