"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSfx } from "./sfx-provider";

interface FooterCopyEmailProps {
  email: string;
}

export function FooterCopyEmail({ email }: FooterCopyEmailProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);
  const { playSfx } = useSfx();

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(email);
    } catch {
      // Fallback for restricted clipboard contexts.
      const input = document.createElement("textarea");
      input.value = email;
      input.setAttribute("readonly", "");
      input.style.position = "fixed";
      input.style.opacity = "0";
      document.body.appendChild(input);
      input.select();
      try {
        document.execCommand("copy");
      } catch {
        // Ignore fallback failure silently.
      }
      document.body.removeChild(input);
    }

    playSfx("confirm");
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
    <div className="footer-email-row">
      <button
        type="button"
        className="footer-email-btn"
        data-cursor={copied ? "COPIED" : "COPY"}
        onClick={() => void handleCopy()}
        aria-label={`Copy email address ${email}`}
      >
        <span>{email}</span>
        <span className="footer-email-icon" aria-hidden="true">
          {copied ? <Check size={13} strokeWidth={2.2} /> : <Copy size={13} strokeWidth={1.8} />}
        </span>
      </button>
      <span
        className="footer-copied-badge"
        data-visible={copied ? "true" : undefined}
        role="status"
        aria-live="polite"
      >
        {copied ? "Copied" : ""}
      </span>
    </div>
  );
}
