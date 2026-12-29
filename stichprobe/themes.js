// Designs: jedes hat eigene Zeichnungen für die vier Farben und die zwei Sonderkarten.
// Alle Bilder sind für dieses Spiel gezeichnet (SVG, 24 × 24).
export const svg = (d, cls = "") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const big = (d) => `<g transform="scale(.5)" stroke="none">${d}</g>`;
const star = (x, y, r, fill = "#ffe08a") =>
  `<path fill="${fill}" stroke="none" d="M${x} ${y - r}l${r * 0.28} ${r * 0.72} ${r * 0.72} ${r * 0.28}-${r * 0.72} ${r * 0.28}-${r * 0.28} ${r * 0.72}-${r * 0.28}-${r * 0.72}-${r * 0.72}-${r * 0.28} ${r * 0.72}-${r * 0.28}z"/>`;

// ── Konzertsaal ─────────────────────────────────────────────────────────
const VIOLIN = '<g transform="rotate(38 12 12)"><path fill="currentColor" stroke-width="1.200" d="M10.500 9C8 9 7 10.200 7.200 11.800l1.300.9c.7 1 .7 1.900 0 2.900l-1.800 1c-.7 3 1 5.200 3.800 5.200s4.500-2.200 3.800-5.200l-1.800-1c-.7-1-.7-1.900 0-2.900l1.300-.9C14 10.200 13 9 10.500 9z"/><path d="M10.500 9V1.500M8.800 2.800h3.400"/><path stroke-width="1.500" d="M18.500 1.500v20M18.500 3c1.800 1 1.800 16 0 17"/></g>';
const HORN = '<circle cx="9.500" cy="10" r="6"/><circle cx="9.500" cy="10" r="2.300"/><path d="M5 5.800 2.500 2M13.200 14.700c1.700 1.700 2.300 3.800 1.900 7l7.100-7.100c-3.200.4-5.300-.2-7-1.900" fill="currentColor"/>';
const CLARINET = '<g transform="rotate(35 12 12)"><path d="M10.800 1.500h2.400v14.500l2.300 5.500h-7l2.300-5.500z"/><path d="M13.200 6h2.300M13.200 9h2.300M13.200 12h2.300M8.500 15h2.300"/></g>';
const DRUM = '<ellipse cx="12" cy="10" rx="8.500" ry="3"/><path d="M3.500 10v7.500c0 1.700 3.800 3 8.500 3s8.500-1.300 8.500-3V10M3.500 17l4-4.500 4.500 8 4.500-8 4 4.500M4 2l6 6M20 2l-6 6"/>';
const BATON = '<path d="M7.500 16.500 21 3"/><circle cx="5.700" cy="18.300" r="2.900" fill="currentColor"/><path d="M12.500 20.500c4.500-.6 7.500-3.600 8-8" stroke-width="1.400"/>';
const REST = '<path fill="currentColor" stroke-width=".8" d="M9.500 2 15 9c-2 1.800-1.800 3.500 1.200 7-3.700-1.400-5.400.8-2.700 5.500-5.400-3-5-6.800-1-7.200L8.500 9.500c2.500-2 2.900-4.500 1-7.500z"/>';

