import * as T from 'three';
export const streetHalfWidth=8.2;

export function streetOffset(street, along, acrossTown) {
  if (along <= -120 || along >= 120) return 0;
  const block = Math.floor((along + 120) / 40);
  const progress = (along + 120 - block * 40) / 40;
  const polarity = ((street / 40 + block + Number(acrossTown) + 12) % 2) ? 1 : -1;
  return polarity * (street === 0 ? 1.05 : 1.7) * Math.sin(Math.PI * progress) ** 2;
}

export function buildCityRoads(scene, material, roads) {
  for (const street of roads) for (const horizontal of [false,true]) {
    const positions = [];
    const uv = [];
    const triangles = [];
    for (let i=0;i<=150;i++) {
      const along=-150+i*2;
      const cross=street+streetOffset(street,along,horizontal);
      for (const side of [-1,1]) {
        const edge=cross+side*streetHalfWidth;
        positions.push(horizontal?along:edge,horizontal?.018:.016,horizontal?edge:along);
        uv.push((side+1)/2,i/150);
      }
      if (i) {
        const j=i*2;
        triangles.push(...(horizontal?[j-2,j-1,j,j-1,j+1,j]:[j-2,j,j-1,j-1,j,j+1]));
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.setIndex(triangles);
    geometry.computeVertexNormals();
    const road=new T.Mesh(geometry,material);
    road.receiveShadow=true;
    scene.add(road);
  }
}
