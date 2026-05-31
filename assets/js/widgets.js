/* ==========================================================================
   widgets.js — interactive teaching widgets. Pure math + hand-built SVG.
   Mounts:
     DLH.widgets.mountCompound(id)
     DLH.widgets.mountExpenseCompare(id)
     DLH.widgets.mountOptionPayoff(id)
     DLH.widgets.mountTradeSandbox(id)
   No external libraries.
   ========================================================================== */
window.DLH = window.DLH || {};
DLH.widgets = {};

/* ---- small helpers ------------------------------------------------------- */
function dlhMoney(v, dp) {
  dp = dp == null ? 0 : dp;
  var neg = v < 0; v = Math.abs(v);
  var s = v.toLocaleString(undefined, { minimumFractionDigits: dp, maximumFractionDigits: dp });
  return (neg ? "-$" : "$") + s;
}
function dlhScale(d0, d1, r0, r1) {
  return function (v) { return d0 === d1 ? (r0 + r1) / 2 : r0 + (v - d0) / (d1 - d0) * (r1 - r0); };
}
function dlhEl(tag, attrs, kids) {
  var ns = "http://www.w3.org/2000/svg";
  var e = document.createElementNS(ns, tag);
  if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
  if (kids) kids.forEach(function (c) { e.appendChild(c); });
  return e;
}
function dlhText(x, y, str, attrs) {
  var e = dlhEl("text", Object.assign({ x: x, y: y }, attrs || {}));
  e.textContent = str;
  return e;
}
/* "nice" axis tick step */
function dlhNiceStep(range, target) {
  var raw = range / (target || 5);
  var mag = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));
  var norm = raw / mag;
  var step = norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10;
  return step * mag;
}

/* =========================================================================
   1) COMPOUNDING CALCULATOR
   ========================================================================= */
DLH.widgets.mountCompound = function (id) {
  var host = document.getElementById(id);
  if (!host) return;
  host.classList.add("dlh-widget");
  host.innerHTML =
    '<div class="dlh-widget-title">📈 Compounding calculator</div>' +
    '<div class="dlh-widget-sub">See how a one-time amount plus monthly contributions can snowball over time.</div>' +
    '<div class="dlh-controls">' +
      field("Starting amount ($)", id + "-p", 5000, 0, 1000000, 100) +
      field("Monthly contribution ($)", id + "-c", 200, 0, 50000, 25) +
      field("Annual return (%)", id + "-r", 7, 0, 20, 0.5) +
      field("Years", id + "-y", 30, 1, 60, 1) +
    '</div>' +
    '<div class="dlh-results" id="' + id + '-out"></div>' +
    '<svg class="dlh-chart" id="' + id + '-svg" viewBox="0 0 640 300" role="img" aria-label="Growth over time"></svg>' +
    '<p class="dlh-muted" style="font-size:.8rem">The shaded lower band is the money you put in; everything above it is growth the market did for you.</p>';

  function field(label, fid, val, min, max, step) {
    return '<div class="dlh-field"><label for="' + fid + '">' + label + '</label>' +
      '<input type="number" id="' + fid + '" value="' + val + '" min="' + min + '" max="' + max + '" step="' + step + '"></div>';
  }

  var ids = ["-p", "-c", "-r", "-y"].map(function (s) { return document.getElementById(id + s); });
  ids.forEach(function (inp) { inp.addEventListener("input", recompute); });

  function recompute() {
    var P = +ids[0].value || 0, C = +ids[1].value || 0, r = (+ids[2].value || 0) / 100, Y = Math.max(1, Math.min(60, +ids[3].value || 1));
    var rm = r / 12;
    var bal = P, contributed = P;
    var pts = [{ x: 0, bal: bal, contrib: contributed }];
    for (var m = 1; m <= Y * 12; m++) {
      bal = bal * (1 + rm) + C;
      contributed += C;
      if (m % 12 === 0) pts.push({ x: m / 12, bal: bal, contrib: contributed });
    }
    var growth = bal - contributed;
    document.getElementById(id + "-out").innerHTML =
      stat("Final balance", dlhMoney(bal), "brand") +
      stat("You contributed", dlhMoney(contributed), "") +
      stat("Growth (compounding)", dlhMoney(growth), "good");
    drawCompound(document.getElementById(id + "-svg"), pts);
  }
  function stat(k, v, cls) { return '<div class="dlh-stat ' + cls + '"><div class="k">' + k + '</div><div class="v">' + v + '</div></div>'; }

  recompute();
};

function drawCompound(svg, pts) {
  while (svg.firstChild) svg.removeChild(svg.firstChild);
  var W = 640, H = 300, padL = 64, padR = 16, padT = 16, padB = 34;
  var xMax = pts[pts.length - 1].x;
  var yMax = pts[pts.length - 1].bal * 1.05 || 1;
  var x = dlhScale(0, xMax, padL, W - padR);
  var y = dlhScale(0, yMax, H - padB, padT);

  // gridlines + y labels
  var step = dlhNiceStep(yMax, 5);
  for (var g = 0; g <= yMax; g += step) {
    svg.appendChild(dlhEl("line", { x1: padL, y1: y(g), x2: W - padR, y2: y(g), class: "grid-line" }));
    svg.appendChild(dlhText(padL - 8, y(g) + 4, "$" + shortNum(g), { "text-anchor": "end", "font-size": "11" }));
  }
  // x labels
  var xstep = xMax <= 10 ? 2 : xMax <= 30 ? 5 : 10;
  for (var xx = 0; xx <= xMax; xx += xstep) {
    svg.appendChild(dlhText(x(xx), H - padB + 18, xx + "y", { "text-anchor": "middle", "font-size": "11" }));
  }

  // contributed area (lower band)
  var areaC = "M" + x(0) + "," + y(0);
  pts.forEach(function (p) { areaC += " L" + x(p.x) + "," + y(p.contrib); });
  areaC += " L" + x(xMax) + "," + y(0) + " Z";
  svg.appendChild(dlhEl("path", { d: areaC, fill: "var(--ink-faint)", "fill-opacity": ".18" }));

  // growth area (between contrib and balance)
  var areaG = "";
  pts.forEach(function (p, i) { areaG += (i ? " L" : "M") + x(p.x) + "," + y(p.bal); });
  for (var i = pts.length - 1; i >= 0; i--) areaG += " L" + x(pts[i].x) + "," + y(pts[i].contrib);
  areaG += " Z";
  svg.appendChild(dlhEl("path", { d: areaG, fill: "var(--good)", "fill-opacity": ".22" }));

  // balance line
  var lineB = "";
  pts.forEach(function (p, i) { lineB += (i ? " L" : "M") + x(p.x) + "," + y(p.bal); });
  svg.appendChild(dlhEl("path", { d: lineB, fill: "none", stroke: "var(--brand)", "stroke-width": "2.5" }));
  // contributed line
  var lineC = "";
  pts.forEach(function (p, i) { lineC += (i ? " L" : "M") + x(p.x) + "," + y(p.contrib); });
  svg.appendChild(dlhEl("path", { d: lineC, fill: "none", stroke: "var(--ink-faint)", "stroke-width": "1.5", "stroke-dasharray": "4 3" }));

  // axes
  svg.appendChild(dlhEl("line", { x1: padL, y1: padT, x2: padL, y2: H - padB, class: "axis-line" }));
  svg.appendChild(dlhEl("line", { x1: padL, y1: H - padB, x2: W - padR, y2: H - padB, class: "axis-line" }));
}
function shortNum(v) {
  if (v >= 1e6) return (v / 1e6).toFixed(v >= 1e7 ? 0 : 1) + "M";
  if (v >= 1e3) return (v / 1e3).toFixed(0) + "k";
  return v.toFixed(0);
}

