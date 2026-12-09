import Link from "next/link";
export function Footer() {
  return <footer className="folio-footer"><div className="folio-footer-bottom" ><div className="pg-footer-identity"><strong>ROBOTICS · PERCEPTION · INTELLIGENCE</strong><span>© {new Date().getFullYear()} Panagiota Grosdouli · Electrical &amp; Computer Engineer</span></div><div className="pg-footer-links"><Link href="/research">Research</Link><Link href="/research/lab">Scientific Lab</Link><Link href="/cv">CV</Link><Link href="/contact">Contact</Link><a href="https://github.com/panagiotagrosdouli" target="_blank" rel="noreferrer">GitHub</a><a href="https://www.linkedin.com/in/panagiota-g-b468b0201/" target="_blank" rel="noreferrer">LinkedIn</a></div></div></footer>;
}
