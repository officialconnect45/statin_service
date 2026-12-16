import Image from "next/image";
import type { CSSProperties } from "react";
import { TestimonialCarousel } from "@/components/testimonials/testimonial-carousel";
import { Container } from "@/components/ui/container";
import { ArrowUpRightIcon } from "@/components/ui/icons";
import { SectionHeading } from "@/components/ui/typography";
import { getPublishedTestimonials } from "@/lib/testimonials";

/** Client products Statin designed and built. Shown alongside the testimonials. */
const clientProducts = [
  {
    name: "Bleiben",
    url: "https://bleiben.co.in/",
    host: "bleiben.co.in",
    logo: "/clients/bleiben.svg",
    category: "Hospitality SaaS",
    summary:
      "A channel manager for homestays, villas, and holiday homes. Keeps Airbnb, Booking.com, Vrbo, and direct bookings in sync on one live calendar, with a booking site, unified inbox, and profit tracking.",
    tags: ["Channel sync", "Web + mobile", "Direct bookings"],
  },
  {
    name: "Scanee",
    url: "https://scanee.statin.io/",
    host: "scanee.statin.io",
    logo: "/clients/scanee.svg",
    category: "Restaurant tech",
    summary:
      "QR ordering for restaurants. Guests scan, browse a photo menu, and order from the table; the kitchen gets a real-time order board and kitchen-ready tickets.",
    tags: ["QR ordering", "Live order board", "Kitchen tickets"],
  },
];

/** Published testimonials from /admin/testimonials, plus client products we built. */
export async function Testimonials() {
  const testimonials = await getPublishedTestimonials();

  return (
    <section
      id="testimonials"
      aria-labelledby="testimonials-title"
      className="relative overflow-hidden bg-paper-deep py-24 md:py-32"
    >
      <div aria-hidden="true" className="aurora">
        <span
          className="orb top-[30%] left-[10%] h-80 w-80 bg-indigo-300"
          style={{ "--o": 0.4, "--dx": "60px", "--dy": "40px" } as CSSProperties}
        />
        <span
          className="orb right-[8%] bottom-[5%] h-96 w-96 bg-fuchsia-200"
          style={{ "--o": 0.5, "--dx": "-50px", "--dy": "-30px", "--delay": "-6s" } as CSSProperties}
        />
      </div>

      <Container className="relative">
        <div className="mx-auto max-w-3xl text-center">
          <SectionHeading
            id="testimonials-title"
            eyebrow="Clients & testimonials"
            title="What teams say about Statin."
            className="flex flex-col items-center [&_h2]:mx-auto"
          />
          <p data-reveal className="t-lede mx-auto mt-6 max-w-xl text-ink-soft">
            Founders and teams on what it is like to build with Statin, and the client products we have shipped.
          </p>
        </div>

        {testimonials.length > 0 ? (
          <div data-reveal className="mt-16">
            <TestimonialCarousel
              items={testimonials.map((item) => ({
                id: item.id,
                name: item.name,
                description: item.description,
                quote: item.quote,
                logo: item.logo,
                highlight: item.highlight,
              }))}
            />
          </div>
        ) : null}

        <div className="mt-16">
          <p data-reveal className="t-eyebrow text-center text-cobalt">
            Client products built by Statin
          </p>
          <ul className="mx-auto mt-8 grid max-w-5xl gap-4 md:grid-cols-2">
            {clientProducts.map((product, index) => (
              <li key={product.name} data-reveal style={{ "--d": index * 90 } as CSSProperties}>
                <a
                  href={product.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="card-premium group relative flex h-full flex-col overflow-hidden rounded-[1.75rem] bg-white p-7 md:p-9"
                >
                  <span aria-hidden="true" className="bg-brand absolute inset-x-0 top-0 h-1" />
                  <span className="flex items-center gap-4">
                    <Image
                      src={product.logo}
                      alt={`${product.name} logo`}
                      width={48}
                      height={48}
                      className="h-12 w-12 shrink-0 rounded-2xl shadow-[0_10px_24px_-12px_rgb(15_23_42/0.45)]"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block font-[family-name:var(--font-display)] text-xl font-semibold tracking-tight text-ink">
                        {product.name}
                      </span>
                      <span className="block text-sm text-mist">{product.category}</span>
                    </span>
                    <ArrowUpRightIcon className="h-4 w-4 shrink-0 text-cobalt transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                  <span className="mt-6 block flex-1 text-base leading-relaxed text-ink-soft">{product.summary}</span>
                  <span className="mt-6 flex flex-wrap gap-2">
                    {product.tags.map((tag) => (
                      <span key={tag} className="rounded-full border border-line px-3 py-1 text-xs text-ink-soft">
                        {tag}
                      </span>
                    ))}
                  </span>
                  <span className="mt-6 border-t border-line pt-5 font-mono text-xs text-cobalt">{product.host}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}
