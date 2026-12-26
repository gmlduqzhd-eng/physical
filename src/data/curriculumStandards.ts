// 2022 개정 초등학교 체육과 성취기준 49개(3~4학년군 23개, 5~6학년군 26개)
// 출처: 교육부 고시 제2022-33호 [별책 11] 체육과 교육과정 '나. 성취기준'(10·12·14·17·19·23쪽). 2026-12-26에 고시 PDF와 하나씩 견주어 확인했다.
// - text: 고시 문장 그대로다. 띄어쓰기도 고치지 않는다(예: [4체01-02]는 '체력운동', [6체01-05]는 '체력 운동').
// - knowledge·process·attitude: 같은 고시 '가. 내용 체계' 표(7~9쪽)의 내용 요소를 옮긴 말이다(가운뎃점만 '·'로 적는다). 어느 번호에 붙일지는 앱이 골랐다.
// - subArea: 활동과 맞는 번호를 찾으려고 앱이 붙인 이름이다. 고시 말이 아니므로 화면에 내놓지 않는다.

export interface CurriculumStandard {
  code: string;
  gradeGroup: '3~4학년군' | '5~6학년군';
  domain: '운동' | '스포츠' | '표현';
  subArea: string;
  text: string;
  knowledge: string;
  process: string;
  attitude: string;
}

export interface LowGradeTheme {
  theme: string;
  keywords: string[];
  description: string;
}

// ─── 1~2학년 즐거운 생활 연계 신체활동 테마 ───
export const LOW_GRADE_THEMES: LowGradeTheme[] = [
  { theme: '놀이 중심 신체활동', keywords: ['놀이','재미','즐거움'], description: '다양한 놀이를 통해 신체활동의 즐거움을 경험한다.' },
  { theme: '기본 움직임 탐색', keywords: ['이동','비이동','걷기','뛰기','구르기'], description: '걷기, 달리기, 뛰기 등 기본 이동 움직임을 탐색한다.' },
  { theme: '신체 인식과 조절', keywords: ['신체부위','균형','조절'], description: '자신의 신체 부위를 알고 움직임을 조절한다.' },
  { theme: '친구와 함께하기', keywords: ['협동','함께','친구','짝'], description: '친구와 함께 움직이며 어울리는 즐거움을 느낀다.' },
  { theme: '안전하게 움직이기', keywords: ['안전','규칙','약속'], description: '안전 약속을 지키며 즐겁게 활동한다.' },
  { theme: '느낌과 생각을 몸으로 표현하기', keywords: ['표현','흉내','모방','감정'], description: '느낌과 생각을 자유롭게 몸으로 표현한다.' },
  { theme: '리듬에 맞추어 움직이기', keywords: ['리듬','음악','박자','노래'], description: '음악과 리듬에 맞추어 신나게 몸을 움직인다.' },
  { theme: '자연 속 신체놀이', keywords: ['자연','야외','생태','탐험'], description: '자연 환경에서 다양한 신체놀이를 경험한다.' },
];

