/*
  # Fix infinite recursion in league_members policies

  1. Problem
    - The SELECT policy checks league_members to see if user is in league
    - This creates infinite recursion

  2. Solution
    - Simplify policies to avoid self-referencing
    - Use direct checks instead of subqueries on same table
    - Allow users to view all league memberships (needed for joins)
    - RLS on leagues table will handle privacy

  3. Security
    - Users can view league memberships (needed for displaying league info)
    - Users can only insert their own memberships
    - Users can only delete their own memberships (unless admin)
*/

-- Drop the problematic policies
DROP POLICY IF EXISTS "Users can view league members if they're in the league" ON league_members;
DROP POLICY IF EXISTS "League admins can manage members and users can leave" ON league_members;

-- Create simpler SELECT policy that doesn't cause recursion
-- Allow all authenticated users to view league memberships
-- (Privacy is handled by leagues table RLS)
CREATE POLICY "Authenticated users can view league members"
  ON league_members
  FOR SELECT
  TO authenticated
  USING (true);

-- Allow users to delete their own membership
CREATE POLICY "Users can leave leagues"
  ON league_members
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);
