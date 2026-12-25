import {useEffect,useRef,useState,type FormEvent} from 'react';
import {useNavigate,useSearchParams} from 'react-router-dom';
import {joinStudentByQr,classroomError,getMyClassroomProfile,isNumberTakenError} from '../data/classroomRepository';
import {lastEntryFor,rememberLastEntry,resumeLabel,switchToAnotherStudent} from '../application/lastStudentEntry';
import {studentHandover,type Offer} from '../application/studentHandover';
import {rememberStudentIdentity,savedStudentIdentity,takenNumberNotice,validateStudentIdentity} from '../application/studentIdentity';
import {StudentNumberPad} from './components/StudentNumberPad';
import {FlowShell} from './FlowShell';
import './StudentUi.css';
export const QuickJoin=()=>{
 const [params]=useSearchParams();const navigate=useNavigate();const roomId=params.get('room')??'';const groupName=params.get('group')??'';
 const [code,setCode]=useState(()=>new URLSearchParams(window.location.hash.slice(1)).get('code')??'');const [loading,setLoading]=useState(false);const [error,setError]=useState('');
 const [studentNumber,setStudentNumber]=useState(()=>savedStudentIdentity().number);
 const [nickname,setNickname]=useState(()=>savedStudentIdentity().nickname);
 const [taken,setTaken]=useState<ReadonlySet<number>>(()=>new Set());
 // 번호가 이미 있으면 번호판 바로 위에 알린다(막힌 번호가 화면에 그대로 보이게).
 const [padNotice,setPadNotice]=useState('');
 const pickNumber=(value:string)=>{setStudentNumber(value);setPadNotice('');};
 const errorRef=useRef<HTMLParagraphElement>(null);
 // 이 창으로 4시간 안에 이 수업·이 모둠에 들어온 적이 있으면, 번호를 다시 적지 않고 그대로 이어 간다(같은 번호로 다시 들어오다 막히는 일을 줄인다).
 // 누구로 이어 가는지 단추에 적고, 같은 기기를 쓰는 다른 학생은 '다른 학생으로 들어가기'로 빈 칸부터 적는다.
 const [last,setLast]=useState(()=>lastEntryFor(roomId,groupName));
 const lastGroup=last?.group??null;
 // 이 휴대폰의 다른 탭이 이 모둠 수업에 들어가 있으면 그 번호로 이어 갈 수 있게 한다(QR을 다시 찍으면 새 탭이 열린다).
 const [offers,setOffers]=useState<Offer[]>([]);
 const stopAsking=useRef(()=>{});
 const askTabs=(onFound?:(found:Offer[])=>void)=>{stopAsking.current();stopAsking.current=studentHandover.ask(roomId,groupName,found=>{setOffers(found);onFound?.(found);});};
 useEffect(()=>{if(roomId&&groupName&&!last)askTabs();return()=>stopAsking.current();
 // 처음 열렸을 때 한 번만 묻는다.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 const take=async(offer:Offer)=>{if(loading)return;stopAsking.current();setLoading(true);setError('');setPadNotice('');const entry=await studentHandover.take(offer).catch(()=>null);setLoading(false);if(entry){navigate('/mobile/'+entry.room+'/'+entry.group);return;}setOffers([]);setError('다른 탭에서 이어 오지 못했어요. 아래에서 내 번호를 눌러 들어와요.');};
 const otherStudent=()=>{stopAsking.current();setOffers([]);setLast(null);setStudentNumber('');setNickname('');setError('');void switchToAnotherStudent();};
 const resume=async()=>{if(loading||!lastGroup)return;setLoading(true);setError('');try{const profile=await getMyClassroomProfile(roomId);if(!profile||profile.group_id!==lastGroup||!profile.student_number||!profile.nickname)throw new Error('이어 갈 기록을 찾지 못했어요. 아래에서 내 번호를 눌러 들어와요.');rememberStudentIdentity({number:profile.student_number,nickname:profile.nickname});navigate('/mobile/'+roomId+'/'+lastGroup);}catch(cause){setError(classroomError(cause,'이어 가지 못했어요. 아래에서 내 번호를 눌러 들어와요.'));}finally{setLoading(false);}};
 useEffect(()=>{
   if(!error)return;
   errorRef.current?.focus({preventScroll:true});
   errorRef.current?.scrollIntoView({block:'nearest'});
 },[error]);
 useEffect(()=>{if(window.location.hash)window.history.replaceState(null,'',window.location.pathname+window.location.search);},[]);
 const join=async(e:FormEvent)=>{e.preventDefault();if(loading)return;setLoading(true);setError('');setPadNotice('');try{const identity=validateStudentIdentity(studentNumber,nickname);const entry=await joinStudentByQr(roomId,groupName,code,identity);rememberStudentIdentity(identity);rememberLastEntry(entry);setCode('');navigate('/mobile/'+entry.room_id+'/'+entry.group_id);}catch(cause){if(isNumberTakenError(cause)&&studentNumber){const n=Number(studentNumber);setTaken(prev=>new Set(prev).add(n));setStudentNumber('');setPadNotice(takenNumberNotice(n,false));if(!last&&!offers.length)askTabs(found=>{if(found.some(item=>item.number===String(n)))setPadNotice(`${n}번은 벌써 누가 들어왔어요. 나라면 위의 ‘${n}번으로 이어가기’를 눌러요.`);});}else setError(classroomError(cause,'입장에 실패했습니다.'));}finally{setLoading(false);}};
 if(params.get('moved')==='1')return <FlowShell utilities studentMode back="/lobby" backLabel="학생 입장으로" className="sui"><section className="ui-card ui-card--focus max-w-sm w-full mx-auto my-6 p-6 text-center" data-moved><h1 className="sui-title">다른 탭에서<br/>이어가고 있어요</h1><p className="sui-body">수업은 새로 연 탭에서 계속해요.<br/>{params.get('records')==='here'?'지금까지 한 활동 기록은 이 탭에 남아 있어요. 이 탭을 닫으면 그 기록은 지워져요.':'이 탭은 닫아도 돼요.'}</p></section></FlowShell>;
 return <FlowShell utilities studentMode back="/lobby" backLabel="학생 입장으로" className="sui"><section className="ui-card ui-card--focus max-w-sm w-full mx-auto my-6 p-6"><h1 className="sui-title">{roomId&&groupName?`${groupName} 참여`:'모둠 참여'}</h1>{!roomId||!groupName?<><p>모둠 QR을 찍으면 이 화면으로 바로 들어와요. QR이 없으면 선생님이 알려 준 비밀번호로 들어가요.</p><button className="ui-btn ui-btn--primary ui-btn--lg sui-block" onClick={()=>navigate('/lobby')}>비밀번호로 입장하기</button></>:<form onSubmit={join}>{last&&<div className="notice" data-resume><button type="button" disabled={loading} onClick={resume} className="ui-btn ui-btn--secondary ui-btn--lg sui-block">▶ {resumeLabel(last)} 학생으로 이어가기</button><button type="button" disabled={loading} onClick={otherStudent} className="ui-btn ui-btn--secondary sui-block mt-2" data-other-student>다른 학생으로 들어가기</button></div>}{!last&&offers.length>0&&<div className="notice" data-handover><p>이 휴대폰의 다른 탭에서 수업 중이에요.</p>{offers.map(offer=><button key={offer.tab} type="button" disabled={loading} onClick={()=>void take(offer)} className="ui-btn ui-btn--secondary ui-btn--lg sui-block mt-2">▶ {offer.number}번으로 이어가기</button>)}<button type="button" disabled={loading} onClick={()=>setOffers([])} className="ui-btn ui-btn--secondary sui-block mt-2" data-other-student>다른 학생으로 들어가기</button></div>}<p>{last||offers.length?'내가 아니면 ‘다른 학생으로 들어가기’를 누르고 내 번호를 눌러요.':'내 번호를 누르고 아래 입장 버튼을 눌러요.'}</p>{!code&&<label>모둠 비밀번호<input type="password" autoComplete="off" maxLength={12} value={code} onChange={e=>setCode(e.target.value)} className="block w-full border-2 rounded-lg p-3 text-lg"/></label>}<StudentNumberPad number={studentNumber} nickname={nickname} onNumberChange={pickNumber} onNicknameChange={setNickname} taken={taken} notice={padNotice}/><button disabled={loading} data-ready={studentNumber?"":undefined} className="snp-submit ui-btn ui-btn--primary ui-btn--lg sui-block my-4">{loading?'확인 중…':'우리 모둠으로 입장'}</button>{error&&<p ref={errorRef} tabIndex={-1} role="alert" className="error student-entry-error">{error}</p>}</form>}<a href="/privacy" className="sui-small underline inline-flex items-center min-h-[44px]">개인정보와 기기 정보 관리</a></section></FlowShell>;
};
