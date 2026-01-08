/*
  # Bet Dispute Tracking System

  1. New Tables
    - `bet_disputes`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references auth.users)
      - `bet_type` (text) - 'race_bet', 'soccer_bet', 'accumulator_bet'
      - `bet_id` (uuid) - ID of the disputed bet
      - `bet_reference` (text) - bet reference for easy lookup
      - `dispute_reason` (text)
      - `dispute_details` (text)
      - `status` (text) - 'pending', 'under_review', 'resolved', 'rejected'
      - `priority` (text) - 'low', 'medium', 'high', 'urgent'
      - `admin_notes` (text)
      - `resolved_by` (uuid, references auth.users) - admin who resolved
      - `resolution_action` (text) - what was done
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
      - `resolved_at` (timestamptz)
      - `metadata` (jsonb) - additional bet details

  2. Security
    - Enable RLS on disputes table
    - Users can create and view their own disputes
    - Admins can view and manage all disputes
*/

-- Create bet_disputes table
CREATE TABLE IF NOT EXISTS bet_disputes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  bet_type text NOT NULL CHECK (bet_type IN ('race_bet', 'soccer_bet', 'accumulator_bet')),
  bet_id uuid NOT NULL,
  bet_reference text NOT NULL,
  dispute_reason text NOT NULL CHECK (dispute_reason IN (
    'incorrect_settlement',
    'wrong_odds',
    'technical_error',
    'missing_payout',
    'bet_not_placed',
    'other'
  )),
  dispute_details text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'under_review', 'resolved', 'rejected')),
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  admin_notes text,
  resolved_by uuid REFERENCES auth.users(id),
  resolution_action text,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL,
  resolved_at timestamptz,
  metadata jsonb DEFAULT '{}'::jsonb
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_bet_disputes_user_id ON bet_disputes(user_id);
CREATE INDEX IF NOT EXISTS idx_bet_disputes_bet_reference ON bet_disputes(bet_reference);
CREATE INDEX IF NOT EXISTS idx_bet_disputes_status ON bet_disputes(status);
CREATE INDEX IF NOT EXISTS idx_bet_disputes_created_at ON bet_disputes(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bet_disputes_priority ON bet_disputes(priority);

-- Enable RLS
ALTER TABLE bet_disputes ENABLE ROW LEVEL SECURITY;

-- Users can view their own disputes
CREATE POLICY "Users can view own disputes"
  ON bet_disputes FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Users can create disputes
CREATE POLICY "Users can create disputes"
  ON bet_disputes FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_bet_dispute_timestamp()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  
  -- Set resolved_at when status changes to resolved or rejected
  IF NEW.status IN ('resolved', 'rejected') AND OLD.status != NEW.status THEN
    NEW.resolved_at = now();
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger for updated_at
DROP TRIGGER IF EXISTS update_bet_dispute_timestamp_trigger ON bet_disputes;
CREATE TRIGGER update_bet_dispute_timestamp_trigger
  BEFORE UPDATE ON bet_disputes
  FOR EACH ROW
  EXECUTE FUNCTION update_bet_dispute_timestamp();

-- Create function to get user disputes with bet details
CREATE OR REPLACE FUNCTION get_user_disputes(p_user_id uuid DEFAULT NULL)
RETURNS TABLE (
  id uuid,
  user_id uuid,
  username text,
  bet_type text,
  bet_id uuid,
  bet_reference text,
  dispute_reason text,
  dispute_details text,
  status text,
  priority text,
  admin_notes text,
  resolved_by uuid,
  resolver_username text,
  resolution_action text,
  created_at timestamptz,
  updated_at timestamptz,
  resolved_at timestamptz,
  metadata jsonb,
  bet_details jsonb
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    bd.id,
    bd.user_id,
    up.username,
    bd.bet_type,
    bd.bet_id,
    bd.bet_reference,
    bd.dispute_reason,
    bd.dispute_details,
    bd.status,
    bd.priority,
    bd.admin_notes,
    bd.resolved_by,
    resolver.username as resolver_username,
    bd.resolution_action,
    bd.created_at,
    bd.updated_at,
    bd.resolved_at,
    bd.metadata,
    CASE 
      WHEN bd.bet_type = 'race_bet' THEN
        (SELECT jsonb_build_object(
          'stake', rb.stake_tokens,
          'odds', rb.odds,
          'potential_return', rb.potential_return,
          'actual_return', rb.return_tokens,
          'status', rb.status,
          'selection', rb.selection,
          'bet_type', rb.bet_type,
          'settled_at', rb.settled_at
        ) FROM race_bets rb WHERE rb.id = bd.bet_id)
      WHEN bd.bet_type = 'soccer_bet' THEN
        (SELECT jsonb_build_object(
          'stake', sb.stake,
          'odds', sb.odds,
          'potential_return', sb.potential_return,
          'actual_return', sb.return_amount,
          'status', sb.status,
          'selection', sb.selection,
          'market_type', sb.market_type,
          'settled_at', sb.settled_at
        ) FROM soccer_bets sb WHERE sb.id = bd.bet_id)
      WHEN bd.bet_type = 'accumulator_bet' THEN
        (SELECT jsonb_build_object(
          'total_stake', ab.total_stake,
          'original_odds', ab.original_odds,
          'potential_return', ab.potential_return,
          'actual_return', ab.actual_return,
          'status', ab.status,
          'leg_count', ab.leg_count,
          'settled_at', ab.settled_at
        ) FROM accumulator_bets ab WHERE ab.id = bd.bet_id)
      ELSE '{}'::jsonb
    END as bet_details
  FROM bet_disputes bd
  LEFT JOIN user_profiles up ON up.user_id = bd.user_id
  LEFT JOIN user_profiles resolver ON resolver.user_id = bd.resolved_by
  WHERE p_user_id IS NULL OR bd.user_id = p_user_id
  ORDER BY 
    CASE bd.priority
      WHEN 'urgent' THEN 1
      WHEN 'high' THEN 2
      WHEN 'medium' THEN 3
      WHEN 'low' THEN 4
    END,
    bd.created_at DESC;
END;
$$;

-- Create function to submit a dispute
CREATE OR REPLACE FUNCTION submit_bet_dispute(
  p_bet_reference text,
  p_dispute_reason text,
  p_dispute_details text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_bet_type text;
  v_bet_id uuid;
  v_bet_exists boolean := false;
  v_dispute_id uuid;
  v_metadata jsonb;
BEGIN
  -- Get current user
  v_user_id := auth.uid();
  
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
  END IF;
  
  -- Find the bet by reference
  SELECT id, 'race_bet', true, jsonb_build_object('stake', stake_tokens, 'odds', odds, 'selection', selection)
  INTO v_bet_id, v_bet_type, v_bet_exists, v_metadata
  FROM race_bets
  WHERE bet_reference = p_bet_reference AND user_id = v_user_id
  LIMIT 1;
  
  IF NOT v_bet_exists THEN
    SELECT id, 'soccer_bet', true, jsonb_build_object('stake', stake, 'odds', odds, 'selection', selection, 'market_type', market_type)
    INTO v_bet_id, v_bet_type, v_bet_exists, v_metadata
    FROM soccer_bets
    WHERE bet_reference = p_bet_reference AND user_id = v_user_id
    LIMIT 1;
  END IF;
  
  IF NOT v_bet_exists THEN
    SELECT id, 'accumulator_bet', true, jsonb_build_object('total_stake', total_stake, 'original_odds', original_odds, 'leg_count', leg_count)
    INTO v_bet_id, v_bet_type, v_bet_exists, v_metadata
    FROM accumulator_bets
    WHERE bet_reference = p_bet_reference AND user_id = v_user_id
    LIMIT 1;
  END IF;
  
  IF NOT v_bet_exists THEN
    RETURN jsonb_build_object('success', false, 'error', 'Bet not found or does not belong to you');
  END IF;
  
  -- Check if dispute already exists for this bet
  IF EXISTS (SELECT 1 FROM bet_disputes WHERE bet_id = v_bet_id AND status IN ('pending', 'under_review')) THEN
    RETURN jsonb_build_object('success', false, 'error', 'A dispute is already open for this bet');
  END IF;
  
  -- Create the dispute
  INSERT INTO bet_disputes (
    user_id,
    bet_type,
    bet_id,
    bet_reference,
    dispute_reason,
    dispute_details,
    priority,
    metadata
  ) VALUES (
    v_user_id,
    v_bet_type,
    v_bet_id,
    p_bet_reference,
    p_dispute_reason,
    p_dispute_details,
    CASE 
      WHEN p_dispute_reason IN ('incorrect_settlement', 'missing_payout') THEN 'high'
      WHEN p_dispute_reason = 'technical_error' THEN 'urgent'
      ELSE 'medium'
    END,
    v_metadata
  )
  RETURNING id INTO v_dispute_id;
  
  RETURN jsonb_build_object(
    'success', true,
    'dispute_id', v_dispute_id,
    'bet_reference', p_bet_reference,
    'message', 'Dispute submitted successfully. An admin will review your case shortly.'
  );
END;
$$;

-- Create function for admin to resolve dispute
CREATE OR REPLACE FUNCTION resolve_bet_dispute(
  p_dispute_id uuid,
  p_status text,
  p_admin_notes text,
  p_resolution_action text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_dispute RECORD;
BEGIN
  -- Get dispute details
  SELECT * INTO v_dispute FROM bet_disputes WHERE id = p_dispute_id;
  
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Dispute not found');
  END IF;
  
  -- Update dispute
  UPDATE bet_disputes
  SET 
    status = p_status,
    admin_notes = p_admin_notes,
    resolution_action = p_resolution_action,
    resolved_by = auth.uid(),
    resolved_at = now()
  WHERE id = p_dispute_id;
  
  RETURN jsonb_build_object(
    'success', true,
    'dispute_id', p_dispute_id,
    'bet_reference', v_dispute.bet_reference,
    'status', p_status,
    'message', 'Dispute ' || p_status
  );
END;
$$;