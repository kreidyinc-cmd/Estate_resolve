"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import Script from "next/script";

type TurnstileApi = {
  render: (container: HTMLElement, options: Record<string, unknown>) => string;
  remove: (widgetId: string) => void;
  reset: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

export type TurnstileWidgetHandle = { reset: () => void };

type Props = {
  action: "contact" | "solicitor_enquiry";
  onTokenChange: (token: string | null) => void;
};

export const TurnstileWidget = forwardRef<TurnstileWidgetHandle, Props>(
  function TurnstileWidget({ action, onTokenChange }, ref) {
    const containerRef = useRef<HTMLDivElement>(null);
    const widgetIdRef = useRef<string | null>(null);
    const onTokenChangeRef = useRef(onTokenChange);
    const [state, setState] = useState<"loading" | "ready" | "error" | "expired">("loading");
    const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

    useEffect(() => {
      onTokenChangeRef.current = onTokenChange;
    }, [onTokenChange]);

    const renderWidget = useCallback(() => {
      if (!containerRef.current || !window.turnstile || widgetIdRef.current || !siteKey) return;
      try {
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          action,
          appearance: "always",
          size: "flexible",
          callback: (token: string) => {
            onTokenChangeRef.current(token);
            setState("ready");
          },
          "error-callback": () => {
            onTokenChangeRef.current(null);
            setState("error");
          },
          "expired-callback": () => {
            onTokenChangeRef.current(null);
            setState("expired");
          },
          "timeout-callback": () => {
            onTokenChangeRef.current(null);
            setState("error");
          },
        });
        setState("ready");
      } catch {
        setState("error");
      }
    }, [action, siteKey]);

    const reset = useCallback(() => {
      onTokenChangeRef.current(null);
      setState("loading");
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.reset(widgetIdRef.current);
        setState("ready");
      } else if (!window.turnstile) {
        const script = document.createElement("script");
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.onload = renderWidget;
        script.onerror = () => setState("error");
        document.head.appendChild(script);
      } else {
        renderWidget();
      }
    }, [renderWidget]);

    useImperativeHandle(ref, () => ({ reset }), [reset]);

    useEffect(() => {
      renderWidget();
      return () => {
        if (widgetIdRef.current && window.turnstile) {
          window.turnstile.remove(widgetIdRef.current);
          widgetIdRef.current = null;
        }
      };
    }, [renderWidget]);

    return (
      <div className="space-y-2">
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
          strategy="afterInteractive"
          onReady={renderWidget}
          onError={() => setState("error")}
        />
        <div ref={containerRef} className="max-w-full" role="group" aria-label="Security verification" />
        {state === "loading" ? <p role="status" className="text-sm text-brand-slate">Loading security verification…</p> : null}
        {state === "error" || state === "expired" ? (
          <div role="alert" className="text-sm text-red-700">
            {state === "expired" ? "Security verification expired." : "Security verification could not load."}{" "}
            <button type="button" onClick={reset} className="underline focus:outline-offset-2">Try again</button>
          </div>
        ) : null}
        {!siteKey ? <p role="alert" className="text-sm text-red-700">Security verification is unavailable. Please try again later.</p> : null}
      </div>
    );
  },
);
