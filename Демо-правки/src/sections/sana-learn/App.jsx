"use client";
const features = [
  ['Create', 'Beautiful content, 10x faster', '/sana-reference/sana-learn/icon-0.svg'],
  ['Learn', "A tutor at everyone's fingertips", '/sana-reference/sana-learn/icon-1.svg'],
  ['Manage', 'All your admin on autopilot', '/sana-reference/sana-learn/icon-2.svg'],
  ['Analyze', 'Granular insights in seconds', '/sana-reference/sana-learn/icon-3.svg'],
];
const promos = [
  '/sana-reference/sana-learn/promo-0.webp',
  '/sana-reference/sana-learn/promo-1.webp',
  '/sana-reference/sana-learn/promo-2.webp',
  '/sana-reference/sana-learn/promo-3.webp',
  '/sana-reference/sana-learn/promo-4.webp',
  '/sana-reference/sana-learn/promo-5.webp',
];
const source = 'https://sanalabs.com';
export default function App() {
  return <main>
    <section className="learn-section" aria-labelledby="learn-title">
      <div className="intro">
        <h1 id="learn-title">Sana Learn</h1>
        <p>The best of an LMS, LXP, authoring tool, and virtual classroom in one AI-native learning platform.</p>
        <a className="button explore" href={`${source}/products/sana-learn/`}>Explore</a>
      </div>
      <div className="features">
        {features.map(([title, description, icon]) => <div className="feature" key={title}>
          <img src={icon} width="20" height="20" alt="" />
          <strong>{title}</strong><span>{description}</span>
        </div>)}
      </div>
      <img className="product-photo" src="/sana-reference/sana-learn/sana-learn.webp" width="4400" height="3712" alt="Home Sana Learn" />
    </section>
    <a className="workday" href={`${source}/workday`}>Sana is now part of Workday.</a>
    <a className="release" href={`${source}/products/sana-learn/summer-2026`} aria-label="See what's new in Sana Learn">
      <div className="release-images">{promos.map((src, i) => <img key={i} className={`release-icon icon-${i}`} src={src} alt="" />)}</div>
      <span className="button">See what's new in Sana Learn</span>
    </a>
  </main>;
}
