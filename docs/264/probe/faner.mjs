// 264: lister fanene i headless Chrome (9333), med lastetilstand og antall forespørsler til /vendor/ (= åpnet av 264).
//   node docs/264/probe/faner.mjs                  → bare liste
//   node docs/264/probe/faner.mjs lukk <id> …      → lukker de navngitte fanene
const liste = await (await fetch('http://127.0.0.1:9333/json/list')).json();
const [hva, ...ider] = process.argv.slice(2);
for (const t of liste) {
  let info = '';
  if (t.type === 'page' && t.webSocketDebuggerUrl) {
    try {
      const ws = new WebSocket(t.webSocketDebuggerUrl);
      await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
      info = await Promise.race([new Promise(res => { ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id === 1) res(JSON.stringify(m.result && m.result.result && m.result.result.value)); };
        ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { returnByValue: true, expression: `({ tilstand: document.readyState, vendor: performance.getEntriesByType('resource').filter(e => e.name.includes('/vendor/')).length, alder_s: Math.round(performance.now() / 1000) })` } })); }),
        new Promise(res => setTimeout(() => res('svarer ikke'), 3000))]);
      ws.close();
    } catch (e) { info = 'ingen kontakt'; }
  }
  console.log(t.id, t.type, t.url.slice(0, 70), info);
}
if (hva === 'lukk') for (const id of ider) { const r = await fetch('http://127.0.0.1:9333/json/close/' + id); console.log('lukket', id, r.status); }
process.exit(0);
