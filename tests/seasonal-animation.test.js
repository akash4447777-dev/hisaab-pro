/* v3.47 seasonal-animation regression; synthetic local data, no external weather requests. */
const Q=require('./stock-qa');
const {assert,fs,path,html,KEY,devices,wait,boot}=Q;
const {createHash}=require('node:crypto');
const animationCompat=require('./seasonal-animation-v3.47-compat');
const {hooks,modules}=animationCompat;
const {withoutCloudRecovery}=require('./cloud-recovery-v3.49-compat');
const {withoutAttendanceRecovery}=require('./attendance-recovery-v3.48-compat');
const withoutSeasonalAnimations=source=>animationCompat.withoutSeasonalAnimations(withoutAttendanceRecovery(withoutCloudRecovery(source)));
const BASE_SHA='1a873d6c84087edc2af038efcd60ddf2828e391d0e7bbe848ad3b14343cc10ba';
const BASE=fs.readFileSync(path.join(__dirname,'..','Hisaab-Pro-v3.46.html'),'utf8');
const RELEASE=fs.readFileSync(path.join(__dirname,'..','Hisaab-Pro-v3.49.html'),'utf8');
const CACHE='hisaabPro.animations.v1',HISTORY='hisaabPro.animationHistory.v1';
let passed=0,failed=0;
function testCanvas(){
  const gradient={addColorStop(){}};
  return new Proxy({globalAlpha:1,createRadialGradient(){return gradient;},createLinearGradient(){return gradient;}},{
    get(target,key){return key in target?target[key]:(()=>{});},
    set(target,key,value){target[key]=value;return true;}
  });
}
function start(options={}){
  const calls=[],media={matches:!!options.reduced,addEventListener(type,fn){if(type==='change')this.listener=fn;},removeEventListener(){}};
  const data=options.fetch===null?null:options.fetch||((url,init)=>{
    calls.push({url:String(url),init});
    if(options.failure)return Promise.reject(new Error(options.failure));
    return Promise.resolve({ok:true,status:200,json:async()=>({current:{weather_code:61,temperature_2m:21.5,is_day:1}})});
  });
  const timers=[];
  const d=boot(undefined,{before(w){
    Object.defineProperty(w,'matchMedia',{configurable:true,value:()=>media});
    w.fetch=data;
    w.HTMLCanvasElement.prototype.getContext=function(){return options.noCanvas?null:testCanvas();};
    if(options.trackTimers){
      const original=w.setTimeout.bind(w);
      w.setTimeout=(fn,delay,...args)=>{const record={fn,delay:Number(delay),id:null};record.id=original(()=>fn(...args),delay);timers.push(record);return record.id;};
    }
    options.before?.(w);
  }});
  d.media=media;d.weatherCalls=calls;d.animationTimers=timers;d.closeAnimation=()=>{try{d.H.seasonalAnimations.pause();}catch(e){}d.close();};
  return d;
}
const date=(w,iso)=>{const [y,m,d]=iso.split('-').map(Number);return new w.Date(y,m-1,d,12,0,0);};
async function run(label,fn){const at=devices.length;try{await fn();passed++;console.log('  ✅ '+label);}catch(error){failed++;console.error('  ❌ '+label+'\n'+error.stack);}finally{devices.splice(at).forEach(d=>{try{d.closeAnimation?d.closeAnimation():d.close();}catch(e){}});}}

