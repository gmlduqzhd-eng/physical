-- 수업방 서버 규칙 세 가지: (1) 안내형 수업방에서 예전 점수 아이템 막기, (2) 한 번 최대 점수 지키기,
-- (3) 종료를 잊은 방 저절로 닫기. 적용 순서와 확인 방법은 docs/server-room-guard-20261225.md에 있다.
-- SQL Editor에서 처음부터 끝까지 한 번에 실행한다. 중간에 멈추면 아무것도 바뀌지 않는다. 다시 실행해도 된다.
-- psql로 실행할 때는 psql -X -1 -v ON_ERROR_STOP=1 -f <이 파일>을 쓴다.
SELECT set_config('lock_timeout','5s',true);

-- 0) 시작 확인: 서버에 있는 함수가 저장소의 기록과 같은 때만 바꾼다. 손으로 고친 것을 덮어쓰지 않는다.
DO $guard$
DECLARE item record; found_hash text; body text; missing text[]:='{}'; changed text[]:='{}'; ledger jsonb:='[]';
BEGIN
 -- 본문은 띄어쓰기·줄바꿈 차이를 지우고 견준다(붙여넣을 때 줄 끝이 바뀔 수 있다). 앞의 것이 바꾸기 전, 뒤의 것이 바꾼 뒤.
 FOR item IN SELECT * FROM (VALUES
  ('physical_internal.secure_create_guided_classroom(text,text,integer,integer,integer)','수업방 만들기',ARRAY['17fc3ab5f1d7b57bfabd3908016d8df8','d396c2d0379fdbf0fc65b384f4359068']),
  ('physical_internal.classroom_effect(uuid,text,uuid,text)','점수 아이템',ARRAY['b57eb1fd7ca11e61f71463a3b2ad2849','1f66c263c95da55664f1ce1e51eed3c0']),
  ('physical_internal.secure_attack_group(uuid,uuid,integer)','다른 모둠 잠그기',ARRAY['952f8a01f62e55c34cda0c64e02c9eda','a3705a4553c7dc188ca16a44dd3d274f']),
  ('physical_internal.secure_purchase_classroom_buff(uuid)','점수 2배 아이템',ARRAY['f57dc8957b1eb3f30b79fca3dd2a4d58','ff99944b6b4a6d3828d0a9addc49b6b1']),
  ('physical_internal.secure_increment_classroom_score(uuid,integer,text)','점수 바로 더하기',ARRAY['c833534a425a01b8b934669dfa424dbd','7bba850adca7e4849798509509d21621']),
  ('physical_internal.submit_classroom_score(uuid,integer,text,text)','점수 보내기',ARRAY['61a3876dc6b91e444ae80e5d9c109457','d4d4bf0e5e8ecde515d5e930d0ae75c0']),
  ('physical_internal.stamp_classroom_finished()','종료 시각 적기',ARRAY['22a0c8d72b7946ef32c1f36192765bb7','2dbc87ea3efb0ea07a51705b352067f9']),
  ('physical_internal.cleanup_classrooms(boolean)','매시간 정리',ARRAY['47ad488ebf96be2f087338f24815f026','7c2595441b3d33b993154581780d7e03']),
  ('physical_internal.classroom_maintenance_status()','정리 기록 보기',ARRAY['ed1b82e25634af5f8cbfdb8ce5a2d23c','e6fd9835e5aa758467aaf8918bb5cc33']),
  ('physical_internal.managed_classrooms()','내 수업 정리 목록',ARRAY['ab2311cad0690f78c019bb9194682310','2f93240d7611d900c6bae860645824d1']),
  ('physical_internal.trusted_increment_classroom_score(uuid,integer,text)','점수 적는 장부',ARRAY['254e73c7ac5ddc899dde60cff5c800ec']),
  ('physical_internal.clear_finished_classroom_roster()','종료 때 명단 지우기',ARRAY['8e9cce9b96cb4bf059c15a46c734f4f4']),
  ('physical_internal.can_write_group(uuid)','모둠 권한',NULL),
  ('physical_internal.owns_classroom(uuid)','선생님 권한',NULL),
  ('physical_internal.member_classroom(uuid,uuid)','학생 권한',NULL),
  ('physical_internal.create_secure_classroom(text,uuid,text[])','방 만들기 바탕',NULL)
 ) AS known(signature,label,hashes) LOOP
  IF to_regprocedure(item.signature) IS NULL THEN missing:=missing||(item.label||'('||item.signature||')'); CONTINUE; END IF;
  SELECT p.prosrc INTO body FROM pg_proc p WHERE p.oid=to_regprocedure(item.signature);
  found_hash:=md5(btrim(regexp_replace(body,'[[:space:]]+',' ','g')));
  IF item.hashes IS NOT NULL AND NOT found_hash=ANY(item.hashes) THEN changed:=changed||(item.label||'('||split_part(split_part(item.signature,'.',2),'(',1)||', 지금 '||left(found_hash,8)||')'); END IF;
  SELECT ledger||jsonb_build_array(jsonb_build_array(p.oid::regprocedure::text,p.proowner,p.proacl::text,p.prosecdef,p.proconfig)) INTO ledger FROM pg_proc p WHERE p.oid=to_regprocedure(item.signature);
 END LOOP;
 -- 앱이 부르는 바깥 함수가 안쪽 함수를 그대로 부르는지도 본다.
 FOR item IN SELECT * FROM (VALUES
  ('public.create_guided_classroom(text,text,integer,integer,integer)','physical_internal.secure_create_guided_classroom('),
  ('public.classroom_effect(uuid,text,uuid,text)','physical_internal.classroom_effect('),
  ('public.attack_group(uuid,uuid,integer)','physical_internal.secure_attack_group('),
  ('public.purchase_classroom_buff(uuid)','physical_internal.secure_purchase_classroom_buff('),
  ('public.increment_classroom_score(uuid,integer,text)','physical_internal.secure_increment_classroom_score('),
  ('public.submit_classroom_score(uuid,integer,text,text)','physical_internal.submit_classroom_score('),
  ('public.classroom_maintenance_status()','physical_internal.classroom_maintenance_status('),
  ('public.managed_classrooms()','physical_internal.managed_classrooms(')
 ) AS wrapper(signature,inner_call) LOOP
  IF to_regprocedure(item.signature) IS NULL THEN missing:=missing||item.signature; CONTINUE; END IF;
  SELECT p.prosrc INTO body FROM pg_proc p WHERE p.oid=to_regprocedure(item.signature);
  IF position(item.inner_call IN body)=0 THEN changed:=changed||item.signature; END IF;
 END LOOP;
 FOR item IN SELECT * FROM (VALUES
  ('public','game_rooms',ARRAY['id','teacher_id','status','created_at','started_at','setup_minutes','score_limit','score_review_enabled','finished_at','retention_started_at']),
  ('public','room_groups',ARRAY['id','room_id','updated_at']),
  ('physical_internal','score_actions',ARRAY['action_id','group_id','amount','created_at']),
  ('physical_internal','student_score_requests',ARRAY['room_id','action_id','created_at']),
  ('physical_internal','boss_damage_actions',ARRAY['room_id','created_at']),
  ('physical_internal','classroom_members',ARRAY['room_id','user_id','expires_at']),
  ('physical_internal','classroom_viewers',ARRAY['room_id','expires_at']),
  ('physical_internal','teacher_access',ARRAY['user_id','expires_at']),
  ('physical_internal','room_retention',ARRAY['room_id','days']),
  ('physical_internal','maintenance_runs',ARRAY['ran_at','deleted_rooms','expired_members','outcome'])
 ) AS shape(sch,tbl,cols) LOOP
  SELECT missing||coalesce(array_agg(item.sch||'.'||item.tbl||'.'||c),'{}') INTO missing FROM unnest(item.cols) c
   WHERE NOT EXISTS(SELECT 1 FROM information_schema.columns i WHERE i.table_schema=item.sch AND i.table_name=item.tbl AND i.column_name=c);
 END LOOP;
 IF (SELECT count(*) FROM pg_trigger t WHERE t.tgrelid=to_regclass('public.game_rooms') AND t.tgenabled='O' AND t.tgname IN ('stamp_classroom_finished','classroom_roster_clear_on_finish'))<>2
 THEN missing:=missing||'수업방 종료 트리거 2개'::text; END IF;
 IF cardinality(missing)>0 OR cardinality(changed)>0 THEN
  RAISE EXCEPTION '멈췄어요. 서버는 하나도 바뀌지 않았어요.%', concat(
   CASE WHEN cardinality(missing)>0 THEN ' 있어야 할 것이 없어요: '||array_to_string(missing,', ')||'.' END,
   CASE WHEN cardinality(changed)>0 THEN ' 저장소의 기록과 내용이 달라요: '||array_to_string(changed,', ')||'.' END,
   ' 억지로 실행하지 말고, 이 글을 그대로 복사해 개발 담당에게 보여 주세요.');
 END IF;
 PERFORM set_config('physical.room_guard_acl',ledger::text,true);
