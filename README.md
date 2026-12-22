# Nomadic Trails

[Deploy to Render](https://render.com/deploy?repo=https://github.com/shamilca1/NomadicTrails)

The Blueprint creates a paid Node web service in Singapore with a 1 GB persistent disk mounted at `/opt/render/project/src/data`. Review the cost before deploying. Enter a new, unique `ADMIN_PASSWORD` in Render. Never put it in Git.

When the service is live, open its URL with `/admin` appended. A new deployment starts with sample treks and bookings paused. Close any example dates individually, add real dates, then choose **Reopen all bookings**. The local database is not transferred. Keep the disk attached across deployments. Use **Manual Deploy** in Render for future releases.

## Local setup

Run with Node.js 26. From this folder, run `npm ci` on a fresh checkout and `npm start`. Open [the homepage](http://127.0.0.1:3000/) or [admin](http://127.0.0.1:3000/admin).

The first start generates a password in `data/admin-password.txt` unless you supply ADMIN_PASSWORD. Keep the entire data directory private. The database in `data/nomadic.sqlite` contains photos, contact details and payment references. Back it up with the server stopped. Use persistent storage, HTTPS, SECURE_COOKIE=1 and a strong ADMIN_PASSWORD for deployment. The server defaults to loopback. HOST and PORT override the bind address.

## Booking workflow

- Four example treks and five example September departures are loaded once. Prices default to Rs. 5999. Close sample dates before accepting real bookings. Add trek opens the slot form with the new trek selected.
- Each submission reserves one place immediately. Five or fewer remaining places trigger the low availability notice. Dates use India time. Pausing globally preserves individual slot closures.
- Arrange payment separately and check the supplied reference manually. There is no payment processor or automated payment verification.
- Filter the dashboard by trek and slot. Print / Save PDF refreshes the list first. Choose Save as PDF in the print dialog. Protect exports as personal data.

## Development

`npm test` uses an isolated in-memory database and installed Microsoft Edge. Set SHOTS=1 to save layout previews.

## Assets

Logo and hills come from the supplied artwork. The site serves the uploaded Proxima Nova Regular, Bold and Black files from the fonts directory. The starter photos are illustrative. Unsplash originals are linked below in display order.

- [Snow trek](https://images.unsplash.com/photo-1661623031407-23d1115e671c)
- [Mountain range](https://images.unsplash.com/photo-1747973174651-8feed2d1a6ee)
- [Alpine meadow](https://images.unsplash.com/photo-1533880020541-22c0ff17d4a2)
- [Forest trail](https://images.unsplash.com/photo-1646546171914-a6ec34c4f768)
