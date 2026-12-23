import { useEffect, useRef, useState } from "react";
import { MALFORMED, userMessage } from "./errors";

/**
 * The model sometimes writes a broken tool call; asking again almost always works, so do that once, unprompted.
 * Returns `error`, or undefined while that automatic retry hasn't finished yet.
 */
export function useRetryOnce(error: Error | undefined, regenerate: () => Promise<void>): Error | undefined {
  const tried = useRef(false);
  const [done, setDone] = useState(false);
  const malformed = !!error && userMessage(error) === MALFORMED;
  useEffect(() => {
    if (!malformed || tried.current) return;
    tried.current = true;
    void regenerate().finally(() => setDone(true));
  }, [malformed, regenerate]);
  return malformed && !done ? undefined : error;
}
