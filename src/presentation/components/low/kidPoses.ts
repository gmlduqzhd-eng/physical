import type {LowMove} from '../../../domain/lowPlays';
import type {P} from '../fun/stickFigureJoints';

/** 그림 어린이 관절(앞에서 본 모습, 0~100 × 0~120). 동작마다 두 자세(a→b)를 오간다. */
export interface KidPose {head:P;hip:P;lElbow:P;lHand:P;rElbow:P;rHand:P;lKnee:P;lFoot:P;rKnee:P;rFoot:P;/** 물건 자리. */prop?:P}
export interface KidMove {a:KidPose;b:KidPose;/** 한 번 오가는 시간(초). */beat:number;/** 물건이 바구니로 들어가는 놀이. */basket?:boolean;/** 두 손에 든 것처럼 보이는 도구 그림. */tool?:'umbrella'|'tail'|'rail'|'rope'|'brush'|'tap';/** 두 팔을 둥글게 이어 그린다. */round?:boolean;/** 마주 선 짝이 함께 만드는 모양(대문). */partner?:boolean;foot?:'l'|'r';still?:boolean;
 /** 좌우를 번갈아 하는 동작(세어서 할 때 한쪽을 한 번으로 친다). */ alternate?:boolean;
 /** 두 자세만으로 모자란 동작이 차례로 지나가는 자세(마지막은 처음과 같다). */ path?:readonly KidPose[];
 /** 앉아서 할 때 발 구르기: walk는 한 발씩, both는 두 발 함께, one은 오른발만. */ feet?:'walk'|'both'|'one';
 /** 앉아서 할 때 계속 들고 있는 발. */ sitLift?:'l'|'r';
 /** 앉아서 할 때 다리 모양(글자 만들기처럼 다리로 나타내는 동작). */ sitLegs?:Pick<KidPose,'lKnee'|'lFoot'|'rKnee'|'rFoot'>;
 /** 앉아서 할 때 발만 차례로 지나가는 순서. */ sitSteps?:readonly (undefined|'l'|'r'|'both')[]}

const base:KidPose={head:[50,20],hip:[50,70],lElbow:[34,54],lHand:[30,70],rElbow:[66,54],rHand:[70,70],lKnee:[43,90],lFoot:[42,110],rKnee:[57,90],rFoot:[58,110]};
type Part=Partial<KidPose>;
const p=(part:Part,from:KidPose=base):KidPose=>({...from,...part});
/** 좌우를 뒤집은 자세. */
const X=(q:P):P=>[100-q[0],q[1]];
const mirror=(k:KidPose):KidPose=>({head:X(k.head),hip:X(k.hip),lElbow:X(k.rElbow),lHand:X(k.rHand),rElbow:X(k.lElbow),rHand:X(k.lHand),lKnee:X(k.rKnee),lFoot:X(k.rFoot),rKnee:X(k.lKnee),rFoot:X(k.lFoot),...(k.prop?{prop:X(k.prop)}:{})});
const swing=(a:KidPose,beat:number,rest:Partial<KidMove>={}):KidMove=>({a,b:mirror(a),beat,alternate:true,...rest});
const go=(a:KidPose,b:KidPose,beat:number,rest:Partial<KidMove>={}):KidMove=>({a,b,beat,...rest});
const hold=(a:KidPose,rest:Partial<KidMove>={}):KidMove=>({a,b:a,beat:2,still:true,...rest});

const up:Part={lElbow:[30,20],lHand:[28,0],rElbow:[70,20],rHand:[72,0]};
const wide:Part={lElbow:[28,38],lHand:[8,38],rElbow:[72,38],rHand:[92,38]};
const marchA=p({lElbow:[36,52],lHand:[42,62],rElbow:[66,56],rHand:[72,72],rKnee:[62,80],rFoot:[58,98]});
const crouch=p({head:[50,48],hip:[50,88],lElbow:[34,74],lHand:[42,88],rElbow:[66,74],rHand:[58,88],lKnee:[34,92],lFoot:[40,110],rKnee:[66,92],rFoot:[60,110]});
const bent=p({head:[50,34],hip:[50,78],lKnee:[37,92],rKnee:[63,92]});
const starP=p({lElbow:[28,26],lHand:[10,12],rElbow:[72,26],rHand:[90,12],lKnee:[36,90],lFoot:[26,110],rKnee:[64,90],rFoot:[74,110]});
const oneLegR=p({...wide,rKnee:[66,84],rFoot:[54,92]});
const chest:Part={lElbow:[32,50],lHand:[42,54],rElbow:[68,50],rHand:[58,54]};

/** 던지고 잡기처럼 두 손을 모은 자세(손 높이 y). */
const cup=(y:number,prop?:P):KidPose=>p({lElbow:[33,54],lHand:[42,y],rElbow:[67,54],rHand:[58,y],...(prop?{prop}:{})});

const basketA=p({head:[22,20],hip:[22,70],lElbow:[10,54],lHand:[20,68],rElbow:[36,56],rHand:[34,70],lKnee:[16,90],lFoot:[12,110],rKnee:[28,90],rFoot:[32,110],prop:[30,62]});
const basketB=p({head:[24,20],hip:[22,70],lElbow:[12,54],lHand:[16,70],rElbow:[42,42],rHand:[58,40],lKnee:[16,90],lFoot:[12,110],rKnee:[28,90],rFoot:[32,110],prop:[80,84]});
const hopLand=p({...wide,head:[50,28],hip:[50,76],lKnee:[42,92],rKnee:[66,88],rFoot:[62,98]});
const hopUp=p({...wide,lHand:[8,28],rHand:[92,28],head:[50,14],hip:[50,62],lKnee:[46,82],lFoot:[46,101],rKnee:[66,74],rFoot:[62,88]});
const apartUp=p({...wide,head:[50,14],hip:[50,62],lKnee:[45,82],lFoot:[45,101],rKnee:[55,82],rFoot:[55,101]});
const apartLand=p({...wide,head:[50,28],hip:[50,76],lKnee:[34,92],lFoot:[28,110],rKnee:[66,92],rFoot:[72,110]});

