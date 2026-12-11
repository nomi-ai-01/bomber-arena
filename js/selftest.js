/* Console self-test. Open DevTools and run:  bomberSelfTest()  */
import { STAGES, HEROES, ITEMS, ENEMY_TYPES, BOSSES, ACHIEVEMENTS, allModelNames, modelFiles, WORLDS } from './config.js';
import { buildStage, validateLayout } from './stages.js';
import { ICONS } from './icons.js';
import { KEYS } from './i18n.js';

export const icons_ok = true;
window.bomberSelfTest = async () => {
  const problems = [], rows = [];
  STAGES.forEach((d, i) => {
    let bricks = 0;
    for (const salt of [0, 1, 2, 3, 17, 99]) {
      const L = buildStage(d, salt), p = validateLayout(d, L); bricks = L.bricks;
      if (p.length) problems.push('Stage ' + (i + 1) + ' ' + d.name + ' (salt ' + salt + '): ' + p.join('; '));
    }
    rows.push({ stage: i + 1, name: d.name, world: WORLDS[d.world].name, mission: d.boss ? 'boss' : d.mission, bricks });
  });
  const missing = [];
  for (const n of allModelNames()) {
    for (const u of modelFiles(n)) { const ok = await fetch(u, { method: 'HEAD' }).then(r => r.ok).catch(() => false); if (!ok) missing.push(u); }
  }
  if (missing.length) problems.push('Missing model files: ' + missing.join(', '));
  const ic = new Set([...Object.values(ITEMS).map(x => x.icon), ...Object.values(ENEMY_TYPES).map(x => x.icon), 'crown', 'skull', 'clock', 'coin', 'heart', 'tower', 'flame']);
  ic.forEach(n => { if (!ICONS[n]) problems.push('Missing icon: ' + n); });
  Object.keys(KEYS.EN).forEach(k => { if (!KEYS.RM[k]) problems.push('Roman Urdu translation missing: ' + k); });
  ACHIEVEMENTS.forEach(a => { if (!a.key) problems.push('Achievement without key ' + a.id); });
  HEROES.forEach(h => { if (h.unlock.t === 'ach' && !ACHIEVEMENTS.find(a => a.id === h.unlock.id)) problems.push('Hero ' + h.id + ' needs missing achievement'); });
  Object.values(BOSSES).forEach(b => { if (!allModelNames().includes(b.model)) problems.push('boss model not listed: ' + b.model); });
  console.table(rows);
  console.log(problems.length ? 'PROBLEMS:\n' + problems.join('\n') : 'ALL CHECKS PASSED: ' + STAGES.length + ' stages x 6 seeds, ' + allModelNames().length + ' models, icons, translations.');
  return { problems, models: allModelNames().length, stages: STAGES.length };
};
