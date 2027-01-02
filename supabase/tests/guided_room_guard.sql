\ir assert_isolated.sql
BEGIN;
CREATE FUNCTION pg_temp.check_it(value boolean,label text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN IF value IS DISTINCT FROM true THEN RAISE EXCEPTION 'ROOM GUARD FAILED: %',label; END IF; END $$;
-- 누구로 부를지 고르고, 안 돼야 하는 일이 정해진 번호로 거절되는지 본다.
CREATE FUNCTION pg_temp.act_as(label text) RETURNS void LANGUAGE sql AS $$ SELECT set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('rg.'||label),'role','authenticated')::text,true); $$;
CREATE FUNCTION pg_temp.refused(command text,expected text,label text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE code text; words text;
BEGIN
 BEGIN EXECUTE command; EXCEPTION WHEN OTHERS THEN GET STACKED DIAGNOSTICS code=RETURNED_SQLSTATE,words=MESSAGE_TEXT; END;
 IF code IS DISTINCT FROM expected THEN RAISE EXCEPTION 'ROOM GUARD FAILED: % (expected %, got % %)',label,expected,coalesce(code,'no error'),words; END IF;
 RETURN words;
END $$;
CREATE FUNCTION pg_temp.g(label text) RETURNS uuid LANGUAGE sql AS $$ SELECT current_setting('rg.'||label)::uuid $$;
CREATE FUNCTION pg_temp.score(label text) RETURNS integer LANGUAGE sql SECURITY DEFINER AS $$ SELECT score FROM public.room_groups WHERE id=current_setting('rg.'||label)::uuid $$;
CREATE FUNCTION pg_temp.make_group(room uuid,student text,which integer) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE gid uuid; BEGIN
 SELECT id INTO gid FROM public.room_groups WHERE room_id=room AND group_name=which||'모둠';
 INSERT INTO physical_internal.classroom_members(room_id,user_id,group_id,expires_at) VALUES(room,pg_temp.g(student),gid,now()+interval '4 hours');
 RETURN gid;
END $$;
-- 함수 기본 권한을 거둔 DB에서도 학생·선생님 역할로 부를 수 있게 적어 둔다.
GRANT EXECUTE ON FUNCTION pg_temp.check_it(boolean,text),pg_temp.act_as(text),pg_temp.refused(text,text,text),pg_temp.g(text),pg_temp.score(text) TO authenticated;
DO $$ DECLARE uid uuid; label text; BEGIN
 FOREACH label IN ARRAY ARRAY['owner','quiet','admin','s1','s2','s3','s4','s5','s6','o1','o2'] LOOP
  uid:=gen_random_uuid();
  INSERT INTO auth.users(id,aud,role,is_anonymous,email,email_confirmed_at) VALUES(uid,'authenticated','authenticated',label<>'admin',CASE WHEN label='admin' THEN uid||'@example.invalid' END,CASE WHEN label='admin' THEN now() END);
  PERFORM set_config('rg.'||label,uid::text,true);
 END LOOP;
 INSERT INTO auth.identities(provider_id,user_id,identity_data,provider) SELECT id::text,id,jsonb_build_object('sub',id::text,'email',email),'google' FROM auth.users WHERE id=pg_temp.g('admin');
 INSERT INTO physical_internal.teacher_access(user_id,expires_at) SELECT pg_temp.g(n),now()+interval '2 hours' FROM unnest(ARRAY['owner','quiet','admin']) n;
 INSERT INTO physical_internal.teacher_accounts(user_id,role,enabled) VALUES(pg_temp.g('admin'),'admin',true);
END $$;

-- 1. 새 방의 표시: 안내형 방만 켜진다.
SELECT pg_temp.act_as('owner');
SET LOCAL ROLE authenticated;
SELECT set_config('rg.guided',public.create_guided_classroom('이어달리기','relay',3,40,75)->>'id',true);
SELECT set_config('rg.old',public.create_secure_classroom('예전 방식 방',NULL,ARRAY['1모둠','2모둠'])->>'id',true);
SELECT pg_temp.check_it((SELECT guided_lesson FROM public.game_rooms WHERE id=pg_temp.g('guided')),'guided room is marked');
SELECT pg_temp.check_it((SELECT NOT guided_lesson FROM public.game_rooms WHERE id=pg_temp.g('old')),'old-style room is not marked');
SELECT public.classroom_operations(pg_temp.g(r),'score-policy',NULL,false,10000) FROM unnest(ARRAY['guided','old']) r;
UPDATE public.game_rooms SET status='playing',started_at=now() WHERE id IN (pg_temp.g('guided'),pg_temp.g('old'));
RESET ROLE;
SELECT set_config('rg.g1',pg_temp.make_group(pg_temp.g('guided'),'s1',1)::text,true),set_config('rg.g2',pg_temp.make_group(pg_temp.g('guided'),'s2',2)::text,true);
SELECT pg_temp.make_group(pg_temp.g('guided'),s,1) FROM unnest(ARRAY['s3','s4','s5','s6']) s;
SELECT set_config('rg.p1',pg_temp.make_group(pg_temp.g('old'),'o1',1)::text,true),set_config('rg.p2',pg_temp.make_group(pg_temp.g('old'),'o2',2)::text,true);

-- 2. 선생님은 전과 같이 점수를 고칠 수 있다(최대 점수보다 커도 된다).
SET LOCAL ROLE authenticated;
SELECT pg_temp.check_it(public.increment_classroom_score(pg_temp.g(k),5000,'teacher-'||k),'owner adds score') FROM unnest(ARRAY['g1','g2','p1','p2']) k;
SELECT pg_temp.check_it(public.submit_classroom_score(pg_temp.g('g2'),20000,'teacher-big','relay')->>'state'='saved','owner submits any amount');
SELECT public.increment_classroom_score(pg_temp.g('g2'),-20000,'teacher-minus');

-- 3. 안내형 방의 학생: 점수 아이템과 점수 바로 더하기가 모두 거절되고 점수가 그대로다.
SELECT pg_temp.act_as('s1');
SELECT pg_temp.refused(format('SELECT public.classroom_effect(%L,%L,%L,%L)',pg_temp.g('guided'),e,pg_temp.g('g2'),'thief'),'42501','guided effect '||e) FROM unnest(ARRAY['donate','steal','blind']) e;
SELECT pg_temp.check_it(pg_temp.refused(format('SELECT public.classroom_effect(%L,%L)',pg_temp.g('guided'),'time'),'42501','guided effect time')='이 수업방에서는 점수 아이템을 쓰지 않아요.','refusal is readable');
SELECT pg_temp.refused(format('SELECT public.attack_group(%L,%L,300)',pg_temp.g('g1'),pg_temp.g('g2')),'42501','guided attack');
SELECT pg_temp.refused(format('SELECT public.purchase_classroom_buff(%L)',pg_temp.g('g1')),'42501','guided buff');
SELECT pg_temp.refused(format('SELECT public.increment_classroom_score(%L,999999)',pg_temp.g('g1')),'42501','guided direct score');
SELECT pg_temp.refused(format('SELECT public.increment_classroom_score(%L,1,%L)',pg_temp.g('g1'),'direct-id'),'42501','guided direct score with id');
SELECT pg_temp.refused(format('SELECT physical_internal.trusted_increment_classroom_score(%L,1,%L)',pg_temp.g('g1'),'trusted'),'42501','ledger helper stays private');
SELECT pg_temp.check_it((SELECT count(*)=0 FROM public.game_rooms WHERE id=pg_temp.g('guided') AND guided_lesson IS NOT TRUE),'student sees the mark');
UPDATE public.game_rooms SET guided_lesson=false WHERE id=pg_temp.g('guided');
SELECT pg_temp.check_it((SELECT guided_lesson FROM public.game_rooms WHERE id=pg_temp.g('guided')),'student cannot remove the mark');
SELECT pg_temp.check_it(pg_temp.score('g1')=5000 AND pg_temp.score('g2')=5000,'guided scores untouched');
SELECT pg_temp.check_it((SELECT NOT is_hacked AND is_blinded_until IS NULL FROM public.room_groups WHERE id=pg_temp.g('g2')),'guided group not locked');
-- 선생님이 켠 폭탄 넘기기는 안내형 방에서도 된다.
SELECT pg_temp.check_it(NOT public.classroom_effect(pg_temp.g('guided'),'bomb_pass',pg_temp.g('g2')),'bomb pass needs the teacher game');
SELECT pg_temp.act_as('owner');
UPDATE public.game_rooms SET active_minigame=jsonb_build_object('type','bomb','holderId',pg_temp.g('g1')) WHERE id=pg_temp.g('guided');
SELECT pg_temp.act_as('s1');
SELECT pg_temp.check_it(public.classroom_effect(pg_temp.g('guided'),'bomb_pass',pg_temp.g('g2')),'bomb pass works in the teacher game');

-- 4. 예전 방식의 방은 그대로다.
SELECT pg_temp.act_as('o1');
SELECT pg_temp.check_it(public.classroom_effect(pg_temp.g('old'),'steal',pg_temp.g('p2')),'old steal');
SELECT pg_temp.check_it(public.classroom_effect(pg_temp.g('old'),'donate',pg_temp.g('p2')),'old donate');
SELECT pg_temp.check_it(public.classroom_effect(pg_temp.g('old'),'time'),'old time');
SELECT pg_temp.check_it(public.classroom_effect(pg_temp.g('old'),'blind',pg_temp.g('p2')),'old blind');
SELECT public.attack_group(pg_temp.g('p1'),pg_temp.g('p2'),300);
SELECT pg_temp.check_it(public.purchase_classroom_buff(pg_temp.g('p1')),'old buff');
SELECT pg_temp.check_it(public.increment_classroom_score(pg_temp.g('p1'),12000,'old-direct'),'old direct score');
SELECT pg_temp.check_it(public.submit_classroom_score(pg_temp.g('p1'),-150,'old-shop','relay')->>'state'='saved','old shop price through the outbox');
SELECT pg_temp.check_it(public.submit_classroom_score(pg_temp.g('p1'),12000,'old-large','relay')->>'state'='saved','old rooms keep their amounts');
SELECT pg_temp.check_it(pg_temp.score('p1')=5000-150+100-100-200-200-300-200+12000-150+12000,'old room arithmetic');

-- 5. 최대 점수: 넘으면 최대까지만, 다시 보내도 한 번만, 최대 점수를 바꾼 뒤 다시 보내도 처음 결과 그대로.
SELECT pg_temp.act_as('owner');
SELECT public.classroom_operations(pg_temp.g('guided'),'score-policy',NULL,false,500);
SELECT pg_temp.act_as('s1');
SELECT pg_temp.check_it(public.submit_classroom_score(pg_temp.g('g1'),500,'fit','relay')@>'{"state":"saved","points":500,"capped":false}','amount at the limit');
SELECT pg_temp.check_it(public.submit_classroom_score(pg_temp.g('g1'),999999,'big','relay')@>'{"state":"saved","points":500,"capped":true}','amount over the limit is capped');
SELECT pg_temp.check_it(public.submit_classroom_score(pg_temp.g('g1'),999999,'big','relay')@>'{"state":"saved","points":500,"capped":true}','retry of a capped score');
SELECT pg_temp.refused(format('SELECT public.submit_classroom_score(%L,500,%L,%L)',pg_temp.g('g1'),'big','relay'),'22023','same id with another amount');
SELECT pg_temp.refused(format('SELECT public.submit_classroom_score(%L,-1,%L,%L)',pg_temp.g('g1'),'minus','relay'),'22023','negative score');
SELECT pg_temp.refused(format('SELECT public.submit_classroom_score(%L,NULL,%L,%L)',pg_temp.g('g1'),'null','relay'),'22023','empty score');
SELECT pg_temp.act_as('owner');
SELECT public.classroom_operations(pg_temp.g('guided'),'score-policy',NULL,false,100);
SELECT pg_temp.act_as('s1');
SELECT pg_temp.check_it(public.submit_classroom_score(pg_temp.g('g1'),500,'fit','relay')@>'{"state":"saved","points":500}','retry after the limit went down');
SELECT pg_temp.act_as('owner');
SELECT public.classroom_operations(pg_temp.g('guided'),'score-policy',NULL,true,10000);
SELECT pg_temp.act_as('s1');
SELECT pg_temp.check_it(public.submit_classroom_score(pg_temp.g('g1'),999999,'big','relay')->>'state'='saved','retry after review was switched on');
SELECT pg_temp.check_it(public.submit_classroom_score(pg_temp.g('g1'),100,'asked','relay')->>'state'='pending','review room still waits for the teacher');
SELECT pg_temp.refused(format('SELECT public.submit_classroom_score(%L,10001,%L,%L)',pg_temp.g('g1'),'asked-2','relay-2'),'22023','review room refuses an amount over the limit');
SELECT pg_temp.check_it(pg_temp.score('g1')=6000,'score added once each');
SELECT pg_temp.act_as('owner');
SELECT public.classroom_operations(pg_temp.g('guided'),'score-policy',NULL,false,10000);

-- 6. 횟수: 한 모둠의 여섯 폰은 함께 통과하고, 한 폰의 21번째는 잠시 뒤로 미뤄진다(버리지 않는 번호 PT429).
DO $$ DECLARE s text; n integer; BEGIN
 FOR n IN 1..5 LOOP FOREACH s IN ARRAY ARRAY['s3','s4','s5','s6'] LOOP
  PERFORM pg_temp.act_as(s); PERFORM public.submit_classroom_score(pg_temp.g('g1'),300,'six-'||s||n,'relay');
 END LOOP; END LOOP;
 PERFORM pg_temp.act_as('s2');
 FOR n IN 1..20 LOOP PERFORM public.submit_classroom_score(pg_temp.g('g2'),100,'fast-'||n,'relay'); END LOOP;
END $$;
SELECT pg_temp.check_it(pg_temp.score('g1')=6000+20*300,'phones of one group finish together');
SELECT pg_temp.refused(format('SELECT public.submit_classroom_score(%L,100,%L,%L)',pg_temp.g('g2'),'fast-21','relay'),'PT429','twenty-first score in a minute waits');
SELECT pg_temp.check_it(public.submit_classroom_score(pg_temp.g('g2'),100,'fast-3','relay')->>'state'='saved','retry of a saved score is never held back');
RESET ROLE;
UPDATE physical_internal.classroom_score_pace SET minute_at=minute_at-interval '1 minute' WHERE user_id=pg_temp.g('s2');
SET LOCAL ROLE authenticated;
SELECT pg_temp.check_it(public.submit_classroom_score(pg_temp.g('g2'),100,'fast-21','relay')->>'state'='saved','held score goes in a minute later');
SELECT pg_temp.check_it(pg_temp.score('g2')=5000+2100,'no quick score was lost');
SELECT pg_temp.check_it(public.submit_classroom_score(pg_temp.g('g2'),7900,'sum','relay')->>'state'='saved','ten thousand points in ten minutes');
SELECT pg_temp.refused(format('SELECT public.submit_classroom_score(%L,1,%L,%L)',pg_temp.g('g2'),'sum-2','relay'),'PT429','more than ten thousand points in ten minutes wait');
RESET ROLE;
UPDATE physical_internal.classroom_score_pace SET span_at=span_at-interval '10 minutes' WHERE user_id=pg_temp.g('s2');
SET LOCAL ROLE authenticated;
SELECT pg_temp.check_it(public.submit_classroom_score(pg_temp.g('g2'),1,'sum-2','relay')->>'state'='saved','points are accepted again later');
SELECT pg_temp.refused('SELECT count(*) FROM physical_internal.classroom_score_pace','42501','students cannot read the counters');
SELECT pg_temp.refused('SELECT * FROM physical_internal.classroom_idle()','42501','students cannot list idle rooms');
SELECT pg_temp.refused('SELECT physical_internal.cleanup_classrooms(false)','42501','students cannot run the cleanup');

-- 7. 종료를 잊은 방. 이름 앞이 '닫힘'이면 닫혀야 하고 '남음'이면 남아야 한다.
RESET ROLE;
CREATE TEMP TABLE case_room(id uuid,label text) ON COMMIT DROP;
CREATE FUNCTION pg_temp.make_case(label text,teacher text,next_status text,created interval,started interval,used interval DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE rid uuid; BEGIN
 INSERT INTO public.game_rooms(name,pin_code,teacher_id,status,created_at,started_at,last_used_at,setup_minutes)
  VALUES(label,upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)),CASE WHEN teacher IS NOT NULL THEN pg_temp.g(teacher) END,next_status,now()-created,now()-started,now()-used,40) RETURNING id INTO rid;
 INSERT INTO public.room_groups(room_id,group_name,updated_at) VALUES(rid,'1모둠',NULL);
 INSERT INTO pg_temp.case_room VALUES(rid,label); RETURN rid;
