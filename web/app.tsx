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
const muscleKeys='chest shoulders biceps triceps forearms lats traps upperBack lowerBack abs obliques glutes quads hamstrings adductors abductors calves'.split(' ')
const pages='home plans library muscles schedule diary history progress body profiles settings'.split(' ')
const days='Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ')
const fields={Kg:'weight',Waist:'waist',Hips:'hips',Arm:'arm',Thigh:'thigh',Chest:'chestSize'}
const builtins='squat bench dead row curl press pull push plank run bike walk floorPress barRow goblet barCurl lateral forearm grip romanian dbPress oneRow reverseLunge reverseFly classicPush deadBug sumo shrug hammer closePush crunch'.split(' ')
const defaultGroups:Record<string,string>={
 squat:'quads glutes',bench:'chest triceps shoulders',dead:'glutes hamstrings lowerBack forearms',
 row:'lats upperBack biceps',curl:'biceps forearms',press:'shoulders triceps',pull:'lats biceps upperBack forearms',
 forearm:'abs obliques',classicPush:'chest triceps shoulders',run:'quads hamstrings calves glutes',
 bike:'quads glutes hamstrings calves',walk:'calves quads glutes',floorPress:'chest triceps shoulders',
 barRow:'lats upperBack biceps lowerBack',goblet:'quads glutes adductors',barCurl:'biceps forearms',
 lateral:'shoulders',grip:'forearms',romanian:'hamstrings glutes lowerBack',dbPress:'shoulders triceps',
 oneRow:'lats upperBack biceps',reverseLunge:'quads glutes hamstrings',reverseFly:'shoulders upperBack traps',
 deadBug:'abs obliques',sumo:'quads glutes adductors',shrug:'traps forearms',hammer:'biceps forearms',
 closePush:'triceps chest shoulders',crunch:'abs'
}
const pad=(n:number)=>String(n).padStart(2,'0')
const iso=(d=new Date())=>[String(d.getFullYear()).padStart(4,"0"),pad(d.getMonth()+1),pad(d.getDate())].join('-')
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
 const aliases=new Map<string,string>()
 for(const k of builtins){
  const key=k==='plank'?'forearm':k==='push'?'classicPush':k
  aliases.set('@'+k,key)
  for(const l of ['pl','en'])aliases.set(normalized(ui.translate(l,k)),key)
 }
 const code=(name:string)=>aliases.get(name)??aliases.get(normalized(show(name)))
 const identity=(name:string)=>code(name)?'@'+code(name):'~'+normalized(show(name))
 const lookup=(person:Row,label:string)=>person.Exercises.find((e:Row)=>identity(e.Name)===identity('~'+label))
 function defaults(person:Row,name:string):string[]{
  const groups=defaultGroups[code(name)||'']?.split(' ')||[]
  return groups.filter(id=>person.Muscles.some((m:Row)=>m.Id===id))
 }
 function enrich(person:Row){
  const merged=new Map<string,Row>()
  for(const item of person.Exercises){
   const id=identity(item.Name)
   const prev=merged.get(id)
   const prefer=!prev||item.Name===id||['@plank','@push'].includes(prev.Name)
   const best=prefer?item:prev
   const Name=best.Name.replace(/^~wznosy hantlii bokiem$/i,'~Wznosy hantli bokiem')
   merged.set(id,{...best,Name,MuscleIds:unique([...(prev?.MuscleIds||[]),...(item.MuscleIds||[])])})
  }
  person.Exercises=[...merged.values()]
  for(const ex of person.Exercises)if(!ex.MuscleIds.length)ex.MuscleIds=defaults(person,ex.Name)
  person.Custom=person.Exercises.filter((x:Row)=>x.Name.startsWith('~')).map((x:Row)=>x.Name.slice(1))
  person.CatalogEnriched=true
 }
 const encode=(n:string)=>lookup(p,n)?.Name||'~'+n.trim()
 const muscleName=(m:Row)=>m.Name.startsWith('@')&&muscleKeys.includes(m.Name.slice(1))?t(m.Name.slice(1)):m.Name.replace(/^~/,'')
 function initialize(person:Row){
  person.Muscles??=muscleKeys.map(Id=>({Id,Name:'@'+Id}))
  if(person.Exercises!=null){
   if(!person.CatalogEnriched)enrich(person)
   return
  }
  person.Exercises=[]
  const names=new Set<string>()
  function add(Name:string,Timed:boolean){
   const key=normalized(show(Name))
   if(names.has(key))return
   names.add(key)
   person.Exercises.push({Name,Timed})
  }
  for(const plan of person.Plans)for(const day of [...plan.Days,...Object.values<Row>(plan.Versions||{})])for(const x of day.Items)
   add(x.Name,x.Seconds!=null)
  for(const session of person.History)for(const x of session.Sets)
   add(x.Name,x.Seconds!=null&&x.Reps==null)
  for(const n of person.Custom)add('~'+n,false)
  for(const k of builtins){
   if(['en','pl'].some(l=>names.has(normalized(ui.translate(l,k)))))continue
   add('@'+k,['plank','forearm','run','bike','walk'].includes(k))
  }
  enrich(person)
 }
 function clearSharedLoadForTime(x:Row){
  if(!x.timed||!x.shared)return
  for(const row of x.rows)row.Kg=x.load
  x.shared=false
 }
 function selectExercise(x:Row,label:string){
  const found=lookup(p,label)
  x.label=label
  draft!.dirty=true
  if(!found || x.rows?.some((r:Row)=>r.Reps||r.Seconds||r.Km))return false
  const changed=x.timed!==found.Timed
  x.timed=found.Timed
  clearSharedLoadForTime(x)
  return changed
 }
 const activeKey=(versions:Row,day:string)=>Object.keys(versions).filter(k=>k<=day).sort().at(-1)||''
 const versionKeys:Record<string,string>={}
 const currentKey=(id:string,versions:Row)=>versionKeys[id]??activeKey(versions,iso())
 const weekAt=(day:string)=>p.Weeks[activeKey(p.Weeks,day)]??p.Week
 function planAt(plan:Row,day:string){
  const revision=plan.Versions[activeKey(plan.Versions,day)]
  return revision?{...plan,Name:revision.Name,Days:[revision]}:plan
 }
 function schedule(d:Date){
  const day=iso(d),id=weekAt(day)[days[d.getDay()]]
  const plan=p.Plans.find((x:Row)=>x.Id===id)
  return plan&&(!plan.StartsOn||plan.StartsOn<=day)?planAt(plan,day):undefined
 }
 function upcomingWorkout(today:Date){
  const tomorrow=offset(today,1)
  const changes=[...Object.keys(p.Weeks),...p.Plans.map((x:Row)=>x.StartsOn)]
  const starts=[tomorrow,...unique(changes.filter(x=>x&&x>iso(tomorrow))).sort().map(at)]
  for(const start of starts)for(let i=0;i<7;i++){
   const day=offset(start,i)
   if(schedule(day))return day
  }
 }
 function age(birth:string,today=iso()){
  return Number(today.slice(0,4))-Number(birth.slice(0,4))-Number(today.slice(5)<birth.slice(5))
 }
 function latestWeight(person:Row):Row|undefined{
  let latest:Row|undefined
  for(const m of person.Measures){
   if(m.Kg!=null&&(!latest||m.Date.slice(0,10)>=latest.Date.slice(0,10)))latest=m
  }
  return latest
 }
 const profileWeight=(person:Row)=>latestWeight(person)?.Kg??person.Weight
 function weightField(person:Row){
  const measurement=latestWeight(person)
  if(!measurement)return input(person,'Weight','weight','decimal',false,1000)
  return <label>{t('weight')}<input className="measuredWeight" readOnly value={fmt(measurement.Kg)}/>
   <small>{t('body')} · {date(measurement.Date)}</small></label>
 }
 function ageText(birth:string){
  return birth&&age(birth)>=0&&age(birth)<=130?t('age')+' · '+age(birth):''
 }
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
   const upgrade=data?.People.some((x:Row)=>!x.CatalogEnriched)
   data?.People.forEach(initialize)
   document.documentElement.lang=lang
   document.documentElement.dataset.theme=data?.Theme||'auto'
   if(upgrade&&action!=='catalog'){
    busy=false
    return await request('catalog',data)
   }
   if(value!==undefined&&action!=='catalog')notify('saved')
   return true
  }catch{notify('offline');return false}finally{busy=false}
 }
 function reset(){weekFocus=iso();for(const key of Object.keys(versionKeys))delete versionKeys[key];from=to=query=filter=exercise='';selected=iso()}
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
   max={k==='BirthDate'?iso():undefined}
   inputMode={numeric?'decimal':undefined} value={o[k]??''} onChange={e=>{
    const el=e.currentTarget,v=el.value
    o[k]=v;draft!.dirty=true
    if(label==='exercise'&&selectExercise(o,v)&&!ui.live){
     const n=Array.from(document.querySelectorAll('input[list="names"]')).indexOf(el)
     draw()
     document.querySelectorAll<HTMLInputElement>('input[list="names"]')[n]?.focus()
     return
    }
    if(k==='BirthDate'&&!ui.live){
     const label=document.querySelector('.agePreview')
     if(label)label.textContent=ageText(v)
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
 function edit(kind:string,i=-1,plan?:Row,start?:string){
  const target=kind==='People'?data:p
  let old=structuredClone(target[kind]?.[i])
  const effective=kind==='Plans'&&old?(start??currentKey(old.Id,old.Versions)):''
  if(effective)old=planAt(old,effective)
  const base={Muscles:{Id:crypto.randomUUID(),Name:''},Exercises:{Name:'',Timed:false},People:{Plans:[],Week:{},Measures:[],Custom:[],History:[]},Plans:{Id:crypto.randomUUID()},
   Measures:{Date:iso()},History:{Name:plan?.Name||'',Rating:5}}[kind]
  const obj=old||base
  if(kind==='Muscles')obj.Name=muscleName(obj)
  if(kind==='Exercises')obj.Name=show(obj.Name)
  if(kind==='Measures')obj.Date=obj.Date.slice(0,10)
  let items:Row[]=[]
  if(kind==='Plans'){
   items=(old?.Days[0].Items||[{Name:'',Count:3}]).map((x:Row)=>({...x,label:show(x.Name),timed:x.Seconds!=null,goal:x.Seconds??x.Max??x.Min}))
  }
  if(kind==='History'){
   obj.Date=old?.Start.slice(0,10)||selected
   obj.Time=old?.Start.slice(11,16)||new Date().toTimeString().slice(0,5)
   // Preserve weights on older timed records without carrying new loads across unit changes.
   for(const set of old?.Sets||[])if(set.Seconds!=null&&set.Reps==null)set.previousLoad=set.Kg
   if(plan)obj.Targets=structuredClone(plan.Days[0].Items)
   if(obj.Targets){
    items=obj.Targets.map((x:Row)=>({...x,label:show(x.Name),timed:x.Seconds!=null,rows:Array.from({length:x.Count},()=>({}))}))
    for(const set of old?.Sets||[])items[set.TargetIndex].rows[set.SetIndex]=set
   }else for(const set of old?.Sets||[]){
    let group=items.at(-1)
    if(!group||group.Name!==set.Name||group.timed!==(set.Seconds!=null&&set.Reps==null)){
     group={Name:set.Name,label:show(set.Name),timed:set.Seconds!=null&&set.Reps==null,rows:[]}
     items.push(group)
    }
    group.rows.push(set)
   }
   if(!old&&!plan)items=[{label:'',rows:[{}]}]
  }
  draft={kind,i,obj,items,effective,started:Date.now(),dirty:false}
  draw()
 }
 function remember(person:Row,items:Row[]){
  for(const x of items){
   if(!lookup(person,show(x.Name)))
    person.Exercises.push({Name:x.Name,Timed:x.Seconds!=null&&x.Reps==null,MuscleIds:defaults(person,x.Name)})
  }
  person.Custom=unique([...person.Custom,...items.filter(x=>x.Name.startsWith('~')).map(x=>x.Name.slice(1))])
 }
 async function save(){
  const {kind,i,obj,items,started}=draft!
  const next=structuredClone(data),user=next.People[index]
  const list=kind==='People'?next.People:user[kind]
  let entry:Row={...obj,Name:obj.Name?.trim(),Notes:obj.Notes||''}
  if(kind!=='Measures'&&!entry.Name)return notify('bad')
  if(['Plans','People'].includes(kind)&&list.some((x:Row,j:number)=>i!==j&&[x.Name,...Object.values<Row>(x.Versions||{}).map(v=>v.Name)].some(n=>n.toLowerCase()===entry.Name.toLowerCase())))return notify('duplicate')
  if(kind==='Muscles'){
   if(list.some((m:Row,j:number)=>i!==j&&normalized(muscleName(m))===normalized(entry.Name)))return notify('duplicate')
   entry={Id:obj.Id,Name:list[i]&&muscleName(list[i])===entry.Name?list[i].Name:'~'+entry.Name}
  }
  if(kind==='Exercises'){
   if(list.some((x:Row,j:number)=>i!==j&&identity(x.Name)===identity('~'+entry.Name)))return notify('duplicate')
   const original=list[i]?.Name
   entry={Name:original&&show(original)===entry.Name?original:'~'+entry.Name,Timed:!!obj.Timed,MuscleIds:obj.MuscleIds??defaults(user,"~"+entry.Name)}
  }
  if(kind==='People'){
   initialize(entry)
   entry.BirthDate=obj.BirthDate||null
   if(entry.BirthDate){
    if(entry.BirthDate>iso()||age(entry.BirthDate)>130)return notify('birthError')
    entry.Age=null
   }
   for(const k of ['Weight','Height'])entry[k]=num(obj[k])
  }
  if(kind==='Measures'){
   entry.Date=obj.Date+'T00:00:00'
   for(const k of Object.keys(fields))entry[k]=num(obj[k])
   if(!Object.keys(fields).some(k=>entry[k]))return notify('needMeasure')
  }
  const id=(x:Row)=>x.Name&&show(x.Name)===x.label?x.Name:encode(x.label)
  // Saving an existing plan or session must not restore removed library entries.
  const inherited=new Set(items.filter((x:Row)=>x.Name&&show(x.Name)===x.label).map((x:Row)=>x.Name))
  const additions=(rows:Row[])=>rows.filter(x=>!inherited.has(x.Name))
  if(items.some((x:Row)=>!x.label?.trim()))return notify('bad')
  if(kind==='Plans'){
   entry.StartsOn=entry.StartsOn||null
   if(entry.StartsOn&&!validStart(entry.StartsOn))return notify('bad')
   if(!items.length)return notify('empty')
   const targets=items.map((x:Row)=>{
    const goal=num(x.goal)
    return {Name:id(x),Count:num(x.Count),Min:x.timed?null:goal,Max:x.timed?null:goal,Seconds:x.timed?goal:null,Km:x.Km??null}
   })
   remember(user,additions(targets))
   const day={Name:entry.Name,Items:targets}
   if(draft!.effective){
    entry=list[i]
    entry.Versions[draft!.effective]=day
   }else entry.Days=[day]
  }
  if(kind==='History'){
   entry.Start=obj.Date+'T'+obj.Time+':00'
   entry.Minutes=num(obj.Minutes)??Math.min(1440,Math.max(1,Math.ceil((Date.now()-started)/60000)))
   entry.Rating=num(obj.Rating)
   entry.Sets=items.flatMap((x:Row,j:number)=>x.rows.map((r:Row,k:number)=>({
     ...(obj.Targets?{TargetIndex:j,SetIndex:k}:{}),Name:obj.Targets?x.Name:id(x),Reps:num(r.Reps),Seconds:num(r.Seconds),Km:num(r.Km),Kg:x.timed?(r.Name===id(x)?r.previousLoad??null:null):num(x.shared?x.load:r.Kg)}))
    .filter((r:Row)=>r.Reps||r.Seconds||r.Km))
   if(!entry.Sets.length)return notify('atLeast')
   remember(user,additions(entry.Sets))
   for(const set of entry.Sets){
    const old=i>=0?list[i].Sets.find((r:Row)=>r.Name===set.Name):null
    set.MuscleIds=old?.MuscleIds??lookup(user,show(set.Name))?.MuscleIds??defaults(user,set.Name)
   }
  }
  if(i<0)list.push(entry);else list[i]=entry
  if(await request('state',next)){
   if(kind==='Plans')versionKeys[entry.Id]=draft!.effective
   draft=null
   if(kind==='People'){index=i<0?list.length-1:i;reset();go('home')}
   if(kind==='History')selected=obj.Date
   draw()
  }
 }
 let drag=0
 function editor(){
  const {kind,i,obj,items}=draft!
  if(kind==='assignment')return assignmentEditor(i,obj)
  const log=kind==='History',plan=kind==='Plans'
  const fixed=log&&!!obj.Targets
  const mutate=(fn:()=>void)=>{fn();draft!.dirty=true;draw()}
  function setFields(x:Row){
   return <div className="setFields">
      {!x.timed&&x.shared&&input(x,'load','kg','load')}
      {x.rows.map((r:Row,k:number)=><div className="row" key={k}><strong>{k+1}</strong>
       {(!x.timed||r.Reps!=null)&&input(r,'Reps','reps','int',false,100000)}
       {(x.timed||r.Seconds!=null||x.cardio)&&input(r,'Seconds','sec','decimal')}
       {!x.timed&&!x.shared&&input(r,'Kg','kg','load')}
       {(x.cardio||r.Km!=null)&&input(r,'Km','km','decimal')}
       {!fixed&&<button type="button" aria-label={t('delete')} onClick={()=>mutate(()=>x.rows.splice(k,1))}>×</button>}</div>)}
   </div>
  }
  function toggleLoad(x:Row,box:HTMLInputElement){
   x.shared=box.checked
   draft!.dirty=true
   if(x.shared)x.load=x.rows[0]?.Kg
   else x.rows.forEach((r:Row)=>r.Kg=x.load)
   if(ui.live){draw();return}
   // Keep the open dialog, scroll position and checkbox focus intact.
   const fields=box.closest('.block')?.querySelector('.setFields')
   fields?.replaceWith(setFields(x) as unknown as Node)
  }
  const move=(a:number,b:number)=>mutate(()=>items.splice(b,0,items.splice(a,1)[0]))
  const title=i>=0?'edit':({Muscles:'addMuscle',Exercises:'addEx',People:'newPerson',Plans:'addPlan',Measures:'addMeasure',History:'start'} as Row)[kind]
  return ui.modal(t(title),<form onSubmit={e=>{e.preventDefault();save()}}>
   {plan&&i>=0&&<p>{draft!.effective?t('effective')+' '+date(draft!.effective):t('base')}</p>}
   {fixed?<h3 className="workoutName">{obj.Name}</h3>:kind!=='Measures'&&input(obj,'Name','name','text',true)}
   {kind==='Exercises'&&<>{check(obj,'Timed','timed')}<p>{t('libraryHint')}</p></>}
   {kind==='People'&&<div className="row"><div>{input(obj,'BirthDate','birth','date')}<small className="agePreview">{ageText(obj.BirthDate)}</small>{obj.Age&&!obj.BirthDate&&<p>{t('legacyAge')}</p>}</div>{input(obj,'Height','height','decimal',false,300)}{weightField(obj)}</div>}
   {(log||kind==='Measures')&&<div className="row">{input(obj,'Date','day','date',true)}
    {log&&<>{input(obj,'Time','time','time',true)}{input(obj,'Minutes','minutes','int',false,1440)}{input(obj,'Rating','rating','int',true,10)}</>}</div>}
   {kind==='Measures'&&<div className="row">{Object.entries(fields).map(([k,l])=><div key={k}>{input(obj,k,l,'decimal',false,k==='Kg'?1000:1000000)}</div>)}</div>}
   {(plan||log)&&<>
    <p>{!fixed&&t('hint')} {plan&&t('autoAdd')} {log&&t('mark')} {log&&t('clock')}</p>
    {!fixed&&<datalist id="names">{libraryNames().map(x=><option key={x} value={x}/>)}</datalist>}
    {items.map((x:Row,j:number)=><section className="block" key={j} draggable={plan}
     onDragStart={()=>drag=j} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(plan)move(drag,j)}}>
     {fixed?<h3>{x.label}</h3>:<>
     {pick('fromLibrary','',['',...libraryNames()],value=>{
      if(value){selectExercise(x,value);draw()}
     },v=>v||'—')}
     <div className="row">{input(x,'label','exercise','text',true)}
      {plan&&<>{input(x,'Count','count','int',true,100)}{input(x,'goal',x.timed?'sec':'reps',x.timed?'decimal':'int',true,x.timed?1000000:100000)}
       {j>0&&<button type="button" aria-label={t('up')} onClick={()=>move(j,j-1)}>↑</button>}
       {j<items.length-1&&<button type="button" aria-label={t('down')} onClick={()=>move(j,j+1)}>↓</button>}</>}
      {btn('delete',()=>mutate(()=>items.splice(j,1)),'danger')}
     </div>
     {check(x,'timed','timed',()=>{clearSharedLoadForTime(x);if(log)for(const r of x.rows){const key=x.timed?'Reps':'Seconds';if(r[key]!=null){r[x.timed?'Seconds':'Reps']=r[key];r[key]=null}}})}
     </>}
     {log&&<>
      {x.Count&&<b>{t('goal')} · {goal(x)}</b>}
      {!x.timed&&<label className="check"><input type="checkbox" checked={!!x.shared} onChange={e=>toggleLoad(x,e.currentTarget)}/>{t('same')}</label>}
      {setFields(x)}
      {!fixed&&<div className="row">{btn('addSet',()=>mutate(()=>x.rows.push({})))}{check(x,'cardio','cardio')}</div>}
     </>}
    </section>)}
    {!fixed&&btn('addEx',()=>mutate(()=>items.push({label:'',Count:plan?3:undefined,rows:[{}]})))}
   </>}
   {plan&&!draft!.effective&&<div>{input(obj,'StartsOn','planStart','date')}<small>{t('startHint')}</small></div>}
   {(log||kind==='Measures')&&input(obj,'Notes','notes')}
   <footer>{btn('cancel',close)}<button className="primary">{t('save')}</button></footer>
  </form>,close)
 }
 function sortedMuscles():Row[]{
  return [...p.Muscles].sort((a,b)=>muscleName(a).localeCompare(muscleName(b),lang))
 }
 function assignmentEditor(i:number,x:Row){
  const ids:string[]=x.MuscleIds
  async function submit(e:React.FormEvent){
   e.preventDefault()
   const next=structuredClone(data)
   next.People[index].Exercises[i].MuscleIds=ids
   if(await request('state',next)){draft=null;draw()}
  }
  return ui.modal(t('muscles'),<form onSubmit={submit}>
   <h3>{show(x.Name)}</h3><p>{t('muscleHint')}</p>
   {!p.Muscles.length&&<p>{t('addMuscle')} · {t('muscles')}</p>}
   <div className="muscleGrid">{sortedMuscles().map(m=>
    <label key={m.Id} className="check"><input type="checkbox" value={m.Id} checked={ids.includes(m.Id)}
     onChange={e=>{
      if(e.currentTarget.checked)ids.push(m.Id)
      else ids.splice(ids.indexOf(m.Id),1)
      draft!.dirty=true
      if(ui.live)draw()
     }}/>{muscleName(m)}</label>
   )}</div>
   <footer>{btn('cancel',close)}<button className="primary">{t('save')}</button></footer>
  </form>,close)
 }
 function actions(kind:string,x:Row){
  const i=(kind==='People'?data:p)[kind].indexOf(x)
  return <div className="row actions">{btn('edit',()=>edit(kind,i))}
   {kind==='Exercises'&&btn('muscles',()=>{
    draft={kind:'assignment',i,obj:{Name:x.Name,MuscleIds:[...(x.MuscleIds||[])]},dirty:false}
    draw()
   },'assign')}
   {kind==='Plans'&&btn('copy',()=>{
    edit(kind,i);draft!.i=-1;draft!.effective="";draft!.obj.Versions={};draft!.obj.Id=crypto.randomUUID();draft!.obj.Name+=' · '+t('suffix');draw()
   })}
   {btn('delete',async()=>{
    const question=kind==='Muscles'?t('removeMuscle').replace('{name}',()=>muscleName(x)):kind==='Exercises'?t('removeExercise').replace('{name}',()=>show(x.Name)):t(kind==='Plans'?'removePlan':'confirm')
    if(!confirm(question))return
    const next=structuredClone(data),user=next.People[index]
    if(kind==='Muscles')for(const ex of user.Exercises)ex.MuscleIds=ex.MuscleIds.filter((id:string)=>id!==x.Id)
    if(kind==='Exercises')user.Custom=user.Custom.filter((n:string)=>normalized(n)!==normalized(show(x.Name)))
    if(kind==='Plans')for(const week of [user.Week,...Object.values<Row>(user.Weeks)])for(const day of days)if(week[day]===x.Id)delete week[day]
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
  const plan=schedule(day),available=p.Plans.filter((x:Row)=>!x.StartsOn||x.StartsOn<=selected).map((x:Row)=>planAt(x,selected))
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
   {pick('another','',['',...available.map((x:Row)=>x.Id)],v=>v&&edit('History',-1,available.find((x:Row)=>x.Id===v)),v=>available.find((x:Row)=>x.Id===v)?.Name||'—')}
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
  const today=new Date(),rows=historyList(),upcoming=upcomingWorkout(today)
  const weight=profileWeight(p)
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
 let weekFocus=iso()
 function summarize(items:Row[]){
  const ids=new Set<string>(),unknown=new Set<string>()
  for(const item of items){
   const selected=item.MuscleIds?.length?item.MuscleIds:lookup(p,show(item.Name))?.MuscleIds??defaults(p,item.Name)
   const valid=selected.filter((id:string)=>p.Muscles.some((m:Row)=>m.Id===id))
   if(!valid.length)unknown.add(show(item.Name))
   for(const id of valid)ids.add(id)
  }
  return {ids,unknown}
 }
 function planSummary(items:Row[]){
  const {ids,unknown}=summarize(items)
  return <section className="focusGroups"><small>{t('targets')}</small>
   <div>{sortedMuscles().filter(m=>ids.has(m.Id)).map(m=><span key={m.Id}>{muscleName(m)}</span>)}</div>
   {unknown.size>0&&<small>{t('unmapped')} · {[...unknown].join(', ')}</small>}
  </section>
 }
 function muscleWeek(){
  const start=monday(at(weekFocus)),end=offset(start,6)
  const sessions=historyList().filter(s=>s.Start.slice(0,10)>=iso(start)&&s.Start.slice(0,10)<=iso(end))
  const totals=new Map<string,number>(),missing=new Set<string>()
  for(const session of sessions){
   const {ids,unknown}=summarize(session.Sets)
   for(const id of ids)totals.set(id,(totals.get(id)||0)+1)
   for(const label of unknown)missing.add(label)
  }
  const groups=sortedMuscles(),active=groups.filter(m=>totals.has(m.Id)).sort((a,b)=>totals.get(b.Id)!-totals.get(a.Id)!)
  const unused=groups.filter(m=>!totals.has(m.Id))
  function focus(day:string){if(/^\d{4}-\d{2}-\d{2}$/.test(day)){weekFocus=day;draw()}}
  return <section className="card muscleWeek">
   <h3>{t('muscleWeek')}</h3>
   <div className="row">
    <button aria-label={t('prevWeek')} onClick={()=>focus(iso(offset(start,-7)))}>‹</button>
    <label>{t('pickWeek')}<input type="date" min="1900-01-01" max="9998-12-31" value={weekFocus} onChange={e=>focus(e.currentTarget.value)}/></label>
    <button aria-label={t('nextWeek')} onClick={()=>focus(iso(offset(start,7)))}>›</button>
    {btn('thisWeek',()=>focus(iso()))}
   </div>
   <b>{date(iso(start))} – {date(iso(end))} · {t('total')} {sessions.length}</b>
   {sessions.length===0?<p>{t('noActivity')}</p>:<>
    <p>{t('weeklyHint')}</p>
    {active.map(m=><div className="frequency" key={m.Id}><span>{muscleName(m)}</span>
     <progress max={sessions.length} value={totals.get(m.Id)}/><b>{totals.get(m.Id)} ×</b></div>)}
    {missing.size>0&&<p>{t('unmapped')} · {[...missing].join(', ')}</p>}
    {unused.length>0&&<details><summary>{t('notTrained')} ({unused.length})</summary><p>{unused.map(muscleName).join(', ')}</p></details>}
   </>}
  </section>
 }
 function analysisPage(){
  const within=(s:string)=>(!from||s.slice(0,10)>=from)&&(!to||s.slice(0,10)<=to)
  const rows=historyList().filter(x=>within(x.Start)),measures:Row[]=[...p.Measures].reverse().filter(x=>within(x.Date)).sort((a,b)=>b.Date.localeCompare(a.Date))
  const names=unique(historyList().map(x=>x.Name))
  const criteria={from,to,query}
  return <>{page==='progress'&&<>{muscleWeek()}<h3>{t('otherStats')}</h3></>}<form key={rangeVersion} className="card row" onSubmit={e=>{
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
    {actions('Exercises',x)}
    {x.MuscleIds.length>0&&<div className="tags">{sortedMuscles().filter(m=>x.MuscleIds.includes(m.Id)).map(m=><span key={m.Id}>{muscleName(m)}</span>)}</div>}</div>)}
  </section>
 }
 function validStart(day:string){
  return /^[1-9]\d{3}-\d{2}-\d{2}$/.test(day)&&iso(at(day))===day
 }
 function startForm(plan:Row){
  async function saveStart(e:React.FormEvent<HTMLFormElement>){
   e.preventDefault()
   const day=String(new FormData(e.currentTarget).get('start'))
   if(day&&!validStart(day))return notify('bad')
   const next=structuredClone(data)
   next.People[index].Plans.find((x:Row)=>x.Id===plan.Id).StartsOn=day||null
   if(await request('state',next))draw()
  }
  return <form className="startForm" onSubmit={saveStart}>
   <div className="row">
    <label>{t('planStart')}<input key={plan.StartsOn||'all'} type="date" name="start" min="1000-01-01" max="9999-12-31" defaultValue={plan.StartsOn||''}/></label>
    <button className="saveStart primary">{t('saveStart')}</button>
   </div>
   <small>{plan.StartsOn?t('planStart')+' · '+date(plan.StartsOn):t('noStart')} · {t('startHint')}</small>
  </form>
 }
 function versions(plan?:Row){
  const id=plan?.Id||'schedule',entries=plan?.Versions??p.Weeks
  const keys=Object.keys(entries).sort(),key=currentKey(id,entries)
  const nextDate=keys.find(k=>k>key)
  const shownDate=key||nextDate||iso()
  async function create(e:React.FormEvent<HTMLFormElement>){
   e.preventDefault()
   const day=String(new FormData(e.currentTarget).get('effective'))
   if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||day==='0001-01-01')return notify('bad')
   if(entries[day])return notify('existingVersion')
   if(plan){edit('Plans',p.Plans.indexOf(plan),undefined,day);return}
   const next=structuredClone(data)
   next.People[index].Weeks[day]=structuredClone(weekAt(day))
   if(await request('state',next)){versionKeys[id]=day;draw()}
  }
  async function remove(){
   if(!confirm(t('confirmVersion')))return
   const next=structuredClone(data),user=next.People[index]
   const list=plan?user.Plans.find((x:Row)=>x.Id===id).Versions:user.Weeks
   delete list[key]
   if(await request('state',next)){delete versionKeys[id];draw()}
  }
  return <section className="versions">
   <form className="row" onSubmit={create}>
    {keys.length>0&&pick('versions',key,['',...keys],v=>{versionKeys[id]=v;draw()},v=>v?date(v):t('base'))}
    <label>{t('versionFrom')}<input key={id+':'+shownDate} name="effective" type="date" min="0001-01-02" max="9999-12-31" required defaultValue={shownDate}/></label>
    <button className="newVersion">{t('newVersion')}</button>
    {key&&btn('deleteVersion',remove,'danger')}
   </form>
   {keys.length>0&&<b>{t('period')} · {key?date(key):t('base')} – {nextDate?date(iso(offset(at(nextDate),-1))):t('onward')}</b>}
   <small>{t('versionHint')}</small>
  </section>
 }
 function planCard(x:Row){
  const key=currentKey(x.Id,x.Versions)
  const day=x.Versions[key]||x.Days[0]
  return <section className="card" key={x.Id}><h3>{key?day.Name:x.Name}</h3>
   {startForm(x)}
   {planSummary(day.Items)}
   {versions(x)}
   {day.Items.map((e:Row,i:number)=><div className="line" key={i}>{show(e.Name)}<b>{goal(e)}</b></div>)}
   {actions('Plans',x)}</section>
 }
 function schedulePage(){
  const key=currentKey('schedule',p.Weeks)
  const week=p.Weeks[key]||p.Week
  const ref=key===activeKey(p.Weeks,iso())?iso():key||iso(offset(at(Object.keys(p.Weeks).sort()[0]),-7))
  return <div className="card">{versions()}<p>{t('weekly')}</p>{Array.from({length:7},(_,i)=>{
   const d=offset(monday(at(ref)),i),k=days[d.getDay()]
   const when=iso(d)<ref?iso(offset(d,7)):iso(d)
   const plans=p.Plans.map((x:Row)=>planAt(x,when))
   return <div className={'line '+(iso(d)===iso()?'selected':'')} key={k}><b>{date(iso(d),{weekday:'long'})}</b>
    {pick('planned',week[k]||'',['',...plans.map((x:Row)=>x.Id)],async v=>{
     const next=structuredClone(data),user=next.People[index],target=user.Weeks[key]||user.Week
     if(v)target[k]=v;else delete target[k]
     await request('state',next);draw()
    },v=>{
      const choice=plans.find((x:Row)=>x.Id===v)
      return choice?choice.Name+(choice.StartsOn&&choice.StartsOn>when?' · '+t('from')+' '+date(choice.StartsOn):''):t('rest')
     })}</div>
  })}</div>
 }
 function content(){
  switch(page){
   case 'profiles':return <>{btn('newPerson',()=>edit('People'),'primary')}
    {!data.People.length&&empty('choose')}
    {data.People.map((x:Row,i:number)=><div className="card line" key={i}><button className={index===i?'selected':''} onClick={()=>{index=i;reset();go('home')}}>{x.Name}</button>{x.BirthDate&&<b className="age">{ageText(x.BirthDate)}</b>}{profileWeight(x)!=null&&<b className="profileWeight">{fmt(profileWeight(x))} kg</b>}{actions('People',x)}</div>)}</>
   case 'library':return library()
   case 'muscles':return <section className="card catalog">
    {btn('addMuscle',()=>edit('Muscles'),'primary')}<p>{t('muscleHelp')}</p>
    {sortedMuscles().map(m=><div key={m.Id} className="line"><b>{muscleName(m)}</b>{actions('Muscles',m)}</div>)}
   </section>
   case 'plans':return <>{btn('addPlan',()=>edit('Plans'),'primary')}
    {!p.Plans.length&&empty('hint')}
    {p.Plans.map(planCard)}</>
   case 'schedule':return schedulePage()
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
  ui.render(<><aside><h2><i>{mark("week")}</i> GymAssistant <button className="menu" aria-label={t('menu')} aria-expanded={!collapsed} onClick={()=>{collapsed=!collapsed;draw()}}>☰</button></h2><nav className={collapsed?'collapsed':''}>{pages.map((k,i)=>p||i>=9?ui.nav(i,k,t(k),page===k):null)}</nav></aside>
   <main className="min-w-0"><header><h2>{t(page)}</h2>{p&&pick('profiles',String(index),data.People.map((_:Row,i:number)=>String(i)),v=>{index=Number(v);reset();draw()},v=>data.People[Number(v)].Name)}</header>
    <div key={page+index}>{content()}</div></main>{draft&&editor()}</>)
 }
 if(await request('state')||data){
  draw()
  const host=window as any
  host.gymDirty=()=>!!draft?.dirty||busy
  host.chrome?.webview?.postMessage('ready')
 }
 else document.getElementById('root')!.textContent=t('offline')
}
