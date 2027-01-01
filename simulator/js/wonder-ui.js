/*!
 * OnlyLords — wonder-ui.js
 * UI for the EXPERIMENTAL wonder squad mode. Read-only toward the normal simulator:
 * it never writes the simulator's saved state and never calls into app.js.
 */
(function () {
  'use strict';
  var W = window.OnlyLordsWonder, C = window.OnlyLordsWonderClaims, E = window.OnlyLordsEngine;
  var pane = document.getElementById('tab-wonder');
  if (!pane || !W || !C || !E) return;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return Math.round(Number(n) || 0).toLocaleString('en-US'); }
  function pct(n) { return (Number(n) || 0).toFixed(1) + '%'; }
  var SHORT = { inf: 'Inf', rng: 'Rng', cav: 'Cav', siege: 'Siege' };
  var FORM = E.FORMATION_KEYS;

  var claims = C.CLAIMS.filter(function (c) { return !c.notSimulated; });
  var state = { claim: 'C02', variant: 0, tieBreak: 'front_then_lane', frontGap: 2, fort: 'none', attacker: null, defender: null };

  function loadClaim() {
    var c = claims.filter(function (x) { return x.id === state.claim; })[0] || claims[0];
    var scn = JSON.parse(JSON.stringify(c.scenario));
    var v = c.variants ? c.variants[state.variant] : null;
    if (v != null) {
      if (c.id === 'C03') scn.defender.heroes = { lineup: C.HERO_SETS[v].slice(), roster: C.HERO_SETS[v].reduce(function (o, id) { o[id] = { grade: 5 }; return o; }, {}) };
      if (c.id === 'C07') scn.attacker.buffers.rng.count = v;
      if (c.id === 'C10') { scn.attacker.formation = v[0]; scn.defender.formation = v[1]; }
    }
    ['attacker', 'defender'].forEach(function (k) {
      var s = scn[k];
      s.familiars = s.familiars || [];
      s.bufferText = s.buffers ? Object.keys(s.buffers).map(function (ty) { return ty + ':' + (s.buffers[ty].count || s.buffers[ty]) + ':T' + (s.buffers[ty].tier || 4); }).join(', ') : '';
      state[k] = s;
    });
  }

  function sideEditor(k) {
    var s = state[k];
    var h = '<div class="card wside"><h3>' + (k === 'attacker' ? '⚔ Attacker' : '🛡 Defender (holder)') + '</h3>';
    h += '<label>Formation<select data-w="' + k + '.formation">' + FORM.map(function (f) { return '<option value="' + f + '"' + (s.formation === f ? ' selected' : '') + '>' + esc(E.FORMATIONS[f].name) + '</option>'; }).join('') + '</select></label>';
    h += '<div class="wgrid"><span></span><span>T4</span><span>T5</span>';
    ['inf', 'rng', 'cav', 'siege'].forEach(function (ty) {
      h += '<span class="dot ' + ty + '">' + SHORT[ty] + '</span>';
      [4, 5].forEach(function (ti) { h += '<input inputmode="numeric" data-w="' + k + '.troops.' + ty + '.' + ti + '" value="' + fmt(s.troops[ty][ti]) + '">'; });
    });
    h += '</div><p class="muted small">T1–T3 from the scenario are kept as loaded.</p>';
    h += '<label>Buffers in front (type:count:tier, comma separated)<input data-w="' + k + '.bufferText" value="' + esc(s.bufferText) + '" placeholder="inf:50000:T4"></label>';
    h += '<label>Familiars (army-level)<select multiple size="5" data-w="' + k + '.familiars">' + Object.keys(W.FAMILIARS).map(function (f) { var x = W.FAMILIARS[f]; return '<option value="' + f + '"' + (s.familiars.indexOf(f) >= 0 ? ' selected' : '') + '>' + esc(x.name) + ' — ' + x.pct + '% of ' + (x.basis === 'army' ? 'all troops' : 'own ' + SHORT[x.basis]) + '</option>'; }).join('') + '</select></label>';
    var hc = W.heroTypeCounts(s);
    h += '<p class="small">Heroes: ' + (s.heroes && s.heroes.lineup.length ? esc(s.heroes.lineup.join(', ')) + ' <span class="muted">(Inf ' + hc.inf + ' / Rng ' + hc.rng + ' / Cav ' + hc.cav + ')</span>' : '<span class="muted">none in this scenario</span>') + '</p>';
    return h + '</div>';
  }

  function render() {
    var c = claims.filter(function (x) { return x.id === state.claim; })[0];
    var h = '<div class="card wbanner"><h2>Wonder fight mode <span class="pill wexp">experimental, not calibrated</span></h2>';
    h += '<p class="small">A separate squad model beside the normal simulator. It splits each troop type into squads, locks each squad onto one enemy squad until that squad is dead, then retargets to the closest enemy squad. <b>It is not a proven mimic of real Wonder fights.</b> Checking which squad hits which needs battle replays. Squad positions, spacing and tie-breaks are guesses, and there is no movement yet.</p>';
    h += '<p class="small muted">The normal Simulator tab is unchanged and does not use this model.</p></div>';
    h += '<div class="card"><label>Guide claim scenario<select id="w-claim">' + claims.map(function (x) { return '<option value="' + x.id + '"' + (x.id === state.claim ? ' selected' : '') + '>' + x.id + ' · ' + esc(x.title) + '</option>'; }).join('') + '</select></label>';
    if (c && c.variants) {
      h += '<label>Variant<select id="w-variant">' + c.variants.map(function (v, i) { return '<option value="' + i + '"' + (i === state.variant ? ' selected' : '') + '>' + esc(Array.isArray(v) ? v.join(' vs ') : String(v)) + '</option>'; }).join('') + '</select></label>';
    }
    if (c) h += '<p class="small"><b>' + esc(c.label) + '</b> · ' + esc(c.source) + '<br>Guide predicts: ' + esc(c.predicts) + '</p>';
    h += '<div class="grid2"><label>Tie-break (guess, never random)<select id="w-tie"><option value="front_then_lane">Nearer enemy front row, then lower lane</option><option value="low_lane">Lower lane</option><option value="high_lane">Higher lane</option></select></label>';
    h += '<label>Gap between armies (guess)<input id="w-gap" inputmode="decimal" value="' + state.frontGap + '"></label>';
    h += '<label>Fort boost (defender)<select id="w-fort">' + Object.keys(W.FORTS).map(function (f) { return '<option value="' + f + '"' + (f === state.fort ? ' selected' : '') + '>' + esc(W.FORTS[f].name) + '</option>'; }).join('') + '</select></label>';
    h += '<label>Winner on time (uncalibrated)<select id="w-winner-rule"><option value="loss_pct">Lower loss % (Wonder proxy)</option><option value="wipe_only">Defender holds (castle walkback)</option></select></label></div>';
    h += '</div><div class="sides">' + sideEditor('attacker') + sideEditor('defender') + '</div>';
    h += '<div class="runbar"><button id="w-run" class="btn primary big">Run experimental wonder fight</button><button id="w-claims" class="btn">Check all guide claims</button></div>';
    h += '<div id="w-out"></div>';
    pane.innerHTML = h;
    pane.querySelector('#w-tie').value = state.tieBreak;
    pane.querySelector('#w-winner-rule').value = state.winnerRule;
  }

  function scaleCjkUnit(s) {
    var units = [['(?:千万|千萬|천만)', 1e7], ['(?:百万|百萬|백만)', 1e6], ['(?:亿|億|억)', 1e8], ['万|萬|만', 1e4], ['千|천', 1e3], ['แสน', 1e5], ['หมื่น', 1e4]];
    for (var i = 0; i < units.length; i++) {
      var m = s.match(new RegExp('^(-?\\d+(?:\\.\\d+)?)\\s*(?:' + units[i][0] + ')$'));
      if (m) return String(Number(m[1]) * units[i][1]);
    }
    return s;
  }
  function parseBuf(text) {
    var out = {};
    // A leading plus on a buffer count (inf:+50000:T4) used to drop that buffer.
    // Split only between buffer entries. A comma inside a count (inf:50,000:T4) is a thousands separator.
    // Semicolons and new lines also separate buffer entries (they used to drop every buffer).
    String(text || '').replace(/['\u2019]/g, '').replace(/[\uff10-\uff19]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0xff10 + 48); }).replace(/\uff0c/g, ',').replace(/\uff0e/g, '.').replace(/\uff0b/g, '+').replace(/[\u0660-\u0669]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0x0660 + 48); }).replace(/[\u06f0-\u06f9]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0x06f0 + 48); }).replace(/\u066c/g, ',').replace(/\u066b/g, '.').replace(/,\s*$/, '').split(/[;\n\r\/|&]+|,(?=\s*(?:inf|rng|cav|siege)\s*:)/i).forEach(function (part) {
      var piece = part.trim().replace(/['\u2019]/g, '');
      piece = piece.replace(/ｍ(?=\s*(?::|$))/i, 'm').replace(/ｋ(?=\s*(?::|$))/i, 'k');
      piece = piece.replace(/\s*(?:millions?|mil|mln|mio|mill|millionen|millones|milioni|milione|milhões|milhoes|milhão|milhao|milyon|miljoen|millón|millon|juta|milion(?:a|ów|ow|e|y)?|miljon(?:er)?|млн|миллион(?:а|ов)?|milioane|millió|millio|milijon(?:ų|u)?|triệu|ล้าน|مليون|мільйон(?:а|и|ів)?|milion(?:u|ů)?|milijonas|milijono|milijoni|miljoni|miljonit|jt)\.?(?=\s*(?::|$))/i, 'm');
      piece = piece.replace(/\s*(?:thousands?|thou|tausend|mille|mila|milhares|bin|duizend|ribu|tysięcy|tysiecy|tysiące|tysiace|tysiąc|tysiac|tusen|тыс|тысяч(?:а|и)?|mii|ezer|tisuća|tisuca|tūkstančių|tukstanciu|nghìn|ngàn|ngan|พัน|ألف|الف|tsd|tisíc|tisic|tisíce|тисяч(?:а|і)?|tūkstančiai|tuhat|tuhatta|rb)\.?(?=\s*(?::|$))/i, 'k');
      piece = piece.replace(/(\d+(?:\.\d+)?)\s*[万萬](?=\s*(?::|$))/, function (_, n) { return String(Number(n) * 10000); });
      piece = piece.replace(/(\d+(?:\.\d+)?)\s*(千万|千萬|천만|百万|百萬|백만|亿|億|억|万|萬|만|千|천|แสน|หมื่น)(?=\s*(?::|$))/, function (_, n, u) {
        var mult = /^(?:千万|千萬|천만)$/.test(u) ? 1e7 : /^(?:百万|百萬|백만)$/.test(u) ? 1e6 : /^(?:亿|億|억)$/.test(u) ? 1e8 : /^(?:万|萬|만)$/.test(u) ? 1e4 : /^(?:千|천)$/.test(u) ? 1e3 : u === 'แสน' ? 1e5 : 1e4;
        return String(Number(n) * mult);
      });
      var m = piece.match(/^(inf|rng|cav|siege)\s*:\s*\+?([\d.,\s_]+)\s*([km])?\s*(?::\s*T?([1-5]))?$/i);
      if (!m) return;
      var raw = m[2].replace(/[\s_]/g, '');
      if (/^\d{1,3}(?:\.\d{3})+,\d{1,3}$/.test(raw)) raw = raw.replace(/\./g, '').replace(',', '.');
      else if (/^\d{1,3}(?:\.\d{3}){2,}$/.test(raw)) raw = raw.replace(/\./g, '');
      if (/^\d{1,3}(,\d{3})+$/.test(raw)) raw = raw.replace(/,/g, '');
      else if (/^\d+,\d{1,2}$/.test(raw)) raw = raw.replace(',', '.');
      else raw = raw.replace(/,/g, '');
      var n = Number(raw);
      if (!isFinite(n)) return;
      var mult = (m[3] || '').toLowerCase() === 'm' ? 1e6 : (m[3] || '').toLowerCase() === 'k' ? 1e3 : 1;
      out[m[1].toLowerCase()] = { count: Math.max(0, n * mult), tier: Number(m[4] || 4) };
    });
    return out;
  }

  function readInputs() {
    pane.querySelectorAll('[data-w]').forEach(function (el) {
      var p = el.dataset.w.split('.');
      var s = state[p[0]];
      if (p[1] === 'troops') {
        // A leading minus was stripped, so -50000 became 50000. k/m suffixes were dropped, so 50k became 50.
        var rawTroop = String(el.value || '').trim().toLowerCase().replace(/['\u2019]/g, '');
        rawTroop = rawTroop.replace(/\s+(?:troops|troop|soldiers|soldier|units)$/i, '');
        // Unicode minus used to be unreadable, so the stored count stayed instead of becoming 0.
        rawTroop = rawTroop.replace(/[−–—]/g, '-');
        rawTroop = rawTroop.replace(/[\uff10-\uff19]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0xff10 + 48); })
          .replace(/\uff0c/g, ',').replace(/\uff0e/g, '.')
          .replace(/[\u0660-\u0669]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0x0660 + 48); })
          .replace(/[\u06f0-\u06f9]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0x06f0 + 48); })
          .replace(/\u066c/g, ',').replace(/\u066b/g, '.');
        // A leading plus (+500000) used to be treated as unreadable, so the stored count stayed.
        // Fullwidth plus was not folded here either.
        rawTroop = rawTroop.replace(/\uff0b/g, '+').replace(/^\+/, '');
        // Same suffixes as the main troop fields: million/mill/mio, thousand/thou, fullwidth m/k, and 万.
        rawTroop = rawTroop.replace(/ｍ$/i, 'm').replace(/ｋ$/i, 'k').replace(/\.$/, '');
        rawTroop = rawTroop.replace(/\s*(?:millions?|mil|mln|mio|mill|millionen|millones|milioni|milione|milhões|milhoes|milhão|milhao|milyon|miljoen|millón|millon|juta|milion(?:a|ów|ow|e|y)?|miljon(?:er)?|млн|миллион(?:а|ов)?|milioane|millió|millio|milijon(?:ų|u)?|triệu|ล้าน|مليون|мільйон(?:а|и|ів)?|milion(?:u|ů)?|milijonas|milijono|milijoni|miljoni|miljonit|jt)\.?$/i, 'm');
        rawTroop = rawTroop.replace(/\s*(?:thousands?|thou|tausend|mille|mila|milhares|bin|duizend|ribu|tysięcy|tysiecy|tysiące|tysiace|tysiąc|tysiac|tusen|тыс|тысяч(?:а|и)?|mii|ezer|tisuća|tisuca|tūkstančių|tukstanciu|nghìn|ngàn|ngan|พัน|ألف|الف|tsd|tisíc|tisic|tisíce|тисяч(?:а|і)?|tūkstančiai|tuhat|tuhatta|rb)\.?$/i, 'k');
        var manTroop = rawTroop.match(/^(\d+(?:\.\d+)?)\s*[万萬]$/);
        if (manTroop) rawTroop = String(Number(manTroop[1]) * 10000);
        rawTroop = scaleCjkUnit(rawTroop);
        // Decimal comma before a scientific exponent (1,5e6) used to be unreadable here.
        if (/^\d+,\d{1,2}e[+-]?\d+$/i.test(rawTroop)) rawTroop = rawTroop.replace(',', '.');
        if (/^\d+(?:\.\d+)?e[+-]?\d+$/i.test(rawTroop)) rawTroop = String(Number(rawTroop));
        // European grouping (1.200.000, 1.200,000) used to be rejected, so the stored count stayed.
        if (/^\d{1,3}(?:\.\d{3})+,\d{1,3}(?:[km])?$/.test(rawTroop)) rawTroop = rawTroop.replace(/\./g, '').replace(',', '.');
        else if (/^\d{1,3}(?:\.\d{3}){2,}(?:[km])?$/.test(rawTroop)) rawTroop = rawTroop.replace(/\./g, '');
        // Unreadable text ("abc", "12x", "1.2.3") used to be stored as 0 or as its leading digits,
        // while the field kept showing the bad text. Keep the stored count and show it again.
        var troopBody = rawTroop.replace(/[km]$/, '').trim();
        var troopReadable = rawTroop === '' || /^-/.test(rawTroop) || /^\d[\d,\s_]*(?:\.\d*)?$/.test(troopBody) || /^\.\d+$/.test(troopBody);
        if (!troopReadable) { el.value = fmt(s.troops[p[2]][p[3]]); }
        else if (/^-/.test(rawTroop)) { s.troops[p[2]][p[3]] = 0; el.value = '0'; }
        else {
          var suf = /[km]$/.test(rawTroop) ? rawTroop.slice(-1) : '';
          var body = suf ? rawTroop.slice(0, -1) : rawTroop;
          // A single comma with 1 or 2 following digits is a decimal comma (1,5m = 1.5m).
          if (/^\d+,\d{1,2}$/.test(body.trim())) body = body.replace(',', '.');
          body = body.replace(/,/g, '').replace(/[^\d.]/g, '');
          var numTroop = Number(body) || 0;
          if (suf === 'k') numTroop *= 1e3;
          if (suf === 'm') numTroop *= 1e6;
          s.troops[p[2]][p[3]] = Math.max(0, Math.floor(numTroop));
        }
      }
      else if (p[1] === 'familiars') s.familiars = Array.prototype.slice.call(el.selectedOptions).map(function (o) { return o.value; });
      else if (p[1] === 'bufferText') { s.bufferText = el.value; s.buffers = parseBuf(el.value); }
      else s[p[1]] = el.value;
    });
    state.tieBreak = pane.querySelector('#w-tie').value;
    var gapEl = pane.querySelector('#w-gap');
    var gapText = String(gapEl.value || '').trim();
    gapText = gapText.replace(/[−–—]/g, '-');
    // Fullwidth and Arabic-Indic gap text used to be rejected, so the previous gap stayed.
    gapText = gapText.replace(/[\uff10-\uff19]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0xff10 + 48); })
      .replace(/\uff0e/g, '.').replace(/\uff0c/g, ',')
      .replace(/[\u0660-\u0669]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0x0660 + 48); })
      .replace(/[\u06f0-\u06f9]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0x06f0 + 48); })
      .replace(/\u066b/g, '.').replace(/\u066c/g, ',');
    if (/^-?\d+,\d{1,2}$/.test(gapText)) gapText = gapText.replace(',', '.');
    var gapNum = Number(gapText);
    // Unreadable gap text ("abc") used to reset the gap to 2 while the field kept showing the text.
    if (gapText !== '' && !isFinite(gapNum)) { gapNum = state.frontGap; gapEl.value = String(state.frontGap); }
    if (gapText !== '' && isFinite(gapNum) && gapNum < 0.1) { gapNum = 0.1; gapEl.value = '0.1'; }
    state.frontGap = Math.max(0.1, gapNum || 2);
    state.fort = pane.querySelector('#w-fort').value;
    state.winnerRule = pane.querySelector('#w-winner-rule').value;
  }

  function board(res) {
    function rows(list, label) {
      var byRow = {};
      list.forEach(function (s) { (byRow[s.row] = byRow[s.row] || []).push(s); });
      var keys = Object.keys(byRow).map(Number).sort(function (a, b) { return a - b; });
      return '<div class="wboard"><b>' + label + '</b>' + keys.map(function (r) {
        return '<div class="wrow">' + byRow[r].sort(function (a, b) { return a.lane - b.lane; }).map(function (s) {
          return '<span class="wsq ' + s.type + (s.alive <= 0 ? ' dead' : '') + '" title="start ' + fmt(s.start) + '">' + esc(s.id) + '<br><small>' + fmt(s.alive) + '</small></span>';
        }).join('') + '</div>';
      }).join('') + '</div>';
    }
    return '<div class="wboards">' + rows(res.defender.squads, 'Defender (front row nearest the middle)') + '<div class="wvs">front lines face here</div>' + rows(res.attacker.squads.slice().reverse(), 'Attacker (end of fight)') + '</div>';
  }

  function runOne() {
    readInputs();
    var opts = { tieBreak: state.tieBreak, frontGap: state.frontGap, fort: state.fort, winnerRule: state.winnerRule };
    var cmp = W.compare({ attacker: state.attacker, defender: state.defender, options: opts });
    var s = cmp.squad;
    var h = '<div class="card"><h3>Side by side</h3><table class="wtable"><tr><th></th><th>Current model v1.1</th><th>Squad model (experimental)</th></tr>';
    h += '<tr><td>Winner</td><td>' + esc(cmp.v11.winner) + ' · ' + esc(cmp.v11.verdict) + '</td><td>' + esc(s.winner) + ' · ' + esc(s.endedBy) + (s.endedBy === 'time' ? ' (' + esc(s.winnerRule === 'wipe_only' ? 'walkback' : 'lower loss % proxy') + ')' : '') + '</td></tr>';
    h += '<tr><td>Attacker losses</td><td>' + pct(cmp.v11.attackerLossPct) + '</td><td>' + pct(s.attacker.lossPct) + '</td></tr>';
    h += '<tr><td>Defender losses</td><td>' + pct(cmp.v11.defenderLossPct) + '</td><td>' + pct(s.defender.lossPct) + '</td></tr></table>';
    h += '<p class="small">' + (cmp.disagreeOnWinner ? 'The two models disagree on the winner.' : 'The two models agree on the winner.') + ' Agreement is not proof either is right.</p>';
    h += '<p class="small">Defender hero stats added: ' + (s.defender.heroBonus ? 'yes' : 'no') + ' · Attacker hero stats added: ' + (s.attacker.heroBonus ? 'yes' : 'no') + '. Hero counts change stats only.</p></div>';
    h += '<div class="card"><h3>Squads</h3>' + board(s) + '</div>';
    h += '<div class="card"><h3>Starting targets</h3><p class="small">' + s.initialTargets.map(function (t) { return esc(t.squad) + ' → ' + esc(t.target) + (t.tied ? ' <span class="muted">(tie: ' + esc(t.tied.join('/')) + ')</span>' : ''); }).join(' · ') + '</p></div>';
    h += '<div class="card"><h3>Retarget log (' + s.retargetLog.length + ')</h3>';
    h += s.retargetLog.length ? '<table class="wtable"><tr><th>Time</th><th>Squad</th><th>Old target</th><th>New target</th><th>Reason</th></tr>' + s.retargetLog.map(function (e) { return '<tr><td>' + e.t + ' s</td><td>' + esc(e.squad) + '</td><td>' + esc(e.oldTarget) + '</td><td>' + esc(e.newTarget || '—') + (e.tiedCandidates ? ' <span class="muted">tie ' + esc(e.tiedCandidates.join('/')) + ', ' + esc(e.tieBreak) + '</span>' : '') + '</td><td>' + esc(e.reason) + '</td></tr>'; }).join('') + '</table>' : '<p class="small muted">No retargets.</p>';
    h += '</div><div class="card"><h3>Familiar procs (timeline only)</h3>';
    h += s.familiarEvents.length ? '<ul class="small">' + s.familiarEvents.map(function (e) { return '<li>' + e.t + ' s · ' + esc(e.side) + ' · <b>' + esc(e.familiar) + '</b> at ' + e.fallenPct + '% of ' + esc(e.basis) + ' fallen (threshold ' + e.thresholdPct + '%) · ' + esc(e.size) + (e.largestEnemySquads ? ' · largest enemy squads: ' + esc(e.largestEnemySquads.join(', ')) : '') + '</li>'; }).join('') + '</ul>' : '<p class="small muted">No familiar reached its threshold (or none selected).</p>';
    h += '<p class="small muted">Procs are logged only. They do not change damage or retargets here.</p></div>';
    h += '<div class="card"><h3>Squad deaths by time</h3><p class="small">' + (s.timeline.filter(function (w) { return w.died.length; }).map(function (w) { return w.t + ' s: ' + esc(w.died.join(', ')); }).join('<br>') || 'No squad died.') + '</p></div>';
    h += '<div class="card"><h3>Assumptions</h3><ul class="small">' + s.assumptions.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul></div>';
    pane.querySelector('#w-out').innerHTML = h;
  }

  function runClaims() {
    var all = C.evaluate({ tieBreak: state.tieBreak, frontGap: state.frontGap, fort: state.fort, winnerRule: state.winnerRule });
    var h = '<div class="card"><h3>Guide claims vs the squad model</h3><p class="small muted">"Matches" means the uncalibrated squad model fits the guide\'s story for that check. It does not mean it matches a real fight.</p>';
    all.forEach(function (c) {
      h += '<details class="sub" open><summary><b>' + c.id + '</b> ' + esc(c.title) + ' <span class="muted small">(' + esc(c.label) + ')</span></summary>';
      c.runs.forEach(function (r) {
        h += '<p class="small"><b>' + esc(r.variant) + '</b>' + (r.summary ? ' · v1.1 ' + esc(r.summary.v11.verdict) + ' · squad ' + esc(r.summary.squad.winner) + ' (' + esc(r.summary.squad.endedBy) + ')' + (r.summary.disagreeOnWinner ? ' · <b>winner differs</b>' : '') : '') + '</p><ul class="small">';
        r.checks.forEach(function (k) { h += '<li><span class="wst ' + k.status.replace(' ', '-') + '">' + esc(k.status) + '</span> ' + esc(k.text) + ' <span class="muted">— ' + esc(k.detail) + '</span></li>'; });
        h += '</ul>';
      });
      h += '</details>';
    });
    pane.querySelector('#w-out').innerHTML = h + '</div>';
  }

  pane.addEventListener('change', function (ev) {
    if (ev.target.id === 'w-claim') { readInputs(); state.claim = ev.target.value; state.variant = 0; loadClaim(); render(); }
    else if (ev.target.id === 'w-variant') { state.variant = Number(ev.target.value) || 0; loadClaim(); render(); }
  });
  pane.addEventListener('click', function (ev) {
    if (ev.target.id === 'w-run') runOne();
    if (ev.target.id === 'w-claims') { readInputs(); runClaims(); }
  });

  loadClaim();
  render();
})();
