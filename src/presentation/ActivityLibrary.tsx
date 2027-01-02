import {KeepTogether} from './components/KeepTogether';
import {TeacherGuidePanel} from './components/TeacherGuidePanel';
import { ActivityReviewRecord } from './components/ActivityReviewRecord';
import {variantsFor} from '../domain/gameLifecycle';
import {PHONE_CATEGORIES,PHONE_PLAYS,PHONE_PLAY_BY_ID} from '../domain/phonePlayCatalog';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { AVAILABLE_GAMES as GAMES, type GameDef } from '../domain/gamesData';
import { SOLO_ACTIVITIES, isMovementActivity, shelfLabel } from '../domain/activityShelves';
import { LOW_GRADE, lowRules } from '../domain/lowGradeReview';
import { FEATURED_GAMES, isLowOnly, lowOnlyFirst, featuredFirst, hubPool, includesArchive, isFeatured, mergedInto } from '../domain/featuredGames';
import { isQuestId } from '../domain/movementQuests';
import { isSignatureId } from '../domain/signatureGames';
import { FIT_PEOPLE, FIT_SPACES, FIT_TIMES, activityFit, matchesFit, parseFitPeople, parseFitSpace, parseFitTime, situationBadges, type FitFilter } from '../domain/activityFit';
import { activitySearch, matchSports, similarSuggestions } from '../domain/activitySearch';
import { matchShortcuts } from '../domain/featureShortcuts';
import { activityGroup, activityIcon } from '../domain/activityGroups';
import { safeReturnPath } from '../application/teacherLoginPrefs';
import { SCREEN, gradeLabel } from '../domain/glossary';
import { FAVORITES_KEY, useActivityFavorites } from '../application/useActivityFavorites';
import { useStorageWatch } from '../application/storageSync';
import { activityDetail, finishLine } from './activityDetail';
import { FlowShell } from './FlowShell';
import {PhonePlayIcon} from './components/PhonePlayIcon';
import {QuickPicks} from './components/QuickPicks';
import {UnitFinder} from './components/UnitFinder';
import {PREP_NOTE,matchUnits,textbookUnit,unitLabel} from '../data/textbookUnits';
import {SoloCourseEntry} from './components/SoloCourseEntry';
import {QUICK_SITUATIONS,parseHubSituation} from '../domain/quickSituations';
import {fitsSituation} from '../domain/quickPicks';
import {GEAR_KEY,GEAR_KINDS,parseGear,playableWith} from '../domain/ownedGear';
import {readJsonStorage,writeStorage} from '../application/browserStorage';
import {drawUndone,useDoneActivities} from '../application/doneActivities';
import {LESSON_STAGES,fitsStage,parseLessonStage,splitStageQuery} from '../domain/lessonStage';
import {GRADE_OPTIONS,fitsGrade,splitGradeQuery} from '../domain/gradeQuery';
import {WEEKLY_THEMES,inTheme,weeklyTheme} from '../domain/weeklyThemes';
import {readRecentActivities} from '../application/recentActivities';
import {activityVariations} from '../domain/activityVariations';
import {ActivityNoteEditor} from './components/ActivityNote';
import {SaveFailed} from './components/SaveFailed';

const DEVICE_OPTIONS=['스마트폰','태블릿 PC','데스크톱 PC'] as const;
// 데이터에 있는 공간만 고를 수 있게 한다. 고르면 항상 0개가 나오는 선택지를 만들지 않는다.
const SPACE_ORDER=['제자리','두 걸음','넓은 공간'] as const;
import './ActivityLibrary.css';
const purposes = ['함께 협동해요', '몸을 움직여요', '리듬을 표현해요'] as const;
const DOMAINS=['운동','스포츠','표현'] as const;
/** 준비물 없는 놀이를 끄면 함께 지우는 주소 값(people·time은 예전 주소에만 있다). */
const PHONE_KEYS=['collection','category','people','time','intensity','space'] as const;
/** '모두 지우기'가 지우는 나머지 주소 값. 보관함 보기(view)는 조건이 아니라서 남긴다. */
const FILTER_KEYS=['q','where','who','minutes','situation','domain','purpose','grade','device','gear','fav','unit','stage','theme','order'] as const;

/** 카드 상세: 규칙 3줄 / 준비 / 안전 / 쉽게·어렵게·앉아서 순서로 늘 같은 자리에 보여 준다. */
/** 혼자 할 때 따로 챙길 준비물(첫 번째만 짧게). 준비물 없는 놀이와 '별도 준비물 없음'·'개인 공간'만 적힌 활동은 없음(undefined). */
function soloGear(g:Pick<GameDef,'type'|'equipment'>):string|undefined{
 if(PHONE_PLAY_BY_ID.has(g.type))return undefined;
 const items=(g.equipment??[]).filter(e=>!/별도 (준비물|도구) 없|개인 공간|거치한 기기|물 없는/.test(e));
 const first=items[0]?.split(' · ')[0].split('(')[0].trim();
 return first||undefined;
}
function ActivityDetails({game:g,solo}:{game:GameDef;solo:boolean}){
 // 혼자 하기(/solo)에서는 팀 TV 게임으로 이어 주지 않는다.
 const d=activityDetail(g),kid=g.grades.includes(LOW_GRADE)?lowRules(g.type):undefined,merged=solo?undefined:mergedInto(g.type);
 // 관리자 점검 기록은 펼쳤을 때만 확인한다. 목록의 모든 카드가 처음부터 자료 지문(해시)을 계산하고
 // 서버 연결 모듈을 내려받던 것을 줄인다. 한 번 펼치면 접어도 그대로 둔다.
 const [opened,setOpened]=useState(false);
 return <details onToggle={e=>{if(e.currentTarget.open)setOpened(true);}}><summary>규칙·안전·교육과정 보기</summary>
  <section className="activity-detail" aria-label={`${g.name} 규칙과 준비`}>
   {merged&&<p className="activity-merged" data-merged-into={merged.type}>이 놀이는 <Link to={`${solo?'/solo/play/':'/play/'}${merged.type}`}>{merged.emoji} {merged.name}</Link>의 규칙 카드로도 할 수 있어요.</p>}
   <h4>규칙</h4><ol>{d.rules.map(r=><li key={r}><KeepTogether>{r}</KeepTogether></li>)}</ol>
   {kid&&<><h4>🐣 1~2학년은 이렇게</h4><ol data-low-rules>{kid.map(r=><li key={r}>{r}</li>)}</ol></>}
   <h4>준비</h4>{d.prepare.length?<ul>{d.prepare.map(p=><li key={p}><KeepTogether>{p}</KeepTogether></li>)}</ul>:<p>따로 준비할 것이 없어요.</p>}
   <h4>안전</h4>{d.safety.length?<ul>{d.safety.map(s=><li key={s}><KeepTogether>{s}</KeepTogether></li>)}</ul>:<p>실제 공간과 기기를 선생님과 확인해요.</p>}
   {d.adapt.length>0&&<><h4>쉽게 · 어렵게 · 앉아서</h4><dl className="activity-adapt">{d.adapt.map(a=><div key={a.label}><dt><KeepTogether>{a.label}</KeepTogether></dt><dd><KeepTogether>{a.text}</KeepTogether></dd></div>)}</dl></>}
   {/* 학년·상황에 맞게 바꿔 하기: 활동에 따로 적은 쉽게·어렵게가 있으면 인원·공간 도움말만 더한다. */}
   <h4>학년·상황에 맞게 바꿔 하기</h4><dl className="activity-adapt activity-variations" data-variations>{activityVariations(g,d.adapt.some(a=>a.label==='쉽게')).map(v=><div key={v.label}><dt><KeepTogether>{v.label}</KeepTogether></dt><dd><KeepTogether>{v.text}</KeepTogether></dd></div>)}</dl>
  </section>
  {!solo&&<TeacherGuidePanel game={g}/>}
  <p className="small"><KeepTogether>{`${g.grades.map(gradeLabel).join(' · ')} / ${g.devices.join(' · ')}`}</KeepTogether></p>
  {opened&&<ActivityReviewRecord game={g}/>}
 </details>;
}

