import Image from "next/image";
import Link from "next/link";
import { SiteNav } from "@/components/portfolio/SiteNav";
import { Footer } from "@/components/portfolio/Footer";

export type RoboticsEvidence = {
  title: string;
  subtitle: string;
  maturity: string;
  question: string;
  technique: string;
  architecture: string[];
  source: string;
  workflow: string;
  workflowLabel: string;
  illustration: string;
  illustrationAlt: string;
  evidence: string[];
  limitations: string[];
};

const base = process.env.GITHUB_ACTIONS === "true" ? "/pp" : "";
export function RoboticsEvidencePage({ item }: { item: RoboticsEvidence }) {
  return (
    <main className="folio">
      <SiteNav />
      <article className="folio-page folio-project-detail">
        <Link href="/projects" className="text-sm font-semibold text-[#087e99] hover:underline">← All projects</Link>
        <header className="mt-10">
          <p className="text-xs font-semibold uppercase tracking-[.18em] text-[#078da8]">{item.maturity}</p>
          <h1 className="mt-5 max-w-5xl font-serif text-5xl font-semibold leading-[.98] tracking-[-.05em] md:text-7xl">{item.title}</h1>
          <p className="mt-6 max-w-3xl text-lg leading-9 text-[#526780]">{item.subtitle}</p>
          <div className="mt-6 flex flex-wrap gap-6 text-sm font-semibold text-[#087e99]">
            <a href={item.source} rel="noreferrer" target="_blank" className="hover:underline">Source repository ↗</a>
            <a href={item.workflow} rel="noreferrer" target="_blank" className="hover:underline">{item.workflowLabel} ↗</a>
          </div>
        </header>

        <figure className="mt-12">
          <div className="overflow-hidden rounded-xl border border-[#dbe8f0] bg-[#edf6fa]">
            <Image src={base + item.illustration} alt={item.illustrationAlt} width={1200} height={720} className="w-full"/>
          </div>
          <figcaption className="mt-2 text-xs text-[#647b90]">Original conceptual illustration. Not a Gazebo, RViz2 or experiment screenshot.</figcaption>
        </figure>

        <section className="mt-12 grid gap-5 border-t border-[#dce8f0] py-10 md:grid-cols-[200px_1fr]">
          <h2 className="text-xs font-semibold uppercase tracking-[.15em] text-[#078da8]">Research question</h2>
          <p className="max-w-3xl font-serif text-3xl leading-tight tracking-[-.025em]">{item.question}</p>
        </section>

        <section className="grid gap-5 border-t border-[#dce8f0] py-10 md:grid-cols-[200px_1fr]">
          <h2 className="text-xs font-semibold uppercase tracking-[.15em] text-[#078da8]">Technical approach</h2>
          <div>
            <p className="max-w-3xl text-base leading-8 text-[#526780]">{item.technique}</p>
            <ol className="mt-7 grid gap-3 sm:grid-cols-2">{item.architecture.map((step,i)=><li className="border-l-2 border-[#0ba3bc] pl-4 text-sm leading-7 text-[#526780]" key={step}><span className="mr-2 font-semibold text-[#078da8]">0{i+1}</span> {step}</li>)}</ol>
          </div>
        </section>

        <section className="grid gap-5 border-t border-[#dce8f0] py-10 md:grid-cols-[200px_1fr]">
          <h2 className="text-xs font-semibold uppercase tracking-[.15em] text-[#078da8]">Verified evidence</h2>
          <div><ul className="space-y-4">{item.evidence.map(line=><li className="border-l border-[#adcede] pl-4 text-sm leading-8 text-[#3c5269]" key={line}>{line}</li>)}</ul><p className="mt-6 text-xs leading-6 text-[#647b90]">Source: linked GitHub Actions run. Statements refer to the tested configuration only, not a population-wide performance guarantee.</p></div>
        </section>

        <section className="grid gap-5 border-t border-[#dce8f0] py-10 md:grid-cols-[200px_1fr]">
          <h2 className="text-xs font-semibold uppercase tracking-[.15em] text-[#078da8]">Limitations</h2>
          <ul className="space-y-3">{item.limitations.map(line=><li className="text-sm leading-8 text-[#526780]" key={line}>— {line}</li>)}</ul>
        </section>
        <p className="border-t border-[#dce8f0] pt-8 text-sm text-[#526780]">For reproducibility, commands, environment requirements and further CI artifacts, consult the linked source repository. No physical-robot operation is claimed.</p>
      </article>
      <Footer/>
    </main>
  );
}
