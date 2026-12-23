import {useState,type ReactNode} from 'react';
import {isUnsaved,retryUnsaved} from '../../application/browserStorage';
import {announceRecords} from '../../application/storageSync';
import './SaveFailed.css';

/** 저장이 막혔다는 한 줄(원정 지도의 알림과 같은 말투). 누르면 다시 저장해 보고, 또 막히면 할 일을 알려 준다. */
export function SaveFailedNote({what,retry,children}:{what:string;/** 저장됐으면 true */retry:()=>boolean;children?:ReactNode}){
 const [again,setAgain]=useState(false);
 return <div className="save-failed" role="alert" data-save-failed>
  <p>⚠ 이 기기에 {what} 저장하지 못했어요(저장 공간이 꽉 찼거나 막혀 있어요). {again?'다시 해 봤지만 아직 저장되지 않아요. 브라우저의 저장 공간을 비운 뒤 다시 눌러 주세요.':children??'이 화면을 닫으면 사라질 수 있어요.'}</p>
  <button type="button" onClick={()=>setAgain(!retry())} data-save-retry>다시 저장하기</button>
 </div>;
}
/** 저장 자리(keys) 가운데 이 탭에만 있는 값이 있는 동안만 보인다. 다시 저장되면 저절로 사라진다. */
export function SaveFailed({keys,what,children}:{keys:readonly string[];what:string;children?:ReactNode}){
 if(!keys.some(isUnsaved))return null;
 // 다른 칸도 새로 그리도록 알린다(announceRecords).
 return <SaveFailedNote what={what} retry={()=>{const ok=keys.map(retryUnsaved).every(Boolean);if(ok)announceRecords();return ok;}}>{children}</SaveFailedNote>;
}
