import {AVAILABLE_GAMES} from './gamesData';
import {PRINT_FOR_ACTIVITY,PRINT_SET_IDS} from './printSets';
import {SAFETY_LESSON_IDS} from './safetyLessons';
import {SCREEN} from './glossary';
import {COURSES} from './courses/index';
import {WORKSHEETS,WORKSHEET_NOTE} from './worksheets';

/**
 * 손으로 적는 빈 기록 종이(A4 세로 한 장, 1~30번). 이름 칸은 두지 않는다.
 * tries는 한 종목을 몇 번 재는지, width는 종이 너비(190mm)에서 차지하는 자리다.
 */
export interface RecordColumn {label:string;unit?:string;tries?:number;width:number}
export interface RecordSheet {id:string;title:string;note:string;how:string;columns:readonly RecordColumn[];rows:number}
const NO_NAMES='이름 대신 번호만 써요. 다 쓴 종이는 선생님이 보관해요.';
export const RECORD_SHEETS:readonly RecordSheet[]=[
 {id:'paps-record',title:'체력 측정 기록 종이',note:NO_NAMES,how:'두 번 재는 종목은 두 번 모두 적고, 더 좋은 기록에 ○표 해요.',rows:30,columns:[
  {label:'왕복\n오래달리기',unit:'회',width:20},{label:'앉아윗몸\n앞으로굽히기',unit:'cm',tries:2,width:30},{label:'제자리\n멀리뛰기',unit:'cm',tries:2,width:30},
  {label:'악력\n왼손',unit:'kg',tries:2,width:25},{label:'악력\n오른손',unit:'kg',tries:2,width:25},{label:'윗몸\n말아올리기',unit:'회',width:20},{label:'메모',width:29}]},
 {id:'number-sheet',title:'번호만 있는 빈 기록 종이',note:NO_NAMES,how:'맨 윗줄 빈칸에 측정하거나 확인할 것을 적고 써요.',rows:30,
  columns:Array.from({length:6},()=>({label:'',width:29.8}))},
 {id:'field-record',title:'밖에서 쓰는 모둠 기록 종이',note:'이름 대신 모둠 번호만 써요. 다 쓴 종이는 모아서 재활용해요.',how:'모둠마다 한 장씩, 받침과 함께 들고 나가요. 걸으며 쓰지 말고 멈춰 서서 적어요.',rows:8,
  columns:[{label:'찾은 곳\n(지점·나무)',width:46},{label:'글자나 표시',width:28},{label:'걸음 수',unit:'걸음',width:26},{label:'보고 듣고 느낀 것',width:79}]},
 {id:'fitness-record',title:'나의 체력 기록 종이',note:'이름 대신 번호만 써요. 기록은 나만 보고 친구와 견주지 않아요.',how:'한 명에 한 장씩 나눠 주고 체력 수업마다 한 줄씩 써요. 다섯 시간이 끝나면 내게 맞았던 운동에 ○표 해요.',rows:8,
  columns:[{label:'재 본 것',width:38},{label:'처음 기록',width:28},{label:'고른 수준',width:34},{label:'다시 잰 기록',width:28},{label:'몸의 느낌 · 찾은 방법',width:51}]},
];
export const recordSheet=(id:string|null|undefined):RecordSheet|undefined=>RECORD_SHEETS.find(s=>s.id===id);

/** 인쇄물 한 가지. set이 있으면 /print?set=…에서 바로 뽑고, 없으면 to 화면에서 how대로 뽑는다. */
export interface PrintItem {id:string;to:string;icon:string;title:string;use:string;set?:string;how?:string;activities:readonly {id:string;name:string}[]}
export interface PrintGroup {id:string;title:string;hint:string;items:readonly PrintItem[]}

