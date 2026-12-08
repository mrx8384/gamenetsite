import { chanceTables, doubleElimination, eliminationRoundName, groupStage, knockoutSeeds, roundRobin, singleElimination, swissPairings, type GrandFinalMode, type MatchSpec } from "./engine";
import { groupName } from "./constants";

/**
 * What starting the tournament will produce from the current participant order (pure).
 * Uses the same engine functions as `startTournament`, so the known parts (first rounds, groups, fixtures) are exactly
 * the real result; parts that depend on results (later rounds, the knockout after groups) show placeholders
 * such as «برندهٔ نیمه‌نهایی» or «اول گروه A» (players removed by check-in at the start change it, of course).
 */
export type PreviewSlot = { kind: "player"; id: string } | { kind: "tbd"; label: string } | { kind: "bye" };
export interface PreviewMatch {
  a: PreviewSlot;
  b: PreviewSlot;
}
export interface PreviewRound {
  name: string;
  matches: PreviewMatch[];
}
export interface PreviewSection {
  title: string;
  note?: string;
  rounds?: PreviewRound[];
  groups?: string[][];
}
export interface StartPreview {
  sections: PreviewSection[];
}

export interface PreviewInput {
  format: string;
  groupCount: number | null;
  doubleRoundRobin: boolean;
  advancePerGroup?: number | null;
  thirdPlaceMatch?: boolean;
  losersBracket?: boolean;
  chanceCount?: number;
  grandFinal?: string;
}

const TBD = "tbd:";
const fa = (n: number) => n.toLocaleString("fa-IR");
const playerSlot = (id: string | null): PreviewSlot => (id === null ? { kind: "bye" } : id.startsWith(TBD) ? { kind: "tbd", label: id.slice(TBD.length) } : { kind: "player", id });

/** Rounds of one bracket (single or double elimination) with placeholders for results that are not known yet. */
function bracketRounds(specs: MatchSpec[]): PreviewRound[] {
  const hasLosers = specs.some((m) => m.stage === "LOSERS");
  const winnersTotal = Math.max(0, ...specs.filter((m) => m.stage === "WINNERS").map((m) => m.round));
  const stageName = (m: MatchSpec) => {
    if (m.stage === "WINNERS") return eliminationRoundName(m.round, winnersTotal);
    if (m.stage === "LOSERS") return `دور ${fa(m.round)}`;
    if (m.stage === "GRAND_FINAL") return "فینال بزرگ";
    return "رده‌بندی";
  };
  const label = (m: MatchSpec) => `${m.stage === "LOSERS" ? "بازندگان" : stageName(m)} · بازی ${fa(m.position + 1)}`;
  const isByeMatch = (m: MatchSpec) => m.stage === "WINNERS" && m.round === 1 && (m.player1 === null) !== (m.player2 === null);

  const incoming = new Map<string, PreviewSlot>();
  for (const m of specs) {
    if (m.next) {
      const known = isByeMatch(m) ? (m.player1 ?? m.player2) : null;
      incoming.set(`${m.next.key}#${m.next.slot}`, known ? { kind: "player", id: known } : { kind: "tbd", label: `برندهٔ ${label(m)}` });
    }
    if (m.loser) incoming.set(`${m.loser.key}#${m.loser.slot}`, isByeMatch(m) ? { kind: "bye" } : { kind: "tbd", label: `بازندهٔ ${label(m)}` });
  }
  const slot = (m: MatchSpec, which: 1 | 2): PreviewSlot => {
    const id = which === 1 ? m.player1 : m.player2;
    if (id !== null) return playerSlot(id);
    return incoming.get(`${m.key}#${which}`) ?? (m.round === 1 ? { kind: "bye" } : { kind: "tbd", label: "—" });
  };

  const order = ["WINNERS", "LOSERS", "GRAND_FINAL", "THIRD_PLACE"];
  const out: PreviewRound[] = [];
  for (const stage of order) {
    const ofStage = specs.filter((m) => m.stage === stage);
    const rounds = [...new Set(ofStage.map((m) => m.round))].sort((a, b) => a - b);
    for (const r of rounds) {
      const ms = ofStage.filter((m) => m.round === r).sort((a, b) => a.position - b.position);
      const base = stageName(ms[0]!);
      const name = hasLosers && stage === "WINNERS" ? `جدول اصلی · ${base}` : hasLosers && stage === "LOSERS" ? `جدول بازندگان · ${base}` : base;
      const matches = ms.map((m) => ({ a: slot(m, 1), b: slot(m, 2) })).filter((m) => !(m.a.kind === "bye" && m.b.kind === "bye"));
      if (matches.length) out.push({ name, matches });
    }
  }
  return out;
}

const PLACES = ["اول", "دوم", "سوم", "چهارم", "پنجم", "ششم", "هفتم", "هشتم"];
/** «اول» / «دوم» … for the place a qualifier takes in its group or table. */
export const placeLabel = (i: number) => PLACES[i] ?? `${fa(i + 1)}ام`;

/**
 * Single-elimination bracket built from qualifier labels (`labels[group][place]`, e.g. «اول گروه A» or the current
 * leader «علی · اول گروه A (فعلاً)»); the same seeding the real knockout uses (group winners first, then runners-up).
 */
export function knockoutFromLabels(labels: string[][], thirdPlace: boolean): PreviewRound[] {
  const seeds = knockoutSeeds(labels.map((g) => g.map((l) => `${TBD}${l}`)));
  if (seeds.length < 2) return [];
  return bracketRounds(singleElimination(seeds, { thirdPlace, keyPrefix: "K" }));
}

