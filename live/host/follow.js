// THE FOLLOWER PAGE (v12): host.html?layout=vertical&follow=1&res=0.5625. It runs NO show: no chat, no dice, no sound. It listens to the bridge (GET /mirror, a Server-Sent-Events feed) for the screen state
// the 16:9 page posts (host.html?mirror=1) and draws that state as the 9:16 phone view with the same stage code (LS.drawVertical). Two pages, ONE engine: the two streams cannot disagree.
// If the show page is not posting (not started yet, restarting), the page says so instead of showing a blank screen.
const P = new URLSearchParams(location.search), res = Number.isFinite(+P.get('res')) && +P.get('res') > 0 ? +P.get('res') : 1;
const J = (u) => fetch(u).then((r) => (r.ok ? r.json() : Promise.reject(new Error(u + ' ' + r.status))));
const [world, colors] = await Promise.all([J('/data/world-full.json'), J('/data/flag-colors.json')]);
await window.LS.init({ world, colors, res, warm: false, layout: 'vertical' });
const stats = { frames: 0, messages: 0, errors: 0, lastAt: 0 }; let S = null;
const waiting = (t) => ({ t, kind: 'wait', panel: { kind: 'blank' }, band: null, hud: null, chrome: { label: 'THE SHOW', status: 'STARTING', sub: 0 }, feed: [], toasts: [], callouts: [], caption: null, banner: null, card: null });
const draw = () => { try { window.LS.draw(S && performance.now() - stats.lastAt < 3000 ? S : waiting(performance.now() / 1000)); stats.frames++; } catch (e) { stats.errors++; console.error('follow draw error', e); } };
const es = new EventSource('/mirror');
es.onmessage = (e) => { try { S = JSON.parse(e.data); stats.messages++; stats.lastAt = performance.now(); draw(); } catch { stats.errors++; } };
es.onerror = () => { stats.errors++; };
setInterval(draw, 500);                       // while nothing arrives (or the feed has gone quiet) the page still repaints, so a stalled show shows STARTING and not a frozen frame
window.__follow = { stats, get S() { return S; } }; window.__ready = true; draw();
