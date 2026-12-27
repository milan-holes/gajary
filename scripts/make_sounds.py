"""Make public/sounds/ out of two free collections of recordings. Needs ffmpeg, no other packages.

    python3 scripts/make_sounds.py GAME_SFX META

GAME_SFX: `public/sounds` of the npm package game-sound-effects 0.2.6, all CC0 (Kenney, OpenGameArt, Freesound).
META:     a clone of github.com/facebookincubator/meta-open-sound: instruments CC0, Oculus Audio Pack 1 CC BY 4.0 (credit needed, see public/sounds/CREDITS.md).

Every sound becomes `name-1.mp3`, `name-2.mp3` …; the game picks one of them each time. src/audio/samples.json lists what there is.
"""
import json
import pathlib
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "public/sounds"
OGA, FS, KEN = "opengameart/", "freesound/", "impact-sounds/"
O = "oculus:"

# name: (loudness of the peak in dB, [source, or (source, from, seconds)])
SOUNDS = {
    # Vehicles
    "engine-low": (-3, [O + "VEHCar_CarEngineSlow_LOOP_01"]), "engine-high": (-3, [O + "VEHCar_CarEngineHigh_LOOP_01"]),
    "start": (-3, [(OGA + "car_start-1", 0, 2.2)]), "car-door": (-3, [O + "VEHDoor_CarDoorClose_OS_01"]), "horn": (-3, [OGA + "car_horn-1"]),
    "siren": (-3, [(OGA + "siren-1", 3.36, 3.0)]), "crash": (-1, [OGA + "car_crash-1", OGA + "car_crash-2"]), "skid": (-4, [FS + "tire_skid-1", FS + "tire_skid-2"]),
    # Steps
    **{f"step-{k}": (-4, [f"{O}FEETHmn_Shoe{v}Run_OS_0{i}" for i in range(1, 5)]) for k, v in {"road": "Concrete", "grass": "Grass", "snow": "Snow", "wood": "Wood"}.items()},
    # Fights
    "punch": (-2, [f"{O}FGHTImpt_PunchRegular_OS_0{i}" for i in (1, 2, 4, 6)]), "punch-hard": (-1, [O + "FGHTImpt_PunchHarder_OS_01", O + "FGHTImpt_PunchHarder_OS_04", O + "FGHTImpt_PunchHardest_OS_01"]),
    "foot": (-2, [f"{O}FGHTImpt_Kick_OS_0{i}" for i in (1, 2, 4)]), "swoosh": (-6, [f"{O}SWSH_Swoosh_OS_0{i}" for i in (1, 2, 4, 5)]), "whip": (-4, [OGA + "whip-1"]),
    "hurt-m": (-4, [O + "VOXMale_Male01Hurt_OS_01", O + "VOXMale_Male01Hurt_OS_03", O + "VOXMale_Male02Hurt_OS_01", O + "VOXMale_Male02Hurt_OS_02"]),
    "hurt-f": (-4, [O + "VOXFem_Female01Hurt_OS_01", O + "VOXFem_Female01Hurt_OS_03", O + "VOXFem_Female02Hurt_OS_01"]),
    "effort-m": (-5, [O + "VOXEfrt_Male01Effort_OS_01", O + "VOXEfrt_Male02Effort_OS_01"]), "effort-f": (-5, [O + "VOXEfrt_Female01Effort_OS_01"]),
    "down-m": (-4, [O + "VOXMale_Male01Death_OS_01", O + "VOXMale_Male02Death_OS_03"]), "down-f": (-4, [O + "VOXFem_Female01Death_OS_01"]),
    "scream": (-5, [O + "VOXScrm_FemaleScream_OS_01", O + "VOXScrm_MaleScream_OS_02", O + "VOXFem_Female02DeathScream_OS_01"]),
    "laugh-f": (-5, [O + "VOXLaff_Female01Laugh_OS_01", O + "VOXLaff_Female01Laugh_OS_03", O + "VOXLaff_Female02Laugh_OS_02"]), "laugh-m": (-5, [O + "VOXLaff_Male01Laugh_OS_01", O + "VOXLaff_Male02Laugh_OS_03"]),
    "thud": (-2, [OGA + "ground_slam-1", OGA + "ground_slam-2"]), "gong": (-2, [KEN + "impactBell_heavy_002"]),
    # Football
    "ball": (-2, [KEN + "impactSoft_heavy_000", KEN + "impactSoft_heavy_002", KEN + "impactSoft_heavy_003"]),
    "crowd": (-4, [OGA + "crowd-1"]), "applause": (-5, [(OGA + "applause-1", 1, 7)]), "trumpet": (-5, [FS + "trumpet-3"]),
    # Animals
    "bark": (-3, [O + "ANMLDog_DogBark_OS_01", O + "ANMLDog_DogBark_OS_02", OGA + "dog-1", OGA + "dog-3"]), "whine": (-5, [O + "ANMLDog_DogAttention_OS_01"]),
    "cluck": (-4, [FS + "chicken-1", FS + "chicken-2", FS + "chicken-3"]), "crow": (-3, [FS + "rooster-1", FS + "rooster-4"]), "quack": (-4, [O + "BIRDFowl_Duck_OS_01", FS + "duck-1"]),
    "grunt": (-3, [FS + "pig-2", FS + "pig-3", FS + "pig-4"]), "chirp": (-5, [OGA + "bird-3", OGA + "bird-4", OGA + "bird-5"]), "flutter": (-5, [OGA + "wing_flap-1", OGA + "wing_flap-2"]),
    "rustle": (-5, [O + "VEGELeaf_MovementThroughBushes_OS_01", OGA + "leaves-1"]), "owl": (-5, [FS + "owl-2"]),
    # Water and weather
    "splash": (-3, [OGA + "splash-1", OGA + "splash-3", OGA + "splash-5"]), "swim": (-5, [OGA + "swim-1"]),
    "rain": (-4, [(OGA + "rain-1", 0, 12)]), "village": (-4, [(O + "AMBFarm_FarmGeneric_LOOP_01", 5, 30)]), "night": (-5, [(OGA + "crickets-1", 0, 12)]), "wind": (-5, [(OGA + "wind-4", 0, 14)]),
    # Doors, pub, shops
    "doorbell": (-4, [OGA + "doorbell-1"]), "gate": (-5, [(FS + "gate-2", 0, 2.2), (FS + "gate-3", 0, 2.2)]), "door": (-4, [O + "DOORWood_FrontDoorOpen_OS_01"]), "latch": (-5, ["rpg-audio/metalLatch"]),
    "gulp": (-5, [f"{OGA}drink-{i}" for i in (2, 3, 4)]), "glass": (-6, [KEN + "impactGlass_light_000", KEN + "impactGlass_light_002"]), "pub": (-4, [(O + "CRWDConv_Restaurant_LOOP_01", 2, 20)]),
    "till": (-5, [OGA + "cash-1"]), "coins": (-5, ["rpg-audio/handleCoins", "rpg-audio/handleCoins2"]), "bike-bell": (-5, [OGA + "bicycle_bell-1"]),
    "cuffs": (-4, [O + "MECHLock_DoorLockKey_OS_01"]), "ratchet": (-8, [OGA + "clock_tick-1"]), "card": (-4, [f"casino-audio/card-slide-{i}" for i in (1, 3, 5)]), "card-down": (-4, [f"casino-audio/card-place-{i}" for i in (1, 2, 4)]),
    "shuffle": (-5, ["casino-audio/card-shuffle"]), "piece": (-4, [KEN + "impactWood_light_000", KEN + "impactWood_light_002"]),
    # Bangs
    "shot": (-1, [(OGA + "gunshot-3", 0, 1.6), (OGA + "gunshot-4", 0, 1.8)]), "cannon": (-1, [(OGA + "gunshot-1", 0, 3)]), "thunder": (-1, [OGA + "thunder-1"]), "firework": (-2, [FS + "firework-1", (FS + "firework-4", 0, 2.6)]),
    # What was won or lost, and the ghost
    "won": (-4, [O + "MUSCStngr_VictoryPiano_OS_01"]), "lost": (-5, [O + "MUSCStngr_LossPiano_OS_01"]), "wail": (-3, [O + "CREAMnstr_CreatureCreepyReverb_OS_01", O + "VOXFem_GroanCreepy_OS_01"]), "bell": (-3, [KEN + "impactBell_heavy_000"]),
    # Drums
    "kick": (-2, [OGA + "drum-5"]), "snare": (-4, [OGA + "clap-3"]), "hat": (-8, [FS + "tambourine-3"]),
}
# Notes: MIDI numbers, the game bends each to its neighbours
NAMES = ["C", "Cs", "D", "Ds", "E", "F", "Fs", "G", "Gs", "A", "As", "B"]
note = lambda m: f"{NAMES[m % 12]}{m // 12 - 1}"
NOTES = {
    "piano": ("systems/instruments/meta-piano/ogg", "INSPiano_Vel03_{}_*", [36, 41, 46, 51, 56, 61, 66, 71, 76, 81], 2.4),
    "guitar": ("systems/instruments/meta-steel-guitar/ogg", "INSGuitarSteel_*_Vel02_{}_*", [40, 45, 50, 55, 60, 65, 70, 76], 2.2),
    "bass": ("systems/instruments/meta-electric-bass/ogg", "INSBassElectric_*_Finger_{}_*", [28, 33, 38, 43], 1.6),
}
LOOPS = {"engine-low", "engine-high", "siren", "crowd", "rain", "village", "night", "wind", "pub"}


