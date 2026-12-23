/**
 * 누르는 순간 꺼지는 단추용. disabled로 끄면 키보드 위치가 사라지므로,
 * 꺼진 모습과 안내만 주고(aria-disabled) 누름은 무시한다.
 */
export const softDisabled=(off:boolean,press:()=>void)=>({'aria-disabled':off||undefined,onClick:()=>{if(!off)press();}});
