import {CLASS_TASK_SECONDS} from '../domain/phoneClassMode';
import {phonePlayerRange,phoneRecordValid,type PhonePlay,type PhoneRecord} from '../domain/phonePlayCatalog';
import {adaptClassicPlay} from '../domain/phonePlayClassicsMode';
import {seatedPlay} from '../domain/phoneTaskRules';
import {isCount,isPace,type PlayResume} from './playResume';

const LEVELS=['쉬운 방법','기본 방법','추가 도전'];
interface Common {seated:boolean;level:string;pace:number;sound:boolean;/** 움직임 빙고에서 지운 칸. */bingo:boolean[]}
/** 준비물 없는 놀이. device: 과제마다 기록하는 진행, class: 반 전체 진행(기록은 끝에 한 번). */
export type PhoneDeviceResume=Common&{mode:'device';records:PhoneRecord[];players:number;compact:boolean;voice:boolean};
export type PhoneClassResume=Common&{mode:'class';/** 0~2 과제, 3이면 기록 화면. */round:number;taskSeconds:number;seed:number;movedMs:number};
export type PhoneResume=PhoneDeviceResume|PhoneClassResume;

const text=(v:unknown)=>v===undefined||typeof v==='string'&&v.length<=80;
const texts=(v:unknown)=>v===undefined||Array.isArray(v)&&v.length<=12&&v.every(x=>typeof x==='string'&&x.length<=80);
export function parsePhoneResume({step,data:d}:PlayResume,play:PhonePlay,solo:boolean):PhoneResume|null{
 if(typeof d.level!=='string'||!LEVELS.includes(d.level)||!isPace(d.pace)||!Array.isArray(d.bingo)||step<1)return null;
 const common:Common={seated:d.seated===true,level:d.level,pace:d.pace,sound:d.sound!==false,bingo:Array.from({length:9},(_,i)=>(d.bingo as unknown[])[i]===true)};
 if(d.mode==='class')return !solo&&step<=3&&(CLASS_TASK_SECONDS as readonly unknown[]).includes(d.taskSeconds)&&isCount(d.seed,1e9)&&isCount(d.movedMs,7200000)
  ?{...common,mode:'class',round:step,taskSeconds:d.taskSeconds as number,seed:d.seed,movedMs:d.movedMs}:null;
 const range=phonePlayerRange(play);
 if(d.mode!=='device'||!Array.isArray(d.records)||d.records.length!==step||step>2||!(solo?d.players===1:isCount(d.players,range.max,range.min)))return null;
 const players=d.players as number,p=adaptClassicPlay(play,d.level==='쉬운 방법',players),records=d.records as PhoneRecord[];
 // 앉아서 한 기록은 앉은 동작으로 확인한다. 예전 버전은 앉아서 해도 서서 하는 동작으로 적었으므로 그 기록도 버리지 않는다.
 const plays=d.seated===true?[seatedPlay(p,true),p]:[p];
 return records.every((r,i)=>r.round===i&&plays.some(x=>phoneRecordValid(x,r,players))&&text(r.before)&&text(r.after)&&text(r.fill)&&texts(r.created)&&(r.strategy===undefined||['core','small','seated'].includes(r.strategy)))
  ?{...common,mode:'device',records,players,compact:d.compact===true,voice:d.voice===true}:null;
}
/**
 * 방금 마친 반 전체 진행의 설정(시간·방법·빠르기)만 남기고 첫 과제부터 새로 시작하게 만든다. 반 전체 진행이 아니었으면 null.
 * 씨앗의 홀짝을 앞 판과 반대로 뽑아, 몸짓 전달(066)이 비교할 때 모두 본 순서를 다시 내지 않게 한다.
 */
export function phoneAgain(last:PlayResume,play:PhonePlay,seed=Math.floor(Math.random()*5e8)*2+(Number(last.data.seed)%2?0:1)):PhoneClassResume|null{
 const saved=parsePhoneResume(last,play,false);
 return saved?.mode==='class'?{...saved,round:0,movedMs:0,seed,bingo:Array(9).fill(false)}:null;
}
