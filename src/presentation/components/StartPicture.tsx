import {START_FRAME_ALT,startPicture,type StartFrame} from '../../domain/startPictures';
import './StartPicture.css';

/**
 * 시작 화면의 자리 그림 한 장과 한 줄 글. 정해 둔 활동(startPictures.ts)에만 나온다.
 * 어린이는 배치 그림(LayoutDiagram)의 어린이와 같은 모양이고, 색은 글자색 하나만 쓴다: 어두운 화면·고대비에서도 보이고 색으로 뜻을 나누지 않는다.
 * 문단(<p>) 안에도 들어가야 해서 span으로 그린다.
 */
const Kid=({x,y,s=1}:{x:number;y:number;/** 크기. 세 줄을 세울 때만 조금 줄인다. */s?:number})=><g className="sp-kid"><circle cx={x} cy={y-9*s} r={6*s}/><path d={`M${x-8*s} ${y+12*s}v${-8*s}a${8*s} ${8*s} 0 0 1 ${16*s} 0v${8*s}z`}/></g>;
const Tv=()=><g className="sp-tv"><rect x={50} y={3} width={60} height={12} rx={3}/><path d="M77 5.5l8 3.5-8 3.5z"/></g>;
/** 화살표. both면 양쪽에 촉이 있다(마주 보기). */
function Arrow({x1,y1,x2,y2,both}:{x1:number;y1:number;x2:number;y2:number;both?:boolean}){
 const deg=Math.atan2(y2-y1,x2-x1)*180/Math.PI,head=(x:number,y:number,turn:number)=><path d="M-5 -4L0 0L-5 4" transform={`translate(${x} ${y}) rotate(${turn})`}/>;
 return <g className="sp-arrow"><path d={`M${x1} ${y1}L${x2} ${y2}`}/>{head(x2,y2,deg)}{both&&head(x1,y1,deg+180)}</g>;
}
const kids=(at:readonly (readonly [number,number])[],s?:number)=>at.map(([x,y])=><Kid key={`${x} ${y}`} x={x} y={y} s={s}/>);
function Frame({frame}:{frame:StartFrame}){
 switch(frame){
  case 'spread':return <><Tv/>{kids([[34,50],[80,46],[126,50],[57,84],[103,84]])}</>;
  case 'pairs':return <><Tv/>{[24,94].map(x=><g key={x}>{kids([[x,62],[x+42,62]])}<Arrow x1={x+13} y1={60} x2={x+29} y2={60} both/></g>)}</>;
  case 'line':return <><Tv/>{kids([62,98].flatMap(x=>[36,62,88].map(y=>[x,y] as const)),.8)}<Arrow x1={130} y1={30} x2={130} y2={94}/></>;
  case 'teams':return <><Tv/><path className="sp-hint" d="M80 24V98"/>{kids([[26,48],[56,48],[41,82],[104,48],[134,48],[119,82]])}</>;
  case 'walk':return <><Tv/>{kids([[26,50],[84,42],[136,56],[50,84],[110,86]])}<Arrow x1={38} y1={50} x2={54} y2={50}/><Arrow x1={84} y1={58} x2={84} y2={72}/><Arrow x1={124} y1={52} x2={108} y2={46}/><Arrow x1={62} y1={80} x2={76} y2={70}/><Arrow x1={122} y1={84} x2={138} y2={80}/></>;
  case 'startLine':return <><Tv/>{kids([[80,36],[32,80],[64,80],[96,80],[128,80]])}<path className="sp-hint" d="M14 96H146"/>{[32,64,96,128].map(x=><Arrow key={x} x1={x} y1={62} x2={x} y2={50}/>)}</>;
  case 'around':return <><Tv/><rect className="sp-hint" x={58} y={46} width={44} height={28} rx={4}/>{kids([[80,36],[124,62],[80,96],[36,62]],.8)}<Arrow x1={96} y1={30} x2={114} y2={42}/><Arrow x1={116} y1={80} x2={98} y2={92}/><Arrow x1={62} y1={92} x2={44} y2={80}/><Arrow x1={44} y1={42} x2={62} y2={30}/></>;
 }
}
/** line=false면 그림만 그린다(바로 옆에 이미 한 줄 안내가 있을 때). */
export function StartPicture({id,line=true,className=''}:{id:string;line?:boolean;className?:string}){
 const picture=startPicture(id);
 if(!picture)return null;
 return <span className={`start-picture ${className}`} data-start-picture={picture.frame}>
  <svg viewBox="0 0 160 100" role="img" aria-label={`자리 그림: ${START_FRAME_ALT[picture.frame]}`}><Frame frame={picture.frame}/></svg>
  {line&&<span className="sp-line">{picture.line}</span>}
 </span>;
}
