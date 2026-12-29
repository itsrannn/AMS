const id = () => document.documentElement.lang === "id";
function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}
function panel(title: string) {
  const dialog = element("dialog");
  dialog.className = "ams-panel";
  dialog.setAttribute("aria-label", title);
  const head = element("header"),
    close = element("button", "×");
  close.type = "button";
  close.ariaLabel = id() ? "Tutup" : "Close";
  close.onclick = () => dialog.close();
  head.append(element("strong", title), close);
  dialog.append(head);
  document.body.append(dialog);
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  dialog.addEventListener("click", (e) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      dialog.close();
  });
  window.addEventListener("hashchange", () => dialog.close(), {
    once: true,
    signal: untilClosed(dialog),
  });
  return dialog;
}
function untilClosed(d: HTMLDialogElement) {
  const ac = new AbortController();
  d.addEventListener("close", () => ac.abort(), { once: true });
  return ac.signal;
}
function question(message: string, input: boolean) {
  return new Promise<string | null>((resolve) => {
    const d = panel(
      input
        ? id()
          ? "Masukkan detail"
          : "Enter details"
        : id()
          ? "Konfirmasi"
          : "Confirm action",
    );
    const form = element("form"),
      field = element("input"),
      back = element("button", id() ? "Batal" : "Cancel"),
      ok = element("button", id() ? "Lanjutkan" : "Continue");
    const footer = element("footer");
    back.type = "button";
    back.onclick = () => d.close();
    ok.className = "ams-ok";
    ok.type = "submit";
    form.append(element("p", message));
    if (input) {
      field.ariaLabel = message;
      field.autocomplete = "off";
      form.append(field);
      field.oninput = () => {
        ok.disabled = !field.value.trim();
      };
      ok.disabled = true;
    }
    footer.append(back, ok);
    form.append(footer);
    d.append(form);
    form.onsubmit = (e) => {
      e.preventDefault();
      if (!ok.disabled) d.close("yes");
    };
    d.addEventListener(
      "close",
      () => resolve(d.returnValue === "yes" ? field.value : null),
      { once: true },
    );
    d.showModal();
    (input ? field : back).focus();
  });
}
export const askConfirm = async (message: string) =>
  (await question(message, false)) !== null;
export const askText = (message: string) => question(message, true);

