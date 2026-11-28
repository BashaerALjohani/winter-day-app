# The Winter Day – updated app (Unit 28)

The Winter Day event app (Elevate Events, **3 December 2026**, ITC Madinah), updated in Unit 28 with three change requests.
Live: https://bashaeraljohani.github.io/winter-day-app/ · Before version (Unit 22): https://bashaeraljohani.github.io/winter-day-programme/

## What changed
- **CR1 – Unit 22 feedback:** the new event logo (header, home, splash, app icon, winter card), the real date (3 December 2026) and times, and a map drawn from the real college floor plan.
- **CR2 – official logo and real data:** workshops, activities, vendors, places and prices come from the client Excel "Open Day Activity and Vendor List" and the vendor menus. Items that are not confirmed show "To be confirmed" and cannot be booked.
- **CR3 – one integrated app:** programme → add to cart → confirm with a name → QR ticket → place on the real map. The marathon has 30 confirmed places and a reserve list up to 50. There is a ticket page (opened by scanning the QR) and an organiser view with check-in.

## Files
- `data.js` – all event data: `EVENT`, `WORKSHOPS`, `TBC_WORKSHOPS`, `ACTIVITIES`, `PLACES` (the floor plan), `VENDORS`, `FAQ`, `QUIZ`.
- `app.js` – screens, cart, tickets, organiser view, map, Arabic/English.
- `booking/Code.gs` – the Google Apps Script web app (Google Sheet "Bookings"). Version 2 keeps the Unit 22 requests working.
- `style.css`, `art.js`, `index.html`, `sw.js`, `manifest.webmanifest`.

## Booking system
The app calls the web app in `EVENT.bookingUrl`. Until the web app runs version 2, bookings are kept on the device ("test mode" note).
To switch on version 2: open the Apps Script project of the "Winter Day Bookings" sheet → replace `Code.gs` with `booking/Code.gs` → run `setup` once (the organiser code appears in the **Settings** tab) → Deploy → Manage deployments → Edit → New version → Deploy. The URL stays the same.