const usedBy=(set:string)=>AVAILABLE_GAMES.filter(g=>PRINT_FOR_ACTIVITY[g.type]===set).map(g=>({id:g.type,name:g.name}));
const ICON:Record<string,string>={points6:'🗺️',shapes4:'🔷',spots6:'⭐','cpr-compression-110':'🫀','aed-defibrillator-pad':'⚡','water-rescue-throw':'🛟','heatwave-pm25-shield':'🌡️','rice-treatment-firstaid':'🩹','safety-playground':'🛝','safety-bike':'🚲','safety-winter':'🧤','safety-head-bump':'🤕'};
/** 표식·안전 카드 묶음: 제목과 쓰임새는 printSets의 것을 그대로 쓴다(두 곳에 따로 적지 않게). */
const setItem=(set:string):PrintItem=>({id:set,set,to:`/print?set=${set}`,icon:ICON[set]??'🔢',title:'',use:'',activities:usedBy(set)});
const sheetItem=(id:string,icon:string,use:string):PrintItem=>({id,to:`/print?set=${id}`,icon,title:recordSheet(id)!.title,use,activities:COURSES.filter(c=>c.prints?.includes(id)).map(c=>({id:c.id,name:c.name}))});
const page=(id:string,to:string,icon:string,title:string,use:string,how?:string):PrintItem=>({id,to,icon,title,use,how,activities:[]});

