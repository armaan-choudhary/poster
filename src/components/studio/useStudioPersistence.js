import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { drafts, loadStickerLibrary } from "../../lib/postDrafts";

export default function useStudioPersistence({
  scope,
  project,
  projectRef,
  setProject,
  initialStoryPreset,
  moving,
  note,
}) {
  const [list, listing] = useState([]);
  const [sharedStickers, setSharedStickers] = useState([]);
  const [loaded, ready] = useState(false);
  const [saved, saving] = useState("");
  const saveTimer = useRef(null);

  async function refreshDrafts() {
    try {
      const all = await drafts(scope);
      listing(all);
      return all;
    } catch {
      return [];
    }
  }

  useLayoutEffect(() => {
    let live = true;
    Promise.all([
      drafts(scope).catch(() => null),
      loadStickerLibrary(scope).catch(() => []),
    ])
      .then(([all, lib]) => {
        if (!live) return;
        if (all === null) saving("Local storage unavailable");
        else {
          listing(all);
          if (all.length && !initialStoryPreset) setProject(all[0]);
        }
        setSharedStickers(lib);
      })
      .finally(() => {
        if (live) ready(true);
      });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (!loaded || moving || project.demo) return;
    saving("Saving…");
    let live = true;
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(
      () =>
        drafts(scope, project)
          .then(() => {
            if (live) {
              saving("Saved locally");
              listing((prev) => {
                const entry = { ...project, scope, modified: Date.now() };
                const rest = prev.filter((d) => d.id !== project.id);
                return [entry, ...rest];
              });
            }
          })
          .catch(() => {
            if (live) saving("Save failed · export a copy");
          }),
      350,
    );
    return () => {
      live = false;
      clearTimeout(saveTimer.current);
    };
  }, [project, loaded, moving]);

  useEffect(() => {
    function onBeforeUnload() {
      const current = projectRef.current;
      if (loaded && current && !current.demo) {
        drafts(scope, current).catch(() => {});
      }
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [loaded, scope]);

  async function persist(target = projectRef.current) {
    clearTimeout(saveTimer.current);
    if (!target || target.demo || !loaded) return true;
    try {
      await drafts(scope, target);
      saving("Saved locally");
      return true;
    } catch {
      saving("Save failed · export a copy");
      note("Could not save. Export before leaving.");
      return false;
    }
  }

  return {
    list,
    sharedStickers,
    setSharedStickers,
    refreshDrafts,
    persist,
    loaded,
    saved,
  };
}
