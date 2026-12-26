import type {FunCommandGate,FunState,FunTiming,SurpriseAllowance,SurpriseKind} from '../funLoop.js';

/** 시범 애니메이션(DemoLoop)이 그리는 막대 사람 자세. */
export type Pose='stand'|'armsUp'|'armsSide'|'armsFront'|'armsDown'|'squat'|'jump'|'stepLeft'|'stepRight'|'oneLeg'|'clap'|'point'|'freeze'|'punch'|'wave'|'sit'|'run';
export const POSES:readonly Pose[]=['stand','armsUp','armsSide','armsFront','armsDown','squat','jump','stepLeft','stepRight','oneLeg','clap','point','freeze','punch','wave','sit','run'];
export interface DemoFrame {pose:Pose;caption:string}

/** 큰 화면에 띄우는 신호 하나. text는 짧은 동작어("팔 위로!"), sub는 규칙 한 줄. */
export interface SignatureCue {
 text:string;sub?:string;icon?:string;
 /** 선생님이 말하듯 읽을 말(화면 글과 뜻이 같다). 없으면 text를 읽고, ''이면 아무 말도 하지 않는다. */ say?:string;
 /** 신호 번호가 바뀌어도 이 이름이 같으면 한 번만 읽는다(예: 한 팀 차례 동안 같은 안내). */ sayKey?:string;
 /** 듣고 바로 반응해야 하는 신호: 앞에서 읽은 말이어도 늘 읽는다(없으면 되풀이될 때 손뼉 소리만 낸다). */ listen?:boolean;
 /** 놓치면 안 되는 신호('눈 떠요'): 단계가 거의 끝나도 꼭 나오고, 마지막 5초에도 읽는다. */ mustHear?:boolean;
 /** 이 신호를 시작하려면 단계에 남아 있어야 하는 시간(초). 모자라면 하던 신호로 끝까지 간다(예: '눈 감기'는 '눈 떠요'까지 갈 수 있을 때만). */ needSeconds?:number;
 /** 규칙 안내: 다음 신호가 이 말을 끊지 않고 끝난 뒤에 이어진다. */ rule?:boolean;
 /** 신호 칸 색: go 초록, stop 빨강, warn 노랑, gold 황금, calm 하늘, rest 회색. 정답을 색으로 알려 주면 안 되는 놀이는 비워 둔다. */
 tone?:'go'|'stop'|'warn'|'gold'|'calm'|'rest';
 /** 결과의 'MVP 동작'에 쓸 동작 이름(없으면 text). */ move?:string;
 /** false면 동작 신호가 아니다(카드 안내·쉬는 신호): MVP 동작으로 뽑지 않는다. */ scorable?:boolean;
 /** 신호와 함께 그릴 막대 사람 자세(선택). */ pose?:Pose;
 /** 이 신호만 다른 길이로 보여 줄 때(초). 예: '10초 달리기'는 12초. 없으면 게임 기본 간격. */ seconds?:number;
 /**
  * 답을 늦게 보여 주는 신호(함정·거꾸로): 신호가 끝날 무렵 여기 적은 값으로 바뀐다.
  * 답이 열리기 전에 보이고 들리는 값(text·sub·pose·tone·say…)에는 답도, 이것이 함정이라는 티도 없어야 한다.
  * 화면·리모컨에는 screenCue()를 지난 신호만 넘긴다(열리기 전에는 이 칸과 move가 아예 없다).
  */ reveal?:{sub:string;pose?:Pose};
 /** 답이 열린 뒤인지(screenCue가 채운다). */ answered?:boolean;
 /** 글자 크기를 이 글에 맞춘다. 함정만 '출동!'이 없어 글자가 커지면 읽기 전에 티가 난다. */ sizeAs?:string;
 /** 신호 칸 테두리·띠 색(예: 도전하는 팀 색). */ accent?:string;
 /** 큰 글자 위에 붙는 짧은 줄(예: '청팀 도전!'). */ kicker?:string;
 /** sub를 크게 보여 줄 때(예: 빙고 퀴즈의 보기 — 멀리서도 읽혀야 한다). */ bigSub?:boolean;
 /** 이 신호에는 맞지 않는 깜짝 이벤트(예: 숫자 카드에는 '거꾸로!'가 뜻이 없다). 예약된 이벤트는 미루고, 손으로 누른 이벤트는 받지 않는다. */ blockEvents?:readonly SurpriseKind[];
}
export interface SignatureCueContext {
 phase:'tutorial'|'play'|'climax';
 /** 이 단계 안에서의 신호 번호(0부터). */ index:number;
 seed:number;reversed:boolean;frozen:boolean;seated:boolean;teams:number;
 state:FunState;
}

/**
 * 대표 게임 하나의 데이터와 규칙. 화면이 없는 순수한 값·함수만 둔다(화면 부품은 modules/<id>.tsx).
 * 기본값이 있는 필드는 defineSignatureGame()이 채운다.
 */
