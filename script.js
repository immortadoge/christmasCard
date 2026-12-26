// ===== Placeholders: change these =====
const CONFIG = {
  // Path or URL to an .mp4 file. Leave "" to show a placeholder box.
  videos: {
    howto:  "ChristmasCardIntro.mp4", // introduction / instructions (can't be replayed)
    intro:  "ChristmasCard01.mp4", // plays right before the phone passcode
    third:  "ChristmasCard003.mp4", // plays after the station word, before the kitten code phone
    final:  "Dance.mp4", // last video (the dance), right after the congrats page
    bloopers: "Bloopers.mp4", // from the "See bloopers" button on the last video
  },
  // Text message shown on the phone after the passcode
  message: {
    from: "Natbutt",
    photo: "natbutt.jpg", // round profile photo (leave "" to show the first letter)
    // "\n\n" starts a new paragraph inside the text bubble
    text: "We found your iPhone. We will leave it with security at the station we are getting off the tube.\n\nWe are tremendously good samaritans, but we think you should work for it to make up for your absent mindedness of losing your phone.\n\nSo rather than tell you the station name, you have to figure it out.",
    // sent as a second message, shown as columns; first row is the header
    table: [
      ["Li", "W", "Le"],
      ["2", "5", "4"],
      ["5", "7", "2"],
      ["9", "2", "5"],
      ["14", "4", "4"],
      ["21", "3", "7"],
      ["22", "1", "5"],
      ["23", "6", "6"],
      ["25", "5", "3"],
      ["28", "13", "4"],
    ],
  },
  passcode: "7819",      // phone lock screen passcode (digits only)
  word: /^wood ?green$/i, // station answer: any caps, one optional space only between "wood" and "green"
  code: "4823",          // secret code (digits only)
  // Hints per level and puzzle. Each level can have any number of hints;
  // the button steps Hint 1 -> Hint 2 -> ... -> Solution.
  // A level or puzzle left out uses the expert one.
  //   phone = Peanut passcode, word = Natbutt station chat, code = kitten phone
  hints: {
    expert: {
      phone: {
        // same as novice (intermediate uses these too)
        hints: [
          "Have you looked at the photos really closely?",
          "Have you read about what sites we saw in Europe in our Christmas Card?",
          "Notice how Eli is missing from one of the photos...",
        ],
        solution: "7819",
      },
      word: {
        hints: [
          "These numbers seem to refer to something in the card.",
          "Li W Le seem to be short for something.",
          "Line, Word, Letter",
          'Look at 2nd line on the christmas card, 5th word in that line, and 4th letter of that word, you should get "w" as your first letter',
        ],
        solution: "Wood Green",
      },
      code: {
        hints: [
          "Did you notice our outfits changed?",
          "Some sentences seem to link a color and a number...",
          "We seem to celebrate at different times...",
        ],
        solution: "4823",
      },
    },
    intermediate: {
      word: {
        hints: [
          "Each row corresponds to 1 letter for a total of 9 letters for the code.",
          "Li, W and Le are probably short for something that pertains to something in the christmas card",
          "Line Word Letter",
          'Look at 2nd line on the christmas card, 5th word in that line, and 4th letter of that word, you should get "w" as your first letter',
        ],
        solution: "Wood Green",
      },
      // phone / code: same as expert until filled in
    },
    novice: {
      phone: {
        hints: [
          "Have you looked at the photos really closely?",
          "Have you read about what sites we saw in Europe in our Christmas Card?",
          "Notice how Eli is missing from one of the photos...",
        ],
        solution: "7819",
      },
      word: {
        hints: [
          "Each row corresponds to 1 letter for a total of 9 letters for the code.",
          'Look at 2nd line on the christmas card, 5th word in that line, and 4th letter of that word, you should get "w" as your first letter',
        ],
        solution: "Wood Green",
      },
      code: {
        hints: [
          "People seem to be wearing different color shirts",
          "People seem to be celebrating in a specific order",
          // { text, loud: "word" } shows just that word in bold UPPERCASE
          { text: "Throughout the Christmas card there are sentences with a color and a number in it.", loud: "sentences" },
        ],
        solution: "4823",
      },
    },
  },
  placeholderSeconds: 3, // how long a placeholder "video" lasts
  // Seconds into a video to cut to the next page (its sound keeps playing)
  cutAt: { intro: 29 },
  // Novice: numbers snow down during parts of a video: [from s, to s, text]
  numberSnow: { third: [[0, 3, "1"], [3, 6, "2"], [6, 10, "3"]] },
  // Sounds at a moment in a video: [seconds, sound name in window.sfx]
  cues: { third: [[12.4, "rush"]] }, // she points at her watch: gotta go!
  lockSeconds: 2,        // how long the locked phone shows before it opens
};

