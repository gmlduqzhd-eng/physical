import {withParticle} from '../domain/koreanParticle';
import {isFlagship} from '../domain/flagship';
import {isSignatureId} from '../domain/signatureGames';
import {FlagshipControl} from './flagship/FlagshipControl';
import { ClassroomScoreReview } from './components/ClassroomScoreReview';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useGameLogic } from '../application/useGameLogic';
import { useGameTimer } from '../application/useGameTimer';
import { timeOffset } from '../application/timeSync';
import { supabase } from '../data/supabase';
import { classroomError, openClassroomBoard } from '../data/classroomRepository';
import { GAMES } from '../domain/gamesData';
import { GUIDED_REFLECTIONS, reflectionLabel } from '../domain/guidedReflection';
import { guidedEntries, withNextActivity, MAX_LESSON_ACTIVITIES, type GuidedEntry } from '../domain/guidedMission';
import { closeoutTime, finishedActivities, readRoomMarks, recordCloseout, roomPlayId } from '../application/closeoutRecords';
import { chooseClass, getRoster, useClassRoster } from '../application/classRosterStore';
import { currentClass } from '../domain/classRoster';
import { ClassFeedbackSlot, ClassMapLink } from './components/ClassFeedbackSlot';
import { totalPlays } from '../domain/classProgress';
import { progressSaveFailed, recordPlay, useClassProgress } from '../application/classProgressStore';
import { ActivityPicker } from './ActivityLibrary';
import type { GameDef } from '../domain/gamesData';
import { QRCodePanel } from './components/admin/QRCodePanel';
import { NumberRelease } from './components/admin/NumberRelease';
import { ConnectionLine, RECONNECTING_LINE } from './components/ConnectionLine';
import { alreadyApplied, NoAnswerError, sendWithin } from '../application/sendWithin';
import { RecoverClassroom } from './components/admin/RecoverClassroom';
import { extendedTimeModifier } from '../domain/roomTime';
import { autoClosedText, lessonTime, preparedRoomText } from '../domain/roomAutoClose';
import { LessonShell } from './LessonShell';
import './GuidedClassroom.css';

/**
 * 수업방에서 마친 활동을 이 선생님 브라우저의 우리 반 기록에 한 판씩 남기고 👍/👎를 묻는다.
 * 학생 폰에는 이 질문과 기록이 없다. 새로고침하거나 다시 열어도 두 번 남기지 않는다(closeoutRecords).
 */
