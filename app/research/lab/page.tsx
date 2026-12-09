import type { Metadata } from "next";
import Link from "next/link";
import { SiteNav } from "@/components/portfolio/SiteNav";
import { Footer } from "@/components/portfolio/Footer";
import { ScientificLab } from "@/components/portfolio/ScientificLab";

export const metadata: Metadata = {
  title: "Intelligent Systems Lab",
  description: "Interactive, reproducible synthetic experiments in robotics, control, estimation, path planning and motion forecasting.",
};

export default function LabPage() {
  return <main className="folio clean-portfolio pg-inner pg-scientific-workspace">
    <SiteNav />
    <article className="clean-wrap clean-projects-body">
      <header className="clean-projects-head">
        <p className="clean-label pg-edition">PG / INTELLIGENT SYSTEMS LAB</p>
        <h1 className="clean-page-title">Experiment. Observe. Understand.</h1>
        <p>Explore mathematical models of robotics and perception by changing a parameter and inspecting the computed response.</p>
        <nav className="workspace-jump" aria-label="Lab navigation"><Link href="/research">Research evidence ↗</Link><Link href="/#robotics-lab">Immersive robotics simulations ↗</Link></nav>
      </header>
      <section className="clean-section" aria-labelledby="experiment-heading">
        <p className="clean-label">Interactive numerical experiments</p>
        <h2 id="experiment-heading">Scientific workbench</h2>
        <p>Choose an experiment, adjust its input, inspect the plot, reset the parameter or export the generated samples. These browser-computed models use synthetic data and idealized assumptions; they are not results from my diploma thesis or a physical robot.</p>
        <ScientificLab />
      </section>
      <section className="clean-section" aria-labelledby="reproduce-heading">
        <h2 id="reproduce-heading">Reproducibility and interpretation</h2>
        <div className="practice-grid">
          <article><h3>Inputs</h3><p>Each model exposes its parameter, equation and assumptions. Noise-based experiments use a fixed seed where applicable.</p></article>
          <article><h3>Outputs</h3><p>Export CSV samples for independent plotting and analysis. Columns and units depend on the selected experiment.</p></article>
          <article><h3>Limits</h3><p>Numerical examples do not establish hardware safety, real-world performance or superiority over other algorithms.</p></article>
        </div>
        <p><a className="clean-link" href="https://github.com/panagiotagrosdouli/pp/tree/main/lib" target="_blank" rel="noreferrer">Numerical model source ↗</a></p>
      </section>
    </article>
    <Footer />
  </main>;
}
