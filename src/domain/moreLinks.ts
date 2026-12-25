import {SCREEN} from './glossary';

/**
 * 머리글 '더보기'에 글자로만 적는 화면들. 자주 쓰지 않아 다른 화면에는 단추를 두지 않는다.
 * 카드·그림·설명을 붙이지 않고, 한 화면은 한 번만 적는다. 오늘 수업·활동 찾기·수업 도구·이용 안내는 제 단추가 있어 넣지 않는다.
 */
export interface MoreLink {to:string;label:string}
export const MORE_LINKS:readonly MoreLink[]=[
 {to:'/class-progress',label:SCREEN.records},
 {to:'/journey',label:SCREEN.journey},
 {to:'/week',label:SCREEN.week},
 {to:'/teacher-ai',label:SCREEN.teacherAi},
 {to:'/lessons',label:SCREEN.lessons},
 {to:'/sports',label:SCREEN.sports},
 {to:'/safety',label:SCREEN.safety},
 {to:'/hub/low',label:SCREEN.low},
 {to:'/expeditions',label:SCREEN.expeditions},
 {to:'/together',label:SCREEN.together},
 {to:'/print',label:SCREEN.print},
 {to:'/checks',label:SCREEN.checks},
 {to:'/more',label:SCREEN.more},
];
/** 더 넣고 싶으면 먼저 하나를 뺀다. 늘려서 통과시키지 않는다(r178-more가 센다). */
export const MORE_LINK_LIMIT=13;
/** 활동 찾기 아래에 있던 '더 찾기' 칸의 자리표. 그 칸들이 이 목록으로 옮겨 와, 이 자리표로 들어오면 '더보기'를 연다. */
export const MORE_ANCHORS:readonly string[]=['library-title','hub-tools-title','encyclopedia-title','featured-play-title'];
export const isMoreAnchor=(hash:string)=>MORE_ANCHORS.some(id=>hash===`#${id}`);
