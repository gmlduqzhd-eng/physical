import {cleanRoomGroups} from '../domain/roomGroups';
import './Operations.css';
import { AVAILABLE_GAMES } from '../domain/gamesData';
import { activityFingerprint } from '../domain/activityReview';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../data/supabase';
import { lessonTime, roomKeepText, type ManagedRoom } from '../domain/roomAutoClose';
import { buildComprehensiveReportText } from '../application/classReport';
import { FlowShell } from './FlowShell';
import { SCREEN } from '../domain/glossary';
import './ClassroomSetup.css';
import { koreanError } from '../domain/koreanError';
export function ClassroomOperations(){
 const [activity,setActivity]=useState(AVAILABLE_GAMES[0].type);const [reviewChecks,setReviewChecks]=useState({safety:false,grade:false,curriculum:false});
 const [legacy,setLegacy]=useState(true);const [saved,setSaved]=useState({id:'',text:''});
 const [transition,setTransition]=useState<{newLoginsEnabled:boolean;remainingRooms:number;ongoingRooms:number}|null>(null);
 const [rooms,setRooms]=useState<ManagedRoom[]>([]);const [loaded,setLoaded]=useState(false);const [loadFailed,setLoadFailed]=useState(false);const [admin,setAdmin]=useState(false);
 const [message,setMessage]=useState('');const [busy,setBusy]=useState(false);const [selected,setSelected]=useState<ManagedRoom|null>(null);const [confirmation,setConfirmation]=useState('');const [maintenance,setMaintenance]=useState<{preview:{rooms:number;expiredMembers:number;closingRooms?:number};recentRuns:{ran_at:string;deleted_rooms:number;closed_rooms?:number;failed_rooms?:number}[]}|null>(null);
 const reload=async()=>{
  const list=await supabase.rpc('managed_classrooms');if(list.error){setLoadFailed(true);throw Error('수업 관리 목록을 읽지 못했습니다. 교사 인증을 확인해 주세요.');}setRooms(list.data??[]);setLoaded(true);setLoadFailed(false);
  const account=await supabase.rpc('teacher_account');
  if(!account.error&&account.data?.role==='admin'&&account.data.enabled){setAdmin(true);const history=await supabase.rpc('classroom_maintenance_status');if(history.error)throw Error('관리자 운영 정보를 읽지 못했습니다.');setMaintenance(history.data);const policy=await supabase.rpc('teacher_login_policy');if(policy.error)throw Error('공유 코드 정책을 확인하지 못했습니다.');setLegacy(policy.data===true);const migration=await supabase.rpc('teacher_transition_status');if(migration.error)throw Error('계정 전환 상태를 확인하지 못했습니다.');setTransition(migration.data);}
 };
 useEffect(()=>{let active=true;void reload().catch(e=>{if(active)setMessage(koreanError(e,'불러오지 못했어요. 인터넷을 확인하고 다시 열어 주세요.'));});return()=>{active=false;};},[]);
 const run=async(action:()=>Promise<void>)=>{setBusy(true);setMessage('');try{await action();await reload();}catch(e){setMessage(koreanError(e,'처리하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.'));}finally{setBusy(false);}};
 /** 수업을 종료하거나 예전 제어 패널에 들어가지 않고도 결과를 글 파일로 남긴다(방은 아무것도 바뀌지 않는다). */
 const saveReport=async(id:string)=>{
  setBusy(true);setSaved({id,text:'결과를 모으고 있어요…'});
  try{
   const [room,groups]=await Promise.all([supabase.from('game_rooms').select('*').eq('id',id).maybeSingle(),supabase.from('room_groups').select('*').eq('room_id',id).order('score',{ascending:false})]);
   const rows=cleanRoomGroups(groups.data);
   const template=room.data?.template_id?await supabase.from('mission_templates').select('buttons').eq('id',room.data.template_id).maybeSingle():null;
   if(room.error||groups.error||template?.error||!room.data||!groups.data)throw Error();
   const day=new Date(lessonTime(room.data,rows)??Date.now()).toLocaleDateString('sv-SE'),link=document.createElement('a');
   link.href=URL.createObjectURL(new Blob([buildComprehensiveReportText(room.data,rows,undefined,undefined,template?.data?.buttons)],{type:'text/plain;charset=utf-8'}));
   link.download=`수업결과_${day}_${room.data.name}.txt`;link.click();window.setTimeout(()=>URL.revokeObjectURL(link.href),1000);
   setSaved({id,text:'글 파일로 내려받았어요. 받은 파일을 열어 확인해 주세요.'});
  }catch{setSaved({id,text:'결과를 내려받지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.'});}finally{setBusy(false);}
 };
 return <FlowShell utilities className="classroom-setup operations-page" back="/teacher/setup"><p className="eyebrow">수업과 계정 관리</p><h1>{admin?'관리자 운영실':'내 수업 정리'}</h1><p>수업 종료 후 7일이 지나면 매시간 실행되는 정리 작업에서 방·모둠 결과·참여 권한을 삭제합니다. 필요하면 지금 삭제할 수 있습니다. 내려받은 파일과 인증 계정은 별도로 관리합니다.</p>{rooms.some(room=>room.autoCloseAt)&&<p>‘수업 종료’를 잊어도 괜찮아요. 시작한 방은 하루, 준비만 해 둔 방은 14일 동안 쓰지 않으면 저절로 종료되고 모둠 비밀번호도 닫혀요. 결과는 그때부터 7일 뒤에 지워지니, 남길 결과는 ‘결과 내려받기’로 저장해 주세요.</p>}
 <button disabled={busy} onClick={()=>void run(async()=>{})}>목록 새로고침</button>{message&&<p role="status" className="notice">{message}</p>}
 <section className="card"><h2>{admin?'전체 수업방':'이 계정에서 만든 수업방'}{loaded?` · ${rooms.length}개`:''}</h2>{!loaded?<p role="status" aria-live="polite">{loadFailed?'목록을 아직 불러오지 못했어요. 위의 ‘목록 새로고침’을 눌러 주세요.':'수업방 목록을 불러오는 중…'}</p>:!rooms.length&&<p>관리할 수업방이 없습니다. 다른 기기에서 공유 코드로 만든 방은 복구키로 복구하세요.</p>}<div className="stack">{rooms.map(room=><article key={room.id}><h3>{room.name}</h3><p>{room.status==='finished'?'수업 종료':'진행 또는 대기'} · {roomKeepText(room)}</p><div className="row">{room.owned&&<><Link to={'/teacher/room/'+room.id}>수업 열기</Link><button disabled={busy} onClick={()=>void saveReport(room.id)}>결과 내려받기</button></>}<button className="ui-btn ui-btn--danger" disabled={busy} onClick={()=>{setSelected(room);setConfirmation('');}}>이 수업 즉시 삭제</button></div>{saved.id===room.id&&<p role="status">{saved.text}</p>}</article>)}</div></section>
 {selected&&<section role="region" aria-label="수업 삭제 확인" className="card"><h2>‘{selected.name}’ 수업을 삭제할까요?</h2><p>진행 중이어도 학생 접속과 결과를 즉시 제거합니다. 되돌릴 수 없습니다. 확인하려면 수업 이름을 그대로 입력하세요.</p><label>삭제할 수업 이름<input value={confirmation} onChange={e=>setConfirmation(e.target.value)}/></label><div className="row"><button disabled={busy} onClick={()=>setSelected(null)}>취소</button><button className="ui-btn ui-btn--danger" disabled={busy||confirmation!==selected.name} onClick={()=>void run(async()=>{const result=await supabase.rpc('delete_managed_classroom',{room_uuid:selected.id,confirmation});if(result.error||result.data!==true)throw Error('삭제 권한이나 입력한 수업 이름을 확인해 주세요.');setSelected(null);setMessage('수업과 연결된 모둠 결과·참여 권한을 삭제했습니다.');})}>삭제 확정</button></div></section>}
 {admin&&<section className="card"><h2>회원·공유 코드 전환</h2><Link to="/teacher/members">전체 회원 목록·검색 열기</Link><p>신규 공유 코드 로그인: {transition?.newLoginsEnabled?'사용 중':'차단됨 · Google 계정으로 로그인'}</p><p>기존 공유 코드 인증: {legacy?'유효 기간 안에서만 유지':'사용 종료'}</p>{transition&&<p>계정 전환 전 수업 {transition.remainingRooms}개 · 진행·대기 수업 {transition.ongoingRooms}개</p>}<ol><li>기존 로그인 기기에서 수업 복구키를 먼저 보관하세요. 인증이 만료되면 공유 코드로 다시 로그인할 수 없습니다.</li><li>Google 계정으로 로그인하고 {SCREEN.teacher} 화면 맨 아래 ‘수업방 관리 · 다른 방법’의 ‘새 탭·다른 기기에서 내 수업방 복구’에서 수업 PIN·복구키를 입력하세요. 복구 후 학생에게 새 QR을 안내하세요.</li><li>진행·대기 수업을 모두 종료하거나 계정으로 복구한 뒤 기존 공유 코드 권한을 최종 종료하세요. 방과 결과를 임의로 다른 계정에 옮기지 않습니다.</li></ol><Link to="/teacher/setup">수업 복구 화면 열기</Link><button className="ui-btn ui-btn--danger" disabled={busy||!legacy||!transition||transition.ongoingRooms>0} onClick={()=>void run(async()=>{if(!window.confirm('진행 중인 수업의 계정 전환을 확인했나요? 남은 기존 공유 코드 인증을 종료합니다. 방 자료는 삭제하지 않습니다.'))return;const r=await supabase.rpc('teacher_login_policy',{enabled:false});if(r.error)throw Error('진행·대기 수업을 먼저 종료하거나 Google 계정으로 복구해 주세요.');})}>기존 공유 코드 권한 최종 종료</button><p>진행·대기 수업이 남아 있으면 최종 종료를 막습니다. 회원 가입은 별도 승인이 필요 없으며, 회원의 사용 제한은 개별 계정에 적용됩니다.</p></section>}
 {admin&&<section className="card"><h2>활동 자료 점검 기록</h2><p>실제 자료를 읽고 확인한 항목만 기록하세요. 자료가 바뀌면 기존 점검은 현재 자료에 적용되지 않습니다. 이 화면은 내용을 자동 검수하지 않습니다.</p><label>점검한 활동<select value={activity} onChange={e=>{setActivity(e.target.value);setReviewChecks({safety:false,grade:false,curriculum:false});}}>{AVAILABLE_GAMES.map(g=><option key={g.type} value={g.type}>{g.name}</option>)}</select></label><Link target="_blank" rel="noopener noreferrer" to={'/play/'+activity}>활동 안내·실행 화면 열기</Link>{(['safety','grade','curriculum'] as const).map((key,i)=><label className="check-row" key={key}><input type="checkbox" checked={reviewChecks[key]} onChange={e=>setReviewChecks(old=>({...old,[key]:e.target.checked}))}/>{['장소·준비물·안전 안내를 검토함','학년·참여 방식·대체 동작을 검토함','교육과정 연계 근거를 확인함'][i]}</label>)}<button disabled={busy} onClick={()=>void run(async()=>{const game=AVAILABLE_GAMES.find(g=>g.type===activity)!;const r=await supabase.rpc('activity_review_records',{activity,fingerprint:await activityFingerprint(game),...reviewChecks});if(r.error)throw Error('점검 기록을 저장하지 못했습니다.');setMessage('관리자 점검 기록을 저장했습니다. 실제 수업 안전성은 현장에서 다시 확인하세요.');})}>확인한 항목 기록</button></section>}
 {maintenance&&<section className="card"><h2>자동 정리 점검</h2><p>현재 삭제 대상 방 {maintenance.preview.rooms}개 · 만료 참여 권한 {maintenance.preview.expiredMembers}개{maintenance.preview.closingRooms!==undefined&&` · 저절로 종료할 방 ${maintenance.preview.closingRooms}개`}</p><p>인증 사용자 자체와 다른 앱의 자료는 자동 삭제하지 않습니다. 사용한 수업 자료 템플릿은 재사용을 위해 보존합니다.</p>{maintenance.recentRuns.map(item=><p key={item.ran_at}>{new Date(item.ran_at).toLocaleString('ko-KR')} · 삭제 방 {item.deleted_rooms}개{item.closed_rooms!==undefined&&` · 저절로 종료한 방 ${item.closed_rooms}개`}{!!item.failed_rooms&&` · 정리하지 못한 방 ${item.failed_rooms}개`}</p>)}</section>}
 </FlowShell>;
}
