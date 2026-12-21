// The results card after the chase, with the link on to level 5.
// Dhawa's engine finds these elements by id and class and updates them itself, so React renders them once
// and the markup stays exactly as the original page had it.
export default function DhawaResults() {
  return (
    <div className="overlay" id="results" hidden>
      <div className="card">
        <h2 className="title" style={{ fontSize: '54px' }} id="rTitle">গ্রেফতার</h2>
        <div className="sub bn" id="rSub"></div>
        <div className="res">
          <div><b id="rTime">0:00</b><span>সময়</span></div>
          <div><b id="rNear">0</b><span>অল্পের জন্য</span></div>
          <div><b id="rCiv">0</b><span>আহত পথচারী</span></div>
          <div><b id="rDmg">৳ 0</b><span>ক্ষতি</span></div>
        </div>
        <div className="lbl"><span>স্কোর</span></div>
        <div id="rScore">0</div>
        <p id="rBest" style={{ color: 'var(--dim)' }}></p>
        <div className="row"><button id="again">আবার ধাওয়া</button><button id="menuBtn" className="ghost">ধাওয়ার মেনু</button><a className="back" href="../index.html?map=station">পরের লেভেল: ৫. কমলাপুর রেলস্টেশন</a><a className="back" href="../index.html">মূল মেনুতে ফিরুন</a></div>
      </div>
    </div>
  );
}
