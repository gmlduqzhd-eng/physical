/**
 * '오늘 수업'에서 '모둠 폰으로 하기'를 눌러 왔으면 그때의 오늘 수업 주소(학년이나 계획표의 차시까지)를 돌려준다.
 * 주소의 꼬리표 없이 돌아가면 보던 계획 대신 다른 계획이나 앞 반의 끝 화면이 나온다. 우리 앱의 오늘 수업 주소가 아니면 undefined.
 */
export function todayFrom(state:unknown):string|undefined{
 const from=(state as {from?:unknown}|null)?.from;
 return typeof from==='string'&&/^\/today(\?|$)/.test(from)?from:undefined;
}
