import fs from 'node:fs';
import assert from 'node:assert/strict';
const src=fs.readFileSync('src/bucsweb-owner.mjs','utf8').replace(/^import .*$/gm,'').replaceAll('export default','const worker=').replaceAll('export class','class');
const {NewsroomPublisher,BucsWebEditor}=new Function('seed','WorkerEntrypoint',src+';return {NewsroomPublisher,BucsWebEditor}')(JSON.parse(fs.readFileSync('src/bucsweb-content.json')),class{});
const m=new Map(),messages=[];
const editor=new BucsWebEditor({storage:{list:({prefix})=>new Map([...m].filter(([k])=>k.startsWith(prefix))),get:k=>m.get(k),put:o=>Object.entries(o).forEach(([k,v])=>m.set(k,v))},getWebSockets:()=>[{send:s=>messages.push(s)}],blockConcurrencyWhile:fn=>fn()});
const pub=new NewsroomPublisher();
pub.env={EDITOR:{getByName:()=>({fetch:(url,opt)=>editor.fetch(new Request(url,opt))})}};
const photo=crypto.randomUUID();
editor.env={SOCIAL:{gallery:async(ids,id,thumb)=>{
 assert.ok(Array.isArray(ids));
 assert.ok(!ids.includes('fake'));
 if(!id)return [{photos:[{id:photo}]}];
 return id===photo?new Uint8Array([thumb?1:2]):null;
}}};
const get=p=>editor.fetch(new Request('https://tonkawabucsweb.com/api/bucsweb/'+p));
assert.equal((await (await get('galleries?ids=fake')).json())[0].photos[0].id,photo);
assert.equal((await get('gallery/'+crypto.randomUUID())).status,404);
for(const suffix of ['/thumb','']){
 const r=await get('gallery/'+photo+suffix);
 assert.equal(r.headers.get('content-type'),'image/jpeg');
 assert.equal((await r.bytes())[0],suffix?1:2);
}
