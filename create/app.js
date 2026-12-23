import * as T from '../assets/three.module.js';
import {makeLandscape,makePipeline} from './landscape.js?v=16';
import {makeSky,makeFireworks,makeName,makeTree,makeWinterAir,IMPACT} from './stardust.js?v=16';

const $=id=>document.getElementById(id);
const small=Math.min(innerWidth,innerHeight)<650;
const scene=new T.Scene(), camera=new T.PerspectiveCamera(54,1,.06,260);
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
const lerp=T.MathUtils.lerp;
const uniforms={};
for (const key of 'clockTime t aspect ratio pitch inside progress burst travel writing energy impact yaw viewHeight viewY'.split(' ')) uniforms[key]={value:0};
uniforms.impact.value=IMPACT;
uniforms.winter={value:null};
uniforms.heart={value:null};
uniforms.lit={value:0};
let renderer,pipeline,tree,fireworks,name;
let selectedName='',silent=false;
let recipient,gifted,shareURL,syncStart;
let audio,buffer,source,master,origin=0,muted=false,playing=false,loading=false;
let elapsed=0,pausedAt=null,visualTime=0,last=performance.now(),lastDraw=0;
const debug=new URLSearchParams(location.search).has('inspect');
const track=fetch('../assets/music.mp3?v=7').then(r=>r.ok?r.arrayBuffer():null).catch(()=>null);
function fit(){
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  const ratio=Math.min(devicePixelRatio||1,small?1.9:1.65,Math.sqrt(2600000/(innerWidth*innerHeight)));
  renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight,false);
  uniforms.ratio.value=ratio;uniforms.aspect.value=camera.aspect;
  pipeline.resize();
}

