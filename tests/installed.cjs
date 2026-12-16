// Chrome smoke test. The fixture pre-grants localhost to avoid a native permissions prompt.
const {chromium} = require('playwright')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const assert = require('node:assert/strict')
const http = require('node:http')

async function test() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(),'formember-'))
  const ext = path.join(tmp,'extension')
  fs.cpSync('extension',ext,{recursive:true})
  const manifest = require(path.join(ext,'manifest.json'))
  manifest.host_permissions=['http://localhost/*']
  manifest.optional_host_permissions=['https://*/*']
  fs.writeFileSync(path.join(ext,'manifest.json'),JSON.stringify(manifest))
  const server = http.createServer((req,res)=>{
    res.setHeader('Content-Type','text/html')
    res.end(fs.readFileSync('demo/index.html'))
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  let c
  try {
    c = await chromium.launchPersistentContext(path.join(tmp,'profile'),{
      channel:'chrome',headless:true,ignoreDefaultArgs:['--disable-extensions'],
      args:['--enable-unsafe-extension-debugging']
    })
    c.setDefaultTimeout(6000)
    const session = await c.browser().newBrowserCDPSession()
    const {id} = await session.send('Extensions.loadUnpacked',{path:ext})
    const form = c.pages()[0]
    const origin = 'http://localhost:'+server.address().port
    await form.goto(origin)
    const panel = await c.newPage()
    await panel.goto('chrome-extension://'+id+'/popup.html')
    const pass = 'fictional testing only'
    await panel.locator('#pass').fill(pass)
    await panel.locator('#start').click()
    await panel.locator('#query').waitFor()
    const tabId = await panel.evaluate(async origin=>{
      const [target] = await chrome.tabs.query({url:origin+'/*'})
      return target.id
    },origin)
    // Pin the test tab because this harness opens the popup as its own tab.
    await panel.evaluate(async ({origin,tabId})=>{
      tab={id:tabId}
      url=new URL(origin)
      await change(origin,true)
    },{origin,tabId})
    await form.locator('#essay').pressSequentially('My fictional application')
    await form.locator('#otp').pressSequentially('excluded')
    await form.locator('#short').focus()
    await panel.waitForFunction(async()=> (await ask('read')).rows.length===1)
    await form.reload()
    await panel.evaluate(()=>refresh())
    assert.equal(await panel.locator('pre').innerText(),'My fictional application')
    await panel.getByRole('button',{name:'Restore'}).click()
    await form.waitForFunction(()=>document.querySelector('#essay').value==='My fictional application')
    await panel.locator('#lock').click()
    await panel.locator('#pass').waitFor()
    await form.locator('#essay').pressSequentially(' locked edit')
    await form.locator('#short').focus()
    await panel.locator('#pass').fill(pass)
    await panel.locator('#start').click()
    assert.equal(await panel.locator('pre').innerText(),'My fictional application')
    console.log('PASS installed extension, capture, site registration, restore, lock and unlock')
  } finally {
    if(c) await c.close()
    server.close()
    fs.rmSync(tmp,{force:true,recursive:true,maxRetries:3})
  }
}
test().catch(e=>{console.error(e);process.exitCode=1})
