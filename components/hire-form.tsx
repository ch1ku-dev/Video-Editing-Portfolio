"use client";

import { ArrowUpRight, Check, Copy } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { contact } from "@/src/data/site";

const EDIT_STYLES = [
  { id: "High-Retention Short", format: "9:16 VERTICAL MASTER" },
  { id: "2.5D Documentary", format: "16:9 / 9:16 MASTER" },
  { id: "SaaS / UI Motion", format: "16:9 / 1:1 MASTER" },
  { id: "YouTube Long-Form", format: "16:9 4K MASTER" },
  { id: "Monthly Retainer", format: "MULTI-FORMAT PIPELINE" },
] as const;

const ADD_ONS = [
  "Custom SFX & Mix",
  "Rec.709 Color Grade",
  "Kinetic Captions",
  "Hook Variants",
] as const;

const TIMELINES = [
  { id: "Standard (3–5 Days)", turnaround: "3–5 DAYS" },
  { id: "Priority Rush (48h)", turnaround: "48 HOURS" },
  { id: "Flexible", turnaround: "FLEXIBLE" },
] as const;

type EditStyleId = (typeof EDIT_STYLES)[number]["id"];
type AddOnId = (typeof ADD_ONS)[number];
type TimelineId = (typeof TIMELINES)[number]["id"];

function formatScopeHeader(style: EditStyleId, timeline: TimelineId, addOns: AddOnId[]) {
  const scopeLine = `Scope: ${style} · ${timeline}`;
  const addOnLine = `Add-ons: ${addOns.length > 0 ? addOns.join(", ") : "None selected"}`;
  return { scopeLine, addOnLine };
}

function buildInitialBrief(style: EditStyleId, timeline: TimelineId, addOns: AddOnId[]) {
  const { scopeLine, addOnLine } = formatScopeHeader(style, timeline, addOns);
  return [
    scopeLine,
    addOnLine,
    "Raw Footage Link (Drive / Frame.io): ",
    "Target Length & Reference Vibe: ",
  ].join("\n");
}

function syncBriefHeader(
  currentText: string,
  style: EditStyleId,
  timeline: TimelineId,
  addOns: AddOnId[],
) {
  const { scopeLine, addOnLine } = formatScopeHeader(style, timeline, addOns);
  const lines = currentText.split(/\r?\n/);

  let foundScope = false;
  let foundAddOns = false;

  const updated = lines.map((line) => {
    if (/^Scope\s*:/i.test(line.trim())) {
      foundScope = true;
      return scopeLine;
    }
    if (/^Add-ons\s*:/i.test(line.trim())) {
      foundAddOns = true;
      return addOnLine;
    }
    return line;
  });

  if (!foundAddOns) {
    const scopeIdx = updated.findIndex((line) => /^Scope\s*:/i.test(line.trim()));
    if (scopeIdx >= 0) {
      updated.splice(scopeIdx + 1, 0, addOnLine);
    } else {
      updated.unshift(addOnLine);
    }
  }

  if (!foundScope) {
    updated.unshift(scopeLine);
  }

  return updated.join("\n");
}

async function copyTextToClipboard(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand("copy");
    } catch {}
    document.body.removeChild(area);
  }
}