END $$;
UPDATE physical_internal.teacher_access SET expires_at=now()-interval '1 hour' WHERE user_id=pg_temp.g('quiet');
SELECT pg_temp.make_case('닫힘 석 달 전에 시작','quiet','playing','90 days','90 days'),
 pg_temp.make_case('닫힘 25시간 전에 시작','quiet','playing','26 hours','25 hours'),
 pg_temp.make_case('남음 23시간 전에 시작','quiet','playing','5 days','23 hours'),
 pg_temp.make_case('남음 두 시간 이어 수업','quiet','playing','3 hours','110 minutes'),
 pg_temp.make_case('닫힘 오래 멈춘 방','quiet','paused','40 days',NULL,'30 hours'),
 pg_temp.make_case('남음 어제 멈춘 방','quiet','paused','40 days',NULL,'20 hours'),
 pg_temp.make_case('닫힘 보름 전 준비','quiet','waiting','15 days',NULL),
 pg_temp.make_case('남음 열사흘 전 준비','quiet','waiting','13 days',NULL),
 pg_temp.make_case('남음 오래됐지만 어제 고친 준비','quiet','waiting','60 days',NULL,'1 day'),
 pg_temp.make_case('남음 소유자 없음',NULL,'playing','400 days','400 days'),
 pg_temp.make_case('남음 선생님이 지금 쓰는 중','owner','playing','90 days','90 days'),
 pg_temp.make_case('닫힘 앞날로 적힌 시작 시각','quiet','playing','90 days','-30 days');