// Hints for a puzzle at the chosen level: { hints: [...], solution }
function getHints(puzzle) {
  const level = window.cardLevel || "expert";
  const set = (CONFIG.hints[level] || {})[puzzle] || CONFIG.hints.expert[puzzle];
  return { hints: set.hints || [], solution: set.solution || "" };
}

// ===== Order of the card =====
const STEPS = [
  { type: "video", key: "howto" }, // no replay button ever points here
  { type: "title" },               // "*based on a true story" ... loosely
  { type: "video", key: "intro" },
  { type: "phone" },
  { type: "message" },
  { type: "video", key: "third" },
  { type: "note", text: "Nathan is so grateful for you retrieving his phone, he has one more challenge for you. Unlock his phone to unlock one final surprise :)\n\nAnd did you notice what a cute fit change!" },
  { type: "code" },
  { type: "congrats" },
  { type: "video", key: "final" }, // the card ends on this video
];

const $ = (id) => document.getElementById(id);
const sections = {
  start: $("start-step"),
  video: $("video-step"),
  phone: $("phone-step"),
  message: $("message-step"),
  congrats: $("congrats-step"),
  title: $("title-step"),
  slide: $("slide-step"),
  quiz: $("quiz-step"),
  map: $("map-step"),
  photos: $("photos-step"),
  note: $("note-step"),
  code: $("code-step"),
};

let stepIndex = -1;
let placeholderTimer = null;

// Train sounds: on every page with no video, except the first page and the
// "based on a true story" page. They wait while any video's sound is still
// going (like the first clue video after it cuts to the phone).
const TRAIN_PAGES = ["phone", "photos", "message", "map", "congrats"]; // the kitten phone is calm: music, no train
let currentPage = "start";
function videoSoundPlaying() {
  const v = $("video-slot").querySelector("video");
  return !!v && !v.paused && !v.ended;
}
// Mute button: only for the background train noise
function paintTrainMute() {
  const btn = $("train-mute");
  const m = window.subway && window.subway.muted;
  btn.textContent = m ? "🚆🔇 Train sound off" : "🚆🔊 Train sound on";
  btn.setAttribute("aria-pressed", m ? "true" : "false");
}
$("train-mute").addEventListener("click", () => {
  if (!window.subway) return;
  window.subway.setMuted(!window.subway.muted);
  paintTrainMute();
});
paintTrainMute();

function updateTrain() {
  if (!window.subway) return;
  // show the mute button only on pages that have the train
  $("train-mute").hidden = !TRAIN_PAGES.includes(currentPage);
  if (TRAIN_PAGES.includes(currentPage) && !videoSoundPlaying()) {
    window.subway.start({ calm: currentPage === "congrats" });
  } else {
    window.subway.stop();
  }
}

function show(name) {
  for (const [key, el] of Object.entries(sections)) el.hidden = key !== name;
  currentPage = name;
  if (name !== "video") stopNumberSnow();
  updateTrain();
}

// How wild the snow and trains are on each step
function levelFor(i) {
  const step = STEPS[i];
  if (!step) return 0;
  if (step.type === "congrats" || i === STEPS.length - 1) return 0;
  if (step.type === "code") return 0; // kitten phone: light snow, no trains
  // calm stretch: clue 3 video through the kitten phone (light snow, one slow train)
  const calmIndex = STEPS.findIndex((s) => s.type === "video" && s.key === "third");
  const codeIndex = STEPS.findIndex((s) => s.type === "code");
  if (i >= calmIndex && i <= codeIndex) return 1;
  return i;
}

function next() {
  stepIndex += 1;
  const step = STEPS[stepIndex];
  if (!step) return;
  // chaos builds page by page, then congrats + the final video are calm and happy
  const calm = step.type === "congrats" || stepIndex === STEPS.length - 1;
  if (window.setChaosLevel) window.setChaosLevel(levelFor(stepIndex));
  document.body.classList.toggle("peaceful", calm);
  if (step.type === "title") return startTitle(next);
  if (step.type === "slide") return startSlide(step.text, next);
  if (step.type === "note") {
    show("note");
    // Expert doesn't get the "fit change" nudge
    const noteText = (window.cardLevel || "expert") === "expert"
      ? step.text.replace(/\s*And did you notice what a cute fit change!\s*$/, "")
      : step.text;
    $("note-text").textContent = noteText;
    $("note-btn").onclick = () => { stopNathanRain(); next(); };
    startNathanRain();
    return;
  }
  if (step.type === "congrats") {
    show("congrats");
    $("congrats-btn").onclick = next;
    return;
  }
  const isLast = stepIndex === STEPS.length - 1;
  if (step.type === "video" && isLast) playFinal(step.key);
  else if (step.type === "video" && step.key === "third" && window.sfx) {
    // victory "doo da doo doo" for solving the station, then the video
    show("video");
    $("video-slot").innerHTML = "";
    setTimeout(() => {
      // celebration music softly under the clue 3 video
      if (window.cardMusic) window.cardMusic.celebrate();
      playVideo(step.key, () => {
        if (window.cardMusic) window.cardMusic.stop();
        next();
      });
    }, window.sfx.victory());
  }
  else if (step.type === "video") playVideo(step.key, next);
  else if (step.type === "phone") startPhone(next);
  else if (step.type === "message") startMessage(next);
  else if (step.type === "code") {
    $("clue3-pic").hidden = (window.cardLevel || "expert") !== "novice";
    // calm: Christmas music, no train, no womp
    if (window.cardMusic) window.cardMusic.play("jingle", 0.35);
    startPhone(() => {
      if (window.cardMusic) window.cardMusic.stop();
      next();
    }, "code", CONFIG.code);
  }
}

