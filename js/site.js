/* We Engage Agency — interaction layer.
   Three jobs: sticky masthead, scroll reveals, hero parallax.
   Every one of them stands down under prefers-reduced-motion. */

(function () {
  "use strict";

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- Mobile nav ----------
     A drawer, held to what people now expect of one: a scrim that dims the
     page and closes on tap, Escape to close, focus moved into the panel on
     open and returned to the button on close, and the page behind it locked
     so it cannot scroll away underneath. */
  var toggle = document.querySelector(".nav__toggle");
  var nav = document.getElementById("primary-nav");
  var scrim = document.querySelector("[data-navscrim]");
  if (toggle && nav) {
    var setNav = function (open) {
      nav.setAttribute("data-open", String(open));
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      if (scrim) {
        scrim.hidden = false;
        scrim.setAttribute("data-open", String(open));
      }
      /* Locking the body rather than the html element keeps iOS from
         jumping to the top when the drawer closes. */
      document.body.style.overflow = open ? "hidden" : "";
      if (open) {
        var first = nav.querySelector("a");
        if (first) first.focus({ preventScroll: true });
      }
    };

    toggle.addEventListener("click", function () {
      setNav(nav.getAttribute("data-open") !== "true");
    });

    nav.addEventListener("click", function (e) {
      if (e.target.tagName === "A") setNav(false);
    });

    if (scrim) scrim.addEventListener("click", function () { setNav(false); toggle.focus(); });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.getAttribute("data-open") === "true") {
        setNav(false);
        toggle.focus();
      }
    });

    /* Growing past the drawer breakpoint with the menu open would otherwise
       leave the page scroll-locked behind a panel that is no longer visible. */
    var wide = window.matchMedia("(min-width: 861px)");
    var onWide = function () { if (wide.matches && nav.getAttribute("data-open") === "true") setNav(false); };
    if (wide.addEventListener) wide.addEventListener("change", onWide);
  }

  /* ---------- Sticky masthead ---------- */
  var masthead = document.querySelector(".masthead");
  if (masthead) {
    var onScroll = function () {
      masthead.classList.toggle("is-stuck", window.scrollY > 40);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* ---------- Scroll reveals ----------
     IntersectionObserver rather than an animation library, per the brief. */
  var reveals = document.querySelectorAll(".reveal");
  if (reveals.length) {
    if (reduced.matches || !("IntersectionObserver" in window)) {
      reveals.forEach(function (el) { el.classList.add("is-in"); });
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            io.unobserve(entry.target);
          }
        });
      }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
      reveals.forEach(function (el) { io.observe(el); });
    }
  }

  /* ---------- Hero parallax ----------
     Background drifts at ~0.35x scroll. rAF-throttled, and only while
     the hero is actually on screen. */
  var heroMedia = document.querySelector(".hero__media");
  if (heroMedia && !reduced.matches) {
    var ticking = false;
    var park = function () {
      var y = window.scrollY;
      if (y < window.innerHeight * 1.2) {
        heroMedia.style.transform = "translate3d(0," + (y * 0.35).toFixed(1) + "px,0)";
      }
      ticking = false;
    };
    window.addEventListener("scroll", function () {
      if (!ticking) { window.requestAnimationFrame(park); ticking = true; }
    }, { passive: true });
    park();
  }

  /* ---------- Hero video ----------
     There are two cuts: a 16:9 loop for wide screens and a 4:5 loop for
     phones, because cover-fitting the wide one into a tall viewport throws
     away 70% of every frame it downloads. Narrow runs at ~670KB, which is
     what makes it defensible on cellular at all — the original rule here was
     "no video below 768px" purely on weight, and this is the version that
     earns its way back in.

     Still off entirely under reduced motion, and now also under Data Saver:
     if the visitor has told their browser to economise, a decorative loop is
     exactly what they meant. The poster <img> is the markup default, so we
     only ever *promote* to video when allowed, and any refusal falls back to
     it untouched. */
  /* Shared by every silent decorative loop on the site: the hero, and the
     full-bleed reel on /work. Both answer to the same two gates and reveal
     on the same signal, so they live out here rather than once each. */
  var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  var thrifty = function () {
    if (!conn) return false;
    return !!conn.saveData || /(^|-)2g$/.test(conn.effectiveType || "");
  };

  /* `canplay` only means the browser thinks it could start. It is not
     evidence that anything was drawn, and it used to be what hid the
     still — so a video that announced itself and then never painted took
     the hero to black with it. Wait for a frame that has actually been
     presented: requestVideoFrameCallback says so exactly, and the fallback
     is a clock that has genuinely moved off zero. Anything that empties or
     errors the element drops it back to the still. */
  var arm = function (v) {
    var reveal = function () { v.setAttribute("data-ready", "true"); };
    /* Both, not either. requestVideoFrameCallback is the precise signal,
       but Safari has shipped versions where it exists and does not fire
       reliably — and an `else` would leave those browsers playing a video
       at opacity 0 behind the still, which looks exactly like the video
       not playing at all. The clock is the backstop; whichever arrives
       first wins and the second is a no-op. */
    if (typeof v.requestVideoFrameCallback === "function") {
      v.requestVideoFrameCallback(reveal);
    }
    var tick = function () {
      if (v.currentTime > 0) {
        reveal();
        v.removeEventListener("timeupdate", tick);
      }
    };
    v.addEventListener("timeupdate", tick);
    ["error", "emptied", "abort"].forEach(function (ev) {
      v.addEventListener(ev, function () { v.removeAttribute("data-ready"); });
    });
  };

  /* Everything iOS Safari insists on before it will autoplay anything, set
     as both property and attribute because the two are checked in different
     places by different versions. */
  var silentLoop = function (src, poster) {
    var v = document.createElement("video");
    v.setAttribute("src", src);
    if (poster) v.poster = poster;
    v.muted = true;
    v.autoplay = true;
    v.playsInline = true;
    v.setAttribute("muted", "");
    v.setAttribute("autoplay", "");
    v.setAttribute("playsinline", "");
    v.loop = true;
    v.setAttribute("aria-hidden", "true");
    return v;
  };

  var heroSlot = document.querySelector("[data-hero-video]");
  if (heroSlot) {
    var narrow = window.matchMedia("(max-width: 767px)");
    var srcFor = function () {
      return heroSlot.getAttribute(narrow.matches ? "data-hero-video-narrow" : "data-hero-video");
    };
    var posterFor = function () {
      return heroSlot.getAttribute(narrow.matches ? "data-hero-poster-narrow" : "data-hero-poster") || "";
    };
    var mounted = false;


    var mount = function () {
      /* Already running: the breakpoint moved, so swap the cut rather than
         leaving a phone playing the widescreen file after a rotation. */
      if (mounted) {
        var cur = heroSlot.querySelector("video");
        var want = srcFor();
        if (cur && want && cur.getAttribute("src") !== want) {
          cur.removeAttribute("data-ready");
          cur.setAttribute("src", want);
          cur.poster = posterFor();
          cur.load();
          arm(cur);
          var r = cur.play();
          if (r && r.catch) r.catch(function () {});
        }
        return;
      }
      if (reduced.matches || thrifty() || !srcFor()) return;
      mounted = true;
      var v = silentLoop(srcFor(), posterFor());
      arm(v);
      heroSlot.appendChild(v);
      var p = v.play();
      if (p && p.catch) {
        p.catch(function () {
          /* Autoplay refused. The still was never hidden, so there is
             nothing to restore — just drop the element. */
          v.remove();
          mounted = false;
        });
      }
    };

    mount();
    if (narrow.addEventListener) narrow.addEventListener("change", mount);
  }

  /* ---------- Full-bleed reels ----------
     Same contract as the hero: a still in the markup, promoted to a silent
     loop only when the visitor has not asked us not to, and revealed only
     once a frame has genuinely painted. Any refusal leaves the photograph.

     The one difference is weight and position. A reel is 1.8MB and sits far
     down a long page, so it is not fetched on load — an IntersectionObserver
     waits until it is roughly a screen away. Without the observer every
     visitor to /work pays for a file most of them scroll past. Browsers
     without IntersectionObserver get the still, which is the correct answer
     for a decorative band. */
  document.querySelectorAll("[data-loop]").forEach(function (slot) {
    var src = slot.getAttribute("data-loop");
    if (!src || reduced.matches || thrifty()) return;
    if (typeof IntersectionObserver !== "function") return;

    var mount = function () {
      var v = silentLoop(src, "");
      arm(v);
      slot.appendChild(v);
      var p = v.play();
      if (p && p.catch) {
        /* Autoplay refused — Low Power Mode is the usual reason. The still
           was never hidden, so drop the element and leave the photograph. */
        p.catch(function () { v.remove(); });
      }
    };

    var io = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      io.disconnect();
      mount();
    }, { rootMargin: "100% 0px" });
    io.observe(slot);
  });

  /* ---------- One way to post a form ----------
     A request that never answers used to leave the button on "Sending..."
     forever. Every form now gives the network 15 seconds and then takes the
     failure path, which keeps the answers and offers them by email. */
  var postForm = function (endpoint, body) {
    var ctl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, 15000) : null;
    return fetch(endpoint, { method: "POST", headers: { "Accept": "application/json" }, body: body, signal: ctl ? ctl.signal : undefined })
      .then(function (res) { if (timer) clearTimeout(timer); if (!res.ok) throw new Error("HTTP " + res.status); return res; },
            function (err) { if (timer) clearTimeout(timer); throw err; });
  };

  /* ---------- Failed-send fallback (qualify and feedback) ----------
     These two forms used to show "thank you" even when the POST failed, which
     silently lost whatever was typed. On failure the form now stays, the
     button comes back, and the answers are offered as an email to send by
     hand. The brief page does the same with its own markup. */
  var sendFailure = function (form, subject, text) {
    var btn = form.querySelector('button[type="submit"]');
    if (btn && btn.dataset.label) { btn.disabled = false; btn.innerHTML = btn.dataset.label; }
    var box = form.parentNode.querySelector(".send-failed");
    if (!box) {
      box = document.createElement("div");
      box.className = "callout send-failed";
      box.style.marginTop = "1.5rem";
      box.setAttribute("role", "alert");
      box.innerHTML = '<p><strong>That did not send.</strong> Nothing was lost. Please email your answers to ' +
        '<a class="send-failed__mail" href="mailto:hi@weengageagency.com">hi@weengageagency.com</a>, or copy them from here.</p>' +
        '<label class="sr-only" for="' + form.id + '-copy">Your answers</label>' +
        '<textarea id="' + form.id + '-copy" rows="8" readonly style="width:100%;margin-top:0.75rem"></textarea>';
      form.insertAdjacentElement("afterend", box);
    }
    box.querySelector("textarea").value = text;
    box.querySelector(".send-failed__mail").href = "mailto:hi@weengageagency.com?subject=" +
      encodeURIComponent(subject) + "&body=" + encodeURIComponent(text.slice(0, 1800));
    box.hidden = false;
    box.scrollIntoView({ behavior: reduced.matches ? "auto" : "smooth", block: "center" });
  };

  /* ---------- Call prep (qualify.html) ----------
     This used to score answers into a recommended tier. That logic has moved
     to the Worker, where the proposal is computed, and taking it out of the
     page is the point rather than a side effect: a page that resolves a tier
     in front of the visitor is a proposal path, and this one is not. It
     prepares David for a call that is already booked.

     Every field stays optional. A blank answer is a real answer here; it
     becomes something to ask about rather than a required field somebody
     guesses at to get past. */
  var qualify = document.getElementById("qualify");
  if (qualify) {
    qualify.addEventListener("submit", function (e) {
      e.preventDefault();
      var trap = qualify.querySelector('input[name="_gotcha"]');
      if (trap && trap.value) return;

      var body = new URLSearchParams(), lines = [];
      body.append("_subject", "Call prep notes");
      new FormData(qualify).forEach(function (v, k) {
        if (k === "_gotcha") return;
        var val = String(v).trim() || "blank";
        body.append(k, val);
        lines.push(k.replace(/_/g, " ") + ": " + val);
      });

      var done = document.getElementById("qualify-done");
      var finish = function () {
        qualify.hidden = true;
        if (done) {
          done.hidden = false;
          done.scrollIntoView({ behavior: reduced.matches ? "auto" : "smooth", block: "center" });
        }
      };

      var endpoint = qualify.getAttribute("data-endpoint");
      var btn = qualify.querySelector('button[type="submit"]');
      var failed = function () { sendFailure(qualify, "Call prep notes", lines.join("\n")); };
      if (!endpoint) { failed(); return; }
      if (btn) { btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.textContent = "Sending\u2026"; }
      var old = qualify.parentNode.querySelector(".send-failed"); if (old) old.hidden = true;

      postForm(endpoint, body)
        .then(function () { finish(); })
        .catch(failed);
    });
  }

  /* ---------- Client feedback (feedback.html) ----------
     The three questions are optional and send blank. Three things are not:
     name, organization, and the answer to whether the response may be
     shared. David wants to know who he is speaking to, and a consent record
     that cannot be attributed is not one anybody can act on later.

     Permission is a two-way question rather than a checkbox because an
     untouched box cannot tell a no apart from a did-not-see-it, and the "no"
     is the answer that matters most when a quote is being considered months
     from now.

     The checking is ours rather than the browser's: this handler calls
     preventDefault before anything else, so a native :invalid bubble would
     never get the chance to surface. */
  var feedback = document.getElementById("feedback");
  if (feedback) {
    /* Each entry pairs the input with the wrapper that carries the mark. */
    var mustAnswer = [
      { el: document.getElementById("who"), box: document.getElementById("name-field") },
      { el: document.getElementById("org"), box: document.getElementById("org-field") }
    ].filter(function (f) { return f.el && f.box; });
    var permission = document.getElementById("permission");
    var shares = feedback.querySelectorAll('input[name="may_share"]');

    /* Clear each mark the moment it stops being true, so the form is not
       still scolding someone who has already fixed it. */
    mustAnswer.forEach(function (f) {
      f.el.addEventListener("input", function () {
        if (String(f.el.value).trim()) f.box.removeAttribute("data-invalid");
      });
    });
    shares.forEach(function (r) {
      r.addEventListener("change", function () {
        if (permission) permission.removeAttribute("data-invalid");
      });
    });

    feedback.addEventListener("submit", function (e) {
      e.preventDefault();
      var trap = feedback.querySelector('input[name="_gotcha"]');
      if (trap && trap.value) return;

      /* Mark every gap, then focus the first. Reporting one at a time sends
         someone with two blanks back through the form twice. */
      var first = null;
      mustAnswer.forEach(function (f) {
        if (String(f.el.value).trim()) { f.box.removeAttribute("data-invalid"); return; }
        f.box.setAttribute("data-invalid", "true");
        if (!first) first = f.el;
      });
      if (permission) {
        if (feedback.querySelector('input[name="may_share"]:checked')) {
          permission.removeAttribute("data-invalid");
        } else {
          permission.setAttribute("data-invalid", "true");
          if (!first) first = shares[0];
        }
      }
      if (first) {
        first.focus();
        first.scrollIntoView({ behavior: reduced.matches ? "auto" : "smooth", block: "center" });
        return;
      }

      var body = new URLSearchParams();
      body.append("_subject", "Client reflection");
      var data = {};
      new FormData(feedback).forEach(function (v, k) {
        if (k !== "_gotcha") data[k] = String(v).trim();
      });
      ["stood_out", "could_be_better", "tell_someone", "name", "organization"].forEach(function (k) {
        body.append(k, data[k] || "blank");
      });
      /* Spelled out rather than passed through. This line is the consent
         record, and it gets read by someone deciding whether a quote can go
         on the site, so it should not rest on reading a bare "no" correctly. */
      body.append("may_share", data.may_share === "yes" ? "YES, may be published" : "NO, private");
      body.append("consent_recorded", new Date().toISOString().slice(0, 10));

      var done = document.getElementById("feedback-done");
      var finish = function () {
        feedback.hidden = true;
        if (done) {
          done.hidden = false;
          done.scrollIntoView({ behavior: reduced.matches ? "auto" : "smooth", block: "center" });
        }
      };

      var endpoint = feedback.getAttribute("data-endpoint");
      var btn = feedback.querySelector('button[type="submit"]');
      var lines = [];
      body.forEach(function (v, k) { if (k !== "_subject") lines.push(k.replace(/_/g, " ") + ": " + v); });
      var failed = function () { sendFailure(feedback, "Client reflection", lines.join("\n")); };
      if (!endpoint) { failed(); return; }
      if (btn) { btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.textContent = "Sending\u2026"; }
      var old = feedback.parentNode.querySelector(".send-failed"); if (old) old.hidden = true;

      postForm(endpoint, body)
        .then(function () { finish(); })
        .catch(failed);
    });
  }

  /* ---------- Project brief (brief.html) ----------
     The deeper form. Four answers are required: name, email, organization
     and what the project should make possible. Everything else is optional
     and sent only if filled in.

     The Channel Partner questions live in a fieldset that is hidden and
     disabled until that engagement is chosen. A disabled fieldset is left
     out of FormData, so a person on another track is never sent questions
     they were not asked.

     Unlike the other forms, a failed send does NOT show success. The answers
     stay on the page, and are offered as an email to send by hand. */
  var brief = document.getElementById("brief");
  if (brief) {
    var bReq = [
      { el: document.getElementById("b-name"), box: document.getElementById("b-name-field") },
      { el: document.getElementById("b-email"), box: document.getElementById("b-email-field"), mail: true },
      { el: document.getElementById("b-org"), box: document.getElementById("b-org-field") },
      { el: document.getElementById("b-goal"), box: document.getElementById("b-goal-field") }
    ].filter(function (f) { return f.el && f.box; });
    var bPack = document.getElementById("b-package");
    var track = document.getElementById("channel-track");
    var okVal = function (f) {
      var v = String(f.el.value).trim();
      return f.mail ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) : !!v;
    };
    var syncTrack = function () {
      var on = !!bPack && bPack.value === "channel-partner";
      if (track) { track.hidden = !on; track.disabled = !on; }
    };
    try {
      var want = new URLSearchParams(location.search).get("package");
      if (want && bPack && bPack.querySelector('option[value="' + want.replace(/[^a-z-]/g, "") + '"]')) bPack.value = want;
    } catch (err) {}
    if (bPack) bPack.addEventListener("change", syncTrack);
    syncTrack();
    bReq.forEach(function (f) {
      f.el.addEventListener("input", function () { if (okVal(f)) f.box.removeAttribute("data-invalid"); });
    });

    var PACK_NAMES = {
      "story-series": "Premium Story", "single-story": "Single Story",
      "channel-partner": "Channel Partner", "production-partner": "Production Partner",
      "fractional-producer": "Fractional Producer"
    };

    brief.addEventListener("submit", function (e) {
      e.preventDefault();
      var trap = brief.querySelector('input[name="_gotcha"]');
      if (trap && trap.value) return;

      var first = null;
      bReq.forEach(function (f) {
        if (okVal(f)) { f.box.removeAttribute("data-invalid"); return; }
        f.box.setAttribute("data-invalid", "true");
        if (!first) first = f.el;
      });
      if (first) {
        first.focus();
        first.scrollIntoView({ behavior: reduced.matches ? "auto" : "smooth", block: "center" });
        return;
      }

      var data = {}, lists = {};
      new FormData(brief).forEach(function (v, k) {
        if (k === "_gotcha") return;
        v = String(v).trim();
        if (!v) return;
        if (k === "have" || k === "runs") { (lists[k] = lists[k] || []).push(v); }
        else data[k] = v;
      });
      if (lists.have) data.have = lists.have.join(", ");
      if (lists.runs) data.runs = lists.runs.join(", ");
      if (data.package) data.package = PACK_NAMES[data.package] || data.package;

      var body = new URLSearchParams();
      body.append("_subject", "Project brief" + (data.package ? ": " + data.package : ""));
      var text = [];
      Object.keys(data).forEach(function (k) {
        body.append(k, data[k]);
        text.push(k.replace(/_/g, " ") + ": " + data[k]);
      });

      var btn = brief.querySelector('button[type="submit"]');
      var label = btn ? btn.innerHTML : "";
      var failed = function () {
        if (btn) { btn.disabled = false; btn.innerHTML = label; }
        var box = document.getElementById("brief-failed");
        var copy = document.getElementById("brief-copy");
        var mail = document.getElementById("brief-mailto");
        var to = brief.getAttribute("data-fallback-email") || "";
        var joined = text.join("\n");
        if (copy) copy.value = joined;
        if (mail) mail.href = "mailto:" + to + "?subject=" + encodeURIComponent("Project brief") +
          "&body=" + encodeURIComponent(joined.slice(0, 1800));
        if (box) {
          box.hidden = false;
          box.scrollIntoView({ behavior: reduced.matches ? "auto" : "smooth", block: "center" });
        }
      };
      var done = function () {
        brief.hidden = true;
        var d = document.getElementById("brief-done");
        if (d) {
          d.hidden = false;
          d.scrollIntoView({ behavior: reduced.matches ? "auto" : "smooth", block: "center" });
        }
      };

      var endpoint = brief.getAttribute("data-endpoint");
      if (!endpoint) { failed(); return; }
      if (btn) { btn.disabled = true; btn.textContent = "Sending\u2026"; }
      var hide = document.getElementById("brief-failed"); if (hide) hide.hidden = true;

      postForm(endpoint, body)
        .then(function () { done(); })
        .catch(failed);
    });
  }

  /* ---------- Proposal request (proposal.html) ----------
     Six steps that mirror the nine discovery-call questions, so a call and
     the form produce the same answers. Required: what is happening, and
     name, email and organization on the last step. Everything else is
     optional and sent only when filled in.

     This page never computes or shows a price. The answers go to David as an
     email; he writes the proposal and sends it himself. Nothing auto-sends.
     A failed send keeps the answers and offers them as an email. */
  var proposal = document.getElementById("proposal");
  if (proposal) {
    var steps = proposal.querySelectorAll(".pstep");
    var total = steps.length, at = 0;
    var back = document.getElementById("p-back");
    var next = document.getElementById("p-next");
    var send = document.getElementById("p-send");
    var bar = document.getElementById("p-bar");
    var plabel = document.getElementById("p-label");
    var pprog = document.getElementById("p-progress");
    var pPack = document.getElementById("p-package");
    var pReq = {
      0: [{ el: document.getElementById("p-what"), box: document.getElementById("p-what-field") }],
      5: [
        { el: document.getElementById("p-name"), box: document.getElementById("p-name-field") },
        { el: document.getElementById("p-email"), box: document.getElementById("p-email-field"), mail: true },
        { el: document.getElementById("p-org"), box: document.getElementById("p-org-field") }
      ]
    };
    var pOk = function (f) {
      var v = String(f.el.value).trim();
      return f.mail ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) : !!v;
    };
    Object.keys(pReq).forEach(function (k) {
      pReq[k].forEach(function (f) {
        if (!f.el || !f.box) return;
        f.el.addEventListener("input", function () { if (pOk(f)) f.box.removeAttribute("data-invalid"); });
      });
    });
    try {
      var pwant = new URLSearchParams(location.search).get("package");
      if (pwant && pPack && pPack.querySelector('option[value="' + pwant.replace(/[^a-z-]/g, "") + '"]')) pPack.value = pwant;
    } catch (err) {}

    var show = function (i, focus) {
      at = Math.max(0, Math.min(total - 1, i));
      steps.forEach(function (st, n) { st.hidden = n !== at; });
      if (back) back.hidden = at === 0;
      if (next) next.hidden = at === total - 1;
      if (send) send.hidden = at !== total - 1;
      if (bar) bar.style.width = ((at + 1) / total * 100) + "%";
      if (pprog) pprog.setAttribute("aria-valuenow", String(at + 1));
      if (plabel) plabel.textContent = "Step " + (at + 1) + " of " + total;
      if (focus) {
        var f = steps[at].querySelector("textarea, input, select");
        if (f) f.focus({ preventScroll: true });
        proposal.scrollIntoView({ behavior: reduced.matches ? "auto" : "smooth", block: "start" });
      }
    };
    /* Mark every gap on the current step and focus the first. */
    var stepOk = function () {
      var first = null;
      (pReq[at] || []).forEach(function (f) {
        if (!f.el || !f.box) return;
        if (pOk(f)) { f.box.removeAttribute("data-invalid"); return; }
        f.box.setAttribute("data-invalid", "true");
        if (!first) first = f.el;
      });
      if (first) {
        first.focus();
        first.scrollIntoView({ behavior: reduced.matches ? "auto" : "smooth", block: "center" });
        return false;
      }
      return true;
    };
    if (next) next.addEventListener("click", function () { if (stepOk()) show(at + 1, true); });
    if (back) back.addEventListener("click", function () { show(at - 1, true); });
    show(0, false);

    var PNAMES = {
      "story-series": "Premium Story", "single-story": "Single Story",
      "channel-partner": "Channel Partner", "production-partner": "Production Partner",
      "fractional-producer": "Fractional Producer"
    };

    proposal.addEventListener("submit", function (e) {
      e.preventDefault();
      var trap = proposal.querySelector('input[name="_gotcha"]');
      if (trap && trap.value) return;
      /* Enter inside a field on an early step means "next", not "send". */
      if (at < total - 1) { if (stepOk()) show(at + 1, true); return; }
      if (!stepOk()) return;
      /* The only other required step; if it was somehow skipped, go back. */
      var wf = pReq[0][0];
      if (wf && !pOk(wf)) { show(0, true); stepOk(); return; }

      var data = {}, lists = {};
      new FormData(proposal).forEach(function (v, k) {
        if (k === "_gotcha") return;
        v = String(v).trim();
        if (!v) return;
        if (k === "runs" || k === "needs") { (lists[k] = lists[k] || []).push(v); }
        else data[k] = v;
      });
      if (lists.runs) data.runs = lists.runs.join(", ");
      if (lists.needs) data.needs = lists.needs.join(", ");
      if (data.package) data.package = PNAMES[data.package] || data.package;

      var body = new URLSearchParams(), text = [];
      body.append("_subject", "Proposal request" + (data.package ? ": " + data.package : ""));
      Object.keys(data).forEach(function (k) {
        body.append(k, data[k]);
        text.push(k.replace(/_/g, " ") + ": " + data[k]);
      });

      var label = send ? send.innerHTML : "";
      var failed = function () {
        if (send) { send.disabled = false; send.innerHTML = label; }
        var box = document.getElementById("proposal-failed");
        var copy = document.getElementById("proposal-copy");
        var mail = document.getElementById("proposal-mailto");
        var joined = text.join("\n");
        if (copy) copy.value = joined;
        if (mail) mail.href = "mailto:" + (proposal.getAttribute("data-fallback-email") || "") +
          "?subject=" + encodeURIComponent("Proposal request") + "&body=" + encodeURIComponent(joined.slice(0, 1800));
        if (box) {
          box.hidden = false;
          box.scrollIntoView({ behavior: reduced.matches ? "auto" : "smooth", block: "center" });
        }
      };
      var done = function () {
        proposal.hidden = true;
        var pg = document.getElementById("p-progress"); if (pg) pg.hidden = true;
        if (plabel) plabel.hidden = true;
        var fb = document.getElementById("proposal-failed"); if (fb) fb.hidden = true;
        var d = document.getElementById("proposal-done");
        if (d) {
          d.hidden = false;
          d.scrollIntoView({ behavior: reduced.matches ? "auto" : "smooth", block: "center" });
        }
      };
      var endpoint = proposal.getAttribute("data-endpoint");
      if (!endpoint) { failed(); return; }
      if (send) { send.disabled = true; send.textContent = "Sending\u2026"; }
      var hide = document.getElementById("proposal-failed"); if (hide) hide.hidden = true;

      postForm(endpoint, body)
        .then(function () { done(); })
        .catch(failed);
    });
  }

  /* ---------- Edit-only intake (edit-intake/) ----------
     For clients who supply their own footage. Required: name, email, whether
     the footage is recorded, and the rights confirmation. Everything else is
     optional and sent only when answered. No prices, no engagement names.
     A failed or slow send keeps the answers and offers them by email. */
  var edit = document.getElementById("editintake");
  if (edit) {
    var eName = { el: edit.querySelector('input[name="name"]'), box: document.getElementById("e1-field") };
    var eMail = { el: edit.querySelector('input[name="email"]'), box: document.getElementById("e2-field"), mail: true };
    var eFoot = edit.querySelector('fieldset[data-name="footage_recorded"]');
    var eConsent = document.getElementById("consent");
    var eConsentBox = document.getElementById("consent-field");
    var eOk = function (f) {
      var v = String(f.el.value).trim();
      return f.mail ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) : !!v;
    };
    [eName, eMail].forEach(function (f) {
      if (f.el && f.box) f.el.addEventListener("input", function () { if (eOk(f)) f.box.removeAttribute("data-invalid"); });
    });
    if (eFoot) eFoot.addEventListener("change", function () { eFoot.removeAttribute("data-invalid"); });
    if (eConsent) eConsent.addEventListener("change", function () { if (eConsent.checked && eConsentBox) eConsentBox.removeAttribute("data-invalid"); });

    /* A language field appears only when subtitles in another language is chosen. */
    var subRow = document.getElementById("sub-lang");
    var subIn = document.getElementById("sub-lang-in");
    edit.querySelectorAll('input[name="captions"]').forEach(function (r) {
      r.addEventListener("change", function () {
        var on = r.value === "Subtitles in another language" && r.checked;
        if (subRow) subRow.hidden = !on;
        if (subIn) subIn.disabled = !on;
      });
    });

    edit.addEventListener("submit", function (e) {
      e.preventDefault();
      var trap = edit.querySelector('input[name="_gotcha"]');
      if (trap && trap.value) return;

      var first = null;
      [eName, eMail].forEach(function (f) {
        if (!f.el || !f.box) return;
        if (eOk(f)) { f.box.removeAttribute("data-invalid"); return; }
        f.box.setAttribute("data-invalid", "true");
        if (!first) first = f.el;
      });
      if (eFoot) {
        if (eFoot.querySelector("input:checked")) eFoot.removeAttribute("data-invalid");
        else { eFoot.setAttribute("data-invalid", "true"); if (!first) first = eFoot.querySelector("input"); }
      }
      if (eConsent && eConsentBox) {
        if (eConsent.checked) eConsentBox.removeAttribute("data-invalid");
        else { eConsentBox.setAttribute("data-invalid", "true"); if (!first) first = eConsent; }
      }
      if (first) {
        first.focus();
        first.scrollIntoView({ behavior: reduced.matches ? "auto" : "smooth", block: "center" });
        return;
      }

      var data = {}, lists = {};
      new FormData(edit).forEach(function (v, k) {
        if (k === "_gotcha") return;
        v = String(v).trim();
        if (!v) return;
        if (k === "shot_on" || k === "shared_on" || k === "formats" || k === "voiceover_text") { (lists[k] = lists[k] || []).push(v); }
        else data[k] = v;
      });
      Object.keys(lists).forEach(function (k) { data[k] = lists[k].join(", "); });

      var subject = "New edit intake: " + data.name + (data.business ? " / " + data.business : "");
      var body = new URLSearchParams(), lines = [];
      body.append("_subject", subject);
      Object.keys(data).forEach(function (k) {
        body.append(k, data[k]);
        lines.push(k.replace(/_/g, " ") + ": " + data[k]);
      });

      var btn = edit.querySelector('button[type="submit"]');
      var failed = function () { sendFailure(edit, "Edit intake", lines.join("\n")); };
      var done = function () {
        edit.hidden = true;
        var d = document.getElementById("editintake-done");
        if (d) {
          d.hidden = false;
          d.scrollIntoView({ behavior: reduced.matches ? "auto" : "smooth", block: "center" });
        }
      };
      var endpoint = edit.getAttribute("data-endpoint");
      if (!endpoint) { failed(); return; }
      if (btn) { btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.textContent = "Sending\u2026"; }
      var old = edit.parentNode.querySelector(".send-failed"); if (old) old.hidden = true;

      postForm(endpoint, body).then(done).catch(failed);
    });
  }

  /* ---------- YouTube poster fallback ----------
     Not every video has a maxresdefault.jpg. When one is missing YouTube
     does NOT 404 — it answers 200 with a 120x90 grey placeholder, so an
     onerror handler never fires and the poster renders as a grey box.
     The only reliable tell is the decoded size, so check it on load and
     step down to hqdefault.jpg, which exists for every video. */
  var YT_POSTER = /^https?:\/\/i\.ytimg\.com\/vi\/([^/]+)\/maxresdefault\.jpg/;

  var stepDownPoster = function (img) {
    var m = YT_POSTER.exec(img.currentSrc || img.src);
    if (!m) return;
    img.src = "https://i.ytimg.com/vi/" + m[1] + "/hqdefault.jpg";
  };

  var checkPoster = function (img) {
    /* 120x90 is the placeholder; a real maxres frame is 1280x720. Width 0
       means it has not decoded yet, which the load handler will catch. */
    if (img.naturalWidth && img.naturalWidth <= 120) stepDownPoster(img);
  };

  var armPoster = function (img) {
    if (img.complete) checkPoster(img);
    img.addEventListener("load", function () { checkPoster(img); });
    /* A genuine network failure still deserves the same step-down. */
    img.addEventListener("error", function () { stepDownPoster(img); });
  };

  document.querySelectorAll("img.player__poster").forEach(function (img) {
    if (YT_POSTER.test(img.getAttribute("src") || "")) armPoster(img);
  });

  /* ---------- Click-to-load video embeds ----------
     Nothing from YouTube or Vimeo is requested until the visitor asks for it:
     faster first paint, and no third-party cookies set on arrival.

     Only one player is ever live at a time. Opening a second video tears the
     first one down and restores its poster, which stops the audio outright —
     two films talking over each other on the same page is the fastest way to
     make someone leave. Removing the iframe is deliberate: it needs no
     third-party player API, works the same for YouTube and Vimeo, and cannot
     leave a muted-but-running frame burning bandwidth behind the fold. */
  var openPlayer = null;

  var closePlayer = function () {
    if (!openPlayer) return;
    var el = openPlayer;
    openPlayer = null;
    /* Pause and detach the source first. Dropping the node alone can leave a
       buffering video pulling bytes in some browsers. */
    var vid = el.querySelector("video");
    if (vid) { try { vid.pause(); vid.removeAttribute("src"); vid.load(); } catch (e) {} }
    el.innerHTML = el.__weaPoster;
    el.setAttribute("tabindex", "0");
    /* The restored poster is a fresh <img>, so it needs the maxres check
       applied again — it has not been through the walk below. */
    var img = el.querySelector("img.player__poster");
    if (img && YT_POSTER.test(img.getAttribute("src") || "")) armPoster(img);
  };

  document.querySelectorAll("[data-embed], [data-video]").forEach(function (el) {
    var load = function () {
      var file = el.getAttribute("data-video");
      var src = file || el.getAttribute("data-embed");
      if (!src || openPlayer === el) return;
      /* Stash the poster markup once, the first time this player is opened. */
      if (el.__weaPoster === undefined) el.__weaPoster = el.innerHTML;
      closePlayer();

      /* A self-hosted file gets a real <video>, not an iframe: native
         controls, no third party in the request, and nothing to consent to.
         Not preloaded — the bytes are only fetched once someone asks. */
      var node;
      if (file) {
        node = document.createElement("video");
        node.src = file;
        node.controls = true;
        node.autoplay = true;
        node.playsInline = true;
        node.setAttribute("playsinline", "");
        node.setAttribute("preload", "none");
        node.setAttribute("title", el.getAttribute("data-title") || "Video");
        var poster = el.getAttribute("data-poster");
        if (poster) node.poster = poster;
      } else {
        node = document.createElement("iframe");
        node.src = src + (src.indexOf("?") > -1 ? "&" : "?") + "autoplay=1";
        node.setAttribute("title", el.getAttribute("data-title") || "Video");
        node.setAttribute("allow", "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture");
        node.setAttribute("allowfullscreen", "");
        node.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
      }
      el.innerHTML = "";
      el.appendChild(node);
      if (file) {
        var q = node.play();
        if (q && q.catch) q.catch(function () { /* controls are there; let them press play */ });
      }
      /* The frame takes over as the interactive element; the wrapper should
         no longer be a tab stop or swallow clicks meant for the player. */
      el.removeAttribute("tabindex");
      openPlayer = el;
    };
    el.addEventListener("click", function () {
      /* Clicks inside a live iframe never reach us, so this only ever fires
         on the poster — but guard anyway in case of a stray bubble. */
      if (openPlayer !== el) load();
    });
    el.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); load(); }
    });
  });

  /* Escape closes whatever is playing. */
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && openPlayer) {
      var el = openPlayer;
      closePlayer();
      el.focus();
    }
  });

  /* The hero loop is decorative and silent, but it should not keep running
     under a film the visitor actually chose to watch. */
  var heroPause = function (playing) {
    var v = heroSlot && heroSlot.querySelector("video");
    if (!v) return;
    if (playing) { v.pause(); } else { var q = v.play(); if (q && q.catch) q.catch(function () {}); }
  };
  var wrapped = closePlayer;
  closePlayer = function () { wrapped(); heroPause(false); };

  /* ---------- Offer tiers ----------
     On a desktop pointer, resting on a card's header is treated as a click:
     the card opens and STAYS open when the pointer leaves, and resting on the
     next one opens that and closes the last. Only one is ever open, because
     the point of the layer is to stop the page reading as a price comparison.

     This used to be pure CSS :hover, which meant a card closed the moment the
     pointer left it. Opening one pushes the others down and closing it pulls
     them back up, so the card under a stationary pointer kept changing and the
     whole stack flickered open and shut while you tried to read it. Three
     guards stop that:

       intent   the pointer has to rest on a header for a beat, so sweeping
                across the list opens nothing;
       travel   the pointer has to have really moved since the last change. A
                card sliding under a still pointer fires a synthetic enter
                event with the same coordinates, which is not intent;
       settle   nothing new opens until the last panel has finished moving.

     Touch and keyboard are untouched: the button carries the real state, so
     they reach exactly the same thing by tapping or pressing Enter. A first
     mouse click on a card that hover already opened pins it instead of
     closing it, because "I hovered, so I clicked" should not undo itself. */
  var tiers = document.querySelectorAll("[data-tier]");
  if (tiers.length) {
    var fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    var INTENT = 130, SETTLE = 450, TRAVEL = 6;
    var mark = { t: 0, x: -999, y: -999 };

    var setOpen = function (tier, on, via) {
      tier.setAttribute("data-open", on ? "true" : "false");
      if (on) tier.setAttribute("data-via", via); else tier.removeAttribute("data-via");
      var b = tier.querySelector(".tier__toggle");
      if (b) b.setAttribute("aria-expanded", on ? "true" : "false");
    };
    var openOnly = function (tier, via, pt) {
      tiers.forEach(function (other) { if (other !== tier) setOpen(other, false); });
      setOpen(tier, true, via);
      mark = { t: Date.now(), x: pt.x, y: pt.y };
    };

    tiers.forEach(function (tier) {
      var btn = tier.querySelector(".tier__toggle");
      if (!btn) return;
      var timer = null, pt = { x: 0, y: 0 }, closedByClick = false;
      var isOpen = function () { return tier.getAttribute("data-open") === "true"; };
      var cancel = function () { if (timer) { clearTimeout(timer); timer = null; } };

      btn.addEventListener("pointermove", function (e) {
        if (e.pointerType !== "mouse" || !fine.matches) return;
        if (isOpen() || closedByClick) return;
        pt = { x: e.clientX, y: e.clientY };
        if (Math.hypot(pt.x - mark.x, pt.y - mark.y) < TRAVEL) return;
        if (timer) return;
        var wait = Math.max(INTENT, mark.t + SETTLE - Date.now());
        timer = setTimeout(function () {
          timer = null;
          if (!isOpen()) openOnly(tier, "hover", pt);
        }, wait);
      });
      /* Closing a card with a click is a decision. Until the pointer leaves it,
         a wiggle of the mouse must not hover it open again. */
      btn.addEventListener("pointerleave", function () { cancel(); closedByClick = false; });

      btn.addEventListener("click", function (e) {
        cancel();
        var here = { x: e.clientX, y: e.clientY };
        if (isOpen() && tier.getAttribute("data-via") === "hover" && e.detail > 0) {
          tier.setAttribute("data-via", "click");
          return;
        }
        if (isOpen()) { setOpen(tier, false); closedByClick = true; mark = { t: Date.now(), x: here.x, y: here.y }; }
        else openOnly(tier, "click", here);
      });
    });
  }

  /* ---------- Intake form ----------
     Qualification gates the calendar: the scheduler stays hidden until the
     form validates, per the funnel in the brief.

     Posts JSON to the form backend named by data-endpoint on #intake
     (Basin: https://usebasin.com/f/<form-id>). With no endpoint set the form
     still works and still gates the calendar, but nobody receives the
     answers — so set it before launch.

     These submissions are inbound leads, so a failed POST must never pass
     silently. On failure the visitor still reaches the calendar (never trap
     someone who is trying to book) but a fallback appears with their answers
     pre-filled into a mailto, so the lead survives a backend outage. */
  var intake = document.getElementById("intake");
  if (intake) {
    /* A visitor who came from an offer card has already told us which
       engagement they want. Carry it in, select it, and say so — asking the
       question again would throw away the one piece of intent we have. */
    var PACKAGES = {
      "single-story":        "Single Story, ready to start",
      "channel-partner":     "Channel Partner, ready to start",
      /* The slug is still story-series so links already shared keep working;
         only the name a person reads changed, to Premium Story. */
      "story-series":        "Premium Story, ready to start",
      "production-partner":  "Production Partner, ready to start",
      "fractional-producer": "Fractional Producer, ready to start"
    };
    try {
      var picked = new URLSearchParams(window.location.search).get("package");
      if (picked && PACKAGES[picked]) {
        var sel = intake.querySelector('select[name="package"]');
        if (sel) {
          for (var i = 0; i < sel.options.length; i++) {
            if (sel.options[i].value === picked) { sel.selectedIndex = i; break; }
          }
        }
        var flag = document.getElementById("intake-picked");
        if (flag) {
          flag.textContent = PACKAGES[picked].replace(" — ready to start", "");
          flag.parentNode.hidden = false;
        }
      }
    } catch (err) {}
    var booking = document.getElementById("booking");
    var FALLBACK_EMAIL = intake.getAttribute("data-fallback-email") || "hi@weengageagency.com";

    /* The honeypot is a visible-to-bots text input that must stay empty, so
       it can never be run through the "required and non-empty" check below. */
    var FIELDS = 'input:not([name="_gotcha"]), select, textarea';

    var validate = function (el) {
      var wrap = el.closest(".field");
      var ok = el.checkValidity() && String(el.value).trim() !== "";
      if (wrap) wrap.setAttribute("data-invalid", String(!ok));
      return ok;
    };

    intake.querySelectorAll(FIELDS).forEach(function (el) {
      el.addEventListener("blur", function () { validate(el); });
      el.addEventListener("input", function () {
        var wrap = el.closest(".field");
        if (wrap && wrap.getAttribute("data-invalid") === "true") validate(el);
      });
    });

    /* Calendly, themed to the site and pre-filled from the intake answers.
       They have just typed their name and email; asking again on the very
       next screen is the kind of friction that loses a booking. Colours are
       passed as bare hex, which is the format Calendly's embed expects. */
    var calendlyUrl = function (base, data) {
      var q = [
        "hide_gdpr_banner=1",
        "background_color=0E1216",
        "text_color=F0F3F6",
        "primary_color=E0A85C"
      ];
      if (data && data.name)  q.push("name="  + encodeURIComponent(data.name));
      if (data && data.email) q.push("email=" + encodeURIComponent(data.email));
      return base + (base.indexOf("?") > -1 ? "&" : "?") + q.join("&");
    };

    var revealBooking = function (data) {
      var url = booking && booking.getAttribute("data-calendly");
      if (url) {
        /* The escape hatch gets the same treatment as the embed. Calendly's
           own Branding panel has no colour field on this plan — the theming
           lives entirely in these URL parameters — so a bare href would drop
           anyone whose browser blocks the iframe onto a default white
           Calendly page, having just come from a dark one. That is the most
           locked-down corporate browsers, which is to say the institutional
           buyers. Built from the same function as the embed so the two
           cannot drift apart. */
        var esc = document.querySelector("[data-calendly-fallback]");
        if (esc) esc.href = calendlyUrl(url, data);
        var slot = document.getElementById("calendly");
        if (slot) {
          var f = document.createElement("iframe");
          f.src = calendlyUrl(url, data);
          f.title = "Schedule a discovery call";
          f.setAttribute("loading", "lazy");
          f.style.cssText = "width:100%;height:760px;border:0;";
          slot.innerHTML = "";
          slot.appendChild(f);
        }
      }
      intake.hidden = true;
      if (booking) {
        booking.hidden = false;
        booking.scrollIntoView({ behavior: reduced.matches ? "auto" : "smooth", block: "start" });
        var h = booking.querySelector("h2");
        if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
      }
    };

    var showFallback = function (data) {
      var note = document.getElementById("intake-fallback");
      if (!note) return;
      var body = Object.keys(data).map(function (k) { return k + ": " + data[k]; }).join("\n");
      var link = note.querySelector("a");
      if (link) {
        link.href = "mailto:" + FALLBACK_EMAIL +
          "?subject=" + encodeURIComponent("Discovery call request — " + (data.organization || data.name || "")) +
          "&body=" + encodeURIComponent(body);
      }
      note.hidden = false;
    };

    intake.addEventListener("submit", function (e) {
      e.preventDefault();

      /* Honeypot: real people never fill a field they cannot see. */
      var trap = intake.querySelector('input[name="_gotcha"]');
      if (trap && trap.value) { revealBooking(); return; }

      var firstBad = null;
      intake.querySelectorAll(FIELDS).forEach(function (el) {
        if (!validate(el) && !firstBad) firstBad = el;
      });
      if (firstBad) { firstBad.focus(); return; }

      var data = {};
      new FormData(intake).forEach(function (v, k) { if (k !== "_gotcha") data[k] = v; });
      try { sessionStorage.setItem("wea-intake", JSON.stringify(data)); } catch (err) {}

      var endpoint = intake.getAttribute("data-endpoint");
      if (!endpoint) { revealBooking(data); return; }

      var btn = intake.querySelector('button[type="submit"]');
      var label = btn ? btn.innerHTML : "";
      if (btn) { btn.disabled = true; btn.textContent = "Sending…"; }

      /* Form-encoded rather than JSON. Basin treats this as its native
         format and maps each key to a named field in the notification
         email; a JSON body can arrive as one opaque blob with no fields
         broken out. It is also a "simple" request, so the browser skips
         the CORS preflight entirely — one less thing between a lead and
         the inbox. */
      var body = new URLSearchParams();
      Object.keys(data).forEach(function (k) { body.append(k, data[k]); });

      postForm(endpoint, body)
        .then(function () {
          revealBooking(data);
        })
        .catch(function () {
          /* Let them book regardless, but make sure the lead is recoverable. */
          revealBooking(data);
          showFallback(data);
        })
        .then(function () {
          if (btn) { btn.disabled = false; btn.innerHTML = label; }
        });
    });
  }

  /* ---------- Footer year ---------- */
  var yr = document.getElementById("year");
  if (yr) yr.textContent = new Date().getFullYear();
})();
