import React, { useId } from 'react';
export function Icon({name, className = ''}: {name: string; className?: string}) {
 const paths: Record<string, React.ReactNode> = {
 grid:<><rect x="3" y="3" width="6" height="6" rx="1"/><rect x="15" y="3" width="6" height="6" rx="1"/><rect x="3" y="15" width="6" height="6" rx="1"/><rect x="15" y="15" width="6" height="6" rx="1"/></>,
 layers:<><path d="m3 7 9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4"/></>,
 star:<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z"/>,
 link:<><path d="m10 13 4-4M8 15l-1 1a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0M16 9l1-1a4 4 0 0 1 6 6l-5 5a4 4 0 0 1-6 0" transform="translate(0 1) scale(.92)"/></>,
 graph:<><path d="M6 6l12 3-6 11-6-14M6 6l6 14"/><circle cx="6" cy="6" r="2"/><circle cx="18" cy="9" r="2"/><circle cx="12" cy="20" r="2"/></>,
 chart:<><path d="M4 3v17h17M8 16v-4M13 16V6M18 16V9"/></>,
 compass:<><circle cx="12" cy="12" r="9"/><path d="m15 8-2 5-5 2 2-5z"/></>,
 news:<><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></>,
 pulse:<path d="M2 12h5l3-8 4 16 3-8h5"/>,
 github:<path fill="currentColor" stroke="none" d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.86c-2.78.6-3.37-1.18-3.37-1.18-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.89 1.52 2.34 1.08 2.91.83.09-.65.35-1.09.64-1.34-2.22-.25-4.56-1.11-4.56-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.03a9.6 9.6 0 0 1 5 0c1.91-1.3 2.75-1.03 2.75-1.03.55 1.38.2 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.85v2.76c0 .27.18.58.69.48A10 10 0 0 0 12 2Z"/>,
 calendar:<><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 11h18"/></>,
 people:<><circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6M18 15a5 5 0 0 1 3 4v2"/></>,
 flask:<path d="M8 3h8M9 3v7L4 19a1 1 0 0 0 1 2h14a1 1 0 0 0 1-2l-5-9V3M7 15h10"/>,
 book:<><path d="M12 5v16M12 5C9 3 5 3 2 4v15c4-1 7-1 10 2 3-3 6-3 10-2V4c-3-1-7-1-10 1Z"/></>,
 search:<><circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/></>,
 arrow:<path d="M5 12h14M13 6l6 6-6 6"/>,
 panel:<><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></>,
 close:<path d="m6 6 12 12M6 18 18 6"/>,
 globe:<><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></>
 };
 return <svg className={`atlas-icon ${className}`} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths["layers"]}</svg>;
}
export function PlaneGraphic({small = false}: {small?: boolean}) {
 const id = useId().replace(/:/g,'');
 const stacks = small ? [{x:132,y:101,s:1.0},{x:164,y:53,s:.74}] : [{x:114,y:222,s:1},{x:272,y:129,s:1.2},{x:286,y:37,s:.8}];
 return <svg className={`atlas-plane ${small ? 'atlas-plane-small' : ''}`} viewBox={small ? '0 0 260 230' : '0 0 410 340'} aria-hidden="true">
  <defs><linearGradient id={`plane-${id}`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="var(--atlas-plane-light)" stopOpacity=".55"/><stop offset="1" stopColor="var(--atlas-surface)" stopOpacity=".3"/></linearGradient></defs>
  <g className="blueprint-grid">{Array.from({length:8},(_,i)=><g key={i}><path d={`M${35+i*44} 22v300`}/><path d={`M20 ${45+i*35}l350 170`}/><path d={`M390 ${45+i*35} 20 ${215+i*35}`}/></g>)}</g>
  {stacks.map((stack,index)=><g key={index} transform={`translate(${stack.x} ${stack.y}) scale(${stack.s})`}><g className={`plane-stack plane-stack-${index}`}>
   {Array.from({length:4},(_,layer)=><g key={layer} transform={`translate(0 ${layer*20})`}><path d="m-84 0 84-32L84 0 0 32Z" fill={`url(#plane-${id})`} className="plane-fill"/><path d="m-84 0 84-32L84 0 0 32Z" className="plane-edge"/><path d="m-66 0 66-25L66 0 0 25Z M-84 0v6L0 38l84-32V0M0-32v64M-84 0H84" className="plane-detail"/></g>)}
   <path d="M0-64v200M-84 0v124M84 0v124" className="plane-guide"/>
   <path d="m-11 0 11-4 11 4-11 4Z" className="plane-center"/>
  </g></g>)}
  {Array.from({length:15},(_,i)=><circle key={i} className="signal-spark" cx={24+(i*71)%360} cy={20+(i*47)%280} r="1.2" style={{animationDelay:`${i*.35}s`}}/>)}
 </svg>;
}
export function WireGlobe() {
 return <svg viewBox="0 0 180 180" className="wire-globe" aria-hidden="true"><g className="globe-rotation"><circle cx="90" cy="90" r="76"/>{[16,34,54,70].map(r=><ellipse key={r} cx="90" cy="90" rx={r} ry="76"/>)}{[32,53,73,107,127,148].map((y,i)=><ellipse key={y} cx="90" cy={y} rx={[47,66,74,74,66,47][i]} ry="9"/>)}<path d="m90 14 47 18 25 35-9 60-63 39-58-37-18-39 30-57 89 115M44 33l109 94M14 90l123-58M32 129l130-62M90 14l-58 115M90 166l47-134M14 90h152"/></g></svg>;
}
