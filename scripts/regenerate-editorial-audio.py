#!/usr/bin/env python3
"""Rebuild the 72 editorial recordings locally; never change lesson identities.

Requires supertonic==1.3.1, onnxruntime==1.31.1, kokoro-onnx==0.6.1,
misaki[zh]==0.9.4, soundfile, numpy and ffmpeg. Model locations are explicit.
Only complete validated renders are assembled. A failed run leaves shipped packs intact.
"""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import subprocess

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parents[1]
IDENTITY_FIELDS = ('text', 'locale', 'key', 'pack', 'collection')
IDENTITY_SHA = 'd58ae5f675528830698179f44b7452e3a7cbca2b96db628bfc5817b0dbcbe089'
SUPERTONIC_REVISION = '724fb5abbf5502583fb520898d45929e62f02c0b'


def digest(data):
    return hashlib.sha256(data).hexdigest()


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--supertonic-model', type=Path, required=True)
    ap.add_argument('--kokoro-model', type=Path, required=True)
    ap.add_argument('--work-dir', type=Path, required=True)
    args = ap.parse_args()
    args.work_dir.mkdir(parents=True, exist_ok=True)
    records = json.loads((ROOT / 'bundled-audio-editorial-manifest.json').read_text())
    identities = [{k: r[k] for k in IDENTITY_FIELDS} for r in records]
    assert len(records) == 72 and digest(json.dumps(identities, ensure_ascii=False, separators=(',', ':')).encode()) == IDENTITY_SHA
    provenance = json.loads((ROOT / 'docs/editorial-audio-provenance.json').read_text())
    for engine, directory in [('supertonic', args.supertonic_model), ('kokoro', args.kokoro_model)]:
        for name, expected in provenance[engine]['modelFilesSha256'].items():
            assert digest((directory / name).read_bytes()) == expected, f'Wrong model file: {name}'
    from supertonic import TTS
    tts = TTS(model='supertonic-3', model_dir=args.supertonic_model,
              auto_download=False, intra_op_num_threads=2, inter_op_num_threads=1)
    voice = tts.get_voice_style('F3')
    kokoro = g2p = None
    rebuilt = []
    packs = {}
    for n, old in enumerate(records, 1):
        r = {k: old[k] for k in IDENTITY_FIELDS}
        r.update(kind='studio', speed=1.0, sampleRate=24000)
        seed = int(digest((r['locale'] + '\0' + r['text']).encode())[:8], 16)
        model_text = r['text'].replace('ẞ', 'ß') if r['locale'] == 'de-DE' else r['text']
        if model_text != r['text']:
            r['modelText'] = model_text
        if r['locale'] == 'zh-CN':
            r.update(engine='Kokoro 82M v1.0', voice='zf_xiaobei',
                     source='https://huggingface.co/hexgrad/Kokoro-82M',
                     modelRelease='model-files-v1.1', license='Apache-2.0',
                     phonemizer='misaki 0.9.4 ZHG2P (v1.0)')
        else:
            r.update(engine='Supertonic 3', voice='F3', steps=8, seed=seed,
                     source='https://huggingface.co/Supertone/supertonic-3',
                     modelRevision=SUPERTONIC_REVISION, license='OpenRAIL')
        mp3 = args.work_dir / (r['key'] + '.mp3')
        meta = args.work_dir / (r['key'] + '.json')
        # Resume only if the render parameters and encoded bytes both match.
        cached = json.loads(meta.read_text()) if meta.exists() else {}
        if not (mp3.exists() and cached.get('parameters') == r
                and cached.get('audioSha256') == digest(mp3.read_bytes())):
            np.random.seed(seed)
            if r['locale'] == 'zh-CN':
                if kokoro is None:
                    import onnxruntime as ort
                    from kokoro_onnx import Kokoro
                    from misaki.zh import ZHG2P
                    opts = ort.SessionOptions()
                    opts.intra_op_num_threads = 2
                    opts.inter_op_num_threads = 1
                    session = ort.InferenceSession(str(args.kokoro_model / 'kokoro-v1.0.onnx'), sess_options=opts, providers=['CPUExecutionProvider'])
                    kokoro = Kokoro.from_session(session, str(args.kokoro_model / 'voices-v1.0.bin'))
                    assert 'zf_xiaobei' in kokoro.get_voices()
                    g2p = ZHG2P()
                phonemes, _ = g2p(model_text)
                assert '❓' not in phonemes, 'Unrecognized Mandarin phoneme'
                wav, rate = kokoro.create(phonemes, voice='zf_xiaobei', speed=1.0, is_phonemes=True)
            else:
                wav, duration = tts.synthesize(model_text, voice, total_steps=8,
                                               speed=1.0, lang=r['locale'].split('-')[0])
                rate = tts.sample_rate
            wav = np.asarray(wav).reshape(-1)
            assert np.isfinite(wav).all() and np.max(np.abs(wav)) > .01
            # Keep whole utterances, including natural inter-sentence pauses.
            wav = np.concatenate([np.zeros(round(rate * .18)), wav, np.zeros(round(rate * .32))])
            temp = args.work_dir / (r['key'] + '.wav')
            sf.write(temp, wav, rate)
            subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', str(temp),
                            '-ac', '1', '-ar', '24000', '-codec:a', 'libmp3lame', '-b:a', '48k', str(mp3)], check=True)
            temp.unlink()
            meta.write_text(json.dumps({'parameters': r, 'audioSha256': digest(mp3.read_bytes())}, ensure_ascii=False))
        audio = mp3.read_bytes()
        r['audioSha256'] = digest(audio)
        pcm = subprocess.check_output(['ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-i', str(mp3), '-f', 's16le', '-ac', '1', '-ar', '24000', '-'])
        seconds = len(pcm) / 48000
        assert .25 < seconds < 180, (r['key'], seconds)
        r['durationSeconds'] = round(seconds, 3)
        packs.setdefault(r['pack'], {})[r['key']] = base64.b64encode(audio).decode()
        rebuilt.append(r)
        print(f'{n}/72 {r["locale"]} {r["key"]} {seconds:.1f}s', flush=True)
    for pack, data in packs.items():
        (ROOT / f'bundled-audio-data-{pack}.json').write_text(json.dumps(data, separators=(',', ':')) + '\n')
    (ROOT / 'bundled-audio-editorial-manifest.json').write_text(json.dumps(rebuilt, ensure_ascii=False, indent=2) + '\n')
    print('Assembled all 72 replacements; lesson identities preserved.', flush=True)


if __name__ == '__main__':
    main()