DO $$ DECLARE rid uuid; gid uuid; BEGIN
 rid:=pg_temp.make_case('남음 학생이 들어와 있음','quiet','playing','90 days','90 days'); SELECT id INTO gid FROM public.room_groups WHERE room_id=rid;
 INSERT INTO physical_internal.classroom_members(room_id,user_id,group_id,expires_at) VALUES(rid,pg_temp.g('s3'),gid,now()+interval '10 minutes');
 rid:=pg_temp.make_case('남음 전광판이 켜져 있음','quiet','playing','90 days','90 days');
 INSERT INTO physical_internal.classroom_viewers(room_id,user_id,expires_at) VALUES(rid,pg_temp.g('s4'),now()+interval '10 minutes');
 rid:=pg_temp.make_case('남음 학생이 두 시간 전까지 있었음','quiet','playing','90 days','90 days'); SELECT id INTO gid FROM public.room_groups WHERE room_id=rid; PERFORM set_config('rg.recent',rid::text,true);
 INSERT INTO physical_internal.classroom_members(room_id,user_id,group_id,expires_at) VALUES(rid,pg_temp.g('s5'),gid,now()-interval '2 hours');
 rid:=pg_temp.make_case('남음 점수가 두 시간 전에 들어옴','quiet','playing','90 days','90 days'); SELECT id INTO gid FROM public.room_groups WHERE room_id=rid;
 INSERT INTO physical_internal.score_actions(action_id,group_id,amount,created_at) VALUES('late-score',gid,10,now()-interval '2 hours');
 rid:=pg_temp.make_case('남음 모둠이 어제 움직임','quiet','playing','90 days','90 days'); UPDATE public.room_groups SET updated_at=now()-interval '20 hours' WHERE room_id=rid;
