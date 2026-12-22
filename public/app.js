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
let filter = "",
  slotFilter = "";
function dashboard({ login, treks, closed, bookings }) {
  if (login) {
    main.innerHTML = `<form class="login" data-action="login"><h1>Admin sign in</h1>${input("password", "Password", "password", 'autocomplete="current-password"')}<button>Sign in</button>${message}</form>`;
    return;
  }
  const slots = treks.flatMap((t) => t.slots);
  main.innerHTML = `<div class="bar"><h1>Bookings</h1>
    <button class="outline" id="refresh">Refresh</button><button id="pause">${closed ? "Reopen" : "Close"} all bookings</button><button class="outline" id="logout">Sign out</button></div>
    <p>${bookings.length} people booked · ${treks.length} treks · ${closed ? "Bookings closed" : slots.filter((s) => s.active).length + " open slots"}</p>
    <div class="tools">
    <details><summary>Add trek</summary><form data-action="trek">
    ${input("name", "Trek name")}<label>Description<textarea required name="description" maxlength="1500"></textarea></label>
    ${input("price", "Price per person (Rs.)", "number", 'min="1" value="5999"')}
    ${input("image", "Photo (up to 8 MB)", "file", 'accept="image/jpeg,image/png,image/webp"')}
    <button>Save trek</button>${message}</form></details>
    <details><summary>Add slot</summary><form data-action="slot"><label>Trek<select required name="trek">${options(treks)}</select></label>
    <div class="pair">${input("start", "Start", "date")}${input("end", "End", "date")}</div>
    ${input("capacity", "Maximum people", "number", 'min="1"')}
    <button>Save slot</button>${message}</form></details></div>
    <output id="error" role="alert"></output>
    <div class="bar filters"><label>Trek<select id="filter"><option value="">All treks</option>${options(treks)}</select></label>
    <label>Slot<select id="slotFilter"></select></label><button id="print">Print / Save PDF</button></div>
    <section id="counts"></section><section id="roster"></section>`;
  const select = $("#filter"),
    dates = $("#slotFilter");
  document.getElementById("refresh").onclick = () =>
    load().catch(
      (e) => (document.getElementById("error").textContent = e.message),
    );
  select.value = filter;
  function render() {
    const chosen = slots.filter(
      (s) =>
        (!filter || s.trek == filter) && (!slotFilter || s.id == slotFilter),
    );
    const people = bookings.filter((b) => byId(chosen, b.slot));
    const label = (s) =>
      escapeText(byId(treks, s.trek).name) + " · " + dateRange(s, true);
    $("#counts").innerHTML =
      chosen
        .map(
          (
            s,
          ) => `<div class="bar row"><strong>${label(s)}</strong><span>${s.booked} / ${s.capacity} booked · ${s.active ? s.left + " available" : !s.left ? "Full" : closed || s.closed ? "Closed" : "Past"}</span>
    <button class="outline" data-slot="${s.id}">${s.closed ? "Reopen" : "Close"} slot</button></div>`,
        )
        .join("") || "<p>No slots yet.</p>";
    $("#roster").innerHTML =
      "<h2>Booking list (" +
      people.length +
      ")</h2>" +
      people
        .map(
          (b) => `<section class="person">
    <strong>#${b.id} · ${escapeText(b.name)} · ${b.age} · ${escapeText(b.gender)}</strong>
    <div>${label(byId(slots, b.slot))}</div>
    <div>${escapeText(b.phone)} · ${escapeText(b.email)}</div><div>${escapeText(b.address)}</div>
    <div>Payment ID · ${escapeText(b.payment)}</div></section>`,
        )
        .join("");
  }
  function updateDates() {
    dates.innerHTML =
      '<option value="">All slots</option>' +
      slots
        .filter((s) => !filter || s.trek == filter)
        .map(
          (s) =>
            `<option value="${s.id}">${filter ? "" : escapeText(byId(treks, s.trek).name) + " · "}${dateRange(s, true)}</option>`,
        )
        .join("");
    dates.value = slotFilter;
    render();
  }
  select.onchange = () => {
    filter = select.value;
    slotFilter = "";
    updateDates();
  };
  dates.onchange = () => {
    slotFilter = dates.value;
    render();
  };
  updateDates();
  async function change(action, data = {}) {
    try {
      await api(action, data);
      await load();
    } catch (e) {
      $("#error").textContent = e.message;
    }
  }
  $("#pause").onclick = () => change("close", { closed: !closed });
  $("#counts").onclick = (e) => {
    const slot = byId(slots, e.target.dataset.slot);
    if (slot) change("close", { slot: slot.id, closed: !slot.closed });
  };
  $("#logout").onclick = () => change("logout");
  $("#print").onclick = async () => {
    try {
      await load();
      if ($("#roster")) window.print();
    } catch (e) {
      $("#error").textContent = e.message;
    }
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
      if (action === "slot" || action === "trek") {
        filter = data.trek || "";
        slotFilter = "";
      }
      await load();
      if (action === "trek") {
        const picker = $("[name=trek]");
        picker.selectedIndex = picker.options.length - 1;
        picker.closest("details").open = true;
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
    main.innerHTML =
      `<p>Nomadic Trails is a travel brand built for those who seek experiences beyond the ordinary.<br> Through carefully curated journeys, it brings travellers closer to nature, culture and local communities.<br><span>Every trail is an invitation to explore, connect and discover something new.</span></p>
      <a class="find button" href="/treks">Find Treks</a>
      <footer>Nomadic Trails LLC</footer>`;
  } else if (page === "admin") dashboard(await api("admin"));
  else (page === "treks" ? listing : booking)(await api("treks"));
}
load().catch((e) => (main.textContent = e.message));
window.onpageshow = (e) => {
  if (e.persisted) location.reload();
};
