#!/usr/bin/env node
// Convert the pinned iCub COLLADA visual meshes to local binary glTF while
// retaining each URDF link as its own file so the joint graph remains live.
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { JSDOM } from "jsdom";
import { ColladaLoader } from "three/addons/loaders/ColladaLoader.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";

const root = path.resolve("public/models/icub/meshes");
const output = path.join(root, "glb");
await mkdir(output, { recursive: true });

const dom = new JSDOM("<!doctype html><html><body></body></html>");
globalThis.DOMParser = dom.window.DOMParser;
globalThis.document = dom.window.document;
globalThis.self = globalThis;
// GLTFExporter only needs FileReader for its in-memory binary result here;
// the bundled official link meshes contain no image textures.
globalThis.FileReader = class {
  result = null;
  onloadend = null;
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((result) => { this.result = result; this.onloadend?.(); });
  }
};

const names = (await readdir(root)).filter((name) => name.endsWith(".dae")).sort();
const exporter = new GLTFExporter();
for (const name of names) {
  const source = await readFile(path.join(root, name), "utf8");
  const asset = new ColladaLoader().parse(source, "");
  const binary = await exporter.parseAsync(asset.scene, { binary: true });
  const destination = path.join(output, name.replace(/\.dae$/i, ".glb"));
  await writeFile(destination, Buffer.from(binary));
  console.log(`${name} ${Buffer.byteLength(source)} -> ${binary.byteLength} bytes`);
}
