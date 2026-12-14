/* dc-lite: tiny runtime that renders the interactive parts of the BALANCE pages.
   Each <template data-dc> holds markup with {{ bindings }}, <sc-if> and <sc-for>.
   The page logic is a class Component extends DCLogic { renderVals() {...} }. */
(function () {
  function get(path, scope) {
    path = path.trim();
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
    var parts = path.split('.'), v = scope;
    for (var i = 0; i < parts.length; i++) { if (v == null) return undefined; v = v[parts[i]]; }
    return v;
  }
  var RE = /\{\{\s*([^}]+?)\s*\}\}/g;
  function interp(str, scope) { return str.replace(RE, function (_, p) { var v = get(p, scope); return v == null ? '' : String(v); }); }
  function single(str) { var m = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/.exec(str); return m ? m[1] : null; }

  function render(node, scope, out) {
    if (node.nodeType === 3) { out.appendChild(document.createTextNode(interp(node.nodeValue, scope))); return; }
    if (node.nodeType !== 1) return;
    var tag = node.tagName.toLowerCase();
    if (tag === 'sc-if') {
      if (get(single(node.getAttribute('value')) || 'false', scope)) node.childNodes.forEach(function (c) { render(c, scope, out); });
      return;
    }
    if (tag === 'sc-for') {
      var list = get(single(node.getAttribute('list')) || '', scope) || [], as = node.getAttribute('as') || 'item';
      list.forEach(function (item, idx) {
        var sub = Object.create(scope); sub[as] = item; sub.$index = idx;
        node.childNodes.forEach(function (c) { render(c, sub, out); });
      });
      return;
    }
    var el = node.namespaceURI === 'http://www.w3.org/2000/svg' ? document.createElementNS(node.namespaceURI, node.tagName) : document.createElement(tag);
    for (var i = 0; i < node.attributes.length; i++) {
      var a = node.attributes[i], name = a.name, val = a.value;
      if (name.indexOf('hint-placeholder') === 0) continue;
      if (/^on/.test(name)) {
        var fn = get(single(val) || '', scope);
        if (typeof fn === 'function') el.addEventListener(name.slice(2), fn);
        continue;
      }
      el.setAttribute(name, val.indexOf('{{') >= 0 ? interp(val, scope) : val);
    }
    var kids = tag === 'template' ? node.content.childNodes : node.childNodes;
    kids.forEach(function (c) { render(c, scope, el); });
    out.appendChild(el);
  }

  function pathOf(el, root) {
    var p = [];
    while (el && el !== root) { p.unshift(Array.prototype.indexOf.call(el.parentNode.children, el)); el = el.parentNode; }
    return el === root ? p : null;
  }
  function byPath(root, p) { var el = root; for (var i = 0; i < p.length && el; i++) el = el.children[p[i]]; return el; }

  function DCLogic(props) { this.props = props || {}; this.state = {}; }
  DCLogic.prototype.setState = function (u) {
    var next = typeof u === 'function' ? u(this.state) : u;
    this.state = Object.assign({}, this.state, next);
    if (this.__render) this.__render();
  };
  window.DCLogic = DCLogic;

  window.dcMount = function (Component) {
    var slots = Array.prototype.map.call(document.querySelectorAll('template[data-dc]'), function (t) {
      var box = document.createElement('div'); box.style.display = 'contents'; t.parentNode.insertBefore(box, t);
      return { tpl: t, box: box };
    });
    var comp = new Component({});
    comp.__render = function () {
      var vals = comp.renderVals(), active = document.activeElement;
      slots.forEach(function (s) {
        var path = s.box.contains(active) ? pathOf(active, s.box) : null;
        var frag = document.createDocumentFragment();
        s.tpl.content.childNodes.forEach(function (c) { render(c, vals, frag); });
        s.box.replaceChildren(frag);
        if (path) { var el = byPath(s.box, path); if (el && el.focus) el.focus({ preventScroll: true }); }
      });
    };
    comp.__render();
    if (comp.componentDidMount) comp.componentDidMount();
  };
})();
