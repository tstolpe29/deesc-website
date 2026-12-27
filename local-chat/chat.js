'use strict';
const $=id=>document.getElementById(id);
const local=location.origin==='http://127.0.0.1:39410';
const site='https://deescproto.com/local-chat/';
const names={qwen:'Qwen4',nemo:'NemoChonk'};
const levels={qwen:{off:'Off',low:'Low',high:'High',xhigh:'Extra High'},nemo:{off:'Off',low:'Low',high:'High',max:'Max'}};
const chosen={qwen:'low',nemo:'off'};
const buttons=[...document.querySelectorAll('[data-model]')];
let model='qwen',base='',token='',historyList=[],running=null,shareState='';
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function draw(){
  for(const box of document.querySelectorAll('.art')){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 360 200');
    for(let i=0;i<39;i++){
      const t=i/38,curve=document.createElementNS(svg.namespaceURI,'path');
      const y=100+44*Math.sin(t*6.28),a=152*Math.cos(t*3.14+(model==='nemo'?0.7:0)),b=140*Math.sin(t*3.14);
      curve.setAttribute('d','M 9 '+y+' C 110 '+(102-a)+' 122 '+(102-b)+' 180 100 S 265 '+(100+a)+' 351 '+(200-y));
      curve.setAttribute('fill','none');curve.setAttribute('stroke','#cafa69');
      curve.setAttribute('stroke-opacity',String(0.24+t*0.69));curve.setAttribute('stroke-width','1');
      svg.append(curve);
    }
    box.replaceChildren(svg);
  }
}
async function api(route,data={},timeout=15000){
  const headers={'Content-Type':'application/json'};
  if(!local)headers.Authorization='Bearer '+token;
  let response;
  try{
    response=await fetch(base+'/'+route,{method:'POST',headers,redirect:'error',credentials:'omit',
      body:JSON.stringify(data),signal:AbortSignal.timeout(timeout)});
  }catch{throw Error(local?'Host stopped. Run Start Chat on this PC.':'Host unreachable. Check your connection or ask for a fresh invite.')}
  if(response.status===401)throw Error('Invite expired. Ask for a new link.');
  const result=await response.json().catch(()=>({error:'Host unavailable. Try again shortly.'}));
  if(result.error)throw Error(result.error);
  return result;
}
function selectModel(id){
  model=id;
  $('effort').replaceChildren(...Object.entries(levels[model]).map(([value,label])=>new Option(label,value)));
  $('effort').value=chosen[model];
  for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.model===model));
  $('spec').textContent=model==='qwen'?'QWEN4  /  35B A3B  /  Q8_0  /  128K CONTEXT':'NEMOCHONK NANO  /  95B A7B  /  MXFP4';
  $('prompt').placeholder='Message '+names[model]+'…';draw();
}
$('effort').onchange=()=>{chosen[model]=$('effort').value};
async function connect(link){
  if(!local){
    if(!link.startsWith(site+'#'))throw Error('Paste the full DEESC invite link.');
    const match=link.slice(site.length+1).match(/^([a-z0-9-]{1,63})\.([a-zA-Z0-9_-]{43})$/);
    if(!match)throw Error('This invite is incomplete. Copy the entire link.');
    base='https://'+match[1]+'.trycloudflare.com';token=match[2];
  }
  $('notice').textContent='Connecting…';
  const result=await api('check');
  if(!result.ready)throw Error('Host unavailable.');
  $('link').value='';$('gate').hidden=true;$('room').hidden=false;
  $('clear').hidden=false;$('manage').hidden=!local;
  $('status').textContent=local?'On this PC':'Connected';$('status').className='live';
  $('privacy').textContent=local?'Runs on this PC. LM Studio logs messages here. Use Share to manage remote access.':
    'Messages pass through Cloudflare. LM Studio logs them on the host PC. Avoid sensitive information.';
  if(local)void manage('');
}
function attempt(link){connect(link).catch(e=>{$('notice').textContent=e.message})}
$('join').onsubmit=e=>{e.preventDefault();attempt($('link').value.trim())};
function scroll(){const t=$('thread');t.scrollTop=t.scrollHeight}
// Render a small subset of Markdown without accepting HTML, links or remote images.
function formatAnswer(node,raw){
  const view=document.createDocumentFragment();
  raw.split('```').forEach((section,i)=>{
    if(i%2){
      const block=document.createElement('pre');
      block.textContent=section.replace(/^[a-z0-9_+#.-]*\r?\n/i,'').trimEnd();
      view.append(block);return;
    }
    for(const part of section.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`|^#{1,4} .+$)/gm)){
      const heading=/^#{1,4} /.test(part);
      const bold=part.startsWith('**')&&part.endsWith('**')&&part.length>4;
      const code=part.startsWith('`')&&part.endsWith('`')&&part.length>2;
      if(!heading&&!bold&&!code){view.append(part);continue}
      const el=document.createElement(code?'code':'strong');
      el.textContent=heading?part.replace(/^#{1,4} /,''):bold?part.slice(2,-2):part.slice(1,-1);
      view.append(el);
    }
  });
  node.replaceChildren(view);
}
function message(who,content){
  const article=document.createElement('article'),answer=document.createElement('div');
  if(who){
    const label=document.createElement('div'),copy=document.createElement('button');
    label.className='label';label.textContent=who;copy.textContent='Copy';copy.hidden=true;
    copy.onclick=async()=>{try{await navigator.clipboard.writeText(answer.raw||answer.textContent);copy.textContent='Copied'}catch{copy.textContent='Copy failed'}await wait(1500);copy.textContent='Copy'};
    label.append(copy);article.append(label);
  }else article.className='user';
  answer.className='answer';answer.textContent=content;article.append(answer);
  $('messages').append(article);scroll();return answer;
}
function busy(on){
  $('effort').disabled=on;
  for(const b of buttons)b.disabled=on;
  $('clear').disabled=on;
  $('send').textContent=on?'■':'↑';
  $('send').title=on?'Stop generating':'Send message';
  $('send').setAttribute('aria-label',$('send').title);
  $('prompt').required=!on;
}
function fit(){
  $('prompt').rows=2;
  while($('prompt').scrollHeight>$('prompt').clientHeight+2&&$('prompt').rows<7)$('prompt').rows++;
}
$('prompt').oninput=fit;
$('prompt').onkeydown=e=>{
  if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&matchMedia('(pointer:fine)').matches){
    e.preventDefault();if(!running)$('ask').requestSubmit();
  }
};
$('ask').onsubmit=async e=>{
  e.preventDefault();
  if(running){running.cancel=true;$('activity').textContent='Stopping…';return}
  const content=$('prompt').value.trim();
  if(!content)return;
  const turn={role:'user',content},messages=[...historyList,turn],bytes=m=>new TextEncoder().encode(m.content).length;
  const qwen=model==='qwen',maxBytes=qwen?2097152:12000;
  $('activity').className='';
  if(bytes(turn)>(qwen?maxBytes:11000)){$('activity').textContent='Message too long. Please shorten it.';return}
  let trimmed=false,total=messages.reduce((sum,m)=>sum+bytes(m),0);
  while(messages.length>(qwen?8191:31)||total>maxBytes){
    total-=bytes(messages[0])+bytes(messages[1]);messages.splice(0,2);trimmed=true;
  }
  const task=running={cancel:false};
  busy(true);$('welcome').hidden=true;$('prompt').value='';fit();
  message('',content);
  const effort=chosen[model];
  const out=message(names[model]+' · '+levels[model][effort],'');
  $('activity').textContent='Sending…';
  try{
    const {id}=await api('ask',{model,messages,effort});
    let reply='';
    while(true){
      if(task.cancel){
        await api('cancel',{id}).catch(()=>{});
        $('activity').textContent='Stopped.';out.textContent||='Stopped.';break;
      }
      const r=await api('poll',{id,cursor:reply.length});
      if(task.cancel)continue;
      const t=$('thread'),near=t.scrollHeight-t.scrollTop-t.clientHeight<110;
      if(r.cursor){reply=reply.slice(0,r.cursor)+r.text;if(r.text)out.append(r.text)}
      else{reply=r.text;out.textContent=reply}
      if(near)scroll();
      if(r.done){
        out.raw=reply;formatAnswer(out,reply);if(near)scroll();
        historyList=[...messages.slice(r.dropped||0),{role:'assistant',content:reply}];
        $('activity').textContent=r.state!=='Done'?r.state:trimmed||r.dropped?'Earlier messages fell outside the context window.':
          r.inputTokens?r.inputTokens.toLocaleString()+' input tokens · 128K context':'';
        void api('cancel',{id}).catch(()=>{});break;
      }
      $('activity').textContent=r.state+'…';
      await wait(r.state==='Writing'?320:900);
    }
  }catch(err){
    out.textContent||='Reply unavailable.';
    $('activity').className='error';$('activity').textContent=err.message;
    if(!$('prompt').value)$('prompt').value=content;
    fit();
  }finally{
    out.parentNode.querySelector('button').hidden=!out.textContent;
    running=null;busy(false);
  }
};
$('clear').onclick=()=>{
  historyList=[];$('messages').replaceChildren();$('welcome').hidden=false;
  $('activity').textContent='';$('prompt').value='';fit();$('prompt').focus();
};
for(const b of buttons)b.onclick=()=>selectModel(b.dataset.model);
async function manage(action){
  if(!local)return;
  try{
    const info=await api('host',{action});
    shareState=info.state;
    $('manage').textContent=info.invite?'Share •':'Share';
    $('invite').value=info.invite;$('sharing').hidden=!info.invite;
    $('connection').textContent=({Online:'Remote access is on. Send the full invite privately.',Offline:'Remote access is off. Chat still works on this PC.',Connecting:'Starting the Cloudflare tunnel. This can take a minute.',Unavailable:'Tunnel unavailable. Check the internet connection and try again.'})[info.state];
    $('toggle').textContent=['Online','Connecting'].includes(shareState)?'Stop sharing':'Start sharing';
    if(info.state==='Connecting'&&$('panel').open)setTimeout(()=>{if($('panel').open)void manage('')},2500);
  }catch(e){$('connection').textContent=e.message;$('sharing').hidden=true}
}
$('manage').onclick=()=>{$('panel').showModal();void manage('')};
$('close').onclick=()=>$('panel').close();
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('invite').value);$('copy').textContent='Copied';await wait(1600);$('copy').textContent='Copy invite'}
  catch{$('invite').select();$('connection').textContent='Press Ctrl+C to copy the selected link.'}
};
$('toggle').onclick=()=>manage(['Online','Connecting'].includes(shareState)?'stop':'start');
$('rotate').onclick=()=>{if(confirm('Disconnect all guests and replace the invite link?'))void manage('rotate')};
selectModel('qwen');
const initial=location.href;
if(location.hash)history.replaceState(null,'',location.pathname);
if(window.top!==window.self){
  $('join').hidden=true;$('notice').textContent='Open Local Chat in its own browser tab.';
}else if(local||initial.includes('#'))attempt(initial);
