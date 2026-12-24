/**
 * 효과음 녹음(src/assets/sfx, 출처는 docs/licenses/SOUNDS.md)을 받아 풀어 두고 soundEffects에 알려 준다.
 * 처음 화면을 느리게 하지 않게 첫 손동작 때 받기 시작한다. 받기 전이나 실패하면 soundEffects가 만든 소리로 대신한다.
 */
import {getFxPrefs} from './fxPrefs';
import {decodeSound,setFxPrefs,setSoundClips} from './soundEffects';

const buffers=new Map<string,AudioBuffer>();
let loading:Promise<void>|null=null;
const urls=():[string,string][]=>Object.entries(import.meta.glob('../assets/sfx/*.mp3',{eager:true,query:'?url',import:'default'}) as Record<string,string>)
 .map(([path,url])=>[path.replace(/^.*\/|\.mp3$/g,''),url]);

/** 녹음을 모두 받는다. 하나가 실패해도 나머지는 쓴다. 못 받은 것이 있으면 다음에 다시 받는다. */
export function loadSoundClips():Promise<void>{
 return loading??=(async()=>{
  const todo=urls().filter(([name])=>!buffers.has(name));
  let failed=0;
  const one=async([name,url]:[string,string])=>{
   try{
    const response=await fetch(url);
    if(!response.ok)throw Error(String(response.status));
    const buffer=await decodeSound(await response.arrayBuffer());
    if(buffer)buffers.set(name,buffer);else failed++;
   }catch{failed++;}
  };
  for(let i=0;i<todo.length;i+=6)await Promise.all(todo.slice(i,i+6).map(one));
  if(failed)loading=null;
 })();
}
export const soundClipCount=()=>buffers.size;

/** 못 받은 녹음을 다시 받기까지 쉬는 시간. */ const RETRY_MS=5000;
let started=false;
export function startSound(){
 if(started||typeof window==='undefined')return;started=true;
 setFxPrefs(getFxPrefs());
 setSoundClips(name=>buffers.get(name)??null);
 const events=['pointerdown','keydown'] as const;
 let asked=false,lastTry=-Infinity;
 const load=()=>{
  if(Date.now()-lastTry<RETRY_MS)return;lastTry=Date.now();asked=true;
  // 다 받을 때까지는 다음 손동작에서 다시 받는다(와이파이가 잠깐 끊긴 교실).
  void loadSoundClips().then(()=>{if(loading)events.forEach(e=>window.removeEventListener(e,load,true));});
 };
 events.forEach(e=>window.addEventListener(e,load,true));
 window.addEventListener('online',()=>{lastTry=-Infinity;if(asked)load();});
}
