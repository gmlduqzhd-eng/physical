import type {GameDef} from '../gamesData.js';

/**
 * 단계별 활동: 화면 신호에 맞춰 짧게 하는 놀이와 달리, 여러 단계를 차례로 밟으며 한 가지를 15~20분 이어 하는 활동(round 194).
 * 화면은 지금 할 단계의 말과 시계만 크게 보여 주고, 넘기는 때는 선생님이 정한다(밖에서도 하니 저절로 넘어가지 않는다).
 * 글은 모두 이 앱에서 새로 썼다.
 */
export type CoursePackId='outdoor'|'folk'|'long'|'fitness'|'newsport'|'dance'|'again';
export interface CourseStage {title:string;minutes:number;/** 아이들이 읽거나 듣는 말. 한 줄에 한 가지만. */lines:readonly string[];/** 선생님이 이 단계에서 지켜볼 것 한 가지. */watch?:string}
export interface CourseDef {
 id:string;pack:CoursePackId;name:string;emoji:string;goal:string;
 domain:GameDef['domain'];sportType?:GameDef['sportType'];subCategory:string;
 /** 고시 문장과 견주어 정한 번호. 꼭 맞는 것이 없으면 비운다('연계 확인 필요'). code6은 5~6학년군 번호. */ code?:string;code6?:string;
 grades:readonly GameDef['grades'][number][];people:'짝'|'모둠';players:{min:number;max:number};
 spaces:readonly ('교실'|'체육관'|'운동장')[];equipment:readonly string[];
 rules:readonly [string,string,string];stages:readonly CourseStage[];
 /** 한 번 더 할 때 하나씩 바꿔 볼 것. */ changes:readonly string[];
 easy:string;hard:string;seated:string;safety:readonly string[];question:string;/** 더 뽑아 쓰는 종이(printCatalog의 번호). */ prints?:readonly string[];skills:readonly string[];tip:string;noDevice:string;
}