// ===== Title: type out, then "loosely" slides across underneath =====
function startTitle(onDone) {
  show("title");
  const text = "*based on a true story";
  const typed = $("typed");
  const loosely = $("loosely");
  typed.textContent = "";
  loosely.classList.remove("in");
  let i = 0;
  const tick = setInterval(() => {
    i += 1;
    typed.textContent = text.slice(0, i);
    if (i < text.length) return;
    clearInterval(tick);
    setTimeout(() => loosely.classList.add("in"), 600);   // slide in
    setTimeout(onDone, 600 + 1400 + 2200);                // hold, then the video
  }, 85);
}

// ===== Nathan photos falling like snow on the note page =====
// One at a time in order (1 -> 5), then a second round all mixed up.
// The button shows once every photo has had its turn.
const NATHAN_PICS = [1, 2, 3, 4, 5].map((n) => `nathan/nathan${n}.png`);
const RAIN_GAP_MS = 900;   // delay between each new photo
const RAIN_ROUNDS = 3;     // how many times the 5 photos fall (a bunch of them)
let rainTimers = [];
function startNathanRain() {
  stopNathanRain();
  const layer = $("nathan-rain");
  const btn = $("note-btn");
  btn.hidden = true;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const order = [];
  for (let r = 0; r < RAIN_ROUNDS; r++) order.push(...NATHAN_PICS);
  order.forEach((src, i) => {
    rainTimers.push(setTimeout(() => {
      const img = document.createElement("img");
      img.src = src;
      img.alt = "";
      img.className = "nathan-drop";
      const size = 90 + Math.random() * 90;        // 90 - 180 px wide
      const fall = 6 + Math.random() * 4;          // 6 - 10 s to fall
      img.style.width = `${size}px`;
      img.style.left = `${Math.random() * 92}vw`;
      img.style.setProperty("--spin", `${(Math.random() - 0.5) * 70}deg`);
      img.style.setProperty("--drift", `${(Math.random() - 0.5) * 18}vw`);
      img.style.animationDuration = reduce ? "0s" : `${fall}s`;
      img.addEventListener("animationend", () => img.remove());
      layer.append(img);
    }, i * RAIN_GAP_MS));
  });
  // show the button after the last photo has started falling
  rainTimers.push(setTimeout(() => { btn.hidden = false; }, order.length * RAIN_GAP_MS + 800));
}
function stopNathanRain() {
  rainTimers.forEach(clearTimeout);
  rainTimers = [];
  const layer = $("nathan-rain");
  if (layer) layer.innerHTML = "";
}

// ===== Big text that slides across the screen, then moves on =====
function startSlide(text, onDone) {
  show("slide");
  const el = $("slide-text");
  el.textContent = text;
  el.classList.remove("go");
  void el.offsetWidth; // restart the animation
  el.classList.add("go");
  setTimeout(onDone, 3200);
}

// ===== Phone text chat (clue 2): you answer by texting back =====
const YES = /^(yes|ya|yuh|y)$/i;
const ASK_OK = "Is this ok with you (Yes or ya or yuh)";
const ASK_ANSWER = "Respond to me with the answer and I'll confirm it is correct (Type hint for a hint)";
const NOPE = [
  "Nope.", "Not even close.", "Nah.", "That's not right.", "Try again.",
  "Wrong station, buddy.", "Nope, your phone isn't there.", "LOL no.",
  "Negative.", "Uh... no.", "Swing and a miss.", "Mind the gap... in your answer.",
  "Nice try, but no.", "Nein.", "Non.", "Not quite.", "Nope nope nope.",
  "Are you even trying?", "Wrong!", "That's a hard no.", "Keep guessing.",
  "Cold. Very cold.", "Incorrect.", "Hmm, no.", "Wrong line entirely.",
  "Your phone is crying somewhere. Not there though.", "Absolutely not.",
  "Nooooope.", "Close? No. Not close.", "That's not a stop we got off at.",
  "Denied.", "Bzzzt. Wrong.", "Not it.", "Nope. Reread the card.",
  "Have you tried being right?", "Nuh uh.", "That ain't it.",
];

