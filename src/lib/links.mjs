export function inviteLink(wallUrl) {
  const url = new URL(wallUrl);
  url.hash = "";
  url.searchParams.set("guest", "1");
  return url.href;
}

export function wallAccess(location, handle, storage) {
  if (
    !handle ||
    new URLSearchParams(location.search).has("view") ||
    new URLSearchParams(location.search).get("guest") === "1"
  ) {
    return { token: null, fragment: "" };
  }
  const fragment = location.hash.slice(1);
  return { fragment, token: fragment || storage.getItem("owner:" + handle) };
}
