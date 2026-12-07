import type { Metadata } from "next";
import { SiteNav } from "@/components/portfolio/SiteNav";
import { Footer } from "@/components/portfolio/Footer";
import { CreativeWork } from "@/components/portfolio/CreativeWork";
export const metadata: Metadata = { title: "Creative", description: "EYLO AI, writing, books and DJing — the creative work of Panagiota Grosdouli." };
export default function CreativePage() { return <main className="folio clean-portfolio pg-inner pg-creative"><SiteNav /><div className="clean-wrap clean-projects-body"><header className="clean-projects-head"><p className="clean-label">04 / CREATIVE PRACTICE · ENTREPRENEURSHIP · LITERATURE · MUSIC</p><h1 className="clean-page-title">Curiosity beyond engineering.</h1><p>A personal space for ideas, literature, music and entrepreneurship.</p></header><CreativeWork /></div><Footer /></main>; }
