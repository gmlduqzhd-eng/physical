/** Approved 92 activities from the S/T specification. Eight sensor/camera activities are intentionally absent. */
import {EXPEDITION_CAUTION,EXPEDITION_CLARITY,EXPEDITION_EXPRESSION_CLARITY,EXPEDITION_VARIANT_EQUIPMENT} from './expeditionClarity.js';
export interface ExpeditionSpec { id:string; spec:string; kind:'A'|'B'; name:string; desc:string; recommendedDevice:'스마트폰'|'태블릿 PC'; family:'expression'|'route'|'rhythm'|'timing'|'equipment'|'cooperation'; players:number; equipment:string[]; space:string; safety:string; alternative:string; rounds:number; bpm?:number; grades?:('1~2학년'|'3~4학년군'|'5~6학년군')[]; minSeconds?:number; expressionSteps?:{title:string;guide:string;seconds:number;tip?:string}[]; }
const RAW_EXPEDITION_GAMES: ExpeditionSpec[] = [
  {
    "id": "exp-phone-01",
    "spec": "S01",
    "kind": "B",
    "name": "사방 귀환 보급",
    "desc": "중앙에서 음성이 부른 색 표식을 다녀오고 중앙으로 돌아온다. 지령을 순서대로 제시하고 라운드가 끝나면 성공한 왕복 수를 기록한다.",
    "recommendedDevice": "스마트폰",
    "family": "route",
    "players": 1,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-phone-02",
    "spec": "S02",
    "kind": "B",
    "name": "색깔 환승 미션",
    "desc": "색 표식 사이를 지령 순서대로 계속 이동한다. 중앙 귀환 없이 진행하고 같은 색이 연속으로 나오지 않도록 경로를 생성한다.",
    "recommendedDevice": "스마트폰",
    "family": "route",
    "players": 1,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-phone-03",
    "spec": "S03",
    "kind": "B",
    "name": "규칙 반전 골목",
    "desc": "왼쪽·오른쪽 지령에 맞춰 옆걸음한다. 반전 신호가 나오면 반대 방향으로 수행한다. 정상·반전 상태를 분명히 표시한다.",
    "recommendedDevice": "스마트폰",
    "family": "route",
    "players": 1,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-phone-04",
    "spec": "S04",
    "kind": "B",
    "name": "닫히는 섬 우회전",
    "desc": "목적지와 통행 금지 구역을 함께 제시한다. 금지 구역을 피해 이동한다. 시작점에서 목적지까지 가능한 경로를 남겨 둔다.",
    "recommendedDevice": "스마트폰",
    "family": "route",
    "players": 1,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-phone-05",
    "spec": "S05",
    "kind": "B",
    "name": "기억의 발자국",
    "desc": "세 곳의 방문 순서를 안내한 뒤 기억해서 이동한다. 활동 후 정답을 공개한다. 설정에 따라 순서 길이를 늘릴 수 있게 한다.",
    "recommendedDevice": "스마트폰",
    "family": "route",
    "players": 1,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-phone-06",
    "spec": "S06",
    "kind": "B",
    "name": "숫자 암호 우편",
    "desc": "합이 목표 숫자가 되는 두 숫자 표식을 방문한다. 준비된 숫자로 실제 정답을 만들 수 있는 문제만 제시한다.",
    "recommendedDevice": "스마트폰",
    "family": "route",
    "players": 1,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-phone-07",
    "spec": "S07",
    "kind": "B",
    "name": "콘 재배치 로봇",
    "desc": "색과 상태를 조합한 지령을 제시한다. 학생은 이동하면서 해당 콘을 세우거나 눕힌다. 종료 후 목표 배치와 실제 배치를 비교한다.",
    "recommendedDevice": "스마트폰",
    "family": "route",
    "players": 1,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-phone-08",
    "spec": "S08",
    "kind": "B",
    "name": "두 갈래 보급로",
    "desc": "긴 걷기 코스와 짧은 옆걸음 미션 코스를 제시한다. 두 경로를 모두 수행해야 보급품 한 묶음을 완료한다.",
    "recommendedDevice": "스마트폰",
    "family": "route",
    "players": 1,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-phone-09",
    "spec": "S09",
    "kind": "B",
    "name": "무늬 수집 왕복전",
    "desc": "지점별 색 조각을 가져와 출발점에 놓는다. 앱이 제시한 색 순서대로 무늬를 완성하도록 목표와 확인 화면을 제공한다.",
    "recommendedDevice": "스마트폰",
    "family": "route",
    "players": 1,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-phone-10",
    "spec": "S10",
    "kind": "B",
    "name": "정글 걸음 탐험",
    "desc": "평지 큰 걸음, 좁은 길 옆걸음, 풀숲 무릎 올리기처럼 지형마다 이동 방법을 바꾼다. 지형 순서와 교대 신호를 제공한다.",
    "recommendedDevice": "스마트폰",
    "family": "route",
    "players": 1,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-phone-11",
    "spec": "S11",
    "kind": "B",
    "name": "두 박자 발바꾸기",
    "desc": "두 박자는 왼발 중심, 다음 두 박자는 오른발 중심으로 스텝한다. 라운드마다 앞뒤·좌우 조합을 바꾼다.",
    "recommendedDevice": "스마트폰",
    "family": "rhythm",
    "players": 1,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "bpm": 80
  },
  {
    "id": "exp-phone-12",
    "spec": "S12",
    "kind": "B",
    "name": "네 칸 리듬발판",
    "desc": "바닥 네 칸에서 제시된 발 순서를 수행한다. 앱은 8박자 패턴과 현재 박자를 표시한다. 실제 발 위치를 자동 인식한다고 표시하지 않는다.",
    "recommendedDevice": "스마트폰",
    "family": "rhythm",
    "players": 1,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "bpm": 80
  },
  {
    "id": "exp-phone-13",
    "spec": "S13",
    "kind": "B",
    "name": "사다리 발자국 암호",
    "desc": "테이프 사다리에서 안-안-밖-밖 등 발 순서를 수행한다. 진행 방향과 발 패턴을 구간별로 바꾼다.",
    "recommendedDevice": "스마트폰",
    "family": "rhythm",
    "players": 1,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "bpm": 80
  },
  {
    "id": "exp-phone-14",
    "spec": "S14",
    "kind": "B",
    "name": "줄 없는 줄넘기 항해",
    "desc": "줄 돌리는 팔 동작과 낮은 뛰기 또는 번갈아 딛기를 연결한다. 기본·좌우·앞뒤 스텝 구간을 진행한다.",
    "recommendedDevice": "스마트폰",
    "family": "rhythm",
    "players": 1,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "bpm": 80
  },
  {
    "id": "exp-phone-15",
    "spec": "S15",
    "kind": "B",
    "name": "무릎·손뼉 교차비트",
    "desc": "무릎 올리기, 반대 손 맞대기, 손뼉을 조합한다. 좌우 조합과 반복 마디를 박자에 맞춰 안내한다.",
    "recommendedDevice": "스마트폰",
    "family": "rhythm",
    "players": 1,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "bpm": 80
  },
  {
    "id": "exp-phone-16",
    "spec": "S16",
    "kind": "B",
    "name": "두 리듬 조종사",
    "desc": "발은 일정하게 걷고 팔은 별도 신호에 따라 위·옆·앞으로 뻗는다. 기본 박자와 팔 전환 신호를 구분한다.",
    "recommendedDevice": "스마트폰",
    "family": "rhythm",
    "players": 1,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "bpm": 80
  },
  {
    "id": "exp-phone-17",
    "spec": "S17",
    "kind": "B",
    "name": "박자 배달 드리블",
    "desc": "공을 튀기며 두 표식 사이를 이동한다. 구간마다 사용하는 손이나 돌아오는 코스를 바꾼다.",
    "recommendedDevice": "스마트폰",
    "family": "rhythm",
    "players": 1,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "bpm": 80
  },
  {
    "id": "exp-phone-18",
    "spec": "S18",
    "kind": "B",
    "name": "발끝 터치 리듬섬",
    "desc": "공 위에 발바닥을 번갈아 가볍게 올린다. 한 마디가 끝나면 공을 옆 표식으로 옮겨 다음 조합을 수행한다.",
    "recommendedDevice": "스마트폰",
    "family": "rhythm",
    "players": 1,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "bpm": 80
  },
  {
    "id": "exp-phone-19",
    "spec": "S19",
    "kind": "B",
    "name": "스카프 박자 낚시",
    "desc": "박자에 맞춰 스카프를 띄우고 받는다. 옆걸음, 받는 손, 정거장 이동 조건을 구간마다 바꾼다.",
    "recommendedDevice": "스마트폰",
    "family": "rhythm",
    "players": 1,
    "equipment": [
      "스카프",
      "표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "bpm": 80
  },
  {
    "id": "exp-phone-20",
    "spec": "S20",
    "kind": "B",
    "name": "리듬 복싱 경로전",
    "desc": "허공에 주먹 뻗기, 옆걸음, 가볍게 몸 낮추기를 연결한다. 같은 콤보를 세 방향으로 수행하도록 안내한다.",
    "recommendedDevice": "스마트폰",
    "family": "rhythm",
    "players": 1,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "bpm": 80
  },
  {
    "id": "exp-phone-24",
    "spec": "S24",
    "kind": "B",
    "name": "세 높이 보석 배송",
    "desc": "낮은 위치 손 뻗기, 일어서기, 위쪽 목표로 팔 뻗기를 연결한다. 좌우 목적지를 바꾸며 수행하고 짝이 완료 수를 확인한다.",
    "recommendedDevice": "스마트폰",
    "family": "route",
    "players": 2,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-phone-27",
    "spec": "S27",
    "kind": "B",
    "name": "상체·하체 번갈아 원정",
    "desc": "팔 뻗으며 걷기, 무릎 올리기, 두 동작 연결을 구간별로 수행한다. 단계 순서와 활동 시간을 안내한다.",
    "recommendedDevice": "스마트폰",
    "family": "route",
    "players": 1,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-phone-28",
    "spec": "S28",
    "kind": "B",
    "name": "세 갈래 체력룰렛",
    "desc": "큰 걸음, 옆걸음, 팔 벌려 걷기 등에서 세 미션을 뽑는다. 뽑힌 순서로 모두 수행하고 완료를 확인하면 보물상자를 연다.",
    "recommendedDevice": "스마트폰",
    "family": "route",
    "players": 1,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-phone-29",
    "spec": "S29",
    "kind": "B",
    "name": "몸으로 재는 모래시계",
    "desc": "목표 시간을 확인한 뒤 시간 표시 없이 제자리걸음을 한다. 시간이 되었다고 생각할 때 종료하고 실제 경과 시간과 차이를 확인한다.",
    "recommendedDevice": "스마트폰",
    "family": "timing",
    "players": 1,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-phone-30",
    "spec": "S30",
    "kind": "B",
    "name": "내 페이스 왕복시계",
    "desc": "거치된 기기에서 출발·도착만 기록한다. 세 번 왕복한 소요 시간을 비교하고 비슷한 페이스로 수행했는지 보여 준다.",
    "recommendedDevice": "스마트폰",
    "family": "timing",
    "players": 1,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-phone-31",
    "spec": "S31",
    "kind": "B",
    "name": "이동 표적 콩주머니",
    "desc": "지령에 나온 색 표적에 던지고 직접 회수한다. 다음 라운드에는 던지는 위치나 목표를 바꾸고 표적별 성공을 기록한다.",
    "recommendedDevice": "스마트폰",
    "family": "equipment",
    "players": 1,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-phone-32",
    "spec": "S32",
    "kind": "B",
    "name": "벽 반사 우편배달",
    "desc": "스펀지공을 벽에 보내 받은 뒤 옆 표식으로 이동한다. 서로 다른 위치에서 보내기와 받기를 이어간다.",
    "recommendedDevice": "스마트폰",
    "family": "equipment",
    "players": 1,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-phone-33",
    "spec": "S33",
    "kind": "B",
    "name": "굴러오는 색문 수비",
    "desc": "짝이 좌우 문으로 공을 굴리면 옆걸음으로 이동해 막는다. 공격·수비 역할 교대와 라운드 기록을 제공한다.",
    "recommendedDevice": "스마트폰",
    "family": "equipment",
    "players": 2,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-phone-34",
    "spec": "S34",
    "kind": "B",
    "name": "패스 후 자리 바꾸기",
    "desc": "두 사람이 표식 세 개를 사용한다. 공을 보낸 사람은 빈 표식으로 이동한다. 연속 연결과 두 사람의 참여를 확인한다.",
    "recommendedDevice": "스마트폰",
    "family": "equipment",
    "players": 2,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-phone-35",
    "spec": "S35",
    "kind": "B",
    "name": "풍선 세 점 순찰",
    "desc": "풍선을 띄우며 표식 세 곳을 순서대로 방문한다. 구간마다 사용하는 손을 바꾸고 떨어지면 해당 구간부터 이어간다.",
    "recommendedDevice": "스마트폰",
    "family": "equipment",
    "players": 2,
    "equipment": [
      "풍선",
      "표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-phone-36",
    "spec": "S36",
    "kind": "B",
    "name": "발 드리블 색문 탈출",
    "desc": "음성이 부른 색문으로 공을 몰고 지정 원 안에 멈춘다. 지령 순서와 라운드별 완료 기록을 제공한다.",
    "recommendedDevice": "스마트폰",
    "family": "equipment",
    "players": 1,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-phone-37",
    "spec": "S37",
    "kind": "B",
    "name": "배구 한 걸음 리시브",
    "desc": "짝이 보낸 부드러운 공을 옆 표식으로 이동해 받거나 되돌린다. 좌우 이동과 역할 교대를 안내한다.",
    "recommendedDevice": "스마트폰",
    "family": "equipment",
    "players": 2,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-phone-38",
    "spec": "S38",
    "kind": "B",
    "name": "라켓 세 정거장",
    "desc": "라켓 위에 가벼운 공을 올리고 이동한다. 정거장별로 멈추기, 한 번 튀기기, 방향 바꾸기를 수행한다.",
    "recommendedDevice": "스마트폰",
    "family": "equipment",
    "players": 1,
    "equipment": [
      "라켓",
      "풍선 또는 스펀지공",
      "표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-phone-39",
    "spec": "S39",
    "kind": "B",
    "name": "공 굴림 회수 빙고",
    "desc": "숫자 표적에 공을 굴리고 직접 가져온다. 매번 출발 위치를 바꾸고 확인된 성공 칸으로 빙고를 완성한다.",
    "recommendedDevice": "스마트폰",
    "family": "equipment",
    "players": 1,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-phone-40",
    "spec": "S40",
    "kind": "B",
    "name": "스카프 바꿔잡기",
    "desc": "짝이 각자 스카프를 띄우고 한 걸음 이동해 상대 스카프를 받는다. 손과 이동 방향 조합을 바꿔 성공 조합을 모은다.",
    "recommendedDevice": "스마트폰",
    "family": "equipment",
    "players": 2,
    "equipment": [
      "스카프",
      "표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-phone-41",
    "spec": "S41",
    "kind": "A",
    "name": "무게 바꾸기 이사꾼",
    "desc": "같은 경로에서 가벼운 상자, 무거운 상자, 큰 상자를 옮기는 몸짓을 표현한다. 보폭과 팔, 몸의 힘으로 차이를 보여 준다.",
    "recommendedDevice": "스마트폰",
    "family": "expression",
    "players": 1,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "expressionSteps": [
      {
        "title": "가벼운 상자",
        "guide": "작은 힘으로 상자를 들어 같은 경로를 가볍게 걸어요.",
        "seconds": 30
      },
      {
        "title": "무거운 상자",
        "guide": "같은 경로에서 보폭을 줄이고 몸통과 팔에 힘을 표현해요.",
        "seconds": 30
      },
      {
        "title": "큰 상자",
        "guide": "팔 간격을 넓혀 큰 상자를 함께 옮기는 장면으로 연결해요.",
        "seconds": 30
      }
    ]
  },
  {
    "id": "exp-phone-42",
    "spec": "S42",
    "kind": "A",
    "name": "시간 늘리기 액션배우",
    "desc": "동일한 세 동작 순서를 유지하면서 각 동작을 짧게·길게 표현한다. 표현 시간을 바꿨을 때의 느낌을 비교한다.",
    "recommendedDevice": "스마트폰",
    "family": "expression",
    "players": 1,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "expressionSteps": [
      {
        "title": "원본 세 동작",
        "guide": "걷기, 팔 뻗기, 몸 낮추기를 같은 순서로 이어요.",
        "seconds": 25
      },
      {
        "title": "짧은 장면",
        "guide": "같은 세 동작을 짧고 선명하게 표현해요. 뛰지 않고 동작 길이만 바꿔요.",
        "seconds": 15
      },
      {
        "title": "긴 장면",
        "guide": "같은 순서로 각 동작을 길게 늘이고 차이를 이야기해요.",
        "seconds": 40
      }
    ]
  },
  {
    "id": "exp-phone-43",
    "spec": "S43",
    "kind": "A",
    "name": "높낮이 엘리베이터",
    "desc": "옆걸음을 이어가며 낮음·중간·높음의 신체 모양을 연결한다. 높이 변화가 분명한 이동 동작을 완성한다.",
    "recommendedDevice": "스마트폰",
    "family": "expression",
    "players": 1,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "expressionSteps": [
      {
        "title": "낮은 층",
        "guide": "무릎을 조금 굽혀 낮은 옆걸음과 작은 팔 모양을 연결해요.",
        "seconds": 30
      },
      {
        "title": "중간 층",
        "guide": "편안히 서서 옆걸음을 이어가며 팔을 가슴 높이로 펴요.",
        "seconds": 30
      },
      {
        "title": "높은 층",
        "guide": "발바닥을 바닥에 둔 채 팔을 높이 뻗고 세 높이를 연결해요.",
        "seconds": 30
      }
    ]
  },
  {
    "id": "exp-phone-44",
    "spec": "S44",
    "kind": "A",
    "name": "직선·곡선 발자국 화가",
    "desc": "발로 직선·곡선 경로를 걷고 팔로 같은 모양을 크게 그린다. 두 경로를 이어 하나의 움직이는 그림을 만든다.",
    "recommendedDevice": "스마트폰",
    "family": "expression",
    "players": 1,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "expressionSteps": [
      {
        "title": "직선 발자국",
        "guide": "표식 사이를 직선으로 걸으며 팔로 직선을 크게 그려요.",
        "seconds": 30
      },
      {
        "title": "곡선 발자국",
        "guide": "넓은 곡선을 걸으며 팔로 부드러운 곡선을 그려요.",
        "seconds": 30
      },
      {
        "title": "움직이는 그림",
        "guide": "직선과 곡선 경로를 이어 처음과 끝이 있는 그림을 만들어요.",
        "seconds": 30
      }
    ]
  },
  {
    "id": "exp-phone-45",
    "spec": "S45",
    "kind": "A",
    "name": "신체 동작 암호 3·4·5",
    "desc": "미리 정한 안내 단계에 따라 세 동작, 네 동작, 다섯 동작을 연결한다. 스스로 복기하고 수행을 평가한다. 자동 기억력 검사로 만들지 않는다.",
    "recommendedDevice": "스마트폰",
    "family": "expression",
    "players": 1,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "expressionSteps": [
      {
        "title": "세 동작 연결",
        "guide": "걷기, 팔 벌리기, 몸 낮추기의 세 동작을 연결해요.",
        "seconds": 30
      },
      {
        "title": "네 동작 연결",
        "guide": "세 동작 다음에 옆걸음을 붙여 네 동작을 연결해요. 안내를 다시 봐도 괜찮아요.",
        "seconds": 30
      },
      {
        "title": "다섯 동작 연결",
        "guide": "마지막에 팔로 원 그리기를 붙여 다섯 동작을 이어요. 스스로 순서를 복기해요.",
        "seconds": 30
      }
    ]
  },
  {
    "id": "exp-phone-46",
    "spec": "S46",
    "kind": "A",
    "name": "상하체 다른 로봇",
    "desc": "발 스텝을 유지하며 팔 조합을 바꾼다. 다음 단계에서는 팔 조합을 유지하며 발 경로를 바꾼다.",
    "recommendedDevice": "스마트폰",
    "family": "expression",
    "players": 1,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "expressionSteps": [
      {
        "title": "발 유지·팔 바꾸기",
        "guide": "제자리 발 스텝은 유지하고 팔을 위, 옆, 앞으로 바꿔요.",
        "seconds": 30
      },
      {
        "title": "팔 유지·발 바꾸기",
        "guide": "팔 조합을 반복하며 발을 앞뒤, 좌우로 바꿔요.",
        "seconds": 30
      },
      {
        "title": "로봇 연결",
        "guide": "두 방식을 차례로 연결하고 상체와 하체의 차이를 보여줘요.",
        "seconds": 30
      }
    ]
  },
  {
    "id": "exp-phone-47",
    "spec": "S47",
    "kind": "A",
    "name": "감정 바꾸기 행진",
    "desc": "같은 걷기 경로와 동작을 기쁨·놀람·차분함으로 표현한다. 보폭, 팔, 몸 방향의 차이를 평가한다.",
    "recommendedDevice": "스마트폰",
    "family": "expression",
    "players": 1,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "expressionSteps": [
      {
        "title": "기쁨 행진",
        "guide": "정해둔 걷기 경로를 밝은 팔 동작과 넓은 보폭으로 표현해요.",
        "seconds": 30
      },
      {
        "title": "놀람 행진",
        "guide": "같은 경로에서 몸 방향과 팔 모양을 바꿔 놀람을 표현해요.",
        "seconds": 30
      },
      {
        "title": "차분한 행진",
        "guide": "같은 경로를 작은 보폭과 부드러운 팔 동작으로 걸으며 차이를 느껴요.",
        "seconds": 30
      }
    ]
  },
  {
    "id": "exp-phone-48",
    "spec": "S48",
    "kind": "A",
    "name": "동작 수선공",
    "desc": "매 라운드 원본 세 동작에서 다시 시작한다. 팔 하나, 몸 높이 하나, 진행 방향 하나만 각각 바꿔 표현하고 차이를 비교한다. 변화를 누적하지 않는다.",
    "recommendedDevice": "스마트폰",
    "family": "expression",
    "players": 1,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "expressionSteps": [
      {
        "title": "원본 만들기",
        "guide": "걷기, 팔 벌리기, 몸 낮추기 세 동작을 정해요.",
        "seconds": 30
      },
      {
        "title": "팔만 수선",
        "guide": "원본 세 동작에서 다시 시작해 팔 하나만 바꿔 표현해요.",
        "seconds": 30
      },
      {
        "title": "높이만 수선",
        "guide": "다시 원본 세 동작으로 돌아와 몸 높이 하나만 바꿔요. 앞 변화를 누적하지 않아요.",
        "seconds": 30
      },
      {
        "title": "방향만 수선",
        "guide": "원본에서 다시 시작해 진행 방향 하나만 바꾸고 차이를 비교해요.",
        "seconds": 30
      }
    ]
  },
  {
    "id": "exp-phone-49",
    "spec": "S49",
    "kind": "A",
    "name": "대칭 깨기 댄스",
    "desc": "좌우가 같은 팔·다리 동작으로 시작한다. 이동 스텝을 유지하며 한쪽을 다르게 바꾸고 다시 대칭으로 돌아온다.",
    "recommendedDevice": "스마트폰",
    "family": "expression",
    "players": 1,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "expressionSteps": [
      {
        "title": "대칭으로 출발",
        "guide": "좌우 팔과 다리가 같은 동작으로 걷기 스텝을 만들어요.",
        "seconds": 30
      },
      {
        "title": "대칭 깨기",
        "guide": "걷기 스텝은 유지하고 한쪽 팔 또는 다리 모양을 다르게 바꿔요.",
        "seconds": 30
      },
      {
        "title": "다시 대칭으로",
        "guide": "원래 대칭으로 돌아와 대칭, 비대칭, 대칭의 작품을 연결해요.",
        "seconds": 30
      }
    ]
  },
  {
    "id": "exp-phone-50",
    "spec": "S50",
    "kind": "A",
    "name": "끝동작 이어붙이기",
    "desc": "짝의 마지막 자세를 자신의 첫 자세로 받아 새 이동 동작을 붙인다. 번갈아 연결해 연속 작품을 만든다.",
    "recommendedDevice": "스마트폰",
    "family": "expression",
    "players": 2,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "표식 사이 1~2m 간격과 돌아올 통로",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "expressionSteps": [
      {
        "title": "첫 자세 받기",
        "guide": "1번이 이동 동작 뒤 멈추면 2번이 그 마지막 자세로 시작해요.",
        "seconds": 30
      },
      {
        "title": "새 길 붙이기",
        "guide": "2번이 새 이동 동작을 붙이고 마지막 자세를 1번에게 넘겨요.",
        "seconds": 30
      },
      {
        "title": "작품 잇기",
        "guide": "번갈아 마지막 자세를 첫 자세로 받아 네 장면을 끊김 없이 연결해요.",
        "seconds": 30
      }
    ]
  },
  {
    "id": "exp-tablet-01",
    "spec": "T01",
    "kind": "B",
    "name": "코트 좌표 원정",
    "desc": "네 사람이 서로 다른 좌표를 맡아 바닥 격자로 이동한다. 네 좌표를 모두 채웠다고 확인하면 다음 배치를 제시한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "route",
    "players": 4,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-02",
    "spec": "T02",
    "kind": "B",
    "name": "대형 복사 원정",
    "desc": "모둠이 이동하다 화면의 삼각형·사각형·마름모 대형을 만든다. 대형 확인과 다음 이동 구간을 반복한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "route",
    "players": 4,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-03",
    "spec": "T03",
    "kind": "B",
    "name": "빈칸 구조대",
    "desc": "각 섬의 필요한 인원수를 표시한다. 모든 섬의 정원을 맞추도록 분산한다. 정원 합계가 참여 인원과 맞는 문제를 생성한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "route",
    "players": 4,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-04",
    "spec": "T04",
    "kind": "B",
    "name": "연결도로 보급대",
    "desc": "각자 맡은 통로로 보급품을 운반한다. 막힌 도로가 바뀌면 새로운 통로로 이동한다. 통행 가능한 대체 경로를 유지한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "route",
    "players": 4,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-05",
    "spec": "T05",
    "kind": "B",
    "name": "기억 무늬 발자국",
    "desc": "색 배치를 잠깐 보여 준 뒤 가린다. 모둠이 실제 표식에 서서 배치를 재현하고 정답 공개 후 수행을 확인한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "route",
    "players": 4,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-06",
    "spec": "T06",
    "kind": "B",
    "name": "색과 글자 갈림길",
    "desc": "각자 네 갈래 코스를 둔다. 글자의 뜻 또는 글자의 색 중 현재 규칙에 맞는 길을 다녀온다.",
    "recommendedDevice": "태블릿 PC",
    "family": "route",
    "players": 4,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-07",
    "spec": "T07",
    "kind": "B",
    "name": "모둠 숫자 사다리",
    "desc": "각자 오름차순·짝수·두 칸씩 등 다른 규칙으로 바닥 숫자를 방문한다. 전원 완료를 확인하면 공동 단계가 끝난다.",
    "recommendedDevice": "태블릿 PC",
    "family": "route",
    "players": 4,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-08",
    "spec": "T08",
    "kind": "B",
    "name": "미로 길 설계단",
    "desc": "출발점, 목적지, 금지 칸을 확인해 경로를 정한다. 각자 분리된 코스에서 수행한다. 도달 가능한 미로만 제시한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "route",
    "players": 4,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-09",
    "spec": "T09",
    "kind": "B",
    "name": "기준 방향 탐험대",
    "desc": "각자 바닥에 정한 앞쪽을 기준으로 화면 화살표를 해석한다. 기준 방향을 바꿔 같은 지령을 다른 경로로 수행한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "route",
    "players": 4,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-10",
    "spec": "T10",
    "kind": "B",
    "name": "신호 규칙 스위치",
    "desc": "초록은 걷기, 파랑은 옆걸음으로 시작한다. 다음 라운드에는 규칙을 바꾼다. 틀려도 다음 신호에 다시 참여한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "route",
    "players": 4,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-11",
    "spec": "T11",
    "kind": "A",
    "name": "몸으로 그리는 항로",
    "desc": "원형·물결·지그재그 경로를 함께 걸으며 팔 동작을 연결한다. 세 항로를 이어 여행 장면을 만든다.",
    "recommendedDevice": "태블릿 PC",
    "family": "expression",
    "players": 4,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "expressionSteps": [
      {
        "title": "원형 항로",
        "guide": "간격을 지키며 원형 경로를 걷고 팔을 둥글게 움직여요.",
        "seconds": 30
      },
      {
        "title": "물결 항로",
        "guide": "물결 경로를 걸으며 팔 높이를 부드럽게 바꿔요.",
        "seconds": 30
      },
      {
        "title": "지그재그 항로",
        "guide": "지그재그를 걷고 세 항로를 연결해 여행 장면을 완성해요.",
        "seconds": 30
      }
    ]
  },
  {
    "id": "exp-tablet-12",
    "spec": "T12",
    "kind": "A",
    "name": "로봇 공장 생산라인",
    "desc": "네 사람이 당기기·옮기기·펴기·옆걸음 공정을 동시에 표현한다. 단계마다 역할을 바꾸어 전원이 네 공정을 수행한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "expression",
    "players": 4,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "expressionSteps": [
      {
        "title": "공정 1차",
        "guide": "1번 당기기, 2번 옮기기, 3번 펴기, 4번 옆걸음을 동시에 표현해요.",
        "seconds": 30
      },
      {
        "title": "공정 2차",
        "guide": "1번 옮기기, 2번 펴기, 3번 옆걸음, 4번 당기기로 바꿔요.",
        "seconds": 30
      },
      {
        "title": "공정 3차",
        "guide": "1번 펴기, 2번 옆걸음, 3번 당기기, 4번 옮기기로 바꿔요.",
        "seconds": 30
      },
      {
        "title": "공정 4차",
        "guide": "1번 옆걸음, 2번 당기기, 3번 옮기기, 4번 펴기로 바꿔 모두 네 공정을 해요.",
        "seconds": 30
      }
    ]
  },
  {
    "id": "exp-tablet-13",
    "spec": "T13",
    "kind": "A",
    "name": "높낮이 파도 행진",
    "desc": "이동하면서 앞사람의 팔 높이를 차례로 전달한다. 작은 파도·큰 파도·두 갈래 파도를 연결한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "expression",
    "players": 4,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "expressionSteps": [
      {
        "title": "작은 파도",
        "guide": "이동 간격을 지키며 앞사람의 작은 팔 높이를 차례로 전달해요.",
        "seconds": 30
      },
      {
        "title": "큰 파도",
        "guide": "팔을 더 높게 바꿔 큰 파도를 앞에서 뒤로 전달해요.",
        "seconds": 30
      },
      {
        "title": "두 갈래 파도",
        "guide": "두 줄로 나눠 서로 다른 파도를 전달하고 함께 끝내요.",
        "seconds": 30
      }
    ]
  },
  {
    "id": "exp-tablet-14",
    "spec": "T14",
    "kind": "A",
    "name": "신체 문자 송신소",
    "desc": "짝마다 글자와 기호를 몸으로 표현한다. 글자 사이를 이동 동작으로 연결해 모둠 메시지를 완성한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "expression",
    "players": 4,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "expressionSteps": [
      {
        "title": "글자 만들기",
        "guide": "짝이 정한 글자 하나를 팔과 몸통 모양으로 표현해요.",
        "seconds": 30
      },
      {
        "title": "기호 연결",
        "guide": "글자 다음에 별이나 원 기호를 몸으로 만들고 사이를 옆걸음으로 이어요.",
        "seconds": 30
      },
      {
        "title": "모둠 메시지",
        "guide": "짝별 글자와 기호 사이에 이동 동작을 넣어 모둠 메시지로 연결해요.",
        "seconds": 30
      }
    ]
  },
  {
    "id": "exp-tablet-15",
    "spec": "T15",
    "kind": "A",
    "name": "움직이는 분수대",
    "desc": "팔로 물줄기를 표현하며 옆걸음으로 자리를 옮긴다. 동시·엇갈림·차례로 움직이는 장면을 연결한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "expression",
    "players": 4,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "expressionSteps": [
      {
        "title": "동시 분수",
        "guide": "옆걸음으로 자리를 옮기며 모두 동시에 팔 물줄기를 올려요.",
        "seconds": 30
      },
      {
        "title": "엇갈린 분수",
        "guide": "짝과 번갈아 팔을 올리고 내리며 이동해요.",
        "seconds": 30
      },
      {
        "title": "차례 분수",
        "guide": "번호 순으로 물줄기를 올리고 세 장면을 차례로 연결해요.",
        "seconds": 30
      }
    ]
  },
  {
    "id": "exp-tablet-16",
    "spec": "T16",
    "kind": "A",
    "name": "보이지 않는 상자 이사단",
    "desc": "네 사람이 가상 상자의 모서리를 잡은 듯 간격을 유지하며 걷는다. 단계마다 폭과 높이를 바꿔 함께 운반한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "expression",
    "players": 4,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "expressionSteps": [
      {
        "title": "상자 모서리 잡기",
        "guide": "네 사람이 가상 상자 모서리를 잡은 듯 간격을 맞춰 걸어요.",
        "seconds": 30
      },
      {
        "title": "폭 바꾸기",
        "guide": "상자 폭이 넓어진 장면을 팔 간격과 걸음으로 함께 표현해요.",
        "seconds": 30
      },
      {
        "title": "높이 바꾸기",
        "guide": "같은 간격으로 상자를 낮게, 높게 옮기며 함께 도착해요.",
        "seconds": 30
      }
    ]
  },
  {
    "id": "exp-tablet-17",
    "spec": "T17",
    "kind": "A",
    "name": "스텝으로 쓰는 이름",
    "desc": "이름의 음절마다 발 스텝을 만든다. 모둠원의 스텝을 이어 모두 함께 이름 행진을 수행한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "expression",
    "players": 4,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "expressionSteps": [
      {
        "title": "내 이름 스텝",
        "guide": "자신의 이름 음절마다 한 발 스텝을 정해 몸으로 표현해요. 이름을 앱에 입력하지 않아요.",
        "seconds": 30
      },
      {
        "title": "서로 배우기",
        "guide": "모둠원의 이름 스텝을 한 사람씩 보여주고 모두 따라 해요.",
        "seconds": 30
      },
      {
        "title": "이름 행진",
        "guide": "모든 이름 스텝 사이에 걷기를 넣고 함께 이름 행진을 완성해요.",
        "seconds": 30
      }
    ]
  },
  {
    "id": "exp-tablet-18",
    "spec": "T18",
    "kind": "B",
    "name": "다른 춤 같은 박자",
    "desc": "같은 네 박자에 각자 다른 스텝을 수행한다. 짝의 동작을 배우고 마지막에는 네 사람의 조합을 연결한다. 박자와 단계 진행을 구현한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "rhythm",
    "players": 4,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "bpm": 80
  },
  {
    "id": "exp-tablet-19",
    "spec": "T19",
    "kind": "A",
    "name": "원정대 퍼레이드",
    "desc": "전원이 출발·바람길·큰물결·도착의 네 장면을 이동하며 표현한다. 보폭·속도·팔의 세기를 달리한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "expression",
    "players": 4,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "expressionSteps": [
      {
        "title": "출발 장면",
        "guide": "보폭이 작은 걷기와 가벼운 팔 동작으로 함께 출발해요.",
        "seconds": 30
      },
      {
        "title": "바람길 장면",
        "guide": "옆걸음과 기울이지 않는 팔 흔들기로 바람길을 표현해요.",
        "seconds": 30
      },
      {
        "title": "큰물결 장면",
        "guide": "몸 높낮이와 팔의 강약을 바꾸어 큰물결을 표현해요.",
        "seconds": 30
      },
      {
        "title": "도착 장면",
        "guide": "큰 걸음에서 작은 걸음으로 바꿔 함께 멈추고 네 장면을 연결해요.",
        "seconds": 30
      }
    ]
  },
  {
    "id": "exp-tablet-20",
    "spec": "T20",
    "kind": "A",
    "name": "동작 조합 교환소",
    "desc": "짝끼리 세 동작을 보여 주고 서로 배운다. 짝을 바꿔 다시 교환한 뒤 여섯 동작을 연결한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "expression",
    "players": 4,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "expressionSteps": [
      {
        "title": "세 동작 교환",
        "guide": "짝끼리 세 동작을 보여 주고 서로 배워요.",
        "seconds": 60
      },
      {
        "title": "짝 바꿔 교환",
        "guide": "짝을 바꾸어 다시 세 동작을 보여 주고 서로 배워요.",
        "seconds": 60
      },
      {
        "title": "여섯 동작 연결",
        "guide": "서로에게 배운 두 묶음의 세 동작을 여섯 동작으로 연결해요.",
        "seconds": 60
      }
    ]
  },
  {
    "id": "exp-tablet-21",
    "spec": "T21",
    "kind": "B",
    "name": "패스하고 빈자리",
    "desc": "네 사람과 표식 다섯 개를 사용한다. 공을 보낸 사람은 빈자리로 이동한다. 전원의 이동과 받기 참여를 확인한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "equipment",
    "players": 4,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-22",
    "spec": "T22",
    "kind": "B",
    "name": "두 공 교차 배송",
    "desc": "두 짝이 분리된 통로에서 다른 색 공을 주고받고 받는 위치를 바꾼다. 화면이 제시한 색 순서로 두 배송을 완료한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "equipment",
    "players": 4,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-23",
    "spec": "T23",
    "kind": "B",
    "name": "벽 패스 왕복 항로",
    "desc": "짝에게 벽 바운드 패스를 보낸 뒤 옆 표식을 다녀온다. 다시 받을 위치를 잡으며 이동과 패스를 연결한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "equipment",
    "players": 4,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-24",
    "spec": "T24",
    "kind": "B",
    "name": "배구 세 연결 원정",
    "desc": "받기·올리기·넘기기 역할을 바꾸며 공을 보낸 뒤 새 자리로 이동한다. 쉬운 단계에서는 잡아 보내기를 허용한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "equipment",
    "players": 4,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-25",
    "spec": "T25",
    "kind": "B",
    "name": "드리블 박자 교대전",
    "desc": "모두 개인 공으로 같은 박자를 따른다. 구간마다 사용하는 손·발 또는 이동 코스를 바꾼다.",
    "recommendedDevice": "태블릿 PC",
    "family": "rhythm",
    "players": 4,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "bpm": 80
  },
  {
    "id": "exp-tablet-26",
    "spec": "T26",
    "kind": "B",
    "name": "축구 멈춤 출발 기지",
    "desc": "공을 몰다가 신호에 맞춰 발바닥으로 멈춘다. 다음 신호에는 다른 출구로 이동해 여러 기지를 순환한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "equipment",
    "players": 4,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-27",
    "spec": "T27",
    "kind": "B",
    "name": "굴림 표적 빙고",
    "desc": "각자 통로에서 공을 굴리고 회수한다. 서로 다른 목표 칸을 맡아 공용 빙고판을 완성한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "equipment",
    "players": 4,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-28",
    "spec": "T28",
    "kind": "B",
    "name": "콩주머니 세 구역 배송",
    "desc": "가까운·중간·먼 표적에 던진다. 공통 회수 신호에 모두 이동하고 세 구역의 배송 목표를 채운다.",
    "recommendedDevice": "태블릿 PC",
    "family": "equipment",
    "players": 4,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-29",
    "spec": "T29",
    "kind": "B",
    "name": "풍선 연결 정거장",
    "desc": "짝마다 풍선을 주고받으며 표식 사이를 이동한다. 정거장별로 사용하는 손이나 주고받기 횟수를 바꾼다.",
    "recommendedDevice": "태블릿 PC",
    "family": "equipment",
    "players": 4,
    "equipment": [
      "풍선",
      "표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-30",
    "spec": "T30",
    "kind": "B",
    "name": "라켓 이동 수비망",
    "desc": "짝이 보낸 풍선이나 느린 공을 지정 구역으로 옆걸음해 돌려준다. 받는 구역과 역할을 바꾼다.",
    "recommendedDevice": "태블릿 PC",
    "family": "equipment",
    "players": 4,
    "equipment": [
      "라켓",
      "풍선 또는 스펀지공",
      "표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-31",
    "spec": "T31",
    "kind": "B",
    "name": "천 위 화물 공동배송",
    "desc": "2~4명이 천 가장자리를 잡고 가벼운 공을 운반한다. 옆걸음·넓은 회전·낮추기 구간을 함께 수행한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "cooperation",
    "players": 4,
    "equipment": [
      "작은 천",
      "가벼운 공",
      "표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-32",
    "spec": "T32",
    "kind": "B",
    "name": "움직이는 공 수로",
    "desc": "각자 짧은 홈통으로 공을 다음 사람에게 굴린다. 보낸 사람은 줄 끝으로 이동해 수로를 연결한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "cooperation",
    "players": 4,
    "equipment": [
      "짧은 홈통",
      "가벼운 공",
      "표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-33",
    "spec": "T33",
    "kind": "B",
    "name": "사각형 보급 루프",
    "desc": "네 사람이 사각 코스의 서로 다른 변을 맡는다. 각 구간의 출발 바구니와 도착 바구니 사이를 왕복하고 배송 목표를 모두 채운다.",
    "recommendedDevice": "태블릿 PC",
    "family": "cooperation",
    "players": 4,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-34",
    "spec": "T34",
    "kind": "B",
    "name": "개척자 발판 다리",
    "desc": "각자 바닥 고리를 앞쪽으로 옮기고 그 안으로 걸어 들어간다. 전원이 자기 통로를 건너면 공동 다리를 완성한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "cooperation",
    "players": 4,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-35",
    "spec": "T35",
    "kind": "B",
    "name": "콘 설계도 복원단",
    "desc": "각자 맡은 구역의 색 콘을 옮겨 화면 설계도를 재현한다. 완료 확인 후 일부 위치가 바뀐 다음 설계도를 제시한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "cooperation",
    "players": 4,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-36",
    "spec": "T36",
    "kind": "B",
    "name": "암호 조각 동시 수송",
    "desc": "각자 다른 경로에서 숫자·그림 조각을 가져온다. 준비된 조각으로 해결 가능한 암호 조건을 제시하고 모둠이 조립한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "cooperation",
    "players": 4,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-37",
    "spec": "T37",
    "kind": "B",
    "name": "화물 분류 규칙 전환",
    "desc": "각자 수집 칸에서 물건을 운반한다. 색 분류에서 모양 분류로 규칙이 바뀌면 목적지와 경로를 조정한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "cooperation",
    "players": 4,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-38",
    "spec": "T38",
    "kind": "B",
    "name": "지원 요청 구조망",
    "desc": "네 기지가 서로 다른 보급품을 요청한다. 각자 맡은 통로로 물품을 전달하고 네 요청을 함께 해결한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "cooperation",
    "players": 4,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-39",
    "spec": "T39",
    "kind": "B",
    "name": "다른 길 같은 도착",
    "desc": "걷기·옆걸음·표식 돌아가기 등 서로 다른 경로를 맡는다. 출발 시점을 조절해 정해진 시간 구간 안에 함께 도착한다. 도착 확인은 수동으로 기록한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "timing",
    "players": 4,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-40",
    "spec": "T40",
    "kind": "B",
    "name": "같은 자리 금지 패스 작전",
    "desc": "네 사람과 받기 표식 여섯 개를 사용한다. 같은 라운드에서 공을 받은 표식은 다시 사용하지 않는다. 전원이 서로 다른 공간에서 받으면 라운드를 끝내고 사용 상태를 초기화한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "cooperation",
    "players": 4,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-41",
    "spec": "T41",
    "kind": "B",
    "name": "팀 탐사 빙고",
    "desc": "이동·리듬·공 조작 구역을 순환한다. 각자 두 종류 이상의 활동에 참여해야 공동 빙고 완료 조건을 충족한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "cooperation",
    "players": 4,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-42",
    "spec": "T42",
    "kind": "B",
    "name": "네 종목 동시 원정",
    "desc": "발놀림·공 굴리기·리듬 스텝·옆걸음 운반을 네 구역에서 동시에 수행한다. 교대음마다 이동해 모두 네 종목을 경험한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "cooperation",
    "players": 4,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 4
  },
  {
    "id": "exp-tablet-43",
    "spec": "T43",
    "kind": "B",
    "name": "갈림길 던전 원정",
    "desc": "각 방에서 콘 사이 옆걸음과 지그재그 걷기 등 두 활동 중 하나를 고른다. 모두 완료했다고 확인하면 다음 방을 연다.",
    "recommendedDevice": "태블릿 PC",
    "family": "cooperation",
    "players": 4,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3
  },
  {
    "id": "exp-tablet-44",
    "spec": "T44",
    "kind": "B",
    "name": "협동 보스 수리전",
    "desc": "발 구르기·팔 벌려 걷기·콩주머니 운반·공 굴리기로 네 장치를 수리한다. 개인 목표를 채우고 역할을 교대해 공동 목표를 달성한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "cooperation",
    "players": 4,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 4
  },
  {
    "id": "exp-tablet-45",
    "spec": "T45",
    "kind": "A",
    "name": "한 장면 네 가지 움직임",
    "desc": "같은 장면을 큰 걸음·작은 옆걸음·높낮이·팔의 강약으로 나누어 표현한다. 네 표현을 연속 장면으로 연결한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "expression",
    "players": 4,
    "equipment": [
      "바닥 테이프 또는 색 표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 3,
    "expressionSteps": [
      {
        "title": "큰 걸음 장면",
        "guide": "같은 여행 장면을 1번은 큰 걸음으로 표현하고 모두 따라 해요.",
        "seconds": 30
      },
      {
        "title": "작은 옆걸음 장면",
        "guide": "2번의 작은 옆걸음 표현을 모두 이어 해요.",
        "seconds": 30
      },
      {
        "title": "높낮이 장면",
        "guide": "3번의 몸 높낮이를 모두 연결해요.",
        "seconds": 30
      },
      {
        "title": "팔 강약 장면",
        "guide": "4번의 팔 강약 표현을 이어 네 가지 표현의 한 장면을 완성해요.",
        "seconds": 30
      }
    ]
  },
  {
    "id": "exp-tablet-46",
    "spec": "T46",
    "kind": "B",
    "name": "순서 바꾸는 원정 열차",
    "desc": "걷기·옆걸음·표식 돌기·공 굴리기 구역의 방문 순서를 보여 준다. 순서를 기억해 중복 방문 없이 수행하고 종료 후 확인한다.",
    "recommendedDevice": "태블릿 PC",
    "family": "cooperation",
    "players": 4,
    "equipment": [
      "부드러운 공 또는 콩주머니",
      "표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 4
  },
  {
    "id": "exp-tablet-50",
    "spec": "T50",
    "kind": "B",
    "name": "원정대 합동 탈출",
    "desc": "지그재그 코스, 공 패스 5회, 8박자 전신 동작, 천으로 공 운반의 네 방을 진행한다. 각 방에서 전원 참여를 확인한 뒤 다음 방을 연다.",
    "recommendedDevice": "태블릿 PC",
    "family": "cooperation",
    "players": 4,
    "equipment": [
      "작은 천",
      "가벼운 공",
      "표식"
    ],
    "space": "서로 겹치지 않는 2~4개 통로와 기기 거치 공간",
    "safety": "기기는 고정하고 걸어서 이동해요. 통로를 분리하고 공은 얼굴을 향해 던지지 않아요. 통증이 있으면 멈춰요.",
    "alternative": "거리를 줄이거나 앉아서 팔로 같은 순서와 방향을 표현해요. 짝이 도구 이동을 도와줄 수 있어요.",
    "rounds": 4
  }
];
/** 안전 문장: 공 문구는 준비물에 공이 있는 활동에만 붙이고, 나머지는 그 활동에 필요한 주의 한 줄로 바꾼다. */
const BALL_SENTENCE='통로를 분리하고 공은 얼굴을 향해 던지지 않아요.';
function safetyFor(game:ExpeditionSpec):string{
  const caution=EXPEDITION_CAUTION[game.id];
  if(!caution&&game.equipment.some(item=>/공/.test(item)))return game.safety;
  return game.safety.replace(BALL_SENTENCE,`다른 모둠과 길이 겹치지 않게 해요.${caution?' '+caution:''}`);
}
/** 수업용 안내(준비물 수량·선생님 말투 설명·학년·구간 시간)를 덮어쓴 목록. */
export const EXPEDITION_GAMES: ExpeditionSpec[] = RAW_EXPEDITION_GAMES.map(game=>{
  const c=EXPEDITION_CLARITY[game.id],a=EXPEDITION_EXPRESSION_CLARITY[game.id],gear=EXPEDITION_VARIANT_EQUIPMENT[game.id];
  let next=c?{...game,...c,name:c.name??game.name}:gear?{...game,equipment:gear}:game;
  // 표현(A형) 원정: 학생이 읽는 설명·단계·단계별 꿀팁을 "~해요" 말투로 덮어쓴다.
  if(a)next={...next,name:a.name??next.name,desc:a.desc,players:a.players??next.players,...(a.grades?{grades:a.grades}:{}),expressionSteps:a.steps??next.expressionSteps!.map((step,i)=>({...step,tip:a.tips?.[i]??step.tip}))};
  next={...next,safety:safetyFor(next)};
  // 어려운 말 '거치'를 쉬운 말로(공간 안내는 준비 화면에 그대로 보여요).
  return next.space.includes('거치')?{...next,space:next.space.replaceAll('기기 거치 공간','기기를 세워 둘 자리').replaceAll('거치','세워 두기')}:next;
});
export const EXPEDITION_BY_ID = new Map(EXPEDITION_GAMES.map(game=>[game.id,game]));
export const HELD_EXPEDITION_SPECS = ["S21","S22","S23","S25","S26","T47","T48","T49"];
