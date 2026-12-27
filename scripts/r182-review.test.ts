// round 182: 새 놀이 다섯 가지를 따로 검토해 고친 것들이 돌아가지 않게 붙잡는다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {isEmptyBackup} from '../src/domain/cloudSync';
import {GAMES} from '../src/domain/gamesData';
import {finishLine} from '../src/presentation/activityDetail';
import {signatureLessonMeta,getSignatureGame} from '../src/domain/signatureGames';
import {LAWS,secretLaw} from '../src/domain/signature/sig-secret-law';
import {ASK_NEXT} from '../src/domain/signature/sig-boss-hidden';
import {bossRaid} from '../src/domain/signature/sig-boss-raid';
import {NAME_FRONTS} from '../src/domain/animalInvent';
import {WRONG_SPOTS} from '../src/domain/lowWrong';
import {LOW_PLAY_BY_ID} from '../src/domain/lowPlays';
import {START_PICTURES} from '../src/domain/startPictures';

test('비밀 법칙 탐정: 카드의 끝나는 말과 기기 없이 하는 방법이 이 놀이에 맞다',()=>{
 const g=GAMES.find(x=>x.type==='sig-secret-law')!;
 assert.doesNotMatch(finishLine(g),/마당|마지막 승부/);assert.match(finishLine(g),/탐정 모둠을 바꿔 가며/);
 const meta=signatureLessonMeta(getSignatureGame('sig-secret-law')!);
 assert.doesNotMatch(meta.noDeviceAlternative,/화면|TV/,'기기가 없는데 화면을 보라고 하지 않는다');assert.match(meta.noDeviceAlternative,/칠판/);
});

test('비밀 법칙 탐정: 규칙과 법칙이 서로 어긋나지 않고, 책상 사이에서 걱정되는 법칙이 없다',()=>{
 const all=[...secretLaw.rules,...(secretLaw.safetyTips??[])].join(' ');
 assert.doesNotMatch(all,/제자리에서 움직여요|제자리에서 걸어서만/,'걷는 법칙이 있으므로 제자리라고 하지 않는다');
 assert.match(all,/천천히 걸/);
 for(const l of LAWS){assert.doesNotMatch(l.text,/크게 걸어요|앞으로 쭉 뻗/,l.text);assert.doesNotMatch(l.text,/어깨보다 낮게/,'평소 모습과 같아 볼 것이 없는 법칙');}
 assert.equal(new Set(LAWS.map(l=>l.id)).size,LAWS.length);
});

test('비밀 법칙 탐정: 맞히던 도중에 시간이 다 되면 결과에 그 판의 법칙도 나온다',()=>{
 const src=readFileSync(new URL('../src/presentation/components/minigames/signature/modules/sig-secret-law.tsx',import.meta.url),'utf8');
 assert.match(src,/game\.step==='move'\?currentLaw\(state\.seed,game\):null/);assert.match(src,/data-law-open/);assert.match(src,/시간이 다 됐어요/);
});

test('보스전 쉬는 신호: 놀이 화면의 말(동작)로 묻고, 버티기와 흉내 내기를 한꺼번에 시키지 않는다',()=>{
 assert.doesNotMatch(ASK_NEXT,/약점/);assert.match(ASK_NEXT,/작게 흉내/);
 const src=readFileSync(new URL('../src/domain/signature/sig-boss-raid.ts',import.meta.url),'utf8');
 const shield=src.split('\n').find(l=>l.includes("text:'방패 자세!'"))!;
 assert.doesNotMatch(shield,/ASK_NEXT|흉내|몸으로/);assert.match(shield,/속으로 골라요/);
 assert.ok(bossRaid.demo.every(f=>!/약점을 몸으로/.test(f.caption)));
});

test('수업 막대 아래 낮은 화면(720p): 신호 칸 글이 넘치지 않게 여백을 줄이고 꾸밈 그림 글자를 뺀다',()=>{
 const css=readFileSync(new URL('../src/presentation/components/fun/fun.css',import.meta.url),'utf8');
 assert.match(css,/@media \(max-height:820px\)\{body:has\(\.today-bar\) \.fun-signal\{padding-block:8px\}body:has\(\.today-bar\) \.fun-signal-text>\.fun-signal-icon\{display:none\}\}/);
});

test('동물만 지은 기기도 빈 기기가 아니다: 계정 기록을 가져와 덮지 않게',()=>{
 const base={id:'a',name:'1반',progress:{plays:[],votes:[],reasons:[]},journey:[]};
 assert.equal(isEmptyBackup({classes:[base]} as never),true);
 assert.equal(isEmptyBackup({classes:[{...base,animals:[{name:'som-mongi'}]}]} as never),false);
});

test('우리 반 동물 발명: 이름 조각에 몸집을 가리키는 말(콩)이 없다',()=>{
 assert.ok(!NAME_FRONTS.some(([,t])=>t==='콩'));assert.equal(NAME_FRONTS.length,8);
});

test('물방울이 이상해: 앞 장면과 같은 동작인 틀린 곳은 그림 글자로 구분된다',()=>{
 for(const id of ['hands-no-back','teeth-one-spot'])assert.equal(WRONG_SPOTS.find(s=>s.id===id)!.emoji,'🙅',id);
});

test('자는 곰: 첫 안전 글과 자리 그림이 화면이 보이게 걷도록 한다(등 돌리면 곰이 깬 것을 못 본다)',()=>{
 assert.match(LOW_PLAY_BY_ID.get('low-animal-bear')!.safety[0],/화면이 보이게 제자리에서 걸어요/);
 assert.match(START_PICTURES['low-animal-bear'].line,/^화면을 보며 걸어요/);
 assert.doesNotMatch(START_PICTURES['low-story-invent'].line,/책상/,'운동장 계획에도 들어가므로 책상이라고 하지 않는다');
});
