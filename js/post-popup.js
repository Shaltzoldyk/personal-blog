/* Desktop reading window; mobile uses direct, bookmarkable essay pages. */
(() => {
  if (typeof HTMLDialogElement === "undefined") return;
  const dialog = document.createElement("dialog");
  dialog.id = "sh-post-popup";
  dialog.setAttribute("aria-label", "Essay");
  dialog.innerHTML = '<div class="sh-popup-topbar"><a class="full-page">Open full page</a><button type="button" class="sh-popup-close" aria-label="Close essay">×</button></div><div class="sh-popup-body"></div>';
  document.body.append(dialog);
  const content = dialog.querySelector(".sh-popup-body");
  const close = dialog.querySelector(".sh-popup-close");
  let lastFocus = null, request = null;
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", e => { if (e.target === dialog) {const r=dialog.getBoundingClientRect(); if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();} });
  dialog.addEventListener("close", () => { request?.abort(); content.replaceChildren(); document.body.classList.remove("modal-open"); lastFocus?.focus(); });
  document.addEventListener("click", async e => {
    const a = e.target.closest(".center-posts a[href]");
    if (!a || !matchMedia("(min-width: 901px)").matches || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.defaultPrevented) return;
    const url = new URL(a.href);
    if (url.origin !== location.origin || !url.pathname.includes("/posts/")) return;
    e.preventDefault(); lastFocus = a;
    request?.abort(); request = new AbortController();
    const signal = request.signal;
    dialog.querySelector(".full-page").href = url.href;
    content.innerHTML = '<p style="padding:24px" role="status">Loading…</p>';
    dialog.showModal(); document.body.classList.add("modal-open"); close.focus();
    try {
      const response = await fetch(url.href, {signal});
      if (!response.ok) throw new Error("Unable to load essay");
      const doc = new DOMParser().parseFromString(await response.text(), "text/html");
      const article = doc.querySelector(".post-container");
      if (!article) throw new Error("Missing post");
      article.querySelectorAll("script").forEach(s => s.remove());
      article.querySelectorAll("[src],a[href]").forEach(el=>{for(const attr of ['src','href'])if(el.hasAttribute(attr))el.setAttribute(attr,new URL(el.getAttribute(attr),url).href)});
      if (signal.aborted || !dialog.open) return;
      content.replaceChildren(article);
      dialog.scrollTop=0;
    } catch(err) { if (signal.aborted) return; dialog.close(); location.href=url.href; }
  });
})();
