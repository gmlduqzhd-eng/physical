import {parseProgress,totalPlays,withoutNotes,type ClassProgress} from './classProgress';
import {parseJourney,type JourneyStamp} from './classJourney';
import {DEFAULT_CLASS_ID,parseRoster,type ClassRoster} from './classRoster';
import {parseSeriesProgress,type SeriesProgress} from './sportSeries';
import {parseClassTwist,type ClassTwistPick} from './classTwistPick';
import {parseClassAnimals,type ClassAnimal} from './classAnimalPick';

/**
 * 기록 보관 파일: 반 목록과 반마다의 반응 기록·원정 지도 도장·종목 연속 차시 진행. 학생 정보는 없다.
 * 컴퓨터를 바꾸거나 브라우저 기록을 지우기 전에 파일로 받아 두고, 새 기기에서 가져온다.
 *
 * 파일에는 덤(BackupExtras)이 더 들어간다: 반마다 '해 봤어요' 표시(done)·이번 주 계획(week)·종목 메달(medals)·리그전(league),
 * 모든 반이 함께 쓰는 선생님 메모·즐겨찾기·가진 준비물(device). 있을 때만 적는다.
 * 선생님 계정 보관은 이 덤을 올리지 않는다(메모는 직접 쓴 글이라서). 그래서 buildBackup은 덤을 모른다.
 * 반응에 붙인 한 줄 메모도 직접 쓴 글이라 계정에 올릴 때는 뺀다(accountCopy).
 */
export const BACKUP_KIND='physical-class-backup';
export const BACKUP_VERSION=1;
export const MAX_BACKUP_BYTES=5*1024*1024;
/** series: 종목 연속 차시에서 마친 차시. 하나도 없으면 적지 않는다(예전 보관 파일과 같은 모양). twist: 수업 끝에 고른 판 규칙. 고른 반에만 있다. animals: '우리 반 동물 발명'에서 만든 동물. 만든 반에만 있다. */
export interface ClassBackupEntry {id:string;name:string;progress:ClassProgress;journey:JourneyStamp[];series?:SeriesProgress;twist?:ClassTwistPick;animals?:ClassAnimal[]}
export interface ClassBackupData {progress:ClassProgress;journey:JourneyStamp[];series:SeriesProgress;twist?:ClassTwistPick;animals?:ClassAnimal[]}
export interface ClassBackup {kind:typeof BACKUP_KIND;version:number;savedAt:string;current:string;classes:ClassBackupEntry[];/** 계정에서 한 줄 메모만 지우고 다시 올린 것이면, 지우기 전 기록이 저장된 시각(내용은 그때와 같다) */notesRemovedFrom?:string}

export function buildBackup(roster:ClassRoster,read:(classId:string)=>{progress:unknown;journey:unknown;series?:unknown;twist?:unknown;animals?:unknown},savedAt:string):ClassBackup{
 return {kind:BACKUP_KIND,version:BACKUP_VERSION,savedAt,current:roster.current,classes:roster.classes.map(c=>{const data=read(c.id);const series=parseSeriesProgress(data.series),twist=parseClassTwist(data.twist),animals=parseClassAnimals(data.animals);return {id:c.id,name:c.name,progress:parseProgress(data.progress),journey:parseJourney(data.journey),...(Object.keys(series).length?{series}:{}),...(twist?{twist}:{}),...(animals.length?{animals}:{})};})};
}

/** 계정에 올릴 한 벌: 반응에 붙인 한 줄 메모를 뺀다. 서버에서 읽은 것에도 써서, 메모가 들어 있던 예전 것과도 같은 내용인지 견준다. */
export const accountCopy=<T extends Pick<ClassBackup,'classes'>>(backup:T):T=>({...backup,classes:backup.classes.map(c=>Array.isArray(c?.progress?.reasons)?{...c,progress:withoutNotes(c.progress)}:c)});
/** 계정에 있는 기록에 예전에 올라간 한 줄 메모가 남아 있는지. */
export const hasNotes=(backup:Pick<ClassBackup,'classes'>):boolean=>backup.classes.some(c=>Array.isArray(c?.progress?.reasons)&&c.progress.reasons.some(r=>!!r?.note));

/** 파일 내용을 믿지 않고 걸러 낸다. 우리 파일이 아니면 null. */
export function parseBackup(raw:unknown):{roster:ClassRoster;data:Map<string,ClassBackupData>}|null{
 if(!raw||typeof raw!=='object')return null;
 const input=raw as Partial<ClassBackup>;
 if(input.kind!==BACKUP_KIND||typeof input.version!=='number'||input.version>BACKUP_VERSION||!Array.isArray(input.classes))return null;
 const roster=parseRoster({classes:input.classes,current:input.current}),data=new Map<string,ClassBackupData>();
 for(const c of roster.classes){
  const entry=input.classes.find(e=>e&&typeof e==='object'&&String((e as ClassBackupEntry).id)===c.id) as ClassBackupEntry|undefined;
  const twist=parseClassTwist(entry?.twist),animals=parseClassAnimals(entry?.animals);
  data.set(c.id,{progress:parseProgress(entry?.progress),journey:parseJourney(entry?.journey),series:parseSeriesProgress(entry?.series),...(twist?{twist}:{}),...(animals.length?{animals}:{})});
 }
 if(!data.has(DEFAULT_CLASS_ID))return null;
 return {roster,data};
}

