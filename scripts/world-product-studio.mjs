// Offline image studio. Uses the exact in-world models, never a separate icon set.
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {worldMeshes} from '../continuum-world-scenes.mjs';
import {shopProductFactory} from '../continuum-world-shop-products.mjs';
import {worldProductModel} from '../continuum-world-product-catalog.mjs';
import {makeCityInterior} from '../continuum-world-city-interiors.mjs';
import {makeWorldInterior} from '../continuum-world-interiors.mjs';
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(512,384);renderer.setPixelRatio(1);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.9;document.body.append(renderer.domElement);
const pmrem=new THREE.PMREMGenerator(renderer),room=new RoomEnvironment(),env=pmrem.fromScene(room,.04);room.dispose();pmrem.dispose();
const camera=new THREE.PerspectiveCamera(32,512/384,.001,100),scene=new THREE.Scene();scene.background=new THREE.Color('#f1eee6');scene.environment=env.texture;scene.environmentIntensity=.45;
scene.add(new THREE.HemisphereLight(0xfff6e7,0x8d9691,.7));
const key=new THREE.DirectionalLight(0xffefd9,2);key.position.set(1,2,2);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=key.shadow.camera.bottom=-.5;key.shadow.camera.right=key.shadow.camera.top=.5;key.shadow.camera.near=.001;key.shadow.camera.far=6;key.shadow.bias=-.0001;key.shadow.normalBias=.001;scene.add(key);const fill=new THREE.DirectionalLight(0xe6f0ff,.6);fill.position.set(-2,1,1);scene.add(fill);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(100,100),new THREE.ShadowMaterial({opacity:.2}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
const contexts=new Map();let current;
function context(language){if(!contexts.has(language)){const meshes=worldMeshes({quality:'high'});contexts.set(language,{meshes,goods:shopProductFactory(meshes,language)});}return contexts.get(language);}
window.renderShopProduct=async(item,language)=>{
 if(current)scene.remove(current);const {goods}=context(language);await goods.ready();current=new THREE.Group();scene.add(current);goods(current,worldProductModel(item,language),[0,0,0]);current.updateMatrixWorld(true);
 const bounds=new THREE.Box3().setFromObject(current),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3()),radius=Math.max(size.x,size.y,size.z),distance=radius*2.65;
 camera.aspect=512/384;camera.fov=32;ground.position.y=bounds.min.y-.0005;ground.visible=true;camera.position.set(center.x+distance*.48,center.y+distance*.38,center.z+distance);camera.lookAt(center);camera.updateProjectionMatrix();renderer.setSize(512,384);renderer.render(scene,camera);return renderer.domElement.toDataURL('image/png');
};
window.renderShopRoom=async(language,id)=>{
 if(current)scene.remove(current);const {meshes,goods}=context(language);current=language==='ja'?makeWorldInterior(id,meshes):makeCityInterior(meshes,language,id);scene.add(current);await goods.ready();ground.visible=false;renderer.setSize(960,720);camera.aspect=960/720;camera.fov=60;camera.position.set(2.6,2.25,3.7);camera.lookAt(-1.5,1.35,-2);camera.updateProjectionMatrix();renderer.render(scene,camera);return renderer.domElement.toDataURL('image/png');
};
window.studioReady=true;
