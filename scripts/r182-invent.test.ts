import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stage} from './stage-for-test';

// round 182 (invent): 1~2학년 '우리 반 동물 발명'. 카드 세 장으로 새 동물을 만들고, 걷는 법은 모둠이 정한다. 이름을 고르면 반마다 남는다.
// 이 파일은 따로 도는 프로세스라 window를 가짜로 둔다(가상 데이터만 쓴다).
const store=new Map<string,string>();
const listeners=new Map<string,Set<(e:unknown)=>void>>();
(globalThis as {window?:unknown}).window={
 localStorage:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{store.set(k,v);},removeItem:(k:string)=>{store.delete(k);}},
 addEventListener:(type:string,fn:(e:unknown)=>void)=>{if(!listeners.has(type))listeners.set(type,new Set());listeners.get(type)!.add(fn);},
 removeEventListener:(type:string,fn:(e:unknown)=>void)=>{listeners.get(type)?.delete(fn);},
 dispatchEvent:(e:Event)=>{listeners.get(e.type)?.forEach(fn=>fn(e));return true;},
};
const json=(key:string)=>JSON.parse(store.get(key)??'null') as unknown;
const read=(p:string)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');

const backup=await import('../src/application/classBackupStore');
const roster=await import('../src/application/classRosterStore');
const animals=await import('../src/application/classAnimalStore');
const {classStorageKey,DEFAULT_CLASS_ID}=await import('../src/domain/classRoster');
const {parseBackup,buildBackup}=await import('../src/domain/classBackup');
const {contentKey}=await import('../src/domain/cloudSync');
const {CLASS_ANIMAL_MAX,parseClassAnimals}=await import('../src/domain/classAnimalPick');
const {ANIMAL_CARDS,ANIMAL_PARTS,INVENT_ID,NAME_BACKS,NAME_CHOICES,NAME_FRONTS,animalName,inventAnimal,keepAnimal,lastAnimal,shownAnimal}=await import('../src/domain/animalInvent');
const {LOW_MOVES,LOW_PLAY_BY_ID,lowPlayMinutes}=await import('../src/domain/lowPlays');
const {AVAILABLE_GAMES}=await import('../src/domain/gamesData');
const {LESSON_GAME_CATALOG}=await import('../src/data/lessonGameCatalog');
const {matchesActivitySearch}=await import('../src/domain/activitySearch');
const {startPicture}=await import('../src/domain/startPictures');
const {LOW_DESKS}=await import('../src/domain/lowDesks');
const {finishLine}=await import('../src/presentation/activityDetail');
const {teacherGuide}=await import('../src/domain/teacherGuide');
const {CLASSROOM_SPACE,DEFAULT_TODAY,GYM_SPACE,buildTodayPlan}=await import('../src/domain/todayLesson');
type ClassAnimal=import('../src/domain/classAnimalPick').ClassAnimal;

const KEY=animals.ANIMALS_BASE,T0=new Date(2026,10,23,10,0).getTime();
const PLAY=LOW_PLAY_BY_ID.get(INVENT_ID)!;
const one=(over:Partial<ClassAnimal>={}):ClassAnimal=>({legs:'hop',arms:'wing',face:'sleepy',name:'byeol-tori',at:T0,...over});
const ids=(a:ReturnType<typeof inventAnimal>)=>a.cards.map(c=>c.id).join(' ');
const allNames=NAME_FRONTS.flatMap(f=>NAME_BACKS.map(b=>`${f[0]}-${b[0]}`));

