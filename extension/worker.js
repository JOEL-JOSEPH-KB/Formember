importScripts('policy.js')
const {local,session}=chrome.storage
local.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'})
const bytes=n=>crypto.getRandomValues(new Uint8Array(n))
const encode=b=>new TextEncoder().encode(b)
async function seal(key,data){
  const iv=bytes(12)
  const cipher=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,encode(JSON.stringify(data))))
  let s=''
  for(let i=0;i<cipher.length;i+=8192) s+=String.fromCharCode(...cipher.subarray(i,i+8192))
  return {iv:[...iv],body:btoa(s)}
}
async function openBox(key,box){
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(box.iv)},key,
    Uint8Array.from(atob(box.body),c=>c.charCodeAt(0)))
  return JSON.parse(new TextDecoder().decode(plain))
}
async function badge(text){
  await chrome.action.setBadgeText({text})
}
async function handle(m,s){
  const internal=s.url===chrome.runtime.getURL('popup.html')
  const {box,salt,days=14,sites=[]}=await local.get(null)
  if(!internal && (m.op!=='save'||s.frameId!==0||s.tab?.incognito||
    !sites.includes(s.origin)||new URL(m.row.route).origin!==s.origin)) return
  if(m.op==='lock'){
    await session.clear()
    await badge('OFF')
    return {}
  }
  if(m.op==='sites'){
    await local.set({sites:m.sites})
    return {}
  }
  let {raw}=await session.get('raw')
  const seed=salt||[...bytes(16)]
  if(m.op==='unlock'){
    if(!box && m.pass.length<12) throw Error('Use at least 12 characters.')
    const material=await crypto.subtle.importKey('raw',encode(m.pass),'PBKDF2',false,['deriveBits'])
    raw=[...new Uint8Array(await crypto.subtle.deriveBits({
      name:'PBKDF2',hash:'SHA-256',salt:new Uint8Array(seed),iterations:600000
    },material,256))]
  }
  if(!raw) return {locked:true,exists:!!box,sites}
  const key=await crypto.subtle.importKey('raw',new Uint8Array(raw),'AES-GCM',false,['encrypt','decrypt'])
  let rows
  try { rows=box?await openBox(key,box):[] }
  catch {throw Error('Wrong passphrase or damaged vault.')}
  const now=Date.now()
  const retention=[1,7,14,30,90].includes(m.days)?m.days:days
  if(m.op==='save'){
    const row={...m.row,id:crypto.randomUUID(),time:now}
    rows=policy.append(rows,row,retention,now)
    if(row.kind==='paste') await badge('!')
  }
  if(m.op==='delete') rows=rows.filter(r=>r.id!==m.id)
  if(m.op==='clear') rows=[]
  rows=policy.append(rows,null,retention,now)
  await local.set({box:await seal(key,rows),salt:seed,days:retention})
  if(m.op==='unlock') await session.set({raw})
  if(internal && m.op!=='expire') await badge('')
  return internal?{rows,sites,days:retention}:{}
}
let queue=Promise.resolve()
function enqueue(m,s){
  const result=queue.then(()=>handle(m,s))
  queue=result.catch(()=>m.op==='unlock'?undefined:badge('ERR'))
  return result
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
  enqueue(m,s).then(reply,e=>reply({error:e.message}))
  return true
})
chrome.runtime.onStartup.addListener(()=>badge('OFF'))
chrome.runtime.onInstalled.addListener(()=>chrome.alarms.create('expiry',{periodInMinutes:60}))
chrome.alarms.onAlarm.addListener(()=>enqueue({op:'expire'},{url:chrome.runtime.getURL('popup.html')}))

