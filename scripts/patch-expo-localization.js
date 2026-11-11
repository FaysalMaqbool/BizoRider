#!/usr/bin/env node
/**
 * Xcode 26 added Calendar.Identifier cases that expo-localization 16 does not list.
 * Keep the switch exhaustive so the iOS build compiles on SDK 52.
 */
const fs = require('fs');
const path = require('path');

const filePath = path.join(
  __dirname,
  '..',
  'node_modules',
  'expo-localization',
  'ios',
  'LocalizationModule.swift',
);

const needle = `    case .iso8601:
      return "iso8601"
    }`;

const patch = `    case .iso8601:
      return "iso8601"
    @unknown default:
      return "iso8601"
    }`;

if (!fs.existsSync(filePath)) {
  process.exit(0);
}

const source = fs.readFileSync(filePath, 'utf8');
if (source.includes('@unknown default:')) {
  process.exit(0);
}
if (!source.includes(needle)) {
  console.warn('[patch-expo-localization] Swift switch did not match; skipped.');
  process.exit(0);
}

fs.writeFileSync(filePath, source.replace(needle, patch));
console.log('[patch-expo-localization] Added a calendar fallback for Xcode 26.');
