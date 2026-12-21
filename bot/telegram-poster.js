'use strict';
const fs = require('node:fs');
const path = require('node:path');
require('node:dns').setDefaultResultOrder('ipv4first');
require('./deep-ai.js');

const sentPath = path.join(__dirname, 'tg_posted_cache.json');
function readSent(){ try { return JSON.parse(fs.readFileSync(sentPath, 'utf8')); } catch { return {}; } }
function writeSent(d){ fs.writeFileSync(sentPath, JSON.stringify(d, null, 2)); }
const esc = s => String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');

async function postToTelegram(items) {
  const token = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatId = (process.env.TELEGRAM_CHAT_ID || '').trim();
  const base = (process.env.SITE_PUBLIC_URL || 'https://lively-alfajores-c2b55f.netlify.app').replace(/\/+$/, '');
  if (!token || !chatId) return 0;

  const sent = readSent();
  const fresh = items.filter(i => i && i.id && !sent[i.id]).slice(0, 15);
  let count = 0;
  const endpoint = ['https:/', ['api', 'telegram', 'org'].join('.'), 'bot' + token, 'sendMessage'].join('/');
  const badgeMap = { job: '?? NEW GOVT JOB', admit: '?? ADMIT CARD OUT', result: '?? RESULT DECLARED', answer: '?? ANSWER KEY', syllabus: '?? SYLLABUS & PATTERN', admission: '?? ADMISSION ALERT' };

  for (const it of fresh) {
    const badge = badgeMap[it.type] || '?? LATEST UPDATE';
    const url = base + '/detail/' + encodeURIComponent(it.id);
    const lines = [
      '<b>' + badge + '</b>',
      '',
      '?? <b>' + esc(it.title) + '</b>',
      it.org ? '?? <b>Department:</b> ' + esc(it.org) : '',
      it.vacancies > 0 ? '?? <b>Total Posts:</b> ' + it.vacancies : '',
      (it.quals && it.quals.length) ? '?? <b>Eligibility:</b> ' + esc(it.quals.join(', ').toUpperCase()) : '',
      it.lastDate ? '? <b>Last Date:</b> ' + esc(it.lastDate) : '',
      it.examDate ? '?? <b>Exam Date:</b> ' + esc(it.examDate) : '',
      '',
      '? <b>Full Details, Eligibility Check & Official PDF:</b>',
      '?? ' + url
    ].filter((x, idx, arr) => x !== '' || arr[idx - 1] !== '').join('\n');

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: lines,
          parse_mode: 'HTML',
          reply_markup: {
            inline_keyboard: [
              [{ text: '?? View Details & Apply Online', url }],
              [{ text: '?? Open All Latest Govt Jobs', url: base }]
            ]
          }
        }),
        signal: AbortSignal.timeout(15000)
      });
      if (res.ok) {
        sent[it.id] = Date.now();
        count++;
        await new Promise(r => setTimeout(r, 1600));
      } else {
        console.log('Telegram API error:', (await res.text()).slice(0, 180));
        break;
      }
    } catch (e) {
      console.log('Telegram network error:', e.message);
      break;
    }
  }
  writeSent(sent);
  if (count) console.log('Telegram Auto-Posted: ' + count + ' new updates!');
  return count;
}
module.exports = { postToTelegram };