// ─── 3~4학년군 성취기준 ───
export const STANDARDS_3_4: CurriculumStandard[] = [
  // 운동 영역
  { code: '[4체01-01]', gradeGroup: '3~4학년군', domain: '운동', subArea: '운동과 체력의 관계', text: '운동과 체력의 의미를 이해하고 관계를 파악한다.', knowledge: '운동과 체력', process: '운동과 체력의 관계 파악하기', attitude: '운동 및 건강에 관한 관심' },
  { code: '[4체01-02]', gradeGroup: '3~4학년군', domain: '운동', subArea: '기본 체력운동', text: '기본 체력운동의 방법과 절차를 익히며 자신의 수준에 맞는 운동을 시도한다.', knowledge: '기본 체력운동 방법', process: '기본 체력 운동 시도하기', attitude: '운동 및 건강에 관한 관심' },
  { code: '[4체01-03]', gradeGroup: '3~4학년군', domain: '운동', subArea: '운동과 건강의 관계', text: '운동과 건강의 의미를 이해하고 관계를 파악한다.', knowledge: '운동과 건강', process: '운동과 건강의 관계 파악하기', attitude: '운동 및 건강에 관한 관심' },
  { code: '[4체01-04]', gradeGroup: '3~4학년군', domain: '운동', subArea: '바른 생활 습관', text: '건강을 위한 바른 생활 습관을 이해하고 생활 속에서 규칙적으로 실천한다.', knowledge: '건강한 생활 습관', process: '건강한 생활 습관 시도하기', attitude: '운동 및 건강 습관 실천 의지' },
  { code: '[4체01-05]', gradeGroup: '3~4학년군', domain: '운동', subArea: '신체특징과 운동계획', text: '자신의 신체적 특징을 긍정적으로 인식하고 운동 계획을 세워 안전하게 활동한다.', knowledge: '기본 체력운동 방법', process: '안전하게 활동하기', attitude: '긍정적 신체 인식' },
  { code: '[4체01-06]', gradeGroup: '3~4학년군', domain: '운동', subArea: '운동 습관 실천', text: '운동과 건강한 생활 습관 형성에 관심을 갖고 적극적으로 실천한다.', knowledge: '건강한 생활 습관', process: '건강한 생활 습관 시도하기', attitude: '운동 및 건강 습관 실천 의지' },
  // 스포츠 영역
  { code: '[4체02-01]', gradeGroup: '3~4학년군', domain: '스포츠', subArea: '스포츠의 의미와 유형', text: '스포츠의 의미와 유형을 파악한다.', knowledge: '스포츠와 움직임 기술', process: '스포츠의 의미와 유형 이해하기', attitude: '스포츠 활동 참여의 적극성' },
  { code: '[4체02-02]', gradeGroup: '3~4학년군', domain: '스포츠', subArea: '기본 움직임의 의미와 종류', text: '기본 움직임 기술의 의미와 종류를 이해하고 스포츠와의 관계를 파악한다.', knowledge: '스포츠와 움직임 기술', process: '기본 움직임 기술과 스포츠의 관계 파악하기', attitude: '움직임 수행의 자신감과 적극성' },
  { code: '[4체02-03]', gradeGroup: '3~4학년군', domain: '스포츠', subArea: '움직임 요소와 기본 기술', text: '움직임 요소에 따른 기본 움직임 기술의 수행 방법을 파악하고 시도한다.', knowledge: '기본 움직임 기술의 종류와 수행 방법', process: '기본 움직임 기술의 종류 파악하고 시도하기', attitude: '움직임 수행의 자신감과 적극성' },
  { code: '[4체02-04]', gradeGroup: '3~4학년군', domain: '스포츠', subArea: '복합 움직임', text: '기본 움직임 기술을 연결한 복합적인 움직임 기술을 파악하고 시도한다.', knowledge: '기본 움직임 기술의 종류와 수행 방법', process: '기본 움직임 기술의 종류 파악하고 시도하기', attitude: '움직임 수행의 자신감과 적극성' },
  { code: '[4체02-05]', gradeGroup: '3~4학년군', domain: '스포츠', subArea: '기술형 기본 움직임', text: '기술형 스포츠에 적합한 기본 움직임 기술을 파악하고 시도한다.', knowledge: '스포츠에서의 기본 움직임 기술 수행 방법', process: '스포츠 유형별 움직임 기술 시도하기', attitude: '움직임 수행의 자신감과 적극성' },
  { code: '[4체02-06]', gradeGroup: '3~4학년군', domain: '스포츠', subArea: '전략형 기본 움직임', text: '전략형 스포츠에 적합한 기본 움직임 기술을 파악하고 시도한다.', knowledge: '스포츠에서의 기본 움직임 기술 수행 방법', process: '스포츠 유형별 움직임 기술 시도하기', attitude: '움직임 수행의 자신감과 적극성' },
  { code: '[4체02-07]', gradeGroup: '3~4학년군', domain: '스포츠', subArea: '생태형 기본 움직임', text: '생태형 스포츠에 적합한 기본 움직임 기술을 파악하고 시도한다.', knowledge: '스포츠에서의 기본 움직임 기술 수행 방법', process: '스포츠 유형별 움직임 기술 시도하기', attitude: '움직임 수행의 자신감과 적극성' },
  { code: '[4체02-08]', gradeGroup: '3~4학년군', domain: '스포츠', subArea: '자신감과 적극성', text: '움직임 기술 수행에 자신감을 갖고 적극적으로 시도한다.', knowledge: '기본 움직임 기술의 종류와 수행 방법', process: '스포츠 유형별 움직임 기술 시도하기', attitude: '움직임 수행의 자신감과 적극성' },
  { code: '[4체02-09]', gradeGroup: '3~4학년군', domain: '스포츠', subArea: '게임 규칙과 최선', text: '게임 활동에 최선을 다하고 규칙을 지킨다.', knowledge: '스포츠에서의 기본 움직임 기술 수행 방법', process: '스포츠 유형별 움직임 기술 시도하기', attitude: '게임 규칙 준수' },
  { code: '[4체02-10]', gradeGroup: '3~4학년군', domain: '스포츠', subArea: '열린 태도와 안전', text: '다양한 스포츠 환경에 개방적인 태도를 갖고 적극적이고 안전하게 스포츠 활동에 참여한다.', knowledge: '스포츠와 움직임 기술', process: '안전하게 움직이기', attitude: '스포츠 환경에 대한 개방성' },
  // 표현 영역
  { code: '[4체03-01]', gradeGroup: '3~4학년군', domain: '표현', subArea: '표현 활동의 의미', text: '표현 활동의 의미와 기본 움직임 기술과의 관계를 파악한다.', knowledge: '표현 활동과 움직임 기술', process: '표현 활동의 움직임 기술 파악하고 시도하기', attitude: '움직임 표현에 대한 호기심' },
  { code: '[4체03-02]', gradeGroup: '3~4학년군', domain: '표현', subArea: '움직임 요소 표현', text: '움직임 요소에 따른 기본 움직임 기술의 표현 방법을 파악하고 시도한다.', knowledge: '기본 움직임 기술의 표현 방법', process: '표현 활동의 움직임 기술 파악하고 시도하기', attitude: '움직임 표현에 대한 호기심' },
  { code: '[4체03-03]', gradeGroup: '3~4학년군', domain: '표현', subArea: '모방 표현', text: '기본 움직임 기술을 활용하여 사물이나 자연을 모방하여 표현한다.', knowledge: '기본 움직임 기술의 표현 방법', process: '다양한 방법으로 움직임 기술 표현하기', attitude: '움직임 표현에 대한 호기심' },
  { code: '[4체03-04]', gradeGroup: '3~4학년군', domain: '표현', subArea: '느낌과 생각 표현', text: '기본 움직임 기술을 활용하여 느낌이나 생각을 표현한다.', knowledge: '기본 움직임 기술의 표현 방법', process: '다양한 방법으로 움직임 기술 표현하기', attitude: '움직임 표현에 대한 감수성' },
  { code: '[4체03-05]', gradeGroup: '3~4학년군', domain: '표현', subArea: '리듬 표현', text: '기본 움직임 기술을 리듬에 맞춰 표현한다.', knowledge: '기본 움직임 기술의 표현 방법', process: '다양한 방법으로 움직임 기술 표현하기', attitude: '움직임 표현에 대한 호기심' },
  { code: '[4체03-06]', gradeGroup: '3~4학년군', domain: '표현', subArea: '도구 활용 표현', text: '기본 움직임 기술을 도구를 활용하여 표현한다.', knowledge: '기본 움직임 기술의 표현 방법', process: '다양한 방법으로 움직임 기술 표현하기', attitude: '움직임 표현에 대한 호기심' },
  { code: '[4체03-07]', gradeGroup: '3~4학년군', domain: '표현', subArea: '감상과 감수성', text: '움직임의 심미적 표현에 대한 호기심과 감수성을 나타낸다.', knowledge: '표현 활동과 움직임 기술', process: '다양한 방법으로 움직임 기술 표현하기', attitude: '움직임 표현에 대한 감수성' },
];

