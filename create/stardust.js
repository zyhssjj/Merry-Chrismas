import * as T from '../assets/three.module.js';
export const IMPACT=21.678;
const tau=Math.PI*2;
let state=329921;
function rand(){state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296}
const range=(a,b)=>a+rand()*(b-a);
const choose=list=>list[Math.floor(rand()*list.length)];
const signed=()=>rand()-.5;
const white=[1,.94,.99],blush=[1,.50,.69],rose=[1,.33,.56],champagne=[1,.80,.53],ice=[.68,.84,1];
const palette=[white,white,blush,rose,ice,champagne];

const vertex=`
attribute vec3 other,tint;
attribute vec4 info;
uniform float clockTime, t, aspect, ratio, pitch, inside, progress, burst, travel, writing, energy;
uniform float impact,yaw;
varying vec3 hue;
varying float blur,angle,stretch,flare;
const float TAU=6.2831853;
float sat(float v){return clamp(v,0.,1.);}
mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
  vec3 p=position;
  float size=info.x, seed=info.y, a=info.z, b=info.w;
  float blink=.5+.5*sin(clockTime*(1.3+1.8*seed)+seed*358.);
  float sparkle=pow(blink,12.);
  float power=.74+.2*blink+sparkle*.78;
  float maxD=16.,minD=1.35;
  float distanceScale=18.;
  blur=0.;stretch=1.;angle=0.;flare=0.;
  vec3 color=tint;
  // MOTION
  if(power<.003){
    gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;hue=vec3(0.);return;
  }
  vec4 mv=modelViewMatrix*vec4(p,1.);
  vec4 clip=projectionMatrix*mv;
  float dist=max(.05,-mv.z);
  float diameter=clamp(size*distanceScale/dist,minD,maxD);
  // LENS
  hue=color*power;
  gl_Position=clip;
  gl_PointSize=diameter*ratio;
}`;
const fragment=`
varying vec3 hue; varying float blur,angle,stretch,flare;
void main(){
  vec2 xy=(gl_PointCoord-.5)*2.;
  vec2 dir=vec2(cos(angle),sin(angle));
  vec2 z=vec2(dot(xy,dir),dot(xy,vec2(-dir.y,dir.x))*stretch);
  float r=dot(z,z);
  if(r>1.)discard;
  float core=exp(-r*mix(16.,4.,blur));
  float soft=.21*exp(-r*3.9);
  float spike=flare*exp(-r*3.1)*(exp(-abs(z.x)*42.)+exp(-abs(z.y)*42.));
  vec3 light=hue*(core+soft+spike)*(1.-smoothstep(.78,1.,r));
  gl_FragColor=vec4(light,1.);
}`;
class Cloud {
  constructor(){this.p=[];this.q=[];this.c=[];this.i=[]}
  add(p,q,c,size,a=0,b=0){
    this.p.push(...p);this.q.push(...q);this.c.push(...c);this.i.push(size,rand(),a,b);
  }
  mount(scene,uniforms,motion,lens=''){
    const g=new T.BufferGeometry();
    for(const [key,array,n] of [['position',this.p,3],['other',this.q,3],['tint',this.c,3],['info',this.i,4]]){
      g.setAttribute(key,new T.Float32BufferAttribute(array,n));
    }
    const mat=new T.ShaderMaterial({uniforms,vertexShader:vertex.replace('// MOTION',motion).replace('// LENS',lens),
      fragmentShader:fragment,blending:T.AdditiveBlending,depthWrite:false,depthTest:false,transparent:true});
    const obj=new T.Points(g,mat);obj.frustumCulled=false;scene.add(obj);return obj;
  }
}
function path(f){
  const angle=f*4.55*tau,rad=3.82*(1-f)*Math.min(1,f/.045);
  return [Math.sin(angle)*rad,.52+10.68*f,Math.cos(angle)*rad];
}

