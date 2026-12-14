const sections={
 home:['نمایشگاه خودرو فام هلدینگ اردبیل | فروش و واردات خودرو از امارات','ویترین خودروهای فام هلدینگ اردبیل به مدیریت آقای ذبیحی را ببینید. مشخصات خودروها را مقایسه کنید و برای خرید و واردات مستقیم از امارات مشاوره بگیرید.'],
 cars:['خودروهای وارداتی در اردبیل','خودروهای نمایشگاه فام اردبیل را بر اساس برند، مدل و سال ساخت جست‌وجو کنید. برای استعلام قیمت روز و موجودی با نمایشگاه تماس بگیرید.'],
 about:['درباره نمایشگاه فام هلدینگ اردبیل','با نمایشگاه فام هلدینگ به مدیریت آقای ذبیحی و خدمات انتخاب، خرید و واردات خودرو از امارات در اردبیل آشنا شوید.'],
 contact:['تماس و نشانی نمایشگاه فام هلدینگ اردبیل','برای هماهنگی بازدید و مشاوره خرید خودرو با فام هلدینگ تماس بگیرید.'],
 import:['واردات خودرو از دبی به اردبیل','مراحل انتخاب و سفارش خودرو از امارات، بررسی شرایط ورود و هزینه‌های واردات را با کارشناسان فام هلدینگ اردبیل مرور کنید.'],
 consult:['مشاوره خرید خودرو در اردبیل','مدل، سال ساخت و بودجه خود را برای دریافت مشاوره خرید خودرو و استعلام قیمت روز از فام هلدینگ اردبیل مشخص کنید.'],
 saved:['مقایسه خودروهای ذخیره‌شده','مشخصات خودروهای انتخابی خود را مقایسه کنید.'],
 sold:['خودروهای فروخته‌شده','آرشیو فروش خودروهای نمایشگاه فام هلدینگ اردبیل را ببینید.'],
 missing:['صفحه پیدا نشد','به فهرست خودروهای فام هلدینگ برگردید.']
}
export function metadata(data,path,base=''){
 const car=data.vehicles.find(c=>path==='cars/'+c.id)
 const key=car?'vehicle':Object.hasOwn(sections,path)?path:'missing'
 const label=car?(car.album?'گالری مرسدس بنز در اردبیل':car.brand+' '+car.model+' '+car.year+' در اردبیل') : sections[key][0]
 const title=label+(key==='home'||label.includes('فام هلدینگ')?'':' | فام هلدینگ')
 let description=car?car.album?car.description:'مشخصات '+car.english+' '+car.year+(car.highlights?.length?'، '+car.highlights.join('، '):'')+'؛ برای استعلام قیمت روز و هماهنگی بازدید با نمایشگاه فام هلدینگ اردبیل تماس بگیرید.':sections[key][1]
 if(key==='contact')description+=' '+data.address+'، '+data.phone
 const image='assets/'+(car?.images?.[0]?.edited||car?.images?.[0]?.src||({import:'dubai.webp',about:'star.webp',contact:'star.webp'}[key]||'c300.webp'))
 const url=base+(key==='home'?'':car?'vehicle-'+car.id+'.html':key+'.html')
 const noindex=['missing','saved'].includes(key)||(key==='sold'&&!data.vehicles.some(v=>v.status==='sold'))
 const dealer={'@type':'AutoDealer',name:'فام هلدینگ',alternateName:'FAM Holding',telephone:'+98'+data.phone.slice(1),sameAs:[data.instagram],address:{'@type':'PostalAddress',addressCountry:'IR',addressRegion:'اردبیل',addressLocality:'اردبیل',streetAddress:data.address},...(base&&{url:base,logo:base+'assets/fam.jpg',image:base+'assets/star.webp'})}
 const mainEntity=car&&!car.album?{'@type':'Car',name:car.english+' '+car.year,brand:{'@type':'Brand',name:car.brand},model:car.model,vehicleModelDate:String(car.year),description,...(base&&{image:base+image})}:dealer
 const schema={'@context':'https://schema.org','@type':key==='contact'?'ContactPage':key==='about'?'AboutPage':key==='cars'?'CollectionPage':'WebPage',name:title,inLanguage:'fa-IR',description,mainEntity,...(base&&{url})}
 const meta={description,robots:noindex?'noindex,follow':'index,follow,max-image-preview:large','og:title':title,'og:description':description,'og:image':base+image,'og:url':url,'twitter:card':'summary_large_image'}
 return {title,meta,schema,image,url,noindex}
}
export function syncHead(data,path){
 const base=new URL('./',location.href).href
 const {title,meta,schema,url}=metadata(data,path,base)
 document.title=title
 for(const [key,value] of Object.entries(meta)){
  const attr=key.startsWith('og:')?'property':'name'
  let tag=document.head.querySelector('meta['+attr+'="'+key+'"]')
  if(!tag){tag=document.createElement('meta');tag.setAttribute(attr,key);document.head.append(tag)}
  tag.content=value
 }
 let canonical=document.querySelector('link[rel=canonical]')
 if(!canonical){canonical=document.createElement('link');canonical.rel='canonical';document.head.append(canonical)}
 canonical.href=url
 let ld=document.querySelector('#page-schema')
 if(!ld){ld=document.createElement('script');ld.type='application/ld+json';ld.id='page-schema';document.head.append(ld)}
 ld.textContent=JSON.stringify(schema)
}
