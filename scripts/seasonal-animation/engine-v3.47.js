/* v3.47 SEASONAL ANIMATION ENGINE BEGIN
   Device-local, opt-in canvas effects. Live weather is deliberately disabled until a commercially licensed provider is configured.
   The small curated Indian festival calendar is separate and extendable.
*/
const HAE_STORAGE_KEY = "hisaabPro.animations.v1";
const HAE_HISTORY_KEY = "hisaabPro.animationHistory.v1";
const HAE_CONFIG_VERSION = 2;
const HAE_DEFAULTS = Object.freeze({
  enabled: false, mode: "automatic", festivals: true, weather: false, seasons: true,
  interval: 10, duration: 6, preview: "diya"
});
const HAE_EFFECTS = Object.freeze([
  {id:"diya",label:"Diwali · diya + golden particles"},
  {id:"holi",label:"Holi · soft colour splashes"},
  {id:"christmas",label:"Christmas · snow + lights"},
  {id:"confetti",label:"New Year · confetti"},
  {id:"tricolor",label:"Republic / Independence · tricolour"},
  {id:"petals",label:"Flower petals"},
  {id:"snow",label:"Winter · snow"},
  {id:"snowdrift",label:"Quiet snowfall · night sky + soft snow ridge"},
  {id:"sunlight",label:"Summer · warm sunlight"},
  {id:"rain",label:"Monsoon · soft rain"},
  {id:"clouds",label:"Cloudy sky"},
  {id:"crescent",label:"Eid · crescent + stars"},
  {id:"kites",label:"Harvest festivals · kites"},
  {id:"fireworks",label:"Celebration · fireworks"},
  {id:"sparkle",label:"Golden sparkle · twinkling stars"},
  {id:"bubbles",label:"Iridescent bubbles"},
  {id:"butterflies",label:"Fluttering butterflies"},
  {id:"hearts",label:"Floating hearts"},
  {id:"balloons",label:"Party balloons"},
  {id:"aurora",label:"Aurora · flowing colour waves"},
  {id:"stars",label:"Starfield · night sky"},
  {id:"meteors",label:"Shooting stars · meteors"},
  {id:"leaves",label:"Autumn · falling leaves"},
  {id:"rainbow",label:"Soft rainbow arcs"},
  {id:"lotus",label:"Lotus blossoms"},
  {id:"rangoli",label:"Rangoli · rotating mandala"},
  {id:"lanterns",label:"Paper lanterns"},
  {id:"fireflies",label:"Glowing fireflies"},
  {id:"ocean",label:"Ocean · gentle waves"},
  {id:"music",label:"Floating music notes"},
  {id:"peacock",label:"Peacock feather shimmer"},
  {id:"marigold",label:"Genda · marigold garlands"},
  {id:"ribbon",label:"Flowing ribbons"},
  {id:"paperplanes",label:"Flying paper planes"},
  {id:"umbrellas",label:"Monsoon umbrellas"},
  {id:"dandelion",label:"Dandelion seeds"},
  {id:"sakura",label:"Sakura · cherry blossoms"},
  {id:"sunset",label:"Sunset · warm horizon"}
]);
const HAE_EFFECT_IDS = new Set(HAE_EFFECTS.map(effect => effect.id));
const HAE_SEASONAL_PALETTES = Object.freeze({
  "season:winter":["snow","snowdrift","aurora","stars","meteors","sparkle","fireflies","bubbles"],
  "season:spring":["petals","butterflies","lotus","sakura","dandelion","marigold","hearts"],
  "season:summer":["sunlight","rainbow","ocean","bubbles","fireflies","balloons","sunset"],
  "season:monsoon":["rain","clouds","umbrellas","ocean","rainbow","bubbles","aurora"],
  "season:autumn":["petals","leaves","lanterns","fireflies","rangoli","marigold","sparkle"]
});
const HAE_FESTIVAL_PALETTES = Object.freeze({
  diya:["fireworks","rangoli","lanterns","marigold","sparkle","fireflies"],
  holi:["rainbow","bubbles","confetti","butterflies","hearts","petals"],
  christmas:["snow","snowdrift","aurora","stars","fireflies","sparkle","bubbles"],
  confetti:["fireworks","balloons","ribbon","stars","paperplanes","sparkle"],
  tricolor:["kites","ribbon","fireworks","paperplanes","stars","balloons"],
  petals:["butterflies","lotus","sakura","marigold","dandelion","hearts"],
  snow:["snowdrift","aurora","stars","meteors","sparkle","bubbles","fireflies"],
  sunlight:["rainbow","ocean","bubbles","fireflies","ribbon","sunset"],
  rain:["umbrellas","ocean","rainbow","bubbles","clouds","aurora"],
  clouds:["rainbow","ocean","meteors","aurora","fireflies"],
  crescent:["lanterns","stars","fireflies","sparkle","rangoli","meteors"],
  kites:["paperplanes","balloons","ribbon","butterflies","sunlight","sparkle"]
});
/* Movable observances use the published Central Government Delhi/New Delhi
   gazetted + restricted calendars for 2026 and 2027. These are celebration cues,
   not closure notices or a universal Panchang. Moon-sighting dates are marked;
   regional dates can differ. Extend only from an official annual calendar. */
