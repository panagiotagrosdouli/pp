import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SiteNav } from "@/components/portfolio/SiteNav";
import { Footer } from "@/components/portfolio/Footer";

export const metadata: Metadata = { title: "About", description: "Education and professional background of Panagiota Grosdouli." };
const base = process.env.GITHUB_ACTIONS === "true" ? "/pp" : "";

export default function AboutPage() {
  return <main className="folio clean-portfolio pg-inner pg-about"><SiteNav />
    <div className="clean-wrap clean-projects-body">
      <header className="clean-projects-head"><p className="clean-label pg-edition">03 / ENGINEER &amp; RESEARCHER</p><h1 className="clean-page-title">The person behind the work.</h1><p>Electrical &amp; Computer Engineering · Integrated MEng · 2026</p></header>
      <nav className="workspace-jump" aria-label="Profile resources"><Link href="/cv">01 / Curriculum vitae ↗</Link><Link href="/research">02 / Research ↗</Link><Link href="/creative">03 / Creative work ↗</Link></nav>
      <section className="clean-section pg-about-profile grid gap-8 md:grid-cols-[1fr_2fr]">
        <Image src={base + "/profile.png"} alt="Panagiota Grosdouli" width={1448} height={1086} sizes="(max-width:760px) 90vw, 340px" className="h-auto w-full rounded-sm" />
        <div>
          <h2 className="font-serif text-3xl font-semibold">Panagiota Grosdouli</h2>
          <p className="mt-4 text-sm leading-7 text-[var(--clean-muted)]">Robotics fascinates me because it connects abstract computation with the physical world. I am drawn to the challenge of helping machines understand their surroundings, reason under uncertainty and act safely. My journey began in 2020 at the Department of Electrical and Computer Engineering of Democritus University of Thrace (DUTH), a public university in Greece with an engineering campus in Xanthi. Through my five-year Integrated MEng programme, I developed a foundation in computational thinking, software and intelligent systems.</p>
          <p className="mt-4 text-sm leading-7 text-[var(--clean-muted)]">In the summer of 2025, I took a step from academic learning into industry. During my internship at OZZIE Robotics, I worked on dataset preparation, annotation and evaluation of a YOLO-based semantic segmentation model for an autonomous delivery robot. In 2026, I completed my diploma thesis on vulnerable road-user trajectory prediction and graduated. I am now building on that foundation as an early-career engineer, with a particular interest in robotics, perception and autonomous systems.</p>
          <h3 className="mt-6 font-semibold">What draws me to robotics</h3><div className="pg-research-axis" aria-label="Robotics interests"><span>Perception</span><span>Learning</span><span>Planning</span><span>Control</span></div><p className="mt-4 text-sm leading-7 text-[var(--clean-muted)]">I am especially interested in the connection between sensing, prediction and autonomous behavior, and in understanding how intelligent systems respond when their observations are uncertain.</p><p className="mt-4 text-sm leading-7 text-[var(--clean-muted)]">My work outside engineering has its own space. <Link href="/creative" className="clean-link">Visit Creative ↗</Link></p>
          <Link href="/cv" className="clean-link mt-5 inline-block">Curriculum vitae ↗</Link>
        </div>
      </section>

    </div><Footer /></main>;
}
