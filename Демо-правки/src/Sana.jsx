"use client";
import HeroAndNavigation from "./sections/hero-and-navigation/App.jsx";
import "./sections/hero-and-navigation/style.css";
import CustomerLogos from "./sections/customer-logos/App.jsx";
import "./sections/customer-logos/style.css";
import SanaLearn from "./sections/sana-learn/App.jsx";
import "./sections/sana-learn/style.css";
import SpotifyTestimonial from "./sections/spotify-testimonial/App.jsx";
import "./sections/spotify-testimonial/style.css";
import SanaEnterpriseAiPlatform from "./sections/sana-enterprise-ai-platform/App.jsx";
import "./sections/sana-enterprise-ai-platform/style.css";
import SanaAiSummit from "./sections/sana-ai-summit/App.jsx";
import "./sections/sana-ai-summit/style.css";
import Footer from "./sections/footer/App.jsx";
import "./sections/footer/style.css";
export default function Sana() {
  return (
    <>
      <div className="hero-and-navigation-root">
        <HeroAndNavigation />
      </div>
      <div className="customer-logos-root">
        <CustomerLogos />
      </div>
      <div className="sana-learn-root">
        <SanaLearn />
      </div>
      <div className="spotify-testimonial-root">
        <SpotifyTestimonial />
      </div>
      <div className="sana-enterprise-ai-platform-root">
        <SanaEnterpriseAiPlatform />
      </div>
      <div className="sana-ai-summit-root">
        <SanaAiSummit />
      </div>
      <div className="footer-root">
        <Footer />
      </div>
    </>
  );
}
