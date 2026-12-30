// Shared street-furniture footprints, in world metres. No renderer dependencies:
// navigation must reserve exactly the same footprints as the art. Yaw 0 = +Z.
export const plazaFurniture={
  'new-york':[{kind:'cafe', x:17,z:73, metal:0x27729a, shade:0xe6ac32}],
  london:[{kind:'books', x:-21.5,z:127.5,metal:0x2e5550, shade:0x316e67}],
  madrid:[
    {kind:'cafe',x:-34,z:80.6,metal:0x393d38,shade:0xe7d5ac},
    {kind:'cafe',x:-34,z:83.4,metal:0x393d38,shade:0xc68159},
  ],
  barcelona:[{kind:'produce',x:-21.6,z:21.1,metal:0x2b6262,shade:0x9b493c}],
  'sao-paulo':[{kind:'chess',x:-42,z:109,metal:0x405549}],
  lisboa:[{kind:'cafe',x:-11,z:143,metal:0x425e65,shade:0xe8ddc0}],
};

export function plazaFootprints(district) {
  return (plazaFurniture[district]||[]).map(({x,z,kind})=>{
    const counter=kind==='books'||kind==='produce';
    return {x,z,width:counter?2.96:2.06,depth:counter?.89:.91};
  });
}
