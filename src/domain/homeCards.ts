/**
 * 처음 화면에 놓는 것들(그림 카드·도구·이런 날엔). 처음 화면이 활동 자료 전체를 받지 않게 이름까지 여기에 적어 두고,
 * scripts/r179-home-cards.test.ts가 활동 자료·수업 도구의 이름과 같은지 확인한다.
 */
import type {QuickSituationId} from './quickSituations';

/** grade: 모든 학년에 맞지 않는 활동에만 적는다('3학년부터' 등). 적지 않으면 1~6학년 모두 할 수 있다. */
export interface HomeCard {id:string;name:string;emoji:string;line:string;minutes:number;grade?:string}
/** 하루에 보여 주는 그림 카드 수. */
export const HOME_CARDS_A_DAY=4;
/**
 * '오늘 해 볼 활동'. 네 장씩 날마다 바뀌고, 사흘이면 처음으로 돌아온다.
 * 고른 기준: 추천 활동 가운데 준비물 없이, 교실에서도, 반 전체가 바로 할 수 있는 것. 한 묶음 안에서는 그림이 겹치지 않는다.
 * 모든 학년에 맞지 않으면 카드에 학년을 적는다(1학년 선생님이 순서를 길게 외우는 활동을 모르고 열지 않게).
 */
export const HOME_CARDS:readonly HomeCard[]=[
 {id:'sig-signal-captain',name:'신호 대장',emoji:'🚨',line:'신호를 보고 몸으로 따라 해요.',minutes:5},
 {id:'sig-boss-raid',name:'우리 반 보스전',emoji:'🐉',line:'동작을 해내면 보스 공격 성공!',minutes:6},
 {id:'sig-move-bingo',name:'신체 빙고',emoji:'🎯',line:'동작을 해내면 그 칸을 차지해요.',minutes:6,grade:'3학년부터'},
 {id:'sig-mirror-pair',name:'거울 짝꿍',emoji:'🪞',line:'짝이 거울처럼 똑같이 따라 해요.',minutes:5},

 {id:'sig-memory-relay',name:'기억 릴레이',emoji:'🧠',line:'순서를 외워 모둠이 이어서 해요.',minutes:6,grade:'3학년부터'},
 {id:'sig-stage-show',name:'표현 무대',emoji:'🎭',line:'장면 카드를 몸으로 보여 줘요.',minutes:6,grade:'3학년부터'},
 {id:'phone-play-066',name:'몸짓 전달 놀이',emoji:'📨',line:'동작을 옆 친구에게 전해요.',minutes:3},
 {id:'phone-play-010',name:'얼음 자세 이어받기',emoji:'❄️',line:'멈춘 자세를 받아 이어 움직여요.',minutes:3},

 {id:'phone-play-036',name:'말 없는 지휘자',emoji:'🎵',line:'손짓을 보고 크게, 작게 움직여요.',minutes:3},
 {id:'phone-play-031',name:'하나씩 더하는 신체 합주',emoji:'🥁',line:'몸으로 내는 소리를 하나씩 더해요.',minutes:3,grade:'3학년부터'},
 {id:'weather_dance',name:'날씨 탐험대',emoji:'🌦️',line:'소리에 맞춰 날씨를 표현해요.',minutes:3,grade:'1~2학년'},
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
