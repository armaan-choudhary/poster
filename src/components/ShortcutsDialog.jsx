import React, { useEffect, useRef } from "react";
import {
  formatComboTokens,
  getShortcutGroups,
  isMacPlatform,
} from "../lib/shortcuts.mjs";
import "../styles/menus.css";

function KeycapCombo({ combo, mac }) {
  const tokens = formatComboTokens(combo, mac);
  return (
    <span className="kbd-combo">
      {tokens.map((tok, i) => (
        <React.Fragment key={`${combo}-${i}`}>
          {!mac && i > 0 && <span className="kbd-sep" aria-hidden="true">+</span>}
          <kbd className="kbd">{tok}</kbd>
        </React.Fragment>
      ))}
    </span>
  );
}

export default function ShortcutsDialog({
  open,
  context = "wall",
  onClose,
}) {
  const ref = useRef(null);
  const closeBtnRef = useRef(null);
  const restoreRef = useRef(null);
  const mac = isMacPlatform();
  const groups = getShortcutGroups(context);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open) {
      restoreRef.current = document.activeElement;
      if (!d.open) d.showModal();
      requestAnimationFrame(() => {
        closeBtnRef.current?.focus({ preventScroll: true });
      });
    } else if (d.open) {
      d.close();
      const prev = restoreRef.current;
      restoreRef.current = null;
      if (prev && typeof prev.focus === "function" && prev.isConnected) {
        prev.focus({ preventScroll: true });
      }
    }
  }, [open]);

  useEffect(() => {
    return () => {
      const d = ref.current;
      if (d?.open) d.close();
      const prev = restoreRef.current;
      restoreRef.current = null;
      if (prev && typeof prev.focus === "function" && prev.isConnected) {
        prev.focus({ preventScroll: true });
      }
    };
  }, []);

  if (!open) return null;

  return (
    <dialog
      ref={ref}
      className="menu shortcuts-dialog"
      aria-labelledby="shortcuts-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") {
          e.preventDefault();
          onClose();
        }
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          const r = ref.current.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          ) {
            onClose();
          }
        }
      }}
    >
      <div className="menu-bar">
        <h2 id="shortcuts-dialog-title">Keyboard shortcuts</h2>
        <button
          ref={closeBtnRef}
          type="button"
          aria-label="Close keyboard shortcuts"
          onClick={onClose}
        >
          ×
        </button>
      </div>
      <div className="menu-body shortcuts-body">
        <p className="shortcuts-note">
          Single-letter shortcuts pause while typing in inputs, search, or text editors.
          {context === "memoryDetail" && " Global navigation resumes after closing this dialog."}
        </p>
        {groups.map((group) => (
          <section className="shortcuts-group" key={group.id} aria-label={group.title}>
            <h3 className="shortcuts-group-title">{group.title}</h3>
            <dl className="shortcuts-list">
              {group.items.map((item) => (
                <div className="shortcuts-row" key={item.description}>
                  <dt className="shortcuts-desc">{item.description}</dt>
                  <dd className="shortcuts-keys">
                    {item.combos.map((combo, idx) => (
                      <React.Fragment key={combo}>
                        {idx > 0 && <span className="kbd-alt-sep" aria-hidden="true">/</span>}
                        <KeycapCombo combo={combo} mac={mac} />
                      </React.Fragment>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </dialog>
  );
}