// Hold and drag the chat with a mouse to scroll it (fingers already do this)
{
  const thread = $("msg-thread");
  let startY = 0, startTop = 0, dragging = false;
  thread.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    // leave the scroll bar itself alone
    if (e.offsetX > thread.clientWidth) return;
    dragging = true;
    startY = e.clientY;
    startTop = thread.scrollTop;
    thread.setPointerCapture(e.pointerId);
    thread.classList.add("dragging");
  });
  thread.addEventListener("pointermove", (e) => {
    if (dragging) thread.scrollTop = startTop - (e.clientY - startY);
  });
  const end = () => { dragging = false; thread.classList.remove("dragging"); };
  thread.addEventListener("pointerup", end);
  thread.addEventListener("pointercancel", end);
}

let chatTimers = [];
function startMessage(onDone) {
  show("message");
  const { from, table } = CONFIG.message;
  // Level changes: novice + intermediate are told it's an Ottendorf cipher and
  // get the tube map; novice also gets the cipher note on the left.
  const level = window.cardLevel || "expert";
  let text = CONFIG.message.text;
  if (level !== "expert") {
    text = text.replace("you have to figure it out.", "you have to use an Ottendorf cipher.");
  }
  $("cipher-note").hidden = level === "expert"; // novice + intermediate
  $("map-btn").hidden = level === "expert";
  $("map-btn").onclick = () => show("map");
  $("map-back").onclick = () => show("message");
  $("msg-name").textContent = from;
  const avatar = $("msg-avatar");
  if (CONFIG.message.photo) {
    avatar.textContent = "";
    avatar.style.background = `url("${CONFIG.message.photo}") center / cover no-repeat`;
  } else {
    avatar.textContent = from.charAt(0).toUpperCase();
  }
  const thread = $("msg-thread");
  const form = $("msg-form");
  const input = $("msg-text");
  thread.querySelectorAll(".bubble").forEach((b) => b.remove());
  chatTimers.forEach(clearTimeout);
  chatTimers = [];
  input.value = "";

  const { hints, solution } = getHints("word");
  let hintsUsed = 0;
  let stage = "ask";   // "ask" -> "answer" -> "done"
  let busy = true;     // true while Natbutt is "typing"
  let lastNope = -1;

  const scrollDown = () => (thread.scrollTop = thread.scrollHeight);
  const addBubble = (side, content) => {
    const b = document.createElement("div");
    b.className = `bubble ${side}`;
    if (typeof content === "string") b.textContent = content;
    else b.append(content);
    thread.append(b);
    scrollDown();
    if (window.sfx) {
      if (side === "out") window.sfx.sent();          // swoosh
      else if (side === "in") window.sfx.received();  // ding-ding (not for "..." dots)
    }
    return b;
  };
  const tableNode = () => {
    const t = document.createElement("table");
    // novice gets the full column names
    const rows = level === "novice" ? [["Line", "Word", "Letter"], ...table.slice(1)] : table;
    rows.forEach((row, r) => {
      const tr = t.insertRow();
      row.forEach((cell) => {
        const c = document.createElement(r === 0 ? "th" : "td");
        c.textContent = cell;
        tr.append(c);
      });
    });
    return t;
  };
  // Natbutt types "..." then sends each message in turn
  const reply = (messages, then) => {
    busy = true;
    let delay = 0;
    messages.forEach((m) => {
      const typingFor = 700 + Math.min(1300, (typeof m === "string" ? m.length : 60) * 6);
      chatTimers.push(setTimeout(() => {
        const dots = addBubble("in typing", "");
        dots.innerHTML = "<i></i><i></i><i></i>";
        chatTimers.push(setTimeout(() => {
          dots.remove();
          const b = addBubble("in", m);
          if (typeof m !== "string") b.classList.add("table-bubble");
        }, typingFor));
      }, delay));
      delay += typingFor + 350;
    });
    chatTimers.push(setTimeout(() => { busy = false; then && then(); }, delay));
  };

  reply([`${text} ${ASK_OK}`]);

  form.onsubmit = (e) => {
    e.preventDefault();
    const said = input.value.trim();
    if (!said || busy || stage === "done") return;
    input.value = "";
    addBubble("out", said);

    if (stage === "ask") {
      if (!YES.test(said)) return reply([ASK_OK]);
      stage = "answer";
      busy = true;
      // (no sting here any more; window.sfx.suspense() still exists if wanted)
      chatTimers.push(setTimeout(() => reply([tableNode(), ASK_ANSWER]), 600));
      return;
    }

    // stage === "answer"
    if (CONFIG.word.test(said)) {
      stage = "done";
      return reply(["Correct! 🎉 Your phone is waiting for you at Wood Green station."], () => {
        chatTimers.push(setTimeout(onDone, 1800));
      });
    }
    const ASK_SOLUTION = "For the solution type solution";
    if (/^hint$/i.test(said)) {
      if (hintsUsed < hints.length) {
        const h = hints[hintsUsed];
        hintsUsed += 1;
        const left = hints.length - hintsUsed;
        if (left) return reply([`Hint ${hintsUsed}: ${h} (${left} hint${left > 1 ? "s" : ""} left)`]);
        return reply([`Hint ${hintsUsed}: ${h} (no hints left) ${ASK_SOLUTION}`]);
      }
      return reply([`Only solution left. ${ASK_SOLUTION}`]);
    }
    // "solution" only works once every hint has been used
    if (/^solution$/i.test(said) && hintsUsed >= hints.length) {
      return reply([`Fine... it's ${solution}. Type it in.`]);
    }
    // wrong answer: a random "no", then the chart again
    let i;
    do { i = Math.floor(Math.random() * NOPE.length); } while (i === lastNope);
    lastNope = i;
    reply([NOPE[i], tableNode()]);
  };
  setTimeout(() => input.focus(), 50);
}

