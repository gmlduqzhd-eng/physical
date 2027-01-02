import {FlowShell} from './presentation/FlowShell';
import {PlayErrorBoundary} from './components/PlayErrorBoundary';
import {ClassroomErrorBoundary} from './components/ClassroomErrorBoundary';
import {lazyWithRetry} from './application/lazyWithRetry';
import { cleanClassroomStorage } from './application/storageRetention';
import { prepareActivities, wantsActivities } from './application/offlineReady';
import { screenChanged, watchDoublePress } from './application/doublePress';
import { todayFrom } from './presentation/todayFrom';
import { SCREEN, screenNameFor } from './domain/glossary';
import { Suspense, useEffect, useLayoutEffect } from 'react';
import { BrowserRouter, Link, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { syncServerTime } from './application/timeSync';
import { ThemeProvider } from './application/ThemeContext';
import { KakaoInAppNotice } from './presentation/components/KakaoInAppNotice';
import { RouteTitle } from './presentation/components/RouteTitle';
import { FocusKeeper } from './presentation/components/FocusKeeper';
import { KeepAwake } from './application/KeepAwake';
import { StepKeys } from './presentation/components/StepKeys';
import { BackgroundMusicProvider } from './application/BackgroundMusicContext';

// 교사 인증·구글 로그인 화면은 필요할 때만 받는다(Supabase·zod가 첫 화면 묶음에 들어가지 않게).
const TeacherAuthGuard = lazyWithRetry(() => import('./presentation/components/TeacherAuthGuard'), m => m.TeacherAuthGuard);
const GoogleTeacherCallback = lazyWithRetry(() => import('./presentation/components/GoogleTeacherCallback'), m => m.GoogleTeacherCallback);
// 수업 화면(입장·점수판·모둠 폰·리모컨·관리)은 한 번 못 받아도 '다시 시도'로 새로 받는다.
const ScoreBoard = lazyWithRetry(() => import('./presentation/ScoreBoard'), m => m.ScoreBoard);
const MobileMissionView = lazyWithRetry(() => import('./presentation/MobileMissionView'), m => m.MobileMissionView);
const AdminControlPanel = lazyWithRetry(() => import('./presentation/AdminControlPanel'), m => m.AdminControlPanel);
const Lobby = lazyWithRetry(() => import('./presentation/Lobby'), m => m.Lobby);
const Manual = lazyWithRetry(() => import('./presentation/Manual'), m => m.Manual);
const KioskRelayView = lazyWithRetry(() => import('./presentation/KioskRelayView'), m => m.KioskRelayView);
const QuickJoin = lazyWithRetry(() => import('./presentation/QuickJoin'), m => m.QuickJoin);
const BoardEntry = lazyWithRetry(() => import('./presentation/BoardEntry'), m => m.BoardEntry);
const IntroLandingPage = lazyWithRetry(() => import('./presentation/IntroLandingPage'), m => m.IntroLandingPage);
const GameHub = lazyWithRetry(() => import('./presentation/GameHub'), m => m.GameHub);
// 놀이 화면 파일을 한 번 못 받아도, 다른 놀이를 열거나 '다시 열기'를 누르면 새로 받는다.
const GamePlayPage = lazyWithRetry(() => import('./presentation/GamePlayPage'), m => m.GamePlayPage);
const TeacherRemote = lazyWithRetry(() => import('./presentation/TeacherRemote'), m => m.TeacherRemote);
const TeacherStudioEntry = lazyWithRetry(() => import('./presentation/TeacherStudioEntry'), m => m.TeacherStudioEntry);
const PrivacyPage = lazyWithRetry(() => import('./presentation/PrivacyPage'), m => m.PrivacyPage);
const UnifiedHomePage = lazyWithRetry(() => import('./presentation/UnifiedHomePage'), m => m.UnifiedHomePage);
const ActivityLibrary = lazyWithRetry(() => import('./presentation/ActivityLibrary'), m => m.ActivityLibrary);
const PlayerRecords = lazyWithRetry(() => import('./presentation/PlayerRecords'), m => m.PlayerRecords);
const SoloHome = lazyWithRetry(() => import('./presentation/SoloHome'), m => m.SoloHome);
const SoloKindPage = lazyWithRetry(() => import('./presentation/SoloHome'), m => m.SoloKindPage);
const SoloFriends = lazyWithRetry(() => import('./presentation/SoloHome'), m => m.SoloFriends);
const SoloToday = lazyWithRetry(() => import('./presentation/SoloToday'), m => m.SoloToday);
const FlagshipCollection=lazyWithRetry(() => import('./presentation/flagship/FlagshipCollection'), m => m.FlagshipCollection);
const TeacherMembers=lazyWithRetry(() => import('./presentation/TeacherMembers'), m => m.TeacherMembers);
const ChecksPage = lazyWithRetry(() => import('./presentation/ChecksPage'), m => m.ChecksPage);
const ClassroomOperations = lazyWithRetry(() => import('./presentation/ClassroomOperations'), m => m.ClassroomOperations);
const ClassroomSetup = lazyWithRetry(() => import('./presentation/GuidedClassroom'), m => m.ClassroomSetup);
const GuidedClassroom = lazyWithRetry(() => import('./presentation/GuidedClassroom'), m => m.GuidedClassroom);
const DemoLesson = lazyWithRetry(() => import('./presentation/DemoLesson'), m => m.DemoLesson);
const PlayExperiencePage = lazyWithRetry(() => import('./presentation/PlayExperiencePage'), m => m.PlayExperiencePage);
const SharedScreenLesson = lazyWithRetry(() => import('./presentation/SharedScreenLesson'), m => m.SharedScreenLesson);
const SportsClassroom = lazyWithRetry(() => import('./presentation/SportsClassroom'), m => m.SportsClassroom);
const ClassTools = lazyWithRetry(() => import('./presentation/ClassTools'), m => m.ClassTools);
const LowPlayground = lazyWithRetry(() => import('./presentation/LowPlayground'), m => m.LowPlayground);
const CoursesPage = lazyWithRetry(() => import('./presentation/CoursesPage'), m => m.CoursesPage);
const LowStampPage = lazyWithRetry(() => import('./presentation/LowPlayground'), m => m.LowStampPage);
const LowHomeCards = lazyWithRetry(() => import('./presentation/LowHomeCards'), m => m.LowHomeCards);
const ClassScreenPage = lazyWithRetry(() => import('./presentation/ClassScreenPage'), m => m.ClassScreenPage);
const ClassProgressPage = lazyWithRetry(() => import('./presentation/ClassProgressPage'), m => m.ClassProgressPage);
const FunRemotePage = lazyWithRetry(() => import('./presentation/FunRemotePage'), m => m.FunRemotePage);
const SafetyClassroom = lazyWithRetry(() => import('./presentation/SafetyClassroom'), m => m.SafetyClassroom);
const CrowdSafetyLesson = lazyWithRetry(() => import('./presentation/SafetyClassroom'), m => m.CrowdSafetyLesson);
const ClassJourney = lazyWithRetry(() => import('./presentation/ClassJourney'), m => m.ClassJourney);
const SportDeepDive = lazyWithRetry(() => import('./presentation/SportDeepDive'), m => m.SportDeepDive);
const AngleLab = lazyWithRetry(() => import('./presentation/AngleLab'), m => m.AngleLab);
const MoreApps = lazyWithRetry(() => import('./presentation/MoreApps'), m => m.MoreApps);
const TodayLesson = lazyWithRetry(() => import('./presentation/TodayLesson'), m => m.TodayLesson);
const TermPlanPage = lazyWithRetry(() => import('./presentation/TermPlanPage'), m => m.TermPlanPage);
const WeekPlanPage = lazyWithRetry(() => import('./presentation/WeekPlanPage'), m => m.WeekPlanPage);
const TeacherGuidePage = lazyWithRetry(() => import('./presentation/TeacherGuidePage'), m => m.TeacherGuidePage);
const PoolPrepPage = lazyWithRetry(() => import('./presentation/PoolPrepPage'), m => m.PoolPrepPage);
const SignatureCardsPrint = lazyWithRetry(() => import('./presentation/SignatureCardsPrint'), m => m.SignatureCardsPrint);
const loadTodayLessonBar=()=>import('./presentation/components/TodayLessonBar');
const TodayLessonBar = lazyWithRetry(loadTodayLessonBar, m => m.TodayLessonBar);
/** 활동 화면(/play/…)과 활동 목록(/hub, /games), 오늘 수업에서 여는 종목 수업(/sports/…)에서만 단계 막대를 그린다. '오늘 수업' 화면에서 미리 불러 두어 활동 화면에서 바로 뜬다. */
function TodayBarGate(){
  const {pathname}=useLocation();
  const shown=pathname.startsWith('/play/')||pathname==='/hub'||pathname.startsWith('/hub/')||pathname==='/games'||pathname.startsWith('/sports/');
  useEffect(()=>{if(shown||pathname.startsWith('/today'))void loadTodayLessonBar().catch(()=>{});},[shown,pathname]);
  return shown?<Suspense fallback={null}><TodayLessonBar /></Suspense>:null;
}
const PrintCards = lazyWithRetry(() => import('./presentation/PrintCards'), m => m.PrintCards);
const SportLesson = lazyWithRetry(() => import('./presentation/SportsClassroom'), m => m.SportLesson);
const LessonRecipes = lazyWithRetry(() => import('./presentation/LessonRecipes'), m => m.LessonRecipes);

/** 화면 파일을 받는 동안 보이는 자리. 밝은 화면에서 검은 화면이 번쩍이지 않게 지금 테마의 바탕색을 쓴다.
 * 글꼴은 기기에 있는 것을 쓴다(.loading-text). 앱 글꼴(275KB)을 여기서 부르면 화면 파일과 다투어 첫 화면이 1초 넘게 늦어진다. */
function RouteLoading() {
  return <div role="status" aria-live="polite" className="loading-text min-h-[100dvh] flex items-center justify-center text-base font-bold" style={{ background: 'var(--ui-bg, var(--forest-bg, #f6f8fb))', color: 'var(--ui-muted, var(--forest-muted, #4f5d75))', fontSize: 'var(--ui-text-3, 18px)' }}><LoadingName/></div>;
}

/** 주소가 바뀐 화면: 붙어 있던 ?값과 #자리표, 어디서 왔는지(state)를 그대로 들고 새 주소로 간다. */
function MovedTo({ to, set }: { to: string; set?: Record<string, string> }) {
  const { search, hash, state } = useLocation();
  const params = new URLSearchParams(search);
  for (const [key, value] of Object.entries(set ?? {})) params.set(key, value);
  const query = params.toString();
  return <Navigate to={`${to}${query ? `?${query}` : ''}${hash}`} state={state} replace />;
}

function RouteScrollReset() {
  const { pathname } = useLocation();
  useLayoutEffect(() => { screenChanged(); window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); }, [pathname]);
  // 큰 단추를 두 번 눌렀을 때 둘째 누름이 새 화면의 단추를 누르지 않게 한다.
  useEffect(watchDoublePress, []);
  return null;
}

