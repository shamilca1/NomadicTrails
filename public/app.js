const $ = (s) => document.querySelector(s);
const main = $("main");
const page = location.pathname.slice(1) || "home";
document.body.className = page;
document.title =
  {
    home: "Nomadic Trails",
    treks: "Treks",
    booking: "Book your slot",
    admin: "Admin",
  }[page] + (page === "home" ? "" : " | Nomadic Trails");
const escapeText = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const byId = (list, id) => list.find((item) => item.id === Number(id));
const dateRange = (s, year = false) => {
  const format = (date, options) =>
    new Date(date).toLocaleDateString("en-GB", {
      timeZone: "UTC",
      day: "numeric",
      ...options,
    });
  const sameMonth = s.start.slice(0, 7) === s.end.slice(0, 7);
  const cross = s.start.slice(0, 4) !== s.end.slice(0, 4);
  return (
    (s.start === s.end
      ? ""
      : format(s.start, {
          month: sameMonth ? undefined : "long",
          year: cross ? "numeric" : undefined,
        }) + "-") +
    format(s.end, {
      month: "long",
      year: year || cross ? "numeric" : undefined,
    })
  );
};
async function api(action, data) {
  const response = await fetch(
    "/api/" + action,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : {},
  );
  const result = await response.json();
  if (!response.ok) throw Error(result.error);
  return result;
}
const message = '<output role="alert"></output>';
const input = (name, label, type = "text", attr = "") =>
  `<label>${label}<input required name="${name}" type="${type}" ${attr}></label>`;
const options = (list) =>
  list
    .map((t) => `<option value="${t.id}">${escapeText(t.name)}</option>`)
    .join("");
const link = (t, s) => "/booking?trek=" + t.id + "&slot=" + s.id;

function listing({ treks, closed }) {
  main.innerHTML =
    (closed ? "<p>Bookings are currently closed.</p>" : "") +
    treks
      .map((t) => {
        const first = t.slots.find((s) => s.active);
        return `<article><div><div class="title"><h2>${escapeText(t.name)}</h2>
    ${first ? '<a class="button" href="' + link(t, first) + '">Book your slot</a>' : "<button disabled>Book your slot</button>"}</div>
    <p>${escapeText(t.description)}</p>
    <div class="dates">${t.slots.map((s) => (s.active ? `<a href="${link(t, s)}" class="button outline" title="${s.left} places available">${dateRange(s)}${s.left <= 5 ? `<small>only ${s.left} slot${s.left === 1 ? "" : "s"} left!</small>` : ""}</a>` : `<button disabled>${dateRange(s)} · ${s.left ? "Closed" : "Full"}</button>`)).join("")}</div></div>
    <img src="/photo/${t.id}" alt="${escapeText(t.name)}"></article>`;
      })
      .join("");
}

function booking({ treks }) {
  const params = new URLSearchParams(location.search);
  const active = treks.filter((t) => t.slots.some((s) => s.active));
  if (
    params.has("slot") &&
    !byId(byId(active, params.get("trek"))?.slots || [], params.get("slot"))
      ?.active
  ) {
    main.innerHTML =
      "<h2>This slot is no longer available.</h2><a href=/treks>Choose another date</a>";
    return;
  }
  if (!active.length) {
    main.innerHTML =
      '<h2>No slots available</h2><a href="/treks">View treks</a>';
    return;
  }
  main.innerHTML = `<form data-action="book">
    <div class="pair trip"><label>Trek<select id="trek">${options(active)}</select></label>
    <label>Slot<select name="slot" required></select></label></div>
    ${input("name", "Name", "text", 'autocomplete="name" maxlength="120"')}
    <div class="pair">${input("age", "Age", "number", 'min="1" max="120"')}${input("gender", "Gender")}</div>
    ${input("phone", "Phone Number", "tel", 'autocomplete="tel"')}
    ${input("email", "Email id", "email", 'autocomplete="email"')}
    ${input("address", "Address", "text", 'autocomplete="street-address" maxlength="600"')}
    ${input("payment", 'Pay Rs. <span id="price"></span> and paste the payment id here')}
    <button>Submit</button>${message}</form>`;
  const trek = $("#trek");
  trek.value = (byId(active, params.get("trek")) || active[0]).id;
  trek.onchange = () => {
    const t = byId(active, trek.value);
    $("#price").textContent = t.price;
    $("[name=slot]").innerHTML = t.slots
      .filter((s) => s.active)
      .map(
        (s) =>
          `<option value="${s.id}" ${s.id === Number(params.get("slot")) ? "selected" : ""}>${dateRange(s, true)}</option>`,
      )
      .join("");
  };
  trek.onchange();
}

