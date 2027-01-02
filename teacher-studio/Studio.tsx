import {LOGIN_CONDITIONS_KEY,parseLoginConditions} from './loginConditions';
import {studioInputSchema} from './domain';
import {koreanError} from '../src/domain/koreanError';
import '../src/presentation/components/TeacherAuthGuard.css';
import { TeacherAccountForm } from '../src/presentation/components/TeacherAccountForm';
import { useEffect, useRef, useState } from 'react';

import { SCREEN } from '../src/domain/glossary';
import { AVAILABLE_GAMES as GAMES } from '../src/domain/gamesData';
import { GOALS, type AiResponse, type TeacherOutput, type TeacherTask } from '../src/domain/teacherAi';
import { STUDIO_TASKS } from './domain';
import '../src/presentation/TeacherAi.css';
import './studio.css';
import { AdvancedControls, LocalChallenge } from './AdvancedControls';
import { Home, CircleHelp } from 'lucide-react';
import { HeaderToolbar } from '../src/presentation/components/HeaderToolbar';

import { requestStudio as request, studioSessionExpired, StudioRequestError } from './studioRequest';
import { APP_ORIGIN, receiveStudioHandoff } from './studioHandoff';
import { draftText, type StudioForm } from './studioForm';
import { StudioResult } from './StudioResult';
import { STUDIO_BUILT_ON } from './studioBuild';
import { recallStudio, rememberStudio } from './studioMemory';

// 학생 앱에서 넘겨준 Google 로그인(#from-app + postMessage)은 한 번만 쓴다. 개발 모드에서 화면이 두 번 그려져도 다시 보내지 않는다.
let handoffOnce: Promise<boolean> | undefined;
function loginFromHandoff(): Promise<boolean> {
  return handoffOnce ??= (async () => {
    const accessToken = await receiveStudioHandoff();
    if (!accessToken) return false;
    try { await request('google-login', { accessToken, adultTeacher: true }); return false; } catch { return true; }
  })();
}

