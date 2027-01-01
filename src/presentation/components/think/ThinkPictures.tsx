import type {ReactNode} from 'react';
import type {ThinkBoard} from '../../../domain/think/index';

/** 위에서 본 경기장: ● 나, ○ 우리 편, △ 상대, 번호가 붙은 화살표는 고를 길. 자료의 자리(0~100)를 열 배로 그린다. */
export function BoardPicture({board,answer}:{board:ThinkBoard;/** 까닭을 보여 줄 때의 알맞은 길. */answer?:number}){
 const big=(p:readonly [number,number])=>[p[0]*10,p[1]*10] as const,from=big(board.from),marks=board.marks.map(([kind,x,y])=>[kind,x*10,y*10] as const),me=marks.find(m=>m[0]==='me');
 const person=(x:number,y:number,kind:'me'|'mate')=><g key={`${kind}${x}-${y}`} className={`think-${kind}`}><circle cx={x} cy={y} r="44"/><text x={x} y={y+17}>{kind==='me'?'나':'편'}</text></g>;
 return <svg className="think-board" viewBox="0 0 1000 620" role="img" aria-label="위에서 본 경기장 그림. 나와 우리 편, 상대의 자리와 고를 길이 번호로 있어요">
  <rect className="think-floor" x="10" y="10" width="980" height="600" rx="40"/>
  {marks.map(([kind,x,y],i)=>kind==='foe'?<g key={i} className="think-foe"><path d={`M${x} ${y-50}l50 90h-100z`}/></g>:kind==='ball'?<text key={i} className="think-glyph" x={x} y={y+24}>⚽</text>:kind==='goal'?<text key={i} className="think-glyph think-goal" x={x} y={y+30}>🚩</text>
   :kind==='base'?<rect key={i} className="think-base" x={x-50} y={y-50} width="100" height="70" rx="10"/>:kind==='wall'?<rect key={i} className="think-wall" x={x-65} y={y-20} width="130" height="40" rx="10"/>:kind==='net'?<path key={i} className="think-net" d={`M30 ${y}h940`}/>:null)}
  {board.ways.map((way,i)=>{if(!way)return null;const end=big(way),full=Math.hypot(end[0]-from[0],end[1]-from[1])||1,ux=(end[0]-from[0])/full,uy=(end[1]-from[1])/full;
   // 친구에게 가는 길은 친구 표시 앞에서 멈춰 화살촉이 가리지 않게 한다.
   const gap=marks.some(([kind,x,y])=>kind==='mate'&&Math.hypot(x-end[0],y-end[1])<60)?78:0,to=[end[0]-ux*gap,end[1]-uy*gap] as const,dx=to[0]-from[0],dy=to[1]-from[1],x1=from[0]+ux*60,y1=from[1]+uy*60,cx=x1+dx*.4-uy*50,cy=y1+dy*.4+ux*50;
   return <g key={i} className="think-way" data-on={answer===undefined?undefined:answer===i}><path d={`M${x1} ${y1}L${to[0]} ${to[1]}`}/><path className="think-head" d={`M${to[0]+ux*25} ${to[1]+uy*25}L${to[0]-ux*25-uy*26} ${to[1]-uy*25+ux*26}L${to[0]-ux*25+uy*26} ${to[1]-uy*25-ux*26}z`}/>
    <circle cx={cx} cy={cy} r="34"/><text x={cx} y={cy+16}>{i+1}</text></g>;})}
  {marks.map(([kind,x,y])=>kind==='mate'?person(x,y,'mate'):null)}{me?person(me[1],me[2],'me'):person(from[0],from[1],'me')}
 </svg>;
}

