(function () {
  "use strict";

  function showAll() {
    document.querySelectorAll(".sy-reveal").forEach(function (el) {
      el.style.opacity = "1";
      el.style.transform = "none";
    });
  }

  // .sy-reveal starts at opacity 0, so a stalled tween would leave the hero
  // permanently blank. This guarantees the text always ends up visible.
  function safetyNet() {
    setTimeout(function () {
      document.querySelectorAll(".sy-reveal").forEach(function (el) {
        if (window.getComputedStyle(el).opacity === "0") {
          el.style.opacity = "1";
          el.style.transform = "none";
        }
      });
    }, 2200);
  }

  function initMotion() {
    safetyNet();

    var reduced =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (typeof gsap === "undefined" || reduced) {
      showAll();
      return;
    }

    if (window.ScrollTrigger) {
      gsap.registerPlugin(ScrollTrigger);
    }

    gsap.set(".sy-reveal", { opacity: 0, y: 22 });

    gsap.to('.sy-reveal[data-sy="hero"]', {
      opacity: 1,
      y: 0,
      duration: 0.7,
      stagger: 0.12,
      ease: "power2.out",
      delay: 0.1
    });

    document.querySelectorAll(".sy-reveal:not([data-sy='hero'])").forEach(function (el) {
      gsap.to(el, {
        opacity: 1,
        y: 0,
        duration: 0.55,
        ease: "power2.out",
        scrollTrigger: {
          trigger: el,
          start: "top 88%",
          toggleActions: "play none none none"
        }
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initMotion);
  } else {
    initMotion();
  }
})();
