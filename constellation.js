(function () {
  const hero = document.querySelector('.hero');
  const header = document.querySelector('.site-header');
  const canvas = document.getElementById('constellation');
  const ctx = canvas.getContext('2d');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const forcedColors = matchMedia('(forced-colors: active)');
  const quietElements = hero.querySelectorAll('.eyebrow, h1, .hero__lede, .btn');
  const driftUntil = performance.now() + 5000;
  const particles = [];
  let active = [];
  let w = 0, h = 0;
  let frame = null;
  let lastTime;
  let settled = false;

  function layout() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const bitmapWidth = Math.round(width * dpr);
    const bitmapHeight = Math.round(height * dpr);

    // Scale the current field and retain out-of-use particles for a larger size.
    if (width !== w || height !== h) {
      for (const p of particles) {
        p.x *= width / w;
        p.y *= height / h;
      }
      w = width;
      h = height;
      const count = Math.min(Math.floor((w * h) / 16000), 70);
      while (particles.length < count) {
        particles.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.26,
          vy: (Math.random() - 0.5) * 0.26,
          r: Math.random() * 1.7 + 0.9,
        });
      }
      active = particles.slice(0, count);
    }
    if (canvas.width !== bitmapWidth) canvas.width = bitmapWidth;
    if (canvas.height !== bitmapHeight) canvas.height = bitmapHeight;
    ctx.setTransform(bitmapWidth / w, 0, 0, bitmapHeight / h, 0, 0);
  }

  function render() {
    ctx.clearRect(0, 0, w, h);
    if (forcedColors.matches) return;

    const linkDist = Math.min(190, Math.max(120, w * 0.16));
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        const a = active[i], b = active[j];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (dist < linkDist) {
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = 'rgba(77, 163, 255, ' + (0.11 * (1 - dist / linkDist)).toFixed(3) + ')';
          ctx.lineWidth = 0.6;
          ctx.stroke();
        }
      }
    }

    for (const p of active) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(126, 186, 255, ' + (0.22 + p.r * 0.09).toFixed(3) + ')';
      ctx.fill();

      if (p.r > 2) {
        const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3.4);
        glow.addColorStop(0, 'rgba(77, 163, 255, 0.13)');
        glow.addColorStop(1, 'rgba(77, 163, 255, 0)');
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 3.4, 0, Math.PI * 2);
        ctx.fillStyle = glow;
        ctx.fill();
      }
    }

    // Clear each quiet zone after painting to remove any lines crossing it.
    const quietPadding = Math.min(28, Math.max(18, w * 0.015));
    const origin = canvas.getBoundingClientRect();
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000';
    for (const element of quietElements) {
      const rect = element.getBoundingClientRect();
      ctx.fillRect(
        rect.left - origin.left - quietPadding,
        rect.top - origin.top - quietPadding,
        rect.width + quietPadding * 2,
        rect.height + quietPadding * 2
      );
    }
    ctx.restore();
  }

  function advance(time) {
    // Velocities are in CSS pixels per 60 Hz frame. Reflect the overshoot at
    // the boundary so the result depends on elapsed time instead of frame rate.
    const steps = (time - lastTime) * 60 / 1000;
    lastTime = time;
    for (const p of active) {
      p.x += p.vx * steps;
      p.y += p.vy * steps;
      if (p.x < 0 || p.x > w) {
        p.x = p.x < 0 ? -p.x : 2 * w - p.x;
        p.vx *= -1;
      }
      if (p.y < 0 || p.y > h) {
        p.y = p.y < 0 ? -p.y : 2 * h - p.y;
        p.vy *= -1;
      }
    }
  }

  function canDrift() {
    if (settled || document.hidden || reduceMotion.matches || forcedColors.matches) return false;
    // The visible area starts below the header. Skip the transparent bottom
    // pixel too, where the Apps anchor can land after scroll rounding.
    const { top, bottom } = hero.getBoundingClientRect();
    return top < window.innerHeight && Math.round(bottom) - 1 > Math.max(0, header.getBoundingClientRect().bottom);
  }

  function stop() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    lastTime = undefined;
  }

  function settle() {
    settled = true;
    stop();
    window.removeEventListener('scroll', updateDrift);
  }

  function tick(time) {
    frame = null;
    if (time >= driftUntil) return settle();
    if (!canDrift()) return stop();
    advance(time);
    render();
    frame = requestAnimationFrame(tick);
  }

  function updateDrift() {
    if (performance.now() >= driftUntil) {
      settle();
    } else if (!canDrift()) {
      stop();
    } else if (frame === null) {
      lastTime = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  function redraw() {
    layout();
    render();
  }

  let resizeTimer;
  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(redraw, 150);
    if (pageShown && !settled) updateDrift();
  }

  function watchDensity() {
    matchMedia('(resolution: ' + window.devicePixelRatio + 'dppx)').addEventListener('change', function () {
      redraw();
      watchDensity();
    }, { once: true });
  }

  let pageShown = false;
  // Wait for fragment navigation and scroll restoration before starting drift.
  window.addEventListener('pageshow', function () {
    pageShown = true;
    redraw();
    if (!settled) {
      window.addEventListener('scroll', updateDrift, { passive: true });
      updateDrift();
    }
  });
  setTimeout(settle, Math.max(0, driftUntil - performance.now()));
  const sizeObserver = new ResizeObserver(onResize);
  sizeObserver.observe(hero);
  sizeObserver.observe(header);
  window.addEventListener('resize', onResize);
  watchDensity();

  document.fonts.ready.then(redraw);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) redraw();
    if (pageShown && !settled) updateDrift();
  });
  reduceMotion.addEventListener('change', function () {
    redraw();
    if (pageShown && !settled) updateDrift();
  });
  forcedColors.addEventListener('change', function () {
    redraw();
    if (pageShown && !settled) updateDrift();
  });
  redraw();
})();