// ── Zwergenzauber ───────────────────────────────────────────────────────
const SKIN = "#f4c49a", NOSE = "#e08d68";
function gnome({ hat, beard, coat, prop, asleep = false }) {
  const eyes = asleep
    ? '<path d="M18.500 23.500q1.700 1.600 3.400 0M26.100 23.500q1.700 1.600 3.400 0" fill="none" stroke="#2b1a14" stroke-width="1.200" stroke-linecap="round"/>'
    : '<circle cx="20.300" cy="22.800" r="1.350" fill="#2b1a14"/><circle cx="27.700" cy="22.800" r="1.350" fill="#2b1a14"/>';
  return big(`<path fill="${coat}" d="M9 48c0-11 5.500-17 15-17s15 6 15 17z"/><path fill="#5b3420" d="M10 43h28v3H10z"/><path fill="#f6d26b" d="M21 42h6v5h-6z"/>
  <ellipse cx="24" cy="23.500" rx="9.500" ry="7.500" fill="${SKIN}"/>${beard}${eyes}<ellipse cx="24" cy="26.200" rx="3.100" ry="2.500" fill="${NOSE}"/>${hat}${prop}`);
}
const FIRE_G = gnome({
  coat: "#7c1d12",
  beard: '<path fill="#ff9a2e" d="M14 25c1 4 0 7 2 9 0 3 2 4 3 5 0 3 3 4 5 7 2-3 5-4 5-7 1-1 3-2 3-5 2-2 1-5 2-9-3 4-6 4.500-10 4.500S17 29 14 25z"/><path fill="#ffd05a" d="M19 32c1 3 3 4 5 8 2-4 4-5 5-8-3 1.500-7 1.500-10 0z"/>',
  hat: '<path fill="#ffb03a" d="M12.500 19.500C13 10 19 9 17 1c6 2 7 5 6.500 8 2-1 2.500-3 2-5 6 4 9.500 9 10 15.500-7-3-16-3-23 0z"/><path fill="#7c1d12" d="M12 20.500c7-3.500 17-3.500 24 0l-.5-3.500c-7-3-16-3-23 0z"/>',
  prop: '<path fill="#8a5a34" d="M39 26h2.500v20H39z"/><path fill="#d9dde2" d="M34.500 21h11.500v7H34.500z"/>',
});
const STAR_G = gnome({
  coat: "#7a4a06",
  beard: '<path fill="#fff6dd" d="M14 25c-1 8 3 17 10 21 7-4 11-13 10-21-2 4-6 4.500-10 4.500S16 29 14 25z"/><path d="M20 34c.5 3 1.500 5 3 7M28 34c-.5 3-1.500 5-3 7" stroke="#e4d2a4" stroke-width="1.200" fill="none"/>',
  hat: '<path fill="#3a2a78" d="M12 19.500C17 14 20 8 27 0c-.5 4 6 10 9 19.500-7-3-17-3-24 0z"/><path fill="#ffe08a" d="M10.500 20.800c8-3.800 19-3.800 27 0l-1-3.300c-7.500-3-17.500-3-25 0z"/>' + star(24.500, 11, 3.500),
  prop: '<path stroke="#6b3f1c" stroke-width="2" stroke-linecap="round" d="M37 44 42 27"/>' + star(42.500, 23.500, 5, "#fff3b8"),
});
const SHROOM_G = gnome({
  coat: "#24512f",
  beard: '<path fill="#8a5b3a" d="M13.500 25c-3 6-1 9 1 10-1 4 3 5 4 5 1 3 3 4 5.500 4s4.500-1 5.500-4c1 0 5-1 4-5 2-1 4-4 1-10-2 4-6 4.500-10.500 4.500S15.500 29 13.500 25z"/><path fill="#c9e26a" d="M18 36l1.500-2 1.500 2-1.500 2zM27 38l1.500-2 1.500 2-1.500 2z"/>',
  hat: '<path fill="#d5402b" d="M7 20C7 9 14 2.500 24 2.500S41 9 41 20c-10-4-24-4-34 0z"/><path fill="#fff4e2" d="M7 20c10-4 24-4 34 0-10-1.500-24-1.500-34 0z"/><circle cx="17" cy="11.500" r="2.700" fill="#fff4e2"/><circle cx="26" cy="7.500" r="2.200" fill="#fff4e2"/><circle cx="32.500" cy="13.500" r="2.600" fill="#fff4e2"/>',
  prop: '<path d="M41 31v-4" stroke="#40260f" stroke-width="1.500"/><path fill="#40260f" d="M37 31h8v2h-8zM37 41h8v2h-8z"/><path fill="#ffe27a" d="M38 33h6v8h-6z"/>',
});
const ICE_G = gnome({
  coat: "#133a75",
  beard: '<path fill="#e8f6ff" d="M14 25l-1 9 3 4 1-2 2.500 7 1.500-3 3 7 3-7 1.500 3 2.500-7 1 2 3-4-1-9c-2 4-6 4.500-10 4.500S16 29 14 25z"/><path fill="#a9d8f5" d="M19 33l1.500 6 1.500-5zM26 34l1.500 5 1.500-6z"/>',
  hat: '<path fill="#8fd0f5" d="M12.500 18C13 9 17 5 24 5s11 4 11.500 13z"/><path fill="#5aa9dd" d="M18 7.500 17 18h3l.5-11.800zM27.500 6.200 28 18h3l-1-10.500z"/><rect x="10.500" y="16" width="27" height="5.500" rx="2.700" fill="#fff"/><circle cx="24" cy="4" r="3.600" fill="#fff"/>',
  prop: '<path fill="#bfeaff" d="M41 23l4.500 7-2 14h-5l-2-14z"/><path fill="#7cc4ee" d="M41 23l4.500 7-2 14H41z"/>',
});
const NAP_G = gnome({
  asleep: true, coat: "#6d6a80",
  beard: '<path fill="#e6e1d6" d="M14 25c0 7 3 13 10 15 7-2 10-8 10-15-2 4-6 4.500-10 4.500S16 29 14 25z"/><ellipse cx="24" cy="31.800" rx="2" ry="1.600" fill="#7a3b35"/>',
  hat: '<path fill="#8d86b5" d="M13 19C14 8 23 3 32 7c7 3 10 10 9 18l-3-1c0-5-2-8-5-9 1.500 1.500 2 3 2 4-6-2.500-15-2.500-22 0z"/><path fill="#fff" d="M12 21c7-3.500 17-3.500 24 0l-.5-4c-7-3-16-3-23 0z"/><circle cx="39.700" cy="27" r="3.200" fill="#fff"/>',
  prop: '<path d="M4 10h5l-5 6h5M11 2h4l-4 5h4" fill="none" stroke="#3b3550" stroke-width="1.800" stroke-linejoin="round" stroke-linecap="round"/>',
});
const DRAGON = big(`<path fill="#f3c24a" d="M13 14C7 12 5 7 6 1c3 5 7 6 12 8zM35 14c6-2 8-7 7-13-3 5-7 6-12 8z"/><path fill="#1f7f7a" d="M9 22 1 17l3 9-3 6 9-2zM39 22l8-5-3 9 3 6-9-2z"/>
 <path fill="#2fa79c" d="M24 6c9 0 15 6 15 14 0 6-3 9-6 12 0 7-4 12-9 12s-9-5-9-12c-3-3-6-6-6-12C9 12 15 6 24 6z"/><path fill="#8fe0c9" d="M24 27c5 0 8 3 8 7 0 5-4 9-8 9s-8-4-8-9c0-4 3-7 8-7z"/>
 <path fill="#fff2b0" d="M12.500 19c3-2 6.500-1 8.500 3-3 2.500-7 2-8.500-3zM35.500 19c-3-2-6.500-1-8.500 3 3 2.500 7 2 8.500-3z"/><path fill="#1a1030" d="M17 18.500l1.200 4.700 1-4zM31 18.500l-1.200 4.700-1-4z"/>
 <circle cx="20.500" cy="33" r="1.300" fill="#14514d"/><circle cx="27.500" cy="33" r="1.300" fill="#14514d"/><path d="M19 38.500q5 3 10 0" stroke="#14514d" stroke-width="1.500" fill="none" stroke-linecap="round"/><path fill="#f3c24a" d="M24 7l2.500 5-2.500 4-2.500-4z"/>`);
