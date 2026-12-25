-- 되돌리기: 20261225090000_guided_room_guard_and_auto_close.sql을 적용하기 전의 함수 열 개로 돌아간다.
-- 처음부터 끝까지 한 번에 실행한다. 더한 칸과 표시는 지우지 않는다(예전 함수는 쓰지 않으므로 해가 없다).
-- 이미 저절로 종료된 방은 다시 열리지 않는다. 다시 적용하고 싶으면 그 파일을 또 실행하면 된다.
SELECT set_config('lock_timeout','5s',true);
DO $guard$
DECLARE item record; found_hash text; changed text[]:='{}';
BEGIN
 IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='game_rooms' AND column_name='last_used_at') THEN
  RAISE EXCEPTION '되돌릴 것이 없어요. 새 규칙이 아직 들어가지 않았어요.';
 END IF;
 FOR item IN SELECT * FROM (VALUES
  ('physical_internal.secure_create_guided_classroom(text,text,integer,integer,integer)','17fc3ab5f1d7b57bfabd3908016d8df8','d396c2d0379fdbf0fc65b384f4359068'),
  ('physical_internal.classroom_effect(uuid,text,uuid,text)','b57eb1fd7ca11e61f71463a3b2ad2849','1f66c263c95da55664f1ce1e51eed3c0'),
  ('physical_internal.secure_attack_group(uuid,uuid,integer)','952f8a01f62e55c34cda0c64e02c9eda','a3705a4553c7dc188ca16a44dd3d274f'),
  ('physical_internal.secure_purchase_classroom_buff(uuid)','f57dc8957b1eb3f30b79fca3dd2a4d58','ff99944b6b4a6d3828d0a9addc49b6b1'),
  ('physical_internal.secure_increment_classroom_score(uuid,integer,text)','c833534a425a01b8b934669dfa424dbd','7bba850adca7e4849798509509d21621'),
  ('physical_internal.submit_classroom_score(uuid,integer,text,text)','61a3876dc6b91e444ae80e5d9c109457','d4d4bf0e5e8ecde515d5e930d0ae75c0'),
  ('physical_internal.stamp_classroom_finished()','22a0c8d72b7946ef32c1f36192765bb7','2dbc87ea3efb0ea07a51705b352067f9'),
  ('physical_internal.cleanup_classrooms(boolean)','47ad488ebf96be2f087338f24815f026','7c2595441b3d33b993154581780d7e03'),
  ('physical_internal.classroom_maintenance_status()','ed1b82e25634af5f8cbfdb8ce5a2d23c','e6fd9835e5aa758467aaf8918bb5cc33'),
  ('physical_internal.managed_classrooms()','ab2311cad0690f78c019bb9194682310','2f93240d7611d900c6bae860645824d1')
 ) AS known(signature,before_hash,after_hash) LOOP
  SELECT md5(btrim(regexp_replace(p.prosrc,'[[:space:]]+',' ','g'))) INTO found_hash FROM pg_proc p WHERE p.oid=to_regprocedure(item.signature);
  IF found_hash IS NULL OR found_hash NOT IN (item.before_hash,item.after_hash) THEN changed:=changed||(item.signature||' 지금 '||coalesce(left(found_hash,8),'없음')); END IF;
 END LOOP;
 IF cardinality(changed)>0 THEN RAISE EXCEPTION '멈췄어요. 서버는 하나도 바뀌지 않았어요. 저장소의 기록과 내용이 달라요: %. 이 글을 그대로 복사해 개발 담당에게 보여 주세요.',array_to_string(changed,', '); END IF;
END $guard$;