/* =========================================================================
   2) ETF EXPENSE-RATIO COMPARISON
   ========================================================================= */
DLH.widgets.mountExpenseCompare = function (id) {
  var host = document.getElementById(id);
  if (!host) return;
  host.classList.add("dlh-widget");
  host.innerHTML =
    '<div class="dlh-widget-title">💸 ETF expense-ratio comparison</div>' +
    '<div class="dlh-widget-sub">A fee that looks tiny can quietly eat a fortune over decades. Compare two funds.</div>' +
    '<div class="dlh-controls">' +
      f("Amount invested ($)", id + "-amt", 50000, 0, 5000000, 1000) +
      f("Annual return before fees (%)", id + "-ret", 7, 0, 20, 0.5) +
      f("Years", id + "-yrs", 30, 1, 60, 1) +
      f("Fund A expense ratio (%)", id + "-a", 0.03, 0, 3, 0.01) +
      f("Fund B expense ratio (%)", id + "-b", 0.75, 0, 3, 0.01) +
    '</div>' +
    '<div class="dlh-results" id="' + id + '-out"></div>' +
    '<svg class="dlh-chart" id="' + id + '-svg" viewBox="0 0 640 300" role="img" aria-label="Fund value comparison"></svg>';

  function f(label, fid, val, min, max, step) {
    return '<div class="dlh-field"><label for="' + fid + '">' + label + '</label>' +
      '<input type="number" id="' + fid + '" value="' + val + '" min="' + min + '" max="' + max + '" step="' + step + '"></div>';
  }

  var inA = ["-amt", "-ret", "-yrs", "-a", "-b"].map(function (s) { return document.getElementById(id + s); });
  inA.forEach(function (inp) { inp.addEventListener("input", recompute); });

  function series(amount, netr, years) {
    var pts = [], bal = amount;
    pts.push({ x: 0, bal: bal });
    for (var yv = 1; yv <= years; yv++) { bal = bal * (1 + netr); pts.push({ x: yv, bal: bal }); }
    return pts;
  }

  function recompute() {
    var amt = +inA[0].value || 0, ret = (+inA[1].value || 0) / 100, yrs = Math.max(1, Math.min(60, +inA[2].value || 1));
    var erA = (+inA[3].value || 0) / 100, erB = (+inA[4].value || 0) / 100;
    var sA = series(amt, ret - erA, yrs), sB = series(amt, ret - erB, yrs);
    var endA = sA[sA.length - 1].bal, endB = sB[sB.length - 1].bal;
    var gap = endA - endB;
    document.getElementById(id + "-out").innerHTML =
      stat("Fund A ends at", dlhMoney(endA), "good") +
      stat("Fund B ends at", dlhMoney(endB), "") +
      stat("The cheaper fund kept", dlhMoney(Math.abs(gap)), "brand");
    drawTwoLines(document.getElementById(id + "-svg"), sA, sB, ["Fund A (" + (erA * 100).toFixed(2) + "%)", "Fund B (" + (erB * 100).toFixed(2) + "%)"]);
  }
  function stat(k, v, cls) { return '<div class="dlh-stat ' + cls + '"><div class="k">' + k + '</div><div class="v">' + v + '</div></div>'; }

  recompute();
};

function drawTwoLines(svg, sA, sB, labels) {
  while (svg.firstChild) svg.removeChild(svg.firstChild);
  var W = 640, H = 300, padL = 64, padR = 16, padT = 24, padB = 34;
  var xMax = sA[sA.length - 1].x;
  var yMax = Math.max(sA[sA.length - 1].bal, sB[sB.length - 1].bal) * 1.05 || 1;
  var x = dlhScale(0, xMax, padL, W - padR);
  var y = dlhScale(0, yMax, H - padB, padT);

  var step = dlhNiceStep(yMax, 5);
  for (var g = 0; g <= yMax; g += step) {
    svg.appendChild(dlhEl("line", { x1: padL, y1: y(g), x2: W - padR, y2: y(g), class: "grid-line" }));
    svg.appendChild(dlhText(padL - 8, y(g) + 4, "$" + shortNum(g), { "text-anchor": "end", "font-size": "11" }));
  }
  var xstep = xMax <= 10 ? 2 : xMax <= 30 ? 5 : 10;
  for (var xx = 0; xx <= xMax; xx += xstep) svg.appendChild(dlhText(x(xx), H - padB + 18, xx + "y", { "text-anchor": "middle", "font-size": "11" }));

  // fill the gap between the two curves to show the drag
  var fill = "";
  sA.forEach(function (p, i) { fill += (i ? " L" : "M") + x(p.x) + "," + y(p.bal); });
  for (var i = sB.length - 1; i >= 0; i--) fill += " L" + x(sB[i].x) + "," + y(sB[i].bal);
  fill += " Z";
  svg.appendChild(dlhEl("path", { d: fill, fill: "var(--warn)", "fill-opacity": ".15" }));

  function line(s, color, dash) {
    var d = "";
    s.forEach(function (p, i) { d += (i ? " L" : "M") + x(p.x) + "," + y(p.bal); });
    svg.appendChild(dlhEl("path", Object.assign({ d: d, fill: "none", stroke: color, "stroke-width": "2.5" }, dash ? { "stroke-dasharray": dash } : {})));
  }
  line(sB, "var(--ink-faint)", "5 4");
  line(sA, "var(--good)", "");

  // legend
  svg.appendChild(dlhEl("rect", { x: padL + 4, y: 6, width: 12, height: 12, rx: 2, fill: "var(--good)" }));
  svg.appendChild(dlhText(padL + 20, 16, labels[0], { "font-size": "11", fill: "var(--ink)" }));
  svg.appendChild(dlhEl("rect", { x: padL + 150, y: 6, width: 12, height: 12, rx: 2, fill: "var(--ink-faint)" }));
  svg.appendChild(dlhText(padL + 166, 16, labels[1], { "font-size": "11", fill: "var(--ink)" }));

  svg.appendChild(dlhEl("line", { x1: padL, y1: padT, x2: padL, y2: H - padB, class: "axis-line" }));
  svg.appendChild(dlhEl("line", { x1: padL, y1: H - padB, x2: W - padR, y2: H - padB, class: "axis-line" }));
}

