const KEEP_DAYS = 90;

function fmt(ms) {
  const s = Math.round(ms / 1000);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  if (h) return `${h}h ${String(m).padStart(2, "0")}m`;
  return m ? `${m}m ${String(s % 60).padStart(2, "0")}s` : `${s}s`;
}
const pad = (n) => String(n).padStart(2, "0");
const localDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Each tab writes its own "t:<date>:<session>" key, so tabs never overwrite
// each other. Sum them per day here.
function byDay(all) {
  const days = {};
  for (const [k, v] of Object.entries(all)) {
    if (!k.startsWith("t:")) continue;
    const date = k.split(":")[1];
    const d = (days[date] ||= {});
    for (const m of METRICS) d[m.key] = (d[m.key] || 0) + (v[m.key] || 0);
  }
  return days;
}

async function prune(all) {
  const cutoff = localDate(new Date(Date.now() - KEEP_DAYS * 864e5));
  const now = Date.now();
  const old = Object.keys(all).filter((k) =>
    (k.startsWith("t:") && k.split(":")[1] < cutoff) ||
    (k.startsWith("e:") && !(all[k].at(-1)?.t > now - 7 * 864e5)));
  if (old.length) await chrome.storage.local.remove(old);
}

function renderDay(days, date) {
  const d = days[date] || {};
  const max = Math.max(1, ...METRICS.map((m) => d[m.key] || 0));
  document.getElementById("metrics").innerHTML = METRICS.map((m) => `
    <div class="row ${m.key === "playing" ? "rec" : ""}">
      <div class="top"><span class="label">${m.label}</span><span class="val">${fmt(d[m.key] || 0)}</span></div>
      <div class="note">${m.note}</div>
      <div class="bar" style="width:${((d[m.key] || 0) / max) * 100}%"></div>
    </div>`).join("");
}

function renderWeek(days) {
  const dates = [];
  for (let i = 0; i < 7; i++) dates.push(localDate(new Date(Date.now() - i * 864e5)));
  const cols = ["playing", "videoTime", "focused", "open"];
  const label = { playing: "Playing", videoTime: "Video time", focused: "Focused", open: "Open" };
  document.getElementById("week").innerHTML =
    `<tr><th>Day</th>${cols.map((c) => `<th>${label[c]}</th>`).join("")}</tr>` +
    dates.map((dt) => `<tr><td>${dt.slice(5)}</td>${cols.map((c) => `<td>${fmt(days[dt]?.[c] || 0)}</td>`).join("")}</tr>`).join("");
}

function renderEvents(all) {
  const evs = Object.entries(all)
    .filter(([k]) => k.startsWith("e:"))
    .flatMap(([k, list]) => list.map((e) => ({ ...e, tab: k.slice(-5) })))
    .sort((a, b) => b.t - a.t)
    .slice(0, 200);
  document.getElementById("events").textContent = evs.map(({ t, type, tab, path, ...rest }) => {
    const time = new Date(t).toLocaleTimeString();
    const extra = Object.entries(rest).map(([k, v]) => `${k}=${v}`).join(" ");
    return `${time} [${tab}] ${type.padEnd(13)} ${path} ${extra}`;
  }).join("\n") || "No events yet. Reload any YouTube tabs that were open before install.";
}

async function main() {
  const all = await chrome.storage.local.get(null);
  await prune(all);
  const days = byDay(all);
  const today = localDate(new Date());
  const select = document.getElementById("day");
  const dates = [...new Set([today, ...Object.keys(days)])].sort().reverse();
  select.innerHTML = dates.map((d) => `<option value="${d}">${d === today ? "Today" : d}</option>`).join("");
  select.onchange = () => renderDay(days, select.value);
  renderDay(days, today);
  renderWeek(days);
  renderEvents(all);

  document.getElementById("export").onclick = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ days, raw: all }, null, 2)], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `youtube-time-${today}.json` });
    a.click();
  };
  document.getElementById("reset").onclick = async () => {
    if (!confirm("Delete all tracked YouTube time?")) return;
    await chrome.storage.local.clear();
    main();
  };
}

main();
