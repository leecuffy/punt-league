/*
  # Restrict Racing to UK and Ireland Only

  1. Data Cleanup
    - Delete all non-UK/Ireland racing venues
    - Cascading deletes automatically remove related:
      - race_meetings
      - races
      - race_runners
      - race_bets

  2. Country Normalization
    - Normalize remaining UK variations to 'GB'
    - Normalize remaining Ireland variations to 'IE'
    - Ensures consistent querying

  3. Notes
    - Safe to run multiple times (idempotent)
    - Preserves all UK and Ireland data
    - UK variations: GB, UK, England, Scotland, Wales, United Kingdom
    - Ireland variations: IE, IRE, Ireland
*/

-- Delete all non-UK/Ireland racing venues
-- This will cascade delete related meetings, races, runners, and bets
DELETE FROM racing_venues
WHERE UPPER(country) NOT IN (
  'GB', 'UK', 'ENGLAND', 'SCOTLAND', 'WALES', 'UNITED KINGDOM',
  'IE', 'IRE', 'IRELAND'
);

-- Normalize UK country codes to 'GB'
UPDATE racing_venues
SET country = 'GB'
WHERE UPPER(country) IN ('UK', 'ENGLAND', 'SCOTLAND', 'WALES', 'UNITED KINGDOM');

-- Normalize Ireland country codes to 'IE'
UPDATE racing_venues
SET country = 'IE'
WHERE UPPER(country) IN ('IRE', 'IRELAND');
