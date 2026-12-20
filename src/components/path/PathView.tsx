"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PathLink, PathState, PathView as PathData, SkillView } from "@/lib/path";
import { pathService } from "@/lib/services/path";
import { services } from "@/lib/services";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useApp } from "@/lib/store/AppStore";
import { clamp } from "@/lib/utils";
import { Button, ButtonLink } from "@/components/ui/Button";
import { BrewDock } from "./BrewDock";
import { Chooser } from "./Chooser";
import { NextPanel } from "./NextPanel";
import { ProblemList } from "./ProblemList";
import { SkillDetail } from "./SkillDetail";
import { SkillMap } from "./SkillMap";

type Load = { kind: "loading" } | { kind: "error"; status?: number; message: string } | { kind: "ok"; data: PathState };
type Same = (id: string | null) => boolean;

const wrap = "mx-auto max-w-7xl px-4 py-8 sm:px-6 md:py-12";
const round100 = (n: number) => Math.round(n / 100) * 100;

export function PathView() {
  const { d } = useI18n();
  const { user, ready } = useApp();
  const id = user?.id ?? null;
  // Late answers compare against this: whoever is signed in now, not whoever asked.
  const current = useRef(id);
  useEffect(() => {
    current.current = id;
  });
  const same = useCallback<Same>((was) => current.current === was, []);

  if (!ready)
    return (
      <div className={wrap} role="status">
        <p className="py-24 text-center text-muted">{d.path.loading}</p>
      </div>
    );
  return <PathScreen key={id ?? "none"} userId={id} same={same} />;
}

function NeedAccount() {
  const { d } = useI18n();
  return (
    <section className="mx-auto max-w-xl rounded-[28px] bg-white p-8 text-center">
      <h1 className="display text-3xl">{d.path.needAccountTitle}</h1>
      <p className="mt-3 text-muted">{d.path.needAccountDesc}</p>
      <ButtonLink href="/auth" className="mt-6">
        {d.nav.signIn}
      </ButtonLink>
    </section>
  );
}

function PathScreen({ userId, same }: { userId: string | null; same: Same }) {
  const { d, locale } = useI18n();
  const { user, brewed, addBrewed } = useApp();
  const router = useRouter();
  const [attempt, setAttempt] = useState(0);
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [changing, setChanging] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [stage, setStage] = useState<number | null>(null);
  const [brewFailed, setBrewFailed] = useState(false);
  const [links, setLinks] = useState<Record<string, PathLink[]>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const brewing = useRef(false);
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

  useEffect(() => {
    if (!userId) return;
    let live = true;
    pathService.load().then(
      (data) => live && same(userId) && setLoad({ kind: "ok", data }),
      (e: { status?: number; message?: string }) => live && same(userId) && setLoad({ kind: "error", status: e.status, message: e.message ?? "" }),
    );
    return () => {
      live = false;
    };
  }, [userId, attempt, same]);

  const retry = () => {
    setLoad({ kind: "loading" });
    setAttempt((n) => n + 1);
  };

  if (!userId || (load.kind === "error" && load.status === 503)) return <div className={wrap}><NeedAccount /></div>;
  if (load.kind === "loading")
    return (
      <div className={wrap} role="status">
        <p className="animate-pulse py-24 text-center text-muted motion-reduce:animate-none">{d.path.loading}</p>
      </div>
    );
  if (load.kind === "error")
    return (
      <div className={wrap}>
        <section className="mx-auto max-w-xl rounded-[28px] bg-white p-8 text-center" role="alert">
          <h1 className="display text-3xl">{d.path.errTitle}</h1>
          {load.status && load.status >= 400 && load.status < 500 && load.message && <p className="mt-3 text-muted">{load.message}</p>}
          <Button className="mt-6" onClick={retry}>
            {d.path.retry}
          </Button>
        </section>
      </div>
    );

  const { data } = load;
  const path = data.path;

  if (!path || changing)
    return (
      <div className={wrap}>
        <Chooser
          customLeft={data.customLeft}
          userId={userId}
          same={same}
          onKeep={path ? () => setChanging(false) : undefined}
          onChosen={(state) => {
            setLoad({ kind: "ok", data: state });
            setChanging(false);
            setOpenId(null);
            setLinks({});
            setNotes({});
          }}
        />
      </div>
    );

  const ratingFor = (skill: SkillView, p: PathData) =>
    clamp(skill.id === p.next.skill ? p.next.rating : round100(skill.level ?? user?.level ?? 1000), 800, 2000);

  const brew = async (skill: SkillView) => {
    if (brewing.current || data.left <= 0) return;
    brewing.current = true;
    setBrewFailed(false);
    setStage(0);
    try {
      const problem = await services.ai.generateProblem({ topic: skill.topic, rating: ratingFor(skill, path), skill: skill.id }, (s) => same(userId) && setStage(s));
      if (!same(userId)) return;
      addBrewed(problem);
      // Gone to another page meanwhile: the problem waits in the list, nobody is dragged to it.
      if (here.current) router.push(`/barista/${problem.id}`);
    } catch {
      if (same(userId)) setBrewFailed(true);
    } finally {
      brewing.current = false;
      if (same(userId)) setStage(null);
    }
  };

  const open = path.skills.find((s) => s.id === openId);
  const next = path.skills.find((s) => s.id === path.next.skill);
  const have = new Set(brewed.map((p) => p.id));
  const isBrewing = stage !== null;

  return (
    <div className={wrap}>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-[clamp(2.2rem,5vw,3.6rem)]">{path.title[locale]}</h1>
          {path.focus === null && <p className="mt-1 text-sm text-muted">{d.path.own}</p>}
        </div>
        <div className="max-w-xs sm:text-end">
          <Button variant="ghost" size="sm" onClick={() => setChanging(true)} disabled={isBrewing}>
            {d.path.change}
          </Button>
          <p className="mt-1.5 text-xs text-muted">{d.path.changeNote}</p>
        </div>
      </header>

      <div className="mt-6 space-y-4">
        {next && <NextPanel path={path} skill={next} left={data.left} perDay={data.perDay} brewing={isBrewing} onBrew={() => brew(next)} />}

        <section className="rounded-[24px] bg-white p-6 md:p-8" aria-labelledby="path-map">
          <h2 id="path-map" className="text-xl font-bold">
            {d.path.mapTitle}
          </h2>
          <p className="text-sm text-muted">{d.path.mapDesc}</p>
          <SkillMap skills={path.skills} nextId={path.next.skill} openId={openId} onOpen={(id) => setOpenId(openId === id ? null : id)} />
          {open && (
            <SkillDetail
              key={open.id}
              skill={open}
              links={links[open.id]}
              note={notes[`${open.id}:${locale}`]}
              canBrew={data.left > 0}
              brewing={isBrewing}
              onBrew={() => brew(open)}
              onClose={() => setOpenId(null)}
              onLinks={async () => {
                const r = await pathService.links(open.id);
                if (same(userId)) setLinks((m) => ({ ...m, [open.id]: r }));
              }}
              onCoach={async () => {
                const r = await pathService.coach(open.id, locale);
                if (same(userId)) setNotes((m) => ({ ...m, [`${open.id}:${locale}`]: r }));
              }}
            />
          )}
          {open && data.left <= 0 && (
            <p className="mt-2 text-sm text-muted">{d.path.noLeft.replace("{perDay}", String(data.perDay))}</p>
          )}
        </section>

        <ProblemList problems={path.problems} skills={path.skills} have={have} />
      </div>

      <BrewDock stage={stage} failed={brewFailed} onClose={() => setBrewFailed(false)} />
    </div>
  );
}