export function startPreview(t: PreviewInput, ids: string[], chances: Record<string, number> = {}): StartPreview | null {
  if (ids.length < 2) return null;
  switch (t.format) {
    case "SINGLE_ELIMINATION":
      return { sections: [{ title: "جدول حذفی", rounds: bracketRounds(singleElimination(ids, { thirdPlace: !!t.thirdPlaceMatch })) }] };
    case "DOUBLE_ELIMINATION": {
      const grandFinal = (t.grandFinal ?? "reset") as GrandFinalMode;
      const tableCount = t.chanceCount ?? 1;
      if (tableCount > 1) {
        // «سهم» mode: table k holds everyone who bought more than k chances.
        const tables = Array.from({ length: tableCount }, (_, k) => ids.filter((id) => (chances[id] ?? 1) > k));
        const specs = chanceTables(tables, { grandFinal, losersBracket: t.losersBracket !== false });
        const sections: PreviewSection[] = tables.map((members, k) => {
          const own = specs.filter((m) => m.groupIndex === k);
          return {
            title: `جدول سهم ${fa(k + 1)} (${fa(members.length)} نفر)`,
            note: own.length ? undefined : members.length === 1 ? "فقط یک بازیکن در این جدول است و خودکار به فینال قهرمانان صعود می‌کند." : "بازیکنی در این جدول نیست.",
            rounds: own.length ? bracketRounds(own) : undefined,
          };
        });
        const per = t.advancePerGroup ?? 1;
        const seeds = knockoutSeeds(tables.map((_, k) => Array.from({ length: per }, (_, i) => `${TBD}${["اول", "دوم", "سوم", "چهارم", "پنجم", "ششم", "هفتم", "هشتم"][i] ?? `${fa(i + 1)}ام`} جدول ${fa(k + 1)}`)));
        if (seeds.length >= 2) {
          sections.push({
            title: "فینال قهرمانان",
            note: "بعد از پایان همهٔ جدول‌ها ساخته می‌شود. اگر یک نفر از چند جدول صعود کند، چند جایگاه دارد.",
            rounds: bracketRounds(singleElimination(seeds, { thirdPlace: !!t.thirdPlaceMatch, keyPrefix: "K" })),
          });
        }
        return { sections };
      }
      if (t.losersBracket === false) return { sections: [{ title: "جدول حذفی (بدون جدول بازندگان)", rounds: bracketRounds(singleElimination(ids)) }] };
      return { sections: [{ title: "جدول حذفی دوباخت", rounds: bracketRounds(doubleElimination(ids, { grandFinal })) }] };
    }
    case "ROUND_ROBIN": {
      const specs = roundRobin(ids, { double: t.doubleRoundRobin });
      const rounds = [...new Set(specs.map((m) => m.round))].sort((a, b) => a - b);
      return {
        sections: [{
          title: "برنامهٔ لیگ",
          note: "همه با همه بازی می‌کنند؛ رتبه از روی امتیاز تعیین می‌شود.",
          rounds: rounds.map((r) => ({
            name: `هفتهٔ ${fa(r)}`,
            matches: specs.filter((m) => m.round === r).sort((a, b) => a.position - b.position).map((m) => ({ a: playerSlot(m.player1), b: playerSlot(m.player2) })),
          })),
        }],
      };
    }
    case "SWISS": {
      const r = swissPairings(ids, { round: 1, played: new Set(), hadBye: new Set() });
      const matches: PreviewMatch[] = r.pairs.map(([a, b]) => ({ a: playerSlot(a), b: playerSlot(b) }));
      if (r.bye) matches.push({ a: playerSlot(r.bye), b: { kind: "bye" } });
      return { sections: [{ title: "سوئیسی", note: "فقط دور ۱ از قبل مشخص است؛ دورهای بعد بر اساس نتایج ساخته می‌شوند.", rounds: [{ name: "دور ۱", matches }] }] };
    }
    case "GROUPS_KNOCKOUT": {
      const n = t.groupCount ?? 1;
      if (ids.length < n * 2) return null;
      const { groups, matches: groupMatches } = groupStage(ids, n, t.doubleRoundRobin);
      const sections: PreviewSection[] = [{ title: "گروه‌ها", note: "هر گروه به‌صورت دوره‌ای (همه با همه) بازی می‌کند.", groups }];
      groups.forEach((_, gi) => {
        const own = groupMatches.filter((m) => m.groupIndex === gi);
        const weeks = [...new Set(own.map((m) => m.round))].sort((a, b) => a - b);
        sections.push({
          title: `بازی‌های ${groupName(gi)}`,
          rounds: weeks.map((r) => ({
            name: `هفتهٔ ${fa(r)}`,
            matches: own.filter((m) => m.round === r).sort((a, b) => a.position - b.position).map((m) => ({ a: playerSlot(m.player1), b: playerSlot(m.player2) })),
          })),
        });
      });
      const per = t.advancePerGroup ?? 1;
      const seeds = knockoutSeeds(groups.map((_, gi) => Array.from({ length: per }, (_, i) => `${TBD}${["اول", "دوم", "سوم", "چهارم"][i] ?? `${fa(i + 1)}ام`} ${groupName(gi)}`)));
      if (seeds.length >= 2) {
        sections.push({
          title: "مرحلهٔ حذفی",
          note: "بعد از پایان بازی‌های گروهی ساخته می‌شود؛ جای هر نفر با نتیجهٔ گروه‌ها مشخص می‌شود.",
          rounds: bracketRounds(singleElimination(seeds, { thirdPlace: !!t.thirdPlaceMatch, keyPrefix: "K" })),
        });
      }
      return { sections };
    }
    default:
      return null; // leaderboard: no matches
  }
}
