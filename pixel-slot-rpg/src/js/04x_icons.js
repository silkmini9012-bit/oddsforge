/* ================================================================
   R30: one pixel icon set — 16×16 art, drawn once per (icon, tint) to a data URL and shown at an integer scale
   (image-rendering: pixelated). Gear slots (12), the bottom tabs (7), stats, set emblems, drop-source watermarks, lock.
   Palette letters: o outline, w tint (grade / role colour), s tint shade, h highlight, m steel, d steel dark,
   b leather, n leather dark, g gold, y gold dark, r red, c cyan. No emoji, no files.
   ================================================================ */
const PIX_ART = {
  wpn: ['.............ooo', '............ohho', '...........ohwo.', '..........ohwo..', '.........ohwo...', '........ohwo....', '.......ohwso....', '..oo..ohwso.....', '..ogooswso......', '...ogsso........', '....oyso........', '...obooyo.......', '..obo..oyo......', '.obo....oo......', 'obo.............', 'oo..............'],
  off: ['..oooooooooooo..', '.ommmmmmmmmmmmo.', '.omwwwwwwwwwwmo.', '.omwhwwwwwwwsmo.', '.omwhwwggwwwsmo.', '.omwwwggggwwsmo.', '.omwwwwggwwwsmo.', '.omwwwwggwwwsmo.', '..omwwwwwwwsmo..', '..omwwwwwwssmo..', '...omwwwwssmo...', '...omswwsssmo...', '....omsssssmo...', '.....omsssmo....', '......ommmo.....', '.......ooo......'],
  helm: ['................', '.....oooooo.....', '...oowwwwwwoo...', '..owwhhwwwwwwo..', '.owwhwwwwwwwwso.', '.owwwwwwwwwwwso.', '.owwwwwwwwwwsso.', '.ommmmmmmmmmmmo.', '.omdddoooodddmo.', '.omdoo....oodmo.', '.omdo......odmo.', '.omdo......odmo.', '.omddo....oddmo.', '..ommo....ommo..', '..ooo......ooo..'],
  armor: ['..ooo......ooo..', '.ommmo....ommmo.', '.ommwwoooowwmmo.', '.omwwwwggwwwwmo.', '..owhwwggwwwso..', '..owhwwwwwwwso..', '..owwwwggwwwso..', '..owwwwggwwwso..', '..owwwwwwwwwso..', '..ommmmmmmmmmo..', '..owwwwwwwwsso..', '..owwwwwwwwsso..', '..owwwssswwsso..', '..oooooooooooo..'],
  glove: ['.....o.o.o......', '....owowowo.....', '....owowowo.o...', '....owowowoowo..', '....owowowowwo..', '....ohwwwwwwwo..', '....ohwwwwwwso..', '....owwwwwwwso..', '.....owwwwwso...', '.....ommmmmmo...', '.....omdmdmdo...', '.....ommmmmmo...', '.....oooooooo...'],
  boots: ['....oooooo......', '....owwwwo......', '....ohwwso......', '....ohwwso......', '....owwwso......', '....ommmmo......', '....owwwso......', '....owwwsoooo...', '....ohwwwwwwsoo.', '...owwwwwwwwwsso', '...ommmmmmmmmmmo', '...oddddddddddo.', '....oooooooooo..'],
  ring: ['......oooo......', '.....ohhwwo.....', '....ohwwwwso....', '.....owwsso.....', '......oggo......', '....oogyygoo....', '...ogyo..oygo...', '..ogyo....oyyo..', '..ogo......oyo..', '..ogo......oyo..', '..ogyo....oyyo..', '...ogyo..oyyo...', '....ooyyyyoo....', '......oooo......'],
  ring2: ['......oooo......', '.....owwwwo.....', '....owhwwsso....', '.....owwsso.....', '....oommmmoo....', '...omdo..odmo...', '..omdo....odmo..', '..omo......odo..', '..omo......odo..', '..omdo....oddo..', '...omdo..oddo...', '....oodddddo....', '......oooo......'],
  neck: ['oo............oo', '.og..........go.', '.oyg........gyo.', '..oyg......gyo..', '...oyg....gyo...', '....oyg..gyo....', '.....oyggyo.....', '......oggo......', '.....owwwwo.....', '....owhwwwso....', '....ohwwwwso....', '....owwwwsso....', '.....owwsso.....', '......osso......', '.......oo.......'],
  ear: ['.....oooo.......', '....oggggo......', '...ogo..ogo.....', '...oyo...oo.....', '....oyo.........', '.....oyo........', '......ogo.......', '......ogo.......', '.....owwwo......', '....owhwwwo.....', '....ohwwwso.....', '....owwwsso.....', '.....owsso......', '......oso.......', '.......o........'],
  cape: ['....oooooooo....', '...oggwwwwggo...', '..owwwhwwwwwso..', '..owwhwwwwwwso..', '.owwwhwwwwwwsso.', '.owwhwwwwwwwsso.', '.owwhwwwwwwwsso.', '.owwwwwwwwwwsso.', 'owwwhwwwwwwwssso', 'owwwwwwwwwwwssso', 'owwwwwwwwwwsssso', 'owwwwswwwwswssso', 'oswwsoswwsoswsso', '.oo.o.oo.o.oo.o.'],
  belt: ['oooooooooooooooo', 'owwwwwoggggowwwo', 'ohhhhhogyyoohhho', 'owwwwwogyogowwwo', 'osssssogyogossso', 'osssssoggggossso', 'oooooooooooooooo'],
  t_go: ['oo............oo', 'ohho........ohho', '.ohmo......omho.', '..ohmo....omho..', '...ohmo..omho...', '....ohmoomho....', '.....ohmmho.....', '......ommo......', '.....omhhmo.....', '....omho.ohmo...', '..gg.oo...oo.gg.', '..oygo....ogyo..', '...ogyo..oygo...', '..obo......obo..', '.obo........obo.', '.oo..........oo.'],
  t_up: ['...........g....', '.........g.g.g..', '..........ggg...', '.........g.g.g..', '...........g....', '.oooooooooooo...', 'ommmmmmmmmmmmoo.', 'ohhhhmmmmmmmmmmo', '.oommmmmmmmmdoo.', '...oommmmmmdo...', '....ommmmmdo....', '....omdddddo....', '...ommmmmmmdo...', '..ommmmmmmmmdo..', '..oooooooooooo..'],
  t_reel: ['oooooooooooooooo', 'oggggggggggggggo', 'ogooooooooooooyo', 'ogohhhohhhohhhyo', 'ogohrhohchohghyo', 'ogohrhohchohghyo', 'ogohhhohhhohhhyo', 'ogooooooooooooyo', 'oyyyyyyyyyyyyyyo', 'oooooooooooooooo', '....omo..omo....', '....omo..omo....', '...ommmooommmo..', '...oooooooooo...'],
  t_book: ['...ooooooooooo..', '..obbbbbbbbbbbo.', '..obgbbbbbbbgbo.', '..obbbbggbbbbbo.', '..obbbgbbgbbbbo.', '..obbbgbbgbbbbo.', '..obbbbggbbbbbo.', '..obbbbbbbbbbbo.', '..obgbbbbbbbgbo.', '..onbbbbbbbbbbo.', '..ohhhhhhhhhhho.', '..ommmmmmmmmmmo.', '...ooooooooooo..'],
  t_dare: ['.oooooooooooo...', 'ohhhhhhhhhhhho..', '.ohddddddddho...', '.ohhhhhhhhhho...', '.ohddddddhhho...', '.ohhhhhhhhhho...', '.ohddddhhhhgo...', '.ohhhhhhhhggo...', '.ohddhhgohgo....', '.ohhhhhoggo.....', '.ohhhhhhgo.ho...', 'ohhhhhhhhhhhho..', '.oooooooooooo...'],
  t_hero: ['.....oooooo.....', '....owwwwwwo....', '...owwhwwwwso...', '...owoooooowo...', '...owommmmowo...', '...owmommomwo...', '...owmmmmmmwo...', '....owmmmmwo....', '...oowwwwwwoo...', '..owwwwggwwwso..', '.owwwwwggwwwsso.', '.owhwwwggwwwsso.', '.owhwwwggwwwsso.', '.oooooooooooooo.'],
  t_nem: ['....oooooooo....', '...ohhhhhhhmo...', '..ohhhhhhhhhmo..', '..ohhhhhhhhhmo..', '..ohoooohooomo..', '..ohorrohorromo.', '..ohoooohooomo..', '..ohhhhoohhhmo..', '...ohhhoohhmo...', '...ohmhmhmhmo...', '....omomomoo....', '....oooooooo....'],
  s_atk: ['.......oo.......', '......ohmo......', '......ohmo......', '......ohmo......', '......ohmo......', '......ohmo......', '......ohmo......', '......ohmo......', '...oooohmoooo...', '...oggggggggo...', '...oooobnoooo...', '......obno......', '......obno......', '.....ogggyo.....', '......oooo......'],
  s_hp: ['..ooo......ooo..', '.orrro....orrro.', 'orhhrrroorrrrrso', 'orhrrrrrrrrrrrso', 'orrrrrrrrrrrrrso', 'orrrrrrrrrrrrsso', '.orrrrrrrrrrsso.', '..orrrrrrrrsso..', '...orrrrrrsso...', '....orrrrsso....', '.....orrsso.....', '......orso......', '.......oo.......'],
  s_aspd: ['.........oooo...', '........oggyo...', '.......oggyo....', '......oggyo.....', '.....oggyo......', '....oggggoooo...', '...ogggggggyo...', '...oooooggyo....', '.......oggyo....', '......oggyo.....', '.....oggyo......', '.....ogyo.......', '....ogyo........', '....oyo.........', '....oo..........'],
  s_spd: ['..........ooo...', '....ooooo.ohho..', '....ommmo.ohhho.', '....ommmooohhho.', '....ommmohhhho..', '....ommmoohhoo..', '....ommmmmooo...', '....ommmmmmoooo.', '...ommmmmmmmmmo.', '...odddddddddo..', '....oooooooooo..'],
  s_crit: ['.....oooooo.....', '...oorrrrrroo...', '..orrhhhhhhrro..', '.orrhhrrrrhhrro.', '.orhhrrhhrrhhro.', '.orhrrhhhhrrhro.', '.orhrhhrrhhrhro.', '.orhrhhrrhhrhro.', '.orhrrhhhhrrhro.', '.orhhrrhhrrhhro.', '.orrhhrrrrhhrro.', '..orrhhhhhhrro..', '...oorrrrrroo...', '.....oooooo.....'],
  s_slot: ['.......oo.......', '......ogyo......', '......ogyo......', '.....ogggyo.....', 'oooooogggyoooooo', 'ogggggghgggggyyo', '.ogggghhggggyyo.', '..ogggggggggyo..', '...ogggggggyo...', '...ogggoogggyo..', '..ogggo..oggyo..', '..oggo....ogyo..', '.oggo......oyo..', '.ooo........oo..'],
  e_storm: ['.........oooo...', '........owwso...', '.......owwso....', '......owwso.....', '.....owwso......', '....owwwwoooo...', '...owwwwhwwso...', '...oooooowso....', '.......owwso....', '......owwso.....', '.....owwso......', '.....owso.......', '....owso........', '....oso.........', '....oo..........'],
  e_wall: ['.ooo.oooo.ooo.', '.owo.owwo.owo.', '.owoooswooowo.', '.owwwwwwwwwwo.', '..owhwwwwwso..', '..owhwwwwwso..', '..owwwoowwso..', '..owwo..owso..', '..owwo..owso..', '..owwwwwwwso..', '..owhwwwwwso..', '.owwwwwwwwwso.', '.oooooooooooo.'],
  e_moon: ['.....oooo.......', '...oowwwwo......', '..owwwhoo.......', '.owwwho.........', '.owwho..........', 'owwwho..........', 'owwho...........', 'owwho...........', 'owwwho..........', 'owwwwho.........', '.owwwwhoo.......', '.owwwwwwhoooo...', '..owwwwwwwwwwo..', '...oowwwwwwoo...', '.....oooooo.....'],
  e_neb: ['.......o.......', '......owo......', '......owo......', '.....owhwo.....', 'oooooowhwoooooo', '.owwwwhhhwwwwo.', '..owwhhhhhwwo..', '...owwhhhwwo...', '...owwwowwwo...', '..owwwo.owwwo..', '..owwo...owwo..', '.owo.......owo.', '.oo.........oo.'],
  w_elite: ['..o...oo...o....', '..oo.oggo.oo....', '..ogoogyoogo....', '..oggggggggo....', '..oooooooooo....', '...ohhhhhhmo....', '..ohoohhoohmo...', '..ohrrohorrmo...', '..ohoohhoohmo...', '...ohhoohhmo....', '...ohmhmhmo.....', '....ooooooo.....'],
  w_chest: ['..oooooooooooo..', '.obbbbbbbbbbbbo.', '.obnnnnnnnnnnbo.', '.obbbbbbbbbbbbo.', '.oggggoggoggggo.', '.obbbbogyobbbbo.', '.obbbbooooobbbo.', '.obbbbbbbbbbbbo.', '.onnnnnnnnnnnno.', '.oggggggggggggo.', '.oooooooooooooo.'],
  lock: ['.....oooooo.....', '....ommmmmmo....', '....omo..omo....', '....omo..omo....', '...oooooooooo...', '...oggggggggo...', '...ogyyooyygo...', '...ogyyooyygo...', '...ogyyyoyygo...', '...oyyyyyyyyo...', '...oooooooooo...'],
};
const PIX_PAL = { o: '#120c18', h: '#fff8e0', m: '#b8b0c8', d: '#6a6078', b: '#7a4a2a', n: '#4a2a18', g: '#ffd166', y: '#b07a20', r: '#e0424a', c: '#8ee6ff' };
const PIX_URL = {};
function pixShade(hex, k) { const n = parseInt(hex.slice(1), 16); const f = function (v) { return Math.round(v * k).toString(16).padStart(2, '0'); }; return '#' + f(n >> 16 & 255) + f(n >> 8 & 255) + f(n & 255); }
// a 16×16 data URL; art centred by its size; tint drives w / s
function pixURL(name, tint) {
  const key = name + '|' + (tint || ''); if (PIX_URL[key]) return PIX_URL[key];
  const art = PIX_ART[name] || PIX_ART.ring, w = Math.max.apply(null, art.map(function (r) { return r.length; })), h = art.length;
  const ox = (16 - w) >> 1, oy = (16 - h) >> 1, t = tint || '#7a5cff', sh = pixShade(t, 0.55);
  const cv = document.createElement('canvas'); cv.width = 16; cv.height = 16; const cx = cv.getContext('2d');
  for (let y = 0; y < h; y++) for (let x = 0; x < art[y].length; x++) {
    const ch = art[y][x]; if (ch === '.') continue;
    cx.fillStyle = ch === 'w' ? t : ch === 's' ? sh : (PIX_PAL[ch] || t); cx.fillRect(ox + x, oy + y, 1, 1);
  }
  PIX_URL[key] = cv.toDataURL();
  return PIX_URL[key];
}
// as an inline element (no child nodes): <i class="px"> with the image as its background
function pix(name, sc, tint, cls) { const s = 16 * (sc || 2); return '<i class="px ' + (cls || '') + '" style="width:' + s + 'px;height:' + s + 'px;background-image:url(' + pixURL(name, tint) + ')"></i>'; }
function pixBg(name, tint) { return 'background-image:url(' + pixURL(name, tint) + ')'; }
// the bottom tabs: one fixed tint each (gold frame when chosen comes from CSS)
const TAB_PIX = { go: ['t_go', '#b8b0c8'], up: ['t_up', '#b8b0c8'], reel: ['t_reel', '#ffd166'], book: ['t_book', '#7a4a2a'], dare: ['t_dare', '#fff8e0'], hero: ['t_hero', '#7a5cff'], nem: ['t_nem', '#fff8e0'] };
// stat rows (the 7 on the hero plate, plus the rest for compare lines)
const STAT_PIX = { atk: ['s_atk', 0], hp: ['s_hp', 0], hpP: ['s_hp', 0], dr: ['off', '#8ea6c8'], aspd: ['s_aspd', 0], spd: ['s_spd', 0], crit: ['s_crit', 0], critD: ['s_crit', 0], slot: ['s_slot', 0], eva: ['cape', '#6a8fb0'], gauge: ['s_slot', 0], soul: ['ring2', '#c9b8ff'], gold: ['s_slot', 0], vamp: ['s_hp', 0], dash: ['s_spd', 0], boss: ['w_elite', 0] };
function statPix(k, sc) { const P = STAT_PIX[k] || ['s_slot', 0]; return pix(P[0], sc || 1, P[1] || undefined, 'st'); }
const SET_PIX = [['e_storm', '#8ee6ff'], ['e_wall', '#b8b0c8'], ['e_moon', '#e0424a'], ['e_neb', '#a68cff']];
function tabIco(k) { const P = TAB_PIX[k]; return P ? pix(P[0], 2, P[1]) : (SVG[k] || ''); }
