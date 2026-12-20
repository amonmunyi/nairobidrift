{
  "name": "nairobidrift",
  "version": "0.2.0",
  "private": true,
  "type": "module",
  "description": "EAFC match tracking and performance analytics",
  "scripts": {
    "dev": "vite --host 0.0.0.0",
    "build": "tsc -b && vite build",
    "preview": "vite preview --host 0.0.0.0",
    "typecheck": "tsc -b --pretty false",
    "test:rules": "vitest run tests/firestore.rules.test.ts",
    "test:rules:emulator": "firebase emulators:exec --project nairobidrift-rules-test --only firestore \"npm run test:rules\"",
    "test:domain": "vitest run tests/domain.test.ts",
    "test:player-data": "node --test tests/player-data.test.mjs",
    "validate:futdb": "node scripts/validate-futdb-api.mjs",
    "test:futdb": "node --test tests/futdb-api.test.mjs",
    "test:ingestion": "node --test tests/player-ingestion.test.mjs",
    "sync:players": "node scripts/sync-player-data.mjs",
    "prebuild": "npm run test:domain && npm run test:player-data && npm run test:futdb && npm run test:ingestion && npm run test:player-intelligence",
    "test:player-intelligence": "vitest run tests/player-intelligence.test.ts"
  },
  "dependencies": {
    "firebase": "^12.4.0",
    "lucide-react": "^0.468.0",
    "react": "^19.1.1",
    "react-dom": "^19.1.1",
    "tesseract.js": "^6.0.1"
  },
  "devDependencies": {
    "@types/react": "^19.1.12",
    "@types/react-dom": "^19.1.9",
    "@vitejs/plugin-react": "^5.0.2",
    "@firebase/rules-unit-testing": "^5.0.0",
    "firebase-tools": "^14.15.2",
    "typescript": "^5.9.2",
    "vite": "^7.1.5",
    "vitest": "^3.2.4"
  }
}