/* =========================================================================
   Payoff math (shared by options widget + sandbox)
   Each leg: {kind:'call'|'put'|'stock', side:'long'|'short', strike, premium, entry}
   Returns profit/loss at expiry for underlying price S (per 1 unit/share).
   ========================================================================= */
function dlhLegPayoff(leg, S) {
  var sign = leg.side === "long" ? 1 : -1;
  if (leg.kind === "stock") {
    return sign * (S - leg.entry);
  }
  var intrinsic = leg.kind === "call" ? Math.max(S - leg.strike, 0) : Math.max(leg.strike - S, 0);
  // long option: intrinsic - premium ; short option: premium - intrinsic
  return sign * intrinsic - sign * leg.premium;
}
function dlhComboPayoff(legs, S) {
  var t = 0;
  for (var i = 0; i < legs.length; i++) t += dlhLegPayoff(legs[i], S);
  return t;
}

/* Draw a profit/loss-vs-price chart. series = [{x:price, y:pnl}], extras = markers */
function drawPayoff(svg, series, opts) {
  while (svg.firstChild) svg.removeChild(svg.firstChild);
  opts = opts || {};
  var W = 640, H = 320, padL = 60, padR = 18, padT = 18, padB = 36;
  var xs = series.map(function (p) { return p.x; });
  var ys = series.map(function (p) { return p.y; });
  var xMin = Math.min.apply(null, xs), xMax = Math.max.apply(null, xs);
  var yMin = Math.min.apply(null, ys), yMax = Math.max.apply(null, ys);
  // pad y, ensure zero visible
  var span = (yMax - yMin) || 1;
  yMin = Math.min(yMin, 0) - span * 0.12;
  yMax = Math.max(yMax, 0) + span * 0.12;
  var x = dlhScale(xMin, xMax, padL, W - padR);
  var y = dlhScale(yMin, yMax, H - padB, padT);

  // y gridlines/labels
  var ystep = dlhNiceStep(yMax - yMin, 5);
  var gy = Math.ceil(yMin / ystep) * ystep;
  for (; gy <= yMax; gy += ystep) {
    svg.appendChild(dlhEl("line", { x1: padL, y1: y(gy), x2: W - padR, y2: y(gy), class: "grid-line" }));
    svg.appendChild(dlhText(padL - 8, y(gy) + 4, (gy < 0 ? "-$" : "$") + shortNum(Math.abs(gy)), { "text-anchor": "end", "font-size": "11" }));
  }
  // x labels
  var xstep = dlhNiceStep(xMax - xMin, 6);
  var gx = Math.ceil(xMin / xstep) * xstep;
  for (; gx <= xMax; gx += xstep) {
    svg.appendChild(dlhEl("line", { x1: x(gx), y1: padT, x2: x(gx), y2: H - padB, class: "grid-line" }));
    svg.appendChild(dlhText(x(gx), H - padB + 18, "$" + shortNum(gx), { "text-anchor": "middle", "font-size": "11" }));
  }

  // shade profit (green) above zero and loss (red) below zero, under the curve
  var zeroY = y(0);
  var posPath = "M" + x(series[0].x) + "," + zeroY;
  series.forEach(function (p) { posPath += " L" + x(p.x) + "," + y(Math.max(p.y, 0)); });
  posPath += " L" + x(series[series.length - 1].x) + "," + zeroY + " Z";
  svg.appendChild(dlhEl("path", { d: posPath, fill: "var(--good)", "fill-opacity": ".14" }));
  var negPath = "M" + x(series[0].x) + "," + zeroY;
  series.forEach(function (p) { negPath += " L" + x(p.x) + "," + y(Math.min(p.y, 0)); });
  negPath += " L" + x(series[series.length - 1].x) + "," + zeroY + " Z";
  svg.appendChild(dlhEl("path", { d: negPath, fill: "var(--bad)", "fill-opacity": ".12" }));

  // zero line
  svg.appendChild(dlhEl("line", { x1: padL, y1: zeroY, x2: W - padR, y2: zeroY, class: "zero-line" }));

  // per-leg faint lines
  if (opts.legLines) {
    opts.legLines.forEach(function (s) {
      var d = "";
      s.forEach(function (p, i) { d += (i ? " L" : "M") + x(p.x) + "," + y(p.y); });
      svg.appendChild(dlhEl("path", { d: d, fill: "none", stroke: "var(--ink-faint)", "stroke-width": "1", "stroke-dasharray": "3 3", "stroke-opacity": ".6" }));
    });
  }

  // main payoff line
  var d = "";
  series.forEach(function (p, i) { d += (i ? " L" : "M") + x(p.x) + "," + y(p.y); });
  svg.appendChild(dlhEl("path", { d: d, fill: "none", stroke: "var(--brand)", "stroke-width": "2.75" }));

  // markers (breakevens, strike)
  (opts.markers || []).forEach(function (mk) {
    var mx = x(mk.x);
    svg.appendChild(dlhEl("line", { x1: mx, y1: padT, x2: mx, y2: H - padB, stroke: mk.color || "var(--purple)", "stroke-width": "1.25", "stroke-dasharray": "2 3", "stroke-opacity": ".8" }));
    svg.appendChild(dlhText(mx, padT + 12, mk.label, { "text-anchor": "middle", "font-size": "10.5", fill: mk.color || "var(--purple)", "font-weight": "700" }));
  });

  // axes
  svg.appendChild(dlhEl("line", { x1: padL, y1: padT, x2: padL, y2: H - padB, class: "axis-line" }));
  svg.appendChild(dlhEl("line", { x1: padL, y1: H - padB, x2: W - padR, y2: H - padB, class: "axis-line" }));
  // axis titles
  svg.appendChild(dlhText((padL + W - padR) / 2, H - 4, "Underlying price at expiry", { "text-anchor": "middle", "font-size": "11", fill: "var(--ink-soft)" }));
}

