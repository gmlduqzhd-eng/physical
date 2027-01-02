/**
 * 화면마다 다르게 쓰던 낱말을 하나로 맞춘 용어 사전.
 * - 묶음 이름: 학생이 하는 것은 모두 '활동'이라 부른다(놀이·게임·원정은 활동 이름 안에서만 쓴다).
 * - 학년: 1~2학년도 '1~2학년군'으로 쓴다(데이터 값 '1~2학년'은 그대로 두고 보여 줄 때만 바꾼다).
 * - 장소: 체육관·다목적실·강당은 '체육관·강당' 하나로 보여 준다.
 */
export const TERMS={activity:'활동',classroom:'교실',gym:'체육관·강당',field:'운동장'} as const;
export const gradeLabel=(grade:string)=>grade==='1~2학년'?'1~2학년군':grade;
const PLACE:Record<string,string>={체육관:TERMS.gym,다목적실:TERMS.gym,강당:TERMS.gym,'좁은 실내 공간':TERMS.classroom};
export const placeLabel=(place:string)=>PLACE[place]??place;
/** 여러 장소 낱말을 보여 줄 이름으로 바꾸고 겹치는 것은 하나만 남긴다. */
export const placeLabels=(places:readonly string[])=>[...new Set(places.map(placeLabel))];

/**
 * 화면 이름. 버튼·뒤로 가기·탭 제목·안내 문구가 같은 화면을 같은 이름으로 부르게 한다.
 * - 학생 묶음은 '모둠'이라고 부른다(팀은 청백 배틀처럼 편을 나눌 때만).
 * - 새 화면 이름이나 링크 이름을 쓸 때는 여기 값을 가져다 쓴다.
 */
export const SCREEN={
 home:'처음 화면',today:'오늘 수업',hub:'활동 찾기',tools:'수업 도구',
 teacher:'모둠 폰 수업',teacherAi:'수업 준비실',lessons:'수업 꾸러미',join:'학생 들어가기',
 records:'우리 반 기록',journey:'수업 도장 지도',week:'여러 차시 계획',term:'학기 계획',sports:'종목 교실',safety:'안전 교실',low:'저학년 놀이터',courses:'단계별 활동',
 expeditions:'대표 원정',together:'공용 화면 수업',print:'인쇄물',checks:'수업 전 확인',more:'쉬는 시간·다른 앱',
 board:'TV 점수판',remote:'모둠 수업 리모컨',funRemote:'휴대폰 리모컨',kiosk:'공용 패드 화면',
 mobile:'모둠 기기',admin:'교사 제어 패널',manual:'이용 안내',studentManual:'학생 이용 안내',
 solo:'혼자 해보기',soloMore:'더 많은 놀이',soloFriends:'움직임 도감',myRecords:'내 기록',extras:'즐겨찾기 · 특별 활동',privacy:'개인정보 안내',angle:'각도 실험실',
} as const;
const SCREEN_BY_PATH:Readonly<Record<string,string>>={
 '/':SCREEN.home,'/start':SCREEN.home,'/today':SCREEN.today,'/hub':SCREEN.hub,'/games':SCREEN.hub,
 '/hub/low':SCREEN.low,'/hub/courses':SCREEN.courses,'/tools':SCREEN.tools,'/teacher':SCREEN.teacher,'/teacher/setup':SCREEN.teacher,'/teacher-ai':SCREEN.teacherAi,'/lessons':SCREEN.lessons,
 '/class-progress':SCREEN.records,'/journey':SCREEN.journey,'/week':SCREEN.week,'/week/term':SCREEN.term,'/sports':SCREEN.sports,'/safety':SCREEN.safety,
 '/expeditions':SCREEN.expeditions,'/together':SCREEN.together,'/print':SCREEN.print,'/checks':SCREEN.checks,'/more':SCREEN.more,
 '/lobby':SCREEN.join,'/join':SCREEN.join,'/fun-remote':SCREEN.funRemote,'/remote':SCREEN.remote,
 '/kiosk':SCREEN.kiosk,'/admin':SCREEN.admin,'/manual':SCREEN.manual,'/manual/student':SCREEN.studentManual,'/solo':SCREEN.solo,'/solo/more':SCREEN.soloMore,'/solo/friends':SCREEN.soloFriends,'/records':SCREEN.myRecords,'/hub/extras':SCREEN.extras,'/privacy':SCREEN.privacy,'/lab/angle':SCREEN.angle,
};
/** 주소의 화면 이름(뒤로 가기 단추 등). 모르는 주소면 undefined. */
export function screenNameFor(path:string):string|undefined{
 const bare=path.split(/[?#]/)[0].replace(/\/+$/,'')||'/';
 return SCREEN_BY_PATH[bare];
}
/** 마지막 낱말만으로는 어디인지 모르는 이름('수업'·'지도'). */
const SHORT_NAME:Readonly<Record<string,string>>={[SCREEN.teacher]:'모둠 폰',[SCREEN.together]:'공용 화면',[SCREEN.journey]:'도장 지도'};
/** 좁은 휴대폰 머리글에 보일 짧은 이름. 늘 원래 이름의 한 부분이라, 보이는 글자로 단추를 부를 수 있다. */
export function shortScreenName(name:string):string{
 const bare=name.replace(/ 돌아가기$/,'').replace(/ (고르기|찾기|해보기)$/,'');
 if(SHORT_NAME[bare])return SHORT_NAME[bare];
 return bare.length>5?bare.split(' ').at(-1)!:bare;
}
