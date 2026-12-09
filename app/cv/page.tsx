import type { Metadata } from "next";
import { PrintCvButton } from "@/components/portfolio/PrintCvButton";
import { Footer } from "@/components/portfolio/Footer";
import { SiteNav } from "@/components/portfolio/SiteNav";

export const metadata: Metadata = { title: "Curriculum vitae" };

const accent = "text-[var(--accent)]";
const link = "text-[var(--accent)] underline-offset-4 transition hover:underline";

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section className="workspace-cv-section">
      <div className="grid gap-6 sm:grid-cols-[210px_1fr]">
        <h2 className={`pt-0.5 font-mono text-[11px] font-semibold uppercase tracking-[0.24em] ${accent}`}>{label}</h2>
        <div>{children}</div>
      </div>
    </section>
  );
}

const skills = [
  ["Robotics & autonomy", ["Visual-Inertial Odometry", "SLAM", "Sensor Fusion", "Motion Planning", "ROS 2", "Navigation"]],
  ["Machine learning & vision", ["Python", "PyTorch", "Computer Vision", "Trajectory Prediction", "Uncertainty-Aware Evaluation", "Data Analysis"]],
  ["Programming & tools", ["NumPy", "Pandas", "OpenCV", "Matplotlib", "Git", "Linux", "Docker", "Reproducible Experiments"]],
];

export default function CVPage() {
  return (
    <main id="cv" className="folio clean-portfolio clean-document pg-inner pg-cv">
      <SiteNav />
      <div className="clean-wrap pg-cv-sheet">
        <div className="p-0">
          <div className="workspace-page-header flex flex-wrap items-start justify-between gap-6 pb-10">
            <div>
              <p className={`mb-4 font-mono text-xs font-bold uppercase tracking-[0.26em] ${accent}`}>05 / Curriculum Vitae</p>
              <h1 className="font-serif text-4xl leading-tight tracking-tight text-[var(--foreground)] md:text-5xl">Panagiota Grosdouli</h1>
              <p className="mt-3 text-[var(--muted)]">Electrical &amp; Computer Engineer · Integrated MEng</p>
            </div>
            <a href="https://www.linkedin.com/in/panagiota-g-b468b0201" target="_blank" rel="noopener noreferrer" className="focus-ring mt-2 inline-flex items-center rounded-full border border-[var(--accent)] px-5 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent)] transition hover:bg-[var(--accent)] hover:text-[var(--background)]">
              LinkedIn profile
            </a>
            <PrintCvButton />
          </div>

          <Section label="Profile">
            <p className="max-w-3xl text-base leading-8 text-[var(--muted)]">
              Electrical and Computer Engineer (Integrated MEng, 2026), with experience in machine learning, computer vision and robotic perception.
            </p>
          </Section>


          <Section label="Education">
            <div className="pg-cv-record">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <h2 className="text-lg font-semibold tracking-tight text-[var(--foreground)]">Five-year Diploma in Electrical & Computer Engineering (Integrated Master&apos;s level)</h2>
                <span className="mt-1.5 shrink-0 font-mono text-xs text-[var(--muted)]">2020–2026</span>
              </div>
              <p className="mt-1 text-sm text-[var(--muted)]">Democritus University of Thrace, Xanthi, Greece</p>
              <p className="mt-2 text-sm italic text-[var(--muted)]">Diploma thesis (10/10): Trajectory Prediction of Vulnerable Road Users at Smart Intersections for Road Safety and Autonomous Driving Applications. Overall grade: 7.58/10.</p>
            </div>
          </Section>

          <Section label="Industry Experience">
            <div className="pg-cv-record">
              <h2 className="text-lg font-semibold">OZZIE Robotics — Robotics and Computer Vision Internship</h2>
              <p className="mt-1 text-sm text-[var(--muted)]">July–August 2025 · Thessaloniki, Greece</p>
              <p className="mt-3 text-sm leading-7 text-[var(--muted)]">Curated and annotated a task-specific dataset, trained and evaluated a YOLO-based semantic segmentation model, and contributed to the scene-understanding pipeline for an autonomous delivery robot.</p>
            </div>
          </Section>



          <Section label="Selected research">
            <div className="pg-cv-record"><h3 className="font-semibold">Trajectory Prediction of Vulnerable Road Users at Smart Intersections for Road Safety and Autonomous Driving Applications</h3><p className="mt-2 text-sm">Deterministic and probabilistic vulnerable road-user trajectory forecasting; experimental methodology and limitations are documented in the portfolio.</p></div>
            <div className="pg-cv-record mt-5"><h3 className="font-semibold">DynNav · Independent robotics research</h3><p className="mt-2 text-sm">Recoverability-aware navigation and controlled software-simulation evaluation.</p></div>
          </Section>
          <Section label="Technical skills">
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {skills.map(([category, items]) => (
                <div key={category as string} className="pg-cv-record">
                  <p className="mb-3 font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-[var(--accent)]">{category as string}</p>
                  <ul className="space-y-2">
                    {(items as string[]).map((skill) => (
                      <li key={skill} className="text-sm text-[var(--muted)]">{skill}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Section>



          <Section label="Contact">
            <div className="space-y-2 text-sm">
              <p><span className="inline-block w-32 font-mono text-xs text-[var(--muted)]">Email</span><a href="mailto:p.g2a15@gmail.com" className={link}>p.g2a15@gmail.com</a></p>
              <p><span className="inline-block w-32 font-mono text-xs text-[var(--muted)]">GitHub</span><a href="https://github.com/panagiotagrosdouli" target="_blank" rel="noreferrer" className={link}>github.com/panagiotagrosdouli</a></p>
            </div>
          </Section>
        </div>
      </div>
      <Footer />
    </main>
  );
}
