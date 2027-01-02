import {useState} from 'react';
import {Link} from 'react-router-dom';
import {readRecentActivities} from '../../application/recentActivities';
import {readFavorites} from '../../application/useActivityFavorites';
import {homeGame,mergedTargetId} from '../../domain/homeCatalog';

const MAX=3;
/** 옛 번호는 이어지는 활동으로 바꾸고, 지금 쓸 수 있는 활동만 겹치지 않게 남긴다. */
const live=(ids:Iterable<string>)=>[...new Set([...ids].map(id=>mergedTargetId(id)??id))].flatMap(id=>homeGame(id)??[]);

/**
 * 처음 화면의 '최근에 연 활동' 한 줄. 활동 화면을 연 때를 적은 것이라 '한 활동'이라고 하지 않는다. 이 기기에서 활동을 연 적이 있거나 즐겨찾기를 담은 선생님에게만 보인다.
 * 활동 이름이 모두 든 목록을 쓰므로, 적어 둔 것이 있을 때만 따로 받는다(UnifiedHomePage가 lazy로 부른다).
 */
export default function HomeMine(){
 const [{recent,favorites}]=useState(()=>({recent:live(readRecentActivities()),favorites:live(readFavorites())}));
 const shown=(recent.length?recent:favorites).slice(0,MAX);
 if(!shown.length)return null;
 return <section className="home-mine" aria-labelledby="home-mine-title" data-home-mine={recent.length?'recent':'favorites'}>
  <h2 id="home-mine-title">{recent.length?'최근에 연 활동':'⭐ 즐겨찾기'}</h2>
  <ul className="home-chips" onFocus={e=>e.target.scrollIntoView({block:'nearest',inline:'nearest'})}>{shown.map(g=><li key={g.type}><Link className="home-chip" to={`/play/${g.type}`} data-home-mine-link={g.type}><span aria-hidden="true">{g.emoji}</span> <span className="home-chip-name">{g.name}</span></Link></li>)}</ul>
  {favorites.length>0&&<Link className="home-more" to="/hub?fav=1" data-home-favorites>⭐ 즐겨찾기 {favorites.length}개 보기&nbsp;→</Link>}
 </section>;
}
