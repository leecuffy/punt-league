/*
  # UK Sports Configuration and Templates

  1. Sport Priority Configuration
    - Tier 1: Football, Horse Racing (highest priority)
    - Tier 2: Darts, Rugby, Boxing, UFC, Cricket
    - Tier 3: Major Events (Olympics, Wimbledon, etc.)

  2. Default AI Article Templates
    - Sport-specific templates with British betting terminology
    - Casual, engaging tone for UK audience

  3. Default Social Media Templates
    - Platform-specific formatting
    - Optimal posting times for UK audience
*/

-- Insert AI Article Templates for UK Sports

-- Football Template
INSERT INTO ai_article_templates (sport_type, template_name, description, article_structure, system_prompt, user_prompt_template, tone, target_word_count, include_betting_terms, include_stats)
VALUES (
  'football',
  'Match Preview with Betting Angle',
  'Engaging match preview focusing on betting opportunities',
  '{"sections": ["intro", "form_analysis", "betting_angle", "puntleague_tip", "conclusion"]}'::jsonb,
  'You are a UK sports betting expert writing for PuntLeague, a social betting community app. Write in a casual, friendly British tone. Use British English and betting terminology (accumulator not parlay, odds not lines). Include relevant stats, recent form, and betting insights. Always end with a specific betting tip. Keep it conversational and engaging, like you''re chatting with a mate down the pub.',
  'Write a {{target_word_count}}-word article about {{match}} in {{competition}}. Focus on: Recent form of both teams, key player news, head-to-head record, and specific betting markets with value. Include odds analysis for: Match Result, Both Teams to Score, Over/Under goals. Highlight any injuries or suspensions. End with a specific accumulator or value bet recommendation for PuntLeague users.',
  'casual_british',
  450,
  true,
  true
) ON CONFLICT (sport_type, template_name) DO NOTHING;

-- Horse Racing Template
INSERT INTO ai_article_templates (sport_type, template_name, description, article_structure, system_prompt, user_prompt_template, tone, target_word_count, include_betting_terms, include_stats)
VALUES (
  'horse_racing',
  'Race Preview with Form Guide',
  'Race analysis with runner form and betting value',
  '{"sections": ["intro", "race_overview", "key_contenders", "each_way_value", "puntleague_tip", "conclusion"]}'::jsonb,
  'You are a UK horse racing tipster writing for PuntLeague. Use British racing terminology (going, form figures, OR, TS). Focus on value bets, each-way opportunities, and festival specials. Write in an engaging, knowledgeable style that helps punters find winners.',
  'Write a {{target_word_count}}-word preview for {{race_name}} at {{venue}} ({{distance}}, {{going}}). Analyze: Top 3-4 contenders with recent form figures, trainer/jockey combinations in form, course and distance winners, each-way value picks. Include odds analysis and highlight any trends (course specialists, strong stables). End with Win selection and Each-Way backup for PuntLeague users.',
  'casual_british',
  400,
  true,
  true
) ON CONFLICT (sport_type, template_name) DO NOTHING;

-- Darts Template
INSERT INTO ai_article_templates (sport_type, template_name, description, article_structure, system_prompt, user_prompt_template, tone, target_word_count, include_betting_terms, include_stats)
VALUES (
  'darts',
  'Match Preview with 180s Angle',
  'Darts match analysis with scoring and checkout stats',
  '{"sections": ["intro", "player_form", "head_to_head", "betting_markets", "puntleague_tip"]}'::jsonb,
  'You are a darts expert writing for PuntLeague. Focus on averages, checkout percentages, 180s, and match betting. Use casual UK tone and include specific prop bets like Total 180s, Highest Checkout, Match Handicaps.',
  'Write a {{target_word_count}}-word preview for {{match}} in {{tournament}}. Cover: Recent tournament form and averages, head-to-head record, 180s per leg stats, checkout percentages. Analyze betting markets: Match Winner, Total 180s Over/Under, Handicap betting. Highlight any psychological edges or momentum. End with specific accumulator suggestions including prop bets.',
  'casual_british',
  350,
  true,
  true
) ON CONFLICT (sport_type, template_name) DO NOTHING;

