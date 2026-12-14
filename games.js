  // ================= voice memory games (study): Simon on the routes, and route recall =================
  // Simon: a route that grows by one point each round. You say the whole route aloud, from the start.
  // Route recall: from A to B, say the route. Both directions get asked, and misses come back sooner.
  function inReg(i){ return sel.region<0 || regionOf[i]===sel.region; }
  function nbrs(i,seen){ return g.adj[i].filter(function(x){ return !g.E[x.e].mil && !seen[x.to] && inReg(x.to); }).map(function(x){ return x.to; }); }
  function reach(j,seen){ var s={}, k; for(k in seen) s[k]=1; s[j]=1; var n1=nbrs(j,s), r=n1.length; n1.forEach(function(x){ s[x]=1; }); n1.forEach(function(x){ r+=nbrs(x,s).length; }); return r; }
  function pickR(a){ return a[Math.floor(Math.random()*a.length)]; }
  function said(text){ return localInterpret(text,g,[],null).points; }
  function names(a){ return a.map(function(i){ return g.P[i].n; }).join(', '); }
  function voiceBox(id,label){ return '<button id="'+id+'" class="tpptt"><span class="dot"></span><span id="'+id+'Txt">'+label+'</span></button>'+
    '<div class="typed" style="display:flex"><input id="'+id+'In" placeholder="או הקלד את הנקודות" autocomplete="off"><button class="ghost" id="'+id+'Send" style="flex:none">שלח</button></div><div id="'+id+'Heard" class="msg"></div>'; }
  function bindVoice(id,label,cb){ $(id+'Send').onclick=function(){ var v=$(id+'In').value.trim(); if(v) cb(v); }; $(id+'In').addEventListener('keydown',function(e){ if(e.key==='Enter') $(id+'Send').onclick(); });
    bindListen($(id),function(on){ $(id+'Txt').textContent=on?'מקשיב... שחרר לסיום':label; $(id).classList.toggle('live',on); },function(t){ if(!t){ $(id+'Heard').textContent='לא נקלט דיבור, נסה שוב.'; return; } cb(cleanTx(t)); }); }
  function gameMap(){ drawRoutes(function(e){ return !e.mil && (inReg(e.a)||inReg(e.b)); }); $('gAlts').innerHTML=''; $('names').classList.add('off'); hiClear(); refit(); }

  // ----- Simon -----
  var SG=null, SGL=+(lsGet('cvfr_sglvl','1'))||1, SGBEST={}; try{ SGBEST=JSON.parse(lsGet('cvfr_sgbest','{}'))||{}; }catch(e){ SGBEST={}; }
  var TONES=[392,440,494,523,587,659,698,784,880,988,1047,1175,1319];
  var SGN=['','קל','בינוני','קשה'], SGD=['','כל המסלול מוצג שוב בכל סיבוב, עם השמות.','המסלול מוצג שוב בלי שמות. את השמות אתה אומר מהידיעה שלך.','רק הנקודה החדשה מוצגת, בלי שם. כל השאר מהזיכרון.'];
  function sgKey(){ return SG.lvl+':'+sel.region; }
  function sgStart(){ var c=g.ends.filter(function(i){ return inReg(i) && nbrs(i,{}).length; }); if(c.length<3) c=g.P.map(function(p,i){ return i; }).filter(function(i){ return inReg(i) && nbrs(i,{}).length; }); return pickR(c); }
  function sgGrow(){ var S=SG, last=S.seq[S.seq.length-1], seen={}; S.seq.forEach(function(i){ seen[i]=1; });
    var n=nbrs(last,seen); if(!n.length) return false; var good=n.filter(function(x){ return reach(x,seen)>0; }); S.seq.push(pickR(good.length?good:n)); return true; }
  function simon(){ resetView(); state='sg'; SG={seq:[],lvl:SGL,lives:3,max:0,total:0,routes:0,fresh:true,timer:null}; gameMap(); sgIntro(); }
  function sgHead(){ var S=SG; return '<div class="qhead"><span>'+SGN[S.lvl]+' · '+'❤'.repeat(S.lives)+'</span><span>'+S.total+' נקודות · שיא מסלול '+S.max+'</span></div>'; }
  function sgIntro(){ var b=SGBEST[sgKey()]||0; hiClear();
    P.innerHTML=backRow('סיימון נתיבים')+regionChips()+
      '<div class="seg" style="align-self:flex-start">'+[1,2,3].map(function(l){ return '<button data-l="'+l+'" class="'+(SG.lvl===l?'on':'')+'">'+SGN[l]+'</button>'; }).join('')+'</div>'+
      '<div class="tip">'+SGD[SG.lvl]+'</div>'+
      '<div class="prompt">המסלול גדל בנקודה בכל סיבוב. בתורך אומרים בקול את כל הנקודות, מההתחלה ולפי הסדר.</div>'+
      '<div class="tip">שלושה לבבות. טעות או "הצג שוב" עולים לב. זיהוי דיבור שגוי לא עולה כלום.</div>'+
      (b?'<div class="qhead"><span>השיא שלך ברמה ובאזור האלה</span><span>'+b+' נקודות במסלול</span></div>':'')+
      '<button class="primary" id="sgGo">התחל</button>';
    bindBack(); bindRegions(simon);
    Array.prototype.forEach.call(P.querySelectorAll('[data-l]'),function(x){ x.onclick=function(){ SG.lvl=SGL=+x.dataset.l; lsSet('cvfr_sglvl',String(SGL)); sgIntro(); }; });
    $('sgGo').onclick=sgNewRoute; }
  function sgNewRoute(){ var S=SG; S.seq=[sgStart()]; sgGrow(); S.fresh=true; sgShow(); }
  function sgShow(){ var S=SG; clearTimeout(S.timer); hiClear(); state='sg'; var seq=S.seq, n=seq.length, from=(S.lvl===3&&!S.fresh)?n-1:0, k=from, step=S.lvl===1?900:750;
    P.innerHTML=backRow('סיימון נתיבים')+sgHead()+'<div class="prompt">תסתכל...</div><div class="tip">'+n+' נקודות בסיבוב הזה'+(from?', רק החדשה מוצגת':'')+'.</div>'; bindBack();
    function tick(){ if(SG!==S || state!=='sg') return;
      if(k>=n){ S.fresh=false; S.timer=setTimeout(sgYour,700); return; }
      var i=seq[k]; if(k>0) hiLeg(seq[k-1],i); hiRing(i); if(S.lvl===1) hiName(i);
      beep(TONES[k%TONES.length],0.2,0.05); k++; S.timer=setTimeout(tick,step); }
    S.timer=setTimeout(tick,500); }
  function sgYour(){ var S=SG; if(state!=='sg') return; hiClear();
    P.innerHTML=backRow('סיימון נתיבים')+sgHead()+'<div class="prompt">תורך: '+S.seq.length+' נקודות, מההתחלה.</div>'+voiceBox('sgP','החזק ותגיד את הנקודות')+
      '<div class="row"><button class="ghost" id="sgRe">הצג שוב (עולה לב)</button></div>';
    bindBack(); bindVoice('sgP','החזק ותגיד את הנקודות',sgCheck);
    $('sgRe').onclick=function(){ S.lives--; if(S.lives<=0){ sgOver(); return; } S.fresh=true; sgShow(); }; }
  function sgMark(seq,pts){ hiClear(); seq.forEach(function(i,k){ if(k>0) hiLeg(seq[k-1],i); });
    seq.forEach(function(i,k){ var ok=pts[k]===i; hiRing(i,ok?'ok':'bad'); hiName(i); }); }
  function sgCheck(text){ var S=SG, seq=S.seq, pts=said(text), bad=-1;
    for(var k=0;k<seq.length;k++) if(pts[k]!==seq[k]){ bad=k; break; }
    if(bad<0 && pts.length>seq.length) bad=seq.length;
    sgMark(seq,pts);
    if(bad<0){ S.total+=seq.length; S.max=Math.max(S.max,seq.length); beep(1047,0.12,0.05);
      var grew=sgGrow();
      P.innerHTML=backRow('סיימון נתיבים')+sgHead()+'<div class="fz ok"><span>נכון</span><b>'+esc(names(seq.slice(0,grew?seq.length-1:seq.length)))+'</b></div>'+
        (grew?'<div class="tip">ממשיכים, עוד נקודה.</div>':'<div class="fz ok"><span>השלמת את הנתיב</span><b>הגעת לסוף, עד '+esc(g.P[seq[seq.length-1]].n)+'.</b></div><button class="primary" id="sgNew">נתיב חדש</button>');
      bindBack(); if(grew) S.timer=setTimeout(sgShow,1500); else { S.routes++; $('sgNew').onclick=sgNewRoute; } return; }
    var short=pts.length && pts.length<seq.length && bad===pts.length;
    P.innerHTML=backRow('סיימון נתיבים')+sgHead()+
      '<div class="fz"><span>שמעתי</span><b>'+esc(toLetters(text))+'</b><span>'+(pts.length?'זיהיתי: '+esc(names(pts)):'לא זיהיתי שמות נקודות')+'</span></div>'+
      '<div class="fz bad"><span>'+(short?'עצרת אחרי '+pts.length+' נקודות':'הטעות בנקודה '+(bad+1))+'</span><b>'+(pts[bad]!=null?'אמרת '+esc(g.P[pts[bad]].n)+', ':'')+'צריך '+esc(bad<seq.length?g.P[seq[bad]].n:'לעצור')+'</b></div>'+
      '<div class="fz ok"><span>המסלול</span><b>'+esc(names(seq))+'</b></div>'+
      '<div class="row"><button class="ghost" id="sgMis">הזיהוי טעה, שוב</button><button class="primary" id="sgOk">הבנתי</button></div>';
    bindBack(); $('sgMis').onclick=sgYour;
    $('sgOk').onclick=function(){ S.lives--; if(S.lives<=0){ sgOver(); return; } S.fresh=true; sgShow(); }; }
  function sgOver(){ var S=SG, k=sgKey(), nb=S.max>(SGBEST[k]||0); if(nb){ SGBEST[k]=S.max; lsSet('cvfr_sgbest',JSON.stringify(SGBEST)); } state='done';
    P.innerHTML=backRow('סיימון נתיבים')+'<div class="prompt">נגמרו הלבבות.</div><div class="stats"><span>מסלול הכי ארוך</span><b>'+S.max+' נקודות'+(nb?' · שיא חדש':'')+'</b><span>סך הכל נאמרו נכון</span><b>'+S.total+'</b><span>נתיבים שהושלמו</span><b>'+S.routes+'</b></div>'+
      '<div class="row"><button class="ghost" id="sgMenu">חזרה</button><button class="primary" id="sgAgain">שוב</button></div>';
    bindBack(); $('sgMenu').onclick=function(){ topic('cvfr'); }; $('sgAgain').onclick=simon; }

  // ----- route recall: from A to B, say the route (civil routes) -----
  var RR=null, RRL=+(lsGet('cvfr_rrlvl','1'))||1, RRS={}; try{ RRS=JSON.parse(lsGet('cvfr_rrs','{}'))||{}; }catch(e){ RRS={}; }
  var RRLEN=[null,[2,3],[3,5],[5,9]];
  function rrPath(a,b){ return g.path(a,b,false); }
  function rrLegs(p){ var d=0; for(var k=1;k<p.length;k++) d+=g.dist(p[k-1],p[k]); return d; }
  function rrPairs(){ var L=RRLEN[RRL], out=[], pts=g.P.map(function(p,i){ return i; }).filter(inReg);
    pts.forEach(function(a){ pts.forEach(function(b){ if(a===b) return; var p=rrPath(a,b); if(!p || !p.every(inReg)) return; var n=p.length-1; if(n>=L[0]&&n<=L[1]) out.push([a,b]); }); });
    return out; }
  function rrPick(){ var R=RR, now=Date.now();
    // a miss comes back after two other questions; the way back of a pair you just got right comes next sometimes
    var due=R.redo.filter(function(x){ return x.at<=R.n; })[0]; if(due){ R.redo.splice(R.redo.indexOf(due),1); return due.pr; }
    if(R.last && R.lastOk && Math.random()<0.35){ var bk=[R.last[1],R.last[0]]; if(rrPath(bk[0],bk[1])) return bk; }
    var ps=R.pairs.length?R.pairs:rrPairs(); var w=ps.map(function(pr){ var s=RRS[pr[0]+'-'+pr[1]]; return s?1+3*s.w/(s.n+1):2; }), tot=w.reduce(function(a,b){ return a+b; },0), r=Math.random()*tot;
    for(var k=0;k<ps.length;k++){ r-=w[k]; if(r<=0) return ps[k]; } return ps[ps.length-1]; }
  function routeRecall(){ resetView(); state='rr'; RR={n:0,ok:0,streak:0,miss:0,redo:[],pairs:rrPairs(),last:null,lastOk:false}; gameMap(); rrNext(); }
  function rrHead(){ return '<div class="qhead"><span>רמה '+RRL+' · '+RRLEN[RRL][0]+'-'+RRLEN[RRL][1]+' קטעים</span><span>'+RR.ok+'/'+RR.n+' נכון</span></div>'; }
  function rrNext(){ var R=RR; if(!R.pairs.length){ P.innerHTML=backRow('מסלול מהזיכרון')+regionChips()+'<div class="prompt">אין באזור הזה נתיבים באורך של רמה '+RRL+'.</div><div class="tip">בחר אזור אחר או "הכל".</div>'; bindBack(); bindRegions(routeRecall); return; }
    var pr=R.cur=rrPick(), a=pr[0], b=pr[1]; gameMap(); hiRing(a); hiName(a); hiRing(b); hiName(b);
    P.innerHTML=backRow('מסלול מהזיכרון')+regionChips()+rrHead()+
      '<div class="prompt">כלי אזרחי מ<b>'+esc(g.P[a].n)+'</b> ל<b>'+esc(g.P[b].n)+'</b>. מה הנתיב?</div>'+
      '<div class="tip">תגיד את הנקודות לפי הסדר, עד '+esc(g.P[b].n)+'. כל נתיב אזרחי תקין מתקבל.</div>'+voiceBox('rrP','החזק ותגיד את הנתיב');
    bindBack(); bindRegions(routeRecall); bindVoice('rrP','החזק ותגיד את הנתיב',rrCheck); }
  function rrCheck(text){ var R=RR, a=R.cur[0], b=R.cur[1], pts=said(text), errs=[], note='';
    if(pts[0]===a) pts=pts.slice(1);
    if(!pts.length){ $('rrPHeard').textContent='שמעתי: '+toLetters(text)+'. לא זיהיתי שמות נקודות, נסה שוב.'; return; }
    var ch=[a].concat(pts), badLeg=-1, seen={};
    for(var k=1;k<ch.length;k++){ var x=g.edge(ch[k-1],ch[k]); if(!x || g.E[x.e].mil){ badLeg=k; break; } }
    if(badLeg>0){ var x2=g.edge(ch[badLeg-1],ch[badLeg]); errs.push(x2?'הקטע '+g.P[ch[badLeg-1]].n+' – '+g.P[ch[badLeg]].n+' צבאי בלבד.':g.edge(ch[badLeg],ch[badLeg-1])?'הקטע '+g.P[ch[badLeg-1]].n+' – '+g.P[ch[badLeg]].n+' חד כיווני, בכיוון ההפוך.':'אין נתיב מ'+g.P[ch[badLeg-1]].n+' ל'+g.P[ch[badLeg]].n+'.'); }
    else if(ch[ch.length-1]!==b) errs.push('הנתיב נעצר ב'+g.P[ch[ch.length-1]].n+' ולא מגיע ל'+g.P[b].n+'.');
    ch.forEach(function(i){ if(seen[i]) errs.push('עברת פעמיים ב'+g.P[i].n+'.'); seen[i]=1; });
    var ref=rrPath(a,b), ok=!errs.length;
    if(ok && rrLegs(ch)>rrLegs(ref)*1.2+0.5) note='תקין, אבל ארוך יותר מהנתיב הקצר: '+names(ref)+'.';
    var key=a+'-'+b, s=RRS[key]||{n:0,w:0}; s.n++; if(!ok) s.w++; RRS[key]=s; lsSet('cvfr_rrs',JSON.stringify(RRS));
    var prevL=RRL, prevPairs=R.pairs, prevSt=[R.streak,R.miss];
    R.n++; R.last=R.cur; R.lastOk=ok;
    if(ok){ R.ok++; R.streak++; R.miss=0; if(R.streak>=3 && RRL<3){ RRL++; R.streak=0; R.pairs=rrPairs(); } }
    else { R.redo.push({pr:R.cur,at:R.n+2}); R.miss++; R.streak=0; if(R.miss>=2 && RRL>1){ RRL--; R.miss=0; R.pairs=rrPairs(); } }
    lsSet('cvfr_rrlvl',String(RRL));
    hiClear(); for(var j=1;j<ref.length;j++) hiLeg(ref[j-1],ref[j]); ref.forEach(function(i){ hiRing(i,'ok'); hiName(i); });
    for(var m=1;m<ch.length;m++){ var e=g.edge(ch[m-1],ch[m]), good=e && !g.E[e.e].mil && (badLeg<0||m<badLeg); if(!good || ref.indexOf(ch[m])<0) el('line',{x1:g.P[ch[m-1]].x,y1:g.P[ch[m-1]].y,x2:g.P[ch[m]].x,y2:g.P[ch[m]].y,'class':'dq '+(good?'ok':'bad')},$('gHi')); }
    P.innerHTML=backRow('מסלול מהזיכרון')+rrHead()+
      '<div class="fz"><span>אמרת</span><b>'+esc(names(pts))+'</b></div>'+
      (ok?'<div class="fz ok"><span>נכון</span><b>'+(note?esc(note):'נתיב תקין.')+'</b></div>':'<div class="fz bad"><span>מה לא נכון</span><ul>'+errs.map(function(t){ return '<li>'+esc(t)+'</li>'; }).join('')+'</ul></div>')+
      '<div class="fz ok"><span>הנתיב הקצר</span><b>'+esc(names(ref))+'</b></div>'+
      (ok?'':'<div class="tip">השאלה הזאת תחזור בעוד שתי שאלות.</div>')+
      '<div class="row"><button class="ghost" id="rrMis">הזיהוי טעה, שוב</button><button class="primary" id="rrGo">הבא</button></div>';
    bindBack(); $('rrGo').onclick=rrNext;
    $('rrMis').onclick=function(){ // undo this answer: speech was misheard
      s.n--; if(!ok) s.w--; RRS[key]=s; lsSet('cvfr_rrs',JSON.stringify(RRS)); R.n--; if(ok) R.ok--; else R.redo.pop(); R.streak=prevSt[0]; R.miss=prevSt[1]; RRL=prevL; R.pairs=prevPairs; lsSet('cvfr_rrlvl',String(RRL));
      var pr=R.cur; gameMap(); hiRing(pr[0]); hiName(pr[0]); hiRing(pr[1]); hiName(pr[1]);
      P.innerHTML=backRow('מסלול מהזיכרון')+rrHead()+'<div class="prompt">כלי אזרחי מ<b>'+esc(g.P[pr[0]].n)+'</b> ל<b>'+esc(g.P[pr[1]].n)+'</b>. מה הנתיב?</div>'+voiceBox('rrP','החזק ותגיד את הנתיב');
      bindBack(); bindVoice('rrP','החזק ותגיד את הנתיב',rrCheck); }; }

