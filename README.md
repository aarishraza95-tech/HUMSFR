# HUMSFR

HUMSFR is a text-first social connection web app built with React, Vite and Supabase.

## Current working scope
- Supabase email/password authentication
- Public display-name profiles only
- Member discovery
- One-to-one text conversations
- Realtime message updates
- Report submission
- Client-side contact-information guard plus the existing database content guard

## Not implemented yet
Voice/video calling, presence, push notifications, payments, coins/gifts, payouts, verified age checks, and native Android packaging are not included in this first connected release.

## Environment
Set these in Vercel:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Never put a Supabase service-role/secret key in browser code.

## Policy
No images, videos, contact details, social IDs, payment details or personal identifying information may be shared. The text detector is a safety layer, not perfect detection; human moderation remains necessary. Permanent bans should follow confirmed review, not a regex match alone.