/** 처음에 좁혀 두는 조건 하나(수업방 만들기의 '모둠 폰 활동만'). 가려진 활동이 몇 개인지 알리고 그 자리에서 푼다. */
export interface NarrowList { on: boolean; setOn: (on: boolean) => void; keep: (game: GameDef) => boolean; /** 좁혀 둔 활동(예: '모둠 폰 활동'). */ kept: string; /** 가려진 활동(예: '모둠 폰이 아닌 활동'). */ hidden: string }
/** exclude에 맞는 활동은 목록에서 뺀다(예: 수업 중에는 고를 수 없는 대표 원정). */
export function ActivityPicker({ onSelect, solo = false, exclude: never, narrow }: { onSelect?: (game: GameDef) => void; solo?: boolean; exclude?: (game: GameDef) => boolean; narrow?: NarrowList }) {
  const exclude = narrow?.on ? (g: GameDef) => !!never?.(g) || !narrow.keep(g) : never;
  const [params,setParams] = useSearchParams();
  /** 주소에서 읽은 값 가운데 고를 수 있는 것만 쓴다. 모르는 값(예전 북마크)이면 결과가 0개인데 선택 칸은 '전체'로 보이는 일이 없게. */
  const choice=(key:string,options:readonly string[])=>{const raw=params.get(key)??'';return options.includes(raw)?raw:'';};
  const phoneOnly=params.get('collection')==='phone';
  // 기본은 대표 게임만. '보관함까지 모두 보기'(?view=all)를 누르면 나머지 활동도 보여 준다.
  const viewAll=params.get('view')==='all';
  // 준비물 없는 놀이의 인원·시간은 '몇 명이 · 몇 분' 조건이 맡는다(같은 질문을 두 번 묻지 않게).
  const phoneCategory=params.get('category')||'전체',intensity=params.get('intensity')||'전체',space=params.get('space')||'전체';
  // 어디서 · 몇 명 · 몇 분: 모든 활동에 쓰는 공통 조건(주소에 남아 새로고침해도 그대로).
  // 주소 값은 고를 수 있는 값으로 바꿔 읽는다. 맞지 않는 값은 '전체'(예: ?where=체육관 → 체육관·강당, ?where=gym2 → 전체).
  // 예전 칩 '교실에서 해요'(?purpose=)는 '어디서: 교실'로 이어 준다.
  const legacyClassroom=params.get('purpose')==='교실에서 해요';
  const fit:FitFilter={space:legacyClassroom&&!params.get('where')?FIT_SPACES[0]:parseFitSpace(params.get('where')),people:parseFitPeople(params.get('who'),solo?['혼자']:FIT_PEOPLE),time:parseFitTime(params.get('minutes'))};
  const fitActive=fit.space!=='전체'||fit.people!=='전체'||fit.time!=='전체';
  const location=useLocation();
  const {isFavorite,toggleFavorite,favorites}=useActivityFavorites();
  // 저장이 막히면 방금 누른 카드 안에서 알린다(목록 위에 두면 스크롤한 화면에서 안 보인다).
  const [touched,setTouched]=useState('');
  // 해 봤어요: 우리 반 판 기록 + 선생님이 직접 켠 표시(이 기기, 반마다). 학생 혼자 하기에는 쓰지 않는다.
  const {isDone,toggleDone,doneKey}=useDoneActivities();
  const tracksDone=!solo;
  // 정렬: 추천 순(기본) · 최근에 한 것 먼저 · 짧은 것 먼저 · 긴 것 먼저 · 안 해 본 것 먼저(?order=recent|short|long|fresh)
  const SORTS=[['','추천 순'],...(tracksDone?[['recent','최근에 한 것 먼저']]:[]),['short','짧은 것 먼저'],['long','긴 것 먼저'],...(tracksDone?[['fresh','안 해 본 것 먼저']]:[])] as const;
  const order=choice('order',SORTS.map(([id])=>id));
  const freshFirst=order==='fresh';
  const [recent]=useState(()=>solo?[]:readRecentActivities());
  // 즐겨찾기만(?fav=1): 이 기기에서 ☆를 누른 활동.
  const favOnly=params.get('fav')==='1';
  // 수업 단계(?stage=warmup|main|cooldown)와 테마(?theme=). 조건에는 이번 주 테마 하나만 두고, 다른 주 테마 주소도 그대로 열린다.
  const stage=solo?null:parseLessonStage(params.get('stage'));
  const themeInfo=solo?undefined:WEEKLY_THEMES.find(t=>t.id===params.get('theme'));
  const [thisWeek]=useState(()=>weeklyTheme(new Date()));
  // 상황 단추(?situation=five|classroom|noprep|big|rain|cold|newterm)
  const situation=solo?null:parseHubSituation(params.get('situation'));
  // 교과서 단원(?unit=book-nature). 단원 칸을 펼쳐 둔 것(?units=1)도 주소에 남겨, 안내에서 바로 펼친 채로 열 수 있게 한다.
  const unit=solo?undefined:textbookUnit(params.get('unit'));
  const unitsOpen=params.get('units')==='1';
  // 가진 준비물로만: 체크한 준비물은 이 기기에 남기고, 켜고 끄기는 주소(?gear=mine)에 둔다.
  const gearOnly=!solo&&params.get('gear')==='mine';
  const readOwned=()=>new Set(parseGear(readJsonStorage(GEAR_KEY)));
  const [owned,setOwned]=useState<Set<string>>(readOwned);
  useStorageWatch(GEAR_KEY,()=>setOwned(readOwned()));
  // 저장된 체크를 다시 읽어 누른 것 하나만 바꾼다(다른 탭에서 체크한 것이 남게).
  const toggleOwned=(id:string)=>{const next=readOwned();if(owned.has(id))next.delete(id);else next.add(id);setOwned(next);writeStorage(GEAR_KEY,JSON.stringify([...next]));setLimit(PAGE);};
  // 조건 안에서 하나 뽑기
  const [picked,setPicked]=useState<string|null>(null);
  const pickRef=useRef<HTMLElement>(null),headRef=useRef<HTMLDivElement>(null),foldRef=useRef<HTMLElement>(null);
  // 검색에서 '교과서 단원으로 찾기'를 누르고 오면, 그 칸이 든 '조건'도 함께 펼친다.
  useEffect(()=>{const fold=foldRef.current?.parentElement;if(unitsOpen&&fold instanceof HTMLDetailsElement){fold.open=true;fold.querySelector('[data-unit-finder]')?.scrollIntoView({block:'nearest'});}},[unitsOpen]);
  // 위쪽의 '하나 뽑기'를 누르면 뽑힌 활동 상자가 보이게 내려 준다.
  useEffect(()=>{if(picked)pickRef.current?.scrollIntoView?.({block:'nearest',behavior:'smooth'});},[picked]);
  const domain=choice('domain',DOMAINS)||'전체',purpose=choice('purpose',purposes),grade=choice('grade',GRADE_OPTIONS)||'전체',device=choice('device',DEVICE_OPTIONS)||'전체';
  // 검색칸만 따로 들고 있는다. 주소를 거쳐 돌아오면 한글을 조합하는 도중에 글자가 끊긴다.
  const [query,setQuery]=useState(()=>params.get('q')||'');
  const PAGE=12; const [limit, setLimit] = useState(PAGE);
  // 화면에 그려진 값이 아니라 지금 주소를 고친다. 주소는 바로 바뀌고 화면은 조금 늦어서, 빠르게 이어 누르면 방금 지운 조건이 되살아났다.
  const changeParams=(change:(next:URLSearchParams)=>void)=>{const next=new URLSearchParams(globalThis.location.search);change(next);setParams(next,{replace:true});setLimit(PAGE);};
  const updateFilter=(key:string,value:string)=>changeParams(next=>{if(!value||value==='전체')next.delete(key);else next.set(key,value);if(key==='where'&&legacyClassroom)next.delete('purpose');});
  const togglePhone=()=>changeParams(next=>{if(phoneOnly)PHONE_KEYS.forEach(k=>next.delete(k));else next.set('collection','phone');});
  const clearFilters=()=>{setQuery('');changeParams(next=>[...FILTER_KEYS,...PHONE_KEYS].forEach(k=>next.delete(k)));};
  const setViewAll=(on:boolean)=>updateFilter('view',on?'all':'');
  const playHref=(id:string)=>`${solo?'/solo/play/':'/play/'}${id}?${new URLSearchParams({returnTo:location.pathname+location.search})}`;
  // 조건은 늘 접어 두고, 고른 것은 하나씩 지울 수 있는 칩으로 보여 준다. 상황은 위의 눌린 단추가 보여 준다.
  const chosen:{key:string;label:string}[]=[
    ...(fit.space!=='전체'?[{key:'where',label:`어디서: ${fit.space}`}]:[]),
    ...(fit.people!=='전체'?[{key:'who',label:`몇 명이: ${fit.people}`}]:[]),
    ...(fit.time!=='전체'?[{key:'minutes',label:`몇 분: ${fit.time}`}]:[]),
    ...(phoneOnly?[{key:'collection',label:'📱 준비물 없는 놀이'}]:[]),
    ...(phoneOnly&&phoneCategory!=='전체'?[{key:'category',label:`놀이 분류: ${phoneCategory}`}]:[]),
    ...(phoneOnly&&intensity!=='전체'?[{key:'intensity',label:`활동 강도: ${intensity}`}]:[]),
    ...(phoneOnly&&space!=='전체'?[{key:'space',label:`필요 공간: ${space}`}]:[]),
    ...(gearOnly?[{key:'gear',label:'🎒 가진 준비물로만'}]:[]),
    ...(favOnly?[{key:'fav',label:'⭐ 즐겨찾기만'}]:[]),
    ...(themeInfo?[{key:'theme',label:`${themeInfo.emoji} ${themeInfo.label}`}]:[]),
    ...(unit?[{key:'unit',label:`📚 ${unitLabel(unit)}`}]:[]),
    ...(order?[{key:'order',label:`정렬: ${SORTS.find(([id])=>id===order)?.[1]}`}]:[]),
    ...(stage?[{key:'stage',label:`수업 단계: ${LESSON_STAGES.find(x=>x.id===stage)?.label}`}]:[]),
    ...(purpose?[{key:'purpose',label:purpose}]:[]),
    ...(domain!=='전체'?[{key:'domain',label:`영역: ${domain}`}]:[]),
    ...(grade!=='전체'?[{key:'grade',label:`학년: ${gradeLabel(grade)}`}]:[]),
    ...(device!=='전체'?[{key:'device',label:`기기: ${device}`}]:[]),
  ];
  const clearOne=(key:string)=>{if(key==='collection')togglePhone();else updateFilter(key,'');};
  const isFiltered=!!query||!!situation||chosen.some(c=>c.key!=='order');
  // 검색어나 '준비물 없는 놀이' 모음, 수업 단계, 테마, 즐겨찾기·최근에 한 것은 보관함까지 모두 찾고, 대표 게임을 앞에 둔다.
  const view={viewAll,query,phoneOnly,stage,theme:themeInfo?.id,grade,mine:favOnly||(order==='recent'&&recent.length>0),unit:unit?.id};
  const archiveIncluded = !solo && includesArchive(view);
  const pool = solo ? SOLO_ACTIVITIES : hubPool(view);
  const source = exclude ? pool.filter(g => !exclude(g)) : pool;
  // 검색칸에 적은 학년('5학년')과 '학년' 조건(1~2학년)이 다르면 섞어서 보여 주지 않는다. 결과를 비우고 아래에서 까닭을 말한다.
  const gradeQuery=splitGradeQuery(query),asked=gradeQuery.grades,gradeClash=grade!=='전체'&&asked.length>0&&!asked.some(g=>g===grade);
  const fitsQuery = activitySearch(query);
  // 즐겨찾기만 볼 때 방금 ★를 끈 카드는 남겨 둔다. 잘못 눌러도 그 자리에서 다시 켤 수 있게.
  const fitsRest = (g:GameDef) => {const p=PHONE_PLAY_BY_ID.get(g.type);return !gradeClash&&matchesFit(g,fit)&&(!phoneOnly||!!p&&(phoneCategory==='전체'||p.category===phoneCategory)&&(intensity==='전체'||p.intensity===intensity)&&(space==='전체'||p.space===space))&&(domain === '전체' || g.domain === domain) && fitsQuery(g) && (grade === '전체' || fitsGrade(g,grade)) && (device === '전체' || g.devices.some(v => v === device)) && (!purpose || (purpose === purposes[0] ? g.playMode === '협동' : purpose === purposes[1] ? isMovementActivity(g) : g.domain === '표현')) && (!gearOnly || playableWith(g,owned)) && (!stage || fitsStage(g,stage)) && (!themeInfo || inTheme(g,themeInfo.id)) && (!unit || unit.ids.includes(g.type)) && (!favOnly || isFavorite(g.type) || g.type===touched);};
  const fits = (g:GameDef) => fitsRest(g) && (!situation || fitsSituation(g,situation));
  const matchedRaw = source.filter(fits);
  // 혼자 하기는 준비물 없이 바로 하는 활동을 먼저 보여 준다(집에서 혼자 들어온 학생이 바로 고를 수 있게).
  const ordered = solo ? [...matchedRaw].sort((a,b)=>Number(!!soloGear(a))-Number(!!soloGear(b))) : grade===LOW_GRADE ? lowOnlyFirst(featuredFirst(matchedRaw)) : featuredFirst(matchedRaw);
  // '안 해 본 것 먼저': 같은 순서를 지키면서 해 본 활동을 뒤로 보낸다.
  const minutesOf=(g:GameDef)=>activityFit(g).minutes;
  const recentRank=(g:GameDef)=>{const at=recent.indexOf(g.type);return at<0?recent.length:at;};
  // 단원을 고르면 단원에 적힌 차례(꼭 맞는 것부터)를 따른다.
  const matched = unit&&!order ? [...ordered].sort((a,b)=>unit.ids.indexOf(a.type)-unit.ids.indexOf(b.type))
    : order==='recent' ? [...ordered].sort((a,b)=>recentRank(a)-recentRank(b))
    : freshFirst ? [...ordered].sort((a,b)=>Number(isDone(a.type))-Number(isDone(b.type)))
    : order==='short' ? [...ordered].sort((a,b)=>minutesOf(a)-minutesOf(b))
    : order==='long' ? [...ordered].sort((a,b)=>minutesOf(b)-minutesOf(a)) : ordered;
  // 대표 게임 보기에서 조건에 맞는 보관함 활동이 더 있으면 알려 준다.
  const archiveMore = !solo && !archiveIncluded ? (exclude ? GAMES.filter(g=>!exclude(g)) : GAMES).filter(g=>!isFeatured(g.type)&&fits(g)).length : 0;
  // 화면에 적힌 수와 실제 카드 수가 늘 같도록 비슷한 활동도 묶지 않고 모두 보여 준다(카드에 '비슷한 활동: …' 표시가 붙는다).
  const games = matched;
  // 좁혀 둔 조건 때문에 안 보이는 활동 가운데 지금 검색어·조건에 맞는 수. 풀면 보관함까지 모두 보이게 해, 눌렀을 때 정말 그만큼 늘어난다.
  const hiddenFit = (test:(g:GameDef)=>boolean) => narrow?.on ? GAMES.filter(g=>!never?.(g)&&!narrow.keep(g)&&test(g)).length : 0;
  const narrowed = hiddenFit(fits);
  // 결과가 없을 때: 지금 목록의 보관함에 맞는 것이 있으면 그것부터 권한다. 거기에도 없을 때만 가려진 활동을 말한다.
  const onlyHidden = narrowed>0&&!archiveMore;
  // 누른 상황 단추 때문에 검색 결과가 하나도 없으면 그렇게 말하고, 검색어는 남긴 채 상황만 푼다.
  const situationInfo = QUICK_SITUATIONS.find(s=>s.id===situation), blocked = !!situationInfo&&!!query&&!games.length&&!narrowed;
  // 지금 목록에 없으면 가려진 활동까지 센다. 그때는 상황과 좁히기를 함께 풀어야 적힌 수만큼 나온다.
  const keptWithout = blocked ? source.filter(fitsRest).length : 0, withoutSituation = keptWithout||(blocked ? hiddenFit(fitsRest) : 0);
  const dropSituation = () => {if(!keptWithout)narrow?.setOn(false);changeParams(next=>{next.delete('situation');if(!keptWithout)next.set('view','all');});foldRef.current?.focus();};
  // 목록 처음으로 올릴 때 키보드 위치도 함께 옮긴다. 화면만 올리면 다음 Tab이 새로 나온 카드를 건너뛴다.
  const setNarrow = (on:boolean) => {narrow?.setOn(on);setViewAll(!on);window.requestAnimationFrame(()=>{headRef.current?.focus({preventScroll:true});headRef.current?.scrollIntoView({block:'start'});});};
  const suggestions = !games.length && query ? similarSuggestions(query, exclude ? source : pool) : {games:[],sports:[],reason:'',length:0};
  // 종목 이름을 찾으면 활동이 몇 개 나오든 종목 교실을 맨 위에 보여 준다(혼자 하기 제외).
  const sportHits = !solo && query ? matchSports(query) : [], shortcuts = !solo && query ? matchShortcuts(query,4,games.length>0) : [];
  const moreSports = suggestions.sports.filter(s=>!sportHits.some(e=>e.id===s.id));
  // '준비운동'·'본활동'·'정리운동'을 적으면 수업 단계로 찾은 결과를 보여 주고, 수업 단계 조건으로 바꿀 수 있게 한다.
  const stageQuery = query ? splitStageQuery(query) : null, stageHit = stageQuery?.stage ? LESSON_STAGES.find(x=>x.id===stageQuery.stage) : undefined;
  const unitHits = !solo && query && !unit ? matchUnits(query) : [];
  // 단원을 고르면 칸을 접고 목록 처음으로 데려간다. 검색칸의 말과, 단원과 어긋날 수 있는 학년·영역·목적 조건은 함께 지운다(장소·시간·준비물은 그대로).
  const chooseUnit=(id:string)=>{setQuery('');changeParams(next=>{for(const k of ['q','units','grade','domain','purpose','stage','theme'])next.delete(k);next.set('unit',id);});const fold=foldRef.current?.parentElement;if(fold instanceof HTMLDetailsElement)fold.open=false;window.requestAnimationFrame(()=>{headRef.current?.focus({preventScroll:true});headRef.current?.scrollIntoView({block:'nearest'});});};
  const keepQuery=(next:URLSearchParams,rest:string)=>{setQuery(rest);if(rest)next.set('q',rest);else next.delete('q');};
  const useStageFilter=()=>{if(stageHit&&stageQuery)changeParams(next=>{next.set('stage',stageHit.id);keepQuery(next,stageQuery.rest);});};
  // '3학년'처럼 학년을 적으면 어느 학년 묶음으로 찾았는지 알리고, 학년 조건으로 바꿀 수 있게 한다. 바꿔도 결과가 줄지 않게 보관함까지 함께 켠다.
  const askedLabel=asked.map(gradeLabel).join(' · ');
  const useGradeFilter=()=>changeParams(next=>{next.set('grade',asked[0]);if(!solo)next.set('view','all');keepQuery(next,gradeQuery.rest);});
  const displayed = games.slice(0, limit);
  const phoneCount=(solo?SOLO_ACTIVITIES:exclude?GAMES.filter(g=>!exclude(g)):GAMES).filter(g=>PHONE_PLAY_BY_ID.has(g.type)).length;
  const pickedGame=picked?games.find(g=>g.type===picked):undefined;
  // 조건에 맞는 활동 가운데 하나를 고른다. 방금 뽑은 것은 다시 뽑지 않고, 안 해 본 활동이 있으면 그 가운데서 뽑는다.
  const drawOne=()=>{const others=games.filter(g=>g.type!==picked),next=drawUndone(others.length?others:games,g=>tracksDone&&isDone(g.type));if(next)setPicked(next.type);};
  const screenHref=(id:string)=>`/hub/screen/${id}?${new URLSearchParams({...(grade===LOW_GRADE?{low:'1'}:{}),returnTo:location.pathname+location.search})}`;
  const fitOptions=[['where','어디서',fit.space,FIT_SPACES],['who','몇 명이',fit.people,solo?(['혼자'] as const):FIT_PEOPLE],['minutes','몇 분',fit.time,FIT_TIMES]] as const;
  return <>
    <label className="activity-search-top"><span className="sr-only">활동 찾기</span><input type="search" placeholder="이름 · 장소 · 종목 · 예전 이름" value={query} onChange={e => { setQuery(e.target.value);updateFilter('q',e.target.value); }}/></label>
    {(sportHits.length>0||shortcuts.length>0)&&<nav className="activity-shortcuts" aria-label="종목 교실·수업 도구·안내 바로가기" data-search-shortcuts><p>활동 목록 밖의 바로가기</p><ul>{sportHits.map(s=><li key={`sport-${s.id}`}><Link to={`/sports/${s.id}`} data-sport-hit={s.id}><b><span aria-hidden="true">{s.icon}</span> 종목 교실 · {s.name}</b><span>{s.sub} · 여섯 단계 종목 수업</span></Link></li>)}{shortcuts.map(s=><li key={s.id}><Link to={s.to} data-shortcut={s.id}><b>{s.icon} {s.title}</b><span>{s.summary}</span></Link></li>)}</ul></nav>}
    {unitHits.length>0&&<ul className="unit-hits" aria-label="비슷한 이름의 교과서 단원" data-unit-hits>{unitHits.map(u=><li key={u.id}><button type="button" onClick={()=>chooseUnit(u.id)} data-unit-hit={u.id}><span aria-hidden="true">📚</span> {unitLabel(u)}</button></li>)}</ul>}
    {stageHit&&<p className="activity-situation-chosen" data-stage-hit={stageHit.id}><span><strong>수업 단계 · {stageHit.label}</strong> · {stageHit.note}</span>{!solo&&<button type="button" onClick={useStageFilter}>수업 단계 조건으로 고르기</button>}</p>}
    {asked.length>0&&!gradeClash&&asked.join()!==grade&&<p className="activity-situation-chosen" data-grade-hit={asked.join()}><span><strong>학년 · {askedLabel}</strong>{asked.length>1?' · 모두 함께 할 수 있는 활동이에요':' · 이 학년이 할 수 있는 활동이에요'}</span>{asked.length===1&&<button type="button" onClick={useGradeFilter}>학년 조건으로 고르기</button>}</p>}
    {!solo&&<QuickPicks chosen={situation} onChoose={id=>updateFilter('situation',id??'')} onDraw={games.length>0?drawOne:undefined}/>}
    <div className="activity-conditions">
    <details className="activity-filter-more" data-conditions><summary ref={foldRef}>조건</summary>
    <div className="activity-filter-grid">
     {fitOptions.map(([key,label,value,options])=><label key={key}>{label}<select aria-label={label} value={value} onChange={e=>updateFilter(key,e.target.value)}><option>전체</option>{options.map(v=><option key={v}>{v}</option>)}</select></label>)}
     <label>학년<select value={grade} onChange={e=>updateFilter('grade',e.target.value)}>{['전체',...GRADE_OPTIONS].map(v=><option key={v} value={v}>{gradeLabel(v)}</option>)}</select></label>
     <label>활동 영역<select aria-label="활동 영역" value={domain} onChange={e=>updateFilter('domain',e.target.value)}>{['전체',...DOMAINS].map(v=><option key={v}>{v}</option>)}</select></label>
     {!solo&&<label>수업 단계<select aria-label="수업 단계" value={stage??'전체'} onChange={e=>updateFilter('stage',e.target.value)} data-stage-filter><option value="전체">전체</option>{LESSON_STAGES.map(x=><option key={x.id} value={x.id}>{x.label}</option>)}</select></label>}
     <label>사용 기기<select value={device} onChange={e=>updateFilter('device',e.target.value)}>{['전체',...DEVICE_OPTIONS].map(v=><option key={v}>{v}</option>)}</select></label>
     <label>정렬<select aria-label="정렬" value={order} onChange={e=>updateFilter('order',e.target.value)} data-sort>{SORTS.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
    </div>
    {!solo&&<UnitFinder key={unit?.id??''} chosen={unit} onChoose={chooseUnit}/>}
    <div className="chips" aria-label="목적과 준비물">{purposes.filter(p=>!solo||p!==purposes[0]).map(p=><button key={p} aria-pressed={purpose===p} onClick={()=>updateFilter('purpose',p===purpose?'':p)}>{p}</button>)}<button aria-pressed={phoneOnly} onClick={togglePhone}>📱 준비물 없는 놀이만 ({solo?phoneCount:`${phoneCount} · 보관함 포함`})</button>{!solo&&<button aria-pressed={gearOnly} onClick={()=>updateFilter('gear',gearOnly?'':'mine')} data-gear-toggle>🎒 가진 준비물로만</button>}<button aria-pressed={favOnly} onClick={()=>{setTouched('');updateFilter('fav',favOnly?'':'1');}} data-fav-toggle>⭐ 즐겨찾기만</button>{!solo&&<button aria-pressed={themeInfo?.id===thisWeek.id} onClick={()=>updateFilter('theme',themeInfo?.id===thisWeek.id?'':thisWeek.id)} data-theme-toggle>{thisWeek.emoji} 이번 주 테마 · {thisWeek.label}</button>}</div>
    {gearOnly&&<fieldset className="activity-gear" data-gear-panel><legend>우리 학교에 있는 준비물</legend><p>체크한 준비물만으로 할 수 있는 활동과 준비물 없이 하는 활동만 보여 줘요. 체크한 것은 이 기기에 남아요.</p>
     <div className="activity-gear-list">{GEAR_KINDS.map(k=><label key={k.id}><input type="checkbox" checked={owned.has(k.id)} onChange={()=>toggleOwned(k.id)} data-gear={k.id}/><span aria-hidden="true">{k.emoji}</span> {k.label}</label>)}</div><SaveFailed keys={[GEAR_KEY]} what="체크한 준비물을"/></fieldset>}
    {phoneOnly&&<fieldset className="phone-filter-grid"><legend>준비물 없는 놀이 고르기</legend>{([
      ['category','놀이 분류',phoneCategory,['전체',...PHONE_CATEGORIES]],['intensity','활동 강도',intensity,['전체','낮음','보통']],['space','필요 공간',space,['전체',...SPACE_ORDER.filter(v=>PHONE_PLAYS.some(p=>p.space===v))]],
    ] as const).map(([key,label,value,options])=><label key={key}>{label}<select aria-label={label} value={value} onChange={e=>updateFilter(key,e.target.value)}>{options.map(v=><option key={v}>{v}</option>)}</select></label>)}<p>폰은 내려놓고 움직여요. 스마트폰 1대를 함께 쓰거나, TV에 띄워 반 전체가 해요.</p></fieldset>}
    </details>
    {chosen.length>0&&<ul className="activity-filter-chosen" aria-label="고른 조건">{chosen.map(c=><li key={c.key}><button type="button" onClick={()=>{clearOne(c.key);foldRef.current?.focus();}} aria-label={`${c.label} 조건 지우기`} data-chosen={c.key}>{c.label} <span aria-hidden="true">✕</span></button></li>)}</ul>}
    {chosen.length+Number(!!query)+Number(!!situation)>1&&<button type="button" className="activity-clear-all" onClick={()=>{clearFilters();foldRef.current?.focus();}} data-clear-all>모두 지우기</button>}
    </div>
    {unit?.prep&&<p className="activity-situation-chosen" data-unit-prep><span>{PREP_NOTE}</span></p>}
    {!solo&&!onSelect&&grade===LOW_GRADE&&<p className="activity-situation-chosen" data-low-link><span><span aria-hidden="true">🐣</span> <strong>그림만 보고 따라 하는 놀이</strong>를 모아 두었어요.</span><Link to="/hub/low">저학년 놀이터 열기&nbsp;→</Link></p>}
    <div className="inline-title activity-list-title" ref={headRef} tabIndex={-1} style={{margin:'14px 0 12px'}}><h2>{solo ? '혼자 할 수 있는 활동' : !archiveIncluded ? (isFiltered ? '조건에 맞는 추천 활동' : <><span className="inline-title-long">먼저 해 보기 좋은 </span>{`추천 활동 ${source.length}개`}</>) : query ? '찾은 활동 · 추천 활동 먼저' : isFiltered ? `조건에 맞는 활동 ${matched.length}개` : `보관함까지 모든 활동 ${matched.length}개`}</h2>{games.length>0&&<span className="muted small" data-list-count role="status" aria-live="polite">{displayed.length<games.length?`${games.length}개 중 ${displayed.length}개 표시`:`${games.length}개 모두 표시`}</span>}</div>
    {order==='recent'&&!recent.length&&<p className="muted small" role="status" data-no-recent>아직 이 기기에서 연 활동이 없어요. 추천 순서로 보여 드려요.</p>}
    {!solo&&pickedGame&&<section ref={pickRef} className="activity-picked" aria-labelledby="activity-picked-title" data-picked={pickedGame.type}>
     <p className="activity-picked-label" role="status">🎲 오늘은 이 활동 어때요?</p>
     <h3 id="activity-picked-title"><span aria-hidden="true">{pickedGame.emoji}</span> {pickedGame.name}{isDone(pickedGame.type)&&<span className="activity-done-badge"> ✅ 해 봤어요</span>}</h3>
     <p>{pickedGame.desc}</p>
     <div className="activity-picked-actions">{onSelect?<button type="button" className="primary" onClick={()=>onSelect(pickedGame)}>이 활동 선택</button>:<><Link className="primary" to={playHref(pickedGame.type)}>활동 열기</Link><Link className="secondary" to={screenHref(pickedGame.type)}>📺 수업 화면</Link></>}{games.length>1&&<button type="button" onClick={drawOne} data-draw-again>🎲 다른 활동 뽑기</button>}<button type="button" onClick={()=>setPicked(null)}>닫기</button></div>
    </section>}
    {/* 카드를 누른 뒤 다른 화면에 다녀와도, 아직 저장되지 않은 표시가 있으면 목록 위에서 알린다. */}
    {!touched&&!onSelect&&<SaveFailed keys={solo?[FAVORITES_KEY]:[FAVORITES_KEY,doneKey]} what="즐겨찾기나 ‘해 봤어요’ 표시를"/>}
    <div className="grid three">{displayed.map(g => {const group=activityGroup(g),cardFit=activityFit(g);return <article className="card catalog-card catalog-card-compact" data-game-card={g.type} key={g.type}>
      {/* 카드는 이름 · 한 줄 규칙 · 인원·시간만. TV 첫 화면에 두 줄이 보이게 하고, 나머지는 '자세히'에 접는다. */}
      <div className="activity-card-top"><span className="activity-card-icon" aria-hidden="true">{PHONE_PLAY_BY_ID.has(g.type)?<PhonePlayIcon gameType={g.type}/>:activityIcon(g)}</span>
       {/* 이름을 눌러도 열린다. */}
       <h3>{onSelect?g.name:<Link className="activity-name-link" to={playHref(g.type)}><KeepTogether>{g.name}</KeepTogether></Link>}</h3>
       <button type="button" className="activity-fav" aria-pressed={isFavorite(g.type)} aria-label={`${g.name} 즐겨찾기`} onClick={()=>{toggleFavorite(g.type);setTouched(g.type);}}>{isFavorite(g.type)?'★':'☆'}</button></div>
      {touched===g.type&&<SaveFailed keys={[FAVORITES_KEY]} what="즐겨찾기를"/>}
      <p className="activity-oneline" data-card-rule><KeepTogether>{g.desc}</KeepTogether></p>
      <p className="activity-meta" data-card-meta>{solo?<><span data-solo-who><span aria-hidden="true">👤</span><span className="sr-only">인원 </span> 혼자</span><span data-solo-gear><span aria-hidden="true">{soloGear(g)?'🎒':'🙌'}</span><span className="sr-only">준비물 </span> {soloGear(g)??'준비물 없음'}</span></>:<span><span aria-hidden="true">👥</span><span className="sr-only">인원 </span> {cardFit.wholeClass?'반 전체':cardFit.people.join(' · ')||'모둠'}</span>}<span><span aria-hidden="true">⏱</span><span className="sr-only">시간 </span> {cardFit.minutes}분</span>{isLowOnly(g)&&<span data-low-only><span aria-hidden="true">🐣</span> 1~2학년</span>}{!solo&&!isFeatured(g.type)&&!isLowOnly(g)&&<span className="activity-meta-archive" data-archive>🗄 보관함</span>}{!solo&&isFeatured(g.type)&&archiveIncluded&&<span className="activity-meta-featured" data-featured>⭐ 추천 활동</span>}{tracksDone&&isDone(g.type)&&<span className="activity-done-badge" data-done>✅ 해 봤어요</span>}</p>
      <div className="activity-card-foot"><div className="card-action">{onSelect ? <button className="secondary button-wide" onClick={() => onSelect(g)}>이 활동 선택</button> : <Link className="secondary button-wide card-open" to={playHref(g.type)}>{solo ? '체험하기' : '활동 열기'}</Link>}</div>
      <details className="activity-card-more" data-card-more><summary aria-label={`${g.name} 자세히`}>자세히</summary>
      <p className="activity-situation" data-situation>{situationBadges(g,fit).map(b=><span key={b}>{b}</span>)}</p>
      <p className="activity-finish"><strong>이렇게 하면 끝나요</strong> · <KeepTogether>{finishLine(g)}</KeepTogether></p>
      <p className="activity-tags"><span className="pill">{group.icon} {group.label}</span>{isQuestId(g.type) && <span className="pill">연습부터 차근차근</span>}{!solo&&shelfLabel(g.type)&&<span className="pill" data-shelf-note>{shelfLabel(g.type)}</span>}{variantsFor(g.type).length>0&&<span className="pill">다른 놀이 방법 {variantsFor(g.type).length}개</span>}</p>
      {g.recommendedDevice&&<p className="small">{cardFit.wholeClass?'화면: TV·전자칠판 1대에 띄워 반 전체가 봐요(없으면 '+g.recommendedDevice+' 1대를 모두가 보이게 세워 둬요)':`기기: ${g.recommendedDevice} 1대를 세워 두고 해요`}</p>}
      {!solo&&<div className="activity-card-extra">{!onSelect&&<Link className="secondary" to={screenHref(g.type)} data-screen-link>📺 수업 화면으로 띄우기</Link>}<button type="button" aria-pressed={isDone(g.type)} onClick={()=>{toggleDone(g.type);setTouched(g.type);}} data-done-toggle>{isDone(g.type)?'✅ 해 봤어요 (끄기)':'해 봤어요 표시'}</button></div>}
      {!solo&&touched===g.type&&<SaveFailed keys={[doneKey]} what="‘해 봤어요’ 표시를"/>}
      <ActivityDetails game={g} solo={solo}/>
      {!solo&&<ActivityNoteEditor id={g.type} name={g.name}/>}
      {!onSelect&&!solo&&!isSignatureId(g.type)&&<Link className="secondary button-wide" to={`/teacher/setup?game=${g.type}`}>이 활동으로 {SCREEN.teacher}</Link>}{!onSelect&&!solo&&isSignatureId(g.type)&&<p className="small muted" data-tv-only>📺 학생 기기 없이 TV 한 대로 반 전체가 해요</p>}
      </details></div></article>;})}</div>
    {!games.length && <div role="status" className="notice">
      {gradeClash?<><p data-grade-clash>맞는 활동이 없어요. 학년 조건은 ‘{gradeLabel(grade)}’인데 검색칸의 학년은 ‘{askedLabel}’이에요. 둘이 달라서 함께 찾을 수 없어요.</p><button type="button" className="primary" onClick={()=>updateFilter('grade','')} data-grade-clash-fix>{askedLabel}으로 찾기</button> </>
       :favOnly&&!favorites.size?<p data-no-favorites>아직 즐겨찾기한 활동이 없어요. 카드의 ☆를 누르면 여기에 모여요.</p>
       :onlyHidden?<p data-narrow-hidden>{narrow!.kept} 가운데 맞는 것이 없어요. {narrow!.hidden}에는 {narrowed}개 있어요.</p>
       :withoutSituation>0?<p>‘{situationInfo!.label}’에 맞는 활동 가운데에는 없어요.</p>
       :<p>{archiveMore>0?'추천 활동 가운데 맞는 활동이 없어요.':'맞는 활동이 없어요.'} {fitActive?'‘어디서 · 몇 명 · 몇 분’ 가운데 하나를 ‘전체’로 바꿔 보세요.':asked.length>0&&gradeQuery.rest?`‘${gradeQuery.rest}’ 말을 빼고 찾아보세요.`:'검색어나 조건을 바꿔 보세요.'}{query&&grade==='전체'&&!asked.length?' 학년은 검색칸 아래 ‘조건’에서도 고를 수 있어요.':''}</p>}
      {onlyHidden&&<button type="button" className="primary" onClick={()=>setNarrow(false)} data-any-activity>{narrow!.hidden}도 보기 ({narrowed}개)</button>}
      {withoutSituation>0&&<button type="button" className="primary" onClick={dropSituation} data-drop-situation>‘{situationInfo!.label}’ 빼고 찾기 ({withoutSituation}개)</button>}
      {query&&!gradeClash&&!narrowed&&!withoutSituation&&<><p>{sportHits.length>0&&!suggestions.games.length?'검색칸 아래 종목 교실에서 바로 열 수 있어요.':shortcuts.length>0&&!suggestions.games.length?'검색칸 아래 바로가기에서 열 수 있어요.':suggestions.reason}</p>{!solo&&!shortcuts.length&&!sportHits.length&&<p data-feature-hint>‘점수판’, ‘지도안’, ‘인쇄’처럼 기능 이름으로도 찾을 수 있어요.</p>}{suggestions.games.length+moreSports.length>0&&<ul className="activity-suggestions" aria-label="비슷한 활동">{suggestions.games.map(s=><li key={s.type}><Link to={playHref(s.type)}>{s.name}</Link></li>)}{!solo&&moreSports.map(s=><li key={s.id}><Link to={`/sports/${s.id}`}>{s.name}</Link></li>)}</ul>}</>}
      {isFiltered&&<button type="button" onClick={()=>{clearFilters();foldRef.current?.focus();}}>조건 모두 지우기</button>}</div>}
    {/* 조건을 고르지 않았을 때는 아래 '보관함까지 모두 보기' 단추 하나로 충분하다(같은 일을 하는 단추가 두 개 겹쳐 헷갈렸다). */}
    {archiveMore>0&&isFiltered&&<p className="notice activity-archive-more" style={{marginTop:20}}>조건에 맞는 활동이 보관함에 {archiveMore}개 더 있어요. <button type="button" onClick={()=>setViewAll(true)}>보관함까지 보기</button></p>}
    {narrow&&games.length>0&&(!narrow.on||narrowed>0)&&<button type="button" className="activity-narrow" onClick={()=>setNarrow(!narrow.on)} data-any-activity>{narrow.on?`${narrow.hidden}도 보기 (${narrowed}개)`:`${narrow.kept}만 보기`}</button>}
    <div className="activity-list-more">
    {displayed.length < games.length && <button onClick={() => setLimit(displayed.length + PAGE)}>활동 더 보기</button>}
    {!solo && !includesArchive({...view,viewAll:false}) && <button type="button" className="activity-view-toggle" aria-pressed={viewAll} onClick={() => setViewAll(!viewAll)}>{viewAll ? `⭐ 추천 활동만 보기 (${FEATURED_GAMES.filter(g=>!exclude||!exclude(g)).length}개)` : <>{`🗄 보관함까지 모두 보기 (${exclude ? GAMES.filter(g => !exclude(g)).length : GAMES.length}개)`}<small className="activity-view-toggle-note">추천에서 빠진 활동까지 함께 봐요</small></>}</button>}
    </div>
    {/* 카드 앞에는 다른 화면으로 가는 링크를 두지 않는다(r178): 목록을 다 본 자리에서 이어 준다. */}
    {!solo&&!onSelect&&grade!==LOW_GRADE&&<p className="activity-courses-link" data-courses-link><Link to="/hub/courses"><span aria-hidden="true">👣</span> <strong>{SCREEN.courses}</strong> · 15분 넘게 이어 하는 야외·전통·작전 놀이, 새 종목, 춤과 체력 수업&nbsp;→</Link></p>}
  </>;
}
export function ActivityLibrary({ solo = false }: { solo?: boolean }) {
  const [params]=useSearchParams(),from=solo?'/solo':safeReturnPath(params.get('returnTo'))??'/';
  return <FlowShell utilities back={from} className={solo ? 'solo-library' : ''}><section className="activity-library-head"><h1>{solo ? SCREEN.soloMore : SCREEN.hub}</h1>{solo&&<><p className="forest-lead">학생 정보 입력 없이, 혼자 할 수 있는 {SOLO_ACTIVITIES.length}개 활동이에요.</p><SoloCourseEntry/><nav className="forest-hero-actions" aria-label="활동 기록과 수업"><Link to="/records">{SCREEN.myRecords}</Link></nav></>}</section><ActivityPicker solo={solo}/></FlowShell>;
}
