// Module 6, Step 2: what the live commentator is told. Each time it finishes
// a line, the app sums up what happened since (lib/cast/events.ts) and sends
// your text to the commentator, who answers it out loud.
//
// Rules (specs/module-6/spec.md section 1): the energy tag first, at most 60
// words, both players named, the score only when showScore, the best one or
// two facts, a different opening on each line, and no spoilers.
import {
  ENERGY_TAGS,
  type Energy,
  type LiveState,
  type LiveUpdate,
} from "@/lib/cast/events";
import type { Side, Standing } from "@/lib/cast/types";

const MAX_WORDS = 60;

const other = (side: Side): Side => (side === "red" ? "blue" : "red");

const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

/** Pick from a list by the line number, so the wording rotates. */
const pick = <T>(list: readonly T[], line: number): T =>
  list[((line % list.length) + list.length) % list.length];

/**
 * Openings for play updates, one list per energy. The lists start with
 * different words, so two lines in a row never start the same way.
 */
const OPENERS: Record<Energy, readonly ((s: LiveState) => string)[]> = {
  CALM: [
    (s) => `Turn ${s.turn}, and it is tense.`,
    () => `A quieter stretch now.`,
    (s) => `${s.lastTurn - s.turn} turns to go, and nobody blinks.`,
    () => `Steady out there.`,
  ],
  EXCITED: [
    () => `Here we go!`,
    (s) => `Up to turn ${s.turn}!`,
    () => `Look at this!`,
    () => `Things are moving!`,
  ],
  HUGE: [
    () => `Oh, what a moment!`,
    () => `Unbelievable!`,
    (s) => `Stop everything at turn ${s.turn}!`,
    () => `Listen to this!`,
  ],
};

/** "Bot 1 leads by 15", or "dead level" for a tie. */
function gapText(gap: number, state: LiveState): string {
  if (gap === 0) return "dead level";
  const side: Side = gap > 0 ? "red" : "blue";
  return `${state[side]} up by ${Math.abs(gap)}`;
}

function scoreSentence(state: LiveState, line: number): string {
  const { red, blue, score } = state;
  return pick(
    [
      `The count: ${red} ${score.red}, ${blue} ${score.blue}.`,
      `${red} has ${score.red} squares, ${blue} has ${score.blue}.`,
      `On the scoreboard, ${red} ${score.red} and ${blue} ${score.blue}.`,
    ],
    line,
  );
}

function record(name: string, color: Side, s: Standing | null): string {
  if (!s) return `${name} takes ${color}, a newcomer with no record yet.`;
  return `Seed ${s.rank} ${name} (${s.w}-${s.d}-${s.l}, ${plural(s.points, "point")}) takes ${color}.`;
}

function pregame(state: LiveState): string[] {
  const { red, blue, stakes } = state;
  const out = [
    record(red, "red", stakes.red),
    record(blue, "blue", stakes.blue),
  ];
  if (stakes.red && stakes.blue) {
    const diff = stakes.red.points - stakes.blue.points;
    out.push(
      diff === 0
        ? "Level on points coming in, so this one matters."
        : `${diff > 0 ? red : blue} comes in ${plural(Math.abs(diff), "point")} higher, and ${diff > 0 ? blue : red} wants to close that gap.`,
    );
  }
  return out;
}

/** The facts of a play update, best first. Each names who it is about. */
function playFacts(
  update: LiveUpdate,
  state: LiveState,
): { text: string; sides: Side[] }[] {
  const facts: { text: string; sides: Side[] }[] = [];
  const gapNow = state.score.red - state.score.blue;

  if (update.comeback) {
    const { side, behind } = update.comeback;
    facts.push({
      text: `${state[side]} was ${behind} squares behind and now leads ${state[other(side)]}!`,
      sides: [side, other(side)],
    });
  } else if (update.leadChanges.length > 0) {
    const last = update.leadChanges[update.leadChanges.length - 1];
    facts.push({
      text:
        update.leadChanges.length > 1
          ? `The lead changed hands ${update.leadChanges.length} times, and ${state[last.side]} has it now over ${state[other(last.side)]}.`
          : `${state[last.side]} takes the lead from ${state[other(last.side)]}.`,
      sides: [last.side, other(last.side)],
    });
  }

  if (update.swing) {
    const { side, amount } = update.swing;
    facts.push({
      text: `${state[side]} moves the gap ${amount} squares in a few turns. It was ${gapText(update.gapThen, state)}, now ${gapText(gapNow, state)}.`,
      sides: [side],
    });
  }

  if (update.flipped > 0 || update.bombs > 0) {
    const parts = [];
    if (update.flipped > 0)
      parts.push(`${plural(update.flipped, "square")} changed color`);
    if (update.bombs > 0)
      parts.push(`${plural(update.bombs, "bomb")} went off`);
    facts.push({ text: `${parts.join(" and ")}.`, sides: [] });
  }

  const { red, blue } = update.gained;
  if (red !== 0 || blue !== 0) {
    facts.push({
      text: `${state.red} ${red >= 0 ? "adds" : "loses"} ${Math.abs(red)}, ${state.blue} ${blue >= 0 ? "adds" : "loses"} ${Math.abs(blue)}. The gap went from ${Math.abs(update.gapThen)} to ${Math.abs(gapNow)}.`,
      sides: ["red", "blue"],
    });
  }
  return facts;
}

