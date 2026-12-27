import {WorkerEntrypoint} from 'cloudflare:workers';
import seed from './bucsweb-content.json';
import {normalizeSponsorPlacements,sponsorSettings,publicSponsors,smallEvent,recordView,analyticsSummary,sweepAnalytics} from './bucsweb-insights.mjs';
const ACTIVATION={"proof":"b8020d0c70b2272617b7fd7b684af70ff3183eb821cb5c4fbac06c06c417e29e","tokenHash":"eae5578480158e455b9f2780cfcb3447877ba58b498e3630d6f7887e2ce456ff"};
const OWNER='bucsweb', EMAIL='tonkawabucsweb@gmail.com';
const ROUTES='/api/bucsweb/';
const CRESCENT_PHOTO_ID='b0fb234a143ab252964f52a59de5235e',CRESCENT_PHOTO_ASSET='/media/crescent-basketball-cover-2026.jpg';
const encoder=new TextEncoder(), maxSize=700000, maxPhoto=450000;
const photoId=/^[a-f0-9]{32}$/;
const photoLinks=text=>[...String(text??'').matchAll(/!\[[^\]\n]*\]\(\/api\/bucsweb\/photo\/([a-f0-9]{32})\)/g)].map(m=>m[1]);
const coverId=v=>typeof v==='string'?v.match(/^\/api\/bucsweb\/photo\/([a-f0-9]{32})$/)?.[1]:null;
const htmlPhotoLinks=body=>[...String(body??'').matchAll(/<img\b[^>]*?\s+src\s*=\s*(["'])\/api\/bucsweb\/photo\/([a-f0-9]{32})\1/gi)].map(m=>m[2]);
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
const attachedPhotos=data=>new Set((data?.articles||[]).flatMap(a=>[...(a.bodyFormat==='html'?htmlPhotoLinks(a.body):photoLinks(a.body)),coverId(a.coverSource),coverId(a.coverPhoto),coverId(a.coverPortrait),coverId(a.coverPortraitSource)].filter(Boolean)));
const asHex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('');
const random=(len=32)=>asHex(crypto.getRandomValues(new Uint8Array(len)));
const digest=async s=>asHex(await crypto.subtle.digest('SHA-256',encoder.encode(s)));
const same=(a,b)=>{if(typeof a!=='string'||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0};
async function password(p,salt){
 let material=encoder.encode(p);
 for(let i=0;i<6;i++){
  const key=await crypto.subtle.importKey('raw',material,'PBKDF2',false,['deriveBits']);
  material=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:encoder.encode(salt+':bucsweb-1:'+i),iterations:100000},key,256);
 }
 return asHex(material);
}
const security={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'};
const json=(body,status=200,headers={})=>Response.json(body,{status,headers:{...security,...headers}});
const fail=(message,status=400)=>json({error:message},status);
const cookie=(token,seconds=28800)=>'__Host-bucsweb='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+seconds;
const validPassword=p=>typeof p==='string'&&p.length>=16&&p.length<=128;
const validEmail=v=>typeof v==='string'&&v.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const noWrite=['GET','HEAD'];
let fallback={};
// Joe Cole / Cleveland Classic, FloWrestling event 16553611 (Dec. 19 finals).
function withClevelandBoysFinal(data){
 const result='HS 9th (60 pts) · JH 4th (164.5 pts) · Combined 6th (224.5 pts)';
 const event=/joe cole|cleveland/i;
 const out={...data};
 if(Array.isArray(data.boysWrestling))out.boysWrestling=data.boysWrestling.map(r=>
  r?.[0]==='2026-12-18'&&event.test(r[1])&&['10:00 a.m. CT','10:00 a.m.','Friday Results Posted · Continues Saturday'].includes(r[2])
   ?[r[0],r[1],'Final · '+result,...r.slice(3)]:r);
 if(Array.isArray(data.scores)&&!data.scores.some(r=>/^Dec\.? 1[89], 2026$/.test(r?.[0])&&/boys wrestling/i.test(r[1])&&event.test(r[1]+' '+r[2])))
  out.scores=[['Dec. 19, 2026','Boys Wrestling · Joe Cole / Cleveland Classic',result],...data.scores];
 // FloWrestling 16554232 (girls, Dec 17) and 16553611 (boys, Dec 19).
 // Preserve later edited results, and keep one scoreboard entry per event.
 const girls='Mid High 6th (61.5 pts) · High School 8th (41 pts) · Combined 7th (102.5 pts)';
 const boys='Mid High 4th (164.5 pts) · High School 9th (60 pts) · Combined 6th (224.5 pts)';
 if(out.scores)out.scores=out.scores.map(r=>{
  if(r[0]==='Dec. 17, 2026'&&r[1]==='Girls Wrestling · Cleveland Classic'&&r[2]==='High School: 8th (41 pts); Junior High: 6th (61.5 pts)')return [r[0],r[1],girls];
  if(r[0]==='Dec. 19, 2026'&&r[1]==='Boys Wrestling · Joe Cole / Cleveland Classic'&&r[2]===result)return [r[0],r[1],boys];
  return r;
 });
 if(out.girlsWrestling)out.girlsWrestling=out.girlsWrestling.map(r=>r[0]==='2026-12-17'&&event.test(r[1])&&r[2]==='Final · HS 8th (41 pts); JH 6th (61.5 pts)'?
  [r[0],r[1],'Final · HS 8th (41 pts) · JH 6th (61.5 pts) · Combined 7th (102.5 pts)',r[3],r[4]||'both']:r);
 return out;
}
try { fallback=withClevelandBoysFinal(seed); } catch {}
// Reconcile verified fixtures on older owner snapshots without replacing unrelated edits.
function withScheduleCorrections(data){
 if(!Array.isArray(data.games))return data;
 const crescent=new Map([
  ['girls-basketball-2026-12-14-10',{sport:'girls-basketball',tip:'6:00 p.m. CT',final:'Final · W 47–35',group:'Girls Basketball',score:'Tonkawa 47, Crescent 35'}],
  ['boys-basketball-2026-12-14-11',{sport:'boys-basketball',tip:'7:30 p.m. CT',final:'Final · W 51–48',group:'Boys Basketball',score:'Tonkawa 51, Crescent 48'}]
 ]);
 const verified=new Set();
 const games=data.games.map(g=>{
  if(g?.id==='girls-basketball-2026-12-15-12'&&g.sport==='girls-basketball'&&g.date==='2026-12-15'&&g.title==='Chisholm'&&g.place==='Home')return {...g,title:'Tonkawa At Chisholm',place:'Away'};
  const entry=crescent.get(g?.id);
  if(!entry||g.sport!==entry.sport||g.date!=='2026-12-14'||g.title!=='Crescent'||g.place!=='Home'||(g.time!==entry.tip&&g.time!==entry.final))return g;
  verified.add(entry);
  return g.time===entry.final?g:{...g,time:entry.final};
 });
 const out={...data,games};
 if(Array.isArray(data.scores)){
  const missing=[...verified].reverse().filter(e=>!data.scores.some(r=>r?.[0]==='Dec. 14, 2026'&&String(r[1]).toLowerCase().includes(e.group.toLowerCase())&&/crescent/i.test(r[2]||'')));
  if(missing.length)out.scores=[...missing.map(e=>['Dec. 14, 2026',e.group+' · Home',e.score]),...data.scores];
 }
 const recap=fallback.articles?.find(a=>a.id==='crescent-basketball-sweep-2026');
 if(verified.size===2&&recap&&Array.isArray(data.articles)){
  const has=data.articles.some(a=>a?.id===recap.id);
  out.articles=has?data.articles.map(a=>a?.id===recap.id&&(a.body==="Tonkawa won both varsity basketball games against Crescent on Monday, Dec. 14, at home. The Lady Bucs took the opener 47–35, and the Buccaneers completed the sweep with a 51–48 win.\n\nThe results move the Lady Bucs to 3–1 and the Buccaneers to 2–2 on the season.\n\n## Up Next\nBoth teams travel to Chisholm on Tuesday, Dec. 15. The Lady Bucs tip off at 6 p.m., followed by the Buccaneers at 7:30 p.m."||a.body==="Tonkawa won both varsity basketball games against Crescent on Monday, Dec. 14, at home. The Lady Bucs took the opener 47–35, and the Buccaneers completed the sweep with a 51–48 win.\n\nThe results move the Lady Bucs to 3–1 and the Buccaneers to 2–2 on the season.\n\n## How The Lady Bucs Pulled Away\nCrescent led 10–6 after the first quarter, but Tonkawa held the Lady Tigers to four points in the second and took a 19–14 lead into halftime. The Lady Bucs scored 21 in the third to stretch the lead to 40–28.\n\nCrescent cut the deficit to 40–35 in the fourth. Tonkawa scored the final seven points to close out the win.\n\n| Team | 1st | 2nd | 3rd | 4th | Final |\n| --- | --- | --- | --- | --- | --- |\n| Tonkawa | 6 | 13 | 21 | 7 | 47 |\n| Crescent | 10 | 4 | 14 | 7 | 35 |\n\n[Girls’ Box Score And Game Log On Skordle](https://skordle.com/scores/game/123372/crescent-at-tonkawa-girls-basketball-dec-14-2026)\n[Watch The Lady Bucs Replay](https://skordle.tv/watch/33100)\n\n## Up Next\nBoth teams travel to Chisholm on Tuesday, Dec. 15. The Lady Bucs tip off at 6 p.m., followed by the Buccaneers at 7:30 p.m.")?{...a,body:recap.body}:a):[recap,...data.articles];
 }
 const morrison=fallback.articles?.find(a=>a.id==='morrison-wrestling-dual-2026');
 const isMorrisonDual=r=>r?.[0]==='2026-12-15'&&r[1]==='Morrison'&&r[3]==='Home';
 if(Array.isArray(out.boysWrestling)&&out.boysWrestling.some(isMorrisonDual)){
  out.boysWrestling=out.boysWrestling.map(r=>isMorrisonDual(r)&&['1:00 p.m. CT','1:00 p.m.'].includes(r[2])?[r[0],r[1],'Final · W 41–39',...r.slice(3)]:r);
  const scores=out.scores;
  if(Array.isArray(scores)&&!scores.some(r=>r?.[0]==='Dec. 15, 2026'&&/wrestling/i.test(r[1])&&/morrison/i.test(r[2])))out.scores=[["Dec. 15, 2026", "Boys Wrestling · Home Dual", "Tonkawa 41, Morrison 39"],...scores];
  if(morrison&&Array.isArray(out.articles)){
   const articles=out.articles;
   out.articles=articles.some(a=>a?.id===morrison.id)?articles.map(a=>a?.id===morrison.id&&a.body==="The Tonkawa Buccaneers are scheduled to host the Morrison Wildcats in a boys wrestling dual on Tuesday, Dec. 15, at Tonkawa. The dual is scheduled to begin at 1:00 p.m. Central.\n\n## Watch The Broadcast\n[Watch Morrison At Tonkawa On Skordle.TV](https://skordle.tv/watch/33565/morrison-at-tonkawa)\n\n[View The Wrestling Schedule](#sport/wrestling/schedule)"?{...a,tag:morrison.tag,title:morrison.title,deck:morrison.deck,body:morrison.body,action:morrison.action,tags:[...new Set([...(a.tags||[]),'results'])]}:a):[morrison,...articles];
  }
  const replay=fallback.media?.find(m=>m.id==='morrison-wrestling-replay-2026');
  if(replay&&Array.isArray(out.media)&&!out.media.some(m=>m?.id===replay.id||m?.link===replay.link))out.media=[replay,...out.media];
 }
 // Dec. 15 basketball: add verified result to existing owner-edited snapshots without replacing later corrections.
 const chisholmBoys=out.games.find(g=>g?.id==='boys-basketball-2026-12-15-13'&&g.sport==='boys-basketball'&&g.date==='2026-12-15'&&g.title==='Tonkawa At Chisholm'&&g.place==='Away');
 const chisholmRecap=fallback.articles?.find(a=>a.id==='bucs-chisholm-road-win-2026');
 if(chisholmBoys&&['7:30 p.m. CT','7:30 p.m.','Final · W 57–46'].includes(chisholmBoys.time)){
  out.games=out.games.map(g=>g===chisholmBoys?{...g,time:'Final · W 57–46',url:g.url||'https://skordle.com/scores/game/127923/tonkawa-at-chisholm-boys-basketball-dec-15-2026',sourceLabel:g.sourceLabel||'Skordle Game Log'}:g);
  if(Array.isArray(out.scores)&&!out.scores.some(r=>r?.[0]==='Dec. 15, 2026'&&/boys basketball/i.test(r[1]||'')&&/chisholm/i.test(r[2]||'')))out.scores=[["Dec. 15, 2026","Boys Basketball · Away","Tonkawa 57, Chisholm 46"],...out.scores];
  if(chisholmRecap&&Array.isArray(out.articles)&&!out.articles.some(a=>a?.id===chisholmRecap.id))out.articles=[chisholmRecap,...out.articles];
 }
 out.games=out.games.map(g=>g?.id==='girls-basketball-2026-12-15-12'&&g.sport==='girls-basketball'&&g.date==='2026-12-15'&&g.title==='Tonkawa At Chisholm'&&g.place==='Away'&&['6:00 p.m. CT','6:00 p.m.'].includes(g.time)?{...g,time:'Result pending',url:g.url||'https://skordle.com/scores/game/141506/tonkawa-at-chisholm-girls-basketball-dec-15-2026',sourceLabel:g.sourceLabel||'Skordle Game Log'}:g);
 // Surface the Friday boys' report without overwriting owner edits or later results.
 const clevelandFriday=fallback.articles?.find(a=>a.id==='cleveland-classic-boys-friday-2026');
 if(clevelandFriday&&Array.isArray(out.articles)&&!out.articles.some(a=>a?.id===clevelandFriday.id))out.articles=[clevelandFriday,...out.articles];
 // Surface the Saturday preview on existing owner-edited snapshots without overwriting edits.
 const clevelandSaturdayPreview=fallback.articles?.find(a=>a.id==='cleveland-classic-boys-saturday-preview-2026');
 if(clevelandSaturdayPreview&&Array.isArray(out.articles)&&!out.articles.some(a=>a?.id===clevelandSaturdayPreview.id))out.articles=[clevelandSaturdayPreview,...out.articles];
 // Surface the separate boys' finals recap without replacing owner edits.
 const clevelandBoysFinal=fallback.articles?.find(a=>a.id==='cleveland-classic-boys-finals-2026');
 if(clevelandBoysFinal&&Array.isArray(out.articles)&&!out.articles.some(a=>a?.id===clevelandBoysFinal.id))out.articles=[clevelandBoysFinal,...out.articles];
 // Add the published Cleveland recap and results without replacing owner edits.
 const cleveland=fallback.articles?.find(a=>a.id==='cleveland-classic-girls-wrestling-2026');
 if(cleveland&&Array.isArray(out.articles)&&!out.articles.some(a=>a?.id===cleveland.id||(a?.date==='2026-12-17'&&/wrestling/i.test(a?.sport||'')&&/cleveland classic/i.test((a?.title||'')+' '+(a?.body||'')))))out.articles=[cleveland,...out.articles];
 const clevelandResult=fallback.girlsWrestling?.find(r=>r?.[0]==='2026-12-17'&&/cleveland classic/i.test(r?.[1]||''));
 const isCleveland=r=>r?.[0]==='2026-12-17'&&/cleveland|joe cole/i.test(r?.[1]||'');
 if(clevelandResult&&Array.isArray(out.girlsWrestling)){
  out.girlsWrestling=out.girlsWrestling.some(isCleveland)?out.girlsWrestling.map(r=>isCleveland(r)&&!/^final\b/i.test(r[2]||'')?[r[0],r[1],clevelandResult[2],r[3]||clevelandResult[3],...r.slice(4)]:r):[clevelandResult,...out.girlsWrestling];
 }
 const clevelandScore=fallback.scores?.find(r=>r?.[0]==='Dec. 17, 2026'&&r?.[1]==='Girls Wrestling · Cleveland Classic');
 if(clevelandScore&&Array.isArray(out.scores)&&!out.scores.some(r=>r?.[0]===clevelandScore[0]&&/girls wrestling/i.test(r?.[1]||'')&&/cleveland|joe cole/i.test((r?.[1]||'')+' '+(r?.[2]||''))))out.scores=[clevelandScore,...out.scores];
 // Surface the new fastpitch classification report while preserving editor changes.
 const fastpitch2027=fallback.articles?.find(a=>a.id==='ossaa-fastpitch-classification-expansion-2027');
 if(fastpitch2027&&Array.isArray(out.articles)&&!out.articles.some(a=>a?.id===fastpitch2027.id))out.articles=[fastpitch2027,...out.articles];
 // Add the sportsmanship report to published snapshots without overwriting owner edits.
 const sportsmanship=fallback.articles?.find(a=>a.id==='ossaa-basketball-sportsmanship-concerns-2026');
 if(sportsmanship&&Array.isArray(out.articles)&&!out.articles.some(a=>a?.id===sportsmanship.id))out.articles=[sportsmanship,...out.articles];
 // Correct the source attribution on older snapshots, preserving any unrelated article edits.
 if(Array.isArray(out.articles))out.articles=out.articles.map(a=>a?.id==='ossaa-basketball-sportsmanship-concerns-2026'&&typeof a.body==='string'?{...a,body:a.body.replace("In a December 10 message to schools titled","In a message shared on Tonkawa Public Schools’ live feed titled").replace("Brian Lester, OSSAA Assistant Director, December 10, 2026, message to schools, publicly reproduced by <a href=\"https://www.okunion.k12.ok.us/vnews/display.v/ART/6b1c2d4b70dcf\">Oklahoma Union Public Schools</a>","Brian Lester, OSSAA Assistant Director, message to schools, as shared on the <a href=\"https://www.tonkawa.k12.ok.us/live-feed\">Tonkawa Public Schools Live Feed</a>")}:a);
 return withClevelandBoysFinal(out);
}
const articleTrash=doc=>Array.isArray(doc?.articleTrash)?doc.articleTrash:[];
function applyCrescentCover(data,keepExisting=false){
 const recap=fallback.articles?.find(a=>a.id==='crescent-basketball-sweep-2026');
 if(!recap||!Array.isArray(data.articles))return data;
 return {...data,articles:data.articles.map(a=>a.id!==recap.id||(keepExisting&&a.coverPhoto)?a:{...a,coverPhoto:recap.coverPhoto,coverAlt:recap.coverAlt,coverCreditTitle:recap.coverCreditTitle,coverCreditLink:recap.coverCreditLink})};
}
// One-time reconciliation of the school's winter cards with older editor snapshots.
// Once saved, subsequent additions, edits and deletions belong to the editor.
function winterSchedule(data){
 if(Array.isArray(data.schoolBasketball))return data;
 const iso=md=>(md.startsWith('1')?'2026-':'2027-')+md;
 const games=[],add=(days,op,site,grade,time='4:30 p.m. CT')=>{
  for(const md of days.split(' '))games.push([iso(md),op,time,site,grade]);
 };
 add('11-03','Morrison','Home','68');
 add('11-05','Pawnee','Away','68');
 add('11-16 11-18 11-19','Perry Tournament','Perry','78','Time TBD');
 add('11-30','Newkirk','Away','78');
 add('12-03','Pawhuska','Home','78');
 add('12-07','Perry','Away','78');
 add('12-14','Pawnee','Home','68');
 add('12-17','Garber','Home','68');
 add('01-11 01-14 01-16','Mini Wheat Tournament','Chisholm','78','Time TBD');
 add('01-25','Frontier','Away','68');
 add('01-28','Pawhuska','Away','68');
 add('02-01','Newkirk','Home','68');
 add('02-04','Perry','Home','78');
 for(const [md,op,place] of [
  ['12-15','Chisholm','Away'],['01-05','South Haven, KS','Home'],['01-12','Frontier','Home'],['01-14','Pawhuska','Away'],
  ['01-26','Morrison','Away'],['01-29','Newkirk','Home'],['02-02','Alva','Away'],['02-05','Kremlin','Away'],
  ['02-09','Pawnee','Home'],['02-12','Cashion','Home'],['02-15','Hennessey','Away']
 ])add(md,op,place,'JV','4:00 p.m. CT');
 const boys=data.boysWrestling.map(r=>{
  const [date,op,time,site,level]=r;
  if(level)return r;
  if(['2027-01-05','2027-01-07'].includes(date)&&/^(Skiatook|Perry)$/i.test(op))return [...r.slice(0,4),'both'];
  if(date==='2026-12-08'&&op==='Newkirk'&&!/^Final/i.test(time))return [date,op,'6:00 p.m. CT',site,'both'];
  return r;
 });
 const girls=data.girlsWrestling.slice();
 function put(rows,days,title,time,place,school){
  for(const md of days.split(' ')){
   const day=iso(md);
   if(!rows.some(r=>r[0]===day&&r[1]===title&&((r[4]||'hs')===school||r[4]==='both')))rows.push([day,title,time,place,school]);
  }
 }
 const ten='10:00 a.m. CT',six='6:00 p.m. CT',all='All day';
 put(boys,'12-04 12-05','Kingfisher Tournament',ten,'Kingfisher','mh');
 put(boys,'12-10','Bridge Creek',six,'Home','mh');
 put(boys,'12-11 12-12','Newkirk Dual Tournament','1:00 p.m. CT','Newkirk','hs');
 put(boys,'12-15','Morrison',six,'Home','mh');
 put(boys,'01-09','Cushing Tournament',ten,'Cushing','hs');
 put(boys,'01-12','Kingfisher',six,'Away','both');
 put(boys,'01-14','Barnsdall',six,'Away','mh');
 put(boys,'01-15 01-16','Perry Tournament of Champions',ten,'Perry','mh');
 put(boys,'01-20','District Duals','1:00 p.m. CT','Tonkawa','hs');
 put(boys,'01-23','Paul Post / Sallisaw Tournament',ten,'Sallisaw','hs');
 put(boys,'01-26','Pawnee',six,'Away','mh');
 put(boys,'01-29 01-30','JH Conference Tournament',ten,'TBA','mh');
 put(boys,'02-02 02-03 02-04','HS Conference Tournament',ten,'TBA','hs');
 put(boys,'02-02 02-03','JH State',ten,'OKC Fairgrounds','mh');
 put(boys,'02-13','Dual State',ten,'Tulsa Union','hs');
 put(boys,'02-19 02-20','Regionals',six,'TBA','hs');
 put(boys,'02-25 02-26 02-27','State',six,'OKC Fairgrounds','hs');
 put(girls,'01-11','Western Conference',all,'TBD','both');
 put(girls,'01-16','Tuttle',all,'Tuttle','hs');
 put(girls,'01-22','Skiatook Tournament',all,'Skiatook','hs');
 put(girls,'02-01','Will Rogers',all,'TBD','both');
 put(girls,'02-04 02-05','JH All State',all,'OG&E Coliseum, OKC','mh');
 put(girls,'02-15 02-16','Regionals',all,'TBD','hs');
 put(girls,'02-25 02-26 02-27','State',all,'OG&E Coliseum, OKC','hs');
 const sort=rows=>rows.sort((a,b)=>a[0].localeCompare(b[0]));
 const varsity=data.games.map(g=>g.date==='2027-01-28'&&g.sport.endsWith('-basketball')&&g.time==='Time TBD'&&g.title==='Shattuck'?{...g,place:'Skordle Festival · First game 1:30 p.m. CT'}:g);
 for(const sport of ['boys-basketball','girls-basketball']){
  for(const date of ['2027-02-19','2027-02-20'])if(!varsity.some(g=>g.date===date&&g.sport===sport))varsity.push({sport,date,title:'District Tournament',place:'TBA',time:'Time TBD',id:sport+'-district-'+date});
 }
 return {...data,games:varsity,schoolBasketball:sort(games),boysWrestling:sort(boys),girlsWrestling:sort(girls)};
}
const tagChoices=["athlete-spotlight","basketball","boys-basketball","boys-wrestling","broadcast","college-commitments","college-signing","college-signings","community","dual","football","game-preview","game-recap","gameday","girls-basketball","girls-wrestling","highlight","lineman-of-the-week","player-of-the-week","quick-6","results","school-activities","spotlight","state-championships","team-spotlight","tournament","volunteers","wrestling","year-in-review"];
function editorView(doc){
 let data=winterSchedule(withScheduleCorrections({...fallback,...doc?.data}));
 // Add the youth club recap to older owner snapshots; do not touch scores or schedules.
 const youthRecap=fallback.articles?.find(a=>a.id==='tonkawa-takedown-club-skiatook-smakdown-2026');
 if(youthRecap&&Array.isArray(data.articles)&&!data.articles.some(a=>a?.id===youthRecap.id||(/skiatook smakdown/i.test(a?.title||'')&&/takedown club/i.test(a?.title||''))))data={...data,articles:[youthRecap,...data.articles]};
 if(!doc?.crescentCoverMigrated)data=applyCrescentCover(data);
 const trash=articleTrash(doc), removed=new Set(trash.map(a=>a.id));
 if(removed.size)data.articles=data.articles.filter(a=>!removed.has(a.id));
 if(!data.articleTags)data={...data,articleTags:[...new Set([...tagChoices,'cheerleading','track-and-field','cross-country','band','academic-activities','other-school-activities','mid-high','high-school',...data.teams.map(t=>t.id),...data.articles.flatMap(a=>a.tags||[])])].filter(slug).sort()};
 return {version:doc?.version??0,data,articleTrash:trash,crescentCoverMigrated:true};
}
const contentJs=data=>new Response('globalThis.BUCS_DATA='+JSON.stringify(data).replaceAll('<','\\u003c').replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029')+';',{headers:{...security,'Content-Type':'application/javascript; charset=utf-8','Cross-Origin-Resource-Policy':'same-origin'}});
const slug=v=>typeof v==='string'&&/^[a-z0-9][a-z0-9-]{0,79}$/.test(v)&&!['constructor','prototype','__proto__'].includes(v);
function allowedLink(v){if(!v)return true;if(typeof v!=='string'||v.length>1500||/[\s"'<>\x00-\x1f]/.test(v))return false;
 if(/^#[a-z0-9/-]+$/i.test(v))return true;
 if(/^mailto:[\w.+-]+@[\w.-]+$/i.test(v))return true;
 try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password&&!/(^|\.)ossaa(?:\.com|\.net|\.org)$/i.test(u.hostname)&&!/(^|[/?=])ossaa(?:[/?&#=]|$)/i.test(v)}catch{return false}
}
const validCreditTitle=v=>v==null||typeof v==='string'&&v.length<=180;
const validCreditLink=v=>v==null||v===''||typeof v==='string'&&/^https:\/\//i.test(v)&&allowedLink(v);
const validCreditPhoto=v=>typeof v==='string'&&v.length<=1500&&(/^\/(?:media\/[a-z0-9/_.-]+|api\/bucsweb\/photo\/[a-f0-9]{32})$/i.test(v)&&!v.includes('..')||validCreditLink(v)&&!!v);
const validPhotoCredits=v=>Array.isArray(v)&&v.length<=100&&v.every(c=>c&&typeof c==='object'&&!Array.isArray(c)&&Object.keys(c).every(k=>['url','title','link'].includes(k))&&validCreditPhoto(c.url)&&validCreditTitle(c.title)&&validCreditLink(c.link))&&new Set(v.map(c=>c.url)).size===v.length;
const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const sheetFields={
 articles:['id','sport','tag','title','deck','headline','body','link','action','date','publishedTime','tags','coverPhoto','coverSource','coverFrames','coverPortrait','coverPortraitSource','portraitAlt','coverAlt','coverCreditTitle','coverCreditLink','photoCredits','bodyFormat','buttons'],
 games:['id','sport','date','label','time','ts','title','place','url','sourceLabel'],
 navigation:['label','link','group'],
 teams:['id','name','group','coach'],
 football:['0','1','2','3','4','5','6'],
 softball:['0','1','2','3','4'],
 boysCrossCountry:['0','1','2','3'],
 girlsCrossCountry:['0','1','2','3'],
 schoolBasketball:['0','1','2','3','4'],
 boysWrestling:['0','1','2','3','4'],
 girlsWrestling:['0','1','2','3','4'],
 scores:['0','1','2'],
 pages:['id','title','intro','body','link','action'],
 brackets:['id','title','intro','category','alt','image','host'],
 media:['id','sport','title','caption','image','link','alt','creditTitle','creditLink']
};
function validate(data){
 if(!data||Object.getPrototypeOf(data)!==Object.prototype||JSON.stringify(data).length>maxSize) return 'Invalid or oversized site content.';
 if(data.articleTags!==undefined&&(!Array.isArray(data.articleTags)||!data.articleTags.length||data.articleTags.length>250||data.articleTags.some(t=>!slug(t))||new Set(data.articleTags).size!==data.articleTags.length))return 'Check the approved article tags.';
 const sportIds=new Set((Array.isArray(data.teams)?data.teams:[]).map(t=>t?.id));
 for(const [sheet,fields] of Object.entries(sheetFields)){
  const rows=data[sheet], ids=new Set();
  if(!Array.isArray(rows)||rows.length>1000)return 'Invalid list: '+sheet;
  for(let i=0;i<rows.length;i++){
   const row=rows[i], prefix=sheet+' row '+(i+1)+': ';
   if(!row||Array.isArray(row)!==(fields[0]==='0')||typeof row!=='object'||Object.keys(row).some(k=>!fields.includes(k)))return prefix+'Unexpected field.';
   for(const [k,v] of Object.entries(row))if(!(sheet==='articles'&&['tags','buttons','photoCredits'].includes(k))&&v!==null&&((typeof v==='string'&&v.length>(k==='body'?24000:1500))||!['string','number'].includes(typeof v)||(typeof v==='number'&&(!Number.isInteger(v)||v<0||v>999))))return prefix+'Invalid field.';
   if(sheet==='schoolBasketball'&&(!['68','78','678','6','7','8','JV'].includes(row[4])||!String(row[1]||'').trim()))return prefix+'Enter an opponent and select grades.';
   if(sheet.endsWith('Wrestling')&&(!['','hs','mh','both'].includes(row[4]??'')||!String(row[1]||'').trim()))return prefix+'Choose a school level and enter the opponent.';
   const req=sheet==='articles'?['id','title','body']:sheet==='games'?['id','sport','date','time','title']:sheet==='teams'?['id','name','group']:sheet==='navigation'?['label','link']:(sheet==='pages'||sheet==='brackets')?['id','title']:sheet==='media'?['id','sport','title']:sheet==='scores'?['0','1','2']:['0','2'];
   if(req.some(k=>typeof row[k]!=='string'||!row[k].trim()))return prefix+'Fill in '+req.join(', ')+'.';
   if(fields.includes('id')){if(!slug(row.id)||ids.has(row.id))return prefix+'IDs must be unique lowercase letters, numbers, or hyphens.';ids.add(row.id)}
   if(!allowedLink(row.link)||!allowedLink(row.url)||!allowedLink(row.host)||row.image&&!(/^\/media\/[a-z0-9/_.-]+$/i.test(row.image)&&!row.image.includes('..')||/^https:\/\//i.test(row.image)&&allowedLink(row.image)))return prefix+'Invalid link. Use an HTTPS URL or a site anchor.';
   if(sheet==='articles'&&row.tags!==undefined&&(!Array.isArray(row.tags)||row.tags.length>12||row.tags.some(t=>!slug(t))||new Set(row.tags).size!==row.tags.length))return prefix+'Use up to 12 unique tags.';
   if(sheet==='articles'&&row.publishedTime&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(row.publishedTime))return prefix+'Enter a valid publication time.';
   if(sheet==='articles'&&row.buttons!==undefined&&(!Array.isArray(row.buttons)||row.buttons.length>8||row.buttons.some(a=>!a||Array.isArray(a)||typeof a!=='object'||Object.keys(a).some(k=>k!=='label'&&k!=='link')||typeof a.label!=='string'||!a.label.trim()||a.label.length>110||typeof a.link!=='string'||!a.link.trim()||!allowedLink(a.link))))return prefix+'Add a label and a valid HTTPS link or site anchor to each button (up to eight).';
   if(sheet==='articles'&&row.bodyFormat&&!['text','html'].includes(row.bodyFormat))return prefix+'Choose Text or HTML Source.';
   if(sheet==='articles'&&row.coverSource&&(!coverId(row.coverSource)||!row.coverFrames||!row.coverPortrait))return prefix+'Apply both crops to your cover.';
   if(sheet==='articles'&&row.coverPortraitSource&&(!coverId(row.coverPortraitSource)||!row.coverPortrait||!row.coverPhoto))return prefix+'Choose a valid separate portrait source.';
   if(sheet==='articles'&&row.coverPortrait&&(!coverId(row.coverPortrait)||!row.coverPhoto||row.coverPortrait===row.coverPhoto||(row.portraitAlt!=null&&(typeof row.portraitAlt!=='string'||row.portraitAlt.length>180))))return prefix+'Apply both crops to the cover photo.';
   if(sheet==='articles'&&row.coverPhoto&&(!coverId(row.coverPhoto)||(row.coverAlt!=null&&(typeof row.coverAlt!=='string'||row.coverAlt.length>180))))return prefix+'Choose a valid cover photo. An image description is optional, up to 180 characters.';
   if(sheet==='articles'&&(!validCreditTitle(row.coverCreditTitle)||!validCreditLink(row.coverCreditLink)||(row.photoCredits!==undefined&&!validPhotoCredits(row.photoCredits))))return prefix+'Use optional credit titles up to 180 characters and valid HTTPS credit links.';
   if(sheet==='media'&&(!validCreditTitle(row.creditTitle)||!validCreditLink(row.creditLink)))return prefix+'Use an optional photo credit title and valid HTTPS link.';
   if(sheet==='articles'&&!validDate(row.date))return prefix+'Enter the article date.';
   if(sheet==='games'&&(!validDate(row.date)||!sportIds.has(row.sport)||row.ts&&!/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2})?$/.test(row.ts)))return prefix+'Choose a valid date and sport.';
   if(fields[0]==='0'&&sheet!=='scores'&&!validDate(row[0]))return prefix+'Invalid date.';
  }
 }
 if(Object.keys(data).some(k=>k!=='articleTags'&&!Object.hasOwn(sheetFields,k)))return 'Unknown content section.';
 return '';
}
const PUBLIC_ORIGIN='https://tonkawabucsweb.com';
const shareSportKind=a=>{
 const matches=s=>String(a.sport||'').includes(s);
 const tagged=s=>(a.tags||[]).some(t=>t===s||t.endsWith('-'+s));
 return matches('basketball')?'basketball':matches('wrestling')?'wrestling':matches('football')?'football':tagged('wrestling')?'wrestling':tagged('basketball')?'basketball':tagged('football')?'football':'community';
};
const shareDefaults={
 wrestling:['/media/share-wrestling.jpg','/media/tonkawa-wrestling-mat.webp','Tonkawa wrestling mat'],
 basketball:['/media/share-basketball.jpg','/media/tonkawa-basketball-court.webp','Tonkawa basketball court'],
 football:['/media/share-football.jpg','/media/tonkawa-football-field.webp','Buccaneer Field'],
 community:['/share-tonkawa.png','/share-tonkawa.png','Tonkawa BucsWeb']
};
const escapeMeta=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const plainMeta=v=>String(v??'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
function coverUrl(a){
 // Legacy single-image articles stored the original in coverPhoto.
 // Never substitute a card crop, inline image or event photo for a missing original.
 const original=a.coverSource||(!a.coverFrames&&!a.coverPortrait?a.coverPhoto:'');
 if(!validCreditPhoto(original))return '';
 try{
  const url=new URL(original,PUBLIC_ORIGIN);
  if(url.protocol==='https:'&&!url.username&&!url.password&&!url.pathname.startsWith('/api/bucsweb/gallery/'))return url.href;
 }catch{}
 return '';
}
function articlePreview(a){
 const kind=shareSportKind(a),[jpg,original,defaultAlt]=shareDefaults[kind];
 const cover=coverUrl(a);
 return {id:a.id,title:plainMeta(a.title),description:plainMeta(a.deck||a.headline||a.title).slice(0,300),cover,coverAlt:plainMeta(a.coverAlt||a.title),jpg,original,defaultAlt};
}
async function articlePage(req,env,id){
 if(!noWrite.includes(req.method))return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
 if(!slug(id))return new Response('Article not found.',{status:404});
 // Read only the currently published article from the same data used by content.js.
 const metaResponse=await env.EDITOR.getByName('tonkawabucsweb-owner-v1').fetch(new Request(new URL(ROUTES+'article-preview/'+id,req.url)));
 if(metaResponse.status===404)return new Response('Article not found.',{status:404,headers:{'Content-Type':'text/plain; charset=utf-8','X-Robots-Tag':'noindex'}});
 if(!metaResponse.ok)return new Response('Article temporarily unavailable.',{status:503});
 const a=await metaResponse.json();
 let image=a.cover,alt=a.coverAlt,width='',height='',imageType='';
 if(!image){
  const jpg=await env.ASSETS.fetch(new Request(new URL(a.jpg,req.url),{method:'HEAD'}));
  const useJpg=jpg.ok&&/^image\//.test(jpg.headers.get('Content-Type')||'');
  image=PUBLIC_ORIGIN+(useJpg?a.jpg:a.original);alt=a.defaultAlt;
  if(useJpg){width='1200';height='630';imageType=a.jpg.endsWith('.png')?'image/png':'image/jpeg';}
 }
 const canonical=PUBLIC_ORIGIN+'/story/'+id;
 const meta=(name,value,property=true)=>'<meta '+(property?'property':'name')+'="'+name+'" content="'+escapeMeta(value)+'">';
 const head=[
  '<title>'+escapeMeta(a.title)+' | Tonkawa BucsWeb</title>',
  meta('description',a.description,false),
  '<link rel="canonical" href="'+canonical+'">',
  meta('og:type','article'),meta('og:site_name','Tonkawa BucsWeb'),meta('og:title',a.title),
  meta('og:description',a.description),meta('og:url',canonical),meta('og:image',image),meta('og:image:alt',alt),
  ...(imageType?[meta('og:image:type',imageType)]:[]),
  ...(width?[meta('og:image:width',width),meta('og:image:height',height)]:[]),
  meta('twitter:card','summary_large_image',false),meta('twitter:title',a.title,false),meta('twitter:description',a.description,false),meta('twitter:image',image,false),meta('twitter:image:alt',alt,false)
 ].join('\n')+'\n';
 const asset=await env.ASSETS.fetch(new Request(new URL('/',req.url)));
 if(!asset.ok)return new Response('Article temporarily unavailable.',{status:503});
 const html=await asset.text();
 const page=html.replace(/<title>[\s\S]*?(?=<link rel="icon")/,()=>head);
 return new Response(req.method==='HEAD'?null:page,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}

export default {async fetch(req,env){
 const u=new URL(req.url), p=u.pathname;
 if(p.startsWith('/story/')){
  if(!['tonkawabucsweb.com','www.tonkawabucsweb.com','localhost','127.0.0.1'].includes(u.hostname))return fail('Not found.',404);
  const id=p.slice('/story/'.length);
  try{return await articlePage(req,env,id);}catch(e){console.error('BucsWeb article unavailable:',e?.name);return new Response('Article temporarily unavailable.',{status:503});}
 }
 if(!(p.startsWith(ROUTES)||['/admin','/admin/','/admin.html','/bucsweb-editor','/bucsweb-editor.html'].includes(p)))return env.ASSETS.fetch(req);
 if(u.hostname!=='tonkawabucsweb.com'&&u.hostname!=='www.tonkawabucsweb.com'&&u.hostname!=='localhost'&&u.hostname!=='127.0.0.1')return fail('Not found.',404);
 if(p===ROUTES+'photo/'+CRESCENT_PHOTO_ID&&noWrite.includes(req.method)){
  const asset=await env.ASSETS.fetch(new Request(u.origin+CRESCENT_PHOTO_ASSET,{method:req.method}));
  if(!asset.ok)return fail('Photo not found.',404);
  const headers=new Headers(asset.headers);for(const [k,v] of Object.entries(security))headers.set(k,v);
  headers.set('Content-Type','image/jpeg');headers.set('Cross-Origin-Resource-Policy','same-origin');headers.set('Content-Security-Policy',"default-src 'none'; sandbox");
  return new Response(req.method==='HEAD'?null:asset.body,{status:asset.status,headers});
 }
 if (p==='/admin.html'||p==='/admin/'||p==='/bucsweb-editor'||p==='/bucsweb-editor.html')return Response.redirect(u.origin+'/admin',308);
 if (p==='/admin'&&noWrite.includes(req.method)){
  const response=await env.ASSETS.fetch(new Request(u.origin+'/bucsweb-editor',{method:req.method}));
  const headers=new Headers(response.headers);for(const [k,v] of Object.entries(security))headers.set(k,v);
  headers.set('Content-Security-Policy',"default-src 'none'; connect-src 'self'; img-src 'self' data: blob:; frame-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
  return new Response(response.body,{status:response.status,headers});
 }
 if(!p.startsWith(ROUTES))return fail('Not found.',404);
 if(!noWrite.includes(req.method)&&(req.headers.get('Origin')!==u.origin||req.headers.get('Sec-Fetch-Site')==='cross-site'||!req.headers.get('Content-Type')?.startsWith('application/json')))return fail('Invalid request origin.',403);
 try{return await env.EDITOR.getByName(p===ROUTES+'analytics-view'?'tonkawabucsweb-analytics-v1':'tonkawabucsweb-owner-v1').fetch(req)}
 catch(e){console.error('BucsWeb editor operation failed:',e?.name);return p.endsWith('/content.js')?contentJs(fallback):fail('The editor is temporarily unavailable.',503)}
}};
export class BucsWebEditor {
 constructor(ctx,env){this.env=env;this.ctx=ctx;this.db=ctx.storage}
 async adminView(doc){
  const view=editorView(doc),jobs=await this.db.list({prefix:'social:'});
  return json({...view,social:Object.fromEntries(view.data.articles.filter(a=>jobs.has('social:'+a.id)).map(a=>[a.id,jobs.get('social:'+a.id)]))});
 }
 async wakeForSocial(time){
  const current=await this.db.getAlarm();
  if(current==null||current>time)await this.db.setAlarm(time);
 }
 async dispatch(id,retry=false,version=null){
  const key='social:'+id;
  const job=await this.ctx.blockConcurrencyWhile(async()=>{
   const site=await this.db.get('site'),item=await this.db.get(key);
   if(version!==null&&site?.version!==version)return;
   if(item?.state!==(retry?'pending':'queued'))return;
   const article=site?.data.articles.find(a=>a.id===id);
   if(!article||!visible(article))return;
   const claimed={caption:item.caption,state:'sending',attempt:random(16)};
   await this.db.put(key,claimed);
   return claimed;
  });
  if(!job)return null;
  let result;
  try{
   result=this.env.SOCIAL?await this.env.SOCIAL.post(id,job.caption):{state:'pending',reason:'Publishing service unavailable.'};
  }catch{result={state:'check'}}
  // A missing or ambiguous receipt must never trigger an automatic repeat.
  const outcome=result?.state==='posted'&&result.post?{state:'posted',post:result.post}:
   result?.state==='pending'?{state:'pending',reason:result.reason||'Facebook rejected the post.'}:{state:'check'};
  const receipt={caption:job.caption,...outcome};
  await this.db.put(key,receipt);
  return receipt;
 }
 async runSocial(){
  const jobs=await this.db.list({prefix:'social:'});
  const queued=[...jobs].filter(([,job])=>job.state==='queued');
  if(!queued.length)return;
  const articles=(await this.db.get('site'))?.data.articles||[];
  const due=[];
  let next=Infinity;
  for(const [key] of queued){
   const article=articles.find(a=>a.id===key.slice(7));
   if(!article)continue;
   if(visible(article)){due.push(article.id);continue}
   // Search only the next hour. Re-evaluate Central time after clock changes.
   let low=Math.floor(Date.now()/60000),high=low+60;
   while(high-low>1){
    const mid=Math.floor((low+high)/2);
    if(visible(article,new Date(mid*60000)))high=mid;else low=mid;
   }
   next=Math.min(next,high*60000);
  }
  if(Number.isFinite(next))await this.wakeForSocial(next);
  if(due.length>4)await this.wakeForSocial(Date.now()+5000);
  await Promise.all(due.slice(0,4).map(id=>this.dispatch(id)));
 }
 webSocketMessage(ws){ws.close(1008,'Read only');}
 webSocketClose(ws,code,reason){try{ws.close(code,reason)}catch{}}
 webSocketError(ws){try{ws.close(1011)}catch{}}
 async fetch(req){
  if(req.method==='POST'&&req.url==='https://internal.invalid/private/scoreboard'){
   const {key,change}=await req.json();
   if(typeof key!=='string'||!key||key.length>700)return json({error:'Invalid game.'},400);
   if(!change)return json({recent:await this.db.get('board:'+key)||[]});
   return this.ctx.blockConcurrencyWhile(()=>saveBoard(this,key,change));
  }
  if(req.method==='GET'&&req.url==='https://internal.invalid/private/schedule'){
   const {data}=editorView(await this.db.get('site'));
   return json(Object.fromEntries(['articleTags','games','schoolBasketball','football','softball','boysWrestling','girlsWrestling','boysCrossCountry','girlsCrossCountry'].map(k=>[k,data[k]||[]])));
  }
  if(req.method==='POST'&&req.url==='https://internal.invalid/private/newsroom'){
   const payload=await req.json();
   return this.ctx.blockConcurrencyWhile(()=>publishReport(this.db,payload));
  }
  const now=Date.now(),url=new URL(req.url),action=url.pathname.slice(ROUTES.length);
  if(req.method==='GET'&&req.url==='https://internal.invalid/private/analytics-summary')return json(await analyticsSummary(this.db,centralNow().date));
  if(req.method==='POST'&&action==='analytics-view'){
   let event;try{event=await smallEvent(req)}catch{return fail('Invalid event.',400)}
   if(event)await recordView(this.db,centralNow().date,event,now);
   return new Response(null,{status:204,headers:security});
  }
  if(req.method==='GET'&&(action==='galleries'||action.startsWith('gallery/'))){
   const match=action.match(/^gallery\/([a-f0-9-]{36})(\/thumb)?$/);
   if(!match&&action!=='galleries')return fail('Photo unavailable.',404);
   try{
    const ids=editorView(await this.db.get('site')).data.articles.filter(a=>visible(a)).map(a=>a.id);
    const data=await this.env.SOCIAL.gallery(ids,match?.[1]||'',!!match?.[2]);
    if(!match)return json(data);
    if(!data)return fail('Photo unavailable.',404);
    return new Response(data,{headers:{...security,'Content-Type':'image/jpeg','Cross-Origin-Resource-Policy':'same-origin','Content-Security-Policy':"default-src 'none'; sandbox"}});
   }catch{return fail('Gallery temporarily unavailable.',503)}
  }
  if(req.method==='GET'&&action==='live-scores'){
   if(req.headers.get('Upgrade')?.toLowerCase()==='websocket'){
    if(!['https://tonkawabucsweb.com','https://www.tonkawabucsweb.com'].includes(req.headers.get('Origin')))return fail('Invalid origin.',403);
    const [client,server]=Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.send(JSON.stringify(await publicBoards(this.db)));
    return new Response(null,{status:101,webSocket:client});
   }
   return json(await publicBoards(this.db));
  }
  if(req.method==='GET'&&action==='content.js'){const site=editorView(await this.db.get('site'));return contentJs({...site.data,sponsors:publicSponsors(await this.db.get('sponsor-placements'),centralNow().date),publicBoards:await publicBoards(this.db),articles:site.data.articles.filter(a=>visible(a)).map(({coverFrames,coverPortraitSource,...article})=>article),deletedArticleIds:site.articleTrash.concat(site.data.articles.filter(a=>!visible(a))).map(a=>a.id)});}
  if(req.method==='GET'&&action.startsWith('article-preview/')){
   const id=action.slice('article-preview/'.length);
   if(!slug(id))return fail('Article not found.',404);
   const article=editorView(await this.db.get('site')).data.articles.find(a=>a.id===id&&visible(a));
   return article?json(articlePreview(article)):fail('Article not found.',404);
  }
  const account=await this.db.get('owner');
  const sessionId=(req.headers.get('Cookie')??'').match(/(?:^|;\s*)__Host-bucsweb=([a-f0-9]{64})(?:;|$)/)?.[1];
  const sessionKey=sessionId?'session:'+await digest(sessionId):'';
  const session=sessionKey?await this.db.get(sessionKey):null;
  const signed=account&&session?.expiry>now&&session.epoch===account.epoch;
  if(noWrite.includes(req.method)&&action.startsWith('photo/')){
   const id=action.slice(6);if(!photoId.test(id))return fail('Photo not found.',404);
   const doc=await this.db.get('site');
   if(!signed&&!attachedPhotos({articles:doc?.data.articles.filter(a=>visible(a))}).has(id))return fail('Photo not found.',404);
   const photo=await this.db.get('photo:'+id);if(!photo)return fail('Photo not found.',404);
   return new Response(req.method==='HEAD'?null:photo,{headers:{...security,'Content-Type':'image/jpeg','Cross-Origin-Resource-Policy':'same-origin','Content-Security-Policy':"default-src 'none'; sandbox"}});
  }
  if(req.method==='GET'&&action==='session')return json({signedIn:!!signed,setup:!account,...(signed?{username:OWNER,email:account.email}:{})});
  if(req.method==='GET'&&action==='site'&&signed)return this.adminView(await this.db.get('site'));
  if(req.method==='GET'&&action==='analytics'&&signed)return this.env.EDITOR.getByName('tonkawabucsweb-analytics-v1').fetch('https://internal.invalid/private/analytics-summary');
  if(req.method==='GET'&&action==='sponsors'&&signed)return json(sponsorSettings(await this.db.get('sponsor-placements')));
  if(req.method!=='POST')return fail(signed?'Not found.':'Please sign in.',signed?404:401);
  if(action==='upload-photo'&&!signed)return fail('Please sign in.',401);
  const limit=action==='save'?maxSize+60000:action==='facebook-caption'?48000:action==='upload-photo'?Math.ceil(maxPhoto*4/3)+1000:8000;
  if(!req.body||Number(req.headers.get('Content-Length')??0)>limit)return fail('Request too large.',413);
  const reader=req.body.getReader();const chunks=[];let n=0;
  while(true){const {value,done}=await reader.read();if(done)break;n+=value.length;if(n>limit){await reader.cancel();return fail('Request too large.',413)}chunks.push(value);}
  const bytes=new Uint8Array(n);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}
  let b;try{b=JSON.parse(new TextDecoder().decode(bytes));if(!b||typeof b!=='object')throw Error()}catch{return fail('Invalid request.')}
  if(['setup','login'].includes(action)){
   if(action==='setup'&&(account||typeof b.token!=='string'||!/^[a-zA-Z0-9_-]{43}$/.test(b.token)||!same(await digest(b.token),ACTIVATION.tokenHash)))return fail(account?'The owner account is already activated.':'Activation link is invalid.',account?409:403);
   if(!await this.db.getAlarm())await this.db.setAlarm(now+3600000);
   const ip=await digest(req.headers.get('CF-Connecting-IP')??'local');
   for(const [key,max] of [['rate:'+ip,10],['rate:all',55]]){
    const old=await this.db.get(key);const bucket=old?.until>now?old:{count:0,until:now+900000};
    if(bucket.count>=max)return fail('Too many attempts. Try again in 15 minutes.',429);
    bucket.count++; await this.db.put(key,bucket);
   }
   if(action==='setup'){
    const {token,temporary,newPassword}=b;
    if(account)return fail('The owner account is already activated.',409);
    if(typeof token!=='string'||!/^[a-zA-Z0-9_-]{43}$/.test(token)||!same(await digest(token),ACTIVATION.tokenHash))return fail('Activation link is invalid.',403);
    if(typeof temporary!=='string'||temporary.length>128||!same(await digest(token+'\0'+temporary),ACTIVATION.proof))return fail('Temporary password is incorrect.',401);
    if(!validPassword(newPassword)||newPassword===temporary)return fail('Choose a different password of 16–128 characters.');
    const salt=random(16), hash=await password(newPassword,salt);
    return this.ctx.blockConcurrencyWhile(async()=>{if(await this.db.get('owner'))return fail('The owner account is already activated.',409);const owner={salt,hash,email:EMAIL,epoch:1};await this.db.put('owner',owner);return this.start(owner,now)});
   }
   const identifier=String(b.identifier??'').trim().toLowerCase();
   const value=typeof b.password==='string'&&b.password.length<=128?b.password:'';
   const hash=await password(value,account?.salt??'bucsweb-no-account');
   if(!account||!same(hash,account.hash)||!(identifier===OWNER||identifier===account.email.toLowerCase()))return fail('Username, email, or password is incorrect.',401);
   return this.start(account,now);
  }
  if(!signed)return fail('Please sign in.',401);
  if(action==='sponsors'){
   let placements;try{placements=normalizeSponsorPlacements(b.placements)}catch(e){return fail(e.message)}
   return this.ctx.blockConcurrencyWhile(async()=>{
    if((await this.db.get('owner'))?.epoch!==account.epoch)return fail('Please sign in again.',401);
    const saved=sponsorSettings(await this.db.get('sponsor-placements'));
    if(b.version!==saved.version)return fail('Sponsor settings changed in another tab. Reload before saving.',409);
    const next={version:saved.version+1,placements};await this.db.put('sponsor-placements',next);return json(next);
   });
  }
  if(action==='facebook-caption'){
   if(typeof b.title!=='string'||!b.title.trim()||typeof b.body!=='string'||!b.body.trim())return fail('Enter the article headline and body first.');
   const key='rate:admin-caption',old=await this.db.get(key);
   const bucket=old?.until>now?old:{count:0,until:now+3600000};
   if(bucket.count>=40)return fail('Caption limit reached. Write a caption manually.',429);
   bucket.count++;await this.db.put(key,bucket);
   try{
    const caption=await this.env.SOCIAL.caption(b.title,b.body);
    if(caption)return json({caption});
   }catch{}
   return fail('AI could not draft a caption. Write one or switch off Facebook.',503);
  }
  if(action==='facebook-retry'){
   if(!slug(b.id)||!Number.isInteger(b.version))return fail('Choose a valid article.');
   const receipt=await this.dispatch(b.id,true,b.version);
   return receipt?json(receipt):fail('No retry is available. Refresh and check the article and post status.',409);
  }
  if(action==='logout'){await this.db.delete(sessionKey);return json({ok:true},200,{'Set-Cookie':cookie('',0)})}
  if(action==='account'){
   if(typeof b.current!=='string'||b.current.length>128||!same(await password(b.current,account.salt),account.hash))return fail('Current password is incorrect.',401);
   const email=typeof b.email==='string'?b.email.trim():account.email;
   if(!validEmail(email))return fail('Enter a valid email.');
   if(b.newPassword&&(!validPassword(b.newPassword)||b.newPassword===b.current))return fail('Choose a different password of 16–128 characters.');
   const salt=b.newPassword?random(16):account.salt,hash=b.newPassword?await password(b.newPassword,salt):account.hash;
   return this.ctx.blockConcurrencyWhile(async()=>{if((await this.db.get('owner')).epoch!==account.epoch)return fail('Account changed in another tab.',409);const updated={email,salt,hash,epoch:account.epoch+1};await this.db.put('owner',updated);return this.start(updated,now)});
  }
  if(action==='upload-photo'){
   if(typeof b.jpeg!=='string'||b.jpeg.length>Math.ceil(maxPhoto*4/3))return fail('Invalid or oversized photo.');
   let raw;try{raw=Uint8Array.from(atob(b.jpeg),c=>c.charCodeAt(0))}catch{return fail('Invalid photo.')}
   if(raw.length<10||raw.length>maxPhoto||raw[0]!==255||raw[1]!==216||raw[2]!==255||raw.at(-2)!==255||raw.at(-1)!==217)return fail('Upload a valid JPEG photo.');
   // Keep the original upload private; visitors can only read images in a published article.
   return this.ctx.blockConcurrencyWhile(async()=>{
    const k='rate:photos',old=await this.db.get(k),bucket=old?.until>now?old:{count:0,until:now+86400000};
    if((await this.db.get('owner'))?.epoch!==account.epoch)return fail('Please sign in again.',401);
    if(bucket.count>=35)return fail('Too many photos today. Try again tomorrow.',429);
    const id=random(16);bucket.count++;
    await this.db.put({[k]:bucket,['photo:'+id]:raw});return json({url:ROUTES+'photo/'+id},201);
   });
  }
  if(action==='delete-article'||action==='restore-article'){
   if(!slug(b.id)||!Number.isInteger(b.version))return fail('Choose a valid article.');
   return this.ctx.blockConcurrencyWhile(async()=>{
    if((await this.db.get('owner'))?.epoch!==account.epoch)return fail('Please sign in again.',401);
    const prev=await this.db.get('site'),site=editorView(prev);
    if(b.version!==site.version)return fail('The site changed in another tab. Reload before trying again.',409);
    const key='article-trash:'+b.id;
    const writes={};
    if(action==='delete-article'){
     const a=site.data.articles.find(row=>row.id===b.id);
     if(!a)return fail('That article is no longer published.',404);
     if(site.articleTrash.length>=1000)return fail('Recently Deleted is full.',409);
     site.data.articles=site.data.articles.filter(row=>row.id!==b.id);
     site.articleTrash=[{id:a.id,title:a.title,deletedAt:new Date().toISOString()},...site.articleTrash];
     writes[key]=a;
     const job=await this.db.get('social:'+b.id);
     if(job?.state==='queued')writes['social:'+b.id]={state:'off'};
    }else{
     const entry=site.articleTrash.find(row=>row.id===b.id),a=entry?await this.db.get(key):null;
     if(!a)return fail('That article is not in Recently Deleted.',404);
     if(site.data.articles.some(row=>row.id===a.id))return fail('An article already uses this address.',409);
     site.data.articles=[a,...site.data.articles];site.articleTrash=site.articleTrash.filter(row=>row.id!==b.id);
    }
    const invalid=validate(site.data);if(invalid)return fail(invalid);
    const doc={...site,version:site.version+1,savedAt:new Date().toISOString()};
    if(prev)writes['revision:'+String(site.version%5)]=prev;
    writes.site=doc;
    await this.db.put(writes);
    return this.adminView(doc);
   });
  }
  if(action==='save'){
   const invalid=validate(b.data);if(invalid)return fail(invalid);
   const before=editorView(await this.db.get('site')).data.articles;
   for(const a of b.data.articles)if(!a.publishedTime&&!before.some(x=>x.id===a.id&&!x.publishedTime&&x.date===a.date&&x.title===a.title&&x.body===a.body))return fail('Enter the Central publication time for '+a.title);
   const pics=attachedPhotos(b.data);
   if(pics.size>0){
    const saved=(await this.db.get('site'))?.data,previous=attachedPhotos(saved);
    const added=[...pics].filter(id=>!previous.has(id)&&id!==CRESCENT_PHOTO_ID);
    if(added.length>20)return fail('Publish up to 20 new story photos at a time.');
    if(added.length&&(await this.db.get(added.map(id=>'photo:'+id))).size!==added.length)return fail('A story photo is missing. Attach it again before publishing.');
   }
   const savedSite=await this.ctx.blockConcurrencyWhile(async()=>{const prev=await this.db.get('site'),version=prev?.version??0;
    if(b.version!==version)return fail('This content was edited in another tab. Export your work before reloading.',409);
    const trash=articleTrash(prev);
    const removed=new Set(trash.map(a=>a.id));
    if(b.data.articles.some(a=>removed.has(a.id)))return fail('Restore that article from Recently Deleted instead of publishing it from an old tab.',409);
    const existing=editorView(prev).data.articles;
    for(const a of b.data.articles){
     const old=existing.find(x=>x.id===a.id);
     if(b.data.articleTags&&a.tags?.some(t=>!b.data.articleTags.includes(t)&&!old?.tags?.includes(t)))return fail('Choose approved article tags for '+a.title);
     if(old&&!old.coverPortrait&&!a.coverPortrait&&(old.coverPhoto||'')===(a.coverPhoto||''))continue;
     if(!a.coverPhoto||!a.coverPortrait)return fail('Set both landscape and portrait covers for '+a.title+'.');
    }
    if(existing.some(a=>!b.data.articles.some(n=>n.id===a.id)))return fail('Use Delete Article to remove an existing article.',409);
    const data=!b.crescentCoverMigrated&&!prev?.crescentCoverMigrated?applyCrescentCover(b.data,true):b.data;
    const doc={version:version+1,data,articleTrash:trash,crescentCoverMigrated:true,savedAt:new Date().toISOString()};
    const choices=b.facebook??[];
    if(!Array.isArray(choices)||choices.length>20||new Set(choices.map(c=>c?.id)).size!==choices.length)return fail('Check Facebook selections.');
    const writes={site:doc};
    let queued=false;
    for(const choice of choices){
     if(!choice||!slug(choice.id)||typeof choice.enabled!=='boolean')return fail('Invalid Facebook selection.');
     const a=data.articles.find(a=>a.id===choice.id),key='social:'+choice.id;
     const job=await this.db.get(key);
     if(!a||(!job&&existing.some(x=>x.id===a.id))||(job&&!['queued','off'].includes(job.state)))return fail('Facebook status changed. Reload before editing the post.',409);
     const caption=typeof choice.caption==='string'?choice.caption.trim():'';
     if(choice.enabled&&(!caption||caption.length>480||/https?:\/\/|www\./i.test(caption)))return fail('Enter a Facebook caption of up to 480 characters without links for '+a.title+'.');
     writes[key]=choice.enabled?{state:'queued',caption}:{state:'off'};
     queued||=choice.enabled;
    }
    if(prev)await this.db.put('revision:'+String(version%5),prev);
    if(queued)await this.wakeForSocial(Date.now()+10000);
    await this.db.put(writes);
    return doc;
   });
   if(savedSite instanceof Response)return savedSite;
   // The website commit must finish before Facebook can request its link.
   try{await this.runSocial()}catch{await this.wakeForSocial(Date.now()+30000)}
   return this.adminView(savedSite);
  }
  return fail('Not found.',404);
 }
 async start(owner,now){
  const token=random();await this.db.put('session:'+await digest(token),{epoch:owner.epoch,expiry:now+28800000});
  if(!await this.db.getAlarm())await this.db.setAlarm(now+3600000);
  return json({ok:true,email:owner.email,username:OWNER},200,{'Set-Cookie':cookie(token)});
 }
 async alarm(){
  const now=Date.now();
  if(await this.db.get('analytics:enabled'))return sweepAnalytics(this.db,centralNow().date,now);
  let future=false;
  for(const [prefix,key] of [['session:','expiry'],['rate:','until']]){
   let startAfter;while(true){const page=await this.db.list({prefix,limit:1000,...(startAfter?{startAfter}:{})});if(!page.size)break;
    const remove=[];for(const [id,v] of page){startAfter=id;if(v[key]<=now)remove.push(id);else future=true}
    for(let i=0;i<remove.length;i+=100)await this.db.delete(remove.slice(i,i+100));if(page.size<1000)break;
   }
  }
  if(future)await this.wakeForSocial(now+3600000);
  await this.runSocial();
 }
}

// Only available to a Worker with a named service binding. No public publish route.
export class NewsroomPublisher extends WorkerEntrypoint {
 async scoreboard(key,change=null){
  const response=await this.env.EDITOR.getByName('tonkawabucsweb-owner-v1').fetch('https://internal.invalid/private/scoreboard',{method:'POST',body:JSON.stringify({key,change})});
  return response.json();
 }
 async schedule(){
  const response=await this.env.EDITOR.getByName('tonkawabucsweb-owner-v1').fetch('https://internal.invalid/private/schedule');
  if(!response.ok)throw Error('Schedule unavailable');
  return response.json();
 }
 async published(id,strict=false){
  if(!slug(id))return false;
  const res=await this.env.EDITOR.getByName('tonkawabucsweb-owner-v1').fetch(PUBLIC_ORIGIN+ROUTES+'article-preview/'+id);
  if(strict&&!res.ok&&res.status!==404)throw Error('Article visibility unavailable');
  return res.ok;
 }
 async publish(reportId,article,jpeg,live=null){
  const res=await this.env.EDITOR.getByName('tonkawabucsweb-owner-v1').fetch('https://internal.invalid/private/newsroom',{method:'POST',body:JSON.stringify({reportId,article,jpeg,live})});
  return res.json();
 }
}
async function publishReport(store,{reportId,article,jpeg,live}){
 if(!/^[a-f0-9-]{36}$/.test(reportId)||!article||!slug(article.id)||typeof article.body!=='string'||/\/api\/bucsweb\/photo\//i.test(article.body))return json({error:'Invalid report.'},400);
 const key='report:'+reportId,prev=await store.get('site'),view=editorView(prev);
 let previous=null;
 if(live){
  const board=(await store.get('board:'+live.event))?.[0];
  if(!board||board.revision!==live.revision||!Number.isSafeInteger(live.revision)||!visible(article))return json({error:'Publish only the latest score with a current or past time.'},409);
  previous=await store.get('live-story:'+live.event);
  if(previous&&(previous.id!==article.id||previous.revision>live.revision||previous.revision===live.revision&&previous.reportId!==reportId))return json({error:'This update is out of date.'},409);
 }
 const receipt=await store.get(key);
 if(receipt)return view.data.articles.some(a=>a.id===receipt.id)?json({...receipt,scheduled:!visible(view.data.articles.find(a=>a.id===receipt.id))}):json({error:'The original article was removed.'},409);
 const index=view.data.articles.findIndex(a=>a.id===article.id);
 if(previous&&index<0)return json({error:'The original article was removed.'},409);
 if(!previous&&[...view.data.articles,...view.articleTrash].some(a=>a.id===article.id))return json({error:'Article link ID already exists.'},409);
 if(!Array.isArray(article.tags)||article.tags.some(t=>!view.data.articleTags.includes(t)))return json({error:'Use only current website-approved tags. Refresh the draft and check tags.'},400);
 const entry={bodyFormat:'text'};
 for(const k of ['id','sport','tag','title','deck','headline','body','link','action','date','publishedTime','tags'])entry[k]=article[k];
 const writes={};
 if(jpeg){
  const photos=typeof jpeg==='string'?{coverPhoto:jpeg}:{coverPhoto:jpeg.wide,coverPortrait:jpeg.tall,coverSource:jpeg.original};
  if(photos.coverSource)entry.coverFrames=JSON.stringify(jpeg.frames);
  for(const [key,jpeg] of Object.entries(photos)){
  if(typeof jpeg!=='string'||jpeg.length>600000)return json({error:'Invalid photo.'},400);
  const raw=Uint8Array.from(atob(jpeg),c=>c.charCodeAt(0));
  if(raw.length<10||raw[0]!==255||raw[1]!==216||raw[2]!==255||raw.at(-2)!==255||raw.at(-1)!==217)return json({error:'Invalid JPEG.'},400);
  const id=random(16);
  writes['photo:'+id]=raw;
  entry[key]=ROUTES+'photo/'+id;
  }
  for(const k of ['coverAlt','coverCreditTitle','coverCreditLink'])entry[k]=article[k]||'';
 }
 if(live)writes['live-story:'+live.event]={id:article.id,revision:live.revision,reportId};
 if(previous)view.data.articles[index]=entry;
 else view.data.articles.unshift(entry);
 const invalid=validate(view.data);
 if(invalid)return json({error:invalid},400);
 const result={id:entry.id,scheduled:!visible(entry),url:PUBLIC_ORIGIN+'/story/'+entry.id};
 if(prev)writes['revision:'+String(view.version%5)]=prev;
 writes.site={...view,version:view.version+1,savedAt:new Date().toISOString()};
 writes[key]=result;
 await store.put(writes);
 return json(result);
}

async function saveBoard(editor,key,{event,update,actor}){
 const {db,ctx}=editor;
 const recent=await db.get('board:'+key)||[];
 if(!update||!Number.isSafeInteger(update.revision)||update.revision<0||event?.key!==key||!['meet','game'].includes(update.mode))return json({error:'Invalid score.'},400);
 if(recent.length&&recent[0].revision!==update.revision)return json({error:'A newer update exists. Reload before saving again.'},409);
 const {date,label,title}=event;
 const {phase,mode,a,b,opponent,result}=update;
 const saved=new Date().toISOString(),revision=update.revision+1;
 const row={revision,saved,actor,payload:JSON.stringify(update)};
 const item={key,date,label,title,phase,mode,saved,...(mode==='game'?{a,b,opponent}:{result})};
 if(update.dual){
  const {bouts,minusA,minusB,breaker}=update.dual;
  // Only completed bout facts go to the public API and live sockets.
  item.dual={minusA,minusB,breaker,bouts:bouts.filter(r=>r.result).map(({weight,name,rival,result,pa,pb})=>({weight,name,rival,result,pa,pb}))};
 }
 await db.put({['board:'+key]:[row,...recent.slice(0,11)],['public-score:'+key]:item});
 const message=JSON.stringify({update:item});
 for(const socket of ctx.getWebSockets()){try{socket.send(message)}catch{}}
 return json({revision,saved});
}

async function publicBoards(db){
 const rows=await db.list({prefix:'public-score:'});
 return [...rows.values()].sort((a,b)=>b.saved.localeCompare(a.saved));
}
