"use client";

import { Agentation } from "agentation";

// Client wrapper around the agentation visual-feedback toolbar.
// Mounted once in the storefront layout so annotations work on every page.
export function AgentationToolbar() {
  return <Agentation />;
}
