/**
 * 신호 문구 → 동작 그림.
 * 글만 보고는 무엇을 할지 모르는 단계가 많아(2026-12 점검), 큰 신호 옆에 막대 사람(앞에서 본 모습)이나
 * 발자국(내 발을 내려다본 모습) 그림을 붙인다. 그림이 틀리면 글보다 더 헷갈리므로, 뜻이 분명한 신호에만 그림을 붙이고
 * 나머지는 NO_FIGURE에 까닭과 함께 적는다(테스트가 모든 신호가 둘 중 하나에 들어가는지 확인한다).
 * 오른쪽·왼쪽은 학생이 그림을 등 뒤에서 보듯 그린다(그림의 오른쪽 = 내 오른쪽).
 */
import {deskCue,type SeatAct,type SeatThing} from './deskBallQuests.js';
export type BodyPose='stand'|'armsUp'|'armsSide'|'armsHalf'|'armsFront'|'armsDown'|'handsChest'|'clap'|'kneeTap'|'march'|'oneLeg'|'squat'|'star'|'narrow'|'freeze'|'wave'|'waveLeft'|'point'|'pointLeft'|'armsRight'|'armsLeft'|'heart'|'roof'|'surprise'|'chick'|'hold'|'thumb'|'bow'|'tilt';
export type FigureMark='circle'|'zigzag'|'wave'|'roll'|'tap'|'grow'|'shrink'|'hook'|'look'|'updown';
export type FeetPose='together'|'wide'|'rightFront'|'leftFront'|'walk'|'narrowWalk'|'stepForward'|'stepBack'|'stepSide'|'stepOut'|'weightFront'|'weightBack'|'weightCenter';
export type HeelPose='bothUp'|'bothDown'|'rightUp'|'leftUp';
export type FootPath='semicircle'|'circle'|'frontSide';
export type MoveFigure=
 |{kind:'body';pose:BodyPose;mark?:FigureMark;/** 신호에 오른·왼이 적혀 있을 때만 그림 아래에 쪽을 적는다. */side?:'R'|'L'}
 |{kind:'feet';feet:FeetPose}
 |{kind:'heel';heel:HeelPose}
 |{kind:'path';foot:'R'|'L';path:FootPath}
 |{/** 책상에 앉은 옆모습(풍선·콩주머니·종이공). */kind:'seat';act:SeatAct;thing:SeatThing};
export interface FigurePart {label:string;figure:MoveFigure}

const body=(pose:BodyPose,mark?:FigureMark):MoveFigure=>mark?{kind:'body',pose,mark}:{kind:'body',pose};
const sided=(pose:BodyPose,side:'R'|'L'):MoveFigure=>({kind:'body',pose,side});
const feet=(f:FeetPose):MoveFigure=>({kind:'feet',feet:f});
const heel=(h:HeelPose):MoveFigure=>({kind:'heel',heel:h});
const path=(foot:'R'|'L',p:FootPath):MoveFigure=>({kind:'path',foot,path:p});

