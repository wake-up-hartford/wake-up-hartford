import type { ReactNode } from "react";

// Full-width black band for a page's title and intro, like the section
// headers on the Wake Up Wednesday site. A small gold label sits above the
// title. Text inside is turned white so pages can pass their usual markup.
export function DarkHeader({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="relative left-1/2 w-screen -translate-x-1/2 bg-[#101010] px-4 py-7 text-white [&_h1]:text-white [&_p]:text-white/75 [&_strong]:text-white">
      <div className="mx-auto w-full max-w-xl sm:px-1 lg:max-w-4xl">
        <span className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-[#FFBD2E]">{label}</span>
        {children}
      </div>
    </section>
  );
}