END $guard$;
DO $together$ BEGIN
 -- 위의 확인이 따로 실행됐으면(일부만 골라 실행한 때) 여기서 멈춘다.
 IF coalesce(current_setting('physical.room_guard_acl',true),'')='' THEN
  RAISE EXCEPTION '멈췄어요. 서버는 하나도 바뀌지 않았어요. 파일 내용을 처음부터 끝까지 모두 붙여넣고 한 번에 실행해 주세요.';
 END IF;
END $together$;

-- 1) 칸 더하기. 있던 칸과 자료는 건드리지 않는다.
DO $columns$ BEGIN
 -- 안내형 수업방(create_guided_classroom으로 만든 방) 표시와, 방을 마지막으로 조작한 때.
 ALTER TABLE public.game_rooms ADD COLUMN IF NOT EXISTS guided_lesson boolean NOT NULL DEFAULT false;
 ALTER TABLE public.game_rooms ADD COLUMN IF NOT EXISTS last_used_at timestamptz;
 -- 최대 점수까지만 넣은 제출에는 학생이 보낸 원래 점수를 적어 둔다(다시 보낸 것을 알아보게).
 ALTER TABLE physical_internal.score_actions ADD COLUMN IF NOT EXISTS asked_amount integer;
 -- 학생·전광판이 마지막으로 들어와 있던 때. 만료된 참여 기록을 지운 뒤에도 남는다(누구인지는 적지 않는다).
 ALTER TABLE physical_internal.room_retention ADD COLUMN IF NOT EXISTS last_seen_at timestamptz;
 ALTER TABLE physical_internal.maintenance_runs ADD COLUMN IF NOT EXISTS closed_rooms integer NOT NULL DEFAULT 0;
 ALTER TABLE physical_internal.maintenance_runs ADD COLUMN IF NOT EXISTS failed_rooms integer NOT NULL DEFAULT 0;