/** 낱말 규칙으로는 뜻이 갈리는 신호. 먼저 본다. */
const EXACT:Readonly<Record<string,MoveFigure>>={
 '팔은 높게 + 손은 모아':body('roof'),'팔은 높게 + 손은 옆으로':body('armsUp'),'팔은 가운데 + 손은 위로':body('armsFront'),'팔은 낮게 + 손은 앞으로':body('armsDown'),'팔은 높게!':body('armsUp'),
 '좁게!':body('narrow'),'넓게!':body('star'),'편하게!':feet('walk'),'크게! 팔 쭉':body('armsSide'),'작게!':body('handsChest','tap'),
 '점점 크게!':body('armsHalf','grow'),'점점 작게!':body('armsSide','shrink'),
 '천천히 내리기':heel('bothDown'),'하나 둘 셋, 천천히 내리기':heel('bothDown'),
 '맑음 ☀ 팔 동그랗게':body('heart'),'구름 ☁ 팔 둥실':body('armsHalf','wave'),'바람 🌬 팔 흔들기':body('armsUp','wave'),
 '둘레 보기: 두 팔로 큰 원':body('armsSide','circle'),'양팔 쭉 펴서 둘러보기':body('armsSide','look'),
 '모자를 잡아 다시 써요':body('roof'),'몸을 작게 해 문을 지나가요':body('squat'),'두 팔 벌려 집에 도착':body('armsSide'),'짠! 기뻐해요 (보통 속도)':body('armsUp'),
 '문을 밀어요 (느리게)':body('armsFront'),'문 손잡이를 잡아요 (느리게)':body('armsFront'),'짝이 받아 날려 보내요':body('armsUp'),'상자를 열어요 (느리게)':body('armsHalf'),'선물 상자를 봐요 (느리게)':body('hold'),
 '멀리 친구를 봐요 (느리게)':body('stand','look'),'두리번두리번 길을 찾아요':body('stand','look'),'멈춰서 둘레 보기':body('stand','look'),'짝 쪽을 보기':body('stand','look'),
 '하늘 새: 가장자리에서 응원':body('armsUp'),'알: 두 손을 동그랗게 모으고 걷기':body('hold'),'병아리: 팔꿈치 날개로 걷기':body('chick'),'닭: 팔을 펴고 무릎 올려 걷기':body('march'),
 '거북이 등껍질 5초':body('squat'),'밥 먹을 시간! 얼음':body('freeze'),
 '쉼표 , 잠깐 쉬기':body('stand'),'쉼표 , 잠깐 쉬었다 걷기':feet('walk'),'쉼표: 잠깐 쉬었다 걷기':feet('walk'),
 '팔 위아래로 쿵쿵':body('armsUp','updown'),'손만 움직이기':body('handsChest','tap'),'발은 그대로!':feet('together'),'걷기만!':feet('walk'),
 '내 길을 손으로 가리키기':body('point'),'팔로 나무 모양':body('armsUp'),'팔로 집 모양':body('roof'),'팔로 별 만들기':body('star'),'팔로 하트 만들기':body('heart'),
 '처음 자리로 돌아오기':feet('stepBack'),'뒤로 두 걸음 돌아오기':feet('stepBack'),'가운데로 돌아오기':feet('weightCenter'),'편한 곳에서 멈추기':feet('weightCenter'),'발바닥 가운데 느끼기':feet('weightCenter'),
 '몸을 살짝 앞으로':feet('weightFront'),'살짝 앞으로':feet('weightFront'),'몸을 살짝 뒤로':feet('weightBack'),'살짝 뒤로':feet('weightBack'),
 '짝 팔 보기':body('stand','look'),
 '팔과 발 함께!':body('march'),'팔만! 팔 뻗기':body('armsSide'),'발만! 제자리 걸음':body('march'),
 '멈춰서 짠!':body('armsUp'),
};

