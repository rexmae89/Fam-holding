import React, {useEffect, useLayoutEffect, useRef, useState} from 'react'
import {flushSync} from 'react-dom'
import {ShowroomLight} from './Showroom'
import {smoothWheel} from './scroll'

export const reduced = typeof window==="undefined"?{matches:true}:window.matchMedia('(prefers-reduced-motion: reduce)')

// Coordinates follow the light ribbons, roof and lamps in the original 1962 x 802 artwork.
function LightPainting(){
  const ribbons = [
    'M-15 69 C111 50 131 93 231 127 S434 149 589 210 S719 268 849 272',
    'M-10 77 C87 33 125 142 267 78 S458 86 570 -33',
    'M-30 47 C121 82 128 11 194 -39',
    'M64 181 Q116 127 200 128 C312 120 361 159 418 171 L518 187 Q566 196 591 231',
    'M341 219 L357 231 Q396 237 449 239',
    'M591 235 L605 230 L609 222'
  ]
  return <svg className="lightPainting" viewBox="0 0 990 405" preserveAspectRatio="none" fill="none" aria-hidden="true">
    <defs>
      <radialGradient id="warmHalo"><stop stopColor="#fffce9"/><stop offset=".18" stopColor="#ffdc99" stopOpacity=".62"/><stop offset="1" stopColor="#f69232" stopOpacity="0"/></radialGradient>
    </defs>
    {ribbons.map((d,i)=><path key={i} pathLength="100" d={d} style={{'--delay':[0,1.1,.4,1.6,2.7,2.7][i]+'s'}} className={i>3?'beam':'trail'}/>)}
    <g className="lamps" fill="url(#warmHalo)">
      <ellipse cx="395" cy="235" rx="72" ry="15" transform="rotate(5 395 235)"/>
      <ellipse cx="605" cy="229" rx="25" ry="12"/>
      <ellipse cx="394" cy="235" rx="115" ry="1.8"/>
      <ellipse cx="605" cy="229" rx="60" ry="1.6"/>
      <ellipse cx="407" cy="365" rx="22" ry="57"/>
      <ellipse cx="603" cy="354" rx="18" ry="37"/>
    </g>
  </svg>
}

export function HeroScene({slides,index}){
  const scene=useRef(null)
  useLayoutEffect(()=>{
    const root=scene.current
    const hero=root.closest('.hero')
    let raf=0
    const reset=()=>{
      cancelAnimationFrame(raf)
      root.style.removeProperty('--lookX')
      root.style.removeProperty('--lookY')
    }
    const pointer=e=>{
      if(reduced.matches||e.pointerType!=='mouse'||hero.dataset.paused==='true')return
      cancelAnimationFrame(raf)
      raf=requestAnimationFrame(()=>{
        const bounds=hero.getBoundingClientRect()
        root.style.setProperty('--lookX',((e.clientX-bounds.left)/bounds.width-.5)*14+'px')
        root.style.setProperty('--lookY',((e.clientY-bounds.top)/bounds.height-.5)*8+'px')
      })
    }
    hero.addEventListener('pointermove',pointer,{passive:true})
    hero.addEventListener('pointerleave',reset)
    reduced.addEventListener('change',reset)
    return ()=>{
      cancelAnimationFrame(raf)
      hero.removeEventListener('pointermove',pointer)
      hero.removeEventListener('pointerleave',reset)
      reduced.removeEventListener('change',reset)
    }
  },[])
  return <div className="scene" ref={scene} aria-hidden="true">
    {slides.map(([pic],i)=><div key={pic} className={'heroArt '+(i===index?'lit':'')}>
      <div className="lens">
        <img src={'assets/'+pic+'.webp'} alt="" fetchPriority={i===0?'high':'low'}/>
        {pic==='hero'?<LightPainting/>:<ShowroomLight model={pic}/>}
      </div>
    </div>)}
  </div>
}

export function useSlideshow(){
  const ref=useRef(null)
  const [paused,setPaused]=useState(false)
  const [quiet,setQuiet]=useState(reduced.matches)
  const [idle,setIdle]=useState(typeof document!=="undefined"&&document.hidden)
  useEffect(()=>{
    let visible=true
    const sync=()=>setIdle(!visible||document.hidden)
    const observe=new IntersectionObserver(([entry])=>{
      visible=entry.intersectionRatio>=.3
      sync()
    },{threshold:[0,.3]})
    observe.observe(ref.current)
    const preference=()=>setQuiet(reduced.matches)
    reduced.addEventListener('change',preference)
    document.addEventListener('visibilitychange',sync)
    return ()=>{
      observe.disconnect()
      reduced.removeEventListener('change',preference)
      document.removeEventListener('visibilitychange',sync)
    }
  },[])
  return {ref,quiet,paused,stopped:idle||paused||quiet,toggle:()=>setPaused(v=>!v)}
}