END $$;
-- 문제가 나는 방 하나가 있어도 나머지는 정리된다.
SELECT pg_temp.make_case('남음 문제가 나는 방','quiet','playing','90 days','90 days');
CREATE FUNCTION pg_temp.broken_room() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF OLD.name='남음 문제가 나는 방' AND NEW.status='finished' THEN RAISE EXCEPTION 'synthetic broken room'; END IF; RETURN NEW; END $$;
CREATE TRIGGER broken_room BEFORE UPDATE ON public.game_rooms FOR EACH ROW EXECUTE FUNCTION pg_temp.broken_room();

SELECT set_config('rg.preview',physical_internal.cleanup_classrooms(true)::text,true);
SELECT pg_temp.check_it((SELECT count(*)=6 FROM physical_internal.classroom_idle() i JOIN case_room c ON c.id=i.room_id WHERE NOT i.in_use AND i.close_after<now()),'preview counts the five forgotten rooms and the broken one');
SELECT pg_temp.check_it((SELECT status<>'finished' FROM public.game_rooms WHERE name='닫힘 석 달 전에 시작'),'preview changes nothing');
SELECT set_config('client_min_messages','error',true);
SELECT set_config('rg.run',physical_internal.cleanup_classrooms(false)::text,true);
SELECT pg_temp.check_it(NOT EXISTS(SELECT 1 FROM case_room c JOIN public.game_rooms r USING(id) WHERE (c.label LIKE '닫힘%')<>(r.status='finished')),'exactly the forgotten rooms are closed: '||coalesce((SELECT string_agg(c.label||'='||r.status,', ') FROM case_room c JOIN public.game_rooms r USING(id) WHERE (c.label LIKE '닫힘%')<>(r.status='finished')),''));
SELECT pg_temp.check_it((SELECT count(*) FROM case_room)=(SELECT count(*) FROM case_room c JOIN public.game_rooms r USING(id)),'nothing is deleted on the day of closing');
SELECT pg_temp.check_it((SELECT bool_and(r.finished_at>=now() AND r.retention_started_at=r.finished_at) FROM case_room c JOIN public.game_rooms r USING(id) WHERE r.status='finished'),'closed rooms start their seven days now');
SELECT pg_temp.check_it((current_setting('rg.run')::jsonb->>'closingRooms')::integer=(current_setting('rg.preview')::jsonb->>'closingRooms')::integer-1 AND (current_setting('rg.run')::jsonb->>'failedRooms')='1','one bad room does not stop the others');
SELECT pg_temp.check_it((SELECT outcome='partial' AND closed_rooms>=5 AND failed_rooms=1 AND deleted_rooms=0 FROM physical_internal.maintenance_runs ORDER BY id DESC LIMIT 1),'run is counted');
SELECT pg_temp.check_it((SELECT status='playing' FROM public.game_rooms WHERE id=pg_temp.g('guided')),'the room in use stays open');
SELECT pg_temp.check_it((SELECT k.last_seen_at=now()-interval '2 hours' FROM physical_internal.room_retention k WHERE k.room_id=pg_temp.g('recent')) AND NOT EXISTS(SELECT 1 FROM physical_internal.classroom_members WHERE room_id=pg_temp.g('recent')),'last visit survives the removal of expired members');
DROP TRIGGER broken_room ON public.game_rooms;
SELECT pg_temp.check_it((physical_internal.cleanup_classrooms(false)->>'closingRooms')='1','second run only closes the room that failed before');
SELECT pg_temp.check_it(physical_internal.cleanup_classrooms(false)@>'{"rooms":0,"closingRooms":0,"failedRooms":0}','repeating changes nothing');
SELECT pg_temp.check_it((SELECT status='playing' FROM public.game_rooms WHERE id=pg_temp.g('recent')),'a room visited two hours ago stays after its members expired');

