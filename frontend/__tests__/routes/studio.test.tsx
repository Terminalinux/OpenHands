import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Site } from "#/components/features/studio/site";
import {
  parseOrigin,
  forgetArchive,
  selectedArchive,
  selectArchive,
} from "#/components/features/studio/handoff";
import {
  decodeRequest,
  importBrief,
  loadDrafts,
  parseBrief,
  protocol,
  storeName,
} from "#/components/features/studio/workspace";

const origin = "https://work.example.org";
const task = {
  id: 1,
  role: "Developer",
  mode: "edit",
  title: "Add a search endpoint",
  depends_on: [],
};
const brief = { goal: "Ship search", tasks: [task] };
const jsonFile = (payload: object) => {
  const text = JSON.stringify(payload);
  return Object.assign(new File([text], "file.json"), {
    text: async () => text,
  });
};

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("Studio workspace", () => {
  it("accepts only a secure origin or local development loopback", () => {
    for (const value of [
      null,
      "https://",
      "http://network.test",
      "https://u:p@work.test",
      "https://work.test/token",
      "https://work.test?key=x",
      "https://work.test#fragment",
      "javascript:alert(1)",
      "*",
    ]) {
      expect(parseOrigin(value)).toBe("");
    }
    expect(parseOrigin(origin + "/")).toBe(origin);
    expect(parseOrigin("http://127.0.0.1:3100")).toBe("http://127.0.0.1:3100");
  });

  it("strips execution data from both message and file imports", async () => {
    const untrusted = {
      ...brief,
      tasks: [{ ...task, command: "anything" }],
      deploy: "anything",
      approval: true,
      verify: "anything",
      llm_model: "other",
    };
    expect(
      decodeRequest({ action: "plan", brief: untrusted, approved: true }),
    ).toEqual({ action: "plan", brief });
    expect(decodeRequest({ action: "deploy", brief })).toBeNull();
    expect(decodeRequest({ action: "approve" })).toBeNull();
    expect(
      await importBrief(jsonFile({ ...untrusted, format: protocol })),
    ).toEqual(brief);
    expect(await importBrief(jsonFile({ ...untrusted, version: 1 }))).toEqual({
      ...brief,
      goal: "",
    });
    await expect(
      importBrief(
        jsonFile({ format: protocol, goal: "x".repeat(140000), tasks: [] }),
      ),
    ).rejects.toThrow();
  });

  it("keeps the original ZIP only in memory for the matching conversation", () => {
    const file = new File(["zip"], "project.zip");
    const transfer = decodeRequest({ action: "plan", file, brief });
    expect(transfer).toEqual({ action: "plan", brief, file });
    for (const invalid of [
      new File([], "empty.zip"),
      new File(["hi"], "plan.txt"),
      { name: "project.zip", size: 12 },
      null,
    ]) {
      expect(
        decodeRequest({ action: "plan", file: invalid, brief }),
      ).toBeNull();
    }
    selectArchive("id-a", file);
    expect(selectedArchive("id-b")).toBeUndefined();
    expect(selectedArchive("id-a")).toBe(file);
    forgetArchive("id-a");
    expect(selectedArchive("id-a")).toBeUndefined();
    expect(localStorage.length).toBe(0);
  });

  it("rejects broken dependencies, cycles and common secrets", () => {
    for (const item of [
      { ...brief, tasks: [{ ...task, depends_on: [1] }] },
      { ...brief, tasks: [{ ...task, depends_on: [2] }] },
      { ...brief, tasks: [task, task] },
      { ...brief, tasks: [{ ...task, mode: "deploy" }] },
      { ...brief, goal: "api_key=do-not-store-me" },
      { ...brief, tasks: [{ ...task, title: "Bearer abcdefgh12345" }] },
    ]) {
      expect(() => parseBrief(item)).toThrow();
      expect(decodeRequest({ action: "plan", brief: item })).toBeNull();
    }
  });

  it("recovers valid drafts without restoring settings, secrets or invalid dates", () => {
    const item = { id: "a", updated: 444, ...brief };
    localStorage.setItem(
      storeName,
      JSON.stringify([
        { ...item, updated: 1e20 },
        { ...item, goal: "token=example1234" },
        { ...item, deploy: "do not use" },
        null,
      ]),
    );
    expect(loadDrafts()).toEqual([item]);
    localStorage.setItem(storeName, "broken");
    expect(loadDrafts()).toEqual([]);
  });

  it("allows planning and search while the server is offline", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <Site
        config={{
          origin,
          download: "/ViAib.zip",
          installGuide: "https://example.org/DEPLOY.ru.md",
        }}
      />,
    );
    expect(container.querySelector(".st-logo")).toHaveTextContent("ViAib");
    expect(container.querySelector(".st-mobile-brand")).toHaveTextContent(
      "ViAib",
    );
    const artwork = container.querySelectorAll(
      'svg.vi-art[aria-hidden="true"]',
    );
    expect(artwork).toHaveLength(6);
    expect(
      new Set(Array.from(artwork, (svg) => svg.getAttribute("class"))).size,
    ).toBe(6);
    await user.click(screen.getByRole("button", { name: /Feature delivery/ }));
    await user.type(screen.getByLabelText("PRODUCTION$GOAL"), "Calendar sync");
    await user.click(screen.getByRole("button", { name: "Save plan" }));
    expect(loadDrafts()[0]).toMatchObject({
      goal: "Calendar sync",
      tasks: [
        expect.anything(),
        expect.anything(),
        expect.objectContaining({ mode: "review" }),
      ],
    });
    await user.keyboard("{Control>}k{/Control}");
    await user.type(screen.getByRole("searchbox"), "CALENDAR");
    expect(screen.getByText("Calendar sync")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Downloads" }));
    for (const name of ["ViAib.zip", "ViAib-Cloudflare.zip"]) {
      const link = screen.getByRole("link", { name });
      expect(link).toHaveAttribute("href", `/${name}`);
      expect(link).toHaveAttribute("download");
    }
    expect(
      screen.getByRole("link", { name: "Installation guide" }),
    ).toHaveAttribute("href", "https://example.org/DEPLOY.ru.md");
    expect(screen.getByRole("link", { name: /SHA-256/ })).toHaveAttribute(
      "href",
      "/SHA256SUMS.txt",
    );
    expect(container.querySelector("iframe")).toBeNull();
  });

  it("pins the configured server and waits for the correct origin, frame and nonce before sending a draft", async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      "oh-studio-server",
      JSON.stringify("https://untrusted.example.org"),
    );
    const { container } = render(<Site config={{ origin }} />);
    await user.click(screen.getByRole("button", { name: "Create a plan" }));
    await user.type(screen.getByLabelText("PRODUCTION$GOAL"), "Private goal");
    await user.click(screen.getByRole("button", { name: "Review in ViAib" }));
    const frame = container.querySelector("iframe")!;
    const target = frame.contentWindow!;
    const url = new URL(frame.src);
    const nonce = url.searchParams.get("studio");
    expect(url.origin).toBe(origin);
    expect(decodeURI(url.href)).not.toContain("Private goal");
    const send = vi.spyOn(target, "postMessage").mockImplementation(() => {});
    const ready = { protocol, kind: "ready", nonce };
    const packet = (from: string, source: Window, data: object) => {
      fireEvent(
        window,
        new MessageEvent("message", { origin: from, source, data }),
      );
    };
    packet("https://other.example.org", target, ready);
    packet(origin, window, ready);
    packet(origin, target, { ...ready, nonce: "wrong" });
    packet(origin, target, { ...ready, kind: "accepted" });
    expect(send).not.toHaveBeenCalled();
    expect(frame).not.toBeVisible();
    packet(origin, target, ready);
    packet(origin, target, ready);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "open",
        nonce,
        intent: {
          action: "plan",
          brief: { goal: "Private goal", tasks: [] },
          file: undefined,
        },
      }),
      origin,
    );
    packet(origin, target, { ...ready, kind: "accepted" });
    await waitFor(() => expect(frame).toBeVisible());
    await user.click(screen.getByRole("button", { name: "Back to ViAib" }));
    expect(screen.getByLabelText("PRODUCTION$GOAL")).toHaveValue(
      "Private goal",
    );
  });
});
