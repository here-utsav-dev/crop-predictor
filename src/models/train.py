import json
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from sklearn.preprocessing import LabelEncoder
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, top_k_accuracy_score, precision_recall_fscore_support
from xgboost import XGBClassifier

FEATURES = ["temperature", "humidity", "ph", "rainfall"]
ART = Path("artifacts")
ART.mkdir(exist_ok=True)

def train():
    df = pd.read_csv("data/raw/Crop_recommendation.csv")[FEATURES + ["label"]]
    X = df[FEATURES]
    le = LabelEncoder()
    y = le.fit_transform(df["label"])
    labels = list(le.classes_)

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, stratify=y, random_state=42)
    model = XGBClassifier(n_estimators=100, max_depth=4, learning_rate=0.1, subsample=0.9,
        colsample_bytree=0.9, objective='multi:softprob', num_class=len(labels),
        eval_metric='mlogloss', random_state=42, n_jobs=4)
    model.fit(X_train, y_train)
    p = model.predict_proba(X_test)
    pred = p.argmax(1)
    print('accuracy=', round(accuracy_score(y_test, pred), 4))
    print('top5=', round(top_k_accuracy_score(y_test, p, k=5, labels=np.arange(len(labels))), 4))
    pr, re, f1, _ = precision_recall_fscore_support(y_test, pred, average='macro', zero_division=0)
    print('precision_macro=', round(pr,4), 'recall_macro=', round(re,4), 'f1_macro=', round(f1,4))

    model.fit(X, y)
    joblib.dump(model, ART / "model.joblib")
    joblib.dump(le, ART / "label_encoder.joblib")
    (ART / "feature_list.json").write_text(json.dumps(FEATURES))
    (ART / "labels.json").write_text(json.dumps(labels))
    print('saved artifacts/')

if __name__ == "__main__":
    train()
