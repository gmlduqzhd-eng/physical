import {SOLO_PLAY_BY_ID} from './index.js';
import {readMade} from './making.js';
/**
 * 움직임 도감: 혼자 하는 놀이를 마칠 때마다 그 놀이의 물방울 친구가 모인다.
 * 이름·번호 없이 이 기기에만 남는다. 쉬었다고 줄어들지 않는다.
 */
export interface SoloBook {
 /** 놀이마다 마친 횟수. */cards:Record<string,number>;
 /** 놀이를 한 날(YYYY-MM-DD, 겹치지 않음). */days:string[];
 /** 내 최고 기록(놀이:방법 → 수). */best:Record<string,number>;
 /** 모험마다 본 결말. */ends:Record<string,string[]>;
 /** 내가 만든 동작과 춤(새것부터). */made:string[];
}
export const EMPTY_BOOK:SoloBook={cards:{},days:[],best:{},ends:{},made:[]};
const DAY=/^\d{4}-\d{2}-\d{2}$/;
const MAX=9999;
/** 만든 것은 가장 새로운 열두 개까지 남긴다. */
export const MADE_MAX=12;
const object=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
export function parseBook(raw:unknown):SoloBook{
 const r=object(raw),cards:SoloBook['cards']={},best:SoloBook['best']={},ends:SoloBook['ends']={};
 for(const [id,n] of Object.entries(object(r.cards)))if(SOLO_PLAY_BY_ID.has(id)&&Number.isInteger(n)&&(n as number)>0)cards[id]=Math.min(MAX,n as number);
 for(const [key,n] of Object.entries(object(r.best)))if(SOLO_PLAY_BY_ID.has(key.split(':')[0])&&key.length<60&&typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=MAX)best[key]=n;
 for(const [id,list] of Object.entries(object(r.ends)))if(SOLO_PLAY_BY_ID.has(id)&&Array.isArray(list))ends[id]=[...new Set(list.filter((e):e is string=>typeof e==='string'&&/^[a-z0-9-]{1,20}$/.test(e)))].slice(0,12);
 const days=Array.isArray(r.days)?[...new Set(r.days.filter((d):d is string=>typeof d==='string'&&DAY.test(d)))].sort():[];
 const made=Array.isArray(r.made)?[...new Set(r.made.filter((c):c is string=>typeof c==='string'&&readMade(c)!==null))].slice(0,MADE_MAX):[];
 return {cards,days,best,ends,made};
}
/** 놀이 한 판을 마쳤다. */
export const addPlay=(book:SoloBook,id:string,day:string):SoloBook=>!SOLO_PLAY_BY_ID.has(id)?book:{...book,cards:{...book.cards,[id]:Math.min(MAX,(book.cards[id]??0)+1)},days:DAY.test(day)&&!book.days.includes(day)?[...book.days,day].sort():book.days};
export function addBest(book:SoloBook,key:string,value:number,better:'low'|'high'):SoloBook{
 const before=book.best[key];
 return before!==undefined&&(better==='low'?value>=before:value<=before)?book:{...book,best:{...book.best,[key]:value}};
}
export const addEnding=(book:SoloBook,id:string,ending:string):SoloBook=>book.ends[id]?.includes(ending)?book:{...book,ends:{...book.ends,[id]:[...(book.ends[id]??[]),ending]}};
export const addMade=(book:SoloBook,code:string):SoloBook=>readMade(code)?{...book,made:[code,...book.made.filter(c=>c!==code)].slice(0,MADE_MAX)}:book;
export const friendCount=(book:SoloBook)=>Object.keys(book.cards).length;
