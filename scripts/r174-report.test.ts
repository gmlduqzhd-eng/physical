// 생활기록부 문장 초안: 기록에 없는 일은 쓰지 않고, 성취수준은 선생님이 고른 때에만 나간다.
import {renderHtml,textOf} from './render-for-test';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {createElement} from 'react';
import type {GameRoom,MissionButton,RoomGroup} from '../src/domain/types';
import * as drafts from '../src/application/neisGenerator';
import {buildClassReportCsv,buildComprehensiveReportText} from '../src/application/classReport';
import {withNextActivity} from '../src/domain/guidedMission';

const NOTICE='모둠 기록으로 만든 초안이에요. 학생별로 관찰한 내용으로 고쳐 쓰세요.';
const EMPTY='활동 기록이 없어요. 관찰한 내용을 적어 주세요.';
/** 보지 않은 행동이나 칭찬. 선생님이 고르기 전에는 하나도 나오면 안 된다. */
const JUDGING=/성실|끈기|노력|충실|적극|주도|모범|배려|협동|최선|철저|돋보|우수|기대|역할|전략|향상|기름|체득|존중/;
const GRADES=['1~2학년','3~4학년군','5~6학년군'] as const,DOMAINS=['all','exercise','sports','expression'] as const,LEVELS=['high','mid','low'] as const;
const group=(name:string,score=0,missions:string[]=[],defused=false):RoomGroup=>({id:`id-${name}`,group_name:name,score,completed_missions:missions,is_defused:defused}) as unknown as RoomGroup;
const room={name:'콩 주머니 옮기기',pin_code:'1234'} as unknown as GameRoom;
const mission=(id:string,name:string)=>({id,title:`${name} 활동 완료`,requires_approval:true}) as unknown as MissionButton;
/** 활동 하나만 하는 종목 교실의 미션 목록. */
const single=[mission('m1','콩 주머니 옮기기')];
const make=(groups:RoomGroup[],options:Partial<Parameters<typeof drafts.generateNeisGroupComments>[1]>={})=>drafts.generateNeisGroupComments(groups,{gradeGroup:'3~4학년군',domain:'all',missions:single,...options});
const one=(target:RoomGroup,options:Parameters<typeof make>[1]={})=>make([target],options)[0];

