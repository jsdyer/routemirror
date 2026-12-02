import { by, node, row, read, options, comma } from "./ui.mjs";
import { reversals, routeHistory, persistentReversals, appParams, allRoutes, routePath, routeOrder, usableRecord, conditions, dayNames } from "./model.mjs";
const pretty = (d) => d.charAt(0) + d.slice(1).toLowerCase() + "bound",
  pct = (v) => (v == null ? "—" : comma(v) + "%");
try {
  const data = await read("loads");
  const group = (y) =>
    data.entries[[y, by("season").value, by("day").value].join("|")] || {};
  options(
    by("year"),
    data.years
      .slice()
      .reverse()
      .map((y) => [y, y]),
  );
  const contexts = conditions(data);
  options(by("season"), [...new Set(contexts.map(([s])=>s))].map(s=>[s,s]), "Fall");
  options(by("day"), [...new Set(contexts.map(([,d])=>d))].map(d=>[d,dayNames[d] || d]), "MF");
  by("edition").textContent =
    "Transit Service Performance Review " +
    data.edition +
    " · " +
    data.years.join(", ") +
    " · retrieved " +
    data.retrieved;
  function routeButton(route) {
    const button = node("button", route, "tablelink");
    button.type = "button";
    button.addEventListener("click", () => {
      by("route").value = route;
      by("route").dispatchEvent(new Event("change"));
      by("route").focus();
    });
    return button;
  }
  function peakLead(peak) {
    if (!peak) return "Missing";
    return peak.leader ? pretty(peak.leader) + " +" + comma(peak.gap) : "Tied";
  }
  function draw() {
    const year = by("year").value,
      route = by("route").value,
      routes = group(year),
      record = routes[route] || {};
    const ranks = reversals(routes),
      match = ranks.find((r) => r.route === route);
    by("welcome").textContent = "Showing Route " + route + " · " + by("season").value + " " + (dayNames[by("day").value] || by("day").value) + " " + year + ". Change the route or season below.";
    const axis = record.WEST || record.EAST ? "ew" : record.NORTH || record.SOUTH ? "ns" : "";
    const networkParams = new URLSearchParams({view: "network", route, year,
      period: [by("season").value, by("day").value].join("|")});
    if (axis) networkParams.set("axis", axis);
    by("atlas-switch").href = "?" + networkParams;
    by("route-switch").href = "?view=route&" + appParams(route, year, by("season").value, by("day").value);
    by("profile").href = "./" + routePath(route);
    by("profile").textContent = "Read Route " + route + "’s full record";
    const annual = data.annual?.[year]?.[route];
    by("annual").textContent = Number.isFinite(annual?.[0]) ? "Across the full year, TransLink reports " + Math.round(annual[0]).toLocaleString("en-CA") + " boardings on this route." : "Annual boardings are unavailable for this route and year.";
    by("finding").textContent = match
      ? "Route " +
        route +
        " reverses direction. " +
        pretty(match.am) +
        " is busier in the morning by " +
        comma(match.amGap) +
        " percentage points. " +
        pretty(match.pm) +
        " leads in the afternoon by " +
        comma(match.pmGap) +
        " points."
      : "Route " +
        route +
        " · " +
        (!usableRecord(record) ? "No peak measurements are published for these conditions." : Object.values(record).flat().filter(Number.isFinite).length < 4
          ? "Some directional measurements are unavailable."
          : "The busier direction does not reverse in this selection.");
    const directions = Object.keys(record).sort(),
      chart = by("chart");
    chart.replaceChildren();
    const ceiling = Math.max(
      100,
      ...Object.values(record).flat().filter(Number.isFinite),
    );
    for (const [i, period] of ["Morning peak", "Afternoon peak"].entries()) {
      chart.append(node("h3", period));
      for (const d of directions) {
        const wrap = node("div", null, "trackline"),
          bar = node(
            "span",
            null,
            "strip " + (d === directions[0] ? "" : "second"),
          );
        const v = record[d][i];
        bar.style.width = (v == null ? 0 : (60 * v) / ceiling) + "%";
        wrap.append(
          node("span", pretty(d), "direction"),
          bar,
          node("strong", pct(v)),
        );
        chart.append(wrap);
      }
    }
    const groups = data.years.map((year) => ({ year, routes: group(year) }));
    const history = routeHistory(groups, route);
    by("patterns").replaceChildren();
    by("leads").replaceChildren();
    for (const { axis, years } of history) {
      const complete = years.filter((y) => y.complete).length;
      const count = years.filter((y) => y.reversed).length;
      const missing = years.length - complete;
      const prefix = history.length > 1 ? axis.join(" / ") + " · " : "";
      by("patterns").append(node("p", prefix + "Route " + route + " reversed in " +
        count + " of " + complete + " comparable years. " + missing +
        (missing === 1 ? " year has" : " years have") + " missing measurements."));
      for (const y of years.slice().reverse()) {
        const result = !y.complete ? "Incomplete" : y.reversed ? "Reversal" :
          !y.am.leader || !y.pm.leader ? "Tied peak" : "Same leader";
        by("leads").append(row([y.year, peakLead(y.am), peakLead(y.pm), result]));
      }
    }
    const persistent = persistentReversals(groups);
    const repeated = persistent.find((r) => r.route === route);
    if (repeated) {
      const position = 1 + persistent.filter((r) => r.score > repeated.score).length;
      by("patterns").append(node("p", "Its smallest lead was " + comma(repeated.score) +
        " points, ranking " + position + " of " + persistent.length +
        " repeating reversals in this season and day type."));
    }
    by("persistent-count").textContent = persistent.length + " reversals that repeat every year";
    by("persistent").replaceChildren(...persistent.map((r) => {
      const tr = row([r.route, pretty(r.am), pretty(r.pm), comma(r.score)]);
      tr.firstChild.replaceChildren(routeButton(r.route));
      return tr;
    }));
    const rows = [];
    for (const y of data.years.slice().reverse()) {
      const obs = group(y)[route] || {};
      for (const d of Object.keys(obs).sort())
        rows.push(row([y, pretty(d), pct(obs[d][0]), pct(obs[d][1])]));
    }
    by("history").replaceChildren(...rows);
    by("rank").replaceChildren();
    for (const r of ranks) {
      const tr = row([
        r.route,
        pretty(r.am) + " +" + comma(r.amGap),
        pretty(r.pm) + " +" + comma(r.pmGap),
      ]);
      tr.firstChild.replaceChildren(routeButton(r.route));
      by("rank").append(tr);
    }
    by("count").textContent = ranks.length + " directional reversals";
  }
  function updateRoutes(preferred) {
    const routeSet = new Set([...Object.keys(group(by("year").value)), ...Object.keys(data.annual?.[by("year").value] || {})]);
    if (published.has(preferred || by("route").value)) routeSet.add(preferred || by("route").value);
    const routes = [...routeSet].filter(r => published.has(r)).sort(routeOrder);
    options(
      by("route"),
      routes.map((r) => [r, r]),
      preferred || by("route").value || "555",
    );
    draw();
  }
  const published = new Set(allRoutes(data));
  const params = new URLSearchParams(location.search);
  for (const field of ["year","season","day"]) {
    const el = by(field), value = params.get(field);
    if ([...el.options].some(option => option.value === value)) el.value = value;
  }
  by("route").addEventListener("change", () => {
    draw();
    history.replaceState(null,"","?" + appParams(by("route").value,by("year").value,by("season").value,by("day").value));
  });
  for (const id of ["year", "season", "day"])
    by(id).addEventListener("change", () => {
      updateRoutes();
      history.replaceState(null,"","?" + appParams(by("route").value,by("year").value,by("season").value,by("day").value));
    });
  updateRoutes(published.has(params.get("route")) ? params.get("route") : "555");
} catch {
  by("finding").textContent = "The peak-load snapshot could not be loaded.";
}
