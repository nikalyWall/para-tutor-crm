const storyUrl = 'https://sanalabs.com/customers/learning/spotify?autoplay=1';
function WatchVideo({mobile=false}) {
  return <a className={`watch-video ${mobile ? 'mobile-button' : 'desktop-button'}`} href={storyUrl}>Watch video</a>;
}
export default function App() {
  return <main className="testimonial-section">
    <section className="spotify-testimonial" aria-label="Spotify testimonial">
      <div className="testimonial-content">
        <div className="quote-logo"><img src="https://assets.21st.dev/42nd/studio/91b9af214c1bf43236da625b358b7ce5d7bde5b60af99997ec750ab7b7f80ffa/assets/spotify.svg" width="107" height="32" alt="Spotify" /></div>
        <p className="quote">“If we're going to move to the level of AI fluency that we want, then Sana is the key.”</p>
        <p className="attribution"><strong>Hedvig Mossvall</strong><br/><span>Associate Director of Learning and Development, Spotify</span></p>
        <WatchVideo/>
      </div>
      <div className="mobile-portrait"><img src="https://assets.21st.dev/42nd/studio/91b9af214c1bf43236da625b358b7ce5d7bde5b60af99997ec750ab7b7f80ffa/assets/portrait.webp" alt="Hedvig Mossvall" /></div>
      <WatchVideo mobile/>
    </section>
  </main>;
}
