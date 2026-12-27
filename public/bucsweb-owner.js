'use strict';
const app=document.getElementById('app'),msg=document.getElementById('status');
const nl=()=>document.createTextNode(' ');
const add=(node,tag,txt)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;node.append(e);return e};
const div=(node,classes)=>{const e=add(node,'div');e.className=classes;return e};
const button=(node,txt,action,cls='secondary')=>{const e=add(node,'button',txt);e.type='button';e.className=cls;if(action)e.onclick=action;return e};
function status(text='',error=false){msg.textContent=text;msg.classList.toggle('error',error);}
function field(node,key,label,value='',kind='text',opts=[],wide=false){
 const wrap=add(node,'label',label);if(wide)wrap.className='wide';
 const e=add(wrap,kind==='textarea'?'textarea':kind==='select'?'select':'input');e.name=key;
 if(kind==='select')for(const [val,name] of opts){const o=add(e,'option',name);o.value=val}
 else if(kind!=='textarea')e.type=kind;
 e.value=value??'';return e;
}
const localDate=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const slug=()=>crypto.randomUUID().slice(0,12);
let doc=null,owner=null,section='articles',sel=-1,dirty=false,liveIds=new Set();
const initialRoute=new URLSearchParams(location.search);
let liveCovers=new Map(),validationActive=false;
const updateLiveIds=()=>{liveIds=new Set(doc.data.articles.map(a=>a.id));liveCovers=new Map(doc.data.articles.map(a=>[a.id,{wide:a.coverPhoto||'',tall:a.coverPortrait||''}]));validationActive=false;};
const cleanToken=location.hash.slice(1);if(cleanToken)history.replaceState(null,'',location.pathname+location.search);
const tabs={
 articles:['Articles',[['title','Headline'],['date','Article Date','date'],['publishedTime','Publication Time (Central)','time'],['sport','Sport Or Category','category'],['tag','Display Category'],['tags','Tags (Comma-Separated)'],['deck','Short Summary','textarea'],['headline','Optional Inside Headline'],['body','Article Body','textarea'],['link','Optional Button Link'],['action','Button Label'],['id','Article Link ID']]],
 games:['Game Schedules',[['title','Matchup Or Event'],['date','Date','date'],['sport','Sport','sport'],['time','Time, Status, Or Final Score'],['place','Venue Or Home / Away'],['label','Optional Display Date'],['url','Optional Event Link'],['sourceLabel','Event Link Label'],['id','Event ID']]],
 media:['Photos & Media',[['title','Title'],['sport','Sport Or Category','category'],['caption','Caption'],['image','Image URL'],['alt','Image Description For Screen Readers'],['creditTitle','Photo Credit Title (Optional)'],['creditLink','Photo Credit Link (Optional)'],['link','Optional Gallery, Video, Or Article Link'],['id','Media ID']]],
 brackets:['Brackets',[['title','Bracket Title'],['category','Sport Or Category'],['intro','Short Description'],['image','Bracket Image URL'],['alt','Image Description For Screen Readers'],['host','Host Link (If No BucsWeb Bracket)'],['id','Bracket ID']]],
 navigation:['Menus',[['label','Menu Label'],['link','Destination Link'],['group','Menu Group']]],
 teams:['Sports & Coaches',[['name','Sport Name'],['group','Season Or Menu Group'],['coach','Head Coach'],['id','Sport Link ID']]],
 pages:['Custom Pages',[['title','Page Title'],['intro','Short Introduction'],['body','Page Body','textarea'],['link','Optional Button Link'],['action','Button Label'],['id','Page Link ID']]],
 football:['Football Archive',[['0','Date','date'],['1','Display Date'],['2','Opponent'],['3','Game Type / Venue'],['4','Tonkawa Score','number'],['5','Opponent Score','number'],['6','Time']]],
 softball:['Fastpitch Archive',[['0','Date','date'],['1','Opponent'],['2','Venue'],['3','Tonkawa Score','number'],['4','Opponent Score','number']]],
 boysCrossCountry:['Boys Cross Country',[['0','Date','date'],['1','Display Date'],['2','Meet'],['3','Time']]],
 girlsCrossCountry:['Girls Cross Country',[['0','Date','date'],['1','Display Date'],['2','Meet'],['3','Time']]],
 schoolBasketball:['Mid High & JV Basketball',[['0','Date','date'],['1','Opponent or tournament'],['2','First game time'],['3','Venue'],['4','Grades or level','grades']]],
 boysWrestling:['Boys Wrestling',[['0','Date','date'],['1','Opponent'],['2','Time'],['3','Venue'],['4','School level','school']]],
 girlsWrestling:['Girls Wrestling',[['0','Date','date'],['1','Opponent'],['2','Time'],['3','Venue'],['4','School level','school']]],
 scores:['Scoreboard',[['0','Date Label'],['1','Round / Event'],['2','Score Line']]]
};
async function api(action,body){
 const r=await fetch('/api/bucsweb/'+action,body===undefined?{credentials:'same-origin',cache:'no-store'}:{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 let j;try{j=await r.json()}catch{throw new Error('The editor could not reach the server. Try again in a moment.')}
 if(!r.ok)throw new Error(j.error||'Request failed.');return j;
}
function makeForm(title,fields,valid,submit,caption,desc=''){
 app.replaceChildren();const f=add(app,'form');f.className='panel form';
 add(f,'h2',title);if(desc)add(f,'p',desc).className='muted';
 for(const [key,label,kind,value,autocomplete,required] of fields){const e=field(f,key,label,value,kind);e.required=required??true;if(autocomplete)e.autocomplete=autocomplete;if(key==='newPassword'||key==='again')e.minLength=16;}
 const b=add(f,'button',caption);b.type='submit';
 f.onsubmit=async e=>{e.preventDefault();status('');b.disabled=true;try{const values=Object.fromEntries(new FormData(f));valid?.(values);await submit(values)}catch(err){status(err.message,true)}finally{b.disabled=false}};
}
async function enter(result){
 owner=result;doc=await api('site');updateLiveIds();
 const selected=initialRoute.get('article'),incoming=initialRoute.get('section');
 if(selected){section='articles';sel=doc.data.articles.findIndex(a=>a.id===selected);}
 else if(['trash','analytics','sponsors'].includes(incoming)||Object.hasOwn(tabs,incoming)){section=incoming;sel=-1;}
 const found=!selected||sel>=0;render();
 if(selected&&found)app.querySelector('[name="title"]')?.focus();
 else if(!found)status('That article is not published. Check Recently Deleted if you removed it.',true);
}
function showAuth(session){
 if(session.setup){
  if(!cleanToken){app.replaceChildren();const p=div(app,'panel');add(p,'h2','Account Not Activated');add(p,'p','Use your private first sign-in link to activate the BucsWeb owner account.');return}
  makeForm('Activate Your BucsWeb Account',[
    ['temporary','Temporary Password','password','','current-password'],
    ['newPassword','New Password (16 Or More Characters)','password','','new-password'],
    ['again','Confirm New Password','password','','new-password']
  ],v=>{if(v.newPassword!==v.again)throw Error('New passwords do not match.')},async v=>{await enter(await api('setup',{token:cleanToken,temporary:v.temporary,newPassword:v.newPassword}));status('Account activated. Save your new password in your password manager.');},'Activate And Sign In','Username: bucsweb. The temporary password works only here and must be replaced before editing.');
  return;
 }
 makeForm('Sign In',[['identifier','Username Or Email','text','','username'],['password','Password','password','','current-password']],null,async v=>{await enter(await api('login',v));status('Signed in.')},'Sign In');
}
async function init(){try{const sess=await api('session');if(sess.signedIn)await enter(sess);else showAuth(sess);}catch(e){app.replaceChildren();status(e.message,true);button(app,'Try Again',init);}}
function account(){
 if(sponsorDirty&&!confirm('Leave without saving sponsor changes?'))return;sponsorDirty=false;
 makeForm('Account Settings',[
  ['email','Account Email','email',owner.email,'email'],
  ['current','Current Password','password','','current-password'],
  ['newPassword','New Password (Optional)','password','','new-password',false],
  ['again','Confirm New Password','password','','new-password',false]
 ],v=>{if(v.newPassword!==v.again)throw Error('New passwords do not match.')},async v=>{owner=await api('account',v);render();status('Account settings saved. Other sessions were signed out.');},'Save Account Settings','Use your current password to change your email or password. Your username stays bucsweb.');
 button(app,'Back To Editor',render);
}
function display(row){
 if(section==='schoolBasketball')return [row[1]||'Opponent',row[0],row[4]==='JV'?'JV':'MH '+String(row[4]||'').split('').join(' & ')].join(' · ');
 if(section.endsWith('Wrestling'))return [row[1]||'Opponent',row[0],row[4]==='mh'?'Mid High':row[4]==='both'?'Both':row[4]==='hs'?'High School':/\bJH\b/i.test(row[2])?'Both':'High School'].join(' · ');
 const key=section==='articles'?'title':section==='games'?'title':(section==='pages'||section==='brackets'||section==='media')?'title':section==='teams'?'name':section==='navigation'?'label':section==='scores'?'2':section==='softball'?'1':'2';
 return [row[key]||'Untitled',row.date??(Array.isArray(row)?row[0]:'')].filter(Boolean).join(' · ');
}
function newRow(){
 if(section==='articles')return {id:'article-'+slug(),title:'',...centralNow(),tag:'News',sport:'community',body:''};
 if(section==='games')return {id:'game-'+slug(),sport:doc.data.teams[0]?.id??'',date:localDate(),time:'Time TBD',title:''};
 if(section==='media')return {id:'media-'+slug(),sport:'community',title:''};
 if(section==='brackets')return {id:'bracket-'+slug(),title:'',category:'Tournament'};
 if(section==='pages')return {id:'page-'+slug(),title:''};
 if(section==='teams')return {id:'sport-'+slug(),name:'',group:'Other'};
 if(section==='navigation')return {label:'',link:'#news',group:'Features'};
 return tabs[section][1].map(([k,name,type])=>type==='number'?null:type==='date'?localDate():'');
}
function backup(){
 const a=document.createElement('a');const url=URL.createObjectURL(new Blob([JSON.stringify(doc.data,null,2)],{type:'application/json'}));a.href=url;a.download='bucsweb-content-backup-'+localDate()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function centralNow(d=new Date()){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d).map(x=>[x.type,x.value]));
 return {date:parts.year+'-'+parts.month+'-'+parts.day,publishedTime:parts.hour+':'+parts.minute};
}
function visible(a,now=new Date()){
 if(!a.publishedTime)return true;
 const target=a.date+'T'+a.publishedTime,ct=centralNow(now);
 if(ct.date!==a.date)return ct.date>a.date;
 // The first occurrence of a repeated fall-back hour remains published.
 const prior=centralNow(new Date(+now-3600000));
 return [ct,prior].some(x=>x.date+'T'+x.publishedTime>=target);
}
const socialDrafts=new WeakMap();
function socialDraft(row){
 if(socialDrafts.has(row))return socialDrafts.get(row);
 const job=doc.social?.[row.id];
 const draft={enabled:job?.state==='queued'||!liveIds.has(row.id),caption:job?.caption||'',changed:false};
 socialDrafts.set(row,draft);
 return draft;
}
function socialStatus(job){
 if(!job)return '';
 return ({posted:'Facebook published · '+job.post,queued:'Facebook queued for the article’s publication time.',pending:'Facebook pending. '+(job.reason||''),off:'Facebook sharing off.',sending:'Facebook delivery in progress. Refresh to check the result.',check:'Facebook delivery unconfirmed. Check the Page before posting manually.'})[job.state]||'';
}
function socialChoices(){
 return doc.data.articles.flatMap(row=>{
  const d=socialDraft(row);
  return !liveIds.has(row.id)||d.changed?[{id:row.id,enabled:d.enabled,caption:d.caption.trim()}]:[];
 });
}
async function generateCaption(row){
 const draft=socialDraft(row),title=row.title||'',original=row.body||'',previous=draft.caption;
 let body=original;
 if(row.bodyFormat==='html'){
  const t=document.createElement('template');t.innerHTML=sanitizeArticleHtml(original);
  for(const el of t.content.querySelectorAll('p,div,br,h2,li'))el.after(' ');
  body=t.content.textContent;
 }
 body=body.replace(/!\[[^\]]*\]\([^)]*\)/g,'').replace(/https?:\/\/\S+/g,'').trim();
 if(!title.trim()||!body)throw Error('Enter the article headline and body first.');
 if(draft.busy)throw Error('Wait for the caption to finish.');
 draft.busy=true;
 try{
  const {caption}=await api('facebook-caption',{title:title.slice(0,250),body:body.slice(0,9000)});
  if(row.title!==title||row.body!==original||draft.caption!==previous||!draft.enabled)throw Error('The draft changed. Generate the caption again.');
  draft.caption=caption;draft.changed=true;
 }finally{draft.busy=false}
}
function socialEditor(shell,row){
 const job=doc.social?.[row.id],fresh=!liveIds.has(row.id);
 const area=div(shell,'article-tools facebook-panel');
 add(area,'h3','Facebook');
 if(!fresh&&(!job||!['queued','off'].includes(job.state))){
  add(area,'p',job?socialStatus(job):'Editing this existing article will not create a Facebook post.');
  if(job?.caption)add(area,'p',job.caption);
  if(job?.state==='pending')button(area,'Retry Facebook',async()=>{
   if(dirty)return status('Save your website changes before retrying Facebook.',true);
   if(!confirm('Send this caption and the published article link to Facebook?'))return;
   try{
    const receipt=await api('facebook-retry',{id:row.id,version:doc.version});
    doc.social[row.id]=receipt;render();status(socialStatus(receipt),receipt.state!=='posted');
   }catch(err){status(err.message,true)}
  });
  return;
 }
 const d=socialDraft(row);
 const label=add(area,'label'),toggle=add(label,'input');toggle.type='checkbox';toggle.checked=d.enabled;label.append(' Post to Facebook');
 const group=div(area,'facebook-options');
 const help=add(group,'p','Review the teaser before publishing. The website article stays as written. Scheduled posts wait until the story is live.');help.className='muted';
 const caption=field(group,'facebook-caption','Facebook caption',d.caption,'textarea');caption.maxLength=480;caption.rows=4;
 const count=add(group,'small'),url=add(group,'p','Link added automatically · https://tonkawabucsweb.com/story/'+row.id);url.className='muted';
 const feedback=add(group,'p');feedback.setAttribute('role','status');
 const write=button(group,'Generate AI caption',async()=>{
  if(d.caption.trim()&&!confirm('Replace the current Facebook caption with a new AI draft?'))return;
  write.disabled=true;feedback.textContent='Drafting caption…';
  try{
   await generateCaption(row);caption.value=d.caption;markDirty();feedback.textContent='Review or edit your caption before publishing.';
  }catch(err){feedback.textContent=err.message}
  finally{refresh()}
 });
 function refresh(){
  group.hidden=!d.enabled;
  write.disabled=!!d.busy;
  write.textContent=d.caption?'Regenerate caption':'Generate AI caption';
  count.textContent=d.caption.length+' / 480';
 }
 toggle.onchange=()=>{d.enabled=toggle.checked;d.changed=true;markDirty();refresh()};
 caption.oninput=()=>{d.caption=caption.value;d.changed=true;markDirty();refresh()};
 refresh();
}
const requiredFields={articles:['id','title','date','body'],games:['id','sport','date','time','title'],teams:['id','name','group'],navigation:['label','link'],pages:['id','title'],brackets:['id','title'],media:['id','sport','title'],scores:['0','1','2'],football:['0','2'],softball:['0','1','2'],boysCrossCountry:['0','2'],girlsCrossCountry:['0','2'],schoolBasketball:['0','1','2','4'],boysWrestling:['0','1','2'],girlsWrestling:['0','1','2']};
function rowIssues(kind,index,row){
 const missing=[],push=(key,message)=>missing.push({kind,index,key,message});
 const labels=Object.fromEntries(tabs[kind][1].map(([key,label])=>[key,label]));
 for(const key of requiredFields[kind]||[]){
  if(typeof row[key]!=='string'||!row[key].trim())push(key,(labels[key]||key)+' is required.');
 }
 if(kind==='articles'){
  if((!liveIds.has(row.id)||(section==='articles'&&doc.data.articles[sel]===row))&&!row.publishedTime)push('publishedTime','Publication time is required.');
  const d=coverDrafts.get(row),old=liveCovers.get(row.id);
  const legacy=old&&!old.tall&&!row.coverPortrait&&(row.coverPhoto||'')===old.wide&&!d?.changed;
  if(!legacy){
   if(!(d?coverReady(d,'wide','landscape'):row.coverPhoto))push('cover-landscape','Choose a main image and set the landscape crop.');
   if(!(d?coverReady(d,'tall','portrait'):row.coverPortrait))push('cover-portrait','Choose a separate portrait image or crop the main image.');
  }
  for(const [i,b] of (row.buttons||[]).entries()){
   if(!b.label?.trim())push('button-label-'+i,'Button label is required.');
   if(!b.link?.trim())push('button-link-'+i,'Button link is required.');
  }
 }
 return missing;
}
function allPublicationIssues(){
 return Object.keys(tabs).flatMap(kind=>(doc.data[kind]||[]).flatMap((row,index)=>rowIssues(kind,index,row)));
}
function clearValidation(){
 for(const el of app.querySelectorAll('.publication-error-text'))el.remove();
 for(const el of app.querySelectorAll('[data-publication-invalid]')){el.removeAttribute('data-publication-invalid');el.removeAttribute('aria-invalid');el.removeAttribute('aria-describedby');el.classList.remove('publication-invalid');}
}
function highlightIssues(issues,focus=false){
 clearValidation();
 let first=null;
 for(const issue of issues){
  if(issue.kind!==section||issue.index!==sel)continue;
  let target=app.querySelector('[data-validation-key="'+issue.key+'"]')||app.querySelector('[name="'+issue.key+'"]');
  if(issue.key==='body'&&target?.closest('label')?.hidden)target=app.querySelector('.visual-editor');
  if(!target)continue;
  target.classList.add('publication-invalid');target.dataset.publicationInvalid='true';target.setAttribute('aria-invalid','true');
  const message=document.createElement('p');message.className='publication-error-text';message.textContent=issue.message;message.id='publication-error-'+issue.key;message.setAttribute('role','alert');target.setAttribute('aria-describedby',message.id);
  if(target.dataset.validationKey)target.append(message);else target.after(message);
  first ||= target;
 }
 if(focus&&first){first.scrollIntoView({block:'center',behavior:'smooth'});(first.matches('input,select,textarea,[contenteditable]')?first:first.querySelector('input,button:not(:disabled)'))?.focus({preventScroll:true});}
}
function showPublicationIssues(issues){
 if(!issues.length)return false;
 validationActive=true;
 const selected=issues.find(i=>i.kind===section&&i.index===sel)||issues[0];
 if(selected.kind!==section||selected.index!==sel){section=selected.kind;sel=selected.index;render();routeEditor();}
 highlightIssues(issues,true);
 status('Publication blocked: '+issues.length+' missing required field'+(issues.length===1?'':'s')+'. Correct the red highlighted fields and try again.',true);
 return true;
}
function refreshPublicationIssues(){
 if(validationActive&&doc&&tabs[section]&&doc.data[section]?.[sel])highlightIssues(rowIssues(section,sel,doc.data[section][sel]));
}

