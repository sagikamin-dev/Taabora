  // ================= more voice recall games: say it from memory, no options on the screen =================
  // Hands-free listening: the mic stays open and every new phrase is checked as it comes in.
  // Falls back to the hold-to-talk button when the browser has no speech recognizer.
  function HF(onText){ var r=null, on=false, base=0;
    function start(){ if(!SR) return false; on=true; base=0;
      try{ r=new SR(); }catch(e){ return false; } r.lang='he-IL'; r.interimResults=true; r.continuous=true; r.maxAlternatives=1;
      r.onresult=function(e){ var s='', fin=false; for(var j=base;j<e.results.length;j++){ s+=e.results[j][0].transcript+' '; if(e.results[j].isFinal) fin=true; } s=s.trim(); if(!s) return; if(onText(s,fin) || fin) base=e.results.length; };
      r.onend=function(){ base=0; if(on) setTimeout(function(){ if(on) try{ r.start(); }catch(x){} },120); }; r.onerror=function(){};
      try{ r.start(); }catch(x){} return true; }
    function stop(){ on=false; try{ r&&r.abort(); }catch(x){} }
    return {start:start, stop:stop, live:function(){ return on; }}; }
  var LIVE=null; function liveStop(){ if(LIVE){ LIVE.stop(); LIVE=null; } }
  function micBox(id){ return '<div class="row" style="align-items:center;gap:8px"><span class="dot" id="'+id+'Dot" style="width:10px;height:10px;border-radius:50%;background:var(--bad,#e5534b);display:inline-block"></span><span class="tip" id="'+id+'St" style="margin:0">המיקרופון פתוח, פשוט תגיד</span></div><div id="'+id+'Heard" class="msg"></div>'+
    '<div class="typed" style="display:flex"><input id="'+id+'In" placeholder="או הקלד" autocomplete="off"><button class="ghost" id="'+id+'Send" style="flex:none">שלח</button></div>'; }
  // listen for a game: hands-free when possible, otherwise a hold button. cb(text, final) returns true when the answer was used
  function listenFor(id,cb){ liveStop(); $(id+'Send').onclick=function(){ var v=$(id+'In').value.trim(); if(v){ $(id+'In').value=''; cb(v,true); } }; $(id+'In').addEventListener('keydown',function(e){ if(e.key==='Enter') $(id+'Send').onclick(); });
    LIVE=HF(function(t,fin){ $(id+'Heard').textContent='שמעתי: '+toLetters(t); return cb(cleanTx(t),fin); });
    if(!LIVE.start()){ LIVE=null; $(id+'St').textContent='אין זיהוי דיבור רציף בדפדפן הזה. החזק את הכפתור ודבר:'; var b=document.createElement('button'); b.className='tpptt'; b.innerHTML='<span class="dot"></span><span>החזק ודבר</span>'; $(id+'St').parentNode.after(b);
      bindListen(b,function(on){ b.classList.toggle('live',on); },function(t){ if(t) cb(cleanTx(t),true); }); } }
  function undirected(){ if(undirected.c) return undirected.c; var nb=g.P.map(function(){ return []; }); g.E.forEach(function(e){ if(e.L==='ifr') return; if(nb[e.a].indexOf(e.b)<0) nb[e.a].push(e.b); if(nb[e.b].indexOf(e.a)<0) nb[e.b].push(e.a); }); return (undirected.c=nb); }
  function weightPick(ids,stats,avoid){ var w=ids.map(function(i){ if(avoid && avoid.indexOf(i)>=0) return 0; var s=stats[i]; return s? 1+4*(s.miss||0)/(s.n+1)+(s.ms?Math.min(3,s.ms/3000):0) : 2.5; }), tot=w.reduce(function(a,b){ return a+b; },0), r=Math.random()*tot;
    for(var k=0;k<ids.length;k++){ r-=w[k]; if(r<=0) return ids[k]; } return ids[ids.length-1]; }
  function loadS(k){ try{ return JSON.parse(lsGet(k,'{}'))||{}; }catch(e){ return {}; } }

  // ----- rapid naming: a point lights up, say its name as fast as you can -----
  var RN=null, RNS=loadS('cvfr_rn');
  function rapidNaming(){ resetView(); liveStop(); state='rn'; gameMap(); var best=+lsGet('cvfr_rnbest','0')||0;
    P.innerHTML=backRow('שם מהר')+regionChips()+
      '<div class="prompt">נקודה נדלקת על המפה, בלי שם. תגיד את השם שלה הכי מהר שאתה יכול.</div>'+
      '<div class="seg" style="align-self:flex-start"><button data-m="one" class="on">נקודות בודדות</button><button data-m="run">ריצה על נתיב</button></div>'+
      '<div class="tip" id="rnD">20 נקודות. מה שאיטי או שגוי חוזר מהר יותר, גם בפעם הבאה.</div>'+
      (best?'<div class="qhead"><span>הזמן הכי טוב לנקודה, בממוצע</span><span>'+(best/1000).toFixed(1)+' שנ\'</span></div>':'')+
      '<button class="primary" id="rnGo">התחל</button>';
    bindBack(); bindRegions(rapidNaming); var mode='one';
    Array.prototype.forEach.call(P.querySelectorAll('[data-m]'),function(x){ x.onclick=function(){ mode=x.dataset.m; Array.prototype.forEach.call(P.querySelectorAll('[data-m]'),function(y){ y.classList.toggle('on',y===x); }); $('rnD').textContent=mode==='one'?'20 נקודות. מה שאיטי או שגוי חוזר מהר יותר, גם בפעם הבאה.':'נתיב של 8 נקודות נדלק אחת אחרי השנייה. אומרים כל שם ברגע שהוא נדלק, והקצב עולה כשאתה מצליח.'; }; });
    $('rnGo').onclick=function(){ rnStart(mode); }; }
  function rnStart(mode){ var ids=g.P.map(function(p,i){ return i; }).filter(inReg); if(ids.length<4) ids=g.P.map(function(p,i){ return i; });
    RN={mode:mode,ids:ids,k:0,N:mode==='one'?20:8,times:[],miss:0,redo:[],last:[],seq:null,cur:null,t0:0,tries:0,timer:null,limit:mode==='one'?7000:6000};
    if(mode==='run'){ var s=pickR(g.ends.filter(inReg).concat(ids)), seen={}, seq=[s]; seen[s]=1; while(seq.length<8){ var n=nbrs(seq[seq.length-1],seen); if(!n.length) break; var nx=pickR(n); seen[nx]=1; seq.push(nx); } RN.seq=seq; RN.N=seq.length; }
    P.innerHTML=backRow('שם מהר')+'<div class="qhead" id="rnH"></div><div class="prompt" id="rnQ">איזו נקודה?</div>'+micBox('rnM')+'<div class="row"><button class="ghost" id="rnSkip">לא יודע</button></div>';
    bindBack(); $('rnSkip').onclick=function(){ rnMiss(true); };
    listenFor('rnM',function(t,fin){ if(!RN||RN.cur==null) return false; var pts=said(t); if(pts.indexOf(RN.cur)>=0){ rnHit(); return true; } if(fin && pts.length){ RN.tries++; $('rnMHeard').textContent='אמרת '+names(pts)+'. נסה שוב.'; if(RN.tries>=2) rnMiss(false); return true; } return false; });
    if(mode==='run') fitPts(around(RN.seq)); rnNext(); }
  function rnHead(){ var R=RN, av=R.times.length?R.times.reduce(function(a,b){ return a+b; },0)/R.times.length:0; $('rnH').innerHTML='<span>'+Math.min(R.k+1,R.N)+' / '+R.N+'</span><span>'+(av?'ממוצע '+(av/1000).toFixed(1)+' שנ\' · ':'')+R.miss+' טעויות</span>'; }
  function rnNext(){ var R=RN; clearTimeout(R.timer); if(state!=='rn'||RN!==R) return; if(R.k>=R.N){ rnEnd(); return; }
    var due=R.redo.filter(function(x){ return x.at<=R.k; })[0], i;
    if(R.mode==='run') i=R.seq[R.k]; else if(due){ R.redo.splice(R.redo.indexOf(due),1); i=due.i; } else i=weightPick(R.ids,RNS,R.last);
    R.cur=i; R.tries=0; R.last.push(i); if(R.last.length>5) R.last.shift();
    if(R.mode==='one'){ hiClear(); fitPts(around([i])); } else if(R.k>0){ hiLeg(R.seq[R.k-1],i); }
    hiRing(i); rnHead(); $('rnQ').textContent=R.mode==='run'?'הבאה בנתיב':'איזו נקודה?'; R.t0=performance.now();
    R.timer=setTimeout(function(){ if(RN===R && R.cur===i) rnMiss(true); },R.limit); }
  function rnStat(i,ms,miss){ var s=RNS[i]||{n:0,miss:0,ms:0}; s.n++; if(miss) s.miss++; else s.ms=s.ms?Math.round(s.ms*0.6+ms*0.4):ms; RNS[i]=s; lsSet('cvfr_rn',JSON.stringify(RNS)); }
  function rnHit(){ var R=RN, i=R.cur, ms=performance.now()-R.t0; clearTimeout(R.timer); R.cur=null; R.times.push(ms); rnStat(i,ms,false); hiRing(i,'ok'); hiName(i); beep(988,0.08,0.04);
    if(ms>4000 && R.mode==='one') R.redo.push({i:i,at:R.k+4});
    if(R.mode==='run' && ms<2500) R.limit=Math.max(2500,R.limit-400);
    R.k++; R.timer=setTimeout(rnNext,R.mode==='run'?250:450); }
  function rnMiss(timeout){ var R=RN, i=R.cur; if(i==null) return; clearTimeout(R.timer); R.cur=null; R.miss++; rnStat(i,0,true); hiRing(i,'bad'); hiName(i); beep(330,0.15,0.05);
    $('rnMHeard').textContent=(timeout?'נגמר הזמן. ':'')+'זו '+g.P[i].n+'.'; if(R.mode==='one') R.redo.push({i:i,at:R.k+3});
    R.k++; R.timer=setTimeout(rnNext,1300); }
  function rnEnd(){ var R=RN; liveStop(); state='done'; var av=R.times.length?R.times.reduce(function(a,b){ return a+b; },0)/R.times.length:0, best=+lsGet('cvfr_rnbest','0')||0, nb=R.mode==='one'&&av&&R.miss<=2&&(!best||av<best); if(nb) lsSet('cvfr_rnbest',String(Math.round(av)));
    var slow=Object.keys(RNS).map(Number).filter(function(i){ return R.ids.indexOf(i)>=0; }).sort(function(a,b){ var A=RNS[a],B=RNS[b]; return (B.miss/(B.n)+B.ms/6000)-(A.miss/(A.n)+A.ms/6000); }).slice(0,5);
    P.innerHTML=backRow('שם מהר')+'<div class="stats"><span>ממוצע לנקודה</span><b>'+(av?(av/1000).toFixed(1)+' שנ\'':'-')+(nb?' · שיא חדש':'')+'</b><span>טעויות</span><b>'+R.miss+' מתוך '+R.N+'</b></div>'+
      (slow.length?'<div class="fz"><span>הנקודות שהכי כדאי לחזור עליהן</span><b>'+esc(names(slow))+'</b></div>':'')+
      '<div class="row"><button class="ghost" id="rnMenu">חזרה</button><button class="primary" id="rnAgain">שוב</button></div>';
    bindBack(); hiClear(); slow.forEach(function(i){ hiRing(i,'bad'); hiName(i); }); if(slow.length) fitPts(slow);
    $('rnMenu').onclick=function(){ topic('cvfr'); }; $('rnAgain').onclick=function(){ rnStart(R.mode); }; }

  // ----- neighbours: which points connect to this one? say all of them -----
  var NB=null, NBS=loadS('cvfr_nb');
  function neighbours(){ resetView(); liveStop(); state='nb'; gameMap(); var ids=g.P.map(function(p,i){ return i; }).filter(function(i){ return inReg(i) && undirected()[i].length>=2; });
    NB={ids:ids,k:0,N:8,found:[],cur:null,score:0,total:0,redo:[],last:[]};
    P.innerHTML=backRow('שכנים')+regionChips()+'<div class="prompt">נקודה מסומנת עם שם. תגיד את כל הנקודות שמחוברות אליה בנתיב, בכל סדר.</div><div class="tip">8 נקודות. גם נתיבים צבאיים נחשבים. נקודה שפספסת בה חוזרת בהמשך.</div><button class="primary" id="nbGo">התחל</button>';
    bindBack(); bindRegions(neighbours); $('nbGo').onclick=nbNext; }
  function nbNext(){ var R=NB; if(state!=='nb') return; if(R.k>=R.N){ nbEnd(); return; }
    var due=R.redo.filter(function(x){ return x.at<=R.k; })[0], i; if(due){ R.redo.splice(R.redo.indexOf(due),1); i=due.i; } else i=weightPick(R.ids,NBS,R.last);
    R.cur=i; R.found=[]; R.last.push(i); if(R.last.length>4) R.last.shift(); var nb=undirected()[i];
    gameMap(); fitPts(around([i])); hiRing(i); hiName(i);
    P.innerHTML=backRow('שכנים')+'<div class="qhead"><span>'+(R.k+1)+' / '+R.N+'</span><span>'+R.score+'/'+R.total+' נמצאו</span></div><div class="prompt">מה מחובר ל<b>'+esc(g.P[i].n)+'</b>? <span id="nbC">0/'+nb.length+'</span></div>'+micBox('nbM')+'<div class="row"><button class="ghost" id="nbDone">זהו, אין עוד</button></div>';
    bindBack(); $('nbDone').onclick=function(){ nbReveal(); };
    listenFor('nbM',function(t,fin){ if(NB!==R||R.cur!==i) return false; var pts=said(t), got=false, wrong=[]; pts.forEach(function(p){ if(p===i) return; if(nb.indexOf(p)>=0){ if(R.found.indexOf(p)<0){ R.found.push(p); got=true; hiLeg(i,p); hiRing(p,'ok'); hiName(p); beep(988,0.06,0.03); } } else wrong.push(p); });
      if(fin && wrong.length) $('nbMHeard').textContent=names(wrong)+' לא מחוברת ל'+g.P[i].n+'.';
      $('nbC').textContent=R.found.length+'/'+nb.length; if(R.found.length===nb.length){ setTimeout(function(){ if(NB===R&&R.cur===i) nbReveal(); },500); } return got||fin; }); }
  function nbReveal(){ var R=NB, i=R.cur; if(i==null) return; liveStop(); var nb=undirected()[i], miss=nb.filter(function(p){ return R.found.indexOf(p)<0; }); R.cur=null;
    miss.forEach(function(p){ el('line',{x1:g.P[i].x,y1:g.P[i].y,x2:g.P[p].x,y2:g.P[p].y,'class':'dq bad'},$('gHi')); hiRing(p,'bad'); hiName(p); });
    R.score+=R.found.length; R.total+=nb.length; var s=NBS[i]||{n:0,miss:0}; s.n++; if(miss.length){ s.miss++; R.redo.push({i:i,at:R.k+3}); } NBS[i]=s; lsSet('cvfr_nb',JSON.stringify(NBS)); R.k++;
    P.innerHTML=backRow('שכנים')+'<div class="qhead"><span>'+R.k+' / '+R.N+'</span><span>'+R.score+'/'+R.total+' נמצאו</span></div>'+
      (miss.length?'<div class="fz bad"><span>פספסת</span><b>'+esc(names(miss))+'</b></div>':'<div class="fz ok"><span>כולן</span><b>מצאת את כל '+nb.length+' הנקודות.</b></div>')+
      '<button class="primary" id="nbGo">הבא</button>';
    bindBack(); $('nbGo').onclick=nbNext; }
  function nbEnd(){ var R=NB; state='done'; liveStop();
    P.innerHTML=backRow('שכנים')+'<div class="stats"><span>נמצאו</span><b>'+R.score+' מתוך '+R.total+'</b><span>אחוז</span><b>'+(R.total?Math.round(100*R.score/R.total):0)+'%</b></div><div class="row"><button class="ghost" id="nbMenu">חזרה</button><button class="primary" id="nbAgain">שוב</button></div>';
    bindBack(); $('nbMenu').onclick=function(){ topic('cvfr'); }; $('nbAgain').onclick=neighbours; }

  // ----- altitude by voice: a leg and its direction light up, say the altitude -----
  var AV=null, AVS=loadS('cvfr_av');
  function altVoice(){ resetView(); liveStop(); state='av'; gameMap(); var legs=[]; g.E.forEach(function(e,ei){ if(e.L==='ifr'||e.mil) return; if(!(inReg(e.a)||inReg(e.b))) return; [[e.a,e.b],[e.b,e.a]].forEach(function(d){ if(g.edge(d[0],d[1]) && g.alt(d[0],d[1])) legs.push(d); }); });
    AV={legs:legs,k:0,N:12,ok:0,cur:null,redo:[]};
    P.innerHTML=backRow('גובה בקול')+regionChips()+'<div class="prompt">קטע נדלק עם חץ לכיוון הטיסה. תגיד את הגובה שלו בכיוון הזה.</div><div class="tip">12 קטעים. אפשר להגיד "2000", "אלפיים" או "שתיים וחצי".</div><button class="primary" id="avGo">התחל</button>';
    bindBack(); bindRegions(altVoice); $('avGo').onclick=avNext; }
  function avKey(d){ return d[0]+'>'+d[1]; }
  function avNext(){ var R=AV; if(state!=='av') return; if(R.k>=R.N||!R.legs.length){ avEnd(); return; }
    var due=R.redo.filter(function(x){ return x.at<=R.k; })[0], d; if(due){ R.redo.splice(R.redo.indexOf(due),1); d=due.d; }
    else { var w=R.legs.map(function(x){ var s=AVS[avKey(x)]; return s?1+4*s.miss/(s.n+1):2.5; }), tot=w.reduce(function(a,b){ return a+b; },0), r=Math.random()*tot; d=R.legs[R.legs.length-1]; for(var q=0;q<R.legs.length;q++){ r-=w[q]; if(r<=0){ d=R.legs[q]; break; } } }
    R.cur=d; gameMap(); fitPts(around(d)); hiLeg(d[0],d[1]); hiRing(d[0]); hiName(d[0]); hiRing(d[1]); hiName(d[1]);
    P.innerHTML=backRow('גובה בקול')+'<div class="qhead"><span>'+(R.k+1)+' / '+R.N+'</span><span>'+R.ok+' נכון</span></div><div class="prompt">'+esc(g.P[d[0]].n)+' ← '+esc(g.P[d[1]].n)+': מה הגובה?</div>'+micBox('avM');
    bindBack(); listenFor('avM',function(t,fin){ if(AV!==R||R.cur!==d) return false; var a=localInterpret(t,g,[],null).alt; if(a==null){ var m=t.match(/\d{3,5}/); if(m) a=+m[0]; } if(a==null) return false; if(a<100) a=a*1000; avAnswer(a); return true; }); }
  function avAnswer(v){ var R=AV, d=R.cur; if(!d) return; liveStop(); R.cur=null; var right=g.alt(d[0],d[1]), ok=Math.abs(v-right)<50, s=AVS[avKey(d)]||{n:0,miss:0}; s.n++; if(!ok){ s.miss++; R.redo.push({d:d,at:R.k+3}); } else R.ok++; AVS[avKey(d)]=s; lsSet('cvfr_av',JSON.stringify(AVS)); R.k++;
    beep(ok?988:330,0.1,0.05);
    P.innerHTML=backRow('גובה בקול')+'<div class="qhead"><span>'+R.k+' / '+R.N+'</span><span>'+R.ok+' נכון</span></div>'+(ok?'<div class="fz ok"><span>נכון</span><b>'+right+'</b></div>':'<div class="fz bad"><span>אמרת '+v+'</span><b>הגובה '+right+'</b></div>')+'<button class="primary" id="avGo">הבא</button>';
    bindBack(); $('avGo').onclick=avNext; if(ok) setTimeout(function(){ if($('avGo') && state==='av' && R.cur==null && AV===R) avNext(); },900); }
  function avEnd(){ var R=AV; state='done'; liveStop(); P.innerHTML=backRow('גובה בקול')+'<div class="stats"><span>נכון</span><b>'+R.ok+' מתוך '+R.k+'</b></div><div class="row"><button class="ghost" id="avMenu">חזרה</button><button class="primary" id="avAgain">שוב</button></div>';
    bindBack(); $('avMenu').onclick=function(){ topic('cvfr'); }; $('avAgain').onclick=altVoice; }

