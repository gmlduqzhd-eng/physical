/**
 * 시작 화면의 자리 그림: '누가, 어디서, 어떻게'를 그림 한 장과 한 줄로 보여 준다(round 181).
 * 활동마다 진행 화면을 한 판 틀어 보고 정했다. 그림 틀은 일곱 가지뿐이고, 아이 네댓 명과 TV 자리만 그린다.
 * 다 하지 않는다: 대표 게임, 처음 화면 그림 카드, 오늘 수업의 준비·정리운동 후보, 규칙과 화면이 어긋나 고친 활동만.
 */
export type StartFrame=
 /** 제자리에 흩어져 서서 TV를 본다. */ |'spread'
 /** 짝과 마주 본다. */ |'pairs'
 /** 줄을 맞춰 서고, 앞에서 뒤로 차례가 간다. */ |'line'
 /** 팀(모둠)끼리 모여 TV를 본다. */ |'teams'
 /** 넓은 곳에 흩어져 걸어 다닌다. */ |'walk'
 /** 출발선에 나란히 서서 앞으로 걸어간다. */ |'startLine'
 /** 모둠 책상 둘레를 한 방향으로 돈다. */ |'around';
/** 그림이 무엇을 그렸는지(화면 읽기 프로그램이 읽는다). 한 줄 글과 겹치지 않게 그림만 말한다. */
export const START_FRAME_ALT:Readonly<Record<StartFrame,string>>={
 spread:'TV 앞에 어린이 다섯 명이 서로 떨어져 서 있어요',
 pairs:'어린이가 둘씩 마주 보고 서 있어요',
 line:'어린이들이 TV 앞에 줄을 맞춰 서 있고, 차례가 앞에서 뒤로 가요',
 teams:'어린이들이 두 팀으로 나뉘어 TV를 보고 있어요',
 walk:'어린이들이 넓게 흩어져 저마다 걸어가요',
 startLine:'어린이들이 출발선에 나란히 서 있고, 한 명은 앞에 서 있어요',
 around:'어린이 네 명이 모둠 책상 둘레를 같은 방향으로 돌아요',
};
export const START_FRAMES=Object.keys(START_FRAME_ALT) as readonly StartFrame[];
export interface StartPicture {frame:StartFrame;/** 그림 옆 한 줄. 화면 읽기 프로그램에는 그림 설명으로도 읽힌다. */line:string}
/** 한 줄 글의 길이(글자). 눕힌 휴대폰에서도 두 줄을 넘지 않게. */
export const START_LINE_MAX=32;
const P=(frame:StartFrame,line:string):StartPicture=>({frame,line});
const WATCH='제자리에 서서 TV를 봐요.';
export const START_PICTURES:Readonly<Record<string,StartPicture>>={
 // 대표 게임
 'sig-surprise-freeze':P('spread',`${WATCH} 팔을 벌려도 안 닿게 서요.`),
 'sig-signal-captain':P('spread','떨어져 서서 TV를 봐요. 숫자 카드 때만 모여요.'),
 'sig-move-bingo':P('teams','팀끼리 모여 TV를 봐요. 팀이 차례로 칸을 골라요.'),
 'sig-boss-raid':P('teams','팀끼리 서요. 팔을 뻗어도 안 닿게 떨어져요.'),
 'sig-memory-relay':P('teams','모둠끼리 모여 TV를 봐요. 차례인 모둠이 해요.'),
 // 준비할 때는 모둠끼리 모이고, 발표는 TV 앞에서 한다.
 'sig-stage-show':P('teams','모둠끼리 모여요. TV 앞이 무대예요.'),
 // 탐정 모둠만 TV를 등지고, 나머지는 TV를 본다.
 'sig-secret-law':P('teams','탐정 모둠은 TV를 등지고 서요. 나머지는 TV를 봐요.'),
 'sig-mirror-pair':P('pairs','짝과 마주 봐요. 팔을 뻗어도 안 닿게 서요.'),
 // 반 전체 신호 놀이(준비·정리운동 후보와 처음 화면 카드)
 'phone-play-010':P('spread',`${WATCH} 옆 친구가 보이게 서요.`),
 'phone-play-020':P('spread',`${WATCH} 모두 함께 따라 해요.`),
 'phone-play-031':P('line','세 줄로 서요. 앞줄부터 한 줄씩 해요.'),
 'phone-play-036':P('spread','제자리에 서서 TV와 선생님을 봐요.'),
 'phone-play-056':P('spread',`${WATCH} 모두 함께 따라 해요.`),
 'phone-play-066':P('line','모둠마다 한 줄로 서요. 첫 친구는 맨 앞에 서요.'),
 'phone-play-093':P('spread',`${WATCH} 모두 함께 따라 해요.`),
 'phone-play-094':P('spread',`${WATCH} 모두 함께 따라 해요.`),
 'phone-play-097':P('spread','제자리에 서요. 모둠 친구끼리 번호를 정해요.'),
 'phone-play-099':P('line','세 줄로 서요. 손 물결을 줄에서 줄로 전해요.'),
 'phone-play-102':P('startLine','출발선에 나란히 서요. 여우는 앞에 서요.'),
 'phone-play-104':P('walk','알 자세로 넓게 흩어져 서요. 걸어서 친구를 만나요.'),
 // 표현 활동
 weather_dance:P('spread',`${WATCH} 소리를 듣고 따라 해요.`),
 seed_sprout:P('spread',`${WATCH} 모두 함께 따라 해요.`),
 musical_freeze:P('spread',`${WATCH} 소리가 멈추면 얼음이에요.`),
 stretch:P('spread',`${WATCH} 그림을 보고 따라 해요.`),
 // 1~2학년 놀이: 시작 화면에 이미 있는 안전 한 줄 옆에 그림만 둔다.
 'low-animal-freeze':P('spread','서로 떨어져 서서 TV를 봐요. 그림을 보고 따라 해요.'),
 'low-story-invent':P('teams','모둠끼리 모여요. 자리 둘레를 한쪽으로만 돌아요.'),
 'low-habit-wrong':P('spread',`${WATCH} 물방울을 따라 해요.`),
 'low-animal-bear':P('around','화면을 보며 걸어요. 모둠마다 한 방향으로 돌아요.'),
};
/**
 * 대상이지만 이 그림을 쓰지 않는 활동과 까닭.
 * 풍선 배구는 책상 배치 그림(layoutDiagrams의 LAYOUTS)이 이미 있어 그것을 보여 준다.
 */
export const START_PICTURE_ELSEWHERE:Readonly<Record<string,string>>={
 'desk-balloon-volley':'책상 배치 그림(LAYOUTS)을 쓴다',
};
export const startPicture=(id:string):StartPicture|undefined=>START_PICTURES[id];
export const usesLayoutPicture=(id:string)=>id in START_PICTURE_ELSEWHERE;
