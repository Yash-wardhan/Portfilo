"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { profile } from "@/content/site";

type Status = "idle" | "sending" | "sent" | "mailto";

const field =
  "mt-2 w-full rounded-md border border-paper/15 bg-ink/80 px-4 py-3 text-base text-paper placeholder:text-mute/60 transition-colors hover:border-paper/30 focus:border-accent focus:outline-none";

/**
 * Posts to Netlify Forms (the form is declared in public/__forms.html so
 * Netlify detects it at deploy time). Anywhere that endpoint is not available,
 * such as local dev, the message opens in the visitor's mail client instead,
 * so the form never dead-ends.
 */
export function ContactForm() {
  const [status, setStatus] = useState<Status>("idle");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    if (data.get("bot-field")) return;
    setStatus("sending");

    const body = new URLSearchParams();
    data.forEach((v, k) => body.append(k, String(v)));

    try {
      const res = await fetch("/__forms.html", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      });
      if (!res.ok) throw new Error(String(res.status));
      form.reset();
      setStatus("sent");
    } catch {
      const subject = encodeURIComponent(`Portfolio enquiry from ${data.get("name")}`);
      const text = encodeURIComponent(`${data.get("message")}\n\n${data.get("name")}\n${data.get("email")}`);
      window.location.href = `mailto:${profile.email}?subject=${subject}&body=${text}`;
      setStatus("mailto");
    }
  }

  return (
    <form name="contact" onSubmit={onSubmit} className="space-y-5">
      <input type="hidden" name="form-name" value="contact" />
      <p className="hidden">
        <label>
          Leave this empty <input name="bot-field" tabIndex={-1} autoComplete="off" />
        </label>
      </p>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-sm text-mute">
          Name
          <input className={field} name="name" type="text" autoComplete="name" required />
        </label>
        <label className="block text-sm text-mute">
          Email
          <input className={field} name="email" type="email" autoComplete="email" required />
        </label>
      </div>
      <label className="block text-sm text-mute">
        Message
        <textarea className={`${field} min-h-36 resize-y`} name="message" required />
      </label>
      <div className="flex flex-wrap items-center gap-5">
        <button
          type="submit"
          disabled={status === "sending"}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-paper px-6 text-sm font-medium text-ink transition-colors hover:bg-accent disabled:opacity-60"
        >
          {status === "sending" ? "Sending" : "Send message"}
          <ArrowRight size={16} strokeWidth={1.75} aria-hidden />
        </button>
        <p role="status" aria-live="polite" className="text-sm text-silver">
          {status === "sent" && "Message sent. I'll reply by email."}
          {status === "mailto" && "Opening your mail app to send this message."}
        </p>
      </div>
    </form>
  );
}
