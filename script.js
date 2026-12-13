/* ==========================================================================
   script.js
   Each class owns one responsibility:
     Clock              - shows the greeting and the current time
     ThemeManager       - keeps the current theme (light/dark) and saves it
     SkillFilter        - keeps the original skill list and the current keyword
     CharacterCounter   - shows how many characters are typed in the notes
     AppointmentRequest - holds one meeting request and checks its rules (no DOM)
     AppointmentForm    - reads the form, asks AppointmentRequest to validate,
                          and shows the result on the page
   ========================================================================== */

/* ---------- Clock ---------- */
class Clock {
  constructor(clockEl, greetingEl) {
    this.clockEl = clockEl;
    this.greetingEl = greetingEl;
  }

  static pad(n) {
    return n < 10 ? "0" + n : String(n);
  }

  static greetingFor(hour) {
    if (hour < 12) return "Good morning!";
    if (hour < 18) return "Good afternoon!";
    return "Good evening!";
  }

  render(now = new Date()) {
    const h = Clock.pad(now.getHours());
    const m = Clock.pad(now.getMinutes());
    const s = Clock.pad(now.getSeconds());
    this.clockEl.textContent = `${h}:${m}:${s}`;
    // Updated every tick, so the greeting changes at 12:00 and 18:00
    // even if the page stays open.
    this.greetingEl.textContent = Clock.greetingFor(now.getHours());
  }

  start() {
    this.render();
    setInterval(() => this.render(), 1000);
  }
}

/* ---------- ThemeManager ---------- */
class ThemeManager {
  constructor(button, storageKey = "theme") {
    this.button = button;
    this.storageKey = storageKey;
    this.theme = "light";
  }

  load() {
    let saved = null;
    try {
      saved = localStorage.getItem(this.storageKey);
    } catch (e) {
      // Storage may be blocked (private mode etc.). Fall back to light.
    }
    // Only accept a known value; anything else becomes "light".
    this.theme = saved === "dark" ? "dark" : "light";
    this.apply();
  }

  toggle() {
    this.theme = this.theme === "dark" ? "light" : "dark";
    this.apply();
    this.save();
  }

  apply() {
    document.body.classList.toggle("dark", this.theme === "dark");
    this.button.textContent = this.theme === "dark" ? "Light mode" : "Dark mode";
  }

  save() {
    try {
      localStorage.setItem(this.storageKey, this.theme);
    } catch (e) {
      // Theme still works for this visit even if it cannot be saved.
    }
  }
}

/* ---------- SkillFilter ---------- */
class SkillFilter {
  // items: every <li> in the skills section, read once from the HTML.
  // A new <li> added to index.html is included without changing this code.
  constructor(input, items, emptyEl) {
    this.input = input;
    this.items = Array.from(items);
    this.emptyEl = emptyEl;
    this.keyword = "";
  }

  apply(keyword) {
    this.keyword = keyword.trim().toLowerCase();
    let visible = 0;

    for (const li of this.items) {
      const match = li.textContent.toLowerCase().includes(this.keyword);
      li.classList.toggle("hidden", !match);
      if (match) visible++;
    }

    if (visible === 0) {
      this.emptyEl.textContent = `No skills match "${keyword.trim()}".`;
      this.emptyEl.classList.remove("hidden");
    } else {
      this.emptyEl.classList.add("hidden");
    }
    return visible;
  }

  clear() {
    this.input.value = "";
    return this.apply("");
  }
}

/* ---------- CharacterCounter ---------- */
class CharacterCounter {
  constructor(textarea, outputEl, max) {
    this.textarea = textarea;
    this.outputEl = outputEl;
    this.max = max;
  }

  update() {
    this.outputEl.textContent = `${this.textarea.value.length} / ${this.max}`;
  }

  reset() {
    this.outputEl.textContent = `0 / ${this.max}`;
  }
}

/* ---------- AppointmentRequest ---------- */
class AppointmentRequest {
  static EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  static MAX_NOTES = 200;

  constructor({ name, email, date, time, topic, topicLabel, method, methodLabel, notes }) {
    this.name = name.trim();
    this.email = email.trim();
    this.date = date;   // "YYYY-MM-DD" from <input type="date">
    this.time = time;   // "HH:MM" from <input type="time">
    this.topic = topic;
    this.topicLabel = topicLabel;
    this.method = method;
    this.methodLabel = methodLabel;
    this.notes = notes;
  }

