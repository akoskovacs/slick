// Slick's own behaviour in the page, as Metro hooks (`data-live-hook`): the
// server renders, and these only add what a browser has to do itself.
// Kept small and shaped as plain lifecycle objects, so each can be written
// in Kex once Kex compiles to JavaScript.
(function () {
  "use strict";

  const Metro = (window.Metro = window.Metro || {});
  Metro.hooks = Metro.hooks || {};

  // How many suggestions are shown at once.
  const SHOWN = 8;

  // The message box: `@` suggests who to mention — a person, a bot or a
  // team, each with a word on what it is — a `/` at the start of a
  // message suggests a slash command. What it may suggest is the form's
  // `data-mentions` and `data-commands`, JSON the server renders — read on
  // every keystroke, so it is always what the page says now.
  //
  // Arrows move, Enter or Tab takes the suggestion, Escape closes. The
  // list lives on `document.body`: a patch would take it out of the form.
  Metro.hooks.Composer = {
    mounted() {
      this.menu = document.createElement("ul");
      this.menu.className = "completions";
      this.menu.hidden = true;
      this.menu.setAttribute("role", "listbox");
      document.body.appendChild(this.menu);
      this.options = [];
      this.chosen = 0;

      this.onInput = () => this.suggest();
      this.onKey = (key) => this.steer(key);
      this.onLeave = () => setTimeout(() => this.close(), 150);
      this.menu.addEventListener("mousedown", (press) => {
        const item = press.target.closest("li");
        if (!item) return;
        press.preventDefault();
        this.take(Number(item.dataset.index));
      });
      this.attach();
    },

    updated() {
      // The box is the same element after a patch; if not, follow the new one.
      if (this.field !== this.box()) this.attach();
    },

    destroyed() {
      this.detach();
      this.menu.remove();
    },

    box() {
      return this.el.querySelector("textarea");
    },

    attach() {
      this.detach();
      this.field = this.box();
      if (!this.field) return;
      this.field.addEventListener("input", this.onInput);
      this.field.addEventListener("keydown", this.onKey);
      this.field.addEventListener("blur", this.onLeave);
    },

    detach() {
      if (!this.field) return;
      this.field.removeEventListener("input", this.onInput);
      this.field.removeEventListener("keydown", this.onKey);
      this.field.removeEventListener("blur", this.onLeave);
      this.field = null;
    },

    listed(name) {
      try {
        return JSON.parse(this.el.dataset[name] || "[]");
      } catch (broken) {
        return [];
      }
    },

    // What is being typed before the caret, and what it could become.
    suggest() {
      const before = this.field.value.slice(0, this.field.selectionStart);
      const command = before.match(/^\/([a-z0-9-]*)$/);
      const mention = before.match(/(^|\s)@([^@\n]{0,40})$/);
      if (command) {
        const typed = command[1];
        this.offer(
          before.length,
          this.listed("commands")
            .filter((each) => each.name.startsWith(typed))
            .map((each) => ({
              label: "/" + each.name,
              detail: [each.bot && "@" + each.bot, each.description].filter(Boolean).join(" — "),
              insert: each.insert,
            }))
        );
      } else if (mention) {
        const typed = mention[2].toLowerCase();
        this.offer(
          typed.length + 1,
          this.listed("mentions")
            .filter((each) => each.name.toLowerCase().startsWith(typed))
            .map((each) => ({ label: "@" + each.name, detail: each.detail, insert: "@" + each.name + " " }))
        );
      } else {
        this.close();
      }
    },

    // Shows `options`, each replacing the `replacing` characters before the caret.
    offer(replacing, options) {
      this.options = options.slice(0, SHOWN);
      this.replacing = replacing;
      this.chosen = 0;
      if (this.options.length === 0) return this.close();
      this.menu.replaceChildren(
        ...this.options.map((option, index) => {
          const item = document.createElement("li");
          item.dataset.index = String(index);
          item.setAttribute("role", "option");
          const label = document.createElement("strong");
          label.textContent = option.label;
          item.appendChild(label);
          if (option.detail) {
            const detail = document.createElement("span");
            detail.textContent = option.detail;
            item.appendChild(detail);
          }
          return item;
        })
      );
      this.highlight();
      const place = this.field.getBoundingClientRect();
      this.menu.style.left = place.left + "px";
      this.menu.style.bottom = window.innerHeight - place.top + 6 + "px";
      this.menu.style.minWidth = Math.min(place.width, 420) + "px";
      this.menu.hidden = false;
    },

    highlight() {
      Array.from(this.menu.children).forEach((item, index) => {
        item.classList.toggle("chosen", index === this.chosen);
        item.setAttribute("aria-selected", String(index === this.chosen));
      });
    },

    // Keys while the list is open; before Metro's own, so Enter takes a
    // suggestion rather than sending the message.
    steer(key) {
      if (this.menu.hidden) return;
      const moves = { ArrowDown: 1, ArrowUp: -1 };
      if (key.key in moves) {
        this.chosen = (this.chosen + moves[key.key] + this.options.length) % this.options.length;
        this.highlight();
      } else if (key.key === "Enter" || key.key === "Tab") {
        this.take(this.chosen);
      } else if (key.key === "Escape") {
        this.close();
      } else {
        return;
      }
      key.preventDefault();
      key.stopPropagation();
    },

    take(index) {
      const option = this.options[index];
      if (!option) return;
      const end = this.field.selectionStart;
      const start = end - this.replacing;
      this.field.value = this.field.value.slice(0, start) + option.insert + this.field.value.slice(end);
      const caret = start + option.insert.length;
      this.field.setSelectionRange(caret, caret);
      this.field.focus();
      this.close();
      // Like typing: the draft is kept, and others see somebody typing.
      this.field.dispatchEvent(new Event("input", { bubbles: true }));
    },

    close() {
      this.menu.hidden = true;
      this.options = [];
    },
  };

  // A message arriving, sounded: the lists of messages — the pane's and
  // the thread's — keep their element across patches, so a message that
  // appears in one, written by somebody else, has just been received. The
  // list says which conversation or thread it shows (`data-room`); a new
  // one — a conversation opened, a thread opened — is where listening
  // starts, not a message, even when the one before was empty. A browser
  // lets a page make sound only after its person has touched it; the
  // promise `play` returns says no, and is let go.
  let chime = null;

  Metro.hooks.Chime = {
    mounted() {
      this.room = this.el.dataset.room;
      this.seen = new Set(this.read());
    },

    updated() {
      const present = this.read();
      const fresh = present.filter((id) => !this.seen.has(id));
      const moved = this.el.dataset.room !== this.room;
      this.room = this.el.dataset.room;
      this.seen = new Set(present);
      if (moved || fresh.length === 0) return;
      const arrived = fresh.some((id) => {
        const said = document.getElementById(id);
        return said && !said.classList.contains("own");
      });
      if (arrived) this.ring();
    },

    read() {
      return Array.from(this.el.querySelectorAll("article.message")).map((each) => each.id);
    },

    ring() {
      chime = chime || new Audio("/notification.mp3");
      chime.currentTime = 0;
      chime.play().catch(() => {});
    },
  };

  // A team's channels in the sidebar, folded away or not: kept by this
  // browser, and open unless it was closed. The server never says which, so
  // a patch leaves it as it is.
  Metro.hooks.Fold = {
    mounted() {
      const kept = "slick:" + this.el.id;
      this.el.open = localStorage.getItem(kept) !== "closed";
      this.el.addEventListener("toggle", () => {
        if (this.el.open) localStorage.removeItem(kept);
        else localStorage.setItem(kept, "closed");
      });
    },
  };

  // An answer changed folds its question away again. Whether a <details> is
  // open is the person's, so a patch would leave it open.
  document.addEventListener("click", (click) => {
    const option = click.target.closest && click.target.closest(".asking-form.answered .option");
    if (option) option.closest("details").open = false;
  });

  // The finder: arrows move through what was found and Enter goes there.
  // Enter pressed before the server has answered what was typed waits for
  // that answer, so it never opens something found for fewer letters.
  Metro.hooks.Finder = {
    mounted() {
      this.chosen = 0;
      this.waiting = false;
      this.sought = this.answered();
      this.el.addEventListener("keydown", (key) => this.steer(key));
      this.highlight();
    },

    updated() {
      if (this.answered() !== this.sought) this.chosen = 0;
      this.sought = this.answered();
      this.highlight();
      if (this.waiting && this.current()) {
        this.waiting = false;
        this.go();
      }
    },

    answered() {
      return this.el.querySelector(".hits").dataset.sought;
    },

    // Whether what is listed is for what is typed.
    current() {
      return this.answered() === this.el.querySelector("input").value.trim();
    },

    hits() {
      return Array.from(this.el.querySelectorAll(".hit"));
    },

    highlight() {
      const hits = this.hits();
      this.chosen = Math.max(0, Math.min(this.chosen, hits.length - 1));
      hits.forEach((hit, index) => hit.classList.toggle("chosen", index === this.chosen));
      if (hits[this.chosen]) hits[this.chosen].scrollIntoView({ block: "nearest" });
    },

    go() {
      const hit = this.hits()[this.chosen];
      if (hit) hit.click();
    },

    steer(key) {
      if (key.isComposing || key.target.nodeName !== "INPUT") return;
      const moves = { ArrowDown: 1, ArrowUp: -1 };
      if (key.key in moves) {
        const count = this.hits().length;
        if (count > 0) this.chosen = (this.chosen + moves[key.key] + count) % count;
        this.highlight();
      } else if (key.key === "Enter") {
        if (this.current()) this.go();
        else {
          this.waiting = true;
          key.target.form.requestSubmit();
        }
      } else {
        this.waiting = false;
        return;
      }
      key.preventDefault();
    },
  };

  // Ctrl+K, or ⌘K, opens the finder from anywhere there is one.
  document.addEventListener("keydown", (key) => {
    if (key.key.toLowerCase() !== "k" || !(key.ctrlKey || key.metaKey) || key.shiftKey || key.altKey) return;
    if (!document.querySelector("button.search") || document.querySelector(".backdrop")) return;
    key.preventDefault();
    Metro.send({ event: "dialog-open", dialog: "finder" });
  });

  // The picture viewer: a click on a picture (`data-picture`, its name)
  // opens it over the page, and the others of the same messages or files are
  // the ones before and after it. The wheel, a pinch, + and - zoom, a drag
  // moves what is zoomed, and a double click goes between fitting and close
  // up. A click that asks for a new tab still gets one.
  //
  // It is a <dialog> on `document.body`, so no patch takes it away and the
  // browser keeps the focus in it.
  const CLOSEST = 10;
  const CLOSE_UP = 2.5;
  // How far a pointer may wander, in pixels, and still have clicked; and how
  // far a finger goes to turn to the next picture.
  const STEADY = 5;
  const SWIPE = 60;

  const viewer = {
    build() {
      this.dialog = document.createElement("dialog");
      this.dialog.className = "viewer";
      this.dialog.tabIndex = -1;
      this.dialog.setAttribute("aria-label", "Picture");
      this.dialog.innerHTML = `
        <header>
          <p class="viewer-about"><strong></strong><span></span></p>
          <button type="button" data-does="out" title="Zoom out (-)">−</button>
          <button type="button" data-does="fit" title="Fit to the window (0)"></button>
          <button type="button" data-does="in" title="Zoom in (+)">+</button>
          <a target="_blank" rel="noopener" title="Open the file in a new tab">Open</a>
          <button type="button" data-does="close" title="Close (Esc)">✕</button>
        </header>
        <div class="viewer-stage"><img alt="" draggable="false"><p hidden>This picture could not be shown.</p></div>
        <button type="button" class="viewer-turn" data-does="previous" title="Previous (←)">‹</button>
        <button type="button" class="viewer-turn" data-does="next" title="Next (→)">›</button>`;
      const find = (what) => this.dialog.querySelector(what);
      this.stage = find(".viewer-stage");
      this.image = find("img");
      this.broken = find(".viewer-stage p");
      this.level = find("[data-does=fit]");
      this.fingers = new Map();
      this.dialog.addEventListener("click", (click) => {
        const button = click.target.closest("[data-does]");
        if (button) this.act(button.dataset.does);
      });
      this.dialog.addEventListener("keydown", (key) => this.steer(key));
      this.dialog.addEventListener("close", () => this.closed());
      this.image.addEventListener("load", () => this.ready(false));
      this.image.addEventListener("error", () => this.ready(true));
      this.stage.addEventListener("wheel", (wheel) => this.wheel(wheel), { passive: false });
      this.stage.addEventListener("dblclick", (click) => {
        // The stage holds the pointer, so it is what the click names.
        if (this.pressed.on === this.image) this.zoom(this.scale > 1 ? 1 : CLOSE_UP, click.clientX, click.clientY);
      });
      this.stage.addEventListener("pointerdown", (press) => this.press(press));
      this.stage.addEventListener("pointermove", (move) => this.move(move));
      this.stage.addEventListener("pointerup", (lift) => this.lift(lift, true));
      this.stage.addEventListener("pointercancel", (lift) => this.lift(lift, false));
      window.addEventListener("resize", () => this.place());
      document.body.appendChild(this.dialog);
    },

    open(link) {
      if (!this.dialog) this.build();
      const among = link.closest(".messages, .files") || link.parentElement;
      const links = Array.from(among.querySelectorAll("a[data-picture]"));
      this.pictures = links.map((each) => ({ address: each.href, name: each.dataset.picture, about: each.dataset.about }));
      this.dialog.showModal();
      this.dialog.focus();
      this.show(links.indexOf(link));
    },

    show(index) {
      const picture = this.pictures[index];
      if (!picture) return;
      this.index = index;
      const count = this.pictures.length;
      this.dialog.querySelector("strong").textContent = picture.name;
      this.dialog.querySelector(".viewer-about span").textContent = count > 1 ? `${picture.about} · ${index + 1} of ${count}` : picture.about;
      this.dialog.querySelector("a").href = picture.address;
      this.turn("previous", index > 0);
      this.turn("next", index < count - 1);
      this.fingers.clear();
      this.scale = 1;
      this.left = 0;
      this.top = 0;
      this.broken.hidden = true;
      this.image.classList.add("coming");
      this.image.alt = picture.name;
      this.image.src = picture.address;
    },

    // A button that is switched off while it has the focus takes the keys
    // with it: the dialog has them then.
    turn(which, possible) {
      const button = this.dialog.querySelector(`[data-does=${which}]`);
      if (!possible && document.activeElement === button) this.dialog.focus();
      button.disabled = !possible;
      button.hidden = this.pictures.length < 2;
    },

    ready(broken) {
      if (!this.dialog.open) return;
      this.broken.hidden = !broken;
      this.image.classList.toggle("coming", broken);
      this.place();
      // The next one is fetched ahead, so that it is there at once.
      const next = this.pictures[this.index + 1];
      if (next) new Image().src = next.address;
    },

    closed() {
      this.fingers.clear();
      this.image.removeAttribute("src");
    },

    act(what) {
      if (what === "close") this.dialog.close();
      else if (what === "previous") this.show(this.index - 1);
      else if (what === "next") this.show(this.index + 1);
      else if (what === "fit") this.zoom(1);
      else this.zoom(this.scale * (what === "in" ? 1.5 : 1 / 1.5));
    },

    // No key gets past it to the chat behind; the browser closes it on Escape.
    steer(key) {
      key.stopPropagation();
      if (key.ctrlKey || key.metaKey || key.altKey) return;
      const does = { ArrowLeft: "previous", ArrowRight: "next", "+": "in", "=": "in", "-": "out", 0: "fit" }[key.key];
      if (!does) return;
      key.preventDefault();
      this.act(does);
    },

    wheel(wheel) {
      wheel.preventDefault();
      const by = wheel.deltaY * (wheel.deltaMode === 1 ? 16 : 1);
      // A pinch on a touchpad comes as a wheel with Ctrl, in smaller steps.
      this.zoom(this.scale * Math.exp(-by * (wheel.ctrlKey ? 0.01 : 0.002)), wheel.clientX, wheel.clientY);
    },

    // Zooms, keeping what is at a point of the window where it is: the
    // middle, when no point is given.
    zoom(scale, x, y) {
      const next = Math.min(CLOSEST, Math.max(1, scale));
      const { across, down } = this.fromMiddle(x, y);
      const grown = next / this.scale;
      this.left = across - (across - this.left) * grown;
      this.top = down - (down - this.top) * grown;
      this.scale = next;
      this.place();
    },

    fromMiddle(x, y) {
      if (x === undefined) return { across: 0, down: 0 };
      const stage = this.stage.getBoundingClientRect();
      return { across: x - stage.left - stage.width / 2, down: y - stage.top - stage.height / 2 };
    },

    // Puts the picture where it belongs, never further than its own edge.
    place() {
      const { clientWidth: wide, clientHeight: high, naturalWidth: whole } = this.image;
      const across = Math.max(0, (wide * this.scale - this.stage.clientWidth) / 2);
      const down = Math.max(0, (high * this.scale - this.stage.clientHeight) / 2);
      this.left = Math.min(across, Math.max(-across, this.left));
      this.top = Math.min(down, Math.max(-down, this.top));
      this.image.style.transform = `translate(${this.left}px, ${this.top}px) scale(${this.scale})`;
      this.stage.classList.toggle("zoomed", this.scale > 1);
      this.level.textContent = whole ? `${Math.round((wide * this.scale * 100) / whole)}%` : "Fit";
    },

    press(press) {
      if (press.button !== 0) return;
      this.stage.setPointerCapture(press.pointerId);
      this.fingers.set(press.pointerId, { x: press.clientX, y: press.clientY });
      if (this.fingers.size === 1) this.pressed = { x: press.clientX, y: press.clientY, on: press.target, steady: true };
      else this.pressed.steady = false;
    },

    move(move) {
      const was = this.fingers.get(move.pointerId);
      if (!was) return;
      const now = { x: move.clientX, y: move.clientY };
      if (Math.hypot(now.x - this.pressed.x, now.y - this.pressed.y) > STEADY) this.pressed.steady = false;
      const other = Array.from(this.fingers.entries()).find(([id]) => id !== move.pointerId);
      this.fingers.set(move.pointerId, now);
      if (other) {
        const [, held] = other;
        const before = Math.hypot(was.x - held.x, was.y - held.y);
        const after = Math.hypot(now.x - held.x, now.y - held.y);
        if (before > 0) this.zoom((this.scale * after) / before, (now.x + held.x) / 2, (now.y + held.y) / 2);
      } else if (this.scale > 1) {
        this.left += now.x - was.x;
        this.top += now.y - was.y;
        this.place();
        this.pressed.moved = true;
      }
    },

    // A click beside the picture closes it, and a swipe over one that is not
    // zoomed turns to the next.
    lift(lift, meant) {
      if (!this.fingers.delete(lift.pointerId) || this.fingers.size > 0 || !meant) return;
      const across = lift.clientX - this.pressed.x;
      const down = lift.clientY - this.pressed.y;
      if (this.pressed.steady) {
        if (this.pressed.on !== this.image) this.dialog.close();
      } else if (lift.pointerType === "touch" && this.scale === 1 && !this.pressed.moved && Math.abs(across) > SWIPE && Math.abs(across) > 2 * Math.abs(down)) {
        this.act(across > 0 ? "previous" : "next");
      }
    },
  };

  document.addEventListener("click", (click) => {
    const link = click.target.closest && click.target.closest("a[data-picture]");
    if (!link || click.button !== 0 || click.ctrlKey || click.metaKey || click.shiftKey || click.altKey) return;
    click.preventDefault();
    viewer.open(link);
  });

  // A form sent as soon as a choice in it changes, as Slack saves a
  // role the moment it is picked: its submit button stays for the
  // keyboard, out of sight.
  Metro.hooks.Instant = {
    mounted() {
      this.el.addEventListener("change", () => this.el.requestSubmit());
    },
  };

  // An invitation, ready to be sent: the server knows the link's path
  // (`data-path`) and not the address people reach it at, so that is put
  // before it here, after every patch. Copy takes the whole message.
  Metro.hooks.Invitation = {
    mounted() {
      this.show();
      this.el.addEventListener("click", (click) => {
        if (click.target.closest("[data-copy]")) this.copy(click.target);
      });
    },

    updated() {
      this.show();
    },

    show() {
      const field = this.el.querySelector("textarea");
      if (!field) return;
      const { path, message } = this.el.dataset;
      const written = message.replace(path, location.origin + path);
      if (field.value !== written) field.value = written;
    },

    // Over plain HTTP a page has no `navigator.clipboard`.
    async copy(button) {
      const field = this.el.querySelector("textarea");
      try {
        await navigator.clipboard.writeText(field.value);
        button.textContent = "Copied";
      } catch (refused) {
        field.focus();
        field.select();
        button.textContent = document.execCommand("copy") ? "Copied" : "Press Ctrl+C";
      }
    },
  };

  // A moment, `data-at` milliseconds since 1970, shown in the viewer's own
  // time: the time of day (`data-shows="clock"`, "14:51") or the day with
  // it ("day", "2026-10-21 14:51"). The server writes it in UTC, which a
  // patch may put back: it is shown again after every one.
  Metro.hooks.Moment = {
    mounted() {
      this.show();
    },

    updated() {
      this.show();
    },

    show() {
      const at = Number(this.el.dataset.at);
      if (!at) return;
      const moment = new Date(at);
      const two = (number) => String(number).padStart(2, "0");
      const clock = `${two(moment.getHours())}:${two(moment.getMinutes())}`;
      const day = `${moment.getFullYear()}-${two(moment.getMonth() + 1)}-${two(moment.getDate())}`;
      const shown = this.el.dataset.shows === "day" ? `${day} ${clock}` : clock;
      if (this.el.textContent !== shown) this.el.textContent = shown;
      this.el.setAttribute("datetime", moment.toISOString());
    },
  };
})();
