import { useEffect, useRef, useCallback } from 'react';

/**
 * useParticleCanvas — Renders a subtle particle/dot grid on a <canvas>
 * with mouse-parallax. Uses requestAnimationFrame for performance.
 *
 * @param {React.RefObject} containerRef — Ref to the parent container (reads size)
 * @param {Object} options
 * @param {number} options.particleCount   — Max dots (default 60)
 * @param {number} options.maxRadius       — Largest dot radius (default 2.5)
 * @param {number} options.speed           — Base drift speed (default 0.15)
 * @param {number} options.parallaxStrength — Mouse offset multiplier (default 20)
 * @param {string} options.baseColor       — CSS color for dots (default 'rgba(99,102,241,0.35)')
 * @param {string} options.lineColor       — CSS color for connecting lines (default 'rgba(99,102,241,0.08)')
 * @param {number} options.lineDistance     — Max distance to draw lines between particles (default 120)
 */
export default function useParticleCanvas(containerRef, {
  particleCount = 60,
  maxRadius = 2.5,
  speed = 0.15,
  parallaxStrength = 20,
  baseColor = 'rgba(99,102,241,0.35)',
  lineColor = 'rgba(99,102,241,0.08)',
  lineDistance = 120,
} = {}) {
  const canvasRef = useRef(null);
  const mouseRef = useRef({ x: 0, y: 0 });
  const particlesRef = useRef([]);
  const rafRef = useRef(null);

  const initParticles = useCallback((width, height) => {
    const particles = [];
    const count = Math.min(particleCount, Math.floor((width * height) / 15000));
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * speed,
        vy: (Math.random() - 0.5) * speed,
        r: Math.max(0.5, Math.random() * maxRadius),
        opacity: 0.2 + Math.random() * 0.5,
      });
    }
    particlesRef.current = particles;
  }, [particleCount, speed, maxRadius]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef?.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    let width = container.offsetWidth;
    let height = container.offsetHeight;

    const setSize = () => {
      width = container.offsetWidth;
      height = container.offsetHeight;
      canvas.width = width;
      canvas.height = height;
      initParticles(width, height);
    };

    setSize();

    // Observe container resize
    const resizeObserver = new ResizeObserver(() => {
      setSize();
    });
    resizeObserver.observe(container);

    // Mouse tracking
    const onMouseMove = (e) => {
      const rect = container.getBoundingClientRect();
      mouseRef.current = {
        x: (e.clientX - rect.left) / width - 0.5,   // -0.5 to 0.5
        y: (e.clientY - rect.top) / height - 0.5,
      };
    };
    const onMouseLeave = () => {
      mouseRef.current = { x: 0, y: 0 };
    };
    container.addEventListener('mousemove', onMouseMove);
    container.addEventListener('mouseleave', onMouseLeave);

    // Animation loop
    const animate = () => {
      ctx.clearRect(0, 0, width, height);
      const mx = mouseRef.current.x * parallaxStrength;
      const my = mouseRef.current.y * parallaxStrength;
      const particles = particlesRef.current;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;

        // Wrap around
        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;
        if (p.y < -10) p.y = height + 10;
        if (p.y > height + 10) p.y = -10;

        const drawX = p.x + mx * (p.r / maxRadius);
        const drawY = p.y + my * (p.r / maxRadius);

        ctx.beginPath();
        ctx.arc(drawX, drawY, p.r, 0, Math.PI * 2);
        ctx.fillStyle = baseColor;
        ctx.globalAlpha = p.opacity;
        ctx.fill();

        // Draw lines between nearby particles
        for (let j = i + 1; j < particles.length; j++) {
          const p2 = particles[j];
          const dx = drawX - (p2.x + mx * (p2.r / maxRadius));
          const dy = drawY - (p2.y + my * (p2.r / maxRadius));
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < lineDistance) {
            ctx.beginPath();
            ctx.moveTo(drawX, drawY);
            ctx.lineTo(p2.x + mx * (p2.r / maxRadius), p2.y + my * (p2.r / maxRadius));
            ctx.strokeStyle = lineColor;
            ctx.globalAlpha = 1 - dist / lineDistance;
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        }
      }

      ctx.globalAlpha = 1;
      rafRef.current = requestAnimationFrame(animate);
    };

    rafRef.current = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafRef.current);
      resizeObserver.disconnect();
      container.removeEventListener('mousemove', onMouseMove);
      container.removeEventListener('mouseleave', onMouseLeave);
    };
  }, [containerRef, initParticles, parallaxStrength, baseColor, lineColor, lineDistance, maxRadius]);

  return canvasRef;
}