const FLAME = '<path fill="currentColor" stroke="none" d="M12 1.500c1 5 6.500 7 6.500 13a6.500 7.500 0 0 1-13 0c0-3 1.500-4.500 3-6.500 0 2 .8 3 2 3.500C10 8 10.500 4.500 12 1.500z"/>';
const GSTAR = '<path fill="currentColor" stroke="none" d="m12 1.500 3.100 6.800 7.400.8-5.500 5 1.500 7.400L12 17.800l-6.500 3.700L7 14.100l-5.500-5 7.400-.8z"/>';
const SHROOM = '<path fill="currentColor" stroke="none" d="M2 12.500C2 6.500 6.500 2.500 12 2.500s10 4 10 10zM9 14.500h6l1 7.500H8z"/>';
const FLAKE = '<path stroke-width="2.200" d="M12 2v20M3.300 7l17.400 10M20.700 7 3.300 17M9 3.500l3 3 3-3M9 20.500l3-3 3 3"/>';

// ── Weltall ─────────────────────────────────────────────────────────────
const ROCKET = '<g transform="rotate(40 12 12)" stroke="none"><path fill="currentColor" d="M12 .5c4 3 5 7.500 5 11.500v5H7v-5C7 8 8 3.500 12 .5z"/><circle cx="12" cy="8.500" r="2.400" fill="var(--c)"/><path fill="currentColor" d="M6.200 11 2.500 16v4l3.700-2zM17.800 11l3.700 5v4l-3.700-2z" opacity=".75"/><path fill="#ffd05a" d="M9 18h6l-3 6z"/></g>';
const SUN = '<circle cx="12" cy="12" r="5" fill="currentColor"/><path stroke-width="2.200" d="M12 1.500v3M12 19.500v3M1.500 12h3M19.500 12h3M4.600 4.600l2.100 2.100M17.300 17.300l2.100 2.100M19.400 4.600l-2.100 2.100M6.700 17.300l-2.100 2.100"/>';
const UFO = '<g stroke="none"><path fill="currentColor" d="M6.500 9.500a5.500 6 0 0 1 11 0z" opacity=".7"/><ellipse cx="12" cy="11.500" rx="11" ry="3.800" fill="currentColor"/><circle cx="6" cy="11.500" r="1" fill="var(--c)"/><circle cx="12" cy="12.500" r="1" fill="var(--c)"/><circle cx="18" cy="11.500" r="1" fill="var(--c)"/><path fill="currentColor" d="M8.500 16h7l3 7h-13z" opacity=".45"/></g>';
const SATURN = '<circle cx="12" cy="12" r="6" fill="currentColor"/><path stroke-width="2" d="M6.800 14.500c-3.500 2.500-5.300 4.600-4.700 5.500 1 1.300 6.800-1.500 12.500-6s9.200-9.200 8.300-10.500c-.6-.8-3 0-6.300 2"/>';
const HOLE = '<g stroke="none"><ellipse cx="12" cy="12" rx="11.500" ry="4.500" fill="#ff8a3d" transform="rotate(-20 12 12)"/><ellipse cx="12" cy="12" rx="8.800" ry="2.600" fill="#ffd9a0" transform="rotate(-20 12 12)"/><circle cx="12" cy="12" r="6" fill="#ffb067"/><circle cx="12" cy="12" r="5" fill="#000"/><path fill="#ffd9a0" d="M1.600 15c4 1.500 13 0 20.800-6.300-6 6.800-16.500 9.800-20.800 6.300z"/></g>';
const SILENT = '<path d="M4 9.500a8 8 0 0 0 10.500 10.500zM9.300 14.700 14 10M7 20l-2 2.500M15.500 5a5 5 0 0 1 4 4M16.500 1.500a8.500 8.500 0 0 1 6 6"/><path stroke-width="2.600" d="M3 3l18 18"/>';

