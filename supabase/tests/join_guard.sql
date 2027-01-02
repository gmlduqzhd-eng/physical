\ir assert_isolated.sql
BEGIN;
CREATE FUNCTION pg_temp.check_it(value boolean,label text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN IF value IS DISTINCT FROM true THEN RAISE EXCEPTION 'JOIN GUARD FAILED: %',label; END IF; END $$;
-- 학생 한 명(임시 계정)과 그 학생의 인터넷 주소를 고른다. 주소는 모두 문서용 가짜 주소다.
CREATE FUNCTION pg_temp.someone(headers jsonb DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE uid uuid:=gen_random_uuid(); BEGIN
 INSERT INTO auth.users(id,aud,role,is_anonymous) VALUES(uid,'authenticated','authenticated',true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',uid,'role','authenticated')::text,true);
 PERFORM set_config('request.headers',coalesce(headers::text,''),true);
END $$;
CREATE FUNCTION pg_temp.wrong_rows() RETURNS integer LANGUAGE sql SECURITY DEFINER AS $$ SELECT count(*)::integer FROM physical_internal.classroom_wrong_pins $$;
-- 아무 방도 쓰지 않는 번호. 시작점을 정해 두어 겹치지 않게 차례로 꺼낸다.
CREATE FUNCTION pg_temp.free_pin(nth integer) RETURNS text LANGUAGE sql SECURITY DEFINER AS $$ SELECT v FROM (SELECT lpad(n::text,4,'0') v FROM generate_series(0,9999) n) t WHERE NOT EXISTS(SELECT 1 FROM physical_internal.classroom_short_pins p WHERE p.pin=v) ORDER BY v OFFSET nth LIMIT 1 $$;
CREATE FUNCTION pg_temp.enter(pin text,number integer) RETURNS text LANGUAGE sql AS $$ SELECT coalesce(r->>'error','in') FROM (SELECT public.join_classroom_short_pin_profile(pin,number,number||'번') r) t $$;
GRANT EXECUTE ON FUNCTION pg_temp.check_it(boolean,text),pg_temp.someone(jsonb),pg_temp.wrong_rows(),pg_temp.free_pin(integer),pg_temp.enter(text,integer) TO authenticated;

DO $$ DECLARE uid uuid:=gen_random_uuid(); BEGIN
 INSERT INTO auth.users(id,aud,role,is_anonymous) VALUES(uid,'authenticated','authenticated',true);
 INSERT INTO physical_internal.teacher_access(user_id,expires_at) VALUES(uid,now()+interval '2 hours');
 PERFORM set_config('jg.owner',uid::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',uid,'role','authenticated')::text,true);
END $$;
SET LOCAL ROLE authenticated;
SELECT set_config('jg.room',public.create_secure_classroom('가짜 방',NULL,ARRAY['1모둠','2모둠'])->>'id',true);
RESET ROLE;
SELECT set_config('jg.pin',(SELECT p.pin FROM physical_internal.classroom_short_pins p JOIN public.room_groups g ON g.id=p.group_id WHERE g.room_id=current_setting('jg.room')::uuid AND g.group_name='1모둠'),true);
SELECT set_config('jg.qr',(SELECT i.code FROM physical_internal.classroom_invites i JOIN public.room_groups g ON g.id=i.group_id WHERE g.room_id=current_setting('jg.room')::uuid AND g.group_name='1모둠'),true);

-- 1. 맞는 번호는 아무것도 적지 않는다.
SET LOCAL ROLE authenticated;
SELECT pg_temp.someone('{"cf-connecting-ip":"192.0.2.10"}');
SELECT pg_temp.check_it(pg_temp.enter(current_setting('jg.pin'),1)='in','right number enters');
SELECT pg_temp.check_it(pg_temp.wrong_rows()=0,'right number leaves no network row');
SELECT set_config('jg.member',current_setting('request.jwt.claims'),true);
-- 반 전체가 같은 옛 번호를 눌러도 하나로 센다.
DO $$ BEGIN FOR i IN 1..30 LOOP PERFORM pg_temp.someone('{"cf-connecting-ip":"192.0.2.10"}');
 FOR j IN 1..3 LOOP PERFORM pg_temp.check_it(pg_temp.enter(pg_temp.free_pin(0),i+1)='invalid_pin','stale number is just wrong'); END LOOP; END LOOP; END $$;
SELECT pg_temp.check_it(pg_temp.wrong_rows()=1,'same wrong number counts once');
-- 숫자 네 개가 아닌 것은 적지 않는다.
SELECT pg_temp.check_it(pg_temp.enter('12',1)='invalid_pin' AND pg_temp.enter(NULL,1)='invalid_pin' AND pg_temp.enter(repeat('9',5000),1)='invalid_pin' AND pg_temp.wrong_rows()=1,'malformed numbers are refused and never stored');
-- 새 계정으로 갈아타도 서로 다른 틀린 번호 40개에서 멈춘다.
DO $$ DECLARE n integer:=1; BEGIN FOR i IN 1..4 LOOP PERFORM pg_temp.someone('{"cf-connecting-ip":"192.0.2.10"}');
 FOR j IN 1..12 LOOP EXIT WHEN n>=40; PERFORM pg_temp.check_it(pg_temp.enter(pg_temp.free_pin(n),1)='invalid_pin','guess '||n); n:=n+1; END LOOP; END LOOP; END $$;
SELECT pg_temp.check_it(pg_temp.wrong_rows()=40,'forty different guesses');
SELECT pg_temp.someone('{"cf-connecting-ip":"192.0.2.10"}');
SELECT pg_temp.check_it(pg_temp.enter(pg_temp.free_pin(41),1)='network_limited' AND pg_temp.enter(current_setting('jg.pin'),2)='network_limited','fresh account from the same network waits');
SELECT pg_temp.check_it(pg_temp.wrong_rows()=40,'waiting adds nothing');
-- 그동안에도 QR, 이미 들어온 학생, 다른 학교는 그대로다.
SELECT pg_temp.check_it(public.join_classroom_invite_profile(current_setting('jg.room')::uuid,'1모둠',current_setting('jg.qr'),2,'2번') ? 'group_id','QR still works');
SELECT set_config('request.jwt.claims',current_setting('jg.member'),true);
SELECT pg_temp.check_it(pg_temp.enter(current_setting('jg.pin'),1)='in','member re-enters while network waits');
SELECT pg_temp.someone('{"cf-connecting-ip":"198.51.100.7"}');
SELECT pg_temp.check_it(pg_temp.enter(current_setting('jg.pin'),3)='in','another network is not affected');
-- 보내는 쪽이 꾸민 x-forwarded-for로는 빠져나가지 못한다.
SELECT pg_temp.someone('{"cf-connecting-ip":"192.0.2.10","x-forwarded-for":"203.0.113.9"}');
SELECT pg_temp.check_it(pg_temp.enter(current_setting('jg.pin'),4)='network_limited','forged forwarded address is ignored');
-- 15분이 지나면 다시 들어온다.
RESET ROLE;
UPDATE physical_internal.classroom_wrong_pins SET until_at=now()-interval '1 second';
SET LOCAL ROLE authenticated;
SELECT pg_temp.check_it(pg_temp.enter(current_setting('jg.pin'),4)='in','waiting ends');
-- 기기마다 15분에 12번은 그대로다. 주소를 모를 때도 마찬가지고, 그때는 아무것도 적지 않는다.
RESET ROLE; DELETE FROM physical_internal.classroom_wrong_pins; SET LOCAL ROLE authenticated;
DO $$ DECLARE h jsonb; BEGIN FOREACH h IN ARRAY ARRAY[NULL,'{}','{"cf-connecting-ip":"not-an-address","x-forwarded-for":"192.0.2.10"}','{"cf-connecting-ip":""}']::jsonb[] LOOP PERFORM pg_temp.someone(h);
 FOR i IN 1..12 LOOP PERFORM pg_temp.check_it(pg_temp.enter(pg_temp.free_pin(i),1)='invalid_pin','device guess'); END LOOP;
 PERFORM pg_temp.check_it(pg_temp.enter(pg_temp.free_pin(1),1)='rate_limited','device limit kept'); END LOOP;
 PERFORM set_config('request.headers','broken{',true); END $$;
SELECT pg_temp.check_it(pg_temp.enter(pg_temp.free_pin(1),1)='rate_limited' AND pg_temp.wrong_rows()=0,'unknown network stores nothing');
RESET ROLE;
-- 주소는 그대로 적히지 않고, 같은 곳은 같은 값·다른 곳은 다른 값이다.
CREATE FUNCTION pg_temp.place(headers text) RETURNS text LANGUAGE plpgsql AS $$ BEGIN PERFORM set_config('request.headers',headers,true); RETURN physical_internal.request_network(); END $$;
SELECT pg_temp.check_it(pg_temp.place('{"cf-connecting-ip":"192.0.2.10"}')~'^[0-9a-f]{64}$' AND pg_temp.place('{"cf-connecting-ip":"192.0.2.10"}')<>encode(extensions.digest('192.0.2.10','sha256'),'hex'),'salted value only');
SELECT pg_temp.check_it(pg_temp.place('{"x-forwarded-for":"192.0.2.10, 10.0.0.1"}') IS NULL,'forgeable address is never used');
SELECT pg_temp.check_it(pg_temp.place('{"cf-connecting-ip":"2001:db8:1:2::1"}')=pg_temp.place('{"cf-connecting-ip":"2001:db8:1:2:ffff::9"}') AND pg_temp.place('{"cf-connecting-ip":"2001:db8:1:2::1"}')<>pg_temp.place('{"cf-connecting-ip":"2001:db8:1:3::1"}'),'one IPv6 network is one place');
SELECT pg_temp.check_it(pg_temp.place('{"cf-connecting-ip":"::ffff:192.0.2.1"}')<>pg_temp.place('{"cf-connecting-ip":"::ffff:192.0.2.2"}'),'mapped IPv4 addresses stay apart');
SELECT pg_temp.check_it((SELECT count(*)=1 FROM cron.job WHERE jobname='physical-join-guard-cleanup' AND schedule='47 * * * *'),'cleanup is scheduled once');

-- 2. 옛 입장 길은 닫혔다.
SELECT pg_temp.someone();
SET LOCAL ROLE authenticated;
DO $$ DECLARE command text; BEGIN FOREACH command IN ARRAY ARRAY[format('SELECT public.join_classroom_with_short_pin(%L)',current_setting('jg.pin')),format('SELECT public.join_secure_classroom(%L,%L,%L)',current_setting('jg.room'),'1모둠',current_setting('jg.qr')),
 format('SELECT physical_internal.join_classroom_with_short_pin(%L)',current_setting('jg.pin')),'SELECT physical_internal.request_network()','SELECT 1 FROM physical_internal.classroom_wrong_pins','SELECT salt FROM physical_internal.join_guard_key'] LOOP
 BEGIN EXECUTE command; RAISE EXCEPTION 'JOIN GUARD FAILED: open path %',command; EXCEPTION WHEN insufficient_privilege THEN NULL; END; END LOOP; END $$;
RESET ROLE;
SELECT pg_temp.check_it(NOT EXISTS(SELECT 1 FROM physical_internal.classroom_members WHERE room_id=current_setting('jg.room')::uuid AND student_number IS NULL),'every member is on the roster');

-- 3. AI: 한 계정은 30번, 다른 계정은 계속 쓴다. 예전 앱 서버가 보내는 공통 값에는 한 사람 몫을 적용하지 않는다.
INSERT INTO physical_studio_limits.config(id,secret_hash,daily_limit,budget_day,used) VALUES(true,encode(extensions.digest('synthetic-limiter-test-secret-12345678','sha256'),'hex'),100,(now() AT TIME ZONE 'Asia/Seoul')::date,0)
 ON CONFLICT(id) DO UPDATE SET secret_hash=excluded.secret_hash,daily_limit=100,budget_day=excluded.budget_day,used=0,person_daily_limit=30;
DELETE FROM physical_studio_limits.counters; DELETE FROM physical_studio_limits.leases;
CREATE FUNCTION pg_temp.ask(who text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE secret text:='synthetic-limiter-test-secret-12345678'; token uuid:=gen_random_uuid(); answer jsonb; BEGIN
 DELETE FROM physical_studio_limits.counters WHERE key='generate:global';
 answer:=public.studio_limit_request(secret,'generate',encode(extensions.hmac(who,secret,'sha256'),'hex'),token);
 IF (answer->>'allowed')::boolean THEN PERFORM public.studio_limit_request(secret,'release',repeat('a',64),token); END IF;
 IF answer->>'reason'='personal' THEN PERFORM pg_temp.check_it((answer->>'retrySeconds')::integer BETWEEN 1 AND 86400 AND NOT (answer->>'allowed')::boolean,'personal answer shape'); END IF;
 RETURN answer->>'reason'; END $$;
DO $$ BEGIN
 FOR i IN 1..30 LOOP PERFORM pg_temp.check_it(pg_temp.ask('person:a')='accepted','own share '||i); END LOOP;
 PERFORM pg_temp.check_it(pg_temp.ask('person:a')='personal','share used up');
 PERFORM pg_temp.check_it((SELECT used FROM physical_studio_limits.config)=30,'refusal costs nothing');
 PERFORM pg_temp.check_it(pg_temp.ask('person:b')='accepted','other teacher keeps going');
 FOR i IN 1..69 LOOP PERFORM pg_temp.check_it(pg_temp.ask('generation')='accepted','older app server '||i); END LOOP;
 PERFORM pg_temp.check_it(pg_temp.ask('person:b')='daily' AND pg_temp.ask('person:a')='daily','whole-day cap unchanged');
 UPDATE physical_studio_limits.config SET budget_day=budget_day-1; UPDATE physical_studio_limits.counters SET expires_at=now()-interval '1 second' WHERE key LIKE 'person:%';
 PERFORM pg_temp.check_it(pg_temp.ask('person:a')='accepted','new day, new share');
 PERFORM pg_temp.check_it((SELECT expires_at=((now() AT TIME ZONE 'Asia/Seoul')::date+1)::timestamp AT TIME ZONE 'Asia/Seoul' FROM physical_studio_limits.counters WHERE key LIKE 'person:%'),'share ends at Korean midnight');
END $$;

-- 4. 한 계정은 네 자리 번호를 600개까지만 차지한다. 방은 계속 만들어지고, 가장 오래된 방의 번호부터 거둔다.
SELECT set_config('jg.before',(SELECT count(*) FROM physical_internal.classroom_short_pins)::text,true);
SELECT set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('jg.owner'),'role','authenticated')::text,true);
UPDATE public.game_rooms SET created_at=now()-interval '1 year' WHERE id=current_setting('jg.room')::uuid;
DO $$ DECLARE other uuid:=gen_random_uuid(); BEGIN
 INSERT INTO auth.users(id,aud,role,is_anonymous) VALUES(other,'authenticated','authenticated',true);
 INSERT INTO physical_internal.teacher_access(user_id,expires_at) VALUES(other,now()+interval '2 hours');
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',other,'role','authenticated')::text,true);
 PERFORM set_config('jg.other',public.create_secure_classroom('다른 선생님 방',NULL,ARRAY['1모둠'])->>'id',true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('jg.owner'),'role','authenticated')::text,true);
 FOR i IN 1..51 LOOP PERFORM set_config('jg.last',public.create_secure_classroom('가짜 방 '||i,NULL,ARRAY(SELECT n||'모둠' FROM generate_series(1,12) n))->>'id',true); END LOOP;
END $$;
CREATE FUNCTION pg_temp.pins(room text) RETURNS integer LANGUAGE sql AS $$ SELECT count(*)::integer FROM physical_internal.classroom_short_pins p JOIN public.room_groups g ON g.id=p.group_id WHERE g.room_id=current_setting(room)::uuid $$;
SELECT pg_temp.check_it((SELECT count(*)=600 FROM physical_internal.classroom_short_pins p JOIN public.room_groups g ON g.id=p.group_id JOIN public.game_rooms r ON r.id=g.room_id WHERE r.teacher_id=current_setting('jg.owner')::uuid),'six hundred numbers at most');
SELECT pg_temp.check_it(pg_temp.pins('jg.room')=0 AND pg_temp.pins('jg.last')=12 AND pg_temp.pins('jg.other')=1,'oldest room gives up its numbers, newest and other teachers keep theirs');
SELECT pg_temp.check_it((SELECT count(*)=2 FROM public.room_groups WHERE room_id=current_setting('jg.room')::uuid) AND (SELECT count(*)=2 FROM jsonb_array_elements(public.get_classroom_invites(current_setting('jg.room')::uuid)) v WHERE v->>'code' IS NOT NULL),'old room, groups and QR remain');
SET LOCAL ROLE authenticated;
DO $$ BEGIN INSERT INTO public.room_groups(room_id,group_name) SELECT current_setting('jg.last')::uuid,'넘침'||n FROM generate_series(1,19) n; RAISE EXCEPTION 'JOIN GUARD FAILED: endless groups'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END $$;
INSERT INTO public.room_groups(room_id,group_name) SELECT current_setting('jg.last')::uuid,'더하기'||n FROM generate_series(1,18) n;
RESET ROLE;
SELECT 'join guard, old join paths, AI share and number holding assertions passed' AS result;
ROLLBACK;
