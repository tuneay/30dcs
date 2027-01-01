# 20. günün deneyi için küçük bir ağ eğitir: 64 piksel, 32 nöron, 10 çıktı. Çıktı: src/labs/net.json
import json, base64, numpy as np
from sklearn.datasets import load_digits
from scipy.ndimage import affine_transform, gaussian_filter
R = np.random.default_rng(3); D = load_digits(); X, y = D.images / 16., D.target; p = R.permutation(len(X)); te, tr = p[:360], p[360:]
def fit(im):  # çizimi 8x8'e sığdırırken uygulamanın yaptığı hizalama: kutuya göre kırp, boyunu 8'e getir, yatayda ortala
    ys, xs = np.where(im > .18); a = im[ys.min():ys.max()+1, xs.min():xs.max()+1]; return a
def aug(im):
    big = np.kron(im, np.ones((4, 4))); big = gaussian_filter(big, 1.2); th = R.normal(0, .14); sx, sy, sh = R.uniform(.82, 1.22), R.uniform(.9, 1.12), R.normal(0, .13)
    M = np.array([[sy, 0], [sh, sx]]) @ np.array([[np.cos(th), -np.sin(th)], [np.sin(th), np.cos(th)]]); c = np.array([15.5, 15.5]); o = affine_transform(big, M, c - M @ c + R.normal(0, 1.1, 2) * [.6, 1.5], order=1)
    o = np.clip((o - .5) * R.uniform(1.2, 3.5) + .5 + R.uniform(-.12, .15), 0, 1); return o.reshape(8, 4, 8, 4).mean((1, 3))
n = len(tr); A = np.concatenate([X[tr]] + [np.stack([aug(i) for i in X[tr]]) for _ in range(24)]).reshape(-1, 64); Y = np.tile(y[tr], 25)
H = 32; W1 = R.normal(0, .18, (64, H)); b1 = np.zeros(H); W2 = R.normal(0, .2, (H, 10)); b2 = np.zeros(10); P = [W1, b1, W2, b2]; m = [0*q for q in P]; v = [0*q for q in P]; t = 0
def fwd(x): h = np.maximum(0, x @ W1 + b1); z = h @ W2 + b2; e = np.exp(z - z.max(1, keepdims=True)); return h, e / e.sum(1, keepdims=True)
for ep in range(26):
    o = R.permutation(len(A)); lr = .003 * (1 if ep < 14 else .3 if ep < 22 else .1)
    for i in range(0, len(o), 128):
        k = o[i:i+128]; x = A[k]; h, q = fwd(x); d = q.copy(); d[np.arange(len(k)), Y[k]] -= 1; d /= len(k); g2 = h.T @ d; dh = d @ W2.T * (h > 0); G = [x.T @ dh + 1e-4*W1, dh.sum(0), g2 + 1e-4*W2, d.sum(0)]; t += 1
        for j in range(4): m[j] = .9*m[j] + .1*G[j]; v[j] = .999*v[j] + .001*G[j]**2; P[j] -= lr * (m[j]/(1-.9**t)) / (np.sqrt(v[j]/(1-.999**t)) + 1e-8)
acc = lambda x, yy: (fwd(x)[1].argmax(1) == yy).mean()
out = {}
for k, q in zip(['w1', 'b1', 'w2', 'b2'], P): s = np.abs(q).max() / 127; z = np.round(q / s).astype(np.int8); q[...] = z * s; out[k] = [round(float(s), 7), base64.b64encode(z.tobytes()).decode()]
a = acc(X[te].reshape(-1, 64), y[te]); print('ayrılmış 360 örnekte', round(a * 100, 1), 'bozulmuş örneklerde', round(acc(np.stack([aug(i) for i in X[te]]).reshape(-1, 64), y[te]) * 100, 1))
out['acc'] = round(float(a) * 100, 1); out['params'] = sum(q.size for q in P); json.dump(out, open('src/labs/net.json', 'w')); print(out['params'], 'ağırlık')