export interface SignatureGameDef {
 id:`sig-${string}`;
 /** false면 아직 만드는 중: 목록·검색·카탈로그에 나오지 않고 /play 주소도 열리지 않는다. */
 ready:boolean;
 name:string;emoji:string;
 /** 한 문장 규칙(카드·시작 화면 맨 위). */ oneLine:string;
 /** 무엇을 / 어떻게 / 언제 끝 3줄. */ rules:readonly [string,string,string];
 /** 오늘 연습하는 체육 개념 한 낱말(결과: "오늘 우리는 ○○을 연습했어요"). */ concept:string;
 reflection:string;nextChallenge:string;
 /**
  * 점수판. always: 늘 보인다(기본). optional: 처음에는 감추고 선생님이 '더보기'에서 켠다. none: 팀·점수·우승이 어디에도 없다.
  */ scoreboard:'always'|'optional'|'none';
 /** 판이 끝나면 가장 크게 묻고 한 번 말해 주는 손들기. solo는 혼자 하기에서 대신 묻는 말. 없으면 결과 제목을 그대로 쓴다. */ handsUp?:{ask:string;say:string;solo?:string};
 /** 선생님이 점수를 주는 기준 한 줄(진행 화면 점수판 위). 점수판이 없는 놀이는 비워 둔다. */ scoringHint:string;
 /** 점수판 이름(기본 '점수'). 보스전은 '공격'. */ scoreLabel:string;
 /** 앉아서 하는 방법 한 줄. */ seatedNote:string;
 /** 준비운동으로만 하는 짧은 놀이. 활동 찾기에는 나오지만 본게임 후보(todayMains)에는 들어가지 않는다. */ warmupOnly?:boolean;
 /** 언제 신호가 나올지 모르는 것이 놀이인 게임: 남은 초와 줄어드는 막대를 두지 않는다. 판이 끝날 때까지 몇 분쯤인지만 작게 알린다. */ hidesTime?:boolean;
 demo:readonly DemoFrame[];
 /** climax를 0으로 두면 마지막 승부 없이 본게임 뒤에 바로 끝난다. */ timing:FunTiming;
 teamsDefault:2|3|4;teamsMin:1|2;
 /** 합쳐진 기존 게임 id(상세 안내·보관함 링크용). */ mergedFrom:readonly string[];
 /** 신호를 만든다. 같은 (phase, index, seed)면 늘 같은 신호여야 한다(리모컨·새로고침에도 같은 화면). */
 cue(ctx:SignatureCueContext):SignatureCue;
 /** 이 씨앗으로 정해지는 차례의 이름(예: 카드 순서). '한 판 더'에서 앞 판과 같은 차례가 나오지 않게 견준다. */ orderKey?(seed:number):string;
 /** 목표를 이뤄 일찍 끝나는 놀이(보스를 다 물리침 등)는 true를 돌려준다. 엔진이 승리 연출 뒤 결과로 넘긴다. */
 isComplete?(state:FunState):boolean;
 /** 결과 화면 큰 제목을 바꾸고 싶을 때. */ resultHeadline?(state:FunState):string|undefined;
 /** 결과를 소리로 알릴 말(화면 제목과 뜻이 같은 말하기 문장). 없으면 우승 팀·함께 한 것을 말한다. */ resultSay?(state:FunState):string|undefined;
 /** 지금까지 이룬 큰일의 수(보스 물리치기 등). 늘어나는 순간 축하 소리를 낸다. */ milestone?(state:FunState):number;
 /** 결과의 'MVP 동작'을 게임이 직접 정할 때(예: 표현 무대는 우승 모둠의 장면). 없으면 가장 많이 성공한 신호. */ mvpMove?(state:FunState):string|undefined;
 /** 결과의 '가장 잘한 동작' 칸 이름을 바꿀 때(예: 표현 무대는 '가장 큰 응원 장면'). */ mvpLabel?:string;
 /**
  * 점수·이벤트 명령의 문지기(선택). 버튼에 건 규칙을 키보드·리모컨에도 똑같이 적용한다.
  * 받지 않을 명령은 null, 바꿀 명령은 바꾼 명령을 돌려준다. 점수판 버튼도 이 규칙으로 켜고 끈다.
  */
 commandGate?:FunCommandGate;
 /** 이 게임에서 쓰는 깜짝 이벤트(없으면 모두). 규칙과 부딪히는 이벤트(예: 차례 놀이의 '빨리빨리')는 뺀다. */
 surprises?:SurpriseAllowance;
 /** 신호 수가 정해진 놀이(라운드·모둠 발표): '얼음'이나 말을 기다리는 동안 단계 시계도 멈춰, 마지막 차례가 짧아지거나 빠지지 않는다. */ wholeTurns?:boolean;
 /** 깜짝 이벤트 이름 뒤에 이어 말할 규칙(예: 신호 대장의 '거꾸로!' → '이제 반대로 움직여요!'). 신호가 스스로 바뀐 규칙을 말하는 놀이에는 쓰지 않는다. */
 eventSay?:Partial<Record<SurpriseKind,string>>;
 /** 결과의 MVP 동작 이름. 기본은 그 신호의 move/text. */
 // ── 카탈로그(활동 찾기·지도안)에 쓰는 값 ──
 domain:'운동'|'스포츠'|'표현';subCategory:string;
 achievement:{code:string;title:string;desc:string};
 grades:readonly ('1~2학년'|'3~4학년군'|'5~6학년군')[];
 spaces:readonly ('교실'|'체육관'|'운동장'|'다목적실')[];
 minutes:number;players:{min:number;max:number};
 intensity:'낮음'|'보통'|'높음';
 equipment:readonly string[];safetyTips:readonly string[];teachingTips:readonly string[];
}
