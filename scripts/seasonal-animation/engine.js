/* v3.45 SEASONAL ANIMATION ENGINE BEGIN
   Device-local, opt-in canvas effects. Live weather is deliberately disabled until a commercially licensed provider is configured.
   The small curated Indian festival calendar is separate and extendable.
*/
const HAE_STORAGE_KEY = "hisaabPro.animations.v1";
const HAE_HISTORY_KEY = "hisaabPro.animationHistory.v1";
const HAE_DEFAULTS = Object.freeze({
  enabled: false, mode: "automatic", festivals: true, weather: false, seasons: true,
  interval: 60, duration: 6, preview: "diya"
});
const HAE_EFFECTS = Object.freeze([
  {id:"diya",label:"Diwali · diya + golden particles"},
  {id:"holi",label:"Holi · soft colour splashes"},
  {id:"christmas",label:"Christmas · snow + lights"},
  {id:"confetti",label:"New Year · confetti"},
  {id:"tricolor",label:"Republic / Independence · tricolour"},
  {id:"petals",label:"Flower petals"},
  {id:"snow",label:"Winter · snow"},
  {id:"sunlight",label:"Summer / sunny · warm light"},
  {id:"rain",label:"Monsoon / rainy · rain"},
  {id:"clouds",label:"Cloudy sky"},
  {id:"crescent",label:"Eid · crescent + stars"},
  {id:"kites",label:"Harvest festivals · kites"}
]);
const HAE_EFFECT_IDS = new Set(HAE_EFFECTS.map(effect => effect.id));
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
  out.interval = [30,60,90,120,180].includes(Number(out.interval)) ? Number(out.interval) : HAE_DEFAULTS.interval;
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
  const c=haeConfig(config), last=Array.isArray(recent)?recent:[], rng=typeof random==="function"?random:Math.random;
  if (!c.enabled||c.mode!=="automatic") return null;
  let list=c.festivals?haeFestivalEvents(date):[];
  if (!list.length&&c.seasons) list=[haeSeason(date)];
  if (!list.length) return null;
  const fresh=list.filter(item=>!last.includes(item.effect));
  const pool=fresh.length?fresh:list;
  const r=Number(rng());
  return pool[Math.min(pool.length-1,Math.max(0,Math.floor((Number.isFinite(r)?r:0)*pool.length)))];
}
function haeSettingsCard() {
  const c=SeasonalAnimations.getConfig(), effects=HAE_EFFECTS.map(x=>'<option value="'+esc(x.id)+'"'+(c.preview===x.id?' selected':'')+'>'+esc(x.label)+'</option>').join("");
  const weather=SeasonalAnimations.weatherStatus();
  return '<div class="card hae-settings" style="margin-top:14px"><div class="card-h"><div><h3>✨ Seasonal &amp; festival animations</h3><div class="sub">Subtle, temporary overlay · existing panel layout/components unchanged</div></div><span class="k-ico">✨</span></div><div class="card-b">'+
    '<div class="hae-checks"><label><input id="haeEnabled" type="checkbox"'+(c.enabled?' checked':'')+'> Enable animations</label><label><input id="haeFestivals" type="checkbox"'+(c.festivals?' checked':'')+'> Indian festivals</label><label><input id="haeSeasons" type="checkbox"'+(c.seasons?' checked':'')+'> Seasons</label></div>'+
    '<div class="grid g2 hae-fields">'+
      field("Mode",'<select class="inp" id="haeMode"><option value="automatic"'+(c.mode==='automatic'?' selected':'')+'>Automatic · scheduled</option><option value="manual"'+(c.mode==='manual'?' selected':'')+'>Manual · preview only</option></select>')+
      field("Animation duration",'<select class="inp" id="haeDuration">'+[4,6,8,10,12].map(v=>'<option value="'+v+'"'+(c.duration===v?' selected':'')+'>'+v+' seconds</option>').join("")+'</select>')+
      field("Interval",'<select class="inp" id="haeInterval">'+[[30,"30 minutes"],[60,"1 hour"],[90,"1.5 hours"],[120,"2 hours"],[180,"3 hours"]].map(([v,label])=>'<option value="'+v+'"'+(c.interval===v?' selected':'')+'>'+label+'</option>').join("")+'</select>')+
      field("Preview effect",'<select class="inp" id="haePreview">'+effects+'</select>')+
    '</div><p class="hae-status" id="haeWeatherStatus" role="status" aria-live="polite">'+esc(weather)+'</p>'+
    '<p class="hae-note">Live weather is disabled until a provider licensed for commercial use is configured. This release makes no weather API requests and asks for no location; festival and seasonal animations still work. Animation settings/history stay in this browser, outside JSON business backups and Supabase sync. Festival dates follow Delhi/New Delhi Central Government 2026–27 gazetted/restricted lists, not a universal regional calendar; moon-sighting dates may change. Recheck dates when a new official calendar is published.</p>'+
    '<div class="hae-actions"><button class="btn primary" type="button" data-hae="save">Save animation settings</button><button class="btn" type="button" data-hae="preview">▶ Preview</button><button class="btn" type="button" data-hae="reset">Reset defaults</button></div>'+
    '<p class="hae-note">Animations wait one full interval after opening/saving. Manual mode never schedules. Device “Reduce motion” accessibility setting always wins.</p></div></div>';
}
const SeasonalAnimations = (() => {
  let config=HAE_DEFAULTS, canvas=null, ctx=null, raf=0, timer=0, current=null;
  let particles=[], width=0, height=0, dpr=1, recent=[];
  let media=null, booted=false;
  const intervalMs=()=>config.interval*60*1000;
  function getConfig(){return haeConfig(config);}
  function reduced(){try{return !!(media&&media.matches);}catch(e){return false;}}
  function canAuto(){return !!(config.enabled&&config.mode==="automatic"&&!reduced()&&!document.hidden);}
  function weatherStatus(){return "Live weather disabled pending a provider licensed for commercial use; no location or weather API request is made.";}
  function readConfig(){
    try{const raw=localStorage.getItem(HAE_STORAGE_KEY);config=haeConfig(raw?JSON.parse(raw):HAE_DEFAULTS);}catch(e){config=haeConfig(HAE_DEFAULTS);}
    try{const raw=JSON.parse(localStorage.getItem(HAE_HISTORY_KEY)||"[]");recent=Array.isArray(raw)?raw.filter(id=>HAE_EFFECT_IDS.has(id)).slice(0,3):[];}catch(e){recent=[];}
  }
  function stopSchedule(){clearTimeout(timer);timer=0;}
  function pause(){stopSchedule();stop();}
  function ensureCanvas(){
    if(!canvas){canvas=document.createElement("canvas");canvas.className="hae-canvas";canvas.setAttribute("aria-hidden","true");canvas.hidden=true;canvas.width=1;canvas.height=1;document.body.appendChild(canvas);}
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
    const family=effect==="christmas"?"snow":effect, counts={snow:34,petals:22,confetti:38,holi:21,rain:42,diya:24,tricolor:24,sunlight:18,clouds:9,crescent:14,kites:12};
    const count=counts[family]||20,colors=family==="holi"?["#ef476f","#ffd166","#06d6a0","#118ab2","#9b5de5","#ff7f50"]:
      family==="petals"?["#f4a7bb","#ffd1a9","#fff0a6","#d8b4fe"]:
      family==="tricolor"?["#ff9933","#ffffff","#138808"]:
      family==="confetti"?["#f4b942","#ef476f","#118ab2","#1b9a59","#ffffff"]:
      family==="diya"?["#ffd166","#ffb703","#fff1a8"]:["#ffffff","#dbeafe"];
    return Array.from({length:count},(_,i)=>({x:rand(0,w),y:rand(-h,h),size:rand(family==="confetti"?3:1.5,family==="confetti"?8:5),
      speed:rand(family==="rain"?4:0.45,family==="rain"?8:2.2),drift:rand(-1.3,1.3),rotation:rand(0,6.28),spin:rand(-.06,.06),phase:rand(0,6.28),alpha:rand(.35,.85),color:colors[i%colors.length]}));
  }
  function remember(effect){recent=[effect,...recent.filter(x=>x!==effect)].slice(0,3);try{localStorage.setItem(HAE_HISTORY_KEY,JSON.stringify(recent));}catch(e){}}
  function stop(){
    if(raf){try{window.cancelAnimationFrame(raf);}catch(e){}raf=0;}
    current=null;particles=[];if(ctx&&canvas){try{ctx.clearRect(0,0,width,height);}catch(e){}canvas.hidden=true;}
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
  function drawFixed(c,w,h,state,alpha,t){
    c.save();c.globalAlpha=alpha;
    if(state.effect==="diya")drawDiya(c,w,h,t);
    if(state.effect==="christmas")drawLights(c,w,t);
    if(state.effect==="sunlight"){
      const x=w*.84,y=h*.13,r=Math.min(190,w*.28),g=c.createRadialGradient(x,y,1,x,y,r);g.addColorStop(0,"rgba(255,220,120,.22)");g.addColorStop(1,"rgba(255,214,100,0)");c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
      c.strokeStyle="rgba(255,214,100,.24)";c.lineWidth=2;for(let i=0;i<10;i++){const a=i*Math.PI/5+t*.00005;c.beginPath();c.moveTo(x+Math.cos(a)*36,y+Math.sin(a)*36);c.lineTo(x+Math.cos(a)*52,y+Math.sin(a)*52);c.stroke();}}
    if(state.effect==="crescent"){
      const x=w*.86,y=h*.18,r=Math.min(35,w*.08);c.fillStyle="rgba(255,235,167,.88)";c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();c.fillStyle="rgba(8,15,32,.05)";c.beginPath();c.arc(x+r*.42,y-r*.18,r*.83,0,Math.PI*2);c.fill();
      for(let i=0;i<8;i++){const sx=w*(.62+(i*37%29)/100),sy=h*(.08+(i*23%26)/100);c.fillStyle="rgba(255,246,205,.75)";c.beginPath();c.arc(sx,sy,1.4+(i%2),0,Math.PI*2);c.fill();}}
    if(state.effect==="clouds")for(let i=0;i<3;i++){c.fillStyle="rgba(226,238,255,.22)";drawCloud(c,(w*(.18+i*.31)+t*.006*(i%2?1:-1)+w)%w,h*(.13+i*.09),42+i*9);}
    if(state.effect==="tricolor"){
      const cols=["#ff9933","#ffffff","#138808"];
      cols.forEach((color,i)=>{c.beginPath();c.moveTo(0,h-60+i*13);c.bezierCurveTo(w*.3,h-100+i*13,w*.64,h-20+i*13,w,h-66+i*13);c.strokeStyle=color;c.globalAlpha=alpha*.58;c.lineWidth=3;c.stroke();});}
    if(state.effect==="kites"){
      for(let i=0;i<3;i++){const x=w*(.22+i*.28),y=h*(.22+(i%2)*.08)+Math.sin(t*.001+i)*12,s=17;c.save();c.translate(x,y);c.rotate(.25);c.fillStyle=["#ff9933","#34d399","#c084fc"][i];path(c,[[0,-s],[s,0],[0,s],[-s,0]]);c.fill();c.strokeStyle="rgba(255,255,255,.55)";c.lineWidth=1;c.beginPath();c.moveTo(0,s);c.lineTo(8,s+34);c.stroke();c.restore();}}
    c.restore();
  }
  function drawParticle(c,p,effect,alpha,t){
    c.save();c.globalAlpha=alpha*p.alpha;c.fillStyle=p.color;c.strokeStyle=p.color;
    if(effect==="snow"||effect==="christmas"){
      c.beginPath();c.arc(p.x,p.y,p.size,0,Math.PI*2);c.fill();if(p.size>3){c.globalAlpha*=.55;c.beginPath();c.moveTo(p.x-p.size*1.8,p.y);c.lineTo(p.x+p.size*1.8,p.y);c.moveTo(p.x,p.y-p.size*1.8);c.lineTo(p.x,p.y+p.size*1.8);c.stroke();}}
    else if(effect==="rain"){
      c.globalAlpha*=.58;c.lineWidth=1.15;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x-4,p.y+13+p.size*2);c.stroke();}
    else if(effect==="confetti"){
      c.translate(p.x,p.y);c.rotate(p.rotation);c.globalAlpha*=.78;c.fillRect(-p.size*.5,-p.size,Math.max(2,p.size*.7),p.size*2.2);}
    else if(effect==="holi"){
      c.globalAlpha*=.5;c.beginPath();c.arc(p.x,p.y,p.size*2.2,0,Math.PI*2);c.fill();c.globalAlpha*=.8;c.beginPath();c.arc(p.x-p.size,p.y-p.size,p.size*.5,0,Math.PI*2);c.fill();}
    else if(effect==="petals"){
      c.translate(p.x,p.y);c.rotate(p.rotation);c.globalAlpha*=.78;c.beginPath();c.ellipse(0,0,p.size*1.6,p.size*.72,.2,0,Math.PI*2);c.fill();}
    else if(effect==="tricolor"){
      c.globalAlpha*=.72;c.beginPath();c.arc(p.x,p.y,p.size*1.4,0,Math.PI*2);c.fill();}
    else if(effect==="diya"){
      c.globalAlpha*=.75;c.beginPath();c.arc(p.x,p.y,p.size,0,Math.PI*2);c.fill();}
    else if(effect==="kites"){
      c.translate(p.x,p.y);c.rotate(.55);c.globalAlpha*=.75;c.fillRect(-p.size*.6,-p.size*.6,p.size*1.2,p.size*1.2);}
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
      if(effect==="rain"){p.y+=p.speed*dt;p.x-=p.speed*.38*dt;if(p.y>height+25){p.y=rand(-40,-5);p.x=rand(0,width);}}
      else if(effect==="snow"||effect==="petals"||effect==="confetti"||effect==="holi"||effect==="diya"||effect==="tricolor"||effect==="kites"){
        const speed=effect==="confetti"?p.speed*2:effect==="holi"?p.speed*.65:p.speed;p.y+=speed*dt;p.x+=(Math.sin(p.phase)+p.drift*.4)*dt;
        if(p.y>height+18){p.y=rand(-45,-8);p.x=rand(0,width);}if(p.x<-15)p.x=width+10;if(p.x>width+15)p.x=-10;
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
    try{localStorage.setItem(HAE_STORAGE_KEY,JSON.stringify(c));}catch(e){throw new Error("Animation settings save nahi hui — browser storage full/blocked hai.");}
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
        const c=applyConfig(readForm());render();toast(c.mode==="manual"?"Animation settings saved · manual preview only":"Animation settings saved · next effect after "+c.interval+" minutes","ok");
      }else if(button.dataset.hae==="preview"){
        const id=document.getElementById("haePreview")?.value||config.preview;
        config=haeConfig({...config,preview:id});
        if(play(id,{preview:true}))toast("Preview · "+HAE_EFFECTS.find(x=>x.id===id)?.label,"ok");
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
/* v3.45 SEASONAL ANIMATION ENGINE END */
