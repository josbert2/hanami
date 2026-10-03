// Picker: replaces a native <select>'s OS menu with a glass popover (icon, label, description, check).
// The <select> stays the source of truth: reading .value, setting .value and its "change" event keep working,
// so the rest of the app doesn't know the difference. Options can carry extra detail through `describe`.

const CHEVRON = '<svg viewBox="0 0 24 24" width="12" height="12"><path d="m6 9 6 6 6-6"></path></svg>';
const CHECK = '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M5 12.5 10 17 19 7"></path></svg>';
const MENU_GAP = 8;
const VIEWPORT_MARGIN = 12;

const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

let openPicker = null;

/**
 * @param {HTMLSelectElement} select
 * @param {{ title?: string, align?: "start" | "end", describe?: (value: string) => { icon?: string, description?: string, meter?: number } }} [options]
 */
export const enhanceSelect = (select, { title, describe = () => ({}), align = "start" } = {}) => {
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "picker-trigger";
  trigger.setAttribute("aria-haspopup", "listbox");
  trigger.setAttribute("aria-expanded", "false");
  const label = select.closest("label")?.querySelector(".visually-hidden")?.textContent ?? title ?? "";
  if (label) trigger.setAttribute("aria-label", label);
  select.hidden = true;
  select.tabIndex = -1;
  select.insertAdjacentElement("afterend", trigger);

  const menu = document.createElement("div");
  menu.className = "picker-menu";
  menu.setAttribute("role", "listbox");
  menu.hidden = true;
  // A modal <dialog> sits in the top layer, so its menus must live inside it to show above it.
  const host = () => select.closest("dialog") ?? document.body;

  const sync = () => {
    const option = select.selectedOptions[0];
    const detail = option ? describe(option.value) : {};
    trigger.innerHTML = `${detail.icon ? `<span class="picker-icon">${detail.icon}</span>` : ""}<span class="picker-label">${escapeHtml(option?.textContent ?? "")}</span>${CHEVRON}`;
  };

  // Setting .value from code (switching workspace) must refresh the label too.
  const valueDescriptor = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
  Object.defineProperty(select, "value", {
    configurable: true,
    get() {
      return valueDescriptor.get.call(this);
    },
    set(value) {
      valueDescriptor.set.call(this, value);
      sync();
    },
  });
  new MutationObserver(sync).observe(select, { childList: true, subtree: true, attributes: true });

  const renderMenu = () => {
    menu.innerHTML =
      '<span class="picker-glide" aria-hidden="true"></span>' +
      (title ? `<div class="picker-title">${escapeHtml(title)}</div>` : "") +
      [...select.options]
        .map((option) => {
          const detail = describe(option.value);
          const showIcon = detail.icon && detail.menuIcon !== false;
          const isSelected = option.value === select.value;
          return `<button type="button" class="picker-option" role="option" data-value="${escapeHtml(option.value)}" aria-selected="${isSelected}">
            ${showIcon ? `<span class="picker-icon">${detail.icon}</span>` : ""}
            <span class="picker-text">
              <span class="picker-option-label">${escapeHtml(option.textContent)}</span>
              ${detail.description ? `<span class="picker-description">${escapeHtml(detail.description)}</span>` : ""}
            </span>
            ${detail.meter ? `<span class="picker-meter" aria-hidden="true">${[1, 2, 3, 4, 5].map((step) => `<i class="${step <= detail.meter ? "on" : ""}"></i>`).join("")}</span>` : ""}
            <span class="picker-check">${isSelected ? CHECK : ""}</span>
          </button>`;
        })
        .join("");
  };

  // Opens below the trigger when it fits, otherwise above (the composer lives at the bottom of the window).
  const place = () => {
    const container = host();
    const triggerRect = trigger.getBoundingClientRect();
    const containerRect = container === document.body ? { left: 0, top: 0 } : container.getBoundingClientRect();
    const offsetLeft = container === document.body ? window.scrollX : -container.clientLeft + container.scrollLeft;
    const offsetTop = container === document.body ? window.scrollY : -container.clientTop + container.scrollTop;
    // Measure at the container's origin: near an edge an absolute box shrinks, wraps its text and grows taller.
    menu.style.left = "0px";
    menu.style.top = "0px";
    const menuWidth = menu.offsetWidth;
    const menuHeight = menu.offsetHeight;
    const bounds = container === document.body ? { left: 0, right: window.innerWidth } : container.getBoundingClientRect();
    const fitsBelow = triggerRect.bottom + MENU_GAP + menuHeight <= window.innerHeight - VIEWPORT_MARGIN;
    const top = fitsBelow ? triggerRect.bottom + MENU_GAP : triggerRect.top - MENU_GAP - menuHeight;
    const preferredLeft = align === "end" ? triggerRect.right - menuWidth : triggerRect.left;
    const left = Math.max(bounds.left + VIEWPORT_MARGIN, Math.min(preferredLeft, bounds.right - VIEWPORT_MARGIN - menuWidth));
    menu.style.left = `${left - containerRect.left + offsetLeft}px`;
    menu.style.top = `${top - containerRect.top + offsetTop}px`;
    menu.dataset.side = fitsBelow ? "bottom" : "top";
  };

  const focusOption = (index) => {
    const options = [...menu.querySelectorAll(".picker-option")];
    options[(index + options.length) % options.length]?.focus({ preventScroll: true });
  };

  const close = ({ returnFocus = false } = {}) => {
    if (menu.hidden) return;
    menu.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    if (openPicker?.close === close) openPicker = null;
    if (returnFocus) trigger.focus();
  };

  const open = () => {
    openPicker?.close();
    renderMenu();
    host().append(menu);
    menu.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    place();
    openPicker = { close, menu, trigger };
    const selectedIndex = [...select.options].findIndex((option) => option.value === select.value);
    focusOption(Math.max(0, selectedIndex));
  };

  const choose = (value) => {
    if (value !== select.value) {
      select.value = value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
    close({ returnFocus: true });
  };

  trigger.addEventListener("click", () => (menu.hidden ? open() : close()));
  trigger.addEventListener("keydown", (event) => {
    if (["ArrowDown", "ArrowUp"].includes(event.key) && menu.hidden) {
      event.preventDefault();
      open();
    }
  });
  // One highlight glides to the hovered or focused row (beUI's gliding pill).
  const glideTo = (option) => {
    const glide = menu.querySelector(".picker-glide");
    if (!glide || !option) return;
    glide.style.top = `${option.offsetTop}px`;
    glide.style.height = `${option.offsetHeight}px`;
    glide.style.opacity = "1";
  };
  menu.addEventListener("mouseover", (event) => glideTo(event.target.closest(".picker-option")));
  menu.addEventListener("focusin", (event) => glideTo(event.target.closest(".picker-option")));
  menu.addEventListener("mouseleave", () => glideTo(menu.querySelector(".picker-option:focus") ?? menu.querySelector('[aria-selected="true"]')));
  menu.addEventListener("click", (event) => {
    const option = event.target.closest(".picker-option");
    if (option) choose(option.dataset.value);
  });
  menu.addEventListener("keydown", (event) => {
    const options = [...menu.querySelectorAll(".picker-option")];
    const current = options.indexOf(document.activeElement);
    if (event.key === "ArrowDown") focusOption(current + 1);
    else if (event.key === "ArrowUp") focusOption(current - 1);
    else if (event.key === "Home") focusOption(0);
    else if (event.key === "End") focusOption(options.length - 1);
    else if (event.key === "Escape") close({ returnFocus: true });
    else if (event.key === "Tab") close();
    else return;
    event.preventDefault();
    // Escape inside a <dialog> would also close the dialog.
    event.stopPropagation();
  });

  sync();
  return { sync, close };
};

document.addEventListener("pointerdown", (event) => {
  if (!openPicker) return;
  if (openPicker.menu.contains(event.target) || openPicker.trigger.contains(event.target)) return;
  openPicker.close();
});
window.addEventListener("resize", () => openPicker?.close());
document.addEventListener("scroll", (event) => {
  if (openPicker && !openPicker.menu.contains(event.target)) openPicker.close();
}, true);