type Rule=[RegExp,MoveFigure];
/** 위에서부터 먼저 맞는 규칙을 쓴다(구체적인 것을 앞에). */
const RULES:readonly Rule[]=[
 // 발끝으로 그리기(016)
 [/오른발 끝으로 반원/,path('R','semicircle')],[/왼발 끝으로 반원/,path('L','semicircle')],
 [/오른발 끝으로 앞 → 옆/,path('R','frontSide')],[/왼발 끝으로 앞 → 옆/,path('L','frontSide')],
 [/오른발 끝으로 동그라미|발끝으로 동그라미/,path('R','circle')],[/왼발 끝으로 동그라미/,path('L','circle')],
 // 뒤꿈치(018)
 [/오른발 뒤꿈치/,heel('rightUp')],[/왼발 뒤꿈치/,heel('leftUp')],[/뒤꿈치/,heel('bothUp')],
 // 발 모양(015)
 [/오른발 살짝 앞/,feet('rightFront')],[/왼발 살짝 앞/,feet('leftFront')],
 [/두 발 나란히|두 발 모으기|두 발 바닥에|두 발로 편히 서기|^발 모으기|편안히 서기|편히 서기/,feet('together')],
 [/발 넓게|발 벌려/,body('star')],
 // 걸음
 [/옆으로 한 걸음/,feet('stepSide')],[/앞으로 한 걸음, 돌아오기|두 걸음 갔다/,feet('stepOut')],
 [/발 붙여 좁게 걷기|좁게 걷기/,feet('narrowWalk')],
 [/제자리 (한|두) 걸음/,body('march')],
 [/(한|두|세) 걸음$|두 걸음 나가기|앞으로 한 걸음|한 발 앞으로/,feet('stepForward')],
 [/무릎 올려 걷기|제자리 걸음|제자리 콩|콩콩|발 디딤|작은 걸음|발 작게|발 천천히|걸음 콩|제자리 (한|두) 걸음/,body('march')],
 [/걷기|걸어|걸음|돌아가요|앞줄로|출발선/,feet('walk')],
 // 몸 전체
 [/한 발 서기/,body('oneLeg')],[/무릎 굽혔다|몸을 작게|웅크/,body('squat')],[/무릎 (손뼉|치기)/,body('kneeTap')],
 [/좁게! 팔 모아|팔 모아, 발 모아|팔 모으기/,body('narrow')],[/넓게! 팔 쫙, 발 벌려|별 모양|팔 벌려 별|끝 자세 별/,body('star')],
 [/하트/,body('heart')],[/V!?$|두 팔 위로 V/,body('armsUp')],
 [/고개 숙여 인사/,body('bow')],[/고개 갸웃/,body('tilt')],[/깜짝/,body('surprise')],[/엄지 척/,body('thumb')],
 [/갈고리/,body('wave','hook')],[/쿵쿵/,body('armsUp','updown')],[/어깨 돌리기|빙글|팔 돌리기/,body('armsHalf','roll')],
 [/동그라미 → 지그재그|지그재그 → 동그라미/,body('point','circle')],
 [/팔 높이 동그라미/,body('armsUp','circle')],[/팔 가운데 동그라미/,body('armsFront','circle')],[/동그라미/,body('point','circle')],
 [/팔 낮게 지그재그/,body('armsDown','zigzag')],[/지그재그/,body('point','zigzag')],
 [/손끝 물결|손목 물결|작은 손 파도|작은 물결|조금 작게 팔 물결|작은 팔 물결/,body('armsHalf','wave')],[/물결|파도/,body('armsSide','wave')],
 [/손끝만 톡톡|손만 톡톡/,body('handsChest','tap')],
 [/오른쪽 앞 가리키기/,sided('point','R')],[/왼쪽 앞 가리키기/,sided('pointLeft','L')],[/가리키/,body('point')],
 [/팔 오른쪽으로/,sided('armsRight','R')],[/팔 왼쪽으로/,sided('armsLeft','L')],
 [/오른손 펴기/,sided('wave','R')],[/왼손 펴기/,sided('waveLeft','L')],
 [/손뼉|박수/,body('clap')],
 [/손 흔들|인사/,body('wave')],
 [/(안아요|담아요|물건 모양|그릇|후후|날려 보내)/,body('hold')],[/손 내밀|건네/,body('armsFront')],
 [/얼음|꼼짝/,body('freeze')],
 [/작게 팔 펴기|팔 반만|작게 손|손짓의 크기|알맞은 크기로/,body('armsHalf')],
 [/손바닥 아래로|숨 내쉬며 팔 내리기/,body('armsDown')],
 [/손바닥 펴|준비 손바닥|손 펴기|손바닥 앞으로/,body('armsFront')],
 [/손 모으|손바닥 모으기|양손 모으기|손 가슴 앞|손 모아/,body('handsChest')],
 [/손 (위로|머리 위로|높게|번쩍)|팔 (위로|올리기|높게)|두 손 번쩍/,body('armsUp')],
 [/손 가운데|팔 가운데|팔 앞으로/,body('armsFront')],
 [/손 (아래로|낮게|낮추기|내리)|팔 (아래로|낮게|내리)/,body('armsDown')],
 [/팔 (쭉|펴|펼|옆으로|쫙)|양팔 벌리기|팔을 옆으로|팔 펴기/,body('armsSide')],
 [/숨|쉬기|쉬어요|쉬었다가|박자 쉼|멈춤|멈추기|멈춰/,body('stand')],
];

