import { useRef } from "react";
import { pruneThreads } from "../../lib/studioThreads.mjs";

export default function useStudioHistory({
  project,
  setProject,
  page,
  go,
  selected,
  select,
  setMultiIds,
}) {
  const history = useRef({ past: [], future: [], key: null, time: 0 });
  const projectRef = useRef(project);
  projectRef.current = project;

  function remember(before, mergeKey = null) {
    const h = history.current;
    const now = performance.now();
    if (mergeKey && mergeKey === h.key && now - h.time < 650) {
      h.time = now;
      return;
    }
    h.past.push(before);
    if (h.past.length > 35) h.past.shift();
    h.future = [];
    h.key = mergeKey;
    h.time = now;
  }

  function edit(changes, mergeKey = null) {
    remember(project, mergeKey);
    setProject(pruneThreads({ ...project, ...changes, demo: false }));
  }

  function undo(redo) {
    const h = history.current,
      from = redo ? h.future : h.past;
    if (!from.length) return;
    const current = projectRef.current || project;
    (redo ? h.past : h.future).push(current);
    h.key = null;
    const next = from.pop();
    projectRef.current = { ...next, demo: false };
    setProject(projectRef.current);
    go(Math.min(page, next.count - 1));
    if (selected && !next.layers.some((l) => l.id === selected)) select(null);
    setMultiIds((prev) =>
      prev.length ? prev.filter((id) => next.layers.some((l) => l.id === id)) : prev,
    );
  }

  return { history, projectRef, remember, edit, undo };
}
