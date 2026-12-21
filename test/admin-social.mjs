import fs from 'node:fs';
import assert from 'node:assert/strict';
const read=name=>fs.readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const src=read('bucsweb-owner.mjs').replace(/^import .*$/gm,'').replaceAll('export default','const worker=').replaceAll('export class','class');
const {BucsWebEditor,digest}=new Function('seed','WorkerEntrypoint',src+';return {BucsWebEditor,digest}')(JSON.parse(read('bucsweb-content.json')),class{});
const m=new Map(),session='a'.repeat(64),sent=[];
let alarm=null,reply={state:'posted',post:'111_222'};
const storage={
 get:k=>Array.isArray(k)?new Map(k.filter(id=>m.has(id)).map(id=>[id,m.get(id)])):structuredClone(m.get(k)),
 put:(k,v)=>{if(typeof k==='string')m.set(k,structuredClone(v));else for(const [key,value] of Object.entries(k))m.set(key,structuredClone(value))},
 list:({prefix})=>new Map([...m].filter(([k])=>k.startsWith(prefix))),
 setAlarm:t=>alarm=t,getAlarm:()=>alarm
};
const social={caption:async(title,body)=>title+' '+body,post:async(id,text)=>{sent.push([id,text]);return reply}};
const instance=new BucsWebEditor({storage,blockConcurrencyWhile:fn=>fn()},{SOCIAL:social});
m.set('owner',{epoch:1});
m.set('session:'+await digest(session),{epoch:1,expiry:Date.now()+3600000});
const call=(path,body,signed=true)=>instance.fetch(new Request('https://tonkawabucsweb.com/api/bucsweb/'+path,{headers:signed?{cookie:'__Host-bucsweb='+session}:{},...(body?{method:'POST',body:JSON.stringify(body)}:{})}));
for(const key of ['facebook-caption','facebook-retry'])assert.equal((await call(key,{},false)).status,401);
assert.equal((await (await call('facebook-caption',{title:'Test',body:'game'})).json()).caption,'Test game');
let doc=await (await call('site')).json();
const article=(id,date='2026-01-01')=>{
 const wide=crypto.randomUUID().replaceAll('-',''),tall=crypto.randomUUID().replaceAll('-','');
 for(const pic of [wide,tall])m.set('photo:'+pic,new Uint8Array([1]));
 doc.data.articles.unshift({id,title:'My title',date,publishedTime:'10:30',body:'Exact original text.',sport:'football',coverPhoto:'/api/bucsweb/photo/'+wide,coverPortrait:'/api/bucsweb/photo/'+tall});
};
const choice=(id,enabled=true)=>({id,enabled,caption:'PRIVATE '+id});
async function save(...facebook){
 const res=await call('save',{version:doc.version,data:doc.data,facebook});
 const data=await res.json();assert.ok(res.ok,data.error);doc=data;
}
article('first');article('future','2099-01-01');article('off');
await save(choice('first'),choice('future'),choice('off',false));
assert.deepEqual(sent,[['first','PRIVATE first']]);assert.equal(doc.social.first.state,'posted');
assert.equal(doc.social.future.state,'queued');assert.ok(alarm);
assert.equal(doc.data.articles.find(a=>a.id==='first').body,'Exact original text.');
assert.doesNotMatch(await (await call('content.js',null,false)).text(),/PRIVATE/);
doc.data.articles.find(a=>a.id==='first').title='Edit';await save();
assert.equal(sent.length,1);
assert.equal((await call('save',{...doc,facebook:[choice('first')]})).status,409);
const scheduled=m.get('site').data.articles.find(a=>a.id==='future');
scheduled.date='2026-01-01';alarm=null;await instance.alarm();await instance.alarm();
assert.equal(sent.length,2);assert.equal(sent[1][0],'future');
doc=await (await call('site')).json();
article('failed');reply={state:'pending',reason:'test rejection'};await save(choice('failed'));
assert.equal(doc.social.failed.state,'pending');
reply={state:'posted',post:'333'};const args={id:'failed',version:doc.version};
assert.equal((await call('facebook-retry',args)).status,200);
assert.equal((await call('facebook-retry',args)).status,409);
assert.equal(sent.length,4);
article('cancel','2099-01-01');await save(choice('cancel'));await save(choice('cancel',false));
doc.data.articles.find(a=>a.id==='cancel').date='2026-01-01';await save();
assert.equal(sent.length,4);
console.log('Admin-only AI, edited caption, scheduling, opt-out, cancellation, privacy and duplicate protection passed');
