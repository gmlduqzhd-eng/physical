import type {GameDef} from './gamesData';
import {ALL_PHONE_PLAYS,PHONE_PLAY_BY_ID} from './phonePlayCatalog';
import {variantsFor,getRemovedGame,RETIRED_REPLACEMENTS} from './gameLifecycle';
import {LEGACY_GAME_NAMES} from './legacyGameNames';
import {PREVIOUS_GAME_NAMES} from './previousGameNames';
import {mergedMovementMeta} from './mergedMovementVariants';
import {activityFit,lessonMeta,minutesQueryBucket,timeBucket} from './activityFit';
import {SPORT_EVENTS,type SportEvent} from './sportsClassroom';
import {activityGroup} from './activityGroups';
import {fitsStage,splitStageQuery} from './lessonStage';
import {fitsGrade,splitGradeQuery} from './gradeQuery';
import {SCREEN,placeLabels} from './glossary';
import {LOW_PACKS,LOW_PLAY_BY_ID} from './lowPlays';
import {COURSE_BY_ID,COURSE_PACKS} from './courses/index';
import {THINK_BY_ID,thinkPack} from './think/index';
import {SOLO_KIND_BY_ID,SOLO_PLAY_BY_ID} from './solo/index';
import {getSignatureGame} from './signatureGames';

