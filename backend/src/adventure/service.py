"""Transactional application operations. All writes lock the trainer first."""
import asyncio
import hmac
import json
import secrets
import uuid

from fastapi import HTTPException
from sqlalchemy import text

from .battle import fighter, resolve_turn
from .content import (
    EVOLUTION_COSTS,
    EVOLUTIONS,
    GYMS,
    MAX_LEVEL,
    SHOP_IDS,
    credit_price,
)
from .security import (
    SESSION_SECONDS,
    csrf_token,
    digest,
    hash_password,
    verify_password,
)


def fail(code, status=409):
    raise HTTPException(status, code)


async def find_session(conn, token, lock=False):
    if not token:
        return None
    trainer = (
        (
            await conn.execute(
                text(
                    """
        SELECT t.* FROM trainers t JOIN trainer_sessions s ON s.trainer_id=t.id
        WHERE s.token_hash=:token AND s.expires_at > now()
    """
                    + (" FOR UPDATE OF t" if lock else "")
                ),
                {"token": digest(token)},
            )
        )
        .mappings()
        .first()
    )
    return dict(trainer) if trainer else None


async def session(conn, token, lock=False):
    trainer = await find_session(conn, token, lock)
    if not trainer:
        fail("signInRequired", 401)
    return trainer


async def throttle(engine, key):
    # Persist across workers/restarts, including failed requests.
    async with engine.begin() as conn:
        await conn.execute(
            text(
                "DELETE FROM auth_attempts WHERE window_start < now() - interval '15 minutes'"
            )
        )
        count = await conn.scalar(
            text(
                """
            INSERT INTO auth_attempts(key,attempts) VALUES (:key,1)
            ON CONFLICT(key) DO UPDATE SET attempts=auth_attempts.attempts+1
            RETURNING attempts
        """
            ),
            {"key": digest(key)},
        )
    if count > 20:
        fail("tooManyAttempts", 429)


async def new_session(conn, trainer_id):
    token = secrets.token_urlsafe(32)
    await conn.execute(text("DELETE FROM trainer_sessions WHERE expires_at <= now()"))
    await conn.execute(
        text(
            """
        INSERT INTO trainer_sessions(token_hash,trainer_id,expires_at)
        VALUES (:token,:id,now() + :seconds * interval '1 second')
    """
        ),
        {"token": digest(token), "id": trainer_id, "seconds": SESSION_SECONDS},
    )
    return token


async def register(engine, username, password, invitation):
    encoded = await asyncio.to_thread(hash_password, password)
    async with engine.begin() as conn:
        valid = (
            await conn.execute(
                text(
                    """
            SELECT code_hash FROM invitations WHERE code_hash=:code AND expires_at > now()
            AND used_by IS NULL AND NOT revoked FOR UPDATE
        """
                ),
                {"code": digest(invitation)},
            )
        ).first()
        if not valid:
            fail("invalidInvitation", 403)
        trainer_id = uuid.uuid4()
        created = await conn.scalar(
            text(
                """
            INSERT INTO trainers(id,username,password_hash) VALUES (:id,:username,:password)
            ON CONFLICT(username) DO NOTHING RETURNING id
        """
            ),
            {"id": trainer_id, "username": username, "password": encoded},
        )
        if not created:
            fail("usernameTaken")
        await conn.execute(
            text("UPDATE invitations SET used_by=:id WHERE code_hash=:code"),
            {"id": trainer_id, "code": digest(invitation)},
        )
        return await new_session(conn, trainer_id)


async def login(engine, username, password):
    async with engine.connect() as conn:
        trainer = (
            (
                await conn.execute(
                    text(
                        "SELECT id,password_hash FROM trainers WHERE username=:username"
                    ),
                    {"username": username},
                )
            )
            .mappings()
            .first()
        )
    # A dummy hash follows the same expensive path for unknown usernames.
    encoded = (
        trainer["password_hash"] if trainer else "scrypt$" + "00" * 16 + "$" + "00" * 64
    )
    valid = await asyncio.to_thread(verify_password, password, encoded)
    if not valid or not trainer:
        fail("invalidCredentials", 401)
    async with engine.begin() as conn:
        return await new_session(conn, trainer["id"])


