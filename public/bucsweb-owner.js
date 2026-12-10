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
 try{const b=document.getElementById('publish');b.disabled=true;const next=await api('save',doc);doc=next;dirty=false;render();status('Saved to the site preview. The public homepage is unchanged.');}catch(e){status(e.message,true);const b=document.getElementById('publish');if(b)b.disabled=false}
}
function render(){
 app.replaceChildren();const top=div(app,'toolbar');button(top,'Save To Site Preview',publish,'').id='publish';document.getElementById('publish').disabled=!dirty;
 button(top,'Export Content Backup',backup);
 button(top,'Account Settings',account);
 button(top,'Sign Out',async()=>{if(dirty&&!confirm('Unsaved changes will be lost. Sign out?'))return;try{await api('logout',{});doc=null;owner=null;dirty=false;sel=-1;init();status('Signed out.')}catch(e){status(e.message,true)}});
 const tip=add(app,'p',dirty?'Unsaved changes. Use Save To Site Preview when ready.':'Changes go to the test site only. The public homepage stays as it is.');tip.className='muted';tip.id='editing-tip';
 const shell=div(app,'panel');const tabsList=div(shell,'compact');const chooser=field(tabsList,'section','What Do You Want To Edit?',section,'select',Object.entries(tabs).map(([k,v])=>[k,v[0]]));
 chooser.onchange=()=>{section=chooser.value;sel=-1;status();render()};
 const rows=doc.data[section],tools=div(shell,'toolbar');
 button(tools,'Add New',()=>{rows.push(newRow());sel=rows.length-1;dirty=true;render();});
 if(rows.length){
  if(sel<0||sel>=rows.length)sel=0;
  const rowSelect=field(shell,'row','Choose An Entry',String(sel),'select',rows.map((r,i)=>[String(i),display(r)]));rowSelect.onchange=()=>{sel=Number(rowSelect.value);render()};
  const row=rows[sel],g=div(shell,'grid');
  if(section==='games'||section==='boysWrestling'||section==='girlsWrestling')add(shell,'p','To count a final toward the team record, edit the schedule entry and enter a result such as Final · W 60–52 or Final · L 39–51, with Tonkawa’s score first. A Scoreboard entry by itself does not change the schedule record.').className='muted';
  if(section==='articles')add(shell,'p','Tags control where articles appear. Examples: Football, Basketball, Highlight, Spotlight. Use commas between tags.').className='muted';
  if(section==='articles'||section==='pages')add(shell,'p','Use blank lines for paragraphs and ## for headings. To place an image, add a line like ![Description](https://example.com/photo.jpg).').className='muted';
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
    dirty=true;document.getElementById('publish').disabled=false;document.getElementById('editing-tip').textContent='Unsaved changes. Use Save To Site Preview when ready.';rowSelect.options[sel].textContent=display(row);};
  }
  const controls=div(shell,'toolbar');
  button(controls,'Move Up',()=>{if(sel>0){[rows[sel-1],rows[sel]]=[rows[sel],rows[sel-1]];sel--;dirty=true;render()}}).disabled=sel===0;
  button(controls,'Move Down',()=>{if(sel+1<rows.length){[rows[sel],rows[sel+1]]=[rows[sel+1],rows[sel]];sel++;dirty=true;render()}}).disabled=sel+1===rows.length;
  button(controls,'Remove Entry',()=>{if(confirm('Remove “'+display(row)+'”? It will stay on the preview until you save.')){rows.splice(sel,1);sel=Math.min(sel,rows.length-1);dirty=true;render();}},'danger');
 }else add(shell,'p','No entries here yet. Choose Add New to start.').className='empty';
}
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
init();