function CloseoutRecords({ activities, scores, finishedAt }: { activities: GuidedEntry[]; scores: { completed_missions: string[] }[]; finishedAt?: string | null }) {
  const roster = useClassRoster(), progress = useClassProgress();
  const done = finishedActivities(activities, scores), key = done.map(entry => entry.mission.id).join();
  const [marks, setMarks] = useState(readRoomMarks);
  const latest = useRef({ done, finishedAt });
  useEffect(() => { latest.current = { done, finishedAt }; });
  const endedAt = () => closeoutTime(latest.current.finishedAt, Date.now());
  // 반이 하나면 바로 남긴다. 여러 반이면 고른 반이 이 수업의 반이 아닐 수 있어서 먼저 묻는다.
  useEffect(() => { if (key) setMarks(recordCloseout(latest.current.done, endedAt(), getRoster().classes.length < 2)); }, [key]);
  const recordTo = (cls: string) => { chooseClass(cls); setMarks(recordCloseout(done, endedAt(), true, true)); };
  if (!done.length) return <section className="card guided-closeout" aria-label="우리 반 기록"><h2>우리 반 기록</h2><p className="muted">끝까지 마친 활동이 없어서 기록하지 않았어요.</p></section>;
  const now = currentClass(roster), nameOf = (cls?: string) => roster.classes.find(item => item.id === cls)?.name;
  // 지운 반에 남겼던 활동은 어느 반에도 없으니 다시 물어본다.
  const rows = done.map(entry => { const play = roomPlayId(entry.mission.id), cls = marks.find(mark => mark.play === play)?.cls; return { entry, play, cls: nameOf(cls) ? cls : undefined }; });
  const unsettled = rows.filter(row => !row.cls);
  const elsewhere = [...new Set(rows.filter(row => row.cls && row.cls !== now.id).map(row => row.cls!))];
  const mine = rows.filter(row => row.cls === now.id);
  // 선생님이 기록을 지웠으면 남겼다고 말하지 않는다. 아주 오래된 판이 줄어든 반에서는 확인할 수 없어 묻지 않는다.
  const gone = totalPlays(progress) > progress.plays.length ? [] : mine.filter(row => !progress.plays.some(item => item.play === row.play));
  const here = mine.filter(row => !gone.includes(row));
  return <section className="card guided-closeout" aria-label="우리 반 기록" data-closeout-records><h2>우리 반 기록</h2>
    {unsettled.length > 0 && <div className="notice" data-closeout-ask><p>어느 반 수업이었나요? 고른 반의 기록에 활동 {unsettled.length}개를 남겨요.</p><div className="guided-closeout-classes">{roster.classes.map(item => <button key={item.id} type="button" onClick={() => recordTo(item.id)}>{item.name}</button>)}</div></div>}
    {gone.length > 0 && <div className="notice" data-closeout-gone><p>이 수업의 활동 {gone.length}개는 지금 ‘{now.name}’ 기록에 없어요.</p><button type="button" onClick={() => gone.forEach(row => recordPlay(row.entry.gameType, endedAt(), row.play))}>다시 남기기</button></div>}
    {/* 저장이 막혔으면 남겼다고 말하지 않는다(알림은 아래 ClassMapLink가 보여 준다). */}
    {here.length > 0 && <p role="status">{progressSaveFailed() ? '' : `‘${now.name}’ 기록에 활동 ${here.length}개를 남겼어요. `}어땠는지 눌러 주시면 다음 추천에 반영해요.</p>}
    {elsewhere.map(cls => <div key={cls} className="notice"><p>이 수업의 활동 {rows.filter(row => row.cls === cls).length}개는 ‘{nameOf(cls)}’ 기록에 남겼어요.</p><button type="button" onClick={() => chooseClass(cls)}>‘{nameOf(cls)}’ 기록 열기</button></div>)}
    {here.map(({ entry, play }) => <div key={play} className="guided-closeout-activity"><h3>{GAMES.find(item => item.type === entry.gameType)?.name || entry.mission.title}</h3><ClassFeedbackSlot gameId={entry.gameType} playId={play} tone="light" showMap={false}/></div>)}
    {here.length > 0 && <ClassMapLink progress={progress}/>}
    {done.length < activities.length && <p className="muted">마친 모둠이 없는 활동 {activities.length - done.length}개는 기록하지 않았어요.</p>}
  </section>;
}

type Lesson = ReturnType<typeof useGameLogic>;
/** 다시 읽은 수업에 보낸 값이 들어 있는지. */
type Applied = (now: { room: Lesson['gameRoom']; scores: Lesson['scores']; template: Lesson['template'] }) => boolean;
/** 기기가 오프라인이라 아예 보내지 않았을 때만 하는 말. 보낸 뒤에 끊긴 것은 NoAnswerError로 다르게 말한다(닿았을 수 있어서). */
const NOT_SENT = '보내지 못했어요. 연결이 돌아오면 다시 눌러 주세요.';

