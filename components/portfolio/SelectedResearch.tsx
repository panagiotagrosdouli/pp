import Image from "next/image";
import Link from "next/link";
import { projectMap } from "@/data/projects";
import { projectMedia } from "@/data/projectMedia";
import { independentProjectSlugs, researchAxes } from "@/data/selectedResearch";

const base = process.env.GITHUB_ACTIONS === "true" ? "/pp" : "";
export function SelectedResearch() {
  return <section className="clean-section" aria-labelledby="selected-research">
    <div className="clean-section-title"><h2 id="selected-research">Independent research projects</h2></div>
    <p className="research-intro">Experimental software and research prototypes complementing my completed diploma thesis. Validation scope and limitations are stated on each project page.</p>
    <div className="research-card-grid">{independentProjectSlugs.map(slug => {
      const p = projectMap[slug]; const media = projectMedia[slug];
      return <article className="research-card" key={slug}>
        {media && <figure><Image src={base + media.src} alt={media.alt} width={640} height={360} sizes="(max-width:760px) 90vw, 340px" /><figcaption>{media.label}</figcaption></figure>}
        <div className="research-card-body"><p className="clean-label">{slug === "dynnav" ? "Controlled simulation · ROS 2" : "Research prototype · synthetic evaluation"}</p><h3>{p.shortTitle}</h3><p>{p.technicalContribution}</p><Link className="clean-link" href={"/projects/" + slug}>Methods &amp; evidence ↗</Link>{p.github && p.repositoryUrl && <a className="clean-link" href={p.repositoryUrl}>Source code ↗</a>}</div>
      </article>;
    })}</div>
  </section>;
}
export function ResearchVision() {
  return <section className="clean-section" aria-labelledby="research-vision">
    <div className="clean-section-title"><h2 id="research-vision">Research vision</h2></div>
    <p className="research-intro">Reliable autonomy under uncertainty: connecting prediction, estimation and planning so that robots can reason about the limits of their information and actions.</p>
    <div className="research-axis-grid">{researchAxes.map((axis,i) => <article key={axis.title}><p className="clean-label">0{i+1} / Research direction</p><h3>{axis.title}</h3><p>{axis.question}</p><p className="research-methods">{axis.methods}</p>{axis.slugs.map(slug => <Link key={slug} className="clean-link" href={"/projects/"+slug}>{projectMap[slug].shortTitle} ↗</Link>)}</article>)}</div>
  </section>;
}
