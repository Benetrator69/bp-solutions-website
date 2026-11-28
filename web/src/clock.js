import * as THREE from 'three';
export function createDeskClock(model) {
  const face=model.getObjectByName('clock_display');
  if(!face) throw new Error('Die Tischuhr fehlt im Raummodell.');
  const canvas=document.createElement('canvas'); canvas.width=768;canvas.height=256;
  const ctx=canvas.getContext('2d');
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.flipY=false;
  face.material=new THREE.MeshBasicMaterial({map:texture,toneMapped:false});
  let previous='';
  return state=>{
    if(previous===state.clock)return;previous=state.clock;
    ctx.fillStyle='#0b1719';ctx.fillRect(0,0,768,256);
    ctx.fillStyle='#6d8a78';ctx.font='20px monospace';ctx.textAlign='center';ctx.fillText('LOCAL TIME',384,46);
    ctx.shadowColor='#9defb5';ctx.shadowBlur=12;ctx.fillStyle='#bcf4c8';ctx.font='bold 122px monospace';ctx.fillText(state.clock,384,174);ctx.shadowBlur=0;
    texture.needsUpdate=true;
  };
}