// ── Schlicht ────────────────────────────────────────────────────────────
const fillp = (d) => `<path fill="currentColor" stroke="none" d="${d}"/>`;
const DIAMOND = fillp("M12 1.500 21 12l-9 10.500L3 12z"), DISC = '<circle cx="12" cy="12" r="9.500" fill="currentColor" stroke="none"/>';
const TRI = fillp("M12 2 23 21.500H1z"), SQUARE = '<rect x="3" y="3" width="18" height="18" rx="2.500" fill="currentColor" stroke="none"/>';
const ZERO = '<ellipse cx="12" cy="12" rx="6.500" ry="9" stroke-width="3"/>';

const firs = (y, n, h, fill) => Array.from({ length: n }, (_, i) => {
  const x = (i + 0.5) * (800 / n) + ((i * 37) % 23) - 11, k = h * (0.75 + ((i * 53) % 50) / 100), w = k * 0.34;
  return `<path fill="${fill}" d="M${x} ${y - k}l${w * 0.5} ${k * 0.36}h-${w * 0.18}l${w * 0.45} ${k * 0.32}h-${w * 0.18}l${w * 0.45} ${k * 0.4}h-${w * 2.08}l${w * 0.45}-${k * 0.4}h-${w * 0.18}l${w * 0.45}-${k * 0.32}h-${w * 0.18}z"/>`;
}).join("");
const toad = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><path fill="#f7e6c8" d="M-5 0h10l1.500 18h-13z"/><path fill="#d5402b" d="M-18 2C-18-12-9-18 0-18S18-12 18 2C8-2-8-2-18 2z"/><circle cx="-7" cy="-8" r="2.800" fill="#fff4e2"/><circle cx="3" cy="-12" r="2.200" fill="#fff4e2"/><circle cx="10" cy="-5" r="2.600" fill="#fff4e2"/></g>`;
const FOREST = `<svg viewBox="0 0 800 400" preserveAspectRatio="xMidYMax slice" stroke="none"><circle cx="560" cy="92" r="58" fill="#f6e7b4"/><circle cx="541" cy="78" r="9" fill="#e6d294"/><circle cx="575" cy="112" r="13" fill="#e6d294"/><circle cx="586" cy="76" r="6" fill="#e6d294"/>${[[250, 60, 7], [330, 130, 5], [455, 45, 6], [410, 190, 4], [660, 160, 6], [140, 110, 6], [700, 50, 5], [60, 50, 5]].map((a) => `<g class="tw">${star(...a, "#f6e7b4")}</g>`).join("")}${firs(400, 17, 190, "#1f4a55")}${firs(404, 23, 120, "#14251f")}<path fill="#14251f" d="M0 378c140-22 260 8 400-6s270-10 400 4v24H0z"/>${toad(262, 366, 1.1)}${toad(293, 376, 0.7)}${toad(538, 368, 0.9)}<g fill="#ffe27a">${[[210, 300], [310, 262], [372, 318], [470, 280], [520, 322], [610, 270], [120, 270], [690, 310]].map(([x, y], i) => `<circle class="fly f${i % 3}" cx="${x}" cy="${y}" r="3.400"/>`).join("")}</g></svg>`;
const MOON = `<svg viewBox="0 0 800 400" preserveAspectRatio="xMidYMid slice" stroke="none">${[[120, 70, 46], [690, 90, 60], [300, 340, 52], [560, 330, 34], [420, 50, 22], [230, 180, 18], [600, 200, 24], [30, 280, 40], [770, 300, 30]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#a9adba"/><circle cx="${x + r * 0.09}" cy="${y + r * 0.1}" r="${r * 0.86}" fill="#b9bdc9"/>`).join("")}</svg>`;

/** suits: [klein, groß] je Farbe · top: gewinnt immer · low: gewinnt nie */
export const THEMES = {
  hall: {
    label: "Konzertsaal", color: "#3a0f1c",
    suits: [[VIOLIN, VIOLIN], [HORN, HORN], [CLARINET, CLARINET], [DRUM, DRUM]],
    top: ["Dirigent", BATON, BATON], low: ["Pause", REST, REST],
    back: BATON, scene: '<div class="staff"></div>',
  },
  magic: {
    label: "Zwerge", color: "#14251f",
    suits: [[FLAME, FIRE_G], [GSTAR, STAR_G], [SHROOM, SHROOM_G], [FLAKE, ICE_G]],
    top: ["Drache", GSTAR, DRAGON], low: ["Schlafmütze", '<path d="M5 5h8l-8 9h8M15 13h5l-5 6h5"/>', NAP_G],
    back: GSTAR, scene: FOREST,
  },
  space: {
    label: "Weltall", color: "#0b0d16",
    suits: [[ROCKET, ROCKET], [SUN, SUN], [UFO, UFO], [SATURN, SATURN]],
    top: ["Schwarzes Loch", HOLE, HOLE], low: ["Funkstille", SILENT, SILENT],
    back: SATURN, scene: MOON,
  },
  plain: {
    label: "Schlicht", color: "#191b1e",
    suits: [[DIAMOND, DIAMOND], [DISC, DISC], [TRI, TRI], [SQUARE, SQUARE]],
    top: ["Stern", GSTAR, GSTAR], low: ["Null", ZERO, ZERO],
    back: "", scene: "",
  },
};