export function HireForm() {
  const [editStyle, setEditStyle] = useState<EditStyleId>("2.5D Documentary");
  const [addOns, setAddOns] = useState<AddOnId[]>([
    "Custom SFX & Mix",
    "Rec.709 Color Grade",
  ]);
  const [timeline, setTimeline] = useState<TimelineId>("Standard (3–5 Days)");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [brief, setBrief] = useState(() =>
    buildInitialBrief("2.5D Documentary", "Standard (3–5 Days)", [
      "Custom SFX & Mix",
      "Rec.709 Color Grade",
    ]),
  );

  const [submitting, setSubmitting] = useState(false);
  const [copiedBrief, setCopiedBrief] = useState(false);
  const [status, setStatus] = useState<{ kind: "sent" | "gmail" | "error"; text: string } | null>(
    null,
  );
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const selectedStyle = EDIT_STYLES.find((s) => s.id === editStyle) ?? EDIT_STYLES[1];
  const selectedTimeline = TIMELINES.find((t) => t.id === timeline) ?? TIMELINES[0];

  const handleSelectStyle = (nextStyle: EditStyleId) => {
    setEditStyle(nextStyle);
    setBrief((prev) => syncBriefHeader(prev, nextStyle, timeline, addOns));
    setStatus(null);
  };

  const handleToggleAddOn = (item: AddOnId) => {
    const nextAddOns = addOns.includes(item)
      ? addOns.filter((a) => a !== item)
      : [...addOns, item];
    setAddOns(nextAddOns);
    setBrief((prev) => syncBriefHeader(prev, editStyle, timeline, nextAddOns));
    setStatus(null);
  };

  const handleSelectTimeline = (nextTimeline: TimelineId) => {
    setTimeline(nextTimeline);
    setBrief((prev) => syncBriefHeader(prev, editStyle, nextTimeline, addOns));
    setStatus(null);
  };

  const buildFullInquiry = () => {
    const senderName = name.trim() || "—";
    const senderEmail = email.trim() || "—";
    return [
      `To: ${contact.email}`,
      `From: ${senderName} <${senderEmail}>`,
      `Edit Style: ${editStyle}`,
      `Timeline: ${timeline}`,
      `Add-ons: ${addOns.length > 0 ? addOns.join(", ") : "None"}`,
      "",
      brief.trim(),
    ].join("\n");
  };

  const handleCopyBrief = async () => {
    await copyTextToClipboard(buildFullInquiry());
    setCopiedBrief(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedBrief(false);
      copyTimerRef.current = null;
    }, 2000);
  };

  const openGmailFallback = async () => {
    const subject = `Project Inquiry: ${editStyle} (${timeline})${name.trim() ? ` — ${name.trim()}` : ""}`;
    const body = [
      `Name: ${name.trim()}`,
      `Email: ${email.trim()}`,
      "",
      brief.trim(),
    ].join("\n");

    await copyTextToClipboard(buildFullInquiry());
    setStatus({
      kind: "gmail",
      text: "Brief copied! Opening Gmail compose...",
    });

    const url = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
      contact.email,
    )}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    if (!trimmedName || !trimmedEmail) {
      setStatus({
        kind: "error",
        text: "Please enter both your name and email address.",
      });
      return;
    }

    const formspreeId = process.env.NEXT_PUBLIC_FORMSPREE_ID;
    const web3formsKey = process.env.NEXT_PUBLIC_WEB3FORMS_KEY;

    if (!formspreeId && !web3formsKey) {
      await openGmailFallback();
      return;
    }

    setSubmitting(true);
    setStatus(null);

    try {
      const subject = `Project Inquiry: ${editStyle} (${timeline}) — ${trimmedName}`;
      const endpoint = formspreeId
        ? `https://formspree.io/f/${formspreeId}`
        : "https://api.web3forms.com/submit";
      const payload = formspreeId
        ? {
            name: trimmedName,
            email: trimmedEmail,
            editStyle,
            addOns: addOns.join(", "),
            timeline,
            message: brief.trim(),
            _subject: subject,
          }
        : {
            access_key: web3formsKey,
            subject,
            from_name: trimmedName,
            email: trimmedEmail,
            message: buildFullInquiry(),
          };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error("Submission request failed");

      setStatus({
        kind: "sent",
        text: "BRIEF SENT ✓ — I'll reply within 12 hours.",
      });
    } catch {
      await openGmailFallback();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="hire-brief-form" onSubmit={(e) => void handleSubmit(e)}>
      {/* 01 · EDIT STYLE */}
      <fieldset className="hire-group">
        <legend className="hire-group-label">01 · Edit Style</legend>
        <div className="hire-pill-row">
          {EDIT_STYLES.map((style) => {
            const active = editStyle === style.id;
            return (
              <button
                key={style.id}
                type="button"
                className="hire-pill"
                aria-pressed={active}
                data-active={active ? "true" : undefined}
                onClick={() => handleSelectStyle(style.id)}
              >
                {style.id}
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* 02 · ADD-ONS */}
      <fieldset className="hire-group">
        <legend className="hire-group-label">
          02 · Add-ons <span className="hire-group-hint">(multi-select)</span>
        </legend>
        <div className="hire-pill-row">
          {ADD_ONS.map((addon) => {
            const active = addOns.includes(addon);
            return (
              <button
                key={addon}
                type="button"
                className="hire-pill"
                aria-pressed={active}
                data-active={active ? "true" : undefined}
                onClick={() => handleToggleAddOn(addon)}
              >
                {active && <Check size={12} strokeWidth={2.5} aria-hidden="true" />}
                <span>{addon}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* 03 · TIMELINE */}
      <fieldset className="hire-group">
        <legend className="hire-group-label">03 · Timeline</legend>
        <div className="hire-pill-row">
          {TIMELINES.map((item) => {
            const active = timeline === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className="hire-pill"
                aria-pressed={active}
                data-active={active ? "true" : undefined}
                onClick={() => handleSelectTimeline(item.id)}
              >
                {item.id}
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* Live Telemetry Strip */}
      <div className="hire-telemetry" aria-live="polite">
        <span className="hire-telemetry-dot" aria-hidden="true" />
        <span>
          EST. TURNAROUND: <strong>{selectedTimeline.turnaround}</strong> · FORMAT:{" "}
          <strong>{selectedStyle.format}</strong>
        </span>
      </div>

      {/* 2-Column Client Details */}
      <div className="hire-client-grid">
        <label className="hire-field">
          <span className="hire-field-label">Your Name</span>
          <input
            name="name"
            type="text"
            autoComplete="name"
            placeholder="e.g. Rohan Sharma / Studio Name"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              if (status) setStatus(null);
            }}
            required
          />
        </label>
        <label className="hire-field">
          <span className="hire-field-label">Your Email</span>
          <input
            name="email"
            type="email"
            autoComplete="email"
            placeholder="e.g. rohan@brand.com"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (status) setStatus(null);
            }}
            required
          />
        </label>
      </div>

      {/* Guided Brief Textarea */}
      <label className="hire-field hire-field-brief">
        <span className="hire-field-label">Project Brief &amp; Footage Link</span>
        <textarea
          name="brief"
          rows={5}
          value={brief}
          onChange={(event) => setBrief(event.target.value)}
          required
        />
      </label>

      {/* Reliable 3-way Action Row */}
      <div className="hire-actions-row">
        <button
          type="submit"
          className="hire-btn-primary"
          disabled={submitting}
        >
          <span>{submitting ? "Sending..." : "Send Brief"}</span>
          <ArrowUpRight size={15} aria-hidden="true" />
        </button>

        <button
          type="button"
          className="hire-btn-secondary"
          data-copied={copiedBrief ? "true" : undefined}
          data-cursor={copiedBrief ? "COPIED" : "COPY"}
          onClick={() => void handleCopyBrief()}
        >
          {copiedBrief ? (
            <>
              <Check size={14} strokeWidth={2.4} aria-hidden="true" />
              <span>COPIED</span>
            </>
          ) : (
            <>
              <Copy size={14} strokeWidth={1.8} aria-hidden="true" />
              <span>Copy Brief</span>
            </>
          )}
        </button>
      </div>

      {status && (
        <p
          className={`hire-status hire-status-${status.kind}`}
          role="status"
          aria-live="polite"
        >
          {status.text}
        </p>
      )}
    </form>
  );
}
