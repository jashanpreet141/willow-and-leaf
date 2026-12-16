(function () {
  "use strict";

  /* ----- Mobile nav toggle ----- */
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");

  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close main menu" : "Open main menu");
    });

    // Close the menu after choosing a link (mobile).
    nav.addEventListener("click", function (event) {
      if (event.target.closest("a") && nav.classList.contains("is-open")) {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.setAttribute("aria-label", "Open main menu");
      }
    });

    // Close on Escape and return focus to the toggle.
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && nav.classList.contains("is-open")) {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.setAttribute("aria-label", "Open main menu");
        toggle.focus();
      }
    });
  }

  /* ----- Contact form (demo success message) ----- */
  var form = document.getElementById("contact-form");
  var status = document.getElementById("form-status");

  if (form && status) {
    form.addEventListener("submit", function (event) {
      event.preventDefault(); // Demo only — nothing is sent.

      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      var nameInput = form.querySelector("#name");
      var firstName = (nameInput && nameInput.value.trim().split(/\s+/)[0]) || "friend";

      status.textContent =
        "Thank you, " + firstName + "! Your note is on its way — we'll get back to you within a day.";
      status.hidden = false;
      form.reset();
    });
  }
})();
