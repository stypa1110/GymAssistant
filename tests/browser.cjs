const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const delay=ms=>new Promise(r=>setTimeout(r,ms))
const home=fs.mkdtempSync(path.resolve('artifacts/e2e-'))
const read=name=>fs.readFileSync(path.join(home,name),'utf8')
const db=()=>JSON.parse(read('gym.json'))
let proc,browser,page,url
const headers={'X-Gym':'1'}
async function start(){
 proc=spawn(path.resolve(process.argv[2]),['--silent'],{windowsHide:true,env:{...process.env,GYM_HOME:home}})
 for(let i=0;i<100;i++){
  await delay(100)
  try{url=read('instance.txt');if((await fetch(url+'/ping')).ok)return}catch{}
 }
 throw Error('Startup failed')
}
async function run(){
 await start()
 assert.equal((await fetch(url+'/api/state')).status,403)
 assert.equal((await fetch(url+'/api/state',{headers:{...headers,Origin:'https://example.org'}})).status,403)
 const state=await (await fetch(url+'/api/state',{headers})).json()
 assert.equal((await fetch(url+'/api/state',{method:'PUT',headers,body:'{}'})).status,409)
 browser=await chromium.launch(process.env.CI?{}:{channel:'chrome'})
 page=await browser.newPage({viewport:{width:1366,height:850}})
 page.setDefaultTimeout(4000)
 page.on('pageerror',e=>console.error(e.message))
 page.on('dialog',d=>d.accept())
 const l=s=>page.locator(s),click=s=>l(s).first().click(),nav=k=>click('a[href="#/'+k+'"]')
 const fill=(i,v)=>l('.modal input').nth(i).fill(v)
 const save=async()=>{await click('footer .primary');await l('.modal').waitFor({state:'hidden'})}
 const put=async(value,revision)=>fetch(url+'/api/state',{method:'PUT',headers:{...headers,'If-Match':revision},body:JSON.stringify(value)})
 assert.equal((await put({Version:2,People:[{Name:'A',Age:-1}]},state.revision)).status,400)
 await page.goto(url)
 await click('main .primary');await fill(0,'Test');await save()
 await nav('plans')
 for(const name of ['A','B','C']){
  await click('main .primary');await fill(0,name);await fill(1,'Squat X');await fill(3,'10')
  await click('form > button');await fill(5,'Plank X');await fill(7,'45')
  await l('.block input[type=checkbox]').last().check()
  await save()
 }
 await nav('schedule')
 for(let i=0;i<7;i++){
  const select=l('.line select').nth(i)
  await select.selectOption({index:i%3+1})
  await page.waitForFunction(n=>document.querySelectorAll('.line select option:checked').length===7&&[...document.querySelectorAll('.line select')].filter(s=>s.value).length>=n,i+1)
  await delay(130)
 }
 await nav('diary');await click('.calendar .today');await click('main .primary')
 await l('.block').first().locator('input[type=checkbox]').nth(1).check()
 const inputs=i=>l('.block').nth(i).locator('input:not([type=checkbox])')
 await inputs(0).nth(1).fill('12,5');await inputs(0).nth(2).fill('10');await inputs(0).nth(3).fill('8')
 await inputs(1).nth(1).fill('40');await save()
 const person=()=>db().People[0]
 assert.deepEqual(person().History[0].Sets.map(s=>s.Kg),[12.5,12.5,null])
 assert.equal(person().History[0].Sets[2].Seconds,40)
 await nav('history');await click('.card .row button');await inputs(0).nth(1).fill('11');await save()
 assert.equal(person().History.length,1);assert.equal(person().History[0].Sets[0].Reps,11)
 await nav('body');await click('main .primary');await fill(1,'82.5');await save()
 assert.equal(person().Measures[0].Kg,82.5)
 await nav('progress');await l('main svg').first().waitFor()
 assert.match(await l('.tiles').innerText(),/237[.,]5/)
 await page.screenshot({path:home+'/light.png',fullPage:true})
 await nav('settings')
 await l('main .card select').first().selectOption('en');await delay(200)
 await l('main .card select').last().selectOption('dark');await delay(200)
 await nav('diary')
 await page.setViewportSize({width:390,height:844})
 await page.screenshot({path:home+'/dark.png',fullPage:true})
 assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
 assert.equal(db().Language,'en');assert.equal(db().Theme,'dark')
 await nav('settings');await click('.danger');await procExit()
 await start();await page.goto(url);await page.getByText('Test',{exact:true}).first().click()
 await l('.hero').waitFor()
 assert.equal(person().History.length,1)
 console.log('Browser passed',home)
 await fetch(url+'/api/quit',{method:'POST',headers});await procExit()
 const legacy={...db(),Version:1,English:true}
 delete legacy.People[0].Plans[0].Days[0].Items[0].Seconds
 fs.writeFileSync(home+'/gym.json',JSON.stringify(legacy))
 await start()
 assert.equal(db().Version,2)
 assert.equal(person().Plans[0].Days[0].Items[0].Max,10)
 assert.equal(person().History[0].Sets[2].Seconds,40)
 assert.deepEqual(JSON.parse(read(fs.readdirSync(home).find(s=>s.startsWith('gym.json.original')))),legacy)
 console.log('Migration passed')
}
async function procExit(){for(let i=0;i<50&&proc.exitCode===null;i++)await delay(100);assert.equal(proc.exitCode,0)}
run().catch(async e=>{console.error(e,home);if(page)console.log((await page.locator('body').innerText()).slice(-450));process.exitCode=1}).finally(async()=>{await browser?.close();if(proc?.exitCode===null)proc.kill()})
