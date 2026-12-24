/* Auftritt auf der Startseite: Vorhang auf → Schild fällt → kleiner Vorhang auf → Konfetti → Winken.
   Klappt etwas nicht (langsames Netz, Autoplay gesperrt), erscheint sofort das fertige Bild. */
(function () {
  "use strict";
  var html = document.documentElement, b = document.getElementById("buehne");
  if (!b) return;
  var voll = html.classList.contains("auftritt"), kurz = html.classList.contains("auftritt-kurz");
  if (!voll && !kurz) return;

  var vorhang = b.querySelector(".buehne-vorhang"), auf = b.querySelector(".schild-auf"),
      winken = b.querySelector(".schild-winken"), knopf = b.querySelector(".buehne-pause"),
      handy = matchMedia("(max-width: 759px)").matches, angehalten = false, sichtbar = true, fertig = false;

  function laden(v, quelle) { v.src = quelle; v.muted = true; v.preload = "auto"; v.load(); }
  function bereit(v, ms) {   // wartet, bis das Video ohne Stocken abspielbar ist
    return new Promise(function (ja, nein) {
      if (v.readyState >= 3) return ja();
      var t = setTimeout(function () { nein(new Error("dauert zu lange")); }, ms);
      v.addEventListener("canplay", function () { clearTimeout(t); ja(); }, { once: true });
      v.addEventListener("error", function () { clearTimeout(t); nein(new Error("Ladefehler")); }, { once: true });
      setTimeout(function () {   // iPhones laden Videos oft erst, wenn sie abgespielt werden → kurz anspielen und zurückspulen
        if (v.readyState >= 3) return;
        var p = v.play();
        if (p) p.then(function () { if (v.wirdGezeigt) return; v.pause(); v.currentTime = 0; clearTimeout(t); ja(); }, function (e) { if (e.name === "NotAllowedError") { clearTimeout(t); nein(e); } });
      }, 1200);
    });
  }
  function zeigen(v) {   // erst einblenden, wenn wirklich ein Bild da ist – sonst blitzt es
    return new Promise(function (ja, nein) {
      var aus = false, t = setTimeout(function () { aus = true; nein(new Error("kein Bild")); }, 3000);   // nie hängen bleiben
      function da() { if (aus) return; aus = true; clearTimeout(t); v.classList.add("laeuft"); ja(); }
      v.wirdGezeigt = true;   // ab hier darf das Anspielen aus bereit() nicht mehr anhalten
      if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(da);   // genau beim ersten Bild, sonst fehlt der Anfang des Clips
      var genug = v.requestVideoFrameCallback ? .4 : 0;   // meldet der Browser kein Bild, obwohl das Video läuft, trotzdem weiter
      (function pruefen() { if (aus) return; if (v.currentTime > genug) da(); else setTimeout(pruefen, 15); })();
      var p = v.play(); if (p) p.catch(function (e) { aus = true; clearTimeout(t); nein(e); });
    });
  }
  function warten(ms) { return new Promise(function (ja) { setTimeout(ja, ms); }); }
  function ende(v) { return new Promise(function (ja) { if (v.ended) return ja(); v.addEventListener("ended", ja, { once: true }); }); }

  /* Kleiner Vorhang im Logo: Tempo hier einstellen (1 = Originaltempo des Clips) */
  var TEMPO_VORHANG = 2.6, TEMPO_FIGUREN = 1.4, FIGUREN_AB = 1.85;   // FIGUREN_AB = Sekunde im Clip, ab der die Figuren auftauchen
  function figurenDa() {
    return new Promise(function (ja) {
      var t = setInterval(function () {
        if (auf.currentTime < FIGUREN_AB && !auf.ended) return;
        clearInterval(t); auf.playbackRate = TEMPO_FIGUREN; ja();
      }, 30);
    });
  }

  function fertigesBild() { html.classList.remove("auftritt"); vorhang.classList.remove("laeuft"); auf.classList.remove("laeuft"); }

  function winkenStarten() {
    return bereit(winken, 15000).then(function () { return zeigen(winken); }).then(function () {
      fertig = true; knopf.hidden = false;
      steuern();
      setTimeout(function () { auf.classList.remove("laeuft"); }, 120);
    });
  }
  function steuern() {
    if (!fertig) return;
    if (sichtbar && !angehalten && !document.hidden) { var p = winken.play(); if (p) p.catch(function () {}); }
    else winken.pause();
  }
  knopf.addEventListener("click", function () {
    angehalten = !angehalten;
    knopf.textContent = angehalten ? "Animation abspielen" : "Animation anhalten";
    steuern();
  });
  document.addEventListener("visibilitychange", steuern);
  if ("IntersectionObserver" in window) new IntersectionObserver(function (e) { sichtbar = e[0].isIntersecting; steuern(); }).observe(b);

  /* Im Hintergrund geöffneter Tab: Browser laden und spielen dort keine Videos → erst beginnen, wenn die Seite zu sehen ist */
  if (document.hidden) document.addEventListener("visibilitychange", function warte() {
    if (document.hidden) return;
    document.removeEventListener("visibilitychange", warte); beginnen();
  });
  else beginnen();

  function beginnen() {
    laden(winken, winken.dataset.quelle);
    if (kurz) { winkenStarten().catch(function () {}); return; }

    laden(vorhang, vorhang.dataset.quelle + (handy ? "hoch" : "quer") + ".mp4");
    laden(auf, auf.dataset.quelle);
    Promise.all([bereit(vorhang, 6000), bereit(auf, 6000)])
      .then(function () { return zeigen(vorhang); })
      .then(function () { b.classList.add("vorhang-weg"); return warten(1500); })
      .then(function () { b.classList.add("faellt"); return warten(1350); })
      .then(function () { auf.playbackRate = TEMPO_VORHANG; return zeigen(auf); })
      .then(function () { b.classList.add("logo-auf"); return figurenDa(); })
      .then(function () { konfetti(); return ende(auf); })
      .then(winkenStarten)
      .catch(function () { if (!fertig) { fertigesBild(); winkenStarten().catch(function () {}); } });
  }

  /* Konfetti und Sterne in den Logofarben, einmalig, etwa 4 Sekunden */
  function konfetti() {
    var c = b.querySelector(".konfetti"), x = c.getContext("2d"), d = Math.min(window.devicePixelRatio || 1, 2),
        w = b.clientWidth, h = b.clientHeight, farben = ["#f4b63f", "#e23b32", "#5aa544", "#2f9fb8", "#e86fa6", "#f08a24", "#ffffff"],
        teile = [], n = handy ? 70 : 130, start = null, letzte;
    c.width = w * d; c.height = h * d; x.scale(d, d);
    for (var i = 0; i < n; i++) {
      var links = i % 2 === 0, winkel = (links ? -62 : -118) * Math.PI / 180 + (Math.random() - .5) * .75, kraft = h * (.95 + Math.random() * .75);
      teile.push({ x: links ? w * .12 : w * .88, y: h * .8, vx: Math.cos(winkel) * kraft * .75, vy: Math.sin(winkel) * kraft,
        g: 4 + Math.random() * 5, dreh: Math.random() * 6, vd: (Math.random() - .5) * 9, f: farben[i % farben.length], art: i % 4 });
    }
    function stern(r) { x.beginPath(); for (var k = 0; k < 10; k++) { var q = k % 2 ? r * .45 : r, a = k * Math.PI / 5 - Math.PI / 2; x.lineTo(Math.cos(a) * q, Math.sin(a) * q); } x.fill(); }
    function bild(t) {
      if (start === null) { start = letzte = t; }
      var s = Math.min((t - letzte) / 1000, .04), alt = (t - start) / 1000; letzte = t;
      x.clearRect(0, 0, w, h);
      if (alt > 4.2) return;
      x.globalAlpha = alt > 3.2 ? Math.max(0, 4.2 - alt) : 1;
      teile.forEach(function (p) {
        p.vy += h * 1.15 * s; p.vx *= 1 - .9 * s; if (p.vy > h * .32) p.vy = h * .32;
        p.x += (p.vx + Math.sin(alt * 3 + p.dreh) * 14) * s; p.y += p.vy * s; p.dreh += p.vd * s;
        x.save(); x.translate(p.x, p.y); x.rotate(p.dreh); x.fillStyle = p.art === 0 ? "#f4b63f" : p.f;
        if (p.art === 0) stern(p.g * 1.5);
        else if (p.art === 1) { x.beginPath(); x.arc(0, 0, p.g * .6, 0, 7); x.fill(); }
        else x.fillRect(-p.g * .8, -p.g * .4, p.g * 1.6, p.g * .8 * (.4 + .6 * Math.abs(Math.cos(p.dreh * 2))));
        x.restore();
      });
      requestAnimationFrame(bild);
    }
    requestAnimationFrame(bild);
  }
})();

