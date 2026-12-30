import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import * as simpleIcons from "simple-icons";

const config = JSON.parse(fs.readFileSync(path.resolve("profile/config.json"), "utf8"));
const dataPath = path.resolve("profile/data/github.json");
const cardsDir = path.resolve("profile/cards");
fs.mkdirSync(cardsDir, { recursive: true });

const FONT = `'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;

const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

function loadData() {
  if (fs.existsSync(dataPath)) {
    return JSON.parse(fs.readFileSync(dataPath, "utf8"));
  }
  const days = [];
  const today = new Date();
  let seed = 1802;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 364; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const iso = d.toISOString().slice(0, 10);
    const r = nextRand();
    const count = r < 0.28 ? 0 : r < 0.55 ? 2 : r < 0.8 ? 5 : r < 0.94 ? 9 : 14;
    const level = count === 0 ? "NONE" : count <= 2 ? "FIRST_QUARTILE" : count <= 5 ? "SECOND_QUARTILE" : count <= 9 ? "THIRD_QUARTILE" : "FOURTH_QUARTILE";
    days.push({ date: iso, contributionCount: count, contributionLevel: level });
  }
  return {
    isSample: true,
    stats: { commits: 1802, prs: 24, issues: 18, stars: 42, repos: 12, followers: 16 },
    languages: [
      { name: "TypeScript", color: "#3178c6", size: 42000 },
      { name: "Python", color: "#3572A5", size: 28000 },
      { name: "JavaScript", color: "#f1e05a", size: 18000 },
      { name: "Shell", color: "#89e051", size: 7000 },
      { name: "HTML/CSS", color: "#563d7c", size: 5000 },
    ],
    calendar: {
      totalContributions: days.reduce((s, d) => s + d.contributionCount, 0),
      days,
    },
  };
}

const PIXEL_FONT = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["000", "000", "000", "000", "000", "000", "000"],
};

async function loadAvatarGrid() {
  const imgPath = path.resolve(config.avatar);
  const meta = await sharp(imgPath).metadata();
  const crop = config.avatarCrop || { leftRatio: 0.15, topRatio: 0.1, widthRatio: 0.65, heightRatio: 0.55 };
  const left = Math.max(0, Math.round(meta.width * crop.leftRatio));
  const top = Math.max(0, Math.round(meta.height * crop.topRatio));
  const width = Math.min(meta.width - left, Math.round(meta.width * crop.widthRatio));
  const height = Math.min(meta.height - top, Math.round(meta.height * crop.heightRatio));

  const { data } = await sharp(imgPath)
    .extract({ left, top, width, height })
    .resize(40, 40, { fit: "cover", position: "attention" })
    .greyscale()
    .normalize()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const grid = [];
  for (let y = 0; y < 40; y++) {
    const row = [];
    for (let x = 0; x < 40; x++) {
      row.push(data[y * 40 + x]);
    }
    grid.push(row);
  }
  return grid;
}

function wrapSvg(w, h, theme, styles, body) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">
  <style>
    text { font-family: ${FONT}; }
    @media (prefers-reduced-motion: reduce) {
      * { animation: none !important; opacity: 1 !important; transform: none !important; }
    }
    ${styles}
  </style>
  <rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="16" fill="${theme.card}" stroke="${theme.border}" stroke-width="2" />
  ${body}
</svg>`;
}

function sampleBadge(isSample, theme, x, y) {
  if (!isSample) return "";
  return `<g transform="translate(${x}, ${y})">
    <rect x="0" y="0" width="96" height="22" rx="6" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1" />
    <text x="48" y="15" text-anchor="middle" font-size="10" fill="${theme.secondary}">Sample data</text>
  </g>`;
}

