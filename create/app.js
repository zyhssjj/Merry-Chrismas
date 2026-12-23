import * as T from '../assets/three.module.js';
import {makeLandscape,makePipeline} from './landscape.js?v=7';
import {makeSky,makeFireworks,makeName,makeTree,makeWinterAir,IMPACT} from './stardust.js?v=7';

const $=id=>document.getElementById(id);
const small=Math.min(innerWidth,innerHeight)<650;
const scene=new T.Scene(), camera=new T.PerspectiveCamera(54,1,.06,260);
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
const lerp=T.MathUtils.lerp;
const uniforms={};
for (const key of 'clockTime t aspect ratio pitch inside progress burst travel writing energy impact'.split(' ')) uniforms[key]={value:0};
uniforms.impact.value=IMPACT;
uniforms.winter={value:null};
uniforms.lit={value:0};
let renderer,pipeline,tree,fireworks,name;
let selectedName='',ready=false;
let audio,buffer,source,master,origin=0,muted=false,playing=false,loading=false;
let elapsed=0,pausedAt=null,visualTime=0,last=performance.now(),lastDraw=0;
const debug=new URLSearchParams(location.search).has('inspect');
const track=fetch('../assets/music.mp3?v=7').then(r=>r.ok?r.arrayBuffer():null).catch(()=>null);
const validName=value=>/^[\p{Script=Han}]{2,4}$/u.test(value.trim());
const recipient=$('recipient');
const linkName=new URLSearchParams(location.search).get('name')||'';
if(validName(linkName))recipient.value=linkName.trim();
let gifted=validName(linkName);
if(gifted){
  $('headline').textContent='送给'+linkName.trim()+'的圣诞星光';
  document.title='送给'+linkName.trim()+'的圣诞星光';
  $('make-link').hidden=true;
  recipient.hidden=true;
  document.querySelector('label[for="recipient"]').hidden=true;
}
function shareURL(name){
  const url=new URL(location.href);
  url.searchParams.set('name',name);
  url.searchParams.delete('inspect');
  return url.href;
}
function syncStart(){
  const valid=validName(recipient.value);
  $('start').disabled=!ready||!valid||loading;
  $('name-hint').textContent=valid?'结尾的星尘会写出「'+recipient.value.trim()+'」':'输入 2～4 个汉字，让星尘写出名字';
  $('make-link').hidden=gifted||!valid;
}
recipient.addEventListener('input',syncStart);
recipient.addEventListener('keydown',e=>{if(e.key==='Enter'&&!$('start').disabled)begin()});
syncStart();
$('copy-link').onclick=async()=>{
  const url=shareURL(recipient.value.trim());
  try{
    await navigator.clipboard.writeText(url);
    $('copy-link').textContent='已复制，发给对方吧';
    setTimeout(()=>$('copy-link').textContent='复制专属链接，送给对方',2800);
  }catch{
    window.prompt('复制这个专属链接',url);
  }
};
function fit(){
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  const ratio=Math.min(devicePixelRatio||1,small?1.9:1.65,Math.sqrt(2600000/(innerWidth*innerHeight)));
  renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight,false);
  uniforms.ratio.value=ratio;uniforms.aspect.value=camera.aspect;
  pipeline.resize();
}

