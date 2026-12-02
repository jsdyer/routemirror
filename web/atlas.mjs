import {atlasAxes, atlasView, lead, pointClass, pointStyle} from "./atlas-model.mjs";
import {appParams, dayNames, directionName, routePath} from "./model.mjs";

const by = id => document.getElementById(id);
const text = (id, value) => { by(id).textContent = value; };
const profile = route => new URL(routePath(route), import.meta.url).href;
const routeSwitch = by("route-switch");
const limit = Number(by("peak-atlas").dataset.limit);
const years = by("atlas-year"), periods = by("atlas-period"), axes = by("atlas-axis"), routes = by("atlas-route");
const [yearDefault, periodDefault, axisDefault] = [years.value,periods.value,axes.value];

function setChoice(select, value, fallback) {
  select.value = [...select.options].some(option => option.value === value) ? value : fallback;
}

function setup(data) {
  let points = [], axis;
  function selectRoute(route) {
    const p = points.find(row => row.route === route);
    routes.value = p?.route || "";
    if (routeSwitch) {
      const [season, day] = periods.value.split("|");
      const query = new URLSearchParams(appParams(routes.value, years.value, season, day));
      query.set("view", "route");
      routeSwitch.href = "?" + query;
    }
    for (const dot of by("map-dots").children) {
      dot.setAttribute("aria-current", String(dot.dataset.route === route));
    }
    by("route-values").hidden = !p;
    by("route-pin").hidden = !p;
    text("readout-title", p ? "Route " + p.route : "No complete route pairs");
    text("map-selection", p ? "Route " + p.route + " · AM " + lead(p.am,axis) + " · PM " + lead(p.pm,axis) : "No complete route pairs");
    if (!p) return;
    by("route-pin").style.cssText = pointStyle(p,limit);
    by("route-pin").firstElementChild.textContent = p.route;
    text("atlas-pattern", p.pattern);
    text("am-lead", lead(p.am,axis));
    text("pm-lead", lead(p.pm,axis));
    text("first-dir", directionName(axis[0]));
    text("second-dir", directionName(axis[1]));
    ["first-am","second-am","first-pm","second-pm"].forEach((id, i) => text(id, p.values[i].toFixed(1) + "%"));
    by("atlas-profile").href = profile(p.route);
    text("atlas-profile", "Read the Route " + p.route + " record");
  }

  function render(preferred) {
    const [s,d] = periods.value.split("|");
    const label = s + " " + (dayNames[d] || d) + " · " + years.value;
    const view = atlasView(data, years.value, s,d,axes.value);
    points = view.points;
    axis = atlasAxes[axes.value];
    const [a,b] = axis.map(directionName);
    text("map-date", label);
    text("atlas-caption", label + " · " + a + " / " + b);
    text("pm-up",b); text("pm-down",a);
    text("am-left","← " + a + " " + limit); text("am-right",limit + " " + b + " →");
    text("q-nw", "AM " + axis[0][0] + " · PM " + axis[1][0]); text("q-ne","Both " + axis[1][0]);
    text("q-sw","Both " + axis[0][0]); text("q-se","AM " + axis[1][0] + " · PM " + axis[0][0]);
    const dots = document.createDocumentFragment(), rows = document.createDocumentFragment();
    for (const p of points) {
      const dot = document.createElement("a");
      dot.href = profile(p.route); dot.tabIndex = -1;
      dot.className = "map-dot " + pointClass(p); dot.dataset.route = p.route;
      dot.style.cssText = pointStyle(p,limit); dot.title = "Route " + p.route;
      dot.setAttribute("aria-label",dot.title); dots.append(dot);
      const tr = document.createElement("tr"), th = document.createElement("th");
      th.scope = "row";
      const link = document.createElement("a"); link.href = profile(p.route); link.textContent = dot.title;
      th.append(link); tr.append(th);
      for (const value of [lead(p.am,axis), lead(p.pm,axis), p.pattern]) {
        const cell = document.createElement("td"); cell.textContent = value; tr.append(cell);
      }
      rows.append(tr);
    }
    by("map-dots").replaceChildren(dots);
    by("atlas-rows").replaceChildren(rows);
    routes.replaceChildren(...points.map(p => new Option("Route " + p.route,p.route)));
    routes.disabled = !points.length;
    const fallback = points.find(p => p.route === "555") || points[0];
    selectRoute(points.some(p => p.route === preferred) ? preferred : fallback?.route);
    text("atlas-count", points.length + " routes plotted. " + view.missing + " more on this axis lack a complete pair of morning and afternoon measurements.");
  }

  function fromUrl() {
    const params = new URL(location.href).searchParams;
    setChoice(years,params.get("year"),yearDefault);
    setChoice(periods,params.get("period"),periodDefault);
    setChoice(axes,params.get("axis"),axisDefault);
    render(params.get("route"));
  }
  function save() {
    const url = new URL(location.href);
    if (routeSwitch) url.searchParams.set("view", "network");
    for (const [name,input] of [["year",years],["period",periods],["axis",axes],["route",routes]]) {
      if (input.value) url.searchParams.set(name,input.value);
      else url.searchParams.delete(name);
    }
    history.replaceState(null,"",url);
  }
  fromUrl();
  document.querySelectorAll(".atlas-filters").forEach(el => {el.hidden = false;});
  for (const input of [years,periods,axes]) {
    input.addEventListener("change", () => { render(routes.value); save(); });
  }
  routes.addEventListener("change", () => { selectRoute(routes.value); save(); });
  by("map-dots").addEventListener("click",event => {
    const dot = event.target.closest("[data-route]");
    if (!dot || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    selectRoute(dot.dataset.route); save();
  });
  window.addEventListener("popstate", fromUrl);
}

try {
  const response = await fetch(new URL("./data/loads.json",import.meta.url));
  if (!response.ok) throw Error();
  setup(await response.json());
} catch {
  text("atlas-errors","The interactive controls could not load. The published view and route links are available below.");
  by("atlas-errors").hidden = false;
}
