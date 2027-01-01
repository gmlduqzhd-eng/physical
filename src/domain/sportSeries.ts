/**
 * 종목 연속 차시: 같은 종목의 기능을 여러 차시에 걸쳐 쉬운 것부터 이어 연습한다.
 * 차시마다 종목 교실 한 차시(준비운동 → 미션 → 준비·안전 → 경기 → 시상 → 돌아보기)를 그 차시의 규칙 수준으로 연다.
 * 규칙과 관찰 문장은 이 앱이 직접 쓴 것이다.
 */
export type SeriesLevel='easy'|'basic'|'hard';
export interface SeriesLesson {
 no:number;title:string;
 /** 종목 교실에서 고를 규칙 수준. */ level:SeriesLevel;
 /** 이번 차시에 할 것 3줄(종목 교실 화면 위 띠에도 보인다). */ rules:readonly [string,string,string];
 /** 선생님이 이번 차시에 지켜볼 동작 한 가지. */ watch:string;
 /** 다시 할지 고르는 기준(어려워하는 반은 이 차시를 한 번 더). */ repeatIf:string;
}
export interface SportSeries {id:string;sport:string;name:string;icon:string;summary:string;lessons:readonly SeriesLesson[]}

export const SPORT_SERIES:readonly SportSeries[]=[
 {id:'badminton-3',sport:'badminton',name:'배드민턴 3차시',icon:'🏸',summary:'셔틀 다루기 → 서브와 짝 랠리 → 간단한 2대2 경기',lessons:[
  {no:1,title:'셔틀과 친해지기',level:'easy',
   rules:['풍선이나 셔틀을 라켓(또는 책)으로 혼자 위로 톡톡 쳐 올려요.','열 번이 되면 짝과 마주 보고 부드럽게 주고받아요.','떨어뜨려도 괜찮아요. 주운 자리에서 다시 시작해요.'],
   watch:'라켓 면이 하늘을 보게 하고, 팔 전체가 아니라 손목으로 가볍게 치는가',
   repeatIf:'혼자 쳐 올리기가 다섯 번을 넘기 어려우면 1차시를 한 번 더 해요.'},
  {no:2,title:'서브와 짝 랠리',level:'basic',
   rules:['서브는 허리 아래에서 위로, 짝이 받기 쉬운 곳으로 보내요.','짝과 주고받은 횟수를 함께 세요. 우리 짝 최고 기록을 넘겨 봐요.','세게 치기보다 오래 이어 가기가 목표예요.'],
   watch:'셔틀이 오기 전에 발을 먼저 옮겨 셔틀 아래로 들어가는가',
   repeatIf:'짝 랠리가 다섯 번 이어지지 않는 짝이 많으면 2차시를 한 번 더 해요.'},
  {no:3,title:'간단한 규칙의 2대2',level:'basic',
   rules:['두 명이 한 팀. 바닥에 줄이나 테이프를 놓아 네트로 써요.','떨어뜨리면 상대 팀 1점, 점수가 날 때마다 서브를 번갈아 해요.','7점을 먼저 내면 끝. 끝나면 상대 팀과 인사하고 짝을 바꿔요.'],
   watch:'짝과 "내가!" 하고 말로 신호를 주고받아 겹치지 않게 움직이는가',
   repeatIf:'경기보다 랠리가 어려우면 7점 대신 "다섯 번 주고받으면 1점"으로 바꿔요.'},
 ]},
 {id:'volleyball-3',sport:'volleyball',name:'보자기 배구 3차시',icon:'🏐',summary:'함께 띄우기 → 네트 넘겨 주고받기 → 받자마자 넘기는 경기',lessons:[
  {no:1,title:'보자기로 함께 띄우기',level:'easy',
   rules:['네 명이 보자기 네 모서리를 잡고 가운데에 공을 올려요.','"하나, 둘, 셋!"에 맞춰 함께 당겨 공을 위로 띄웠다가 다시 받아요.','제자리에서 다섯 번 이어 띄우면 성공. 떨어지면 공을 올리고 다시 세요.'],
   watch:'네 명이 같은 박자에 보자기를 당기고, 공이 떨어질 곳으로 함께 움직이는가',
   repeatIf:'다섯 번 이어 띄우는 조가 절반이 안 되면 1차시를 한 번 더 해요.'},
  {no:2,title:'네트 넘겨 주고받기',level:'basic',
   rules:['고무줄 네트를 사이에 두고 두 조가 마주 서요.','보자기로 공을 띄워 네트 너머로 보내고, 상대 조는 보자기로 받아요.','받은 뒤 한 번 띄워 자리를 잡고 다시 넘겨요. 주고받은 횟수를 함께 세요.'],
   watch:'공을 보내기 전에 조원끼리 넘길 방향을 말로 정하는가',
   repeatIf:'주고받기가 세 번을 넘기 어려우면 네트를 낮추고 2차시를 한 번 더 해요.'},
  {no:3,title:'받자마자 넘기는 경기',level:'hard',
   rules:['상대가 넘긴 공을 보자기로 받아 바로 넘겨요(중간에 띄우지 않기).','상대 진영 바닥에 공이 떨어지면 1점. 점수가 나면 서브 조를 바꿔요.','5점을 먼저 내면 끝. 끝나면 다른 조와 경기해요.'],
   watch:'공이 넘어오는 동안 조 전체가 발을 옮겨 공 아래로 들어가는가',
   repeatIf:'바로 넘기기가 어려우면 "한 번 띄운 뒤 넘기기"로 돌아가 경기해요.'},
 ]},
 {id:'teeball-3',sport:'baseball',name:'티볼 3차시',icon:'⚾',summary:'치고 달리기 → 기본 티볼 → 수비 협력 경기',lessons:[
  {no:1,title:'치고 달리기',level:'easy',
   rules:['받침대 위(또는 손으로 살짝 던져 준) 스펀지공을 쳐서 앞으로 보내요.','친 다음 방망이를 바닥에 내려놓고 베이스 두 개를 돌아 홈으로 와요.','모두 한 번씩 치면 공격과 수비를 바꿔요.'],
   watch:'친 뒤에 방망이를 던지지 않고 바닥에 내려놓은 다음 달리는가',
   repeatIf:'방망이를 던지는 학생이 있으면 안전 약속을 다시 보고 1차시를 한 번 더 해요.'},
  {no:2,title:'기본 티볼',level:'basic',
   rules:['베이스 네 개. 세 번 안에 공을 앞으로 보내지 못하면 아웃이에요.','수비는 공을 잡아 세 명에게 차례로 패스한 뒤 "스톱!"을 외쳐요.','"스톱!" 전에 지나간 베이스 하나마다 1점, 홈까지 오면 4점이에요.'],
   watch:'수비가 공 가까운 사람부터 짧게 패스를 이어 가는가',
   repeatIf:'수비 패스가 자꾸 끊기면 패스할 사람을 두 명으로 줄여 2차시를 한 번 더 해요.'},
  {no:3,title:'수비 협력 경기',level:'hard',
   rules:['수비 패스를 다섯 명으로 늘려 모두가 공을 한 번씩 만져요.','뜬공을 땅에 닿기 전에 잡으면 바로 아웃이에요.','세 명이 치면 공격과 수비를 바꾸고, 두 이닝 뒤 점수를 더해요.'],
   watch:'수비가 공이 갈 곳을 미리 보고 서로 다른 자리로 흩어져 서는가',
   repeatIf:'다섯 명 패스가 너무 길면 네 명으로 줄여요. 모두가 공을 만지는 규칙은 지켜요.'},
 ]},
 {id:'soccer-3',sport:'soccer',name:'축구 3차시',icon:'⚽',summary:'공 멈추고 밀어 차기 → 짝 패스 → 작은 골대 3대3',lessons:[
  {no:1,title:'멈추고 밀어 차기',level:'easy',
   rules:['짝과 세 걸음 떨어져 서서 공을 굴려 주고, 발바닥으로 살짝 눌러 멈춰요.','멈춘 공 옆에 디딤발을 놓고 발 안쪽으로 밀어 차요.','잘되면 페트병 세 개를 세워 두고 쓰러뜨려요.'],
   watch:'디딤발을 공 옆에 놓고, 발끝이 아니라 발 안쪽으로 미는가',
   repeatIf:'굴러온 공을 멈추지 못하는 짝이 많으면 공의 바람을 조금 빼고 1차시를 한 번 더 해요.'},
  {no:2,title:'움직이며 짝 패스',level:'basic',
   rules:['둘이 나란히 걸으며 공을 주고받아 반환 표식까지 갔다 와요.','짝이 가는 쪽 앞으로 차 줘요. 세게보다 받기 좋게 차요.','다녀온 뒤 선에서 페트병을 쓰러뜨려 1개에 1점을 더해요.'],
   watch:'차기 전에 고개를 들어 짝이 있는 곳을 보는가',
   repeatIf:'공이 짝의 뒤로 자꾸 빠지면 걷기를 멈추고 선 자리에서 주고받은 뒤 다시 해요.'},
  {no:3,title:'작은 골대 3대3',level:'basic',
   rules:['세 명이 한 팀. 두 걸음 너비의 문을 골대로 쓰고 골키퍼는 두지 않아요.','공은 무릎 아래로만 굴려 차고, 몸으로 밀거나 태클하지 않아요.','세 명이 모두 한 번씩 공을 만진 뒤에 넣은 골만 1점. 3분마다 상대를 바꿔요.'],
   watch:'공을 가진 친구에게 몰려가지 않고 비어 있는 곳으로 움직이는가',
   repeatIf:'모두 공만 따라다니면 한 명은 반드시 우리 골대 쪽에 있는 규칙을 더해 한 번 더 해요.'},
 ]},
 {id:'basketball-3',sport:'basketball',name:'농구 3차시',icon:'🏀',summary:'튀기기와 멈추기 → 주고받고 던지기 → 튀기지 않는 3대3',lessons:[
  {no:1,title:'튀기기와 멈추기',level:'easy',
   rules:['제자리에서 손가락으로 공을 밀어 허리 높이로 튀겨요.','걸으며 튀기다가 신호가 나면 두 손으로 공을 잡고 두 발로 멈춰요.','멈춘 자리에서 휴지통이나 바구니에 가볍게 던져 봐요.'],
   watch:'손바닥으로 때리지 않고 손가락으로 공을 밀어 내리는가',
   repeatIf:'걸으며 세 번 이어 튀기기 어려운 학생이 많으면 제자리 튀기기로 한 번 더 해요.'},
  {no:2,title:'주고받고 던지기',level:'basic',
   rules:['짝과 가슴 앞에서 두 손으로 밀어 주고받아요. 바닥에 한 번 튀겨 주기도 해요.','골대까지 세 번 주고받으며 간 뒤 선에서 던져요.','그냥 들어가면 1점, 벽을 맞고 들어가면 2점이에요.'],
   watch:'던질 때 무릎을 굽혔다 펴며 손끝이 골대를 보는가',
   repeatIf:'골이 거의 나지 않으면 바구니를 넓은 것으로 바꾸고 선을 한 걸음 앞으로 옮겨요.'},
  {no:3,title:'튀기지 않는 3대3',level:'basic',
   rules:['세 명이 한 팀. 공을 잡으면 걷지 않고 친구에게 던져 줘요.','수비는 한 걸음 떨어져 두 팔만 벌려요. 공을 빼앗으려고 몸에 닿지 않아요.','세 번 주고받은 뒤 던질 수 있어요. 들어가면 1점, 3분마다 상대를 바꿔요.'],
   watch:'공이 없을 때 친구가 던져 주기 좋은 곳으로 움직이는가',
   repeatIf:'세 번 주고받기 전에 자꾸 끊기면 수비를 두 명으로 줄여 한 번 더 해요.'},
 ]},
 {id:'gymnastics-3',sport:'gymnastics',name:'체조 3차시',icon:'🎀',summary:'균형과 구르기 준비 → 동작 잇기 → 리본으로 발표',lessons:[
  {no:1,title:'버티고 말기',level:'easy',
   rules:['한 발 서기, 비행기 자세, 쪼그려 앉기에서 셋을 세며 버텨요.','매트에 앉아 무릎을 안고 등을 둥글게 말아 앞뒤로 흔들어요.','마음에 드는 자세 하나를 골라 짝에게 보여 줘요.'],
   watch:'버틸 때 한곳을 바라보고, 흔들 때 턱을 가슴 쪽으로 당기는가',
   repeatIf:'셋을 세는 동안 흔들리는 학생이 많으면 벽을 한 손으로 짚고 한 번 더 해요.'},
  {no:2,title:'세 동작 잇기',level:'basic',
   rules:['버티기, 돌기, 말기에서 하나씩 골라 세 동작을 정해요.','동작과 동작 사이에 멈추지 않고 걷거나 낮은 자세로 이어요.','시작과 끝은 두 팔을 들고 셋을 세며 멈춰요.'],
   watch:'한 동작을 끝내고 다음 동작으로 흔들림 없이 넘어가는가',
   repeatIf:'이어지지 않고 자꾸 끊기면 두 동작으로 줄여 한 번 더 해요.'},
  {no:3,title:'리본으로 발표하기',level:'basic',
   rules:['나무젓가락에 휴지를 붙인 리본으로 큰 원과 8자를 그려요.','2차시의 세 동작에 리본을 더해 모둠 작품을 만들어요.','모둠마다 발표하고, 보는 모둠은 이어진 곳이 좋았던 한 군데를 말해요.'],
   watch:'리본이 땅에 닿지 않게 팔 전체를 크게 쓰는가',
   repeatIf:'작품이 정해지지 않은 모둠이 많으면 시작과 끝 자세만 정해 주고 한 번 더 해요.'},
 ]},
 {id:'longjump-3',sport:'longjump',name:'멀리뛰기 3차시',icon:'🦘',summary:'두 발 착지 → 팔 흔들어 뛰기 → 세 걸음 도움닫기',lessons:[
  {no:1,title:'살며시 내려앉기',level:'easy',
   rules:['제자리에서 살짝 뛰어 두 발로 소리 없이 내려앉아요.','바닥의 줄 하나를 두 발로 뛰어넘어요. 잘되면 줄 사이를 넓혀요.','내려앉은 자세로 둘을 세며 멈춰요.'],
   watch:'내려앉을 때 무릎과 발목을 굽혀 부드럽게 받는가',
   repeatIf:'쿵 소리가 크거나 앞으로 넘어지는 학생이 많으면 줄 사이를 좁혀 한 번 더 해요.'},
  {no:2,title:'팔 흔들어 멀리',level:'basic',
   rules:['무릎을 굽히며 팔을 뒤로, 뛰며 앞으로 크게 흔들어요.','세 번 뛰어 가장 좋은 내 기록을 발뒤꿈치 자리에서 재요.','모둠이 이어 뛰어 모두의 거리를 더해요.'],
   watch:'팔이 앞으로 나가는 때와 발로 미는 때가 맞는가',
   repeatIf:'팔과 다리가 따로 움직이면 “하나, 둘, 셋!”을 말하며 팔만 연습한 뒤 다시 해요.'},
  {no:3,title:'세 걸음 도움닫기',level:'basic',
   rules:['매트나 모래밭에서만 해요. 세 걸음을 걷다가 한 발로 굴러 뛰어요.','구르는 발을 정하고, 두 발로 내려앉아요.','2차시의 내 기록과 견주어 무엇이 달라졌는지 말해요.'],
   watch:'마지막 걸음에서 멈칫하지 않고 한 발로 굴러 오르는가',
   repeatIf:'구르는 발이 자꾸 바뀌면 뛰지 않고 세 걸음을 걸어 발을 놓는 연습만 한 번 더 해요.'},
 ]},
];
export const SERIES_BY_ID=new Map(SPORT_SERIES.map(s=>[s.id,s]));