async def pokemon_data(conn, ids):
    if not ids:
        return []
    rows = (
        await conn.execute(
            text("SELECT id,data FROM pokemon WHERE id=ANY(:ids)"), {"ids": ids}
        )
    ).mappings()
    indexed = {row["id"]: dict(row["data"], id=row["id"]) for row in rows}
    return [indexed[i] for i in ids if i in indexed and indexed[i].get("stats")]


def shop_item(pokemon):
    return {
        "id": pokemon["id"],
        "name": pokemon["name"],
        "names": pokemon.get("names", {}),
        "types": pokemon["types"],
        "image_url": pokemon.get("image_url", ""),
        "price": credit_price(pokemon),
        "stats": pokemon["stats"],
    }


async def collection_rows(conn, trainer_id):
    rows = (
        await conn.execute(
            text(
                """
            SELECT pokemon_id,price,level FROM trainer_collection
            WHERE trainer_id=:id ORDER BY purchased_at,pokemon_id
        """
            ),
            {"id": trainer_id},
        )
    ).mappings()
    return {row["pokemon_id"]: row for row in rows}


def companion(pokemon, owned):
    row = owned[pokemon["id"]]
    minimum, targets = EVOLUTIONS.get(pokemon["id"], (None, ()))
    return dict(
        shop_item(pokemon),
        sale_price=row["price"] // 2,
        level=row["level"],
        evolutions=[
            {
                "id": target,
                "level": minimum,
                "cost": EVOLUTION_COSTS[minimum],
                "ready": row["level"] >= minimum and target not in owned,
            }
            for target in targets
        ],
    )


async def profile(conn, trainer, token):
    owned = await collection_rows(conn, trainer["id"])
    medals = list(
        (
            await conn.execute(
                text(
                    "SELECT gym_id FROM gym_medals WHERE trainer_id=:id ORDER BY gym_id"
                ),
                {"id": trainer["id"]},
            )
        ).scalars()
    )
    battle = (
        await conn.execute(
            text(
                "SELECT id FROM trainer_battles WHERE trainer_id=:id ORDER BY created_at DESC LIMIT 1"
            ),
            {"id": trainer["id"]},
        )
    ).scalar()
    return {
        "username": trainer["username"],
        "credits": trainer["credits"],
        "team": trainer["team"],
        "collection": [
            companion(p, owned) for p in await pokemon_data(conn, list(owned))
        ],
        "medals": medals,
        "csrf_token": csrf_token(token),
        "battle_id": str(battle) if battle else None,
    }


def require_csrf(token, header):
    if not header or not hmac.compare_digest(csrf_token(token), header):
        fail("invalidCsrf", 403)


async def require_idle(conn, trainer_id):
    if await conn.scalar(
        text("SELECT 1 FROM trainer_battles WHERE trainer_id=:id AND status='active'"),
        {"id": trainer_id},
    ):
        fail("battleInProgress")


async def buy(conn, trainer, pokemon_id):
    if pokemon_id not in SHOP_IDS:
        fail("pokemonUnavailable", 404)
    data = await pokemon_data(conn, [pokemon_id])
    if not data:
        fail("pokemonUnavailable", 404)
    price = credit_price(data[0])
    if await conn.scalar(
        text(
            "SELECT 1 FROM trainer_collection WHERE trainer_id=:id AND pokemon_id=:pokemon"
        ),
        {"id": trainer["id"], "pokemon": pokemon_id},
    ):
        fail("alreadyOwned")
    if trainer["credits"] < price:
        fail("notEnoughCredits")
    await conn.execute(
        text(
            "INSERT INTO trainer_collection(trainer_id,pokemon_id,price) VALUES (:id,:pokemon,:price)"
        ),
        {"id": trainer["id"], "pokemon": pokemon_id, "price": price},
    )
    await conn.execute(
        text("UPDATE trainers SET credits=credits-:price WHERE id=:id"),
        {"price": price, "id": trainer["id"]},
    )


