/**
 * 처음 화면에 놓는 것들(그림 카드·도구·이런 날엔). 처음 화면이 활동 자료 전체를 받지 않게 이름까지 여기에 적어 두고,
 * scripts/r179-home-cards.test.ts가 활동 자료·수업 도구의 이름과 같은지 확인한다.
 */
import type {QuickSituationId} from './quickSituations';

/**
 * grade: 모든 학년에 맞지 않는 활동에만 적는다('3학년부터' 등). 적지 않으면 1~6학년 모두 할 수 있다.
 * prep: 챙길 것이 있는 활동에만 적는다. to: 활동 화면(/play/…) 말고 다른 화면으로 열 때만 적는다.
 */
export interface HomeCard {id:string;name:string;emoji:string;line:string;minutes:number;grade?:string;prep?:string;to?:string}
/** 하루에 보여 주는 그림 카드 수. */
export const HOME_CARDS_A_DAY=4;
/**
 * '오늘 해 볼 활동'. 네 장씩 날마다 바뀌고, 사흘이면 처음으로 돌아온다.
 * 고른 기준: 교실에서도 반 전체가 바로 할 수 있고, 규칙과 화면이 서로 맞는 것. 추천 활동에서 고르고, 1~2학년만 하는 놀이는 저학년 놀이터에서도 고른다.
 * 준비물이 드는 것은 풍선 배구 하나뿐이고 카드에 적는다. 모든 학년에 맞지 않으면 학년도 적는다(1학년 선생님이 순서를 길게 외우는 활동을 모르고 열지 않게).
 * 묶음을 짠 기준: 그림이 겹치지 않고, 이름에 '얼음'이 든 놀이는 하나씩, 어느 묶음에나 1~2학년이 할 수 있는 것이 두 장 있다.
 * round 180: 말 없는 지휘자·하나씩 더하는 신체 합주·얼음 자세 이어받기는 규칙과 화면이 어긋나는 데가 있어, 고칠 때까지 여기서만 뺐다(활동 찾기에는 그대로 있다).
 */
export const HOME_CARDS:readonly HomeCard[]=[
 {id:'sig-surprise-freeze',name:'깜짝 얼음',emoji:'🧊',line:'언제 멈출지 몰라요. “얼음!”에 멈춰요.',minutes:3,grade:'3학년부터'},
 {id:'sig-signal-captain',name:'신호 대장',emoji:'🚨',line:'신호를 보고 몸으로 따라 해요.',minutes:5},
 {id:'sig-move-bingo',name:'신체 빙고',emoji:'🎯',line:'동작을 해내면 그 칸을 차지해요.',minutes:6,grade:'3학년부터'},
 {id:'weather_dance',name:'날씨 탐험대',emoji:'🌦️',line:'소리에 맞춰 날씨를 표현해요.',minutes:3,grade:'1~2학년'},

 {id:'sig-boss-raid',name:'우리 반 보스전',emoji:'🐉',line:'동작을 해내면 보스 공격 성공!',minutes:6},
 {id:'low-animal-freeze',name:'동물 얼음 놀이',emoji:'🧊',line:'동물처럼 걷다가 “얼음!”에 멈춰요.',minutes:3,grade:'1~2학년'},
 {id:'sig-memory-relay',name:'기억 릴레이',emoji:'🧠',line:'순서를 외워 모둠이 이어서 해요.',minutes:6,grade:'3학년부터'},
 {id:'sig-stage-show',name:'표현 무대',emoji:'🎭',line:'장면 카드를 몸으로 보여 줘요.',minutes:6,grade:'3학년부터'},

 {id:'sig-mirror-pair',name:'거울 짝꿍',emoji:'🪞',line:'짝이 거울처럼 똑같이 따라 해요.',minutes:5},
 {id:'phone-play-066',name:'몸짓 전달 놀이',emoji:'📨',line:'동작을 옆 친구에게 전해요.',minutes:3},
 // 활동 화면은 몇 초마다 '첫 사람이 쳐요'처럼 한 모둠의 차례를 불러 여러 모둠이 저마다 치는 풍선과 맞지 않는다. '오늘 수업'처럼 규칙·시계 화면으로 연다.
 {id:'desk-balloon-volley',name:'앉아서 하는 풍선 배구',emoji:'🏐',line:'두 번 만에 풍선을 넘겨요.',minutes:4,grade:'3학년부터',prep:'풍선',to:'/hub/screen/desk-balloon-volley'},
 {id:'musical_freeze',name:'소리 멈추면 얼음 연극',emoji:'🎭',line:'소리가 멈추면 그 자세로 얼음!',minutes:3,grade:'3~4학년'},
];
/** 그날의 그림 카드. 이 기기 날짜로 정해, 같은 날이면 늘 같은 네 장이다. */
export function homeCardsOn(date:Date):readonly HomeCard[]{
 const day=Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/(24*60*60*1000)),sets=HOME_CARDS.length/HOME_CARDS_A_DAY;
 const from=((day%sets)+sets)%sets*HOME_CARDS_A_DAY;
 return HOME_CARDS.slice(from,from+HOME_CARDS_A_DAY);
}
/** 활동 찾기가 처음에 보여 주는 추천 활동 수(FEATURED_GAMES.length). */
export const RECOMMENDED_COUNT=47;

/** '이런 일은 앱이 맡아요'. 이름과 그림은 눌렀을 때 열리는 도구(classTools.ts)·활동·화면과 같다. 신호 대장은 앱이 신호를 외쳐 주는 활동이다. */
export const HOME_TOOLS:readonly {id:string;label:string;icon:string;to:string}[]=[
 {id:'signal',label:'신호 대장',icon:'🚨',to:'/play/sig-signal-captain'},
 {id:'timer',label:'타이머',icon:'⏳',to:'/tools?tool=timer'},
 {id:'role-swap',label:'역할 교대',icon:'🔄',to:'/tools?tool=role-swap'},
 {id:'groups',label:'모둠 나누기',icon:'👥',to:'/tools?tool=groups'},
 {id:'records',label:'우리 반 기록',icon:'📝',to:'/class-progress'},
 {id:'draw',label:'번호 뽑기',icon:'🎟️',to:'/tools?tool=draw'},
];
/** '이런 날엔 이걸로'. 누르면 활동 찾기가 그 상황으로 열린다. */
export const HOME_DAYS:readonly {id:QuickSituationId;icon:string}[]=[{id:'rain',icon:'🌧️'},{id:'noprep',icon:'🙌'},{id:'five',icon:'⏱️'}];
