/*
  # Create Race Runners System

  1. New Tables
    - `race_runners`
      - `id` (uuid, primary key)
      - `race_id` (uuid, foreign key to races)
      - `runner_number` (integer) - Position number (1, 2, 3, etc.)
      - `horse_name` (text) - Name of the horse
      - `jockey_name` (text) - Name of the jockey
      - `jockey_claim` (text) - Jockey's weight allowance (e.g., "(3)")
      - `trainer_name` (text) - Name of the trainer
      - `weight` (text) - Weight carried (e.g., "12-0")
      - `age` (integer) - Horse's age
      - `form` (text) - Recent form (e.g., "9/4, 5/2, 9/4")
      - `odds` (text) - Current odds (e.g., "2/1", "5/2")
      - `odds_decimal` (decimal) - Decimal odds for calculations
      - `silk_colors` (jsonb) - Colors for the silk (e.g., {"primary": "#FF0000", "secondary": "#FFFFFF"})
      - `horse_id` (text) - Horse reference ID
      - `is_favorite` (boolean) - Whether this is the race favorite
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on race_runners table
    - Anyone can view race runners (public data)
    - Only admins can manage runners

  3. Indexes
    - Index on race_id for fast queries
    - Index on runner_number for ordering
*/

-- Create race_runners table
CREATE TABLE IF NOT EXISTS race_runners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  race_id uuid REFERENCES races(id) ON DELETE CASCADE,
  runner_number integer NOT NULL,
  horse_name text NOT NULL,
  jockey_name text NOT NULL,
  jockey_claim text,
  trainer_name text NOT NULL,
  weight text NOT NULL,
  age integer NOT NULL,
  form text,
  odds text NOT NULL,
  odds_decimal decimal(10,2) NOT NULL,
  silk_colors jsonb DEFAULT '{"primary": "#FF0000", "secondary": "#FFFFFF"}',
  horse_id text,
  is_favorite boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_race_runners_race_id ON race_runners(race_id);
CREATE INDEX IF NOT EXISTS idx_race_runners_number ON race_runners(runner_number);

-- Enable RLS
ALTER TABLE race_runners ENABLE ROW LEVEL SECURITY;

-- RLS Policies for race_runners
CREATE POLICY "Anyone can view race runners"
  ON race_runners FOR SELECT
  TO public
  USING (true);