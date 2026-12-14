// ================= with a friend: rooms over a public relay (MQTT over WebSocket). Works on any network, no server of our own =================
var Room=(function(){
  var BROKERS=['wss://broker.hivemq.com:8884/mqtt','wss://broker.emqx.io:8084/mqtt'], cl=null, topic=null, me=Math.random().toString(36).slice(2,8), handlers=[], code=null, myName='', seen={};
  function lib(){ return new Promise(function(res,rej){ if(window.mqtt) return res(); var s=document.createElement('script'); s.src='https://unpkg.com/mqtt@5.10.1/dist/mqtt.min.js'; s.onload=function(){ res(); }; s.onerror=function(){ rej(new Error('lib')); }; document.head.appendChild(s); }); }
  function tryBroker(i){ var urls=window.__ROOM_URL?[window.__ROOM_URL]:BROKERS; if(i>=urls.length) return Promise.reject(new Error('net'));
    return new Promise(function(res,rej){ var done=false, c;
      try{ c=mqtt.connect(urls[i],{clientId:'tb_'+me+'_'+Math.floor(Math.random()*1e5),clean:true,connectTimeout:6000,reconnectPeriod:2000,keepalive:30}); }catch(e){ tryBroker(i+1).then(res,rej); return; }
      c.on('connect',function(){ if(done){ return; } done=true; cl=c; c.subscribe(topic,{qos:1},function(){ res(); }); });
      c.on('message',function(tp,buf){ var m; try{ m=JSON.parse(buf.toString()); }catch(e){ return; } if(!m || m.from===me || (m.to && m.to!==me)) return; seen[m.from]=Date.now(); handlers.slice().forEach(function(h){ try{ h(m); }catch(e){ console.error(e); } }); });
      setTimeout(function(){ if(!done){ done=true; try{ c.end(true); }catch(e){} tryBroker(i+1).then(res,rej); } },7000); }); }
  function connect(c,name){ leave(); code=c; myName=name; topic='taabora/r1/'+c; return lib().then(function(){ return tryBroker(0); }); }
  function send(o){ if(!cl) return; o.from=me; o.name=myName; try{ cl.publish(topic,JSON.stringify(o),{qos:1}); }catch(e){} }
  function leave(){ if(cl){ try{ send({t:'bye'}); }catch(e){} var c=cl; cl=null; setTimeout(function(){ try{ c.end(); }catch(e){} },300); } handlers=[]; code=null; }
  return {connect:connect, send:send, on:function(h){ handlers.push(h); }, off:function(h){ handlers=handlers.filter(function(x){ return x!==h; }); }, leave:leave,
    me:function(){ return me; }, code:function(){ return code; }, live:function(){ return !!cl; }, seen:function(id){ return seen[id]||0; }};
})();
// the controller's sim speaks through the friend: each pilot line goes to his phone, and the sim waits until he has said it
var PilotLink=null;

