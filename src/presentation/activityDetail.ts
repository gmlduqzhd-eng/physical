import type {GameDef} from '../domain/gamesData';
import {PHONE_PLAY_BY_ID} from '../domain/phonePlayCatalog';
import {QUEST_META,isQuestId} from '../domain/movementQuests';
import {EXPEDITION_BY_ID} from '../domain/expeditionGames';
import {SAFETY_LESSONS,isSafetyLessonId} from '../domain/safetyLessons';
import {lessonMeta} from '../domain/activityFit';
import {EXPRESSION_GAMES} from './components/minigames/expression/expressionGamesData';
import {INVENT_ID,LOW_PLAY_BY_ID,lowPlayMinutes,lowPlaySeconds} from '../domain/lowPlays';
import {COURSE_BY_ID,courseMinutes} from '../domain/courses/index';
import {THINK_BY_ID,thinkMinutes} from '../domain/think/index';
import {SOLO_PLAY_BY_ID} from '../domain/solo/index';
import {WRONG_ROUNDS} from '../domain/lowWrong';
import {BEAR_WAKES} from '../domain/lowBear';
import {getSignatureGame} from '../domain/signatureGames';

/**
 * 활동 상세 패널의 고정 순서: 규칙 3줄 / 준비 / 안전 / 쉽게·어렵게·앉아서.
 * 활동 종류마다 자료가 다른 곳에 있어 여기서 한 모양으로 모은다. 같은 문장은 한 번만 보여 준다.
 */
export interface ActivityDetail {rules:string[];prepare:string[];safety:string[];adapt:{label:'쉽게'|'어렵게'|'앉아서';text:string}[]}
const EXPRESSION_BY_ID=new Map(EXPRESSION_GAMES.map(g=>[g.id,g]));
// 뒤보기(lookbehind)로 나누지 않는다: iOS 16.3까지는 정규식 하나 때문에 묶음 파일 전체가 열리지 않는다(r173).
const sentences=(text:string)=>text.match(/[\s\S]*?(?:[.!?](?=\s)|$)/g)!.map(s=>s.trim()).filter(Boolean);

