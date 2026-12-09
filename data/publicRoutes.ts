// Explicit editorial selection: only documented, approved public case studies.
export const publicProjectSlugs = ["diploma-thesis","dynnav","predictive-ros2-delivery-robot","ros2-risk-aware-navigation"] as const;
export const publicRoutes = ["","/about","/creative","/research","/research/lab","/projects",...publicProjectSlugs.map(slug=>"/projects/"+slug),"/cv","/contact"];