test('카드: 갈래마다 네 장, 다리·팔 카드는 있는 동작 그림을 쓰고, 교실에서 다칠 수 있는 동작이 없다',()=>{
 assert.deepEqual(ANIMAL_PARTS,['legs','arms','face']);
 for(const part of ANIMAL_PARTS){
  const cards=ANIMAL_CARDS[part];assert.equal(cards.length,4,part);assert.equal(new Set(cards.map(c=>c.id)).size,4);assert.equal(new Set(cards.map(c=>c.label)).size,4);
  for(const c of cards){
   assert.equal(c.part,part);assert.match(c.id,/^[a-z0-9-]{1,40}$/);
   if(part==='face'){assert.ok(c.emoji&&!c.move,c.id);}else{assert.ok(c.move&&(LOW_MOVES as readonly string[]).includes(c.move),`${c.id}: 없는 동작 그림`);assert.equal(c.emoji,undefined);}
   assert.ok(c.label.length<=10,c.label);assert.ok(c.hint.length<=18,c.hint);assert.match(c.hint,/요\.$/);
   // 달리기·눕기·기어가기·눈 감기·친구 건드리기는 없다.
   assert.doesNotMatch(`${c.label} ${c.hint}`,/달려|달리|빨리|눕|누워|엎드|기어|눈을 감|눈 감|친구를|밀쳐|잡아|소리 내|소리를 내/,c.id);
  }
 }
 // 표정은 소리 없이 얼굴로만 하고, 눈을 감는 표정은 없다.
 assert.doesNotMatch(ANIMAL_CARDS.face.map(c=>c.emoji).join(''),/😴|😌|😑|🙈/u);
});
test('카드 조합과 이름 후보는 씨앗으로 정해진다: 같은 씨앗이면 같고, 씨앗이 다르면 여러 동물이 나온다',()=>{
 const seen=new Set<string>(),seenNames=new Set<string>(),per={legs:new Set<string>(),arms:new Set<string>(),face:new Set<string>()};
 for(let seed=0;seed<600;seed++){
  const a=inventAnimal(seed),b=inventAnimal(seed);assert.deepEqual(a,b,`씨앗 ${seed}`);
  assert.deepEqual(a.cards.map(c=>c.part),['legs','arms','face']);a.cards.forEach(c=>{assert.ok(ANIMAL_CARDS[c.part].includes(c));per[c.part].add(c.id);});
  assert.equal(a.names.length,NAME_CHOICES);assert.equal(NAME_CHOICES,3);
  // 후보 셋은 앞 조각도 뒤 조각도 서로 달라, 비슷한 이름끼리 고르게 되지 않는다.
  assert.equal(new Set(a.names.map(n=>n.split('-')[0])).size,3);assert.equal(new Set(a.names.map(n=>n.split('-')[1])).size,3);
  for(const n of a.names){assert.ok(allNames.includes(n),n);seenNames.add(n);}
  seen.add(ids(a));
 }
 assert.equal(seen.size,64,'4×4×4 조합이 모두 나온다');assert.equal(seenNames.size,allNames.length);
 for(const part of ANIMAL_PARTS)assert.equal(per[part].size,4);
 assert.notEqual(ids(inventAnimal(1)),ids(inventAnimal(2)));
});
test('우리 반에 이미 있는 동물과 같은 카드 조합·같은 이름은 다시 나오지 않는다',()=>{
 for(let seed=0;seed<300;seed++){
  const first=inventAnimal(seed),have=keepAnimal([],first,first.names[0],T0);
  const again=inventAnimal(seed,have);assert.notEqual(ids(again),ids(first),`씨앗 ${seed}`);assert.ok(!again.names.includes(first.names[0]));
  assert.deepEqual(inventAnimal(seed,have),again,'같은 씨앗과 같은 반 동물이면 같다');
 }
 // 다섯 마리가 차 있어도 새 동물이 나온다.
 let have:ClassAnimal[]=[];
 for(let i=0;i<12;i++){const a=inventAnimal(900+i,have);assert.ok(!have.some(h=>`${h.legs} ${h.arms} ${h.face}`===ids(a)));assert.ok(!have.some(h=>a.names.includes(h.name)));have=keepAnimal(have,a,a.names[i%3],T0+i);assert.ok(have.length<=CLASS_ANIMAL_MAX);}
 assert.equal(have.length,5);assert.deepEqual(have.map(h=>h.at),[T0+11,T0+10,T0+9,T0+8,T0+7],'새 동물이 맨 앞, 다섯 마리까지만');
});
test('이름 조각: 48가지 모두 놀림말이 아니고, 받침 없이 끝나며, 글자를 받지 않고 번호로만 적는다',()=>{
 assert.equal(NAME_FRONTS.length,8);assert.equal(NAME_BACKS.length,6);assert.equal(new Set(allNames.map(n=>animalName(n))).size,48);
 for(const id of allNames){
  const name=animalName(id)!;assert.match(id,/^[a-z]+-[a-z]+$/);assert.ok(name.length>=3&&name.length<=5,name);assert.match(name,/^[가-힣]+$/);
  // 몸 생김새·빠르기·잘하고 못함·더러움을 가리키는 말, 붙어서 다른 뜻이 되는 말이 없다.
  assert.doesNotMatch(name,/뚱|돼지|꿀꿀|말라|꼬마|땅콩|난쟁|느림|굼벵|바보|멍청|멍충|똥|방귀|코딱|찐따|못난|울보|겁쟁|쫄보|대머리|안경|까만|하얀|별로|별루|꼴찌|왕따/,name);
  // 끝 글자에 받침이 없어 뒤에 붙는 말이 늘 같다('별토리처럼', '별토리가').
  assert.equal((name.charCodeAt(name.length-1)-0xac00)%28,0,name);
 }
 for(const bad of ['byeol','byeol-','-tori','byeol-tori-x','nope-tori','byeol-nope','별토리',''])assert.equal(animalName(bad),undefined,bad);
 assert.equal(animalName('byeol-tori'),'별토리');
});
test('저장 모양: 번호만 받고, 모양이 틀린 동물은 빼며, 다섯 마리까지만 남긴다. 지금 없는 카드·이름은 화면에 내지 않는다',()=>{
 assert.deepEqual(parseClassAnimals([one(),{...one({name:'dal-gomi'}),extra:'홍길동',student:'1번'}]),[one(),one({name:'dal-gomi'})],'모르는 칸은 버린다');
 for(const bad of [null,undefined,'x',3,{},one()])assert.deepEqual(parseClassAnimals(bad),[],JSON.stringify(bad));
 for(const bad of [null,'x',{},one({legs:''}),one({arms:'A B'}),one({face:'<b>'}),one({name:'별토리'}),one({name:'홍길동'}),one({name:'x'.repeat(41)}),{...one(),at:'1'},one({at:-1}),one({at:Number.NaN}),one({at:Infinity})])assert.deepEqual(parseClassAnimals([bad]),[],JSON.stringify(bad));
 assert.deepEqual(parseClassAnimals([one({at:1.4})]),[one({at:1})]);
 assert.equal(parseClassAnimals(Array.from({length:9},(_,i)=>one({at:i}))).length,CLASS_ANIMAL_MAX);assert.equal(CLASS_ANIMAL_MAX,5);
 // 읽히기는 해도 지금 없는 카드·이름이면 쓰지 않는다.
 assert.equal(shownAnimal(one({legs:'gone'})),undefined);assert.equal(shownAnimal(one({name:'gone-tori'})),undefined);
 const shown=shownAnimal(one())!;assert.equal(shown.name,'별토리');assert.deepEqual(shown.cards.map(c=>c.label),['깡충깡충','날개처럼','졸린 얼굴']);
 assert.equal(lastAnimal([]),undefined);assert.equal(lastAnimal([one({legs:'gone'}),one({name:'dal-gomi'})])!.name,'달곰이','낼 수 있는 가장 새 동물');
});

