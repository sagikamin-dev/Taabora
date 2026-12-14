  // ----- controller and pilot: the sim runs on the controller's phone; the two talk over PTT like a radio (no speech recognition);
  // the pilot flies the aircraft by tapping what he was told: code, points, altitude. The tool suggests the likely answers.
  var snap=null, selAc=null, snapT=null, prompt=null;
  function sugOf(a){ var s={}, lim=eng.limit(a), ifr=a.rules==='ifr';
    if(a.train){ s.train=a.phase; s.maxAlt=DATA_AREAS[a.area]?DATA_AREAS[a.area].hi:null; if(a.needRoute && a.phase==='req'){ var rp=(g.path(a.start,a.gate,{rules:'vfr'})||[]).slice(1); if(rp.length) s.pts=[rp]; s.alt=[g.alt(a.start,rp[0])||1500]; } }
    else if(a.jump){ s.jump=a.phase; }
    else { var p=g.path(lim,a.dest,a), main=p?p.slice(1,3):[]; s.pts=[]; if(main.length) s.pts.push(main);
      g.adj[lim].forEach(function(x){ var E=g.E[x.e]; if(E.L==='ifr' && !ifr) return; if(E.L!=='ifr' && ifr) return; if(main[0]===x.to || a.from===x.to) return; if(s.pts.length<3) s.pts.push([x.to]); });
      var pub=main.length?(g.alt(lim,main[0])||null):null, al=[]; if(pub) al.push(pub); if(a.assigned && al.indexOf(a.assigned)<0) al.push(a.assigned); if(pub){ [pub+500,pub-500].forEach(function(v){ if(v>=1000 && al.indexOf(v)<0 && al.length<3) al.push(v); }); } s.alt=al; }
    if(!ifr && !a.jump && !a.squawk){ var n1=String(eng.sqNext); s.sq=[n1,String(sqAfter(n1))]; } else if(a.squawk) s.sq=[String(a.squawk)];
    if(!a.qnh) s.qnh=String(eng.qnh);
    if(ifr && a.needId) s.radar={sq:a.hasSq?a.sq:null};
    if(a.pending){ s.pend=a.pending.type; }
    if(!a.handed && (a.awaiting || eng.limit(a)===a.dest)) s.hand=eng.handUnit(a);
    return s; }
  function sendSnap(){ if(!PilotLink || !eng) return; var list=eng.ac.filter(function(a){ return a.state!=='gone'; }).map(function(a){ var v=viewOf(a);
      return {id:a.id,cs:a.cs,say:a.say,x:Math.round(v.x*10)/10,y:Math.round(v.y*10)/10,hdg:Math.round(v.hdg*1000)/1000,alt:Math.round(v.alt),arrow:v.arrow,spd:v.spd,mil:v.mil,ifr:v.ifr,train:v.train,dim:v.dim,aw:v.aw,to:g.P[a.to]?g.P[a.to].n:'',sq:a.squawk||null,sug:a.handed?null:sugOf(a)}; });
    Room.send({t:'snap',to:PilotLink.id,ac:list,qnh:eng.qnh,clock:eng.clockFn()}); }
  // the pilot tapped something: turn it into an instruction for the engine; the engine's read back becomes his next line
  function pilotAct(m){ if(!eng) return; var a=eng.ac.filter(function(x){ return x.id===m.id; })[0]; if(!a) return;
    var act={ac:a,points:[],alt:null,altVerb:null,approve:null,question:null,handoff:false,freq:null,legAlts:null,prefOk:true};
    if(m.k==='sq') act.squawk=String(m.v); else if(m.k==='pts') act.points=m.v.slice(); else if(m.k==='alt') act.alt=+m.v; else if(m.k==='qnh') act.qnh=String(m.v);
    else if(m.k==='ok') act.approve=true; else if(m.k==='no') act.approve=false;
    else if(m.k==='hand'){ act.handoff=true; act.freq=eng.handFreq(a); act.unit=eng.handUnit(a); }
    else if(m.k==='area'){ act.areaOk=true; act.maxAlt=+m.v||null; act.halfHour=true; }
    else if(m.k==='ident') act.ident=true; else if(m.k==='radar') act.radar={by:m.v?'sq':'ident',code:m.v||null}; else if(m.k==='cancel') act.cancel=true;
    else if(m.k==='drop') act.drop=m.v; else if(m.k==='climb') act.alt=11000;
    else if(m.k==='txt'){ var li=localInterpret(cleanTx(String(m.v)),g,[a],null); for(var k in li){ if(li[k]!=null && k!=='ac' && k!=='unknownCs') act[k]=li[k]; } act.ac=a; }
    var fb=eng.apply(act); if(fb && fb.reply) enqueue({ac:a,text:fb.reply,kind:'readback'}); sendSnap(); }
  function ctlStart(pilotId){ game='pilot'; var p=players.filter(function(x){ return x.id===pilotId; })[0];
    var waits={}, n=0;
    PilotLink={id:pilotId, name:p?p.name:'הטייס',
      say:function(item,fin){ var id=++n; waits[id]=fin; Room.send({t:'say',to:pilotId,id:id,text:item.text,kind:item.kind,ac:item.ac?item.ac.id:null,cs:item.ac?item.ac.cs:null});
        setTimeout(function(){ if(waits[id]){ var f=waits[id]; delete waits[id]; f(); } },Math.max(15000,item.text.length*180)); },
      done:function(id){ var f=waits[id]; if(f){ delete waits[id]; f(); } },
      hush:function(){} };
    Voice.unlock(); Voice.onTalk=function(id,nm,on){ var e=$('duoTalk'); if(!e){ e=document.createElement('div'); e.id='duoTalk'; e.style.cssText='position:fixed;top:64px;left:50%;transform:translateX(-50%);background:var(--panel2,#223);border:1px solid var(--line2,#445);border-radius:12px;padding:6px 14px;font-weight:700;z-index:60;pointer-events:none'; document.body.appendChild(e); } e.textContent='🔊 '+(nm||'הטייס')+' משדר'; e.style.display=on?'block':'none'; };
    clearInterval(snapT); snapT=setInterval(sendSnap,1000);
    toast('hint','אתה הבקר. השידור עובר ישר ל'+PilotLink.name+' כמו בקשר, והוא מטיס את המטוסים לפי מה שאמרת.',null,8000);
    pickDiff('sim'); }
  // pilot side
  function pilotStart(ctlId,ctlNm){ game='pilot'; mine=ctlId; ctlName=ctlNm||'הבקר'; setScreen('duo'); P=$('duoPanel'); hiClear(); clearRoutes(); fitAll(); drawRoutes(function(e){ return e.L!=='ifr'; }); $('gAlts').innerHTML='';
    P.innerHTML=head('אתה הטייס')+'<div class="msg" id="piCtl">הבקר: '+esc(ctlName)+'. מחכים שיבחר רמה.</div>'+
      '<div id="piSay"></div><div class="regions" id="piAcs"></div><div id="piAct"></div>'+
      '<button id="piPtt" class="tpptt"><span class="dot"></span><span id="piPttTxt">החזק לשידור</span></button>';
    bindHead(); Voice.unlock(); Voice.onTalk=function(id,nm,on){ var e=$('piCtl'); if(e) e.textContent=on?'🔊 '+(nm||'הבקר')+' משדר...':'הבקר: '+ctlName; };
    var micS=null, held=false, b=$('piPtt');
    function down(e){ if(e) e.preventDefault(); if(held) return; held=true; b.classList.add('live'); $('piPttTxt').textContent='משדר... שחרר לסיום'; Voice.unlock();
      navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}}).then(function(s){ micS=s; if(!held){ s.getTracks().forEach(function(t){ t.stop(); }); return; } Voice.start(s,mine); }).catch(function(){ $('piCtl').textContent='אין גישה למיקרופון. אשר מיקרופון לאתר ונסה שוב.'; }); }
    function up(e){ if(e) e.preventDefault(); if(!held) return; held=false; b.classList.remove('live'); $('piPttTxt').textContent='החזק לשידור'; setTimeout(function(){ Voice.stop(); if(micS){ micS.getTracks().forEach(function(t){ t.stop(); }); micS=null; } if(prompt){ Room.send({t:'said',to:mine,id:prompt.id}); prompt=null; drawSay(); } },250); }
    b.addEventListener('touchstart',down,{passive:false}); b.addEventListener('touchend',up,{passive:false}); b.addEventListener('mousedown',down); b.addEventListener('mouseup',up); b.addEventListener('mouseleave',up);
    drawSay(); drawActs(); }
  function drawSay(){ var e=$('piSay'); if(!e) return; if(!prompt){ e.innerHTML=''; return; }
    e.innerHTML='<div class="fz"><span>'+(prompt.kind==='readback'?'קריאה חוזרת':'תשדר')+(prompt.cs?' · '+esc(prompt.cs):'')+'</span><b style="font-size:19px;line-height:1.35">'+esc(prompt.text)+'</b></div><div style="display:flex;justify-content:flex-start"><button class="chip" id="piSkip">דלג</button></div>';
    $('piSkip').onclick=function(){ if(!prompt) return; Room.send({t:'said',to:mine,id:prompt.id}); prompt=null; drawSay(); }; }
  function pilotSay(m){ if(game!=='pilot') pilotStart(m.from,m.name); prompt=m; if(m.ac){ selAc=m.ac; } drawSay(); drawActs(); beep(880,0.05,0.04); }
  function pilotSnap(m){ if(game!=='pilot') pilotStart(m.from,m.name); snap=m; if(selAc && !m.ac.some(function(a){ return a.id===selAc; })) selAc=null; if(!selAc){ var w=m.ac.filter(function(a){ return a.aw; })[0]||m.ac[0]; selAc=w?w.id:null; } drawActs(); }
  function chip(k,v,label,cls){ return '<button class="chip'+(cls?' '+cls:'')+'" data-k="'+k+'" data-v="'+esc(JSON.stringify(v))+'">'+esc(label)+'</button>'; }
  function drawActs(){ var A=$('piAcs'), B=$('piAct'); if(!A||!B||!snap) return; var nmP=function(i){ return g.P[i]?g.P[i].n:'?'; };
    A.innerHTML=snap.ac.map(function(a){ return '<button class="chip'+(a.id===selAc?' on':'')+'" data-ac="'+a.id+'">'+esc(a.cs)+(a.aw?' ●':'')+'</button>'; }).join('');
    Array.prototype.forEach.call(A.querySelectorAll('[data-ac]'),function(x){ x.onclick=function(){ selAc=x.dataset.ac; drawActs(); }; });
    var a=snap.ac.filter(function(x){ return x.id===selAc; })[0]; if(!a){ B.innerHTML='<div class="tip">אין עדיין מטוסים.</div>'; return; } var s=a.sug||{}, rows=[];
    rows.push('<div class="qhead"><span>'+esc(a.cs)+' · '+String(Math.round(a.alt/100)).padStart(3,'0')+(a.arrow||'')+'</span><span>'+(a.to?'ל'+esc(a.to):'')+(a.sq?' · '+a.sq:'')+'</span></div>');
    var r=[];
    if(s.sq) s.sq.forEach(function(c){ r.push(chip('sq',c,'כייל '+c)); });
    if(s.qnh) r.push(chip('qnh',s.qnh,'לחץ '+s.qnh));
    if(r.length) rows.push('<div class="regions">'+r.join('')+'</div>'); r=[];
    if(s.pts) s.pts.forEach(function(pp,i){ r.push(chip('pts',pp,pp.map(nmP).join(' '),i===0?'on':'')); });
    if(s.alt) s.alt.forEach(function(v,i){ r.push(chip('alt',v,String(v),i===0?'on':'')); });
    if(r.length) rows.push('<div class="regions">'+r.join('')+'</div>'); r=[];
    if(s.pend){ r.push(chip('ok',1,'אושר')); r.push(chip('no',0,'סורב')); }
    if(s.train==='req'||s.train==='req2'||s.train==='route') r.push(chip('area',s.maxAlt,'אישור עבודה, מרבי '+s.maxAlt));
    if(s.jump){ if(s.jump==='climb') r.push(chip('climb',1,'טיפוס 11')); r.push(chip('drop','ok','הצנחה אושרה')); r.push(chip('drop','hold','המתן להצנחה')); }
    if(s.radar){ if(!s.radar.sq) r.push(chip('ident',1,'IDENT')); r.push(chip('radar',s.radar.sq||'','מגע מכ"מ')); }
    if(s.pend==='tovfr') r.push(chip('cancel',1,'IFR בוטל'));
    if(s.hand) r.push(chip('hand',1,'עבר ל'+s.hand));
    if(r.length) rows.push('<div class="regions">'+r.join('')+'</div>');
    rows.push('<div style="display:flex;gap:8px"><input id="piTxt" placeholder="או הקלד מה הבקר אמר, למשל 2000 פלג" autocomplete="off" style="flex:1"><button class="ghost" id="piGo" style="flex:none">בצע</button></div>');
    var keep=$('piTxt')?$('piTxt').value:''; B.innerHTML=rows.join(''); if(keep) $('piTxt').value=keep;
    Array.prototype.forEach.call(B.querySelectorAll('[data-k]'),function(x){ x.onclick=function(){ var v=JSON.parse(x.dataset.v); Room.send({t:'act',to:mine,id:a.id,k:x.dataset.k,v:v}); x.classList.add('on'); x.disabled=true; }; });
    $('piGo').onclick=function(){ var v=$('piTxt').value.trim(); if(!v) return; Room.send({t:'act',to:mine,id:a.id,k:'txt',v:v}); $('piTxt').value=''; }; }
  function pilotHush(){}
  function pilotEnd(why){ prompt=null; drawSay(); if($('piCtl')) $('piCtl').textContent=why; }