export function makeTree(scene,u,small){
  const leaves=new Cloud(),ribbon=new Cloud(),filling=new Cloud();
  const count=small?22200:36500;
  for(let i=0;i<count;i++){
    const tier=Math.floor((1-Math.sqrt(rand()))*13);
    const armCount=9+Math.floor(9*(1-tier/13));
    const az=tier*2.399+tau*(Math.floor(rand()*armCount)+signed()*.93)/armCount;
    const tip=.5+.5*Math.cos((az-tier*2.399)*armCount);
    const reach=.22+.78*Math.sqrt(rand());
    const h=Math.min(.998,Math.max(.002,(tier+.76-reach*.56+signed()*.86)/13));
    const r=(1-h)*3.84*reach*(.86+.14*tip)+signed()*.13;
    const dest=[r*Math.cos(az),h*11.1+.06,r*Math.sin(az)];
    const size=rand();
    const c=choose([rose,blush,blush,[1,.66,.76],[.98,.38,.63],white,champagne]);
    const scale=.33+.67*rand();
    const start=path(h);
    const ball=size>.987;
    const diameter=ball?range(8.5,15):size>.9?range(4.1,7.6):range(1.35,3.9);
    const layer=i%5===0?1:0;
    leaves.add(dest,[start[0]+signed()*1.7,start[1]+signed(),start[2]+signed()*1.7],
      c.map(v=>v*scale),diameter,h,layer);
  }
  leaves.mount(scene,u,`
    float arrive=2.+3.76*a+.26*seed;
    float q=smoothstep(arrive,arrive+.38+.53*seed,t);
    float late=smoothstep(5.4+a*12.,9.+a*12.42,t);
    p=mix(other,p,q);
    p.xz=spin((1.-q)*.32)*p.xz;
    p.y+=sin(seed*831.+clockTime)*.023;
    power*=smoothstep(arrive,arrive+.35,t)*(.20+.55*q)*(.76+.24*late);
    power*=mix(1.,late,b)*(.97+energy*mix(.62,.27,smoothstep(.7,1.25,aspect))+burst*.78);
    power*=1.-.76*inside;
    power*=1.-.25*energy*smoothstep(.5,1.,a)*smoothstep(.7,1.25,aspect);
    color=mix(color,color*vec3(1.,.19,.43),energy*.91);
    minD=mix(1.35,1.75,energy);
    maxD=13.;
    if(size>8.){flare=sparkle*.7;power*=1.18;}
  `);

  // Rose boughs provide opaque color underneath the luminous points after sunrise.
  // A separate particle layer preserves the night choreography.
  const day=new Cloud();
  const oldState=state;
  for(let i=0;i<count;i++){
    const p=leaves.p.slice(i*3,i*3+3);
    day.add(p,[0,0,0],[.42,.018,.105],range(3.1,6.2),p[1]/11.2,0);
  }
  const boughs=day.mount(scene,u,`
    power*=smoothstep(impact,impact+.65,t)*(.57+.43*blink);
    minD=2.8;maxD=7.;
  `);
  boughs.renderOrder=-1;
  boughs.material.blending=T.NormalBlending;
  boughs.material.fragmentShader=`
    varying vec3 hue;varying float blur,angle,stretch,flare;
    void main(){
      float r=length(gl_PointCoord*2.-1.);
      float alpha=exp(-r*r*3.7)*(1.-smoothstep(.65,1.,r));
      gl_FragColor=vec4(vec3(.37,.013,.075),alpha*clamp(hue.r*2.6,0.,.62));
    }
  `;
  const extra=new Cloud();
  for(let i=0;i<count;i+=2){
    const p=leaves.p.slice(i*3,i*3+3);
    p[0]+=signed()*.055;p[1]+=signed()*.06;p[2]+=signed()*.055;
    extra.add(p,[0,0,0],i%12===0?[1.,.88,.82]:[1.,.16,.40],range(1.6,3.6));
  }
  extra.mount(scene,u,`
    power*=smoothstep(impact,impact+.48,t)*mix(.71,.42,smoothstep(.7,1.25,aspect));
    minD=1.6;maxD=5.;
  `);
  state=oldState;
  for(let i=0;i<6100;i++){
    const f=rand(),p=path(f),s=rand()<.74?.038:.24;
    ribbon.add(p.map(v=>v+signed()*s),[0,0,0],choose([white,white,[1,.85,.72],[1,.73,.85]]),range(1.4,4.9),f,s);
  }
  ribbon.mount(scene,u,`
    float age=t-(2.+a*3.76);
    float q=smoothstep(0.,.18,age);
    p+=vec3(cos(seed*86.),sin(seed*57.),0.)*(1.-q)*.22;
    float spinTime=max(0.,clockTime-impact);
    p.xz=spin(spinTime*.34*energy)*p.xz;
    float stream=pow(.5+.5*sin(a*TAU*8.-spinTime*3.4),8.);
    power*=1.+energy*(.14+.46*stream);
    float front=smoothstep(-1.,1.4,p.x*sin(yaw)+p.z*cos(yaw));
    power*=(1.-.55*smoothstep(.76,1.,a))*smoothstep(-.02,.05,age)*(.29+.45*front)*(.55+.39*progress+.48*burst);
    power*=1.-.59*inside;
    maxD=7.;
  `);
  for(let i=0;i<(small?4800:8800);i++){
    const f=rand(),end=path(f),ang=rand()*tau;
    const r=range(4,12);
    filling.add([Math.cos(ang)*r,end[1]+signed()*6,Math.sin(ang)*r],
      [end[0]*range(.45,1.03),end[1]+signed()*.6,end[2]*range(.45,1.03)],choose(palette),range(1.9,5),f);
  }
  filling.mount(scene,u,`
    float finish=6.+a*14.36+seed*.94;
    float q=smoothstep(finish-3.4,finish,t);
    p=mix(p,other,q);
    p.xz=spin((q-1.)*1.6)*p.xz;
    power*=smoothstep(finish-3.4,finish-1.55,t)*(.54+.21*burst)*(1.-.4*inside);
  `);
  const dust=new Cloud();
  for(let i=0;i<850;i++){
    const a=rand()*tau,rad=range(.2,4.4);
    dust.add([Math.cos(a)*rad,range(.14,2.4),Math.sin(a)*rad],
      [signed(),signed(),signed()],choose([white,ice,champagne]),range(1.8,5.2),i<170?0:1);
  }
  dust.mount(scene,u,`
    float age=seed*.64;
    float f=sat((t-2.-age)/3.76);
    float r=3.82*(1.-f)*sat(f/.045);
    if(a>.5){
      p=vec3(sin(f*TAU*4.55)*r,.52+10.68*f,cos(f*TAU*4.55)*r)+other*(.012+age*1.6);
      power*=(1.-age)*smoothstep(2.,2.14,t)*(1.-smoothstep(5.76,6.5,t))*.84;
    }else{
      p+=other*.47*sin(clockTime*.9+seed*31.);
      power*=.95*(1.-smoothstep(2.3,4.,t));
    }
  `);
  const seed=starSprite(scene,true), tip=starSprite(scene,false);
  const fire=new Cloud();
  for(let i=0;i<540;i++) fire.add([signed(),rand(),signed()],[signed(),rand(),signed()],choose([white,white,champagne,blush]),range(1.4,5.8));
  fire.mount(scene,u,`
    float life=fract(clockTime*(.56+.36*other.y)+seed*84.);
    p.xz*=.54*(1.-life)+.5*life*other.y;
    p.x+=.075*sin(clockTime*4.+life*6.)*life;
    p.y=11.15+life*(.55+other.y*1.01);
    power*=energy*pow(1.-life,2.)*.96;
  `);
  return (t,now,surge)=>{
    const f=Math.max(0,Math.min(1,(t-2)/3.76));
    seed.position.set(...path(f));
    if(t<2)seed.position.y+=.055*Math.sin(now*2.5);
    seed.material.uniforms.gain.value=(.87+.13*Math.cos(now*3)+1.3*Math.exp(-(((t-2.07)/.18)**2)))*(1-T.MathUtils.smoothstep(t,5.74,6.15));
    seed.visible=t<6.16;
    seed.scale.setScalar(2.92+.16*Math.sin(now*2.7));
    tip.position.set(0,11.2,0);tip.visible=t>20.4;
    tip.scale.setScalar(3.5+surge*2.2+.14*Math.sin(now*5));
    tip.material.uniforms.gain.value=T.MathUtils.smoothstep(t,20.4,IMPACT)*(1.06+surge*1.32+.09*Math.sin(now*8));
  };
}

