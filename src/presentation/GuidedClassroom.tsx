import { useEffect, useState, useRef } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ActivityPicker } from './ActivityLibrary';
import { FlowShell } from './FlowShell';
import { todayFrom } from './todayFrom';
import './ClassroomSetup.css';
import {AVAILABLE_GAMES,type GameDef} from '../domain/gamesData';
import {parsePlayRecipe} from '../domain/playRecipes';
import {parseLessonTransfer} from '../domain/publicLessonTransfer';
import {DEFAULT_WORKSHOP,type WorkshopSettings} from '../domain/expeditionWorkshop';
import {FLAGSHIPS,isFlagship} from '../domain/flagship';
import {SCREEN} from '../domain/glossary';
import {usesGroupPhone} from '../domain/groupPhone';
import {isSignatureId} from '../domain/signatureGames';
import {withParticle} from '../domain/koreanParticle';
import {liveActivityId} from '../domain/gameLifecycle';
/** 꾸러미 시간에 맞는 대표 원정. 20분은 본활동이 11분이라 12분짜리 비밀지도, 40분은 24분짜리 보스 원정. */
const PACKAGE_GAME={10:'expedition-map',20:'expedition-map',40:'expedition-boss'} as const;
import { lessonPresets, type LessonPreset } from '../domain/lessonPresets';
import { supabase, ensureClassroomTeacher } from '../data/supabase';
import { classroomError } from '../data/classroomRepository';
import { RecoverClassroom } from './components/admin/RecoverClassroom';
import type { GameRoom, MissionTemplate } from '../domain/types';

