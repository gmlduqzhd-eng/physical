import {seededRandom} from '../funLoop.js';

/**
 * 우리 반 보스전의 '숨은 차례': 보스의 약점 둘이 어떤 차례로 나오는지는 화면에 적지 않는다.
 * 쉬는 신호마다 '다음 약점은 무엇일까요?'를 묻고, 아이들은 말 대신 몸으로 고른다. 답은 다음 신호에서 드러난다.
 * 맞히지 못해도 잃는 것이 없다(점수·보스의 힘은 이 물음과 이어져 있지 않다).
 */
/** swing: 왔다 갔다(가 나 쉬기 가 나 쉬기), pair: 두 번씩(가 가 쉬기 나 나 쉬기). 처음이라 이 둘만 둔다. */
export type Turn='swing'|'pair';
export const TURNS:readonly Turn[]=['swing','pair'];
export const TURN_NAME:Readonly<Record<Turn,string>>={swing:'왔다 갔다',pair:'두 번씩'};
/**
 * 이 판에서 자리(첫째·둘째·셋째 보스)마다 쓰는 차례. 같은 seed면 늘 같다.
 * 첫 보스는 늘 '왔다 갔다': 3~4학년도 익숙한 차례로 시작한다. 뒤의 보스 가운데 적어도 하나는 '두 번씩'이라 판마다 알아낼 것이 있다.
 * 보스 순서·약점 고르기(raidPlan)와 다른 난수 줄기를 써서, 이것을 더해도 지금까지의 판이 바뀌지 않는다.
 */
export function turnsFor(seed:number,count=3):Turn[]{
 const rnd=seededRandom(seed*6151+29);
 const turns=Array.from({length:count},(_,i):Turn=>i>0&&rnd()<0.5?'pair':'swing');
 if(count>1&&!turns.includes('pair'))turns[1+Math.floor(rnd()*(count-1))]='pair';
 return turns;
}
/** 그 신호에 약점 둘 가운데 몇째를 낼지 세는 수(짝수면 첫째, 홀수면 둘째). 세 번째 신호마다 쉬는 신호라 공격 신호만 센다. */
export const turnStep=(turn:Turn|undefined,index:number):number=>{const i=Math.max(0,index),rests=Math.floor(i/3);return turn==='pair'?rests:i-rests;};
/** 쉬는 신호에 묻는 글. 답(동작 이름·차례 이름)을 적지 않는다. '말 없이'라고 하지 않는다: '함께 세기' 판 규칙과 부딪힌다. */
export const ASK_NEXT='다음 약점은 무엇일까요? 말 대신 몸으로 미리 보여 줘요';
/** '두 번씩'의 둘째 신호 위에 붙는 짧은 줄: 같은 동작이 이어져도 새 신호인 것이 화면만으로 보인다. */
export const AGAIN='한 번 더!';
