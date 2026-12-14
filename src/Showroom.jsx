import React from 'react'

// Optical centres and daytime running lights measured in the 1000 × 563 photo frame.
// The floor highlight belongs to the same image layer as its light source.
const lighting = {
  c300: {
    ceiling: 'M26 0 251 154H743L965 0',
    trim: 'M365 305Q380 307 411 321L407 327 M638 305Q622 307 591 321L596 327',
    lamps: [[391,320,380,461],[611,320,621,461]],
    tint:'#ffb34e', core:'#fff1cb',
  },
  s550: {
    ceiling: 'M105 0 252 138H745L899 0',
    trim: 'M332 303Q328 327 366 326 M339 293Q368 300 375 330 M347 294Q373 302 381 332 M668 302Q674 327 636 326 M662 293Q633 300 627 330 M655 294Q628 302 621 332',
    lamps:[[355,317,348,488],[648,317,647,488]],
    tint:'#ffcd8b', core:'#fff9e7',
  },
  quattroporte: {
    ceiling: 'M19 0 281 130H728L984 0',
    trim: 'M325 306Q331 322 370 336L375 345L350 340 M676 306Q670 322 631 336L626 345L651 340',
    lamps:[[334,326,341,519],[668,326,659,519]],
    tint:'#ffe1b9', core:'#fffefa',
  },
}
export function ShowroomLight({model}){
  const profile=lighting[model]
  if(!profile)return null
  const {lamps,trim,ceiling,tint,core}=profile
  const id='headlamp-'+model
  const halo='url(#'+id+')'
  return <svg className="showroomLight" viewBox="0 0 1000 563" preserveAspectRatio="none" fill="none" aria-hidden="true">
    <defs>
      <radialGradient id={id}>
        <stop stopColor="white"/>
        <stop offset=".09" stopColor={core} stopOpacity=".98"/>
        <stop offset=".23" stopColor={tint} stopOpacity=".66"/>
        <stop offset=".48" stopColor={tint} stopOpacity=".25"/>
        <stop offset=".76" stopColor={tint} stopOpacity=".055"/>
        <stop offset="1" stopColor={tint} stopOpacity="0"/>
      </radialGradient>
    </defs>
    <g className="studioRail" strokeLinejoin="round" strokeLinecap="round">
      <path d={ceiling} stroke="#ffc266" strokeWidth="7" strokeOpacity=".12"/>
      <path d={ceiling} stroke="#fff4dd" strokeWidth="2" pathLength="100" className="railTrace"/>
    </g>
    <g className="lampPower">
      <path d={trim} stroke={core} strokeWidth={model==='s550'?1.25:2.1} strokeLinecap="round" strokeLinejoin="round" opacity=".92"/>
      {lamps.map(([x,y,fx,fy])=><g key={x} fill={halo}>
        <ellipse cx={x} cy={y} rx="91" ry="56" opacity=".55"/>
        <ellipse cx={x} cy={y} rx="32" ry="16"/>
        <ellipse cx={x} cy={y} rx="12" ry="11"/>
        <ellipse cx={x} cy={y} rx="8" ry="5" fill="#ffffef"/>
        <ellipse cx={x} cy={y} rx="137" ry="1.7" opacity=".78"/>
        <ellipse cx={x} cy={y} rx="178" ry="6" opacity=".18"/>
        <g transform={'translate('+fx+' '+fy+') rotate('+(fx<500?5:-5)+')'}>
          <ellipse rx="82" ry="88" opacity=".25"/>
          <ellipse rx="28" ry="75" opacity=".5"/>
          <ellipse rx="70" ry="6" opacity=".29"/>
          <ellipse rx="7" ry="52" opacity=".54"/>
        </g>
      </g>)}
    </g>
  </svg>
}
