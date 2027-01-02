import {MAX_BACKUP_BYTES,accountCopy,buildBackup,hasClassRecord,parseBackup,type BackupExtras,type ClassBackup} from '../domain/classBackup';
import {classStorageKey,parseRoster} from '../domain/classRoster';
import {parseSyncRecord,syncAfterUndo} from '../domain/cloudSync';
import {localDate} from '../domain/classJourney';
import {keepNotes,parseProgress} from '../domain/classProgress';
import {progressSaveFailed,readProgress} from './classProgressStore';
import {CLASS_DATA_KEYS,CLASS_ROSTER_KEY,currentClassId,getRoster,reloadRoster} from './classRosterStore';
import {ROOM_RECORDS_KEY} from './closeoutRecords';
import {BACKUP_MARK_KEY,noteBackedUp,reloadBackupMark} from './backupMarkStore';
import {readJsonStorage,swapStorage,type RawItem} from './browserStorage';
import {announceRecords} from './storageSync';

const [PROGRESS,JOURNEY,WEEK,DONE,TWIST,ANIMALS,TERM,SERIES,MEDALS,LEAGUE]=CLASS_DATA_KEYS;
/** 모든 반이 함께 쓰는 기록의 저장 자리. 보관 파일에만 담고 계정에는 올리지 않는다. */
export const DEVICE_RECORD_KEYS:Record<keyof BackupExtras['device'],string>={notes:'physical_activity_notes_v1',favorites:'physical_favorites',gear:'physical_owned_gear_v1'};
/** 그 반의 반응 기록. 저장 공간이 차서 아직 이 탭에만 있는 기록도 함께 담는다(파일로 받아 두는 것이 그 기록을 살리는 길이라서). */
const progressOf=(id:string):unknown=>id===currentClassId()&&progressSaveFailed()?readProgress():readJsonStorage(classStorageKey(PROGRESS,id));

