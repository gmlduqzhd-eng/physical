/**
 * 팝스(학생건강체력평가) 측정 수업을 돕는 연습용 신호와 측정 순서.
 * 신호가 나는 때는 모두 누른 시각에서 바로 계산한다(앞 신호에 더해 가지 않아 늦어짐이 쌓이지 않는다).
 * 학생이 낸 기록은 받지도 적지도 않는다. 등급 기준도 해마다 달라 싣지 않는다.
 */

/* ── 신호표 ── */
/** 단계마다 뛰는 횟수. 1단계는 시속 8.0km, 2단계는 9.0km이고 그 뒤로 0.5km씩 빨라진다. */
const LEVEL_LAPS=[7,8,8,9,9,10,10,11,11,11,12,12,13] as const;
export const shuttleSpeed=(level:number)=>level<=1?8:8+level*.5;
/** 한 번 뛰는 시간(ms): 20m를 그 빠르기로 가는 시간(72초 ÷ 시속). */
export const shuttleLapMs=(level:number)=>72_000/shuttleSpeed(level);
export interface ShuttleLevel {level:number;speed:number;laps:number;/** 이 단계 마지막 회. */ last:number;/** 이 단계가 시작하는 때(ms). */ from:number}
export const SHUTTLE_LEVELS:readonly ShuttleLevel[]=LEVEL_LAPS.reduce<ShuttleLevel[]>((all,laps,i)=>{
 const prev=all[i-1],level=i+1;
 return [...all,{level,speed:shuttleSpeed(level),laps,last:(prev?.last??0)+laps,from:prev?prev.from+prev.laps*shuttleLapMs(prev.level):0}];
},[]);
/** n번을 마친 뒤 이어서 뛰는 단계(n=0이면 1단계). */
export const levelAfter=(done:number)=>SHUTTLE_LEVELS.find(l=>done<l.last)??SHUTTLE_LEVELS[SHUTTLE_LEVELS.length-1];
/** 출발한 뒤 n번째 신호가 나는 때(ms). */
export const shuttleAt=(done:number)=>{const l=levelAfter(Math.max(0,done-1));return l.from+(done-(l.last-l.laps))*shuttleLapMs(l.level);};
/** 어디까지 할지 고르기: 처음이거나 낮은 학년은 짧게. */
export const SHUTTLE_TOPS=[3,5,8,13] as const;
export const aboutMinutes=(ms:number)=>Math.max(1,Math.round(ms/60_000));
export type ShuttleDistance=15|20;
export const SHUTTLE_DISTANCES:readonly ShuttleDistance[]=[15,20];

/** 윗몸말아올리기: 3초 신호 한 번에 한 번. */
export const CURL_MS=3000;
export const CURL_COUNTS=[10,20,40,80] as const;
/** 스텝검사(초등 5~6학년): 1분에 24번씩 3분. */
export const STEP_PER_MINUTE=24,STEP_MINUTES=3,STEP_HEIGHT_CM=20.3;
export const STEP_MS=60_000/STEP_PER_MINUTE,STEP_COUNT=STEP_PER_MINUTE*STEP_MINUTES;
export const STEP_BEATS=['오른발 위','왼발 위','오른발 아래','왼발 아래'] as const;

/* ── 신호 계획: 어느 연습이든 '몇 번째가 언제 끝나는지'만 다르다 ── */
export type PapsMode='shuttle'|'curl'|'step';
export interface PapsSetup {mode:PapsMode;/** 왕복오래달리기: 몇 단계까지. */ top:number;/** 윗몸말아올리기: 몇 번까지. */ count:number;/** 스텝검사: 발마다 소리를 낸다. */ four:boolean}
export const DEFAULT_SETUP:PapsSetup={mode:'shuttle',top:5,count:20,four:true};
export const totalReps=(s:PapsSetup)=>s.mode==='shuttle'?SHUTTLE_LEVELS[s.top-1].last:s.mode==='curl'?s.count:STEP_COUNT;
/** 처음부터 쉬지 않고 했을 때 done번을 마치는 때(ms). */
export const doneAt=(s:PapsSetup,done:number)=>s.mode==='shuttle'?shuttleAt(done):done*(s.mode==='curl'?CURL_MS:STEP_MS);

