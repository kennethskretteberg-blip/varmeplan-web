// 283: kjører hele suiten (docs/198/probe/alle.mjs) med argumenter i stedet for miljøvariabler.
//   node -e ' import("./docs/283/probe/alle.mjs") ' x <adresse> <foer|etter>   → docs/283/probe/alle-<tag>.json
process.env.URL0 = process.argv[2] + '/';
process.env.TAG = '../../283/probe/alle-' + process.argv[3];
await import('../../198/probe/alle.mjs');
