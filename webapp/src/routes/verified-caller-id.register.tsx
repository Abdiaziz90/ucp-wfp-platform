import { createFileRoute, Navigate } from "@tanstack/react-router";

/**
 * Registration is handled by the in-page modal (per product requirement).
 * Keep this route as a safe fallback for bookmarks/old links.
 */
export const Route = createFileRoute("/verified-caller-id/register")({
  component: () => <Navigate to="/verified-caller-id" />,
});
