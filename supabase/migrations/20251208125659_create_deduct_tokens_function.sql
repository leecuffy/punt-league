/*
  # Create Token Deduction Function

  1. New Functions
    - `deduct_tokens_for_bet`: Atomically deducts tokens from user wallet and updates total_spent
    - Takes user_id and amount as parameters
    - Returns the new balance or throws error if insufficient funds

  2. Security
    - Function runs with SECURITY DEFINER to bypass RLS
    - Only callable by authenticated users
    - Checks that the user can only deduct from their own wallet
*/

CREATE OR REPLACE FUNCTION deduct_tokens_for_bet(
  p_user_id uuid,
  p_amount integer
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_new_balance integer;
BEGIN
  -- Verify the caller is the user trying to deduct tokens
  IF auth.uid() != p_user_id THEN
    RAISE EXCEPTION 'Unauthorized: Cannot deduct tokens for another user';
  END IF;

  -- Update wallet and return new balance
  UPDATE user_wallets
  SET 
    token_balance = token_balance - p_amount,
    total_spent = total_spent + p_amount,
    updated_at = now()
  WHERE user_id = p_user_id
  RETURNING token_balance INTO v_new_balance;

  -- Check if update was successful
  IF v_new_balance IS NULL THEN
    RAISE EXCEPTION 'User wallet not found';
  END IF;

  -- Check for negative balance
  IF v_new_balance < 0 THEN
    RAISE EXCEPTION 'Insufficient tokens';
  END IF;

  RETURN v_new_balance;
END;
$$;
