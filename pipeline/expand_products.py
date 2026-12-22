#!/usr/bin/env python3
"""Give every article its own product picks, chosen for its topic.

43 of 81 articles had no `products:` at all and fell back to a category default,
which is why some pages carried only two affiliate links. This assigns each
article a topical set instead.

Picks are ordered by price, highest first. On Amazon Associates the commission is
a percentage, so the higher-priced item in a matched pair earns more per sale -
but every product here still has to match the article's subject, or it is not in
the list at all. Only queries that already resolved to a real /dp/ link in
data/amazon-picks.json are used, so nothing falls back to a search page.

    python3 pipeline/expand_products.py --dry-run
    python3 pipeline/expand_products.py
"""
from __future__ import annotations

import argparse
import json
import pathlib
import re

import yaml

POSTS = pathlib.Path("content/posts")
PICKS = pathlib.Path("data/amazon-picks.json")
MIN_PRODUCTS = 5

# query -> why it belongs in this article
CLUSTERS: dict[str, list[tuple[str, str]]] = {
    "cast_iron_care": [
        ("chainmail scrubber pan", "Lifts stuck food without taking seasoning with it."),
        ("cast iron pan scraper", "The cheapest fix for a burnt-on patch."),
        ("cast iron scrub brush stiff", "Stiff enough to clean, soft enough to leave the seasoning."),
        ("rust eraser for cast iron", "Takes surface rust off without a full strip."),
        ("food grade mineral oil", "Re-oils a dry pan after washing."),
        ("bar keepers friend cleanser", "For the stains that soap will not touch."),

        ("cast iron skillet lid 30cm", "Keeps splatter off the hob and heat in the pan."),
        ("cast iron handle cover silicone", "Stops a burn when you grab a hot handle."),    ],
    "cast_iron_cook": [
        ("lodge 12 inch cast iron skillet", "The size most recipes assume."),
        ("lodge cast iron skillet with lid 30cm", "A lid turns a skillet into a braiser."),
        ("lodge cast iron dutch oven", "For bread, stews and anything long and low."),
        ("oven thermometer stainless", "Cast iron runs hotter than the dial says."),
        ("infrared thermometer cooking", "Reads pan surface temperature in a second."),
        ("parchment paper baking sheets", "Stops dough sticking while seasoning is still young."),

        ("cast iron grill press", "Flattens bacon and burgers for even contact."),
        ("cast iron pizza pan", "Gives a crisp base in a domestic oven."),    ],
    "cast_iron_season": [
        ("lodge 12 inch cast iron skillet", "The pan most seasoning guides assume."),
        ("flaxseed oil food grade", "The oil the thin-coat method was written around."),
        ("food grade mineral oil", "For the handle and the outside, not the cooking face."),
        ("steel wool coarse", "Only needed if you are stripping back to bare iron."),
        ("fine steel wool 0000", "For spot repairs between full reseasons."),
        ("oven thermometer stainless", "Seasoning needs a real 230-260C, not a guess."),

        ("cast iron seasoning spray", "A thin, even coat without a cloth."),
        ("cast iron cleaning cloth lint free", "Leaves no fibres in the new seasoning."),    ],
    "carbon_steel_care": [
        ("steel wool coarse", "Removes rust without gouging the surface."),
        ("bar keepers friend cleanser", "Clears discolouration and burnt patches."),
        ("food grade mineral oil", "The maintenance coat after every wash."),
        ("lint free cloths kitchen", "Leaves no fibres in the oil film."),
        ("sandpaper 220 320 grit", "For pitting and heavy rust before reseasoning."),
        ("camellia oil knife", "Food-safe oil that will not go tacky."),

        ("carbon steel pan scrubber stainless", "Lifts stuck food without stripping seasoning."),
        ("carbon steel pan lid 26cm", "For shallow frying and resting meat."),    ],
    "carbon_steel_cook": [
        ("flat bottom carbon steel wok", "The shape that works on a domestic hob."),
        ("carbon steel wok spatula metal", "Thin edge gets under food without scratching."),
        ("wok lid 32cm", "For steaming and finishing off the heat."),
        ("stainless steel kitchen tongs", "The tool you will reach for most."),
        ("bamboo wok brush", "Cleans a hot wok with water only."),
        ("silicone spatula baking", "For eggs and anything delicate."),

        ("carbon steel pan 24cm", "A smaller pan for two portions."),
        ("carbon steel crepe pan", "Thin batter and a fast seasoning."),    ],
    "wok": [
        ("hand hammered carbon steel wok 32cm", "Hammered surface holds seasoning better than smooth steel."),
        ("flat bottom carbon steel wok", "Sits flat on induction and ceramic."),
        ("carbon steel wok spatula metal", "The only spatula a wok needs."),
        ("wok lid 32cm", "Turns the wok into a steamer."),
        ("bamboo wok brush", "Cleans without stripping the patina."),

        ("carbon steel wok 32cm", "A 32cm wok feeds four without crowding."),
        ("wok ring stand gas hob", "Keeps a round-bottom wok steady on a gas grate."),    ],
    "knife_sharpen": [
        ("king 1000 6000 combination whetstone", "One stone covers repair and finishing."),
        ("diamond sharpening plate 400 1000", "Cuts faster than waterstone on hard steel."),
        ("whetstone holder", "A stone that slides is a cut waiting to happen."),
        ("knife sharpening angle guide", "Holds the bevel while you learn the feel."),
        ("leather knife strop", "Removes the last of the burr."),
        ("whetstone flattening plate", "A dished stone cannot sharpen straight."),

        ("nagura stone", "Cleans and flattens a whetstone."),
        ("whetstone 3000 grit", "For polishing after the 1000 grit."),    ],
    "knife_hone": [
        ("ceramic honing rod fine", "Finer than steel and does not scrape the edge."),
        ("diamond honing rod", "For harder steels that a smooth steel cannot touch."),
        ("manual knife sharpener ceramic carbide", "The honest shortcut when a stone is not an option."),
        ("leather knife strop", "The step most people skip, and the one that lasts longest."),
        ("whetstone holder", "Keeps the stone still while you work."),

        ("honing steel 30cm", "Long enough for a 20cm blade to run the full length."),
        ("ceramic honing rod fine", "A finer grit than steel, for weekly upkeep."),    ],
    "knife_serrated": [
        ("serrated bread knife 21cm", "The reference shape for a serrated edge."),
        ("diamond sharpening file fine", "The right tool for scalloped teeth."),
        ("ceramic honing rod fine", "For light realignment between sharpenings."),
        ("leather knife strop", "Cleans up the flat side of each tooth."),
        ("knife blade guard set", "Serrated teeth chip against anything hard."),

        ("serrated bread knife 25cm", "Cuts a large sourdough in one stroke."),
        ("serrated knife sharpener", "Restores scallops without touching the flats."),    ],
    "knife_care": [
        ("camellia oil knife", "Food-safe protection for carbon steel blades."),
        ("knife saya cover 21cm", "Stops the edge touching anything in the drawer."),
        ("magnetic knife strip 40cm", "Keeps edges off the worktop and out of a block."),
        ("universal knife block empty slots", "Holds odd sizes a fixed block will not."),
        ("canvas knife roll 8 slot", "For moving knives without chipping them."),
        ("hard shell knife case", "The option that survives a bag."),

        ("knife drawer insert", "Keeps blades from knocking together."),
        ("knife sheath leather", "For a knife that travels."),    ],
    "knife_buy": [
        ("gyuto 21cm japanese knife", "The Japanese answer to a chef's knife."),
        ("santoku 16cm knife", "Shorter blade, easier for most home cooks."),
        ("nakiri 16.5cm japanese knife", "A vegetable knife that actually works."),
        ("serrated bread knife 21cm", "The one knife people forget until they need it."),
        ("3 piece kitchen knife set", "Enough to cook with, nothing wasted."),
        ("knife blade guard set", "Protects the edges you just paid for."),

        ("petty knife 15cm", "The small knife you reach for most."),
        ("bread knife 21cm", "The one blade a chef knife cannot replace."),    ],
    "knife_skills": [
        ("cut resistant glove kitchen", "For the hand holding the onion, not the knife."),
        ("stainless steel bench scraper", "Moves chopped food without the blade."),
        ("stainless steel kitchen tongs", "Fewer fingers near the edge."),
        ("large wooden cutting board 45cm", "A big board is a safer board."),
        ("non slip cutting board mat", "Stops the board walking under the knife."),

        ("carving fork stainless", "Holds the joint still while the knife works."),
        ("poultry shears heavy duty", "Cuts through a backbone cleanly."),    ],
    "board": [
        ("large wooden cutting board 45cm", "Room to work means fewer rushed cuts."),
        ("end grain cutting board juice groove", "Kindest surface for an edge, with a channel for juices."),
        ("maple edge grain cutting board", "Dense, closed grain, easy to keep clean."),
        ("cutting board oil and wax", "The only maintenance a wooden board needs."),
        ("non slip cutting board mat", "Cheap fix for a board that slides."),
        ("cutting board with juice groove", "Keeps liquid off the worktop while carving."),

        ("cutting board scraper stainless", "Lifts dough and paste without the knife."),
        ("cutting board 30cm", "A small board for a small counter."),    ],
    "stainless": [
        ("bar keepers friend cleanser", "The one product that removes stainless discolouration."),
        ("lint free cloths kitchen", "Streak-free drying, no lint in the pan."),
        ("stainless steel kitchen tongs", "The tool for a hot pan."),
        ("infrared thermometer cooking", "Stainless gives no visual cue - measure it."),
        ("stainless steel spatula flat", "Lifts fond without scratching through the base."),

        ("stainless steel skillet 28cm", "The workhorse size for searing and pan sauces."),
        ("stainless steel saucepan 20cm", "Thick base, even heat, for sauces and grains."),    ],
    "cookware_compare": [
        ("lodge 12 inch cast iron skillet", "The default cast iron pan for comparison."),
        ("lodge cast iron dutch oven", "Where cast iron earns its place most clearly."),
        ("flat bottom carbon steel wok", "Lighter than cast iron, same browning."),
        ("oven thermometer stainless", "Because pan claims are only testable with a thermometer."),
        ("bar keepers friend cleanser", "Either pan needs this eventually."),

        ("carbon steel frying pan 26cm", "Lighter than cast iron, seasons the same way."),
        ("cast iron skillet 26cm", "Heavier, holds heat longer, cheaper to buy."),    ],
    "induction": [
        ("lodge 12 inch cast iron skillet", "Flat, magnetic base, no hot spots on induction."),
        ("lodge cast iron skillet with lid 30cm", "Lidded cooking works on induction without a flame."),
        ("lodge cast iron dutch oven", "Heavy enough that induction holds a simmer."),
        ("silicone pan lid 30cm", "For the pans that are not induction-ready."),
        ("oven thermometer stainless", "Induction dials are not temperature readouts."),

        ("induction diffuser plate", "Makes a non-flat pan usable on induction."),
        ("induction compatible wok", "A flat base that actually couples to the coil."),    ],
    "temperature": [
        ("instant read meat thermometer", "Removes the guesswork from doneness."),
        ("infrared thermometer cooking", "Reads surface temperature instantly."),
        ("oven thermometer stainless", "Most ovens are 10-20C off the dial."),
        ("parchment paper baking sheets", "Keeps a young seasoning intact under heat."),
        ("cut resistant glove kitchen", "For handling hot cast iron safely."),

        ("probe thermometer oven safe", "Reads the centre of a roast without opening the door."),
        ("laser thermometer surface", "Shows the pan surface temperature in a second."),    ],
}

