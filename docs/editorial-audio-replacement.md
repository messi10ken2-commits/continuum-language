# Editorial audio replacement

The release candidate replaces 72 recordings whose previous manifest named Microsoft Neural TTS with Microsoft Edge as the source. The replacement removes that unresolved source from the shipped editorial bundle. It does not certify the separate video, photo or generated-media rights inventory.

69 recordings use the existing Supertonic 3 F3 voice and eight-step synthesis under the included OpenRAIL model terms. The model has no Mandarin support; the three `zh-CN` recordings instead use Kokoro 82M v1.0, Mandarin voice `zf_xiaobei`, with its Apache-2.0 model licensing. The ONNX implementation is MIT licensed. Only generated audio is distributed; model weights, source recordings and Python runtimes are not shipped in the app.

`editorial-audio-provenance.json` records the exact model revision/release, model and voice hashes, package versions and rendering settings. Rebuilding requires those exact model bytes. The Supertonic license matches the previously included `complete-audio-model-license.txt`. Model source and terms: https://huggingface.co/Supertone/supertonic-3 and https://huggingface.co/hexgrad/Kokoro-82M . Implementation: https://github.com/thewh1teagle/kokoro-onnx .

Every lesson text, locale, lookup key, pack name and collection is preserved. Complete utterances are encoded as 24 kHz mono MP3 at 48 kbps, with 180 ms leading and 320 ms trailing silence. The server's existing bundled-first route continues to bypass live generation, database caches and quotas; protected responses retain `private, no-store`.

To reproduce in a Python environment with the versions in the provenance file, download the pinned model files and run:

```sh
python scripts/regenerate-editorial-audio.py --supertonic-model /path/to/supertonic-3 --kokoro-model /path/to/kokoro --work-dir /path/to/render-cache
node --test editorial-audio.test.mjs bundled-audio.test.mjs
```

The generator resumes only parameter/hash-matched renders and writes shipped packs after all 72 renders pass decoding and duration checks. The tests verify the unchanged identity fingerprint, exactly matching pack keys, all MP3 checksums and speech signals, full decoding, truthful provenance and provider-free private playback. Automated transcript comparisons are diagnostic checks for missing or misread words, not independent native-speaker pronunciation certification. Final TestFlight playback remains a device check on the selected candidate build.

This change is based on the frozen release commit `608961c76299dd1a1ee369c7a2446d637e0311e9`; no ongoing World development is included.