function picker(s: HTMLSelectElement, initial = "") {
  if (
    !s.isConnected ||
    s.matches(":disabled") ||
    s.multiple ||
    s.size > 1 ||
    document.querySelector(".ams-picker[open]")
  )
    return;
  const title =
    s.getAttribute("aria-label") ||
    s.labels?.[0]?.firstChild?.textContent?.trim().slice(0, 70) ||
    (id() ? "Pilih opsi" : "Select option");
  const d = panel(title);
  d.classList.add("ams-picker");
  const items = Array.from(s.options).filter(
    (o) => !o.hidden && !o.disabled && !o.closest("optgroup[disabled]"),
  );
  const search = element("input"),
    list = element("div"),
    hint = element("small");
  search.type = "search";
  search.setAttribute("role","combobox");
  search.setAttribute("aria-expanded","true");
  search.setAttribute("aria-controls","ams-listbox");
  list.id="ams-listbox";
  search.placeholder = id()
    ? "Cari kode atau nama…"
    : "Search by code or name…";
  search.ariaLabel = search.placeholder;
  search.autocomplete = "off";
  search.value = initial;
  list.className = "ams-options";
  list.role = "listbox";
  list.ariaLabel = title;
  hint.role = "status";
  const searchable = items.length > 6 || !!initial || s.name === "source";
  if (searchable) d.append(search, hint);
  d.append(list);
  let found = items,
    cursor = 0;
  function choose(o: HTMLOptionElement) {
    d.close();
    if (
      !s.isConnected ||
      s.matches(":disabled") ||
      o.index < 0 ||
      s.options[o.index] !== o ||
      o.disabled
    )
      return;
    s.focus({ preventScroll: true });
    if (s.selectedIndex === o.index) return;
    s.selectedIndex = o.index;
    s.dispatchEvent(new Event("input", { bubbles: true }));
    s.dispatchEvent(new Event("change", { bubbles: true }));
  }
  function paint() {
    list.replaceChildren();
    search.removeAttribute("aria-activedescendant");
    const start = Math.floor(cursor / 80) * 80;
    if (start > 0) {
      const back = element("button", id() ? "Sebelumnya" : "Previous results");
      back.type = "button";
      back.onclick = () => {
        cursor = start - 80;
        paint();
        list.scrollTop = 0;
      };
      list.append(back);
    }
    for (const [offset, o] of found.slice(start, start + 80).entries()) {
      const b = element("button", o.label || "—");
      b.type = "button";
      b.role = "option";
      b.id = "ams-opt-" + o.index;
      b.tabIndex = -1;
      b.setAttribute("aria-selected", String(o.selected));
      if (offset + start === cursor) {
        b.className = "ams-current";
        search.setAttribute("aria-activedescendant", b.id);
      }
      b.onclick = () => choose(o);
      list.append(b);
    }
    if (!found.length)
      list.append(element("p", id() ? "Tidak ada hasil" : "No matches"));
    if (found.length > 80) {
      const more = element("button", id() ? "Berikutnya" : "Next results");
      more.type = "button";
      more.disabled = start + 80 >= found.length;
      more.onclick = () => {
        cursor = start + 80;
        paint();
        list.scrollTop = 0;
      };
      list.append(more);
    }
  }
  function filter() {
    const q = search.value.trim().toLowerCase().split(/\s+/);
    found = items.filter((o) =>
      q.every((word) => o.label.toLowerCase().includes(word)),
    );
    cursor = search.value
      ? 0
      : Math.max(
          0,
          found.findIndex((o) => o.selected),
        );
    hint.textContent = found.length + (id() ? " hasil" : " results");
    paint();
    list.querySelector(".ams-current")?.scrollIntoView({ block: "nearest" });
  }
  search.oninput = filter;
  d.onkeydown = (e) => {
    if (e.isComposing) return;
    if (e.key === "Enter" && e.target === search) {
      e.preventDefault();
      if (found[cursor]) choose(found[cursor]);
      return;
    }
    if (!["ArrowDown", "ArrowUp"].includes(e.key) || !found.length) return;
    e.preventDefault();
    cursor =
      (cursor + (e.key === "ArrowDown" ? 1 : -1) + found.length) % found.length;
    paint();
    const active = list.querySelector<HTMLElement>(".ams-current");
    if (searchable) search.focus();
    else active?.focus();
    active?.scrollIntoView({ block: "nearest" });
  };
  d.showModal();
  filter();
  if (searchable) search.focus();
  else list.querySelector<HTMLElement>(".ams-current")?.focus();
}
export function installControls() {
  const target = (e: Event) =>
    e.target instanceof HTMLSelectElement &&
    !e.target.multiple &&
    e.target.size <= 1
      ? e.target
      : null;
  document.addEventListener(
    "mousedown",
    (e) => {
      if (target(e) && e.button === 0) e.preventDefault();
    },
    true,
  );
  document.addEventListener("click", (e) => {
    const s = target(e);
    if (s && !e.defaultPrevented) {
      e.preventDefault();
      picker(s);
    }
  });
  document.addEventListener(
    "keydown",
    (e) => {
      const s = target(e);
      if (!s || e.ctrlKey || e.metaKey) return;
      if (
        ["Enter", " ", "ArrowDown", "ArrowUp", "F4"].includes(e.key) ||
        e.key.length === 1
      ) {
        e.preventDefault();
        picker(s, e.key.length === 1 ? e.key.trim() : "");
      }
    },
    true,
  );
  document.addEventListener(
    "invalid",
    (e) => {
      const f = e.target;
      if (!(
        f instanceof HTMLInputElement ||
        f instanceof HTMLSelectElement ||
        f instanceof HTMLTextAreaElement
      ))
        return;
      e.preventDefault();
      if (f.form?.querySelector(":invalid") !== f) return;
      f.focus();
      const msg = element("div", f.validationMessage);
      msg.className = "ams-validation";
      msg.role = "alert";
      document.querySelector(".ams-validation")?.remove();
      f.insertAdjacentElement("afterend", msg);
      const clear = () => msg.remove();
      f.addEventListener("input", clear, { once: true });
      f.addEventListener("change", clear, { once: true });
      setTimeout(clear, 6000);
    },
    true,
  );
}