function shake(el) {
  el.classList.remove("shake");
  void el.offsetWidth; // restart the animation
  el.classList.add("shake");
}

// ===== Video =====
// The last video stays on screen and gets its own Replay button.
function playFinal(key = "final") {
  playVideo(key, null);
  const btn = $("final-replay-btn");
  btn.hidden = false;
  btn.onclick = () => playFinal(key);
  $("bloopers-btn").hidden = false;
  $("bloopers-btn").onclick = () => (bloopersUnlocked ? playBloopers() : showQuiz());
}

// Answer a question to unlock the bloopers (only needed once)
const QUIZ_ANSWER = "Misotoe";
const QUIZ_NOPE = ["Nope! Try again.", "Not that one!", "Wrong! Think harder.", "Nice try. Nope.", "Nuh uh. Try again."];
let bloopersUnlocked = false;
function showQuiz() {
  const v = $("video-slot").querySelector("video");
  if (v) v.pause();
  show("quiz");
  const msg = $("quiz-msg");
  msg.textContent = "";
  document.querySelectorAll(".quiz-opt").forEach((b) => {
    b.classList.remove("wrong", "right");
    b.disabled = false;
    b.onclick = () => {
      if (b.dataset.answer === QUIZ_ANSWER) {
        b.classList.add("right");
        msg.textContent = "Correct! Roll the bloopers! 🎬";
        bloopersUnlocked = true;
        document.querySelectorAll(".quiz-opt").forEach((x) => (x.disabled = true));
        setTimeout(playBloopers, 1200);
      } else {
        b.classList.add("wrong");
        b.disabled = true;
        msg.textContent = QUIZ_NOPE[Math.floor(Math.random() * QUIZ_NOPE.length)];
      }
    };
  });
  $("quiz-back").onclick = () => playFinal();
}

// Bloopers page: replay the bloopers, or go back to the dance (final video)
function playBloopers() {
  playVideo("bloopers", null);
  const btn = $("final-replay-btn");
  btn.hidden = false;
  btn.onclick = playBloopers;
  $("dance-btn").hidden = false;
  $("dance-btn").onclick = () => playFinal();
}

// Numbers falling like snow while a video plays (novice only)
let numSnowTimer = null;
function stopNumberSnow() {
  clearInterval(numSnowTimer);
  numSnowTimer = null;
  const layer = $("num-rain");
  if (layer) layer.innerHTML = "";
}
function startNumberSnow(video, key) {
  stopNumberSnow();
  const parts = CONFIG.numberSnow[key];
  if (!parts || (window.cardLevel || "expert") !== "novice") return;
  const layer = $("num-rain");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  numSnowTimer = setInterval(() => {
    if (video.paused || video.ended) return;
    const now = video.currentTime;
    const part = parts.find(([from, to]) => now >= from && now < to);
    if (!part) return;
    for (let k = 0; k < 2; k++) {        // 2 flakes every 150 ms = lots
      const el = document.createElement("span");
      el.className = "num-flake";
      el.textContent = part[2];
      el.style.left = `${Math.random() * 98}vw`;
      el.style.fontSize = `${1.4 + Math.random() * 2.6}rem`;
      el.style.setProperty("--drift", `${(Math.random() - 0.5) * 12}vw`);
      el.style.setProperty("--spin", `${(Math.random() - 0.5) * 120}deg`);
      el.style.animationDuration = reduce ? "0s" : `${2.5 + Math.random() * 2.5}s`;
      el.addEventListener("animationend", () => el.remove());
      layer.append(el);
    }
  }, 150);
}

