/*
  # Create Support and Enquiry System

  1. New Tables
    - `bet_enquiries`
      - User enquiries about bets, bugs, and discrepancies
      - Links to bet references for context
      - Status tracking and priority management
      - Admin assignment and notes
    - `enquiry_responses`
      - Message thread between users and admins
      - Tracks conversation history
    - `admin_users`
      - Track which users have admin/support access

  2. Security
    - Enable RLS on all tables
    - Users can view and create their own enquiries
    - Users can view responses to their enquiries
    - Admin users can view all enquiries and respond
    - Service role has full access
*/

-- Create admin_users table
CREATE TABLE IF NOT EXISTS admin_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE NOT NULL,
  role text DEFAULT 'support' CHECK (role IN ('support', 'admin', 'super_admin')),
  can_manage_enquiries boolean DEFAULT true,
  can_manage_bets boolean DEFAULT false,
  can_manage_users boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create bet_enquiries table
CREATE TABLE IF NOT EXISTS bet_enquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  bet_reference text,
  bet_type text CHECK (bet_type IN ('racing', 'soccer', 'accumulator', 'general')),
  enquiry_type text NOT NULL CHECK (enquiry_type IN ('discrepancy', 'bug', 'question', 'settlement_issue', 'payment_issue', 'other')),
  subject text NOT NULL,
  description text NOT NULL,
  status text DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  priority text DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  screenshots jsonb DEFAULT '[]'::jsonb,
  admin_notes text,
  admin_user_id uuid REFERENCES admin_users(id) ON DELETE SET NULL,
  response_due_by timestamptz DEFAULT (now() + interval '5 days'),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  resolved_at timestamptz
);

-- Create enquiry_responses table
CREATE TABLE IF NOT EXISTS enquiry_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id uuid REFERENCES bet_enquiries(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  is_admin boolean DEFAULT false,
  message text NOT NULL,
  attachments jsonb DEFAULT '[]'::jsonb,
  created_at timestamptz DEFAULT now()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_bet_enquiries_user_id ON bet_enquiries(user_id);
CREATE INDEX IF NOT EXISTS idx_bet_enquiries_status ON bet_enquiries(status);
CREATE INDEX IF NOT EXISTS idx_bet_enquiries_bet_reference ON bet_enquiries(bet_reference);
CREATE INDEX IF NOT EXISTS idx_bet_enquiries_admin_user ON bet_enquiries(admin_user_id);
CREATE INDEX IF NOT EXISTS idx_bet_enquiries_created_at ON bet_enquiries(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_enquiry_responses_enquiry_id ON enquiry_responses(enquiry_id);
CREATE INDEX IF NOT EXISTS idx_admin_users_user_id ON admin_users(user_id);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_enquiry_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Trigger to update updated_at on bet_enquiries
DROP TRIGGER IF EXISTS bet_enquiries_updated_at ON bet_enquiries;
CREATE TRIGGER bet_enquiries_updated_at
  BEFORE UPDATE ON bet_enquiries
  FOR EACH ROW
  EXECUTE FUNCTION update_enquiry_updated_at();

-- Function to automatically set resolved_at when status changes to resolved
CREATE OR REPLACE FUNCTION set_enquiry_resolved_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status IN ('resolved', 'closed') AND OLD.status NOT IN ('resolved', 'closed') THEN
    NEW.resolved_at = now();
  END IF;
  RETURN NEW;
END;
$$;

-- Trigger to set resolved_at
DROP TRIGGER IF EXISTS set_enquiry_resolved_at_trigger ON bet_enquiries;
CREATE TRIGGER set_enquiry_resolved_at_trigger
  BEFORE UPDATE ON bet_enquiries
  FOR EACH ROW
  EXECUTE FUNCTION set_enquiry_resolved_at();

-- Enable RLS
ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE bet_enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE enquiry_responses ENABLE ROW LEVEL SECURITY;

-- RLS Policies for admin_users
CREATE POLICY "Users can view their own admin status"
  ON admin_users FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Service role has full access to admin_users"
  ON admin_users FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- RLS Policies for bet_enquiries
CREATE POLICY "Users can view their own enquiries"
  ON bet_enquiries FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own enquiries"
  ON bet_enquiries FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own open enquiries"
  ON bet_enquiries FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id AND status = 'open')
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admin users can view all enquiries"
  ON bet_enquiries FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
      AND admin_users.can_manage_enquiries = true
    )
  );

CREATE POLICY "Admin users can update all enquiries"
  ON bet_enquiries FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
      AND admin_users.can_manage_enquiries = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
      AND admin_users.can_manage_enquiries = true
    )
  );

-- RLS Policies for enquiry_responses
CREATE POLICY "Users can view responses to their enquiries"
  ON enquiry_responses FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM bet_enquiries
      WHERE bet_enquiries.id = enquiry_responses.enquiry_id
      AND bet_enquiries.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can create responses to their enquiries"
  ON enquiry_responses FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM bet_enquiries
      WHERE bet_enquiries.id = enquiry_id
      AND bet_enquiries.user_id = auth.uid()
    )
  );

CREATE POLICY "Admin users can view all responses"
  ON enquiry_responses FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
      AND admin_users.can_manage_enquiries = true
    )
  );

CREATE POLICY "Admin users can create responses"
  ON enquiry_responses FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
      AND admin_users.can_manage_enquiries = true
    )
    AND is_admin = true
  );

-- Add comments
COMMENT ON TABLE bet_enquiries IS 'User enquiries about bets, bugs, and system issues';
COMMENT ON TABLE enquiry_responses IS 'Message thread for enquiry conversations';
COMMENT ON TABLE admin_users IS 'Users with admin/support access permissions';
COMMENT ON COLUMN bet_enquiries.response_due_by IS 'Expected response time (default 5 days from creation)';
COMMENT ON COLUMN bet_enquiries.bet_reference IS 'Reference to specific bet (optional)';
