import React from 'react'
export function fileFor(route){
 if(typeof location!=='undefined'&&location.protocol==='file:')return route
 const [path,query]=route.slice(2).split(/\?(.*)/s)
 return (path?path.replace('cars/','vehicle-')+'.html':'./')+(query?'?'+query:'')
}
export function readRoute(){
 if(location.hash.startsWith('#/'))return location.hash
 if(location.protocol==='file:')return '#/'
 const file=location.pathname.split('/').pop()
 return '#/'+(!file||file==='index.html'?'':file.replace(/\.html$/,'').replace(/^vehicle-/,'cars/'))+location.search
}
export function Link({href,...props}){
 const internal=href?.startsWith('#/')
 return <a {...props} href={internal?fileFor(href):href} data-route={internal?href:undefined}/>
}
