import * as THREE from 'three';
import {GLOW_MATERIALS, glowIntensity} from './glow-rules.js';
export function createLighting(scene, model, renderer, {baked = false} = {}) {
  const lamps=[];let ambient=null,sun=null;
  // Gebackenes Licht ersetzt Himmel-, Sonnen- und Lampenlicht samt Schatten; Leuchtflächen und Himmel bleiben live.
  if(!baked){
    ambient=new THREE.HemisphereLight(0xc9d8eb,0x856149,2);scene.add(ambient);
    sun=new THREE.DirectionalLight(0xffe4b6,3);sun.castShadow=true;
    sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-5,right:5,top:5,bottom:-5,near:.1,far:30});
    sun.shadow.bias=-.0004;sun.shadow.normalBias=.025;sun.shadow.radius=4;
    sun.target.position.set(0,.5,-1.5);scene.add(sun,sun.target);
    for(const [pos,power,distance] of [ [[0,1.58,-2.3],2.8,4], [[-1.05,.35,-1.35],.8,2], [[1.45,.4,-2.35],.6,2], [[1.75,1.45,-1.3],1.8,3] ]){
      const light=new THREE.PointLight(0xffba71,power,distance,2);light.position.set(...pos);scene.add(light);lamps.push({light,power});
    }
    for(const x of [-.9,.9]){
      const light=new THREE.SpotLight(0xffcb8a,.65,1.8,.95,.75,2);
      light.position.set(x,2.23,-2.49);light.target.position.set(x,1.82,-2.74);
      light.castShadow=true;light.shadow.mapSize.set(512,512);light.shadow.bias=-.001;
      scene.add(light,light.target);lamps.push({light,power:.65});
    }
  }
  const glow=new Set();model.traverse(o=>{if(o.isMesh&&GLOW_MATERIALS.has(o.material?.name))glow.add(o.material);});
  const skyDay=new THREE.Color('#a1b9c8'),skyNight=new THREE.Color('#10172f'),skyWarm=new THREE.Color('#cb9679');
  const white=new THREE.Color('#fff1db'),gold=new THREE.Color('#ffb36b');
  return state=>{
    scene.background.copy(skyNight).lerp(skyDay,state.daylight).lerp(skyWarm,state.warmth*.48);
    for(const material of glow)material.emissiveIntensity=glowIntensity(material.name,state.lamps,state);
    if(baked)return;
    const angle=(state.hour-6)/12*Math.PI;
    sun.position.set(Math.cos(angle)*9,Math.max(2,Math.sin(angle)*7),-1);
    sun.intensity=state.daylight*(2.7+state.warmth*1.3);sun.color.copy(white).lerp(gold,state.warmth);
    ambient.intensity=.32+state.daylight*1.35;
    ambient.color.set(0x7589c4).lerp(new THREE.Color(0xd5e1ed),state.daylight);
    for(const {light,power} of lamps)light.intensity=power*(.18+state.lamps*.82);
    renderer.toneMappingExposure=.86+state.daylight*.20;
  };
}
