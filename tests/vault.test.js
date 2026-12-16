const {test}=require('node:test')
const assert=require('node:assert/strict')
require('../extension/policy')
test('conservative exclusions',()=>{
  assert(policy.eligible('textarea','Essay','/apply','hello'))
  for(const type of ['password','number','hidden','email','tel','file'])
    assert(!policy.eligible(type,'Essay','/apply','abc'))
  for(const label of ['OTP','CC-number','security code','password','API key','PIN'])
    assert(!policy.eligible('text',label,'/apply','abc'))
  assert(!policy.eligible('text','answer','/checkout','abc'))
  assert(!policy.eligible('text','answer','/','4111 1111 1111 1111'))
})
test('paste and replacement survive typing, bounded history expires',()=>{
  let rows=[]
  const add=(value,time,kind='edit')=>rows=policy.append(rows,{value,key:'a',time,kind},1,time)
  add('long answer',1,'paste');add('long',2);add('longer',3);add('new',4)
  assert.deepEqual(rows.map(r=>r.value),['new','longer','long answer'])
  for(let i=10;i<50;i++)add(String(i),i)
  assert.equal(rows.length,15)
  assert.equal(policy.append(rows,null,1,86400100).length,0)
})
test('worker encrypts, isolates senders, serializes writes and locks',async()=>{
  const local={},session={}
  const area=o=>({get:async()=>({...o}),set:async data=>Object.assign(o,data),
    clear:async()=>{delete o.raw},setAccessLevel(){}})
  let listener
  const event={addListener(){}}
  global.importScripts=()=>{}
  global.chrome={storage:{local:area(local),session:area(session)},action:{setBadgeText(){}},
    runtime:{getURL:x=>'extension://id/'+x,onMessage:{addListener(f){listener=f}},onStartup:event,onInstalled:event},
    alarms:{onAlarm:event}}
  require('../extension/worker')
  const call=(op,data={},sender={url:'extension://id/popup.html'})=>new Promise(resolve=>listener({op,...data},sender,resolve))
  const origin='https://demo.test',sender={origin,frameId:0,tab:{}},pass='test passphrase only'
  await call('unlock',{pass})
  await call('sites',{sites:[origin]})
  const save=(key,s=sender)=>call('save',{row:{key,kind:'edit',route:origin+'/',value:'fictional essay'}},s)
  await Promise.all([save('a'),save('b'),save('c',{...sender,frameId:1}),save('d',{...sender,origin:'https://other.test'})])
  assert.equal((await call('read')).rows.length,2)
  assert(!JSON.stringify(local).includes('fictional essay'))
  assert.equal(await call('read',{},sender),undefined)
  await call('lock')
  await save('e')
  assert((await call('read')).locked)
  assert((await call('unlock',{pass:'wrong'})).error)
  assert.equal((await call('unlock',{pass})).rows.length,2)
  assert.equal((await call('clear')).rows.length,0)
})

test('changed span handles insertion, replacement and emoji',()=>{
  assert.deepEqual(policy.changedSpan('Hello world','Hello new world'),['','new '])
  assert.deepEqual(policy.changedSpan('a😀b','a😁b'),['😀','😁'])
  assert.deepEqual(policy.changedSpan('abc','ac'),['b',''])
})