export const KID_MOVES:Readonly<Record<LowMove,KidMove>>={
 march:swing(marchA,1.1,{feet:'walk'}),
 bigStep:swing(p({head:[44,22],hip:[47,72],lElbow:[24,46],lHand:[16,62],rElbow:[72,50],rHand:[82,64],lKnee:[32,86],lFoot:[24,110],rKnee:[62,86],rFoot:[72,100]}),1.8,{feet:'walk'}),
 tiptoe:go(p(up),p({...up,head:[50,12],hip:[50,62],lKnee:[45,82],lFoot:[45,102],rKnee:[55,82],rFoot:[55,102],lElbow:[34,8],lHand:[36,-10],rElbow:[66,8],rHand:[64,-10]}),2.2),
 sneak:swing(p({head:[44,32],hip:[52,76],lElbow:[34,54],lHand:[28,44],rElbow:[60,56],rHand:[56,46],lKnee:[34,86],lFoot:[28,106],rKnee:[62,92],rFoot:[62,110]}),2.4,{feet:'walk'}),
 slowWalk:swing(p({head:[46,36],hip:[50,78],lElbow:[34,60],lHand:[30,76],rElbow:[64,60],rHand:[66,76],lKnee:[38,92],lFoot:[34,108],rKnee:[60,92],rFoot:[60,110]}),3,{feet:'walk'}),
 waddle:swing(p({head:[42,20],hip:[48,70],lElbow:[30,50],lHand:[20,64],rElbow:[62,54],rHand:[76,64],lKnee:[44,90],lFoot:[42,110],rKnee:[56,88],rFoot:[62,104]}),1.4,{feet:'walk'}),
 trunk:swing(p({head:[46,30],hip:[52,74],lElbow:[36,60],lHand:[26,84],rElbow:[52,62],rHand:[30,86],lKnee:[42,92],rKnee:[60,92]}),2.4),
 hop:go(p({lElbow:[36,16],lHand:[42,2],rElbow:[64,16],rHand:[58,2],head:[50,30],hip:[50,78],lKnee:[38,92],rKnee:[62,92]}),p({lElbow:[36,4],lHand:[42,-10],rElbow:[64,4],rHand:[58,-10],head:[50,14],hip:[50,62],lKnee:[44,82],lFoot:[44,102],rKnee:[56,82],rFoot:[56,102]}),.9,{feet:'both'}),
 bendUp:go(p({...chest,head:[50,40],hip:[50,84],lElbow:[34,70],lHand:[36,86],rElbow:[66,70],rHand:[64,86],lKnee:[34,92],rKnee:[66,92]}),p(up),1.8),
 sideHop:swing(p({head:[34,20],hip:[34,68],lElbow:[18,48],lHand:[10,34],rElbow:[52,50],rHand:[60,38],lKnee:[26,88],lFoot:[26,106],rKnee:[42,88],rFoot:[42,106]}),1.5,{feet:'both'}),
 flap:go(p({lElbow:[28,24],lHand:[8,14],rElbow:[72,24],rHand:[92,14]}),p({lElbow:[28,50],lHand:[8,62],rElbow:[72,50],rHand:[92,62]}),1.3),
 smallFlap:go(p({lElbow:[28,42],lHand:[34,30],rElbow:[72,42],rHand:[66,30]}),p({lElbow:[26,52],lHand:[34,56],rElbow:[74,52],rHand:[66,56]}),.6),
 glide:swing(p({head:[40,24],hip:[50,70],lElbow:[20,48],lHand:[2,58],rElbow:[62,34],rHand:[84,20],lKnee:[42,90],rKnee:[58,90]}),2.8),
 look:swing(p({head:[42,20],lElbow:[26,34],lHand:[34,14],rElbow:[66,54],rHand:[60,68]}),2.4),
 oneLeg:go(oneLegR,p({...oneLegR,lHand:[8,34],rHand:[92,42]}),2,{sitLift:'r'}),
 oneLegOther:go(mirror(oneLegR),p({...mirror(oneLegR),lHand:[8,42],rHand:[92,34]}),2,{sitLift:'l'}),
 star:go(p({...wide,lKnee:[38,90],lFoot:[30,110],rKnee:[62,90],rFoot:[70,110]}),starP,2),
 small:go(bent,crouch,2.4),
 grow:go(crouch,starP,3),
 sway:swing(p({head:[42,22],hip:[50,70],lElbow:[22,22],lHand:[12,4],rElbow:[56,14],rHand:[50,-6]}),2.6),
 stepOver:swing(p({head:[50,18],hip:[50,68],lElbow:[30,44],lHand:[16,48],rElbow:[70,44],rHand:[84,48],rKnee:[70,70],rFoot:[72,92]}),2,{feet:'walk'}),
 duckUnder:swing(p({head:[38,46],hip:[56,80],lElbow:[34,70],lHand:[24,80],rElbow:[56,68],rHand:[50,80],lKnee:[38,90],lFoot:[34,110],rKnee:[64,94],rFoot:[62,110]}),2.4),
 climb:swing(p({lElbow:[32,20],lHand:[34,-2],rElbow:[70,34],rHand:[66,18],rKnee:[66,80],rFoot:[60,98]}),1.5),
 swim:go(p({head:[50,26],lElbow:[40,20],lHand:[46,2],rElbow:[60,20],rHand:[54,2]}),p({head:[50,24],lElbow:[26,44],lHand:[8,56],rElbow:[74,44],rHand:[92,56]}),1.8),
 crab:swing(p({head:[40,30],hip:[42,76],lElbow:[20,40],lHand:[16,20],rElbow:[60,42],rHand:[66,22],lKnee:[26,88],lFoot:[20,110],rKnee:[56,88],rFoot:[58,110]}),1.6,{feet:'walk'}),
 wiggle:swing(p({head:[46,20],hip:[53,70],lElbow:[26,46],lHand:[14,34],rElbow:[72,50],rHand:[84,66],lKnee:[42,92],rKnee:[62,88]}),.7),
 float:swing(p({head:[48,14],hip:[50,62],lElbow:[26,32],lHand:[10,24],rElbow:[72,40],rHand:[88,48],rKnee:[66,72],rFoot:[68,92],lKnee:[44,82],lFoot:[42,104]}),3,{feet:'walk'}),
 robot:go(p({lElbow:[30,38],lHand:[30,16],rElbow:[70,38],rHand:[70,60]}),p({lElbow:[30,38],lHand:[30,60],rElbow:[70,38],rHand:[70,16],rKnee:[62,82],rFoot:[62,100]}),1.6),
 wave:go(p({rElbow:[72,24],rHand:[62,4]}),p({rElbow:[72,24],rHand:[88,6]}),.9),
 umbrella:{a:p({...marchA,rElbow:[68,42],rHand:[62,24]}),b:p({...mirror(marchA),rElbow:[68,42],rHand:[62,24]}),beat:1.3,tool:'umbrella',feet:'walk'},
 rainTap:go(p({lElbow:[30,34],lHand:[32,12],rElbow:[70,34],rHand:[68,12]}),p({lElbow:[30,46],lHand:[34,64],rElbow:[70,46],rHand:[66,64]}),1.6),
 rainbow:go(p({head:[46,20],lElbow:[24,34],lHand:[6,44],rElbow:[42,16],rHand:[24,8]}),p({head:[54,20],lElbow:[58,16],lHand:[76,8],rElbow:[76,34],rHand:[94,44]}),3),
 drive:swing(p({...bent,head:[46,30],lElbow:[30,56],lHand:[36,62],rElbow:[66,46],rHand:[62,42]}),1.6),
 hose:swing(p({head:[46,24],lElbow:[30,50],lHand:[16,50],rElbow:[52,56],rHand:[26,56],lKnee:[38,90],lFoot:[32,110],rKnee:[62,90],rFoot:[66,110]}),2),
 pushRoll:go(p({head:[40,42],hip:[58,80],lElbow:[36,68],lHand:[26,82],rElbow:[48,70],rHand:[38,86],lKnee:[46,94],rKnee:[66,94],rFoot:[68,110]}),p({head:[32,42],hip:[52,78],lElbow:[24,66],lHand:[8,80],rElbow:[38,68],rHand:[18,86],lKnee:[38,92],lFoot:[34,110],rKnee:[64,94],rFoot:[72,110]}),1.8),
 lift:go(p({...bent,lElbow:[34,68],lHand:[38,84],rElbow:[66,68],rHand:[62,84]}),p({lElbow:[32,16],lHand:[38,-6],rElbow:[68,16],rHand:[62,-6]}),2.2),
 melt:go(starP,crouch,5),
 freeze:hold(p({lElbow:[30,40],lHand:[24,22],rElbow:[72,44],rHand:[82,58],lKnee:[40,90],lFoot:[34,110],rKnee:[60,90],rFoot:[66,110]})),
 breathe:go(p({lElbow:[34,56],lHand:[42,72],rElbow:[66,56],rHand:[58,72]}),p({head:[50,16],lElbow:[24,34],lHand:[14,14],rElbow:[76,34],rHand:[86,14]}),5),
 sleep:go(p({head:[42,26],lElbow:[30,46],lHand:[34,34],rElbow:[54,48],rHand:[38,38]}),p({head:[40,30],lElbow:[30,50],lHand:[33,39],rElbow:[53,52],rHand:[37,43]}),4),
 stretchTall:go(p(chest),p({head:[50,16],hip:[50,68],lElbow:[36,10],lHand:[44,-10],rElbow:[64,10],rHand:[56,-10]}),3),
 catStretch:go(p({head:[50,48],hip:[50,76],lElbow:[34,70],lHand:[38,90],rElbow:[66,70],rHand:[62,90],lKnee:[38,92],rKnee:[62,92]}),p({...bent,head:[50,28],lElbow:[34,62],lHand:[38,84],rElbow:[66,62],rHand:[62,84]}),3.2),

 // 공 놀이: 공·풍선·콩주머니가 손을 따라 움직인다.
 tapTwo:go(p({lElbow:[32,46],lHand:[40,30],rElbow:[68,46],rHand:[60,30],prop:[50,18-36]}),p({lElbow:[34,28],lHand:[42,2],rElbow:[66,28],rHand:[58,2],prop:[50,-14]}),1.6),
 tapOne:go(p({rElbow:[70,42],rHand:[74,26],prop:[74,-20]}),p({rElbow:[70,26],rHand:[74,8],prop:[74,-6]}),1.6),
 tapOther:go(p({lElbow:[30,42],lHand:[26,26],prop:[26,-20]}),p({lElbow:[30,26],lHand:[26,8],prop:[26,-6]}),1.6),
 tapLow:go(p({...bent,lElbow:[34,66],lHand:[42,74],rElbow:[66,66],rHand:[58,74],prop:[50,62]}),p({...bent,lElbow:[32,60],lHand:[42,62],rElbow:[68,60],rHand:[58,62],prop:[50,48]}),1.2),
 hugBall:go(p({lElbow:[30,54],lHand:[44,64],rElbow:[70,54],rHand:[56,64],prop:[50,56]}),p({head:[50,22],lElbow:[31,55],lHand:[45,62],rElbow:[69,55],rHand:[55,62],prop:[50,56]}),3),
 rollPush:go(p({head:[34,42],hip:[36,80],lElbow:[26,68],lHand:[34,88],rElbow:[48,68],rHand:[46,88],lKnee:[24,94],lFoot:[26,110],rKnee:[46,94],rFoot:[44,110],prop:[48,98]}),p({head:[36,40],hip:[36,80],lElbow:[36,64],lHand:[50,80],rElbow:[52,64],rHand:[60,78],lKnee:[24,94],lFoot:[26,110],rKnee:[46,94],rFoot:[44,110],prop:[98,98]}),2.4),
 stopHands:go(p({head:[34,40],hip:[36,80],lElbow:[32,66],lHand:[44,84],rElbow:[50,64],rHand:[56,82],lKnee:[24,94],lFoot:[26,110],rKnee:[46,94],rFoot:[44,110],prop:[100,98]}),p({head:[36,44],hip:[36,82],lElbow:[34,70],lHand:[46,92],rElbow:[52,68],rHand:[60,88],lKnee:[24,94],lFoot:[26,110],rKnee:[46,94],rFoot:[44,110],prop:[56,98]}),2.4),
 aroundWaist:go(p({lElbow:[24,56],lHand:[18,68],rElbow:[60,58],rHand:[34,72],prop:[20,68]}),p({lElbow:[40,58],lHand:[66,72],rElbow:[76,56],rHand:[82,68],prop:[80,68]}),2),
 aroundWaistOther:go(p({lElbow:[40,58],lHand:[66,72],rElbow:[76,56],rHand:[82,68],prop:[80,68]}),p({lElbow:[24,56],lHand:[18,68],rElbow:[60,58],rHand:[34,72],prop:[20,68]}),2),
 raiseBall:go(p({...chest,prop:[50,58]}),p({lElbow:[32,16],lHand:[40,-2],rElbow:[68,16],rHand:[60,-2],prop:[50,-10]}),2.4),
 aroundKnees:go(p({head:[46,46],hip:[52,80],lElbow:[30,72],lHand:[22,90],rElbow:[56,74],rHand:[36,92],lKnee:[42,94],rKnee:[60,94],prop:[20,94]}),p({head:[54,46],hip:[48,80],lElbow:[44,74],lHand:[64,92],rElbow:[70,72],rHand:[78,90],lKnee:[40,94],rKnee:[58,94],prop:[80,94]}),2.4),
 bagHead:swing(p({...marchA,...wide,prop:[50,2]}),2.2),
 bagHand:go(p({...marchA,rElbow:[70,50],rHand:[86,46],prop:[86,37]}),p({...mirror(marchA),rElbow:[70,50],rHand:[86,46],prop:[86,37]}),1.8),
 bagShoulder:go(p({...marchA,prop:[66,31]}),p({...mirror(marchA),prop:[66,31]}),1.8),
 tossLow:go(cup(66,[50,56]),cup(50,[50,16+20]),1.6),
 tossHigh:go(cup(64,[50,54]),cup(34,[50,-16]),1.8),
 tossClap:go(cup(62,[50,52]),p({lElbow:[34,46],lHand:[48,34],rElbow:[66,46],rHand:[52,34],prop:[50,-16]}),1.8),
 tossAway:go(p({head:[30,20],hip:[30,70],lElbow:[18,56],lHand:[26,74],rElbow:[42,58],rHand:[38,74],lKnee:[24,90],lFoot:[20,110],rKnee:[36,90],rFoot:[40,110],prop:[34,68]}),p({head:[30,20],hip:[30,70],lElbow:[30,44],lHand:[50,42],rElbow:[48,44],rHand:[60,40],lKnee:[24,90],lFoot:[20,110],rKnee:[36,90],rFoot:[40,110],prop:[100,30]}),2),
 catchBall:go(p({head:[30,20],hip:[30,70],lElbow:[32,46],lHand:[52,46],rElbow:[48,46],rHand:[60,42],lKnee:[24,90],lFoot:[20,110],rKnee:[36,90],rFoot:[40,110],prop:[102,28]}),p({head:[30,20],hip:[30,70],lElbow:[18,54],lHand:[30,64],rElbow:[42,56],rHand:[42,64],lKnee:[24,90],lFoot:[20,110],rKnee:[36,90],rFoot:[40,110],prop:[37,56]}),2),
 basketNear:go(basketA,basketB,2,{basket:true}),
 basketFar:go(p({head:[8,20],hip:[8,70],lElbow:[-6,54],lHand:[4,68],rElbow:[20,56],rHand:[20,70],lKnee:[2,90],lFoot:[-2,110],rKnee:[14,90],rFoot:[18,110],prop:[16,62]}),p({head:[10,20],hip:[8,70],lElbow:[-4,54],lHand:[0,70],rElbow:[28,38],rHand:[44,34],lKnee:[2,90],lFoot:[-2,110],rKnee:[14,90],rFoot:[18,110],prop:[96,84]}),2.2,{basket:true}),
 // 왼손으로 던진다: 바구니도 왼쪽에 있다(basketNear를 거울처럼 뒤집은 모습).
 basketOther:go(mirror(basketA),mirror(basketB),2,{basket:true}),
 bounceClap:go(cup(64,[50,56]),p({lElbow:[33,50],lHand:[47,42],rElbow:[67,50],rHand:[53,42],prop:[50,102]}),1.5),
 bounceCatch:go(cup(64,[50,56]),cup(74,[50,102]),1.3),
 bouncePair:go(p({head:[26,20],hip:[26,70],lElbow:[16,54],lHand:[28,60],rElbow:[40,54],rHand:[40,60],lKnee:[20,90],lFoot:[16,110],rKnee:[32,90],rFoot:[36,110],prop:[36,52]}),p({head:[26,20],hip:[26,70],lElbow:[24,52],lHand:[42,66],rElbow:[42,52],rHand:[50,64],lKnee:[20,90],lFoot:[16,110],rKnee:[32,90],rFoot:[36,110],prop:[70,102]}),1.8),
 footStop:go(p({...wide,rKnee:[64,86],rFoot:[68,104],prop:[92,102]}),p({...wide,rKnee:[66,78],rFoot:[72,92],prop:[74,102]}),2.4,{foot:'r'}),
 kickSoft:go(p({hip:[42,70],head:[42,20],lElbow:[24,44],lHand:[10,52],rElbow:[60,46],rHand:[74,54],lKnee:[36,90],lFoot:[34,110],rKnee:[46,90],rFoot:[38,104],prop:[64,102]}),p({hip:[42,70],head:[40,20],lElbow:[24,42],lHand:[10,46],rElbow:[60,44],rHand:[74,50],lKnee:[36,90],lFoot:[34,110],rKnee:[56,88],rFoot:[66,102],prop:[100,102]}),2,{foot:'r'}),
 kickOther:go(p({hip:[58,70],head:[58,20],rElbow:[76,44],rHand:[90,52],lElbow:[40,46],lHand:[26,54],rKnee:[64,90],rFoot:[66,110],lKnee:[54,90],lFoot:[62,104],prop:[36,102]}),p({hip:[58,70],head:[60,20],rElbow:[76,42],rHand:[90,46],lElbow:[40,44],lHand:[26,50],rKnee:[64,90],rFoot:[66,110],lKnee:[44,88],lFoot:[34,102],prop:[0,102]}),2,{foot:'l'}),
 footWalk:go(p({...marchA,hip:[40,70],head:[40,20],lElbow:[24,52],lHand:[28,62],rElbow:[56,56],rHand:[62,70],lKnee:[34,90],lFoot:[32,110],rKnee:[50,84],rFoot:[52,102],prop:[66,102]}),p({hip:[44,70],head:[44,20],lElbow:[28,54],lHand:[24,68],rElbow:[60,52],rHand:[56,62],lKnee:[46,84],lFoot:[42,100],rKnee:[52,90],rFoot:[56,110],prop:[80,102]}),1.6,{foot:'r'}),
 // 골목놀이·몸으로 배우기
 clap:go(p({lElbow:[28,48],lHand:[26,34],rElbow:[72,48],rHand:[74,34]}),p({lElbow:[33,50],lHand:[47,42],rElbow:[67,50],rHand:[53,42]}),.6),
 stomp:swing(p({lElbow:[32,54],lHand:[40,66],rElbow:[68,54],rHand:[60,66],rKnee:[66,80],rFoot:[62,96]}),.7,{feet:'walk'}),
 clapStomp:go(p({lElbow:[33,50],lHand:[47,42],rElbow:[67,50],rHand:[53,42]}),p({lElbow:[28,50],lHand:[18,62],rElbow:[72,50],rHand:[82,62],rKnee:[67,78],rFoot:[64,95]}),.9,{feet:'one'}),
 tailGuard:{...swing(p({head:[46,22],hip:[50,72],lElbow:[32,56],lHand:[40,76],rElbow:[70,56],rHand:[62,78],lKnee:[40,92],rKnee:[61,92]}),1.6),tool:'tail'},
 arch:go(p({head:[30,20],hip:[30,70],lElbow:[34,18],lHand:[60,-4],rElbow:[52,26],rHand:[66,0],lKnee:[24,90],lFoot:[22,110],rKnee:[36,90],rFoot:[38,110]}),p({head:[30,20],hip:[30,70],lElbow:[34,14],lHand:[60,-10],rElbow:[52,22],rHand:[66,-6],lKnee:[24,90],lFoot:[22,110],rKnee:[36,90],rFoot:[38,110]}),2.4,{partner:true}),
 ringWalk:swing(p({lElbow:[28,50],lHand:[8,60],rElbow:[72,46],rHand:[92,46],rKnee:[62,82],rFoot:[60,100]}),1.6),
 hopOne:go(hopLand,hopUp,.9,{feet:'one'}),
 hopApart:go(apartUp,apartLand,.9,{feet:'both'}),
 // 한 발로 콩, 두 발로 콩을 이어서 되풀이한다.
 hopMix:go(hopLand,apartLand,.7,{feet:'both',path:[hopLand,hopUp,apartLand,apartUp,hopLand],sitSteps:[undefined,'r',undefined,'both',undefined]}),
 bagFoot:go(p({...wide,rKnee:[62,88],rFoot:[66,106],prop:[72,98]}),p({...wide,rKnee:[66,80],rFoot:[74,96],prop:[80,88]}),1.8),
 strokeI:hold(p({lElbow:[39,56],lHand:[41,72],rElbow:[61,56],rHand:[59,72],lKnee:[46,90],lFoot:[46,110],rKnee:[54,90],rFoot:[54,110]})),
 strokeA:hold(p({lElbow:[39,56],lHand:[41,72],rElbow:[76,42],rHand:[98,42],lKnee:[46,90],lFoot:[46,110],rKnee:[54,90],rFoot:[54,110]})),
 strokeEo:hold(p({rElbow:[61,56],rHand:[59,72],lElbow:[24,42],lHand:[2,42],lKnee:[46,90],lFoot:[46,110],rKnee:[54,90],rFoot:[54,110]})),
 strokeU:hold(p({lElbow:[24,42],lHand:[2,42],rElbow:[76,42],rHand:[98,42],lKnee:[47,90],lFoot:[47,110],rKnee:[53,90],rFoot:[53,110]})),
 strokeG:hold(p({head:[66,24],hip:[66,72],lElbow:[42,10],lHand:[14,2],rElbow:[62,2],rHand:[34,-6],lKnee:[63,90],lFoot:[63,110],rKnee:[70,90],rFoot:[70,110]})),
 strokeN:hold(p({head:[22,46],hip:[22,100],lElbow:[10,78],lHand:[10,96],rElbow:[38,80],rHand:[44,94],lKnee:[52,104],lFoot:[86,106],rKnee:[56,106],rFoot:[92,106]}),{sitLegs:{lKnee:[64,88],lFoot:[92,94],rKnee:[70,90],rFoot:[98,98]}}),
 strokeS:hold(p({head:[50,24],hip:[50,68],lElbow:[34,58],lHand:[26,74],rElbow:[66,58],rHand:[74,74],lKnee:[32,88],lFoot:[16,110],rKnee:[68,88],rFoot:[84,110]}),{sitLegs:{lKnee:[30,92],lFoot:[12,110],rKnee:[70,92],rFoot:[88,110]}}),
 ring:{...hold(p({lElbow:[18,14],lHand:[46,-14],rElbow:[82,14],rHand:[54,-14]})),round:true},
 tri:hold(p({head:[50,26],lElbow:[34,12],lHand:[48,-18],rElbow:[66,12],rHand:[52,-18]})),
 box:hold(p({head:[50,26],lElbow:[20,44],lHand:[20,8],rElbow:[80,44],rHand:[80,8]})),
 handLeft:go(p({lElbow:[30,22],lHand:[26,0]}),p({lElbow:[30,18],lHand:[30,-8]}),1.2),
 handRight:go(p({rElbow:[70,22],rHand:[74,0]}),p({rElbow:[70,18],rHand:[70,-8]}),1.2),
 footLeft:go(p({}),p({...chest,lKnee:[32,88],lFoot:[18,108]}),1,{foot:'l'}),
 footRight:go(p({}),p({...chest,rKnee:[68,88],rFoot:[82,108]}),1,{foot:'r'}),
 clock12:hold(p({lElbow:[37,12],lHand:[43,-12],rElbow:[63,12],rHand:[57,-12]})),
 clock3:hold(p({lElbow:[37,12],lHand:[43,-12],rElbow:[76,42],rHand:[98,42]})),
 clock6:hold(p({lElbow:[37,12],lHand:[43,-12],rElbow:[65,58],rHand:[62,82]})),
 clock9:hold(p({lElbow:[24,42],lHand:[2,42],rElbow:[63,12],rHand:[57,-12]})),
 // 건강·안전 습관 · 계절과 학교생활 · 마음 가라앉히기
 rubHands:go(p({lElbow:[31,54],lHand:[46,58],rElbow:[69,54],rHand:[54,50]}),p({lElbow:[31,54],lHand:[46,50],rElbow:[69,54],rHand:[54,58]}),.5),
 rubBack:go(p({lElbow:[31,56],lHand:[52,60],rElbow:[70,50],rHand:[58,52]}),p({lElbow:[31,56],lHand:[52,60],rElbow:[66,50],rHand:[44,54]}),.6),
 rubThumb:go(p({lElbow:[31,54],lHand:[50,52],rElbow:[72,46],rHand:[42,42]}),p({lElbow:[31,54],lHand:[50,52],rElbow:[72,54],rHand:[60,50]}),.6),
 rubBetween:go(p({lElbow:[30,56],lHand:[41,56],rElbow:[70,56],rHand:[59,56]}),p({lElbow:[31,55],lHand:[50,56],rElbow:[69,55],rHand:[52,56]}),.6),
 rubTips:go(p({lElbow:[31,58],lHand:[46,64],rElbow:[70,42],rHand:[42,55]}),p({lElbow:[31,58],lHand:[46,64],rElbow:[72,42],rHand:[54,55]}),.5),
 wetHands:{...go(p({head:[26,24],hip:[28,72],lElbow:[24,50],lHand:[54,60],rElbow:[42,56],rHand:[62,64],lKnee:[22,91],lFoot:[20,110],rKnee:[34,91],rFoot:[36,110]}),p({head:[26,24],hip:[28,72],lElbow:[24,52],lHand:[60,66],rElbow:[42,54],rHand:[56,58],lKnee:[22,91],lFoot:[20,110],rKnee:[34,91],rFoot:[36,110]}),.7),tool:'tap'},
 shakeHands:go(p({lElbow:[28,50],lHand:[22,60],rElbow:[72,50],rHand:[78,60]}),p({lElbow:[30,52],lHand:[30,74],rElbow:[70,52],rHand:[70,74]}),.4),
 brushFront:{...go(p({rElbow:[78,42],rHand:[72,27]}),p({rElbow:[74,42],rHand:[62,29]}),.5),tool:'brush'},
 // 화면 왼쪽 볼이 왼쪽이다(거울처럼 같은 쪽).
 brushLeft:{...go(p({head:[52,20],rElbow:[76,46],rHand:[56,28]}),p({head:[52,20],rElbow:[74,46],rHand:[50,31]}),.5),tool:'brush'},
 brushRight:{...go(p({head:[48,20],rElbow:[80,42],rHand:[76,27]}),p({head:[48,20],rElbow:[80,43],rHand:[70,31]}),.5),tool:'brush'},
 lookDown:go(p({}),p({head:[44,32],hip:[52,72],lElbow:[32,60],lHand:[30,78],rElbow:[62,60],rHand:[56,86]}),2.4),
 drink:go(p({rElbow:[72,54],rHand:[60,50]}),p({head:[50,18],rElbow:[76,38],rHand:[57,28]}),2),
 sitTall:go(p({head:[40,34],hip:[54,76],lElbow:[32,58],lHand:[30,78],rElbow:[54,58],rHand:[50,80]}),p({head:[50,16],hip:[50,69]}),3),
 shoulderRoll:go(p({lElbow:[24,28],lHand:[38,38],rElbow:[76,28],rHand:[62,38]}),p({lElbow:[24,54],lHand:[38,40],rElbow:[76,54],rHand:[62,40]}),1.6),
 neckTilt:swing(p({head:[43,22],lElbow:[26,54],lHand:[41,66],rElbow:[72,54],rHand:[59,66]}),3),
 handUp:go(p({...marchA,rElbow:[68,20],rHand:[70,-6]}),p({...mirror(marchA),rElbow:[68,20],rHand:[70,-6]}),1.4,{feet:'walk'}),
 bow:go(p({lElbow:[37,56],lHand:[43,72],rElbow:[63,56],rHand:[57,72]}),p({head:[50,46],hip:[50,74],lElbow:[36,68],lHand:[43,86],rElbow:[64,68],rHand:[57,86]}),2.2),
 handRail:{...go(p({...marchA,rElbow:[74,50],rHand:[90,56]}),p({...mirror(marchA),rElbow:[74,50],rHand:[90,56]}),1.8),tool:'rail',feet:'walk'},
 leafFall:go(p({head:[42,16],hip:[48,68],lElbow:[24,18],lHand:[10,2],rElbow:[58,10],rHand:[62,-12]}),p({head:[58,46],hip:[53,86],lElbow:[40,66],lHand:[26,76],rElbow:[76,64],rHand:[92,72],lKnee:[36,94],rKnee:[66,94]}),3),
 pickUp:go(p({head:[34,48],hip:[56,80],lElbow:[28,72],lHand:[24,96],rElbow:[46,74],rHand:[34,96],lKnee:[42,92],rKnee:[64,92]}),p({lElbow:[33,54],lHand:[44,58],rElbow:[67,54],rHand:[56,58]}),2.2),
 pickHigh:go(p({head:[50,14],hip:[50,66],rElbow:[66,8],rHand:[72,-16],lElbow:[33,48],lHand:[43,60],lKnee:[45,86],lFoot:[45,106],rKnee:[56,86],rFoot:[56,106]}),p({rElbow:[68,52],rHand:[56,58],lElbow:[33,54],lHand:[44,62]}),2),
 skate:swing(p({head:[36,26],hip:[45,73],lElbow:[22,50],lHand:[12,66],rElbow:[56,42],rHand:[72,30],lKnee:[36,90],lFoot:[32,110],rKnee:[64,84],rFoot:[84,96]}),1.9),
 warmHands:go(p({lElbow:[30,56],lHand:[44,46],rElbow:[70,56],rHand:[56,46]}),p({head:[50,23],lElbow:[29,52],lHand:[43,37],rElbow:[71,52],rHand:[57,37]}),2.6),
 blow:go(p({head:[50,23],lElbow:[29,52],lHand:[43,37],rElbow:[71,52],rHand:[57,37]}),p({head:[50,20],lElbow:[24,48],lHand:[12,36],rElbow:[76,48],rHand:[88,36]}),4),
 highFive:go(p({head:[30,20],hip:[30,70],lElbow:[18,54],lHand:[16,70],rElbow:[48,38],rHand:[46,18],lKnee:[24,90],lFoot:[22,110],rKnee:[36,90],rFoot:[38,110]}),p({head:[31,20],hip:[30,70],lElbow:[18,54],lHand:[16,70],rElbow:[50,28],rHand:[61,10],lKnee:[24,90],lFoot:[22,110],rKnee:[36,90],rFoot:[38,110]}),1.2,{partner:true}),
 cheer:go(p({lElbow:[26,42],lHand:[28,20],rElbow:[74,42],rHand:[72,20]}),p({head:[50,15],hip:[50,66],lElbow:[28,14],lHand:[20,-8],rElbow:[72,14],rHand:[80,-8]}),.8),
 tug:{...go(p({head:[58,24],hip:[62,74],lElbow:[42,54],lHand:[22,56],rElbow:[50,60],rHand:[34,56],lKnee:[48,90],lFoot:[36,110],rKnee:[74,92],rFoot:[82,110]}),p({head:[70,28],hip:[70,78],lElbow:[52,56],lHand:[34,56],rElbow:[60,62],rHand:[46,56],lKnee:[54,92],lFoot:[36,110],rKnee:[80,94],rFoot:[82,110]}),1.6),tool:'rope'},
 balloonArms:go(p({lElbow:[31,52],lHand:[46,60],rElbow:[69,52],rHand:[54,60]}),p({head:[50,16],hip:[50,68],lElbow:[14,42],lHand:[26,64],rElbow:[86,42],rHand:[74,64]}),5),
 squeeze:go(p({head:[50,25],lElbow:[27,54],lHand:[38,42],rElbow:[73,54],rHand:[62,42]}),p({lElbow:[33,58],lHand:[29,78],rElbow:[67,58],rHand:[71,78]}),3.6),
 selfHug:go(p({lElbow:[29,56],lHand:[59,54],rElbow:[71,56],rHand:[41,48]}),p({head:[46,21],lElbow:[26,57],lHand:[55,56],rElbow:[67,56],rHand:[37,49]}),2.6),
 waveArms:swing(p({head:[48,20],lElbow:[24,32],lHand:[6,20],rElbow:[76,50],rHand:[94,62]}),3),
};

