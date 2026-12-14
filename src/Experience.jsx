import {Link,fileFor,readRoute} from './routes'
import React,{useState} from 'react'
import {ArrowLeft,ArrowUpLeft,Check,Plus,Copy,MessageSquare,Phone,ChevronLeft,Scale,MoveLeft,Compass,ClipboardList,KeyRound,Share2,ArrowRight} from 'lucide-react'

const brands=[
 ['مرسدس بنز','mercedes','Mercedes-Benz'],
 ['پورشه','porsche','PORSCHE'],
 ['مازراتی','maserati','MASERATI'],
 ['کیا','kia','KIA'],
 ['هیوندای','hyundai','HYUNDAI']
]
export function BrandStrip({cars}){
 const active=brands.filter(([brand])=>cars.some(car=>car.brand===brand))
 if(!active.length)return null
 return <section className="brandStrip" aria-label="خودروها بر اساس برند">
  <div className="wrap brandList">
   {active.map(([label,id,word])=><Link href={'#/cars?brand='+encodeURIComponent(label)} aria-label={'خودروهای '+label} key={id} className={'marque '+id} dir="ltr">
    <img alt="" src={'assets/'+id+'.svg'}/><span>{word}</span>
   </Link>)}
  </div>
 </section>
}

export function Consultation({phone,instagram,car}){
 const [draft,setDraft]=useState(null)
 const [copied,copy]=useState('')
 function prepare(e){
  e.preventDefault()
  const {model,year,budget,note}=Object.fromEntries(new FormData(e.target))
  const detail=[model.trim()||'خودروی وارداتی',year.trim()&&'مدل '+year.trim(),budget.trim()&&'با بودجهٔ '+budget.trim()+' میلیارد تومان'].filter(Boolean).join(' ')
  setDraft(['سلام فام هلدینگ، برای خرید '+detail+' مشاوره می‌خواستم.','لطفاً موجودی و قیمت روز را اعلام کنید.',note.trim()].filter(Boolean).join('\n'))
  copy('')
 }
 async function copyDraft(){
  try{await navigator.clipboard.writeText(draft);copy('done')}catch{copy('manual')}
 }
 const sms='sms:+98'+phone.slice(1)+'?body='+encodeURIComponent(draft||'')
 return <div className="request">
   <h3>پیام مشاوره خرید</h3>
   <form onSubmit={prepare} hidden={draft!==null}>
     <label>خودروی مورد نظر<input name="model" defaultValue={car} maxLength="70" placeholder="مثلاً پورشه کاین" required pattern=".*\S.*"/></label>
     <div className="formgrid">
      <label>سال ساخت<input name="year" maxLength="15" placeholder="اختیاری" inputMode="numeric"/></label>
      <label>بودجه (میلیارد تومان)<input name="budget" inputMode="decimal" maxLength="12" placeholder="اختیاری"/></label>
     </div>
     <label>اولویت‌های شما<textarea name="note" maxLength="500" rows="2" placeholder="رنگ، کارکرد، امکانات یا زمان بازدید"/></label>
     <button className="button gold">آماده‌سازی پیام<ArrowLeft size={18}/></button>
   </form>
   {draft!==null&&<div className="review">
     <p>متن را بررسی کنید و از طریق پیامک یا دایرکت اینستاگرام بفرستید.</p>
     <textarea aria-label="متن پیام" rows="5" value={draft} onChange={e=>{setDraft(e.target.value);copy('')}}/>
     <div className="buttons">
       <Link className="button gold" href={sms}><MessageSquare size={18}/>باز کردن پیامک</Link>
       <button className="button outline" onClick={copyDraft}>{copied==='done'?<Check size={18}/>:<Copy size={18}/>}{copied==='done'?'کپی شد':'کپی پیام'}</button>
     </div>
     {copied==='manual'&&<small>متن بالا را انتخاب و کپی کنید.</small>}
     <div className="editLinks"><button onClick={()=>setDraft(null)}><ArrowRight size={16}/>ویرایش درخواست</button><Link href={instagram} target="_blank" rel="noreferrer">اینستاگرام فام<ArrowUpLeft size={17}/></Link></div>
   </div>}
 </div>
}

export function BuyerGuide({phone,instagram,car,compact=false}){
 const Heading=compact?'h2':'h1'
 return <section className={compact?'wrap guide compactGuide':'wrap page guide'}>
  <div className="guideCopy">
   <div className="kicker">FAM CONSULTING</div>
   <Heading className="pageHeading">مدل خاصی <span>در نظر دارید؟</span></Heading>
   <p>شاید رنگ کابین برایتان مهم باشد، شاید هم کارکرد پایین یا فضای بیشتر برای سفر. از جزئیاتی که برای شما مهم‌اند بگویید تا گفت‌وگو را از همان‌جا شروع کنیم.</p>
   <Link className="directLine" href={'tel:+98'+phone.slice(1)}><Phone size={20}/>گفت‌وگو با مشاور خرید <bdi>{phone.replace(/\d/g,c=>'۰۱۲۳۴۵۶۷۸۹'[+c])}</bdi></Link>
  </div>
  <Consultation phone={phone} instagram={instagram} car={car}/>
 </section>
}

