import * as T from '../assets/three.module.js';

// A low horizon, a separate moving aurora, and a field of reflected light.
export async function makeLandscape(scene, uniforms) {
  const loader=new T.TextureLoader();
  const [night,winter,heart]=await Promise.all(['nocturne','polar','aurora'].map(key=>loader.loadAsync('../assets/'+key+'.webp')));
  winter.wrapS=T.RepeatWrapping;
  uniforms.winter.value=winter;
  uniforms.heart.value=heart;
  const sky = new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthWrite:false, depthTest:false,
    uniforms:{...uniforms, night:{value:night}},
    vertexShader:`varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader:`
    uniform sampler2D night;
    uniform float aspect, clockTime, pitch, inside, progress, burst, travel, lit;
    varying vec2 v;
    float hash(float a){return fract(sin(a*38.17)*3272.93);}
    void main(){
      if(lit>.5){gl_FragColor=vec4(0.,0.,0.,1.);return;}
      float t=clockTime;
      float u=(v.x-.5)*min(1.,.44+aspect*.325);
      float shift=sin(pitch)*.88;
      vec2 land=vec2(.5+u*(1.-.135*travel),v.y+shift);
      vec3 c=texture2D(night,land).rgb;
      vec2 high=vec2(.5-u*.91,.32+v.y*.57);
      c=mix(c,texture2D(night,high).rgb*vec3(.9,.83,1.12),max(smoothstep(.06,.7,shift),smoothstep(.91,1.,land.y)*smoothstep(0.,.12,shift)));
      float ridge=.59+.12*sin(5.*u+t*.09)+.045*sin(10.*u-t*.12);
      float d=land.y-ridge;
      float folds=.83+.17*sin(u*63.+4.*sin(8.*u+t*.17));
      c+=vec3(.003,.116,.079)*exp(-abs(d)*6.5)*folds*smoothstep(-.18,.34,u);
      c+=vec3(.048,.012,.062)*exp(-abs(d+.13)*8.)*(1.-smoothstep(-.4,.1,u));
      float g=(v.x-.5)*aspect;
      float y=land.y-.147;
      float ripple=hash(floor(land.y*770.))*.75+.25;
      float reflection=exp(-abs(g)*(10.+36.*ripple)-abs(y)*27.)*ripple;
      float gleam=exp(-abs(g)*7.-abs(y)*160.);
      c+=(reflection*.22+gleam*.15)*vec3(1.,.72,.73)*(.6+progress+burst*1.9)*(1.-inside);
      gl_FragColor=vec4(c,1.);
    }`
  }));
  sky.frustumCulled=false;sky.renderOrder=-100;scene.add(sky);
}

// Only luminous pixels feed the downsampled halo passes.
export function makePipeline(renderer, scene, camera, shared) {
  const hdr=renderer.extensions.has('EXT_color_buffer_float');
  const rt=()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:hdr?T.HalfFloatType:T.UnsignedByteType});
  const frame=rt(), halo=[rt(),rt(),rt(),rt()];
  const quad=new T.Mesh(new T.PlaneGeometry(2,2));quad.frustumCulled=false;
  const ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const pass=(uniforms,fragmentShader)=>new T.ShaderMaterial({uniforms,fragmentShader,
    vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',depthTest:false,depthWrite:false});
  const blur=pass({tex:{value:null},stepUV:{value:new T.Vector2()},first:{value:0}},`
    varying vec2 v;uniform sampler2D tex;uniform vec2 stepUV;uniform float first;
    vec3 pixel(vec2 delta){
      vec3 c=texture2D(tex,v+stepUV*delta).rgb;
      float lum=max(c.r,max(c.g,c.b));
      return min(vec3(3.),c)*mix(1.,smoothstep(.34,.93,lum),first);
    }
    void main(){
      vec3 b=pixel(vec2(-1.,-1.))+pixel(vec2(1.,1.))+pixel(vec2(-1.,1.))+pixel(vec2(1.,-1.));
      gl_FragColor=vec4((b+pixel(vec2(0.))*2.)/6.,1.);
    }`);
  const finish=pass({...shared,src:{value:frame.texture},a:{value:halo[0].texture},b:{value:halo[1].texture},
    c:{value:halo[2].texture},d:{value:halo[3].texture}},`
    varying vec2 v;uniform sampler2D src,a,b,c,d,winter,heart;
    uniform float burst,aspect,clockTime,lit,impact,t,writing,yaw;
    // Thin lower edge and soft vertical rays of a folded auroral curtain.
    vec3 skyRibbon(float az,float y,float phase,float height){
      float w=clockTime*.17+phase;
      float fold=sin(az*5.+w)+.36*cos(az*13.-w);
      float rim=height+.14*sin(az*3.+phase)+.067*fold+.07*cos(2.*az-w);
      float h=y-rim;
      float beams=.65+.23*sin(az*131.+fold*4.+w)+.12*cos(az*337.+fold*12.);
      float fade=.56+.44*cos(2.*az+phase);
      return fade*(vec3(.26,.064,.13)*exp(-abs(h)*13.)+
         vec3(.24,.125,.17)*exp(-abs(h)*69.)+
         vec3(.34,.17,.31)*smoothstep(-.01,.03,h)*exp(-max(h,0.)*8.)*beams);
    }
    vec3 winterLight(){
      float center=(v.x-.5)*aspect;
      float az=atan(center*1.01905)-yaw;
      float theta=atan(sin(az),cos(az));
      float height=.5+(v.y-.5)*mix(1.,cos(atan(center*1.01905)),.26);
      vec4 land=texture2D(winter,vec2(.5+az/6.2831853,height));
      float age=t-impact;
      float wide=smoothstep(.57,1.49,aspect);
      float extent=min(.44,aspect*mix(.418,.33,wide));
      float offset=min(.51,aspect*mix(.278,.295,wide));
      float dx=theta+atan(offset*1.01905);
      float sy=clockTime*.47;
      float mid=mix(.643,.666,wide)-.054*smoothstep(.60,.94,aspect)*(1.-wide);
      vec2 q=vec2(dx*(1.+offset*offset),v.y-mid)/extent;
      q=mat2(.968,.25,-.25,.968)*q;
      q.y*=1.16;
      q.x+=.12*q.y+.018*sin(9.*q.y+sy);
      q.y+=.065*sin(6.2*q.x+.6)+.012*sin(10.*q.x+sy)+.007*cos(19.*q.x-sy);
      vec2 uv=.5+q;
      vec3 mask=texture2D(heart,uv).rgb;
      float edge=1.-smoothstep(.427,.5,max(abs(q.x),abs(q.y)));
      float rays=.86+.105*cos(147.*q.x-15.*q.y+sy)+.055*sin(281.*q.x-23.*q.y-sy);
      float pulse=1.+.13*sin(8.*q.y+sy*2.)+.15*cos(13.*q.x-sy);
      float hot=exp(-length((q-vec2(-.33,-.14))*vec2(4.,6.)));
      vec3 glow=mask.r*vec3(1.38,.48,.79)*rays*pulse+mask.r*mask.r*vec3(.65,.67,.51);
      glow+=mask.g*vec3(1.,.81,.88)*(.81+.42*sin(73.*q.x+sy*3.))+mask.b*vec3(1.,.52,.3);
      float wave=mid+.44*dx+.029*sin(15.*dx+sy)+.012*sin(29.*dx-sy)-v.y;
      float haze=exp(-abs(dx)*3.-abs(wave)*14.);
      vec3 veil=vec3(.42,.082,.2)*haze*rays+vec3(.42,.19,.25)*hot;
      veil+=vec3(.54,.16,.36)*exp(-abs(wave)*71.-abs(dx)*2.7)*smoothstep(.25,.66,abs(q.x));
      vec3 aurora=(glow*edge*(1.37-.37*wide)+veil)*smoothstep(.0,1.34,age)+
        (skyRibbon(az,v.y,.4,.59)+skyRibbon(az,v.y,3.1,.73)*vec3(.65,.77,.94)+
        .55*skyRibbon(az,v.y,4.7,.49))*(.31+.69*smoothstep(.15,.67,abs(theta)))*smoothstep(0.,.93,age);
      float narrow=1.-smoothstep(.56,1.26,aspect);
      float shadowWidth=.34-.067*writing-.07*narrow-.23*max(v.y-.28,0.);
      float shade=(1.-smoothstep(.1,1.54,abs(center)/max(.13,shadowWidth)))*
                  smoothstep(.10,.24,v.y)*(1.-smoothstep(.38,.78,v.y));
      vec3 base=land.rgb*vec3(1.03,.94,.97);
      base+=land.a*aurora*(1.-.88*shade);
      base=mix(base,vec3(.128,.062,.189),.59*shade);
      float foot=v.y-(.156-.017*writing);
      base+=vec3(.25,.18,.135)*exp(-abs(center)*6.-abs(foot)*49.);
      base*=1.-.37*(1.-smoothstep(.0,.14,v.y));
      return min(base,vec3(.97,.89,.98));
    }
    void main(){
      vec3 light=texture2D(a,v).rgb*.23+texture2D(b,v).rgb*.35+texture2D(c,v).rgb*.46+texture2D(d,v).rgb*.54;
      vec3 col=texture2D(src,v).rgb+light;
      vec3 h=max(vec3(0.),col-.68);
      col=min(col,vec3(.68))+.32*(1.-exp(-h*3.125));
      // Composite the snow after Bloom so it cannot drown out the stardust.
      if(lit>.5){
        vec3 snow=winterLight();
        col+=snow*(1.-col);
      }
      col*=1.-.42*dot(v-.5,v-.5);
      vec2 q=(v-vec2(.5,.17+.68))*vec2(aspect,1.);
      col+=burst*vec3(1.,.91,.94)*(.062+.41*exp(-length(q)*4.));
      gl_FragColor=vec4(col,1.);
    }`);
  function resize(){
    const dim=renderer.getDrawingBufferSize(new T.Vector2());
    frame.setSize(dim.x,dim.y);
    halo.forEach((h,i)=>h.setSize(Math.max(1,dim.x>>(i+1)),Math.max(1,dim.y>>(i+1))));
  }
  function render(){
    renderer.setRenderTarget(frame);renderer.render(scene,camera);
    quad.material=blur;
    let prev=frame;
    for(const dest of halo){
      blur.uniforms.tex.value=prev.texture;
      blur.uniforms.first.value=prev===frame?1:0;
      blur.uniforms.stepUV.value.set(.85/prev.width,.85/prev.height);
      renderer.setRenderTarget(dest);renderer.render(quad,ortho);
      prev=dest;
    }
    quad.material=finish;renderer.setRenderTarget(null);renderer.render(quad,ortho);
  }
  return {resize,render};
}