-- 8. 화면에 보이는 값.
INSERT INTO physical_internal.teacher_access(user_id,expires_at) VALUES(pg_temp.g('quiet'),now()+interval '1 hour');
SELECT pg_temp.act_as('quiet');
SET LOCAL ROLE authenticated;
SELECT pg_temp.check_it((SELECT count(*)=count(*) FILTER (WHERE (r->>'autoCloseAt' IS NULL)=(r->>'status'='finished')) FROM jsonb_array_elements(public.managed_classrooms()) r),'open rooms show when they close');
SELECT pg_temp.check_it((SELECT (r->>'autoCloseAt')::timestamptz=now()+interval '1 day' FROM jsonb_array_elements(public.managed_classrooms()) r WHERE r->>'name'='남음 열사흘 전 준비'),'prepared room closes fourteen days later');
SELECT pg_temp.act_as('admin');
SELECT pg_temp.check_it((SELECT r->>'autoCloseAt' IS NULL AND (r->>'legacy')::boolean FROM jsonb_array_elements(public.managed_classrooms()) r WHERE r->>'name'='남음 소유자 없음'),'room without an owner has no closing time');
SELECT pg_temp.check_it((public.classroom_maintenance_status()->'preview') ?& ARRAY['rooms','expiredMembers','closingRooms'] AND (public.classroom_maintenance_status()->'recentRuns'->0) ?& ARRAY['ran_at','deleted_rooms','expired_members','outcome','closed_rooms','failed_rooms'],'admin screen gets old and new counts');

