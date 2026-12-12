/**
 * Vyoma Pocket — Interactive Mascot Engine
 */
window.VyomaMascot = (function () {
  var clickCount = 0;
  var speechTimer = null;

  function initMascot(stageId, speechId) {
    var stage = document.getElementById(stageId);
    var speech = document.getElementById(speechId);
    if (!stage || !speech) return;

    function showQuote() {
      var quotes = (window.VYOMA_CONFIG && window.VYOMA_CONFIG.MASCOT_QUOTES) || [
        "Hey there!",
        "Exploring the pocket?",
        "Small apps, big impact!",
        "Crafted with love",
        "Psst... double click Vyoma Group!"
      ];
      var quote = quotes[Math.floor(Math.random() * quotes.length)];
      speech.textContent = quote;
      speech.classList.add("is-popped");

      clearTimeout(speechTimer);
      speechTimer = setTimeout(function () {
        speech.classList.remove("is-popped");
      }, 3500);
    }

    stage.addEventListener("mouseenter", showQuote);
    stage.addEventListener("click", function (e) {
      clickCount++;
      showQuote();

      // Easter Egg: 3-click streak triggers celebration confetti
      if (clickCount % 3 === 0) {
        var rect = stage.getBoundingClientRect();
        window.ConfettiEngine.fire({
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
          count: 60
        });
        window.showToast("You found Pocket's happy dance", "Three taps never fails.", "zap");
      }
    });

    stage.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); stage.click(); }
    });
  }

  return {
    init: initMascot
  };
})();
