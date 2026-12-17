import { initials } from "@/lib/initials";

const TONES = ["bg-cobalt", "bg-violet-500", "bg-emerald-600", "bg-amber-500", "bg-sky-600", "bg-rose-500", "bg-fuchsia-600"];

function tone(seed: string) {
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return TONES[hash % TONES.length];
}

export function Avatar({ name, seed, size = "md" }: { name: string; seed?: string; size?: "sm" | "md" }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${tone(seed ?? name)} ${
        size === "sm" ? "h-6 w-6 text-[10px]" : "h-9 w-9 text-xs"
      }`}
    >
      {initials(name) || "?"}
    </span>
  );
}
