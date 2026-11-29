/* PS3-style black silk wave background, drawn live on the GPU (WebGL) so it stays sharp at any screen size.
   Colour: every pixel is neutral grey (R=G=B) and fully opaque (alpha 255). Pure #000000 across the top, a soft ramp to about #1a1a1a (26)
   at the bottom edge, the ribbon runs from black up to white (255) at the sparkles. Ribbon shape and brightness along its length (PR below)
   come from the reference picture: KA holds the heights of its 4 bright edge lines (top edge, upper strand, lower strand, lower-left edge) and KB how bright each is, at 16 points along its length.
   Tweak (in GAIN): body, strands, sparkles, ripple (how much the silk moves). SPEED scales the animation.
   If WebGL is not available the page falls back to ps3-wave-bitmap.js. */
(function(){
  'use strict';
  if(window.AEGIS_BEDROCK){ var oc=document.getElementById('bg'); if(oc) oc.style.display='none'; return; }
  var c=document.getElementById('bg'); if(!c) return;
  var me=document.currentScript, BASE=me&&me.src?me.src.replace(/[^\/]*(\?.*)?$/,''):'';
  var GAIN={body:1.7,strands:1,sparkles:.6,ripple:3}, SPEED=1.6, DPR_MAX=1, RS=.75, FPS=30;   /* RS = render scale (lower = faster, slightly softer), FPS = frame cap */
  var KA=[
    0.4498,0.6422,0.6422,0.6422,
    0.4335,0.6091,0.6091,0.6091,
    0.4077,0.5708,0.5708,0.5708,
    0.3804,0.5348,0.5350,0.5350,
    0.3553,0.4972,0.4999,0.4992,
    0.3357,0.4574,0.4694,0.4666,
    0.3249,0.4258,0.4548,0.4488,
    0.3264,0.4060,0.4543,0.4465,
    0.3383,0.3920,0.4593,0.4518,
    0.3569,0.3842,0.4665,0.4610,
    0.3762,0.3867,0.4753,0.4728,
    0.3920,0.3951,0.4862,0.4857,
    0.4057,0.4069,0.5019,0.5018,
    0.4214,0.4224,0.5250,0.5250,
    0.4379,0.4389,0.5507,0.5507,
    0.4504,0.4514,0.5707,0.5707],
  KB=[
    0.1859,0.0000,0.0000,0.6081,
    0.1514,0.0000,0.0000,0.5609,
    0.1194,0.0000,0.0000,0.4517,
    0.1023,0.0015,0.0018,0.3061,
    0.0935,0.0181,0.0227,0.2020,
    0.0867,0.0660,0.0887,0.1141,
    0.0802,0.1152,0.1523,0.0327,
    0.0763,0.1453,0.1438,0.0028,
    0.0810,0.1871,0.1148,0.0001,
    0.1062,0.2569,0.1046,0.0000,
    0.1588,0.3358,0.1109,0.0000,
    0.2095,0.3834,0.1293,0.0000,
    0.2347,0.3772,0.1441,0.0000,
    0.2258,0.3211,0.1349,0.0000,
    0.1979,0.2543,0.1198,0.0000,
    0.1707,0.2066,0.1121,0.0000];
  var VS='attribute vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }', FS=`precision highp float;
uniform vec2 R; uniform float T; uniform vec4 KA[16]; uniform vec4 KB[16]; uniform vec4 G;   /* G = body, lines, sparkles, ripple */
const float RA=1.8303, PI=3.14159265, Z=1.0, FW=.62*max(Z,2.1)/2.1;   /* Z = zoom out: 1 = ribbon fills the width, bigger = further away. FW = how far past each end the ribbon fades out (scales with Z so it still reaches the screen edges) */
vec4 cat(vec4 a,vec4 b,vec4 c,vec4 d,float k){ return .5*((2.*b)+(-a+c)*k+(2.*a-5.*b+4.*c-d)*k*k+(-a+3.*b-3.*c+d)*k*k*k); }
vec4 shapeAt(float u){ u=clamp(u,0.,.99999)*15.; float f=floor(u), k=u-f; vec4 r=KA[0];
  for(int i=0;i<15;i++){ if(float(i)==f){ vec4 p1=KA[i], p2=KA[i+1], p0=p1, p3=p2; if(i>0) p0=KA[i-1]; if(i<14) p3=KA[i+2]; r=cat(p0,p1,p2,p3,k); } } return r; }
vec4 lightAt(float u){ u=clamp(u,0.,.99999)*15.; float f=floor(u), k=u-f; vec4 r=KB[0];
  for(int i=0;i<15;i++){ if(float(i)==f){ vec4 p1=KB[i], p2=KB[i+1], p0=p1, p3=p2; if(i>0) p0=KB[i-1]; if(i<14) p3=KB[i+2]; r=cat(p0,p1,p2,p3,k); } } return max(r,0.); }
float clusterW(vec2 fc){ float u=(fc.x/R.x-.5)*Z+.5; return smoothstep(.34,.05,u); }
vec4 shapeX(float u){ float c=clamp(u,0.,1.); vec4 s=shapeAt(c); float e=u-c; if(e<0.) s-=(KA[1]-KA[0])*15.*.28*(1.-exp(e/.35))*.8; else if(e>0.) s+=(KA[15]-KA[14])*15.*.28*(1.-exp(-e/.35))*.8; return s; }   /* smooth run-out past the ends, so no kink where the ribbon starts */
vec4 lightX(float u){ vec4 l=lightAt(clamp(u,0.,1.)); return l*smoothstep(FW,0.,max(-u*.9,u-1.)); }
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float line(float d,float s){ return exp(-d*d/(2.*s*s))*.8+exp(-abs(d)/(s*6.))*.2; }
float sparks(vec2 q,float cell,float seed,float rad,float dens,float t,float spd){
  q.x+=t*spd; vec2 g=floor(q/cell), f=fract(q/cell), c=(g+.5)*cell; c.x-=t*spd;
  float u=(c.x/R.x-.5)*Z+.5, ys=1.-c.y/R.y, yy=.5+(ys-.5)*R.y*RA/R.x*Z;
  vec4 s=shapeX(u); float mid=mix(s.x,s.w,.55), hw=max(abs(s.w-s.x)*.6,.05);
  float v=(yy-mid)/hw;
  float left=1.+14.*exp(-u*u/(2.*.09*.09)); float d0=dens*exp(-v*v*1.4)*left;
  float h=hash(g+seed); if(h>d0) return 0.;
  vec2 pos=.2+.6*vec2(hash(g+seed+1.3),hash(g+seed+2.7)); float d=length(f-pos)*cell; float ph=hash(g+seed+5.1)*6.283;
  float tw=.25+.75*(.5+.5*sin(t*(.5+ph*.12)+ph));
  return (.4+.6*hash(g+seed+8.8))*tw*exp(-d*d/(2.*rad*rad));
}
void main(){
  vec2 fc=gl_FragCoord.xy; float u=(fc.x/R.x-.5)*Z+.5, ys=1.-fc.y/R.y, t=T;
  float yy=.5+(ys-.5)*R.y*RA/R.x*Z, S=R.x/RA/Z, sc=S/725.;    /* S = pixels per picture height, sc = scale against the reference */
  vec4 s=shapeX(u), li=lightX(u); float rip=G.w; float ef=smoothstep(FW,0.,max(-u*.9,u-1.));
  /* silk movement: each edge sways a little, highlights travel along it */
  vec4 ph=vec4(0.,1.7,3.1,4.6);
  s+=rip*(.0055*sin(vec4(u*5.3)-t*.45+ph)+.003*sin(vec4(u*11.)+t*.3+ph*2.));
  li*=.84+.16*sin(vec4(u*8.)-t*.55+ph*1.3);
  float val=0.;
  /* translucent body: left wedge between the top edge and the bright lower edge, then faint sheets on the right */
  float wl=exp(-max(u,0.)/.13)*ef;
  float vt=(yy-s.x)/max(s.w-s.x,.02);
  float wedge=smoothstep(-.03,.08,vt)*smoothstep(1.06,.9,vt)*(.35+.65*pow(clamp(vt,0.,1.),1.6));
  val+=G.x*(wl*.40+.035*exp(-max(u,-.55)/.3)*ef)*wedge*(.85+.15*sin(u*6.-t*.3));
  float sheet1=smoothstep(s.x-.004,s.x+.012,yy)*smoothstep(s.y+.012,s.y-.01,yy);        /* top edge .. upper strand */
  float sheet2=smoothstep(s.y-.004,s.y+.012,yy)*smoothstep(s.z+.012,s.z-.01,yy);        /* upper strand .. lower strand */
  float rt=smoothstep(.3,.5,u)*ef;
  val+=G.x*rt*(.060*sheet1*(.7+.3*sin(u*5.-t*.2))+.085*sheet2*(.6+.4*sin(u*7.+t*.25)));
  /* edge lines: crisp core, soft glow */
  float sig=max(1.5*sc,1.2);
  for(int k=0;k<4;k++){ float yk=s[k], d=(yy-yk)*S, l=li[k];
    float lit=line(d,sig*(k==3?1.8:1.))+(k==3?.3*exp(-abs(d)/(30.*sc))*step(0.,d):0.);        /* lower-left edge also glows downward */
    val+=G.y*l*1.35*lit; }
  /* silk threads: thin faint lines drifting and crossing inside the sheet */
  for(int k=0;k<6;k++){ float fk=float(k);
    float w=.5+.5*sin(u*(2.2+.55*fk)-t*(.07+.015*fk)+fk*2.3);
    float lo=mix(s.w,s.z,smoothstep(.28,.42,u)), hi=mix(s.x,s.y,smoothstep(.3,.45,u));
    float yk=mix(hi,lo,.08+.84*w); float d=(yy-yk)*S;
    float amp=(li.x+li.y+li.w+.06)*.5*(.55+.45*sin(u*5.+fk*1.9-t*.3));
    val+=G.y*.22*amp*exp(-d*d/(2.*sig*sig*.8)); }
  /* sparkles and bokeh */
  float sp=sparks(fc,34.,1.,.9,.22,t,6.)+.85*sparks(fc,19.,7.,.7,.14,t,9.)+.9*sparks(fc,14.,13.,.95,.20,t,13.)*clusterW(fc)*1.5;
  float bok=sparks(fc,52.,21.,5.,.16,t,3.)*.2;
  val+=(sp+bok)*G.z;
  float rampT=clamp((ys-.78)/.22,0.,1.); val+=26./255.*rampT;
  val+=(hash(fc+fract(t)*91.)-.5)/255.;
  gl_FragColor=vec4(vec3(clamp(val,0.,1.)),1.);
}`;
  var reduce=false;   /* decorative background: always animate (reduced-motion used to freeze it, which looked broken) */
  function fallback(){ if(document.getElementById('ps3-fb')) return; var s=document.createElement('script'); s.id='ps3-fb'; s.src=BASE+'ps3-wave-bitmap.js'; document.head.appendChild(s); }
  var gl=null; try{ gl=c.getContext('webgl',{alpha:false,antialias:false,powerPreference:'low-power'})||c.getContext('experimental-webgl'); }catch(e){}
  if(!gl){ fallback(); return; }
  function sh(type,src){ var s=gl.createShader(type); gl.shaderSource(s,src); gl.compileShader(s); if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){ if(window.console) console.warn(gl.getShaderInfoLog(s)); return null; } return s; }
  var vs=sh(gl.VERTEX_SHADER,VS), fs=sh(gl.FRAGMENT_SHADER,FS), pg=gl.createProgram();
  if(!vs||!fs){ fallback(); return; }
  gl.attachShader(pg,vs); gl.attachShader(pg,fs); gl.linkProgram(pg);
  if(!gl.getProgramParameter(pg,gl.LINK_STATUS)){ fallback(); return; }
  gl.useProgram(pg);
  var buf=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,buf); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  var loc=gl.getAttribLocation(pg,'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  var uR=gl.getUniformLocation(pg,'R'), uT=gl.getUniformLocation(pg,'T'), uG=gl.getUniformLocation(pg,'G'), uA=gl.getUniformLocation(pg,'KA'), uB=gl.getUniformLocation(pg,'KB');
  gl.uniform4fv(uA,new Float32Array(KA)); gl.uniform4fv(uB,new Float32Array(KB));
  var t=(typeof window.__WAVE_T==='number'?window.__WAVE_T:3), last=0;
  function size(){ var d=Math.min(window.devicePixelRatio||1,DPR_MAX)*RS, w=Math.max(2,Math.round(innerWidth*d)), h=Math.max(2,Math.round(innerHeight*d));
    c.width=w; c.height=h; gl.viewport(0,0,w,h); gl.uniform2f(uR,w,h); }
  function draw(){ gl.uniform1f(uT,t); gl.uniform4f(uG,GAIN.body,GAIN.strands,GAIN.sparkles,reduce?0:GAIN.ripple); gl.drawArrays(gl.TRIANGLES,0,3); }
  function loop(ts){ requestAnimationFrame(loop);
    if(document.hidden||document.querySelector('dialog[open]')){ last=ts; return; }   /* nothing to draw while the tab is hidden or a window (Buy now) covers the page */
    if(ts-last<1000/FPS-2) return;
    var dt=Math.min((ts-last)/1000,.1); last=ts; t+=dt*SPEED; draw(); }
  window.__WAVE_GAIN=GAIN;
  size(); addEventListener('resize',function(){ size(); draw(); });
  if(reduce){ draw(); return; }
  requestAnimationFrame(loop);
})();