function starSprite(scene,six){
  const material=new T.ShaderMaterial({uniforms:{gain:{value:0},six:{value:six?1:0}},
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 v;void main(){
      v=uv*2.-1.;vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);
      mv.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader:`varying vec2 v;uniform float gain,six;void main(){
      float r=length(v);float a=atan(v.y,v.x);
      float shape=.087+.22*pow(abs(sin(a*3.)),7.);
      float star=(1.-smoothstep(shape-.014,shape+.014,r))*six;
      float core=exp(-r*r*132.);
      vec3 c=vec3(.65,.76,1.)*.49*exp(-r*5.1)+vec3(1.,.89,.94)*exp(-r*r*39.)*.37;
      c+=vec3(1.,.96,1.)*(star*1.6+core*1.8+exp(-abs(v.y)*170.-abs(v.x)*2.)*.94+exp(-abs(v.x)*125.-abs(v.y)*6.)*.49);
      gl_FragColor=vec4(c*gain*(1.-smoothstep(.75,1.,r)),1.);
    }`});
  const mesh=new T.Mesh(new T.PlaneGeometry(1,1),material);mesh.frustumCulled=false;scene.add(mesh);return mesh;
}

export function makeSky(scene,u,small){
  const stars=new Cloud(), ground=new Cloud(), depth=new Cloud();
  for(let i=0;i<(small?7300:14000);i++){
    const a=rand()*tau,y=range(-.99,1),r=Math.sqrt(1-y*y)*100;
    stars.add([Math.cos(a)*r,100*y,Math.sin(a)*r],[0,0,0],choose([ice,ice,white,blush,champagne]),
      1.3+Math.pow(rand(),7)*6,rand());
  }
  stars.mount(scene,u,`
    p+=cameraPosition;distanceScale=104.;
    power*=(.14+.54*a)*(.82+.65*inside);
    if(size>6.){flare=sparkle*.43;power*=1.2;}
  `,`power*=smoothstep(.20,.32,.5+.5*clip.y/max(.001,clip.w)+pitch);`);
  for(let i=0;i<(small?2400:4200);i++){
    const a=rand()*tau,r=range(.8,19);
    const x=Math.sin(a)*r,z=Math.cos(a)*r;
    ground.add([x,.005+rand()**3*.33,z],[0,0,0],choose([ice,white,ice,champagne,blush]),1.5+rand()**4*5,rand());
  }
  ground.mount(scene,u,`
    p.y+=.03*sin(seed*75.+clockTime);
    power*=.66*(.24+progress+.85*burst)*(1.-inside);
    power*=.64+.36*cos(p.z*1.5+p.x*.72);
    maxD=9.;
  `);
  // Low branches fill the forward view until the camera looks up the axis.
  const low=new Cloud();
  for(let i=0;i<(small?2600:4200);i++){
    const d=range(1,7.2);
    low.add([signed()*d*1.94,1.04+d*range(-.52,1.15),-d],
      [signed(),signed(),signed()],choose([blush,rose,white,ice,champagne]),
      (.96+rand()**5*5)*d/15+rand()*.42,rand());
  }
  low.mount(scene,u,`
    p+=other*.34*sin(seed*47.+clockTime);
    power*=smoothstep(6.62,7.52,t)*(1.-smoothstep(8.08,8.84,t))*(.26+.62*a);
    minD=1.5;maxD=11.;
  `,`blur=.45*(1.-smoothstep(1.,3.4,dist));`);
  // Static volume in world space. The camera intersects it from below.
  for(let i=0;i<(small?14500:27500);i++){
    const close=rand()<.28;
    const r=close?range(.24,4.1):range(2.2,19);
    const a=rand()*tau;
    const y=close?range(.06,33):range(-1,47);
    const d=rand();
    depth.add([r*Math.cos(a),y,r*Math.sin(a)],[signed(),signed(),signed()],
      choose([white,white,white,blush,ice,champagne]),d>.965?range(5.8,10):d>.79?range(2.8,4.1):range(.85,2.55),rand(),close?1:0);
  }
  depth.mount(scene,u,`
    p.xz=spin(.063*clockTime+a*.6+sin(.17*p.y+clockTime*.4)*.09)*p.xz;
    p+=other*.45*sin(seed*135.+clockTime*.77);
    power*=inside*(.44+.82*a);
    minD=1.45;maxD=34.;
    if(size>5.8)flare=sparkle*.52;
  `,`
    blur=(1.-smoothstep(1.,5.8,dist))*.85;
    power*=smoothstep(.13,1.14,dist)*(1.-.65*blur);
    float vel=smoothstep(9.,11.,t)*(1.-smoothstep(14.,16.2,t));
    angle=atan(-clip.y,clip.x);
    stretch=1.+vel*min(1.95,3.2/dist);
    diameter*=stretch;
  `);
}

