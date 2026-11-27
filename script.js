// Effuxion — small progressive enhancements. The page works fully without JS.
(function () {
  document.documentElement.classList.add('js');
  // Tracked live, so switching "reduce motion" on mid-visit takes effect right away.
  var motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var reduced = motionQuery.matches;
  var onMotion = function (e) { reduced = e.matches; };
  if (motionQuery.addEventListener) motionQuery.addEventListener('change', onMotion);
  else if (motionQuery.addListener) motionQuery.addListener(onMotion);

  // Footer year
  var year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());

  // Header border once scrolled
  var header = document.querySelector('.site-header');
  var onScroll = function () { header.classList.toggle('scrolled', window.scrollY > 8); };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Mobile menu
  var toggle = document.querySelector('.menu-toggle');
  var menu = document.getElementById('menu');
  var setMenu = function (open) {
    toggle.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('open', open);
  };
  toggle.addEventListener('click', function () { setMenu(toggle.getAttribute('aria-expanded') !== 'true'); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });

  // Reveal on scroll. `.steps` also gets `in`, which draws the orange progress line.
  var big = document.querySelector('.wm-big');
  var bigOnScreen = false, liveAt = 0;
  if (!('IntersectionObserver' in window)) {
    document.querySelectorAll('.reveal, .steps').forEach(function (el) { el.classList.add('in'); });
    if (big) big.classList.add('live');
    return;
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) { entry.target.classList.add('in'); io.unobserve(entry.target); }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  document.querySelectorAll('.reveal, .steps').forEach(function (el) { io.observe(el); });
  if (big) {
    new IntersectionObserver(function (entries) {
      bigOnScreen = entries[entries.length - 1].isIntersecting;
      if (bigOnScreen && !liveAt) { liveAt = Date.now(); big.classList.add('live'); }
    }, { threshold: 0.6 }).observe(big);
  }

  if (!document.body.animate) return;

  // ── Shared dot physics ─────────────────────────────────────────────────
  var EASE = 'cubic-bezier(.3,0,.3,1)';
  var IN = 'cubic-bezier(.55,0,1,.45)', OUT = 'cubic-bezier(0,.55,.45,1)';
  var ty = function (n, unit) { return 'translateY(' + n + unit + ')'; };
  // The signature drop: falls in, squashes, bounces twice, settles. `h` is the fall height.
  var dropFrames = function (h, unit) {
    return [
      { transform: ty(-h, unit) + ' scale(.9, 1.1)', opacity: 0, easing: IN },
      { opacity: 1, offset: .1 },
      { transform: ty(0, unit) + ' scale(1.45, .6)', offset: .45, easing: OUT },
      { transform: ty(-h * .17, unit) + ' scale(.92, 1.1)', offset: .6, easing: IN },
      { transform: ty(0, unit) + ' scale(1.2, .8)', offset: .72, easing: OUT },
      { transform: ty(-h * .045, unit) + ' scale(1)', offset: .81, easing: IN },
      { transform: ty(0, unit) + ' scale(1.06, .94)', offset: .9 },
      { transform: 'none', opacity: 1 }
    ];
  };
  var hopFrames = function (h, unit) {
    return [
      { transform: 'none' },
      { transform: 'scale(1.35, .65)', offset: .15 },
      { transform: ty(-h, unit) + ' scale(.86, 1.16)', offset: .5 },
      { transform: ty(0, unit) + ' scale(1.3, .7)', offset: .8 },
      { transform: 'none' }
    ];
  };
  var rippleOn = function (ring, delay) {
    ring.animate([{ transform: 'scale(1)', opacity: .7 }, { transform: 'scale(4.5)', opacity: 0 }],
      { duration: 800, delay: delay || 0, easing: 'ease-out' });
  };
  var centred = function (frames) { return frames.map(function (k) { return Object.assign({ transformOrigin: '50% 50%' }, k); }); };

  // ── The mark: an X whose strokes meet at a dot ─────────────────────────
  // Each move animates one SVG (two arcs, a ripple ring, the dot) and returns
  // its length in ms. Distances are in the SVG's own 32-unit space.
  var Mark = function (svg) {
    var g = svg.querySelector('.mk'), arcs = svg.querySelectorAll('.arc');
    var dot = svg.querySelector('.dot'), ring = svg.querySelector('.ring');
    var busy = false, plays = 0;

    var along = function (path, from, to, n) {
      var len = path.getTotalLength(), out = [];
      for (var k = 0; k <= n; k++) {
        var p = path.getPointAtLength(len * (from + (to - from) * k / n));
        out.push({ transform: 'translate(' + (p.x - 16).toFixed(2) + 'px,' + (p.y - 16).toFixed(2) + 'px)' });
      }
      return out;
    };
    // Strokes retract, then draw themselves again (a dash moving forward by 2 lengths).
    var redrawArcs = function () {
      arcs.forEach(function (arc, n) {
        arc.animate([
          { strokeDashoffset: 0, easing: 'cubic-bezier(.55,0,.75,.4)' },
          { strokeDashoffset: -1, offset: .3 },
          { strokeDashoffset: -1, offset: .36, easing: 'cubic-bezier(.65,0,.35,1)' },
          { strokeDashoffset: -2 }
        ], { duration: 2000, delay: n * 200 });
      });
    };

    var moves = {
      // The signature: the X redraws itself, then the dot drops back in.
      rebirth: function () {
        redrawArcs();
        dot.animate(dropFrames(16, 'px'), { duration: 1400, delay: 1500, fill: 'backwards' });
        dot.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-4px) scale(.6)', opacity: 0 }],
          { duration: 450, easing: 'cubic-bezier(.5,0,.9,.6)' });
        rippleOn(ring, 1500 + 630);
        return 3100;
      },
      hop: function () {
        dot.animate(hopFrames(7, 'px'), { duration: 750, easing: EASE });
        rippleOn(ring, 600);
        return 1400;
      },
      // Strokes pull apart and snap back together (the fusion)
      fuse: function () {
        [-4, 4].forEach(function (dx, n) {
          arcs[n].animate([
            { transform: 'none', easing: 'cubic-bezier(.5,0,.2,1)' },
            { transform: 'translateX(' + dx + 'px)', offset: .35 },
            { transform: 'translateX(' + dx + 'px)', offset: .5, easing: 'cubic-bezier(.7,0,1,.6)' },
            { transform: 'translateX(' + (-dx * .12) + 'px)', offset: .68 },
            { transform: 'none' }
          ], { duration: 1300 });
        });
        dot.animate(centred([
          { transform: 'none' }, { transform: 'scale(.25)', offset: .35 }, { transform: 'scale(.25)', offset: .62 },
          { transform: 'scale(1.6)', offset: .72 }, { transform: 'none' }
        ]), { duration: 1300 });
        rippleOn(ring, 880);
        return 1800;
      },
      // The dot runs along both strokes and comes home
      trace: function () {
        var a = along(arcs[0], .5, 1, 8).concat(along(arcs[0], 1, 0, 16).slice(1), along(arcs[0], 0, .5, 8).slice(1));
        var b = along(arcs[1], .5, 1, 8).concat(along(arcs[1], 1, 0, 16).slice(1), along(arcs[1], 0, .5, 8).slice(1));
        dot.animate(a.concat(b.slice(1)), { duration: 2600, easing: 'cubic-bezier(.45,0,.55,1)' });
        rippleOn(ring, 2500);
        return 3100;
      },
      // The dot spirals out around the centre and back
      orbit: function () {
        var f = [];
        for (var k = 0; k <= 36; k++) {
          var t = k / 36, r = 6.5 * Math.sin(Math.PI * t), ang = -Math.PI / 2 + 4 * Math.PI * t;
          f.push({ transform: 'translate(' + (r * Math.cos(ang)).toFixed(2) + 'px,' + (r * Math.sin(ang)).toFixed(2) + 'px)' });
        }
        dot.animate(f, { duration: 2000, easing: 'cubic-bezier(.45,0,.55,1)' });
        rippleOn(ring, 1900);
        return 2500;
      },
      // Reduced motion: strokes redraw and the dot fades back in. Nothing bounces or travels.
      soft: function () {
        redrawArcs();
        dot.animate([{ opacity: 1 }, { opacity: 0, offset: .2 }, { opacity: 0, offset: .55 }, { opacity: 1 }],
          { duration: 2600, easing: 'ease-in-out' });
        return 2600;
      }
    };

    return {
      play: function (name) {
        if (busy) return 0;
        busy = true; plays++;
        var d;
        try { d = moves[name](); } catch (err) { busy = false; return 1; } // skip a failing move, keep the loop alive
        svg.setAttribute('data-move', name);
        svg.setAttribute('data-plays', String(plays));
        setTimeout(function () { busy = false; }, d);
        return d;
      },
      busy: function () { return busy; }
    };
  };

  // Plays a list of moves in a loop: move, pause, next move. Only while
  // `when()` is true and the tab is visible, so nothing runs in the background.
  // `opts.order()` returns the current list (it changes with reduced motion).
  var autoplay = function (mark, opts) {
    var i = 0, quietUntil = 0;
    var next = function () {
      var order = opts.order();
      var d = mark.play(order[i % order.length]);
      if (d) i++;
      return d;
    };
    var tick = function () {
      var wait = 700;
      if (!document.hidden && opts.when() && !mark.busy() && Date.now() > quietUntil) {
        var d = next();
        if (d) wait = d + opts.pause();
      }
      setTimeout(tick, wait);
    };
    setTimeout(tick, opts.start);
    return {
      // A hover or tap plays the next move right away (once the intro is
      // over, and never with reduced motion), then the loop carries on.
      poke: function () {
        if (reduced || !opts.ready()) return;
        var d = next();
        if (d) quietUntil = Date.now() + d + opts.pause();
      }
    };
  };

  var heroSvg = document.querySelector('.hero-mark');
  var headSvg = document.querySelector('.brand .mark');
  var heroOnScreen = true, t0 = Date.now();
  var HERO = ['hop', 'rebirth', 'fuse', 'orbit', 'rebirth', 'trace', 'hop', 'rebirth'];
  var SOFT = ['soft'];

  if (heroSvg) {
    var heroLoop = autoplay(Mark(heroSvg), {
      order: function () { return reduced ? SOFT : HERO; },
      start: reduced ? 4200 : 3600,
      pause: function () { return reduced ? 4500 : 2400; },
      when: function () { return heroOnScreen; },
      ready: function () { return Date.now() - t0 > 2800; } // CSS intro: draw + drop
    });
    heroSvg.addEventListener('mouseenter', heroLoop.poke);
    heroSvg.addEventListener('click', heroLoop.poke);
    new IntersectionObserver(function (e) { heroOnScreen = e[e.length - 1].isIntersecting; }, { threshold: 0.4 }).observe(heroSvg);
  }
  // Once the hero has scrolled away, the small header mark takes over.
  if (headSvg) {
    var HEAD = ['rebirth', 'hop', 'rebirth', 'fuse'];
    autoplay(Mark(headSvg), {
      order: function () { return reduced ? SOFT : HEAD; },
      start: 2000,
      pause: function () { return reduced ? 8000 : 5000; },
      when: function () { return !heroOnScreen; },
      ready: function () { return true; }
    });
  }

  // ── Footer: the big wordmark's i-dot hops, then re-drops, on its own ────
  if (big) {
    var bdot = big.querySelector('.dot'), bring = big.querySelector('.ring'), fbusy = false;
    var footMark = {
      play: function (name) {
        if (fbusy) return 0;
        fbusy = true;
        var d;
        if (name === 'drop') {
          bdot.animate(dropFrames(3.2, 'em'), { duration: 1400, delay: 350, fill: 'backwards' });
          bdot.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-.3em) scale(.6)', opacity: 0 }], { duration: 350, easing: 'ease-in' });
          rippleOn(bring, 350 + 630);
          d = 2000;
        } else {
          bdot.animate(hopFrames(.8, 'em'), { duration: 750, easing: EASE });
          rippleOn(bring, 650);
          d = 1450;
        }
        big.setAttribute('data-move', name);
        setTimeout(function () { fbusy = false; }, d);
        return d;
      },
      busy: function () { return fbusy; }
    };
    // Waits for the first CSS drop (when the footer scrolls into view) to finish.
    var footReady = function () { return liveAt && Date.now() - liveAt > 1800; };
    var footLoop = autoplay(footMark, {
      order: function () { return ['hop', 'drop']; },
      start: 1000,
      pause: function () { return 3500; },
      when: function () { return !reduced && bigOnScreen && liveAt && Date.now() - liveAt > 3000; },
      ready: footReady
    });
    big.addEventListener('mouseenter', footLoop.poke);
    big.addEventListener('click', footLoop.poke);
  }
})();
