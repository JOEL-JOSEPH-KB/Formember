const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
;(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
 try{
 const context=await browser.newContext({permissions:['clipboard-read','clipboard-write']})
 const page=await context.newPage()
 await page.route('https://demo.test/**',r=>r.fulfill({contentType:'text/html',body:fs.readFileSync('demo/index.html','utf8')}))
 await page.goto('https://demo.test/')
 await page.evaluate(()=>{
   window.rows=[]
   window.chrome.runtime={sendMessage:async m=>rows.push(m.row),onMessage:{addListener:f=>window.restore=f}}
 })
 for(const name of ['policy','capture']) await page.addScriptTag({path:'extension/'+name+'.js'})
 await page.locator('#essay').pressSequentially('original essay')
 await page.locator('#otp').pressSequentially('not saved')
 await page.locator('#short').focus()
 await page.evaluate(()=>navigator.clipboard.writeText('full synthetic answer longer than twenty'))
 await page.keyboard.press(process.platform==='darwin'?'Meta+v':'Control+v')
 await page.waitForFunction(()=>rows.length>=3,null,{timeout:5000})
 const saved=await page.evaluate(()=>rows)
 assert.equal(saved.length,3)
 assert(saved.some(r=>r.kind==='paste'&&r.value.endsWith('twenty')))
 assert(saved.some(r=>r.value.length===20))
 assert.match(await page.evaluate(()=>new Promise(resolve=>restore({...rows[0],op:'restore'},null,resolve))),/contains/)
 await page.locator('#essay').fill('')
 await page.evaluate(()=>new Promise(resolve=>restore({...rows[0],op:'restore'},null,resolve)))
 assert.equal(await page.locator('#essay').inputValue(),'original essay')
 const panel=await context.newPage()
 await panel.route('https://panel.test/**',r=>r.fulfill({path:'extension/'+new URL(r.request().url()).pathname.slice(1)}))
 await panel.addInitScript(rows=>{
  window.chrome.tabs={query:async()=>[{id:1,url:'https://demo.test/'}]}
  window.chrome.runtime={sendMessage:async()=>({rows:rows.map(r=>({...r,time:Date.now()})),days:14,sites:['https://demo.test']})}
 },saved)
 await panel.goto('https://panel.test/popup.html')
 await panel.locator('#query').fill('original')
 assert.equal(await panel.locator('article').count(),1)
 assert.equal(await panel.locator('pre').innerText(),'original essay')
 console.log('PASS browser capture, paste, exclusion, restore and search')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
