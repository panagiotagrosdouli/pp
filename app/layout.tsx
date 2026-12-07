import type { Metadata } from "next";
import "./globals.css";


const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://panagiotagrosdouli.github.io/personalportfolio";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl + "/"),
  title: { default: "Panagiota Grosdouli | Electrical & Computer Engineer", template: "%s | Panagiota Grosdouli" },
  description: "Research and engineering in human-motion prediction, robotic perception, ROS 2 navigation and reliable autonomous systems.",
  icons: { icon: (process.env.GITHUB_ACTIONS === "true" ? "/pp" : "") + "/pg-mark.svg" },
  applicationName: "Panagiota Grosdouli | Electrical & Computer Engineer",
  authors: [{ name: "Panagiota Grosdouli" }],
  creator: "Panagiota Grosdouli",
  keywords: ["Panagiota Grosdouli", "robotics", "SLAM", "visual-inertial odometry", "sensor fusion", "risk-aware robotics", "UAV autonomy", "computer vision", "AI for robotics", "autonomous systems"],
  openGraph: { title: "Panagiota Grosdouli | Electrical & Computer Engineer", description: "Portfolio in machine learning, computer vision, robotic perception, trajectory prediction and autonomous systems.", siteName: "Panagiota Grosdouli", images: [{ url: siteUrl + "/opengraph-image", width: 1200, height: 630, alt: "Panagiota Grosdouli | Electrical & Computer Engineer" }], type: "website" },
  twitter: { card: "summary_large_image", title: "Panagiota Grosdouli | Electrical & Computer Engineer", description: "Machine learning, computer vision, YOLO semantic segmentation, trajectory forecasting, robotics and autonomous systems.", images: [siteUrl + "/opengraph-image"] },
  robots: { index: true, follow: true },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: "Panagiota Grosdouli",
  email: "mailto:p.g2a15@gmail.com",
  url: siteUrl,
  sameAs: ["https://github.com/panagiotagrosdouli"],
  knowsAbout: ["Robotics", "SLAM", "Visual-Inertial Odometry", "Sensor Fusion", "Risk-Aware Navigation", "Computer Vision", "AI for Robotics"],
  alumniOf: { "@type": "CollegeOrUniversity", name: "Democritus University of Thrace" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="h-full scroll-smooth antialiased" suppressHydrationWarning>
      <body className="min-h-full flex flex-col">
        <script dangerouslySetInnerHTML={{ __html: `(function(){try{var t=localStorage.getItem("portfolio-theme");document.documentElement.dataset.theme=t==="dark"||t==="light"?t:(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");}catch(e){document.documentElement.dataset.theme="light";}})();` }} />
        <script type="application/ld+json" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
        <a className="pg-skip-link" href="#main-content">Skip to main content</a>
        <div id="main-content" tabIndex={-1}>{children}</div>
      </body>
    </html>
  );
}
