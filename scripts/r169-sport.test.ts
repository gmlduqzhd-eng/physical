import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {EMPTY_PROGRESS,addPlay,archiveCandidates,classBadges,featuredCandidates,isSportRecord,mapView,mergeProgress,parseProgress,reactionRows,setVote,shareSummary,sportRecordId,totalPlays,type ClassProgress} from '../src/domain/classProgress';
import {SPORT_RECORD_DOMAIN,openedSportPlay,sportRecordName} from '../src/domain/classProgressSport';
import {SPORT_EVENTS} from '../src/domain/sportsClassroom';
import {GAMES} from '../src/domain/gamesData';
import {isFeatured} from '../src/domain/featuredGames';
import {buildTermSummary,termMeta,termRows} from '../src/domain/termSummary';
import {backupSummary,buildBackup,parseBackup} from '../src/domain/classBackup';
import {EMPTY_ROSTER} from '../src/domain/classRoster';
import {stampView} from '../src/domain/lowStamps';
import {doneSet} from '../src/application/doneActivities';
import {SCREEN} from '../src/domain/glossary';
import {statsRequest} from '../src/application/activityStats';
import {recordPlay,readProgress} from '../src/application/classProgressStore';

const read=(p:string)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
const T=Date.UTC(2026,10,2,1,0);
const nameOf=(id:string)=>sportRecordName(id)??id;
const domainOf=(id:string)=>isSportRecord(id)?SPORT_RECORD_DOMAIN:undefined;

test('종목 기록 번호는 놀이 번호와 겹치지 않고, 28개 종목 모두 제 이름이 나온다',()=>{
 const games=new Set(GAMES.map(g=>g.type));
 for(const e of SPORT_EVENTS){const id=sportRecordId(e.id);assert(!games.has(id));assert.equal(sportRecordName(id),`${e.icon} 종목 · ${e.name}`);assert.equal(parseProgress({plays:[{id,at:T,play:'p1'}]}).plays[0].id,id);}
 assert.match(sportRecordName('sport:basketball')!,/종목 · 농구$/);
 assert.equal(sportRecordName('sport:없는종목'),'종목 교실');assert.equal(sportRecordName('phone-play-010'),undefined);
 for(const g of GAMES)assert(!isSportRecord(g.type),g.type);
});

test('같은 수업을 두 번 눌러도 한 판, 발자국은 한 칸, 저장 모양은 예전과 같다',()=>{
 let p:ClassProgress=addPlay(EMPTY_PROGRESS,'sport:basketball',T,'lesson-1');p=addPlay(p,'sport:basketball',T+50,'lesson-1');
 assert.equal(totalPlays(p),1);assert.equal(mapView(p).opened,1);
 assert.deepEqual(p.plays,[{id:'sport:basketball',at:T,play:'lesson-1'}]);
 assert.deepEqual(parseProgress(JSON.parse(JSON.stringify(p))),{version:2,plays:p.plays,votes:[],reasons:[]});
 assert.equal(totalPlays(mergeProgress(p,p)),1);
 assert(classBadges(p).find(b=>b.id==='plays-1')!.earned);
});

test('종목 기록은 추천 활동 후보·해 봤어요 놀이·1~2학년 도장판에 끼어들지 않는다',()=>{
 let p:ClassProgress=EMPTY_PROGRESS;
 for(let i=0;i<8;i++){p=addPlay(p,'sport:soccer',T+i*1000,`s${i}`);p=setVote(p,'sport:soccer','up',T+i*1000+1,`s${i}`);}
 const rows=reactionRows(p);
 assert.deepEqual(featuredCandidates(rows,isFeatured),[]);assert.deepEqual(archiveCandidates(rows,isFeatured),[]);
 assert.equal(stampView(p).total,0);
 const done=doneSet(p.plays.map(x=>x.id),{});assert(!GAMES.some(g=>done.has(g.type)));
});

test('학기 정리와 공유 요약·보관 파일에 종목 이름과 기록이 그대로 남는다',()=>{
 const p=addPlay(addPlay(EMPTY_PROGRESS,'sport:basketball',T,'a'),'phone-play-010',T+1000,'b');
 const s=buildTermSummary(p,[],domainOf);
 assert(termRows(s,nameOf,domainOf).some(r=>r[0]==='🏀 종목 · 농구'&&r[1]==='종목 교실'&&r[2]===1));
 assert(termMeta(s,'우리 반',nameOf).some(([k,v])=>k==='영역별'&&v.includes('종목 교실 1판')));
 assert(shareSummary(p,nameOf).includes('종목 · 농구: 1판'));
 const file=buildBackup(EMPTY_ROSTER,()=>({progress:p,journey:[],series:{}}),new Date(T).toISOString());
 const back=parseBackup(JSON.parse(JSON.stringify(file)));assert(back);
 assert.deepEqual([...back!.data.values()][0].progress.plays,p.plays);assert.match(backupSummary(back!),/2판/);
});

