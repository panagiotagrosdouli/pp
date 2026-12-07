import {mkdir,writeFile} from 'node:fs/promises';
import {dirname} from 'node:path';
const paths=[
  "public/models/icub/LICENSE.txt",
  "public/models/icub/README.md",
  "public/models/icub/meshes/icub_chest.dae",
  "public/models/icub/meshes/icub_head.dae",
  "public/models/icub/meshes/icub_l_ankle_1.dae",
  "public/models/icub/meshes/icub_l_arm.dae",
  "public/models/icub/meshes/icub_l_foot.dae",
  "public/models/icub/meshes/icub_l_forearm.dae",
  "public/models/icub/meshes/icub_l_hand.dae",
  "public/models/icub/meshes/icub_l_hip_1.dae",
  "public/models/icub/meshes/icub_l_hip_2.dae",
  "public/models/icub/meshes/icub_l_shank.dae",
  "public/models/icub/meshes/icub_l_shoulder_1.dae",
  "public/models/icub/meshes/icub_l_shoulder_2.dae",
  "public/models/icub/meshes/icub_l_thigh.dae",
  "public/models/icub/meshes/icub_lap_belt_1.dae",
  "public/models/icub/meshes/icub_neck_1.dae",
  "public/models/icub/meshes/icub_neck_2.dae",
  "public/models/icub/meshes/icub_r_ankle_1.dae",
  "public/models/icub/meshes/icub_r_arm.dae",
  "public/models/icub/meshes/icub_r_foot.dae",
  "public/models/icub/meshes/icub_r_forearm.dae",
  "public/models/icub/meshes/icub_r_hand.dae",
  "public/models/icub/meshes/icub_r_hip_1.dae",
  "public/models/icub/meshes/icub_r_hip_2.dae",
  "public/models/icub/meshes/icub_r_shank.dae",
  "public/models/icub/meshes/icub_r_shoulder_1.dae",
  "public/models/icub/meshes/icub_r_shoulder_2.dae",
  "public/models/icub/meshes/icub_r_thigh.dae",
  "public/models/icub/meshes/icub_root_link.dae",
  "public/models/icub/model.urdf"
];
const base='https://raw.githubusercontent.com/panagiotagrosdouli/personalportfolio/368fce705197274cb5ad117acf207c35016defd0/';
for(const path of paths){const r=await fetch(base+path);if(!r.ok)throw new Error(path+': '+r.status);await mkdir(dirname(path),{recursive:true});await writeFile(path,new Uint8Array(await r.arrayBuffer()));}