async def save_team(conn, trainer, ids):
    await require_idle(conn, trainer["id"])
    owned = set(
        (
            await conn.execute(
                text("SELECT pokemon_id FROM trainer_collection WHERE trainer_id=:id"),
                {"id": trainer["id"]},
            )
        ).scalars()
    )
    if len(ids) > 6 or len(ids) != len(set(ids)) or not set(ids) <= owned:
        fail("invalidTeam", 422)
    await conn.execute(
        text("UPDATE trainers SET team=CAST(:team AS jsonb) WHERE id=:id"),
        {"team": json.dumps(ids), "id": trainer["id"]},
    )


async def receipt(conn, trainer, request_id, kind, ids):
    previous = (
        (
            await conn.execute(
                text(
                    "SELECT kind,pokemon_ids,result FROM trainer_transactions WHERE trainer_id=:id AND request_id=:request"
                ),
                {"id": trainer["id"], "request": request_id},
            )
        )
        .mappings()
        .first()
    )
    if previous:
        if previous["kind"] != kind or previous["pokemon_ids"] != ids:
            fail("invalidTransaction", 409)
        return previous["result"]


async def record_receipt(conn, trainer, request_id, kind, ids, result):
    await conn.execute(
        text(
            "INSERT INTO trainer_transactions(trainer_id,request_id,kind,pokemon_ids,result) VALUES (:id,:request,:kind,CAST(:ids AS jsonb),CAST(:result AS jsonb))"
        ),
        {
            "id": trainer["id"],
            "request": request_id,
            "kind": kind,
            "ids": json.dumps(ids),
            "result": json.dumps(result),
        },
    )
    return result


async def checkout(conn, trainer, ids, request_id):
    if len(ids) != len(set(ids)) or not set(ids) <= set(SHOP_IDS):
        fail("invalidCart", 422)
    previous = await receipt(conn, trainer, request_id, "checkout", ids)
    if previous:
        return previous
    total = 0
    # The surrounding transaction rolls everything back if any line fails.
    for pokemon_id in ids:
        before = trainer["credits"]
        await buy(conn, trainer, pokemon_id)
        trainer["credits"] = await conn.scalar(
            text("SELECT credits FROM trainers WHERE id=:id"), {"id": trainer["id"]}
        )
        total += before - trainer["credits"]
    return await record_receipt(
        conn, trainer, request_id, "checkout", ids, {"ok": True, "total": total}
    )


async def sell(conn, trainer, pokemon_id, request_id):
    previous = await receipt(conn, trainer, request_id, "sale", [pokemon_id])
    if previous:
        return previous
    await require_idle(conn, trainer["id"])
    paid = await conn.scalar(
        text(
            "SELECT price FROM trainer_collection WHERE trainer_id=:id AND pokemon_id=:pokemon"
        ),
        {"id": trainer["id"], "pokemon": pokemon_id},
    )
    if paid is None:
        fail("pokemonNotOwned", 404)
    refund = paid // 2
    await conn.execute(
        text(
            "DELETE FROM trainer_collection WHERE trainer_id=:id AND pokemon_id=:pokemon"
        ),
        {"id": trainer["id"], "pokemon": pokemon_id},
    )
    await conn.execute(
        text(
            "UPDATE trainers SET credits=credits+:refund, team=CAST(:team AS jsonb) WHERE id=:id"
        ),
        {
            "id": trainer["id"],
            "refund": refund,
            "team": json.dumps([p for p in trainer["team"] if p != pokemon_id]),
        },
    )
    return await record_receipt(
        conn, trainer, request_id, "sale", [pokemon_id], {"ok": True, "refund": refund}
    )


