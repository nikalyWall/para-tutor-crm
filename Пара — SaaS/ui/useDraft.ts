"use client";
import { useState, useEffect, useRef } from "react";
import { legalEdition } from "../lib/legal";
import { post, message, ApiError } from "../lib/client";
import {
  type Site,
  type Space,
  type Theme,
  makeSite,
  withTemplate,
} from "../lib/site";
import type { Plan } from "../lib/plans";

import { guestKey, readGuest, forgetGuest } from "./guest";
export function useDraft(
  initial: Space | null,
  theme: Theme | null,
  requested: Plan | null,
) {
  const [model, setModel] = useState<Space | null>(initial);
  const [draft, setDraft] = useState<Site>(
    initial?.draft || makeSite("", "Математика", theme || "glass"),
  );
  const [plan, setPlan] = useState<Plan>(initial?.plan || requested || "site");
  const [state, status] = useState(initial ? "Сохранено" : "Гостевой режим");
  const [error, warn] = useState(""),
    [conflict, setConflict] = useState(false);
  const [, tick] = useState(0);
  const history = useRef<Site[]>([]),
    future = useRef<Site[]>([]);
  const current = useRef(draft),
    saved = useRef(draft),
    revision = useRef(initial?.revision || 0),
    space = useRef(initial);
  const saving = useRef<Promise<void> | null>(null);
  const lastEdit = useRef({ key: "", at: 0 });
  const paused = useRef(false);
  const choice = useRef(plan);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!initial) {
      const old = readGuest();
      if (old) {
        current.current = saved.current = theme
          ? withTemplate(old.site, theme)
          : old.site;
        setDraft(current.current);
        choice.current = requested || old.plan;
        setPlan(choice.current);
        status("В этой вкладке");
      }
    }
    setReady(true);
  }, []);
  function storeLocal() {
    if (space.current) return;
    try {
      sessionStorage.setItem(
        guestKey,
        JSON.stringify({ site: current.current, plan: choice.current }),
      );
      status("В этой вкладке");
    } catch {
      status("Без сохранения");
    }
    saved.current = current.current;
  }
  function planChange(next: Plan) {
    choice.current = next;
    setPlan(next);
    storeLocal();
  }
  function replace(s: Site) {
    current.current = s;
    setDraft(s);
    if (space.current) {
      if (!paused.current) status("Изменения…");
    } else storeLocal();
  }
  function change(next: Site, group = "") {
    if (
      !group ||
      group !== lastEdit.current.key ||
      Date.now() - lastEdit.current.at > 800
    ) {
      history.current = [...history.current.slice(-49), current.current];
    }
    lastEdit.current = { key: group, at: Date.now() };
    future.current = [];
    replace(next);
  }
  function undo(redo = false) {
    const from = redo ? future : history,
      to = redo ? history : future;
    const prev = from.current.pop();
    if (!prev) return;
    lastEdit.current.key = "";
    to.current.push(current.current);
    replace(prev);
  }
  function flush(): Promise<void> {
    if (!space.current) {
      storeLocal();
      return Promise.resolve();
    }
    if (paused.current)
      return Promise.reject(
        new Error("Загрузите новую версию перед сохранением"),
      );
    if (saving.current) return saving.current;
    const save = async () => {
      while (saved.current !== current.current) {
        const candidate = current.current;
        status("Сохраняем…");
        const res = await post("save", {
          workspace: space.current!.teacher,
          draft: candidate,
          revision: revision.current,
        });
        revision.current = res.revision;
        saved.current = candidate;
        warn("");
        status("Сохранено");
        tick((v) => v + 1);
      }
    };
    saving.current = save()
      .catch((e) => {
        if (e instanceof ApiError && e.status === 409) {
          paused.current = true;
          setConflict(true);
        }
        warn(message(e));
        status("Не сохранено");
        throw e;
      })
      .finally(() => {
        saving.current = null;
      });
    return saving.current;
  }
  useEffect(() => {
    if (!ready || !space.current || current.current === saved.current) return;
    const timer = setTimeout(() => {
      flush().catch(() => {});
    }, 500);
    return () => clearTimeout(timer);
  }, [draft, ready]);
  useEffect(() => {
    const guard = (e: BeforeUnloadEvent) => {
      if (space.current && current.current !== saved.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    const attempt = () => {
      if (document.hidden && current.current !== saved.current)
        flush().catch(() => {});
    };
    const online = () => {
      if (current.current !== saved.current) flush().catch(() => {});
    };
    window.addEventListener("beforeunload", guard);
    window.addEventListener("online", online);
    document.addEventListener("visibilitychange", attempt);
    return () => {
      window.removeEventListener("beforeunload", guard);
      window.removeEventListener("online", online);
      document.removeEventListener("visibilitychange", attempt);
    };
  }, []);
  function receive(w: Space, keep = false) {
    current.current = w.draft;
    saved.current = w.draft;
    revision.current = w.revision;
    space.current = w;
    choice.current = w.plan;
    setPlan(w.plan);
    if (!keep) {
      history.current = [];
      future.current = [];
    }
    setDraft(w.draft);
    setModel(w);
    status("Сохранено");
    warn("");
    setConflict(false);
    paused.current = false;
    forgetGuest();
  }
  async function commit(
    action: string,
    version?: number,
    acceptedDraft?: Site | null,
  ) {
    await flush();
    if (action === "publish" && acceptedDraft !== current.current)
      throw new Error(
        "Проверьте обновлённый черновик и подтвердите публикацию.",
      );
    const w = await post<Space>(action, {
      workspace: space.current?.teacher,
      revision: revision.current,
      version,
      ...(action === "publish" && {
        edition: legalEdition,
        distribute: acceptedDraft === current.current,
      }),
    });
    receive(w, action === "publish");
    return w;
  }
  async function refresh() {
    receive(await post<Space>("space", { workspace: space.current?.teacher }));
  }
  return {
    model,
    draft,
    change,
    plan,
    planChange,
    undo,
    canUndo: !!history.current.length,
    canRedo: !!future.current.length,
    state,
    error,
    flush,
    conflict,
    refresh,
    revision: revision.current,
    commit,
    ready,
  };
}
