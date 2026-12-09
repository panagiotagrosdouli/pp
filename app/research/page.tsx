import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { SiteNav } from "@/components/portfolio/SiteNav";
import { Footer } from "@/components/portfolio/Footer";
import { projectMap } from "@/data/projects";

export const metadata: Metadata = {
  title: "Research",
  description: "Diploma thesis on vulnerable road-user trajectory prediction and DynNav, a recoverability-aware navigation project.",
};

const base = process.env.GITHUB_ACTIONS === "true" ? "/pp" : "";
const thesis = projectMap["diploma-thesis"];
const dynnav = projectMap["dynnav"];

export default function ResearchPage() {
  return (
    <main className="folio clean-portfolio">
      <SiteNav />
      <article className="clean-wrap clean-projects-body">
        <header className="clean-projects-head">
          <p className="clean-label pg-edition">01 / RESEARCH PROGRAMME</p>
          <h1 className="clean-page-title">Research</h1>
          <p className="max-w-3xl text-sm leading-7 text-[var(--clean-muted)]">
            Two projects connect prediction about people with planning that preserves a robot’s options. The common theme is decision-making under uncertainty.
          </p>
        </header>

        <nav className="workspace-jump" aria-label="Research topics"><a href="#thesis-project-title">01 / Motion prediction</a><a href="#dynnav-project-title">02 / Recoverability</a><Link href="/projects">03 / Engineering studies ↗</Link><Link href="/research/lab">04 / Scientific Lab ↗</Link></nav>
        <section className="clean-section" aria-labelledby="evidence-index-heading">
          <p className="clean-label">Research command center / evidence index</p>
          <h2 id="evidence-index-heading">Research at a glance</h2>
          <div className="research-evidence-index">
            {[
              ["Diploma thesis","Completed 2026","Data-driven trajectory forecasting; methodology and metric definitions","/projects/diploma-thesis"],
              ["DynNav","Research prototype","Controlled grid-world route and returnability comparisons","/projects/dynnav"],
              ["Predictive delivery robotics","Documented simulator run","Gazebo/Nav2 runtime telemetry from one configuration","/projects/predictive-ros2-delivery-robot"],
              ["ROS 2 risk-aware navigation","Partial runtime verification","Planner plugin, sensors and SLAM map; full goal completion not established","/projects/ros2-risk-aware-navigation"],
            ].map(([title,status,evidence,href])=><Link className="research-evidence-record" key={href} href={href}><span>{status}</span><strong>{title}</strong><p>{evidence}</p><small>Evidence and limitations ↗</small></Link>)}
          </div>
        </section>
        <div className="pg-research-axis" aria-label="Research themes"><span>01 · Observe</span><span>02 · Predict</span><span>03 · Decide</span><span>04 · Evaluate</span></div>
        <section className="clean-section pg-research-study" aria-labelledby="thesis-project-title">
          <p className="clean-label">Diploma thesis · Completed 2026</p>
          <h2 id="thesis-project-title" className="mt-3 font-serif text-3xl font-semibold">{thesis.title}</h2>
          <p className="mt-4 max-w-3xl text-sm leading-7 text-[var(--clean-muted)]">{thesis.overview}</p>
          <figure><Image src={base + "/datasets/imptc/sample_01_overview.jpg"} alt="Dataset sample from a smart intersection used in the diploma thesis" width={960} height={540} className="w-full h-auto"/><figcaption>Example dataset scene used in the thesis; not a prediction output.</figcaption></figure>
          <Link className="clean-link mt-5 inline-block" href="/projects/diploma-thesis">Thesis details ↗</Link>
        </section>

        <section className="clean-section pg-research-study" aria-labelledby="dynnav-project-title">
          <p className="clean-label">Independent robotics research · 2025–present</p>
          <h2 id="dynnav-project-title" className="mt-3 font-serif text-3xl font-semibold">{dynnav.shortTitle}</h2>
          <p className="mt-4 max-w-3xl text-sm leading-7 text-[var(--clean-muted)]">{dynnav.overview}</p>
          <p className="mt-4 max-w-3xl text-sm leading-7 text-[var(--clean-muted)]">{dynnav.scientificQuestion}</p>
          <figure className="pg-history-diagram" aria-labelledby="history-caption">
            <svg viewBox="0 0 640 220" role="img" aria-label="Two executed histories reach the same location but activate different hazard states, leading to different safe-return possibilities.">
              <g fill="none" stroke="currentColor" strokeWidth="2"><path d="M75 110 L210 50 L365 110 L525 50" strokeDasharray="6 5"/><path d="M75 110 L210 170 L365 110 L525 170"/></g>
              <g fill="var(--paper)" stroke="currentColor" strokeWidth="2"><circle cx="75" cy="110" r="13"/><circle cx="365" cy="110" r="17"/><circle cx="525" cy="50" r="12"/><circle cx="525" cy="170" r="12"/></g>
              <g fill="currentColor" fontSize="13" textAnchor="middle"><text x="75" y="146">Start</text><text x="210" y="30">History A: trigger</text><text x="210" y="200">History B: detour</text><text x="365" y="145">Same position x</text><text x="525" y="30">Return at risk</text><text x="525" y="200">Return option retained</text></g>
              <path d="M202 42l16 16m0-16l-16 16" stroke="#b65c4d" strokeWidth="3" strokeLinecap="round"/>
            </svg>
            <figcaption id="history-caption">Conceptual illustration of history-conditioned recoverability, not an experimental result. Executed actions may activate future topology hazards; geometric position alone cannot distinguish the two histories.</figcaption>
          </figure>
          <figure className="mt-6">
            <Image src={base + "/project-media/dynnav-routes.png"} width={960} height={540} className="w-full h-auto" alt="DynNav grid-world simulation comparing hard-constraint and soft-penalty routes" />
            <figcaption className="mt-2 text-sm text-[var(--clean-muted)]">Recorded software-simulation artefact from DynNav, contributions/04_irreversibility_returnability/results/path_overlay_hard_vs_soft.png. Not a physical robot experiment.</figcaption>
          </figure>
          <div className="pg-evidence-note"><strong>Research status</strong><p>Active research prototype. Controlled synthetic and geometric evaluations do not establish physical-robot safety or universal planner superiority.</p></div>
          <a className="clean-link mt-5 inline-block" href={dynnav.repositoryUrl} target="_blank" rel="noreferrer">DynNav repository ↗</a>
        </section>
      </article>
      <Footer />
    </main>
  );
}
