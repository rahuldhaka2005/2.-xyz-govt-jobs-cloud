'use strict';
const http = require('node:http');
const {exec} = require('node:child_process');

const state = { status: 'Starting...', totalTarget: 0, scanned: 0, found: 0, uploaded: 0, currentSite: '-', currentUrl: '-', feed: [], sites: {} };
const clients = new Set();

function push(evt) {
  Object.assign(state, evt);
  const msg = 'data: ' + JSON.stringify(state) + '\n\n';
  for (const res of clients) { try { res.write(msg); } catch {} }
}
function addFeed(type, title, site) {
  state.feed.unshift({ time: new Date().toLocaleTimeString('en-IN'), type, title, site });
  if (state.feed.length > 60) state.feed.pop();
  push({});
}

const html = `<!doctype html><html><head><meta charset="utf-8"><title>XYZ Bot Live Control Room</title>
<style>
  *{box-sizing:border-box;font-family:Inter,Segoe UI,system-ui,sans-serif}
  body{margin:0;background:#070B14;color:#F8FAFC;padding:22px}
  .top{display:flex;justify-content:space-between;align-items:center;padding:18px 24px;background:linear-gradient(135deg,#111827,#1e1b4b);border:1px solid rgba(99,102,241,.35);border-radius:16px;margin-bottom:18px}
  .badge{padding:6px 14px;border-radius:99px;background:rgba(16,185,129,.18);color:#34d399;font-weight:700;font-size:14px;display:flex;align-items:center;gap:8px}
  .dot{width:10px;height:10px;border-radius:50%;background:#10b981;box-shadow:0 0 10px #10b981;animation:p 1.2s infinite}
  @keyframes p{50%{opacity:.3}}
  .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:18px}
  .card{background:#0F1629;border:1px solid rgba(148,163,184,.16);border-radius:14px;padding:16px 20px}
  .card span{color:#94A3B8;font-size:13px;font-weight:600;text-transform:uppercase}
  .card strong{display:block;font-size:30px;margin-top:6px;color:#fff}
  .bar-wrap{background:#0F1629;border:1px solid rgba(148,163,184,.16);border-radius:14px;padding:16px 20px;margin-bottom:18px}
  .bar-bg{height:12px;background:#1e293b;border-radius:99px;overflow:hidden;margin-top:10px}
  .bar-fill{height:100%;width:0%;background:linear-gradient(90deg,#6366f1,#06b6d4,#10b981);transition:width .35s}
  .now{color:#38bdf8;font-size:14.5px;margin-top:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .feed{background:#0F1629;border:1px solid rgba(148,163,184,.16);border-radius:14px;padding:18px;max-height:430px;overflow-y:auto}
  .row{display:flex;justify-content:space-between;align-items:center;padding:11px 14px;border-bottom:1px solid rgba(148,163,184,.1);gap:12px}
  .tag{padding:3px 10px;border-radius:6px;font-size:12px;font-weight:700;text-transform:uppercase;background:rgba(99,102,241,.2);color:#a5b4fc}
  .time{color:#64748b;font-size:13px;white-space:nowrap}
</style></head><body>
  <div class="top"><div><h1 style="margin:0;font-size:22px">? XYZ GOVT JOBS ? Live Scraper & AI Engine</h1><div style="color:#94A3B8;font-size:14px;margin-top:4px">Real-time Browser + Qwen/Nemotron AI Monitor</div></div><div class="badge"><span class="dot"></span><span id="st">Connecting...</span></div></div>
  <div class="grid">
    <div class="card"><span>Pages Inspected</span><strong id="sc">0</strong></div>
    <div class="card"><span>Valid Posts Extracted</span><strong id="fd" style="color:#38bdf8">0</strong></div>
    <div class="card"><span>Live Uploaded</span><strong id="up" style="color:#34d399">0</strong></div>
    <div class="card"><span>Active Source</span><strong id="cs" style="font-size:20px;color:#a5b4fc">-</strong></div>
  </div>
  <div class="bar-wrap">
    <div style="display:flex;justify-content:space-between"><b>Live Inspection Progress</b><span id="pct">0%</span></div>
    <div class="bar-bg"><div class="bar-fill" id="bf"></div></div>
    <div class="now" id="cu">Waiting for first URL...</div>
  </div>
  <div class="feed"><h3 style="margin:0 0 12px 0;font-size:17px">?? Live Extracted Posts Stream</h3><div id="list"></div></div>
<script>
  const es = new EventSource('/events');
  es.onmessage = e => {
    const s = JSON.parse(e.data);
    document.getElementById('st').textContent = s.status;
    document.getElementById('sc').textContent = s.scanned;
    document.getElementById('fd').textContent = s.found;
    document.getElementById('up').textContent = s.uploaded;
    document.getElementById('cs').textContent = s.currentSite;
    document.getElementById('cu').textContent = 'Scanning: ' + s.currentUrl;
    const p = s.totalTarget ? Math.min(100, Math.round((s.scanned / s.totalTarget) * 100)) : 0;
    document.getElementById('pct').textContent = p + '%';
    document.getElementById('bf').style.width = p + '%';
    document.getElementById('list').innerHTML = s.feed.map(f => '<div class="row"><div style="display:flex;align-items:center;gap:10px"><span class="tag">' + f.type + '</span><b>' + f.title + '</b></div><span class="time">' + f.site + ' ? ' + f.time + '</span></div>').join('');
  };
</script></body></html>`;

function startServer() { if (process.env.GITHUB_ACTIONS) return { push(){}, addFeed(){}, close(){} };
  const srv = http.createServer((req, res) => {
    if (req.url === '/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
      res.write('data: ' + JSON.stringify(state) + '\n\n');
      clients.add(res);
      req.on('close', () => clients.delete(res));
    } else {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
    }
  });
  srv.listen(4577, '127.0.0.1', () => {
    exec('start http://127.0.0.1:4577');
  });
  srv.unref();
  return { push, addFeed, close: () => srv.close() };
}
module.exports = { startServer };
