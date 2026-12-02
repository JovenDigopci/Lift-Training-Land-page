/* Rover Training — landing page interactions */
(function () {
  "use strict";

  /*
   * Where demo requests go. Set this to your form endpoint (e.g. Formspree,
   * a Google Apps Script web app, or your own API) before going live.
   * While it is empty, the form validates and shows a confirmation only.
   */
  var DEMO_FORM_ENDPOINT = "";

  /*
   * When no endpoint is set and the page is hosted as a claude.ai artifact,
   * requests are saved to the artifact's database under
   * demo_requests/<visitor id>/items/<auto id>.
   */
  function saveToArtifactDb(form) {
    var unavailable = function () {
      var e = new Error("unavailable");
      e.userMessage = "Online requests aren't available in this view. Please contact PCI Tech Center directly.";
      return e;
    };
    if (!window.claude || typeof window.claude.use !== "function") {
      return Promise.reject(unavailable());
    }
    return Promise.all([window.claude.use("db"), window.claude.use("user")]).then(function (caps) {
      var db = caps[0], user = caps[1];
      if (!db || !user) throw unavailable();
      return user.id().then(function (uid) {
        if (!uid) throw unavailable();
        var f = new FormData(form);
        var val = function (k) { return String(f.get(k) || "").trim().slice(0, 2000); };
        return db.collection("demo_requests/" + uid + "/items").add({
          name: val("name"),
          org: val("org"),
          email: val("email"),
          type: val("type"),
          message: val("message"),
          submittedAt: new Date().toISOString()
        });
      });
    });
  }

  var nav = document.querySelector(".nav");
  var toggle = document.querySelector(".nav__toggle");
  var menu = document.getElementById("nav-menu");

  // Sticky nav shadow
  function onScroll() { nav.classList.toggle("is-scrolled", window.scrollY > 8); }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Mobile menu
  function setMenu(open) {
    menu.classList.toggle("is-open", open);
    nav.classList.toggle("menu-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  }
  toggle.addEventListener("click", function () { setMenu(!menu.classList.contains("is-open")); });
  menu.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") setMenu(false); });

  // Highlight the nav link for the section in view
  var links = Array.prototype.slice.call(menu.querySelectorAll('a[href^="#"]:not(.btn)'));
  var sections = links.map(function (a) { return document.querySelector(a.getAttribute("href")); }).filter(Boolean);

  if ("IntersectionObserver" in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        links.forEach(function (a) {
          a.classList.toggle("is-active", a.getAttribute("href") === "#" + entry.target.id);
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    sections.forEach(function (s) { spy.observe(s); });

    // Reveal on scroll
    var reveal = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          reveal.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    document.querySelectorAll(".reveal").forEach(function (el, i) {
      el.style.transitionDelay = (i % 4) * 60 + "ms";
      reveal.observe(el);
    });
  } else {
    document.querySelectorAll(".reveal").forEach(function (el) { el.classList.add("is-visible"); });
  }

  // Tabs (keyboard accessible)
  document.querySelectorAll("[data-tabs]").forEach(function (tabs) {
    var buttons = Array.prototype.slice.call(tabs.querySelectorAll('[role="tab"]'));
    function select(btn) {
      buttons.forEach(function (b) {
        var on = b === btn;
        b.setAttribute("aria-selected", String(on));
        b.tabIndex = on ? 0 : -1;
        document.getElementById(b.getAttribute("aria-controls")).hidden = !on;
      });
    }
    buttons.forEach(function (btn, i) {
      btn.addEventListener("click", function () { select(btn); });
      btn.addEventListener("keydown", function (e) {
        var next = null;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") next = buttons[(i + 1) % buttons.length];
        if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = buttons[(i - 1 + buttons.length) % buttons.length];
        if (next) { e.preventDefault(); select(next); next.focus(); }
      });
    });
  });

  // Demo request form
  var form = document.getElementById("demo-form");
  var status = form.querySelector(".form__status");
  var emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var ok = true;
    form.querySelectorAll("[required]").forEach(function (field) {
      var bad = !field.value.trim() || (field.type === "email" && !emailRe.test(field.value.trim()));
      field.classList.toggle("is-invalid", bad);
      if (bad) ok = false;
    });
    status.className = "form__status";
    if (!ok) {
      status.textContent = "Please fill in your name, organization and a valid email.";
      status.classList.add("err");
      return;
    }

    var done = function () {
      status.textContent = "Thank you! Our team will reach out to schedule your demo.";
      status.classList.add("ok");
      form.reset();
    };

    var btn = form.querySelector('button[type="submit"]');
    var fail = function (msg) {
      status.textContent = msg || "Your request didn't go through. Please try again in a moment.";
      status.classList.add("err");
    };
    btn.disabled = true;

    var send;
    if (DEMO_FORM_ENDPOINT) {
      send = fetch(DEMO_FORM_ENDPOINT, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: new FormData(form)
      }).then(function (res) { if (!res.ok) throw new Error(res.status); });
    } else {
      send = saveToArtifactDb(form);
    }

    send.then(done).catch(function (err) {
      fail(err && err.userMessage);
    }).finally(function () { btn.disabled = false; });
  });

  form.addEventListener("input", function (e) { e.target.classList.remove("is-invalid"); });

  document.getElementById("year").textContent = new Date().getFullYear();
})();
