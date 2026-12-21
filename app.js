import {COLORS,MODES,POWERS,initial,migrate,modeInfo,modeOf,powerOf,layout,lastMark,rawCount,count,scoreCount,points,extraPoints,totals,closedCount,lockNeed,isTerminal,lockStatus,pending,repeatable,canMark,mark,closeOther,penalty,canBonusMark,bonusMark,canSwap,luckyRows,luckyMark,resolveBonus} from './game.js?v=4';
const $=id=>document.getElementById(id);
const BUILD=4;
const STORAGE='qwixx-digital-sheet-v1';
const PREFERENCES='qwixx-digital-settings-v1';
const APP_URL=new URL('./',location.href).href;
const iOS=/iPhone|iPad|iPod/i.test(navigator.userAgent||'')||(/Mac/i.test(navigator.platform||'')&&navigator.maxTouchPoints>1);
let state=initial(),history=[],deferredInstall=null,message='',previousFocus=null,selectedSwap=null;
let haptics=true,canSave=true,registration=null,latestBuild=null,checkingUpdate=false,lastCheck=0,updateMessage='';
try {
  const saved=JSON.parse(localStorage.getItem(STORAGE)||'null');
  if(saved&&migrate(saved.state)){
    state=migrate(saved.state);
    history=Array.isArray(saved.history)?saved.history.map(migrate).filter(Boolean).slice(-128):[];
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
const tagLabels={step:'★',bonus:'✦',mult:'×2',two:'+2',all:'+4',double:'2×',plus:'+13',free:'0−'};
const tagTitle={step:'Step bonus',bonus:'Triggers bonus chain',mult:'Counts twice',two:'Two marks in least-marked row',all:'One mark in each row',double:'Double lowest row',plus:'Add 13 points',free:'No penalty deductions'};
function render(){
  const mode=modeOf(state),data=layout(state),task=pending(state);
  document.querySelector('.surface').classList.toggle('long-board',mode==='longo');
  document.querySelector('.surface').classList.toggle('mixed-board',mode==='mix-color');
  $('board').classList.toggle('big-board',mode==='big');
  $('subtitle').textContent=modeInfo(mode).name+(modeInfo(mode).sheets?' · Sheet '+state.sheet:'')+(powerOf(state).id!=='none'?' · '+powerOf(state).name:'');
  const rows=COLORS.map((color,r)=>{
    const row=state.rows[r],status=lockStatus(state,r);
    const tiles=data.rows[r].map((cell,i)=>{
      const selected=row.marks.includes(i),canRepeat=repeatable(state,r,i)&&canMark(state,r,i),terminal=isTerminal(state,i);
      const enabled=canMark(state,r,i)&&(!selectedSwap||cell.value===selectedSwap.target);
      const kind=selected?'marked':row.closed?'closed':i<=lastMark(row)&&!enabled?'skipped':terminal&&!status.ready?'waiting':'';
      const tag=cell.tag?'<small class="tile-tag">'+(tagLabels[cell.tag]||cell.tag)+'</small>':'';
      const double=row.doubles.includes(i)?'<small class="tile-tag doubled">×2</small>':canRepeat?'<small class="tile-tag repeat-tag">+1</small>':'';
      const symbol=mode==='mix-color'?'<small class="tile-symbol">'+COLORS[cell.color].symbol+'</small>':'';
      const hint=terminal&&!selected&&!row.closed?'<small class="lock-hint">'+status.label+'</small>':'';
      const title=canRepeat?'mark again':selected?'marked':kind==='skipped'?'skipped':row.closed?'row closed':terminal?status.label:'available';
      return markControl({cls:'tile color-'+COLORS[cell.color].id+' '+kind+(terminal?' terminal':'')+(terminal&&status.ready&&!row.closed?' ready-terminal':'')+(cell.tag?' tagged tag-'+cell.tag:'')+(canRepeat?' repeatable':'')+(selectedSwap&&enabled?' swap-target':''),
        data:'data-row="'+r+'" data-number="'+i+'"',label:COLORS[cell.color].name+' '+cell.value+', '+title+(cell.tag?', '+(tagTitle[cell.tag]||'chain '+cell.tag):''),content:symbol+'<span>'+cell.value+'</span>'+tag+double+hint,checked:selected&&!canRepeat,enabled});
    }).join('');
    const lockLabel=row.closed==='self'?'Mine':row.closed==='other'?'Other':'Close';
    return '<div class="row '+color.id+'" role="group" aria-label="'+color.name+' row"><div class="row-label"><span class="symbol" aria-hidden="true">'+color.symbol+'</span><span>'+color.name+'</span></div>'+tiles+
      '<button class="row-lock '+(row.closed||'')+'" data-close="'+r+'" aria-label="'+(row.closed?(row.closed==='self'?color.name+' locked by you':color.name+' locked by another player'):'Close '+color.name+' because another player locked it')+'" '+(row.closed||state.penalties>=4||task?'disabled':'')+'>'+lockSVG(!!row.closed)+'<span>'+lockLabel+'</span></button>'+
      '<div class="row-score" aria-label="'+color.name+' '+points(state,r)+' points">'+points(state,r)+'<small>'+scoreCount(state,r)+' marks</small></div></div>';
  });
  function bonusStrip(b){
    const marks=state.bonusRows[b],last=Math.max(-1,...marks);
    return '<div class="row bonus-row bonus-'+b+'" role="group" aria-label="Shared bonus row"><div class="row-label">Shared<br>bonus</div>'+data.rows[b*2].map((cell,i)=>{
      const selected=marks.includes(i),enabled=canBonusMark(state,b,i);
      return markControl({cls:'tile bonus-tile '+(selected?'marked':i<=last?'skipped':enabled?'':'waiting'),data:'data-bonus="'+b+'" data-index="'+i+'"',label:'Shared '+cell.value+(selected?', marked':''),content:'<span>'+cell.value+'</span>',checked:selected,enabled});
    }).join('')+'<div class="row-label bonus-count">+'+marks.length+'</div><div class="row-label">each</div></div>';
  }
  $('board').innerHTML=mode==='big'?[rows[0],bonusStrip(0),rows[1],rows[2],bonusStrip(1),rows[3]].join(''):rows.join('');
  $('penalty-head-detail').textContent=state.earned.includes('free')?'No deductions':'−5 each';
  $('penalty-list').innerHTML=Array.from({length:4},(_,i)=>markControl({
    cls:'penalty '+(i<state.penalties?'marked':''),data:'data-penalty="'+i+'"',label:i<state.penalties?'Penalty '+(i+1)+' recorded':'Record penalty '+(i+1),content:'<span>'+(i<state.penalties?'×':state.earned.includes('free')?'0':'−5')+'</span>',checked:i<state.penalties,enabled:i===state.penalties&&!task
  })).join('');
  const bar=$('variant-bar');let barHTML='';
  if(mode==='steps')barHTML='<span>★ Steps</span><strong>'+data.steps.filter(([r,i])=>state.rows[r].marks.includes(i)).length+'/11 · +'+extraPoints(state)+' pts</strong>';
  if(mode==='bonus-chain')barHTML='<span>Next bonuses</span><div class="bonus-sequence">'+data.bonusSequence.map((r,i)=>'<span class="sequence-token color-'+COLORS[r].id+' '+(i<state.bonusCursor||state.rows[r].closed?'used':'')+'" title="'+COLORS[r].name+'">'+COLORS[r].symbol+'</span>').join('')+'</div>';
  if(mode==='bonus-pair')barHTML='<span>Rewards</span><div class="reward-list">'+['two','all','double','plus','free'].map(tag=>{
    let n=0;for(let r=0;r<4;r++)for(const i of state.rows[r].marks)if(data.rows[r][i].tag===tag)n++;
    return '<span class="reward '+(state.earned.includes(tag)?'earned':'')+'" title="'+tagTitle[tag]+'">'+tagLabels[tag]+' <small>'+n+'/2</small></span>';
  }).join('')+'</div><strong>+'+extraPoints(state)+' pts</strong>'+(task?'<button data-pending>Choose row</button>':'');
  if(mode==='exchange')barHTML='<span>White swap</span><div class="swap-list">'+data.swaps.map(([a,b],i)=>'<button data-swap="'+i+'" class="swap '+(selectedSwap?.index===i?'selected':'')+' '+(state.swaps.includes(i)?'used':'')+'" '+(canSwap(state,i)?'':'disabled')+'>'+a+'↔'+b+'</button>').join('')+'</div>'+(selectedSwap?'<button data-cancel-swap>Cancel</button>':'');
  if(mode==='longo')barHTML='<span>Lucky numbers</span><strong>'+data.lucky.join(' · ')+'</strong><button data-lucky '+(luckyRows(state).length&&!task?'':'disabled')+'>Use lucky number</button>';
  bar.hidden=!barHTML;bar.innerHTML=barHTML;
  $('total').textContent=totals(state);
  $('undo').disabled=history.length===0;
  const closed=closedCount(state),end=state.penalties===4||closed>=2;
  $('status-main').classList.toggle('ending',end||!canSave);
  $('status-main').textContent=!canSave?'Progress not saved':state.penalties===4?'Game over · 4 penalties':closed>=2?'End condition met · '+closed+' locks':task?'Choose reward row':closed===1?'1 of 2 rows closed':history.length?'Game in progress':'Ready to play';
  $('status-detail').textContent=!canSave?'Keep this tab open; storage is unavailable.':task?'Resolve your earned reward.':selectedSwap?'Tap an available '+selectedSwap.target+' to use the swap.':state.penalties===4?'Final score recorded.':closed>=2?'Finish any simultaneous marks.':message||'Tap a number after a roll.';
}
function commit(next,notification,type='mark'){
  if(!next)return false;
  history.push(state);if(history.length>128)history.shift();
  state=next;selectedSwap=null;message=notification||'';save();render();buzz(type);if(pending(state))showPending();return true;
}
function chooseTile(tile){
  if(tile.dataset.bonus!==undefined)return commit(bonusMark(state,Number(tile.dataset.bonus),Number(tile.dataset.index)),'Shared bonus marked.');
  const r=Number(tile.dataset.row),i=Number(tile.dataset.number),cell=layout(state).rows[r][i];
  const next=mark(state,r,i,selectedSwap);
  return commit(next,isTerminal(state,i)?COLORS[r].name+' row locked!'+(modeOf(state)==='mix-color'?' Remove '+COLORS[cell.color].name+' die.':''):COLORS[cell.color].name+' '+cell.value+' marked.',isTerminal(state,i)?'lock':'mark');
}
$('board').addEventListener('click',e=>{
  const tile=e.target.closest('[data-number],[data-bonus]');
  if(tile){
    if(!tile.classList.contains('native-mark'))chooseTile(tile);
    return;
  }
  const button=e.target.closest('[data-close]');
  if(button&&!button.disabled){
    const r=Number(button.dataset.close),rowColor=COLORS[layout(state).rows[r].at(-1).color].name;
    openDialog('Close '+COLORS[r].name+'?', '<p>Only close this row after another player locks its terminal color ('+rowColor+') and everyone has finished marking for the roll. Your existing points stay, without the extra lock mark.</p>',[
      ['Cancel',closeDialog,''],['Close row',()=>{closeDialog();commit(closeOther(state,r),COLORS[r].name+' closed by another player.','lock');},'primary']
    ]);
  }
});
$('board').addEventListener('change',e=>{
  const input=e.target,tile=input.closest('[data-number],[data-bonus]');
  if(!tile||!input.matches('.native-mark-input')||!input.checked)return;
  if(!chooseTile(tile))input.checked=false;
});
function showPending(){
  const task=pending(state);if(!task)return;
  openDialog('Choose bonus row','<p>You earned two extra marks. Choose one tied least-marked row.</p>',task.rows.map(r=>[COLORS[r].name,()=>{
    const next=resolveBonus(state,r);if(!next)return;state=next;message='Reward applied.';save();closeDialog();render();buzz();if(pending(state))showPending();
  },'primary']).concat([['Undo move',()=>{closeDialog();undoMove();},'']]));
}
$('variant-bar').addEventListener('click',e=>{
  const button=e.target.closest('button');if(!button||button.disabled)return;
  if(button.hasAttribute('data-pending')){showPending();return;}
  if(button.hasAttribute('data-cancel-swap')){selectedSwap=null;render();return;}
  if(button.hasAttribute('data-swap')){
    const index=Number(button.dataset.swap);if(!canSwap(state,index))return;
    const [a,b]=layout(state).swaps[index];
    const choices=[[a,b],[b,a]].filter(([,target])=>layout(state).rows.some((row,r)=>row.some((cell,i)=>cell.value===target&&canMark(state,r,i))));
    openDialog('Swap white dice sum','<p>Choose the direction that matches the announced white sum. The swap is spent only when you mark the new value.</p>',choices.map(([from,target])=>[from+' → '+target,()=>{closeDialog();selectedSwap={index,target};render();},'primary']).concat([['Cancel',closeDialog,'']]));
    return;
  }
  if(button.hasAttribute('data-lucky')){
    openDialog('Use lucky number','<p>When the announced white sum matches one of your lucky numbers, take the next legal mark in a row with the fewest crosses.</p>',luckyRows(state).map(r=>[COLORS[r].name,()=>{closeDialog();commit(luckyMark(state,r),'Lucky mark applied.');},'primary']).concat([['Cancel',closeDialog,'']]));
  }
});
function choosePenalty(tile){
  return Number(tile.dataset.penalty)===state.penalties&&commit(penalty(state),state.earned.includes('free')?'Penalty recorded; no deduction.':'Penalty recorded (−5).','penalty');
}
$('penalty-list').addEventListener('click',e=>{
  const tile=e.target.closest('[data-penalty]');
  if(tile&&!tile.classList.contains('native-mark'))choosePenalty(tile);
});
$('penalty-list').addEventListener('change',e=>{
  const input=e.target,tile=input.closest('[data-penalty]');
  if(tile&&input.matches('.native-mark-input')&&input.checked&&!choosePenalty(tile))input.checked=false;
});
function undoMove(){
  if(!history.length)return;
  state=history.pop();selectedSwap=null;message='Last action undone.';save();render();buzz();if(pending(state))showPending();
}
$('undo').addEventListener('click',undoMove);
function modeRules(mode,power='none'){
  const info=modeInfo(mode),character=POWERS.find(p=>p.id===power);
  return '<p><strong>'+info.name+'</strong> — '+info.rule+'</p><p><a href="'+info.source+'" target="_blank" rel="noopener">Publisher rules (PDF)</a></p>'+(character&&character.id!=='none'?'<p><strong>Character: '+character.name+'</strong> — '+character.rule+' <a href="https://www.rulespal.com/qwixx-characters/rulebook" target="_blank" rel="noopener">Character rules</a></p>':'');
}
function showSetup(){
  // Keep the selection inside the rotated app. Native <select> pickers on
  // iOS use the device orientation instead of the scorecard orientation.
  let mode=modeOf(state),sheet=state.sheet,power=powerOf(state).id;
  function picker(title,items,selected,onChoose){
    openDialog(title,'<div class="picker-grid" role="group" aria-label="'+title+'">'+items.map((item,i)=>
      '<button type="button" class="picker-option'+(item.id===selected?' selected':'')+'" id="picker-option-'+i+'" aria-pressed="'+(item.id===selected)+'"><span>'+item.name+'</span>'+(item.note?'<small>'+item.note+'</small>':'')+'</button>'
    ).join('')+'</div>',[['Back',setup,'']]);
    items.forEach((item,i)=>$('picker-option-'+i).addEventListener('click',()=>{onChoose(item.id);setup();}));
    document.querySelector('.dialog').scrollTop=0;
    const selectedIndex=items.findIndex(item=>item.id===selected);
    if(selectedIndex>=0)$('picker-option-'+selectedIndex).focus({preventScroll:true});
  }
  function setup(){
    const info=modeInfo(mode),character=POWERS.find(p=>p.id===power)||POWERS[0];
    const field=(label,id,value)=>'<div class="setup-field"><span id="'+id+'-label" class="setup-label">'+label+'</span><button type="button" class="setup-picker" id="'+id+'" aria-labelledby="'+id+'-label '+id+'-value"><span id="'+id+'-value">'+value+'</span><span aria-hidden="true" class="picker-arrow">›</span></button></div>';
    openDialog('Choose your game','<div class="setup-fields">'+field('Game / score sheet','mode-choice',info.name)+
      (info.sheets?field('Personal layout','sheet-choice','Sheet '+sheet):'')+
      (mode==='classic'?field('Optional character','power-choice',character.name):'')+
      '</div><div id="variant-rules" class="variant-rules">'+modeRules(mode,mode==='classic'?power:'none')+(mode==='longo'?'<p>Use only with eight-sided dice; do not mix with standard modes.</p>':mode==='steps'||mode==='chain'?'<p>Each player chooses a different layout number.</p>':'')+
      '</div><p class="setup-note">Choose one scorecard mode for the table. Double A/B can mix; Connected players should choose different layouts within the same mode. Bonus layouts, shuffled fields and other special sheets are original digital layouts, not exact printed pads. Agree on layouts before play.</p>'+(history.length?'<p class="setup-note">Starting replaces your current saved game and undo history.</p>':''),
      [['Cancel',closeDialog,''],['Start game',()=>{closeDialog();state=initial(mode,sheet,power);history=[];selectedSwap=null;message='';save();render();buzz();},'primary']]);
    $('mode-choice').addEventListener('click',()=>picker('Game / score sheet',MODES.map(m=>({id:m.id,name:m.name,note:m.id==='longo'?'8-sided dice':'6-sided dice'})),mode,id=>{mode=id;}));
    if(info.sheets)$('sheet-choice').addEventListener('click',()=>picker('Personal layout',[1,2,3,4,5].map(n=>({id:n,name:'Sheet '+n})),sheet,n=>{sheet=n;}));
    if(mode==='classic')$('power-choice').addEventListener('click',()=>picker('Optional character',POWERS,power,id=>{power=id;}));
    document.querySelector('.dialog').scrollTop=0;
  }
  setup();
}
$('new-game').addEventListener('click',showSetup);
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
    const list=[...$('modal').querySelectorAll('button,a[href],input,select')].filter(el=>!el.disabled&&!el.hidden);
    if(e.shiftKey&&document.activeElement===list[0]){e.preventDefault();list.at(-1)?.focus();}
    else if(!e.shiftKey&&document.activeElement===list.at(-1)){e.preventDefault();list[0]?.focus();}
  }
});
function guideBody(){
  return modeRules(modeOf(state),powerOf(state).id)+'<ul><li>Roll physical dice, announce the white sum, then the active player may use white + color. Tap eligible spaces in display order. The app does not track rolls or whose turn it is.</li><li>Lock the terminal space after '+lockNeed(state)+' prior marks. The lock earns an extra cross. “Ready” indicates a legal terminal mark; “No lock” means you have skipped too many spaces.</li><li>When another player locks a row, tap Close after simultaneous marks.</li><li>Record a penalty when your own turn yields no mark. Four penalties or two locked rows ends play.</li></ul><p>Unofficial digital scoring companion. No dice rolling or automatic turn enforcement.</p>';
}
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
  $('menu-rules').addEventListener('click',()=>openDialog('How to play',guideBody(),[['Back',showOptions,''],['Done',closeDialog,'primary']]));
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
save();render();syncUpdateUI();checkVersion();if(pending(state))showPending();
