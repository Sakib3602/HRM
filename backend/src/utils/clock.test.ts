import assert from "node:assert/strict";
import { test } from "node:test";
import { findProblem, matchScore } from "../face/faceRules";
import { summarizeRoute } from "./routeSummary";

const at = (minute: number) => new Date(Date.UTC(2026, 0, 1, 9, minute));
const point = (minute: number, meters: number, accuracy = 10) => ({ at: at(minute), lat: 23.8 + meters / 111_195, lng: 90.4, accuracy });

test("a long stay is one stop and drift adds no distance", () => {
  const r = summarizeRoute([0, 1, 2, 3, 4, 5, 6].map((m) => point(m, m % 2 ? 10 : 0)), at(0), at(6));
  assert.equal(r.stops.length, 1);
  assert.equal(r.distance, 0);
  assert.equal(r.gaps.length, 0);
});

test("silence cuts the route and is reported, at the end too", () => {
  const r = summarizeRoute([point(0, 0), point(1, 100), point(20, 5000), point(21, 5100)], at(0), at(40));
  assert.equal(r.pieces.length, 2);
  assert.deepEqual(r.gaps.map((g) => [g.from, g.to]), [[at(1), at(20)], [at(21), at(40)]]);
  assert.ok(Math.abs(r.distance - 200) < 3, String(r.distance));
});

test("a shift without points is one gap", () => {
  const r = summarizeRoute([point(3, 0, 900)], at(0), at(30));
  assert.equal(r.pieces.length, 0);
  assert.equal(r.gaps.length, 1);
});

const face = (o = {}) => ({ embedding: [1, 0], width: 0.4, yaw: 0, pitch: 2, real: 0.8, live: 0.9, ...o });

test("face steps must be done in the asked order", () => {
  const photos = [[face()], [face({ yaw: -20 })], [face({ pitch: -12 })]];
  assert.equal(findProblem(photos, ["left", "up"]), null);
  assert.match(findProblem(photos, ["right", "up"])!, /head movement/);
  assert.match(findProblem(photos, ["up", "left"])!, /head movement/);
});

test("rejects a second person, a swapped face, a flat photo and an empty photo", () => {
  const ok = [[face()], [face({ yaw: -20 })]];
  assert.match(findProblem([[face(), face({ width: 0.35 })], ok[1]], ["left"])!, /one person/);
  assert.match(findProblem([ok[0], [face({ yaw: -20, embedding: [0, 1] })]], ["left"])!, /same face/);
  assert.match(findProblem([[face({ real: 0.1 })], ok[1]], ["left"])!, /live face/);
  assert.match(findProblem([[], ok[1]], ["left"])!, /No clear face/);
});

test("match score", () => {
  assert.ok(matchScore([1, 0], [[1, 0.1], [1, -0.1]]) > 0.99);
  assert.equal(matchScore([1, 0], []), 0);
  assert.equal(matchScore([1, 0], [[1]]), 0);
});