var Duo=(function(){
  var P, host=false, players=[], name='', game=null, hb=null, G2=null, NB2=null, CH=null, mine=null, ctlName='', lastSay=null;
  function esc(x){ return String(x==null?'':x).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function head(t){ return '<div class="sthead"><button class="chip" id="duBack">‹ יציאה</button><b>'+esc(t)+'</b></div>'; }
  function bindHead(){ var b=$('duBack'); if(b) b.onclick=back; }
  function open(){ setScreen('duo'); P=$('duoPanel'); hiClear(); clearRoutes(); clearAc(); fitAll(); start(); }
  function back(){ quit(); setScreen('home'); return true; }
  function quit(){ clearInterval(hb); hb=null; if(CH){ clearInterval(CH.tick); } CH=null; if(PilotLink){ PilotLink=null; } Room.leave(); players=[]; game=null; hiClear(); clearRoutes(); }
  function code4(){ return String(1000+Math.floor(Math.random()*9000)); }
  function start(){ name=lsGet('cvfr_dname','')||'';
    P.innerHTML=head('עם חבר')+'<div class="prompt">משחקים יחד, כל אחד בטלפון שלו.</div><input id="duName" placeholder="השם שלך" value="'+esc(name)+'" autocomplete="off" style="width:100%">'+
      '<button class="primary" id="duNew">פתח חדר</button><div style="display:flex;gap:8px"><input id="duCode" inputmode="numeric" maxlength="4" placeholder="קוד חדר" style="flex:1"><button class="ghost" id="duJoin" style="flex:none">הצטרף</button></div><div class="msg" id="duMsg"></div>';
    bindHead();
    function nm(){ name=($('duName').value||'').trim()||'שחקן'; lsSet('cvfr_dname',name); return name; }
    $('duNew').onclick=function(){ nm(); var c=code4(); $('duMsg').textContent='פותח חדר...'; host=true; Room.connect(c,name).then(function(){ players=[{id:Room.me(),name:name}]; listen(); lobby(); }).catch(fail); };
    $('duJoin').onclick=function(){ nm(); var c=($('duCode').value||'').replace(/\D/g,''); if(c.length!==4){ $('duMsg').textContent='קוד של 4 ספרות.'; return; } $('duMsg').textContent='מתחבר...'; host=false;
      Room.connect(c,name).then(function(){ players=[]; listen(); Room.send({t:'hello'}); lobby(); setTimeout(function(){ if(!players.length && $('duMsg')) $('duMsg').textContent='עוד לא שומעים את המארח. בדוק שהקוד נכון ושהחדר פתוח.'; },6000); }).catch(fail); }; }
  function fail(){ if($('duMsg')) $('duMsg').textContent='אין חיבור לשרת המשחקים. בדוק אינטרנט ונסה שוב.'; }
  function listen(){ Room.on(onMsg); clearInterval(hb); hb=setInterval(function(){ Room.send({t:'ping'}); if(host){ var now=Date.now(), was=players.length; players=players.filter(function(p){ return p.id===Room.me() || now-Room.seen(p.id)<20000; }); if(players.length!==was) roster(); }
      if(PilotLink && Date.now()-Room.seen(PilotLink.id)>20000 && !PilotLink.lost){ PilotLink.lost=true; toast('warn','הטייס התנתק. הסימולציה ממשיכה עם הקול של המחשב.',null,6000); PilotLink=null; } },5000); }
  function roster(){ if(host) Room.send({t:'roster',players:players}); if(!game) lobby(); }
  function onMsg(m){
    if(m.t==='hello'||m.t==='ping'){ if(host && !players.some(function(p){ return p.id===m.from; })){ players.push({id:m.from,name:m.name||'שחקן'}); roster(); } return; }
    if(m.t==='roster'){ players=m.players; if(!game) lobby(); return; }
    if(m.t==='bye'){ if(host){ players=players.filter(function(p){ return p.id!==m.from; }); roster(); } if(PilotLink && m.from===PilotLink.id){ PilotLink=null; toast('warn','הטייס יצא. הסימולציה ממשיכה עם הקול של המחשב.',null,6000); } if(game==='pilot' && !host && m.from===mine){ pilotEnd('הבקר יצא.'); } return; }
    if(m.t==='go'){ if(m.game==='pilot'){ if(m.pilot===Room.me()) pilotStart(m.from,m.name); else if(m.ctl===Room.me()) ctlStart(m.pilot); } if(m.game==='chain') chainView(m); return; }
    if(m.t==='say'){ pilotSay(m); return; } if(m.t==='hush'){ pilotHush(); return; } if(m.t==='end'){ pilotEnd('הסימולציה נגמרה.'); return; }
    if(m.t==='said'){ if(PilotLink) PilotLink.done(m.id); return; }
    if(m.t==='cs'){ chainView(m); return; } if(m.t==='mv'){ if(host && CH) chainMove(m.from,m.text); return; }
  }
  function lobby(){ var c=Room.code();
    P.innerHTML=head('עם חבר')+'<div class="qhead"><span>קוד החדר</span><span style="font-size:28px;letter-spacing:4px;font-weight:800">'+c+'</span></div>'+
      '<div class="stats">'+players.map(function(p,i){ return '<span>'+(i===0?'מארח':'שחקן')+'</span><b>'+esc(p.name)+(p.id===Room.me()?' (אתה)':'')+'</b>'; }).join('')+'</div>'+
      (host? (players.length<2?'<div class="tip">שלח לחבר את הקוד. כשהוא מצטרף, בוחרים משחק.</div>':
        '<div class="prompt">בחר משחק</div><button class="primary" id="duCtl">בקר וטייס: אני הבקר</button><button class="ghost" id="duPil">בקר וטייס: אני הטייס</button><button class="ghost" id="duChain">שרשרת נתיב</button>'+(players.length>2?'<div class="tip">בקר וטייס משחקים בשניים, עם השחקן הראשון שהצטרף.</div>':''))
        : '<div class="tip">'+(players.length?'מחכים שהמארח יבחר משחק.':'מתחבר לחדר...')+'</div>')+'<div class="msg" id="duMsg"></div>';
    bindHead(); if(!host || players.length<2) return; var other=players[1];
    $('duCtl').onclick=function(){ game='pilot'; Room.send({t:'go',game:'pilot',ctl:Room.me(),pilot:other.id}); ctlStart(other.id); };
    $('duPil').onclick=function(){ game='pilot'; Room.send({t:'go',game:'pilot',ctl:other.id,pilot:Room.me()}); pilotStart(other.id,other.name); };
    $('duChain').onclick=function(){ chainStart(); }; }

  // ----- controller and pilot: the sim runs on the controller's phone, the friend says the pilot lines -----
  function ctlStart(pilotId){ game='pilot'; var p=players.filter(function(x){ return x.id===pilotId; })[0];
    var waits={}, n=0;
    PilotLink={id:pilotId, name:p?p.name:'הטייס',
      say:function(item,fin){ var id=++n; waits[id]=fin; Room.send({t:'say',to:pilotId,id:id,text:item.text,kind:item.kind,cs:item.ac?item.ac.cs:null,node:item.node!=null?item.node:null});
        setTimeout(function(){ if(waits[id]){ var f=waits[id]; delete waits[id]; f(); } },Math.max(12000,item.text.length*160)); },
      done:function(id){ var f=waits[id]; if(f){ delete waits[id]; f(); } },
      hush:function(){ Object.keys(waits).forEach(function(k){ delete waits[k]; }); Room.send({t:'hush',to:pilotId}); } };
    toast('hint','אתה הבקר. '+PilotLink.name+' מדבר בשביל הטייסים, ואתה שומע אותו ישירות (באותו חדר או בשיחה).',null,8000);
    pickDiff('sim'); }
  function pilotStart(ctlId,ctlNm){ game='pilot'; mine=ctlId; ctlName=ctlNm||'הבקר'; setScreen('duo'); P=$('duoPanel'); hiClear(); clearRoutes(); fitAll(); drawRoutes(function(e){ return e.L!=='ifr'; });
    P.innerHTML=head('אתה הטייס')+'<div class="tip">הבקר: '+esc(ctlName)+'. כשמופיע משפט, תגיד אותו בקול ולחץ "שידרתי". תדבר כמו טייס, לא חייב מילה במילה.</div>'+
      '<div class="fz" id="piCard" style="min-height:120px"><span>מחכים לבקר</span><b style="font-size:22px">הסימולציה מתחילה כשהבקר בוחר רמה</b></div><button class="primary" id="piSaid" disabled>שידרתי</button><div class="msg" id="piLog" style="max-height:160px;overflow:auto"></div>';
    bindHead(); $('piSaid').onclick=function(){ if(!lastSay) return; Room.send({t:'said',to:mine,id:lastSay.id}); $('piLog').insertAdjacentHTML('afterbegin','<div>'+esc(lastSay.text)+'</div>'); lastSay=null; $('piSaid').disabled=true; $('piCard').innerHTML='<span>מקשיב לבקר</span><b style="font-size:20px;opacity:.6">...</b>'; }; }
  function pilotSay(m){ if(game!=='pilot') pilotStart(m.from,m.name); lastSay=m; var kind=m.kind==='readback'?'קריאה חוזרת':(m.kind==='call'?'קריאה':'דיווח');
    $('piCard').innerHTML='<span>'+kind+(m.cs?' · '+esc(m.cs):'')+'</span><b style="font-size:24px;line-height:1.35">'+esc(m.text)+'</b>'; $('piSaid').disabled=false; beep(880,0.06,0.04);
    hiClear(); if(m.node!=null && g.P[m.node]){ hiRing(m.node); hiName(m.node); } }
  function pilotHush(){ if(!lastSay) return; $('piCard').innerHTML='<span>הבקר מדבר</span><b style="font-size:20px">חכה, המשפט יחזור אחרי שהוא יסיים</b>'; $('piSaid').disabled=true; lastSay=null; }
  function pilotEnd(why){ if(!$('piCard')) return; $('piCard').innerHTML='<span>סוף</span><b style="font-size:20px">'+esc(why)+'</b>'; $('piSaid').disabled=true; }

  // ----- route chain: each turn says the whole chain and adds a point connected to the last one -----
  function graph(){ if(!G2){ G2=new Graph(DATA); NB2=G2.P.map(function(){ return []; }); G2.E.forEach(function(e){ if(e.L==='ifr') return; if(NB2[e.a].indexOf(e.b)<0) NB2[e.a].push(e.b); if(NB2[e.b].indexOf(e.a)<0) NB2[e.b].push(e.a); }); } return G2; }
  function nmP(i){ return graph().P[i].n; }
  function chainStart(){ graph(); game='chain'; CH={order:players.map(function(p){ return p.id; }), names:{}, lives:{}, score:{}, chain:[], turn:0, deadline:0, last:null, seq:0, over:null};
    players.forEach(function(p){ CH.names[p.id]=p.name; CH.lives[p.id]=2; CH.score[p.id]=0; }); CH.turn=Math.floor(Math.random()*CH.order.length); CH.deadline=Date.now()+30000;
    CH.tick=setInterval(function(){ if(CH && !CH.over && Date.now()>CH.deadline){ chainFail(CH.order[CH.turn],'נגמר הזמן'); } },1000);
    publish(); }
  function alive(){ return CH.order.filter(function(id){ return CH.lives[id]>0; }); }
  function nextTurn(){ var n=CH.order.length; for(var k=1;k<=n;k++){ var j=(CH.turn+k)%n; if(CH.lives[CH.order[j]]>0){ CH.turn=j; break; } } CH.deadline=Date.now()+30000; }
  function publish(reveal){ CH.seq++; var s={t:'cs',game:'chain',seq:CH.seq,order:CH.order,names:CH.names,lives:CH.lives,score:CH.score,len:CH.chain.length,turn:CH.order[CH.turn],left:Math.max(0,Math.round((CH.deadline-Date.now())/1000)),last:CH.last,reveal:reveal||null,over:CH.over};
    Room.send(s); chainView(s); }
  function chainFail(id,why){ var shown=CH.chain.slice(); CH.lives[id]=Math.max(0,CH.lives[id]-1); CH.last={who:id,ok:false,msg:why,chain:shown}; CH.chain=[];
    var al=alive(); if(al.length<=1){ CH.over={winner:al[0]||null}; clearInterval(CH.tick); } else nextTurn(); publish(shown); }
  function chainMove(id,text){ if(!CH || CH.over || CH.order[CH.turn]!==id) return; var g2=graph(), pts=localInterpret(cleanTx(text),g2,[],null).points.filter(function(p){ return g2.P[p].L!=='ifr'; });
    var c=CH.chain;
    if(!pts.length){ Room.send({t:'cs',game:'chain',retry:true,to:id,seq:CH.seq}); if(id===Room.me()) chainView({retry:true}); return; }
    for(var i=0;i<c.length;i++){ if(pts[i]!==c[i]){ chainFail(id,pts[i]==null?'עצר אחרי '+i+' נקודות, היו '+c.length:'בנקודה '+(i+1)+' אמר '+nmP(pts[i])+' במקום '+nmP(c[i])); return; } }
    if(pts.length<c.length+1){ chainFail(id,'חזר על השרשרת ולא הוסיף נקודה'); return; }
    if(pts.length>c.length+1){ chainFail(id,'הוסיף יותר מנקודה אחת'); return; }
    var add=pts[c.length];
    if(c.length && c.indexOf(add)>=0){ chainFail(id,nmP(add)+' כבר בשרשרת'); return; }
    if(c.length && NB2[c[c.length-1]].indexOf(add)<0){ chainFail(id,nmP(add)+' לא מחוברת ל'+nmP(c[c.length-1])); return; }
    c.push(add); CH.score[id]+=1; CH.last={who:id,ok:true,add:add,len:c.length};
    var free=NB2[add].filter(function(x){ return c.indexOf(x)<0; });
    if(!free.length){ CH.score[id]+=2; CH.last.closed=true; var shown=c.slice(); CH.chain=[]; nextTurn(); publish(shown); return; }
    nextTurn(); publish(); }
  var lastSeqSeen=0, myTimer=null;
  function chainView(s){ if(s.retry){ if($('chHeard')) $('chHeard').textContent='לא זיהיתי נקודות. נסה שוב.'; return; }
    if(s.game==='chain' && game!=='chain'){ game='chain'; graph(); }
    if(s.seq && s.seq<lastSeqSeen) return; lastSeqSeen=s.seq||lastSeqSeen;
    setScreen('duo'); P=$('duoPanel'); var me=Room.me(), my=s.turn===me && !s.over;
    if(!$('chWrap')){ hiClear(); clearRoutes(); fitAll(); drawRoutes(function(e){ return e.L!=='ifr'; }); }
    var pl=s.order.map(function(id){ return '<span>'+esc(s.names[id])+(id===me?' (אתה)':'')+(id===s.turn&&!s.over?' ◂':'')+'</span><b>'+'❤'.repeat(s.lives[id])+(s.lives[id]?'':'בחוץ')+' · '+s.score[id]+'</b>'; }).join('');
    var L=s.last, msg='';
    if(L){ msg=L.ok? (L.closed?'<div class="fz ok"><span>'+esc(s.names[L.who])+' סגר את השרשרת</span><b>אין לאן להמשיך. +2, שרשרת חדשה</b></div>':'<div class="fz ok"><span>'+esc(s.names[L.who])+' הוסיף</span><b>'+esc(nmP(L.add))+'</b></div>')
                 : '<div class="fz bad"><span>'+esc(s.names[L.who])+' טעה</span><b>'+esc(L.msg)+'</b></div>'; }
    var rv=s.reveal&&s.reveal.length?'<div class="tip">השרשרת הייתה: '+esc(s.reveal.map(nmP).join(', '))+'</div>':'';
    var body;
    if(s.over){ var w=s.over.winner; body='<div class="prompt">'+(w?esc(s.names[w])+' ניצח!':'נגמר')+'</div>'+(host?'<button class="primary" id="chAgain">עוד משחק</button>':'<div class="tip">המארח יכול להתחיל עוד משחק.</div>'); }
    else if(my){ body='<div class="prompt">התור שלך. '+(s.len?'תגיד את כל '+s.len+' הנקודות ותוסיף אחת מחוברת.':'תגיד נקודה אחת להתחלה.')+'</div>'+
      '<button id="chPtt" class="tpptt"><span class="dot"></span><span id="chPttTxt">החזק ודבר</span></button><div style="display:flex;gap:8px"><input id="chIn" placeholder="או הקלד" autocomplete="off" style="flex:1"><button class="ghost" id="chSend" style="flex:none">שלח</button></div><div class="msg" id="chHeard"></div>'; }
    else body='<div class="prompt">התור של '+esc(s.names[s.turn])+'. '+(s.len?'השרשרת: '+s.len+' נקודות.':'מתחילים שרשרת חדשה.')+'</div><div class="tip">תקשיב טוב, אתה הבא בתור לזכור את כולן.</div>';
    P.innerHTML='<div id="chWrap">'+head('שרשרת נתיב')+'<div class="stats">'+pl+'</div>'+msg+rv+body+'<div class="msg" id="chLeft"></div></div>';
    bindHead();
    hiClear(); if(s.reveal&&s.reveal.length){ for(var k=1;k<s.reveal.length;k++) hiLeg(s.reveal[k-1],s.reveal[k]); s.reveal.forEach(function(i){ hiRing(i,L&&L.ok?'ok':'bad'); hiName(i); }); }
    else if(L&&L.ok&&L.add!=null){ hiRing(L.add,'ok'); hiName(L.add); setTimeout(function(){ if(lastSeqSeen===s.seq) hiClear(); },2500); }
    clearInterval(myTimer); var end=Date.now()+(s.left||30)*1000; if(!s.over) myTimer=setInterval(function(){ var e=$('chLeft'); if(!e){ clearInterval(myTimer); return; } var t=Math.max(0,Math.round((end-Date.now())/1000)); e.textContent=t+' שניות'; if(t<=0) clearInterval(myTimer); },500);
    if(s.over && host && $('chAgain')) $('chAgain').onclick=function(){ chainStart(); };
    if(my){ var sendMv=function(t){ if(!t) return; $('chHeard').textContent='שמעתי: '+t; if(host) chainMove(me,t); else Room.send({t:'mv',text:t}); };
      $('chSend').onclick=function(){ var v=$('chIn').value.trim(); if(v){ $('chIn').value=''; sendMv(v); } }; $('chIn').addEventListener('keydown',function(e){ if(e.key==='Enter') $('chSend').onclick(); });
      bindListen($('chPtt'),function(on){ $('chPttTxt').textContent=on?'מקשיב... שחרר לסיום':'החזק ודבר'; $('chPtt').classList.toggle('live',on); },function(t){ if(!t){ $('chHeard').textContent='לא נקלט דיבור, נסה שוב.'; return; } sendMv(cleanTx(t)); }); } }
  return {open:open, back:back, quit:quit};
})();
