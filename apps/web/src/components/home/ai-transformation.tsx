import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Container } from "@/components/ui/container";
import { ArrowIcon } from "@/components/ui/icons";
import { SectionHeading } from "@/components/ui/typography";

type Pillar = {
  index: string;
  eyebrow: string;
  title: string;
  detail: string;
  points: string[];
  icon: ReactNode;
};

const pillars: Pillar[] = [
  {
    index: "01",
    eyebrow: "Business AI transformation",
    title: "AI inside how your business runs.",
    detail:
      "We find the workflows where AI saves real hours, then build agents and automation that handle them end to end.",
    points: ["AI agents for operations, sales & support", "Document & data processing", "Decision support and forecasting"],
    icon: <path d="M3 16.5h14M5 13.5V9M10 13.5V5M15 13.5v-6" />,
  },
  {
    index: "02",
    eyebrow: "Product AI transformation",
    title: "AI your customers can feel.",
    detail:
      "We put AI into the product itself: copilots, smart search, recommendations, and features that make it stand out.",
    points: ["In-app copilots & assistants", "RAG search over your content", "Personalisation & recommendations"],
    icon: <path d="M3 5.5h14v9H3zM3 8.5h14M7 17.5h6M8 11.5l1.5 1.5L13 10" />,
  },
  {
    index: "03",
    eyebrow: "Custom AI models",
    title: "Models built on your data.",
    detail:
      "When off-the-shelf isn't enough, we fine-tune and train models for your domain and deploy them privately and securely.",
    points: ["Fine-tuned LLMs & classifiers", "Vision, speech & prediction models", "Evaluation, monitoring & private hosting"],
    icon: (
      <path d="M10 2.5v3M10 14.5v3M2.5 10h3M14.5 10h3M5.2 5.2l2 2M12.8 12.8l2 2M14.8 5.2l-2 2M7.2 12.8l-2 2M10 7.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Z" />
    ),
  },
];

const steps = [
  { name: "Assess", detail: "AI readiness, data audit, and the use cases worth doing first." },
  { name: "Prototype", detail: "A working proof of concept with clear success metrics." },
  { name: "Build & integrate", detail: "Models, agents, and features wired into your systems." },
  { name: "Scale", detail: "Monitoring, evaluation, and continuous improvement in production." },
];

/** Home section: what "AI transformation" means at Statin. */
export function AiTransformation() {
  return (
    <section id="ai-transformation" aria-labelledby="ai-title" className="relative overflow-hidden bg-white py-24 md:py-32">
      <Container>
        <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
          <SectionHeading
            id="ai-title"
            eyebrow="AI transformation"
            title="We put AI to work in your business and your product."
            className="lg:col-span-7"
          />
          <p data-reveal className="t-lede text-ink-soft lg:col-span-5">
            Not a chatbot bolted on the side. Statin redesigns workflows and products around AI, builds custom models on
            your data, and engineers them into the systems your team already uses.
          </p>
        </div>

        <ul className="mt-16 grid gap-4 lg:grid-cols-3">
          {pillars.map((pillar, index) => (
            <li
              key={pillar.index}
              data-reveal
              style={{ "--d": index * 90 } as CSSProperties}
              className="card-premium group relative flex flex-col overflow-hidden rounded-3xl p-7 md:p-9"
            >
              <span
                aria-hidden="true"
                className="bg-brand absolute inset-x-0 top-0 h-1 origin-left scale-x-0 transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-x-100"
              />
              <div className="flex items-center justify-between">
                <span className="bg-brand flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-[0_10px_24px_-10px_rgb(91_70_240/0.8)]">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 20 20"
                    className="h-5 w-5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    {pillar.icon}
                  </svg>
                </span>
                <span className="font-mono text-xs text-mist">{pillar.index}</span>
              </div>
              <p className="t-eyebrow mt-7 text-cobalt">{pillar.eyebrow}</p>
              <h3 className="mt-3 font-[family-name:var(--font-display)] text-2xl font-semibold tracking-tight text-ink">
                {pillar.title}
              </h3>
              <p className="mt-3 text-base leading-relaxed text-ink-soft">{pillar.detail}</p>
              <ul className="mt-6 space-y-2.5 border-t border-line pt-6 text-sm text-ink-soft">
                {pillar.points.map((point) => (
                  <li key={point} className="flex gap-3">
                    <span aria-hidden="true" className="mt-2 h-1 w-3 shrink-0 bg-cobalt" />
                    {point}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>

        {/* How a transformation runs */}
        <div
          data-reveal
          className="relative mt-6 overflow-hidden rounded-3xl bg-night p-7 text-white shadow-[0_50px_100px_-45px_rgb(79_70_229/0.7)] md:p-10"
        >
          <div aria-hidden="true" className="bg-grid absolute inset-0 opacity-60" />
          <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="t-eyebrow text-signal">How an AI transformation runs</p>
              <p className="mt-3 max-w-xl font-[family-name:var(--font-display)] text-2xl font-semibold tracking-tight">
                From first idea to AI in production, in measured steps.
              </p>
            </div>
            <Link
              href="/services/ai-transformation"
              className="group inline-flex items-center gap-2 text-sm font-medium text-signal"
            >
              <span className="link-line">Explore AI transformation</span>
              <ArrowIcon className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
          </div>
          <ol className="relative mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, index) => (
              <li key={step.name} className="rounded-2xl border border-night-line bg-white/[0.03] p-5">
                <span className="font-mono text-[11px] tracking-[0.14em] text-fog">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <p className="mt-2 font-semibold">{step.name}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-fog">{step.detail}</p>
              </li>
            ))}
          </ol>
        </div>
      </Container>
    </section>
  );
}
