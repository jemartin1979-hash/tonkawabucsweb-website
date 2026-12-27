// First-party, aggregate site insights and manually managed community sponsorships.
export const SPONSOR_SLOTS=['home','article','sport'];
export const SOURCE_KEYS=['direct','facebook','instagram','search','x','other-social','other','internal'];
const ANALYTICS_PREFIX='analytics-day:',MAX_VIEWS_PER_DAY=10000,MAX_PAGES_PER_DAY=200;
const routePattern=/^(?:home|sports|schedule|scores|brackets|news|athletes|photos|community|archive|about|search|results|dual|page|privacy|story\/[a-z0-9][a-z0-9-]{0,79}|sport\/[a-z0-9][a-z0-9-]{0,79}(?:\/(?:schedule|articles|media))?)$/;
const emptySponsor=()=>({enabled:false,name:'',message:'',url:'',start:'',end:''});
const textField=(v,n)=>typeof v==='string'&&v.length<=n&&!/[\u0000-\u001f\u007f]/.test(v);
function dateValid(v){return v===''||typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v}
function cleanUrl(value){if(value==='')return '';if(typeof value!=='string'||value.length>500||/[\s"'<>\x00-\x1f]/.test(value))return null;try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null}catch{return null}}
export function normalizeSponsorPlacements(input){
 if(!input||Array.isArray(input)||typeof input!=='object'||Object.keys(input).some(k=>!SPONSOR_SLOTS.includes(k)))throw Error('Choose valid sponsor placements.');
 const result={};
 for(const key of SPONSOR_SLOTS){
  const x=input[key]??emptySponsor();
  if(!x||typeof x!=='object'||typeof x.enabled!=='boolean'||!textField(x.name,100)||!textField(x.message,200)||!dateValid(x.start)||!dateValid(x.end)||x.start&&x.end&&x.end<x.start)throw Error('Check the sponsor details and dates.');
  const url=cleanUrl(x.url);
  if(url===null)throw Error('Sponsor links must be valid HTTPS web addresses.');
  const name=x.name.trim(),message=x.message.trim();
  if(x.enabled&&!name)throw Error('Enter the actual sponsor name before activating a placement.');
  result[key]={enabled:x.enabled,name,message,url,start:x.start,end:x.end};
 }
 return result;
}
export function sponsorSettings(saved){return {version:Number.isInteger(saved?.version)?saved.version:0,placements:normalizeSponsorPlacements(saved?.placements??{})}}
export function publicSponsors(saved,day){
 const result={};
 for(const [key,x] of Object.entries(sponsorSettings(saved).placements)){
  if(x.enabled&&x.name&&(!x.start||x.start<=day)&&(!x.end||x.end>=day))result[key]={name:x.name,message:x.message,url:x.url,start:x.start,end:x.end};
 }
 return result;
}
export async function smallEvent(req){
 if(req.headers.get('DNT')==='1'||req.headers.get('Sec-GPC')==='1')return null;
 if(!req.body||Number(req.headers.get('Content-Length')??0)>1024)throw Error('Invalid event.');
 const reader=req.body.getReader(),chunks=[];let size=0;
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>1024){await reader.cancel();throw Error('Invalid event.')}chunks.push(value)}
 const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}
 let data;try{data=JSON.parse(new TextDecoder().decode(bytes))}catch{throw Error('Invalid event.')}
 if(!data||typeof data.page!=='string'||!routePattern.test(data.page)||!SOURCE_KEYS.includes(data.source))throw Error('Invalid event.');
 return {page:data.page,source:data.source};
}
export async function recordView(db,day,event,now=Date.now()){
 // The SQLite-backed Durable Object serializes storage reads followed by writes
 // without external I/O; this keeps counters consistent under concurrent requests.
 const key=ANALYTICS_PREFIX+day,old=await db.get(key);
 const row=old??{day,total:0,pages:{},sources:{}};
 if(row.total>=MAX_VIEWS_PER_DAY)return;
 const route=Object.hasOwn(row.pages,event.page)||Object.keys(row.pages).length<MAX_PAGES_PER_DAY?event.page:'other-pages';
 row.total++;
 row.pages[route]=(row.pages[route]??0)+1;
 row.sources[event.source]=(row.sources[event.source]??0)+1;
 const writes={[key]:row};if(!old)writes['analytics:enabled']=true;
 await db.put(writes);
 if(!old&&await db.getAlarm()==null)await db.setAlarm(now+86400000);
}
function cutoff(day){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-89);return d.toISOString().slice(0,10)}
export async function analyticsSummary(db,day){
 const rows=await db.list({prefix:ANALYTICS_PREFIX,start:ANALYTICS_PREFIX+cutoff(day),end:ANALYTICS_PREFIX+day+'z'});
 return {days:[...rows.values()],asOf:day,retentionDays:90,viewLimit:MAX_VIEWS_PER_DAY};
}
export async function sweepAnalytics(db,day,now=Date.now()){
 const rows=await db.list({prefix:ANALYTICS_PREFIX});
 const expired=[...rows.keys()].filter(k=>k<ANALYTICS_PREFIX+cutoff(day));
 for(let i=0;i<expired.length;i+=100)await db.delete(expired.slice(i,i+100));
 if(rows.size>expired.length)await db.setAlarm(now+86400000);else await db.delete('analytics:enabled');
}
