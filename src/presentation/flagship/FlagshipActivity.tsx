import {KeepTogether} from '../components/KeepTogether';
import {useCallback,useEffect,useRef,useState} from 'react';
import {useActivityPause} from '../../application/ActivityPauseContext';
import {StartLabel} from '../components/StartLabel';
import {StartRules} from '../components/StartRules';
import {bossReflectionChoices} from '../../domain/fourthGameRules';
import {FLAGSHIPS,FLAGSHIP_SAFETY,type FlagshipId} from '../../domain/flagship';
import {BOSS_ROUTES,DEFAULT_WORKSHOP,bossGateNames,groupWorkshop,LEVEL_NAMES,settingsOf,type WorkshopSettings} from '../../domain/expeditionWorkshop';
import {RoleRotation,RoleSwapBanner,ExpeditionTutorial,WorkshopEditor,LessonSchedule,BossContribution} from './WorkshopPanels';
import {DeviceReporting} from './DeviceReporting';
import {useExpedition} from '../../application/useExpedition';
import {MapGame} from './MapGame';
import {ShipGame} from './ShipGame';
import {LoopGame} from './LoopGame';
import {RescueGame} from './RescueGame';
import {ShadowGame} from './ShadowGame';
import type {GameResultDetails} from '../../domain/gameResultDetails';
import './flagship.css';
import {expeditionNextStep} from '../../domain/expeditionGuidance';
import '../components/minigames/common/ActivityProgress.css';
import {GroupSupport} from './GroupSupport';
import {StudentActionCue} from './StudentActionCue';
import {ExpeditionEnding} from './ExpeditionEnding';
import '../PlayExperiences.css';
import {stickyTopBottom} from '../stickyTop';

