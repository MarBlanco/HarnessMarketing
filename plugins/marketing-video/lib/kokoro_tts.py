# Síntesis de voz local con Kokoro-82M (pesos Apache-2.0) mediante kokoro-onnx (MIT). Sin red.
# Entrada: JSON por stdin {text, voice, speed, out, model, voices, lang}. Lo llama lib/voice.mjs; no se usa suelto.
import json
import sys

import soundfile as sf
from kokoro_onnx import Kokoro

a = json.load(sys.stdin)
k = Kokoro(a["model"], a["voices"])
if a.get("list"):
    print(json.dumps(sorted(k.get_voices())))
    sys.exit(0)
samples, rate = k.create(a["text"], voice=a["voice"], speed=float(a.get("speed", 1.0)), lang=a.get("lang", "es"))
sf.write(a["out"], samples, rate)
