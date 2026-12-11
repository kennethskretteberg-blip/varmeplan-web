// 280: prøvetjener. Arbeidskopien (wc) eller en bestemt commit på rota (som docs/270/probe/server-ref.cjs).
//   node -e ' require("./docs/280/probe/server.cjs") ' 4281 wc
//   node -e ' require("./docs/280/probe/server.cjs") ' 4280 ea3e0be
const i = process.argv.findIndex(a => /^\d+$/.test(a) && a.length >= 4);
const port = process.argv[i], ref = process.argv[i + 1] || 'wc';
if (ref === 'wc') { process.env.PORT = port; require('../../../serve-varmeplan.js'); }
else { process.argv = [process.argv[0], 'x', port, ref]; require('../../270/probe/server-ref.cjs'); }
