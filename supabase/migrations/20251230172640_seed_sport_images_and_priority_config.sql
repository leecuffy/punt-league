/*
  # Seed Sport Images and Priority Configuration

  1. Sport Images
    - Football: Action shots, stadiums, equipment
    - Horse Racing: Horses, jockeys, racecourses
    - Darts: Dartboards, players, tournaments
    - Rugby: Action, stadium, ball
    - Boxing: Ring, fighters, equipment
    - UFC: Octagon, fighters, action
    - Cricket: Bat, ball, stadium, players
    - Generic: Sports betting, odds, celebrations

  2. Priority Configuration
    - Set base weights based on UK betting popularity
    - Configure seasonal adjustments
    - Set target posts per day per sport

  All images are from Pexels (free to use)
*/

-- Insert Football Images
INSERT INTO sport_images (sport_type, category, url, alt_text, width, height, subjects, keywords, is_default, source) VALUES
('football', 'action_shot', 'https://images.pexels.com/photos/274506/pexels-photo-274506.jpeg', 'Football match action with players', 1920, 1280, ARRAY['match', 'players', 'action'], ARRAY['football', 'soccer', 'match', 'action'], true, 'pexels'),
('football', 'stadium', 'https://images.pexels.com/photos/209841/pexels-photo-209841.jpeg', 'Football stadium with green pitch', 1920, 1280, ARRAY['stadium', 'pitch'], ARRAY['football', 'stadium', 'pitch'], true, 'pexels'),
('football', 'equipment', 'https://images.pexels.com/photos/47730/the-ball-stadion-football-the-pitch-47730.jpeg', 'Football on grass pitch', 1920, 1272, ARRAY['ball', 'pitch'], ARRAY['football', 'ball', 'equipment'], false, 'pexels'),
('football', 'generic', 'https://images.pexels.com/photos/114296/pexels-photo-114296.jpeg', 'Football players celebrating', 1920, 1280, ARRAY['celebration', 'team'], ARRAY['football', 'celebration', 'team'], false, 'pexels')
ON CONFLICT DO NOTHING;

-- Insert Horse Racing Images  
INSERT INTO sport_images (sport_type, category, url, alt_text, width, height, subjects, keywords, is_default, source) VALUES
('horse_racing', 'action_shot', 'https://images.pexels.com/photos/552590/pexels-photo-552590.jpeg', 'Horse racing action with jockeys', 1920, 1278, ARRAY['horses', 'jockeys', 'racing'], ARRAY['racing', 'horses', 'action'], true, 'pexels'),
('horse_racing', 'athlete_photo', 'https://images.pexels.com/photos/635499/pexels-photo-635499.jpeg', 'Jockey on horseback', 1920, 1280, ARRAY['jockey', 'horse'], ARRAY['racing', 'jockey', 'horse'], false, 'pexels'),
('horse_racing', 'stadium', 'https://images.pexels.com/photos/162431/horse-racing-courses-hippodrome-162431.jpeg', 'Horse racing track and course', 1920, 1080, ARRAY['racecourse', 'track'], ARRAY['racing', 'track', 'course'], true, 'pexels'),
('horse_racing', 'generic', 'https://images.pexels.com/photos/1996338/pexels-photo-1996338.jpeg', 'Horse close-up portrait', 1920, 1280, ARRAY['horse', 'portrait'], ARRAY['racing', 'horse'], false, 'pexels')
ON CONFLICT DO NOTHING;

-- Insert Darts Images
INSERT INTO sport_images (sport_type, category, url, alt_text, width, height, subjects, keywords, is_default, source) VALUES
('darts', 'equipment', 'https://images.pexels.com/photos/1040473/pexels-photo-1040473.jpeg', 'Darts in dartboard bullseye', 1920, 1280, ARRAY['dartboard', 'darts', 'bullseye'], ARRAY['darts', 'dartboard', 'target'], true, 'pexels'),
('darts', 'action_shot', 'https://images.pexels.com/photos/5699456/pexels-photo-5699456.jpeg', 'Person throwing dart at board', 1920, 2560, ARRAY['player', 'throw', 'dartboard'], ARRAY['darts', 'player', 'action'], true, 'pexels'),
('darts', 'generic', 'https://images.pexels.com/photos/3049121/pexels-photo-3049121.jpeg', 'Colorful dartboard with darts', 1920, 1280, ARRAY['dartboard', 'darts', 'colors'], ARRAY['darts', 'board', 'game'], false, 'pexels')
ON CONFLICT DO NOTHING;

