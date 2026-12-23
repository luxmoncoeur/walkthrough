"use client";

import { useId, useState } from "react";
import { Input } from "@/components/ui/input";

type Dir = { dirs: Map<string, Dir>; files: string[] };

function buildTree(paths: string[]): Dir {
  const root: Dir = { dirs: new Map(), files: [] };
  for (const path of paths) {
    const parts = path.split("/");
    const name = parts.pop()!;
    let dir = root;
    for (const part of parts) {
      if (!dir.dirs.has(part)) dir.dirs.set(part, { dirs: new Map(), files: [] });
      dir = dir.dirs.get(part)!;
    }
    dir.files.push(name);
  }
  return root;
}

function countFiles(dir: Dir): number {
  let n = dir.files.length;
  for (const child of dir.dirs.values()) n += countFiles(child);
  return n;
}

type Selection = { selected?: string; onSelectFile?: (path: string) => void };
type ListProps = Selection & { dir: Dir; depth: number; prefix: string };

const rowFocus =
  "rounded-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring";

function DirList({ dir, depth, prefix, selected, onSelectFile }: ListProps) {
  return (
    <ul className={depth > 0 ? "ml-2 border-l pl-2" : undefined}>
      {[...dir.dirs].map(([name, child]) => (
        <Folder
          key={name}
          name={name}
          dir={child}
          depth={depth}
          prefix={prefix}
          selected={selected}
          onSelectFile={onSelectFile}
        />
      ))}
      {dir.files.map((name) => {
        const path = prefix + name;
        const isSelected = path === selected;
        return (
          <li key={name}>
            <button
              type="button"
              title={path}
              aria-current={isSelected ? "true" : undefined}
              onClick={() => onSelectFile?.(path)}
              className={`flex w-full items-center py-1 text-left ${rowFocus} ${isSelected ? "font-medium text-primary" : "text-foreground"}`}
            >
              {/* Square marker: the selection isn't shown by color alone. */}
              <span aria-hidden="true" className="flex w-5 shrink-0 justify-center">
                {isSelected && <span className="size-1.5 bg-primary" />}
              </span>
              <span className="truncate">{name}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Folder({ name, dir, depth, prefix, selected, onSelectFile }: ListProps & { name: string }) {
  const [open, setOpen] = useState(depth === 0);
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`flex w-full items-center gap-1 py-1 text-left ${rowFocus}`}
      >
        <span aria-hidden="true" className="w-5 shrink-0 text-center text-muted-foreground">
          {open ? "▾" : "▸"}
        </span>
        <span className="truncate font-medium">{name}/</span>
        <span className="ml-auto pl-2 text-xs text-muted-foreground tabular-nums">{countFiles(dir)}</span>
      </button>
      {open && (
        <DirList
          dir={dir}
          depth={depth + 1}
          prefix={`${prefix}${name}/`}
          selected={selected}
          onSelectFile={onSelectFile}
        />
      )}
    </li>
  );
}

export default function FileTree({
  files,
  totalFiles,
  truncated,
  selected,
  onSelectFile,
}: Selection & {
  files: string[];
  totalFiles: number;
  truncated: boolean;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const matches = needle ? files.filter((path) => path.toLowerCase().includes(needle)) : [];
  return (
    <div className="text-sm">
      <label htmlFor={id} className="sr-only">
        Filter files
      </label>
      <Input
        id={id}
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Filter by name or folder"
        autoComplete="off"
        spellCheck={false}
        className="h-11 bg-card"
      />
      <p aria-live="polite" className="mt-2 text-xs text-muted-foreground tabular-nums">
        {needle
          ? `${matches.length} ${matches.length === 1 ? "match" : "matches"}`
          : truncated
            ? `Showing ${files.length} of ${totalFiles} files`
            : `${totalFiles} ${totalFiles === 1 ? "file" : "files"}`}
      </p>
      <div
        role="region"
        aria-label="Repository files"
        tabIndex={0}
        className="mt-2 max-h-80 overflow-auto rounded-lg border bg-card p-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {needle ? (
          <ul>
            {matches.map((path) => (
              <li key={path}>
                <button
                  type="button"
                  aria-current={path === selected ? "true" : undefined}
                  onClick={() => onSelectFile?.(path)}
                  className={`w-full px-1 py-1 text-left break-all ${rowFocus} ${path === selected ? "font-medium text-primary" : ""}`}
                >
                  {path}
                </button>
              </li>
            ))}
            {matches.length === 0 && <li className="px-1 py-1 text-muted-foreground">No file matches that.</li>}
          </ul>
        ) : (
          <DirList dir={buildTree(files)} depth={0} prefix="" selected={selected} onSelectFile={onSelectFile} />
        )}
      </div>
    </div>
  );
}