// Use a shared cover only when going from a visible vehicle card into its gallery.
export function navigate(setRoute,next){
  const commit=()=>{setRoute(next);window.scrollTo({top:0,behavior:'instant'})}
  const link=Array.from(document.querySelectorAll('.carLink')).find(a=>a.dataset.route===next)
  const source=link?.querySelector('.cover')
  const rect=source?.getBoundingClientRect()
  if(!rect||rect.top>=innerHeight||rect.bottom<=0||reduced.matches||!document.startViewTransition){
    commit()
    return
  }
  source.style.viewTransitionName='vehicle'
  let target
  const transition=document.startViewTransition(()=>{
    flushSync(commit)
    target=document.querySelector('.gallery>.cover')
    if(target)target.style.viewTransitionName='vehicle'
  })
  transition.finished.finally(()=>{
    source.style.viewTransitionName=''
    if(target)target.style.viewTransitionName=''
  })
}

const revealGroups=[
 '.marque','.sectionTitle','.cards article','.catalogHelp','.story>*','.editorial img','.journey .wrap>*',
 '.steps h2','.steps>div>div','.faq>div:first-child','.faq details','.guideCopy','.request',
 '.footerLinks>div','.filters','.contactRow','.contactPic','.details','.details dl>div','.empty','.comparison'
]
export function usePageMotion(route){
  useEffect(()=>smoothWheel(reduced),[])
  useLayoutEffect(()=>{
    const root=document.documentElement
    let frame=0
    const hero=document.querySelector('.hero')
    const header=document.querySelector('header')
    let lastProgress=-1
    const update=()=>{
      frame=0
      const length=root.scrollHeight-innerHeight
      const heroHeight=hero?.offsetHeight
      header?.style.setProperty('--reading',length>0?Math.min(1,Math.max(0,scrollY/length)):0)
      header?.classList.toggle('scrolled',scrollY>20)
      if(!hero||!heroHeight||reduced.matches)return
      const progress=Math.min(1,Math.max(0,scrollY/heroHeight))
      if(progress===lastProgress)return
      lastProgress=progress
      hero.style.setProperty('--drift',progress*(innerWidth<731?38:76)+'px')
      hero.style.setProperty('--rise',-progress*30+'px')
      hero.style.setProperty('--shade',progress*.56)
    }
    const queue=()=>{if(!frame)frame=requestAnimationFrame(update)}
    const geometry=new ResizeObserver(queue)
    geometry.observe(document.body)
    window.addEventListener('scroll',queue,{passive:true})
    window.addEventListener('resize',queue)
    update()

    // Start only once per element. Nothing is hidden while waiting for JS.
    const active=new Set()
    const reveal=new IntersectionObserver(entries=>{
      if(reduced.matches)return
      for(const entry of entries){
        const el=entry.target
        if(!entry.isIntersecting)continue
        reveal.unobserve(el)
        if(el.contains(document.activeElement)||entry.boundingClientRect.bottom<80)continue
        const picture=el.matches('.editorial img')
        const card=el.matches('article,.catalogHelp')
        const siblings=Array.from(el.parentElement.children)
        const rank=card?siblings.filter(s=>s.offsetTop===el.offsetTop).indexOf(el):siblings.indexOf(el)
        const stagger=innerWidth<731&&!picture?0:Math.min(4,Math.max(0,rank))
        const distance=card?36:picture?42:el.matches('.marque,.details dl>div')?12:22
        const options={
          duration:picture?1160:card?930:770,
          delay:stagger*(picture?125:card?90:58),
          easing:'cubic-bezier(.19,.75,.22,1)',fill:'backwards'
        }
        // Keep scroll-linked transforms independent from the one-shot entrance.
        const start={opacity:0,translate:'0 '+distance+'px'}
        const end={opacity:getComputedStyle(el).opacity,translate:'0 0'}
        if(card){start.scale=.982;end.scale=1}
        if(picture){
          start.clipPath='inset(0 0 68% 0 round 12px)'
          end.clipPath='inset(0 round 12px)'
        }
        const animation=el.animate([start,end],options)
        active.add(animation)
        animation.onfinish=()=>active.delete(animation)
      }
    },{threshold:0,rootMargin:'0px 0px -2% 0px'})
    const stop=()=>{reveal.disconnect();for(const a of active)a.cancel();active.clear()}
    const configure=()=>{
      stop()
      if(!reduced.matches)document.querySelectorAll(revealGroups.join(',')).forEach(el=>reveal.observe(el))
      queue()
    }
    configure()
    reduced.addEventListener('change',configure)
    return ()=>{
      stop()
      reduced.removeEventListener('change',configure)
      window.removeEventListener('scroll',queue)
      window.removeEventListener('resize',queue)
      geometry.disconnect()
      cancelAnimationFrame(frame)
    }
  },[route])
}

export function trackLight(event){
  if(event.pointerType!=='mouse'||reduced.matches)return
  const el=event.currentTarget
  const box=el.getBoundingClientRect()
  el.style.setProperty('--mx',((event.clientX-box.left)/box.width*100).toFixed(1)+'%')
  el.style.setProperty('--my',((event.clientY-box.top)/box.height*100).toFixed(1)+'%')
}
