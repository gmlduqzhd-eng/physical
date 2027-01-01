import type {LowMove} from '../lowPlays.js';

/** 혼자 하는 놀이의 종류 여섯. 첫 화면의 그림 여섯 개와 같다. */
export type SoloKindId='battle'|'tale'|'record'|'sound'|'riddle'|'make';
/** 물방울만 하는 자세. 나머지는 저학년 놀이의 그림 어린이와 같은 자세를 쓴다. */
export const DROP_POSES=['scissors','leanLeft','leanRight','stepLeft','stepRight','duck','throwDown','sleepy','brace','aimLeft','aimRight','aimFront','kickLeft','kickRight','belly','pat'] as const;
export type DropMove=LowMove|typeof DROP_POSES[number];

/** 도감에 모이는 물방울 친구: 몸 빛깔, 얼굴, 머리 위나 손에 든 그림. */
export type DropColor='sky'|'amber'|'coral'|'rose'|'mint'|'sand';
export type DropFace='smile'|'wink'|'oh'|'sleep'|'cool';
export interface DropLook {color:DropColor;face:DropFace;/** 머리에 얹은 그림. */hat?:string;/** 옆에 든 그림. */item?:string}
export interface SoloFriend extends DropLook {name:string;/** 도감에서 보여 주는 한마디. */line:string;move:DropMove}

export interface SoloGame {
 id:string;kind:SoloKindId;name:string;emoji:string;
 /** 무엇을 하는 놀이인지 한 줄. */goal:string;
 /** 시작 화면에서 물방울이 말하는 두세 문장. 글을 읽지 않아도 이것만 듣고 시작한다. */intro:string;
 rules:readonly [string,string,string];
 /** 시작 화면에서 물방울이 차례로 보여 주는 동작. */demo:readonly DropMove[];
 minutes:1|2|3;
 /** 챙길 물건. 없으면 빈손으로 한다. */gear?:{emoji:string;label:string;/** 수업 자료에 적는 말. */equipment:readonly string[]};
 safety:readonly string[];seated:string;easy:string;hard:string;question:string;
 /** 화면 없이 할 때. */noDevice:string;
 domain:'운동'|'스포츠'|'표현';subCategory:string;skills:readonly string[];
 friend:SoloFriend;
}

/** 놀이 한 판의 결과. 학생이 고른 답과 누른 시간으로만 적는다(앱은 몸이 움직였는지 알 수 없다). */
export interface SoloOutcome {
 /** 마친 화면의 큰 한 줄. */headline:string;
 /** 소리로 읽을 말(없으면 headline). */say?:string;
 /** 기록에 남길 값. */metrics:Record<string,string>;
 /** 끝까지 했는지. */complete:boolean;
 /** 마친 화면에 덧붙일 한 줄(내 지난 기록과 견준 말 등). */note?:string;
}