function renderHeader(mode, theme, avatarGrid) {
  const w = 1280;
  const h = 420;
  const isDark = mode === "dark";
  const shades = theme.avatarShades;

  // Left: 40x40 rounded squares for avatar
  const cell = 8.4;
  const gap = 1;
  const ox = 44;
  const oy = 42;
  let avatarRects = "";
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const lum = avatarGrid[y][x] / 255;
      // Flip shades between light and dark mode so face features always read clearly
      const idx = isDark
        ? Math.min(6, Math.max(0, Math.round(lum * 6)))
        : Math.min(6, Math.max(0, Math.round((1 - lum) * 6)));
      const delay = ((x + y) * 0.018).toFixed(2);
      avatarRects += `<rect class="av" x="${(ox + x * cell).toFixed(1)}" y="${(oy + y * cell).toFixed(1)}" width="${(cell - gap).toFixed(1)}" height="${(cell - gap).toFixed(1)}" rx="1.6" fill="${shades[idx]}" style="animation-delay:${delay}s" />`;
    }
  }

  // Right: 5x7 pixel font name on contribution grid
  const name = (config.shortName || config.username).toUpperCase().slice(0, 8);
  const cols = name.length * 6 - 1;
  const rows = 7;
  const padCols = 2;
  const padRows = 2;
  const totalCols = Math.max(cols + padCols * 2, 33);
  const totalRows = rows + padRows * 2;
  const sq = 22;
  const sqGap = 4;
  const gx = 444;
  const gy = 54;

  const lit = new Set();
  let cursor = Math.floor((totalCols - cols) / 2);
  for (const ch of name) {
    const glyph = PIXEL_FONT[ch] || PIXEL_FONT[" "];
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < glyph[r].length; c++) {
        if (glyph[r][c] === "1") {
          lit.add(`${cursor + c},${r + padRows}`);
        }
      }
    }
    cursor += glyph[0].length + 1;
  }

  let nameRects = "";
  for (let r = 0; r < totalRows; r++) {
    for (let c = 0; c < totalCols; c++) {
      const key = `${c},${r}`;
      const isLit = lit.has(key);
      const x = gx + c * sq;
      const y = gy + r * sq;
      const randShade = theme.squares[(c * 7 + r * 13) % 3];
      const delay = (c * 0.05 + r * 0.03).toFixed(2);
      if (isLit) {
        nameRects += `<rect class="nl" x="${x}" y="${y}" width="${sq - sqGap}" height="${sq - sqGap}" rx="4" fill="${theme.squares[4]}" style="animation-delay:${delay}s" />`;
      } else {
        nameRects += `<rect class="nb" x="${x}" y="${y}" width="${sq - sqGap}" height="${sq - sqGap}" rx="4" fill="${randShade}" opacity="0.45" />`;
      }
    }
  }

  const styles = `
    .av { animation: avPop 12s ease-in-out infinite; }
    .nl { animation: nameGlow 12s ease-in-out infinite; }
    @keyframes avPop {
      0%, 8% { opacity: 0.15; }
      18%, 85% { opacity: 1; }
      95%, 100% { opacity: 0.15; }
    }
    @keyframes nameGlow {
      0%, 10% { fill: ${theme.squares[1]}; }
      22%, 82% { fill: ${theme.squares[4]}; }
      92%, 100% { fill: ${theme.squares[1]}; }
    }
  `;

  const body = `
    <g>${avatarRects}</g>
    <g>${nameRects}</g>
    <text x="${gx}" y="342" font-size="22" font-weight="700" fill="${theme.text}">${esc(config.role)}</text>
    <text x="${gx}" y="374" font-size="16" fill="${theme.secondary}">@${esc(config.username)}  ·  ${esc(config.location)}</text>
  `;

  return wrapSvg(w, h, theme, styles, body);
}

