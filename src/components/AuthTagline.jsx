import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const STEPS = ['Install', 'Register', 'Get rewarded'];

/**
 * Brand steps with a blue underline that glides and resizes to the hovered label.
 */
export default function AuthTagline() {
  const wrapRef = useRef(null);
  const itemRefs = useRef([]);
  const [active, setActive] = useState(0);
  const [indicator, setIndicator] = useState({ left: 0, width: 0, ready: false });

  const measure = useCallback((index) => {
    const wrap = wrapRef.current;
    const el = itemRefs.current[index];
    if (!wrap || !el) return;
    setIndicator({
      left: el.offsetLeft,
      width: el.offsetWidth,
      ready: true,
    });
  }, []);

  useLayoutEffect(() => {
    measure(active);
  }, [active, measure]);

  useEffect(() => {
    const onResize = () => measure(active);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [active, measure]);

  return (
    <p
      className="fa-auth-tagline"
      ref={wrapRef}
      onMouseLeave={() => setActive(0)}
    >
      {STEPS.map((label, index) => (
        <span key={label} className="fa-auth-tagline-piece">
          {index > 0 ? (
            <span className="fa-auth-tagline-dot" aria-hidden="true">·</span>
          ) : null}
          <span
            ref={(node) => {
              itemRefs.current[index] = node;
            }}
            className={`fa-auth-tagline-item${active === index ? ' is-active' : ''}`}
            onMouseEnter={() => setActive(index)}
            onFocus={() => setActive(index)}
            tabIndex={0}
          >
            {label}
          </span>
        </span>
      ))}
      <span
        className={`fa-auth-tagline-indicator${indicator.ready ? ' is-ready' : ''}`}
        style={{
          transform: `translateX(${indicator.left}px)`,
          width: `${indicator.width}px`,
        }}
        aria-hidden="true"
      />
    </p>
  );
}
