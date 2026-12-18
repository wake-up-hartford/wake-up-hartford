import { createFileRoute, redirect } from "@tanstack/react-router";

// The dashboard and the welcome page became one start page (/) in December
// 2026. Old links and bookmarks to /dashboard land there.
export const Route = createFileRoute("/dashboard")({
  beforeLoad: () => {
    throw redirect({ to: "/", replace: true });
  },
});