async function publish(){
 if(sponsorDirty){status('Save or discard your sponsor changes before publishing site content.',true);return;}
 const article=section==='articles'?doc.data.articles[sel]:null;
 if(showPublicationIssues(allPublicationIssues()))return;
 const choices=socialChoices();
 const review=choices.find(c=>c.enabled&&(!c.caption||c.caption.length>480||/https?:\/\/|www\./i.test(c.caption)));
 if(review){
  section='articles';sel=doc.data.articles.findIndex(a=>a.id===review.id);
  const row=doc.data.articles[sel];
  if(socialDraft(row).busy)return status('Wait for the caption to finish.');
  let error='';
  if(review.caption)error='Use up to 480 characters without links. The article link is added automatically.';
  else{
   app.inert=true;status('Drafting a Facebook caption for review…');
   try{await generateCaption(row)}catch(err){error=err.message}finally{app.inert=false}
  }
  dirty=true;render();routeEditor();
  const info=error||'Review your Facebook caption, then click Publish Changes to confirm. Nothing has been published yet.';
  status(info,!!error);const panel=app.querySelector('.facebook-panel');
  panel.querySelector('[role=status]').textContent=info;
  if(error){validationActive=true;highlightIssues([{kind:'articles',index:sel,key:'facebook-caption',message:info}]);}
  panel.scrollIntoView({block:'center'});panel.querySelector('textarea').focus({preventScroll:true});return;
 }
 if(doc.data.articles.some(a=>socialDraft(a).busy))return status('Wait for caption generation to finish.');
 app.inert=true;status('Saving website changes…');
 try{
  await prepareCovers(doc.data.articles);
  const {social,...site}=doc;
  const next=await api('save',{...site,facebook:choices});
  doc=next;updateLiveIds();dirty=false;render();
  const result=article?doc.social?.[article.id]:null;
  const summary=article&&!visible(article)?'Scheduled for '+article.date+' at '+article.publishedTime+' Central.':'Website changes saved.';
  status([summary,socialStatus(result)].filter(Boolean).join(' '),['check','pending'].includes(result?.state));
  if(article&&visible(article)){msg.append(nl());const a=add(msg,'a','View Published Article');a.href='/story/'+encodeURIComponent(article.id);a.target='_blank';a.rel='noopener';}
 }catch(e){status(e.message,true)}
 finally{app.inert=false}
}
function markDirty(){dirty=true;refreshPublicationIssues();document.getElementById('publish').disabled=false;for(const b of app.querySelectorAll('.publish-local'))b.disabled=false;document.getElementById('editing-tip').textContent='Unsaved changes. Future articles will appear at their scheduled Central time.';}

