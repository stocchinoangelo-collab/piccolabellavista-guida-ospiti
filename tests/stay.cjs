const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
let instant='2026-10-07T17:36:00Z';
class Clock extends Date {constructor(...args){super(...(args.length?args:[instant]));} static now(){return new Date(instant).getTime();}}
const ctx={document:{documentElement:{}},localStorage:{getItem:()=>null},console,URL,Date:Clock,Set,Map,Intl};
vm.createContext(ctx);
for(const file of ['js/i18n.js','js/data.js','js/guide.js','js/photos.js','js/editorial.js','js/app.js']){
 let src=fs.readFileSync(path.join(root,file),'utf8');
 if(file==='js/app.js')src=src.split('/* ---------- init ---------- */')[0];
 vm.runInContext(src,ctx);
}
const run=s=>vm.runInContext(s,ctx);
run('buildEventIndex()');
for(const lang of ['it','en','de']){
 run('LANG='+JSON.stringify(lang));
 for(const place of ['centro','poetto','molentargius'])for(const mode of ['driving','transit'])for(const indoor of [false,true])for(const length of [0,1,3,5]){
  run('Object.assign(outing,'+JSON.stringify({place,mode})+'); Object.assign(stayPlan,'+JSON.stringify({start:'2027-01-30',length,indoor})+')');
  const html=run('planMarkup()');
  assert(!html.includes('undefined'));
  assert.equal((html.match(/class="stay-day"/g)||[]).length,length||1);
  const links=[...html.matchAll(/href="(https:\/\/www.google.com\/maps\/dir\/[^"]+)"/g)].map(m=>new URL(m[1].replaceAll('&amp;','&')).searchParams);
  assert.equal(links.length,(length||1)*2);
  for(let i=0;i<links.length;i+=2){
   const a=links[i],b=links[i+1];
   assert.equal(a.get('travelmode'),mode);assert.equal(b.get('travelmode'),mode);
   assert(a.get('origin')&&a.get('destination'));assert.equal(a.get('origin'),b.get('destination'));assert.equal(a.get('destination'),b.get('origin'));
  }
  assert.equal(links[0].get('destination').includes('Museo Archeologico'),indoor);
  assert.equal(new Set(links.filter((_,i)=>!(i%2)).map(l=>l.get('destination'))).size,length||1);
 }
 assert.equal((run('nearbyServices()').match(/maps\/search/g)||[]).length,4);
}
run(`stayPlan.start="2027-01-30";stayPlan.length=3;
EVENT_INDEX=[['ongoing','2027-01-29','2027-01-30'],['lastday','2027-02-01'],['after','2027-02-02'],['pending','2027-01-31'],['old','2026-01-01']].map(([name,s,e])=>({name,start:parseISOorEU(s),end:parseISOorEU(e),stato:name==='pending'?'da_verificare':''}));`);
const result=run('stayResults()');
assert(result.includes('ongoing')&&result.includes('lastday'));
for(const name of ['after','old','pending'])assert(!result.includes('>'+name+'<'));
assert.equal(run("dayKey(dayPlus(parseISOorEU('2027-03-27'),2))"),'2027-03-29');
console.log('PASS 144 plan combinations, date filtering and service links');

for(const lang of ['it','en','de']){
 run('LANG="'+lang+'";guestMode=null');
 const picker=run('pgHome()');
 for(const mode of ['holiday','work','visit']){
  assert(picker.includes('data-guest="'+mode+'"'));
  const html=run('guestMode="'+mode+'";pgHome()');
  assert(!html.includes('undefined'));
  if(mode==='holiday')assert(html.includes('id="esplora"'));
  else {
   assert(html.includes('id="guest-place"'));
   assert.equal(run('guestStops().length'),mode==='visit'?4:3);
   if(mode==='visit')assert(html.includes('Brotzu')&&html.includes('Businco'));
   for(const travel of ['transit','driving']){
    assert.equal(run('outingLinks("Test","'+travel+'")').split('travelmode='+travel).length,3);
   }
  }
 }
}
console.log('PASS guest routes IT/EN/DE');
