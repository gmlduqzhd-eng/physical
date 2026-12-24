/**
 * 우리 선생님 목소리: 선생님이 녹음한 짧은 말(voiceLines.ts)을 이 기기에만 두고, 음성 안내가 그 말을 할 때 대신 낸다.
 *
 * - 소리는 IndexedDB('physical-teacher-voice')에만 있다. 서버·계정·보관 파일로 보내지 않는다.
 * - 녹음이 있는지는 작은 표시(TEACHER_VOICE_FLAG)로 먼저 본다. 없으면 앱을 켤 때 아무 일도 하지 않는다.
 * - 읽을 말 전체가 녹음한 말과 같을 때만 쓴다(voiceLineId). 한 문장 안에 두 목소리를 섞지 않는다.
 * - '기기 정보 지우기'를 하면 함께 지운다. 지우다 막히면 표시(TEACHER_VOICE_CLEARING)를 남겨, 다음에 읽거나 저장하기 전에 먼저 비운다.
 * 마이크·다듬기·파일은 녹음 화면에서만 쓰므로 teacherVoiceClip.ts에 따로 둔다(첫 화면이 무거워지지 않게).
 */
import {useSyncExternalStore} from 'react';
import {isRecord,readStorage,removeStorage,writeStorage} from './browserStorage';
import {decodeSound} from './soundEffects';
import {VOICE_LINES,voiceLineId,voiceLineKey,type VoiceLineId} from './voiceLines';

export const TEACHER_VOICE_FLAG='physical_teacher_voice_v1';
export const TEACHER_VOICE_DB='physical-teacher-voice';
/** 녹음을 지우는 중이라는 표시. 다 지우면 없앤다. 다른 탭은 이 표시가 생긴 것을 보고 들고 있던 녹음을 버린다. */
export const TEACHER_VOICE_CLEARING='physical_teacher_voice_clearing_v1';
const STORE='clips';

/** 녹음 한 마디. text는 녹음할 때의 글: 나중에 앱의 글이 바뀌면 다른 말을 내지 않게 쓰지 않는다. */
export interface VoiceClip {id:VoiceLineId;text:string;wav:ArrayBuffer}
export interface TeacherVoiceState {
 /** 녹음을 쓸지(전체 스위치). */ on:boolean;
 /** 지금 낼 수 있는 녹음. */ ids:ReadonlySet<VoiceLineId>;
 /** 저장 자리를 읽어 봤는지. blocked: 이 창에서는 저장할 수 없다(비밀 창 등). */ storage:'unknown'|'ready'|'blocked';
 /** 녹음을 통째로 버린 횟수. 바뀌면 화면도 들고 있던 녹음(되돌리기·가져오려던 파일)을 버린다. */ wiped:number;
 /** 브라우저가 스스로 지운 것으로 보이는 녹음 수(표시는 있는데 저장 자리가 비었다). */ lost:number;
}

