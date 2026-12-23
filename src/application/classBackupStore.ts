import {MAX_BACKUP_BYTES,buildBackup,parseBackup,type BackupExtras,type ClassBackup} from '../domain/classBackup';
import {classStorageKey} from '../domain/classRoster';
import {CLASS_DATA_KEYS,getRoster,replaceRoster} from './classRosterStore';
import {ROOM_RECORDS_KEY} from './closeoutRecords';
import {noteBackedUp} from './backupMarkStore';
import {readJsonStorage,removeStorage,writeStorage} from './browserStorage';
import {announceRecords} from './storageSync';

const [PROGRESS,JOURNEY,WEEK,DONE,SERIES]=CLASS_DATA_KEYS;
/** 모든 반이 함께 쓰는 기록의 저장 자리. 보관 파일에만 담고 계정에는 올리지 않는다. */
export const DEVICE_RECORD_KEYS:Record<keyof BackupExtras['device'],string>={notes:'physical_activity_notes_v1',favorites:'physical_favorites',gear:'physical_owned_gear_v1',medals:'physical_class_medals_v1',league:'physical_class_league_v1'};
const readJson=(key:string):unknown=>{try{const raw=window.localStorage.getItem(key);return raw?JSON.parse(raw):null;}catch{return null;}};

/** 지금 기기의 모든 반 기록을 계정에 올릴 글로 만든다. 메모처럼 직접 쓴 글과 이 기기에만 두는 표시는 넣지 않는다. */
export function exportBackupText(now=new Date()):string{
 return JSON.stringify(buildBackup(getRoster(),id=>({progress:readJson(classStorageKey(PROGRESS,id)),journey:readJson(classStorageKey(JOURNEY,id)),series:readJson(classStorageKey(SERIES,id))}),now.toISOString()));
}
/** 값이 들어 있을 때만 칸을 만든다(빈 칸은 적지 않는다). */
const filled=<K extends string>(name:K,value:unknown)=>value&&typeof value==='object'&&Object.keys(value).length?{[name]:value}:{};
/** 보관 파일 글: 계정에 올리는 내용 + 반마다 '해 봤어요'·이번 주 계획 + 메모·즐겨찾기·준비물·메달·리그전. */
export function exportFileText(now=new Date()):string{
 const base=JSON.parse(exportBackupText(now)) as ClassBackup,device=Object.assign({},...Object.entries(DEVICE_RECORD_KEYS).map(([name,key])=>filled(name,readJsonStorage(key))));
 return JSON.stringify({...base,classes:base.classes.map(c=>({...c,...filled('done',readJsonStorage(classStorageKey(DONE,c.id))),...filled('week',readJsonStorage(classStorageKey(WEEK,c.id)))})),...filled('device',device)});
}
export function downloadBackup(now=new Date()){
 const blob=new Blob([exportFileText(now)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download=`땀방울원정대-기록-${now.toISOString().slice(0,10)}.json`;document.body.append(a);a.click();a.remove();
 window.setTimeout(()=>URL.revokeObjectURL(url),1000);
 noteBackedUp(false,now.getTime());
}
/** 파일 글을 읽어 걸러 낸다. 우리 파일이 아니거나 너무 크면 null. */
export function readBackupText(text:string){
 if(text.length>MAX_BACKUP_BYTES)return null;
 try{return parseBackup(JSON.parse(text));}catch{return null;}
}
/** 선생님이 고른 보관 파일을 읽는다(덤까지). 활동 자료를 못 받으면(인터넷 끊김) 아무것도 바꾸지 않도록 'offline'. */
export async function readBackupFile(text:string):Promise<BackupContents|null|'offline'>{
 const core=readBackupText(text);if(!core)return null;
 const parser=await import('./classBackupExtras').catch(()=>null);
 return parser?{...core,extras:parser.parseBackupExtras(JSON.parse(text),core.roster)}:'offline';
}
export type BackupContents=NonNullable<ReturnType<typeof readBackupText>>&{extras?:BackupExtras};
/** 가져오면 없어지는 반: 이 기기에는 있는데 가져올 기록에는 없다. */
export const lostClasses=(parsed:BackupContents)=>getRoster().classes.filter(c=>!parsed.data.has(c.id));
/**
 * 보관 파일의 내용으로 이 기기의 반 목록과 기록을 바꾼다(지금 기록은 덮어쓴다).
 * 덤(메모·즐겨찾기 등)은 가져올 기록에 든 것만 바꾸고, 없는 것은 그대로 둔다(예전 파일·계정 기록).
 * 중간에 저장이 막히면 모두 가져오기 전으로 돌려놓는다.
 */
export function applyBackup(parsed:BackupContents):boolean{
 const touched=[...new Set([...getRoster().classes.map(c=>c.id),...parsed.data.keys()])].flatMap(id=>CLASS_DATA_KEYS.map(base=>classStorageKey(base,id))).concat(Object.values(DEVICE_RECORD_KEYS));
 // 새 파일에 '해 봤어요'나 이번 주 계획이 들어 있으면, 그 칸이 빈 반은 '없음'이다. 이 기기 반의 것이 남의 반 아래에 남지 않게 비운다.
 const extras=[...(parsed.extras?.classes.values()??[])],hasDone=extras.some(x=>x.done),hasWeek=extras.some(x=>x.week);
 let before:[string,string|null][]=[];
 const put=(key:string,value:unknown)=>{if(!writeStorage(key,JSON.stringify(value)))throw new Error('storage');};
 try{
  before=touched.map(key=>[key,window.localStorage.getItem(key)]);
  // 파일에 없는 반의 기록은 지운다(반 목록과 기록이 어긋나지 않게).
  for(const c of getRoster().classes)if(!parsed.data.has(c.id))CLASS_DATA_KEYS.forEach(base=>removeStorage(classStorageKey(base,c.id)));
  for(const [id,d] of parsed.data){
   put(classStorageKey(PROGRESS,id),d.progress);
   put(classStorageKey(JOURNEY,id),d.journey);
   // 연속 차시 진행: 보관본에 있으면 그대로, 없으면(예전 파일) 지운다.
   if(Object.keys(d.series).length)put(classStorageKey(SERIES,id),d.series);else window.localStorage.removeItem(classStorageKey(SERIES,id));
   const more=parsed.extras?.classes.get(id);
   if(more?.done)put(classStorageKey(DONE,id),more.done);else if(hasDone)removeStorage(classStorageKey(DONE,id));
   if(more?.week)put(classStorageKey(WEEK,id),more.week);else if(hasWeek)removeStorage(classStorageKey(WEEK,id));
  }
  for(const [name,value] of Object.entries(parsed.extras?.device??{}))put(DEVICE_RECORD_KEYS[name as keyof BackupExtras['device']],value);
 }catch{
  before.forEach(([key])=>removeStorage(key));before.forEach(([key,raw])=>{if(raw!==null)writeStorage(key,raw);});
  return false;
 }
 replaceRoster(parsed.roster);
 // 수업방 활동을 어디에 남겼는지 적은 표시는 옛 기록 기준이다. 가져온 기록에서 다시 찾는다(closeoutRecords).
 removeStorage(ROOM_RECORDS_KEY);
 announceRecords();
 // 방금 가져온 기록은 이미 보관본과 같으니, 보관 알림을 처음부터 다시 센다.
 noteBackedUp(false);
 return true;
}
