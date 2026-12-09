// 264: starter serve-varmeplan.js fra arbeidskopien på en egen port, for å prøve den NYE tjenerkoden
// (ruten /vendor/ og .woff2). Tjeneren på 4000 har stått siden oktober og kjører gammel kode.
//   node docs/264/probe/server.cjs 4064
process.env.PORT = process.argv[2] || '4064';
require('../../../serve-varmeplan.js');
