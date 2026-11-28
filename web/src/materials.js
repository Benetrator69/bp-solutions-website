import {isRemovedObject} from './removed-objects.js';
import * as THREE from 'three';
import {prepareBackWall} from './back-wall-materials.js';
import {prepareDesk} from './desk-materials.js';
import {prepareSide} from './side-materials.js';
function woodTexture() {
  const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d');
  x.fillStyle='#947053';x.fillRect(0,0,512,512);
  for(let row=0;row<12;row++){
    const y=row*43;x.fillStyle=row%3===0?'#a08060':row%3===1?'#997552':'#896649';x.fillRect(0,y,512,42);
    x.fillStyle='#503c2d';x.fillRect(0,y,512,1);x.fillRect((row%3)*170,y,2,43);
    for(let j=0;j<9;j++){x.strokeStyle='rgba(51,31,19,.12)';x.beginPath();x.moveTo(0,y+3+j*4);x.bezierCurveTo(120,y+j*4,300,y+j*4+8,512,y+3+j*4);x.stroke();}
  }
  const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(3,3);return texture;
}
export function prepareMaterials(model) {
  const floorMap=woodTexture();
  prepareBackWall(model);
  prepareDesk(model);
  prepareSide(model);
  model.traverse(o=>{
    if(isRemovedObject(o.name)){o.visible=false;return;}
    if(!o.isMesh)return;
    o.castShadow=true;o.receiveShadow=true;
    if(o.name==='floor'){o.material=new THREE.MeshStandardMaterial({map:floorMap,roughness:.85});}
    // Distant landscape must not consume room shadow-map precision.
    if(/^(alps|lake|pine|shore|valley|star|peninsula)/.test(o.name)){o.castShadow=false;}
    if(o.material?.name==='term_text')o.material.emissiveIntensity=.9;
    if(o.material?.name?.endsWith('_glow'))o.material.emissiveIntensity=.65;
  });
}