function frame(t,now){
  const U=uniforms,aspect=camera.aspect;
  const writing=smooth(22.4,26.6,t);
  const heightAtImpact=Math.max(15.24,9.4/aspect);
  const endHeight=lerp(heightAtImpact,Math.max(21.5,10.7/aspect),writing);
  const unit=2*Math.tan(T.MathUtils.degToRad(camera.fov/2));
  const forward=smooth(2,6,t), enter=smooth(6,7.45,t), climb=smooth(9,16,t), back=smooth(16,21.21,t);
  const inside=smooth(6.2,7.35,t)*(1-smooth(17.7,20.22,t));
  const pitch=Math.PI*.5*smooth(7.45,9,t)*(1-back);
  const height=heightAtImpact*(1.23-.23*forward);
  const y=lerp(lerp(height*(.344-.032*writing),1.04,enter)+climb*23.1,endHeight*(.344-.032*writing),back);
  camera.position.set(0,y,lerp(height*(1-enter),endHeight,back)/unit);
  camera.rotation.set(pitch,0,0);
  const flashWidth=t<IMPACT ? .037 : .128;
  const flash=Math.exp(-(((t-IMPACT)/flashWidth)**2));
  const energy=smooth(IMPACT-.035,IMPACT+.09,t);
  U.lit.value=t>=IMPACT?1:0;
  const progress=smooth(2,6.4,t);
  for(const [key,val] of Object.entries({t,clockTime:now,pitch,inside,burst:flash,energy,progress,writing,travel:enter*(1-back)}))U[key].value=val;
  if(name){
    name.position.y=endHeight*(.344+.307);
    name.scale.setScalar(Math.min(endHeight*.595,endHeight*aspect*.81)/12.5);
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
  if(playing)elapsed=Math.max(0,audio.currentTime-origin);
  if((!playing||elapsed>30)&&now-lastDraw<32)return;
  lastDraw=now;
  frame(Math.min(elapsed,30),visualTime);
}
async function begin(){
  if(loading||!ready||!validName(recipient.value))return;
  loading=true;
  syncStart();
  $('start-label').textContent='正在准备音乐';
  try {
    const nextName=recipient.value.trim();
    if(nextName!==selectedName){
      if(name){scene.remove(name);name.geometry.dispose();name.material.dispose()}
      name=makeName(scene,uniforms,small,nextName);
      selectedName=nextName;
    }
    if(!audio)audio=new (window.AudioContext||window.webkitAudioContext)();
    await audio.resume();
    if(!buffer){
      const data=await track;
      if(!data)throw Error('Music not loaded');
      buffer=await audio.decodeAudioData(data.slice(0));
      master=audio.createGain();master.connect(audio.destination);
      master.gain.value=muted?0:.85;
    }
    if(source){try{source.stop()}catch{}}
    source=audio.createBufferSource();source.buffer=buffer;source.connect(master);
    origin=audio.currentTime+.08;source.start(origin);
    playing=true;elapsed=0;pausedAt=null;
    if(!gifted)history.replaceState(null,'',shareURL(nextName));
    $('ending').setAttribute('aria-label',nextName+'，圣诞快乐');
    $('intro').classList.add('leaving');$('intro').inert=true;
    $('ending').classList.remove('visible');$('ending').inert=true;
    $('sound').hidden=false;
  }catch(e){
    console.error(e);$('error').hidden=false;
    $('reason').textContent='音乐加载失败，请检查网络后重试。';
  }finally{loading=false;syncStart();$('start-label').textContent='开启圣诞之旅'}
}
$('start').onclick=begin;$('replay').onclick=begin;
$('change-name').onclick=()=>{
  if(source){try{source.stop()}catch{}}
  playing=false;elapsed=0;pausedAt=null;
  $('intro').classList.remove('leaving');$('intro').inert=false;$('intro').hidden=false;
  $('ending').classList.remove('visible');$('ending').inert=true;
  $('sound').hidden=true;
  if(gifted){
    gifted=false;
    recipient.hidden=false;
    document.querySelector('label[for="recipient"]').hidden=false;
    $('headline').textContent='把圣诞的星光送给你';
    history.replaceState(null,'',location.pathname);
    document.title='把圣诞的星光送给你';
  }
  frame(0,visualTime);
  recipient.focus();recipient.select();
};
$('share').onclick=async()=>{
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
async function init(){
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
  ready=true;syncStart();$('start-label').textContent='开启圣诞之旅';
  requestAnimationFrame(animate);
}
init().catch(e=>{console.error(e);$('error').hidden=false});

