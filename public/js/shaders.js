export const fullscreenVertex = `#version 300 es
void main(){
  vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
  gl_Position=vec4(p*2.-1.,0.,1.);
}`;

const header = `#version 300 es
precision highp float;
uniform vec2 resolution;
uniform vec2 origin;
uniform vec2 pointer;
uniform float influence;
uniform float time;
uniform vec2 param;
uniform vec3 tint;
out vec4 frag;
const float PI=3.14159265;
const float TAU=6.2831853;
mat2 rot(float a){float c=cos(a),s=sin(a); return mat2(c,s,-s,c);}
float hash(vec2 p){
  vec3 a=fract(vec3(p.xyx)*.1031);
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
vec2 hash2(vec2 p){return vec2(hash(p),hash(p+vec2(43.2,19.7)));}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p){
  float v=0.,amp=.5;
  for(int i=0;i<4;i++){v+=amp*noise(p); p=rot(.53)*p*2.03+7.23;amp*=.5;}
  return v;
}
float line(float x,float w){return 1.-smoothstep(w,w*2.,abs(x));}
float seg(vec2 p,vec2 a,vec2 b){
  vec2 d=b-a;
  return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));
}
vec3 spectrum(float x){return .51+.49*cos(TAU*(x+vec3(0.,.67,.34)));}
vec3 base(vec2 p){
  vec2 a=abs(p);
  float fade=exp(-1.05*dot(p,p));
  vec2 pixels=gl_FragCoord.xy;
  float grain=hash(pixels+13.);
  vec3 color=vec3(.016,.022,.053)+(vec3(.020,.027,.067)+tint*.018)*fade;
  float grid=1.-smoothstep(.015,.05,min(abs(fract(p.x*6.+.5)-.5),abs(fract(p.y*6.+.5)-.5)));
  color+=grid*.011*fade;
  vec2 g=p*78., cell=floor(g);
  vec2 star=hash2(cell)*.7+.15;
  float shine=smoothstep(.993,1.,hash(cell+51.));
  color+=vec3(.46,.57,.9)*shine*(1.-smoothstep(.02,.18,length(fract(g)-star)))*(.4+.3*sin(time*.7+star.x*22.));
  return color+(grain-.5)*.014-.006*smoothstep(.7,2.,a.x+a.y);
}
`;