/** 활동 목록이나 오늘 수업을 열면, 화면이 다 뜬 뒤에 활동 화면들을 뒤에서 받아 둔다(와이파이가 끊겨도 활동을 시작할 수 있게). */
function KeepActivities() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (!wantsActivities(pathname)) return;
    const timer = window.setTimeout(() => void prepareActivities(), 2500);
    return () => window.clearTimeout(timer);
  }, [pathname]);
  return null;
}

/** 불러오는 동안 어느 화면이 열리는지 이름을 보여 준다. */
function LoadingName() {
  const name = screenNameFor(useLocation().pathname);
  return <>{name ? `${name} 여는 중…` : '화면을 불러오는 중…'}</>;
}

function App() {
  useEffect(() => {
    cleanClassroomStorage();
    syncServerTime();
  }, []);

  // Supabase 미설정 시 — 게임 허브와 독립 플레이는 여전히 작동
  const hasSupabase = !!(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);

  return (
    <ThemeProvider>
    <BrowserRouter>
      <RouteScrollReset />
          <KeepActivities />
      <RouteTitle />
      <FocusKeeper />
      <KeepAwake />
      <StepKeys />
      <BackgroundMusicProvider>
      <KakaoInAppNotice />
      <Suspense fallback={<RouteLoading />}>
      <Routes>
        {/* 소개·역할 선택·활동 탐색을 한 메인 화면에서 시작 */}
        <Route path="/" element={<UnifiedHomePage />} />
        <Route path="/start" element={<UnifiedHomePage />} />
        <Route path="/expeditions" element={<FlagshipCollection/>} />
        <Route path="/try" element={<PlayExperiencePage/>} />
        <Route path="/try/:kind" element={<PlayExperiencePage/>} />
        <Route path="/together" element={<SharedScreenLesson/>} />
        <Route path="/lessons" element={<LessonRecipes/>} />
        <Route path="/sports" element={<SportsClassroom/>} />
        <Route path="/sports/:sportId" element={<SportLesson/>} />
        <Route path="/sports/:sportId/deep" element={<SportDeepDive/>} />
        <Route path="/lab/angle" element={<AngleLab/>} />
        <Route path="/more" element={<MoreApps/>} />
        <Route path="/tools" element={<ClassTools/>} />
        <Route path="/class-progress" element={<ClassProgressPage/>} />
        <Route path="/fun-remote" element={<FunRemotePage/>} />
        <Route path="/print" element={<PrintCards/>} />
        <Route path="/print/signature-cards" element={<SignatureCardsPrint/>} />
        <Route path="/today" element={<TodayLesson/>} />
        <Route path="/week" element={<WeekPlanPage/>} />
        <Route path="/week/term" element={<TermPlanPage/>} />
        <Route path="/guide" element={<TeacherGuidePage/>} />
        {/* 수업 전 확인은 한 화면(/checks)의 세 갈래다. 예전 주소는 맞는 갈래로 이어 준다. */}
        <Route path="/checks" element={<ChecksPage/>} />
        <Route path="/sound-check" element={<MovedTo to="/checks" set={{tab:'sound'}}/>} />
        <Route path="/display-check" element={<MovedTo to="/checks" set={{tab:'display'}}/>} />
        <Route path="/safety" element={<SafetyClassroom/>} />
        <Route path="/journey" element={<ClassJourney/>} />
        <Route path="/safety/crowd" element={<CrowdSafetyLesson/>} />
        <Route path="/safety/pool" element={<PoolPrepPage/>} />
        {/* 수업 방식 고르기 화면은 없앴다. 모둠 폰 수업은 오늘 수업의 '모둠 폰으로 하기'로 간다. */}
        <Route path="/start-lesson" element={<MovedTo to="/today"/>} />
        <Route path="/hub" element={<ActivityLibrary />} />
        {/* 기록·즐겨찾기·뽑기 모음. 수업 도구(/tools)와 헷갈리지 않게 주소를 바꿨다(예전 주소는 이어 준다). */}
        <Route path="/hub/extras" element={<GameHub />} />
        <Route path="/hub/low" element={<LowPlayground />} />
        <Route path="/hub/courses" element={<CoursesPage />} />
        <Route path="/hub/low/board" element={<LowStampPage />} />
        <Route path="/hub/low/home" element={<LowHomeCards />} />
        <Route path="/hub/screen/:gameType" element={<ClassScreenPage />} />
        <Route path="/hub/tools" element={<MovedTo to="/hub/extras"/>} />
        <Route path="/about" element={<IntroLandingPage />} />
        <Route path="/teacher" element={<MovedTo to="/teacher/setup"/>} />
        <Route path="/teacher/google-callback" element={<FlowShell><GoogleTeacherCallback endpoint="teacher"/></FlowShell>} />
        <Route path="/teacher/members" element={hasSupabase?<TeacherAuthGuard><TeacherMembers/></TeacherAuthGuard>:<SupabaseRequired/>} />
        <Route path="/teacher/account-confirmed" element={<Navigate to="/teacher/manage" replace/>} />
        <Route path="/teacher/manage" element={hasSupabase ? <TeacherAuthGuard><ClassroomOperations /></TeacherAuthGuard> : <SupabaseRequired />} />
        <Route path="/teacher/setup" element={hasSupabase ? <TeacherAuthGuard><ClassroomSetup /></TeacherAuthGuard> : <SupabaseRequired />} />
        <Route path="/teacher/room/:roomId" element={hasSupabase ? <TeacherAuthGuard><GuidedClassroom /></TeacherAuthGuard> : <SupabaseRequired />} />
        <Route path="/demo" element={<DemoLesson />} />
        <Route path="/teacher-ai" element={<TeacherStudioEntry />} />
        <Route path="/device-check" element={<MovedTo to="/checks" set={{tab:'device'}}/>} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/games" element={<ActivityLibrary />} />
        <Route path="/solo" element={<SoloHome />} />
        <Route path="/solo/more" element={<ActivityLibrary key="solo" solo />} />
        <Route path="/solo/kind/:kind" element={<SoloKindPage />} />
        <Route path="/solo/friends" element={<SoloFriends />} />
        <Route path="/solo/today" element={<SoloToday />} />
        <Route path="/records" element={<PlayerRecords />} />
        <Route path="/solo/play/:gameType" element={<PlayErrorBoundary><GamePlayPage /></PlayErrorBoundary>} />
        <Route path="/play/:gameType" element={<PlayErrorBoundary><GamePlayPage /></PlayErrorBoundary>} />

        {/* 교사 관리 & 수업용 (Supabase 필요 & 교사 PIN 인증) */}
        <Route path="/lobby" element={hasSupabase ? <Lobby /> : <SupabaseRequired />} />
        <Route path="/join" element={hasSupabase ? <QuickJoin /> : <SupabaseRequired />} />
        <Route path="/manual" element={<Manual />} />
        <Route path="/board" element={hasSupabase ? <BoardEntry /> : <SupabaseRequired />} />
        <Route path="/board/:roomId" element={hasSupabase ? <ClassroomErrorBoundary back="/board" backLabel="TV 점수판 연결" title="점수판을 못 열었어요"><ScoreBoard /></ClassroomErrorBoundary> : <SupabaseRequired />} />
        <Route path="/mobile/:roomId/:groupId" element={hasSupabase ? <ClassroomErrorBoundary back="/lobby" backLabel={SCREEN.join} title="모둠 화면을 못 열었어요"><MobileMissionView /></ClassroomErrorBoundary> : <SupabaseRequired />} />
        <Route path="/admin" element={hasSupabase ? <ClassroomErrorBoundary back="/teacher/setup" backLabel={SCREEN.teacher} title="관리 화면을 못 열었어요"><TeacherAuthGuard><AdminControlPanel /></TeacherAuthGuard></ClassroomErrorBoundary> : <SupabaseRequired />} />
        <Route path="/remote" element={hasSupabase ? <ClassroomErrorBoundary back="/teacher/setup" backLabel={SCREEN.teacher} title="리모컨을 못 열었어요"><TeacherAuthGuard><TeacherRemote /></TeacherAuthGuard></ClassroomErrorBoundary> : <SupabaseRequired />} />
        <Route path="/remote/:roomId" element={hasSupabase ? <ClassroomErrorBoundary back="/teacher/setup" backLabel={SCREEN.teacher} title="리모컨을 못 열었어요"><TeacherAuthGuard><TeacherRemote /></TeacherAuthGuard></ClassroomErrorBoundary> : <SupabaseRequired />} />
        <Route path="/kiosk" element={hasSupabase ? <ClassroomErrorBoundary back="/teacher/setup" backLabel={SCREEN.teacher} title="공용 패드 화면을 못 열었어요"><TeacherAuthGuard><KioskRelayView /></TeacherAuthGuard></ClassroomErrorBoundary> : <SupabaseRequired />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      </Suspense>
      {/* '오늘 수업' 단계 막대·처음 안내: 활동 화면 위에 겹쳐 띄운다 */}
      <TodayBarGate />
      </BackgroundMusicProvider>
    </BrowserRouter>
    </ThemeProvider>
  );
}

const SupabaseRequired = () => {
  const today = todayFrom(useLocation().state) ?? '/today';
  return <main className="min-h-screen bg-[var(--ui-bg,var(--forest-bg,#f6f8fb))] text-[var(--ui-ink,var(--forest-ink,#14233b))] flex flex-col items-center justify-center p-8 font-sans">
    <h1 className="text-[28px] font-black mb-4">수업 연결을 준비하고 있습니다</h1>
    <p className="text-lg mb-6 text-center">
      지금은 실시간 수업에 연결할 수 없습니다.<br/>
      잠시 후 다시 시도해 주세요. 개인 게임은 바로 이용할 수 있습니다.
    </p>
    <a href="/hub" className="inline-flex items-center justify-center min-h-[64px] px-8 rounded-full text-[22px] font-bold no-underline bg-[var(--ui-action,var(--forest-action,#2a68d6))] text-[var(--ui-on-action,var(--forest-on,#ffffff))]">활동 찾기 열기</a>
    <Link to={today} className="mt-4 inline-flex items-center justify-center min-h-[64px] px-8 rounded-full text-[20px] font-bold no-underline border-2 border-[var(--ui-action,var(--forest-action,#2a68d6))] text-[var(--ui-ink,var(--forest-ink,#14233b))]">📺 {SCREEN.today}</Link>
  </main>;
};

/** 없는 주소: 학생이 주소를 잘못 친 경우가 많으니 '처음으로'를 먼저 두고, 탭 제목도 그 사실을 알려 준다. */
const NotFound = () => {
  // 주소별 탭 제목(RouteTitle)이 먼저 정한 뒤 이 화면이 덮어쓴다(형제 순서상 이 효과가 나중에 돈다).
  useEffect(() => { document.title = '페이지를 찾을 수 없어요 · 땀방울 원정대'; }, []);
  return <div className="min-h-[100dvh] bg-[var(--ui-bg,var(--forest-bg,#f6f8fb))] text-[var(--ui-ink,var(--forest-ink,#14233b))] flex flex-col items-center justify-center gap-4 p-6 text-center font-sans">
    <div className="text-6xl" aria-hidden="true">🧭</div>
    <h1 className="text-[28px] font-black">페이지를 찾을 수 없어요</h1>
    <p className="text-lg">주소가 바뀌었거나 잘못 적혔어요. 처음 화면에서 다시 골라요.</p>
    <div className="flex flex-wrap items-center justify-center gap-3" data-not-found-actions>
      <a href="/" className="inline-flex items-center justify-center min-h-[64px] px-8 rounded-full text-[22px] font-bold no-underline bg-[var(--ui-action,var(--forest-action,#2a68d6))] text-[var(--ui-on-action,var(--forest-on,#ffffff))]">처음으로</a>
      <a href="/hub" className="inline-flex items-center justify-center min-h-[64px] px-8 rounded-full text-[20px] font-bold no-underline border-2 border-[var(--ui-action,var(--forest-action,#2a68d6))] text-[var(--ui-ink,var(--forest-ink,#14233b))]">활동 찾기</a>
    </div>
  </div>;
};

export default App;
