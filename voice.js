// live radio between the two phones: while PTT is held the mic is sent in small 8 kHz pieces through the room, and the other phone plays them at once
var Voice=(function(){
  var ctx=null, src=null, node=null, on=false, buf=[], seq=0, to=null, sent=false, playT={}, out=null, acc=0, sum=0, cnt=0, talk={};
  function ac(){ if(!ctx){ var C=window.AudioContext||window.webkitAudioContext; ctx=new C(); } if(ctx.state==='suspended') try{ ctx.resume(); }catch(e){} return ctx; }
  function mu(x){ x=Math.max(-1,Math.min(1,x)); var s=x<0?0x80:0; return s|Math.round(Math.log(1+255*Math.abs(x))/Math.log(256)*127); }
  function unmu(b){ var x=(Math.pow(256,(b&0x7f)/127)-1)/255; return (b&0x80)?-x:x; }
  function flush(){ if(!buf.length) return; var s=''; for(var i=0;i<buf.length;i++) s+=String.fromCharCode(buf[i]); buf=[]; Room.send({t:'au',to:to,q:seq++,d:btoa(s)}); sent=true; }
  function start(stream,toId){ stop(); var c=ac(); to=toId; sent=false; seq=0; buf=[]; acc=0; sum=0; cnt=0;
    try{ src=c.createMediaStreamSource(stream); node=c.createScriptProcessor(2048,1,1); }catch(e){ return false; }
    var step=c.sampleRate/8000; on=true; Room.send({t:'aus',to:to});
    node.onaudioprocess=function(e){ if(!on) return; var d=e.inputBuffer.getChannelData(0); for(var i=0;i<d.length;i++){ sum+=d[i]; cnt++; acc+=1; if(acc>=step){ acc-=step; buf.push(mu(sum/cnt*1.6)); sum=0; cnt=0; } } if(buf.length>=1600) flush(); };
    var z=c.createGain(); z.gain.value=0; src.connect(node); node.connect(z); z.connect(c.destination); return true; }
  function stop(){ if(!on) return sent; on=false; flush(); Room.send({t:'aue',to:to}); try{ src.disconnect(); node.disconnect(); }catch(e){} src=null; node=null; return sent; }
  function chain(){ var c=ac(); if(out) return out; var hp=c.createBiquadFilter(), lp=c.createBiquadFilter(), g=c.createGain(); hp.type='highpass'; hp.frequency.value=300; lp.type='lowpass'; lp.frequency.value=3400; g.gain.value=1.3; hp.connect(lp); lp.connect(g); g.connect(c.destination); out=hp; return out; }
  function squelch(f){ try{ var c=ac(), o=c.createOscillator(), g=c.createGain(); o.frequency.value=f; g.gain.value=0.04; o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime+0.06); }catch(e){} }
  // incoming
  function onMsg(m){ if(m.t==='aus'){ talk[m.from]=true; squelch(1100); if(Voice.onTalk) Voice.onTalk(m.from,m.name,true); return true; }
    if(m.t==='aue'){ talk[m.from]=false; var c=ac(), t=Math.max(playT[m.from]||0,c.currentTime); setTimeout(function(){ squelch(700); if(Voice.onTalk) Voice.onTalk(m.from,m.name,false); },Math.max(0,(t-c.currentTime)*1000)); return true; }
    if(m.t!=='au') return false; var c2=ac(), s=atob(m.d), n=s.length, k=3, ab=c2.createBuffer(1,n*k,24000), ch=ab.getChannelData(0), prev=0;
    for(var i=0;i<n;i++){ var v=unmu(s.charCodeAt(i)); for(var j=0;j<k;j++) ch[i*k+j]=prev+(v-prev)*(j+1)/k; prev=v; }
    var b=c2.createBufferSource(); b.buffer=ab; b.connect(chain()); var t0=playT[m.from]||0, now=c2.currentTime; if(t0<now+0.03) t0=now+0.25; b.start(t0); playT[m.from]=t0+ab.duration; return true; }
  return {start:start, stop:stop, onMsg:onMsg, unlock:function(){ ac(); }, live:function(){ return on; }};
})();
