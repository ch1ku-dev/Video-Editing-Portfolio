"use client";

import { ArrowUpRight, Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { contact, socialProfiles } from "@/src/data/site";
import { WhatsAppIcon } from "./whatsapp-icon";

const whatsappHref =
  socialProfiles.whatsapp &&
  URL.canParse(socialProfiles.whatsapp) &&
  new URL(socialProfiles.whatsapp).protocol === "https:"
    ? socialProfiles.whatsapp
    : null;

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
      <span className="hire-direct-label">Direct Email</span>
      <div className="hire-email-row">
        <a href={`mailto:${contact.email}`} className="hire-email-link">
          {contact.email}
        </a>
        <button
          type="button"
          className="hire-email-copy-btn"
          data-copied={copied ? "true" : undefined}
          data-cursor={copied ? "COPIED" : "COPY"}
          onClick={() => void handleCopyEmail()}
          aria-label={`Copy email address ${contact.email}`}
        >
          {copied ? (
            <>
              <span>Copied</span>
              <Check size={12} strokeWidth={2.4} aria-hidden="true" />
            </>
          ) : (
            <Copy size={14} strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>
      </div>
      {whatsappHref && (
        <a
          className="hire-whatsapp-link"
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat on WhatsApp"
        >
          <WhatsAppIcon size={15} />
          <span>Chat on WhatsApp</span>
          <ArrowUpRight
            className="hire-whatsapp-arrow"
            size={13}
            strokeWidth={2}
            aria-hidden="true"
          />
        </a>
      )}
    </div>
  );
}
