// Loads the pure game modules into Node (shared by tests and the bot simulation).
const path = require('path');
const dir = path.join(__dirname, '..', 'src', 'js');
for (const f of ['00_util.js', '10_data.js', '20_slot.js', '30_meta.js', '40_sim.js', '50_bot.js']) require(path.join(dir, f));
module.exports = globalThis.OF;
