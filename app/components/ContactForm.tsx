"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { TurnstileWidget, type TurnstileWidgetHandle } from "@/app/components/TurnstileWidget";
import {
  contactFormSchema,
  type ContactFormData,
} from "@/app/lib/validation";

const inputClassName =
  "w-full border border-brand-border bg-white px-4 py-3 text-[1rem] text-brand-ink outline-none transition focus:border-brand-gold";

export function ContactForm() {
  const router = useRouter();
  const websiteRef = useRef<HTMLInputElement>(null);
  const turnstileRef = useRef<TurnstileWidgetHandle>(null);
  const submittingRef = useRef(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const {
    formState: { errors },
    handleSubmit,
    register,
    reset,
  } = useForm<ContactFormData>({
    resolver: zodResolver(contactFormSchema),
  });

  async function onSubmit(values: ContactFormData) {
    if (submittingRef.current || isSubmitted || !turnstileToken) return;
    submittingRef.current = true;
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/send-contact-form", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        // Read this separately: the form resolver strips fields outside its schema.
        body: JSON.stringify({ ...values, website: websiteRef.current?.value ?? "", turnstileToken }),
      });

      const payload = (await response.json()) as {
        message?: string;
        success: boolean;
      };

      if (!response.ok || payload.success !== true) {
        throw new Error(
          payload.message ||
            "We could not send your message right now. Please try again.",
        );
      }

      reset();
      setIsSubmitted(true);
      router.push("/thank-you/contact");
    } catch (error) {
      turnstileRef.current?.reset();
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "We could not send your message right now. Please try again.",
      );
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <form className="space-y-5" onSubmit={(event) => void handleSubmit(onSubmit)(event)}>
      <div hidden aria-hidden="true">
        <label htmlFor="contact-website">Leave this field empty</label>
        <input
          ref={websiteRef}
          id="contact-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          defaultValue=""
        />
      </div>
      <div>
        <label
          className="mb-2 block text-sm font-semibold text-brand-navy"
          htmlFor="contact-name"
        >
          Name
        </label>
        <input
          id="contact-name"
          className={inputClassName}
          {...register("name")}
        />
        {errors.name ? (
          <p className="mt-2 text-sm text-red-700">{errors.name.message}</p>
        ) : null}
      </div>

      <div>
        <label
          className="mb-2 block text-sm font-semibold text-brand-navy"
          htmlFor="contact-email"
        >
          Email address
        </label>
        <input
          id="contact-email"
          type="email"
          className={inputClassName}
          {...register("email")}
        />
        {errors.email ? (
          <p className="mt-2 text-sm text-red-700">{errors.email.message}</p>
        ) : null}
      </div>

      <div>
        <label
          className="mb-2 block text-sm font-semibold text-brand-navy"
          htmlFor="contact-message"
        >
          Message
        </label>
        <textarea
          id="contact-message"
          rows={6}
          className={inputClassName}
          {...register("message")}
        />
        {errors.message ? (
          <p className="mt-2 text-sm text-red-700">{errors.message.message}</p>
        ) : null}
      </div>

      <TurnstileWidget ref={turnstileRef} action="contact" onTokenChange={setTurnstileToken} />

      {errorMessage ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMessage}
        </div>
      ) : null}

      <button
        type="submit"
        disabled={isSubmitting || isSubmitted || !turnstileToken}
        className="inline-flex items-center justify-center border border-brand-gold bg-brand-gold px-8 py-4 text-sm font-semibold uppercase tracking-[0.14em] text-white hover:bg-brand-gold-light hover:text-brand-navy disabled:cursor-not-allowed disabled:opacity-70"
      >
        {isSubmitting ? "Sending..." : "Send message"}
      </button>
    </form>
  );
}
