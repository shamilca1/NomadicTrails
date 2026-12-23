const http = require("node:http");
const fs = require("node:fs");
const crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");
const sharp = require("sharp");

const random = () => crypto.randomBytes(24).toString("hex");
const memory = process.env.TEST_DB === "memory";
if (!memory) fs.mkdirSync("data", { recursive: true });
let password = process.env.ADMIN_PASSWORD;
if (process.env.RENDER && !password?.trim())
  throw Error("Set ADMIN_PASSWORD in the Render environment.");
if (!password) {
  if (!fs.existsSync("data/admin-password.txt"))
    fs.writeFileSync("data/admin-password.txt", random(), { mode: 0o600 });
  password = fs.readFileSync("data/admin-password.txt", "utf8").trim();
}
if (!password) throw Error("Missing admin password");
const db = new DatabaseSync(memory ? ":memory:" : "data/nomadic.sqlite");
db.exec(`
 CREATE TABLE IF NOT EXISTS settings (closed INTEGER);
 CREATE TABLE IF NOT EXISTS treks (id INTEGER PRIMARY KEY, name TEXT, description TEXT, price INTEGER, image BLOB);
 CREATE TABLE IF NOT EXISTS slots (id INTEGER PRIMARY KEY, trek INTEGER REFERENCES treks, start TEXT, end TEXT, capacity INTEGER, closed INTEGER DEFAULT 0, UNIQUE(trek,start,end));
 CREATE TABLE IF NOT EXISTS bookings (id INTEGER PRIMARY KEY, slot INTEGER REFERENCES slots, name TEXT, age INTEGER, gender TEXT, phone TEXT, email TEXT, address TEXT, payment TEXT UNIQUE COLLATE NOCASE, created TEXT DEFAULT CURRENT_TIMESTAMP);
`);
const query = (sql) => db.prepare(sql);
const today = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
if (!query("SELECT * FROM settings").get()) {
  db.exec("BEGIN");
  query("INSERT INTO settings VALUES (?)").run(
    process.env.START_CLOSED === "1" ? 1 : 0,
  );
  const samples = [
    [
      "Kedarkantha Trek",
      "Journey through snow-covered pine forests and picturesque Himalayan villages. Experience a breathtaking summit sunrise surrounded by majestic mountain peaks.",
    ],
    [
      "Triund Trek",
      "Escape into the mountains through scenic trails and lush rhododendron forests. Witness panoramic views of the Dhauladhar ranges and the Kangra Valley.",
    ],
    [
      "Valley of Flowers Trek",
      "Wander through vibrant alpine meadows blooming with rare Himalayan flowers. Discover a paradise of cascading waterfalls, glacial streams and towering peaks.",
    ],
    [
      "Kheerganga Trek",
      "Follow the Parvati River through pine forests and mountain villages to the meadows and hot springs of Kheerganga.",
    ],
  ];
  samples.forEach(([name, description], i) =>
    query(
      "INSERT INTO treks(name,description,price,image) VALUES(?,?,5999,?)",
    ).run(name, description, fs.readFileSync("public/" + i + ".webp")),
  );
  const year = Number(today().slice(0, 4)) + Number(today().slice(5) > "09-09");
  for (const [trek, start, end, limit] of [
    [1, "09", 11, 15],
    [1, 15, 21, 4],
    [1, 25, 30, 12],
    [2, "09", 11, 12],
    [2, 15, 21, 10],
  ]) {
    query("INSERT INTO slots(trek,start,end,capacity) VALUES(?,?,?,?)").run(
      trek,
      year + "-09-" + start,
      year + "-09-" + end,
      limit,
    );
  }
  db.exec("COMMIT");
}
const sessions = new Map();
setInterval(() => {
  for (const [id, until] of sessions)
    if (until < Date.now()) sessions.delete(id);
}, 600000).unref();
function check(ok, message = "Check your details.", status = 400) {
  if (!ok) throw Object.assign(Error(message), { status });
}
function catalog(admin) {
  const closed = !!query("SELECT closed FROM settings").get().closed;
  const slots = query(
    "SELECT s.*, count(b.id) booked FROM slots s LEFT JOIN bookings b ON s.id=b.slot GROUP BY s.id ORDER BY start",
  ).all();
  const treks = query("SELECT id,name,description,price FROM treks").all();
  for (const t of treks) {
    t.slots = slots
      .filter((s) => s.trek === t.id && (admin || s.start >= today()))
      .map((s) => {
        const left = s.capacity - s.booked;
        const active = !closed && !s.closed && s.start >= today() && left > 0;
        return {
          ...(admin ? s : {}),
          id: s.id,
          start: s.start,
          end: s.end,
          left,
          active,
        };
      });
  }
  return {
    closed,
    treks,
    bookings: admin
      ? query("SELECT * FROM bookings ORDER BY id DESC").all()
      : undefined,
  };
}
const fonts = {
  "/proxima-400.otf": "ProximaNova-Regular.otf",
  "/proxima-700.otf": "Proxima Nova Bold.otf",
  "/proxima-900.otf": "Proxima Nova Black.otf",
};
const assets = {
  "/app.js": "text/javascript",
  "/style.css": "text/css",
  "/logo.png": "image/png",
  "/hills.webp": "image/webp",
};
const server = http.createServer(async (req, res) => {
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  );
  res.setHeader("Cache-Control", "no-store");
  function send(value, type = "application/json") {
    res.setHeader("Content-Type", type);
    res.end(type === "application/json" ? JSON.stringify(value) : value);
  }
  try {
    const path = req.url.split("?")[0];
    const sid = req.headers.cookie?.match(/(?:^|; *)session=([a-f0-9]+)/)?.[1];
    const admin = sessions.get(sid) > Date.now();
    if (req.method === "GET") {
      if (path === "/healthz") {
        query("SELECT closed FROM settings").get();
        return send({ ok: true });
      }
      if (["/", "/treks", "/booking", "/admin"].includes(path))
        return send(
          fs.readFileSync("public/index.html"),
          "text/html; charset=utf-8",
        );
      if (Object.hasOwn(fonts, path))
        return send(fs.readFileSync("fonts/" + fonts[path]), "font/otf");
      if (Object.hasOwn(assets, path))
        return send(fs.readFileSync("public" + path), assets[path]);
      if (/^\/photo\/\d+$/.test(path)) {
        const row = query("SELECT image FROM treks WHERE id=?").get(
          Number(path.slice(7)),
        );
        check(row, "Photo missing", 404);
        return send(row.image, "image/webp");
      }
      if (path === "/api/treks") return send(catalog(false));
      if (path === "/api/admin")
        return send(admin ? catalog(true) : { login: true });
      check(false, "Not found", 404);
    }
    check(
      req.method === "POST" &&
        req.headers["content-type"] === "application/json",
    );
    check(
      !req.headers.origin ||
        new URL(req.headers.origin).host === req.headers.host,
      "Invalid origin",
      403,
    );
    let size = 0,
      chunks = [];
    for await (const chunk of req) {
      size += chunk.length;
      check(size < 11500000, "Choose a photo under 8 MB.");
      chunks.push(chunk);
    }
    let b;
    try {
      b = JSON.parse(Buffer.concat(chunks));
    } catch {
      check(false);
    }
    check(b && typeof b === "object");
    function field(key, max = 120) {
      check(
        typeof b[key] === "string" && b[key].trim() && b[key].length <= max,
        "Check " + key + ".",
      );
      return b[key].trim();
    }
    function number(key, max = 10000000) {
      const n = Number(b[key]);
      check(Number.isInteger(n) && n >= 1 && n <= max, "Check " + key + ".");
      return n;
    }
    if (path === "/api/login") {
      const hash = (x) => crypto.createHash("sha256").update(x).digest();
      check(
        crypto.timingSafeEqual(hash(field("password", 500)), hash(password)),
        "Incorrect password.",
        401,
      );
      const token = random();
      sessions.set(token, Date.now() + 8 * 3600000);
      res.setHeader(
        "Set-Cookie",
        "session=" +
          token +
          "; Path=/; HttpOnly; SameSite=Strict; Max-Age=28800" +
          (process.env.SECURE_COOKIE ? " ; Secure" : ""),
      );
    } else if (path === "/api/book") {
      const email = field("email", 254),
        phone = field("phone", 30);
      check(
        /^\S+@[^@\s]+\.\S+$/.test(email) &&
          /^\+?[0-9 ()-]+$/.test(phone) &&
          /^\d{7,15}$/.test(phone.replace(/\D/g, "")),
        "Check phone and email.",
      );
      // Check and reserve in one statement, even across concurrent connections.
      const result =
        query(`INSERT INTO bookings(slot,name,age,gender,phone,email,address,payment)
        SELECT id,?,?,?,?,?,?,? FROM slots WHERE id=? AND closed=0 AND start>=?
        AND (SELECT closed FROM settings)=0 AND capacity>(SELECT count(*) FROM bookings WHERE slot=slots.id)`).run(
          field("name"),
          number("age", 120),
          field("gender"),
          phone,
          email,
          field("address", 600),
          field("payment"),
          number("slot"),
          today(),
        );
      check(
        result.changes,
        "This slot is no longer available. Please choose another date.",
        409,
      );
      return send({ id: result.lastInsertRowid });
    } else {
      check(admin, "Session expired. Refresh to sign in.", 401);
      if (path === "/api/logout") sessions.delete(sid);
      else if (path === "/api/trek") {
        let image;
        try {
          const input = sharp(Buffer.from(field("image", 11400000), "base64"), {
            limitInputPixels: 50000000,
          });
          if (
            !["jpeg", "webp", "png"].includes((await input.metadata()).format)
          )
            throw Error();
          image = await input.rotate().resize(1100, 610).webp().toBuffer();
        } catch {
          check(false, "Please use a valid JPEG, PNG or WebP photo.");
        }
        query(
          "INSERT INTO treks(name,description,price,image) VALUES(?,?,?,?)",
        ).run(
          field("name"),
          field("description", 1500),
          number("price"),
          image,
        );
      } else if (path === "/api/slot") {
        for (const key of ["start", "end"]) {
          const date = field(key);
          check(
            /^\d{4}-\d\d-\d\d$/.test(date) &&
              Date.parse(date) &&
              new Date(date).toISOString().startsWith(date),
            "Invalid date.",
          );
        }
        check(b.start >= today() && b.end >= b.start, "Check the date range.");
        query("INSERT INTO slots(trek,start,end,capacity) VALUES(?,?,?,?)").run(
          number("trek"),
          b.start,
          b.end,
          number("capacity"),
        );
      } else if (path === "/api/close") {
        check(typeof b.closed === "boolean");
        if (b.slot != null)
          query("UPDATE slots SET closed=? WHERE id=?").run(
            +b.closed,
            number("slot"),
          );
        else query("UPDATE settings SET closed=?").run(+b.closed);
      } else check(false, "Not found", 404);
    }
    send({ ok: true });
  } catch (e) {
    const duplicate = e.message.includes("UNIQUE constraint");
    res.statusCode = e.status || (duplicate ? 409 : 500);
    if (res.statusCode === 500) console.error(e);
    send({
      error: e.status
        ? e.message
        : duplicate
          ? e.message.includes("payment")
            ? "Payment ID already submitted."
            : "This slot already exists."
          : "Unable to save. Please try again.",
    });
  }
});
// Render sets RENDER even when the service was created without render.yaml.
const host =
  process.env.RENDER === "true" ? "0.0.0.0" : process.env.HOST || "127.0.0.1";
server.listen(Number(process.env.PORT || 3000), host, () => {
  const { address, port } = server.address();
  console.log(`Nomadic Trails listening on ${address}:${port}`);
});
