import Image from "next/image";
import Link from "next/link";
import { featuredStudies } from "@/data/featuredResearch";

const assetBase = process.env.GITHUB_ACTIONS === "true" ? "/pp" : "";

export function FeaturedStudyGrid() {
  return (
    <div className="grid gap-8 md:grid-cols-2 lg:gap-10">
      {featuredStudies.map((study) => (
        <Link key={study.href} href={study.href} className="group min-w-0">
          <figure>
            <div className="relative aspect-[16/10] overflow-hidden rounded-xl border border-[#d9e8ef] bg-[#edf6fa]">
              <Image
                src={assetBase + study.image}
                alt={study.alt}
                fill
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-contain transition-transform duration-500 group-hover:scale-[1.025]"
              />
            </div>
            <figcaption className="pt-4">
              <p className="text-[11px] font-semibold uppercase tracking-[.13em] text-[#167f98]">{study.eyebrow}</p>
              <h3 className="mt-2 font-serif text-3xl font-semibold leading-tight tracking-[-.035em] text-[#14274a] md:text-4xl">{study.title}</h3>
              <p className="mt-2 text-sm leading-6 text-[#546a82]">{study.description}</p>
              <p className="mt-3 text-xs text-[#647b90]">{study.provenance}</p>
            </figcaption>
          </figure>
        </Link>
      ))}
    </div>
  );
}
