import {z} from 'zod';
import {parsePlayRecipe,playRecipeHash,playRecipeSchema} from './playRecipes.js';
/**
 * 활동 번호 규칙은 여기 한 곳에만 둔다. talchum_korea처럼 밑줄이 든 번호도 있어서 -와 _를 모두 받는다.
 * 빗금·공백·대문자·점은 받지 않는다(주소에 그대로 실리는 값이라서).
 */
export const ACTIVITY_ID=/^[a-z0-9_-]{1,80}$/;
// Explicit enum allowlist. No AI draft, notes, counts, room, student or auth data.
export const publicLessonSchema=z.object({v:z.literal(1),activityId:z.string().regex(ACTIVITY_ID),grade:z.enum(['1~2학년','3~4학년군','5~6학년군']),goal:z.enum(['협동과 소통','기본 움직임','체력 기르기','전략과 문제 해결','리듬과 표현','즐거운 참여']),place:z.enum(['교실','체육관','운동장','다목적실','좁은 실내 공간']),device:z.enum(['스마트폰','태블릿 PC','데스크톱 PC']),minutes:z.number().int().min(15).max(90)}).strict();
export type PublicLessonTransfer=z.infer<typeof publicLessonSchema>;
export function lessonTransferLink(origin:string,input:PublicLessonTransfer){const data=publicLessonSchema.parse(input);return `${origin}/teacher/setup#lesson=${encodeURIComponent(JSON.stringify(data))}`;}
/** 화면을 그리는 중에 쓰는 주소. 만들 수 없으면 오류 대신 null을 준다(그 단추만 숨기고 초안은 지킨다). */
export function lessonTransferLinkOrNull(origin:string,input:unknown){const data=publicLessonSchema.safeParse(input);return data.success?lessonTransferLink(origin,data.data):null;}
export function parseLessonTransfer(hash:string){try{if(!hash.startsWith('#lesson=')||hash.length>2500)return null;const parsed=publicLessonSchema.safeParse(JSON.parse(decodeURIComponent(hash.slice(8))));return parsed.success?parsed.data:null;}catch{return null;}}
const returnKey='physical_teacher_public_setup_v1';
// Fixed teacher screens only, so a login can return to where the teacher was. Never an arbitrary URL.
const teacherPath=/^\/teacher\/(setup|manage|members|room\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
const returnSchema=z.object({expiresAt:z.number().finite(),lesson:publicLessonSchema.nullable(),recipe:playRecipeSchema.nullable().default(null),packageMinutes:z.union([z.literal(10),z.literal(20),z.literal(40)]).nullable(),game:z.string().regex(ACTIVITY_ID).nullable(),path:z.string().regex(teacherPath).nullable().optional()}).strict();
// Preserve public setup only across an explicit Google login, for ten minutes.
// Auth tokens and arbitrary return URLs are never accepted in this record.
export function savePublicSetupReturn(){
 try{sessionStorage.removeItem(returnKey);if(!teacherPath.test(location.pathname))return;const setup=location.pathname==='/teacher/setup';
  const params=new URLSearchParams(location.search),n=Number(params.get('package')),game=params.get('game');
  const data=returnSchema.parse({expiresAt:Date.now()+600000,lesson:setup?parseLessonTransfer(location.hash):null,recipe:setup?parsePlayRecipe(location.hash):null,packageMinutes:setup&&[10,20,40].includes(n)?n:null,game:setup&&game&&ACTIVITY_ID.test(game)?game:null,path:location.pathname});
  sessionStorage.setItem(returnKey,JSON.stringify(data));
 }catch{/* No public condition persistence when browser storage is unavailable. */}
}
export function takePublicSetupReturn(){
 try{const raw=sessionStorage.getItem(returnKey);sessionStorage.removeItem(returnKey);if(!raw||raw.length>4000)return null;const r=returnSchema.safeParse(JSON.parse(raw));if(!r.success||r.data.expiresAt<Date.now()||r.data.expiresAt>Date.now()+600000)return null;
  const {lesson,recipe,packageMinutes,game,path}=r.data;if(recipe)return '/teacher/setup'+playRecipeHash(recipe);if(lesson)return lessonTransferLink(location.origin,lesson).replace(location.origin,'');
  const params=new URLSearchParams();if(packageMinutes)params.set('package',String(packageMinutes));if(game)params.set('game',game);const query=params.toString();return query?'/teacher/setup?'+query:path??null;
 }catch{return null;}
}
/**
 * 로그인 뒤 돌아갈 곳. setup은 위의 준비 조건, back은 로그인 전에 보던 주소(둘 다 이 사이트 안의 주소로 이미 확인한 값)다.
 * setup에 조건이 없으면 같은 화면의 back을 쓴다: 그래야 ?reuse=1·?resume=1이나 여기서 모르는 값이 사라지지 않는다.
 */
export function teacherLoginTarget(setup:string|null,back:string|null){
 if(setup&&back&&back.split('?')[0]===setup)return back;
 return setup??back??'/teacher';
}
