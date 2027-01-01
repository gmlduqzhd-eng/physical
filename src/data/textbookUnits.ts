/**
 * 교과서 단원에서 활동 찾기(2026-12-31). 단원이나 놀이의 '이름'만 참고했고, 교과서의 글·그림·쪽수는 넣지 않았다.
 * - 1~2학년: 2022 개정 통합교과 주제책 16권. 2028년에 1~2학년 교과가 바뀌면 THEME_BOOKS만 새로 쓰면 된다.
 * - 3~6학년: 출판사마다 단원 차례와 쪽수가 달라, 여러 교과서에 함께 나오는 주제 이름으로 묶었다.
 * ids는 이 주제로 수업할 때 이어지는 앱 활동이고, 적힌 차례대로 보여 준다(없는 번호가 있으면 r198 검사가 알려 준다).
 * prep이 있는 주제는 시설이나 지도가 꼭 필요해, 앱에는 몸풀기와 안전 활동만 이어 둔다.
 */
export type UnitGrade=1|2|3|4|5|6;
export type UnitArea='운동'|'스포츠'|'표현';
export interface TextbookUnit {id:string;grade:UnitGrade;/** 1~2학년은 학기(주제책), 3~6학년은 영역. */ group:'1학기'|'2학기'|UnitArea;name:string;ids:readonly string[];/** 기구나 시설이 있어야 하는 주제. */ prep?:boolean}
const list=(ids:string)=>ids.trim().split(/\s+/);
const book=(id:string,grade:1|2,group:'1학기'|'2학기',name:string,ids:string):TextbookUnit=>({id:`book-${id}`,grade,group,name,ids:list(ids)});
const unit=(id:string,grade:3|4|5|6,group:UnitArea,name:string,ids:string,prep=false):TextbookUnit=>({id:`u${grade}-${id}`,grade,group,name,ids:list(ids),...(prep?{prep}:{})});

/** 1~2학년 주제책. */
export const THEME_BOOKS:readonly TextbookUnit[]=[
 book('school',1,'1학기','학교','low-season-school low-season-friend low-habit-line phone-play-103 low-animal-freeze low-animal-balance low-street-circle phone-play-102'),
 book('people',1,'1학기','사람들','low-ball-balloon low-street-gate phone-play-104 low-story-firefighter low-habit-crossing low-animal-jump low-sense-resthome phone-play-101'),
 book('country',1,'1학기','우리나라','low-street-stones low-street-tail low-street-hopscotch low-street-gate phone-play-103 low-street-circle low-ring-guard'),
 book('explore',1,'1학기','탐험','low-story-forest low-story-sea low-story-space low-ball-toss low-ball-carry low-ball-basket low-story-invent exp-phone-10'),
 book('day',1,'2학기','하루','low-ring-cat low-habit-hands low-habit-teeth low-habit-posture low-animal-parade low-learn-clock low-ball-around phone-play-104'),
 book('promise',1,'2학기','약속','low-ring-house low-ring-dice low-ring-guard low-habit-crossing low-habit-stairs low-sense-resthome low-learn-count red_green'),
 book('imagine',1,'2학기','상상','low-sense-weight low-story-invent low-animal-parade low-animal-balance low-story-space phone-play-035 phone-play-104 low-animal-bear'),
 book('story',1,'2학기','이야기','low-ring-limbo low-story-sea low-story-firefighter low-ball-roll low-ball-carry low-animal-balance low-animal-bear phone-play-029'),
 book('me',2,'1학기','나','low-season-friend phone-play-101 low-ball-balloon low-learn-side low-animal-jump low-habit-posture low-animal-bigsmall solo-make-move'),
 book('nature',2,'1학기','자연','low-ring-fruit low-ring-typhoon low-ring-parachute low-animal-parade low-animal-jump seed_sprout weather_dance low-season-spring'),
 book('town',2,'1학기','마을','low-ball-carry low-ball-kick low-ball-pair-toss low-ball-basket low-habit-crossing low-street-hopscotch exp-tablet-37 low-ring-fruit'),
 book('world',2,'1학기','세계','low-story-sea low-ring-limbo low-street-gate low-street-circle low-season-cheer low-ring-parachute phone-play-099 phone-play-101'),
 book('season',2,'2학기','계절','low-season-spring low-season-summer low-season-autumn low-season-winter low-story-rain low-story-snowman low-animal-jump low-sense-paper'),
 book('figure',2,'2학기','인물','low-street-hopscotch low-street-circle low-street-gate low-ring-guard low-story-firefighter low-season-sports low-street-stones phone-play-103'),
 book('thing',2,'2학기','물건','low-sense-paper low-ball-around low-ball-bounce low-sense-weight low-ball-stop low-sense-quiet phone-play-035 low-ball-basket'),
 book('memory',2,'2학기','기억','low-ring-dice low-ball-balloon low-ball-basket low-season-sports low-ring-house low-learn-pattern low-calm-hug phone-play-102'),
];

