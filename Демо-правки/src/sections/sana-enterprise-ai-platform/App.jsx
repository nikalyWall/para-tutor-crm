"use client";
import { useEffect, useRef, useState } from 'react';
const features = [
  ['Find', 'Instant access to your company’s knowledge'],
  ['Act', "Automate tasks across all your company's apps"],
  ['Build', 'Generate docs, analyses, and dashboards'],
  ['Automate', 'Run complex workflows automatically'],
];
export default function App() {
  const card = useRef(null);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    // The isolated section opens in the supplied reference's inset state.
    const update = () => {
      const box = card.current.getBoundingClientRect();
      setExpanded(window.scrollY > 0 && box.top < innerHeight * .6 && box.bottom > innerHeight * .4);
    };
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);
  return <main>
    <section ref={card} className={`sana-card${expanded ? ' active' : ''}`} aria-labelledby="sana-title">
      <div className="card-content">
        <h1 id="sana-title">Sana</h1>
        <p>Your enterprise AI platform for real work. A seamless, beautiful way to bring AI into your company’s apps, knowledge, and culture.</p>
        <a className="explore" href="https://sanalabs.com/products/sana/">Explore</a>
      </div>
      <div className="features">
        {features.map(([title, description], index) => <div className="feature" key={title}>
          <img className="feature-icon" src={`/sana-reference/sana-enterprise-ai-platform/icon-${index}.svg`} width="20" height="20" alt="" />
          <strong>{title}</strong><span>{description}</span>
        </div>)}
      </div>
      <img className="sana-photo" src="/sana-reference/sana-enterprise-ai-platform/sana.webp" width="4400" height="3047" alt="A woman using Sana on a tablet" />
    </section>
  </main>;
}