export function makeFireworks(scene,u,small){
  const sets=[
    [10.02,-1.9,14,-1.5,blush,3.5],[11.87,1.05,22,.6,white,4],
    [12.77,-1.5,27,-1,champagne,3.1],[14.64,1.35,33,-.25,blush,3.3],
    [16.35,-.8,37,-3.1,ice,3.6],
    [IMPACT,-1,8.6,-1,ice,4.15],[IMPACT,1,9.25,-1,champagne,4.25],
    [IMPACT+.47,-.77,6.1,-.6,white,2.35],[IMPACT+.78,.69,7,-.5,blush,2.48]
  ];
  const bursts=[];
  for(const [at,x,y,z,col,radius] of sets){
    const dust=new Cloud(),rays=small?58:78, samples=small?36:49;
    for(let i=0;i<rays;i++){
      const h=range(-.98,.98),a=i*2.39996+signed()*.17,r=Math.sqrt(1-h*h);
      const speed=range(.65,1.36)*radius;
      const vel=[r*Math.cos(a)*speed,h*speed,r*Math.sin(a)*speed];
      const hue=rand()<.22?white:col;
      const delay=range(.65,1.35);
      for(let j=0;j<samples;j++){
        const k=j/samples;
        dust.add(vel,[signed(),signed(),signed()],hue,range(2.6,5.8)*(1-.39*k),k,0);
      }
      if(i%3===0)for(let j=0;j<35;j++)
        dust.add(vel,[signed()*3,signed()*3,signed()*3],choose([hue,white,champagne]),range(1.35,4.4),delay,1);
    }
    const age={value:-1};
    const obj=dust.mount(scene,{...u,energy:age},`
      float age=energy;
      float q=b<.5?age-a*min(.84,age*.97):age;
      float f=1.37*(1.-exp(-q*1.5));
      vec3 vel=p;
      p*=f;
      p.y-=q*q*.89;
      if(b<.5){
        p+=other*a*(.025+q*.175);
        power*=(1.-.62*a)*(.55+seed*.8)*(1.-smoothstep(.56+seed*.54,1.84,age+a*.1))*smoothstep(.015,.39,age);
        if(a<.04)power*=1.65;
      }else{
        float s=max(0.,age-a);
        p=vel*(1.37*(1.-exp(-a*1.5))+.3*s)+other*s;
        p.y-=a*a*.89+1.6*a*s+1.1*s*s;
        power*=smoothstep(0.,.13,s)*(1.-smoothstep(.19,.9+seed*.75,s))*(.89+sparkle);
      }
      power*=smoothstep(.01,.14,age);
      minD=1.32;maxD=10.;
    `);
    const hot=starSprite(scene,false);
    bursts.push(time=>{
      const q=time-at;
      obj.visible=hot.visible=q>=0&&q<3.25;
      if(!obj.visible)return;
      age.value=q;
      const finale=at>=IMPACT;
      const sx=finale?Math.max(3.38,Math.min(8.05,u.aspect.value*5.65)):1;
      const shrink=finale?Math.min(.91,.37+.44*u.aspect.value):Math.min(1,.65+.3*u.aspect.value);
      obj.position.set(x*sx,y,z);obj.scale.setScalar(shrink);
      hot.position.copy(obj.position);hot.scale.setScalar((2.3+q*2.9)*shrink);
      hot.material.uniforms.gain.value=Math.exp(-q*4.85)*2.5;
    });
  }
  return time=>bursts.forEach(update=>update(time));
}

