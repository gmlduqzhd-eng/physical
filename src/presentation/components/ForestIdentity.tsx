/** 로고: 윙크하며 달리는 물방울과 두 빛깔 이름. 모든 화면의 머리글이 쓴다. */
export function ForestBrand({subtitle}:{subtitle?:string}){
 return <><svg className="forest-brand-mark" viewBox="-22 0 122 104" aria-hidden="true"><defs><linearGradient id="sprint-drop" x1="0" y1="0" x2="1" y2="1"><stop className="sprint-light" offset="0"/><stop className="sprint-deep" offset="1"/></linearGradient></defs>
  <g className="sprint-wind" strokeWidth="6" strokeLinecap="round"><path d="M-14 50h20"/><path d="M-18 66h22"/><path d="M-10 82h18"/></g>
  <g transform="rotate(12 50 60)"><path d="M57 5C44 24 15 42 15 64a35 35 0 0 0 70 0C85 46 67 31 57 5Z" fill="url(#sprint-drop)"/><ellipse cx="34" cy="32" rx="6" ry="11" fill="white" opacity=".5" transform="rotate(28 34 32)"/><ellipse cx="44" cy="64" rx="4.2" ry="5.6" className="sprint-face"/><path d="M60 64q5-5 10 0" fill="none" className="sprint-face-line" strokeWidth="3.4" strokeLinecap="round"/><path d="M47 76q8 8 16 0z" fill="white" className="sprint-face-line" strokeWidth="2.2" strokeLinejoin="round"/></g>
 </svg><span className="forest-brand-name">땀방울 <em>원정대</em>{subtitle&&<small>{subtitle}</small>}</span></>;
}

export function ForestOrbit(){
 return <div className="forest-orbit" aria-hidden="true"><span className="forest-ring forest-ring-back"/><span className="forest-ring"/><span className="forest-orbit-label">MOVE · CONNECT · PLAY</span></div>;
}
