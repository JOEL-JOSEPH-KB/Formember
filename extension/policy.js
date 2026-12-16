globalThis.policy = {
  // Use Unicode code points so edits do not split surrogate pairs.
  changedSpan(a,b) {
    const left=Array.from(a), right=Array.from(b)
    let start=0, end=0
    const limit=Math.min(left.length,right.length)
    while(start<limit && left[start]===right[start]) start++
    while(end<limit-start && left.at(-1-end)===right.at(-1-end)) end++
    return [left,right].map(parts=>parts.slice(start,parts.length-end).join(''))
  },
  eligible(type, hint, path, value) {
    return ['text','textarea'].includes(type) && value.length <= 50000 &&
      !/passw|passwd|passcode|passphrase|secret|token|api.?key|private.?key|recovery|otp|one.time|2fa|cvv|cvc|cc-|credit|debit|card.?number|iban|routing|bank|ssn|aadhaar|tax.?id|captcha|verification|security.?code|\bpin\b|birth|phone|email|username|e-mail|address/i.test(hint) &&
      !/login|log-in|sign.?in|password|reset|checkout|billing|payment|auth|2fa|banking/i.test(path) &&
      !/(?:\d[ -]?){13,19}|-----BEGIN .*PRIVATE KEY|^\s*\d{3,10}\s*$/.test(value)
  },
  append(rows, item, days, now) {
    const live = rows.filter(r => now-r.time < days*86400000)
    if (!item) return live
    const last = live.find(r => r.key === item.key)
    if (last?.value === item.value && last.kind === item.kind) return live
    if (last && last.kind === 'edit' && item.kind === 'edit' &&
        now-last.time < 30000 && item.value.startsWith(last.value))
      live.splice(live.indexOf(last),1)
    let count=0, size=0
    return [item,...live].filter(r=>r.key!==item.key || ++count<=15)
      .slice(0,250).filter(r=>(size+=JSON.stringify(r).length)<=900000)
  }
}
