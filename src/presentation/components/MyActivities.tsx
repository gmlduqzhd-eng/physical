import {useState} from 'react';
import {Link} from 'react-router-dom';
import {homeGame,mergedTargetId} from '../../domain/homeCatalog';
import {readRecentActivities} from '../../application/recentActivities';
import {readFavorites} from '../../application/useActivityFavorites';
import './MyActivities.css';

const MAX=4;
/** 다른 활동에 합쳐진 예전 번호로 담아 둔 것도 지금 번호로 바꿔 보여 준다. */
const games=(ids:readonly string[])=>[...new Set(ids.map(id=>mergedTargetId(id)??id))].flatMap(id=>{const g=homeGame(id);return g?[g]:[];}).slice(0,MAX);

/**
 * 활동 찾기 맨 위 한 줄: 이 기기에서 지난번에 한 활동과 즐겨찾기. 처음 화면에 있던 줄을 옮겨 왔다.
 * 아직 아무것도 없으면 아무것도 보이지 않는다. 화면을 여는 동안에는 바뀌지 않게 열 때 한 번만 읽는다(카드의 ☆를 눌러도 목록이 밀리지 않게).
 */
export function MyActivities({returnTo}:{returnTo:string}){
 const [rows]=useState(()=>[{id:'recent',label:'지난번에 한 활동',list:games(readRecentActivities())},{id:'favorites',label:'★ 즐겨찾기',list:games([...readFavorites()].reverse())}].filter(r=>r.list.length>0));
 if(!rows.length)return null;
 return <div className="my-activities" data-my-activities>{rows.map(r=><nav key={r.id} aria-label={r.label.replace('★ ','')} data-my-row={r.id}><p>{r.label}</p><ul>{r.list.map(g=><li key={g.type}><Link to={`/play/${g.type}?${new URLSearchParams({returnTo})}`}><span aria-hidden="true">{g.emoji}</span> {g.name}</Link></li>)}</ul></nav>)}</div>;
}
