import type { GameResultDetails } from './gameResultDetails.js';

export const SAFETY_LESSON_IDS=['cpr-compression-110','aed-defibrillator-pad','water-rescue-throw','heatwave-pm25-shield','rice-treatment-firstaid',
 'safety-playground','safety-bike','safety-winter','safety-head-bump'] as const;
export type SafetyLessonId=typeof SAFETY_LESSON_IDS[number];
export interface SafetyChoice {id:string;label:string;feedback:string}
export interface SafetyScenario {title:string;situation:string;choices:SafetyChoice[];answer:string;explanation:string;rehearsal:string;
 /** 상황 카드에 함께 보여 줄 그림. */ picture?:'aed'|'coldpack'|'handsoff'}
export interface SafetyLessonSpec {name:string;emoji:string;description:string;
 /** 시작 화면의 3줄 규칙(무엇을 / 어떻게 / 언제 끝나요). */ rules3:[string,string,string];
 equipment:string[];boundary:string;sources:{label:string;url:string}[];scenarios:SafetyScenario[];
 /** 공식 자료를 확인한 날(없으면 2026-10-22). */ checkedAt?:string}
const c=(id:string,label:string,feedback:string):SafetyChoice=>({id,label,feedback});
const q=(title:string,situation:string,right:string,wrong:string,explanation:string,rehearsal:string):SafetyScenario=>({title,situation,choices:[c('safe',right,explanation),c('rethink',wrong,'다시 살펴봐요. '+explanation)],answer:'safe',explanation,rehearsal});
const cprSources=[{label:'질병관리청 · 심폐소생술',url:'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6226'},{label:'AHA · 2025 성인 기본소생술',url:'https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/adult-basic-life-support'}];
const pic=(scenario:SafetyScenario,picture:SafetyScenario['picture']):SafetyScenario=>({...scenario,picture});
export const SAFETY_LESSONS:Record<SafetyLessonId,SafetyLessonSpec>={
 'cpr-compression-110':{name:'도움을 잇는 심폐소생 안전교실',emoji:'🆘',description:'쓰러진 사람을 봤을 때 주변을 살피고 119와 어른에게 도움을 부르는 순서를 익혀요.',rules3:['쓰러진 사람을 봤을 때 안전하게 도움을 부르는 방법을 배워요.','상황을 읽고 안전한 선택을 고른 뒤, 말과 손짓으로 표현해요.','세 상황을 마치면 끝나요. 친구 몸은 누르지 않아요.'],equipment:['상황 카드','안전한 교실 공간'],boundary:'안전 학습이에요. 친구 몸을 누르거나 실제 119에 연습 전화를 하지 않아요. 실제로 반응이 없고 정상 호흡이 없으면 119에 신고하고 상담원의 지시를 따라요. 압박 실습은 전문 강사와 교육용 마네킹으로 배워요.',sources:cprSources,scenarios:[
  q('주변부터 살펴요','사람이 쓰러져 있어요. 주변에는 움직이는 차량이 있어요.','내 안전을 확보하고 어른에게 위험을 알려요','바로 차도로 뛰어들어요','구조자도 안전해야 도움을 줄 수 있어요. 위험한 곳으로 뛰어들지 않아요.','교실의 안전한 위치를 가리키고 “여기서 도움을 요청할게요”라고 말해요.'),
  q('119와 AED를 연결해요','안전한 곳에서 확인했는데 반응이 없고 정상 호흡이 없어요.','119에 신고하고 주변 사람에게 AED를 요청해요','혼자 화면의 압박 버튼만 눌러요','지체 없이 119와 AED를 요청하고 상담원의 안내를 따라요. 화면 탭은 실제 가슴압박이 아니에요.','전화 연결 없이 “○○님은 119 신고, ○○님은 AED를 부탁해요”라고 역할을 나누어 말해요.'),
  q('실습 장소를 구별해요','심폐소생술 동작을 더 배우고 싶어요.','전문 강사와 교육용 마네킹으로 배워요','친구 가슴을 눌러 연습해요','실제 심장정지 대응과 이 교실 연습은 달라요. 이 앱은 압박 깊이·자세·효과를 측정하지 않아요.','사람을 만지지 않고 교육 장소와 도움을 받을 어른을 가리켜 설명해요.'),
 ]},
 'aed-defibrillator-pad':{name:'AED 안내 따르기',emoji:'⚡',description:'AED(자동 심장 충격기)가 말하는 안내를 따르고, "손 떼세요" 신호를 익혀요.',rules3:['AED(자동 심장 충격기)의 안내를 따르는 방법을 배워요.','상황을 읽고 안전한 선택을 고른 뒤, "손 떼세요" 같은 신호를 손짓으로 해 봐요.','세 상황을 마치면 끝나요. 실제 기계는 만지지 않아요.'],equipment:['AED 그림 또는 카드','안전한 교실 공간'],boundary:'그림으로 익히는 안전 학습이에요. 실제 AED를 연습 작동하거나 친구 몸에 패드를 붙이지 않아요. 실제 사용은 119 상담원과 기기 음성 안내를 따라요.',sources:[cprSources[0],{label:'행정안전부 · AED 절차',url:'https://www.mois.go.kr/chd/sub/a06/rescue_4/screen.do'}],scenarios:[
  pic(q('기기 안내 듣기','심폐소생술 현장에 AED가 도착했어요.','전원을 켜고 기기의 음성·그림 안내를 따라요','그림을 무시하고 아무 곳에 패드를 붙여요','AED마다 안내가 있어요. 패드는 기기 그림이 지정한 맨가슴 위치에 부착하며, 수업에서는 그림과 교육용 장비로만 배워요.','전원 카드와 안내 그림을 차례로 가리키고 “기기 안내를 따라요”라고 말해요.'),'aed'),
  pic(q('기계가 살펴볼 때는 손 떼기','기계가 “분석 중이에요. 손을 떼세요”라고 말해요.','모두 환자에게서 손을 떼도록 알려요','친구를 잡은 채 분석을 기다려요','기계가 살펴보는 동안과 전기 충격을 줄 때는 아무도 환자 몸에 닿으면 안 돼요.','사람에게 손대지 않고 손바닥을 보이며 “모두 손을 떼세요” 신호를 연습해요.'),'handsoff'),
  pic(q('기계 안내 끝까지 따르기','AED가 전기 충격을 주었거나 “충격이 필요 없어요”라고 안내해요.','즉시 심폐소생술을 이어가도록 기기·상담원 안내를 따라요','모든 처치가 끝났다고 판단하고 떠나요','AED 한 번으로 구조가 끝나지 않아요. 기기 안내에 따라 심폐소생술을 이어가며 구급대를 기다려요.','그림 카드의 다음 안내를 가리키고 구조자에게 전달하는 말만 연습해요.'),'aed'),
 ]},
 'water-rescue-throw':{name:'물 밖에서 돕기',emoji:'🛟',description:'물에 들어가지 않고, 물 밖에서 도움을 부르고 구조 도구를 건네는 방법을 익혀요.',rules3:['물에서 힘들어하는 친구를 물 밖에서 돕는 방법을 배워요.','상황을 읽고 안전한 선택을 고른 뒤, 선 뒤에서 도움을 부르는 말과 손짓을 해요.','세 상황을 마치면 끝나요. 물에 직접 들어가지 않아요.'],equipment:['물 없는 교실','부드러운 공 또는 종이 구명환','빈 바닥 표적'],boundary:'실제 물과 사람을 대상으로 연습하지 않아요. 수업의 부드러운 도구는 구조 장비가 아니에요. 실제 사고에는 안전한 곳에서 구조요원·어른과 119에 도움을 요청해요.',sources:[{label:'American Red Cross · Water Safety',url:'https://www.redcross.org/get-help/how-to-prepare-for-emergencies/types-of-emergencies/water-safety.html'}],scenarios:[
  q('물 밖에서 도움 요청','친구가 물에서 힘들어하고 있어요.','안전한 곳에서 크게 알리고 구조요원·어른에게 도움을 요청해요','친구를 잡으러 물에 뛰어들어요','자신을 위험에 빠뜨리지 않는 도움이 우선이에요. 물에 직접 들어가지 않아요.','물 대신 바닥 선을 두고 선 뒤에서 구조요원을 부르는 말과 손짓을 해요.'),
  q('안전한 도구 전달','어른이 구조 장비를 가져와 안전한 물 밖에서 도와주고 있어요.','어른 안내에 따라 물 밖에서 도구를 전달해요','줄을 몸에 감고 친구가 당기게 해요','안전한 곳에서 뻗거나 던지는 도움을 배우되, 아이 혼자 위험한 가장자리로 가거나 줄에 얽히지 않아요.','사람 없는 교실 표적으로 종이 구명환을 가볍게 보내요. 줄은 사용하지 않아요.'),
  q('구조 뒤에도 도움 잇기','구조요원이 친구를 물 밖으로 옮겼어요.','119 연결과 어른의 처치가 이어지도록 주변을 비워요','괜찮아 보여서 혼자 돌려보내요','물 밖으로 나왔다고 끝난 것이 아니에요. 구조요원과 의료 도움에 연결해요.','안전한 길을 손으로 가리키고 구급대가 들어올 통로를 설명해요.'),
 ]},
 'heatwave-pm25-shield':{name:'더위·미세먼지 안전 판단',emoji:'🌡️',description:'아주 덥거나 미세먼지가 많은 날, 활동 장소와 쉬는 방법을 정해요.',rules3:['아주 덥거나 미세먼지가 많은 날 체육을 안전하게 바꾸는 방법을 배워요.','상황을 읽고 안전한 선택을 고른 뒤, 쉬는 곳이나 실내 활동을 가리켜 말해요.','세 상황을 마치면 끝나요.'],equipment:['가상 상황 카드','실내 안전 위치 표식'],boundary:'표시 상황은 학습용 예시이며 실시간 날씨·대기 정보가 아니에요. 실제 수업은 학교 지침과 공식 경보·관측 정보를 확인해 교사가 결정해요.',sources:[{label:'에어코리아 · 높은 미세먼지 행동요령',url:'https://m.airkorea.or.kr/air/forecast'},{label:'CDC · Heat Health',url:'https://www.cdc.gov/heat-health/hcp/clinical-overview/index.html'}],scenarios:[
  q('더운 날 활동 조절','가상 상황: 매우 더운 야외에서 오래 뛰는 수업을 하려 해요.','교사와 시원한 장소·짧은 활동·휴식으로 계획을 조절해요','더 빨리 뛰어서 수업을 끝내요','더위에는 활동을 줄이고 시원한 곳에서 쉴 계획이 필요해요. 목마를 때까지 무조건 버티지 않아요.','교실에서 그늘·실내·휴식 표식 중 시원한 장소를 가리키고 이동 계획을 말해요.'),
  q('나쁜 공기와 수업 장소','가상 상황: 미세먼지가 높고 야외에서 긴 경기를 하려 해요.','교사와 공기 상태를 확인하고 안전한 실내 대체 활동을 정해요','창문을 모두 열고 같은 경기를 계속해요','미세먼지가 높은 날 어린이는 실외 활동을 줄이고 학교의 대체 수업 안내를 따라요. 실내 공기도 확인해야 해요.','야외 경기 카드를 내려놓고 실내의 가벼운 팔 동작 카드를 골라 보여줘요.'),
  q('몸이 보내는 중단 신호','더운 곳에서 활동하던 친구가 어지럽다고 말해요.','즉시 멈추고 시원한 곳에서 어른에게 도움을 요청해요','참고 마지막 한 바퀴를 더 돌아요','이상 증상이 있으면 활동을 중단해요. 의식이 흐리거나 쓰러지는 등 심한 상태면 119 도움을 요청하고, 의식 없는 사람에게 물을 먹이지 않아요.','실제 아픈 역할 없이 멈춤 손짓을 하고 도움을 받을 어른을 가리켜요.'),
 ]},
 'rice-treatment-firstaid':{name:'다친 친구 도움 안내소',emoji:'🩹',description:'활동하다 아픈 곳이 생기면 멈추고, 다친 곳을 지키며 어른에게 알리는 방법을 배워요.',rules3:['활동하다 다친 친구를 돕는 방법을 배워요.','상황을 읽고 안전한 선택을 고른 뒤, 어른을 부르는 말과 손짓을 해요.','세 상황을 마치면 끝나요. 친구 몸을 만지거나 붕대를 감지 않아요.'],equipment:['상황 카드','수건·냉찜질 그림 카드'],boundary:'부상을 진단하거나 친구에게 붕대를 감는 실습이 아니에요. 통증이 생기면 활동을 멈추고 교사·보건교사에게 알려요. 심한 통증·변형·감각 이상은 신속한 의료 도움이 필요해요.',sources:[{label:'NHS · Sprains and strains',url:'https://www.nhs.uk/conditions/sprains-and-strains/'}],scenarios:[
  q('통증이 생기면 중단','친구가 발목을 접질렀고 아파서 걷기 어려워요.','운동을 멈추고 다친 곳에 무게를 싣지 않도록 어른을 불러요','괜찮은지 확인하려고 계속 뛰게 해요','활동을 멈추고 다친 부위를 보호해요. 아이가 진단하거나 억지로 걷게 하지 않아요.','멈춤 손짓을 하고 교사나 보건실 방향을 가리켜 도움 요청 문장을 말해요.'),
  pic(q('냉찜질은 어른과 확인','어른이 냉찜질을 준비하려고 해요.','얼음팩을 수건으로 감싸고 적용 방법을 어른과 확인해요','얼음을 피부에 바로 대고 오래 둬요','얼음은 피부에 바로 대지 않고 수건으로 감싸요. 얼마나 대고 있을지는 보건 선생님과 정해요.','실제 냉찜질 없이 수건 그림과 얼음팩 그림을 짝지어 보여줘요.'),'coldpack'),
  q('더 큰 도움이 필요한 때','다친 곳의 모양이 달라 보이고, 저리거나 감각이 이상하고, 많이 아파요.','즉시 어른에게 알리고 신속한 의료 도움을 받아요','친구끼리 세게 마사지하고 붕대를 꽉 감아요','모양이 달라지거나 감각이 이상하면 큰 부상일 수 있어요. 주무르거나 꽉 감지 말고 바로 어른에게 알려요.','친구 몸을 만지지 않고 관찰한 상황을 어른에게 전달하는 말을 연습해요.'),
 ]},
 'safety-playground':{name:'놀이 기구 안전하게 쓰기',emoji:'🛝',description:'미끄럼틀·구름다리를 쓰기 전에 옷과 차례를 살피고, 안전하게 내려오는 방법을 익혀요.',rules3:['운동장 놀이 기구를 안전하게 쓰는 방법을 배워요.','상황을 읽고 안전한 선택을 고른 뒤, 말과 손짓으로 해 봐요.','세 상황을 마치면 끝나요. 교실에서는 기구에 오르지 않아요.'],equipment:['상황 카드','안전한 교실 공간'],boundary:'교실에서 상황을 보고 고르는 안전 학습이에요. 책상이나 의자에 올라가거나 매달리지 않아요. 실제 기구는 선생님이 상태를 살핀 뒤, 선생님이 보는 곳에서 써요.',checkedAt:'2027-01-01',sources:[{label:'어린이놀이시설 생활안전행동요령',url:'https://www.cpf.go.kr/cpf/ko/info/0011/index.jsp'},{label:'행정안전부 · 놀이터 안전',url:'https://www.mois.go.kr/chd/sub/a06/play_2/screen.do'}],scenarios:[
  q('타기 전에 옷과 가방 살피기','책가방을 메고 끈이 달린 옷을 입은 채 미끄럼틀을 타려고 해요.','가방을 내려놓고, 끈이 걸리지 않는 옷차림인지 살펴요','얼른 타고 싶으니 그대로 올라가요','가방이나 옷의 끈이 기구에 걸리면 크게 다칠 수 있어요. 타기 전에 벗어 두거나 정리해요.','가방을 내려놓는 시늉을 하고 옷의 끈을 살핀 뒤 “걸릴 것이 없어요”라고 말해요.'),
  q('구름다리는 한 사람씩','친구가 구름다리에 매달려 건너고 있어요. 나도 얼른 하고 싶어요.','친구와 충분히 떨어져 내 차례를 기다려요','친구 바로 뒤에 매달려 빨리 가라고 밀어요','구름다리는 사이를 넉넉히 두고 한 사람씩 차례로 건너요. 매달린 친구를 밀거나 잡아당기지 않아요.','한 걸음 떨어져 서서 “다 건너면 내가 할게”라고 말해요.'),
  q('내려올 때가 더 조심','높은 곳까지 올라갔어요. 이제 내려오려고 해요.','아래에 사람이 없는지 보고, 꼭 잡은 채 한 발씩 내려와요','높은 곳에서 바로 뛰어내려요','뛰어내리면 다리를 다치거나 아래 있는 친구와 부딪힐 수 있어요. 손으로 꼭 잡고 한 발씩 내려와요.','제자리에서 아래를 살핀 다음, 두 손으로 잡는 시늉을 하며 천천히 한 발씩 디뎌요.'),
 ]},
 'safety-bike':{name:'자전거·킥보드 타기 전에',emoji:'🚲',description:'안전모를 쓰고 브레이크를 살피고, 횡단보도와 내리막에서는 내려서 걷는 약속을 익혀요.',rules3:['자전거와 킥보드를 안전하게 타는 방법을 배워요.','상황을 읽고 안전한 선택을 고른 뒤, 말과 손짓으로 해 봐요.','세 상황을 마치면 끝나요. 교실에서는 실제로 타지 않아요.'],equipment:['상황 카드','안전한 교실 공간'],boundary:'교실에서 상황을 보고 고르는 안전 학습이에요. 실제 자전거나 킥보드를 교실에서 타지 않아요. 전동 킥보드는 어린이가 운전할 수 없어요.',checkedAt:'2027-01-01',sources:[{label:'찾기쉬운 생활법령정보 · 어린이 자전거 안전수칙',url:'https://www.easylaw.go.kr/CSP/CnpClsMain.laf?csmSeq=690&ccfNo=1&cciNo=3&cnpClsNo=1'},{label:'행정안전부 · 놀이 기구 안전',url:'https://www.mois.go.kr/chd/sub/a06/play/screen.do'}],scenarios:[
  q('출발하기 전에','오랜만에 자전거를 꺼냈어요. 집 앞이라 잠깐만 탈 거예요.','안전모와 보호대를 하고 브레이크가 잘 듣는지 살펴요','잠깐이니까 안전모 없이 바로 출발해요','가까운 곳에서도 넘어질 수 있어요. 탈 때마다 안전모를 쓰고 브레이크부터 살펴요.','안전모 끈을 잠그는 시늉을 하고, 두 손으로 브레이크를 잡으며 “잘 들어요”라고 말해요.'),
  q('횡단보도를 만나면','자전거를 타고 가다가 횡단보도 앞에 왔어요. 초록불이 켜졌어요.','자전거에서 내려 좌우를 살피고 끌면서 건너요','초록불이니까 탄 채로 빨리 지나가요','횡단보도에서는 자전거에서 내려 끌고 건너요. 초록불이어도 차가 멈췄는지 먼저 봐요.','내리는 시늉을 하고 왼쪽, 오른쪽을 본 뒤 두 손으로 자전거를 끌 듯 걸어요.'),
  q('내리막과 이어폰','이어폰으로 노래를 들으며 킥보드를 타는데 가파른 내리막이 나왔어요.','이어폰을 빼고, 내려서 걸어가요','노래를 들으며 빠르게 내려가요','내리막에서는 멈추기 어려워요. 이어폰을 끼면 차 소리도 들리지 않아요. 내려서 걷는 것이 안전해요.','이어폰을 빼는 시늉을 하고, 내려서 천천히 걷는 모습을 보여 줘요.'),
 ]},
 'safety-winter':{name:'미끄러운 날 걷기',emoji:'🧤',description:'눈이 오거나 길이 언 날, 손을 빼고 좁은 걸음으로 걷고 언 길은 돌아가는 방법을 익혀요.',rules3:['눈이 오거나 길이 언 날 안전하게 걷는 방법을 배워요.','상황을 읽고 안전한 선택을 고른 뒤, 걸음과 손짓으로 해 봐요.','세 상황을 마치면 끝나요. 일부러 미끄러지지 않아요.'],equipment:['상황 카드','안전한 교실 공간'],boundary:'교실 바닥에서 걸음만 연습하는 안전 학습이에요. 얼음 위나 미끄러운 바닥에서 연습하지 않아요. 넘어져서 많이 아프면 억지로 일어나지 말고 어른을 불러요.',checkedAt:'2027-01-01',sources:[{label:'교육부 · 안전한 겨울나기 행동요령',url:'https://www.korea.kr/news/customizedNewsView.do?newsId=148937358'},{label:'질병관리청 · 겨울철 낙상 예방',url:'https://health.kdca.go.kr/healthinfo/biz/health/ntcnInfo/healthSourc/thtimtCntnts/thtimtCntntsView.do?thtimt_cntnts_sn=214'}],scenarios:[
  q('주머니에 손을 넣고 싶을 때','눈이 온 아침이에요. 손이 시려서 주머니에 손을 넣고 걷고 싶어요.','장갑을 끼고 손을 밖으로 빼서 걸어요','두 손을 주머니에 깊이 넣고 걸어요','손이 주머니에 있으면 넘어질 때 몸을 지키기 어려워요. 장갑을 끼고 손은 빼 두어요.','장갑을 끼는 시늉을 하고 두 손을 몸 옆으로 내어 천천히 걸어요.'),
  q('걸음은 좁고 천천히','학교에 늦을 것 같은데 길에 눈이 얼어 있어요. 휴대전화도 울려요.','휴대전화는 나중에 보고, 걸음을 좁혀 천천히 걸어요','휴대전화를 보면서 큰 걸음으로 뛰어가요','미끄러운 길에서는 걸음을 좁게 하고 앞을 봐야 해요. 늦어도 뛰지 않아요.','발을 바닥에서 조금만 떼며 좁은 걸음으로 다섯 걸음 걸어요.'),
  q('언 길과 돌아가는 길','지름길은 꽁꽁 언 비탈이고, 돌아가는 길은 눈이 치워져 있어요.','조금 멀어도 눈을 치운 길로 돌아가요','언 비탈을 미끄럼 타듯 내려가요','언 길과 비탈은 피해서 돌아가는 것이 안전해요. 재미로 미끄럼을 타지 않아요.','두 길 가운데 안전한 쪽을 손으로 가리키고 그 까닭을 한 문장으로 말해요.'),
 ]},
 'safety-head-bump':{name:'머리를 부딪혔을 때',emoji:'🤕',description:'머리를 부딪히면 바로 멈추고 어른에게 알리고, 그날은 쉬어야 하는 까닭을 배워요.',rules3:['머리를 부딪혔을 때 해야 할 일을 배워요.','상황을 읽고 안전한 선택을 고른 뒤, 어른에게 알리는 말을 해 봐요.','세 상황을 마치면 끝나요. 부딪히는 흉내는 내지 않아요.'],equipment:['상황 카드','안전한 교실 공간'],boundary:'머리를 다쳤는지 학생이 판단하는 연습이 아니에요. 부딪히는 흉내를 내지 않아요. 실제로 머리를 부딪히면 바로 멈추고 선생님과 보건 선생님께 알려요. 위험한 모습이 보이면 119에 도움을 요청해요.',checkedAt:'2027-01-01',sources:[{label:'CDC HEADS UP · 머리를 다쳤을 때 할 일',url:'https://www.cdc.gov/heads-up/response/index.html'},{label:'CDC HEADS UP · 살펴볼 증상',url:'https://www.cdc.gov/heads-up/signs-symptoms/'}],scenarios:[
  q('부딪히면 바로 멈추기','놀이를 하다가 친구와 머리를 부딪혔어요. 조금 어지럽지만 놀이가 재미있어요.','바로 멈추고 선생님께 머리를 부딪혔다고 말해요','괜찮은 척하고 놀이를 계속해요','머리를 부딪히면 겉으로 멀쩡해 보여도 다쳤을 수 있어요. 스스로 판단하지 말고 바로 어른에게 알려요.','멈춤 손짓을 하고 “선생님, 머리를 부딪혔어요”라고 말해요.'),
  q('괜찮아진 것 같아도','머리를 부딪힌 친구가 한 시간 뒤에 “이제 안 아파, 다시 할래”라고 말해요.','오늘은 쉬고, 집에도 알리자고 말해요','안 아프다니까 바로 다시 뛰게 해요','아픈 느낌은 몇 시간이나 며칠 뒤에 나타나기도 해요. 그날은 다시 하지 않고 보호자에게도 꼭 알려요.','친구에게 하듯 “오늘은 쉬자. 집에도 말씀드리자”라고 말해요.'),
  q('바로 119가 필요한 때','머리를 부딪힌 친구가 자꾸 토하고, 말이 어눌하고, 깨워도 잘 일어나지 못해요.','곧바로 어른을 부르고 119에 도움을 요청해요','조용한 곳에 혼자 눕혀 두고 기다려요','되풀이해 토하거나, 점점 더 아프거나, 말이 어눌하거나, 깨우기 어려우면 바로 119 도움이 필요해요. 혼자 두지 않아요.','전화는 걸지 않고 “머리를 부딪혔고 자꾸 토해요. 119를 불러 주세요”라고 또박또박 말해요.'),
 ]},
};
export const isSafetyLessonId=(id:string):id is SafetyLessonId=>(SAFETY_LESSON_IDS as readonly string[]).includes(id);
export interface SafetyLearningRecord {scenario:number;answer:string;mode:'roleplay'|'read'}
export function safetyLessonResult(id:SafetyLessonId,records:SafetyLearningRecord[],seconds:number,scenarioSet:'core'|'alternate'='core'):{amount:number;details:GameResultDetails}|null{
 const spec=SAFETY_LESSONS[id];
 if(records.length!==spec.scenarios.length||!Number.isFinite(seconds)||seconds<0||records.some((r,i)=>r.scenario!==i||r.answer!==spec.scenarios[i].answer||!['roleplay','read'].includes(r.mode)))return null;
 return {amount:records.length*100,details:{learning:{confirmed:records.length,total:spec.scenarios.length,source:'safety'},completion:'complete',participation:records.some(r=>r.mode==='roleplay')?'performed':'observed',totalTime:Math.round(seconds),metrics:{'상황 묶음':scenarioSet==='alternate'?'다른 상황에서 같은 이유 확인':'기본 상황','학습 확인':`${records.length}/3 안전한 선택과 설명 확인`,'학습 방식':records.map((r,i)=>`${i+1}: ${r.mode==='roleplay'?'교실 역할 표현':'읽고 설명 확인'}`).join(' / '),'점수 기준':'안전한 상황 선택과 학습 확인 · 실제 응급처치 역량 평가 아님','시간 범위':'학습 시작부터 확인까지의 경과 시간 · 실제 활동 시간 아님','자료 확인일':spec.checkedAt??'2026-10-22','기록 버전':'안전 학습 v1 · 이전 화면 게임 점수와 직접 비교하지 않아요'}}};
}