export function makeName(scene,u,small,recipient){
  const chars=Array.from(recipient);
  const canvas=document.createElement('canvas');
  const w=canvas.width=660,h=canvas.height=220;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const cell=Math.min(190,600/chars.length);
  ctx.font=`700 ${Math.min(173,cell*.95)}px "Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif`;
  ctx.fillStyle='white';ctx.textAlign='center';
  chars.forEach((s,i)=>{
    const m=ctx.measureText(s);
    ctx.fillText(s,(w-cell*chars.length)/2+cell*(i+.5),110+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);
  });
  const mask=ctx.getImageData(0,0,w,h).data;
  const dust=new Cloud();
  const N=Math.round((small?5500:8400)*chars.length/3);
  for(let i=0,tries=0;i<N&&tries<N*80;tries++){
    const x=rand()*w,y=rand()*h;
    if(mask[(Math.floor(y)*w+Math.floor(x))*4+3]<125)continue;
    const k=Math.sin(x*.165+y*.067)+Math.cos(y*.265-x*.079)+.36*Math.cos(x*.43);
    if(k>1.67&&rand()<.87)continue;
    const txt=[(x-w*.5)/554*12.5+signed()*.055, (h*.5-y)/554*12.5+signed()*.055,signed()*.23];
    const a=rand()*tau,r=range(2.3,14.8);
    const start=[Math.cos(a)*r,Math.sin(a)*r*.55,signed()*5];
    const major=rand()<.041;
    const col=major?choose([white,champagne]):choose([blush,blush,white,[1,.76,.85],[1,.61,.74]]);
    dust.add(start,txt,col,major?range(5.3,10):range(1.8,4.65),rand(),i%7);
    i++;
  }
  for(let i=0;i<1500;i++){
    const p=[signed()*21,signed()*7,signed()*4];
    dust.add(p,p,choose([ice,white,blush]),range(1.35,4),rand(),8);
  }
  return dust.mount(scene,u,`
    // A sparse first wave sketches the strokes before the remaining dust settles.
    float q=smoothstep(22.32+a*2.24,24.52+4.59*pow(a,1.55),t);
    p.xy=spin((1.-q)*(1.1+.29*b))*p.xy;
    p=mix(p,other,q);
    p.y+=sin(q*3.14159)*(.7*sin(seed*81.)+.35);
    p.xy+=vec2(sin(seed*941.+clockTime),cos(seed*827.+clockTime))*(.016+(1.-q)*.079);
    power*=smoothstep(22.18,23.75,t)*(.26+.79*q);
    if(b>7.)power*=.63;
    if(size>5.2)flare=sparkle*.68;
    minD=1.8;maxD=10.;
  `,`
    diameter=max(diameter,size*.96);
  `);
}

