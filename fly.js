  // ----- fly it: an aircraft sits at a point and has a destination. Say the next point (or two) and the altitude; it flies there at once -----
  var FL=null, flAnim=null;
  function flyGame(){ resetView(); state='fl'; FL={trips:0,legs:0,legOk:0,altN:0,altOk:0,pairs:rrPairs()}; gameMap(); flNew(); }
  function flStats(){ var F=FL; return '<div class="qhead"><span>מטוס '+(F.trips+1)+'</span><span>קטעים '+F.legOk+'/'+F.legs+' · גבהים '+F.altOk+'/'+F.altN+'</span></div>'; }
  function flNew(){ var F=FL; if(state!=='fl'&&state!=='flw') return; if(MIX && F.trips>=1){ mixNext({t:'הטס מטוס',s:'קטעים '+F.legOk+'/'+F.legs+' · גבהים '+F.altOk+'/'+F.altN}); return; }
    if(!F.pairs.length){ P.innerHTML=backRow('הטס מטוס')+regionChips()+'<div class="prompt">אין באזור הזה נתיבים באורך המתאים.</div><div class="tip">בחר אזור אחר או "הכל".</div>'; bindBack(); bindRegions(flyGame); return; }
    var pr=pickR(F.pairs); F.at=pr[0]; F.dest=pr[1]; F.ref=rrPath(pr[0],pr[1]); F.flown=[pr[0]]; F.miss=0; F.hint=false; F.x=g.P[F.at].x; F.y=g.P[F.at].y;
    var n1=F.ref[1]; F.hdg=Math.atan2(g.P[n1].y-F.y,g.P[n1].x-F.x); state='fl'; gameMap(); fitPts(around(F.ref)); flDraw(); flUI(''); }
  function flDraw(){ var F=FL; hiClear(); for(var k=1;k<F.flown.length;k++) hiLeg(F.flown[k-1],F.flown[k]);
    hiRing(F.dest,'ok'); hiName(F.dest); if(F.at!==F.dest){ hiName(F.at); }
    var kk=symK(), pl=el('path',{d:LIGHTP,'class':'plane',fill:'var(--acc)',stroke:'var(--land)','stroke-width':0.6},$('gHi'));
    pl.setAttribute('transform','translate('+F.x.toFixed(1)+' '+F.y.toFixed(1)+') rotate('+(F.hdg*180/Math.PI+90).toFixed(1)+') scale('+(1.15*kk).toFixed(3)+')'); F.pl=pl; }
  function flUI(fbHtml){ var F=FL;
    P.innerHTML=backRow('הטס מטוס')+(MIX?'':regionChips())+flStats()+fbHtml+
      '<div class="prompt">המטוס ב<b>'+esc(g.P[F.at].n)+'</b>, היעד <b>'+esc(g.P[F.dest].n)+'</b>. תגיד את הנקודה הבאה, או שתיים, ואת הגובה.</div>'+
      '<div class="tip">למשל "1500 פלג", או "2000 פלג אולגה". גובה שונה לכל קטע: "1500 פלג 2000 אולגה".</div>'+voiceBox('flP','החזק ותגיד')+
      '<div class="row"><button class="ghost" id="flHint">רמז</button></div>';
    bindBack(); if(!MIX) bindRegions(flyGame); bindVoice('flP','החזק ותגיד',flCheck);
    $('flHint').onclick=function(){ var nx=rrPath(F.at,F.dest); if(!nx||nx.length<2) return; F.hint=true; $('flPHeard').textContent='הבאה בנתיב הקצר: '+g.P[nx[1]].n+', גובה '+(g.alt(F.at,nx[1])||'?')+'.'; }; }
  function flCheck(text){ var F=FL; if(state!=='fl') return; var li=localInterpret(cleanTx(text),g,[],null), pts=li.points.slice();
    if(pts[0]===F.at) pts=pts.slice(1);
    if(!pts.length){ $('flPHeard').textContent='שמעתי: '+toLetters(text)+'. לא זיהיתי נקודה, נסה שוב.'; return; }
    if(pts.length>2){ $('flPHeard').textContent='עד שתי נקודות בכל פעם.'; return; }
    var prev=F.at, go=[], notes=[], bad=null;
    for(var k=0;k<pts.length;k++){ var p=pts[k], e=g.edge(prev,p);
      if(!e || g.E[e.e].mil){ bad=g.edge(p,prev)&&!g.E[g.edge(p,prev).e].mil?'הקטע '+g.P[prev].n+' – '+g.P[p].n+' חד כיווני, בכיוון ההפוך.':'אין נתיב אזרחי מ'+g.P[prev].n+' ל'+g.P[p].n+'.'; break; }
      var need=g.alt(prev,p), giv=(li.legAlts && li.legAlts[p]!=null)?li.legAlts[p]:li.alt, rem0=rrPath(prev,F.dest), rem1=rrPath(p,F.dest), d0=rem0?rrLegs(rem0):1e9, d1=rem1?rrLegs(rem1):1e9;
      var away=!rem1 || d1>=d0; F.legs++; if(!away) F.legOk++; else notes.push(g.P[p].n+' מרחיק מהיעד.');
      if(need){ F.altN++; if(giv==null) notes.push('חסר גובה ל'+g.P[p].n+': '+need+'.'); else if(Math.abs(giv-need)<50) F.altOk++; else notes.push('ל'+g.P[p].n+' הגובה '+need+', אמרת '+giv+'.'); }
      go.push(p); prev=p; }
    if(!go.length){ F.miss++; beep(330,0.12,0.05); var nx=rrPath(F.at,F.dest);
      flUI('<div class="fz bad"><span>לא זז</span><b>'+esc(bad)+'</b></div>'+(F.miss>=2&&nx&&nx.length>1?'<div class="tip">רמז: הנקודות שמחוברות ל'+esc(g.P[F.at].n)+' הן '+esc(names(g.adj[F.at].filter(function(x){ return !g.E[x.e].mil; }).map(function(x){ return x.to; })))+'.</div>':'')); return; }
    F.miss=0; state='flw'; var seg=[F.at].concat(go), si=1, t0=performance.now(), ms=650;
    function step(now){ if(FL!==F||state!=='flw') return; var a=g.P[seg[si-1]], b=g.P[seg[si]], f=Math.min(1,(now-t0)/ms); F.x=a.x+(b.x-a.x)*f; F.y=a.y+(b.y-a.y)*f; F.hdg=Math.atan2(b.y-a.y,b.x-a.x);
      if(F.pl) F.pl.setAttribute('transform','translate('+F.x.toFixed(1)+' '+F.y.toFixed(1)+') rotate('+(F.hdg*180/Math.PI+90).toFixed(1)+') scale('+(1.15*symK()).toFixed(3)+')');
      if(f>=1){ F.flown.push(seg[si]); hiLeg(seg[si-1],seg[si]); si++; t0=now; if(si>=seg.length){ flArrive(go,notes,bad); return; } }
      flAnim=requestAnimationFrame(step); }
    beep(notes.length?520:988,0.08,0.04); flAnim=requestAnimationFrame(step); }
  function flArrive(go,notes,bad){ var F=FL; F.at=go[go.length-1]; state='fl'; flDraw();
    var fb=(notes.length||bad?'<div class="fz bad"><span>שים לב</span><ul>'+notes.concat(bad?[bad]:[]).map(function(t){ return '<li>'+esc(t)+'</li>'; }).join('')+'</ul></div>':'<div class="fz ok"><span>נכון</span><b>'+esc(names(go))+'</b></div>');
    if(F.at===F.dest){ F.trips++; var ref=F.ref, flown=F.flown, extra=flown.length-ref.length;
      P.innerHTML=backRow('הטס מטוס')+flStats()+fb+'<div class="fz ok"><span>הגעת ל'+esc(g.P[F.dest].n)+'</span><b>'+(extra>0?'בדרך ארוכה ב-'+extra+' נקודות מהקצרה: '+esc(names(ref)):'בנתיב הקצר.')+'</b></div><button class="primary" id="flNext">מטוס הבא</button>';
      bindBack(); $('flNext').onclick=flNew; if(MIX) setTimeout(function(){ if(FL===F && $('flNext')) flNew(); },1800); return; }
    flUI(fb); }