/* build a price axis around a center value */
function dlhPriceAxis(center, halfWidth, n) {
  var lo = Math.max(0, center - halfWidth), hi = center + halfWidth, out = [];
  for (var i = 0; i <= n; i++) out.push(lo + (hi - lo) * i / n);
  return out;
}

/* =========================================================================
   3) OPTIONS PAYOFF CALCULATOR
   ========================================================================= */
DLH.widgets.mountOptionPayoff = function (id) {
  var host = document.getElementById(id);
  if (!host) return;
  host.classList.add("dlh-widget");
  var state = { kind: "call", side: "long" };

  host.innerHTML =
    '<div class="dlh-widget-title">🎯 Options payoff calculator</div>' +
    '<div class="dlh-widget-sub">Profit or loss at expiry, based on intrinsic value. Adjust the trade and watch the shape change.</div>' +
    '<div class="dlh-legbtns">' +
      '<div class="dlh-seg" id="' + id + '-kind"><button data-v="call" class="active">Call</button><button data-v="put">Put</button></div>' +
      '<div class="dlh-seg" id="' + id + '-side"><button data-v="long" class="active">Buy (long)</button><button data-v="short">Sell (short)</button></div>' +
    '</div>' +
    '<div class="dlh-controls">' +
      fld("Strike price ($)", id + "-k", 100, 1, 100000, 1) +
      fld("Premium ($)", id + "-prem", 5, 0, 100000, 0.25) +
    '</div>' +
    '<div class="dlh-results" id="' + id + '-out"></div>' +
    '<svg class="dlh-chart" id="' + id + '-svg" viewBox="0 0 640 320" role="img" aria-label="Option payoff diagram"></svg>' +
    '<p class="dlh-muted" id="' + id + '-plain" style="font-size:.85rem"></p>';

  function fld(label, fid, val, min, max, step) {
    return '<div class="dlh-field"><label for="' + fid + '">' + label + '</label>' +
      '<input type="number" id="' + fid + '" value="' + val + '" min="' + min + '" max="' + max + '" step="' + step + '"></div>';
  }

  wireSeg(id + "-kind", function (v) { state.kind = v; recompute(); });
  wireSeg(id + "-side", function (v) { state.side = v; recompute(); });
  [id + "-k", id + "-prem"].forEach(function (fid) { document.getElementById(fid).addEventListener("input", recompute); });

  function recompute() {
    var K = +document.getElementById(id + "-k").value || 0;
    var prem = +document.getElementById(id + "-prem").value || 0;
    var leg = { kind: state.kind, side: state.side, strike: K, premium: prem };
    var axis = dlhPriceAxis(K, Math.max(K * 0.6, prem * 4, 20), 80);
    var series = axis.map(function (S) { return { x: S, y: dlhLegPayoff(leg, S) }; });

    var breakeven = state.kind === "call" ? K + prem : K - prem;
    drawPayoff(document.getElementById(id + "-svg"), series, {
      markers: [
        { x: K, label: "strike " + dlhMoney(K), color: "var(--purple)" },
        { x: Math.max(0, breakeven), label: "breakeven " + dlhMoney(breakeven), color: "var(--brand-ink)" }
      ]
    });

    // max gain / max loss in words
    var maxGain, maxLoss;
    if (state.kind === "call" && state.side === "long") { maxLoss = "-" + dlhMoney(prem); maxGain = "Unlimited"; }
    else if (state.kind === "call" && state.side === "short") { maxGain = dlhMoney(prem); maxLoss = "Unlimited"; }
    else if (state.kind === "put" && state.side === "long") { maxLoss = "-" + dlhMoney(prem); maxGain = dlhMoney(K - prem) + " (if it goes to $0)"; }
    else { maxGain = dlhMoney(prem); maxLoss = "-" + dlhMoney(K - prem) + " (if it goes to $0)"; }

    document.getElementById(id + "-out").innerHTML =
      '<div class="dlh-stat brand"><div class="k">Breakeven price</div><div class="v">' + dlhMoney(breakeven) + '</div></div>' +
      '<div class="dlh-stat good"><div class="k">Max gain</div><div class="v" style="font-size:1.05rem">' + maxGain + '</div></div>' +
      '<div class="dlh-stat bad"><div class="k">Max loss</div><div class="v" style="font-size:1.05rem">' + maxLoss + '</div></div>';

    document.getElementById(id + "-plain").innerHTML = plainEnglish(state, K, prem, breakeven);
  }

  function plainEnglish(s, K, prem, be) {
    var who = s.side === "long" ? "You paid " + dlhMoney(prem) + " for the right" : "You collected " + dlhMoney(prem) + " and took on the obligation";
    var dir = s.kind === "call" ? "buy at " + dlhMoney(K) : "sell at " + dlhMoney(K);
    var hope = (s.kind === "call") === (s.side === "long") ? "rise above" : "stay below";
    return "<strong>" + who + " to " + dir + ".</strong> You profit if the price moves past your breakeven of " +
      dlhMoney(be) + ". As a " + s.side + " " + s.kind + " holder, you generally want the price to " + hope + " the strike.";
  }

  recompute();
};

function wireSeg(segId, cb) {
  var seg = document.getElementById(segId);
  seg.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    seg.querySelectorAll("button").forEach(function (x) { x.classList.remove("active"); });
    b.classList.add("active");
    cb(b.getAttribute("data-v"));
  });
}

/* =========================================================================
   4) BUILD-YOUR-OWN-TRADE SANDBOX
   ========================================================================= */
