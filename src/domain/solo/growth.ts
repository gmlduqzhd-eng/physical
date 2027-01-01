import type {DropLook,DropMove} from './types.js';

/**
 * 내 물방울: 혼자 놀이를 한 날 수만큼 조금씩 자란다. 쉬어도 줄거나 슬퍼하지 않는다.
 * 하루에 여러 판을 해도 하루로 센다(많이 할수록 좋다고 부추기지 않는다).
 */
export interface GrowStage {/** 이만큼의 날부터. */days:number;name:string;/** 키(1이 다 자란 크기). */size:number;look:DropLook;move:DropMove;line:string}
export const GROW_STAGES:readonly GrowStage[]=[
 {days:0,name:'잠든 방울',size:.5,look:{color:'sky',face:'sleep'},move:'sleepy',line:'놀이를 하나 마치면 깨어나요.'},
 {days:1,name:'아기 방울',size:.58,look:{color:'sky',face:'smile'},move:'wiggle',line:'안녕! 나 방금 깼어.'},
 {days:2,name:'새싹 방울',size:.66,look:{color:'sky',face:'oh',hat:'🌱'},move:'grow',line:'머리에 새싹이 났어!'},
 {days:4,name:'걸음마 방울',size:.74,look:{color:'sky',face:'smile',hat:'🐣'},move:'waddle',line:'이제 혼자 걸을 수 있어.'},
 {days:6,name:'꽃모자 방울',size:.8,look:{color:'mint',face:'smile',hat:'🌼'},move:'sway',line:'새싹이 꽃이 됐어!'},
 {days:9,name:'씩씩 방울',size:.86,look:{color:'mint',face:'wink',hat:'🧢'},move:'march',line:'오늘은 어디로 갈까?'},
 {days:12,name:'모험 방울',size:.92,look:{color:'amber',face:'smile',hat:'🤠',item:'🎒'},move:'bigStep',line:'가방도 쌌어. 출발!'},
 {days:16,name:'음악 방울',size:.96,look:{color:'rose',face:'wink',hat:'🎧',item:'🎵'},move:'wave',line:'몸이 저절로 흔들려.'},
 {days:20,name:'마법 방울',size:1,look:{color:'coral',face:'cool',hat:'🎩',item:'🪄'},move:'rainbow',line:'수리수리 물방울!'},
 {days:25,name:'별 방울',size:1,look:{color:'amber',face:'cool',hat:'⭐',item:'✨'},move:'star',line:'반짝반짝, 별이 됐어.'},
 {days:30,name:'임금 방울',size:1,look:{color:'sand',face:'smile',hat:'👑'},move:'cheer',line:'서른 날을 함께 놀았어. 고마워!'},
];
export const growStage=(days:number):GrowStage=>[...GROW_STAGES].reverse().find(s=>s.days<=days)??GROW_STAGES[0];
/** 다음 모습까지 며칠 더 놀면 되는지. 다 자랐으면 null. */
export function daysToNext(days:number):number|null{const next=GROW_STAGES.find(s=>s.days>days);return next?next.days-days:null;}
