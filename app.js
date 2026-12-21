import { COLORS, initial, values, lastMark, count, points, totals, closedCount, canMark, mark, closeOther, penalty, validState } from './game.js';
const $=id=>document.getElementById(id);
const STORAGE='qwixx-digital-sheet-v1';
let state=initial(), history=[], deferredInstall=null, message='', previousFocus=null;
try {
  const saved=JSON.parse(localStorage.getItem(STORAGE)||'null');
  if(saved && validState(saved.state)){
    state=saved.state;
    history=Array.isArray(saved.history)?saved.history.filter(validState).slice(-128):[];
  }
}catch{}
const lockSVG=closed=>closed ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/><path d="m9 15 2 2 4-4"/></svg>' : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0"/></svg>';
const save=()=>{try{localStorage.setItem(STORAGE,JSON.stringify({state,history}));}catch{}};
function buzz(type='mark'){try{navigator.vibrate?.(type==='lock'?[35,40,35]:type==='penalty'?[30,25,40]:20);}catch{}}
function render(){
  $('board').innerHTML=COLORS.map((color,r)=>{
    const row=state.rows[r];
    const tiles=values(r).map((value,i)=>{
      const selected=row.marks.includes(i);
      const kind=selected?'marked':i<=lastMark(row)?'skipped':row.closed?'closed':i===10&&row.marks.length<5?'waiting':'';
      const title=selected?'marked':kind==='skipped'?'skipped':row.closed?'row closed':i===10&&row.marks.length<5?'five prior marks needed':'available';
      return '<button class="tile '+kind+(i===10?' terminal':'')+'" data-row="'+r+'" data-number="'+i+'" aria-label="'+color.name+' '+value+', '+title+'" '+(canMark(state,r,i)?'':'disabled')+'><span>'+value+'</span></button>';
    }).join('');
    const lockLabel=row.closed==='self'?'Mine':row.closed==='other'?'Other':'Close';
    return '<div class="row '+color.id+'" role="group" aria-label="'+color.name+' row"><div class="row-label"><span class="symbol" aria-hidden="true">'+color.symbol+'</span><span>'+color.name+'</span></div>'+tiles+
      '<button class="row-lock '+(row.closed||'')+'" data-close="'+r+'" aria-label="'+(row.closed?(row.closed==='self'?color.name+' locked by you':color.name+' locked by another player'):'Close '+color.name+' because another player locked it')+'" '+(row.closed||state.penalties>=4?'disabled':'')+'>'+lockSVG(!!row.closed)+'<span>'+lockLabel+'</span></button>'+
      '<div class="row-score" aria-label="'+color.name+' '+points(row)+' points">'+points(row)+'<small>'+count(row)+' marks</small></div></div>';
  }).join('');
  $('penalty-list').innerHTML=Array.from({length:4},(_,i)=>'<button class="penalty '+(i<state.penalties?'marked':'')+'" data-penalty="'+i+'" aria-label="'+(i<state.penalties?'Penalty '+(i+1)+' recorded':'Record penalty '+(i+1))+'" '+(i!==state.penalties?'disabled':'')+'>'+(i<state.penalties?'×':'−5')+'</button>').join('');
  $('total').textContent=totals(state);
  $('undo').disabled=history.length===0;
  const closed=closedCount(state);
  const end=state.penalties===4||closed>=2;
  $('status-main').classList.toggle('ending',end);
  $('status-main').textContent=state.penalties===4?'Game over · 4 penalties':closed>=2?'End condition met · '+closed+' locks':closed===1?'1 of 2 rows closed':history.length?'Game in progress':'Ready to play';
  $('status-detail').textContent=state.penalties===4?'Final score recorded.':closed>=2?'Finish any simultaneous marks.':message||'Tap a number after a roll.';
}
function commit(next,notification,type='mark'){
  if(!next)return;
  history.push(state); if(history.length>128)history.shift();
  state=next;message=notification||'';save();render();buzz(type);
}
$('board').addEventListener('click',e=>{
  const tile=e.target.closest('[data-number]');
  if(tile){
    const r=Number(tile.dataset.row),i=Number(tile.dataset.number);
    const next=mark(state,r,i);
    if(next)commit(next,i===10?COLORS[r].name+' row locked!':COLORS[r].name+' '+values(r)[i]+' marked.',i===10?'lock':'mark');
    return;
  }
  const button=e.target.closest('[data-close]');
  if(button){
    const r=Number(button.dataset.close);
    openDialog('Close '+COLORS[r].name+'?', '<p>Choose this only if someone else has locked this color after everyone has finished marking for the roll. Your existing points stay, but you do not earn the extra lock mark.</p>',[
      ['Cancel',closeDialog,''],['Close row',()=>{closeDialog();commit(closeOther(state,r),COLORS[r].name+' closed by another player.','lock');},'primary']
    ]);
  }
});
$('penalty-list').addEventListener('click',e=>{if(e.target.closest('[data-penalty]'))commit(penalty(state),'Penalty recorded (−5).','penalty');});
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
  previousFocus=document.activeElement;
  $('dialog-title').textContent=title;$('dialog-body').innerHTML=html;
  const wrap=$('dialog-actions');wrap.replaceChildren();
  for(const [label,action,cls] of actions){
    const b=document.createElement('button');b.textContent=label;b.className=cls;b.addEventListener('click',action);wrap.append(b);
  }
  $('modal').hidden=false;
  wrap.firstElementChild.focus();
}
$('modal').addEventListener('click',e=>{if(e.target===$('modal'))closeDialog();});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!$('modal').hidden)closeDialog();
  if(e.key==='Tab'&&!$('modal').hidden){
    const list=[...$('modal').querySelectorAll('button,a[href]')];
    if(e.shiftKey&&document.activeElement===list[0]){e.preventDefault();list.at(-1)?.focus();}
    else if(!e.shiftKey&&document.activeElement===list.at(-1)){e.preventDefault();list[0]?.focus();}
  }
});
$('help').addEventListener('click',()=>{
  const buttons=[['Done',closeDialog,'primary']];
  if(deferredInstall)buttons.unshift(['Install app',async()=>{closeDialog();await deferredInstall.prompt();deferredInstall=null;},'']);
  openDialog('Scorecard guide',
    '<ul><li>Tap numbers in their printed order, from left to right. You can skip numbers, but skipped numbers cannot be marked later.</li><li>Mark five numbers before the final number is available. Marking the final number automatically locks the row and adds an extra scoring mark.</li><li>If an opponent locks a color, tap its lock control after simultaneous marking is finished.</li><li>Tap a penalty box only when you finish your own turn without marking anything. Four penalties or two locked colors ends the game.</li></ul><p><strong>Install on iPhone:</strong> open in Safari, tap Share, then Add to Home Screen. The board is always laid out horizontally.</p><p>Your score is saved on this device. Dice and turn legality are managed at the table.</p><small>Unofficial companion · v1 · <a href="https://gamewright.com/pdfs/Rules/QwixxTM-RULES.pdf" target="_blank" rel="noopener">Official rules</a></small>',buttons);
});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e;});
if('serviceWorker' in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{}));}
render();