/* Stück-Kacheln auf der Startseite: fliegen beim Herunterscrollen einmal herein (Aussehen in style.css, „Kacheln fliegen“).
   Ohne Skript, bei „Bewegung reduzieren“ oder in alten Browsern stehen sie einfach da. */
(function () {
  "use strict";
  var liste = document.querySelector(".stuecke-drei"), html = document.documentElement;
  if (!liste || !("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var karten = [].slice.call(liste.children), unterwegs = 0,
      faecher = matchMedia("(min-width: 700px)").matches;   // nebeneinander: alle zusammen als Fächer, sonst jede Kachel für sich

  function start(k) {
    if (!k.classList.contains("wartet")) return;
    k.classList.remove("wartet"); k.classList.add("fliegt");
    unterwegs++; html.classList.add("kacheln-fliegen");
    var fertig = function () {
      if (!k.classList.contains("fliegt")) return;
      k.classList.remove("fliegt");
      if (--unterwegs === 0) html.classList.remove("kacheln-fliegen");
    };
    k.addEventListener("animationend", function (e) { if (e.target === k) fertig(); });
    setTimeout(fertig, 3000);
  }
  function alle() { karten.forEach(start); }

  /* Erst losfliegen, wenn die Fotos da sind (höchstens 2,5 Sekunden warten) */
  function fotos(ks) {
    return Promise.all(ks.map(function (k) {
      var i = k.querySelector("img"); if (!i) return;
      i.loading = "eager";
      return i.decode ? i.decode().catch(function () {}) : null;
    }));
  }
  function startMitFoto(ks) {
    var los = function () { ks.forEach(start); };
    setTimeout(los, 2500); fotos(ks).then(los);
  }
  if (document.readyState === "complete") fotos(karten); else window.addEventListener("load", function () { fotos(karten); });

  var io = new IntersectionObserver(function (e) {
    e.forEach(function (x) {
      if (!x.isIntersecting) return;
      io.unobserve(x.target);
      startMitFoto(faecher ? karten : [x.target]);
    });
  }, { threshold: faecher ? .4 : .25 });
  karten.forEach(function (k) { k.classList.add("wartet"); if (!faecher) io.observe(k); });
  if (faecher) io.observe(liste);
  liste.addEventListener("focusin", alle);   // Bedienung mit der Tastatur: nichts Unsichtbares anspringen
})();