-- Insert Rugby Images
INSERT INTO sport_images (sport_type, category, url, alt_text, width, height, subjects, keywords, is_default, source) VALUES
('rugby', 'action_shot', 'https://images.pexels.com/photos/209841/pexels-photo-209841.jpeg', 'Rugby match action with players', 1920, 1280, ARRAY['match', 'players', 'action'], ARRAY['rugby', 'match', 'action'], true, 'pexels'),
('rugby', 'equipment', 'https://images.pexels.com/photos/209977/pexels-photo-209977.jpeg', 'Rugby ball on grass', 1920, 1280, ARRAY['ball', 'grass'], ARRAY['rugby', 'ball', 'equipment'], true, 'pexels'),
('rugby', 'stadium', 'https://images.pexels.com/photos/262524/pexels-photo-262524.jpeg', 'Rugby stadium aerial view', 1920, 1282, ARRAY['stadium', 'pitch'], ARRAY['rugby', 'stadium', 'venue'], false, 'pexels'),
('rugby', 'generic', 'https://images.pexels.com/photos/3621104/pexels-photo-3621104.jpeg', 'Rugby players in scrum', 1920, 1283, ARRAY['players', 'scrum', 'team'], ARRAY['rugby', 'team', 'scrum'], false, 'pexels')
ON CONFLICT DO NOTHING;

-- Insert Boxing Images
INSERT INTO sport_images (sport_type, category, url, alt_text, width, height, subjects, keywords, is_default, source) VALUES
('boxing', 'equipment', 'https://images.pexels.com/photos/163403/box-sport-men-training-163403.jpeg', 'Boxing gloves hanging', 1920, 1280, ARRAY['gloves', 'equipment'], ARRAY['boxing', 'gloves', 'equipment'], true, 'pexels'),
('boxing', 'action_shot', 'https://images.pexels.com/photos/4754146/pexels-photo-4754146.jpeg', 'Boxer training in ring', 1920, 2880, ARRAY['boxer', 'ring', 'training'], ARRAY['boxing', 'fighter', 'action'], true, 'pexels'),
('boxing', 'athlete_photo', 'https://images.pexels.com/photos/4754148/pexels-photo-4754148.jpeg', 'Boxer with gloves raised', 1920, 2880, ARRAY['boxer', 'portrait', 'gloves'], ARRAY['boxing', 'fighter', 'portrait'], false, 'pexels'),
('boxing', 'stadium', 'https://images.pexels.com/photos/4761666/pexels-photo-4761666.jpeg', 'Boxing ring in arena', 1920, 2560, ARRAY['ring', 'arena', 'venue'], ARRAY['boxing', 'ring', 'venue'], false, 'pexels')
ON CONFLICT DO NOTHING;

-- Insert UFC/MMA Images
INSERT INTO sport_images (sport_type, category, url, alt_text, width, height, subjects, keywords, is_default, source) VALUES
('ufc', 'action_shot', 'https://images.pexels.com/photos/4754147/pexels-photo-4754147.jpeg', 'MMA fighters in octagon', 1920, 2880, ARRAY['fighters', 'octagon', 'action'], ARRAY['ufc', 'mma', 'fight', 'action'], true, 'pexels'),
('ufc', 'equipment', 'https://images.pexels.com/photos/4761663/pexels-photo-4761663.jpeg', 'MMA gloves and equipment', 1920, 2560, ARRAY['gloves', 'equipment', 'mma'], ARRAY['ufc', 'mma', 'gloves'], true, 'pexels'),
('ufc', 'athlete_photo', 'https://images.pexels.com/photos/7991579/pexels-photo-7991579.jpeg', 'MMA fighter portrait', 1920, 2400, ARRAY['fighter', 'portrait'], ARRAY['ufc', 'mma', 'fighter'], false, 'pexels'),
('ufc', 'generic', 'https://images.pexels.com/photos/4761662/pexels-photo-4761662.jpeg', 'Octagon cage close-up', 1920, 2560, ARRAY['octagon', 'cage'], ARRAY['ufc', 'mma', 'octagon'], false, 'pexels')
ON CONFLICT DO NOTHING;

