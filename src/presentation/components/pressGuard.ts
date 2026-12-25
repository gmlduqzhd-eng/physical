// 두 번 누름 막기: 화면이 바뀌며 같은 자리에 온 단추가 이어 눌리지 않게 한다. '오늘 수업'의 화면들이 함께 쓴다.
/** 다음 단계로 넘어온 직후 이 시간 안의 누름은 '두 번 누름'으로 본다. 화면이 바뀌어도 같은 자리에 '다음 ▶'이 있어 화면끼리 함께 센다. */
export const JUST_MOVED_MS=900;
let movedAt=-Infinity;
export const justMoved=()=>performance.now()-movedAt<JUST_MOVED_MS;
/** 시간을 다시 세거나 새 활동을 연 것처럼 '다음 ▶'이 손가락 밑으로 올 수 있는 때를 적어 둔다. */
export const holdNext=()=>{movedAt=performance.now();};
