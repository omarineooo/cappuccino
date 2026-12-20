import { randomUUID } from "node:crypto";
import type { Localized } from "@/lib/path";
import type { TopicId } from "@/lib/types";
import { asObject, asText, parseJsonObject } from "../ai/parse.ts";
import type { Skill } from "./catalogue.ts";

/** Checks a path a model wrote from a student's words. Nothing is kept that does not fit. */

/** "constructive" is left out: such problems have many right answers. */
export const OWN_TOPICS: TopicId[] = ["implementation", "math", "greedy", "strings", "sorting", "binary-search", "two-pointers", "dp", "graphs", "number-theory", "data-structures"];
const TOPIC_SET = new Set<string>(OWN_TOPICS);
const MIN_SKILLS = 3;

/** One line of plain text, without characters that reorder or hide text. */
const line = (value: unknown, max: number) => {
  const text = asText(value, 2000)?.replace(/[\p{Cc}\p{Cf}]+/gu, " ").replace(/\s+/g, " ").trim();
  return text && text.length <= max ? text : undefined;
};

function localized(value: unknown, max: number): Localized | null {
  const { en, ar } = asObject(value);
  const english = line(en, max);
  return english ? { en: english, ar: line(ar, max) ?? english } : null;
}

/** Goes to other sites as a search: plain words only, so it can carry no operators or quotes. */
export const searchable = (text: string) => text.toLowerCase().replace(/[^a-z0-9+#]+/g, " ").trim().slice(0, 60);

export type OwnPathAnswer = { title: Localized; about: string; skills: Skill[] } | "rejected" | null;

export function readOwnPath(text: string): OwnPathAnswer {
  const raw = parseJsonObject(text);
  if (raw?.reject === true) return "rejected";
  const title = localized(raw?.title, 60);
  const run = randomUUID().slice(0, 8);
  const skills = (Array.isArray(raw?.skills) ? raw.skills : []).slice(0, 5).flatMap((item, i): Skill[] => {
    const { name, topic, scenario, search } = asObject(item);
    const label = localized(name, 80);
    const story = line(scenario, 700);
    if (!label || !story || story.length < 60 || typeof topic !== "string" || !TOPIC_SET.has(topic)) return [];
    return [{ id: `own-${run}-${i + 1}`, name: label, topic: topic as TopicId, scenario: story, search: searchable(line(search, 200) ?? label.en) }];
  });
  return title && skills.length >= MIN_SKILLS ? { title, about: searchable(line(raw?.about, 60) ?? title.en), skills } : null;
}
