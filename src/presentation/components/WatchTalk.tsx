import {watchTalkFor} from '../../domain/watchTalk';
import {AVAILABLE_GAMES} from '../../domain/gamesData';
import './WatchTalk.css';

/** 돌아보기에서 펼쳐 보는 '보고 말하기 문장'. 학생이 빈칸을 말로 채운다. */
export function WatchTalk({id}:{/** 활동 번호 */id:string|undefined}){
 const lines=watchTalkFor(AVAILABLE_GAMES.find(g=>g.type===id));
 return lines.length?<details className="watch-talk" data-watch-talk><summary>👀 보고 말하기 문장</summary><ul>{lines.map(l=><li key={l}>{l}</li>)}</ul></details>:null;
}
