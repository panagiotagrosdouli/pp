# Project visual evidence — provenance register

Every project page distinguishes **research schematics** from **simulated experimental artefacts** and from **measured real-world evidence**. Figures are project-specific. Do not reuse a plot as evidence of another project.

## Included visual files

| Portfolio file | Origin | Figure type | Scope |
|---|---|---|---|
| `adaptive-slam-pipeline.svg` | Adaptive-Multi-Modal-SLAM-with-Uncertainty-Aware-Sensor-Fusion / assets/readme/adaptive_multimodal_pipeline_v2.svg | Project architecture | A conceptual model, not measured sensor fusion |
| `openuwoc-pipeline.svg` | OpenUWOC-AI / assets/readme/openuwoc_ai_pipeline.svg | Project architecture | Model of an underwater optical link, not observed BER |
| `uncertainty-nav-pipeline.svg` | uncertainty-aware-navigation / assets/readme/uncertainty_aware_navigation_pipeline.svg | Project architecture | Planning conceptual diagram, not robot runs |
| `dynnav-routes.png` | DynNav / contributions/04_irreversibility_returnability/results/path_overlay_hard_vs_soft.png | Experimental output from software simulation | Grid-world experiment, not physical-robot evaluation |
| `dynnav-returnability.png` | DynNav / contributions/04_irreversibility_returnability/results/returnability_heatmap.png | Experimental output from software simulation | Recoverability/returnability grid-world simulation |
| `f1-strategy.png` | formula1-race-simulation / assets/strategy_simulation.png | Simulator-generated plot | Synthetic strategy scenarios; not observed F1 team data |

Source repositories belong to the portfolio owner. Some source repositories are private; **do not** add direct source links to those on the website. No source code, personal data, proprietary datasets, or credentials were copied. These select figures are shown only as scoped visual research examples. Public-source figures provide clickable links to their repositories.

When original experiment results are not available in the public website, the case study displays an architecture/methodology map based on that individual project's documented pipeline, with an explicit notice that no numerical evidence has been published. Figures here do not imply measured accuracy, benchmark superiority, physical deployment, or published peer-reviewed research.

## Final editorial figures (2026-12-03)

All files in this section were drawn as **original conceptual SVG artwork** for the website. They are **not generated from ROS bags, Gazebo, RViz2, physical robot cameras or numerical experiment outputs**. They must never be cited as scientific measurements.

| Portfolio file | Intended context | Status |
|---|---|---|
| `concept-predictive-delivery.svg` | Predictive delivery robotics crossing illustration | Artistic concept only |
| `concept-ros2-risk-navigation.svg` | Risk-aware Nav2 route illustration | Artistic concept only |
| `concept-adaptive-slam.svg` | SLAM and uncertainty geometry | Artistic concept only |
| `concept-aegis-vio.svg` | VIO estimator-health visualization | Artistic concept only |

## New independently checked ROS 2 evidence

