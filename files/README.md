# SmartPark: Smart Parking Lots

See which parking bays are free, pick one on a live map, and book it before you arrive.
A photo of the lot updates the map: computer vision finds each painted bay and marks it free or taken.

![Home page](docs/home.jpg)

## Features

- **Live lot map.** Free and taken bays, drawn like the real parking lot and updated live.
- **Booking.** Pick a bay, enter the vehicle number and choose how long. You get a ticket with a barcode.
- **Extend, end or cancel.** See the time left, add more time, or cancel in the first 15 minutes.
- **Fair fines.** Rs 100 for each started hour of overtime, worked out by the database.
- **Photo scan.** Upload a photo from above and the app finds the bays and which ones are free.
- **Demo mode.** Try everything without an account.

![Lot map and booking](docs/map.jpg)

**Built with** React, TypeScript, Vite and Supabase (PostgreSQL, sign-in, live updates).

## Getting started

```
git clone https://github.com/cobaltgokul/Smart-Parking-Lots-Using-Yolo.git
cd Smart-Parking-Lots-Using-Yolo
```

**Windows**

Open `start.bat`. The first run installs what it needs (about 80 MB); after that it starts right away.
The folder can sit on any drive. You need [Node.js](https://nodejs.org) 20 or newer.

**Moving the project?** Delete `node_modules` first. The copy is much faster, and `start.bat` puts it back.

**macOS and Linux**

```
npm ci
npm run dev
```

Then open http://localhost:8080. "Try the demo" works without an account or a backend.

## Connect the real backend

1. **Database:** open Supabase > SQL Editor, paste all of `supabase/setup.sql`, press Run.
   A new project should answer 6 locations, 12 areas, 272 bays. Locations you already added are kept.
2. **Keys:** copy `.env.example` to `.env` and fill in your project's address and publishable key.
   Never put a secret key there. Restart the app after changing it.
3. **Sign-in links:** in Authentication > URL Configuration, set the Site URL to `http://localhost:8080`.

## Project modules

| Module | What it covers | Main files |
|---|---|---|
| Dashboard | App shell, home page, sign-in, location list, lot map drawing, styles | `src/App.tsx`, `src/pages/Dashboard.tsx`, `src/components` |
| Booking | Booking rules, tickets, backend calls, demo mode, database | `src/lib/parking.ts`, `src/lib/api.ts`, `supabase/setup.sql` |
| Photo scan | Finding bays in a photo and marking each free or taken | `src/lib/detect.ts`, `src/pages/Scan.tsx` |

## How it works

| Part | Where |
|---|---|
| Screens | `src/pages` |
| Lot map | `src/components/LotMap.tsx` |
| Booking rules, with tests | `src/lib/parking.ts` |
| Backend calls and demo mode | `src/lib/api.ts`, `src/lib/demo.ts` |
| Tables, permissions, booking functions | `supabase/setup.sql` |
| Finding bays in a photo, with tests | `src/lib/detect.ts` |

- **No double booking.** `book_slot` locks the bay's row, and a unique index allows one active booking per bay.
- **Users can't edit data directly.** Tables are read-only to the app; every change goes through a database function that checks the rules.
- **Fines are worked out by the database**, so nobody can change them from the browser: Rs 100 for each started hour of overtime.

## How the photo scan works

It runs in the browser with no AI service, key or upload. This version uses classical image processing,
not a trained YOLO model:

1. **Even out the light**, so shade on the ground isn't mistaken for a car.
2. **Find paint.** Paint is thin, brighter than the ground and touches it. That rules out most car edges and reflections.
3. **Find the direction.** Bay lines run the same way, so a tilted photo or slanted bays are fine.
4. **Fit the bay size.** Bays repeat evenly and all rows share one size, which also gives the lines hidden under parked cars.
5. **Check each bay.** If over 20% of its middle differs in colour from the ground, it is taken. Grass islands are skipped.
6. **Check the result.** If the bays leave most of the paint unexplained, the scan says it found none instead of guessing.

You can correct any bay before the map changes.

On 80 computer-made lots that were not used to tune it (tilted, slanted, shadowed and up to 92% full), it found 98.7% of the
bays, and 2.6% of the bays it drew were wrong. Real photos vary more, so expect less on hard ones.

**Limits:** it needs a photo from straight above with visible painted lines. It won't work on angled street or CCTV views.
Rows cut off by the edge of the photo can be misread, and so can a car the same colour as the ground.

`npm test` runs the rule tests (Node.js 22.18 or newer). `npm run build` type-checks and builds.

## Team

Built by a team of three. See the [contributors](https://github.com/cobaltgokul/Smart-Parking-Lots-Using-Yolo/graphs/contributors).

Maintained by **Gokul Prasad** · [github.com/cobaltgokul](https://github.com/cobaltgokul)
