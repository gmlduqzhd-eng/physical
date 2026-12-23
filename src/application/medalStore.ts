import {readJsonStorage,removeStorage,writeStorage} from './browserStorage';
import {addMedals,parseMedalTally,type MedalTally} from '../domain/sportsClassroom';

/** 우리 반 종합 메달(이 기기에만, 팀 이름과 개수만). */
export const MEDAL_KEY='physical_class_medals_v1';
export const readTally=():MedalTally=>parseMedalTally(readJsonStorage(MEDAL_KEY));
/** 저장된 메달을 다시 읽어 거기에 더한다(다른 탭에서 시상한 것이 사라지지 않게). */
export function awardMedals(awards:Parameters<typeof addMedals>[1]):MedalTally{
 const next=addMedals(readTally(),awards);
 writeStorage(MEDAL_KEY,JSON.stringify(next));
 return next;
}
export const clearTally=()=>removeStorage(MEDAL_KEY);
