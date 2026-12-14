import {build} from 'esbuild'
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {metadata} from '../src/seo.js'
const out='./.render.mjs'
await build({entryPoints:['src/main.jsx'],outfile:out,bundle:true,platform:'node',format:'esm',packages:'external',loader:{'.css':'empty'},plugins:[{name:'styles',setup(b){b.onResolve({filter:/^@fontsource/},()=>({path:'font',namespace:'empty'}));b.onLoad({filter:/.*/,namespace:'empty'},()=>({contents:''}))}}]})
const {App}=await import('../.render.mjs').finally(()=>unlinkSync(out))
const data=JSON.parse(readFileSync('dist/catalog.json'))
const html=readFileSync('dist/index.html','utf8').replace(/  <(title|meta name="description"|meta property="og:(title|description)"|link rel="preload").*\n/g,'')
const escape=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const [owner,repo]=(process.env.GITHUB_REPOSITORY||'').split('/')
const github=process.env.GITHUB_ACTIONS==='true'&&owner&&repo
const publicURL=process.env.SITE_URL||(github?'https://'+owner.toLowerCase()+'.github.io/'+(repo.toLowerCase()===owner.toLowerCase()+'.github.io'?'':repo+'/'):'')
const base=publicURL?new URL(publicURL.replace(/\/*$/,'/')).href:''
if(base&&!/^https?:\/\/[^?#]+\/$/.test(base))throw Error('Invalid SITE_URL')
const urls=[]
const pageList=['home','cars','about','import','consult','contact','saved','sold',...data.vehicles.map(c=>'cars/'+c.id)]
for(const path of pageList){
 const {title,meta,schema,image,url,noindex}=metadata(data,path,base)
 const file=path==='home'?'index.html':path.replace('cars/','vehicle-')+'.html'
 const body=renderToStaticMarkup(React.createElement(App,{data,initialRoute:'#/'+(path==='home'?'':path)}))
 const tags=Object.entries(meta).filter(([k])=>base||!['og:url','og:image'].includes(k)).map(([k,v])=>'<meta '+(k.startsWith('og:')?'property':'name')+'="'+k+'" content="'+escape(v)+'">')
 tags.push('<title>'+escape(title)+'</title>','<script type="application/ld+json" id="page-schema">'+JSON.stringify(schema).replaceAll('<','\\u003c')+'</script>')
 if(base)tags.push('<link rel="canonical" href="'+escape(url)+'">')
 if(path==='home'||path.startsWith('cars/'))tags.push('<link rel="preload" as="image" href="'+escape(image)+'">')
 if(!noindex)urls.push(url)
 writeFileSync('dist/'+file,html.replace('</head>',()=>tags.join('\n')+'\n</head>').replace('<div id="root"></div>',()=>'<div id="root">'+body+'</div>'))
}
if(base)writeFileSync('dist/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.map(u=>'<url><loc>'+escape(u)+'</loc></url>').join('\n')+'\n</urlset>')
writeFileSync('dist/robots.txt','User-agent: *\nAllow: /\n'+(base?'Sitemap: '+base+'sitemap.xml\n':''))
console.log(pageList.length+' static pages.',base?urls.length+' sitemap entries':'Set SITE_URL for sitemap and static canonical URLs.')