DLH.widgets.mountTradeSandbox = function (id) {
  var host = document.getElementById(id);
  if (!host) return;
  host.classList.add("dlh-widget");
  var legs = [];
  var seq = 0;

  host.innerHTML =
    '<div class="dlh-widget-title">🛠️ Build-your-own-trade sandbox</div>' +
    '<div class="dlh-widget-sub">Stack up to 4 positions and see the combined profit/loss at expiry. Try a preset, then tweak it.</div>' +
    '<div class="dlh-legbtns">' +
      '<button class="dlh-btn" data-preset="covered">Covered call</button>' +
      '<button class="dlh-btn" data-preset="protective">Protective put</button>' +
      '<button class="dlh-btn" data-preset="bullspread">Bull call spread</button>' +
      '<button class="dlh-btn ghost" data-preset="clear">Clear</button>' +
    '</div>' +
    '<div id="' + id + '-legs"></div>' +
    '<button class="dlh-btn" id="' + id + '-add" style="margin:6px 0 4px">+ Add a position</button>' +
    '<div class="dlh-results" id="' + id + '-out"></div>' +
    '<svg class="dlh-chart" id="' + id + '-svg" viewBox="0 0 640 320" role="img" aria-label="Combined strategy payoff"></svg>' +
    '<p class="dlh-muted" style="font-size:.8rem">Blue line = your whole position combined. Faint dashed lines = each leg on its own.</p>';

  function addLeg(leg) {
    if (legs.length >= 4) return;
    leg._id = id + "-leg" + (seq++);
    legs.push(leg);
    renderLegs(); recompute();
  }
  function renderLegs() {
    var wrap = document.getElementById(id + "-legs");
    wrap.innerHTML = "";
    legs.forEach(function (leg) {
      var row = document.createElement("div");
      row.className = "dlh-leg-row";
      row.innerHTML =
        sel(leg._id + "-side", ["long", "short"], leg.side, ["Long / Buy", "Short / Sell"]) +
        sel(leg._id + "-kind", ["stock", "call", "put"], leg.kind, ["Stock", "Call", "Put"]) +
        '<label style="font-size:.78rem;color:var(--ink-soft)">' + (leg.kind === "stock" ? "Entry $" : "Strike $") +
          '<input type="number" id="' + leg._id + '-k" value="' + (leg.kind === "stock" ? leg.entry : leg.strike) + '" step="1" style="width:74px;margin-left:4px"></label>' +
        (leg.kind === "stock" ? '' :
          '<label style="font-size:.78rem;color:var(--ink-soft)">Premium $<input type="number" id="' + leg._id + '-prem" value="' + leg.premium + '" step="0.25" style="width:64px;margin-left:4px"></label>') +
        '<button class="rm" title="remove" data-rm="' + leg._id + '">✕</button>';
      wrap.appendChild(row);

      row.querySelector("#" + leg._id + "-side").addEventListener("change", function (e) { leg.side = e.target.value; recompute(); });
      row.querySelector("#" + leg._id + "-kind").addEventListener("change", function (e) { leg.kind = e.target.value; renderLegs(); recompute(); });
      var kEl = row.querySelector("#" + leg._id + "-k");
      kEl.addEventListener("input", function (e) { var v = +e.target.value || 0; if (leg.kind === "stock") leg.entry = v; else leg.strike = v; recompute(); });
      var pEl = row.querySelector("#" + leg._id + "-prem");
      if (pEl) pEl.addEventListener("input", function (e) { leg.premium = +e.target.value || 0; recompute(); });
      row.querySelector(".rm").addEventListener("click", function () {
        legs = legs.filter(function (l) { return l._id !== leg._id; });
        renderLegs(); recompute();
      });
    });
  }
  function sel(elId, vals, cur, labels) {
    var h = '<select id="' + elId + '">';
    vals.forEach(function (v, i) { h += '<option value="' + v + '"' + (v === cur ? " selected" : "") + '>' + labels[i] + '</option>'; });
    return h + '</select>';
  }

  function recompute() {
    var svg = document.getElementById(id + "-svg");
    var out = document.getElementById(id + "-out");
    if (!legs.length) {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      out.innerHTML = '<div class="dlh-stat"><div class="k">Add a position or pick a preset</div><div class="v" style="font-size:1rem">—</div></div>';
      return;
    }
    // center the price axis around strikes/entries
    var refs = legs.map(function (l) { return l.kind === "stock" ? l.entry : l.strike; });
    var center = refs.reduce(function (a, b) { return a + b; }, 0) / refs.length;
    var axis = dlhPriceAxis(center, Math.max(center * 0.6, 30), 120);
    var series = axis.map(function (S) { return { x: S, y: dlhComboPayoff(legs, S) }; });
    var legLines = legs.map(function (l) { return axis.map(function (S) { return { x: S, y: dlhLegPayoff(l, S) }; }); });

    // find breakevens (sign changes) + max/min over the visible window
    var bes = [];
    for (var i = 1; i < series.length; i++) {
      if ((series[i - 1].y < 0 && series[i].y >= 0) || (series[i - 1].y > 0 && series[i].y <= 0)) {
        // linear interpolate
        var a = series[i - 1], b = series[i];
        var t = a.y / (a.y - b.y);
        bes.push(a.x + t * (b.x - a.x));
      }
    }
    var ys = series.map(function (p) { return p.y; });
    var maxG = Math.max.apply(null, ys), maxL = Math.min.apply(null, ys);

    var markers = bes.slice(0, 2).map(function (be) { return { x: be, label: "B/E " + dlhMoney(be), color: "var(--brand-ink)" }; });
    drawPayoff(svg, series, { legLines: legLines, markers: markers });

    out.innerHTML =
      '<div class="dlh-stat good"><div class="k">Max gain (shown range)</div><div class="v" style="font-size:1.05rem">' + dlhMoney(maxG) + '</div></div>' +
      '<div class="dlh-stat bad"><div class="k">Max loss (shown range)</div><div class="v" style="font-size:1.05rem">' + dlhMoney(maxL) + '</div></div>' +
      '<div class="dlh-stat brand"><div class="k">Breakeven price(s)</div><div class="v" style="font-size:1.05rem">' + (bes.length ? bes.slice(0, 2).map(function (b) { return dlhMoney(b); }).join(" & ") : "—") + '</div></div>';
  }

  document.getElementById(id + "-add").addEventListener("click", function () { addLeg({ kind: "call", side: "long", strike: 100, premium: 5, entry: 100 }); });

  host.querySelector(".dlh-legbtns").addEventListener("click", function (e) {
    var b = e.target.closest("[data-preset]"); if (!b) return;
    var p = b.getAttribute("data-preset");
    seq = 0;
    if (p === "clear") legs = [];
    if (p === "covered") legs = [{ kind: "stock", side: "long", entry: 100, strike: 100, premium: 0 }, { kind: "call", side: "short", strike: 105, premium: 3, entry: 100 }];
    if (p === "protective") legs = [{ kind: "stock", side: "long", entry: 100, strike: 100, premium: 0 }, { kind: "put", side: "long", strike: 95, premium: 2, entry: 100 }];
    if (p === "bullspread") legs = [{ kind: "call", side: "long", strike: 100, premium: 5, entry: 100 }, { kind: "call", side: "short", strike: 110, premium: 2, entry: 100 }];
    legs.forEach(function (l) { l._id = id + "-leg" + (seq++); });
    renderLegs(); recompute();
  });

  // start with covered-call preset so there's something to see
  legs = [{ kind: "stock", side: "long", entry: 100, strike: 100, premium: 0, _id: id + "-leg" + (seq++) }, { kind: "call", side: "short", strike: 105, premium: 3, entry: 100, _id: id + "-leg" + (seq++) }];
  renderLegs(); recompute();
};

/* =========================================================================
   ADVANCED — option pricing math (Black–Scholes), binomial trees, Greeks.
   Used by Part 4 modules. r and sigma are decimals (0.20 = 20%); T in years.
   ========================================================================= */