function renderAbout(theme) {
  const w = 1280;
  const h = 290;
  const items = config.about;
  const startY = 86;
  const stepY = 48;
  const lineX = 58;

  let rows = "";
  items.forEach((item, i) => {
    const y = startY + i * stepY;
    const hash = crypto.createHash("sha1").update(item.message).digest("hex").slice(0, 7);
    const delay = (0.3 + i * 0.35).toFixed(2);
    const headTag = i === 0 ? ` <tspan fill="${theme.squares[3]}" font-weight="700">(HEAD -&gt; main)</tspan>` : "";
    rows += `
      <g class="row" style="animation-delay:${delay}s">
        <rect x="${lineX - 6}" y="${y - 10}" width="12" height="12" rx="3" fill="${i === 0 ? theme.squares[4] : theme.squares[3]}" />
        <text x="86" y="${y}" font-size="15" font-weight="700" fill="${theme.squares[3]}">${hash}</text>
        <text x="168" y="${y}" font-size="15" fill="${theme.text}">${esc(item.message)}${headTag}</text>
        <text x="${w - 42}" y="${y}" text-anchor="end" font-size="13" fill="${theme.secondary}">${esc(item.date)}</text>
      </g>
    `;
  });

  const lineH = (items.length - 1) * stepY;
  const styles = `
    .branch { stroke-dasharray: ${lineH}; stroke-dashoffset: ${lineH}; animation: drawLine 12s ease-out infinite; }
    .row { opacity: 0; animation: fadeRow 12s ease-out infinite; }
    @keyframes drawLine {
      0%, 4% { stroke-dashoffset: ${lineH}; }
      22%, 86% { stroke-dashoffset: 0; }
      96%, 100% { stroke-dashoffset: ${lineH}; }
    }
    @keyframes fadeRow {
      0%, 6% { opacity: 0; transform: translateY(6px); }
      18%, 86% { opacity: 1; transform: translateY(0); }
      96%, 100% { opacity: 0; transform: translateY(6px); }
    }
  `;

  const body = `
    <text x="42" y="42" font-size="14" font-weight="700" fill="${theme.secondary}">$ git log --graph --oneline</text>
    <line class="branch" x1="${lineX}" y1="${startY - 4}" x2="${lineX}" y2="${startY - 4 + lineH}" stroke="${theme.squares[2]}" stroke-width="3" stroke-linecap="round" />
    ${rows}
  `;

  return wrapSvg(w, h, theme, styles, body);
}

function getIconPath(iconKey) {
  const icon = simpleIcons[iconKey];
  if (icon && icon.path) return icon.path;
  // Fallback simple square icon
  return "M4 4h16v16H4V4zm3 3v10h10V7H7z";
}

function renderStack(theme) {
  const w = 1280;
  const h = 250;
  const items = config.stack.slice(0, 16);
  const cols = 8;
  const tileW = 142;
  const tileH = 74;
  const gapX = 10;
  const gapY = 12;
  const ox = 42;
  const oy = 64;

  let tiles = "";
  items.forEach((item, i) => {
    const c = i % cols;
    const r = Math.floor(i / cols);
    const x = ox + c * (tileW + gapX);
    const y = oy + r * (tileH + gapY);
    const delay = (0.15 + i * 0.08).toFixed(2);
    const iconPath = getIconPath(item.icon);
    tiles += `
      <g class="tile" style="animation-delay:${delay}s" transform="translate(${x}, ${y})">
        <rect x="0" y="0" width="${tileW}" height="${tileH}" rx="10" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1.5" />
        <g transform="translate(${tileW / 2 - 11}, 12) scale(0.92)">
          <path d="${iconPath}" fill="${theme.squares[3]}" />
        </g>
        <text x="${tileW / 2}" y="58" text-anchor="middle" font-size="12" font-weight="600" fill="${theme.text}">${esc(item.name)}</text>
      </g>
    `;
  });

  const styles = `
    .tile { opacity: 0; animation: tileIn 12s ease-out infinite; }
    @keyframes tileIn {
      0%, 4% { opacity: 0; }
      14%, 88% { opacity: 1; }
      96%, 100% { opacity: 0; }
    }
  `;

  const body = `
    <text x="42" y="40" font-size="14" font-weight="700" fill="${theme.secondary}">STACK // TOOLS &amp; RUNTIME</text>
    ${tiles}
  `;
  return wrapSvg(w, h, theme, styles, body);
}

