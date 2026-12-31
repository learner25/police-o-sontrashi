// Local to the two Dhaka maps. Keep the game's solids, team starts and traffic physics.
import * as T from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buckets, level, put, seeded, solid, __set_LIMPACT, __set_LROUND } from './builder.js';
import { vehicles } from '../physics/vehicles.js';
import { panes } from '../physics/glass.js';
import cabUrl from './mirpur.glb?url';
import tinUrl from './bosti.png';
import roadUrl from './mirpur.png';

const finishes = new Map();
function panel(url, rect, span, metal = 0, roughness = .81) {
  const key = [url,...rect,...span,metal,roughness].join('|');
  if (finishes.has(key)) return finishes.get(key);
  const [x,y,w,h] = rect;
  const canvas = document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle='#826959'; ctx.fillRect(0,0,w,h);
  const map = new T.CanvasTexture(canvas);
  map.wrapS=map.wrapT=T.MirroredRepeatWrapping;
  map.repeat.set(1/span[0],1/span[1]);
  map.colorSpace=T.SRGBColorSpace; map.anisotropy=8;
  const img = new Image();
  img.onload=()=>{ctx.drawImage(img,x,y,w,h,0,0,w,h);map.needsUpdate=true};
  img.src=url;
  const mat = new T.MeshStandardMaterial({map,roughness,metalness:metal,side:T.DoubleSide});
  if(url===roadUrl && w>100)map.wrapT=T.RepeatWrapping;
  finishes.set(key,mat);
  return mat;
}
function transfer(old,mat) {
  const geos=buckets.get(old);
  if(!geos)return;
  buckets.delete(old);
  buckets.set(mat,(buckets.get(mat)||[]).concat(geos));
}
const iron=new T.MeshStandardMaterial({color:0x4a4038,metalness:.52,roughness:.62});
const bamboo=new T.MeshStandardMaterial({color:0x926a44,roughness:.91});
const curb=new T.MeshStandardMaterial({color:0xb9b2a4,roughness:.87});
function beam(a,b,r,mat){
  const v=b.clone().sub(a);
  const g=new T.CylinderGeometry(r,r,v.length(),6);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()));
  const p=a.clone().lerp(b,.5);
  put(g,mat,p.x,p.y,p.z);
}
const point=(...args)=>new T.Vector3(...args);
function settlement(M){
  const R=seeded(281);
  const roofs=[[482,467,144,51],[875,784,94,56],[659,467,100,49]].map(rect=>panel(tinUrl,rect,[2.1,2],.28,.53));
  const walls=[[470,592,128,100],[817,647,168,78],[516,596,136,98],[292,308,57,42],[875,653,127,85]];
  // A corrugated surface with the original roof pitch and overhang.
  for(const mat of [M.roofTin,...M.tins]){
    const batch=buckets.get(mat)||[];
    const keep=[];
    for(const g of batch){
      const p=g.parameters;
      if(!p || p.height!==.05 || p.width<2){keep.push(g);continue}
      g.computeBoundingBox();
      const c=g.boundingBox.getCenter(point());
      const n=g.attributes.normal;
      const tilt=Math.atan2(n.getZ(8),n.getY(8));
      const nx=4*Math.round(p.width/.17);
      const sheet=new T.PlaneGeometry(p.width,p.depth,nx,1);
      const pos=sheet.attributes.position,uv=sheet.attributes.uv;
      for(let k=0;k<pos.count;k++){
        pos.setZ(k,.026+.019*Math.sin((k%(nx+1))*Math.PI/2));
        uv.setXY(k,uv.getX(k)*p.width,uv.getY(k)*p.depth);
      }
      sheet.computeVertexNormals();
      put(sheet,roofs[Math.floor(R()*3)],c.x,c.y,c.z,tilt-Math.PI/2);
      for(const side of [-1,1]){
        put(new T.BoxGeometry(p.width,.092,.071),bamboo,c.x,c.y-.046-side*p.depth*.5*Math.sin(tilt),c.z+side*p.depth*.5*Math.cos(tilt));
      }
      g.dispose();
    }
    if(keep.length)buckets.set(mat,keep);else buckets.delete(mat);
  }
  M.tins.forEach((m,i)=>transfer(m,panel(tinUrl,walls[i],[2.4,2.9],.15)));
  transfer(M.brick,panel(tinUrl,[1327,491,115,64],[1.55,.85]));
  transfer(M.chatai,panel(tinUrl,[290,307,57,45],[1,1]));
  M.tarps.forEach((m,i)=>{
    for(const g of buckets.get(m)||[]){
      const p=g.parameters;
      if(!p)continue;
      // Keep the existing cloth footprint while adding shallow ripples.
      const src=g.attributes.position, a=point().fromBufferAttribute(src,0);
      const dx=point().fromBufferAttribute(src,1).sub(a),dy=point().fromBufferAttribute(src,2).sub(a);
      const t=new T.PlaneGeometry(p.width,p.height,16,12);
      const v=t.attributes.position,uv=t.attributes.uv;
      for(let k=0;k<v.count;k++){
        const q=a.clone().addScaledVector(dx,uv.getX(k)).addScaledVector(dy,1-uv.getY(k));
        v.setXYZ(k,q.x,q.y+.02+.026*Math.sin(uv.getX(k)*29+uv.getY(k)*6),q.z);
      }
      t.computeVertexNormals();g.copy(t);
    }
    if(i<2)transfer(m,panel(tinUrl,i?[485,775,75,41]:[897,538,91,30],[1,1],.04,.66));
  });
}
let wetRoad;
function crossing(M){
  transfer(M.concrete,panel(roadUrl,[366,35,46,47],[2.1,2.4]));
  const facade=panel(roadUrl,[845,371,161,177],[3.35,3.2]);
  M.facades.forEach(m=>transfer(m,facade));
  const wet=wetRoad ||= M.asphalt.clone();wet.roughness=.32;wet.metalness=.18;wet.color.setHex(0xe7dfd8);
  transfer(M.asphalt,wet);
  for(const s of [-1,1]){
    for(let i=-10;i<10;i++){
      if(i>=-4 && i<4)continue; // leave the central Bengali sign legible
      const a=i*1.01,b=a+1.01,z=1.24*s;
      for(const [y,Y] of [[5.79,6.58],[6.58,5.79]])beam(point(a,y,z),point(b,Y,z),.045,iron);
      put(new T.BoxGeometry(.07,.88,.07),iron,a,6.2,z);
    }
    put(new T.BoxGeometry(20.35,.08,.085),iron,0,6.64,1.24*s);
    for(let k=0;k<10;k++)put(new T.BoxGeometry(.46,.68,.93),k%2?curb:iron,0,.35,(10.5+k)*s);
    for(const [lo,hi] of [[18,36],[3,13],[-12,-4],[-36,-21]]){
      for(let z=lo+1.6;z<hi-1;z+=3.2){
        put(new T.BoxGeometry(1.16,.072,3.08),iron,-9.42*s,2.79,z*s,0,0,-.19*s);
        for(let y=3.2;y<9;y+=3.2){
          put(new T.BoxGeometry(.31,.11,3.18),curb,-9.87*s,y+.07,z*s);
          for(let j=-2;j<=2;j++)put(new T.BoxGeometry(.045,2,.035),iron,-9.967*s,y+1.54,z*s+j*.38);
        }
      }
    }
  }
}
let traffic;
function replaceTraffic(){
  if(!traffic)traffic=new GLTFLoader().loadAsync(cabUrl).catch(e=>{traffic=null;console.warn('Mirpur models unavailable',e);return null});
  const pending=vehicles.slice();
  traffic.then(asset=>{
    if(!asset)return;
    for(const v of pending){
      if(v.g.parent!==level||!vehicles.includes(v))continue;
      const original=asset.scene.getObjectByName(v.kind);
      if(!original)continue;
      const obj=original.clone();
      obj.rotation.y=Math.PI;
      obj.updateMatrixWorld(true);
      const bounds=new T.Box3().setFromObject(obj,true);
      const size=bounds.getSize(point()),center=bounds.getCenter(point());
      if(Math.min(size.x,size.y,size.z)<=0)continue;
      obj.scale.set(v.w/size.x,v.h/size.y,v.d/size.z);
      obj.position.set(-center.x,-bounds.min.y,-center.z).multiply(obj.scale);
      obj.updateMatrixWorld(true);
      const glass=new Set(panes.filter(p=>p.m.parent===v.g).map(p=>p.m));
      for(const c of [...v.g.children])if(c.isMesh&&!glass.has(c)){v.g.remove(c);c.geometry.dispose()}
      obj.traverse(c=>{
        if(!c.isMesh)return;
        const mesh=new T.Mesh(c.geometry.clone().applyMatrix4(c.matrixWorld),c.material);
        mesh.castShadow=mesh.receiveShadow=true;v.g.add(mesh);
      });
      v.g.updateMatrixWorld(true);v.hitList=v.g.children.slice();
    }
  });
}
export function dressDhaka(id,M){
  if(id==='slum')settlement(M);else crossing(M);
  applyRender(); addFuel(id);
  replaceTraffic();
}




