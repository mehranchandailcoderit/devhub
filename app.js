/* DevHub — app logic (localStorage demo backend) */
(function () {
  "use strict";

  var DB_KEY = "devhub_db";
  var SESSION_KEY = "devhub_session";

  var DB = {
    users: [],
    projects: [],
    likes: [],
    nextUserId: 1,
    nextProjectId: 1
  };

  function loadDB() {
    try {
      var raw = localStorage.getItem(DB_KEY);
      if (raw) DB = JSON.parse(raw);
    } catch (e) { /* corrupted storage -> start fresh */ }
    if (!DB.users) DB.users = [];
    if (!DB.projects) DB.projects = [];
    if (!DB.likes) DB.likes = [];
    if (!DB.nextUserId) DB.nextUserId = 1;
    if (!DB.nextProjectId) DB.nextProjectId = 1;
  }

  function saveDB() {
    localStorage.setItem(DB_KEY, JSON.stringify(DB));
  }

  function getSession() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY)); }
    catch (e) { return null; }
  }

  function setSession(user) {
    if (user) localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    else localStorage.removeItem(SESSION_KEY);
  }

  function currentUser() { return getSession(); }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (m) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m];
    });
  }

  /* ---------- helpers ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function timeAgo(iso) {
    var diff = Date.now() - new Date(iso).getTime();
    var mins = Math.floor(diff / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return mins + "m ago";
    var hrs = Math.floor(mins / 60);
    if (hrs < 24) return hrs + "h ago";
    var days = Math.floor(hrs / 24);
    if (days < 7) return days + "d ago";
    return new Date(iso).toLocaleDateString();
  }

  function userById(id) {
    for (var i = 0; i < DB.users.length; i++) {
      if (DB.users[i].id === id) return DB.users[i];
    }
    return null;
  }

  function userLikes(projectId, userId) {
    for (var i = 0; i < DB.likes.length; i++) {
      if (DB.likes[i].project_id === projectId && DB.likes[i].user_id === userId) return true;
    }
    return false;
  }

  function likeCount(projectId) {
    var c = 0;
    for (var i = 0; i < DB.likes.length; i++) {
      if (DB.likes[i].project_id === projectId) c++;
    }
    return c;
  }

  function tagsList(tags) {
    return (tags || "").split(",").map(function (t) { return t.trim(); }).filter(Boolean).slice(0, 4);
  }

  /* ---------- avatar ---------- */
  function avatarFor(name) {
    return (name || "?").trim().charAt(0).toUpperCase();
  }

  /* ---------- toasts / messages ---------- */
  function showMsg(el, text, ok) {
    if (!el) return;
    el.textContent = text;
    el.className = "msg " + (ok ? "ok" : "err");
    if (ok) {
      setTimeout(function () { if (el.parentNode) el.textContent = ""; }, 3500);
    }
  }

  function toast(text) {
    var t = document.createElement("div");
    t.className = "toast";
    t.textContent = text;
    document.body.appendChild(t);
    setTimeout(function () { t.classList.add("show"); }, 10);
    setTimeout(function () { t.classList.remove("show"); setTimeout(function () { t.remove(); }, 300); }, 2400);
  }

  /* ---------- auth ---------- */
  function initAuth() {
    var tabs = $all("[data-tab]");
    var loginForm = $("#loginForm");
    var signupForm = $("#signupForm");

    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        var active = tab.getAttribute("data-tab");
        tabs.forEach(function (t) { t.classList.toggle("active", t === tab); });
        if (loginForm) loginForm.classList.toggle("hidden", active !== "login");
        if (signupForm) signupForm.classList.toggle("hidden", active !== "signup");
      });
    });

    if (signupForm) {
      signupForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var msg = $("#authMsg");
        var name = ($("#suName") || {}).value;
        var email = ($("#suEmail") || {}).value;
        var pass = ($("#suPass") || {}).value;
        if (!name || !email || !pass || pass.length < 6) {
          return showMsg(msg, "All fields required — password min 6 chars.");
        }
        email = email.trim().toLowerCase();
        for (var i = 0; i < DB.users.length; i++) {
          if (DB.users[i].email === email) return showMsg(msg, "An account with this email already exists.");
        }
        var user = { id: DB.nextUserId++, name: name.trim(), email: email, bio: "", avatar: "" };
        DB.users.push(user);
        saveDB();
        setSession(user);
        window.location.href = "index.html";
      });
    }

    if (loginForm) {
      loginForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var msg = $("#authMsg");
        var email = ($("#loginEmail") || {}).value;
        var pass = ($("#loginPass") || {}).value;
        email = (email || "").trim().toLowerCase();
        for (var i = 0; i < DB.users.length; i++) {
          if (DB.users[i].email === email && DB.users[i].password === pass) {
            setSession({ id: DB.users[i].id, name: DB.users[i].name, email: DB.users[i].email });
            window.location.href = "index.html";
            return;
          }
        }
        showMsg(msg, "Invalid email or password.");
      });
    }
  }

  /* ---------- feed rendering ---------- */
  function projectCard(p) {
    var author = userById(p.user_id);
    var authorName = author ? author.name : "Unknown";
    var liked = currentUser() && userLikes(p.id, currentUser().id);
    var tags = tagsList(p.tags).map(function (t) { return '<span class="tag">' + esc(t) + "</span>"; }).join("");
    var thumbs = p.thumb || "";
    var img = thumbs ? '<div class="cover" style="background-image:url(\'' + esc(thumbs).replace(/'/g, "%27") + '\')"></div>'
                     : '<div class="cover cover-grad"></div>';
    return (
      '<article class="card project" data-id="' + p.id + '">' +
        img +
        '<div class="p-body">' +
          '<h3 class="p-title">' + esc(p.title) + "</h3>" +
          '<p class="p-desc">' + esc(p.description) + "</p>" +
          (tags ? '<div class="p-tags">' + tags + "</div>" : "") +
          '<div class="p-foot">' +
            '<span class="p-author"><span class="ava">' + esc(avatarFor(authorName)) + "</span>" + esc(authorName) + "</span>" +
            '<span class="p-actions">' +
              '<a class="btn btn-ghost btn-sm" href="' + esc(p.link) + '" target="_blank" rel="noopener">Open</a>' +
              '<button class="like ' + (liked ? "liked" : "") + '" data-like="' + p.id + '" aria-label="Like">' +
                '<span class="like-heart">♥</span>' +
                '<span class="like-count">' + likeCount(p.id) + "</span>" +
              "</button>" +
            "</span>" +
          "</div>" +
          '<span class="p-time">' + timeAgo(p.created_at) + "</span>" +
        "</div>" +
      "</article>"
    );
  }

  function renderFeed(list, container) {
    var feed = container || $("#feed");
    if (!feed) return;
    if (!list.length) {
      feed.innerHTML = '<div class="empty">' +
        '<div class="empty-icon">🛠️</div>' +
        "<p>No projects yet.</p>" +
        '<a class="btn btn-primary" href="create.html">Share the first one</a>' +
        "</div>";
      return;
    }
    feed.innerHTML = list.map(projectCard).join("");
    bindLikeButtons(feed);
  }

  function bindLikeButtons(root) {
    $all("[data-like]", root).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var user = currentUser();
        if (!user) {
          toast("Please login to like projects");
          setTimeout(function () { window.location.href = "login.html"; }, 700);
          return;
        }
        var pid = parseInt(btn.getAttribute("data-like"), 10);
        var idx = -1;
        for (var i = 0; i < DB.likes.length; i++) {
          if (DB.likes[i].project_id === pid && DB.likes[i].user_id === user.id) { idx = i; break; }
        }
        if (idx >= 0) {
          DB.likes.splice(idx, 1);
          btn.classList.remove("liked");
        } else {
          DB.likes.push({ user_id: user.id, project_id: pid });
          btn.classList.add("liked");
        }
        saveDB();
        var count = btn.querySelector(".like-count");
        if (count) count.textContent = likeCount(pid);
      });
    });
  }

  function initFeed() {
    var search = $("#searchInput");
    var feed = $("#feed");
    function apply(search) {
      var list = DB.projects.slice().sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); });
      if (search && search.trim()) {
        var q = search.trim().toLowerCase();
        list = list.filter(function (p) {
          return (p.title || "").toLowerCase().indexOf(q) >= 0 ||
                 (p.description || "").toLowerCase().indexOf(q) >= 0 ||
                 (p.tags || "").toLowerCase().indexOf(q) >= 0;
        });
      }
      renderFeed(list, feed);
    }
    apply("");
    if (search) {
      search.addEventListener("input", function () { apply(search.value); });
    }
  }

  /* ---------- create ---------- */
  function initCreate() {
    var form = $("#createForm");
    if (!form) return;
    var msg = $("#createMsg");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var user = currentUser();
      if (!user) {
        showMsg(msg, "Please login first.");
        setTimeout(function () { window.location.href = "login.html"; }, 900);
        return;
      }
      var title = ($("#pTitle") || {}).value;
      var desc = ($("#pDesc") || {}).value;
      var link = ($("#pLink") || {}).value;
      var img = ($("#pImage") || {}).value;
      var tags = ($("#pTags") || {}).value;
      if (!title || !link) return showMsg(msg, "Title and link are required.");

      var project = {
        id: DB.nextProjectId++,
        user_id: user.id,
        title: title.trim(),
        description: (desc || "").trim(),
        link: link.trim(),
        thumb: (img || "").trim(),
        tags: (tags || "").trim(),
        created_at: new Date().toISOString()
      };
      DB.projects.push(project);
      saveDB();
      toast("Project published!");
      form.reset();
      showMsg(msg, "Project published successfully.", true);
      setTimeout(function () { window.location.href = "index.html"; }, 900);
    });
  }

  /* ---------- topbar auth state ---------- */
  function initTopbar() {
    var user = currentUser();
    var loginBtn = $("#loginBtn");
    var profileBtn = $("#profileBtn");
    if (!loginBtn && !profileBtn) return;
    if (user) {
      if (loginBtn) loginBtn.classList.add("hidden");
      if (profileBtn) {
        profileBtn.classList.remove("hidden");
        profileBtn.textContent = avatarFor(user.name);
      }
    } else {
      if (profileBtn) profileBtn.classList.add("hidden");
    }
  }

  function boot() {
    loadDB();
    initTopbar();
    initAuth();
    initFeed();
    initCreate();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
