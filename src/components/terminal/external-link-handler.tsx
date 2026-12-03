"use client";

import * as React from "react";
import { toast } from "sonner";


export function ExternalLinkHandler() {
  React.useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest?.("a") as HTMLAnchorElement | null;
      if (!anchor || anchor.dataset.externalHandled === "1") return;
      let href: string | null = null;
      try {
        href = anchor.getAttribute("href");
      } catch {
        return;
      }
      if (!href) return;
      let url: URL;
      try {
        url = new URL(href, window.location.href);
      } catch {
        return;
      }
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (url.origin === window.location.origin) return;
      anchor.dataset.externalHandled = "1";
      event.preventDefault();
      event.stopPropagation();
      const original = href;
      const done = () => {
        delete anchor.dataset.externalHandled;
      };
      fetch("/api/open-external", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: original }),
      })
        .then((r) => r.json())
        .then((d: { ok?: boolean; url?: string | null; error?: string }) => {
          done();
          if (d && d.ok) {
            toast.success("Opened in your browser", {
              description: original.length > 80 ? `${original.slice(0, 77)}…` : original,
            });
          } else {
            toast.error("Could not open the link", {
              description: `${(d?.error ?? "unknown error").slice(0, 120)} — copy it instead: ${original}`,
              duration: 12_000,
            });
          }
        })
        .catch(() => {
          done();
          toast.error("Could not open the link", {
            description: `The open request failed — copy it instead: ${original}`,
            duration: 12_000,
          });
        });
    };
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
    };
  }, []);
  return null;
}
