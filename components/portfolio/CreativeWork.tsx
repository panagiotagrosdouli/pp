import Image from "next/image";
const base = process.env.GITHUB_ACTIONS === "true" ? "/pp" : "";
const items = [
  { title: "EYLO AI", category: "Founder · Technology initiative", image: "/brands/eylo.png", alt: "EYLO AI logo", href: "https://eyloai.vercel.app/", label: "Visit EYLO AI", media: "creative-brand" },
  { title: "Wattpad", category: "Writing · Books", image: "/brands/wattpad.png", alt: "Wattpad logo", href: "https://www.wattpad.com/user/user34912981", label: "My Wattpad profile", media: "creative-brand" },
  { title: "Suno · NUVEA", category: "Music", image: "/brands/suno.jpeg", alt: "Suno logo", href: "https://suno.com/@nuvea", label: "Listen on Suno", media: "creative-brand" },
  { title: "Radio Live", category: "Radio · Zeno", image: "/brands/zeno-media.png", alt: "Zeno Media logo", href: "https://panagiotagrosdouli.github.io/radio/", label: "Visit Radio Live", media: "creative-brand" },
];
export function CreativeWork() {
  return <section className="clean-section" aria-label="Creative work">
    <div className="research-card-grid creative-grid">{items.map(item => <article key={item.title} className="research-card"><figure className={"creative-media "+item.media}><Image src={base+item.image} alt={item.alt} width={400} height={260} /></figure><div className="research-card-body" style={{minHeight:0}}><p className="clean-label">{item.category}</p><h3>{item.title}</h3><a className="clean-link" href={item.href} target="_blank" rel="noopener noreferrer">{item.label} ↗</a>{item.title === "Wattpad" && <a className="clean-link" href="https://panagiotagrosdouli.github.io/books/" target="_blank" rel="noopener noreferrer">My books website ↗</a>}</div></article>)}</div>
    <p className="mt-4"><a className="clean-link" href="https://panagiotagrosdouli.github.io/" target="_blank" rel="noopener noreferrer">Academic website ↗</a></p>
  </section>;
}
