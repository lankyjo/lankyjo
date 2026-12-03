import { test } from "node:test";
import assert from "node:assert/strict";
import { streaks, px } from "./lib.ts";

const d = (...counts: number[]) => counts.map((contributionCount, i) => ({ date: `2026-01-${i + 1}`, contributionCount }));

test("current streak still counts when today has no commits yet", () => {
  assert.deepEqual(streaks(d(1, 0, 2, 3, 0)), { current: 2, longest: 2 });
});

test("longest streak is the longest run, current includes today", () => {
  assert.deepEqual(streaks(d(1, 1, 1, 0, 4)), { current: 1, longest: 3 });
});

test("no contributions gives zero streaks", () => {
  assert.deepEqual(streaks(d(0, 0)), { current: 0, longest: 0 });
});

test("pixel font draws one square per lit pixel and skips unknown chars", () => {
  assert.equal(px("1", 0, 0, 1, "#fff"), '<path d="M1 0h1v1h-1zM0 1h1v1h-1zM1 1h1v1h-1zM1 2h1v1h-1zM1 3h1v1h-1zM0 4h1v1h-1zM1 4h1v1h-1zM2 4h1v1h-1z" fill="#fff"/>');
  assert.equal(px("?", 0, 0, 1, "#fff"), '<path d="" fill="#fff"/>');
});
