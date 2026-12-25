<p align="center">
  <img src="assets/logo-horizontal.png" alt="UniWish logo" width="420">
</p>

<p align="center">
  <b>Automatic birthday posters and wishes on WhatsApp</b><br>
  Faculty of Computing and Technology · University of Kelaniya
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-20.6%2B-339933?logo=nodedotjs&logoColor=white" alt="Node.js 20.6+">
  <img src="https://img.shields.io/badge/WhatsApp-Baileys-25D366?logo=whatsapp&logoColor=white" alt="WhatsApp via Baileys">
  <img src="https://img.shields.io/badge/Poster-Puppeteer-40B5A4" alt="Puppeteer">
</p>

UniWish reads birthdays from a Google Sheet, creates a personalised poster and posts it to your WhatsApp groups and channels at midnight (Sri Lanka time by default).

## ✨ Features

- 🎂 Posts at 00:00, and catches up the same day if it was offline
- 🖼️ 1080 × 1350 posters with the person’s name and photo
- 🔒 Uses a photo only when the person gave permission
- 🔁 Retries failures every 15 minutes and avoids duplicate posts
- 📅 Celebrates 29 February birthdays on 28 February in non-leap years

## 🧩 How it works

```mermaid
flowchart LR
  A[Google Form] --> B[Google Sheet + Drive]
  B --> C[WaAutoPost bot]
  C -- name + photo --> D[PostGenEngine API]
  D -- poster --> C
  C --> E[WhatsApp group / channel]
```

| Folder | What it does |
| --- | --- |
| `PostGenEngine/` | Express + Puppeteer API that renders the poster |
| `WaAutoPost/` | Scheduler that reads the sheet and posts to WhatsApp |

## 🚀 Getting started

You need **Node.js 20.6 or newer** and a spare WhatsApp number.

### 1. Start the poster API

```bash
cd PostGenEngine
npm install
npm start          # http://localhost:3000
```

### 2. Set up the bot

In a second terminal:

```bash
cd WaAutoPost
npm install
cp .env.example .env    # Windows: copy .env.example .env
```

### 3. Prepare the sheet

The first row must contain columns whose names **start with**:

`First name` · `Last name` · `Birthday` · `Student ID` · `Permission` · `Your photo`

Birthdays can be dates or `M/D/YYYY` text. A permission answer must start with “Yes” for the photo to be used.

**Recommended (private):** set `DATA_SOURCE=google`, enable the Google Sheets and Drive APIs, save a service account key as `service-account.json`, and share the sheet and photo folder with that account.

`DATA_SOURCE=public` needs no account, but anyone with the link can see the students’ data and photos.

### 4. Test, link WhatsApp and run

```bash
npm run dry -- 12-09    # save posters for 9 December to out/
npm run targets         # scan the QR code and list group IDs
npm run once            # post today’s birthdays, then exit
npm start               # keep running
```

Add `-- <channel invite link>` to `npm run targets` to get a channel ID. The linked account must own or administer the channel.

## ⚙️ Configuration (`WaAutoPost/.env`)

| Variable | Purpose | Default |
| --- | --- | --- |
| `DATA_SOURCE` | `public`, `google` or `csv` | `public` |
| `SHEET_ID` | Google Sheet ID | – |
| `TARGETS` | Comma-separated group (`@g.us`) or channel (`@newsletter`) IDs | – |
| `CAPTION` | Message text; `{name}` is replaced | Birthday greeting |
| `TIMEZONE` | Schedule time zone | `Asia/Colombo` |
| `POSTER_API_URL` | Poster API address | `http://localhost:3000/birthday?scale=2&format=png` |
| `PHOTO_HOST` / `PHOTO_PORT` | How the API reaches the bot for photos | `127.0.0.1` / `3999` |
| `REQUIRE_CONSENT` | Require photo permission | `true` |

## 🔌 Poster API

`POST /birthday` returns an image. `GET /health` checks the service.

| Field | Description |
| --- | --- |
| `name` | Required |
| `photo`, `photoBase64` or `photoUrl` | Optional photo (file upload, Base64 or URL) |
| `scale` | 1–3, default 2 |
| `format` | `png` (default) or `jpeg` |
| `quality` | 1–100, for JPEG |

```bash
curl -X POST http://localhost:3000/birthday \
  -F "name=Jane Perera" -F "photo=@jane.jpg" -o birthday.png
```

## 🖥️ Running on a server

```bash
npm i -g pm2
pm2 start npm --name uniwish-bot -- start   # run inside WaAutoPost/
pm2 save
```

The machine, bot and poster API must all be running.

## ⚠️ Important

- This project uses [Baileys](https://github.com/WhiskeySockets/Baileys), an unofficial WhatsApp Web library. WhatsApp may restrict numbers that use it.
- Never commit `.env`, `auth/`, `service-account.json` or student data.
- The poster API has no authentication, so do not expose it to the internet.