/* Standard normal CDF (Zelen & Severo, ~1e-7) and PDF. */
function dlhNormCDF(x) {
  var t = 1 / (1 + 0.2316419 * Math.abs(x));
  var d = 0.3989422804014327 * Math.exp(-x * x / 2);
  var p = d * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x >= 0 ? 1 - p : p;
}
function dlhNormPDF(x) { return 0.3989422804014327 * Math.exp(-x * x / 2); }

/* Black–Scholes–Merton, no dividend. Returns prices + Greeks (trader-scaled). */
function dlhBSM(S, K, T, r, sigma) {
  S = Math.max(S, 1e-9); K = Math.max(K, 1e-9); T = Math.max(T, 1e-9); sigma = Math.max(sigma, 1e-9);
  var sqrtT = Math.sqrt(T);
  var d1 = (Math.log(S / K) + (r + sigma * sigma / 2) * T) / (sigma * sqrtT);
  var d2 = d1 - sigma * sqrtT;
  var Nd1 = dlhNormCDF(d1), Nd2 = dlhNormCDF(d2), nd1 = dlhNormPDF(d1);
  var disc = Math.exp(-r * T);
  return {
    d1: d1, d2: d2,
    call: S * Nd1 - K * disc * Nd2,
    put: K * disc * dlhNormCDF(-d2) - S * dlhNormCDF(-d1),
    callDelta: Nd1, putDelta: Nd1 - 1,
    gamma: nd1 / (S * sigma * sqrtT),
    vega: S * nd1 * sqrtT / 100,                                            // per +1% vol
    callTheta: (-(S * nd1 * sigma) / (2 * sqrtT) - r * K * disc * Nd2) / 365, // per day
    putTheta: (-(S * nd1 * sigma) / (2 * sqrtT) + r * K * disc * dlhNormCDF(-d2)) / 365,
    callRho: K * T * disc * Nd2 / 100,                                      // per +1% rate
    putRho: -K * T * disc * dlhNormCDF(-d2) / 100
  };
}

/* Generic multi-line plot. series=[{pts:[{x,y}], color, dash, label}] */
function dlhPlot(svg, series, opts) {
  while (svg.firstChild) svg.removeChild(svg.firstChild);
  opts = opts || {};
  var W = 640, H = 300, padL = 62, padR = 16, padT = 24, padB = 38;
  var allY = [], xMin = Infinity, xMax = -Infinity;
  series.forEach(function (s) { s.pts.forEach(function (p) { allY.push(p.y); if (p.x < xMin) xMin = p.x; if (p.x > xMax) xMax = p.x; }); });
  var yMin = Math.min.apply(null, allY), yMax = Math.max.apply(null, allY);
  if (yMin === yMax) { yMax += 1; yMin -= 1; }
  if (opts.includeZero) { yMin = Math.min(yMin, 0); yMax = Math.max(yMax, 0); }
  var pad = (yMax - yMin) * 0.08 || 1; yMin -= pad; yMax += pad;
  var x = dlhScale(xMin, xMax, padL, W - padR);
  var y = dlhScale(yMin, yMax, H - padB, padT);
  var fmtY = opts.fmtY || function (v) { return (+v).toFixed(2); };
  var fmtX = opts.fmtX || function (v) { return "$" + shortNum(v); };
  var ystep = dlhNiceStep(yMax - yMin, 5), gy = Math.ceil(yMin / ystep) * ystep;
  for (; gy <= yMax; gy += ystep) {
    svg.appendChild(dlhEl("line", { x1: padL, y1: y(gy), x2: W - padR, y2: y(gy), class: "grid-line" }));
    svg.appendChild(dlhText(padL - 8, y(gy) + 4, fmtY(gy), { "text-anchor": "end", "font-size": "11" }));
  }
  var xstep = dlhNiceStep(xMax - xMin, 6), gx = Math.ceil(xMin / xstep) * xstep;
  for (; gx <= xMax; gx += xstep) svg.appendChild(dlhText(x(gx), H - padB + 18, fmtX(gx), { "text-anchor": "middle", "font-size": "11" }));
  if (yMin < 0 && yMax > 0) svg.appendChild(dlhEl("line", { x1: padL, y1: y(0), x2: W - padR, y2: y(0), class: "zero-line" }));
  series.forEach(function (s) {
    var d = "";
    s.pts.forEach(function (p, i) { d += (i ? " L" : "M") + x(p.x) + "," + y(p.y); });
    svg.appendChild(dlhEl("path", Object.assign({ d: d, fill: "none", stroke: s.color || "var(--brand)", "stroke-width": "2.5" }, s.dash ? { "stroke-dasharray": s.dash } : {})));
  });
  svg.appendChild(dlhEl("line", { x1: padL, y1: padT, x2: padL, y2: H - padB, class: "axis-line" }));
  svg.appendChild(dlhEl("line", { x1: padL, y1: H - padB, x2: W - padR, y2: H - padB, class: "axis-line" }));
  if (opts.legend) {
    var lx = padL + 4;
    series.forEach(function (s) {
      if (!s.label) return;
      svg.appendChild(dlhEl("rect", { x: lx, y: 8, width: 11, height: 11, rx: 2, fill: s.color }));
      svg.appendChild(dlhText(lx + 15, 17, s.label, { "font-size": "11", fill: "var(--ink)" }));
      lx += 22 + s.label.length * 6.0;
    });
  }
  if (opts.xTitle) svg.appendChild(dlhText((padL + W - padR) / 2, H - 3, opts.xTitle, { "text-anchor": "middle", "font-size": "11", fill: "var(--ink-soft)" }));
}

function _advField(label, fid, val, min, max, step) {
  return '<div class="dlh-field"><label for="' + fid + '">' + label + '</label>' +
    '<input type="number" id="' + fid + '" value="' + val + '" min="' + min + '" max="' + max + '" step="' + step + '"></div>';
}
function _advStat(k, v, cls) { return '<div class="dlh-stat ' + (cls || "") + '"><div class="k">' + k + '</div><div class="v">' + v + '</div></div>'; }

