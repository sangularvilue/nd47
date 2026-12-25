"""tts.py VOICE_DIR OUT_DIR "text" : offline speech for the proof, with the time of every sound. Voice: Piper en_US libritts high (weights MIT; trained from scratch on LibriTTS, CC BY 4.0,
public-domain LibriVox readings). The voices used here belong to nobody: each is the mean of several of the 904 speaker vectors. Needs piper-tts and onnx (tools only, nothing of them ships)."""
import sys, os, json, wave, numpy as np
D, OUT, TEXT = sys.argv[1:4]; sys.path.insert(0, D + '/py'); import onnx, onnxruntime as ort
from onnx import numpy_helper as nh
from piper import PiperVoice
C = json.load(open(D + '/v.onnx.json')); ids = C['phoneme_id_map']; HOP = 256; SR = 22050
so = ort.SessionOptions(); so.intra_op_num_threads = 2; v = PiperVoice.load(D + '/v.onnx', D + '/v.onnx.json'); sents = v.phonemize(TEXT); print(sents); m = onnx.load(D + '/v.onnx'); emb = next(t for t in m.graph.initializer if t.name == 'emb_g.weight'); E0 = nh.to_array(emb).copy(); m.graph.output.append(onnx.helper.make_tensor_value_info('w_ceil', onnx.TensorProto.FLOAT, None))
def session(E): emb.CopyFrom(nh.from_array(E.astype(np.float32), 'emb_g.weight')); return ort.InferenceSession(m.SerializeToString(), so, providers=['CPUExecutionProvider'])
def say(s, sid, ph, scales): x = [ids['^'][0], 0] + [i for p in ph if p in ids for i in (ids[p][0], 0)] + [ids['$'][0]]; a, w = s.run(None, dict(input=np.array([x], np.int64), input_lengths=np.array([len(x)], np.int64), scales=np.array(scales, np.float32), sid=np.array([sid], np.int64))); return a.squeeze(), w.squeeze(), x
def f0(a):
    n = 1024; F = []
    for o in range(0, len(a) - 2 * n, 512):
        y = a[o:o + 2 * n]; 
        if (y ** 2).mean() < 1e-3: continue
        c = np.correlate(y - y.mean(), y - y.mean(), 'full')[2 * n - 1:]; k = c[60:320].argmax() + 60
        if c[k] > .5 * c[0]: F.append(SR / k)
    return np.median(F) if F else 0
cache = OUT + '/pitch.json'; s = session(E0)
if os.path.exists(cache): PI = json.load(open(cache))
else: PI = {str(k): float(f0(say(s, k, sents[0], [.3, 1, .3])[0])) for k in range(0, 904, 22)}; json.dump(PI, open(cache, 'w'))
fem = [int(k) for k, p in PI.items() if 185 < p < 225][:6]; mal = [int(k) for k, p in PI.items() if 100 < p < 135][:6]; print('speaker vectors', fem, mal); E = E0.copy(); E[0] = E0[fem].mean(0) * 1.12; E[1] = E0[mal].mean(0) * 1.12; s = session(E)
for sid, who in ((0, 'woman'), (1, 'man')):
    au, tl, t = [np.zeros(int(.35 * SR))], [], .35
    for ph in sents:
        a, w, x = say(s, sid, ph, [.45, 1.04, .5]); k = np.r_[0, np.cumsum(w)] * HOP / SR; inv = {i[0]: p for p, i in ids.items()}; stress = 0
        for i in range(1, len(x)):
            p = inv.get(x[i], '')
            if p in 'ˈˌ': stress = 1. if p == 'ˈ' else .5
            elif x[i] and p not in '$^': tl.append([p, round(t + float(k[i]), 4), round(t + float(k[min(i + 2, len(x))] if x[min(i + 1, len(x) - 1)] == 0 else k[i + 1]), 4), stress if p in 'aeiouɑæʌɔəɛɚɜɪʊᵻɐ' else 0]); stress = 0 if p in 'aeiouɑæʌɔəɛɚɜɪʊᵻɐ' else stress
        au += [a, np.zeros(int(.12 * SR))]; t += len(a) / SR + .12
    au += [np.zeros(int(.6 * SR))]; a = np.concatenate(au); a = a / abs(a).max() * .8; wv = wave.open(f'{OUT}/{who}.wav', 'wb'); wv.setnchannels(1); wv.setsampwidth(2); wv.setframerate(SR); wv.writeframes((a * 32767).astype('<i2').tobytes()); json.dump(dict(text=TEXT, duration=round(len(a) / SR, 3), phonemes=tl), open(f'{OUT}/{who}.json', 'w'), ensure_ascii=False); print(who, 'pitch', round(f0(a)), 'length', round(len(a) / SR, 2), ' '.join(f'{p}{b:.2f}' for p, b, _, _ in tl))
