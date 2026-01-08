/*
  # Add Major UK and Irish Racing Venues

  1. Changes
    - Adds unique constraint on racing_venues.name to prevent duplicates
    - Inserts comprehensive list of major UK racing venues
    - Inserts comprehensive list of major Irish racing venues
    - Uses ON CONFLICT to avoid duplicates
    - Covers flat racing and National Hunt venues across both regions

  2. UK Venues Added
    - Flat racing: Newmarket, Epsom, Goodwood, York, Ascot, etc.
    - National Hunt: Cheltenham, Aintree, Kempton Park, etc.
    - All-weather: Lingfield, Southwell, Wolverhampton, etc.

  3. Irish Venues Added
    - Major courses: The Curragh, Leopardstown, Punchestown, etc.
    - Regional venues: Cork, Galway, Limerick, etc.
    - National Hunt: Fairyhouse, Naas, Down Royal, etc.
*/

-- Add unique constraint on venue name if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'racing_venues_name_key'
  ) THEN
    ALTER TABLE racing_venues ADD CONSTRAINT racing_venues_name_key UNIQUE (name);
  END IF;
END $$;

-- Insert major UK racing venues
INSERT INTO racing_venues (name, country, track_type) VALUES
  -- Major flat racing venues
  ('Newmarket', 'GB', 'Turf'),
  ('York', 'GB', 'Turf'),
  ('Epsom', 'GB', 'Turf'),
  ('Goodwood', 'GB', 'Turf'),
  ('Ascot', 'GB', 'Turf'),
  ('Doncaster', 'GB', 'Turf'),
  ('Newbury', 'GB', 'Turf'),
  ('Sandown', 'GB', 'Turf'),
  ('Haydock', 'GB', 'Turf'),

  -- Major National Hunt venues
  ('Cheltenham', 'GB', 'Turf'),
  ('Aintree', 'GB', 'Turf'),
  ('Kempton Park', 'GB', 'Turf'),
  ('Wetherby', 'GB', 'Turf'),
  ('Chepstow', 'GB', 'Turf'),
  ('Uttoxeter', 'GB', 'Turf'),
  ('Wincanton', 'GB', 'Turf'),
  ('Worcester', 'GB', 'Turf'),
  ('Stratford', 'GB', 'Turf'),
  ('Sedgefield', 'GB', 'Turf'),
  ('Hexham', 'GB', 'Turf'),
  ('Kelso', 'GB', 'Turf'),
  ('Market Rasen', 'GB', 'Turf'),
  ('Musselburgh', 'GB', 'Turf'),
  ('Perth', 'GB', 'Turf'),
  ('Carlisle', 'GB', 'Turf'),
  ('Bangor-on-Dee', 'GB', 'Turf'),
  ('Ffos Las', 'GB', 'Turf'),

  -- All-weather tracks
  ('Lingfield', 'GB', 'All-Weather'),
  ('Southwell', 'GB', 'All-Weather'),
  ('Wolverhampton', 'GB', 'All-Weather'),
  ('Kempton', 'GB', 'All-Weather'),
  ('Newcastle', 'GB', 'All-Weather'),

  -- Additional major venues
  ('Chester', 'GB', 'Turf'),
  ('Ripon', 'GB', 'Turf'),
  ('Catterick', 'GB', 'Turf'),
  ('Nottingham', 'GB', 'Turf'),
  ('Beverley', 'GB', 'Turf'),
  ('Pontefract', 'GB', 'Turf'),
  ('Yarmouth', 'GB', 'Turf'),
  ('Windsor', 'GB', 'Turf'),
  ('Bath', 'GB', 'Turf'),
  ('Salisbury', 'GB', 'Turf'),
  ('Fontwell', 'GB', 'Turf'),
  ('Plumpton', 'GB', 'Turf'),
  ('Ludlow', 'GB', 'Turf'),
  ('Fakenham', 'GB', 'Turf'),
  ('Hereford', 'GB', 'Turf'),
  ('Huntingdon', 'GB', 'Turf'),
  ('Warwick', 'GB', 'Turf'),
  ('Leicester', 'GB', 'Turf'),
  ('Towcester', 'GB', 'Turf'),
  ('Taunton', 'GB', 'Turf')
ON CONFLICT (name) DO NOTHING;

-- Insert major Irish racing venues
INSERT INTO racing_venues (name, country, track_type) VALUES
  -- Major flat racing venues
  ('The Curragh', 'IRE', 'Turf'),
  ('Leopardstown', 'IRE', 'Turf'),
  ('Cork', 'IRE', 'Turf'),
  ('Galway', 'IRE', 'Turf'),
  ('Naas', 'IRE', 'Turf'),
  ('Dundalk', 'IRE', 'All-Weather'),

  -- Major National Hunt venues
  ('Punchestown', 'IRE', 'Turf'),
  ('Fairyhouse', 'IRE', 'Turf'),
  ('Down Royal', 'IRE', 'Turf'),

  -- Regional venues
  ('Limerick', 'IRE', 'Turf'),
  ('Tipperary', 'IRE', 'Turf'),
  ('Clonmel', 'IRE', 'Turf'),
  ('Killarney', 'IRE', 'Turf'),
  ('Listowel', 'IRE', 'Turf'),
  ('Gowran Park', 'IRE', 'Turf'),
  ('Navan', 'IRE', 'Turf'),
  ('Bellewstown', 'IRE', 'Turf'),
  ('Laytown', 'IRE', 'Turf'),
  ('Sligo', 'IRE', 'Turf'),
  ('Kilbeggan', 'IRE', 'Turf'),
  ('Roscommon', 'IRE', 'Turf'),
  ('Ballinrobe', 'IRE', 'Turf'),
  ('Thurles', 'IRE', 'Turf'),
  ('Wexford', 'IRE', 'Turf'),
  ('Tramore', 'IRE', 'Turf'),
  ('Downpatrick', 'IRE', 'Turf')
ON CONFLICT (name) DO NOTHING;
