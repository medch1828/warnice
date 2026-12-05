# WarnIce — Technical Document ⚙️

AI-assisted food spoilage monitoring for cold storage. Built during a 36-hour hackathon.

| Team member | Role |
| --- | --- |
| Mohamed | IT |
| Selma | Design |
| Raouane | Business |
| Haythem | Marketing |

## 1. Problem and solution

Food in cold storage can spoil before anyone notices, which causes waste and health risks.

WarnIce combines an electronic nose (gas, temperature and humidity sensors) with machine learning
to rate food as **Safe**, **Warning** or **Danger**, estimate the remaining shelf life, and alert
the people who manage the fridges.

## 2. What we built

| Component | Description | State |
| --- | --- | --- |
| AI models | Freshness classifier and shelf-life regressor | Working, used by the API |
| Backend API | Predictions, storage, accounts, inventory, alerts | Working locally |
| Mobile app | Batches, fridges, alerts, AI insights, sensor readings | Checked in the web build, not yet on a phone |
| Landing website | Presentation, quote and guide forms, accounts, admin dashboard (FR / EN / AR) | Working locally |
| Client website | Live-style monitoring, stock and traceability, risk ranking, demo requests | Working locally, on demo data |
| E-nose device | ESP32 with MQ-135, MQ-136 and DHT22, plus a 3D enclosure | Built, **not yet sending data to the app** |

## 3. Architecture

```mermaid
flowchart LR
    subgraph Device["E-nose device"]
        S["MQ-135, MQ-136, DHT22"] --> E["ESP32"]
    end
    E -. "planned: Wi-Fi / HTTP" .-> API
    M["Mobile app (Expo)"] <-- "HTTP / JSON" --> API["FastAPI backend"]
    API --> AI["XGBoost models"]
    API --> DB[("SQLite")]
    L["Landing website (Next.js)"] --> LDB[("SQLite")]
    C["Client website (Next.js)"] --> CDB[("SQLite")]
```

The dashed link is not implemented yet. Today, readings are entered or simulated in the mobile app.
The two websites are separate applications with their own databases and demo data; they do not yet
call the AI backend.

## 4. Technologies

| Area | Technologies |
| --- | --- |
| Machine learning | XGBoost, scikit-learn, pandas, NumPy |
| Backend | Python, FastAPI, Pydantic, Uvicorn, SQLite, Docker |
| Mobile | Expo, React Native, Expo Router, TypeScript |
| Websites | Next.js 16, React 19, TypeScript, Tailwind CSS 4, Prisma 7, SQLite, Zod |
| Hardware | ESP32, MQ-135, MQ-136, DHT22, voltage divider |
| Design | Figma, FreeCAD (scripted enclosure) |

## 5. The AI

### Inputs and outputs

```mermaid
flowchart LR
    I["MQ-135, MQ-136, temperature, humidity"] --> C["XGBoost classifier"]
    C --> ST["Safe / Warning / Danger"]
    I --> R["XGBoost regressor"]
    ST --> R
    R --> T["Remaining shelf life (minutes)"]
```

Inputs are standardised before each model. The predicted class is also an input of the shelf-life model.

### Training data

- 20,815 sensor samples, 18,389 after cleaning.
- Classes come from TVC (total viable count, a bacterial load measure): Safe ≤ 4.0,
  Warning between 4.0 and 5.0, Danger ≥ 5.0.
- Split: 12,871 training, 2,759 validation and 2,759 test samples (stratified).

### Test results

| Model | Metric | Value |
| --- | --- | --- |
| Classifier | Accuracy | 98.9 % |
| Classifier | Macro F1 | 0.982 |
| Shelf life | Mean absolute error | 1.06 min |
| Shelf life | R² | 0.999 |

**Read these with care.** Samples come from a time series and were split at random, so very similar
neighbouring samples can be in both training and test sets. Real-world accuracy is likely lower.
The shelf-life figures were also measured with the true class as input, not the predicted one.

## 6. Main features

### Mobile app
- Sign-in and password reset (prototype level).
- Add, filter and follow food batches (meat, vegetables, fruit).
- Fridge list and details, and equipment requests.
- Sensor reading entry and simulation, with history.
- Alerts, notifications and AI insights.
- "Low reliability" warning when an input is outside the training range.
- Light and dark themes.

### Backend API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Service and model status |
| POST | `/predict` | Predict without storing |
| POST | `/readings` | Predict and store |
| GET | `/history` | Past readings |
| POST | `/auth/*` | Sign-in, sign-out, password reset |
| GET | `/inventory` | Batches, fridges, alerts, insights, notifications |
| POST | `/batches`, `/batches/{serial}/readings` | Add a batch, update it with a reading |

### Websites
- **Landing site:** three languages, light and dark, quote and guide forms, accounts, admin dashboard.
- **Client site:** temperature charts, stock register, batch traceability, notification centre and a
  risk ranking. This ranking is **rule-based** (temperature, door, power, humidity and expiry), not
  the machine learning model.

## 7. How it works

```mermaid
sequenceDiagram
    participant U as User
    participant A as Mobile app
    participant B as Backend
    participant M as Models
    U->>A: Add a sensor reading to a batch
    A->>B: POST /batches/{serial}/readings
    B->>M: Classify, then estimate shelf life
    M-->>B: Status and minutes left
    B->>B: Save, update batch, create alert if needed
    B-->>A: Result
    A-->>U: Updated status and alerts
```

An alert is raised for Warning, Danger, or less than 240 minutes of shelf life left.

## 8. Hardware

![E-nose assembly](screenshots/hardware-assembly.png)

*3D model of the sensor chamber and wiring (FreeCAD).*

Air enters through the end wall, passes the DHT22, then the two gas sensors, and leaves through the
side vents. The ESP32 sits in a separate, double-walled bay.

| Connection | ESP32 pin |
| --- | --- |
| MQ-135 analog output (through voltage divider) | GPIO34 |
| MQ-136 analog output (through voltage divider) | GPIO35 |
| DHT22 data | GPIO4 |
| MQ sensors power | 5 V (VIN) |
| DHT22 power | 3V3 |

The divider (10 kΩ / 15 kΩ) lowers the sensors' 5 V output to 3 V to protect the ESP32.

## 9. Run the project

Setup steps are in the [main README](../README.md) and in each website's own README.

## 10. Limitations

- **Cold storage is not validated.** The training data covers about 29–33 °C. Predictions for
  refrigerated food are not reliable.
- The device is not connected to the app, and raw ESP32 values still need calibration to the scale
  of the training data.
- Much of what the apps show (fridges, most batches, temperatures) is demo data.
- Authentication in the mobile backend is demo level: no rate limiting, and some routes are open.
- Everything runs locally; nothing is deployed.

## 11. Next steps

1. Write the ESP32 firmware to send readings to `POST /readings` and link them to batches.
2. Calibrate the sensors.
3. Collect refrigerated data for each food type and retrain, splitting by experiment or by time.
4. Connect the websites to the AI backend.
5. Strengthen security and deploy.

## 12. Links

- GitHub: _to be added_
- Figma: _to be added_
- Demo video: _to be added_
