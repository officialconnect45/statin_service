export const site = {
  name: "Statin",
  url: "https://build.statin.io",
  email: "hello@statin.io",
  address: {
    street: "Tartu mnt 67/1-13b",
    city: "Tallinn",
    country: "Estonia",
  },
  title: "Statin · AI transformation for businesses and products",
  description:
    "Statin is an AI transformation company. We bring AI into businesses and products: custom models, LLM features, AI agents, and automation, engineered into the web apps, mobile apps, and systems your team already runs on.",
  short:
    "An AI transformation company: custom models, AI agents, and AI-powered products, engineered into the systems your business runs on.",
  year: 2026,
  twitter: "@statin_26",
} as const;

export type SocialLink = {
  id: "linkedin" | "x" | "instagram";
  label: string;
  handle: string;
  href: string;
  detail: string;
};

export const social: SocialLink[] = [
  {
    id: "linkedin",
    label: "LinkedIn",
    handle: "/company/statin",
    href: "https://www.linkedin.com/company/statin/posts/?feedView=all",
    detail: "Company updates, technology, and insights.",
  },
  {
    id: "x",
    label: "X",
    handle: "@statin_26",
    href: "https://x.com/statin_26",
    detail: "Product updates and conversations.",
  },
  {
    id: "instagram",
    label: "Instagram",
    handle: "@statin.io",
    href: "https://www.instagram.com/statin.io/",
    detail: "Behind the scenes, culture, and visual stories.",
  },
];

export type NavLink = { href: string; label: string; detail?: string };

export const companyNav: NavLink[] = [
  { href: "/about", label: "About", detail: "Why Statin exists and what we believe." },
  { href: "/approach", label: "Our approach", detail: "How an engagement runs, step by step." },
];

export const footerNav: NavLink[] = [
  { href: "/services", label: "Solutions" },
  { href: "/work", label: "Work" },
  { href: "/approach", label: "Approach" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

/** Headline numbers shown in the home hero; edit them here. */
export const stats = [
  { value: 60, suffix: "+", label: "Projects completed" },
  { value: 45, suffix: "+", label: "Happy clients" },
  { value: 98, suffix: "%", label: "Success rate" },
] as const;
