import Link from "next/link";

const focusAreas = [
  "trajectory prediction in traffic scenes",
  "uncertainty-aware perception and state estimation",
  "risk-aware planning for autonomous systems",
];

export function HomeAbout() {
  return (
    <section id="about" className="border-t border-white/10 bg-stone-950 px-6 py-20 md:px-10 lg:px-12">
      <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[0.38fr_0.62fr]">
        <div>
          <p className="mb-4 text-xs font-bold uppercase tracking-[0.26em] text-emerald-400">About Panagiota</p>
          <h2 className="font-serif text-5xl leading-[0.94] tracking-[-0.05em] text-white md:text-6xl">
            A research profile with a personal signal.
          </h2>
        </div>

        <div>
          <p className="font-serif text-2xl leading-[1.45] tracking-[-0.02em] text-stone-200 md:text-3xl">
            I completed my Integrated MEng in Electrical &amp; Computer Engineering in 2026. I am drawn to robotics and autonomous systems that reason carefully under uncertainty and real-world complexity.
          </p>
          <p className="mt-7 max-w-2xl text-base leading-8 text-stone-400">
            My current thesis focuses on trajectory prediction for vulnerable road users. Around that core, I am building a research portfolio in SLAM, perception, UAV autonomy, and risk-aware navigation.
          </p>

          <div className="mt-8 grid gap-3 md:grid-cols-3">
            {focusAreas.map((area) => (
              <div key={area} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-xs leading-6 text-stone-300">
                {area}
              </div>
            ))}
          </div>

          <p className="mt-8 max-w-2xl text-base leading-8 text-stone-400">
            This website brings together the questions I explore, the methods I use, and the engineering work I have built.
          </p>

          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/research" className="rounded-full border border-emerald-400/50 px-5 py-3 text-sm font-medium text-emerald-300 transition hover:border-emerald-300 hover:text-emerald-200">
              Explore research
            </Link>
            <Link href="/contact" className="rounded-full border border-white/10 px-5 py-3 text-sm font-medium text-stone-300 transition hover:border-white/30 hover:text-white">
              Contact
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
