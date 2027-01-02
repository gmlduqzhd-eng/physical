import {useEffect,useState} from 'react';
import {readJsonStorage,removeStorage,writeStorage} from './browserStorage';
import {classKey,useClassRoster} from './classRosterStore';
import {useStorageWatch} from './storageSync';
import {addMedals,parseMedalTally,type MedalTally} from '../domain/sportsClassroom';

/** 반마다 모으는 종합 메달(이 기기에만, 팀 이름과 개수만). 기본 반은 예전 자리 그대로다(CLASS_DATA_KEYS). */
export const MEDAL_KEY='physical_class_medals_v1';
/** 지금 고른 반의 메달 자리. */
export const medalKey=()=>classKey(MEDAL_KEY);
export const readTally=():MedalTally=>parseMedalTally(readJsonStorage(medalKey()));
/** 저장된 메달을 다시 읽어 거기에 더한다(다른 탭에서 시상한 것이 사라지지 않게). */
export function awardMedals(awards:Parameters<typeof addMedals>[1]):MedalTally{
 const next=addMedals(readTally(),awards);
 writeStorage(medalKey(),JSON.stringify(next));
 return next;
}
export const clearTally=()=>removeStorage(medalKey());
/** 지금 고른 반의 메달. 반을 바꾸거나 다른 탭에서 시상하면 다시 읽는다. */
export function useTally(){
 const classId=useClassRoster().current,key=medalKey(),[tally,setTally]=useState<MedalTally>(readTally);
 useEffect(()=>setTally(readTally()),[classId]);
 useStorageWatch(key,()=>setTally(readTally()));
 return {key,tally,setTally};
}
