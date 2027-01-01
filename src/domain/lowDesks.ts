/**
 * 1~2학년 교실 수업에서 책상을 어떻게 둘지. 단계 글을 하나씩 읽고 정했다.
 * keep(책상 그대로): 모든 동작을 의자 옆 제자리에서 한다. push(책상 밀기): 걸어 다니기, 던지고 굴리기, 짝과 떨어져 서기, 바닥에 앉거나 눕기가 하나라도 있다.
 * 짐작이 갈리면 밀기로 둔다. 교실에서 하는 놀이가 새로 생기면 여기에도 적는다(검사가 빠진 것을 찾는다).
 */
export type Desks='keep'|'push';
const KEEP=[
 // 동물: '제자리에서', '벽이나 의자 가까이에서'라고 적힌 것
 'low-animal-fastslow','low-animal-jump','low-animal-balance',
 // 자는 곰: 책상을 밀지 않고 제자리나 모둠 책상 둘레를 한 방향으로 걷는다
 'low-animal-bear',
 // 배우기·습관·학교생활: 서서 팔과 발만 움직이거나 '제자리에서 해요'라고 적힌 것
 'low-learn-shape','low-learn-count','low-learn-split','low-learn-side','low-learn-clock','low-learn-pattern',
 'low-habit-hands','low-habit-teeth','low-habit-stairs','low-season-school','low-season-cheer',
 'low-habit-wrong',
 // 정리운동: 서서 숨 쉬고 팔을 움직이는 것. 스트레칭은 의자나 책상을 잡고 한다.
 'low-calm-balloon','low-calm-flower','low-calm-squeeze','low-calm-wave','low-calm-hug','low-animal-sleep',
 'phone-play-093','phone-play-094','phone-play-097','phone-play-099','stretch',
];
const PUSH=[
 // 걷거나 날아다닌다
 'low-animal-parade','low-animal-freeze','low-animal-bigsmall','low-animal-fly',
 'low-story-forest','low-story-sea','low-story-space','low-story-rain','low-story-firefighter','low-story-snowman',
 'low-learn-measure','low-habit-posture','low-habit-crossing','low-habit-line',
 'low-season-spring','low-season-summer','low-season-autumn','low-season-winter','low-season-friend','low-season-sports',
 // 공·콩주머니·바닥 칸을 쓴다
 'low-ball-balloon','low-ball-roll','low-ball-stop','low-ball-around','low-ball-carry','low-ball-toss','low-ball-pair-toss','low-ball-basket',
 'low-street-hopscotch','low-street-stones',
 // 바닥에 앉거나(니은 만들기) 물처럼 녹아 바닥에 눕기 쉽다
 'low-learn-letter','low-calm-snowman',
 // 모둠 책상 둘레를 걷는다. 책상을 조금 벌려 길을 낸다
 'low-story-invent',
 // 주사위를 바닥에 굴리고, 자리를 옮기거나 공을 굴리거나 짐을 나르며 걷는다
 'low-ring-dice','low-ring-fruit','low-ring-limbo','low-sense-quiet','low-sense-weight','low-sense-paper',
];
export const LOW_DESKS:ReadonlyMap<string,Desks>=new Map([...KEEP.map(id=>[id,'keep'] as const),...PUSH.map(id=>[id,'push'] as const)]);
/** 책상을 그대로 두고 자리에서 바로 할 수 있는지. */
export const atSeat=(id:string)=>LOW_DESKS.get(id)==='keep';
/** 책상을 옮기지 않고 의자 옆에서 하는 놀이인지(3~6학년 준비운동 '깜짝 얼음'까지). 활동 안내와 지도안이 책상을 밀라고 하지 않게 한다. */
export const desksStay=(id:string)=>id==='sig-surprise-freeze'||atSeat(id);
/** 그날 할 활동이 모두 자리에서 되면 '그대로', 하나라도 빈 바닥이 필요하면 '밀기'. */
export const desksFor=(ids:readonly string[]):Desks=>ids.every(atSeat)?'keep':'push';
