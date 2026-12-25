import * as THREE from 'three/webgpu';

const $ = id => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const irand = (a, b) => Math.floor(rand(a, b + 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const bn = v => String(v).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
// player settings kept between visits (shared with Dhawa's page): sound volume, the in-game bullet ripples,
// and fullscreen with the keyboard held, so Ctrl+W (crouch + forward) can't close the tab
const OPT = { vol: .8, fx: true, full: true, explore: false, lang: 'bn' }; // lang: the menus in Bangla ('bn') or English ('en'); the game itself stays Bangla // explore: a mode with no enemies and no clock, to walk round a map
try { const s = JSON.parse(localStorage.getItem('saltworks') || '{}'); if (s.vol != null && isFinite(s.vol)) OPT.vol = Math.min(1, Math.max(0, +s.vol)); if (s.fx === false) OPT.fx = false; if (s.full === false) OPT.full = false; if (s.explore === true) OPT.explore = true; if (s.lang === 'en') OPT.lang = 'en'; } catch { }
const tr = (b, e) => OPT.lang === 'en' ? e : b; // a menu string in the chosen language
const numL = v => OPT.lang === 'en' ? String(v) : bn(v); // menu numbers in Bangla or Latin digits
const enNum = s => String(s).replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d));
const LEVEL_EN = { tutorial: 'Training', yard: 'Salt Factory', slum: 'Dhaka Slum', street: 'Dhaka Street', dhawa: 'Boss Fight: Chase', station: 'Kamalapur Railway Station', roof: 'Kamalapur Station Roof', depot: 'Kamalapur Container Depot', train: 'Boss Fight: Speed', bomb: 'Boss Fight: Bomb', gulshan: 'Gulshan Traffic Jam', shahbag: 'Hadi Chattar, Shahbag', church: 'Rotha: Church Hostages', mosque: 'Chetona: Mosque Hostages' };
const MENU_EN = { intro: 'Start with the training, then fight four against four across Dhaka: a salt factory, a slum, busy streets, Kamalapur railway station, its roof, the container depot, Gulshan, Shahbag and more. The boss fights chase Mochwala Raju through the city by car or bike (level 4) and stop Motku Baker on two hijacked trains (levels 8 and 9). Levels 12 and 13, Rotha and Chetona, are hostage rescues in an old church and a neighbourhood mosque, shot like a John Woo film: two pistols, slow-motion dives, doves and fittings that break apart. Choose Explore under Mode to walk round any map with no enemies and practise on the steel plates, bottles and gongs set out on it. You are on the police team. The first team to win seven rounds wins.', keys: '<b>W A S D</b><span>Move</span><b>Mouse</b><span>Aim · left click to shoot · right click to aim down the sights, zoom the scope or throw the butterfly knife</span><b>Shift</b><span>Press once to run, again to walk. You start walking, and walking makes no footstep sound</span><b>Ctrl / C</b><span>Hold to crouch and move slowly, with steadier aim</span><b>Space</b><span>Jump</span><b>R</b><span>Reload</span><b>1 2 3</b><span>Main weapon, pistol, butterfly knife (or the mouse wheel)</span><b>3 + right click</b><span>Throw the butterfly knife: you carry 3, and walking over a dropped knife picks it up. A first hit or a knife kill plays a slow-motion knife cam</span><b>Q</b><span>Fit or take off the scope on the carbine and assault rifle; on other weapons, go back to the last one</span><b>B</b><span>Choose a weapon: carbine, assault rifle, SMG, shotgun, sniper, heavy machine gun, chaingun, police gun, pistol, dual pistols, Hammer .50, sawn-off</span><b>E</b><span>Ladders, hatches and the bomb (on the Speed level): hold to defuse the bomb; on Rotha and Chetona, break in through the door and free the hostages</span><b>F</b><span>On Rotha and Chetona: dive the way you are moving, the world in slow motion</span><b>V</b><span>Switch between first and third person</span><b>Tab</b><span>Scoreboard</span>' };

if (matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches) $('note').hidden = false;

export { $, LEVEL_EN, MENU_EN, OPT, V, angDiff, bn, clamp, enNum, gauss, irand, numL, rand, tr };
