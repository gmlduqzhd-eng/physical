import {MARK_COLOR} from './printSets.js';
import type {Desks} from './lowDesks.js';
// 위에서 본 배치 그림의 틀과 활동별 설정. 준비물 목록만으로는 알기 어려운 자리·거리를 그림으로 보여 준다.
export type LayoutKind='row'|'grid'|'cross'|'star'|'targets'|'wall'|'lanes'|'pair'|'zones'|'carry'|'desk'|'rings'|'keep'|'push'|'route'|'compass'|'circle'|'duel'|'gonu'|'eight'|'stones'|'court'|'field';
export interface LayoutSpec {kind:LayoutKind;labels:string[];/** 휴대폰·태블릿을 놓지 않는 활동(기기 자리를 그리지 않는다) */ noDevice?:boolean;caption:string;distance?:string;note?:string;cols?:number;
 /** 표적을 같은 거리에 나란히 그린다(없으면 뒤로 갈수록 먼 자리). */ level?:boolean;
 /** 이름표마다 표식 두 개로 문을 그린다. 책상 그림에서는 양쪽 끝에 컵 문을 그린다. */ gates?:boolean;
 /** 따로 모아 두는 색 콘. 자리 표식과 다른 준비물이라 위에 작게 그린다. */ pile?:string[]}
const L=(kind:LayoutKind,labels:string[],caption:string,extra:Partial<LayoutSpec>={}):LayoutSpec=>({kind,labels,caption,...extra});
/**
 * 색 이름을 쓴 표식은 그 색으로 칠하고 진행 화면과 같은 모양(●▲■◆★♥)과 색 이름을 함께 그린다.
 * 색만 보고는 구별하기 어려운 어린이도 모양과 이름으로 찾을 수 있다.
 */