function supportedPhoto(file){
 if(!file||file.size>15*1024*1024||!file.size)return false;
 return /^image\/(jpeg|png|webp)$/i.test(file.type)||(!file.type&&/\.(?:jpe?g|png|webp)$/i.test(file.name));
}
function photoFileDrag(e){return Array.from(e.dataTransfer?.types||[]).includes('Files')||Boolean(e.dataTransfer?.files?.length);}


// Coordinates are fractions of the full source. Scale both axes by the same factor.
function fitCrop(o,edge,dx,dy,minX,minY){
 const w=o.right-o.left,h=o.bottom-o.top;
 const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
 if(edge==='move'){
  const left=clamp(o.left+dx,0,1-w),top=clamp(o.top+dy,0,1-h);
  return {left,top,right:Math.min(1,left+w),bottom:Math.min(1,top+h)};
 }
 const x=edge.includes('w')?-1:edge.includes('e')?1:0;
 const y=edge.includes('n')?-1:edge.includes('s')?1:0;
 const a=o.left+(1-x)*w/2,b=o.top+(1-y)*h/2;
 const room=(p,d)=>d>0?1-p:d<0?p:2*Math.min(p,1-p);
 const change=(x*dx/w+y*dy/h)/(Math.abs(x)+Math.abs(y));
 const scale=clamp(1+change,Math.min(1,Math.max(minX/w,minY/h)),Math.min(room(a,x)/w,room(b,y)/h));
 return {left:Math.max(0,a-(1-x)*w*scale/2),top:Math.max(0,b-(1-y)*h*scale/2),
  right:Math.min(1,a+(1+x)*w*scale/2),bottom:Math.min(1,b+(1+y)*h*scale/2)};
}
const cropClamp=(n,min,max)=>Math.max(min,Math.min(max,n));
function startingCrop(w,h,ratio){
 const width=Math.min(w,h*ratio),height=width/ratio;
 return {left:(1-width/w)/2,top:(1-height/h)/2,right:(1+width/w)/2,bottom:(1+height/h)/2};
}
function resizeCrop(o,edge,dx,dy,minX,minY){
 const next={...o};
 if(edge==='move'){
  dx=cropClamp(dx,-o.left,1-o.right);dy=cropClamp(dy,-o.top,1-o.bottom);
  return {left:o.left+dx,right:o.right+dx,top:o.top+dy,bottom:o.bottom+dy};
 }
 if(edge.includes('w'))next.left=cropClamp(o.left+dx,0,o.right-minX);
 if(edge.includes('e'))next.right=cropClamp(o.right+dx,o.left+minX,1);
 if(edge.includes('n'))next.top=cropClamp(o.top+dy,0,o.bottom-minY);
 if(edge.includes('s'))next.bottom=cropClamp(o.bottom+dy,o.top+minY,1);
 return next;
}
function savedCropRect(w,h,r){
 if(!r)return {x:0,y:0,w,h};
 const x=cropClamp(Math.round(r.left*w),0,w-1), y=cropClamp(Math.round(r.top*h),0,h-1);
 const right=cropClamp(Math.round(r.right*w),x+1,w),bottom=cropClamp(Math.round(r.bottom*h),y+1,h);
 return {x,y,w:right-x,h:bottom-y};
}
function checkPhotoDimensions(im){
 if(!im.naturalWidth||!im.naturalHeight||im.naturalWidth*im.naturalHeight>48000000)throw Error('The photo is too large or could not be opened. Choose a smaller copy.');
}
async function openCropDialog(file,prior,anchor,onApply,ratio){
 const url=URL.createObjectURL(file),im=new Image();im.src=url;
 try{await im.decode();checkPhotoDimensions(im);}
 catch(err){URL.revokeObjectURL(url);throw err;}
 if(!anchor.isConnected){URL.revokeObjectURL(url);return;}
 const dlg=add(document.body,'dialog');dlg.className='photo-crop-dialog';dlg.setAttribute('aria-label','Photo Preview And Crop');
 add(dlg,'h2','Photo Preview And Crop');
 const instruction=add(dlg,'p',ratio?'Drag the frame to move it. Use Zoom to adjust framing.':'Drag an edge or corner to resize the crop. Drag inside the box to move it. You can also tab to a handle and use the arrow keys.');instruction.className='muted';
 const sourceW=im.naturalWidth,sourceH=im.naturalHeight;
 const full=()=>ratio?startingCrop(sourceW,sourceH,ratio):({left:0,top:0,right:1,bottom:1});
 let state=prior?{...prior}:full(),active=null;
 const shape=ratio?null:field(dlg,'crop-shape','Starting Shape','','select',[['','Freeform'],['1.7777777778','Wide (16:9)'],['2.45','Homepage Card'],['1','Square'],['0.8','Portrait (4:5)']]);
 if(ratio)add(dlg,'strong',(ratio<1?'Portrait · 4:5':'Landscape · 16:9')+' · Drag edges to resize or center to move');
 else shape.closest('label').className='crop-shape';
 const frame=div(dlg,'crop-frame');
 const stage=div(frame,'crop-stage');stage.style.setProperty('--crop-display',Math.max(1,Math.min(860,Math.floor(490*sourceW/sourceH),sourceW))+'px');
 const img=add(stage,'img');img.src=url;img.alt='Photo being cropped';img.draggable=false;
 const box=div(stage,'crop-box');box.setAttribute('role','group');box.setAttribute('aria-label','Crop box');
 const mover=button(box,'Move crop',null,'crop-move');
 const handles=[['nw','Top left'],['n','Top edge'],['ne','Top right'],['e','Right edge'],['se','Bottom right'],['s','Bottom edge'],['sw','Bottom left'],['w','Left edge']];
 for(const [edge,label] of handles)bind(button(box,label,null,'crop-handle crop-'+edge),edge);
 bind(mover,'move');
 const live=add(dlg,'p');live.className='crop-size muted';live.setAttribute('aria-live','polite');
 const actions=div(dlg,'toolbar');
 function paint(announce=true){
  const pct=n=>100*n+'%';
  Object.assign(box.style,{left:pct(state.left),top:pct(state.top),width:pct(state.right-state.left),height:pct(state.bottom-state.top)});
  if(announce){const r=savedCropRect(sourceW,sourceH,state);live.textContent=r.w+' × '+r.h+' pixels selected';}
 }
 function minEdges(){
  const r=stage.getBoundingClientRect();
  return [Math.min(.35,Math.max(1/sourceW,24/(r.width||860))),Math.min(.35,Math.max(1/sourceH,24/(r.height||490)))];
 }
 function change(origin,edge,dx,dy,announce){
  const [mX,mY]=minEdges();
  state=(ratio?fitCrop:resizeCrop)(origin,edge,dx,dy,Math.min(mX,origin.right-origin.left),Math.min(mY,origin.bottom-origin.top));if(shape)shape.value='';paint(announce);
 }
 function bind(control,edge){
  control.addEventListener('pointerdown',e=>{
   if(e.button!==0)return;e.preventDefault();
   const r=stage.getBoundingClientRect();if(!r.width||!r.height)return;
   active={id:e.pointerId,px:e.clientX,py:e.clientY,width:r.width,height:r.height,origin:{...state}};
   control.setPointerCapture(e.pointerId);
  });
  control.addEventListener('pointermove',e=>{if(active?.id===e.pointerId)change(active.origin,edge,(e.clientX-active.px)/active.width,(e.clientY-active.py)/active.height,false);});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])control.addEventListener(event,()=>{if(active){active=null;paint();}});
  control.addEventListener('keydown',e=>{
   const dirs={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]},d=dirs[e.key];
   if(!d)return;e.preventDefault();const step=e.shiftKey ? .05 : .01;change(state,edge,d[0]*step,d[1]*step,true);
  });
 }
 shape?.addEventListener('change',()=>{state=shape.value?startingCrop(sourceW,sourceH,+shape.value):{...state};paint();});
 button(actions,'Reset',()=>{state=full();if(shape)shape.value='';paint();});
 button(actions,'Cancel',()=>dlg.close());
 button(actions,'Apply Crop',()=>{const r=savedCropRect(sourceW,sourceH,state);onApply(!ratio&&r.w===sourceW&&r.h===sourceH?null:{...state});dlg.close();},'');
 dlg.addEventListener('close',()=>{URL.revokeObjectURL(url);dlg.remove();if(anchor.isConnected)anchor.focus();},{once:true});
 paint();dlg.showModal();
}
function photoChooser(node,key,label,{multiple=false,onChoose}={}){
 const group=div(node,'photo-file-group');
 const wrap=add(group,'label');wrap.className='photo-drop';const title=add(wrap,'strong',label);title.className='photo-drop-title';
 const help=add(wrap,'span',multiple?'Drop photos here or click to browse':'Drop a photo here or click to browse');help.className='photo-drop-help';
 const selection=add(wrap,'span','No photo selected');selection.className='photo-drop-selection';selection.setAttribute('aria-live','polite');
 const input=add(wrap,'input');input.type='file';input.name=key;input.accept='image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp';input.multiple=multiple;
 input.setAttribute('aria-label',label);let queue=[];let depth=0;const crops=new Map();
 const preview=button(group,'Preview & Crop',async()=>{const file=queue[0];if(!file)return;preview.disabled=true;try{await openCropDialog(file,crops.get(file),preview,edit=>{if(edit)crops.set(file,edit);else crops.delete(file);render();});}catch{status('This image could not be opened for cropping.',true);}finally{preview.disabled=!queue.length;}},'secondary photo-crop-open');
 if(onChoose)preview.remove();
 function render(){
  wrap.classList.toggle('has-photo',Boolean(queue.length));
  selection.textContent=queue.length?queue[0].name+(crops.has(queue[0])?' · Crop applied':'')+(queue.length>1?' · '+(queue.length-1)+' more queued':''):'No photo selected';
  preview.disabled=!queue.length;
 }
 function choose(files){
  if(input.disabled||!files?.length)return;
  const list=Array.from(files);
  if(list.length>(multiple?10:1)){status(multiple?'Choose up to 10 photos at once.':'Choose one cover photo.',true);return;}
  if(list.some(file=>!supportedPhoto(file))){status('Use JPG, PNG, or WebP photos under 15 MB each.',true);return;}
  crops.clear();queue=list;render();
  if(onChoose){onChoose(queue[0]);return;}
  status(multiple&&queue.length>1?'Photos selected. Attach each photo in turn.':'Photo selected.');
 }
 input.addEventListener('change',()=>{choose(input.files);input.value='';});
 wrap.addEventListener('dragenter',e=>{if(!photoFileDrag(e))return;e.preventDefault();if(input.disabled)return;depth++;wrap.classList.add('is-over');});
 wrap.addEventListener('dragover',e=>{if(!photoFileDrag(e))return;e.preventDefault();e.dataTransfer.dropEffect=input.disabled?'none':'copy';});
 wrap.addEventListener('dragleave',()=>{depth=Math.max(0,depth-1);if(!depth)wrap.classList.remove('is-over');});
 wrap.addEventListener('drop',e=>{
  if(!photoFileDrag(e))return;
  e.preventDefault();e.stopPropagation();depth=0;wrap.classList.remove('is-over');choose(e.dataTransfer.files);
 });
 render();return {first:()=>queue[0],crop:()=>crops.get(queue[0]),remaining:()=>queue.length,advance:()=>{crops.delete(queue.shift());render();}};
}
// A file dropped just outside the target must not replace the editor tab.
for(const event of ['dragover','drop'])document.addEventListener(event,e=>{if(photoFileDrag(e))e.preventDefault();});

