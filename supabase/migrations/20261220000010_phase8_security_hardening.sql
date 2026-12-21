-- Phase 8 Migration 010: Atomic Payment Overpayment Guard & Draft-Only Immutability

CREATE OR REPLACE FUNCTION public.enforce_payment_within_balance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_invoice_amount numeric(12, 3);
  v_invoice_status text;
  v_invoice_owner uuid;
  v_existing_paid numeric(12, 3);
BEGIN
  -- Lock the parent invoice row to serialize concurrent payments
  SELECT amount_tnd, status, owner_user_id
    INTO v_invoice_amount, v_invoice_status, v_invoice_owner
  FROM public.invoices
  WHERE id = NEW.invoice_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invoice not found' USING ERRCODE = '23503';
  END IF;

  IF v_invoice_owner <> NEW.owner_user_id THEN
    RAISE EXCEPTION 'Cross-owner payment rejected' USING ERRCODE = '42501';
  END IF;

  IF v_invoice_status = 'cancelled' THEN
    RAISE EXCEPTION 'Cannot register payment on a cancelled invoice' USING ERRCODE = '22023';
  END IF;

  SELECT COALESCE(SUM(amount_tnd), 0)
    INTO v_existing_paid
  FROM public.payments
  WHERE invoice_id = NEW.invoice_id;

  IF (v_existing_paid + NEW.amount_tnd) > v_invoice_amount THEN
    RAISE EXCEPTION 'Payment exceeds outstanding invoice balance' USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_payment_balance ON public.payments;
CREATE TRIGGER trg_enforce_payment_balance
  BEFORE INSERT ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.enforce_payment_within_balance();
