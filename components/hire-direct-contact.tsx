"use client";

import { ArrowUpRight, Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { contact } from "@/src/data/site";

const GMAIL_COMPOSE_URL = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(contact.email)}`;

export function HireDirectContact() {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(contact.email);
    } catch {
      const input = document.createElement("textarea");
      input.value = contact.email;
      input.setAttribute("readonly", "");
      input.style.position = "fixed";
      input.style.opacity = "0";
      document.body.appendChild(input);
      input.select();
      try {
        document.execCommand("copy");
      } catch {}
      document.body.removeChild(input);
    }

    setCopied(true);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setCopied(false);
      timerRef.current = null;
    }, 2000);
  };

  return (
    <div className="hire-direct-block">
      <span className="hire-direct-label">Direct Contact</span>
      <button
        type="button"
        className="hire-copy-email-btn"
        data-copied={copied ? "true" : undefined}
        data-cursor={copied ? "COPIED" : "COPY"}
        onClick={() => void handleCopyEmail()}
        aria-label={`Copy email address ${contact.email}`}
      >
        <span className="hire-copy-email-text">{contact.email}</span>
        <span className="hire-copy-email-state" aria-live="polite">
          {copied ? (
            <>
              <Check size={13} strokeWidth={2.4} aria-hidden="true" />
              COPIED
            </>
          ) : (
            <Copy size={14} strokeWidth={1.8} aria-hidden="true" />
          )}
        </span>
      </button>
      <a
        href={GMAIL_COMPOSE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="hire-gmail-link"
      >
        Open directly in Gmail Web
        <ArrowUpRight size={13} aria-hidden="true" />
      </a>
    </div>
  );
}
