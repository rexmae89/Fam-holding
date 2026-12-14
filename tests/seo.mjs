import {readFileSync,readdirSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
const pages=readdirSync('dist').filter(f=>f.endsWith('.html'))
const titles=new Set()
for(const file of pages){
 const body=readFileSync('dist/'+file,'utf8')
 const title=body.match(/<title>(.+?)<\/title>/)[1]
 assert(!titles.has(title),file)
 titles.add(title)
 assert.equal(body.match(/<h1[ >]/g)?.length,1,file)
 assert(body.includes('name="description"'))
 const schema=JSON.parse(body.match(/id="page-schema">(.+?)<\/script>/)[1])
 assert.equal(schema.name,title)
 for(const [,href] of body.matchAll(/<a [^>]*?href="([^"]+)"/g)){
  if(/^(https?:|tel:|sms:)/.test(href))continue
  assert(!href.startsWith('#')&&existsSync('dist/'+href.split('?')[0]),file+': '+href)
 }
}
console.log(pages.length,'SEO pages OK')