const MARK_SHAPE={빨강:'●',파랑:'▲',노랑:'■',초록:'◆',보라:'★',주황:'♥'} as const;
export type MarkName=keyof typeof MARK_SHAPE;
export function colorMark(label:string):{name:MarkName;shape:string;color:string}|null{
 const name=(Object.keys(MARK_SHAPE) as MarkName[]).find(n=>label===n||label.startsWith(n+' '));
 return name?{name,shape:MARK_SHAPE[name],color:MARK_COLOR[name]}:null;
}
const FOUR=['빨강','파랑','노랑','초록'],SHAPES=['●','▲','■','◆'],NUM=(n:number)=>Array.from({length:n},(_,i)=>String(i+1));
export const LAYOUTS:Record<string,LayoutSpec>={
 'exp-phone-03':L('row',['왼','가','오'],'표식 3개를 한 줄로, 가운데에서 출발해요',{distance:'1~2m',note:'모둠이 차례로'}),
 'exp-phone-05':L('star',FOUR,'색·모양 표식 4개를 둥글게, 가운데에서 출발해요',{note:'출발'}),
 'exp-phone-06':L('grid',NUM(6),'숫자 카드 1~6을 2줄로 놓아요',{distance:'1~2m'}),
 'exp-phone-07':L('star',FOUR,'색 콘 4개를 둥글게 놓아요',{note:'출발'}),
 'exp-phone-10':L('row',['평지','좁은','풀숲'],'구간 시작 표식 3개를 한 줄로',{distance:'2~3m'}),
 'exp-phone-12':L('cross',[],'발 한 걸음 크기의 십자 4칸을 테이프로 그려요'),
 'exp-phone-19':L('row',['빨강','파랑'],'빨강 정거장과 파랑 정거장을 2~3m 띄워요',{distance:'2~3m'}),
 'exp-phone-30':L('carry',['걸어서 왕복 세 번'],'출발·도착 표식 2개',{distance:'5~8m'}),
 'exp-phone-31':L('targets',['빨강','파랑'],'던지는 선에서 빨강 표적은 2m, 파랑 표적은 3m'),
 'exp-phone-32':L('wall',['왼','가','오'],'벽 앞에 표식 3개를 왼쪽·가운데·오른쪽으로',{distance:'3m'}),
 'exp-phone-33':L('pair',['빨강 문','파랑 문'],'짝은 마주 보고, 막는 친구 뒤에 빨강 문·파랑 문',{distance:'3~4m',gates:true}),
 'exp-phone-35':L('row',['1','2','3'],'정거장 표식 3개를 한 줄로',{distance:'2m'}),
 'exp-phone-36':L('row',['빨강','파랑','노랑'],'색 콘 3개를 3m씩 띄워요. 한 명씩 출발',{distance:'3m'}),
 'exp-phone-37':L('pair',['왼','가','오'],'받는 쪽에 표식 3개를 한 줄로',{distance:'2~3m'}),
 'exp-phone-38':L('row',['1','2','3'],'정거장 표식 3개를 한 줄로',{distance:'2m'}),
 'exp-tablet-01':L('grid',['빨강','파랑','노랑','초록','보라','주황'],'색·모양 표식 6개를 2줄 × 3칸으로',{distance:'1.5m'}),
 'exp-tablet-02':L('star',['1','2','3','4'],'자리 표식 4개 · 모둠이 4m × 4m 안에서 한 줄·세모·네모로',{note:'모양'}),
 'exp-tablet-06':L('star',FOUR,'색 표식 4개를 둥글게, 한 번에 한 명씩',{note:'출발'}),
 'exp-tablet-07':L('row',NUM(8),'숫자 카드 1~8을 한 줄로',{distance:'1m'}),
 'exp-tablet-21':L('star',NUM(5),'표식 5개를 별 모양으로, 4명이 서고 하나는 비워요',{note:'빈자리'}),
 'exp-tablet-26':L('star',['빨강','파랑','노랑'],'색 출구 3개를 둥글게, 한 방향으로 돌아요',{note:'출발'}),
 'exp-tablet-31':L('carry',['천을 함께 잡고 운반'],'출발·도착 표식 2개',{distance:'5m'}),
 'exp-tablet-34':L('lanes',['도','도','도','도'],'사람마다 따로 떨어진 길, 발판 2개씩',{distance:'4~5m'}),
 'exp-tablet-35':L('row',['1','2','3','4'],'번호 자리 1~4, 색 콘 4개는 3m 뒤에 모아 둬요',{distance:'1m',pile:FOUR}),
 'exp-tablet-37':L('zones',['빨강(첫째) 바구니','파랑(둘째) 바구니'],'바구니 2개, 물건은 3m 떨어진 곳에 모아 둬요'),
 'exp-tablet-42':L('zones',['공 굴리기','옆걸음 운반'],'구역 2곳을 3m 떨어뜨려요'),
 zigzag:L('grid',NUM(9),'번호 표식 1~9를 3줄 × 3칸으로 · 7번에서 출발',{distance:'1m'}),
 memory:L('star',SHAPES,'● ▲ ■ ◆ 표식을 둥글게, 가운데에서 출발',{note:'출발'}),
 'space-occupier':L('grid',NUM(6),'번호 표식 1~6을 2줄로, 걷는 길이 겹치지 않게',{distance:'1.5m'}),
 'pass-gate-rescue':L('star',NUM(5),'4명이면 표식 5개를 둥글게, 하나는 비워요',{note:'빈자리'}),
 target:L('targets',['왼','가','오'],'던지는 선 앞에 표적 3개를 왼쪽·가운데·오른쪽으로',{level:true}),
 'relay-mission-runner':L('lanes',['반','반','반','반'],'통로마다 출발·반환 표식',{distance:'5m'}),
 'shuttle-run-beep':L('carry',['신호에 맞춰 걸어서 왕복'],'출발·반환 표식 2개',{distance:'편한 거리'}),
 jump:L('row',['1','2','3'],'미끄럽지 않은 섬 표식 3개',{distance:'한 걸음'}),
 'sound-goalball':L('pair',['왼','가','오'],'짝이 마주 보고, 받는 쪽에 표식 3개',{distance:'3m'}),
 'base-running-decide':L('carry',['선생님이 공을 들고 수비'],'출발·다음 베이스 표식 2개',{distance:'4~5m'}),
 'badminton-drop-clear':L('targets',['앞','뒤'],'앞·뒤 표적을 놓아요'),
 // 책상에 앉아 하는 활동: 책상 양쪽에 앉은 자리, 가운데 선이나 컵 문.
 'desk-balloon-volley':L('desk',['첫','둘'],'책상을 붙이고 가운데에 테이프 선, 양쪽에 두세 명씩 앉아요',{note:'테이프 선'}),
 'desk-beanbag-curling':L('rings',[],'미는 선에서 세 걸음 앞에 테이프 과녁을 만들어요',{distance:'세 걸음',note:'미는 선 · 앞에 사람 없음'}),
 'desk-balloon-relay':L('star',NUM(5),'4~6명이 둥글게 앉고, 치는 차례를 정해요',{note:'풍선'}),
 'desk-paper-ball-gate':L('desk',['나'],'책상 양쪽 끝에 컵을 두 개씩 세워 문을 만들어요',{gates:true,note:'종이공은 책상 위로만'}),
 'course-out-map':L('route',NUM(6),'선생님이 선 자리에서 여섯 지점이 모두 보이게 카드를 붙여요',{note:'출발'}),
 'course-out-target':L('targets',['1점','3점'],'훌라후프 하나는 세 걸음, 하나는 여섯 걸음 앞에 놓아요',{noDevice:true}),
 'course-out-compass':L('compass',['북','동','남','서'],'북쪽을 보고 서면 오른쪽이 동쪽, 왼쪽이 서쪽이에요'),
 'course-folk-jegi':L('circle',[],'두 걸음 넘게 떨어져 둥글게 서요. 두 명이 제기 하나를 번갈아 써요',{note:'두 걸음'}),
 'course-folk-tuho':L('targets',['통'],'던지는 선에서 세 걸음 앞에 통을 놓아요. 다음 사람은 선 뒤에서 기다려요',{level:true,noDevice:true}),
 'course-folk-ddakji':L('duel',[],'짝과 마주 서고, 옆 짝과는 팔을 휘둘러도 닿지 않게 떨어져요',{note:'딱지'}),
 'course-folk-gonu':L('gonu',['가','나'],'왼쪽은 가 편, 오른쪽은 나 편. 아래쪽 우물에는 길이 없어요',{note:'우물'}),
 'course-folk-eight':L('eight',[],'두 팔 너비로 8자 길을 그리고, 두 곳을 끊어 다리로 써요',{note:'다리'}),
 'course-folk-biseok':L('stones',[],'네 걸음 떨어진 두 선. 한쪽 선에 비석을 두 걸음씩 띄워 세워요',{distance:'네 걸음'}),
 'course-long-endzone':L('court',['가 편 끝 칸','나 편 끝 칸'],'양 끝에 두 걸음 너비로 끝 칸을 만들어요. 네 명씩 두 편이 서요',{gates:true}),
 'course-long-net':L('court',['가','나'],'무릎보다 낮은 줄을 사이에 두고 두 걸음씩 떨어져 서요',{note:'낮은 줄'}),
 'course-long-field':L('field',NUM(4),'굴리는 선 앞에 표식 네 개를 네모로 놓고, 가운데에 훌라후프를 놓아요',{note:'굴리는 선'}),
 'course-long-castle':L('circle',[],'세 걸음 크기의 원 안에 빈 병 세 개를 세우고, 공격은 원 밖에 둥글게 서요',{note:'빈 병 세 개'}),
 'course-long-target':L('targets',['공'],'굴리는 선에서 네다섯 걸음 앞에 표적 공을 놓아요',{level:true,noDevice:true,note:'굴리는 선 · 앞에 사람 없음'}),
 'course-long-cross':L('carry',['발판을 딛고 건너기'],'출발과 도착 표식을 놓고, 그 사이는 발판만 딛고 가요',{distance:'5m',noDevice:true}),
 'course-long-rope':L('court',['줄 돌리기','줄 돌리기'],'두 명이 네 걸음 떨어져 줄을 돌려요. 넘는 사람은 한쪽에서 줄을 서요',{note:'긴 줄',level:true}),
 'course-fit-power':L('carry',['두 발로 뛰고 그대로 멈추기'],'출발선을 붙이고, 뛰는 앞쪽을 3m 넘게 비워요',{distance:'3m',noDevice:true}),
 squat:L('row',['바닥','의자','벽'],'높이가 다른 자리 3곳',{distance:'가까이'}),
};
/** 1~2학년 교실 수업에서 책상을 두는 두 가지. 활동 하나의 그림이 아니라 그날 수업에 한 장만 쓴다. */
export const DESK_LAYOUTS:Record<Desks,LayoutSpec>={
 keep:L('keep',[],'책상은 그대로 둬요. 의자를 넣고 의자 옆에 서요.'),
 push:L('push',[],'책상을 벽 쪽으로 밀고 가운데를 비워요.'),
};
export const layoutFor=(activity:string)=>LAYOUTS[activity];
