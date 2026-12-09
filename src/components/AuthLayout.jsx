import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import "./AuthLayout.css";

const FASTAMPS_LOGO = "https://media.base44.com/images/public/6adf6de7ebdb4cb382e8779f/a739e9792_DARK_MODE_FASTAMPS_LOGO.png";

function Logo({ className = "" }) {
  return (
    <img
      src={FASTAMPS_LOGO}
      alt="FastAmps — Simply Reliable"
      className={`fa-auth-logo ${className}`}
    />
  );
}

export default function AuthLayout({ title, subtitle, footer, children }) {
  useEffect(() => {
    const root = document.documentElement;
    const { body } = document;
    const unlock = () => {
      body.removeAttribute("data-scroll-locked");
      body.style.removeProperty("overflow");
      body.style.removeProperty("padding-right");
      body.style.removeProperty("pointer-events");
      root.style.removeProperty("overflow");
      root.style.removeProperty("padding-right");
    };

    root.classList.add("fa-auth-active");
    body.classList.add("fa-auth-active");
    unlock();

    // Radix/Vaul can re-lock after mount; keep document scroll free on auth pages.
    const observer = new MutationObserver(unlock);
    observer.observe(body, { attributes: true, attributeFilter: ["data-scroll-locked", "style"] });

    return () => {
      observer.disconnect();
      root.classList.remove("fa-auth-active");
      body.classList.remove("fa-auth-active");
    };
  }, []);

  return (
    <div className="fa-auth-root">
      <div className="fa-auth-shell">
        <aside className="fa-auth-brand" aria-label="FastAmps Connect">
          <div className="fa-auth-brand-inner">
            <Logo className="fa-auth-desktop-logo" />
            <div className="fa-auth-product-name">FASTAMPS <span>CONNECT</span></div>
            <h2>THE NETWORK<br />THAT PAYS</h2>
            <p className="fa-auth-tagline">Install <span aria-hidden="true">·</span> Register <span aria-hidden="true">·</span> Get rewarded</p>
            <div className="fa-auth-brand-rule" />
            <p className="fa-auth-brand-description">Register installations, track your progress and earn eligible rewards.</p>
            <div className="fa-auth-brand-address">fastamps.com</div>
          </div>
        </aside>

        <main className="fa-auth-main">
          <div className="fa-auth-mobile-heading">
            <Logo />
            <div className="fa-auth-product-name">FASTAMPS <span>CONNECT</span></div>
            <div className="fa-auth-mobile-tagline">THE NETWORK THAT PAYS</div>
          </div>
          <section className="fa-auth-card" aria-label={title}>
            <div className="fa-auth-card-kicker">FASTAMPS CONNECT</div>
            <h1>{title}</h1>
            {subtitle && <p className="fa-auth-subtitle">{subtitle}</p>}
            <div className="fa-auth-form-content">{children}</div>
            {footer && <div className="fa-auth-card-footer">{footer}</div>}
          </section>
          <p className="fa-auth-legal">Install · Register · Get rewarded</p>
          <nav className="fa-auth-legal-links" aria-label="Legal">
            <Link to="/privacy">Privacy</Link>
            <span aria-hidden="true">·</span>
            <Link to="/terms">Terms</Link>
            <span aria-hidden="true">·</span>
            <Link to="/programme-terms">Programme terms</Link>
          </nav>
        </main>
      </div>
    </div>
  );
}