const studies = {
  'event-horizon': `vec3 study(vec2 p,vec2 m){
    vec2 q=rot(.34)*p;
    float r=length(q/vec2(1.,.60));
    float halo=exp(-12.*pow(r-.77,2.))*exp(-.55*dot(p,p));
    float haze=noise(p*5.+vec2(time*.035,0));
    vec3 col=base(p)+vec3(.077,.12,.37)*halo*(.27+haze*.49)*param.x;
    float orbit=line(r-.90,.0012)*(.25+.75*pow(abs(sin(atan(q.y,q.x)+.8)),8.));
    return col+orbit*vec3(.045,.075,.18);
  }`,
  aurora: `vec3 study(vec2 p,vec2 m){
    vec3 col=base(p);
    for(int i=0;i<7;i++){
      float k=float(i),x=p.x+(m.x*.32)*influence+k*.24;
      float wave=sin(x*2.5+time*.31+k*.39)*.20+sin(x*5.1-time*.45+k*.6)*.065;
      float y=p.y-wave+k*.084-.24;
      float rays=.50+.50*noise(vec2(x*87.+y*5.,k+time*.16));
      float curtain=exp(-abs(y)*(y>0.?3.5+3.*param.x:28.))*smoothstep(-.06,.07,y+.05);
      float end=(1.-smoothstep(.25,1.48,abs(p.x+wave)));
      vec3 hue=mix(vec3(.07,.30,.78),vec3(.08,.86,.52),.5+.5*sin(x*1.1+y*2.+k));
      col+=hue*curtain*rays*end*(.10+.33*param.y);
    }
    return col;
  }`,
  prism: `vec3 study(vec2 p,vec2 m){
    vec2 a=vec2(0.,.52),b=vec2(-.50,-.34),c=vec2(.50,-.34);
    float y=.12+influence*m.y*.14;
    float incoming=seg(p,vec2(-2.,y+.27),vec2(-.21,y));
    float width=.003+param.y*.015;
    vec3 col=base(p)+vec3(.78,.83,1.)*(.61*line(incoming,width)+exp(-incoming*28.)*.29);
    float edge=min(seg(p,a,b),min(seg(p,b,c),seg(p,c,a)));
    float glass=step(-.34,p.y)*step(abs(p.x),(.52-p.y)*.58);
    col+=vec3(.16,.21,.36)*(exp(-edge*45.)+glass*(.19+.12*sin(p.y*8.+time*.34)));
    for(int i=0;i<15;i++){
      float x=float(i)/14.;
      float d=seg(p,vec2(-.21,y),vec2(1.93,-.59+(.23+param.x*1.0)*x+influence*m.y*.20));
      col+=spectrum(.76-x*.74)*exp(-d*(45.+27.*(1.-param.y)))*(.19+.05*sin(time*1.3-p.x*4.+x*9.));
    }
    return col;
  }`,
  caustics: `vec3 study(vec2 p,vec2 m){
    vec2 q=p*(4.+param.y*9.);
    float zoom=.24+.8*param.x;
    float r=length(p-m)+.001;
    q+=influence*.68*sin(r*27.-time*3.)*exp(-r*3.)*(p-m)/r;
    float v=1.;
    for(int i=0;i<4;i++){
      float f=float(i)+1.;
      q=rot(.68)*q+sin(q.yx*1.1+time*.55*f)*zoom;
      v=min(v,abs(sin(q.x)+cos(q.y*.91)));
    }
    float glint=pow(1.-min(v,1.),13.);
    return base(p)+vec3(.02,.20,.28)*(1.-min(v,1.))+vec3(.19,.73,.92)*glint*(.62+.27*sin(q.x+q.y));
  }`,
  interference: `vec3 study(vec2 p,vec2 m){
    vec2 a=vec2(-.48,.08),b=mix(vec2(.48,-.08),m,.8*influence);
    float d=length(p-a),e=length(p-b);
    float wave=(sin(d*(17.+param.x*74.)-time*3.)+sin(e*(17.+param.x*74.)-time*3.))*.25+.5;
    float fringes=pow(wave,2.+param.y*7.);
    float focus=exp(-.85*min(d,e));
    return base(p)+mix(vec3(.23,.08,.55),vec3(.99,.36,.82),wave)*fringes*focus+
      vec3(.73,.72,1.)*exp(-min(d,e)*96.);
  }`,
  ink: `vec3 study(vec2 p,vec2 m){
    vec2 d=p-m;
    vec2 q=p*3.+vec2(time*.08,0)+influence*rot(1.57)*d*exp(-dot(d,d)*4.)*2.;
    float strength=.8+param.x*2.4;
    vec2 f=vec2(fbm(q),fbm(q+21.));
    float v=fbm(q+strength*f+vec2(fbm(q*.7+10.),fbm(q*.7-16.))*2.);
    float vein=pow(.5+.5*cos(v*(41.+param.y*32.)),10.);
    vec3 ink=mix(vec3(.24,.05,.15),vec3(.99,.41,.22),smoothstep(.27,.68,v));
    return base(p)+ink*(v*v*(.7+param.y)+vein*.56)*exp(-dot(p,p)*.36);
  }`,
  cells: `vec3 study(vec2 p,vec2 m){
    vec2 d=p-m;
    vec2 q=(p+influence*.19*d*exp(-dot(d,d)*3.))*(3.+param.x*10.);
    vec2 tile=floor(q);
    float a=10.,b=10.,name=0.;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec2 g=tile+vec2(x,y),seed=hash2(g);
      vec2 pt=g+.5+.38*sin(TAU*seed+time*.40);
      float s=dot(pt-q,pt-q);
      if(s<a){b=a;a=s;name=seed.x;}else{b=min(b,s);}
    }
    float wall=exp(-(b-a)*(12.+38.*(1.-param.y)));
    return base(p)+mix(vec3(.07,.15,.055),vec3(.44,.83,.24),name)*(.15+wall*.7)+
      vec3(.57,.81,.24)*exp(-25.*a)*.65;
  }`,
  magnetic: `vec3 study(vec2 p,vec2 m){
    vec2 q=rot(.30+influence*m.y*1.1)*p;
    float poles=.23+param.x*.57;
    vec2 a=q-vec2(poles,0),b=q+vec2(poles,0);
    float ad=length(a),bd=length(b);
    float flux=sin(atan(a.y,a.x))-sin(atan(b.y,b.x));
    float potential=1./max(.045,ad)-1./max(.045,bd);
    float traces=pow(.5+.5*cos(flux*(12.+param.y*47.)+sin(potential*1.4-time*1.8)*.28),14.);
    vec3 color=mix(vec3(.24,.39,.96),vec3(.99,.42,.15),smoothstep(-2.5,2.5,potential));
    return base(p)+color*traces*exp(-.44*(ad+bd))*(.38+.60*abs(flux))+
      vec3(1.,.74,.57)*exp(-24.*min(ad,bd))*.7;
  }`,
  waves: `vec3 study(vec2 p,vec2 m){
    vec3 col=base(p);
    float horizon=.68;
    if(p.y>horizon)return col;
    float dep=horizon-p.y+.14;
    vec2 q=vec2(p.x/dep,1./dep);
    float ripple=sin(length(p-m)*34.-time*4.)*exp(-length(p-m)*3.)*influence;
    q.y+=(sin(q.x*3.+q.y*1.5-time*1.8)+.56*sin(q.x*5.-time*1.4)+ripple)*param.x*.41;
    float s=7.+param.y*20.;
    vec2 g=abs(fract(q*vec2(s*.45,s*.22)+.5)-.5);
    float w=max(fwidth(q.y*s*.22),fwidth(q.x*s*.45));
    float wire=1.-smoothstep(.015,min(.32,w+.04),min(g.x,g.y));
    float fade=smoothstep(.18,.75,dep);
    return col+vec3(.09,.55,.86)*wire*fade*(.48+dep*.35)+vec3(.04,.10,.17)*fade;
  }`,
  storm: `vec3 study(vec2 p,vec2 m){
    vec3 col=base(p)+vec3(.079,.047,.16)*fbm(p*3.+time*.14);
    for(int i=0;i<7;i++){
      float j=float(i);
      float y=(fbm(vec2(p.x*8.5+j*5.,floor(time*3.)*.31))-.5)*.51;
      y+=j*.12*(param.x+.23)*sin(p.x*3.+j)-.08;
      y+=influence*m.y*smoothstep(-.30,1.,p.x)*.64;
      float gate=smoothstep(-1.35,-.62+j*.09,p.x)*(1.-smoothstep(1.0,1.42,p.x));
      float d=abs(p.y-y);
      float flash=.70+.30*hash(vec2(floor(time*6.),j));
      vec3 bolt=vec3(.41,.51,1.)*exp(-d*36.)+vec3(.91,.90,1.)*exp(-d*190.);
      col+=bolt*gate*flash*(.23+.65*param.y)/(1.+j*.31);
    }
    return col;
  }`,
  moire: `vec3 study(vec2 p,vec2 m){
    float f=30.+param.x*92.;
    vec2 a=rot(.25)*p,b=rot(.25+param.y*.45+.06*sin(time*.6))*p;
    b-=influence*m*.21;
    float a1=sin(a.x*f+2.1*sin(a.y*3.6));
    float b1=sin(b.x*f+2.1*sin(b.y*3.6));
    float modulation=.5+.5*a1*b1;
    float plate=1.-smoothstep(.83,1.16,length(p*vec2(.77,1.)));
    return base(p)+plate*mix(vec3(.13,.10,.23),vec3(.95,.82,.52),pow(modulation,2.));
  }`,
  mobius: `vec3 study(vec2 p,vec2 m){
    return base(p)+vec3(.085,.034,.13)*exp(-dot(p,p)*2.8);
  }`,
  origami: `mat3 orientation;
  float shape(vec3 p){
    vec3 q=abs(orientation*p);
    float octa=(q.x+q.y+q.z-.93)*.57735;
    float cut=(max(q.x,max(q.y,q.z))-.50-param.x*.24);
    return max(octa,cut);
  }
  vec3 study(vec2 p,vec2 m){
    float a=time*.30+m.x*influence*.74,b=.45+m.y*influence*.45;
    vec2 x=vec2(cos(a),sin(a)),y=vec2(cos(b),sin(b));
    orientation=mat3(x.x,0,-x.y,0,1,0,x.y,0,x.x)*mat3(1,0,0,0,y.x,y.y,0,-y.y,y.x);
    vec3 o=vec3(0,0,3),d=normalize(vec3(p,-2.25));
    float z=0.,dist=0.;
    for(int i=0;i<38;i++){dist=shape(o+d*z);z+=dist;if(abs(dist)<.0016||z>5.)break;}
    if(z>5.||abs(dist)>.009)return base(p);
    vec3 q=o+d*z;
    vec2 e=vec2(.003,0);
    vec3 n=normalize(vec3(shape(q+e.xyy)-shape(q-e.xyy),shape(q+e.yxy)-shape(q-e.yxy),shape(q+e.yyx)-shape(q-e.yyx)));
    vec3 light=normalize(vec3(-.62,.75,1.));
    float dif=max(0.,dot(n,light));
    float spec=pow(max(0.,dot(reflect(-light,n),-d)),19.);
    return vec3(.095,.057,.15)+vec3(1.,.33,.23)*dif*(.44+param.y*.59)+vec3(.92,.82,.64)*spec*.52;
  }`,
  ferro: `float liquid(vec2 p,vec2 m){
    float v=0.;
    for(int i=0;i<5;i++){
      float j=float(i),a=j*TAU/5.+time*.22;
      vec2 q=p-vec2(cos(a),sin(a))*(.34+.20*sin(time*.64+j));
      v+=(.028+param.x*.027)/max(.008,dot(q,q));
    }
    vec2 q=p-m;
    return v+influence*.05/max(.015,dot(q,q));
  }
  vec3 study(vec2 p,vec2 m){
    float v=liquid(p,m),edge=smoothstep(.92,1.01,v);
    vec3 col=base(p)+vec3(.12,.19,.33)*exp(-abs(v-1.)*9.);
    vec2 e=vec2(.005,0);
    vec3 n=normalize(vec3(liquid(p+e.xy,m)-liquid(p-e.xy,m),liquid(p+e.yx,m)-liquid(p-e.yx,m),.019));
    float shine=pow(max(dot(n,normalize(vec3(.32,-.45,.75))),0.),7.+param.y*21.);
    float band=.5+.5*sin(n.x*13.+n.y*2.);
    return mix(col,vec3(.035,.069,.14)+vec3(.28,.38,.65)*band*.39+vec3(.83,.92,1.)*shine*.9,edge);
  }`,
  lissajous: `vec3 study(vec2 p,vec2 m){
    return base(p)+vec3(.026,.092,.074)*exp(-dot(p,p)*1.9);
  }`,
  crystal: `vec3 study(vec2 p,vec2 m){
    vec2 q=p*(14.-param.x*10.),tile=floor(q);
    float a=10.,b=10.;
    vec2 seed=vec2(0),delta=vec2(0);
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec2 c=tile+vec2(x,y),h=hash2(c),d=c+.18+.64*h-q;
      float r=dot(d,d);
      if(r<a){b=a;a=r;seed=h;delta=d;}else{b=min(b,r);}
    }
    vec3 n=normalize(vec3(cos(seed.x*TAU),sin(seed.x*TAU),.45+seed.y));
    vec3 light=normalize(vec3(.42*sin(time*.55)+m.x*influence,.65+m.y*influence,1.));
    float dif=max(0.,dot(n,light));
    float spec=pow(dif,4.+param.y*16.);
    float edge=1.-smoothstep(.0,.045,b-a);
    vec3 hue=mix(vec3(.06,.15,.37),vec3(.30,.64,.69),seed.y);
    return base(p)+hue*(.28+dif*.71)+vec3(.7,.9,1.)*(spec*.85+edge*.28)+delta.x*.06;
  }`,
  julia: `vec3 study(vec2 p,vec2 m){
    vec2 z=p*(1.52-param.x*1.10);
    vec2 c=vec2(-.748,.17)+vec2(.045*sin(time*.39),.039*cos(time*.31))+influence*m*.11;
    float count=0.;
    int limit=int(25.+param.y*66.);
    for(int i=0;i<96;i++){
      if(i>=limit||dot(z,z)>32.)break;
      z=vec2(z.x*z.x-z.y*z.y,2.*z.x*z.y)+c;
      count+=1.;
    }
    if(count>=float(limit))return base(p)*.65;
    float n=count+1.-log2(log2(max(length(z),2.)));
    return base(p)+spectrum(n*.042-time*.045+.06)*smoothstep(0.,26.,n)*.82;
  }`,
  mandelbrot: `vec3 study(vec2 p,vec2 m){
    float zoom=exp2(2.+param.x*12.);
    vec2 c=vec2(-.743643887,.131825904)+(p+influence*m*.49+vec2(sin(time*.34),cos(time*.25))*.11)/zoom;
    vec2 z=vec2(0);
    int limit=int(28.+param.y*118.);
    float count=0.;
    for(int i=0;i<148;i++){
      if(i>=limit||dot(z,z)>64.)break;
      z=vec2(z.x*z.x-z.y*z.y,2.*z.x*z.y)+c;
      count+=1.;
    }
    if(count>=float(limit))return base(p)*.48;
    float n=count+1.-log2(log2(max(length(z),2.)));
    float stripe=.5+.5*cos(n*.082);
    return base(p)+mix(vec3(.24,.07,.42),vec3(1.,.55,.18),stripe)*smoothstep(5.,52.,n);
  }`,
  kaleidoscope: `vec3 study(vec2 p,vec2 m){
    float angle=atan(p.y,p.x)+time*.16+influence*m.x;
    float sectors=3.+floor(param.x*11.);
    angle=abs(mod(angle+PI/sectors,TAU/sectors)-PI/sectors);
    vec2 q=vec2(cos(angle),sin(angle))*length(p)*1.9;
    int levels=2+int(param.y*5.);
    float trace=0.;
    for(int i=0;i<7;i++){
      if(i>=levels)break;
      q=abs(rot(.64)*q)-vec2(.65,.34);
      q*=1.28;
      trace+=exp(-34.*abs(q.x+q.y*.51))*.45;
    }
    float glow=exp(-.37*dot(p,p));
    return base(p)+mix(vec3(.21,.13,.58),vec3(.88,.52,.99),clamp(trace,0.,1.))*trace*glow;
  }`,
  warp: `vec3 study(vec2 p,vec2 m){
    vec2 d=p-m;
    vec2 q=3.*(p+influence*rot(1.57)*d*exp(-dot(d,d)*5.));
    q+=vec2(time*.055,-time*.04);
    vec2 u=vec2(fbm(q),fbm(q+18.1));
    vec2 v=vec2(fbm(q+u*4.4+vec2(1.6,9.2)),fbm(q-u*3.7+vec2(8.3,2.8)));
    float h=fbm(q+v*(2.+param.x*9.));
    float levels=6.+param.y*23.;
    float rings=pow(.5+.5*cos(h*levels*TAU),15.);
    return base(p)+mix(vec3(.025,.17,.18),vec3(.36,.86,.69),smoothstep(.32,.8,h))*(h*.71+rings*.72);
  }`
};