// Horizontal orbit. The name follows the camera, while the tree stays in world space.
const surface=$('scene'),hint=$('orbit-hint');
let yaw=0,goal=0,drag=null,explored=false,previousTap=0,previousTime=0;
function resetOrbit(){
  yaw=goal=previousTap=0;
  drag=null;
  explored=false;
}
surface.addEventListener('pointerdown',e=>{
  if(elapsed<IMPACT||!e.isPrimary||e.button!==0)return;
  surface.setPointerCapture(e.pointerId);
  drag={x:e.clientX,angle:goal,id:e.pointerId};
});
surface.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const dx=e.clientX-drag.x;
  if(Math.abs(dx)>4){explored=true;previousTap=0}
  goal=drag.angle+dx*3.45/innerWidth;
});
surface.addEventListener('pointerup',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  if(Math.abs(e.clientX-drag.x)<5){
    if(previousTap&&e.timeStamp-previousTap<360){
      goal=Math.round(yaw/(2*Math.PI))*2*Math.PI;
      previousTap=0;
    }else previousTap=e.timeStamp;
  }
  drag=null;
});
surface.addEventListener('lostpointercapture',()=>{drag=null});
function frame(t,now){
  const interactive=t>=IMPACT;
  if(!interactive)resetOrbit();
  if(surface.classList.contains('orbit')!==interactive)surface.classList.toggle('orbit',interactive);
  const showHint=t>=28&&elapsed<32&&!explored;
  if(hint.classList.contains('show')!==showHint)hint.classList.toggle('show',showHint);
  const delta=Math.max(0,now-previousTime);
  previousTime=now;
  yaw+=(goal-yaw)*(1-Math.exp(-delta*(drag?26:8)));
  uniforms.yaw.value=yaw;
  const U=uniforms,aspect=camera.aspect;
  const writing=smooth(22.4,26.6,t);
  const heightAtImpact=Math.max(14.9,8.86/aspect);
  const endHeight=lerp(heightAtImpact,Math.max(18.85,8.95/aspect),writing);
  const unit=2*Math.tan(T.MathUtils.degToRad(camera.fov/2));
  const forward=smooth(2,6,t), enter=smooth(6,7.45,t), climb=smooth(9,16,t), back=smooth(16,21.21,t);
  const inside=smooth(6.2,7.35,t)*(1-smooth(17.7,20.22,t));
  const pitch=Math.PI*.5*smooth(7.45,9,t)*(1-back);
  const height=heightAtImpact*(1.23-.23*forward);
  const y=lerp(lerp(height*(.344+.017*writing),1.04,enter)+climb*23.1,endHeight*(.344+.017*writing),back);
  const radius=lerp(height*(1-enter),endHeight,back)/unit;
  camera.position.set(radius*Math.sin(yaw),y,radius*Math.cos(yaw));
  camera.rotation.set(pitch,yaw,0,'YXZ');
  U.viewHeight.value=radius*unit;U.viewY.value=y;
  const flashWidth=t<IMPACT ? .037 : .128;
  const flash=Math.exp(-(((t-IMPACT)/flashWidth)**2));
  const energy=smooth(IMPACT-.035,IMPACT+.09,t);
  U.lit.value=t>=IMPACT?1:0;
  const progress=smooth(2,6.4,t);
  for(const [key,val] of Object.entries({t,clockTime:now,pitch,inside,burst:flash,energy,progress,writing,travel:enter*(1-back)}))U[key].value=val;
  if(name){
    name.rotation.y=yaw;
    name.position.y=endHeight*.708;
    name.scale.setScalar(Math.min(endHeight*.50,endHeight*aspect*.73)/12.5);
    name.visible=t>=22.18;
  }
  tree(t,now,flash);
  fireworks(t);
  const done=t>=29.32;
  if($('ending').classList.contains('visible')!==done){
    $('ending').classList.toggle('visible',done);
    $('ending').inert=!done;
  }
  pipeline.render();
}
function animate(now){
  requestAnimationFrame(animate);
  if(document.hidden||pausedAt!==null)return;
  const dt=Math.min(.09,(now-last)/1000);last=now;
  visualTime+=dt;
  if(playing)elapsed=silent?elapsed+dt:Math.max(0,audio.currentTime-origin);
  if((!playing||elapsed>30)&&!drag&&Math.abs(goal-yaw)<.001&&now-lastDraw<32)return;
  lastDraw=now;
  frame(Math.min(elapsed,30),visualTime);
}
async function prepareMusic(){
  if(!audio)audio=new (window.AudioContext||window.webkitAudioContext)();
  await audio.resume();
  if(!buffer){
    const data=await track;
    if(!data)throw Error('Music not loaded');
    buffer=await audio.decodeAudioData(data.slice(0));
    master=audio.createGain();master.connect(audio.destination);
    master.gain.value=muted?0:.85;
  }
}
async function begin(){
  if(loading||$('start').disabled)return;
  loading=true;
  $('start').disabled=recipient.disabled=true;
  $('start-label').textContent='正在准备音乐';
  try {
    const nextName=recipient.value.trim();
    if(nextName!==selectedName){
      if(name){scene.remove(name);name.geometry.dispose();name.material.dispose()}
      name=makeName(scene,uniforms,small,nextName);
      selectedName=nextName;
    }
    if(!silent){
      let timer;
      try{
        await Promise.race([prepareMusic(),new Promise((_,reject)=>{
          timer=setTimeout(()=>reject(Error('Music timeout')),9000);
        })]);
      }catch(error){
        $('silent').hidden=false;
        $('error').hidden=false;
        $('reason').textContent='音乐暂时无法播放，可以静音欣赏或重新加载。';
        return;
      }finally{clearTimeout(timer)}
      if(source){try{source.stop()}catch{}}
      source=audio.createBufferSource();source.buffer=buffer;source.connect(master);
      origin=audio.currentTime+.08;source.start(origin);
    }
    resetOrbit();playing=true;elapsed=0;pausedAt=null;
    $('ending').setAttribute('aria-label',nextName+'，圣诞快乐');
    $('intro').classList.add('leaving');$('intro').inert=true;
    $('ending').classList.remove('visible');$('ending').inert=true;
    $('sound').hidden=silent;
  }catch(e){
    console.error(e);$('error').hidden=false;
    $('reason').textContent='画面生成失败，请重新加载。';
  }finally{loading=recipient.disabled=false;syncStart();$('start-label').textContent=gifted?'开启这份礼物':'预览圣诞之旅'}
}
function bindControls(){
$('silent').onclick=()=>{silent=true;$('error').hidden=true;begin()};
$('start').onclick=begin;$('replay').onclick=begin;
if(!gifted)$('change-name').onclick=()=>{
  if(source){try{source.stop()}catch{}}
  playing=false;elapsed=0;pausedAt=null;
  $('intro').classList.remove('leaving');$('intro').inert=false;$('intro').hidden=false;
  $('ending').classList.remove('visible');$('ending').inert=true;
  $('sound').hidden=true;
  frame(0,visualTime);
  recipient.focus();recipient.select();
};
if(!gifted)$('share').onclick=async()=>{
  const url=shareURL(selectedName);
  try{
    if(navigator.share)await navigator.share({title:'送给'+selectedName+'的圣诞星光',url});
    else if(navigator.clipboard){await navigator.clipboard.writeText(url);$('share').textContent='链接已复制';setTimeout(()=>$('share').textContent='分享这棵树',2500)}
    else window.prompt('复制这个专属链接',url);
  }catch(e){if(e.name!=='AbortError')window.prompt('复制这个专属链接',url)}
};
$('sound').onclick=()=>{
  muted=!muted;
  if(master)master.gain.setTargetAtTime(muted?0:.85,audio.currentTime,.04);
  $('sound').classList.toggle('muted',muted);
  $('sound').setAttribute('aria-label',muted?'打开音乐':'关闭音乐');
};
document.addEventListener('visibilitychange',()=>{
  if(audio)document.hidden?audio.suspend():audio.resume();
  last=performance.now();
});
}
export async function init(ui){
  ({recipient,gifted,shareURL,syncStart}=ui);
  bindControls();
  renderer=new T.WebGLRenderer({canvas:$('scene'),powerPreference:'high-performance',antialias:false});
  pipeline=makePipeline(renderer,scene,camera,uniforms);
  fit();window.addEventListener('resize',fit);
  tree=makeTree(scene,uniforms,small);
  makeSky(scene,uniforms,small);
  fireworks=makeFireworks(scene,uniforms,small);
  makeWinterAir(scene,uniforms,small);
  await makeLandscape(scene,uniforms);
  frame(0,0);
  if(debug)window.__christmas={
    get time(){return elapsed},get view(){return {pos:camera.position.toArray(),pitch:camera.rotation.x,peak:uniforms.burst.value,lit:uniforms.lit.value,audio:audio?.state,seconds:buffer?.duration,name:selectedName}},
    seek(t){pausedAt=t;elapsed=t;$('intro').hidden=true;frame(t,t);},
  };

  requestAnimationFrame(animate);
}
