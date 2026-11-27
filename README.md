# Coy Discover

A mobile-first Discover tab for [Coy](https://app.getcoy.com). You swipe through people you might already know. A match exists only when both of you have liked each other. Until then, the app never says who liked you.

There is one logged-in user. No sign-in is required.

## Part A. Two features Coy should have

This is from using the live app at [app.getcoy.com](https://app.getcoy.com).

What I went through:

- **Phone OTP.** Login asks for a mobile number, defaults to India +91, and says “We'll text you a code. It's also how your crushes find you.” Send code stays disabled until the 18+ checkbox is ticked. I stopped before sending a code, because that texts a real phone. The logged-in crush list, email verification, and the in-app buy screen sit behind that step.
- **Invite code.** It is tucked under “Have an invite code?”. The helper text says it comes from a friend's link or a campus ambassador's link, and that it is used only if you are new.
- **How Coy works.** `/welcome` plays the product video and ends on “Add your crushes”, which returns to login when you are signed out.
- **Heads-up page and extra slots.** `/n` is what someone sees after “someone added you”. There are no profiles and no photos, and nothing is revealed unless they add you too. The slot prices are on that page. I looked and did not buy. The first 3 crushes are free. Launch prices are ₹49 for 1 (was ₹199), ₹129 for 3 (was ₹499, about ₹43 each), and ₹199 for 5 (was ₹799, about ₹40 each, marked best value). Inviting 3 friends who join and add a crush earns one slot. Payment is UPI, cards, and wallets via Cashfree. The logged-in `/buy` screen sends you back to OTP. Its copy says bought slots stay on the account (“You now have N slots, and they're yours to keep”) and the referral card sits on the same screen.
- **Adding a crush.** The add screen, which is behind login, says “phone, email, or both”, and either way it takes one slot. It previews the anonymous heads-up. Adding only an email in a country Coy cannot email says “We can't email heads-ups in your country yet, so they won't be told”, and the slot is still used. An optional Instagram username is offered so the heads-up can reach them. The privacy policy says that username is stored and never used to contact anyone.

### 1. A quiet add

When you add someone, choose “Send a heads-up” or “Keep it quiet” before the add is final.

Quiet means no WhatsApp, SMS, or email, and no increase in their admirer count or brag card. If they add you later, it is still a match at the same moment for both of you. The confirmation the sender sees has to be the same either way, so the choice cannot be used to test whether that person is already on Coy. Sending the heads-up should stay the default. That is how someone who has never heard of Coy finds out.

This is required because the heads-up is both the growth loop and a hint. Coy's own page says it never reveals who added you, “not through counts that would let someone work it out.” The message people actually receive can still say “2 people” or “3 people”, and the app can turn “N people have a crush on you” into a shareable card with a first name. On a campus, which is how the invite code is framed, “someone who has your number” plus a small count is often a small enough group to guess. Adding is already final so nobody can probe by adding and removing. A real crush should also be able to avoid creating the clue. Today, “they won't be told” only happens when email delivery fails, and that failure still uses a slot.

### 2. Verify every way someone can find you, at signup

Right after the OTP, ask for the other identifiers people already have, starting with a college email and a personal email, and verify each one with a code before it counts as a match key. Match if any verified identifier lines up, using the same keyed hash Coy already uses for phone numbers. Typing an email while adding someone must get the same response whether or not that email exists, so there is no “they're on Coy” answer.

If Instagram stays on the add-crush form, it has to become a match key under those same rules. The form says the username helps the heads-up arrive. The privacy policy says Coy never uses it to contact anyone.

This is required because the login screen treats the phone number as the way crushes find you, and everything else is easy to skip. Two people who like each other then miss each other when one of them types the email they actually have and the other only verified a phone. “Nothing happens” is the right outcome for a one-sided crush. It is the wrong outcome when the two people never shared an identifier Coy can match on. The signup screen asks for the phone and nothing else.

## Part B. The Discover tab

Home is your profile, your matches, and who you want to see. Discover is the deck.

### Stack

- Next.js (App Router) and React
- API routes, no separate server
- One JSON file for persistence (`data/db.json`, created on first run, not committed)
- Node's built-in test runner

### Run it

```bash
npm install
npm test
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). On a wide screen the app sits in a phone frame.

### What you can do

- Swipe right to like and left to pass. Drag the card, use the buttons, or use the arrow keys.
- Open a profile before deciding. Shared interests are highlighted.
- Filter by age, city or college, shared interests, and gender (everyone, women, or men). The same choice is on Home under “Show me”.
- Undo the last swipe. If that swipe created a match, the match goes away.
- Block or report someone. A report also blocks them. Unblock from Home.
- On a mutual match, say hi. Chat exists only after you both liked each other. Unmatch closes the chat and keeps them out of the deck.
- Edit your own profile on Home. Your interests are what “shared” is calculated from.
- Reset demo clears swipes, matches, chats, blocks, and filters.

Passed and liked profiles stay gone after a refresh.

### Demo

1. Discover opens on Meera Shah. Pass her.
2. Arjun Mehta is next. Like him. He already liked you, so you get “It's a match!”.
3. Say hi, or open Matches. Only Arjun is listed.
4. Refresh. Meera and Arjun stay gone. Arjun stays in Matches.
5. Like Zoya Khan. There is no match, and she does not appear in Matches.
6. Reset demo brings all 32 profiles back.

These profiles have already liked you. The list lives only in `data/seed.js` and in `data/db.json`. `GET /feed` and `GET /matches` never include it.

- Arjun Mehta
- Ananya Iyer
- Vikram Desai
- Leah D'Souza
- Niharika Rao
- Imaan Khan
- Simran Kaur
- Mira Kapoor

### API

| Method | Path | What it does |
| --- | --- | --- |
| `GET` | `/feed` | Profiles not yet swiped, after the saved filters. Public fields only, plus how many are unseen and whether undo is available. |
| `POST` | `/swipe` | Body `{ "profileId", "direction": "like" \| "pass" }`. Returns `{ matched, match }`. `match` is set only when it is mutual. |
| `GET` | `/matches` | Mutual matches, newest first, with the last chat line. |
| `GET`, `PUT` | `/me` | Your profile. Interests drive the shared highlights. |
| `GET`, `PUT` | `/filters` | Age range, city or college, shared interests, and who to show: `everyone`, `women`, or `men`. |
| `POST` | `/undo` | Takes back the last swipe, and the match that swipe created. |
| `POST` | `/block`, `/unblock` | Hide someone, or bring an unswiped person back. `GET /blocks` lists them. |
| `POST` | `/report` | Reason must be `fake`, `harassment`, `spam`, or `underage`. Also blocks them. |
| `POST` | `/unmatch` | Ends a match and its chat. They do not return to the deck. |
| `GET`, `POST` | `/messages` | Chat for one match (`?profileId=`). Returns 403 unless it is mutual. |
| `POST` | `/reset` | Restores the seeded deck. |

A second swipe on the same profile is `409`. A like with no like back returns `{ "matched": false, "match": null }` and does not appear in `/matches`.

### Tests

`npm test` covers mutual matching, the privacy rule, filters including gender, undo, block, report, chat before and after a match, persistence, and two swipes arriving together.
