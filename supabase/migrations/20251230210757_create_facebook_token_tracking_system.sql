/*
  # Facebook Token Tracking and Management System

  1. New Tables
    - `facebook_token_validations`
      - Tracks all token validation checks
      - Stores token metadata (expiry, scopes, validity)
      - Used for monitoring token health

    - `data_deletion_requests`
      - Logs all data deletion requests from Facebook or users
      - Tracks processing status
      - Required for Facebook compliance

  2. Updates
    - Add token metadata columns to `social_media_credentials`
      - `token_last_validated` - Last time token was checked
      - `token_type` - Type of token (page, user, system_user)
      - `token_metadata` - Additional token information

  3. Security
    - Enable RLS on new tables
    - Admin-only access policies
*/

-- Add token metadata columns to social_media_credentials if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'social_media_credentials' AND column_name = 'token_last_validated'
  ) THEN
    ALTER TABLE social_media_credentials
      ADD COLUMN token_last_validated timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'social_media_credentials' AND column_name = 'token_type'
  ) THEN
    ALTER TABLE social_media_credentials
      ADD COLUMN token_type text DEFAULT 'page';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'social_media_credentials' AND column_name = 'token_metadata'
  ) THEN
    ALTER TABLE social_media_credentials
      ADD COLUMN token_metadata jsonb DEFAULT '{}'::jsonb;
  END IF;
END $$;

-- Create facebook_token_validations table
CREATE TABLE IF NOT EXISTS facebook_token_validations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  credential_id uuid REFERENCES social_media_credentials(id) ON DELETE SET NULL,
  is_valid boolean NOT NULL,
  expires_at timestamptz,
  issued_at timestamptz,
  scopes text[],
  validation_data jsonb DEFAULT '{}'::jsonb,
  checked_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

-- Create data_deletion_requests table
CREATE TABLE IF NOT EXISTS data_deletion_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  request_source text NOT NULL CHECK (request_source IN ('facebook', 'user', 'admin')),
  facebook_user_id text,
  user_email text,
  request_data jsonb DEFAULT '{}'::jsonb,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  processed_at timestamptz,
  processed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE facebook_token_validations ENABLE ROW LEVEL SECURITY;
ALTER TABLE data_deletion_requests ENABLE ROW LEVEL SECURITY;

-- RLS Policies for facebook_token_validations
CREATE POLICY "Admins can view token validations"
  ON facebook_token_validations FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

CREATE POLICY "System can insert token validations"
  ON facebook_token_validations FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- RLS Policies for data_deletion_requests
CREATE POLICY "Admins can view deletion requests"
  ON data_deletion_requests FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can view own deletion requests"
  ON data_deletion_requests FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "System can insert deletion requests"
  ON data_deletion_requests FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Admins can update deletion requests"
  ON data_deletion_requests FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_facebook_token_validations_credential_id
  ON facebook_token_validations(credential_id);

CREATE INDEX IF NOT EXISTS idx_facebook_token_validations_checked_at
  ON facebook_token_validations(checked_at DESC);

CREATE INDEX IF NOT EXISTS idx_data_deletion_requests_user_id
  ON data_deletion_requests(user_id);

CREATE INDEX IF NOT EXISTS idx_data_deletion_requests_status
  ON data_deletion_requests(status) WHERE status != 'completed';

CREATE INDEX IF NOT EXISTS idx_data_deletion_requests_created_at
  ON data_deletion_requests(created_at DESC);

-- Create function to check if token needs validation
CREATE OR REPLACE FUNCTION should_validate_token(credential_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  last_check timestamptz;
BEGIN
  SELECT token_last_validated INTO last_check
  FROM social_media_credentials
  WHERE id = credential_id;

  -- Validate if never checked or last check was more than 7 days ago
  RETURN last_check IS NULL OR last_check < (now() - interval '7 days');
END;
$$;

-- Create function to get token health status
CREATE OR REPLACE FUNCTION get_facebook_token_health()
RETURNS TABLE (
  credential_id uuid,
  platform text,
  page_name text,
  is_valid boolean,
  days_until_expiry numeric,
  last_validated timestamptz,
  needs_refresh boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT
    c.id AS credential_id,
    c.platform,
    c.page_name,
    COALESCE(v.is_valid, false) AS is_valid,
    CASE
      WHEN c.token_expires_at IS NOT NULL
      THEN EXTRACT(DAY FROM (c.token_expires_at - now()))
      ELSE NULL
    END AS days_until_expiry,
    c.token_last_validated,
    CASE
      WHEN c.token_last_validated IS NULL THEN true
      WHEN c.token_last_validated < (now() - interval '7 days') THEN true
      WHEN c.token_expires_at IS NOT NULL AND c.token_expires_at < (now() + interval '30 days') THEN true
      ELSE false
    END AS needs_refresh
  FROM social_media_credentials c
  LEFT JOIN LATERAL (
    SELECT is_valid
    FROM facebook_token_validations
    WHERE credential_id = c.id
    ORDER BY checked_at DESC
    LIMIT 1
  ) v ON true
  WHERE c.platform = 'facebook'
  ORDER BY needs_refresh DESC, days_until_expiry ASC NULLS LAST;
END;
$$;

-- Create automated update trigger for data_deletion_requests
CREATE OR REPLACE FUNCTION update_deletion_request_timestamp()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER update_data_deletion_requests_updated_at
  BEFORE UPDATE ON data_deletion_requests
  FOR EACH ROW
  EXECUTE FUNCTION update_deletion_request_timestamp();
