# iCub Genova03 model

- Source: [robotology/icub-models](https://github.com/robotology/icub-models/tree/dca8c618c264be70ce285bad38040411725e3551/iCub/robots/iCubGenova03)
- Source revision: `dca8c618c264be70ce285bad38040411725e3551`
- Selected model: iCub Genova03 URDF, with each referenced visual mesh converted to binary glTF while retaining its independent URDF link.
- License: Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0); full upstream license text is included as `LICENSE.txt`.
- Changes: the original URDF and COLLADA source meshes are retained beside the converted `.glb` files; the browser loader applies the URDF visual transforms and articulated joints to the local binary glTFs. `npm run assets:convert-icub` reproduces the conversion using the repository's pinned Three.js loaders/exporter. The conversion reduces the 6.27 MB visual source set to 4.61 MB of glTF and avoids parsing COLLADA on the visitor's device. No claim is made that Panagiota owns or has operated a physical iCub.
- Runtime note: URDF, converted GLB and source COLLADA files are local; the viewer makes no external model requests.