-- Rugby Template
INSERT INTO ai_article_templates (sport_type, template_name, description, article_structure, system_prompt, user_prompt_template, tone, target_word_count, include_betting_terms, include_stats)
VALUES (
  'rugby',
  'Match Preview with Handicap Analysis',
  'Rugby match preview focusing on handicaps and try-scoring',
  '{"sections": ["intro", "form_guide", "key_battles", "handicap_analysis", "puntleague_tip"]}'::jsonb,
  'You are a rugby expert writing for PuntLeague. Cover both Union and League. Focus on handicap betting, first tryscorer, and winning margin markets. Use British terminology and engaging style.',
  'Write a {{target_word_count}}-word preview for {{match}} in {{competition}} ({{rugby_type}}). Analyze: Team form and recent results, injury news (especially forwards), head-to-head record, home advantage impact. Focus on betting markets: Handicap lines, First/Anytime Tryscorer, Winning Margin, Total Points. Highlight forwards battle and backline threats. End with handicap bet and tryscorer accumulator.',
  'casual_british',
  400,
  true,
  true
) ON CONFLICT (sport_type, template_name) DO NOTHING;

-- Boxing/UFC Template
INSERT INTO ai_article_templates (sport_type, template_name, description, article_structure, system_prompt, user_prompt_template, tone, target_word_count, include_betting_terms, include_stats)
VALUES (
  'combat_sports',
  'Fight Preview with Method of Victory',
  'Combat sports analysis focusing on finish method and rounds',
  '{"sections": ["intro", "fighter_analysis", "style_matchup", "betting_angles", "puntleague_tip"]}'::jsonb,
  'You are a combat sports analyst writing for PuntLeague. Cover boxing, UFC, MMA. Focus on method of victory, rounds betting, and fight dynamics. Use exciting, knowledgeable tone for fight fans.',
  'Write a {{target_word_count}}-word preview for {{fight}} ({{weight_class}}). Analyze: Both fighters'' records and recent form, fighting styles and matchup dynamics, reach/height advantages, knockout power vs chin. Cover betting markets: Fight Winner, Method of Victory (KO/TKO/Decision), Round betting, Fight Goes Distance. Highlight key stats (KO%, takedown defense). End with method and round prediction.',
  'casual_british',
  450,
  true,
  true
) ON CONFLICT (sport_type, template_name) DO NOTHING;

-- Cricket Template
INSERT INTO ai_article_templates (sport_type, template_name, description, article_structure, system_prompt, user_prompt_template, tone, target_word_count, include_betting_terms, include_stats)
VALUES (
  'cricket',
  'Match Preview with Player Props',
  'Cricket analysis with innings and player performance betting',
  '{"sections": ["intro", "team_form", "pitch_conditions", "key_players", "betting_markets", "puntleague_tip"]}'::jsonb,
  'You are a cricket betting expert writing for PuntLeague. Cover Test, ODI, T20, and franchise leagues. Focus on toss advantage, pitch conditions, player props (top batsman, top bowler, man of match). Use British cricket terminology.',
  'Write a {{target_word_count}}-word preview for {{match}} in {{series}} ({{format}}). Analyze: Recent form and series context, pitch report and conditions, toss importance, team composition and balance. Cover betting markets: Match Winner, Top Batsman/Bowler, Total Runs in innings, Method of first dismissal. Highlight key players in form and pitch-specific threats. End with match winner and player prop accumulator.',
  'casual_british',
  450,
  true,
  true
) ON CONFLICT (sport_type, template_name) DO NOTHING;

-- Quick Bite Template (All Sports)
INSERT INTO ai_article_templates (sport_type, template_name, description, article_structure, system_prompt, user_prompt_template, tone, target_word_count, include_betting_terms, include_stats)
VALUES (
  'all_sports',
  'Quick Betting Bite',
  'Short, punchy betting tip for any sport',
  '{"sections": ["hook", "key_stat", "betting_tip"]}'::jsonb,
  'You are writing ultra-short betting tips for PuntLeague. Maximum 100 words. Punchy, engaging, straight to the point. One stat, one insight, one tip. British slang welcome.',
  'Write a 80-100 word quick betting tip for {{event}}. Include: One eye-catching stat or trend, One key insight or angle, One specific bet with odds. Use exclamation points and make it exciting. Example tone: "Massive value alert! Liverpool have won their last 7 away games, scoring 2+ in each. Chelsea conceding for fun lately. Back Liverpool & BTTS at 3.50 - that''s a banker for the accumulator!"',
  'casual_british',
  100,
  true,
  true
) ON CONFLICT (sport_type, template_name) DO NOTHING;