/** 인쇄물(/print). 앱에서 뽑을 수 있는 것은 모두 여기에 한 줄씩 둔다. 새 인쇄 화면을 만들면 여기에도 더한다. */
export const PRINT_GROUPS:readonly PrintGroup[]=[
 {id:'marks',title:'번호·모양 표식',hint:'점선을 따라 잘라 바닥에 테이프로 붙여요',items:PRINT_SET_IDS.map(setItem)},
 {id:'sheets',title:'손으로 적는 종이',hint:'이름 칸 없이 번호로 적어요',items:[
  sheetItem('paps-record','📏','체력을 측정할 때 한 반 기록을 한 장에 적어요. 두 번 재는 종목은 칸이 두 개예요.'),
  sheetItem('number-sheet','🗒️','1번부터 30번까지 번호만 있어요. 준비물 확인이나 수행 확인에 써요.'),
  sheetItem('field-record','🌳','밖에서 지점을 찾거나 걸음을 잴 때 모둠마다 한 장씩 써요.'),
  sheetItem('fitness-record','💪','5~6학년 체력 수업에서 한 명이 한 장씩, 차시마다 한 줄을 써요.'),
  page('rope','/tools?tool=rope-relay','🪢','모둠 이어 넘기 표시판','모둠마다 멈춘 횟수를 적어요. TV를 못 쓸 때 이걸로 이어 가요.','모둠 수와 인원을 고르고 아래쪽 ‘종이 표시판 인쇄’를 눌러요.')]},
 {id:'work',title:'학생 활동지',hint:WORKSHEET_NOTE,items:WORKSHEETS.map((w):PrintItem=>({id:w.id,to:`/print?set=${w.id}`,icon:w.icon,title:`${w.title} (${w.grade})`,use:w.use,activities:AVAILABLE_GAMES.filter(g=>w.with.includes(g.type)).map(g=>({id:g.type,name:g.name}))}))},
 {id:'rules',title:'규칙·활동 카드',hint:'벽에 붙이거나 나눠 줘요',items:[
  page('signature','/print/signature-cards','🃏','대표 게임 규칙 카드 · 리모컨 안내','대표 게임마다 규칙이 한 장씩 있고, 휴대폰 리모컨 쓰는 법도 있어요. 체육관 벽에 붙여요.'),
  page('screen-rules','/hub','📋','활동 규칙 한 장','어떤 활동이든 규칙·준비물·안전 약속을 한 장으로 뽑아요.','활동 카드의 ‘자세히’에서 ‘📺 수업 화면으로 띄우기’를 누르고 ‘더보기’에서 ‘🖨 규칙 인쇄’를 눌러요.'),
  page('low-home','/hub/low/home','🏠','집에서 한 가지 카드','1~2학년이 집에서 준비물 없이 하는 놀이예요. 잘라서 나눠 줘요.'),
  page('station','/hub/extras','🏟️','네 구역 순환 안내문','체육관 네 모서리에 붙이는 구역 표지예요. A4 한 장을 네 조각으로 잘라 써요.','‘특별 활동’에서 ‘QR 스테이션 서킷’을 열어요. ‘인쇄용 안내’, ‘안내문 인쇄’를 차례로 눌러요.'),
  page('together','/together','🖥️',`${SCREEN.together} 진행 안내`,'학생 기기 없이 할 때 선생님이 들고 볼 진행 순서예요.','맨 아래 ‘진행 안내와 인쇄’를 펼쳐요.')]},
 {id:'safety',title:'안전 수업',hint:'역할극과 모둠 이야기에 써요',items:[
  ...SAFETY_LESSON_IDS.map(setItem),
  page('pool','/safety/pool','🏊','수영장 참관 과제','생존수영을 하는 날 물에 들어가지 않는 학생이 써요.','학교 안내를 적은 뒤 ‘3. 참관 과제 인쇄’를 눌러요.')]},
 {id:'plans',title:'선생님 문서',hint:'화면에서 만든 다음 뽑아요',items:[
  page('lesson-plan','/manual?tab=lesson','📝','수업 지도안','학년과 영역을 고르면 지도안이 만들어져요.','‘수업 지도안 생성’을 누른 뒤 ‘인쇄’를 눌러요.'),
  page('week','/week','📅','여러 차시 계획표','차시마다 할 활동과 챙길 것을 한 장에 모아요.','학년과 차시 수를 고르고 ‘🖨 인쇄하기’를 눌러요.'),
  page('term-plan','/week/term','🗓️','학기 계획표','교과서 단원을 한 학기에 나눠 놓은 표예요.','학년과 학기를 고르고 ‘🖨 인쇄하기’를 눌러요.'),
  page('lessons','/lessons','📦','수업 꾸러미 안내','공간과 기기에 맞춘 수업의 시간표와 확인할 것이에요.','맨 아래 ‘수업 전 준비와 공유 주의점’을 펼쳐요.'),
  page('term','/class-progress?tab=term','📄','학기 정리','한 학기 동안 우리 반이 한 활동을 한 장으로 모아요.','이 기기에 활동 기록이 있어야 인쇄 단추가 나와요.'),
  page('tables','/tools','📊','모둠 명단 · 순위표 · 레이스 기록','모둠 나누기, 리그 대진표, 레이스 시계, 번호 뽑기의 결과표예요.','도구를 쓴 뒤 ‘내보내기’에서 ‘📕 PDF’를 누르면 인쇄 창이 열려요.')]},
 {id:'browser',title:'인쇄 단추가 없는 화면',hint:'화면을 연 뒤 브라우저 메뉴의 ‘인쇄’(컴퓨터는 Ctrl+P)를 눌러요',items:[
  page('sports','/sports','🏅',`${SCREEN.sports} 수업`,'지금 연 단계의 내용이 한 장으로 나와요.'),
  page('stamps','/hub/low/board','🎨','우리 반 도장판','1~2학년이 채운 그림을 뽑아 교실에 붙여요.')]},
 {id:'room',title:SCREEN.teacher,hint:'선생님 로그인을 하고 수업방을 연 뒤에 뽑을 수 있어요',items:[
  page('room','/teacher/setup','🔐','참여 QR · 탐사 지점 안내판 · 수업 결과','수업방을 열면 그 수업의 QR과 안내판, 마친 뒤의 결과를 인쇄할 수 있어요.','선생님 Google 로그인이 필요해요.')]},
];
export const PRINT_ITEMS:readonly PrintItem[]=PRINT_GROUPS.flatMap(g=>g.items);
