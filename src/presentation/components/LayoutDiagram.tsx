import {KeepTogether} from './KeepTogether';
import {Link} from 'react-router-dom';
import {colorMark,layoutFor,type LayoutSpec} from '../../domain/layoutDiagrams';
import {printHref} from '../../domain/printSets';
import './LayoutDiagram.css';

const W=320,H=190;
/** 위에서 본 배치 그림. 표식 자리, 거리, 기기 거치 자리를 한 장에 보여 준다. 활동이 아니라 그림(spec)을 바로 줄 수도 있다. */
export function LayoutDiagram({activity='',spec=layoutFor(activity)}:{activity?:string;spec?:LayoutSpec}){
 const print=printHref(activity);
 if(!spec&&!print)return null;
 // 화면을 읽어 주는 도구에도 색 이름을 알려 준다.
 const marks=[...(spec?.labels??[]),...(spec?.pile??[])].filter(l=>colorMark(l));
 return <figure className="layout-diagram" data-layout={spec?.kind??'print'}>
  {spec&&<svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`배치 그림: ${spec.caption}${marks.length?` (${marks.join(', ')})`:''}`}><Shapes spec={spec}/></svg>}
  <figcaption>{spec&&<span><KeepTogether>{spec.caption}</KeepTogether></span>}{print&&<Link to={print} className="layout-print">🖨️ 인쇄용 표식·카드</Link>}</figcaption>
 </figure>;
}
/** 색 표식: 칠한 색 위에 화면과 같은 모양을 넣고 이름을 곁에 쓴다. 이름 자리는 거리 글과 겹치지 않게 그림마다 고른다. */
function Marker({x,y,label,square,above,small}:{x:number;y:number;label:string;square?:boolean;above?:boolean;small?:boolean}){
 const mark=colorMark(label),r=small?11:15;
 if(mark)return <g className="ld-marker ld-color" data-mark={mark.name}>{square?<rect x={x-r} y={y-r} width={r*2} height={r*2} rx={5} style={{fill:mark.color}}/>:<circle cx={x} cy={y} r={r} style={{fill:mark.color}}/>}<text className="ld-shape" x={x} y={y+5} textAnchor="middle">{mark.shape}</text><text className="ld-name" x={x} y={above?y-r-6:y+r+15} textAnchor="middle">{label}</text></g>;
 return <g className="ld-marker">{square?<rect x={x-15} y={y-15} width={30} height={30} rx={5}/>:<circle cx={x} cy={y} r={15}/>}<text x={x} y={y+5} textAnchor="middle">{label}</text></g>;
}
/** 문 하나 = 같은 색 표식 두 개. 이름은 두 표식 사이에 쓴다. */
function Gate({x,y,label}:{x:number;y:number;label:string}){
 const mark=colorMark(label);
 return <g className="ld-marker ld-color" data-mark={mark?.name}>{[y-25,y+25].map(cy=><g key={cy}><rect x={x-10} y={cy-10} width={20} height={20} rx={4} style={{fill:mark?.color}}/><text className="ld-shape" x={x} y={cy+5} textAnchor="middle">{mark?.shape}</text></g>)}<text className="ld-name" x={x} y={y+5} textAnchor="middle">{label}</text></g>;
}
function Device({x=W-28,y=22}:{x?:number;y?:number}){return <g className="ld-device"><rect x={x-11} y={y-15} width={22} height={30} rx={4}/><text x={x} y={y+30} textAnchor="middle">기기</text></g>;}
function Distance({x1,y1,x2,y2,label}:{x1:number;y1:number;x2:number;y2:number;label:string}){return <g className="ld-distance"><line x1={x1} y1={y1} x2={x2} y2={y2}/><text x={(x1+x2)/2} y={(y1+y2)/2-6} textAnchor="middle">{label}</text></g>;}
/** 교실을 위에서 본 그림의 앞쪽 TV와 책상(의자를 넣은 것), 서 있는 어린이. */
const RoomTv=()=><g className="ld-device"><rect x={W/2-34} y={6} width={68} height={12} rx={3}/><text x={W/2} y={32} textAnchor="middle">TV</text></g>;
const RoomDesk=({x,y,side}:{x:number;y:number;side?:boolean})=><g className="ld-room-desk"><rect className="ld-chair" x={side?x+20:x+10} y={side?y+10:y+17} width={side?7:20} height={side?20:9} rx={3}/><rect x={x} y={y} width={side?22:40} height={side?40:20} rx={3}/></g>;
const Child=({x,y}:{x:number;y:number})=><g className="ld-child"><circle cx={x} cy={y-8} r={5}/><path d={`M${x-7} ${y+11}v-7a7 7 0 0 1 14 0v7z`}/></g>;
function Shapes({spec}:{spec:LayoutSpec}){
 const labels=spec.labels;
 switch(spec.kind){
  case 'row':{const n=labels.length,gap=(W-80)/Math.max(1,n-1);return <><Device/>{spec.pile&&<g data-pile>{spec.pile.map((l,i)=><Marker key={l} x={34+i*44} y={24} label={l} small/>)}<text className="ld-name" x={200} y={29}>콘 {spec.pile.length}개</text></g>}{labels.map((l,i)=><Marker key={i} x={40+i*gap} y={110} label={l} above/>)}{n>1&&<Distance x1={40} y1={145} x2={40+gap} y2={145} label={spec.distance??''}/>}<text className="ld-note" x={W/2} y={180} textAnchor="middle">{spec.note??''}</text></>;}
  case 'grid':{const cols=spec.cols??3,rows=Math.ceil(labels.length/cols),named=labels.some(l=>colorMark(l)),gx=60,gy=named?62:48,x0=W/2-(cols-1)*gx/2,y0=named?26:H/2-(rows-1)*gy/2+6,below=named?46:28;return <><Device/>{labels.map((l,i)=><Marker key={i} x={x0+(i%cols)*gx} y={y0+Math.floor(i/cols)*gy} label={l} square/>)}<Distance x1={x0} y1={y0+(rows-1)*gy+below} x2={x0+gx} y2={y0+(rows-1)*gy+below} label={spec.distance??''}/></>;}
  case 'cross':return <><Device/>{[[0,-1,'앞'],[-1,0,'왼'],[1,0,'오'],[0,1,'뒤']].map(([dx,dy,l])=><Marker key={String(l)} x={W/2+Number(dx)*44} y={98+Number(dy)*44} label={String(l)} square/>)}<text className="ld-note" x={W/2} y={102} textAnchor="middle">●</text></>;
  // 색 표식은 아래에 이름이 붙어 조금 위로 모은다.
  case 'star':{const named=labels.some(l=>colorMark(l)),cy=named?90:100,ry=named?58:62;return <><Device/>{labels.map((l,i)=>{const a=-Math.PI/2+i*2*Math.PI/labels.length;return <Marker key={i} x={W/2+Math.cos(a)*68} y={cy+Math.sin(a)*ry} label={l}/>;})}<text className="ld-note" x={W/2} y={cy+4} textAnchor="middle">{spec.note??''}</text></>;}
  case 'targets':return <>{!spec.noDevice&&<Device/>}<line className="ld-line" x1={30} y1={160} x2={W-30} y2={160}/><text className="ld-note" x={W/2} y={180} textAnchor="middle">{spec.note??'던지는 선 · 앞에 사람 없음'}</text>{labels.map((l,i)=><Marker key={i} x={W/2+(i-(labels.length-1)/2)*70} y={spec.level?90:120-i*30} label={l} above/>)}</>;
  case 'wall':return <><rect className="ld-wall" x={20} y={20} width={W-40} height={10}/><text className="ld-note" x={W/2} y={46} textAnchor="middle">벽</text>{labels.map((l,i)=><Marker key={i} x={70+i*90} y={130} label={l}/>)}<Distance x1={W-40} y1={30} x2={W-40} y2={130} label={spec.distance??''}/><Device x={30} y={160}/></>;
  case 'lanes':{const n=labels.length,gap=(W-60)/n;return <><Device/>{labels.map((l,i)=><g key={i}><line className="ld-lane" x1={30+gap*(i+.5)} y1={50} x2={30+gap*(i+.5)} y2={165}/><Marker x={30+gap*(i+.5)} y={165} label="출" square/><Marker x={30+gap*(i+.5)} y={55} label={l}/></g>)}<text className="ld-note" x={16} y={110}>{spec.distance??''}</text></>;}
  case 'pair':{const step=labels.length>1?100/(labels.length-1):0;return <><Device x={30}/><Marker x={60} y={100} label="A"/><Marker x={200} y={100} label="B"/>{labels.map((l,i)=>spec.gates?<Gate key={i} x={262} y={56+i*96} label={l}/>:<Marker key={i} x={262} y={labels.length>1?50+i*step:100} label={l} square/>)}<Distance x1={75} y1={160} x2={185} y2={160} label={spec.distance??''}/></>;}
  case 'zones':return <><Device/>{labels.map((l,i)=><g key={i}><rect className="ld-zone" x={24+i*150} y={50} width={128} height={100} rx={10}/><text className="ld-zone-label" x={88+i*150} y={104} textAnchor="middle">{l}</text></g>)}</>;
  // 책상을 사이에 두고 마주 앉기: 양쪽에 앉은 자리, 가운데 테이프 선 또는 양쪽 끝 컵 문.
  case 'desk':{const seats=labels.map((l,i)=>({l,y:95+(i-(labels.length-1)/2)*56}));return <><rect className="ld-zone" x={84} y={34} width={152} height={122} rx={8}/>{[52,268].flatMap(x=>seats.map(({l,y})=><Marker key={`${x}${l}`} x={x} y={y} label={spec.gates&&x>W/2?'짝':l}/>))}
   {spec.gates?[98,222].flatMap(x=>[72,118].map(y=><circle key={`${x}${y}`} className="ld-cup" cx={x} cy={y} r={8}/>)):<line className="ld-line" x1={W/2} y1={40} x2={W/2} y2={150}/>}{spec.gates&&<line className="ld-lane" x1={116} y1={95} x2={204} y2={95}/>}<text className="ld-note" x={W/2} y={178} textAnchor="middle">{spec.note??''}</text></>;}
  case 'rings':return <><Device/><rect className="ld-zone" x={W/2-46} y={12} width={92} height={74} rx={4}/><rect className="ld-zone" x={W/2-20} y={30} width={40} height={38} rx={3}/><line className="ld-line" x1={60} y1={156} x2={W-60} y2={156}/><text className="ld-note" x={W/2} y={180} textAnchor="middle">{spec.note??''}</text><line className="ld-lane" x1={W/2} y1={148} x2={W/2} y2={94}/><text className="ld-note" x={W/2+44} y={124} textAnchor="middle">{spec.distance??''}</text></>;
  // 책상 그대로: 의자를 넣고, 모두 의자 오른쪽 통로에 선다.
  case 'keep':return <><RoomTv/>{[44,92,140].flatMap(y=>[18,96,174,252].map(x=><g key={`${x} ${y}`}><RoomDesk x={x} y={y}/><Child x={x+55} y={y+22}/></g>))}</>;
  // 책상 밀기: 책상은 양옆과 뒤쪽 벽에 붙이고, 가운데 빈 곳에 떨어져 선다.
  case 'push':return <><RoomTv/>{[38,82,126].flatMap(y=>[<RoomDesk key={`왼${y}`} x={6} y={y} side/>,<g key={`오${y}`} transform={`translate(${W} 0) scale(-1 1)`}><RoomDesk x={6} y={y} side/></g>])}{[58,112,166,220].map(x=><g key={x} transform={`translate(0 ${H}) scale(1 -1)`}><RoomDesk x={x} y={4}/></g>)}
   <rect className="ld-floor" x={48} y={42} width={W-96} height={112} rx={10}/>{[72,122].flatMap(y=>[88,136,184,232].map(x=><Child key={`${x} ${y}`} x={x} y={y}/>))}</>;
  // 학교 지도: 건물과 나무 사이의 지점. 선은 지점을 잇는 길이고, 차례는 모둠이 정한다.
  case 'route':{const spots=[[60,48],[128,30],[214,44],[276,92],[190,138],[62,142]];return <><rect className="ld-zone" x={98} y={62} width={82} height={44} rx={4}/><text className="ld-zone-label" x={139} y={89} textAnchor="middle">학교 건물</text><polygon className="ld-lane" fill="none" points={spots.map(p=>p.join()).join(' ')}/>{labels.map((l,i)=><Marker key={l} x={spots[i][0]} y={spots[i][1]} label={l}/>)}<Child x={128} y={156}/><text className="ld-note" x={128} y={182} textAnchor="middle">{spec.note}</text></>;}
  case 'compass':return <>{[[0,-62],[92,0],[0,62],[-92,0]].map(([dx,dy],i)=><g key={labels[i]}><line className="ld-lane" x1={W/2+dx*.25} y1={95+dy*.3} x2={W/2+dx*.8} y2={95+dy*.72}/><Marker x={W/2+dx} y={95+dy} label={labels[i]} square/></g>)}<Child x={W/2} y={96}/></>;
  case 'circle':return <><circle className="ld-lane" fill="none" cx={W/2} cy={98} r={66}/>{[0,1,2,3,4,5].map(i=>{const a=-Math.PI/2+i*Math.PI/3;return <Child key={i} x={W/2+Math.cos(a)*96} y={98+Math.sin(a)*68}/>;})}<text className="ld-note" x={W/2} y={102} textAnchor="middle">{spec.note}</text></>;
  case 'duel':return <>{[60,230].map(x=><g key={x}><Child x={x-28} y={96}/><Child x={x+58} y={96}/><rect className="ld-zone" x={x+5} y={86} width={20} height={20} rx={3}/><text className="ld-note" x={x+15} y={126} textAnchor="middle">{spec.note}</text></g>)}<Distance x1={130} y1={60} x2={190} y2={60} label="떨어져요"/></>;
  // 우물고누: 귀퉁이 넷과 가운데. 아래쪽 변에는 길이 없다.
  case 'gonu':{const [l,r,t,b]=[92,228,30,150],mx=W/2,my=(t+b)/2;return <><path className="ld-path" d={`M${l} ${b}V${t}H${r}V${b}M${l} ${t}L${r} ${b}M${r} ${t}L${l} ${b}`}/><ellipse className="ld-zone" cx={mx} cy={b+8} rx={30} ry={14}/><text className="ld-note" x={mx} y={b+12} textAnchor="middle">{spec.note}</text><circle className="ld-spot" cx={mx} cy={my} r={9}/>{[[l,t,0],[l,b,0],[r,t,1],[r,b,1]].map(([x,y,who])=><Marker key={`${x} ${y}`} x={x} y={y} label={labels[who]} square={who===1}/>)}</>;}
  // 8자 길: 넓은 길 두 고리가 가운데에서 만난다. 끊긴 두 곳이 다리다.
  case 'eight':return <><path className="ld-track" d="M160 95C132 40 44 32 44 95S132 150 160 95S276 32 276 95S188 150 160 95"/>{[[84,48],[236,142]].map(([x,y])=><g key={x}><rect className="ld-gap" x={x-10} y={y-20} width={20} height={40}/><text className="ld-note" x={x} y={y<95?y-22:y+34} textAnchor="middle">{spec.note}</text></g>)}</>;
  // 두 편이 마주 서는 경기장. gates면 양 끝에 끝 칸을, level이면 가운데에 가로로 늘인 줄을 그린다.
  case 'court':{const mid=W/2;return <><rect className="ld-lane" fill="none" x={20} y={28} width={W-40} height={120}/>{spec.gates?<>{[20,W-64].map((x,i)=><g key={x}><rect className="ld-zone" x={x} y={28} width={44} height={120}/><text className="ld-note" x={i?W-42:42} y={168} textAnchor="middle">{labels[i]}</text></g>)}</>:spec.level?<path className="ld-path" d={`M64 92Q${mid} 150 ${W-64} 92`}/>:<line className="ld-path" x1={mid} y1={28} x2={mid} y2={148}/>}{spec.level?<>{[48,W-48].map(x=><Child key={x} x={x} y={88}/>)}{[mid-24,mid,mid+24].map(x=><Child key={x} x={x} y={60}/>)}</>:spec.gates?[[92,62],[92,118],[126,90],[W-92,62],[W-92,118],[W-126,90]].map(([x,y])=><Child key={`${x} ${y}`} x={x} y={y}/>):[mid-70,mid+70].map(x=><Child key={x} x={x} y={90}/>)}{spec.note&&<text className="ld-note" x={mid} y={168} textAnchor="middle">{spec.note}</text>}</>;}
  case 'field':return <><line className="ld-line" x1={90} y1={158} x2={W-90} y2={158}/>{[[222,118],[222,42],[98,42],[98,118]].map(([x,y],i)=><Marker key={labels[i]} x={x} y={y} label={labels[i]}/>)}<circle className="ld-zone" cx={W/2} cy={80} r={16}/><Child x={W/2} y={146}/>{[[50,60],[W-50,60],[W/2,30]].map(([x,y])=><Child key={x} x={x} y={y}/>)}<text className="ld-note" x={W/2} y={180} textAnchor="middle">{spec.note}</text></>;
  case 'stones':return <><line className="ld-line" x1={30} y1={48} x2={W-30} y2={48}/><line className="ld-line" x1={30} y1={142} x2={W-30} y2={142}/>{[70,130,190,250].map(x=><g key={x}><rect className="ld-zone" x={x-7} y={26} width={14} height={22} rx={2}/><Child x={x} y={158}/></g>)}<Distance x1={W/2} y1={56} x2={W/2} y2={134} label=""/><text className="ld-note" x={W/2+10} y={99}>{spec.distance}</text></>;
  case 'carry':return <>{!spec.noDevice&&<Device/>}<Marker x={50} y={110} label="출" square/><Marker x={W-50} y={110} label="도" square/><line className="ld-lane" x1={70} y1={110} x2={W-70} y2={110}/><text className="ld-note" x={W/2} y={96} textAnchor="middle">{labels[0]??''}</text><text className="ld-note" x={W/2} y={140} textAnchor="middle">{spec.distance??''}</text></>;
 }
}
