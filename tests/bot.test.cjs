'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {compile,publishable}=require('../bot/merge.js');
const {rewrite,templates}=require('../bot/rewriter.js');
const {localURL,parseIndex,sources}=require('../bot/sources.js');

const validJob=(over={})=>({
  id:'source-1',type:'job',cat:'bank',state:'All India',title:'Indian Bank Clerk Recruitment 2026',
  org:'Indian Bank',updated:'2026-12-12',vacancies:300,lastDate:'2027-01-23',notifNo:'IB/26-2',
  links:{apply:'https://example.invalid/apply',notification:'https://example.invalid/notice.pdf'},
  age:{min:18,max:32},fee:{gen:200},quals:['graduate'],sourceUrl:'https://example.invalid/job/1',
  sourceSite:'freejobalert',...over
});

test('merge is deterministic and duplicate-safe by advertisement number',()=>{
  const first=compile([], [validJob()]);
  const second=compile(first.rows, [validJob({sourceUrl:'https://example.invalid/job/2',sourceSite:'indgovtjobs'})]);
  assert.equal(first.rows.length,1);
  assert.equal(second.rows.length,1);
  assert.equal(second.rows[0].id,first.rows[0].id);
  assert.equal(second.skips.length,1);
  assert.equal(second.skips[0].existingId,first.rows[0].id);
});

test('merge holds conflicting deadlines and openings for review',()=>{
  const first=compile([], [validJob()]);
  const conflict=compile(first.rows, [validJob({lastDate:'2027-02-01',sourceUrl:'https://example.invalid/job/3'})]);
  assert.equal(conflict.rows.length,0);
  assert.equal(conflict.review[0].reason,'Conflicting reference, board, deadline or openings');
});

test('quality gate rejects expired jobs and missing direct links',()=>{
  assert.equal(publishable(validJob({lastDate:'2020-01-01'})),'Expired job');
  assert.equal(publishable(validJob({links:{}})),'Check deadline and direct application or notice link');
  assert.equal(publishable(validJob()),'');
});

test('rewriter produces deterministic bilingual summaries from facts',()=>{
  const item=validJob({id:'stable-id'});
  const a=rewrite(item),b=rewrite(item);
  assert.equal(a,b);
  assert.match(a,/Indian Bank/);
  assert.match(a,/IB\/26-2/);
  assert.match(a,/23 January 2027|2027-01-23/);
  assert.equal(templates('job').length,64);
  assert.equal(templates('result').length,64);
});

test('source URL normalisation strips tracking and rejects foreign hosts',()=>{
  assert.equal(localURL('/job/1?utm_source=x#top','https://example.com/'),'https://example.com/job/1');
  assert.equal(localURL('https://other.example/job','https://example.com/'),'');
  assert.equal(localURL('http://example.com/job','https://example.com/'),'');
  assert.equal(sources.length,10);
});

test('index parser only returns plausible same-host notice links',()=>{
  const source=sources[0];
  const entries=parseIndex(source,'<html><body><a href="/jobs/123">Indian Bank Clerk Recruitment 2026</a><a href="/about-us">About us</a></body></html>',source.home,'html');
  assert.equal(entries.length,1);
  assert.equal(entries[0].url,'https://www.freejobalert.com/jobs/123');
});
