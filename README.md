# Food Spoilage Prediction (E-Nose)

FastAPI backend plus an Expo (React Native) cold-storage inventory app. E-nose inputs are `Mq-135`, `Mq-136`, `Temperature` and
`Humidity`; outputs are a status (`Safe` / `Warning` / `Danger`) and remaining shelf life in minutes.

```
Expo app  ──HTTP/JSON──>  FastAPI  ──>  inference (mock | XGBoost pickles)
                                  └──>  SQLite (readings, inventory, accounts)
```

| Path | Contents |
| --- | --- |
| `backend/app` | API, validation, inference, storage |
| `backend/models` | put `class_model.pkl` and `rsl_model.pkl` here |
| `backend/scripts/inspect_models.py` | prints what is inside the pickles |
| `mobile/src/app` | screens: sign-in and reset, Home, batches, alerts, AI insights, notifications, fridges, e-nose reading, history |
| `mobile/src/lib`, `mobile/src/components` | API client, theme tokens, shared UI |
| `client-web` | Client website (Figma "site web for clients"): Next.js frontend and API, see `client-web/README.md` |

## Run the backend (PowerShell, from this folder)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements-dev.txt
Copy-Item .env.example .env   # skip if .env already exists
.\.venv\Scripts\python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

If you already have a `backend/.env`, add `DEMO_EMAIL`, `DEMO_PASSWORD` and
`PROTOTYPE_PASSWORD_RESET` from `.env.example`, then restart the server.

API docs: http://localhost:8000/docs. Tests: `.\.venv\Scripts\python -m pytest`.

`--host 0.0.0.0` lets a phone on your network reach the API. Sign-in is demo level (no rate limiting),
the prediction and reading routes need no sign-in, and the prototype password reset lets anyone who can
reach the server take over the account. Use it only on a trusted network, set
`PROTOTYPE_PASSWORD_RESET=false`, or use `127.0.0.1` if you only need this computer.

Docker (Docker Desktop must be running):

```powershell
docker build -t enose-api backend
docker run --rm -p 8000:8000 -e MOCK_INFERENCE=true -v enose-data:/srv/data enose-api
```

## Run the mobile app (second terminal)

```powershell
cd mobile
npm install
Copy-Item .env.example .env   # skip if .env already exists
npx expo start
```

Press `w` for web, `a` for an Android emulator, or scan the QR code with an Expo Go that supports
SDK 58. Set `EXPO_PUBLIC_API_BASE_URL` in `mobile/.env` and restart Expo when the default is wrong:

| Where the app runs | API base URL |
| --- | --- |
| Web, iOS simulator | `http://localhost:8000` (default) |
| Android emulator | `http://10.0.2.2:8000` (default) |
| Physical phone | `http://<your computer's LAN IP>:8000` |

## Sign in

The demo account is created on first start from `DEMO_EMAIL` and `DEMO_PASSWORD` in `backend/.env`.
Changing `.env` later does not change an account that already exists. No email is ever sent: with
`PROTOTYPE_PASSWORD_RESET=true`, "Continue to password reset" opens the reset screen directly.

## Using your trained models

The trained pickles are in `backend/models/` and `backend/.env` has `MOCK_INFERENCE=false`. On the
12 rows of the notebook's `predict.csv`, labels and shelf life match exactly (scikit-learn 1.8.0 and
1.9.1). On Python 3.15 you will see version warnings from scikit-learn and XGBoost at startup.

To replace the models:

1. Copy `class_model.pkl` and `rsl_model.pkl` into `backend/models/`.
2. Match `scikit-learn` and `xgboost` in `requirements.txt` to your training versions.
3. Inspect them: `.\.venv\Scripts\python scripts\inspect_models.py`
4. Set `MOCK_INFERENCE=false` in `backend/.env` and restart.
5. Check `GET /health`.

Only load pickle files you created yourself: unpickling can run code.

The notebook saves them as `{model, scaler, features, class_names}` and
`{model, scaler_sensors, features}`; both are handled. The loader also accepts a dict (`model`,
`scaler_class` / `scaler_rsl`, optional `label_encoder` or
`class_mapping`, optional `feature_names`), a tuple, or a bare estimator. Check these in `/health`
against your notebook:

- `label_mapping`: model class index to status. A `LabelEncoder` fitted on strings is alphabetical
  (`Danger, Safe, Warning`). If the source says `default (UNVERIFIED)`, set `CLASS_LABELS`.
- `scalers_loaded`: both should be `true` if you trained with scaling.
- `rsl_class_feature`: whether the predicted class is fed to the RSL model, and where
  (`before_scaling`, `after_scaling`, `unused`). The value passed is the model's class index.

Compare a few rows from the notebook with `/predict` before trusting the results.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | status, mock/model mode, loaded models and scalers |
| POST | `/predict` | predict only, nothing stored |
| POST | `/readings` | predict and store (`source`: `manual`, `simulation`, `sensor`) |
| GET | `/history?limit=50` | stored readings, newest first |
| POST | `/auth/sign-in`, `/auth/sign-out`, `/auth/forgot`, `/auth/reset` | account |
| GET | `/inventory` | batches, fridges, alerts, insights, notifications (sign-in) |
| POST | `/batches` | add a batch (sign-in) |
| POST | `/batches/{serial}/readings` | run the model and update the batch (sign-in) |
| POST | `/notifications/read`, `/notifications/{id}/read` | mark read (sign-in) |
| POST | `/insights/{id}/review` | record an inspection (sign-in) |
| POST | `/fridge-requests` | store an equipment request (sign-in) |

Signed-in routes take `Authorization: Bearer <token>` from `/auth/sign-in`.

```json
{ "Mq-135": 350, "Mq-136": 200, "Temperature": 16, "Humidity": 72 }
```

A sensor device can post to `/readings` with `"source": "sensor"`, but that only adds to history.
Updating a batch needs `/batches/{serial}/readings` with a sign-in. The app polls every 5 s.
Predictions include `out_of_range`, the inputs that fall outside the training range.

## Domain rules

- Class thresholds on TVC: `<= 4.0` Safe, between 4.0 and 5.0 Warning, `>= 5.0` Danger.
- `class_id` is 0 Safe, 1 Warning, 2 Danger. `model_class_index` is the classifier's raw index.
- RSL is never negative. A Danger result below 1 minute reports 0, as in the notebook.
- Inputs: `Mq-135` and `Mq-136` above 0, temperature -50 to 100, humidity 0 to 100.
- **Training range:** roughly Mq-135 1-550, Mq-136 70-550, temperature **29-33 °C**, humidity 54-90 %.
  The models have seen almost nothing outside it, so do not trust results for refrigerated storage.
- A batch reading raises an alert for Warning, Danger, or less than 240 minutes left
  (`LOW_RSL_MINUTES` in `backend/.env`). The app shows "Low reliability" on out-of-range inputs.

**Mock mode** is a hand-written heuristic over the two gas sensors (see `MOCK_RANGES` in
`backend/app/inference.py`). It exists to test the app and says nothing about real food safety.
The app's presets use values from the notebook's time-series plots.

## What comes from the AI and what is demo data

- **From the model:** any reading you send for a batch sets its status (Safe → Fresh, Warning,
  Danger → Spoiled), its shelf life, and any new alert, insight and notification.
- **Seeded from the Figma design:** fridges and their temperatures, 24 batches, the first 3 alerts,
  4 AI insights, 6 notifications and the camera image. Only Spinach (VG-2026-044) starts with an
  e-nose reading; the other 23 statuses are recorded demo values until you send a reading.

## Design

The screens follow the Figma file `meat-prblm`. Additions to it: a dark theme (the moon/sun icon at the top of Home; changing it reloads the app), Simulate and History tabs, the AI estimate card, the buttons to
add an e-nose reading, "Test sensor values", a sign-out icon, and the
low-reliability note. The NH₃ tile shows the raw MQ-135 value, not ppm. It was checked in the web
build, not on a phone or emulator.
## Assets & Datasets
- [Project Drive Folder](https://drive.google.com/drive/folders/1A7x1LiQRH-Z4XXlr1SyRhd43w_g6BCK6?usp=drive_link)
