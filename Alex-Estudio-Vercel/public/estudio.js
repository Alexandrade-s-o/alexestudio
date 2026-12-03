const universe = document.querySelector(".universe");
const stage = document.querySelector(".portal-stage");
const canvas = document.querySelector(".world-3d");
const portalCopy = document.querySelector(".portal-copy");
const runway = document.querySelector(".portal-runway");
const gallery = document.querySelector(".floating-works");
const intro = document.querySelector(".chapter-intro");
const studio = document.querySelector("#estudio");
const contact = document.querySelector("#contacto");
const rail = document.querySelector(".chapter-rail");
const mobileView = window.matchMedia("(max-width: 720px), (pointer: coarse)");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

function interval(value, start, end) {
  return Math.min(1, Math.max(0, (value - start) / (end - start)));
}

function ease(value) {
  return value * value * (3 - 2 * value);
}

const works = Array.from(document.querySelectorAll(".story-project"), (article, index) => {
  const source = article.querySelector(".project-image");
  const image = source.querySelector("img");
  const opener = article.querySelector(".chapter-link");
  const float = document.createElement("button");
  const shadow = document.createElement("span");
  float.type = "button";
  float.tabIndex = -1;
  float.className = "work-float " + article.dataset.scene;
  const preview = image.cloneNode();
  preview.alt = "";
  preview.loading = "lazy";
  preview.decoding = "async";
  float.append(preview);
  float.addEventListener("click", () => openProject(source.dataset.project, image, opener));
  shadow.className = "work-shadow";
  gallery.append(shadow, float);
  return { article, float, shadow, side: index % 2 === 0 ? 1 : -1, position: 26.9 + index * 30 };
});

let layout;
function measureLayout() {
  const height = stage.clientHeight, width = stage.clientWidth;
  const start = window.scrollY + universe.getBoundingClientRect().top;
  const end = universe.offsetHeight;
  const mobile = mobileView.matches;
  const absoluteAnchor = (section, bias = 0.5) => {
    const bounds = section.getBoundingClientRect();
    return (window.scrollY - start) + bounds.top + bounds.height * bias - height * (mobile ? .44 : .5);
  };
  const entryEnd = runway.offsetHeight - height;
  const timeline = [
    [0, 0.1],
    [Math.max(1, entryEnd), 10.4],
    [absoluteAnchor(intro), 15.5],
    ...works.map((work, index) => [absoluteAnchor(work.article), 20.2 + 30 * index]),
    [absoluteAnchor(studio), 108.8],
    [absoluteAnchor(contact), 125.9],
    [end - height, 132]
  ];

  layout = { height, width, start, end, mobile, timeline };
}
function trackAt(offset, timeline) {
  let last = timeline[0];
  for (const next of timeline.slice(1)) {
    if (next[0] <= last[0]) continue;
    if (offset <= next[0]) {
      const t = interval(offset, last[0], next[0]);
      const movement = 0.55 * t + 0.45 * ease(t);
      return last[1] + (next[1] - last[1]) * movement;
    }
    last = next;
  }
  return last[1];
}

function paintWorks(camera, height, width) {
  const mobile = width <= 720;
  for (const [index, work] of works.entries()) {
    const { float, shadow, side, position } = work;
    const relative = position - camera.eye[2];
    // The artwork only emerges once the viewer has crossed its door.
    const entryGate = GATES[index].z;
    const opacity = ease(interval(camera.eye[2], entryGate + 0.35, entryGate + 3.7)) *
      (1 - ease(interval(relative, 12.7, 21))) * ease(interval(relative, 2.5, 5.3));
    float.style.setProperty("--float-alpha", opacity);
    shadow.style.setProperty("--float-alpha", opacity * 0.65);
    float.classList.toggle("is-clickable", opacity > 0.6);
    if (relative <= 2.5 || opacity === 0) continue;
    const sweep = ease(interval(6.4 - relative, 0.5, 3.6));
    const physicalX = side * (mobile ? 0.3 + sweep * 2.2 : Math.min(3.52, width / height * 2.05) + sweep * 2.2);
    const physicalY = (mobile ? 3.23 : 2.65) + Math.sin(camera.eye[2] * 0.65 + index) * 0.17;
    const point = projected([physicalX, physicalY, position], camera);
    const ground = projected([physicalX * 0.92, 0.05, position + 0.65], camera);
    const x = point.x * width * 0.5;
    const y = Math.min(mobile ? -0.10 : 0.015, Math.max(mobile ? -0.22 : -0.1, -point.y * 0.5)) * height;
    const scale = Math.min(mobile ? 1.10 : 1.13, Math.max(0.28, (mobile ? 4.7 : 4.65) * camera.lens / (point.depth * (mobile ? 1.04 : 1.34))));

    float.style.setProperty("--float-x", x + "px");
    float.style.setProperty("--float-y", y + "px");
    float.style.setProperty("--float-scale", scale);
    float.style.setProperty("--float-turn", side * (-10 + (6 - relative) * 1.8) + "deg");
    float.style.setProperty("--float-roll", side * 2.8 + "deg");
    shadow.style.setProperty("--float-x", ground.x * width * 0.5 + "px");
    shadow.style.setProperty("--float-y", -ground.y * height * 0.5 + "px");
    shadow.style.setProperty("--float-scale", scale * 0.8);
  }
}

