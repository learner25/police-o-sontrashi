// Dhawa's start menu: how to play, police car or bike, sound and effects, start.
// Dhawa's engine finds these elements by id and class and updates them itself, so React renders them once
// and the markup stays exactly as the original page had it.
export default function DhawaMenu() {
  return (
    <div className="overlay" id="menu">
      <div className="card">
        <h1 className="title">ধাওয়া</h1>
        <div className="sub">লেভেল ৪ · বস লড়াই: মোচওয়ালা রাজুর পিছু নিন পুরান ঢাকার গলিতে</div>
        <div className="keys">
          <span><kbd>নিজে থেকে</kbd></span><span>আপনার কনস্টেবল গাড়ি চালায়, মাইক্রোবাসের পিছু নেয়</span>
          <span><kbd>C</kbd> বা <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd></span><span>ক্যামেরা: এক টানা শট, নিজের চোখে, পেছন থেকে</span>
          <span><kbd>Mouse</kbd></span><span>চারপাশে তাকানো</span>
          <span><kbd>Right click</kbd> + <kbd>Left click</kbd></span><span>জানালা দিয়ে ঝুঁকে (বা বাইকে ঘুরে) নিশানা করে গুলি। মাইক্রোবাসের জানালায় রাজু ঝুঁকে পাল্টা গুলি করে। মাথায় লাগলে বুলেট-ক্যাম। ২০টি গুলি খেলে আপনি বাদ</span>
          <span><kbd>F</kbd></span><span>প্রজাপতি ছুরি ছুড়ুন, ছুরি-ক্যামে দেখুন</span>
          <span><kbd>Shift</kbd></span><span>নিশানা ধরা অবস্থায় চেপে রাখলে স্লো-মোশন, রাজুকে মারা সহজ (নীল বার শেষ হলে আবার ভরে)</span>
          <span><kbd>Q</kbd> / <kbd>V</kbd></span><span>ধরে রাখলে রাজুর দিকে তাকানো / পেছনে তাকানো</span>
          <span><kbd>R</kbd> <kbd>H</kbd> <kbd>M</kbd> <kbd>Esc</kbd></span><span>রিলোড, সাইরেন, শব্দ, বিরতি</span>
          <span><kbd>Space</kbd></span><span>বাইকে লাফ। চালক নিজেও ঠেলাগাড়ি আর দোকান টপকে যায়</span>
          <span><kbd>T</kbd></span><span>আটকে গেলে কাছের ফাঁকা রাস্তায় ফেরা</span>
        </div>
        <div className="row vrow"><span className="vlab">যাতে চড়ে ধাওয়া</span><button id="vCar">পুলিশের গাড়ি</button><button id="vBike" className="ghost">পুলিশের বাইক</button></div>
        <div className="row vrow"><span className="vlab">শব্দ</span><input className="vol" type="range" min="0" max="1" step="0.05" defaultValue="0.8" /><span className="volv">৮০%</span></div>
        <div className="row vrow"><span className="vlab">ইফেক্ট</span><span className="fxseg row"><button data-f="1">চালু</button><button data-f="0" className="ghost">বন্ধ</button></span><span className="vnote">বন্ধ করলে খেলার সময় গুলির ঢেউ দেখা যাবে না, বুলেট-ক্যাম আর স্লো-মোশনে থাকবে</span></div>
        <div className="row"><button id="start" disabled>লোড হচ্ছে…</button><a className="back" href="../index.html">মেনুতে ফিরুন</a></div>
        <div id="status">লোড হচ্ছে…</div>
      </div>
    </div>
  );
}
