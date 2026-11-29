#!/usr/bin/env python3
"""poedata.py - the small, shared Path of Exile 1 reference tables.

Used by `xml-patch.py` (class/ascendancy validity) and `intake.py` (archetype
conflicts). Keeping one copy means the two scripts cannot disagree about which
ascendancy belongs to which class.

The archetype compatibility table is deliberately conservative: an ascendancy
is compatible when its mechanics support the archetype, not when a famous build
happened to use it once. `Ascendant` accepts everything because it can pick
nodes from every class. A conflict is a preference conflict, not a rule of the
game: `intake.py --force` proceeds and records it.
"""

from __future__ import annotations

# Class -> ascendancies, exactly the PoE 1 ladder.
CLASSES = {
    "Witch": {"Occultist", "Necromancer", "Elementalist"},
    "Marauder": {"Juggernaut", "Berserker", "Chieftain"},
    "Ranger": {"Deadeye", "Raider", "Pathfinder"},
    "Duelist": {"Slayer", "Gladiator", "Champion"},
    "Templar": {"Inquisitor", "Hierophant", "Guardian"},
    "Shadow": {"Assassin", "Trickster", "Saboteur"},
    "Scion": {"Ascendant"},
}

# Archetype -> the words a player or a note may use for it.
ARCHETYPES = {
    "melee": {
        "name": "Melee attack",
        "aliases": ("melee", "attack", "slam", "strike", "cyclone", "boneshatter",
                    "sunder", "sweep", "lacerate", "double strike"),
    },
    "bow": {
        "name": "Bow or wand attack",
        "aliases": ("bow", "wand", "archer", "ranger", "lightning arrow", "toxic rain",
                    "ice shot", "caustic arrow", "kinetic"),
    },
    "caster": {
        "name": "Spell caster",
        "aliases": ("caster", "spell", "spells", "self-cast", "selfcast", "mage",
                    "arc", "ice nova", "lightning nova", "fireball", "essence drain"),
    },
    "minion": {
        "name": "Minion",
        "aliases": ("minion", "minions", "summon", "summoner", "necromancer",
                    "skeletons", "zombies", "spectres", "golems"),
    },
    "totem": {
        "name": "Totem",
        "aliases": ("totem", "totems", "ballista"),
    },
    "trap": {
        "name": "Trap or mine",
        "aliases": ("trap", "traps", "mine", "mines", "saboteur"),
    },
    "brand": {
        "name": "Brand",
        "aliases": ("brand", "brands", "armageddon brand", "storm brand"),
    },
    "dot": {
        "name": "Damage over time",
        "aliases": ("dot", "damage over time", "ignite", "bleed", "poison",
                    "cold dot", "essence drain", "righteous fire", "rf"),
    },
}

# Ascendancy -> archetypes its mechanics actually support.
ASCENDANCY_ARCHETYPES = {
    "Juggernaut": {"melee", "dot"},
    "Berserker": {"melee"},
    "Chieftain": {"melee", "totem", "dot"},
    "Occultist": {"caster", "dot", "minion"},
    "Necromancer": {"minion", "caster"},
    "Elementalist": {"caster", "dot", "totem"},
    "Inquisitor": {"caster", "melee", "totem"},
    "Hierophant": {"totem", "caster"},
    "Guardian": {"minion", "melee"},
    "Deadeye": {"bow"},
    "Raider": {"bow", "melee"},
    "Pathfinder": {"bow", "dot"},
    "Slayer": {"melee"},
    "Gladiator": {"melee"},
    "Champion": {"melee", "bow"},
    "Assassin": {"melee", "caster"},
    "Trickster": {"melee", "dot", "caster"},
    "Saboteur": {"trap", "caster"},
    "Ascendant": set(ARCHETYPES),
}

# Free-text markers that mean the request is Path of Exile 2.
POE2_MARKERS = ("poe2", "poe 2", "path of exile 2", "path of exile ii", "exile 2")


def class_for_ascendancy(ascendancy):
    for class_name, ascendancies in CLASSES.items():
        if ascendancy in ascendancies:
            return class_name
    return None


def normalize_archetype(text):
    """Canonical archetype id for free text, or None."""
    needle = str(text or "").strip().lower()
    if not needle:
        return None
    if needle in ARCHETYPES:
        return needle
    for archetype, spec in ARCHETYPES.items():
        for alias in spec["aliases"]:
            if alias in needle:
                return archetype
    return None


def preferred_archetype(ascendancy):
    """The first archetype in declared order that the ascendancy supports."""
    supported = ASCENDANCY_ARCHETYPES.get(ascendancy, set())
    for archetype in ARCHETYPES:
        if archetype in supported:
            return archetype
    return None


def ascendancies_for(archetype):
    """Ascendancies compatible with an archetype, grouped by class."""
    return {class_name: sorted(asc for asc in ascendancies
                               if archetype in ASCENDANCY_ARCHETYPES.get(asc, set()))
            for class_name, ascendancies in CLASSES.items()}


def is_poe2(request):
    text = " ".join(str(value) for value in request.values()).lower() if isinstance(
        request, dict) else str(request).lower()
    return any(marker in text for marker in POE2_MARKERS)
