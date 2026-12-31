(() => {
  const $ = (s) => document.querySelector(s);

  // Tap or click anywhere to send up a firework
  document.addEventListener("click", (e) => {
    if (!e.target.closest("a, button")) FX.launch(e.clientX, e.clientY);
  });

  // The heart sends up a volley of heart-shaped fireworks
  $(".heart").addEventListener("click", () => {
    const { W, H } = FX.size();
    [[.5, .2], [.22, .32], [.78, .32], [.36, .14], [.64, .14]].forEach(([x, y], i) =>
      setTimeout(() => FX.launch(W * x, H * y, true), i * 260));
  });

  // Sky: midnight to first sunrise of the year, updated at most once per frame
  const root = document.documentElement, dawn = $(".dawn"), stars = $("#stars");
  let queued = false;
  function paintSky() {
    queued = false;
    const p = Math.min(Math.max(scrollY / (root.scrollHeight - innerHeight || 1), 0), 1);
    dawn.style.opacity = (p * p).toFixed(3);
    stars.style.opacity = (1 - p).toFixed(3);
  }
  const queueSky = () => { if (!queued) { queued = true; requestAnimationFrame(paintSky); } };
  addEventListener("scroll", queueSky, { passive: true });
  addEventListener("resize", queueSky);
  queueSky();

  // Fireworks at the start and the end, petals during the letter
  new IntersectionObserver(([e]) => {
    FX.state.petals = e.isIntersecting;
    FX.state.fireworks = !e.isIntersecting;
  }, { rootMargin: "-40% 0px -40% 0px" }).observe($(".letter"));

  // Letter: each line writes itself from left to right as it scrolls into view
  const body = $(".body");
  const words = body.textContent.trim().split(/\s+/);
  body.textContent = "";
  for (const w of words) {
    const span = document.createElement("span");
    span.className = "word";
    span.textContent = w;
    body.append(span, " ");
  }
  const reveal = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      if (e.target.className === "word") {
        e.target.style.transitionDelay = (e.boundingClientRect.left / innerWidth * .7).toFixed(2) + "s";
      }
      e.target.classList.add("on");
      reveal.unobserve(e.target);
    }
  }, { rootMargin: "99999px 0px -18% 0px" }); // the tall top margin also catches words skipped by a fast scroll
  document.querySelectorAll(".word, .dear, .rohit").forEach((el) => reveal.observe(el));
})();