export function fragmentFor(id) {
  return header + studies[id] + `
  void main(){
    float scale=max(min(resolution.y,resolution.x*.96),1.);
    vec2 p=(2.*gl_FragCoord.xy-resolution*(1.+origin))/scale;
    vec2 m=(pointer-origin)*resolution/scale;
    vec3 col=study(p,m);
    frag=vec4(clamp(col,0.,1.),1.);
  }`;
}

export const particleVertex = `#version 300 es
precision highp float;
uniform vec2 resolution;
uniform vec2 origin;
uniform vec2 pointer;
uniform float influence;
uniform float time;
uniform vec2 param;
uniform vec3 tint;
uniform float pixelRatio;
uniform int mode;
out vec3 hue;
out float opacity;
const float TAU=6.2831853;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float rand(float n){return fract(sin(n*1.1733)*43758.5453);}
void main(){
  float i=float(gl_VertexID);
  float u=TAU*fract(i*.618033989),v=TAU*fract(i*.754877666);
  float seed=rand(i+.4), grain=rand(i+39.);
  vec3 q;
  float light;
  if(mode==0){
    float stream=TAU*floor(v/TAU*48.)/48.+u*.83+.11*sin(u*5.+time*.62);
    v=mix(v,stream,step(.41,seed)*.94);
    float radius=.72+.045*cos(3.*u+time*.7)+.025*sin(7.*u-time*.32);
    float ridges=sin(v*2.+u*3.-time*.5)*.056;
    float tube=(.112+param.x*.135)*(.87+.15*cos(u*3.+time*.5))+ridges;
    float spin=u+time*.096;
    q=vec3((radius+tube*cos(v))*cos(spin),(radius+tube*cos(v))*sin(spin),tube*sin(v));
    q.z+=.091*sin(3.*u+time*.55)+.045*sin(8.*u-time*.48);
    if(grain>.965){
      float dust=(.89+.37*seed+.06*sin(u*4.+time*.28));
      q=vec3(dust*cos(spin),dust*sin(spin),(.39*seed-.17)*sin(v+u));
    }
    q.yz=rot(.83+pointer.y*.24*influence)*q.yz;
    q.xz=rot(-.20+pointer.x*.23*influence)*q.xz;
    q.xy=rot(-.33)*q.xy;
    float flares=pow(.5+.5*sin(u*2.+v*1.48+time*.8),5.);
    light=.27+.73*smoothstep(-.22,.36,q.z)+.63*flares;
    hue=mix(vec3(.24,.43,1.),vec3(1.,.86,1.),pow(clamp(light*.84,0.,1.),1.9));
  }else if(mode==1){
    float w=(v/TAU-.5)*(.17+param.x*.62);
    float phase=u+time*.22;
    q=vec3((.69+w*cos(u*.5))*cos(phase),(.69+w*cos(u*.5))*sin(phase),w*sin(u*.5));
    q.yz=rot(.57+param.y*.55+pointer.y*.40*influence)*q.yz;
    q.xz=rot(time*.20+pointer.x*.50*influence)*q.xz;
    q.xy=rot(-.31)*q.xy;
    light=.35+.43*sin(u*.5+v*.5)+.29*q.z;
    hue=mix(vec3(.29,.31,1.),vec3(1.,.49,.88),.5+.5*cos(u+.34));
  }else{
    float ratio=2.+floor(param.x*5.);
    float phase=.65+time*.27;
    float width=(.005+param.y*.06)*(grain-.5);
    q=vec3(.84*sin(u*ratio+phase),.68*sin(u*3.),.31*cos(u*(ratio+1.)+.5))+width*vec3(cos(v),sin(v),sin(v*2.));
    q.xz=rot(time*.42+pointer.x*.68*influence)*q.xz;
    q.yz=rot(.31+pointer.y*.68*influence)*q.yz;
    light=.52+q.z*.47;
    hue=mix(vec3(.08,.53,.60),vec3(.56,1.,.77),.5+.5*sin(u*2.+phase));
  }
  float perspective=1./(1.23-q.z*.37);
  vec2 pos=q.xy*perspective;
  float scale=min(resolution.y,resolution.x*.96);
  vec2 m=(pointer-origin)*resolution/scale;
  vec2 d=pos-m;
  float dist=dot(d,d);
  pos+=influence*d*exp(-dist*7.)*(.22+param.x*.51);
  if(mode==0)pos*=1.10;
  pos.y+=.015;
  gl_Position=vec4(pos*scale/resolution+origin,0,1);
  float spark=step(.986,grain);
  gl_PointSize=clamp((.76+seed*.83+spark*1.51)*pixelRatio,.8,5.);
  opacity=(.21+max(0.,light)*.49+spark*.64)*(.42+seed*.58);
  hue=mix(hue,tint,.12);
}`;

export const particleFragment = `#version 300 es
precision highp float;
in vec3 hue;
in float opacity;
out vec4 frag;
void main(){
  float r=length(gl_PointCoord-.5)*2.;
  float falloff=exp(-4.1*r*r)*(1.-smoothstep(.76,1.,r));
  frag=vec4(hue,falloff*opacity);
}`;
