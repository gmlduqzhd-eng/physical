import {MAP_TILES,mapView,type ClassProgress} from './classProgress';

/** 이번 수업(since~until)에 기록한 판으로 활동 발자국이 몇 칸 찼는지 끝 화면에 적는 한 줄. 기록한 판이 없으면 null. */
export function lessonMapLine(p:ClassProgress,since:number,until:number):string|null{
 const gained=p.plays.filter(x=>x.at>=since&&x.at<=until).length;
 if(gained<=0)return null;
 const {opened}=mapView(p);
 if(gained<=opened)return `활동 발자국이 ${gained}칸 찼어요!`;
 // 이번 수업 중에 한 바퀴를 넘겼다. 딱 채웠으면 새 발자국은 아직 0칸이다.
 return opened===0?`활동 발자국 ${MAP_TILES}칸을 다 채웠어요!`:`활동 발자국을 한 바퀴 다 돌았어요! 새 발자국 ${opened}/${MAP_TILES}칸`;
}
