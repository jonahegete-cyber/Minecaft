import * as THREE from "three";
import "./style.css";

const root = document.querySelector("#game");
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87c9f5);
scene.fog = new THREE.Fog(0x87c9f5, 24, 75);
const camera = new THREE.PerspectiveCamera(75, innerWidth/innerHeight, .1, 150);
camera.position.set(0, 3, 7);
const renderer = new THREE.WebGLRenderer({antialias:false});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
root.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xc9e8ff,0x64503a,2));
const sun = new THREE.DirectionalLight(0xffffff,2.2); sun.position.set(-20,35,15); sun.castShadow=true; scene.add(sun);
const mats = {
 grass:new THREE.MeshLambertMaterial({color:0x65b846}), dirt:new THREE.MeshLambertMaterial({color:0x80502e}),
 stone:new THREE.MeshLambertMaterial({color:0x888888}), wood:new THREE.MeshLambertMaterial({color:0x93602f}),
 leaves:new THREE.MeshLambertMaterial({color:0x318d3b}), sand:new THREE.MeshLambertMaterial({color:0xd9c27a}),
 water:new THREE.MeshLambertMaterial({color:0x398fd0,transparent:true,opacity:.72})
};
const names=["Gras","Erde","Stein","Holz","Blätter","Sand"];
const types=["grass","dirt","stone","wood","leaves","sand"];
const icons=["🟩","🟫","⬜","🪵","🌿","🟨"];
const blocks=new Map(), blockMeshes=new Map(), drops=[];
const key=(x,y,z)=>x+","+y+","+z;
const cube=new THREE.BoxGeometry(1,1,1);
function addBlock(x,y,z,type="grass",sync=true){
 const k=key(x,y,z); if(blocks.has(k))return;
 const mesh=new THREE.Mesh(cube,mats[type]||mats.grass); mesh.position.set(x,y,z); mesh.castShadow=true; mesh.receiveShadow=true; mesh.userData={x,y,z,type}; scene.add(mesh); blocks.set(k,type); blockMeshes.set(k,mesh);
 if(sync){} 
}
function removeBlock(x,y,z){
 const k=key(x,y,z), m=blockMeshes.get(k); if(!m)return;
 scene.remove(m); blocks.delete(k); blockMeshes.delete(k);
 const drop=new THREE.Mesh(new THREE.BoxGeometry(.24,.24,.24),mats[m.userData.type]); drop.position.set(x,y+.35,z); drop.userData={type:m.userData.type,life:0}; scene.add(drop); drops.push(drop);
}
function heightAt(x,z){return Math.floor(1.2*Math.sin(x*.22)*Math.cos(z*.18)+Math.sin(z*.31)*.7);}
for(let x=-18;x<=18;x++)for(let z=-18;z<=18;z++){
 const h=heightAt(x,z); for(let y=-2;y<=h;y++)addBlock(x,y,z,y===h?"grass":y>-2?"dirt":"stone",false);
 if((x*13+z*7)%29===0 && Math.abs(x)>2 && Math.abs(z)>2){
  for(let y=1;y<=3;y++)addBlock(x,h+y,z,"wood",false);
  for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++)for(let dy=2;dy<=4;dy++)if(Math.abs(dx)+Math.abs(dz)+(dy===4?1:0)<5)addBlock(x+dx,h+dy,z+dz,"leaves",false);
 }
}
const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshLambertMaterial({color:0x4c9c42}));floor.rotation.x=-Math.PI/2;floor.position.y=-2.6;scene.add(floor);
let yaw=0,pitch=0,locked=false,velocityY=0,onGround=false,health=10,hunger=10,selected=0;
const player={x:0,y:4,z:6};
const inventory=Object.fromEntries(types.map(t=>[t,12]));
const keys={};
const raycaster=new THREE.Raycaster();raycaster.far=6;
function renderHotbar(){
 const bar=document.querySelector("#hotbar");bar.innerHTML="";
 types.forEach((t,i)=>{const s=document.createElement("div");s.className="slot"+(i===selected?" selected":"");s.innerHTML=icons[i]+"<small>"+(inventory[t]||0)+"</small>";s.title=names[i];bar.append(s)});
 document.querySelector("#health").textContent="♥ ".repeat(health)+"♡ ".repeat(10-health);
 document.querySelector("#hunger").textContent="● ".repeat(hunger)+"○ ".repeat(10-hunger);
}
renderHotbar();
const animalMat=new THREE.MeshLambertMaterial({color:0xf0eee0}),faceMat=new THREE.MeshLambertMaterial({color:0x252525});
const animals=[];
function makeAnimal(x,z){
 const group=new THREE.Group();const body=new THREE.Mesh(new THREE.BoxGeometry(.85,.55,.48),animalMat);body.position.y=.65;group.add(body);
 const head=new THREE.Mesh(new THREE.BoxGeometry(.42,.42,.42),animalMat);head.position.set(.48,.88,0);group.add(head);
 for(const side of [-1,1]){const eye=new THREE.Mesh(new THREE.BoxGeometry(.055,.07,.04),faceMat);eye.position.set(.68,.95,side*.12);group.add(eye)}
 for(let i=0;i<4;i++){const leg=new THREE.Mesh(new THREE.BoxGeometry(.14,.42,.14),animalMat);leg.position.set(i<2?-.25:.28,.25,i%2?-.15:.15);group.add(leg)}
 group.position.set(x,heightAt(Math.round(x),Math.round(z))+.5,z);scene.add(group);animals.push({group,phase:Math.random()*6});
}
makeAnimal(4,3);makeAnimal(-7,-5);makeAnimal(10,-8);
const playerMeshes=new Map();
let socket;
function connect(){
 try{socket=new WebSocket("ws://localhost:3001");socket.onopen=()=>document.querySelector("#onlineStatus").textContent="Mehrspieler-Server verbunden";
 socket.onclose=()=>document.querySelector("#onlineStatus").textContent="Offline – lokales Spiel läuft";
 socket.onerror=()=>{};socket.onmessage=e=>{const m=JSON.parse(e.data);if(m.type==="welcome"){socket.playerId=m.id;for(const id of m.players||[])makeRemote(id)}
 if(m.type==="join")makeRemote(m.id);if(m.type==="leave"){scene.remove(playerMeshes.get(m.id));playerMeshes.delete(m.id)}
 if(m.type==="move"){const p=playerMeshes.get(m.id);if(p)p.position.set(m.x,m.y,m.z)}
 if(m.type==="chat")console.info("Chat",m.id,m.text);};}catch{}
}
function makeRemote(id){if(playerMeshes.has(id))return;const p=new THREE.Mesh(new THREE.BoxGeometry(.7,1.8,.7),new THREE.MeshLambertMaterial({color:0x5c82d6}));scene.add(p);playerMeshes.set(id,p)}
connect();
function setPointer(){renderer.domElement.requestPointerLock?.()}
renderer.domElement.addEventListener("click",()=>{if(!document.querySelector("#menu").classList.contains("hidden"))return;setPointer()});
document.addEventListener("pointerlockchange",()=>locked=document.pointerLockElement===renderer.domElement);
document.addEventListener("mousemove",e=>{if(!locked)return;yaw-=e.movementX*.002;pitch-=e.movementY*.002;pitch=Math.max(-1.45,Math.min(1.45,pitch));});
document.addEventListener("keydown",e=>{keys[e.code]=true;if(e.code==="Escape"){document.exitPointerLock?.();document.querySelector("#menu").classList.toggle("hidden")}
 if(e.code==="KeyE"){document.exitPointerLock?.();document.querySelector("#inventory").classList.toggle("hidden");fillInventory()}
 if(e.code.startsWith("Digit")){const n=Number(e.code.slice(5))-1;if(n>=0&&n<6){selected=n;renderHotbar()}}
});
document.addEventListener("keyup",e=>keys[e.code]=false);
document.addEventListener("contextmenu",e=>e.preventDefault());
renderer.domElement.addEventListener("mousedown",e=>{
 if(!locked)return;camera.updateMatrixWorld();raycaster.setFromCamera(new THREE.Vector2(0,0),camera);
 const hits=raycaster.intersectObjects([...blockMeshes.values()]);
 if(!hits.length)return;const hit=hits[0],p=hit.object.position;
 if(e.button===0)removeBlock(p.x,p.y,p.z);
 if(e.button===2){const n=hit.face.normal;const x=p.x+n.x,y=p.y+n.y,z=p.z+n.z;const t=types[selected];if(inventory[t]>0&&!blocks.has(key(x,y,z))){addBlock(x,y,z,t);inventory[t]--;renderHotbar()}}
});
function fillInventory(){const grid=document.querySelector("#inventoryGrid");grid.innerHTML="";types.forEach((t,i)=>{const d=document.createElement("div");d.className="invslot";d.textContent=icons[i]+" "+(inventory[t]||0);grid.append(d)})}
function hidePanels(){document.querySelector("#menu").classList.add("hidden");document.querySelector("#inventory").classList.add("hidden")}
document.querySelector("#menuButton").onclick=()=>{document.exitPointerLock?.();document.querySelector("#menu").classList.remove("hidden")};
document.querySelector("#resume").onclick=()=>{hidePanels();setPointer()};
document.querySelector("#closeMenu").onclick=hidePanels;
document.querySelector("#inventoryButton").onclick=()=>{document.querySelector("#menu").classList.add("hidden");document.querySelector("#inventory").classList.remove("hidden");fillInventory()};
document.querySelector("#closeInventory").onclick=()=>{document.querySelector("#inventory").classList.add("hidden");setPointer()};
document.querySelector("#playerName").addEventListener("change",e=>{const v=e.target.value.trim().slice(0,16);e.target.value=v||"Spieler"});
function update(dt){
 const forward=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw)),right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
 const move=new THREE.Vector3();if(keys.KeyW)move.add(forward);if(keys.KeyS)move.sub(forward);if(keys.KeyD)move.add(right);if(keys.KeyA)move.sub(right);if(move.lengthSq())move.normalize().multiplyScalar(6*dt);
 player.x+=move.x;player.z+=move.z;
 velocityY-=18*dt;player.y+=velocityY*dt;
 const ground=heightAt(Math.round(player.x),Math.round(player.z))+1.9;
 if(player.y<ground){player.y=ground;velocityY=0;onGround=true}else onGround=false;
 if(keys.Space&&onGround){velocityY=7;onGround=false}
 camera.position.set(player.x,player.y,player.z);camera.rotation.order="YXZ";camera.rotation.y=yaw;camera.rotation.x=pitch;
 for(const d of [...drops]){d.userData.life+=dt;d.rotation.y+=dt*2;d.position.y+=Math.sin(d.userData.life*4)*dt*.15;if(d.position.distanceTo(camera.position)<1.4){inventory[d.userData.type]=(inventory[d.userData.type]||0)+1;scene.remove(d);drops.splice(drops.indexOf(d),1);renderHotbar()}}
 animals.forEach(a=>{a.phase+=dt;a.group.position.x+=Math.sin(a.phase*.7)*dt*.45;a.group.rotation.y=Math.sin(a.phase*.7)*.4});
 if(socket?.readyState===WebSocket.OPEN&&Math.random()<.08)socket.send(JSON.stringify({type:"move",x:player.x,y:player.y,z:player.z}));
}
let last=performance.now();function loop(now){const dt=Math.min((now-last)/1000,.04);last=now;update(dt);renderer.render(scene,camera);requestAnimationFrame(loop)}requestAnimationFrame(loop);
addEventListener("resize",()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
document.querySelector("#status").textContent="Überlebensmodus · Welt 37×37";
