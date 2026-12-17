/* ==========================================================================
 * Willow & Leaf — staff inbox (admin.html)
 *
 *   not configured → "Connect Supabase first" help card
 *   signed out     → sign-in card (Google + email/password, sign in / create)
 *   signed in      → rpc("is_admin"): false → "This account isn't an admin"
 *                    true → dashboard: stats, message list (delete), customers
 *
 * SECURITY: database text is never injected with innerHTML — every node is
 * built with createElement + textContent.
 * ========================================================================== */
(function () {
  "use strict";

  var cfg = window.WILLOW_CONFIG || {};
  var root = document.getElementById("admin-root");
  if (!root) return;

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
        console.warn("Supabase client could not be created.", err);
      }
    }
  }

  /* ---------- Tiny DOM helpers (no innerHTML, ever) ---------- */
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null && text !== "") node.textContent = String(text);
    return node;
  }

  function button(label, className, onClick) {
    var b = el("button", className, label);
    b.type = "button";
    if (onClick) b.addEventListener("click", onClick);
    return b;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function append(parent) {
    for (var i = 1; i < arguments.length; i++) parent.appendChild(arguments[i]);
    return parent;
  }

  function asPromise(value) {
    return Promise.resolve(value);
  }

  function friendlyError(err, fallback) {
    var msg = ((err && err.message) || "").toLowerCase();
    if (msg.indexOf("failed to fetch") !== -1 || msg.indexOf("fetch") !== -1) {
      return "We couldn't reach the server — check your connection and try again.";
    }
    return fallback;
  }

  function formatDateTime(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    try {
      return d.toLocaleString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit"
      });
    } catch (e) {
      return d.toISOString();
    }
  }

  function formatDate(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    try {
      return d.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric"
      });
    } catch (e) {
      return d.toISOString().slice(0, 10);
    }
  }

  /* ---------- Shared: sign out ---------- */
  function signOut() {
    if (!client) return;
    asPromise(client.auth.signOut()).catch(function () {
      /* local state still clears via the auth listener */
    });
  }

  /* ---------- State: not configured ---------- */
  function renderNotConfigured() {
    clear(root);
    var card = el("div", "admin-card");
    append(
      card,
      el("h2", null, "Connect Supabase first"),
      el(
        "p",
        "admin-state",
        "The staff inbox isn't connected to a backend yet. Open config.js, set " +
          "supabaseUrl and supabaseKey for your Supabase project, run supabase/schema.sql " +
          "in the SQL editor, then reload this page. Full steps are in SETUP.md."
      )
    );
    root.appendChild(card);
  }

  /* ---------- State: sign-in card ---------- */
  function renderSignIn() {
    clear(root);

    var card = el("div", "admin-card admin-signin");
    append(
      card,
      el("h2", null, "Sign in"),
      el("p", "admin-state", "Staff accounts only — sign in to open the inbox.")
    );

    var googleBtn = null;
    var divider = null;
    if (cfg.googleAuth === true) {
      googleBtn = button(null, "btn btn-google", function () {
        onGoogleSignIn(googleBtn, setStatus);
      });
      googleBtn.id = "admin-google-signin";
      var g = el("span", "google-g", "G");
      g.setAttribute("aria-hidden", "true");
      append(googleBtn, g, el("span", null, "Continue with Google"));
      divider = el("div", "auth-divider");
      divider.appendChild(el("span", null, "or"));
      append(card, googleBtn, divider);
    }

    var form = el("form", "admin-form");
    form.setAttribute("novalidate", "novalidate");

    var emailField = el("div", "field");
    var emailLabel = el("label", null, "Email");
    emailLabel.setAttribute("for", "admin-email");
    var emailInput = document.createElement("input");
    emailInput.type = "email";
    emailInput.id = "admin-email";
    emailInput.name = "email";
    emailInput.autocomplete = "email";
    emailInput.required = true;
    emailField.appendChild(emailLabel);
    emailField.appendChild(emailInput);

    var passField = el("div", "field");
    var passLabel = el("label", null, "Password");
    passLabel.setAttribute("for", "admin-password");
    var passInput = document.createElement("input");
    passInput.type = "password";
    passInput.id = "admin-password";
    passInput.name = "password";
    passInput.autocomplete = "current-password";
    passInput.minLength = 6;
    passInput.required = true;
    passField.appendChild(passLabel);
    passField.appendChild(passInput);

    var submit = button("Sign in", "btn btn-primary auth-submit");
    var status = el("p", "form-status auth-status");
    status.id = "admin-auth-status";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    status.hidden = true;

    append(form, emailField, passField, submit, status);
    card.appendChild(form);

    var mode = "signin";
    var switchLine = el("p", "auth-switch");
    var switchText = el("span", null, "New here?");
    var switchBtn = button("Create account", "link-button");
    append(switchLine, switchText, switchBtn);
    card.appendChild(switchLine);

    function setStatus(message, isError) {
      if (!message) {
        status.hidden = true;
        status.textContent = "";
        status.classList.remove("is-error");
        return;
      }
      status.textContent = message;
      status.hidden = false;
      status.classList.toggle("is-error", !!isError);
    }

    function setMode(next) {
      mode = next === "signup" ? "signup" : "signin";
      var signingUp = mode === "signup";
      switchText.textContent = signingUp ? "Already have an account?" : "New here?";
      switchBtn.textContent = signingUp ? "Back to sign in" : "Create account";
      passInput.autocomplete = signingUp ? "new-password" : "current-password";
      setStatus("");
    }

    switchBtn.addEventListener("click", function () {
      setMode(mode === "signup" ? "signin" : "signup");
      emailInput.focus();
    });

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      submit.disabled = true;
      setStatus("");

      var request =
        mode === "signup"
          ? client.auth.signUp({ email: emailInput.value.trim(), password: passInput.value })
          : client.auth.signInWithPassword({
              email: emailInput.value.trim(),
              password: passInput.value
            });

      asPromise(request)
        .then(function (result) {
          if (result && result.error) {
            setStatus(friendlyAuthError(result.error), true);
            return;
          }
          if (mode === "signup" && result && result.data && !result.data.session) {
            setStatus(
              "Almost there — check your inbox to confirm your email address, then sign in.",
              false
            );
            form.reset();
            setMode("signin");
            return;
          }
          // Success: the auth listener re-renders as dashboard / denied.
          form.reset();
        })
        .catch(function () {
          setStatus("We couldn't reach the server — check your connection and try again.", true);
        })
        .then(function () {
          submit.disabled = false;
        });
    });

    root.appendChild(card);
    emailInput.focus();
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
    if (msg.indexOf("password should be at least") !== -1) {
      return "Please choose a password of at least 6 characters.";
    }
    if (msg.indexOf("rate limit") !== -1 || msg.indexOf("too many") !== -1) {
      return "Too many attempts — please wait a moment and try again.";
    }
    return "Sorry, that didn't work — please try again.";
  }

  function onGoogleSignIn(btn, setStatus) {
    if (!client || (btn && btn.disabled)) return;
    if (btn) btn.disabled = true; // block double-clicks while the redirect is in flight
    var redirectTo = window.location.origin + window.location.pathname;
    asPromise(
      client.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: redirectTo }
      })
    ).then(function (result) {
      if (result && result.error && setStatus) {
        setStatus(friendlyAuthError(result.error), true);
      }
    }).catch(function () {
      if (setStatus) {
        setStatus("We couldn't reach the server — check your connection and try again.", true);
      }
    }).then(function () {
      // Success navigates away to Google; on any failure re-enable so the
      // visitor can retry (acts as a finally).
      if (btn) btn.disabled = false;
    });
  }

  /* ---------- State: signed in but not an admin ---------- */
  function renderDenied(user) {
    clear(root);
    var card = el("div", "admin-card");
    append(
      card,
      el("h2", null, "This account isn't an admin"),
      el(
        "p",
        "admin-state",
        "Signed in as " +
          ((user && user.email) || "an unknown account") +
          ", but that address isn't on the staff list. Ask the owner to add it to the " +
          "admins table in Supabase (see supabase/schema.sql), or sign out."
      ),
      button("Sign out", "btn btn-outline", signOut)
    );
    root.appendChild(card);
  }

  /* ---------- State: could not check access ---------- */
  function renderAccessError(user) {
    clear(root);
    var card = el("div", "admin-card");
    append(
      card,
      el("h2", null, "We couldn't check your access"),
      el("p", "admin-state", "Something went wrong while verifying this account. Try again."),
      button("Try again", "btn btn-primary", function () {
        checkAdmin(user);
      }),
      button("Sign out", "btn btn-outline", signOut)
    );
    root.appendChild(card);
  }

  /* ---------- Dashboard ---------- */
  var msgList = null;
  var custList = null;
  var msgStatus = null;
  var custStatus = null;
  var statMsgValue = null;
  var statCustValue = null;
  var msgCount = 0;
  var custCount = 0;

  function setStat(valueEl, count) {
    if (valueEl) valueEl.textContent = String(count);
  }

  function renderDashboard(user) {
    clear(root);
    msgList = custList = msgStatus = custStatus = null;
    statMsgValue = statCustValue = null;
    msgCount = custCount = 0;

    /* Top bar: signed-in email, Refresh, Sign out */
    var topbar = el("div", "admin-topbar");
    topbar.appendChild(el("span", "admin-who", (user && user.email) || "Signed in"));
    var actions = el("div", "admin-actions");
    append(
      actions,
      button("Refresh", "btn btn-outline", function () {
        loadLists();
      }),
      button("Sign out", "btn btn-outline", signOut)
    );
    topbar.appendChild(actions);
    root.appendChild(topbar);

    /* Stats */
    var stats = el("div", "admin-stats");

    var statMsg = el("div", "admin-stat");
    statMsgValue = el("span", "admin-stat-value", "—");
    append(statMsg, statMsgValue, el("span", "admin-stat-label", "Messages"));

    var statCust = el("div", "admin-stat");
    statCustValue = el("span", "admin-stat-value", "—");
    append(statCust, statCustValue, el("span", "admin-stat-label", "Customers"));

    append(stats, statMsg, statCust);
    root.appendChild(stats);

    /* Messages section */
    var msgSection = el("section", "admin-section");
    msgSection.appendChild(el("h2", null, "Messages"));
    msgStatus = el("p", "admin-state", "Loading messages…");
    msgStatus.setAttribute("role", "status");
    msgList = el("ul", "admin-list");
    append(msgSection, msgStatus, msgList);
    root.appendChild(msgSection);

    /* Customers section */
    var custSection = el("section", "admin-section");
    custSection.appendChild(el("h2", null, "Customers"));
    custStatus = el("p", "admin-state", "Loading customers…");
    custStatus.setAttribute("role", "status");
    custList = el("ul", "admin-list");
    append(custSection, custStatus, custList);
    root.appendChild(custSection);

    loadLists();
  }

  function showStatus(node, message, isError) {
    if (!node) return;
    node.textContent = message;
    node.hidden = false;
    node.classList.toggle("is-error", !!isError);
    node.setAttribute("role", isError ? "alert" : "status");
  }

  function loadLists() {
    showStatus(msgStatus, "Loading messages…", false);
    showStatus(custStatus, "Loading customers…", false);
    clear(msgList);
    clear(custList);

    var messagesReq = asPromise(
      client.from("messages").select("*").order("created_at", { ascending: false })
    ).then(
      function (r) {
        return { ok: true, r: r };
      },
      function (e) {
        return { ok: false, e: e };
      }
    );
    var customersReq = asPromise(
      client.from("customers").select("*").order("created_at", { ascending: false })
    ).then(
      function (r) {
        return { ok: true, r: r };
      },
      function (e) {
        return { ok: false, e: e };
      }
    );

    Promise.all([messagesReq, customersReq]).then(function (results) {
      renderMessages(results[0]);
      renderCustomers(results[1]);
    });
  }

  function renderMessages(result) {
    if (!result.ok || (result.r && result.r.error)) {
      var err = result.ok ? result.r.error : result.e;
      showStatus(
        msgStatus,
        friendlyError(err, "We couldn't load messages — please try Refresh again."),
        true
      );
      return;
    }
    var rows = (result.r && result.r.data) || [];
    msgCount = rows.length;
    setStat(statMsgValue, msgCount);

    if (rows.length === 0) {
      showStatus(msgStatus, "No messages yet — the inbox is quiet.", false);
      return;
    }
    msgStatus.hidden = true;
    for (var i = 0; i < rows.length; i++) msgList.appendChild(messageCard(rows[i]));
  }

  function renderCustomers(result) {
    if (!result.ok || (result.r && result.r.error)) {
      var err = result.ok ? result.r.error : result.e;
      showStatus(
        custStatus,
        friendlyError(err, "We couldn't load customers — please try Refresh again."),
        true
      );
      return;
    }
    var rows = (result.r && result.r.data) || [];
    custCount = rows.length;
    setStat(statCustValue, custCount);

    if (rows.length === 0) {
      showStatus(custStatus, "No customer accounts yet.", false);
      return;
    }
    custStatus.hidden = true;
    for (var i = 0; i < rows.length; i++) custList.appendChild(customerCard(rows[i]));
  }

  function linkTo(href, text, className) {
    var a = el("a", className || null, text);
    a.href = href;
    return a;
  }

  function messageCard(m) {
    var card = el("li", "admin-card admin-message");

    /* Head: name, Account/Guest badge, timestamp */
    var head = el("div", "admin-card-head");
    head.appendChild(el("strong", "admin-card-name", m.name || "(no name)"));
    var isAccount = !!m.user_email;
    head.appendChild(
      el(
        "span",
        "admin-badge " + (isAccount ? "admin-badge-account" : "admin-badge-guest"),
        isAccount ? "Account" : "Guest"
      )
    );
    var time = el("time", "admin-card-time", formatDateTime(m.created_at));
    if (m.created_at) time.setAttribute("datetime", String(m.created_at));
    head.appendChild(time);
    card.appendChild(head);

    /* Contact links */
    var links = el("div", "admin-card-links");
    if (m.email) links.appendChild(linkTo("mailto:" + m.email, m.email));
    if (m.phone) {
      links.appendChild(linkTo("tel:" + String(m.phone).replace(/[^\d+]/g, ""), m.phone));
    }
    if (links.childNodes.length) card.appendChild(links);

    /* Body — line breaks preserved via CSS white-space: pre-wrap */
    card.appendChild(el("p", "admin-card-body", m.message || ""));

    /* Delete */
    var errorLine = el("p", "admin-card-error");
    errorLine.setAttribute("role", "alert");
    errorLine.hidden = true;

    var del = button("Delete", "btn btn-danger", function () {
      var who = m.name || m.email || "this sender";
      if (!window.confirm("Delete the message from " + who + "? This can't be undone.")) return;
      del.disabled = true;
      errorLine.hidden = true;

      asPromise(client.from("messages").delete().eq("id", m.id)).then(
        function (res) {
          if (res && res.error) {
            del.disabled = false;
            errorLine.textContent = "Couldn't delete — please try again.";
            errorLine.hidden = false;
            return;
          }
          if (card.parentNode) card.parentNode.removeChild(card);
          msgCount = Math.max(0, msgCount - 1);
          setStat(statMsgValue, msgCount);
          if (msgList && msgList.childNodes.length === 0) {
            showStatus(msgStatus, "No messages yet — the inbox is quiet.", false);
          }
        },
        function () {
          del.disabled = false;
          errorLine.textContent = "Couldn't delete — check your connection and try again.";
          errorLine.hidden = false;
        }
      );
    });

    append(card, del, errorLine);
    return card;
  }

  function customerCard(c) {
    var card = el("li", "admin-card admin-customer");

    var head = el("div", "admin-card-head");
    head.appendChild(el("strong", "admin-card-name", c.full_name || "(no name)"));
    var time = el("time", "admin-card-time", "Joined " + formatDate(c.created_at));
    if (c.created_at) time.setAttribute("datetime", String(c.created_at));
    head.appendChild(time);
    card.appendChild(head);

    if (c.email) {
      var links = el("div", "admin-card-links");
      links.appendChild(linkTo("mailto:" + c.email, c.email));
      card.appendChild(links);
    }
    if (c.last_sign_in_at) {
      card.appendChild(
        el("p", "admin-card-meta", "Last sign-in: " + formatDateTime(c.last_sign_in_at))
      );
    }
    return card;
  }

  /* ---------- Access gate ---------- */
  var initialized = false;
  var currentUid = null;

  function checkAdmin(user) {
    clear(root);
    root.appendChild(el("p", "admin-state", "Checking staff access…"));

    asPromise(client.rpc("is_admin")).then(
      function (res) {
        if (!res || res.error) {
          renderAccessError(user);
          return;
        }
        if (!res.data) {
          renderDenied(user);
          return;
        }
        renderDashboard(user);
      },
      function () {
        renderAccessError(user);
      }
    );
  }

  function handleSession(session) {
    var uid = session && session.user ? session.user.id : null;
    if (initialized && uid === currentUid) return; // ignore token refreshes
    initialized = true;
    currentUid = uid;

    if (!uid) {
      renderSignIn();
      return;
    }
    checkAdmin(session.user);
  }

  /* ---------- Bootstrap ---------- */
  if (!configured) {
    renderNotConfigured();
    return;
  }

  root.appendChild(el("p", "admin-state", "Loading…"));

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
})();