test('이미 기록한 수업은 같은 날 같은 차시일 때만 이어지고, 이상한 값은 버린다',()=>{
 const raw={day:'2026-11-02',plays:{'badminton/2':'abc','soccer':'def'}};
 assert.equal(openedSportPlay(raw,'badminton/2','2026-11-02'),'abc');assert.equal(openedSportPlay(raw,'soccer','2026-11-02'),'def','다른 종목을 기록해도 앞 종목의 판이 남는다');
 for(const [l,d] of [['badminton/3','2026-11-02'],['badminton','2026-11-02'],['badminton/2','2026-11-03']])assert.equal(openedSportPlay(raw,l,d),null);
 for(const bad of [null,3,'x',[],{...raw,plays:null},{...raw,plays:['abc']},{...raw,plays:{'badminton/2':7}},{...raw,plays:{'badminton/2':''}},{...raw,plays:{'badminton/2':'x'.repeat(65)}}])assert.equal(openedSportPlay(bad,'badminton/2','2026-11-02'),null);
});

test('종목 기록은 익명 횟수로도 서버에 보내지 않고, recordPlay의 예전 쓰임은 그대로다',()=>{
 assert.equal(statsRequest('sport:basketball','https://abc.supabase.co','k'),null);
 for(const e of SPORT_EVENTS)assert.equal(statsRequest(sportRecordId(e.id),'https://abc.supabase.co','k'),null);
 assert(statsRequest('phone-play-010','https://abc.supabase.co','k'));
 recordPlay('phone-play-010');recordPlay('sport:archery',T,'once');recordPlay('sport:archery',T+1,'once');
 const plays=readProgress().plays;assert.equal(plays.filter(x=>x.id==='phone-play-010').length,1);assert.equal(plays.filter(x=>x.id==='sport:archery').length,1);
});

test('종목 수업: 시상·돌아보기에서만 직접 눌러 기록한다',()=>{
 const src=read('src/presentation/SportsClassroom.tsx');
 assert.equal(src.match(/recordPlay\(/g)!.length,1);assert.equal(src.match(/<SportRecord /g)!.length,2);
 assert(src.indexOf('<SportRecord ')>src.indexOf("{id==='award'&&"));
 assert.match(src,/이 수업 기록하기/);assert.match(src,/data-sport-record-again/);assert.equal(openedSportPlay({day:'2026-11-02',plays:{}},'constructor','2026-11-02'),null);
});

test('경기 단계와 수업 화면: 겹치던 팀 규칙을 나누고, 시계와 점수를 나란히 둔다',()=>{
 const css=read('src/presentation/SportsClassroom.css'),src=read('src/presentation/SportsClassroom.tsx');
 assert.equal(css.match(/^\.sports-teams\{/gm)!.length,1);assert.match(src,/className="sports-team-count"/);assert.match(src,/className="sports-match" data-teams=/);
 assert.match(css,/@media\(min-width:900px\)\{\s*\.sports-match\{grid-template-columns:/);
 assert.match(read('src/presentation/ClassScreenPage.css'),/\.class-screen-side\{gap:10px;position:sticky/);
});

test('두 지도 이름: 저절로 차는 쪽은 활동 발자국, 직접 찍는 쪽은 수업 도장 지도(서로 겹치지 않는다)',()=>{
 assert.equal(SCREEN.journey,'수업 도장 지도');assert.doesNotMatch(SCREEN.journey,/발자국/);assert.doesNotMatch(SCREEN.records,/도장|발자국/);
 const page=read('src/presentation/ClassProgressPage.tsx'),journey=read('src/presentation/ClassJourney.tsx');
 for(const f of ['TodayLesson.tsx','components/ClassFeedbackSlot.tsx','components/fun/ResultCeremony.tsx'])assert(!read(`src/presentation/${f}`).match(/원정 지도|SCREEN\.journey/),f);
 assert(!page.includes('원정 지도'));assert.match(page,/활동을 기록하면 저절로 한 칸씩 차요/);assert.match(page,/도장을 직접 찍는 지도는 <Link to="\/journey">\{SCREEN\.journey\}<\/Link>/);
 assert.match(journey,/선생님이 직접 도장을 찍어요/);assert.match(journey,/to="\/class-progress\?tab=map">활동 발자국/);
});
