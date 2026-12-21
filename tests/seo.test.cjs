'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {sitemap,locationFor,replaceSEO}=require('../scripts/seo.cjs');
const Core=require('../js/core.js');

test('sitemap excludes expired jobs and keeps public routes',()=>{
  const xml=sitemap('https://example.invalid',[
    {id:'active',type:'job',updated:'2026-12-12',lastDate:'2027-01-01'},
    {id:'closed',type:'job',updated:'2026-12-12',lastDate:'2020-01-01'},
    {id:'result',type:'result',updated:'2026-12-12',lastDate:'2020-01-01'}
  ]);
  assert.match(xml,/<loc>https:\/\/example\.invalid\/detail\/active<\/loc>/);
  assert.doesNotMatch(xml,/detail\/closed/);
  assert.match(xml,/detail\/result/);
  assert.match(xml,/tools\/photo-resizer/);
});

test('notice URLs are encoded and SEO replacement escapes script breakouts',()=>{
  assert.equal(locationFor('https://example.invalid',{id:'a b',type:'job'}),'https://example.invalid/detail/a%20b');
  const html=replaceSEO('<html><head><!--SEO--><!--/SEO--></head></html>',{
    title:'<script>alert(1)</script>',description:'Safe <description>',canonical:'https://example.invalid/detail/x',site:'https://example.invalid'
  });
  assert.doesNotMatch(html,/<script>alert\(1\)<\/script>/);
  assert.match(html,/&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html,/application\/ld\+json/);
});

test('JobPosting schema omits expired jobs and includes valid deadlines',()=>{
  const item={type:'job',title:'Indian Bank Clerk Recruitment 2026',org:'Indian Bank',updated:'2026-12-12',lastDate:'2027-01-23',vacancies:300,location:'All India'};
  const schema=Core.schema(item,'https://example.invalid/detail/x','XYZ GOVT JOBS PORTAL');
  assert.equal(schema['@type'],'JobPosting');
  assert.equal(schema.validThrough,'2027-01-23T23:59:59+05:30');
  assert.equal(schema.totalJobOpenings,300);
  assert.equal(Core.schema({...item,lastDate:'2020-01-01'},'https://example.invalid/detail/x','XYZ GOVT JOBS PORTAL'),null);
});
