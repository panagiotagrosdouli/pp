# Beyond Perception
Personal research portfolio by Panagiota Grosdouli.

## Run
`npm install`, `npm test`, `npm run dev`, `npm run build`.

Classic portfolio and optional Three.js immersive laboratory. Includes articulated iCub URDF (see bundled CC BY-SA 4.0 attribution), BFS guide, speech synthesis, synthetic ray hits, depth rendering, optional WebXR entry, skippable procedural drone introduction and four interactive sandboxes.

## Scientific scope
Synthetic constant-velocity forecasting versus an analytical bounded-deceleration reference (12 samples, 0.5 s spacing); ADE/FDE in metres. A* versus uniform-cost search on a four-connected grid; path length and expanded nodes. Exact grid DDA ray traversal and known-pose log-odds occupancy mapping and deterministic odometry drift, plus joint linear Gaussian landmark SLAM with known association and fixed heading. Seeded noise, trajectory RMSE and CSV export. No scan matching or unknown-association loop closure. RGB threshold segmentation (not learned inference). The drone cloud is a procedural visualization, not measured LiDAR. iCub locomotion is scripted kinematics along an algorithmic path, not dynamics-validated control. No thesis results or real sensor measurements are claimed. WebXR requires compatible hardware and secure context and has not been headset validated.

## Learned vision\nOptional browser inference with TensorFlow.js 4.22.0, COCO-SSD 2.2.3 and DeepLab 0.2.2. External model libraries and weights require internet access; user-selected image pixels are processed locally. Reports elapsed inference time, backend, detected labels/confidences and exports metadata JSON (not full segmentation mask). These are third-party pretrained models, not thesis weights. Browser inference still needs runtime verification.

## Visitor navigation
First-person desktop and touch movement (WASD/arrows, drag to look), kinematic circle-versus-AABB obstacle avoidance, room boundaries and mode switching. Not a rigid-body physics simulation or VR controller locomotion. Advanced mapping and vision stations link to their corresponding research demos.

## Facility art direction
Procedural floor material, architectural trim, station monitors and signage, and equipment on existing cabinet footprints. Monitor charts are illustrative, not experimental data. The facility is fictional, not a reconstruction of a real university.

The standalone ADE/FDE illustration computes errors directly from its synthetic trajectory coordinates (35 px/m vertical scale). It is not a learned predictor. The braking model assumes a straight path and known signal state; no vehicle interaction or safety validation.
