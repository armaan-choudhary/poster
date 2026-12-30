import React, { useRef } from "react";
import { OwnerLinkSection, Recovery, Verify } from "./Menus";

export default function SettingsPage({
  wall,
  handle,
  publicLink,
  token,
  api,
  reload,
  section,
  onSectionChange,
  onRotateToken,
  onForgetDevice,
}) {
  const recoveryRef = useRef(null);

  return (
    <main className="owner-page">
      <div className="owner-page-inner">
        <header className="owner-page-head">
          <div>
            <h1 tabIndex={-1}>Settings</h1>
            <p>
              @{handle} · {wall.posts.length}{" "}
              {wall.posts.length === 1 ? "memory" : "memories"}
            </p>
          </div>
        </header>

        <div className="page-tabs" role="tablist" aria-label="Settings sections">
          {[
            ["access", "Access & security"],
            ["instagram", "Instagram"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={section === id}
              onClick={() => onSectionChange(id)}
            >
              {label}
              {id === "instagram" && wall.verified ? " ✓" : ""}
            </button>
          ))}
        </div>

        <div key={section} className="page-tab-stage" role="tabpanel">
        {section === "access" && (
          <>
            <section className="page-card">
              <h2>Owner link</h2>
              <OwnerLinkSection
                publicLink={publicLink}
                token={token}
                onSetupRecovery={() => {
                  recoveryRef.current?.scrollIntoView({
                    behavior: "smooth",
                    block: "center",
                  });
                }}
              />
            </section>

            <section className="page-card" ref={recoveryRef}>
              <h2>Recovery code</h2>
              <Recovery api={api} wall={wall} />
            </section>

            <section className="page-card">
              <h2>Danger zone</h2>
              <p>
                Replacing your owner link immediately revokes the previous link
                on every device.
              </p>
              <div className="page-actions-row">
                <button type="button" onClick={onRotateToken}>
                  Replace owner link
                </button>
                <button type="button" className="danger" onClick={onForgetDevice}>
                  Forget access on this device
                </button>
              </div>
            </section>
          </>
        )}

        {section === "instagram" && (
          <section className="page-card">
            <h2>Instagram verification</h2>
            <Verify
              wall={wall}
              api={api}
              handle={handle}
              reload={reload}
            />
          </section>
        )}
        </div>
      </div>
    </main>
  );
}
