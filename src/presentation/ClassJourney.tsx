import {useRef,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {FlowShell} from './FlowShell';
import {isUnsaved,readJsonStorage,removeStorage,writeStorage} from '../application/browserStorage';
import {useStorageWatch} from '../application/storageSync';
import {sfxCheer,sfxSuccess,unlockAudio} from '../application/soundEffects';
import {JOURNEY_ISLANDS,JOURNEY_KINDS,JOURNEY_TOTAL,STAMPS_PER_ISLAND,addStamp,islandStamps,isJourneyKind,journeyProgress,kindCounts,localDate,parseJourney,restoreStamps,sameStamps,undoStamp,type JourneyKind,type JourneyStamp} from '../domain/classJourney';
import {useClassRoster} from '../application/classRosterStore';
import {classStorageKey,currentClass} from '../domain/classRoster';
import {ClassSwitcher} from './components/ClassSwitcher';
import {StorageNote} from './components/BackupNudge';
import {UNDO_SECONDS,UndoNotice} from './components/UndoNotice';
import {SCREEN} from '../domain/glossary';
import './PlayExperiences.css';
import './SportsClassroom.css';
import './ClassJourney.css';

const JOURNEY_BASE='physical_class_journey_v1';
/** 이 시간 안에 다시 누른 '도장 찍기'는 두 번 탭으로 보고 무시한다. 마지막 도장 취소도 있지만, 처음부터 겹치지 않게 한다. */
export const STAMP_GAP_MS=800;
const KIND_ICON=Object.fromEntries(JOURNEY_KINDS.map(k=>[k.id,k.icon])) as Record<JourneyKind,string>;
const KIND_LABEL=Object.fromEntries(JOURNEY_KINDS.map(k=>[k.id,k.label])) as Record<JourneyKind,string>;

/** 우리 반 원정 지도. 반을 바꾸면 그 반의 지도로 다시 그린다. */
export function ClassJourney(){const roster=useClassRoster();return <JourneyOf key={roster.current} classId={roster.current} className={currentClass(roster).name}/>;}
function JourneyOf({classId,className}:{classId:string;className:string}){
 const JOURNEY_KEY=classStorageKey(JOURNEY_BASE,classId);
 const [params]=useSearchParams(),suggested=params.get('suggest');
 const [stamps,setStamps]=useState<JourneyStamp[]>(()=>parseJourney(readJsonStorage(JOURNEY_KEY)));
 // 도장을 찍거나 지우기 직전에 저장된 도장을 다시 읽는다. 다른 탭(TV로 보낸 화면 등)에서 찍은 도장을 덮어쓰지 않게.
 const stored=()=>parseJourney(readJsonStorage(JOURNEY_KEY));
 const [kind,setKind]=useState<JourneyKind>(isJourneyKind(suggested)?suggested:'play'),[confirm,setConfirm]=useState(false),[confirmUndo,setConfirmUndo]=useState(false),[fresh,setFresh]=useState(false);
 // '모두 지우고 새로 시작' 직후 잠깐 되돌릴 수 있게 지운 도장을 들고 있는다. 새 도장을 찍으면 되돌리기는 닫는다(새 도장을 덮어쓰지 않게).
 const [wiped,setWiped]=useState<{stamps:JourneyStamp[];at:number}|null>(null),[undoNote,setUndoNote]=useState('');
 // 도장 버튼을 두 번 빨리 누르면(두 번 탭) 한 번만 찍는다.
 const lastStamp=useRef(0);
 // 저장이 막히면(저장 공간이 꽉 참·사생활 보호 모드) 화면에는 남지만 닫으면 사라진다. 그 사실을 알린다.
 const [saveFailed,setSaveFailed]=useState(false);
 const progress=journeyProgress(stamps),save=(next:JourneyStamp[])=>{setStamps(next);setSaveFailed(!writeStorage(JOURNEY_KEY,JSON.stringify(next)));};
 // 다른 탭에서 도장이 바뀌면 다시 그린다. 묻고 있던 확인 칸은 닫는다(보던 도장과 달라졌으므로).
 const adopt=(next:JourneyStamp[])=>{if(sameStamps(next,stamps))return false;setStamps(next);setConfirm(false);setConfirmUndo(false);setFresh(false);return true;};
 useStorageWatch(JOURNEY_KEY,()=>{adopt(stored());if(!isUnsaved(JOURNEY_KEY))setSaveFailed(false);});
 const CHANGED='다른 화면에서 도장이 바뀌어서 새로 보여 드려요. 확인하고 다시 눌러 주세요.';
 const cancelLast=()=>{setConfirmUndo(false);if(adopt(stored())){setUndoNote(CHANGED);return;}setUndoNote('');save(undoStamp(stamps));setFresh(false);};
 const restart=()=>{if(adopt(stored())){setUndoNote(CHANGED);return;}setWiped({stamps,at:Date.now()});setUndoNote('');setSaveFailed(false);removeStorage(JOURNEY_KEY);setStamps([]);setConfirm(false);setFresh(false);};
 const bringBack=(before:JourneyStamp[])=>{const now=stored(),next=restoreStamps(before,now);if(!next){adopt(now);setUndoNote('그사이 다른 화면에서 새 도장을 찍어서 되돌리지 않았어요.');return;}save(next);setUndoNote('지운 도장을 되살렸어요.');};
 const stamp=()=>{const base=stored();if(journeyProgress(base).finished){adopt(base);return;}const now=Date.now();if(now-lastStamp.current<STAMP_GAP_MS)return;lastStamp.current=now;setUndoNote('');setWiped(null);unlockAudio();const next=addStamp(base,kind);save(next);setFresh(true);if(journeyProgress(next).justArrived)sfxCheer();else sfxSuccess();};
 const arrival=fresh?progress.justArrived:null,target=progress.sailingTo===null?null:JOURNEY_ISLANDS[progress.sailingTo];
 return <FlowShell utilities><section className="play-experiences sports-classroom class-journey" aria-label={SCREEN.journey}>
  <h1>{className} {SCREEN.journey}</h1>
  <ClassSwitcher/>
  <p>선생님이 직접 도장을 찍어요. 체육 수업을 마칠 때마다 도장을 하나 찍어요. 도장 네 개마다 섬 하나에 도착하고, 일곱 섬을 건너면 원정이 끝나요.</p>
  <p className="journey-status" role="status">{progress.finished?'일곱 섬을 모두 건넜어요. 원정 완주!':`도장 ${progress.total} / ${JOURNEY_TOTAL} · ${target!.name}까지 ${progress.stepsToNext}번 남았어요`}</p>
  {arrival&&<section className="journey-arrival" role="alert"><p className="eyebrow">섬 도착</p><h2><span aria-hidden="true">{arrival.icon}</span> {arrival.name}에 도착했어요</h2><p>{arrival.value}</p><p className="sports-guide">도착 미션 · {arrival.quest}</p><button onClick={()=>setFresh(false)}>미션을 마쳤어요</button></section>}
  <ol className="journey-map" aria-label="일곱 섬">{JOURNEY_ISLANDS.map((island,i)=>{const got=islandStamps(stamps,i),state=i<progress.arrived?'arrived':i===progress.sailingTo?'sailing':'ahead';
   return <li key={island.id} className="journey-island" data-state={state} data-island={island.id}><div className="journey-head"><span className="journey-icon" aria-hidden="true">{state==='sailing'?'⛵':island.icon}</span><div><strong>{i+1}. {island.name}</strong><small>{state==='arrived'?'도착':state==='sailing'?'항해 중':'아직 먼 섬'}</small></div></div>
    <p>{island.value}</p>
    <ul className="journey-stamps" aria-label={`${island.name} 도장 ${got.length}개`}>{Array.from({length:STAMPS_PER_ISLAND},(_,s)=><li key={s} data-filled={got[s]?'yes':'no'} title={got[s]?`${KIND_LABEL[got[s].kind]} · ${got[s].date}`:undefined}>{got[s]?KIND_ICON[got[s].kind]:''}</li>)}</ul></li>;})}</ol>
  <section className="recipe-card" aria-label="도장 찍기"><h2>오늘 수업 도장 찍기</h2>
   <div className="sports-filters" role="group" aria-label="오늘 한 수업">{JOURNEY_KINDS.map(k=><button key={k.id} aria-pressed={kind===k.id} onClick={()=>setKind(k.id)}><span aria-hidden="true">{k.icon}</span> {k.label}</button>)}</div>
   <div className="flagship-row"><button className="primary journey-go" disabled={progress.finished} onClick={stamp}>{progress.finished?'원정을 마쳤어요':`${KIND_ICON[kind]} 도장 찍기`}</button><button disabled={!stamps.length} onClick={()=>{setConfirmUndo(true);setConfirm(false);}}>마지막 도장 취소</button><button disabled={!stamps.length} onClick={()=>{setConfirm(true);setConfirmUndo(false);}}>새 원정 시작</button></div>
   {confirmUndo&&stamps.length>0&&<div className="sports-confirm" role="alert"><p>{stamps.at(-1)!.date===localDate()?'오늘':stamps.at(-1)!.date} 찍은 {KIND_LABEL[stamps.at(-1)!.kind]} 도장을 취소할까요?</p><button onClick={()=>setConfirmUndo(false)}>그대로 두기</button><button className="primary" onClick={cancelLast}>네, 취소해요</button></div>}
   {confirm&&<div className="sports-confirm" role="alert"><p>지금까지 찍은 도장 {stamps.length}개를 모두 지우고 처음부터 시작할까요? 지운 뒤 이 화면에서 {UNDO_SECONDS}초 안에는 되돌릴 수 있어요.</p><button onClick={()=>setConfirm(false)}>그대로 두기</button><button className="primary" onClick={restart}>모두 지우고 새로 시작</button></div>}
   {saveFailed&&<p className="journey-save-warning" role="alert" data-save-failed>⚠ 이 기기에 도장을 저장하지 못했어요(저장 공간이 꽉 찼거나 막혀 있어요). 이 화면을 닫으면 방금 찍은 도장이 사라질 수 있어요.</p>}
   {wiped&&<UndoNotice key={wiped.at} message={`도장 ${wiped.stamps.length}개를 지웠어요.`} onUndo={()=>bringBack(wiped.stamps)} onClose={()=>setWiped(null)}/>}
   {undoNote&&<p className="sports-muted" role="status" data-undo-done>{undoNote}</p>}
   {stamps.length>0&&<p className="sports-muted">지금까지 · {kindCounts(stamps).filter(k=>k.count).map(k=>`${k.label} ${k.count}번`).join(', ')}</p>}
   <p className="sports-muted">도장은 수업 종류와 날짜만 담아요. 학생 이름이나 개인 기록은 담지 않아요. <StorageNote/> 다른 기기에서 보려면 ‘반 관리 · 기록 파일’에서 가져와요.</p></section>
  <div className="flagship-row"><Link to="/class-progress?tab=map">활동 발자국 보기</Link><Link to="/sports">{SCREEN.sports}</Link><Link to="/hub">{SCREEN.hub}</Link><Link to="/safety">{SCREEN.safety}</Link></div>
 </section></FlowShell>;
}
