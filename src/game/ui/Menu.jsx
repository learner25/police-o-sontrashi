// The start menu: language, how to play, the map list (filled by the engine), bot level, fight or explore, mouse speed, sound, effects and
// fullscreen settings. Elements with data-en are switched to English by the engine's langUI(); #intro and #keys take their English from MENU_EN.
// The engine finds these elements by id and fills, shows and hides them itself, so React renders them once
// and the markup stays exactly as the original page had it.
export default function Menu() {
  return (
    <div id="menu">
     <div id="panel">
      <h1 data-en="Police <span>&amp;amp;</span> Terrorists">পুলিশ <span>ও</span> সন্ত্রাসী</h1>
      <div className="row"><label data-en="Language">ভাষা</label><div className="seg row langseg"><button data-l="bn" aria-pressed="true">বাংলা</button><button data-l="en" aria-pressed="false">English</button></div></div>
      <p id="intro">প্রশিক্ষণ দিয়ে শুরু করুন। তারপর লবণ কারখানা, ঢাকার বস্তি আর ঢাকার ব্যস্ত রাস্তায় চার বনাম চারের কৌশলী লড়াই। চতুর্থ লেভেল বস লড়াই, ধাওয়া: পুলিশের গাড়ি বা বাইকে মোচওয়ালা রাজুর পিছু নিন। পঞ্চম লেভেল কমলাপুর রেলস্টেশন: ছাতার মতো ছাদের নিচে, দাঁড়িয়ে থাকা ট্রেনের ফাঁক দিয়ে লড়াই। ষষ্ঠ লেভেল কমলাপুর স্টেশনের ছাদ: সূর্যাস্তে খোলের মতো ছাদগুলোর আড়ালে লড়াই, কিনারা থেকে পড়লেই মৃত্যু। সপ্তম লেভেল কমলাপুর কন্টেইনার ডিপো: তেলের ড্রামে গুলি লাগলে আগুন আর বিস্ফোরণ। অষ্টম লেভেল বস লড়াই, গতি: পাশাপাশি ছুটে চলা দুটো হাইজ্যাক হওয়া ট্রেনে গোলাগুলি, চলন্ত ট্রেনের ছাদে লড়াই, এক ট্রেন থেকে আরেক ট্রেনে লাফ, আর শেষে বোমা নিষ্ক্রিয় করা। নবম লেভেল বস লড়াই, বোমা: গতির শেষ ধাপ আলাদা করে খেলুন, তিন মিনিটের মধ্যে মটকু বাকেরের ট্রেনের বোমা খুঁজে নিষ্ক্রিয় করুন। দশম লেভেল গুলশানের যানজট: বিকেলের শেষ আলোয় গুলশান এভিনিউতে আটকে থাকা গাড়ির ফাঁকে ফাঁকে চার বনাম চারের লড়াই। একাদশ লেভেল শাহবাগ চত্বর: অবস্থান কর্মসূচিতে ভরা চত্বরে বিক্ষোভকারীদের মাঝেই পুলিশ আর সন্ত্রাসীর লড়াই, নিরীহ মানুষের গায়ে যেন গুলি না লাগে। দ্বাদশ লেভেল রথ আর ত্রয়োদশ লেভেল চেতনা: পুরান ঢাকার এক গির্জায় আর পাড়ার এক মসজিদে জিম্মি সংকট, জন উ-র ছবির মতো দুই হাতে দুই পিস্তল, স্লো মোশনে ঝাঁপ, উড়ে যাওয়া পায়রা আর গুলিতে ভেঙে পড়া ঝাড়বাতি-পাখা-বেঞ্চ; জিম্মিদের গায়ে গুলি নয়। চতুর্দশ লেভেল প্যাগোডা আর পঞ্চদশ লেভেল ঢাকেশ্বরী: এক বৌদ্ধ বিহার আর পুরান ঢাকার ঢাকেশ্বরী মন্দিরে একই রকম জিম্মি সংকট, দোতলায় বন্দুকধারী, ঝুলন্ত ফানুস আর ঝাড়বাতি। ধরন থেকে ঘুরে দেখা বেছে নিলে কোনো শত্রু থাকে না: যেকোনো ম্যাপ ইচ্ছেমতো ঘুরে দেখুন, আর ছড়িয়ে রাখা নিশানা, বোতল ও ঘণ্টায় গুলি চালিয়ে হাত পাকান। আপনি পুলিশ দলে। যে দল আগে সাত রাউন্ড জিতবে, তারাই বিজয়ী।</p>
      <span className="pill" id="backend" hidden>রেন্ডারার চালু হচ্ছে…</span>
      <div id="keys">
       <b>W A S D</b><span>চলাফেরা</span>
       <b>মাউস</b><span>নিশানা · বাঁ ক্লিকে গুলি · ডান ক্লিকে কাছ থেকে নিশানা, স্কোপ জুম বা প্রজাপতি ছুরি ছোড়া</span>
       <b>Shift</b><span>একবার চাপলে দৌড়, আবার চাপলে হাঁটা। শুরুতে হাঁটা, হাঁটলে পায়ের শব্দ হয় না</span>
       <b>Ctrl / C</b><span>চেপে ধরে রাখলে বসে ধীরে ধীরে চলা, নিশানা আরও স্থির</span>
       <b>Space</b><span>লাফ</span>
       <b>R</b><span>রিলোড</span>
       <b>1 2 3</b><span>প্রধান অস্ত্র, পিস্তল, প্রজাপতি ছুরি (বা মাউস স্ক্রল)</span>
       <b>3 + ডান ক্লিক</b><span>প্রজাপতি ছুরি ছুড়ে মারা: সঙ্গে ৩টি, পড়ে থাকা ছুরির কাছে গেলে আবার তুলে নেবেন। প্রথম আঘাত ও ছুরিতে খতমে স্লো-মোশন ছুরি-ক্যাম</span>
       <b>Q</b><span>কারবাইন ও অ্যাসল্ট রাইফেলে স্কোপ লাগানো বা খোলা; অন্য অস্ত্রে আগের অস্ত্রে ফেরা</span>
       <b>B</b><span>অস্ত্র বাছাই: কারবাইন, অ্যাসল্ট রাইফেল, এসএমজি, শটগান, স্নাইপার, হেভি মেশিনগান, চেইনগান, পুলিশ বন্দুক, পিস্তল, জোড়া পিস্তল, হ্যামার .৫০, কাটা দোনলা</span>
       <b>E</b><span>মই, হ্যাচ ও বোমা (গতি লেভেলে): বোমা নিষ্ক্রিয় করতে চেপে ধরে রাখুন; রথ, চেতনা, প্যাগোডা ও ঢাকেশ্বরীতে দরজা ভাঙা আর জিম্মিকে মুক্ত করা</span>
       <b>F</b><span>জিম্মি লেভেলগুলোতে (রথ, চেতনা, প্যাগোডা, ঢাকেশ্বরী) ঝাঁপ: যেদিকে চলছেন সেদিকে লাফিয়ে পড়া, চারপাশ স্লো মোশনে</span>
       <b>V</b><span>প্রথম ও তৃতীয় ব্যক্তির দৃশ্য বদল</span>
       <b>Tab</b><span>স্কোরবোর্ড</span>
      </div>
      <div className="row"><label data-en="Map">ম্যাপ</label><div className="seg row" id="map"></div></div>
      <div className="row"><label data-en="Bots">বট</label><div className="seg row" id="diff">
       <button data-d="easy" aria-pressed="false" data-en="Easy">সহজ</button><button data-d="normal" aria-pressed="true" data-en="Normal">মাঝারি</button><button data-d="hard" aria-pressed="false" data-en="Hard">কঠিন</button></div></div>
      <div className="row"><label data-en="Mode">ধরন</label><div className="seg row modeseg"><button data-x="0" aria-pressed="true" data-en="Fight">লড়াই</button><button data-x="1" aria-pressed="false" data-en="Explore">ঘুরে দেখা</button></div></div>
      <div className="row"><label htmlFor="sens" data-en="Mouse speed">মাউসের গতি</label><input id="sens" type="range" min="0.3" max="3" step="0.05" defaultValue="1" /><span id="sensv">১.০০</span></div>
      <div className="row"><label htmlFor="vol" data-en="Sound">শব্দ</label><input id="vol" className="vol" type="range" min="0" max="1" step="0.05" defaultValue="0.8" /><span className="volv">৮০%</span></div>
      <div className="row"><label data-en="Effects">ইফেক্ট</label><div className="seg row fxseg"><button data-f="1" aria-pressed="true" data-en="On">চালু</button><button data-f="0" aria-pressed="false" data-en="Off">বন্ধ</button></div></div>
      <div className="row"><label data-en="Fullscreen">পূর্ণ পর্দা</label><div className="seg row fullseg"><button data-f="1" aria-pressed="true" data-en="On">চালু</button><button data-f="0" aria-pressed="false" data-en="Off">বন্ধ</button></div><span className="fxnote" data-en="When on, the fight runs in fullscreen, so Ctrl+W won't close the tab. Hold Esc to leave fullscreen.">চালু থাকলে লড়াই পূর্ণ পর্দায় চলে, তখন Ctrl+W চাপলেও ট্যাব বন্ধ হয় না। পূর্ণ পর্দা থেকে বেরোতে Esc চেপে ধরে রাখুন।</span></div>
      <button id="go" disabled>সৈন্যরা লোড হচ্ছে…</button>
      <span id="note" hidden data-en="This game needs a keyboard and mouse.">এই গেম খেলতে কিবোর্ড ও মাউস লাগবে।</span>
     </div>
    </div>
  );
}