EXCEPTION WHEN lock_not_available THEN
 RAISE EXCEPTION '멈췄어요. 서버는 하나도 바뀌지 않았어요. 지금 수업방을 쓰는 사람이 있는 것 같아요. 수업이 없는 시간에 다시 실행해 주세요.';
END $columns$;

-- 한 학생이 점수를 얼마나 자주 보냈는지 세는 칸(방마다 학생 한 줄, 횟수와 합계만).
CREATE TABLE IF NOT EXISTS physical_internal.classroom_score_pace (
 room_id uuid NOT NULL REFERENCES public.game_rooms(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 minute_at timestamptz NOT NULL, minute_count integer NOT NULL,
 span_at timestamptz NOT NULL, span_points bigint NOT NULL,
 PRIMARY KEY(room_id,user_id)
);
CREATE INDEX IF NOT EXISTS classroom_score_pace_user_idx ON physical_internal.classroom_score_pace(user_id);
ALTER TABLE physical_internal.classroom_score_pace ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON physical_internal.classroom_score_pace FROM PUBLIC,anon,authenticated;

-- 이미 있는 안내형 방: setup_minutes는 안내형 방을 만들 때만 적힌다(예전 방식의 방에는 비어 있다).
UPDATE public.game_rooms SET guided_lesson=true WHERE setup_minutes IS NOT NULL AND NOT guided_lesson;
-- 일시정지한 방은 언제 마지막으로 썼는지 기록이 없다. 지금부터 하루를 더 기다린다.
UPDATE public.game_rooms SET last_used_at=now() WHERE last_used_at IS NULL AND started_at IS NULL AND status NOT IN ('waiting','finished');

-- 2) 안내형 수업방 만들기: 만들 때 표시를 남긴다.
CREATE OR REPLACE FUNCTION physical_internal.secure_create_guided_classroom(
  room_name text, game_type text, group_count integer, lesson_minutes integer, target_percent integer
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $body$
DECLARE
  template_uuid uuid;
  created jsonb;
  updated public.game_rooms%ROWTYPE;
BEGIN
  IF NOT physical_internal.is_classroom_teacher() THEN
    RAISE EXCEPTION 'Teacher authorization required' USING ERRCODE = '42501';
  END IF;
  IF room_name IS NULL OR pg_catalog.char_length(pg_catalog.btrim(room_name)) NOT BETWEEN 1 AND 80
     OR game_type IS NULL OR game_type !~ '^[a-z0-9_-]{1,80}$'
     OR group_count IS NULL OR group_count NOT BETWEEN 1 AND 8
     OR lesson_minutes IS NULL OR lesson_minutes NOT BETWEEN 5 AND 90
     OR target_percent IS NULL OR target_percent NOT IN (50,75,100) THEN
    RAISE EXCEPTION 'Invalid guided classroom settings' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.mission_templates (name, teacher_id, buttons)
  VALUES (
    pg_catalog.btrim(room_name), auth.uid(),
    pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object(
      'id', pg_catalog.gen_random_uuid()::text,
      'title', pg_catalog.btrim(room_name) || ' 활동 완료',
      'desc', '게임을 끝내면 선생님에게 확인 요청이 자동으로 전달돼요.',
      'amount', 10, 'cooldown', 0, 'iconName', 'Flag',
      'color', 'text-cyan-600', 'bg', 'bg-cyan-50',
      'requires_approval', true, 'gameType', game_type
    ))
  ) RETURNING id INTO template_uuid;

  created := physical_internal.create_secure_classroom(
    room_name, template_uuid,
    ARRAY(SELECT n::text || '모둠' FROM pg_catalog.generate_series(1, group_count) AS n)
  );
  UPDATE public.game_rooms
     SET global_time_modifier = lesson_minutes * 60 - 300,
         setup_minutes = lesson_minutes,
         goal_percent = target_percent,
         guided_lesson = true
   WHERE id = (created ->> 'id')::uuid
   RETURNING * INTO updated;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Guided classroom setup was not saved';
  END IF;
  RETURN pg_catalog.to_jsonb(updated);
END;
$body$;

