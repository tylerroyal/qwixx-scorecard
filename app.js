import {COLORS,initial,values,lastMark,count,points,totals,closedCount,canMark,mark,closeOther,penalty,validState} from './game.js';
const $=id=>document.getElementById(id);
const BUILD=2;
const STORAGE='qwixx-digital-sheet-v1';
const PREFERENCES='qwixx-digital-settings-v1';
const APP_URL=new URL('./',location.href).href;
const iOS=/iPhone|iPad|iPod/i.test(navigator.userAgent||'')||(/Mac/i.test(navigator.platform||'')&&navigator.maxTouchPoints>1);
let state=initial(),history=[],deferredInstall=null,message='',previousFocus=null;
let haptics=true,canSave=true,registration=null,latestBuild=null,checkingUpdate=false,lastCheck=0,updateMessage='';
try {
  const saved=JSON.parse(localStorage.getItem(STORAGE)||'null');
  if(saved&&validState(saved.state)){
    state=saved.state;
    history=Array.isArray(saved.history)?saved.history.filter(validState).slice(-128):[];
  }
}catch{canSave=false}
try{const stored=JSON.parse(localStorage.getItem(PREFERENCES)||'null');if(typeof stored?.haptics==='boolean')haptics=stored.haptics;}catch{}
const nativeMark=()=>haptics&&iOS&&typeof navigator.vibrate!=='function';
const lockSVG=closed=>closed?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/><path d="m9 15 2 2 4-4"/></svg>':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0"/></svg>';
function save(){
  try{localStorage.setItem(STORAGE,JSON.stringify({state,history}));canSave=true;return true;}
  catch{canSave=false;return false;}
}
function buzz(type='mark'){
  if(!haptics)return;
  try{navigator.vibrate?.(type==='lock'?[35,40,35]:type==='penalty'?[30,25,40]:30)}catch{}
}
// iOS Safari does not expose navigator.vibrate. Real switch taps provide the
// same native mark feedback used in the Music Bingo companion.
function markControl({cls,data,label,content,checked,enabled}){
  if(nativeMark()){
    return '<label class="'+cls+' native-mark" '+data+' data-disabled="'+!enabled+'">'+content+
      '<input class="native-mark-input" type="checkbox" switch aria-label="'+label+'" '+(checked?'checked ':'')+(enabled?'':'disabled')+'></label>';
  }
  return '<button class="'+cls+'" '+data+' aria-label="'+label+'" '+(enabled?'':'disabled')+'>'+content+'</button>';
}
function render(){
  $('board').innerHTML=COLORS.map((color,r)=>{
    const row=state.rows[r];
    const tiles=values(r).map((value,i)=>{
      const selected=row.marks.includes(i);
      const kind=selected?'marked':i<=lastMark(row)?'skipped':row.closed?'closed':i===10&&row.marks.length<5?'waiting':'';
      const title=selected?'marked':kind==='skipped'?'skipped':row.closed?'row closed':i===10&&row.marks.length<5?'five prior marks needed':'available';
      return markControl({cls:'tile '+kind+(i===10?' terminal':''),data:'data-row="'+r+'" data-number="'+i+'"',label:color.name+' '+value+', '+title,content:'<span>'+value+'</span>',checked:selected,enabled:canMark(state,r,i)});
    }).join('');
    const lockLabel=row.closed==='self'?'Mine':row.closed==='other'?'Other':'Close';
    return '<div class="row '+color.id+'" role="group" aria-label="'+color.name+' row"><div class="row-label"><span class="symbol" aria-hidden="true">'+color.symbol+'</span><span>'+color.name+'</span></div>'+tiles+
      '<button class="row-lock '+(row.closed||'')+'" data-close="'+r+'" aria-label="'+(row.closed?(row.closed==='self'?color.name+' locked by you':color.name+' locked by another player'):'Close '+color.name+' because another player locked it')+'" '+(row.closed||state.penalties>=4?'disabled':'')+'>'+lockSVG(!!row.closed)+'<span>'+lockLabel+'</span></button>'+
      '<div class="row-score" aria-label="'+color.name+' '+points(row)+' points">'+points(row)+'<small>'+count(row)+' marks</small></div></div>';
  }).join('');
  $('penalty-list').innerHTML=Array.from({length:4},(_,i)=>markControl({
    cls:'penalty '+(i<state.penalties?'marked':''),data:'data-penalty="'+i+'"',label:i<state.penalties?'Penalty '+(i+1)+' recorded':'Record penalty '+(i+1),content:'<span>'+(i<state.penalties?'×':'−5')+'</span>',checked:i<state.penalties,enabled:i===state.penalties
  })).join('');
  $('total').textContent=totals(state);
  $('undo').disabled=history.length===0;
  const closed=closedCount(state),end=state.penalties===4||closed>=2;
  $('status-main').classList.toggle('ending',end||!canSave);
  $('status-main').textContent=!canSave?'Progress not saved':state.penalties===4?'Game over · 4 penalties':closed>=2?'End condition met · '+closed+' locks':closed===1?'1 of 2 rows closed':history.length?'Game in progress':'Ready to play';
  $('status-detail').textContent=!canSave?'Keep this tab open; storage is unavailable.':state.penalties===4?'Final score recorded.':closed>=2?'Finish any simultaneous marks.':message||'Tap a number after a roll.';
}
function commit(next,notification,type='mark'){
  if(!next)return false;
  history.push(state);if(history.length>128)history.shift();
  state=next;message=notification||'';save();render();buzz(type);return true;
}
function chooseTile(tile){
  const r=Number(tile.dataset.row),i=Number(tile.dataset.number);
  return commit(mark(state,r,i),i===10?COLORS[r].name+' row locked!':COLORS[r].name+' '+values(r)[i]+' marked.',i===10?'lock':'mark');
}
$('board').addEventListener('click',e=>{
  const tile=e.target.closest('[data-number]');
  if(tile){
    if(!tile.classList.contains('native-mark'))chooseTile(tile);
    return;
  }
  const button=e.target.closest('[data-close]');
  if(button&&!button.disabled){
    const r=Number(button.dataset.close);
    openDialog('Close '+COLORS[r].name+'?', '<p>Choose this only if someone else has locked this color after everyone has finished marking for the roll. Your existing points stay, but you do not earn the extra lock mark.</p>',[
      ['Cancel',closeDialog,''],['Close row',()=>{closeDialog();commit(closeOther(state,r),COLORS[r].name+' closed by another player.','lock');},'primary']
    ]);
  }
});
$('board').addEventListener('change',e=>{
  const input=e.target,tile=input.closest('[data-number]');
  if(!tile||!input.matches('.native-mark-input')||!input.checked)return;
  if(!chooseTile(tile))input.checked=false;
});
function choosePenalty(tile){
  return Number(tile.dataset.penalty)===state.penalties&&commit(penalty(state),'Penalty recorded (−5).','penalty');
}
$('penalty-list').addEventListener('click',e=>{
  const tile=e.target.closest('[data-penalty]');
  if(tile&&!tile.classList.contains('native-mark'))choosePenalty(tile);
});
$('penalty-list').addEventListener('change',e=>{
  const input=e.target,tile=input.closest('[data-penalty]');
  if(tile&&input.matches('.native-mark-input')&&input.checked&&!choosePenalty(tile))input.checked=false;
});
$('undo').addEventListener('click',()=>{
  if(!history.length)return;
  state=history.pop();message='Last action undone.';save();render();buzz();
});
$('new-game').addEventListener('click',()=>{
  openDialog('Start a new game?', '<p>Your current marks, penalties, and undo history will be cleared.</p>',[
    ['Cancel',closeDialog,''],['New game',()=>{closeDialog();state=initial();history=[];message='';save();render();buzz();},'danger']
  ]);
});
function closeDialog(){
  $('modal').hidden=true;
  if(previousFocus?.isConnected)previousFocus.focus();
  previousFocus=null;
}
function openDialog(title,html,actions){
  if($('modal').hidden)previousFocus=document.activeElement;
  $('dialog-title').textContent=title;$('dialog-body').innerHTML=html;
  const wrap=$('dialog-actions');wrap.replaceChildren();
  for(const [label,action,cls] of actions){
    const b=document.createElement('button');b.textContent=label;b.className=cls;b.addEventListener('click',action);wrap.append(b);
  }
  $('modal').hidden=false;
  wrap.firstElementChild?.focus();
}
$('modal').addEventListener('click',e=>{if(e.target===$('modal'))closeDialog();});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!$('modal').hidden)closeDialog();
  if(e.key==='Tab'&&!$('modal').hidden){
    const list=[...$('modal').querySelectorAll('button,a[href],input')].filter(el=>!el.disabled&&!el.hidden);
    if(e.shiftKey&&document.activeElement===list[0]){e.preventDefault();list.at(-1)?.focus();}
    else if(!e.shiftKey&&document.activeElement===list.at(-1)){e.preventDefault();list[0]?.focus();}
  }
});
const guideBody='<ul><li>Tap numbers from left to right. Skipped numbers cannot be marked later.</li><li>Mark five numbers before the final number becomes available. Marking the last number locks the row and adds one extra scoring mark.</li><li>If an opponent locks a color, tap its lock control after simultaneous marking is finished.</li><li>Tap a penalty box only when you finish your own turn without marking anything. Four penalties or two locked colors ends the game.</li></ul><p>Dice and turn legality are managed at the table. Row symbols identify colors even without color vision.</p><small>Unofficial companion · <a href="https://gamewright.com/pdfs/Rules/QwixxTM-RULES.pdf" target="_blank" rel="noopener">Official rules</a></small>';
function standalone(){return window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;}
function buildString(n){return String(n).padStart(3,'0')}
function syncUpdateUI(){
  const newer=Number.isInteger(latestBuild)&&latestBuild>BUILD;
  $('options').classList.toggle('update-available',newer);
  $('options').setAttribute('aria-label',newer?'App options, update available':'App options');
  $('build-number').textContent='B'+buildString(BUILD);
  $('build-number').title='Build '+buildString(BUILD)+(newer?' · update available':'');
  const b=$('check-update');
  if(b){b.textContent=newer?'Install build '+buildString(latestBuild):'Check for updates';b.disabled=checkingUpdate;}
  if($('update-status'))$('update-status').textContent=updateMessage;
}
function statusUpdate(text){updateMessage=text;syncUpdateUI()}
async function checkVersion(manual=false){
  if(checkingUpdate||(!manual&&Date.now()-lastCheck<60000))return;
  if(navigator.onLine===false){if(manual)statusUpdate('You’re offline. Connect to update.');return;}
  checkingUpdate=true;lastCheck=Date.now();
  if(manual)updateMessage='Checking for a newer build…';
  syncUpdateUI();
  try{
    const endpoint=new URL('version.json',APP_URL);endpoint.searchParams.set('_',String(Date.now()));
    const response=await fetch(endpoint,{cache:'no-store'});
    if(!response.ok)throw Error('Version unavailable');
    const info=await response.json();
    if(!Number.isInteger(info.build))throw Error('Invalid build');
    latestBuild=info.build;
    if(latestBuild>BUILD){updateMessage='Build '+buildString(latestBuild)+' is available.';}
    else if(manual)updateMessage='You’re up to date.';
  }catch{if(manual)updateMessage='Couldn’t check for updates. Try again online.';}
  finally{checkingUpdate=false;syncUpdateUI();}
  if(manual&&latestBuild>BUILD)await installUpdate();
}
async function installUpdate(){
  if(checkingUpdate)return;
  if(navigator.onLine===false){statusUpdate('Connect to the internet to update.');return;}
  if(!save()){statusUpdate('Progress could not be saved. Resolve storage before updating.');render();return;}
  checkingUpdate=true;statusUpdate('Loading the newest build…');
  try{if(registration)await Promise.race([registration.update(),new Promise(resolve=>setTimeout(resolve,2000))]);}catch{}
  const url=new URL(APP_URL);url.searchParams.set('refresh',String(Date.now()));location.replace(url.href);
}
function showOptions(){
  openDialog('App options',
    '<p><strong>Build '+buildString(BUILD)+'</strong> · Scorecard progress stays on this device.</p><div class="option-menu">'+
    '<button id="menu-share">Share scorecard</button><button id="menu-install" '+(standalone()?'hidden':'')+'>Install app</button>'+
    '<button id="check-update">Check for updates</button><button id="menu-rules">How to play</button></div>'+
    '<p id="update-status" role="status" aria-live="polite"></p><p id="storage-status" '+(canSave?'hidden':'')+'>Storage is unavailable. Don’t close this game.</p>'+
    '<label class="setting-toggle"><input id="haptics" type="checkbox" '+(haptics?'checked':'')+'> Haptic feedback when marking</label>',
    [['Done',closeDialog,'primary']]);
  $('menu-share').addEventListener('click',shareApp);
  $('menu-install').addEventListener('click',installApp);
  $('menu-rules').addEventListener('click',()=>openDialog('How to play',guideBody,[['Back',showOptions,''],['Done',closeDialog,'primary']]));
  $('check-update').addEventListener('click',()=>latestBuild>BUILD?installUpdate():checkVersion(true));
  $('haptics').addEventListener('change',e=>{
    haptics=e.target.checked;
    try{localStorage.setItem(PREFERENCES,JSON.stringify({haptics}));}catch{}
    render();if(haptics)buzz();
  });
  syncUpdateUI();
}
async function shareApp(){
  try{
    if(navigator.share){await navigator.share({title:'Qwixx Scorecard',url:APP_URL});return;}
    if(navigator.clipboard){await navigator.clipboard.writeText(APP_URL);message='Scorecard link copied.';render();statusUpdate('Scorecard link copied.');return;}
  }catch(e){if(e.name==='AbortError')return;}
  openDialog('Share scorecard','<p>Copy this link so each player can open their own scorecard.</p><p><a href="'+APP_URL+'">'+APP_URL+'</a></p>',[['Back',showOptions,''],['Done',closeDialog,'primary']]);
}
async function installApp(){
  if(deferredInstall){
    try{await deferredInstall.prompt();await deferredInstall.userChoice;}catch{}
    deferredInstall=null;return;
  }
  openDialog('Install Qwixx Scorecard',
    '<p><strong>iPhone or iPad:</strong> open this page in Safari. Tap Share, choose Add to Home Screen, turn on Open as Web App if shown, then tap Add.</p><p><strong>Android:</strong> use the browser menu and select Install app or Add to Home screen.</p><p>Open it online once before playing offline. The app uses landscape by default.</p>',
    [['Back',showOptions,''],['Done',closeDialog,'primary']]);
}
$('share').addEventListener('click',shareApp);
$('options').addEventListener('click',showOptions);
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e;});
window.addEventListener('appinstalled',()=>{deferredInstall=null;if($('menu-install'))$('menu-install').hidden=true;});
if('serviceWorker' in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(r=>{registration=r;}).catch(()=>{}));}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')checkVersion();});
window.addEventListener('online',()=>checkVersion());
save();render();syncUpdateUI();checkVersion();