export function GuidedClassroom() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const location=useLocation();
  const setupNotice=typeof location.state?.setupNotice==='string'?location.state.setupNotice:'';
  // 수업방을 막 만들었으면 학생 입장 QR·비밀번호를 바로 크게 띄운다. 새로고침해도 다시 뜨지 않게 표시는 한 번만 읽는다.
  const [justCreated]=useState(()=>location.state?.justCreated===true);
  useEffect(()=>{
    if(location.state?.justCreated!==true)return;
    const rest={...(location.state as Record<string,unknown>)};delete rest.justCreated;
    navigate(location.pathname+location.search,{replace:true,state:Object.keys(rest).length?rest:null});
  },[location.state,location.pathname,location.search,navigate]);
  const { gameRoom: room, scores, template, loading, error, gone, reconnecting, refresh } = useGameLogic(roomId);
  const { mins, secs, timeLeft } = useGameTimer(room);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  // 답을 못 받은 명령. 다시 읽은 수업에 보낸 값이 보이면 닿은 것이므로 '다시 눌러 주세요'를 거둔다(+1분이 두 번 더해지지 않게).
  const [unsure, setUnsure] = useState<{ applied: Applied; done?: () => void } | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [picking, setPicking] = useState(false);
  const [nextGame, setNextGame] = useState<GameDef | null>(null);
  const missions = template && Array.isArray(template.buttons) ? template.buttons : [];
  const helpRequests = scores.filter(group => group.help_requested_at).sort((a, b) => String(a.help_requested_at).localeCompare(String(b.help_requested_at)));

  useEffect(() => {
    if (!unsure?.applied({ room, scores, template })) return;
    setUnsure(null); setMessage(''); unsure.done?.();
  }, [unsure, room, scores, template]);

  /**
   * 수업 명령 하나를 보낸다. 못 보냈으면 꼭 말해 주고, 모아 두었다가 나중에 보내지 않는다(이어진 뒤 두 번 적용되지 않게).
   * 보낸 뒤에 끊긴 명령은 닿았을 수도 있다. 그때는 못 보냈다고 하지 않고, 다시 읽은 수업에 보낸 값이 있는지 applied로 확인한다.
   */
  const command = async (send: (signal: AbortSignal) => PromiseLike<{ error: unknown; status: number; data: unknown }>, refused: string, applied: Applied, done?: () => void) => {
    if (busy) return;
    setBusy(true); setMessage(''); setUnsure(null);
    const slow = window.setTimeout(() => setMessage('보내는 중이에요…'), 1500);
    try {
      if (!navigator.onLine) throw new Error(NOT_SENT);
      const result = await sendWithin(send);
      if (result.error && result.status === 0) throw new NoAnswerError();
      if (result.error || !result.data || (Array.isArray(result.data) && !result.data.length)) throw new Error(refused);
      window.clearTimeout(slow); setMessage(''); done?.();
    } catch (cause) {
      setMessage(classroomError(cause, refused));
      if (cause instanceof NoAnswerError) setUnsure({ applied, done });
    }
    finally { window.clearTimeout(slow); setBusy(false); refresh(); }
  };
  const mutate = async (updates: Record<string, unknown>) => {
    if (room) await command(signal => supabase.from('game_rooms').update(updates).eq('id', room.id).select('id').abortSignal(signal), '수업 상태를 바꾸지 못했습니다. 인증과 연결을 확인하세요.', now => !!now.room && alreadyApplied(updates, now.room));
  };

  // Move the whole class to another activity without a new room or re-joining.
  // The owner's template gains one more guided mission; student screens follow within the refresh interval.
  const changeActivity = async () => {
    if (!room || !template || !nextGame || busy) return;
    const newId = crypto.randomUUID(), next = withNextActivity(room.name, template.name, missions, nextGame, newId);
    if ('error' in next) { setMessage(next.error); return; }
    await command(signal => supabase.from('mission_templates').update({ buttons: next.buttons }).eq('id', template.id).select('id').abortSignal(signal), '활동을 바꾸지 못했습니다. 인증과 연결을 확인하세요.', now => !!now.template?.buttons?.some(mission => mission.id === newId), () => {
      setNextGame(null); setPicking(false); setMessage(`${withParticle(nextGame.name,'으로')} 바꿨어요. 학생 화면은 15초 안에 바뀌어요.${timeLeft<=0?' 남은 시간이 없으니 +5분을 눌러 주세요.':''}`);
    });
  };

  const resolveHelp = (groupId: string) => command(signal => supabase.rpc('set_classroom_help', { row_id: groupId, requesting: false }).abortSignal(signal), '도움 요청을 처리하지 못했습니다. 다시 시도해 주세요.', now => now.scores.some(group => group.id === groupId && !group.help_requested_at));

  const status = room?.status === 'waiting' ? '학생 참여 안내' : room?.status === 'paused' ? '잠시 멈춤' : room?.status === 'finished' ? '수업 종료' : '수업 진행 중';
  // One room can run several activities in a row; the last guided mission is the one students see now.
  const activities = guidedEntries(room?.name, template?.name, missions);
  const current = activities.at(-1);
  const game = GAMES.find(item => item.type === current?.gameType) || GAMES.find(item => item.name === room?.name);
  const guidedMissionIds = new Set(activities.map(entry => entry.mission.id));
  const currentDone = scores.filter(group => current && (group.completed_missions || []).includes(current.mission.id)).length;
  const isGuidedLesson = guidedMissionIds.size > 0;
  const completed = scores.flatMap(group => (group.completed_missions || []).filter(id => guidedMissionIds.has(id)).map(id => ({ group, missionId: id })));
  const completedGroupCount = new Set(completed.map(item => item.group.id)).size;
  const reflections = scores.flatMap(group => Object.entries(group.stats?.guided_reflections || {}).filter(([id, choice]) => guidedMissionIds.has(id) && reflectionLabel(choice)).map(([id, choice]) => ({ group, missionId: id, choice: String(choice) })));
  const accessMissing = !loading && (!room || gone) && error === '수업 방이 종료되었거나 삭제되었습니다.';
  const startLesson = () => mutate({ status: 'playing', started_at: new Date(Date.now() + timeOffset).toISOString() });
  const closed = room && autoClosedText(room, scores), prepared = room && preparedRoomText(room);
  const joinPanel = room && room.status !== 'finished' ? <details className="guided-join-details" open={room.status === 'waiting'}><summary>학생 참여 QR 보여 주기</summary><QRCodePanel currentRoom={room} roomGroups={scores} autoPresent={justCreated && room.status === 'waiting'} onStart={room.status === 'waiting' ? () => void startLesson() : undefined} startDisabled={busy} notice={message || (reconnecting ? RECONNECTING_LINE : '')}/></details> : null;

  // 받아 둔 수업이 있으면 끊겨도 화면을 그대로 둔다. 첫 불러오기 실패이거나 방이 없어졌을 때만 바꾼다.
  return <LessonShell audience="teacher" className="guided-classroom" back="/teacher/setup">
    {loading ? <p role="status">수업을 불러오는 중…</p> : gone || !room ? <>
      <div role="alert" className="error"><p>{accessMissing ? '현재 접속 정보로 이 수업방을 열 수 없습니다. 방이 만료·삭제되었거나, 이 탭에 수업방 소유 권한이 없을 수 있습니다.' : error || '수업을 찾지 못했습니다.'}</p><button onClick={refresh}>다시 확인</button></div>
      {accessMissing && <section className="card guided-reconnect" aria-label="수업방 재접속 안내"><h1>수업방 다시 연결하기</h1><p>수업을 만든 탭이 열려 있다면 그 탭에서 새로고침해 주세요. 새 탭이나 다른 기기에서는 교사 인증만으로 이전 수업방을 가져올 수 없습니다.</p><p>원래 탭을 닫았다면 미리 보관한 수업 PIN과 교사 복구키로 복구할 수 있습니다. 복구키가 없다면 원래 탭을 먼저 확인해 주세요.</p><Link to="/teacher/setup?resume=1">이 탭에서 만든 수업 목록 보기</Link><RecoverClassroom onRecovered={id=>navigate('/teacher/room/'+id,{replace:true})}/></section>}
    </> : <>
      {setupNotice&&<p role="alert" className="notice">{setupNotice}</p>}<div className="guided-intro"><p className="eyebrow">{status}</p><h1>{room.name}</h1><p>모둠의 참여와 활동 시간을 한눈에 살펴보세요.</p></div>
      {closed && <div className="notice" data-auto-closed><p>{closed.text}</p>{closed.renew && <Link className="guided-text-link" to="/teacher/setup">새 수업방 만들기&nbsp;→</Link>}</div>}
      {room.status === 'waiting' && joinPanel}
      <div className="grid guided-overview">
        <section className="card guided-action-card">
          <h2>수업 조작</h2>
          <p>{room.status === 'waiting' ? '학생에게 위의 우리 모둠 QR을 보여 주세요. 모두 들어오면 수업 시작을 눌러요.' : room.status === 'finished' ? '오늘의 활동을 함께 돌아보세요.' : '모둠별 활동 진행과 점수를 실시간으로 살펴보세요.'}</p>
          {prepared && <p className="muted" data-prepared-room>{prepared}</p>}
          <p className="muted">등록된 모둠 {scores.length}개 · {activities.length>1?`지금 활동 완료 ${currentDone}개`:`완료 모둠 ${completedGroupCount}개`}</p>
          <div className="guided-quick-actions">
            {['waiting', 'playing', 'paused'].includes(room.status) && <button className="primary" disabled={busy} onClick={() => void (room.status === 'playing' ? mutate({ status: 'paused', started_at: null, global_time_modifier: timeLeft - 300 }) : startLesson())}>{room.status === 'waiting' ? '수업 시작' : room.status === 'playing' ? '일시정지' : '수업 이어가기'}</button>}
            {room.status !== 'finished' && <button disabled={busy} onClick={() => void mutate({ global_time_modifier: extendedTimeModifier(room, 60, Date.now() + timeOffset) })}>+1분</button>}
            {room.status !== 'finished' && timeLeft <= 0 && <button disabled={busy} onClick={() => void mutate({ global_time_modifier: extendedTimeModifier(room, 300, Date.now() + timeOffset) })}>+5분</button>}
          </div>
        </section>
        <section className="card guided-time-card"><h2>남은 활동 시간</h2><p className="big-number" aria-live="off">{mins}:{secs}</p>{room.status !== 'finished' && timeLeft <= 0 && <p role="status"><strong>시간이 끝났어요.</strong> +1분이나 +5분을 누르면 지금부터 더해요.</p>}<p>{activities.length>1?`${activities.length}번째 활동 · `:'현재 활동: '}{game?.name || current?.mission.title || '선택한 활동 참여'}</p><Link className="guided-text-link" to={game ? `/play/${game.type}` : '/hub'}>활동 규칙 확인&nbsp;→</Link></section>
      </div>

      {room.status !== 'finished' && <NumberRelease roomId={room.id} groups={scores}/>}

      {isGuidedLesson && room.status !== 'finished' && <section id="guided-next-activity" className="card guided-next-activity" aria-label="다음 활동">
        <h2>다음 활동으로 바꾸기</h2>
        {activities.length > 1 && <ol className="guided-activity-trail">{activities.map(entry => <li key={entry.mission.id} aria-current={entry === current ? 'step' : undefined}>{GAMES.find(item => item.type === entry.gameType)?.name || entry.mission.title}{entry === current ? ' · 지금' : ''}</li>)}</ol>}
        {activities.length >= MAX_LESSON_ACTIVITIES ? <p className="muted">한 수업방에서는 활동을 {MAX_LESSON_ACTIVITIES}개까지 이어갈 수 있어요.</p>
        : nextGame ? <div className="notice"><p><strong>{nextGame.name}</strong>{withParticle(nextGame.name,'으로').slice(nextGame.name.length)} 바꿉니다. 수업방과 모둠, 점수는 그대로이고 학생은 다시 입장하지 않아요. 학생 화면은 15초 안에 바뀌고, 하던 게임은 끝까지 할 수 있어요.</p>{isFlagship(nextGame.type) && <p>대표 원정은 수업방을 새로 만들 때만 준비돼요. 다른 활동을 골라 주세요.</p>}<div className="row"><button onClick={() => setNextGame(null)}>다시 고르기</button><button className="primary" disabled={busy || isFlagship(nextGame.type)} onClick={() => void changeActivity()}>이 활동으로 바꾸기</button></div></div>
        : picking ? <><div className="row"><button onClick={() => setPicking(false)}>닫기</button></div><ActivityPicker exclude={game => isFlagship(game.type) || isSignatureId(game.type)} onSelect={selected => { setNextGame(selected); window.requestAnimationFrame(() => document.getElementById('guided-next-activity')?.scrollIntoView({ block: 'start' })); }}/></>
        : <><p>수업방을 새로 만들지 않고, 학생이 다시 입장하지 않아도 다음 활동으로 넘어갈 수 있어요.</p><button disabled={busy} onClick={() => setPicking(true)}>다음 활동 고르기</button></>}
      </section>}

      {game&&isFlagship(game.type)&&<FlagshipControl roomId={room.id} game={game.type} lessonMinutes={room.setup_minutes??undefined}/>}
      {isGuidedLesson && room.status !== 'finished' && <section className="card guided-help" aria-label="도움 요청"><div className="guided-review-heading"><div><h2>도움 요청 <span className="guided-count">{helpRequests.length}</span></h2><p>먼저 요청한 모둠부터 살펴보세요.</p></div></div>{helpRequests.length ? <div className="guided-review-list">{helpRequests.map(group => <div className="guided-review-row" key={group.id}><strong>{group.group_name}</strong><button disabled={busy} onClick={() => void resolveHelp(group.id)}>도움 완료</button></div>)}</div> : <p className="muted">도움이 필요한 모둠이 없어요.</p>}</section>}

      {isGuidedLesson && room.status === 'finished' && <section className="card guided-closeout" aria-label="수업 마무리"><h2>오늘 수업 한눈에</h2><div className="guided-closeout-numbers"><p><strong>{scores.length}</strong><span>등록 모둠</span></p><p><strong>{new Set(completed.map(item => item.group.id)).size}</strong><span>활동 완료 모둠</span></p><p><strong>{completed.length}</strong><span>완료 미션</span></p><p><strong>{reflections.length}</strong><span>회고 응답</span></p></div><div className="guided-reflection-counts">{GUIDED_REFLECTIONS.map(choice => <p key={choice.value}>{choice.label} <strong>{reflections.filter(item => item.choice === choice.value).length}</strong></p>)}</div></section>}
      {isGuidedLesson && room.status === 'finished' && <CloseoutRecords key={room.id} activities={activities} scores={scores} finishedAt={lessonTime(room, scores)}/>}

      {isGuidedLesson && <details className="guided-reflections"><summary>모둠별 오늘의 회고 ({reflections.length})</summary>{reflections.length ? <div className="guided-reflection-list">{scores.map(group => { const answers = reflections.filter(item => item.group.id === group.id); return <p key={group.id}><strong>{group.group_name}</strong><span>{answers.length ? answers.map(item => `${missions.find(button => button.id === item.missionId)?.title || '활동'}: ${reflectionLabel(item.choice)}`).join(' · ') : '아직 응답 없음'}</span></p>; })}</div> : <p className="muted">아직 도착한 회고가 없어요.</p>}</details>}

      {room.status !== 'waiting' && joinPanel}
      <ClassroomScoreReview roomId={room.id} finished={room.status==='finished'}/><p><Link to="/teacher/manage">수업 정리·즉시 삭제</Link></p>
      <details><summary>모둠 점수와 추가 도구</summary><div className="guided-score-list">{scores.map(group => <p key={group.id}><strong>{group.group_name}</strong><span>{group.score}점</span></p>)}</div><div className="row">{room.status !== 'finished' && <button disabled={busy} onClick={() => void mutate({ announcement: room.announcement === 'WHISTLE' ? null : 'WHISTLE' })}>{room.announcement === 'WHISTLE' ? '집중 안내 해제' : '잠깐 집중 안내'}</button>}{room.status === 'finished' ? <Link to={`/board/${room.id}`}>수업 결과 보기</Link> : <button onClick={() => void openClassroomBoard(room.id)}>TV 점수판 열기</button>}{room.status === 'finished' && <Link to={`/admin?room=${room.id}`}>수업 리포트 (상세 화면)</Link>}</div>{room.status !== 'finished' && (!confirmEnd ? <button className="ui-btn ui-btn--danger" onClick={() => setConfirmEnd(true)}>수업 종료하기</button> : <div className="notice">{isGuidedLesson && currentDone < scores.length && <p><strong>아직 이 활동을 마치지 않은 모둠이 {scores.length - currentDone}개 있어요.</strong></p>}<p>종료하면 학생의 점수 제출을 마감합니다.</p><div className="row"><button onClick={() => setConfirmEnd(false)}>계속 진행</button><button className="ui-btn ui-btn--danger" disabled={busy} onClick={() => void mutate({ status: 'finished', started_at: null, global_time_modifier: timeLeft - 300 })}>수업 종료 확정</button></div></div>)}</details>
    </>}
    {/* 어디까지 내려가 있든 명령의 결과와 연결 상태가 보이게 화면 아래에 붙인다. */}
    <div className="guided-live">
      <div role="status">{message && <p className="guided-message"><span>{message}</span><button type="button" aria-label="안내 닫기" onClick={() => setMessage('')}>닫기</button></p>}</div>
      <ConnectionLine show={reconnecting}/>
    </div>
  </LessonShell>;
}