import { OIL, addOilDrum, drumMatrix, oilHit, oilRound } from './depot/oil.js';
import { depotMats } from './depot/map.js';

function addFuel(id) {
  const D = depotMats();
  const positions = id === 'slum' ? [[1.25,20],[-1.25,-20],[-5.1,4],[5.1,-4]] :
    [[3.4,20],[-3.4,-20]];
  const n = positions.length;
  OIL.drumIM = new T.InstancedMesh(new T.CylinderGeometry(.30,.30,.92,24),D.drum,n);
  OIL.stumpIM = new T.InstancedMesh(new T.CylinderGeometry(.34,.30,.42,12,1,true),D.stump,n);
  for(const mesh of [OIL.drumIM,OIL.stumpIM]){
    mesh.frustumCulled=false;
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    level.add(mesh);
  }
  positions.forEach(([x,z],inst)=>{
    const d=addOilDrum('drum',x,z,solid(x,z,.64,.64,.92,0,'c-drum'),{inst,col:new T.Color(0xf63719)});
    d.K={...d.K,hp:45,big:.62};
    d.hp=d.K.hp;
    OIL.drumIM.setColorAt(inst,d.col);
    drumMatrix(d,true);
  });
  OIL.drumIM.instanceColor.needsUpdate=true;
  __set_LIMPACT(oilHit);
  __set_LROUND(oilRound);
}