/** 앉아서 하는 모습: 윗몸 동작은 그대로 앉은 높이로 내리고, 다리는 의자에 앉은 모양으로 둔다. lift는 바닥에서 들어 올린 발. */
export function seatedPose(k:KidPose,kick?:'l'|'r',lift?:'l'|'r'|'both'):KidPose{
 // 숙이는 동작은 앉아서도 고개가 조금 내려가야 '작게·낮게'가 보인다.
 const headY=34+Math.round(Math.max(0,Math.min(14,(k.head[1]-20)*.4)));
 const dx=50-k.head[0],dy=headY-k.head[1];
 const m=(q:P):P=>[q[0]+dx,Math.min(q[1]+dy,108)];
 const prop=k.prop&&m(k.prop);
 const up=(side:'l'|'r')=>lift===side||lift==='both'?1:0;
 return {head:[50,headY],hip:[50,82],lElbow:m(k.lElbow),lHand:m(k.lHand),rElbow:m(k.rElbow),rHand:m(k.rHand),
  lKnee:kick==='l'?[32,90]:[38,90-7*up('l')],lFoot:kick==='l'?[16,102]:[36,112-12*up('l')],rKnee:kick==='r'?[68,90]:[62,90-7*up('r')],rFoot:kick==='r'?[84,102]:[64,112-12*up('r')],
  ...(prop?{prop:[Math.max(-10,Math.min(108,prop[0])),prop[1]] as P}:{})};
}
/** 앉아서 할 때의 두 자세. 걷기·뛰기는 발 구르기로 바꿔 보여 준다. */
export function seatedMove(m:KidMove):KidMove{
 const [la,lb]=m.feet==='walk'?['r','l'] as const:m.feet==='both'?[undefined,'both'] as const:m.feet==='one'?[undefined,'r'] as const:[undefined,undefined] as const;
 const sit=(k:KidPose,kick?:'l'|'r',lift?:'l'|'r'|'both'):KidPose=>({...seatedPose(k,kick,m.sitLift??lift),...m.sitLegs});
 return {...m,a:sit(m.a,undefined,la),b:sit(m.b,m.foot,lb),path:m.sitSteps&&m.path?.map((k,i)=>sit(k,undefined,m.sitSteps![i]))};
}
/** 가만히 있을 때 서로 만나는 가운데 자세(좌우로 번갈아 하는 동작을 셀 때 한 번마다 돌아온다). */
const midOf=(k:KidPose,seated:boolean):KidPose=>seated?seatedPose(p({lElbow:k.lElbow,lHand:k.lHand,rElbow:k.rElbow,rHand:k.rHand})):p({lElbow:k.lElbow,lHand:k.lHand,rElbow:k.rElbow,rHand:k.rHand});
export interface KidFrame {pose:KidPose;/** 이 자세까지 가는 데 걸리는 시간(초). */seconds:number}
/** 다 세고 다음 번을 다시 보여 주기까지 쉬는 시간(초). */
export const COUNT_REST_SECONDS=1.8;
/** 움직임이 지나가는 자세들. count가 있으면 [동작, 횟수]를 차례로 딱 그만큼만 하고 쉰다. */
export function kidFrames(move:LowMove,seated:boolean,count?:readonly (readonly [LowMove,number])[]):KidFrame[]{
 const pick=(name:LowMove)=>seated?seatedMove(KID_MOVES[name]):KID_MOVES[name];
 if(!count){const m=pick(move),list=m.path??[m.a,m.b,m.a];return list.map((pose,i)=>({pose,seconds:i?m.beat:0}));}
 const frames:KidFrame[]=[];
 for(const [name,n] of count){
  const raw=KID_MOVES[name],m=pick(name),rest=m.alternate?midOf(raw.a,seated):m.a;
  frames.push({pose:rest,seconds:frames.length?.5:0});
  for(let i=0;i<n;i++)frames.push({pose:m.alternate&&i%2?m.b:m.alternate?m.a:m.b,seconds:m.beat},{pose:rest,seconds:m.beat});
 }
 frames.push({pose:frames[frames.length-1].pose,seconds:COUNT_REST_SECONDS});
 return frames;
}
