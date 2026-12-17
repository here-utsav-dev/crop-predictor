import warnings, numpy as np, pandas as pd
from pathlib import Path
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler, LabelEncoder
from sklearn.metrics import accuracy_score, top_k_accuracy_score
from sklearn.neural_network import MLPClassifier
warnings.filterwarnings('ignore')
try:
    from xgboost import XGBClassifier
except Exception:
    XGBClassifier = None

root = Path(__file__).resolve().parents[1]
csv = root / 'data/raw/Crop_recommendation.csv'
FEATURES = ['temperature','humidity','ph','rainfall']
df = pd.read_csv(csv)
X = df[FEATURES].copy()
le = LabelEncoder(); y = le.fit_transform(df['label'])
Xtr,Xte,ytr,yte = train_test_split(X,y,test_size=0.2,stratify=y,random_state=42)
scaler = StandardScaler(); Xtr_s=scaler.fit_transform(Xtr); Xte_s=scaler.transform(Xte)

def report(name, probs, yte):
    pred = probs.argmax(1)
    return {'model':name,'accuracy':round(accuracy_score(yte,pred),4),
            'top5':round(top_k_accuracy_score(yte,probs,k=5,labels=np.arange(probs.shape[1])),4)}

rows=[]
mlp = MLPClassifier(hidden_layer_sizes=(64,32),activation='relu',solver='adam',batch_size=32,
    max_iter=500,early_stopping=True,validation_fraction=0.15,n_iter_no_change=15,random_state=42)
mlp.fit(Xtr_s,ytr); rows.append(report('MLP(sklearn,64-32)', mlp.predict_proba(Xte_s), yte))
if XGBClassifier:
    xgb = XGBClassifier(n_estimators=300,max_depth=4,learning_rate=0.08,subsample=0.9,
        colsample_bytree=0.9,objective='multi:softprob',num_class=len(le.classes_),
        eval_metric='mlogloss',random_state=42,n_jobs=4)
    xgb.fit(Xtr,ytr); rows.append(report('XGBoost', xgb.predict_proba(Xte), yte))
else:
    rows.append({'model':'XGBoost','accuracy':None,'top5':None,'note':'xgboost not installed'})
print('dataset_rows=',len(df),'classes=',len(le.classes_),'features=',FEATURES)
for r in rows: print(r)
