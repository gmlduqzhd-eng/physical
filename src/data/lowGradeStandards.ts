/**
 * 1~2학년 '즐거운 생활' 성취기준 가운데 몸으로 하는 놀이와 가까운 것(2026-12-31 정리).
 * 문장은 공개된 정리 자료 두 곳이 서로 같은 것을 확인했지만, 교육부 고시(제2022-33호 통합교과) 원문과는 아직 견주지 못했다.
 * 그래서 그 전까지는 선생님 안내와 지도안 어디에도 보이지 않는다. 원문과 견주고 나면 LOW_STANDARDS_CHECKED를 true로 바꾼다.
 * 2028년에 1~2학년 교과가 바뀌면 이 파일과 textbookUnits.ts의 주제책 자료만 바꾸면 된다.
 */
export interface LowGradeStandard {code:string;text:string}
export const LOW_STANDARDS_CHECKED:boolean=false;
export const LOW_GRADE_STANDARDS:readonly LowGradeStandard[]=[
 {code:'[2즐01-01]',text:'즐겁게 놀이하며, 건강하고 안전하게 생활한다.'},
 {code:'[2즐01-02]',text:'놀이하며 내 몸의 움직임이나 감각을 느낀다.'},
 {code:'[2즐02-02]',text:'우리나라의 문화 예술을 즐긴다.'},
 {code:'[2즐02-03]',text:'다른 나라의 문화 예술을 체험한다.'},
 {code:'[2즐03-01]',text:'하루를 건강하고 활기차게 지낸다.'},
 {code:'[2즐03-02]',text:'자연의 변화를 느끼며 놀이한다.'},
 {code:'[2즐04-02]',text:'자유롭게 상상하며 놀이한다.'},
 {code:'[2즐04-03]',text:'생각이나 느낌을 살려 전시나 공연 활동을 한다.'},
];
export const LOW_STANDARD_NOTE='번호는 앱이 추천한 것이에요. 수업에 맞는지 확인하세요.';
