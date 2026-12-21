export const COLORS=[
 {id:'red',name:'Red',symbol:'●',ascending:true},
 {id:'yellow',name:'Yellow',symbol:'◆',ascending:true},
 {id:'green',name:'Green',symbol:'▲',ascending:false},
 {id:'blue',name:'Blue',symbol:'■',ascending:false}
];
const base='https://gamewright.com/pdfs/Rules/QwixxTM-RULES.pdf';
const nsv='https://www.nsv.de/wp-content/uploads/';
export const MODES=[
 {id:'classic',name:'Classic',group:'Standard dice · 2–12',rule:'Original four-row scorecard. Five prior marks are needed before locking the final number. Each penalty costs five points.',source:base},
 {id:'mix-color',name:'Mixx — colors',group:'Standard dice · 2–12',rule:'Each row includes several color segments. Use the color printed on the number for a white + colored roll, but score by row. The terminal color identifies the die removed; remaining cells of that color are still playable with the white dice. Everyone should select this same layout; this digital arrangement is distinct from the printed pad.',source:nsv+'2024/04/QwixxGX_GB.pdf'},
 {id:'mix-number',name:'Mixx — numbers',group:'Standard dice · 2–12',rule:'Numbers are shuffled within each color row. Mark in display order, not numerical order; the last displayed number locks the row. Everyone should select the same layout.',source:nsv+'2024/04/QwixxGX_GB.pdf'},
 {id:'big',name:'Big Points',group:'Standard dice · 2–12',rule:'Mark a shared bonus number only if it was already marked in at least one neighboring regular row and that number is rolled again in a qualifying color or white. Bonus rows progress left to right and remain usable after a neighboring row closes. Each shared mark counts for both adjacent rows, but not toward the five-mark lock requirement. Score at most 15 marks per row.',source:nsv+'2024/04/QwixxBP_GB.pdf'},
 {id:'steps',name:'Connected — steps',group:'Standard dice · 2–12',sheets:true,rule:'Eleven highlighted spaces form an additional scoring path. Normal marks still score by row; marked step spaces also score as a fifth triangular total. Each player chooses a different sheet (1–5) in the same mode.',source:nsv+'2026/05/Qwixx_Connect_EN.pdf'},
 {id:'chain',name:'Connected — chains',group:'Standard dice · 2–12',sheets:true,rule:'Matching chain letters are paired. Marking one automatically marks its partner, even if the partner was skipped or its row has closed. Choose a different sheet for each player. This scorecard uses original pair layouts.',source:nsv+'2026/05/Qwixx_Connect_EN.pdf'},
 {id:'bonus-chain',name:'Bonus — chain reactions',group:'Standard dice · 2–12',sheets:true,rule:'Three highlighted cells per color activate the next unused color in the bonus sequence. Automatically mark the next legal position in that color; additional bonus cells can trigger more marks. Closed colors are skipped in the bonus sequence.',source:nsv+'2024/04/Qwixx_Bonus_GB.pdf'},
 {id:'bonus-pair',name:'Bonus — reward pairs',group:'Standard dice · 2–12',sheets:true,rule:'Collect both cells with the same reward label. Rewards: two next marks in a row with the fewest crosses; one next mark per open row; double the lowest row score; +13 points; or remove penalty deductions. Four failed rolls still ends the game.',source:nsv+'2024/04/Qwixx_Bonus_GB.pdf'},
 {id:'double-repeat',name:'Double — repeat mark',group:'Standard dice · 2–12',rule:'You may mark the most recently marked space in an open row a second time when that number is rolled again. Seven prior crosses are required to lock; score at most 16 crosses per row. Players can choose either Double mode at the same table.',source:nsv+'2024/04/Qwixx_Double_GB.pdf'},
 {id:'double-special',name:'Double — multiplier spaces',group:'Standard dice · 2–12',rule:'Four ×2 spaces in each row count as two crosses when marked. Seven prior crosses are required to lock; score at most 16 per row. The two Double modes can be used by different players at the same table.',source:nsv+'2024/04/Qwixx_Double_GB.pdf'},
 {id:'exchange',name:'X-Change',group:'Standard dice · 2–12',sheets:true,rule:'Nine optional swaps apply only to your white-dice total. Choose a matching pair and direction, then mark the exchanged value. One use per pair, left to right; skipped pairs cannot be used later. All regular scoring stays the same.',source:nsv+'2024/09/QwixxXChange_EN.pdf'},
 {id:'longo',name:'Longo',group:'Eight-sided dice · 2–16',sheets:true,rule:'Requires six eight-sided dice. Rows extend to 16; either of the final two positions can lock after six prior marks. If the white sum matches either personal lucky number, you may instead mark the next legal space in a row with the fewest crosses.',source:nsv+'2024/04/QwixxLongo_GB.pdf'}
];
export const POWERS=[
 {id:'none',name:'No character',rule:''},
 {id:'reroll',name:'Reroll',rule:'On your own turn, optionally reroll some or all dice before announcing the result.'},
 {id:'flip',name:'3 ↔ 4',rule:'On your own turn, you may flip one die showing 3 or 4 to the other face before announcing the result.'},
 {id:'gap',name:'Fill single gap',rule:'On your own turn, you may mark an eligible solitary gap surrounded by marked spaces.'},
 {id:'extra',name:'Extra colored action',rule:'On your own turn, you may use the white + color action twice instead of once.'},
 {id:'miss',name:'No-penalty mark',rule:'On your own turn, if you cannot or choose not to use either ordinary action, mark any legal non-terminal number instead of taking a penalty.'}
];
export const modeInfo=id=>MODES.find(m=>m.id===id)||MODES[0];
export const modeOf=s=>modeInfo(s?.mode).id;
export const powerOf=s=>POWERS.find(p=>p.id===s?.power)||POWERS[0];
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
function shuffle(array,random){const a=[...array];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
const range=n=>Array.from({length:n},(_,i)=>i);
const MODES_WITH_SHEETS=new Set(MODES.filter(m=>m.sheets).map(m=>m.id));
const layoutCache=new Map();
const tagKey=(r,i)=>r+':'+i;
export function layout(s){
 const mode=modeOf(s),sheet=MODES_WITH_SHEETS.has(mode)?(s.sheet||1):1, key=mode+':'+sheet;
 if(layoutCache.has(key))return layoutCache.get(key);
 const n=mode==='longo'?15:11,rand=rng(9527+sheet*4109+MODES.findIndex(m=>m.id===mode)*691);
 const rows=COLORS.map((color,r)=>{
  let nums=range(n).map(i=>color.ascending?i+2:n+1-i);
  if(mode==='mix-number'){
    const final=[11,10,3,4][r];
    nums=shuffle(nums.filter(x=>x!==final),rand).concat(final);
  }
  return nums.map((value,i)=>({value,color:mode==='mix-color'?((r+[1,2,3,0][i<3?0:i<6?1:i<9?2:3])%4):r,tag:null}));
 });
 const data={rows,steps:[],chains:{},bonusSequence:[],swaps:[],lucky:[]};
 const setTag=(r,i,tag)=>rows[r][i].tag=tag;
 if(mode==='steps'){
   // Each layout uses eleven spaces spread through the rows, one per column.
   let row=(sheet-1)%4;
   for(let i=0;i<11;i++){if(i>0){const preferred=(i%3===0?1:-1);row=Math.max(0,Math.min(3,row+preferred));if(rand()>.6)row=(row+1)%4;}data.steps.push([row,i]);setTag(row,i,'step');}
 }
 if(mode==='chain'){
   // Independently designed paired positions in adjacent rows. No terminal cells.
   const candidates=shuffle(range(3).flatMap(r=>range(9).map(i=>[r,i+1])),rand);
   let count=0;const used=new Set();
   for(const [r,i] of candidates){if(count>=5)break;const a=tagKey(r,i),b=tagKey(r+1,i);if(used.has(a)||used.has(b))continue;const label=String.fromCharCode(65+count++);used.add(a);used.add(b);setTag(r,i,label);setTag(r+1,i,label);data.chains[a]=[r+1,i];data.chains[b]=[r,i];}
 }
 if(mode==='bonus-chain'){
   for(let r=0;r<4;r++){const pos=shuffle(range(9).map(i=>i+1),rand).slice(0,3);pos.forEach(i=>setTag(r,i,'bonus'));}
   data.bonusSequence=shuffle(range(12).map(i=>i%4),rand);
 }
 if(mode==='bonus-pair'){
   const positions=shuffle(range(4).flatMap(r=>range(9).map(i=>[r,i+1])),rand);
   const tags=['two','all','double','plus','free'];
   // The ten slots are distinct, with the pair members on different rows.
   const used=new Set();
   for(const tag of tags){
     const a=positions.find(([r,i])=>!used.has(tagKey(r,i)));
     const b=positions.find(([r,i])=>r!==a[0]&&!used.has(tagKey(r,i)));
     for(const [r,i] of [a,b]){used.add(tagKey(r,i));setTag(r,i,tag);}
   }
 }
 if(mode==='double-special')for(let r=0;r<4;r++)shuffle(range(10),rand).slice(0,4).forEach(i=>setTag(r,i,'mult'));
 if(mode==='exchange'){
   const pairs=range(11).flatMap(a=>range(11-a-1).map(j=>[a+2,a+j+3]));
   data.swaps=shuffle(pairs,rand).slice(0,9);
 }
 if(mode==='longo'){data.lucky=[[3,9],[4,8],[5,7],[6,12],[11,13]][sheet-1];}
 layoutCache.set(key,data);return data;
}
// Host-only setup: a random standard-dice mode and a deal without replacement.
export function randomMode(random=Math.random){
 const pool=MODES.filter(m=>m.id!=='longo');
 return pool[Math.floor(random()*pool.length)].id;
}
export function dealTable(mode,kind,players,random=Math.random){
 if(!Number.isInteger(players)||players<2||players>5)return null;
 const pool=kind==='characters'&&mode==='classic'?POWERS.filter(p=>p.id!=='none').map(p=>p.id):
   kind==='sheets'&&modeInfo(mode).sheets?[1,2,3,4,5]:null;
 if(!pool)return null;
 return {kind,assignments:shuffle(pool,random).slice(0,players)};
}
function savedDeal(s,table){
 if(!table||!Array.isArray(table.assignments)||table.assignments.length<2||table.assignments.length>5||
 new Set(table.assignments).size!==table.assignments.length)return null;
 const a=table.assignments;
 if(table.kind==='characters'&&s.mode==='classic'&&a[0]===s.power&&a.every(id=>POWERS.some(p=>p.id===id&&id!=='none')))return {kind:table.kind,assignments:[...a]};
 if(table.kind==='sheets'&&modeInfo(s.mode).sheets&&a[0]===s.sheet&&a.every(n=>Number.isInteger(n)&&n>=1&&n<=5))return {kind:table.kind,assignments:[...a]};
 return null;
}
const makeRow=()=>({marks:[],doubles:[],closed:null});
export const initial=(mode='classic',sheet=1,power='none')=>({mode:modeInfo(mode).id,sheet:MODES_WITH_SHEETS.has(mode)?Math.max(1,Math.min(5,Number(sheet)||1)):1,power:mode==='classic'&&POWERS.some(p=>p.id===power)?power:'none',rows:COLORS.map(makeRow),penalties:0,bonusRows:[[],[]],bonusCursor:0,earned:[],swaps:[],queue:[],table:null});
export const copy=s=>JSON.parse(JSON.stringify(s));
const tri=n=>n*(n+1)/2;
export const values=(s,r)=>layout(s).rows[r].map(c=>c.value);
export const lastMark=row=>row.marks.length?Math.max(...row.marks):-1;
export const terminalStart=s=>modeOf(s)==='longo'?13:10;
export const lockNeed=s=>modeOf(s).startsWith('double-')?7:modeOf(s)==='longo'?6:5;
export const isTerminal=(s,i)=>i>=terminalStart(s);
export function rawCount(s,r){
 const row=s.rows[r];const mult=modeOf(s)==='double-special'?row.marks.filter(i=>layout(s).rows[r][i].tag==='mult').length:0;
 return row.marks.length+(row.doubles?.length||0)+mult;
}
export const count=(s,r)=>rawCount(s,r)+(s.rows[r].closed==='self'?1:0);
export function scoreCount(s,r){
 let n=count(s,r);
 if(modeOf(s)==='big')n=Math.min(15,n+(s.bonusRows[Math.floor(r/2)]?.length||0));
 if(modeOf(s).startsWith('double-'))n=Math.min(16,n);
 return n;
}
export function points(s,r){return tri(scoreCount(s,r));}
export function extraPoints(s){
 if(modeOf(s)==='steps')return tri(layout(s).steps.filter(([r,i])=>s.rows[r].marks.includes(i)).length);
 if(modeOf(s)==='bonus-pair'){
  let total=s.earned.includes('plus')?13:0;
  if(s.earned.includes('double'))total+=Math.min(...range(4).map(r=>points(s,r)));
  return total;
 }
 return 0;
}
export const penaltyPoints=s=>s.earned?.includes('free')?0:5*s.penalties;
export const totals=s=>range(4).reduce((sum,r)=>sum+points(s,r),0)+extraPoints(s)-penaltyPoints(s);
export const closedCount=s=>s.rows.filter(row=>row.closed!==null).length;
export const ended=s=>s.penalties>=4||closedCount(s)>=2;
export const pending=s=>s.queue?.[0]?.type==='two'?s.queue[0]:null;
export const repeatable=(s,r,i)=>modeOf(s)==='double-repeat'&&lastMark(s.rows[r])===i&&s.rows[r].marks.includes(i)&&!s.rows[r].doubles.includes(i)&&!isTerminal(s,i);
function eligible(s,r,i,allowGap=true){
 const row=s.rows[r];
 if(!row||!Number.isInteger(i)||i<0||i>=layout(s).rows[r].length||s.penalties>=4||row.closed!==null)return false;
 if(repeatable(s,r,i))return true;
 if(row.marks.includes(i))return false;
 if(i<=lastMark(row)&&!(allowGap&&powerOf(s).id==='gap'&&row.marks.includes(i-1)&&row.marks.includes(i+1)))return false;
 return !isTerminal(s,i)||rawCount(s,r)>=lockNeed(s);
}
export function canMark(s,r,i){return !pending(s)&&eligible(s,r,i);}
export function lockStatus(s,r){
 const row=s.rows[r],need=lockNeed(s),have=rawCount(s,r),remaining=need-have;
 if(row.closed)return {label:row.closed==='self'?'Mine':'Other',ready:false};
 if(remaining<=0)return {label:'Ready',ready:true};
 let potential=have;
 for(let i=lastMark(row)+1;i<terminalStart(s);i++)potential+=modeOf(s)==='double-special'&&layout(s).rows[r][i].tag==='mult'?2:modeOf(s)==='double-repeat'?2:1;
 if(modeOf(s)==='double-repeat'&&lastMark(row)>=0&&repeatable(s,r,lastMark(row)))potential++;
 // Chain and character marks can backfill skipped numbers; don't claim permanently impossible.
 const mayBackfill=modeOf(s)==='chain'||powerOf(s).id==='gap';
 return {label:!mayBackfill&&potential<need?'No lock':remaining+' left',ready:false};
}
function addUnique(arr,i){if(!arr.includes(i)){arr.push(i);arr.sort((a,b)=>a-b);return true;}return false;}
function enqueueEffects(s,r,i){
 const mode=modeOf(s),tag=layout(s).rows[r][i].tag;
 if(mode==='chain'){
  const pair=layout(s).chains[tagKey(r,i)];
  if(pair&&!s.rows[pair[0]].marks.includes(pair[1]))addUnique(s.rows[pair[0]].marks,pair[1]);
 }
 if(mode==='bonus-chain'&&tag==='bonus')s.queue.push({type:'chain'});
 if(mode==='bonus-pair'&&tag&&!s.earned.includes(tag)){
  let n=0;for(let row=0;row<4;row++)for(const j of s.rows[row].marks)if(layout(s).rows[row][j].tag===tag)n++;
  if(n===2){s.earned.push(tag);if(tag==='two'||tag==='all')s.queue.push({type:tag});}
 }
}
function addCell(s,r,i){
 if(!eligible(s,r,i))return false;
 const row=s.rows[r];
 if(repeatable(s,r,i)){addUnique(row.doubles,i);return true;}
 addUnique(row.marks,i);if(isTerminal(s,i))row.closed='self';
 enqueueEffects(s,r,i);return true;
}
const nextPosition=(s,r)=>lastMark(s.rows[r])+1;
function autoMark(s,r){const i=nextPosition(s,r);return eligible(s,r,i,false)?addCell(s,r,i):false;}
function leastRows(s){const a=range(4).map(r=>count(s,r));return range(4).filter(r=>a[r]===Math.min(...a));}
export function luckyRows(s){return leastRows(s).filter(r=>eligible(s,r,nextPosition(s,r),false));}
function processQueue(s){
 let guard=100;
 while(s.queue.length&&guard--){
  const task=s.queue[0];
  if(task.type==='chain'){
   s.queue.shift();const sequence=layout(s).bonusSequence;
   while(s.bonusCursor<sequence.length&&s.rows[sequence[s.bonusCursor]].closed)s.bonusCursor++;
   if(s.bonusCursor<sequence.length){const r=sequence[s.bonusCursor++];autoMark(s,r);}
  }else if(task.type==='all'){
   s.queue.shift();for(let r=0;r<4;r++)autoMark(s,r);
  }else if(task.type==='two'){
   const all=leastRows(s),possible=all.filter(r=>eligible(s,r,nextPosition(s,r),false));
   if(possible.length>1){task.rows=possible;return s;}
   s.queue.shift();if(possible.length===1){autoMark(s,possible[0]);autoMark(s,possible[0]);}
  }else{s.queue.shift();}
 }
 return s;
}
export function resolveBonus(s,r){
 const task=pending(s);if(!task||!task.rows?.includes(r))return null;
 const next=copy(s);next.queue.shift();autoMark(next,r);autoMark(next,r);return processQueue(next);
}
export const canSwap=(s,i)=>modeOf(s)==='exchange'&&!pending(s)&&s.penalties<4&&Number.isInteger(i)&&i>=0&&i<9&&i>Math.max(-1,...s.swaps);
export function mark(s,r,i,swap=null){
 if(!canMark(s,r,i))return null;
 if(swap!==null&&(!canSwap(s,swap.index)||!layout(s).swaps[swap.index].includes(swap.target)||layout(s).rows[r][i].value!==swap.target))return null;
 const next=copy(s);if(swap!==null)next.swaps.push(swap.index);addCell(next,r,i);return processQueue(next);
}
export function luckyMark(s,r){
 if(modeOf(s)!=='longo'||pending(s)||!luckyRows(s).includes(r))return null;
 return mark(s,r,nextPosition(s,r));
}
export const canBonusMark=(s,b,i)=>modeOf(s)==='big'&&!pending(s)&&s.penalties<4&&[0,1].includes(b)&&Number.isInteger(i)&&i>=0&&i<11&&i>Math.max(-1,...s.bonusRows[b])&&[b*2,b*2+1].some(r=>s.rows[r].marks.includes(i));
export function bonusMark(s,b,i){if(!canBonusMark(s,b,i))return null;const next=copy(s);next.bonusRows[b].push(i);return next;}
export function closeOther(s,r){
 if(!s.rows[r]||s.rows[r].closed!==null||s.penalties>=4||pending(s))return null;
 const next=copy(s);next.rows[r].closed='other';return next;
}
export function penalty(s){
 if(s.penalties>=4||pending(s))return null;
 const next=copy(s);next.penalties++;return next;
}
// Preserve Build 001/002 classic games, including their undo snapshots.
export function migrate(s){
 if(!s||!Array.isArray(s.rows)||s.rows.length!==4)return null;
 const next=initial(s.mode||'classic',s.sheet||1,s.power||'none');
 if(s.mode&&modeInfo(s.mode).id!==s.mode)return null;
 for(let r=0;r<4;r++){
  const row=s.rows[r];if(!row||!Array.isArray(row.marks)||![null,'self','other'].includes(row.closed))return null;
  const allowed=layout(next).rows[r].length;
  if(!row.marks.every((i,j)=>Number.isInteger(i)&&i>=0&&i<allowed&&(j===0||i>row.marks[j-1])))return null;
  const doubles=Array.isArray(row.doubles)?row.doubles:[];
  if(!doubles.every(i=>row.marks.includes(i))||new Set(doubles).size!==doubles.length||modeOf(next)!=='double-repeat'&&doubles.length)return null;
  if((row.closed==='self')!==row.marks.some(i=>isTerminal(next,i)))return null;
  next.rows[r]={marks:[...row.marks],doubles:[...doubles],closed:row.closed};
 }
 if(!Number.isInteger(s.penalties)||s.penalties<0||s.penalties>4)return null;
 next.penalties=s.penalties;
 if(Array.isArray(s.bonusRows)&&s.bonusRows.length===2&&s.bonusRows.every(a=>Array.isArray(a)&&a.every((i,j)=>Number.isInteger(i)&&i>=0&&i<11&&(j===0||i>a[j-1]))))next.bonusRows=s.bonusRows.map(a=>[...a]);
 if(Number.isInteger(s.bonusCursor)&&s.bonusCursor>=0&&s.bonusCursor<=12)next.bonusCursor=s.bonusCursor;
 if(Array.isArray(s.earned))next.earned=[...new Set(s.earned.filter(t=>['two','all','double','plus','free'].includes(t)))];
 if(Array.isArray(s.swaps)&&s.swaps.every((i,j)=>Number.isInteger(i)&&i>=0&&i<9&&(j===0||i>s.swaps[j-1])))next.swaps=[...s.swaps];
 next.table=savedDeal(next,s.table);
 if(Array.isArray(s.queue))next.queue=s.queue.filter(t=>t&&['chain','all','two'].includes(t.type)).map(t=>({type:t.type,rows:Array.isArray(t.rows)?t.rows.filter(r=>Number.isInteger(r)&&r>=0&&r<4):undefined}));
 return processQueue(next);
}
export const validState=s=>migrate(s)!==null;
