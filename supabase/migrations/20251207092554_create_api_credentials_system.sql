/*
  # Create API Credentials Storage System

  1. New Tables
    - `api_credentials`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references auth.users) - Owner of the credential
      - `service_name` (text) - Name of the service (e.g., 'BetsAPI', 'Racing API')
      - `api_key` (text) - The encrypted API key
      - `api_secret` (text, nullable) - Optional API secret
      - `additional_config` (jsonb) - Any additional configuration
      - `is_active` (boolean) - Whether this credential is active
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on `api_credentials` table
    - Users can only read/write their own credentials
    - Admin users can read all credentials (for system integration)

  3. Notes
    - API keys should be encrypted at application level before storing
    - Only store necessary credentials
    - Regularly rotate credentials for security
*/

-- Create the api_credentials table
CREATE TABLE IF NOT EXISTS api_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  service_name text NOT NULL,
  api_key text NOT NULL,
  api_secret text,
  additional_config jsonb DEFAULT '{}'::jsonb,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  -- Ensure one active credential per service per user
  UNIQUE(user_id, service_name, is_active)
);

-- Enable RLS
ALTER TABLE api_credentials ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view their own credentials
CREATE POLICY "Users can view own API credentials"
  ON api_credentials
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Policy: Users can insert their own credentials
CREATE POLICY "Users can insert own API credentials"
  ON api_credentials
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can update their own credentials
CREATE POLICY "Users can update own API credentials"
  ON api_credentials
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can delete their own credentials
CREATE POLICY "Users can delete own API credentials"
  ON api_credentials
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_api_credentials_user_service 
  ON api_credentials(user_id, service_name);

-- Function to update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_api_credentials_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to automatically update updated_at
CREATE TRIGGER update_api_credentials_timestamp
  BEFORE UPDATE ON api_credentials
  FOR EACH ROW
  EXECUTE FUNCTION update_api_credentials_updated_at();