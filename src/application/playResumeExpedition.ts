import type {ExpeditionSpec} from '../domain/expeditionGames';
import {paceExpedition} from '../domain/expeditionRevamps';
import {checkExpeditionAnswer,createExpeditionRound,validateExpeditionRecord,type ExpeditionRecord,type ExpeditionRound} from '../domain/expeditionRules';
import {paceExpeditionSteps} from '../domain/fourthGameRules';
import {seededRandom} from '../domain/funLoop';
import {isCount,isPace,isRecordOf,type PlayResume} from './playResume';

/** 라운드 하나를 다시 똑같이 만드는 데 필요한 값(길·순서·문제는 씨앗으로 정해진다). */
export interface ExpeditionDraft {seed:number;gentle:boolean;pace:number}
export const draftExpedition=(game:ExpeditionSpec,round:number,players:number,seed:number):ExpeditionRound=>createExpeditionRound(game,round,players,seededRandom(seed*31+round));
export const buildExpedition=(game:ExpeditionSpec,round:number,players:number,d:ExpeditionDraft):ExpeditionRound=>paceExpeditionSteps(paceExpedition([draftExpedition(game,round,players,d.seed)],d.gentle),d.pace)[0];

/** 원정: 확인한 라운드 기록과 라운드마다의 씨앗. 다음 라운드의 준비 신호부터 이어 한다. */
export type ExpeditionResume={drafts:ExpeditionDraft[];plans:ExpeditionRound[];records:ExpeditionRecord[];players:number;alternative:boolean;gentle:boolean;pace:number;compact:boolean;sound:boolean;source:'self-report'|'peer-report'};
export function parseExpeditionResume({step,data:d}:PlayResume,game:ExpeditionSpec,{min,max}:{min:number;max:number}):ExpeditionResume|null{
 if(!isCount(d.players,max,min)||!isPace(d.pace)||!Array.isArray(d.drafts)||d.drafts.length!==game.rounds||!d.drafts.every(x=>isRecordOf(x)&&isCount(x.seed,2e9)&&typeof x.gentle==='boolean'&&isPace(x.pace)))return null;
 if(!Array.isArray(d.records)||d.records.length!==step||step<1||step>=game.rounds)return null;
 const players=d.players,drafts=d.drafts as ExpeditionDraft[],records=d.records as ExpeditionRecord[],plans=drafts.map((x,i)=>buildExpedition(game,i,players,x));
 const fine=records.every((r,i)=>{
  const plan=plans[i],quiet=r.outcome==='rest'||r.outcome==='observe';
  return r.round===i+1&&r.kind===plan.kind&&['complete','partial','rest','observe'].includes(r.outcome??'')&&(r.source==='self-report'||r.source==='peer-report')
   &&r.counts.length===plan.targets.length&&r.checks.every(c=>plan.checks.includes(c))&&r.answer.every(a=>typeof a==='string'&&a.length<=80)&&r.elapsedMs<=7200000
   &&(r.arrivals===undefined||r.arrivals.length===players&&r.arrivals.every(t=>Number.isFinite(t)))
   &&r.correct===(!quiet&&checkExpeditionAnswer(game,plan,r.answer,players))&&validateExpeditionRecord(plan,r,players)===null;
 });
 return fine?{drafts,plans,records,players,alternative:d.alternative===true,gentle:d.gentle===true,pace:d.pace,compact:d.compact===true,sound:d.sound!==false,source:d.source==='peer-report'?'peer-report':'self-report'}:null;
}
