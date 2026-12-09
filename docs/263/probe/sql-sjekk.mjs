// 263: leser supabase-migration-263-data-rev.sql og sjekker formen (ingen database).
//   node docs/263/probe/sql-sjekk.mjs
import fs from 'node:fs';
const sql = fs.readFileSync('supabase-migration-263-data-rev.sql', 'utf8');
const laas = fs.readFileSync('supabase-migration-prosjektlaas.sql', 'utf8');
const ut = [];
const sjekk = (navn, ok) => ut.push((ok ? 'OK   ' : 'FEIL ') + navn);
const ukomm = sql.split('\n').filter(l => !l.trim().startsWith('--')).join('\n');
sjekk('ren ASCII', !/[^\x00-\x7F]/.test(sql));
sjekk('fem kolonner, alle «add column if not exists»',
  ['data_rev', 'data_saved_by', 'data_saved_by_name', 'data_saved_at', 'data_save_id'].every(k => new RegExp('add column if not exists ' + k + '\\s').test(ukomm)));
sjekk('data_rev er bigint not null default 0', /data_rev\s+bigint not null default 0/.test(ukomm));
sjekk('trigger «before update of data … for each row»',
  /create trigger romtegner_projects_rev_guard_trg\s+before update of data on public\.romtegner_projects\s+for each row/.test(ukomm));
sjekk('drop trigger if exists før create (kan kjøres to ganger)', /drop trigger if exists romtegner_projects_rev_guard_trg[\s\S]*create trigger romtegner_projects_rev_guard_trg/.test(ukomm));
sjekk('funksjonene er «create or replace»', (ukomm.match(/create or replace function/g) || []).length === 2);
const laasNavn = (laas.match(/create trigger (\w+)/) || [])[1];
sjekk('låsetriggeren heter ' + laasNavn + ' og sorteres FØR 263-triggeren', !!laasNavn && laasNavn < 'romtegner_projects_rev_guard_trg');
sjekk('lavere format avvises (FORMAT_FOR_GAMMELT)', /if v_new < v_old then\s+raise exception 'FORMAT_FOR_GAMMELT'/.test(ukomm));
sjekk('manglende _format regnes som 0', /jsonb_typeof\(d -> '_format'\) = 'number'[\s\S]*else 0 end/.test(ukomm));
sjekk('revisjonen settes fra OLD + 1 (ikke fra klienten)', /new\.data_rev\s+:= coalesce\(old\.data_rev, 0\) \+ 1/.test(ukomm));
sjekk('gammel lagre-id nulles', /if new\.data_save_id is not distinct from old\.data_save_id then\s+new\.data_save_id := null/.test(ukomm));
sjekk('auth.users leses ikke', !/auth\.users/.test(ukomm));
sjekk('ingen policy, grant eller service_role (RLS urørt)', !/create policy|drop policy|alter policy|\bgrant\b|service_role|security definer/i.test(ukomm));
sjekk('ingen delete/truncate/drop table/drop column i det som kjøres', !/\bdelete from\b|\btruncate\b|drop table (?!if exists pg_temp)|drop column/i.test(ukomm));
sjekk('FØR, ETTER og TEST skrives til resultattabellen', ["'FOR'", "'ETTER'", "'TEST'"].every(k => ukomm.includes(k)));
sjekk('testen rulles alltid tilbake (T0263)', /raise exception using errcode = 'T0263'[\s\S]*when sqlstate 'T0263' then null/.test(ukomm));
sjekk('tilbakerulling står i toppen', /TILBAKERULLING[\s\S]*drop trigger if exists romtegner_projects_rev_guard_trg/.test(sql));
sjekk('siste setning viser resultatet', /select del, navn, verdi from _resultat_263 order by nr;\s*$/.test(sql));
console.log(ut.join('\n'));
console.log(ut.every(l => l.startsWith('OK')) ? 'ALT OK (' + ut.length + ')' : 'FEIL FINNES');