function renderStats(theme, data) {
  const w = 630;
  const h = 260;
  const metrics = [
    { label: "Commits", value: data.stats.commits },
    { label: "PRs", value: data.stats.prs },
    { label: "Issues", value: data.stats.issues },
    { label: "Stars", value: data.stats.stars },
    { label: "Repos", value: data.stats.repos },
  ];

  const maxBlocks = 8;
  const baseY = 210;
  const blockW = 48;
  const blockH = 12;
  const gap = 4;
  const startX = 64;
  const colGap = 114;

  let towers = "";
  metrics.forEach((m, idx) => {
    const x = startX + idx * colGap;
    const blocks = m.value <= 0 ? 1 : Math.min(maxBlocks, Math.max(1, Math.round(Math.log10(m.value + 1) * 2.5)));
    for (let b = 0; b < blocks; b++) {
      const y = baseY - (b + 1) * (blockH + gap);
      const shadeIdx = Math.min(4, Math.floor((b / maxBlocks) * 4) + 1);
      const delay = (idx * 0.15 + b * 0.08).toFixed(2);
      towers += `<rect class="blk" x="${x}" y="${y}" width="${blockW}" height="${blockH}" rx="3" fill="${theme.squares[shadeIdx]}" style="animation-delay:${delay}s" />`;
    }
    const topY = baseY - blocks * (blockH + gap) - 10;
    towers += `
      <text x="${x + blockW / 2}" y="${topY}" text-anchor="middle" font-size="15" font-weight="700" fill="${theme.text}">${m.value.toLocaleString("en-US")}</text>
      <text x="${x + blockW / 2}" y="234" text-anchor="middle" font-size="12" fill="${theme.secondary}">${m.label}</text>
    `;
  });

  const styles = `
    .blk { opacity: 0; animation: dropIn 12s ease-out infinite; }
    @keyframes dropIn {
      0%, 5% { opacity: 0; transform: translateY(-10px); }
      16%, 86% { opacity: 1; transform: translateY(0); }
      95%, 100% { opacity: 0; transform: translateY(-10px); }
    }
  `;

  const body = `
    <text x="32" y="38" font-size="14" font-weight="700" fill="${theme.secondary}">STATS // LOG-SCALE TOWERS</text>
    ${sampleBadge(data.isSample, theme, w - 122, 20)}
    ${towers}
  `;
  return wrapSvg(w, h, theme, styles, body);
}

function renderLanguages(theme, data) {
  const w = 630;
  const h = 260;
  const langs = data.languages.length ? data.languages : [{ name: "Markdown", color: theme.squares[3], size: 100 }];
  const total = langs.reduce((s, l) => s + l.size, 0) || 1;
  const pcts = langs.map((l) => ({ ...l, pct: Math.max(1, Math.round((l.size / total) * 100)) }));
  const sumPct = pcts.reduce((s, l) => s + l.pct, 0);
  pcts[0].pct = Math.max(1, pcts[0].pct + (100 - sumPct));

  const cells = [];
  pcts.forEach((l, li) => {
    const color = theme.squares[Math.max(1, 4 - (li % 4))];
    for (let k = 0; k < l.pct && cells.length < 100; k++) {
      cells.push({ color });
    }
  });
  while (cells.length < 100) cells.push({ color: theme.squares[0] });

  let grid = "";
  const ox = 36;
  const oy = 62;
  const sq = 16;
  for (let i = 0; i < 100; i++) {
    const c = i % 10;
    const r = Math.floor(i / 10);
    const delay = (i * 0.025).toFixed(2);
    grid += `<rect class="lc" x="${ox + c * sq}" y="${oy + r * sq}" width="13" height="13" rx="3" fill="${cells[i].color}" style="animation-delay:${delay}s" />`;
  }

  let legend = "";
  pcts.slice(0, 6).forEach((l, i) => {
    const color = theme.squares[Math.max(1, 4 - (i % 4))];
    const y = 78 + i * 28;
    legend += `
      <rect x="234" y="${y - 11}" width="12" height="12" rx="3" fill="${color}" />
      <text x="256" y="${y}" font-size="14" font-weight="600" fill="${theme.text}">${esc(l.name)}</text>
      <text x="${w - 36}" y="${y}" text-anchor="end" font-size="14" fill="${theme.secondary}">${l.pct}%</text>
    `;
  });

  const styles = `
    .lc { opacity: 0.15; animation: fillSq 12s ease-out infinite; }
    @keyframes fillSq {
      0%, 4% { opacity: 0.15; }
      18%, 86% { opacity: 1; }
      95%, 100% { opacity: 0.15; }
    }
  `;

  const body = `
    <text x="32" y="38" font-size="14" font-weight="700" fill="${theme.secondary}">LANGUAGES // 100 SQUARES = 100%</text>
    ${sampleBadge(data.isSample, theme, w - 122, 20)}
    ${grid}
    ${legend}
  `;
  return wrapSvg(w, h, theme, styles, body);
}

