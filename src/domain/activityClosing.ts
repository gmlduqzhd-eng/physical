import {COURSE_BY_ID} from './courses/index';
import {activityEvaluation} from './featuredEvaluation';
import {LOW_PLAY_BY_ID} from './lowPlays';
import {PHONE_PLAY_BY_ID} from './phonePlayCatalog';
import {getSignatureGame} from './signatureGames';
import {SOLO_PLAY_BY_ID} from './solo/index';
import {THINK_BY_ID} from './think/index';
import {mainOf} from './todayMains';

/**
 * 활동을 마칠 때 쓰는 두 줄: 아이들에게 물어볼 것 하나(question)와 하는 동안 선생님이 볼 것 하나(look).
 * 글은 모두 이 앱에서 새로 썼다. 질문은 맞고 틀림이 아니라 해 본 느낌과 방법을 묻고, 볼 것은 이긴 것이나 빠르기가 아니라 눈에 보이는 모습만 적는다.
 */
export interface ActivityClosing {question:string;look:string}

/** 질문과 볼 것이 모두 없던 활동. */
const BOTH:Readonly<Record<string,readonly [question:string,look:string]>>={
 'expedition-boss':['세 문 가운데 우리 모둠의 힘이 가장 잘 모인 곳은 어디였나요?','모둠 친구가 쉴 때도 함께 이어 가는가'],
 'exp-phone-05':['색 순서를 잊지 않으려고 어떤 방법을 썼나요?','순서를 떠올린 다음 걸음을 떼는가'],
 'exp-phone-06':['목표 숫자를 만드는 다른 방법도 있었나요?','두 숫자를 정한 까닭을 말하는가'],
 'exp-phone-07':['콘을 세울 때와 눕힐 때, 몸을 어떻게 낮췄나요?','무릎을 굽혀 몸을 낮추고 콘을 다루는가'],
 'exp-phone-12':['발 순서가 헷갈릴 때 무엇을 보고 다시 맞췄나요?','한 박자에 한 칸씩 밟는가'],
 'exp-phone-19':['스카프를 얼마나 높이 띄우니 받기 쉬웠나요?','스카프를 보면서 옆걸음을 하는가'],
 'exp-phone-30':['세 번의 시간이 비슷했나요? 무엇을 바꾸면 더 비슷해질까요?','처음과 마지막 걸음의 빠르기가 비슷한가'],
 'exp-phone-31':['표적이 바뀌었을 때 팔을 어떻게 바꿔 던졌나요?','던진 손이 표적을 향해 뻗는가'],
 'exp-phone-33':['공이 어느 문으로 올지 무엇을 보고 알았나요?','무릎을 굽히고 두 손을 내려 기다리는가'],
 'exp-phone-35':['풍선이 멀리 갔을 때 먼저 움직인 것은 발인가요, 손인가요?','풍선 아래로 발을 먼저 옮기는가'],
 'exp-phone-36':['공을 콘 옆에 멈추려면 언제부터 천천히 가야 했나요?','공을 발 가까이 두고 모는가'],
 'exp-phone-38':['라켓 위 공이 흔들릴 때 무엇을 바꿨나요?','라켓을 편평하게 들고 공을 보는가'],
 'exp-tablet-06':['글자의 뜻과 색 가운데 무엇이 더 먼저 보였나요?','한 번 멈추고 생각한 뒤 움직이는가'],
 'exp-tablet-07':['우리 모둠의 숫자에는 어떤 규칙이 있었나요?','자기 차례와 순서를 지켜 걷는가'],
 'exp-tablet-21':['빈 표식이 어디인지 어떻게 알아챘나요?','공을 보낸 다음 바로 빈자리로 옮기는가'],
 'exp-tablet-26':['신호를 듣고 바로 멈추려면 공이 어디에 있어야 하나요?','고개를 들고 앞을 보며 공을 모는가'],
 'exp-tablet-35':['콘을 옮기는 차례를 어떻게 정하니 편했나요?','그림을 다시 보고 자리를 확인하는가'],
 'exp-tablet-42':['두 구역에서 쓴 힘은 어떻게 달랐나요?','구역을 바꿀 때 하던 것을 제자리에 두는가'],
 'space-occupier':['친구와 같은 섬으로 가려다 어떻게 바꿨나요?','가기 전에 다른 친구의 자리를 살피는가'],
 jump:['섬에 내려설 때 흔들리지 않으려면 어떻게 하나요?','무릎을 굽혀 부드럽게 내려서는가'],
 squat:['높은 곳과 낮은 곳, 어디에 놓을 때 다리 힘이 더 들었나요?','허리가 아니라 무릎을 굽혀 몸을 낮추는가'],
 plank:['버틸 때 어디에 힘이 들어갔나요?','머리부터 발까지 곧게 펴고 숨을 쉬는가'],
 stretch:['어느 곳이 가장 뻣뻣했나요?','아프지 않은 곳까지만 천천히 늘리는가'],
 one_leg:['덜 흔들리려고 눈과 발을 어떻게 했나요?','한곳을 보며 짚은 손의 힘을 조금씩 빼는가'],
 fitness:['내가 고른 세 동작의 순서를 바꾸면 무엇이 달라질까요?','자기 힘에 맞는 동작을 스스로 고르는가'],
 stopwatch:['내가 느낀 시간과 실제 시간은 얼마나 달랐나요?','같은 빠르기로 걸으며 시간을 짐작하는가'],
 memory:['모양 순서를 어떻게 외웠나요?','모양을 떠올린 다음 길을 정하는가'],
 red_green:['노란 신호에서 걸음을 어떻게 바꿨나요?','신호가 바뀌면 걸음의 크기를 바로 바꾸는가'],
 'pulse-detective':['움직인 뒤 가장 먼저 달라진 곳은 어디였나요?','쉴 때와 움직일 때의 느낌을 견주어 말하는가'],
 'posture-guardian':['물건을 몸 가까이 들었을 때 무엇이 달랐나요?','물건을 몸 가까이 두고 발부터 방향을 바꾸는가'],
 'emotion-thermometer':['같은 감정이라도 온도가 달라지면 몸짓이 어떻게 바뀌었나요?','감정의 크기에 맞게 몸의 크기를 바꾸는가'],
 'base-running-decide':['갈지 멈출지 무엇을 보고 정했나요?','출발하기 전에 공의 자리를 보는가'],
 'badminton-drop-clear':['상대가 어디에 있을 때 앞으로 보냈나요?','보내기 전에 상대의 자리를 보는가'],
 magic_scarf:['스카프로 만든 모양 가운데 무엇이 가장 마음에 드나요?','팔을 크게, 작게 바꾸며 모양을 만드는가'],
 shadow_puppeteer:['그림자가 따라 하기 쉬운 움직임은 어떤 것이었나요?','짝의 빠르기에 맞춰 함께 움직이는가'],
 sound_painter:['북소리와 바람 소리는 몸의 어디로 나타냈나요?','소리가 바뀌면 몸의 모양도 바꾸는가'],
 space_traveler:['가장 낮은 자세에서 높은 자세로 어떻게 이어 갔나요?','낮게, 가운데, 높게를 뚜렷이 다르게 하는가'],
 element_forces:['불과 물은 힘과 빠르기가 어떻게 달랐나요?','불·물·흙마다 힘의 세기를 다르게 쓰는가'],
 body_sculpture:['친구의 자세에 내 자세를 어떻게 이어 붙였나요?','앞 친구의 모양을 보고 높이나 방향을 정하는가'],
 rhythm_clapping:['서로 소리를 맞추려고 무엇을 들었나요?','모둠의 빠르기에 맞춰 소리를 내는가'],
 kpop_easy_challenge:['가장 따라 하기 쉬웠던 동작은 무엇이고, 왜 쉬웠나요?','네 박자마다 동작을 바꿔 이어 가는가'],
 ribbon_gymnast:['동그라미를 크게 그리려면 어디부터 움직여야 했나요?','손목만이 아니라 팔 전체로 그리는가'],
 story_drama_relay:['말없이도 장면이 이어지게 하려고 무엇을 정했나요?','앞 장면의 끝을 보고 다음 장면을 시작하는가'],
 art_gallery_critic:['가장 기억에 남는 모둠의 장면은 무엇이었나요?','본 동작을 들어 좋았던 까닭을 말하는가'],
 talchum_korea:['무릎을 굽혔다 펼 때 어떤 느낌이 들었나요?','장단에 맞춰 무릎을 굽혔다 펴는가'],
 world_folk_dance:['세 나라의 춤은 발을 쓰는 방법이 어떻게 달랐나요?','춤마다 손짓과 발 디딤을 다르게 하는가'],
 musical_scene_maker:['혼자 추는 장면을 돋보이게 하려고 나머지는 어떻게 했나요?','장면이 바뀔 때 자리와 움직임을 바꾸는가'],
 music_jumprope:['줄이 없어도 줄넘기처럼 보이게 하려면 어디에 신경 써야 하나요?','손목 돌리기와 발 디딤의 때가 맞는가'],
 flashmob_creator:['어떤 차례로 합류하니 가장 놀라웠나요?','합류할 박자를 기다렸다가 들어가는가'],
 'exp-phone-41':['무거운 상자를 들 때 걸음과 팔이 어떻게 달라졌나요?','무게에 따라 걸음과 허리의 모양을 바꾸는가'],
 'exp-phone-42':['같은 동작인데 빠르기를 바꾸니 무엇이 달라 보였나요?','느리게 할 때도 동작을 끊지 않는가'],
 'exp-phone-43':['층이 바뀌는 것을 어떻게 보여 줬나요?','옆걸음을 이어 가며 몸의 높이를 바꾸는가'],
 'exp-phone-45':['동작이 늘어날 때 순서를 어떻게 기억했나요?','동작과 동작 사이를 자연스럽게 잇는가'],
 'exp-phone-49':['짝이 바꾼 곳을 어떻게 찾았나요?','짝의 몸 전체를 살펴보며 따라 하는가'],
 'exp-phone-50':['짝의 마지막 자세에서 어떤 동작이 떠올랐나요?','짝이 멈춘 자세에서 그대로 시작하는가'],
 'exp-tablet-12':['네 사람의 일이 이어지게 하려고 무엇을 맞췄나요?','앞 친구의 동작이 끝나는 때에 맞춰 움직이는가'],
 'exp-tablet-13':['파도가 끊기지 않게 하려면 누구를 봐야 했나요?','앞사람의 팔을 보고 차례로 이어받는가'],
 'exp-tablet-14':['어떤 글자가 몸으로 만들기 가장 어려웠나요?','글자를 정하고 저마다 맡은 부분을 만드는가'],
 'exp-tablet-15':['다 같이 할 때와 차례로 할 때, 분수가 어떻게 달라 보였나요?','옆걸음과 팔 올리기를 함께 이어 가는가'],
 'exp-tablet-16':['상자가 진짜처럼 보이려면 네 사람이 무엇을 맞춰야 했나요?','상자의 크기를 지키며 함께 걷는가'],
 'exp-tablet-17':['내 이름 스텝에서 가장 나다운 동작은 무엇인가요?','글자마다 발 동작을 다르게 정하는가'],
 'exp-tablet-20':['짝에게 동작을 알려 줄 때 무엇을 먼저 보여 줬나요?','짝이 따라 할 때까지 천천히 보여 주는가'],
 'breath-pacer-478':['어떤 숨이 가장 편했나요?','어깨의 힘을 빼고 편하게 숨 쉬는가'],
 'aed-defibrillator-pad':['“손을 떼세요”라는 말을 들으면 왜 모두 물러나야 하나요?','안내 말을 듣고 손을 떼는 신호를 보이는가'],
 'water-rescue-throw':['왜 물에 들어가지 않고 도와야 하나요?','어른을 부르는 말을 먼저 하는가'],
 'heatwave-pm25-shield':['오늘 날씨라면 우리 수업에서 무엇을 바꿀까요?','날씨를 까닭으로 들어 장소나 시간을 바꾸는가'],
 'rice-treatment-firstaid':['아플 때 계속 움직이면 왜 안 되나요?','멈추고 어른에게 알리는 말을 하는가'],
 'safety-playground':['놀이 기구를 타기 전에 무엇을 먼저 살펴야 하나요?','차례와 앞사람의 자리를 살피는가'],
 'safety-bike':['타기 전에 살필 것 세 가지를 말할 수 있나요?','내려서 끌고 가야 할 곳을 골라내는가'],
 'safety-winter':['언 길을 만나면 어떻게 할까요?','손을 빼고 좁은 걸음으로 걷는 모습을 보이는가'],
 'safety-head-bump':['친구가 괜찮다고 해도 왜 어른에게 알려야 하나요?','쉬어야 하는 까닭을 자기 말로 말하는가'],
};

