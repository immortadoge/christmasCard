// First page: starts calm, then goes off the rails.
(() => {
  const CALM_MS = 3500; // how long it looks chill before the chaos
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const canvas = document.getElementById("snow");
  const ctx = canvas.getContext("2d");
  const layer = document.getElementById("train-layer");
  const body = document.body;

  // ----- Title letters, so each one can jiggle -----
  const title = document.getElementById("start-title");
  title.setAttribute("aria-label", title.textContent);
  title.innerHTML = [...title.textContent]
    .map((c) => `<span class="ch" aria-hidden="true" style="animation-delay:${(Math.random() * -0.6).toFixed(2)}s">${c === " " ? "&nbsp;" : c}</span>`)
    .join("");

  // ----- Snow -----
  let flakes = [];
  let speed = 1;      // fall speed multiplier
  let gust = 0;       // sideways wind strength
  let gustAmp = 0;    // wind strength for the later pages
  let targetCount = 90;
  let chaos = false;

  const resize = () => {
    canvas.width = innerWidth * devicePixelRatio;
    canvas.height = innerHeight * devicePixelRatio;
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  };
  const makeFlake = (y = Math.random() * innerHeight) => ({
    x: Math.random() * innerWidth,
    y,
    r: 1 + Math.random() * 3,
    vy: 0.4 + Math.random() * 0.8,
    vx: -0.3 + Math.random() * 0.6,
    wobble: Math.random() * Math.PI * 2,
  });
  resize();
  addEventListener("resize", resize);
  for (let i = 0; i < targetCount; i++) flakes.push(makeFlake());

  let t = 0;
  const draw = () => {
    t += 1;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    if (chaos) gust = Math.sin(t / 40) * 7 + Math.sin(t / 13) * 3;
    else gust = Math.sin(t / 60) * gustAmp;
    while (flakes.length < targetCount) flakes.push(makeFlake(-10));
    if (flakes.length > targetCount) flakes.length = targetCount;

    ctx.fillStyle = "rgba(255,255,255,0.9)";
    for (const f of flakes) {
      f.wobble += 0.02;
      f.y += f.vy * speed;
      f.x += f.vx + Math.sin(f.wobble) * 0.3 + gust * (f.r / 3);
      if (f.y > innerHeight + 5) { f.y = -5; f.x = Math.random() * innerWidth; }
      if (f.x > innerWidth + 5) f.x = -5;
      if (f.x < -5) f.x = innerWidth + 5;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!reduceMotion) requestAnimationFrame(draw);
  };
  draw();

  // ----- Trains -----
  const TRAINS = ["🚂🚃🚃🚃", "🚂🚃🚃🚃🚃🚃🚃", "🚂🚋", "🚄🚄🚄", "🚂🚃🎄🚃🎁"];
  let trainTimer = null;

  function spawnTrain({ calm = false } = {}) {
    const el = document.createElement("div");
    el.className = "train";
    el.textContent = calm ? "🚂🚃🚃🚃" : TRAINS[Math.floor(Math.random() * TRAINS.length)];
    el.style.fontSize = calm ? "44px" : `${30 + Math.random() * 60}px`;
    layer.append(el);

    const w = el.offsetWidth;
    const goLeft = calm || Math.random() < 0.5; // emoji trains face left
    const flip = goLeft ? "" : " scaleX(-1)";
    const yStart = calm ? innerHeight - 70 : Math.random() * innerHeight;
    const yEnd = calm ? yStart : yStart + (Math.random() - 0.5) * innerHeight * 0.8;
    const spin = calm ? 0 : (Math.random() < 0.25 ? 180 : (Math.random() - 0.5) * 40);
    const xFrom = goLeft ? innerWidth + 20 : -w - 20;
    const xTo = goLeft ? -w - 20 : innerWidth + 20;

    el.animate(
      [
        { transform: `translate(${xFrom}px, ${yStart}px) rotate(0deg)${flip}` },
        { transform: `translate(${xTo}px, ${yEnd}px) rotate(${spin}deg)${flip}` },
      ],
      { duration: calm ? 12000 : 1200 + Math.random() * 2000, easing: calm ? "linear" : "ease-in" }
    ).onfinish = () => el.remove();
  }

  // ----- Calm, then not calm -----
  function startChaos() {
    if (!sectionsVisible()) return;
    chaos = true;
    body.classList.add("chaos");
    document.getElementById("start-btn").disabled = false;
    if (reduceMotion) return;
    speed = 4;
    targetCount = 380;
    spawnTrain();
    trainTimer = setInterval(spawnTrain, 900);
  }

  function stopChaos() {
    chaos = false;
    body.classList.remove("chaos");
    clearInterval(trainTimer);
    clearTimeout(chaosTimer);
    layer.innerHTML = "";
    applyLevel(level);
  }

  // ----- Each page gets a little more chaotic -----
  // 0 = first video (calm) ... 6 = final video (wild)
  let level = 0;
  function applyLevel(n) {
    level = n;
    body.style.setProperty("--lvl", n);
    body.classList.toggle("lvl-flash", n >= 4);
    if (chaos) return; // the first page runs its own show
    clearInterval(trainTimer);
    targetCount = 90 + n * 45;
    speed = 1 + n * 0.4;
    gustAmp = n >= 2 ? n * 0.6 : 0;
    if (n === 0) layer.innerHTML = ""; // no trains at all, even ones mid-way across
    if (reduceMotion || n === 0) return;
    // trains come more often, and go wild from level 3
    const every = Math.max(1200, 8000 - n * 1100);
    const go = () => spawnTrain({ calm: n < 3 });
    go();
    trainTimer = setInterval(go, every);
  }
  window.setChaosLevel = applyLevel;

  const sectionsVisible = () => !document.getElementById("start-step").hidden;

  // Browsers only allow sound after a tap, so the card waits for one.
  // Tap -> calm part with Jingle Bells -> NOT CHILL + blizzard.
  let chaosTimer = null;
  function begin(level) {
    window.cardLevel = level; // "novice" | "intermediate" | "expert"
    if (window.onLevelChosen) window.onLevelChosen(level);
    const gate = document.getElementById("tap-gate");
    gate.classList.add("gone");
    setTimeout(() => gate.remove(), 600);
    if (window.cardMusic) window.cardMusic.start();
    if (!reduceMotion) spawnTrain({ calm: true });
    chaosTimer = setTimeout(() => {
      startChaos();
      if (window.cardMusic && sectionsVisible()) window.cardMusic.blizzard();
    }, CALM_MS);
  }
  // Picking a level is the tap that lets the music play
  document.querySelectorAll(".level-btn").forEach((b) =>
    b.addEventListener("click", () => {
      if (window.cardLevel) return; // only once
      begin(b.dataset.level);
    })
  );
  document.getElementById("start-btn").addEventListener("click", () => {
    stopChaos();
    if (window.cardMusic) window.cardMusic.stop();
  });
})();