def peak(args: list[str]) -> float:
    log = subprocess.run(["ffmpeg", "-hide_banner", *args, "-af", "volumedetect", "-f", "null", "-"], capture_output=True, text=True).stderr
    return float(log.split("max_volume: ")[1].split(" dB")[0])


def convert(job: tuple[str, pathlib.Path, float, float, float, bool]) -> None:
    name, src, start, long, level, loop = job
    cut = (["-ss", str(start)] if start else []) + (["-t", str(long)] if long else []) + ["-i", str(src), "-ac", "1"]
    filters = f"volume={level - peak(cut):.2f}dB"
    if long and not loop:
        filters += f",afade=t=out:st={long * 0.75:.2f}:d={long * 0.25:.2f}"
    subprocess.run(["ffmpeg", "-v", "error", "-y", *cut, "-af", filters, "-ar", "44100", "-b:a", "48k" if loop or name.split("-")[0] in NOTES else "64k", "-map_metadata", "-1", str(OUT / f"{name}.mp3")], check=True)


def main(sfx: pathlib.Path, meta: pathlib.Path) -> None:
    OUT.mkdir(exist_ok=True)
    for old in OUT.glob("*.mp3"):
        old.unlink()
    jobs, table, origin = [], {}, []
    for name, (level, sources) in SOUNDS.items():
        table[name] = len(sources)
        for i, s in enumerate(sources, 1):
            path, start, long = s if isinstance(s, tuple) else (s, 0, 0)
            oculus = path.startswith(O)
            src = meta / f"corpora/oculus-audio-pack/ogg/{path[len(O):]}.ogg" if oculus else sfx / f"{path}.mp3"
            jobs.append((f"{name}-{i}", src, start, long, level, name in LOOPS))
            origin.append((f"{name}-{i}", "Oculus Audio Pack 1" if oculus else "game-sound-effects", path[len(O):] if oculus else path))
    notes = {}
    for name, (folder, pattern, keys, long) in NOTES.items():
        notes[name] = keys
        for m in keys:
            src = sorted((meta / folder).glob(pattern.format(note(m)) + ".ogg"))[0]
            jobs.append((f"{name}-{m}", src, 0, long, -4, False))
            origin.append((f"{name}-{m}", "Meta Open Sound", src.stem))
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(convert, jobs))
    (ROOT / "src/audio/samples.json").write_text(json.dumps({"sounds": table, "notes": notes}, indent=1) + "\n")
    lines = ["# Where the sounds come from", "", "Made by `scripts/make_sounds.py`: cut, made mono, levelled, stored as MP3.", "",
             "- **Oculus Audio Pack 1** by Oculus / Meta, https://github.com/facebookincubator/meta-open-sound, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changed: cut, mono, level.",
             "- **Meta Open Sound**, instruments, same address, CC0 1.0.",
             "- **game-sound-effects** 0.2.6, https://github.com/ChrisWu132/game-sfx, CC0 1.0: recordings by Kenney (kenney.nl), and by authors on OpenGameArt and Freesound.", "",
             "| File | Collection | Original |", "|---|---|---|"]
    (OUT / "CREDITS.md").write_text("\n".join(lines + [f"| {a} | {b} | {c} |" for a, b, c in origin]) + "\n")
    print(len(jobs), "files,", sum(f.stat().st_size for f in OUT.glob("*.mp3")) // 1000, "kB")


main(pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]))
