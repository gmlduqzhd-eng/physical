import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {koreanError} from '../src/domain/koreanError';

const FALLBACK='연결하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.';
test('브라우저나 서버가 만든 영어 오류는 화면에 그대로 보이지 않는다',()=>{
 for(const cause of [new TypeError('Failed to fetch'),new TypeError('Load failed'),new SyntaxError('Unexpected token < in JSON at position 0'),new Error(''),{message:'수업'},'수업',null,undefined]) assert.equal(koreanError(cause,FALLBACK),FALLBACK,String(cause));
});
test('우리가 쓴 한국어 안내는 그대로 보인다',()=>{
 const known='모둠 비밀번호가 맞지 않거나 끝난 수업이에요.';
 assert.equal(koreanError(new Error(known),FALLBACK),known);
 assert.equal(koreanError(new Error('Google 로그인 창을 열지 못했습니다.'),FALLBACK),'Google 로그인 창을 열지 못했습니다.');
});
test('화면 파일은 오류 문장을 거르지 않고 내보내지 않는다',()=>{
 const files=(dir:string):string[]=>readdirSync(dir).flatMap(name=>{const path=join(dir,name);return statSync(path).isDirectory()?files(path):/\.tsx$/.test(name)?[path]:[];});
 const raw=files('src/presentation').filter(path=>/set(?:Error|Message)\(\s*(?:\w+ instanceof Error\s*\?\s*)?(?:e|err|error|cause)\.message/.test(readFileSync(path,'utf8')));
 assert.deepEqual(raw,[]);
 // 수업방 화면들은 모두 classroomError를 거친다.
 assert.match(readFileSync('src/data/classroomRepository.ts','utf8'),/classroomError = [^;]*koreanError\(error, fallback\)/);
});
