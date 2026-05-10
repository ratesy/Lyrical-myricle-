
CREATE TYPE public.ticket_status AS ENUM ('open', 'in_progress', 'waiting', 'resolved', 'closed');

CREATE TABLE public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  user_email text,
  subject text NOT NULL,
  message text NOT NULL,
  status public.ticket_status NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.support_ticket_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  status public.ticket_status NOT NULL,
  note text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_ticket_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own tickets or main views all"
  ON public.support_tickets FOR SELECT
  USING (auth.uid() = user_id OR public.is_main_profile(auth.uid()));

CREATE POLICY "Users insert own tickets"
  ON public.support_tickets FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Main profile updates tickets"
  ON public.support_tickets FOR UPDATE
  USING (public.is_main_profile(auth.uid()))
  WITH CHECK (public.is_main_profile(auth.uid()));

CREATE POLICY "View events for visible tickets"
  ON public.support_ticket_events FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.support_tickets t
    WHERE t.id = ticket_id
      AND (auth.uid() = t.user_id OR public.is_main_profile(auth.uid()))
  ));

CREATE POLICY "Main profile inserts events"
  ON public.support_ticket_events FOR INSERT
  WITH CHECK (public.is_main_profile(auth.uid()));

CREATE OR REPLACE FUNCTION public.log_ticket_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.support_ticket_events (ticket_id, status, note, created_by)
    VALUES (NEW.id, NEW.status, 'Ticket created', NEW.user_id);
    RETURN NEW;
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.support_ticket_events (ticket_id, status, note, created_by)
    VALUES (NEW.id, NEW.status, 'Status updated', auth.uid());
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER support_tickets_status_log
AFTER INSERT ON public.support_tickets
FOR EACH ROW EXECUTE FUNCTION public.log_ticket_status_change();

CREATE TRIGGER support_tickets_status_log_update
BEFORE UPDATE ON public.support_tickets
FOR EACH ROW EXECUTE FUNCTION public.log_ticket_status_change();

CREATE INDEX idx_support_tickets_user ON public.support_tickets(user_id);
CREATE INDEX idx_support_ticket_events_ticket ON public.support_ticket_events(ticket_id, created_at);