/** 예전 이름과, 정리되어 이 활동으로 이어지는 활동의 이름. 옛 이름으로 찾아도 지금 활동이 나온다. */
const OLD_NAMES=new Map<string,string[]>();
const addOld=(id:string,name:string)=>{if(name)OLD_NAMES.set(id,[...(OLD_NAMES.get(id)??[]),name]);};
for(const [id,name] of Object.entries(LEGACY_GAME_NAMES))addOld(id,name);
for(const [id,name] of Object.entries(PREVIOUS_GAME_NAMES))addOld(id,name);
for(const [id,target] of Object.entries(RETIRED_REPLACEMENTS))addOld(target,getRemovedGame(id)?.name??LEGACY_GAME_NAMES[id]??'');
// 이름을 쉽게 바꾼 준비물 없는 놀이는 옛 이름으로도 찾는다.
for(const p of ALL_PHONE_PLAYS)if(p.oldName)addOld(p.id,p.oldName);
// 대표 게임은 품은 규칙 카드(예: 신호등·새와 나무)와 개념으로도 찾는다.
const signatureWords=(id:string)=>{const g=getSignatureGame(id);return g?[...g.rules,g.concept,'대표 게임',g.scoringHint]:[];};
/** 저학년 놀이는 묶음 이름과 동작 이름(예: '펭귄')으로도 찾는다. */
const lowWords=(id:string)=>{const p=LOW_PLAY_BY_ID.get(id);return p?['저학년 놀이터',LOW_PACKS.find(x=>x.id===p.pack)!.label,...p.steps.map(s=>s.cue)]:[];};
/** 단계별 활동은 묶음 이름과 단계 이름으로도 찾는다. */
const courseWords=(id:string)=>{const c=COURSE_BY_ID.get(id);return c?[SCREEN.courses,COURSE_PACKS.find(p=>p.id===c.pack)!.label,...c.stages.map(s=>s.title)]:[];};
/** 생각 놀이는 묶음 이름으로도 찾는다. */
const thinkWords=(id:string)=>{const p=THINK_BY_ID.get(id);return p?['생각 놀이',thinkPack(p).label]:[];};
/** 혼자 하는 놀이는 종류 이름으로도 찾는다. */
const soloWords=(id:string)=>{const p=SOLO_PLAY_BY_ID.get(id);return p?[SCREEN.solo,SOLO_KIND_BY_ID.get(p.kind)!.label]:[];};
const normalize=(value:string)=>value.normalize('NFKC').toLocaleLowerCase().replace(/\s+/g,' ').trim();
/** 장소·인원·표현 말 뒤에 '활동'·'체육' 같은 말을 붙여 적은 것만 띄어 쓴 것과 같게 읽는다('짝활동' → '짝 활동', '교실체육' → '교실 체육'). */
const HEAD='교실|체육관|강당|운동장|다목적실|실내|혼자|개인|짝|모둠|반전체|전체|표현|협동';
const JOINED=new RegExp(`^(${HEAD})(활동|체육|놀이|게임|수업|운동)$`),HEAD_ONLY=new RegExp(`^(?:${HEAD})$`);
/** 교사가 가장 많이 붙여 적는 말. 띄어 쓴 것과 같은 답을 준다. */
const RAINY=/비 ?오는 ?날/g;
const unjoin=(word:string):string[]=>{const [,head,tail]=JOINED.exec(word)??[];return head?[...unjoin(head),tail]:word==='반전체'?['반','전체']:[word];};
/** 검색어를 학년 · 수업 단계 · 나머지 낱말로 나눈다. 학년은 '학년' 조건, 단계는 '수업 단계' 조건과 같은 답을 준다. */
function readQuery(query:string){
 const {grades,rest}=splitGradeQuery(normalize(query).replace(RAINY,'비 오는 날')),{stage,rest:left}=splitStageQuery(rest);
 const words=left.split(' ').filter(Boolean).flatMap(unjoin);
 // '수업'은 활동 글에 없는 말이라, 학년·단계·장소·인원과 함께 적으면 빼고 찾는다('교실 수업' → '교실').
 const drop=grades.length>0||!!stage||words.some(w=>HEAD_ONLY.test(w));
 return {grades,stage,words:drop?words.filter(w=>w!=='수업'):words};
}
type ReadQuery=ReturnType<typeof readQuery>;
const fitsConditions=(game:GameDef,{grades,stage}:ReadQuery)=>grades.every(g=>fitsGrade(game,g))&&(!stage||fitsStage(game,stage));
/** 이름을 붙여 적은 것도 찾는다('풍선배구' → '앉아서 하는 풍선 배구'). 이름의 낱말 첫머리부터 이어 붙인 것만 보고, 세 글자부터 견준다. */
const inJoinedName=(name:string,word:string)=>word.length>=3&&normalize(name).split(' ').some((_,i,parts)=>parts.slice(i).join('').startsWith(word));
/** 검색어를 한 번만 읽어 두고 활동마다 맞는지 답한다. 목록 전체를 거를 때는 이것을 쓴다. */
export function activitySearch(query:string):(game:GameDef)=>boolean {const asked=readQuery(query);return game=>fitsQuery(game,asked);}
export const matchesActivitySearch=(game:GameDef,query:string):boolean=>fitsQuery(game,readQuery(query));
function fitsQuery(game:GameDef,asked:ReadQuery):boolean {
 const {words}=asked;
 if(!fitsConditions(game,asked))return false;
 const phone=PHONE_PLAY_BY_ID.get(game.type);
 // 장소 낱말은 '어디서' 조건과 같은 자료(활동의 공간, 없으면 수업 자료의 공간)에서 읽어 검색과 조건이 서로 다르게 답하지 않게 한다.
 const fit=activityFit(game),spaces=game.spaces??lessonMeta(game.type)?.space??[];
 const text=normalize([...signatureWords(game.type),...lowWords(game.type),...thinkWords(game.type),...courseWords(game.type),...soloWords(game.type),game.name,game.type,game.desc,game.subCategory,game.achievement.code,game.achievement.title,
  // 장소(교실·체육관·강당·운동장), 종목 유형, 활동 분류, 인원 방식, 시간, 준비물로도 찾는다.
  game.domain,game.sportType??'',activityGroup(game).label,...spaces,...placeLabels(spaces),...fit.spaces,...fit.people,timeBucket(fit.minutes),...(game.equipment??[]),...(phone?['준비물 없이 준비물 없음 스마트폰만 폰 놀이',phone.players,phone.space,phone.intensity,...phone.rules]:[]),...variantsFor(game.type).flatMap(v=>[v.name,v.id,mergedMovementMeta(v.id)?.name||'']),...(OLD_NAMES.get(game.type)??[])].join(' '));
 // '10분'처럼 분만 적으면 그 분이 든 시간 구간으로 찾는다('몇 분' 조건과 같은 답).
 return words.every(word=>{const bucket=minutesQueryBucket(word);return bucket?timeBucket(fit.minutes)===bucket:text.includes(word)||inJoinedName(game.name,word);});
}