test('저장: 반마다 따로, 새 동물이 맨 앞이고 다섯 마리까지만. 다른 반으로 새지 않는다',()=>{
 store.clear();roster.reloadRoster();
 assert.equal(classStorageKey(KEY,DEFAULT_CLASS_ID),KEY);assert.deepEqual(animals.readClassAnimals(DEFAULT_CLASS_ID),[]);
 animals.writeClassAnimals(DEFAULT_CLASS_ID,[one()]);assert.deepEqual(json(KEY),[one()]);
 animals.writeClassAnimals('b',[one({name:'dal-gomi'})]);assert.deepEqual(json(classStorageKey(KEY,'b')),[one({name:'dal-gomi'})]);
 assert.deepEqual(animals.readClassAnimals(DEFAULT_CLASS_ID),[one()],'반마다 따로');assert.deepEqual(animals.readClassAnimals('c'),[],'동물을 만든 적 없는 반');
 animals.writeClassAnimals(DEFAULT_CLASS_ID,Array.from({length:8},(_,i)=>one({at:T0+i})));assert.equal((json(KEY) as unknown[]).length,5);assert.deepEqual(json(classStorageKey(KEY,'b')),[one({name:'dal-gomi'})]);
 animals.writeClassAnimals(DEFAULT_CLASS_ID,[]);assert.equal(store.has(KEY),false,'비면 자리를 지운다');
 store.set(KEY,'{깨진 값');assert.deepEqual(animals.readClassAnimals(DEFAULT_CLASS_ID),[]);
 // 학생 이름·개인 정보가 들어갈 칸이 없다: 저장되는 것은 정해진 번호 다섯 칸뿐이다.
 animals.writeClassAnimals(DEFAULT_CLASS_ID,[{...one(),student:'홍길동'} as ClassAnimal]);assert.deepEqual(Object.keys((json(KEY) as object[])[0]).sort(),['arms','at','face','legs','name']);assert.doesNotMatch(store.get(KEY)!,/홍길동/);
});
test('반 기록 자리: 동물 자리가 들어 있고, 차례에 기대는 코드가 깨지지 않는다',()=>{
 const keys=roster.CLASS_DATA_KEYS as readonly string[];
 assert.ok(keys.includes(KEY));assert.equal(new Set(keys).size,keys.length);
 // backupMarkStore는 [0]을 반응 기록으로, r148은 [2]를 이번 주 계획으로, classBackupStore는 차례대로 이름을 붙인다. 새 자리는 늘 끝에 더한다.
 assert.equal(keys[0],'physical_class_progress_v1');assert.equal(keys[2],'physical_week_plan_v1');assert.deepEqual(keys.slice(7),['physical_sport_series_v1','physical_class_medals_v1','physical_class_league_v1']);assert.equal(keys[4],'physical_class_twist_v1');
 assert.match(read('src/application/classBackupStore.ts'),/const \[PROGRESS,JOURNEY,WEEK,DONE,TWIST,ANIMALS,TERM,SERIES,MEDALS,LEAGUE\]=CLASS_DATA_KEYS;/);
 assert.equal(keys.indexOf(KEY),5);
});
test('반을 지우면 그 반의 동물도 함께 지우고, 되돌리면 함께 돌아온다',()=>{
 store.clear();roster.reloadRoster();
 roster.createClass('1학년 2반');const b=roster.getRoster().classes.at(-1)!;assert.notEqual(b.id,DEFAULT_CLASS_ID);
 animals.writeClassAnimals(b.id,[one({name:'som-mongi'})]);animals.writeClassAnimals(DEFAULT_CLASS_ID,[one()]);
 const gone=roster.deleteClass(b.id)!;assert.ok(gone);assert.equal(store.has(classStorageKey(KEY,b.id)),false);assert.deepEqual(json(KEY),[one()],'다른 반 것은 그대로');
 assert.equal(roster.restoreClass(gone),'ok');assert.deepEqual(animals.readClassAnimals(b.id),[one({name:'som-mongi'})]);assert.deepEqual(animals.readClassAnimals(DEFAULT_CLASS_ID),[one()]);
});
test('보관·가져오기: 동물을 만든 반에만 칸이 생기고, 옛 보관 파일도 그대로 읽힌다. 되돌리면 가져오기 전으로 돌아온다',()=>{
 store.clear();roster.reloadRoster();
 const plain=backup.exportBackupText(new Date(T0)),plainKey=contentKey(JSON.parse(plain));assert.doesNotMatch(plain,/animals/,'만든 것이 없으면 예전과 같은 모양이다');
 roster.createClass('1학년 2반');const b=roster.getRoster().classes.at(-1)!;roster.chooseClass(DEFAULT_CLASS_ID);
 const two=[one({name:'sol-pongi',at:T0+5}),one()];
 animals.writeClassAnimals(DEFAULT_CLASS_ID,two);
 const text=backup.exportBackupText(new Date(T0)),file=backup.exportFileText(new Date(T0));
 assert.deepEqual(JSON.parse(text).classes[0].animals,two);assert.deepEqual(JSON.parse(file).classes[0].animals,two);assert.equal('animals' in JSON.parse(file).classes[1],false,'만들지 않은 반에는 칸이 없다');
 assert.notEqual(contentKey({classes:[JSON.parse(text).classes[0]]}),plainKey,'계정 기록과도 견준다');
 // 새 기기에서 가져오기: 반마다 제 동물만 받는다.
 store.clear();roster.reloadRoster();const parsed=backup.readBackupText(file)!;assert.deepEqual(parsed.data.get(DEFAULT_CLASS_ID)!.animals,two);assert.equal('animals' in parsed.data.get(b.id)!,false);
 const undo=backup.importBackup(parsed)!;assert.ok(undo);assert.deepEqual(animals.readClassAnimals(DEFAULT_CLASS_ID),two);assert.deepEqual(animals.readClassAnimals(b.id),[]);assert.equal(store.has(classStorageKey(KEY,b.id)),false);
 assert.equal(backup.undoImport(undo),'ok');assert.equal(store.has(KEY),false);
 // 옛 파일(칸이 없음): 읽히고, 가져오면 이 기기 반의 것이 남지 않는다. 되돌리면 돌아온다.
 store.clear();roster.reloadRoster();animals.writeClassAnimals(DEFAULT_CLASS_ID,[one({name:'dal-gomi'})]);
 const old=backup.readBackupText(plain)!;assert.ok(old);assert.equal('animals' in old.data.get(DEFAULT_CLASS_ID)!,false);
 const undoOld=backup.importBackup(old)!;assert.ok(undoOld);assert.equal(store.has(KEY),false);assert.equal(backup.undoImport(undoOld),'ok');assert.deepEqual(json(KEY),[one({name:'dal-gomi'})]);
 // 손으로 적은 진짜 옛 모양(판 규칙·동물 칸이 생기기 전)도 읽힌다.
 const ancient=backup.readBackupText(JSON.stringify({kind:'physical-class-backup',version:1,savedAt:'2026-03-02T00:00:00.000Z',current:'default',classes:[{id:'default',name:'우리 반',progress:{plays:[],votes:[],reasons:[]},journey:[]}]}))!;
 assert.ok(ancient);assert.equal('animals' in ancient.data.get(DEFAULT_CLASS_ID)!,false);
 // 믿을 수 없는 값은 거른다.
 const made=buildBackup({classes:[{id:DEFAULT_CLASS_ID,name:'우리 반'}],current:DEFAULT_CLASS_ID},()=>({progress:null,journey:null,animals:[{legs:'hop',arms:3,face:'sleepy',name:'byeol-tori',at:1}]}),'2026-11-23T00:00:00.000Z');assert.equal('animals' in made.classes[0],false);
 const dirty=JSON.parse(text);dirty.classes[0].animals=[{...one(),name:'<b>'},one({name:'dal-gomi'}),'x'];assert.deepEqual(parseBackup(dirty)!.data.get(DEFAULT_CLASS_ID)!.animals,[one({name:'dal-gomi'})]);
});