/** 한 신호에 동작이 여러 개면(모둠 역할, 순서 화살표) 나누어 그린다. */
function splitParts(text:string):string[]{
 if(/ · /.test(text)&&/^\d번/.test(text))return text.split(' · ');
 if(/ \+ /.test(text)&&!/^팔은 /.test(text))return text.split(' + ');
 if(/ → /.test(text)&&!/발 끝으로/.test(text))return text.split(' → ');
 return [text];
}
const clean=(text:string)=>text.replace(/^(\d번( 구석)?:? |\d번이 신호: |거꾸로: |출동, |끝 자세: |뜻: |네 번째: )/,'').trim();

export function moveFigure(text:string):MoveFigure|null{
 const t=text.trim();
 if(EXACT[t])return EXACT[t];
 const c=clean(t);
 if(EXACT[c])return EXACT[c];
 for(const [re,fig] of RULES)if(re.test(c))return fig;
 return null;
}
/** 신호 하나를 그림 여러 장으로. 그릴 수 없는 부분이 하나라도 있으면 통째로 그리지 않는다(반쪽 그림은 더 헷갈린다). */
const HANDS:Readonly<Record<string,BodyPose>>={높게:'armsUp',가운데:'armsFront',낮게:'armsDown'};
export function moveFigures(text:string):FigurePart[]{
 if(!text)return [];
 // 손은 높이를 바꾸고 발은 콩콩(020): 두 가지를 함께 하므로 두 장으로 보여 준다.
 const both=/^손 (높게|가운데|낮게) 발 작게$/.exec(text);
 if(both)return [{label:`손 ${both[1]}`,figure:body(HANDS[both[1]])},{label:'발 작게 콩콩',figure:body('march')}];
 // 그냥 서 있는 그림은 '쉬기·멈춤'일 때만 뜻이 있다. 약속·장면 신호를 서 있는 그림으로 바꾸지 않는다.
 const plain=(f:MoveFigure|null)=>!!f&&f.kind==='body'&&f.pose==='stand'&&!f.mark&&!!noFigureReason(text);
 if(plain(moveFigure(text)))return [];
 const whole=moveFigure(text);
 const parts=splitParts(text);
 if(parts.length===1)return whole?[{label:text,figure:whole}]:[];
 const each=parts.map(part=>({label:part,figure:moveFigure(part)}));
 if(each.every(p=>p.figure))return each.slice(0,6) as FigurePart[];
 return whole?[{label:text,figure:whole}]:[];
}

/**
 * 그림을 붙이지 않는 신호와 까닭. 뜻을 기억하는 놀이(새·나무)나 가린 순서(1번째 동작!)는 그림이 답을 알려 주고,
 * 장면·역할·말하기 신호는 한 자세로 그리면 오히려 틀린 동작을 보여 준다.
 */