// ─── 5~6학년군 성취기준 ───
export const STANDARDS_5_6: CurriculumStandard[] = [
  // 운동 영역
  { code: '[6체01-01]', gradeGroup: '5~6학년군', domain: '운동', subArea: '체력 요소 탐색', text: '건강 체력과 운동 체력의 의미와 요소를 파악하고 다양한 운동 방법을 탐색한다.', knowledge: '건강 체력과 운동 체력', process: '건강 체력과 운동 체력의 의미와 요소 파악하기', attitude: '체력 운동 참여의 근면성' },
  { code: '[6체01-02]', gradeGroup: '5~6학년군', domain: '운동', subArea: '측정과 수준별 운동', text: '건강 체력과 운동 체력을 측정하고 자신의 체력 수준에 맞는 운동을 시도한다.', knowledge: '체력 종류별 운동 방법', process: '체력을 측정하고 다양한 운동 시도하기', attitude: '체력 증진을 위한 끈기' },
  { code: '[6체01-03]', gradeGroup: '5~6학년군', domain: '운동', subArea: '성장 발달', text: '성장 발달의 의미와 특성을 이해하고 운동과의 관계를 파악한다.', knowledge: '운동과 성장 발달', process: '운동과 성장 발달의 관계 파악하기', attitude: '성장 발달의 차이 공감' },
  { code: '[6체01-04]', gradeGroup: '5~6학년군', domain: '운동', subArea: '건강하고 안전한 생활', text: '운동 및 생활 속 위험 상황, 성장 발달을 저해하는 생활 방식의 문제점을 파악하고 예방 및 대처 방법을 익혀 안전하게 활동한다.', knowledge: '안전한 생활 습관', process: '운동과 생활 속 안전사고 예방 방법 탐색하며 대처하기', attitude: '안전사고에서의 침착성' },
  { code: '[6체01-05]', gradeGroup: '5~6학년군', domain: '운동', subArea: '체력 운동 실천', text: '체력 운동을 끈기 있게 규칙적으로 수행한다.', knowledge: '체력 종류별 운동 방법', process: '체력을 측정하고 다양한 운동 시도하기', attitude: '체력 증진을 위한 끈기' },
  { code: '[6체01-06]', gradeGroup: '5~6학년군', domain: '운동', subArea: '성장 차이 공감과 침착한 대처', text: '성장과 발달 과정에서 나타나는 신체적, 정서적, 사회적 특성과 차이를 공감하고 위험 상황에 침착하게 대처한다.', knowledge: '운동과 성장 발달', process: '운동과 생활 속 안전사고 예방 방법 탐색하며 대처하기', attitude: '성장 발달의 차이 공감' },
  // 스포츠 영역
  { code: '[6체02-01]', gradeGroup: '5~6학년군', domain: '스포츠', subArea: '기술형 의미와 유형', text: '기술형 스포츠의 의미와 유형을 파악한다.', knowledge: '기술형·전략형·생태형 스포츠의 유형', process: '기술형·전략형·생태형 스포츠의 유형 파악하기', attitude: '목표 달성 의지' },
  { code: '[6체02-02]', gradeGroup: '5~6학년군', domain: '스포츠', subArea: '기술형 기본 기능', text: '기술형 스포츠 유형별로 기본 움직임 기술을 응용한 기본 기능을 파악하고 수행한다.', knowledge: '기술형·전략형·생태형 스포츠의 유형별 움직임 기술 응용 방법', process: '기술형·전략형·생태형 스포츠의 유형별 움직임 기술 응용 방법 활용하기', attitude: '목표 달성 의지' },
  { code: '[6체02-03]', gradeGroup: '5~6학년군', domain: '스포츠', subArea: '기술형 활동 방법', text: '기술형 스포츠 유형별 활동 방법을 파악하고 기본 전략을 게임 활동에서 수행한다.', knowledge: '기술형·전략형·생태형 스포츠의 활동 방법과 기본 전략', process: '기술형·전략형·생태형 스포츠의 기본 전략 적용하기', attitude: '목표 달성 의지' },
  { code: '[6체02-04]', gradeGroup: '5~6학년군', domain: '스포츠', subArea: '전략형 의미와 유형', text: '전략형 스포츠의 의미와 유형을 파악한다.', knowledge: '기술형·전략형·생태형 스포츠의 유형', process: '기술형·전략형·생태형 스포츠의 유형 파악하기', attitude: '팀원과의 협력' },
  { code: '[6체02-05]', gradeGroup: '5~6학년군', domain: '스포츠', subArea: '전략형 기본 기능', text: '전략형 스포츠 유형별로 기본 움직임 기술을 응용한 기본 기능을 파악하고 수행한다.', knowledge: '기술형·전략형·생태형 스포츠의 유형별 움직임 기술 응용 방법', process: '기술형·전략형·생태형 스포츠의 유형별 움직임 기술 응용 방법 활용하기', attitude: '팀원과의 협력' },
  { code: '[6체02-06]', gradeGroup: '5~6학년군', domain: '스포츠', subArea: '전략형 활동 방법', text: '전략형 스포츠 유형별 활동 방법을 파악하고 기본 전략을 게임 활동에서 수행한다.', knowledge: '기술형·전략형·생태형 스포츠의 활동 방법과 기본 전략', process: '기술형·전략형·생태형 스포츠의 기본 전략 적용하기', attitude: '팀원과의 협력' },
  { code: '[6체02-07]', gradeGroup: '5~6학년군', domain: '스포츠', subArea: '생태형 의미와 유형', text: '생태형 스포츠의 의미와 유형을 파악한다.', knowledge: '기술형·전략형·생태형 스포츠의 유형', process: '기술형·전략형·생태형 스포츠의 유형 파악하기', attitude: '스포츠 환경을 아끼는 태도' },
  { code: '[6체02-08]', gradeGroup: '5~6학년군', domain: '스포츠', subArea: '생태형 기본 기능', text: '생태형 스포츠 유형별로 기본 움직임 기술을 응용한 기본 기능을 파악하고 수행한다.', knowledge: '기술형·전략형·생태형 스포츠의 유형별 움직임 기술 응용 방법', process: '기술형·전략형·생태형 스포츠의 유형별 움직임 기술 응용 방법 활용하기', attitude: '스포츠 환경을 아끼는 태도' },
  { code: '[6체02-09]', gradeGroup: '5~6학년군', domain: '스포츠', subArea: '생태형 활동 방법', text: '생태형 스포츠 유형별 활동 방법을 파악하고 기본 전략을 게임 활동에서 수행한다.', knowledge: '기술형·전략형·생태형 스포츠의 활동 방법과 기본 전략', process: '기술형·전략형·생태형 스포츠의 기본 전략 적용하기', attitude: '스포츠 환경을 아끼는 태도' },
  { code: '[6체02-10]', gradeGroup: '5~6학년군', domain: '스포츠', subArea: '의지와 인정', text: '스포츠 활동에 참여하며 목표를 달성하기 위한 의지를 실천하고 상대의 기술을 인정한다.', knowledge: '기술형·전략형·생태형 스포츠의 활동 방법과 기본 전략', process: '기술형·전략형·생태형 스포츠의 기본 전략 적용하기', attitude: '목표 달성 의지' },
  { code: '[6체02-11]', gradeGroup: '5~6학년군', domain: '스포츠', subArea: '협력과 배려', text: '스포츠 활동에 참여하며 팀원과 협력하고 구성원을 배려한다.', knowledge: '기술형·전략형·생태형 스포츠의 활동 방법과 기본 전략', process: '기술형·전략형·생태형 스포츠의 기본 전략 적용하기', attitude: '팀원과의 협력' },
  { code: '[6체02-12]', gradeGroup: '5~6학년군', domain: '스포츠', subArea: '환경을 아끼는 태도', text: '스포츠 활동에 참여하며 환경을 아끼고 감사하는 태도를 실천한다.', knowledge: '기술형·전략형·생태형 스포츠의 활동 방법과 기본 전략', process: '안전하게 활동하기', attitude: '스포츠 환경을 아끼는 태도' },
  // 표현 영역
  { code: '[6체03-01]', gradeGroup: '5~6학년군', domain: '표현', subArea: '표현 활동의 의미와 유형', text: '표현 활동의 의미와 유형을 파악한다.', knowledge: '표현 활동의 유형', process: '표현 활동의 유형 파악하기', attitude: '다양한 표현 활동 유형에 대한 수용적 태도' },
  { code: '[6체03-02]', gradeGroup: '5~6학년군', domain: '표현', subArea: '스포츠 표현 기본 동작', text: '스포츠 표현에서 움직임 기술을 응용한 기본 동작을 파악하고 표현한다.', knowledge: '표현 활동의 유형별 움직임 기술 응용 방법', process: '표현 활동의 유형별 움직임 기술 응용 방법 활용하기', attitude: '움직임 표현의 심미성 추구' },
  { code: '[6체03-03]', gradeGroup: '5~6학년군', domain: '표현', subArea: '스포츠 표현 작품 구성', text: '스포츠 표현의 기본 동작을 다양하게 구성하여 발표하고 감상한다.', knowledge: '표현 활동의 유형별 움직임 기술 구성', process: '표현 활동의 유형별 움직임 기술 구성하고 발표하기', attitude: '움직임 표현의 심미성 추구' },
  { code: '[6체03-04]', gradeGroup: '5~6학년군', domain: '표현', subArea: '전통 표현 기본 동작', text: '전통 표현에서 움직임 기술을 응용한 기본 동작을 파악하고 표현한다.', knowledge: '표현 활동의 유형별 움직임 기술 응용 방법', process: '표현 활동의 유형별 움직임 기술 응용 방법 활용하기', attitude: '다양한 표현 활동 유형에 대한 수용적 태도' },
  { code: '[6체03-05]', gradeGroup: '5~6학년군', domain: '표현', subArea: '전통 표현 작품 구성', text: '전통 표현의 기본 동작을 다양하게 구성하여 발표하고 감상한다.', knowledge: '표현 활동의 유형별 움직임 기술 구성', process: '표현 활동의 유형별 움직임 기술 구성하고 발표하기', attitude: '다양한 표현 활동 유형에 대한 수용적 태도' },
  { code: '[6체03-06]', gradeGroup: '5~6학년군', domain: '표현', subArea: '현대 표현 기본 동작', text: '현대 표현에서 움직임 기술을 응용한 기본 동작을 파악하고 표현한다.', knowledge: '표현 활동의 유형별 움직임 기술 응용 방법', process: '표현 활동의 유형별 움직임 기술 응용 방법 활용하기', attitude: '움직임 표현의 심미성 추구' },
  { code: '[6체03-07]', gradeGroup: '5~6학년군', domain: '표현', subArea: '현대 표현 창작 작품 구성', text: '현대 표현의 기본 동작을 다양하게 구성하여 발표하고 감상한다.', knowledge: '표현 활동의 유형별 움직임 기술 구성', process: '표현 활동의 유형별 움직임 기술 구성하고 발표하기', attitude: '움직임 표현의 심미성 추구' },
  { code: '[6체03-08]', gradeGroup: '5~6학년군', domain: '표현', subArea: '표현의 아름다움', text: '다양한 표현 활동 유형을 수용하고, 움직임 표현의 아름다움을 추구한다.', knowledge: '표현 활동의 유형', process: '표현 활동의 유형별 움직임 기술 응용 방법 활용하기', attitude: '다양한 표현 활동 유형에 대한 수용적 태도' },
];

