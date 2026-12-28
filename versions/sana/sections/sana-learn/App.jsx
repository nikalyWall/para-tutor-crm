const features = [
  ['Create', 'Beautiful content, 10x faster', 'https://assets.21st.dev/42nd/studio/d06bf7ef6c79ccefb3d0126441ce3f9e1d6a363f98776cc2c068a01b05ca4420/icon-0.svg'],
  ['Learn', "A tutor at everyone's fingertips", 'https://assets.21st.dev/42nd/studio/d06bf7ef6c79ccefb3d0126441ce3f9e1d6a363f98776cc2c068a01b05ca4420/icon-1.svg'],
  ['Manage', 'All your admin on autopilot', 'https://assets.21st.dev/42nd/studio/d06bf7ef6c79ccefb3d0126441ce3f9e1d6a363f98776cc2c068a01b05ca4420/icon-2.svg'],
  ['Analyze', 'Granular insights in seconds', 'https://assets.21st.dev/42nd/studio/d06bf7ef6c79ccefb3d0126441ce3f9e1d6a363f98776cc2c068a01b05ca4420/icon-3.svg'],
];
const promos = [
  'https://assets.21st.dev/42nd/studio/d06bf7ef6c79ccefb3d0126441ce3f9e1d6a363f98776cc2c068a01b05ca4420/promo-0.webp',
  'https://assets.21st.dev/42nd/studio/d06bf7ef6c79ccefb3d0126441ce3f9e1d6a363f98776cc2c068a01b05ca4420/promo-1.webp',
  'https://assets.21st.dev/42nd/studio/d06bf7ef6c79ccefb3d0126441ce3f9e1d6a363f98776cc2c068a01b05ca4420/promo-2.webp',
  'https://assets.21st.dev/42nd/studio/d06bf7ef6c79ccefb3d0126441ce3f9e1d6a363f98776cc2c068a01b05ca4420/promo-3.webp',
  'https://assets.21st.dev/42nd/studio/d06bf7ef6c79ccefb3d0126441ce3f9e1d6a363f98776cc2c068a01b05ca4420/promo-4.webp',
  'https://assets.21st.dev/42nd/studio/d06bf7ef6c79ccefb3d0126441ce3f9e1d6a363f98776cc2c068a01b05ca4420/promo-5.webp',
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
      <img className="product-photo" src="https://assets.21st.dev/42nd/studio/d06bf7ef6c79ccefb3d0126441ce3f9e1d6a363f98776cc2c068a01b05ca4420/sana-learn.webp" width="4400" height="3712" alt="Home Sana Learn" />
    </section>
    <a className="workday" href={`${source}/workday`}>Sana is now part of Workday.</a>
    <a className="release" href={`${source}/products/sana-learn/summer-2026`} aria-label="See what's new in Sana Learn">
      <div className="release-images">{promos.map((src, i) => <img key={i} className={`release-icon icon-${i}`} src={src} alt="" />)}</div>
      <span className="button">See what's new in Sana Learn</span>
    </a>
  </main>;
}
