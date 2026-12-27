"""Secondary effects with controlled random rolls and synthetic combatants."""
import random
import unittest
from unittest.mock import Mock

from src.adventure.battle import damage, fighter, resolve_turn
from src.adventure.content import move_data


def member(number, kind, move):
    stats = dict.fromkeys(
        ["hp", "speed", "attack", "defense", "special-attack", "special-defense"], 50
    )
    result = fighter({"id": number, "name": "Test", "types": [kind], "stats": stats})
    result["moves"] = [move_data(move)]
    return result


def encounter(move="sludge", target="normal"):
    lead = member(1, "normal", move)
    lead["stats"]["speed"] = 80
    return {
        "status": "active",
        "turn": 1,
        "player": [lead],
        "player_active": 0,
        "opponent": [member(7, target, "tackle")],
        "opponent_active": 0,
    }


def play(state, roll=1):
    rng = Mock()
    rng.random.return_value = 0.5
    rng.randint.return_value = roll
    move = state["player"][state["player_active"]]["moves"][0]
    return resolve_turn(state, {"kind": "move", "move": move["id"]}, rng)


class EffectTests(unittest.TestCase):
    def test_seeded_turns_and_chance_boundary(self):
        state = encounter()
        action = {"kind": "move", "move": "sludge"}
        self.assertEqual(
            resolve_turn(state, action, random.Random(8)),
            resolve_turn(state, action, random.Random(8)),
        )
        self.assertIsNone(play(state, 31)["opponent"][0]["condition"])
        result = play(state, 30)
        events = result["events"]
        self.assertEqual(
            [e["kind"] for e in events],
            ["attack", "damage", "condition", "attack", "damage", "residual"],
        )
        self.assertEqual(events[-1]["amount"], 110 // 8)
        self.assertEqual(events[-1]["hp"], result["opponent"][0]["hp"])
        self.assertIsNone(state["opponent"][0]["condition"])

    def test_immunity_miss_ko_and_existing_condition(self):
        for move, target in [
            ("sludge", "veneno"),
            ("sludge", "acero"),
            ("ember", "fuego"),
            ("thunderbolt", "electrico"),
            ("thunderbolt", "tierra"),
        ]:
            result = play(encounter(move, target))
            self.assertIsNone(result["opponent"][0]["condition"])
        state = encounter()
        state["player"][0]["moves"][0]["accuracy"] = 0
        self.assertIsNone(play(state)["opponent"][0]["condition"])
        state = encounter()
        state["opponent"][0]["hp"] = 1
        self.assertIsNone(play(state)["opponent"][0]["condition"])
        state = encounter()
        state["opponent"][0]["condition"] = "burn"
        self.assertEqual(play(state)["opponent"][0]["condition"], "burn")

    def test_burn_only_weakens_physical_hits(self):
        state = encounter("ember")
        a, b = state["opponent"][0], state["player"][0]
        physical = damage(a, b, move_data("tackle"))
        special = damage(a, b, move_data("water-gun"))
        result = play(state)
        self.assertLess(result["events"][4]["amount"], physical)
        self.assertEqual(result["events"][-1]["amount"], 110 // 16)
        self.assertEqual(
            damage(result["opponent"][0], b, move_data("water-gun")), special
        )

    def test_paralysis_can_interrupt_before_pp_and_slows_next_turn(self):
        state = encounter("thunder-shock")
        self.assertEqual(play(state)["events"][-1]["kind"], "immobile")
        state["player"][0]["condition"] = "paralysis"
        result = play(state, 25)
        self.assertEqual(result["events"][0]["side"], "opponent")
        self.assertEqual(result["player"][0]["moves"][0]["pp"], 30)
        self.assertEqual(play(state, 26)["player"][0]["moves"][0]["pp"], 29)

    def test_switch_preserves_bench_condition_and_double_ko_is_loss(self):
        state = encounter("tackle")
        state["player"][0]["condition"] = "poison"
        state["player"].append(member(4, "normal", "ember"))
        result = resolve_turn(state, {"kind": "switch", "slot": 1}, random.Random(1))
        self.assertEqual(result["player"][0], state["player"][0])
        state["player"].pop()
        for side in ("opponent", "player"):
            active = state[side][0]
            active.update(condition="poison", hp=3)
            active["moves"][0]["accuracy"] = 0
        result = play(state)
        self.assertEqual(result["status"], "lost")
        self.assertEqual(
            [e["kind"] for e in result["events"]][-4:],
            ["residual", "residual", "faint", "faint"],
        )
        self.assertEqual(result["events"][-3]["amount"], 3)

    def test_drain_uses_actual_damage_and_caps_at_max_hp(self):
        state = encounter("mega-drain")
        state["opponent"][0]["hp"] = 9
        for hp, expected in [(109, 1), (50, 4)]:
            state["player"][0]["hp"] = hp
            result = play(state)
            self.assertEqual(result["events"][2]["kind"], "heal")
            self.assertEqual(result["player"][0]["hp"], hp + expected)

    def test_legacy_loadouts_keep_their_original_rules(self):
        state = encounter()
        del state["player"][0]["moves"][0]["effect"]
        del state["opponent"][0]["condition"]
        self.assertNotIn("condition", play(state)["opponent"][0])