export const NO_FIGURE:readonly [RegExp,string][]=[
 [/^(\d번째 동작!|거꾸로 \d번째!|\? 빠진 동작을 몸으로!|다음 동작은\? 몸으로)$/,'가린 순서: 기억해서 하는 차례'],
 [/^(새|나무|바꿔!)$/,'뜻을 기억하는 놀이'],
 [/몸으로 전해요|천천히 전해요|또렷하게 전해요|암호를 보내요/,'답을 가리고 몸으로 전하는 차례'],
 [/세트|술래|번호|차례|먼저|출발|전달|지휘자|줄은 쉬어요|줄을 함께|줄까지|앞줄까지|모두 함께!|모두 다시 함께!|한 번 더|다른 모양으로|다시 준비|다시 빨리|켜기|가위바위보|쉬는 친구|한 명이 쉬면|나머지|합류|박자 유지|모두 따라 하기|짝과 자리 바꾸기|구석으로/,'역할·차례 신호'],
 [/내가 고른|각자|마음대로|짝이 정한|함께 고른|이어 표현|따라 하기|떠올리기|같은 약속|같은 끝 자세|다른 부분만|말한 대로|둘 다 되는|조금 더|더 작게|쉼 자리|날씨를 팔로|손가락|가운데부터 양쪽|짝과 (같은|다른) 모양|자유|작게 줄여/,'스스로 고르는 동작'],
 [/찾기|처음과 같나요|느낌|눈 맞추기|웃는 얼굴|미소|"|\?$|기다리|엄지 척 하면|속도로|천천히!|빨라지면/,'보기·말하기·느끼기 신호'],
 [/모여 .*모양|구석:|시:/,'모둠 모양 만들기'],
 [/높이로!|짝이 (위면|아래면)|돌아서기|쉿!/,'짝과 견주거나 말없이 알리는 신호'],
 [/모자|바람!|작은 문|우리 집|문이 열렸다|천천히 시작|함께 시작|같은 순간|같은 높이에서|높이를 (맞추고|바꿔)|높이 신호|높이가 같으면|손 바꾸기|자세 친구|처음 자세|그 자세|새 팔 모양|다른 팔 모양|팔 모양으로|다 함께|함께 멈춤|마지막 신호|하나 둘…/,'장면·약속 신호'],
];
export function noFigureReason(text:string):string|null{for(const [re,why] of NO_FIGURE)if(re.test(text))return why;return null;}

/**
 * 신호 아래 '몸으로:' 풀이. 신호와 그 아래 규칙 한 줄만으로는 몸을 어떻게 움직일지 알기 어려운 것에만 붙인다.
 * 뜻을 기억하는 놀이(새·나무·바꿔!)는 규칙 줄이 지금의 뜻을 이미 보여 주므로 풀이하지 않는다.
 */
const MOVE_HINTS:Readonly<Record<string,string>>={
 '좁게!':'두 발 사이를 좁게 붙여요','넓게!':'팔과 다리를 쫙 벌려요','편하게!':'발 간격을 편하게 하고 걸어요','작게!':'손끝만 톡톡, 작게 움직여요',
 '점점 크게!':'작은 동작에서 시작해 팔을 점점 크게 펴요','점점 작게!':'큰 동작에서 시작해 팔을 점점 작게 모아요',
 '같은 높이로!':'짝의 팔을 보고 내 팔도 같은 높이로 들어요','다른 높이로!':'짝과 다른 높이(위·가운데·아래)로 팔을 들어요',
 '쉿!':'입에 손가락을 대고, 말없이 눈으로 신호를 기다려요','쉿! 눈 맞추기':'말하지 않고 친구와 눈을 맞춰요',
 '멈춰서 돌아서기':'걷기를 멈추고 제자리에서 뒤로 돌아서요','다시 준비':'손바닥을 펴고 다음 신호를 기다려요',
 '가운데부터 양쪽으로':'가운데 친구가 먼저 손 물결, 양옆으로 이어 가요','1번부터 차례로 켜기':'1번부터 한 명씩 자기 기계 동작을 시작해요',
 '모두 함께 기계 켜기':'정한 기계 동작을 모두 같이 시작해요','다시 빨리… 멈춤!':'조금 빠르게 움직이다 신호에 모두 멈춰요',
 '처음과 같나요, 다르나요?':'움직이기 전과 지금 몸 느낌을 비교해 봐요','1세트!':'두 동작을 한 번씩 다 하면 1세트예요','1세트! 계속':'다음 1세트를 이어서 해요',
 '같은 순간 팔을 내리고 멈추기':'눈을 맞추고 동시에 팔을 내려 멈춰요','한 박자 쉼':'한 박자 동안 꼼짝 멈춰요','쉬었다가':'잠깐 멈췄다가 다시 해요',
 '팔과 발 함께!':'팔을 흔들며 제자리 걸음을 해요','편안히 서기':'두 발을 나란히 하고 편하게 서요',
};
export function moveHint(text:string):string|null{
 const t=text.trim();
 if(MOVE_HINTS[t])return MOVE_HINTS[t];
 const nth=/^(거꾸로 )?(\d)번째( 동작)?!$/.exec(t);
 if(nth)return nth[1]?`거꾸로 할 때 ${nth[2]}번째 동작을 기억해서 해요`:`처음에 본 순서의 ${nth[2]}번째 동작을 기억해서 해요`;
 return null;
}

/**
 * 원정대(박자 신호)·신체 미션 진행 화면에 쓸 그림. 이 놀이들의 신호는 대부분 '어디로 가서 무엇을 하라'는
 * 길·도구 안내라서, 몸 동작 하나로 그릴 수 있는 짧은 신호에만 그림을 붙인다(가는 길·도구를 그리면 오히려 헷갈림).
 */
const ACTIVITY_EXACT:Record<string,MoveFigure>={
 '팔 위':body('armsUp'),'팔 옆':body('armsSide'),'팔 앞':body('armsFront'),'팔 모음':body('handsChest'),
 '오른발 앞':feet('rightFront'),'왼발 앞':feet('leftFront'),'오른발 모음':feet('together'),'왼발 모음':feet('together'),
 '오른무릎·왼손':body('kneeTap'),'왼무릎·오른손':body('kneeTap'),
 '오른발 가볍게 올리기':sided('oneLeg','R'),'왼발 가볍게 올리기':sided('oneLeg','L'),
 '몸 조금 낮추기':body('squat'),'옆걸음':feet('stepSide'),'좁은 길 · 옆걸음':feet('stepSide'),
};
/** 가는 곳·도구·짝·차례가 들어간 신호는 그림 대신 글로 둔다. */
const ACTIVITY_SKIP=/공|콘|표식|표적|통로|정거장|구역|바구니|발판|스카프|홈통|섬|베이스|출발점|선반|물건|친구|짝|리더|구간|회수|운반|카드|그림|문|코스|경로|미로|길|자리|모양으로 서기|앉|호흡|숨|쉬|기기|역할|순서|위치|방향|비교|확인|신호|라켓|천|시간|기억|모두|함께|표현|\d번|→|동작/;
export function activityMoveFigure(text:string):MoveFigure|null{
 const desk=deskCue(text);if(desk)return {kind:'seat',act:desk.act,thing:desk.thing};
 const t=text.replace(/ · (가까운 범위에서 해요|내게 편한 범위로 넓혀요|편한 범위에서 연결)$/,'').replace(/^(초록|노랑|빨강|파랑) [●▲■◆] · /,'').trim();
 if(ACTIVITY_EXACT[t])return ACTIVITY_EXACT[t];
 // 한 발 균형(오른쪽 발로 지지 · 다른 발은 살짝 들기 · 팔 옆으로): 지지하는 발 쪽을 표시한 한 발 서기.
 const stand=/^(오른|왼)쪽 발로 지지 · 다른 발은 (살짝 들기|발끝 대기)/.exec(t);
 if(stand)return sided('oneLeg',stand[1]==='오른'?'R':'L');
 if(/^무릎은 .*가리키기/.test(t))return body('kneeTap');
 // 머리·어깨를 짚는 동작은 막대 사람의 '가리키기'(팔 뻗기)와 달라 그리지 않는다.
 if(ACTIVITY_SKIP.test(t)||/머리|어깨/.test(t)||t.length>18)return null;
 // 팔 모양이 핵심인 걷기는 발자국보다 팔 그림이 낫다.
 if(/팔(을)? (벌려|펴고|뻗으며) 걷기/.test(t))return body('armsSide');
 const parts=moveFigures(t);
 if(parts.length!==1)return null;
 const f=parts[0].figure;
 return f.kind==='body'&&f.pose==='stand'?null:f;
}
