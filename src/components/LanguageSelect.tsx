"use client";

import { useId } from "react";
import { LANGUAGES, toLang, type Lang } from "@/lib/languages";

export default function LanguageSelect({
  value,
  onChange,
  className = "",
}: {
  value: Lang;
  onChange: (lang: Lang) => void;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={`flex items-center gap-2 text-sm ${className}`}>
      <label htmlFor={id} className="text-muted-foreground">
        Explain in
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(toLang(e.target.value))}
        className="h-11 rounded-lg border border-input bg-card px-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {Object.entries(LANGUAGES).map(([code, { native }]) => (
          <option key={code} value={code} lang={code}>
            {native}
          </option>
        ))}
      </select>
    </div>
  );
}