async def evolve(conn, trainer, source, target, confirmed_cost, request_id):
    ids = [source, target]
    previous = await receipt(conn, trainer, request_id, "evolution", ids)
    if previous:
        if previous["cost"] != confirmed_cost:
            fail("invalidTransaction")
        return previous
    await require_idle(conn, trainer["id"])
    owned = await collection_rows(conn, trainer["id"])
    if source not in owned:
        fail("pokemonNotOwned", 404)
    minimum, targets = EVOLUTIONS.get(source, (None, ()))
    if target not in targets or owned[source]["level"] < minimum:
        fail("invalidEvolution", 422)
    if target in owned:
        fail("alreadyOwned")
    cost = EVOLUTION_COSTS[minimum]
    if confirmed_cost != cost:
        fail("evolutionPriceChanged")
    if trainer["credits"] < cost:
        fail("notEnoughEvolutionCredits")
    if not await pokemon_data(conn, [target]):
        fail("catalogNotReady", 503)

    # Replace the species in place. Training, purchase date and refund basis survive.
    await conn.execute(
        text(
            """
            UPDATE trainer_collection SET pokemon_id=:target
            WHERE trainer_id=:id AND pokemon_id=:source
        """
        ),
        {"id": trainer["id"], "target": target, "source": source},
    )
    team = [target if i == source else i for i in trainer["team"]]
    await conn.execute(
        text(
            "UPDATE trainers SET credits=credits-:cost, team=CAST(:team AS jsonb) WHERE id=:id"
        ),
        {"id": trainer["id"], "team": json.dumps(team), "cost": cost},
    )
    return await record_receipt(
        conn, trainer, request_id, "evolution", ids, {"ok": True, "cost": cost}
    )


def battle_response(row):
    state = row["state"]
    return {
        "id": str(row["id"]),
        "gym_id": row["gym_id"],
        "revision": row["revision"],
        **state,
        "history": state.get(
            "history",
            [{"turn": max(1, state["turn"] - 1), "events": state["events"]}]
            if state.get("events")
            else [],
        ),
    }


async def player_roster(conn, trainer):
    """Prepare a fresh lineup in saved order at each companion's trained level."""
    ids = trainer["team"]
    if not ids:
        return []
    owned = await collection_rows(conn, trainer["id"])
    if not set(ids) <= owned.keys():
        fail("invalidTeam", 422)
    players = await pokemon_data(conn, ids)
    if len(players) != len(ids):
        fail("catalogNotReady", 503)
    return [fighter(p, owned[p["id"]]["level"]) for p in players]


async def recovery(conn, trainer):
    await require_idle(conn, trainer["id"])
    players = await player_roster(conn, trainer)
    return {
        "items": [
            {
                "id": player["id"],
                "hp": player["hp"],
                "max_hp": player["max_hp"],
                "pp": sum(move["pp"] for move in player["moves"]),
                "max_pp": sum(move["max_pp"] for move in player["moves"]),
                "condition": player["condition"],
            }
            for player in players
        ]
    }


async def start_battle(conn, trainer, gym_id):
    await require_idle(conn, trainer["id"])
    if gym_id not in range(1, 7):
        fail("gymUnavailable", 404)
    medals = set(
        (
            await conn.execute(
                text("SELECT gym_id FROM gym_medals WHERE trainer_id=:id"),
                {"id": trainer["id"]},
            )
        ).scalars()
    )
    if not set(range(1, gym_id)) <= medals:
        fail("gymLocked", 403)
    gym = GYMS[gym_id - 1]
    players = await player_roster(conn, trainer)
    if not players:
        fail("emptyTeam", 422)
    opponents = await pokemon_data(conn, gym["pokemon"])
    if len(opponents) != len(gym["pokemon"]):
        fail("catalogNotReady", 503)
    state = {
        "status": "active",
        "turn": 1,
        "player": players,
        "opponent": [fighter(p, gym["level"]) for p in opponents],
        "player_active": 0,
        "opponent_active": 0,
        "events": [],
        "history": [],
        "reward": 0,
    }
    battle_id = uuid.uuid4()
    await conn.execute(
        text(
            "INSERT INTO trainer_battles(id,trainer_id,gym_id,status,state) VALUES (:id,:trainer,:gym,'active',CAST(:state AS jsonb))"
        ),
        {
            "id": battle_id,
            "trainer": trainer["id"],
            "gym": gym_id,
            "state": json.dumps(state),
        },
    )
    return battle_response(
        {"id": battle_id, "gym_id": gym_id, "revision": 0, "state": state}
    )