/** tick=초읽기, start=출발, lap=한 번 마침, faster=빨라지는 새 단계, step·beat=발 박자, end=끝. */
export type SignalKind='tick'|'start'|'lap'|'faster'|'step'|'beat'|'end';
export interface Timeline {setup:PapsSetup;/** 이미 마친 횟수(이어서 할 때). */ from:number;/** 초읽기(초). */ lead:number;size:number;
 /** 누른 뒤 i번째 신호가 나는 때(ms). */ at(i:number):number;kind(i:number):SignalKind;/** 그 신호가 날 때까지 마친 횟수. */ done(i:number):number}
export const LEAD_START=5,LEAD_RESUME=3;
export function timeline(setup:PapsSetup,from=0,lead=LEAD_START):Timeline{
 const beats=setup.mode==='step'&&setup.four?STEP_BEATS.length:1,left=totalReps(setup)-from,base=doneAt(setup,from);
 return {setup,from,lead,size:lead+left*beats+1,
  done:i=>i<lead?from:from+Math.floor((i-lead)/beats),
  at(i){
   if(i<lead)return i*1000;
   const rep=this.done(i),part=(i-lead)%beats,at=doneAt(setup,rep);
   return lead*1000+at-base+(part?(doneAt(setup,rep+1)-at)*part/beats:0);
  },
  kind(i){
   if(i<lead)return 'tick';
   const n=i-lead,rep=this.done(i);
   if(n===left*beats)return 'end';
   if(n%beats)return 'beat';
   if(n===0)return 'start';
   if(setup.mode==='step')return 'step';
   return setup.mode==='shuttle'&&levelAfter(rep).level>levelAfter(rep-1).level?'faster':'lap';
  }};
}

/* ── 제때 내기 ── */
/** 이만큼 앞서 오디오 시계에 걸어 둔다. 가려진 탭은 타이머가 1초에 한 번만 돌아 그보다 길게 잡는다. */
export const SIGNAL_AHEAD_MS=1500;
/** 이보다 늦은 신호는 내지 않는다(지나간 신호가 한꺼번에 울리지 않게). */
export const SIGNAL_LATE_MS=250;
/** 이만큼 넘게 신호를 놓쳤으면 아이들도 신호를 못 들은 것이라, 이어 가지 않고 멈춰 둔다. */
export const MISSED_STOP=2;
export interface DueSignal {kind:SignalKind;inMs:number}
export interface SignalStep {play:DueSignal[];/** 신호가 끊긴 회(마친 횟수). 멈춰 두고 여기서 다시 한다. */ brokenAt:number|null}
export interface RunView {phase:'lead'|'run'|'end';/** 초읽기에 남은 초. */ count:number;/** 지금까지 마친 횟수. */ done:number;/** 네 박자 가운데 몇 번째(0부터). */ beat:number;
 /** 지금 회가 얼마나 지났는지(0~1). */ progress:number;/** 다음 신호까지(ms). */ left:number;/** 지금 회를 시작한 뒤(ms). */ since:number;/** 끝까지(ms). */ total:number}
/** 누른 뒤 elapsed(ms)가 지난 때의 화면. 앞 화면과 상관없이 시각만으로 정해진다. */
export function viewAt(t:Timeline,elapsed:number):RunView{
 // 아주 작은 값을 더한다: 소수 계산 오차로 딱 신호가 난 때에 앞 회로 보이지 않게.
 const {setup,from,lead}=t,goal=totalReps(setup),base=doneAt(setup,from),clock=elapsed-lead*1000+base+1e-6,end=doneAt(setup,goal);
 if(elapsed<lead*1000)return {phase:'lead',count:Math.ceil(lead-Math.max(0,elapsed)/1000),done:from,beat:0,progress:0,left:lead*1000-elapsed,since:0,total:end-base};
 if(clock>=end)return {phase:'end',count:0,done:goal,beat:0,progress:1,left:0,since:clock-end,total:0};
 let done=from;while(doneAt(setup,done+1)<=clock)done++;
 const start=doneAt(setup,done),next=doneAt(setup,done+1),progress=(clock-start)/(next-start);
 return {phase:'run',count:0,done,beat:Math.floor(progress*STEP_BEATS.length),progress,left:next-clock,since:clock-start,total:end-clock};
}
/**
 * 신호를 차례로 내보내는 시계. 누른 뒤 흐른 시간(ms)을 넣으면 곧 낼 신호를 돌려준다.
 * 얼마나 늦게 부르든 때는 흐른 시간에서 다시 계산하고, 지나간 신호는 건너뛴다. 끝 신호만은 늦어도 한 번 낸다.
 */