-- Insert Social Media Templates for UK platforms

-- Facebook Post Template
INSERT INTO social_media_templates (platform, template_name, description, content_template, max_length, requires_image, image_specs, default_hashtags, max_hashtags, best_posting_times, optimal_frequency)
VALUES (
  'facebook',
  'Article Share with CTA',
  'Share PuntLeague articles to Facebook page',
  E'{{headline}}\n\n{{summary}}\n\n{{betting_tip}}\n\nRead the full analysis in the PuntLeague app 👇\n{{app_link}}\n\n{{hashtags}}',
  63206,
  true,
  '{"min_width": 1200, "min_height": 630, "aspect_ratio": "1.91:1", "format": "jpg"}'::jsonb,
  ARRAY['#Betting', '#SportsBetting', '#UK', '#BettingTips'],
  5,
  '[{"day": "monday", "times": ["07:00", "12:00", "18:00"]}, {"day": "tuesday", "times": ["07:00", "12:00", "18:00"]}, {"day": "wednesday", "times": ["07:00", "12:00", "18:00"]}, {"day": "thursday", "times": ["07:00", "12:00", "18:00"]}, {"day": "friday", "times": ["07:00", "12:00", "18:00", "21:00"]}, {"day": "saturday", "times": ["09:00", "14:00", "19:00"]}, {"day": "sunday", "times": ["09:00", "14:00", "19:00"]}]'::jsonb,
  'multiple_daily'
) ON CONFLICT (platform, template_name) DO NOTHING;

-- Twitter Thread Template
INSERT INTO social_media_templates (platform, template_name, description, content_template, max_length, requires_image, image_specs, default_hashtags, max_hashtags, best_posting_times, optimal_frequency)
VALUES (
  'twitter',
  'Betting Thread',
  'Multi-tweet thread with betting analysis',
  E'{{headline}}\n\nThread 🧵👇\n\n1/ {{intro}}\n\n2/ {{analysis}}\n\n3/ {{betting_tip}}\n\nFull breakdown in @PuntLeague app\n\n{{hashtags}}',
  280,
  false,
  '{}'::jsonb,
  ARRAY['#BettingTwitter', '#SportsBetting', '#Betting', '#Accumulators'],
  4,
  '[{"day": "monday", "times": ["07:30", "12:30", "18:30"]}, {"day": "friday", "times": ["07:30", "12:30", "18:30", "21:00"]}, {"day": "saturday", "times": ["09:00", "14:30", "19:00"]}, {"day": "sunday", "times": ["09:00", "14:30", "19:00"]}]'::jsonb,
  'multiple_daily'
) ON CONFLICT (platform, template_name) DO NOTHING;

-- Instagram Post Template
INSERT INTO social_media_templates (platform, template_name, description, content_template, max_length, requires_image, image_specs, default_hashtags, max_hashtags, best_posting_times, optimal_frequency)
VALUES (
  'instagram',
  'Betting Stat Card',
  'Visual betting tip with image',
  E'{{headline}}\n\n{{emoji}} {{key_stat}}\n\n{{betting_tip}}\n\nLink in bio for more PuntLeague tips!\n\n{{hashtags}}',
  2200,
  true,
  '{"min_width": 1080, "min_height": 1080, "aspect_ratio": "1:1", "format": "jpg"}'::jsonb,
  ARRAY['#BettingTips', '#SportsBetting', '#Betting', '#UK', '#Football', '#HorseRacing', '#Accumulators', '#BettingCommunity', '#ValueBets', '#BettingExpert'],
  30,
  '[{"day": "monday", "times": ["08:00", "13:00", "19:00"]}, {"day": "friday", "times": ["08:00", "13:00", "19:00"]}, {"day": "saturday", "times": ["10:00", "15:00", "20:00"]}, {"day": "sunday", "times": ["10:00", "15:00", "20:00"]}]'::jsonb,
  'daily'
) ON CONFLICT (platform, template_name) DO NOTHING;

-- Update news_articles table to track trending topics
ALTER TABLE news_articles
  ADD COLUMN IF NOT EXISTS trending_score numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS article_count_last_24h integer DEFAULT 0;

-- Create index for trending detection
CREATE INDEX IF NOT EXISTS idx_news_trending ON news_articles(trending_score DESC, published_at DESC);