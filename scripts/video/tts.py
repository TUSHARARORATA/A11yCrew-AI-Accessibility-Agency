"""Voice-over for the demo video, generated offline with Kokoro (open-weights text-to-speech).

    <python with kokoro installed> scripts/video/tts.py

Same method as the Kavach AI demo. {tests} in script.json is filled from demo-run/test-output.txt,
so the voice always says the real number. Writes video-build/voice/*.wav and durations.json.
"""
import json
import re
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro import KPipeline
from misaki import espeak


def _no_espeak(*_args, **_kwargs):
    raise RuntimeError("espeak disabled")


# The espeak wheel exits the process on a baked-in CI data path. Every word in script.json is in
# Kokoro's dictionary (or has an inline /phonemes/), so the out-of-dictionary fallback isn't needed.
espeak.EspeakFallback = _no_espeak

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).parent
WORK = ROOT / "video-build"
VOICE = "af_heart"
SPEED = 1.0
SR = 24000

WORDS = {"49": "forty nine", "50": "fifty", "51": "fifty one", "52": "fifty two", "53": "fifty three"}


def main() -> None:
    tests = re.search(r"^ℹ pass (\d+)", (ROOT / "demo-run" / "test-output.txt").read_text(), re.M).group(1)
    lines = {k: v.format(tests=WORDS.get(tests, tests)) for k, v in json.loads((HERE / "script.json").read_text()).items()}
    (WORK / "voice").mkdir(parents=True, exist_ok=True)
    (WORK / "lines.json").write_text(json.dumps(lines, indent=1, ensure_ascii=False))
    pipe = KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M")
    durations = {}
    for key, text in lines.items():
        audio = np.concatenate([chunk[2].numpy() for chunk in pipe(text, voice=VOICE, speed=SPEED)])
        idx = np.where(np.abs(audio) > 0.01)[0]
        audio = audio[max(idx[0] - 240, 0) : idx[-1] + 2400]
        sf.write(WORK / "voice" / f"{key}.wav", audio, SR)
        durations[key] = round(len(audio) / SR, 3)
        print(key, durations[key])
    (WORK / "durations.json").write_text(json.dumps(durations, indent=1))
    total = sum(durations.values())
    words = sum(len(t.split()) for t in lines.values())
    print("TOTAL speech", round(total, 1), "s,", words, "words,", round(words / total * 60), "wpm")


if __name__ == "__main__":
    main()