/** 3~6학년 주제. */
export const TOPIC_UNITS:readonly TextbookUnit[]=[
 // 3학년
 unit('health',3,'운동','운동과 체력, 건강','think-health-link fitness phone-play-053 phone-play-056 expedition-loop phone-play-106 sig-boss-raid'),
 unit('walk',3,'운동','걷기와 달리기','shuttle-run-beep exp-phone-30 phone-play-059 phone-play-047 course-out-tree relay-mission-runner'),
 unit('hold',3,'운동','버티기 · 굽히기 · 밀고 당기기','plank stretch squat phone-play-018 exp-phone-41 phone-play-094'),
 unit('posture',3,'운동','바른 자세와 생활 습관','posture-guardian think-food think-plan-b stretch breath-pacer-478 course-again-break'),
 unit('mind',3,'운동','마음 건강','emotion-thermometer phone-play-091 breath-pacer-478 phone-play-094 think-invite phone-play-099'),
 unit('meaning',3,'스포츠','스포츠와 움직임 살펴보기','think-sport-type think-move-type phone-play-008 sig-move-bingo'),
 unit('locomotor',3,'스포츠','걷고 뛰며 옮겨 가기','exp-phone-03 exp-phone-10 zigzag jump phone-play-044 exp-tablet-07 space-occupier think-detour'),
 unit('nonlocomotor',3,'스포츠','균형 잡고 돌기','one_leg phone-play-015 phone-play-016 phone-play-027 phone-play-020 course-again-balance sig-surprise-freeze'),
 unit('throw',3,'스포츠','던지고 잡기','target exp-phone-31 exp-phone-35 course-again-throw course-out-target desk-balloon-volley'),
 unit('roll',3,'스포츠','굴리고 차고 몰기','pass-gate-rescue sound-goalball exp-phone-33 exp-phone-36 exp-tablet-26 course-again-roll exp-phone-32'),
 unit('tool',3,'스포츠','도구로 치고 튀기기','dribble-rhythm exp-phone-38 badminton-drop-clear course-ns-pickle desk-paper-ball-gate'),
 unit('water',3,'스포츠','물에서 움직이기','water-rescue-throw stretch phone-play-094',true),
 unit('meaning-dance',3,'표현','표현 활동 살펴보기','think-dance-move phone-play-030 phone-play-039 exp-phone-42'),
 unit('express',3,'표현','몸·공간·힘으로 표현하기','sig-mirror-pair exp-phone-43 exp-phone-41 element_forces space_traveler phone-play-032 exp-tablet-13 exp-phone-49'),
 unit('watch',3,'표현','작품 보고 말하기','art_gallery_critic course-again-watch sig-stage-show phone-play-029'),
 // 4학년
 unit('basic',4,'운동','기본 체력운동','fitness phone-play-106 plank squat phone-play-053 sig-boss-raid phone-play-060'),
 unit('long',4,'운동','오래 걷기와 왕복 운동','shuttle-run-beep exp-phone-30 phone-play-059 course-out-tidy stopwatch'),
 unit('rope',4,'운동','줄넘기와 맨손 체조','course-long-rope course-long-rhythm stretch phone-play-020'),
 unit('habit',4,'운동','운동 습관과 계획','think-plan-b course-again-break think-invite fitness think-health-link'),
 unit('tech',4,'스포츠','기술형: 이어 걷고 균형 잡기','relay-mission-runner course-again-jump jump exp-tablet-34 one_leg course-again-balance'),
 unit('mat',4,'스포츠','기술형: 구르기와 돌기','stretch phone-play-027 one_leg safety-head-bump',true),
 unit('pass',4,'스포츠','전략형: 공 주고받기','pass-gate-rescue exp-tablet-21 course-long-endzone exp-phone-37 think-open-way course-ns-tchouk'),
 unit('hit',4,'스포츠','전략형: 주고받고 맞히기','course-long-castle target course-long-target desk-beanbag-curling'),
 unit('kick',4,'스포츠','전략형: 차고 멈추고 몰기','exp-phone-36 exp-tablet-26 exp-phone-33 course-ns-kickbase course-ns-floorball'),
 unit('net',4,'스포츠','전략형: 빈 곳으로 넘기기','course-long-net badminton-drop-clear desk-balloon-volley course-ns-pickle think-open-way'),
 unit('eco',4,'스포츠','생태형: 자전거와 바깥 활동','safety-bike course-out-map course-out-tree course-out-compass course-ns-disc think-sport-type safety-winter'),
 unit('imitate',4,'표현','흉내 내고 느낌 나타내기','phone-play-035 sig-stage-show exp-tablet-12 emotion-thermometer phone-play-029 body_sculpture exp-tablet-16'),
 unit('rhythm',4,'표현','박자와 빠르기로 표현하기','exp-phone-12 phone-play-031 phone-play-033 phone-play-036 rhythm_clapping course-long-rhythm phone-play-038 kpop_easy_challenge'),
 unit('props',4,'표현','줄 · 공 · 후프 · 리본으로 표현하기','ribbon_gymnast exp-phone-19 dribble-rhythm course-again-watch'),
 // 5학년
 unit('measure',5,'운동','건강 체력 재고 기르기','course-fit-cardio course-fit-strength course-fit-flex fitness plank pulse-detective'),
 unit('grow',5,'운동','성장과 발달','think-grow think-differ think-food emotion-thermometer think-invite'),
 unit('care',5,'운동','나를 지키는 생활','think-plan-b course-again-break breath-pacer-478 think-invite'),
 unit('jump',5,'스포츠','기술형: 멀리 뛰고 던지기','course-again-jump course-again-throw course-fit-power jump target course-out-wind'),
 unit('gym',5,'스포츠','기술형: 체조와 평균대','one_leg course-fit-balance course-dance-gym stretch safety-head-bump',true),
 unit('swim',5,'스포츠','기술형: 수영','water-rescue-throw stretch phone-play-094',true),
 unit('invade',5,'스포츠','전략형: 축구형 · 럭비형','course-long-endzone course-ns-rugby exp-tablet-26 exp-phone-36 space-occupier think-open-way sig-secret-law'),
 unit('kickbase',5,'스포츠','전략형: 발야구형','course-ns-kickbase course-long-field base-running-decide think-go-stop'),
 unit('net',5,'스포츠','전략형: 배드민턴 · 탁구 · 피클볼형','course-ns-pickle badminton-drop-clear course-long-net exp-phone-38 desk-balloon-volley think-open-way'),
 unit('eco',5,'스포츠','생태형: 원반 · 길 찾기 · 민속놀이','think-eco-type course-ns-disc course-out-map course-out-compass course-folk-tuho course-folk-biseok course-folk-jegi course-folk-eight course-out-tidy'),
 unit('sportdance',5,'표현','스포츠 표현: 창작체조','think-dance-type course-dance-gym taebo_fitness cheerleading_team'),
 unit('folk',5,'표현','전통 표현: 강강술래와 탈춤','ganggangsullae talchum_korea course-dance-mask'),
 unit('line',5,'표현','현대 표현: 라인댄스','course-dance-line flashmob_creator course-long-rhythm'),
 // 6학년
 unit('measure',6,'운동','운동 체력 재고 기르기','course-fit-power course-fit-balance phone-play-001 sig-surprise-freeze exp-phone-07 phone-play-006 phone-play-004'),
 unit('safe',6,'운동','안전하게 운동하고 대처하기','think-yard think-gym cpr-compression-110 aed-defibrillator-pad rice-treatment-firstaid heatwave-pm25-shield safety-head-bump think-differ'),
 unit('target',6,'스포츠','기술형: 컬링과 다트','course-ns-dart desk-beanbag-curling course-long-target course-again-roll course-folk-tuho'),
 unit('vault',6,'스포츠','기술형: 뜀틀과 높이뛰기','course-fit-power course-again-jump jump stretch',true),
 unit('invade',6,'스포츠','전략형: 농구 · 추크볼 · 플로어볼형','course-ns-tchouk course-ns-floorball course-long-endzone dribble-rhythm exp-tablet-21 think-open-way'),
 unit('field',6,'스포츠','전략형: 야구형','course-long-field base-running-decide think-go-stop course-ns-kickbase'),
 unit('net',6,'스포츠','전략형: 배구 · 족구형','course-ns-jokgu exp-phone-37 desk-balloon-volley course-long-net desk-balloon-relay'),
 unit('eco',6,'스포츠','생태형: 골프 · 자전거 · 캠핑','think-eco-type course-out-target safety-bike course-long-target course-out-tree course-out-tidy think-detour'),
 unit('ropedance',6,'표현','스포츠 표현: 음악 줄넘기','music_jumprope course-long-rope course-dance-gym course-again-watch'),
 unit('world',6,'표현','전통 표현: 다른 나라의 춤','course-dance-gustaf course-dance-tinikling world_folk_dance think-dance-type'),
 unit('modern',6,'표현','현대 표현: 차차차와 힙합','course-dance-chacha course-dance-hiphop flashmob_creator musical_scene_maker course-dance-line'),
];
export const TEXTBOOK_UNITS:readonly TextbookUnit[]=[...THEME_BOOKS,...TOPIC_UNITS];
export const UNIT_GRADES:readonly UnitGrade[]=[1,2,3,4,5,6];
const BY_ID=new Map(TEXTBOOK_UNITS.map(u=>[u.id,u]));
export const textbookUnit=(id:string|null|undefined):TextbookUnit|undefined=>id?BY_ID.get(id):undefined;
export const unitsOf=(grade:UnitGrade):readonly TextbookUnit[]=>TEXTBOOK_UNITS.filter(u=>u.grade===grade);
export const unitLabel=(u:TextbookUnit)=>u.grade<=2?`${u.grade}학년 · 주제책 ‘${u.name}’`:`${u.grade}학년 · ${u.name}`;
export const BOOK_NOTE='2022 개정 통합교과의 주제책이에요. 학년과 학기는 학교 계획에 맞춰 골라요.';
export const TOPIC_NOTE='출판사마다 단원 차례가 달라서 주제 이름으로 묶었어요. 우리 반 교과서에서 비슷한 이름을 찾아 고르세요.';
export const PREP_NOTE='기구나 시설이 있어야 하는 주제예요. 여기에는 몸풀기와 안전 활동만 있어요. 본활동은 학교 시설과 선생님의 지도로 해요.';
/** 검색칸에 적은 말이 단원 이름에 들어 있으면 그 단원을 알려 준다(두 글자부터, 많아야 세 개). '4학년 주고받기'처럼 학년을 함께 적어도 된다. */
export function matchUnits(query:string):TextbookUnit[]{
 const words=query.trim().split(/\s+/).filter(Boolean),grade=words.map(w=>/^([1-6])학년$/.exec(w)?.[1]).find(Boolean);
 const rest=words.filter(w=>!/^[1-6]학년$/.test(w)&&!/^(교과서|단원|주제책|주제)$/.test(w));
 if(rest.every(w=>w.length<2))return [];
 return TEXTBOOK_UNITS.filter(u=>(!grade||u.grade===Number(grade))&&rest.every(w=>u.name.replace(/\s/g,'').includes(w))).slice(0,3);
}
