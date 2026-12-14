import {syncHead} from './seo'
import {Link,fileFor,readRoute} from './routes'
import React, {useEffect, useState, useRef, createContext, useContext} from 'react'
import {createRoot} from 'react-dom/client'
import {ArrowLeft, ArrowUpLeft, Bookmark, ChevronLeft, ChevronRight, ChevronDown, Phone, MapPin, Menu, X, Search, RotateCcw, Check, Copy, Maximize2, ArrowUp, CarFront, CalendarDays, Clock, MessageCircle, Navigation, Play, Pause} from 'lucide-react'
import '@fontsource-variable/vazirmatn'
import {BrandStrip,BuyerGuide,ImportIntro,Steps,FAQ,Compare,Share} from './Experience'
import './style.css'
import './editorial.css'
import {HeroScene,useSlideshow,usePageMotion,trackLight,navigate,reduced} from './Motion'
import './motion.css'

const Store = createContext()
const management = 'به مدیریت آقای ذبیحی'
const number = n => String(n).replace(/[0-9]/g, c=>'۰۱۲۳۴۵۶۷۸۹'[+c])
const clean = v => number(v).replace(/[٠-٩]/g,c=>'۰۱۲۳۴۵۶۷۸۹'[c.charCodeAt(0)-1632]).toLowerCase().replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\s‌-]/g,'')
const displayDate = v => { const d = new Date(v); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('fa-IR',{day:'numeric', month:'long',year:'numeric',timeZone:'UTC'}) }
const statuses = {inquiry:'استعلام موجودی', available:'موجود', sold:'فروخته شد'}
const pages = {home:'خانه',cars:'خودروها',import:'واردات خودرو',sold:'فروخته‌شده‌ها',about:'درباره ما',contact:'تماس با ما'}
const name = car => [car.brand,car.model].filter(Boolean).join(' ')
const tel = phone => 'tel:+98'+phone.slice(1)
function Instagram({size=20}) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" width={size} height={size} aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.3"/><circle cx="17.6" cy="6.6" r=".55" fill="currentColor"/></svg>
}
function Logo(){
  return <Link className="logo" href="#/" aria-label="فام هلدینگ، خانه"><img src="assets/fam.jpg" alt="FAM HOLDING"/></Link>
}
function External({href,children,...props}){
  return <Link href={href} target="_blank" rel="noopener noreferrer" {...props}>{children}</Link>
}
function Call({children, variant='gold'}){
  const {phone}=useContext(Store)
  return <Link className={'button '+variant} href={tel(phone)}><Phone size={18}/>{children||<bdi>{number(phone)}</bdi>}</Link>
}
function Header({page}){
  const {phone,saved}=useContext(Store)
  const [open,setOpen]=useState(false)
  useEffect(()=>{
    const close=e=>{if(e.key==='Escape')setOpen(false)}
    window.addEventListener('keydown',close)
    return ()=>window.removeEventListener('keydown',close)
  },[])
  return <header onClick={e=>{if(e.target.closest('a'))setOpen(false)}}>
    <div className="wrap headerbar">
      <button className="hamburger" aria-controls="primaryNav" aria-label="منو" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button>
      <Logo/>
      {open&&<div className="shade" onClick={()=>setOpen(false)}/>}
      <nav id="primaryNav" className={open?'open':''}>{Object.entries(pages).map(([id,label])=><Link href={'#/'+(id==='home'?'':id)} key={id} aria-current={page===id?'page':undefined}>{label}</Link>)}</nav>
      <div className="tools">
        <Link className="saved" href="#/saved" aria-label={'ذخیره‌شده‌ها، '+saved.length}><Bookmark size={21} fill={page==='saved'?'currentColor':'none'}/>{saved.length>0&&<em key={saved.length}>{number(saved.length)}</em>}</Link>
        <Link className="headerPhone" href={tel(phone)}><Phone size={17}/><bdi>{number(phone)}</bdi></Link>
      </div>
    </div>
  </header>
}
const brandSlides = [
  ['hero','FAM HOLDING','فام','هلدینگ','فروش و واردات مستقیم خودروهای لوکس از امارات','مشاهده خودروها','cars'],
  ['dubai','DIRECT IMPORT','از دبی تا','اردبیل','واردات خودرو از امارات با مشاوره فام هلدینگ','راهنمای واردات','import'],
  ['interior','SHOWROOM','بازدید از','نمایشگاه','برای هماهنگی بازدید حضوری در اردبیل با ما تماس بگیرید.','اطلاعات نمایشگاه','contact']
]
function Controls({index,count,change,playback}){
  const next=()=>change((index+1)%count)
  return <div dir="ltr" className="controls">
    <button aria-label="اسلاید بعدی" onClick={next}><ChevronLeft size={20}/></button>
    <button aria-label="اسلاید قبلی" onClick={()=>change((index+count-1)%count)}><ChevronRight size={20}/></button>
    <div className="progress">
      <b key={index}>0{index+1}</b>
      <span>{Array.from({length:count},(_,i)=>
        <button onClick={()=>change(i)} key={i} aria-label={'نمایش اسلاید '+(i+1)} aria-current={index===i} className={index===i?'current':''}>
          {index===i&&playback&&!playback.quiet&&<i className="timer" onAnimationEnd={next}/>}
        </button>
      )}</span>0{count}
    </div>
    {playback&&!playback.quiet&&<button className="playPause" aria-label={playback.paused?'پخش خودکار':'توقف پخش خودکار'} onClick={playback.toggle}>
      {playback.paused?<Play size={14} fill="currentColor"/>:<Pause size={14} fill="currentColor"/>}
    </button>}
  </div>
}
function Hero({cars}){
  const featured=cars.filter(car=>car.featured&&car.images?.[0]?.edited).slice(0,3)
  const slides=featured.length?featured.map(car=>[
    car.images[0].edited.replace(/\.webp$/,''),'FAM HOLDING','فام','هلدینگ',
    name(car),'مشخصات خودرو','cars/'+car.id,car
  ]):brandSlides
  const {address}=useContext(Store)
  const [index,change]=useState(0)
  const [,cap,title,end,sub,cta,target,vehicle]=slides[index]
  const playback=useSlideshow()
  const touch=useRef(null)
  function swipe(e){
    if(!touch.current)return
    const finger=e.changedTouches[0]
    const dx=finger.clientX-touch.current.clientX
    const dy=finger.clientY-touch.current.clientY
    if(Math.abs(dx)>Math.max(55,Math.abs(dy)*1.3))change((index+(dx<0?1:slides.length-1))%slides.length)
    touch.current=null
  }
  return <section ref={playback.ref} className={vehicle?"hero collectionHero":"hero"} data-paused={playback.stopped} aria-label="معرفی فام هلدینگ"
    onTouchStart={e=>touch.current=e.touches.length===1?e.touches[0]:null} onTouchEnd={swipe}>
    <HeroScene slides={slides} index={index}/>
    <div className="wrap heroInner">
      <div className={'heroText slide'+index} key={vehicle?"showroom":target} aria-live={playback.stopped?'polite':'off'}>
        <div className="kicker">{vehicle?<span className="management">{management}</span>:cap}</div>
        <h1>{title} <span>{end}</span></h1>
        {vehicle?<div className="modelStack">
          {slides.map((slide,i)=><div className="modelCopy" key={slide[6]} aria-hidden={i!==index}>
            <p>{slide[4]}<bdi className="heroYear">{number(slide[7].year)}</bdi></p>
            <div className="heroCaption">{slide[7].caption}</div>
          </div>)}
        </div>:<>
          <p>{sub}</p>
          <div className="heroCaption">{['از انتخاب مدل تا بازدید در اردبیل، همراه شماییم.','پیش از سفارش، هزینه‌ها و شرایط ورود خودرو را بررسی کنید.','خودرو را از نزدیک ببینید و جزئیاتش را با ما بررسی کنید.'][index]}</div>
        </>}
        <div className="buttons"><Link className="button gold" href={'#/'+target}>{cta}<ArrowLeft size={20}/></Link><Link className="button outline" href="#/consult"><MessageCircle size={19}/>مشاوره خرید</Link></div>
      </div>
      <div className="heroFoot">
        <Link className="location" href="#/contact"><MapPin size={17}/>{address}</Link>
        <Controls index={index} count={slides.length} change={change} playback={playback}/>
      </div>
    </div>
  </section>
}
function SectionTitle({children,link,label}){
 const Heading=link?'h2':'h1'
 return <div className="sectionTitle"><Heading className="pageHeading">{children}</Heading>{link&&<Link href={link}>{label}<ArrowLeft size={20}/></Link>}</div>
}
function Save({car}){
  const {saved,toggle}=useContext(Store)
  const active=saved.includes(car.id)
  return <button className="save" aria-pressed={active} aria-label={(active?'حذف از ذخیره‌شده‌ها، ':'ذخیرهٔ ')+name(car)} onClick={()=>toggle(car.id)}><Bookmark size={19} fill={active?'currentColor':'none'}/></button>
}
function Photo({image,alt}){
  if(image?.edited) return <img style={{"--zoom":image.editedZoom??1.34,"--y":(image.editedY??54)+'%'}} src={'assets/'+image.edited} alt={alt?alt+'، تصویر ویرایش‌شده':''}/>
  return image?<img src={'assets/'+image.src} alt={alt} style={{'--y':(image.y??50)+'%','--zoom':image.zoom||1}}/>:<CarFront aria-label="بدون تصویر"/>
}
function Cards({list,guide=false}){
 return <div className="cards">{list.map(car=><article key={car.id} onPointerMove={trackLight}>
   <Link className="carLink" href={'#/cars/'+car.id}>
    <div className="cover"><Photo image={car.images?.[0]} alt={name(car)}/></div>
    <div className="cardInfo"><div><h3>{name(car)}</h3>{car.year&&<small>{number(car.year)}</small>}</div>
    <div className="specLine">{car.highlights?.map(x=><span key={x}>{x}</span>)}</div>
    <div className="cardFoot"><span className={car.status}>{statuses[car.status]}</span><span>جزئیات خودرو <ChevronLeft size={17}/></span></div></div>
   </Link>
   {!car.album&&<Save car={car}/>}
 </article>)}
 {guide&&<aside className="catalogHelp">
  <div className="kicker">FAM CONSULTING</div>
  <h3>هنوز بین دو مدل مردد هستید؟</h3>
  <p>خودروها را ذخیره کنید و مشخصاتشان را کنار هم ببینید. برای بررسی هزینهٔ واردات و شرایط خرید هم می‌توانید با ما مشورت کنید.</p>
  <div className="buttons"><Link href="#/consult" className="button gold">مشاوره خرید<ArrowLeft size={17}/></Link><Link href="#/saved" className="button outline">ذخیره‌شده‌ها</Link></div>
 </aside>}</div>
}
function Home(){
  const info=useContext(Store)
  const {vehicles}=info
  const current=vehicles.filter(v=>!v.album&&v.status!=='sold').sort((a,b)=>Number(!!b.featured)-Number(!!a.featured))
  return <><Hero cars={current}/><BrandStrip cars={current}/><section className="wrap block">
    <SectionTitle link="#/cars" label="مشاهده همه">خودروهای منتخب</SectionTitle>
    {current.length?<Cards list={current.slice(0,3)}/>:<Empty/>}
  </section><About compact/><ImportIntro compact/><FAQ/><BuyerGuide compact {...info}/></>
}
function Empty({sold,saved,reset}){
 const {soldHighlight,stockHighlight}=useContext(Store)
 return <div className="empty">
   {saved?<Bookmark/>:<CarFront/>}
   <h3>{reset?'خودرویی با این مشخصات پیدا نشد':saved?'هنوز خودرویی ذخیره نکرده‌اید':sold?'آرشیو فروش در اینستاگرام':'برای موجودی روز با ما در ارتباط باشید'}</h3>
   {reset?<button className="button outline" onClick={reset}><RotateCcw size={17}/>حذف فیلترها</button>:saved?<Link className="button gold" href="#/cars">مشاهده خودروها<ArrowLeft size={18}/></Link>:<>
   <p>{sold?'تصاویر خودروهای فروخته‌شده را در هایلایت «فروخته شد» فام هلدینگ ببینید.':'آخرین خودروهای نمایشگاه را در هایلایت «موجودی» ببینید.'}</p>
   <External className="button outline" href={sold?soldHighlight:stockHighlight}><Instagram/>مشاهده هایلایت</External></>}
 </div>
}
function Listing({page,query}){
 const {vehicles,saved,stockHighlight}=useContext(Store)
 const sold=page==='sold', bookmarks=page==='saved'
 const initial=bookmarks?vehicles.filter(c=>!c.album&&saved.includes(c.id)):vehicles.filter(c=>!c.album&&(c.status==='sold')===sold)
 const keys={brand:'برند',model:'مدل',year:'سال ساخت',status:'وضعیت'}
 const [filters,setFilters]=useState(()=>Object.fromEntries(new URLSearchParams(query)))
 const update=f=>{
   setFilters(f)
   const params=new URLSearchParams(Object.entries(f).filter(([,v])=>v))
   history.replaceState(null,'',fileFor('#/'+page+(params.size?'?'+params:'')))
 }
 const terms=(filters.q||'').trim().split(/\s+/).map(clean)
 const list=initial.filter(c=>{
   const haystack=clean([name(c),c.english,c.year].join(' '))
   return terms.every(term=>haystack.includes(term))&&Object.keys(keys).every(k=>!filters[k]||String(c[k])===filters[k])
 })
 return <section className="wrap page">
  <SectionTitle>{sold?'خودروهای فروخته‌شده':bookmarks?'ذخیره‌شده‌ها':'موجودی خودروها'}</SectionTitle>
  {!bookmarks&&!sold&&<div className="hint"><p>برای تأیید موجودی و قیمت روز خودروهای معرفی‌شده با نمایشگاه تماس بگیرید.</p><External href={stockHighlight}><Instagram size={18}/>موجودی در اینستاگرام<ArrowUpLeft size={16}/></External></div>}
  {initial.length>0&&!bookmarks&&<div className="filters">
    <label className="search"><Search size={20}/><input aria-label="جستجوی خودرو" value={filters.q||''} onChange={e=>update({...filters,q:e.target.value})} placeholder="جستجوی نام خودرو..." /></label>
    {Object.entries(keys).map(([k,label])=>{
      if(sold&&k==='status')return null
      const options=k==='status'?['available','inquiry']:[...new Set(initial.filter(v=>k!=='model'||!filters.brand||v.brand===filters.brand).map(v=>v[k]).filter(Boolean))]
      return <label key={k}><select aria-label={label} value={filters[k]||''} onChange={e=>update({...filters,...(k==='brand'?{model:''}:{}),[k]:e.target.value})}>
        <option value="">{label}</option>{options.map(v=><option key={v} value={v}>{statuses[v]||number(v)}</option>)}
      </select><ChevronDown size={16}/></label>
    })}
    <button disabled={!Object.values(filters).some(Boolean)} onClick={()=>update({})} aria-label="پاک کردن فیلترها"><RotateCcw size={18}/></button>
  </div>}
  {!bookmarks&&!sold&&initial.length>0&&<div className="resultsBar" role="status">
    <span>{number(list.length)} خودرو از {number(initial.length)}</span>
    {saved.length>0&&<Link href="#/saved">{saved.length>=2?'مقایسهٔ خودروها':'ذخیره‌شده‌ها'} ({number(saved.length)}) <ArrowLeft size={16}/></Link>}
  </div>}
  {bookmarks&&list.length>=2&&<Compare cars={list} number={number} name={name}/>}
  {bookmarks&&list.length===1&&<div className="hint solo"><p>یک خودروی دیگر ذخیره کنید تا مشخصاتشان را کنار هم ببینید.</p><Link href="#/cars">انتخاب خودرو<ArrowLeft size={17}/></Link></div>}
  {list.length?<Cards list={list} guide={!sold&&!bookmarks&&list.length===initial.length}/>:<Empty reset={initial.length?()=>update({}):null} sold={sold} saved={bookmarks}/>}
  {!bookmarks&&<div className="catalogCTA"><span>دنبال خودروی دیگری هستید؟</span><Link className="textLink" href="#/consult">مشاوره خرید<ArrowLeft size={17}/></Link></div>}
 </section>
}
function Gallery({car}){
  const [i,change]=useState(0)
  const dialog=useRef(null)
  const images=car.images||[]
  const many=images.length>1
  const artwork=images[i]?.renderOnly
  const alt=name(car)+(artwork?'، نمای بازسازی‌شده':'، کاور پست فام هلدینگ')
  return <div className="gallery">
    <div className="cover"><Photo key={i} image={images[i]} alt={name(car)}/></div>
    {images[i]?.edited&&<p className="editNote">این نما با هوش مصنوعی از روی تصویر مجموعه بازسازی شده است.</p>}
    {!car.album&&<Save car={car}/>}
    {!!images.length&&<button className="expand" onClick={()=>dialog.current.showModal()}><Maximize2 size={16}/>{artwork?'نمایش تصویر کامل':'مشاهده کاور اصلی'}</button>}
    {many&&<div className="thumbs">{images.map((item,n)=><button key={n} aria-label={'تصویر '+(n+1)} className={'cover '+(i===n?'selected':'')} onClick={()=>change(n)}><Photo image={item} alt=""/></button>)}</div>}
    <dialog aria-label={alt} ref={dialog} onClick={e=>{if(e.target===dialog.current)dialog.current.close()}} onKeyDown={e=>{
      if(!many)return
      if(e.key==='ArrowLeft')change((i+1)%images.length)
      if(e.key==='ArrowRight')change((i+images.length-1)%images.length)
    }}>
      <div className="lightbox">
        <button className="close" aria-label="بستن" onClick={()=>dialog.current.close()}><X/></button>
        {images[i]&&<img key={i} src={'assets/'+images[i].src} alt={alt}/>}
        {many&&<Controls index={i} count={images.length} change={change}/>}
        <p>{artwork?alt:<>کاور اصلی پست فام هلدینگ<br/>قیمت روی تصویر مربوط به زمان انتشار است.</>}</p>
      </div>
    </dialog>
  </div>
}
function Detail({car,origin}){
 const back=origin|| (car.status==='sold'?'#/sold':'#/cars')
 const {instagram}=useContext(Store)
 const sold=car.status==='sold'
 const fields={...(car.year&&{'سال ساخت':number(car.year)}),...car.specs}
 return <div className="wrap page">
   <Link className="back" href={back}><ChevronRight size={18}/>بازگشت به {back.startsWith('#/saved')?'ذخیره‌شده‌ها':back.startsWith('#/sold')?'فروخته‌شده‌ها':'خودروها'}</Link>
   <div className="split">
     <div><Gallery car={car}/><Share title={name(car)+' | فام هلدینگ'}/></div>
     <div className="details">
       <div className="kicker">{car.english}</div><h1>{name(car)}</h1>
       <span className={car.status}>{statuses[car.status]}</span>
       <p>{car.description}</p>
       <dl>{Object.entries(fields).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
       {car.note&&<p className="specNote">{car.note}</p>}
       {(car.updated||car.date)&&<div className="date"><CalendarDays size={16}/>{car.updated?'آخرین به‌روزرسانی':'تاریخ معرفی'} {displayDate(car.updated||car.date)}</div>}
       {sold?<p>این خودرو فروخته شده است. برای گزینه‌های مشابه با ما تماس بگیرید.</p>:car.price&&car.status==='available'?<h3>{car.price}</h3>:!car.note&&<p>برای اطلاع از قیمت و موجودی امروز تماس بگیرید.</p>}
       <div className="buttons"><Call>{sold?'مشاوره خرید':'استعلام تلفنی'}</Call>
       {car.post&&<External className="button outline" href={instagram+'reel/'+car.post+'/'}><Instagram size={18}/>پست اصلی</External>}</div>
       <Link href={'#/consult?car='+encodeURIComponent(car.id)} className="textLink advice">درخواست مشاوره برای این مدل<ArrowLeft size={17}/></Link>
     </div>
   </div>
 </div>
}
function ShowroomFilm(){
 const dialog=useRef(null)
 const player=useRef(null)
 const [failed,setFailed]=useState(false)
 function open(){
   const video=player.current
   setFailed(false)
   video.src=matchMedia('(orientation: portrait)').matches?'assets/fam-film-mobile.mp4':'assets/fam-film.mp4'
   dialog.current.showModal()
   video.play().catch(()=>{ /* Native controls remain available if playback requires another tap. */ })
 }
 function release(){
   const video=player.current
   video.pause()
   video.removeAttribute('src')
   video.load()
 }
 return <>
   <button className="filmLaunch" aria-haspopup="dialog" onClick={open}>
     <Play size={14} fill="currentColor" aria-hidden="true"/> تماشای تیزر
   </button>
   <dialog className="famFilm" ref={dialog} aria-label="تیزر فام هلدینگ" onClose={release}
     onClick={e=>{if(e.target===e.currentTarget)dialog.current.close()}}>
     <button aria-label="بستن تیزر" onClick={()=>dialog.current.close()}><X size={21}/></button>
     <video dir="ltr" ref={player} playsInline controls preload="none" aria-label="معرفی فام هلدینگ اردبیل"
       onError={()=>{if(player.current?.hasAttribute('src'))setFailed(true)}}/>
     {failed&&<p role="alert">ویدیو بارگیری نشد. دوباره تلاش کنید.</p>}
   </dialog>
 </>
}
function About({compact=false}){
 const {instagram}=useContext(Store)
 const Heading=compact?'h2':'h1'
 return <section className={'wrap about '+(compact?'compact':'page')}>
   <div className="story">
     <div className="kicker"><span className="management">فام هلدینگ، {management}</span></div>
     <Heading className="pageHeading">هر انتخاب، <span>یک امضا</span></Heading>
     <p>برای یکی، صدای موتور مازراتی دلیل انتخاب است. برای دیگری، آرامش کابین یک مرسدس در جاده. در فام هلدینگ، گفت‌وگو را از سلیقهٔ شما شروع می‌کنیم.</p>
     <p>در نمایشگاه فام هلدینگ اردبیل، خودروهای لوکس را از امارات وارد می‌کنیم. از مقایسهٔ مدل‌ها و بررسی کارکرد تا هماهنگی بازدید، با ما دربارهٔ جزئیاتی حرف بزنید که برایتان مهم‌اند.</p>
     {!compact&&<p>اگر هنوز بین دو مدل مردد هستید، هر دو را در ویترین ذخیره کنید. در صفحهٔ ذخیره‌شده‌ها می‌توانید مشخصاتشان را کنار هم بخوانید و برای بررسی قیمت روز و وضعیت بدنه با نمایشگاه تماس بگیرید.</p>}
     <div className="buttons"><Link className="button gold" href={compact?'#/about':'#/contact'}>{compact?'درباره فام هلدینگ':'هماهنگی بازدید'}<ArrowLeft size={18}/></Link>
     <External href={instagram} className="button outline"><Instagram/>اینستاگرام</External></div>
     <Link className="textLink advice" href="#/cars/mercedes">گالری مرسدس بنزهای نمایشگاه<ArrowLeft size={17}/></Link>
   </div>
   <div className="editorial">
     <img loading="lazy" src="assets/portrait.webp" alt="پرترهٔ ویرایش‌شده در نمایشگاه فام هلدینگ"/>
     <img loading="lazy" src="assets/star.webp" alt="تصویر ویرایش‌شده مرسدس بنزهای نمایشگاه"/>
     <span dir="ltr">FAM HOLDING <i/> ARDABIL</span>
     <ShowroomFilm/>
   </div>
 </section>
}
function Contact(){
 const {address,instagram,phone,hours,whatsapp,map}=useContext(Store)
 const [copy,setCopy]=useState('')
 async function copyInfo(t){
   try {await navigator.clipboard.writeText(t);setCopy(t)}catch{setCopy('failed')}
   setTimeout(()=>setCopy(''),2300)
 }
 return <section className="wrap page contact">
   <SectionTitle>تماس با ما</SectionTitle>
   <div className="split">
    <div>
     <p>برای استعلام قیمت، مشاورهٔ واردات یا هماهنگی بازدید از نمایشگاه با ما در ارتباط باشید.</p>
     {[[Phone,'مشاوره و فروش',phone,tel(phone)],[MapPin,'نشانی نمایشگاه',address,map],[Instagram,'اینستاگرام','@famholding_ardebil',instagram],[Clock,'ساعت کاری',hours],[MessageCircle,'واتساپ',whatsapp?'پیام به نمایشگاه':null,whatsapp]].filter(x=>x[2]).map(([Icon,k,v,url])=>
       <div className="contactRow" key={k}>
        <Icon/><div><small>{k}</small>{url?<Link href={url} target={v===phone?'_self':'_blank'} rel="noreferrer"><bdi>{number(v)}</bdi>{v!==phone&&<ArrowUpLeft size={16}/>}</Link>:v}</div>
        {(v===phone||v===address)&&<button aria-label={'کپی '+k} onClick={()=>copyInfo(v)}>{copy===v?<Check/>:<Copy size={18}/>}</button>}
       </div>)}
     <span role="status">{copy==='failed'?'برای کپی، متن را انتخاب کنید.':copy?'کپی شد':''}</span>
     <div className="buttons"><Call>تماس با نمایشگاه</Call>{map&&<External className="button outline" href={map}><Navigation size={17}/>مسیریابی</External>}</div>
    </div>
    <div className="contactPic"><img src="assets/star.webp" alt="نمای ویرایش‌شده از خودروهای نمایشگاه فام هلدینگ"/></div>
   </div>
 </section>
}
function Footer(){
 const {address,phone,instagram}=useContext(Store)
 return <footer><div className="wrap">
   <div className="footerLinks">
     <div><Logo/><div className="footerManager">{management}</div><p>فروش و واردات مستقیم خودروهای لوکس از امارات</p></div>
     <div><h3>ویترین فام</h3><Link href="#/cars">خودروها</Link><Link href="#/saved">ذخیره‌شده‌ها و مقایسه</Link><Link href="#/sold">فروخته‌شده‌ها</Link></div>
     <div><h3>همراه شما</h3><Link href="#/import">راهنمای واردات</Link><Link href="#/consult">مشاوره خرید</Link><Link href="#/about">درباره ما</Link></div>
     <div><h3>نمایشگاه اردبیل</h3><Link href="#/contact"><MapPin size={18}/>{address}</Link><Link href={tel(phone)}><Phone size={17}/><bdi>{number(phone)}</bdi></Link><External href={instagram}><Instagram size={18}/><bdi>@famholding_ardebil</bdi></External></div>
   </div>
   <div className="footerBottom"><span>تمامی حقوق این وب‌سایت متعلق به فام هلدینگ است.</span><button aria-label="بازگشت به بالا" onClick={()=>window.scrollTo({top:0,behavior:reduced.matches?'auto':'smooth'})}><ArrowUp size={18}/></button><span dir="ltr">© FAM HOLDING</span></div>
 </div></footer>
}
export function App({data,initialRoute}){
 const [route,setRoute]=useState(()=>initialRoute||readRoute())
 const [saved,setSaved]=useState(()=>{
   try{
     const ids=JSON.parse(localStorage.getItem('fam-saved')||'[]')
     return data.vehicles.filter(v=>!v.album&&Array.isArray(ids)&&ids.includes(v.id)).map(v=>v.id)
   }catch{return []}
 })
 function toggle(id){
   const next=saved.includes(id)?saved.filter(v=>v!==id):[...saved,id]
   setSaved(next)
   try{localStorage.setItem('fam-saved',JSON.stringify(next))}catch{}
 }
 useEffect(()=>{
   const nav=()=>navigate(setRoute,readRoute())
   const visit=e=>{
     const link=e.target.closest('a[data-route]')
     if(!link||e.defaultPrevented||e.button!==0||e.ctrlKey||e.shiftKey||e.metaKey||e.altKey)return
     e.preventDefault()
     const prior=readRoute(), next=link.dataset.route
     const origin=next.startsWith('#/cars/')&&/^#\/(cars|saved|sold)(\?|$)/.test(prior)?prior:null
     if(next!==prior)history.pushState({origin},'',link.href)
     nav()
   }
   document.addEventListener('click',visit)
   window.addEventListener('popstate',nav)
   return ()=>{document.removeEventListener('click',visit);window.removeEventListener('popstate',nav)}
 },[])
 const [path,query]=route.replace(/^#\/?/,'').split(/\?(.*)/s)
 usePageMotion(route)
 const [page='home',id]=(path||'home').split('/')
 const car=page==='cars'&&data.vehicles.find(v=>v.id===id)
 const missing=(!Object.hasOwn(pages,page)&&!['saved','consult'].includes(page))||!!(id&&!car)||path.split('/').length>2
 const origin=typeof history!=='undefined'&&/^#\/(cars|sold|saved)(\?|$)/.test(history.state?.origin)?history.state.origin:null
 useEffect(()=>syncHead(data,missing?'missing':car?path:page),[data,route])
 return <Store.Provider value={{...data,saved,toggle}}>
   <Header key={"header-"+path} page={car?.status==='sold'?'sold':page}/>
   <main key={route} data-page={page}>{missing?<section className="wrap empty"><h1>صفحه پیدا نشد</h1><p>برای دیدن مدل‌های معرفی‌شده به فهرست خودروها برگردید.</p><Link className="button gold" href="#/cars">مشاهدهٔ خودروها</Link></section>:car?<Detail car={car} origin={origin}/>:['cars','sold','saved'].includes(page)?<Listing page={page} query={query}/>:page==='about'?<><About/><ImportIntro compact/><FAQ/></>:page==='contact'?<><Contact/><BuyerGuide compact {...data}/></>:page==='import'?<><ImportIntro/><Steps/><BuyerGuide compact {...data}/><FAQ/></>:page==='consult'?<><BuyerGuide {...data} car={name(data.vehicles.find(v=>v.id===new URLSearchParams(query).get('car'))||{})}/><FAQ/></>:<Home/>}</main>
   <Footer/>
 </Store.Provider>
}
if(typeof document!=='undefined'){
const root=createRoot(document.getElementById('root'))
fetch('catalog.json',{cache:'no-cache'}).then(r=>r.json()).then(data=>root.render(<App data={data}/>)).catch(()=>root.render(<section className="empty"><h1>فام هلدینگ</h1><p>بارگذاری اطلاعات انجام نشد.</p><button className="button gold" onClick={()=>location.reload()}>تلاش دوباره</button></section>))

}
