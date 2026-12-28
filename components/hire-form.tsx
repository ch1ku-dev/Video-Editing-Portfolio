"use client";

import { ArrowUpRight } from "lucide-react";
import { useState, type FormEvent } from "react";

const PROJECT_TYPES = [
  "Short-Form Edit",
  "2.5D Documentary",
  "UI Motion",
  "Monthly Retainer",
] as const;

type ProjectType = (typeof PROJECT_TYPES)[number];

export function HireForm() {
  const [projectType, setProjectType] = useState<ProjectType>("Short-Form Edit");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ kind: "sent" | "error"; text: string } | null>(
    null,
  );

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();
    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);

    if (!trimmedName) {
      setStatus({ kind: "error", text: "Please enter your name." });
      return;
    }
    if (!emailValid) {
      setStatus({ kind: "error", text: "Please enter a valid email address." });
      return;
    }
    if (!trimmedMessage) {
      setStatus({ kind: "error", text: "Please share a few project details." });
      return;
    }

    const accessKey =
      process.env.NEXT_PUBLIC_WEB3FORMS_KEY ||
      "f637fe51-388f-4fe9-9dc1-6ef8661e8d41";

    setSubmitting(true);
    setStatus(null);

    try {
      const res = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          access_key: accessKey,
          subject: `New Portfolio Inquiry — ${projectType} (${trimmedName})`,
          from_name: "Portfolio Brief Builder",
          project_type: projectType,
          name: trimmedName,
          email: trimmedEmail,
          message: trimmedMessage,
        }),
      });

      const result = (await res.json().catch(() => null)) as { success?: boolean } | null;
      if (!res.ok || !result?.success) {
        throw new Error("Submission failed");
      }

      setName("");
      setEmail("");
      setMessage("");
      setStatus({
        kind: "sent",
        text: "Inquiry sent — I'll reply within 12 hours.",
      });
    } catch {
      setStatus({
        kind: "error",
        text: "Something went wrong sending your inquiry. Please email sm2007153@gmail.com directly.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="hire-editorial-form" onSubmit={(e) => void handleSubmit(e)}>
      <fieldset className="hire-group">
        <legend className="hire-field-label">Project Type</legend>
        <div className="hire-pill-row">
          {PROJECT_TYPES.map((type) => {
            const active = projectType === type;
            return (
              <button
                key={type}
                type="button"
                className="hire-pill"
                aria-pressed={active}
                data-active={active ? "true" : undefined}
                onClick={() => {
                  setProjectType(type);
                  if (status) setStatus(null);
                }}
              >
                {type}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="hire-client-grid">
        <label className="hire-underline-field">
          <span className="hire-field-label">Your Name</span>
          <span className="hire-input-wrap">
            <input
              name="name"
              type="text"
              autoComplete="name"
              placeholder="Rohan Sharma"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (status) setStatus(null);
              }}
              required
            />
          </span>
        </label>
        <label className="hire-underline-field">
          <span className="hire-field-label">Your Email</span>
          <span className="hire-input-wrap">
            <input
              name="email"
              type="email"
              autoComplete="email"
              placeholder="rohan@brand.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (status) setStatus(null);
              }}
              required
            />
          </span>
        </label>
      </div>

      <label className="hire-underline-field">
        <span className="hire-field-label">Project Details</span>
        <span className="hire-input-wrap">
          <textarea
            name="message"
            rows={3}
            placeholder="Paste your Drive / Frame.io footage link, target length, and reference vibe..."
            value={message}
            onChange={(event) => {
              setMessage(event.target.value);
              if (status) setStatus(null);
            }}
            required
          />
        </span>
      </label>

      <div className="hire-actions-row">
        <button
          type="submit"
          className="hire-btn-primary"
          disabled={submitting}
        >
          {submitting ? "Sending..." : "Send Inquiry"}
          <ArrowUpRight className="hire-btn-arrow" size={15} strokeWidth={2} aria-hidden="true" />
        </button>

        {status && (
          <p
            className={`hire-status hire-status-${status.kind}`}
            role="status"
            aria-live="polite"
          >
            {status.text}
          </p>
        )}
      </div>
    </form>
  );
}