/* ---- Black–Scholes price calculator ------------------------------------- */
DLH.widgets.mountBlackScholes = function (id) {
  var host = document.getElementById(id);
  if (!host) return;
  host.classList.add("dlh-widget");
  host.innerHTML =
    '<div class="dlh-widget-title">🧮 Black–Scholes option-price calculator</div>' +
    '<div class="dlh-widget-sub">The famous formula, made tangible. Change any input and watch the fair price (and the curve) move.</div>' +
    '<div class="dlh-controls">' +
      _advField("Stock price S ($)", id + "-S", 100, 1, 100000, 1) +
      _advField("Strike K ($)", id + "-K", 100, 1, 100000, 1) +
      _advField("Time to expiry (years)", id + "-T", 1, 0.01, 30, 0.05) +
      _advField("Risk-free rate (%)", id + "-r", 5, 0, 25, 0.25) +
      _advField("Volatility (%)", id + "-v", 20, 1, 200, 1) +
    '</div>' +
    '<div class="dlh-results" id="' + id + '-out"></div>' +
    '<svg class="dlh-chart" id="' + id + '-svg" viewBox="0 0 640 300" role="img" aria-label="Option price vs stock price"></svg>' +
    '<p class="dlh-muted" id="' + id + '-plain" style="font-size:.82rem"></p>';
  var fids = ["-S", "-K", "-T", "-r", "-v"].map(function (s) { return document.getElementById(id + s); });
  fids.forEach(function (el) { el.addEventListener("input", recompute); });
  function recompute() {
    var S = +fids[0].value || 0, K = +fids[1].value || 0, T = +fids[2].value || 0.01, r = (+fids[3].value || 0) / 100, v = (+fids[4].value || 1) / 100;
    var b = dlhBSM(S, K, T, r, v);
    document.getElementById(id + "-out").innerHTML =
      _advStat("Call price", dlhMoney(b.call, 2), "good") +
      _advStat("Put price", dlhMoney(b.put, 2), "brand") +
      _advStat("d1", b.d1.toFixed(3), "") +
      _advStat("d2", b.d2.toFixed(3), "");
    // chart: call price + intrinsic, across a band of S
    var lo = Math.max(1, K * 0.4), hi = K * 1.6, n = 80, callPts = [], intr = [];
    for (var i = 0; i <= n; i++) {
      var s = lo + (hi - lo) * i / n;
      callPts.push({ x: s, y: dlhBSM(s, K, T, r, v).call });
      intr.push({ x: s, y: Math.max(s - K, 0) });
    }
    dlhPlot(document.getElementById(id + "-svg"),
      [{ pts: intr, color: "var(--ink-faint)", dash: "5 4", label: "Intrinsic (at expiry)" },
       { pts: callPts, color: "var(--good)", label: "Call value now" }],
      { fmtY: function (v2) { return "$" + shortNum(v2); }, legend: true, xTitle: "Stock price S", includeZero: true });
    document.getElementById(id + "-plain").innerHTML =
      "The green curve is what the call is worth <em>today</em>; the dashed line is its value <em>at expiry</em>. " +
      "The gap between them is <strong>time value</strong> — it shrinks to zero as expiry approaches.";
  }
  recompute();
};

/* ---- The Greeks explorer ------------------------------------------------- */
DLH.widgets.mountGreeks = function (id) {
  var host = document.getElementById(id);
  if (!host) return;
  host.classList.add("dlh-widget");
  var state = { type: "call", greek: "delta" };
  host.innerHTML =
    '<div class="dlh-widget-title">📐 The Greeks explorer</div>' +
    '<div class="dlh-widget-sub">Each Greek measures how the option price reacts to one thing. Pick one and see how it changes with the stock price.</div>' +
    '<div class="dlh-legbtns">' +
      '<div class="dlh-seg" id="' + id + '-type"><button data-v="call" class="active">Call</button><button data-v="put">Put</button></div>' +
      '<div class="dlh-seg" id="' + id + '-greek"><button data-v="delta" class="active">Delta</button><button data-v="gamma">Gamma</button><button data-v="vega">Vega</button><button data-v="theta">Theta</button></div>' +
    '</div>' +
    '<div class="dlh-controls">' +
      _advField("Strike K ($)", id + "-K", 100, 1, 100000, 1) +
      _advField("Time to expiry (years)", id + "-T", 0.5, 0.01, 30, 0.05) +
      _advField("Risk-free rate (%)", id + "-r", 5, 0, 25, 0.25) +
      _advField("Volatility (%)", id + "-v", 25, 1, 200, 1) +
    '</div>' +
    '<div class="dlh-results" id="' + id + '-out"></div>' +
    '<svg class="dlh-chart" id="' + id + '-svg" viewBox="0 0 640 300" role="img" aria-label="Greek vs stock price"></svg>' +
    '<p class="dlh-muted" id="' + id + '-plain" style="font-size:.82rem"></p>';
  wireSeg(id + "-type", function (v) { state.type = v; recompute(); });
  wireSeg(id + "-greek", function (v) { state.greek = v; recompute(); });
  ["-K", "-T", "-r", "-v"].forEach(function (s) { document.getElementById(id + s).addEventListener("input", recompute); });
  var GREEK_INFO = {
    delta: ["Delta", "how much the option moves per $1 move in the stock"],
    gamma: ["Gamma", "how fast delta itself changes — biggest right at the strike"],
    vega:  ["Vega", "price change per +1% of volatility"],
    theta: ["Theta", "price lost per day as time passes (time decay)"]
  };
  function greekVal(b) {
    if (state.greek === "delta") return state.type === "call" ? b.callDelta : b.putDelta;
    if (state.greek === "gamma") return b.gamma;
    if (state.greek === "vega") return b.vega;
    return state.type === "call" ? b.callTheta : b.putTheta;
  }
  function recompute() {
    var K = +document.getElementById(id + "-K").value || 100, T = +document.getElementById(id + "-T").value || 0.01,
        r = (+document.getElementById(id + "-r").value || 0) / 100, v = (+document.getElementById(id + "-v").value || 1) / 100;
    var atK = dlhBSM(K, K, T, r, v);
    document.getElementById(id + "-out").innerHTML =
      _advStat("Delta", (state.type === "call" ? atK.callDelta : atK.putDelta).toFixed(3), "brand") +
      _advStat("Gamma", atK.gamma.toFixed(4), "") +
      _advStat("Vega (per 1%)", atK.vega.toFixed(3), "") +
      _advStat("Theta (per day)", (state.type === "call" ? atK.callTheta : atK.putTheta).toFixed(3), "bad");
    var lo = Math.max(1, K * 0.4), hi = K * 1.6, n = 90, pts = [];
    for (var i = 0; i <= n; i++) { var s = lo + (hi - lo) * i / n; pts.push({ x: s, y: greekVal(dlhBSM(s, K, T, r, v)) }); }
    dlhPlot(document.getElementById(id + "-svg"),
      [{ pts: pts, color: "var(--brand)", label: GREEK_INFO[state.greek][0] + " (" + state.type + ")" }],
      { legend: true, xTitle: "Stock price S", includeZero: true });
    document.getElementById(id + "-plain").innerHTML =
      "<strong>" + GREEK_INFO[state.greek][0] + "</strong> = " + GREEK_INFO[state.greek][1] +
      ". The stats above are measured at-the-money (stock = strike = $" + K + ").";
  }
  recompute();
};

