import type {GameDef} from '../gamesData.js';

/**
 * 생각 놀이: 화면의 장면을 보고 답을 골라 한 걸음 옮긴 다음, 까닭을 듣고 몸으로 해 본다.
 * 점수와 탈락이 없다. 답이 하나로 정해지지 않는 장면(answer 없음)은 까닭을 나누는 것으로 마친다.
 * 사람이 나오는 이야기는 모두 지어낸 학생(물방울·구름이·바람이)이고, 몸무게나 체형은 다루지 않는다. 글은 모두 이 앱에서 새로 썼다.
 */
export type ThinkPackId='sort'|'judge'|'care'|'hazard';
/** 경기장 그림의 말: 가로 0~100, 세로 0~60. */
export type BoardMark=readonly [kind:'me'|'mate'|'foe'|'ball'|'base'|'wall'|'goal'|'net',x:number,y:number];
export interface ThinkBoard {/** 화살표가 나오는 자리. 따로 'me'를 적지 않으면 '나'의 자리다. */from:readonly [number,number];/** options와 같은 차례의 길. 움직이지 않는 답은 null. */ways:readonly (readonly [number,number]|null)[];marks:readonly BoardMark[]}
export interface ThinkScene {
 emoji:string;/** 장면. */ask:string;/** 고를 것 둘이나 셋. */options:readonly string[];
 /** 가장 알맞은 답(options의 자리). 없으면 여러 답이 될 수 있다. */answer?:number;
 why:string;/** 까닭을 들은 뒤 몸으로 해 볼 것. */move:string;
 board?:ThinkBoard;/** 위험 찾기 그림에서 볼 곳(0부터). */spot?:number;
}
export interface ThinkPlayDef {
 id:string;pack:ThinkPackId;name:string;emoji:string;goal:string;
 domain:GameDef['domain'];sportType?:GameDef['sportType'];subCategory:string;
 code?:string;code6?:string;grades:readonly GameDef['grades'][number][];
 spaces:readonly ('교실'|'체육관'|'운동장')[];/** 처음에 함께 찾아볼 큰 그림. */picture?:'yard'|'gym';
 rules:readonly [string,string,string];scenes:readonly ThinkScene[];
 question:string;look:string;easy:string;hard:string;seated:string;safety:readonly string[];skills:readonly string[];tip:string;noDevice:string;
}
