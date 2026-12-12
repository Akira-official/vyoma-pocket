/**
 * Vyoma Pocket — Screenshot Lightbox Module
 */
window.VyomaLightbox = (function () {
  var modal = null;
  var img = null;
  var currentIndex = 0;
  var currentScreenshots = [];

  function init() {
    modal = document.getElementById("lightbox-modal");
    img = document.getElementById("lightbox-img");
    if (!modal) return;

    var closeBtn = document.getElementById("lightbox-close");
    var prevBtn = document.getElementById("lightbox-prev");
    var nextBtn = document.getElementById("lightbox-next");

    if (closeBtn) closeBtn.addEventListener("click", close);
    if (prevBtn) prevBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      navigate(-1);
    });
    if (nextBtn) nextBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      navigate(1);
    });

    modal.addEventListener("click", function (e) {
      if (e.target === modal || e.target.classList.contains("lightbox-content")) {
        close();
      }
    });

    window.addEventListener("keydown", function (e) {
      if (!modal.classList.contains("is-open")) return;
      if (e.key === "Escape") close();
      if (e.key === "ArrowLeft") navigate(-1);
      if (e.key === "ArrowRight") navigate(1);
    });
  }

  function open(screenshots, index) {
    if (!modal) init();
    if (!screenshots || !screenshots.length) return;
    currentScreenshots = screenshots;
    currentIndex = (index + screenshots.length) % screenshots.length;
    img.src = currentScreenshots[currentIndex];
    modal.classList.add("is-open");
    document.body.style.overflow = "hidden";
  }

  function close() {
    if (modal) modal.classList.remove("is-open");
    document.body.style.overflow = "";
  }

  function navigate(direction) {
    if (!currentScreenshots.length) return;
    currentIndex = (currentIndex + direction + currentScreenshots.length) % currentScreenshots.length;
    img.src = currentScreenshots[currentIndex];
  }

  return {
    init: init,
    open: open,
    close: close
  };
})();
