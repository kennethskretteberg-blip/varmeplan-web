// 277: mål kolonnene i auto-oppsettet.  node -e ' import("./docs/277/probe/maal.mjs") ' x <adresse>
import { openPage, sov } from '../../198/probe/cdp.mjs';
const p = await openPage(null);
await p.goto(process.argv[2] + '/?dev'); await sov(8000);
console.log(JSON.stringify(await p.eval(`(() => { const th = [...document.querySelectorAll('#pl-table thead th')];
  const cs = getComputedStyle(th[0]);
  return { paa: document.getElementById('pl-table').classList.contains('pl-cols-on'), w: th.map(t => t.getBoundingClientRect().width), pad: cs.padding, bs: cs.boxSizing, wrap: document.querySelector('#pl-table').parentNode.clientWidth, tabell: document.getElementById('pl-table').scrollWidth, act: _plColActW(), ls: localStorage.getItem('varmeplan_pl_cols'), prof: _currentProfile && _currentProfile.prefs }; })()`)));
await p.close(); process.exit(0);
