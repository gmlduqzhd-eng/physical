import {LowPlay} from './LowPlay';
import {LowWrongPlay} from './LowWrongPlay';

/** 놀이에 맞는 화면을 고른다: 물방울이 틀리는 놀이만 제 화면을 쓰고 나머지는 그림 따라 하기 화면이다. */
export function LowPlayAny(props:Parameters<typeof LowPlay>[0]){
 return props.play.wrong?<LowWrongPlay {...props}/>:<LowPlay {...props}/>;
}
