import json
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from sklearn.preprocessing import LabelEncoder
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, top_k_accuracy_score, precision_recall_fscore_support
from xgboost import XGBClassifier

root = Path(__file__).resolve().parents[1]
df = pd.read_csv(root / 'data/raw/Crop_recommendation.csv')
FEATURES = ['temperature', 'humidity', 'ph', 'rainfall']
X = df[FEATURES].copy()
le = LabelEncoder()
y = le.fit_transform(df['label'])
labels = list(le.classes_)

Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.2, stratify=y, random_state=42)
model = XGBClassifier(n_estimators=100, max_depth=4, learning_rate=0.1, subsample=0.9,
    colsample_bytree=0.9, objective='multi:softprob', num_class=len(labels),
    eval_metric='mlogloss', random_state=42, n_jobs=4)
model.fit(Xtr, ytr)
p = model.predict_proba(Xte)
pred = p.argmax(1)
acc = accuracy_score(yte, pred)
top5 = top_k_accuracy_score(yte, p, k=5, labels=np.arange(len(labels)))
pr, re, f1, _ = precision_recall_fscore_support(yte, pred, average='macro', zero_division=0)
print({'accuracy': round(acc,4), 'top5': round(top5,4), 'precision_macro': round(pr,4), 'recall_macro': round(re,4), 'f1_macro': round(f1,4)})

# retrain on full data for export
model.fit(X, y)
booster = model.get_booster()
dump = booster.get_dump(dump_format='json')
num_class = len(labels)
trees_by_class = [[] for _ in range(num_class)]
for i, t in enumerate(dump):
    trees_by_class[i % num_class].append(json.loads(t))

def compact(node):
    if 'leaf' in node:
        return {'l': round(node['leaf'], 8)}
    fi = FEATURES.index(node['split'])
    out = {'f': fi, 't': round(node['split_condition'], 8)}
    kids = {c['nodeid']: c for c in node['children']}
    out['y'] = compact(kids[node['yes']])
    out['n'] = compact(kids[node['no']])
    out['m'] = 1 if node['missing'] == node['yes'] else 0
    return out

payload = {'type': 'xgboost', 'features': FEATURES, 'labels': labels, 'base_score': 0.5,
    'trees': [[compact(t) for t in cls] for cls in trees_by_class]}
out = root / 'server/model/model.js'
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text('export default ' + json.dumps(payload, separators=(',', ':')) + ';\n')
(root / 'artifacts').mkdir(exist_ok=True)
(root / 'artifacts/model.json').write_text(json.dumps(payload, separators=(',', ':')))
(root / 'artifacts/labels.json').write_text(json.dumps(labels))
(root / 'artifacts/feature_list.json').write_text(json.dumps(FEATURES))
joblib.dump(le, root / 'artifacts/label_encoder.joblib')
joblib.dump(model, root / 'artifacts/model.joblib')
print('exported', out)