// onDone runs once when the video ends. Pass null to stay on the video.
function playVideo(key, onDone) {
  show("video");
  stopNumberSnow();
  $("final-replay-btn").hidden = true;
  $("bloopers-btn").hidden = true;
  $("dance-btn").hidden = true;
  const slot = $("video-slot");
  slot.innerHTML = "";
  slot.classList.remove("paused");
  clearInterval(placeholderTimer);

  let done = false;
  const finish = () => {
    clearInterval(placeholderTimer);
    if (done || !onDone) return;
    done = true;
    onDone();
  };

  const src = CONFIG.videos[key];
  if (src) {
    const video = document.createElement("video");
    video.src = src;
    // No controls: a click/tap pauses or resumes, and that's all.
    video.controls = false;
    video.playsInline = true;
    video.disablePictureInPicture = true;
    video.setAttribute("controlsList", "nodownload nofullscreen noremoteplayback noplaybackrate");
    video.addEventListener("contextmenu", (e) => e.preventDefault()); // no "Show controls" menu
    const syncPaused = () => slot.classList.toggle("paused", video.paused && !video.ended);
    video.addEventListener("click", () => {
      if (video.paused) video.play().catch(() => {});
      else video.pause();
    });
    video.addEventListener("play", syncPaused);
    video.addEventListener("pause", syncPaused);
    video.addEventListener("ended", finish);
    startNumberSnow(video, key);
    // timed sounds (fire when playing past the moment, not when jumping over it)
    const cues = CONFIG.cues[key] || [];
    let cuePrev = 0;
    video.addEventListener("timeupdate", () => {
      const now = video.currentTime;
      if (now - cuePrev > 0 && now - cuePrev < 1.5) {
        cues.forEach(([at, name]) => {
          if (cuePrev < at && now >= at && window.sfx && window.sfx[name]) window.sfx[name]();
        });
      }
      cuePrev = now;
    });
    // video sound starting/stopping turns the train off/on
    ["play", "pause", "ended"].forEach((ev) => video.addEventListener(ev, updateTrain));
    // Slide bar under the video to skip forward or back
    const row = document.createElement("div");
    row.className = "seek-row";
    const bar = document.createElement("input");
    bar.type = "range";
    bar.className = "seek";
    bar.min = 0; bar.max = 1000; bar.value = 0; bar.step = 1;
    bar.setAttribute("aria-label", "Video position");
    const clock = document.createElement("span");
    clock.className = "seek-time";
    const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
    let dragging = false;
    const paint = () => {
      const d = video.duration || 0;
      if (!dragging && d) bar.value = (video.currentTime / d) * 1000;
      bar.style.setProperty("--fill", `${bar.value / 10}%`);
      clock.textContent = `${fmt(video.currentTime)} / ${fmt(d)}`;
    };
    video.addEventListener("timeupdate", paint);
    video.addEventListener("loadedmetadata", paint);
    bar.addEventListener("pointerdown", () => (dragging = true));
    bar.addEventListener("pointerup", () => (dragging = false));
    bar.addEventListener("input", () => {
      if (video.duration) video.currentTime = (bar.value / 1000) * video.duration;
      paint();
    });
    bar.addEventListener("change", () => (dragging = false));
    row.append(bar, clock);
    // Cut away early: the picture moves on, the sound keeps playing
    const cut = CONFIG.cutAt[key];
    if (cut) {
      video.addEventListener("timeupdate", () => {
        if (video.currentTime >= cut) finish();
      });
    }
    slot.append(video, row);
    video.play().catch(syncPaused); // if blocked, show ▶ so they can tap to play
  } else {
    const box = document.createElement("div");
    box.className = "video-placeholder";
    box.innerHTML = `<div class="ph-icon">▶</div>
      <div>Video placeholder: <b>${key}</b></div>
      <div class="ph-count"></div>`;
    slot.append(box);
    const count = box.querySelector(".ph-count");
    let left = CONFIG.placeholderSeconds;
    count.textContent = left;
    placeholderTimer = setInterval(() => {
      left -= 1;
      count.textContent = left > 0 ? left : "▶ done";
      if (left <= 0) finish();
    }, 1000);
  }
}

// "Replay video" on a puzzle page: watch the video before it again,
// then come back to the same puzzle with what was typed kept.
document.querySelectorAll(".rewatch-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const puzzle = btn.dataset.puzzle;
    // the nearest video before this puzzle (skips text pages like "Okay fit change!")
    let p = stepIndex - 1;
    while (p >= 0 && STEPS[p].type !== "video") p -= 1;
    const prev = STEPS[p];
    if (!prev || prev.type !== "video" || prev.key === "howto") return;
    const calmBreak = prev.key === "third"; // clue 3 video stays calm on replays too
    if (calmBreak && window.setChaosLevel) window.setChaosLevel(1);
    if (calmBreak && window.cardMusic) window.cardMusic.play("deck", 0.22);
    playVideo(prev.key, () => {
      if (calmBreak && window.setChaosLevel) window.setChaosLevel(levelFor(stepIndex));
      if (calmBreak && window.cardMusic) {
        if (puzzle === "code") window.cardMusic.play("jingle", 0.35); // back to the calm music
        else window.cardMusic.stop();
      }
      show(puzzle);
    });
  });
});

