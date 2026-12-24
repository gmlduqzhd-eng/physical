export const SCREEN_LESSONS=[
 {id:'signals',title:'출동 신호 함께 듣기',goal:'출동이라는 말이 있을 때만 움직여요.',role:'말을 듣고 함께 움직여요. 다음 판에는 친구가 작은 동작을 제안해요.'},
 {id:'rhythm',title:'우리 반 불빛 합주',goal:'불빛에서 작은 동작, 빈 박자에서는 편하게 쉬어요.',role:'손뼉·발 디딤·작은 팔 동작을 모둠이 골라 함께 맞춰요.'},
 {id:'relay',title:'몸짓 이어 배달하기',goal:'앞사람의 작은 동작을 보고 다음 친구에게 이어요.',role:'기기는 고정해요. 세 사람씩 안전한 간격에서 신호 보내기·따라 하기·연결하기를 번갈아 해요.'},
] as const;
export type ScreenLessonId=typeof SCREEN_LESSONS[number]['id'];
export const SCREEN_ROUND_MS=20000;
/** Which movement a cue names, so the screen can draw it. `rest` is the empty beat. */
export type ScreenMove='open'|'wings'|'step'|'knees'|'rest';
/** 소리 내어 읽는 말. 화면 제목은 짧은 이름이라 따로 둔다. */
const MOVE_SAY:Record<Exclude<ScreenMove,'rest'>,string>={open:'손바닥을 펴요!',wings:'팔을 작게 펼쳐요!',step:'발을 번갈아 디뎌요!',knees:'양손으로 무릎을 짚어요!'};
/** 라운드를 시작하기 전에 한 번 읽는 말. 불빛 합주는 박자 소리를 들어야 하므로 이때만 말한다. */
export function sharedScreenIntro(id:ScreenLessonId,round:number,seated:boolean):string{
 if(id==='signals')return '출동이라는 말이 있을 때만 움직여요.';
 if(id==='relay')return '앞 친구의 동작을 보고 다음 친구에게 이어 줘요.';
 return `불빛이 켜지면 ${['손바닥을 펴요','팔을 작게 펼쳐요',seated?'무릎을 가볍게 짚어요':'발을 번갈아 디뎌요'][round%3]}. 꺼지면 쉬어요.`;
}
export const SCREEN_FINISH_LINE='세 판을 모두 마쳤어요. 편하게 쉬어요.';
export function sharedScreenCue(id:ScreenLessonId,round:number,elapsed:number,seated:boolean){
 const step=Math.floor(Math.max(0,elapsed)/3000),small=seated?'양손 무릎 가볍게 짚기':'제자리 발 번갈아 디디기';
 const moves=['손바닥 펴기','팔 작게 펼치기',small],kinds:ScreenMove[]=['open','wings',seated?'knees':'step'];
 if(id==='rhythm'){const beat=Math.floor(Math.max(0,elapsed)/600)%8,on=(beat+round)%2===0;return {title:on?moves[round%3]:'편하게 쉬는 박자',instruction:on?'불빛과 함께 작은 동작을 해요.':'친구를 보고 다음 박자를 기다려요.',symbol:on?'●':'·',step:beat,active:on,move:on?kinds[round%3]:'rest' as ScreenMove,say:''};}
 if(id==='relay')return {title:moves[(step+round)%3],instruction:['첫 친구가 신호를 보내요.','짝이 동작을 따라 해요.','다음 친구에게 작은 동작을 이어요.'][(step+round)%3],symbol:['1 → 2','2 → 3','3 → 1'][(step+round)%3],step,active:true,move:kinds[(step+round)%3],say:`${['첫 친구!','짝도 함께!','다음 친구!'][(step+round)%3]} ${MOVE_SAY[kinds[(step+round)%3] as Exclude<ScreenMove,'rest'>]}`};
 const on=(step+round)%3!==1,move=moves[(step+round)%3];return {title:(on?'출동! ':'')+move,instruction:on?'출동 신호예요. 편한 크기로 움직여요.':'출동이라는 말이 없어요. 멈춰서 기다려요.',symbol:on?'→':'Ⅱ',step,active:on,move:kinds[(step+round)%3],say:(on?'출동! ':'')+MOVE_SAY[kinds[(step+round)%3] as Exclude<ScreenMove,'rest'>]};
}