# slug -> cluster
ASSIGN: dict[str, str] = {
    "why-does-my-cast-iron-smoke": "cast_iron_care",
    "how-to-use-a-cast-iron-grill-pan": "cast_iron_cook",
    "how-to-blue-a-carbon-steel-pan": "carbon_steel_care",
    "carbon-steel-vs-nonstick-pan": "cookware_compare",
    "carbon-steel-on-induction": "induction",
    "cast-iron-wok-vs-carbon-steel-wok": "wok",
    "wok-vs-frying-pan": "wok",
    "how-to-use-a-stainless-steel-pan": "stainless",
    "why-does-stainless-steel-warp": "stainless",
    "how-to-cook-bacon-in-cast-iron": "cast_iron_cook",
    "how-to-cook-pancakes-in-cast-iron": "cast_iron_cook",
    "how-to-cook-fish-in-cast-iron": "cast_iron_cook",
    "how-to-prevent-rust-on-kitchen-tools": "knife_care",
    "how-often-to-sharpen-a-knife": "knife_sharpen",
    "are-damascus-knives-worth-it": "knife_buy",
    "how-to-carve-a-chicken": "knife_skills",
    "knife-safety-in-the-kitchen": "knife_skills",
    "chef-knife-length-guide": "knife_buy",
    "bread-knife-vs-chef-knife": "knife_serrated",
    "how-to-remove-stains-from-a-cutting-board": "board",
    "carbon-steel-wok-accessories": "wok",
    "cast-iron-skillet-accessories": "cast_iron_cook",
    "best-knife-strop": "knife_hone",
    "knife-care-kit": "knife_care",
    "cutting-board-care-kit": "board",
    "best-cast-iron-dutch-oven": "cast_iron_cook",
    "cast-iron-cleaning-kit": "cast_iron_care",
    "best-honing-rod": "knife_hone",
    "best-knife-block": "knife_care",
    "best-japanese-knife": "knife_buy",
    "best-carbon-steel-pan": "carbon_steel_cook",
    "best-cast-iron-skillet": "cast_iron_cook",
    "best-whetstone-for-beginners": "knife_sharpen",
    "carbon-steel-pan-for-eggs": "carbon_steel_cook",
    "carbon-steel-pan-rust-repair": "carbon_steel_care",
    "carbon-steel-vs-cast-iron": "cookware_compare",
    "carbon-steel-vs-stainless-steel-knife": "knife_buy",
    "cast-iron-on-induction-and-glass-tops": "induction",
    "cast-iron-vs-non-stick-pan": "cookware_compare",
    "does-soap-ruin-cast-iron": "cast_iron_care",
    "how-seasoning-works": "cast_iron_season",
    "how-to-care-for-a-carbon-steel-knife": "knife_care",
    "how-to-care-for-a-wooden-cutting-board": "board",
    "how-to-choose-a-cutting-board": "board",
    "how-to-clean-a-carbon-steel-pan": "carbon_steel_care",
    "how-to-clean-stainless-steel-pans": "stainless",
    "how-to-deglaze-a-pan": "stainless",
    "how-to-fix-a-rusty-cast-iron-pan": "cast_iron_care",
    "how-to-hold-a-knife": "knife_skills",
    "how-to-remove-rust-from-a-knife": "knife_care",
    "how-to-season-a-carbon-steel-pan": "carbon_steel_care",
    "how-to-season-a-wok": "wok",
    "how-to-season-cast-iron-in-the-oven": "cast_iron_season",
    "how-to-sharpen-a-knife-without-a-whetstone": "knife_hone",
    "how-to-sharpen-a-serrated-knife": "knife_serrated",
    "how-to-store-kitchen-knives": "knife_care",
    "how-to-strip-a-carbon-steel-pan": "carbon_steel_care",
    "how-to-strip-and-reseason-cast-iron": "cast_iron_season",
    "how-to-tell-if-a-knife-is-sharp": "knife_sharpen",
    "how-to-tell-if-cast-iron-is-ruined": "cast_iron_care",
    "how-to-use-a-honing-rod": "knife_hone",
    "induction-compatible-cookware": "induction",
    "is-cast-iron-safe": "temperature",
    "japanese-vs-western-knives": "knife_buy",
    "knife-sharpening-angle": "knife_sharpen",
    "knife-sharpening-complete-guide": "knife_sharpen",
    "santoku-vs-nakiri": "knife_buy",
    "stainless-steel-vs-carbon-steel-pan": "cookware_compare",
    "sticky-cast-iron-residue": "cast_iron_care",
    "whetstone-grits-explained": "knife_sharpen",
    "whetstone-vs-honing-rod-vs-pull-through": "knife_hone",
    "why-does-my-knife-go-dull-so-fast": "knife_hone",
    "why-food-sticks-to-carbon-steel": "carbon_steel_cook",
    "why-food-sticks-to-stainless-steel": "stainless",
}


