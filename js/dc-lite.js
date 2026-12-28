/* dc-lite: runtime liviano para las páginas del portfolio (Preact) */
(function () {
  var P = window.preact, h = P.h, render = P.render;
  var BOOL = { loop: 1, muted: 1, autoplay: 1, playsinline: 1, controls: 1, disabled: 1, checked: 1, hidden: 1, open: 1, required: 1, selected: 1, multiple: 1, readonly: 1, novalidate: 1, allowfullscreen: 1 };
  var queue = [], pending = false, root, inst, tplRoot, booted = false;

  function DCLogic(props) { this.props = props || {}; this.state = {}; }
  DCLogic.prototype.setState = function (p, cb) {
    var next = typeof p === 'function' ? p(this.state, this.props) : p;
    if (next) Object.assign(this.state, next);
    if (cb) queue.push(cb);
    if (!booted) return;
    if (!pending) { pending = true; Promise.resolve().then(flush); }
  };
  window.DCLogic = DCLogic;

  function flush() { pending = false; paint(); var q = queue; queue = []; q.forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); }

  function get(scope, path) { return path.split('.').reduce(function (o, k) { return o == null ? o : o[k]; }, scope); }
  var HOLE = /\{\{([^}]+)\}\}/g, ONE = /^\{\{([^}]+)\}\}$/;
  function fill(str, scope) { return str.replace(HOLE, function (_, p) { var v = get(scope, p.trim()); return v == null ? '' : String(v); }); }

  function styleObj(s) {
    var o = {}, depth = 0, cur = '', parts = [];
    for (var i = 0; i < s.length; i++) { var c = s[i]; if (c === '(') depth++; if (c === ')') depth--; if (c === ';' && depth === 0) { parts.push(cur); cur = ''; } else cur += c; }
    parts.push(cur);
    parts.forEach(function (d) { var k = d.indexOf(':'); if (k < 0) return; var n = d.slice(0, k).trim(); var v = d.slice(k + 1).trim(); if (!n) return;
      if (n.indexOf('--') === 0) o[n] = v; else o[n.replace(/-([a-z])/g, function (_, l) { return l.toUpperCase(); })] = v.replace(/\s*!important$/, ''); });
    return o;
  }

  function attrsOf(el, scope) {
    var props = {}, tag = el.tagName.toLowerCase();
    for (var i = 0; i < el.attributes.length; i++) {
      var a = el.attributes[i], n = a.name, v = a.value;
      if (n.indexOf('hint-') === 0) continue;
      var one = v.match(ONE), val;
      if (/^on[a-z]+$/.test(n)) {
        if (!one) continue;
        val = get(scope, one[1].trim()); if (typeof val !== 'function') continue;
        var ev = n.toLowerCase();
        if (ev === 'onchange' && (tag === 'textarea' || (tag === 'input' && !/^(checkbox|radio|file)$/i.test(el.getAttribute('type') || '')))) ev = 'oninput';
        if (ev === 'ondoubleclick') ev = 'ondblclick';
        props[ev] = val; continue;
      }
      if (one) { val = get(scope, one[1].trim()); }
      else if (v.indexOf('{{') >= 0) { val = fill(v, scope); }
      else { val = v; if (BOOL[n] && v === '') val = true; }
      if (val == null || val === false) { if (BOOL[n]) continue; if (val == null) val = ''; }
      if (n === 'style' && typeof val === 'string') val = styleObj(val);
      if (n === 'playsinline') { props.playsInline = val; continue; }
      if (n === 'value' && (tag === 'input' || tag === 'textarea' || tag === 'select')) { props.value = val; continue; }
      props[n] = val;
    }
    return props;
  }

  function build(node, scope, out) {
    if (node.nodeType === 3) { var t = node.nodeValue; out.push(t.indexOf('{{') >= 0 ? fill(t, scope) : t); return; }
    if (node.nodeType !== 1) return;
    var tag = node.tagName.toLowerCase();
    if (tag === 'helmet') return;
    if (tag === 'sc-for') {
      var lp = (node.getAttribute('list') || '').replace(/[{}]/g, '').trim(), as = node.getAttribute('as');
      var list = get(scope, lp) || [];
      for (var i = 0; i < list.length; i++) { var s = Object.create(scope); s[as] = list[i]; s[as + 'Index'] = i; kids(node, s, out); }
      return;
    }
    if (tag === 'sc-if') {
      var v = get(scope, (node.getAttribute('value') || '').replace(/[{}]/g, '').trim());
      if (v) kids(node, scope, out);
      return;
    }
    var c = []; kids(tag === 'template' ? node.content : node, scope, c);
    out.push(h.apply(null, [tag, attrsOf(node, scope)].concat(c)));
  }
  function kids(node, scope, out) { var ch = node.childNodes; for (var i = 0; i < ch.length; i++) build(ch[i], scope, out); }

  function paint() {
    var scope = Object.assign({}, inst.props, inst.renderVals ? inst.renderVals() : {});
    var out = []; kids(tplRoot, scope, out);
    render(h(P.Fragment, null, out), root);
  }

  window.dcBoot = function (Comp, props) {
    tplRoot = document.getElementById('dc-tpl').content;
    root = document.getElementById('dc-root');
    inst = new Comp(props || {});
    paint(); booted = true;
    if (inst.componentDidMount) inst.componentDidMount();
    if (queue.length || pending) { if (!pending) { pending = true; Promise.resolve().then(flush); } }
  };
})();
