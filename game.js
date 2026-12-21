export const COLORS = [
  { id:'red', name:'Red', symbol:'●', ascending:true },
  { id:'yellow', name:'Yellow', symbol:'◆', ascending:true },
  { id:'green', name:'Green', symbol:'▲', ascending:false },
  { id:'blue', name:'Blue', symbol:'■', ascending:false }
];
export const initial = () => ({ rows: COLORS.map(()=>({marks:[],closed:null})),penalties:0 });
export const values = (row) => Array.from({length:11}, (_,i)=>COLORS[row].ascending ? i+2 : 12-i);
export const lastMark = row => row.marks.length ? row.marks[row.marks.length-1] : -1;
export const count = row => row.marks.length + (row.closed==='self' ? 1 : 0);
export const points = row => count(row)*(count(row)+1)/2;
export const totals = state => state.rows.reduce((sum,row)=>sum+points(row),0)-5*state.penalties;
export const closedCount = state => state.rows.filter(row=>row.closed!==null).length;
export const canMark = (state,r,i) => {
  const row=state.rows[r];
  return !!row && Number.isInteger(i) && i>=0 && i<=10 && state.penalties<4 &&
    row.closed===null && i>lastMark(row) && (i<10||row.marks.length>=5);
};
export const copy = state => JSON.parse(JSON.stringify(state));
export function mark(state,r,i){
  if(!canMark(state,r,i)) return null;
  const next=copy(state);
  next.rows[r].marks.push(i);
  if(i===10)next.rows[r].closed='self';
  return next;
}
export function closeOther(state,r){
  if(!state.rows[r] || state.rows[r].closed!==null || state.penalties>=4)return null;
  const next=copy(state);next.rows[r].closed='other';return next;
}
export function penalty(state){
  if(state.penalties>=4)return null;
  const next=copy(state);next.penalties++;return next;
}
export function validState(state){
  return !!state && Number.isInteger(state.penalties) && state.penalties>=0 && state.penalties<=4 &&
    Array.isArray(state.rows) && state.rows.length===4 && state.rows.every(row=>
      row && Array.isArray(row.marks) && [null,'self','other'].includes(row.closed) &&
      row.marks.every((i,n)=>Number.isInteger(i)&&i>=0&&i<=10&&(n===0||i>row.marks[n-1])) &&
      (row.closed==='self'?(lastMark(row)===10&&row.marks.length>=6):lastMark(row)<10));
}
