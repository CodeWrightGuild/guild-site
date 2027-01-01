/* aegis-result.js - the red/green risk circle and the findings under it.
   Everything from the scanned file is put on the page as plain text only. */
(function () {
  'use strict';

  /* ---------- colour: green -> yellow -> orange -> red, mixed in OKLab so the steps look even ---------- */
  var STOPS = [[0, [22, 163, 74]], [30, [132, 184, 28]], [50, [234, 179, 8]], [70, [234, 112, 12]], [100, [220, 38, 38]]];
  function lin(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function gam(c) { c = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; return Math.round(Math.max(0, Math.min(1, c)) * 255); }
  function toLab(rgb) {
    var r = lin(rgb[0]), g = lin(rgb[1]), b = lin(rgb[2]);
    var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    var m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    var s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
            1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
            0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  }
  function toRgb(c) {
    var l = Math.pow(c[0] + 0.3963377774 * c[1] + 0.2158037573 * c[2], 3);
    var m = Math.pow(c[0] - 0.1055613458 * c[1] - 0.0638541728 * c[2], 3);
    var s = Math.pow(c[0] - 0.0894841775 * c[1] - 1.291485548 * c[2], 3);
    return [gam(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
            gam(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
            gam(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)];
  }
  function colour(score) {
    var i = 1;
    while (i < STOPS.length - 1 && score > STOPS[i][0]) i++;
    var a = STOPS[i - 1], b = STOPS[i], t = (Math.max(a[0], Math.min(b[0], score)) - a[0]) / (b[0] - a[0]);
    var x = toLab(a[1]), y = toLab(b[1]);
    return 'rgb(' + toRgb(x.map(function (v, k) { return v + (y[k] - v) * t; })).join(',') + ')';
  }

  /* ---------- score, 0 to 100 ----------
     Each kind of suspicious thing adds points by how serious it is. More lines of the same kind add
     less and less (logarithm), so a big ordinary program does not turn red just by being big. */
  var WEIGHT = { 3: 28, 2: 9, 1: 3 };
  function score(verdict, report) {
    var points = 0;
    (report.kinds || []).forEach(function (k) {
      points += (WEIGHT[k.level] || 0) * (1 + 0.5 * Math.log2(Math.max(1, k.count)));
    });
    var s = 100 * (1 - Math.exp(-points / 60));
    if (verdict === 'clean') s = Math.min(s, 49);             /* no rule matched: never past yellow */
    if (verdict === 'incomplete') s = Math.max(s, 35);        /* not fully checked: never green */
    if (verdict === 'suspicious') s = Math.max(s, 60);
    if ((report.links || []).some(function (l) { return l.runs; })) s = Math.max(s, 85);
    if (verdict === 'malicious') s = Math.max(s, 92);
    return Math.round(s);
  }
  function word(s) { return s < 25 ? 'Low' : s < 55 ? 'Caution' : s < 80 ? 'High' : 'Very high'; }

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function svg(tag, attrs) { var e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }

  function ring(verdict, s) {
    var box = el('div', 'risk-ring' + (verdict === 'incomplete' ? ' partial' : ''));
    box.style.setProperty('--risk', colour(s));
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', 'Risk ' + s + ' out of 100: ' + word(s) + (verdict === 'incomplete' ? ', not fully checked' : ''));
    var g = svg('svg', { viewBox: '0 0 120 120', 'aria-hidden': 'true' });
    g.appendChild(svg('circle', { cx: 60, cy: 60, r: 52, 'class': 'track' }));
    var arc = svg('circle', { cx: 60, cy: 60, r: 52, 'class': 'arc', pathLength: 100, transform: 'rotate(-90 60 60)' });
    g.appendChild(arc);
    box.appendChild(g);
    var mid = el('div', 'risk-mid');
    mid.appendChild(el('b', '', String(s)));
    mid.appendChild(el('span', '', word(s)));
    box.appendChild(mid);
    return box;
  }

  function linkMeaning(l) {
    if (l.runs) return 'Downloads a file from here and RUNS it. Whoever controls this address decides what runs on your computer: it could be a real update, or malware.';
    if (l.program_file) return 'Saves "' + l.saved_as + '", a kind of file that can be run. It was not seen being started. Could be a library or update, or something another program runs.';
    if (l.saved_as) return 'Saves the reply as "' + l.saved_as + '". Could be data, settings or resources.';
    if (l.contacted) return 'Gets data from here. The reply could be information, settings, instructions the program follows, or code.';
    return 'Written in the code. No connection to it was seen.';
  }

  function section(root, title, note) {
    var s = el('div', 'risk-section');
    s.appendChild(el('h4', '', title));
    if (note) s.appendChild(el('p', 'tiny', note));
    root.appendChild(s);
    return s;
  }

  function save(name, type, data) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], { type: type }));
    a.download = name;
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }

  /* Adds the circle, the findings and the download buttons to `root`. `headline` is [title, text]. */
  function render(root, d, headline) {
    var report = d.report || {}, s = score(d.verdict, report);
    var top = el('div', 'verdict risk-top');
    top.style.setProperty('--risk', colour(s));
    var circle = ring(d.verdict, s);
    top.appendChild(circle);
    var words = el('div', 'risk-words');
    words.appendChild(el('h3', '', headline[0]));
    words.appendChild(el('p', '', headline[1]));
    var short = report.short || [];
    if (short.length) {
      words.appendChild(el('p', 'risk-can', 'What the code can do:'));
      var ul = el('ul');
      short.forEach(function (t) { ul.appendChild(el('li', '', t.replace('listed under WEB LINKS', 'listed below'))); });
      words.appendChild(ul);
    }
    words.appendChild(el('p', 'tiny', 'The number ranks what was found in the code. It is not a probability, and a low number does not prove the file is safe.'));
    top.appendChild(words);
    root.appendChild(top);
    var arc = circle.querySelector('.arc');
    requestAnimationFrame(function () { requestAnimationFrame(function () { arc.style.strokeDashoffset = '0'; }); });

    var kinds = (report.kinds || []).slice().sort(function (a, b) { return b.level - a.level || b.count - a.count; });
    if (kinds.length) {
      var sus = section(root, 'Suspicious things found', 'Open one to see the exact lines of code.');
      kinds.forEach(function (k) {
        var box = el('details', 'risk-item');
        var sum = el('summary');
        sum.appendChild(el('span', 'risk-tag l' + k.level, k.level === 3 ? 'HIGH' : k.level === 2 ? 'MEDIUM' : 'LOW'));
        sum.appendChild(el('span', '', k.could + ' (' + k.count + (k.count === 1 ? ' line)' : ' lines)')));
        box.appendChild(sum);
        var shown = (report.items || []).filter(function (i) { return i.could === k.could; });
        shown.forEach(function (i) {
          var line = el('div', 'risk-line');
          line.appendChild(el('div', 'tiny', i.where));
          line.appendChild(el('code', '', i.code));
          line.appendChild(el('pre', '', String(i.seen || '').replace(/^ +- /gm, '• ').trim()));
          box.appendChild(line);
        });
        if (shown.length < k.count) box.appendChild(el('p', 'tiny', (k.count - shown.length) + ' more in the detailed report.'));
        sus.appendChild(box);
      });
    }

    var links = report.links || [], ips = report.ips || [];
    if (links.length || ips.length) {
      var web = section(root, 'Web addresses and what could happen');
      links.slice(0, 40).forEach(function (l) {
        var row = el('div', 'risk-row' + (l.runs ? ' bad' : ''));
        row.appendChild(el('code', '', l.url));
        row.appendChild(el('div', '', linkMeaning(l)));
        web.appendChild(row);
      });
      ips.slice(0, 40).forEach(function (ip) {
        var row = el('div', 'risk-row');
        row.appendChild(el('code', '', ip));
        row.appendChild(el('div', '', 'An IP address written in the code.'));
        web.appendChild(row);
      });
      if (links.length > 40) web.appendChild(el('p', 'tiny', (links.length - 40) + ' more addresses in the summary report.'));
    }

    var unknown = report.unknown || [];
    if (unknown.length) {
      var maybe = section(root, 'Possibilities', 'These only exist while the program runs, so nobody can know them from the file alone.');
      unknown.forEach(function (u) {
        var row = el('div', 'risk-row');
        row.appendChild(el('b', '', u.title));
        row.appendChild(el('div', '', 'Could be: ' + String(u.could).replace(/\s+/g, ' ')));
        maybe.appendChild(row);
      });
    }

    var f = d.files || {};
    if (f.summary_pdf || f.detailed_html || f.detailed_too_big) {
      var get = section(root, 'Download your reports', 'They are made once and not kept on our side, so save them now.');
      var bar = el('div', 'risk-downloads');
      var button = function (text, cls, run) { var b = el('button', 'btn btn-sm ' + cls, text); b.type = 'button'; b.onclick = run; bar.appendChild(b); };
      if (f.summary_pdf) button('Summary (PDF)', 'btn-primary', function () {
        save('aegisscan-summary.pdf', 'application/pdf', Uint8Array.from(atob(f.summary_pdf), function (c) { return c.charCodeAt(0); }));
      });
      if (f.detailed_html) button('Detailed report (every line)', 'btn-ghost', function () {
        save('aegisscan-detailed.html', 'text/html', f.detailed_html);
      });
      get.appendChild(bar);
      if (f.detailed_too_big) get.appendChild(el('p', 'tiny', 'The detailed report for this file is too large to send.'));
    }
  }

  window.AegisResult = { render: render, score: score, colour: colour };
})();
