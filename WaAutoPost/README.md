# Birthday WhatsApp Bot

Reads birthdays from a Google Sheet, generates a poster with your API, and posts it to a
WhatsApp group and/or channel at 00:00 Sri Lanka time.

## 1. Install (Node.js 20.6 or newer)

    npm install
    copy .env.example .env      (Linux/macOS: cp .env.example .env)

## 2. Google access (no account needed)

1. Sheet: **Share > Anyone with the link: Viewer**.
2. The form's photo upload folder in Drive: share it the same way. Without this, photos cannot be downloaded.

Anyone with these links can see the data and photos. To keep them private, set `DATA_SOURCE=google`,
enable the Google Sheets and Drive APIs, save a service account key as `service-account.json`,
and share the sheet and folder with that account's email instead.

## 3. Test the posters

Start your poster API, then:

    npm run dry -- 12-09

Images are written to `out/`. No WhatsApp is needed. To test from a local file, set `DATA_SOURCE=csv`
and put a CSV export at `sample.csv`.

## 4. Link WhatsApp and pick where to post

    npm run targets
    npm run targets -- https://whatsapp.com/channel/XXXXXXXX

Scan the QR code, then copy the group and/or channel IDs into `TARGETS` in `.env`.
For a channel, the linked account must be its owner or an admin.

## 5. Run

    npm run once     # post today's birthdays now, then exit (use a test group first)
    npm start        # keep running and post at 00:00

To keep it running on a server:

    npm i -g pm2
    pm2 start npm --name birthday-bot -- start
    pm2 save

The computer, the bot and the poster API must all be on at midnight.

## Behaviour

- Only the month and day of the birthday are used.
- A photo is used only when the permission column starts with "Yes". Otherwise the poster is made
  without a photo. `REQUIRE_CONSENT=false` changes this.
- Each person is posted once per target per day (`data/sent.json`).
- Failures are retried every 15 minutes until the day ends. If the bot was off at midnight,
  it posts when it starts, on the same day.
- If WhatsApp never confirms a post, it is marked `unconfirmed` and not resent, to avoid duplicates.
- If someone submits the form twice with the same student ID, the latest entry wins.
- 29 February birthdays are posted on 28 February in non-leap years.

## Note

This uses [Baileys](https://github.com/WhiskeySockets/Baileys), an unofficial WhatsApp Web library.
WhatsApp can restrict numbers that use it, so use a spare number, not your personal one.
Keep `auth/`, `.env` and `service-account.json` private.