-- 3) 예전 점수 아이템: 안내형 수업방의 학생에게는 닫는다. 예전 방식의 방은 그대로다.
CREATE OR REPLACE FUNCTION physical_internal.classroom_effect(room_uuid uuid, effect text, target_uuid uuid DEFAULT NULL, player_role text DEFAULT 'novice')
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE own_group public.room_groups%ROWTYPE; target public.room_groups%ROWTYPE; room public.game_rooms%ROWTYPE; price integer;
BEGIN
 IF auth.uid() IS NULL OR NOT physical_internal.member_classroom(room_uuid) THEN RAISE EXCEPTION 'Classroom membership required' USING ERRCODE='42501'; END IF;
 SELECT r.* INTO room FROM public.game_rooms r WHERE r.id=room_uuid FOR UPDATE;
 -- 폭탄 넘기기와 좀비 놀이는 선생님이 그 놀이를 켠 동안에만 되므로(아래에서 확인한다) 막지 않는다.
 IF room.guided_lesson AND effect NOT IN ('bomb_pass','infect') THEN RAISE EXCEPTION '이 수업방에서는 점수 아이템을 쓰지 않아요.' USING ERRCODE='42501',HINT='guided_room'; END IF;
 IF room.status NOT IN ('playing','boss_raid','time_attack','defense','zombie','mafia','tsunami') THEN RAISE EXCEPTION 'Classroom not playing' USING ERRCODE='22023'; END IF;
 SELECT g.* INTO own_group FROM public.room_groups g JOIN physical_internal.classroom_members m ON m.group_id=g.id WHERE m.user_id=auth.uid() AND m.room_id=room_uuid FOR UPDATE OF g;
 IF target_uuid IS NOT NULL THEN SELECT * INTO target FROM public.room_groups WHERE id=target_uuid AND room_id=room_uuid AND id<>own_group.id FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Invalid classroom target' USING ERRCODE='42501'; END IF; END IF;
 IF effect='bomb_pass' THEN
  IF target.id IS NULL OR (room.active_minigame->>'type') IS DISTINCT FROM 'bomb' OR (room.active_minigame->>'holderId') IS DISTINCT FROM own_group.id::text THEN RETURN false; END IF;
  UPDATE public.game_rooms SET active_minigame=jsonb_set(active_minigame,'{holderId}',to_jsonb(target.id::text)) WHERE id=room_uuid; RETURN true;
 ELSIF effect='infect' THEN
  IF target.id IS NULL OR room.status<>'zombie' OR NOT coalesce(own_group.badges,'[]'::jsonb)?'zombie' OR coalesce(target.badges,'[]'::jsonb)?'zombie' THEN RETURN false; END IF;
  UPDATE public.room_groups SET badges=coalesce(badges,'[]'::jsonb)||'["zombie"]'::jsonb,score=score-300 WHERE id=target.id;
  UPDATE public.room_groups SET score=score+500 WHERE id=own_group.id; RETURN true;
 END IF;
 price:=CASE effect WHEN 'donate' THEN 100 WHEN 'steal' THEN 150 WHEN 'time' THEN 200 WHEN 'blind' THEN 200 ELSE NULL END;
 IF price IS NULL THEN RAISE EXCEPTION 'Unknown effect' USING ERRCODE='22023'; END IF;
 IF room.flash_sale THEN price:=price/2; END IF;
 IF effect='steal' AND player_role='thief' THEN price:=price/2; END IF;
 IF own_group.score<price THEN RETURN false; END IF;
 IF effect IN ('donate','steal','blind') AND target.id IS NULL THEN RETURN false; END IF;
 UPDATE public.room_groups SET score=score-price,updated_at=now() WHERE id=own_group.id;
 IF effect='time' THEN UPDATE public.game_rooms SET global_time_modifier=global_time_modifier+30 WHERE id=room_uuid;
 ELSIF effect='donate' THEN UPDATE public.room_groups SET score=score+CASE WHEN player_role='priest' THEN 400 ELSE 200 END WHERE id=target.id;
 ELSIF effect='steal' THEN UPDATE public.room_groups SET score=score-100 WHERE id=target.id; UPDATE public.room_groups SET score=score+100 WHERE id=own_group.id;
 ELSIF effect='blind' THEN UPDATE public.room_groups SET is_blinded_until=now()+interval '15 seconds' WHERE id=target.id;
 END IF;
 RETURN true;
END; $$;

