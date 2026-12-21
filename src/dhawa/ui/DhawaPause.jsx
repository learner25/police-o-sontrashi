// The pause screen.
// Dhawa's engine finds these elements by id and class and updates them itself, so React renders them once
// and the markup stays exactly as the original page had it.
export default function DhawaPause() {
  return (
    <div className="overlay" id="pause" hidden>
      <div className="card">
        <h2 className="title" style={{ fontSize: '54px' }}>থামুন</h2>
        <div className="sub">বিরতি</div>
        <div className="row vrow"><span className="vlab">শব্দ</span><input className="vol" type="range" min="0" max="1" step="0.05" defaultValue="0.8" /><span className="volv">৮০%</span></div>
        <div className="row vrow"><span className="vlab">ইফেক্ট</span><span className="fxseg row"><button data-f="1">চালু</button><button data-f="0" className="ghost">বন্ধ</button></span><span className="vnote">বন্ধ করলে খেলার সময় গুলির ঢেউ দেখা যাবে না, বুলেট-ক্যাম আর স্লো-মোশনে থাকবে</span></div>
        <div className="row"><button id="resume">চালিয়ে যান</button><button id="quit" className="ghost">ধাওয়ার মেনু</button><a className="back" href="../index.html">মূল মেনুতে ফিরুন</a></div>
      </div>
    </div>
  );
}