async function makeJPEG(file,edit){
 if(!supportedPhoto(file))throw Error('Choose a JPG, PNG, or WebP photo under 15 MB.');
 const url=URL.createObjectURL(file);
 try{
  const im=new Image();im.src=url;await im.decode();
  checkPhotoDimensions(im);const fit=edit?.fit===4/5;const r=savedCropRect(im.naturalWidth,im.naturalHeight,fit?null:edit);
  const canvas=document.createElement('canvas');const ctx=canvas.getContext('2d');
  for(const max of [1600,1240,900]){
   const ratio=Math.min(1,max/Math.max(r.w,r.h));
   const w=Math.max(1,Math.round(r.w*ratio)),h=Math.max(1,Math.round(r.h*ratio));
   canvas.width=fit?Math.max(w,Math.round(h*4/5)):w;canvas.height=fit?Math.max(h,Math.round(w*5/4)):h;
   if(Math.max(canvas.width,canvas.height)>max){const scale=max/Math.max(canvas.width,canvas.height);canvas.width=Math.round(canvas.width*scale);canvas.height=Math.round(canvas.height*scale);}
   ctx.fillStyle=fit?'#191919':'#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);
   const scale=Math.min(canvas.width/w,canvas.height/h),dw=w*scale,dh=h*scale;
   ctx.drawImage(im,r.x,r.y,r.w,r.h,(canvas.width-dw)/2,(canvas.height-dh)/2,dw,dh);
   for(const quality of [.84,.71,.56]){
    const data=canvas.toDataURL('image/jpeg',quality).split(',')[1];
    if(data&&data.length<=600000)return data;
   }
  }
  throw Error('Could not resize that photo. Try a smaller copy.');
 }finally{URL.revokeObjectURL(url)}
}
const htmlText=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const htmlArticleTags=new Set(['P','BR','H1','H2','H3','H4','STRONG','B','EM','I','U','S','BLOCKQUOTE','UL','OL','LI','A','IMG','FIGURE','FIGCAPTION','TABLE','CAPTION','THEAD','TBODY','TFOOT','TR','TH','TD','HR','PRE','CODE','SPAN','DIV','DETAILS','SUMMARY','SUP','SUB','DL','DT','DD']);
const htmlDropTags=new Set(['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','SVG','MATH','FORM','INPUT','BUTTON','TEXTAREA','SELECT','OPTION','BASE','META','LINK','TEMPLATE','NOSCRIPT','VIDEO','AUDIO','SOURCE']);
function articleHtmlUrl(raw,isImage=false){
 const value=String(raw||'').trim();
 if(!value||value.length>1500||/[\x00-\x20<>"']/u.test(value)||value.startsWith('//'))return '';
 let url;try{url=new URL(value,location.origin);}catch{return '';}
 if(!isImage){
  if(url.protocol==='mailto:')return /^mailto:[\w.+-]+@[\w.-]+$/i.test(value)?value:'';
  if(url.protocol!=='https:'||url.username||url.password)return '';
  if(value.startsWith('#'))return /^#[a-z0-9/-]+$/i.test(value)?value:'';
  if(!value.startsWith('/')&&!/^https:\/\//i.test(value))return '';
  return url.href;
 }
 if(url.protocol!=='https:'||url.username||url.password||!(/^https:\/\//i.test(value)||value.startsWith('/')))return '';
 if(url.origin===location.origin&&!/^\/(?:media\/[a-z0-9/_.-]+|api\/bucsweb\/photo\/[a-f0-9]{32})$/i.test(url.pathname))return '';
 return url.href;
}
function sanitizeArticleHtml(input){
 const inputNode=document.createElement('template');inputNode.innerHTML=input||'';
 const output=document.createElement('div');
 const walk=(node,to,depth=0)=>{
  if(depth>40)return;
  if(node.nodeType===3){to.append(document.createTextNode(node.textContent));return}
  if(node.nodeType!==1||node.namespaceURI!=='http://www.w3.org/1999/xhtml'||htmlDropTags.has(node.tagName))return;
  if(!htmlArticleTags.has(node.tagName)){for(const child of node.childNodes)walk(child,to,depth+1);return}
  if(node.tagName==='DIV'&&node.classList.contains('result-wrap')&&node.childElementCount===1&&node.firstElementChild.tagName==='TABLE'){walk(node.firstElementChild,to,depth+1);return;}
  const tag=node.tagName==='H1'?'h2':node.tagName.toLowerCase();
  const el=document.createElement(tag);
  if(tag==='a'){
   const safe=articleHtmlUrl(node.getAttribute('href'));if(safe)el.setAttribute('href',safe);
  }
  if(tag==='img'){
   const safe=articleHtmlUrl(node.getAttribute('src'),true);if(!safe)return;
   el.setAttribute('src',safe);el.setAttribute('alt',(node.getAttribute('alt')||'').slice(0,180));el.setAttribute('loading','lazy');
   if(/\/api\/bucsweb\/photo\/[a-f0-9]{32}$/.test(safe))el.className='html-uploaded-img';
  }
  if(tag==='figure')el.className='article-photo';
  if(tag==='table')el.className='season-table';
  if(tag==='th'||tag==='td'){
   for(const attr of ['colspan','rowspan']){const n=Number(node.getAttribute(attr));if(Number.isInteger(n)&&n>0&&n<=30)el.setAttribute(attr,String(n));}
   const scope=node.getAttribute('scope');if(tag==='th'&&['row','col','rowgroup','colgroup'].includes(scope))el.setAttribute('scope',scope);
  }
  for(const child of node.childNodes)walk(child,el,depth+1);
  if(tag==='table'){const sc=document.createElement('div');sc.className='result-wrap';sc.tabIndex=0;sc.setAttribute('aria-label','Scrollable article table');sc.append(el);to.append(sc);}
  else to.append(el);
 };
 for(const node of inputNode.content.childNodes)walk(node,output);
 return output.innerHTML;
}


function textToEditorHtml(input){
 const inline=text=>text.split(/(\[[^\]\n]+\]\([^\s<>()]+\))/g).map(part=>{
  const link=part.match(/^\[([^\]\n]+)\]\(([^\s<>()]+)\)$/);
  const url=link?articleHtmlUrl(link[2]):'';
  return url?'<a href="'+htmlText(url)+'">'+htmlText(link[1])+'</a>':htmlText(part);
 }).join('');
 return input.split(/\n\s*\n|\n(?=## )/).map(chunk=>{
  const lines=chunk.split('\n').filter(Boolean);
  if(lines.length>=3&&lines.every(l=>/^\|.+\|$/.test(l))&&/^\|\s*:?-+/.test(lines[1])){
   const row=(line,cell)=>'<tr>'+line.slice(1,-1).split('|').map(val=>'<'+cell+'>'+inline(val.trim())+'</'+cell+'>').join('')+'</tr>';
   return '<table><thead>'+row(lines[0],'th')+'</thead><tbody>'+lines.slice(2).map(line=>row(line,'td')).join('')+'</tbody></table>';
  }
  return lines.map(line=>{
   if(line.startsWith('## '))return '<h2>'+inline(line.slice(3))+'</h2>';
   const img=line.match(/^!\[([^\]\n]*)\]\(([^\s<>()]+)\)(?:[ \t]+(.+))?$/), url=img?articleHtmlUrl(img[2],true):'';
   if(url)return '<figure><img src="'+htmlText(url)+'" alt="'+htmlText(img[1])+'">'+(img[3]?'<figcaption>'+inline(img[3])+'</figcaption>':'')+'</figure>';
   return '<p>'+inline(line)+'</p>';
  }).join('\n');
 }).join('\n\n');
}
function htmlControls(node,row,body){
 const bodyLabel=body.closest('label'), opts=[['text','Article Text'],['html','HTML']];
 const switcher=field(node,'bodyFormat','Article Body Format',row.bodyFormat||'text','select',opts,true);
 bodyLabel.before(switcher.closest('label'));
 const shell=div(node,'wide visual-shell');bodyLabel.after(shell);
 const bar=div(shell,'toolbar rich-toolbar');bar.setAttribute('role','group');bar.setAttribute('aria-label','Article formatting');
 const visual=div(shell,'visual-editor');visual.contentEditable='true';visual.setAttribute('role','textbox');visual.setAttribute('aria-label','Visual Article Body');visual.setAttribute('aria-multiline','true');
 const sourceBar=div(shell,'toolbar');const help=add(shell,'p','Use the visual toolbar or switch to source code to write HTML directly.');help.className='muted';
 let source=false,savedRange=null,internal=false;
 function remember(){const selection=window.getSelection();if(selection?.rangeCount&&visual.contains(selection.anchorNode)&&visual.contains(selection.focusNode))savedRange=selection.getRangeAt(0).cloneRange();}
 function value(value){internal=true;body.value=value;body.dispatchEvent(new Event('input'));internal=false;}
 function sync(){value(sanitizeArticleHtml(visual.innerHTML));}
 function restoreCaret(){
  visual.focus();const s=window.getSelection();
  if(savedRange&&visual.contains(savedRange.commonAncestorContainer)){s.removeAllRanges();s.addRange(savedRange);}
  else{s.selectAllChildren(visual);s.collapseToEnd();}
 }
 function visualInsert(html){
  restoreCaret();
  document.execCommand('insertHTML',false,sanitizeArticleHtml(html));remember();sync();
 }
 function toggleToolbar(label,operation){const b=button(bar,label,operation);b.addEventListener('mousedown',e=>e.preventDefault());return b;}
 function command(name,arg){restoreCaret();document.execCommand(name,false,arg);remember();sync();}
 toggleToolbar('Bold',()=>command('bold'));toggleToolbar('Italic',()=>command('italic'));toggleToolbar('Heading',()=>command('formatBlock','h2'));
 toggleToolbar('Paragraph',()=>command('formatBlock','p'));toggleToolbar('Bullets',()=>command('insertUnorderedList'));toggleToolbar('Numbered List',()=>command('insertOrderedList'));
 toggleToolbar('Link',()=>{remember();const raw=window.prompt('Link address (HTTPS or site link)');if(raw===null)return;const safe=articleHtmlUrl(raw);if(!safe){status('Enter a valid HTTPS link or site anchor.',true);return;}if(savedRange&&!savedRange.collapsed)command('createLink',safe);else visualInsert('<a href="'+htmlText(safe)+'">'+htmlText(window.prompt('Link text',safe)||safe)+'</a>');});
 toggleToolbar('Image URL',()=>{remember();const raw=window.prompt('Image address (HTTPS)');if(raw===null)return;const safe=articleHtmlUrl(raw,true);if(!safe){status('Enter a valid HTTPS image address, or use Attach Photo below.',true);return;}const alt=window.prompt('Image description (optional)');if(alt===null)return;visualInsert('<figure><img src="'+htmlText(safe)+'" alt="'+htmlText(alt)+'"></figure>');});
 for(const ev of ['keyup','mouseup','input','focusout'])visual.addEventListener(ev,remember);
 visual.addEventListener('input',sync);
 visual.addEventListener('paste',e=>{e.preventDefault();remember();const clip=e.clipboardData;if(!clip)return;const raw=clip.getData('text/html');if(raw)visualInsert(raw);else {restoreCaret();document.execCommand('insertText',false,clip.getData('text/plain'));remember();sync();}});
 visual.addEventListener('drop',e=>e.preventDefault());
 body.addEventListener('input',()=>{if(!internal&&switcher.value==='html'&&!source){visual.innerHTML=sanitizeArticleHtml(body.value);savedRange=null;}});
 const chooser=button(sourceBar,'Edit HTML Source',()=>{
  if(source){visual.innerHTML=sanitizeArticleHtml(body.value);savedRange=null;}
  else sync();
  source=!source;refresh();(source?body:visual).focus();
 });
 function refresh(){
  const html=switcher.value==='html';
  shell.hidden=!html;bar.hidden=visual.hidden=!html||source;
  bodyLabel.hidden=html&&!source;body.classList.toggle('html-source',html);
  body.spellcheck=!html;chooser.textContent=source?'Back To Visual Editor':'Edit HTML Source';
 }
 switcher.onchange=()=>{
  const html=switcher.value==='html', current=row.bodyFormat||'text';
  if(!html&&current==='html'&&!window.confirm('Switch to Article Text? If you publish in this mode, any HTML code will be shown as text.')){switcher.value='html';return;}
  if(html&&current!=='html'&&/\[season-(?:poster|chart|results)\]/.test(body.value)){switcher.value='text';status('Keep this article in Article Text to preserve its live season chart and results.',true);return;}
  row.bodyFormat=switcher.value;source=false;
  if(html){if(current!=='html'&&!/^\s*<\/?(?:p|div|h[1-4]|figure|img|table|ul|ol|a|strong|em|blockquote|pre|br|hr)\b/i.test(body.value))value(textToEditorHtml(body.value));visual.innerHTML=sanitizeArticleHtml(body.value);savedRange=null;}
  markDirty();refresh();
 };
 if(switcher.value==='html')visual.innerHTML=sanitizeArticleHtml(body.value);
 body.insertRichPhoto=html=>{if(switcher.value!=='html'||source)return false;visualInsert(html);return true;};
 refresh();
}

function creditPhotoKey(raw){
 const safe=articleHtmlUrl(raw,true);if(!safe)return '';
 const u=new URL(safe,location.origin);return u.origin===location.origin?u.pathname+u.search:u.href;
}
function setPhotoCredit(row,url,title,link){
 const key=creditPhotoKey(url);if(!key)return;
 const records=(Array.isArray(row.photoCredits)?row.photoCredits:[]).filter(c=>creditPhotoKey(c.url)!==key);
 title=String(title||'').trim();link=String(link||'').trim();
 if(title||link)records.push({url:key,title,link});
 if(records.length)row.photoCredits=records;else delete row.photoCredits;
 markDirty();
}
function attachedCreditPhotos(row,body){
 const keys=[];
 if(row.bodyFormat==='html'){const t=document.createElement('template');t.innerHTML=body.value;for(const im of t.content.querySelectorAll('img[src]'))keys.push(creditPhotoKey(im.getAttribute('src')));}
 else for(const m of body.value.matchAll(/!\[[^\]\n]*\]\(([^\s"'<>\)]+)\)/g))keys.push(creditPhotoKey(m[1]));
 return [...new Set(keys.filter(Boolean))];
}
const coverDrafts=new WeakMap();
const coverReady=(d,out,key)=>!!(d?.[out]||d?.[key]);
async function prepareCovers(rows){
 for(const row of rows){
  const d=coverDrafts.get(row);
  if(d?.changed&&(!coverReady(d,'wide','landscape')||!coverReady(d,'tall','portrait')))throw Error('Apply both cover layouts for '+(row.title||'the article')+' before publishing.');
 }
 for(const row of rows){
  const d=coverDrafts.get(row);if(!d?.changed)continue;
  const upload=async(file,edit)=>(await api('upload-photo',{jpeg:await makeJPEG(file,edit)})).url;
  if(!d.source&&d.file)d.source=await upload(d.file,null);
  if(!d.source&&/^\/api\/bucsweb\/photo\/[a-f0-9]{32}$/.test(d.wide||''))d.source=d.wide;
  if(!d.wide)d.wide=await upload(d.file,d.landscape);
  if(d.portraitFile&&!d.portraitSource)d.portraitSource=await upload(d.portraitFile,null);
  if(!d.tall)d.tall=await upload(d.portraitFile||d.file,d.portrait);
  Object.assign(row,{coverPhoto:d.wide,coverPortrait:d.tall,coverFrames:JSON.stringify([d.landscape||null,d.portrait||null]),portraitAlt:row.portraitAlt||row.coverAlt||''});
  if(d.source)row.coverSource=d.source;else delete row.coverSource;
  if(d.portraitSource)row.coverPortraitSource=d.portraitSource;else delete row.coverPortraitSource;
 }
}
function coverTools(shell,row){
 const area=div(shell,'article-tools');
 add(area,'h3','Cover Photos');
 add(area,'p','Use the main image for the article and social sharing. Crop it for both previews, or upload a separate portrait image for article cards.').className='muted';
 const g=div(area,'grid'),original=add(g,'img');
 original.alt='Main cover source';original.style.cssText='max-width:100%;max-height:180px;object-fit:contain';
 let d=coverDrafts.get(row);
 if(!d){
  let frames=[];try{frames=JSON.parse(row.coverFrames||'[]')}catch{}
  d={source:row.coverSource,wide:row.coverPhoto,tall:row.coverPortrait,portraitSource:row.coverPortraitSource,landscape:frames[0],portrait:frames[1]};
  coverDrafts.set(row,d);
 }
 photoChooser(g,'cover-file','Choose Main Cover Photo',{onChoose:file=>{
  const separate=d.portraitFile||d.portraitSource;
  d={file,changed:true,...(separate?{portraitFile:d.portraitFile,portraitSource:d.portraitSource,tall:d.tall,portrait:d.portrait}:{})};
  coverDrafts.set(row,d);markDirty();refresh();status('Main photo selected. Set the landscape crop'+(separate?' or keep the separate portrait.':' and choose or crop the portrait.'));
 }});
 const fields=div(area,'grid');
 for(const [key,label,max] of [['coverAlt','Main Image Description (Optional)',180],['portraitAlt','Portrait Image Description (Optional)',180],['coverCreditTitle','Photo Credit Title (Optional)',180],['coverCreditLink','Photo Credit Link (Optional)',1500]]){
  const input=field(fields,key,label,row[key]||'');input.maxLength=max;
  input.oninput=()=>{row[key]=input.value.trim();markDirty();};
 }
 const panels=div(area,'grid'),views=[];
 for(const [name,key,out,ratio] of [['Landscape','landscape','wide',16/9],['Portrait','portrait','tall',4/5]]){
  const panel=div(panels,'article-tools');panel.dataset.validationKey='cover-'+key;
  add(panel,'h4',name+' Cover');
  const preview=add(panel,'img');
  preview.style.cssText='display:block;width:100%;max-width:'+(ratio<1?144:320)+'px;aspect-ratio:'+ratio+';object-fit:contain;background:#191919;border-radius:7px;margin-bottom:8px';
  preview.alt=name+' preview';
  const note=add(panel,'p');
  const portrait=key==='portrait';
  function fileFor(draft){return portrait&&(draft.portraitFile||draft.portraitSource)?draft.portraitFile:draft.file;}
  function urlFor(draft){return portrait&&draft.portraitSource?draft.portraitSource:draft.source||draft.wide;}
  async function getFile(draft){
   if(fileFor(draft))return fileFor(draft);
   const r=await fetch(urlFor(draft),{credentials:'same-origin'});
   if(!r.ok)throw Error('Choose the original photo again.');
   const file=new File([await r.blob()],'cover.jpg',{type:'image/jpeg'});
   if(portrait&&draft.portraitSource)draft.portraitFile=file;else draft.file=file;
   return file;
  }
  if(portrait)photoChooser(panel,'portrait-cover-file','Choose Separate Portrait Image',{onChoose:file=>{
   d.portraitFile=file;d.portraitSource=null;d.tall=null;d.portrait={fit:4/5};d.changed=true;markDirty();refresh();status('Separate portrait selected. The entire image will fit the portrait card; crop it instead if you prefer.');
  }});
  const btn=button(panel,'Set '+name+' Crop',async()=>{
   const draft=d;
   try{
    const file=await getFile(draft);
    if(d!==draft)return;
    await openCropDialog(file,d[key]?.fit?null:d[key],btn,edit=>{
     if(d!==draft)return;
     d[key]=edit;d[out]=null;d.changed=true;markDirty();refresh();
     status(coverReady(d,'wide','landscape')&&coverReady(d,'tall','portrait')?'Both cover layouts ready to publish.':name+' applied. Set the other cover.');
    },ratio);
   }catch(e){status(e.message,true);}
  });
  const fit=portrait?button(panel,'Fit Entire Portrait Image',async()=>{
   const draft=d;
   try{await getFile(draft);if(d!==draft)return;d.portrait={fit:4/5};d.tall=null;d.changed=true;markDirty();refresh();status('Full portrait image fitted without cropping.');}catch(e){status(e.message,true);}
  }):null;
  const shared=portrait?button(panel,'Use Main Image Instead',()=>{
   d.portraitFile=null;d.portraitSource=null;d.tall=null;d.portrait=null;d.changed=true;markDirty();refresh();status('Portrait now uses the main image. Set its crop or fit.');
  }):null;
  const reset=button(panel,'Reset '+name+' Crop',()=>{
   if(!portrait&&!d.source&&d.wide)d.source=d.wide;
   d[key]=null;d[out]=null;d.changed=true;markDirty();refresh();status('Set the '+name+' cover again before publishing.');
  });
  views.push(async()=>{
   const draft=d,edit=d[key],available=!!(fileFor(d)||urlFor(d));
   btn.disabled=!available;if(fit)fit.disabled=!available;
   if(shared)shared.hidden=!(d.portraitFile||d.portraitSource);
   reset.hidden=!edit&&!d[out];
   note.textContent=(portrait?'Article cards · 4:5'+(d.portraitFile||d.portraitSource?' · Separate image':' · Main image'):'Featured stories · 16:9')+(edit?.fit?' · Full image fitted':edit?' · Applied':d[out]?' · Current':' · Required');
   preview.style.display=d[out]||edit?'block':'none';
   if(d[out])preview.src=d[out];
   else if(edit)try{
    const jpeg=await makeJPEG(await getFile(draft),edit);
    if(d===draft&&edit===d[key])preview.src='data:image/jpeg;base64,'+jpeg;
   }catch(e){status(e.message,true);}
  });
 }
 function refresh(){
  original.hidden=!(d.file||d.source||d.wide);
  if(d.file){
   const url=URL.createObjectURL(d.file);original.onload=original.onerror=()=>URL.revokeObjectURL(url);original.src=url;
  }else if(!original.hidden)original.src=d.source||d.wide;
  for(const render of views)render();
 }
 const controls=div(area,'toolbar');
 const live=button(controls,'Publish Changes',publish,'');live.classList.add('publish-local');live.disabled=!dirty;
 refresh();
}
function articleTools(shell,row,body){
 const area=div(shell,'article-tools');add(area,'h3','Story Photos And Preview');
 add(area,'p','Place the cursor where the photo should go. You can add a short image description or caption. Photos stay private until you publish the article.').className='muted';
 const g=div(area,'grid'),upload=photoChooser(g,'story-photo','Choose Story Photos',{multiple:true}),alt=field(g,'photo-alt','Image Description (Optional)'),cap=field(g,'photo-caption','Caption (Optional)');
 alt.maxLength=180;cap.maxLength=220;
 const creditTitle=field(g,'photo-credit-title','Photo Credit Title (Optional)'),creditLink=field(g,'photo-credit-link','Photo Credit Link (Optional)');creditTitle.maxLength=180;creditLink.maxLength=1500;
 const controls=div(area,'toolbar');
 const attach=button(controls,'Attach Photo',async()=>{
  const a=alt.value.replace(/[\[\]\r\n]/g,' ').trim(),caption=cap.value.trim().replace(/[\r\n]/g,' ');
  if(!body||!upload.first()){status('Choose a story photo first.',true);return;}
  const fields=[...app.querySelectorAll('button,input,select,textarea')].filter(el=>!el.disabled);
  for(const el of fields)el.disabled=true;
  status('Preparing the photo…');
  try{
   const jpeg=await makeJPEG(upload.first(),upload.crop()), result=await api('upload-photo',{jpeg});
   if(!/^\/api\/bucsweb\/photo\/[a-f0-9]{32}$/.test(result.url||''))throw Error('The upload did not return a photo.');
   const cursor=body.selectionStart??body.value.length;
   const end=body.value.indexOf('\n',cursor), index=end<0?body.value.length:end;
   const insert=row.bodyFormat==='html'?'<figure><img src="'+result.url+'" alt="'+htmlText(a)+'">'+(caption?'<figcaption>'+htmlText(caption)+'</figcaption>':'')+'</figure>':'!['+a+']('+result.url+')'+(caption?' '+caption:'');
   if(!body.insertRichPhoto?.(insert)){
    const before=body.value.slice(0,index).trimEnd(),after=body.value.slice(index).trimStart();
    body.value=[before,insert,after].filter(Boolean).join('\n\n');body.dispatchEvent(new Event('input'));
   }
   setPhotoCredit(row,result.url,creditTitle.value,creditLink.value);
   upload.advance();alt.value='';cap.value='';creditTitle.value='';creditLink.value='';refreshCredits();
   closePreview();status(upload.remaining()?'Photo attached. The next selected photo is ready.':'Photo attached. Preview it, then publish when ready.');
  }catch(err){status(err.message,true)}finally{for(const el of fields)el.disabled=false;document.getElementById('publish').disabled=!dirty;if(upload.remaining())alt.focus();}
 });
 const credits=div(area,'photo-credit-list');
 function refreshCredits(){
  credits.replaceChildren();const keys=attachedCreditPhotos(row,body);if(!keys.length)return;
  add(credits,'h4','Photo Credits');
  for(const [i,url] of keys.entries()){
   const record=(row.photoCredits||[]).find(c=>creditPhotoKey(c.url)===url)||{};
   const entry=div(credits,'photo-credit-entry'),img=add(entry,'img');img.src=url;img.alt='Story photo '+(i+1);img.loading='lazy';
   const fields=div(entry,'grid'),title=field(fields,'credit-title-'+i,'Photo Credit Title (Optional)',record.title||''),link=field(fields,'credit-link-'+i,'Photo Credit Link (Optional)',record.link||'');
   title.maxLength=180;link.maxLength=1500;const sync=()=>setPhotoCredit(row,url,title.value,link.value);title.oninput=sync;link.oninput=sync;
  }
 }
 body.addEventListener('input',refreshCredits);refreshCredits();
 let frame=null;
 const closePreview=()=>{frame?.remove();frame=null;};
 button(controls,'Preview Article',()=>{
  closePreview();frame=add(area,'iframe');frame.title='Draft Article Preview';frame.className='draft-preview';
  frame.onload=()=>frame?.contentWindow?.postMessage({type:'bucsweb-article-preview',article:{...row}},location.origin);
  frame.src='/?editorArticlePreview=1';
 });
 button(controls,'Close Preview',closePreview);
}


const tagChoices=["athlete-spotlight","basketball","boys-basketball","boys-wrestling","broadcast","college-commitments","college-signing","college-signings","community","dual","football","game-preview","game-recap","gameday","girls-basketball","girls-wrestling","highlight","lineman-of-the-week","player-of-the-week","quick-6","results","school-activities","spotlight","state-championships","team-spotlight","tournament","volunteers","wrestling","year-in-review"];
const tagLabels={'quick-6':'Quick 6','college-signing':'College Signings','athlete-spotlight':'Athlete Spotlight','player-of-the-week':'Player Of The Week','lineman-of-the-week':'Lineman Of The Week'};
function tagPicker(node,row){
 const box=add(node,'fieldset');box.className='tag-picker wide';add(box,'legend','Article Tags');
 add(box,'p','Choose up to 12 sports and topics.').className='muted';
 const teams=new Map(doc.data.teams.map(t=>[t.id,t.name])), sportsTags=new Set([...teams.keys(),'basketball','wrestling','girls-wrestling','boys-wrestling','girls-basketball','boys-basketball']);
 const tags=[...new Set([...(doc.data.articleTags||tagChoices),...(row.tags||[])])];
 const label=t=>tagLabels[t]||teams.get(t)||t.split('-').map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join(' ');
 for(const [title,items] of [['Sports',tags.filter(t=>sportsTags.has(t))],['Topics',tags.filter(t=>!sportsTags.has(t))]]){
  if(!items.length)continue;add(box,'h4',title);const list=div(box,'tag-list');
  for(const t of items.sort((a,b)=>label(a).localeCompare(label(b)))){
   const l=add(list,'label'),input=add(l,'input');input.type='checkbox';input.checked=Boolean(row.tags?.includes(t));add(l,'span',label(t));
   input.onchange=()=>{const set=new Set(row.tags||[]);if(input.checked&&set.size>=12){input.checked=false;status('Choose up to 12 tags.',true);return;}if(input.checked)set.add(t);else set.delete(t);row.tags=[...set];markDirty();status();};
  }
 }
}
function articleButtons(node,row){
 const area=div(node,'article-tools');add(area,'h3','Article Buttons');
 add(area,'p','Give each button a label and a link.').className='muted';
 const list=row.buttons||(row.buttons=[]),out=div(area,'article-button-list');
 function show(){
  out.replaceChildren();
  if(row.link||row.action){
   const g=div(out,'grid article-button-row'),l=field(g,'existing-button-label','Existing Button Label',row.action||'Learn More'),u=field(g,'existing-button-link','Existing Button Link',row.link||'');
   l.oninput=()=>{row.action=l.value;markDirty();};u.oninput=()=>{row.link=u.value;markDirty();};
   button(g,'Remove Existing Button',()=>{row.link='';row.action='';markDirty();show();});
  }
  list.forEach((a,i)=>{
   const g=div(out,'grid article-button-row'),l=field(g,'button-label-'+i,'Button '+(i+1)+' Label',a.label),u=field(g,'button-link-'+i,'Button '+(i+1)+' Link',a.link);
   l.maxLength=110;u.maxLength=1500;l.oninput=()=>{a.label=l.value;markDirty();};u.oninput=()=>{a.link=u.value;markDirty();};
   button(g,'Remove Button '+(i+1),()=>{list.splice(i,1);markDirty();show();});
  });
  button(out,'Add Button',()=>{if(list.length>=8)return;list.push({label:'',link:''});markDirty();show();out.querySelector('[name="button-label-'+(list.length-1)+'"]')?.focus();}).disabled=list.length>=8;
 }
 show();
}
const sideGroups=[['Publishing',['articles','pages','media','trash']],['Scores & Schedules',['games','schoolBasketball','scores','brackets']],['Site Settings',['navigation','teams']],['Insights & Sponsorships',['analytics','sponsors']],['Sport Archives',['football','softball','boysWrestling','girlsWrestling','boysCrossCountry','girlsCrossCountry']]];
function routeEditor(){
 const query=section==='articles'&&sel>=0&&doc.data.articles[sel]?'?article='+encodeURIComponent(doc.data.articles[sel].id):'?section='+encodeURIComponent(section);
 history.replaceState(null,'','/admin'+query);
}
function goPanel(id){if(id===section&&section==='sponsors')return;if(section==='sponsors'&&sponsorDirty&&!confirm('Leave without saving sponsor changes?'))return;section=id;sel=-1;sponsorDirty=false;status();render();routeEditor();}
async function moderateArticle(action,id,title){
 if(dirty){status('Publish or discard your open edits before deleting or restoring an article.',true);return;}
 const del=action==='delete-article';
 if(!window.confirm(del?'Delete “'+title+'” from the live site? You can restore it under Recently Deleted.':'Restore “'+title+'” to the live site?'))return;
 const controls=[...app.querySelectorAll('button')].filter(b=>!b.disabled);controls.forEach(b=>b.disabled=true);
 try{doc=await api(action,{id,version:doc.version});updateLiveIds();sel=-1;render();routeEditor();status(del?'Article deleted. Restore it under Recently Deleted.':'Article restored to the live site.');}
 catch(e){status(e.message,true);controls.forEach(b=>b.disabled=false);}
}
function editorSidebar(layout){
 const details=add(layout,'details');details.className='editor-nav';details.open=window.matchMedia('(min-width:800px)').matches;
 add(details,'summary','Editor Navigation');
 const nav=add(details,'nav');nav.setAttribute('aria-label','Editor sections');
 for(const [title,ids] of sideGroups){
  add(nav,'h3',title);
  for(const id of ids){
   const label=id==='trash'?'Recently Deleted'+(doc.articleTrash?.length?' ('+doc.articleTrash.length+')':''):id==='analytics'?'Website Analytics':id==='sponsors'?'Community Sponsors':tabs[id][0];
   const b=button(nav,label,()=>goPanel(id));if(id===section)b.setAttribute('aria-current','page');
  }
 }
}
const sourceNames={direct:'Direct / unknown referral',facebook:'Facebook',instagram:'Instagram',search:'Search engines',x:'X / Twitter','other-social':'Other social',other:'Other websites',internal:'Internal navigation'};
const pageLabels={home:'Homepage',sports:'All Sports',schedule:'Schedules',scores:'Recent Scores',brackets:'Brackets',news:'News',athletes:'Athlete Spotlights',photos:'Photos & Media',community:'Community',archive:'Archives',about:'About',search:'Site Search',results:'Individual Results',dual:'Dual Results',page:'Custom Pages',privacy:'Privacy','other-pages':'Other Pages'};
function analyticsPageName(path){
 if(path.startsWith('story/'))return doc.data.articles.find(a=>a.id===path.slice(6))?.title||'Article: '+path.slice(6);
 if(path.startsWith('sport/')){const [,sport,area]=path.split('/');return (doc.data.teams.find(t=>t.id===sport)?.name||sport)+(area?' · '+area:'');}
 return pageLabels[path]||path;
}
const numberFormat=new Intl.NumberFormat('en-US');
function analyticsTable(dst,title,headers,rows){
 add(dst,'h3',title);if(!rows.length){add(dst,'p','No views recorded for this period.').className='muted';return}
 const scroll=div(dst,'insight-table-scroll'),table=add(scroll,'table');table.className='insight-table';
 const head=add(add(table,'thead'),'tr');for(const label of headers){const th=add(head,'th',label);th.scope='col';}
 const body=add(table,'tbody');for(const row of rows){const tr=add(body,'tr');for(const [i,val] of row.entries())add(tr,'td',i===row.length-1&&typeof val==='number'?numberFormat.format(val):String(val));}
}
async function analyticsScreen(shell){
 add(shell,'h2','Website Analytics');add(shell,'p','Daily page views, popular pages and broad traffic sources. These are aggregate view counts, not unique visitors. Collection starts with this update; owner sessions and privacy opt-outs are excluded.').className='muted';
 const tools=div(shell,'toolbar'),range=field(tools,'analytics-range','Date Range','30','select',[['7','Last 7 Days'],['30','Last 30 Days'],['90','Last 90 Days']]);
 const output=div(shell,'insight-content');let data=null;
 function draw(){
  if(!data||!shell.isConnected)return;
  output.replaceChildren();
  const count=Number(range.value),cut=new Date(data.asOf+'T12:00:00Z');cut.setUTCDate(cut.getUTCDate()-count+1);
  const from=cut.toISOString().slice(0,10),dayRows=(data.days||[]).filter(d=>d.day>=from&&d.day<=data.asOf);
  const pages={},sources={};let total=0;
  for(const row of dayRows){total+=row.total||0;for(const [k,n] of Object.entries(row.pages||{}))pages[k]=(pages[k]||0)+n;for(const [k,n] of Object.entries(row.sources||{}))sources[k]=(sources[k]||0)+n}
  const kpis=div(output,'insight-kpis');
  for(const [title,value] of [['Page Views',total],['Site Entry Views',total-(sources.internal||0)],['Facebook Entry Views',sources.facebook||0]]){
   const k=div(kpis,'insight-kpi');add(k,'span',title);add(k,'strong',numberFormat.format(value));
  }
  add(output,'p',from+' through '+data.asOf+' · Central time · Up to 90 days retained.').className='muted';
  if(!total){add(output,'p','No page views have been recorded in this period yet. New public views will appear here after collection.');return}
  const sorted=obj=>Object.entries(obj).sort((a,b)=>b[1]-a[1]);
  analyticsTable(output,'Most Viewed Pages',['Page','Views'],sorted(pages).slice(0,25).map(([key,n])=>[analyticsPageName(key),n]));
  analyticsTable(output,'Entry Sources',['Source','Entry Views'],sorted(sources).filter(([key])=>key!=='internal').map(([key,n])=>[sourceNames[key]||key,n]));
  add(output,'p','Internal navigation: '+numberFormat.format(sources.internal||0)+' views. Direct / unknown includes referrals browsers do not share.').className='muted';
  const byDay=new Map(dayRows.map(d=>[d.day,d.total]));const daily=[];
  for(let i=0;i<count;i++){const day=new Date(data.asOf+'T12:00:00Z');day.setUTCDate(day.getUTCDate()-i);const key=day.toISOString().slice(0,10);daily.push([key,byDay.get(key)||0])}
  analyticsTable(output,'Daily Views',['Date','Views'],daily);
  if(dayRows.some(d=>d.total>=data.viewLimit))add(output,'p','Some days reached the protective collection limit; totals on those days may be understated.').className='muted';
 }
 range.onchange=draw;
 async function refresh(){output.textContent='Loading analytics…';try{data=await api('analytics');draw()}catch(e){if(shell.isConnected)output.textContent=e.message}}
 button(tools,'Refresh',refresh);await refresh();
}
const sponsorSlotNames={home:['Homepage','Below featured stories and the scoreboard'],article:['Article Pages','Below the article content'],sport:['Sport Overviews','At the end of sport overview pages; not on dedicated scores or schedules']};
let sponsorDirty=false;
async function sponsorScreen(shell){
 add(shell,'h2','Community Sponsors');
 add(shell,'p','Direct community sponsorships for local businesses and relevant regional sports businesses. No automated ad networks. Placements stay invisible until a named sponsor is enabled and within its optional dates.').className='muted';
 const container=div(shell,'sponsor-editor');container.textContent='Loading placements…';
 let saved;
 try{saved=await api('sponsors')}catch(e){if(shell.isConnected)container.textContent=e.message;return}
 if(!shell.isConnected)return;
 container.replaceChildren();sponsorDirty=false;
 const form=add(container,'form');const values=structuredClone(saved.placements),inputs={};
 function renderState(key){
  const v=values[key],ui=inputs[key],day=localDate();
  ui.state.textContent=!v.enabled?'Hidden — disabled':!v.name.trim()?'Hidden — sponsor name required':v.start&&day<v.start?'Scheduled — hidden until '+v.start:v.end&&day>v.end?'Expired — hidden':'Enabled — public when saved';
  ui.state.className='sponsor-state'+(v.enabled&&v.name.trim()&&(!v.start||day>=v.start)&&(!v.end||day<=v.end)?' active':'');
  ui.previewName.textContent=v.name.trim()||'Sponsor name';
  ui.previewMessage.textContent=v.message.trim();
  ui.previewMessage.hidden=!v.message.trim();
  ui.previewLink.hidden=!v.url.trim();
 }
 for(const [key,[title,where]] of Object.entries(sponsorSlotNames)){
  const box=div(form,'sponsor-slot');add(box,'h3',title);add(box,'p',where).className='muted';
  const state=add(box,'strong','');
  const checkWrap=add(box,'label');checkWrap.className='sponsor-check';const enabled=add(checkWrap,'input');enabled.type='checkbox';enabled.checked=values[key].enabled;checkWrap.append(document.createTextNode(' Enable This Placement'));
  const g=div(box,'grid');
  const name=field(g,key+'-name','Sponsor / Business Name',values[key].name,'text',[],true);name.maxLength=100;
  const message=field(g,key+'-message','Short Sponsor Message (Optional)',values[key].message,'text',[],true);message.maxLength=200;
  const url=field(g,key+'-url','Sponsor Website (HTTPS, Optional)',values[key].url,'url',[],true);url.maxLength=500;
  const start=field(g,key+'-start','Start Date (Optional)',values[key].start,'date'),end=field(g,key+'-end','End Date (Optional)',values[key].end,'date');
  const preview=div(box,'sponsor-mini');add(preview,'small','Sponsored · Community Sponsor');const previewName=add(preview,'strong'),previewMessage=add(preview,'p'),previewLink=add(preview,'span','Visit Sponsor ›');previewLink.className='sponsor-preview-link';
  inputs[key]={state,enabled,name,message,url,start,end,previewName,previewMessage,previewLink};
  for(const [prop,el] of Object.entries({enabled,name,message,url,start,end}))el.addEventListener('input',()=>{values[key][prop]=prop==='enabled'?el.checked:el.value;sponsorDirty=true;renderState(key);});
  renderState(key);
 }
 const actions=div(form,'toolbar'),save=add(actions,'button','Save Sponsor Placements');save.type='submit';
 button(actions,'Reload / Discard Changes',()=>{if(sponsorDirty&&!confirm('Discard unsaved sponsor changes?'))return;sponsorDirty=false;render()});
 form.onsubmit=async e=>{
  e.preventDefault();status('');save.disabled=true;
  try{
   const current=await api('sponsors',{version:saved.version,placements:values});
   saved=current;sponsorDirty=false;
   if(shell.isConnected){status('Sponsor placements saved. Only enabled, named and currently scheduled sponsors are public.');render()}
  }catch(err){status(err.message,true)}finally{save.disabled=false}
 };
}
function trashScreen(shell){
 add(shell,'h2','Recently Deleted');
 const list=Array.isArray(doc.articleTrash)?doc.articleTrash:[];
 if(!list.length){add(shell,'p','No deleted articles.');return;}
 for(const a of list){const item=div(shell,'trash-entry');add(item,'strong',a.title);button(item,'Restore',()=>moderateArticle('restore-article',a.id,a.title));}
}

function render(){
 app.replaceChildren();const top=div(app,'toolbar');button(top,'Publish Changes',publish,'').id='publish';document.getElementById('publish').disabled=!dirty;
 button(top,'Export Content Backup',backup);
 button(top,'Account Settings',account);
 button(top,'Sign Out',async()=>{if((dirty||sponsorDirty)&&!confirm('Unsaved changes will be lost. Sign out?'))return;try{await api('logout',{});doc=null;owner=null;dirty=false;sponsorDirty=false;sel=-1;init();status('Signed out.')}catch(e){status(e.message,true)}});
 const tip=add(app,'p',dirty?'Unsaved changes. Future articles will appear at their scheduled Central time.':'Only published changes appear on the live website.');tip.className='muted';tip.id='editing-tip';
 const layout=div(app,'editor-layout');editorSidebar(layout);
 const shell=div(layout,'panel editor-main');if(section==='trash'){trashScreen(shell);return;}if(section==='analytics'){analyticsScreen(shell);return;}if(section==='sponsors'){sponsorScreen(shell);return;}
 add(shell,'h2',tabs[section][0]);
 if(section==='articles'){
  const manager=add(shell,'details');add(manager,'summary','Manage approved tags');
  add(manager,'p','One tag per line. Removing a tag keeps it on existing articles. Choose Publish Changes to update the reporter list.');
  const names=add(manager,'textarea');names.rows=8;names.setAttribute('aria-label','Approved article tags');
  names.value=(doc.data.articleTags||tagChoices).join('\n');
  button(manager,'Apply tag list',()=>{
   const tags=[...new Set(names.value.split(/[\n,]+/).map(s=>s.trim().toLowerCase().replace(/\s+/g,'-')).filter(Boolean))].sort();
   if(!tags.length||tags.length>250||tags.some(t=>!/^[a-z0-9][a-z0-9-]{0,79}$/.test(t)||['constructor','prototype'].includes(t)))return status('Choose 1–250 tags using letters, numbers and hyphens.',true);
   doc.data.articleTags=tags;dirty=true;render();status('Tag list updated. Publish Changes to make it available.');
  });
 }
 const rows=doc.data[section],tools=div(shell,'toolbar');
 button(tools,section==='articles'?'Add Article':'Add New',()=>{rows.push(newRow());sel=rows.length-1;dirty=true;render();routeEditor();app.querySelector('[name="title"]')?.focus();});
 if(rows.length){
  if(sel<0||sel>=rows.length)sel=0;
  const rowSelect=field(shell,'row','Choose An Entry',String(sel),'select',rows.map((r,i)=>[String(i),display(r)]));rowSelect.onchange=()=>{sel=Number(rowSelect.value);render();routeEditor();};
  if(section==='articles'){
   const search=field(shell,'article-search','Find An Article','','search');rowSelect.closest('label').before(search.closest('label'));
   search.oninput=()=>{const q=search.value.trim().toLowerCase();for(const opt of rowSelect.options)opt.hidden=q&&!opt.textContent.toLowerCase().includes(q);};
  }
  const row=rows[sel],g=div(shell,'grid');
  if(section.endsWith('Wrestling'))add(shell,'p','Choose Both levels for a shared event with separate scorecards. Add separate entries for different dates, start times or opponents.').className='muted';
  if(section==='games'||section==='boysWrestling'||section==='girlsWrestling')add(shell,'p','To count a final toward the team record, edit the schedule entry and enter a result such as Final · W 60–52 or Final · L 39–51, with Tonkawa’s score first. A Scoreboard entry by itself does not change the schedule record.').className='muted';
  if(section==='articles')add(shell,'p','Choose an article to edit, or select Add Article.').className='muted';
  if(section==='articles'||section==='pages')add(shell,'p','Use a blank line between paragraphs and ## at the start of a section heading.').className='muted';
  if(section==='pages')add(shell,'p','To place this page in a menu, add a destination such as #page/'+row.id+' under Menus.').className='muted';
  if(section==='navigation')add(shell,'p','Use Main for the top bar, or enter a group name such as Features. Sports are managed under Sports & Coaches.').className='muted';
  for(const [key,label,kind='text'] of tabs[section][1]){
   if(section==='articles'&&['tags','link','action'].includes(key))continue;
   const opts=kind==='grades'?[['','Choose grades'],['68','6th & 8th'],['78','7th & 8th'],['678','6th through 8th'],['6','6th'],['7','7th'],['8','8th'],['JV','Junior varsity']]:kind==='school'?[['','High School (default)'],['hs','High School'],['mh','Mid High'],['both','Both levels']]:kind==='category'||kind==='sport'?[
    ...(kind==='category'?[['community','Community'],['basketball','Basketball (Both Teams)']]:[]),
    ...doc.data.teams.map(t=>[t.id,t.name]),
   ]:[];
   if(opts.length&&row[key]&&!opts.some(([v])=>v===row[key]))opts.push([row[key],row[key]]);
   const element=field(g,key,label,key==='tags'?(row.tags??[]).map(t=>t.split('-').map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join(' ')).join(', '):kind==='school'&&!row[key]&&/\bJH\b/i.test(row[2])&&/\bHS\b/i.test(row[2])?'both':row[key],opts.length?'select':kind,opts,kind==='textarea');
   if(section==='articles'&&['date','publishedTime'].includes(key))element.required=true;
   if(section==='articles'&&key==='id')element.readOnly=true;
   if(kind==='number'){element.min='0';element.max='999';element.step='1';}
   element.oninput=()=>{row[key]=key==='tags'?[...new Set(element.value.split(',').map(v=>v.trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')).filter(Boolean))]:kind==='number'?(element.value===''?null:Number(element.value)):element.value;
    if(section==='games'&&key==='date'){row.label='';row.ts=row.date;}
    markDirty();document.getElementById('editing-tip').textContent='Unsaved changes. Future articles will appear at their scheduled Central time.';rowSelect.options[sel].textContent=display(row);};
  }
  if(section==='articles'){const body=g.querySelector('[name="body"]');htmlControls(g,row,body);tagPicker(g,row);socialEditor(shell,row);coverTools(shell,row);articleTools(shell,row,body);articleButtons(shell,row);}
  const controls=div(shell,'toolbar');
  button(controls,'Move Up',()=>{if(sel>0){[rows[sel-1],rows[sel]]=[rows[sel],rows[sel-1]];sel--;dirty=true;render()}}).disabled=sel===0;
  button(controls,'Move Down',()=>{if(sel+1<rows.length){[rows[sel],rows[sel+1]]=[rows[sel+1],rows[sel]];sel++;dirty=true;render()}}).disabled=sel+1===rows.length;
  if(section==='articles'&&liveIds.has(row.id))button(controls,'Delete Article',()=>moderateArticle('delete-article',row.id,row.title),'danger');
  else button(controls,section==='articles'?'Discard New Article':'Remove Entry',()=>{if(confirm('Remove “'+display(row)+'”? It will stay on the public site until you publish.')){rows.splice(sel,1);sel=Math.min(sel,rows.length-1);dirty=true;render();}},'danger');
 }else add(shell,'p','No entries here yet. Choose Add New to start.').className='empty';
 refreshPublicationIssues();
}
window.addEventListener('beforeunload',e=>{if(dirty||sponsorDirty){e.preventDefault();e.returnValue='';}});
init();