/** 파일에만 담는 덤. 걸러 낸 값이고, 파일에 없던 것은 칸 자체가 없다(가져올 때 그 자리는 건드리지 않는다). */
export interface BackupExtras {
 classes:Map<string,{done?:Record<string,boolean>;week?:{weekKey:string;lessons:readonly unknown[]};/** 학기 계획 */term?:object;/** 종목 메달 */medals?:Record<string,{gold:number;silver:number;bronze:number}>;/** 리그전 점수 */league?:{teams:number;scores:Record<string,unknown>}}>;
 device:{notes?:Record<string,unknown>;favorites?:string[];gear?:string[]};
}
/** 모든 반이 함께 쓰는 기록의 이름. 화면 문구와 가져오기 안내가 같은 말을 쓴다. */
export const DEVICE_RECORD_LABEL:Record<keyof BackupExtras['device'],string>={notes:'선생님 메모',favorites:'즐겨찾기',gear:'가진 준비물'};
/** 반마다 따로 두는 덤의 이름. */
export const CLASS_RECORD_LABEL={done:'‘해 봤어요’ 표시',week:'이번 주 계획',term:'학기 계획',medals:'종목 메달',league:'리그전 점수'} as const;
type ClassRecord=keyof typeof CLASS_RECORD_LABEL;
const CLASS_RECORDS=Object.keys(CLASS_RECORD_LABEL) as ClassRecord[];
/** 파일에 이 덤을 가진 반이 하나라도 있는지. 하나도 없으면(예전 파일) 이 기기의 것을 그대로 둔다. */
export const hasClassRecord=(extras:BackupExtras|undefined,name:ClassRecord)=>[...(extras?.classes.values()??[])].some(c=>c[name]);
const DEVICE_RECORDS=Object.keys(DEVICE_RECORD_LABEL) as (keyof BackupExtras['device'])[];
/** 모든 반이 함께 쓰는 기록마다 몇 개인지. */
function deviceCounts({device:d}:BackupExtras):Record<keyof BackupExtras['device'],string>{
 return {
  notes:`${Object.keys(d.notes??{}).length}개`,favorites:`${d.favorites?.length??0}개`,gear:`${d.gear?.length??0}가지`};
}
/** 파일에 든, 모든 반이 함께 쓰는 기록 한 줄(없으면 빈 글). */
export function deviceSummary(extras:BackupExtras):string{
 const count=deviceCounts(extras);
 return DEVICE_RECORDS.filter(k=>extras.device[k]).map(k=>`${DEVICE_RECORD_LABEL[k]} ${count[k]}`).join(' · ');
}
/** 파일에 들어 있지 않아 이 기기의 것을 그대로 두는 기록의 이름. */
export function keptRecords(extras:BackupExtras):string[]{
 return [...CLASS_RECORDS.filter(k=>!hasClassRecord(extras,k)).map(k=>CLASS_RECORD_LABEL[k]),...DEVICE_RECORDS.filter(k=>!extras.device[k]).map(k=>DEVICE_RECORD_LABEL[k])];
}

type Contents=NonNullable<ReturnType<typeof parseBackup>>&{extras?:BackupExtras};
/** 한 반에 든 것 한 줄: '120판 · 도장 14개 · …'. */
function classLine(parsed:Contents,id:string,show:(name:ClassRecord)=>boolean=()=>true):string{
 const d=parsed.data.get(id)!,lessons=Object.values(d.series).reduce((a,v)=>a+v.length,0),more=parsed.extras?.classes.get(id),done=Object.keys(more?.done??{}).length;
 const medals=Object.values(more?.medals??{}).reduce((a,m)=>a+m.gold+m.silver+m.bronze,0),league=Object.keys(more?.league?.scores??{}).length;
 return `${totalPlays(d.progress)}판 · 도장 ${d.journey.length}개${lessons?` · 연속 차시 ${lessons}개`:''}${show('done')&&done?` · ‘해 봤어요’ 표시 ${done}개`:''}${show('week')&&more?.week?' · 이번 주 계획':''}${show('term')&&more?.term?' · 학기 계획':''}${show('medals')&&medals?` · 종목 메달 ${medals}개`:''}${show('league')&&league?` · 리그전 ${league}경기`:''}`;
}
/** 보관 파일에 든 내용 한 줄 요약(가져오기 전에 보여 준다). */
export const backupSummary=(parsed:Contents):string=>parsed.roster.classes.map(c=>`${c.name}: ${classLine(parsed,c.id)}`).join(' / ');

export interface CompareRow {name:string;now:string;next:string;/** 가져올 기록에 없어서 이 기기에서 지워지는 반 */ lost?:true}
/** 가져오기 전에 나란히 보여 줄 줄: 반마다, 그리고 모든 반이 함께 쓰는 기록 가운데 파일에 든 것(바뀌는 것)만. */
export function compareBackups(now:Contents,next:Contents):CompareRow[]{
 // 파일에 '해 봤어요'나 이번 주 계획이 아예 없으면 그 칸은 이 기기 것을 그대로 두므로, 사라지는 것처럼 보이지 않게 뺀다.
 const rows:CompareRow[]=next.roster.classes.map(c=>({name:c.name,now:now.data.has(c.id)?classLine(now,c.id,name=>hasClassRecord(next.extras,name)):'이 기기에 없어요',next:classLine(next,c.id)}));
 for(const c of now.roster.classes)if(!next.data.has(c.id))rows.push({name:c.name,now:classLine(now,c.id),next:'지워져요',lost:true});
 const extras=next.extras;
 if(!extras)return rows;
 const a=deviceCounts(now.extras??{classes:new Map(),device:{}}),b=deviceCounts(extras);
 return rows.concat(DEVICE_RECORDS.filter(k=>extras.device[k]).map(k=>({name:DEVICE_RECORD_LABEL[k],now:a[k],next:b[k]})));
}