/* ── 표시 ── */
export interface VoiceFlag {on:boolean;count:number;rev:string}
export function parseVoiceFlag(raw:string|null|undefined):VoiceFlag|null{
 try{
  const v=JSON.parse(raw??'null') as unknown;
  if(!isRecord(v)||typeof v.count!=='number'||!Number.isInteger(v.count)||v.count<1)return null;
  return {on:v.on!==false,count:v.count,rev:typeof v.rev==='string'?v.rev:''};
 }catch{return null;}
}
const readFlag=()=>parseVoiceFlag(readStorage(TEACHER_VOICE_FLAG));
let rev='';
/** 녹음이 바뀌었다고 적는다. rev가 바뀌면 다른 탭이 녹음을 다시 읽는다. */
function writeFlag(){
 if(!buffers.size){rev='';removeStorage(TEACHER_VOICE_FLAG);return;}
 rev=`${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
 writeStorage(TEACHER_VOICE_FLAG,JSON.stringify({on:state.on,count:buffers.size,rev} satisfies VoiceFlag));
}

/* ── 저장 자리 ── */
/** 어떤 브라우저는 IndexedDB를 열다가 답을 주지 않는다. 화면이 멈춘 채 남지 않게 한다. */
const OPEN_WAIT_MS=6000;
const openDb=()=>new Promise<IDBDatabase>((done,fail)=>{
 if(typeof indexedDB==='undefined'){fail(new Error('no indexedDB'));return;}
 let late=false;
 const timer=setTimeout(()=>{late=true;fail(new Error('timeout'));},OPEN_WAIT_MS);
 const request=indexedDB.open(TEACHER_VOICE_DB,1);
 request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(STORE))request.result.createObjectStore(STORE,{keyPath:'id'});};
 request.onsuccess=()=>{clearTimeout(timer);if(late)request.result.close();else done(request.result);};
 request.onerror=()=>{clearTimeout(timer);fail(request.error);};
});
/** 한 번에 모두 되거나 하나도 안 된다(중간에 자리가 모자라면 모두 되돌아간다). 디스크에 다 쓴 뒤에 끝난다. */
async function transact<T=void>(mode:IDBTransactionMode,work:(store:IDBObjectStore)=>IDBRequest<T>|void):Promise<T>{
 const db=await openDb();
 try{
  return await new Promise<T>((done,fail)=>{
   const tx=db.transaction(STORE,mode);
   tx.onabort=()=>fail(tx.error??new Error('aborted'));
   // 여럿을 넣다가 하나가 바로 거절되면 앞에 넣은 것도 되돌린다.
   try{const request=work(tx.objectStore(STORE));tx.oncomplete=()=>done(request?request.result:undefined as T);}
   catch(error){fail(error);tx.abort();}
  });
 }finally{db.close();}
}
const usable=(row:unknown):row is VoiceClip=>isRecord(row)&&typeof row.id==='string'&&Object.hasOwn(VOICE_LINES,row.id)&&typeof row.text==='string'
 &&voiceLineKey(row.text)===voiceLineKey(VOICE_LINES[row.id as VoiceLineId])&&row.wav instanceof ArrayBuffer;
const storedRows=()=>transact<unknown[]>('readonly',store=>store.getAll());
/** 저장된 녹음 원본(파일로 저장할 때와 되돌리기에 쓴다). */
export const storedClips=async():Promise<VoiceClip[]>=>(await storedRows()).filter(usable);
/** 저장 자리를 통째로 없앤다(안을 비우지 못할 때). 다른 탭이 잡고 있으면 놓을 때까지 기다린다. */
const dropDb=()=>new Promise<void>((done,fail)=>{
 const timer=setTimeout(()=>fail(new Error('timeout')),OPEN_WAIT_MS),end=(finish:()=>void)=>()=>{clearTimeout(timer);finish();};
 try{const request=indexedDB.deleteDatabase(TEACHER_VOICE_DB);request.onsuccess=end(done);request.onerror=end(()=>fail(request.error));}catch(error){end(()=>fail(error))();}
});
/** 지우지 못한 녹음이 남아 있을 수 있다. */
let mayRemain=false;
/** 저장 자리를 비운다. 정말로 비웠을 때만 '지우는 중' 표시를 없앤다. */
async function emptyStore(){
 await transact('readwrite',store=>{store.clear();}).catch(dropDb);
 mayRemain=false;removeStorage(TEACHER_VOICE_CLEARING);
}
/** 지난번에 다 지우지 못했으면 먼저 비운다(지우기로 한 녹음이 되살아나지 않게). */
const finishClearing=async()=>{if(readStorage(TEACHER_VOICE_CLEARING)!==null)await emptyStore();};

/* ── 상태 ── */
let buffers=new Map<VoiceLineId,AudioBuffer>();
let state:TeacherVoiceState={on:true,ids:new Set(),storage:'unknown',wiped:0,lost:0};
const listeners=new Set<()=>void>();
const find=(text:string)=>{const id=voiceLineId(text);return id?buffers.get(id)??null:null;};
let attached=false;
function publish(change:Partial<TeacherVoiceState>={}){
 state={...state,...change,ids:new Set(buffers.keys())};
 listeners.forEach(l=>l());
 const use=state.on&&buffers.size>0;
 if(use===attached)return;
 attached=use;
 // 음성 안내기는 쓸 일이 있을 때만 받는다. 못 받으면 원래 목소리로 읽는다.
 void import('./useTvVoice').then(m=>m.setTeacherRecordings(attached?find:null)).catch(()=>{attached=false;});
}
export const getTeacherVoice=()=>state;
/** 미리 듣기에 쓰는 소리. */
export const teacherVoiceBuffer=(id:VoiceLineId)=>buffers.get(id)??null;

/** 저장·지우기·읽기는 차례로 한다. 그 사이 '기기 정보 지우기'가 오면(epoch) 앞의 일은 결과를 버린다. */
let epoch=0,queue:Promise<unknown>=Promise.resolve();
const inTurn=<T,>(job:(live:()=>boolean)=>Promise<T>):Promise<T>=>{
 const mine=epoch,p=queue.then(()=>job(()=>mine===epoch));
 queue=p.catch(()=>{});
 return p;
};
const load=()=>inTurn(async live=>{
 let raw:unknown[];
 try{await finishClearing();raw=await storedRows();}catch{if(live())publish({storage:'blocked'});return;}
 const rows=raw.filter(usable),next=new Map<VoiceLineId,AudioBuffer>();
 for(const row of rows){const buffer=await decodeSound(row.wav);if(buffer)next.set(row.id,buffer);}
 if(!live())return;
 buffers=next;
 const flag=readFlag();
 // 표시만 남고 저장 자리가 비었으면 브라우저가 자리를 정리하며 지운 것이다. 선생님이 녹음 화면에서 볼 때까지 표시를 남겨 둔다.
 const lost=flag&&!raw.length?flag.count:0;
 publish({storage:'ready',on:lost?true:flag?.on??state.on,lost});
 if(!rows.length){if(!lost)removeStorage(TEACHER_VOICE_FLAG);}else if(!flag)writeFlag();
});

/** 브라우저가 녹음을 지웠다는 안내를 보았다. */
export function dismissLostVoice(){rev='';removeStorage(TEACHER_VOICE_FLAG);publish({lost:0,on:true});}

/** 들고 있던 소리를 바로 모두 버린다. 저장하던 일도 결과를 남기지 않는다. */
function wipe(change:Partial<TeacherVoiceState>={}){epoch++;rev='';buffers=new Map();publish({on:true,lost:0,wiped:state.wiped+1,...change});}

const whenIdle=(job:()=>void)=>{if(typeof window.requestIdleCallback==='function')window.requestIdleCallback(job,{timeout:2500});else setTimeout(job,800);};
/** 앱을 켤 때 한 번. 녹음한 것이 없으면 아무것도 읽지 않는다. 있으면 첫 화면을 그린 뒤 한가할 때 읽는다. */
let started=false;
export function startTeacherVoice(){
 if(started||typeof window==='undefined')return;started=true;
 window.addEventListener?.('physical-device-cleared',()=>void forgetTeacherVoice());
 window.addEventListener?.('storage',event=>{
  // 다른 탭에서 기기 정보를 지웠다. 표시는 곧 사라지므로 지금 값이 아니라 알림에 온 값을 본다.
  if(event.key===TEACHER_VOICE_CLEARING&&event.newValue){wipe();return;}
  if(event.key!==null&&event.key!==TEACHER_VOICE_FLAG)return;
  const flag=readFlag();
  // 다른 탭에서 모두 지웠다: 저장 자리는 그 탭이 비우므로 여기서는 들고 있던 소리만 버린다.
  if(!flag){wipe();return;}
  publish({on:flag.on});
  const changed=flag.rev!==rev;rev=flag.rev;
  if(opened){if(changed)void load();}else if(flag.on)void openTeacherVoice();
 });
 if(readStorage(TEACHER_VOICE_CLEARING)!==null){mayRemain=true;whenIdle(()=>void inTurn(finishClearing).catch(()=>{/* 다음에 앱을 켤 때 다시 지운다 */}));}
 const flag=readFlag();
 if(!flag)return;
 rev=flag.rev;
 publish({on:flag.on});
 if(!flag.on)return;
 whenIdle(()=>void openTeacherVoice());
}
/** 녹음 화면을 열 때: 표시가 없어도 저장 자리를 직접 본다. */
let opened:Promise<void>|null=null;
export const openTeacherVoice=()=>{startTeacherVoice();return opened??=load();};

export function setTeacherVoiceOn(on:boolean){
 publish({on});
 const flag=readFlag();
 if(flag)writeStorage(TEACHER_VOICE_FLAG,JSON.stringify({...flag,on}));
 if(on)void openTeacherVoice();
}

/** 브라우저가 자리를 정리할 때 녹음을 지우지 않게 부탁한다. 거절해도 녹음은 그대로 쓴다. */
let asked=false;
async function keepStorage(){
 if(asked)return;asked=true;
 try{const place=navigator.storage;if(!await place?.persisted?.())await place?.persist?.();}catch{/* 물어볼 수 없는 브라우저 */}
}

/** 녹음을 넣는다(하나든 파일에서 온 여럿이든). 모두 풀리는 소리일 때만 한 번에 저장한다. 바뀌기 전 녹음을 돌려준다(되돌리기). */
export const saveClips=(clips:readonly VoiceClip[])=>inTurn(async live=>{
 const decoded=new Map<VoiceLineId,AudioBuffer>();
 for(const clip of clips){
  // 풀기는 받은 바이트를 비워 버리므로 베껴서 준다.
  const buffer=await decodeSound(clip.wav.slice(0));
  if(!buffer)throw Object.assign(new Error(clip.id),{name:'DecodeError'});
  decoded.set(clip.id,buffer);
 }
 await finishClearing();
 const before=(await storedClips()).filter(c=>decoded.has(c.id));
 if(!live())return [];
 await transact('readwrite',store=>{for(const {id,text,wav} of clips)store.put({id,text,wav});});
 // 저장하는 사이에 기기 정보를 지웠으면 방금 넣은 것도 남기지 않는다.
 if(!live()){await transact('readwrite',store=>{for(const {id} of clips)store.delete(id);});return [];}
 buffers=new Map([...buffers,...decoded]);
 publish({storage:'ready',lost:0});writeFlag();void keepStorage();
 return before;
});
/** 녹음을 지운다(ids가 없으면 모두). 지운 녹음을 돌려준다(되돌리기). */
export const removeClips=(ids?:readonly VoiceLineId[])=>inTurn(async live=>{
 const before=(await storedClips()).filter(c=>!ids||ids.includes(c.id));
 await transact('readwrite',store=>{if(ids)for(const id of ids)store.delete(id);else store.clear();});
 if(!live())return [];
 buffers=new Map(ids?[...buffers].filter(([id])=>!ids.includes(id)):[]);
 // 남은 녹음이 없으면 스위치도 처음처럼 켜 둔다(화면이 말한 대로 다시 녹음하면 바로 쓰인다).
 publish(buffers.size?{}:{on:true});writeFlag();
 return before;
});
/** 지우기를 기다리는 가장 긴 시간. 넘으면 못 지운 것으로 알린다(표시가 남아 있어 다음에 다시 지운다). */
const FORGET_WAIT_MS=15_000;
let forgetting:Promise<boolean>|null=null;
/** '기기 정보 지우기': 들고 있던 소리는 바로 버리고 저장 자리도 비운다. 녹음이 남아 있을 수 있으면 false. */
export function forgetTeacherVoice():Promise<boolean>{
 const had=mayRemain||buffers.size>0||rev!=='';mayRemain=had;
 // 지우는 도중에 창을 닫거나 지우기에 실패해도, 다음에 읽기 전에 먼저 비우게 적어 둔다.
 writeStorage(TEACHER_VOICE_CLEARING,'1');
 wipe({storage:state.storage==='blocked'?'blocked':'ready'});
 // 저장 자리를 아예 열 수 없는 창(비밀 창 등)이고 녹음한 적도 없으면 지울 것이 없다.
 const nothingHere=()=>had?false:openDb().then(db=>{db.close();mayRemain=true;return false;},(error:unknown)=>{
  if((error as Error|null)?.message==='timeout')return false;
  removeStorage(TEACHER_VOICE_CLEARING);return true;
 });
 let timer:ReturnType<typeof setTimeout>|undefined;
 const wait=new Promise<boolean>(done=>{timer=setTimeout(()=>done(false),FORGET_WAIT_MS);});
 return forgetting=Promise.race([inTurn(emptyStore).then(()=>true,nothingHere),wait]).finally(()=>clearTimeout(timer));
}
/** 방금 한 '기기 정보 지우기'에서 녹음까지 정말 지웠는지. */
export const teacherVoiceForgotten=()=>forgetting??forgetTeacherVoice();

const subscribe=(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener);};};
export const useTeacherVoice=()=>useSyncExternalStore(subscribe,getTeacherVoice,getTeacherVoice);
