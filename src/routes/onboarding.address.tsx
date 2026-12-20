import { createFileRoute, redirect } from "@tanstack/react-router";

// New accounts used to be asked "Where do you live?" here, but nothing in the
// app used the address. Sign-up dropped the step in December 2026; old links
// land on the start page.
export const Route = createFileRoute("/onboarding/address")({
  beforeLoad: () => {
    throw redirect({ to: "/", replace: true });
  },
});
