/*
  # Create Banners System for Competitions and Prizes

  1. New Tables
    - `banners`
      - `id` (uuid, primary key) - Unique identifier
      - `title` (text) - Banner title/headline
      - `description` (text) - Competition or prize details
      - `type` (text) - Banner type: 'competition', 'prize', 'announcement'
      - `is_active` (boolean) - Whether banner is currently displayed
      - `priority` (integer) - Display order (higher = shown first)
      - `start_date` (timestamptz) - When banner becomes active
      - `end_date` (timestamptz) - When banner expires
      - `background_color` (text) - Custom background color (hex)
      - `text_color` (text) - Custom text color (hex)
      - `created_at` (timestamptz) - Creation timestamp
      - `updated_at` (timestamptz) - Last update timestamp
      - `created_by` (uuid) - Admin user who created it

  2. Security
    - Enable RLS on `banners` table
    - Anyone can view active banners
    - Only authenticated users can manage banners (for admin panel)

  3. Indexes
    - Index on `is_active` and `priority` for efficient querying
    - Index on `start_date` and `end_date` for date filtering
*/

CREATE TABLE IF NOT EXISTS banners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  type text NOT NULL DEFAULT 'announcement',
  is_active boolean DEFAULT true,
  priority integer DEFAULT 0,
  start_date timestamptz DEFAULT now(),
  end_date timestamptz,
  background_color text DEFAULT '#007AFF',
  text_color text DEFAULT '#FFFFFF',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

-- Create indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_banners_active_priority 
  ON banners(is_active, priority DESC) 
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_banners_dates 
  ON banners(start_date, end_date);

-- Enable RLS
ALTER TABLE banners ENABLE ROW LEVEL SECURITY;

-- Allow everyone to view active banners
CREATE POLICY "Anyone can view active banners"
  ON banners FOR SELECT
  USING (
    is_active = true 
    AND start_date <= now() 
    AND (end_date IS NULL OR end_date >= now())
  );

-- Authenticated users can view all banners (for admin panel)
CREATE POLICY "Authenticated users can view all banners"
  ON banners FOR SELECT
  TO authenticated
  USING (true);

-- Authenticated users can create banners
CREATE POLICY "Authenticated users can create banners"
  ON banners FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = created_by);

-- Authenticated users can update banners
CREATE POLICY "Authenticated users can update banners"
  ON banners FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Authenticated users can delete banners
CREATE POLICY "Authenticated users can delete banners"
  ON banners FOR DELETE
  TO authenticated
  USING (true);

-- Insert sample competition banner
INSERT INTO banners (title, description, type, priority, background_color, text_color)
VALUES (
  'Weekly Leaderboard Prize: £500',
  'Top 3 players win cash prizes! 1st: £250 | 2nd: £150 | 3rd: £100',
  'competition',
  10,
  '#FF9500',
  '#FFFFFF'
);