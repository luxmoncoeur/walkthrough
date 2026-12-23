import { encodePath } from "./github";

/** Link to a file on github.com at a fixed commit, optionally to a line range. */
export function githubUrl(owner: string, repo: string, sha: string, path: string, lines?: { start: number; end: number }) {
  const url = `https://github.com/${owner}/${repo}/blob/${encodePath(sha)}/${encodePath(path)}`;
  return lines ? `${url}?plain=1#L${lines.start}-L${lines.end}` : url;
}