CREATE OR REPLACE FUNCTION physical_internal.secure_attack_group(attacker_id uuid, target_id uuid, cost integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $secure$
DECLARE attacker public.room_groups%ROWTYPE; target public.room_groups%ROWTYPE; price integer;
BEGIN
  IF auth.uid() IS NULL OR NOT (physical_internal.can_write_group(attacker_id)) THEN RAISE EXCEPTION 'Classroom access denied' USING ERRCODE='42501'; END IF;
  IF EXISTS(SELECT 1 FROM public.room_groups g JOIN public.game_rooms r ON r.id=g.room_id WHERE g.id=attacker_id AND r.guided_lesson AND NOT physical_internal.owns_classroom(r.id)) THEN
    RAISE EXCEPTION '이 수업방에서는 점수 아이템을 쓰지 않아요.' USING ERRCODE='42501',HINT='guided_room';
  END IF;
  IF attacker_id IS NULL OR target_id IS NULL OR attacker_id=target_id OR cost IS NULL OR cost NOT IN (150,300) THEN
    RAISE EXCEPTION 'Invalid attack target or price' USING ERRCODE='22023';
  END IF;
  -- Always lock in UUID order, including reciprocal attacks, to avoid deadlocks.
  PERFORM 1 FROM public.room_groups WHERE id IN (attacker_id,target_id) ORDER BY id FOR UPDATE;
  SELECT * INTO attacker FROM public.room_groups WHERE id=attacker_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Attacker no longer exists' USING ERRCODE='23503'; END IF;
  SELECT * INTO target FROM public.room_groups WHERE id=target_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Target no longer exists' USING ERRCODE='23503'; END IF;
  IF attacker.room_id IS DISTINCT FROM target.room_id THEN
    RAISE EXCEPTION 'Target belongs to a different classroom' USING ERRCODE='22023';
  END IF;
  SELECT CASE WHEN coalesce(flash_sale,false) THEN 150 ELSE 300 END INTO price
    FROM public.game_rooms WHERE id=attacker.room_id;
  IF cost IS DISTINCT FROM price THEN RAISE EXCEPTION 'Attack price changed; refresh the classroom' USING ERRCODE='22023'; END IF;
  IF target.is_hacked THEN RAISE EXCEPTION 'Target is already hacked' USING ERRCODE='22023'; END IF;
  IF attacker.score < price THEN RAISE EXCEPTION 'Not enough score to attack' USING ERRCODE='22023'; END IF;
  UPDATE public.room_groups SET score=score-price,updated_at=now() WHERE id=attacker_id;
  UPDATE public.room_groups SET is_hacked=true,updated_at=now() WHERE id=target_id;
END;
$secure$;

CREATE OR REPLACE FUNCTION physical_internal.secure_purchase_classroom_buff(row_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $secure$
DECLARE
  selected_group public.room_groups%ROWTYPE;
  price integer;
BEGIN
  IF auth.uid() IS NULL OR NOT (physical_internal.can_write_group(row_id)) THEN RAISE EXCEPTION 'Classroom access denied' USING ERRCODE='42501'; END IF;
  IF EXISTS(SELECT 1 FROM public.room_groups g JOIN public.game_rooms r ON r.id=g.room_id WHERE g.id=row_id AND r.guided_lesson AND NOT physical_internal.owns_classroom(r.id)) THEN
    RAISE EXCEPTION '이 수업방에서는 점수 아이템을 쓰지 않아요.' USING ERRCODE='42501',HINT='guided_room';
  END IF;
  SELECT * INTO selected_group FROM public.room_groups WHERE id = row_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Group no longer exists' USING ERRCODE = '23503'; END IF;
  IF selected_group.item_buff_until > now() THEN RETURN false; END IF;
  SELECT CASE WHEN coalesce(flash_sale, false) THEN 100 ELSE 200 END INTO price FROM public.game_rooms WHERE id = selected_group.room_id;
  IF selected_group.score < price THEN RETURN false; END IF;
  PERFORM public.increment_score(row_id::uuid, -price);
  UPDATE public.room_groups SET item_buff_until = now() + interval '1 minute', updated_at = now() WHERE id = row_id;
  RETURN true;
END;
$secure$;

-- 4) 점수: 안내형 수업방의 학생 점수는 submit_classroom_score로만 들어온다.
CREATE OR REPLACE FUNCTION physical_internal.secure_increment_classroom_score(row_id uuid, amount integer, requested_action text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE room_uuid uuid;
BEGIN
 SELECT room_id INTO room_uuid FROM public.room_groups WHERE id=row_id;
 IF EXISTS(SELECT 1 FROM public.game_rooms WHERE id=room_uuid AND (score_review_enabled OR guided_lesson)) AND NOT physical_internal.owns_classroom(room_uuid) THEN
  RAISE EXCEPTION 'Teacher review required' USING ERRCODE='42501';
 END IF;
 RETURN physical_internal.trusted_increment_classroom_score(row_id,amount,requested_action);
END; $$;

CREATE OR REPLACE FUNCTION physical_internal.submit_classroom_score(row_id uuid, amount integer, action_id text, activity_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE room public.game_rooms%ROWTYPE; previous physical_internal.student_score_requests%ROWTYPE; request_uuid uuid;
 done physical_internal.score_actions%ROWTYPE; pace physical_internal.classroom_score_pace%ROWTYPE; granted integer; moment timestamptz:=clock_timestamp();
BEGIN
 SELECT r.* INTO room FROM public.game_rooms r JOIN public.room_groups g ON g.room_id=r.id WHERE g.id=row_id FOR UPDATE OF r;
 IF NOT FOUND OR NOT physical_internal.can_write_group(row_id) OR room.status IN ('finished','waiting','paused','locked') THEN RAISE EXCEPTION 'Classroom access denied' USING ERRCODE='42501'; END IF;
 IF action_id IS NULL OR length(action_id) NOT BETWEEN 1 AND 128 THEN RAISE EXCEPTION 'Invalid action' USING ERRCODE='22023'; END IF;
 IF physical_internal.owns_classroom(room.id) THEN
  PERFORM physical_internal.trusted_increment_classroom_score(row_id,amount,action_id);
  RETURN jsonb_build_object('state','saved');
 END IF;
 -- 다시 보낸 제출은 그사이 최대 점수나 확인 방식이 바뀌었어도 처음 결과를 그대로 답한다(두 번 더하지 않는다).
 SELECT * INTO done FROM physical_internal.score_actions s WHERE s.action_id=submit_classroom_score.action_id;
 IF FOUND THEN
  IF done.group_id IS DISTINCT FROM row_id OR coalesce(done.asked_amount,done.amount) IS DISTINCT FROM amount THEN RAISE EXCEPTION 'Score action conflict' USING ERRCODE='22023'; END IF;
  RETURN jsonb_build_object('state','saved','points',done.amount,'capped',done.asked_amount IS NOT NULL);
 END IF;
 SELECT * INTO previous FROM physical_internal.student_score_requests s WHERE s.action_id=submit_classroom_score.action_id;
 IF FOUND THEN
  IF previous.user_id<>auth.uid() OR previous.group_id<>row_id OR previous.amount<>amount OR previous.activity_id<>submit_classroom_score.activity_id THEN RAISE EXCEPTION 'Score action conflict' USING ERRCODE='22023'; END IF;
  RETURN jsonb_build_object('state',previous.state,'id',previous.id);
 END IF;
 IF NOT room.score_review_enabled THEN
  -- 예전 방식의 방은 아이템 값(빼는 점수)도 이 길로 오므로 전과 똑같이 둔다.
  IF NOT room.guided_lesson THEN
   PERFORM physical_internal.trusted_increment_classroom_score(row_id,amount,action_id);
   RETURN jsonb_build_object('state','saved');
  END IF;
  IF amount IS NULL OR amount<0 THEN RAISE EXCEPTION 'Score outside teacher limit' USING ERRCODE='22023'; END IF;
  -- 최대 점수를 넘으면 버리지 않고 최대 점수까지만 넣는다.
  granted:=LEAST(amount,room.score_limit);
  -- 한 학생이 1분에 20번, 10분에 10,000점(최대 점수가 더 크면 그 점수)까지. 넘으면 버리지 않고 잠시 뒤 다시 받는다.
  -- 방 줄을 잠근 채 세므로 여러 폰이 함께 보내도 섞이지 않고, 거절되면 센 것도 되돌아간다.
  INSERT INTO physical_internal.classroom_score_pace AS p(room_id,user_id,minute_at,minute_count,span_at,span_points)
   VALUES(room.id,auth.uid(),moment,1,moment,granted)
   ON CONFLICT(room_id,user_id) DO UPDATE SET
    minute_at=CASE WHEN p.minute_at<=moment-interval '1 minute' THEN moment ELSE p.minute_at END,
    minute_count=CASE WHEN p.minute_at<=moment-interval '1 minute' THEN 1 ELSE p.minute_count+1 END,
    span_at=CASE WHEN p.span_at<=moment-interval '10 minutes' THEN moment ELSE p.span_at END,
    span_points=CASE WHEN p.span_at<=moment-interval '10 minutes' THEN granted ELSE p.span_points+granted END
   RETURNING * INTO pace;
  IF pace.minute_count>20 OR pace.span_points>GREATEST(room.score_limit,10000) THEN
   RAISE EXCEPTION '점수를 너무 자주 보냈어요. 잠시 뒤에 저절로 다시 보내요.' USING ERRCODE='PT429',HINT='score_pace';
  END IF;
  PERFORM physical_internal.trusted_increment_classroom_score(row_id,granted,action_id);
  IF granted<amount THEN UPDATE physical_internal.score_actions s SET asked_amount=submit_classroom_score.amount WHERE s.action_id=submit_classroom_score.action_id; END IF;
  RETURN jsonb_build_object('state','saved','points',granted,'capped',granted<amount);
 END IF;
 IF amount IS NULL OR amount NOT BETWEEN 0 AND room.score_limit OR activity_id IS NULL OR activity_id !~ '^[a-zA-Z0-9_-]{1,80}$' THEN RAISE EXCEPTION 'Score outside teacher limit' USING ERRCODE='22023'; END IF;
 SELECT * INTO previous FROM physical_internal.student_score_requests s WHERE s.user_id=auth.uid() AND s.group_id=row_id AND s.activity_id=submit_classroom_score.activity_id AND s.state='pending';
 IF FOUND THEN RETURN jsonb_build_object('state','pending','id',previous.id); END IF;
 IF (SELECT count(*) FROM physical_internal.student_score_requests s WHERE s.user_id=auth.uid() AND s.created_at>clock_timestamp()-interval '1 minute')>=3 THEN RAISE EXCEPTION 'Submission limit' USING ERRCODE='22023'; END IF;
 IF (SELECT count(*) FROM physical_internal.student_score_requests s WHERE s.group_id=row_id AND s.state='pending')>=30 THEN RAISE EXCEPTION 'Pending submissions full' USING ERRCODE='22023'; END IF;
 INSERT INTO physical_internal.student_score_requests(room_id,group_id,user_id,action_id,activity_id,amount) VALUES(room.id,row_id,auth.uid(),action_id,activity_id,amount) RETURNING id INTO request_uuid;
 RETURN jsonb_build_object('state','pending','id',request_uuid);
END; $$;

-- 5) 종료를 잊은 방 닫기.
-- 방을 조작할 때마다 마지막으로 쓴 때를 적는다. 종료했다가 다시 연 방을 또 종료하면 보관 7일도 그때부터 다시 센다.
CREATE OR REPLACE FUNCTION physical_internal.stamp_classroom_finished() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 NEW.last_used_at:=clock_timestamp();
 IF NEW.status='finished' AND OLD.status IS DISTINCT FROM 'finished' THEN NEW.finished_at:=clock_timestamp(); NEW.retention_started_at:=NEW.finished_at; RETURN NEW; END IF;
 IF OLD.finished_at IS NOT NULL THEN NEW.finished_at:=OLD.finished_at; END IF;
 IF OLD.retention_started_at IS NOT NULL THEN NEW.retention_started_at:=OLD.retention_started_at; END IF;
 RETURN NEW;
END; $$;

-- 열려 있는 방이 언제부터 조용한지. 시작한 방은 24시간, 준비만 한 방은 14일이 지나면 닫을 때가 된다.
-- 소유자 없는 이전 방은 아예 넣지 않는다. 앞날로 잘못 적힌 시각(기기 시계 오류)은 세지 않는다.
CREATE OR REPLACE FUNCTION physical_internal.classroom_idle(only_room uuid DEFAULT NULL)
RETURNS TABLE(room_id uuid, last_active timestamptz, close_after timestamptz, in_use boolean)
LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 SELECT r.id,seen.at,seen.at+CASE WHEN r.status='waiting' THEN interval '14 days' ELSE interval '24 hours' END,
  EXISTS(SELECT 1 FROM physical_internal.classroom_members m WHERE m.room_id=r.id AND m.expires_at>now())
  OR EXISTS(SELECT 1 FROM physical_internal.classroom_viewers v WHERE v.room_id=r.id AND v.expires_at>now())
  -- 선생님이 지금 앱을 쓰는 중이면(로그인 허가 2시간) 다음 정리 때로 미룬다.
  OR EXISTS(SELECT 1 FROM physical_internal.teacher_access t WHERE t.user_id=r.teacher_id AND t.expires_at>now())
 FROM public.game_rooms r CROSS JOIN LATERAL (
  SELECT max(moment.at) AS at FROM (
   SELECT r.created_at AS at UNION ALL SELECT r.started_at UNION ALL SELECT r.last_used_at
   UNION ALL SELECT k.last_seen_at FROM physical_internal.room_retention k WHERE k.room_id=r.id
   UNION ALL SELECT LEAST(m.expires_at,now()) FROM physical_internal.classroom_members m WHERE m.room_id=r.id
   UNION ALL SELECT LEAST(v.expires_at,now()) FROM physical_internal.classroom_viewers v WHERE v.room_id=r.id
   UNION ALL SELECT g.updated_at FROM public.room_groups g WHERE g.room_id=r.id
   UNION ALL SELECT s.created_at FROM physical_internal.score_actions s JOIN public.room_groups g ON g.id=s.group_id WHERE g.room_id=r.id
   UNION ALL SELECT q.created_at FROM physical_internal.student_score_requests q WHERE q.room_id=r.id
   UNION ALL SELECT b.created_at FROM physical_internal.boss_damage_actions b WHERE b.room_id=r.id
  ) moment WHERE moment.at<=clock_timestamp()
 ) seen
 WHERE r.teacher_id IS NOT NULL AND r.status<>'finished' AND (only_room IS NULL OR r.id=only_room);
$$;
REVOKE ALL ON FUNCTION physical_internal.classroom_idle(uuid) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION physical_internal.cleanup_classrooms(dry_run boolean DEFAULT true) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE rooms integer:=0; members integer; closing integer:=0; failed integer:=0; item record;
BEGIN
 PERFORM pg_advisory_xact_lock(110902,1);
 SELECT count(*) INTO members FROM physical_internal.classroom_members WHERE expires_at<=now();
 IF dry_run IS DISTINCT FROM false THEN
  SELECT count(*) INTO rooms FROM public.game_rooms r WHERE r.teacher_id IS NOT NULL AND r.status='finished'
   AND coalesce(r.retention_started_at,r.finished_at)<clock_timestamp()-interval '7 days'
   AND NOT EXISTS(SELECT 1 FROM physical_internal.classroom_members m WHERE m.room_id=r.id AND m.expires_at>now())
   AND NOT EXISTS(SELECT 1 FROM physical_internal.classroom_viewers v WHERE v.room_id=r.id AND v.expires_at>now());
  SELECT count(*) INTO closing FROM physical_internal.classroom_idle() i WHERE NOT i.in_use AND i.close_after<now();
  RETURN jsonb_build_object('dryRun',dry_run,'rooms',rooms,'expiredMembers',members,'closingRooms',closing);
 END IF;
 -- 방마다 따로 처리한다. 한 방에서 문제가 나도 나머지 방의 정리는 이어 간다.
 FOR item IN SELECT r.id FROM public.game_rooms r WHERE r.teacher_id IS NOT NULL AND r.status='finished'
   AND coalesce(r.retention_started_at,r.finished_at)<clock_timestamp()-interval '7 days'
   AND NOT EXISTS(SELECT 1 FROM physical_internal.classroom_members m WHERE m.room_id=r.id AND m.expires_at>now())
   AND NOT EXISTS(SELECT 1 FROM physical_internal.classroom_viewers v WHERE v.room_id=r.id AND v.expires_at>now())
 LOOP
  BEGIN
   DELETE FROM public.game_rooms r WHERE r.id=item.id AND r.status='finished'
    AND NOT EXISTS(SELECT 1 FROM physical_internal.classroom_members m WHERE m.room_id=r.id AND m.expires_at>now())
    AND NOT EXISTS(SELECT 1 FROM physical_internal.classroom_viewers v WHERE v.room_id=r.id AND v.expires_at>now());
   IF FOUND THEN rooms:=rooms+1; END IF;
  EXCEPTION WHEN OTHERS THEN failed:=failed+1; RAISE WARNING 'classroom cleanup could not delete room %: %',item.id,SQLERRM;
  END;
 END LOOP;
 -- 잊은 방은 '수업 종료'와 같은 길로 닫는다. 종료 시각이 적히고 결과는 그때부터 7일 더 남는다.
 FOR item IN SELECT i.room_id AS id FROM physical_internal.classroom_idle() i WHERE NOT i.in_use AND i.close_after<now() ORDER BY i.close_after LIMIT 1000 LOOP
  BEGIN
   -- 누가 막 들어오거나 조작하는 중이면(줄이 잠겨 있으면) 건너뛰고, 잠근 뒤에 한 번 더 확인한다.
   PERFORM 1 FROM public.game_rooms r WHERE r.id=item.id FOR UPDATE SKIP LOCKED;
   IF FOUND AND EXISTS(SELECT 1 FROM physical_internal.classroom_idle(item.id) i WHERE NOT i.in_use AND i.close_after<now()) THEN
    UPDATE public.game_rooms r SET status='finished' WHERE r.id=item.id;
    closing:=closing+1;
   END IF;
  EXCEPTION WHEN OTHERS THEN failed:=failed+1; RAISE WARNING 'classroom cleanup could not close room %: %',item.id,SQLERRM;
  END;
 END LOOP;
 -- 만료된 참여 기록을 지우기 전에, 마지막으로 사람이 있던 때만 방에 남긴다.
 UPDATE physical_internal.room_retention k SET last_seen_at=seen.at FROM (
   SELECT e.room_id,max(LEAST(e.expires_at,now())) AS at FROM (
     SELECT m.room_id,m.expires_at FROM physical_internal.classroom_members m UNION ALL SELECT v.room_id,v.expires_at FROM physical_internal.classroom_viewers v) e GROUP BY e.room_id) seen
  WHERE k.room_id=seen.room_id AND (k.last_seen_at IS NULL OR k.last_seen_at<seen.at);
 DELETE FROM physical_internal.classroom_members WHERE expires_at<=now();
 DELETE FROM physical_internal.classroom_viewers WHERE expires_at<=now();
 DELETE FROM physical_internal.teacher_access WHERE expires_at<=now();
 DELETE FROM physical_internal.classroom_join_attempts WHERE until_at<=now();
 DELETE FROM physical_internal.teacher_leases WHERE until_at<=now();
 DELETE FROM physical_internal.classroom_score_pace WHERE span_at<now()-interval '1 day';
 INSERT INTO physical_internal.maintenance_runs(deleted_rooms,expired_members,closed_rooms,failed_rooms,outcome) VALUES(rooms,members,closing,failed,CASE WHEN failed>0 THEN 'partial' ELSE 'ok' END);
 DELETE FROM physical_internal.maintenance_runs WHERE ran_at<now()-interval '30 days';
 RETURN jsonb_build_object('dryRun',dry_run,'rooms',rooms,'expiredMembers',members,'closingRooms',closing,'failedRooms',failed);
END; $$;

CREATE OR REPLACE FUNCTION physical_internal.classroom_maintenance_status() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT physical_internal.is_teacher_admin() THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object('preview',physical_internal.cleanup_classrooms(true),'recentRuns',coalesce((SELECT jsonb_agg(t) FROM (SELECT ran_at,deleted_rooms,expired_members,outcome,closed_rooms,failed_rooms FROM physical_internal.maintenance_runs ORDER BY ran_at DESC LIMIT 10)t),'[]'::jsonb));
END; $$;

-- 목록에 저절로 종료될 때(autoCloseAt)를 더한다. 이 값이 없는 서버에서는 화면이 예전 글을 보여 준다.
CREATE OR REPLACE FUNCTION physical_internal.managed_classrooms() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT physical_internal.is_classroom_teacher() THEN RAISE EXCEPTION 'Teacher required' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',r.id,'name',r.name,'status',r.status,'createdAt',r.created_at,'finishedAt',r.finished_at,'retentionStartedAt',r.retention_started_at,'deleteAfter',coalesce(r.retention_started_at,r.finished_at)+interval '7 days','owned',r.teacher_id=auth.uid(),'legacy',r.teacher_id IS NULL,
   'autoCloseAt',(SELECT i.close_after FROM physical_internal.classroom_idle(r.id) i)) ORDER BY r.created_at DESC)
  FROM public.game_rooms r WHERE r.teacher_id=auth.uid() OR physical_internal.is_teacher_admin()),'[]'::jsonb);
