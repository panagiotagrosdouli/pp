/** Editorial selection; measured results and artistic illustrations are never conflated. */
export type FeaturedStudy = {
  title: string;
  eyebrow: string;
  description: string;
  href: string;
  image: string;
  alt: string;
  provenance: string;
};

export const featuredStudies: readonly FeaturedStudy[] = [
  {
    title: "Trajectory Prediction of Vulnerable Road Users at Smart Intersections for Road Safety and Autonomous Driving Applications",
    eyebrow: "Completed MEng thesis",
    description: "Predicting vulnerable road-user trajectories at smart intersections.",
    href: "/projects/diploma-thesis",
    image: "/datasets/imptc/sample_01_overview.jpg",
    alt: "Smart-intersection dataset scene used in the diploma thesis",
    provenance: "Dataset example · not a performance result",
  },
  {
    title: "Predictive delivery robotics",
    eyebrow: "ROS 2 · Gazebo runtime verified",
    description: "Pedestrian tracking, predictive Nav2 costmaps and supervised motion.",
    href: "/projects/predictive-ros2-delivery-robot",
    image: "/project-media/concept-predictive-delivery.svg",
    alt: "Original conceptual illustration of a robot crossing near pedestrians",
    provenance: "Artistic concept · not a Gazebo screenshot",
  },
  {
    title: "Recoverability-aware navigation",
    eyebrow: "DynNav · simulation study",
    description: "Planning that considers risk and the ability to return.",
    href: "/projects/dynnav",
    image: "/project-media/dynnav-routes.png",
    alt: "Actual DynNav simulated grid-world hard-constraint and soft-penalty route comparison",
    provenance: "Project simulation output · not physical robotics",
  },
  {
    title: "ROS 2 risk-aware navigation",
    eyebrow: "Nav2 planner · integration in progress",
    description: "A custom planner and reproducible Gazebo navigation workspace.",
    href: "/projects/ros2-risk-aware-navigation",
    image: "/project-media/concept-ros2-risk-navigation.svg",
    alt: "Original conceptual illustration of possible risk-aware robot routes",
    provenance: "Artistic concept · not a Nav2 mission capture",
  },
];