import { BLX, hollyBoom } from './depot/oil.js';

// Optional visual preview only. No damage or simulation changes during gameplay.
const showBlast = new URLSearchParams(location.search).get('blast') === '1';
export function demoCamera(id, normal) {
  if (!['street','slum'].includes(id) || !showBlast) return normal;
  let next;
  return t=>{
    const target = new T.Vector3(id==='street'?3.4:1.25,.55,20);
    const eye = new T.Vector3(id==='street'?4.2:.25,2.05,34);
    next ??= t+.09;
    if(t>=next){
      next=t+.48;
      hollyBoom(target,.62);
    }
    return [eye,target.setY(3.2)];
  };
}



// Use the 8x8 RGBA EmberGen export when present. Keep the installed effect
// available during loading or if a render is missing.
const renders=import.meta.glob('./DhakaBurst_render_all.png',{eager:true,import:'default'});
let requested=false;
function applyRender(){
  const src=renders['./DhakaBurst_render_all.png'];
  if(!src || requested)return;
  requested=true;
  new T.TextureLoader().load(src,atlas=>{
    if(atlas.image.width!==atlas.image.height || atlas.image.width%8)return;
    for(const {t,t2} of BLX.fb)for(const frame of [t,t2]){
      frame.source=atlas.source;
      frame.needsUpdate=true;
    }
  });
}