test('기록이 없는 모둠에는 문장을 지어내지 않는다',()=>{
 for(const target of [group('1모둠'),group('1모둠',-300),group('1모둠',Number.NaN),{...group('1모둠'),completed_missions:null} as unknown as RoomGroup])for(const gradeGroup of GRADES)for(const domain of DOMAINS){
  const item=one(target,{gradeGroup,domain});
  assert.equal(item.comment,'');assert.equal(item.hasRecord,false);assert.equal(item.level,null);assert.equal(item.charCount,0);
  assert.equal(drafts.emptyDraftText(item),EMPTY);assert.equal(drafts.draftOrBlank(item),`[빈칸] ${EMPTY}`);
 }
 assert.deepEqual(drafts.generateClassGeneralComment([group('1모둠'),group('2모둠')],single).lines,[]);
});
test('고르기 전 초안에는 기록에 남은 사실만 있고, 0개짜리 미션 수는 적지 않는다',()=>{
 assert.equal(one(group('1모둠',300)).comment,"'1모둠'에서 '콩 주머니 옮기기' 활동에 참여함.");
 assert.equal(one(group('불사조',0,['a','b','a'])).comment,"'불사조' 모둠에서 '콩 주머니 옮기기' 활동에 참여함. 모둠이 함께 미션 2개를 완료함.");
 assert.equal(one(group('1모둠',0,[],true)).comment,"'1모둠'에서 '콩 주머니 옮기기' 활동에 참여함. 모둠이 마지막 미션까지 마침.");
 for(const gradeGroup of GRADES)for(const domain of DOMAINS){const item=one(group('1모둠',300,['a']),{gradeGroup,domain});assert.doesNotMatch(item.comment,JUDGING);assert.deepEqual(item.standardCodes,[]);}
 assert.doesNotMatch(drafts.generateClassGeneralComment([group('1모둠',300,['a']),group('2모둠')],single).lines.join(' '),JUDGING);
});
test('성취수준은 점수나 등수로 정하지 않고, 선생님이 고른 모둠에만 그 문장이 붙는다',()=>{
 const groups=[group('1모둠',9000,['a','b','c'],true),group('2모둠',10),group('3모둠')];
 assert.deepEqual(make(groups).map(item=>item.level),[null,null,null]);
 assert.equal('evaluateLevel' in drafts,false);
 const picked=make(groups,{levels:{'id-3모둠':'high','id-1모둠':'low'}});
 assert.deepEqual(picked.map(item=>item.level),['low',null,'high']);assert.doesNotMatch(picked[1].comment,JUDGING);
 for(const gradeGroup of GRADES)for(const domain of DOMAINS){
  const texts=LEVELS.map(level=>one(group('3모둠'),{gradeGroup,domain,levels:{'id-3모둠':level}}).comment);
  assert.equal(new Set(texts).size,3,'상·중·하 문장이 서로 다르다');
  for(const text of texts){
   assert.ok(text.length>10);assert.doesNotMatch(text,/\d+(?:개|단계)|미션|완수|완료/,'기록이 없으면 골라도 미션 이야기를 하지 않는다');
   assert.doesNotMatch(text,/성실|끈기|충실|적극|주도|모범|철저|역할을|친구들|격려|포기하지|고난도/,'보지 않은 행동을 사실처럼 적지 않는다');
  }
 }
 const withRecord=one(group('1모둠',300,['a']),{levels:{'id-1모둠':'high'}}).comment;
 assert.ok(withRecord.startsWith("'1모둠'에서 '콩 주머니 옮기기' 활동에 참여함. 모둠이 함께 미션 1개를 완료함. "));
});
test('선생님이 고친 글은 점수·학년군·영역·수준·이름이 바뀌어도 그대로 쓴다',()=>{
 const edits={'id-1모둠':'공을 던지는 방법을 친구에게 설명함.'};
 for(const gradeGroup of GRADES)for(const domain of DOMAINS)for(const level of LEVELS)for(const score of [0,900])
  assert.equal(one(group('1모둠',score),{gradeGroup,domain,edits,levels:{'id-1모둠':level},names:{'id-1모둠':'가나다'}}).comment,edits['id-1모둠']);
 assert.equal(one(group('1모둠',10),{names:{'id-1모둠':' 가나다 '}}).comment,"가나다 학생은 '1모둠'에서 '콩 주머니 옮기기' 활동에 참여함.");
 const cleared=one(group('1모둠',10),{edits:{'id-1모둠':'  '}});assert.equal(cleared.comment,'');assert.doesNotMatch(drafts.draftOrBlank(cleared),/기록이 없/);
});
test('활동을 여러 개 한 방에서는 모둠이 마친 활동만 적는다',()=>{
 const missions=[mission('a','콩 주머니 옮기기'),mission('b','거울 단짝')];
 assert.match(one(group('1모둠',10,['b']),{missions}).comment,/^'1모둠'에서 '거울 단짝' 활동에 참여함\./);
 assert.equal(one(group('1모둠',10),{missions}).comment,"'1모둠'에서 신체활동에 참여함.");
 assert.match(one(group('1모둠',10,['a','b']),{missions}).comment,/'콩 주머니 옮기기', '거울 단짝' 활동에 참여함/);
});
/** 선생님이 가져가는 글 전부: 글 파일의 [2]·[3], 표, 창의 화면. */
async function everyDraft(gameRoom:GameRoom,groups:RoomGroup[],missions:MissionButton[]){
 const {ClassReportModal}=await import('../src/presentation/components/ClassReportModal');
 const file=buildComprehensiveReportText(gameRoom,groups,undefined,undefined,missions),screen=textOf(await renderHtml(createElement(ClassReportModal,{isOpen:true,onClose:()=>{},gameRoom,scores:groups,missions})));
 return {classLine:file.split('[2]')[1].match(/• (.+)/)![1],groupPart:file.split('[3]')[1],csv:buildClassReportCsv(groups,{missions}),screen};
}
test('수업방 이름은 활동 이름이 아니므로 문장에 적지 않는다',async()=>{
 const plain=['줄넘기 30번','훌라후프 돌리기'].map((title,i)=>({id:`p${i}`,title}) as unknown as MissionButton),groups=[group('1모둠',100,['p0','p1']),group('2모둠')];
 for(const name of ['오늘의 원정대 (12/24)','3학년 2반']){
  const out=await everyDraft({name,pin_code:'1234'} as unknown as GameRoom,groups,plain);
  assert.equal(out.classLine,'신체활동을 함.');
  for(const text of [out.groupPart,out.csv,out.screen]){assert.ok(text.includes("'1모둠'에서 신체활동에 참여함. 모둠이 함께 미션 2개를 완료함."));assert.ok(!text.includes(`'${name}'`),name);}
  // 방 이름이 달라도 활동 미션이 있으면 그 활동 이름을 적는다.
  const named=await everyDraft({name,pin_code:'1234'} as unknown as GameRoom,[group('1모둠',100)],single);
  assert.equal(named.classLine,"'콩 주머니 옮기기' 활동을 함.");
  for(const text of [named.groupPart,named.csv,named.screen])assert.ok(text.includes("'1모둠'에서 '콩 주머니 옮기기' 활동에 참여함."));
 }
 // 보통 미션과 섞여 있으면 점수만 보고 그 활동을 했다고 하지 않는다.
 assert.equal(one(group('1모둠',10,['p0']),{missions:[...plain,...single]}).comment,"'1모둠'에서 신체활동에 참여함. 모둠이 함께 미션 1개를 완료함.");
});
test('우리 반 활동 기록에도 한 모둠이라도 마친 활동만 적는다',async()=>{
 const next=withNextActivity('신호 대장','신호 대장',[{...mission('first-one','신호 대장'),gameType:'red_green'} as MissionButton],{type:'target',name:'콩주머니 표적 던지기'},'second-one');
 assert.ok('buttons' in next);const missions=next.buttons;assert.equal(missions.length,2);
 const line=async(groups:RoomGroup[])=>(await everyDraft(room,groups,missions)).classLine;
 assert.equal(await line([group('1모둠',10,['first-one']),group('2모둠',10,['first-one'])]),"'신호 대장' 활동을 함.");
 assert.equal(await line([group('1모둠',10,['first-one']),group('2모둠',10,['second-one'])]),"'신호 대장', '콩주머니 표적 던지기' 활동을 함.");
 assert.equal(await line([group('1모둠',10),group('2모둠')]),'신체활동을 함.','점수만 있으면 어느 활동인지 모른다');
});
test('복사·표·글 파일은 초안 알림으로 시작하고, 등수가 없고, 빈칸은 빈칸이라고 적는다',()=>{
 const groups=[group('10모둠',900,['a']),group('2모둠',500),group('1모둠')],options={'id-2모둠':'mid'} as const;
 const items=make(groups,{levels:options});
 assert.deepEqual(items.map(item=>item.groupName),['1모둠','2모둠','10모둠'],'점수 순서로 놓으면 등수가 드러난다');
 const copied=drafts.withDraftNotice(drafts.draftListText(items)),csv=buildClassReportCsv(groups,{finalizedComments:items}),file=buildComprehensiveReportText(room,groups);
 assert.ok(copied.startsWith(NOTICE));assert.ok(csv.startsWith(`\uFEFF"${NOTICE}"\r\n`));assert.ok(file.startsWith(NOTICE));
 const fileDrafts=file.split('[3]')[1];assert.ok(fileDrafts.includes(NOTICE));
 for(const text of [copied,csv,fileDrafts]){assert.doesNotMatch(text,/\d위|순위|🥇|함께했어요/);assert.ok(text.includes(`[빈칸] ${EMPTY}`));}
 assert.deepEqual(copied.match(/성취수준 [상중하]/g),['성취수준 중']);assert.doesNotMatch(fileDrafts,/성취수준/);
 const rows=csv.split('\r\n').slice(1),column=rows[0].split(',').findIndex(cell=>cell.includes('성취수준'));
 assert.deepEqual(rows.slice(1).map(row=>row.split(',')[column]),['""','"중"','""']);
});
test('글 파일에도 창에서 고른 수준·적은 이름·고친 문장이 그대로 들어간다',async()=>{
 const {draftComments,keepDraft,keptDraft}=await import('../src/application/reportDraft');
 const {ClassReportModal}=await import('../src/presentation/components/ClassReportModal');
 const before=keptDraft(),groups=[group('1모둠',300,['m1']),group('2모둠',10),group('3모둠',10)];
 const file=()=>buildComprehensiveReportText(room,groups,undefined,undefined,single,draftComments(groups,single)).split('[3]')[1];
 try{
  assert.equal(file(),buildComprehensiveReportText(room,groups,undefined,undefined,single).split('[3]')[1],'아무것도 고르지 않았으면 처음 초안');
  keepDraft({...before,grade:'5~6학년군',domain:'sports',levels:{'id-1모둠':'high'},names:{'id-1모둠':'가나다'},edits:{'id-2모둠':'공을 굴리는 방향을 정함.','id-3모둠':' '}});
  const text=file(),csv=buildClassReportCsv(groups,{finalizedComments:draftComments(groups,single)}),screen=textOf(await renderHtml(createElement(ClassReportModal,{isOpen:true,onClose:()=>{},gameRoom:room,scores:groups,missions:single})));
  for(const part of ["가나다 학생은 '1모둠'에서 '콩 주머니 옮기기' 활동에 참여함. 모둠이 함께 미션 1개를 완료함. 게임 전략을 알고 상황에 맞게 활용하는 능력이 돋보임.",'공을 굴리는 방향을 정함.'])for(const out of [text,csv,screen])assert.ok(out.includes(part),part);
  assert.match(text,/▶ 가나다 \(1모둠\) · 성취수준 상\n/);assert.match(text,/▶ 3모둠\n\[빈칸\] 적은 글이 없어요/);assert.ok(text.includes(NOTICE));
 }finally{keepDraft(before);}
 // 관리자 화면의 글 파일 단추가 그 목록을 넘긴다. 이름이 들어 있으므로 저장소에는 쓰지 않는다.
 assert.match(readFileSync('src/presentation/AdminControlPanel.tsx','utf8'),/buildComprehensiveReportText\([^\n]*draftComments\(roomGroups, missions\)\)/);
 assert.doesNotMatch(readFileSync('src/application/reportDraft.ts','utf8'),/(?:local|session)Storage|writeStorage/);
});
test('창을 처음 열면 모든 모둠이 고르기 전이고, 알림과 빈칸 안내가 보인다',async()=>{
 const {ClassReportModal}=await import('../src/presentation/components/ClassReportModal');
 const html=await renderHtml(createElement(ClassReportModal,{isOpen:true,onClose:()=>{},gameRoom:room,scores:[group('1모둠'),group('2모둠',900,['a'])]})),text=textOf(html);
 assert.ok(text.includes('생활기록부 문장 초안'));assert.ok(text.includes(NOTICE));assert.ok(text.includes(EMPTY));
 assert.equal((html.match(/aria-pressed="true"[^>]*>고르기 전</g)??[]).length,2);assert.doesNotMatch(html,/aria-pressed="true"[^>]*>[상중하]</);
 assert.doesNotMatch(text,/\d위|자동 완성|세특/);
});
test('화면이 자동으로 완성해 준다고 약속하지 않고, 고친 글은 물어보기 전에 지우지 않는다',()=>{
 const walk=(dir:string):string[]=>readdirSync(dir).flatMap(name=>{const path=join(dir,name);return statSync(path).isDirectory()?walk(path):/\.tsx?$/.test(name)?[path]:[];});
 for(const path of walk('src'))assert.doesNotMatch(readFileSync(path,'utf8'),/세특|NEIS[^\n<]*자동 완성/,path);
 const modal=readFileSync('src/presentation/components/ClassReportModal.tsx','utf8');
 assert.equal((modal.match(/without\(before\.edits/g)??[]).length,1);assert.match(modal,/if \(!window\.confirm\([^\n]+\)\) return;\n\s+patchDraft\(before => \(\{ edits: without\(before\.edits/);
 assert.match(modal,/useEffect\(\(\) => \{ keepDraft\(draft\); \}, \[draft\]\)/,'고칠 때마다 창 밖에 남긴다');assert.match(modal,/useState\(keptDraft\)/,'결과 화면으로 바뀌어 창이 새로 만들어져도 고친 글이 남는다');
 // 학생 이름이 들어갈 수 있는 글이라 저장소에 남기지 않는다.
 assert.doesNotMatch(modal,/(?:local|session)Storage|writeStorage/);
 for(const path of ['src/presentation/ScoreBoard.tsx','src/presentation/AdminControlPanel.tsx'])for(const use of readFileSync(path,'utf8').match(/<ClassReportModal[\s\S]*?\/>/g)??[])assert.match(use,/missions=\{/,path);
});
