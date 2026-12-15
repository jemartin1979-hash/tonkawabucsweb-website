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
let doc=null,owner=null,section='articles',sel=-1,dirty=false;
const cleanToken=location.hash.slice(1);if(cleanToken)history.replaceState(null,'',location.pathname);
const tabs={
 articles:['Articles',[['title','Headline'],['date','Article Date','date'],['publishedTime','Publication Time (Central, Optional)','time'],['sport','Sport Or Category','category'],['tag','Display Category'],['tags','Tags (Comma-Separated)'],['deck','Short Summary','textarea'],['headline','Optional Inside Headline'],['body','Article Body','textarea'],['link','Optional Button Link'],['action','Button Label'],['id','Article Link ID']]],
 games:['Game Schedules',[['title','Matchup Or Event'],['date','Date','date'],['sport','Sport','sport'],['time','Time, Status, Or Final Score'],['place','Venue Or Home / Away'],['label','Optional Display Date'],['url','Optional Event Link'],['sourceLabel','Event Link Label'],['id','Event ID']]],
 media:['Photos & Media',[['title','Title'],['sport','Sport Or Category','category'],['caption','Caption'],['image','Image URL'],['alt','Image Description For Screen Readers'],['link','Optional Gallery, Video, Or Article Link'],['id','Media ID']]],
 brackets:['Brackets',[['title','Bracket Title'],['category','Sport Or Category'],['intro','Short Description'],['image','Bracket Image URL'],['alt','Image Description For Screen Readers'],['host','Host Link (If No BucsWeb Bracket)'],['id','Bracket ID']]],
 navigation:['Menus',[['label','Menu Label'],['link','Destination Link'],['group','Menu Group']]],
 teams:['Sports & Coaches',[['name','Sport Name'],['group','Season Or Menu Group'],['coach','Head Coach'],['id','Sport Link ID']]],
 pages:['Custom Pages',[['title','Page Title'],['intro','Short Introduction'],['body','Page Body','textarea'],['link','Optional Button Link'],['action','Button Label'],['id','Page Link ID']]],
 football:['Football Archive',[['0','Date','date'],['1','Display Date'],['2','Opponent'],['3','Game Type / Venue'],['4','Tonkawa Score','number'],['5','Opponent Score','number'],['6','Time']]],
 softball:['Fastpitch Archive',[['0','Date','date'],['1','Opponent'],['2','Venue'],['3','Tonkawa Score','number'],['4','Opponent Score','number']]],
 boysCrossCountry:['Boys Cross Country',[['0','Date','date'],['1','Display Date'],['2','Meet'],['3','Time']]],
 girlsCrossCountry:['Girls Cross Country',[['0','Date','date'],['1','Display Date'],['2','Meet'],['3','Time']]],
 boysWrestling:['Boys Wrestling',[['0','Date','date'],['1','Opponent'],['2','Time'],['3','Venue']]],
 girlsWrestling:['Girls Wrestling',[['0','Date','date'],['1','Opponent'],['2','Time'],['3','Venue']]],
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
async function enter(result){owner=result;doc=await api('site');render();}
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
 makeForm('Account Settings',[
  ['email','Account Email','email',owner.email,'email'],
  ['current','Current Password','password','','current-password'],
  ['newPassword','New Password (Optional)','password','','new-password',false],
  ['again','Confirm New Password','password','','new-password',false]
 ],v=>{if(v.newPassword!==v.again)throw Error('New passwords do not match.')},async v=>{owner=await api('account',v);render();status('Account settings saved. Other sessions were signed out.');},'Save Account Settings','Use your current password to change your email or password. Your username stays bucsweb.');
 button(app,'Back To Editor',render);
}
function display(row){
 const key=section==='articles'?'title':section==='games'?'title':(section==='pages'||section==='brackets'||section==='media')?'title':section==='teams'?'name':section==='navigation'?'label':section==='scores'?'2':section==='softball'?'1':'2';
 return [row[key]||'Untitled',row.date??(Array.isArray(row)?row[0]:'')].filter(Boolean).join(' · ');
}
function newRow(){
 if(section==='articles')return {id:'article-'+slug(),title:'',date:localDate(),tag:'News',sport:'community',body:''};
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
async function publish(){
 const article=section==='articles'?doc.data.articles[sel]:null;
 let disabled=[];
 try{const b=document.getElementById('publish');disabled=[...app.querySelectorAll('button,input,select,textarea')].filter(el=>!el.disabled);for(const el of disabled)el.disabled=true;b.disabled=true;const next=await api('save',doc);doc=next;dirty=false;render();status('Published to the live website.');if(article){msg.append(nl());const a=add(msg,'a','View Published Article');a.href='/#story/'+encodeURIComponent(article.id);a.target='_blank';a.rel='noopener';}}catch(e){status(e.message,true);for(const el of disabled)el.disabled=false;const b=document.getElementById('publish');if(b)b.disabled=!dirty}
}

function markDirty(){dirty=true;document.getElementById('publish').disabled=false;document.getElementById('editing-tip').textContent='Unsaved changes. Publish Changes makes them live.';}
async function makeJPEG(file){
 if(!file||!/^image\/(jpeg|png|webp)$/i.test(file.type)||file.size>15*1024*1024)throw Error('Choose a JPG, PNG, or WebP photo under 15 MB.');
 const url=URL.createObjectURL(file);
 try{
  const im=new Image();im.src=url;await im.decode();
  if(!im.naturalWidth||!im.naturalHeight||im.naturalWidth*im.naturalHeight>48000000)throw Error('The photo is too large. Choose a smaller copy.');
  const canvas=document.createElement('canvas');const ctx=canvas.getContext('2d');
  for(const max of [1600,1240,900]){
   const ratio=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight));
   canvas.width=Math.max(1,Math.round(im.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(im.naturalHeight*ratio));
   ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(im,0,0,canvas.width,canvas.height);
   for(const quality of [.84,.71,.56]){
    const data=canvas.toDataURL('image/jpeg',quality).split(',')[1];
    if(data&&data.length<=600000)return data;
   }
  }
  throw Error('Could not resize that photo. Try a smaller copy.');
 }finally{URL.revokeObjectURL(url)}
}
const htmlText=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function htmlControls(node,row,body){
 const opts=[['text','Article Text'],['html','HTML Source']];
 const switcher=field(node,'bodyFormat','Article Body Format',row.bodyFormat||'text','select',opts,true);
 const helpers=div(node,'toolbar wide');
 const insert=snippet=>{if(!body)return;body.setRangeText(snippet,body.selectionStart,body.selectionEnd,'end');body.dispatchEvent(new Event('input'));body.focus();};
 button(helpers,'Insert Link',()=>insert('<a href="https://example.com/">Link text</a>'));
 button(helpers,'Insert Image URL',()=>insert('<figure><img src="https://example.com/photo.jpg" alt="Describe the photo"><figcaption>Photo caption</figcaption></figure>'));
 button(helpers,'Insert Heading',()=>insert('<h2>Section Heading</h2>'));
 button(helpers,'Insert Paragraph',()=>insert('<p>Paragraph text</p>'));
 const explain=add(node,'p','Use headings, paragraphs, lists, tables, links and images. Scripts, embeds, styles and unsafe URLs aren’t published.');explain.className='muted wide';
 const refresh=()=>{const active=switcher.value==='html';helpers.hidden=explain.hidden=!active;body.classList.toggle('html-source',active);body.spellcheck=!active;};
 switcher.onchange=()=>{row.bodyFormat=switcher.value;markDirty();refresh();};refresh();
}
function coverTools(shell,row){
 const area=div(shell,'article-tools');
 add(area,'h3','Cover Photo');
 add(area,'p','This picture replaces the generic image on the homepage story slider and story card. It does not change the photos in the article.').className='muted';
 const holder=div(area,'cover-preview'),g=div(area,'grid'),file=field(g,'cover-file','Choose A Cover Photo','','file');
 file.accept='image/jpeg,image/png,image/webp';
 const alt=field(g,'cover-description','Image Description',row.coverAlt||'');alt.maxLength=180;
 const controls=div(area,'toolbar');
 const update=()=>{
  holder.replaceChildren();
  if(/^\/api\/bucsweb\/photo\/[a-f0-9]{32}$/.test(row.coverPhoto||'')){const im=add(holder,'img');im.src=row.coverPhoto;im.alt=row.coverAlt||'Article cover';}
  else add(holder,'p','No custom cover selected.').className='muted';
  remove.disabled=!row.coverPhoto;
 };
 const apply=button(controls,'Set Cover Photo',async()=>{
  const a=alt.value.trim();if(!file.files?.[0]||!a){status('Choose a cover photo and enter an image description.',true);return;}
  const fields=[...app.querySelectorAll('button,input,select,textarea')].filter(el=>!el.disabled);
  for(const el of fields)el.disabled=true;
  status('Preparing the cover photo…');
  try{
   const jpeg=await makeJPEG(file.files[0]), result=await api('upload-photo',{jpeg});
   if(!/^\/api\/bucsweb\/photo\/[a-f0-9]{32}$/.test(result.url||''))throw Error('The upload did not return a cover photo.');
   row.coverPhoto=result.url;row.coverAlt=a;file.value='';markDirty();status('Cover photo set. Publish Changes makes it live.');
  }catch(err){status(err.message,true)}finally{for(const el of fields)el.disabled=false;document.getElementById('publish').disabled=!dirty;update();}
 });
 const remove=button(controls,'Remove Cover Photo',()=>{delete row.coverPhoto;delete row.coverAlt;alt.value='';markDirty();update();status('Cover photo removed from this edit. Publish Changes to go live.');});
 alt.oninput=()=>{if(row.coverPhoto){row.coverAlt=alt.value.trim();markDirty();}};
 update();
}
function articleTools(shell,row,body){
 const area=div(shell,'article-tools');add(area,'h3','Story Photos And Preview');
 add(area,'p','Place the cursor where the photo should go. Add a short image description and an optional caption. Photos stay private until you publish the article.').className='muted';
 const g=div(area,'grid'),upload=field(g,'story-photo','Choose A Photo','','file'),alt=field(g,'photo-alt','Image Description'),cap=field(g,'photo-caption','Caption (Optional)');
 upload.accept='image/jpeg,image/png,image/webp';alt.maxLength=180;cap.maxLength=220;
 const controls=div(area,'toolbar');
 const attach=button(controls,'Attach Photo',async()=>{
  const a=alt.value.trim().replace(/[\[\]\r\n]/g,' '), caption=cap.value.trim().replace(/[\r\n]/g,' ');
  if(!body||!upload.files?.[0]||!a){status('Choose a photo and enter an image description.',true);return}
  const fields=[...app.querySelectorAll('button,input,select,textarea')].filter(el=>!el.disabled);
  for(const el of fields)el.disabled=true;
  status('Preparing the photo…');
  try{
   const jpeg=await makeJPEG(upload.files[0]), result=await api('upload-photo',{jpeg});
   if(!/^\/api\/bucsweb\/photo\/[a-f0-9]{32}$/.test(result.url||''))throw Error('The upload did not return a photo.');
   const cursor=body.selectionStart??body.value.length;
   const end=body.value.indexOf('\n',cursor), index=end<0?body.value.length:end;
   const insert=row.bodyFormat==='html'?'<figure><img src="'+result.url+'" alt="'+htmlText(a)+'">'+(caption?'<figcaption>'+htmlText(caption)+'</figcaption>':'')+'</figure>':'!['+a+']('+result.url+')'+(caption?' '+caption:'');
   const before=body.value.slice(0,index).trimEnd(),after=body.value.slice(index).trimStart();
   body.value=[before,insert,after].filter(Boolean).join('\n\n');
   body.dispatchEvent(new Event('input'));upload.value='';alt.value='';cap.value='';
   closePreview();status('Photo attached. Preview it, then publish when ready.');
   body.focus();
  }catch(err){status(err.message,true)}finally{for(const el of fields)el.disabled=false;document.getElementById('publish').disabled=!dirty;}
 });
 let frame=null;
 const closePreview=()=>{frame?.remove();frame=null;};
 button(controls,'Preview Article',()=>{
  closePreview();frame=add(area,'iframe');frame.title='Draft Article Preview';frame.className='draft-preview';
  frame.onload=()=>frame?.contentWindow?.postMessage({type:'bucsweb-article-preview',article:{...row}},location.origin);
  frame.src='/?editorArticlePreview=1';
 });
 button(controls,'Close Preview',closePreview);
}

