import {types,createLab,simulate} from './engine.mjs';

const $ = id => document.getElementById(id);
const stage=$('stage'), world=$('world'), hint=$('hint'), packet=$('packet');
let lab=createLab(), selected=3, linkMode=false, linkStart=null;
let angle=-10, tilt=48, scale=1, drag=null;
let iterator=null, timer=null, request=0, playing=false, active=null, frame=0;
const el=(tag,value)=>Object.assign(document.createElement(tag),{textContent:value});
const name=node=>node?`${types[node.type][0]} #${node.id}`:'';
const get=id=>lab.nodes.find(node=>node.id===id);
const editable=()=>!iterator;
const say=message=>{hint.textContent=message;};

for(const [type,[label]] of Object.entries(types)) $('component').append(new Option(label,type));

function camera(){
  scale=Math.min((stage.clientWidth-22)/1050,(stage.clientHeight-46)/850,1.25);
  world.style.transform=`scale(${scale}) rotateX(${tilt}deg) rotateZ(${angle}deg)`;
  world.style.setProperty('--height',tilt?'23px':'0px');
  world.style.setProperty('--faces',tilt?'block':'none');
}
function position(x,y){
  const rect=stage.getBoundingClientRect();
  const a=angle*Math.PI/180;
  const sx=(x-rect.left-rect.width/2)/scale;
  const sy=(y-rect.top-rect.height/2)/scale/Math.cos(tilt*Math.PI/180);
  return [480+sx*Math.cos(a)+sy*Math.sin(a),310-sx*Math.sin(a)+sy*Math.cos(a)];
}
function place(node,x,y){
  node.x=Math.max(58,Math.min(902,x));
  node.y=Math.max(38,Math.min(582,y));
}
function renderEdges(){
  $('edges').replaceChildren();
  for(const [from,to] of lab.edges){
    const a=get(from),b=get(to);
    const path=document.createElementNS('http://www.w3.org/2000/svg','path');
    const distance=Math.hypot(b.x-a.x,b.y-a.y)||1;
    const trim=Math.min(66,distance/3)/distance;
    path.setAttribute('d',`M ${a.x} ${a.y} L ${b.x-(b.x-a.x)*trim} ${b.y-(b.y-a.y)*trim}`);
    path.setAttribute('marker-end','url(#arrow)');
    path.classList.add('wire');
    if(active && ((active.from===from && active.to===to)||(active.from===to && active.to===from))) path.classList.add('active');
    $('edges').append(path);
  }
}
function render(){
  $('nodes').replaceChildren();
  for(const node of lab.nodes){
    const [label,icon,color]=types[node.type];
    const button=el('button','');
    button.type='button';
    button.className='node';
    button.classList.toggle('selected',node.id===(linkStart??selected));
    button.classList.toggle('offline',!node.up);
    button.classList.toggle('active',active?.to===node.id);
    button.setAttribute('aria-label',`${name(node)} · ${node.up?'Online':'Offline'}`);
    button.style.cssText=`left:${node.x}px;top:${node.y}px;--accent:${color}`;
    button.append(el('span',icon),el('strong',label),el('small',`#${node.id} · ${node.up?'Online':'Offline'}`));
    button.onclick=()=>selectNode(node);
    button.onpointerdown=event=>{
      if(!editable() || linkMode || event.button!==0) return;
      const [x,y]=position(event.clientX,event.clientY);
      drag={node,button,x,y,fromX:node.x,fromY:node.y,moved:false};
      button.setPointerCapture(event.pointerId);
    };
    button.onpointermove=event=>{
      if(drag?.button!==button) return;
      const [x,y]=position(event.clientX,event.clientY);
      if(!drag.moved && Math.hypot(x-drag.x,y-drag.y)<6) return;
      drag.moved=true;
      place(node,drag.fromX+x-drag.x,drag.fromY+y-drag.y);
      button.style.left=`${node.x}px`;
      button.style.top=`${node.y}px`;
      renderEdges();
    };
    button.onpointerup=()=>{
      if(drag?.button===button && drag.moved) say(`Moved ${name(node)}.`);
      drag=null;
    };
    button.onpointercancel=()=>{drag=null;};
    $('nodes').append(button);
  }
  renderEdges();
  inspect();
  for(const id of ['link','add','component','scenario']) $(id).disabled=!editable();
  $('run').textContent=playing?'Pause':iterator?'Resume':'Run Simulation';
  $('step').disabled=playing;
}
function selectNode(node){
  selected=node.id;
  if(linkMode && editable()){
    if(linkStart===null){
      linkStart=node.id;
      say('Select a target node to create a directed link.');
    }else{
      if(linkStart===node.id) say('Pick a different target node.');
      else if(lab.edges.some(([a,b])=>a===linkStart && b===node.id)) say('That connection already exists.');
      else{
        lab.edges.push([linkStart,node.id]);
        say(`Connected ${name(get(linkStart))} to ${name(node)}.`);
      }
      linkStart=null;
    }
  }
  render();
}
function inspect(){
  const box=$('inspector');
  box.replaceChildren();
  const node=get(selected);
  $('nodeTitle').textContent=name(node)||'Component Inspector';
  if(!node){box.append(el('p','Select a node on the canvas.'));return;}
  box.append(el('p',types[node.type][3]),el('p',node.up?'Status · Online':'Status · Offline'));
  const edges=el('div','');
  edges.className='edge-list';
  for(const [from,to] of lab.edges.filter(pair=>pair.includes(node.id))){
    const remove=el('button',`Remove ${from} → ${to}`);
    remove.disabled=!editable();
    remove.onclick=()=>{lab.edges=lab.edges.filter(([a,b])=>a!==from||b!==to);render();};
    edges.append(remove);
  }
  const actions=el('div','');
  actions.className='node-actions';
  const toggle=el('button',node.up?'Simulate Failure':'Restore Node');
  toggle.disabled=!editable();
  toggle.onclick=()=>{node.up=!node.up;say(`${name(node)} · ${node.up?'Restored':'Taken offline'}`);render();};
  const remove=el('button','Delete Node');
  remove.disabled=!editable();
  remove.onclick=()=>{
    lab.nodes=lab.nodes.filter(n=>n!==node);
    lab.edges=lab.edges.filter(pair=>!pair.includes(node.id));
    if(linkStart===node.id) linkStart=null;
    selected=null;
    render();
  };
  actions.append(toggle,remove);
  box.append(edges,actions);
}
function add(x=480,y=310){
  const node={id:lab.next++,type:$('component').value,x,y,up:true};
  place(node,x,y);
  lab.nodes.push(node);
  selected=node.id;
  render();
}
function animate(event){
  cancelAnimationFrame(frame);
  const from=get(event.from),to=get(event.to);
  if(!from||!to||from===to){packet.setAttribute('visibility','hidden');return;}
  const begin=performance.now();
  packet.setAttribute('visibility','visible');
  function tick(now){
    const progress=Math.min(1,(now-begin)/480);
    packet.setAttribute('cx',from.x+(to.x-from.x)*progress);
    packet.setAttribute('cy',from.y+(to.y-from.y)*progress);
    if(progress<1) frame=requestAnimationFrame(tick);
  }
  frame=requestAnimationFrame(tick);
}
function start(){
  if(iterator)return;
  $('log').replaceChildren();
  $('summary').textContent='Processing request...';
  linkMode=false;
  linkStart=null;
  $('link').setAttribute('aria-pressed','false');
  iterator=simulate(lab,$('scenario').value,`order-${++request}`);
}
function advance(){
  start();
  const next=iterator.next();
  if(next.done){
    playing=false;
    iterator=null;
    say('Simulation complete.');
    render();
    return;
  }
  active=next.value;
  const item=el('li',`+${active.ms} ms · ${active.message}`);
  if(active.status==='error'||active.status==='warning') item.className='fail';
  $('log').append(item);
  $('log').scrollTop=$('log').scrollHeight;
  if(active.status==='ok'||active.status==='error') $('summary').textContent=active.message;
  say(active.to?`${name(get(active.to))} · ${active.time} ms simulated clock`:'Simulation state updated');
  render();
  animate(active);
  if(playing) timer=setTimeout(advance,710);
}
function stop(){
  clearTimeout(timer);
  cancelAnimationFrame(frame);
  playing=false;
  iterator=null;
  active=null;
  packet.setAttribute('visibility','hidden');
  $('log').replaceChildren();
  $('summary').textContent='No request run yet';
  say('Ready to run simulation');
  render();
}
$('run').onclick=()=>{
  if(playing){playing=false;clearTimeout(timer);render();return;}
  playing=true;
  advance();
};
$('step').onclick=advance;
$('clear').onclick=stop;
$('reset').onclick=()=>{lab=createLab();selected=3;linkStart=null;stop();};
$('view').onclick=()=>{
  tilt=tilt?0:48;
  angle=tilt?-10:0;
  $('view').textContent=tilt?'3D':'2D';
  $('view').setAttribute('aria-pressed',Boolean(tilt));
  camera();
};
$('rotate').onclick=()=>{angle=angle>=20?-20:angle+10;camera();};
$('link').onclick=()=>{
  linkMode=!linkMode;
  linkStart=null;
  $('link').setAttribute('aria-pressed',linkMode);
  say(linkMode?'Select source node, then target node.':'Exited connect mode.');
  render();
};
$('add').onclick=()=>add();
$('add').draggable=true;
$('add').ondragstart=event=>{
  if(!editable()){event.preventDefault();return;}
  event.dataTransfer.setData('application/x-lab-component',$('component').value);
};
stage.ondragover=event=>{
  if(editable() && event.dataTransfer.types.includes('application/x-lab-component')) event.preventDefault();
};
stage.ondrop=event=>{
  if(!editable() || !event.dataTransfer.getData('application/x-lab-component')) return;
  event.preventDefault();
  add(...position(event.clientX,event.clientY));
};
new ResizeObserver(camera).observe(stage);
// Apply context-aware scenario from parent Studio lesson (?scenario=read|order|retry&hint=...)
const params = new URLSearchParams(window.location.search);
const presetScenario = params.get('scenario');
if (presetScenario && ['read', 'order', 'retry'].includes(presetScenario)) {
  $('scenario').value = presetScenario;
}
const presetHint = params.get('hint');
if (presetHint) say(presetHint);
camera();
render();