-- 9. 닫힌 방은 7일이 지나야 지워진다. 다시 연 방을 또 종료하면 7일도 다시 센다.
RESET ROLE;
ALTER TABLE public.game_rooms DISABLE TRIGGER stamp_classroom_finished;
UPDATE public.game_rooms SET finished_at=now()-interval '6 days 23 hours',retention_started_at=now()-interval '6 days 23 hours' WHERE name='닫힘 보름 전 준비';
UPDATE public.game_rooms SET finished_at=now()-interval '7 days 1 hour',retention_started_at=now()-interval '7 days 1 hour' WHERE name IN ('닫힘 석 달 전에 시작','닫힘 25시간 전에 시작');
ALTER TABLE public.game_rooms ENABLE TRIGGER stamp_classroom_finished;
UPDATE public.game_rooms SET status='waiting' WHERE name='닫힘 25시간 전에 시작';
UPDATE public.game_rooms SET status='finished' WHERE name='닫힘 25시간 전에 시작';
SELECT pg_temp.check_it((physical_internal.cleanup_classrooms(false)->>'rooms')='1','only the room past seven days is deleted');
SELECT pg_temp.check_it(NOT EXISTS(SELECT 1 FROM public.game_rooms WHERE name='닫힘 석 달 전에 시작') AND EXISTS(SELECT 1 FROM public.game_rooms WHERE name='닫힘 보름 전 준비') AND EXISTS(SELECT 1 FROM public.game_rooms WHERE name='닫힘 25시간 전에 시작'),'reopened room gets seven days again');
SELECT 'PASS guided_room_guard' AS result;
ROLLBACK;
