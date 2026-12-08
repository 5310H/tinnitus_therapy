/* Versioned, local-only pitch history. */
(function () {
  const KEY = 'tts_pitch_stability_history';
  const valid = x => x && typeof x.id === 'string' && Number.isFinite(+x.frequency) && +x.frequency >= 20 && +x.frequency <= 20000 && ['left','right','both','unspecified'].includes(x.ear);
  function read() {
    try { const v = JSON.parse(localStorage.getItem(KEY) || '{"version":1,"measurements":[]}'); return { version: 1, measurements: Array.isArray(v.measurements) ? v.measurements.filter(valid) : [] }; }
    catch (_) { return { version: 1, measurements: [] }; }
  }
  function write(data) { localStorage.setItem(KEY, JSON.stringify({ version: 1, measurements: data })); }
  window.PitchHistory = {
    all: () => read().measurements,
    save: m => { const a=read().measurements; const dupe=a.find(x=>x.source===m.source&&x.ear===m.ear&&+x.frequency===+m.frequency&&Date.now()-new Date(x.date).getTime()<5000); if(dupe) return dupe; const x={id:crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random(),date:new Date().toISOString(),frequency:+m.frequency,ear:m.ear||'unspecified',source:m.source||'Manual entry',confidence:m.confidence||'',repeatCount:Math.max(1,+m.repeatCount||1),notes:m.notes||''}; if(!valid(x)) throw Error('Frequency must be between 20 and 20,000 Hz.'); a.push(x); write(a); return x; },
    remove: id => write(read().measurements.filter(x=>x.id!==id)),
    update: (id, changes) => { const a=read().measurements.map(x=>x.id===id?{...x,...changes,frequency:+(changes.frequency??x.frequency)}:x); if(a.some(x=>!valid(x))) throw Error('Invalid frequency or ear.'); write(a); },
    stats: ear => { const a=read().measurements.filter(x=>x.ear===ear).sort((x,y)=>new Date(x.date)-new Date(y.date)), v=a.map(x=>x.frequency).sort((x,y)=>x-y); if(!v.length)return {count:0}; const q=p=>{const i=(v.length-1)*p,lo=Math.floor(i),f=i-lo;return v[lo]*(1-f)+v[Math.min(lo+1,v.length-1)]*f}; const mean=v.reduce((s,x)=>s+x,0)/v.length; return {count:v.length,mean,median:q(.5),min:v[0],max:v.at(-1),range:v.at(-1)-v[0],sd:Math.sqrt(v.reduce((s,x)=>s+(x-mean)**2,0)/v.length),iqr:q(.75)-q(.25),latest:a.at(-1),previous:a.at(-2)}; }
  };
})();
