import {useEffect,useState} from 'react';
import {supabase} from '../../data/supabase';
import {GAMES} from '../../domain/gamesData';
import {isAvailableGame} from '../../domain/gameLifecycle';
import {describeErrorId,isErrorId} from '../../domain/errorCounts';

const NAME=new Map(GAMES.map(g=>[g.type,`${g.emoji??''} ${g.name}`.trim()]));
const DAYS=[7,30,90] as const;
const STOPPED_DAYS=30;
interface Row {activityId:string;plays:number}
type Load={status:'loading'}|{status:'error'}|{status:'ready';rows:Row[]};
const rowsOf=(load:Load,errors:boolean)=>load.status==='ready'?load.rows.filter(r=>isErrorId(r.activityId)===errors):[];
const isRows=(v:unknown):v is Row[]=>Array.isArray(v)&&v.every(r=>r&&typeof r==='object'&&typeof (r as Row).activityId==='string'&&Number.isFinite(Number((r as Row).plays)));

const AVAILABLE=GAMES.filter(g=>isAvailableGame(g.type));

/**
 * 관리자용: 수업 중에 멈춘 화면(최근 30일). 같은 표에서 온 'err-…' 번호만 모아 화면 이름으로 보여 준다.
 * 화면과 문제 종류, 횟수만 있고 누가·어느 기기인지는 서버에도 없다.
 */
function StoppedScreens({load}:{load:Load}){
 const rows=rowsOf(load,true);
 return <section className="card" aria-labelledby="stopped-screens-title" data-stopped-screens>
  <h2 id="stopped-screens-title">최근 멈춘 화면 ({STOPPED_DAYS}일)</h2>
  <p>화면이 멈추면 어느 화면에서 어떤 문제가 몇 번 났는지만 세어 둬요. 이름·적은 글·주소는 모으지 않아요.</p>
  {load.status==='loading'&&<p role="status">횟수를 불러오는 중…</p>}
  {load.status==='error'&&<p role="status" className="notice">멈춘 횟수를 불러오지 못했어요. 위에서 ‘최근 7일’을 눌렀다가 ‘최근 30일’을 다시 눌러 보세요.</p>}
  {load.status==='ready'&&(rows.length===0?<p role="status">최근 {STOPPED_DAYS}일 동안 멈췄다고 센 화면이 없어요. 😊</p>:<>
   <table className="activity-stats-table stopped-screens-table"><thead><tr><th scope="col">화면</th><th scope="col">무슨 문제</th><th scope="col">횟수</th></tr></thead>
    <tbody>{rows.slice(0,30).map(r=>{const it=describeErrorId(r.activityId,AVAILABLE);return <tr key={r.activityId}><th scope="row">{it.screen}{it.among.length>0&&<span className="activity-stats-among">{it.among.slice(0,12).join(' · ')}{it.among.length>12&&` 외 ${it.among.length-12}개`}</span>}</th><td>{it.problem}</td><td>{r.plays.toLocaleString('ko-KR')}번</td></tr>;})}</tbody></table>
   {rows.length>30&&<p className="small">많이 멈춘 순서로 30가지만 보여 줘요.</p>}
   <p className="small">‘화면 멈춤’과 ‘화면 파일 못 받음’은 오류 화면이 뜬 거예요. ‘화면 속 오류’와 ‘기다리던 일 오류’는 화면은 떠 있는데 안에서 문제가 난 거예요.</p>
  </>)}
 </section>;
}

/**
 * 관리자용: 익명 활동 횟수 합계(최근 N일, 활동별). 누가 했는지는 서버에 없고, 활동 번호와 횟수만 있다.
 * 어떤 활동이 많이 쓰이는지 보고 다음에 고칠 곳을 정하는 데 쓴다.
 */
export function ActivityStatsCard(){
 const [days,setDays]=useState<typeof DAYS[number]>(30);
 const [state,setState]=useState<Load>({status:'loading'});
 // 멈춘 화면은 늘 30일치다. 처음에 30일치를 받으므로 그 답을 함께 쓰고, 기간을 바꿔도 다시 묻지 않는다.
 const [stopped,setStopped]=useState<Load>({status:'loading'});
 useEffect(()=>{let live=true;setState({status:'loading'});
  const settle=(next:Load)=>{if(days===STOPPED_DAYS)setStopped(next);if(live)setState(next);};
  void supabase.rpc('activity_play_summary',{days}).then(r=>settle(!r.error&&isRows(r.data)?{status:'ready',rows:r.data.map(x=>({activityId:x.activityId,plays:Number(x.plays)}))}:{status:'error'}),()=>settle({status:'error'}));
  return()=>{live=false;};},[days]);
 // 화면 문제 번호(err-…)는 아래 칸에서 따로 보여 주고, 판 수와 순위에는 넣지 않는다.
 const rows=rowsOf(state,false),total=rows.reduce((s,r)=>s+r.plays,0);
 return <><section className="card" aria-labelledby="activity-stats-title" data-activity-stats>
  <h2 id="activity-stats-title">많이 한 활동 (익명 횟수)</h2>
  <p>게임 한 판을 마칠 때 활동 번호만 세어 모은 숫자예요. 누가·어느 반·어느 기기에서 했는지는 저장하지 않아요.</p>
  <p data-stats-sports-note>종목 교실 수업은 이 숫자에 넣지 않아요. 목록에 없어도 안 쓰인다는 뜻이 아니에요.</p>
  <div className="row" role="group" aria-label="기간">{DAYS.map(d=><button key={d} type="button" aria-pressed={days===d} onClick={()=>setDays(d)}>최근 {d}일</button>)}</div>
  {state.status==='loading'&&<p role="status">횟수를 불러오는 중…</p>}
  {state.status==='error'&&<p role="alert" className="notice">횟수를 불러오지 못했어요. 관리자 계정으로 로그인했는지 확인해 주세요.</p>}
  {state.status==='ready'&&(rows.length===0?<p role="status">최근 {days}일 동안 기록된 판이 아직 없어요.</p>:<>
   <p role="status">모두 {total.toLocaleString('ko-KR')}판 · 활동 {rows.length}가지</p>
   <table className="activity-stats-table"><thead><tr><th scope="col">순위</th><th scope="col">활동</th><th scope="col">판 수</th></tr></thead>
    <tbody>{rows.slice(0,30).map((r,i)=><tr key={r.activityId}><td>{i+1}</td><th scope="row">{NAME.get(r.activityId)??r.activityId}</th><td>{r.plays.toLocaleString('ko-KR')}</td></tr>)}</tbody></table>
   {rows.length>30&&<p className="small">많이 한 순서로 30가지만 보여 줘요.</p>}
  </>)}
 </section><StoppedScreens load={stopped}/></>;
}
