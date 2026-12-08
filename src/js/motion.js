import { createElement } from "./dom.js";

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

// Play once after checkout. Reloading a saved result stays quiet.
export function celebrate(screen) {
  if (reducedMotion.matches) return;
  const mark = screen.querySelector(".summary-mark");
  const reveal = { delay: 280, fill: "backwards", easing: "ease-out" };
  mark.animate([
    { opacity: 0, transform: "scale(.4)" },
    { opacity: 1, transform: "scale(1.16)", offset: .46 },
    { transform: "scale(.96)", offset: .73 },
    { transform: "scale(1)" },
  ], { ...reveal, duration: 460 });
  mark.querySelector("path").animate([
    { strokeDasharray: "1", strokeDashoffset: "1" },
    { strokeDasharray: "1", strokeDashoffset: "0" },
  ], { ...reveal, delay: 390, duration: 240 });

  for (const [i, node] of [screen.querySelector("h1"), screen.querySelector(".summary-card")].entries()) {
    node.animate([
      { opacity: 0, transform: "translateY(12px)" },
      { opacity: 1, transform: "translateY(0)" },
    ], { ...reveal, delay: 440 + i * 75, duration: 320 });
  }

  // Two short fans leave the title and result values unobstructed.
  const colors = ["#f34461", "#ffba45", "#ff829c", "#24b995"];
  for (let i = 0; i < 20; i++) {
    const bit = createElement("i", "summary-confetti");
    const side = i % 2 ? 1 : -1;
    const angle = ((i >> 1) * 13 - 92) * Math.PI / 180;
    const distance = 77 + (i * 37 % 55);
    const x = side * Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance;
    const spin = side * (130 + i * 23);
    bit.style.background = colors[(i * 3 + Math.floor(i / 4)) % colors.length];
    if (i % 3 === 0) Object.assign(bit.style, { height: "6px", borderRadius: "50%" });
    mark.append(bit);
    const flight = bit.animate([
      { opacity: 0, transform: `translate(${side * 22}px,-6px) scale(.3)` },
      { opacity: 1, transform: `translate(${x * .74}px,${y * .78 - 13}px) rotate(${spin * .45}deg)`, offset: .32 },
      { opacity: .95, transform: `translate(${x}px,${y}px) rotate(${spin}deg)`, offset: .63 },
      { opacity: 0, transform: `translate(${x * 1.12}px,${y + 40}px) rotate(${spin * 1.5}deg) scale(.45)` },
    ], { delay: 495 + i % 4 * 13, duration: 510 + i % 5 * 36, fill: "both" });
    flight.onfinish = () => bit.remove();
  }
}

export function pulse(element) {
  if (!element || reducedMotion.matches) return;
  element.animate([
    { transform: "scale(.91)" }, { transform: "scale(1.035)", offset: .62 },
    { transform: "scale(1)" },
  ], { duration: 210, easing: "ease-out" });
}

export const isSheet = name => name === "product" || name === "basket";
let activeTransition = null;

export function stopTransition() {
  if (!activeTransition) return null;
  const { animations, outgoing, panel, backdrop, dimmer } = activeTransition;
  // A second tap can reverse a sheet before it has settled.
  const interrupted = panel ? {
    y: new DOMMatrix(getComputedStyle(panel).transform).m42 / panel.offsetHeight,
    opacity: Number(getComputedStyle(dimmer).opacity),
  } : null;
  activeTransition = null;
  animations.forEach(animation => animation.cancel());
  outgoing.remove();
  dimmer?.remove();
  panel?.classList.remove("sheet-front");
  backdrop.classList.remove("sheet-back");
  return interrupted;
}

export function transition(previous, next, from, to, interrupted) {
  if (reducedMotion.matches || from === to) return;
  const modal = isSheet(from) || isSheet(to);
  const closing = modal ? isSheet(from) : from === "category" && to === "catalog";
  const [front, back] = closing ? [previous, next] : [next, previous];
  previous.inert = true;
  previous.setAttribute("aria-hidden", "true");
  Object.assign(previous.style, { position: "absolute", inset: "0", zIndex: closing ? 2 : -1 });
  const app = next.parentElement;
  app.append(previous);

  const animations = [];
  let dimmer;
  if (modal) {
    const start = interrupted?.y ?? (closing ? 0 : 1);
    const end = closing ? 1 : 0;
    const opacity = interrupted?.opacity ?? (1 - start);
    const timing = {
      duration: (closing ? 350 : 410) * Math.max(.35, Math.abs(end - start)),
      easing: closing ? "cubic-bezier(.27,.12,.28,1)" : "cubic-bezier(.2,.8,.2,1)",
      fill: "both",
    };
    const restingRadius = parseFloat(getComputedStyle(front.firstElementChild).borderTopLeftRadius);
    const radius = y => Math.max(restingRadius, Math.min(28, y * 280));
    const position = y => ({
      transform: `translateY(${y * 100}%)`,
      clipPath: `inset(0 round ${radius(y)}px ${radius(y)}px 0 0)`,
    });
    previous.style.removeProperty("z-index");
    front.classList.add("sheet-front");
    back.classList.add("sheet-back");
    dimmer = createElement("div", "sheet-dimmer");
    dimmer.setAttribute("aria-hidden", "true");
    app.append(dimmer);
    const target = closing ? 0 : 1;
    animations.push(
      front.animate([position(start), position(end)], timing),
      dimmer.animate([
        { opacity },
        { offset: .55, opacity: opacity + (target - opacity) * (closing ? .30 : .80) },
        { opacity: target },
      ], timing),
    );
  } else {
    const timing = { duration: 290, easing: "cubic-bezier(.22,.72,.16,1)",
      direction: closing ? "reverse" : "normal", fill: "both" };
    animations.push(
      front.animate([{ transform: "translateX(100%)" }, { transform: "none" }], timing),
      back.animate([{ transform: "none" }, { transform: "translateX(-22%)" }], timing),
    );
  }
  activeTransition = { animations, outgoing: previous, panel: modal ? front : null, backdrop: back, dimmer };
  animations[0].onfinish = () => {
    if (activeTransition?.animations === animations) stopTransition();
  };
}
