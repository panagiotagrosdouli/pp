import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SiteNav } from "@/components/portfolio/SiteNav";
import { Footer } from "@/components/portfolio/Footer";
import { RobotIntro } from "@/components/portfolio/RobotIntro";
import { PortfolioRobot } from "@/components/portfolio/PortfolioRobot";
import { RoboticsLab } from "@/components/portfolio/RoboticsLab";
import { WorldLaunch } from "@/components/portfolio/WorldLaunch";
import { projectMap } from "@/data/projects";

export const metadata: Metadata = {
  title: "Panagiota Grosdouli | Electrical & Computer Engineer",
  description: "Electrical and Computer Engineer, Integrated MEng 2026. Research and engineering in robotics, machine learning and computer vision.",
};
const base = process.env.GITHUB_ACTIONS === "true" ? "/pp" : "";
const thesis = projectMap["diploma-thesis"];

export default function Home() {
  return (
    <main className="folio clean-portfolio pg-signature-home pg-research-lab-home">
      <RobotIntro />
      <SiteNav />
      <div className="clean-wrap">
        <div className="lab-masthead"><span>PG / INDEPENDENT RESEARCH PORTFOLIO</span><span>ECE · DUTH · GREECE</span></div>
        <section className="clean-intro cinematic-hero pg-narrative-hero">
          <div className="pg-hero-copy">
            <p className="clean-label pg-edition">01 / RESEARCH PROFILE</p>
            <h1>Panagiota Grosdouli</h1>
            <p className="clean-lead">Electrical &amp; Computer Engineer</p>
            <p className="pg-narrative-line">Engineering intelligent motion.</p>
            
            <p className="research-intro">I explore how machines perceive, learn and move through the physical world. Robotics brings my interests in software, mathematics and computer vision together. I completed my five-year Integrated MEng at Democritus University of Thrace (DUTH), Greece, in 2026.</p>
            <div className="pg-sensor-strip" aria-label="Engineering fields"><span>Robotics</span><span>AI</span><span>Machine learning</span><span>Computer vision</span></div>
            <div className="clean-actions">
              <WorldLaunch />
              <Link className="clean-primary" href="/projects/diploma-thesis">Explore my diploma thesis <span aria-hidden="true">↗</span></Link>
              <Link className="clean-link" href="/cv">CV ↗</Link>
              
              
              <Link className="clean-link" href="/contact">Contact</Link>
            </div>
            <p className="pg-experience-note">Cinematic introduction and replayable interactive lab · synthetic drone flight, LiDAR and SLAM · campus geometry is approximate.</p>
          </div>
          <div className="pg-hero-media">
          
          <figure className="clean-portrait pg-profile-portrait">
            <picture><source type="image/webp" srcSet={`${base}/profile-480.webp 480w, ${base}/profile-960.webp 960w, ${base}/profile-1448.webp 1448w`} sizes="(max-width: 760px) 90vw, 420px"/><Image src={base + "/profile.png"} alt="Portrait of Panagiota Grosdouli" width={1448} height={1086} loading="eager" sizes="(max-width: 760px) 90vw, 420px" /></picture>
            <figcaption className="pg-portrait-caption"><strong>Panagiota Grosdouli</strong><span>Integrated MEng · DUTH, Greece · 2026</span></figcaption>
          </figure>
          
          </div>
        </section>
        <div className="lab-overview" aria-label="Portfolio overview">
          <div><span className="lab-overview-index">01 / EDUCATION</span><strong>Integrated MEng</strong><small>Electrical &amp; Computer Engineering · 2026</small></div>
          <div><span className="lab-overview-index">02 / RESEARCH</span><strong>Prediction &amp; navigation</strong><small>Motion forecasting · Recoverability</small></div>
          <div><span className="lab-overview-index">03 / PRACTICE</span><strong>Robotics &amp; vision</strong><small>OZZIE Robotics · Internship 2025</small></div>
        </div>
        <nav className="lab-section-nav" aria-label="Research workspace navigation">
          <a href="#thesis-heading">01 / Featured research</a><a href="#research-work">02 / Project index</a><a href="#robotics-lab">03 / Interactive lab</a><a href="#practice-heading">04 / Engineering skills</a><Link href="/about">05 / About ↗</Link>
        </nav>
        <section className="clean-section" aria-labelledby="thesis-heading">
          <div className="clean-section-title"><span className="pg-section-index" aria-hidden="true">01 / FEATURED RESEARCH</span><h2 id="thesis-heading">Diploma thesis</h2></div>
          <Link className="clean-thesis" href="/projects/diploma-thesis">
            <div className="clean-thesis-image"><Image src={base + "/datasets/imptc/sample_01_overview.jpg"} alt="Smart-intersection dataset sample used in the diploma thesis" fill sizes="(max-width: 760px) 90vw, 460px" /></div>
            <div className="clean-thesis-copy">
              <p className="clean-label">2026 · Completed</p>
              <h3>{thesis.title}</h3>
              <p>Predicting how pedestrians and cyclists move through smart intersections to support safer autonomous driving.</p>
              <span className="clean-link">Thesis overview ↗</span>
            </div>
          </Link>
        </section>

        <section className="clean-section lab-research-index" id="research-work" aria-labelledby="research-work-heading">
          <div className="clean-section-title"><span className="pg-section-index" aria-hidden="true">02 / PROJECT INDEX</span><h2 id="research-work-heading">Research in progress &amp; engineering evidence</h2></div>
          <div className="lab-project-grid">
            <Link href="/projects/dynnav" className="lab-project-feature">
              <div className="lab-project-visual"><Image src={base + "/project-media/dynnav-routes.png"} alt="Recorded DynNav grid-world simulation comparing planning routes" fill sizes="(max-width: 760px) 90vw, 600px" /></div>
              <div className="lab-project-body"><span className="lab-project-status">ACTIVE RESEARCH PROTOTYPE</span><h3>{projectMap["dynnav"].title}</h3><p>{projectMap["dynnav"].overview}</p><small>Software simulation · Physical-robot safety not established</small><span className="lab-project-action">Read case study ↗</span></div>
            </Link>
            <div className="lab-project-stack">
              <Link href="/projects/predictive-ros2-delivery-robot" className="lab-project-body lab-project-card"><span className="lab-project-status">DOCUMENTED GAZEBO RUN</span><h3>Predictive delivery robotics</h3><p>ROS 2 integration and simulation evidence.</p><span className="lab-project-action">Evidence &amp; limitations ↗</span></Link>
              <Link href="/projects/ros2-risk-aware-navigation" className="lab-project-body lab-project-card"><span className="lab-project-status">PARTIAL RUNTIME VERIFICATION</span><h3>Risk-aware navigation</h3><p>ROS 2 engineering study; integration in progress.</p><span className="lab-project-action">Evidence &amp; limitations ↗</span></Link>
            </div>
          </div>
          <div className="lab-index-links"><Link href="/research" className="clean-link">Research questions ↗</Link><Link href="/projects" className="clean-link">All projects ↗</Link></div>
        </section>

        <div className="lab-interactive-area">
          <RoboticsLab />
          <section className="lab-companion-exhibit" aria-labelledby="companion-heading">
            <div><p className="clean-label">04 / INTERACTIVE COMPANION</p><h2 id="companion-heading">Meet the robot guide</h2><p>Explore my background and research through the interactive companion and its local portfolio knowledge guide.</p></div>
            <div className="pg-hero-media lab-companion-media"><div className="pg-robot-slot"><PortfolioRobot /></div></div>
          </section>
        </div>

        <section className="clean-section personal-practice" aria-labelledby="practice-heading"><div className="clean-section-title"><span className="pg-section-index" aria-hidden="true">05 / DISCIPLINES</span><h2 id="practice-heading">The disciplines behind robotics</h2></div><div className="practice-grid"><article><span aria-hidden="true">01</span><h3>Software engineering</h3><p>Python, C/C++, data processing and reproducible development workflows.</p></article><article><span aria-hidden="true">02</span><h3>Machine learning &amp; vision</h3><p>Model development, trajectory forecasting, image segmentation and evaluation.</p></article><article><span aria-hidden="true">03</span><h3>Robotic perception</h3><p>Applying computer vision to scene understanding for autonomous systems.</p></article></div></section>

        <section className="clean-section clean-experience pg-experience-record"><div><p className="clean-label">INDUSTRY / 2025</p><h2 className="font-serif text-3xl font-semibold">Experience</h2></div><div><h3 className="text-base font-semibold">OZZIE Robotics</h3><p className="mt-1 text-sm text-[var(--clean-muted)]">Robotics and Computer Vision Intern · July–August 2025</p><p className="mt-3 text-sm leading-7 text-[var(--clean-muted)]">Dataset preparation, annotation and evaluation of a YOLO-based semantic segmentation model for an autonomous delivery robot.</p></div></section>

        <section className="clean-section pg-contact-band"><div><p className="clean-label">Next chapter</p><h2>Building intelligence for the physical world.</h2><p>I welcome conversations about robotics, perception, autonomous systems and scientific collaboration.</p></div><Link href="/contact" className="clean-primary">Get in touch ↗</Link></section>
      </div>
      <Footer />
    </main>
  );
}