function renderStreak(theme, data) {
  const w = 1280;
  const h = 230;
  const days = data.calendar.days || [];

  // Compute streaks
  let longest = 0;
  let longestEnd = -1;
  let cur = 0;
  for (let i = 0; i < days.length; i++) {
    if (days[i].contributionCount > 0) {
      cur++;
      if (cur > longest) {
        longest = cur;
        longestEnd = i;
      }
    } else {
      cur = 0;
    }
  }
  const longestStart = longest > 0 ? longestEnd - longest + 1 : -1;

  let currentStreak = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].contributionCount > 0) currentStreak++;
    else if (i === days.length - 1) continue;
    else break;
  }

  const levelMap = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
  const ox = 42;
  const oy = 68;
  const sq = 16;
  let cal = "";
  days.slice(-364).forEach((d, idx) => {
    const col = Math.floor(idx / 7);
    const row = idx % 7;
    const x = ox + col * sq;
    const y = oy + row * sq;
    const lvl = levelMap[d.contributionLevel] ?? (d.contributionCount > 0 ? 2 : 0);
    const inLongest = idx >= longestStart && idx <= longestEnd;
    if (inLongest) {
      const delay = ((idx - longestStart) * 0.06).toFixed(2);
      cal += `<rect class="st" x="${x}" y="${y}" width="13" height="13" rx="3" fill="${theme.squares[4]}" style="animation-delay:${delay}s" />`;
    } else {
      cal += `<rect x="${x}" y="${y}" width="13" height="13" rx="3" fill="${theme.squares[lvl]}" />`;
    }
  });

  const rangeLabel = longestStart >= 0 ? `${days[longestStart].date} → ${days[longestEnd].date}` : "—";
  const styles = `
    .st { animation: streakLit 12s ease-in-out infinite; }
    @keyframes streakLit {
      0%, 10% { fill: ${theme.squares[1]}; }
      25%, 85% { fill: ${theme.squares[4]}; }
      95%, 100% { fill: ${theme.squares[1]}; }
    }
  `;

  const sx = 920;
  const body = `
    <text x="42" y="42" font-size="14" font-weight="700" fill="${theme.secondary}">ACTIVITY // 365-DAY CONTRIBUTION GRAPH</text>
    ${sampleBadge(data.isSample, theme, w - 134, 22)}
    ${cal}
    <g transform="translate(${sx}, 68)">
      <text x="0" y="18" font-size="12" fill="${theme.secondary}">TOTAL CONTRIBUTIONS</text>
      <text x="0" y="46" font-size="28" font-weight="700" fill="${theme.text}">${data.calendar.totalContributions.toLocaleString("en-US")}</text>

      <text x="0" y="82" font-size="12" fill="${theme.secondary}">CURRENT STREAK</text>
      <text x="0" y="106" font-size="20" font-weight="700" fill="${theme.squares[3]}">${currentStreak} days</text>

      <text x="170" y="82" font-size="12" fill="${theme.secondary}">LONGEST STREAK</text>
      <text x="170" y="106" font-size="20" font-weight="700" fill="${theme.squares[4]}">${longest} days</text>

      <text x="0" y="132" font-size="11" fill="${theme.secondary}">${esc(rangeLabel)}</text>
    </g>
  `;
  return wrapSvg(w, h, theme, styles, body);
}

function renderProjectsHeading(theme) {
  const w = 1280;
  const h = 64;
  const body = `
    <rect x="28" y="24" width="14" height="14" rx="3" fill="${theme.squares[4]}" />
    <text x="54" y="37" font-size="16" font-weight="700" fill="${theme.text}">FEATURED PROJECTS</text>
    <text x="${w - 32}" y="37" text-anchor="end" font-size="13" fill="${theme.secondary}">click any card to open repository →</text>
  `;
  return wrapSvg(w, h, theme, "", body);
}

function renderProjectCard(theme, proj, idx) {
  const w = 630;
  const h = 175;
  let tags = "";
  let tx = 32;
  (proj.tags || []).slice(0, 3).forEach((t) => {
    const tw = t.length * 8 + 20;
    tags += `
      <rect x="${tx}" y="124" width="${tw}" height="24" rx="6" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1" />
      <text x="${tx + tw / 2}" y="140" text-anchor="middle" font-size="11" fill="${theme.squares[3]}">#${esc(t)}</text>
    `;
    tx += tw + 8;
  });

  const desc = proj.description.length > 68 ? `${proj.description.slice(0, 65)}...` : proj.description;
  const delay = (idx * 0.2).toFixed(2);
  const styles = `
    .pcard { opacity: 0; animation: pIn 12s ease-out infinite; }
    @keyframes pIn {
      0%, 4% { opacity: 0; }
      14%, 88% { opacity: 1; }
      96%, 100% { opacity: 0; }
    }
  `;

  const body = `
    <g class="pcard" style="animation-delay:${delay}s">
      <rect x="32" y="30" width="12" height="12" rx="3" fill="${theme.squares[3]}" />
      <text x="54" y="42" font-size="18" font-weight="700" fill="${theme.text}">${esc(proj.name)}</text>
      <circle cx="${w - 118}" cy="36" r="5" fill="${proj.languageColor || theme.squares[3]}" />
      <text x="${w - 106}" y="41" font-size="13" fill="${theme.secondary}">${esc(proj.language)}</text>
      <text x="32" y="84" font-size="14" fill="${theme.secondary}">${esc(desc)}</text>
      ${tags}
    </g>
  `;
  return wrapSvg(w, h, theme, styles, body);
}

