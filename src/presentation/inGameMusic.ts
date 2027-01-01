/**
 * 활동 화면에서 놀이 음악(startBgm)을 틀지 고른다. 활동이 스스로 내는 박자·음악과 겹치면 둘 다 못 듣게 된다.
 */
import {EXPEDITION_BY_ID} from '../domain/expeditionGames';
import {PHONE_PLAY_BY_ID} from '../domain/phonePlayCatalog';
import {LOW_PLAY_BY_ID} from '../domain/lowPlays';
import {SOLO_PLAY_BY_ID} from '../domain/solo/index';
import {EXPRESSION_GAMES} from './components/minigames/expression/expressionGamesData';

/** 스스로 박자·음악을 내거나, 소리를 귀 기울여 듣거나, 숨·맥박에 집중하는 활동. */
const OWN_SOUND:ReadonlySet<string>=new Set([
 // 박자 합주(보스 원정의 마지막 문도 리듬이다)
 'expedition-loop','expedition-boss',
 // 박자·신호음에 맞춰 움직이거나 소리를 듣는 활동
 'dribble-rhythm','shuttle-run-beep','sound-goalball',
 // 숨과 맥박을 느끼는 활동
 'campfire-breath','breath-pacer-478','pulse-detective',
 // 8박자 구역이 섞인 협동 원정
 'exp-tablet-41','exp-tablet-50',
 // 박자를 스스로 만드는 신체 놀이(리듬·표현 갈래 밖)와 응원 박자 맞추기
 'phone-play-003','phone-play-058','low-season-cheer',
]);
/** 물방울의 말과 박자를 귀로 듣는 놀이. 겨루기와 다섯 번 던지기에만 놀이 음악을 튼다. */
const listens=(id:string)=>{const p=SOLO_PLAY_BY_ID.get(id);return !!p&&p.kind!=='battle'&&id!=='solo-record-sock';};
const ownSound=(id:string)=>OWN_SOUND.has(id)||listens(id)
 ||EXPEDITION_BY_ID.get(id)?.family==='rhythm'
 ||PHONE_PLAY_BY_ID.get(id)?.category==='리듬·표현'
 ||LOW_PLAY_BY_ID.get(id)?.pack==='calm'
 ||EXPRESSION_GAMES.some(g=>g.id===id&&!!(g.sound||g.videoInfo));
/** 놀이 음악을 틀지 않는 활동인지. 통합 활동은 고른 코스도 함께 본다. */
export const hasOwnSound=(gameType:string,variant?:string)=>ownSound(gameType)||(!!variant&&ownSound(variant));