-- Insert Cricket Images
INSERT INTO sport_images (sport_type, category, url, alt_text, width, height, subjects, keywords, is_default, source) VALUES
('cricket', 'equipment', 'https://images.pexels.com/photos/1263426/pexels-photo-1263426.jpeg', 'Cricket bat and ball', 1920, 1282, ARRAY['bat', 'ball', 'equipment'], ARRAY['cricket', 'bat', 'ball'], true, 'pexels'),
('cricket', 'action_shot', 'https://images.pexels.com/photos/1263424/pexels-photo-1263424.jpeg', 'Cricket match action', 1920, 1282, ARRAY['match', 'players', 'action'], ARRAY['cricket', 'match', 'action'], true, 'pexels'),
('cricket', 'stadium', 'https://images.pexels.com/photos/1263418/pexels-photo-1263418.jpeg', 'Cricket ground and stadium', 1920, 1282, ARRAY['ground', 'stadium', 'pitch'], ARRAY['cricket', 'stadium', 'ground'], false, 'pexels'),
('cricket', 'athlete_photo', 'https://images.pexels.com/photos/1263425/pexels-photo-1263425.jpeg', 'Cricket batsman ready', 1920, 1282, ARRAY['batsman', 'player'], ARRAY['cricket', 'batsman', 'player'], false, 'pexels')
ON CONFLICT DO NOTHING;

-- Insert Generic Sports Betting Images
INSERT INTO sport_images (sport_type, category, url, alt_text, width, height, subjects, keywords, is_default, source) VALUES
('generic', 'generic', 'https://images.pexels.com/photos/3621104/pexels-photo-3621104.jpeg', 'Sports celebration and excitement', 1920, 1283, ARRAY['celebration', 'sports'], ARRAY['sports', 'celebration', 'betting'], true, 'pexels'),
('generic', 'generic', 'https://images.pexels.com/photos/209977/pexels-photo-209977.jpeg', 'Sports equipment on grass', 1920, 1280, ARRAY['sports', 'equipment'], ARRAY['sports', 'betting', 'odds'], false, 'pexels')
ON CONFLICT DO NOTHING;

-- Insert Content Priority Configuration
INSERT INTO content_priority_config (
  sport_type,
  base_weight,
  season_active,
  season_boost_multiplier,
  season_start_month,
  season_end_month,
  major_event_multiplier,
  regular_event_multiplier,
  min_posts_per_day,
  max_posts_per_day,
  target_percentage,
  notes
) VALUES
(
  'football',
  70,
  true,
  1.2,
  8,
  5,
  2.0,
  1.0,
  2,
  6,
  35,
  'Premier League, Champions League, FA Cup - year-round with winter peak'
),
(
  'horse_racing',
  65,
  true,
  1.0,
  1,
  12,
  1.5,
  1.0,
  2,
  5,
  25,
  'Daily racing from UK and Ireland - consistent year-round'
),
(
  'darts',
  50,
  true,
  2.0,
  12,
  1,
  2.5,
  1.0,
  1,
  4,
  15,
  'PDC World Championship and Premier League peaks - seasonal'
),
(
  'rugby',
  45,
  true,
  1.8,
  2,
  7,
  2.0,
  1.0,
  1,
  3,
  10,
  'Six Nations (Feb-Mar), World Cup boost, Premiership season'
),
(
  'boxing',
  40,
  false,
  1.5,
  1,
  12,
  2.5,
  1.0,
  0,
  3,
  10,
  'Event-driven content - boost around major fight cards'
),
(
  'ufc',
  40,
  false,
  1.5,
  1,
  12,
  2.5,
  1.0,
  0,
  3,
  10,
  'Event-driven content - boost around UFC PPV and Fight Nights'
),
(
  'cricket',
  35,
  true,
  1.5,
  5,
  9,
  2.0,
  1.0,
  0,
  3,
  5,
  'Summer season peak - Ashes, World Cup, T20 tournaments'
)
ON CONFLICT (sport_type) DO UPDATE SET
  base_weight = EXCLUDED.base_weight,
  season_boost_multiplier = EXCLUDED.season_boost_multiplier,
  target_percentage = EXCLUDED.target_percentage,
  notes = EXCLUDED.notes,
  updated_at = now();
