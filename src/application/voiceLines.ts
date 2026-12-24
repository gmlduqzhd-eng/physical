/**
 * 여러 놀이가 똑같이 쓰는 짧은 말. '우리 선생님 목소리'로 녹음할 수 있는 말이 바로 이 목록이다.
 *
 * 화면에서 이 말을 할 때는 꼭 VOICE_LINES의 글을 그대로 읽힌다(그래야 녹음이 쓰인다). 다른 말과 한 문장으로 잇지 않는다:
 * 한 문장 안에서 사람 목소리와 기계 목소리가 섞이면 더 어색하다.
 */
export const VOICE_LINES={
 ready:'준비!',
 go:'시작!',
 stop:'그만!',
 five:'다섯!',four:'넷!',three:'셋!',two:'둘!',one:'하나!',
 ten:'10초 남았어요!',
 practice:'연습 판! 편하게 해 봐요.',
 main:'이제 본게임!',
 climax:'마지막 승부!',
 result:'결과 발표!',
 together:'같이 해요!',
 next:'다음 동작!',
 swap:'역할을 바꿔요!',
 rest:'잠깐 쉬어요.',
 look:'멈추고 선생님을 봐요.',
 gather:'모두 모여요!',
 good:'잘했어요!',
 great:'참 잘했어요!',
 done:'수고했어요! 이제 기록해 볼까요?',
 thanks:'수고했어요!',
 golden:'황금 신호! 점수 두 배!',
 // '거꾸로!' 뒤의 규칙은 놀이마다 달라 그 놀이가 이어서 말한다. 깜짝 이벤트 말은 짧게: 바로 다음 신호를 들어야 한다.
 reverse:'거꾸로!',
 freeze:'모두 얼음!',
 speed:'빨리빨리!',
} as const;
export type VoiceLineId=keyof typeof VOICE_LINES;

/** 녹음 화면에서 보여 줄 묶음과 순서. */
export const VOICE_LINE_GROUPS:ReadonlyArray<{title:string;ids:readonly VoiceLineId[]}>=[
 {title:'시작과 끝',ids:['ready','go','stop','look','gather']},
 {title:'마지막 10초',ids:['ten','five','four','three','two','one']},
 {title:'진행',ids:['practice','main','climax','result','together','next','swap','rest']},
 {title:'칭찬',ids:['good','great','thanks','done']},
 {title:'깜짝 이벤트',ids:['golden','reverse','freeze','speed']},
];

/** 띄어쓰기·문장부호가 달라도 같은 말로 본다. */
export const voiceLineKey=(text:string)=>text.replace(/[\s.,!?~…]/g,'');
const BY_KEY=new Map<string,VoiceLineId>((Object.keys(VOICE_LINES) as VoiceLineId[]).map(id=>[voiceLineKey(VOICE_LINES[id]),id]));
/** 읽을 말 전체가 목록의 한 마디와 같을 때만 그 이름을 돌려준다. */
export const voiceLineId=(text:string):VoiceLineId|null=>BY_KEY.get(voiceLineKey(text))??null;