// Keep a fixed, twinkling star field behind the smaller, wind-driven snowflakes.
// Screen coordinates keep density uniform when the camera eases back for the name.
export function makeWinterAir(scene,u,small){
  const stars=small?1450:3400, flakes=small?130:300;
  const seeds=new Float32Array((stars+flakes)*3);
  let s=20261225;
  for(let i=0;i<seeds.length;i++){
    s=(Math.imul(1664525,s)+1013904223)>>>0;
    seeds[i]=s/4294967296;
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(seeds,3));
  const material=new T.ShaderMaterial({
    uniforms:u,transparent:true,blending:T.AdditiveBlending,depthTest:false,depthWrite:false,
    vertexShader:`
      uniform float lit,ratio,clockTime,t,impact,aspect,yaw;
      varying vec3 brightness;
      varying float snow;
      void main(){
        vec2 uv=position.xy;
        float seed=position.z,phase=dot(uv,vec2(237.,379.));
        float time=clockTime;
        float radius;
        snow=step(${stars}.0,float(gl_VertexID));
        uv.x=fract(uv.x+yaw/6.2831853*floor(6.28/max(.3,aspect)+.5));
        if(snow>.5){
          float fall=.026+.054*seed;
          uv.y=fract(uv.y-fall*time);
          uv.x=fract(uv.x+(.012*time+.019*sin(time*.75+phase)+.005*cos(time*1.7+phase))/aspect);
          float flutter=.76+.24*sin(phase+time*2.1);
          float fade=smoothstep(impact,impact+1.1,t)*smoothstep(.03,.16,uv.y);
          brightness=vec3(.91,.95,1.)*fade*flutter*(.28+.47*seed);
          radius=2.1+3.25*seed*seed;
        }else{
          uv.y=.24+.76*uv.y;
          float twinkle=.5+.5*sin(time*(1.2+seed*1.7)+phase);
          float spark=pow(twinkle,9.);
          float fade=smoothstep(.246,.32,uv.y);
          float power=(.29+.61*twinkle+.69*spark)*(.34+.68*seed)*fade;
          brightness=mix(vec3(.8,.88,1.),vec3(1.,.84,.71),fract(phase))*power;
          radius=1.42+pow(seed,5.)*(2.7+spark*1.6);
        }
        gl_Position=vec4(uv*2.-1.,0.,1.);
        gl_PointSize=radius*ratio;
      }`,
    fragmentShader:`
      varying vec3 brightness;
      varying float snow;
      void main(){
        vec2 d=gl_PointCoord*2.-1.;
        float r=dot(d,d);
        if(r>1.)discard;
        float lum=exp(-r*mix(6.4,3.4,snow))+.1*exp(-2.8*r);
        gl_FragColor=vec4(brightness*lum,1.);
      }`
  });
  const air=new T.Points(geo,material);
  air.frustumCulled=false;
  air.onBeforeRender=()=>geo.setDrawRange(0,u.lit.value?stars+flakes:0);
  scene.add(air);
}
