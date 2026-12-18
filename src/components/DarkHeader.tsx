import type { ReactNode } from "react";

// Full-width black band for a page's title and intro, like the section
// headers on the Wake Up Wednesday site. A small gold label sits above the
// title. Text inside is turned white so pages can pass their usual markup.
// An optional black-and-white photo sits behind it, dimmed so text stays readable.
export function DarkHeader({ label, photo, children }: { label: string; photo?: string; children: ReactNode }) {
  return (
    <section className="relative isolate left-1/2 w-screen -translate-x-1/2 overflow-hidden bg-[#101010] px-4 py-7 text-white [&_h1]:text-white [&_p]:text-white/80 [&_strong]:text-white">
      {photo && (
        <img src={photo} alt="" aria-hidden className="absolute inset-0 -z-10 h-full w-full object-cover opacity-30 grayscale" />
      )}
      <div className="mx-auto w-full max-w-xl sm:px-1 lg:max-w-4xl">
        <span className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-[#FFBD2E]">{label}</span>
        {children}
      </div>
    </section>
  );
}
