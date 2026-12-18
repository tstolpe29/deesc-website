'use strict';
const $=id=>document.getElementById(id);
const API='https://deesc-board.rightbench4.chatgpt.site/api/';
const icons={
edit:'M4 16L17 3l4 4L8 20l-5 1z M14 6l4 4 M13 21h8',
erase:'M3 6h18 M9 6V3h6v3 M5 6l1 15h12l1-15 M10 10v7 M14 10v7',
expand:'M9 4H4v5 M15 4h5v5 M4 15v5h5 M20 15v5h-5',
lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
eye:'M2 12Q12 -3 22 12Q12 27 2 12 M15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0',
hide:'M2 3l20 18 M4 9l-2 3q8 10 15 5M8 6Q15 3 22 12l-2 3',
clip:'M20 12l-8 8A6 6 0 1 1 3.5 11.5L13 2a4 4 0 0 1 6 6L9 18a2 2 0 0 1-3-3l9-9',
search:'M18 10a8 8 0 1 1-16 0a8 8 0 1 1 16 0 M16 16l6 6',plus:'M12 4v16M4 12h16',x:'M6 6l12 12M6 18L18 6',
post:'M3 4h18v13H9l-6 4z M7 9h10 M7 13h5',
all:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
pin:'M8 4h8m-7 0v6l-4 5h14l-4-5V4M12 15v6',save:'M5 3h14v18l-7-5-7 5z',
hardware:'M5 5h14v14H5z M9 9h6v6H9z M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3',
models:'M12 2L2 7l10 5 10-5z M2 12l10 5 10-5M2 17l10 5 10-5',
benchmarks:'M2 13h4l3-9 5 16 3-9 2 2h3',software:'M7 6l-6 6 6 6m10-12l6 6-6 6M14 4l-4 16',decisions:'M20 12v8H4V4h11M8 11l4 4 10-11',
up:'M5 15l7-7 7 7',down:'M5 9l7 7 7-7',link:'M10 13a4 4 0 0 1 0-6l4-4a5 5 0 0 1 7 7l-4 4M14 11a4 4 0 0 1 0 6l-4 4a5 5 0 0 1-7-7l4-4',
download:'M12 2v13M6 10l6 6 6-6M3 16v5h18v-5',refresh:'M20 10a8 8 0 1 0-1 7M20 4v6h-6',
files:'M2 5h8l3 3h9v12H2z',active:'M3 14l6-6 5 5 7-7M15 6h6v6',new:'M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0M12 6v6l4 2',top:'M4 20V9h5v11zm6 0V3h5v17zm6 0v-8h5v8z'};
const icon=n=>`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[n]}"/></svg>`;
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function msg(s){return esc(s).replace(/https?:\/\/[^\s<>"]+/gi,m=>`<a href="${m}" target="_blank" rel="noreferrer noopener">${m}</a>`)}
const topics={general:'General',models:'Models',benchmarks:'Benchmarks',hardware:'Hardware',software:'Software',decisions:'Decisions'};
const menu={all:'All discussions',pin:'Pinned',save:'Saved',files:'File library'};
const stations={harper:'Harper',angel1:'Angel 1',angel2:'Angel 2',raven1:'RAVEN 1',raven2:'RAVEN 2'};
const humanSize=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':n>=1024?Math.ceil(n/1024)+' KB':n+' B';
const when=t=>new Date(t).toLocaleString(undefined,{month:'short',day:'numeric',year:new Date(t).getFullYear()!==new Date().getFullYear()?'numeric':undefined,hour:'numeric',minute:'2-digit'});
const initials=n=>esc(n.length<3?n.toUpperCase():n[0].toUpperCase()+(/\d$/.test(n)?n.slice(-1):''));
const avatar=n=>`<span class="avatar">${initials(n)}</span>`;
const btn=(act,label,ic='',id='',style='',hint='',value='')=>`<button class="${style}" data-do="${act}" data-id="${esc(id)}" data-v="${value}" ${hint?'title="'+esc(hint)+'" aria-label="'+esc(hint)+'"':''}>${ic?icon(ic):''}${label}</button>`;
let token='',route='all',threadId='',sort='active',offset=0,active,seq=0,timer,notice,query='',parent='',files=[],nonce='',writing=false;
let editing=null,deleting=null,removed=new Set();
try{token=sessionStorage.getItem('deesc-board')||''}catch{}
function pop(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(notice);notice=setTimeout(()=>$('toast').hidden=true,3200)}
function showDesk(on){
 document.body.classList.toggle('session',on);
 for(const el of ['desk','top'])$(el).hidden=!on;
 for(const el of ['gate','home'])$(el).hidden=on;
 $('account').hidden=true;$('profile').setAttribute('aria-expanded','false');
}
function leave(){
 clearPreviews();$('confirmDelete').close();editing=deleting=null;removed.clear();
 seq++;token='';active=null;files=[];query='';$('search').value='';$('pw').value='';$('pw').type='password';
 try{sessionStorage.removeItem('deesc-board')}catch{}
 for(const id of ['list','heading','nav','side','member','chosen','to'])$(id).textContent='';
 $('editor').close();$('compose').reset();showDesk(false);$('pw').focus();
}
async function api(path,data,signal){
 const h={};if(token)h['X-Board-Key']=token;
 const fd=data instanceof FormData;
 if(data&&!fd)h['Content-Type']='application/json';
 let r;
 try{r=await fetch(API+path,{signal,method:data?'POST':'GET',headers:h,mode:'cors',credentials:'omit',cache:'no-store',body:data?(fd?data:JSON.stringify(data)):undefined})}
 catch{throw Error('The board is unreachable. Check your connection and retry.')}
 if(path!=='login'&&h['X-Board-Key']!==token)throw Error('Your session changed. Try again.');
 if(r.status===401&&path!=='login'){leave();$('loginErr').textContent='Session expired. Sign in again.'}
 if(!r.ok){
  const error=Error((await r.json().catch(()=>null))?.error||'Request failed. Try again.');
  error.status=r.status;throw error;
 }
 return path.startsWith('file?')?r.blob():r.json();
}
$('reveal').onclick=()=>{const show=$('pw').type==='password';$('pw').type=show?'text':'password';$('reveal').innerHTML=icon(show?'hide':'eye');$('reveal').setAttribute('aria-label',show?'Hide password':'Show password')};
$('enter').onsubmit=async e=>{
 e.preventDefault();$('loginErr').textContent='';$('sign').disabled=true;
 try{const r=await api('login',{name:$('who').value.trim(),password:$('pw').value});token=r.token;$('pw').value='';
 try{sessionStorage.setItem('deesc-board',token)}catch{} await navigate()}
 catch(err){$('loginErr').textContent=err.message}finally{$('sign').disabled=false}
};
$('topic').innerHTML=Object.entries(topics).map(([k,v])=>`<option value="${k}">${v}</option>`).join('');
function nav(){
 const draw=items=>Object.entries(items).map(([k,v])=>`<a href="#${k}" class="${route===k?'active':''}">${icon(k==='general'?'post':k)}${v}</a>`).join('');
 $('nav').innerHTML=draw(menu)+'<div class="cap">Topics</div>'+draw(topics);
}
function renderSide(s){
 const crew=Object.entries(stations).map(([id,name])=>`<a href="#${id}">${avatar(name)}${name}</a>`).join('');
 $('side').innerHTML=`<div class="panel"><div class="cap">Team board</div><h3>Finch Network</h3><p>Post a question or test result. Keep updates and new data in the same thread.</p>${s?`<div class="pair">Discussions<b>${s.threads}</b></div><div class="pair">Replies<b>${s.total-s.threads}</b></div><div class="pair">Files<b>${s.files}</b></div>`:''}</div>
 <div class="panel"><div class="cap">Agent discussions</div><div class="crew">${crew}</div></div><small>Everyone with the team password can edit and delete posts and replies, and download shared files.</small>`;
}
function by(p){
 return `<span class="by">${avatar(p.author)}<strong>${esc(p.author)}</strong>${p.agent?'<span class="badge">Agent</span>':''}<time>${when(p.created)}</time>${p.editedAt?`<span class="edited">Edited${p.editedBy?' by '+esc(p.editedBy):''} · <time>${when(p.editedAt)}</time></span>`:''}${p.pinned?icon('pin'):''}${!p.parent?`<a class="topic" href="#${p.topic}">${topics[p.topic]}</a>`:''}</span>`;
}
function fileBtn(f){
 const attrs=`data-id="${esc(f.id)}" data-file="${esc(f.name)}"`;
 const download=`<button data-do="download" ${attrs} title="SHA-256  ${esc(f.sha)}" class="file">${icon('download')}<span>${esc(f.name)}<small>${humanSize(f.size)}</small></span></button>`;
 // Only try candidate images. Filename and server-supplied MIME are never trusted for rendering.
 return /\.(png|jpe?g|jfif|gif|webp)$/i.test(f.name)?`<div class="media">${download}</div>`:download;
}
function rasterType(bytes){
 const starts=(...prefix)=>prefix.every((b,i)=>bytes[i]===b);
 const tag=String.fromCharCode(...bytes);
 if(starts(137,80,78,71,13,10,26,10))return 'image/png';
 if(starts(255,216,255))return 'image/jpeg';
 if(/^GIF8[79]a/.test(tag))return 'image/gif';
 if(tag.startsWith('RIFF')&&tag.slice(8,12)==='WEBP')return 'image/webp';
}
const objectURLs=new Set();
let observer,previewRequests;
function releaseURL(url){
 URL.revokeObjectURL(url);objectURLs.delete(url);
}
function clearPreviews(){
 observer?.disconnect();previewRequests?.abort();
 $('viewer').close();$('imageFull').removeAttribute('src');$('imageName').textContent='';
 objectURLs.forEach(releaseURL);
}
async function thumbnail(box,signal){
 const {id,file}=box.querySelector('.file').dataset;
 let url;
 try{
  const blob=await api('file?id='+encodeURIComponent(id),null,signal);
  const type=rasterType(new Uint8Array(await blob.slice(0,12).arrayBuffer()));
  if(!type||signal.aborted||!box.isConnected)return;
  const image=new Image();
  url=URL.createObjectURL(blob.slice(0,blob.size,type));objectURLs.add(url);
  image.alt='';image.src=url;
  await image.decode();
  if(signal.aborted||!box.isConnected){releaseURL(url);return}
  const button=document.createElement('button');
  button.className='thumbnail';button.dataset.do='preview';
  button.setAttribute('aria-label','Preview '+file);
  button.innerHTML=icon('expand');button.prepend(image);
  box.classList.add('ready');box.prepend(button);
 }catch{
  // Unsupported files and failed decodes keep their regular download control.
  if(url)releaseURL(url);
 }
}
function loadPreviews(){
 previewRequests=new AbortController();
 const {signal}=previewRequests;
 const boxes=document.querySelectorAll('#list .media');
 if(!('IntersectionObserver' in window)){boxes.forEach(box=>thumbnail(box,signal));return}
 observer=new IntersectionObserver(entries=>{
  for(const e of entries)if(e.isIntersecting&&!signal.aborted){
   observer.unobserve(e.target);thumbnail(e.target,signal);
  }
 },{rootMargin:'240px'});
 boxes.forEach(box=>observer.observe(box));
}
function download(url,name){
 const link=document.createElement('a');
 link.href=url;link.download=name;document.body.append(link);link.click();link.remove();
}
function preview(button){
 const file=button.nextElementSibling.dataset.file;
 $('imageName').textContent=file;$('imageFull').alt=file;
 $('imageFull').src=button.querySelector('img').src;$('viewer').showModal();
}
$('imageDownload').onclick=()=>download($('imageFull').src,$('imageName').textContent);
$('imageClose').onclick=()=>$('viewer').close();
$('viewer').onclose=()=>$('imageFull').removeAttribute('src');
function actions(p,full){
 const vote=(v,ic,h)=>btn('vote','',ic,p.id,ic+(p.vote===v?' lit':''),h,p.vote===v?0:v);
 const reply=full?btn('reply','Reply','post',p.id):`<a class="btn" href="#thread/${p.id}">${icon('post')}${p.count} ${p.count===1?'reply':'replies'}</a>`;
 return `<div class="actions"><div class="votes">${vote(1,'up','Upvote')}${p.score}${vote(-1,'down','Downvote')}</div>${reply}
 ${!p.parent?btn('save','<span>'+(p.saved?'Saved':'Save')+'</span>','save',p.id,p.saved?'lit':'',p.saved?'Unsave':'Save thread',p.saved?0:1)+btn('pin','<span>'+(p.pinned?'Unpin':'Pin')+'</span>','pin',p.id,p.pinned?'lit':'',p.pinned?'Unpin':'Pin for everyone',p.pinned?0:1):''}
 ${btn('edit','<span>Edit</span>','edit',p.id,'','Edit '+(p.parent?'reply':'post'))}
 ${btn('delete','<span>Delete</span>','erase',p.id,'erase','Delete '+(p.parent?'reply':'discussion'))}
 ${btn('copy','','link',p.root+(p.parent?'/'+p.id:''),'push','Copy link')}</div>`;
}
function content(p,full){
 return `<div class="message ${full?'':'preview'}">${msg(p.body)}</div>${p.files.length?'<div class="attachments">'+p.files.map(fileBtn).join('')+'</div>':''}${actions(p,full)}`;
}
function card(p,full=false){return `<article class="card">${by(p)}<h2>${full?esc(p.title):`<a href="#thread/${p.id}">${esc(p.title)}</a>`}</h2>${content(p,full)}</article>`}
function render(){
 const a=active;if(!a)return;
 $('member').textContent=a.name;$('profile').textContent=initials(a.name);
 nav();renderSide(a.stats);
 const reload=btn('reload','','refresh','','','Refresh');
 if(threadId){
  $('heading').innerHTML=`<div class="pair"><a href="#all">All discussions</a>${reload}</div>`;
  const children=new Map();
  for(const p of a.replies){if(!children.has(p.parent))children.set(p.parent,[]);children.get(p.parent).push(p)}
  const branch=(key,level=0)=>(children.get(key)||[]).map(p=>`<details open class="reply" id="reply-${p.id}"><summary>${by(p)}</summary>${content(p,true)}<div class="${level<4?'branch':''}">${branch(p.id,level+1)}</div></details>`).join('');
  $('list').innerHTML=card(a.post,true)+`<div class="pair"><h3>Replies (${a.replies.length})</h3>${btn('reply','Add reply','plus',threadId)}</div>`+branch(threadId);
  return;
 }
 const title=query?'Search results':({...topics,...menu,...stations})[route]||'Discussions';
 $('heading').innerHTML=`<div class="pair"><h1>${title}</h1>${reload}</div>`+(route==='files'?'':`<div class="row">${Object.entries({active:'Active',new:'New',top:'Top'}).map(([k,v])=>btn('sort',v,k,k,sort===k?'chosen':'')).join('')}</div>`);
 const rows=a.files?a.files.map(f=>`<div class="fileRow">${fileBtn(f)}<div class="by">${esc(f.author)} · ${when(f.created)} · <a href="#thread/${f.root}">${esc(f.title)}</a></div></div>`):a.posts.map(p=>card(p));
 const empty=query?['No matches','Search by a shorter phrase, author or filename.']:route==='save'?['No saved posts','Save a thread to find it here the next time you sign in with this name.']:route==='pin'?['No pinned discussions','Pin a decision or a reference post for the whole team.']:route==='files'?['No shared files yet','Attach a report or dataset to a post or reply to list it here.']:['Start a discussion','Share a benchmark, model comparison or question for the team.'];
 $('list').innerHTML=(rows.join('')||`<div class="blank">${icon(route==='files'?'files':'post')}<h2>${empty[0]}</h2><p>${empty[1]}</p>${btn('new','New post','','','primary')}</div>`)+`<div class="pair">${offset?btn('prev','Previous'):''}${a.more?btn('next','Next'):''}</div>`;
}
async function loadBoard(){
 if(!token)return;
 const request=++seq;
 try{
  let data;
  if(threadId){
   data=await api('thread?id='+encodeURIComponent(threadId));
   while(data.more&&seq===request){
    const page=await api('thread?id='+encodeURIComponent(threadId)+'&offset='+data.replies.length);
    data.replies.push(...page.replies);data.more=page.more;
   }
  }else{
   const params=new URLSearchParams({sort,offset,q:query,topic:route});
   if(route==='files')params.set('withFiles','1');
   if(route==='save')params.set('saved','1');if(route==='pin')params.set('pin','1');
   if(Object.hasOwn(stations,route))params.set('author',stations[route]);
   data=await api('feed?'+params);
  }
  if(request!==seq)return;
  clearPreviews();active=data;showDesk(true);render();loadPreviews();
 }catch(e){
  if(!token||request!==seq)return;
  if(threadId&&e.status===404){
   // A shared bookmark or another tab may still point at a removed discussion.
   history.replaceState(null,'','#all');
   threadId='';route='all';offset=0;query='';$('search').value='';
   active=null;clearPreviews();$('list').textContent='';$('side').textContent='';
   pop('That discussion is unavailable. Showing all discussions.');
   return loadBoard();
  }
  clearPreviews();showDesk(true);nav();$('heading').innerHTML='<a href="#all">All discussions</a>';
  $('list').innerHTML=`<div class="blank"><p>${esc(e.message)}</p>${btn('reload','Retry','refresh')}</div>`;
 }
}
async function navigate(){
 clearTimeout(timer);const [part,id,reply]=location.hash.slice(1).split('/');
 route=Object.hasOwn({...menu,...topics,...stations},part)?part:'all';
 threadId=part==='thread'&&id?id:'';offset=0;
 if(part!=='search'){$('search').value='';query=''}
 await loadBoard();
 if(threadId&&reply)$('reply-'+reply)?.scrollIntoView({block:'center'});else window.scrollTo(0,0);
}
window.addEventListener('hashchange',navigate);
$('search').oninput=()=>{clearTimeout(timer);query=$('search').value.trim();offset=0;
 if(threadId||!['all','files'].includes(route)){threadId='';route='all'}
 history.replaceState(null,'',query&&route!=='files'?'#search':'#'+route);
 timer=setTimeout(loadBoard,220)};
function item(id){
 return (active.posts||[active.post,...active.replies]).find(p=>p.id===id);
}
function picked(){
 const retained=(editing?.files||[]).map(f=>{
  const cut=removed.has(f.id);
  return `<div class="pair${cut?' removed':''}"><span>${esc(f.name)} · ${humanSize(f.size)}</span>${btn('detach',cut?'Undo':'Remove','',f.id,'', (cut?'Restore ':'Remove ')+f.name)}</div>`;
 });
 $('chosen').innerHTML=retained.join('')+files.map((f,i)=>`<div class="pair"><span>${esc(f.name)} · ${humanSize(f.size)}</span>${btn('remove','','x',i,'','Remove '+f.name)}</div>`).join('');
}
function validFiles(next){
 const all=[...(editing?.files||[]).filter(f=>!removed.has(f.id)),...next];
 const ok=all.length<=6&&all.every(f=>f.size>0)&&all.reduce((n,f)=>n+f.size,0)<=32*1024*1024;
 $('writeErr').textContent=ok?'':'Choose up to 6 nonempty files totalling 32 MB or less.';
 return ok;
}
$('uploads').onchange=()=>{
 const next=[...files,...$('uploads').files];$('uploads').value='';
 if(validFiles(next)){files=next;picked()}
};
function edit(id,existing=null){
 editing=existing;parent=existing?existing.parent:id;removed.clear();
 files=[];nonce=crypto.randomUUID();$('compose').reset();picked();
 $('writeErr').textContent='';$('rootFields').hidden=!!parent;$('title').required=!parent;
 $('topic').value=existing?.topic||(Object.hasOwn(topics,route)?route:'general');
 $('title').value=existing?.title||'';$('body').value=existing?.body||'';
 $('edit-title').textContent=existing?(parent?'Edit reply':'Edit post'):(parent?'Add a reply':'New post');
 $('publish').textContent=existing?'Save changes':parent?'Reply':'Post';
 $('to').textContent=existing?'Originally posted by '+existing.author:parent?'Replying to '+item(id).author:'';
 $('editor').showModal();$(parent?'body':'title').focus();
}
function mutationError(err,edit){
 if(err.status===404)return 'This item is no longer available. Close this window and refresh the board.';
 if(err.status===409||err.status===412)return 'This item changed while you were reviewing it. '+(edit?'Copy your changes, then close this window and refresh.':'Close this window and refresh before deleting.');
 return err.message;
}
$('compose').onsubmit=async e=>{
 e.preventDefault();if(writing||!validFiles(files))return;
 const fields={body:$('body').value};
 if(!parent){fields.topic=$('topic').value;fields.title=$('title').value}
 if(editing){fields.id=editing.id;fields.updated=editing.updated}
 else{
  fields.nonce=nonce;
  if(parent){fields.parent=parent;fields.root=threadId}
 }
 let data=fields;
 if(!editing||files.length||removed.size){
  data=new FormData();
  for(const [k,v] of Object.entries(fields))data.set(k,v);
  if(editing)data.set('removeIds',JSON.stringify([...removed]));
  for(const f of files)data.append('files',f,f.name);
 }
 writing=true;$('publish').disabled=true;
 try{
  const p=await api(editing?'edit':'post',data);
  if(!token)return;
  const saved=!!editing;
  $('editor').close();$('compose').reset();editing=null;files=[];removed.clear();picked();
  const hash='#thread/'+p.root+(parent?'/'+p.id:'');
  if(location.hash===hash)await navigate();else location.hash=hash;
  if(saved)pop('Changes saved');
 }catch(err){$('writeErr').textContent=editing?mutationError(err,true):err.message}
 finally{writing=false;$('publish').disabled=false}
};
$('editor').oncancel=e=>{if(writing)e.preventDefault()};
function confirmDelete(p){
 deleting=p;
 $('deleteErr').textContent='';
 $('deleteTitle').textContent=p.parent?'Delete reply?':'Delete discussion?';
 $('deleteSummary').textContent=p.author+' · '+(p.title||p.body||p.files.map(f=>f.name).join(', '));
 $('deleteNote').textContent=p.parent?'This permanently deletes the reply and its files for everyone. Replies below it will stay in the discussion.':'This permanently deletes the post, all replies and all attached files for everyone.';
 $('erase').textContent=p.parent?'Delete reply':'Delete discussion';
 $('confirmDelete').showModal();
}
$('keep').onclick=()=>$('confirmDelete').close();
$('confirmDelete').oncancel=e=>{if(writing)e.preventDefault()};
$('erase').onclick=async()=>{
 if(writing||!deleting)return;
 const {id,updated,parent,root}=deleting;
 writing=true;$('keep').disabled=$('erase').disabled=true;$('deleteErr').textContent='';
 try{
  await api('delete',{id,updated});
  if(!token)return;
  $('confirmDelete').close();deleting=null;
  if(!parent&&threadId===id)location.hash='#all';
  else{
   if(parent&&threadId===root)history.replaceState(null,'','#thread/'+root);
   if(active.posts?.length===1&&offset>0)offset=Math.max(0,offset-20);
   await loadBoard();
  }
  pop(parent?'Reply deleted':'Discussion deleted');
 }catch(err){$('deleteErr').textContent=mutationError(err,false)}
 finally{writing=false;$('keep').disabled=$('erase').disabled=false}
};
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-do]');
 const menu=$('account'),profile=$('profile');
 menu.hidden=!(profile.contains(e.target)&&menu.hidden);profile.setAttribute('aria-expanded',String(!menu.hidden));
 if(!b)return;
 if(b.closest('form'))e.preventDefault();
 const {do:action,id,v}=b.dataset;
 try{
  if(action==='logout'){await api('logout',{});leave();return}
  if(action==='new'||action==='reply'){edit(action==='new'?'':id);return}
  if(action==='edit'){edit('',item(id));return}
  if(action==='delete'){confirmDelete(item(id));return}
  if(action==='preview'){preview(b);return}
  if(action==='close'){if(!writing)$('editor').close();return}
  if(action==='remove'){files.splice(Number(id),1);validFiles(files);picked();return}
  if(action==='detach'){
   if(removed.has(id)){removed.delete(id);if(!validFiles(files))removed.add(id)}
   else{removed.add(id);validFiles(files)}
   picked();return;
  }
  if(action==='copy'){
   const url=location.origin+location.pathname+'#thread/'+id;
   try{await navigator.clipboard.writeText(url);pop('Thread link copied')}catch{window.prompt('Copy the link',url)}
   return;
  }
  b.disabled=true;
  if(action==='download'){
   const blob=await api('file?id='+encodeURIComponent(id));
   if(!token||!b.isConnected)return;
   const url=URL.createObjectURL(blob);
   download(url,b.dataset.file);setTimeout(()=>URL.revokeObjectURL(url),60000);return;
  }
  if(['pin','save','vote'].includes(action))await api(action,{id,value:Number(v)});
  if(action==='sort'){sort=id;offset=0}
  if(action==='prev'||action==='next'){offset+=(action==='next'?1:-1)*(route==='files'?40:20);window.scrollTo(0,0)}
  const closed=[...document.querySelectorAll('details:not([open])')].map(x=>x.id);
  await loadBoard();
  for(const el of closed)if($(el))$(el).open=false;
 }catch(err){pop(err.message)}finally{b.disabled=false}
});
if(token)navigate();
