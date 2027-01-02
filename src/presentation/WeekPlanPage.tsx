import {useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import {FlowShell} from './FlowShell';
import {ExportMenu} from './components/ExportMenu';
import {ClassSwitcher} from './components/ClassSwitcher';
import {useClassProgress} from '../application/classProgressStore';
import {useClassRoster} from '../application/classRosterStore';
import {loadTodaySettings,saveTodaySettings} from '../application/todayLessonPrefs';
import {currentClass} from '../domain/classRoster';
import {TODAY_GRADES,TODAY_MINUTES,TODAY_SPACES,STAGE_LABEL,MAIN_KIND,mainOf,autoGear,parseTodaySettings,planGear,stagePlanText,type TodaySettings} from '../domain/todayLesson';
import {DEFAULT_WEEK_LESSONS,WEEK_LESSONS,buildWeekPlan,isShortPlan,lessonNote,lessonPath,lessonsDone,parsePinnedWeek,pinWeek,pinnedPlan,weekHeaders,weekKeyOf,weekRows,type PinnedWeek,type WeekLesson,type WeekLessons} from '../domain/weekPlan';
import {isUnsaved,readJsonStorage,removeStorage,writeStorage} from '../application/browserStorage';
import {useStorageWatch} from '../application/storageSync';
import {classStorageKey} from '../domain/classRoster';
import {SCREEN} from '../domain/glossary';
import type {ExportTable} from '../application/documentExport';
import './TodayLesson.css';
import './WeekPlanPage.css';
import {OfflineReady} from './components/OfflineReady';
import {SaveFailed} from './components/SaveFailed';
import {CloudSyncPrompt} from './components/CloudSyncPrompt';
import {SportSeriesCard} from './components/SportSeriesCard';

/**
 * 여러 차시 한 번에 짜기: 학년·장소·시간과 차시 수를 고르면 차시마다 준비운동·본게임·정리운동을 짜 준다.
 * 본게임은 우리 반 반응(👍/👎)을 보고 고른다. 1~2학년은 짧은 놀이를 이어 한다.
 * 차시를 누르면 계획표와 똑같은 '오늘 수업'이 열린다.
 */
export function WeekPlanPage(){
 const roster=useClassRoster();
 // 반을 바꾸면 그 반의 고정 계획으로 다시 그린다.
 return <WeekPlanOf key={roster.current} classId={roster.current} className={currentClass(roster).name}/>;
}
const PIN_BASE='physical_week_plan_v1';
function WeekPlanOf({classId,className}:{classId:string;className:string}){
 const progress=useClassProgress(),pinKey=classStorageKey(PIN_BASE,classId),weekKey=weekKeyOf(Date.now());
 // 이번 주에 고정해 둔 계획(주가 바뀌면 저절로 풀린다).
 const readPin=()=>parsePinnedWeek(readJsonStorage(pinKey),weekKey,parseTodaySettings);
 const [pin,setPin]=useState<PinnedWeek|null>(readPin);
 useStorageWatch(pinKey,()=>setPin(readPin()));
 const [settings,setSettings]=useState<TodaySettings>(loadTodaySettings);
 const [count,setCount]=useState<WeekLessons>(DEFAULT_WEEK_LESSONS),[shuffle,setShuffle]=useState(0);
 const set=<K extends keyof TodaySettings>(k:K,v:TodaySettings[K])=>setSettings(s=>{const n=autoGear({...s,...(k==='noGear'?{gearAuto:undefined}:{}),[k]:v,mainId:undefined});saveTodaySettings(n);return n;});
 const draft=useMemo(()=>buildWeekPlan(settings,count,progress,weekKey,shuffle),[settings,count,progress,weekKey,shuffle]);
 const plan=useMemo(()=>pin?pinnedPlan(pin):draft,[pin,draft]);
 const short=plan.lessons.some(l=>isShortPlan(l.plan));
 const done=pin?lessonsDone(pin,progress):[];
 // 그사이 다른 탭에서 먼저 정한 계획이 있으면 덮어쓰지 않고 그 계획을 보여 준다.
 const fix=()=>{const other=readPin();if(other){setPin(other);return;}const next=pinWeek(draft,Date.now());writeStorage(pinKey,JSON.stringify(next));setPin(next);};
 const unfix=()=>{removeStorage(pinKey);setPin(null);};
 const table=():ExportTable=>({title:`${className} 체육 ${plan.lessons.length}차시 계획`,fileBase:'체육차시계획',meta:[['반',className],['학년',TODAY_GRADES.find(g=>g.id===plan.settings.grade)?.label??plan.settings.grade],['장소',plan.settings.space],['한 차시',`${plan.settings.minutes}분`],...(plan.settings.noGear?[['준비물',short?'준비물 없는 놀이로만':'준비물 없는 게임으로만'] as [string,string]]:[]),['짠 주',`${plan.weekKey} 주`]],headers:weekHeaders(plan),rows:weekRows(plan)});
 // 이 기기에 저장한 '준비물 없는 놀이로만'은 그대로 두고, 학년·장소·시간만 마지막에 고른 값으로 남긴다.
 const remember=()=>{const {noGear,gearAuto}=loadTodaySettings();saveTodaySettings(autoGear({...plan.settings,noGear,gearAuto}));};
 return <FlowShell utilities back="/today" backLabel="오늘 수업" className="today-page week-page">
  <section className="today-card week-card" aria-labelledby="week-title">
   <h1 id="week-title" className="sky-head">{SCREEN.week}</h1>
   <p className="week-now">{pin?`이번 주 ${plan.lessons.length}차시 계획`:`${count}차시를 한\u00a0번에 짜요`}</p>
   {/* 인쇄물 맨 위에만 보이는 줄: 어느 반의 어떤 조건 계획인지 */}
   <p className="week-print-meta" data-week-print-meta><b>{className} 체육 {plan.lessons.length}차시 계획</b> {plan.settings.grade} · {plan.settings.space} · 한 차시 {plan.settings.minutes}분</p>
   <p className="week-lead">{short?'1~2학년은 짧은 놀이를 이어 해요. 차시마다 되도록 다른 놀이가 나오고, 👍가 많았던 놀이와 아직 안 해 본 놀이를 먼저 골라요.':'본게임은 우리 반 기록을 보고 골라요. 👍가 많았던 활동과 아직 안 해 본 활동이 먼저 나와요. 공·도구 활동이 있는 차시에는 챙길 것을 함께 적어요.'}</p>
   <ClassSwitcher manage={false}/>
   <CloudSyncPrompt/>
   {pin&&<SaveFailed keys={[pinKey]} what="이번 주 계획을">이 창을 닫으면 정한 순서가 사라져요. 아래 ‘인쇄하기’로 남겨 두거나 다시 저장해 주세요.</SaveFailed>}
   {pin?<p className="week-pinned" role="status" data-week-pinned>{isUnsaved(pinKey)?'':'📌 이번 주 계획을 정해 두었어요. 수업을 하고 반응을 남겨도 순서는 그대로예요. '}마친 차시는 {done.filter(Boolean).length} / {plan.lessons.length}</p>:<>
   <div className="today-quick" role="group" aria-label="학년과 장소">
    <div className="today-choice" role="group" aria-label="학년">{TODAY_GRADES.map(g=><button key={g.id} type="button" aria-pressed={settings.grade===g.id} onClick={()=>set('grade',g.id)}>{g.label}</button>)}</div>
    <div className="today-choice" role="group" aria-label="어디서">{TODAY_SPACES.map(s=><button key={s} type="button" aria-pressed={settings.space===s} onClick={()=>set('space',s)}>{s}</button>)}</div>
   </div>
   <div className="today-quick" role="group" aria-label="시간과 차시 수">
    <div className="today-choice" role="group" aria-label="한 차시 시간">{TODAY_MINUTES.map(m=><button key={m} type="button" aria-pressed={settings.minutes===m} onClick={()=>set('minutes',m)}>{m}분</button>)}</div>
    <div className="today-choice" role="group" aria-label="차시 수">{WEEK_LESSONS.map(n=><button key={n} type="button" aria-pressed={count===n} onClick={()=>setCount(n)} data-week-count={n}>{n}차시</button>)}</div>
    <div className="today-choice"><button type="button" aria-pressed={!!settings.noGear} onClick={()=>set('noGear',settings.noGear?undefined:true)} data-week-nogear>{settings.noGear?'✓ ':''}{settings.grade==='1~2학년'?'준비물 없는 놀이로만':'준비물 없는 게임으로만'}</button></div>
   </div>
   </>}
   <ol className="week-list" aria-label="차시 계획">{plan.lessons.map(l=><li key={l.no} className="week-lesson" data-week-lesson={l.mainId} data-done={done[l.no-1]?'yes':undefined}>
    <div className="week-lesson-head"><strong>{l.no}차시</strong>{done[l.no-1]&&<span className="week-done" data-week-done>✅ 마쳤어요</span>}<span className="week-reason" data-reason={Object.keys(l.repeats).length?'repeat':l.reason}>{lessonNote(l)}</span></div>
    {isShortPlan(l.plan)?<ShortLesson l={l}/>:<LongLesson l={l}/>}
    <p className="week-sub">돌아보기 · {l.plan.reflection}</p>
    <Link className="today-secondary week-open" to={lessonPath(l)} onClick={remember}>이 차시로 오늘 수업 열기&nbsp;→</Link>
   </li>)}</ol>
   {plan.lessons.length===0&&<p role="status">이 학년·장소에 맞는 본게임이 없어요. 장소를 바꿔 보세요.</p>}
   <div className="today-row">{pin?<button type="button" className="today-secondary" onClick={unfix} data-week-unpin>계획 다시 짜기</button>:<><button type="button" className="primary today-primary" onClick={fix} disabled={!plan.lessons.length} data-week-pin>📌 이 계획으로 정하기</button><button type="button" className="today-secondary" onClick={()=>setShuffle(n=>n+1)} data-week-shuffle>🔀 다른 순서로</button></>}<button type="button" className="today-secondary" onClick={()=>window.print()} data-week-print>🖨 인쇄하기</button><ExportMenu table={table}/></div>
   <OfflineReady/>
   <p className="today-plan-note">{pin?'주가 바뀌면 새 계획을 짤 수 있어요. 그동안 남긴 👍/👎는 다음 계획에 반영돼요.':'‘이 계획으로 정하기’를 누르면 이번 주 동안 순서가 바뀌지 않고, 마친 차시가 표시돼요.'}</p>
  </section>
  <p className="week-term-link"><Link to="/week/term" data-term-link>🗓️ <strong>{SCREEN.term}</strong> · 교과서 단원을 한 학기에 나눠 놓아요&nbsp;→</Link></p>
  <SportSeriesCard classId={classId}/>
 </FlowShell>;
}
function LongLesson({l}:{l:WeekLesson}){
 const stage=(kind:string)=>l.plan.stages.find(s=>s.kind===kind),main=stage('main'),kind=mainOf(main?.gameId)?.kind,gear=planGear(l.plan);
 return <>
  <p className="week-main"><span aria-hidden="true">{main?.emoji}</span> {main?.title} <small>본게임 {main?.minutes}분{kind&&<span className="keep-together">{` · ${MAIN_KIND[kind].icon} ${MAIN_KIND[kind].label}`}</span>}</small></p>
  {gear.length>0&&<p className="week-sub" data-week-gear>🎒 챙길 것 · {gear.map(g=>g.items.join(' / ')).join(' / ')}</p>}
  <p className="week-sub">준비운동 · {stage('warmup')?.title??'-'} / 정리운동 · {stage('cooldown')?.title??'-'}</p>
 </>;
}
/** 1~2학년 차시: 이어 하는 놀이를 횟수·시간과 함께 모두 적고, 챙길 것을 모아 보여 준다. */
function ShortLesson({l}:{l:WeekLesson}){
 const gear=planGear(l.plan);
 return <>
  <ol className="week-stages" aria-label={`${l.no}차시 순서`}>{l.plan.stages.filter(s=>s.gameId).map((s,i)=>{const from=l.repeats[s.gameId!];return <li key={i} data-week-stage={s.kind}>
   <span><small>{STAGE_LABEL[s.kind]}</small> <b><span aria-hidden="true">{s.emoji}</span> {s.title}</b>{from&&<small> · {from}차시에도 해요</small>}</span>
   <span className="week-stage-time">{stagePlanText(s)}</span>
  </li>;})}</ol>
  <p className="week-sub" data-week-gear>🎒 챙길 것 · {gear.length?gear.map(g=>`${g.title}: ${g.items.join(', ')}`).join(' / '):'따로 챙길 것이 없어요. TV만 켜면 돼요.'}</p>
 </>;
}
