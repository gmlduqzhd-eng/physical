import {CLASS_TOOLS} from './classTools';
import {SPORT_SERIES,seriesLessonPath} from './sportSeries';
import {splitGradeQuery} from './gradeQuery';

/**
 * 활동 검색에 함께 보여 줄 바로가기: 활동 목록에 없는 수업 도구·안전 수업·연속 차시.
 * 예: '줄넘기' → 모둠 이어 넘기, '수영' → 수영장 가기 전, '배드민턴' → 배드민턴 3차시.
 */
export interface FeatureShortcut {id:string;to:string;icon:string;title:string;summary:string;keywords:readonly string[]}

const TOOL_KEYWORDS:Record<string,readonly string[]>={
 'rope-relay':['줄넘기','줄','이어 넘기','이어넘기','모둠 줄넘기','급수'],
 'role-swap':['역할','교대','순서','차례','대기','술래','공수 전환'],
 'beat-moves':['박자','8박','리듬','표현','안무','동작 만들기','음악'],
 league:['리그','대진표','토너먼트','경기 순서'],timer:['타이머','카운트다운','시간','초시계','시계'],race:['레이스','달리기','계주','기록'],
 paps:['팝스','PAPS','체력평가','학생건강체력평가','건강체력','체력검사','체력 측정','왕복오래달리기','왕복달리기','오래달리기','셔틀런','윗몸말아올리기','윗몸일으키기','스텝검사','악력','유연성','심폐지구력','근지구력','순발력'],
 ladder:['사다리','순서 정하기'],draw:['뽑기','번호','발표자'],groups:['모둠','팀 나누기','모둠 나누기'],dice:['주사위'],'quiz-bingo':['빙고','퀴즈','지식'],
};
export const FEATURE_SHORTCUTS:readonly FeatureShortcut[]=[
 ...CLASS_TOOLS.map(t=>({id:`tool-${t.id}`,to:`/tools?tool=${t.id}`,icon:t.icon,title:t.label,summary:t.summary,keywords:[t.label,...(TOOL_KEYWORDS[t.id]??[])]})),
 ...SPORT_SERIES.map(s=>({id:`series-${s.id}`,to:seriesLessonPath(s,1),icon:s.icon,title:s.name,summary:`종목 연속 차시 · ${s.summary}`,keywords:[s.name,s.name.replace(/\s*3차시$/,''),'연속 차시','차시']})),
 {id:'low-home',to:'/hub/low/home',icon:'🏠',title:'집에서 한 가지 카드',summary:'1~2학년이 집에서 준비물 없이 하는 놀이 카드 인쇄',keywords:['집에서','가족','가정','가정통신','숙제','놀이 카드']},
 {id:'low-stamps',to:'/hub/low/board',icon:'🎨',title:'우리 반 도장판',summary:'1~2학년이 놀이를 마칠 때마다 함께 채우는 그림',keywords:['도장판','도장','스티커판','칭찬 도장']},
 {id:'low',to:'/hub/low',icon:'🐣',title:'저학년 놀이터',summary:'1~2학년이 그림만 보고 따라 하는 놀이',keywords:['저학년','1~2학년','1학년','2학년','동물 걸음','이야기 놀이']},
 {id:'pool-prep',to:'/safety/pool',icon:'🏊',title:'수영장 가기 전',summary:'생존수영 사전 안내 · TV 확인 질문 · 참관 과제 인쇄',keywords:['수영','생존수영','수영장','물놀이','참관']},
 {id:'rain',to:'/today',icon:'☔',title:'비 오는 날 실내로 바꾸기',summary:'오늘 수업 진행 중 본게임을 체육관·교실용으로 바꿔요',keywords:['비','우천','실내','교실체육','비 오는 날']},
 {id:'week',to:'/week',icon:'📅',title:'여러 차시 계획',summary:'반응을 보고 여러 차시를 한 번에 짜요 · 종목 연속 차시',keywords:['계획','여러 차시','주간','차시']},
];
const norm=(s:string)=>s.toLowerCase().replace(/\s+/g,'');
/** 낱말이 시작되는 자리마다 붙여 쓴 꼴: '교실 체육' → ['교실체육','체육']. */
const fromWords=(s:string)=>{const words=s.toLowerCase().split(/\s+/).filter(Boolean);return words.map((_,i)=>words.slice(i).join(''));};
/**
 * 검색어에 맞는 바로가기(최대 limit개). 검색어로 시작하는 낱말이 키워드에 있거나, 키워드로 시작하는 낱말이 검색어에 있으면 맞는 것으로 본다.
 * 낱말 가운데에 우연히 든 글자는 맞지 않는다(예: '태권도장'의 '도장', '강강술래'의 '술래'). 세 글자가 넘는 키워드는 검색어 어디에 있어도 된다.
 */
export function matchShortcuts(query:string,limit=4):FeatureShortcut[]{
 const q=norm(query);
 if(!q)return [];
 // 한 글자 검색과 한 글자 키워드는 서로 똑같을 때만(예: '비' → 비 오는 날, '줄' → 이어 넘기. '준비물'의 '비'는 아니다).
 const starts=fromWords(query);
 const hit=(k:string)=>{const n=norm(k);if(q.length<2||n.length<2)return n===q;return fromWords(k).some(w=>w.startsWith(q))||starts.some(w=>w.startsWith(n))||(n.length>2&&q.includes(n));};
 // '초1'·'1,2학년'처럼 달리 적은 1~2학년도 '저학년'과 똑같이 저학년 놀이터를 보여 준다.
 const {grades}=splitGradeQuery(query),lowOnly=grades.length===1&&grades[0]==='1~2학년';
 return FEATURE_SHORTCUTS.filter(s=>(lowOnly&&s.id==='low')||s.keywords.some(hit)).slice(0,limit);
}
