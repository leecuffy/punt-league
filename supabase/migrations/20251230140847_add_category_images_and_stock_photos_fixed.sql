/*
  # Add Category Images and Stock Photo Library
  
  1. Changes
    - Add default_image_url to news_categories for fallback images
    - Create stock_images table for sport-specific images
    - Seed categories with relevant Pexels images
    - Seed stock images library for dynamic assignment
    
  2. Stock Images
    - Football images from Pexels
    - Darts images (Luke Littler themed)
    - Racing/Horse racing images
    - Boxing, MMA, Rugby, Golf, F1 images
    - All images are high-quality stock photos
*/

-- Add default image to categories
ALTER TABLE news_categories 
ADD COLUMN IF NOT EXISTS default_image_url TEXT;

-- Create stock images library
CREATE TABLE IF NOT EXISTS stock_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID REFERENCES news_categories(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  description TEXT,
  keywords TEXT[],
  photographer TEXT,
  source TEXT DEFAULT 'pexels',
  is_active BOOLEAN DEFAULT true,
  usage_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_stock_images_category ON stock_images(category_id);
CREATE INDEX IF NOT EXISTS idx_stock_images_keywords ON stock_images USING gin(keywords);
CREATE INDEX IF NOT EXISTS idx_stock_images_active ON stock_images(is_active) WHERE is_active = true;

-- Update categories with default images from Pexels
UPDATE news_categories SET default_image_url = 'https://images.pexels.com/photos/274506/pexels-photo-274506.jpeg' WHERE slug = 'football';
UPDATE news_categories SET default_image_url = 'https://images.pexels.com/photos/163452/basketball-dunk-blue-game-163452.jpeg' WHERE slug = 'darts';
UPDATE news_categories SET default_image_url = 'https://images.pexels.com/photos/2294361/pexels-photo-2294361.jpeg' WHERE slug = 'trending';
UPDATE news_categories SET default_image_url = 'https://images.pexels.com/photos/3621227/pexels-photo-3621227.jpeg' WHERE slug = 'boxing';
UPDATE news_categories SET default_image_url = 'https://images.pexels.com/photos/2774556/pexels-photo-2774556.jpeg' WHERE slug = 'mma';
UPDATE news_categories SET default_image_url = 'https://images.pexels.com/photos/1618200/pexels-photo-1618200.jpeg' WHERE slug = 'rugby';
UPDATE news_categories SET default_image_url = 'https://images.pexels.com/photos/114296/pexels-photo-114296.jpeg' WHERE slug = 'golf';
UPDATE news_categories SET default_image_url = 'https://images.pexels.com/photos/12789/pexels-photo-12789.jpeg' WHERE slug = 'f1';

-- Insert stock images library (Football)
INSERT INTO stock_images (category_id, image_url, description, keywords) 
SELECT id, 'https://images.pexels.com/photos/274506/pexels-photo-274506.jpeg', 'Football stadium with green pitch', ARRAY['football', 'stadium', 'pitch', 'soccer']
FROM news_categories WHERE slug = 'football'
ON CONFLICT DO NOTHING;

INSERT INTO stock_images (category_id, image_url, description, keywords)
SELECT id, 'https://images.pexels.com/photos/46798/the-ball-stadion-football-the-pitch-46798.jpeg', 'Football on pitch close-up', ARRAY['football', 'ball', 'close-up']
FROM news_categories WHERE slug = 'football'
ON CONFLICT DO NOTHING;

INSERT INTO stock_images (category_id, image_url, description, keywords)
SELECT id, 'https://images.pexels.com/photos/114296/pexels-photo-114296.jpeg', 'Football player kicking ball', ARRAY['football', 'player', 'action', 'kick']
FROM news_categories WHERE slug = 'football'
ON CONFLICT DO NOTHING;

INSERT INTO stock_images (category_id, image_url, description, keywords)
SELECT id, 'https://images.pexels.com/photos/262524/pexels-photo-262524.jpeg', 'Football match in stadium', ARRAY['football', 'match', 'stadium', 'crowd']
FROM news_categories WHERE slug = 'football'
ON CONFLICT DO NOTHING;

INSERT INTO stock_images (category_id, image_url, description, keywords)
SELECT id, 'https://images.pexels.com/photos/1657627/pexels-photo-1657627.jpeg', 'Premier League action', ARRAY['football', 'premier-league', 'action']
FROM news_categories WHERE slug = 'football'
ON CONFLICT DO NOTHING;

-- Darts images
INSERT INTO stock_images (category_id, image_url, description, keywords)
SELECT id, 'https://images.pexels.com/photos/163452/basketball-dunk-blue-game-163452.jpeg', 'Darts competition atmosphere', ARRAY['darts', 'competition', 'pdc']
FROM news_categories WHERE slug = 'darts'
ON CONFLICT DO NOTHING;

INSERT INTO stock_images (category_id, image_url, description, keywords)
SELECT id, 'https://images.pexels.com/photos/4393426/pexels-photo-4393426.jpeg', 'Dartboard close-up', ARRAY['darts', 'dartboard', 'bullseye']
FROM news_categories WHERE slug = 'darts'
ON CONFLICT DO NOTHING;

INSERT INTO stock_images (category_id, image_url, description, keywords)
SELECT id, 'https://images.pexels.com/photos/5417647/pexels-photo-5417647.jpeg', 'Professional darts player', ARRAY['darts', 'player', 'professional', 'luke-littler']
FROM news_categories WHERE slug = 'darts'
ON CONFLICT DO NOTHING;

-- Racing images  
INSERT INTO stock_images (category_id, image_url, description, keywords)
SELECT id, 'https://images.pexels.com/photos/2294361/pexels-photo-2294361.jpeg', 'Horse racing action', ARRAY['racing', 'horse', 'jockey']
FROM news_categories WHERE slug = 'trending'
ON CONFLICT DO NOTHING;

INSERT INTO stock_images (category_id, image_url, description, keywords)
SELECT id, 'https://images.pexels.com/photos/634840/pexels-photo-634840.jpeg', 'Racehorses on track', ARRAY['racing', 'horses', 'track', 'cheltenham']
FROM news_categories WHERE slug = 'trending'
ON CONFLICT DO NOTHING;

INSERT INTO stock_images (category_id, image_url, description, keywords)
SELECT id, 'https://images.pexels.com/photos/2294360/pexels-photo-2294360.jpeg', 'Horse racing finish', ARRAY['racing', 'finish', 'photo-finish']
FROM news_categories WHERE slug = 'trending'
ON CONFLICT DO NOTHING;

-- Boxing images
INSERT INTO stock_images (category_id, image_url, description, keywords)
SELECT id, 'https://images.pexels.com/photos/3621227/pexels-photo-3621227.jpeg', 'Boxing ring action', ARRAY['boxing', 'ring', 'fight']
FROM news_categories WHERE slug = 'boxing'
ON CONFLICT DO NOTHING;

INSERT INTO stock_images (category_id, image_url, description, keywords)
SELECT id, 'https://images.pexels.com/photos/4761352/pexels-photo-4761352.jpeg', 'Boxing gloves close-up', ARRAY['boxing', 'gloves', 'training']
FROM news_categories WHERE slug = 'boxing'
ON CONFLICT DO NOTHING;

-- MMA images
INSERT INTO stock_images (category_id, image_url, description, keywords)
SELECT id, 'https://images.pexels.com/photos/2774556/pexels-photo-2774556.jpeg', 'MMA octagon', ARRAY['mma', 'ufc', 'octagon']
FROM news_categories WHERE slug = 'mma'
ON CONFLICT DO NOTHING;

INSERT INTO stock_images (category_id, image_url, description, keywords)
SELECT id, 'https://images.pexels.com/photos/6253401/pexels-photo-6253401.jpeg', 'MMA fighter training', ARRAY['mma', 'fighter', 'training']
FROM news_categories WHERE slug = 'mma'
ON CONFLICT DO NOTHING;

-- Rugby images
INSERT INTO stock_images (category_id, image_url, description, keywords)
SELECT id, 'https://images.pexels.com/photos/1618200/pexels-photo-1618200.jpeg', 'Rugby match action', ARRAY['rugby', 'match', 'tackle']
FROM news_categories WHERE slug = 'rugby'
ON CONFLICT DO NOTHING;

INSERT INTO stock_images (category_id, image_url, description, keywords)
SELECT id, 'https://images.pexels.com/photos/209977/pexels-photo-209977.jpeg', 'Rugby ball on grass', ARRAY['rugby', 'ball']
FROM news_categories WHERE slug = 'rugby'
ON CONFLICT DO NOTHING;

-- Golf images
INSERT INTO stock_images (category_id, image_url, description, keywords)
SELECT id, 'https://images.pexels.com/photos/114296/pexels-photo-114296.jpeg', 'Golf course landscape', ARRAY['golf', 'course', 'green']
FROM news_categories WHERE slug = 'golf'
ON CONFLICT DO NOTHING;

INSERT INTO stock_images (category_id, image_url, description, keywords)
SELECT id, 'https://images.pexels.com/photos/1325659/pexels-photo-1325659.jpeg', 'Golfer teeing off', ARRAY['golf', 'player', 'tee']
FROM news_categories WHERE slug = 'golf'
ON CONFLICT DO NOTHING;

-- F1 images
INSERT INTO stock_images (category_id, image_url, description, keywords)
SELECT id, 'https://images.pexels.com/photos/12789/pexels-photo-12789.jpeg', 'F1 racing car', ARRAY['f1', 'racing', 'formula-one']
FROM news_categories WHERE slug = 'f1'
ON CONFLICT DO NOTHING;

INSERT INTO stock_images (category_id, image_url, description, keywords)
SELECT id, 'https://images.pexels.com/photos/190574/pexels-photo-190574.jpeg', 'Race track', ARRAY['f1', 'track', 'circuit']
FROM news_categories WHERE slug = 'f1'
ON CONFLICT DO NOTHING;

-- Function to get random image for category
CREATE OR REPLACE FUNCTION get_category_image(p_category_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_image_url TEXT;
BEGIN
  -- Get random active image for category
  SELECT image_url INTO v_image_url
  FROM stock_images
  WHERE category_id = p_category_id
    AND is_active = true
  ORDER BY RANDOM()
  LIMIT 1;
  
  -- If no stock image found, get category default
  IF v_image_url IS NULL THEN
    SELECT default_image_url INTO v_image_url
    FROM news_categories
    WHERE id = p_category_id;
  END IF;
  
  -- Update usage count
  UPDATE stock_images 
  SET usage_count = usage_count + 1
  WHERE image_url = v_image_url;
  
  RETURN v_image_url;
END;
$$;

-- Update existing insights with images based on category
UPDATE news_insights ni
SET image_url = nc.default_image_url
FROM news_categories nc
WHERE ni.category_id = nc.id
  AND ni.image_url IS NULL
  AND nc.default_image_url IS NOT NULL;

-- Enable RLS
ALTER TABLE stock_images ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Stock images are publicly viewable"
  ON stock_images FOR SELECT
  TO public
  USING (is_active = true);

CREATE POLICY "Admins can manage stock images"
  ON stock_images FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );
