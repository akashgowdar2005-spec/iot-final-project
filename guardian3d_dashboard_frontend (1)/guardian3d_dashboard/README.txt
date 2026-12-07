# GUARDIAN 3D Dashboard Frontend

## Run locally
1. Extract this ZIP.
2. Open the folder in VS Code.
3. Open `index.html` in a browser, or use the VS Code Live Server extension.
4. The dashboard starts in DEMO MODE with simulated values.

## Connect live WebSocket data
Open `app.js`:
- Change `const DEMO_MODE = true;` to `false`.
- Set `WS_URL` to your actual backend WebSocket URL, for example:
  `ws://localhost:8080` for local development.
  Use `wss://...` when your website is hosted over HTTPS.

Your Node.js server must accept WebSocket clients and forward MQTT messages to them.

## Expected message format
Publish/forward JSON like:
```json
{
  "cover_distance": 5.0,
  "cover_status": "CLOSED",
  "water_distance": 6.5,
  "water_level": 35,
  "temperature": 28,
  "humidity": 70,
  "gas_raw": 125
}
```

The frontend also derives cover status if only `cover_distance` is sent:
- greater than 10 cm => OPEN
- 10 cm or less => CLOSED

This 10 cm threshold is an example. Calibrate it to your physical installation.

For water percentage, send `water_level` directly, or send both `water_distance` and `empty_distance`.

## Important
- MQTT credentials belong in ESP32/backend configuration, not browser JavaScript.
- Do not expose private broker credentials in frontend code.
- `broker.emqx.io` is a public broker. Use a unique topic and authenticated TLS broker for production.
- MQ-135 raw ADC values are displayed as raw signals only. They are not calibrated gas concentrations and cannot be used to declare a sewer safe.
- Demo values are simulated, not actual sensor readings.
