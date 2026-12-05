"use client";

import { useState, useTransition } from "react";
import { shareAction, trackShareAction, unshareAction } from "@/lib/actions/engage";

/**
 * Share buttons for LinkedIn, WhatsApp, Facebook and X, plus copy link. Pass `url` for a page that is already public
 * (a certificate's verification page), or `share` to create the learner's public achievement page on first use.
 */
export function ShareMenu({
  url,
  text,
  kind,
  share,
  sharedCode,
  label = "Share",
}: {
  url?: string;
  text: string;
  kind: string;
  share?: { kind: string; ref: string };
  sharedCode?: string | null;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState<string | null>(url ? absolute(url) : sharedCode ? absolute(`/a/${sharedCode}`) : null);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();

  const openMenu = () => {
    if (link) return setOpen((o) => !o);
    if (!share) return;
    start(async () => {
      const r = await shareAction(share.kind, share.ref);
      if (r.ok && r.url) {
        setLink(r.url);
        setOpen(true);
      } else setErr(r.error ?? "Could not create the link.");
    });
  };
  const track = (network: string) => void trackShareAction(network, kind);
  const enc = encodeURIComponent;

  return (
    <div className="sharemenu">
      <button type="button" className="btn btn--ghost btn--sm sharemenu__btn" onClick={openMenu} aria-expanded={open} disabled={pending}>
        <span className="btn__label">{pending ? "Creating link…" : `↗ ${label}`}</span>
      </button>
      {err && <span className="lms-form__msg is-err">{err}</span>}
      {open && link && (
        <div className="sharemenu__panel" role="group" aria-label="Share on">
          <a className="share-net share-net--li" href={`https://www.linkedin.com/sharing/share-offsite/?url=${enc(link)}`} target="_blank" rel="noopener noreferrer" onClick={() => track("linkedin")}>
            <b aria-hidden="true">in</b> LinkedIn
          </a>
          <a className="share-net share-net--wa" href={`https://wa.me/?text=${enc(`${text} ${link}`)}`} target="_blank" rel="noopener noreferrer" onClick={() => track("whatsapp")}>
            <b aria-hidden="true">✆</b> WhatsApp
          </a>
          <a className="share-net share-net--fb" href={`https://www.facebook.com/sharer/sharer.php?u=${enc(link)}`} target="_blank" rel="noopener noreferrer" onClick={() => track("facebook")}>
            <b aria-hidden="true">f</b> Facebook
          </a>
          <a className="share-net share-net--x" href={`https://twitter.com/intent/tweet?text=${enc(text)}&url=${enc(link)}`} target="_blank" rel="noopener noreferrer" onClick={() => track("x")}>
            <b aria-hidden="true">𝕏</b> X
          </a>
          <button
            type="button"
            className="share-net"
            onClick={async () => {
              track("copy");
              try {
                await navigator.clipboard.writeText(link);
                setCopied(true);
              } catch {
                setCopied(false);
              }
            }}
          >
            <b aria-hidden="true">🔗</b> {copied ? "Copied!" : "Copy link"}
          </button>
          {share && sharedCode !== undefined && (
            <button
              type="button"
              className="share-net share-net--off"
              onClick={() =>
                start(async () => {
                  const code = link.split("/a/")[1];
                  if (code) await unshareAction(code);
                  setLink(null);
                  setOpen(false);
                })
              }
            >
              Make private
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const absolute = (u: string) => (u.startsWith("http") ? u : typeof window === "undefined" ? u : `${window.location.origin}${u}`);
