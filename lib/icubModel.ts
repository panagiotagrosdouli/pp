import * as THREE from "three";
import { ColladaLoader } from "three/addons/loaders/ColladaLoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { STLLoader } from "three/addons/loaders/STLLoader.js";

export type RobotJoint = {
  name: string;
  node: THREE.Object3D;
  axis: THREE.Vector3;
  lower: number;
  upper: number;
};
export type RobotRig = { root: THREE.Group; joints: Map<string, RobotJoint> };
export type ICubJoint = RobotJoint;
export type ICubRig = RobotRig;

function vector(value: string | null, fallback = [0, 0, 0]) {
  if (!value) return fallback;
  const parsed = value.trim().split(/\s+/).map(Number);
  return parsed.length === 3 && parsed.every(Number.isFinite) ? parsed : fallback;
}
function applyOrigin(object: THREE.Object3D, origin: Element | null) {
  if (!origin) return;
  const [x, y, z] = vector(origin.getAttribute("xyz"));
  const [roll, pitch, yaw] = vector(origin.getAttribute("rpy"));
  object.position.set(x, y, z);
  object.quaternion.setFromEuler(new THREE.Euler(roll, pitch, yaw, "ZYX"));
}
function linkMaterial(visual: Element, materials: Map<string, Element>) {
  const local = visual.querySelector("material");
  const name = local?.getAttribute("name");
  const definition = local?.querySelector("color") ?? (name ? materials.get(name)?.querySelector("color") : null);
  const rgba = definition?.getAttribute("rgba");
  if (!rgba) return null;
  const values = rgba.trim().split(/\s+/).map(Number);
  if (values.length < 3 || !values.slice(0, 3).every(Number.isFinite)) return null;
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(values[0], values[1], values[2]),
    transparent: (values[3] ?? 1) < 1,
    opacity: values[3] ?? 1,
    metalness: 0.28,
    roughness: 0.52,
  });
}
function meshUrl(basePath: string, model: "icub" | "turtlebot3", filename: string) {
  const normalized = filename;
  const relative = model === "icub"
    ? normalized.split("/").pop() ?? normalized
    : normalized.includes("meshes/")
      ? normalized.slice(normalized.lastIndexOf("meshes/") + "meshes/".length)
      : normalized.split("/").pop() ?? normalized;
  return model === "turtlebot3"
    ? basePath + "/models/turtlebot3/meshes/meshes/" + relative
    : basePath + "/models/icub/meshes/" + (relative.endsWith(".glb") ? "glb/" : "") + relative;
}
async function loadUrdfRobot(basePath: string, model: "icub" | "turtlebot3", label: string): Promise<RobotRig> {
  const response = await fetch(basePath + "/models/" + model + "/model.urdf");
  if (!response.ok) throw new Error("Unable to load the locally bundled " + label + " URDF");
  const source = await response.text();
  const document = new DOMParser().parseFromString(source, "application/xml");
  if (document.querySelector("parsererror")) throw new Error("The " + label + " URDF could not be parsed");

  const root = new THREE.Group();
  root.name = label;
  root.rotation.x = -Math.PI / 2;
  const links = new Map<string, THREE.Group>();
  const materials = new Map<string, Element>();
  const robot = document.documentElement;
  for (const element of Array.from(robot.children)) {
    if (element.tagName === "material") {
      const name = element.getAttribute("name");
      if (name) materials.set(name, element);
    }
  }

  const collada = new ColladaLoader();
  const gltf = new GLTFLoader();
  const stl = new STLLoader();
  const pending: Promise<void>[] = [];
  const optimizedMeshes=new Set<string>();
  if(model==="turtlebot3"){
    try{
      const manifest=await fetch(basePath+"/models/turtlebot3/meshes/meshes/optimized-meshes.json");
      if(manifest.ok){const entries:unknown=await manifest.json();if(Array.isArray(entries))for(const entry of entries)if(typeof entry==="string")optimizedMeshes.add(entry);}
    }catch{ /* Source STL remains available on every deployment. */ }
  }
  for (const link of Array.from(document.querySelectorAll("link"))) {
    const name = link.getAttribute("name");
    if (!name) continue;
    const linkGroup = new THREE.Group();
    linkGroup.name = name;
    links.set(name, linkGroup);

    for (const visual of Array.from(link.querySelectorAll(":scope > visual"))) {
      const mesh = visual.querySelector("geometry mesh");
      const sourcePath = mesh?.getAttribute("filename");
      if (!mesh || !sourcePath) continue;
      const visualGroup = new THREE.Group();
      visualGroup.name = name + " visual";
      applyOrigin(visualGroup, visual.querySelector("origin"));
      const [sx, sy, sz] = vector(mesh.getAttribute("scale"), [1, 1, 1]);
      visualGroup.scale.set(sx, sy, sz);
      linkGroup.add(visualGroup);
      const sourceExtension = sourcePath.split(".").pop()?.toLowerCase();
      const convertedModel = model === "icub" && sourceExtension === "dae";
      const path = convertedModel ? sourcePath.replace(/\.dae$/i, ".glb") : sourcePath;
      const url = meshUrl(basePath, model, path);
      const material = linkMaterial(visual, materials) ?? new THREE.MeshStandardMaterial({ color: 0x87939b, metalness: 0.28, roughness: 0.56 });
      const extension = convertedModel ? "glb" : sourceExtension;
      if (extension === "stl") {
        const loadOriginal=()=>stl.loadAsync(url).then((geometry)=>{
          if (!geometry.getAttribute("normal")) geometry.computeVertexNormals();
          const object = new THREE.Mesh(geometry, material);
          object.castShadow = true;
          object.receiveShadow = true;
          visualGroup.add(object);
        });
        const relative=url.split("/meshes/meshes/").pop()??"";
        pending.push(optimizedMeshes.has(relative)?gltf.loadAsync(url.replace(/\.stl$/i,".glb")).then((asset)=>{
          asset.scene.traverse(object=>{if(object instanceof THREE.Mesh){object.material=material;object.castShadow=true;object.receiveShadow=true;}});
          visualGroup.add(asset.scene);
        }).catch(loadOriginal):loadOriginal());
      } else if (extension === "glb") {
        pending.push(gltf.loadAsync(url).then((asset) => {
          asset.scene.traverse((object) => {
            if (!(object instanceof THREE.Mesh)) return;
            object.castShadow = true;
            object.receiveShadow = true;
            if (visual.querySelector("material")) object.material = material;
          });
          visualGroup.add(asset.scene);
        }));
      } else {
        pending.push(collada.loadAsync(url).then((asset) => {
          asset.scene.traverse((object) => {
            if (!(object instanceof THREE.Mesh)) return;
            object.castShadow = true;
            object.receiveShadow = true;
            if (visual.querySelector("material")) object.material = material;
          });
          visualGroup.add(asset.scene);
        }));
      }
    }
  }

  const joints = new Map<string, RobotJoint>();
  const children = new Map<string, Element[]>();
  const childNames = new Set<string>();
  for (const joint of Array.from(document.querySelectorAll("joint"))) {
    const parentName = joint.querySelector("parent")?.getAttribute("link");
    const childName = joint.querySelector("child")?.getAttribute("link");
    if (!parentName || !childName) continue;
    const list = children.get(parentName) ?? [];
    list.push(joint);
    children.set(parentName, list);
    childNames.add(childName);
  }
  const attached = new Set<string>();
  const attach = (linkName: string, parent: THREE.Object3D) => {
    const link = links.get(linkName);
    if (!link || attached.has(linkName)) return;
    attached.add(linkName);
    parent.add(link);
    for (const joint of children.get(linkName) ?? []) {
      const childName = joint.querySelector("child")?.getAttribute("link");
      const jointName = joint.getAttribute("name");
      if (!childName || !jointName) continue;
      const frame = new THREE.Group();
      frame.name = jointName + " frame";
      applyOrigin(frame, joint.querySelector("origin"));
      link.add(frame);
      const pivot = new THREE.Group();
      pivot.name = jointName;
      frame.add(pivot);
      const axisValues = vector(joint.querySelector("axis")?.getAttribute("xyz") ?? null, [1, 0, 0]);
      const axis = new THREE.Vector3(axisValues[0], axisValues[1], axisValues[2]).normalize();
      const limit = joint.querySelector("limit");
      joints.set(jointName, {
        name: jointName,
        node: pivot,
        axis,
        lower: Number(limit?.getAttribute("lower") ?? -Math.PI),
        upper: Number(limit?.getAttribute("upper") ?? Math.PI),
      });
      attach(childName, pivot);
    }
  };
  const roots = [...links.keys()].filter((name) => !childNames.has(name));
  for (const name of roots) attach(name, root);
  for (const name of links.keys()) if (!attached.has(name)) attach(name, root);
  await Promise.all(pending);
  root.updateMatrixWorld(true);
  return { root, joints };
}

