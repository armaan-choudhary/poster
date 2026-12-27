// Embedded Supabase rows can arrive in any order. Compare membership and
// publication flags without depending on order or exposing hidden memories.
export function sameFeed(current, next) {
  if (
    current.mine !== next.mine ||
    current.locked !== next.locked ||
    current.visible !== next.visible ||
    current.posts?.length !== next.posts?.length
  )
    return false;
  if (!current.posts) return true;
  const known = new Map(current.posts.map((p) => [p.id, !!p.published]));
  return next.posts.every((p) => known.get(p.id) === !!p.published);
}

export function watchFeed(check, interval = 8000) {
  let timer,
    active,
    stopped = false,
    wait = interval;
  const visible = () => !document.hidden && navigator.onLine !== false;
  function schedule(ms) {
    clearTimeout(timer);
    if (!stopped && visible()) timer = setTimeout(run, ms);
  }
  async function run() {
    if (stopped || active || !visible()) return;
    active = new AbortController();
    const timeout = setTimeout(() => active.abort(), 15000);
    try {
      await check(active.signal);
      wait = interval;
    } catch (error) {
      wait = error.status === 429 ? 60000 : Math.min(wait * 2, 60000);
    } finally {
      clearTimeout(timeout);
      active = null;
      schedule(wait);
    }
  }
  function wake() {
    if (!visible()) active?.abort();
    schedule(0);
  }
  document.addEventListener("visibilitychange", wake);
  window.addEventListener("online", wake);
  window.addEventListener("offline", wake);
  schedule(interval);
  return () => {
    stopped = true;
    clearTimeout(timer);
    active?.abort();
    document.removeEventListener("visibilitychange", wake);
    window.removeEventListener("online", wake);
    window.removeEventListener("offline", wake);
  };
}
