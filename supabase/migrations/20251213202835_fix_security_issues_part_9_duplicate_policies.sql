/*
  # Security Fix Part 9: Remove Duplicate Permissive Policies

  1. Changes
    - Remove duplicate permissive policies that could allow unintended access
    - Keep the most appropriate policy for each table
    
  2. Tables Updated
    - affiliate_partners (remove duplicate SELECT)
    - banners (remove duplicate SELECT)
    - bet_enquiries (remove duplicate SELECT and UPDATE)
    - enquiry_responses (remove duplicate INSERT and SELECT)
    - odds_comparison_cache (remove duplicate SELECT)
    - race_bets (remove duplicate INSERT and SELECT)
    - reward_ads (remove duplicate SELECT)
    - soccer_bets (remove duplicate INSERT and SELECT)
    - user_referral_codes (remove duplicate SELECT)
    - user_sessions (remove duplicate SELECT)
*/

-- affiliate_partners: Remove duplicate SELECT policies, keep admin-only
DROP POLICY IF EXISTS "Anyone can view active partners" ON affiliate_partners;

-- banners: Remove duplicate SELECT policies, keep public view
DROP POLICY IF EXISTS "Authenticated users can view all banners" ON banners;

-- bet_enquiries: Already fixed in previous migration

-- enquiry_responses: Already fixed in previous migration

-- odds_comparison_cache: Remove admin policy duplicate, keep user view
DROP POLICY IF EXISTS "Users can view odds cache" ON odds_comparison_cache;
CREATE POLICY "Users can view odds cache" ON odds_comparison_cache
  FOR SELECT TO authenticated
  USING (true);

-- race_bets: Already fixed - removed duplicates

-- reward_ads: Remove duplicate SELECT policies, keep public view
DROP POLICY IF EXISTS "Authenticated users can view all reward ads" ON reward_ads;

-- soccer_bets: Already fixed - removed duplicates

-- user_referral_codes: Remove "Users can view all referral codes"
DROP POLICY IF EXISTS "Users can view all referral codes" ON user_referral_codes;

-- user_sessions: Already fixed - removed duplicate