test('등록: 1~2학년 놀이로 올라 있고, 활동 목록·검색·자리 그림·책상 안내·선생님 안내·수업 추천에 빠짐없이 나온다',()=>{
 assert.ok(PLAY);assert.equal(INVENT_ID,'low-story-invent');assert.equal(PLAY.pack,'story');assert.equal(PLAY.name,'우리 반 동물 발명');
 const game=AVAILABLE_GAMES.find(g=>g.type===INVENT_ID)!,lesson=LESSON_GAME_CATALOG.find(l=>l.id===INVENT_ID)!;assert.ok(game&&lesson);
 assert.deepEqual(game.grades,['1~2학년']);assert.deepEqual(lesson.grades,['1~2학년']);assert.equal(game.achievement.code,'연계 확인 필요','확인되지 않은 성취기준 번호를 적지 않는다');
 // 10분 안쪽 토막이고 준비물이 없다. 교실에서도 한다.
 assert.ok(lowPlayMinutes(PLAY)>=4&&lowPlayMinutes(PLAY)<=10,`${lowPlayMinutes(PLAY)}분`);assert.equal(game.durationMinutes,lowPlayMinutes(PLAY));assert.deepEqual(game.equipment,['별도 준비물 없음']);assert.ok(game.spaces!.includes('교실'));
 for(const q of ['동물 발명','우리 반 동물','모둠이 정해요'])assert.ok(matchesActivitySearch(game,q),`검색: ${q}`);
 const picture=startPicture(INVENT_ID)!;assert.equal(picture.frame,'teams');assert.match(picture.line,/한쪽으로만/);
 assert.equal(LOW_DESKS.get(INVENT_ID),'push','책상 둘레를 걸으니 길을 낸다');
 assert.match(finishLine(game),/^카드 세 장으로 동물을 만들고 이름을 고르면 끝나요\. \d+분쯤 걸려요\.$/);
 assert.match(lesson.noDeviceAlternative!,/쪽지/);assert.ok(teacherGuide(game).questions.includes('우리 반 동물은 어떻게 걸었나요?'));
 // 아이가 정하는 놀이: 규칙과 차례에 '모둠이 정한다'와 '기다리지 않고 따라 한다'가 들어 있고, 빼거나 겨루는 말이 없다.
 const words=[PLAY.goal,...PLAY.rules,...PLAY.steps.flatMap(s=>[s.cue,s.say]),PLAY.easy,PLAY.hard,PLAY.seated,...PLAY.safety].join(' ');
 assert.match(words,/모둠끼리 걷는 법을 정해요/);assert.match(words,/보는 모둠도 바로 움직여요/);assert.match(words,/달리지 않아요/);assert.match(words,/한쪽으로만/);
 assert.doesNotMatch(words,/탈락|이긴|진 모둠|점수|1등|꼴찌|빨리|눈을 감|눕|기어/);
 // 수업 추천: 놀이 자리에 나오고, 몸을 깨우는 준비운동 자리에는 나오지 않는다.
 let asPlay=0;
 for(const space of [CLASSROOM_SPACE,GYM_SPACE])for(let seed=0;seed<400;seed++){
  const plan=buildTodayPlan({...DEFAULT_TODAY,grade:'1~2학년',space},seed);
  for(const s of plan.stages)if(s.gameId===INVENT_ID){assert.equal(s.kind,'play',`${space} ${seed}`);asPlay++;}
 }
 assert.ok(asPlay>0,'수업 추천에 나온다');
});
test('화면 연결: 이 놀이만 제 화면으로 열고, 다른 1~2학년 놀이는 그대로다',()=>{
 assert.match(read('src/presentation/GamePlayPage.tsx'),/if\(low\?\.id===INVENT_ID\)return <AnimalInvent key=\{key\} play=\{low\} enqueueAction=\{localEnqueueAction\} onExit=\{handleReturnToCatalog\} lesson=\{lowLesson\} stamp=\{stampPlay\} onNext=\{lessonStage\?goNext:undefined\}\/>;\n\s+if\(low\)return <LowPlay /);
 assert.match(read('src/presentation/components/minigames/MiniGameContent.tsx'),/if\(low\?\.id===INVENT_ID\)return <AnimalInvent [^\n]*if\(low\)return <LowPlay /);
 const src=read('src/presentation/components/low/AnimalInvent.tsx');
 assert.doesNotMatch(src,/<input|<textarea|contentEditable|prompt\(/,'글자 입력은 받지 않는다');
 assert.doesNotMatch(src,/setInterval|setTimeout/,'시간을 재지 않는다');
});

// ── 진짜 화면 ─────────────────────────
const FILE='src/presentation/components/low/AnimalInvent.tsx';
type Screen=ReturnType<typeof stage>;
const open=(props:Record<string,unknown>={})=>{const sent:{payload:{amount:number;details:{metrics:Record<string,string>;participation:string}}}[]=[];return {w:stage(FILE,'AnimalInvent',{play:PLAY,enqueueAction:(a:never)=>sent.push(a),...props}),sent};};
const seeded=<T>(seeds:number[],run:()=>T):T=>{const real=Math.random;let i=0;Math.random=()=>seeds[Math.min(i++,seeds.length-1)]/2**32;try{return run();}finally{Math.random=real;}};
const root=(w:Screen)=>w.nodes().find(n=>'data-low-play' in n.props)!,phase=(w:Screen)=>String(root(w).props['data-phase']);
const shownCards=(w:Screen)=>(w.nodes().find(n=>Array.isArray(n.props.cards))!.props.cards as {id:string}[]).map(c=>c.id).join(' ');
const buttons=(w:Screen)=>w.nodes().filter(n=>n.type==='button');
const stepNext=(w:Screen)=>buttons(w).filter(n=>n.props['data-step-next']!==undefined);
/** 단추를 누른 뒤 바로 이어 누른 것은 세지 않으므로(pressGuard) 1초를 보낸다. */
const press=(w:Screen,pick:string|RegExp)=>{w.run(1000);w.click(pick);};

test('한 판: 카드 세 장 → 모둠이 정하기 → 보여 주고 따라 걷기 → 이름 고르기. 이름은 후보 세 개 가운데 하나만 누른다',()=>{
 seeded([0,777],()=>{
  const {w,sent}=open(),want=inventAnimal(777);
  assert.equal(phase(w),'intro');assert.match(w.text(),/이런 카드가 나와요/);assert.doesNotMatch(w.text(),/지난번/);
  assert.deepEqual(stepNext(w).map(n=>'data-low-start' in n.props),[true],'첫 화면의 큰 단추는 시작 하나');
  press(w,'data-low-start');assert.equal(phase(w),'make','처음 하는 반은 바로 새 동물이다');
  assert.equal(shownCards(w),ids(want));assert.match(w.text(),/새 동물이 나왔어요/);assert.match(w.text(),/모둠끼리 걷는 법을 정해요\./);assert.match(w.text(),/다르게 해도 돼요/);
  assert.equal(stepNext(w).length,1);
  // 바로 이어 누른 것은 넘어가지 않는다(스페이스를 두 번 눌러 장면을 건너뛰지 않게).
  w.click('data-low-next');assert.equal(phase(w),'make');
  press(w,'data-low-next');assert.equal(phase(w),'show');assert.equal(shownCards(w),ids(want),'보여 주는 동안에도 같은 카드다');
  assert.match(w.text(),/모둠을 바꿔 가며 보여 줘요. 다 같이 따라 걸어요\./);assert.match(w.text(),/기다리지 않고 따라 해요/);assert.match(w.text(),/한쪽으로만 돌아요/);
  press(w,'data-low-next');assert.equal(phase(w),'name');
  const names=buttons(w).filter(n=>'data-invent-name' in n.props);
  assert.deepEqual(names.map(n=>n.props['data-invent-name']),want.names);assert.equal(buttons(w).length,3,'이름 화면의 단추는 후보 세 개뿐');
  assert.equal(stepNext(w).length,0,'스페이스·리모컨으로 이름이 저절로 골라지지 않는다');
  assert.equal(w.nodes().some(n=>n.type==='input'||n.type==='textarea'),false);
  press(w,new RegExp(`^${animalName(want.names[1])}$`));assert.equal(phase(w),'done');
  assert.match(w.text(),new RegExp(`우리 반 동물 ${animalName(want.names[1])}`));assert.match(w.text(),new RegExp(`다음에 이 놀이를 열면 ${animalName(want.names[1])}가 먼저 나와요\\.`));assert.match(w.text(),/우리 반 동물은 어떻게 걸었나요\?/);
  assert.equal(w.nodes().filter(n=>n.type==='li'&&n.props['data-done']).length,PLAY.steps.length,'한 판을 다 했다');
  // 기록: 잘하고 못하고가 아니라 해 본 것만 남긴다.
  press(w,'data-low-record');assert.equal(sent.length,1);assert.equal(sent[0].payload.amount,100);assert.equal(sent[0].payload.details.participation,'performed');assert.equal(sent[0].payload.details.metrics['해 본 동작'],'7가지 중 7가지');
  // '동물 하나 더': 방금 지은 동물이 '지난번 우리 반 동물'로 먼저 나오고, 새 동물은 그것과 다르다.
  press(w,'data-low-again');assert.equal(phase(w),'recall');assert.equal(shownCards(w),ids(want));
  assert.match(w.text(),/지난번 우리 반 동물/);assert.match(w.text(),new RegExp(`${animalName(want.names[1])}처럼 걸어 봐요\\.`));
  press(w,'data-low-next');assert.equal(phase(w),'make');assert.notEqual(shownCards(w),ids(want));
  press(w,'data-low-next');press(w,'data-low-next');
  assert.ok(!buttons(w).some(n=>n.props['data-invent-name']===want.names[1]),'이미 쓴 이름은 후보에 없다');
 });
});
test('소리: 장면마다 한 번 읽어 주고, 소리를 꺼도 화면 글만으로 할 수 있다',()=>{
 seeded([0,5],()=>{
  const {w}=open();w.take();press(w,'data-low-start');
  assert.deepEqual(w.take().filter(x=>x.startsWith('말:')),['말:새 동물이 나왔어요. 모둠끼리 걷는 법을 정해요.']);
  press(w,'data-low-next');assert.deepEqual(w.take().filter(x=>x.startsWith('말:')),['말:보여 주고 따라 걸어요. 모둠을 바꿔 가며 보여 줘요. 다 같이 따라 걸어요.']);
  press(w,'data-low-next');assert.deepEqual(w.take().filter(x=>x.startsWith('말:')),['말:이름을 골라요. 손을 들어 하나만 골라요.']);
 });
 seeded([0,5],()=>{
  const quiet=stage(FILE,'AnimalInvent',{play:PLAY,enqueueAction(){}},{voiceOn:false});
  press(quiet,'data-low-start');assert.equal(quiet.take().some(x=>x.startsWith('말:')),false);
  for(const line of [/모둠끼리 걷는 법을 정해요\./,/모둠을 바꿔 가며 보여 줘요. 다 같이 따라 걸어요\./,/손을 들어 하나만 골라요\./]){assert.match(quiet.text(),line);if(phase(quiet)!=='name')press(quiet,'data-low-next');}
 });
});
test('오늘 수업 안에서: 끝 화면의 큰 단추는 다음 ▶ 하나다',()=>{
 seeded([0,31],()=>{
  let next=0;const {w}=open({stamp:true,onNext:()=>{next++;},lesson:{rounds:1,minutes:7,startedAt:T0}});
  press(w,'data-low-start');press(w,'data-low-next');press(w,'data-low-next');press(w,/./);assert.equal(phase(w),'done');
  assert.deepEqual(stepNext(w).map(n=>n.props['data-lesson-next']),['low']);
  press(w,'data-lesson-next');assert.equal(next,1);
 });
});
