import { beforeEach, describe, expect, it } from "vitest";
import { _reset, clearNotices, markAllRead, notices, notify, subscribe, unread } from "../notices";
import { shotNeeds } from "../needs";
import type { Job } from "../api";

describe("the messages kept this session", () => {
  beforeEach(() => _reset());
  it("keeps them newest first, each unread until the list is opened", () => {
    notify({ title: "Your media", text: "Placed 2 files." });
    notify({ title: "Can't play", text: "The soundtrack can't be played.", tone: "error" });
    expect(notices().map((n) => n.title)).toEqual(["Can't play", "Your media"]);
    expect(unread()).toBe(2);
    markAllRead();
    expect(unread()).toBe(0);
  });
  it("the same message twice in a row is one line, moved to now and unread again", () => {
    const a = notify({ title: "T", text: "same" });
    markAllRead();
    const b = notify({ title: "T", text: "same" });
    expect(notices()).toHaveLength(1);
    expect(b.id).toBe(a.id);
    expect(unread()).toBe(1);
  });
  it("keeps at most 50 and tells whoever listens", () => {
    let told = 0; const off = subscribe(() => told++);
    for (let i = 0; i < 60; i++) notify({ title: "n", text: String(i) });
    expect(notices()).toHaveLength(50);
    expect(notices()[0].text).toBe("59");
    expect(told).toBe(60);
    off(); clearNotices();
    expect(notices()).toHaveLength(0);
    expect(told).toBe(60);
  });
});

const job = (over: Partial<Job>): Job => ({ id: "j", shot_id: "s", plan: "p", provider: "fal", model: "m", state: "ready", overrides: {}, provider_job_id: null, output: null, error: null, cost: null, created: 0, updated: 0, attempts: 1, shot_start: 0, shot_end: 1, ...over } as Job);

describe("what needs you in a film's shots", () => {
  it("lists failed shots first with the first line of their reason, then Review's flags, then keyframe checks", () => {
    const shots = [{ id: "a" }, { id: "b" }, { id: "c" }];
    const latest = new Map([["b", job({ state: "failed", error: "\nThe provider refused the prompt.\nDetails: 400" })]]);
    const flagged = job({ review: { reviewed: true, accepted: false, status: "needs_attention", issues: [{ detail: "The face changes halfway." }] } as Job["review"] });
    const takes = new Map([["a", flagged]]);
    const needs = shotNeeds(shots, latest, takes, (id) => (id === "c" ? "fail" : id === "a" ? "pass" : null));
    expect(needs.map((n) => [n.kind, n.shot, n.title, n.text])).toEqual([
      ["failed", "b", "Shot 2 did not render", "The provider refused the prompt."],
      ["review", "a", "Shot 1: Review asks you to look", "The face changes halfway."],
      ["keyframe", "c", "Shot 3: the keyframe failed its check", "Look at it before you make the video from it."],
    ]);
  });
  it("a take you accepted, a take that is fine and a failure with no reason are told apart", () => {
    const accepted = job({ review: { reviewed: true, accepted: true, status: "needs_attention", issues: [] } as unknown as Job["review"] });
    const needs = shotNeeds([{ id: "a" }, { id: "b" }], new Map([["b", job({ state: "failed" })]]), new Map([["a", accepted]]), () => undefined);
    expect(needs).toEqual([{ id: "failed:b", kind: "failed", shot: "b", title: "Shot 2 did not render", text: "No reason was given." }]);
  });
});