const icons = {
  logout: "M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5M9 12h12m-5-5 5 5-5 5",
  refresh: "M20 11a8 8 0 1 0-2 6M20 4v7h-7",
  right: "m9 5 7 7-7 7",
  left: "m15 5-7 7 7 7",
  down: "m5 9 7 7 7-7",
  close: "m6 6 12 12M18 6 6 18",
  plus: "M5 12h14M12 5v14",
  print: "M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6z",
  calendar: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16",
  people:
    "M15 20v-2a5 5 0 0 0-5-5H8a5 5 0 0 0-5 5v2M12.5 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16 4a3.5 3.5 0 0 1 0 7m1 3a5 5 0 0 1 4 5",
};
const icon = (name) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
const indiaDay = (date) =>
  new Date(date.getTime() + 19800000).toISOString().slice(0, 10);
const niceDate = (
  value,
  opts = { day: "numeric", month: "long", year: "numeric" },
) => new Date(value).toLocaleDateString("en-GB", { timeZone: "UTC", ...opts });
let calendarMonth, expanded;
function showDialog(title, content) {
  const dialog = $("#panel");
  dialog.innerHTML = `<div class="panel-head"><h2 id="panel-title">${escapeText(title)}</h2><button class="plain" aria-label="Dismiss">${icon("close")}</button></div>${content}`;
  dialog.querySelector("button").onclick = () => dialog.close();
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function addTrek() {
  showDialog(
    "Add trek",
    `<form data-action="trek">
  ${input("name", "Trek name", "text", 'maxlength="120"')}
  <label>Description<textarea required name="description" maxlength="1500"></textarea></label>
  ${input("price", "Price per person (INR)", "number", 'min="1" value="5999"')}
  ${input("image", "Photo (JPEG, PNG or WebP, up to 8 MB)", "file", 'accept="image/jpeg,image/png,image/webp"')}
  <button>Save trek</button>${message}</form>`,
  );
}
function addSlot(trek) {
  const min = `min="${indiaDay(new Date())}"`;
  showDialog(
    "Add slot",
    `<form data-action="slot"><strong>${escapeText(trek.name)}</strong>
  <input type="hidden" name="trek" value="${trek.id}">
  <div class="pair">${input("start", "Start date", "date", min)}${input("end", "End date", "date", min)}</div>
  ${input("capacity", "Maximum people", "number", 'min="1"')}
  <button>Save slot</button>${message}</form>`,
  );
  $("[name=start]").onchange = (e) => ($("[name=end]").min = e.target.value);
}
function renderCalendar(today, slots, bookings, openDay) {
  calendarMonth ||= today.slice(0, 7);
  const first = new Date(calendarMonth + "-01");
  const days = new Date(first);
  days.setUTCMonth(first.getUTCMonth() + 1, 0);
  const offset = (first.getUTCDay() + 6) % 7;
  const title = niceDate(first, { month: "long", year: "numeric" });
  const items = [];
  for (let n = 1; n <= days.getUTCDate(); n++) {
    const day = calendarMonth + "-" + String(n).padStart(2, "0");
    const trips = slots.filter((s) => s.start <= day && day <= s.end);
    const received = bookings.filter((b) => b.day === day);
    const info = `${niceDate(day)}, ${trips.length} trek slots, ${received.length} bookings received`;
    items.push(
      `<button class="day ${trips.length ? "scheduled" : ""} ${received.length ? "received" : ""}" data-day="${day}" ${today === day ? 'aria-current="date"' : ""} title="${info}" aria-label="${info}">${n}</button>`,
    );
  }
  $("#calendar").innerHTML =
    `<div class="month"><strong aria-live="polite">${title}</strong><button class="plain" data-month="0">Today</button>
    <button class="plain" data-month="-1" aria-label="Previous month">${icon("left")}</button><button class="plain" data-month="1" aria-label="Next month">${icon("right")}</button></div>
    <div class="days">${["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => `<span>${d}</span>`).join("")}${"<i></i>".repeat(offset)}${items.join("")}</div>
    <div class="legend"><span>Trek dates</span><span>Bookings received</span></div>`;
  $("#calendar").onclick = (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    if (btn.dataset.day) return openDay(btn.dataset.day);
    const move = Number(btn.dataset.month);
    first.setUTCMonth(first.getUTCMonth() + move);
    calendarMonth = move ? first.toISOString().slice(0, 7) : today.slice(0, 7);
    renderCalendar(today, slots, bookings, openDay);
    $(`[data-month="${move}"]`).focus({ preventScroll: true });
  };
}
function dashboard({ login, treks, closed, bookings }) {
  const header = $("header");
  header.innerHTML = `<a href="/" aria-label="Nomadic Trails home"><img src="/logo.png" alt=""></a><h1>Admin</h1>`;
  if (login) {
    expanded = calendarMonth = undefined;
    main.innerHTML = `<form class="login" data-action="login"><h2>Admin sign in</h2>${input("password", "Password", "password", 'autocomplete="current-password"')}<button>Sign in</button>${message}</form>`;
    return;
  }
  header.insertAdjacentHTML(
    "beforeend",
    `<button class="plain" id="logout">Sign out ${icon("logout")}</button>`,
  );
  const now = new Date(),
    today = indiaDay(now),
    month = today.slice(0, 7);
  for (const b of bookings)
    b.day = indiaDay(new Date(b.created.replace(" ", "T") + "Z"));
  const slots = treks
    .flatMap((t) => t.slots)
    .sort((a, b) => a.start.localeCompare(b.start));
  const upcoming = slots.filter((s) => s.start >= today);
  const capacity = upcoming.reduce((total, s) => total + s.capacity, 0);
  const reserved = upcoming.reduce((total, s) => total + s.booked, 0);
  const label = (s) => `${byId(treks, s.trek).name} · ${dateRange(s, true)}`;
  const status = (s) =>
    s.start < today
      ? s.end < today
        ? "Past"
        : "In progress"
      : !s.left
        ? "Full"
        : s.closed
          ? "Closed"
          : closed
            ? "Paused"
            : s.left + " left";
  const count = (period) =>
    bookings.filter((b) => b.day.startsWith(period)).length;
  const nextStart = (t) =>
    t.slots.find((s) => s.start >= today)?.start || "9999-12-31";
  const ordered = [...treks].sort(
    (a, b) =>
      nextStart(a).localeCompare(nextStart(b)) || a.name.localeCompare(b.name),
  );
  expanded ??= new Set(ordered.slice(0, 1).map((t) => t.id));
  main.innerHTML = `<section class="overview">
    <div class="insights">
      <div class="insight-heading"><h2>Booking insights</h2><button id="refresh" class="plain" aria-label="Refresh dashboard" title="Refresh dashboard">${icon("refresh")}</button></div>
      <div class="metrics">
        <button class="plain" id="today"><strong>${count(today)}</strong>Bookings today</button>
        <button class="plain" id="this-month"><strong>${count(month)}</strong>Bookings this month</button>
      </div>
      <div class="capacity"><strong>Upcoming capacity</strong><span>${reserved} of ${capacity} places booked</span></div>
      <progress value="${reserved}" max="${capacity || 1}" aria-label="Upcoming places booked"></progress>
      <div class="updated">${upcoming.filter((s) => s.active).length} open slots · Updated ${now.toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" })} IST</div>
    </div>
    <section id="calendar" aria-label="Trek and booking calendar"></section>
  </section>
  <output id="error" role="alert"></output>
  <div class="actions"><h2>Treks &amp; slots</h2>
    <button class="plain" id="all">${icon("people")}All bookings (${bookings.length})</button>
    <button class="outline ${closed ? "" : "danger"}" id="pause">${closed ? "Reopen" : "Close"} all bookings</button>
  </div>
  ${closed ? '<p class="notice">All bookings are paused. Individually closed slots stay closed when you reopen.</p>' : ""}
  <section id="counts">${ordered
    .map(
      (t) => `<details data-trek="${t.id}" ${expanded.has(t.id) ? "open" : ""}>
    <summary><span>${escapeText(t.name)}</span>${icon("down")}</summary>
    ${
      t.slots
        .map(
          (s) => `<div class="slot-row">
      <button class="plain slot-date" data-jump="${s.start}" title="Show in calendar">${icon("calendar")}${dateRange(s, true)}</button>
      <span class="availability ${!s.active ? "inactive" : s.left <= 5 ? "low" : ""}">${status(s)}</span>
      <span class="booked"><b>${s.booked}/${s.capacity}</b> bookings</span>
      <button class="outline" data-view="${s.id}">View bookings</button>
      <button class="outline ${s.closed ? "" : "danger"}" data-slot="${s.id}" ${s.start < today ? "disabled" : ""}>${s.closed ? "Reopen" : "Close"} slot</button>
    </div>`,
        )
        .join("") || '<p class="empty">No slots scheduled yet.</p>'
    }
    <button class="plain add-slot" data-add="${t.id}">${icon("plus")}Add slot</button>
  </details>`,
    )
    .join("")}</section>
  <button id="add-trek">${icon("plus")}Add trek</button>
  <dialog id="panel" aria-labelledby="panel-title"></dialog><section id="printout"></section>`;
  for (const d of main.querySelectorAll("details"))
    d.ontoggle = () => {
      if (d.isConnected)
        expanded[d.open ? "add" : "delete"](Number(d.dataset.trek));
    };
  function roster(slotId = "", period = "", trekId = "") {
    const title =
      period === today
        ? "Bookings today"
        : period === month
          ? "Bookings this month"
          : period
            ? "Bookings received"
            : "Bookings";
    const subtitle = period
      ? (period.length === 7
          ? niceDate(period + "-01", { month: "long", year: "numeric" })
          : niceDate(period)) + " · IST"
      : "";
    showDialog(
      title,
      `<div id="roster">
      ${subtitle ? `<p>${subtitle}</p>` : ""}
      <div class="pair"><label>Trek<select id="filter"><option value="">All treks</option>${options(treks)}</select></label>
      <label>Slot<select id="slotFilter"></select></label></div>
      <div class="roster-bar"><strong id="total"></strong><button id="print">${icon("print")}Print / Save PDF</button></div>
      <div id="people"></div>${message}</div>`,
    );
    const filter = $("#filter"),
      dates = $("#slotFilter");
    if (slotId) filter.value = byId(slots, slotId).trek;
    else filter.value = trekId;
    $("#panel").onclose = () => $("#printout")?.replaceChildren();
    function updateSlots() {
      dates.innerHTML =
        '<option value="">All slots</option>' +
        slots
          .filter((s) => !filter.value || s.trek == filter.value)
          .map(
            (s) =>
              `<option value="${s.id}">${filter.value ? dateRange(s, true) : escapeText(label(s))}</option>`,
          )
          .join("");
    }
    function render() {
      const chosen = slots.filter(
        (s) =>
          (!filter.value || s.trek == filter.value) &&
          (!dates.value || s.id == dates.value),
      );
      const ids = new Set(chosen.map((s) => s.id));
      const people = bookings.filter(
        (b) => ids.has(b.slot) && b.day.startsWith(period),
      );
      $("#total").textContent =
        `${people.length} booking${people.length === 1 ? "" : "s"}`;
      $("#people").innerHTML =
        people
          .map(
            (b) => `<section class="person">
        <strong>#${b.id} · ${escapeText(b.name)} · ${b.age} · ${escapeText(b.gender)}</strong>
        <div>${escapeText(label(byId(slots, b.slot)))}</div>
        <div>${escapeText(b.phone)} · ${escapeText(b.email)}</div><div>${escapeText(b.address)}</div>
        <div>Payment ID · ${escapeText(b.payment)}</div>
        <div>Booked ${niceDate(b.day)}</div></section>`,
          )
          .join("") || '<p class="empty">No bookings for this selection.</p>';
      const selected = dates.value
        ? label(chosen[0])
        : filter.selectedOptions[0].text;
      $("#printout").innerHTML =
        `<h2>Nomadic Trails · ${title}</h2><p>${escapeText(selected)} · ${$("#total").textContent}</p><p>${subtitle}</p>` +
        $("#people").innerHTML;
      $("#print").onclick = async () => {
        try {
          const latest = await api("admin");
          if (!filter.isConnected || !$("#panel").open) return;
          if (latest.login) return dashboard(latest);
          if (latest.bookings[0]?.id !== bookings[0]?.id) {
            dashboard(latest);
            roster(dates.value, period, filter.value);
            $("#roster output").textContent =
              "New bookings received. Review the updated list before printing.";
            return;
          }
          window.print();
        } catch (err) {
          $("#roster output").textContent = err.message;
        }
      };
    }
    updateSlots();
    dates.value = slotId;
    filter.onchange = () => {
      updateSlots();
      render();
    };
    dates.onchange = render;
    render();
  }
  function openDay(day) {
    const trips = slots.filter((s) => s.start <= day && day <= s.end);
    showDialog(
      niceDate(day),
      `<h3>Treks on this day</h3>${trips.map((s) => `<button class="agenda plain" data-trip="${s.id}"><span>${escapeText(label(s))}<br>${s.booked}/${s.capacity} booked · ${status(s)}</span>${icon("right")}</button>`).join("") || "<p>No treks scheduled.</p>"}
      <button id="received">Bookings received (${count(day)})</button>`,
    );
    $("#received").onclick = () => roster("", day);
    for (const btn of main.querySelectorAll("[data-trip]"))
      btn.onclick = () => roster(btn.dataset.trip);
  }
  renderCalendar(today, slots, bookings, openDay);
  $("#today").onclick = () => roster("", today);
  $("#this-month").onclick = () => roster("", month);
  $("#all").onclick = () => roster();
  $("#add-trek").onclick = addTrek;
  async function change(action, data = {}) {
    try {
      if (action) await api(action, data);
      await load();
    } catch (e) {
      $("#error").textContent = e.message;
    }
  }
  $("#refresh").onclick = () => change();
  $("#logout").onclick = () => change("logout");
  $("#pause").onclick = () => {
    if (
      closed ||
      confirm(
        "Pause bookings for all treks? Existing reservations will be kept.",
      )
    )
      change("close", { closed: !closed });
  };
  $("#counts").onclick = (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const { slot, view, add, jump } = btn.dataset;
    if (jump) {
      calendarMonth = jump.slice(0, 7);
      renderCalendar(today, slots, bookings, openDay);
      $("#calendar").scrollIntoView({ block: "center" });
      $(`[data-day="${jump}"]`).focus({ preventScroll: true });
      return;
    }
    if (add) return addSlot(byId(treks, add));
    if (view) return roster(view);
    const s = byId(slots, slot);
    change("close", { slot: s.id, closed: !s.closed });
  };
}
main.onsubmit = async (e) => {
  e.preventDefault();
  const form = e.target,
    action = form.dataset.action,
    button = form.querySelector("button"),
    output = form.querySelector("output");
  if (button.disabled) return;
  button.disabled = true;
  output.textContent = "";
  try {
    const data = Object.fromEntries(new FormData(form));
    if (data.image) {
      if (data.image.size > 8388608) throw Error("Choose a photo under 8 MB.");
      data.image = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(",")[1]);
        reader.onerror = () => reject(Error("Cannot read photo."));
        reader.readAsDataURL(data.image);
      });
    }
    const result = await api(action, data);
    if (action === "book") {
      main.innerHTML = `<h2>Booking received</h2><p>Reference #${result.id} · ${escapeText($("#trek").selectedOptions[0].text)} · ${$("[name=slot]").selectedOptions[0].text}</p><p>Your payment ID is pending review.</p><a href="/treks" class="button">Back to treks</a>`;
    } else {
      if (action === "slot") {
        expanded.add(Number(data.trek));
        calendarMonth = data.start.slice(0, 7);
      }
      await load();
      if (action === "trek" && $("#counts")) {
        const last = [...main.querySelectorAll("[data-trek]")].reduce((a, b) =>
          Number(a.dataset.trek) > Number(b.dataset.trek) ? a : b,
        );
        last.open = true;
        last.querySelector("[data-add]").click();
      }
      if (action === "slot") {
        const section = document.querySelector(
          '[data-trek="' + data.trek + '"]',
        );
        section?.scrollIntoView({ block: "nearest" });
      }
    }
  } catch (err) {
    output.textContent = err.message;
  } finally {
    button.disabled = false;
  }
};
async function load() {
  if (page === "home") {
    main.innerHTML = `<p>Nomadic Trails is a travel brand built for those who seek experiences beyond the ordinary.<br> Through carefully curated journeys, it brings travellers closer to nature, culture and local communities.<br><span>Every trail is an invitation to explore, connect and discover something new.</span></p>
      <a class="find button" href="/treks">Find Treks</a>
      <footer>Nomadic Trails LLC</footer>`;
  } else if (page === "admin") dashboard(await api("admin"));
  else (page === "treks" ? listing : booking)(await api("treks"));
}
load().catch((e) => (main.textContent = e.message));
window.onpageshow = (e) => {
  if (e.persisted) location.reload();
};