function renderLinkCard(theme, link) {
  const w = 300;
  const h = 76;
  const iconPath = getIconPath(link.icon);
  const body = `
    <g transform="translate(24, 24) scale(1.1)">
      <path d="${iconPath}" fill="${theme.squares[3]}" />
    </g>
    <text x="68" y="36" font-size="15" font-weight="700" fill="${theme.text}">${esc(link.label)}</text>
    <text x="68" y="56" font-size="12" fill="${theme.secondary}">${esc(link.handle)}</text>
  `;
  return wrapSvg(w, h, theme, "", body);
}

function renderFooter(theme) {
  const w = 1280;
  const h = 104;
  let bar = "";
  const totalSq = 36;
  for (let i = 0; i < totalSq; i++) {
    const x = 310 + i * 18;
    const delay = (0.3 + i * 0.06).toFixed(2);
    bar += `<rect class="fb" x="${x}" y="44" width="14" height="14" rx="3" fill="${theme.squares[3]}" style="animation-delay:${delay}s" />`;
  }
  const styles = `
    .fb { opacity: 0.15; animation: barFill 12s ease-out infinite; }
    .done { opacity: 0; animation: doneShow 12s ease-out infinite; }
    @keyframes barFill {
      0%, 6% { opacity: 0.15; }
      28%, 86% { opacity: 1; }
      95%, 100% { opacity: 0.15; }
    }
    @keyframes doneShow {
      0%, 24% { opacity: 0; }
      32%, 86% { opacity: 1; }
      95%, 100% { opacity: 0; }
    }
  `;
  const body = `
    <text x="42" y="57" font-size="16" font-weight="700" fill="${theme.text}">$ git push origin main</text>
    ${bar}
    <text class="done" x="${w - 42}" y="57" text-anchor="end" font-size="15" font-weight="700" fill="${theme.squares[4]}">Everything up-to-date</text>
  `;
  return wrapSvg(w, h, theme, styles, body);
}

const CACHE_VER = Date.now();

function pictureTag(name, alt, width = "100%") {
  return `<picture>
    <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg?v=${CACHE_VER}" />
    <source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg?v=${CACHE_VER}" />
    <img alt="${esc(alt)}" src="profile/cards/${name}-dark.svg?v=${CACHE_VER}" width="${width}" />
  </picture>`;
}

