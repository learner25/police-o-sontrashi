// The chase HUD: suspect distance, escape and hit meters, time, near misses, damage, the minimap, ammo, slow-mo, speed, camera name, the boss bar, feed and banners.
// Dhawa's engine finds these elements by id and class and updates them itself, so React renders them once
// and the markup stays exactly as the original page had it.
export default function DhawaHud() {
  return (
    <div id="hud">
      <div id="tl">
        <div className="panel">
          <div className="lbl"><span>সন্দেহভাজন · মেরুন মাইক্রোবাস</span><span id="sdist">0 m</span></div>
          <div className="bar"><i id="sbar"></i></div>
        </div>
        <div className="panel" id="ewrap">
          <div className="lbl"><span>পালিয়ে যাচ্ছে</span><span></span></div>
          <div className="bar"><i id="emeter" style={{ width: '0' }}></i></div>
        </div>
        <div className="panel" id="hwrap">
          <div className="lbl"><span>গায়ে লাগা গুলি</span><span id="hitsN">0 / 20</span></div>
          <div className="bar"><i id="hmeter" style={{ width: '0' }}></i></div>
        </div>
      </div>
      <div id="tr">
        <div className="panel stat"><b id="time">0:00</b><span>সময়</span></div>
        <div className="panel stat"><b id="near">0</b><span>অল্পের জন্য</span></div>
        <div className="panel stat"><b id="crowdN">0</b><span>পালাচ্ছে মানুষ</span></div>
        <div className="panel stat"><b id="dmg">৳ 0</b><span>ক্ষতি</span></div>
      </div>
      <div id="bl">
        <canvas id="mini" width="340" height="340"></canvas>
        <div className="panel" id="ammoBox"><div className="lbl"><span>পিস্তল</span></div><b id="ammo">8 / ∞</b></div>
        <div className="panel" id="focusBox"><div className="lbl"><span>স্লো-মো</span><span><kbd>Shift</kbd></span></div><div className="bar"><i id="focusBar"></i></div></div>
      </div>
      <div id="br">
        <div id="speed">0</div><small>কিমি/ঘণ্টা</small>
        <div id="cambox"><span id="cam">এক টানা শট</span><span id="camShot"></span></div>
        <div className="hudbtns"><button id="jumpBtn" className="hudbtn" hidden>লাফ <kbd>Space</kbd></button><button id="respawn" className="hudbtn">রাস্তায় ফেরা <kbd>T</kbd></button></div>
      </div>
      <div id="boss"><div className="lbl"><span>বস · মোচওয়ালা রাজু</span><span id="bossN">১০০</span></div><div className="bar"><i id="bossHp"></i></div></div>
      <div id="feed"></div>
      <div id="banner"></div>
      <div id="arrow"></div>
      <div id="reticle"></div>
      <div id="hint"></div>
      <div id="knifeHint"></div>
    </div>
  );
}
