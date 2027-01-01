import {SCOREBOARD_PATH,SCOREBOARD_SAMPLE} from './classScreen';
import {CLASS_TOOLS} from './classTools';
import {AVAILABLE_GAMES} from './gamesData';
import {PREVIOUS_GAME_NAMES} from './previousGameNames';
import {SPORT_SERIES,seriesLessonPath} from './sportSeries';
import {splitGradeQuery} from './gradeQuery';
import {SCREEN} from './glossary';
export {SCOREBOARD_SAMPLE};

/**
 * 활동 검색에 함께 보여 줄 바로가기: 활동 목록에 없는 수업 도구·인쇄물·점수판·기록·안내 화면과 연속 차시.
 * 예: '줄넘기' → 모둠 이어 넘기, '점수판' → 점수판, '배드민턴' → 배드민턴 3차시.
 * exact는 검색어가 이 말과 똑같을 때만 맞는 말이다. '소리'·'카드'처럼 활동 이름에도 흔한 말을 여기에 둔다.
 * 로그인하거나 코드가 있어야 열리는 화면은 summary에 꼭 그렇게 적는다.
 */
export interface FeatureShortcut {id:string;to:string;icon:string;title:string;summary:string;keywords:readonly string[];exact?:readonly string[]}

const TOOL_KEYWORDS:Record<string,readonly string[]>={
 'rope-relay':['줄넘기','줄','이어 넘기','이어넘기','모둠 줄넘기','급수'],
 'role-swap':['역할','교대','순서','차례','대기','술래','공수 전환'],
 'beat-moves':['박자','8박','리듬','표현','안무','동작 만들기','음악'],
 league:['리그','대진표','토너먼트','경기 순서'],timer:['타이머','카운트다운','시간','초시계','시계'],race:['레이스','달리기','계주','기록'],
 paps:['팝스','PAPS','체력평가','학생건강체력평가','건강체력','체력검사','체력 측정','왕복오래달리기','왕복달리기','오래달리기','셔틀런','윗몸말아올리기','윗몸일으키기','앉아윗몸 앞으로굽히기','윗몸 앞으로굽히기','스텝검사','악력','유연성','심폐지구력','근지구력','순발력'],
 ladder:['사다리','순서 정하기'],draw:['뽑기','번호','발표자'],groups:['모둠','팀 나누기','모둠 나누기'],dice:['주사위'],'quiz-bingo':['빙고','퀴즈','지식'],
};
/** 도구를 다른 말로 찾을 때 쓰는 낱말. */
const TOOL_SYNONYMS:Record<string,readonly string[]>={
 league:['순위표','리그전'],timer:['남은 시간','알람'],race:['스톱워치','시간 재기'],draw:['제비뽑기'],groups:['모둠 만들기','모둠 짜기','조 나누기','조 편성','편 가르기'],
};
/** 똑같이 쳤을 때만 도구를 보여 주는 말. '제자리'·'순서'처럼 활동을 찾는 말과 겹치는 것을 여기에 둔다. */
const TOOL_EXACT:Record<string,readonly string[]>={
 paps:['측정 순서','제자리멀리뛰기'],race:['시계'],league:['순서'],ladder:['순서'],'rope-relay':['모둠','음악 줄넘기'],'beat-moves':['음악 줄넘기'],'role-swap':['술래잡기'],
};
/** 화면 바로가기. 같은 낱말에 똑같이 맞으면 위에 적은 것이 먼저 나온다. */
const PAGES:readonly FeatureShortcut[]=[
 {id:'scoreboard',to:SCOREBOARD_PATH,icon:'🏁',title:'점수판 · 시간 재기',summary:`청팀·홍팀 점수와 시간이 함께 나와요. 보기로 ‘${SCOREBOARD_SAMPLE.name}’가 열려요. 다른 활동은 카드의 ‘자세히’에서 ‘📺 수업 화면으로 띄우기’를 누르고 ‘더보기’에서 점수판을 열어요`,keywords:['점수판','스코어보드','스코어','득점판','득점','점수','점수 매기기','전광판']},
 {id:'board',to:'/board',icon:'📺',title:`${SCREEN.board} · ${SCREEN.teacher}용`,summary:'학생 휴대폰을 연결한 수업의 모둠 점수를 TV에 띄워요. 수업방에서 받은 수업 PIN과 코드가 있어야 열려요',keywords:['TV 점수판','티비 점수판','모둠 점수판','모둠 점수']},
 {id:'lesson-plan',to:'/manual?tab=lesson',icon:'📝',title:'수업 지도안 만들기',summary:'학년과 영역을 고르면 지도안이 만들어져요. 고쳐서 인쇄하거나 파일로 받아요',keywords:['지도안','지도안 만들기','수업지도안','수업안','과정안','교수학습 과정안','약안','수업 설계']},
 {id:'print',to:'/print',icon:'🖨',title:SCREEN.print,summary:'번호 표식, 안전 카드, 규칙 카드, 기록 종이를 골라 A4로 뽑아요',keywords:['인쇄','인쇄물','인쇄물 모음','프린트','출력','표식','번호 표식','바닥 표식','번호판','숫자 카드','모양 카드','안전 카드','상황 카드'],exact:['카드']},
 {id:'signature-cards',to:'/print/signature-cards',icon:'🃏',title:'대표 게임 규칙 카드 인쇄',summary:'벽에 붙이는 규칙 카드와 휴대폰 리모컨 안내를 뽑아요',keywords:['규칙 카드','규칙 인쇄','게임 규칙','안내지']},
 {id:'favorites',to:'/hub/extras',icon:'⭐',title:'즐겨찾기 · 활동 뽑기',summary:'☆를 누른 활동이 모여 있어요. 활동 뽑기, 워밍업 룰렛, 배지와 특별 활동도 있어요',keywords:['즐겨찾기','즐찾','북마크','찜','찜한 활동','별표','룰렛','활동 뽑기','특별 활동','3분 챌린지','땀방울 챌린지','땀방이 키우기','체육 MBTI','쿨다운 루틴','모션 감지','2인 배틀','배틀 대결','청백 배틀','스테이션','서킷','배지','배지 도감','별명','순환 안내문']},
 {id:'class-progress',to:'/class-progress',icon:'👍',title:SCREEN.records,summary:'활동마다 남긴 반응과 판 수를 모아 봐요. 반을 추가하고 기록을 파일로 받을 수도 있어요 · 이 기기에만 저장돼요',keywords:['우리 반 기록','반 기록','학급 기록','수업 기록','우리 반 반응','활동 발자국','통계','반 관리','학급 관리','기록 보관','백업'],exact:['우리 반','학급','기록','반응']},
 {id:'term',to:'/class-progress?tab=term',icon:'📄',title:'학기 정리',summary:'한 학기 동안 우리 반이 한 활동을 한 장으로 모아 인쇄해요. 기록이 있어야 나와요',keywords:['학기 정리','학기말','평가 자료','학부모 안내']},
 {id:'records',to:'/records',icon:'🏆',title:SCREEN.myRecords,summary:'최근에 한 활동을 20번까지 보여 줘요. 창을 닫거나 8시간이 지나면 지워져요',keywords:['내 활동 기록','내 기록','활동 기록','최근 활동','최근 기록'],exact:['최근','기록']},
 {id:'fun-remote',to:'/fun-remote',icon:'📱',title:SCREEN.funRemote,summary:'TV에서 대표 게임을 시작하고 ‘📱 휴대폰 리모컨’을 누르면 코드가 나와요. 선생님 휴대폰으로 이 화면을 열어 넣어요',keywords:['휴대폰 리모컨','리모컨','리모콘','폰 리모컨','스마트폰 리모컨']},
 {id:'room',to:'/teacher/setup',icon:'🧑‍🏫',title:'수업방 만들기',summary:'모둠마다 휴대폰을 연결해요. 학생은 QR로 들어와요 · 선생님 Google 로그인이 필요해요',keywords:['수업방','수업방 만들기','방 만들기','모둠 휴대폰','참여 QR','QR','QR코드','큐알','큐알코드','선생님 로그인','로그인','수업 준비','모둠 폰 수업','폰 수업']},
 {id:'join',to:'/lobby',icon:'🚪',title:SCREEN.join,summary:'학생이 QR이나 모둠 비밀번호로 들어오는 화면이에요. 선생님이 수업방을 먼저 열어야 해요',keywords:['학생 들어가기','학생 입장','입장','학생 참여','수업 참여','모둠 비밀번호','비밀번호','입장 코드'],exact:['QR','큐알','참여']},
 {id:'paps-record',to:'/print?set=paps-record',icon:'📏',title:'체력 측정 기록 종이',summary:'한 반 기록을 번호로 적는 A4 한 장이에요. 인쇄해서 손으로 적어요',keywords:['체력 측정 기록 종이','체력 측정','체력 평가','학생건강체력평가','팝스','PAPS','측정 기록','기록 종이','기록지','기록표','기록 용지']},
 {id:'room-remote',to:'/remote',icon:'🎛️',title:SCREEN.remote,summary:'수업방을 연 선생님이 휴대폰으로 진행해요 · 선생님 Google 로그인이 필요해요',keywords:['모둠 수업 리모컨','수업방 리모컨','선생님 리모컨']},
 {id:'report',to:'/teacher/setup?resume=1',icon:'🖊️',title:'생활기록부 문장 초안',summary:'수업방으로 한 수업을 연 다음 ‘리포트’에서 만들어요 · 선생님 Google 로그인이 필요해요',keywords:['생활기록부','생기부','수업 리포트','리포트','보고서']},
 {id:'voice',to:'/checks?tab=sound#teacher-voice-title',icon:'🎙️',title:'우리 선생님 목소리 녹음',summary:'‘준비’, ‘시작’ 같은 짧은 말을 녹음해 두면 음성 안내에 나와요 · 이 기기에만 저장돼요',keywords:['녹음','목소리','목소리 녹음','선생님 목소리','마이크']},
 {id:'sound-check',to:'/checks?tab=sound',icon:'🔈',title:'소리 확인',summary:'효과음과 음성 안내가 나오는지 하나씩 들어 봐요',keywords:['소리 확인','소리 점검','소리 미리듣기','소리가 안 나와요','소리가 안 들려요','소리 안 나요','소리 크기','볼륨','음량','스피커','효과음','호루라기','음성 안내'],exact:['소리']},
 {id:'display-check',to:'/checks?tab=display',icon:'👀',title:'화면·글씨 크기 확인',summary:'교실 맨 뒤에서 글씨가 보이는지 보고 크게 바꿔요. TV 모드도 여기서 켜요',keywords:['화면 확인','화면 점검','글씨 크기','글자 크기','글씨','글씨 크게','큰 글씨','글씨가 작아요','글씨가 안 보여요','화면이 작아요','TV 모드','티비 모드','전자칠판','빔프로젝터','프로젝터'],exact:['화면','TV','티비','칠판']},
 {id:'device-check',to:'/checks?tab=device',icon:'📶',title:'기기·인터넷 확인',summary:'인터넷 연결과 카메라, 기울기가 되는지 수업 전에 봐요',keywords:['기기 확인','기기 점검','연결 확인','인터넷','와이파이','카메라 확인','수업 전 확인'],exact:['카메라','기기']},
 {id:'today',to:'/today',icon:'📋',title:SCREEN.today,summary:'학년과 장소를 고르면 준비운동부터 정리운동까지 차례로 열려요',keywords:['오늘 수업','40분 수업','한 시간 수업','바로 수업','수업 시작','수업 방식','TV 한 대','티비 한 대'],exact:['오늘','40분']},
 {id:'rain',to:'/today',icon:'☔',title:'비 오는 날 실내로 바꾸기',summary:'오늘 수업 진행 중 본게임을 체육관·교실용으로 바꿔요',keywords:['비','우천','실내','교실체육','비 오는 날']},
 {id:'week',to:'/week',icon:'📅',title:SCREEN.week,summary:'반응을 보고 여러 차시를 한 번에 짜요 · 종목 연속 차시',keywords:['계획','수업 계획','단원 계획','여러 차시','주간','차시']},
 {id:'term-plan',to:'/week/term',icon:'🗓️',title:SCREEN.term,summary:'교과서 단원을 한 학기에 나눠 놓고, 학기 말 질문까지 챙겨요',keywords:['학기 계획','연간 계획','진도표','진도','학기 말'],exact:['학기']},
 {id:'textbook',to:'/hub?units=1',icon:'📚',title:'교과서 단원으로 찾기',summary:'1~2학년은 주제책, 3~6학년은 단원 주제로 어울리는 활동을 찾아요',keywords:['교과서','단원','주제책','통합교과','즐거운 생활'],exact:['주제','지도서']},
 {id:'worksheets',to:'/print#print-work',icon:'✏️',title:'학생 활동지',summary:'번호만 적는 한 장짜리 활동지를 골라 인쇄해요',keywords:['활동지','학습지','워크시트','활동지 인쇄']},
 {id:'journey',to:'/journey',icon:'🗺️',title:SCREEN.journey,summary:'체육 수업을 마칠 때마다 도장을 찍어 일곱 섬을 건너요',keywords:['수업 도장','원정 지도','우리 반 원정 지도','우리 반 지도','학급 지도','도장 지도'],exact:['지도']},
 {id:'low-home',to:'/hub/low/home',icon:'🏠',title:'집에서 한 가지 카드',summary:'1~2학년이 집에서 준비물 없이 하는 놀이 카드 인쇄',keywords:['집에서','가족','가정','가정통신','숙제','놀이 카드']},
 {id:'low-stamps',to:'/hub/low/board',icon:'🎨',title:'우리 반 도장판',summary:'1~2학년이 놀이를 마칠 때마다 함께 채우는 그림',keywords:['도장판','도장','스티커판','칭찬 도장'],exact:['칭찬']},
 {id:'courses',to:'/hub/courses',icon:'👣',title:SCREEN.courses,summary:'단계를 밟으며 15분 넘게 이어 하는 야외·전통·작전 놀이, 새 종목, 춤, 체력 수업',keywords:['단계별','새 종목','뉴스포츠','춤','무용','생각 놀이','작전','체력 수업','본활동','야외','밖에서','야외 활동','생태','전통놀이','민속놀이']},
 {id:'low',to:'/hub/low',icon:'🐣',title:SCREEN.low,summary:'1~2학년이 그림만 보고 따라 하는 놀이',keywords:['저학년','1~2학년','1학년','2학년','동물 걸음','이야기 놀이']},
 {id:'pool-prep',to:'/safety/pool',icon:'🏊',title:'수영장 가기 전',summary:'생존수영 사전 안내 · TV 확인 질문 · 참관 과제 인쇄',keywords:['수영','생존수영','수영장','물놀이','참관']},
 {id:'safety',to:'/safety',icon:'🛟',title:SCREEN.safety,summary:'사람이 많은 곳, 놀이 기구·자전거·겨울길, 응급 안전 수업이에요',keywords:['안전교육','놀이 기구 안전','자전거 안전','킥보드','빙판','머리 부딪힘','안전 교육','할로윈','현장체험학습','수학여행','체육대회'],exact:['안전','안전 교실']},
 {id:'sports',to:'/sports',icon:'🏅',title:SCREEN.sports,summary:'아시안게임 종목을 쉽게 바꾼 경기예요. 종목마다 점수판과 시상이 있어요',keywords:['종목 교실','아시안게임','메달','시상','종목별 점수판'],exact:['종목','스포츠']},
 {id:'tools',to:'/tools',icon:'🧰',title:SCREEN.tools,summary:'시계, 뽑기, 모둠 나누기, 대진표를 모아 두었어요',keywords:['수업 도구','도구 모음'],exact:['도구']},
 {id:'guide',to:'/guide',icon:'❓',title:'처음 쓰는 선생님 1분 안내',summary:'TV에 띄우고 오늘 수업을 시작하는 방법을 세 단계로 알려 줘요',keywords:['처음 안내','1분 안내','사용법','사용 방법','쓰는 법','도움말','처음 쓰는 선생님'],exact:['처음']},
 {id:'manual',to:'/manual',icon:'📖',title:SCREEN.manual,summary:'기능마다 쓰는 법을 주제별로 적어 두었어요',keywords:['이용 안내','설명서','사용 설명서','매뉴얼','도움말'],exact:['안내']},
 {id:'settings',to:'/manual#manual-settings',icon:'⚙️',title:'음악·링크 공유·앱 설치 안내',summary:'화면 맨 위 단추로 무엇을 바꿀 수 있는지 적어 두었어요',keywords:['배경음악','앱 설치','링크 공유']},
 {id:'teacher-studio',to:'/teacher-ai',icon:'✨',title:SCREEN.teacherAi,summary:'AI로 활동 추천과 지도안 초안을 받아요 · 선생님 전용이라 Google 로그인이 필요해요',keywords:['수업 준비실','AI','인공지능']},
 {id:'lessons',to:'/lessons',icon:'📦',title:SCREEN.lessons,summary:'공간과 기기에 맞춘 수업을 시간표까지 묶어 두었어요',keywords:['수업 꾸러미','꾸러미']},
 {id:'expeditions',to:'/expeditions',icon:'🧭',title:SCREEN.expeditions,summary:'비밀지도, 바디루프, 학급 보스를 모둠이 힘을 모아 풀어요',keywords:['대표 원정','원정 모음'],exact:['원정']},
 {id:'together',to:'/together',icon:'🖥️',title:SCREEN.together,summary:'학생 기기와 로그인 없이 화면 하나를 보고 함께 움직여요',keywords:['공용 화면','공용 화면 수업','함께 보는 화면']},
 {id:'solo',to:'/solo',icon:'🙂',title:SCREEN.solo,summary:'카드를 뽑아 물방울과 겨루고, 모험하고, 수수께끼를 풀어요',keywords:['혼자 하기','혼자 해보기','5분 코스','혼자 놀이','오늘의 뽑기','도감']},
 {id:'angle',to:'/lab/angle',icon:'📐',title:'각도 실험',summary:'몇 도로 던져야 가장 멀리 가는지 화면에서 실험해요',keywords:['각도 실험','각도']},
 {id:'demo',to:'/demo',icon:'👋',title:'예시 수업 체험',summary:'로그인 없이 수업방 과정을 미리 눌러 봐요',keywords:['예시 수업','체험 수업','미리 해 보기']},
 {id:'privacy',to:'/privacy',icon:'🔒',title:'개인정보 안내 · 기기 정보 지우기',summary:'이 기기에 남은 기록을 확인하고 지워요',keywords:['개인정보','기기 정보 지우기','기록 지우기','공용 기기']},
 {id:'more',to:'/more',icon:'🕹️',title:SCREEN.more,summary:'엽쌤의 다른 수업 앱이 새 창으로 열려요',keywords:['쉬는 시간','다른 앱','오락실','엽쌤']},
];
/** '보자기 배구 3차시' → ['보자기 배구','보자기','배구']. */
const sportWords=(name:string)=>{const sport=name.replace(/\s*3차시$/,'');return [...new Set([sport,...sport.split(' ')])];};
export const FEATURE_SHORTCUTS:readonly FeatureShortcut[]=[
 ...CLASS_TOOLS.map(t=>({id:`tool-${t.id}`,to:`/tools?tool=${t.id}`,icon:t.icon,title:t.label,summary:t.summary,keywords:[t.label,...(TOOL_KEYWORDS[t.id]??[]),...(TOOL_SYNONYMS[t.id]??[])],exact:TOOL_EXACT[t.id]})),
 ...PAGES,
 ...SPORT_SERIES.map(s=>({id:`series-${s.id}`,to:seriesLessonPath(s,1),icon:s.icon,title:s.name,summary:`종목 연속 차시 · ${s.summary}`,keywords:[s.name,...sportWords(s.name),'연속 차시','차시']})),
];
const norm=(s:string)=>s.toLowerCase().replace(/\s+/g,'');
/** 낱말이 시작되는 자리마다 붙여 쓴 꼴: '교실 체육' → ['교실체육','체육']. */
const fromWords=(s:string)=>{const words=s.toLowerCase().split(/\s+/).filter(Boolean);return words.map((_,i)=>words.slice(i).join(''));};
/** '실내체육'·'모둠활동'처럼 붙여 쓴 말에서 떼는 말. */
const TAIL=/(?:체육|수업|활동|놀이|게임)$/;
/** 검색어의 낱말과, 이어진 낱말을 붙여 쓴 꼴: '비 오는 날 배구' → 비·비오는·비오는날·…·배구. 두 글자부터 센다. */
function wholeWords(text:string):Set<string>{
 const words=text.toLowerCase().split(/\s+/).filter(Boolean),out=new Set(words.map(w=>w.replace(TAIL,'')));
 words.forEach((_,i)=>words.slice(i).forEach((_w,j)=>out.add(words.slice(i,i+j+1).join(''))));
 return new Set([...out].filter(w=>w.length>1));
}
const NAMES=[...AVAILABLE_GAMES.map(g=>g.name),...Object.values(PREVIOUS_GAME_NAMES)].map(norm);
/** 활동의 지금 이름이나 예전 이름을 찾는 검색어인지: 이름의 한 토막('콘 순서')이거나, 이름에 다른 말을 붙인 것('콘 순서 맞추기 활동'). */
const asksForName=(q:string)=>NAMES.some(n=>n.includes(q)||q.includes(n));
/**
 * 검색어에 맞는 바로가기(최대 limit개). 검색어로 시작하는 낱말이 키워드에 있거나, 키워드로 시작하는 낱말이 검색어에 있으면 맞는 것으로 본다.
 * 낱말 가운데에 우연히 든 글자는 맞지 않는다(예: '태권도장'의 '도장', '강강술래'의 '술래'). 세 글자가 넘는 키워드는 검색어 어디에 있어도 된다.
 * exactOnly: 검색어로 찾은 활동이 이미 있을 때는 똑같은 말만 맞춘다. '숫자'·'바닥'처럼 활동을 찾는 말에 바로가기가 끼어들어 활동을 밀어내지 않게 한다.
 *  다만 활동 이름을 찾는 말이 아니면, 검색어의 낱말이 통째로 똑같은 것도 둘까지 보여 준다. '3분 타이머'·'3학년 줄넘기'에 활동 하나가 걸렸다고 타이머·모둠 이어 넘기가 사라지지 않게 한다.
 * 순서: 똑같은 말 → 검색어로 시작하는 말 → 검색어로 시작하는 낱말이 든 말 → 검색어 안에 든 말(긴 말 먼저) → 위 목록의 차례.
 */
