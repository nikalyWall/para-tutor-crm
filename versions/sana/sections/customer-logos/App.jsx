import { useEffect, useState } from 'react';

const LOGOS = {
  strava: 'Strava', piab: 'Piab', robinhood: 'Robinhood', asics: 'Asics',
  polestar: 'Polestar', voi: 'Voi', brex: 'Brex', ahlsell: 'Ahlsell',
  electrolux: 'Electrolux', truecaller: 'Truecaller', swile: 'Swile',
  veoneer: 'Veoneer', kearney: 'Kearney', foodora: 'Foodora', merck: 'Merck',
  'b-lab-europe': 'B Lab Europe', 'apollo.io': 'Apollo.io', hinge: 'Hinge',
};
const INITIAL = ['strava', 'piab', 'robinhood', 'asics', 'polestar', 'voi', 'brex'];
const shuffle = values => {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

export function CustomerLogos() {
  const [slots, setSlots] = useState(INITIAL);
  const [fading, setFading] = useState(null);

  useEffect(() => {
    Object.keys(LOGOS).forEach(key => { const image = new Image(); image.src = `https://assets.21st.dev/42nd/studio/b24af9fe77bc04e98f48a192c329562fe8b9a58b43e825be3dcf532a0e191ed0/logos/${key}.svg`; });
    let shown = [...INITIAL];
    let count = window.innerWidth <= 949 ? 3 : 7;
    let positions = [];
    let replacements = [];
    let timer;
    let fadeTimer;
    const resetBags = () => {
      positions = shuffle(Array.from({ length: count }, (_, i) => i));
      replacements = shuffle(Object.keys(LOGOS).filter(key => !shown.slice(0, count).includes(key)));
    };
    const tick = () => {
      if (!positions.length) positions = shuffle(Array.from({ length: count }, (_, i) => i));
      if (!replacements.length) replacements = shuffle(Object.keys(LOGOS).filter(key => !shown.slice(0, count).includes(key)));
      const index = positions.pop();
      const key = replacements.pop();
      setFading(index);
      fadeTimer = window.setTimeout(() => {
        // A logo occupies only one slot, even after several shuffled rounds.
        shown = shown.map((current, i) => i === index ? key : current === key ? null : current);
        setSlots([...shown]);
        setFading(null);
      }, 1000);
    };
    const start = () => { window.clearInterval(timer); timer = window.setInterval(tick, 2000); };
    const resize = () => {
      const nextCount = window.innerWidth <= 949 ? 3 : 7;
      if (nextCount === count) return;
      count = nextCount;
      window.clearTimeout(fadeTimer);
      shown = [...INITIAL];
      setSlots(shown);
      setFading(null);
      resetBags();
      start();
    };
    const visibility = () => document.hidden ? window.clearInterval(timer) : start();
    resetBags();
    start();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(fadeTimer);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);

  return <section className="customer-logos" aria-label="Our customers">
    <div className="logo-columns">
      <div className="partner-logo-grid" id="partner-grid">
        {slots.map((key, index) => <div className={`slot${fading === index ? ' hidden' : ''}`} key={index}>
          {key && <div className="logo"><img src={`https://assets.21st.dev/42nd/studio/b24af9fe77bc04e98f48a192c329562fe8b9a58b43e825be3dcf532a0e191ed0/logos/${key}.svg`} alt={LOGOS[key]} width="224" height="90" decoding="async" /></div>}
        </div>)}
      </div>
    </div>
  </section>;
}

export default function App() { return <main><CustomerLogos /></main>; }
