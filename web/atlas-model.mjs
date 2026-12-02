import {compare, directionName, routeOrder} from "./model.mjs";

export const atlasAxes = {ew: ["WEST", "EAST"], ns: ["NORTH", "SOUTH"]};

export function atlasView(data, year, season, day, axisKey) {
  const axis = atlasAxes[axisKey];
  const points = [];
  let missing = 0;
  for (const [route, record] of Object.entries(data.entries[[year, season, day].join("|")] || {})) {
    if (!axis.some(dir => record[dir])) continue;
    const group = compare(record, axis);
    if (!group.complete) {
      missing++;
      continue;
    }
    const [first, second] = axis.map(dir => record[dir]);
    points.push({
      route, am: second[0] - first[0], pm: second[1] - first[1],
      values: [first[0], second[0], first[1], second[1]],
      pattern: group.reversed ? "Reversal" : group.am.leader && group.pm.leader ? "Same direction" : "Tied peak"
    });
  }
  return {points: points.sort((a, b) => routeOrder(a.route, b.route)), missing};
}

export function atlasLimit(data) {
  let max = 0;
  for (const key of Object.keys(data.entries)) {
    for (const axisKey of Object.keys(atlasAxes)) {
      const view = atlasView(data, ...key.split("|"), axisKey);
      for (const p of view.points) max = Math.max(max, Math.abs(p.am), Math.abs(p.pm));
    }
  }
  return Math.max(20, Math.ceil(max / 20) * 20);
}

export function lead(gap, axis) {
  if (!gap) return "Tied";
  const magnitude = Math.abs(gap);
  return directionName(axis[gap > 0 ? 1 : 0]) + " by " + (magnitude < 0.05 ? "<0.1" : magnitude.toFixed(1)) + " pts";
}

export function pointStyle(p, limit) {
  return "left:" + (50 + 50 * p.am / limit) + "%;top:" + (50 - 50 * p.pm / limit) + "%";
}

export function pointClass(p) {
  return p.pattern === "Reversal" ? "reverse" : p.pattern === "Tied peak" ? "tie" : "same";
}