export function signalRun(t:Timeline){
 let next=0;
 return (elapsed:number):SignalStep=>{
  const play:DueSignal[]=[];let missed=0,brokenAt:number|null=null;
  while(next<t.size&&t.at(next)<=elapsed+SIGNAL_AHEAD_MS){
   const at=t.at(next),kind=t.kind(next);
   if(at>=elapsed-SIGNAL_LATE_MS||kind==='end')play.push({kind,inMs:Math.max(0,at-elapsed)});
   else if(kind!=='tick'&&kind!=='beat'){missed++;brokenAt??=Math.max(t.from,t.done(next)-1);}
   next++;
  }
  return missed>=MISSED_STOP?{play:[],brokenAt}:{play,brokenAt:null};
 };
}

/* ── 새로고침해도 이어지는 자리(이 탭에만). 반 전체 신호의 자리일 뿐 학생 기록이 아니다 ── */
export interface PapsSaved {setup:PapsSetup;distance:ShuttleDistance|null;done:number;savedAt:number}
const KEEP_MS=60*60*1000;
const rec=(v:unknown):v is Record<string,unknown>=>typeof v==='object'&&v!==null&&!Array.isArray(v);
/** 하던 신호: 값이 어긋나거나 1시간이 넘었으면 버린다. */
export function parsePapsSaved(raw:unknown,now:number):PapsSaved|null{
 if(!rec(raw)||!rec(raw.setup)||typeof raw.savedAt!=='number'||!(now-raw.savedAt>=0&&now-raw.savedAt<=KEEP_MS))return null;
 const {mode,top,count,four}=raw.setup,{done,distance}=raw;
 if((mode!=='shuttle'&&mode!=='curl'&&mode!=='step')||typeof four!=='boolean')return null;
 if(!(SHUTTLE_TOPS as readonly unknown[]).includes(top)||!(CURL_COUNTS as readonly unknown[]).includes(count))return null;
 const setup:PapsSetup={mode,top:top as number,count:count as number,four};
 if(typeof done!=='number'||!Number.isInteger(done)||done<0||done>=totalReps(setup))return null;
 return {setup,distance:distance===15||distance===20?distance:null,done,savedAt:raw.savedAt};
}

/* ── 화면에 싣는 글 ── */
export const PAPS_NOTES={
 practice:'연습용 신호예요. 공식 기록을 잴 때는 학교에서 쓰는 공식 음원을 틀어요. 신호 간격이 조금 다를 수 있어요.',
 distance:'거리는 올해 학교 안내를 따라요. 이 화면의 신호 간격은 15m와 20m가 같아요.',
 privacy:'학생 기록은 적지도 저장하지도 않아요. 등급 기준은 나이스나 학교 안내에서 봐요.',
 pulse:'앉아서 맥박을 재요 · 재는 방법은 학교 안내를 따라요',
 stop:'어지럽거나 아프면 바로 멈추고 선생님께 알려요.',
} as const;
/** 왕복오래달리기 세는 법. */
export const SHUTTLE_RULES:readonly string[]=[
 '한쪽 선에서 반대쪽 선까지 한 번 가면 1회예요. 화면의 큰 숫자가 지금 뛰는 회예요.',
 '신호가 나기 전에 두 발이 모두 선을 넘어요.',
 '가는 도중에 신호가 나면 그 자리에서 돌아 되돌아가요. △로 적고 그 회도 세요. △는 처음 한 번만이에요.',
 '두 번째로 늦으면 끝나요. 그 바로 앞까지 센 횟수가 결과예요. 뛰다가 그만두면 마친 회까지만 세요.',
 '신호가 나면 큰 숫자는 바로 다음 회로 바뀌어요. △는 화면보다 한 회 앞에 적어요.',
 '24회째에 두 번째로 늦으면 화면은 25회지만 결과는 23회예요. 결과는 큰 숫자 아래에도 나와요.',
];
/**
 * 신호가 done번 난 지금 끝나는 학생의 결과. 늦었는지는 신호가 나야 아는데 그때 큰 숫자는 벌써 다음 회라, 적을 횟수를 화면에 따로 보여 준다.
 * 그만두면 마친 회까지, 방금 난 신호에 두 번째로 늦었으면 그 회를 뺀다(처음 늦은 △는 센다). 첫 회에는 두 번째로 늦을 수 없다.
 */
