import type {ClassProgress} from './classProgress';
import {AVAILABLE_GAMES} from './gamesData';
import {isLowOnly} from './featuredGames';

/**
 * 함께 채우는 도장판(1~2학년): 놀이를 한 번 마칠 때마다 그림 한 조각이 나타난다. 열두 조각이면 그림이 완성된다.
 * 팀 점수도 순위도 없다. 이미 이 기기에 남는 반 기록(classProgress)으로만 세므로 따로 저장하는 것이 없다.
 */
export interface StampPiece {emoji:string;name:string;/** 그림 안 자리(%). */x:number;y:number;/** 크기(작음 1 · 보통 2 · 큼 3). */size:1|2|3}
export interface StampBoard {id:string;name:string;done:string;pieces:readonly StampPiece[]}
type Row=[emoji:string,name:string,x:number,y:number,size:1|2|3];
const board=(id:string,name:string,done:string,...rows:Row[]):StampBoard=>({id,name,done,pieces:rows.map(([emoji,label,x,y,size])=>({emoji,name:label,x,y,size}))});
export const STAMP_BOARDS:readonly StampBoard[]=[
 board('garden','꽃밭','꽃밭에 꽃이 활짝 피었어요!',
  ['☀️','해',88,16,3],['🌳','나무',12,42,3],['🌷','튤립',30,78,2],['🌻','해바라기',46,66,3],['🐝','벌',58,36,1],['🌼','들꽃',62,82,2],
  ['🦋','나비',36,30,2],['🏡','집',80,56,3],['🐞','무당벌레',18,86,1],['🐰','토끼',76,86,2],['☁️','구름',62,14,2],['🐦','새',28,12,2]),
 board('sea','바닷속','바닷속 친구들이 다 모였어요!',
  ['🐠','열대어',30,34,2],['🪸','산호',12,82,3],['🐙','문어',72,72,3],['🐚','조개',34,88,1],['🐢','거북',52,50,3],['🫧','물방울',44,16,2],
  ['🐡','복어',84,38,2],['🦀','게',54,88,2],['🐋','고래',74,16,3],['⭐','불가사리',90,88,1],['🐟','물고기',14,52,2],['🌿','바다풀',26,68,2]),
 board('space','우주','우주여행 준비를 마쳤어요!',
  ['🚀','로켓',48,50,3],['🌍','지구',14,78,3],['🌙','달',84,18,3],['⭐','별',30,18,2],['🪐','고리 행성',74,54,3],['🛰️','인공위성',58,20,2],
  ['👽','외계인',88,82,2],['☄️','혜성',12,28,2],['👩‍🚀','우주인',34,68,2],['✨','반짝이는 별',44,86,1],['🛸','비행접시',62,82,2],['🌟','큰 별',28,42,1]),
 board('forest','숲속 잔치','숲속 잔치가 시작됐어요!',
  ['🌲','나무',10,40,3],['🐻','곰',30,66,3],['🦊','여우',50,74,2],['🍄','버섯',16,86,1],['🦉','부엉이',14,14,2],['🐿️','다람쥐',70,82,2],
  ['🎂','케이크',50,44,3],['🎈','풍선',36,22,2],['🦌','사슴',88,58,3],['🍎','사과',64,60,1],['🌈','무지개',72,18,3],['🦔','고슴도치',88,88,1]),
 board('snow','눈 마을','눈 마을에 불이 켜졌어요!',
  ['⛄','눈사람',50,62,3],['🎄','겨울나무',16,50,3],['❄️','눈송이',32,16,1],['🏠','집',82,54,3],['🛷','썰매',32,84,2],['🧣','목도리',64,84,1],
  ['🐧','펭귄',70,72,2],['🌙','달',86,14,2],['☃️','꼬마 눈사람',14,84,2],['🧤','장갑',88,86,1],['✨','별빛',58,20,2],['🦊','여우',36,56,2]),
];
export const STAMPS_PER_BOARD=12;

/** 도장이 되는 활동: 1~2학년만 하는 놀이. */
const LOW_ONLY_IDS=new Set(AVAILABLE_GAMES.filter(isLowOnly).map(g=>g.type));
export const countsForStamp=(gameId:string)=>LOW_ONLY_IDS.has(gameId);

export interface StampView {board:StampBoard;/** 몇 번째 그림인지(1부터). */no:number;/** 이 그림에 찍힌 도장 수. */filled:number;/** 지금까지 모은 도장. */total:number;
 /** 이번에 새로 찍힌 조각 번호. */fresh:number[];/** 방금(또는 마지막으로) 그림을 다 채웠는지. */complete:boolean;/** 다 채운 그림 수. */finished:number}
/**
 * 도장판 모습. since를 주면 그때부터 찍힌 도장을 '새 도장'으로 알려 준다.
 * 그림을 딱 다 채웠으면 빈 새 그림 대신 완성한 그림을 보여 준다(다음 도장부터 새 그림).
 */
export function stampView(p:ClassProgress,since=Infinity):StampView{
 const stamps=p.plays.filter(x=>countsForStamp(x.id)),total=stamps.length;
 const complete=total>0&&total%STAMPS_PER_BOARD===0;
 const no=complete?total/STAMPS_PER_BOARD:Math.floor(total/STAMPS_PER_BOARD)+1;
 const filled=complete?STAMPS_PER_BOARD:total%STAMPS_PER_BOARD;
 const gained=Math.min(filled,stamps.filter(x=>x.at>=since).length);
 return {board:STAMP_BOARDS[(no-1)%STAMP_BOARDS.length],no,filled,total,fresh:Array.from({length:gained},(_,i)=>filled-gained+i),complete,finished:Math.floor(total/STAMPS_PER_BOARD)};
}
/** 도장판 아래 한 줄. */
export const stampLine=(v:StampView)=>v.complete?v.board.done:v.filled===0?'놀이를 하나 마치면 첫 그림이 나타나요.':`${STAMPS_PER_BOARD-v.filled}개만 더 모으면 ${v.board.name} 그림이 완성돼요.`;