def build_products(cluster: str, picks: dict, limit: int | None = 8) -> list[dict]:
    rows = []
    for query, why in CLUSTERS[cluster]:
        pick = picks.get(query) or {}
        if pick.get("status") != "picked" or not pick.get("link"):
            continue
        rows.append({
            "name": " ".join(pick["title"].split(",")[0].replace('"', "").split())[:70],
            "why": why,
            "query": query,
            "_price": pick.get("price") or 0,
        })
    rows.sort(key=lambda r: -r["_price"])
    for row in rows:
        row.pop("_price")
    return rows if limit is None else rows[:limit]


def _yaml_safe(value: str) -> str:
    """Strip characters that break a quoted YAML scalar and collapse whitespace."""
    return " ".join(str(value).replace('"', "").replace("\\", "/").split())


def write_block(text: str, products: list[dict]) -> str:
    lines = text.split("\n")
    block = ["products:"]
    for p in products:
        block.append(f'  - name: {json.dumps(_yaml_safe(p["name"]))}')
        block.append(f'    why: {json.dumps(_yaml_safe(p["why"]))}')
        block.append(f'    query: {json.dumps(_yaml_safe(p["query"]))}')

    start = next((i for i, l in enumerate(lines) if l.startswith("products:")), None)
    if start is not None:
        end = next(
            (i for i in range(start + 1, len(lines)) if lines[i] and not lines[i].startswith(" ")),
            len(lines),
        )
        lines[start:end] = block
    else:
        anchor = next(i for i, l in enumerate(lines) if l.startswith("image_alt:"))
        lines[anchor:anchor] = block

    # Frontmatter ends at the second '---', so only touch the part before it.
    return "\n".join(lines)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--top-up", action="store_true", help="add cluster picks to articles that already have products")
    args = parser.parse_args()

    picks = json.loads(PICKS.read_text())
    changed = 0

    for slug, cluster in ASSIGN.items():
        path = POSTS / f"{slug}.md"
        if not path.exists():
            print(f"  missing file: {slug}")
            continue
        raw = path.read_text()
        head, rest = raw.split("---", 2)[1], raw.split("---", 2)[2]
        front = yaml.safe_load(head)
        existing = front.get("products") or []
        if args.top_up:
            seen = {row.get("query") for row in existing}
            extra = [row for row in build_products(cluster, picks, None) if row["query"] not in seen]
            if not extra:
                continue
            products = (existing + extra)[:8]
            if not args.dry_run:
                path.write_text("---\n" + write_block(head.strip("\n"), products) + "\n---" + rest)
            changed += 1
            print(f"  {slug:42s} {len(existing)} -> {len(products)} products  <- {cluster}")
            continue
        if len(existing) >= MIN_PRODUCTS:
            continue

        products = build_products(cluster, picks)
        if len(products) < MIN_PRODUCTS:
            print(f"  only {len(products)} usable picks for {slug} ({cluster})")
            continue

        if not args.dry_run:
            path.write_text("---\n" + write_block(head.strip("\n"), products) + "\n---" + rest)
        changed += 1
        print(f"  {slug:42s} {len(products)} products  <- {cluster}")

    verb = "would update" if args.dry_run else "updated"
    print(f"{verb} {changed} articles")


if __name__ == "__main__":
    main()