const HAE_MOVABLE_FESTIVALS = Object.freeze({
  2026: [
    ["2026-01-03","Hazarat Ali's Birthday · moon-sighting","crescent"],
    ["2026-01-14","Makar Sankranti / Magha Bihu","kites"], ["2026-01-14","Pongal","petals"],
    ["2026-01-23","Basant Panchami","petals"], ["2026-02-01","Guru Ravi Das's Birthday","petals"],
    ["2026-02-12","Swami Dayananda Saraswati's Birthday","petals"], ["2026-02-15","Maha Shivaratri","crescent"],
    ["2026-02-19","Shivaji Jayanti","petals"], ["2026-03-03","Holika Dahan / Dolyatra","holi"],
    ["2026-03-04","Holi","holi"], ["2026-03-19","Chaitra Sukladi / Gudi Padwa / Ugadi / Cheti Chand","petals"],
    ["2026-03-20","Jamat-Ul-Vida · moon-sighting","crescent"], ["2026-03-21","Id-ul-Fitr · moon-sighting","crescent"],
    ["2026-03-26","Ram Navami","diya"], ["2026-03-31","Mahavir Jayanti","petals"],
    ["2026-04-03","Good Friday","petals"], ["2026-04-05","Easter Sunday","petals"],
    ["2026-04-14","Vaisakhi / Vishu / Meshadi","kites"], ["2026-04-15","Vaishakhadi / Bengal / Bohag Bihu","kites"],
    ["2026-05-01","Buddha Purnima","petals"], ["2026-05-09","Guru Rabindranath Tagore's Birthday","petals"],
    ["2026-05-27","Id-ul-Zuha / Bakrid · moon-sighting","crescent"],
    ["2026-06-26","Muharram · moon-sighting","crescent"], ["2026-07-16","Rath Yatra","petals"],
    ["2026-08-15","Parsi New Year's Day / Nauraj","confetti"],
    ["2026-08-26","Milad-un-Nabi · moon-sighting","crescent"], ["2026-08-26","Onam / Thiru Onam","petals"],
    ["2026-08-28","Raksha Bandhan","petals"], ["2026-09-04","Janmashtami","diya"],
    ["2026-09-14","Ganesh Chaturthi","petals"], ["2026-10-18","Dussehra · Saptami","diya"],
    ["2026-10-19","Dussehra · Maha Ashtami","diya"], ["2026-10-20","Dussehra / Vijayadashami","diya"],
    ["2026-10-26","Maharishi Valmiki's Birthday","petals"], ["2026-10-29","Karwa Chauth","crescent"], ["2026-11-08","Naraka Chaturdashi","diya"],
    ["2026-11-08","Diwali / Deepavali","diya"], ["2026-11-09","Govardhan Puja","diya"],
    ["2026-11-11","Bhai Duj","petals"], ["2026-11-15","Chhath Puja","sunlight"],
    ["2026-11-24","Guru Nanak's Birthday","petals"], ["2026-11-24","Guru Tegh Bahadur's Martyrdom Day","petals"],
    ["2026-12-24","Christmas Eve","christmas"]
  ],
  2027: [
    ["2027-01-14","Makar Sankranti / Magha Bihu","kites"],
    ["2027-01-15","Pongal / Guru Gobind Singh's Birthday","petals"],
    ["2027-02-11","Basant Panchami","petals"], ["2027-02-19","Shivaji Jayanti","petals"],
    ["2027-02-20","Guru Ravi Das's Birthday","petals"], ["2027-03-02","Swami Dayananda Saraswati's Birthday","petals"],
    ["2027-03-05","Jamat-Ul-Vida · moon-sighting","crescent"], ["2027-03-06","Maha Shivaratri","crescent"],
    ["2027-03-10","Id-ul-Fitr · moon-sighting","crescent"], ["2027-03-22","Holika Dahan / Dolyatra","holi"],
    ["2027-03-23","Holi","holi"], ["2027-03-26","Good Friday","petals"],
    ["2027-03-28","Easter Sunday","petals"], ["2027-04-07","Chaitra Sukladi / Gudi Padwa / Ugadi / Cheti Chand / Navratri","petals"],
    ["2027-04-14","Vaisakhi / Vishu / Meshadi","kites"], ["2027-04-15","Vaishakhadi / Bengal / Bohag Bihu","kites"],
    ["2027-04-15","Ram Navami","diya"], ["2027-04-19","Mahavir Jayanti","petals"],
    ["2027-05-09","Guru Rabindranath Tagore's Birthday","petals"],
    ["2027-05-17","Id-ul-Zuha / Bakrid · moon-sighting","crescent"],
    ["2027-05-20","Buddha Purnima","petals"], ["2027-06-16","Muharram · moon-sighting","crescent"],
    ["2027-07-05","Rath Yatra","petals"], ["2027-08-15","Milad-un-Nabi · moon-sighting","crescent"],
    ["2027-08-15","Parsi New Year's Day / Nauraj","confetti"], ["2027-08-17","Raksha Bandhan","petals"],
    ["2027-08-25","Janmashtami","diya"], ["2027-09-04","Ganesh Chaturthi","petals"],
    ["2027-09-12","Onam / Thiru Onam","petals"], ["2027-10-06","Dussehra · Saptami","diya"],
    ["2027-10-07","Dussehra · Maha Ashtami","diya"], ["2027-10-08","Dussehra · Mahanavami","diya"],
    ["2027-10-09","Dussehra / Vijayadashami","diya"], ["2027-10-15","Maharishi Valmiki's Birthday","petals"],
    ["2027-10-18","Karwa Chauth","crescent"],
    ["2027-10-28","Naraka Chaturdashi","diya"], ["2027-10-29","Diwali / Deepavali","diya"],
    ["2027-10-30","Govardhan Puja","diya"], ["2027-10-31","Bhai Duj","petals"],
    ["2027-11-04","Chhath Puja","sunlight"], ["2027-11-14","Guru Nanak's Birthday","petals"],
    ["2027-11-24","Guru Tegh Bahadur's Martyrdom Day","petals"],
    ["2027-12-12","Hazarat Ali's Birthday · moon-sighting","crescent"], ["2027-12-24","Christmas Eve","christmas"]
  ]
});

