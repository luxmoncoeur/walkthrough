// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BUSY, MALFORMED } from "@/lib/errors";
import { expectNoAxeViolations } from "@/test/axe";
import StopNotes from "./StopNotes";

let chat: { messages: unknown[]; status: string; error?: Error; sendMessage: ReturnType<typeof vi.fn>; regenerate: ReturnType<typeof vi.fn> };
vi.mock("@ai-sdk/react", () => ({ useChat: () => chat }));

const note = {
  explanation: "Parses the URL.",
  keyLines: [{ start: 3, end: 5, note: "Splits it." }, { start: 9, end: 9, note: "Returns." }],
  related: ["./types", "react"],
  linesRead: 10,
  totalLines: 2000,
};
const reply = (part: object) => [{ id: "a", role: "assistant", parts: [{ type: "tool-explainFile", ...part }] }];
const props = {
  owner: "o", repo: "r", sha: "a".repeat(40), lang: "ar" as const, path: "src/a.ts", files: ["src/a.ts", "src/types.ts"],
  auto: true, onExplained: vi.fn(), onSelectFile: vi.fn(), onShowLines: vi.fn(),
};

beforeEach(() => {
  chat = { messages: [], status: "ready", sendMessage: vi.fn(async () => {}), regenerate: vi.fn(async () => {}) };
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("StopNotes", () => {
  it("shows a saved note without an AI call, with working line and file links", async () => {
    const user = userEvent.setup();
    const { container } = render(<StopNotes {...props} saved={note} />);
    expect(screen.getByText("Parses the URL.").getAttribute("dir")).toBe("auto");
    await user.click(screen.getByRole("button", { name: "Lines 3–5" }));
    expect(props.onShowLines).toHaveBeenCalledWith(note.keyLines[0]);
    expect(screen.getByRole("link", { name: "Line 9 on GitHub" }).getAttribute("href")).toContain("/src/a.ts?plain=1#L9-L9");
    await user.click(screen.getByRole("button", { name: "src/types.ts" }));
    expect(props.onSelectFile).toHaveBeenCalledWith("src/types.ts");
    expect(screen.queryByText("react")).toBeNull();
    expect(screen.getByText(/Explained from the first 10 of 2,000 lines/)).toBeTruthy();
    expect(chat.sendMessage).not.toHaveBeenCalled();
    await expectNoAxeViolations(container);
  });

  it("waits before asking, so skipping past a stop costs nothing", async () => {
    const { unmount } = render(<StopNotes {...props} />);
    await new Promise((r) => setTimeout(r, 100));
    unmount();
    await new Promise((r) => setTimeout(r, 700));
    expect(chat.sendMessage).not.toHaveBeenCalled();
  });

  it("asks once for a stop that stays open, streams the text, then reports the result", async () => {
    const { container, rerender } = render(<StopNotes {...props} />);
    expect(screen.getByRole("status").textContent).toBe("Reading the code…");
    await waitFor(() => expect(chat.sendMessage).toHaveBeenCalledTimes(1));
    chat = { ...chat, status: "streaming", messages: reply({ state: "input-streaming", input: { explanation: "Parses th" } }) };
    rerender(<StopNotes {...props} />);
    expect(screen.getByText("Parses th")).toBeTruthy();
    await expectNoAxeViolations(container);
    chat = { ...chat, status: "ready", messages: reply({ state: "output-available", output: note }) };
    rerender(<StopNotes {...props} />);
    expect(props.onExplained).toHaveBeenCalledWith("src/a.ts", note);
  });

  it("asks before explaining a file off the route", async () => {
    const user = userEvent.setup();
    render(<StopNotes {...props} auto={false} />);
    expect(chat.sendMessage).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Explain this file" }));
    await waitFor(() => expect(chat.sendMessage).toHaveBeenCalledTimes(1));
  });

  it("shows a provider error with a retry", async () => {
    const user = userEvent.setup();
    chat = { ...chat, status: "error", error: new Error("Rate limit reached"), messages: [{ id: "u", role: "user", parts: [] }] };
    const { container } = render(<StopNotes {...props} />);
    expect(screen.getByRole("alert").textContent).toContain(BUSY);
    await expectNoAxeViolations(container);
    await user.click(screen.getByRole("button", { name: "Try the explanation again" }));
    expect(chat.regenerate).toHaveBeenCalledTimes(1);
  });

  it("retries broken model output once by itself, then shows the error", async () => {
    const broken = new Error("Failed to parse tool call arguments as JSON");
    chat = { ...chat, status: "error", error: broken, messages: [{ id: "u", role: "user", parts: [] }] };
    const { rerender } = render(<StopNotes {...props} />);
    expect(screen.queryByRole("alert")).toBeNull();
    expect((await screen.findByRole("alert")).textContent).toContain(MALFORMED);
    chat = { ...chat, error: new Error(broken.message) };
    rerender(<StopNotes {...props} />);
    expect(chat.regenerate).toHaveBeenCalledTimes(1);
  });
});
