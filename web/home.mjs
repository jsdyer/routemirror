const atlas = document.getElementById("peak-atlas");
const networkLink = document.getElementById("atlas-switch");
const routeLink = document.getElementById("route-switch");
const search = new URLSearchParams(location.search);
const view = search.get("view");
const legacyRoute = !view && ["route", "year", "season", "day"].some(field => search.has(field));
const showRoute = !atlas || view === "route" || legacyRoute;

if (atlas) atlas.hidden = showRoute;
document.getElementById("explorer").hidden = !showRoute;
if (showRoute) {
  networkLink.removeAttribute("aria-current");
  if (!atlas) networkLink.hidden = true;
  routeLink.setAttribute("aria-current","page");
  document.getElementById("home-intro").textContent = "Compare the morning and afternoon loads on a Metro Vancouver bus route, then see whether the pattern repeats across years.";
  await import("./app.mjs");
} else {
  networkLink.href = "./";
  await import("./atlas.mjs");
}
