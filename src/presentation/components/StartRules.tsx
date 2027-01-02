import {KeepTogether} from './KeepTogether';
import './StartRules.css';

/**
 * 활동 시작 화면의 규칙 세 줄. 어느 활동이든 차례가 같다: 제목 → 규칙 세 줄 → ▶ 시작 → 나머지(준비물·안전·바꾸기).
 * 글씨 크기는 화면마다 자리에 맞춘 className이 정하고, 모양(번호와 글)은 여기 한 곳에서 정한다.
 */
export function StartRules({rules,className='',label='놀이 규칙 세 줄'}:{rules:readonly string[];className?:string;label?:string}){
 return <ol className={`start-rules ${className}`} aria-label={label} data-start-rules>{rules.map((rule,i)=><li key={rule}><span aria-hidden="true">{i+1}</span><span><KeepTogether>{rule}</KeepTogether></span></li>)}</ol>;
}
