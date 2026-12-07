import type { Metadata } from "next";
import { SiteNav } from "@/components/portfolio/SiteNav";
import { Footer } from "@/components/portfolio/Footer";
export const metadata: Metadata = { title:"Contact", description:"Contact Panagiota Grosdouli about robotics research, AI engineering and collaboration." };
const channels = [
  {title:"Email",label:"p.g2a15@gmail.com",href:"mailto:p.g2a15@gmail.com",detail:""},
  {title:"LinkedIn",label:"Professional profile",href:"https://www.linkedin.com/in/panagiota-g-b468b0201/",detail:""},
  {title:"GitHub",label:"Open-source work",href:"https://github.com/panagiotagrosdouli",detail:""},
];
export default function ContactPage(){
 return <main className="folio clean-portfolio clean-document pg-inner pg-contact"><SiteNav/>
 <div className="clean-wrap pg-contact-sheet">
  
  <p className="clean-label pg-edition">06 / CONNECT</p><h1 className="clean-page-title">Let’s build something meaningful.</h1>
  <p className="mt-6 max-w-xl text-base leading-8 text-[var(--clean-muted)]">I would love to connect with people who share my curiosity about robotics, autonomous systems, computer vision and intelligent machines. Open to scientific and engineering collaboration.</p>
  <div className="mt-12 divide-y divide-[var(--world-border)] border-y border-[var(--world-border)]">
   {channels.map(ch=><a href={ch.href} key={ch.title} target={ch.title==="Email"?undefined:"_blank"} rel={ch.title==="Email"?undefined:"noreferrer"} className="pg-contact-channel"><h2 className="font-serif text-2xl font-semibold">{ch.title}</h2><div><p className="text-sm font-semibold text-[var(--teal)]">{ch.label} ↗</p></div></a>)}
  </div>
 </div><Footer/></main>;
}
