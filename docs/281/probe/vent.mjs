// 281: venter til begge suitekjøringene er ferdige (høyst 9,5 min), så sammenlignes de.
import fs from 'node:fs';
const ferdig = () => ['foer', 'etter'].every(t => fs.existsSync('docs/281/probe/alle-' + t + '.json'));
for (let i = 0; i < 114 && !ferdig(); i++) await new Promise(r => setTimeout(r, 5000));
if (ferdig()) await import('./sammenlign.mjs'); else console.log('ikke ferdig ennå');
