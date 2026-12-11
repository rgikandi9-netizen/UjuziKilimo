# UjuziKilimo — Agricultural Edge Cloud

A dependency-free, browser-based field tracker for Agricultural Edge Cloud (AEC) demonstration nodes. It records the eight AEC variables, associates observations with GPS coordinates, fixed spatial points, timestamps and photo references, calculates node compliance and Schedule A shares, and exports node records with a SHA-256 integrity checksum.

## Run the field app

Python 3 is sufficient; there are no runtime npm dependencies.

```bash
npm run dev
```

Open http://localhost:5173. For a production-style static build:

```bash
npm run build
python3 -m http.server 4173 --directory dist
```

The app stores its working records in this browser's local storage. Use the same browser and device to continue a local dataset. Browser storage is not a cloud backup; export and securely retain signed JSON files regularly. GPS access and Web Crypto hashing generally require localhost or an HTTPS origin.

## AEC observation protocol

Every verified observation requires:

1. Soil Moisture Gradient — volumetric water content at 10 cm and 30 cm.
2. Thermal Stability Index — surface and sub-surface temperatures.
3. Mulch Depth — centimetres at a fixed ridge point.
4. Biomass Velocity — sentinel dry-matter accumulation evidence.
5. Decomposition Rate — mesh-bag mass-loss evidence.
6. Canopy / Haulm Vigour — score from 1 to 5.
7. Pest & Disease Pressure — score from 0 to 3.
8. Ridge Structural Integrity — Intact, Minor, or Compromised.

It also requires a registered node, observer, observation timestamp, GPS coordinates, fixed spatial note, photo reference, and explicit timestamp/photo confirmation. Do not estimate, fabricate, or backdate missing measurements.

## Schedule A

`Node Share (%) = (Node Verified Observations / Total Network Verified Observations) × Farmer Pool %`

The default farmer pool is 50%. The 90% data-quality bonus flag is calculated from verified observations divided by all observations for that node. These are tracker calculations, not payment authorization.

## CSV validation and exports

The repository also contains a CSV validation/export workflow:

```bash
python3 scripts/validate_aec_logs.py --data-dir data --report reports/month1_summary.md
python3 scripts/aec_export.py templates/aec_observation_log.csv --out data/exports
``

The CSV logging kit and browser tracker are separate input workflows; keep their schemas distinct unless a deliberate migration is implemented.

## Checks

```bash
npm test
npm run test:python
npm run lint
npm run build
``

## Important limitations

This is a local-first prototype, not a multi-user synchronization service. Browser local storage can be cleared or lost with the device. SHA-256 detects changes to an exported payload; it is not a digital signature, identity proof, trusted timestamp, or substitute for a signed/hash-chained audit service. Protect exports and maintain independent backups.
