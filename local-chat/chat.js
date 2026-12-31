'use strict';

const $ = id => document.getElementById(id);
const local = location.origin === 'http://127.0.0.1:39410';
const site = 'https://deescproto.com/local-chat/';
const startParams = new URLSearchParams(location.search);
const authySetup = local && startParams.get('setup') === 'authy';
const authyVerify = local && startParams.get('verify') === 'authy';
const openAccessOnStart = local && (startParams.has('access') || authySetup || authyVerify);
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const dateLabel = time => new Date(time).toLocaleString([], {month:'short', day:'numeric', hour:'numeric', minute:'2-digit'});
let base = local ? location.origin : '';
let role = '', token = '', expiresAt = 0, remembered = false, connecting = false;
let sessionTimer, shareTimer, shareState = '', enrollPending = false, qrLoad;
let presenceTimer, presenceVersion = 0;
let catalog = new Map(), model = '', choices = new Map(), historyList = [], running = null;
let sourceImage = '', imageTask = 0, imageMode = false;
const modelPickers = {standard: $('standardModels'), modified: $('modifiedModels')};

async function deviceRecord(action, record) {
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open('deesc-local-chat', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('connection');
    req.onsuccess = () => resolve(req.result);
    req.onerror = req.onblocked = () => reject(Error('Device storage unavailable.'));
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('connection', action === 'get' ? 'readonly' : 'readwrite');
      const store = tx.objectStore('connection');
      const req = action === 'save' ? store.put(record, 'host') : action === 'forget' ? store.delete('host') : store.get('host');
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = tx.onabort = () => reject(Error('Could not access device storage.'));
    });
  } finally { db.close(); }
}
async function rememberSession() {
  const key = await crypto.subtle.generateKey({name:'AES-GCM', length:256}, false, ['encrypt','decrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const content = JSON.stringify({token, expiresAt});
  const data = await crypto.subtle.encrypt({name:'AES-GCM', iv}, key, new TextEncoder().encode(content));
  await deviceRecord('save', {version:2, key, iv, data});
  remembered = true;
}
async function restoreSession() {
  const saved = await deviceRecord('get');
  if (!saved) return false;
  if (saved.version === 2) {
    const bytes = await crypto.subtle.decrypt({name:'AES-GCM', iv:saved.iv}, saved.key, saved.data);
    const session = JSON.parse(new TextDecoder().decode(bytes));
    if (typeof session.token === 'string' && session.token && Number.isFinite(session.expiresAt) && session.expiresAt > Date.now()) {
      token = session.token; expiresAt = session.expiresAt; remembered = true; return true;
    }
  }
  await deviceRecord('forget');
  return false;
}
async function discover() {
  if (local) return location.origin;
  const path = new URL('endpoint.json', site);
  path.searchParams.set('v', Date.now());
  const reply = await fetch(path, {credentials:'omit', cache:'no-store', redirect:'error', signal:AbortSignal.timeout(12000)});
  if (!reply.ok) throw Error('Remote access is offline. Try again when the host is online.');
  const pointer = await reply.json();
  const registry = 'https://raw.githubusercontent.com/tstolpe29/deesc-website/chat-endpoint/endpoint.json';
  if (pointer.directory !== registry) throw Error('The host directory is unavailable.');
  const contents = new URL('https://api.github.com/repos/tstolpe29/deesc-website/contents/endpoint.json');
  contents.searchParams.set('ref','chat-endpoint');
  contents.searchParams.set('t',Date.now());
  const options = {credentials:'omit', cache:'no-store', redirect:'error'};
  let record;
  try {
    const live = await fetch(contents,{...options, headers:{Accept:'application/vnd.github.raw+json'}, signal:AbortSignal.timeout(8000)});
    if (!live.ok) throw Error('Directory lookup failed.');
    record = await live.json();
  } catch {
    const fallback = await fetch(registry+'?t='+Date.now(), {...options, signal:AbortSignal.timeout(10000)});
    if (!fallback.ok) throw Error('The host directory is unavailable.');
    record = await fallback.json();
  }
  const route = record?.endpoint;
  if (typeof route !== 'string' || !/^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.trycloudflare\.com$/.test(route)) {
    throw Error('Remote access is offline. Try again when the host is online.');
  }
  return route;
}
async function sendRequest(route, data, timeout) {
  const headers = {'Content-Type':'application/json'};
  if (!local && token && route !== 'redeem' && route !== 'owner-login') headers.Authorization = 'Bearer ' + token;
  return fetch(base + '/' + route, {method:'POST', headers, credentials:'omit', cache:'no-store', redirect:'error',
    body:JSON.stringify(data), signal:AbortSignal.timeout(timeout)});
}
async function api(route, data = {}, timeout = 20000) {
  const requestToken = token;
  if (!base) base = await discover();
  let response;
  try { response = await sendRequest(route, data, timeout); } catch {}
  if (!local && (!response || [502,503,504,530].includes(response.status))) {
    const old = base;
    try { base = await discover(); } catch {}
    if (base !== old && ['check','models','poll'].includes(route)) {
      try { response = await sendRequest(route, data, timeout); } catch {}
    }
  }
  if (!response) throw Error(local ? 'Host unavailable. Run Start Chat on this PC.' : 'Host unavailable. Check your connection and try again.');
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.error) {
    if (response.status === 401 && token && token === requestToken && !['redeem','owner-login','host'].includes(route)) {
      await clearSession('Your session ended. Enter a code to sign in again.');
    }
    throw Error(result.error || (response.status === 429 ? 'Too many attempts. Try again later.' : 'Host unavailable. Please try again.'));
  }
  return result;
}
async function refreshPresence() {
  clearTimeout(presenceTimer);
  const version = ++presenceVersion;
  const display = $('onlineCount');
  if (!role || document.hidden) { display.hidden = true; return; }
  try {
    const {onlineCount} = await api('check', {presence:true}, 8000);
    if (version !== presenceVersion) return;
    display.hidden = !Number.isSafeInteger(onlineCount);
    if (!display.hidden) display.textContent = onlineCount === 1 ? '1 user online' : onlineCount + ' users online';
  } catch {
    if (version === presenceVersion) display.hidden = true;
  }
  if (version === presenceVersion) presenceTimer = setTimeout(refreshPresence, 15000);
}
document.onvisibilitychange = refreshPresence;
function clearPhoto() {
  imageTask++; sourceImage = '';
  $('sourceImage').value = ''; $('imageNote').textContent = ''; $('removeImage').hidden = true;
  if (!running) $('send').disabled = !catalog.has(model);
}
function resetChat() {
  historyList = [];
  $('messages').replaceChildren(); $('welcome').hidden = false;
  $('activity').textContent = ''; $('prompt').value = ''; clearPhoto(); imageMode = false; updateComposer(); fit();
}
async function clearSession(message = '') {
  clearTimeout(sessionTimer); clearTimeout(shareTimer);
  const wasSaved = remembered;
  token = ''; role = ''; expiresAt = 0; remembered = false;
  void refreshPresence();
  if (running) running.cancel = true;
  if ($('panel').open) $('panel').close();
  if ($('devicePanel').open) $('devicePanel').close();
  clearEnrollment(); clearIssued(); $('codeList').replaceChildren();
  $('device').hidden = $('manage').hidden = $('clear').hidden = $('room').hidden = true;
  $('gate').hidden = false; $('status').textContent = 'Private chat'; $('status').className = '';
  $('forget').hidden = $('retry').hidden = !local;
  $('notice').textContent = message;
  resetChat();
  if (wasSaved) await deviceRecord('forget').catch(() => { $('notice').textContent = 'Clear DEESC site data to forget this device.'; });
}
function draw() {
  for (const box of document.querySelectorAll('.art')) {
    if (box.hasChildNodes()) continue;
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 360 200');
    for (let i = 0; i < 39; i++) {
      const t = i / 38, curve = document.createElementNS(svg.namespaceURI,'path');
      const y = 100+44*Math.sin(t*6.28), a=152*Math.cos(t*3.14), b=140*Math.sin(t*3.14);
      curve.setAttribute('d','M 9 '+y+' C 110 '+(102-a)+' 122 '+(102-b)+' 180 100 S 265 '+(100+a)+' 351 '+(200-y));
      curve.setAttribute('fill','none'); curve.setAttribute('stroke','#cafa69');
      curve.setAttribute('stroke-opacity',String(.24+t*.69)); curve.setAttribute('stroke-width','1');
      svg.append(curve);
    }
    box.append(svg);
  }
}
function imageModel() {
  return catalog.get('qwen-image-2.1-turbo-uncensored') || [...catalog.values()].find(item => item.kind === 'image');
}
function updateComposer() {
  const selected = catalog.get(model);
  const useImage = imageMode || selected?.kind === 'image';
  $('createImage').hidden = !selected || selected.kind === 'image' || !imageModel();
  $('createImage').setAttribute('aria-pressed',String(imageMode));
  $('effortWrap').hidden = useImage || Object.keys(selected?.levels || {}).length < 2;
  $('imageTools').hidden = !useImage;
  $('prompt').placeholder = useImage ? 'Describe an image or a photo edit…' :
    selected ? 'Message '+selected.name+'…' : 'Waiting for a model…';
  if (!running) {
    $('send').setAttribute('aria-label', useImage ? 'Generate image' : 'Send message');
    $('send').title = $('send').getAttribute('aria-label');
  }
}
function selectModel(id) {
  model = id;
  const item = catalog.get(id);
  for (const [group, picker] of Object.entries(modelPickers)) {
    picker.value = item && (item.group || 'modified') === group ? id : '';
  }
  const image = item?.kind === 'image';
  const levels = Object.entries(item?.levels || {});
  $('effort').replaceChildren(...levels.map(([value, label]) => new Option(label, value)));
  const choice = choices.get(id);
  $('effort').value = levels.some(([key]) => key === choice) ? choice : (item?.defaultEffort || levels[0]?.[0] || '');
  imageMode = false; clearPhoto(); updateComposer();
  $('spec').textContent = item ? [item.quant, item.context ? Number(item.context).toLocaleString()+' token context' : '', image ? 'Image generation & editing' : ''].filter(Boolean).join('  /  ') : '';
  $('send').disabled = $('prompt').disabled = !item;
}
$('effort').onchange = () => choices.set(model, $('effort').value);
for (const picker of Object.values(modelPickers)) {
  picker.onchange = () => selectModel(picker.value);
}
$('createImage').onclick = () => {
  imageMode = !imageMode;
  if (!imageMode) clearPhoto();
  updateComposer(); $('prompt').focus();
};
async function enter() {
  const state = await api('check');
  if (!state.ready) throw Error('The host is starting. Please try again.');
  role = local ? 'local' : state.role;
  if (!local) {
    if (!['owner','guest'].includes(role) || !Number.isFinite(state.expiresAt)) throw Error('Sign in again to continue.');
    expiresAt = state.expiresAt;
    clearTimeout(sessionTimer);
    sessionTimer = setTimeout(() => void clearSession('Your session ended. Sign in again.'), Math.max(0,expiresAt-Date.now()));
  }
  $('gate').hidden = true; $('room').hidden = false;
  $('clear').hidden = false; $('device').hidden = local;
  $('manage').hidden = !['owner','local'].includes(role);
  $('status').textContent = local ? 'On this PC' : 'Connected'; $('status').className = 'live';
  void refreshPresence();
  $('privacy').textContent = local ? 'Runs on this PC.' : 'Cloudflare carries remote traffic. LM Studio can log chats on the host PC.';
  $('accessCode').value = ''; $('activity').textContent = 'Finding models…';
  if (openAccessOnStart && !$('panel').open) openPanel(true);
  await refreshModels();
}
async function refreshModels() {
  try {
    const result = await api('models', {}, 30000);
    if (!role) return;
    catalog = new Map(result.models.map(item => [item.id, item]));
    for (const [group, picker] of Object.entries(modelPickers)) {
      const items = result.models.filter(item => (item.group || 'modified') === group);
      const placeholder = new Option(items.length ? 'Choose a model…' : 'No models available', '');
      placeholder.disabled = true;
      picker.replaceChildren(placeholder, ...items.map(item => new Option(item.name, item.id)));
      picker.disabled = !!running || !items.length;
    }
    const preferred = catalog.has(model) ? model : (catalog.has('qwen') ? 'qwen' : result.models[0]?.id || '');
    selectModel(preferred);
    $('activity').textContent = catalog.size ? '' : 'No matching models are available. Check LM Studio and refresh.';
  } catch (e) {
    if (!role) return;
    catalog.clear();
    for (const picker of Object.values(modelPickers)) {
      picker.replaceChildren(new Option('Models unavailable', ''));
      picker.disabled = true;
    }
    selectModel(''); $('activity').textContent = e.message;
    const retry = document.createElement('button'); retry.textContent = 'Refresh models'; retry.onclick = () => { retry.remove(); void refreshModels(); };
    $('activity').append(' ', retry);
  }
}
async function authenticate(resume = false) {
  if (connecting) return;
  connecting = true;
  const submit = $('join').querySelector('button');
  submit.disabled = true; $('notice').textContent = 'Connecting…';
  try {
    base = await discover();
    if (!local && !resume) {
      const code = $('accessCode').value.trim();
      if (!/^[0-9]{6}$/.test(code)) throw Error('Enter all six digits.');
      const kind = document.querySelector('input[name=kind]:checked').value;
      const grant = await api(kind === 'owner' ? 'owner-login' : 'redeem', {code});
      if (typeof grant.token !== 'string' || !grant.token) throw Error('Could not sign in. Please try again.');
      token = grant.token; expiresAt = grant.expiresAt;
    }
    await enter();
    if (!local && !resume && role) {
      try {
        if ($('remember').checked) await rememberSession();
        else { await deviceRecord('forget'); remembered = false; }
      } catch { $('activity').textContent = 'Connected for this session. Device storage is unavailable.'; }
    }
    $('notice').textContent = '';
  } catch (e) {
    $('notice').textContent = e.message;
    $('retry').hidden = !(local || remembered); $('forget').hidden = !remembered;
  } finally { connecting = false; submit.disabled = false; }
}
$('join').onsubmit = e => { e.preventDefault(); void authenticate(); };
$('method').onchange = () => {
  const host = document.querySelector('input[name=kind]:checked').value === 'owner';
  $('help').textContent = host ? 'Enter the current DEESC code from Authy.' : 'Enter the six-digit code from your host.';
  $('ravenSetup').hidden = !host || local;
  $('accessCode').value = ''; $('accessCode').focus(); $('notice').textContent = '';
};
$('retry').onclick = () => authenticate(true);
$('device').onclick = () => {
  $('saveDevice').hidden = remembered;
  $('deviceInfo').textContent = (remembered ? 'This device stays signed in until ' : 'This session ends ') + dateLabel(expiresAt) + '.';
  $('devicePanel').showModal();
};
$('dismiss').onclick = () => $('devicePanel').close();
$('saveDevice').onclick = async () => {
  try { await rememberSession(); $('saveDevice').hidden = true; $('deviceInfo').textContent = 'Remembered until '+dateLabel(expiresAt)+'.'; }
  catch { $('deviceInfo').textContent = 'Device storage unavailable.'; }
};
$('forget').onclick = $('signOut').onclick = async () => {
  const logout = token ? api('logout', {}).catch(() => {}) : Promise.resolve();
  await clearSession('Signed out on this device.'); await logout;
};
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

function busy(on) {
  for (const picker of Object.values(modelPickers)) picker.disabled = on || picker.options.length < 2;
  $('effort').disabled = $('clear').disabled = $('sourceImage').disabled = $('removeImage').disabled = $('createImage').disabled = on;
  for (const action of $('messages').querySelectorAll('.turnAction')) action.disabled = on;
  $('send').textContent = on ? '■' : '↑';
  $('send').setAttribute('aria-label', on ? 'Stop generating' : 'Send message');
  $('send').title = $('send').getAttribute('aria-label'); $('prompt').required = !on;
  if (!on) updateComposer();
}
function fit() {
  const input = $('prompt'); input.rows=2;
  if (!input.offsetWidth) return;
  while (input.scrollHeight > input.clientHeight+2 && input.rows<7) input.rows++;
}
$('prompt').oninput = fit;
$('prompt').onkeydown = e => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) {
    e.preventDefault(); if (!running) $('ask').requestSubmit();
  }
};
function readData(blob) {
  return new Promise((resolve,reject) => {
    const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(Error('Could not read that photo.'));
    reader.readAsDataURL(blob);
  });
}
async function detectPhotoType(file) {
  const bytes = new Uint8Array(await file.slice(0,12).arrayBuffer());
  const header = String.fromCharCode(...bytes);
  if (header.startsWith('\xff\xd8\xff')) return 'image/jpeg';
  if (header.startsWith('\x89PNG\r\n\x1a\n')) return 'image/png';
  if (header.startsWith('RIFF') && header.slice(8,12) === 'WEBP') return 'image/webp';
  throw Error('Choose a JPEG, PNG or WebP photo.');
}
$('sourceImage').onchange = async () => {
  const file = $('sourceImage').files[0]; clearPhoto();
  if (!file) return;
  const id = imageTask;
  try {
    if (file.size > 32*1024*1024) throw Error('Choose a photo smaller than 32 MB.');
    $('imageNote').textContent = 'Preparing photo…'; $('send').disabled = true;
    const type = await detectPhotoType(file);
    let blob = file.type === type ? file : file.slice(0,file.size,type);
    if (file.size > 2800000) {
      const img = await createImageBitmap(blob);
      try {
        const ratio = Math.min(1,1536/Math.max(img.width,img.height));
        const canvas = document.createElement('canvas');
        canvas.width=Math.max(1,Math.round(img.width*ratio)); canvas.height=Math.max(1,Math.round(img.height*ratio));
        const ctx=canvas.getContext('2d'); ctx.fillStyle='#fff'; ctx.fillRect(0,0,canvas.width,canvas.height); ctx.drawImage(img,0,0,canvas.width,canvas.height);
        blob = await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.83));
        if (!blob || blob.size>2800000) throw Error('Choose a smaller photo.');
      } finally { img.close(); }
    }
    const image = await readData(blob);
    if (id !== imageTask) return;
    sourceImage = image; $('imageNote').textContent = file.name; $('removeImage').hidden=false;
  } catch (e) { if(id===imageTask) $('imageNote').textContent=e.message; }
  finally { if(id===imageTask) $('send').disabled=false; }
};
$('removeImage').onclick = () => { clearPhoto(); $('send').disabled=false; };
function requestsPicture(text) {
  const request = text.trim().toLowerCase().replace(/[’‘]/g,"'")
    .replace(/^(?:please[,\s]+)?(?:(?:could|can|would|will) you\s+|i(?: want|'d like| would like) you to\s+)?(?:please[,\s]+)?/, '')
    .replace(/^i(?: want|'d like| would like| need) (?:to see )?/, 'make ');
  const command = /^(draw|sketch|paint|illustrate|generate|create|make|render|design|give|show)\s+(.+)/s.exec(request);
  if (!command) return false;
  const object = command[2].replace(/^me\s+/, '');
  // Keep requests about artistic techniques, prompts, links and software in the chat model.
  const requestedObject = object.split(/\s+(?:of|showing|depicting)\s+/,1)[0];
  if (/\b(?:prompt|caption|description|tutorial|instructions?|guide|code|script|function|app|tool|generator|algorithm|link|url|plan|list|ideas?|comparison|analogy|conclusions?|cards?|numbers?|ascii|svg|html|mermaid)\b/.test(requestedObject)) return false;
  if (/\b(?:using|in|with)\s+(?:python|javascript|css|html|svg|markdown|ascii|mermaid)\b/.test(object)) return false;
  if (/^(?:how|why|what|whether|the (?:steps|process)|up\b)/.test(object)) return false;
  if (/^(?:draw|sketch|paint|illustrate)$/.test(command[1])) return true;
  const subject = /\b(?:image|photo(?:graph)?|picture|illustration|painting|drawing|portrait|poster|wallpaper|artwork|thumbnail|logo|sketch|rendering|selfie|meme|cartoon|comic|sticker)\b/.exec(object);
  if (!subject || object.slice(0,subject.index).trim().split(/\s+/).length > 8) return false;
  if (/\b(?:prompt|text|code|using|that|how|for|from|of|to|with)\b/.test(object.slice(0,subject.index))) return false;
  return !/^\s+(?:(?:generation|editing|processing|classification)\s+)?(?:prompts?|models?|apps?|tools?|captions?|descriptions?|websites?|scripts?|datasets?|classifiers?|loaders?|links?|urls?)\b/.test(object.slice(subject.index + subject[0].length));
}
function showGenerated(node, url, description) {
  if (typeof url!=='string' || !/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=\r\n]+$/.test(url)) throw Error('The image could not be displayed.');
  const img=document.createElement('img'); img.alt='Generated image: '+description; img.className='generated'; img.src=url;
  const save=document.createElement('a'); save.href=url; save.download='deesc-image.'+(url.startsWith('data:image/jpeg')?'jpg':url.startsWith('data:image/webp')?'webp':'png');
  save.textContent='Save image'; save.className='download';
  const edit=document.createElement('button'); edit.type='button'; edit.className='turnAction'; edit.textContent='Edit image';
  edit.onclick=()=>{
    if (running) return;
    clearPhoto(); imageMode=catalog.get(model)?.kind!=='image'; sourceImage=url;
    $('imageNote').textContent='Generated image attached'; $('removeImage').hidden=false;
    updateComposer(); $('prompt').focus();
  };
  const actions=document.createElement('div'); actions.className='imageActions'; actions.append(save,edit);
  node.replaceChildren(img,actions);
}
$('ask').onsubmit = async e => {
  e.preventDefault();
  if (running) {running.cancel=true; $('activity').textContent='Stopping…'; return;}
  const content=$('prompt').value.trim();
  if (!content || !catalog.has(model) || $('send').disabled) return;
  await sendTurn(content, imageMode || catalog.get(model).kind==='image' || requestsPicture(content));
};
async function sendTurn(content, wantsImage, fromComposer=true) {
  if (running) return;
  const item=wantsImage ? imageModel() : catalog.get(model);
  if (!item) { $('activity').className='error'; $('activity').textContent='Qwen Image is unavailable on the host.'; return; }
  const isImage=item.kind==='image';
  const bytes=m=>new TextEncoder().encode(m.content).length;
  const turn={role:'user',content};
  const maxBytes=item.maxInputBytes || (model==='qwen'?2097152:12000);
  const maxMessages=item.maxMessages || (model==='qwen'?8191:31);
  if (isImage ? content.length>4000 : bytes(turn)>maxBytes) { $('activity').textContent='Message too long. Please shorten it.'; return; }
  const messages=isImage?[turn]:[...historyList,turn];
  let total=messages.reduce((sum,m)=>sum+bytes(m),0),trimmed=false;
  while (!isImage && messages.length>1 && (messages.length>maxMessages || total>maxBytes)) {
    total-=bytes(messages[0])+bytes(messages[1]); messages.splice(0,2); trimmed=true;
  }
  const task=running={cancel:false}, effort=isImage ? 'off' : $('effort').value || item.defaultEffort || 'off';
  const sendData={model:item.id,messages,effort};
  if (isImage && fromComposer && sourceImage) sendData.image=sourceImage;
  busy(true); $('welcome').hidden=true; if (fromComposer) $('prompt').value=''; fit(); $('activity').className='';
  message('',content);
  const label=item.levels?.[effort];
  const out=message(item.name+(label && Object.keys(item.levels).length>1?' · '+label:''),'');
  $('activity').textContent='Sending…';
  try {
    const {id}=await api('ask',sendData,45000);
    let reply='';
    while (true) {
      if (task.cancel) {
        if (role) await api('cancel',{id}).catch(()=>{});
        $('activity').textContent='Stopped.'; out.textContent||='Stopped.'; break;
      }
      const r=await api('poll',{id,cursor:reply.length},45000);
      if (task.cancel) continue;
      const t=$('thread'),near=t.scrollHeight-t.scrollTop-t.clientHeight<110;
      if (r.cursor) { reply=reply.slice(0,r.cursor)+(r.text||''); if (r.text) out.append(r.text); }
      else { reply=r.text||''; out.textContent=reply; }
      if (near) scroll();
      if (r.done) {
        if (r.error) throw Error(r.error);
        if (r.image) {
          showGenerated(out,r.image,content);
          if (fromComposer) { clearPhoto(); imageMode=false; }
        } else if (isImage) {
          throw Error('The renderer returned no image. Try again.');
        } else {
          out.raw=reply; formatAnswer(out,reply);
          if(reply) historyList=[...messages.slice(r.dropped||0),{role:'assistant',content:reply}];
          if (imageModel() && /!\[[^\]]*\]\(\s*https?:\/\//i.test(reply)) {
            const render=document.createElement('button'); render.type='button'; render.className='turnAction';
            render.textContent='Render my prompt'; render.onclick=()=>void sendTurn(content,true,false);
            out.parentNode.querySelector('.label').append(render);
          }
        }
        if (near) scroll();
        $('activity').textContent=r.state!=='Done'?r.state:trimmed||r.dropped?'Earlier messages fell outside the context window.':
          r.inputTokens?r.inputTokens.toLocaleString()+' input tokens':'';
        void api('cancel',{id}).catch(()=>{}); break;
      }
      $('activity').textContent=(r.state||'Working')+'…';
      await wait(r.state==='Writing'?320:900);
    }
  } catch (err) {
    out.textContent||='Reply unavailable.'; $('activity').className='error'; $('activity').textContent=err.message;
    if (fromComposer && role && !$('prompt').value) $('prompt').value=content;
    fit();
  } finally {
    out.parentNode.querySelector('button').hidden=isImage || Boolean(out.querySelector('img')) || !out.textContent;
    running=null; busy(false);
  }
}
$('clear').onclick=()=>{resetChat(); $('prompt').focus();};

function clearEnrollment() {
  enrollPending=false;
  $('enrollment').hidden=true; $('manualKey').textContent=''; $('verifyCode').value='';
  const canvas=$('qrCanvas'); canvas.width=canvas.height=1;
  $('enrollment').querySelector('details').open=false;
}
function clearIssued() {
  $('issued').hidden=true; $('newCode').textContent=''; delete $('issued').dataset.id;
}
async function loadQR() {
  if (window.qrcode) return;
  if (!qrLoad) qrLoad=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='./qr.js?v=codes1'; script.onload=resolve;
    script.onerror=()=>{qrLoad=null; reject(Error('Use the setup key below to add the account in Authy.'));};
    document.head.append(script);
  });
  return qrLoad;
}
async function showQR(uri) {
  await loadQR();
  if (!enrollPending) return;
  const code=qrcode(0,'M'); code.addData(uri); code.make();
  const size=code.getModuleCount(), cell=5, border=4;
  const canvas=$('qrCanvas'); canvas.width=canvas.height=(size+2*border)*cell;
  const ctx=canvas.getContext('2d'); ctx.fillStyle='#fff'; ctx.fillRect(0,0,canvas.width,canvas.height); ctx.fillStyle='#000';
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) if(code.isDark(y,x)) ctx.fillRect((x+border)*cell,(y+border)*cell,cell,cell);
  canvas.hidden=false;
}
async function copyValue(button,value) {
  try {
    await navigator.clipboard.writeText(value);
    const old=button.textContent; button.textContent='Copied';
    setTimeout(()=>{if(button.textContent==='Copied')button.textContent=old;},1400);
  } catch { $('adminNotice').textContent='Select and copy the displayed value.'; }
}
let panelVersion=0, statusPollBusy=false;
function paintAccess(info) {
  if (!$('panel').open) return;
  const grants=info.codes || [];
  const rows=grants.map(grant=>{
    const li=document.createElement('li'), description=document.createElement('div');
    const name=document.createElement('strong'), details=document.createElement('span');
    name.textContent=grant.label || 'Guest code';
    details.textContent='Expires '+dateLabel(grant.expiresAt);
    const revoke=document.createElement('button'); revoke.textContent='Revoke'; revoke.setAttribute('aria-label','Revoke '+name.textContent);
    revoke.onclick=()=>void hostAction('revoke',{id:grant.id},revoke);
    description.append(name,details); li.append(description,revoke); return li;
  });
  if (!rows.length) {
    const empty=document.createElement('li'); empty.className='empty'; empty.textContent='No active guest codes.'; rows.push(empty);
  }
  $('codeList').replaceChildren(...rows);
  shareState=info.state;
  $('authSettings').hidden=$('serverSettings').hidden=!local;
  $('totpStatus').textContent=info.totpEnabled?'Authy is connected.':'Use the DEESC Chat / Raven1 host entry in Authy. If you haven’t added it yet, scan the setup QR.';
  if (info.totpEnabled) clearEnrollment();
  $('begin').hidden=info.totpEnabled || enrollPending;
  $('confirmTotp').hidden=!local || info.totpEnabled;
  $('connection').textContent=({Online:'Online',Connecting:'Connecting…',Offline:'Offline',Unavailable:'Connection unavailable'})[shareState] || shareState || '';
  $('toggle').textContent=['Connecting','Online'].includes(shareState)?'Stop sharing':'Start sharing';
  clearTimeout(shareTimer);
  shareTimer=setTimeout(()=>{if ($('panel').open&&!statusPollBusy) void hostAction('status');},shareState==='Connecting'?3000:30000);
}
async function openPanel(fromAddress = false) {
  clearIssued(); $('adminNotice').textContent=''; $('totpMessage').textContent='';
  $('panel').showModal();
  await hostAction('status');
  if (!fromAddress || !$('panel').open || !(authyVerify || authySetup)) return;
  $('authSettings').scrollIntoView({block:'nearest'});
  if (authySetup && !$('begin').hidden) await hostAction('totp-begin',{},$('begin'));
  if (!$('confirmTotp').hidden) $('verifyCode').focus({preventScroll:false});
}
async function hostAction(action, params={}, button) {
  if (!['local','owner'].includes(role)) return;
  if (action==='status' && statusPollBusy) return;
  const request=++panelVersion;
  statusPollBusy=true; if (button) button.disabled=true;
  try {
    const info=await api('host',{action,...params});
    if (!$('panel').open || !role || request!==panelVersion) return;
    if (action==='issue' && typeof info.code==='string') {
      $('newCode').textContent=info.code; $('issued').hidden=false;
      $('adminNotice').textContent='Copy this code now. It expires '+dateLabel(info.expiresAt)+'.';
      $('issued').dataset.id=info.id || '';
    } else if (action==='revoke') {
      clearIssued(); $('adminNotice').textContent='Code revoked.';
    } else if (action==='totp-begin') {
      if (!local || !info.otpUri?.startsWith('otpauth://totp/') || !info.secret) throw Error('Could not prepare the Authy setup key.');
      enrollPending=true; $('adminNotice').textContent=''; $('totpMessage').textContent=''; $('enrollment').hidden=false;
      $('manualKey').textContent=info.secret; $('qrCanvas').hidden=true;
      try { await showQR(info.otpUri); }
      catch { $('enrollment').querySelector('details').open=true; }
    } else if (action==='totp-confirm') {
      clearEnrollment(); $('totpMessage').textContent='Verified. Use the next code that appears in Authy to sign in on the public page.';
    }
    paintAccess(info);
  } catch(e) {
    if ($('panel').open) {
      if (action.startsWith('totp-')) {
        $('totpMessage').textContent=/start.*setup|no pending|expired/i.test(e.message) ? 'Select Show setup QR, add the account to Authy and enter its code here.' : e.message;
        if (/start.*setup|no pending|expired/i.test(e.message)) { clearEnrollment(); $('begin').hidden=false; }
      } else $('adminNotice').textContent=e.message;
    }
  }
  finally { if(request===panelVersion) statusPollBusy=false; if(button) button.disabled=false; }
}
$('manage').onclick=()=>void openPanel();
$('close').onclick=()=>$('panel').close();
$('panel').addEventListener('close',()=>{clearTimeout(shareTimer); panelVersion++; statusPollBusy=false; clearIssued(); clearEnrollment();});
$('copySite').onclick=()=>copyValue($('copySite'),site);
$('copyCode').onclick=()=>copyValue($('copyCode'),$('newCode').textContent);
$('issue').onsubmit=e=>{e.preventDefault(); void hostAction('issue',{hours:Number($('duration').value)},e.submitter);};
$('toggle').onclick=()=>hostAction(['Connecting','Online'].includes(shareState)?'stop':'start',{},$('toggle'));
$('begin').onclick=()=>hostAction('totp-begin',{},$('begin'));
$('confirmTotp').onsubmit=e=>{e.preventDefault(); void hostAction('totp-confirm',{code:$('verifyCode').value},e.submitter);};
if (location.hash) history.replaceState(null,'',location.pathname+location.search);
draw();
if (window.top!==window.self) {
  $('join').hidden=true; $('method').hidden=true; $('notice').textContent='Open Local Chat in its own browser tab.';
} else if (local) {
  $('join').hidden=true; $('method').hidden=true; $('remember').parentElement.hidden=true; $('help').textContent='Connecting to the host…';
  void authenticate(true);
} else {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).catch(()=>{});
  (async()=>{
    try { if (await restoreSession()) await authenticate(true); }
    catch { $('remember').checked=false; $('notice').textContent='Device storage unavailable. You can still sign in.'; }
  })();
}
