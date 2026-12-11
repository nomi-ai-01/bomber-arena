/* Tiny translation layer. 'en' = English, 'rm' = Roman Urdu. Missing keys fall back to English. */
const EN = {
  play: 'Play', modes: 'Modes', heroes: 'Heroes', shop: 'Shop', daily: 'Daily', settings: 'Settings', leaderboard: 'Ranks', achievements: 'Awards', back: 'Back',
  campaign: 'Campaign', survival: 'Survival', battle: 'Battle', coop: 'Co-op 2P', timeattack: 'Time Attack', dailyChallenge: 'Daily Challenge',
  campaignD: 'Clear 28 stages in 7 worlds', survivalD: 'Endless waves. How long can you last?', battleD: 'Free-for-all against 3 bots', coopD: 'Two players on one screen', timeattackD: 'Beat your best clear time', dailyD: 'A new arena every day',
  start: 'Start', resume: 'Resume', restart: 'Restart', home: 'Home', next: 'Next stage', retry: 'Retry', paused: 'Paused', victory: 'Stage cleared!', defeat: 'You were defeated', gameOver: 'Game over', draw: 'Draw',
  score: 'Score', best: 'Best', time: 'Time', coins: 'Coins', stars: 'Stars', lives: 'Lives', wave: 'Wave', enemies: 'Enemies', world: 'World', stage: 'Stage', mission: 'Mission',
  m_clear: 'Defeat all enemies, then reach the exit', m_timed: 'Clear the stage before time runs out', m_coins: 'Collect all {n} coins', m_survive: 'Survive until the timer ends', m_defend: 'Protect the crystal core', m_boss: 'Defeat the boss and reach the exit', m_survival: 'Survive endless waves', m_battle: 'Be the last one standing',
  locked: 'Locked', unlocked: 'Unlocked', owned: 'Owned', equipped: 'Equipped', equip: 'Equip', buy: 'Buy', select: 'Select', notEnough: 'Not enough coins', needStars: 'Needs {n} stars', needAch: 'Unlock the "{n}" award',
  tint: 'Tints', aura: 'Auras', stats: 'Stats', speed: 'Speed', bombs: 'Bombs', range: 'Range', shield: 'Shield', fuse: 'Fuse', coinBonus: 'Coin bonus',
  music: 'Music', sfx: 'Sound effects', vibration: 'Vibration', quality: 'Graphics', qAuto: 'Auto', qLow: 'Low', qMed: 'Medium', qHigh: 'High', camera: 'Camera', camAngled: 'Angled', camTop: 'Top', camChase: 'Chase',
  controls: 'Controls', cJoy: 'Joystick', cDpad: 'D-pad', cSwipe: 'Swipe', ctrlSize: 'Control size', leftHand: 'Left-handed', language: 'Language', colorblind: 'Colour-blind mode', reduceMotion: 'Reduce motion', difficulty: 'Bot difficulty',
  name: 'Player name', saveCode: 'Save code', export: 'Export', import: 'Import', offline: 'Download for offline', reset: 'Reset progress', install: 'Install app', about: 'About',
  tutorial1: 'Move with the joystick or WASD / arrow keys', tutorial2: 'Drop a bomb with the bomb button or Space', tutorial3: 'Blow up a brick, then run away from the blast!', tutorial4: 'Defeat the enemy and reach the exit', skip: 'Skip',
  claim: 'Claim', claimed: 'Claimed', streak: 'Day streak', dailyMissions: 'Daily missions', reward: 'Reward', today: 'Today',
  exitOpen: 'EXIT OPEN!', hintBricks: 'Break bricks to find power-ups', hintExit: 'Reach the exit!', hintEnemies: 'Defeat all enemies', hintCoins: 'Collect the coins', hintSurvive: 'Survive!', hintDefend: 'Protect the core!', hintBoss: 'Defeat the boss!',
  shrinking: 'Arena is shrinking!', newBest: 'New best!', loading: 'Loading...', update: 'Update available - tap to reload', yourName: 'Your name', save: 'Save', worldTop: 'World top', weekly: 'This week', local: 'On this device',
  confirmReset: 'Really erase all progress?', yes: 'Yes', no: 'No', copied: 'Copied!', imported: 'Imported!', invalid: 'Invalid code', offlineOk: 'Saved for offline play', offlineFail: 'Could not save everything',
  weak: 'Weak spot', onlineSoon: 'Offline - showing saved scores', rank: 'Rank', wavesReached: 'Waves reached', bestTime: 'Best time', par: 'Par', hits: 'Hits', kills: 'Kills',
  cleared: 'cleared', allStars: 'All stars!', tip: 'Tip'
};
const RM = {
  play: 'Khelo', modes: 'Modes', heroes: 'Heroes', shop: 'Dukaan', daily: 'Rozana', settings: 'Settings', leaderboard: 'Ranks', achievements: 'Inaam', back: 'Wapas',
  campaign: 'Campaign', survival: 'Survival', battle: 'Muqabla', coop: 'Co-op 2P', timeattack: 'Time Attack', dailyChallenge: 'Rozana Challenge',
  campaignD: '7 worlds mein 28 stages jeeto', survivalD: 'Be-intiha waves. Kitni der tiko ge?', battleD: '3 bots ke khilaf muqabla', coopD: 'Ek screen par do khilari', timeattackD: 'Apna best time todo', dailyD: 'Har roz naya arena',
  start: 'Shuru', resume: 'Jari rakho', restart: 'Dobara shuru', home: 'Home', next: 'Agla stage', retry: 'Dobara koshish', paused: 'Ruka hua', victory: 'Stage jeet liya!', defeat: 'Aap haar gaye', gameOver: 'Game khatam', draw: 'Barabar',
  score: 'Score', best: 'Best', time: 'Waqt', coins: 'Sikkay', stars: 'Sitaray', lives: 'Jaanen', wave: 'Wave', enemies: 'Dushman', world: 'World', stage: 'Stage', mission: 'Mission',
  m_clear: 'Sab dushman khatam karo, phir exit tak pohncho', m_timed: 'Waqt khatam hone se pehle stage jeeto', m_coins: 'Saray {n} sikkay jama karo', m_survive: 'Timer khatam hone tak zinda raho', m_defend: 'Crystal core ki hifazat karo', m_boss: 'Boss ko haraao aur exit tak jao', m_survival: 'Be-intiha waves mein zinda raho', m_battle: 'Aakhri bachne wale bano',
  locked: 'Band', unlocked: 'Khul gaya', owned: 'Apka', equipped: 'Lagaya hua', equip: 'Lagao', buy: 'Kharido', select: 'Chuno', notEnough: 'Sikkay kam hain', needStars: '{n} sitaray chahiye', needAch: '"{n}" inaam jeeto',
  tint: 'Rang', aura: 'Aura', stats: 'Stats', speed: 'Raftar', bombs: 'Bomb', range: 'Range', shield: 'Dhaal', fuse: 'Fuse', coinBonus: 'Sikkon ka bonus',
  music: 'Music', sfx: 'Awaaz', vibration: 'Vibration', quality: 'Graphics', qAuto: 'Auto', qLow: 'Kam', qMed: 'Darmiyana', qHigh: 'Ziyada', camera: 'Camera', camAngled: 'Tirchha', camTop: 'Upar se', camChase: 'Peecha',
  controls: 'Controls', cJoy: 'Joystick', cDpad: 'D-pad', cSwipe: 'Swipe', ctrlSize: 'Control ka size', leftHand: 'Ulta haath', language: 'Zaban', colorblind: 'Rang andhay mode', reduceMotion: 'Kam harkat', difficulty: 'Bots ki mushkil',
  name: 'Khilari ka naam', saveCode: 'Save code', export: 'Nikalo', import: 'Dalo', offline: 'Offline ke liye download', reset: 'Progress mita do', install: 'App install karo', about: 'Baray mein',
  tutorial1: 'Joystick ya WASD / arrow keys se chalo', tutorial2: 'Bomb button ya Space se bomb rakho', tutorial3: 'Ek eent tod kar blast se door bhaago!', tutorial4: 'Dushman ko haraao aur exit tak pohncho', skip: 'Chhor do',
  claim: 'Wasool karo', claimed: 'Wasool ho gaya', streak: 'Din ka silsila', dailyMissions: 'Rozana missions', reward: 'Inaam', today: 'Aaj',
  exitOpen: 'EXIT KHUL GAYA!', hintBricks: 'Power-ups ke liye eenten todo', hintExit: 'Exit tak pohncho!', hintEnemies: 'Sab dushman khatam karo', hintCoins: 'Sikkay jama karo', hintSurvive: 'Zinda raho!', hintDefend: 'Core bachao!', hintBoss: 'Boss ko haraao!',
  shrinking: 'Arena chhota ho raha hai!', newBest: 'Naya best!', loading: 'Load ho raha hai...', update: 'Naya version hai - reload ke liye tap karo', yourName: 'Apka naam', save: 'Save', worldTop: 'Duniya ke top', weekly: 'Is hafte', local: 'Is device par',
  confirmReset: 'Sara progress mita dein?', yes: 'Haan', no: 'Nahi', copied: 'Copy ho gaya!', imported: 'Import ho gaya!', invalid: 'Ghalat code', offlineOk: 'Offline ke liye save ho gaya', offlineFail: 'Sab save nahi ho saka',
  cleared: 'jeet liya', allStars: 'Saray sitaray!', tip: 'Mashwara',
  weak: 'Kamzori', onlineSoon: 'Offline - saved scores dikha rahe hain', rank: 'Rank', wavesReached: 'Waves', bestTime: 'Best waqt', par: 'Par', hits: 'Hits', kills: 'Maray'
};
const D = { en: EN, rm: RM };
let lang = 'en';
export const setLang = l => { lang = D[l] ? l : 'en'; document.documentElement && (document.documentElement.lang = lang === 'rm' ? 'ur-Latn' : 'en'); };
export const getLang = () => lang;
export const t = (k, vars) => {
  let s = (D[lang] && D[lang][k]) || EN[k] || k;
  if (vars) for (const v in vars) s = s.replace('{' + v + '}', vars[v]);
  return s;
};
export const KEYS = { EN, RM };