// 서버(create_guided_classroom)가 받는 모둠 수는 1~8이다. 더 많은 모둠으로 만든 공유 수업은 여기에 맞춰 줄인다.
const MAX_LESSON_GROUPS = 8;
// '내 수업 찾기'에 바로 보이는 수업방 수. 더 오래된 방은 '모두 보기'(내 수업 정리)에 있다.
const ROOMS_SHOWN = 8;
export function ClassroomSetup() {
  const [params]=useSearchParams();
  const [transfer]=useState(()=>parseLessonTransfer(window.location.hash));
  const [recipe]=useState(()=>parsePlayRecipe(window.location.hash));
  const requestedPackage=[10,20,40].includes(Number(params.get('package')))?Number(params.get('package')) as 10|20|40:null;
  const askedGame=recipe?.game??transfer?.activityId??params.get('game')??(requestedPackage?PACKAGE_GAME[requestedPackage]:'');
  // 합쳐지거나 정리된 활동 주소로 들어오면 이어지는 활동으로 바꾸고 안내한다.
  // 대표 게임(sig-*)은 학생 기기 수업방이 아니라 TV 한 대로 바로 한다.
  const tvOnlyAsked=isSignatureId(liveActivityId(askedGame))?AVAILABLE_GAMES.find(g=>g.type===liveActivityId(askedGame)):undefined;
  const requestedGame=tvOnlyAsked?undefined:AVAILABLE_GAMES.find(g=>g.type===liveActivityId(askedGame));
  const movedFrom=requestedGame&&askedGame&&requestedGame.type!==askedGame?askedGame:null;
  const [packageMinutes,setPackageMinutes]=useState<WorkshopSettings['packageMinutes']>(recipe?.settings.packageMinutes??requestedPackage);
  useEffect(()=>{if((window.location.hash.startsWith('#lesson=')||window.location.hash.startsWith('#recipe=')))window.history.replaceState(window.history.state,'',window.location.pathname+window.location.search);},[]);
  const [sharedSettings,setSharedSettings]=useState<WorkshopSettings|null>(recipe?.settings??null);
  // 1 활동 고르기 → 2 모둠·시간과 만들기. 활동을 정하지 못한 주소(TV 전용 등)는 1에서 시작한다.
  const [step, setStep] = useState<1|2>(requestedGame?2:1); const [game, setGame] = useState<GameDef | null>(requestedGame||null);
  const [groups, setGroups] = useState(Math.min(MAX_LESSON_GROUPS,recipe?.groups??6)); const [minutes, setMinutes] = useState(recipe?.minutes??transfer?.minutes??requestedPackage??40);
  const [reviewScores, setReviewScores] = useState(false);
  const [checked, setChecked] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const [rooms, setRooms] = useState<GameRoom[]|null>(null); const [createdId, setCreatedId] = useState('');
  const [presets, setPresets] = useState<LessonPreset[]>([]);
  const [anyActivity, setAnyActivity] = useState(false);
  // 꾸러미 시간으로 들어왔으면 무엇이 정해졌는지 보이게 펼쳐 둔다.
  const [moreOpen, setMoreOpen] = useState(packageMinutes!==null);
  const navigate = useNavigate(); const creating = useRef(false);
  // '오늘 수업'에서 왔으면 보던 계획(학년·차시)으로 돌아간다.
  const today = todayFrom(useLocation().state);
  const choose = (next: GameDef, minutesPackage: WorkshopSettings['packageMinutes'] = null) => {
    reuseLatest.current=null;setGame(next);setSharedSettings(null);setPackageMinutes(minutesPackage);setMoreOpen(minutesPackage!==null);if(minutesPackage)setMinutes(minutesPackage);
    setChecked(false);setStep(2);window.scrollTo({top:0});
  };
  const choosePreset = (preset: LessonPreset) => {choose(preset.game);setGroups(Math.min(MAX_LESSON_GROUPS,preset.groups));setMinutes(preset.minutes??40);};
  // ?reuse=1(지난 설정으로)이면 목록을 받는 대로 가장 최근 설정을 불러온다. 그 사이 활동을 직접 골랐으면 덮어쓰지 않는다.
  const reuseLatest = useRef(!requestedGame&&params.has('reuse')?choosePreset:null);
  useEffect(() => { let active = true; void (async()=>{
    const user=await supabase.auth.getUser();
    if(user.error||!user.data.user)throw Error('교사 수업 목록을 확인하지 못했습니다.');
    const r=await supabase.from('game_rooms').select('*').eq('teacher_id',user.data.user.id).order('created_at',{ascending:false});
    if(r.error)throw Error('수업 목록을 불러오지 못했습니다.');
    if(!active||!r.data)return;
    setRooms(r.data);
    const templateIds=[...new Set(r.data.map(room=>room.template_id).filter((id):id is string=>Boolean(id)))];
    if(!templateIds.length)return;
    const [templates, roomGroups]=await Promise.all([
      supabase.from('mission_templates').select('id,name,buttons').in('id',templateIds),
      supabase.from('room_groups').select('id,room_id').in('room_id',r.data.map(room=>room.id)),
    ]);
    if(templates.error||roomGroups.error)throw Error('이전 수업 설정을 불러오지 못했습니다.');
    if(!active)return;
    const list=lessonPresets(r.data, (templates.data||[]) as MissionTemplate[], roomGroups.data||[]);
    setPresets(list);
    if(list[0])reuseLatest.current?.(list[0]);
  })().catch(cause=>{if(active)setError(classroomError(cause,'목록 확인 실패'));});return()=>{active=false;};}, []);
  const create = async () => {
    if (!game || creating.current || !checked || createdId) return;
    creating.current = true; setBusy(true); setError('');
    try {
      await ensureClassroomTeacher();
      const { data: room, error: createError } = await supabase.rpc('create_guided_classroom', {
        room_name: game.name, game_type: game.type, group_count: groups,
        // Retain the legacy RPC argument until older clients are retired.
        lesson_minutes: minutes, target_percent: 75,
      });
      if (createError || !room?.id) throw new Error('수업방을 만들지 못했습니다. 연결과 교사 인증을 확인하고 다시 시도해 주세요.');
      setCreatedId(room.id);
      // New rooms default to teacher score review in the database. A teacher supervising movement
      // cannot approve item by item, so reflect scores at once unless review was chosen here.
      let policyNotice='';
      if(!reviewScores){
        const policy=await supabase.rpc('classroom_operations',{room_uuid:room.id,operation:'score-policy',review_scores:false,max_points:10000});
        if(policy.error)policyNotice='수업방은 만들었지만 점수 바로 반영 설정을 저장하지 못했습니다. 수업 화면의 ‘게임 점수 확인’에서 교사 확인을 꺼 주세요.';
      }
      if(isFlagship(game.type)){
        const initialized=await supabase.rpc('expedition_action',{p_room:room.id,p_game:game.type,p_action:'start',p_data:{mapVersion:2,settings:{...(sharedSettings??DEFAULT_WORKSHOP),packageMinutes}}});
        if(initialized.error||!initialized.data?.workshop){
          navigate('/teacher/room/'+room.id,{state:{setupNotice:'수업방은 만들었지만 꾸러미 설정을 저장하지 못했습니다. 대표 원정 편집기에서 설정을 확인해 주세요.'}});
          return;
        }
      }
      navigate('/teacher/room/'+room.id,{state:policyNotice?{setupNotice:policyNotice,justCreated:true}:{justCreated:true}});
    } catch (cause) {setError(classroomError(cause,'수업을 만들지 못했습니다.'));} finally {creating.current=false;setBusy(false);}
  };
  const badMinutes=!Number.isInteger(minutes)||minutes<5||minutes>90;
  const presetText=(preset:LessonPreset)=>`${preset.game.name} · ${preset.groups}모둠 · ${preset.minutes===null?'시간 확인 필요':`${preset.minutes}분`}`;
  // 아직 끝나지 않은 수업방을 먼저 보여 준다(쉬는 시간에 다시 찾는 것은 대부분 하던 수업이다).
  const foundRooms=[...(rooms??[]).filter(r=>r.status!=='finished'),...(rooms??[]).filter(r=>r.status==='finished')].slice(0,ROOMS_SHOWN);
  const noRooms=params.has('resume')&&rooms?.length===0;
  const manage=<details className="setup-more" open={noRooms} data-setup-more><summary>수업방 관리 · 다른 방법</summary>
        <div className="setup-list">{([10,20,40] as const).map(n=>{const pack=FLAGSHIPS.find(f=>f.id===PACKAGE_GAME[n])!;return <button type="button" key={n} onClick={()=>choose(AVAILABLE_GAMES.find(g=>g.type===pack.id)!,n)}>{n}분 꾸러미 · {pack.name}<small>필요: {pack.device}</small></button>;})}</div>
        <RecoverClassroom open={noRooms} onRecovered={id=>navigate('/teacher/room/'+id)}/>
        <nav className="setup-links" aria-label="수업방 관리"><Link to="/teacher/manage">내 수업 정리</Link><Link to="/board">{SCREEN.board}</Link><Link to="/kiosk">{SCREEN.kiosk}</Link><Link to="/admin">{SCREEN.admin}(예전 화면)</Link></nav>
      </details>;
  return <FlowShell utilities className="classroom-setup" back={today??'/today'}><h1>{SCREEN.teacher}</h1>
    {step===1?<>
      {error&&<p role="alert" className="error">{error}</p>}
      {tvOnlyAsked&&<p className="notice" role="status" data-tv-only>{withParticle(`「${tvOnlyAsked.name}」`,'은는')} 수업방 없이 TV 한 대로 해요. <Link className="setup-rules" to={'/play/'+tvOnlyAsked.type}>TV에서 바로 열기</Link></p>}
      {!!rooms?.length&&<div className="setup-again" data-setup-again>
        {presets[0]&&<button type="button" onClick={()=>choosePreset(presets[0])} data-reuse><b>지난 설정으로</b> {presetText(presets[0])}</button>}
        {presets.length>1&&<details><summary>다른 지난 설정 ({presets.length-1})</summary><div className="setup-list">{presets.slice(1).map(preset=><button type="button" key={preset.roomId} onClick={()=>choosePreset(preset)}>{presetText(preset)}</button>)}</div></details>}
        <details open={params.has('resume')} data-my-rooms><summary>내 수업 찾기 ({rooms.length})</summary><div className="setup-list">{foundRooms.map(r=><Link key={r.id} to={'/teacher/room/'+r.id}>{r.name} · {r.status==='finished'?'종료':'열기'}</Link>)}{rooms.length>ROOMS_SHOWN&&<Link to="/teacher/manage">모두 보기</Link>}</div></details>
      </div>}
      {/* 하던 수업을 찾으러 왔는데(?resume=1) 이 계정의 방이 없으면 그렇게 알리고, 복구 칸을 목록 위에서 펼쳐 준다. */}
      {noRooms&&<><p className="notice" role="status" data-no-rooms>이 계정으로 만든 수업방이 없어요. 다른 계정이나 다른 기기에서 만들었다면 아래에서 복구해 주세요.</p>{manage}</>}
      <ActivityPicker exclude={g=>isSignatureId(g.type)} narrow={{on:!anyActivity,setOn:on=>setAnyActivity(!on),keep:usesGroupPhone,kept:'모둠 폰 활동',hidden:'모둠 폰이 아닌 활동'}} onSelect={selected=>choose(selected)}/>
      {!noRooms&&manage}
    </>:<section className="card setup-card">
      <h2>{game?.name}</h2>
      {movedFrom&&game===requestedGame&&<p className="notice" data-moved-from>예전 활동은 지금 {withParticle(`‘${requestedGame!.name}’`,'으로')} 이어져요.</p>}
      {sharedSettings&&<p className="notice" data-from-recipe>공개 수업 구성을 가져왔어요.</p>}
      {transfer&&game===requestedGame&&<p className="notice" data-from-lesson>{SCREEN.teacherAi}에서 고른 수업이에요. {transfer.grade} · {transfer.goal} · {transfer.place} · {transfer.device}</p>}
      <div className="grid"><label>모둠 수<select value={groups} onChange={e=>setGroups(Number(e.target.value))}>{Array.from({length:MAX_LESSON_GROUPS},(_,i)=>i+1).map(n=><option value={n} key={n}>{n}모둠</option>)}</select></label><label>활동 시간 (분)<input type="number" min={5} max={90} value={minutes} onChange={e=>{setMinutes(Number(e.target.value));setPackageMinutes(null);}}/>{badMinutes&&<small role="status" className="error">활동 시간은 5~90분 사이의 숫자로 적어 주세요.</small>}</label></div>
      <details open={moreOpen} onToggle={e=>setMoreOpen(e.currentTarget.open)}><summary>다른 설정</summary>
        {game&&isFlagship(game.type)&&<label>수업 꾸러미<select value={packageMinutes??0} onChange={e=>{const n=Number(e.target.value);setPackageMinutes(n===0?null:n as 10|20|40);if(n)setMinutes(n);}}><option value={0}>시간만 직접 정하기</option>{[10,20,40].map(n=><option key={n} value={n}>{n}분 단계별 꾸러미</option>)}</select></label>}
        <label className="check"><input type="checkbox" checked={reviewScores} disabled={busy||!!createdId} onChange={e=>setReviewScores(e.target.checked)}/>게임 점수를 하나씩 확인한 뒤 반영하기 (수업 중에도 바꿀 수 있어요)</label>
      </details>
      <Link className="setup-rules" to={'/play/'+game?.type} target="_blank" rel="noopener noreferrer">규칙·안전 보기 (새 창)</Link>
      <label className="check"><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)}/>활동 규칙·장소·기기·안전과 참여 의사를 확인했습니다.</label>
      {error&&<p role="alert" className="error">{error}</p>}
      <div className="row"><button type="button" disabled={busy||!!createdId} onClick={()=>setStep(1)}>활동 다시 고르기</button><button type="button" className="primary" disabled={busy||!checked||badMinutes||!!createdId} onClick={()=>void create()}>{busy?'만드는 중…':'수업방 만들기'}</button></div>
      {createdId&&<Link to={'/teacher/room/'+createdId}>만들어진 수업 열기</Link>}
    </section>}
  </FlowShell>;
}

export { GuidedClassroom } from './GuidedClassroomControl';