export function loadICub(basePath: string) {
  return loadUrdfRobot(basePath, "icub", "iCub Genova03");
}
export function loadTurtlebot3(basePath: string) {
  return loadUrdfRobot(basePath, "turtlebot3", "TurtleBot3 Burger");
}

function fallbackMesh(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, position: [number, number, number]) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function createFallbackTurtlebot3(): RobotRig {
  const root = new THREE.Group();
  root.name = "TurtleBot3 Burger (lightweight fallback)";
  const shell = new THREE.MeshStandardMaterial({ color: 0xe9ece8, metalness: 0.18, roughness: 0.54 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x26373e, metalness: 0.42, roughness: 0.48 });
  const accent = new THREE.MeshStandardMaterial({ color: 0x47c7b7, metalness: 0.25, roughness: 0.42 });
  fallbackMesh(root, new THREE.BoxGeometry(0.65, 0.2, 0.55), dark, [0, 0.2, 0]);
  fallbackMesh(root, new THREE.BoxGeometry(0.53, 0.11, 0.47), shell, [0, 0.34, 0]);
  fallbackMesh(root, new THREE.CylinderGeometry(0.04, 0.06, 0.25, 16), dark, [0, 0.51, 0]);
  fallbackMesh(root, new THREE.CylinderGeometry(0.14, 0.14, 0.1, 24), accent, [0, 0.67, 0]);
  const joints = new Map<string, RobotJoint>();
  for (const [name, x] of [["wheel_left_joint", -0.36], ["wheel_right_joint", 0.36]] as const) {
    const pivot = new THREE.Group();
    pivot.name = name;
    pivot.position.set(x, 0.2, 0);
    root.add(pivot);
    const wheel = fallbackMesh(pivot, new THREE.CylinderGeometry(0.17, 0.17, 0.085, 20), dark, [0, 0, 0]);
    wheel.rotation.z = Math.PI / 2;
    joints.set(name, { name, node: pivot, axis: new THREE.Vector3(1, 0, 0), lower: -Infinity, upper: Infinity });
  }
  return { root, joints };
}

