"use client";

import { Printer } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * Print / save as PDF.
 *
 * `window.print()` is the whole implementation: the browser's own dialog offers
 * "Save as PDF" everywhere, so there is no export library to install and no
 * server round trip. The print stylesheet in `app/globals.css` hides the shell
 * and opens every collapsed answer, so what comes out is the guide and not a
 * screenshot of an app.
 */
export function PrintButton({ label = "Print guide" }: { label?: string }) {
  return (
    <Button type="button" variant="secondary" onClick={() => window.print()}>
      <Printer aria-hidden="true" className="size-4" />
      {label}
    </Button>
  );
}
