/* Living sky: the height of the sun over Jizzakh is computed from the date and the clock, colours follow it.
   Photos have their own sky cut out, so everything behind them is painted here. */
(function(){
var BASE=new URL('.',document.currentScript.src).href,R=Math.PI/180,LAT=40.12*R,LON=67.83,DAY=864e5,KEY='hashar-sky',qs=new URLSearchParams(location.search);
var manual={};try{manual=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){}
if(qs.has('sky')||qs.has('weather'))manual={h:qs.has('sky')?+qs.get('sky'):null,m:qs.has('month')?+qs.get('month')-1:null,w:qs.get('weather')};
var done=0,IMG={},cache={},subs=[],st,clouds=new Image;
// horizon of every photo as a share of its height; room: the window only
var HZ={enter:.61,wide:.84,house:.56,full2:.77,itfull:.76,frame:.77,"h-geo":0.77,"h-jour":0.77,"h-ling":0.77,"h-avto":0.77,"h-farm":0.77,"h-stom":0.77,"h-bioh":0.77,"h-lech":0.77},WIN=[.1,.265,.32,.235];
function mix(a,b,t){return a.map(function(v,i){return v+(b[i]-v)*t})}
function hex(s){return [1,3,5].map(function(i){return parseInt(s.substr(i,2),16)})}
function css(c,a){return 'rgba('+c.map(Math.round).join(',')+','+(a==null?1:a)+')'}
function sm(a,b,x){x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)}
function now(){var d=new Date;if(manual.h==null&&manual.m==null)return +d;
 var l=new Date(+d+5*36e5),h=manual.h==null?l.getUTCHours()+l.getUTCMinutes()/60:manual.h,m=manual.m==null?l.getUTCMonth():manual.m;
 return Date.UTC(l.getUTCFullYear(),m,manual.m==null?l.getUTCDate():15)+(h-5)*36e5}
function sun(ms){var d=ms/DAY-10957.5,g=(357.529+.98560028*d)*R,L=(280.459+.98564736*d+1.915*Math.sin(g)+.02*Math.sin(2*g))*R,e=23.439*R,
 dec=Math.asin(Math.sin(e)*Math.sin(L)),ra=Math.atan2(Math.cos(e)*Math.sin(L),Math.cos(L)),H=((18.697374558+24.06570982441908*d)%24*15+LON)*R-ra;
 H=Math.atan2(Math.sin(H),Math.cos(H));return {alt:Math.asin(Math.sin(LAT)*Math.sin(dec)+Math.cos(LAT)*Math.cos(dec)*Math.cos(H))/R,H:H,half:Math.acos(Math.max(-1,Math.min(1,-Math.tan(LAT)*Math.tan(dec))))}}
var P=[[-18,'#0a0f2a','#121a3e','#1f2a55'],[-9,'#17215a','#35397d','#6f5a96'],[-3,'#3a3d86','#8264a2','#e4946f'],[1,'#41589f','#a987ae','#ffb27a'],[7,'#3570b0','#83abd3','#ffdcae'],[18,'#2868b0','#639fd6','#c3def0'],[75,'#2163ad','#5698d5','#b2d7ef']].map(function(p){return [p[0],hex(p[1]),hex(p[2]),hex(p[3])]});
function look(){var ms=now(),s=sun(ms),a=s.alt,i=0;while(i<P.length-2&&P[i+1][0]<a)i++;
 var t=Math.max(0,Math.min(1,(a-P[i][0])/(P[i+1][0]-P[i][0]))),c=[1,2,3].map(function(k){return mix(P[i][k],P[i+1][k],t)});
 var l=new Date(ms+5*36e5),mo=l.getUTCMonth(),season=['winter','spring','summer','autumn'][Math.floor((mo+1)%12/3)],day=sm(-5,12,a),night=1-sm(-13,-3.5,a),rise=s.H<0,low=sm(-9,-2,a)*(1-sm(3,14,a));
 if(rise)c=[mix(c[0],hex('#5d7cc0'),.25*low),mix(c[1],hex('#d7a3c4'),.35*low),mix(c[2],hex('#ffc6b6'),.6*low)];
 if(season==='winter')c=[mix(c[0],hex('#4a6d96'),.45*day),mix(c[1],hex('#8fa8c2'),.55*day),mix(c[2],hex('#dfe6ee'),.6*day)];
 if(season==='autumn')c=[c[0],mix(c[1],hex('#8fa9c4'),.3*day),mix(c[2],hex('#f3dfbd'),.5*day)];
 if(season==='spring')c=[mix(c[0],hex('#2f7dc4'),.3*day),c[1],mix(c[2],hex('#d8efe9'),.4*day)];
 var W=wx(),o=W?sm(45,100,W.c):0;if(o){var gr=[[88,102,120],[132,145,160],[188,196,205]],ng=[[20,23,38],[30,34,52],[44,48,66]];c=c.map(function(x,i){return mix(x,mix(ng[i],gr[i],day),.82*o)});low*=1-.85*o}
 var deep=mix([15,17,34],season==='winter'?[27,46,74]:[17,44,84],day);
 return {wx:W,o:o,ms:ms,sun:s,alt:a,rise:rise,low:low,day:day,night:night,c:c,season:season,deep:deep,cloud:W?.95*sm(-10,60,W.c)*(1-.45*o):{winter:.95,spring:.8,summer:.32,autumn:.6}[season],
  hour:l.getUTCHours()+l.getUTCMinutes()/60,month:mo,key:[Math.round(a),rise,season,Math.round((ms/36e5)%24),W?W.k+Math.round(W.c/10)+(W.t<=0):''].join()}}
function word(){var a=st.alt;return a<-9?'ночь':a<0?(st.rise?'рассвет':'сумерки'):a<8?(st.rise?'утро':'закат'):st.hour<11?'утро':st.hour<17?'день':'вечер'}

/* weather outside in Jizzakh: open-meteo.com, no key, only the city's point is sent. Kept for 3 hours */
var WK='hashar-weather',real=null,asked=0;try{real=JSON.parse(localStorage.getItem(WK))}catch(e){}
function wx(){var w=manual.w,c={clear:0,cloud:55,grey:95,rain:95,snow:95,fog:90};if(w in c)return {k:w,c:c[w]};if(manual.h!=null||manual.m!=null||!real||Date.now()-real.at>108e5)return null;
 var n=real.code;return {k:n===45||n===48?'fog':n>=71&&n<=77||n===85||n===86?'snow':n>=51?'rain':real.cloud>80?'grey':real.cloud>25?'cloud':'clear',c:n>=45?Math.max(85,real.cloud):real.cloud,t:real.t}}
function ask(){if(Date.now()-asked<9e5||real&&Date.now()-real.at<18e5||navigator.onLine===false)return;asked=Date.now();
 if(!window.HASHAR_WEATHER)return;fetch('https://api.open-meteo.com/v1/forecast?latitude=40.12&longitude=67.83&current=temperature_2m,weather_code,cloud_cover',{credentials:'omit',referrerPolicy:'no-referrer'}).then(function(r){return r.json()}).then(function(d){d=d.current;if(!d||!isFinite(d.weather_code)||!isFinite(d.cloud_cover))return;real={at:Date.now(),code:+d.weather_code,cloud:+d.cloud_cover,t:Math.round(+d.temperature_2m)};try{localStorage.setItem(WK,JSON.stringify(real))}catch(e){}apply(1)}).catch(function(){})}
function weather(){var w=wx();return w?{clear:'ясно',cloud:'облачно',grey:'пасмурно',rain:'дождь',snow:'снег',fog:'туман'}[w.k]+(w.t==null||isNaN(w.t)?'':', '+(w.t>0?'+':w.t<0?'−':'')+Math.abs(w.t)+'°'):''}

function sheet(w,h){var c=document.createElement('canvas');c.width=w;c.height=h;return c}
function sky(w,h){var k='sky'+w+'x'+h;if(cache[k])return cache[k];var c=cache[k]=sheet(w,h),g=c.getContext('2d'),l=g.createLinearGradient(0,0,0,h),i,x,y;
 l.addColorStop(0,css(st.c[0]));l.addColorStop(.55,css(st.c[1]));l.addColorStop(1,css(st.c[2]));g.fillStyle=l;g.fillRect(0,0,w,h);
 var u=Math.max(w,h)/1000,a=st.alt;
 if(st.night*(1-st.o)>.02){var star=st.night*(1-st.o),r=7;for(i=0;i<130;i++){r=r*16807%2147483647;x=r%9973/9973*w;r=r*16807%2147483647;y=Math.pow(r%9973/9973,1.3)*h*.85;r=r*16807%2147483647;g.fillStyle='rgba(255,255,255,'+(.25+r%100/140)*star+')';g.beginPath();g.arc(x,y,(.6+r%7/7)*u,0,7);g.fill()}
  // real phase of the moon
  var age=((st.ms/DAY-10962.76)%29.530588+29.530588)%29.530588,q=Math.cos(2*Math.PI*age/29.530588),wax=age<14.77,m=22*u;x=w*.8;y=h*.13;
  if(q<.96){var gl=g.createRadialGradient(x,y,m*.6,x,y,m*5);gl.addColorStop(0,'rgba(214,224,255,'+.28*star+')');gl.addColorStop(1,'rgba(214,224,255,0)');g.fillStyle=gl;g.fillRect(x-m*5,y-m*5,m*10,m*10);
   g.fillStyle='rgba(248,244,228,'+star+')';g.beginPath();g.arc(x,y,m,-Math.PI/2,Math.PI/2,!wax);g.ellipse(x,y,Math.abs(q)*m,m,0,Math.PI/2,-Math.PI/2,(q>0)===wax);g.fill()}}
 if(a>-6){x=w*(.5+.42*st.sun.H/st.sun.half);y=h*(1-Math.min(.82,Math.max(-.02,a/42)));var big=(a<12?430:300)*u,s=g.createRadialGradient(x,y,0,x,y,big),warm=a<10?[255,196,130]:[255,248,226],f=sm(-6,1,a)*(1-.95*st.o);
  s.addColorStop(0,css(warm,.95*f));s.addColorStop(.07,css(warm,.7*f));s.addColorStop(.3,css(warm,.22*f));s.addColorStop(1,css(warm,0));g.fillStyle=s;g.fillRect(0,0,w,h)}
 if(clouds.width){var side=Math.max(w,h*.95),n=sheet(w,h),z=n.getContext('2d'),off=-((st.ms/36e5*37)%1000)/1000*side,flip=0;
  for(x=off;x<w;x+=side){z.save();z.translate(x+(flip?side:0),-side*.02);z.scale(flip?-1:1,1);z.drawImage(clouds,0,0,side,side);z.restore();flip=!flip}
  var tint=mix(mix([255,255,255],st.rise?[255,190,190]:[255,168,130],st.low),[52,62,108],st.night);z.globalCompositeOperation='multiply';z.fillStyle=css(tint);z.fillRect(0,0,w,h);
  g.globalCompositeOperation='screen';g.globalAlpha=st.cloud;g.drawImage(n,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over'}
 return c}
/* light on the photo itself: brighter by day, blue at night. Lit windows keep their glow */
function img(name,rooms){var k='img'+name;if(cache[k])return cache[k];var p=dress(name,IMG[name]),c=cache[k]=sheet(p.width,p.height),g=c.getContext('2d'),w=c.width,h=c.height,i;
 for(i=0;i<4;i++)g.drawImage(p,0,0); // makes soft edges solid, so colour does not leak into them
 var inside=name==='room'?.35:1;
 function lay(mode,col,a){if(a<=.004)return;g.globalCompositeOperation=mode;g.globalAlpha=Math.min(1,a);g.fillStyle=col;g.fillRect(0,0,w,h)}
 var sunny=st.day*(1-.45*st.o);lay('soft-light','#ffffff',.85*sunny*inside);lay('screen',st.season==='winter'?'#8494a6':'#7d8a94',.26*sunny*inside);lay('saturation','#808080',(.22+.25*st.o)*st.day*inside);
 lay('soft-light',st.rise?'#ffb0a8':'#ff9a50',.35*st.low*inside);lay('multiply','#5563a8',.6*st.night*inside);
 g.globalAlpha=1;g.globalCompositeOperation='destination-in';g.drawImage(p,0,0);g.globalCompositeOperation='source-over';
 if(rooms&&st.night>0){g.globalAlpha=st.night;rooms.forEach(function(r){g.drawImage(p,r[0],r[1],r[2],r[3],r[0],r[1],r[2],r[3])});g.globalAlpha=1}
 return c}
/* leaves: the photos were taken in autumn. Outlines of trees and grass; on the city everything green outside the buildings (listed as x y x2 y2) */
var TREES={enter:{tree:[[0,615,30,622,62,680,84,712,120,702,158,728,200,775,212,825,248,862,256,915,240,945,0,962],[768,545,742,566,704,612,700,690,664,694,636,712,622,760,566,784,540,812,496,842,488,930,560,946,768,962],[440,872,456,864,472,862,472,916,446,918]],grass:[[478,958,768,958,768,1056,700,1030,600,992],[0,962,170,962,90,990,0,1000]]},
 wide:{tree:[[0,478,50,474,104,520,112,560,120,500,190,478,250,520,262,566,300,516,400,512,446,540,452,590,500,566,540,536,580,560,606,600,640,584,702,576,702,642,600,664,0,672]],grass:[]},
 city:{not:[[55,300,315,452],[490,335,660,465],[55,530,303,652],[448,505,722,672],[76,712,308,905],[476,775,740,955],[32,1005,310,1225],[520,1138,676,1228],[45,1390,308,1562],[472,1380,738,1582],[560,995,768,1130]]}},dressed={};
function look2(){return st.season!=='winter'?st.season:!st.wx||st.wx.k==='snow'||st.wx.t<=0?'frost':'bare'}
function dress(name,p){var T=TREES[name],s=look2(),key=name+s;if(!T||s==='autumn')return p;if(dressed[key])return dressed[key];
 var w=p.width,h=p.height,c=sheet(w,h),g=c.getContext('2d'),city=!!T.not,m=sheet(w>>2,h>>2),z=m.getContext('2d'),D,M,d,q,i,x,y;g.drawImage(p,0,0);
 function poly(a){z.beginPath();for(var i=0;i<a.length;i+=2)z.lineTo(a[i]/4,a[i+1]/4);z.fill()}
 if(city){z.fillStyle='#f00';z.fillRect(0,h*.13/4,w,h);z.fillStyle='#000';T.not.forEach(function(b){z.fillRect(b[0]/4,b[1]/4,(b[2]-b[0])/4,(b[3]-b[1])/4)})}else{z.fillStyle='#f00';T.tree.forEach(poly);z.fillStyle='#0f0';T.grass.forEach(poly)}
 var big=sheet(w,h),b=big.getContext('2d');b.drawImage(m,0,0,w,h);
 try{D=g.getImageData(0,0,w,h);M=b.getImageData(0,0,w,h).data}catch(e){return p}d=D.data;
 for(i=0;i<d.length;i+=4){var al=M[i+3]/255,a=M[i]/255*al,gr=M[i+1]/255*al;if(a+gr<.02||!d[i+3])continue;var R=d[i],G=d[i+1],B=d[i+2],L=.3*R+.59*G+.11*B,mx=Math.max(R,G,B),mn=Math.min(R,G,B),sat=mx?(mx-mn)/mx:0,k=a+gr;
  if(city){var grn=Math.min(1,Math.max(0,(G*1.12-B)/(mx+6)*6)),lit=Math.min(1,Math.max(0,(105-L)/35)),glow=R>G*1.25?Math.min(1,Math.max(0,(80-L)/40)):1;k=a*grn*lit*glow*Math.min(1,Math.max(0,(sat-.14)*6))*(s==='frost'?.8:1);if(k<.02)continue}
  else{k*=Math.min(1,Math.max(0,1-(L-150)/40)); // lamps stay
   x=(i>>2)%w;y=(i>>2)/w|0;if(name==='enter'&&y<900&&(x>80&&x<312||x>474&&x<696)){var bh=(G-B)/(R-B+1);if(R>95&&bh>.24&&bh<.47&&R-B>55)k*=.5}}
  var red=Math.max(0,Math.min(1,(R-G)/(mx+1)*2-.35)),warm=Math.max(0,Math.min(1,(R-B)/(mx+8))),n;
  if(s==='summer')n=city?[L*.8,L*1.25,L*.5]:mix([L*.92+4,L*1.22+10,L*.42],[L*.62,L*1.12+5,L*.42],red);
  else if(s==='spring')n=city?(R>G*1.08?[L*1.7+8,L*1.2+4,L*1.4+7]:[L*.95,L*1.35,L*.5]):gr>a?[L*.85+4,L*1.35+10,L*.45]:mix([L*1.02+5,L*1.38+13,L*.5],[L*1.75+26,L*1.2+12,L*1.42+20],red);
  else if(s==='frost'){var f=city?26+L*1.45:gr>a?40+L*1.75:L<22?L*1.5:Math.min(225,33+(L-22)*1.75);n=[f*.93,f*.99,f*1.08]}
  else n=[L*1.02+3,L*.93+2,L*.84+2];
  for(x=0;x<3;x++)d[i+x]+=(Math.min(255,n[x])-d[i+x])*k}
 g.putImageData(D,0,0);return dressed[key]=c}
function back(g,w,h,hz){var H=Math.round(h*hz);g.drawImage(sky(Math.round(w/2),Math.round(H/2)),0,0,w,H);g.fillStyle=css(st.c[2]);g.fillRect(0,H,w,h-H)}
function paint(cv){var n=cv.dataset.scene;if(!IMG[n]||!IMG[n].width)return;var p=IMG[n],w=p.width,h=p.height,g;if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}g=cv.getContext('2d');g.clearRect(0,0,w,h);
 if(n==='city'){g.drawImage(img(n),0,0);var H=h*.13,f=sheet(w,Math.round(H)),z=f.getContext('2d'),l=z.createLinearGradient(0,H*.45,0,H);z.drawImage(sky(w>>1,H|0),0,0,w,H);l.addColorStop(0,'#000');l.addColorStop(1,'transparent');z.globalCompositeOperation='destination-in';z.fillStyle=l;z.fillRect(0,0,w,H);g.drawImage(f,0,0);return}
 if(n==='room')g.drawImage(sky(320,420),w*WIN[0],h*WIN[1],w*WIN[2],h*WIN[3]);else back(g,w,h,HZ[n]);
 g.drawImage(img(n),0,0)}
function scenes(){[].forEach.call(document.querySelectorAll('canvas[data-scene]'),paint)}
/* season in the air: snow, petals, leaves */
function fall(){var W=st.wx,k=!W?st.season:/rain|snow|fog/.test(W.k)?W.k:st.season==='winter'?'none':st.season;[].forEach.call(document.querySelectorAll('.fall'),function(e){if(e.dataset.s===k)return;e.dataset.s=k;var n={winter:16,snow:26,rain:60,spring:7,autumn:7}[k]||0,s='';
 for(var i=0;i<n;i++)s+='<i style="left:'+(i*61%100)+'%;animation-duration:'+(k==='rain'?.7+i*7%8/16:9+i*7%8)+'s;animation-delay:-'+(k==='rain'?i*5%17/12:i*5%17)+'s;--x:'+((i%2?1:-1)*(12+i*13%40))+'px;scale:'+(.6+i*3%5/6)+'"></i>';e.innerHTML=s})}
var css0=document.createElement('style');css0.textContent='.fall{position:absolute;inset:0;overflow:hidden;pointer-events:none}.fall i{position:absolute;top:-14px;width:6px;height:6px;border-radius:50%;background:#fff;opacity:.85;animation:fall 12s linear infinite}.fall[data-s=spring] i{width:9px;height:7px;border-radius:80% 10% 70% 20%;background:#ffd3de}.fall[data-s=autumn] i{width:11px;height:8px;border-radius:90% 5% 80% 10%;background:#d9782f}.fall[data-s=rain] i{width:1.500px;height:17px;border-radius:1px;background:#e6eefa;opacity:.72;animation-name:rain}.fall[data-s=fog]{background:linear-gradient(rgba(214,220,228,.12),rgba(214,220,228,.5) 55%,rgba(214,220,228,.16))}@keyframes rain{to{transform:translate(-26px,106vh)}}@keyframes fall{50%{transform:translate(var(--x),50vh) rotate(160deg)}to{transform:translate(0,104vh) rotate(330deg)}}@media(prefers-reduced-motion:reduce){.fall{display:none}}';document.head.appendChild(css0);
function apply(force){var n=look();if(!force&&st&&st.key===n.key){st.hour=n.hour;return}st=n;cache={};var r=document.documentElement;r.style.setProperty('--d',st.deep.map(Math.round).join(','));r.style.setProperty('--night',css(st.deep));r.dataset.season=st.season;scenes();fall();subs.forEach(function(f){f(st)})}
function load(names,cb){var left=names.length+1;function ok(){if(!--left){done=1;cache={};scenes();cb&&cb()}}names.forEach(function(n){var i=IMG[n]=new Image;i.onload=i.onerror=ok;i.src=BASE+(n==='city'?'city.jpg':n+'.webp')});clouds.onload=clouds.onerror=ok;clouds.src=BASE+'clouds.jpg'}
st=look();
window.Sky={has:function(n){return !!(IMG[n]&&IMG[n].width)},load:load,img:img,back:back,scenes:scenes,on:function(f){subs.push(f)},get:function(){return st},word:word,ready:function(){return done},manual:function(){return manual},
 weather:weather,live:function(){return !!(real&&Date.now()-real.at<108e5)},set:function(h,m,w){manual={h:h,m:m,w:w};try{localStorage.setItem(KEY,JSON.stringify(manual))}catch(e){}apply(1)}};
apply(1);ask();setInterval(function(){ask();apply()},6e4);document.addEventListener('visibilitychange',function(){if(!document.hidden){ask();apply()}});
})();
