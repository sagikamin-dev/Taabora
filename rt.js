  // ----- cards along one route: next point, then its altitude, leg after leg, without jumping around the map -----
  var RT=null;
  function rtRoutes(){ var ri=sel.region, ends=g.ends.filter(function(i){ return ri<0 || regionOf[i]===ri; }), out=[], seen={};
    ends.forEach(function(a){ ends.forEach(function(b){ if(a===b) return; var k=Math.min(a,b)+'-'+Math.max(a,b); if(seen[k]) return; var p=g.path(a,b,false); if(!p || p.length<4) return; if(ri>=0 && p.filter(function(i){ return regionOf[i]===ri; }).length<p.length*0.6) return; seen[k]=1; out.push(p); }); });
    out.sort(function(x,y){ return y.length-x.length; }); var keep=[];
    out.forEach(function(p){ var dup=keep.some(function(q0){ var inn=p.filter(function(i){ return q0.indexOf(i)>=0; }).length; return inn>=p.length*0.75; }); if(!dup) keep.push(p); });
    return keep.slice(0,12); }
  function rtMenu(){ RT=null; state='rtmenu'; hiClear(); clearRoutes(); $('names').classList.add('off'); refit(); var rs=rtRoutes();
    P.innerHTML=backRow('לימוד לפי נתיב')+regionChips()+'<div class="tip">בחר נתיב. עוברים עליו נקודה אחרי נקודה: מה הנקודה הבאה, ואיזה גובה. בסוף אפשר לעבור עליו בכיוון ההפוך.</div>'+
      (rs.length?rs.map(function(p,i){ return '<button class="ghost" data-r="'+i+'" style="display:flex;justify-content:space-between;text-align:right;padding:12px 14px"><b>'+esc(nm(p[0]))+' ← '+esc(nm(p[p.length-1]))+'</b><span style="opacity:.7">'+p.length+' נקודות</span></button>'; }).join(''):'<div class="tip">אין באזור הזה נתיבים ארוכים. בחר אזור אחר או "הכל".</div>');
    bindBack(); bindRegions(rtMenu); var sb=$('stHub'); if(sb) sb.onclick=menu;
    Array.prototype.forEach.call(P.querySelectorAll('[data-r]'),function(b){ var p=rs[+b.dataset.r]; b.onclick=function(){ rtStart(p); }; }); }
  function rtCard(type,a,b){ var id=(type==='next'?'n:':'a:')+g.P[a].n+'>'+g.P[b].n, c=CARDS.filter(function(x){ return x.id===id; })[0]; if(c) return c;
    if(type==='next') return {id:id,deck:'route',type:'next',a:a,b:b,mil:false,reg:regionOf[a]};
    var al=g.alt(a,b); return al?{id:id,deck:'alt',type:'alt',a:a,b:b,alt:al,altT:g.altTxt(a,b),revT:g.altTxt(b,a),rev:g.alt(b,a),reg:regionOf[a]}:null; }
  function rtStart(path){ RT={path:path}; state='quiz'; q=[]; for(var k=1;k<path.length;k++){ var cn=Object.assign({},rtCard('next',path[k-1],path[k]),{rtK:k}); q.push(cn); var ca=rtCard('alt',path[k-1],path[k]); if(ca) q.push(Object.assign({},ca,{rtK:k})); }
    qi=0; sStats={ok:0,bad:0,tot:0}; repeats={}; clearRoutes(); $('names').classList.add('off'); ifrOn(false,false); fitPts(path); next(); }
  // legs already done stay drawn with their names; the card then marks the current leg
  function rtTrail(){ var p=RT.path, k=curC.rtK||1; for(var j=1;j<k;j++) hiLeg(p[j-1],p[j]); for(var j2=0;j2<k-1;j2++){ hiRing(p[j2],'ok'); hiName(p[j2]); } if(k<p.length-1){ hiRing(p[p.length-1]); hiName(p[p.length-1]); } }
  function rtDone(){ var p=RT.path; state='done'; hiClear(); for(var k=1;k<p.length;k++) hiLeg(p[k-1],p[k]); p.forEach(function(i){ hiRing(i,'ok'); hiName(i); });
    P.innerHTML='<div class="prompt">סיימת את הנתיב '+esc(nm(p[0]))+' ← '+esc(nm(p[p.length-1]))+'</div><div class="stats"><span>תשובות נכונות</span><b>'+sStats.ok+'/'+sStats.tot+'</b></div>'+
      '<div class="tip">הגבהים בכיוון ההפוך לפעמים שונים, כדאי לעבור גם עליו.</div><div class="row"><button class="ghost" id="rtOther">נתיב אחר</button><button class="primary" id="rtRev">בכיוון ההפוך</button></div>';
    $('rtOther').onclick=rtMenu; $('rtRev').onclick=function(){ var r=p.slice().reverse(), ok=true; for(var k=1;k<r.length;k++) if(!g.edge(r[k-1],r[k])) ok=false; if(ok) rtStart(r); else { $('rtRev').disabled=true; $('rtRev').textContent='יש בנתיב קטע חד כיווני'; } }; }
