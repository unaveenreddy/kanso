/* Kanso — style directions preview */
(function () {
  "use strict";

  var directions = {
    brutal: {
      name: "Neobrutalist",
      kicker: "Style direction 01 · Bold",
      desc: "Chunky borders, hard shadows and loud labels. The board feels like a physical object you want to touch.",
      note: "Big personality. Great for a portfolio piece or a product that wants to stand out."
    },
    clean: {
      name: "Precision",
      kicker: "Style direction 02 · Calm",
      desc: "Neutral surfaces, a single blue accent and quiet depth. Familiar product craft that keeps attention on the work.",
      note: "Quiet and systematic. Closest to Linear, Height and modern SaaS tooling."
    },
    atlassian: {
      name: "Familiar",
      kicker: "Style direction 03 · Enterprise",
      desc: "Dense layouts, lozenges and enterprise blue. Instantly readable to teams coming from Jira or Trello.",
      note: "Zero learning curve. The safest choice for teams that already live in Jira."
    }
  };

  var body = document.body;
  var app = document.getElementById("app");
  var drawer = document.getElementById("drawer");
  var scrim = document.getElementById("scrim");
  var drawerClose = document.getElementById("drawerClose");
  var drawerTitle = document.getElementById("drawerTitle");
  var drawerCol = document.getElementById("drawerCol");
  var drawerLabels = document.getElementById("drawerLabels");

  var styleName = document.getElementById("styleName");
  var styleKicker = document.getElementById("styleKicker");
  var styleDesc = document.getElementById("styleDesc");
  var tokenTitle = document.getElementById("tokenTitle");

  var themeButtons = Array.prototype.slice.call(document.querySelectorAll(".switch-btn"));

  function setTheme(key, updateHash) {
    if (!directions[key]) return;
    var meta = directions[key];

    body.setAttribute("data-theme", key);
    styleName.textContent = meta.name;
    styleKicker.textContent = meta.kicker;
    styleDesc.textContent = meta.desc;
    tokenTitle.textContent = meta.name;
    document.title = "Kanso — " + meta.name + " direction";

    themeButtons.forEach(function (btn) {
      var active = btn.getAttribute("data-set") === key;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
      btn.setAttribute("tabindex", active ? "0" : "-1");
    });

    if (updateHash !== false) {
      if (history.replaceState) history.replaceState(null, "", "#" + key);
      else location.hash = key;
    }
  }

  themeButtons.forEach(function (btn, index) {
    btn.addEventListener("click", function () {
      setTheme(btn.getAttribute("data-set"));
    });
    btn.addEventListener("keydown", function (event) {
      var next = null;
      if (event.key === "ArrowRight") next = (index + 1) % themeButtons.length;
      if (event.key === "ArrowLeft") next = (index - 1 + themeButtons.length) % themeButtons.length;
      if (next === null) return;
      event.preventDefault();
      themeButtons[next].focus();
      setTheme(themeButtons[next].getAttribute("data-set"));
    });
  });

  function openCard(card) {
    var title = card.querySelector(".card-title");
    var labels = card.querySelector(".labels");

    drawerTitle.textContent = title ? title.textContent.trim() : "Untitled card";
    drawerCol.textContent = card.getAttribute("data-col") || "Backlog";
    drawerLabels.innerHTML = labels ? labels.innerHTML : "";

    app.classList.add("is-open");
    drawer.setAttribute("aria-hidden", "false");
    drawer.focus({ preventScroll: true });
  }

  function closeCard() {
    if (!app.classList.contains("is-open")) return;
    app.classList.remove("is-open");
    drawer.setAttribute("aria-hidden", "true");
  }

  Array.prototype.slice.call(document.querySelectorAll(".card")).forEach(function (card) {
    card.addEventListener("click", function () {
      openCard(card);
    });
    card.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openCard(card);
      }
    });
  });

  scrim.addEventListener("click", closeCard);
  drawerClose.addEventListener("click", closeCard);

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      closeCard();
      return;
    }

    var tag = (event.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || event.target.isContentEditable) return;

    if (event.key === "1") setTheme("brutal");
    if (event.key === "2") setTheme("clean");
    if (event.key === "3") setTheme("atlassian");
  });

  var initial = (location.hash || "").replace("#", "");
  setTheme(directions[initial] ? initial : "brutal", false);

  // Deep link for design reviews: ?card=1 opens the first card.
  if (location.search.indexOf("card=1") !== -1) {
    var firstCard = document.querySelector(".card");
    if (firstCard) window.setTimeout(function () { openCard(firstCard); }, 80);
  }
})();