function haeConfig(value) {
  const input = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const out = {...HAE_DEFAULTS};
  Object.keys(out).forEach(key => { if (Object.hasOwn(input, key)) out[key] = input[key]; });
  out.enabled = out.enabled === true;
  out.mode = out.mode === "manual" ? "manual" : "automatic";
  out.festivals = out.festivals !== false; out.weather = false; out.seasons = out.seasons !== false;
  out.interval = [10,15,20,30,45,60].includes(Number(out.interval)) ? Number(out.interval) : HAE_DEFAULTS.interval;
  out.duration = [4,6,8,10,12].includes(Number(out.duration)) ? Number(out.duration) : HAE_DEFAULTS.duration;
  out.preview = HAE_EFFECT_IDS.has(out.preview) ? out.preview : HAE_DEFAULTS.preview;
  return out;
}
function haeDateString(date) {
  return String(date.getFullYear()).padStart(4,"0")+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0");
}
function haeItem(id,name,effect,category) { return {id,name,effect,category}; }
function haeFestivalEvents(date) {
  const y=date.getFullYear(), m=date.getMonth()+1, d=date.getDate(), out=[];
  const add=(id,name,effect)=>out.push(haeItem("festival:"+id,name,effect,"festival"));
  if ((m===12&&d===25)) add("christmas","Christmas","christmas");
  if ((m===12&&d===31)||(m===1&&d===1)) add("new-year","New Year","confetti");
  if (m===1&&d===13) add("lohri","Lohri","kites");
  if (m===1&&d===26) add("republic-day","Republic Day","tricolor");
  if (m===8&&d===15) add("independence-day","Independence Day","tricolor");
  if (m===10&&d===2) add("gandhi-jayanti","Gandhi Jayanti","tricolor");
  if (m===11&&d===14) add("children-day","Children's Day","petals");
  const key=haeDateString(date);
  for (const row of HAE_MOVABLE_FESTIVALS[y]||[]) {
    const [day,name,effect]=row;
    if (key===day) {
      const slug=name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
      add(slug,name,effect);
    }
  }
  return out;
}
function haeSeason(date) {
  const m=date.getMonth()+1;
  if ([12,1,2].includes(m)) return haeItem("season:winter","Winter","snow","season");
  if ([3,4].includes(m)) return haeItem("season:spring","Spring","petals","season");
  if ([5,6].includes(m)) return haeItem("season:summer","Summer","sunlight","season");
  if ([7,8,9].includes(m)) return haeItem("season:monsoon","Monsoon","rain","season");
  return haeItem("season:autumn","Autumn","petals","season");
}
function haeSelect(config,date,recent,random) {
  const c=haeConfig(config),last=Array.isArray(recent)?recent:[],rng=typeof random==="function"?random:Math.random;
  if(!c.enabled||c.mode!=="automatic")return null;
  const pick=list=>{const r=Number(rng());return list[Math.min(list.length-1,Math.max(0,Math.floor((Number.isFinite(r)?r:0)*list.length)))];};
  const festivalEvents=c.festivals?haeFestivalEvents(date):[];
  if(festivalEvents.length){
    const effects=[...new Set(festivalEvents.map(item=>item.effect))],freshEvents=festivalEvents.filter(item=>!last.includes(item.effect));
    if(freshEvents.length)return pick(freshEvents);
    const companions=[...new Set(effects.flatMap(effect=>HAE_FESTIVAL_PALETTES[effect]||[]))].filter(effect=>!last.includes(effect)&&!effects.includes(effect));
    if(companions.length){const effect=pick(companions),meta=HAE_EFFECTS.find(item=>item.id===effect);return haeItem("festival-palette:"+effect,"Festival · "+(meta&&meta.label||effect),effect,"festival");}
    const fallback=HAE_EFFECTS.filter(item=>!last.includes(item.id));
    if(fallback.length){const item=pick(fallback);return haeItem("festival-palette:"+item.id,"Festival · "+item.label,item.id,"festival");}
  }
  if(!c.seasons)return null;
  const season=haeSeason(date),ids=HAE_SEASONAL_PALETTES[season.id]||[season.effect];
  let pool=ids.filter(effect=>!last.includes(effect));
  if(!pool.length)pool=HAE_EFFECTS.map(item=>item.id).filter(effect=>!last.includes(effect));
  const effect=pick(pool),meta=HAE_EFFECTS.find(item=>item.id===effect);
  return haeItem(effect===season.effect?season.id:"season-palette:"+effect,effect===season.effect?season.name:season.name+" · "+(meta&&meta.label||effect),effect,"season");
}
function haeSettingsCard() {
  const c=SeasonalAnimations.getConfig(), effects=HAE_EFFECTS.map(x=>'<option value="'+esc(x.id)+'"'+(c.preview===x.id?' selected':'')+'>'+esc(x.label)+'</option>').join("");
  const weather=SeasonalAnimations.weatherStatus();
  return '<div class="card hae-settings" style="margin-top:14px"><div class="card-h"><div><h3>✨ Seasonal &amp; festival animations</h3><div class="sub">38 subtle, temporary overlays · festival and season effects rotate automatically</div></div><span class="k-ico">✨</span></div><div class="card-b">'+
    '<div class="hae-checks"><label><input id="haeEnabled" type="checkbox"'+(c.enabled?' checked':'')+'> Enable animations</label><label><input id="haeFestivals" type="checkbox"'+(c.festivals?' checked':'')+'> Indian festivals</label><label><input id="haeSeasons" type="checkbox"'+(c.seasons?' checked':'')+'> Seasons</label></div>'+
    '<div class="grid g2 hae-fields">'+
      field("Mode",'<select class="inp" id="haeMode"><option value="automatic"'+(c.mode==='automatic'?' selected':'')+'>Automatic · scheduled</option><option value="manual"'+(c.mode==='manual'?' selected':'')+'>Manual · preview only</option></select>')+
      field("Animation duration",'<select class="inp" id="haeDuration">'+[4,6,8,10,12].map(v=>'<option value="'+v+'"'+(c.duration===v?' selected':'')+'>'+v+' seconds</option>').join("")+'</select>')+
      field("Auto-change interval",'<select class="inp" id="haeInterval">'+[[10,"10 seconds"],[15,"15 seconds"],[20,"20 seconds"],[30,"30 seconds"],[45,"45 seconds"],[60,"1 minute"]].map(([v,label])=>'<option value="'+v+'"'+(c.interval===v?' selected':'')+'>'+label+'</option>').join("")+'</select>')+
      field("Preview effect",'<select class="inp" id="haePreview">'+effects+'</select>')+
    '</div><p class="hae-status" id="haeWeatherStatus" role="status" aria-live="polite">'+esc(weather)+'</p>'+
    '<p class="hae-note">Live weather is disabled until a provider licensed for commercial use is configured. This release makes no weather API requests and asks for no location; festival and seasonal animations still work. Animation settings/history stay in this browser, outside JSON business backups and Supabase sync. Festival dates follow Delhi/New Delhi Central Government 2026–27 gazetted/restricted lists, not a universal regional calendar; moon-sighting dates may change. Recheck dates when a new official calendar is published.</p>'+
    '<div class="hae-actions"><button class="btn primary" type="button" data-hae="save">Save animation settings</button><button class="btn" type="button" data-hae="preview">▶ Preview</button><button class="btn" type="button" data-hae="reset">Reset defaults</button></div>'+
    '<p class="hae-note">When enabled, automatic mode changes to a fresh effect every selected interval (10 seconds by default). Manual mode never schedules. Device “Reduce motion” accessibility setting always wins.</p></div></div>';
}
const SeasonalAnimations = (() => {
  let config=HAE_DEFAULTS, canvas=null, ctx=null, hideSnowButton=null, raf=0, timer=0, current=null;
  let particles=[], width=0, height=0, dpr=1, recent=[];
  let media=null, booted=false;
  const intervalMs=()=>config.interval*1000;
  function getConfig(){return haeConfig(config);}
  function reduced(){try{return !!(media&&media.matches);}catch(e){return false;}}
  function canAuto(){return !!(config.enabled&&config.mode==="automatic"&&!reduced()&&!document.hidden);}
  function weatherStatus(){return "Live weather disabled pending a provider licensed for commercial use; no location or weather API request is made.";}
  function readConfig(){
    try{
      const raw=localStorage.getItem(HAE_STORAGE_KEY),stored=raw?JSON.parse(raw):null;
      const legacy=!!(stored&&typeof stored==="object"&&Number(stored.schemaVersion||0)<HAE_CONFIG_VERSION);
      config=haeConfig(legacy?{...stored,interval:HAE_DEFAULTS.interval}:stored||HAE_DEFAULTS);
      if(legacy)try{localStorage.setItem(HAE_STORAGE_KEY,JSON.stringify({...config,schemaVersion:HAE_CONFIG_VERSION}));}catch(e){}
    }catch(e){config=haeConfig(HAE_DEFAULTS);}
    try{const raw=JSON.parse(localStorage.getItem(HAE_HISTORY_KEY)||"[]");recent=Array.isArray(raw)?raw.filter(id=>HAE_EFFECT_IDS.has(id)).slice(0,3):[];}catch(e){recent=[];}
  }
  function stopSchedule(){clearTimeout(timer);timer=0;}
  function pause(){stopSchedule();stop();}
  function ensureCanvas(){
    if(!canvas){canvas=document.createElement("canvas");canvas.className="hae-canvas";canvas.setAttribute("aria-hidden","true");canvas.hidden=true;canvas.width=1;canvas.height=1;document.body.appendChild(canvas);}
    if(!hideSnowButton){
      hideSnowButton=document.createElement("button");hideSnowButton.type="button";hideSnowButton.className="hae-hide-snow";
      hideSnowButton.dataset.hae="hideSnow";hideSnowButton.setAttribute("aria-label","Hide snowfall animation");hideSnowButton.title="Hide snow";hideSnowButton.hidden=true;
      hideSnowButton.appendChild(document.createTextNode("Hide snow "));
      const close=document.createElement("span");close.setAttribute("aria-hidden","true");close.textContent="×";hideSnowButton.appendChild(close);document.body.appendChild(hideSnowButton);
    }
    try{ctx=canvas.getContext("2d",{alpha:true});}catch(e){ctx=null;}
    if(!ctx)return false;
    resize();return true;
  }
  function resize(){
    if(!canvas||!ctx)return;
    width=Math.max(1,window.innerWidth||document.documentElement.clientWidth||1);height=Math.max(1,window.innerHeight||document.documentElement.clientHeight||1);
    dpr=Math.min(1.5,Math.max(1,Number(window.devicePixelRatio)||1));canvas.width=Math.ceil(width*dpr);canvas.height=Math.ceil(height*dpr);
    canvas.style.width=width+"px";canvas.style.height=height+"px";ctx.setTransform(dpr,0,0,dpr,0,0);
    if(current)particles=makeParticles(current.effect,width,height);
  }
  function rand(min,max){return min+Math.random()*(max-min);}
  function makeParticles(effect,w,h){
    const counts={snow:34,petals:22,confetti:38,holi:21,rain:42,diya:24,tricolor:24,sunlight:18,clouds:9,crescent:14,kites:12,
      fireworks:56,sparkle:28,bubbles:18,butterflies:12,hearts:18,balloons:12,aurora:18,stars:28,meteors:9,leaves:22,rainbow:0,lotus:12,
      rangoli:18,lanterns:12,fireflies:22,ocean:0,music:14,peacock:12,marigold:14,ribbon:12,paperplanes:10,umbrellas:10,dandelion:24,sakura:18,sunset:0,snowdrift:20};
    const palettes={
      holi:["#ef476f","#ffd166","#06d6a0","#118ab2","#9b5de5","#ff7f50"],petals:["#f4a7bb","#ffd1a9","#fff0a6","#d8b4fe"],
      tricolor:["#ff9933","#ffffff","#138808"],confetti:["#f4b942","#ef476f","#118ab2","#1b9a59","#ffffff"],
      diya:["#ffd166","#ffb703","#fff1a8"],fireworks:["#ff6384","#ffd166","#4cc9f0","#b388ff","#8ce99a"],
      bubbles:["#7bdff2","#f2b5d4","#b2f7ef","#eff7f6"],butterflies:["#ff7eb6","#ffd166","#a78bfa","#70d6ff"],
      hearts:["#ff5d8f","#ff8fab","#f4a261"],balloons:["#ff6384","#ffd166","#4cc9f0","#b388ff","#8ce99a"],
      leaves:["#d97732","#e8a838","#aa5c32","#d6a84f"],lotus:["#f4a7bb","#f9c5d1","#fff0a6"],
      marigold:["#ff9f1c","#ffbf69","#ff7b00"],ribbon:["#ff6384","#ffd166","#70d6ff","#b388ff"],
      paperplanes:["#ffffff","#c7d2fe","#bae6fd"],umbrellas:["#ff6b6b","#ffd166","#4cc9f0","#b388ff"],
      sakura:["#ffb7c5","#ffd4de","#fff0f3"],peacock:["#06d6a0","#118ab2","#4361ee","#b5179e"],
      snowdrift:["#f8fbff","#dbeafe","#e0f2fe"]
    };
    const family=effect==="christmas"?"snow":effect,count=counts[family]??20,colors=palettes[family]||["#ffffff","#dbeafe","#c4b5fd"];
    return Array.from({length:count},(_,i)=>{
      const p={x:rand(0,w),y:rand(-h,h),size:rand(family==="confetti"?3:1.5,family==="confetti"?8:5),
        speed:rand(family==="rain"?4:.45,family==="rain"?8:2.2),drift:rand(-1.3,1.3),rotation:rand(0,6.28),spin:rand(-.06,.06),phase:0,alpha:rand(.35,.85),color:colors[i%colors.length]};
      if(family==="snowdrift"){
        p.size=rand(1,3.2);p.speed=rand(.5,1.35);p.drift=rand(-.55,.55);p.alpha=rand(.22,.68);
      }else if(family==="fireworks"){
        const group=i<count/2?0:1,within=i%(count/2);p.originX=w*(group?.72:.28);p.originY=h*(group?.26:.34);
        p.angle=(within/(count/2))*Math.PI*2;p.reach=rand(42,Math.min(150,w*.19));p.distance=rand(4,24);p.speed=rand(1.1,2.5);p.phase=group*.48;
        p.x=p.originX+Math.cos(p.angle)*p.distance;p.y=p.originY+Math.sin(p.angle)*p.distance;
      }else if(family==="balloons"){p.y=rand(h*.45,h+50);p.sway=rand(8,34);}
      else if(family==="meteors"){p.y=rand(-h*.3,h*.65);p.x=rand(0,w);p.speed=rand(4,8);}
      else if(family==="paperplanes"){p.y=rand(h*.25,h*.82);p.x=rand(-w*.2,w*.7);p.speed=rand(1.2,2.2);}
      else if(family==="fireflies"){p.x=rand(0,w);p.y=rand(h*.15,h*.85);p.phase=rand(0,6.28);}
      else if(family==="dandelion"){p.speed=rand(.25,1.1);p.y=rand(0,h);}
      else if(family==="umbrellas"){p.size=rand(9,15);}
      p.baseX=p.x;p.baseY=p.y;return p;
    });
  }
  function remember(effect){recent=[effect,...recent.filter(x=>x!==effect)].slice(0,3);try{localStorage.setItem(HAE_HISTORY_KEY,JSON.stringify(recent));}catch(e){}}
  function stop(){
    if(raf){try{window.cancelAnimationFrame(raf);}catch(e){}raf=0;}
    current=null;particles=[];if(hideSnowButton)hideSnowButton.hidden=true;if(ctx&&canvas){try{ctx.clearRect(0,0,width,height);}catch(e){}canvas.hidden=true;}
  }
  function play(effect,options={}){
    const preview=!!options.preview;
    if(!HAE_EFFECT_IDS.has(effect))return false;
    if(!preview&&!canAuto())return false;
    if(reduced()){
      if(preview)toast("Device Reduce motion on hai — animation preview accessibility ke liye band hai.","bad");
      return false;
    }
    if(!ensureCanvas()){
      if(preview)toast("Is browser me animation canvas available nahi hai.","bad");
      return false;
    }
    stop();
    if(!ensureCanvas())return false;
    const duration=Math.max(4,Math.min(12,Number(options.duration)||config.duration))*1000;
    current={effect,started:window.performance.now(),last:window.performance.now(),duration,festivalId:options.festivalId||"",isPreview:preview};
    if(hideSnowButton)hideSnowButton.hidden=effect!=="snowdrift";
    particles=makeParticles(effect,width,height);canvas.hidden=false;remember(effect);frame(current.last);
    return true;
  }
  function path(ctx2,points,close=true){ctx2.beginPath();points.forEach((p,i)=>i?ctx2.lineTo(p[0],p[1]):ctx2.moveTo(p[0],p[1]));if(close)ctx2.closePath();}
  function drawLights(c,w,t){
    c.save();c.globalAlpha*=.72;c.strokeStyle="rgba(255,238,180,.75)";c.lineWidth=1.4;c.beginPath();c.moveTo(w*.12,34);c.bezierCurveTo(w*.38,72,w*.62,6,w*.88,38);c.stroke();
    const colors=["#ff5c5c","#ffd166","#7dd3fc","#9ae6b4","#d8b4fe"];
    for(let i=0;i<13;i++){const x=w*(.13+i*.062),y=38+Math.sin(i*.7+t*.001)*14;c.beginPath();c.fillStyle=colors[i%colors.length];c.shadowColor=colors[i%colors.length];c.shadowBlur=9;c.arc(x,y,3.2+(i%2),0,Math.PI*2);c.fill();}
    c.restore();
  }
  function drawDiya(c,w,h,t){
    for(const ratio of [.16,.5,.84]){const x=w*ratio,y=h-32,glow=c.createRadialGradient(x,y-11,1,x,y-11,42);glow.addColorStop(0,"rgba(255,197,80,.3)");glow.addColorStop(1,"rgba(255,197,80,0)");c.fillStyle=glow;c.beginPath();c.arc(x,y-11,42,0,Math.PI*2);c.fill();
      c.fillStyle="#d98232";c.beginPath();c.ellipse(x,y,17,6,0,0,Math.PI*2);c.fill();c.strokeStyle="rgba(255,222,160,.8)";c.lineWidth=1;c.beginPath();c.ellipse(x,y-1,12,3,0,0,Math.PI*2);c.stroke();
      c.fillStyle="#fff0a6";c.beginPath();c.moveTo(x,y-5);c.quadraticCurveTo(x-7,y-14+Math.sin(t*.004+ratio)*1.6,x,y-22);c.quadraticCurveTo(x+7,y-14,x,y-5);c.fill();}
  }
  function drawCloud(c,x,y,s){c.beginPath();c.arc(x,y,s*.55,Math.PI*.95,Math.PI*1.95);c.arc(x+s*.55,y-s*.22,s*.47,Math.PI,Math.PI*1.9);c.arc(x+s*1.05,y,s*.6,Math.PI*1.1,Math.PI*2.1);c.closePath();c.fill();}
  function drawStar(c,x,y,r,color){c.save();c.translate(x,y);c.fillStyle=color;c.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,rr=i%2?r*.34:r;c.lineTo(Math.cos(a)*rr,Math.sin(a)*rr);}c.closePath();c.fill();c.restore();}
  function drawFlower(c,x,y,r,colors){for(let i=0;i<6;i++){c.save();c.translate(x,y);c.rotate(i*Math.PI/3);c.fillStyle=colors[i%colors.length];c.beginPath();c.ellipse(0,-r*.45,r*.27,r*.52,0,0,Math.PI*2);c.fill();c.restore();}c.fillStyle="#ffe08a";c.beginPath();c.arc(x,y,r*.2,0,Math.PI*2);c.fill();}
  function drawSnowdrift(c,w,h,t){
    const ridge=Math.min(30,Math.max(14,h*.027)),wave=Math.sin(t*.00055)*1.6;
    const gradient=c.createLinearGradient(0,h-ridge*1.3,0,h);gradient.addColorStop(0,"rgba(247,251,255,.52)");gradient.addColorStop(.42,"rgba(226,239,255,.68)");gradient.addColorStop(1,"rgba(198,219,244,.34)");
    const crest=()=>{c.moveTo(0,h-ridge*.48);c.bezierCurveTo(w*.11,h-ridge*1.05+wave,w*.17,h-ridge*.18-wave,w*.3,h-ridge*.5);c.bezierCurveTo(w*.43,h-ridge*1.12-wave,w*.55,h-ridge*.21+wave,w*.68,h-ridge*.52);c.bezierCurveTo(w*.8,h-ridge*1.08+wave,w*.9,h-ridge*.25-wave,w,h-ridge*.52);};
    c.save();c.fillStyle=gradient;c.shadowColor="rgba(220,235,255,.24)";c.shadowBlur=9;c.beginPath();crest();c.lineTo(w,h);c.lineTo(0,h);c.closePath();c.fill();
    c.shadowBlur=0;c.strokeStyle="rgba(255,255,255,.62)";c.lineWidth=1.2;c.beginPath();crest();c.stroke();c.restore();
  }
  function drawFixed(c,w,h,state,alpha,t){
    const effect=state.effect;c.save();c.globalAlpha=alpha;
    if(effect==="diya")drawDiya(c,w,h,t);
    if(effect==="christmas")drawLights(c,w,t);
    if(effect==="snowdrift"){
      for(let i=0;i<12;i++){const x=w*((i*73%97)/100),y=h*(.08+((i*47)%54)/100),twinkle=.35+.55*Math.abs(Math.sin(t*.0012+i));c.globalAlpha=alpha*twinkle;drawStar(c,x,y,1.4+(i%3)*.55,"rgba(235,244,255,.8)");}
      c.globalAlpha=alpha;drawSnowdrift(c,w,h,t);
    }
    if(effect==="sunlight"||effect==="sunset"){
      const x=effect==="sunset"?w*.5:w*.84,y=effect==="sunset"?h*.63:h*.13,r=Math.min(150,w*.24);
      c.fillStyle=effect==="sunset"?"rgba(255,139,92,.3)":"rgba(255,220,120,.22)";c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
      c.strokeStyle=effect==="sunset"?"rgba(255,184,120,.28)":"rgba(255,214,100,.24)";c.lineWidth=2;
      for(let i=0;i<10;i++){const a=i*Math.PI/5+t*.00005;c.beginPath();c.moveTo(x+Math.cos(a)*(r*.65),y+Math.sin(a)*(r*.65));c.lineTo(x+Math.cos(a)*(r*.84),y+Math.sin(a)*(r*.84));c.stroke();}
      if(effect==="sunset"){c.fillStyle="rgba(91,71,110,.18)";path(c,[[0,h*.86],[w*.18,h*.78],[w*.34,h*.88],[w*.55,h*.76],[w*.75,h*.87],[w,h*.79],[w,h],[0,h]]);c.fill();}}
    if(effect==="crescent"){
      const x=w*.86,y=h*.18,r=Math.min(35,w*.08);c.fillStyle="rgba(255,235,167,.88)";c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();c.fillStyle="rgba(8,15,32,.05)";c.beginPath();c.arc(x+r*.42,y-r*.18,r*.83,0,Math.PI*2);c.fill();
      for(let i=0;i<8;i++){const sx=w*(.62+(i*37%29)/100),sy=h*(.08+(i*23%26)/100);drawStar(c,sx,sy,3+(i%2),"rgba(255,246,205,.75)");}}
    if(effect==="clouds")for(let i=0;i<3;i++){c.fillStyle="rgba(226,238,255,.22)";drawCloud(c,(w*(.18+i*.31)+t*.006*(i%2?1:-1)+w)%w,h*(.13+i*.09),42+i*9);}
    if(effect==="tricolor"){
      const cols=["#ff9933","#ffffff","#138808"];
      cols.forEach((color,i)=>{c.beginPath();c.moveTo(0,h-60+i*13);c.bezierCurveTo(w*.3,h-100+i*13,w*.64,h-20+i*13,w,h-66+i*13);c.strokeStyle=color;c.globalAlpha=alpha*.58;c.lineWidth=3;c.stroke();});}
    if(effect==="kites"){
      for(let i=0;i<3;i++){const x=w*(.22+i*.28),y=h*(.22+(i%2)*.08)+Math.sin(t*.001+i)*12,s=17;c.save();c.translate(x,y);c.rotate(.25);c.fillStyle=["#ff9933","#34d399","#c084fc"][i];path(c,[[0,-s],[s,0],[0,s],[-s,0]]);c.fill();c.strokeStyle="rgba(255,255,255,.55)";c.lineWidth=1;c.beginPath();c.moveTo(0,s);c.lineTo(8,s+34);c.stroke();c.restore();}}
    if(effect==="aurora"){
      const colors=["rgba(68,235,190,.23)","rgba(93,170,255,.2)","rgba(188,112,255,.16)"];
      for(let i=0;i<3;i++){const y=h*(.22+i*.1)+Math.sin(t*.00025+i)*18;c.beginPath();c.moveTo(0,y);c.bezierCurveTo(w*.25,y-50,w*.43,y+44,w*.65,y-15);c.bezierCurveTo(w*.8,y-56,w*.9,y+20,w,y-20);c.strokeStyle=colors[i];c.lineWidth=20-i*4;c.stroke();}}
    if(effect==="rainbow"){
      const colors=["rgba(255,90,110,.22)","rgba(255,177,90,.22)","rgba(255,231,130,.22)","rgba(99,208,160,.22)","rgba(98,173,255,.22)","rgba(184,139,255,.22)"],cx=w*.5,cy=h*.7,r=Math.min(w*.46,h*.54);
      colors.forEach((color,i)=>{c.beginPath();c.arc(cx,cy,r-i*10,Math.PI,Math.PI*2);c.strokeStyle=color;c.lineWidth=9;c.stroke();});}
    if(effect==="ocean"){
      const colors=["rgba(20,184,166,.16)","rgba(56,189,248,.17)","rgba(59,130,246,.13)"];
      for(let i=0;i<3;i++){const y=h*(.8+i*.055)+Math.sin(t*.001+i)*5;c.beginPath();c.moveTo(0,y);c.bezierCurveTo(w*.2,y-30,w*.35,y+22,w*.55,y-4);c.bezierCurveTo(w*.78,y-29,w*.87,y+24,w,y-6);c.lineTo(w,h);c.lineTo(0,h);c.closePath();c.fillStyle=colors[i];c.fill();}}
    if(effect==="rangoli"){
      c.save();c.translate(w*.5,h*.72);c.rotate(t*.00012);const r=Math.min(70,w*.17,h*.2),colors=["#f472b6","#facc15","#38bdf8","#a78bfa"];
      for(let i=0;i<12;i++){c.save();c.rotate(i*Math.PI/6);c.strokeStyle=colors[i%colors.length];c.lineWidth=2;c.beginPath();c.ellipse(0,-r*.58,r*.22,r*.55,0,0,Math.PI*2);c.stroke();c.restore();}
      c.strokeStyle="rgba(255,226,150,.66)";c.lineWidth=1.5;c.beginPath();c.arc(0,0,r*.34,0,Math.PI*2);c.stroke();c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();c.restore();}
    if(effect==="lotus")for(const x of [w*.25,w*.5,w*.75])drawFlower(c,x,h*.83,Math.min(34,w*.08),["#f4a7bb","#f9c5d1","#fff0a6"]);
    if(effect==="lanterns")for(let i=0;i<4;i++){const x=w*(.14+i*.23),y=48+Math.sin(t*.001+i)*8;c.strokeStyle="rgba(255,233,177,.6)";c.lineWidth=1;c.beginPath();c.moveTo(x,0);c.lineTo(x,y);c.stroke();c.fillStyle=["rgba(255,154,64,.55)","rgba(244,114,182,.45)","rgba(250,204,21,.48)"][i%3];path(c,[[x-12,y],[x+12,y],[x+9,y+28],[x,y+36],[x-9,y+28]]);c.fill();c.beginPath();c.moveTo(x,y+36);c.lineTo(x,y+42);c.stroke();}
    if(effect==="peacock")for(let i=0;i<5;i++){const x=w*(.3+i*.1),y=h*.69;c.save();c.translate(x,y);c.rotate((i-2)*.17);c.strokeStyle="rgba(36,196,168,.6)";c.lineWidth=3;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-18,-70,0,-130);c.stroke();c.fillStyle="rgba(20,184,166,.45)";c.beginPath();c.ellipse(0,-112,10,18,0,0,Math.PI*2);c.fill();c.fillStyle="rgba(99,102,241,.56)";c.beginPath();c.ellipse(0,-112,5,9,0,0,Math.PI*2);c.fill();c.restore();}
    if(effect==="marigold"){
      c.beginPath();c.moveTo(0,14);c.bezierCurveTo(w*.28,75,w*.68,-20,w,35);c.strokeStyle="rgba(255,174,61,.55)";c.lineWidth=3;c.stroke();
      for(let i=0;i<15;i++)drawFlower(c,w*(i/14),34+Math.sin(i*.5)*20,9,["#ff9f1c","#ffbf69","#ff7b00"]);}
    c.restore();
  }
  function drawParticle(c,p,effect,alpha,t){
    c.save();c.globalAlpha=alpha*p.alpha;c.fillStyle=p.color;c.strokeStyle=p.color;
    if(effect==="snow"||effect==="christmas"||effect==="snowdrift"){
      c.beginPath();c.arc(p.x,p.y,p.size,0,Math.PI*2);c.fill();if(p.size>3){c.globalAlpha*=.55;c.beginPath();c.moveTo(p.x-p.size*1.8,p.y);c.lineTo(p.x+p.size*1.8,p.y);c.moveTo(p.x,p.y-p.size*1.8);c.lineTo(p.x,p.y+p.size*1.8);c.stroke();}}
    else if(effect==="rain"){
      c.globalAlpha*=.58;c.lineWidth=1.15;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x-4,p.y+13+p.size*2);c.stroke();}
    else if(effect==="confetti"){
      c.translate(p.x,p.y);c.rotate(p.rotation);c.globalAlpha*=.78;c.fillRect(-p.size*.5,-p.size,Math.max(2,p.size*.7),p.size*2.2);}
    else if(effect==="holi"){
      c.globalAlpha*=.5;c.beginPath();c.arc(p.x,p.y,p.size*2.2,0,Math.PI*2);c.fill();c.globalAlpha*=.8;c.beginPath();c.arc(p.x-p.size,p.y-p.size,p.size*.5,0,Math.PI*2);c.fill();}
    else if(effect==="petals"||effect==="sakura"){
      c.translate(p.x,p.y);c.rotate(p.rotation);c.globalAlpha*=.78;c.beginPath();c.ellipse(0,0,p.size*1.6,p.size*.72,.2,0,Math.PI*2);c.fill();}
    else if(effect==="tricolor"){
      c.globalAlpha*=.72;c.beginPath();c.arc(p.x,p.y,p.size*1.4,0,Math.PI*2);c.fill();}
    else if(effect==="diya"){
      c.globalAlpha*=.75;c.beginPath();c.arc(p.x,p.y,p.size,0,Math.PI*2);c.fill();}
    else if(effect==="kites"){
      c.translate(p.x,p.y);c.rotate(.55);c.globalAlpha*=.75;c.fillRect(-p.size*.6,-p.size*.6,p.size*1.2,p.size*1.2);}
    else if(effect==="fireworks"){
      const blink=.45+.55*Math.abs(Math.sin(t*.012+p.phase));c.globalAlpha*=blink;c.shadowColor=p.color;c.shadowBlur=10;c.lineWidth=1.4;
      c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x-Math.cos(p.angle)*p.size*2.2,p.y-Math.sin(p.angle)*p.size*2.2);c.stroke();c.beginPath();c.arc(p.x,p.y,p.size*.75,0,Math.PI*2);c.fill();}
    else if(effect==="sparkle"||effect==="stars"||effect==="aurora"){
      const twinkle=.45+.55*Math.abs(Math.sin(t*.003+p.phase));c.globalAlpha*=twinkle;drawStar(c,p.x,p.y,p.size*(effect==="stars"?1.3:1.7),p.color);}
    else if(effect==="bubbles"){
      const r=p.size*1.65;c.lineWidth=1.4;c.globalAlpha*=.8;c.beginPath();c.arc(p.x,p.y,r,0,Math.PI*2);c.stroke();c.globalAlpha*=.6;c.beginPath();c.arc(p.x-r*.32,p.y-r*.34,Math.max(1,r*.16),0,Math.PI*2);c.fill();}
    else if(effect==="butterflies"){
      c.translate(p.x,p.y);c.rotate(Math.sin(t*.006+p.phase)*.35);const flap=.55+Math.abs(Math.sin(t*.012+p.phase))*.45,s=p.size*1.7;c.fillStyle=p.color;
      c.beginPath();c.ellipse(-s*.5,0,s*.48,s*.68,-.35,0,Math.PI*2);c.ellipse(s*.5,0,s*.48,s*.68,.35,0,Math.PI*2);c.fill();c.strokeStyle="rgba(255,255,255,.7)";c.lineWidth=1;c.beginPath();c.moveTo(0,-s*.35*flap);c.lineTo(0,s*.42);c.stroke();}
    else if(effect==="hearts"){
      const s=p.size*1.7;c.translate(p.x,p.y);c.rotate(p.rotation*.2);c.beginPath();c.moveTo(0,s*.4);c.bezierCurveTo(-s*.15,s*.25,-s*.65,-s*.12,-s*.48,-s*.42);c.bezierCurveTo(-s*.34,-s*.72,-s*.05,-s*.58,0,-s*.38);c.bezierCurveTo(s*.08,-s*.64,s*.42,-s*.72,s*.53,-s*.42);c.bezierCurveTo(s*.7,-s*.08,s*.18,s*.32,0,s*.4);c.fill();}
    else if(effect==="balloons"){
      const s=p.size*1.7;c.beginPath();c.ellipse(p.x,p.y,s*.75,s,0,0,Math.PI*2);c.fill();path(c,[[p.x-s*.2,p.y+s*.92],[p.x+s*.2,p.y+s*.92],[p.x,p.y+s*1.16]]);c.fill();c.lineWidth=.8;c.beginPath();c.moveTo(p.x,p.y+s*1.16);c.quadraticCurveTo(p.x+Math.sin(p.phase)*5,p.y+s*1.5,p.x,p.y+s*2);c.stroke();}
    else if(effect==="meteors"){
      c.globalAlpha*=.8;c.lineWidth=1.4;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x+p.size*7,p.y-p.size*3.5);c.stroke();c.fillStyle="#ffffff";c.beginPath();c.arc(p.x,p.y,p.size*.8,0,Math.PI*2);c.fill();}
    else if(effect==="leaves"){
      c.translate(p.x,p.y);c.rotate(p.rotation);c.beginPath();c.moveTo(0,-p.size*1.5);c.quadraticCurveTo(p.size*1.8,-p.size*.4,0,p.size*1.5);c.quadraticCurveTo(-p.size*1.8,-p.size*.4,0,-p.size*1.5);c.fill();c.globalAlpha*=.65;c.beginPath();c.moveTo(0,-p.size*1.2);c.lineTo(0,p.size*1.2);c.stroke();}
    else if(effect==="fireflies"){
      const glow=.45+.55*Math.sin(t*.004+p.phase)**2;c.globalAlpha*=glow;c.shadowColor=p.color;c.shadowBlur=13;c.beginPath();c.arc(p.x,p.y,p.size*1.25,0,Math.PI*2);c.fill();}
    else if(effect==="lotus"||effect==="marigold")drawFlower(c,p.x,p.y,p.size*1.8,[p.color,"#fff0a6"]);
    else if(effect==="music"){
      const s=p.size*1.5;c.beginPath();c.arc(p.x-s*.3,p.y+s*.5,s*.42,0,Math.PI*2);c.fill();c.lineWidth=2;c.beginPath();c.moveTo(p.x,p.y+s*.45);c.lineTo(p.x,p.y-s);c.lineTo(p.x+s,p.y-s*.72);c.lineTo(p.x+s,p.y+s*.05);c.stroke();}
    else if(effect==="ribbon"){
      c.globalAlpha*=.75;c.lineWidth=p.size*.65;c.beginPath();c.moveTo(p.x-p.size*2,p.y);c.bezierCurveTo(p.x-p.size,p.y-p.size*2,p.x+p.size,p.y+p.size*2,p.x+p.size*2,p.y-p.size*.4);c.stroke();}
    else if(effect==="paperplanes"){
      const s=p.size*1.4;c.save();c.translate(p.x,p.y);c.rotate(-.12+Math.sin(t*.001+p.phase)*.08);path(c,[[-s,-s*.55],[s,0],[-s,s*.55],[-s*.32,0]]);c.fill();c.strokeStyle="rgba(255,255,255,.8)";c.lineWidth=.8;c.beginPath();c.moveTo(-s,-s*.55);c.lineTo(-s*.32,0);c.lineTo(-s,s*.55);c.stroke();c.restore();}
    else if(effect==="umbrellas"){
      const s=p.size*2;c.beginPath();c.arc(p.x,p.y,s,Math.PI,Math.PI*2);c.lineTo(p.x+s,p.y);c.quadraticCurveTo(p.x+s*.5,p.y+s*.35,p.x,p.y);c.quadraticCurveTo(p.x-s*.5,p.y+s*.35,p.x-s,p.y);c.fill();c.lineWidth=1;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x,p.y+s*1.4);c.arc(p.x+s*.2,p.y+s*1.4,s*.2,Math.PI,Math.PI*2);c.stroke();}
    else if(effect==="dandelion"){
      c.lineWidth=1;c.beginPath();c.arc(p.x,p.y,p.size*1.3,0,Math.PI*2);c.fill();for(let i=0;i<6;i++){const a=i*Math.PI/3;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x+Math.cos(a)*p.size*2.2,p.y+Math.sin(a)*p.size*2.2);c.stroke();}}
    c.restore();
  }
  function frame(stamp){
    if(!current||!ctx||!canvas)return;
    const state=current,elapsed=stamp-state.started;
    if(elapsed>=state.duration){stop();return;}
    const dt=Math.min(2.5,Math.max(0,(stamp-state.last)/16.67));state.last=stamp;
    const fade=Math.min(1,elapsed/420,(state.duration-elapsed)/1500),alpha=Math.max(0,fade)*.78;
    ctx.clearRect(0,0,width,height);drawFixed(ctx,width,height,state,alpha,stamp);
    const effect=state.effect==="christmas"?"snow":state.effect;
    for(const p of particles){
      p.phase+=.018*dt;p.rotation+=p.spin*dt;
      if(effect==="rain"){
        p.y+=p.speed*dt;p.x-=p.speed*.38*dt;if(p.y>height+25){p.y=rand(-40,-5);p.x=rand(0,width);}
      }else if(effect==="fireworks"){
        p.distance+=p.speed*dt;if(p.distance>p.reach){p.distance=rand(2,12);p.originX=rand(width*.2,width*.8);p.originY=rand(height*.15,height*.43);p.reach=rand(42,Math.min(150,width*.19));}
        p.x=p.originX+Math.cos(p.angle)*p.distance;p.y=p.originY+Math.sin(p.angle)*p.distance;
      }else if(effect==="meteors"){
        p.x-=p.speed*dt;p.y+=p.speed*.46*dt;if(p.x<-40||p.y>height*.8){p.x=rand(width*.4,width+60);p.y=rand(-height*.25,height*.35);}
      }else if(effect==="balloons"){
        p.y-=p.speed*.55*dt;p.x=p.baseX+Math.sin(p.phase)*p.sway;if(p.y<-70){p.y=height+rand(20,120);p.baseX=rand(0,width);p.x=p.baseX;}
      }else if(effect==="paperplanes"){
        p.x+=p.speed*dt;p.y=p.baseY+Math.sin(p.phase)*24;if(p.x>width+40){p.x=-40;p.baseY=rand(height*.2,height*.85);p.y=p.baseY;}
      }else if(effect==="bubbles"){
        p.y-=p.speed*.58*dt;p.x=p.baseX+Math.sin(p.phase+p.baseY*.01)*p.size*1.8;if(p.y<-30){p.y=height+rand(8,90);p.baseX=rand(0,width);p.baseY=p.y;}
      }else if(effect==="snow"||effect==="snowdrift"||effect==="petals"||effect==="sakura"||effect==="leaves"||effect==="confetti"||effect==="holi"||effect==="diya"||effect==="tricolor"||effect==="kites"||effect==="umbrellas"){
        const speed=effect==="confetti"?p.speed*2:effect==="holi"?p.speed*.65:p.speed;p.y+=speed*dt;p.x+=(Math.sin(p.phase)+p.drift*.4)*dt;
        if(p.y>height+18){p.y=rand(-45,-8);p.x=rand(0,width);}if(p.x<-15)p.x=width+10;if(p.x>width+15)p.x=-10;
      }else if(effect==="hearts"||effect==="music"||effect==="dandelion"){
        p.y-=p.speed*.5*dt;p.x=p.baseX+Math.sin(p.phase)*18;if(p.y<-30){p.y=height+rand(4,80);p.baseX=rand(0,width);p.x=p.baseX;}
      }else if(effect==="fireflies"||effect==="butterflies"||effect==="sparkle"||effect==="stars"||effect==="aurora"||effect==="ribbon"||effect==="lotus"||effect==="marigold"||effect==="peacock"){
        p.x=p.baseX+Math.sin(p.phase)*Math.min(24,width*.04);p.y=p.baseY+Math.cos(p.phase*.8)*Math.min(18,height*.035);
      }
      drawParticle(ctx,p,effect,alpha,stamp);
    }
    if(state.effect==="holi"){
      const colors=["#ff3d71","#ffd166","#22c55e","#38bdf8","#a78bfa"];
      for(let i=0;i<5;i++){ctx.save();ctx.globalAlpha=alpha*.16;ctx.fillStyle=colors[i];ctx.beginPath();ctx.arc((i%2?width:0)+(i%2?-1:1)*36,height*.22+(i%3)*height*.23,16+((stamp/28+i*11)%10),0,Math.PI*2);ctx.fill();ctx.restore();}}
    raf=window.requestAnimationFrame(frame);
  }
  function refreshWeather(){return null;}
  function schedule(delay){
    stopSchedule();if(!canAuto())return;
    timer=setTimeout(()=>{
      timer=0;if(!canAuto())return;
      const selected=haeSelect(config,new Date(),recent,Math.random);
      if(selected)play(selected.effect,{festivalId:selected.id});
      schedule(intervalMs());
    },Math.max(1000,Number(delay)||intervalMs()));
  }
  function applyConfig(next){
    const c=haeConfig(next);
    try{localStorage.setItem(HAE_STORAGE_KEY,JSON.stringify({...c,schemaVersion:HAE_CONFIG_VERSION}));}catch(e){throw new Error("Animation settings save nahi hui — browser storage full/blocked hai.");}
    config=c;stopSchedule();stop();schedule(intervalMs());return getConfig();
  }
  function resetConfig(){return applyConfig(HAE_DEFAULTS);}
  function readForm(){
    const value=id=>document.getElementById(id)?.value??"",checked=id=>!!document.getElementById(id)?.checked;
    return {enabled:checked("haeEnabled"),mode:value("haeMode"),festivals:checked("haeFestivals"),seasons:checked("haeSeasons"),
      duration:Number(value("haeDuration")),interval:Number(value("haeInterval")),preview:value("haePreview")};
  }
  function action(event){
    const button=event.target&&event.target.closest?event.target.closest("[data-hae]"):null;if(!button||button.disabled)return;
    event.preventDefault();
    try{
      if(button.dataset.hae==="save"){
        const c=applyConfig(readForm());render();toast(c.mode==="manual"?"Animation settings saved · manual preview only":"Animation settings saved · next effect after "+c.interval+" seconds","ok");
      }else if(button.dataset.hae==="preview"){
        const id=document.getElementById("haePreview")?.value||config.preview;
        config=haeConfig({...config,preview:id});
        if(play(id,{preview:true}))toast("Preview · "+HAE_EFFECTS.find(x=>x.id===id)?.label,"ok");
      }else if(button.dataset.hae==="hideSnow"){
        if(current&&current.effect==="snowdrift")stop();
      }else if(button.dataset.hae==="reset"){
        const c=resetConfig();render();toast("Animation settings reset","ok");
      }
    }catch(error){toast(error.message||"Animation setting update nahi hui","bad");}
  }
  function onVisibility(){if(document.hidden){pause();return;}schedule(intervalMs());}
  function onReducedChange(){if(reduced()){pause();return;}schedule(intervalMs());}
  function boot(){
    if(booted)return;booted=true;readConfig();
    try{media=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)");}catch(e){media=null;}
    document.addEventListener("click",action);
    document.addEventListener("visibilitychange",onVisibility);
    window.addEventListener("resize",resize);window.addEventListener("pagehide",pause);
    if(media){if(typeof media.addEventListener==="function")media.addEventListener("change",onReducedChange);else if(typeof media.addListener==="function")media.addListener(onReducedChange);}
    if(canAuto())schedule(intervalMs());
  }
  return {boot,getConfig,applyConfig,resetConfig,refreshWeather,weatherStatus,stop,pause,preview:id=>play(id,{preview:true}),
    eventsFor:haeFestivalEvents,seasonFor:haeSeason,choose:(date,observed,recentEffects,random)=>haeSelect(config,date||new Date(),recentEffects||recent,random),
    autoNow:()=>{const item=haeSelect(config,new Date(),recent,Math.random);return item?play(item.effect,{festivalId:item.id}):false;},
    state:()=>({config:getConfig(),weather:null,weatherError:"",weatherBusy:false,active:!!current,effect:current&&current.effect||null,recent:recent.slice(),reducedMotion:reduced()}),effects:HAE_EFFECTS,calendar:HAE_MOVABLE_FESTIVALS};
})();
/* v3.47 SEASONAL ANIMATION ENGINE END */
