// The in-game HUD: score and clock, radar, kill feed, crosshair, scope, health, ammo, banners, scoreboard and the tutorial panel.
// The engine finds these elements by id and fills, shows and hides them itself, so React renders them once
// and the markup stays exactly as the original page had it.
export default function Hud() {
  return (
    <div id="hud" hidden>
     <div id="top"><div className="team w"><b id="sw">০</b><span className="dots" id="dw"></span></div><div id="clock">১:৪৫</div><div className="team r"><span className="dots" id="dr"></span><b id="sr">০</b></div></div>
     <canvas id="radar" width="340" height="340"></canvas>
     <div id="feed"></div>
     <div id="hurt"></div>
     <div id="cross"><i></i><i></i><i></i><i></i></div>
     <div id="scopeov" hidden><div id="lens"><i className="H"></i><i className="Vv"></i><i className="h"></i><i className="v"></i><b></b></div></div>
     <div id="hitm"></div>
     <div id="dmg"><i></i></div>
     <div id="vitals"><div><small>স্বাস্থ্য</small><b id="hpb">১০০</b></div><div><small>বর্ম</small><b id="arb">১০০</b></div></div>
     <div id="slots"></div>
     <div id="ammo"><small id="wname">VX-7 কারবাইন</small><b id="mag">৩০</b><span id="res">/ ৯০</span></div>
     <div id="banner"></div>
     <div id="lockhint">মাউস আটকানো হয়েছে · Esc চাপলে ছেড়ে দেবে</div>
     <div id="spec" hidden></div>
     <div id="board" hidden></div>
     <div id="tut" hidden><small id="tutn"></small><b id="tutt"></b><span id="tutp"></span></div>
    </div>
  );
}