export function matchShortcuts(query:string,limit=4,exactOnly=false):FeatureShortcut[]{
 const q=norm(query);
 if(!q)return [];
 // 한 글자 검색과 한 글자 키워드는 서로 똑같을 때만(예: '비' → 비 오는 날, '줄' → 이어 넘기. '준비물'의 '비'는 아니다).
 const starts=fromWords(query),whole=exactOnly&&!asksForName(q)?wholeWords(query):null;
 /** 맞는 정도. 작을수록 먼저 보여 주고, 맞지 않으면 Infinity. */
 const rank=(k:string)=>{
  const n=norm(k);
  if(n===q)return 0;
  if(exactOnly)return whole?.has(n)?3+1/n.length:Infinity;
  if(q.length<2||n.length<2)return Infinity;
  if(n.startsWith(q))return 1;
  if(fromWords(k).some(w=>w.startsWith(q)))return 2;
  return starts.some(w=>w.startsWith(n))||(n.length>2&&q.includes(n))?3+1/n.length:Infinity;
 };
 // '초1'·'1,2학년'처럼 달리 적은 1~2학년도 '저학년'과 똑같이 저학년 놀이터를 보여 준다.
 const {grades}=splitGradeQuery(query),lowOnly=grades.length===1&&grades[0]==='1~2학년';
 const best=(s:FeatureShortcut)=>lowOnly&&s.id==='low'?0:Math.min(...s.keywords.map(rank),s.exact?.some(k=>norm(k)===q)?.25:Infinity);
 const hits=FEATURE_SHORTCUTS.map(s=>({s,at:best(s)})).filter(x=>x.at<Infinity).sort((a,b)=>a.at-b.at),same=hits.filter(x=>x.at<1).length;
 return hits.slice(0,exactOnly?Math.min(limit,Math.max(same,2)):limit).map(x=>x.s);
}