/** 검색 결과가 없을 때 대신 보여 줄 비슷한 활동을 찾는 낱말. 예: 피구 → 던지기·표적·굴리기·패스 */
const RELATED:readonly [RegExp,string[],string][]=[
 [/피구|도지/,['던지','표적','굴림','굴려','패스'],'피구는 없지만, 공·콩주머니를 던지고 굴리는 활동이 있어요.'],
 [/달리|뛰기|육상|이어달리기|계주/,['왕복','릴레이','걷기','허들'],'안전하게 걷기·왕복으로 바꾼 활동이 있어요.'],
 [/술래|잡기/,['술래','얼음'],'술래 놀이가 있어요.'],
 [/공놀이|^공$/,['드리블','패스','던지','굴림'],'공을 쓰는 활동이 있어요.'],
 [/줄넘기/,['줄','점프'],'줄 없이 하는 줄넘기 활동이 있어요.'],
 [/춤|댄스/,['춤','리듬','표현'],'몸으로 표현하는 활동이 있어요.'],
];
/** 종목 교실 이름 대신 많이 적는 말(종목 교실 자료의 놀이 이름에 나오는 말 위주). 검색어가 이 말과 똑같을 때만 쓴다. */
const SPORT_ALIASES:Readonly<Record<string,readonly string[]>>={
 softtennis:['테니스'],baseball:['티볼'],soccer:['볼링'],judo:['씨름'],weightlifting:['플랭크'],roller:['스케이트','스케이팅','롤러스케이트','인라인'],
 relay:['달리기','이어달리기','계주','릴레이'],basketball:['자유투'],rowing:['줄다리기','노젓기'],hurdle:['장애물달리기'],breaking:['브레이크댄스','비보잉'],esports:['이스포츠'],skateboard:['스케이트','보드'],
};
/** 종목 이름(또는 자주 쓰는 다른 말)과 맞는 종목 교실. 활동이 몇 개 나오든 검색 결과 맨 위에 보여 준다. */
export function matchSports(query:string):SportEvent[]{
 const q=normalize(query).replace(/ /g,'');if(q.length<2)return [];
 return SPORT_EVENTS.filter(e=>{const name=normalize(e.name).replace(/ /g,'');return q.includes(name)||name.startsWith(q)||!!SPORT_ALIASES[e.id]?.includes(q);});
}
export interface SearchSuggestions {games:GameDef[];sports:{id:string;name:string}[];reason:string;length:number}
/** 검색어로 찾은 활동이 없을 때: 비슷한 낱말의 활동과, 같은 이름의 종목 교실을 추천한다. */
export function similarSuggestions(query:string,pool:readonly GameDef[],limit=4):SearchSuggestions{
 // 학년·수업 단계 말은 빼고 견주되, 추천하는 활동은 그 학년·단계에 맞는 것만 고른다('3학년 피구' → 3~4학년군의 던지기 활동).
 const asked=readQuery(query),q=asked.words.join(' ');if(!q)return {games:[],sports:[],reason:'',length:0};
 const sports=SPORT_EVENTS.filter(e=>normalize(`${e.name} ${e.sub}`).includes(q)||q.includes(normalize(e.name))).slice(0,3).map(e=>({id:e.id,name:`종목 교실 · ${e.name}`}));
 const rule=RELATED.find(([re])=>re.test(q));
 const near=rule?.[1].map(activitySearch),games=near?pool.filter(g=>fitsConditions(g,asked)&&near.some(hasWord=>hasWord(g))).slice(0,limit):[];
 const reason=rule?rule[2]:sports.length?'종목 교실에서 찾아보세요.':'다른 낱말로 찾아보세요. 예: 걷기, 던지기, 표현, 교실, 5분, 3학년';
 return {games,sports,reason,length:games.length+sports.length};
}