/** Nothing new: a story from the running stats. */
function storyFacts(state: LiveState): { text: string; sides: Side[] }[] {
  const facts: { text: string; sides: Side[] }[] = [];
  if (state.stalled) {
    const { side, turns } = state.stalled;
    const rival = other(side);
    facts.push({
      text: `${state[side]} has not added a square in ${turns} turns, while ${state[rival]} ${state.momentum[rival] > 0 ? "keeps working" : "sits on its lead"}.`,
      sides: [side, other(side)],
    });
  }
  const { red, blue } = state.momentum;
  if (red !== blue) {
    const side: Side = red > blue ? "red" : "blue";
    facts.push({
      text: `${state[side]} has the momentum, ${Math.max(red, blue)} to ${Math.min(red, blue)} lately against ${state[other(side)]}.`,
      sides: [side, other(side)],
    });
  }
  if (state.longestLead) {
    facts.push({
      text: `${state[state.longestLead.side]} has led for as long as ${plural(state.longestLead.turns, "turn")}.`,
      sides: [state.longestLead.side],
    });
  }
  facts.push({
    text: `${state.painted}% of the board is painted, ${plural(state.lastTurn - state.turn, "turn")} left between ${state.red} and ${state.blue}.`,
    sides: ["red", "blue"],
  });
  return facts;
}

/** The best one or two facts, plus the score when asked, in at most 60 words. */
function assemble(
  tag: string,
  opener: string,
  facts: { text: string; sides: Side[] }[],
  required: string[],
  state: LiveState,
): string {
  let chosen = facts.slice(0, 2);
  const build = () => {
    const named = new Set<Side>(chosen.flatMap((f) => f.sides));
    const parts = [opener, ...chosen.map((f) => f.text), ...required];
    const hasScore = required.length > 0;
    if (!hasScore && (!named.has("red") || !named.has("blue")))
      parts.push(`${state.red} against ${state.blue}.`);
    return `${tag} ${parts.filter(Boolean).join(" ")}`;
  };
  let text = build();
  while (countWords(text) > MAX_WORDS && chosen.length > 1) {
    chosen = chosen.slice(0, chosen.length - 1);
    text = build();
  }
  return text;
}

/**
 * One short update about `update`, in plain English, starting with its
 * energy tag. Uses only `update` and `state` (what has happened so far).
 */
export function describeUpdate(update: LiveUpdate, state: LiveState): string {
  const tag = ENERGY_TAGS[update.energy];
  const score = update.showScore ? [scoreSentence(state, update.line)] : [];

  switch (update.kind) {
    case "pregame":
      return `${tag} ${pick(["Welcome in!", "Good evening, everyone!"], update.line)} ${pregame(state).join(" ")}`;

    case "start":
      return assemble(
        tag,
        pick(
          [
            `The game is on! ${state.red} in red, ${state.blue} in blue, ${plural(state.lastTurn, "turn")} to play.`,
            `And we are underway, ${state.red} in red against ${state.blue} in blue!`,
          ],
          update.line,
        ),
        update.turn > 0 ? playFacts(update, state) : [],
        score,
        state,
      );

    case "final": {
      const winner = state.result?.winner;
      const verdict =
        winner === "red" || winner === "blue"
          ? `${state[winner]} wins it over ${state[other(winner)]}!`
          : `It ends in a draw between ${state.red} and ${state.blue}!`;
      const facts = update.swing ? playFacts(update, state) : [];
      const swing = facts.find((f) =>
        f.text.includes(String(update.swing?.amount)),
      );
      return assemble(
        tag,
        `That's the last turn, the game is over. ${verdict}`,
        swing ? [swing] : [],
        score,
        state,
      );
    }

    case "postgame": {
      const winner = state.result?.winner;
      const verdict =
        winner === "red" || winner === "blue"
          ? `${state[winner]} won against ${state[other(winner)]}.`
          : `${state.red} and ${state.blue} finish level.`;
      const how = state.biggestSwing
        ? `The key moment: a ${state.biggestSwing.amount}-square swing by ${state[state.biggestSwing.side]} at turn ${state.biggestSwing.turn}.`
        : state.leadChanges > 0
          ? `The lead changed hands ${plural(state.leadChanges, "time")}.`
          : state.longestLead
            ? `${state[state.longestLead.side]} led for ${plural(state.longestLead.turns, "turn")}.`
            : "";
      return assemble(
        tag,
        `To wrap it up, ${verdict}`,
        how ? [{ text: how, sides: [] }] : [],
        score,
        state,
      );
    }

    default: {
      const opener = pick(OPENERS[update.energy], update.line)(state);
      const facts = playFacts(update, state);
      // Nothing new: rotate the running stats, so quiet lines differ.
      const story = storyFacts(state);
      const shift = update.line % story.length;
      return assemble(
        tag,
        opener,
        facts.length > 0
          ? facts
          : [...story.slice(shift), ...story.slice(0, shift)],
        score,
        state,
      );
    }
  }
}
