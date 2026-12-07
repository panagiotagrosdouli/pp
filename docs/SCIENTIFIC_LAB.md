# Scientific Lab upgrade for pp

The original portfolio source and visual assets are retained. The new `/lab` route is linked from the navigation and home lab. GitHub Pages base paths were changed to `/pp`. Automatic deployment workflows were removed from this delivery and replaced by manual validation only. No remote repository or Vercel settings were changed.

## Model scope
- Flight: vertical translation only, semi-implicit Euler at 0.005 s, saturated PD thrust and quadratic drag. No attitude, rotor dynamics or wind calibration.
- Trajectory: 1D constant velocity baseline against analytic constant acceleration, uniformly sampled ADE/FDE. Synthetic, no learned model.
- Optical: Beer–Lambert attenuation of optical power with fixed noise, not a full underwater channel or BER implementation.
- Arm: two-link planar forward kinematics, not iCub dynamics.
- LiDAR: slab ray intersection with synthetic axis-aligned rectangles, bounded deterministic perturbation, not stochastic sensor calibration.

Each experiment recomputes when a parameter changes. CSV columns are generic t,x,y,value; the mode determines units and interpretation. The original campus, SLAM and robotics exhibits remain unchanged apart from base paths. Full 6-DOF, VIO, trained inference, dynamic navigation, humanoid dynamics and full-site validation remain future work.

## Verification
The standalone TypeScript computational core compiled with strict checking and six independent Node assertions passed. The full Next.js build and browser audit were not run because npm dependencies were not available in local cache. Run `npm install --legacy-peer-deps`, `npm run typecheck`, `npm test`, `npm run build` in a network-enabled development environment. The full test suite is not claimed to pass.