/** 카드의 '이렇게 하면 끝나요' 한 줄. 활동 자료에 있는 과제·작전·단계·라운드 수로 만든다. */
export function finishLine(game:GameDef):string{
 const phone=PHONE_PLAY_BY_ID.get(game.type),exp=EXPEDITION_BY_ID.get(game.type),expression=EXPRESSION_BY_ID.get(game.type);
 const sig=getSignatureGame(game.type);
 // 탐정 놀이는 마당도 마지막 승부도 없이 판을 이어 한다.
 if(sig?.id==='sig-secret-law')return `탐정 모둠을 바꿔 가며 법칙을 맞혀요. 약 ${sig.minutes}분 하면 끝나요.`;
 if(sig)return `${sig.timing.climax?'연습 판 → 본게임 → 마지막 승부를 마치면 결과 발표로 끝나요':'연습 판을 하고 세 마당을 마치면 끝나요'}. 약 ${sig.minutes}분이에요.`;
 const low=LOW_PLAY_BY_ID.get(game.type);
 // 섞는 놀이는 첫 동작과 멈추는 때가 판마다 달라, 정해진 차례로 적지 않는다.
 if(low?.bear)return `곰이 ${BEAR_WAKES}번쯤 깨요. 언제 깰지는 판마다 달라요. ${Math.round(lowPlaySeconds(low)/60)}분쯤 하면 끝나요.`;
 if(low?.mix)return `동물과 “얼음!”이 섞여 나와요. ${Math.round(lowPlaySeconds(low)/60)}분쯤 하면 끝나요.`;
 if(low?.id===INVENT_ID)return `카드 세 장으로 동물을 만들고 이름을 고르면 끝나요. ${lowPlayMinutes(low)}분쯤 걸려요.`;
 if(low?.wrong)return `물방울이 손 씻기와 이 닦기를 ${WRONG_ROUNDS}판 해요. 틀린 곳을 찾아 주면 끝나요. ${Math.round(lowPlaySeconds(low)/60)}분쯤 걸려요.`;
 if(low)return `그림을 보며 동작 ${low.steps.length}가지를 따라 하면 끝나요. 첫 동작: ${low.steps[0].cue}`;
 const course=COURSE_BY_ID.get(game.type);
 if(course)return `${course.stages.length}단계(${course.stages.map(s=>s.title).join(' → ')})를 차례로 마치면 끝나요. ${courseMinutes(course)}분쯤 걸려요.`;
 const think=THINK_BY_ID.get(game.type);
 if(think)return `장면 ${think.scenes.length}개를 보고 고르고 움직이면 끝나요. ${thinkMinutes(think)}분쯤 걸려요.`;
 const solo=SOLO_PLAY_BY_ID.get(game.type);
 if(solo)return `한 판에 ${solo.minutes}분쯤 걸려요. 결과를 보고 물방울 친구를 만나면 끝나요.`;
 if(phone)return `과제 ${phone.rounds.length}개를 차례로 마치면 끝나요. 첫 과제: ${phone.rounds[0]}`;
 if(isQuestId(game.type))return '작전 3개를 차례로 마치면 끝나요.';
 if(game.type==='partner-robot-lab')return '역할을 바꿔 가며 로봇 미션 4개를 해내면 끝나요.';
 if(isSafetyLessonId(game.type))return `상황 ${SAFETY_LESSONS[game.type].scenarios.length}개를 판단하고 몸으로 연습하면 끝나요.`;
 const steps=expression?.steps.length??exp?.expressionSteps?.length;
 if(steps)return `표현 ${steps}단계를 차례로 이어 하면 끝나요.`;
 if(exp)return `${exp.rounds}라운드를 마치고 기록하면 끝나요.`;
 if(game.type.startsWith('expedition-'))return `모둠이 함께 원정을 마치면 끝나요. 약 ${game.durationMinutes??10}분이에요.`;
 return `약 ${game.durationMinutes??5}분 활동을 마치고 결과 화면에서 확인하면 끝나요.`;
}
const CACHE=new Map<string,ActivityDetail>();
export function activityDetail(game:GameDef):ActivityDetail{
 const cached=CACHE.get(game.type);if(cached)return cached;
 const phone=PHONE_PLAY_BY_ID.get(game.type),quest=isQuestId(game.type)?QUEST_META[game.type]:undefined,exp=EXPEDITION_BY_ID.get(game.type),expression=EXPRESSION_BY_ID.get(game.type),lesson=lessonMeta(game.type);
 const safetyLesson=isSafetyLessonId(game.type)?SAFETY_LESSONS[game.type]:undefined;
 const sig=getSignatureGame(game.type);
 const low=LOW_PLAY_BY_ID.get(game.type);
 const course=COURSE_BY_ID.get(game.type);
 const solo=SOLO_PLAY_BY_ID.get(game.type);
 const think=THINK_BY_ID.get(game.type);
 const rules=low?.rules.slice()??course?.rules.slice()??solo?.rules.slice()??think?.rules.slice()??sig?.rules
  ??phone?.rules
  ??quest?.rules
  ??(expression?expression.steps.map(s=>`${s.stepNum}단계 · ${s.title}`):undefined)
  ??(exp?.expressionSteps?.length?exp.expressionSteps.map((s,i)=>`${i+1}단계 · ${s.title}`):undefined)
  ??(safetyLesson?safetyLesson.scenarios.map((s,i)=>`상황 ${i+1} · ${s.title}`):undefined)
  ??sentences(game.desc);
 const seated=low?.seated??course?.seated??solo?.seated??think?.seated??sig?.seatedNote??phone?.seated??quest?.alternative??exp?.alternative;
 const adapt:ActivityDetail['adapt']=[
  ...(low?[{label:'쉽게' as const,text:low.easy},{label:'어렵게' as const,text:low.hard}]:[]),
  ...(course?[{label:'쉽게' as const,text:course.easy},{label:'어렵게' as const,text:course.hard}]:[]),
  ...(think?[{label:'쉽게' as const,text:think.easy},{label:'어렵게' as const,text:think.hard}]:[]),
  ...(solo?[{label:'쉽게' as const,text:solo.easy},{label:'어렵게' as const,text:solo.hard}]:[]),
  ...(phone?[{label:'쉽게' as const,text:phone.easy},{label:'어렵게' as const,text:phone.hard}]:[]),
  ...(seated?[{label:'앉아서' as const,text:seated}]:[]),
 ];
 const notSeated=(s:string)=>!seated||(s!==seated&&!s.includes(seated));
 const safety=[...new Set([...(game.safetyTips??[]),...(exp?.safety?[exp.safety]:[]),...(lesson?.safetyNotes??[])])].filter(notSeated);
 const detail={rules:rules.slice(0,3),prepare:game.equipment?.length?game.equipment:lesson?.space.length?[`장소: ${lesson.space.join('·')}`]:[],safety,adapt};
 CACHE.set(game.type,detail);return detail;
}
