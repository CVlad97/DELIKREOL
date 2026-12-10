-- Anonymous applicants are served by contact_messages_public_insert_strict.
-- Keep administrative policies off the anonymous path because public.is_admin()
-- can only be executed by authenticated callers.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'contact_messages'
      AND policyname = 'Admin all contact messages'
  ) THEN
    ALTER POLICY "Admin all contact messages"
      ON public.contact_messages TO authenticated;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'contact_messages'
      AND policyname = 'Admin only contact_messages'
  ) THEN
    ALTER POLICY "Admin only contact_messages"
      ON public.contact_messages TO authenticated;
  END IF;
END $$;
