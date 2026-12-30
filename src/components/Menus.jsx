import React, { useState, useEffect, useRef } from "react";
import "../styles/menus.css";
import keys from "../../assets/key.webp";
import { inviteLink } from "../lib/links.mjs";
import { getQrDataUrl } from "../lib/qr.js";

export function Modal({ title, children, close, back }) {
  const ref = useRef();
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      className="menu"
      ref={ref}
      aria-labelledby="menu-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) {
          const r = ref.current.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            close();
        }
      }}
    >
      <div className="menu-bar">
        {back && (
          <button aria-label="Back" onClick={back}>
            ←
          </button>
        )}
        <h2 id="menu-title">{title}</h2>
        <button aria-label="Close" onClick={close}>
          ×
        </button>
      </div>
      <div className="menu-body">{children}</div>
    </dialog>
  );
}
export function Toast({ toast, dismiss, onView }) {
  if (!toast) return null;
  return (
    <div className="toast-wrap">
      <div
        className={"toast" + (toast.error ? " is-error" : "")}
        role={toast.error ? "alert" : "status"}
        aria-live="polite"
      >
        <span>{toast.message}</span>
        {toast.memoryId && (
          <button onClick={() => { dismiss(); onView(); }}>View</button>
        )}
        <button aria-label="Dismiss message" onClick={dismiss}>
          ×
        </button>
      </div>
    </div>
  );
}
export function ConfirmDialog({ prompt, close }) {
  if (!prompt) return null;
  return (
    <Modal title={prompt.title || "Confirm"} close={close}>
      <p>{prompt.message}</p>
      <div className="confirm-actions">
        <button onClick={close}>Cancel</button>
        <button
          className={prompt.danger ? "danger" : "hot"}
          onClick={() => {
            close();
            prompt.onConfirm();
          }}
        >
          {prompt.confirmLabel || "Confirm"}
        </button>
      </div>
    </Modal>
  );
}
export function Copy({
  value,
  children,
  primary = false,
  buttonRef,
  title,
  ariaKeyShortcuts,
}) {
  const [status, set] = useState("");
  return (
    <>
      <button
        ref={buttonRef}
        className={primary ? "hot" : ""}
        title={title}
        aria-keyshortcuts={ariaKeyShortcuts}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            set("Copied");
          } catch {
            set("Select and copy below");
          }
        }}
      >
        {status || children}
      </button>
      {status.startsWith("Select") && (
        <input
          aria-label="Copy manually"
          value={value}
          readOnly
          onFocus={(e) => e.target.select()}
        />
      )}
    </>
  );
}
export function GuestInviteLink({
  publicLink,
  wallTitle,
  wallAccent,
  onDesignInvite,
}) {
  const [qr, setQr] = useState("");
  const link = inviteLink(publicLink);
  useEffect(() => {
    let alive = true;
    getQrDataUrl(link, { size: 320 })
      .then((src) => {
        if (alive) setQr(src);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [link]);
  return (
    <>
      {wallTitle && (
        <span
          className="invite-wall-title"
          style={wallAccent ? { "--g-accent": wallAccent } : undefined}
        >
          {wallTitle}
        </span>
      )}
      <p>Share this link or scan the QR code to leave a memory.</p>
      {qr && (
        <div className="invite-top">
          <img
            className="invite-qr"
            src={qr}
            alt="QR code for guest link"
          />
          <div className="invite-side-actions">
            <a
              className="menu-link"
              href={qr}
              download={(publicLink.split("/").pop() || "poster") + "-qr.png"}
            >
              Save QR ↓
            </a>
            {onDesignInvite && (
              <button type="button" onClick={onDesignInvite}>
                Design invite
              </button>
            )}
          </div>
        </div>
      )}
      <div className="link-field">
        <input
          type="text"
          aria-label="Guest link"
          readOnly
          value={link}
          onFocus={(e) => e.target.select()}
        />
      </div>
      <Copy primary value={link}>
        Copy guest link
      </Copy>
      {["127.0.0.1", "localhost"].includes(location.hostname) && (
        <small>Local links work on this device only.</small>
      )}
    </>
  );
}

export function OwnerLinkSection({ publicLink, token, onSetupRecovery }) {
  const [show, toggle] = useState(false);
  const link = publicLink + "#" + token;
  return (
    <>
      <img className="keys" src={keys} alt="" />
      <p>
        Anyone with this link can manage your wall. Save it privately and keep
        a separate recovery code.
      </p>
      <div className="link-field">
        <input
          type={show ? "text" : "password"}
          aria-label="Owner link"
          readOnly
          value={link}
          onFocus={(e) => e.target.select()}
        />
        <button type="button" onClick={() => toggle(!show)}>
          {show ? "Hide" : "Show"}
        </button>
      </div>
      <div className="page-actions-row">
        <Copy primary value={link}>
          Copy owner link
        </Copy>
        {onSetupRecovery && (
          <button type="button" onClick={onSetupRecovery}>
            Set up recovery
          </button>
        )}
      </div>
    </>
  );
}

export function Recovery({ api, wall }) {
  const [code, set] = useState(""),
    [error, warn] = useState("");
  return (
    <>
      <p>
        {code
          ? "Save this code somewhere private. It will only appear here once."
          : "A one-time recovery code lets you replace a lost owner link. Keep it separate from the link."}
      </p>
      {code ? (
        <>
          <code className="recovery-code">{code}</code>
          <Copy primary value={code}>
            Copy recovery code
          </Copy>
        </>
      ) : (
        <>
          {wall.hasRecovery && (
            <small>Generating a replacement disables your current code.</small>
          )}
          <button
            className="hot"
            onClick={async () => {
              try {
                set((await api("backup")).code);
              } catch (e) {
                warn(e.message);
              }
            }}
          >
            {wall.hasRecovery
              ? "Replace recovery code"
              : "Generate recovery code"}
          </button>
        </>
      )}
      {error && <small role="alert">{error}</small>}
    </>
  );
}
export function Verify({ wall, api, handle, reload, close }) {
  const [code, set] = useState(""),
    [status, message] = useState("");
  if (wall.verified) return <p>@{handle} is verified.</p>;
  if (!wall.instagram)
    return (
      <p>
        Instagram verification is unavailable on this server. Your handle is
        unverified.
      </p>
    );
  return (
    <>
      <p>
        Send the code from @{handle} to @{wall.instagram} on Instagram. It
        expires in 10 minutes.
      </p>
      {code ? (
        <>
          <code className="recovery-code">{code}</code>
          <Copy primary value={code}>
            Copy message
          </Copy>
          <a
            className="menu-link"
            href={"https://ig.me/m/" + wall.instagram}
            target="_blank"
            rel="noreferrer"
          >
            Open Instagram ↗
          </a>
          <button
            onClick={async () => {
              const result = await reload();
              if (result?.verified) close?.();
              else
                message(
                  "No matching message yet. Check your sending account and try again.",
                );
            }}
          >
            Check verification
          </button>
        </>
      ) : (
        <button
          className="hot"
          onClick={async () => {
            try {
              set((await api("challenge")).code);
            } catch (e) {
              message(e.message);
            }
          }}
        >
          Get verification code
        </button>
      )}
      {status && <small role="status">{status}</small>}
    </>
  );
}
