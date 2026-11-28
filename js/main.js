(function () {
  var html = document.documentElement;

  /* ---- idioma ---- */
  var toggle = document.getElementById("langToggle");
  var saved = null;
  try { saved = localStorage.getItem("lang"); } catch (e) {}
  if (saved === "en" || saved === "es") setLang(saved);

  if (toggle) {
    toggle.addEventListener("click", function () {
      setLang(html.getAttribute("data-lang") === "es" ? "en" : "es");
    });
  }

  function setLang(lang) {
    html.setAttribute("data-lang", lang);
    html.setAttribute("lang", lang);
    try { localStorage.setItem("lang", lang); } catch (e) {}
  }

  /* ---- aparición al hacer scroll ---- */
  var observer = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );
  document.querySelectorAll(".reveal").forEach(function (el) {
    observer.observe(el);
  });

  /* ---- el lápiz que dibuja el horizonte ----
     No lleva animación propia: cada fotograma lee cuánto trazo va dibujado
     (el stroke-dashoffset que anima el CSS) y se planta en ese punto exacto.
     Así la punta y la línea nunca se despegan, pase lo que pase con los
     tiempos. */
  var horizonte = document.getElementById("horizonPath");
  var lapiz = document.getElementById("heroPencil");
  var quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (horizonte && lapiz && horizonte.getTotalLength && !quieto) {
    var largo = horizonte.getTotalLength();
    var inclina = 0;
    var arranque = 0;

    var seguir = function (ahora) {
      if (!arranque) arranque = ahora;

      var falta = parseFloat(getComputedStyle(horizonte).strokeDashoffset);
      var avance = isNaN(falta) ? 0 : 1 - falta;

      if (avance > 0 && avance < 1) {
        var l = avance * largo;
        var punta = horizonte.getPointAtLength(l);
        var atras = horizonte.getPointAtLength(Math.max(0, l - 5));
        var adelante = horizonte.getPointAtLength(Math.min(largo, l + 5));

        /* la mano no gira con cada cerro: la pendiente sólo la inclina un
           poco, y el cambio se suaviza para que no salte en las cumbres */
        var pendiente = Math.atan2(adelante.y - atras.y, adelante.x - atras.x) * 180 / Math.PI;
        var meta = Math.max(-14, Math.min(14, pendiente * 0.25));
        inclina += (meta - inclina) * 0.15;

        lapiz.setAttribute(
          "transform",
          "translate(" + punta.x.toFixed(2) + "," + punta.y.toFixed(2) + ") " +
          "rotate(" + inclina.toFixed(2) + ")"
        );
        lapiz.classList.add("is-drawing");
      }

      /* el tope de 8s es sólo un seguro: si algo impide que la línea termine,
         el lápiz se retira igual en vez de quedar dando vueltas */
      if (avance < 1 && ahora - arranque < 8000) {
        requestAnimationFrame(seguir);
      } else {
        lapiz.classList.remove("is-drawing");
      }
    };

    requestAnimationFrame(seguir);
  }

  /* ---- proyectos: la imagen principal abre y cierra ---- */
  function closeProject(project) {
    project.classList.remove("is-open");
    project.querySelector(".box-hero").setAttribute("aria-expanded", "false");
    /* si quedó desplazada, vuelve al inicio para que la portada calce */
    project.querySelector(".strip").scrollLeft = 0;
  }

  function toggleProject(project) {
    var wasOpen = project.classList.contains("is-open");

    document.querySelectorAll(".project.is-open").forEach(closeProject);

    if (wasOpen) return;

    project.classList.add("is-open");
    project.querySelector(".box-hero").setAttribute("aria-expanded", "true");

    /* al cerrarse otro proyecto la página se corre, así que reencuadramos */
    requestAnimationFrame(function () {
      var nav = document.querySelector(".nav");
      var offset = (nav ? nav.offsetHeight : 0) + 20;
      var top = project.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top: top, behavior: "smooth" });
    });
  }

  document.querySelectorAll(".project").forEach(function (project) {
    project.querySelector(".box-hero").addEventListener("click", function () {
      toggleProject(project);
    });
    /* el nombre y la ficha también abren, no sólo la imagen */
    project.querySelector(".box-meta").addEventListener("click", function () {
      toggleProject(project);
    });
  });

  /* ---- conjuntos que se hojean sin salir de la tira ---- */
  document.querySelectorAll(".box-set").forEach(function (caja) {
    var fotos = caja.querySelectorAll(".set-frame img");
    var cuenta = caja.querySelector(".set-count");
    var pie = caja.querySelector(".set-cap");
    var total = fotos.length;
    var i = 0;

    function mostrar(n) {
      i = (n + total) % total;
      fotos.forEach(function (f, k) { f.classList.toggle("is-on", k === i); });
      if (cuenta) cuenta.textContent = ("0" + (i + 1)).slice(-2) + " / " + ("0" + total).slice(-2);
      if (pie) {
        pie.querySelectorAll("span").forEach(function (s, k) {
          s.hidden = Math.floor(k / 2) !== i;
        });
      }
    }

    /* un clic en la imagen avanza; las flechas permiten volver */
    caja.querySelector(".set-frame").addEventListener("click", function () { mostrar(i + 1); });
    var prev = caja.querySelector(".set-prev");
    var next = caja.querySelector(".set-next");
    if (prev) prev.addEventListener("click", function (e) { e.stopPropagation(); mostrar(i - 1); });
    if (next) next.addEventListener("click", function (e) { e.stopPropagation(); mostrar(i + 1); });

    mostrar(0);
  });

  /* ---- tiras horizontales: arrastrar, soltar e ir con la rueda ---- */
  document.querySelectorAll(".strip").forEach(function (strip) {
    var proyecto = strip.closest(".project");
    var activo = false, xInicio = 0, scrollInicio = 0, movido = 0;
    var ultimoX = 0, ultimoT = 0, velocidad = 0, inercia = null;

    /* las imágenes no deben arrastrarse solas: es lo que dejaba la tira
       pegada a mitad de gesto */
    strip.querySelectorAll("img").forEach(function (img) { img.draggable = false; });
    strip.addEventListener("dragstart", function (e) { e.preventDefault(); });

    function abierta() { return proyecto.classList.contains("is-open"); }
    function tope() { return strip.scrollWidth - strip.clientWidth; }
    function frenar() {
      if (inercia) { cancelAnimationFrame(inercia); inercia = null; }
    }

    strip.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "touch" || e.button !== 0 || !abierta()) return;
      frenar();
      activo = true;
      movido = 0;
      velocidad = 0;
      xInicio = ultimoX = e.clientX;
      ultimoT = e.timeStamp;
      scrollInicio = strip.scrollLeft;
    });

    strip.addEventListener("pointermove", function (e) {
      if (!activo) return;
      var dx = e.clientX - xInicio;
      if (Math.abs(dx) > 3) {
        if (!movido) {
          strip.classList.add("is-dragging");
          /* el puntero se toma recién aquí, cuando ya se sabe que esto es un
             arrastre y no un clic: tomarlo antes hace que el navegador mande
             también el clic a la tira y los conjuntos dejan de hojearse */
          try { strip.setPointerCapture(e.pointerId); } catch (err) {}
        }
        movido = Math.abs(dx);
      }
      var dt = e.timeStamp - ultimoT;
      if (dt > 0) {
        /* px por milisegundo, suavizado para que un tirón al final no
           mande la tira al otro extremo */
        velocidad = velocidad * 0.7 + ((e.clientX - ultimoX) / dt) * 0.3;
        ultimoX = e.clientX;
        ultimoT = e.timeStamp;
      }
      strip.scrollLeft = scrollInicio - dx;
    });

    function soltar(e) {
      if (!activo) return;
      activo = false;
      strip.classList.remove("is-dragging");
      if (e && e.pointerId !== undefined && strip.hasPointerCapture(e.pointerId)) {
        strip.releasePointerCapture(e.pointerId);
      }
      /* el aviso de "venía arrastrando" dura sólo hasta el clic que sigue.
         Si ese clic nunca llega, igual se borra: si no, la tira se queda
         comiéndose todos los clics siguientes */
      setTimeout(function () { movido = 0; }, 0);

      if (quieto || Math.abs(velocidad) < 0.08) return;

      /* al soltar la tira sigue sola un momento y se va frenando. El tope
         y el roce están puestos para que un tirón fuerte corra como medio
         ancho de pantalla, no media tira */
      var v = Math.max(-2.5, Math.min(2.5, velocidad)) * 16;
      var paso = function () {
        strip.scrollLeft -= v;
        v *= 0.92;
        var x = strip.scrollLeft;
        if (Math.abs(v) > 0.4 && x > 0 && x < tope() - 1) {
          inercia = requestAnimationFrame(paso);
        } else {
          inercia = null;
        }
      };
      inercia = requestAnimationFrame(paso);
    }

    strip.addEventListener("pointerup", soltar);
    strip.addEventListener("pointercancel", soltar);
    /* si el navegador suelta el puntero por su cuenta, o el dedo se levanta
       fuera de la tira, el arrastre tiene que terminar igual */
    strip.addEventListener("lostpointercapture", soltar);
    window.addEventListener("pointerup", soltar);
    window.addEventListener("blur", function () { soltar(null); });

    /* Sólo el gesto horizontal del trackpad corre la tira. La rueda vertical
       se deja pasar siempre, para poder seguir bajando por la página aunque
       el cursor esté encima de una tira larga. Para el mouse quedan el
       arrastre y shift+rueda, que el navegador ya manda de lado. */
    strip.addEventListener("wheel", function (e) {
      if (!abierta()) return;
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      var x = strip.scrollLeft;
      if ((e.deltaX < 0 && x <= 0) || (e.deltaX > 0 && x >= tope() - 1)) return;
      frenar();
      strip.scrollLeft = x + e.deltaX;
      e.preventDefault();
    }, { passive: false });

    /* si venia de arrastrar, el clic no debe activar nada de adentro */
    strip.addEventListener("click", function (e) {
      if (movido > 3) {
        e.preventDefault();
        e.stopPropagation();
        movido = 0;
      }
    }, true);
  });
})();
