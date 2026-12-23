import {recordPlay} from './classProgressStore';
import {currentClassId,getRoster} from './classRosterStore';
import {CLASS_PROGRESS_KEY} from './classProgressStore';
import {parseProgress} from '../domain/classProgress';
import {classStorageKey} from '../domain/classRoster';
import {readJsonStorage,writeStorage} from './browserStorage';
import type {GuidedEntry} from '../domain/guidedMission';

/**
 * 수업방에서 한 활동을 선생님 브라우저의 '우리 반 기록'에 한 판씩 남긴다(학생 폰에는 남기지 않는다).
 * 마무리 화면을 다시 열거나 반을 바꿔도 두 번 남기지 않게, 어느 활동을 어느 반에 남겼는지 이 기기에 적어 둔다.
 * 적는 것은 활동 번호와 반 자리뿐이다(학생·모둠 정보 없음).
 */
export const ROOM_RECORDS_KEY='physical_room_records_v1';
const MAX_MARKS=300;
export interface RoomRecordMark {play:string;cls:string}
const isMark=(v:unknown):v is RoomRecordMark=>!!v&&typeof v==='object'&&typeof (v as RoomRecordMark).play==='string'&&/^room-[a-zA-Z0-9-]{1,59}$/.test((v as RoomRecordMark).play)&&typeof (v as RoomRecordMark).cls==='string'&&/^[a-z0-9]{1,12}$/.test((v as RoomRecordMark).cls);
/** 저장소에서 읽은 값은 하나씩 검사한다. */
export const parseRoomMarks=(raw:unknown):RoomRecordMark[]=>Array.isArray(raw)?raw.filter(isMark).map(m=>({play:m.play,cls:m.cls})).slice(-MAX_MARKS):[];
/** 저장이 막힌 브라우저에서도 browserStorage가 이 탭 안에서는 기억한다(두 번 남기지 않는다). */
export const readRoomMarks=():RoomRecordMark[]=>parseRoomMarks(readJsonStorage(ROOM_RECORDS_KEY));
/** 수업방의 한 활동을 가리키는 판 id. 같은 활동은 늘 같은 id라서 기록도 반응도 한 판으로 묶인다. */
export const roomPlayId=(missionId:string)=>`room-${missionId}`.slice(0,64);
/** 한 모둠이라도 끝낸 활동만(차례 그대로). */
export function finishedActivities(entries:readonly GuidedEntry[],groups:readonly {completed_missions?:string[]|null}[]):GuidedEntry[]{
 const done=new Set(groups.flatMap(group=>Array.isArray(group.completed_missions)?group.completed_missions:[]));
 return entries.filter(entry=>done.has(entry.mission.id));
}
/** 수업을 끝낸 시각. 며칠 뒤 마무리 화면을 다시 열어도 그 수업 날의 기록으로 남는다. */
export const closeoutTime=(finishedAt:unknown,now:number)=>{const at=typeof finishedAt==='string'?Date.parse(finishedAt):NaN;return Number.isFinite(at)&&at>0&&at<=now?at:now;};
/** 이 판을 이미 가지고 있는 반(다른 컴퓨터에서 기록을 가져온 때처럼 표시만 없는 경우). */
const holderOf=(play:string)=>getRoster().classes.find(c=>parseProgress(readJsonStorage(classStorageKey(CLASS_PROGRESS_KEY,c.id))).plays.some(p=>p.play===play))?.id;
/**
 * 아직 남기지 않은 활동만 지금 고른 반에 한 판씩 남긴다. 남긴 자리(이전 것 포함)를 돌려준다.
 * write=false면 새로 남기지 않고, 이미 어느 반에 있는 기록만 찾아 표시한다(어느 반 수업인지 먼저 물어볼 때).
 * redo=true면 지운 반에 남겼던 활동도 다시 남긴다(선생님이 단추를 눌렀을 때만).
 */
export function recordCloseout(activities:readonly GuidedEntry[],at:number,write=true,redo=false):RoomRecordMark[]{
 for(const {mission,gameType} of activities){
  const play=roomPlayId(mission.id),marks=readRoomMarks(),mark=marks.find(m=>m.play===play);
  if(mark&&!(redo&&!getRoster().classes.some(c=>c.id===mark.cls)))continue;
  const kept=holderOf(play);
  if(!kept&&!write)continue;
  // 표시를 먼저 남긴다. 기록이 바뀌었다는 알림으로 화면이 다시 그려져도 또 남기지 않는다.
  writeStorage(ROOM_RECORDS_KEY,JSON.stringify([...marks.filter(m=>m.play!==play),{play,cls:kept??currentClassId()}].slice(-MAX_MARKS)));
  if(!kept)recordPlay(gameType,at,play);
 }
 return readRoomMarks();
}