END; $$;

-- 6) 마지막 확인: 함수의 주인과 실행 권한이 처음과 같은지 본다. 다르면 전부 되돌린다.
DO $finish$
DECLARE entry jsonb; jobs integer:=0;
BEGIN
 FOR entry IN SELECT value FROM jsonb_array_elements(coalesce(nullif(current_setting('physical.room_guard_acl',true),''),'[]')::jsonb) LOOP
  IF NOT EXISTS(SELECT 1 FROM pg_proc p WHERE p.oid=to_regprocedure(entry->>0) AND jsonb_build_array(p.oid::regprocedure::text,p.proowner,p.proacl::text,p.prosecdef,p.proconfig)=entry)
  THEN RAISE EXCEPTION '멈췄어요. 서버는 하나도 바뀌지 않았어요. 실행 권한이 달라졌어요: %',entry->>0; END IF;
 END LOOP;
 IF coalesce(current_setting('physical.room_guard_acl',true),'')='' OR has_table_privilege('authenticated','physical_internal.classroom_score_pace','SELECT') OR has_function_privilege('authenticated','physical_internal.classroom_idle(uuid)','EXECUTE')
 THEN RAISE EXCEPTION '멈췄어요. 서버는 하나도 바뀌지 않았어요. 파일 내용을 처음부터 끝까지 모두 붙여넣고 한 번에 실행해 주세요.'; END IF;
 -- 매시간 정리 예약은 바꾸지 않고 있는지만 본다.
 IF to_regclass('cron.job') IS NOT NULL THEN EXECUTE 'SELECT count(*) FROM cron.job WHERE jobname=''physical-classroom-retention''' INTO jobs; END IF;
 PERFORM set_config('physical.room_guard_jobs',jobs::text,true);
END $finish$;
NOTIFY pgrst, 'reload schema';
SELECT '적용했어요' AS "결과",
 (SELECT count(*) FROM public.game_rooms WHERE guided_lesson) AS "안내형 수업방",
 physical_internal.cleanup_classrooms(true)->'closingRooms' AS "다음 정리 때 저절로 종료될 방",
 CASE WHEN current_setting('physical.room_guard_jobs')='1' THEN '있어요' ELSE '없어요. 개발 담당에게 알려 주세요.' END AS "매시간 정리 예약";
