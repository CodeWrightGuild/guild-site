(function () {
  "use strict";
  var host = document.getElementById("community-links");
  if (!host) return;

  var links = Array.isArray(window.CW_COMMUNITY_LINKS) ? window.CW_COMMUNITY_LINKS : [];
  var email = "hello@codewrightguild.com";
  var allowedProtocols = ["https:"];

  function safeUrl(value) {
    if (typeof value !== "string" || !value.trim()) return "";
    try {
      var parsed = new URL(value.trim(), window.location.href);
      return allowedProtocols.indexOf(parsed.protocol) !== -1 ? parsed.href : "";
    } catch (_) { return ""; }
  }

  function createChannel(item) {
    var platform = String(item.platform || "Community").trim();
    var url = safeUrl(item.url);
    var card = document.createElement("a");
    card.className = "community-link";
    card.href = url || ("mailto:" + email + "?subject=" + encodeURIComponent(platform + " invite request"));
    card.setAttribute("aria-label", url ? "Open " + platform : "Request a " + platform + " invite by email");
    if (url) { card.target = "_blank"; card.rel = "noopener noreferrer"; }

    var top = document.createElement("span");
    top.className = "community-link-top";
    var icon = document.createElement("span");
    icon.className = "community-icon";
    icon.textContent = String(item.short || platform.slice(0, 2)).slice(0, 3);
    var arrow = document.createElement("span");
    arrow.className = "community-arrow";
    arrow.textContent = "↗";
    top.appendChild(icon);
    top.appendChild(arrow);

    var bottom = document.createElement("span");
    var title = document.createElement("strong");
    title.textContent = platform;
    var detail = document.createElement("small");
    detail.textContent = url ? String(item.description || ("Join us on " + platform)) : "Request an invite by email";
    bottom.appendChild(title);
    bottom.appendChild(detail);
    card.appendChild(top);
    card.appendChild(bottom);
    return card;
  }

  var emailCard = host.querySelector(".email-link");
  var emailFallback = host.querySelector(".community-link:not(.email-link)");
  var configuredCount = 0;
  links.forEach(function (item) {
    if (!item || !item.platform) return;
    var platform = String(item.platform).toLowerCase();
    var url = safeUrl(item.url);
    /* Discord remains visible as an invite-request contact until its invite URL is configured.
       Other unconfigured channels stay hidden, keeping the section tidy. */
    if (!url && platform !== "discord") return;
    var card = createChannel(item);
    host.insertBefore(card, emailCard || null);
    configuredCount++;
  });
  if (configuredCount === 1) host.classList.add("community-links-single");
  if (emailFallback) emailFallback.remove();
})();
