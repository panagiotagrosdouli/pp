import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteNav } from "@/components/portfolio/SiteNav";
import { Footer } from "@/components/portfolio/Footer";
import { projectMap } from "@/data/projects";
import { projectMedia } from "@/data/projectMedia";
import { publicProjectSlugs } from "@/data/publicRoutes";
import { OtherResearchCase } from "@/components/portfolio/OtherResearchCase";
import { featuredStudies } from "@/data/featuredResearch";

const base = process.env.GITHUB_ACTIONS === "true" ? "/pp" : "";
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://panagiotagrosdouli.github.io/personalportfolio").replace(/\/$/, "");
export function generateStaticParams() { return [...publicProjectSlugs, "safecrossai"].map(slug => ({slug})); }
export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata> {
  const {slug: requestedSlug} = await params;
  const slug=requestedSlug==="safecrossai"?"diploma-thesis":requestedSlug;
  const project = projectMap[slug];
  const study = featuredStudies.find(item=>item.href===`/projects/${slug}`);
  return { title: project?.title ?? study?.title ?? "Research project", description: project?.scientificQuestion ?? study?.description ?? "Research project", alternates: { canonical: siteUrl + "/projects/" + slug + "/" } };
}
export default async function ProjectDetailPage({params}:{params:Promise<{slug:string}>}) {
  const {slug: requestedSlug} = await params;
  const slug=requestedSlug==="safecrossai"?"diploma-thesis":requestedSlug;
  const project = projectMap[slug];
  if (!publicProjectSlugs.some(value=>value===slug)) notFound();
  if (slug !== "diploma-thesis") return <OtherResearchCase slug={slug} />;
  if(!project) notFound();
  const media = projectMedia[slug];
  return <main className="folio clean-portfolio pg-inner pg-thesis-study"><SiteNav />
      <article className="clean-wrap clean-projects-body">
        <header className="clean-projects-head">
          <Link href="/projects" className="clean-link">← Selected engineering</Link>
          <p className="clean-label mt-8">Diploma thesis · 2026 · Democritus University of Thrace</p>
          <h1 className="font-serif text-4xl font-semibold leading-tight tracking-tight md:text-5xl mt-4 max-w-4xl">{project.title}</h1>
          <p className="mt-5 max-w-3xl text-sm leading-7 text-[var(--clean-muted)]">For autonomous systems, understanding human motion is a fundamental perception and safety challenge. This thesis explores that connection through data-driven motion forecasting.</p><p className="pg-case-kicker">RESEARCH QUESTION / METHODOLOGY / EXPERIMENTAL EVALUATION</p><nav className="thesis-jump" aria-label="Thesis sections"><a href="#abstract">Abstract</a><a href="#methodology">Methodology</a><a href="#evaluation">Evaluation</a><a href="#limitations">Limitations</a></nav>
        </header>
        <section id="abstract" className="clean-section grid gap-8 md:grid-cols-[1.25fr_1fr]">
          <div><h2 className="font-serif text-3xl font-semibold">Abstract</h2><p className="mt-4 text-sm leading-7 text-[var(--clean-muted)]">{project.overview}</p></div>
          {media && <figure><Image src={base + media.src} alt={media.alt} width={1200} height={720} className="w-full h-auto rounded-sm" /><figcaption className="mt-2 text-xs text-[var(--clean-muted)]">Example scene from the dataset used in the thesis.</figcaption></figure>}
        </section>
        <section className="clean-section" aria-labelledby="questions-heading"><p className="clean-label">Scientific motivation</p><h2 id="questions-heading" className="text-3xl font-semibold tracking-tight">Research questions</h2><div className="practice-grid mt-6">{project.questions.map((question,index)=><article key={question}><span>0{index+1}</span><p>{question}</p></article>)}</div></section>
        <section id="methodology" className="clean-section"><h2 className="font-serif text-3xl font-semibold">Methodology</h2><p className="mt-4 max-w-3xl text-sm leading-7 text-[var(--clean-muted)]">{project.technicalContribution}</p><ul className="mt-4 list-disc pl-5 text-sm leading-7 text-[var(--clean-muted)]">{project.methodology.map(item => <li key={item}>{item}</li>)}</ul></section>
        <section className="clean-section" aria-labelledby="pipeline-heading"><h2 id="pipeline-heading" className="text-3xl font-semibold tracking-tight">From observations to future trajectories</h2><ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 mt-6">{[["01 / INPUT","Trajectory history","Past agent motion and temporal sampling."],["02 / CONTEXT","Scene information","Velocity, distance, traffic-light state and spatial grids."],["03 / MODEL","Motion forecasting","Recurrent, attention, graph, state-space and mixture-density model comparisons."],["04 / EVALUATION","Prediction quality","Spatial error and probabilistic evaluation."]].map(([label,title,description])=><li key={label} className="border border-[var(--world-border)] p-4"><p className="clean-label">{label}</p><h3 className="font-semibold mt-3">{title}</h3><p className="text-sm leading-6 mt-2 text-[var(--clean-muted)]">{description}</p></li>)}</ol><p className="mt-3 text-xs text-[var(--clean-muted)]">Conceptual overview of the compared approaches, not a single deployed model architecture.</p></section>
        <section id="evaluation" className="clean-section pg-evaluation"><h2 className="font-serif text-3xl font-semibold">Experimental evaluation</h2><ul className="mt-4 list-disc pl-5 text-sm leading-7 text-[var(--clean-muted)]">{project.experiments.map(item => <li key={item}>{item}</li>)}</ul><div className="pg-metric-grid">{[["ADE","Mean displacement error across the forecast horizon."],["FDE","Displacement error at the final forecast step."],["NLL","Negative log-likelihood for probabilistic forecasts."],["Uncertainty","Predictive uncertainty and its Pearson correlation with error."]].map(([label,definition])=><div key={label}><strong>{label}</strong><p>{definition}</p></div>)}</div><p className="text-xs leading-6 text-[var(--clean-muted)]">Metric definitions, not numerical results.</p></section>

        <section id="limitations" className="clean-section"><h2 className="text-3xl font-semibold tracking-tight">Limitations and future work</h2><ul className="mt-4 list-disc pl-5 text-sm leading-7 text-[var(--clean-muted)]">{project.limitations.map(item=><li key={item}>{item}</li>)}</ul><h3 className="font-semibold mt-6">Next research directions</h3><ul className="mt-3 list-disc pl-5 text-sm leading-7 text-[var(--clean-muted)]">{project.planned.map(item=><li key={item}>{item}</li>)}</ul></section>
      </article><Footer /></main>;
}