type Spot=readonly [x:number,y:number];
const YARD:readonly Spot[]=[[150,350],[330,400],[455,315],[668,215],[590,390],[108,110]],GYM:readonly Spot[]=[[215,385],[400,290],[300,70],[590,372],[700,215],[75,330]];
const Kid=({x,y,shirt,children}:{x:number;y:number;shirt:string;children?:ReactNode})=><g transform={`translate(${x} ${y})`}><circle cx="0" cy="-62" r="15" fill="peachpuff"/><path d="M-15-64a15 15 0 0 1 30 0q-15-10-30 0z" fill="saddlebrown"/><path d="M-13-46h26l4 34h-34z" fill={shirt}/><path d="M-13-42l-14 22M13-42l14 22" stroke="peachpuff" strokeWidth="7" strokeLinecap="round"/><path d="M-7-12v26M7-12v26" stroke="steelblue" strokeWidth="9" strokeLinecap="round"/>{children}</g>;
function Yard(){return <>
 <rect width="800" height="450" fill="palegoldenrod"/><rect width="800" height="150" fill="lightskyblue"/><rect y="120" width="800" height="40" fill="darkseagreen"/>
 <rect x="270" y="40" width="300" height="100" fill="mistyrose" stroke="rosybrown" strokeWidth="3"/>{[290,350,410,470,525].map(x=><rect key={x} x={x} y="62" width="34" height="28" fill="aliceblue" stroke="rosybrown" strokeWidth="2"/>)}
 <ellipse cx="400" cy="315" rx="350" ry="110" fill="none" stroke="white" strokeWidth="6"/><ellipse cx="400" cy="315" rx="290" ry="78" fill="none" stroke="white" strokeWidth="4"/>
 {/* 나무와 벌집 */}<rect x="82" y="120" width="26" height="90" fill="sienna"/><circle cx="62" cy="96" r="42" fill="mediumseagreen"/><circle cx="118" cy="72" r="46" fill="seagreen"/><ellipse cx="108" cy="118" rx="15" ry="19" fill="goldenrod" stroke="darkgoldenrod" strokeWidth="3"/><path d="M94 112h28M93 121h30" stroke="darkgoldenrod" strokeWidth="2"/><path d="M134 104l5-5M78 128l-6 4M130 130l6 3" stroke="black" strokeWidth="4" strokeLinecap="round"/>
 {/* 가방 */}<rect x="128" y="332" width="44" height="38" rx="9" fill="tomato"/><path d="M139 332q11-18 22 0" fill="none" stroke="firebrick" strokeWidth="5"/><rect x="136" y="348" width="28" height="14" rx="3" fill="firebrick"/>
 {/* 유리 */}<g fill="paleturquoise" stroke="darkcyan" strokeWidth="2"><path d="M312 404l12-20 7 20zM334 408l16-14 2 16zM322 416l10-5 4 9z"/></g><path d="M344 380l4-9M312 380l-4-8" stroke="white" strokeWidth="3"/>
 {/* 신발 끈 */}<Kid x={455} y={298} shirt="mediumslateblue"><path d="M-14 18h14M2 18h16" stroke="white" strokeWidth="10" strokeLinecap="round"/><path d="M14 16q12-10 16 2q4 10 12 3" fill="none" stroke="red" strokeWidth="3"/></Kid><Kid x={250} y={270} shirt="orange"><path d="M-14 18h14M2 18h14" stroke="white" strokeWidth="10" strokeLinecap="round"/></Kid>
 {/* 골대 */}<g transform="rotate(-9 668 240)"><path d="M610 260v-88h116v88" fill="none" stroke="white" strokeWidth="9"/><path d="M610 200h116M610 228h116M640 172v88M668 172v88M697 172v88" stroke="lightslategray" strokeWidth="2"/></g><path d="M592 176q-9 12 0 24M748 170q9 12 0 24" fill="none" stroke="slategray" strokeWidth="4"/>
 {/* 웅덩이 */}<ellipse cx="590" cy="392" rx="62" ry="17" fill="cornflowerblue"/><ellipse cx="574" cy="388" rx="22" ry="5" fill="lightskyblue"/>
 </>;}