let renderer;
let frame;
function paint() {
  if (!layout) measureLayout();
  const {height, width, start, end, mobile, timeline} = layout;
  if (!height || !width) return;
  const y = window.scrollY - start;
  if (y < -height || y > end) return;
  const z = trackAt(Math.max(0,y), timeline);
  const camera = cameraAt(z, width / height);
  const stops = [0, 8, 38, 68, 98, 121];
  const active = stops.reduce((chapter, stop, index) => z >= stop ? index : chapter, 0);
  const last = rail.querySelector('[aria-current="location"]');
  const current = rail.children[active];
  if (last !== current) {
    last?.removeAttribute("aria-current");
    current?.setAttribute("aria-current","location");
  }
  stage.style.setProperty("--header-offset", Math.max(0, -y) + "px");
  // Crossfade the sky at each doorway, where geometry naturally masks the change.
  const enter = threshold => ease(interval(z, threshold - .65, threshold + 4.1));
  stage.style.setProperty("--maleza-sky", enter(8) * (1 - enter(38)));
  stage.style.setProperty("--alaska-sky", enter(38) * (1 - enter(68)));
  stage.style.setProperty("--casa-sky", enter(68) * (1 - enter(98)));
  stage.style.setProperty("--sky-shift", (-camera.eye[0] * 36) + "px");
  renderer.render(camera, width, height);
  if (!mobile) paintWorks(camera, height, width);
  stage.style.setProperty("--copy-opacity", 1 - ease(interval(z, 0.37, 2.6)));
  portalCopy.classList.toggle("is-past", z >= 2.6);
  const title = ease(interval(z, 8.7, 10.4)) * (1 - ease(interval(z, 12.0, 15.0)));
  const farewell = ease(interval(z, 123, 129)) * 0.65;
  stage.style.setProperty("--address-opacity", Math.max(title, farewell));
  stage.style.setProperty("--address-y", (1 - Math.max(title, farewell)) * 12 + "px");
}

function queuePaint() {
  if (!renderer || reducedMotion.matches || frame !== undefined) return;
  frame = requestAnimationFrame(() => {
    frame = undefined;
    paint();
  });
}

function configureWorld() {
  if (!reducedMotion.matches && renderer === undefined) {
    try {
      renderer = createWorldRenderer(canvas, mobileView.matches);
    } catch (error) {
      console.warn("Alex Estudio: vista 3D no disponible.", error);
      renderer = null;
    }
  }

  const animated = Boolean(renderer) && !reducedMotion.matches;
  universe.classList.toggle("is-live", animated);
  layout = undefined;
  if (animated) {
    // Paint before the first visible frame, including when restored to a deep scroll position.
    paint();
  } else {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    stage.removeAttribute("style");
    portalCopy.classList.remove("is-past");
  }
}

canvas.addEventListener("webglcontextlost", event => {
  event.preventDefault();
  renderer = null;
  configureWorld();
});
canvas.addEventListener("webglcontextrestored", () => {
  renderer = undefined;
  configureWorld();
});
window.addEventListener("scroll", queuePaint, { passive: true });
function invalidateLayout() {
  layout = undefined;
  queuePaint();
}
window.addEventListener("resize", invalidateLayout, {passive:true});
window.addEventListener("pageshow", invalidateLayout);
mobileView.addEventListener("change", invalidateLayout);
if ("ResizeObserver" in window) {
  const geometryObserver = new ResizeObserver(invalidateLayout);
  geometryObserver.observe(universe);
  geometryObserver.observe(stage);
}
if (document.fonts) document.fonts.ready.then(invalidateLayout);
reducedMotion.addEventListener("change", configureWorld);
configureWorld();

const projects = {
  maleza: { title:"Maleza", alt:"Captura del sitio de Maleza", text:"Experiencia web para un proyecto de hip hop colombiano. La gráfica del sitio y su flor original se incorporan al patio.", link:"https://contra.com/p/OPXPENkE-maleza-or-immersive-website-for-a-colombian-hip-hop-project" },
  alaska: { title:"Alaska", alt:"Portafolio de Alaska", text:"Diseño y desarrollo del portafolio web de Alaska, artista visual. Las pinturas de la galería son retratos al óleo de Alaska.", link:"https://www.instagram.com/alaska.vcv/" },
  "casa-azul": { title:"Casa Azul", alt:"Captura del sitio de Casa Azul", text:"Web para una residencia artística y laboratorio de memoria. Los planos del patio son una interpretación gráfica para este recorrido, no planos del inmueble.", link:"https://casa-azul-nine.vercel.app/" }
};

const dialog = document.querySelector("#project-view");
const projectMedia = document.querySelector("#project-media");

let activeProjectButton;
function openProject(key, image, opener) {
  const project = projects[key];
  document.querySelector("#project-title").textContent = project.title;
  document.querySelector("#project-text").textContent = project.text;
  projectMedia.src = image.src;
  projectMedia.alt = project.alt;
  const endpoint = document.querySelector("#project-site");
  endpoint.href = project.link;
  endpoint.textContent = key === "alaska" ? "Ver a Alaska, la artista" : "Abrir el proyecto";
  activeProjectButton = opener;
  dialog.showModal();
}

document.querySelectorAll("[data-project]").forEach(button => {
  button.addEventListener("click", () => {
    const image = button.closest("article").querySelector(".project-image img");
    openProject(button.dataset.project, image, button);
  });
});
dialog.addEventListener("close", () => activeProjectButton?.focus({ preventScroll: true }));

document.querySelector("#brief").addEventListener("submit", event => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const idea = String(data.get("idea")).trim();
  const status = document.querySelector("#brief-status");
  if (!idea) {
    status.textContent = "Escribe unas palabras sobre tu idea.";
    document.querySelector("#idea").focus();
    return;
  }

  const text = ["Brief de proyecto — Alex Estudio", "", "Tipo de proyecto", data.get("tipo"), "", "Idea", idea].join("\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  link.download = "brief-alex-estudio.txt";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  status.textContent = "Tu brief está listo para compartir.";
});
