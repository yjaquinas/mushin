(function () {
  "use strict";

  var memoSelector = '[data-entry-dialog] textarea[name="memo"]';

  function revealFocusedMemo() {
    var memo = document.activeElement;
    if (!memo?.matches(memoSelector) || !window.matchMedia("(max-width: 639px)").matches) return;
    memo.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  function syncViewport() {
    var viewport = window.visualViewport;
    var style = document.documentElement.style;
    var height = (viewport?.height || window.innerHeight) + "px";
    if (style.getPropertyValue("--entry-viewport") !== height) {
      style.setProperty("--entry-viewport", height);
      requestAnimationFrame(revealFocusedMemo);
    }
    style.setProperty("--entry-viewport-top", (viewport?.offsetTop || 0) + "px");
  }

  window.visualViewport?.addEventListener("resize", syncViewport);
  window.visualViewport?.addEventListener("scroll", syncViewport);
  window.addEventListener("resize", syncViewport);
  document.addEventListener("focusin", function (event) {
    if (event.target.matches(memoSelector)) requestAnimationFrame(revealFocusedMemo);
  });
  document.body.addEventListener("dialog:open", function (event) {
    if (event.target.querySelector("[data-entry-dialog]")) syncViewport();
  });
  syncViewport();
})();
