;(() => {
  if (globalThis.vaultActive) return
  globalThis.vaultActive = true
  const pending = new Map()
  function identify(el, value) {
    if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) ||
        el.disabled || el.readOnly || !el.getClientRects().length ||
        el.autocomplete==='off' || el.form?.autocomplete==='off' ||
        el.form?.querySelector('input[type=password]')) return
    const label = el.labels?.[0]?.innerText || el.getAttribute('aria-label') ||
      el.placeholder || el.name || el.id || 'Untitled field'
    const hint = [label,el.id,el.name,el.autocomplete,el.placeholder,el.getAttribute('aria-label')].join(' ')
    if (!policy.eligible(el.type,hint,location.pathname,value)) return
    const route = location.origin + location.pathname
    return {label:label.slice(0,120),route,key:JSON.stringify([route,el.type,el.form?.id,el.id,el.name,label.slice(0,120)])}
  }
  function send(el, value, kind) {
    const meta = identify(el,value)
    if (!meta || !value.trim()) return
    chrome.runtime.sendMessage({op:'save',row:{...meta,value,kind}}).catch(()=>{})
  }
  function flush(el) {
    if (!pending.has(el)) return
    clearTimeout(pending.get(el))
    pending.delete(el)
    send(el,el.value,'edit')
  }
  document.addEventListener('input', e=>{
    const el=e.target
    if (!e.isTrusted || !identify(el,el.value)) return
    clearTimeout(pending.get(el))
    pending.set(el,setTimeout(()=>flush(el),450))
  },true)
  document.addEventListener('focusout', e=>flush(e.target),true)
  addEventListener('pagehide',()=>[...pending.keys()].forEach(flush))
  document.addEventListener('paste', e=>{
    const el=e.target
    if (!e.isTrusted || !identify(el,el.value) || el.maxLength<0) return
    const text=e.clipboardData?.getData('text/plain')?.replace(/\r\n/g,'\n')
    if (!text) return
    const full=el.value.slice(0,el.selectionStart)+text+el.value.slice(el.selectionEnd)
    if (full.length>el.maxLength && identify(el,full)) {
      setTimeout(()=>{if(!e.defaultPrevented && el.value!==full) send(el,full,'paste')},0)
    }
  },true)
  chrome.runtime.onMessage.addListener((m,_,reply)=>{
    if(m.op!=='restore') return
    const matches=[...document.querySelectorAll('textarea,input')].filter(el=>
      identify(el,m.value)?.key===m.key && identify(el,el.value))
    if(matches.length!==1) return reply('No unique matching field. Use Copy instead.')
    const el=matches[0]
    if(el.value.trim()) return reply('Field contains text. Clear it first or use Copy.')
    if(el.maxLength>=0 && m.value.length>el.maxLength) return reply('Over the field limit. Use Copy to edit first.')
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,m.value)
    el.dispatchEvent(new Event('input',{bubbles:true}))
    el.dispatchEvent(new Event('change',{bubbles:true}))
    el.focus()
    reply(el.value===m.value?'Inserted. Check the answer before submitting.':'Site changed the answer. Check it.')
  })
})()