/** 질문은 있고 볼 것만 없던 활동. */
const LOOK:Readonly<Record<string,string>>={
 // 준비물 없는 놀이
 'phone-play-001':'‘출동’이 들릴 때까지 몸을 멈추고 기다리는가','phone-play-004':'짝의 손 높이를 계속 살피며 움직이는가','phone-play-006':'앞뒤 동작을 견주어 빠진 것을 찾는가',
 'phone-play-007':'짝의 손바닥 신호를 보고 움직임을 바꾸는가','phone-play-008':'친구와 달라도 자기 동작을 지키는가','phone-play-011':'바꾼 뒤 새 뜻에 맞는 동작을 하는가',
 'phone-play-014':'마지막 동작부터 차례로 되짚는가','phone-play-015':'발 모양을 바꿀 때 흔들리지 않고 서는가','phone-play-016':'디딘 발을 그대로 두고 천천히 그리는가',
 'phone-play-017':'짝의 팔 높이를 보고 맞추는가','phone-play-018':'뒤꿈치를 천천히 내리는가','phone-play-019':'발을 그대로 두고 팔의 방향을 바꾸는가',
 'phone-play-020':'손과 발이 서로 다른 일을 이어 가는가','phone-play-024':'넓게와 좁게를 뚜렷이 다르게 나타내는가','phone-play-027':'중심을 천천히 옮기며 느낌을 살피는가',
 'phone-play-028':'마주 본 짝의 반대쪽 손을 쓰는가','phone-play-029':'세 장면이 서로 다르게 보이는가','phone-play-030':'점과 쉼표에서 멈추는 길이가 다른가',
 'phone-play-032':'느린 동작에서도 사건이 이어져 보이는가','phone-play-033':'네 번째 박자에 자기 동작을 넣는가','phone-play-034':'끝 자세에서 함께 멈추는가',
 'phone-play-037':'짝의 몸짓과 이어지는 대답을 하는가','phone-play-038':'쉬는 박자에 몸을 멈추는가','phone-play-039':'둥근 선과 뾰족한 선에서 힘을 다르게 쓰는가',
 'phone-play-042':'나간 만큼 걸음 수를 세며 돌아오는가','phone-play-044':'움직일 때마다 처음 자리로 돌아오는가','phone-play-045':'둘레를 살피고 동작의 크기를 정하는가',
 'phone-play-047':'앞을 보며 발 간격을 바꾸는가','phone-play-053':'두 동작을 빠뜨리지 않고 이어 하는가','phone-play-056':'쉬는 곳은 편하게 멈추고 있는가',
 'phone-play-057':'짝과 같은 방법으로 횟수를 세는가','phone-play-059':'마지막까지 걸음의 빠르기가 비슷한가','phone-play-060':'해 보고 느낀 점으로 동작을 바꾸는가',
 'phone-play-065':'말하지 않고 눈으로 때를 맞추는가','phone-play-067':'다른 친구의 움직임과 이어지게 움직이는가','phone-play-069':'상대의 손 신호에 맞춰 걸음을 바꾸는가',
 'phone-play-070':'신호를 주지 못한 친구를 먼저 챙기는가','phone-play-076':'짝의 차례가 끝나기를 기다리는가','phone-play-077':'모둠이 정한 뜻대로 몸으로 나타내는가',
 'phone-play-078':'짝에게 할 수 있는 동작을 먼저 묻는가','phone-play-079':'짝의 길을 살피며 자기 길로 걷는가','phone-play-080':'멈추고 둘레를 본 다음 팔을 펴는가',
 'phone-play-081':'발은 그대로 두고 팔로만 모양을 만드는가','phone-play-085':'되풀이되는 규칙을 말로 설명하는가','phone-play-087':'높이와 방향을 모두 맞추는가',
 'phone-play-089':'쉬는 친구가 돌아올 방법을 함께 정하는가','phone-play-090':'말과 달랐던 한 곳을 찾아 고치는가','phone-play-091':'움직이기 앞과 뒤의 느낌을 견주는가',
 'phone-play-094':'숨을 참지 않고 팔을 천천히 움직이는가','phone-play-097':'동작을 작게 줄여 차분하게 인사하는가','phone-play-098':'몸을 가만히 두고 눈으로 먼저 찾는가',
 'phone-play-099':'옆 친구의 손이 닿을 때까지 기다리는가','phone-play-100':'자기가 지킬 약속을 몸짓과 말로 나타내는가','phone-play-101':'혼자 남은 친구를 불러 함께 서는가',
 'phone-play-105':'모둠이 함께 동작을 마치고 줄을 지우는가',
 // 저학년 놀이
 'low-animal-parade':'그림이 바뀌면 걸음도 바꾸는가','low-animal-freeze':'“얼음!” 소리에 몸을 멈추는가','low-animal-bear':'발소리를 줄이며 살살 걷는가','low-animal-bigsmall':'크게와 작게를 뚜렷이 다르게 하는가',
 'low-animal-fastslow':'빠르기를 바꾸며 제자리를 지키는가','low-animal-jump':'무릎을 굽히고 살짝 내려서는가','low-animal-fly':'옆 친구와 닿지 않게 팔을 펴는가','low-animal-balance':'한곳을 보며 천천히 서는가','low-animal-sleep':'몸의 힘을 천천히 빼는가',
 'low-story-forest':'이야기에 맞춰 몸을 넘고 숙이는가','low-story-sea':'바다 친구마다 움직임을 다르게 하는가','low-story-space':'천천히 떠다니는 느낌을 몸으로 나타내는가','low-story-rain':'날씨가 바뀌면 걸음도 바꾸는가',
 'low-story-firefighter':'일마다 몸 쓰는 방법을 바꾸는가','low-story-snowman':'천천히 힘을 빼며 녹는가','low-story-invent':'모둠이 정한 걷는 법을 함께 하는가',
 'low-ball-balloon':'풍선을 끝까지 보며 움직이는가','low-ball-roll':'공을 보낼 곳을 보고 손을 뻗는가','low-ball-stop':'공이 오는 쪽으로 먼저 가는가','low-ball-around':'공을 떨어뜨리지 않게 두 손을 바꿔 쓰는가',
 'low-ball-carry':'고개를 들고 천천히 걷는가','low-ball-toss':'콩주머니를 끝까지 보고 두 손으로 잡는가','low-ball-pair-toss':'짝이 볼 때까지 기다렸다 던지는가','low-ball-basket':'거리에 따라 힘을 바꾸는가',
 'low-ball-bounce':'공이 올라올 때를 기다려 잡는가','low-ball-kick':'공을 살살 밀고 발로 멈추는가',
 'low-street-tail':'친구와 부딪치지 않게 몸을 돌리는가','low-street-gate':'높이에 맞춰 몸을 낮추는가','low-street-hopscotch':'한 발과 두 발을 바꿔 가며 내려서는가','low-street-shadow':'친구를 밀지 않고 그림자를 밟는가',
 'low-street-stones':'콩주머니를 떨어뜨리지 않고 걷는가','low-street-circle':'옆 친구의 걸음에 맞춰 둥글게 걷는가',
 'low-learn-letter':'글자 모양에 맞게 몸을 펴고 굽히는가','low-learn-shape':'뾰족한 곳과 둥근 곳을 다르게 만드는가','low-learn-count':'수에 맞게 세고 멈추는가','low-learn-split':'두 수를 손이나 몸으로 나누어 보이는가',
 'low-learn-side':'왼쪽과 오른쪽을 스스로 떠올려 움직이는가','low-learn-clock':'짧은바늘과 긴바늘을 다르게 나타내는가','low-learn-measure':'반대말을 반대 움직임으로 나타내는가','low-learn-pattern':'다음에 올 동작을 먼저 준비하는가',
 'low-habit-hands':'손등과 손가락 사이도 빠뜨리지 않는가','low-habit-teeth':'앞니와 어금니를 나누어 닦는 흉내를 내는가','low-habit-posture':'등을 펴고 앞을 보며 걷는가','low-habit-crossing':'멈추고, 양쪽을 보고, 손을 드는가',
 'low-habit-line':'앞사람과 사이를 두고 걷는가','low-habit-stairs':'한 칸씩 천천히 오르내리는 모습을 보이는가','low-habit-wrong':'틀린 곳을 찾아 바른 동작을 보여 주는가',
 'low-season-spring':'작은 몸에서 큰 몸으로 천천히 자라는가','low-season-summer':'헤엄과 물놀이를 다르게 나타내는가','low-season-autumn':'잎이 떨어지는 모습을 천천히 나타내는가','low-season-winter':'미끄러지는 느낌을 몸으로 나타내는가',
 'low-season-school':'하는 일에 맞게 움직임을 바꾸는가','low-season-friend':'친구를 보며 먼저 인사하는가','low-season-cheer':'손과 발의 소리를 함께 맞추는가','low-season-sports':'종목마다 다른 힘을 쓰는 모습을 보이는가',
 'low-calm-balloon':'배가 부풀고 줄어드는 것을 느끼는가','low-calm-snowman':'힘을 줬다가 천천히 빼는가','low-calm-flower':'천천히 들이마시고 길게 내쉬는가','low-calm-squeeze':'힘을 준 곳과 뺀 곳의 차이를 말하는가',
 'low-calm-wave':'작은 움직임으로 편하게 쉬는가','low-calm-hug':'숨을 고르며 편안한 표정이 되는가',
 'low-ring-cat':'친구를 밀지 않고 문을 열고 닫는가','low-ring-house':'걸으면서 빈집을 찾는가','low-ring-dice':'나온 수만큼 세며 움직이는가','low-ring-guard':'나가기 전에 둘레를 살피는가',
 'low-ring-limbo':'앞을 보며 무릎을 굽혀 낮추는가','low-ring-fruit':'이름을 듣고 나서 움직이는가','low-ring-typhoon':'바람 세기에 따라 힘을 다르게 쓰는가','low-ring-parachute':'친구와 같은 때에 올리고 내리는가',
 'low-sense-quiet':'공이 닿을 때 손을 살짝 당기는가','low-sense-weight':'무게에 따라 무릎과 걸음이 달라지는가','low-sense-resthome':'스스로 쉬고 다시 돌아오는가','low-sense-paper':'공이 간 길을 보고 모양을 고치는가',
 // 혼자 하는 놀이
 'solo-battle-rps':'소리에 맞춰 몸 전체로 모양을 내는가','solo-battle-feint':'속임 동작에도 끝까지 지켜보는가','solo-battle-dodge':'공이 오는 길을 보고 한 걸음만 옮기는가','solo-tale-museum':'불빛이 오면 그대로 멈추는가',
 'solo-record-ten':'마음속으로 고르게 세는가','solo-record-sock':'거리를 스스로 정하고 힘을 맞추는가','solo-sound-echo':'박자를 끝까지 듣고 되돌려 주는가','solo-riddle-spot':'팔과 다리를 차례로 살피는가',
 'solo-riddle-code':'동작과 숫자를 짝지어 기억하는가','solo-tale-kitchen':'몸을 작게 웅크리고 기다리는가','solo-tale-ship':'발을 벌리고 무릎을 굽혀 버티는가','solo-tale-space':'부품의 모양을 몸으로 바꿔 가며 만드는가',
 'solo-tale-egg':'알이 흔들리지 않게 걸음을 바꾸는가','solo-record-cups':'디딘 발을 바닥에 붙이고 서는가','solo-record-eraser':'앞을 보며 손등을 편평하게 지키는가','solo-record-paper':'종이가 떨어지는 쪽으로 몸을 옮기는가',
 'solo-battle-keeper':'차는 발을 보고 미리 준비하는가','solo-battle-mistake':'자기가 고른 차례와 견주어 보는가','solo-sound-keep':'소리가 없어도 같은 빠르기로 걷는가','solo-sound-explore':'소리의 느낌을 몸으로 바꿔 나타내는가',
 'solo-sound-slow':'느려질수록 동작도 천천히 잇는가','solo-sound-body':'박자마다 다른 소리를 고르는가','solo-riddle-add':'들은 수만큼 빠뜨리지 않고 움직이는가','solo-riddle-next':'되풀이되는 것을 찾아 다음을 짐작하는가',
 'solo-riddle-frog':'말을 듣고 한 번 생각한 뒤 움직이는가','solo-make-move':'빠르기와 크기를 바꿔 가며 고르는가','solo-make-dance':'칸과 칸 사이를 이어서 추는가',
};

/** 마칠 때 물어볼 것과 하는 동안 볼 것. 목록에 없는(정리된) 활동이면 undefined. */
export function activityClosing(id:string):ActivityClosing|undefined{
 const both=Object.hasOwn(BOTH,id)?BOTH[id]:undefined,course=COURSE_BY_ID.get(id),evaluation=activityEvaluation(id);
 // 단계별 활동은 가장 긴 단계(중심 놀이)에서 볼 것을 쓰고, 거기에 없으면 처음 적힌 것을 쓴다.
 const watch=course&&[...course.stages].sort((a,b)=>b.minutes-a.minutes).find(s=>s.watch)?.watch;
 const question=both?.[0]??getSignatureGame(id)?.reflection??LOW_PLAY_BY_ID.get(id)?.question??course?.question??SOLO_PLAY_BY_ID.get(id)?.question??THINK_BY_ID.get(id)?.question??mainOf(id)?.reflection??PHONE_PLAY_BY_ID.get(id)?.check??evaluation?.self[0];
 const look=evaluation?.look??both?.[1]??THINK_BY_ID.get(id)?.look??watch??(Object.hasOwn(LOOK,id)?LOOK[id]:undefined);
 return question&&look?{question,look}:undefined;
}