(async()=>{
  console.log('\n▸ Seasonal & festival animation layer v3.47 on current v3.49 — opt-in, device-local, one overlay');
  await run('two counted version hooks + two hashed modules reverse every immutable v3.46 byte; archive unchanged',()=>{
    assert.equal(hooks.length,2);assert.equal(modules.length,2);
    assert.equal(createHash('sha256').update(BASE).digest('hex'),BASE_SHA);
    assert.equal(withoutSeasonalAnimations(html),BASE);
    assert.equal(html,RELEASE);
    assert.equal(createHash('sha256').update(RELEASE).digest('hex'),createHash('sha256').update(fs.readFileSync(path.join(__dirname,'..','Hisaab-Pro-v3.49.html'))).digest('hex'));
    for(const[start,end,sha]of modules){const a=html.indexOf(start),b=html.indexOf(end,a)+end.length;assert.ok(a>=0&&b>a);assert.equal(createHash('sha256').update(html.slice(a,b+1)).digest('hex'),sha);}
  });
  await run('boot adds no animation canvas/key/API request and controls appear only in existing Settings',()=>{
    const d=start(),api=d.H.seasonalAnimations,before=JSON.stringify(d.S.data),disk=d.w.localStorage.getItem(KEY);
    assert.ok(api);assert.equal(api.getConfig().enabled,false);assert.equal(api.getConfig().mode,'automatic');
    assert.equal(api.getConfig().duration,6);assert.equal(api.getConfig().interval,10);assert.equal(api.getConfig().weather,false);
    assert.equal(api.effects.length,38);assert.equal(new Set(api.effects.map(effect=>effect.id)).size,38);
    assert.equal(d.weatherCalls.length,0);assert.equal(d.w.localStorage.getItem(CACHE),null);assert.equal(d.w.localStorage.getItem(HISTORY),null);
    assert.equal(d.$('.hae-canvas'),null);assert.equal(d.$('.hae-hide-snow'),null);
    d.H.go('settings');
    assert.ok(d.$('.hae-settings'));for(const id of ['#haeEnabled','#haeFestivals','#haeSeasons','#haeMode','#haeDuration','#haeInterval','#haePreview'])assert.ok(d.$(id),id);
    for(const id of ['#haeWeather','#haeCity','#haeLatitude','#haeLongitude'])assert.equal(d.$(id),null,id+' is not exposed');
    assert.equal(d.$('#haeEnabled').checked,false);assert.equal(d.$('#haeInterval').value,'10');assert.equal(d.$('#haePreview').options.length,38);assert.match(d.$('.hae-settings').textContent,/commercial use/i);
    assert.doesNotMatch(d.$('.hae-settings').innerHTML,/open-meteo\.com|api\.open-meteo/i);
    assert.equal(JSON.stringify(d.S.data),before);assert.equal(d.w.localStorage.getItem(KEY),disk);
  });
  await run('legacy v3.45 minutes setting migrates to a 10-second interval without changing opt-in or business data',()=>{
    const d=start({trackTimers:true,before(w){w.localStorage.setItem(CACHE,JSON.stringify({enabled:true,mode:'automatic',festivals:false,seasons:true,weather:false,interval:60,duration:6,preview:'diya'}));}}),api=d.H.seasonalAnimations;
    assert.equal(api.getConfig().enabled,true);assert.equal(api.getConfig().interval,10);
    assert.equal(JSON.parse(d.w.localStorage.getItem(CACHE)).schemaVersion,2);
    assert.ok(d.animationTimers.some(item=>item.delay===10000));assert.equal(d.$('.hae-canvas'),null);
  });
  await run('Settings stay device-local; previews replace one canvas and the snowdrift overlay has a Hide snow control',()=>{
    const d=start(),api=d.H.seasonalAnimations;d.H.go('settings');
    const before=JSON.stringify(d.S.data),disk=d.w.localStorage.getItem(KEY),dirty=d.C.dirty;
    d.$('#haeEnabled').checked=true;d.$('#haeMode').value='manual';d.$('#haeFestivals').checked=true;d.$('#haeSeasons').checked=true;
    d.$('#haeInterval').value='30';d.$('#haeDuration').value='8';
    d.$('[data-hae="save"]').click();
    assert.deepEqual(JSON.parse(JSON.stringify(api.getConfig())),{enabled:true,mode:'manual',festivals:true,weather:false,seasons:true,interval:30,duration:8,preview:'diya'});
    assert.equal(JSON.parse(d.w.localStorage.getItem(CACHE)).schemaVersion,2);
    assert.ok(d.w.localStorage.getItem(CACHE));assert.equal(d.w.localStorage.getItem(HISTORY),null);assert.equal(d.weatherCalls.length,0);
    assert.equal(JSON.stringify(d.S.data),before);assert.equal(d.w.localStorage.getItem(KEY),disk);assert.equal(d.C.dirty,dirty);
    assert.equal(Object.hasOwn(d.S.data.settings,'animations'),false);assert.equal(JSON.stringify(d.S.data).includes('hisaabPro.animations'),false);
    d.$('#haePreview').value='holi';d.$('[data-hae="preview"]').click();
    assert.equal(api.state().active,true);assert.equal(api.state().effect,'holi');assert.equal(d.$$('.hae-canvas').length,1);
    d.$('#haePreview').value='crescent';d.$('[data-hae="preview"]').click();
    assert.equal(api.state().active,true);assert.equal(api.state().effect,'crescent');assert.equal(d.$$('.hae-canvas').length,1);
    assert.ok(d.$('.hae-hide-snow').hidden,'Hide snow stays out of non-snow effects');
    d.$('#haePreview').value='snowdrift';d.$('[data-hae="preview"]').click();
    assert.equal(api.state().active,true);assert.equal(api.state().effect,'snowdrift');
    assert.equal(d.$('.hae-hide-snow').hidden,false);assert.equal(d.$('.hae-hide-snow').textContent,'Hide snow ×');
    assert.deepEqual(JSON.parse(d.w.localStorage.getItem(HISTORY)),['snowdrift','crescent','holi']);
    d.$('.hae-hide-snow').click();
    assert.equal(api.state().active,false);assert.equal(d.$('.hae-canvas').hidden,true);assert.equal(d.$('.hae-hide-snow').hidden,true);
    api.stop();assert.equal(api.state().active,false);assert.equal(d.$('.hae-canvas').hidden,true);
    assert.equal(JSON.stringify(d.S.data),before);assert.equal(d.w.localStorage.getItem(KEY),disk);
  });
  await run('all 38 animation choices can preview on one transparent canvas with recent-effect history',()=>{
    const d=start(),api=d.H.seasonalAnimations,ids=api.effects.map(effect=>effect.id);
    assert.equal(ids.length,38);assert.equal(new Set(ids).size,ids.length);
    for(const id of ids){assert.equal(api.preview(id),true,id+' preview');assert.equal(api.state().effect,id,id+' active');}
    assert.equal(d.$$('.hae-canvas').length,1);assert.equal(JSON.parse(d.w.localStorage.getItem(HISTORY)).length,3);
    assert.deepEqual(api.state().recent,ids.slice(-3).reverse());api.pause();
  });
  await run('Manual mode never auto-selects; automatic mode rotates on the configured 10-second timer; reduced motion blocks preview/auto',async()=>{
    const d=start({trackTimers:true}),api=d.H.seasonalAnimations;
    api.applyConfig({enabled:true,mode:'manual',festivals:false,weather:false,seasons:true,interval:30,duration:4});
    assert.equal(api.autoNow(),false);assert.equal(api.state().active,false);assert.equal(api.preview('snow'),true);assert.equal(api.state().effect,'snow');
    api.applyConfig({enabled:true,mode:'automatic',festivals:false,weather:false,seasons:true,interval:10,duration:4});
    assert.equal(api.state().active,false);await wait(25);assert.equal(api.state().active,false);
    const scheduled=d.animationTimers.filter(item=>item.delay===10000);assert.ok(scheduled.length,'10-second automatic timer scheduled');
    const first=scheduled.at(-1);d.w.clearTimeout(first.id);first.fn();
    assert.equal(api.state().active,true);assert.ok(api.effects.some(item=>item.id===api.state().effect));const firstEffect=api.state().effect;
    const next=d.animationTimers.slice(d.animationTimers.indexOf(first)+1).find(item=>item.delay===10000);assert.ok(next,'next rotation also scheduled after 10 seconds');
    d.w.clearTimeout(next.id);next.fn();assert.equal(api.state().active,true);assert.notEqual(api.state().effect,firstEffect,'recent effect is avoided on automatic rotation');api.pause();
    assert.equal(api.autoNow(),true);assert.ok(api.effects.some(item=>item.id===api.state().effect));api.stop();
    const reduced=start({reduced:true}),motion=reduced.H.seasonalAnimations;
    motion.applyConfig({enabled:true,mode:'automatic',festivals:true,weather:true,seasons:true,interval:30,duration:4,latitude:'28.61',longitude:'77.21'});
    assert.equal(motion.state().reducedMotion,true);assert.equal(motion.state().active,false);assert.equal(motion.preview('diya'),false);assert.equal(motion.autoNow(),false);
    assert.equal(reduced.weatherCalls.length,0);assert.equal(reduced.$('.hae-canvas'),null);
  });
  await run('calendar dates match every official Delhi 2026–27 gazetted/restricted entry; festivals outrank seasons and recent effects rotate',()=>{
    const d=start(),api=d.H.seasonalAnimations;
    const officialDates={
      2026:`2026-01-03 2026-01-14 2026-01-14 2026-01-23 2026-02-01 2026-02-12 2026-02-15 2026-02-19 2026-03-03 2026-03-04 2026-03-19 2026-03-20 2026-03-21 2026-03-26 2026-03-31 2026-04-03 2026-04-05 2026-04-14 2026-04-15 2026-05-01 2026-05-09 2026-05-27 2026-06-26 2026-07-16 2026-08-15 2026-08-26 2026-08-26 2026-08-28 2026-09-04 2026-09-14 2026-10-18 2026-10-19 2026-10-20 2026-10-26 2026-10-29 2026-11-08 2026-11-08 2026-11-09 2026-11-11 2026-11-15 2026-11-24 2026-11-24 2026-12-24`,
      2027:`2027-01-14 2027-01-15 2027-02-11 2027-02-19 2027-02-20 2027-03-02 2027-03-05 2027-03-06 2027-03-10 2027-03-22 2027-03-23 2027-03-26 2027-03-28 2027-04-07 2027-04-14 2027-04-15 2027-04-15 2027-04-19 2027-05-09 2027-05-17 2027-05-20 2027-06-16 2027-07-05 2027-08-15 2027-08-15 2027-08-17 2027-08-25 2027-09-04 2027-09-12 2027-10-06 2027-10-07 2027-10-08 2027-10-09 2027-10-15 2027-10-18 2027-10-28 2027-10-29 2027-10-30 2027-10-31 2027-11-04 2027-11-14 2027-11-24 2027-12-12 2027-12-24`
    };
    for(const year of [2026,2027])assert.deepEqual(Array.from(api.calendar[year],row=>row[0]),officialDates[year].split(/\s+/),year+' full published table');
    for(const [year,day,name] of [[2026,'2026-01-01','New Year'],[2026,'2026-01-26','Republic Day'],[2026,'2026-08-15','Independence Day'],[2026,'2026-10-02','Gandhi Jayanti'],[2026,'2026-12-25','Christmas'],[2027,'2027-01-01','New Year'],[2027,'2027-01-26','Republic Day'],[2027,'2027-08-15','Independence Day'],[2027,'2027-10-02','Gandhi Jayanti'],[2027,'2027-12-25','Christmas']])assert.ok(api.eventsFor(date(d.w,day)).some(event=>event.name===name),year+' '+name);
    api.applyConfig({enabled:true,mode:'automatic',festivals:true,weather:true,seasons:true,interval:60,duration:6});
    const holi=api.eventsFor(date(d.w,'2026-03-04'));
    assert.ok(holi.some(e=>e.name==='Holi'&&e.effect==='holi'));
    assert.equal(api.choose(date(d.w,'2026-03-04'),{kind:'rain'},[],()=>0).effect,'holi');
    assert.ok(api.eventsFor(date(d.w,'2026-11-08')).some(e=>e.name==='Diwali / Deepavali'));
    assert.ok(api.eventsFor(date(d.w,'2026-07-16')).some(e=>e.name==='Rath Yatra'));
    assert.equal(api.eventsFor(date(d.w,'2026-06-27')).some(e=>e.name==='Rath Yatra'),false);
    assert.ok(api.eventsFor(date(d.w,'2026-03-21')).some(e=>e.name.includes('moon-sighting')));
    assert.ok(api.eventsFor(date(d.w,'2026-05-09')).some(e=>e.name.includes('Rabindranath')));
    assert.ok(api.eventsFor(date(d.w,'2026-10-26')).some(e=>e.name.includes('Valmiki')));
    assert.equal(api.eventsFor(date(d.w,'2026-11-07')).some(e=>e.name.includes('Diwali')),false);
    assert.ok(api.eventsFor(date(d.w,'2027-10-15')).some(e=>e.name.includes('Valmiki')));
    assert.ok(api.eventsFor(date(d.w,'2027-10-29')).some(e=>e.name==='Diwali / Deepavali'));
    const overlap=date(d.w,'2027-08-15');
    assert.equal(api.choose(overlap,{kind:'rain'},['tricolor'],()=>0).effect,'crescent');
    assert.equal(api.choose(overlap,{kind:'rain'},['crescent','confetti'],()=>0).effect,'tricolor');
    assert.equal(api.choose(date(d.w,'2026-03-05'),{kind:'rain'},[],()=>0).effect,'petals');
    api.applyConfig({enabled:true,mode:'automatic',festivals:false,weather:true,seasons:true,interval:60,duration:6});
    assert.equal(api.getConfig().weather,false);
    assert.equal(api.choose(date(d.w,'2026-11-08'),{kind:'rain'},[],()=>0).effect,'petals');
    api.applyConfig({enabled:true,mode:'automatic',festivals:false,weather:false,seasons:true,interval:60,duration:6});
    assert.equal(api.choose(date(d.w,'2026-01-02'),null,[],()=>0).effect,'snow');
    assert.equal(api.choose(date(d.w,'2026-01-02'),null,['snow'],()=>0).effect,'snowdrift','winter auto-rotation offers screenshot-inspired snowdrift');
    assert.equal(api.choose(date(d.w,'2026-08-01'),null,[],()=>0).effect,'rain');
    assert.equal(api.eventsFor(date(d.w,'2028-11-01')).length,0,'unpublished movable-calendar years are not guessed');
  });
  await run('live weather remains off pending a commercial licence; supplied coordinates cannot trigger a request',async()=>{
    const d=start(),api=d.H.seasonalAnimations;
    api.applyConfig({enabled:true,mode:'automatic',festivals:true,weather:true,seasons:true,interval:30,duration:8,city:'Private shop name',latitude:'28.6139',longitude:'77.2090'});
    assert.equal(api.getConfig().weather,false);assert.equal(Object.hasOwn(api.getConfig(),'latitude'),false);
    assert.equal(await api.refreshWeather(true),null);assert.equal(d.weatherCalls.length,0);assert.equal(api.state().weather,null);
    assert.match(api.weatherStatus(),/disabled.*licensed for commercial use/i);
    assert.equal(api.choose(date(d.w,'2026-05-02'),{kind:'rain'},[],()=>0).effect,'sunlight');
    const legacy=start({before(w){w.localStorage.setItem(CACHE,JSON.stringify({enabled:'false',weather:true,city:'Private shop',latitude:'28.61',longitude:'77.21'}));}}),old=legacy.H.seasonalAnimations;
    assert.equal(old.getConfig().enabled,false);assert.equal(old.getConfig().weather,false);assert.equal(Object.hasOwn(old.getConfig(),'latitude'),false);
    assert.equal(legacy.weatherCalls.length,0);
  });
  await run('no forecast provider means no network/error path; seasons remain available without business-data writes',async()=>{
    const d=start({failure:'offline'}),api=d.H.seasonalAnimations,before=JSON.stringify(d.S.data),disk=d.w.localStorage.getItem(KEY);
    api.applyConfig({enabled:true,mode:'automatic',festivals:true,weather:true,seasons:true,interval:30,duration:6,latitude:'28.61',longitude:'77.21'});
    assert.equal(await api.refreshWeather(true),null);assert.equal(d.weatherCalls.length,0);
    assert.equal(api.state().weather,null);assert.equal(api.state().weatherBusy,false);assert.equal(api.state().weatherError,'');
    assert.match(api.weatherStatus(),/disabled.*licensed for commercial use/i);
    assert.equal(api.choose(date(d.w,'2026-05-02'),null,[],()=>0).category,'season');
    assert.equal(JSON.stringify(d.S.data),before);assert.equal(d.w.localStorage.getItem(KEY),disk);
    const missing=start({fetch:null}),noFetch=missing.H.seasonalAnimations;
    noFetch.applyConfig({enabled:true,mode:'automatic',festivals:true,weather:true,seasons:true,interval:30,duration:6,latitude:'28.61',longitude:'77.21'});
    assert.equal(await noFetch.refreshWeather(true),null);assert.equal(missing.weatherCalls.length,0);
    assert.equal(noFetch.state().weatherBusy,false);assert.equal(noFetch.choose(date(missing.w,'2026-05-02'),null,[],()=>0).category,'season');
  });
  await run('stale coordinates are discarded; animation settings/history stay outside business JSON, actual backup and cloud dirty state',async()=>{
    const d=start(),api=d.H.seasonalAnimations,before=JSON.stringify(d.S.data),disk=d.w.localStorage.getItem(KEY),dirty=d.C.dirty;
    api.applyConfig({enabled:true,mode:'automatic',weather:true,latitude:'28.61<script>',longitude:'77.21',city:'Private shop'});
    assert.equal(api.getConfig().weather,false);assert.equal(Object.hasOwn(api.getConfig(),'latitude'),false);assert.equal(Object.hasOwn(api.getConfig(),'city'),false);
    assert.equal(d.weatherCalls.length,0);api.applyConfig({enabled:true,mode:'manual',festivals:true,seasons:true,interval:120,duration:10});api.preview('petals');api.pause();
    const json=JSON.stringify(d.S.data);
    assert.equal(json.includes('hisaabPro.animations'),false);assert.equal(json.includes('hisaabPro.animationHistory'),false);
    d.Q.exportData();const backup=JSON.parse((await Q.blobBytes(d,d.files.at(-1).blob)).toString('utf8'));
    assert.deepEqual(backup,JSON.parse(before));assert.equal(JSON.stringify(backup).includes(CACHE),false);assert.equal(JSON.stringify(backup).includes(HISTORY),false);
    assert.equal(d.w.localStorage.getItem(CACHE)!==null,true);assert.equal(d.w.localStorage.getItem(HISTORY)!==null,true);
    assert.equal(d.w.localStorage.getItem(KEY),disk);assert.equal(JSON.stringify(d.S.data),before);assert.equal(d.C.dirty,dirty);
  });
  console.log('\n'+(failed?'❌ '+failed+' FAIL':'✅ SEASONAL ANIMATION: '+passed+' checks pass'));
  if(failed)process.exit(1);
})().catch(error=>{console.error('HARNESS ERROR',error);process.exit(2);});
