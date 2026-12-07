// Official DUTH facilities and departmental wiki distinguish the ground floor,
// first and second floors. Heights and spacing below are illustrative, not survey data.
export const ECE_ELEVATION={height:9,floorBands:[3,6] as const,windowCenters:[1.65,4.65,7.65] as const};
// Convert the exterior normal of an x/east,y/north ring to x/east,z/south.
// For a clockwise ring, exterior is left in map coordinates, hence right in scene coordinates.
export function facadeOutwardNormal(tx:number,tz:number,clockwise:boolean){
 const sign=clockwise?1:-1;
 return {x:sign*tz,z:-sign*tx};
}

// Reviewed OSM outline (way 468190902), in the source projection before
// the illustrative courtyard translation. These anchors identify the existing
// reconstruction's inner and outer connector edges, not surveyed bridge corners.
export const ECE_CONNECTOR_ANCHORS=[[-28.596,-2.994],[-14.512,-46.465],[-44.651,30.579],[-18.108,-53.211]] as const;
export function matchConnectorAnchors(points:readonly {x:number;y:number}[],tolerance=.25){
 const indices=ECE_CONNECTOR_ANCHORS.map(([x,y])=>{
  let best=-1,d=tolerance;
  points.forEach((p,i)=>{const n=Math.hypot(p.x-x,p.y-y);if(n<d){best=i;d=n;}});
  return best;
 });
 if(indices.some(i=>i<0)||new Set(indices).size!==4)return null;
 return indices as [number,number,number,number];
}
