import React from 'react'
type Row=Record<string,any>
type UI={
 live?:boolean
 render:(node:React.ReactNode)=>void
 translate:(lang:string,key:string)=>string
 nav:(i:number,key:string,label:string,current:boolean)=>React.ReactNode
 modal:(title:string,body:React.ReactNode,close:()=>void)=>React.ReactNode
 chart:(rows:{date:string,value:number}[],label:string)=>React.ReactNode
}
const marks:Record<string,string>={
 week:'M2 12h5l3-9 4 18 3-9h5',
 month:'M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4 M8 15h2 M14 15h2',
 duration:'M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18 M12 7v5l4 2',
 weight:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2 M7 9q5-4 10 0 M12 12l2-4',
 trend:'M3 17l6-6 4 4 8-9 M15 6h6v6'
}
function mark(key:string){
 return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={marks[key]||marks.trend}/></svg>
}
function barbell(){
 return <div className="art" aria-hidden="true"><div className="bell">
  <span/><b/><b/><b/><b/>
 </div></div>
}
const pages='home plans library schedule diary history progress body profiles settings'.split(' ')
const days='Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ')
const fields={Kg:'weight',Waist:'waist',Hips:'hips',Arm:'arm'}
const builtins='squat bench dead row curl press pull push plank run bike walk floorPress barRow goblet barCurl lateral forearm grip romanian dbPress oneRow reverseLunge reverseFly classicPush deadBug sumo shrug hammer closePush crunch'.split(' ')
const pad=(n:number)=>String(n).padStart(2,'0')
const iso=(d=new Date())=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
const at=(s:string)=>new Date(s.slice(0,10)+'T12:00')
const offset=(d:Date,n:number)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n,12)
const monday=(d:Date)=>offset(d,-((d.getDay()+6)%7))
const sum=(list:Row[],key:string)=>list.reduce((v,r)=>v+(r[key]||0),0)
const unique=(a:string[])=>[...new Set(a)]
function metrics(sets:Row[]){
 return {count:sets.length,reps:sum(sets,'Reps'),volume:sets.reduce((n,x)=>n+(x.Kg||0)*(x.Reps||0),0),
 max:sets.reduce((n,x)=>Math.max(n,x.Kg||0),0),long:sets.reduce((n,x)=>Math.max(n,x.Seconds||0),0),sec:sum(sets,'Seconds')}
}
export async function boot(ui:UI){
 let state:Row={},data:Row,p:Row,index=-1,lang='en',page='profiles',selected=iso()
 let pendingDay=""
 let rangeVersion=0,collapsed=false,from='',to='',query='',filter='',exercise='',draft:Row|null=null,busy=false,timer=0
 const t=(key:string)=>ui.translate(lang,key)
 const fmt=(n:number)=>n.toLocaleString(lang,{maximumFractionDigits:3})
 const date=(s:string,opts:Intl.DateTimeFormatOptions={dateStyle:'medium'})=>at(s).toLocaleDateString(lang,opts)
 const show=(n:string)=>n.startsWith('@')&&builtins.includes(n.slice(1))?t(n.slice(1)):n.replace(/^~/,'')
 const normalized=(name:string)=>name.trim().replace(/\s+/g,' ').toLowerCase().replace(/^wznosy hantlii bokiem$/,'wznosy hantli bokiem')
 const lookup=(person:Row,label:string)=>person.Exercises.find((e:Row)=>normalized(show(e.Name))===normalized(label))
 const encode=(n:string)=>lookup(p,n)?.Name||'~'+n.trim()
 function initialize(person:Row){
  if(person.Exercises!=null)return
  person.Exercises=[]
  const names=new Set<string>()
  function add(Name:string,Timed:boolean){
   const key=normalized(show(Name))
   if(names.has(key))return
   names.add(key)
   person.Exercises.push({Name,Timed})
  }
  for(const plan of person.Plans)for(const day of plan.Days)for(const x of day.Items)
   add(x.Name,x.Seconds!=null)
  for(const session of person.History)for(const x of session.Sets)
   add(x.Name,x.Seconds!=null&&x.Reps==null)
  for(const n of person.Custom)add('~'+n,false)
  for(const k of builtins){
   if(['en','pl'].some(l=>names.has(normalized(ui.translate(l,k)))))continue
   add('@'+k,['plank','forearm','run','bike','walk'].includes(k))
  }
 }
 function selectExercise(x:Row,label:string){
  const found=lookup(p,label)
  x.label=label
  draft!.dirty=true
  if(!found || x.rows?.some((r:Row)=>r.Reps||r.Seconds||r.Km))return false
  const changed=x.timed!==found.Timed
  x.timed=found.Timed
  return changed
 }
 const schedule=(d:Date)=>p.Plans.find((x:Row)=>x.Id===p.Week[days[d.getDay()]])
 function notify(k:string){
  const el=document.querySelector('output')!
  el.textContent=t(k);clearTimeout(timer);timer=window.setTimeout(()=>el.textContent='',4000)
 }
 async function request(action:string,value?:any){
  if(busy)return false
  busy=true
  try{
   const r=await fetch('/api/'+action,{method:action==='quit'?'POST':value===undefined?'GET':'PUT',
    headers:{'X-Gym':'1','If-Match':state.revision||'*'},body:value===undefined?undefined:JSON.stringify(value)})
   if(!r.ok){notify(r.status===409?'conflict':r.status===507?'write':'bad');return false}
   if(action==='quit'){document.body.textContent=t('closed');return true}
   state=await r.json();data=state.data
   lang=data?.Language && data.Language!=='auto'?data.Language:state.language
   data?.People.forEach(initialize)
   document.documentElement.lang=lang
   document.documentElement.dataset.theme=data?.Theme||'auto'
   if(value!==undefined)notify('saved')
   return true
  }catch{notify('offline');return false}finally{busy=false}
 }
 function reset(){from=to=query=filter=exercise='';selected=iso()}
 function go(k:string){
  if(location.hash==='#/'+k){page=k;draw()}else location.hash='/'+k
 }
 function close(){
  if(busy || draft?.dirty&&!confirm(t('discard')))return false
  draft=null;draw();return true
 }
 window.onbeforeunload=e=>{if(draft?.dirty||busy){e.preventDefault();e.returnValue=true}}
 window.onhashchange=()=>{
  if(draft&&!close()){history.replaceState(null,'','#/'+page);return}
  const k=location.hash.slice(2)
  page=pages.includes(k)?k:'profiles';reset()
  if(page==='diary'&&pendingDay)selected=pendingDay
  pendingDay='';draw();window.scrollTo(0,0)
 }
 const btn=(key:string,fn:()=>unknown,cls='')=><button type="button" className={cls} onClick={fn}>{t(key)}</button>
 const empty=(key='none')=><p className="card">{t(key)}</p>
 function pick(label:string,v:string,options:string[],fn:(v:string)=>void,display=(x:string)=>x){
  return <label>{t(label)}<select value={v} onChange={e=>fn(e.currentTarget.value)}>{options.map(x=><option key={x} value={x}>{display(x)}</option>)}</select></label>
 }
 function input(o:Row,k:string,label:string,type='text',required=false,max=1000000){
  const numeric=['int','decimal','load'].includes(type)
  return <label>{t(label)}<input type={numeric?'text':type} required={required} list={label==='exercise'?'names':undefined}
   inputMode={numeric?'decimal':undefined} value={o[k]??''} onChange={e=>{
    const el=e.currentTarget,v=el.value
    o[k]=v;draft!.dirty=true
    if(label==='exercise'&&selectExercise(o,v)&&!ui.live){
     const n=Array.from(document.querySelectorAll('input[list="names"]')).indexOf(el)
     draw()
     document.querySelectorAll<HTMLInputElement>('input[list="names"]')[n]?.focus()
     return
    }
    if(numeric){
     const n=Number(v.replace(',','.'))
     const ok=(type==='int'?/^\d+$/:/^\d+([.,]\d+)?$/).test(v)&&n<=max&&(type==='load'||n>0)
     el.setCustomValidity(!v||ok?'':t('bad'))
    }
    if(ui.live)draw()
   }}/></label>
 }
 function check(o:Row,k:string,label:string,change=()=>{}){
  return <label className="check"><input type="checkbox" checked={!!o[k]} onChange={e=>{
   o[k]=e.currentTarget.checked;draft!.dirty=true;change();draw()
  }}/>{t(label)}</label>
 }
 const num=(v:any)=>v==null||v===''?null:Number(String(v).replace(',','.'))
 function edit(kind:string,i=-1,plan?:Row){
  const target=kind==='People'?data:p
  const old=structuredClone(target[kind]?.[i])
  const base={Exercises:{Name:'',Timed:false},People:{Plans:[],Week:{},Measures:[],Custom:[],History:[]},Plans:{Id:crypto.randomUUID()},
   Measures:{Date:iso()},History:{Name:plan?.Name||'',Rating:5}}[kind]
  const obj=old||base
  if(kind==='Exercises')obj.Name=show(obj.Name)
  if(kind==='Measures')obj.Date=obj.Date.slice(0,10)
  let items:Row[]=[]
  if(kind==='Plans'){
   items=(old?.Days[0].Items||[{Name:'',Count:3}]).map((x:Row)=>({...x,label:show(x.Name),timed:x.Seconds!=null,goal:x.Seconds??x.Max??x.Min}))
  }
  if(kind==='History'){
   obj.Date=old?.Start.slice(0,10)||selected
   obj.Time=old?.Start.slice(11,16)||new Date().toTimeString().slice(0,5)
   for(const set of old?.Sets||[]){
    let group=items.at(-1)
    if(!group||group.Name!==set.Name||group.timed!==(set.Seconds!=null&&set.Reps==null)){
     group={Name:set.Name,label:show(set.Name),timed:set.Seconds!=null&&set.Reps==null,rows:[]}
     items.push(group)
    }
    group.rows.push(set)
   }
   if(!old)items=plan?plan.Days[0].Items.map((x:Row)=>({...x,label:show(x.Name),timed:x.Seconds!=null,rows:Array.from({length:x.Count},()=>({}))})):[{label:'',rows:[{}]}]
  }
  draft={kind,i,obj,items,started:Date.now(),dirty:false}
  draw()
 }
 function remember(person:Row,items:Row[]){
  for(const x of items){
   if(!lookup(person,show(x.Name)))
    person.Exercises.push({Name:x.Name,Timed:x.Seconds!=null&&x.Reps==null})
  }
  person.Custom=unique([...person.Custom,...items.filter(x=>x.Name.startsWith('~')).map(x=>x.Name.slice(1))])
 }
 async function save(){
  const {kind,i,obj,items,started}=draft!
  const next=structuredClone(data),user=next.People[index]
  const list=kind==='People'?next.People:user[kind]
  let entry:Row={...obj,Name:obj.Name?.trim(),Notes:obj.Notes||''}
  if(kind!=='Measures'&&!entry.Name)return notify('bad')
  if(['Plans','People'].includes(kind)&&list.some((x:Row,j:number)=>i!==j&&x.Name.toLowerCase()===entry.Name.toLowerCase()))return notify('duplicate')
  if(kind==='Exercises'){
   if(list.some((x:Row,j:number)=>i!==j&&normalized(show(x.Name))===normalized(entry.Name)))return notify('duplicate')
   const original=list[i]?.Name
   entry={Name:original&&show(original)===entry.Name?original:'~'+entry.Name,Timed:!!obj.Timed}
  }
  if(kind==='People')initialize(entry)
  if(kind==='People')for(const k of ['Age','Weight','Height'])entry[k]=num(obj[k])
  if(kind==='Measures'){
   entry.Date=obj.Date+'T00:00:00'
   for(const k of Object.keys(fields))entry[k]=num(obj[k])
   if(!Object.keys(fields).some(k=>entry[k]))return notify('needMeasure')
  }
  const id=(x:Row)=>x.Name&&show(x.Name)===x.label?x.Name:encode(x.label)
  if(items.some((x:Row)=>!x.label?.trim()))return notify('bad')
  if(kind==='Plans'){
   if(!items.length)return notify('empty')
   const targets=items.map((x:Row)=>{
    const goal=num(x.goal)
    return {Name:id(x),Count:num(x.Count),Min:x.timed?null:goal,Max:x.timed?null:goal,Seconds:x.timed?goal:null,Km:x.Km??null}
   })
   remember(user,targets);entry.Days=[{Name:entry.Name,Items:targets}]
  }
  if(kind==='History'){
   entry.Start=obj.Date+'T'+obj.Time+':00'
   entry.Minutes=num(obj.Minutes)??Math.min(1440,Math.max(1,Math.ceil((Date.now()-started)/60000)))
   entry.Rating=num(obj.Rating)
   entry.Sets=items.flatMap((x:Row)=>x.rows.map((r:Row)=>({Name:id(x),Reps:num(r.Reps),Seconds:num(r.Seconds),Km:num(r.Km),Kg:num(x.shared?x.load:r.Kg)}))
    .filter((r:Row)=>r.Reps||r.Seconds||r.Km))
   if(!entry.Sets.length)return notify('atLeast')
   remember(user,entry.Sets)
  }
  if(i<0)list.push(entry);else list[i]=entry
  if(await request('state',next)){
   draft=null
   if(kind==='People'){index=i<0?list.length-1:i;reset();go('home')}
   if(kind==='History')selected=obj.Date
   draw()
  }
 }
 let drag=0
 function editor(){
  const {kind,i,obj,items}=draft!
  const log=kind==='History',plan=kind==='Plans'
  const mutate=(fn:()=>void)=>{fn();draft!.dirty=true;draw()}
  const move=(a:number,b:number)=>mutate(()=>items.splice(b,0,items.splice(a,1)[0]))
  const title=i>=0?'edit':({Exercises:'addEx',People:'newPerson',Plans:'addPlan',Measures:'addMeasure',History:'start'} as Row)[kind]
  return ui.modal(t(title),<form onSubmit={e=>{e.preventDefault();save()}}>
   {kind!=='Measures'&&input(obj,'Name','name','text',true)}
   {kind==='Exercises'&&<>{check(obj,'Timed','timed')}<p>{t('libraryHint')}</p></>}
   {kind==='People'&&<div className="row">{input(obj,'Age','age','int',false,130)}{input(obj,'Height','height','decimal',false,300)}{input(obj,'Weight','weight','decimal',false,1000)}</div>}
   {(log||kind==='Measures')&&<div className="row">{input(obj,'Date','day','date',true)}
    {log&&<>{input(obj,'Time','time','time',true)}{input(obj,'Minutes','minutes','int',false,1440)}{input(obj,'Rating','rating','int',true,10)}</>}</div>}
   {kind==='Measures'&&<div className="row">{Object.entries(fields).map(([k,l])=><div key={k}>{input(obj,k,l,'decimal',false,k==='Kg'?1000:1000000)}</div>)}</div>}
   {(plan||log)&&<>
    <p>{t('hint')} {plan&&t('autoAdd')} {log&&t('mark')} {log&&t('clock')}</p>
    <datalist id="names">{libraryNames().map(x=><option key={x} value={x}/>)}</datalist>
    {items.map((x:Row,j:number)=><section className="block" key={j} draggable={plan}
     onDragStart={()=>drag=j} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(plan)move(drag,j)}}>
     {pick('fromLibrary','',['',...libraryNames()],value=>{
      if(value){selectExercise(x,value);draw()}
     },v=>v||'—')}
     <div className="row">{input(x,'label','exercise','text',true)}
      {plan&&<>{input(x,'Count','count','int',true,100)}{input(x,'goal',x.timed?'sec':'reps',x.timed?'decimal':'int',true,x.timed?1000000:100000)}
       {j>0&&<button type="button" aria-label={t('up')} onClick={()=>move(j,j-1)}>↑</button>}
       {j<items.length-1&&<button type="button" aria-label={t('down')} onClick={()=>move(j,j+1)}>↓</button>}</>}
      {btn('delete',()=>mutate(()=>items.splice(j,1)),'danger')}
     </div>
     {check(x,'timed','timed',()=>{if(log)for(const r of x.rows){const key=x.timed?'Reps':'Seconds';if(r[key]!=null){r[x.timed?'Seconds':'Reps']=r[key];r[key]=null}}})}
     {log&&<>
      {x.Count&&<b>{t('goal')} · {goal(x)}</b>}
      {check(x,'shared','same',()=>{if(x.shared)x.load=x.rows[0]?.Kg;else x.rows.forEach((r:Row)=>r.Kg=x.load)})}
      {x.shared&&input(x,'load','kg','load')}
      {x.rows.map((r:Row,k:number)=><div className="row" key={k}><strong>{k+1}</strong>
       {(!x.timed||r.Reps!=null)&&input(r,'Reps','reps','int',false,100000)}
       {(x.timed||r.Seconds!=null||x.cardio)&&input(r,'Seconds','sec','decimal')}
       {!x.shared&&input(r,'Kg','kg','load')}
       {(x.cardio||r.Km!=null)&&input(r,'Km','km','decimal')}
       <button type="button" aria-label={t('delete')} onClick={()=>mutate(()=>x.rows.splice(k,1))}>×</button></div>)}
      <div className="row">{btn('addSet',()=>mutate(()=>x.rows.push({})))}{check(x,'cardio','cardio')}</div>
     </>}
    </section>)}
    {btn('addEx',()=>mutate(()=>items.push({label:'',Count:plan?3:undefined,rows:[{}]})))}
   </>}
   {(log||kind==='Measures')&&input(obj,'Notes','notes')}
   <footer>{btn('cancel',close)}<button className="primary">{t('save')}</button></footer>
  </form>,close)
 }
 function actions(kind:string,x:Row){
  const i=(kind==='People'?data:p)[kind].indexOf(x)
  return <div className="row">{btn('edit',()=>edit(kind,i))}
   {kind==='Plans'&&btn('copy',()=>{
    edit(kind,i);draft!.i=-1;draft!.obj.Id=crypto.randomUUID();draft!.obj.Name+=' · '+t('suffix');draw()
   })}
   {btn('delete',async()=>{
    if(!confirm(t(kind==='Plans'?'removePlan':'confirm')))return
    const next=structuredClone(data),user=next.People[index]
    if(kind==='Plans')for(const day of days)if(user.Week[day]===x.Id)delete user.Week[day]
    ;(kind==='People'?next:user)[kind].splice(i,1)
    if(await request('state',next)){
     if(kind==='People'&&i<=index){index=i===index?-1:index-1;reset()}
     draw()
    }
   },'danger')}</div>
 }
 function goal(x:Row){return x.Count+' × '+fmt(x.Seconds??x.Max??x.Min??x.Km)+' '+t(x.Seconds?'sec':x.Max||x.Min?'reps':'km')}
 function calendar(){
  const day=at(selected),month=day.getMonth(),year=day.getFullYear(),first=new Date(year,month,1,12)
  const plan=schedule(day)
  function shift(n:number){selected=iso(new Date(year,month+n,1,12));draw()}
  return <><section className="card">
   <div className="row"><button onClick={()=>shift(-12)}>«</button><button onClick={()=>shift(-1)}>‹</button>
   <h3>{date(selected,{month:'long',year:'numeric'})}</h3>
   <button onClick={()=>shift(1)}>›</button><button onClick={()=>shift(12)}>»</button>{btn('today',()=>{selected=iso();draw()})}</div>
   <div className="calendar">{Array.from({length:7},(_,i)=><small key={i}>{date(iso(offset(monday(first),i)),{weekday:'short'})}</small>)}
   {Array.from({length:42},(_,i)=>{
    const d=offset(monday(first),i),s=iso(d),name=schedule(d)?.Name
    return <button key={i} title={name||t('rest')} className={[s===selected?'selected':'',name?'assigned':'',s===iso()?'today':'',d.getMonth()!==month?'dim':''].join(' ')}
     onClick={()=>{selected=s;draw()}}>{d.getDate()} {name&&'•'}{p.History.some((x:Row)=>x.Start.startsWith(s))&&'✓'}<small>{name}</small></button>
   })}</div><small>{t('legend')}</small>
  </section>
  <div className="card"><h3>{date(selected)} · {plan?.Name||t('rest')}</h3>
   <div className="row">{plan&&btn('start',()=>edit('History',-1,plan),'primary')}
   {pick('another','',['',...p.Plans.map((x:Row)=>x.Id)],v=>v&&edit('History',-1,p.Plans.find((x:Row)=>x.Id===v)),v=>p.Plans.find((x:Row)=>x.Id===v)?.Name||'—')}
   {btn('free',()=>edit('History'))}</div></div>{sessions(historyList().filter(x=>x.Start.startsWith(selected)))}</>
 }
 function historyList():Row[]{return [...p.History].sort((a,b)=>b.Start.localeCompare(a.Start))}
 function sessions(rows:Row[]){
  return rows.length?rows.map((x,i)=><div className="card" key={i}><h3>{x.Name}</h3>
   <p>{date(x.Start)} · {new Date(x.Start).toLocaleTimeString(lang,{timeStyle:'short'})} · {x.Minutes} min · {t('rating')} {x.Rating}</p>
   {x.Sets.map((r:Row,j:number)=><div className="line" key={j}><b>{show(r.Name)}</b>
    <span>{[['Reps','reps'],['Kg','kg'],['Seconds','sec'],['Km','km']].filter(([k])=>r[k]!=null).map(([k,l])=>t(l)+' '+fmt(r[k])).join(' · ')}</span></div>)}
   <p>{x.Notes}</p>{actions('History',x)}</div>):empty()
 }
 const stats=(values:Row)=><div className="tiles">{Object.entries(values).map(([k,v])=><section className="card" key={k}><i>{mark(({total:'week',active:'month',sec:'duration',max:'weight'} as Row)[k]||k)}</i><small>{t(k)}</small><strong>{typeof v==='number'?fmt(v):v}</strong></section>)}</div>
 function home(){
  const today=new Date(),rows=historyList(),upcoming=Array.from({length:7},(_,i)=>offset(today,i+1)).find(d=>schedule(d))
  const weight=[...p.Measures].sort((a,b)=>b.Date.localeCompare(a.Date)).find(x=>x.Kg)?.Kg
  return <><section className="hero card">{barbell()}<small>{date(iso(),{dateStyle:'full'})}</small><h1>{schedule(today)?.Name||t('rest')}</h1>
   <p>{t('next')} · {upcoming?date(iso(upcoming))+' / '+schedule(upcoming).Name:'—'}</p>
   <div className="row">{btn('diary',()=>go('diary'),'primary')}{btn('addMeasure',()=>edit('Measures'))}</div></section>
   {stats({week:rows.filter(x=>iso(monday(at(x.Start)))===iso(monday(today))).length,month:rows.filter(x=>x.Start.startsWith(iso().slice(0,7))).length,duration:sum(rows,'Minutes'),weight:weight??'—'})}
   <section className="strip card">
    <div className="stripTitle"><h3>{t('schedule')}</h3><button onClick={()=>go('schedule')}>{t('edit')} →</button></div>
    <div className="week">{Array.from({length:7},(_,i)=>{
     const day=offset(monday(today),i),key=iso(day),name=schedule(day)?.Name
     const done=rows.some(x=>x.Start.startsWith(key))
     return <button key={key} className={[key===iso()?'today':'',done?'done':'',name?'assigned':''].join(' ')}
      title={date(key)+' · '+(name||t('rest'))} onClick={()=>{pendingDay=key;go('diary')}}>
      <small>{date(key,{weekday:'short'})}</small><strong>{day.getDate()}</strong>
      <span>{done?'✓ ':''}{name||t('rest')}</span>
     </button>
    })}</div>
   </section>
   <h2>{t('recent')}</h2>{sessions(rows.slice(0,3))}</>
 }
 function chart(key:string,rows:Row[],time:string,metric:(x:Row)=>number|null){
  const points=rows.filter(x=>metric(x)!=null).map(x=>({date:date(x[time]),value:metric(x)!})).reverse()
  return points.length?<section className="card" key={key}><h3>{t(key)}</h3>{ui.chart(points,t(key))}</section>:null
 }
 function analysisPage(){
  const within=(s:string)=>(!from||s.slice(0,10)>=from)&&(!to||s.slice(0,10)<=to)
  const rows=historyList().filter(x=>within(x.Start)),measures:Row[]=[...p.Measures].filter(x=>within(x.Date)).sort((a,b)=>b.Date.localeCompare(a.Date))
  const names=unique(historyList().map(x=>x.Name))
  const criteria={from,to,query}
  return <><form key={rangeVersion} className="card row" onSubmit={e=>{
   e.preventDefault()
   if(criteria.from&&criteria.to&&criteria.from>criteria.to)return notify('range')
   from=criteria.from;to=criteria.to;query=criteria.query;draw()
  }}>
   {['from','to'].map(k=><label key={k}>{t(k)}<input type="date" defaultValue={(criteria as Row)[k]} onInput={e=>{(criteria as Row)[k]=e.currentTarget.value}}/></label>)}
   {page==='history'&&<><label>{t('search')}<input defaultValue={query} key={query} onInput={e=>criteria.query=e.currentTarget.value}/></label>
   {pick('plans',filter,['',...names],v=>{filter=v;draw()},v=>v||t('all'))}</>}
   <button>{t('apply')}</button>{btn('reset',()=>{rangeVersion++;reset();draw()})}
  </form>
  {page==='history'?sessions(rows.filter(x=>(!filter||filter===x.Name)&&[x.Name,x.Notes,...x.Sets.map((s:Row)=>show(s.Name))].join(' ').toLowerCase().includes(query.toLowerCase()))):
   page==='progress'?progress(rows):<>
   {btn('addMeasure',()=>edit('Measures'),'primary')}
   {!measures.length&&empty()}
   <div className="graphs">{Object.entries(fields).map(([k,l])=>chart(l,measures,'Date',x=>x[k]))}</div>
   {measures.map((x,i)=><section className="card" key={i}><h3>{date(x.Date)}</h3>
    {Object.entries(fields).filter(([k])=>x[k]!=null).map(([k,l])=>{
     const prior=measures.slice(i+1).find(m=>m[k]!=null)
     return <div className="line" key={k}>{t(l)}<b>{fmt(x[k])} {prior&&' ('+(x[k]>prior[k]?'+':'')+fmt(x[k]-prior[k])+')'}</b></div>
    })}<p>{x.Notes}</p>{actions('Measures',x)}</section>)}</>}
  </>
 }
 function progress(rows:Row[]){
  if(!rows.length)return empty()
  const sets=rows.flatMap(x=>x.Sets),names=unique(sets.map(x=>x.Name))
  const chosen=names.includes(exercise)?exercise:names[0]
  const series=rows.map(x=>({...x,Sets:x.Sets.filter((s:Row)=>s.Name===chosen)})).filter(x=>x.Sets.length)
  const countBy=(fn:(s:string)=>string)=>Object.entries(rows.reduce((acc:Row,x)=>{
   const k=fn(x.Start);acc[k]=(acc[k]||0)+1;return acc
  },{})).map(([Start,value])=>({Start,value}))
  const weeks=countBy(s=>iso(monday(at(s)))),months=countBy(s=>s.slice(0,7)+'-01')
  const span=1+Math.round((+monday(at(to||rows[0].Start)) - +monday(at(from||rows.at(-1)!.Start)))/604800000)
  return <>{stats({total:rows.length,duration:sum(rows,'Minutes'),active:unique(rows.map(x=>x.Start.slice(0,10))).length,regular:Math.round(100*weeks.length/span),...metrics(sets)})}
   <div className="graphs">{chart('perWeek',weeks,'Start',x=>x.value)}{chart('perMonth',months,'Start',x=>x.value)}</div>
   {pick('exercise',chosen,names,v=>{exercise=v;draw()},show)}
   <div className="graphs">{['max','volume','reps','long','sec'].map(k=>chart(k,series,'Start',x=>x.Sets.some((s:Row)=>['long','sec'].includes(k)?s.Seconds:s.Reps)?(metrics(x.Sets) as Row)[k]:null))}</div></>
 }
 function settings(){
  async function change(key:string,v:string){if(await request('state',{...data,[key]:v}))draw()}
  async function replace(action:string,file?:File){
   if(!confirm(t('replace')))return
   try{
    const value=file?JSON.parse((await file.text()).replace(/^\uFEFF/,'')):{}
    if(await request(action,value)){index=-1;reset();go('profiles');draw()}
   }catch{notify('bad')}
  }
  return <section className="card">{data?<><div className="row">
   {pick('language',data.Language,['auto','pl','en'],v=>change('Language',v),t)}
   {pick('theme',data.Theme,['auto','light','dark'],v=>change('Theme',v),t)}</div>
   <h3>{t('storage')}</h3><p>{state.folder}</p>
   {btn('export',()=>{
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
    a.download='gym.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
   })}</>:<p>{t('read')} {state.folder}</p>}
   <label>{t('import')}<input type="file" accept=".json" onChange={e=>{
    const f=e.currentTarget.files?.[0];e.currentTarget.value='';if(f)replace('import',f)
   }}/></label>
   <div className="row">{btn('restore',()=>replace('restore'))}{btn('quit',()=>confirm(t('stop'))&&request('quit'),'danger')}</div>
  </section>
 }
 function libraryNames():string[]{
  return unique(p.Exercises.map((x:Row)=>show(x.Name))).sort((a,b)=>a.localeCompare(b,lang))
 }
 function library(){
  const rows:Row[]=[...p.Exercises].sort((a,b)=>show(a.Name).localeCompare(show(b.Name),lang))
  return <section className="card catalog">
   <div className="row">{btn('addEx',()=>edit('Exercises'),'primary')}
    <label>{t('search')}<input type="search" onInput={e=>{
     const value=normalized(e.currentTarget.value)
     document.querySelectorAll<HTMLElement>('.catalog .line').forEach((el,i)=>{
      el.hidden=!normalized(show(rows[i].Name)).includes(value)
     })
    }}/></label>
   </div>
   <p>{t('libraryHint')}</p>
   {rows.map(x=><div key={x.Name} className="line"><b>{show(x.Name)}</b>
    <span className={x.Timed?'timed':''}>{t(x.Timed?'seconds':'reps')}</span>
    {btn('edit',()=>edit('Exercises',p.Exercises.indexOf(x)))}</div>)}
  </section>
 }
 function content(){
  switch(page){
   case 'profiles':return <>{btn('newPerson',()=>edit('People'),'primary')}
    {!data.People.length&&empty('choose')}
    {data.People.map((x:Row,i:number)=><div className="card line" key={i}><button className={index===i?'selected':''} onClick={()=>{index=i;reset();go('home')}}>{x.Name}</button>{actions('People',x)}</div>)}</>
   case 'library':return library()
   case 'plans':return <>{btn('addPlan',()=>edit('Plans'),'primary')}
    {!p.Plans.length&&empty('hint')}
    {p.Plans.map((x:Row)=><section className="card" key={x.Id}><h3>{x.Name}</h3>
     {x.Days[0].Items.map((e:Row,i:number)=><div className="line" key={i}>{show(e.Name)}<b>{goal(e)}</b></div>)}{actions('Plans',x)}</section>)}</>
   case 'schedule':return <div className="card"><p>{t('weekly')}</p>{Array.from({length:7},(_,i)=>{
    const d=offset(monday(new Date()),i),k=days[d.getDay()]
    return <div className={'line '+(iso(d)===iso()?'selected':'')} key={k}><b>{date(iso(d),{weekday:'long'})}</b>
     {pick('planned',p.Week[k]||'',['',...p.Plans.map((x:Row)=>x.Id)],async v=>{
      const next=structuredClone(data),week=next.People[index].Week
      if(v)week[k]=v;else delete week[k]
      await request('state',next);draw()
     },v=>p.Plans.find((x:Row)=>x.Id===v)?.Name||t('rest'))}</div>
   })}</div>
   case 'diary':return calendar()
   case 'home':return home()
   case 'settings':return settings()
   default:return analysisPage()
  }
 }
 function draw(){
  p=data?.People[index]
  if(!data)page='settings'
  else if(!p&&page!=='settings')page='profiles'
  ui.render(<><aside><h2><i>{mark("week")}</i> GymAssistant <button className="menu" aria-label={t('menu')} aria-expanded={!collapsed} onClick={()=>{collapsed=!collapsed;draw()}}>☰</button></h2><nav className={collapsed?'collapsed':''}>{pages.map((k,i)=>p||i>=8?ui.nav(i,k,t(k),page===k):null)}</nav></aside>
   <main className="min-w-0"><header><h2>{t(page)}</h2>{p&&pick('profiles',String(index),data.People.map((_:Row,i:number)=>String(i)),v=>{index=Number(v);reset();draw()},v=>data.People[Number(v)].Name)}</header>
    <div key={page+index}>{content()}</div></main>{draft&&editor()}</>)
 }
 if(await request('state'))draw()
 else document.getElementById('root')!.textContent=t('offline')
}
