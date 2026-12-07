# TurtleBot3 Burger visual model with camera

- Source: [ROBOTIS-GIT/turtlebot3](https://github.com/ROBOTIS-GIT/turtlebot3/tree/main/turtlebot3_description)
- Base description: `turtlebot3_burger.urdf` and the four visual meshes for the Burger chassis, wheels and LDS-01 LiDAR.
- Camera: the RealSense R200 camera link and fixed joint are taken from the same repository's TurtleBot3 Waffle URDF; this retains authentic camera geometry and sensor placement.
- License: Apache License 2.0; the complete upstream license is included as `LICENSE.txt`.
- Changes: a camera link/joint was added to the Burger URDF; source mesh geometry is unmodified. The model is a digital reference, not a physical robot owned or operated by Panagiota.
- Runtime note: model files are stored locally and loaded from this repository.