// ===== Hints: one button that steps Hint 1 -> Hint 2 -> ... -> Solution =====
// Built per level once the level is picked (see window.onLevelChosen).
const hintResets = [];
document.querySelectorAll(".hints").forEach((box) => {
  const puzzle = box.dataset.puzzle;
  const row = document.createElement("div");
  row.className = "hint-row";
  const list = document.createElement("div");
  list.className = "hint-list";
  list.setAttribute("aria-live", "polite");

  const b = document.createElement("button");
  b.type = "button";
  b.className = "hint-btn";
  let shown = 0;
  // steps = hint 1..N, then the solution
  const steps = () => {
    const { hints, solution } = getHints(puzzle);
    const out = hints.map((text, i) => ({ label: `Hint ${i + 1}`, text }));
    if (solution) out.push({ label: "Solution", text: solution });
    return out;
  };
  const label = () => {
    const all = steps();
    b.disabled = shown >= all.length;
    b.textContent = all[Math.min(shown, all.length - 1)]?.label || "Hint";
  };
  b.addEventListener("click", () => {
    const all = steps();
    if (shown >= all.length) return;
    const p = document.createElement("p");
    p.className = "hint-text";
    p.innerHTML = `<b>${all[shown].label}:</b> `;
    const h = all[shown].text;
    if (h && typeof h === "object") {
      // plain text, with only the "loud" word bold + uppercase
      const at = h.loud ? h.text.indexOf(h.loud) : -1;
      if (at < 0) p.append(h.text);
      else {
        // <strong><u> so it's bold + underlined even without the stylesheet
        const loud = document.createElement("strong");
        loud.className = "hint-loud";
        const u = document.createElement("u");
        u.textContent = h.loud.toUpperCase();
        loud.append(u);
        loud.style.cssText = "font-weight:900;text-transform:uppercase;text-decoration:underline;font-style:normal;";
        p.append(h.text.slice(0, at), loud, h.text.slice(at + h.loud.length));
      }
    } else {
      p.append(h);
    }
    list.append(p);
    // if the new hint is off screen, scroll down until all of it shows
    const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => p.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "nearest" }));
    shown += 1;
    label();
  });
  hintResets.push(() => { shown = 0; list.innerHTML = ""; label(); });
  label();

  row.append(b);
  box.append(row, list);
});
// chaos.js calls this when Novice / Intermediate / Expert is tapped
window.onLevelChosen = () => hintResets.forEach((reset) => reset());

// ===== iPhone passcode =====
// The code page gets its own copy of the phone, with the kitten wallpaper.
{
  const copy = sections.phone.querySelector(".phone").cloneNode(true);
  copy.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
  copy.classList.add("kitten-phone");
  copy.querySelector(".lockscreen").remove(); // only the first phone locks
  copy.querySelector(".faceid").remove();
  copy.querySelector(".status-bar span").classList.add("phone-clock");
  // Novice gets a picture of the card's text next to the kitten phone
  const layout = document.createElement("div");
  layout.className = "msg-layout";
  const pic = document.createElement("img");
  pic.id = "clue3-pic";
  pic.className = "clue3-pic";
  pic.src = "clue3-card.jpg";
  pic.alt = "Part of the Christmas card: the paragraphs about Eliana, Nathan, Kim and Darren, each boxed in a color";
  pic.hidden = true;
  layout.append(pic, copy);
  sections.code.prepend(layout);
}

// Locked phone first; it slides open to the passcode screen.
// A tap opens it sooner.
let lockTimer = null;
function showLockScreen() {
  const lock = $("lockscreen");
  const now = new Date();
  lock.querySelector(".ls-time").textContent =
    now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).replace(/\s?[AP]M$/i, "");
  lock.querySelector(".ls-date").textContent =
    now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });
  lock.classList.remove("open");
  lock.hidden = false;
  const open = () => {
    clearTimeout(lockTimer);
    lock.onclick = null;
    lock.classList.add("open");
    showFaceIdFail();
    setTimeout(() => (lock.hidden = true), 600);
  };
  lock.onclick = open;
  clearTimeout(lockTimer);
  lockTimer = setTimeout(open, CONFIG.lockSeconds * 1000);
}

// Face ID scans, shakes "no", then hands over to the passcode keys.
function showFaceIdFail() {
  const f = $("faceid");
  const label = f.querySelector(".faceid-label");
  f.className = "faceid scanning";
  label.textContent = "Face ID";
  f.hidden = false;
  setTimeout(() => {
    f.className = "faceid failed";
    label.textContent = "Face Not Recognized";
    if (navigator.vibrate) navigator.vibrate([60, 60, 60]);
  }, 1300);
  setTimeout(() => f.classList.add("gone"), 2700);
  setTimeout(() => (f.hidden = true), 3100);
}

