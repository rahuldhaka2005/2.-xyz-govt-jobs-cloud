'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const Core=require('../js/core.js');
const Extract=require('../js/extract.js');
const {RS_CLOUD,STATES,TYPE_LABELS}=require('../js/config.js');

test('IST calendar rules are deterministic and date-safe',()=>{
  assert.equal(Core.today(Date.UTC(2026,11,12,18,29,59)),'2026-12-12');
  assert.equal(Core.today(Date.UTC(2026,11,12,18,30,0)),'2026-12-13');
  assert.equal(Core.valid('2026-02-29'),false);
  assert.equal(Core.valid('2028-02-29'),true);
  assert.equal(Core.left('2026-12-15','2026-12-12'),3);
  assert.equal(Core.closed({type:'job',lastDate:'2026-12-11'},'2026-12-12'),true);
  assert.equal(Core.closed({type:'job',lastDate:'2026-12-12'},'2026-12-12'),false);
  assert.equal(Core.closed({type:'result',lastDate:'2026-12-11'},'2026-12-12'),false);
});

test('title cleanup fixes duplicated first letter without collapsing common initials',()=>{
  assert.equal(Core.title('IIndian Bank Recruitment 2026'),'Indian Bank Recruitment 2026');
  assert.equal(Core.title('SSSC Clerk Recruitment'),'SSSC Clerk Recruitment');
  assert.equal(Core.title('  A  B  '),'A B');
});

test('eligibility applies official relaxation before generic defaults',()=>{
  const item={type:'job',lastDate:'2026-12-12',age:{min:18,max:32},ageRelaxation:'SC/ST: 7 Years, OBC: 2 Years',quals:['graduate'],state:'RJ',cat:'state',gender:'Any'};
  const profile={dob:'1993-01-01',category:'ST',qual:'graduate',state:'RJ',gender:'Female'};
  const result=Core.eligibility(item,profile);
  assert.equal(result.extra,7);
  assert.equal(result.criteria['Age limit'],true);
  assert.equal(result.ok,true);
});

test('row conversion preserves the complete listing payload',()=>{
  const item={id:'x',type:'job',cat:'bank',state:'All India',title:'Indian Bank Recruitment 2026',org:'Indian Bank',updated:'2026-12-12',links:{apply:'https://example.invalid/apply'},fee:{gen:100}};
  const row=Core.row(item);
  assert.deepEqual(row.data.links,{apply:'https://example.invalid/apply'});
  assert.deepEqual(Core.fromRow(row).fee,{gen:100});
  assert.equal(Object.keys(TYPE_LABELS).length,7);
  assert.equal(STATES.length,36);
  assert.match(RS_CLOUD.url,/^https:\/\/[a-z0-9-]+\.supabase\.co$/);
});

test('notice parser extracts structured fields and sanitises labels',()=>{
  const parsed=Extract.parse([
    'Indian Bank Clerk Recruitment 2026',
    'Organization: Indian Bank',
    'Advt No.: IB/26-2',
    'Total Vacancies: 300',
    'Last Date: 23 January 2027',
    'Age limit: 18 to 32 years',
    'General: Rs. 200',
    'SC / ST: Rs. 0',
    'Apply Online: https://bank.example.com/apply'
  ].join('\n'));
  assert.equal(parsed.type,'job');
  assert.equal(parsed.org,'Indian Bank');
  assert.equal(parsed.notifNo,'IB/26-2');
  assert.equal(parsed.vacancies,300);
  assert.equal(parsed.lastDate,'2027-01-23');
  assert.deepEqual(parsed.age,{min:18,max:32});
  assert.equal(parsed.fee.gen,200);
  assert.equal(parsed.fee.sc,0);
  assert.equal(parsed.links.apply,'https://bank.example.com/apply');
  assert.equal(Core.esc('<img onerror=alert(1)>'),'&lt;img onerror=alert(1)&gt;');
});
