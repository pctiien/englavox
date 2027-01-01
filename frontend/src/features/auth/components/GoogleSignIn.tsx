"use client";

import { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (opts: {
            client_id: string;
            callback: (res: { credential: string }) => void;
          }) => void;
          renderButton: (
            el: HTMLElement,
            opts: { theme?: string; size?: string; width?: number; text?: string }
          ) => void;
        };
      };
    };
  }
}

export function GoogleSignIn({
  onCredential,
  disabled,
}: {
  onCredential: (idToken: string) => void;
  disabled?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";

  useEffect(() => {
    if (!clientId) {
      setError("GOOGLE_CLIENT_ID is not configured (NEXT_PUBLIC_GOOGLE_CLIENT_ID).");
      return;
    }
    if (window.google?.accounts) {
      setScriptLoaded(true);
      return;
    }
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.defer = true;
    s.onload = () => setScriptLoaded(true);
    s.onerror = () => setError("Failed to load Google Identity Services.");
    document.head.appendChild(s);
  }, [clientId]);

  useEffect(() => {
    if (!scriptLoaded || !window.google || !containerRef.current) return;
    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: (res) => onCredential(res.credential),
    });
    window.google.accounts.id.renderButton(containerRef.current, {
      theme: "outline",
      size: "large",
      width: 320,
      text: "signin_with",
    });
  }, [scriptLoaded, clientId, onCredential]);

  return (
    <div>
      <div ref={containerRef} className={disabled ? "pointer-events-none opacity-60" : ""} />
      {error && <p className="text-xs text-danger mt-2">{error}</p>}
    </div>
  );
}