CREATE OR REPLACE FUNCTION physical_internal.secure_create_guided_classroom(room_name text, game_type text, group_count integer, lesson_minutes integer, target_percent integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
         goal_percent = target_percent
   WHERE id = (created ->> 'id')::uuid
   RETURNING * INTO updated;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Guided classroom setup was not saved';
  END IF;
  RETURN pg_catalog.to_jsonb(updated);
END;
$function$;

CREATE OR REPLACE FUNCTION physical_internal.classroom_effect(room_uuid uuid, effect text, target_uuid uuid DEFAULT NULL::uuid, player_role text DEFAULT 'novice'::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE own_group public.room_groups%ROWTYPE; target public.room_groups%ROWTYPE; room public.game_rooms%ROWTYPE; price integer;
BEGIN
 IF auth.uid() IS NULL OR NOT physical_internal.member_classroom(room_uuid) THEN RAISE EXCEPTION 'Classroom membership required' USING ERRCODE='42501'; END IF;
 SELECT r.* INTO room FROM public.game_rooms r WHERE r.id=room_uuid FOR UPDATE;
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
END; $function$;

CREATE OR REPLACE FUNCTION physical_internal.secure_attack_group(attacker_id uuid, target_id uuid, cost integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE attacker public.room_groups%ROWTYPE; target public.room_groups%ROWTYPE; price integer;
BEGIN
  IF auth.uid() IS NULL OR NOT (physical_internal.can_write_group(attacker_id)) THEN RAISE EXCEPTION 'Classroom access denied' USING ERRCODE='42501'; END IF;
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
$function$;

CREATE OR REPLACE FUNCTION physical_internal.secure_purchase_classroom_buff(row_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  selected_group public.room_groups%ROWTYPE;
  price integer;
BEGIN
  IF auth.uid() IS NULL OR NOT (physical_internal.can_write_group(row_id)) THEN RAISE EXCEPTION 'Classroom access denied' USING ERRCODE='42501'; END IF;
  SELECT * INTO selected_group FROM public.room_groups WHERE id = row_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Group no longer exists' USING ERRCODE = '23503'; END IF;
  IF selected_group.item_buff_until > now() THEN RETURN false; END IF;
  SELECT CASE WHEN coalesce(flash_sale, false) THEN 100 ELSE 200 END INTO price FROM public.game_rooms WHERE id = selected_group.room_id;
  IF selected_group.score < price THEN RETURN false; END IF;
  PERFORM public.increment_score(row_id::uuid, -price);
  UPDATE public.room_groups SET item_buff_until = now() + interval '1 minute', updated_at = now() WHERE id = row_id;
  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION physical_internal.secure_increment_classroom_score(row_id uuid, amount integer, requested_action text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE room_uuid uuid;
BEGIN
 SELECT room_id INTO room_uuid FROM public.room_groups WHERE id=row_id;
 IF EXISTS(SELECT 1 FROM public.game_rooms WHERE id=room_uuid AND score_review_enabled) AND NOT physical_internal.owns_classroom(room_uuid) THEN
  RAISE EXCEPTION 'Teacher review required' USING ERRCODE='42501';
 END IF;
 RETURN physical_internal.trusted_increment_classroom_score(row_id,amount,requested_action);
END; $function$;

CREATE OR REPLACE FUNCTION physical_internal.submit_classroom_score(row_id uuid, amount integer, action_id text, activity_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE room public.game_rooms%ROWTYPE; previous physical_internal.student_score_requests%ROWTYPE; request_uuid uuid;
BEGIN
 SELECT r.* INTO room FROM public.game_rooms r JOIN public.room_groups g ON g.room_id=r.id WHERE g.id=row_id FOR UPDATE OF r;
 IF NOT FOUND OR NOT physical_internal.can_write_group(row_id) OR room.status IN ('finished','waiting','paused','locked') THEN RAISE EXCEPTION 'Classroom access denied' USING ERRCODE='42501'; END IF;
 IF action_id IS NULL OR length(action_id) NOT BETWEEN 1 AND 128 THEN RAISE EXCEPTION 'Invalid action' USING ERRCODE='22023'; END IF;
 IF NOT room.score_review_enabled OR physical_internal.owns_classroom(room.id) THEN
  PERFORM physical_internal.trusted_increment_classroom_score(row_id,amount,action_id);
  RETURN jsonb_build_object('state','saved');
 END IF;
 IF amount IS NULL OR amount NOT BETWEEN 0 AND room.score_limit OR activity_id IS NULL OR activity_id !~ '^[a-zA-Z0-9_-]{1,80}$' THEN RAISE EXCEPTION 'Score outside teacher limit' USING ERRCODE='22023'; END IF;
 SELECT * INTO previous FROM physical_internal.student_score_requests s WHERE s.action_id=submit_classroom_score.action_id;
 IF FOUND THEN
  IF previous.user_id<>auth.uid() OR previous.group_id<>row_id OR previous.amount<>amount OR previous.activity_id<>submit_classroom_score.activity_id THEN RAISE EXCEPTION 'Score action conflict' USING ERRCODE='22023'; END IF;
  RETURN jsonb_build_object('state',previous.state,'id',previous.id);
 END IF;
 SELECT * INTO previous FROM physical_internal.student_score_requests s WHERE s.user_id=auth.uid() AND s.group_id=row_id AND s.activity_id=submit_classroom_score.activity_id AND s.state='pending';
 IF FOUND THEN RETURN jsonb_build_object('state','pending','id',previous.id); END IF;
 IF (SELECT count(*) FROM physical_internal.student_score_requests s WHERE s.user_id=auth.uid() AND s.created_at>clock_timestamp()-interval '1 minute')>=3 THEN RAISE EXCEPTION 'Submission limit' USING ERRCODE='22023'; END IF;
 IF (SELECT count(*) FROM physical_internal.student_score_requests s WHERE s.group_id=row_id AND s.state='pending')>=30 THEN RAISE EXCEPTION 'Pending submissions full' USING ERRCODE='22023'; END IF;
 INSERT INTO physical_internal.student_score_requests(room_id,group_id,user_id,action_id,activity_id,amount) VALUES(room.id,row_id,auth.uid(),action_id,activity_id,amount) RETURNING id INTO request_uuid;
 RETURN jsonb_build_object('state','pending','id',request_uuid);
END; $function$;

CREATE OR REPLACE FUNCTION physical_internal.stamp_classroom_finished()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
 IF NEW.status='finished' AND OLD.status IS DISTINCT FROM 'finished' THEN NEW.finished_at:=clock_timestamp(); NEW.retention_started_at:=NEW.finished_at; END IF;
 IF OLD.finished_at IS NOT NULL THEN NEW.finished_at:=OLD.finished_at; END IF;
 IF OLD.retention_started_at IS NOT NULL THEN NEW.retention_started_at:=OLD.retention_started_at; END IF;
 RETURN NEW;
END; $function$;

CREATE OR REPLACE FUNCTION physical_internal.cleanup_classrooms(dry_run boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE rooms integer; members integer;
BEGIN
 PERFORM pg_advisory_xact_lock(110902,1);
 SELECT count(*) INTO rooms FROM public.game_rooms r WHERE r.teacher_id IS NOT NULL AND r.status='finished'
  AND coalesce(r.retention_started_at,r.finished_at)<clock_timestamp()-interval '7 days'
  AND NOT EXISTS(SELECT 1 FROM physical_internal.classroom_members m WHERE m.room_id=r.id AND m.expires_at>now())
  AND NOT EXISTS(SELECT 1 FROM physical_internal.classroom_viewers v WHERE v.room_id=r.id AND v.expires_at>now());
 SELECT count(*) INTO members FROM physical_internal.classroom_members WHERE expires_at<=now();
 IF NOT dry_run THEN
  DELETE FROM public.game_rooms r WHERE r.teacher_id IS NOT NULL AND r.status='finished'
   AND coalesce(r.retention_started_at,r.finished_at)<clock_timestamp()-interval '7 days'
   AND NOT EXISTS(SELECT 1 FROM physical_internal.classroom_members m WHERE m.room_id=r.id AND m.expires_at>now())
   AND NOT EXISTS(SELECT 1 FROM physical_internal.classroom_viewers v WHERE v.room_id=r.id AND v.expires_at>now());
  DELETE FROM physical_internal.classroom_members WHERE expires_at<=now();
  DELETE FROM physical_internal.classroom_viewers WHERE expires_at<=now();
  DELETE FROM physical_internal.teacher_access WHERE expires_at<=now();
  DELETE FROM physical_internal.classroom_join_attempts WHERE until_at<=now();
  DELETE FROM physical_internal.teacher_leases WHERE until_at<=now();
  INSERT INTO physical_internal.maintenance_runs(deleted_rooms,expired_members) VALUES(rooms,members);
  DELETE FROM physical_internal.maintenance_runs WHERE ran_at<now()-interval '30 days';
 END IF;
 RETURN jsonb_build_object('dryRun',dry_run,'rooms',rooms,'expiredMembers',members);
END; $function$;

CREATE OR REPLACE FUNCTION physical_internal.classroom_maintenance_status()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
 IF NOT physical_internal.is_teacher_admin() THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object('preview',physical_internal.cleanup_classrooms(true),'recentRuns',coalesce((SELECT jsonb_agg(t) FROM (SELECT ran_at,deleted_rooms,expired_members,outcome FROM physical_internal.maintenance_runs ORDER BY ran_at DESC LIMIT 10)t),'[]'::jsonb));
END; $function$;

CREATE OR REPLACE FUNCTION physical_internal.managed_classrooms()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
 IF NOT physical_internal.is_classroom_teacher() THEN RAISE EXCEPTION 'Teacher required' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',r.id,'name',r.name,'status',r.status,'createdAt',r.created_at,'finishedAt',r.finished_at,'retentionStartedAt',r.retention_started_at,'deleteAfter',coalesce(r.retention_started_at,r.finished_at)+interval '7 days','owned',r.teacher_id=auth.uid(),'legacy',r.teacher_id IS NULL) ORDER BY r.created_at DESC)
  FROM public.game_rooms r WHERE r.teacher_id=auth.uid() OR physical_internal.is_teacher_admin()),'[]'::jsonb);
END; $function$;

-- 새로 만든 도우미 함수만 없앤다. 예전 함수는 이것을 부르지 않는다.
DROP FUNCTION IF EXISTS physical_internal.classroom_idle(uuid);
-- 마지막으로 쓴 때는 이제 적히지 않는다. 옛 값이 남으면 다시 적용할 때 쓰는 방을 닫을 수 있어 비운다.
UPDATE public.game_rooms SET last_used_at=NULL WHERE last_used_at IS NOT NULL;
NOTIFY pgrst, 'reload schema';
SELECT '예전으로 돌아왔어요' AS "결과";