function render(){
 app.replaceChildren();const top=div(app,'toolbar');button(top,'Publish Changes',publish,'').id='publish';document.getElementById('publish').disabled=!dirty;
 button(top,'Export Content Backup',backup);
 button(top,'Account Settings',account);
 button(top,'Sign Out',async()=>{if(dirty&&!confirm('Unsaved changes will be lost. Sign out?'))return;try{await api('logout',{});doc=null;owner=null;dirty=false;sel=-1;init();status('Signed out.')}catch(e){status(e.message,true)}});
 const tip=add(app,'p',dirty?'Unsaved changes. Publish Changes makes them live.':'Only published changes appear on the live website.');tip.className='muted';tip.id='editing-tip';
 const shell=div(app,'panel');const tabsList=div(shell,'compact');const chooser=field(tabsList,'section','What Do You Want To Edit?',section,'select',Object.entries(tabs).map(([k,v])=>[k,v[0]]));
 chooser.onchange=()=>{section=chooser.value;sel=-1;status();render()};
 const rows=doc.data[section],tools=div(shell,'toolbar');
 button(tools,section==='articles'?'Add Article':'Add New',()=>{rows.push(newRow());sel=rows.length-1;dirty=true;render();app.querySelector('[name="title"]')?.focus();});
 if(rows.length){
  if(sel<0||sel>=rows.length)sel=0;
  const rowSelect=field(shell,'row','Choose An Entry',String(sel),'select',rows.map((r,i)=>[String(i),display(r)]));rowSelect.onchange=()=>{sel=Number(rowSelect.value);render()};
  const row=rows[sel],g=div(shell,'grid');
  if(section==='games'||section==='boysWrestling'||section==='girlsWrestling')add(shell,'p','To count a final toward the team record, edit the schedule entry and enter a result such as Final · W 60–52 or Final · L 39–51, with Tonkawa’s score first. A Scoreboard entry by itself does not change the schedule record.').className='muted';
  if(section==='articles')add(shell,'p','Tags control where articles appear. Examples: Football, Basketball, Highlight, Spotlight. Use commas between tags.').className='muted';
  if(section==='articles'||section==='pages')add(shell,'p','Use a blank line between paragraphs and ## at the start of a section heading.').className='muted';
  if(section==='pages')add(shell,'p','To place this page in a menu, add a destination such as #page/'+row.id+' under Menus.').className='muted';
  if(section==='navigation')add(shell,'p','Use Main for the top bar, or enter a group name such as Features. Sports are managed under Sports & Coaches.').className='muted';
  for(const [key,label,kind='text'] of tabs[section][1]){
   const opts=kind==='category'||kind==='sport'?[
    ...(kind==='category'?[['community','Community'],['basketball','Basketball (Both Teams)']]:[]),
    ...doc.data.teams.map(t=>[t.id,t.name]),
   ]:[];
   if(opts.length&&row[key]&&!opts.some(([v])=>v===row[key]))opts.push([row[key],row[key]]);
   const element=field(g,key,label,key==='tags'?(row.tags??[]).map(t=>t.split('-').map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join(' ')).join(', '):row[key],opts.length?'select':kind,opts,kind==='textarea');
   if(kind==='number'){element.min='0';element.max='999';element.step='1';}
   element.oninput=()=>{row[key]=key==='tags'?[...new Set(element.value.split(',').map(v=>v.trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')).filter(Boolean))]:kind==='number'?(element.value===''?null:Number(element.value)):element.value;
    if(section==='games'&&key==='date'){row.label='';row.ts=row.date;}
    dirty=true;document.getElementById('publish').disabled=false;document.getElementById('editing-tip').textContent='Unsaved changes. Publish Changes makes them live.';rowSelect.options[sel].textContent=display(row);};
  }
  if(section==='articles'){const body=g.querySelector('[name="body"]');htmlControls(g,row,body);coverTools(shell,row);articleTools(shell,row,body);}
  const controls=div(shell,'toolbar');
  button(controls,'Move Up',()=>{if(sel>0){[rows[sel-1],rows[sel]]=[rows[sel],rows[sel-1]];sel--;dirty=true;render()}}).disabled=sel===0;
  button(controls,'Move Down',()=>{if(sel+1<rows.length){[rows[sel],rows[sel+1]]=[rows[sel+1],rows[sel]];sel++;dirty=true;render()}}).disabled=sel+1===rows.length;
  button(controls,'Remove Entry',()=>{if(confirm('Remove “'+display(row)+'”? It will stay on the public site until you publish.')){rows.splice(sel,1);sel=Math.min(sel,rows.length-1);dirty=true;render();}},'danger');
 }else add(shell,'p','No entries here yet. Choose Add New to start.').className='empty';
}
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
init();
