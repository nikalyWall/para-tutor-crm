"use client";
import { useEffect, useRef } from 'react';

const summitUrl = 'https://sanalabs.com/events/sana-ai-summit-2026';

export default function App() {
  const video = useRef(null);
  useEffect(() => {
    const element = video.current;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) element.play().catch(() => {});
      else element.pause();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <main>
      <section className="summit-section" aria-label="Sana AI Summit">
        <div className="summit-card">
          <div className="card-content">
            <div className="location">New York</div>
            <h2>Sana AI Summit<br /><span>May 21, 2026</span></h2>
            <a className="summit-button" href={summitUrl}>Relive Sana AI Summit</a>
          </div>
          <a className="collage" href={summitUrl} aria-label="Explore Sana AI Summit 2026">
            <video ref={video} src="/sana-reference/sana-ai-summit/summit.mp4" autoPlay muted loop playsInline preload="auto" aria-hidden="true" />
          </a>
        </div>
      </section>
    </main>
  );
}
