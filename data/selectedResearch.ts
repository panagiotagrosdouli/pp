export const selectedProjectSlugs = ["diploma-thesis", "dynnav", "aegis-vio", "adaptive-multimodal-slam"] as const;
export const independentProjectSlugs = selectedProjectSlugs.slice(1);
export const researchAxes = [
  { title: "Predictive perception", question: "How can autonomous systems anticipate human motion under uncertainty?", methods: "Trajectory forecasting · multimodal context · probabilistic prediction", slugs: ["diploma-thesis"] },
  { title: "Reliable state estimation", question: "How can robots detect estimator degradation and adapt to unreliable sensing?", methods: "Visual–inertial odometry · consistency diagnostics · adaptive sensor fusion", slugs: ["aegis-vio", "adaptive-multimodal-slam"] },
  { title: "Recoverability-aware navigation", question: "How can planners preserve feasible retreat and recovery options as environments change?", methods: "Online replanning · risk · recoverability", slugs: ["dynnav"] },
] as const;
