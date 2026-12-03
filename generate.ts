// Generates pixel-art README SVGs from live GitHub data.
// Run: GITHUB_TOKEN=... node generate.ts [outDir]   (Node 23.6+ strips types)
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { bitmap, px, pxw, streaks, type Day } from "./lib.ts";

const LOGIN = process.env.LOGIN ?? "lankyjo";
const TOKEN = process.env.GITHUB_TOKEN;
const OUT = process.argv[2] ?? "assets";
if (!TOKEN) throw new Error("GITHUB_TOKEN is required");

async function gh(path: string, body?: unknown): Promise<any> {
  const res = await fetch(`https://api.github.com${path}`, {
    method: body ? "POST" : "GET",
    headers: { authorization: `bearer ${TOKEN}`, accept: "application/vnd.github+json", "user-agent": "readme-gen" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const MONO = "ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";
const r = (x: number, y: number, w: number, h: number, fill: string, extra = "") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${extra}/>`;
const svg = (w: number, h: number, body: string, css = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges"><style>text{font-family:${MONO}}${css}</style>${body}</svg>`;

// ---------- data ----------
const q = `query($login:String!){user(login:$login){name login bio avatarUrl(size:24) pinnedItems(first:6,types:REPOSITORY){nodes{... on Repository{name url description stargazerCount primaryLanguage{name color}}}}
  repositories(first:100,ownerAffiliations:OWNER,isFork:false,privacy:PUBLIC,orderBy:{field:PUSHED_AT,direction:DESC}){
    totalCount nodes{name description stargazerCount primaryLanguage{name color} languages(first:10){edges{size node{name color}}}}}
  contributionsCollection{restrictedContributionsCount totalRepositoriesWithContributedCommits contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}}}`;
const [{ data }, search] = await Promise.all([
  gh("/graphql", { query: q, variables: { login: LOGIN } }),
  gh(`/search/commits?q=author:${LOGIN}+user:${LOGIN}+merge:false&sort=author-date&per_page=12`),
]);
const u = data.user;
const repos: any[] = u.repositories.nodes;
const commits: { repo: string; msg: string }[] = search.items.map((c: any) => ({ repo: c.repository.name, msg: c.commit.message.split("\n")[0] }));
// 24px avatar, shown at 96px with pixelated scaling: GitHub blocks external images inside SVG, so embed it.
const avatar = Buffer.from(await (await fetch(u.avatarUrl)).arrayBuffer()).toString("base64");

const langs = new Map<string, { size: number; color: string }>();
for (const rp of repos)
  for (const e of rp.languages.edges) {
    const l = langs.get(e.node.name) ?? { size: 0, color: e.node.color ?? "#888" };
    l.size += e.size;
    langs.set(e.node.name, l);
  }
const topLangs = [...langs].sort((a, b) => b[1].size - a[1].size).slice(0, 12);
const langTotal = topLangs.reduce((s, [, l]) => s + l.size, 0);
const days: Day[] = u.contributionsCollection.contributionCalendar.weeks.flatMap((w: any) => w.contributionDays);
const total = u.contributionsCollection.contributionCalendar.totalContributions;
const { current, longest } = streaks(days);

mkdirSync(OUT, { recursive: true });
const write = (name: string, s: string) => writeFileSync(`${OUT}/${name}`, s);

// ---------- room scene (150x70 grid, scaled x6) ----------
function room(): string {
  const W = 150, H = 70, b: string[] = [];
  b.push(r(0, 0, W, H, "#241f36"));
  for (let x = 0; x < W; x += 6) b.push(r(x, 0, 1, 56, "#2a2440"));
  b.push(r(0, 56, W, 14, "#4a3226"), r(0, 56, W, 1, "#6b4a36"));
  for (let y = 60; y < H; y += 4) b.push(r(0, y, W, 1, "#3d291f"));
  // window: night sky, twinkling stars, drifting clouds
  b.push(r(7, 7, 36, 28, "#5b4636"), r(9, 9, 32, 24, "#16203d"), `<g clip-path="url(#win)">`);
  [[12, 12], [20, 15], [30, 11], [36, 18], [15, 22], [26, 25], [38, 13], [33, 27]].forEach(([x, y], i) =>
    b.push(r(x, y, 1, 1, "#fff", ` class="tw" style="animation-delay:${(i * 0.37).toFixed(2)}s"`)));
  b.push(r(31, 20, 5, 5, "#f4e7b0"), r(34, 20, 2, 2, "#16203d"));
  b.push(`<g class="cl">${r(0, 14, 9, 2, "#3a4670")}${r(2, 12, 5, 2, "#3a4670")}${r(14, 26, 7, 2, "#2e3960")}</g></g>`);
  b.push(r(24, 9, 2, 24, "#5b4636"), r(9, 20, 32, 2, "#5b4636"), r(5, 35, 40, 2, "#6b5242"));
  // name sign
  const name = (u.name ?? u.login).toUpperCase(), sw = pxw(name, 1) + 6;
  b.push(r(75 - sw / 2, 2, sw, 10, "#e8dcc0"), r(75 - sw / 2, 11, sw, 1, "#b9a985"), px(name, 75 - sw / 2 + 3, 4.5, 1, "#2a2233"));
  // lamp with flickering light
  b.push(`<polygon class="fl" points="46,30 40,47 58,47 50,30" fill="#ffd86b" opacity=".12"/>`);
  b.push(r(46, 26, 5, 4, "#e0b84a"), r(48, 30, 1, 16, "#3a3a3a"), r(45, 45, 7, 1, "#3a3a3a"));
  // desk
  b.push(r(38, 46, 62, 3, "#7a5233"), r(38, 46, 62, 1, "#93663f"), r(40, 49, 3, 7, "#5e3f27"), r(95, 49, 3, 7, "#5e3f27"));
  // monitor scrolling latest commits
  b.push(r(57, 15, 42, 27, "#0f0f14"), r(59, 17, 38, 23, "#07140c"), r(76, 42, 4, 3, "#0f0f14"), r(71, 45, 14, 1, "#0f0f14"));
  const lines = commits.flatMap((c) => [
    `<tspan fill="#3fb950">$ ${esc(cut(c.repo, 26))}</tspan>`,
    `<tspan fill="#c9d1d9">  ${esc(cut(c.msg, 28))}</tspan>`,
  ]);
  const block = (off: number) => lines.map((l, i) => `<text x="60" y="${21 + off + i * 3}" font-size="2">${l}</text>`).join("");
  const blockH = lines.length * 3;
  b.push(`<g clip-path="url(#scr)"><g class="sc">${block(0)}${block(blockH)}</g></g>`);
  b.push(r(59, 17, 38, 2, "#07140c"), `<text x="60" y="18.6" font-size="1.6" fill="#3fb950" opacity=".7">git log --author=${esc(LOGIN)}</text>`);
  // keyboard, mug with steam
  b.push(r(64, 44, 26, 2, "#2b2b33"), r(65, 44, 24, 1, "#44444f"));
  // bookshelf: one book per language, height by share
  b.push(r(114, 22, 32, 1, "#6b5242"), r(114, 38, 32, 1, "#6b5242"));
  let bx = 115, shelf = 22;
  for (const [, l] of topLangs) {
    const h = Math.round(5 + 9 * Math.sqrt(l.size / langTotal));
    if (bx > 142) { bx = 115; shelf = 38; }
    b.push(r(bx, shelf - h, 2, h, l.color), r(bx, shelf - h + 1, 2, 1, "#00000033"));
    bx += 3;
  }
  // plant
  b.push(r(13, 50, 8, 6, "#a0522d"), r(12, 50, 10, 1, "#b5653a"));
  [[16, 42, 2, 8], [13, 44, 3, 2], [18, 41, 3, 2], [12, 46, 2, 2], [19, 45, 3, 2]].forEach(([x, y, w, h]) => b.push(r(x, y, w, h, "#3f8f4f")));
  // sleeping cat with wagging tail
  b.push(r(124, 59, 12, 5, "#e08a3c"), r(133, 56, 6, 5, "#e08a3c"), r(133, 55, 1, 1, "#e08a3c"), r(138, 55, 1, 1, "#e08a3c"),
    r(135, 58, 1, 1, "#3a2a1a"), r(137, 58, 1, 1, "#3a2a1a"), r(127, 60, 4, 1, "#c26f28"));
  b.push(`<g class="tail">${r(119, 61, 5, 2, "#e08a3c")}${r(118, 59, 2, 3, "#e08a3c")}</g>`);
  b.push(`<g class="z">${px("Z", 140, 50, 0.7, "#c9d1d9")}</g>`);
  // dev on a chair, legs crossed, facing the monitor, sipping coffee
  const skin = "#8d5524", hood = "#141418", hoodD = "#2a2a33", pants = "#2b2f3a", mug = "#e6e6e6";
  b.push(`<g transform="translate(6 0)">`);
  b.push(r(104, 47, 12, 2, "#4b4b5c"), r(115, 35, 2, 13, "#4b4b5c"), r(109, 49, 2, 5, "#4b4b5c"), r(105, 54, 10, 1, "#4b4b5c"),
    r(105, 55, 1, 1, "#111"), r(114, 55, 1, 1, "#111"));
  b.push(r(100, 45, 8, 3, pants), r(100, 48, 2, 7, pants), r(98, 54, 4, 2, "#f0f0f0"));
  b.push(`<g class="foot">${r(99, 43, 9, 3, "#353a48")}${r(96, 44, 3, 5, "#353a48")}${r(94, 48, 3, 2, "#f0f0f0")}</g>`);
  b.push(r(107, 36, 7, 11, hood), r(112, 34, 3, 4, hoodD), r(108, 38, 1, 3, "#d0d0d0"), r(110, 38, 1, 3, "#d0d0d0"));
  b.push(r(106, 29, 7, 7, skin), r(106, 28, 7, 2, "#1a1a1a"), r(112, 28, 2, 5, "#1a1a1a"), r(107, 31, 1, 1, "#1a1a1a"), r(111, 32, 1, 1, "#6e4019"));
  b.push(r(108, 37, 3, 5, hoodD));
  b.push(`<g class="rest">${r(103, 41, 6, 2, hoodD)}${r(102, 40, 2, 2, skin)}${r(98, 38, 4, 4, mug)}${r(99, 38, 2, 1, "#6b3e1f")}`
    + [0, 1.2].map((dl, i) => r(98 + i * 2, 35, 1, 2, "#ffffff", ` class="st" style="animation-delay:${dl}s"`)).join("") + `</g>`);
  b.push(`<g class="sip">${r(105, 35, 2, 7, hoodD)}${r(104, 33, 2, 2, skin)}${r(102, 30, 3, 4, mug)}</g>`);
  b.push(`</g>`);
  const css = `.tw{animation:tw 2.4s steps(2) infinite}@keyframes tw{50%{opacity:.2}}
.cl{animation:cl 40s linear infinite}@keyframes cl{from{transform:translateX(-10px)}to{transform:translateX(44px)}}
.fl{animation:fl 3s steps(1) infinite}@keyframes fl{0%,100%{opacity:.12}48%{opacity:.06}52%{opacity:.14}}
.sc{animation:sc ${commits.length * 2.5}s linear infinite}@keyframes sc{to{transform:translateY(-${blockH}px)}}
.st{animation:st 2.4s linear infinite}@keyframes st{from{transform:translateY(0);opacity:.7}to{transform:translateY(-5px);opacity:0}}
.rest{animation:rest 6s steps(1) infinite}@keyframes rest{0%,93%{opacity:1}70%{opacity:0}}
.sip{opacity:0;animation:sip 6s steps(1) infinite}@keyframes sip{0%,93%{opacity:0}70%{opacity:1}}
.foot{transform-box:fill-box;transform-origin:100% 0;animation:foot 1.2s steps(2) infinite}@keyframes foot{50%{transform:rotate(6deg)}}
.tail{transform-box:fill-box;transform-origin:100% 100%;animation:tail 1.6s steps(2) infinite}@keyframes tail{50%{transform:rotate(-12deg)}}
.z{animation:z 3s linear infinite}@keyframes z{from{transform:translate(0,0);opacity:1}to{transform:translate(3px,-6px);opacity:0}}`;
  const defs = `<defs><clipPath id="win"><rect x="9" y="9" width="32" height="24"/></clipPath><clipPath id="scr"><rect x="59" y="19" width="38" height="21"/></clipPath></defs>`;
  return svg(900, 420, `<rect width="900" height="420" rx="12" fill="#241f36"/><g transform="scale(6)">${defs}${b.join("")}</g>`, css);
}

// AMOLED monotone: black surfaces and white text; color only for data (stats, graph, languages, identicons, avatar).
const ACCENT = "#7d93ab"; // dusty steel blue

// ---------- profile card ----------
function card(): string {
  const b: string[] = [r(0, 0, 900, 250, "#000", ' rx="10" stroke="#262626"')];
  b.push(r(28, 28, 104, 104, "#fff"), r(32, 32, 96, 96, "#0a0a0a"));
  b.push(`<image x="32" y="32" width="96" height="96" style="image-rendering:pixelated" href="data:image/png;base64,${avatar}"/>`);
  b.push(px("> WHOAMI", 160, 30, 3, "#fff"), px(u.name ?? u.login, 160, 56, 5, "#fff"));
  b.push(px("TYPESCRIPT ENGINEER", 160, 94, 3, "#d4d4d4"));
  b.push(`<text x="160" y="128" font-size="13" fill="#737373">@${esc(u.login)}</text>`);
  const stats: [string, number][] = [["CONTRIBS/YR", total], ["PRIVATE/YR", u.contributionsCollection.restrictedContributionsCount], ["ACTIVE REPOS/YR", u.contributionsCollection.totalRepositoriesWithContributedCommits], ["PUBLIC REPOS", u.repositories.totalCount]];
  stats.forEach(([k, v], i) => {
    const x = 28 + i * 214;
    b.push(r(x, 152, 202, 74, "#0a0a0a", ' stroke="#262626"'), px(String(v), x + 14, 166, 5, "#fff"), px(k, x + 14, 202, 2, ACCENT));
  });
  return svg(900, 250, b.join(""));
}

// ---------- language bar ----------
function langbar(): string {
  const b: string[] = [px("> LANGUAGES ON THE SHELF", 0, 4, 3, "#fff")];
  let x = 0;
  topLangs.forEach(([, l], i) => {
    const w = Math.max(4, Math.round((l.size / langTotal) * 900));
    b.push(r(x, 30, w, 14, l.color, ` class="g" style="animation-delay:${i * 0.12}s"`));
    x += w;
  });
  topLangs.slice(0, 8).forEach(([n, l], i) => {
    const lx = (i % 4) * 225, ly = 66 + Math.floor(i / 4) * 22;
    b.push(r(lx, ly - 9, 10, 10, l.color), `<text x="${lx + 16}" y="${ly}" font-size="13" fill="#e5e5e5">${esc(n)} <tspan fill="#737373">${((l.size / langTotal) * 100).toFixed(1)}%</tspan></text>`);
  });
  return svg(900, 110, b.join(""), `.g{animation:g .5s both}@keyframes g{from{opacity:0}}`);
}

const header = (t: string) =>
  svg(900, 30, px(`> ${t}`, 0, 6, 3, "#fff") + r(pxw(`> ${t}`, 3) + 8, 6, 9, 15, "#fff", ' class="c"'), `.c{animation:c 1s steps(1) infinite}@keyframes c{50%{opacity:0}}`);

// ---------- project card with name-hash identicon ----------
function project(rp: any): string {
  let h = 0;
  for (const c of rp.name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const hue = h % 360, b: string[] = [r(0, 0, 440, 130, "#000", ' rx="10" stroke="#262626"'), r(18, 18, 66, 66, "#0a0a0a")];
  for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++)
    if ((h >> (y * 3 + x)) & 1) for (const xx of x === 2 ? [2] : [x, 4 - x]) b.push(r(26 + xx * 10, 26 + y * 10, 10, 10, `hsl(${hue} 70% 60%)`));
  b.push(`<text x="100" y="38" font-size="16" font-weight="bold" fill="#fff">${esc(rp.name)}</text>`);
  const ls = [""];
  for (const w of (rp.description ?? "Work in progress.").split(" ")) {
    const next = `${ls.at(-1)} ${w}`.trim();
    if (next.length > 40) ls.push(w); else ls[ls.length - 1] = next;
  }
  ls.slice(0, 3).forEach((l, i) => b.push(`<text x="100" y="${60 + i * 18}" font-size="12.5" fill="#a3a3a3">${esc(i === 2 && ls.length > 3 ? cut(l, 38) + "…" : l)}</text>`));
  const lang = rp.primaryLanguage;
  if (lang) b.push(r(100, 108, 10, 10, lang.color ?? "#888"), `<text x="116" y="117" font-size="12" fill="#a3a3a3">${esc(lang.name)}</text>`);
  if (rp.stargazerCount) b.push(px(`+${rp.stargazerCount}`, 400, 108, 2, "#fff"));
  return svg(440, 130, b.join(""));
}

// ---------- contribution grid + streaks ----------
function streak(): string {
  const weeks = 30, recent = days.slice(-weeks * 7), max = Math.max(1, ...recent.map((d) => d.contributionCount));
  const col = ["#141414", "#1f2a36", "#34465a", "#4f6780", "#7d93ab"];
  const b: string[] = [r(0, 0, 900, 170, "#000", ' rx="10" stroke="#262626"')];
  recent.forEach((d, i) => {
    const lvl = d.contributionCount ? Math.ceil((d.contributionCount / max) * 4) : 0, w = Math.floor(i / 7);
    b.push(r(24 + w * 16, 26 + (i % 7) * 16, 13, 13, col[lvl], ` class="d" style="animation-delay:${(w * 0.04).toFixed(2)}s"`));
  });
  ([["CURRENT STREAK", `${current} DAYS`], ["LONGEST STREAK", `${longest} DAYS`], ["THIS YEAR", String(total)]] as const).forEach(([k, v], i) =>
    b.push(px(k, 560, 26 + i * 44, 2, ACCENT), px(v, 560, 40 + i * 44, 3, "#fff")));
  return svg(900, 170, b.join(""), `.d{animation:d .4s both}@keyframes d{from{opacity:0}}`);
}

write("room.svg", room());
// ---------- pixel social buttons ----------
const SOCIALS = [
  { file: "s-x.svg", label: "X.COM", href: "https://x.com/thelankyjo", fill: "#fff",
    icon: ["110000001", "011000010", "001100100", "000111000", "000011000", "000101100", "001000110", "010000011", "100000001"] },
  { file: "s-ig.svg", label: "INSTAGRAM", href: "https://instagram.com/lankyjodev", fill: "#fff",
    icon: ["011111110", "100000001", "100000101", "100111001", "101000101", "100111001", "100000001", "011111110"] },
  { file: "s-mail.svg", label: "EMAIL", href: "mailto:ikejijoshua69@gmail.com", fill: "#fff",
    icon: ["111111111", "110000011", "101000101", "100101001", "100010001", "100000001", "111111111"] },
];
function social(s: (typeof SOCIALS)[number]): string {
  const w = 62 + pxw(s.label, 3), u = 3, top = (48 - s.icon.length * u) / 2;
  return svg(w, 48, r(0.5, 0.5, w - 1, 47, "#000", ' rx="8" stroke="#262626"') + bitmap(s.icon, 16, top, u, s.fill) + px(s.label, 50, 17, 3, "#fff"));
}

write("card.svg", card());
for (const so of SOCIALS) write(so.file, social(so));
write("langs.svg", langbar());
write("h-projects.svg", header("PROJECTS"));
write("h-activity.svg", header("ACTIVITY"));
write("streak.svg", streak());
// Featured = pinned repos on the GitHub profile, so pinning there changes the README on the next run.
const featured: any[] = u.pinnedItems.nodes;
for (const f of readdirSync(OUT)) if (/^p\d+\.svg$/.test(f)) rmSync(`${OUT}/${f}`);
featured.forEach((rp, i) => write(`p${i + 1}.svg`, project(rp)));

const cards = featured.map((rp, i) => `<a href="${rp.url}"><img src="${OUT}/p${i + 1}.svg" width="49%"></a>`).join("\n");
writeFileSync("README.md", `<p align="center"><img src="${OUT}/room.svg" width="100%"></p>
<p align="center"><sub>The monitor shows my latest public commits. The shelf holds one book per language. Updated daily.</sub></p>

<img src="${OUT}/card.svg" width="100%">

<p align="center">
${SOCIALS.map((so) => `<a href="${so.href}"><img src="${OUT}/${so.file}" height="48"></a>`).join("\n")}
</p>

<img src="${OUT}/langs.svg" width="100%">

<img src="${OUT}/h-projects.svg" width="100%">

<p align="center">
${cards}
</p>

<img src="${OUT}/h-activity.svg" width="100%">

<img src="${OUT}/streak.svg" width="100%">
`);
console.log(`ok: ${commits.length} commits, ${topLangs.length} langs, ${featured.length} projects, streak ${current}/${longest}, total ${total}`);
