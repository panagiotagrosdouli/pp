import * as THREE from "three";
import { ColladaLoader } from "three/addons/loaders/ColladaLoader.js";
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
  const relative = normalized.includes("meshes/")
    ? normalized.slice(normalized.lastIndexOf("meshes/") + "meshes/".length)
    : normalized.split("/").pop() ?? normalized;
  return model === "turtlebot3"\n    ? basePath + "/models/turtlebot3/meshes/meshes/" + relative\n    : basePath + "/models/icub/meshes/" + relative;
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
  const stl = new STLLoader();
  const pending: Promise<void>[] = [];
  for (const link of Array.from(document.querySelectorAll("link"))) {
    const name = link.getAttribute("name");
    if (!name) continue;
    const linkGroup = new THREE.Group();
    linkGroup.name = name;
    links.set(name, linkGroup);

    for (const visual of Array.from(link.querySelectorAll(":scope > visual"))) {
      const mesh = visual.querySelector("geometry mesh");
      const sourcePath = mesh?.getAttribute("filename");
      if (!sourcePath) continue;
      const visualGroup = new THREE.Group();
      visualGroup.name = name + " visual";
      applyOrigin(visualGroup, visual.querySelector("origin"));
      const [sx, sy, sz] = vector(mesh.getAttribute("scale"), [1, 1, 1]);
      visualGroup.scale.set(sx, sy, sz);
      linkGroup.add(visualGroup);
      const url = meshUrl(basePath, model, sourcePath);
      const material = linkMaterial(visual, materials) ?? new THREE.MeshStandardMaterial({ color: 0x87939b, metalness: 0.28, roughness: 0.56 });
      const extension = sourcePath.split(".").pop()?.toLowerCase();
      if (extension === "stl") {
        pending.push(stl.loadAsync(url).then((geometry) => {
          if (!geometry.getAttribute("normal")) geometry.computeVertexNormals();
          const object = new THREE.Mesh(geometry, material);
          object.castShadow = true;
          object.receiveShadow = true;
          visualGroup.add(object);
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
      const axisValues = vector(joint.querySelector("axis")?.getAttribute("xyz"), [1, 0, 0]);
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
export function animateICub(rig: ICubRig, elapsedSeconds: number, pointerX = 0, greeting = false) {
  const wave = greeting ? Math.max(0, Math.min(1, (elapsedSeconds - 5) / 2)) : 0;
  const motion = greeting && wave > 0 ? Math.sin(elapsedSeconds * 7) * wave : 0;
  const poses: Record<string, number> = {
    neck_yaw: THREE.MathUtils.clamp(pointerX * 0.18, -0.22, 0.22),
    neck_pitch: Math.sin(elapsedSeconds * 0.42) * 0.025,
    r_shoulder_pitch: -0.28 - 0.82 * wave,
    r_shoulder_roll: -0.18 + 0.32 * wave,
    r_elbow: -0.25 - Math.abs(motion) * 0.48,
    r_wrist_pitch: Math.sin(elapsedSeconds * 7) * 0.16 * wave,
    l_shoulder_pitch: -0.12 + Math.sin(elapsedSeconds * 0.38) * 0.035,
  };
  for (const [name, joint] of rig.joints) {
    const angle = THREE.MathUtils.clamp(poses[name] ?? 0, joint.lower, joint.upper);
    joint.node.quaternion.setFromAxisAngle(joint.axis, angle);
  }
}
export function animateTurtlebot3(rig: RobotRig, seconds: number, moving: boolean) {
  const speed = moving ? seconds * 7.5 : 0;
  for (const [name, joint] of rig.joints) {
    if (!/wheel_(left|right)_joint/.test(name)) continue;
    const direction = name.includes("right") ? -1 : 1;
    joint.node.quaternion.setFromAxisAngle(joint.axis, speed * direction);
  }
}
