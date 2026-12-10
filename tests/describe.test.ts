// @vitest-environment node
import { describe, expect, it } from "vitest";
import { describeUpdate } from "@/lib/cast/describe";
import {
  ENERGY_TAGS,
  postgameUpdate,
  pregameUpdate,
  stateAt,
  summarizeSince,
} from "@/lib/cast/events";
import { sampleGameData } from "@/lib/cast/game";
import { fakeGame } from "./helpers/game";

const words = (t: string) => t.split(/\s+/).filter(Boolean).length;
const opening = (t: string) =>
  t
    .replace(/^\[[^\]]*\]\s*/, "")
    .split(/\s+/)
    .slice(0, 3)
    .join(" ");

/** A whole broadcast of the real sample game, one update every 70 turns. */
function broadcast() {
  const game = sampleGameData();
  const last = game.turns.length - 1;
  const lines = [describeUpdate(pregameUpdate(game), stateAt(game, 0))];
  const kinds = ["pregame"];
  let from = 0;
  let line = 2;
  for (let to = 0; ; to = Math.min(last, to + 70)) {
    const update = summarizeSince(game, from, to, line++);
    lines.push(describeUpdate(update, stateAt(game, to)));
    kinds.push(update.kind);
    from = to;
    if (to === last) break;
  }
  lines.push(describeUpdate(postgameUpdate(game, line), stateAt(game, last)));
  kinds.push("postgame");
  return { game, lines, kinds };
}

describe("describeUpdate on a whole game", () => {
  it("starts every line with an energy tag, stays short and names both players", () => {
    const { game, lines } = broadcast();
    const tags = Object.values(ENERGY_TAGS);
    for (const text of lines) {
      expect(tags.some((tag) => text.startsWith(tag + " "))).toBe(true);
      expect(words(text)).toBeLessThanOrEqual(60);
      expect(text).toContain(game.red);
      expect(text).toContain(game.blue);
      expect(text.replace(/^\[[^\]]*\]/, "")).not.toMatch(/[{}[\]]/);
    }
  });

  it("never starts two lines in a row the same way", () => {
    const { lines } = broadcast();
    for (let i = 1; i < lines.length; i++)
      expect(opening(lines[i])).not.toBe(opening(lines[i - 1]));
  });

  it("says who won only in the final and the wrap-up", () => {
    const { lines, kinds } = broadcast();
    lines.forEach((text, i) => {
      if (kinds[i] !== "final" && kinds[i] !== "postgame")
        expect(text).not.toMatch(/\bwins?\b|\bwon\b|\bfinal\b|\bbeats?\b/i);
    });
    expect(lines.at(-2)).toMatch(/\bwins\b|\bdraw\b/);
  });

  it("tells a story from the running stats when nothing changed", () => {
    const scores: [number, number][] = [];
    for (let i = 0; i < 120; i++) scores.push([20 + Math.min(i, 30), 20 + i]);
    const game = fakeGame(scores);
    const quiet = summarizeSince(game, 110, 110, 5);
    const text = describeUpdate(quiet, stateAt(game, 110));
    expect(text).toMatch(/momentum|not added|painted|led for/);
  });
});
