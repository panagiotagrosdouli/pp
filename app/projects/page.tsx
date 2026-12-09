import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SiteNav } from "@/components/portfolio/SiteNav";
import { Footer } from "@/components/portfolio/Footer";
import { projectMap } from "@/data/projects";

const thesis = projectMap["diploma-thesis"];
const dynnav = projectMap["dynnav"];
export const metadata: Metadata = { title: "Projects", description: "Diploma thesis and DynNav — selected research in prediction and autonomous navigation." };
const base = process.env.GITHUB_ACTIONS === "true" ? "/pp" : "";

export default function ProjectsPage() {
  return (
    <main className="folio clean-portfolio pg-inner">
      <SiteNav />
      <div className="clean-wrap clean-projects-body">
        <header className="clean-projects-head">
          
          <p className="clean-label pg-edition">02 / SELECTED ENGINEERING</p><h1 className="clean-page-title">From questions to engineering.</h1><p>Two principal research projects, with additional documented engineering studies.</p>
          
        </header>
        <nav className="workspace-jump" aria-label="Project sections"><a href="#project-thesis">01 / Diploma thesis</a><a href="#project-dynnav">02 / DynNav</a><a href="#project-studies">03 / Engineering studies</a></nav>
        <section id="project-thesis" className="clean-section" aria-label="Diploma thesis">
          <Link className="clean-thesis" href="/projects/diploma-thesis">
            <div className="clean-thesis-image">
              <Image src={base + "/datasets/imptc/sample_01_overview.jpg"} alt="Smart-intersection dataset sample used in the diploma thesis" fill sizes="(max-width: 760px) 90vw, 460px" />
            </div>
            <div className="clean-thesis-copy">
              <p className="clean-label">Diploma thesis · 2026</p>
              <h2 className="thesis-card-title">{thesis.title}</h2>
              <p>Comparison of deterministic and probabilistic trajectory prediction models for vulnerable road users.</p>
              <span className="clean-link">Thesis overview ↗</span>
            </div>
          </Link>
        </section>
        <section id="project-dynnav" className="clean-section pg-project-feature" aria-label="DynNav">
          <p className="clean-label">Independent robotics research · 2025–present</p>
          <h2 className="thesis-card-title">{dynnav.title}</h2>
          <p className="mt-4 max-w-3xl text-sm leading-7 text-[var(--clean-muted)]">{dynnav.overview}</p>
          <figure><Image src={base + "/project-media/dynnav-routes.png"} alt="Recorded DynNav software simulation route comparison" width={960} height={540} className="w-full h-auto"/><figcaption>Recorded grid-world simulation, not physical robot validation.</figcaption></figure>
          <Link href="/projects/dynnav" className="clean-link mt-5 mr-6 inline-block">DynNav case study ↗</Link><a className="clean-link mt-5 inline-block" href={dynnav.repositoryUrl} target="_blank" rel="noreferrer">DynNav repository ↗</a>
        </section>
        <section id="project-studies" className="clean-section"><h2 className="font-serif text-3xl">Additional engineering studies</h2><div className="practice-grid mt-6"><article><h3>Predictive delivery robotics</h3><p>Documented Gazebo integration run.</p><Link className="clean-link" href="/projects/predictive-ros2-delivery-robot">Evidence and limitations ↗</Link></article><article><h3>ROS 2 risk-aware navigation</h3><p>Partial runtime verification; integration in progress.</p><Link className="clean-link" href="/projects/ros2-risk-aware-navigation">Evidence and limitations ↗</Link></article></div></section>
      </div>
      <Footer />
    </main>
  );
}
