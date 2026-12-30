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