// ─── 전체 성취기준 목록 ───
export const ALL_STANDARDS = [...STANDARDS_3_4, ...STANDARDS_5_6];
const TEXT_BY_CODE = new Map(ALL_STANDARDS.map(s => [s.code, s.text]));
/** 번호의 고시 문장. 번호가 아직 없는 활동이면 빈 글자. */
export const standardText = (code: string) => TEXT_BY_CODE.get(code) ?? '';
/** 추천한 번호 옆에 한 번 적는 말. 문장은 고시 그대로지만 활동에 맞는 번호인지는 선생님이 정한다. */
export const STANDARD_CHECK_NOTE = '번호는 앱이 추천한 것이에요. 수업 전에 고시 원문을 확인하세요.';

// ─── 핵심 역량 ───
export const CORE_COMPETENCIES = [
  { name: '움직임 수행 역량', description: '다양한 움직임을 이해하고 효과적으로 수행하는 능력' },
  { name: '건강 관리 역량', description: '건강한 생활 습관을 형성하고 지속적으로 관리하는 능력' },
  { name: '신체활동 문화 향유 역량', description: '신체활동의 가치를 인식하고 문화적으로 향유하는 능력' },
];

// 교육과정 영역 도메인별 성취기준 검색
export function findStandards(gradeGroup: '3~4학년군' | '5~6학년군', domain?: '운동' | '스포츠' | '표현'): CurriculumStandard[] {
  const pool = gradeGroup === '3~4학년군' ? STANDARDS_3_4 : STANDARDS_5_6;
  if (!domain) return pool;
  return pool.filter(s => s.domain === domain);
}
