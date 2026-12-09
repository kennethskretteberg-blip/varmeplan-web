// 265: rask sjekk — laster siden, viser JS-feil og kjører et uttrykk.
//   node docs/265/probe/sjekk.mjs <adresse> [uttrykk] [ventetid ms]
import { openPage, sov } from '../../198/probe/cdp.mjs';
const url = process.argv[2] || 'http://localhost:4066/?dev';
const expr = process.argv[3] || '({ bruker: !!_currentUser, org: _userOrg && _userOrg.name, flagg: _offFlagg(), utenNett: _offUtenNett, prosjekter: (_cachedProjects || []).length })';
const vent = Number(process.argv[4] || 6000);
const p = await openPage(null);
await p.send('Log.enable');
await p.goto(url);
await sov(vent);
const feil = p.events.filter(e => e.method === 'Runtime.exceptionThrown').map(e => (e.params.exceptionDetails.exception && e.params.exceptionDetails.exception.description || e.params.exceptionDetails.text || '').slice(0, 400));
const konsoll = p.events.filter(e => e.method === 'Runtime.consoleAPICalled' && (e.params.type === 'error' || e.params.type === 'warning')).map(e => e.params.type + ': ' + e.params.args.map(a => a.value || a.description || '').join(' ').slice(0, 300));
let verdi; try { verdi = await p.eval(expr); } catch (e) { verdi = 'EVAL-FEIL: ' + e.message; }
console.log(JSON.stringify({ feil, konsoll: konsoll.slice(0, 15), verdi }, null, 1));
await p.close();
