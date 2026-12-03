/* =========================
   AnnuairePro — célébration du premier visiteur
   Feux d'artifice plein écran + message de remerciement.
========================= */

function launchCelebration(message) {
  if (document.getElementById("celebration-overlay")) return;

  const overlay = document.createElement("div");
  overlay.id = "celebration-overlay";
  overlay.innerHTML = `
    <canvas id="celebration-canvas"></canvas>
    <div class="celebration-card">
      <div class="celebration-emoji">🎉🎆🎉</div>
      <h2>${message}</h2>
      <button type="button" class="btn btn-light celebration-close">Continuer</button>
    </div>`;
  document.body.appendChild(overlay);

  const canvas = document.getElementById("celebration-canvas");
  const ctx = canvas.getContext("2d");
  let raf = null;
  let running = true;

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener("resize", resize);

  const COLORS = ["#f43f5e", "#f59e0b", "#22c55e", "#38bdf8", "#a78bfa", "#fde047", "#fb7185"];
  const particles = [];
  const rockets = [];

  function explode(x, y) {
    const color = COLORS[Math.floor(Math.random() * COLORS.length)];
    const count = 60 + Math.floor(Math.random() * 40);
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.15;
      const speed = 2 + Math.random() * 4;
      particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 60 + Math.random() * 40,
        color,
        size: 1.5 + Math.random() * 2
      });
    }
  }

  function launchRocket() {
    rockets.push({
      x: canvas.width * (0.15 + Math.random() * 0.7),
      y: canvas.height + 10,
      vx: (Math.random() - 0.5) * 2,
      vy: -(9 + Math.random() * 4),
      targetY: canvas.height * (0.15 + Math.random() * 0.35)
    });
  }

  let lastLaunch = 0;
  function frame(ts) {
    if (!running) return;
    ctx.fillStyle = "rgba(2, 6, 23, 0.25)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (!lastLaunch || ts - lastLaunch > 450) {
      launchRocket();
      launchRocket();
      lastLaunch = ts;
    }

    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.x += r.vx;
      r.y += r.vy;
      r.vy += 0.15;
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(r.x, r.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      if (r.vy >= -1 || r.y <= r.targetY) {
        explode(r.x, r.y);
        rockets.splice(i, 1);
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.05;
      p.vx *= 0.985;
      p.vy *= 0.985;
      p.life--;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.min(1, p.life / 40);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  function close() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    window.removeEventListener("resize", resize);
    overlay.remove();
  }

  overlay.querySelector(".celebration-close").addEventListener("click", close);
  overlay.addEventListener("click", e => { if (e.target === overlay) close(); });
}
