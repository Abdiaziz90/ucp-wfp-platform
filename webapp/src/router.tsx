import { createRouter } from "@tanstack/react-router";

import { routeTree } from "./routeTree.gen";

export const getRouter = () =>
  createRouter({
    routeTree,
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
    basepath: "/",
  });

declare module "@tanstack/react-router" {
  interface HistoryState {
    flash?: string;
  }
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
