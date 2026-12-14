import {readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
const {vehicles,phone}=JSON.parse(readFileSync('public/catalog.json','utf8'))
assert.match(phone,/^09\d{9}$/)
const ids=new Set()
for (const car of vehicles){
  assert.match(car.id,/^[a-z0-9-]+$/)
  assert(!ids.has(car.id),'Duplicate ID: '+car.id)
  ids.add(car.id)
  assert(['available','sold','inquiry'].includes(car.status),car.id)
  assert(car.brand&&car.images?.length&&car.specs,car.id)
  for(const image of car.images){
    assert(image.src,car.id)
    for(const file of [image.src,image.edited].filter(Boolean)){
      assert(existsSync('public/assets/'+file),'Missing image: '+file)
    }
  }
}
console.log('Catalog OK:',ids.size,'records')