const initial: StudioForm = { activityMinutes: 10, weather: '제약 없음', observations: [], aggregate: null, task: 'recommend', activityId: null, grade: '3~4학년군', goal: '협동과 소통', place: '체육관', device: '태블릿 PC', deviceCount: '모둠별 1대', minutes: 40, groupSize: 6, classSize: 24, consent: true, adultTeacher: true };
export function Studio() {

  const [status, setStatus] = useState({ authenticated: false, configured: false, aiReady: false, model: '', localSetup: false });
  const [statusLoaded,setStatusLoaded] = useState(false);
  const [reauthRequired, setReauthRequired] = useState(false);
  const [key, setKey] = useState(''); const [publicData, setPublicData] = useState(false); const [freeProject, setFreeProject] = useState(false);
  const [keyError, setKeyError] = useState(''); const [keyMessage, setKeyMessage] = useState(''); const [savingKey, setSavingKey] = useState(false);
  // 화면이 멈췄다가 다시 열리면(StudioErrorBoundary) 조건과 초안을 메모리에서 되찾는다. 검토·채택은 다시 누르게 한다.
  const [kept]=useState(recallStudio);
  const [restored]=useState(()=>{if(kept)return {form:kept.form,step:kept.step,chosen:kept.chosen};try{return parseLoginConditions(sessionStorage.getItem(LOGIN_CONDITIONS_KEY));}catch{return null;}});
  const [consent, setConsent] = useState(false); const [form, setForm] = useState<StudioForm>(restored?.form??initial);
  const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [message, setMessage] = useState('');
  const [response, setResponse] = useState<AiResponse | null>(kept?.response??null); const [draft, setDraft] = useState<TeacherOutput | null>(kept?.draft??null);
  const [reviewed, setReviewed] = useState(false); const [adopted, setAdopted] = useState(false);
  const [taskChosen,setTaskChosen] = useState(restored?.chosen??false);
  const [workStep,setWorkStep] = useState(restored?.step??0);
  useEffect(()=>{try{sessionStorage.removeItem(LOGIN_CONDITIONS_KEY);}catch{/* Storage may be denied. */}},[]);
  useEffect(()=>{const save=()=>{try{const valid=studioInputSchema.safeParse({...form,observations:form.task==='observation'?form.observations:[],aggregate:form.task==='group'?form.aggregate:null});if(valid.success)sessionStorage.setItem(LOGIN_CONDITIONS_KEY,JSON.stringify({expires:Date.now()+600000,form:valid.data,step:workStep,chosen:taskChosen}));}catch{/* No draft or student record is persisted. */}};window.addEventListener('physical-teacher-oauth-start',save);return()=>window.removeEventListener('physical-teacher-oauth-start',save);},[form,workStep,taskChosen]);
  useEffect(()=>{rememberStudio({form,step:workStep,chosen:taskChosen,response,draft});},[form,workStep,taskChosen,response,draft]);
  const validConditions = Number.isInteger(form.minutes)&&form.minutes>=15&&form.minutes<=90&&Number.isInteger(form.groupSize)&&form.groupSize>=2&&form.groupSize<=12&&Number.isInteger(form.classSize)&&form.classSize>=form.groupSize&&form.classSize<=60;
  const version = useRef(0);
  const generationController=useRef<AbortController|null>(null);
  const [cooldown,setCooldown]=useState(0);
  const [usage,setUsage]=useState<{used:number;dailyLimit:number;busySeconds:number;resetAt:string}|null>(null); const [usageError,setUsageError]=useState('');
  useEffect(()=>{if(cooldown<=0)return;const timer=window.setTimeout(()=>setCooldown(v=>Math.max(0,v-1)),1000);return()=>window.clearTimeout(timer);},[cooldown]);
  useEffect(()=>()=>generationController.current?.abort(),[]);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const resultHeadingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!error) return;
    errorRef.current?.focus({ preventScroll: true });
    errorRef.current?.scrollIntoView({ block: 'nearest' });
  }, [error]);
  useEffect(() => {
    if (!response || !window.matchMedia('(max-width: 850px)').matches) return;
    resultHeadingRef.current?.focus({ preventScroll: true });
    resultHeadingRef.current?.scrollIntoView({ block: 'start' });
  }, [response]);
  const refresh = async () => setStatus(await request('status'));
  const handleSessionExpiry = (cause: unknown) => {
    if (!studioSessionExpired(cause)) return false;
    version.current++;
    setStatus(previous => ({ ...previous, authenticated: false }));
    setReauthRequired(true); setKey('');
    setReviewed(false); setAdopted(false);
    setError('교사 인증이 만료되었습니다. 다시 인증한 뒤 생성을 눌러 주세요.');
    return true;
  };
  useEffect(() => { void loginFromHandoff().then(failed => { if (failed) setError('학생 앱의 로그인을 이어받지 못했어요. 아래에서 Google로 로그인해 주세요.'); }).then(() => request('status')).then(setStatus).catch(() => setError('교사 API 서버에 연결하지 못했습니다. 잠시 후 다시 열어 주세요.')).finally(()=>setStatusLoaded(true)); }, []);
  const change = (patch: Partial<StudioForm>) => { version.current++; setForm(previous => ({ ...previous, ...patch })); setDraft(null); setResponse(null); setReviewed(false); setAdopted(false); setError(''); };
  const edit = (patch: Partial<TeacherOutput>) => { if (draft) setDraft({ ...draft, ...patch }); setReviewed(false); setAdopted(false); };
  const download = () => {
    if (!draft || !adopted) return;
    const text = draftText(draft, response, '교사가 검토·수정하여 채택한 수업 준비 초안');
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = '교사-수업준비-검토본.txt'; a.click(); URL.revokeObjectURL(url);
  };
  return <main className="teacher-ai studio-tools-scope">
    <header><div className="studio-brand"><strong>{SCREEN.teacherAi}</strong><span>교사 전용</span></div><div className="studio-header-actions"><HeaderToolbar><a className="icon-toolbar-action" title="처음으로" href={APP_ORIGIN + '/'}><Home aria-hidden="true"/><span>처음으로</span></a><a className="icon-toolbar-action" title={SCREEN.manual} href={APP_ORIGIN + '/manual'}><CircleHelp aria-hidden="true"/><span>{SCREEN.manual}</span></a></HeaderToolbar><div className="studio-header-links">{status.authenticated && <button onClick={() => { version.current++; setDraft(null); setResponse(null); setKey(''); void request('logout', {}).then(refresh).catch(cause => { if (!handleSessionExpiry(cause)) setMessage(koreanError(cause, '로그아웃하지 못했습니다. 다시 시도해 주세요.')); }); }}>로그아웃</button>}</div></div></header>
    <section className="ai-intro"><p className="ai-eyebrow">GEMINI · PUBLIC MATERIALS ONLY</p><h1>오늘 수업,<br/>무엇을 도와드릴까요?</h1><p>학생 앱과 분리된 교사용 준비 도구입니다. 학생에게 이 화면과 선생님 계정을 알려 주지 마세요.</p>{(!statusLoaded || !status.aiReady) && <div role="status" className="ai-status">{!statusLoaded ? '교사 도구 연결 확인 중…' : 'Gemini 키 설정 필요 · 가짜 결과를 표시하지 않습니다'}</div>}</section>
    <details className="ai-privacy"><summary>무료 API 전송 정보·학습 이용·보관 안내</summary><p>전송: 공개 활동 설명·원문 안전 자료와 선택한 학년군·목표·장소·기기·수업 시간·일반 인원 조건. 학생 실명·별명·번호·사진·연락처·개인 이력·관찰 메모 원문은 전송하지 않습니다. 7번은 교사가 선택한 일반 관찰 태그만, 8번은 충분히 큰 집단의 거친 범주 집계만 전송합니다. 6번 기록은 이 화면 메모리에서만 처리합니다.</p><p>무료 Gemini 입력과 출력은 Google 제품·모델 개선 및 사람 검토에 사용될 수 있습니다. 무료 서비스 전체의 고정 보관 일수는 이용 조건에서 명시적으로 보장하지 않으므로 무보관으로 안내하지 않습니다. 민감·기밀 자료를 넣지 마세요. <a href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noreferrer">Google 이용 조건</a></p><p>공통 호출 제한에는 별도 서버 전용 저장소를 사용합니다. 원본 IP·학생 정보·수업 조건·AI 초안은 저장하지 않고, 로그인 시도 식별용 HMAC 값과 횟수·만료 시각만 처리합니다. 만료된 카운터는 다음 요청 때 정리합니다. 전체 동시 생성 1개·분당 3회·한국 날짜 기준 하루 100회까지 허용하며, 실패한 생성 요청도 횟수에 포함됩니다. 한 요청의 내부 재시도는 최대 3회입니다.</p><p>이 도구는 검색·파일 업로드·대화 이력·명시적 캐시를 사용하지 않습니다. 앱 서버와 브라우저 저장소에 입력·출력을 보관하지 않고 새로고침 시 초안을 지웁니다. 교사가 내려받은 파일은 직접 관리합니다. 키는 로컬에서는 Git 제외 파일, 온라인에서는 서버 전용 환경변수에만 저장합니다.</p><p>음악 켜기·끄기와 볼륨 설정만 이 기기 브라우저에 저장합니다. 링크 공유는 학생용 앱의 시작 주소만 전달하며, 선생님 계정이나 수업 초안은 포함하지 않습니다. 앱 설치 후에도 교사 인증이 필요하며, 이 도구는 초안을 오프라인 저장하지 않습니다.</p><p>무료·유료 여부는 Google 프로젝트 결제 연결 상태에 따라 정해집니다. 이 도구가 요금제를 확인하거나 자동 변경하지 않습니다. 유료 전환 전 데이터 처리 조건과 학교 절차를 다시 확인하세요.</p></details>
    {!status.authenticated ? <section className="ai-form"><h2>교사 인증</h2><p>Google 계정으로 로그인해 주세요. 학생 앱에서 Google로 로그인한 뒤 ‘수업 준비실 열기’로 들어오면 다시 로그인하지 않아도 돼요.</p>{reauthRequired && <p role="status">입력한 수업 조건은 이 화면에서 유지됩니다. 다시 인증하면 같은 단계에서 이어갈 수 있습니다.</p>}{statusLoaded&&!status.configured && <p role="alert">{status.localSetup?'터미널에서 npm run teacher:setup으로 접근 코드를 설정하세요.':'수업 준비실의 로그인 설정이 빠져 있어요. 앱을 만든 선생님께 알려 주세요.'}</p>}<TeacherAccountForm endpoint="studio"/></section> : <>
      {status.localSetup && <details className="ai-privacy" open={!status.aiReady || !!keyError || !!keyMessage}><summary>Gemini API 키 저장·교체</summary>
        <p><a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Google AI Studio에서 키 만들기</a> → 실제 키 전체를 복사해 아래에 붙여 넣으세요. 키는 채팅에 보내지 마세요.</p>
        <form noValidate onSubmit={async e => {
          e.preventDefault(); setKeyError(''); setKeyMessage('');
          const cleanKey = key.trim();
          if (cleanKey.length < 20 || cleanKey.length > 4096 || /\s/.test(cleanKey)) { setKeyError('AI Studio에서 실제 API 키 전체를 복사해 붙여 넣어 주세요. 공백이나 줄바꿈이 들어가면 안 됩니다.'); return; }
          if (!publicData || !freeProject) { setKeyError('아래 두 확인 항목을 모두 체크해 주세요.'); return; }
          setSavingKey(true); setBusy(true); setError(''); setMessage(''); setKeyMessage('서버에 저장 중…');
          try { await request('configure', { apiKey: cleanKey, publicDataReviewed: publicData, freeProjectConfirmed: freeProject }); setKey(''); await refresh(); setKeyMessage('키를 서버에 저장했습니다. 아래에서 실제 생성을 시험하세요.'); }
          catch (cause) { setKeyMessage(''); if (!handleSessionExpiry(cause)) setKeyError(koreanError(cause, '저장하지 못했습니다. 서버 연결을 확인하세요.')); }
          finally { setSavingKey(false); setBusy(false); }
        }}>
          <label>Gemini API 키<input type="password" autoComplete="off" value={key} maxLength={4096} aria-describedby="gemini-key-help" aria-invalid={!!keyError} onChange={e => { setKey(e.target.value); setKeyError(''); setKeyMessage(''); }}/></label>
          <p id="gemini-key-help">새 인증 키도 사용할 수 있습니다. 키 전체를 붙여 넣으세요.</p>
          <label className="ai-check"><input type="checkbox" checked={publicData} onChange={e => setPublicData(e.target.checked)}/>공개 자료만 사용하며 무료 입력·출력의 제품 개선 및 사람 검토 조건을 확인했습니다.</label>
          <label className="ai-check"><input type="checkbox" checked={freeProject} onChange={e => setFreeProject(e.target.checked)}/>AI Studio에서 이 키의 프로젝트가 무료 등급인지 확인했습니다.</label>
          <button disabled={busy}>{savingKey ? '키 저장 중…' : 'Gemini 키 저장'}</button>
          {keyError && <p role="alert" className="ai-error">{keyError}</p>}
          {keyMessage && <p role="status">{keyMessage}</p>}
        </form>
      </details>}
      <details className="ai-privacy"><summary>전체 교사 도구 사용량·대기 안내</summary><p>동시 1개 · 분당 3요청 · 하루 100요청. 자동 재시도는 하지 않으며 아래 생성 버튼으로 다시 요청하세요.</p><button onClick={()=>{setUsageError('');void request('usage').then(setUsage).catch(cause=>{if(!handleSessionExpiry(cause))setUsageError(koreanError(cause,'사용량을 불러오지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.'));});}}>사용량 확인</button>{usageError&&<p role="alert" className="ai-error">{usageError}</p>}{usage&&<p role="status">오늘 {usage.used}/{usage.dailyLimit}요청 · {usage.busySeconds?`다른 요청 처리 중(최대 ${usage.busySeconds}초)`:'지금 처리 중인 요청 없음'} · 초기화 {new Date(usage.resetAt).toLocaleString('ko-KR')}</p>}<p>이 수치는 모델 호출 횟수나 금액 한도가 아닙니다. 실패와 내부 재시도가 있을 수 있습니다.</p></details>
      {!taskChosen ? <section className="studio-chooser"><h2>먼저 할 일을 하나 골라 주세요</h2><p>활동이 정해지지 않았다면 ‘활동 추천받기’부터 시작하세요.</p><div className="studio-choices">{([['recommend','활동 추천받기','수업 조건에 맞는 활동 3개를 찾아요.'],['plan','지도안 만들기','선택한 활동으로 수업 순서를 준비해요.'],['difficulty','활동 조절하기','기초·보통·도전 수준을 검토해요.'],['participation','신체 놀이 만들기','역할 교대와 대기 활동까지 한 번에 준비해요.']] as const).map(([task,title,desc])=><button key={task} disabled={busy} onClick={()=>{change({task,activityId:task==='recommend'?null:form.activityId??'space-occupier'});setTaskChosen(true);setWorkStep(0);}}><strong>{title}</strong><span>{desc}</span></button>)}</div><details className="ai-privacy"><summary>다른 도움 보기 · 안전·미션·수업 돌아보기</summary><nav className="ai-tabs" aria-label="다른 교사 준비 기능">{Object.entries(STUDIO_TASKS).filter(([task])=>!['recommend','plan','difficulty','participation'].includes(task)).map(([task,label])=><button key={task} disabled={busy} onClick={()=>{change({task:task as TeacherTask,observations:[],aggregate:null,activityId:task==='alternative'?null:form.activityId??'space-occupier'});setTaskChosen(true);setWorkStep(0);}}>{label}</button>)}</nav></details></section> : <><button className="studio-back" disabled={busy} onClick={()=>{setTaskChosen(false);setDraft(null);setResponse(null);}}>← 할 일 다시 선택</button><ol className="studio-steps" aria-label="AI 수업 조건 입력 단계">{['학년·활동','장소·기기','시간·생성'].map((step,i)=><li key={step} aria-current={workStep===i?'step':undefined}>{i+1}. {step}</li>)}</ol>
      <div className="ai-workspace"><section className="ai-form"><h2>{STUDIO_TASKS[form.task]}</h2><p className="studio-question">{['어느 학년의 어떤 수업인가요?','어디서 어떤 기기로 활동하나요?','시간과 인원을 확인해 주세요.'][workStep]}</p><div className="ai-fields">
        {(['grade', 'goal', 'place', 'device', 'deviceCount'] as const).map((field, index) => ((workStep===0&&index<2)||(workStep===1&&index>=2)) && <label key={field}>{['학년군', '수업 목표', '장소', '기기', '기기 배치'][index]}<select disabled={busy} value={form[field]} onChange={e => change({ [field]: e.target.value })}>{[['1~2학년', '3~4학년군', '5~6학년군'], GOALS, ['교실', '체육관', '운동장', '다목적실', '좁은 실내 공간'], ['스마트폰', '태블릿 PC', '데스크톱 PC'], ['교사용 1대', '모둠별 1대', '학생 1인 1기기']][index].map(value => <option key={value} value={value}>{value === '1~2학년' ? '1~2학년군' : value}</option>)}</select></label>)}
        {workStep===2 && (['minutes', 'groupSize', 'classSize'] as const).map((field, index) => <label key={field}>{['수업 시간 (분)', '모둠 인원', '수업 전체 인원'][index]}<input disabled={busy} type="number" inputMode="numeric" min={[15, 2, 1][index]} max={[90, 12, 60][index]} value={form[field]} onChange={e => change({ [field]: Number(e.target.value) })}/></label>)}
      </div>{workStep===0 && !['recommend','alternative'].includes(form.task) && <label>선택 활동<select disabled={busy} value={form.activityId ?? ''} onChange={e => change({ activityId: e.target.value })}>{GAMES.map(g => <option key={g.type} value={g.type}>{g.name}</option>)}</select></label>}
      <div className="ai-actions studio-step-actions">{workStep>0&&<button disabled={busy} onClick={()=>setWorkStep(workStep-1)}>이전 조건</button>}{workStep<2&&<button className="ai-primary" onClick={()=>setWorkStep(workStep+1)}>다음 조건 확인</button>}</div>{workStep===2&&<><p className="ai-notice">{form.grade} · {form.goal}<br/>{form.place} · {form.device} · {form.deviceCount}</p><AdvancedControls form={form} change={change}/>{form.task === 'next' ? <LocalChallenge key={form.activityId} activityId={form.activityId ?? ''}/> : <><label className="ai-check"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)}/>전송 조건에 학생 개인정보가 없고 학교의 서비스 이용 절차를 확인했습니다.</label><button className="ai-primary" disabled={busy || cooldown>0 || !consent || !status.aiReady || !validConditions} onClick={async () => { const current = ++version.current; const controller=new AbortController();generationController.current=controller; setBusy(true); setError(''); /* 앞 초안은 새 답이 올 때까지 남긴다. 실패하거나 멈춰도 고친 글이 사라지지 않는다. */ try { const data = await request('generate', { ...form, observations: form.task === 'observation' ? form.observations : [], aggregate: form.task === 'group' ? form.aggregate : null },fetch,controller.signal) as AiResponse; if (current === version.current) { setResponse(data); setDraft(data.result); setReviewed(false); setAdopted(false); } } catch (cause) { if (current === version.current && !handleSessionExpiry(cause)) { if(cause instanceof StudioRequestError&&cause.status===429)setCooldown(cause.retrySeconds||60); setError(koreanError(cause, '만들지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.')); } } finally { if(current===version.current){setBusy(false);generationController.current=null;} } }}>{busy ? 'Gemini 생성·근거 검증 중…' : cooldown>0?`${cooldown}초 후 다시 생성 가능`:'Gemini AI 초안 생성'}</button>{busy&&<button onClick={()=>{version.current++;generationController.current?.abort();generationController.current=null;setBusy(false);setMessage('화면의 대기를 중단했습니다. 이미 접수된 서버 요청은 계속 처리될 수 있으며 사용량에 포함됩니다.');}}>생성 응답 기다리기 중단</button>}{!consent&&<p className="studio-help">위의 개인정보 전송 확인에 체크하면 생성할 수 있습니다.</p>}{!validConditions&&<p role="alert" className="ai-error">수업 시간은 15~90분, 모둠은 2~12명이며 전체 인원은 모둠 인원 이상(최대 60명)으로 입력해 주세요.</p>}{error && <p ref={errorRef} tabIndex={-1} role="alert" className="ai-error">{error}</p>}</>}</>}</section>
      <StudioResult form={form} draft={draft} response={response} reviewed={reviewed} adopted={adopted} busy={busy} headingRef={resultHeadingRef} onEdit={edit} onReviewed={checked=>{setReviewed(checked);setAdopted(false);}} onAdopt={()=>setAdopted(true)} onDownload={download} onDiscard={()=>{setDraft(null);setResponse(null);setReviewed(false);setAdopted(false);}} onNext={(task,activityId)=>{change({task,activityId});setWorkStep(0);}} onMessage={setMessage}/></div></>}
    </>}{!status.authenticated && error && <p ref={errorRef} tabIndex={-1} role="alert" className="ai-error">{error}</p>}{message && <p role="status">{message}</p>}<footer>교사의 전문적 수업 준비용 · 학생 DB와 자동 연결하지 않습니다.{STUDIO_BUILT_ON && <><br/>수업 준비실 버전: {STUDIO_BUILT_ON}</>}</footer>
  </main>;
}