export function createFallbackICub(): ICubRig {
  const root = new THREE.Group();
  root.name = "iCub humanoid (lightweight fallback)";
  const shell = new THREE.MeshStandardMaterial({ color: 0xe9ece8, metalness: 0.24, roughness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x26373e, metalness: 0.4, roughness: 0.46 });
  const accent = new THREE.MeshStandardMaterial({ color: 0x47c7b7, metalness: 0.2, roughness: 0.42 });
  fallbackMesh(root, new THREE.BoxGeometry(0.46, 0.63, 0.28), shell, [0, 1.16, 0]);
  fallbackMesh(root, new THREE.BoxGeometry(0.39, 0.14, 0.3), dark, [0, 0.79, 0]);
  const neck = new THREE.Group();
  neck.position.set(0, 1.51, 0);
  root.add(neck);
  fallbackMesh(neck, new THREE.CylinderGeometry(0.07, 0.09, 0.16, 16), dark, [0, 0.04, 0]);
  fallbackMesh(neck, new THREE.SphereGeometry(0.22, 18, 14), shell, [0, 0.29, 0]);
  fallbackMesh(neck, new THREE.BoxGeometry(0.24, 0.065, 0.04), accent, [0, 0.3, 0.19]);
  const joints = new Map<string, RobotJoint>();
  joints.set("neck_yaw", { name: "neck_yaw", node: neck, axis: new THREE.Vector3(0, 1, 0), lower: -0.42, upper: 0.42 });
  joints.set("neck_pitch", { name: "neck_pitch", node: neck, axis: new THREE.Vector3(1, 0, 0), lower: -0.4, upper: 0.4 });
  for (const side of [-1, 1]) {
    const left = side < 0;
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.31, 1.39, 0);
    root.add(shoulder);
    fallbackMesh(shoulder, new THREE.SphereGeometry(0.12, 14, 12), dark, [0, 0, 0]);
    fallbackMesh(shoulder, new THREE.CylinderGeometry(0.075, 0.095, 0.37, 14), shell, [0, -0.23, 0]);
    const elbow = new THREE.Group();
    elbow.position.y = -0.43;
    shoulder.add(elbow);
    fallbackMesh(elbow, new THREE.SphereGeometry(0.085, 12, 10), accent, [0, 0, 0]);
    fallbackMesh(elbow, new THREE.CylinderGeometry(0.065, 0.08, 0.33, 14), shell, [0, -0.2, 0]);
    fallbackMesh(elbow, new THREE.SphereGeometry(0.09, 12, 10), dark, [0, -0.43, 0]);
    joints.set(left ? "l_shoulder_pitch" : "r_shoulder_pitch", { name: left ? "l_shoulder_pitch" : "r_shoulder_pitch", node: shoulder, axis: new THREE.Vector3(0, 0, 1), lower: -1.3, upper: 1.3 });
    joints.set(left ? "l_shoulder_roll" : "r_shoulder_roll", { name: left ? "l_shoulder_roll" : "r_shoulder_roll", node: shoulder, axis: new THREE.Vector3(1, 0, 0), lower: -1.3, upper: 1.3 });
    joints.set(left ? "l_elbow" : "r_elbow", { name: left ? "l_elbow" : "r_elbow", node: elbow, axis: new THREE.Vector3(0, 0, 1), lower: -2.2, upper: 0.1 });
    if (!left) joints.set("r_wrist_pitch", { name: "r_wrist_pitch", node: elbow, axis: new THREE.Vector3(1, 0, 0), lower: -1, upper: 1 });
  }
  for (const side of [-1, 1]) {
    fallbackMesh(root, new THREE.CylinderGeometry(0.085, 0.11, 0.48, 14), dark, [side * 0.13, 0.39, 0]);
    fallbackMesh(root, new THREE.BoxGeometry(0.2, 0.1, 0.33), shell, [side * 0.13, 0.11, 0.06]);
  }
  return { root, joints };
}

