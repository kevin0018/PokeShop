# Trainer adventure

[English](adventure.md) · [Español](adventure.es.md)

The adventure is a private, single-player Kanto challenge alongside the public catalog and demonstration cart. Trainers receive 1,000 fictional credits once, buy Pokémon for their permanent collection, select an ordered team of up to six, and challenge six gyms. The first team member leads each battle. Pokémon recover and PP reset when a new battle starts. Defeat or surrender costs no credits.

[![Actual local battle interface](adventure.png)](adventure.png)

[Mobile interface](adventure-mobile.png) · [Trainer shop](catalog-trainer.png) · [Visitor atlas](catalog-visitor.png). These local screenshots use a sample catalog and a fictional trainer.

[Gym leaders](gyms.png) · [Gyms on mobile](gyms-mobile.png). Each gym uses its type palette and a classic trainer PNG from [Pokémon Showdown's trainer sprites](https://play.pokemonshowdown.com/sprites/trainers/). Trainer artwork belongs to its respective rights holders. A portrait failure leaves the leader name and gym controls available.

[Pokémon Center](center.png) · [Collection PC](collection-pc.png)

## Access and deployment

For local development, apply the migrations and create an invitation.

```sh
docker compose exec backend alembic upgrade head
docker compose exec backend python -m src.adventure.invitations --hours 72
# Optional: revoke an unused invitation
# docker compose exec backend python -m src.adventure.invitations --revoke CODE
```

For production, follow the [deployment runbook](deployment.md#server-paths-and-operation). Back up the database, build the release images and run `dc run --rm --no-deps backend alembic upgrade head` from the new release directory before starting the updated API.

Give the printed code directly to the visitor. Do not publish it in the portfolio or commit it. Only the SHA-256 digest is stored. Codes expire, are single-use, and can be revoked before redemption. Issuance is available only through the owner CLI. Revoking an invitation does not disable an already registered account.

Set `ALLOWED_ORIGINS` to the exact public frontend origin(s), including the HTTPS scheme, in production. `ENVIRONMENT=production` enables Secure cookies. Sessions last seven days, are stored as digests, and use HttpOnly/SameSite=Strict cookies scoped to the adventure API. Authenticated writes require the CSRF token from `GET /session` or `GET /me`. `GET /session` returns `null` for guests. Passwords use salted scrypt. Login and registration share persistent limits of 20 attempts per 15 minutes by network peer and username. Behind the existing frontend proxy the peer bucket is shared; forwarded client headers are deliberately not trusted. Password reset and email verification are outside this invitation-only version.

## Rules and economy

In **Gyms**, focus a city to inspect its leader. Select an unlocked city to battle. Open **Battle replays** to choose a finished battle, step through its turns or start and pause playback.

- In `/catalogo`, visitors browse an illustrated atlas with up to three Pokémon per spread and fictional euro prices. Signed-in trainers select a species on the shop shelves, inspect its details at the counter and add it to their trainer cart. The shop displays 12 choices per page on larger screens and six on phones. Search, filters, sorting and pagination stay in the URL.
- The shop defaults to the 26 playable species. Turn off the playable filter to see the full catalog, including unavailable species. Prices and the budget filter use server-provided credits. Confirm the whole order in the cart. Guest and trainer carts are separate. Each trainer can own one of each species. No trading or real payments.
- Credit price is `100 + 2 × max(0, sum(base stats) − 250)`, rounded to the nearest ten, with a minimum of 100. This is independent of the catalog's euro demonstration prices and shared fictional stock. It is an initial balancing policy, not a competitive valuation.
- Apply migrations `005` and `006` before updating the API. New and existing companions start at level 50. Every win, including practice, adds one level to the battle roster up to 56. New levels take effect in the next battle. Losses and withdrawals grant no levels. Gym levels remain 28, 34, 38, 42, 46 and 50.
- Save the team and open **Pokémon Center → Evolutions**. The three starter families can evolve at levels 51 and 53. At 52 Pikachu can become Raichu and Eevee can become Vaporeon, Jolteon or Flareon. Evolution is optional and permanent. Stages unlocked at levels 51, 52 and 53 cost 50, 100 and 150 fictional credits respectively, even for higher-level companions. The confirmation shows the current balance, cost and remaining balance. It keeps the level, team slot and original sale value. The server rejects duplicate species and changes during battle.
- Implemented: physical/special damage, STAB, modern type effectiveness (including dual types/immunity), speed, move priority, accuracy, PP, switching and Struggle with recoil. Equal speed/priority uses a server-side random tie-break. Opponents choose the move with the greatest estimated damage adjusted for accuracy.
- Moves show effect chances. Only damaging hits against surviving, unaffected targets can inflict a condition. Poison removes 1/8 of max HP at turn end. Burn removes 1/16 and halves physical damage dealt. Both ticks round down with a minimum of 1. Paralysis halves speed and has a 25% chance to prevent an attack without spending PP. Poison and Steel types cannot be poisoned, Fire types cannot burn and Electric types cannot be paralyzed.
- Conditions persist on the bench without dealing damage and clear at the next battle. Mega Drain heals half the damage actually dealt, at least 1 on a damaging hit and capped at max HP. Passive abilities, items and critical hits are outside this ruleset. Move probabilities and teams live in `backend/src/adventure/content.py`.
- Fainted Pokémon are replaced by the next healthy member in team order. Switching voluntarily spends the turn. All-PP exhaustion permits Struggle. A simultaneous wipe is a trainer loss.
- Gyms unlock sequentially. First victories grant a medal and 150/200/250/300/350/400 credits respectively. Rematches are free practice and grant no additional credits. The unique medal constraint prevents repeated reward claims.

Selling from the collection requires confirmation and returns half the original paid price, rounded down. The server removes the Pokémon from both collection and saved team. Sales are blocked during active battles. Checkout validates every cart line and available credits in one transaction; any failure rolls back all lines. Migration `004` adds durable, trainer-scoped receipts for checkout and sales. Retrying the same request after a lost response returns the original receipt without charging or refunding again. Draft carts persist per trainer in browser storage; they do not grant ownership.

Each gym has its own pixel-art setting. The leader portrait, HP gauges and status conditions appear on the field. Select the turn number to open the battle history. Short landscape screens place the controls to the right of the field. Reloading resumes the battle. Returning to the gyms restores navigation. Reduced motion skips the entrance and shows the turn result immediately.

`/aventura` opens the Pokémon Center with **My team** already visible. Links to `/aventura?tab=team` open the same Center. If a battle is in progress, it resumes on entry.

Select **Healing** to walk to the counter. The checkup starts on arrival. It starts immediately if the trainer is already there or reduced motion is enabled. The nurse confirms the result in the lobby and each team card shows HP, total PP and any status condition. The authenticated, read-only request to `GET /api/v1/adventure/recovery` uses the same lineup preparation as battle entry. Recovery happens automatically at the start of each battle. Save or undo team edits before checking again.

Open **Adventure help** (?) for keyboard shortcuts and battle rules. Drag Pokémon, use the 44 px arrow buttons or press Alt + left or right arrow on a focused slot to reorder the team. The first Pokémon leads the battle. Select **Save team** to keep your changes. Reloading restores the last saved order. Team edits and checkups are disabled during battle.

## Authority and recovery

The PC organizes the collection into boxes of 30. Removing a team member, including dragging one to a box, opens a **Send to PC** confirmation with **Cancel** focused. The Pokémon stays in your collection. Closing the PC keeps the draft. **Save team** updates the roster and displays the save status alongside the controls. After a connection failure, the app checks the saved roster before allowing a retry. **Sell** has its own confirmation with the refund amount and removes the Pokémon from the collection.

The API accepts only intents. It loads prices, balances, ownership, moves and opponent decisions itself. Trainer row locks serialize purchases, team updates and battles. Each battle holds a server-side snapshot and revision; stale/replayed turns return 409. One active battle per trainer is enforced by a partial unique index. Ownership is checked on every battle read/write. Battles persist across reloads and login; animation does not control outcomes or rewards.

The browser renders ordered server events and the final authoritative state. If a response is lost, refresh the trainer/battle before retrying. The old demonstration cart does not grant ownership and is never submitted as an adventure purchase.

## Verification

The turn indicator opens a battle history grouped by resolved turn, with the player or gym leader identified for each action. The server stores this history in the battle snapshot, so reloads preserve it and rejected duplicate turns do not add entries. Existing snapshots can recover their last stored turn; earlier overwritten events cannot be reconstructed.

Under `/api/v1/adventure`, `POST /evolutions` requires `pokemon_id`, `target_id`, the quoted `cost` and a UUID `request_id`. Migration `006` extends the transaction ledger for this operation. The API checks the server price and available funds before changing the species, deducting credits and recording a receipt in one transaction. Retrying the same confirmation returns the existing receipt. Downgrading to `005` preserves prior receipts and blocks new evolution receipts. Turn revisions protect level gains and the trainer lock serializes evolution with checkout and sales. `GET /battles` lists ten of the signed-in trainer’s completed battles per page. Pass the last ID as `before` to fetch older results. `GET /battles/{id}` supplies the recorded events for playback without rolling again or granting rewards. Existing snapshots retain their original moves. Incomplete recordings show only the available events.

Local checks of `0396973` on 27 December 2026 passed 55 Chromium tests and 29 frontend unit tests. A selection of 59 API and backend tests passed against disposable databases. Browser coverage includes registration, purchases, team persistence, battle reload, language changes, 320/375/414/768/1280 px layouts, first victory and unlocking, evolution with credits, battle replays, logout/login and recovery of a committed attack after a lost response. A seeded test using imported Kanto base stats verifies an affordable route through all six gyms.

Run API tests against a separately created, migrated database whose name starts with `adventure_test`. The suite truncates adventure tables and writes biological fixtures there; never point it at a real catalog database.

```sh
# Configure POSTGRES_DB=adventure_test_<suffix> in the test process only.
python -m unittest tests.test_adventure tests.test_effects -v
```

The browser integration test also requires a disposable database and a new invitation:

```sh
PLAYWRIGHT_BASE_URL=http://localhost:5173 PLAYWRIGHT_ADVENTURE_CODE='<single-use-code>' pnpm --dir frontend test:e2e
```

Without that environment variable, the adventure registration test is skipped. Set `PLAYWRIGHT_CHANNEL=chrome` to use installed Chrome instead of Playwright Chromium. Keep invitation values and Playwright traces out of Git.

The suite verifies actual PostgreSQL transactions, single-use invitation redemption, hashing, authentication, CSRF/origin checks, concurrent purchases, server-calculated prices, team ownership, battle recovery/revisions and one-time rewards. Sprite assets come from [PokeAPI/sprites](https://github.com/PokeAPI/sprites); characters and names belong to their respective owners. This remains a noncommercial portfolio demonstration.
