// HUD: speed, camera mode, suspect damage and distance, the escape meter, ammo, an
// off-screen arrow to the suspect, a rotating minimap, a message feed and big banners.
import { $, clamp } from './util.js';
// Bangla digits for the HUD
export const bn = v => String(v).replace(/[0-9]/g, d => '০১২৩৪৫৬৭৮৯'[d]);

export class HUD {
  constructor(city) {
    this.city = city;
    this.el = {};
    for (const id of ['hud', 'speed', 'cam', 'camShot', 'sbar', 'sdist', 'emeter', 'ewrap', 'ammo', 'time', 'dmg', 'near', 'feed', 'banner', 'arrow', 'reticle', 'hint', 'mini', 'crowdN', 'hwrap', 'hmeter', 'hitsN', 'boss', 'bossHp', 'bossN', 'knifeHint'])
      this.el[id] = $(id);
    this.mini = this.el.mini.getContext('2d');
    this.bannerT = 0; this.feedItems = [];
    this.last = {};
  }
  set(id, v) { if (this.last[id] !== v) { this.last[id] = v; this.el[id].textContent = v; } }
  show(on) { this.el.hud.classList.toggle('on', on); }
  banner(text, sub = '', dur = 2.2, tone = '') {
    const b = this.el.banner; b.innerHTML = ''; b.className = tone;
    const h = document.createElement('b'); h.textContent = text; b.appendChild(h);
    if (sub) { const s = document.createElement('span'); s.textContent = sub; b.appendChild(s); }
    b.classList.add('show'); this.bannerT = dur;
  }
  feed(text, tone = '') {
    const d = document.createElement('div'); d.textContent = text; if (tone) d.className = tone;
    this.el.feed.prepend(d); this.feedItems.push({ d, t: 3.5 });
    while (this.el.feed.children.length > 5) this.el.feed.lastChild.remove();
  }
  update(dt, g) {
    const e = this.el;
    this.set('speed', bn(Math.round(g.player.speed * 3.6)));
    this.set('cam', g.camName); this.set('camShot', g.camShot || '');
    e.sbar.style.width = (g.suspect.health * 100).toFixed(1) + '%';
    e.sbar.className = g.suspect.health < 0.3 ? 'low' : '';
    this.set('sdist', bn(Math.round(g.dist)) + ' মি');
    e.emeter.style.width = (g.escape * 100).toFixed(1) + '%';
    e.ewrap.classList.toggle('warn', g.escape > 0.55);
    e.hmeter.style.width = (Math.min(1, g.hits / g.hitLimit) * 100).toFixed(1) + '%';
    e.hwrap.classList.toggle('warn', g.hits >= g.hitLimit * 0.7);
    this.set('hitsN', `${bn(g.hits)} / ${bn(g.hitLimit)}`);
    this.set('ammo', g.reloading ? 'রিলোড হচ্ছে…' : `${bn(g.ammo)} / ∞`);
    if (g.boss) { e.bossHp.style.width = (clamp(g.boss.hp / g.boss.max, 0, 1) * 100).toFixed(1) + '%'; this.set('bossN', g.boss.hp > 0 ? bn(Math.ceil(g.boss.hp)) : 'খতম'); e.boss.classList.toggle('dead', g.boss.hp <= 0); e.boss.classList.toggle('hit', g.boss.flash > 0); }
    this.set('knifeHint', g.knifeHint || ''); e.knifeHint.classList.toggle('on', !!g.knifeHint);
    const t = Math.floor(g.time), mm = Math.floor(t / 60), ss = String(t % 60).padStart(2, '0');
    this.set('time', bn(`${mm}:${ss}`));
    this.set('dmg', '৳ ' + bn(Math.round(g.damage).toLocaleString('en-IN')));
    this.set('near', bn(g.nearMisses));
    this.set('crowdN', bn(g.panic));
    e.reticle.classList.toggle('on', g.aiming);
    e.reticle.classList.toggle('blocked', g.aiming && g.blocked);
    e.hint.textContent = g.aiming && g.blocked ? 'সামনে নিরীহ মানুষ, গুলি করবেন না' : '';
    // banners and feed fade
    if (this.bannerT > 0) { this.bannerT -= dt; if (this.bannerT <= 0) e.banner.classList.remove('show'); }
    for (let i = this.feedItems.length - 1; i >= 0; i--) { const f = this.feedItems[i]; f.t -= dt; if (f.t < 0.6) f.d.style.opacity = Math.max(0, f.t / 0.6); if (f.t <= 0) { f.d.remove(); this.feedItems.splice(i, 1); } }
    // off-screen arrow toward the suspect
    const a = g.arrow;
    if (a) { e.arrow.style.opacity = '1'; e.arrow.style.transform = `translate(${a.x}px,${a.y}px) rotate(${a.ang}rad)`; }
    else e.arrow.style.opacity = '0';
    this.drawMini(g);
  }
  drawMini(g) {
    const c = this.mini, W = c.canvas.width, H = c.canvas.height, p = g.player, s = g.suspect, sc = 0.55;
    c.clearRect(0, 0, W, H);
    c.save();
    c.beginPath(); c.arc(W / 2, H / 2, W / 2 - 2, 0, Math.PI * 2); c.clip();
    c.fillStyle = 'rgba(28,24,20,0.78)'; c.fillRect(0, 0, W, H);
    // heading-up: rotate the world so the car always points up the map
    c.translate(W / 2, H / 2 + 18); c.rotate(p.h + Math.PI); c.scale(sc, sc); c.translate(-p.x, -p.z);
    const blk = this.city;
    c.fillStyle = 'rgba(64,140,96,0.35)'; const mb = blk.mosqueBlock; if (mb) c.fillRect(mb.x0, mb.z0, mb.x1 - mb.x0, mb.z1 - mb.z0);
    c.fillStyle = 'rgba(200,140,60,0.3)'; const bz = blk.bazaarBlock; if (bz) c.fillRect(bz.x0, bz.z0, bz.x1 - bz.x0, bz.z1 - bz.z0);
    c.strokeStyle = 'rgba(214,206,188,0.55)'; c.lineCap = 'round';
    for (const sg of blk.segments) { c.lineWidth = sg.w; c.beginPath(); c.moveTo(sg.ax, sg.az); c.lineTo(sg.bx, sg.bz); c.stroke(); }
    // suspect
    const blink = (performance.now() / 300 | 0) % 2;
    c.fillStyle = blink ? '#ff4136' : '#ff9a90'; c.beginPath(); c.arc(s.x, s.z, 6, 0, Math.PI * 2); c.fill();
    c.restore();
    // player arrow (fixed, pointing up)
    c.fillStyle = '#6fb6ff'; c.beginPath(); c.moveTo(W / 2, H / 2 + 8); c.lineTo(W / 2 - 6, H / 2 + 26); c.lineTo(W / 2 + 6, H / 2 + 26); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(236,230,216,0.35)'; c.lineWidth = 2; c.beginPath(); c.arc(W / 2, H / 2, W / 2 - 2, 0, Math.PI * 2); c.stroke();
  }
}
