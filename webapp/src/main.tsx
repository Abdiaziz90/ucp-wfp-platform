import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";

import { getRouter } from "./router";
import { hydrateFromApi, hydrateUnitBalances } from "./lib/telecom-data";
import "./styles.css";

async function start() {
  try {
    await Promise.all([hydrateFromApi(), hydrateUnitBalances()]);
  } catch (error) {
    console.error("[UCP] Failed to load dataset from API:", error);
  }

  const router = getRouter();
  const root = document.getElementById("root");
  if (!root) throw new Error("#root element not found");

  createRoot(root).render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  );
}

void start();