// Alternative contexts reuse the reviewed choices, reasons and role-play boundaries.
const ALTERNATE_CONTEXTS:Record<SafetyLessonId,string[]>={
 'cpr-compression-110':['그림 속 체육관 입구에 사람이 쓰러져 있고 이동하는 운반 수레가 보여요.','안전한 곳의 그림 속 사람이 반응하지 않고 정상 호흡도 없어요. 가까이에 어른과 AED가 있어요.','친구가 쉬는 시간에 사람 몸으로 압박을 연습하자고 제안해요.'],
 'aed-defibrillator-pad':['이전에 본 것과 다른 모양의 AED 그림이 등장했어요. 어떤 안내부터 따를까요?','AED가 분석 중이라고 말하는데 옆 사람이 환자에게 손을 대려고 해요.','상황 카드에서 AED가 충격 불필요라고 안내했어요. 다음 도움을 어떻게 연결할까요?'],
 'water-rescue-throw':['물놀이 상황 그림에서 친구가 힘들어하고, 나는 물 밖 안전한 곳에 있어요.','구조 장비를 가져온 어른이 물 밖에서 도와주고 있어요. 어린이는 어떤 역할을 할까요?','구조요원이 사람을 물 밖으로 옮겼고 주변 친구들이 모여 있어요. 어떻게 도울까요?'],
 'heatwave-pm25-shield':['가상 상황: 뜨거운 운동장에서 긴 달리기 놀이를 계획했어요.','가상 상황: 야외 공기 상태가 좋지 않은데 모둠이 밖에서 계속 경기하자고 해요.','가상 상황 카드 속 친구가 더운 곳에서 움직이다 어지럽다고 말했어요.'],
 'rice-treatment-firstaid':['표식 걷기를 하던 그림 속 친구가 발목을 접질려 걷기 어렵다고 말해요.','보건교사가 냉찜질을 준비하며 그림 카드에서 도구를 골라 달라고 해요.','다친 부위의 모양이 변하고 감각도 이상하다는 상황 카드예요. 누구에게 연결할까요.'],
 'safety-playground':['목도리를 길게 두른 친구가 정글짐에 오르려고 해요.','구름다리 앞에 여러 명이 몰려 서로 먼저 하겠다고 해요.','친구가 정글짐 꼭대기에서 아래에 있는 나에게 뛰어내리겠다고 말해요.'],
 'safety-bike':['친구가 새 킥보드를 보여 주며 안전모 없이 한 바퀴만 타 보라고 해요.','킥보드를 타고 학교에 가는데 횡단보도에 사람이 많아요.','자전거를 타고 가는데 휴대전화가 울리고 앞에는 내리막길이 보여요.'],
 'safety-winter':['장갑을 두고 온 날, 계단에 눈이 쌓여 있어요.','쉬는 시간에 운동장으로 나가는데 현관 앞 바닥이 젖어 얼어 있어요.','친구들이 학교 뒤 그늘진 비탈에서 미끄럼을 타자고 불러요.'],
 'safety-head-bump':['철봉 아래에서 놀다가 머리를 쿵 부딪혔는데, 아무도 보지 못했어요.','점심시간에 머리를 부딪힌 친구가 오후 체육 시간에 경기하고 싶다고 해요.','머리를 부딪힌 친구가 점점 더 아프다고 하고, 평소와 다르게 행동해요.'],
};
export function safetyScenarios(id:SafetyLessonId,set:'core'|'alternate'='core'){return SAFETY_LESSONS[id].scenarios.map((scenario,i)=>({...scenario,situation:set==='alternate'?ALTERNATE_CONTEXTS[id][i]:scenario.situation}));}