- **Predictive ROS 2 Delivery Robot:** [headless Gazebo/Nav2 run 47061640849](https://github.com/panagiotagrosdouli/Predictive-ROS2-Delivery-Robot/actions/runs/47061640849), tested SHA `d663efdefa7b92923641407493553eeb04ecc5a8`. Job `gazebo-headless-integration` succeeded. The job output asserted successful Nav2 action, active prediction/track/sensors, robot displacement and safety control. Recorded 329 prediction messages, endpoint near (6.90, −0.10) m, minimum LiDAR range near 1.30 m and 50.46 seconds elapsed in **one simulator run using ground-truth pedestrian detection**. There is no multi-seed success probability, collision improvement or real-world validation.
- **ROS 2 Risk-Aware Navigation:** [partial runtime run 46977527181](https://github.com/panagiotagrosdouli/ROS2-Risk-Aware-Navigation/actions/runs/46977527181) verified Gazebo robot spawn, sensors, populated SLAM map, TF/clock and planner plugin instantiation, but did **not** finish Nav2 lifecycle / autonomous NavigateToPose. A separate [fix PR #1](https://github.com/panagiotagrosdouli/ROS2-Risk-Aware-Navigation/pull/1) remains subject to newer runtime verification; it is not assumed to be passing.

At audit time the checked-in source trees of both ROS 2 repositories contained **no actual Gazebo/RViz screenshots or demonstration video files** suitable for redistribution. Do not synthesize simulator screenshots. A recorded CI run is not equivalent to a filmed UI demonstration.

## Browser capture evidence policy

The `scripts/browser_audit.py` Playwright harness produces real page screenshots, records the commit SHA, and checks routes at 320/390/768/1280/1440 CSS pixels. Its CI artifact is evidence **only when the workflow actually completes**. The `docs/screenshots/README.md` is a manifest, not proof that images already exist.

## Locally bundled quadrotor model

The flight scene includes `public/models/drone/drone.glb`, copied from the logo-free drone model in [amvlab/aircraft-models](https://github.com/amvlab/aircraft-models/tree/main/models). The upstream repository licenses its models and images under **CC BY 4.0**. The full license text and asset-specific attribution are included beside the model in `public/models/drone/LICENSE.txt` and `README.md`. The model is locally served; runtime rendering does not fetch it from the upstream URL.

The architectural set is a **university-inspired illustrative simulation**, not verified DUTH geometry or footage. Aerial range beams are generated by Three.js ray intersections against the local scene geometry; the point cloud uses the corresponding hit positions. These are synthetic software observations and not a real flight or sensor log. The drone model is third-party digital geometry and does not imply physical ownership or operation.

The shared Three.js renderer also uses `public/env/university_workshop_1k.hdr` for image-based lighting and reflections. This 1K HDRI is by Savva Zakharov, sourced from [Poly Haven's University Workshop asset](https://polyhaven.com/a/university_workshop) and released under CC0 1.0. Its pixels light materials only; they are not presented as DUTH imagery. The HDRI, asset note, and full CC0 text are bundled locally, with the attribution and use recorded in `public/env/README.md`.

## Locally bundled articulated humanoid

The homepage companion and introduction use the iCub Genova03 URDF model from the official [robotology/icub-models](https://github.com/robotology/icub-models/tree/dca8c618c264be70ce285bad38040411725e3551/iCub/robots/iCubGenova03) repository. Its 28 URDF-referenced COLLADA source meshes and original model description are stored locally under `public/models/icub/`; the build converts each link mesh to a local binary glTF with Three.js, retaining the URDF joint graph for articulated motion. This reduces the visual asset set from 6.27 MB to 4.61 MB and avoids COLLADA parsing on visitors' devices. The upstream license is **CC BY-SA 4.0**, with the complete license included beside the model. The browser loader applies URDF link visuals, origins, joint axes and limits; head attention uses pointer position only, and the greeting is a software-animated joint pose. This is a licensed digital reference, not a physical robot owned or operated by Panagiota.


## Locally bundled TurtleBot3 Burger mobile robot

The mobile robot scene uses the Burger visual description and chassis, wheel, LDS-01 LiDAR and RealSense R200 camera meshes from [ROBOTIS-GIT/turtlebot3](https://github.com/ROBOTIS-GIT/turtlebot3/tree/main/turtlebot3_description). The repository's Apache License 2.0 is included in `public/models/turtlebot3/LICENSE.txt`; asset source and modifications are recorded in the adjacent README. The camera visual and fixed joint are taken from the same upstream repository's Waffle description and added to the Burger URDF. Local URDF mesh paths are resolved at runtime; no upstream asset URL is fetched.

The Three.js model uses the computed SLAM estimate to position and orient the visual robot in the introduction, while the independent 2D software simulation computes synthetic LiDAR, occupancy updates, scan matching, odometry and collision checks. Ambient homepage motion is a scroll-responsive illustrative trajectory. The mapping is not a physical run, measured sensor record, or claim that Panagiota owns or has operated a TurtleBot.