export function FlagshipActivity({game,room=null,group=null,onFinish,embedded=false,practiceSettings}:{practiceSettings?:WorkshopSettings;game:FlagshipId;room?:string|null;group?:string|null;onFinish:(details:GameResultDetails)=>void;embedded?:boolean}){
 const {snapshot:s,practice,missing,error,busy,stale,refresh,action}=useExpedition(room,game,group);
 const [contribution,setContribution]=useState(''),[nextTry,setNextTry]=useState('');
 const [ready,setReady]=useState(embedded),[solved,setSolved]=useState(false),[mode,setMode]=useState('assisted'),[confirmed,setConfirmed]=useState(false),[submitted,setSubmitted]=useState(false),[practicePhase,setPracticePhase]=useState(0);
 useEffect(()=>{if(practice&&practiceSettings)void action('settings',{settings:practiceSettings});},[practice,practiceSettings,action]);
 const resetSolved=useCallback(()=>setSolved(false),[]),markSolved=useCallback(()=>setSolved(true),[]),nextPractice=useCallback(()=>setPracticePhase(n=>Math.min(3,n+1)),[]);
 const meta=FLAGSHIPS.find(g=>g.id===game)!,me=s?.groups.find(g=>g.id===s.groupId)??s?.groups[0];
 const classroomPaused=useActivityPause();
 const suspended=classroomPaused||stale||s?.status!=='playing',disabled=suspended;
 const bossPhase=practice?practicePhase:s?.phase??0;
 const complete=game==='expedition-boss'?bossPhase>=3:['expedition-rescue','expedition-shadow'].includes(game)?solved:!!me?.done;
 const level=me&&s?groupWorkshop(me,s).level:'normal',config=s?settingsOf(s):DEFAULT_WORKSHOP;
 const progressKey=s?.runId+':'+level+':'+config.route;
 const guidance=s?expeditionNextStep(s,game,practice):null;
 const nowRef=useRef<HTMLElement>(null);
 // 시작을 누르면 '지금 할 일'이 첫 화면 맨 위에 오게 한다(붙어 있는 위쪽 메뉴 아래로).
 // 보스 원정은 안쪽 관문의 '지금 할 일'로 내려간다. 수업방 연결이 늦게 끝나도 연결된 뒤 한 번 맞춘다.
 const connected=!!s;
 useEffect(()=>{if(!ready||embedded||!connected)return;const id=requestAnimationFrame(()=>{const el=nowRef.current??document.querySelector<HTMLElement>('.flagship-now');if(el&&typeof el.scrollIntoView==='function'){el.scrollIntoView({block:'start'});window.scrollBy(0,-(stickyTopBottom()+8));}});return ()=>cancelAnimationFrame(id);},[ready,embedded,connected]);
 useEffect(()=>{setSolved(false);setConfirmed(false);setSubmitted(false);setPracticePhase(0);},[progressKey]);
 const finish=async()=>{if(!confirmed||!complete||submitted||disabled)return;
  if(['expedition-rescue','expedition-shadow'].includes(game)&&!await action('complete',{mode,movementConfirmed:true}))return;
  setSubmitted(true);onFinish({participation:'performed',completion:'complete',metrics:{활동:`${meta.name} 완료`,'참여 방식':practice?'본 기기 연습':'수업방 모둠 원정','입력 구분':game==='expedition-boss'?'문마다 조작 · 모둠 수행 확인':game==='expedition-rescue'||game==='expedition-shadow'?mode==='camera'?'기기 안의 손목 추정':'터치 연습 · 자동 동작 측정 아님':game==='expedition-loop'?'박자 입력 · 동작은 짝 확인':game==='expedition-ship'?me?.mode==='sensor'?'기기 기울기':'보조 조작':'지점 코드 · 동작은 짝 확인','활동 확인':'참여 모둠이 직접 확인 · 교사 최종 검토',...(game==='expedition-boss'?{'우리 모둠의 기여':contribution||'성찰 생략','다음에 바꿀 방법':nextTry||'성찰 생략'}:{})},selfReflection:'서로의 신호를 어떻게 연결했는지 이야기해요.'});
 };
 return <DeviceReporting send={s?.workshop&&!practice&&s.groupId&&s.status!=='finished'?action:null}><section className={`flagship ${embedded?'flagship-embedded':''}`} data-game-color="true">{!embedded&&<header className="flagship-title"><span>{meta.emoji}</span><div><p className="flagship-kicker">{practice?'연습해 보기 · 이 기기 하나로':'우리 수업의 공동 원정'}</p><h2><KeepTogether>{meta.name}</KeepTogether></h2></div></header>}
 {/* 처음 화면: 무엇을 하는지(흐름)와 큰 시작 버튼을 맨 위에 둔다. 안전 약속 확인은 시작 버튼 하나로 합친다. 30초 체험은 그 아래에 둔다. */}{!embedded&&!ready&&<section className="flagship-start" aria-label="이렇게 시작해요">{game==='expedition-map'&&<ol className="map-flow" aria-label="이렇게 해요"><li><span aria-hidden="true">🗣️</span><strong>① 힌트 묻기</strong></li><li><span aria-hidden="true">🚶</span><strong>② 걸어가 안내판 확인</strong><small>연습은 버튼으로, 실제 수업은 선생님이 붙인 안내판 QR로 확인해요.</small></li><li><span aria-hidden="true">🗳️</span><strong>③ 같은 길 고르기</strong></li></ol>}{game==='expedition-boss'&&<ol className="map-flow" aria-label="세 문">{bossGateNames(config.route).map((name,i)=><li key={name}><span aria-hidden="true">{['🗺️','🛟','🥁'][i]}</span><strong>{i+1}번 문 · {name}</strong></li>)}</ol>}{game==='expedition-loop'&&<StartRules rules={['우리 모둠의 불이 켜진 박자에 발 디딤·손뼉·작은 팔 동작을 해요.','한 사람은 박자 버튼을 눌러요. 다음에는 역할을 바꿔요.','8박자를 기록해 도시에 연결하면 끝!']}/>}<button className="flagship-primary flagship-start-button" onClick={()=>setReady(true)}><StartLabel sub="안전 약속 확인"/></button><p className="flagship-start-promise">시작하기 전에 함께 확인해요: 주변 공간이 넓은지, 기기를 세워 두었는지, 모두 하고 싶은지.</p></section>}{!embedded&&!ready&&<ExpeditionTutorial game={game}/>} {!ready?(embedded?<><p>{meta.desc}</p><button className="flagship-primary" onClick={()=>setReady(true)}><StartLabel sub="안전 약속 확인"/></button></>:<details className="flagship-more flagship-setup-more"><summary>자세히 · 권장 인원·안전·코스 바꾸기</summary><p>{meta.desc}</p>{practice&&s&&<WorkshopEditor value={config} onChange={settings=>void action('settings',{settings})}/>}<p>권장: {meta.device} · {meta.minutes}분 · 한 라운드마다 역할 교대</p><ul>{FLAGSHIP_SAFETY.map(v=><li key={v}>{v}</li>)}</ul><p>앉아서도 작은 팔·손 동작과 길 짚기로 같은 역할을 맡을 수 있어요. 카메라와 센서는 해당 기능의 켜기 버튼을 누를 때만 시작해요.</p></details>):<>
 {error&&<div role="alert" className="flagship-note"><p>{error}</p><button onClick={()=>void refresh()}>연결 다시 확인</button></div>}
 {room&&missing?<p role="status">선생님이 수업방의 ‘대표 원정 진행’에서 이 게임을 열면 연결돼요. 다른 게임을 진행 중이면 선생님께 알려 주세요.</p>:!s?<p role="status">원정 상태 연결 중…</p>:<>
 {/* 지금 할 일: 시작한 뒤 맨 위에 크게 한 줄로. 보스 원정은 안쪽 관문 화면이 자기 할 일을 보여 준다. */}{guidance&&game!=='expedition-boss'&&<section className="flagship-now" aria-label="지금 할 일" ref={nowRef}><p className="flagship-now-label">지금 할 일</p><h3>{guidance.title}</h3><p>{guidance.instruction}</p></section>}{!embedded&&<LessonSchedule snapshot={s} send={action}/>}{s.status!=='playing'&&<p role="status" className="flagship-note">{s.status==='waiting'?'선생님의 수업 시작을 기다려요.':s.status==='finished'?'수업이 종료되어 입력을 마감했어요.':'수업을 잠시 멈췄어요. 화면 입력을 멈추고 선생님을 보세요.'}</p>}
 {game==='expedition-map'&&<MapGame key={s.runId+level} snapshot={s} send={action} practice={practice} disabled={disabled||busy} onRefresh={refresh}/>}
 {game==='expedition-ship'&&<ShipGame key={s.runId+level} snapshot={s} send={action} practice={practice} disabled={suspended} pending={busy}/>}
 {game==='expedition-loop'&&<LoopGame key={s.runId+level} snapshot={s} send={action} disabled={disabled} pending={busy}/>}
 {game==='expedition-rescue'&&<RescueGame key={s.runId+level} level={level} disabled={disabled} onSolved={markSolved} onReset={resetSolved} onMode={setMode}/>}
 {game==='expedition-shadow'&&<ShadowGame key={s.runId+level} level={level} disabled={disabled} onReset={resetSolved} onSolved={markSolved} onMode={setMode}/>}
 {game==='expedition-boss'&&<><div className="flagship-boss"><span aria-hidden="true">🏰</span><h3>{bossPhase>=3?'원정대의 힘으로 기지 복원!':`${bossPhase+1}번 문 · ${bossGateNames(config.route)[bossPhase]}`}</h3><progress value={bossPhase} max={3} aria-label="함께 연 문의 수"/></div>{bossPhase<3&&<FlagshipActivity key={`${s.runId}:${bossPhase}`} embedded game={BOSS_ROUTES[config.route][bossPhase]} practiceSettings={practice?config:undefined} room={room} group={group} onFinish={practice?nextPractice:()=>void refresh()}/>}<BossContribution snapshot={s}/></>}
 {/* 하는 중에는 게임 판이 한 화면에 들어오게, 역할표·짧은 안내·체험·도움 신호는 '자세히' 하나에 접어 둔다. 보스 원정은 안쪽 관문 화면이 자기 할 일을 보여 주므로 바깥 안내를 겹쳐 두지 않는다. */}{me&&game!=='expedition-boss'&&<RoleSwapBanner snapshot={s} group={me} send={action} disabled={disabled||busy}/>}<details className="flagship-more"><summary>자세히 · {game==='expedition-boss'?'처음 체험':'역할 순서·짧은 안내·도움 신호'}</summary>{!embedded&&<p className="flagship-kicker">{LEVEL_NAMES[level]} 코스 · 게임 난이도</p>}{game!=='expedition-boss'&&<StudentActionCue game={game} disabled={disabled}/>}{me&&game!=='expedition-boss'&&<RoleRotation snapshot={s} group={me} send={action} disabled={disabled||busy}/>}{!embedded&&<ExpeditionTutorial key="after-start" game={game} collapsed/>}{game!=='expedition-boss'&&<GroupSupport snapshot={s} send={action} disabled={disabled||busy}/>}</details> {complete&&!submitted&&<ExpeditionEnding snapshot={s} practice={practice} onRetry={()=>void action('restart')}/>} {complete&&game==='expedition-boss'&&!submitted&&<section className="flagship-note"><h3>세 문을 돌아봐요 · 선택 성찰</h3><label>우리 모둠이 연결한 도움<select value={contribution} onChange={e=>setContribution(e.target.value)}><option value="">응답 생략</option>{bossReflectionChoices(BOSS_ROUTES[config.route]).map(v=><option key={v}>{v}</option>)}</select></label><label>다음 원정에서 바꿀 한 가지<select value={nextTry} onChange={e=>setNextTry(e.target.value)}><option value="">응답 생략</option>{['시작 신호를 먼저 맞추기','어려울 때 멈추고 힌트 나누기','모든 자리의 차례를 기다리기'].map(v=><option key={v}>{v}</option>)}</select></label><p>지금 문별 기여표와 함께 비교해요. 사람의 능력이나 순위를 판정하지 않아요.</p></section>}{complete&&!submitted&&<div className="flagship-finish"><h3>원정을 마쳤어요!</h3><label className="flagship-check"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/><span>모두 역할을 바꾸어 참여했고, 수행과 결과를 함께 확인했어요.</span></label><button className="flagship-primary" disabled={!confirmed||disabled} onClick={()=>void finish()}>{embedded?'이 문 미션을 마쳤어요':'활동 마치고 결과 제출'}</button><p>자동 측정으로 확인할 수 없는 동작은 교사가 최종 확인해요.</p></div>}{submitted&&<p role="status">참여 결과를 전달했어요.{game==='expedition-boss'?'':' 다른 모둠이 끝날 때까지 작은 동작으로 정리하며 기다려요.'}</p>}
 </>}
 </>}
 </section></DeviceReporting>;
}