async function main() {
  const data = loadData();
  const avatarGrid = await loadAvatarGrid();

  for (const mode of ["light", "dark"]) {
    const theme = config.theme[mode];
    const write = (name, svg) => fs.writeFileSync(path.join(cardsDir, `${name}-${mode}.svg`), svg, "utf8");

    write("header", renderHeader(mode, theme, avatarGrid));
    write("about", renderAbout(theme));
    write("stack", renderStack(theme));
    write("stats", renderStats(theme, data));
    write("languages", renderLanguages(theme, data));
    write("streak", renderStreak(theme, data));
    write("projects-heading", renderProjectsHeading(theme));
    config.projects.slice(0, 4).forEach((p, i) => write(`project-${i + 1}`, renderProjectCard(theme, p, i)));
    config.links.slice(0, 4).forEach((l, i) => write(`link-${i + 1}`, renderLinkCard(theme, l)));
    write("footer", renderFooter(theme));
  }

  const p = config.projects.slice(0, 4);
  const l = config.links.slice(0, 4);

  const readme = `<div align="center">

${pictureTag("header", `${config.username} animated pixel header`)}

${pictureTag("about", `About ${config.username} git log`)}

${pictureTag("stack", `${config.username} tech stack`)}

<p>
  ${pictureTag("stats", `${config.username} GitHub stats`, "49%")}
  ${pictureTag("languages", `${config.username} top languages`, "49%")}
</p>

${pictureTag("streak", `${config.username} contribution streak`)}

${pictureTag("projects-heading", "Featured projects")}

<p>
  <a href="${p[0].url}">${pictureTag("project-1", p[0].name, "49%")}</a>
  <a href="${p[1].url}">${pictureTag("project-2", p[1].name, "49%")}</a>
</p>
<p>
  <a href="${p[2].url}">${pictureTag("project-3", p[2].name, "49%")}</a>
  <a href="${p[3].url}">${pictureTag("project-4", p[3].name, "49%")}</a>
</p>

<p>
  <a href="${l[0].url}">${pictureTag("link-1", l[0].label, "23%")}</a>
  <a href="${l[1].url}">${pictureTag("link-2", l[1].label, "23%")}</a>
  <a href="${l[2].url}">${pictureTag("link-3", l[2].label, "23%")}</a>
  <a href="${l[3].url}">${pictureTag("link-4", l[3].label, "23%")}</a>
</p>

${pictureTag("footer", "git push origin main — Everything up-to-date")}

</div>
`;

  fs.writeFileSync(path.resolve("README.md"), readme, "utf8");

  const previewHtml = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${config.username} — Profile Preview</title>
<style>
  body { margin: 0; font-family: system-ui, sans-serif; display: grid; grid-template-columns: 1fr 1fr; min-height: 100vh; }
  .col { padding: 24px; }
  .dark { background: #0d1117; color: #e6edf3; }
  .light { background: #ffffff; color: #1f2328; }
  .wrap { max-width: 896px; margin: 0 auto; }
  img { display: inline-block; margin-bottom: 8px; border-radius: 12px; }
  .pair { display: flex; gap: 1.5%; }
  .pair img { width: 49.25%; }
  .quad { display: flex; gap: 2%; }
  .quad img { width: 23.5%; }
</style>
</head>
<body>
  <div class="col dark"><div class="wrap">
    <h3>Dark Mode</h3>
    <img src="profile/cards/header-dark.svg" width="100%" />
    <img src="profile/cards/about-dark.svg" width="100%" />
    <img src="profile/cards/stack-dark.svg" width="100%" />
    <div class="pair"><img src="profile/cards/stats-dark.svg" /><img src="profile/cards/languages-dark.svg" /></div>
    <img src="profile/cards/streak-dark.svg" width="100%" />
    <img src="profile/cards/projects-heading-dark.svg" width="100%" />
    <div class="pair"><img src="profile/cards/project-1-dark.svg" /><img src="profile/cards/project-2-dark.svg" /></div>
    <div class="pair"><img src="profile/cards/project-3-dark.svg" /><img src="profile/cards/project-4-dark.svg" /></div>
    <div class="quad"><img src="profile/cards/link-1-dark.svg" /><img src="profile/cards/link-2-dark.svg" /><img src="profile/cards/link-3-dark.svg" /><img src="profile/cards/link-4-dark.svg" /></div>
    <img src="profile/cards/footer-dark.svg" width="100%" />
  </div></div>
  <div class="col light"><div class="wrap">
    <h3>Light Mode</h3>
    <img src="profile/cards/header-light.svg" width="100%" />
    <img src="profile/cards/about-light.svg" width="100%" />
    <img src="profile/cards/stack-light.svg" width="100%" />
    <div class="pair"><img src="profile/cards/stats-light.svg" /><img src="profile/cards/languages-light.svg" /></div>
    <img src="profile/cards/streak-light.svg" width="100%" />
    <img src="profile/cards/projects-heading-light.svg" width="100%" />
    <div class="pair"><img src="profile/cards/project-1-light.svg" /><img src="profile/cards/project-2-light.svg" /></div>
    <div class="pair"><img src="profile/cards/project-3-light.svg" /><img src="profile/cards/project-4-light.svg" /></div>
    <div class="quad"><img src="profile/cards/link-1-light.svg" /><img src="profile/cards/link-2-light.svg" /><img src="profile/cards/link-3-light.svg" /><img src="profile/cards/link-4-light.svg" /></div>
    <img src="profile/cards/footer-light.svg" width="100%" />
  </div></div>
</body>
</html>`;

  fs.writeFileSync(path.resolve("preview.html"), previewHtml, "utf8");
  console.log(`Rendered 30 SVG cards (light + dark), README.md, and preview.html successfully.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
