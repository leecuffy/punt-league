/*
  # Add URL field to banners table

  ## Overview
  Adds a URL field to the banners table to support affiliate links and clickable banners.

  ## Changes
  - Add `url` column to banners table for affiliate links
  - Add `button_text` column for custom call-to-action text

  ## Usage
  When creating banners with affiliate links, set the url field to the affiliate URL.
  The banner will become clickable and open the URL when tapped.
*/

-- Add URL field for affiliate links
ALTER TABLE banners 
ADD COLUMN IF NOT EXISTS url TEXT,
ADD COLUMN IF NOT EXISTS button_text TEXT DEFAULT 'Learn More';

-- Add comment explaining the field
COMMENT ON COLUMN banners.url IS 'Optional URL for clickable banners (e.g., affiliate links)';
COMMENT ON COLUMN banners.button_text IS 'Custom button text for clickable banners';
