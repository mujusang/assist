/* ══════════════════════════════════════════════════════════════════════
   calc.js — 가온자리 표준 합방 계산 엔진 (원내 전용 트랙)

   정본: https://mujusang.github.io/habbang/ (라이브 표준 합방기, 2026-12-09)
   규칙(2026-11-30·12-09 원장님 확정)
     ① 처방별 배수(배방): 백호·백인·백대갈은 석고·지모만,
        방기가 든 처방·방기 합방은 방기만, 나머지는 전 약재 배수
     ② 처방 사이에 겹치는 약재는 더하지 않고 큰 용량(MAX)
     ③ 추가·가감 약재는 결과에 더하고(+), 빼고(-)
     ④ 일수·첩수를 곱해 최종 약재량

   기본 처방 DB는 window.HB(habbang.js, 정본)이고,
   원장님이 직접 올리는 상용방은 setCustom() 으로 들어온다.
   두 저장소는 섞이지 않는다 — 기본 DB를 새로 구워도 상용방은 그대로다.
   ══════════════════════════════════════════════════════════════════════ */
(function (root) {
  'use strict';

  var BASE = root.HB;
  if (!BASE) throw new Error('habbang.js not loaded');

  var FORMULA = BASE.formulas;                 // 정본 551처방
  var ALIAS = Object.assign({}, BASE.aliases);  // 정본 별칭
  var SPECIAL = BASE.specials;                 // 포방기·방기제·삼방기·오방기 합방 구성
  var CUSTOM = {};                             // 상용방: 이름 -> {herbs, aliases}
  var CUSTOM_ALIAS = {};                       // 상용방 별칭 -> 이름

  var SUFFIX = ['탕', '산', '환', '음', '단', '전'];

  /* 추가·가감 약재의 약재명 통일 (정본과 같은 표) */
  var HERB_FIX = {
    '대조': '대추', '목단': '목단피', '향시': '두시', '담두시': '두시',
    '소엽': '자소엽', '건소엽': '자소엽', '아교': '아교주', '야교': '아교주',
    '과루실': '과루인', '곽루실': '과루인', '과루근': '괄루근', '감초': '자감초',
    '천초': '촉초', '초': '촉초', '진피': '목진피', '백엽': '측백엽',
    '애': '애엽', '과자': '동과자', '초석': '망초', '원문생용': '부자', '원문생용대자': '부자'
  };

  function fixHerb(name) { return HERB_FIX[name] || name; }

  /* ── 상용방 등록 ─────────────────────────────────────────────────── */
  function setCustom(list) {
    CUSTOM = {}; CUSTOM_ALIAS = {};
    (list || []).forEach(function (f) {
      if (!f || !f.name || !f.herbs) return;
      var herbs = {};
      Object.keys(f.herbs).forEach(function (h) {
        var g = parseFloat(f.herbs[h]);
        if (h && g > 0) herbs[fixHerb(h)] = g;
      });
      if (!Object.keys(herbs).length) return;
      CUSTOM[f.name] = { herbs: herbs, aliases: (f.aliases || []).slice() };
      (f.aliases || []).forEach(function (a) { if (a) CUSTOM_ALIAS[a] = f.name; });
    });
    return Object.keys(CUSTOM).length;
  }

  /* ── 처방 하나 풀기 ──────────────────────────────────────────────── */
  function resolve(name) {
    // 원장님이 올린 상용방이 같은 이름으로 먼저 잡힌다(내가 올린 것이 우선).
    if (Object.prototype.hasOwnProperty.call(CUSTOM, name)) return { name: name, herbs: CUSTOM[name].herbs, custom: true };
    if (Object.prototype.hasOwnProperty.call(FORMULA, name)) return { name: name, herbs: FORMULA[name], custom: false };
    if (ALIAS[name] && FORMULA[ALIAS[name]]) return { name: ALIAS[name], herbs: FORMULA[ALIAS[name]], custom: false };
    if (CUSTOM_ALIAS[name] && CUSTOM[CUSTOM_ALIAS[name]]) {
      var cn = CUSTOM_ALIAS[name];
      return { name: cn, herbs: CUSTOM[cn].herbs, custom: true };
    }
    for (var i = 0; i < SUFFIX.length; i++) {
      var s = SUFFIX[i];
      if (name.slice(-1) === s) {
        var stripped = name.slice(0, -1);
        if (Object.prototype.hasOwnProperty.call(CUSTOM, stripped)) return { name: stripped, herbs: CUSTOM[stripped].herbs, custom: true };
        if (Object.prototype.hasOwnProperty.call(FORMULA, stripped)) return { name: stripped, herbs: FORMULA[stripped], custom: false };
        if (ALIAS[stripped] && FORMULA[ALIAS[stripped]]) return { name: ALIAS[stripped], herbs: FORMULA[ALIAS[stripped]], custom: false };
        if (CUSTOM_ALIAS[stripped] && CUSTOM[CUSTOM_ALIAS[stripped]]) {
          var a = CUSTOM_ALIAS[stripped];
          return { name: a, herbs: CUSTOM[a].herbs, custom: true };
        }
      }
      var added = name + s;
      if (Object.prototype.hasOwnProperty.call(CUSTOM, added)) return { name: added, herbs: CUSTOM[added].herbs, custom: true };
      if (Object.prototype.hasOwnProperty.call(FORMULA, added)) return { name: added, herbs: FORMULA[added], custom: false };
      if (ALIAS[added] && FORMULA[ALIAS[added]]) return { name: ALIAS[added], herbs: FORMULA[ALIAS[added]], custom: false };
      if (CUSTOM_ALIAS[added] && CUSTOM[CUSTOM_ALIAS[added]]) {
        var b = CUSTOM_ALIAS[added];
        return { name: b, herbs: CUSTOM[b].herbs, custom: true };
      }
    }
    return null;
  }

  /* 배수(배방) 때 증량되는 약재 범위 */
  function multiplierScope(name, herbs) {
    if (/^백호|^백인|^백대갈/.test(name || '')) return ['석고', '지모'];
    if (herbs && Object.prototype.hasOwnProperty.call(herbs, '방기')) return ['방기'];
    return null;
  }

  function scaleHerbs(herbs, multiplier, scope) {
    var out = {};
    Object.keys(herbs).forEach(function (h) {
      out[h] = (scope === null || scope.indexOf(h) !== -1) ? herbs[h] * multiplier : herbs[h];
    });
    return out;
  }

  /* '방지2' → {name:'방기지황', multiplier:2} */
  function splitMultiplier(token) {
    var known = Object.prototype.hasOwnProperty.call(FORMULA, token) ||
                Object.prototype.hasOwnProperty.call(CUSTOM, token) ||
                Object.prototype.hasOwnProperty.call(ALIAS, token) ||
                Object.prototype.hasOwnProperty.call(CUSTOM_ALIAS, token);
    if (known) return { name: token, multiplier: 1 };
    var m = token.match(/^(.+?)[*xX×·]?([0-9.]+)$/);
    if (m) {
      var val = parseFloat(m[2]);
      if (val > 0 && (resolve(m[1]) || SPECIAL[m[1]])) return { name: m[1], multiplier: val };
    }
    return { name: token, multiplier: 1 };
  }

  /* 처방 하나(token) → 약재맵 */
  function parseToken(token) {
    var sp = splitMultiplier(token);
    var base = sp.name, mult = sp.multiplier;

    if (SPECIAL[base]) {
      // 포방기(방기황기+방기복령+목방기+방기지황) · 삼방기 · 오방기
      // 구성 처방별 방기만 먼저 증량한 뒤, 합방이므로 겹치는 약재는 큰 용량(MAX)
      var res = {};
      SPECIAL[base].forEach(function (sf) {
        if (FORMULA[sf]) {
          Object.keys(FORMULA[sf]).forEach(function (h) {
            var amt = FORMULA[sf][h];
            if (h === '방기') amt = amt * mult;
            res[h] = Math.max(res[h] || 0, amt);
          });
        }
      });
      if (Object.keys(res).length) return { herbs: res, found: true, name: base, custom: false };
    }

    var r = resolve(base);
    if (r) {
      return {
        herbs: scaleHerbs(r.herbs, mult, multiplierScope(r.name, r.herbs)),
        found: true, name: r.name, custom: r.custom, multiplier: mult
      };
    }
    return { herbs: {}, found: false, name: base };
  }

  /* "석고 24, 지모 12 -대황 4" 같은 약재 목록 → {add, sub} */
  function parseHerbList(text) {
    var add = {}, sub = {};
    if (!text) return { add: add, sub: sub };
    var re = /([+\-]?)\s*([가-힣a-zA-Z]+)\s*(?:[:=]?\s*([0-9.]+)\s*(?:g|그람)?)?/g, m;
    while ((m = re.exec(text)) !== null) {
      var sign = m[1] || '+';
      var herb = (m[2] || '').trim();
      if (!herb || ['g', 'G', '그람', '첩', '팩', '봉'].indexOf(herb) !== -1) continue;
      herb = fixHerb(herb);
      var amt = m[3] ? parseFloat(m[3]) : 4.0;
      if (isNaN(amt)) amt = 4.0;
      if (sign === '-') sub[herb] = (sub[herb] || 0) + amt;
      else add[herb] = (add[herb] || 0) + amt;
    }
    return { add: add, sub: sub };
  }

  /* ── 입력 자르기 ──────────────────────────────────────────────────
     공백·쉼표로 나누고, '백인2+방지2' 처럼 붙여 쓴 것도 나눈다.
     '+석고5' 처럼 부호가 붙은 것은 가감 약재로 본다(단, '+방지2' 처럼
     처방으로 풀리는 것은 처방으로 둔다).                             */
  function known(token) { return !!(resolve(token) || SPECIAL[token]); }

  function tokenize(text) {
    var out = [];
    String(text || '').split(/[\s,]+/).forEach(function (item) {
      if (!item) return;
      if (known(item)) { out.push(item); return; }
      var signed = item.match(/^([+\-])(.+)$/);
      if (signed && !known(signed[2])) { out.push(item); return; }   // +석고5
      var parts = item.match(/[+\-]?[^+\-]+/g) || [item];
      parts.forEach(function (p) { if (p) out.push(p); });
    });
    return out;
  }

  /* ── 합방 계산 ────────────────────────────────────────────────────
     formulaText : 처방칸 (예: "백인2 방지2")
     herbsText   : 추가·가감 약재칸 (예: "석고 5 인삼 4")            */
  function combine(formulaText, herbsText) {
    var tokens = tokenize(formulaText);
    var combined = {}, detail = [], unknown = [], inline = [];

    tokens.forEach(function (token) {
      if (/^[+\-]/.test(token) && !known(token.slice(1))) { inline.push(token); return; }
      var parsed = parseToken(token);
      if (parsed.found) {
        Object.keys(parsed.herbs).forEach(function (h) {
          combined[h] = Math.max(combined[h] || 0, parsed.herbs[h]);   // ② 큰 용량(MAX)
        });
        detail.push({ token: token, name: parsed.name, count: Object.keys(parsed.herbs).length,
                      perChub: sum(parsed.herbs), custom: !!parsed.custom, multiplier: parsed.multiplier || 1 });
      } else {
        unknown.push(token);
      }
    });

    // 처방칸 안의 +약재 / -약재
    if (inline.length) applyAdjust(combined, parseHerbList(inline.join(' ')), detail);

    // 추가·가감 약재칸 (③ 더하기/빼기)
    if (herbsText) applyAdjust(combined, parseHerbList(herbsText), detail);

    return { herbs: combined, detail: detail, unknown: unknown };
  }

  function applyAdjust(combined, parsed, detail) {
    var added = [];
    Object.keys(parsed.add).forEach(function (h) {
      combined[h] = (combined[h] || 0) + parsed.add[h];
      added.push(h + ' +' + parsed.add[h] + 'g');
    });
    Object.keys(parsed.sub).forEach(function (h) {
      if (combined[h]) {
        combined[h] = Math.max(0, combined[h] - parsed.sub[h]);
        if (combined[h] === 0) delete combined[h];
      }
      added.push(h + ' -' + parsed.sub[h] + 'g');
    });
    if (added.length && detail) detail.push({ token: added.join(' · '), name: '가감', count: 0, perChub: 0, adjust: true });
  }

  function sum(obj) {
    var s = 0;
    Object.keys(obj).forEach(function (k) { s += obj[k]; });
    return Math.round(s * 100) / 100;
  }

  /* ── 첩수·봉수·총량 ─────────────────────────────────────────────── */
  function metrics(herbs, days, weight) {
    var count = Object.keys(herbs).length;
    var perChub = sum(herbs);
    days = parseFloat(days) > 0 ? parseFloat(days) : 10;
    var rule = BASE.rules.chub.filter(function (r) { return count <= r.max; })[0] || BASE.rules.chub[2];
    var base = BASE.rules.baseWeight || 45;
    var w = parseFloat(weight) > 0 ? parseFloat(weight) : 0;
    var ratio = w > 0 ? w / base : 1;
    var chub = Math.round(days * rule.ratio * ratio * 10) / 10;
    if (chub < 0.5) chub = 0.5;
    var packs = Math.round(days * 2);
    return {
      count: count, perChub: perChub, ratio: rule.ratio, ruleLabel: rule.label,
      days: days, weight: w, weightRatio: ratio, chub: chub, packs: packs,
      total: Math.round(perChub * chub * 10) / 10
    };
  }

  /* ── 조제지 복사용 텍스트 ───────────────────────────────────────── */
  function copyText(herbs, m, options) {
    options = options || {};
    var today = new Date();
    var d = today.getFullYear() + '.' + String(today.getMonth() + 1).padStart(2, '0') + '.' + String(today.getDate()).padStart(2, '0');
    var lines = [];
    lines.push('가온자리한의원 조제지  ' + d);
    if (options.patient) lines.push('환자: ' + options.patient + (m.weight ? ' (' + m.weight + 'kg)' : ''));
    lines.push('처방: ' + (options.formula || ''));
    if (options.adjust) lines.push('가감: ' + options.adjust);
    lines.push(m.days + '일분 · ' + m.chub + '첩 · ' + m.packs + '팩(1일 2회) · ' + (options.cc || 80) + 'cc');
    lines.push('약재 ' + m.count + '종 · 1첩 ' + m.perChub.toFixed(1) + 'g · 총 ' + m.total.toFixed(1) + 'g');
    lines.push('');
    var names = Object.keys(herbs);
    var perLine = 6, row = [];
    names.forEach(function (h, i) {
      row.push(h + ' ' + Math.round(herbs[h] * m.chub));
      if (row.length === perLine || i === names.length - 1) { lines.push(row.join('  ')); row = []; }
    });
    return lines.join('\n');
  }

  root.HBEngine = {
    combine: combine, parseToken: parseToken, metrics: metrics, parseHerbList: parseHerbList,
    setCustom: setCustom, resolve: resolve, sum: sum, copyText: copyText,
    stats: function () { return { base: Object.keys(FORMULA).length, custom: Object.keys(CUSTOM).length }; }
  };
})(window);
