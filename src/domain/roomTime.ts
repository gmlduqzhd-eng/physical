/** 수업방의 기본 활동 시간(초). 더하거나 뺀 시간은 방의 global_time_modifier에 쌓인다. */
export const ROOM_SECONDS=300;
interface RoomClock {started_at:string|null;global_time_modifier:number|null|undefined}
const modifierOf=(room:RoomClock)=>Number.isFinite(room.global_time_modifier)?Number(room.global_time_modifier):0;
/** 시작하고 지난 시간(초). 멈춰 있거나 시작 전이면 0. now는 서버 시각으로 맞춘 밀리초. */
export function roomElapsedSeconds(room:RoomClock,now:number):number{
 const start=room.started_at?new Date(room.started_at).getTime():NaN;
 return Number.isFinite(start)?Math.max(0,Math.floor((now-start)/1000)):0;
}
/** 화면에 보여 주는 남은 시간(초). 0 아래로는 내려가지 않는다. */
export const roomSecondsLeft=(room:RoomClock,now:number):number=>Math.max(0,ROOM_SECONDS-roomElapsedSeconds(room,now)+modifierOf(room));
/**
 * 지금 화면에 보이는 남은 시간에서 amount초를 더하거나 빼려면 저장할 global_time_modifier.
 * 시간이 끝나고 한참 지나 '+1분'을 눌러도 지난 시간에 묻히지 않고, 지금부터 1분이 된다.
 */
export const extendedTimeModifier=(room:RoomClock,amount:number,now:number):number=>Math.max(0,roomSecondsLeft(room,now)+amount)-ROOM_SECONDS+roomElapsedSeconds(room,now);