export function ImportIntro({compact=false}){
 const Heading=compact?'h2':'h1'
 return <section className={'journey '+(compact?'':'fullJourney')}>
   <div className="wrap">
    <div className="kicker">DUBAI TO ARDABIL</div>
    <Heading className="pageHeading">از دبی تا <span>اردبیل</span></Heading>
    <p>واردات مستقیم خودرو از امارات، با مشاورهٔ فام هلدینگ. پیش از تصمیم‌گیری، دربارهٔ مدل دلخواهتان، هزینه‌ها و شرایط ورود آن به ایران با ما صحبت کنید.</p>
    <Link className="textLink" href={compact?'#/import':'#/consult'}>{compact?'راهنمای واردات خودرو':'درخواست مشاوره'}<MoveLeft/></Link>
   </div>
 </section>
}
const steps=[
 [Compass,'انتخاب مدل و تیپ','مدل، سال ساخت و امکانات ضروری را مشخص کنید. تفاوت بین دو تیپ می‌تواند روی هزینه و تجربهٔ رانندگی اثر بگذارد.'],
 [ClipboardList,'بررسی شرایط و هزینه‌ها','دربارهٔ امکان ورود مدل، نوع پلاک، هزینهٔ حمل، عوارض و مبلغ نهایی به‌روز سؤال کنید. قیمت خرید در امارات تنها بخشی از هزینه است.'],
 [KeyRound,'توافق روی جزئیات','پیش از پرداخت، مشخصات دقیق خودرو، مدارک، زمان تحویل، تعهدات طرفین و شرایط پرداخت را در قرارداد بررسی کنید.']
]
export function Steps(){
 return <section className="wrap steps">
   <h2>پیش از سفارش خودرو</h2>
   <div>{steps.map(([Icon,title,description],i)=><div key={title}>
    <Icon size={28}/><h3>{title}</h3><p>{description}</p>
   </div>)}</div>
 </section>
}
const questions=[
 ['قیمت و موجودی امروز را از کجا بپرسم؟','برای استعلام دقیق، نام خودرو و سال ساخت را تلفنی یا در دایرکت برای ما بفرستید. قیمت‌های درج‌شده روی کاور پست‌ها مربوط به زمان انتشارند.','تماس با نمایشگاه','contact'],
 ['اگر مدل مورد نظرم در ویترین نبود چه کنم؟','نام و تیپ خودرو، بازهٔ سال ساخت و بودجه‌تان را در پیام مشاوره بنویسید. با مشاور مجموعه دربارهٔ گزینه‌های موجود یا امکان واردات همان مدل صحبت کنید.','آماده‌سازی پیام','consult'],
 ['چطور چند خودرو را مقایسه کنم؟','روی نشان ذخیره در گوشهٔ تصویر دو خودرو بزنید. سپس از نوار بالای سایت وارد ذخیره‌شده‌ها شوید تا مشخصات کنار هم نمایش داده شود. انتخاب‌ها در همین مرورگر می‌مانند.','مشاهده خودروها','cars'],
 ['برای بازدید حضوری به کجا مراجعه کنم؟','نمایشگاه فام هلدینگ در شهرک آزادی اردبیل، خیابان آذربایجان قرار دارد. پیش از حرکت با ما تماس بگیرید تا حضور خودروی دلخواه و زمان بازدید را هماهنگ کنید.','اطلاعات تماس','contact']
]
export function FAQ(){
 return <section className="wrap faq">
  <div><div className="kicker">FAQ</div><h2>پرسش‌های متداول</h2></div>
  <div>{questions.map(([q,a,label,url])=><details key={q} name="faq">
   <summary>{q}<Plus size={19}/></summary><p>{a}</p>
   <Link className="textLink" href={'#/'+url}>{label}<ChevronLeft size={16}/></Link>
  </details>)}</div>
 </section>
}

export function Compare({cars,number,name}){
 const specs=[...new Set(cars.flatMap(c=>Object.keys(c.specs||{})))]
 const rows=[['سال ساخت',c=>c.year&&number(c.year)],...specs.map(k=>[k,c=>c.specs?.[k]]),['وضعیت',c=>({inquiry:'نیاز به استعلام',available:'موجود',sold:'فروخته شد'})[c.status]]]
 return <section className="comparison">
  <div className="compareHead"><Scale/><h3>مقایسه مشخصات</h3></div>
  <div className="tableWrap" tabIndex="0">
  <table><thead><tr><th scope="col">خودرو</th>{cars.map(car=><th key={car.id} scope="col"><Link href={'#/cars/'+car.id}>{name(car)}<ChevronLeft size={15}/></Link></th>)}</tr></thead>
  <tbody>{rows.map(([k,get])=><tr key={k}><th scope="row">{k}</th>{cars.map(c=><td key={c.id}>{get(c)||'—'}</td>)}</tr>)}</tbody></table>
  </div>
  <p>خط تیره یعنی این مشخصه در معرفی خودرو ذکر نشده است.</p>
 </section>
}
export function Share({title}){
 const [note,setNote]=useState('')
 async function share(){
  try{
   if(navigator.share){await navigator.share({title,url:location.href});return}
   await navigator.clipboard.writeText(location.href)
   setNote('لینک کپی شد')
  }catch(e){if(e.name!=='AbortError')setNote('manual')}
 }
 return <div className="share"><button onClick={share}><Share2 size={17}/>{note&&note!=='manual'?note:'اشتراک‌گذاری خودرو'}</button>{note==='manual'&&<input aria-label="لینک خودرو" readOnly dir="ltr" value={location.href} onFocus={e=>e.target.select()}/>}</div>
}