export function shuttleResultText(done:number,ended=false):string{
 if(done<1)return '아직 센 횟수가 없어요.';
 const late=done>1?` ${ended?'마지막':'방금'} 신호에 두 번째로 늦었으면 ${done-1}회예요.`:'';
 return `${ended?'끝까지 뛰었으면':'지금 그만두면'} 결과는 ${done}회예요.${late}`;
}
export const SHUTTLE_CARE:readonly string[]=[
 PAPS_NOTES.stop,
 '끝나면 바로 앉지 말고 천천히 걸으며 숨을 골라요.',
 '밖에서 할 때는 더위와 미세먼지를 먼저 봐요.',
];

/* ── 측정 순서와 체력을 기르는 활동 ── */
export type PapsFactor='심폐지구력'|'유연성'|'근력·근지구력'|'순발력';
export interface PapsStation {id:string;icon:string;name:string;factor:PapsFactor;how:string;/** 이 도구에서 틀 수 있는 신호. */ signal?:PapsMode}
export const PAPS_STATIONS:readonly PapsStation[]=[
 {id:'sit',icon:'🧘',name:'앉아윗몸앞으로굽히기',factor:'유연성',how:'손끝이 2초쯤 멈춘 곳을 0.1cm까지 읽어요.'},
 {id:'jump',icon:'🦘',name:'제자리멀리뛰기',factor:'순발력',how:'두 번 뛰고 더 멀리 간 쪽을 적어요.'},
 {id:'grip',icon:'✊',name:'악력',factor:'근력·근지구력',how:'왼손과 오른손을 번갈아 두 번씩, 0.1kg까지 재요.'},
 {id:'curl',icon:'💪',name:'윗몸말아올리기',factor:'근력·근지구력',how:'3초 신호 한 번에 한 번씩 해요.',signal:'curl'},
 {id:'shuttle',icon:'🏃',name:'왕복오래달리기',factor:'심폐지구력',how:'신호가 나기 전에 두 발이 선을 넘으면 1회예요.',signal:'shuttle'},
];
/** 심폐지구력을 재는 다른 방법이라 다섯 자리 아래에 따로 둔다. */
export const PAPS_STEP:PapsStation={id:'step',icon:'👣',name:'스텝검사',factor:'심폐지구력',how:`초등 5~6학년은 높이 ${STEP_HEIGHT_CM}cm 발판을 1분에 ${STEP_PER_MINUTE}번씩 ${STEP_MINUTES}분 오르내린 뒤 맥박을 재요.`,signal:'step'};
/** 체력 요소마다 평소에 할 수 있는 실제 활동(활동 번호). */
export const PAPS_TRAINING:readonly {factor:PapsFactor;games:readonly string[]}[]=[
 {factor:'심폐지구력',games:['shuttle-run-beep','relay-mission-runner']},
 {factor:'유연성',games:['stretch']},
 {factor:'근력·근지구력',games:['squat','plank']},
 {factor:'순발력',games:['jump','relay-mission-runner']},
];
export const PAPS_WARMUP='sig-signal-captain',PAPS_COOLDOWN='stretch';
