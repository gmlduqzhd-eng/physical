import {questAccurate,questDuration,safeRoute,type QuestRecord,type QuestRound,type QuestSettings} from '../domain/movementQuests';
import {isCount,isPace,isRecordOf,type PlayResume} from './playResume';

/** 신체 미션: 확인한 작전 기록과 그 판의 참여 방법. 다음 작전 고르기부터 이어 한다. */
export type QuestResume={settings:QuestSettings;records:QuestRecord[];pace:number;compact:boolean;sound:boolean;voice:boolean};
export function parseQuestResume({step,data:d}:PlayResume,{solo,team,minPlayers=1,maxPlayers,build}:{solo:boolean;team:boolean;/** 함께할 때 고를 수 있는 가장 적은 인원(혼자 연습에는 보지 않는다). */minPlayers?:number;maxPlayers:number;build:(round:number,settings:QuestSettings,choice?:string)=>QuestRound}):QuestResume|null{
 const s=d.settings;
 if(!isRecordOf(s)||typeof s.seated!=='boolean'||typeof s.gentle!=='boolean'||typeof s.practice!=='boolean'||((solo||!team)&&!s.practice)||!isCount(s.players,maxPlayers,s.practice?1:minPlayers)||!isCount(s.seed,1e9)||!isPace(d.pace))return null;
 const settings:QuestSettings={seated:s.seated,gentle:s.gentle,practice:s.practice,players:s.players,seed:s.seed};
 if(!Array.isArray(d.records)||d.records.length!==step||step<1||step>2)return null;
 const records=d.records as QuestRecord[];
 // 마지막에 questResult가 하는 검사와 같다: 여기서 걸러야 세 작전을 다 하고 기록하지 못하는 일이 없다.
 const fine=records.every((r,i)=>{
  if(!isRecordOf(r)||typeof r.choice!=='string')return false;
  const plan=build(i,settings,r.choice),choice=plan.choices.find(c=>c.id===r.choice);
  return r.round===i&&!!choice&&(!plan.decision||choice.id===plan.decision.answer)&&(!choice.path||safeRoute(choice.path,plan.blocked!))&&(r.outcome==='complete'||r.outcome==='partial')
   &&Number.isFinite(r.activeMs)&&r.activeMs>=(plan.timing?1000:questDuration(plan))&&r.activeMs<=7200000&&isCount(r.retries,999)
   &&(r.answer===undefined||Array.isArray(r.answer)&&r.answer.every(a=>typeof a==='string'))&&(r.reflection===undefined||!!plan.reflection?.options.includes(r.reflection))
   &&(r.outcome!=='complete'||questAccurate(plan,r));
 });
 return fine?{settings,records,pace:d.pace,compact:d.compact===true,sound:d.sound!==false,voice:d.voice===true}:null;
}
