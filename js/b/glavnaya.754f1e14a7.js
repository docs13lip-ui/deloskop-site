/* Делоскоп · пакет «glavnaya» — собран tests/sobrat_js.py из 13 файлов (partials/sborka.json). Правьте исходники, не этот файл. */
/* --- /js/vhody.js --- */
(function () {
"use strict";
function cel(el) {
var v = el.closest ? el.closest("[data-vhod]") : null;
return v ? v.getAttribute("data-vhod") : null;
}
document.addEventListener("click", function (e) {
var a = e.target.closest ? e.target.closest(".vhod a, .vhody__bank a") : null;
if (!a) return;
var c = cel(a);
if (c && typeof window.dlkGoal === "function") {
window.dlkGoal(c, { kuda: a.getAttribute("href") });
}
if (a.hasAttribute("data-vhod-inn")) {
var inp = document.getElementById("inn");
if (!inp) return;
e.preventDefault();
var tiho = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
inp.scrollIntoView({ behavior: tiho ? "auto" : "smooth", block: "center" });
try { inp.focus({ preventScroll: true }); } catch (x) { inp.focus(); }
try { history.replaceState(null, "", "#inn"); } catch (x) {}
}
});
})();
;
/* --- /js/zhivoj-indeks.js --- */
(function (W, d) {
'use strict';
var tiho = !W.matchMedia || !W.matchMedia('(prefers-reduced-motion: no-preference)').matches;
var IO = W.IntersectionObserver, raf = W.requestAnimationFrame, kolca = [];
function zona(n) { return n >= 70 ? 'ok' : n >= 50 ? 'warn' : n >= 30 ? 'high' : 'bad'; }
function el(c, v) { var e = d.createElement('div'); e.className = c; if (v) e.appendChild(v); return e; }
function vse(s, f) { [].forEach.call(d.querySelectorAll(s), f); }
function kolco(n, zn, centr, uzel, gotovo) {
var z = gotovo;
if (!z) {
var k = el('zhi__kolco');
z = el('zhi', el('zhi__scena', k));
'svet fon duga strelka'.split(' ').forEach(function (c) { k.appendChild(el('zhi__' + c)); });
k.appendChild(el('zhi__chislo', centr));
}
z.setAttribute('data-zona', zn);
z.setAttribute('data-ball', n);
if (W.Linza) W.Linza.zhi(z);
kolca.push(z);
if (tiho || uzel.nodeType === 3) z.style.setProperty('--p', n);
if (tiho) return z;
z.addEventListener('pointermove', function (e) {
var r = z.getBoundingClientRect();
if (e.pointerType == 'mouse') kadr(z, ((e.clientY - r.top) / r.height - 0.5) * -16, ((e.clientX - r.left) / r.width - 0.5) * 20);
}, { passive: true });
z.addEventListener('pointerleave', function () { kadr(z, 0, 0); });
function itog() { uzel.nodeValue = String(n); z.style.setProperty('--p', n); }
function start() {
if (z.idet || !z.isConnected) return;
z.idet = 1;
var t0;
z.style.setProperty('--p', 0);
uzel.nodeValue = '0';
void z.offsetWidth;
z.classList.add('is-idet');
raf(function () { z.style.setProperty('--p', n); });
raf(function shag(t) {
t0 = t0 || t;
var x = Math.min(1, (t - t0) / 1200);
uzel.nodeValue = String(Math.round(n * x * (2 - x)));
if (x < 1) raf(shag);
});
setTimeout(itog, 1500);
}
function posle(f) { var vt = d.activeViewTransition; if (vt && vt.finished) vt.finished.then(f, f); else f(); }
if (!IO) { posle(start); return z; }
var io = new IO(function (e) { if (e[e.length - 1].isIntersecting) { io.disconnect(); posle(start); } }, { threshold: 0.4 });
io.observe(z);
setTimeout(function () { io.disconnect(); }, 1200);
return z;
}
function primery() {
vse('.ex-ix[data-zhi]', function (b) {
var n = +b.getAttribute('data-zhi'), g = b.firstElementChild;
g = g && g.classList.contains('zhi') ? g : null;
var z = kolco(n, zona(n), d.createTextNode(''), {}, g);
b.removeAttribute('data-zhi');
if (g) return;
z.setAttribute('role', 'img');
z.setAttribute('aria-label', b.getAttribute('data-zhi-aria'));
z.appendChild(el('zhi__pod'));
b.insertBefore(z, b.firstChild);
});
}
function otchety() {
vse('.ot-ix .ot-ix__big', function (big) {
var t = big.firstChild, n = +(t && t.nodeValue), ix = big.parentNode;
if (!(n >= 1 && n <= 99) || big.closest('.zhi')) return;
var lv = ix.querySelector('[class*="ot-ix__lv--"]'), m = lv && /ot-ix__lv--(ok|warn|bad)\b/.exec(lv.className);
var za = big.nextSibling;
ix.insertBefore(kolco(n, m ? m[1] : zona(n), big, t), za);
ix.classList.add('ot-ix--zhi');
});
}
var zhdu;
function kadr(zz, rx, ry) {
[].concat(zz).forEach(function (z) { z.r = [rx, ry]; });
zhdu = zhdu || raf(function () {
zhdu = 0;
kolca.forEach(function (z) { if (z.r) { z.style.setProperty('--rx', z.r[0] + 'deg'); z.style.setProperty('--ry', z.r[1] + 'deg'); z.r = 0; } });
});
}
if (!tiho) {
var DO = W.DeviceOrientationEvent;
if (DO && !DO.requestPermission) W.addEventListener('deviceorientation', function (e) {
var c = function (v, m) { return Math.max(-m, Math.min(m, v * 0.4)); };
if (e.beta != null) kadr(kolca, c(45 - e.beta, 8), c(e.gamma, 10));
}, { passive: true });
}
var css = W.CSS && CSS.supports('animation-timeline', 'view()');
var io = !css && IO && new IO(function (e) {
e.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('is-vidno'); io.unobserve(x.target); } });
}, { threshold: 0.15 });
function sobrat() {
if (tiho || !(css || io)) return;
if (io) d.documentElement.classList.add('zhi-io');
vse('[data-sobir]>*,.pr-gl>a,.report:not(.ex) .row', function (b) {
if (b.classList.contains('sobir')) return;
b.style.setProperty('--i', Math.min([].indexOf.call(b.parentNode.children, b), 3));
var r = b.getBoundingClientRect();
if (io) { if (r.top < innerHeight && r.bottom > 0) b.classList.add('is-vidno'); else io.observe(b); }
b.classList.add('sobir');
});
}
function vsyo() { primery(); otchety(); sobrat(); }
vsyo();
if (W.MutationObserver) {
var zh = 0;
new MutationObserver(function () { otchety(); if (!zh) zh = setTimeout(function () { zh = 0; vsyo(); }, 50); })
.observe(d.body, { childList: true, subtree: true });
}
})(window, document);
;
/* --- /js/linza.js --- */
(function () {
'use strict';
var mm = window.matchMedia;
if (!mm || mm('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
var FS = 'precision mediump float;uniform vec2 R,T;uniform float F,G,A;uniform vec3 C,D;' +
'mat2 r(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}' +
'vec3 tp(vec3 p){p.yz*=r(T.y);p.xz*=r(T.x);return p;}' +
'float an(vec3 q){float a=atan(q.x,q.y);return (a<0.?a+6.2831853:a)/6.2831853;}' +
'vec3 bd(){float a=F*6.2831853;return vec3(sin(a),cos(a),0.);}' +
'float m(vec3 p){vec3 q=tp(p);float d=length(vec2(length(q.xy)-1.,q.z))-.13;return F>0.?min(d,length(q-bd())-.19):d;}' +
'vec3 n(vec3 p){vec2 e=vec2(.003,0.);return normalize(vec3(m(p+e.xyy)-m(p-e.xyy),m(p+e.yxy)-m(p-e.yxy),m(p+e.yyx)-m(p-e.yyx)));}' +
'void main(){vec2 u=(gl_FragCoord.xy*2.-R)/R.y;vec3 o=vec3(0.,0.,2.2),d=normalize(vec3(u,-1.5));float t=0.,md=9.,h=0.;vec3 mp=o;' +
'for(int i=0;i<48;i++){vec3 p=o+d*t;float s=m(p);if(s<md){md=s;mp=p;}if(s<.002){h=1.;break;}t+=s;if(t>6.)break;}' +
'vec3 q=tp(mp);float a=an(q),b=F>0.?step(length(q-bd()),.22):0.,l=max(step(a,F),b);' +
'float g=G<0.?0.:exp(-pow(min(abs(a-G),1.-abs(a-G))*14.,2.))*.12;' +
'if(h>.5){vec3 p=o+d*t,N=n(p),L=normalize(vec3(-.5,.8,.7));float df=max(dot(N,L),0.),fr=pow(1.-max(dot(N,-d),0.),3.),sp=pow(max(dot(reflect(-L,N),-d),0.),40.);' +
'vec3 c=mix(D*(1.+g),C,l);c=c*(.62+.6*df)+fr*mix(D,C,l)*.6+sp*.55;gl_FragColor=vec4(c,1.);}' +
'else{float w=exp(-md*14.)*l*A;gl_FragColor=vec4(C*w,w);}}';
function hex(s) {
s = (s || '').trim().replace('#', '');
if (s.length === 3) s = s.replace(/(.)/g, '$1$1');
var v = parseInt(s, 16) || 0;
return [(v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255];
}
function zona(b) { return b >= 70 ? '--ok' : b >= 50 ? '--warn' : b >= 30 ? '--high' : '--bad'; }
function temnaya() {
var t = document.documentElement.getAttribute('data-theme');
return t ? t === 'dark' : mm('(prefers-color-scheme: dark)').matches;
}
function linza(el, cv, z) {
if (!cv || el.linza) return;
el.linza = 1;
var gl = null;
try { gl = cv.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true }); } catch (e) { gl = null; }
if (!gl) return;
if (z) el.querySelector('.zhi__kolco').appendChild(cv);
function sh(tip, src) { var s = gl.createShader(tip); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; }
var v = sh(gl.VERTEX_SHADER, VS), f = sh(gl.FRAGMENT_SHADER, FS);
if (!v || !f) return;
var pr = gl.createProgram();
gl.attachShader(pr, v); gl.attachShader(pr, f); gl.linkProgram(pr);
if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
gl.useProgram(pr);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
var lp = gl.getAttribLocation(pr, 'p');
gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp, 2, gl.FLOAT, false, 0, 0);
var U = {};
'R T F G A C D'.split(' ').forEach(function (k) { U[k] = gl.getUniformLocation(pr, k); });
var ball = parseInt(el.getAttribute('data-ball'), 10), dlit = z ? 1200 : 600, est = ball >= 1 && ball <= 99;
var cel = est ? ball / 99 * .96 : 0, fill = 0, start = 0;
var col, dim, alfa, vid = false, raf = 0, tx = 0, ty = 0, cx = 0, cy = 0, gotov = false;
function cveta() {
var cs = getComputedStyle(el);
col = hex(cs.getPropertyValue(z ? '--zona-cvet' : est ? zona(ball) : '--muted'));
dim = hex(cs.getPropertyValue('--line'));
alfa = temnaya() ? .35 : .15;
}
cveta();
function kadr(now) {
raf = 0;
if (!el.isConnected) {
vid = false; io.disconnect(); var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); return;
}
var d = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(cv.parentNode.clientWidth * (z ? 1.3 : 1) * d);
if (!w) return;
if (cv.width !== w) { cv.width = w; cv.height = w; }
if (!start) { start = now; cveta(); }
var s = now / 1000;
if (est) { var k = Math.min(1, (now - start) / dlit); fill = cel * (z ? k * (2 - k) : 1 - Math.pow(1 - k, 3)); }
cx += (tx - cx) * .08; cy += (ty - cy) * .08;
var kach = Math.sin(s * 6.2831853 / 12) * .07;
gl.viewport(0, 0, w, w);
gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
gl.uniform2f(U.R, w, w);
gl.uniform2f(U.T, cx * .17 + kach, -cy * .17 + .16 + kach * .5);
gl.uniform1f(U.F, fill);
gl.uniform1f(U.G, est ? -1 : (s % 4) / 4 * 1.6 - .3);
gl.uniform1f(U.A, alfa);
gl.uniform3f(U.C, col[0], col[1], col[2]);
gl.uniform3f(U.D, dim[0], dim[1], dim[2]);
gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
if (!gotov) { gotov = true; el.classList.add('linza--gl'); }
if (vid) raf = requestAnimationFrame(kadr);
}
function pusk() { if (!raf && vid) raf = requestAnimationFrame(kadr); }
var io = new IntersectionObserver(function (e) { vid = e[e.length - 1].isIntersecting; if (vid) pusk(); else if (raf) { cancelAnimationFrame(raf); raf = 0; } });
io.observe(el);
if (!z) el.addEventListener('pointermove', function (e) {
if (e.pointerType !== 'mouse') return;
var b = cv.getBoundingClientRect();
tx = Math.max(-1, Math.min(1, ((e.clientX - b.left) / b.width - .5) * 2));
ty = Math.max(-1, Math.min(1, ((e.clientY - b.top) / b.height - .5) * 2));
});
el.addEventListener('pointerleave', function () { tx = 0; ty = 0; });
new MutationObserver(cveta).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
try { mm('(prefers-color-scheme: dark)').addEventListener('change', cveta); } catch (e) {   }
cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); vid = false; el.classList.remove('linza--gl'); });
}
function zhi(z) {
if (!z || z.linza || !(+z.getAttribute('data-ball') >= 1)) return;
var cv = document.createElement('canvas');
cv.className = 'zhi__gl'; cv.setAttribute('aria-hidden', 'true');
linza(z, cv, 1);
}
window.Linza = { zhi: zhi };
function vse() {
Array.prototype.forEach.call(document.querySelectorAll('.linza'), function (el) { linza(el, el.querySelector('.linza__gl')); });
Array.prototype.forEach.call(document.querySelectorAll('.zhi[data-ball]'), zhi);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', vse); else vse();
})();
;
/* --- /js/vizual2.js --- */
(function (W, d) {
'use strict';
var tiho = !W.matchMedia || !W.matchMedia('(prefers-reduced-motion: no-preference)').matches;
var mysh = !!W.matchMedia && W.matchMedia('(hover:hover) and (pointer:fine)').matches;
var raf = W.requestAnimationFrame.bind(W);
function vse(s, f, k) { [].forEach.call((k || d).querySelectorAll(s), f); }
function el(t, c) { var e = d.createElement(t); if (c) e.className = c; return e; }
function oborot(tabs, f, rows, p) {
var kn = [].slice.call(tabs.querySelectorAll('[role=tab]'));
var flip = el('div', 'ex-flip'), vn = el('div', 'ex-flip__in'), lico = el('div', 'ex-lico'), zad = el('div', 'ex-zad');
var zh = el('div', 'ex-f__h'), zb = el('b');
zh.appendChild(zb); zad.appendChild(zh);
var spis = el('div', 'ex-zad__r'); zad.appendChild(spis);
var pod = el('p', 'ex-zad__pod'); pod.textContent = tabs.getAttribute('data-pod') || ZAG_POD; pod.hidden = true; if (pod.textContent) zad.appendChild(pod);
f.parentNode.insertBefore(flip, f);
lico.appendChild(f);
vn.appendChild(lico); vn.appendChild(zad); flip.appendChild(vn);
lico.id = p + '-lico'; zad.id = p + '-zad';
lico.setAttribute('role', 'tabpanel'); zad.setAttribute('role', 'tabpanel');
var mesto = rows.map(function (r) { var m = d.createComment(''); r.parentNode.insertBefore(m, r); return m; });
function nazad() { if (W.Svyazi) Svyazi.ubrat(spis); rows.forEach(function (r, i) { if (r.parentNode !== f) mesto[i].parentNode.insertBefore(r, mesto[i].nextSibling); }); }
function vpered(v, zhivo) {
nazad();
rows.forEach(function (r) { if ((' ' + r.getAttribute('data-vid') + ' ').indexOf(' ' + v + ' ') >= 0) spis.appendChild(r); });
pod.hidden = v === 'svyazi';
if (v === 'svyazi' && W.Svyazi) Svyazi.pokazat(spis, f, zhivo);
}
function podpis(b) { return b.getAttribute('data-zag') || ''; }
function vysota() {
var tek = vn.getAttribute('data-vid'), h = 0;
vn.style.minHeight = '';
nazad(); h = lico.offsetHeight;
kn.forEach(function (b) {
var v = b.getAttribute('data-vid');
if (v === 'svodka') return;
zb.textContent = podpis(b); vpered(v);
h = Math.max(h, zad.scrollHeight);
});
nazad();
if (tek && tek !== 'svodka') { var b = tabs.querySelector('[data-vid="' + tek + '"]'); zb.textContent = podpis(b); vpered(tek); }
vn.style.minHeight = Math.ceil(h) + 'px';
vys0 = Math.ceil(h);
}
var vys0 = 0;
if (W.ResizeObserver) new W.ResizeObserver(function () {
if (!vys0) return;
vn.style.minHeight = vys0 + 'px';
if (vn.getAttribute('data-vid') !== 'svyazi') return;
vn.style.minHeight = Math.max(vys0, Math.ceil(zad.scrollHeight)) + 'px';
}).observe(spis);
function vybrat(b, fokus) {
var v = b.getAttribute('data-vid'), na = v !== 'svodka';
kn.forEach(function (x) { var s = x === b; x.setAttribute('aria-selected', s ? 'true' : 'false'); x.tabIndex = s ? 0 : -1; });
if (fokus) b.focus();
var bylo = vn.getAttribute('data-vid') || 'svodka';
if (bylo === v) return;
if (bylo === 'svodka') vysota();
vn.setAttribute('data-vid', v);
zad.setAttribute('aria-labelledby', b.id);
if (na) {
var smena = function () { zb.textContent = podpis(b); vpered(v, true); };
if (bylo !== 'svodka' && !tiho) { zad.classList.add('is-smena'); setTimeout(function () { smena(); zad.classList.remove('is-smena'); }, 160); }
else smena();
} else if (!tiho) setTimeout(function () { if (vn.getAttribute('data-vid') === 'svodka') nazad(); }, 600);
else nazad();
vn.classList.toggle('is-oborot', na);
skryt(lico, na); skryt(zad, !na);
}
function skryt(x, s) {
if (s) { x.setAttribute('aria-hidden', 'true'); x.setAttribute('inert', ''); } else { x.removeAttribute('aria-hidden'); x.removeAttribute('inert'); }
}
kn.forEach(function (b, i) {
b.id = b.id || p + '-vid-' + b.getAttribute('data-vid');
b.setAttribute('aria-controls', b.getAttribute('data-vid') === 'svodka' ? lico.id : zad.id);
b.addEventListener('click', function () { vybrat(b); });
b.addEventListener('keydown', function (e) {
var k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
if (!k) return;
e.preventDefault();
vybrat(kn[(i + k + kn.length) % kn.length], true);
});
});
lico.setAttribute('aria-labelledby', kn[0].id);
skryt(zad, true);
tabs.hidden = false;
vysota();
var t, rz = function () { if (!flip.isConnected) return W.removeEventListener('resize', rz); clearTimeout(t); t = setTimeout(vysota, 150); };
W.addEventListener('resize', rz);
W.addEventListener('beforeprint', function () { if (flip.isConnected) vybrat(kn[0]); });
if (d.fonts && d.fonts.ready) d.fonts.ready.then(vysota);
}
function primer(rep) {
var tabs = rep.querySelector('.ex-vid'), f = rep.querySelector('.ex-f');
if (tabs && f) oborot(tabs, f, [].slice.call(f.querySelectorAll('.ex-r[data-vid]')), 'ex');
}
var VID = {
bank: /^(status|address|age|rukovoditel|zsk|employees|damia_priostanovki|damia_bankrotstvo)$/,
nalog: /^(status|address|tax_debt|otchetnost|kapital|likvidnost|ubytki|skachok|damia_priostanovki|damia_bankrotstvo)$/
};
var ZAG = [], ZAG_ARIA = '', ZAG_POD = '';
function otchet(f) {
if (f.getAttribute('data-v2') || f.closest('.ex-flip') || !f.closest('.ot-main')) return;
var rows = [].slice.call(f.querySelectorAll(':scope > .sut__r[data-fakt]'));
if (!rows.length) return;
f.setAttribute('data-v2', '1');
var est = {};
rows.forEach(function (r) {
var k = r.getAttribute('data-fakt'), v = [];
for (var x in VID) if (VID[x].test(k)) { v.push(x); est[x] = 1; }
r.setAttribute('data-vid', v.join(' '));
});
var vid = ZAG.filter(function (z) { return z[0] === 'svodka' || est[z[0]]; });
if (W.Svyazi && Svyazi.est(f)) vid.push(['svyazi', 'Связи', 'Связи компании']);
if (vid.length < 2) return;
var tabs = el('div', 'ex-vid ot-vid');
tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', ZAG_ARIA);
vid.forEach(function (z, i) {
var b = el('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('data-vid', z[0]);
b.setAttribute('aria-selected', i ? 'false' : 'true'); if (i) b.tabIndex = -1;
if (z[2]) b.setAttribute('data-zag', z[2]);
b.textContent = z[1]; tabs.appendChild(b);
});
f.parentNode.insertBefore(tabs, f);
oborot(tabs, f, rows, 'ot');
}
function otchety() { vse('.report:not(.ex) .rows.sut:not(.sut--svoj)', otchet); }
function cvet() {
var c = (W.getComputedStyle(d.documentElement).getPropertyValue('--ink') || '').trim(), m = /^#?([\da-f]{6})$/i.exec(c);
var n = parseInt(m ? m[1] : '1D1D1F', 16);
return [n >> 16, (n >> 8) & 255, n & 255].join(',');
}
function set(host, pole) {
var nc = W.navigator && W.navigator.connection;
if ((nc && nc.saveData) || (W.matchMedia && W.matchMedia('(prefers-reduced-data: reduce)').matches)) return;
var cv = el('canvas', 'set'), cx = cv.getContext && cv.getContext('2d');
if (!cx) return;
cv.setAttribute('aria-hidden', 'true');
host.classList.add('set-host');
host.insertBefore(cv, host.firstChild);
var dbg = /(?:^|[?&])debug=set\b/.test(W.location.search), rgb = cvet();
var T = [], w = 0, h = 0, dpr = 1, vidno = true, idet = 0, t0 = 0, tyaga = 0, tyagaK = 0, tyagaS = 0, ox = 0, oy = 0, cxp = 0, cyp = 0;
var zamer = [], cel = [];
function razmer() {
var r = cv.getBoundingClientRect();
w = Math.round(r.width); h = Math.round(r.height);
dpr = Math.min(2, W.devicePixelRatio || 1);
cv.width = w * dpr; cv.height = h * dpr;
cx.setTransform(dpr, 0, 0, dpr, 0, 0);
var n = dbg ? 60 : w < 560 ? 24 : Math.max(40, Math.min(60, Math.round(w * h / 16000)));
while (T.length < n) T.push({ x: Math.random() * w, y: Math.random() * h, a: Math.random() * 6.283, s: 6 + Math.random() * 4, f: Math.random() * 6.283, r: 1.5 + Math.random(), o: 0.10 + Math.random() * 0.08, k: 0 });
T.length = n;
T.forEach(function (p) { p.x = Math.min(p.x, w); p.y = Math.min(p.y, h); });
host.setAttribute('data-set-n', n);
}
function celi() {
var a = cv.getBoundingClientRect(), b = pole.getBoundingClientRect(), out = [];
for (var i = 0; i < 12; i++) out.push([b.left - a.left + (i % 6 + 0.5) / 6 * b.width, (i < 6 ? b.top : b.bottom) - a.top]);
return out;
}
function shag(dt, t) {
T.forEach(function (p) {
var u = p.a + Math.sin(t / 3000 + p.f) * 0.9;
p.x += Math.cos(u) * p.s * dt; p.y += Math.sin(u) * p.s * dt;
if (p.x < -20) p.x = w + 20; else if (p.x > w + 20) p.x = -20;
if (p.y < -20) p.y = h + 20; else if (p.y > h + 20) p.y = -20;
});
var k = Math.max(0, Math.min(1, (t - tyagaS) / 400)), e = 1 - Math.pow(1 - k, 3);
tyaga = tyagaK ? e : (1 - e) * tyaga0;
if (!tyagaK && k >= 1) { T.forEach(function (p) { p.k = 0; p.c = null; }); }
}
var tyaga0 = 0;
function risovat() {
var a = dbg ? performance.now() : 0, i, j, p, q, n = T.length, X = [], Y = [], st = [], par = [];
cx.clearRect(0, 0, w, h);
for (i = 0; i < n; i++) {
p = T[i]; var k = p.c ? tyaga : 0;
X[i] = (p.c ? p.x + (p.c[0] - p.x) * k : p.x) + ox; Y[i] = (p.c ? p.y + (p.c[1] - p.y) * k : p.y) + oy; st[i] = 0;
}
for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
var dx = X[i] - X[j], dy = Y[i] - Y[j], r2 = dx * dx + dy * dy;
if (r2 < 19600) par.push([r2, i, j]);
}
par.sort(function (u, v) { return u[0] - v[0]; });
cx.lineWidth = 1;
for (i = 0; i < par.length; i++) {
p = par[i];
if (st[p[1]] > 1 || st[p[2]] > 1) continue;
st[p[1]]++; st[p[2]]++;
cx.strokeStyle = 'rgba(' + rgb + ',' + (0.14 * (1 - Math.sqrt(p[0]) / 140)).toFixed(3) + ')';
cx.beginPath(); cx.moveTo(X[p[1]], Y[p[1]]); cx.lineTo(X[p[2]], Y[p[2]]); cx.stroke();
}
for (i = 0; i < n; i++) {
q = T[i];
cx.fillStyle = 'rgba(' + rgb + ',' + q.o.toFixed(3) + ')';
cx.beginPath(); cx.arc(X[i], Y[i], q.r, 0, 6.283); cx.fill();
}
if (dbg && a) {
zamer.push(performance.now() - a);
if (zamer.length === 120) {
var s = zamer.reduce(function (u, v) { return u + v; }, 0) / 120;
W.__set = { tochek: n, kadr_ms: +s.toFixed(3) };
if (W.console) W.console.log('[set] n=' + n + ' kadr_ms=' + s.toFixed(3));
}
}
}
function kadr(t) {
idet = 0;
if (!vidno || d.hidden) return;
var dt = t0 ? Math.min(0.05, (t - t0) / 1000) : 0; t0 = t;
ox += (cxp - ox) * 0.08; oy += (cyp - oy) * 0.08;
shag(dt, t); risovat();
idet = raf(kadr);
}
function pusk() { if (!tiho && !idet && vidno && !d.hidden) { t0 = 0; idet = raf(kadr); } }
razmer();
if (W.MutationObserver) new W.MutationObserver(function () { rgb = cvet(); risovat(); }).observe(d.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
risovat();
if (tiho) {
var tr; W.addEventListener('resize', function () { clearTimeout(tr); tr = setTimeout(function () { razmer(); risovat(); }, 150); });
return;
}
var tm; W.addEventListener('resize', function () { clearTimeout(tm); tm = setTimeout(razmer, 150); });
if (W.IntersectionObserver) new W.IntersectionObserver(function (e) { vidno = e[0].isIntersecting; pusk(); }).observe(host);
d.addEventListener('visibilitychange', pusk);
if (pole) {
pole.addEventListener('focus', function () {
cel = celi();
var zan = {};
cel.forEach(function (c) {
var best = -1, bd = 1e12;
T.forEach(function (p, i) { var dx = p.x - c[0], dy = p.y - c[1], r = dx * dx + dy * dy; if (!zan[i] && r < bd) { bd = r; best = i; } });
if (best >= 0) { zan[best] = 1; T[best].c = c; }
});
tyagaK = 1; tyagaS = performance.now();
});
pole.addEventListener('blur', function () { tyaga0 = tyaga; tyagaK = 0; tyagaS = performance.now(); });
}
if (mysh) {
host.addEventListener('pointermove', function (e) {
if (e.pointerType !== 'mouse') return;
var r = host.getBoundingClientRect();
cxp = ((e.clientX - r.left) / r.width - 0.5) * 12; cyp = ((e.clientY - r.top) / r.height - 0.5) * 12;
}, { passive: true });
host.addEventListener('pointerleave', function () { cxp = cyp = 0; });
}
pusk();
}
function forma(f) {
var inp = f.querySelector('input'), kn = f.querySelector('button[type=submit],button:not([type])');
if (!inp || !kn) return;
f.classList.add('v2-forma');
var pol = el('span', 'inn-pol'), i = el('i');
pol.setAttribute('aria-hidden', 'true'); pol.appendChild(i); f.appendChild(pol);
function mesto() { pol.style.left = inp.offsetLeft + 'px'; pol.style.width = inp.offsetWidth + 'px'; pol.style.top = (inp.offsetTop + inp.offsetHeight - 4) + 'px'; }
function obnovit() {
var v = inp.value, c = v.replace(/\D/g, '');
var bukvy = /[^\d\s-]/.test(v);
f.classList.remove('is-inn-ok', 'is-inn-ne');
if (!c.length || bukvy || c.length > 12) { pol.removeAttribute('data-vid'); i.style.transform = 'scaleX(0)'; return; }
var L = c.length > 10 ? 12 : 10;
pol.setAttribute('data-vid', '1');
i.style.transform = 'scaleX(' + (c.length / L).toFixed(3) + ')';
if (c.length === L) {
var ok = W.DlkInn ? W.DlkInn.ok(c) : null;
if (ok === true) f.classList.add('is-inn-ok'); else if (ok === false) f.classList.add('is-inn-ne');
}
}
mesto(); obnovit();
inp.addEventListener('input', obnovit);
var t; W.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(mesto, 150); });
if (tiho || !mysh) return;
var zhdu = 0, ex = 0, ey = 0;
d.addEventListener('pointermove', function (e) {
if (e.pointerType !== 'mouse') return;
ex = e.clientX; ey = e.clientY;
zhdu = zhdu || raf(function () {
zhdu = 0;
var r = kn.getBoundingClientRect(), dx = Math.max(r.left - ex, 0, ex - r.right), dy = Math.max(r.top - ey, 0, ey - r.bottom);
if (Math.sqrt(dx * dx + dy * dy) > 24) { if (kn.classList.contains('is-magnit')) { kn.classList.remove('is-magnit'); kn.style.transform = ''; } return; }
var mx = (ex - (r.left + r.width / 2)) / (r.width / 2 + 24), my = (ey - (r.top + r.height / 2)) / (r.height / 2 + 24);
kn.classList.add('is-magnit');
kn.style.transform = 'translate(' + (Math.max(-1, Math.min(1, mx)) * 4).toFixed(2) + 'px,' + (Math.max(-1, Math.min(1, my)) * 4).toFixed(2) + 'px)';
});
}, { passive: true });
}
function start() {
vse('.report.ex .ex-vid', function (t) {
ZAG_ARIA = t.getAttribute('aria-label'); ZAG_POD = t.getAttribute('data-pod') || '';
vse('[role=tab]', function (b) { ZAG.push([b.getAttribute('data-vid'), b.textContent, b.getAttribute('data-zag') || '']); }, t);
});
vse('.report.ex[data-oborot]', primer);
var rep = d.querySelector('.report');
if (rep && W.MutationObserver) { var mt; new W.MutationObserver(function () { clearTimeout(mt); mt = setTimeout(otchety, 60); }).observe(rep, { childList: true, subtree: true }); }
otchety();
vse('[data-set]', function (h) { set(h, d.getElementById(h.getAttribute('data-set-pole'))); });
vse('form.check, form.ask', forma);
}
if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start); else start();
})(window, document);
;
/* --- /js/istochniki.js --- */
(function (root, factory) {
var api = factory();
if (typeof module === 'object' && module.exports) module.exports = api;
else root.DlkIstochniki = api;
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
var NB = ' ';
var OTVETIL = { found: 1, not_found: 1, not_applicable: 1 };
var EFRSB = 'https://fedresurs.ru/';
var OGOVORKA_EFRSB = 'сообщения ЕФРСБ не проверяли';
function dataProverki(r) {
var x = Date.parse((r && r.checked_at) || '');
if (!isFinite(x)) return null;
var q = new Date(x + 3 * 3600 * 1000);
function z(n) { return (n < 10 ? '0' : '') + n; }
return q.getUTCFullYear() + '-' + z(q.getUTCMonth() + 1) + '-' + z(q.getUTCDate());
}
function statusSignal(r) {
var S = Array.isArray(r && r.signals) ? r.signals : [];
for (var i = 0; i < S.length; i++) {
var s = S[i];
if (s && String(s.title || '').replace(/ /g, ' ').trim() === 'Статус') return s;
}
return null;
}
function bankrotstvoIzEgryul(r) {
var c = r && r.company;
if (!c || typeof c !== 'object' || !c.inn) return null;
if (c.kind === 'INDIVIDUAL' || String(c.inn).length === 12) return null;
var st = String(c.status || '').toUpperCase(), sg = statusSignal(r);
var det = sg ? String(sg.detail || '').replace(/ /g, ' ') : '';
if (!st && !sg) return null;
var data = dataProverki(r);
var b = { nazvanie: 'Банкротство', istochnik: 'ЕГРЮЛ ФНС', data_svedeniy: data, iz_egryul: true,
ogovorka: OGOVORKA_EFRSB, proverit_samim: EFRSB };
if (st === 'BANKRUPT' || /банкрот/i.test(det)) {
b.status = 'found'; b.uroven = 'bad';
b.itog = 'Процедура банкротства — отметка в' + NB + 'ЕГРЮЛ';
b.dubl_statusa = true;
} else if (st === 'LIQUIDATED') {
b.status = 'not_applicable';
b.prichina = 'Компания прекратила деятельность — см.' + NB + '«Статус»';
} else if (st === 'ACTIVE' || st === 'LIQUIDATING' || st === 'REORGANIZING') {
b.status = 'not_found';
b.itog = 'Отметки о банкротстве в' + NB + 'ЕГРЮЛ нет; ' + OGOVORKA_EFRSB;
} else return null;
b.sostoyanie = b.status;
return b;
}
var SLOVAR_API = { polucheno: 1, ne_provereno: 1 };
function privestiSlovar(dm) {
Object.keys(dm).forEach(function (k) {
var b = dm[k];
if (!b || typeof b !== 'object' || !SLOVAR_API[b.status]) return;
var s = b.sostoyanie;
b.status_api = b.status;
b.status = OTVETIL[s] ? s : 'not_checked';
if (!b.sostoyanie) b.sostoyanie = b.status;
});
}
function sudyItog(b) {
var a = b && b.analitika;
if (!a || typeof a !== 'object' || a.oshibka || !a.svodka || b.status !== 'found') return;
var t = [String(a.svodka)];
if (a.dolya_vyruchki && a.dolya_vyruchki.tekst) t.push(String(a.dolya_vyruchki.tekst));
if (a.trend && a.trend.rost && a.trend.tekst) t.push(String(a.trend.tekst));
if (!b.itog_prezhnij) b.itog_prezhnij = b.itog || '';
b.itog = t.join(' ');
if (a.dolya_vyruchki && a.dolya_vyruchki.ton === 'bad') b.uroven = 'bad';
b.chto_sdelat = (Array.isArray(a.chto_sdelat) ? a.chto_sdelat : []).filter(function (x) { return x && x.soglasovano === true && x.tekst; });
}
function sudyNol(b) {
if (!b || typeof b !== 'object' || typeof b.itog !== 'string') return;
var t = b.itog.replace(/(\d+)\s+на\s+0\s*₽/g, '$1; сумма исков в' + NB + 'картотеке не' + NB + 'указана');
if (t !== b.itog) { if (!b.itog_prezhnij) b.itog_prezhnij = b.itog; b.itog = t; }
}
var SAMI = [
[/^service\.nalog\.ru\/bi/, 'в' + NB + 'сервисе ФНС о' + NB + 'приостановлениях'],
[/^egrul\.nalog\.ru/, 'в' + NB + 'ЕГРЮЛ'], [/^pb\.nalog\.ru/, 'в' + NB + '«Прозрачном бизнесе» ФНС'],
[/^bo\.nalog\.ru/, 'в' + NB + 'ГИР' + NB + 'БО'], [/^rmsp\.nalog\.ru/, 'в' + NB + 'реестре МСП'],
[/^m4d\.nalog\.gov\.ru/, 'в' + NB + 'реестре доверенностей ФНС'],
[/^(?:www\.)?cbr\.ru\/fmp_check/, 'в' + NB + 'справочнике Банка России'],
[/^(?:www\.)?cbr\.ru\/finorg/, 'в' + NB + 'карточке Банка России'], [/^(?:www\.)?cbr\.ru/, 'на' + NB + 'сайте Банка России'],
[/^bankrot\.fedresurs\.ru/, 'в' + NB + 'ЕФРСБ'], [/^(?:www\.)?fedresurs\.ru/, 'на' + NB + 'Федресурсе'],
[/^kad\.arbitr\.ru/, 'в' + NB + 'картотеке арбитражных дел'], [/^(?:www\.)?fssp\.gov\.ru/, 'в' + NB + 'банке данных ФССП'],
[/^zakupki\.gov\.ru/, 'в' + NB + 'ЕИС закупок'], [/^(?:www\.)?reestr-zalogov\.ru/, 'в' + NB + 'реестре залогов'],
[/^(?:www\.)?reestr-dover\.ru/, 'в' + NB + 'реестре нотариальных доверенностей'],
[/^(?:www\.)?fips\.ru/, 'в' + NB + 'реестрах Роспатента'], [/^pub\.fsa\.gov\.ru/, 'в' + NB + 'реестре Росаккредитации'],
[/^(?:www\.)?nalog\.(?:gov\.)?ru/, 'на' + NB + 'сайте ФНС']
];
function samiTekst(url) {
var m = /^https?:\/\/([^?#]+)/i.exec(String(url || ''));
if (!m) return 'проверьте сами';
var put = m[1].toLowerCase();
for (var i = 0; i < SAMI.length; i++) if (SAMI[i][0].test(put)) return 'проверить ' + SAMI[i][1];
return 'проверить на' + NB + put.split('/')[0].replace(/^www\./, '');
}
var REESTR = {
kad: { damia: ['sudy'], ustarelo_dney: 7, sostoyanie: 'podklyuchen' },
fssp: { damia: ['fssp'], ustarelo_dney: 7, sostoyanie: 'podklyuchen' },
eis: { damia: ['rnp', 'kontrakty'], ustarelo_dney: 30, sostoyanie: 'zamorozhen', s: '2026-10-12' },
efrsb: { damia: ['bankrotstvo'], ustarelo_dney: 7, sostoyanie: 'podklyuchen' },
nalog_bi: { damia: ['priostanovki', 'mery'], ustarelo_dney: 1, sostoyanie: 'zamorozhen', s: '2026-10-12' }
};
var PO_BLOKU = {};
Object.keys(REESTR).forEach(function (id) { REESTR[id].damia.forEach(function (k) { PO_BLOKU[k] = id; }); });
var STATUSY = ['found', 'not_found', 'not_connected', 'error', 'stale', 'not_applicable', 'user'];
function dmyIz(v) {
var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || ''));
return m ? m[3] + '.' + m[2] + '.' + m[1] : '';
}
function dniMezhdu(a, b) {
var x = Date.parse(String(a || '').slice(0, 10)), y = Date.parse(String(b || '').slice(0, 10));
return isFinite(x) && isFinite(y) ? Math.floor((y - x) / 864e5) : null;
}
function statusIstochnika(b) {
if (!b || typeof b !== 'object') return 'not_connected';
if (b.otmetka_polzovatelya || b.status === 'user') return 'user';
if (b.status === 'stale' || b.ustarelo) return b.status === 'found' ? 'found' : 'stale';
if (b.status === 'found' || b.status === 'not_found' || b.status === 'not_applicable') return b.status;
if (b.oshibka || b.status === 'error') return 'error';
return 'not_connected';
}
function statusTekst(b) {
var k = statusIstochnika(b), ist = (b && (b.istochnik || b.nazvanie)) || 'источник', d = dmyIz(b && b.data_svedeniy);
if (k === 'found') return (b.ustarelo ? 'Данные на' + NB + d + ' — могли измениться. ' : '') + (b.itog || 'Сведения найдены');
if (k === 'not_found') return 'В' + NB + 'источнике записей нет' + (d ? ' — на' + NB + d : '') + '.';
if (k === 'stale') return 'Данные устарели: сведения на' + NB + d + ' — могли измениться. Это не значит, что записей нет.';
if (k === 'not_applicable') return b.prichina || 'Не применяется.';
if (k === 'user') return 'Со слов пользователя · Делоскоп не проверял.';
if (k === 'error') return 'Не удалось проверить: ' + ist + ' не ответил. Повторите позже.';
return 'Не проверяли: ' + (b && b.zamorozhen ? 'источник сейчас не обновляется.' : ist + ' пока не подключён.');
}
function ustarevanie(r) {
var dm = r && r.damia;
if (!dm || typeof dm !== 'object') return r;
var na = (r.checked_at || '').slice(0, 10), snyato = 0;
Object.keys(PO_BLOKU).forEach(function (k) {
var b = dm[k], ist = REESTR[PO_BLOKU[k]];
if (!b || typeof b !== 'object' || b.iz_egryul) return;
if (ist.sostoyanie === 'zamorozhen' && (b.status === 'not_checked' || b.sostoyanie === 'not_checked')) {
b.zamorozhen = true;
if (b.prichina && !b.prichina_api) b.prichina_api = b.prichina;
b.prichina = 'источник сейчас не' + NB + 'обновляется';
b.itog_ne_provereno = 'Не проверяли: источник сейчас не' + NB + 'обновляется.';
return;
}
if (ist.sostoyanie === 'podklyuchen' && (b.status === 'not_checked' || b.status === 'ne_provereno' || b.sostoyanie === 'not_checked')) {
b.oshibka = true;
return;
}
if (b.status !== 'found' && b.status !== 'not_found') return;
var dn = dniMezhdu(b.data_svedeniy, na);
if (dn == null || dn <= ist.ustarelo_dney) return;
b.ustarelo = true; b.ustarelo_dney = dn; snyato++;
if (b.status === 'not_found') {
b.status_do = 'not_found'; b.status = 'stale'; b.sostoyanie = 'stale';
b.prichina = 'данные на' + NB + dmyIz(b.data_svedeniy) + ' устарели — сведения могли измениться';
b.itog_ne_provereno = 'Данные устарели: сведения на' + NB + dmyIz(b.data_svedeniy) + '.';
}
});
if (snyato && dm.polnota && typeof dm.polnota === 'object' && isFinite(dm.polnota.provereno)) {
dm.polnota = { provereno: Math.max(0, Number(dm.polnota.provereno) - snyato), iz: dm.polnota.iz, ustarelo: snyato };
}
return r;
}
var KLYUCHI_STORON = { istcy: 1, istec: 1, otvetchiki: 1, otvetchik_imya: 1, storony: 1, vzyskatel: 1, vzyskateli: 1, dolzhnik: 1,
'Ист': 1, 'Ответ': 1, 'ДолжНаим': 1, 'Должник': 1, 'Взыскатель': 1, 'Истец': 1, 'Ответчик': 1, 'ВзыскНаим': 1 };
var RE_IP = /^\s*(ИП|индивидуальный\s+предприниматель)(\s|$)/i;
var RE_FIO_INIC = /^\s*[А-ЯЁ][а-яё]+(?:-[А-ЯЁ][а-яё]+)?\s+[А-ЯЁ]\.\s*(?:[А-ЯЁ]\.?)?\s*$/;
var RE_FIO_INIC2 = /^\s*[А-ЯЁ]\.\s*(?:[А-ЯЁ]\.)?\s*[А-ЯЁ][а-яё]+(?:-[А-ЯЁ][а-яё]+)?\s*$/;
var RE_FIO_POLN = /^\s*(?:[А-ЯЁ][А-ЯЁа-яё-]+\s+){2,3}(?:[А-ЯЁ][А-ЯЁа-яё-]*(?:вич|вна|ична|ВИЧ|ВНА|ИЧНА)|[Оо]глы|[Кк]ызы|ОГЛЫ|КЫЗЫ)\s*$/;
function storona(v) {
if (typeof v !== 'string') return v;
if (RE_IP.test(v)) return 'индивидуальный предприниматель';
if (RE_FIO_INIC.test(v) || RE_FIO_INIC2.test(v) || RE_FIO_POLN.test(v)) return 'физическое лицо';
return v;
}
function obStorony(o, gl) {
['naimenovanie', 'name', 'fio', 'imya', 'Наим', 'НаимПолн', 'НаимСокр', 'ФИО'].forEach(function (p) { if (typeof o[p] === 'string') o[p] = storona(o[p]); });
if (typeof o.fio === 'string' && o.fio) o.fio = 'физическое лицо';
['inn', 'ИНН', 'ogrn', 'ОГРН', 'ogrnip', 'ОГРНИП'].forEach(function (p) { if (/^\d{12}$|^\d{15}$/.test(String(o[p] == null ? '' : o[p]))) delete o[p]; });
return maskaStoron(o, gl);
}
function maskaStoron(x, gl) {
if (!x || typeof x !== 'object' || (gl = gl || 0) > 6) return x;
Object.keys(x).forEach(function (k) {
var v = x[k];
if (KLYUCHI_STORON[k] === 1) {
if (typeof v === 'string') x[k] = storona(v);
else if (Array.isArray(v)) x[k] = v.map(function (e) { return typeof e === 'string' ? storona(e) : (e && typeof e === 'object' ? obStorony(e, gl + 1) : e); });
else if (v && typeof v === 'object') obStorony(v, gl + 1);
} else if (v && typeof v === 'object') maskaStoron(v, gl + 1);
});
return x;
}
var SVERKA = { kratno: 100, summa: 1e9 };
var BALANS_KPI = /^(Активы|Собственный капитал|Фирме должны|Фирма должна|Деньги на счетах|Заёмные средства|Долги)/i;
var BALANS_STROKI = /^(Доля заёмных средств|Деньги на счетах|Текущая ликвидность|Собственный капитал|Активы)/i;
function razryady(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, NB); }
function razSkl(n) { var a = Math.abs(Math.round(n)) % 100, b = a % 10; return a > 10 && a < 20 ? 'раз' : b >= 2 && b <= 4 ? 'раза' : 'раз'; }
function ryadGod(ryad) {
var po = {};
(Array.isArray(ryad) ? ryad : []).forEach(function (x) {
if (x && isFinite(+x.year) && x.value !== null && x.value !== '' && typeof x.value !== 'boolean' && isFinite(Number(x.value))) po[+x.year] = Number(x.value);
});
return Object.keys(po).map(Number).sort(function (a, b) { return a - b; }).map(function (g) { return { g: g, v: po[g] }; });
}
function neSverennye(r) {
var ch = r && r.dossier && r.dossier.charts, a = ryadGod(ch && ch.revenue), out = [], pr = null;
a.forEach(function (x) {
if (pr && x.v >= SVERKA.summa && x.v >= SVERKA.kratno * pr.v) out.push({ god: x.g, summa: x.v, proshlyj: { god: pr.g, summa: pr.v }, kratno: x.v / pr.v });
else if (x.v > 0) pr = x;
});
return out;
}
var POKAZATELI = { vyruchka: 'выручка', pribyl: 'прибыль', nalog: 'налог на прибыль', balans: 'баланс' };
function sverkaServera(r) {
var dv = r.dengi && r.dengi.vyruchka, src = Array.isArray(r.ne_svereno) ? r.ne_svereno : dv && Array.isArray(dv.ne_svereno) ? dv.ne_svereno : [];
var goda = {}, pk = [];
src.forEach(function (x) {
var g = x && parseInt(x.god, 10);
if (!(g >= 2000 && g <= 2100)) return;
goda[g] = true;
(Array.isArray(x.pokazateli) ? x.pokazateli : []).forEach(function (k) { var t = POKAZATELI[k]; if (t && pk.indexOf(t) < 0) pk.push(t); });
});
var spisok = Object.keys(goda).map(Number).sort(function (a, b) { return a - b; });
if (!spisok.length) return r;
var D = r.dossier && typeof r.dossier === 'object' ? r.dossier : null, ch = D && D.charts;
if (ch && typeof ch === 'object') ['revenue', 'profit', 'income_tax'].forEach(function (k) {
if (Array.isArray(ch[k])) ch[k] = ch[k].filter(function (x) { return !(x && goda[+x.year]); });
});
(D && Array.isArray(D.sections) ? D.sections : []).forEach(function (sk) {
if (sk && sk.id === 'dynamics' && Array.isArray(sk.rows)) sk.rows = sk.rows.filter(function (x) { return !(Array.isArray(x) && /^\d{4}$/.test(String(x[0]).trim()) && goda[+String(x[0]).trim()]); });
});
if (D && Array.isArray(D.kpi)) {
var poGodam = {};
src.forEach(function (x) { var g = x && parseInt(x.god, 10); if (g >= 2000 && g <= 2100) poGodam[g] = Array.isArray(x.pokazateli) && x.pokazateli.length ? x.pokazateli : ['vyruchka', 'pribyl']; });
var RYAD = { 'Выручка': ['vyruchka', ch && ch.revenue], 'Чистая прибыль': ['pribyl', ch && ch.profit] }, vyrNe = false;
Object.keys(poGodam).forEach(function (g) { if (poGodam[g].indexOf('vyruchka') >= 0) vyrNe = true; });
D.kpi = D.kpi.filter(function (k) {
var L = String((k && k.label) || ''), m = /^(Выручка|Чистая прибыль) за (\d{4})$/.exec(L);
if (vyrNe && /^Налоговая нагрузка/i.test(L)) return false;
if (!m || !poGodam[+m[2]] || poGodam[+m[2]].indexOf(RYAD[m[1]][0]) < 0) return true;
var a = ryadGod(RYAD[m[1]][1]).filter(function (x) { return !goda[x.g]; }), p = a.length ? a[a.length - 1] : null;
if (!p) return false;
var pr = a.filter(function (x) { return x.g === p.g - 1; })[0];
k.label = m[1] + ' за ' + p.g; k.value = p.v; k.delta = pr && pr.v > 0 ? Math.round((p.v / pr.v - 1) * 100) : null;
return true;
});
}
if (dv && goda[+dv.god]) {
var rvS = ryadGod(ch && ch.revenue).filter(function (x) { return !goda[x.g] && x.v > 0; }), pv = rvS.length ? rvS[rvS.length - 1] : null;
r.dengi.vyruchka = pv ? { summa: pv.v, god: pv.g, istochnik: 'ГИР БО ФНС, годовая бухгалтерская отчётность', zamena_za: +dv.god }
: { summa: null, god: null, istochnik: dv.istochnik, zamena_za: +dv.god };
if ('dolya' in r.dengi) r.dengi.dolya = null;
if (r.dengi.doli && typeof r.dengi.doli === 'object') r.dengi.doli = null;
dv = r.dengi.vyruchka;
}
var odin = spisok.length === 1, gt = odin ? spisok[0] + NB + 'год' : spisok.slice(0, -1).join(', ') + ' и' + NB + spisok[spisok.length - 1] + NB + 'годы';
if (!pk.length) pk = ['доходы'];
var chto = pk.length > 1 ? pk.slice(0, -1).join(', ') + ' и' + NB + pk[pk.length - 1] : pk[0];
var odnoChislo = pk.length === 1 && pk[0] !== 'доходы';
r.sverka_servera = spisok;
r.sverka_dohodov_tekst = chto.charAt(0).toUpperCase() + chto.slice(1) + ' за' + NB + gt + ' в' + NB + 'открытых данных ФНС ' +
(odnoChislo ? 'расходится' : 'расходятся') + ' с' + NB + 'прошлыми годами в' + NB + 'сотни раз — так бывает при ошибке единиц в' + NB + 'наборе. ' +
(odin ? 'Этот год' : 'Эти годы') + ' не' + NB + 'учитываем — ни в' + NB + 'выручке, ни в' + NB + 'налоговой нагрузке, ни в' + NB + 'Индексе' +
(dv && +dv.god > 0 && +dv.god < spisok[0] ? '; выручка в' + NB + 'отчёте — за' + NB + dv.god + NB + 'год по бухотчётности' : '') +
'. Сверьте с' + NB + 'бухотчётностью на' + NB + 'bo.nalog.gov.ru.';
var S = Array.isArray(r.signals) ? r.signals : (r.signals = []), nov = spisok[spisok.length - 1];
if (!S.some(function (s) { return s && s.id === 'sverka_dohodov'; })) S.push({
id: 'sverka_dohodov', title: 'Доходы за' + NB + nov + NB + 'год', status: 'not_checked',
detail: 'Не сверены: расходятся с' + NB + 'прошлыми годами в' + NB + 'сотни раз — в' + NB + 'оценку не' + NB + 'взяли',
pains: [], source: 'ФНС, открытые данные: доходы и расходы организации', as_of: '31.12.' + nov, sverka_dohodov: true });
return r;
}
var ODIN_GOD = { summa: 1e9, kAktivam: 1e4 };
function naUsn(D) {
var est = false;
(Array.isArray(D.sections) ? D.sections : []).forEach(function (sk) {
(sk && Array.isArray(sk.rows) ? sk.rows : []).forEach(function (x) {
if (!Array.isArray(x)) return;
if (/^Налоговый режим/i.test(String(x[0])) && /(^|[^А-ЯЁа-яё])(А?УСН)([^А-ЯЁа-яё]|$)|упрощ/i.test(String(x[1]))) est = true;
if (/^Уплачено:.*упрощенн/i.test(String(x[0]))) est = true;
});
});
return est;
}
function sverkaOdinGod(r) {
var D = r.dossier, ch = D && D.charts;
if (!ch || typeof ch !== 'object') return r;
var a = ryadGod(ch.revenue).filter(function (x) { return x.v > 0; });
if (a.length !== 1 || a[0].v < ODIN_GOD.summa) return r;
var god = a[0].g, summa = a[0].v, bal = ch.balance && typeof ch.balance === 'object' && !Array.isArray(ch.balance) ? ch.balance : null;
var aktK = (Array.isArray(D.kpi) ? D.kpi : []).filter(function (k) { return k && /^Активы$/.test(String(k.label || '').trim()) && isFinite(Number(k.value)) && k.value !== null; })[0];
var aktivy = bal && parseInt(bal.year, 10) === god && aktK ? Math.max(Number(aktK.value), 0) : null;
var poAktivam = aktivy !== null && summa >= ODIN_GOD.kAktivam * Math.max(aktivy, 1), usn = naUsn(D);
if (!poAktivam && !usn) return r;
r.sverka_odin_god = { god: god, summa: summa, aktivy: aktivy, usn: usn };
['revenue', 'profit', 'income_tax'].forEach(function (k) {
if (Array.isArray(ch[k])) ch[k] = ch[k].filter(function (x) { return !(x && +x.year === god); });
});
if (Array.isArray(D.kpi)) D.kpi = D.kpi.filter(function (k) {
var L = String((k && k.label) || '');
return !(new RegExp('^(Выручка|Чистая прибыль) за ' + god + '$').test(L) || /^Налоговая нагрузка/i.test(L));
});
var dv = r.dengi && r.dengi.vyruchka;
if (dv && +dv.god === god) {
r.dengi.vyruchka = { summa: null, god: null, istochnik: dv.istochnik, zamena_za: god };
if ('dolya' in r.dengi) r.dengi.dolya = null;
if (r.dengi.doli && typeof r.dengi.doli === 'object') r.dengi.doli = null;
}
var pochemu = poAktivam
? 'в' + NB + razryady(summa / Math.max(aktivy, 1)) + NB + razSkl(summa / Math.max(aktivy, 1)) + ' больше активов на' + NB + '31.12.' + god + ' (' + razryady(aktivy) + NB + '₽)' +
(usn ? ', а' + NB + 'компания на' + NB + 'УСН, где лимит доходов — 450' + NB + 'млн' + NB + '₽ в' + NB + 'год' : '')
: 'а' + NB + 'компания на' + NB + 'УСН, где лимит доходов — 450' + NB + 'млн' + NB + '₽ в' + NB + 'год';
var tekst = 'Доходы за' + NB + god + NB + 'год в' + NB + 'открытых данных ФНС — ' + razryady(summa) + NB + '₽, ' + pochemu + '. ' +
'Прошлых лет для сверки в' + NB + 'наборе нет; так бывает при ошибке единиц. В' + NB + 'показатели и' + NB + '«Деньги на' + NB + 'кону» эту сумму не' + NB + 'берём; ' +
'итог проверки — как у' + NB + 'сервера. Сверьте с' + NB + 'бухотчётностью на' + NB + 'bo.nalog.gov.ru.';
r.sverka_dohodov_tekst = tekst;
(Array.isArray(D.sections) ? D.sections : []).forEach(function (sk) {
if (!sk || !Array.isArray(sk.rows)) return;
if (sk.id === 'finance') {
var na = sk.rows.filter(function (x) { return Array.isArray(x) && x[0] === 'Данные на'; })[0], g = na && /(\d{4})\s*$/.exec(String(na[1]));
if (g && +g[1] !== god) return;
sk.rows = sk.rows.filter(function (x) { return !(Array.isArray(x) && /^(Доходы за год|Расходы за год|Финансовый результат|Рентабельность|Налоговая нагрузка|Доход на одного сотрудника)/i.test(String(x[0]))); });
sk.comment = tekst;
}
if (sk.id === 'dynamics') {
sk.rows = sk.rows.filter(function (x) { return !(Array.isArray(x) && /^\d{4}$/.test(String(x[0]).trim()) && +String(x[0]).trim() === god && /выручк/i.test(String(x[1]))); });
sk.comment = 'Год ' + god + ' не' + NB + 'показываем: доходы в' + NB + 'открытых данных ФНС не' + NB + 'сходятся с' + NB + 'балансом того' + NB + 'же года.';
}
});
(Array.isArray(r.signals) ? r.signals : []).forEach(function (s) {
if (!s || !(s.id === 'tax_burden' || /^Низкая налоговая нагрузка/i.test(String(s.title || '')))) return;
var m = /уплачено налогов\s+([\d\s\u00a0]+)\s*₽/i.exec(String(s.detail || ''));
s.detail = (m ? 'Уплачено налогов ' + m[1].trim() + NB + '₽; д' : 'Д') + 'оходы за' + NB + god + NB + 'год в' + NB + 'наборе ФНС не' + NB + 'сверены — сумму не' + NB + 'показываем';
s.sverka_odin_god = true;
});
return r;
}
function sverkaDohodov(r) {
if (!r || typeof r !== 'object' || r.sverka_dohodov || r.sverka_servera || r.sverka_odin_god) return r;
var ns = neSverennye(r);
if (!ns.length) { sverkaServera(r); return r.sverka_servera ? r : sverkaOdinGod(r); }
var D = r.dossier, ch = D.charts, goda = {}, nov = ns[ns.length - 1];
ns.forEach(function (x) { goda[x.god] = true; });
r.sverka_dohodov = ns;
['revenue', 'profit', 'income_tax'].forEach(function (k) {
if (Array.isArray(ch[k])) ch[k] = ch[k].filter(function (x) { return !(x && goda[+x.year]); });
});
var bal = ch.balance && typeof ch.balance === 'object' && !Array.isArray(ch.balance) ? ch.balance : null, balGod = bal ? parseInt(bal.year, 10) : NaN;
var aktK = (Array.isArray(D.kpi) ? D.kpi : []).filter(function (k) { return k && /^Активы(\s|$)/.test(String(k.label || '')); })[0];
var balNe = !!(bal && goda[balGod] && aktK && Number(aktK.delta) >= (SVERKA.kratno - 1) * 100);
if (balNe) {
r.sverka_balansa = { god: balGod, kratno: 1 + Number(aktK.delta) / 100 };
delete ch.balance;
if (ch.debts && typeof ch.debts === 'object' && parseInt(ch.debts.year, 10) === balGod) delete ch.debts;
}
var rv = ryadGod(ch.revenue), pf = ryadGod(ch.profit);
function poslednij(a) { return a.length ? a[a.length - 1] : null; }
function delta(a, g) {
var t = a.filter(function (x) { return x.g === g; })[0], p = a.filter(function (x) { return x.g === g - 1; })[0];
return t && p && p.v > 0 ? Math.round((t.v / p.v - 1) * 100) : null;
}
if (Array.isArray(D.kpi)) D.kpi = D.kpi.filter(function (k) {
var L = String((k && k.label) || ''), m = /^(Выручка|Чистая прибыль) за (\d{4})$/.exec(L);
if (/^Налоговая нагрузка/i.test(L)) return false;
if (balNe && !/ за \d{4}$/.test(L) && BALANS_KPI.test(L)) return false;
if (!/ за \d{4}$/.test(L) && Number(k.delta) >= (SVERKA.kratno - 1) * 100) return false;
if (!m || !goda[+m[2]]) return true;
var a = m[1] === 'Выручка' ? rv : pf, p = poslednij(a);
if (!p) return false;
k.label = m[1] + ' за ' + p.g; k.value = p.v; k.delta = delta(a, p.g);
return true;
});
var dv = r.dengi && r.dengi.vyruchka;
if (dv && goda[+dv.god]) {
var pv = poslednij(rv);
r.dengi.vyruchka = pv && pv.v > 0 ? { summa: pv.v, god: pv.g, istochnik: 'ГИР БО ФНС, годовая бухгалтерская отчётность', zamena_za: +dv.god }
: { summa: null, god: null, istochnik: dv.istochnik, zamena_za: +dv.god };
if ('dolya' in r.dengi) r.dengi.dolya = null;
if (r.dengi.doli && typeof r.dengi.doli === 'object') r.dengi.doli = null;
}
var tekst = 'Доходы за' + NB + nov.god + NB + 'год в' + NB + 'открытых данных ФНС — ' + razryady(nov.summa) + NB + '₽, в' + NB +
razryady(nov.kratno) + NB + razSkl(nov.kratno) + ' больше, чем за' + NB + nov.proshlyj.god + NB + 'год (' + razryady(nov.proshlyj.summa) + NB + '₽). ' +
'Так бывает при ошибке единиц в' + NB + 'наборе. Этот год не' + NB + 'учитываем — ни в' + NB + 'выручке, ни в' + NB + 'налоговой нагрузке, ни в' + NB + 'Индексе; ' +
'сверьте с' + NB + 'бухотчётностью на' + NB + 'bo.nalog.gov.ru.' +
(balNe ? ' Баланс на' + NB + '31.12.' + balGod + ' из' + NB + 'того' + NB + 'же ответа тоже вырос в' + NB + razryady(r.sverka_balansa.kratno) + NB + razSkl(r.sverka_balansa.kratno) + ' — его не' + NB + 'показываем.' : '');
r.sverka_dohodov_tekst = tekst;
(Array.isArray(D.sections) ? D.sections : []).forEach(function (sk) {
if (!sk || !Array.isArray(sk.rows)) return;
if (sk.id === 'finance') {
var na = sk.rows.filter(function (x) { return Array.isArray(x) && x[0] === 'Данные на'; })[0], g = na && /(\d{4})\s*$/.exec(String(na[1]));
if (g && !goda[+g[1]]) return;
sk.rows = sk.rows.filter(function (x) { return !(Array.isArray(x) && /^(Доходы за год|Расходы за год|Финансовый результат|Рентабельность|Налоговая нагрузка|Доход на одного сотрудника)/i.test(String(x[0]))); });
sk.comment = tekst;
}
if (sk.id === 'dynamics') {
sk.rows = sk.rows.filter(function (x) { return !(Array.isArray(x) && (goda[+String(x[0]).trim()] && /^\d{4}$/.test(String(x[0]).trim()) || /^Средний рост выручки/i.test(String(x[0])) ||
balNe && BALANS_STROKI.test(String(x[0])))); });
var ost = (String(sk.comment || '').match(/[^.]+\.?/g) || []).map(function (f) { return f.trim(); }).filter(function (f) { return f && !/выручк|рентабельн|раст[её]т|прибыл|зарабатыва|сокращ/i.test(f) && !(balNe && /оборотн|ликвидн|заём|долг|капитал|на счетах/i.test(f)); });
sk.comment = ['Год ' + Object.keys(goda).join(', ') + ' не' + NB + 'показываем: доходы в' + NB + 'открытых данных ФНС не' + NB + 'сходятся с' + NB + 'прошлыми годами.'].concat(ost).join(' ');
}
});
var S = Array.isArray(r.signals) ? r.signals : (r.signals = []), stroka = {
id: 'sverka_dohodov', title: 'Доходы за' + NB + nov.god + NB + 'год', status: 'not_checked',
detail: 'Не сверены: в' + NB + razryady(nov.kratno) + NB + razSkl(nov.kratno) + ' больше, чем за' + NB + nov.proshlyj.god + NB + 'год — в' + NB + 'оценку не' + NB + 'взяли',
pains: [], source: 'ФНС, открытые данные: доходы и расходы организации', as_of: '31.12.' + nov.god, sverka_dohodov: true };
var i = -1;
S.forEach(function (s, j) { if (i < 0 && s && (s.id === 'tax_burden' || /^Низкая налоговая нагрузка/i.test(String(s.title || '')))) i = j; });
var doS = S.slice();
if (i >= 0) S.splice(i, 1, stroka); else S.push(stroka);
if (!(i >= 0 && pereschitatItog(r, doS, S))) {
if (typeof r.verdict === 'string') r.verdict = r.verdict.replace(/,\s*низкая налоговая нагрузка|низкая налоговая нагрузка,\s*/i, '');
}
if (r.sverka_itoga) r.sverka_dohodov_tekst = tekst + ' Итог проверки считаем без строки о' + NB + 'налоговой нагрузке — она стояла на' + NB + 'этом числе.';
return r;
}
var ITOG = {
low: { t: 'Низкий риск', v: function (p) { return !p.length ? 'Работать можно. Серьёзных признаков риска не найдено.' : p.length === 1 ? 'Работать можно. Есть один момент: ' + p[0] + '. Уточните его перед крупной оплатой.' : null; } },
medium: { t: 'Средний риск', v: function (p) { return 'Работать можно с осторожностью: обратите внимание — ' + p.join(', ') + '. Перед крупной оплатой запросите документы и сохраните их в деле.'; } },
high: { t: 'Высокий риск', v: function (p) { return 'Работать не рекомендуем: ' + p.join(', ') + '. Платёж такой компании может вызвать вопросы банка по 115-ФЗ, а сделка — у налоговой.'; } }
};
var STUPEN = { low: 0, medium: 1, high: 2 };
function itogPoStrokam(S) {
var bad = [], warn = [];
S.forEach(function (s) {
if (!s || typeof s !== 'object') return;
var t = String(s.title || ''); t = t.charAt(0).toLowerCase() + t.slice(1);
if (s.status === 'bad') bad.push(t); else if (s.status === 'warn') warn.push(t);
});
var lvl = bad.length || warn.length >= 3 ? 'high' : warn.length === 2 ? 'medium' : 'low';
var p = bad.length ? bad : warn, v = ITOG[lvl].v(p);
return v ? { lvl: lvl, verdict: v } : null;
}
function pereschitatItog(r, doS, S) {
var bylo = itogPoStrokam(doS), stalo = itogPoStrokam(S);
if (!bylo || !stalo || r.risk_level !== bylo.lvl || r.verdict !== bylo.verdict) return false;
if (r.risk_title != null && r.risk_title !== ITOG[bylo.lvl].t) return false;
if (STUPEN[stalo.lvl] > STUPEN[bylo.lvl]) return false;
r.verdict = stalo.verdict;
if (stalo.lvl !== bylo.lvl) {
r.sverka_itoga = { bylo: bylo.lvl, stalo: stalo.lvl };
r.risk_level = stalo.lvl;
if (r.risk_title != null) r.risk_title = ITOG[stalo.lvl].t;
}
return true;
}
function dopolnit(r) {
if (!r || typeof r !== 'object' || !r.company) return r;
var dm = r.damia && typeof r.damia === 'object' ? r.damia : null;
if (dm) { maskaStoron(dm); privestiSlovar(dm); sudyItog(dm.sudy); sudyNol(dm.sudy); ustarevanie(r); }
var est = dm && dm.bankrotstvo && typeof dm.bankrotstvo === 'object' ? dm.bankrotstvo : null;
var bankrotEgryul = String((r.company || {}).status || '').toUpperCase() === 'BANKRUPT';
if (!est || !OTVETIL[est.status] || (bankrotEgryul && est.status === 'not_found')) {
var b = bankrotstvoIzEgryul(r);
if (b) {
if (!dm) { dm = {}; r.damia = dm; }
if (est && est.proverit_samim) b.proverit_samim = est.proverit_samim;
dm.bankrotstvo = b;
if (dm.polnota && typeof dm.polnota === 'object' && isFinite(dm.polnota.provereno) && !(est && OTVETIL[est.status]) && !(est && est.ustarelo)) {
dm.polnota = { provereno: Number(dm.polnota.provereno) + 1, iz: dm.polnota.iz };
}
}
}
var f = dm && dm.fssp;
if (f && typeof f === 'object' && OTVETIL[f.status] && f.sostoyanie !== f.status) f.sostoyanie = f.status;
if (dm) Object.keys(dm).forEach(function (k) { var b = dm[k]; if (b && typeof b === 'object' && k !== 'polnota') { b.status_edinyj = statusIstochnika(b); b.status_edinyj_tekst = statusTekst(b); } });
sverkaDohodov(r);
return r;
}
function uchten(b) {
if (!b || typeof b !== 'object' || b.iz_egryul || b.ustarelo) return false;
return b.status === 'provereno' || b.status === 'found' || b.status === 'not_found';
}
return { dopolnit: dopolnit, ustarevanie: ustarevanie, statusIstochnika: statusIstochnika, statusTekst: statusTekst, STATUSY: STATUSY, REESTR: REESTR, bankrotstvoIzEgryul: bankrotstvoIzEgryul, uchten: uchten, privestiSlovar: privestiSlovar, maskaStoron: maskaStoron, storona: storona, sudyItog: sudyItog, sudyNol: sudyNol, samiTekst: samiTekst, OGOVORKA_EFRSB: OGOVORKA_EFRSB, sverkaDohodov: sverkaDohodov, neSverennye: neSverennye, SVERKA: SVERKA, ODIN_GOD: ODIN_GOD };
});
;
/* --- /js/imya.js --- */
(function (root, factory) {
var api = factory();
if (typeof module === 'object' && module.exports) module.exports = api;
else root.DlkImya = api;
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
var KAV = /["\u201C\u201D\u201E\u00AB\u00BB]/;
var PROBEL = /[\s\u00A0(\[\/]/;
function kavychki(s) {
if (s == null) return s;
s = String(s);
if (!KAV.test(s)) return s;
var out = '', glub = 0, predOtkr = false;
for (var i = 0; i < s.length; i++) {
var ch = s.charAt(i);
if (!KAV.test(ch)) { out += ch; predOtkr = false; continue; }
var pred = i > 0 ? s.charAt(i - 1) : '', sled = i + 1 < s.length ? s.charAt(i + 1) : '';
var otkr;
if (ch === '\u00AB' || ch === '\u201E') otkr = true;
else if (ch === '\u00BB') otkr = false;
else if (glub === 0) otkr = true;
else otkr = (pred === '' || PROBEL.test(pred) || predOtkr) && sled !== '' && !/\s/.test(sled);
if (otkr) { out += glub === 0 ? '\u00AB' : '\u201E'; glub++; }
else if (glub > 0) { glub--; out += glub === 0 ? '\u00BB' : '\u201C'; }
predOtkr = otkr;
}
while (glub > 0) { glub--; out += glub === 0 ? '\u00BB' : '\u201C'; }
return out;
}
var OPF_SLOVA = ['ОБЩЕСТВО', 'ТОВАРИЩЕСТВО', 'КОРПОРАЦИЯ', 'КОМПАНИЯ', 'ПРЕДПРИЯТИЕ', 'УЧРЕЖДЕНИЕ', 'КООПЕРАТИВ',
'ПАРТНЕРСТВО', 'ПАРТНЁРСТВО', 'ОРГАНИЗАЦИЯ', 'ФОНД', 'ХОЛДИНГ', 'ГОСКОРПОРАЦИЯ'];
var OPF_SOKR = /^(ООО|ОАО|ЗАО|ПАО|НАО|АО|АНО|ГУП|МУП|ФГУП|УК)(\s|["\u00AB\u201E]|$)/;
function organizaciya(s) {
if (typeof s !== 'string') return false;
s = s.trim();
if (!s) return false;
if (OPF_SOKR.test(s) || KAV.test(s)) return true;
return s.toUpperCase().split(/[^А-ЯЁA-Z]+/).some(function (w) { return OPF_SLOVA.indexOf(w) >= 0; });
}
function ispravitOtvet(r) {
if (!r || typeof r !== 'object') return r;
var c = r.company;
if (c && typeof c === 'object') {
if (typeof c.name_short === 'string') c.name_short = kavychki(c.name_short);
if (typeof c.name_full === 'string') c.name_full = kavychki(c.name_full);
if (c.kind !== 'INDIVIDUAL' && organizaciya(c.director_name)) {
c.director_org = true;
c.director_name = kavychki(c.director_name.trim());
if (!c.director_post || !String(c.director_post).trim()) c.director_post = 'Управляющая организация';
}
}
var sek = r.dossier && r.dossier.sections;
if (Array.isArray(sek)) sek.forEach(function (x) {
(x && Array.isArray(x.rows) ? x.rows : []).forEach(function (row) {
if (Array.isArray(row) && typeof row[0] === 'string' && typeof row[1] === 'string' && /наименовани/i.test(row[0])) row[1] = kavychki(row[1]);
});
var rows = x && Array.isArray(x.rows) ? x.rows : [], org = false;
rows.forEach(function (row) {
if (Array.isArray(row) && row[0] === 'Руководитель' && organizaciya(row[1]) && !(c && c.kind === 'INDIVIDUAL')) {
row[0] = 'Управляющая организация'; row[1] = kavychki(row[1].trim()); org = true;
}
});
if (org) {
rows.forEach(function (row) { if (Array.isArray(row) && row[0] === 'Руководит с') row[0] = 'Управляет с'; });
if (x.comment === 'Руководитель стабилен.') x.comment = 'Управляющая организация не менялась.';
}
});
var ist = typeof DlkIstochniki !== 'undefined' ? DlkIstochniki : (typeof require === 'function' ? (function () { try { return require('./istochniki.js'); } catch (e) { return null; } })() : null);
if (ist && ist.dopolnit) ist.dopolnit(r);
return r;
}
return { kavychki: kavychki, ispravitOtvet: ispravitOtvet, organizaciya: organizaciya };
});
;
/* --- /js/kanaly.js --- */
(function (root, factory) {
var api = factory();
if (typeof module === 'object' && module.exports) module.exports = api;
else root.DlkKanaly = api;
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
var DOMENY = { max: /^https:\/\/max\.ru\/[A-Za-z0-9_.\-\/?=&]+$/, vk: /^https:\/\/vk\.me\/[A-Za-z0-9_.\-]+$/, tg: /^https:\/\/t\.me\/[A-Za-z0-9_]+$/ };
function ssylki(d) {
var out = {};
Object.keys(DOMENY).forEach(function (k) {
var u = d && typeof d[k] === 'string' ? d[k].trim() : '';
if (u && DOMENY[k].test(u)) out[k] = u;
});
return out;
}
function primenit(doc, s) {
var est = false;
Array.prototype.forEach.call(doc.querySelectorAll('[data-kanal]'), function (a) {
var u = s[a.getAttribute('data-kanal')];
if (u) { a.href = u + (u.indexOf('?') < 0 ? '?' : '&') + 'start=sait'; a.hidden = false; a.rel = 'noopener'; est = true; }
else a.hidden = true;
});
Array.prototype.forEach.call(doc.querySelectorAll('[data-kanaly-blok]'), function (b) { b.hidden = !est; });
Array.prototype.forEach.call(doc.querySelectorAll('[data-kanaly-net]'), function (b) { b.hidden = est; });
return est;
}
if (typeof document !== 'undefined' && typeof fetch === 'function') {
var go = function () {
fetch('/data/kanaly.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : {}; })
.then(function (d) { primenit(document, ssylki(d)); }).catch(function () {});
};
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
}
return { ssylki: ssylki, primenit: primenit, DOMENY: DOMENY };
});
;
/* --- /js/portfel.js --- */
(function (root, factory) {
var api = factory();
if (typeof module === 'object' && module.exports) module.exports = api;
else root.Portfel = api;
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
var NB = '\u00a0';
var K_SNIMKI = 'dlk_snimki', K_NEDAVNIE = 'dlk_nedavnie', K_ZAMETKI = 'dlk_zametki';
var ZAMETKA_MAX = 200, ZAMETOK_MAX = 300;
var DEN = 864e5, STARYJ_DNEJ = 30, POKAZ = 10;
var UR = {
mnogo: { p: 0, t: 'Много признаков риска', s: 'много признаков риска' },
ser: { p: 1, t: 'Есть серьёзные сигналы', s: 'есть серьёзные сигналы' },
vopr: { p: 2, t: 'Есть вопросы', s: 'есть вопросы' },
bez: { p: 3, t: 'Без серьёзных сигналов', s: 'без серьёзных сигналов' },
net: { p: 4, t: 'Итог не сохранён', s: '' }
};
var IZ_API = { high: 'ser', medium: 'vopr', low: 'bez' };
var INN_RE = /^\d{10}(\d{2})?$/;
var ISKL = { '105': 1, '106': 1, '107': 1, '108': 1, '110': 1 };
var ISKLYUCHENA = { '407': 1, '414': 1, '415': 1, '418': 1, '420': 1 };
function kav(t) { var D = typeof window !== 'undefined' && window.DlkImya; return D ? D.kavychki(t) : t; }
function esc(t) {
return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
});
}
function mn(n, f1, f2, f5) {
var a = Math.abs(n) % 100, b = a % 10;
if (a > 10 && a < 20) return f5;
if (b > 1 && b < 5) return f2;
if (b === 1) return f1;
return f5;
}
function uroven(x) {
if (!x) return 'net';
var ix = Number(x.ix);
if (x.ix != null && isFinite(ix) && ix >= 1 && ix <= 99) return ix >= 70 ? 'bez' : ix >= 50 ? 'vopr' : ix >= 30 ? 'ser' : 'mnogo';
return IZ_API[x.lvl] || IZ_API[x.level] || 'net';
}
function sobrat(snimki, nedavnie) {
var po = {};
function vzyat(inn, t, ur, nm) {
inn = String(inn || '');
if (!INN_RE.test(inn) || /^0+$/.test(inn) || !isFinite(t) || t <= 0) return;
var ip = inn.length === 12, imya = ip ? '' : String(nm || '').trim().slice(0, 120);
var b = po[inn];
if (!b) { po[inn] = { inn: inn, ip: ip, t: t, ur: ur, nm: imya }; return; }
if (t > b.t) { b.t = t; b.ur = ur; if (imya) b.nm = imya; }
else if (!b.nm && imya) b.nm = imya;
if (b.ur === 'net' && ur !== 'net' && Math.abs(t - b.t) < 3600 * 1000) b.ur = ur;
}
if (snimki && typeof snimki === 'object' && !Array.isArray(snimki)) {
Object.keys(snimki).forEach(function (inn) {
var a = Array.isArray(snimki[inn]) ? snimki[inn] : [];
a.forEach(function (s) { if (s && String(s.inn) === inn) vzyat(inn, Number(s.t), uroven(s), s.nm); });
});
}
(Array.isArray(nedavnie) ? nedavnie : []).forEach(function (x) {
if (x) vzyat(x.inn, Number(x.t), uroven(x), x.name);
});
if (snimki && typeof snimki === 'object' && !Array.isArray(snimki)) {
Object.keys(po).forEach(function (inn) {
var a = Array.isArray(snimki[inn]) ? snimki[inn].filter(function (s) { return s && String(s.inn) === inn && isFinite(Number(s.t)); }) : [];
if (!a.length || po[inn].ip) return;
var z = a.reduce(function (m, s) { return Number(s.t) > Number(m.t) ? s : m; });
var k = String(z.kod || '');
if ((ISKL[k] || ISKLYUCHENA[k]) && Number(z.t) >= po[inn].t - 3600 * 1000) po[inn].isk = k;
});
}
return Object.keys(po).map(function (k) { return po[k]; }).sort(function (a, b) {
return (UR[a.ur].p - UR[b.ur].p) || (a.t - b.t);
});
}
function dm(t, now) {
var d = new Date(t), n = new Date(now);
var s = ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2);
return d.getFullYear() !== n.getFullYear() ? s + '.' + d.getFullYear() : s;
}
function dnej(t, now) {
var a = new Date(t), b = new Date(now);
a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0);
return Math.max(0, Math.round((b - a) / DEN));
}
function kogda(t, now) {
var n = dnej(t, now), d = dm(t, now);
if (n > STARYJ_DNEJ) return { staryj: true, t: 'Сведения на' + NB + d + ' — перед платежом перепроверьте' };
var s = n === 0 ? 'сегодня' : n === 1 ? 'вчера' : n + NB + mn(n, 'день', 'дня', 'дней') + ' назад';
return { staryj: false, t: 'Проверено ' + s + ' · ' + d };
}
function svetofor(rows) {
var c = { mnogo: 0, ser: 0, vopr: 0, bez: 0 };
rows.forEach(function (r) { if (r.ur in c) c[r.ur]++; });
return ['mnogo', 'ser', 'vopr', 'bez'].filter(function (k) { return c[k]; }).map(function (k) {
return '<span class="pf__s pf__s--' + k + '"><b class="n">' + c[k] + '</b>' + NB + '— ' + UR[k].s + '</span>';
}).join(' · ');
}
var KREST = '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
var KARANDASH = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/></svg>';
function zametkaChistit(t) {
return String(t == null ? '' : t).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
.replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').replace(/\n{2,}/g, '\n').trim().slice(0, ZAMETKA_MAX).trim();
}
function redaktor(inn, z) {
var id = 'pf-z-' + inn;
return '<form class="pf__zf" data-pf-zf="' + inn + '"><label class="pf__zl" for="' + id + '">Заметка к' + NB + 'компании — видна только в' + NB + 'этом браузере. Не' + NB + 'пишите сюда паспортные данные и' + NB + 'пароли.</label>' +
'<textarea class="pf__zt ym-disable-keys" id="' + id + '" rows="2" maxlength="' + ZAMETKA_MAX + '" placeholder="Например: договор поставки до' + NB + '31.12, менеджер просил предоплату">' + esc(z || '') + '</textarea>' +
'<div class="pf__zk"><button type="submit" class="pf__zs">Сохранить</button><button type="button" class="pf__zo" data-pf-zo="' + inn + '">Отмена</button>' +
(z ? '<button type="button" class="pf__zu" data-pf-zu="' + inn + '">Удалить заметку</button>' : '') + '</div></form>';
}
function stroka(r, now, zametki, red) {
var k = kogda(r.t, now);
var z = zametki && zametki[r.inn] && zametki[r.inn].z ? String(zametki[r.inn].z) : '';
var otkryt = red === r.inn;
var imya = r.ip ? 'Индивидуальный предприниматель' : (r.nm ? kav(r.nm) : 'Компания');
return '<li class="pf__r" data-inn="' + r.inn + '">' +
'<div class="pf__a"><b class="pf__nm">' + esc(imya) + '</b><span class="pf__pill pf__pill--' + r.ur + '">' + UR[r.ur].t + '</span>' +
(r.isk ? '<span class="pf__isk">' + (ISKLYUCHENA[r.isk] ? 'Компания исключена из' + NB + 'ЕГРЮЛ' : 'ФНС готовит исключение из' + NB + 'ЕГРЮЛ' + (r.isk === '108' ? ' по' + NB + 'сведениям Банка России' : '')) + '</span>' : '') + '</div>' +
'<div class="pf__b"><span class="pf__inn n">ИНН' + NB + r.inn + '</span><span class="pf__d n' + (k.staryj ? ' pf__d--star' : '') + '">' + k.t + '</span></div>' +
(z && !otkryt ? '<p class="pf__z ym-hide-content">' + esc(z) + '</p>' : '') +
(otkryt ? redaktor(r.inn, z) : '') +
'<div class="pf__c"><button type="button" class="pf__go" data-pf-go="' + r.inn + '">Перепроверить</button>' +
'<button type="button" class="pf__zb" data-pf-z="' + r.inn + '" aria-expanded="' + otkryt + '" aria-label="' + (z ? 'Изменить заметку' : 'Добавить заметку') + '" title="' + (z ? 'Изменить заметку' : 'Добавить заметку') + '">' + KARANDASH + '</button>' +
'<button type="button" class="pf__x" data-pf-x="' + r.inn + '" aria-label="Убрать из списка">' + KREST + '</button></div></li>';
}
function html(rows, now, opt) {
opt = opt || {};
var n = rows.length;
if (!n) return '';
var vid = opt.vse ? rows : rows.slice(0, POKAZ);
var zm = opt.zametki || {}, nz = rows.filter(function (r) { return zm[r.inn] && zm[r.inn].z; }).length;
var sv = svetofor(rows);
return '<h2 class="pf__h" id="pf-h">Ваши контрагенты</h2>' +
'<p class="pf__pod">Последние проверки в' + NB + 'этом браузере — ' + n + NB + mn(n, 'компания', 'компании', 'компаний') +
'. Список хранится только у' + NB + 'вас и' + NB + 'не' + NB + 'уходит на' + NB + 'наш сервер.</p>' +
(sv ? '<p class="pf__sv">' + sv + '</p><p class="pf__nb">По последней проверке каждой компании, а' + NB + 'не' + NB + 'на' + NB + 'сегодня.</p>' : '') +
'<ul class="pf__list">' + vid.map(function (r) { return stroka(r, now, zm, opt.red); }).join('') + '</ul>' +
(n > POKAZ && !opt.vse ? '<button type="button" class="pf__vse" data-pf-vse>Показать все ' + n + '</button>' : '') +
'<div class="pf__niz"><button type="button" class="pf__clr" data-pf-clr>Очистить список</button>' +
'<div class="pf__conf" data-pf-conf hidden role="alertdialog" aria-label="Очистить список"><span>Удалить из' + NB + 'этого браузера все ' + n + NB +
mn(n, 'проверку', 'проверки', 'проверок') + (nz ? ' и' + NB + 'заметки к' + NB + 'ним' : '') + '? Отменить нельзя.</span>' +
'<button type="button" class="pf__da" data-pf-da>Удалить</button><button type="button" class="pf__net" data-pf-net>Оставить</button></div></div>';
}
function chitat(ls) {
var s = {}, n = [];
try { var o = JSON.parse(ls.getItem(K_SNIMKI) || '{}'); if (o && typeof o === 'object' && !Array.isArray(o)) s = o; } catch (e) {}
try { var a = JSON.parse(ls.getItem(K_NEDAVNIE) || '[]'); if (Array.isArray(a)) n = a; } catch (e) {}
return { s: s, n: n };
}
function zametkiChitat(ls) {
try { var o = JSON.parse(ls.getItem(K_ZAMETKI) || '{}'); if (o && typeof o === 'object' && !Array.isArray(o)) return o; } catch (e) {}
return {};
}
function zametkaZapisat(ls, inn, tekst, t) {
inn = String(inn || '');
if (!INN_RE.test(inn)) return '';
var z = zametkaChistit(tekst), o = zametkiChitat(ls);
if (z) o[inn] = { z: z, t: Number(t) || Date.now() }; else delete o[inn];
var k = Object.keys(o);
if (k.length > ZAMETOK_MAX) k.sort(function (a, b) { return (Number(o[a].t) || 0) - (Number(o[b].t) || 0); }).slice(0, k.length - ZAMETOK_MAX).forEach(function (x) { delete o[x]; });
try { if (Object.keys(o).length) ls.setItem(K_ZAMETKI, JSON.stringify(o)); else ls.removeItem(K_ZAMETKI); } catch (e) {}
return z;
}
function ubrat(ls, inn) {
var d = chitat(ls);
delete d.s[inn];
try { ls.setItem(K_SNIMKI, JSON.stringify(d.s)); } catch (e) {}
try { ls.setItem(K_NEDAVNIE, JSON.stringify(d.n.filter(function (x) { return !x || x.inn !== inn; }))); } catch (e) {}
if (zametkiChitat(ls)[inn]) zametkaZapisat(ls, inn, '');
}
function ochistit(ls) {
try { ls.removeItem(K_SNIMKI); } catch (e) {}
try { ls.removeItem(K_NEDAVNIE); } catch (e) {}
try { ls.removeItem(K_ZAMETKI); } catch (e) {}
}
var st = { el: null, opt: null, vse: false, pokazan: false, red: '' };
function izmenilos() { try { window.dispatchEvent(new CustomEvent('deloskop:kontragenty')); } catch (e) {} }
function cel(c, p) { try { if (typeof window !== 'undefined' && window.dlkGoal) window.dlkGoal(c, p); } catch (e) {} }
function hranilishche() { try { return st.opt.ls || window.localStorage || null; } catch (e) { return null; } }
function skryt() {
if (!st.el) return;
st.el.hidden = true;
var h = st.el.closest ? st.el.closest('.hero') : null;
if (h) h.classList.remove('pf-on');
}
function narisovat() {
var el = st.el, ls = hranilishche();
if (!el) return 0;
var d = ls ? chitat(ls) : { s: {}, n: [] };
var rows = sobrat(d.s, d.n);
var h = el.closest ? el.closest('.hero') : null;
var report = h ? h.querySelector('.report') : null;
if (!rows.length || (report && !report.classList.contains('ex'))) { el.innerHTML = ''; skryt(); return 0; }
if (st.red && !rows.some(function (r) { return r.inn === st.red; })) st.red = '';
el.innerHTML = html(rows, Date.now(), { vse: st.vse, zametki: ls ? zametkiChitat(ls) : {}, red: st.red });
el.hidden = false;
if (h) h.classList.add('pf-on');
if (!st.pokazan) { st.pokazan = true; cel('portfel_pokaz', { n: rows.length }); }
return rows.length;
}
function klik(e) {
var b = e.target.closest ? e.target.closest('button') : null;
if (!b || !st.el.contains(b)) return;
var ls = hranilishche(), o = st.opt;
if (b.hasAttribute('data-pf-go')) {
var inn = b.getAttribute('data-pf-go');
cel('portfel_pereproverit');
if (o.input) o.input.value = inn;
try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (_) {}
if (o.form) { if (o.form.requestSubmit) o.form.requestSubmit(); else o.form.dispatchEvent(new Event('submit', { cancelable: true })); }
return;
}
if (b.hasAttribute('data-pf-x')) { if (ls) ubrat(ls, b.getAttribute('data-pf-x')); cel('portfel_ubrat'); narisovat(); izmenilos(); return; }
if (b.hasAttribute('data-pf-z')) {
var zi = b.getAttribute('data-pf-z');
st.red = st.red === zi ? '' : zi;
narisovat();
if (st.red) fokusZametki(zi); else fokusKnopki(zi);
return;
}
if (b.hasAttribute('data-pf-zo')) { zakrytZametku(b.getAttribute('data-pf-zo')); return; }
if (b.hasAttribute('data-pf-zu')) { var zu = b.getAttribute('data-pf-zu'); if (ls) zametkaZapisat(ls, zu, ''); cel('portfel_zametka', { udalil: 1 }); zakrytZametku(zu); return; }
if (b.hasAttribute('data-pf-vse')) { st.vse = true; narisovat(); return; }
var conf = st.el.querySelector('[data-pf-conf]');
if (b.hasAttribute('data-pf-clr') && conf) { conf.hidden = false; b.hidden = true; var da = conf.querySelector('[data-pf-da]'); if (da) da.focus(); return; }
if (b.hasAttribute('data-pf-net') && conf) { conf.hidden = true; var c = st.el.querySelector('[data-pf-clr]'); if (c) { c.hidden = false; c.focus(); } return; }
if (b.hasAttribute('data-pf-da')) { if (ls) ochistit(ls); cel('portfel_ochistit'); st.red = ''; narisovat(); izmenilos(); }
}
function fokusZametki(inn) {
var t = st.el && st.el.querySelector('#pf-z-' + inn);
if (t) { try { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } catch (e) {} }
}
function fokusKnopki(inn) {
var k = st.el && st.el.querySelector('[data-pf-z="' + inn + '"]');
if (k) try { k.focus(); } catch (e) {}
}
function zakrytZametku(inn) { st.red = ''; narisovat(); fokusKnopki(inn); }
function sohranit(e) {
var f = e.target;
if (!f || !f.hasAttribute || !f.hasAttribute('data-pf-zf')) return;
e.preventDefault();
var inn = f.getAttribute('data-pf-zf'), t = f.querySelector('textarea'), ls = hranilishche();
var z = ls && t ? zametkaZapisat(ls, inn, t.value) : '';
cel('portfel_zametka', z ? { dlina: z.length } : { udalil: 1 });
zakrytZametku(inn);
}
function klavishi(e) {
var t = e.target;
if (!t || t.tagName !== 'TEXTAREA' || !t.form || !t.form.hasAttribute('data-pf-zf')) return;
if (e.key === 'Escape') { e.preventDefault(); zakrytZametku(t.form.getAttribute('data-pf-zf')); }
else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
e.preventDefault();
if (t.form.requestSubmit) t.form.requestSubmit(); else sohranit({ target: t.form, preventDefault: function () {} });
}
}
function mount(el, opt) {
if (!el) return 0;
st.el = el; st.opt = opt || {};
if (!el.dataset.pf) { el.dataset.pf = '1'; el.addEventListener('click', klik); el.addEventListener('submit', sohranit); el.addEventListener('keydown', klavishi); }
try { return narisovat(); } catch (e) { skryt(); return 0; }
}
return { sobrat: sobrat, uroven: uroven, kogda: kogda, html: html, ubrat: ubrat, ochistit: ochistit, chitat: chitat,
zametkaChistit: zametkaChistit, zametkaZapisat: zametkaZapisat, zametkiChitat: zametkiChitat, K_ZAMETKI: K_ZAMETKI,
mount: mount, skryt: skryt, obnovit: function () { return narisovat(); }, UR: UR, K_SNIMKI: K_SNIMKI, K_NEDAVNIE: K_NEDAVNIE };
});
;
/* --- /js/perehod.js --- */
(function (root, factory) {
var api = factory();
if (typeof module === 'object' && module.exports) module.exports = api;
else root.DlkPerehod = api;
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
var PARY = [
['dlk-kolco', '.zhi__kolco', '.ot-vd .zhi__kolco'],
['dlk-kompaniya', '.ex-hd .company', '.ot-hd .company'],
['dlk-vyvod', '.ex-vt', '.ot-vt']
];
var FAKTOV = 3;
var FAKT_PRIMER = '.ex-f .row', FAKT_OTCHET = '.rows.sut .sut__r';
function elementy(rep) {
if (!rep || !rep.querySelectorAll) return [];
var ex = rep.classList.contains('ex'), out = [];
PARY.forEach(function (p) {
var e = rep.querySelector(ex ? p[1] : p[2]);
if (e) out.push([p[0], e]);
});
var f = rep.querySelectorAll(ex ? FAKT_PRIMER : FAKT_OTCHET);
for (var i = 0; i < f.length && i < FAKTOV; i++) out.push(['dlk-fakt-' + (i + 1), f[i]]);
return out;
}
function nazvat(rep) {
var sp = elementy(rep);
sp.forEach(function (x) { x[1].style.viewTransitionName = x[0]; });
return sp;
}
function snyat(sp) { (sp || []).forEach(function (x) { x[1].style.viewTransitionName = ''; }); }
function tiho(w) {
try { return !!(w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
}
function mozhno(doc) {
var w = doc && doc.defaultView;
return !!(w && typeof doc.startViewTransition === 'function' && !tiho(w));
}
function smena(rep, fn, doc) {
doc = doc || (rep && rep.ownerDocument);
if (!mozhno(doc)) { fn(); return Promise.resolve(false); }
var staroe = nazvat(rep), novoe = [];
var vt;
try {
vt = doc.startViewTransition(function () {
snyat(staroe);
try { fn(); } catch (e) { setTimeout(function () { throw e; }, 0); }
novoe = nazvat(rep);
});
} catch (e) { snyat(staroe); fn(); return Promise.resolve(false); }
var konec = function () { snyat(novoe); snyat(staroe); };
if (vt.finished) vt.finished.then(konec, konec);
var gotovo = vt.updateCallbackDone || vt.finished || Promise.resolve();
return gotovo.then(function () { return true; }, function () { return true; });
}
return { smena: smena, mozhno: mozhno, elementy: elementy, PARY: PARY, FAKTOV: FAKTOV };
});
;
/* --- /js/zhivoj-otchet.js --- */
(function (W, d) {
'use strict';
function tiho() { return !W.matchMedia || !W.matchMedia('(prefers-reduced-motion: no-preference)').matches; }
function reestry(q) {
var ip = /^\d{12}$/.test(String(q || '').replace(/\s/g, ''));
return (ip ? ['ЕГРИП'] : ['ЕГРЮЛ', 'ГИР БО']).concat(['суды', 'ФССП', 'ФНС', 'ЕИС']);
}
function zhdu(note, q) {
note.className = 'note zh-ist';
note.textContent = '';
var p = d.createElement('span');
p.className = 'zh-ist__p';
p.textContent = 'Проверяем по реестрам: ';
note.appendChild(p);
reestry(q).forEach(function (t, i) {
if (i) {
var r = d.createElement('span');
r.className = 'zh-ist__r';
r.setAttribute('aria-hidden', 'true');
r.textContent = '\u00a0· ';
note.appendChild(r);
}
var s = d.createElement('span');
s.className = 'zh-ist__i';
s.setAttribute('data-t', t);
s.style.setProperty('--i', i);
s.textContent = t;
note.appendChild(s);
});
}
function pojav(report) {
var vd = report && report.querySelector('.ot-vd');
if (!vd || tiho()) return;
var i = 0;
[].forEach.call(vd.querySelectorAll('.ot-vt>*,.ot-act>*'), function (e) { e.style.setProperty('--zh-i', Math.min(i++, 6)); });
vd.classList.add('ot-vd--pojav');
setTimeout(function () { vd.classList.remove('ot-vd--pojav'); }, 1400);
}
W.DlkZhivoj = { zhdu: zhdu, pojav: pojav, reestry: reestry };
})(window, document);
;
/* --- /js/vitrina.js --- */
(function (W, d) {
'use strict';
if (!W.matchMedia || !W.requestAnimationFrame) return;
var vit = d.getElementById('vitrina');
var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
var uzko = matchMedia('(max-width: 860px)');
var sceny = d.querySelectorAll('.vit-e__scena');
var IO = 'IntersectionObserver' in W;
if (vit) {
vit.classList.add('vit--js');
var kn = vit.querySelectorAll('.vit-e__fb');
var pokazat = function () { for (var i = 0; i < kn.length; i++) kn[i].hidden = !uzko.matches; };
pokazat();
if (uzko.addEventListener) uzko.addEventListener('change', pokazat);
vit.addEventListener('click', function (e) {
var b = e.target.closest && e.target.closest('.vit-e__fb');
if (!b) return;
var li = b.closest('.vit-e, .vit-b'), otkr = !li.classList.contains('is-f');
li.classList.toggle('is-f', otkr);
b.setAttribute('aria-expanded', otkr ? 'true' : 'false');
});
}
var fb = d.getElementById('fbOpen');
if (fb && IO) {
var vidny = new Set(), tajmer = 0, nabl = null;
var KNOPKI = '.vit-btn, .vit-lnk, .vit-e__fb, .ot-btn, .lip, .btn, .check button';
var obnovit = function () {
if (vidny.size) { clearTimeout(tajmer); tajmer = 0; d.body.classList.add('fb-ukryt'); }
else if (!tajmer) tajmer = setTimeout(function () { tajmer = 0; d.body.classList.remove('fb-ukryt'); }, 600);
};
var sledit = function () {
if (nabl) nabl.disconnect();
vidny.clear();
var verh = Math.max(0, (W.innerHeight || 800) - 120);
nabl = new IntersectionObserver(function (zap) {
for (var i = 0; i < zap.length; i++) { if (zap[i].isIntersecting) vidny.add(zap[i].target); else vidny.delete(zap[i].target); }
obnovit();
}, { rootMargin: '-' + verh + 'px 0px 0px 0px' });
var s = d.querySelectorAll(KNOPKI);
for (var i = 0; i < s.length; i++) if (s[i] !== fb) nabl.observe(s[i]);
};
sledit();
var rt = 0;
W.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(sledit, 200); }, { passive: true });
}
var zal = vit && vit.querySelector('.vit__zal');
if (zal && IO) {
var ex = zal.querySelectorAll('.vit-e'), vsego = ex.length, dd = function (n) { return (n < 10 ? '0' : '') + n; };
var ind = d.createElement('div');
ind.className = 'vit-ind'; ind.setAttribute('aria-hidden', 'true');
ind.innerHTML = '<b class="vit-ind__n"></b><span class="vit-ind__sl">/ ' + dd(vsego) + '</span><span class="vit-ind__dor"><i></i></span>' +
'<span class="vit-ind__vs">' + dd(vsego) + '</span><span class="vit-ind__ns"></span>';
d.body.appendChild(ind);
var nN = ind.querySelector('.vit-ind__n'), nS = ind.querySelector('.vit-ind__ns'), dor = ind.querySelector('.vit-ind__dor i');
var karta = {}, kl = vit.querySelectorAll('.vit-k');
for (var j = 0; j < kl.length; j++) karta[(kl[j].getAttribute('href') || '').slice(1)] = kl[j];
var tek = null, vZale = false, shk = false, pokaz = 0, rafI = 0, tm = 0, zagl = [], podZag = false, svob = 0;
var zagolovki = function () { zagl = Array.prototype.slice.call(vit.querySelectorAll('h2,h3')); };
var rezhim = function () {
var r = ex[0] && ex[0].getBoundingClientRect();
shk = !!r && W.innerWidth >= 1100 && r.left >= 76;
ind.classList.toggle('vit-ind--shk', shk); ind.classList.toggle('vit-ind--tab', !shk);
zagolovki();
};
var vidno = function () {
var t = Date.now();
ind.classList.toggle('is-vid', vZale && !!tek && (shk || (t - pokaz < 800 && !podZag && t - svob >= 300)));
};
var vybrat = function (li) {
if (li === tek || (li && tek && li.offsetTop === tek.offsetTop)) return;
if (tek && karta[tek.id]) karta[tek.id].removeAttribute('aria-current');
tek = li;
if (!li) return vidno();
var n = Array.prototype.indexOf.call(ex, li) + 1;
nN.textContent = dd(n); nS.textContent = li.getAttribute('data-kratko') || '';
if (karta[li.id]) karta[li.id].setAttribute('aria-current', 'location');
vidno();
};
var hod = function () {
rafI = 0;
var r = zal.getBoundingClientRect(), c = W.innerHeight / 2;
dor.style.setProperty('--hod', Math.max(0, Math.min(1, (c - r.top) / (r.height || 1))).toFixed(3));
if (!shk) {
var R = ind.getBoundingClientRect(), v = R.top - 8, n = R.top + 46, byl = podZag, posl = null;
podZag = false;
for (var i = 0; i < zagl.length; i++) {
var q = zagl[i].getBoundingClientRect();
if (q.height && q.bottom > v && q.top < n) podZag = true;
if (q.height && q.top < n) { var li = zagl[i].closest('.vit-e'); if (li) posl = li; }
}
if (byl && !podZag) { svob = Date.now(); setTimeout(vidno, 310); }
if (posl) vybrat(posl);
}
vidno();
};
var sered = new IntersectionObserver(function (zap) {
var luch = null;
for (var i = 0; i < zap.length; i++) {
var li = zap[i].target;
if (zap[i].isIntersecting && (!luch || Array.prototype.indexOf.call(ex, li) < Array.prototype.indexOf.call(ex, luch))) luch = li;
}
if (luch && shk) vybrat(luch);
}, { rootMargin: '-50% 0px -49% 0px' });
for (var k = 0; k < ex.length; k++) sered.observe(ex[k]);
new IntersectionObserver(function (zap) {
vZale = zap[zap.length - 1].isIntersecting;
if (!vZale) vybrat(null);
vidno();
}, { rootMargin: '-50% 0px -49% 0px' }).observe(zal);
W.addEventListener('scroll', function () {
if (!vZale) return;
pokaz = Date.now();
if (!rafI) rafI = requestAnimationFrame(hod);
if (!shk) { clearTimeout(tm); tm = setTimeout(vidno, 820); }
}, { passive: true });
rezhim();
W.addEventListener('resize', function () { rezhim(); vidno(); }, { passive: true });
}
if (reduce || !sceny.length) return;
var mysh = matchMedia('(hover: hover) and (pointer: fine)').matches;
function postavit(s, x, y) {
s.style.setProperty('--px', x.toFixed(3));
s.style.setProperty('--py', y.toFixed(3));
var t = s.querySelector('.vit-e__tilt');
if (t) { t.style.setProperty('--ry', (x * 16).toFixed(2) + 'deg'); t.style.setProperty('--rx', (-y * 12).toFixed(2) + 'deg'); }
}
if (mysh) {
Array.prototype.forEach.call(sceny, function (s) {
var b = s.querySelector('.vit-e__blik'), raf = 0, x = 0, y = 0;
function kadr() {
raf = 0; postavit(s, x, y);
if (b) b.style.transform = 'translate3d(' + ((x + 0.5) * 166).toFixed(1) + '%,' + ((y + 0.5) * 166).toFixed(1) + '%,0)';
}
s.addEventListener('pointermove', function (e) {
var r = s.getBoundingClientRect();
if (!r.width || !r.height) return;
x = Math.max(-0.5, Math.min(0.5, (e.clientX - r.left) / r.width - 0.5));
y = Math.max(-0.5, Math.min(0.5, (e.clientY - r.top) / r.height - 0.5));
if (!raf) raf = requestAnimationFrame(kadr);
}, { passive: true });
s.addEventListener('pointerleave', function () { x = 0; y = 0; if (!raf) raf = requestAnimationFrame(kadr); }, { passive: true });
});
}
var naEkrane = new Set();
var chastica = new Map();
if (!mysh && W.DeviceOrientationEvent && typeof W.DeviceOrientationEvent.requestPermission !== 'function') {
var b0 = null, g0 = null, rafO = 0, ox = 0, oy = 0;
W.addEventListener('deviceorientation', function (e) {
if (e.beta == null || e.gamma == null) return;
if (b0 === null) { b0 = e.beta; g0 = e.gamma; }
b0 += (e.beta - b0) * 0.01; g0 += (e.gamma - g0) * 0.01;
ox = Math.max(-0.5, Math.min(0.5, (e.gamma - g0) / 40));
oy = Math.max(-0.5, Math.min(0.5, (e.beta - b0) / 40));
if (!rafO) rafO = requestAnimationFrame(function () { rafO = 0; naEkrane.forEach(function (s) { postavit(s, ox * 0.5, oy * 0.5); }); });
}, { passive: true });
}
function sozdat(s) {
var c = d.createElement('div'), n = s.offsetHeight < 140 ? 6 : 14, h = '';
c.className = 'vit-e__ch'; c.setAttribute('aria-hidden', 'true');
for (var i = 0; i < n; i++) {
h += '<i style="left:' + (8 + Math.random() * 84).toFixed(1) + '%;top:' + (20 + Math.random() * 70).toFixed(1) + '%;--r:' +
(2 + Math.random() * 3).toFixed(1) + 'px;animation-delay:-' + (Math.random() * 9).toFixed(2) + 's;animation-duration:' + (7 + Math.random() * 6).toFixed(1) + 's"></i>';
}
c.innerHTML = h;
s.insertBefore(c, s.querySelector('.vit-e__blik'));
chastica.set(s, c);
}
function zapusk() {
Array.prototype.forEach.call(sceny, function (s) {
var v = naEkrane.has(s);
if (v && !chastica.has(s)) sozdat(s);
s.classList.toggle('vit-e__scena--zhivaya', v);
});
}
if (IO) {
var io = new IntersectionObserver(function (zap) {
for (var i = 0; i < zap.length; i++) { if (zap[i].isIntersecting) naEkrane.add(zap[i].target); else naEkrane.delete(zap[i].target); }
zapusk();
}, { rootMargin: '-15% 0px' });
Array.prototype.forEach.call(sceny, function (s) { io.observe(s); });
}
})(window, document);
;
/* --- /js/poisk.js --- */
(function (root, factory) {
var api = factory();
if (typeof module === 'object' && module.exports) module.exports = api;
else root.DlkPoisk = api;
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
var NB = ' ';
var PRIMER_INN = '2309085638';
function cif(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }
function innOk(s) {
if (!/^(\d{10}|\d{12})$/.test(s)) return false;
var d = s.split('').map(Number);
function k(w) { var x = 0; for (var i = 0; i < w.length; i++) x += w[i] * d[i]; return x % 11 % 10; }
if (d.length === 10) return k([2, 4, 10, 3, 5, 9, 4, 6, 8]) === d[9];
return k([7, 2, 4, 10, 3, 5, 9, 4, 6, 8]) === d[10] && k([3, 7, 2, 4, 10, 3, 5, 9, 4, 6, 8]) === d[11];
}
function modStr(s, m) { var r = 0; for (var i = 0; i < s.length; i++) r = (r * 10 + (+s[i])) % m; return r; }
function ogrnOk(s) {
if (s.length === 13) return modStr(s.slice(0, 12), 11) % 10 === +s[12];
if (s.length === 15) return modStr(s.slice(0, 14), 13) % 10 === +s[14];
return false;
}
function kluchOk(bik, acc) {
var s = bik.slice(-3) + acc, w = [7, 1, 3], sum = 0;
for (var i = 0; i < 23; i++) sum += (+s[i]) * w[i % 3] % 10;
return sum % 10 === 0;
}
var TIP = { '40702': 'счёт коммерческой организации', '40802': 'счёт ИП', '40817': 'счёт физического лица',
'40703': 'счёт некоммерческой организации', '40701': 'счёт финансовой организации' };
var VAL = { '810': 'рубли', '840': 'доллары США', '978': 'евро', '156': 'юани' };
var EN = "qwertyuiop[]asdfghjkl;'zxcvbnm,.`", RU = 'йцукенгшщзхъфывапролджэячсмитьбюё';
function vRus(s) { var o = ''; for (var i = 0; i < s.length; i++) { var c = s[i].toLowerCase(), j = EN.indexOf(c); o += j >= 0 ? RU[j] : s[i]; } return o; }
function norm(s) { return String(s == null ? '' : s).toLowerCase().replace(/ё/g, 'е').replace(/[«»"']/g, '').trim(); }
var STOP = { как: 1, что: 1, где: 1, для: 1, или: 1, это: 1, мне: 1, нам: 1, вам: 1, если: 1, когда: 1, почему: 1, зачем: 1, можно: 1, нужно: 1, сколько: 1, ооо: 1, пао: 1, оао: 1, зао: 1 };
function koren(w) { return w.length > 5 ? w.slice(0, 5) : w; }
function ischiRazdely(t, razdely) {
var ws = norm(t).split(/[^a-zа-я0-9.]+/).filter(function (w) { return w.length >= 3 && !STOP[w]; });
if (!ws.length || !razdely || !razdely.length) return [];
var out = [];
razdely.forEach(function (r, n) {
var hay = norm(r.t + ' ' + r.k).split(/\s+/), sc = 0;
ws.forEach(function (w) {
var k = koren(w);
for (var i = 0; i < hay.length; i++) {
if (hay[i].indexOf(k) === 0 || (hay[i].length >= 4 && w.indexOf(koren(hay[i])) === 0)) { sc += (i < 4 ? 2 : 1) * (w.length >= 6 ? 1.5 : 1); break; }
}
});
if (sc > 0) out.push([sc, n, r]);
});
out.sort(function (a, b) { return b[0] - a[0] || a[1] - b[1]; });
return out.slice(0, 4).map(function (x) { return x[2]; });
}
var IP_FRAGMENT = /(?:^|\D)\d{12}(?:\d{3})?(?!\d)/;
function hasIpFragment(txt) {
if (IP_FRAGMENT.test(txt)) return true;
var groups = txt.match(/\d+(?:[\s\u2010-\u2015-]+\d+)*/g) || [];
return groups.some(function (part) { return [12, 15].includes(cif(part).length); });
}
function exactNumber(q) {
var txt = String(q).trim().replace(/[\u2010-\u2015]/g,'-');
var m = /^(?:(ИНН(?:\s+ИП)?|ИП(?:\s+ИНН)?|ОГРН\s*ИП|ОГРН|INN(?:\s+IP)?|IP(?:\s+INN)?|OGRN\s*IP|OGRN)\s*[:№#]?\s*)?([\d\s-]+)$/i.exec(txt);
if (!m && /^\D*\d[\d\s-]*\d\D*$/.test(txt) && [12,15].includes(cif(txt).length)) m=[txt,'',cif(txt)];
if (!m) return hasIpFragment(txt) ? 'error' : '';
if (cif(txt).length>15 && hasIpFragment(txt)) return 'error';
var n = cif(m[2]), label = (m[1] || '').toUpperCase().replace(/\s/g,'');
if (label && (/^(ИП|IP)$/.test(label) ? ![12,15].includes(n.length) :
/^(ИННИП|ИПИНН|INNIP|IPINN)$/.test(label) ? n.length !== 12 :
/^(ИНН|INN)$/.test(label) ? ![10,12].includes(n.length) :
/(ИП|IP)$/.test(label) ? n.length !== 15 : n.length !== 13)) return 'error';
if (/^0+$/.test(n) && n.length >= 10) return 'error';
if (n.length === 12) return innOk(n) ? n : 'error';
if (n.length === 13 || n.length === 15)
return /^(?:[15]\d{12}|3\d{14})$/.test(n) && ogrnOk(n) ? n : 'error';
return '';
}
function exactSearch(api, number, send) {
function info(t, s) { return {g:'Поиск по номеру',t:t,s:s}; }
function failure(status) {
if (status===409) return info('Не удалось однозначно сверить регистрацию',
number.length===12 ? 'Введите ОГРНИП из выписки ЕГРИП.' : 'Сверьте номер с выпиской. Отчёт не открыт.');
if (status===404) return info('Точного совпадения нет в ответе', 'Сверьте номер и дату выписки.');
if (status===429) return info('Частые запросы', 'Повторите через минуту.');
return info('Поиск временно недоступен', 'Повторите поиск позже.');
}
if (!api || !number || exactNumber(number)!==number || number==='error') return Promise.resolve(failure(503));
var ctrl = typeof AbortController==='function' ? new AbortController() : null;
var timer, timeout = new Promise(function(resolve) {timer = setTimeout(function() {
if (ctrl) ctrl.abort(); resolve(failure(503)); },12000);});
var query = send(api+'/api/poisk/nomer',{method:'POST',headers:{'Content-Type':'application/json'},
body:JSON.stringify(number),credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:ctrl?ctrl.signal:undefined})
.then(function(r){if (!r.ok) return failure(r.status);return r.json().then(function(j){
var ip = number.length!==13;
if(!j || !/^reg-[A-Za-z0-9_-]{22}$/.test(j.key) || j.kind!==(ip?'INDIVIDUAL':'LEGAL')) return failure(503);
var status = j.status==='ACTIVE'?'Действует':j.status==='LIQUIDATED'?'Деятельность прекращена':
ST[j.status] || 'Статус не указан';
return {g:'Точное совпадение',t:ip?'Индивидуальный предприниматель':j.title||'Организация',
s:[status,data(j.date)?'регистрация '+data(j.date):'',j.okved?'ОКВЭД '+j.okved:''].filter(Boolean).join(' · '),
tag:'Открыть отчёт',reg:j.key};
});}).catch(function(){return failure(503);});
return Promise.race([query,timeout]).then(function(r){clearTimeout(timer);return r;});
}
function razobrat(raw, razdely) {
var t = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim();
var R = { vid: '', chip: '', hint: '', err: false, exact: false, rows: [], nazvanie: '' };
if (!t) return R;
var d = cif(t), bukv = /[a-zа-яё]/i.test(t.replace(/инн|кпп|огрнип|огрн|бик|р\/с|к\/с|сч[её]т|№/gi, ''));
function row(g, title, sub, o) { o = o || {}; R.rows.push({ g: g, t: title, s: sub, inn: o.inn || '', href: o.href || '', tag: o.tag || '' }); }
function otchet(inn) { row('Действие', inn.length === 10 ? 'Проверить компанию' : 'Проверить ИП', 'Отчёт по ИНН ' + inn + ' — статус, долги, суды, Индекс', { inn: inn }); }
var number = exactNumber(t);
if(number==='error' && !bukv && !hasIpFragment(t) && ![10,12,13,15].includes(d.length)) number='';
if(number==='error' && !bukv && (d.length===10||d.length===12) && !innOk(d)) number='';
if(number==='error') {
R.err=true; R.vid=d.length>=13?'ogrn_oshibka':'inn_oshibka';
R.chip='Проверьте номер'; R.hint='Проверьте вид документа и контрольные цифры.'; return R;
}
if(number) {
R.exact=true; R.vid=d.length===12?'inn_ip':'ogrn'; R.number=number;
R.chip=d.length===12?'ИНН предпринимателя':d.length===15?'ОГРНИП':'ОГРН';
R.hint=d.length===13?'Ищем по точному номеру':'Показываем только сведения реестра';
R.rows.push({g:'Действие', t:'Найти по номеру', s:'Сверим регистрацию перед проверкой',number:number});
return R;
}
var acc = null, bik = null, inn = null, kpp = null, ogrn = null;
var grp = (t.match(/\d[\d \-]{7,}\d/g) || []).map(cif).concat(t.match(/\d{9,20}/g) || []);
grp.forEach(function (g) {
if (g.length === 20 && !acc) acc = g;
else if (g.length === 9 && /^04/.test(g) && !bik) bik = g;
else if ((g.length === 10 || g.length === 12) && innOk(g) && !inn) inn = g;
else if (g.length === 9 && !kpp && !/^04/.test(g)) kpp = g;
else if ((g.length === 13 || g.length === 15) && ogrnOk(g) && !ogrn) ogrn = g;
});
if (acc && bik) {
var ok = kluchOk(bik, acc), tip = TIP[acc.slice(0, 5)] || 'счёт', val = VAL[acc.slice(5, 8)] || 'валюта ' + acc.slice(5, 8);
R.vid = 'schet_bik'; R.exact = ok; R.err = !ok; R.bik = bik;
R.chip = ok ? 'Счёт и БИК: ключ сходится' : 'Счёт и БИК: ключ не сходится';
R.hint = tip + ' · ' + val + (ok ? '' : '. В номере счёта или БИК опечатка' + NB + '— платёж не пройдёт');
row('Действие', 'Проверить счёт перед оплатой', (inn ? 'ИНН ' + inn + ' · ' : '') + 'счёт ' + acc.slice(0, 5) + '…' + acc.slice(-4) + ' · БИК ' + bik, { href: '/proverit-schet/' });
if (inn) otchet(inn);
row('Важно', 'Принадлежность счёта поставщику не подтверждается', 'Ни один открытый источник не связывает номер счёта с ИНН. Сверьте счёт с договором', { tag: 'правило' });
return R;
}
if (!bukv && inn && kpp) { R.vid = 'inn_kpp'; R.exact = true; R.chip = 'ИНН и КПП'; R.hint = 'ИНН ' + inn + ' · КПП ' + kpp + NB + '— контрольная цифра ИНН верна'; otchet(inn); return R; }
if (/^\d{2}(\.\d{1,2}){1,2}$/.test(t)) { R.vid = 'okved'; R.exact = true; R.chip = 'Код ОКВЭД'; R.hint = 'Вид деятельности ' + t; row('Действие', 'Рейтинг компаний', 'По регионам и отраслям', { href: '/reyting/' }); return R; }
if (!bukv && d.length >= 1) {
if (d.length === 10 || d.length === 12) {
if (innOk(d)) {
R.vid = d.length === 10 ? 'inn' : 'inn_ip'; R.exact = true;
R.chip = d.length === 10 ? 'ИНН организации' : 'ИНН предпринимателя';
R.hint = 'Контрольная цифра верна' + (d.length === 12 ? '. По ИП показываем только сведения реестра' : '');
otchet(d);
if (d.length === 10) row('Ещё', 'Паспорт контрагента', 'Одна страница о компании' + NB + '— переслать директору', { href: '/pasport/kontragent/?inn=' + d });
} else {
R.vid = 'inn_oshibka'; R.err = true; R.chip = 'ИНН с опечаткой'; R.hint = 'Контрольная цифра не сходится. Сверьте цифры с договором или счётом';
row('Подсказка', 'Проверьте цифры ИНН', 'Цифр ' + d.length + ', как и нужно, но одна из них неверна', { tag: 'опечатка' });
}
return R;
}
if (d.length === 13 || d.length === 15) {
if (ogrnOk(d)) { R.vid = 'ogrn'; R.exact = true; R.chip = d.length === 13 ? 'ОГРН' : 'ОГРНИП'; R.hint = 'Контрольная цифра верна. Проверка идёт по ИНН' + NB + '— введите ИНН из той же выписки'; row('Подсказка', 'Нужен ИНН', 'ИНН есть в выписке ЕГРЮЛ рядом с ОГРН', { tag: 'нужно ещё' }); }
else { R.vid = 'ogrn_oshibka'; R.err = true; R.chip = 'ОГРН с опечаткой'; R.hint = 'Контрольная цифра не сходится'; row('Подсказка', 'Проверьте цифры ОГРН', 'В ОГРН 13 цифр, в ОГРНИП' + NB + '— 15', { tag: 'опечатка' }); }
return R;
}
if (d.length === 9 && /^04/.test(d)) { R.vid = 'bik'; R.bik = d; R.exact = true; R.chip = 'БИК банка'; R.hint = 'Добавьте номер счёта через пробел' + NB + '— сверим ключ'; row('Действие', 'Проверить счёт перед оплатой', 'Банк по БИК, ключ счёта, поставщик', { href: '/proverit-schet/' }); return R; }
if (d.length === 9) { R.vid = 'kpp'; R.chip = 'Похоже на КПП'; R.hint = 'КПП сам компанию не определяет' + NB + '— добавьте ИНН'; row('Подсказка', 'Добавьте ИНН', 'ИНН и КПП стоят рядом в счёте и договоре', { tag: 'нужно ещё' }); return R; }
if (d.length === 20) {
R.vid = 'schet'; R.chip = 'Номер счёта'; R.hint = (TIP[d.slice(0, 5)] || 'счёт') + ' · ' + (VAL[d.slice(5, 8)] || 'валюта ' + d.slice(5, 8)) + '. Добавьте БИК' + NB + '— сверим ключ';
row('Действие', 'Проверить счёт перед оплатой', 'Допишите БИК банка через пробел', { href: '/proverit-schet/' });
row('Важно', 'Принадлежность счёта поставщику не подтверждается', 'Ни один открытый источник не связывает номер счёта с ИНН. Сверьте счёт с договором', { tag: 'правило' });
return R;
}
if (d.length === 11 && /^[78]/.test(t.replace(/[\s()+\-]/g, '')) && /^[\s()+\-\d]+$/.test(t)) { R.vid = 'telefon'; R.chip = 'Телефон'; R.hint = 'Поиск по телефону' + NB + '— скоро'; row('Скоро', 'Компании по телефону', 'Только организации', { tag: 'скоро' }); return R; }
if (d.length < 10) { R.vid = 'malo_cifr'; R.err = true; R.chip = 'Не хватает цифр'; R.hint = 'В ИНН компании 10 цифр' + NB + '— сейчас ' + d.length; row('Подсказка', 'Допишите ИНН', 'ИНН компании' + NB + '— 10 цифр, ИП' + NB + '— 12', { tag: 'ещё ' + (10 - d.length) }); return R; }
R.vid = 'cifry'; R.err = true; R.chip = 'Не похоже на ИНН'; R.hint = 'Цифр ' + d.length + ': в ИНН 10 или 12, в ОГРН 13 или 15, в счёте 20';
row('Подсказка', 'Проверьте, что скопировали', 'Возможно, в строку попали лишние цифры', { tag: 'опечатка' });
return R;
}
if (inn && /инн|огрн|кпп/i.test(t)) { R.vid = 'rekvizity'; R.exact = true; R.chip = 'Реквизиты'; R.hint = 'Нашли ИНН ' + inn + (kpp ? ' и КПП ' + kpp : ''); otchet(inn); return R; }
if (/^[аa]\s?\d{1,3}\s?-\s?\d{1,7}\s?\/\s?(\d{2}|\d{4})$/i.test(t)) { R.vid = 'delo'; R.exact = true; R.chip = 'Арбитражное дело'; R.hint = 'Стороны-организации и сумма требований' + NB + '— скоро'; row('Скоро', 'Дело ' + t.toUpperCase().replace(/A/, 'А').replace(/\s/g, ''), 'Стороны-организации, сумма требований, стадия', { tag: 'скоро' }); return R; }
var mail = t.match(/^[^\s@]+@([a-z0-9а-яё\-]+\.[a-zа-яё.\-]{2,})$/i), dom = t.match(/^(?:https?:\/\/)?(?:www\.)?([a-z0-9а-яё\-]+(?:\.[a-zа-яё0-9\-]+)*\.[a-zа-яё]{2,})(?:\/\S*)?$/i);
if (mail || dom) { R.vid = mail ? 'pochta' : 'sajt'; R.exact = true; R.chip = mail ? 'Почта' : 'Сайт'; R.hint = 'Поиск организации по ' + (mail ? 'почте из ЕГРЮЛ' : 'сайту') + NB + '— скоро'; row('Скоро', mail ? 'Организация по почте' : 'Организация по сайту', mail ? 'Только адрес, который указан в ЕГРЮЛ' : 'Только если организация сама указала сайт', { tag: 'скоро' }); return R; }
var txt = t, popr = '';
if (/^[a-z\[\];',.` ]+$/i.test(t) && /[a-z]/i.test(t)) {
var ru = vRus(t);
if (!ischiRazdely(t, razdely).length && /[а-я]{3}/.test(ru)) { popr = ru; txt = ru; }
}
if (popr) { R.rows.push({ g: 'Раскладка', t: 'Ищем «' + popr + '»', s: 'Вы печатали в английской раскладке' + NB + '— исправили сами', inn: '', href: '', tag: 'исправлено' }); }
var razd = ischiRazdely(txt, razdely);
var fio = /^[А-ЯЁ][а-яё]+\s[А-ЯЁ][а-яё]+\s[А-ЯЁ][а-яё]+(вич|вна|ична|чна)$/.test(t);
var vopros = /\?$|^(как|что|почему|зачем|можно|нужно|сколько|когда|где)\s/i.test(txt);
R.nazvanie = norm(txt).length >= 3 && !vopros ? txt : '';
if (R.nazvanie) R.rows.push({ g: 'Действие', t: 'Проверить «' + txt + '»', s: 'Найдём организацию в ЕГРЮЛ по названию', inn: '', href: '', tag: '', q: txt });
if (fio) row('Скоро', 'Организации, где человек' + NB + '— руководитель', 'Только организации, по сведениям ЕГРЮЛ', { tag: 'скоро' });
razd.forEach(function (r) { row(vopros ? 'Ответы и разделы' : 'Разделы', r.t, r.s, { href: r.u }); R.rows[R.rows.length - 1].razdel = true; });
R.vid = popr ? 'raskladka' : fio ? 'rukovoditel' : vopros ? 'vopros' : 'nazvanie';
R.chip = popr ? 'Другая раскладка' : fio ? 'Похоже на ФИО' : vopros ? 'Вопрос' : 'Название или вопрос';
R.hint = vopros ? 'Нашли в разделах Делоскопа' : R.nazvanie ? 'Ищем в ЕГРЮЛ по названию' + (razd.length ? ' и в разделах Делоскопа' : '') : 'Допишите ещё пару букв';
return R;
}
var ST = { LIQUIDATING: 'ликвидируется', LIQUIDATED: 'ликвидирована', BANKRUPT: 'банкротство', REORGANIZING: 'реорганизация' };
function gorod(adr) {
var ch = String(adr || '').split(',').map(function (x) { return x.trim(); });
for (var i = 0; i < ch.length; i++) if (/^(г|город)\.?\s/i.test(ch[i])) return ch[i].replace(/^(г|город)\.?\s+/i, '');
return '';
}
var WARN = { LIQUIDATING: 1, LIQUIDATED: 1, BANKRUPT: 1 };
function kavychki(n) { n = String(n == null ? '' : n); return (n.match(/"/g) || []).length === 2 ? n.replace(/"([^"]+)"/, '«$1»') : n; }
function zakryta(it) { return it.status === 'LIQUIDATED' || !!it.god_po; }
function stroki(items, imya, gruppa) {
var a = (items || []).filter(function (it) { return it && /^\d{10}$/.test(String(it.inn || '')); });
a = a.map(function (it, i) { return [zakryta(it) ? 2 : it.filial ? 1 : 0, i, it]; })
.sort(function (x, y) { return x[0] - y[0] || x[1] - y[1]; }).map(function (x) { return x[2]; });
return a.slice(0, 7).map(function (it) {
var c = [], g = it.gorod || gorod(it.address), ok = String(it.okved_tekst || '');
if (g) c.push(g);
if (it.god_s) c.push(it.god_po ? it.god_s + '–' + it.god_po : 'с ' + it.god_s);
if (ok) c.push(ok.length > 38 ? ok.slice(0, 37) + '…' : ok);
else if (/^\d{2}(\.\d{1,2}){0,2}$/.test(String(it.okved || ''))) c.push('ОКВЭД ' + it.okved);
c.push('ИНН ' + it.inn);
var n = imya ? imya(it.name) : kavychki(it.name);
return { g: gruppa || 'Компании', t: n, s: c.join(NB + '· '), inn: String(it.inn), href: '', tag: ST[it.status] || (it.filial ? 'филиал' : ''), warn: !!WARN[it.status], imya: n };
});
}
function chtoSprosit(R, q) {
if (!R) return '';
if (R.bik) return R.bik;
if (R.vid === 'okved') return String(q || '').trim();
return R.nazvanie && String(q || '').trim().length >= 3 && !/^\d+$/.test(String(q).trim()) ? R.nazvanie : '';
}
var GRUPPA = { adres: 'Компании по адресу', okved: 'Компании с этим видом деятельности' };
function data(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '.' + m[2] + '.' + m[1] : ''; }
function bankStroka(b) {
if (!b || !/^\d{9}$/.test(String(b.bik || '')) || !b.nazvanie) return null;
var s = 'БИК ' + b.bik + (/^\d{20}$/.test(String(b.korschet || '')) ? NB + '· к/с ' + b.korschet : '') + (data(b.data_spravochnika) ? NB + '· справочник Банка России на ' + data(b.data_spravochnika) : '');
var tag = b.licenziya_deystvuet === true ? '' : b.licenziya_deystvuet === false ? 'проверьте лицензию' : 'лицензию не проверяли';
return { g: 'Банк по БИК', t: String(b.nazvanie), s: s, inn: '', href: '', tag: tag, warn: b.licenziya_deystvuet === false };
}
function otvet(R, j, imya, q) {
j = j || {};
var po = j.ponyal || {}, out = [];
if (po.ispravleno && R && R.vid !== 'raskladka')
out.push({ g: 'Раскладка', t: 'Ищем «' + po.ispravleno + '»', s: 'Вы печатали в английской раскладке' + NB + '— исправили сами', inn: '', href: '', tag: 'исправлено' });
var b = bankStroka(j.bank);
if (b) out.push(b);
var spisok = j.kompanii || j.items || [], k = stroki(spisok, imya, GRUPPA[po.tip]);
out = out.concat(k);
var slova = norm(q).split(/\s+/).filter(Boolean), imena = {};
spisok.forEach(function (it) { if (it && it.name) { var n = norm(it.name).replace(/^(ооо|ао|пао|зао|оао)\s+/, ''); imena[n] = (imena[n] || 0) + 1; } });
var max = 0; for (var n in imena) if (imena[n] > max) max = imena[n];
if (k.length >= 5 && max >= 5 && slova.length === 1 && (!po.tip || po.tip === 'nazvanie'))
out.push({ g: k.length ? k[0].g : 'Компании', t: 'Много компаний с таким названием', s: 'Допишите город через пробел' + NB + '— найдём точнее', inn: '', href: '', tag: '', q: String(q).trim() + ' ', dopisat: true });
return out;
}
function zapros(api, q, f) {
var u = encodeURIComponent(q), nazv = !/^\d/.test(q);
function zapas() {
if (!nazv) return { kompanii: [] };
return f(api + '/api/suggest?q=' + u).then(function (r) { return r.ok ? r.json() : { items: [] }; }).then(function (j) { return { kompanii: (j && j.items) || [] }; });
}
return f(api + '/api/poisk?q=' + u).then(function (r) { if (!r.ok) throw r.status; return r.json(); })
.then(function (j) { if (!j || typeof j !== 'object') throw 0; return j; }).catch(zapas);
}
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function deystvie(r) { return !!(r && (r.inn || r.href || r.q || r.number || r.reg)); }
function sobrat(R, kompanii) {
var a = (R && R.rows) || [];
var k = kompanii || [];
if(R && R.number && k.length) return k;
var est = k.some(function (r) { return r.inn; });
return a.filter(function (r) { return !r.razdel && !(r.q && est); }).concat(k, a.filter(function (r) { return r.razdel; }));
}
function pervoe(rows) { for (var i = 0; i < rows.length; i++) if (deystvie(rows[i])) return i; return -1; }
function html(R, rows, sel) {
var h = '';
if (R && R.chip) h += '<li class="ps-seen' + (R.err ? ' ps-seen--err' : '') + '" role="presentation"><span class="ps-chip"><i></i>' + esc(R.chip) + '</span> <span>' + esc(R.hint) + '</span></li>';
var g = '';
rows.forEach(function (r, i) {
if (r.g !== g) { g = r.g; h += '<li class="ps-gh" role="presentation">' + esc(g) + '</li>'; }
var on = i === sel;
h += '<li role="option" id="ps' + i + '" data-i="' + i + '" class="ps-row' + (deystvie(r) ? '' : ' ps-row--info') + '" aria-selected="' + on + '"' + (deystvie(r) ? '' : ' aria-disabled="true"') + '>' +
'<b>' + esc(r.t) + '</b><span>' + esc(r.s) + '</span>' +
(r.tag ? '<em class="ps-tag' + (r.warn ? ' ps-tag--warn' : '') + (r.tag.length > 13 ? ' ps-tag--niz' : '') + '">' + esc(r.tag) + '</em>' : on && deystvie(r) ? '<em class="ps-tag ps-tag--ent">Enter ↵</em>' : '') + '</li>';
});
return h;
}
function sdelatSchet(bik, nach, hvost) { for (var k = 0; k < 10; k++) { var a = nach + k + hvost; if (kluchOk(bik, a)) return a; } return nach + '0' + hvost; }
var PRIMER_BIK = '044525225', PRIMER_SCHET = sdelatSchet(PRIMER_BIK, '40702810', '00000000001');
var PRIMERY = [
['ИНН', PRIMER_INN],
['Название', 'магнит'],
['Не та раскладка', 'vfuybn'],
['Кусок счёта', 'Поставщик ИНН ' + PRIMER_INN + ' р/с ' + PRIMER_SCHET + ' БИК ' + PRIMER_BIK],
['ИНН с опечаткой', '2309085639'],
['Вопрос', 'банк запросил документы']
];
function htmlPusto(nedavnie) {
var h = '';
var nd = (nedavnie || []).filter(function (x) { return x && /^\d{10}$/.test(String(x.inn || '')); }).slice(0, 3);
if (nd.length) {
h += '<li class="ps-gh" role="presentation">Недавние на этом устройстве</li>';
nd.forEach(function (x, i) { h += '<li role="option" id="ps' + i + '" data-i="' + i + '" class="ps-row" aria-selected="false"><b>' + esc(x.name || 'ИНН ' + x.inn) + '</b><span>ИНН ' + esc(x.inn) + '</span></li>'; });
}
h += '<li class="ps-gh" role="presentation">Нажмите пример' + NB + '— увидите, как строка его понимает</li><li class="ps-ex" role="presentation">';
PRIMERY.forEach(function (p) { h += '<button type="button" data-q="' + esc(p[1]) + '">' + esc(p[0]) + '</button>'; });
return h + '</li>';
}
function vstavka(s) { return String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300); }
return { exactNumber:exactNumber, exactSearch:exactSearch, PRIMER_INN: PRIMER_INN, PRIMERY: PRIMERY, cif: cif, innOk: innOk, ogrnOk: ogrnOk, kluchOk: kluchOk, vRus: vRus, norm: norm,
ischiRazdely: ischiRazdely, razobrat: razobrat, stroki: stroki, chtoSprosit: chtoSprosit, otvet: otvet, zapros: zapros, bankStroka: bankStroka, gorod: gorod, html: html, htmlPusto: htmlPusto,
deystvie: deystvie, pervoe: pervoe, sobrat: sobrat, vstavka: vstavka, sdelatSchet: sdelatSchet };
});
;
/* --- /js/auth-links.js --- */
(function (root, factory) {
var api = factory();
if (typeof module === 'object' && module.exports) module.exports = api;
else if (!root.DlkAuthLinks) { root.DlkAuthLinks = api; api.mount(root); }
})(typeof window !== 'undefined' ? window : globalThis, function () {
'use strict';
var CABINET = '/cabinet.html', BASE = 'https://deloskop.ru';
var MARKERS = ['vhod', 'cherez', 'novyj', 'prichina'];
function parsed(path) { try { return new URL(path, BASE); } catch (e) { return null; } }
function relative(u) { return u.pathname + u.search + u.hash; }
function safe(path) {
if (typeof path !== 'string' || path.length > 300 || path.charAt(0) !== '/') return CABINET;
var decoded = path;
for (var i = 0; i < 3; i++) {
if (decoded.indexOf('//') !== -1 || /[\\\x00-\x20\x7f]/.test(decoded)) return CABINET;
try { var next = decodeURIComponent(decoded); } catch (e) { return CABINET; }
if (next === decoded) break;
decoded = next;
}
var u = parsed(path);
if (!u || u.origin !== BASE) return CABINET;
MARKERS.forEach(function (k) { u.searchParams.delete(k); });
return relative(u);
}
function current(loc) { return safe((loc.pathname || CABINET) + (loc.search || '') + (loc.hash || '')); }
function returnTarget(loc) {
var u = parsed(current(loc)), raw = u && u.searchParams.get('next');
if (!raw) return null;
var target = safe(raw), t = parsed(target);
return t && t.pathname !== CABINET && target !== CABINET ? target : null;
}
function cabinetUrl(target) {
target = safe(target);
var u = parsed(target);
if (u.pathname === CABINET) { u.searchParams.delete('next'); return relative(u); }
var path = CABINET + '?next=' + encodeURIComponent(target);
return path.length <= 300 ? path : CABINET;
}
function providerNext(loc) {
var target = returnTarget(loc);
return target ? cabinetUrl(target) : cabinetUrl(current(loc));
}
function rememberCabinet(loc, hist, referrer) {
if (returnTarget(loc) || /[?&]inn=/.test(loc.search || '')) return;
try {
var r = new URL(referrer), origin = loc.origin || BASE;
if (r.origin !== origin || r.pathname === CABINET) return;
var target = fromPage(r, null);
if (target !== CABINET) hist.replaceState(null, '', cabinetUrl(target));
} catch (e) {}
}
function reportPath(href, origin) {
try {
var u = new URL(href, origin || BASE);
if (u.origin !== (origin || BASE) || u.pathname !== '/report.html' ||
!/^[A-Za-z0-9_-]{8,24}$/.test(u.searchParams.get('id') || '')) return null;
return safe(relative(u));
} catch (e) { return null; }
}
function fromPage(loc, doc) {
var path = current(loc), u = parsed(path), origin = loc.origin || BASE;
if (u.pathname === CABINET) return CABINET;
if (u.pathname === '/report.html') return reportPath(path, origin) || CABINET;
var inn = u.searchParams.get('inn') || ((/^\/otchet\/(\d{10}(?:\d{2})?)\/?$/.exec(u.pathname) || [])[1]);
if ((u.pathname === '/' || /^\/otchet\//.test(u.pathname)) && /^\d{10}(?:\d{2})?$/.test(inn || '')) {
var report = doc && doc.querySelector('#report');
if (report && !report.hidden && report.getAttribute('aria-busy') !== 'true') {
var a = report.querySelector('.report-actions a[href]');
var saved = a && reportPath(a.getAttribute('href'), origin);
if (saved) return saved;
}
return '/?q=' + encodeURIComponent(inn) + '#poisk';
}
return path;
}
function mount(w) {
var doc = w.document;
if (!doc) return;
function updateOne(a) { a.href = cabinetUrl(fromPage(w.location, doc)); }
function update() { doc.querySelectorAll('a[data-auth-out]').forEach(updateOne); }
if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', update, { once: true });
else update();
doc.addEventListener('click', function (e) {
var a = e.target.closest && e.target.closest('a[data-auth-out]');
if (a) updateOne(a);
}, true);
w.addEventListener('deloskop:otvet', function () { w.setTimeout(update, 0); });
w.addEventListener('pageshow', update);
}
return { safe: safe, current: current, returnTarget: returnTarget, cabinetUrl: cabinetUrl,
providerNext: providerNext, rememberCabinet: rememberCabinet, fromPage: fromPage, reportPath: reportPath, mount: mount };
});
;
