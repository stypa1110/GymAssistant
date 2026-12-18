const Fragment=Symbol()
const root=document.getElementById('root')
function h(tag,attrs,...children){
 const el=tag===Fragment?document.createDocumentFragment():document.createElement(tag)
 for(const x of children.flat(Infinity))if(x!=null&&typeof x!=='boolean')el.append(x)
 for(const [k,v] of Object.entries(attrs||{})){
  if(k==='key'||v==null||v===false)continue
  if(k.startsWith('on'))el.addEventListener(k==='onChange'&&tag==='input'&&!['checkbox','file'].includes(attrs.type)?'input':k.slice(2).toLowerCase(),v)
  else if(k==='defaultValue')el.value=v
  else if(k==='list'||k.startsWith('aria-'))el.setAttribute(k,v)
  else el[k]=v
 }
 return el
}
const icons=['◫','◆','▦','▤','◴','↗','◈','◎','⚙']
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
 nav:(i,key,label,current)=>h('a',{href:'#/'+key,className:current?'selected':''},icons[i]+'  '+label),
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

