"use client";

import { useEffect, useRef } from "react";
import { createIntro } from "@/lib/create-intro";

export default function Hero() {
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    return createIntro(root);
  }, []);

  return (
    <section className="hero" ref={rootRef} aria-label="Now Showing">
      <h1 className="sr-only">Now Showing</h1>
      <canvas className="webgl" />

      <footer className="side-copy">
        <p>Now showing</p>
        <p>Twenty films from 2026. Click a poster to open it.</p>
        <p>© 2026</p>
      </footer>
      <div
        className="image-modal"
        role="dialog"
        aria-modal="true"
        aria-hidden="true"
        aria-label="Film poster"
      >
        <button
          type="button"
          className="image-modal-backdrop"
          aria-label="Close image"
        />
        <figure className="image-modal-frame">
          <img className="image-modal-poster" alt="" />
          <img className="image-modal-wallpaper" alt="" />
        </figure>
        <button type="button" className="image-modal-close" aria-label="Close">
          <span aria-hidden="true">×</span>
        </button>
      </div>
    </section>
  );
}
