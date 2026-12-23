import * as T from '../assets/three.module.js';

// A low horizon, a separate moving aurora, and a field of reflected light.
export async function makeLandscape(scene, uniforms) {
  const loader=new T.TextureLoader();
  const [night,winter,heart]=await Promise.all(['nocturne','polar','aurora'].map(key=>loader.loadAsync('../assets/'+key+'.webp'+(key==='aurora'?'?v=14':''))));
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
    uniform float burst,aspect,clockTime,lit,impact,t,writing,yaw,viewHeight,viewY;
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
      float extent=min(.79,aspect*.68);
      float offset=min(.49,aspect*.252);
      float dx=theta+atan(offset*1.01905);
      float sy=clockTime*.38;
      float mid=mix(.584,.62,wide)-.041*smoothstep(.63,1.,aspect)*(1.-wide);
      vec2 q=vec2(dx*(1.+offset*offset),v.y-mid)/vec2(extent,mix(.389,.67,wide));
      // Each layer drifts independently so the two banks of light separate and meet.
      vec2 uv=.5+q*vec2(.5,.76923);
      vec2 flow=vec2(.016*sin(6.*q.y+sy),.011*cos(10.*q.x+sy)+.012*sin(5.*q.x-.71*sy));
      vec3 veil=texture2D(heart,uv+flow).rgb;
      float fold=texture2D(heart,uv-flow*.73+vec2(.021*cos(sy),.016*sin(sy))).g;
      float shine=.72+.28*sin(5.*q.x+sy);
      float pulse=.6+.4*cos(51.*q.x+37.*q.y+4.*sy);
      vec3 mist=vec3(.35,.152,.168)*veil.r*(.88+.08*cos(4.*q.y+sy));
      mist+=vec3(.33,.31,.25)*(veil.g*shine+fold*.48);
      mist+=vec3(.70,.625,.55)*veil.b*pulse;
      vec3 aurora=mist*mix(1.13,.88,wide)*smoothstep(.0,1.28,age)+
        (skyRibbon(az,v.y,.4,.59)+skyRibbon(az,v.y,3.1,.73)*vec3(.65,.77,.94)+
        .55*skyRibbon(az,v.y,4.7,.49))*(.30+.68*smoothstep(.14,.74,abs(theta)))*smoothstep(0.,.93,age);
      float narrow=1.-smoothstep(.56,1.26,aspect);
      float shadowWidth=.34-.067*writing-.07*narrow-.23*max(v.y-.28,0.);
      float shade=(1.-smoothstep(.1,1.54,abs(center)/max(.13,shadowWidth)))*
                  smoothstep(.10,.24,v.y)*(1.-smoothstep(.38,.78,v.y));
      // Grade the snow and high clouds into the same rose palette.
      vec3 snow=land.rgb*vec3(1.12,.93,.91);
      float level=dot(land.rgb,vec3(.55,.35,.10));
      vec3 rose=vec3(.217,.068,.168)+level*vec3(.92,.56,.66);
      vec3 base=mix(snow,rose,land.a);
      base+=land.a*vec3(.065,.012,.014)*smoothstep(.2,.8,height);
      base+=land.a*aurora*(1.-mix(.24,.73,wide)*shade);
      base=mix(base,vec3(.333,.125,.235),.57*shade);
      float foot=v.y-(.156-.017*writing);
      base+=vec3(.25,.18,.135)*exp(-abs(center)*6.-abs(foot)*49.);
      base*=1.-.37*(1.-smoothstep(.0,.14,v.y));
      return min(base,vec3(.86))+.14*(1.-exp(-max(base-.86,vec3(0.))*7.14));
    }
    void main(){
      vec3 light=texture2D(a,v).rgb*.23+texture2D(b,v).rgb*.35+texture2D(c,v).rgb*.46+texture2D(d,v).rgb*.54;
      vec3 col=texture2D(src,v).rgb+light;
      vec3 h=max(vec3(0.),col-.68);
      col=min(col,vec3(.68))+.32*(1.-exp(-h*3.125));
      // Composite the snow after Bloom so it cannot drown out the stardust.
      if(lit>.5){
        vec3 snow=winterLight();
        
        float wy=(v.y-.5)*viewHeight+viewY;
        float wx=(v.x-.5)*aspect*viewHeight;
        float treeH=clamp(wy/11.2,0.,1.);
        float tier=fract(treeH*13.);
        float radius=3.62*(1.-treeH)*(.85+.15*smoothstep(.15,.7,tier));
        float silhouette=(1.-smoothstep(radius*.76,radius+.12,abs(wx)))*
          smoothstep(-.08,.14,wy)*(1.-smoothstep(10.9,11.3,wy));
        snow*=1.-.59*silhouette*smoothstep(impact,impact+.38,t);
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
