export interface MissionButton {
  id: string;
  amount: number;
  cooldown: number;
  title: string;
  desc: string;
  iconName: string;
  color: string;
  bg: string;
  requires_approval?: boolean;
  gameType?: string;
  isHidden?: boolean;
  prerequisiteMissionId?: string;
  isVaccine?: boolean;
}

export interface MissionTemplate {
  teacher_id?: string | null;
  id: string;
  name: string;
  buttons: MissionButton[];
  created_at: string;
}

export interface GameRoom {
  teacher_id?: string | null;
  id: string;
  pin_code: string;
  name: string;
  template_id: string | null;
  status: 'waiting' | 'playing' | 'paused' | 'locked' | 'tsunami' | 'finished' | 'boss_raid' | 'mafia' | 'time_attack' | 'defense' | 'zombie';
  global_time_modifier: number;
  setup_minutes?: number | null;
  goal_percent?: number;
  started_at: string | null;
  finished_at?: string | null;
  /** 방을 마지막으로 조작한 때. '종료를 잊은 방 닫기'를 적용한 서버만 적는다. */
  last_used_at?: string | null;
  /** 게임 점수를 선생님이 확인한 뒤 올리는지. 모르면 undefined. */
  score_review_enabled?: boolean;
  announcement: string | null;
  active_minigame: any;
  flash_sale?: boolean;
  boss_hp?: number;
  boss_max_hp?: number;
  created_at: string;
}

export interface RoomGroup {
  id: string;
  room_id: string;
  help_requested_at?: string | null;
  group_name: string;
  avatar: string;
  score: number;
  is_defused: boolean;
  is_hacked: boolean;
  item_buff_until: string | null;
  is_blinded_until: string | null;
  spy_device_id: string | null;
  completed_missions: string[];
  pending_missions?: string[];
  badges: string[];
  stats: any;
  updated_at: string;
}
