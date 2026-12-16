const $=id=>document.getElementById(id)
let state,tab,url,visible=[]
const notice=text=>$('status').textContent=text
const fail=e=>notice(e.message)
async function ask(op,data={}){
  const res=await chrome.runtime.sendMessage({op,...data})
  if(res.error) throw Error(res.error)
  return res
}
function node(tag,text,parent){
  const el=document.createElement(tag)
  el.textContent=text
  parent.append(el)
  return el
}
function button(parent,text,fn){
  const btn=node('button',text,parent)
  btn.onclick=()=>Promise.resolve().then(fn).catch(fail)
  return btn
}
function render(){
  const q=$('query').value.toLowerCase(), scope=$('scope').value
  visible=state.rows.filter(r=>(scope==='all'||(scope==='here'?r.route===url?.origin+url?.pathname:r.kind==='paste')) &&
    [r.label,r.value,r.route].join(' ').toLowerCase().includes(q))
  $('count').textContent=visible.length+' versions'
  $('list').replaceChildren()
  if(!visible.length) node('p',state.rows.length?'No matching drafts.':'Your first saved answer will appear here. Type on an enabled site, pause, then reopen this panel.',$('list'))
  const groups=new Map()
  for(const row of visible){
    if(!groups.has(row.key)) groups.set(row.key,[])
    groups.get(row.key).push(row)
  }
  for(const versions of groups.values()){
    const card=node('article','',$('list'))
    const head=node('section','',card)
    node('b',versions[0].label,head)
    const select=node('select','',head)
    select.ariaLabel='Version'
    versions.forEach((r,i)=>node('option',(r.kind==='paste'?'Full paste · ':'')+'v'+(versions.length-i),select))
    const info=node('small','',card),body=node('pre','',card),meta=node('small','',card)
    const comparison=node('details','',card)
    node('summary','Compare with previous version',comparison)
    const changes=node('div','',comparison)
    const actions=node('div','',card)
    const current=()=>versions[select.selectedIndex]
    const restore=button(actions,'Restore',async()=>{
      const {key,value}=current()
      notice(await chrome.tabs.sendMessage(tab.id,{op:'restore',key,value}).catch(()=>'Reload this enabled page or use Copy.'))
    })
    restore.className='primary'
    button(actions,'Copy',async()=>{await navigator.clipboard.writeText(current().value);notice('Copied to clipboard.')})
    button(actions,'Delete',async()=>{if(confirm('Delete this version?')) await refresh('delete',{id:current().id})})
    select.onchange=()=>{
      const r=current()
      const older=versions[select.selectedIndex+1]
      comparison.hidden=!older
      changes.replaceChildren()
      if(older){
        const [before,after]=policy.changedSpan(older.value,r.value)
        node('small','Previous selection',changes)
        node('pre',before||'(empty)',changes).className='removed'
        node('small','Replacement',changes)
        node('pre',after||'(empty)',changes).className='added'
      }
      info.textContent=r.route.replace(/^https?:\/\//,'')+' · '+new Date(r.time).toLocaleString()
      body.textContent=r.value
      meta.textContent=r.value.length+' characters · '+r.value.trim().split(/\s+/).length+' words'
      restore.disabled=!state.sites.includes(url?.origin)||r.route!==url?.origin+url?.pathname
    }
    select.onchange()
  }
}
async function change(site,enable){
  const u=new URL(site), pattern=u.protocol+'//'+u.hostname+'/*'
  const id='fv-'+[...site].map(c=>c.charCodeAt(0).toString(16)).join('')
  const js=['policy.js','capture.js']
  if(enable && !await chrome.permissions.request({origins:[pattern]})) return notice('Permission declined.')
  const registered=await chrome.scripting.getRegisteredContentScripts({ids:[id]})
  if(registered.length) await chrome.scripting.unregisterContentScripts({ids:[id]})
  const sites=state.sites.filter(x=>x!==site)
  if(enable){
    await chrome.scripting.registerContentScripts([{id,js,matches:[pattern],runAt:'document_start'}])
    sites.push(site)
  }
  await ask('sites',{sites})
  if(enable) await chrome.scripting.executeScript({target:{tabId:tab.id},files:js}).catch(()=>notice('Reload the tab to start saving.'))
  else if(!sites.some(x=>new URL(x).hostname===u.hostname)) await chrome.permissions.remove({origins:[pattern]})
  await refresh()
}
async function refresh(op='read',data={}){
  state=await ask(op,data)
  $('gate').hidden=!state.locked
  document.querySelector('main').hidden=$('lock').hidden=!!state.locked
  if(state.locked){
    $('title').textContent=state.exists?'Unlock your drafts':'Create your vault'
    $('intro').textContent=state.exists?'Saving is paused until you unlock.':'Choose a passphrase of 12+ characters. No reset or cloud backup. You choose which sites to enable.'
    $('start').textContent=state.exists?'Unlock':'Create vault'
    $('pass').focus()
    return
  }
  const active=state.sites.includes(url?.origin)
  $('host').textContent=url?.host||'Open an HTTPS website'
  $('toggle').hidden=!url
  $('toggle').textContent=active?'Pause site':'Enable site'
  $('toggle').className=active?'':'primary'
  $('toggle').onclick=()=>change(url.origin,!active).catch(fail)
  $('note').textContent=active?'Enabled for eligible text fields. Saving stops on lock.':'Saving is off here. Only enable sites you trust.'
  $('days').value=state.days
  $('sites').replaceChildren()
  for(const site of state.sites) button($('sites'),'Pause '+site,()=>change(site,false))
  render()
}
$('gate').onsubmit=e=>{
  e.preventDefault()
  notice('')
  refresh('unlock',{pass:$('pass').value}).catch(fail)
  $('pass').value=''
}
$('lock').onclick=()=>ask('lock').then(()=>location.reload()).catch(fail)
$('query').oninput=$('scope').onchange=render
$('days').onchange=()=>{
  const days=+$('days').value
  if(days<state.days&&!confirm('Permanently expire older versions now?')) $('days').value=state.days
  else refresh('settings',{days}).catch(fail)
}
$('clear').onclick=()=>{if(confirm('Delete every draft across all sites permanently?'))refresh('clear').catch(fail)}
$('export').onclick=()=>{
  if(!visible.length||!confirm('Save unencrypted text to your downloads?'))return
  const md=visible.map(r=>'## '+r.label.replace(/[^\p{L}\p{N} .-]/gu,' ')+'\n\n'+new URL(r.route).hostname+' · '+new Date(r.time).toISOString()+'\n\n'+r.value.split('\n').map(l=>'    '+l).join('\n')).join('\n\n')
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([md],{type:'text/markdown'}))
  a.download='Formember.md'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
chrome.tabs.query({active:true,currentWindow:true}).then(([t])=>{
  tab=t
  if(t?.url && /^https:|^http:\/\/localhost(:|\/)/.test(t.url)) url=new URL(t.url)
  return refresh()
}).catch(fail)
