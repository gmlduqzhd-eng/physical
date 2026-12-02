import {useState} from 'react';
import {LocalQRCode} from './LocalQRCode';
import {followUpPath} from '../../domain/soloCourse';
import './FollowUpQr.css';

/**
 * 수업 끝: TV에 띄우는 '집에서 이어 하기' QR. 찍으면 오늘 수업에서 한 활동으로 혼자 5분 코스가 열린다.
 * 주소에는 활동 번호만 들어간다(학생·반 정보 없음). 결과는 학생 기기에만 남는다.
 */
export function FollowUpQr({stageIds}:{stageIds:readonly (string|undefined)[]}){
 const [open,setOpen]=useState(false);
 const path=followUpPath(stageIds);
 const url=`${window.location.origin}${path}`;
 return <section className="today-followup" aria-labelledby="today-followup-title" data-followup={path}>
  <div className="today-followup-text">
   <h2 id="today-followup-title" className="today-sub">🏠 집에서 이어 하기</h2>
   <p>QR을 찍으면 오늘 한 움직임으로 <b>혼자 5분 코스</b>가 열려요. 로그인·이름 없이, 학생 기기에만 도장이 남아요.</p>
   {!open&&<button type="button" className="today-secondary" onClick={()=>setOpen(true)} data-followup-show>📱 이어 하기 QR 크게 띄우기</button>}
  </div>
  {open&&<figure className="today-followup-qr"><LocalQRCode value={url} alt="집에서 이어 하기 QR" size={320}/><figcaption>{url.replace(/^https?:\/\//,'')}</figcaption><button type="button" className="today-ghost" onClick={()=>setOpen(false)}>QR 닫기</button></figure>}
 </section>;
}