/* ---- Binomial tree (Cox–Ross–Rubinstein) -------------------------------- */
DLH.widgets.mountBinomial = function (id) {
  var host = document.getElementById(id);
  if (!host) return;
  host.classList.add("dlh-widget");
  var state = { type: "call", steps: 2 };
  host.innerHTML =
    '<div class="dlh-widget-title">🌳 Binomial-tree option pricer</div>' +
    '<div class="dlh-widget-sub">Price an option by mapping every path the stock could take, then working backwards. Each circle shows the stock price (top) and the option value (bottom).</div>' +
    '<div class="dlh-legbtns">' +
      '<div class="dlh-seg" id="' + id + '-type"><button data-v="call" class="active">Call</button><button data-v="put">Put</button></div>' +
      '<div class="dlh-seg" id="' + id + '-steps"><button data-v="1">1 step</button><button data-v="2" class="active">2 steps</button><button data-v="3">3 steps</button></div>' +
    '</div>' +
    '<div class="dlh-controls">' +
      _advField("Stock price S ($)", id + "-S", 100, 1, 100000, 1) +
      _advField("Strike K ($)", id + "-K", 100, 1, 100000, 1) +
      _advField("Time to expiry (years)", id + "-T", 1, 0.05, 30, 0.05) +
      _advField("Risk-free rate (%)", id + "-r", 5, 0, 25, 0.25) +
      _advField("Volatility (%)", id + "-v", 20, 1, 200, 1) +
    '</div>' +
    '<div class="dlh-results" id="' + id + '-out"></div>' +
    '<svg class="dlh-chart" id="' + id + '-svg" viewBox="0 0 640 360" role="img" aria-label="Binomial tree"></svg>' +
    '<p class="dlh-muted" id="' + id + '-plain" style="font-size:.82rem"></p>';
  wireSeg(id + "-type", function (v) { state.type = v; recompute(); });
  wireSeg(id + "-steps", function (v) { state.steps = +v; recompute(); });
  ["-S", "-K", "-T", "-r", "-v"].forEach(function (s) { document.getElementById(id + s).addEventListener("input", recompute); });
  function recompute() {
    var S = +document.getElementById(id + "-S").value || 1, K = +document.getElementById(id + "-K").value || 1,
        T = +document.getElementById(id + "-T").value || 1, r = (+document.getElementById(id + "-r").value || 0) / 100,
        v = (+document.getElementById(id + "-v").value || 1) / 100, n = state.steps;
    var dt = T / n, u = Math.exp(v * Math.sqrt(dt)), d = 1 / u, disc = Math.exp(-r * dt);
    var p = (Math.exp(r * dt) - d) / (u - d);
    // stock prices price[s][j], j = number of down-moves
    var price = [], val = [];
    for (var s = 0; s <= n; s++) { price[s] = []; val[s] = []; for (var j = 0; j <= s; j++) price[s][j] = S * Math.pow(u, s - j) * Math.pow(d, j); }
    // terminal payoffs
    for (var j2 = 0; j2 <= n; j2++) val[n][j2] = state.type === "call" ? Math.max(price[n][j2] - K, 0) : Math.max(K - price[n][j2], 0);
    // backward induction
    for (var s2 = n - 1; s2 >= 0; s2--) for (var j3 = 0; j3 <= s2; j3++) val[s2][j3] = disc * (p * val[s2 + 1][j3] + (1 - p) * val[s2 + 1][j3 + 1]);
    document.getElementById(id + "-out").innerHTML =
      _advStat("Option value", dlhMoney(val[0][0], 2), "good") +
      _advStat("Up factor u", u.toFixed(3), "") +
      _advStat("Down factor d", d.toFixed(3), "") +
      _advStat("Risk-neutral p", (p * 100).toFixed(1) + "%", "brand");
    drawTree(document.getElementById(id + "-svg"), price, val, n);
    document.getElementById(id + "-plain").innerHTML =
      "We pretend the stock has a <strong>" + (p * 100).toFixed(1) + "%</strong> chance of the up-move each step (the <em>risk-neutral</em> probability), " +
      "value the option at expiry, then discount back step by step. With more steps this converges to the Black–Scholes price.";
  }
  function drawTree(svg, price, val, n) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var W = 640, H = 360, padL = 30, padR = 70, padT = 30, padB = 24;
    var colW = (W - padL - padR) / n;
    var yTop = padT, yBot = H - padB;
    var ys = {};
    for (var j = 0; j <= n; j++) ys[n + "_" + j] = n === 0 ? (yTop + yBot) / 2 : yTop + (yBot - yTop) * (j / n);
    for (var s = n - 1; s >= 0; s--) for (var k = 0; k <= s; k++) ys[s + "_" + k] = (ys[(s + 1) + "_" + k] + ys[(s + 1) + "_" + (k + 1)]) / 2;
    // edges
    for (var s2 = 0; s2 < n; s2++) for (var k2 = 0; k2 <= s2; k2++) {
      var x1 = padL + s2 * colW, x2 = padL + (s2 + 1) * colW;
      [k2, k2 + 1].forEach(function (kk) {
        svg.appendChild(dlhEl("line", { x1: x1, y1: ys[s2 + "_" + k2], x2: x2, y2: ys[(s2 + 1) + "_" + kk], stroke: "var(--line-strong)", "stroke-width": "1.2" }));
      });
    }
    // nodes
    for (var s3 = 0; s3 <= n; s3++) for (var k3 = 0; k3 <= s3; k3++) {
      var cx = padL + s3 * colW, cy = ys[s3 + "_" + k3];
      svg.appendChild(dlhEl("circle", { cx: cx, cy: cy, r: 5, fill: "var(--brand)" }));
      svg.appendChild(dlhText(cx, cy - 9, "$" + price[s3][k3].toFixed(0), { "text-anchor": "middle", "font-size": "11", fill: "var(--ink)", "font-weight": "700" }));
      svg.appendChild(dlhText(cx, cy + 17, dlhMoney(val[s3][k3], 2), { "text-anchor": "middle", "font-size": "10.5", fill: "var(--good)" }));
    }
    // step labels
    for (var s4 = 0; s4 <= n; s4++) svg.appendChild(dlhText(padL + s4 * colW, H - 6, s4 === 0 ? "now" : "step " + s4, { "text-anchor": "middle", "font-size": "10", fill: "var(--ink-faint)" }));
  }
  recompute();
};
