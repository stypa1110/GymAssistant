const Fragment=Symbol()
const root=document.getElementById('root')
function h(tag,attrs,...children){
 const vector=tag==='svg'||tag==='path'
 const el=vector?document.createElementNS('http://www.w3.org/2000/svg',tag):tag===Fragment?document.createDocumentFragment():document.createElement(tag)
 for(const x of children.flat(Infinity))if(x!=null&&typeof x!=='boolean')el.append(x)
 for(const [k,v] of Object.entries(attrs||{})){
  if(k==='key'||v==null||v===false)continue
  if(vector)el.setAttribute(k.replace(/^stroke([A-Z])/,(_,c)=>'stroke-'+c.toLowerCase()),v)
  else if(k.startsWith('on'))el.addEventListener(k==='onChange'&&tag==='input'&&!['checkbox','file'].includes(attrs.type)?'input':k.slice(2).toLowerCase(),v)
  else if(k==='defaultValue')el.value=v
  else if(k==='list'||k.startsWith('aria-'))el.setAttribute(k,v)
  else el[k]=v
 }
 return el
}
const icons=[
 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 'M8 16l8-8 M3 13l8 8 M1 16l7 7 M13 3l8 8 M16 1l7 7',
 'M3 4v16h4V4z M10 4v16h3V4z M16 5l4 15 3-1-4-15z',
 'M12 3l10 5-10 5L2 8z M2 12l10 5 10-5 M2 16l10 5 10-5',
 marks.month,'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
 'M3 11a9 9 0 1 1 2 7 M3 5v6h6 M12 8v5l3 2',marks.trend,
 'M2 16L16 2l6 6L8 22z M6 12l3 3 M10 8l2 2 M14 4l3 3',
 'M9 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8 M2 21v-2q0-5 7-5t7 5v2 M16 4q6 3 0 7 M18 15q4 1 4 6',
 'M3 6h5m5 0h8M3 18h10m5 0h3 M8 6a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0 M13 18a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0'
]
let dismiss
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.querySelector('.modal'))dismiss()})
boot({
 render(node){
  const scroll=document.querySelector('.modal')?.scrollTop||0
  root.replaceChildren(node)
  const modal=document.querySelector('.modal')
  if(modal){modal.scrollTop=scroll;root.querySelector('main').inert=true;root.querySelector('aside').inert=true}
 },
 translate:(lang,key)=>dict[lang][key]||key,
 nav:(i,key,label,current)=>h('a',{href:'#/'+key,className:current?'selected':''},h('svg',{width:19,height:19,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.8,strokeLinecap:'round',strokeLinejoin:'round'},h('path',{d:icons[i]})),label),
 modal(title,body,close){
  dismiss=close
  return [h('div',{className:'shade',onClick:close}),h('div',{className:'modal',role:'dialog'},h('h2',{},title),body)]
 },
 chart(rows,label){
  const wrap=h('div',{}),note=h('p',{}),svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox','0 0 360 170')
  const vals=rows.map(r=>r.value),min=Math.min(...vals),span=Math.max(...vals)-min
  const points=rows.map((r,i)=>[rows.length===1?180:15+330*i/(rows.length-1),span?150-(r.value-min)*130/span:85])
  function add(tag,attrs){
   const el=document.createElementNS(svg.namespaceURI,tag)
   for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v)
   svg.append(el);return el
  }
  for(const y of [20,85,150])add('line',{x1:0,x2:360,y1:y,y2:y,stroke:'var(--border)'})
  add('polyline',{points:points.join(' '),fill:'none',stroke:'var(--a)','stroke-width':3})
  points.forEach(([cx,cy],i)=>{
   const dot=add('circle',{cx,cy,r:6,fill:'var(--a)',tabindex:0})
   const display=()=>note.textContent=rows[i].date+' · '+label+' '+vals[i].toLocaleString(document.documentElement.lang)
   dot.onmouseenter=dot.onfocus=dot.onclick=display;display()
  })
  wrap.append(svg,note);return wrap
 }
})