// page: "phone" or "code". Works on the phone inside that page.
function startPhone(onDone, page = "phone", passcode = CONFIG.passcode) {
  show(page);
  if (page === "phone") {
    showLockScreen();
    const lvl = window.cardLevel || "expert";
    // novice + intermediate get the photos; intermediate's have no labels
    $("photos-btn").hidden = lvl === "expert";
    $("photos-btn-label").textContent = lvl === "intermediate"
      ? "Press only if you have a hard time seeing small things"
      : "See family photos";
    sections.photos.classList.toggle("no-labels", lvl === "intermediate");
    // intermediate's button has no 📸
    $("photos-btn").querySelector(".big-icon").hidden = lvl === "intermediate";
    $("photos-btn").onclick = () => { show("photos"); scrollTo(0, 0); };
    $("photos-back").onclick = () => show("phone");
  }
  const root = sections[page].querySelector(".phone");
  const dots = root.querySelector(".dots");
  const del = root.querySelector(".phone-bottom .text-key:last-child");
  const keypad = root.querySelector(".keypad");
  const len = passcode.length;
  let entered = "";
  let locked = false;

  dots.innerHTML = "";
  for (let i = 0; i < len; i++) dots.append(document.createElement("span"));

  const render = () => {
    [...dots.children].forEach((d, i) => d.classList.toggle("filled", i < entered.length));
    del.textContent = entered.length ? "Delete" : "Cancel";
  };

  const press = (digit) => {
    if (locked || entered.length >= len) return;
    entered += digit;
    render();
    if (entered.length < len) return;
    locked = true;
    setTimeout(() => {
      if (entered === passcode) {
        cleanup();
        onDone();
      } else {
        shake(dots);
        if (navigator.vibrate) navigator.vibrate(200);
        setTimeout(() => { entered = ""; locked = false; render(); }, 450);
      }
    }, 150);
  };

  const onKey = (e) => {
    const btn = e.target.closest(".key");
    if (btn) press(btn.dataset.digit);
  };
  const onDelete = () => {
    if (locked) return;
    entered = entered.slice(0, -1);
    render();
  };
  const onKeyboard = (e) => {
    if (sections[page].hidden) return; // ignore keys while a video replays
    if (/^[0-9]$/.test(e.key)) press(e.key);
    else if (e.key === "Backspace") onDelete();
  };
  const cleanup = () => {
    keypad.removeEventListener("click", onKey);
    del.removeEventListener("click", onDelete);
    document.removeEventListener("keydown", onKeyboard);
  };

  keypad.addEventListener("click", onKey);
  del.addEventListener("click", onDelete);
  document.addEventListener("keydown", onKeyboard);
  render();
}

function updateClock() {
  const now = new Date();
  const time = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).replace(/\s?[AP]M$/i, "");
  $("phone-time").textContent = time;
  document.querySelectorAll(".phone-clock").forEach((el) => (el.textContent = time));
}
updateClock();
setInterval(updateClock, 10000);

// ===== Puzzle page layout: [left extras] [PHONE, dead center] [big buttons + hints] =====
["phone", "message", "code"].forEach((name) => {
  const sec = sections[name];
  const layout = sec.querySelector(".msg-layout");
  if (!layout) return;
  layout.classList.add("puzzle-layout");
  const side = document.createElement("div");
  side.className = "side-right";
  // reminders at the top of the side column
  const tips = ["Don't forget to look at the Christmas card for clues"];
  if (name === "phone" || name === "code") tips.push("The video may have important details, be sure to rewatch");
  const tipBox = document.createElement("div");
  tipBox.className = "side-tips";
  tips.forEach((t) => {
    const p = document.createElement("p");
    p.textContent = `💡 ${t}`;
    tipBox.append(p);
  });
  side.append(tipBox);
  // replay video + "go to another page" buttons, made big
  sec.querySelectorAll(".rewatch-btn, #photos-btn, #map-btn").forEach((btn) => {
    btn.classList.add("side-btn");
    if (btn.id) btn.classList.add("side-btn-go");
    side.append(btn);
  });
  const hints = sec.querySelector(".hints");
  if (hints) side.append(hints);
  layout.append(side);
});

// While a video shows: ← / → skip back / forward 5 seconds.
// Other video keys (space, J/K/L, F, M...) do nothing.
document.addEventListener("keydown", (e) => {
  if (sections.video.hidden) return;
  const video = $("video-slot").querySelector("video");
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    if (!video || !video.duration) return;
    const step = e.key === "ArrowLeft" ? -5 : 5;
    video.currentTime = Math.min(video.duration, Math.max(0, video.currentTime + step));
  } else if (["ArrowUp", "ArrowDown", " ", "k", "j", "l", "f", "m", "Home", "End"].includes(e.key)) {
    e.preventDefault();
  }
}, true);

// ===== Start =====
$("start-btn").addEventListener("click", next);
