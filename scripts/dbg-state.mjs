import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path';
import { chromium } from 'playwright';
import { loadWorld, loadColors } from '/home/claude/outbreak/src/load-world.mjs';
import { simulateBomb } from '/home/claude/outbreak/src/bomb-sim.mjs';
import { buildBombFilm } from '/home/claude/outbreak/src/film-bomb.mjs';
const ROOT='/home/claude/outbreak/', world=loadWorld(), colors=loadColors(), film=buildBombFilm(world, simulateBomb(world,{seed:7}));
const server=http.createServer((req,rsp)=>{const p=path.join(ROOT,'web',decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/,'')||'bomb.html'); if(!fs.existsSync(p)||fs.statSync(p).isDirectory()){rsp.writeHead(404);return rsp.end();} rsp.writeHead(200,{'content-type':{'.html':'text/html','.js':'text/javascript','.svg':'image/svg+xml'}[path.extname(p)]||'application/octet-stream','access-control-allow-origin':'*'}); fs.createReadStream(p).pipe(rsp);}).listen(0);
await new Promise(r=>server.once('listening',r));
const browser=await chromium.launch(), page=await browser.newPage({viewport:{width:1920,height:1080}});
page.on('pageerror',e=>console.error('PAGE ERROR',e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/bomb.html`);
await page.evaluate(async p=>{await window.init(p)},{world,colors,film,res:1});
for (const t of process.argv.slice(2).map(Number)) { const S=await page.evaluate(t=>{const s=window.FilmTimeline.stateAt(t); return JSON.parse(JSON.stringify({balls:s.panel.balls,flash:s.flash,white:s.white,fade:s.fade,hud:s.hud,cam:s.cam}))},t); console.log(t, JSON.stringify(S)); }
await browser.close(); server.close();
