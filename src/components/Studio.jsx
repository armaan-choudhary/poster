import React, { useEffect, useRef, useState } from "react";
import PostStudio from "./PostStudio";
import ShortcutsDialog from "./ShortcutsDialog";
import "../styles/studio.css";

export default function Studio({
  startPost = false,
  recap = false,
  invite = false,
  posts = [],
  close,
  initialPost = null,
  handle = "",
  onPinToWall = null,
  globalTrack = null,
  onOpenAudio = null,
  onOpenShortcuts = null,
}) {
  const dialog = useRef(null);
  const editor = useRef(null);
  const [localShortcutsOpen, setLocalShortcutsOpen] = useState(false);

  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);

  const initialStoryPreset = recap
    ? "Recap"
    : invite
      ? "Invite"
      : initialPost
        ? "Reply"
        : null;

  const openHelp = onOpenShortcuts || (() => setLocalShortcutsOpen(true));

  return (
    <dialog
      className="studio-root"
      ref={dialog}
      aria-label="Poster Studio"
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        editor.current?.leave();
      }}
    >
      <PostStudio
        ref={editor}
        visible
        posts={posts}
        handle={handle}
        startPost={startPost}
        initialStoryPreset={initialStoryPreset}
        initialPost={initialPost}
        onPinToWall={onPinToWall}
        globalTrack={globalTrack}
        onOpenAudio={onOpenAudio}
        onOpenShortcuts={openHelp}
        close={close}
      />
      {!onOpenShortcuts && (
        <ShortcutsDialog
          open={localShortcutsOpen}
          context="studio"
          onClose={() => setLocalShortcutsOpen(false)}
        />
      )}
    </dialog>
  );
}
