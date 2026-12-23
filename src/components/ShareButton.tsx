"use client";

import { useEffect, useRef, useState } from "react";
import { Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ShareButton({ hash }: { hash: string }) {
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    const url = new URL(window.location.href);
    url.hash = hash;
    url.searchParams.delete("sabotage");
    let result = "Link copied";
    try {
      await navigator.clipboard.writeText(url.href);
    } catch {
      result = "Copy failed. Allow clipboard access and try again.";
    }
    clearTimeout(timer.current);
    setMessage(result);
    timer.current = setTimeout(() => setMessage(""), 4000);
  }

  return (
    <span className="inline-flex items-center gap-2">
      <Button type="button" variant="outline" size="lg" onClick={copy} className="border-input">
        <Link2 data-icon="inline-start" aria-hidden="true" />
        Copy link to this tour
      </Button>
      {/* Outside the button: live regions inside buttons aren't reliably announced. */}
      <span role="status" className="text-sm text-muted-foreground empty:hidden">
        {message}
      </span>
    </span>
  );
}
