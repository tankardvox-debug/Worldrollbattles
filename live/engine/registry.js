// All formats the host can run. A new format = one import and one line here.
import * as lastFlagStanding from '../formats/last-flag-standing.js';
export const FORMATS = { [lastFlagStanding.meta.id]: lastFlagStanding };
export const pickFormat = (id) => { const f = FORMATS[id]; if (!f) throw new Error('unknown format ' + id + ' (have: ' + Object.keys(FORMATS).join(', ') + ')'); return f; };