const greetingStartedAt = new WeakMap<ICubRig, number>();
const greetingOrigin = new WeakMap<ICubRig, THREE.Vector3>();
const animationClock = new WeakMap<ICubRig, number>();

export function animateICub(rig: ICubRig, elapsedSeconds: number, pointerX = 0, greeting = false) {
  const dt = THREE.MathUtils.clamp(elapsedSeconds - (animationClock.get(rig) ?? elapsedSeconds - 1/60), 0, 0.1);
  animationClock.set(rig, elapsedSeconds);
  if (!greetingOrigin.has(rig)) greetingOrigin.set(rig, rig.root.position.clone());
  if (greeting && !greetingStartedAt.has(rig)) {
    greetingStartedAt.set(rig, elapsedSeconds);
  }
  if (!greeting) greetingStartedAt.delete(rig);
  const greetingTime = greeting ? elapsedSeconds - (greetingStartedAt.get(rig) ?? elapsedSeconds) : 0;
  const rise = THREE.MathUtils.smootherstep(greetingTime, 0, 0.9);
  const settle = 1 - THREE.MathUtils.smootherstep(greetingTime, 2.5, 3.25);
  const wave = greeting ? rise * settle : 0;
  const origin = greetingOrigin.get(rig);
  if (origin) rig.root.position.z = origin.z; // stationary greeting, no foot sliding
  const motion = wave > 0 ? Math.sin(greetingTime * 6.1) * wave : 0;
  const idle = Math.sin(elapsedSeconds * 0.24);
  rig.root.rotation.y = THREE.MathUtils.damp(rig.root.rotation.y, Math.PI / 2 + THREE.MathUtils.clamp(pointerX, -1, 1) * 0.16, 7, dt);
  const poses: Record<string, number> = {
    neck_yaw: THREE.MathUtils.clamp(pointerX * 0.38 + Math.sin(elapsedSeconds * 0.19) * 0.025, -0.42, 0.42),
    neck_pitch: Math.sin(elapsedSeconds * 0.42) * 0.025 + 0.06 * Math.sin(greetingTime * 4) * wave,
    eyes_vers: THREE.MathUtils.clamp(pointerX * 0.15 + Math.sin(elapsedSeconds * 0.73) * 0.015, -0.2, 0.2),
    eyes_tilt: Math.sin(elapsedSeconds * 0.42) * 0.015,
    eyes_verg: 0.035 + wave * 0.015,
    r_shoulder_pitch: -0.28 + idle * 0.025 - 0.82 * wave,
    r_shoulder_roll: -0.18 + 0.32 * wave,
    r_elbow: -0.25 - wave * 0.55 - motion * 0.12,
    r_wrist_pitch: Math.sin(greetingTime * 6.1 - 0.35) * 0.19 * wave,
    l_shoulder_pitch: -0.12 + Math.sin(elapsedSeconds * 0.38) * 0.035,
    l_shoulder_roll: -0.035 + idle * 0.018,
  };
  const targets = new Map<THREE.Object3D, THREE.Quaternion>();
  const desired = new THREE.Quaternion();
  for (const [name, joint] of rig.joints) {
    const angle = THREE.MathUtils.clamp(poses[name] ?? 0, joint.lower, joint.upper);
    desired.setFromAxisAngle(joint.axis, angle);
    const combined=targets.get(joint.node);
    if(combined)combined.multiply(desired);
    else targets.set(joint.node,desired.clone());
  }
  for(const [node,orientation] of targets)node.quaternion.slerp(orientation,1-Math.exp(-7.67*dt));
}
export function animateTurtlebot3(rig: RobotRig, seconds: number, moving: boolean, angles?: {left:number;right:number}) {
  const speed = moving ? seconds * 7.5 : 0;
  for (const [name, joint] of rig.joints) {
    if (!/wheel_(left|right)_joint/.test(name)) continue;
    const direction = name.includes("right") ? -1 : 1;
    const angle = angles ? (name.includes("right") ? angles.right : angles.left) : speed;
    joint.node.quaternion.setFromAxisAngle(joint.axis, angle * direction);
  }
}
