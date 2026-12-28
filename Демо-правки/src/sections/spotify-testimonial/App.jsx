"use client";
const storyUrl = 'https://sanalabs.com/customers/learning/spotify?autoplay=1';
function WatchVideo({mobile=false}) {
  return <a className={`watch-video ${mobile ? 'mobile-button' : 'desktop-button'}`} href={storyUrl}>Watch video</a>;
}
export default function App() {
  return <main className="testimonial-section">
    <section className="spotify-testimonial" aria-label="Spotify testimonial">
      <div className="testimonial-content">
        <div className="quote-logo"><img src="/sana-reference/spotify-testimonial/spotify.svg" width="107" height="32" alt="Spotify" /></div>
        <p className="quote">“If we're going to move to the level of AI fluency that we want, then Sana is the key.”</p>
        <p className="attribution"><strong>Hedvig Mossvall</strong><br/><span>Associate Director of Learning and Development, Spotify</span></p>
        <WatchVideo/>
      </div>
      <div className="mobile-portrait"><img src="/sana-reference/spotify-testimonial/portrait.webp" alt="Hedvig Mossvall" /></div>
      <WatchVideo mobile/>
    </section>
  </main>;
}