/** 반마다 마친 차시 번호(이 기기에만). */
export type SeriesProgress=Record<string,number[]>;
export function parseSeriesProgress(raw:unknown):SeriesProgress{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return {};
 const out:SeriesProgress={};
 for(const [id,v] of Object.entries(raw as Record<string,unknown>)){
  const series=SERIES_BY_ID.get(id);
  if(!series||!Array.isArray(v))continue;
  const nos=[...new Set(v.filter((n):n is number=>typeof n==='number'&&series.lessons.some(l=>l.no===n)))].sort((a,b)=>a-b);
  if(nos.length)out[id]=nos;
 }
 return out;
}
export function markLesson(p:SeriesProgress,seriesId:string,no:number,done:boolean):SeriesProgress{
 const series=SERIES_BY_ID.get(seriesId);
 if(!series?.lessons.some(l=>l.no===no))return p;
 const set=new Set(p[seriesId]??[]);if(done)set.add(no);else set.delete(no);
 const next={...p};if(set.size)next[seriesId]=[...set].sort((a,b)=>a-b);else delete next[seriesId];
 return next;
}
/** 다음에 할 차시: 아직 안 한 첫 차시(모두 했으면 null). */
export function nextLesson(p:SeriesProgress,series:SportSeries):SeriesLesson|null{
 return series.lessons.find(l=>!(p[series.id]??[]).includes(l.no))??null;
}
/** 종목 교실로 여는 주소(규칙 수준과 차시 띠가 함께 열린다). */
export const seriesLessonPath=(series:SportSeries,no:number)=>`/sports/${series.sport}?${new URLSearchParams({series:series.id,lesson:String(no)}).toString()}`;
/** 주소에서 차시를 읽는다. 종목이 다르거나 없는 차시면 null. */
export function seriesFromQuery(sport:string,seriesId:string|null,lesson:string|null):{series:SportSeries;lesson:SeriesLesson}|null{
 const series=seriesId?SERIES_BY_ID.get(seriesId):undefined;
 const l=series?.lessons.find(x=>String(x.no)===lesson);
 return series&&l&&series.sport===sport?{series,lesson:l}:null;
}

/** 시작한 연속 차시의 진행(학기 정리에 쓴다): 종목 이름과 마친 차시 수. 하나도 안 한 종목은 뺀다. */
export function seriesStatus(p:SeriesProgress):{id:string;name:string;icon:string;done:number;total:number}[]{
 return SPORT_SERIES.filter(s=>(p[s.id]??[]).length>0).map(s=>({id:s.id,name:s.name,icon:s.icon,done:(p[s.id]??[]).length,total:s.lessons.length}));
}
export const seriesStatusText=(p:SeriesProgress)=>seriesStatus(p).map(s=>`${s.name} ${s.done}/${s.total}차시`).join(' · ');