function Gym(){return <>
 <rect width="800" height="270" fill="lemonchiffon"/><rect y="250" width="800" height="200" fill="burlywood"/><path d="M0 250h800" stroke="peru" strokeWidth="5"/><path d="M400 250v200M0 430h800" stroke="white" strokeWidth="4"/><ellipse cx="400" cy="350" rx="90" ry="38" fill="none" stroke="white" strokeWidth="4"/>
 {/* 천장 등 */}{[140,520].map(x=><g key={x}><path d={`M${x} 0v24`} stroke="dimgray" strokeWidth="4"/><rect x={x-36} y="24" width="72" height="14" rx="5" fill="gold" stroke="darkgoldenrod" strokeWidth="2"/></g>)}<path d="M276 0v34" stroke="dimgray" strokeWidth="4"/><rect x="266" y="44" width="72" height="14" rx="5" transform="rotate(28 276 44)" fill="gold" stroke="darkgoldenrod" strokeWidth="2"/><path d="M250 58q-7 12 2 22M356 62q8 12 0 24" fill="none" stroke="tomato" strokeWidth="4"/>
 {/* 비상문과 쌓인 기구 */}<rect x="648" y="110" width="104" height="142" fill="honeydew" stroke="seagreen" strokeWidth="5"/><rect x="664" y="82" width="72" height="24" rx="3" fill="seagreen"/><text x="700" y="100" textAnchor="middle" fontSize="17" fontWeight="800" fill="white">비상문</text><g stroke="saddlebrown" strokeWidth="3"><rect x="640" y="206" width="66" height="52" fill="sandybrown"/><rect x="694" y="196" width="66" height="62" fill="tan"/><rect x="662" y="164" width="60" height="42" fill="peru"/></g>
 {/* 공 */}{[[170,378],[215,400],[258,372],[200,345]].map(([x,y],i)=><circle key={x} cx={x} cy={y} r="15" fill={['orangered','royalblue','gold','limegreen'][i]} stroke="white" strokeWidth="2"/>)}
 {/* 양말 */}<Kid x={400} y={285} shirt="hotpink"><path d="M-14 16h13M2 16h13" stroke="white" strokeWidth="11" strokeLinecap="round"/><path d="M-10 6v8M7 6v8" stroke="tomato" strokeWidth="10"/><path d="M-32 18q-8 2-16 0M26 18q8 2 16 0" fill="none" stroke="deepskyblue" strokeWidth="3"/></Kid><Kid x={500} y={275} shirt="teal"><path d="M-14 18h14M2 18h14" stroke="dimgray" strokeWidth="10" strokeLinecap="round"/></Kid>
 {/* 매트 */}<path d="M470 345h104l-14 62h-108zM606 345h110l18 62H596z" fill="mediumblue" stroke="navy" strokeWidth="3"/>
 {/* 물 */}<ellipse cx="75" cy="332" rx="46" ry="15" fill="cornflowerblue"/><ellipse cx="66" cy="328" rx="16" ry="4" fill="lightskyblue"/><path d="M98 292l18 7-8 24-18-7z" fill="lightcyan" stroke="steelblue" strokeWidth="3"/>
 </>;}
const SPOT_WORDS={yard:['길에 놓인 가방','깨진 유리','풀린 신발 끈','흔들리는 골대','물웅덩이','나무 위 벌집'],gym:['굴러다니는 공','양말만 신은 친구','흔들리는 천장 등','벌어진 매트','막힌 비상문','쏟아진 물']} as const;
/** 위험 찾기 그림. spot이 없으면 표시 없이 통째로, 있으면 그 자리에 동그라미를 친다. */
export function HazardPicture({place,spot}:{place:'yard'|'gym';spot?:number}){
 const at=spot===undefined?undefined:(place==='yard'?YARD:GYM)[spot];
 return <svg className="think-picture" viewBox="0 0 800 450" role="img" aria-label={`${place==='yard'?'운동장':'체육관'} 그림${spot===undefined?'. 위험한 곳 여섯 군데가 숨어 있어요':`에서 ${SPOT_WORDS[place][spot]}`}`}>
  {place==='yard'?<Yard/>:<Gym/>}{at&&<><circle cx={at[0]} cy={at[1]} r="62" fill="none" stroke="white" strokeWidth="14"/><circle className="think-ring" cx={at[0]} cy={at[1]} r="62" fill="none" stroke="crimson" strokeWidth="8"/></>}
 </svg>;
}
