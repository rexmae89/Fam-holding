// Interpolate discrete wheel steps on the native document. No wrapper, synthetic
// scrollbar, or time-dependent "pixels per frame" speed. Touch keeps OS inertia.
export function smoothWheel(reduced){
  let frame=0, position=0, goal=0, last=0, previous=0
  let precisionUntil=0
  const root=document.scrollingElement
  const stop=()=>{
    cancelAnimationFrame(frame)
    frame=0
  }
  function advance(now){
    if(reduced.matches||Math.abs(scrollY-previous)>2||document.querySelector('dialog[open]')){
      stop()
      return
    }
    const dt=Math.max(1,Math.min(80,now-last))
    last=now
    position+=(goal-position)*(1-Math.exp(-dt/89))
    if(Math.abs(position-goal)<.65)position=goal
    window.scrollTo({top:position,behavior:'instant'})
    previous=window.scrollY
    frame=position===goal?0:requestAnimationFrame(advance)
  }
  function onWheel(e){
    const units=e.deltaMode,dy=e.deltaY, now=performance.now()
    // Leave pixel-precise trackpads, zoom, horizontal gestures and scrollable
    // controls alone. Keep the whole gesture native after a small/fractional step.
    if(!units&&(Math.abs(dy)<50||!Number.isInteger(dy)||e.deltaX))precisionUntil=now+220
    if(reduced.matches||!e.cancelable||e.defaultPrevented||!dy||now<precisionUntil||
      e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.deltaX||
      e.target.closest?.('nav.open,dialog,textarea,select,input,[contenteditable],.tableWrap,.thumbs')||
      document.querySelector('dialog[open]')){
      stop()
      return
    }
    const limit=root.scrollHeight-innerHeight
    if(limit<=0)return
    if(!frame||Math.sign(dy)!==Math.sign(goal-position)||Math.abs(scrollY-previous)>2){
      stop()
      position=goal=previous=window.scrollY
      last=now-8
    }
    const step=dy*(units===1?32:units===2?innerHeight*.9:1)
    goal=Math.min(limit,Math.max(0,goal+step))
    if(goal===position)return
    e.preventDefault()
    if(!frame)frame=requestAnimationFrame(advance)
  }
  const interrupts=['pointerdown','touchstart','keydown','hashchange','blur','resize']
  window.addEventListener('wheel',onWheel,{passive:false})
  interrupts.forEach(type=>window.addEventListener(type,stop,{passive:true}))
  reduced.addEventListener('change',stop)
  return ()=>{
    stop()
    window.removeEventListener('wheel',onWheel)
    interrupts.forEach(type=>window.removeEventListener(type,stop))
    reduced.removeEventListener('change',stop)
  }
}