/** 지금 기기의 모든 반 기록(저장이 막혀 이 탭에만 있는 것까지). */
function collect(now:Date):ClassBackup{
 const of=(base:string,id:string)=>readJsonStorage(classStorageKey(base,id));
 return buildBackup(getRoster(),id=>({progress:progressOf(id),journey:of(JOURNEY,id),series:of(SERIES,id),twist:of(TWIST,id),animals:of(ANIMALS,id)}),now.toISOString());
}
/** 지금 기기의 모든 반 기록을 계정에 올릴 글로 만든다. 한 줄 메모처럼 직접 쓴 글과 이 기기에만 두는 표시는 넣지 않는다. */
export const exportBackupText=(now=new Date()):string=>JSON.stringify(accountCopy(collect(now)));
/** 값이 들어 있을 때만 칸을 만든다(빈 칸은 적지 않는다). */
const filled=<K extends string>(name:K,value:unknown)=>value&&typeof value==='object'&&Object.keys(value).length?{[name]:value}:{};
/** 보관 파일 글: 반 기록(한 줄 메모까지) + 반마다 '해 봤어요'·이번 주 계획·학기 계획·메달·리그전 + 메모·즐겨찾기·준비물. */
export function exportFileText(now=new Date()):string{
 const base=collect(now),device=Object.assign({},...Object.entries(DEVICE_RECORD_KEYS).map(([name,key])=>filled(name,readJsonStorage(key))));
 return JSON.stringify({...base,classes:base.classes.map(c=>({...c,...filled('done',readJsonStorage(classStorageKey(DONE,c.id))),...filled('week',readJsonStorage(classStorageKey(WEEK,c.id))),...filled('term',readJsonStorage(classStorageKey(TERM,c.id))),...filled('medals',readJsonStorage(classStorageKey(MEDALS,c.id))),...filled('league',readJsonStorage(classStorageKey(LEAGUE,c.id)))})),...filled('device',device)});
}
export function downloadBackup(now=new Date()){
 const blob=new Blob([exportFileText(now)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download=`땀방울원정대-기록-${localDate(now)}.json`;document.body.append(a);a.click();a.remove();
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
/** 가져오기 전에 나란히 보여 줄 지금 이 기기의 내용. 가져올 것과 같은 범위로 읽는다(계정 기록이면 덤 없이). */
export async function currentContents(extras:boolean):Promise<BackupContents|null>{
 if(!extras)return readBackupText(exportBackupText());
 const now=await readBackupFile(exportFileText());
 return now==='offline'?null:now;
}

/** 계정과 맞춘 표시의 저장 자리(cloudAutoSync). 되돌릴 때 함께 돌려놓는다. */
export const SYNC_KEY='physical_class_cloud_sync_v1';
/** 되돌리기에 쓰는 것: 가져오기로 바뀐 자리의 앞뒤 원문. 이 탭에만 들고 있는다(저장하거나 보내지 않는다). */
export interface ImportUndo {before:RawItem[];after:RawItem[];sync:string|null}
const rawOf=(key:string)=>window.localStorage.getItem(key);
const classKeys=(ids:readonly string[])=>ids.flatMap(id=>CLASS_DATA_KEYS.map(base=>classStorageKey(base,id)));
const parseRaw=(raw:string|null):unknown=>{try{return raw?JSON.parse(raw):null;}catch{return null;}};
/** 저장 값이 한꺼번에 바뀐 뒤 화면마다 다시 읽게 한다. */
const refresh=()=>{reloadRoster();announceRecords();};
/**
 * 보관 파일의 내용으로 이 기기의 반 목록과 기록을 바꾼다(지금 기록은 덮어쓴다). 성공하면 되돌리기에 쓸 것을 돌려준다.
 * 덤(메모·즐겨찾기 등)은 가져올 기록에 든 것만 바꾸고, 없는 것은 그대로 둔다(예전 파일·계정 기록).
 * 하나라도 저장이 막히면 아무것도 바꾸지 않은 상태로 돌려놓고 null(swapStorage).
 */
export function importBackup(parsed:BackupContents):ImportUndo|null{
 const next=new Map<string,string|null>(),put=(key:string,value:unknown)=>{next.set(key,value===undefined?null:JSON.stringify(value));};
 // 새 파일에 '해 봤어요'나 이번 주 계획이 들어 있으면, 그 칸이 빈 반은 '없음'이다. 이 기기 반의 것이 남의 반 아래에 남지 않게 비운다.
 const extra=[['done',DONE],['week',WEEK],['term',TERM],['medals',MEDALS],['league',LEAGUE]] as const,some=new Set(extra.filter(([name])=>hasClassRecord(parsed.extras,name)));
 // 파일에 없는 반의 기록은 지운다(반 목록과 기록이 어긋나지 않게).
 classKeys(lostClasses(parsed).map(c=>c.id)).forEach(key=>next.set(key,null));
 for(const [id,d] of parsed.data){
  const more=parsed.extras?.classes.get(id);
  // 계정 기록(덤 칸이 없다)에는 한 줄 메모가 없다. 이 기기에 적어 둔 메모는 지우지 않고 잇는다.
  put(classStorageKey(PROGRESS,id),parsed.extras?d.progress:keepNotes(d.progress,parseProgress(progressOf(id))));
  put(classStorageKey(JOURNEY,id),d.journey);
  // 연속 차시 진행: 보관본에 있으면 그대로, 없으면(예전 파일) 지운다.
  put(classStorageKey(SERIES,id),Object.keys(d.series).length?d.series:undefined);
  // 수업 끝에 고른 판 규칙도 같다: 보관본에 없으면 이 기기 반의 것이 남지 않게 지운다.
  put(classStorageKey(TWIST,id),d.twist);
  // 우리 반 동물도 같다.
  put(classStorageKey(ANIMALS,id),d.animals);
  for(const item of extra)if(some.has(item))put(classStorageKey(item[1],id),more?.[item[0]]);
 }
 for(const [name,value] of Object.entries(parsed.extras?.device??{}))put(DEVICE_RECORD_KEYS[name as keyof BackupExtras['device']],value);
 put(CLASS_ROSTER_KEY,parseRoster(parsed.roster));
 // 수업방 활동을 어디에 남겼는지 적은 표시는 옛 기록 기준이다. 가져온 기록에서 다시 찾는다(closeoutRecords).
 next.set(ROOM_RECORDS_KEY,null);
 // 새로 생기는 반은 가져온 뒤에 적은 '해 봤어요'·계획도 되돌릴 때 함께 봐야 해서, 그 반의 자리를 모두 지켜본다.
 const had=new Set(getRoster().classes.map(c=>c.id)),fresh=classKeys([...parsed.data.keys()].filter(id=>!had.has(id)));
 let before:RawItem[],sync:string|null;
 try{before=[...new Set([...next.keys(),...fresh,BACKUP_MARK_KEY])].map(key=>[key,rawOf(key)] as const);sync=rawOf(SYNC_KEY);}catch{return null;}
 if(!swapStorage([...next]))return null;
 refresh();
 // 방금 가져온 기록은 이미 보관본과 같으니, 보관 알림을 처음부터 다시 센다.
 noteBackedUp(false);
 // 그대로인 자리는 되돌릴 것이 없다. 그 뒤에 새로 적은 것을 건드리지 않게 뺀다.
 const changed=before.filter(([key,raw])=>fresh.includes(key)||rawOf(key)!==raw);
 return {before:changed,after:changed.map(([key])=>[key,rawOf(key)] as const),sync};
}
export const applyBackup=(parsed:BackupContents):boolean=>importBackup(parsed)!==null;

/** 되돌릴 때 새 기록으로 보지 않는 자리: 앱이 스스로 다시 적는 표시라서, 바뀌었어도 잃는 기록이 없다. */
const OWN_MARKS:readonly string[]=[BACKUP_MARK_KEY,ROOM_RECORDS_KEY];
/** 반 목록은 이름과 차례만 견준다. 가져온 뒤 다른 반을 골라 본 것은 새 기록이 아니다. */
const sameRaw=(key:string,a:string|null,b:string|null)=>a===b||(key===CLASS_ROSTER_KEY&&JSON.stringify(parseRoster(parseRaw(a)).classes)===JSON.stringify(parseRoster(parseRaw(b)).classes));
/**
 * 방금 가져온 것을 되돌린다. 가져오기로 바뀐 자리를 모두 가져오기 전 원문으로 돌려놓는다(지운 자리·새로 생긴 자리도).
 * 가져온 뒤에 이 탭이나 다른 탭에서 새로 적은 것이 있으면 아무것도 하지 않고 'changed'. 선생님이 알고 고르면 force로 다시 부른다.
 */
export function undoImport(undo:ImportUndo,force=false):'ok'|'changed'|'storage'{
 try{
  const changed=undo.after.some(([key,raw])=>!OWN_MARKS.includes(key)&&!sameRaw(key,rawOf(key),raw));
  if(changed&&!force)return 'changed';
  const next=new Map<string,string|null>(undo.before);
  // 가져온 뒤에 만든 반은 반 목록에서 빠지니, 그 반의 기록도 남기지 않는다.
  const roster=next.has(CLASS_ROSTER_KEY)?parseRoster(parseRaw(next.get(CLASS_ROSTER_KEY)??null)):getRoster(),stay=new Set(roster.classes.map(c=>c.id));
  classKeys(parseRoster(parseRaw(rawOf(CLASS_ROSTER_KEY))).classes.map(c=>c.id).filter(id=>!stay.has(id))).forEach(key=>{if(!next.has(key))next.set(key,null);});
  const sync=rawOf(SYNC_KEY);
  if(sync!==undo.sync)next.set(SYNC_KEY,JSON.stringify(syncAfterUndo(parseSyncRecord(parseRaw(undo.sync)),parseSyncRecord(parseRaw(sync)),changed)));
  if(!swapStorage([...next]))return 'storage';
 }catch{return 'storage';}
 refresh();reloadBackupMark();
 return 'ok';
}