  // Today's date as "YYYY-MM-DD" in the user's local time zone.
  static localDateString(now) {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  // Rule: the meeting must be on a later day than today.
  // Comparing the two "YYYY-MM-DD" strings avoids the UTC/local time zone bug
  // of new Date("YYYY-MM-DD"), which is read as UTC midnight.
  isFutureDate(now = new Date()) {
    return this.date > AppointmentRequest.localDateString(now);
  }

  // Returns null when every rule passes,
  // otherwise { field, message } for the first rule that fails.
  validate(now = new Date()) {
    if (this.name === "") {
      return { field: "name", message: "Please enter your name." };
    }
    if (!AppointmentRequest.EMAIL_PATTERN.test(this.email)) {
      return { field: "email", message: "Please enter a valid email address." };
    }
    if (this.date === "" || !this.isFutureDate(now)) {
      return { field: "date", message: "Please choose a date after today." };
    }
    if (this.time === "") {
      return { field: "time", message: "Please choose a preferred time." };
    }
    if (this.notes.length > AppointmentRequest.MAX_NOTES) {
      return { field: "notes", message: `Notes can be at most ${AppointmentRequest.MAX_NOTES} characters.` };
    }
    return null;
  }

  summary() {
    return `Thank you, ${this.name}! Your "${this.topicLabel}" meeting ` +
           `(${this.methodLabel}) on ${this.date} at ${this.time} is requested.`;
  }
}

/* ---------- AppointmentForm ---------- */
class AppointmentForm {
  constructor(formEl, messageEl, counter) {
    this.form = formEl;
    this.messageEl = messageEl;
    this.counter = counter;
    this.fields = {
      name: formEl.querySelector("#fullname"),
      email: formEl.querySelector("#user-email"),
      date: formEl.querySelector("#meeting-date"),
      time: formEl.querySelector("#meeting-time"),
      topic: formEl.querySelector("#topic"),
      notes: formEl.querySelector("#notes"),
    };

    this.form.addEventListener("submit", (e) => this.handleSubmit(e));
    this.form.addEventListener("reset", () => this.handleReset());
  }

  // Turns what is on the screen into an AppointmentRequest object.
  readRequest() {
    const select = this.fields.topic;
    const checked = this.form.querySelector('input[name="comm-method"]:checked');
    const methodLabel = this.form.querySelector(`label[for="${checked.id}"]`).textContent;

    return new AppointmentRequest({
      name: this.fields.name.value,
      email: this.fields.email.value,
      date: this.fields.date.value,
      time: this.fields.time.value,
      topic: select.value,
      topicLabel: select.options[select.selectedIndex].text,
      method: checked.value,
      methodLabel: methodLabel,
      notes: this.fields.notes.value,
    });
  }

  handleSubmit(event) {
    event.preventDefault();
    this.clearMessage();

    const request = this.readRequest();
    const error = request.validate();

    if (error) {
      // Rejected: keep every value the user typed, and point at the problem.
      this.showMessage(error.message, "error");
      this.fields[error.field].focus();
      return;
    }

    // Accepted: reset first (this also clears the message and counter),
    // then show the success message.
    this.form.reset();
    this.showMessage(request.summary(), "success");
  }

  handleReset() {
    this.clearMessage();
    this.counter.reset();
  }

  showMessage(text, type) {
    this.messageEl.textContent = text;
    this.messageEl.className = type;
  }

  clearMessage() {
    this.messageEl.textContent = "";
    this.messageEl.className = "";
  }
}

/* ---------- Wiring: create the objects and connect them to the page ---------- */
const clock = new Clock(
  document.getElementById("clock"),
  document.getElementById("greeting")
);
clock.start();

const themeBtn = document.getElementById("theme-btn");
const themeManager = new ThemeManager(themeBtn);
themeManager.load();
themeBtn.addEventListener("click", () => themeManager.toggle());

const filterInput = document.getElementById("skill-filter");
const skillFilter = new SkillFilter(
  filterInput,
  document.querySelectorAll("#skills li"),
  document.getElementById("skill-empty")
);
filterInput.addEventListener("input", () => skillFilter.apply(filterInput.value));

const notes = document.getElementById("notes");
const notesCounter = new CharacterCounter(
  notes,
  document.getElementById("notes-count"),
  AppointmentRequest.MAX_NOTES
);
notes.addEventListener("input", () => notesCounter.update());

const appointmentForm = new AppointmentForm(
  document.querySelector(".styled-form"),
  document.getElementById("form-message"),
  notesCounter
);
