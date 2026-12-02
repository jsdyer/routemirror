import {atlasAxes, atlasLimit, atlasView, lead, pointClass, pointStyle} from "../web/atlas-model.mjs";
import {conditions, dayNames, directionName, routePath} from "../web/model.mjs";

const esc = x => String(x).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const options = (pairs, selected) => pairs.map(([value, label]) =>
  '<option value="' + esc(value) + '"' + (value === selected ? " selected" : "") + ">" + esc(label) + "</option>").join("");
const periodLabel = (s,d) => s + " " + (dayNames[d] || d);
const percent = x => x.toFixed(1) + "%";

export function atlasPage(data, base = "../../") {
  const limit = atlasLimit(data);
  const years = data.years.slice().sort((a,b) => b-a);
  const periods = conditions(data);
  const choices = [ ["Fall", "MF"], ...periods ];
  let start;
  for (const year of years) {
    for (const [s,d] of choices) {
      for (const axisKey of Object.keys(atlasAxes)) {
        const view = atlasView(data, year, s, d, axisKey);
        if (view.points.length) { start = {year,s,d,axisKey,view}; break; }
      }
      if (start) break;
    }
    if (start) break;
  }
  if (!start) return null;
  const {year,s,d,axisKey,view} = start;
  const axis = atlasAxes[axisKey], [a,b] = axis.map(directionName);
  const selected = view.points.find(p => p.route === "555") || view.points[0];
  const marks = view.points.map(p => '<a href="' + base + routePath(p.route) + '" tabindex="-1" class="map-dot ' + pointClass(p) +
    '" data-route="' + esc(p.route) + '" style="' + pointStyle(p,limit) + '" title="Route ' + esc(p.route) +
    '" aria-label="Route ' + esc(p.route) + '" aria-current="' + (p === selected) + '"></a>').join("");
  const row = p => '<tr><th scope="row"><a href="' + base + routePath(p.route) + '">Route ' + esc(p.route) +
    '</a></th><td>' + esc(lead(p.am,axis)) + '</td><td>' + esc(lead(p.pm,axis)) + '</td><td>' + p.pattern + '</td></tr>';
  return `<section aria-label="Peak-load atlas" id="peak-atlas" data-limit="${limit}">
  <div class="atlas-filters" hidden>
    <label>Year<select id="atlas-year">${options(years.map(y=>[y,y]),year)}</select></label>
    <label>Service period<select id="atlas-period">${options(periods.map(([s,d])=>[[s,d].join("|"),periodLabel(s,d)]),[s,d].join("|"))}</select></label>
    <label>Directions<select id="atlas-axis">${options(Object.entries(atlasAxes).map(([key,dirs])=>[key,dirs.map(directionName).join(" / ")]),axisKey)}</select></label>
  </div>
  <p id="atlas-errors" role="status" hidden></p>
  <div class="atlas-desk">
   <div class="map-frame">
    <div class="map-heading"><div><p class="map-date" id="map-date">${esc(periodLabel(s,d))} · ${year}</p><h2>Which way are buses fuller?</h2></div>
    <div class="map-key"><span>Reversal</span><span>Same direction</span><span>Tied peak</span></div></div>
    <p class="map-selection" id="map-selection" aria-live="polite">Route ${esc(selected.route)} · AM ${esc(lead(selected.am,axis))} · PM ${esc(lead(selected.pm,axis))}</p>
    <div class="map-inner">
     <div class="map-top"><span id="pm-up">${b}</span> leads in the afternoon</div>
     <div class="map-space" id="map-space" role="group" aria-label="Bus routes by directional load gap">
      <span class="quad q-nw" id="q-nw">AM ${axis[0][0]} · PM ${axis[1][0]}</span><span class="quad q-ne" id="q-ne">Both ${axis[1][0]}</span>
      <span class="quad q-sw" id="q-sw">Both ${axis[0][0]}</span><span class="quad q-se" id="q-se">AM ${axis[1][0]} · PM ${axis[0][0]}</span>
      <div id="map-dots">${marks}</div><div class="route-pin" id="route-pin" style="${pointStyle(selected,limit)}"><span>${esc(selected.route)}</span></div>
     </div>
     <div class="map-bottom"><span id="pm-down">${a}</span> leads in the afternoon</div>
     <div class="map-axis"><strong id="am-left">← ${a} ${limit}</strong><span>Morning lead</span><strong id="am-right">${limit} ${b} →</strong></div>
    </div>
    <p class="map-scale">Centre lines mark ties. Each grid step is ${limit/4} percentage points. <a href="${esc(data.source)}">TransLink peak-load data</a></p>
   </div>
   <div class="route-readout">
    <h2 id="readout-title">Route ${esc(selected.route)}</h2>
    <label class="atlas-filters" hidden>Inspect route<select id="atlas-route">${options(view.points.map(p=>[p.route,"Route "+p.route]),selected.route)}</select></label>
    <div id="route-values"><p class="outcome" id="atlas-pattern">${selected.pattern}</p>
     <dl class="gap-readings"><dt>Morning lead</dt><dd id="am-lead">${esc(lead(selected.am,axis))}</dd><dt>Afternoon lead</dt><dd id="pm-lead">${esc(lead(selected.pm,axis))}</dd></dl>
     <table class="raw-values"><caption>Peak load factor</caption><thead><tr><th scope="col">Direction</th><th scope="col">AM</th><th scope="col">PM</th></tr></thead><tbody>
     <tr><th scope="row" id="first-dir">${a}</th><td id="first-am">${percent(selected.values[0])}</td><td id="first-pm">${percent(selected.values[2])}</td></tr>
     <tr><th scope="row" id="second-dir">${b}</th><td id="second-am">${percent(selected.values[1])}</td><td id="second-pm">${percent(selected.values[3])}</td></tr></tbody></table>
     <a id="atlas-profile" href="${base}${routePath(selected.route)}">Read the Route ${esc(selected.route)} record</a>
    </div>
   </div>
  </div>
  <p id="atlas-count" aria-live="polite">${view.points.length} routes plotted. ${view.missing} more on this axis lack a complete pair of morning and afternoon measurements.</p>
  <details><summary>Read the directional gaps for all plotted routes</summary><div class="scroll"><table><caption id="atlas-caption">${esc(periodLabel(s,d))} · ${year} · ${a} / ${b}</caption><thead><tr><th scope="col">Route</th><th scope="col">Morning lead</th><th scope="col">Afternoon lead</th><th scope="col">Pattern</th></tr></thead><tbody id="atlas-rows">${view.points.map(row).join("")}</tbody></table></div></details>
</section>`;
}
