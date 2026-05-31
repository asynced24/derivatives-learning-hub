/* ==========================================================================
   quiz.js — content-agnostic quiz + flashcard engine.
   DLH.quiz.mount(containerId, questions)   questions: [{q, options:[...], answer:Number, explain}]
   DLH.quiz.mountFlashcards(containerId, cards)   cards: [{front, back}]
   Quiz scores are saved to DLH.store via DLH.currentModuleId.
   ========================================================================== */
window.DLH = window.DLH || {};
DLH.quiz = {};

DLH.quiz.mount = function (containerId, questions) {
  var host = document.getElementById(containerId);
  if (!host) return;

  var html = '<div class="dlh-quiz"><h3>✅ Quick self-check</h3>' +
    '<p class="dlh-muted" style="margin-top:0">Answer all ' + questions.length +
    ', then check. You can retake it.</p>';

  questions.forEach(function (item, qi) {
    html += '<div class="dlh-q" data-qi="' + qi + '"><div class="qtext">' +
      (qi + 1) + '. ' + item.q + '</div>';
    item.options.forEach(function (opt, oi) {
      html += '<label class="dlh-opt" data-oi="' + oi + '">' +
        '<input type="radio" name="' + containerId + '-q' + qi + '" value="' + oi + '">' +
        '<span>' + opt + '</span></label>';
    });
    html += '<div class="dlh-explain">' + item.explain + '</div></div>';
  });

  html += '<div class="dlh-quiz-foot">' +
    '<button class="dlh-btn primary" id="' + containerId + '-check">Check answers</button>' +
    '<button class="dlh-btn ghost" id="' + containerId + '-reset" style="display:none">Try again</button>' +
    '<span class="dlh-score" id="' + containerId + '-score"></span>' +
    '</div></div>';

  host.innerHTML = html;

  var checkBtn = document.getElementById(containerId + "-check");
  var resetBtn = document.getElementById(containerId + "-reset");
  var scoreEl = document.getElementById(containerId + "-score");

  checkBtn.addEventListener("click", function () {
    var correct = 0;
    questions.forEach(function (item, qi) {
      var qEl = host.querySelector('.dlh-q[data-qi="' + qi + '"]');
      var chosen = qEl.querySelector('input:checked');
      // clear prior marks
      qEl.querySelectorAll('.dlh-opt').forEach(function (o) { o.classList.remove('correct', 'wrong'); });
      // mark the correct option always
      var correctOpt = qEl.querySelector('.dlh-opt[data-oi="' + item.answer + '"]');
      if (correctOpt) correctOpt.classList.add('correct');
      if (chosen) {
        var oi = parseInt(chosen.value, 10);
        if (oi === item.answer) { correct++; }
        else {
          var wrongOpt = qEl.querySelector('.dlh-opt[data-oi="' + oi + '"]');
          if (wrongOpt) wrongOpt.classList.add('wrong');
        }
      }
      qEl.querySelector('.dlh-explain').classList.add('show');
    });

    var pct = Math.round((correct / questions.length) * 100);
    scoreEl.textContent = "Score: " + correct + " / " + questions.length + "  (" + pct + "%)";
    scoreEl.className = "dlh-score " + (pct >= 70 ? "pass" : "fail");
    resetBtn.style.display = "inline-block";

    if (DLH.currentModuleId && DLH.store) {
      DLH.store.setQuizScore(DLH.currentModuleId, pct);
    }
  });

  resetBtn.addEventListener("click", function () {
    host.querySelectorAll('input[type=radio]').forEach(function (r) { r.checked = false; });
    host.querySelectorAll('.dlh-opt').forEach(function (o) { o.classList.remove('correct', 'wrong'); });
    host.querySelectorAll('.dlh-explain').forEach(function (e) { e.classList.remove('show'); });
    scoreEl.textContent = "";
    resetBtn.style.display = "none";
  });
};

DLH.quiz.mountFlashcards = function (containerId, cards) {
  var host = document.getElementById(containerId);
  if (!host) return;
  var i = 0;

  host.innerHTML =
    '<div class="dlh-flash-wrap"><h3 style="margin-top:0">🃏 Flashcards</h3>' +
    '<p class="dlh-muted" style="margin-top:0">Click a card to flip. Use the arrows to move through the deck.</p>' +
    '<div class="dlh-flashcard" id="' + containerId + '-card" tabindex="0" role="button" aria-label="Flashcard, click to flip">' +
      '<div class="dlh-flash-inner">' +
        '<div class="dlh-flash-face dlh-flash-front"><span id="' + containerId + '-front"></span><span class="hint">click to flip</span></div>' +
        '<div class="dlh-flash-face dlh-flash-back"><span id="' + containerId + '-back"></span><span class="hint">click to flip back</span></div>' +
      '</div>' +
    '</div>' +
    '<div class="dlh-flash-controls">' +
      '<button class="dlh-btn" id="' + containerId + '-prev">← Prev</button>' +
      '<span class="dlh-muted" id="' + containerId + '-count"></span>' +
      '<button class="dlh-btn" id="' + containerId + '-next">Next →</button>' +
    '</div></div>';

  var card = document.getElementById(containerId + "-card");
  var front = document.getElementById(containerId + "-front");
  var back = document.getElementById(containerId + "-back");
  var count = document.getElementById(containerId + "-count");

  function render() {
    card.classList.remove("flipped");
    front.textContent = cards[i].front;
    back.textContent = cards[i].back;
    count.textContent = (i + 1) + " / " + cards.length;
  }
  function flip() { card.classList.toggle("flipped"); }
  function go(d) { i = (i + d + cards.length) % cards.length; render(); }

  card.addEventListener("click", flip);
  card.addEventListener("keydown", function (e) {
    if (e.key === " " || e.key === "Enter") { e.preventDefault(); flip(); }
    if (e.key === "ArrowRight") go(1);
    if (e.key === "ArrowLeft") go(-1);
  });
  document.getElementById(containerId + "-prev").addEventListener("click", function () { go(-1); });
  document.getElementById(containerId + "-next").addEventListener("click", function () { go(1); });
  render();
};