async def battle_archive(conn, trainer_id, before=None):
    # Only list summaries. Load a single snapshot through the existing ownership check.
    cursor = (
        """
        AND (created_at,id) < (
            SELECT created_at,id FROM trainer_battles
            WHERE trainer_id=:trainer AND id=:before AND status!='active'
        )
    """
        if before
        else ""
    )
    rows = (
        (
            await conn.execute(
                text(
                    """
            SELECT id,gym_id,status,created_at,revision
            FROM trainer_battles WHERE trainer_id=:trainer AND status!='active'
        """
                    + cursor
                    + " ORDER BY created_at DESC,id DESC LIMIT 11"
                ),
                {"trainer": trainer_id, "before": before},
            )
        )
        .mappings()
        .all()
    )
    return {"items": [dict(row) for row in rows[:10]], "more": len(rows) > 10}


async def battle_row(conn, trainer_id, battle_id, lock=False):
    row = (
        (
            await conn.execute(
                text(
                    "SELECT * FROM trainer_battles WHERE id=:battle AND trainer_id=:id"
                    + (" FOR UPDATE" if lock else "")
                ),
                {"battle": battle_id, "id": trainer_id},
            )
        )
        .mappings()
        .first()
    )
    if not row:
        fail("battleNotFound", 404)
    return row


async def turn(conn, trainer, battle_id, revision, action):
    row = await battle_row(conn, trainer["id"], battle_id, lock=True)
    if row["revision"] != revision:
        fail("staleTurn")
    try:
        state = resolve_turn(row["state"], action)
    except ValueError as error:
        fail(str(error), 422)
    if state["status"] == "won":
        # A revision can finish only once. Train the snapshot roster, never later purchases.
        trained = await conn.execute(
            text(
                """
                UPDATE trainer_collection SET level=level+1
                WHERE trainer_id=:id AND pokemon_id=ANY(:ids) AND level < :cap
                RETURNING pokemon_id,level
            """
            ),
            {
                "id": trainer["id"],
                "ids": [p["id"] for p in state["player"]],
                "cap": MAX_LEVEL,
            },
        )
        levels = dict(trained.all())
        state["level_ups"] = [
            {"id": p["id"], "level": levels[p["id"]]}
            for p in state["player"]
            if p["id"] in levels
        ]
        reward = GYMS[row["gym_id"] - 1]["reward"]
        awarded = await conn.scalar(
            text(
                """
            INSERT INTO gym_medals(trainer_id,gym_id,reward) VALUES (:id,:gym,:reward)
            ON CONFLICT DO NOTHING RETURNING reward
        """
            ),
            {"id": trainer["id"], "gym": row["gym_id"], "reward": reward},
        )
        if awarded:
            state["reward"] = reward
            await conn.execute(
                text("UPDATE trainers SET credits=credits+:reward WHERE id=:id"),
                {"id": trainer["id"], "reward": reward},
            )
    await conn.execute(
        text(
            "UPDATE trainer_battles SET state=CAST(:state AS jsonb),status=:status,revision=revision+1 WHERE id=:id"
        ),
        {"state": json.dumps(state), "status": state["status"], "id": battle_id},
    )
    return battle_response(
        {
            "id": battle_id,
            "gym_id": row["gym_id"],
            "revision": revision + 1,
            "state": state,
        }
    )
