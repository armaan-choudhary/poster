export const OWNER_PAGES = [
  "wall",
  "memories",
  "studio",
  "replay",
  "share",
  "appearance",
  "audio",
  "settings",
];

export const SHARE_SECTIONS = ["invite", "guest", "public"];
export const SETTINGS_SECTIONS = ["access", "instagram"];

export function parseOwnerRoute(search = "") {
  const params = new URLSearchParams(search);
  const rawTab = (params.get("tab") || "").toLowerCase();
  const page = OWNER_PAGES.includes(rawTab) ? rawTab : "wall";
  const rawSection = (params.get("section") || "").toLowerCase();
  const rawFilter = (params.get("filter") || "").toLowerCase();

  return {
    page,
    shareSection:
      page === "share" && SHARE_SECTIONS.includes(rawSection)
        ? rawSection
        : "invite",
    settingsSection:
      page === "settings" && SETTINGS_SECTIONS.includes(rawSection)
        ? rawSection
        : "access",
    memoriesFilter:
      page === "memories" && rawFilter === "public" ? "public" : null,
  };
}

export function buildOwnerUrl(pathname, route = {}, currentSearch = "") {
  const params = new URLSearchParams(currentSearch);
  params.delete("tab");
  params.delete("section");
  params.delete("filter");

  const page = OWNER_PAGES.includes(route.page) ? route.page : "wall";
  if (page !== "wall") {
    params.set("tab", page);
  }
  if (page === "share") {
    const section = SHARE_SECTIONS.includes(route.shareSection)
      ? route.shareSection
      : "invite";
    if (section !== "invite") params.set("section", section);
  } else if (page === "settings") {
    const section = SETTINGS_SECTIONS.includes(route.settingsSection)
      ? route.settingsSection
      : "access";
    if (section !== "access") params.set("section", section);
  } else if (page === "memories" && route.memoriesFilter === "public") {
    params.set("filter", "public");
  }

  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

export function ownerPageTitle(page) {
  return (
    {
      wall: "Wall",
      memories: "Memories",
      studio: "Studio",
      replay: "Replay",
      share: "Share & invite",
      appearance: "Appearance",
      audio: "Audio",
      settings: "Settings",
    }[page] || "Wall"
  );
}
