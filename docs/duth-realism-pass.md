# Campus realism pass

- Ground geometry and LiDAR/collision model remain unchanged. The documented OSM footprint and reference-informed building proportions remain the basis.
- Generic photographic PBR maps: [Asphalt 02](https://polyhaven.com/a/asphalt_02), [Concrete Pavement 02](https://polyhaven.com/a/concrete_pavement_02), CC0 Poly Haven. Diffuse, OpenGL normal and roughness maps downloaded at build time with existing checksums; optional fallback. Painted walls receive restrained normal detail only.
- Illustrative connector glazing, window reflections, entrance doors, and parked cars; car positions and count are synthetic parking occupancy, not georeferenced vehicle records. No new cars or decorative facade details are added to experimental surfaces or obstacles.
- GPU vertex wind for low ground cover, reduced-motion-aware. No inferred individual tree positions added.
- Instanced car components and sustained-frame recovery of native rendering quality. No new runtime third-party calls. The GPU recovery threshold is a heuristic, not a measured FPS guarantee.
- Photogrammetry, exact facade textures, measured entrance details and tree inventory still require site photography or survey. This pass is not a digital twin.
- CI, actual material downloads and full visual/performance audit pending.
