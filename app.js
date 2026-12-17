/* ==========================================================================
 * Willow & Leaf — home page app (index.html only)
 *
 *   1. Header account UI (Sign in / Hi, <name> / Sign out)
 *   2. <dialog> sign-in modal (Google OAuth + email/password, sign in / create)
 *   3. Contact form: stores messages in Supabase when configured,
 *      otherwise falls back to the original demo thank-you message.
 *
 * Loaded after config.js and vendor/supabase.js. Every Supabase access is
 * guarded so the page works with an empty config (demo mode) or if the
 * vendored library fails to load.
 * ========================================================================== */
(function () {
  "use strict";

  /* ---------- Configuration / client ---------- */
  var cfg = window.WILLOW_CONFIG || {};
  var client = null;
  var configured = false;

  if (
    cfg.supabaseUrl &&
    cfg.supabaseKey &&
    window.supabase &&
    typeof window.supabase.createClient === "function"
  ) {
    try {
      client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
      configured = true;
    } catch (err) {
      client = null;
      configured = false;
      if (window.console && console.warn) {
        console.warn("Supabase client could not be created — running in demo mode.", err);
      }
    }
  }

  /* ---------- Element lookups (all optional, all guarded) ---------- */
  var accountWrap = document.getElementById("header-account");
  var signInBtn = document.getElementById("account-signin");
  var accountUser = document.getElementById("account-user");
  var accountFirst = document.getElementById("account-firstname");
  var signOutBtn = document.getElementById("account-signout");

  var dialog = document.getElementById("auth-dialog");
  var dialogClose = document.getElementById("auth-close");
  var authForm = document.getElementById("auth-form");
  var authTitle = document.getElementById("auth-title");
  var authEmail = document.getElementById("auth-email");
  var authPassword = document.getElementById("auth-password");
  var authSubmit = document.getElementById("auth-submit");
  var authStatus = document.getElementById("auth-status");
  var authModeToggle = document.getElementById("auth-mode-toggle");
  var authSwitchText = document.getElementById("auth-switch-text");
  var googleBtn = document.getElementById("google-signin");
  var authDivider = document.getElementById("auth-divider");

  var form = document.getElementById("contact-form");
  var formStatus = document.getElementById("form-status");
  var contactHint = document.getElementById("contact-hint");
  var contactHintEmail = document.getElementById("contact-hint-email");

  /* ---------- Small helpers ---------- */
  function setStatus(el, message, isError) {
    if (!el) return;
    if (!message) {
      el.hidden = true;
      el.textContent = "";
      el.classList.remove("is-error");
      return;
    }
    el.textContent = message;
    el.hidden = false;
    el.classList.toggle("is-error", !!isError);
  }

  function fullNameOf(user) {
    var meta = (user && user.user_metadata) || {};
    var full = String(meta.full_name || meta.name || "").trim();
    if (full) return full;
    return user && user.email ? String(user.email) : "";
  }

  function firstNameOf(user) {
    var full = fullNameOf(user);
    var first = full.split(/\s+/)[0];
    if (first && first.indexOf("@") === -1) return first;
    if (user && user.email) return String(user.email).split("@")[0];
    return "there";
  }

  function friendlyAuthError(err) {
    var msg = ((err && err.message) || "").toLowerCase();
    if (msg.indexOf("invalid login credentials") !== -1) {
      return "That email and password didn't match an account. Try again, or create one below.";
    }
    if (msg.indexOf("already registered") !== -1 || msg.indexOf("already been registered") !== -1) {
      return "An account with that email already exists — try signing in instead.";
    }
    if (msg.indexOf("email not confirmed") !== -1) {
      return "Please confirm your email address first, then sign in.";
    }
    if (msg.indexOf("password should be at least") !== -1 || msg.indexOf("password is too weak") !== -1) {
      return "Please choose a password of at least 6 characters.";
    }
    if (msg.indexOf("rate limit") !== -1 || msg.indexOf("too many") !== -1) {
      return "Too many attempts — please wait a moment and try again.";
    }
    if (msg.indexOf("failed to fetch") !== -1 || msg.indexOf("fetch") !== -1) {
      return "We couldn't reach the server — check your connection and try again.";
    }
    return "Sorry, that didn't work — please try again.";
  }

  function friendlyContactError(err) {
    var msg = ((err && err.message) || "").toLowerCase();
    if (msg.indexOf("failed to fetch") !== -1 || msg.indexOf("fetch") !== -1) {
      return "We couldn't reach the server — check your connection and try again.";
    }
    return "Sorry — we couldn't send your note just now. Please try again in a moment, or email us at hello@willowandleaf.example.";
  }

  /* ---------- Header account UI ---------- */
  var currentUser = null;

  function renderAccount(session) {
    currentUser = (session && session.user) || null;
    if (!accountWrap) return;
    if (!configured) {
      accountWrap.hidden = true;
      return;
    }
    accountWrap.hidden = false;
    var signedIn = !!currentUser;
    if (signInBtn) signInBtn.hidden = signedIn;
    if (accountUser) accountUser.hidden = !signedIn;
    if (signOutBtn) signOutBtn.hidden = !signedIn;
    if (signedIn && accountFirst) accountFirst.textContent = firstNameOf(currentUser);
  }

  /* ---------- Contact form: signed-in hint + prefill ---------- */
  function prefillContact(user, force) {
    if (!form) return;
    var nameInput = form.querySelector("#name");
    var emailInput = form.querySelector("#email");

    if (!user) {
      if (contactHint) contactHint.hidden = true;
      if (contactHintEmail) contactHintEmail.textContent = "";
      return;
    }
    if (contactHint) contactHint.hidden = false;
    if (contactHintEmail) contactHintEmail.textContent = user.email || "";
    var display = fullNameOf(user);
    if (nameInput && (force || !nameInput.value.trim())) nameInput.value = display;
    if (emailInput && (force || !emailInput.value.trim())) emailInput.value = user.email || "";
  }

  var initialSessionHandled = false;

  function handleSession(session) {
    var prevUser = currentUser;
    renderAccount(session);
    var isInitialLoad = !initialSessionHandled;
    initialSessionHandled = true;

    if (currentUser && !prevUser) {
      // Initial page load while already signed in: fill the fields as before
      // (they are empty at load). A mid-session sign-in must never overwrite
      // text the visitor has already typed — only fill fields left empty.
      prefillContact(currentUser, isInitialLoad);
    } else if (!currentUser && prevUser) {
      prefillContact(null, false); // signed out — hide the hint, keep their typing
    }
    // Same user as before (e.g. token refresh): leave the form fields alone.
  }

  /* ---------- Contact form submit ---------- */
  function showContactSuccess() {
    var nameInput = form.querySelector("#name");
    var firstName = (nameInput && nameInput.value.trim().split(/\s+/)[0]) || "friend";
    setStatus(
      formStatus,
      "Thank you, " + firstName + "! Your note is on its way — we'll get back to you within a day.",
      false
    );
    form.reset();
    if (currentUser) prefillContact(currentUser, true);
  }

  function submitContactToSupabase() {
    var nameInput = form.querySelector("#name");
    var emailInput = form.querySelector("#email");
    var phoneInput = form.querySelector("#phone");
    var messageInput = form.querySelector("#message");
    var submitBtn = form.querySelector('button[type="submit"]');

    var payload = {
      name: nameInput.value.trim(),
      email: emailInput.value.trim(),
      phone: (phoneInput && phoneInput.value.trim()) || null,
      message: messageInput.value.trim(),
      user_id: currentUser ? currentUser.id : null,
      user_email: currentUser && currentUser.email ? currentUser.email : null
    };

    if (submitBtn) submitBtn.disabled = true;
    setStatus(formStatus, "Sending…", false);

    // NOTE: never chain .select() on this insert — the anon/authenticated
    // role cannot SELECT messages (RLS), so it would turn a successful
    // insert into an error.
    Promise.resolve(client.from("messages").insert(payload))
      .then(function (result) {
        if (result && result.error) {
          setStatus(formStatus, friendlyContactError(result.error), true);
          return;
        }
        showContactSuccess();
      })
      .catch(function () {
        setStatus(
          formStatus,
          "We couldn't reach the server — check your connection and try again.",
          true
        );
      })
      .then(function () {
        if (submitBtn) submitBtn.disabled = false;
      });
  }

  if (form && formStatus) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();

      // 1. Native validation first.
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      // 2. Honeypot: bots fill the hidden "website" field — pretend success
      //    with no network call at all.
      var honeypot = form.querySelector('input[name="website"]');
      if (honeypot && honeypot.value) {
        showContactSuccess();
        return;
      }

      // 3. Not configured → behave exactly like the original demo.
      if (!configured || !client) {
        showContactSuccess();
        return;
      }

      // 4. Store the message in Supabase.
      submitContactToSupabase();
    });
  }

  /* ---------- Sign-in dialog ---------- */
  var lastTrigger = null;
  var authMode = "signin";

  function setAuthStatus(message, isError) {
    setStatus(authStatus, message, isError);
  }

  function setMode(mode) {
    authMode = mode === "signup" ? "signup" : "signin";
    var signingUp = authMode === "signup";
    if (authTitle) authTitle.textContent = signingUp ? "Create account" : "Sign in";
    if (authSubmit) authSubmit.textContent = signingUp ? "Create account" : "Sign in";
    if (authPassword) {
      authPassword.setAttribute("autocomplete", signingUp ? "new-password" : "current-password");
    }
    if (authSwitchText) {
      authSwitchText.textContent = signingUp ? "Already have an account?" : "New here?";
    }
    if (authModeToggle) {
      authModeToggle.textContent = signingUp ? "Back to sign in" : "Create account";
    }
    setAuthStatus("");
  }

  function openAuthDialog(trigger) {
    if (!dialog) return;
    lastTrigger = trigger || null;
    setMode("signin");
    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
    window.setTimeout(function () {
      if (authEmail) authEmail.focus();
    }, 0);
  }

  function closeAuthDialog() {
    if (!dialog) return;
    if (typeof dialog.close === "function") {
      dialog.close();
    } else {
      dialog.removeAttribute("open");
    }
  }

  if (signInBtn) {
    signInBtn.addEventListener("click", function () {
      openAuthDialog(signInBtn);
    });
  }

  if (dialogClose) dialogClose.addEventListener("click", closeAuthDialog);

  if (dialog) {
    // Click on the backdrop (the <dialog> element itself, outside the inner
    // wrapper) closes it. Esc closes natively.
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) closeAuthDialog();
    });
    // Return focus to whatever opened the dialog.
    dialog.addEventListener("close", function () {
      if (lastTrigger && document.contains(lastTrigger)) lastTrigger.focus();
      lastTrigger = null;
    });
  }

  if (authModeToggle) {
    authModeToggle.addEventListener("click", function () {
      setMode(authMode === "signup" ? "signin" : "signup");
      if (authEmail) authEmail.focus();
    });
  }

  function runAuth() {
    var email = authEmail.value.trim();
    var password = authPassword.value;
    if (authSubmit) authSubmit.disabled = true;
    setAuthStatus("");

    var request;
    if (authMode === "signup") {
      request = client.auth.signUp({ email: email, password: password });
    } else {
      request = client.auth.signInWithPassword({ email: email, password: password });
    }

    Promise.resolve(request)
      .then(function (result) {
        if (result && result.error) {
          setAuthStatus(friendlyAuthError(result.error), true);
          return;
        }
        if (authMode === "signup" && result && result.data && !result.data.session) {
          // Email confirmation is enabled on the project.
          setAuthStatus(
            "Almost there — check your inbox to confirm your email address, then sign in.",
            false
          );
          if (authForm) authForm.reset();
          setMode("signin");
          return;
        }
        closeAuthDialog();
        if (authForm) authForm.reset();
      })
      .catch(function () {
        setAuthStatus("We couldn't reach the server — check your connection and try again.", true);
      })
      .then(function () {
        if (authSubmit) authSubmit.disabled = false;
      });
  }

  if (authForm) {
    authForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!configured || !client) {
        setAuthStatus(
          "Sign-in isn't set up yet — please email us at hello@willowandleaf.example.",
          true
        );
        return;
      }
      if (!authForm.checkValidity()) {
        authForm.reportValidity();
        return;
      }
      runAuth();
    });
  }

  // Google OAuth — rendered only when WILLOW_CONFIG.googleAuth is true.
  if (googleBtn) {
    if (cfg.googleAuth === true && configured) {
      googleBtn.hidden = false;
      if (authDivider) authDivider.hidden = false;
    }
    googleBtn.addEventListener("click", function () {
      if (!configured || !client || googleBtn.disabled) return;
      googleBtn.disabled = true; // block double-clicks while the redirect is in flight
      var redirectTo = window.location.origin + window.location.pathname;
      Promise.resolve(
        client.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: redirectTo }
        })
      ).then(function (result) {
        if (result && result.error) setAuthStatus(friendlyAuthError(result.error), true);
      }).catch(function () {
        setAuthStatus("We couldn't reach the server — check your connection and try again.", true);
      }).then(function () {
        // Success navigates away to Google; on any failure re-enable so the
        // visitor can retry (acts as a finally).
        googleBtn.disabled = false;
      });
    });
  }

  if (signOutBtn) {
    signOutBtn.addEventListener("click", function () {
      if (!configured || !client) return;
      Promise.resolve(client.auth.signOut()).catch(function () {
        /* ignore — local session still cleared on next state change */
      });
    });
  }

  /* ---------- Bootstrap ---------- */
  if (configured && client) {
    Promise.resolve(client.auth.getSession())
      .then(function (result) {
        handleSession(result && result.data ? result.data.session : null);
      })
      .catch(function () {
        handleSession(null);
      });

    client.auth.onAuthStateChange(function (_event, session) {
      handleSession(session);
    });
  } else {
    // Not configured: hide account UI entirely (contact form stays demo).
    renderAccount(null);
  }
})();
