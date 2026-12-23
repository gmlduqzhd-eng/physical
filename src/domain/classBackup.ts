import {parseProgress,type ClassProgress} from './classProgress';
import {parseJourney,type JourneyStamp} from './classJourney';
import {DEFAULT_CLASS_ID,parseRoster,type ClassRoster} from './classRoster';
import {parseSeriesProgress,type SeriesProgress} from './sportSeries';

/**
 * 기록 보관 파일: 반 목록과 반마다의 반응 기록·원정 지도 도장·종목 연속 차시 진행. 학생 정보는 없다.
 * 컴퓨터를 바꾸거나 브라우저 기록을 지우기 전에 파일로 받아 두고, 새 기기에서 가져온다.
 *
 * 파일에는 덤(BackupExtras)이 더 들어간다: 반마다 '해 봤어요' 표시(done)와 이번 주 계획(week),
 * 모든 반이 함께 쓰는 선생님 메모·즐겨찾기·가진 준비물·종목 메달·리그전(device). 있을 때만 적는다.
 * 선생님 계정 보관은 이 덤을 올리지 않는다(메모는 직접 쓴 글이라서). 그래서 buildBackup은 덤을 모른다.
 */
export const BACKUP_KIND='physical-class-backup';
export const BACKUP_VERSION=1;
export const MAX_BACKUP_BYTES=5*1024*1024;
/** series: 종목 연속 차시에서 마친 차시. 하나도 없으면 적지 않는다(예전 보관 파일과 같은 모양). */
export interface ClassBackupEntry {id:string;name:string;progress:ClassProgress;journey:JourneyStamp[];series?:SeriesProgress}
export interface ClassBackupData {progress:ClassProgress;journey:JourneyStamp[];series:SeriesProgress}
export interface ClassBackup {kind:typeof BACKUP_KIND;version:number;savedAt:string;current:string;classes:ClassBackupEntry[]}

export function buildBackup(roster:ClassRoster,read:(classId:string)=>{progress:unknown;journey:unknown;series?:unknown},savedAt:string):ClassBackup{
 return {kind:BACKUP_KIND,version:BACKUP_VERSION,savedAt,current:roster.current,classes:roster.classes.map(c=>{const data=read(c.id);const series=parseSeriesProgress(data.series);return {id:c.id,name:c.name,progress:parseProgress(data.progress),journey:parseJourney(data.journey),...(Object.keys(series).length?{series}:{})};})};
}

/** 파일 내용을 믿지 않고 걸러 낸다. 우리 파일이 아니면 null. */
export function parseBackup(raw:unknown):{roster:ClassRoster;data:Map<string,ClassBackupData>}|null{
 if(!raw||typeof raw!=='object')return null;
 const input=raw as Partial<ClassBackup>;
 if(input.kind!==BACKUP_KIND||typeof input.version!=='number'||input.version>BACKUP_VERSION||!Array.isArray(input.classes))return null;
 const roster=parseRoster({classes:input.classes,current:input.current}),data=new Map<string,ClassBackupData>();
 for(const c of roster.classes){
  const entry=input.classes.find(e=>e&&typeof e==='object'&&String((e as ClassBackupEntry).id)===c.id) as ClassBackupEntry|undefined;
  data.set(c.id,{progress:parseProgress(entry?.progress),journey:parseJourney(entry?.journey),series:parseSeriesProgress(entry?.series)});
 }
 if(!data.has(DEFAULT_CLASS_ID))return null;
 return {roster,data};
}

/** 파일에만 담는 덤. 걸러 낸 값이고, 파일에 없던 것은 칸 자체가 없다(가져올 때 그 자리는 건드리지 않는다). */
export interface BackupExtras {
 classes:Map<string,{done?:Record<string,boolean>;week?:{weekKey:string;lessons:readonly unknown[]}}>;
 device:{notes?:Record<string,unknown>;favorites?:string[];gear?:string[];medals?:Record<string,{gold:number;silver:number;bronze:number}>;league?:{teams:number;scores:Record<string,unknown>}};
}
/** 모든 반이 함께 쓰는 기록의 이름. 화면 문구와 가져오기 안내가 같은 말을 쓴다. */
export const DEVICE_RECORD_LABEL:Record<keyof BackupExtras['device'],string>={notes:'선생님 메모',favorites:'즐겨찾기',gear:'가진 준비물',medals:'종목 메달',league:'리그전 점수'};
const DEVICE_RECORDS=Object.keys(DEVICE_RECORD_LABEL) as (keyof BackupExtras['device'])[];
/** 파일에 든, 모든 반이 함께 쓰는 기록 한 줄(없으면 빈 글). */
export function deviceSummary({device:d}:BackupExtras):string{
 const count:Record<keyof BackupExtras['device'],string>={
  notes:`${Object.keys(d.notes??{}).length}개`,favorites:`${d.favorites?.length??0}개`,gear:`${d.gear?.length??0}가지`,
  medals:`${Object.values(d.medals??{}).reduce((a,m)=>a+m.gold+m.silver+m.bronze,0)}개`,league:`${Object.keys(d.league?.scores??{}).length}경기`};
 return DEVICE_RECORDS.filter(k=>d[k]).map(k=>`${DEVICE_RECORD_LABEL[k]} ${count[k]}`).join(' · ');
}
/** 파일에 들어 있지 않아 이 기기의 것을 그대로 두는 기록의 이름. */
export function keptRecords(extras:BackupExtras):string[]{
 const all=[...extras.classes.values()];
 return [...(all.some(c=>c.done)?[]:['‘해 봤어요’ 표시']),...(all.some(c=>c.week)?[]:['이번 주 계획']),...DEVICE_RECORDS.filter(k=>!extras.device[k]).map(k=>DEVICE_RECORD_LABEL[k])];
}

/** 보관 파일에 든 내용 한 줄 요약(가져오기 전에 보여 준다). */
export function backupSummary(parsed:NonNullable<ReturnType<typeof parseBackup>>&{extras?:BackupExtras}):string{
 return parsed.roster.classes.map(c=>{const d=parsed.data.get(c.id)!;const lessons=Object.values(d.series).reduce((a,v)=>a+v.length,0);const more=parsed.extras?.classes.get(c.id),done=Object.keys(more?.done??{}).length;return `${c.name}: ${d.progress.plays.length}판 · 도장 ${d.journey.length}개${lessons?` · 연속 차시 ${lessons}개`:''}${done?` · ‘해 봤어요’ 표시 ${done}개`:''}${more?.week?' · 이번 주 계획':''}`;}).join(' / ');
}
